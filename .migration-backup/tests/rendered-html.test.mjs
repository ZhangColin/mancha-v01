import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import test from "node:test";
import {
  evaluateSequence,
  nextHintSequence,
  normalizeSequence,
  ORDERED_SEQUENCE_IDS,
  SEQUENCE_TILES,
  SHUFFLED_SEQUENCE_IDS,
} from "../app/sequence-logic.ts";
import {
  advanceRound,
  calculateShotScore,
} from "../app/round-logic.ts";
import {
  clampViewport,
  clientPointToScene,
  panViewport,
  screenPointToScene,
  shouldCaptureScenePointer,
  zoomViewportAt,
} from "../app/viewport-logic.ts";
import { polygonHotspotStyle } from "../app/hotspot-logic.ts";
import { qaRegisteredHotspotStyle } from "../app/qa-hotspot-logic.ts";
import { buildShareCardCopy } from "../app/share-card.ts";
import { evaluateQaReview, normalizedHotspotPoint } from "../app/qa-logic.ts";
import { UI_COPY } from "../app/i18n.ts";
import { aggregatePlaytests, rewardFunnelCounts } from "../app/playtest-report.ts";
import {
  mergePlaytestBundles,
  normalizePlaytestBundle,
  playtestSessionId,
} from "../app/playtest-records.ts";
import { OBSERVATION_WINDOWS } from "../app/observation-window.ts";
import {
  buildNextShotPayload,
  normalizeTapCoordinate,
  shotModeFromRounds,
} from "../app/event-logic.ts";
import {
  canTransitionGameAsset,
  GAME_ASSET_STATES,
  requireGameAssetTransition,
} from "../app/asset-governance.ts";
import { findPendingShotResult } from "../app/reward-state.ts";
import { aggregateContentProduction } from "../app/content-metrics.ts";
import {
  shouldOpenFailure,
  tutorialHighlightId,
} from "../app/tutorial-logic.ts";
import {
  applyMistakeTimePenalty,
  countdownSeconds,
  countdownTone,
  DIFFERENCE_ROUND_MS,
  DIFFERENCE_ROUND_SECONDS,
  formatCountdown,
  MISTAKE_PENALTY_SECONDS,
  restoreDifferenceTime,
  subtractElapsedTime,
} from "../app/countdown-logic.ts";
import {
  CONTINUITY_CONTRACT,
  DIRECTOR_CANDIDATES,
  DIRECTOR_CORRECT_ANSWER,
} from "../app/director-logic.ts";
import { evaluateMvpGate } from "../app/mvp-gate.ts";
import { mergeQaRecordMaps } from "../app/qa-records.ts";
import { DIFFERENCE_ROUNDS } from "../app/difference-content.ts";
import { QA_PUZZLE_IDS } from "../app/qa-ledger-contract.ts";
import {
  PLAYTEST_ATTESTATION_VERSION,
  PLAYTEST_LEDGER_MAXIMUM,
} from "../app/playtest-ledger-contract.ts";
import {
  ACCEPTANCE_ATTESTATION_VERSION,
  ACCEPTANCE_LEDGER_MAXIMUM,
  ACCEPTANCE_RUN_CHECKLISTS,
  MOBILE_FULL_FLOW_TARGET,
  OFFLINE_WEAK_NETWORK_TARGET,
  REWARD_VIDEO_TARGETS,
  acceptanceRunOutcome,
  normalizeAcceptanceRunInput,
} from "../app/acceptance-run-contract.ts";
import { summarizeAcceptanceRuns } from "../app/acceptance-gate.ts";
import {
  clearQaSessionCookie,
  isQaCookieAuthorized,
  qaSessionCookie,
  qaSessionToken,
  secureTextEqual,
} from "../app/qa-auth.ts";

async function dispatch(path = "/", init = {}, bindings = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, init),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
      ...bindings,
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

async function render(path = "/") {
  return dispatch(path, { headers: { accept: "text/html" } });
}

test("server-renders the Mancha product shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html lang="zh-CN">/i);
  assert.match(html, /<title>漫茬｜找出镜头里的异常<\/title>/i);
  assert.match(html, /质检任务载入中/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|SkeletonPreview/i);
});

test("publishes an absolute social preview for the owner-only Sites build", async () => {
  const [response, imageInfo] = await Promise.all([
    render(),
    stat(new URL("../public/og.png", import.meta.url)),
  ]);
  const html = await response.text();

  assert.ok(imageInfo.size > 100_000, "social preview must contain a real image");
  assert.match(
    html,
    /<meta property="og:image" content="https:\/\/mancha-v01\.siounexzhao\.chatgpt\.site\/og\.png"/i,
  );
  assert.match(html, /<meta name="twitter:card" content="summary_large_image"/i);
  assert.match(
    html,
    /<meta name="twitter:image" content="https:\/\/mancha-v01\.siounexzhao\.chatgpt\.site\/og\.png"/i,
  );
});

test("server-renders the internal QA route behind a password gate", async () => {
  const response = await render("/qa");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /内部 QA 工作台/);
  assert.match(html, /正在验证访问权限/);
  assert.doesNotMatch(html, /登记热点草稿/);
});

test("QA password sessions are server-verifiable, HttpOnly, and expire", async () => {
  const password = "local-test-only";
  const token = await qaSessionToken(password);
  const cookie = qaSessionCookie(token, true);

  assert.equal(await secureTextEqual(password, password), true);
  assert.equal(await secureTextEqual(password, "wrong"), false);
  assert.equal(await isQaCookieAuthorized(cookie, password), true);
  assert.equal(await isQaCookieAuthorized(cookie, "wrong"), false);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /Max-Age=28800/);
  assert.match(clearQaSessionCookie(true), /Max-Age=0/);
});

test("QA authentication keeps the password in the hosted environment and protects every ledger", async () => {
  const [authRoute, authServer, qaPage, qaLedger, playtestLedger, acceptanceLedger] = await Promise.all([
    readFile(new URL("../app/api/qa-auth/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/qa-auth-server.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/qa-ledger/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/playtest-ledger/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/acceptance-ledger/route.ts", import.meta.url), "utf8"),
  ]);

  assert.match(authServer, /env\.QA_WORKBENCH_PASSWORD/);
  assert.match(authRoute, /secureTextEqual/);
  assert.match(authRoute, /qaSessionCookie/);
  assert.match(qaPage, /type="password"/);
  assert.match(qaPage, /验证并进入/);
  assert.match(qaPage, /退出工作台/);
  for (const route of [qaLedger, playtestLedger, acceptanceLedger]) {
    assert.match(route, /rejectUnauthorizedQaRequest/);
  }
});

test("QA return uses a native navigation that cannot stall in the client router", async () => {
  const qaPage = await readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8");

  assert.match(qaPage, /<a href="\/">返回游戏<\/a>/);
  assert.doesNotMatch(qaPage, /next\/link/);
});

test("QA registered hotspots follow the same difficulty and shape contract as the player", async () => {
  const [qaPage, css] = await Promise.all([
    readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);

  assert.match(qaPage, /qaRegisteredHotspotStyle/);
  assert.match(qaPage, /difficultyProfile\?\.hitTargetCssPx \?\? 52/);
  assert.match(qaPage, /玩家命中区/);
  assert.match(qaPage, /QA 修订/);
  assert.match(qaPage, /is-\$\{hotspot\.shape\}/);
  assert.match(css, /\.qa-registered-point\.is-circle/);
  assert.match(css, /\.qa-registered-point\.is-polygon/);
  assert.doesNotMatch(
    css,
    /\.qa-registered-point,\s*\n\.qa-draft-point[^}]*width:\s*34px/,
  );
});

test("ships all three prototype modes and review boundaries", async () => {
  const [page, layout, packageJson, manifestText, i18n] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../public/data/content-manifest.json", import.meta.url), "utf8"),
    readFile(new URL("../app/i18n.ts", import.meta.url), "utf8"),
  ]);
  const manifest = JSON.parse(manifestText);

  assert.match(page, /受控找茬/);
  assert.match(page, /导演选择/);
  assert.match(page, /镜头排序/);
  assert.match(page, /免费重试当前任务/);
  assert.match(page, /使用本镜免费提示/);
  assert.match(page, /稍后继续/);
  assert.match(page, /resume_later/);
  assert.match(page, /reward_video_complete/);
  assert.match(i18n, /导出 JSON/);
  assert.match(i18n, /导出 CSV/);
  assert.match(layout, /漫茬｜找出镜头里的异常/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.equal(manifest.gameUseStatus, "internal_prototype_only");
  assert.equal(manifest.productionStatePolicy, "read_only_never_promoted_by_game");
  assert.equal(manifest.rewardVideos.length, 3);
  assert.equal(manifest.assets.length, 6);
  assert.deepEqual(
    await readdir(new URL("../app/_sites-preview", import.meta.url)),
    [],
  );
});

test("copied image assets still match their source hashes", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("../public/data/content-manifest.json", import.meta.url), "utf8"),
  );
  const productionContract = JSON.parse(
    await readFile(
      new URL(`../../${manifest.productionContractSource.path}`, import.meta.url),
      "utf8",
    ),
  );
  const sourceEpisode = productionContract.episodes.find(
    (episode) => episode.id === manifest.productionContractSource.episodeRecordId,
  );
  assert.ok(sourceEpisode, "source episode record must remain addressable");

  for (const asset of manifest.assets) {
    const [bytes, sourceBytes, sidecarText] = await Promise.all([
      readFile(new URL(`../public${asset.file}`, import.meta.url)),
      readFile(new URL(`../../${asset.sourcePath}`, import.meta.url)),
      readFile(new URL(`../../${asset.sourceRecord.versionSidecarPath}`, import.meta.url), "utf8"),
    ]);
    const digest = createHash("sha256").update(bytes).digest("hex");
    assert.equal(digest, asset.sourceSha256, asset.file);
    assert.equal(
      createHash("sha256").update(sourceBytes).digest("hex"),
      asset.sourceSha256,
      `${asset.file} must still match the recorded source file`,
    );
    const sidecar = JSON.parse(sidecarText);
    assert.equal(sidecar.sampleId, asset.sourceUid);
    assert.equal(sidecar.version, asset.sourceVersion);
    assert.equal(sidecar.fileName, `${asset.sourceUid}-${asset.sourceVersion}.png`);
    assert.equal(sidecar.status, asset.sourceRecord.resultStatusAtAudit);
    assert.equal(Object.hasOwn(sidecar, "approved"), false);
    assert.equal(Object.hasOwn(sidecar, "preferred"), false);

    const sourceShot = sourceEpisode.shots.find(
      (shot) => shot.id === asset.sourceRecord.episodeShotId,
    );
    const sourceSample = sourceShot?.referenceSamples.find(
      (sample) => sample.id === asset.sourceUid,
    );
    const sourceResult = sourceSample?.[asset.sourceRecord.resultBucket]?.find(
      (result) => result.fileName === sidecar.fileName,
    );
    assert.equal(sourceSample?.status, asset.sourceRecord.sampleStatusAtAudit);
    assert.equal(sourceResult?.status, asset.sourceRecord.resultStatusAtAudit);
    assert.equal(sourceResult?.sha256, asset.sourceSha256);
    assert.equal(asset.sourceRecord.approvalOrPreferenceEvidence, "not_present");
    assert.deepEqual(
      {
        width: bytes.readUInt32BE(16),
        height: bytes.readUInt32BE(20),
        bitDepth: bytes[24],
        pngColorType: bytes[25],
        colorModel: bytes[25] === 2 ? "RGB" : "OTHER",
      },
      asset.imageTechnical,
      `${asset.file} PNG technical metadata drifted`,
    );
  }

  for (const reward of manifest.rewardVideos) {
    const rewardUrl = new URL(`../public${reward.file}`, import.meta.url);
    const [info, bytes] = await Promise.all([stat(rewardUrl), readFile(rewardUrl)]);
    assert.ok(info.size > 100_000, `${reward.file} should contain playable media`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), reward.fileSha256, reward.file);
    assert.deepEqual([reward.video.width, reward.video.height], [540, 960]);
    assert.equal(reward.sourceRangeSec[1] - reward.sourceRangeSec[0], reward.durationSec);
  }
});

test("SH005 sequence uses the control-contract order and retains a correct prefix", () => {
  assert.deepEqual(ORDERED_SEQUENCE_IDS, [0, 1, 2, 3]);
  assert.deepEqual(SHUFFLED_SEQUENCE_IDS, [2, 0, 3, 1]);
  assert.deepEqual(
    SEQUENCE_TILES.map((tile) => tile.label),
    [
      "氧气灯仍为绿色，警报尚未触发",
      "广播宣布氧气塔将在 72 小时后关闭",
      "氧气灯由远到近分区转红",
      "灯海全部转红，林见星决定盘库存",
    ],
  );
  assert.deepEqual(evaluateSequence([0, 1, 2, 3]), {
    correct: true,
    retained: [0, 1, 2, 3],
  });
  assert.deepEqual(evaluateSequence([0, 1, 3, 2]), {
    correct: false,
    retained: [0, 1],
  });
  assert.deepEqual(evaluateSequence([2, 0, 3, 1]), {
    correct: false,
    retained: [],
  });
  assert.deepEqual(nextHintSequence([0, 1]), [0, 1, 2]);
  assert.deepEqual(nextHintSequence([2, 0]), [0]);
});

test("SH005 repairs legacy sequence holes before rendering or accepting input", () => {
  assert.deepEqual(normalizeSequence([null, 1, 2, 3]), [1, 2, 3]);
  assert.deepEqual(normalizeSequence([0, "1", 0, 9, 2, undefined, 3]), [0, 2, 3]);
  assert.deepEqual(normalizeSequence({ 0: 0, length: 1 }), []);
  assert.deepEqual(evaluateSequence([null, 0, 1, 2, 3]), {
    correct: true,
    retained: [0, 1, 2, 3],
  });
  assert.deepEqual(nextHintSequence([null, 1, 2, 3]), [0]);
});

test("next-stage puzzle contract is traceable and honest about pending content QA", async () => {
  const [contractText, manifestText, pageSource] = await Promise.all([
    readFile(new URL("../public/data/puzzle-contract.json", import.meta.url), "utf8"),
    readFile(new URL("../public/data/content-manifest.json", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  const contract = JSON.parse(contractText);
  const manifest = JSON.parse(manifestText);
  const puzzles = contract.shots.flatMap((shot) => shot.rounds);
  const sourceKeys = new Set(manifest.assets.map((asset) =>
    `${asset.sourceUid}|${asset.sourceVersion}|${asset.sourceSha256}`,
  ));
  const rewardIds = new Set(manifest.rewardVideos.map((video) => video.id));

  assert.equal(contract.schemaVersion, "mancha-puzzle-contract-v0.3");
  assert.equal(contract.contentStatus.currentShots, 3);
  assert.equal(contract.contentStatus.currentRounds, 9);
  assert.equal(contract.contentStatus.targetRounds, "9-11");
  assert.equal(contract.contentStatus.status, "target_round_range_reached_pending_blind_qa");
  assert.equal(contract.contentStatus.externalReleaseAllowed, false);
  assert.equal(contract.contentStatus.currentRounds, puzzles.length);
  assert.ok(puzzles.every((puzzle) => puzzle.processingBatchId === manifest.processingBatch.id));
  assert.equal(manifest.processingBatch.paidGenerationUsed, false);
  assert.ok(manifest.assets.every((asset) => asset.sourcePath.endsWith(`${asset.sourceUid}-${asset.sourceVersion}.png`)));
  assert.deepEqual(contract.shots.map((shot) => shot.rounds.length), [3, 3, 3]);
  assert.equal(new Set(puzzles.map((puzzle) => puzzle.puzzleId)).size, puzzles.length);
  assert.deepEqual(
    [...pageSource.matchAll(/puzzleId: "(MC-XHC-S01-E01-SH\d{3}-R\d{2})"/g)].map((match) => match[1]).sort(),
    puzzles.map((puzzle) => puzzle.puzzleId).sort(),
    "player puzzle IDs must exactly match the contract",
  );
  assert.ok(puzzles.every((puzzle) => puzzle.qaStatus === "technical_pass_pending_blind_qa"));
  assert.ok(puzzles.every((puzzle) => rewardIds.has(puzzle.rewardVideoId)));
  assert.ok(
    puzzles.every((puzzle) =>
      puzzle.sourceAssets.every((asset) => sourceKeys.has(asset.sourceAssetKey)),
    ),
  );

  const differenceRounds = puzzles.filter((puzzle) => puzzle.mode === "controlled_difference");
  assert.equal(differenceRounds.length, 7);
  assert.ok(differenceRounds.every((puzzle) => puzzle.pair.derivationRevision === 3));
  assert.deepEqual(
    differenceRounds.map((puzzle) => puzzle.difficulty),
    [1, 1, 2, 1, 2, 2, 2],
  );
  assert.deepEqual(
    differenceRounds.map((puzzle) => puzzle.qaRevision),
    [4, 3, 3, 3, 3, 3, 3],
  );
  assert.deepEqual(contract.difficultyProfile, {
    id: "easy-v1",
    visualContrast: "medium",
    hitTargetCssPx: 52,
    broadRegionGuidance: true,
  });
  assert.ok(differenceRounds.every((puzzle) => puzzle.hotspots.every((hotspot) => (
    !/多出(?:红色|绿色|蓝色|黄色|黑色)|变为红色|亮起蓝灯/.test(hotspot.explanation)
  ))));
  assert.equal(new Set(differenceRounds.flatMap((puzzle) =>
    puzzle.hotspots.map((hotspot) => hotspot.id),
  )).size, 21);
  assert.ok(differenceRounds.every((puzzle) => puzzle.hotspots.length === 3));
  assert.ok(differenceRounds.every((puzzle) => puzzle.hotspots.every((hotspot) =>
    hotspot.x >= 0 && hotspot.x <= 1 && hotspot.y >= 0 && hotspot.y <= 1,
  )));
  for (const puzzle of differenceRounds) {
    const circles = puzzle.hotspots.filter((hotspot) => hotspot.shape === "circle");
    assert.ok(circles.every((hotspot) => hotspot.radius === 0.079));
    for (let index = 0; index < circles.length; index += 1) {
      for (let otherIndex = index + 1; otherIndex < circles.length; otherIndex += 1) {
        const first = circles[index];
        const second = circles[otherIndex];
        const distance = Math.hypot(first.x - second.x, first.y - second.y);
        assert.ok(
          distance >= first.radius + second.radius,
          `${puzzle.puzzleId}: ${first.id} overlaps ${second.id}`,
        );
        assert.ok(
          distance * 330 >= 52,
          `${puzzle.puzzleId}: 52px targets overlap at a 360px viewport`,
        );
      }
    }
  }
  assert.ok(differenceRounds.every((puzzle) => puzzle.crop.aspectRatio === "16:9"));
  assert.deepEqual(
    differenceRounds.map((puzzle) => puzzle.visualKey).sort(),
    Object.keys(OBSERVATION_WINDOWS).sort(),
  );
  assert.ok(differenceRounds.every((puzzle) => (
    JSON.stringify(puzzle.observationWindow) === JSON.stringify(OBSERVATION_WINDOWS[puzzle.visualKey])
  )));
  for (const puzzle of differenceRounds) {
    const playerRound = DIFFERENCE_ROUNDS[puzzle.visualKey];
    assert.ok(playerRound, `${puzzle.visualKey} must exist in player content`);
    assert.equal(playerRound.image ?? "/assets/sh001-first-v03.png", puzzle.pair.imageA);
    assert.deepEqual(
      playerRound.differences.map((difference) => ({
        id: difference.id,
        shape: difference.polygon ? "polygon" : "circle",
        x: difference.x / 100,
        y: difference.y / 100,
        points: difference.polygon?.map(([x, y]) => [x / 100, y / 100]),
        explanation: difference.label,
      })),
      puzzle.hotspots.map((hotspot) => ({
        id: hotspot.id,
        shape: hotspot.shape,
        x: hotspot.x,
        y: hotspot.y,
        points: hotspot.points,
        explanation: hotspot.explanation,
      })),
      `${puzzle.puzzleId} player hotspots drifted from the contract`,
    );
  }
  const polygonHotspots = differenceRounds.flatMap((puzzle) =>
    puzzle.hotspots.filter((hotspot) => hotspot.shape === "polygon"),
  );
  assert.equal(polygonHotspots.length, 1);
  assert.ok(polygonHotspots.every((hotspot) => hotspot.points.length >= 3));
  assert.ok(polygonHotspots.every((hotspot) => hotspot.points.every(([x, y]) =>
    x >= 0 && x <= 1 && y >= 0 && y <= 1,
  )));

  const director = puzzles.find((puzzle) => puzzle.mode === "director_choice");
  assert.deepEqual(director.continuityContract, [...CONTINUITY_CONTRACT]);
  assert.equal(director.correctAnswer, DIRECTOR_CORRECT_ANSWER);
  assert.deepEqual(
    director.candidates,
    DIRECTOR_CANDIDATES.map((candidate) => ({
      id: candidate.id,
      image: candidate.image,
      sha256: candidate.sha256,
      label: candidate.label,
    })),
  );
  const sequence = puzzles.find((puzzle) => puzzle.mode === "sequence_order");
  assert.deepEqual(sequence.correctOrder, ORDERED_SEQUENCE_IDS);
  assert.deepEqual(
    sequence.orderedFrames.map((frame) => frame.label),
    SEQUENCE_TILES.map((tile) => tile.label),
  );
});

test("player-facing copy only uses names registered by the original story contract", async () => {
  const [canonText, page, sequenceLogic, prd, puzzleContract] = await Promise.all([
    readFile(new URL("../public/data/story-canon.json", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sequence-logic.ts", import.meta.url), "utf8"),
    readFile(new URL("../docs/漫茬-PRD-v0.1.md", import.meta.url), "utf8"),
    readFile(new URL("../public/data/puzzle-contract.json", import.meta.url), "utf8"),
  ]);
  const canon = JSON.parse(canonText);
  const playerFacingSources = [page, sequenceLogic, prd, puzzleContract].join("\n");

  assert.deepEqual(
    canon.namedSubjects.map((subject) => subject.canonicalName),
    ["林见星", "螺丝"],
  );
  assert.equal(canon.source.type, "production_episode_contract");
  assert.match(playerFacingSources, /林见星/);
  assert.match(playerFacingSources, /螺丝/);
  for (const alias of canon.forbiddenUnverifiedAliases) {
    assert.doesNotMatch(playerFacingSources, new RegExp(alias), alias);
  }
});

test("next-stage UI includes settlement, complete event fields, and resilient video controls", async () => {
  const [page, i18n] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/i18n.ts", import.meta.url), "utf8"),
  ]);

  assert.match(page, /currentRound/);
  assert.match(page, /MC-XHC-S01-E01-SH001-R03/);
  assert.match(page, /MC-XHC-S01-E01-SH003-R03/);
  assert.match(page, /MC-XHC-S01-E01-SH005-R03/);
  assert.match(page, /shotMistakes/);
  assert.match(page, /puzzle_start/);
  assert.match(page, /puzzle_complete/);
  assert.match(page, /totalDurationMs/);
  assert.match(page, /rewardVideoId/);
  assert.match(page, /watchedMs/);
  assert.match(page, /判断成立，动态片段已解锁/);
  assert.match(page, /完成用时/);
  assert.match(page, /准确率/);
  assert.match(page, /关闭字幕/);
  assert.match(page, /mancha-v01-captions/);
  assert.match(page, /重新加载片段/);
  assert.match(page, /打开关卡数据合同/);
  assert.match(i18n, /回顾已解锁镜头/);
  assert.match(i18n, /生成无答案成绩卡/);
  assert.match(page, /AI 内容说明/);
  assert.match(page, /share_card_create/);
  assert.match(page, /chapter_recap_complete/);
  assert.match(page, /videoRef\.current\?\.textTracks\[0\]/);
  assert.match(page, /观察剧情画面 3 秒/);
  assert.match(page, /story_hook_complete/);
  assert.match(page, /createEvent\(name, LEVELS\.length, 0, data\)/);
  assert.match(page, /setEvents\(createSessionEvents\("run_restart"\)\)/);
  assert.doesNotMatch(page, /mancha-v02-mvp-events/);
});

test("mobile interaction targets keep the PRD 44 CSS px baseline", async () => {
  const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

  assert.doesNotMatch(styles, /\.export-row button \{[^}]*min-height:\s*43px;/s);
  assert.match(styles, /\.reward-controls button \{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.drawer-title button \{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.qa-playtest-attestation \{[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.qa-acceptance-checklist \.qa-check-row \{[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.qa-review-panel \.qa-check-row \{[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.export-row button \{[^}]*min-height:\s*44px;/s);
  assert.match(styles, /\.text-button \{[^}]*min-height:\s*44px;/s);
});

test("difference hotspots never reveal answers through cursor changes", async () => {
  const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const sceneWindowRule = styles.match(/\.scene-window \{[\s\S]*?\n\}/)?.[0] ?? "";
  const hotspotRule = styles.match(/\.hotspot \{[\s\S]*?\n\}/)?.[0] ?? "";
  const differenceStyles = styles.match(/\.difference-object \{[\s\S]*?\.director-puzzle/)?.[0] ?? "";

  assert.match(sceneWindowRule, /cursor:\s*default/);
  assert.match(hotspotRule, /width:\s*52px/);
  assert.match(hotspotRule, /height:\s*52px/);
  assert.match(hotspotRule, /cursor:\s*inherit/);
  assert.doesNotMatch(hotspotRule, /cursor:\s*pointer/);
  assert.match(differenceStyles, /opacity:\s*\.9/);
  assert.match(differenceStyles, /filter:\s*saturate\(1\.18\) contrast\(1\.16\)/);
  assert.doesNotMatch(differenceStyles, /box-shadow:\s*0 0 \d{2,}px/);
});

test("SH001 advances through three rounds before settling the shot", () => {
  assert.deepEqual(advanceRound(0, 3), { kind: "next_round", nextRound: 1 });
  assert.deepEqual(advanceRound(1, 3), { kind: "next_round", nextRound: 2 });
  assert.deepEqual(advanceRound(2, 3), { kind: "shot_complete" });
  assert.deepEqual(calculateShotScore(9, 0, false), {
    accuracy: 100,
    rating: "S",
  });
  assert.deepEqual(calculateShotScore(9, 1, false), {
    accuracy: 90,
    rating: "A",
  });
  assert.deepEqual(calculateShotScore(9, 3, true), {
    accuracy: 75,
    rating: "B",
  });
});

test("synchronized zoom and pan preserve scene coordinates and clamp the viewport", () => {
  const zoomed = zoomViewportAt(
    { scale: 1, panX: 0, panY: 0 },
    2,
    { x: 75, y: 25 },
  );
  assert.deepEqual(zoomed, { scale: 2, panX: -25, panY: 25 });
  assert.deepEqual(screenPointToScene({ x: 75, y: 25 }, zoomed), { x: 75, y: 25 });
  assert.deepEqual(
    clientPointToScene(
      { x: 250, y: 75 },
      { left: 100, top: 50, width: 200, height: 100 },
      zoomed,
    ),
    { x: 75, y: 25 },
  );
  assert.deepEqual(panViewport(zoomed, 10, -10), {
    scale: 2,
    panX: -15,
    panY: 15,
  });
  assert.deepEqual(clampViewport({ scale: 5, panX: 999, panY: -999 }), {
    scale: 3,
    panX: 100,
    panY: -100,
  });
});

test("difference hotspots keep their click instead of being captured as an empty-area miss", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");

  assert.equal(shouldCaptureScenePointer({ pointerType: "touch", button: 0, hitsHotspot: true }), false);
  assert.equal(shouldCaptureScenePointer({ pointerType: "mouse", button: 0, hitsHotspot: true }), false);
  assert.equal(shouldCaptureScenePointer({ pointerType: "touch", button: 0, hitsHotspot: false }), true);
  assert.equal(shouldCaptureScenePointer({ pointerType: "mouse", button: 2, hitsHotspot: false }), false);
  assert.match(page, /data-hotspot-id=\{difference\.id\}/);
  assert.match(page, /closest\?\.\("\[data-hotspot-id\]"\)/);
});

test("offline puzzle pack caches every registered image without precaching reward videos", async () => {
  const [offlineText, manifestText, serviceWorker, page, viteConfig] = await Promise.all([
    readFile(new URL("../public/data/offline-pack.json", import.meta.url), "utf8"),
    readFile(new URL("../public/data/content-manifest.json", import.meta.url), "utf8"),
    readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../vite.config.ts", import.meta.url), "utf8"),
  ]);
  const offline = JSON.parse(offlineText);
  const manifest = JSON.parse(manifestText);
  const registeredImages = manifest.assets.map((asset) => asset.file).sort();

  assert.equal(offline.schemaVersion, "mancha-offline-pack-v1");
  assert.equal(offline.cacheVersion, "mancha-puzzle-v12");
  assert.deepEqual([...offline.images].sort(), registeredImages);
  assert.ok(offline.images.every((file) => file.endsWith(".png")));
  assert.ok(offline.core.includes("/data/puzzle-contract.json"));
  assert.ok(offline.core.includes("/data/prd-acceptance-matrix.json"));
  assert.ok(offline.core.includes("/qa"));
  assert.match(serviceWorker, /mancha-puzzle-v12/);
  assert.match(serviceWorker, /\/data\/prd-acceptance-matrix\.json/);
  assert.doesNotMatch(serviceWorker, /reward-sh\d+\.mp4/);
  assert.match(serviceWorker, /request\.mode === "navigate"/);
  assert.match(serviceWorker, /cache\.put\(pathname, response\.clone\(\)\)/);
  assert.match(serviceWorker, /caches\.match\(pathname\)/);
  assert.match(serviceWorker, /url\.pathname\.startsWith\("\/@"\)/);
  assert.match(serviceWorker, /url\.pathname\.startsWith\("\/app\/"\)/);
  assert.match(serviceWorker, /if \(isDevelopmentRequest\) return/);
  assert.match(serviceWorker, /url\.pathname\.startsWith\("\/_vinext\/"\)/);
  assert.match(page, /serviceWorker\.register\("\/sw\.js"\)/);
  assert.match(page, /process\.env\.NODE_ENV !== "production"/);
  assert.match(page, /registration\.unregister\(\)/);
  assert.match(viteConfig, /port:\s*3001/);
  assert.match(viteConfig, /strictPort:\s*true/);
  assert.match(viteConfig, /forwardConsole:\s*false/);
  for (const image of offline.images) {
    const info = await stat(new URL(`../public${image}`, import.meta.url));
    assert.ok(info.size > 100_000, image);
    assert.match(serviceWorker, new RegExp(image.replaceAll("/", "\\/")));
  }
});

test("the QA workbench persists revisioned records in the project D1 ledger", async () => {
  const [hostingText, contractText, schema, route, qaPage, migrationA, migrationB] = await Promise.all([
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
    readFile(new URL("../public/data/puzzle-contract.json", import.meta.url), "utf8"),
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/qa-ledger/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0000_charming_mastermind.sql", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_classy_dreadnoughts.sql", import.meta.url), "utf8"),
  ]);
  const hosting = JSON.parse(hostingText);
  const contract = JSON.parse(contractText);
  const contractPuzzleIds = contract.shots
    .flatMap((shot) => shot.rounds.map((round) => round.puzzleId))
    .sort();

  assert.equal(hosting.d1, "DB");
  assert.deepEqual([...QA_PUZZLE_IDS].sort(), contractPuzzleIds);
  assert.match(schema, /qaRecords = sqliteTable\("qa_records"/);
  assert.match(schema, /qaRecordHistory = sqliteTable\("qa_record_history"/);
  assert.match(route, /productionStateWriteAllowed: false/);
  assert.match(route, /error: "revision_conflict"/);
  assert.match(route, /INSERT OR IGNORE INTO qa_record_history/);
  assert.match(route, /COUNT\(\*\) FROM qa_record_history/);
  assert.match(route, /rejectUnauthorizedQaRequest/);
  assert.match(qaPage, /保存到项目 QA 台账/);
  assert.match(qaPage, /本机存储仅作断线草稿/);
  assert.doesNotMatch(qaPage, />保存本机 QA 记录</);
  assert.match(migrationA, /CREATE TABLE `qa_records`/);
  assert.match(migrationA, /CREATE TABLE `qa_record_history`/);
  assert.match(migrationB, /CREATE UNIQUE INDEX `idx_qa_record_history_puzzle_revision`/);
});

test("the project playtest ledger is anonymous, attested, immutable, and capped at ten", async () => {
  const [schema, dbHelper, route, qaPage, eventContractText, migration] = await Promise.all([
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../db/index.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/playtest-ledger/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../public/data/event-contract.json", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0002_massive_baron_strucker.sql", import.meta.url), "utf8"),
  ]);
  const eventContract = JSON.parse(eventContractText);

  assert.equal(PLAYTEST_LEDGER_MAXIMUM, 10);
  assert.equal(PLAYTEST_ATTESTATION_VERSION, "human-internal-playtest-v1");
  assert.equal(eventContract.identity, "anonymous_session_without_account");
  assert.equal(eventContract.qaEvidenceStorage, "project_d1_after_human_origin_attestation");
  assert.match(schema, /playtestRecords = sqliteTable\("playtest_records"/);
  assert.match(dbHelper, /CREATE TABLE IF NOT EXISTS playtest_records/);
  assert.match(route, /human_playtest_attestation_required/);
  assert.match(route, /INSERT OR IGNORE INTO playtest_records/);
  assert.match(route, /SELECT COUNT\(\*\) FROM playtest_records/);
  assert.match(route, /rejectUnauthorizedQaRequest/);
  assert.doesNotMatch(route, /DELETE FROM playtest_records|UPDATE playtest_records/);
  assert.match(qaPage, /来自真实人员的内部试玩，不是自动化、演示或合成数据/);
  assert.match(qaPage, /项目试玩台账已连接/);
  assert.match(qaPage, /清理本机断线副本/);
  assert.match(migration, /CREATE TABLE `playtest_records`/);
  assert.match(migration, /CREATE INDEX `idx_playtest_records_imported_at`/);
});

test("cross-cutting manual acceptance runs are attested, append-only, and cannot fake a pass", async () => {
  const [schema, dbHelper, route, panel, migration] = await Promise.all([
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../db/index.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/acceptance-ledger/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/qa/acceptance-run-panel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0003_volatile_photon.sql", import.meta.url), "utf8"),
  ]);
  const allowedTargets = {
    mobile_full_flow: [MOBILE_FULL_FLOW_TARGET],
    reward_video_av: ["XHC-S01-E01-SH001-CANDIDATE"],
    offline_weak_network: [OFFLINE_WEAK_NETWORK_TARGET],
  };
  const passingChecks = Object.fromEntries(
    ACCEPTANCE_RUN_CHECKLISTS.mobile_full_flow.map((key) => [key, true]),
  );
  const base = {
    runId: "42a9d992-9477-4d06-84ca-54b97a225c9a",
    runType: "mobile_full_flow",
    targetId: MOBILE_FULL_FLOW_TARGET,
    testerId: "blind-tester-01",
    deviceLabel: "real mobile browser",
    viewportWidth: 390,
    checks: passingChecks,
    notes: "",
  };
  const normalized = normalizeAcceptanceRunInput(base, allowedTargets);

  assert.equal(ACCEPTANCE_ATTESTATION_VERSION, "human-manual-acceptance-v1");
  assert.equal(ACCEPTANCE_LEDGER_MAXIMUM, 200);
  assert.ok(normalized);
  assert.equal(acceptanceRunOutcome(normalized.runType, normalized.checks), "passed");
  assert.equal(normalizeAcceptanceRunInput({ ...base, viewportWidth: 431 }, allowedTargets), null);
  assert.equal(normalizeAcceptanceRunInput({
    ...base,
    checks: { ...passingChecks, correctFeedbackUnderstood: false },
    notes: "",
  }, allowedTargets), null);
  const failed = normalizeAcceptanceRunInput({
    ...base,
    checks: { ...passingChecks, correctFeedbackUnderstood: false },
    notes: "正确反馈不够清楚",
  }, allowedTargets);
  assert.ok(failed);
  assert.equal(acceptanceRunOutcome(failed.runType, failed.checks), "failed");
  assert.match(schema, /acceptanceRunRecords = sqliteTable\("acceptance_run_records"/);
  assert.match(dbHelper, /CREATE TABLE IF NOT EXISTS acceptance_run_records/);
  assert.match(route, /human_acceptance_attestation_required/);
  assert.match(route, /productionStateWriteAllowed: false/);
  assert.match(route, /releaseStateWriteAllowed: false/);
  assert.match(route, /rejectUnauthorizedQaRequest/);
  assert.match(route, /INSERT OR IGNORE INTO acceptance_run_records/);
  assert.doesNotMatch(route, /DELETE FROM acceptance_run_records|UPDATE acceptance_run_records/);
  assert.match(panel, /真实人员手工执行的本次验收，不是自动化、演示或合成记录/);
  assert.match(panel, /失败记录不会被隐藏或覆盖/);
  assert.match(migration, /CREATE TABLE `acceptance_run_records`/);
  assert.match(migration, /CREATE INDEX `idx_acceptance_run_records_created_at`/);
});

test("the latest append-only acceptance result governs the cross-cutting evidence gate", () => {
  const makeRecord = (runType, targetId, outcome, createdAt) => ({
    runId: `${createdAt === "2026-08-20T10:00:00.000Z" ? "42a9d992" : "52a9d992"}-9477-4d06-84ca-54b97a225c9a`,
    runType,
    targetId,
    testerId: "manual-tester",
    deviceLabel: "real narrow-screen run",
    viewportWidth: 390,
    checks: {},
    notes: outcome === "failed" ? "manual regression observed" : "",
    outcome,
    contentHash: "a".repeat(64),
    attestationVersion: ACCEPTANCE_ATTESTATION_VERSION,
    createdAt,
  });
  const passing = [
    makeRecord("mobile_full_flow", MOBILE_FULL_FLOW_TARGET, "passed", "2026-08-20T10:00:00.000Z"),
    ...REWARD_VIDEO_TARGETS.map((targetId) => (
      makeRecord("reward_video_av", targetId, "passed", "2026-08-20T10:00:00.000Z")
    )),
    makeRecord("offline_weak_network", OFFLINE_WEAK_NETWORK_TARGET, "passed", "2026-08-20T10:00:00.000Z"),
  ];
  const passedSummary = summarizeAcceptanceRuns(passing);
  assert.equal(passedSummary.ready, true);
  assert.equal(passedSummary.mobileFullFlowPassed, true);
  assert.equal(passedSummary.rewardVideoPassedTargets.length, 3);
  assert.equal(passedSummary.offlineWeakNetworkPassed, true);

  const regressed = summarizeAcceptanceRuns([
    ...passing,
    makeRecord("reward_video_av", REWARD_VIDEO_TARGETS[1], "failed", "2026-08-20T11:00:00.000Z"),
  ]);
  assert.equal(regressed.ready, false);
  assert.deepEqual(regressed.rewardVideoPassedTargets, [REWARD_VIDEO_TARGETS[0], REWARD_VIDEO_TARGETS[2]]);
  assert.deepEqual(regressed.currentFailedTargets, [{
    runType: "reward_video_av",
    targetId: REWARD_VIDEO_TARGETS[1],
  }]);
});

test("the PRD acceptance matrix covers every P0 and P1 item without hiding external gates", async () => {
  const [matrixText, qaPage] = await Promise.all([
    readFile(new URL("../public/data/prd-acceptance-matrix.json", import.meta.url), "utf8"),
    readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8"),
  ]);
  const matrix = JSON.parse(matrixText);
  const requirements = matrix.requirements;
  const ids = requirements.map((item) => item.id);
  const acceptedStatuses = new Set([
    "verified_local",
    "implemented_awaiting_human_evidence",
    "conditional_not_unlocked",
    "external_approval_required",
    "not_in_v0_1",
  ]);

  assert.equal(matrix.schemaVersion, "mancha-prd-acceptance-matrix-v2");
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    ids.filter((id) => id.startsWith("P0-")),
    Array.from({ length: 12 }, (_, index) => `P0-${String(index + 1).padStart(2, "0")}`),
  );
  assert.deepEqual(
    ids.filter((id) => id.startsWith("P1-")),
    Array.from({ length: 6 }, (_, index) => `P1-${String(index + 1).padStart(2, "0")}`),
  );
  assert.deepEqual(
    ids.filter((id) => id.startsWith("UX-")),
    Array.from({ length: 4 }, (_, index) => `UX-${String(index + 1).padStart(2, "0")}`),
  );
  assert.ok(requirements.every((item) => acceptedStatuses.has(item.status)));
  assert.ok(requirements.every((item) => item.evidence.length > 0));
  assert.equal(requirements.find((item) => item.id === "EXP-01")?.status, "conditional_not_unlocked");
  assert.equal(requirements.find((item) => item.id === "REL-01")?.status, "external_approval_required");
  assert.equal(requirements.find((item) => item.id === "NG-01")?.status, "not_in_v0_1");
  assert.ok(requirements.some((item) => item.status === "implemented_awaiting_human_evidence"));
  assert.doesNotMatch(JSON.stringify(matrix), /林小满|小铁/);
  assert.match(qaPage, /PRD 逐条验收矩阵与证据状态/);

  for (const evidencePath of new Set(requirements.flatMap((item) => item.evidence))) {
    const evidenceInfo = await stat(new URL(`../${evidencePath}`, import.meta.url));
    assert.ok(evidenceInfo.isFile(), `${evidencePath} must be a real evidence file`);
  }
});

test("polygon hotspots normalize their hit area without losing the registered outline", () => {
  assert.deepEqual(
    polygonHotspotStyle([[10, 20], [30, 20], [30, 60], [10, 60]]),
    {
      left: "10%",
      top: "20%",
      width: "20%",
      height: "40%",
      margin: 0,
      clipPath: "polygon(0.00% 0.00%, 100.00% 0.00%, 100.00% 100.00%, 0.00% 100.00%)",
    },
  );
  assert.throws(() => polygonHotspotStyle([[10, 20], [30, 20]]), /at least three/);
});

test("QA hotspot styles mirror the player's 52px target and registered polygon", () => {
  assert.deepEqual(
    qaRegisteredHotspotStyle({ x: 0.82, y: 0.22, shape: "circle", radius: 0.079 }, 52),
    {
      left: "82%",
      top: "22%",
      width: "52px",
      height: "52px",
      margin: 0,
      transform: "translate(-50%, -50%)",
    },
  );
  assert.deepEqual(
    qaRegisteredHotspotStyle({
      x: 0.83,
      y: 0.2,
      shape: "polygon",
      points: [[0.74, 0.2], [0.79, 0.11], [0.88, 0.13], [0.92, 0.21]],
    }, 52),
    {
      left: "74%",
      top: "11%",
      width: "18%",
      height: "10%",
      margin: 0,
      clipPath: "polygon(0.00% 90.00%, 27.78% 0.00%, 77.78% 20.00%, 100.00% 100.00%)",
      minWidth: "52px",
      minHeight: "52px",
    },
  );
});

test("share card copy reports anonymous performance without leaking puzzle answers", () => {
  const card = buildShareCardCopy({
    shots: 3,
    rounds: 9,
    mistakes: 2,
    hints: 1,
    elapsedSeconds: 125,
  });
  assert.equal(card.progress, "3 镜 / 9 回合");
  assert.deepEqual(card.metrics, ["完成用时 2:05", "误触 2 次", "提示 1 次"]);
  assert.match(card.disclosure, /不含关卡答案/);
  assert.doesNotMatch(JSON.stringify(card), /警示灯|定位标记|正确顺序|热点/);
});

test("QA status requires the maker and two distinct blind reviewers", () => {
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "",
    qaATechnicalPassed: true,
    qaBBlindPassed: false,
  }), "qa_a_passed");
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "QA-A",
    blindViewportWidth: 390,
    qaATechnicalPassed: true,
    qaBBlindPassed: true,
  }), "blocked_same_reviewer");
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "qa-b",
    blindViewportWidth: 390,
    qaATechnicalPassed: true,
    qaBBlindPassed: true,
  }), "qa_b_passed");
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "qa-b",
    blindViewportWidth: 500,
    qaATechnicalPassed: true,
    qaBBlindPassed: true,
  }), "blocked_invalid_viewport");
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "qa-b",
    secondBlindReviewer: "QA-B",
    blindViewportWidth: 390,
    secondBlindViewportWidth: 390,
    qaATechnicalPassed: true,
    qaBBlindPassed: true,
    qaCBlindPassed: true,
  }), "blocked_same_reviewer");
  assert.equal(evaluateQaReview({
    maker: "qa-a",
    blindReviewer: "qa-b",
    secondBlindReviewer: "qa-c",
    blindViewportWidth: 360,
    secondBlindViewportWidth: 430,
    qaATechnicalPassed: true,
    qaBBlindPassed: true,
    qaCBlindPassed: true,
  }), "qa_passed");
  assert.deepEqual(
    normalizedHotspotPoint(
      { x: 250, y: 125 },
      { left: 100, top: 50, width: 200, height: 100 },
    ),
    { x: 0.75, y: 0.75 },
  );
  assert.deepEqual(
    normalizedHotspotPoint(
      { x: 10, y: 999 },
      { left: 100, top: 50, width: 200, height: 100 },
    ),
    { x: 0, y: 1 },
  );
});

test("Chinese and English UI slots stay structurally aligned", () => {
  const chineseKeys = Object.keys(UI_COPY["zh-CN"]).sort();
  const englishKeys = Object.keys(UI_COPY["en-US"]).sort();
  assert.deepEqual(englishKeys, chineseKeys);
  assert.deepEqual(
    Object.keys(UI_COPY["en-US"].modes).sort(),
    Object.keys(UI_COPY["zh-CN"].modes).sort(),
  );
  assert.equal(UI_COPY["zh-CN"].share, "生成无答案成绩卡");
  assert.equal(UI_COPY["en-US"].share, "Create answer-free card");
});

test("playtest aggregation applies the PRD metrics without claiming a result below five sessions", () => {
  const successful = {
    progress: { sessionId: "session-success", currentLevel: 3, fairnessFeedback: "fair" },
    events: [
      { name: "episode_view", data: { viewportWidth: 390 } },
      { name: "puzzle_complete", puzzleId: "MC-XHC-S01-E01-SH001-R01", data: { hints: 0 } },
      { name: "shot_complete", shotId: "SH001", data: {} },
      { name: "reward_video_start", shotId: "SH001", data: { rewardVideoId: "reward-sh001" } },
      { name: "reward_video_complete", shotId: "SH001", data: { rewardVideoId: "reward-sh001", completed: true } },
      { name: "next_shot_click", shotId: "SH001", data: { fromShotId: "SH001", rewardWatched: true, toShot: "episode_complete" } },
    ],
  };
  const partial = {
    progress: { sessionId: "session-partial", currentLevel: 1, fairnessFeedback: "unfair" },
    events: [
      { name: "episode_view", data: { viewportWidth: 360 } },
      { name: "puzzle_complete", puzzleId: "MC-XHC-S01-E01-SH001-R01", data: { hints: 1 } },
      { name: "shot_complete", shotId: "SH001", data: {} },
      { name: "reward_video_start", shotId: "SH001", data: { rewardVideoId: "reward-sh001" } },
    ],
  };
  const twoSessions = aggregatePlaytests([successful, partial]);
  assert.equal(twoSessions.sampleReady, false);
  assert.deepEqual(twoSessions.metrics, {
    tutorialUnderstandingRate: 50,
    firstShotCompletionRate: 100,
    episodeCompletionRate: 50,
    rewardVideoCompletionRate: 50,
    postRewardNextClickRate: 100,
    unfairFeedbackRate: 50,
  });
  assert.equal(twoSessions.fairnessResponses, 2);
  assert.equal(twoSessions.fairnessSampleReady, false);
  const fiveUnique = Array.from({ length: 5 }, (_, index) => ({
    ...successful,
    progress: { ...successful.progress, sessionId: `session-${index}` },
  }));
  assert.equal(aggregatePlaytests(fiveUnique).sampleReady, true);
  assert.equal(aggregatePlaytests(fiveUnique).fairnessSampleReady, true);
  const duplicated = aggregatePlaytests([successful, successful, partial]);
  assert.equal(duplicated.sessions, 2);
  assert.equal(duplicated.duplicateSessions, 1);
  const desktopOnly = aggregatePlaytests([{
    ...successful,
    progress: { ...successful.progress, sessionId: "desktop" },
    events: [{ name: "episode_view", data: { viewportWidth: 1200 } }],
  }]);
  assert.equal(desktopOnly.sessions, 0);
  assert.equal(desktopOnly.ineligibleViewportSessions, 1);
});

test("playtest evidence imports merge across batches, persist unique sessions, and enforce the ten-person cap", async () => {
  const makeBundle = (sessionId, viewportWidth = 390) => ({
    progress: { sessionId, currentLevel: 3, fairnessFeedback: "fair" },
    events: [
      { id: `${sessionId}-start`, name: "session_start", data: {} },
      { id: `${sessionId}-view`, name: "episode_view", data: { viewportWidth } },
    ],
  });
  const current = [makeBundle("session-01"), makeBundle("session-02")];
  const incoming = [
    makeBundle("session-02"),
    ...Array.from({ length: 10 }, (_, index) => makeBundle(`session-${String(index + 3).padStart(2, "0")}`)),
    { progress: { sessionId: "missing-events" } },
  ];
  const merged = mergePlaytestBundles(current, incoming);

  assert.equal(merged.bundles.length, 10);
  assert.equal(merged.duplicateSessions, 1);
  assert.equal(merged.invalidBundles, 1);
  assert.equal(merged.overflowBundles, 2);
  assert.equal(playtestSessionId(merged.bundles[0]), "session-01");
  assert.equal(normalizePlaytestBundle(null), null);
  assert.equal(normalizePlaytestBundle({ events: [] }), null);

  const qaPage = await readFile(new URL("../app/qa/page.tsx", import.meta.url), "utf8");
  assert.match(qaPage, /mancha-v01-playtest-evidence/);
  assert.match(qaPage, /清理本机断线副本/);
  assert.match(qaPage, /mergePlaytestBundles\(playtests, parsed\)/);
});

test("reward funnel metrics count each reward once despite pause, replay, or duplicate events", async () => {
  const events = [
    { name: "reward_video_start", data: { rewardVideoId: "reward-1" } },
    { name: "reward_video_start", data: { rewardVideoId: "reward-1" } },
    { name: "reward_video_complete", data: { rewardVideoId: "reward-1", completed: true } },
    { name: "reward_video_complete", data: { rewardVideoId: "reward-1", completed: true } },
    { name: "next_shot_click", shotId: "SH001", data: { fromShotId: "SH001", rewardWatched: true } },
    { name: "next_shot_click", shotId: "SH001", data: { fromShotId: "SH001", rewardWatched: true } },
    { name: "reward_video_start", data: { rewardVideoId: "reward-2" } },
  ];
  assert.deepEqual(rewardFunnelCounts(events), {
    starts: 2,
    completes: 1,
    nextClicks: 1,
  });

  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /playTrackedRef/);
  assert.match(page, /videoAttemptStartedAtRef/);
  assert.match(page, /loadMsRef\.current = Math\.max/);
  assert.match(page, /onPlay=\{trackFirstPlay\}/);
  assert.doesNotMatch(page, /rewardOpenedAt/);
});

test("full-episode expansion stays gated while preserving canonical names and source hashes", async () => {
  const gate = JSON.parse(
    await readFile(new URL("../public/data/expansion-gate.json", import.meta.url), "utf8"),
  );
  assert.equal(gate.schemaVersion, "mancha-expansion-gate-v1");
  assert.equal(gate.currentPlayablePackage.rounds, 9);
  assert.equal(gate.targetExpansion.status, "blocked_waiting_for_real_playtest_gate");
  assert.deepEqual(gate.targetExpansion.shots, ["SH002", "SH004"]);
  assert.equal(gate.requiredEvidence.anonymousPlaytestSessions.minimum, 5);
  assert.deepEqual(gate.candidateShots[0].namedSubjects, ["林见星", "螺丝"]);
  assert.deepEqual(gate.candidateShots[1].namedSubjects, ["林见星"]);
  assert.match(JSON.stringify(gate), /d7688daac8ddcf6f2d32990b15ef5761bd962415554339d25093d59169e0009e/);
  assert.match(JSON.stringify(gate), /752df871505a4da4b4eb53281d61148edc301d1cb5ff6d29f0664ca929ed694f/);
  assert.doesNotMatch(JSON.stringify(gate), /林小满|小铁/);
});

test("event contract uses PRD field names and reports mixed-mode shots honestly", async () => {
  const [contractText, page] = await Promise.all([
    readFile(new URL("../public/data/event-contract.json", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  const contract = JSON.parse(contractText);
  assert.equal(contract.schemaVersion, "mancha-event-contract-v1");
  assert.equal(contract.storage, "player_events_device_local_then_explicit_qa_import");
  assert.equal(contract.qaEvidenceStorage, "project_d1_after_human_origin_attestation");
  assert.equal(contract.privacy.collectPersonalProfile, false);
  assert.equal(
    contract.coordinateSystems["difference_tap.x_y"],
    "normalized_0_to_1_after_inverse_zoom_pan",
  );
  assert.deepEqual(
    [normalizeTapCoordinate(-10), normalizeTapCoordinate(37.891), normalizeTapCoordinate(120)],
    [0, 0.3789, 1],
  );
  assert.match(page, /createSessionEvents\("storage_recovery"\)/);
  assert.deepEqual(contract.events.next_shot_click, ["fromShotId", "toShotId", "delayMs"]);
  assert.equal(shotModeFromRounds(["controlled_difference"]), "controlled_difference");
  assert.equal(
    shotModeFromRounds(["director_choice", "controlled_difference", "controlled_difference"]),
    "mixed",
  );
  assert.deepEqual(buildNextShotPayload("SH003", "SH005", true, 120.6), {
    fromShotId: "SH003",
    toShotId: "SH005",
    rewardWatched: true,
    delayMs: 121,
  });
});

test("game asset governance cannot skip rights, QA, or mutate production status", async () => {
  const [ledgerText, manifestText] = await Promise.all([
    readFile(new URL("../public/data/game-asset-ledger.json", import.meta.url), "utf8"),
    readFile(new URL("../public/data/content-manifest.json", import.meta.url), "utf8"),
  ]);
  const ledger = JSON.parse(ledgerText);
  const manifest = JSON.parse(manifestText);
  assert.deepEqual(ledger.stateMachine, GAME_ASSET_STATES);
  assert.equal(ledger.productionStatePolicy, "read_only_never_promoted_by_game");
  assert.deepEqual(
    ledger.assets.map((asset) => asset.file).sort(),
    [
      ...manifest.assets.map((asset) => asset.file),
      ...manifest.rewardVideos.map((asset) => asset.file),
    ].sort(),
  );
  assert.ok(ledger.assets.every((asset) => asset.gameState === "discovered"));
  assert.ok(ledger.assets.every((asset) => asset.blockers.includes("game_rights_unverified")));
  assert.equal(ledger.assets.filter((asset) => asset.assetType === "reward_video").length, 3);
  assert.ok(ledger.assets.filter((asset) => asset.assetType === "reward_video").every((asset) => (
    asset.blockers.includes("production_registration_unverified")
  )));
  for (const manifestAsset of manifest.assets) {
    const ledgerAsset = ledger.assets.find((asset) => asset.file === manifestAsset.file);
    assert.ok(ledgerAsset, `${manifestAsset.file} must exist in the game-asset ledger`);
    assert.equal(
      ledgerAsset.sourceAssetKey,
      `${manifestAsset.sourceUid}|${manifestAsset.sourceVersion}|${manifestAsset.sourceSha256}`,
    );
    assert.equal(
      ledgerAsset.productionStatus,
      `${manifestAsset.productionSampleStatus} / ${manifestAsset.productionResultStatus}`,
      `${manifestAsset.file} production status drifted from the read-only source record`,
    );
    if (manifestAsset.sourceRecord.resultBucket === "historicalGeneratedResults") {
      assert.match(ledgerAsset.history[0].reason, /历史生成结果/);
    }
  }
  assert.equal(canTransitionGameAsset("discovered", "rights_checked"), true);
  assert.equal(canTransitionGameAsset("discovered", "candidate"), false);
  assert.equal(canTransitionGameAsset("annotated", "qa_passed"), true);
  assert.equal(canTransitionGameAsset("qa_passed", "publishable"), true);
  assert.throws(
    () => requireGameAssetTransition("discovered", "publishable", "skip gates"),
    /Illegal game-asset transition/,
  );
});

test("a completed shot resumes its settlement after refresh without revoking the reward", () => {
  const results = [
    { shotId: "SH001", rating: "A" },
    { shotId: "SH003", rating: "S" },
  ];
  assert.deepEqual(findPendingShotResult(1, 1, "SH003", results), {
    shotId: "SH003",
    rating: "S",
  });
  assert.equal(findPendingShotResult(0, 1, "SH003", results), null);
  assert.equal(findPendingShotResult(null, 1, "SH003", results), null);
});

test("content production metrics require real timings and three QA-passed tasks per sampled shot", () => {
  const report = aggregateContentProduction([
    { puzzleId: "MC-XHC-S01-E01-SH001-R01", mode: "controlled_difference", productionMinutes: 8, qaStatus: "qa_passed" },
    { puzzleId: "MC-XHC-S01-E01-SH001-R02", mode: "controlled_difference", productionMinutes: 10, qaStatus: "qa_passed" },
    { puzzleId: "MC-XHC-S01-E01-SH001-R03", mode: "controlled_difference", productionMinutes: 12, qaStatus: "qa_passed" },
    { puzzleId: "MC-XHC-S01-E01-SH003-R01", mode: "director_choice", productionMinutes: 4, qaStatus: "qa_a_passed" },
    { puzzleId: "MC-XHC-S01-E01-SH003-R02", mode: "controlled_difference", productionMinutes: null, qaStatus: "draft" },
    { puzzleId: "MC-XHC-S01-E01-SH003-R03", mode: "controlled_difference", productionMinutes: null, qaStatus: "draft" },
  ]);
  assert.deepEqual(report, {
    controlledDifferenceSamples: 3,
    controlledDifferenceMedianMinutes: 10,
    sampledShots: 1,
    qualifyingShots: 1,
    qualifyingShotRate: 100,
  });
  assert.deepEqual(aggregateContentProduction([]), {
    controlledDifferenceSamples: 0,
    controlledDifferenceMedianMinutes: null,
    sampledShots: 0,
    qualifyingShots: 0,
    qualifyingShotRate: null,
  });
});

test("difference rounds use a 30-second clock and deduct three seconds per wrong tap", async () => {
  assert.equal(DIFFERENCE_ROUND_SECONDS, 30);
  assert.equal(DIFFERENCE_ROUND_MS, 30_000);
  assert.equal(MISTAKE_PENALTY_SECONDS, 3);
  assert.equal(subtractElapsedTime(30_000, 1_250), 28_750);
  assert.equal(applyMistakeTimePenalty(28_750), 25_750);
  assert.equal(applyMistakeTimePenalty(2_000), 0);
  assert.equal(
    restoreDifferenceTime("2026-08-24T00:00:00.000Z", 2, Date.parse("2026-08-24T00:00:10.000Z")),
    14_000,
  );
  assert.deepEqual(
    [formatCountdown(30_000), formatCountdown(1), formatCountdown(0)],
    ["00:30", "00:01", "00:00"],
  );
  assert.deepEqual(
    [countdownSeconds(10_001), countdownTone(10_001), countdownTone(10_000), countdownTone(5_000), countdownTone(0)],
    [11, "steady", "warning", "critical", "expired"],
  );

  const [page, eventContractText] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../public/data/event-contract.json", import.meta.url), "utf8"),
  ]);
  const eventContract = JSON.parse(eventContractText);
  assert.match(page, /role="timer"/);
  assert.match(page, /timerRulesVersion:\s*1/);
  assert.match(page, /currentTimerRules \? parsed\.mistakes : 0/);
  assert.match(page, /round\.mode !== "controlled_difference" && shouldOpenFailure\(mistakes\)/);
  assert.match(page, /openTimedFailure\("mistake_penalty"\)/);
  assert.match(page, /倒计时归零，质检失败/);
  assert.deepEqual(eventContract.events.countdown_penalty, [
    "puzzleId", "reason", "penaltySeconds", "remainingSeconds",
  ]);
  assert.deepEqual(eventContract.events.puzzle_timeout, [
    "puzzleId", "trigger", "timeLimitSeconds",
  ]);
});

test("the teaching round highlights only its first target while non-difference modes retain a mistake cap", () => {
  assert.equal(shouldOpenFailure(2), false);
  assert.equal(shouldOpenFailure(3), true);
  assert.equal(tutorialHighlightId(0, 0, [], ["lamp", "meter", "bolt"]), "lamp");
  assert.equal(tutorialHighlightId(0, 0, ["lamp"], ["lamp", "meter", "bolt"]), null);
  assert.equal(tutorialHighlightId(0, 1, [], ["countdown"]), null);
});

test("the MVP evidence gate requires every metric, all nine blind-QA records, and cross-cutting manual acceptance", () => {
  const passing = {
    playtest: {
      sessions: 5,
      fairnessResponses: 5,
      metrics: {
        tutorialUnderstandingRate: 100,
        firstShotCompletionRate: 80,
        episodeCompletionRate: 40,
        rewardVideoCompletionRate: 90,
        postRewardNextClickRate: 40,
        unfairFeedbackRate: 0,
      },
    },
    content: {
      controlledDifferenceSamples: 7,
      controlledDifferenceMedianMinutes: 9,
      sampledShots: 3,
      qualifyingShotRate: 67,
    },
    qaPassedPuzzles: 9,
    totalPuzzles: 9,
    crossAcceptance: {
      totalRecords: 5,
      currentTargets: 5,
      mobileFullFlowPassed: true,
      rewardVideoPassedTargets: [...REWARD_VIDEO_TARGETS],
      rewardVideoRequiredTargets: [...REWARD_VIDEO_TARGETS],
      offlineWeakNetworkPassed: true,
      currentFailedTargets: [],
      ready: true,
    },
  };
  assert.deepEqual(evaluateMvpGate(passing), {
    readyForHumanExpansionDecision: true,
    reasons: [],
    releaseAllowed: false,
  });
  const blocked = evaluateMvpGate({
    ...passing,
    playtest: { ...passing.playtest, sessions: 4 },
    qaPassedPuzzles: 8,
  });
  assert.equal(blocked.readyForHumanExpansionDecision, false);
  assert.deepEqual(blocked.reasons.map((reason) => reason.code), ["playtest_sessions", "blind_qa"]);
  assert.equal(blocked.releaseAllowed, false);
  const missingCrossAcceptance = evaluateMvpGate({
    ...passing,
    crossAcceptance: summarizeAcceptanceRuns([]),
  });
  assert.deepEqual(missingCrossAcceptance.reasons.map((reason) => reason.code), [
    "mobile_full_flow",
    "reward_video_av",
    "offline_weak_network",
  ]);
  assert.equal(missingCrossAcceptance.readyForHumanExpansionDecision, false);
});

test("public release remains impossible until a carrier and every approval are explicit", async () => {
  const gate = JSON.parse(
    await readFile(new URL("../public/data/release-gate.json", import.meta.url), "utf8"),
  );
  assert.equal(gate.schemaVersion, "mancha-release-gate-v1");
  assert.equal(gate.targetCarrier, null);
  assert.equal(gate.externalReleaseAllowed, false);
  assert.equal(gate.status, "blocked_missing_release_evidence");
  assert.ok(Object.values(gate.requirements).every((value) => value === false));
  assert.ok(gate.rules.some((rule) => rule.includes("不等于允许公开上线")));
});

test("QA JSON handoff merges empty roles but blocks conflicting reviewer evidence", () => {
  const puzzleId = "MC-XHC-S01-E01-SH001-R01";
  const current = {
    [puzzleId]: {
      maker: "qa-a",
      qaATechnicalPassed: true,
      updatedAt: "2026-08-20T08:00:00.000Z",
    },
  };
  const incoming = {
    [puzzleId]: {
      blindReviewer: "qa-b",
      blindViewportWidth: 390,
      qaBBlindPassed: true,
      secondBlindReviewer: "qa-c",
      secondBlindViewportWidth: 390,
      qaCBlindPassed: true,
      productionMinutes: 9,
      updatedAt: "2026-08-20T09:00:00.000Z",
    },
    "MC-UNKNOWN": { maker: "ignored" },
  };
  const merged = mergeQaRecordMaps(current, incoming, [puzzleId]);
  assert.equal(merged.conflicts.length, 0);
  assert.equal(merged.ignoredUnknownPuzzles, 1);
  assert.equal(evaluateQaReview(merged.drafts[puzzleId]), "qa_passed");
  const conflict = mergeQaRecordMaps(merged.drafts, {
    [puzzleId]: {
      blindReviewer: "different-person",
      blindViewportWidth: 390,
      qaBBlindPassed: true,
    },
  }, [puzzleId]);
  assert.deepEqual(conflict.conflicts, [{ puzzleId, field: "blindReviewer" }]);
  assert.equal(conflict.drafts[puzzleId].blindReviewer, "qa-b");
  assert.equal(conflict.drafts[puzzleId].qaBBlindPassed, false);
});
