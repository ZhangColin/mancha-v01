"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  evaluateSequence,
  nextHintSequence,
  normalizeSequence,
  SEQUENCE_TILES,
  SHUFFLED_SEQUENCE_IDS,
} from "./sequence-logic";
import { advanceRound, calculateShotScore } from "./round-logic";
import { polygonHotspotStyle } from "./hotspot-logic";
import { buildShareCardCopy } from "./share-card";
import { UI_COPY, type UiLocale } from "./i18n";
import { DIFFERENCE_ROUNDS, type DifferenceRoundDefinition } from "./difference-content";
import {
  buildNextShotPayload,
  normalizeTapCoordinate,
  shotModeFromRounds,
} from "./event-logic";
import { findPendingShotResult } from "./reward-state";
import { CONTINUITY_CONTRACT, DIRECTOR_CANDIDATES } from "./director-logic";
import {
  shouldOpenFailure,
  tutorialHighlightId,
} from "./tutorial-logic";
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
} from "./countdown-logic";
import {
  clientPointToScene,
  DEFAULT_VIEWPORT,
  panViewport,
  shouldCaptureScenePointer,
  zoomViewportAt,
  type ViewportTransform,
} from "./viewport-logic";

type GameEvent = {
  id: string;
  name: string;
  at: string;
  episodeId: string;
  shotId: string;
  puzzleId: string;
  level: number;
  round: number;
  data: Record<string, string | number | boolean>;
};

type ShotResult = {
  shotId: string;
  puzzleId: string;
  durationMs: number;
  mistakes: number;
  hints: number;
  accuracy: number;
  rating: "S" | "A" | "B";
  completedAt: string;
};

type Progress = {
  timerRulesVersion: 1;
  sessionId: string;
  currentLevel: number;
  currentRound: number;
  completed: number[];
  found: string[];
  mistakes: number;
  shotMistakes: number;
  retryCount: number;
  hintsUsed: number[];
  directorExcluded: string[];
  sequence: number[];
  startedAt: string;
  shotStartedAt: string;
  roundStartedAt: string;
  shotResults: ShotResult[];
  hooksSeen: number[];
  paused: boolean;
  pendingRewardLevel: number | null;
  fairnessFeedback: "fair" | "unfair" | null;
};

const EPISODE_ID = "XHC-S01-E01";
const PROGRESS_KEY = "mancha-v01-progress";
const EVENTS_KEY = "mancha-v01-events";

const LEVELS = [
  {
    shot: "SH001",
    type: "受控找茬",
    eyebrow: "危机倒计时 · 观察任务",
    title: "最后一枚螺丝",
    brief: "两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。",
    reward: "/assets/reward-sh001.mp4",
    captions: "/assets/reward-sh001.vtt",
    rewardTitle: "熵逆仓启动",
    rewardCopy: "一枚螺丝，换来唯一的逃生机会。",
    rewardVideoId: "XHC-S01-E01-SH001-CANDIDATE",
    source: "REF-E01-SH001-FIRST-v03",
    hookImage: "/assets/sh001-first-v03.png",
    hookAlt: "林见星在压缩区内抓住最后一枚螺丝",
    hookCopy: "倒计时只剩十秒。先看清林见星身边的装置，再开始质检。",
    rounds: [
      {
        puzzleId: "MC-XHC-S01-E01-SH001-R01",
        mode: "controlled_difference" as const,
        differenceSet: "sh001-r01",
        difficulty: 1,
        targetCount: 3,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH001-R02",
        mode: "controlled_difference" as const,
        differenceSet: "sh001-r02",
        difficulty: 1,
        targetCount: 3,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH001-R03",
        mode: "controlled_difference" as const,
        differenceSet: "sh001-r03",
        difficulty: 2,
        targetCount: 3,
      },
    ],
  },
  {
    shot: "SH003",
    type: "导演选择",
    eyebrow: "连续性审查 · 选帧任务",
    title: "哪张才是醒来的螺丝？",
    brief: "合同要求：螺丝已摆脱链条，正面对林见星，主眼亮起蓝光。选出最符合下一镜的画面。",
    reward: "/assets/reward-sh003.mp4",
    captions: "/assets/reward-sh003.vtt",
    rewardTitle: "螺丝开口了",
    rewardCopy: "最低权限绑定完成。一个陌生声音改变了局面。",
    rewardVideoId: "XHC-S01-E01-SH003-CANDIDATE",
    source: "REF-E01-SH003 多版本候选",
    hookImage: "/assets/sh003-first-v02.png",
    hookAlt: "林见星面对已经脱离链条并亮起主眼的螺丝",
    hookCopy: "被救出的螺丝第一次亮起主眼。确认它是否真的完成启动。",
    rounds: [
      {
        puzzleId: "MC-XHC-S01-E01-SH003-R01",
        mode: "director_choice" as const,
        difficulty: 1,
        targetCount: 1,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH003-R02",
        mode: "controlled_difference" as const,
        differenceSet: "sh003-r02",
        difficulty: 1,
        targetCount: 3,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH003-R03",
        mode: "controlled_difference" as const,
        differenceSet: "sh003-r03",
        difficulty: 2,
        targetCount: 3,
      },
    ],
  },
  {
    shot: "SH005",
    type: "镜头排序",
    eyebrow: "警报升级 · 顺序任务",
    title: "把危机排回正确顺序",
    brief: "观察绿灯、广播和红灯扩散状态，按剧情真正发生的先后顺序恢复警报过程。",
    reward: "/assets/reward-sh005.mp4",
    captions: "/assets/reward-sh005.vtt",
    rewardTitle: "72 小时氧气危机",
    rewardCopy: "红灯亮起，整座废料场只剩三天。",
    rewardVideoId: "XHC-S01-E01-SH005-CANDIDATE",
    source: "REF-E01-SH005-ACTION-v03",
    hookImage: "/assets/sh005-first-v03.png",
    hookAlt: "林见星站在废舰荒原，远处是氧气塔与灯海",
    hookCopy: "荒原灯海还没有全部转红。记住警报触发前的状态。",
    rounds: [
      {
        puzzleId: "MC-XHC-S01-E01-SH005-R01",
        mode: "controlled_difference" as const,
        differenceSet: "sh005-r01",
        difficulty: 2,
        targetCount: 3,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH005-R02",
        mode: "controlled_difference" as const,
        differenceSet: "sh005-r02",
        difficulty: 2,
        targetCount: 3,
      },
      {
        puzzleId: "MC-XHC-S01-E01-SH005-R03",
        mode: "sequence_order" as const,
        difficulty: 2,
        targetCount: 1,
      },
    ],
  },
];

const QA_RECORDS = [
  [
    {
      uid: "REF-E01-SH001-FIRST",
      version: "v03",
      hash: "06554b47…47fd",
      production: "待重审 / 已生成待审核",
      game: "内部原型底图",
    },
  ],
  [
    {
      uid: "REF-E01-SH003-FIRST",
      version: "v02 / v03",
      hash: "ea224f0b… / adba2576…",
      production: "历史生成结果，未由游戏提级",
      game: "导演选择候选",
    },
    {
      uid: "REF-E01-SH003-LAST",
      version: "v03",
      hash: "58def3f3…bf5e5",
      production: "历史生成结果，未由游戏提级",
      game: "导演选择候选",
    },
  ],
  [
    {
      uid: "REF-E01-SH005-ACTION",
      version: "v03",
      hash: "05a5c946…dcc9",
      production: "待重审 / 已生成待审核",
      game: "过程分格排序",
    },
  ],
];

const createDefaultProgress = (): Progress => ({
  timerRulesVersion: 1,
  sessionId: `session-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  currentLevel: 0,
  currentRound: 0,
  completed: [],
  found: [],
  mistakes: 0,
  shotMistakes: 0,
  retryCount: 0,
  hintsUsed: [],
  directorExcluded: [],
  sequence: [],
  startedAt: new Date().toISOString(),
  shotStartedAt: new Date().toISOString(),
  roundStartedAt: new Date().toISOString(),
  shotResults: [],
  hooksSeen: [],
  paused: false,
  pendingRewardLevel: null,
  fairnessFeedback: null,
});

const createEvent = (
  name: string,
  level: number,
  round = 0,
  data: Record<string, string | number | boolean> = {},
): GameEvent => {
  const shot = LEVELS[level];
  const puzzle = shot?.rounds[round];
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name,
    at: new Date().toISOString(),
    episodeId: EPISODE_ID,
    shotId: shot?.shot ?? "episode_complete",
    puzzleId: puzzle?.puzzleId ?? "",
    level,
    round,
    data,
  };
};

const normalizeEvent = (value: unknown): GameEvent => {
  const legacy = value && typeof value === "object"
    ? value as Partial<GameEvent>
    : {};
  const level = typeof legacy.level === "number"
    ? Math.max(0, Math.min(legacy.level, LEVELS.length - 1))
    : 0;
  const round = typeof legacy.round === "number"
    ? Math.max(0, Math.min(legacy.round, LEVELS[level].rounds.length - 1))
    : 0;
  const normalized = createEvent(
    typeof legacy.name === "string" ? legacy.name : "legacy_event",
    level,
    round,
    legacy.data && typeof legacy.data === "object" ? legacy.data : {},
  );

  return {
    ...normalized,
    id: typeof legacy.id === "string" ? legacy.id : normalized.id,
    at: typeof legacy.at === "string" ? legacy.at : normalized.at,
  };
};

const elapsedSince = (startedAt: string) =>
  Math.max(0, Date.now() - new Date(startedAt).getTime());

const currentTimestamp = () => Date.now();

const currentViewportData = (source: string) => ({
  source,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  devicePixelRatio: Number(window.devicePixelRatio.toFixed(2)),
});

const createSessionEvents = (source: string) => [
  createEvent("session_start", 0, 0, { version: "V0.3-mvp", source }),
  createEvent("episode_view", 0, 0, currentViewportData(source)),
  createEvent("shot_start", 0, 0, {
    mode: shotModeFromRounds(LEVELS[0].rounds.map((item) => item.mode)),
  }),
  createEvent("story_hook_start", 0, 0, { minimumDisplayMs: 3000 }),
];

export default function Home() {
  const [progress, setProgress] = useState<Progress>(createDefaultProgress);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [failReason, setFailReason] = useState<"mistakes" | "timeout">("mistakes");
  const [qaOpen, setQaOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [rewardWatched, setRewardWatched] = useState(false);
  const [rewardCompletedAt, setRewardCompletedAt] = useState(0);
  const [activeResult, setActiveResult] = useState<ShotResult | null>(null);
  const [puzzleNotice, setPuzzleNotice] = useState("");
  const [sequenceNotice, setSequenceNotice] = useState("");
  const [offlineReady, setOfflineReady] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [shareCard, setShareCard] = useState<{ dataUrl: string; filename: string } | null>(null);
  const [locale, setLocale] = useState<UiLocale>("zh-CN");
  const [hookReady, setHookReady] = useState(false);
  const [hookStartedAt, setHookStartedAt] = useState(() => Date.now());
  const [timeRemainingMs, setTimeRemainingMs] = useState(DIFFERENCE_ROUND_MS);
  const timeRemainingRef = useRef(DIFFERENCE_ROUND_MS);
  const timerLastTickRef = useRef(0);
  const timerResetKeyRef = useRef("");
  const timerFailureKeyRef = useRef("");
  const roundSolvedRef = useRef(false);

  const levelIndex = Math.min(progress.currentLevel, LEVELS.length - 1);
  const level = LEVELS[levelIndex];
  const roundIndex = Math.min(progress.currentRound, level.rounds.length - 1);
  const round = level.rounds[roundIndex];
  const currentDifferenceRound = round.mode === "controlled_difference"
    ? DIFFERENCE_ROUNDS[round.differenceSet]
    : null;
  const currentDifferences = currentDifferenceRound?.differences ?? [];
  const finished = progress.currentLevel >= LEVELS.length;
  const hintUsed = progress.hintsUsed.includes(levelIndex);
  const roundHintUsed = events.some((event) => (
    event.name === "hint_use" && event.puzzleId === round.puzzleId
  ));
  const safeSequence = normalizeSequence(progress.sequence);
  const ui = UI_COPY[locale];
  const highlightedTutorialHotspot = tutorialHighlightId(
    levelIndex,
    roundIndex,
    progress.found,
    currentDifferences.map((item) => item.id),
  );
  const hookOpen = ready
    && !finished
    && roundIndex === 0
    && !progress.hooksSeen.includes(levelIndex);
  const timerResetKey = `${progress.sessionId}:${round.puzzleId}:${progress.roundStartedAt}`;
  const timerShouldRun = ready
    && !finished
    && round.mode === "controlled_difference"
    && !hookOpen
    && !progress.paused
    && !failOpen
    && !settlementOpen
    && !rewardOpen
    && !qaOpen
    && progress.found.length < currentDifferences.length;
  const displayedTime = formatCountdown(timeRemainingMs);
  const displayedSeconds = countdownSeconds(timeRemainingMs);
  const timerTone = countdownTone(timeRemainingMs);

  const openTimedFailure = useCallback((trigger: "elapsed" | "mistake_penalty") => {
    if (timerFailureKeyRef.current === timerResetKey || roundSolvedRef.current) return;
    timerFailureKeyRef.current = timerResetKey;
    setFailReason("timeout");
    setFailOpen(true);
    setPuzzleNotice("30 秒倒计时已结束，本回合判定失败。");
    setEvents((current) => [
      ...current,
      createEvent("puzzle_timeout", levelIndex, roundIndex, {
        trigger,
        timeLimitSeconds: DIFFERENCE_ROUND_SECONDS,
      }),
    ]);
  }, [levelIndex, roundIndex, timerResetKey]);

  /* Local browser storage is the V0.1 device-local persistence boundary. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const savedProgress = localStorage.getItem(PROGRESS_KEY);
      const savedEvents = localStorage.getItem(EVENTS_KEY);
      if (savedProgress) {
        const parsed = JSON.parse(savedProgress) as Progress;
        const sequence = normalizeSequence(parsed.sequence);
        const currentTimerRules = parsed.timerRulesVersion === 1;
        const restoredProgress = {
          ...createDefaultProgress(),
          ...parsed,
          timerRulesVersion: 1 as const,
          mistakes: currentTimerRules ? parsed.mistakes : 0,
          roundStartedAt: currentTimerRules
            ? parsed.roundStartedAt
            : new Date().toISOString(),
          sequence,
          hooksSeen: Array.isArray(parsed.hooksSeen) ? parsed.hooksSeen : [],
        };
        setProgress(restoredProgress);
        const pendingResult = findPendingShotResult(
          restoredProgress.pendingRewardLevel,
          restoredProgress.currentLevel,
          LEVELS[restoredProgress.currentLevel]?.shot,
          restoredProgress.shotResults,
        );
        if (pendingResult) {
          setActiveResult(pendingResult);
          setSettlementOpen(true);
        }
        if (!Array.isArray(parsed.sequence) || sequence.length !== parsed.sequence.length) {
          setSequenceNotice("已自动修复旧进度中的空位，请继续选择缺少的画面。");
        }
      }
      if (savedEvents) {
        const parsedEvents = JSON.parse(savedEvents) as unknown;
        setEvents(Array.isArray(parsedEvents) ? parsedEvents.map(normalizeEvent) : []);
      } else {
        setEvents(createSessionEvents("direct"));
      }
      setMuted(localStorage.getItem("mancha-v01-muted") !== "false");
      setCaptionsOn(localStorage.getItem("mancha-v01-captions") !== "false");
      setLocale(localStorage.getItem("mancha-v01-locale") === "en-US" ? "en-US" : "zh-CN");
    } catch {
      setProgress(createDefaultProgress());
      setEvents([
        ...createSessionEvents("storage_recovery"),
        createEvent("session_recovered", 0, 0),
      ]);
    } finally {
      setHookStartedAt(Date.now());
      setReady(true);
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hookOpen) return;
    const timer = window.setTimeout(() => setHookReady(true), 3000);
    return () => window.clearTimeout(timer);
  }, [hookOpen, levelIndex]);

  useEffect(() => {
    if (!ready || timerResetKeyRef.current === timerResetKey) return;
    timerResetKeyRef.current = timerResetKey;
    timerFailureKeyRef.current = "";
    roundSolvedRef.current = false;
    const restored = round.mode === "controlled_difference"
      ? restoreDifferenceTime(progress.roundStartedAt, progress.mistakes)
      : DIFFERENCE_ROUND_MS;
    timeRemainingRef.current = restored;
    timerLastTickRef.current = Date.now();
    setTimeRemainingMs(restored);
  }, [progress.mistakes, progress.roundStartedAt, ready, round.mode, timerResetKey]);

  useEffect(() => {
    if (!timerShouldRun) return;
    timerLastTickRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsedMs = now - timerLastTickRef.current;
      timerLastTickRef.current = now;
      const next = subtractElapsedTime(timeRemainingRef.current, elapsedMs);
      timeRemainingRef.current = next;
      setTimeRemainingMs(next);
      if (next === 0) openTimedFailure("elapsed");
    }, 250);
    return () => window.clearInterval(timer);
  }, [openTimedFailure, timerResetKey, timerShouldRun]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;

    // A development HMR client must never run through a persisted offline cache.
    if (process.env.NODE_ENV !== "production") {
      const hadController = Boolean(navigator.serviceWorker.controller);
      const registrationCleanup = navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(
          registrations.map((registration) => registration.unregister()),
        ));
      const cacheCleanup = "caches" in window
        ? caches.keys().then((keys) => Promise.all(
          keys
            .filter((key) => key.startsWith("mancha-puzzle-"))
            .map((key) => caches.delete(key)),
        ))
        : Promise.resolve([]);

      Promise.all([registrationCleanup, cacheCleanup])
        .then(() => {
          if (!active || !hadController) return;
          const reloadKey = "mancha-dev-sw-cleanup-v1";
          if (sessionStorage.getItem(reloadKey) === "done") return;
          sessionStorage.setItem(reloadKey, "done");
          window.location.reload();
        })
        .catch(() => {
          /* Development remains usable if browser cleanup is unavailable. */
        });

      return () => {
        active = false;
      };
    }

    navigator.serviceWorker.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        if (active) setOfflineReady(true);
      })
      .catch(() => {
        /* Online play remains available when service workers are unavailable. */
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    localStorage.setItem("mancha-v01-muted", String(muted));
    localStorage.setItem("mancha-v01-captions", String(captionsOn));
    localStorage.setItem("mancha-v01-locale", locale);
  }, [captionsOn, events, locale, muted, progress, ready]);

  const metrics = useMemo(() => {
    const mistakes = events.filter((event) => event.name === "mistake").length;
    const hints = events.filter((event) => event.name === "hint_use").length;
    const rewards = events.filter((event) => event.name === "reward_video_complete").length;
    const lastEventAt = events.at(-1)?.at ?? progress.startedAt;
    const elapsed = Math.max(
      0,
      Math.round(
        (new Date(lastEventAt).getTime() - new Date(progress.startedAt).getTime()) /
          1000,
      ),
    );
    return { mistakes, hints, rewards, elapsed };
  }, [events, progress.startedAt]);

  function track(
    name: string,
    data: Record<string, string | number | boolean> = {},
  ) {
    setEvents((current) => [
      ...current,
      createEvent(name, levelIndex, roundIndex, data),
    ]);
  }

  function trackEpisode(
    name: string,
    data: Record<string, string | number | boolean> = {},
  ) {
    setEvents((current) => [
      ...current,
      createEvent(name, LEVELS.length, 0, data),
    ]);
  }

  function toggleLocale() {
    const next = locale === "zh-CN" ? "en-US" : "zh-CN";
    setLocale(next);
    track("locale_change", { from: locale, to: next });
  }

  function dismissStoryHook() {
    if (!hookReady) return;
    const durationMs = Math.max(0, Date.now() - hookStartedAt);
    setProgress((current) => ({
      ...current,
      hooksSeen: Array.from(new Set([...current.hooksSeen, levelIndex])),
      roundStartedAt: new Date().toISOString(),
    }));
    setEvents((current) => [
      ...current,
      createEvent("story_hook_complete", levelIndex, 0, { durationMs }),
      createEvent("puzzle_start", levelIndex, 0, {
        difficulty: level.rounds[0].difficulty,
        timeLimitSeconds: level.rounds[0].mode === "controlled_difference"
          ? DIFFERENCE_ROUND_SECONDS
          : 0,
      }),
    ]);
  }

  function completePuzzle(mode: string, hintApplied = roundHintUsed) {
    const durationMs = elapsedSince(progress.roundStartedAt);
    const accuracy = Math.round(
      (round.targetCount / (round.targetCount + progress.mistakes)) * 100,
    );

    track("puzzle_complete", {
      mode,
      difficulty: round.difficulty,
      durationMs,
      mistakes: progress.mistakes,
      hints: hintApplied ? 1 : 0,
      accuracy,
    });

    const progression = advanceRound(roundIndex, level.rounds.length);
    if (progression.kind === "next_round") {
      const nextRound = progression.nextRound;
      const now = new Date().toISOString();
      setPuzzleNotice("");
      setSequenceNotice("");
      setProgress((current) => ({
        ...current,
        currentRound: nextRound,
        found: [],
        mistakes: 0,
        directorExcluded: [],
        sequence: [],
        roundStartedAt: now,
      }));
      setEvents((current) => [
        ...current,
        createEvent("puzzle_start", levelIndex, nextRound, {
          difficulty: level.rounds[nextRound].difficulty,
          timeLimitSeconds: level.rounds[nextRound].mode === "controlled_difference"
            ? DIFFERENCE_ROUND_SECONDS
            : 0,
        }),
      ]);
      return;
    }

    const shotTargetCount = level.rounds.reduce(
      (total, item) => total + item.targetCount,
      0,
    );
    const shotScore = calculateShotScore(
      shotTargetCount,
      progress.shotMistakes,
      hintUsed,
    );
    const result: ShotResult = {
      shotId: level.shot,
      puzzleId: round.puzzleId,
      durationMs: elapsedSince(progress.shotStartedAt),
      mistakes: progress.shotMistakes,
      hints: hintUsed ? 1 : 0,
      accuracy: shotScore.accuracy,
      rating: shotScore.rating,
      completedAt: new Date().toISOString(),
    };

    setProgress((current) => ({
      ...current,
      completed: Array.from(new Set([...current.completed, levelIndex])),
      pendingRewardLevel: levelIndex,
      shotResults: [
        ...current.shotResults.filter((item) => item.shotId !== level.shot),
        result,
      ],
    }));
    setRewardWatched(false);
    setRewardCompletedAt(0);
    setActiveResult(result);
    setSettlementOpen(true);
    track("shot_complete", {
      mode: shotModeFromRounds(level.rounds.map((item) => item.mode)),
      totalDurationMs: result.durationMs,
      retryCount: progress.retryCount,
      mistakes: result.mistakes,
      hints: result.hints,
      accuracy: result.accuracy,
      rating: result.rating,
    });
  }

  function resetDifferenceTimer() {
    timeRemainingRef.current = DIFFERENCE_ROUND_MS;
    timerLastTickRef.current = 0;
    timerFailureKeyRef.current = "";
    roundSolvedRef.current = false;
    setTimeRemainingMs(DIFFERENCE_ROUND_MS);
  }

  function registerMistake(
    reason: string,
    data: Record<string, string | number | boolean> = {},
  ) {
    setProgress((current) => {
      const mistakes = current.mistakes + 1;
      if (round.mode !== "controlled_difference" && shouldOpenFailure(mistakes)) {
        queueMicrotask(() => {
          setFailReason("mistakes");
          setFailOpen(true);
        });
      }
      return {
        ...current,
        mistakes,
        shotMistakes: current.shotMistakes + 1,
      };
    });
    track("mistake", {
      reason,
      elapsedMs: elapsedSince(progress.roundStartedAt),
      ...data,
    });
  }

  function findDifference(
    id: string,
    fromHint = false,
    point?: { x: number; y: number; zoom?: number },
  ) {
    if (timeRemainingRef.current <= 0 || (!fromHint && failOpen)) return;
    const difference = currentDifferences.find((item) => item.id === id);
    if (!difference) return;
    const x = point?.x ?? difference.x;
    const y = point?.y ?? difference.y;

    if (progress.found.includes(id)) {
      setPuzzleNotice("这一处已经标记过了，不会重复扣除容错。");
      track("difference_tap", {
        hotspotId: id,
        correct: true,
        repeated: true,
        x: normalizeTapCoordinate(x),
        y: normalizeTapCoordinate(y),
        elapsedMs: elapsedSince(progress.roundStartedAt),
        zoom: point?.zoom ?? 1,
      });
      return;
    }

    setPuzzleNotice("");
    const nextFound = [...progress.found, id];
    setProgress((current) => ({ ...current, found: nextFound }));
    track("difference_tap", {
      hotspotId: id,
      correct: true,
      repeated: false,
      fromHint,
      x: normalizeTapCoordinate(x),
      y: normalizeTapCoordinate(y),
      elapsedMs: elapsedSince(progress.roundStartedAt),
      zoom: point?.zoom ?? 1,
    });
    if (nextFound.length === currentDifferences.length) {
      roundSolvedRef.current = true;
      window.setTimeout(
        () => completePuzzle("controlled_difference", fromHint || roundHintUsed),
        360,
      );
    }
  }

  function missDifference(point: { x: number; y: number; zoom?: number }) {
    if (failOpen || timeRemainingRef.current <= 0) return;
    const nextTime = applyMistakeTimePenalty(timeRemainingRef.current);
    timeRemainingRef.current = nextTime;
    setTimeRemainingMs(nextTime);
    setPuzzleNotice(`这里没有登记差异，扣除 ${MISTAKE_PENALTY_SECONDS} 秒。`);
    track("difference_tap", {
      hotspotId: "none",
      correct: false,
      repeated: false,
      x: normalizeTapCoordinate(point.x),
      y: normalizeTapCoordinate(point.y),
      elapsedMs: elapsedSince(progress.roundStartedAt),
      zoom: point.zoom ?? 1,
    });
    track("countdown_penalty", {
      reason: "empty_area",
      penaltySeconds: MISTAKE_PENALTY_SECONDS,
      remainingSeconds: countdownSeconds(nextTime),
    });
    registerMistake("empty_area", {
      timePenaltySeconds: MISTAKE_PENALTY_SECONDS,
    });
    if (nextTime === 0) queueMicrotask(() => openTimedFailure("mistake_penalty"));
  }

  function selectDirector(candidateId: string) {
    const candidate = DIRECTOR_CANDIDATES.find((item) => item.id === candidateId);
    if (!candidate || progress.directorExcluded.includes(candidateId)) return;
    setPuzzleNotice(
      candidate.correct
        ? "连续性条件全部匹配。"
        : "该画面仍有链条或动作方向不符，请重新检查镜头合同。",
    );
    track("director_choice", {
      candidateId,
      correct: candidate.correct,
      elapsedMs: elapsedSince(progress.roundStartedAt),
    });
    if (candidate.correct) {
      window.setTimeout(() => completePuzzle("director_choice"), 260);
    } else {
      registerMistake(`director_${candidateId}`);
    }
  }

  function selectSequenceTile(tileId: number) {
    if (safeSequence.includes(tileId) || safeSequence.length >= SEQUENCE_TILES.length) return;
    setSequenceNotice("");
    setProgress((current) => {
      const sequence = normalizeSequence(current.sequence);
      if (sequence.includes(tileId) || sequence.length >= SEQUENCE_TILES.length) {
        return { ...current, sequence };
      }
      return { ...current, sequence: [...sequence, tileId] };
    });
    track("sequence_select", {
      tileId,
      slot: safeSequence.length + 1,
      elapsedMs: elapsedSince(progress.roundStartedAt),
    });
  }

  function verifySequence() {
    const { correct, retained } = evaluateSequence(safeSequence);
    track("sequence_check", {
      correct,
      order: safeSequence.join("-"),
      elapsedMs: elapsedSince(progress.roundStartedAt),
    });
    if (correct) {
      setSequenceNotice("顺序正确：绿灯 → 广播 → 分区转红 → 全域红灯");
      completePuzzle("sequence_order");
    } else {
      registerMistake("sequence_order");
      setProgress((current) => ({ ...current, sequence: retained }));
      setSequenceNotice(
        retained.length > 0
          ? `顺序不对，已保留前 ${retained.length} 个正确步骤，请从下一步继续。`
          : "顺序不对：先找氧气灯仍为绿色、警报尚未触发的画面。",
      );
    }
  }

  function applyHint() {
    if (hintUsed) return;
    setProgress((current) => ({
      ...current,
      hintsUsed: [...current.hintsUsed, levelIndex],
    }));
    const remaining =
      round.mode === "controlled_difference"
        ? currentDifferences.length - progress.found.length
        : round.mode === "director_choice"
          ? DIRECTOR_CANDIDATES.filter(
              (item) => !progress.directorExcluded.includes(item.id),
            ).length
          : SEQUENCE_TILES.length - safeSequence.length;
    track("hint_use", {
      mode: round.mode,
      remaining,
      elapsedMs: elapsedSince(progress.roundStartedAt),
    });

    if (round.mode === "controlled_difference") {
      const target = currentDifferences.find(
        (item) => !progress.found.includes(item.id),
      );
      if (target) findDifference(target.id, true, { x: target.x, y: target.y });
      return;
    }

    if (round.mode === "director_choice") {
      const wrong = DIRECTOR_CANDIDATES.find(
        (item) => !item.correct && !progress.directorExcluded.includes(item.id),
      );
      if (wrong) {
        setProgress((current) => ({
          ...current,
          directorExcluded: [...current.directorExcluded, wrong.id],
        }));
      }
      return;
    }

    const next = nextHintSequence(safeSequence);
    if (next.length === safeSequence.length) {
      setSequenceNotice("四张画面已经放齐，请点击核对镜头顺序。");
      return;
    }
    setProgress((current) => ({ ...current, sequence: next }));
    setSequenceNotice("提示已放入下一张正确画面。");
    if (next.length === SEQUENCE_TILES.length) {
      window.setTimeout(() => completePuzzle("sequence_order", true), 260);
    }
  }

  function retryCurrent() {
    setFailOpen(false);
    setFailReason("mistakes");
    setPuzzleNotice("");
    setSequenceNotice("");
    resetDifferenceTimer();
    const now = new Date().toISOString();
    setProgress((current) => ({
      ...current,
      mistakes: 0,
      retryCount: current.retryCount + 1,
      roundStartedAt: now,
      sequence: round.mode === "sequence_order" ? [] : current.sequence,
    }));
    track("retry_select", {
      method: "free",
      free: true,
      retainedProgress: true,
      rewardedAdFuture: false,
    });
  }

  function retryWithHint() {
    setFailOpen(false);
    setFailReason("mistakes");
    resetDifferenceTimer();
    const now = new Date().toISOString();
    setProgress((current) => ({
      ...current,
      mistakes: 0,
      retryCount: current.retryCount + 1,
      roundStartedAt: now,
      sequence: round.mode === "sequence_order" ? [] : current.sequence,
    }));
    track("retry_select", {
      method: "hint",
      free: true,
      retainedProgress: true,
      rewardedAdFuture: false,
    });
    applyHint();
  }

  function pauseForLater() {
    setFailOpen(false);
    setProgress((current) => ({ ...current, paused: true }));
    track("retry_select", {
      method: "later",
      free: true,
      retainedProgress: true,
      rewardedAdFuture: false,
    });
  }

  function resumePausedRound() {
    const now = new Date().toISOString();
    resetDifferenceTimer();
    setProgress((current) => ({
      ...current,
      paused: false,
      mistakes: 0,
      retryCount: current.retryCount + 1,
      roundStartedAt: now,
    }));
    track("resume_later", { retainedProgress: true });
  }

  function goNext() {
    const completed = Array.from(new Set([...progress.completed, levelIndex]));
    const nextLevel = levelIndex + 1;
    const now = new Date().toISOString();
    track("next_shot_click", buildNextShotPayload(
      level.shot,
      LEVELS[nextLevel]?.shot ?? "episode_complete",
      rewardWatched,
      rewardCompletedAt > 0
        ? elapsedSince(new Date(rewardCompletedAt).toISOString())
        : 0,
    ));
    setSettlementOpen(false);
    setRewardOpen(false);
    setPuzzleNotice("");
    setSequenceNotice("");
    resetDifferenceTimer();
    setProgress((current) => ({
      ...current,
      currentLevel: nextLevel,
      currentRound: 0,
      completed,
      found: [],
      mistakes: 0,
      shotMistakes: 0,
      retryCount: 0,
      directorExcluded: [],
      sequence: [],
      shotStartedAt: now,
      roundStartedAt: now,
      paused: false,
      pendingRewardLevel: null,
    }));
    if (nextLevel < LEVELS.length) {
      setHookReady(false);
      setHookStartedAt(currentTimestamp());
      setEvents((current) => [
        ...current,
        createEvent("shot_start", nextLevel, 0, {
          mode: shotModeFromRounds(LEVELS[nextLevel].rounds.map((item) => item.mode)),
        }),
        createEvent("story_hook_start", nextLevel, 0, { minimumDisplayMs: 3000 }),
      ]);
    }
  }

  function replayLevel(index: number) {
    if (index > progress.completed.length) return;
    const now = new Date().toISOString();
    setSettlementOpen(false);
    setRewardOpen(false);
    setPuzzleNotice("");
    setSequenceNotice("");
    resetDifferenceTimer();
    const hookAlreadySeen = progress.hooksSeen.includes(index);
    setProgress((current) => ({
      ...current,
      currentLevel: index,
      currentRound: 0,
      found: [],
      mistakes: 0,
      shotMistakes: 0,
      retryCount: 0,
      directorExcluded: [],
      sequence: [],
      shotStartedAt: now,
      roundStartedAt: now,
      paused: false,
      pendingRewardLevel: null,
    }));
    setEvents((current) => [
      ...current,
      createEvent("level_replay", index, 0, { targetLevel: index }),
      createEvent("shot_start", index, 0, {
        mode: shotModeFromRounds(LEVELS[index].rounds.map((item) => item.mode)),
      }),
      hookAlreadySeen
        ? createEvent("puzzle_start", index, 0, {
            difficulty: LEVELS[index].rounds[0].difficulty,
            timeLimitSeconds: LEVELS[index].rounds[0].mode === "controlled_difference"
              ? DIFFERENCE_ROUND_SECONDS
              : 0,
          })
        : createEvent("story_hook_start", index, 0, { minimumDisplayMs: 3000 }),
    ]);
  }

  function resetPrototype() {
    const fresh = createDefaultProgress();
    const freshEvents = createSessionEvents("prototype_reset");
    setProgress(fresh);
    setEvents(freshEvents);
    setSettlementOpen(false);
    setRewardOpen(false);
    setFailOpen(false);
    setQaOpen(false);
    setRecapOpen(false);
    setShareCard(null);
    setHookReady(false);
    setHookStartedAt(currentTimestamp());
    setPuzzleNotice("");
    setSequenceNotice("");
    resetDifferenceTimer();
  }

  function restartRun() {
    const fresh = createDefaultProgress();
    setProgress(fresh);
    setEvents(createSessionEvents("run_restart"));
    setSettlementOpen(false);
    setRewardOpen(false);
    setFailOpen(false);
    setQaOpen(false);
    setRecapOpen(false);
    setShareCard(null);
    setHookReady(false);
    setHookStartedAt(currentTimestamp());
    setPuzzleNotice("");
    setSequenceNotice("");
    resetDifferenceTimer();
  }

  function openRecap() {
    setRecapOpen(true);
    trackEpisode("chapter_recap_start", {
      unlockedShots: LEVELS.length,
      source: "finish_report",
    });
  }

  function submitFairnessFeedback(value: "fair" | "unfair") {
    if (progress.fairnessFeedback) return;
    setProgress((current) => ({ ...current, fairnessFeedback: value }));
    trackEpisode("fairness_feedback", {
      result: value,
      anonymous: true,
    });
  }

  function createShareCard() {
    const copy = buildShareCardCopy({
      shots: LEVELS.length,
      rounds: LEVELS.reduce((total, item) => total + item.rounds.length, 0),
      mistakes: metrics.mistakes,
      hints: metrics.hints,
      elapsedSeconds: metrics.elapsed,
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1440;
    const context = canvas.getContext("2d");
    if (!context) {
      trackEpisode("share_card_create", { templateId: "episode-report-v1", result: "failed" });
      return;
    }

    const background = context.createLinearGradient(0, 0, 1080, 1440);
    background.addColorStop(0, "#171713");
    background.addColorStop(1, "#090907");
    context.fillStyle = background;
    context.fillRect(0, 0, 1080, 1440);
    context.fillStyle = "#ff7048";
    context.fillRect(72, 78, 14, 1284);
    context.fillStyle = "#d7f43b";
    context.font = "800 42px system-ui, sans-serif";
    context.fillText(copy.kicker, 130, 170);
    context.fillStyle = "#f5f0e6";
    context.font = "900 78px system-ui, sans-serif";
    context.fillText(copy.title, 130, 310);
    context.font = "900 132px system-ui, sans-serif";
    context.fillText(copy.progress, 130, 530);
    context.font = "700 46px system-ui, sans-serif";
    copy.metrics.forEach((line, index) => context.fillText(line, 130, 690 + (index * 92)));
    context.fillStyle = "#c8c1b3";
    context.font = "700 42px system-ui, sans-serif";
    context.fillText(copy.challenge, 130, 1080);
    context.fillStyle = "#777166";
    context.font = "500 30px system-ui, sans-serif";
    context.fillText(copy.disclosure, 130, 1270);
    context.fillStyle = "#d7f43b";
    context.font = "900 52px system-ui, sans-serif";
    context.fillText("漫茬", 830, 1325);

    setShareCard({ dataUrl: canvas.toDataURL("image/png"), filename: copy.filename });
    trackEpisode("share_card_create", { templateId: "episode-report-v1", result: "success" });
  }

  function exportEvents(format: "json" | "csv") {
    let body = "";
    let mime = "application/json";
    if (format === "json") {
      body = JSON.stringify({ version: "V0.3-mvp", progress, events }, null, 2);
    } else {
      const escape = (value: unknown) => `"${String(value).replaceAll('"', '""')}"`;
      body = [
        [
          "id",
          "name",
          "at",
          "episodeId",
          "shotId",
          "puzzleId",
          "level",
          "round",
          "data",
        ].join(","),
        ...events.map((event) =>
          [
            event.id,
            event.name,
            event.at,
            event.episodeId,
            event.shotId,
            event.puzzleId,
            event.level,
            event.round,
            JSON.stringify(event.data),
          ]
            .map(escape)
            .join(","),
        ),
      ].join("\n");
      mime = "text/csv;charset=utf-8";
    }
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `mancha-v03-mvp-events.${format}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
    trackEpisode("analytics_export", { format });
  }

  if (!ready) {
    return (
      <main className="loading-screen">
        <span className="brand-mark">茬</span>
        <p>质检任务载入中</p>
      </main>
    );
  }

  if (finished) {
    return (
      <main className="finish-shell">
        <div className="finish-hero">
          <span className="finish-kicker">E01 · 质检完成</span>
          <div className="finish-seal" aria-hidden="true">通过</div>
          <h1>你救下了<br />这一段故事</h1>
          <p>三类任务均已完成。《最后一枚螺丝》的内部原型奖励全部解锁。</p>
        </div>

        <section className="metric-grid" aria-label="本次测试数据">
          <article><strong>3/3</strong><span>{ui.completed}</span></article>
          <article><strong>{metrics.mistakes}</strong><span>{ui.mistakeCount}</span></article>
          <article><strong>{metrics.hints}</strong><span>{ui.hintCount}</span></article>
          <article><strong>{Math.floor(metrics.elapsed / 60)}:{String(metrics.elapsed % 60).padStart(2, "0")}</strong><span>{ui.elapsed}</span></article>
        </section>

        <section className="fairness-feedback" aria-label="公平性反馈">
          <strong>这些关卡是否公平、可判断？</strong>
          {progress.fairnessFeedback ? (
            <p>已匿名记录：{progress.fairnessFeedback === "fair" ? "可以判断" : "有无解或不公平之处"}。</p>
          ) : (
            <div>
              <button onClick={() => submitFairnessFeedback("fair")}>可以判断</button>
              <button onClick={() => submitFairnessFeedback("unfair")}>有无解或不公平之处</button>
            </div>
          )}
        </section>

        <section className="finish-actions">
          <button className="primary-button" onClick={restartRun}>{ui.replay}</button>
          <div className="export-row">
            <button onClick={openRecap}>{ui.recap}</button>
            <button onClick={createShareCard}>{ui.share}</button>
          </div>
          <div className="export-row">
            <button onClick={() => exportEvents("json")}>{ui.exportJson}</button>
            <button onClick={() => exportEvents("csv")}>{ui.exportCsv}</button>
          </div>
          <button className="text-button" onClick={() => setQaOpen(true)}>{ui.provenance}</button>
          <button className="text-button danger" onClick={resetPrototype}>{ui.clear}</button>
        </section>

        <section className="ai-disclosure" aria-label="AI 内容说明">
          <strong>AI 内容说明</strong>
          <p>关卡图片来自《星火仓》AI 漫剧生产候选素材，局部差异由游戏展示层受控派生；奖励视频是内部候选片段，不代表正式生产审核或优选。</p>
        </section>

        <p className="prototype-footnote">内部原型 · 奖励视频未代表漫剧生产审核或优选结论</p>
        {qaOpen && <QaDrawer levelIndex={2} roundIndex={0} onClose={() => setQaOpen(false)} />}
        {recapOpen && (
          <ChapterRecapModal
            muted={muted}
            captionsOn={captionsOn}
            onMutedChange={() => setMuted((value) => !value)}
            onCaptionsChange={() => setCaptionsOn((value) => !value)}
            onComplete={() => trackEpisode("chapter_recap_complete", { watchedShots: LEVELS.length })}
            onClose={() => setRecapOpen(false)}
          />
        )}
        {shareCard && <ShareCardModal card={shareCard} onClose={() => setShareCard(null)} />}
      </main>
    );
  }

  if (hookOpen) {
    return (
      <StoryHook
        level={level}
        ready={hookReady}
        onContinue={dismissStoryHook}
      />
    );
  }

  if (progress.paused) {
    return (
      <PausedScreen
        level={level}
        roundIndex={roundIndex}
        foundCount={progress.found.length}
        onResume={resumePausedRound}
      />
    );
  }

  return (
    <main className="game-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">茬</span>
          <div>
            <p className="eyebrow">{ui.header}</p>
            <h1>漫茬</h1>
          </div>
        </div>
        <div className="header-actions">
          <span className={`offline-badge ${offlineReady ? "is-ready" : ""}`}>
            {offlineReady ? ui.offlineReady : ui.caching}
          </span>
          <button className="locale-button" onClick={toggleLocale} aria-label="切换中英文界面">{locale === "zh-CN" ? "EN" : "中"}</button>
          <button className="icon-button" onClick={() => setQaOpen(true)} aria-label={ui.archive}>档</button>
          <button
            className="icon-button"
            onClick={() => setMuted((value) => !value)}
            aria-label={muted ? ui.soundOn : ui.mute}
          >
            {muted ? "静" : "音"}
          </button>
        </div>
      </header>

      <nav className="level-rail" aria-label="镜头进度">
        {LEVELS.map((item, index) => {
          const done = progress.completed.includes(index);
          const active = index === levelIndex;
          return (
            <button
              key={item.shot}
              className={`${done ? "is-done" : ""} ${active ? "is-active" : ""}`}
              onClick={() => done && replayLevel(index)}
              disabled={!done && !active}
              aria-label={`${item.shot} ${done ? "已通过" : active ? "进行中" : "未解锁"}`}
            >
              <span>{done ? "✓" : index + 1}</span>
              <small>{item.shot}</small>
            </button>
          );
        })}
      </nav>

      <section className="mission-card" aria-labelledby="mission-title">
        <div className="episode-row">
          <span>{level.eyebrow}</span>
          <span className="shot-tag">{ui.modes[round.mode]}</span>
        </div>
        <h2 id="mission-title">{level.title}</h2>
        <p>{level.brief}</p>
        <div className="mission-meta">
          <span>{ui.shot} {levelIndex + 1} · {ui.round} {roundIndex + 1}/{level.rounds.length}</span>
          {round.mode === "controlled_difference" ? (
            <span
              className={`mission-timer is-${timerTone}`}
              role="timer"
              aria-label={`剩余 ${displayedSeconds} 秒，点错扣 ${MISTAKE_PENALTY_SECONDS} 秒`}
            >
              <strong>{displayedTime}</strong>
              <small>点错 −{MISTAKE_PENALTY_SECONDS}秒</small>
            </span>
          ) : (
            <span>{progress.mistakes === 0
              ? ui.tolerance
              : `${ui.mistakes} ${progress.mistakes}/3`}</span>
          )}
        </div>
        {round.mode === "controlled_difference" && (
          <div className={`mission-timer-track is-${timerTone}`} aria-hidden="true">
            <span style={{ width: `${(timeRemainingMs / DIFFERENCE_ROUND_MS) * 100}%` }} />
          </div>
        )}
      </section>

      {round.mode === "controlled_difference" && (
        <DifferencePuzzle
          key={round.puzzleId}
          roundData={currentDifferenceRound!}
          found={progress.found}
          tutorialHotspotId={highlightedTutorialHotspot}
          feedback={puzzleNotice}
          onFind={findDifference}
          onMistake={missDifference}
        />
      )}

      {round.mode === "director_choice" && (
        <DirectorPuzzle
          excluded={progress.directorExcluded}
          feedback={puzzleNotice}
          onSelect={selectDirector}
        />
      )}

      {round.mode === "sequence_order" && (
        <SequencePuzzle
          sequence={safeSequence}
          feedback={sequenceNotice}
          onSelect={selectSequenceTile}
          onRemove={(tileId) =>
            {
              setSequenceNotice("");
              setProgress((current) => ({
                ...current,
                sequence: normalizeSequence(current.sequence).filter((item) => item !== tileId),
              }));
            }
          }
          onVerify={verifySequence}
        />
      )}

      <footer className="action-dock">
        <div className="dock-progress">
          <span
            style={{
              width: `${((levelIndex + (roundIndex + 1) / level.rounds.length) / LEVELS.length) * 100}%`,
            }}
          />
        </div>
        <button className="hint-button" onClick={applyHint} disabled={hintUsed}>
          <span aria-hidden="true">◎</span>
          {hintUsed ? ui.hintUsed : ui.hint}
        </button>
        <div className="dock-copy">
          <strong>{level.shot}</strong>
          <span>
            {round.mode === "controlled_difference"
              ? `${progress.found.length}/${currentDifferences.length} 处异常`
              : round.mode === "director_choice"
                ? "选择 1 张"
                : `${safeSequence.length}/4 已排序`}
          </span>
        </div>
      </footer>

      {settlementOpen && activeResult && (
        <ShotSettlementModal
          level={level}
          result={activeResult}
          onContinue={() => {
            setSettlementOpen(false);
            setRewardOpen(true);
            track("reward_unlock_click", {
              rewardVideoId: level.rewardVideoId,
            });
          }}
        />
      )}

      {rewardOpen && (
        <RewardModal
          level={level}
          muted={muted}
          captionsOn={captionsOn}
          watched={rewardWatched}
          onMutedChange={() => setMuted((value) => !value)}
          onCaptionsChange={() => setCaptionsOn((value) => !value)}
          onPlay={(loadMs) =>
            track("reward_video_start", {
              rewardVideoId: level.rewardVideoId,
              loadMs,
            })
          }
          onComplete={(watchedMs) => {
            if (!rewardWatched) {
              setRewardWatched(true);
              setRewardCompletedAt(Date.now());
              track("reward_video_complete", {
                rewardVideoId: level.rewardVideoId,
                watchedMs,
                completed: true,
              });
            }
          }}
          onError={() =>
            track("reward_video_error", {
              rewardVideoId: level.rewardVideoId,
            })
          }
          onRetry={() =>
            track("reward_video_retry", {
              rewardVideoId: level.rewardVideoId,
            })
          }
          onNext={goNext}
        />
      )}

      {failOpen && (
        <FailModal
          reason={failReason}
          mistakes={progress.mistakes}
          foundCount={progress.found.length}
          targetCount={currentDifferences.length}
          hintAvailable={!hintUsed}
          onRetry={retryCurrent}
          onHint={retryWithHint}
          onLater={pauseForLater}
        />
      )}
      {qaOpen && <QaDrawer levelIndex={levelIndex} roundIndex={roundIndex} onClose={() => setQaOpen(false)} />}
    </main>
  );
}

function PausedScreen({
  level,
  roundIndex,
  foundCount,
  onResume,
}: {
  level: (typeof LEVELS)[number];
  roundIndex: number;
  foundCount: number;
  onResume: () => void;
}) {
  return (
    <main className="paused-shell">
      <section className="paused-card">
        <span>进度已保留</span>
        <h1>稍后继续也不会清空</h1>
        <p>{level.shot} · 回合 {roundIndex + 1}/{level.rounds.length}；已登记 {foundCount} 处结果。本机关闭或刷新后仍可继续。</p>
        <button className="primary-button" onClick={onResume}>继续当前回合</button>
        <small>暂停期间不计入当前回合用时。</small>
      </section>
    </main>
  );
}

function StoryHook({
  level,
  ready,
  onContinue,
}: {
  level: (typeof LEVELS)[number];
  ready: boolean;
  onContinue: () => void;
}) {
  return (
    <main className="story-hook-shell">
      <section className="story-hook-card" aria-labelledby="story-hook-title">
        <div className="story-hook-image">
          {/* Direct source copy; production status remains read-only in the manifest. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={level.hookImage} alt={level.hookAlt} />
          <span>剧情钩子 · {level.shot}</span>
          <div className="story-hook-shade" />
          <div className="story-hook-copy">
            <small>{level.eyebrow}</small>
            <h1 id="story-hook-title">{level.title}</h1>
            <p>{level.hookCopy}</p>
          </div>
        </div>
        <div className={`story-hook-timer ${ready ? "is-ready" : ""}`} aria-hidden="true"><span /></div>
        <button className="primary-button" disabled={!ready} onClick={onContinue}>
          {ready ? "开始本镜质检" : "观察剧情画面 3 秒…"}
        </button>
        <small className="story-hook-boundary">完整 9:16 候选画面 · 游戏展示不改变漫剧生产审核状态</small>
      </section>
    </main>
  );
}

function DifferencePuzzle({
  roundData,
  found,
  tutorialHotspotId,
  feedback,
  onFind,
  onMistake,
}: {
  roundData: DifferenceRoundDefinition;
  found: string[];
  tutorialHotspotId: string | null;
  feedback: string;
  onFind: (id: string, fromHint: boolean, point: { x: number; y: number; zoom?: number }) => void;
  onMistake: (point: { x: number; y: number; zoom?: number }) => void;
}) {
  const [viewport, setViewport] = useState<ViewportTransform>(DEFAULT_VIEWPORT);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    distance: number;
    midpoint: { x: number; y: number };
    transform: ViewportTransform;
  } | null>(null);
  const moved = useRef(false);

  const pointerValues = () => Array.from(pointers.current.values());
  const distanceBetween = (points: { x: number; y: number }[]) =>
    Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
  const midpointOf = (points: { x: number; y: number }[]) => ({
    x: (points[0].x + points[1].x) / 2,
    y: (points[0].y + points[1].y) / 2,
  });

  function beginPointer(event: ReactPointerEvent<HTMLDivElement>) {
    const hitsHotspot = Boolean(
      (event.target as Element | null)?.closest?.("[data-hotspot-id]"),
    );
    if (!shouldCaptureScenePointer({
      pointerType: event.pointerType,
      button: event.button,
      hitsHotspot,
    })) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) moved.current = false;
    if (pointers.current.size === 2) {
      const points = pointerValues();
      gesture.current = {
        distance: Math.max(1, distanceBetween(points)),
        midpoint: midpointOf(points),
        transform: viewport,
      };
    }
  }

  function movePointer(event: ReactPointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = pointerValues();
    const bounds = event.currentTarget.getBoundingClientRect();

    if (points.length >= 2 && gesture.current) {
      const nextMidpoint = midpointOf(points);
      const nextDistance = Math.max(1, distanceBetween(points));
      const startMidpointPercent = {
        x: ((gesture.current.midpoint.x - bounds.left) / bounds.width) * 100,
        y: ((gesture.current.midpoint.y - bounds.top) / bounds.height) * 100,
      };
      const nextMidpointPercent = {
        x: ((nextMidpoint.x - bounds.left) / bounds.width) * 100,
        y: ((nextMidpoint.y - bounds.top) / bounds.height) * 100,
      };
      const nextScale = gesture.current.transform.scale
        * (nextDistance / gesture.current.distance);
      setViewport(zoomViewportAt(
        gesture.current.transform,
        nextScale,
        startMidpointPercent,
        nextMidpointPercent,
      ));
      if (Math.abs(nextDistance - gesture.current.distance) > 3) moved.current = true;
      return;
    }

    if (points.length === 1 && viewport.scale > 1) {
      const deltaX = ((event.clientX - previous.x) / bounds.width) * 100;
      const deltaY = ((event.clientY - previous.y) / bounds.height) * 100;
      if (Math.abs(event.clientX - previous.x) + Math.abs(event.clientY - previous.y) > 2) {
        moved.current = true;
      }
      setViewport((current) => panViewport(current, deltaX, deltaY));
    }
  }

  function endPointer(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    gesture.current = null;
  }

  function updateZoom(nextScale: number) {
    setViewport((current) => zoomViewportAt(current, nextScale));
  }

  const contentTransform = `translate3d(${viewport.panX}%, ${viewport.panY}%, 0) scale(${viewport.scale})`;

  return (
    <section className="puzzle" aria-label="找不同关卡">
      <div className="puzzle-note">
        <span>{roundData.title}</span>
        {roundData.instruction}
      </div>
      <div className="zoom-toolbar" aria-label="双图同步缩放控制">
        <span>双图同步</span>
        <button type="button" onClick={() => updateZoom(viewport.scale - .5)} aria-label="缩小观察窗">−</button>
        <button type="button" onClick={() => setViewport(DEFAULT_VIEWPORT)}>{Math.round(viewport.scale * 100)}%</button>
        <button type="button" onClick={() => updateZoom(viewport.scale + .5)} aria-label="放大观察窗">＋</button>
      </div>
      {(["原始画面", "异常画面"] as const).map((title, panelIndex) => (
        <article className="image-panel" key={title}>
          <div className="panel-label">
            <span>{panelIndex === 0 ? "A" : "B"}</span>
            {title}
          </div>
          <div
            className="scene-window"
            onClick={(event) => {
              if (moved.current) {
                moved.current = false;
                return;
              }
              const bounds = event.currentTarget.getBoundingClientRect();
              const point = clientPointToScene(
                { x: event.clientX, y: event.clientY },
                bounds,
                viewport,
              );
              onMistake({ x: Number(point.x.toFixed(2)), y: Number(point.y.toFixed(2)), zoom: viewport.scale });
            }}
            onPointerDown={beginPointer}
            onPointerMove={movePointer}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            role="presentation"
          >
            <div className="scene-content" style={{ transform: contentTransform }}>
              {roundData.observation.renderMode === "background-crop" ? (
                <span
                  className="scene-source"
                  style={{
                    backgroundImage: `url(${roundData.image ?? ""})`,
                    backgroundSize: roundData.observation.backgroundSize,
                    backgroundPosition: roundData.observation.backgroundPosition,
                  }}
                  role="img"
                  aria-label={panelIndex === 0
                    ? roundData.imageAlt ?? "原始观察画面"
                    : `${roundData.imageAlt ?? "观察画面"}，含有三处受控异常`}
                />
              ) : (
                <>
                  {/* Direct assets preserve the reviewed source hash in this internal prototype. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={roundData.image ?? "/assets/sh001-first-v03.png"}
                    style={{ objectPosition: roundData.observation.objectPosition }}
                    alt={panelIndex === 0
                      ? roundData.imageAlt ?? "林见星检查熵逆仓的原始画面"
                      : `${roundData.imageAlt ?? "熵逆仓观察画面"}，含有三处受控异常`}
                  />
                </>
              )}
              {panelIndex === 1 && (
                <>{roundData.differences.map((difference) => (
                  <span
                    key={difference.id}
                    className={`difference-object ${difference.visualClass}`}
                  />
                ))}</>
              )}
              {roundData.differences.map((difference) => (
                <button
                  key={difference.id}
                  data-hotspot-id={difference.id}
                  className={`hotspot ${difference.polygon ? "is-polygon" : ""} ${found.includes(difference.id) ? "is-found" : ""} ${tutorialHotspotId === difference.id ? "is-tutorial" : ""}`}
                  style={difference.polygon
                    ? polygonHotspotStyle(difference.polygon)
                    : { left: `${difference.x}%`, top: `${difference.y}%` }}
                  aria-label={`${tutorialHotspotId === difference.id ? "教学高亮：" : "标记差异："}${difference.label}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (moved.current) {
                      moved.current = false;
                      return;
                    }
                    onFind(difference.id, false, {
                      x: difference.x,
                      y: difference.y,
                      zoom: viewport.scale,
                    });
                  }}
                >
                  <span>{found.includes(difference.id) ? "✓" : ""}</span>
                </button>
              ))}
            </div>
          </div>
        </article>
      ))}
      <p className={`puzzle-feedback ${feedback ? "is-visible" : ""}`} aria-live="polite">
        {feedback || (tutorialHotspotId
          ? `教学提示：先点击闪动圆圈；其他误触仍会扣 ${MISTAKE_PENALTY_SECONDS} 秒。`
          : "两幅画面都可标记；缩放或拖动会同步两幅观察窗。")}
      </p>
    </section>
  );
}

function DirectorPuzzle({
  excluded,
  feedback,
  onSelect,
}: {
  excluded: string[];
  feedback: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="director-puzzle" aria-label="导演选帧关卡">
      <div className="contract-card">
        <span>镜头合同</span>
        <strong>{CONTINUITY_CONTRACT.join(" · ")}</strong>
      </div>
      <div className="candidate-grid">
        {DIRECTOR_CANDIDATES.map((candidate) => {
          const disabled = excluded.includes(candidate.id);
          return (
            <button
              key={candidate.id}
              className={`candidate-card ${disabled ? "is-excluded" : ""}`}
              onClick={() => onSelect(candidate.id)}
              disabled={disabled}
            >
              <span className="candidate-letter">{candidate.id}</span>
              {/* Direct assets preserve the reviewed source hash in this internal prototype. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={candidate.image} alt={`候选画面 ${candidate.id}：${candidate.label}`} />
              <small>{disabled ? "提示：排除" : "选择此帧"}</small>
            </button>
          );
        })}
      </div>
      <p className="director-footnote">正确答案依据书面连续性条件，不代表该图片成为漫剧生产优选。</p>
      <p className={`puzzle-feedback ${feedback ? "is-visible" : ""}`} aria-live="polite">
        {feedback || "逐项核对链条、朝向和主眼状态后再做选择。"}
      </p>
    </section>
  );
}

function SequencePuzzle({
  sequence,
  feedback,
  onSelect,
  onRemove,
  onVerify,
}: {
  sequence: number[];
  feedback: string;
  onSelect: (id: number) => void;
  onRemove: (id: number) => void;
  onVerify: () => void;
}) {
  return (
    <section className="sequence-puzzle" aria-label="镜头排序关卡">
      <div className="sequence-guide">
        <span>判断线索</span>
        先找警报触发前的状态，再观察广播与灯光变化。
      </div>
      <div className="sequence-slots">
        {SEQUENCE_TILES.map((_, index) => {
          const tileId = sequence[index];
          const tile = SEQUENCE_TILES.find((item) => item.id === tileId);
          return (
            <button
              key={index}
              className={`sequence-slot ${tile ? "has-tile" : ""}`}
              onClick={() => tile && onRemove(tile.id)}
              disabled={!tile}
              aria-label={tile ? `第 ${index + 1} 步：${tile.label}，点击移除` : `第 ${index + 1} 步，等待选择`}
            >
              <span>{index + 1}</span>
              {tile ? (
                <>
                  <SequenceImage tile={tile} />
                  <small className="slot-phase">已选</small>
                </>
              ) : (
                <i>待放入</i>
              )}
            </button>
          );
        })}
      </div>

      <div className="tile-bank" aria-label="待排序画面">
        {SHUFFLED_SEQUENCE_IDS.map((tileId) => {
          const tile = SEQUENCE_TILES[tileId];
          const selected = sequence.includes(tile.id);
          return (
            <button
              key={tile.id}
              className={selected ? "is-selected" : ""}
              onClick={() => onSelect(tile.id)}
              disabled={selected}
              aria-label={`选择画面：${tile.label}`}
            >
              <SequenceImage tile={tile} />
              <span className="tile-copy">
                <strong>状态线索</strong>
                <small>{tile.label}</small>
                <em>{selected ? "已放入" : "点击加入顺序"}</em>
              </span>
            </button>
          );
        })}
      </div>

      <p className={`sequence-feedback ${feedback ? "is-visible" : ""}`} aria-live="polite">
        {feedback || "按剧情因果选择；点击上方已放入的画面可以移除。"}
      </p>

      <button className="verify-button" onClick={onVerify} disabled={sequence.length !== SEQUENCE_TILES.length}>
        {sequence.length === SEQUENCE_TILES.length ? "核对镜头顺序" : `还差 ${SEQUENCE_TILES.length - sequence.length} 张`}
      </button>
    </section>
  );
}

function SequenceImage({ tile }: { tile: (typeof SEQUENCE_TILES)[number] }) {
  return (
    <span
      className="sequence-image"
      style={{ backgroundPosition: tile.position }}
      role="img"
      aria-label={tile.label}
    />
  );
}

function ShotSettlementModal({
  level,
  result,
  onContinue,
}: {
  level: (typeof LEVELS)[number];
  result: ShotResult;
  onContinue: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settlement-title">
      <section className="settlement-modal">
        <div className={`rating-seal rating-${result.rating.toLowerCase()}`} aria-label={`评级 ${result.rating}`}>
          {result.rating}
        </div>
        <span className="settlement-kicker">镜头质检通过 · {level.shot}</span>
        <h2 id="settlement-title">判断成立，动态片段已解锁</h2>
        <div className="settlement-metrics" aria-label="本镜头成绩">
          <article><strong>{(result.durationMs / 1000).toFixed(1)}s</strong><span>完成用时</span></article>
          <article><strong>{result.accuracy}%</strong><span>准确率</span></article>
          <article><strong>{result.mistakes}</strong><span>误触</span></article>
          <article><strong>{result.hints}</strong><span>提示</span></article>
        </div>
        <button className="primary-button" onClick={onContinue}>播放「{level.rewardTitle}」</button>
        <small>评级只用于本次内部玩法测试，不改变任何漫剧生产审核状态。</small>
      </section>
    </div>
  );
}

function RewardModal({
  level,
  muted,
  captionsOn,
  watched,
  onMutedChange,
  onCaptionsChange,
  onPlay,
  onComplete,
  onError,
  onRetry,
  onNext,
}: {
  level: (typeof LEVELS)[number];
  muted: boolean;
  captionsOn: boolean;
  watched: boolean;
  onMutedChange: () => void;
  onCaptionsChange: () => void;
  onPlay: (loadMs: number) => void;
  onComplete: (watchedMs: number) => void;
  onError: () => void;
  onRetry: () => void;
  onNext: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playTrackedRef = useRef(false);
  const videoAttemptStartedAtRef = useRef(0);
  const loadMsRef = useRef<number | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [videoRetryKey, setVideoRetryKey] = useState(0);
  const nextAction =
    level.shot === "SH001"
      ? "跟上林见星，进入下一镜"
      : level.shot === "SH003"
        ? "追踪螺丝的下一步"
        : "查看本次质检报告";

  function toggleCaptions() {
    const next = !captionsOn;
    const textTrack = videoRef.current?.textTracks[0];
    if (textTrack) textTrack.mode = next ? "showing" : "hidden";
    onCaptionsChange();
  }

  function retryVideo() {
    setVideoError(false);
    videoAttemptStartedAtRef.current = Date.now();
    loadMsRef.current = null;
    setVideoRetryKey((current) => current + 1);
    onRetry();
  }

  function trackFirstPlay() {
    if (playTrackedRef.current) return;
    playTrackedRef.current = true;
    const attemptStartedAt = videoAttemptStartedAtRef.current || Date.now();
    onPlay(loadMsRef.current ?? Math.max(0, Date.now() - attemptStartedAt));
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reward-title">
      <section className="reward-modal">
        <div className="reward-heading">
          <span>镜头解锁 · {level.shot}</span>
          <div className="reward-controls">
            <button onClick={toggleCaptions}>{captionsOn ? "关闭字幕" : "打开字幕"}</button>
            <button onClick={onMutedChange}>{muted ? "打开声音" : "静音"}</button>
          </div>
        </div>
        <div className="video-frame">
          <video
            key={videoRetryKey}
            ref={videoRef}
            src={level.reward}
            autoPlay
            playsInline
            controls
            muted={muted}
            onLoadStart={() => {
              videoAttemptStartedAtRef.current = Date.now();
              loadMsRef.current = null;
            }}
            onPlay={trackFirstPlay}
            onEnded={(event) =>
              onComplete(Math.round(event.currentTarget.currentTime * 1000))
            }
            onError={() => {
              setVideoError(true);
              onError();
            }}
            onLoadedMetadata={(event) => {
              const attemptStartedAt = videoAttemptStartedAtRef.current || Date.now();
              loadMsRef.current = Math.max(0, Date.now() - attemptStartedAt);
              const textTrack = event.currentTarget.textTracks[0];
              if (textTrack) textTrack.mode = captionsOn ? "showing" : "hidden";
            }}
          >
            <track
              kind="captions"
              src={level.captions}
              srcLang="zh-CN"
              label="中文字幕"
              default
            />
          </video>
          <span className="candidate-ribbon">内部候选片段</span>
          {videoError && (
            <div className="video-error" role="alert">
              <strong>片段暂时没有加载成功</strong>
              <span>通关状态已经保留，可以重试视频或直接继续。</span>
              <button onClick={retryVideo}>重新加载片段</button>
            </div>
          )}
        </div>
        <div className="reward-copy">
          <p>{watched ? "片段播放完成" : "通关奖励"}</p>
          <h2 id="reward-title">{level.rewardTitle}</h2>
          <span>{level.rewardCopy}</span>
        </div>
        <button className="primary-button" onClick={onNext}>
          {nextAction}
        </button>
        <small className="reward-boundary">候选视频未登记为正式优选；播放失败也不会撤销通关。</small>
      </section>
    </div>
  );
}

function ChapterRecapModal({
  muted,
  captionsOn,
  onMutedChange,
  onCaptionsChange,
  onComplete,
  onClose,
}: {
  muted: boolean;
  captionsOn: boolean;
  onMutedChange: () => void;
  onCaptionsChange: () => void;
  onComplete: () => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [failed, setFailed] = useState<number[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const level = LEVELS[index];

  function toggleCaptions() {
    const next = !captionsOn;
    const textTrack = videoRef.current?.textTracks[0];
    if (textTrack) textTrack.mode = next ? "showing" : "hidden";
    onCaptionsChange();
  }

  function advance() {
    if (index < LEVELS.length - 1) {
      setIndex((current) => current + 1);
      return;
    }
    if (!completed) {
      setCompleted(true);
      onComplete();
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="recap-title">
      <section className="recap-modal">
        <div className="reward-heading">
          <span>已解锁镜头回顾 · {index + 1}/{LEVELS.length}</span>
          <div className="reward-controls">
            <button onClick={toggleCaptions}>{captionsOn ? "关闭字幕" : "打开字幕"}</button>
            <button onClick={onMutedChange}>{muted ? "打开声音" : "静音"}</button>
            <button onClick={onClose}>关闭</button>
          </div>
        </div>
        <div className="video-frame">
          <video
            key={level.shot}
            ref={videoRef}
            src={level.reward}
            autoPlay
            playsInline
            controls
            muted={muted}
            onEnded={advance}
            onLoadedMetadata={(event) => {
              const textTrack = event.currentTarget.textTracks[0];
              if (textTrack) textTrack.mode = captionsOn ? "showing" : "hidden";
            }}
            onError={() => setFailed((current) => (
              current.includes(index) ? current : [...current, index]
            ))}
          >
            <track kind="captions" src={level.captions} srcLang="zh-CN" label="中文字幕" default={captionsOn} />
          </video>
          <span className="candidate-ribbon">当前可玩切片 · {level.shot}</span>
          {failed.includes(index) && (
            <div className="video-error" role="alert">
              <strong>这一段暂时无法播放</strong>
              <span>可以跳到下一段；已解锁状态不会改变。</span>
              <button onClick={advance}>{index < LEVELS.length - 1 ? "跳到下一段" : "完成回顾"}</button>
            </div>
          )}
        </div>
        <div className="reward-copy">
          <p>{completed ? "回顾完成" : `镜头 ${level.shot}`}</p>
          <h2 id="recap-title">{completed ? "当前三镜已回顾" : level.rewardTitle}</h2>
          <span>{completed ? "SH002、SH004 和完整 32 秒章节回顾尚未纳入当前可玩包。" : level.rewardCopy}</span>
        </div>
        <div className="recap-controls">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
          >
            上一段
          </button>
          <button type="button" className="primary-button" onClick={advance}>
            {index < LEVELS.length - 1 ? "下一段" : completed ? "已完成回顾" : "完成回顾"}
          </button>
        </div>
        <small className="reward-boundary">仅回顾已解锁的内部候选片段，不表示完整 E01 成片已通过审核。</small>
      </section>
    </div>
  );
}

function ShareCardModal({
  card,
  onClose,
}: {
  card: { dataUrl: string; filename: string };
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="share-card-title">
      <section className="share-card-modal">
        <div className="share-card-heading">
          <div>
            <span>成绩分享卡</span>
            <h2 id="share-card-title">不含关卡答案</h2>
          </div>
          <button type="button" onClick={onClose}>关闭</button>
        </div>
        {/* Generated locally from anonymous run metrics; it does not contain source frames. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.dataUrl} alt="《最后一枚螺丝》质检成绩卡预览" />
        <a className="primary-button" href={card.dataUrl} download={card.filename}>保存 PNG 成绩卡</a>
        <small>分享是自愿行为，不提供复活或过关奖励。</small>
      </section>
    </div>
  );
}

function FailModal({
  reason,
  mistakes,
  foundCount,
  targetCount,
  hintAvailable,
  onRetry,
  onHint,
  onLater,
}: {
  reason: "mistakes" | "timeout";
  mistakes: number;
  foundCount: number;
  targetCount: number;
  hintAvailable: boolean;
  onRetry: () => void;
  onHint: () => void;
  onLater: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="fail-title">
      <section className="fail-modal">
        <span className="fail-code">{reason === "timeout" ? "TIME 00" : "CHECK 03"}</span>
        <h2 id="fail-title">{reason === "timeout" ? "倒计时归零，质检失败" : "这次质检没通过"}</h2>
        <p>{reason === "timeout"
          ? `${DIFFERENCE_ROUND_SECONDS} 秒已用完，找到 ${foundCount}/${targetCount} 处差异。已找到的差异会保留。`
          : `已累计 ${mistakes} 次误触。已通过的镜头会保留。`}</p>
        <button className="primary-button" onClick={onRetry}>免费重试当前任务</button>
        <div className="fail-secondary-actions">
          <button disabled={!hintAvailable} onClick={onHint}>{hintAvailable ? "使用本镜免费提示" : "本镜提示已使用"}</button>
          <button onClick={onLater}>稍后继续</button>
        </div>
        <small>V0.1 不接广告，也不强制分享换复活。</small>
      </section>
    </div>
  );
}

function QaDrawer({
  levelIndex,
  roundIndex,
  onClose,
}: {
  levelIndex: number;
  roundIndex: number;
  onClose: () => void;
}) {
  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-labelledby="qa-title">
      <section className="qa-drawer">
        <div className="drawer-handle" />
        <div className="drawer-title">
          <div>
            <span>只读溯源</span>
            <h2 id="qa-title">素材与审核边界</h2>
          </div>
          <button onClick={onClose}>关闭</button>
        </div>
        <p className="qa-policy">游戏可用不等于漫剧生产通过。这里不会修改源项目中的审核、优选、提交或组装状态。</p>
        <p className="qa-puzzle-id">
          <span>PUZZLE ID</span>
          <strong>{LEVELS[levelIndex].rounds[roundIndex].puzzleId}</strong>
        </p>
        <div className="qa-records">
          {QA_RECORDS[levelIndex].map((record) => (
            <article key={`${record.uid}-${record.version}`}>
              <div><strong>{record.uid}</strong><span>{record.version}</span></div>
              <dl>
                <dt>SHA-256</dt><dd>{record.hash}</dd>
                <dt>生产状态</dt><dd>{record.production}</dd>
                <dt>游戏用途</dt><dd>{record.game}</dd>
              </dl>
            </article>
          ))}
        </div>
        <div className="qa-links">
          <a href="/data/content-manifest.json" target="_blank" rel="noreferrer">打开素材清单</a>
          <a href="/data/puzzle-contract.json" target="_blank" rel="noreferrer">打开关卡数据合同</a>
          <a href="/qa">进入内部 QA 工作台</a>
        </div>
      </section>
    </div>
  );
}
