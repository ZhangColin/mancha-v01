"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { evaluateQaReview, normalizedHotspotPoint } from "../qa-logic";
import { aggregatePlaytests, type PlaytestBundle } from "../playtest-report";
import { aggregateContentProduction } from "../content-metrics";
import { evaluateMvpGate } from "../mvp-gate";
import { mergeQaRecordMaps, type QaRecordDraft } from "../qa-records";
import { mergePlaytestBundles } from "../playtest-records";
import type { QaLedgerRecord, QaLedgerResponse } from "../qa-ledger-contract";
import {
  PLAYTEST_ATTESTATION_VERSION,
  type PlaytestLedgerResponse,
} from "../playtest-ledger-contract";
import { summarizeAcceptanceRuns } from "../acceptance-gate";
import type {
  AcceptanceLedgerResponse,
  AcceptanceRunRecord,
} from "../acceptance-run-contract";
import AcceptanceRunPanel from "./acceptance-run-panel";
import { qaRegisteredHotspotStyle } from "../qa-hotspot-logic";

type Hotspot = {
  id: string;
  x: number;
  y: number;
  shape: "circle" | "polygon";
  radius?: number;
  points?: readonly (readonly [number, number])[];
  explanation: string;
};

type DifficultyProfile = {
  id: string;
  visualContrast: string;
  hitTargetCssPx: number;
  broadRegionGuidance: boolean;
};

type Puzzle = {
  puzzleId: string;
  mode: string;
  difficulty?: number;
  pair?: { imageA: string; imageB: string };
  observationWindow?: {
    renderMode: "object-cover" | "background-crop";
    objectPosition?: string;
    backgroundSize?: string;
    backgroundPosition?: string;
  };
  continuityContract?: string[];
  candidates?: { id: string; image: string; sha256: string; label: string }[];
  correctAnswer?: string;
  answerExplanation?: string;
  panelExtraction?: { source: string; grid: string; revision: number };
  orderedFrames?: { id: number; timeSec: number; label: string }[];
  correctOrder?: number[];
  hotspots?: Hotspot[];
  qaStatus: string;
  qaRevision: number;
};

type ReviewDraft = QaRecordDraft;
type LedgerState = "loading" | "connected" | "local_fallback";

const STORAGE_KEY = "mancha-v01-qa-review-drafts";
const PLAYTEST_STORAGE_KEY = "mancha-v01-playtest-evidence";

const emptyDraft = (): ReviewDraft => ({
  maker: "",
  blindReviewer: "",
  secondBlindReviewer: "",
  blindViewportWidth: null,
  secondBlindViewportWidth: null,
  qaATechnicalPassed: false,
  qaBBlindPassed: false,
  qaCBlindPassed: false,
  productionMinutes: null,
  draftPoints: [],
  updatedAt: new Date().toISOString(),
});

export default function QaWorkbench() {
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [difficultyProfile, setDifficultyProfile] = useState<DifficultyProfile | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ReviewDraft>>({});
  const [notice, setNotice] = useState("载入关卡合同中…");
  const [playtests, setPlaytests] = useState<PlaytestBundle[]>([]);
  const [projectPlaytests, setProjectPlaytests] = useState<PlaytestBundle[]>([]);
  const [playtestLedgerState, setPlaytestLedgerState] = useState<LedgerState>("loading");
  const [playtestAttested, setPlaytestAttested] = useState(false);
  const [ledgerState, setLedgerState] = useState<LedgerState>("loading");
  const [ledgerRevisions, setLedgerRevisions] = useState<Record<string, number>>({});
  const [ledgerHistoryCounts, setLedgerHistoryCounts] = useState<Record<string, number>>({});
  const [savingLedger, setSavingLedger] = useState(false);
  const [acceptanceRecords, setAcceptanceRecords] = useState<AcceptanceRunRecord[]>([]);
  const [acceptanceLedgerState, setAcceptanceLedgerState] = useState<"loading" | "connected" | "unavailable">("loading");
  const [authState, setAuthState] = useState<"checking" | "locked" | "authorized">("checking");
  const [authPassword, setAuthPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authPending, setAuthPending] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/qa-auth", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { authorized: false })
      .then((payload: { authorized?: boolean }) => {
        if (active) setAuthState(payload.authorized ? "authorized" : "locked");
      })
      .catch(() => {
        if (active) setAuthState("locked");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authState !== "authorized") return;
    let active = true;
    Promise.all([
      fetch("/data/puzzle-contract.json").then((response) => {
        if (!response.ok) throw new Error("contract unavailable");
        return response.json();
      }),
      fetch("/api/qa-ledger")
        .then((response) => response.ok ? response.json() as Promise<QaLedgerResponse> : null)
        .catch(() => null),
      fetch("/api/playtest-ledger")
        .then((response) => response.ok ? response.json() as Promise<PlaytestLedgerResponse> : null)
        .catch(() => null),
      fetch("/api/acceptance-ledger")
        .then((response) => response.ok ? response.json() as Promise<AcceptanceLedgerResponse> : null)
        .catch(() => null),
      Promise.resolve(localStorage.getItem(STORAGE_KEY)),
      Promise.resolve(localStorage.getItem(PLAYTEST_STORAGE_KEY)),
    ]).then(([contract, ledger, playtestLedger, acceptanceLedger, saved, savedPlaytests]) => {
      if (!active) return;
      const contractPuzzles = contract.shots
        .flatMap((shot: { rounds: Puzzle[] }) => shot.rounds);
      const allowedPuzzleIds = contractPuzzles.map((item: Puzzle) => item.puzzleId);
      setPuzzles(contractPuzzles);
      setDifficultyProfile(contract.difficultyProfile ?? null);
      setSelectedId(contractPuzzles[0]?.puzzleId ?? "");
      let localDrafts: Record<string, unknown> = {};
      try {
        const parsed = saved ? JSON.parse(saved) : {};
        localDrafts = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
      const remoteDrafts = Object.fromEntries(
        (ledger?.records ?? []).map((record) => [record.puzzleId, record.draft]),
      );
      const mergedDrafts = mergeQaRecordMaps(remoteDrafts, localDrafts, allowedPuzzleIds);
      setDrafts(mergedDrafts.drafts);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedDrafts.drafts));
      setLedgerRevisions(Object.fromEntries(
        (ledger?.records ?? []).map((record) => [record.puzzleId, record.revision]),
      ));
      setLedgerHistoryCounts(Object.fromEntries(
        (ledger?.records ?? []).map((record) => [record.puzzleId, record.historyCount]),
      ));
      setLedgerState(ledger ? "connected" : "local_fallback");
      let restoredPlaytests: unknown[] = [];
      try {
        const parsed = savedPlaytests ? JSON.parse(savedPlaytests) : [];
        restoredPlaytests = Array.isArray(parsed) ? parsed : [];
      } catch {
        localStorage.removeItem(PLAYTEST_STORAGE_KEY);
      }
      const remotePlaytests = (playtestLedger?.records ?? []).map((record) => record.bundle);
      const restored = mergePlaytestBundles(remotePlaytests, restoredPlaytests);
      const restoredBundles = restored.bundles as PlaytestBundle[];
      setProjectPlaytests(remotePlaytests as PlaytestBundle[]);
      setPlaytests(restoredBundles);
      localStorage.setItem(PLAYTEST_STORAGE_KEY, JSON.stringify(restoredBundles));
      setPlaytestLedgerState(playtestLedger ? "connected" : "local_fallback");
      setAcceptanceRecords(acceptanceLedger?.records ?? []);
      setAcceptanceLedgerState(acceptanceLedger ? "connected" : "unavailable");
      if (!ledger) {
        setNotice(`项目 QA 台账暂不可用，当前仅保存在本机草稿；已恢复 ${restored.bundles.length} 份本机试玩记录。`);
      } else if (mergedDrafts.conflicts.length > 0) {
        setNotice(`项目台账与本机草稿有 ${mergedDrafts.conflicts.length} 个冲突字段；已保留项目值并撤销相关通过状态，请逐关复核后保存。`);
      } else if (!playtestLedger) {
        setNotice(`项目 QA 台账已连接；项目试玩台账暂不可用，${restoredBundles.length} 份试玩记录当前仅作本机断线副本。`);
      } else if (!acceptanceLedger) {
        setNotice(`项目 QA 与试玩台账已连接；跨项人工验收台账暂不可用，不会把未保存内容计作证据。`);
      } else {
        setNotice(`三个项目台账已连接；已载入 ${ledger.records.length} 关 QA、${remotePlaytests.length} 份匿名试玩和 ${acceptanceLedger.records.length} 条跨项验收证据。`);
      }
    }).catch(() => {
      if (active) setNotice("关卡合同载入失败，请确认本地服务正在运行。");
    });
    return () => {
      active = false;
    };
  }, [authState]);

  const puzzle = puzzles.find((item) => item.puzzleId === selectedId) ?? null;
  const draft = drafts[selectedId] ?? emptyDraft();
  const status = evaluateQaReview(draft);
  const statusCopy = {
    draft: "待 QA-A 技术检查",
    qa_a_passed: "QA-A 已通过，等待第 1 名独立盲测者",
    qa_b_passed: "第 1 名盲测者已通过，等待第 2 名独立盲测者",
    blocked_same_reviewer: "已阻止：制作人与两名盲测者必须互不相同",
    blocked_invalid_viewport: "已阻止：两次盲测都必须记录 360–430 CSS px 的实际视口宽度",
    qa_passed: "技术检查与两人独立盲测均已通过",
  }[status];
  const registeredHotspots = useMemo(() => puzzle?.hotspots ?? [], [puzzle]);
  const playtestReport = useMemo(() => aggregatePlaytests(playtests), [playtests]);
  const contentReport = useMemo(() => aggregateContentProduction(puzzles.map((item) => ({
    puzzleId: item.puzzleId,
    mode: item.mode,
    productionMinutes: drafts[item.puzzleId]?.productionMinutes ?? null,
    qaStatus: evaluateQaReview(drafts[item.puzzleId] ?? emptyDraft()),
  }))), [drafts, puzzles]);
  const qaPassedPuzzles = useMemo(() => puzzles.filter((item) => (
    evaluateQaReview(drafts[item.puzzleId] ?? emptyDraft()) === "qa_passed"
  )).length, [drafts, puzzles]);
  const crossAcceptance = useMemo(
    () => summarizeAcceptanceRuns(acceptanceRecords),
    [acceptanceRecords],
  );
  const mvpGate = useMemo(() => evaluateMvpGate({
    playtest: playtestReport,
    content: contentReport,
    qaPassedPuzzles,
    totalPuzzles: puzzles.length,
    crossAcceptance,
  }), [contentReport, crossAcceptance, playtestReport, puzzles.length, qaPassedPuzzles]);

  function updateDraft(patch: Partial<ReviewDraft>) {
    setDrafts((current) => ({
      ...current,
      [selectedId]: {
        ...(current[selectedId] ?? emptyDraft()),
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  }

  async function saveDraft() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
    if (!selectedId) return;
    if (ledgerState !== "connected") {
      setNotice(`项目台账不可用，本次只保存了本机草稿：${status}`);
      return;
    }
    setSavingLedger(true);
    try {
      const response = await fetch("/api/qa-ledger", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          puzzleId: selectedId,
          draft,
          baseRevision: ledgerRevisions[selectedId] ?? 0,
        }),
      });
      const payload = await response.json() as {
        error?: string;
        current?: QaLedgerRecord | null;
        records?: QaLedgerRecord[];
      };
      if (response.status === 409) {
        if (payload.current) {
          const merged = mergeQaRecordMaps(
            { [selectedId]: payload.current.draft },
            { [selectedId]: draft },
            [selectedId],
          );
          setDrafts((current) => {
            const next = { ...current, [selectedId]: merged.drafts[selectedId] };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          setLedgerRevisions((current) => ({
            ...current,
            [selectedId]: payload.current?.revision ?? 0,
          }));
          setLedgerHistoryCounts((current) => ({
            ...current,
            [selectedId]: payload.current?.historyCount ?? 0,
          }));
          setNotice("项目台账已有更新；已保留项目值并合并本机补充，相关冲突通过状态已撤销。请复核后再次保存。");
        } else {
          setLedgerRevisions((current) => ({ ...current, [selectedId]: 0 }));
          setNotice("项目记录已变化，请再次保存当前草稿。");
        }
        return;
      }
      if (!response.ok || !payload.records?.[0]) throw new Error("ledger save failed");
      const saved = payload.records[0];
      setDrafts((current) => {
        const next = { ...current, [selectedId]: saved.draft };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      setLedgerRevisions((current) => ({ ...current, [selectedId]: saved.revision }));
      setLedgerHistoryCounts((current) => ({ ...current, [selectedId]: saved.historyCount }));
      setNotice(`项目 QA 台账已保存：${saved.reviewStatus} · 修订 ${saved.revision}`);
    } catch {
      setLedgerState("local_fallback");
      setNotice(`项目台账保存失败，本次变更仍保留在本机草稿：${status}`);
    } finally {
      setSavingLedger(false);
    }
  }

  function exportDrafts() {
    const body = JSON.stringify({
      schemaVersion: "mancha-qa-record-export-v3",
      productionStateWriteAllowed: false,
      projectLedgerConnected: ledgerState === "connected",
      drafts,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "漫茬-本机QA记录.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  async function importDrafts(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { drafts?: unknown };
      if (!parsed.drafts || typeof parsed.drafts !== "object" || Array.isArray(parsed.drafts)) {
        throw new Error("missing drafts map");
      }
      const merged = mergeQaRecordMaps(
        drafts,
        parsed.drafts as Record<string, unknown>,
        puzzles.map((item) => item.puzzleId),
      );
      setDrafts(merged.drafts);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.drafts));
      setNotice(merged.conflicts.length > 0
        ? `已合并到本机草稿；发现 ${merged.conflicts.length} 个冲突字段，已保留当前值并撤销相关通过状态，请逐关复核后保存到项目台账。`
        : `已合并到本机草稿；忽略 ${merged.ignoredUnknownPuzzles} 个未知关卡，请逐关保存到项目台账。`);
    } catch {
      setNotice("QA JSON 无法解析或缺少 drafts，未修改本机记录。");
    }
  }

  function exportEvidenceReport() {
    const body = JSON.stringify({
      schemaVersion: "mancha-mvp-evidence-report-v2",
      generatedAt: new Date().toISOString(),
      scope: "internal_prototype_only",
      playtest: playtestReport,
      contentProduction: contentReport,
      blindQa: { passedPuzzles: qaPassedPuzzles, totalPuzzles: puzzles.length },
      crossAcceptance,
      expansionGate: mvpGate,
      publicReleaseAllowed: false,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "漫茬-MVP证据报告.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  async function importPlaytestFiles(files: File[]) {
    if (files.length === 0) return;
    if (!playtestAttested) {
      setNotice("请先确认文件来自真实内部试玩；自动化或合成数据不能进入项目证据台账。");
      return;
    }
    const parsed: unknown[] = [];
    let unreadableFiles = 0;
    for (const file of files) {
      try {
        parsed.push(JSON.parse(await file.text()));
      } catch {
        unreadableFiles += 1;
      }
    }
    const localMerged = mergePlaytestBundles(playtests, parsed);
    const localNext = localMerged.bundles as PlaytestBundle[];
    setPlaytests(localNext);
    localStorage.setItem(PLAYTEST_STORAGE_KEY, JSON.stringify(localNext));
    if (playtestLedgerState !== "connected") {
      setNotice(`项目试玩台账不可用；${localNext.length} 份记录仅保留为本机断线副本，另有 ${unreadableFiles} 个文件无法解析。`);
      return;
    }
    try {
      const response = await fetch("/api/playtest-ledger", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bundles: parsed,
          attestation: {
            confirmed: true,
            version: PLAYTEST_ATTESTATION_VERSION,
          },
        }),
      });
      const payload = await response.json() as PlaytestLedgerResponse & { error?: string };
      if (!response.ok || !payload.records || !payload.importSummary) {
        throw new Error(payload.error ?? "playtest ledger import failed");
      }
      const authoritative = payload.records.map((record) => record.bundle) as PlaytestBundle[];
      setProjectPlaytests(authoritative);
      setPlaytests(authoritative);
      localStorage.setItem(PLAYTEST_STORAGE_KEY, JSON.stringify(authoritative));
      setPlaytestAttested(false);
      const summary = payload.importSummary;
      setNotice(
        `项目试玩台账现有 ${authoritative.length}/10 份；新增 ${summary.accepted}、重复 ${summary.duplicates}、冲突 ${summary.conflicts}、无效 ${summary.invalid + unreadableFiles}、超限 ${summary.overflow}。`,
      );
    } catch {
      setPlaytestLedgerState("local_fallback");
      setNotice(`项目试玩台账保存失败；${localNext.length} 份记录暂存本机，未计作项目级证据。`);
    }
  }

  function clearPlaytestEvidence() {
    if (!window.confirm("仅清理本机断线副本？项目试玩台账及 QA 审核记录都不会被删除。")) return;
    setPlaytests(projectPlaytests);
    localStorage.removeItem(PLAYTEST_STORAGE_KEY);
    setNotice(`本机断线副本已清理；项目试玩台账仍保留 ${projectPlaytests.length} 份，QA 审核记录未变。`);
  }

  async function unlockWorkbench(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authPassword || authPending) return;
    setAuthPending(true);
    setAuthNotice("");
    try {
      const response = await fetch("/api/qa-auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: authPassword }),
      });
      if (!response.ok) {
        setAuthNotice(response.status === 503
          ? "QA 密码尚未配置，请联系站点维护者。"
          : "密码不正确，请重新输入。");
        return;
      }
      setAuthPassword("");
      setAuthState("authorized");
    } catch {
      setAuthNotice("暂时无法验证，请稍后重试。");
    } finally {
      setAuthPending(false);
    }
  }

  async function lockWorkbench() {
    await fetch("/api/qa-auth", { method: "DELETE" }).catch(() => null);
    setAuthPassword("");
    setAuthNotice("");
    setAuthState("locked");
  }

  if (authState !== "authorized") {
    return (
      <main className="qa-auth-shell">
        <section className="qa-auth-card" aria-labelledby="qa-auth-title">
          <span>INTERNAL · PASSWORD REQUIRED</span>
          <h1 id="qa-auth-title">内部 QA 工作台</h1>
          {authState === "checking" ? (
            <p aria-live="polite">正在验证访问权限…</p>
          ) : (
            <form onSubmit={unlockWorkbench}>
              <label htmlFor="qa-password">请输入工作台密码</label>
              <input
                id="qa-password"
                type="password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <button className="primary-button" type="submit" disabled={authPending}>
                {authPending ? "正在验证…" : "验证并进入"}
              </button>
              <p className="qa-auth-notice" role="alert">{authNotice}</p>
            </form>
          )}
          {/* Use a full navigation so returning never depends on the client router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">返回游戏</a>
        </section>
      </main>
    );
  }

  return (
    <main className="qa-workbench">
      <header className="qa-workbench-header">
        <div>
          <span>INTERNAL · READ-ONLY SOURCE</span>
          <h1>漫茬内部 QA 工作台</h1>
          <p>登记热点草稿、执行技术检查和独立盲测；不会修改《星火仓》生产审核。</p>
        </div>
        <div className="qa-workbench-nav">
          {/* A full document navigation avoids the QA route getting stuck in the client router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">返回游戏</a>
          <button type="button" onClick={lockWorkbench}>退出工作台</button>
        </div>
      </header>

      <section className="qa-workbench-grid">
        <aside className="qa-puzzle-list">
          <strong>全部关卡合同 · {puzzles.length} 关</strong>
          {puzzles.map((item) => (
            <button
              key={item.puzzleId}
              className={item.puzzleId === selectedId ? "is-active" : ""}
              onClick={() => setSelectedId(item.puzzleId)}
            >
              <span>{item.puzzleId}</span>
              <small>{item.qaStatus}</small>
            </button>
          ))}
        </aside>

        <section className="qa-annotation-panel">
          <div className="qa-panel-heading">
            <div>
              <span>热点标注</span>
              <h2>{puzzle?.puzzleId ?? "等待合同"}</h2>
            </div>
            <strong>
              {registeredHotspots.length} 个已登记热点
              {puzzle?.difficulty ? ` · 难度 ${puzzle.difficulty} 级` : ""}
            </strong>
          </div>

          {puzzle?.mode === "controlled_difference" && difficultyProfile && (
            <p className="qa-difficulty-sync">
              当前合同 {difficultyProfile.id} · 玩家命中区 {difficultyProfile.hitTargetCssPx} CSS px
              · QA 修订 {puzzle.qaRevision} · 圆形与多边形均按玩家规则显示
            </p>
          )}

          {puzzle?.pair?.imageA && (
            <button
              type="button"
              className="qa-annotation-canvas"
              aria-label="点击登记一个热点草稿坐标"
              onClick={(event) => {
                const point = normalizedHotspotPoint(
                  { x: event.clientX, y: event.clientY },
                  event.currentTarget.getBoundingClientRect(),
                );
                updateDraft({ draftPoints: [...(draft.draftPoints ?? []), point] });
              }}
            >
              <span
                className="qa-source-image"
                role="img"
                aria-label="当前关卡只读源图，按玩家观察窗合同裁切"
                style={{
                  backgroundImage: `url(${puzzle.pair.imageA})`,
                  backgroundSize: puzzle.observationWindow?.renderMode === "background-crop"
                    ? puzzle.observationWindow.backgroundSize
                    : "cover",
                  backgroundPosition: puzzle.observationWindow?.renderMode === "background-crop"
                    ? puzzle.observationWindow.backgroundPosition
                    : puzzle.observationWindow?.objectPosition ?? "50% 50%",
                }}
              />
              {registeredHotspots.map((hotspot, index) => (
                <span
                  key={hotspot.id}
                  className={`qa-registered-point is-${hotspot.shape}`}
                  style={qaRegisteredHotspotStyle(
                    hotspot,
                    difficultyProfile?.hitTargetCssPx ?? 52,
                  )}
                  title={`${hotspot.id}：${hotspot.explanation}；玩家命中区 ${difficultyProfile?.hitTargetCssPx ?? 52} CSS px`}
                >
                  <b>{index + 1}</b>
                </span>
              ))}
              {(draft.draftPoints ?? []).map((point, index) => (
                <span
                  key={`${point.x}-${point.y}-${index}`}
                  className="qa-draft-point"
                  style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
                >
                  {index + 1}
                </span>
              ))}
            </button>
          )}
          {puzzle?.mode === "director_choice" && (
            <div className="qa-nonvisual-contract qa-director-contract">
              <strong>导演选择合同 · 正确答案 {puzzle.correctAnswer}</strong>
              <ul>{puzzle.continuityContract?.map((item) => <li key={item}>{item}</li>)}</ul>
              <div className="qa-contract-candidates">
                {puzzle.candidates?.map((candidate) => (
                  <article key={candidate.id} className={candidate.id === puzzle.correctAnswer ? "is-answer" : ""}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={candidate.image} alt={`候选 ${candidate.id}：${candidate.label}`} />
                    <b>{candidate.id}</b>
                    <span>{candidate.label}</span>
                    <code>{candidate.sha256.slice(0, 12)}…</code>
                  </article>
                ))}
              </div>
              <p>{puzzle.answerExplanation}</p>
            </div>
          )}
          {puzzle?.mode === "sequence_order" && (
            <div className="qa-nonvisual-contract qa-sequence-contract">
              <strong>镜头排序合同 · {puzzle.panelExtraction?.grid}</strong>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={puzzle.panelExtraction?.source} alt="SH005 ACTION 四宫格合同源图" />
              <ol>
                {puzzle.orderedFrames?.map((frame) => (
                  <li key={frame.id}><b>{frame.id + 1}</b><span>{frame.timeSec}s · {frame.label}</span></li>
                ))}
              </ol>
              <p>正确顺序：{puzzle.correctOrder?.map((id) => id + 1).join(" → ")}</p>
            </div>
          )}
          <div className="qa-annotation-actions">
            <span>{puzzle?.pair?.imageA
              ? "点击图片登记归一化草稿坐标；绿色为合同热点，橙色为本机草稿。"
              : "非找茬题不登记热点；请核验候选答案、连续性或顺序合同。"}</span>
            {puzzle?.pair?.imageA && (
              <button onClick={() => updateDraft({ draftPoints: [] })}>清空草稿点</button>
            )}
          </div>
        </section>

        <section className="qa-review-panel">
          <div className={`qa-ledger-state is-${ledgerState}`}>
            {ledgerState === "connected"
              ? `项目 QA 台账已连接 · 当前修订 ${ledgerRevisions[selectedId] ?? 0} · 历史 ${ledgerHistoryCounts[selectedId] ?? 0} 版`
              : ledgerState === "loading"
                ? "正在连接项目 QA 台账"
                : "项目 QA 台账不可用 · 当前仅保存本机草稿"}
          </div>
          <div className={`qa-status qa-status-${status}`}>{statusCopy}</div>
          <label>
            QA-A 制作/技术检查人
            <input value={draft.maker} onChange={(event) => updateDraft({ maker: event.target.value })} placeholder="填写测试者标识" />
          </label>
          <label className="qa-check-row">
            <input type="checkbox" checked={draft.qaATechnicalPassed} onChange={(event) => updateDraft({ qaATechnicalPassed: event.target.checked })} />
            尺寸、坐标、答案和双图命中已技术检查
          </label>
          <label>
            独立盲测人 1（未参与制作）
            <input value={draft.blindReviewer} onChange={(event) => updateDraft({ blindReviewer: event.target.value })} placeholder="必须不同于 QA-A" />
          </label>
          <label className="qa-check-row">
            <input type="checkbox" checked={draft.qaBBlindPassed} onChange={(event) => updateDraft({ qaBBlindPassed: event.target.checked })} />
            未使用提示，独立盲玩并确认任务可理解且公平
          </label>
          <label>
            盲测人 1 实际视口宽度（CSS px）
            <input
              type="number"
              min="360"
              max="430"
              step="1"
              value={draft.blindViewportWidth ?? ""}
              onChange={(event) => updateDraft({ blindViewportWidth: event.target.value === "" ? null : Number(event.target.value) })}
              placeholder="例如 390"
            />
          </label>
          <label>
            独立盲测人 2（未参与制作）
            <input value={draft.secondBlindReviewer ?? ""} onChange={(event) => updateDraft({ secondBlindReviewer: event.target.value })} placeholder="必须不同于制作人与盲测人 1" />
          </label>
          <label className="qa-check-row">
            <input type="checkbox" checked={draft.qaCBlindPassed ?? false} onChange={(event) => updateDraft({ qaCBlindPassed: event.target.checked })} />
            未使用提示，独立盲玩并确认任务可理解且公平
          </label>
          <label>
            盲测人 2 实际视口宽度（CSS px）
            <input
              type="number"
              min="360"
              max="430"
              step="1"
              value={draft.secondBlindViewportWidth ?? ""}
              onChange={(event) => updateDraft({ secondBlindViewportWidth: event.target.value === "" ? null : Number(event.target.value) })}
              placeholder="例如 390"
            />
          </label>
          <label>
            本关内容制作时长（分钟）
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={draft.productionMinutes ?? ""}
              onChange={(event) => updateDraft({
                productionMinutes: event.target.value === "" ? null : Number(event.target.value),
              })}
              placeholder="仅填实际记录，不用估算值"
            />
          </label>
          <div className="qa-review-actions">
            <button className="primary-button" onClick={saveDraft} disabled={savingLedger}>
              {savingLedger ? "正在保存项目台账…" : "保存到项目 QA 台账"}
            </button>
            <button onClick={exportDrafts}>导出 QA JSON</button>
            <label className="qa-import-button">
              合并导入 QA JSON
              <input type="file" accept="application/json,.json" onChange={(event) => importDrafts(event.target.files?.[0])} />
            </label>
          </div>
          <p>{notice}</p>
          <small>项目台账保存每次修订及历史；本机存储仅作断线草稿。旧版单人盲测记录会降级为“等待第 2 名盲测者”。即使显示 `qa_passed`，也只表示游戏关卡 QA；素材发行权和漫剧生产审核仍需在各自系统单独批准。</small>
        </section>

        <section className="qa-playtest-panel">
          <div className="qa-panel-heading">
            <div>
              <span>内部试玩汇总</span>
              <h2>{playtestReport.sessions}/10 个唯一匿名会话</h2>
            </div>
            <strong>{playtestReport.sampleReady ? "可形成初步样本" : "至少需要 5 人"}</strong>
          </div>
          <div className={`qa-ledger-state is-${playtestLedgerState}`}>
            {playtestLedgerState === "connected"
              ? `项目试玩台账已连接 · ${projectPlaytests.length}/10 份匿名证据`
              : playtestLedgerState === "loading"
                ? "正在连接项目试玩台账"
                : "项目试玩台账不可用 · 当前仅保留本机断线副本"}
          </div>
          <label className="qa-playtest-attestation">
            <input
              type="checkbox"
              checked={playtestAttested}
              onChange={(event) => setPlaytestAttested(event.target.checked)}
            />
            <span>我确认所选 JSON 来自真实人员的内部试玩，不是自动化、演示或合成数据。</span>
          </label>
          <label className={`qa-import-button ${playtestAttested ? "" : "is-disabled"}`}>
            导入游戏导出的 JSON（可多选）
            <input
              type="file"
              accept="application/json,.json"
              multiple
              disabled={!playtestAttested}
              onChange={async (event) => {
                const files = Array.from(event.target.files ?? []);
                await importPlaytestFiles(files);
                event.currentTarget.value = "";
              }}
            />
          </label>
          <div className="qa-review-actions">
            <button type="button" onClick={clearPlaytestEvidence}>清理本机断线副本</button>
          </div>
          <div className="qa-metric-table">
            {[
              ["教学关理解率", playtestReport.metrics.tutorialUnderstandingRate, 90],
              ["首镜完整通关率", playtestReport.metrics.firstShotCompletionRate, 60],
              ["三镜完整通关率", playtestReport.metrics.episodeCompletionRate, 35],
              ["奖励视频完成率", playtestReport.metrics.rewardVideoCompletionRate, 80],
              ["奖励后续玩率", playtestReport.metrics.postRewardNextClickRate, 35],
              ["无解/不公平反馈", playtestReport.metrics.unfairFeedbackRate, "≤ 10"],
            ].map(([label, value, threshold]) => (
              <article key={String(label)}>
                <span>{label}</span>
                <strong>{value}%</strong>
                <small>{typeof threshold === "number" ? `门槛 ≥ ${threshold}%` : `门槛 ${threshold}%`}</small>
              </article>
            ))}
          </div>
          <p>{playtestReport.sampleReady
            ? `已达到最小试玩样本；公平性已收到 ${playtestReport.fairnessResponses} 份回答${playtestReport.fairnessSampleReady ? "" : "，仍不足 5 份"}。`
            : "样本不足时只展示计算结果，不得据此宣布 MVP 指标通过。"}</p>
          {(playtestReport.duplicateSessions > 0 || playtestReport.invalidSessions > 0 || playtestReport.ineligibleViewportSessions > 0) && (
            <p>已忽略 {playtestReport.duplicateSessions} 份重复会话、{playtestReport.invalidSessions} 份缺少匿名会话标识的记录、{playtestReport.ineligibleViewportSessions} 份不在 360–430 CSS px 范围的记录。</p>
          )}
          <a className="qa-gate-link" href="/data/expansion-gate.json" target="_blank" rel="noreferrer">
            查看 SH002 / SH004 扩展门禁与候选合同
          </a>
          <a className="qa-gate-link" href="/data/game-asset-ledger.json" target="_blank" rel="noreferrer">
            查看游戏素材状态机与只读历史
          </a>
          <a className="qa-gate-link" href="/data/release-gate.json" target="_blank" rel="noreferrer">
            查看公开发布门禁与未完成审批
          </a>
          <a className="qa-gate-link" href="/data/prd-acceptance-matrix.json" target="_blank" rel="noreferrer">
            查看 PRD 逐条验收矩阵与证据状态
          </a>
        </section>

        <AcceptanceRunPanel
          records={acceptanceRecords}
          ledgerState={acceptanceLedgerState}
          onRecordsChange={setAcceptanceRecords}
        />

        <section className="qa-content-report">
          <div className="qa-panel-heading">
            <div><span>内容生产效率</span><h2>只使用实际 QA 记录</h2></div>
            <strong>{contentReport.controlledDifferenceSamples} 组找茬时长样本</strong>
          </div>
          <div>
            <article>
              <span>受控找茬制作中位时长</span>
              <strong>{contentReport.controlledDifferenceMedianMinutes === null ? "无样本" : `${contentReport.controlledDifferenceMedianMinutes} 分钟`}</strong>
              <small>PRD 门槛 ≤ 10 分钟</small>
            </article>
            <article>
              <span>每镜至少 3 个 QA 通过任务</span>
              <strong>{contentReport.qualifyingShotRate === null ? "无样本" : `${contentReport.qualifyingShotRate}%`}</strong>
              <small>{contentReport.qualifyingShots}/{contentReport.sampledShots} 镜；PRD 门槛 ≥ 40%</small>
            </article>
          </div>
          <p>只有同一镜全部任务都填写实际制作时长后才进入“抽样镜头”分母；未完成技术检查与两人独立盲测的任务不会被算作合格。</p>
        </section>

        <section className={`qa-evidence-gate ${mvpGate.readyForHumanExpansionDecision ? "is-ready" : ""}`}>
          <div className="qa-panel-heading">
            <div><span>MVP 证据门禁</span><h2>{mvpGate.readyForHumanExpansionDecision ? "可提交人工扩展决策" : "仍被证据缺口阻断"}</h2></div>
            <strong>{qaPassedPuzzles}/{puzzles.length} 关完成盲测</strong>
          </div>
          {mvpGate.reasons.length > 0 ? (
            <ul>{mvpGate.reasons.map((reason) => <li key={reason.code}>{reason.label}</li>)}</ul>
          ) : (
            <p>全部内部证据门槛已满足；仍需人工批准后才能接入 SH002/SH004，且不代表允许公开发布。</p>
          )}
          <button onClick={exportEvidenceReport}>导出匿名 MVP 证据报告</button>
        </section>
      </section>
    </main>
  );
}
