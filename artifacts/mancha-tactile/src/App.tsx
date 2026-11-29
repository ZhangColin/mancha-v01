import {
  createContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useContext,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ArrowRight,
  Check,
  Download,
  FileText,
  FolderOpen,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getProgress, saveProgress } from '@workspace/api-client-react';
import { Redirect, Route, Router, Switch, useLocation } from 'wouter';
import {
  CONTINUITY_CONTRACT,
  DIRECTOR_CANDIDATES,
  buildPublishedLevels,
  HINT_PENALTY_SECONDS,
  INTERNAL_CANDIDATE_LEVELS,
  LEVELS as PUBLIC_LEVELS,
  MISTAKE_PENALTY_SECONDS,
  nextHintSequence,
  ROUND_TIME_SECONDS,
  assetUrl,
  currentDifference,
  evaluateSequence,
  normalizeSequence,
  sequencePuzzleFor,
  type MissionRound,
  type MissionShot,
  type RoundMode,
} from './mainline-content';
import { DIFFERENCE_INTERACTION_HINT, type DifferenceDefinition, type ObservationWindow } from './difference-content';
import { ResponsiveImage, cropPictureStyle, imageAssetsForRound, preloadImages } from './image-assets';

type Sheet = 'brief' | 'shots' | 'preferences' | 'success' | 'reward' | 'timeout' | 'recap' | 'provenance' | 'candidate-audit' | 'share-card' | null;
type Offset = { x: number; y: number };
type InteractionState = 'ready' | 'pressing' | 'dragging' | 'protected' | 'penalty';
type CandidateReviewStatus = 'pending' | 'approved' | 'rejected';

const DRAG_THRESHOLD_PX = 10;
const BLANK_TAP_CONFIRM_MS = 2600;
const BLANK_TAP_CONFIRM_RADIUS_PX = 26;
const normalizedPathname = window.location.pathname.replace(/\/+$/, '');
const isInternalCandidatePreview = normalizedPathname.endsWith('/internal-candidates');
const DEFAULT_LEVELS = PUBLIC_LEVELS;

type ShotResult = {
  shotId: string;
  puzzleId: string;
  durationMs: number;
  mistakes: number;
  hints: number;
  accuracy: number;
  rating: 'S' | 'A' | 'B';
  completedAt: string;
};

type Progress = {
  timerRulesVersion: 1;
  levelOrder: string[];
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
  roundPenaltySeconds: number;
  shotResults: ShotResult[];
  hooksSeen: number[];
  paused: boolean;
  pendingRewardLevel: number | null;
  fairnessFeedback: 'fair' | 'unfair' | null;
};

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

type Settlement = {
  kind: 'round' | 'shot';
  result?: ShotResult;
  completedRound: number;
};

const PROGRESS_KEY = 'mancha-v01-progress';
const EVENTS_KEY = 'mancha-v01-events';
const MIGRATION_BACKUP_KEY = 'mancha-v01-migration-backup';
const LEGACY_MIGRATION_BACKUP_KEY = `${MIGRATION_BACKUP_KEY}-legacy`;
const MUTED_KEY = 'mancha-v01-muted';
const CAPTIONS_KEY = 'mancha-v01-captions';
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const isTactileAlias = window.location.pathname === '/tactile'
  || window.location.pathname.startsWith('/tactile/');
const routeBase = isTactileAlias ? '/tactile' : basePath;

type AuthUser = { id: string; email: string; isAdmin: boolean };
type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function authRequest(path: string, method: 'GET' | 'POST', body?: Record<string, string>) {
  const response = await fetch(`/api/auth/${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => null) as
    | { user?: AuthUser; message?: string; error?: string }
    | null;
  if (!response.ok) {
    throw new Error(payload?.message ?? '现场账号暂时不可用，请稍后重试。');
  }
  return payload;
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void authRequest('me', 'GET')
      .then((payload) => setUser(payload?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const payload = await authRequest('login', 'POST', { email, password });
      setUser(payload?.user ?? null);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : '登录失败，请稍后重试。';
    }
  };

  const signUp = async (email: string, password: string) => {
    try {
      const payload = await authRequest('register', 'POST', { email, password });
      setUser(payload?.user ?? null);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : '注册失败，请稍后重试。';
    }
  };

  const signOut = async () => {
    await authRequest('logout', 'POST').catch(() => undefined);
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>{children}</AuthContext.Provider>;
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

const nowIso = () => new Date().toISOString();

function formatTime(seconds: number) {
  if (seconds < 0) return '--:--';
  return `00:${String(Math.max(0, seconds)).padStart(2, '0')}`;
}

function clampIndex(value: unknown, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

function createDefaultProgress(levels: MissionShot[] = DEFAULT_LEVELS): Progress {
  const timestamp = nowIso();
  return {
    timerRulesVersion: 1,
    levelOrder: levels.map((level) => level.shot),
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
    startedAt: timestamp,
    shotStartedAt: timestamp,
    roundStartedAt: timestamp,
    roundPenaltySeconds: 0,
    shotResults: [],
    hooksSeen: [],
    paused: false,
    pendingRewardLevel: null,
    fairnessFeedback: null,
  };
}

function normalizeProgress(value: unknown, levels: MissionShot[] = DEFAULT_LEVELS): Progress {
  const raw = value && typeof value === 'object' ? value as Partial<Progress> : {};
  const fallback = createDefaultProgress(levels);
  const oldLevelOrder = Array.isArray(raw.levelOrder)
    ? raw.levelOrder.filter((item): item is string => typeof item === 'string')
    : levels === INTERNAL_CANDIDATE_LEVELS
      ? INTERNAL_CANDIDATE_LEVELS.map((level) => level.shot)
      : DEFAULT_LEVELS.map((level) => level.shot);
  const oldIndexForShot = (index: unknown) => {
    const safeIndex = clampIndex(index, Math.max(0, oldLevelOrder.length - 1));
    return levels.findIndex((level) => level.shot === oldLevelOrder[safeIndex]);
  };
  const currentLevel = raw.currentLevel === oldLevelOrder.length
    ? levels.length
    : Math.max(0, oldIndexForShot(raw.currentLevel));
  const maxRound = currentLevel < levels.length ? levels[currentLevel].rounds.length - 1 : 0;
  const currentRound = clampIndex(raw.currentRound, Math.max(0, maxRound));
  const remapIndexes = (value: unknown) => Array.isArray(value)
    ? value
      .map(oldIndexForShot)
      .filter((item): item is number => Number.isInteger(item) && item >= 0 && item < levels.length)
    : [];
  const remapPendingReward = typeof raw.pendingRewardLevel === 'number' && raw.pendingRewardLevel === oldLevelOrder.length
    ? levels.length - 1
    : oldIndexForShot(raw.pendingRewardLevel);
  return {
    ...fallback,
    ...raw,
    timerRulesVersion: 1,
    levelOrder: levels.map((level) => level.shot),
    currentLevel,
    currentRound,
    completed: remapIndexes(raw.completed),
    found: Array.isArray(raw.found) ? raw.found.filter((item): item is string => typeof item === 'string') : [],
    mistakes: typeof raw.mistakes === 'number' ? Math.max(0, Math.floor(raw.mistakes)) : 0,
    shotMistakes: typeof raw.shotMistakes === 'number' ? Math.max(0, Math.floor(raw.shotMistakes)) : 0,
    retryCount: typeof raw.retryCount === 'number' ? Math.max(0, Math.floor(raw.retryCount)) : 0,
    hintsUsed: remapIndexes(raw.hintsUsed),
    directorExcluded: Array.isArray(raw.directorExcluded)
      ? raw.directorExcluded.filter((item): item is string => typeof item === 'string')
      : [],
    sequence: normalizeSequence(raw.sequence),
    roundPenaltySeconds: typeof raw.roundPenaltySeconds === 'number'
      ? Math.max(0, Math.floor(raw.roundPenaltySeconds))
      : 0,
    shotResults: Array.isArray(raw.shotResults) ? raw.shotResults.filter(Boolean) as ShotResult[] : [],
    hooksSeen: remapIndexes(raw.hooksSeen),
    pendingRewardLevel: typeof raw.pendingRewardLevel === 'number'
      ? Math.max(0, Math.min(levels.length - 1, remapPendingReward))
      : null,
    fairnessFeedback: raw.fairnessFeedback === 'fair' || raw.fairnessFeedback === 'unfair'
      ? raw.fairnessFeedback
      : null,
  };
}

function normalizeEvent(value: unknown, index: number, levels: MissionShot[] = DEFAULT_LEVELS): GameEvent {
  const raw = value && typeof value === 'object' ? value as Partial<GameEvent> : {};
  const shotIndex = typeof raw.shotId === 'string'
    ? levels.findIndex((item) => item.shot === raw.shotId)
    : -1;
  const level = shotIndex >= 0 ? shotIndex : clampIndex(raw.level, levels.length - 1);
  const round = clampIndex(raw.round, levels[level].rounds.length - 1);
  return {
    id: typeof raw.id === 'string' ? raw.id : `migrated-${index}`,
    name: typeof raw.name === 'string' ? raw.name : 'legacy_event',
    at: typeof raw.at === 'string' ? raw.at : nowIso(),
    episodeId: typeof raw.episodeId === 'string' ? raw.episodeId : 'XHC-S01-E01',
    shotId: typeof raw.shotId === 'string' ? raw.shotId : levels[level]?.shot ?? 'episode_complete',
    puzzleId: typeof raw.puzzleId === 'string' ? raw.puzzleId : levels[level]?.rounds[round]?.puzzleId ?? '',
    level,
    round,
    data: raw.data && typeof raw.data === 'object' ? raw.data as Record<string, string | number | boolean> : {},
  };
}

function calculateScore(targetCount: number, mistakes: number, hintUsed: boolean) {
  const accuracy = Math.round((Math.max(1, targetCount) / (Math.max(1, targetCount) + Math.max(0, mistakes))) * 100);
  const rating = mistakes === 0 && !hintUsed ? 'S' : mistakes <= 1 ? 'A' : 'B';
  return { accuracy, rating: rating as 'S' | 'A' | 'B' };
}

function polygonHotspotStyle(points: readonly [number, number][]): CSSProperties {
  if (points.length < 3) return {};
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const right = Math.max(...xs);
  const bottom = Math.max(...ys);
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return {};
  const clipPath = points
    .map(([x, y]) => `${(((x - left) / width) * 100).toFixed(2)}% ${(((y - top) / height) * 100).toFixed(2)}%`)
    .join(', ');
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${width}%`,
    height: `${height}%`,
    margin: 0,
    clipPath: `polygon(${clipPath})`,
  };
}

function differenceOverlayStyle(item: DifferenceDefinition): CSSProperties {
  if (item.polygon) {
    return {
      ...polygonHotspotStyle(item.polygon),
      transform: 'none',
    };
  }
  return {
    left: `clamp(24px, ${item.x}%, calc(100% - 24px))`,
    top: `clamp(24px, ${item.y}%, calc(100% - 24px))`,
  };
}

function modeLabel(mode: RoundMode) {
  if (mode === 'controlled_difference') return '受控找茬';
  if (mode === 'director_choice') return '导演选择';
  return '镜头排序';
}

function modeDescription(mode: RoundMode) {
  if (mode === 'controlled_difference') return '双图同步观察 · 锁定异常';
  if (mode === 'director_choice') return '连续性合同 · 选帧';
  return '四格动作 · 排回时间线';
}

function MissionTactile() {
  const { user, signOut } = useAuth();
  const candidateStorageScope = isInternalCandidatePreview ? user?.id ?? 'pending-user' : '';
  const accountStorageScope = user?.id ? encodeURIComponent(user.id) : 'anonymous';
  const progressStorageKey = isInternalCandidatePreview
    ? `${PROGRESS_KEY}-internal-candidates-${candidateStorageScope}`
    : `${PROGRESS_KEY}-user-${accountStorageScope}`;
  const eventsStorageKey = isInternalCandidatePreview
    ? `${EVENTS_KEY}-internal-candidates-${candidateStorageScope}`
    : `${EVENTS_KEY}-user-${accountStorageScope}`;
  const migrationBackupKey = isInternalCandidatePreview
    ? `${MIGRATION_BACKUP_KEY}-internal-candidates-${candidateStorageScope}`
    : `${MIGRATION_BACKUP_KEY}-user-${accountStorageScope}`;
  const [progress, setProgress] = useState<Progress>(createDefaultProgress);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [hydratedStorageKey, setHydratedStorageKey] = useState<string | null>(null);
  const [cloudSync, setCloudSync] = useState<'pending' | 'syncing' | 'ready' | 'error'>(
    isInternalCandidatePreview ? 'ready' : 'pending',
  );
  const [sheet, setSheet] = useState<Sheet>(null);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [remaining, setRemaining] = useState(ROUND_TIME_SECONDS);
  const [message, setMessage] = useState(DIFFERENCE_INTERACTION_HINT);
  const [briefOpen, setBriefOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [muted, setMuted] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [rewardWatched, setRewardWatched] = useState(false);
  const [hookReady, setHookReady] = useState(false);
  const [shareNotice, setShareNotice] = useState('');
  const [rewardVideoError, setRewardVideoError] = useState(false);
  const [rewardVideoKey, setRewardVideoKey] = useState(0);
  const [candidateReviews, setCandidateReviews] = useState<Record<string, CandidateReviewStatus>>({});
  const [shareCard, setShareCard] = useState<{ dataUrl: string; filename: string } | null>(null);
  const [replayLevelIndex, setReplayLevelIndex] = useState<number | null>(null);
  const [interactionState, setInteractionState] = useState<InteractionState>('ready');
  const dragRef = useRef({
    active: false,
    moved: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    startedOnBlank: false,
  });
  const blankTapRef = useRef<{ x: number; y: number; expiresAt: number } | null>(null);
  const blankTapTimerRef = useRef<number | null>(null);
  const rewardVideoRef = useRef<HTMLVideoElement>(null);
  const timerKeyRef = useRef('');
  const timeoutKeyRef = useRef('');
  const localProgressRef = useRef<Progress | null>(null);
  const localEventsRef = useRef<GameEvent[]>([]);
  const localDataRef = useRef(false);
  const syncedUserRef = useRef<string | null>(null);
  const skipCloudSaveRef = useRef(false);
  const publishedLevels = useMemo(
    () => buildPublishedLevels(candidateReviews),
    [candidateReviews],
  );
  const routeLevels = isInternalCandidatePreview ? INTERNAL_CANDIDATE_LEVELS : publishedLevels;

  const finished = progress.currentLevel >= routeLevels.length;
  const levelIndex = Math.min(progress.currentLevel, routeLevels.length - 1);
  const level: MissionShot | null = finished ? null : routeLevels[levelIndex];
  const roundIndex = level ? Math.min(progress.currentRound, level.rounds.length - 1) : 0;
  const round: MissionRound | undefined = level?.rounds[roundIndex];
  const difference = currentDifference(round);
  const sequencePuzzle = sequencePuzzleFor(round);
  const directorCandidates = level?.directorCandidates ?? DIRECTOR_CANDIDATES;
  const continuityContract = level?.continuityContract ?? CONTINUITY_CONTRACT;
  const nextImageAssets = useMemo(() => {
    if (!level || finished) return [];
    const nextRound = level.rounds[roundIndex + 1];
    if (nextRound) {
      return imageAssetsForRound(level, nextRound, currentDifference(nextRound) ?? undefined);
    }
    const nextLevel = routeLevels[levelIndex + 1];
    return nextLevel
      ? imageAssetsForRound(nextLevel, nextLevel.rounds[0], currentDifference(nextLevel.rounds[0]) ?? undefined)
      : [];
  }, [finished, level, levelIndex, roundIndex, routeLevels]);
  const targetCount = round?.mode === 'controlled_difference'
    ? difference?.differences.length ?? round.targetCount
    : round?.targetCount ?? 0;
  const hintUsed = progress.hintsUsed.includes(levelIndex);
  const hookOpen = Boolean(ready && level && roundIndex === 0 && !progress.hooksSeen.includes(levelIndex) && !sheet);
  const currentShotComplete = level ? progress.completed.includes(levelIndex) : false;
  const timerTone = remaining <= 5 ? 'critical' : remaining <= 10 ? 'warning' : '';
  const progressPercent = round?.mode === 'controlled_difference'
    ? (remaining / ROUND_TIME_SECONDS) * 100
    : 100;

  const appendEvent = (name: string, data: Record<string, string | number | boolean> = {}) => {
    setEvents((current) => [
      ...current,
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name,
        at: nowIso(),
        episodeId: 'XHC-S01-E01',
        shotId: level?.shot ?? 'episode_complete',
        puzzleId: round?.puzzleId ?? '',
        level: levelIndex,
        round: roundIndex,
        data,
      },
    ]);
  };

  const updateCandidateReview = async (shotId: string, status: CandidateReviewStatus) => {
    if (!user?.isAdmin) return;
    const previousStatus = candidateReviews[shotId];
    setCandidateReviews((current) => {
      return { ...current, [shotId]: status };
    });
    appendEvent('candidate_review_status', { candidateShot: shotId, status });
    try {
      const response = await fetch(`/api/candidate-reviews/${encodeURIComponent(shotId)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json().catch(() => null) as
        | { statuses?: Record<string, CandidateReviewStatus>; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? 'candidate_review_failed');
      if (payload?.statuses) setCandidateReviews(payload.statuses);
      setMessage(`${shotId} 已${status === 'approved' ? '通过' : status === 'rejected' ? '退回' : '恢复待审核'}，正式主线会同步更新。`);
    } catch {
      setCandidateReviews((current) => {
        const next = { ...current };
        if (previousStatus) next[shotId] = previousStatus;
        else delete next[shotId];
        return next;
      });
      setMessage('审核状态暂时无法保存，请确认服务端已连接后重试。');
    }
  };

  useEffect(() => {
    if (isInternalCandidatePreview && !user?.id) return;
    setReady(false);
    setHydratedStorageKey(null);
    setProgress(createDefaultProgress(routeLevels));
    setEvents([]);
    localProgressRef.current = null;
    localEventsRef.current = [];
    localDataRef.current = false;
    skipCloudSaveRef.current = false;
    setCloudSync(isInternalCandidatePreview ? 'ready' : 'pending');
    try {
      const savedProgress = localStorage.getItem(progressStorageKey);
      const savedEvents = localStorage.getItem(eventsStorageKey);
      if (savedProgress || savedEvents) {
        const existingBackup = localStorage.getItem(migrationBackupKey);
        if (!existingBackup) {
          localStorage.setItem(migrationBackupKey, JSON.stringify({
            migratedAt: nowIso(),
            progress: savedProgress,
            events: savedEvents,
          }));
        }
      }
      const legacyProgress = localStorage.getItem(PROGRESS_KEY);
      const legacyEvents = localStorage.getItem(EVENTS_KEY);
      if (!isInternalCandidatePreview && (legacyProgress || legacyEvents)
        && !localStorage.getItem(LEGACY_MIGRATION_BACKUP_KEY)) {
        localStorage.setItem(LEGACY_MIGRATION_BACKUP_KEY, JSON.stringify({
          migratedAt: nowIso(),
          progress: legacyProgress,
          events: legacyEvents,
          reason: 'account-scoped-storage-migration',
        }));
      }
      if (savedProgress) setProgress(normalizeProgress(JSON.parse(savedProgress), routeLevels));
      if (savedEvents) {
        const parsed = JSON.parse(savedEvents);
        setEvents(Array.isArray(parsed) ? parsed.map((event) => normalizeEvent(event, 0, routeLevels)) : []);
      }
      localProgressRef.current = savedProgress
        ? normalizeProgress(JSON.parse(savedProgress), routeLevels)
        : null;
      localEventsRef.current = savedEvents
        ? (Array.isArray(JSON.parse(savedEvents))
          ? JSON.parse(savedEvents).map((event: unknown) => normalizeEvent(event, 0, routeLevels))
          : [])
        : [];
      localDataRef.current = Boolean(savedProgress || savedEvents);
      setMuted(localStorage.getItem(MUTED_KEY) !== 'false');
      setCaptionsOn(localStorage.getItem(CAPTIONS_KEY) !== 'false');
    } catch {
      setProgress(createDefaultProgress(routeLevels));
      setEvents([]);
      setMessage('旧现场数据无法直接读取，已保留在本机备份并开启新会话。');
    } finally {
      setHydratedStorageKey(progressStorageKey);
      setReady(true);
    }
  }, [candidateStorageScope, eventsStorageKey, migrationBackupKey, progressStorageKey, routeLevels, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setCandidateReviews({});
      return;
    }
    let cancelled = false;
    void fetch('/api/candidate-reviews', { credentials: 'include' })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as
          | { statuses?: Record<string, CandidateReviewStatus> }
          | null;
        if (!response.ok) throw new Error('candidate_reviews_unavailable');
        if (!cancelled) setCandidateReviews(payload?.statuses ?? {});
      })
      .catch(() => {
        if (!cancelled) {
          setCandidateReviews({});
          setMessage('正式主线暂时使用基础场次，审核发布状态稍后重试。');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.isAdmin]);

  useEffect(() => {
    if (!ready || hydratedStorageKey !== progressStorageKey) return;
    localProgressRef.current = progress;
    localEventsRef.current = events;
    localStorage.setItem(progressStorageKey, JSON.stringify(progress));
    localStorage.setItem(eventsStorageKey, JSON.stringify(events));
    localStorage.setItem(MUTED_KEY, String(muted));
    localStorage.setItem(CAPTIONS_KEY, String(captionsOn));
  }, [captionsOn, events, eventsStorageKey, hydratedStorageKey, muted, progress, progressStorageKey, ready]);

  useEffect(() => {
    const syncKey = user?.id ? `${user.id}:${routeLevels.map((item) => item.shot).join(',')}` : null;
    if (isInternalCandidatePreview || !ready || hydratedStorageKey !== progressStorageKey || !syncKey || syncedUserRef.current === syncKey) return;
    syncedUserRef.current = syncKey;
    let cancelled = false;
    setCloudSync('syncing');
    void (async () => {
      try {
        const cloud = await getProgress();
        if (cancelled) return;
        if (cloud.progress) {
          skipCloudSaveRef.current = true;
          setProgress(normalizeProgress(cloud.progress, routeLevels));
          setEvents(cloud.events.map((event) => normalizeEvent(event, 0, routeLevels)));
          setMessage('云端进度已恢复。本机原始数据仍保留在设备备份中。');
        } else if (localDataRef.current) {
          skipCloudSaveRef.current = true;
          await saveProgress({
            progress: localProgressRef.current ?? progress,
            clientUpdatedAt: nowIso(),
            events: localEventsRef.current,
          });
          if (!cancelled) setMessage('本机进度已安全迁移到云端。');
        } else {
          setMessage('云端账号已连接，当前从新现场开始。');
        }
        if (!cancelled) setCloudSync('ready');
      } catch (error) {
        console.error('Unable to synchronize Mancha progress:', error);
        if (!cancelled) {
          setCloudSync('error');
          setMessage('云端同步失败，进度仍保存在本机；请稍后重试。');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydratedStorageKey, progressStorageKey, ready, routeLevels, user?.id]);

  useEffect(() => {
    if (isInternalCandidatePreview || !ready || hydratedStorageKey !== progressStorageKey || !user?.id || cloudSync !== 'ready') return;
    if (skipCloudSaveRef.current) {
      skipCloudSaveRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void saveProgress({
        progress,
        clientUpdatedAt: nowIso(),
        events,
      }).then(() => {
        setCloudSync('ready');
      }).catch((error) => {
        console.error('Unable to save Mancha progress:', error);
        setCloudSync('error');
        setMessage('云端保存失败，进度仍保存在本机；请稍后重试。');
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [cloudSync, events, hydratedStorageKey, progress, progressStorageKey, ready, routeLevels, user?.id]);

  useEffect(() => {
    if (!ready || !round || !level) return;
    const timerKey = `${progress.sessionId}:${round.puzzleId}:${progress.roundStartedAt}`;
    if (timerKeyRef.current === timerKey) return;
    timerKeyRef.current = timerKey;
    timeoutKeyRef.current = '';
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    dragRef.current.active = false;
    blankTapRef.current = null;
    if (blankTapTimerRef.current !== null) {
      window.clearTimeout(blankTapTimerRef.current);
      blankTapTimerRef.current = null;
    }
    setInteractionState('ready');
    const elapsed = Math.max(0, Math.floor((Date.now() - new Date(progress.roundStartedAt).getTime()) / 1000));
    const restored = round.mode === 'controlled_difference'
      ? Math.max(0, ROUND_TIME_SECONDS - elapsed - progress.roundPenaltySeconds)
      : ROUND_TIME_SECONDS;
    setRemaining(restored);
    setHookReady(false);
  }, [level, progress.mistakes, progress.roundStartedAt, progress.sessionId, ready, round]);

  useEffect(() => {
    if (!hookOpen) return;
    const timer = window.setTimeout(() => setHookReady(true), 900);
    return () => window.clearTimeout(timer);
  }, [hookOpen, levelIndex]);

  useEffect(() => {
    if (!ready || !level || finished || nextImageAssets.length === 0) return;
    const timer = window.setTimeout(() => {
      void preloadImages(nextImageAssets);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [finished, level, nextImageAssets, ready]);

  useEffect(() => {
    if (!ready || !round || round.mode !== 'controlled_difference' || progress.paused || sheet || hookOpen || remaining <= 0 || progress.found.length >= targetCount) return;
    const timer = window.setInterval(() => setRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [hookOpen, progress.found.length, progress.paused, ready, remaining, round, sheet, targetCount]);

  useEffect(() => {
    if (!ready || !round || remaining > 0 || progress.found.length >= targetCount || round.mode !== 'controlled_difference') return;
    const timeoutKey = `${progress.sessionId}:${round.puzzleId}`;
    if (timeoutKeyRef.current === timeoutKey) return;
    timeoutKeyRef.current = timeoutKey;
    setProgress((current) => ({ ...current, paused: true }));
    setMessage('时间到。本轮校验失败，复盘后再试。');
    appendEvent('puzzle_timeout', { trigger: 'elapsed', timeLimitSeconds: ROUND_TIME_SECONDS });
    setSheet('timeout');
  }, [appendEvent, progress.found.length, progress.sessionId, ready, remaining, round, targetCount]);

  useEffect(() => {
    if (!ready || finished || !level || progress.pendingRewardLevel !== levelIndex || settlement || sheet) return;
    const result = progress.shotResults.find((item) => item.shotId === level.shot);
    if (!result) return;
    setSettlement({ kind: 'shot', result, completedRound: level.rounds.length - 1 });
    setProgress((current) => ({ ...current, paused: true }));
    setSheet('success');
  }, [finished, level, levelIndex, progress.pendingRewardLevel, progress.shotResults, ready, settlement, sheet]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const updateProgress = (patch: Partial<Progress>) => setProgress((current) => ({ ...current, ...patch }));

  const registerMistake = (reason: string) => {
    if (!level || !round) return;
    const nextMistakes = progress.mistakes + 1;
    updateProgress({
      mistakes: nextMistakes,
      shotMistakes: progress.shotMistakes + 1,
    });
    appendEvent('mistake', { reason });
    if (round.mode !== 'controlled_difference' && nextMistakes >= 3) {
      updateProgress({ paused: true });
      setMessage('误触达到上限。本回合失败，可以保留进度后重试。');
      setSheet('timeout');
    }
  };

  const completeCurrentRound = (foundCount: number, hintWasUsed = hintUsed) => {
    if (!level || !round) return;
    const isShotComplete = roundIndex === level.rounds.length - 1;
    const shotTargetCount = level.rounds.reduce((total, item) => total + item.targetCount, 0);
    const score = calculateScore(shotTargetCount, progress.shotMistakes, hintWasUsed);
    if (isShotComplete) {
      const result: ShotResult = {
        shotId: level.shot,
        puzzleId: round.puzzleId,
        durationMs: Math.max(0, Date.now() - new Date(progress.shotStartedAt).getTime()),
        mistakes: progress.shotMistakes,
        hints: hintWasUsed ? 1 : 0,
        accuracy: score.accuracy,
        rating: score.rating,
        completedAt: nowIso(),
      };
      updateProgress({
        completed: Array.from(new Set([...progress.completed, levelIndex])),
        pendingRewardLevel: levelIndex,
        paused: true,
        found: [],
        sequence: [],
        shotResults: [
          ...progress.shotResults.filter((item) => item.shotId !== level.shot),
          result,
        ],
      });
      appendEvent('shot_complete', { foundCount, rating: score.rating, accuracy: score.accuracy });
      setSettlement({ kind: 'shot', result, completedRound: roundIndex });
    } else {
      updateProgress({
        currentRound: roundIndex + 1,
        found: [],
        sequence: [],
        directorExcluded: [],
        mistakes: 0,
        roundPenaltySeconds: 0,
        paused: false,
        roundStartedAt: nowIso(),
      });
      appendEvent('round_complete', { foundCount, nextRound: roundIndex + 1 });
      setSettlement({ kind: 'round', completedRound: roundIndex });
    }
    setMessage(isShotComplete ? `${level.shot} 三回合校验完成。` : `${level.shot} R${String(roundIndex + 1).padStart(2, '0')} 已通过。`);
    setSheet('success');
  };

  const markDifference = (id: string, fromHint = false) => {
    if (!level || !round || round.mode !== 'controlled_difference' || progress.paused || remaining <= 0 || progress.found.includes(id)) return;
    clearBlankTapProtection();
    const nextFound = [...progress.found, id];
    updateProgress({ found: nextFound });
    const foundDefinition = difference?.differences.find((item) => item.id === id);
    appendEvent('difference_found', {
      differenceId: id,
      x: foundDefinition?.x ?? 0,
      y: foundDefinition?.y ?? 0,
      fromHint,
    });
    setMessage(nextFound.length === targetCount ? '本回合异常已全部锁定。质检通过。' : `已锁定 ${nextFound.length} / ${targetCount}，继续扫描。`);
    if (nextFound.length === targetCount) {
      window.setTimeout(() => completeCurrentRound(nextFound.length, fromHint || hintUsed), 280);
    }
  };

  const missScene = () => {
    if (!round || round.mode !== 'controlled_difference' || progress.paused || remaining <= 0) return;
    setRemaining((current) => Math.max(0, current - MISTAKE_PENALTY_SECONDS));
    updateProgress({ roundPenaltySeconds: progress.roundPenaltySeconds + MISTAKE_PENALTY_SECONDS });
    registerMistake('missed_scene_tap');
    setMessage(`未登记异常，扣除 ${MISTAKE_PENALTY_SECONDS} 秒。`);
  };

  const clearBlankTapProtection = () => {
    blankTapRef.current = null;
    if (blankTapTimerRef.current !== null) {
      window.clearTimeout(blankTapTimerRef.current);
      blankTapTimerRef.current = null;
    }
  };

  const protectBlankTap = (x: number, y: number) => {
    const confirmation = blankTapRef.current;
    const isConfirmation = Boolean(
      confirmation
      && Date.now() <= confirmation.expiresAt
      && Math.hypot(x - confirmation.x, y - confirmation.y) <= BLANK_TAP_CONFIRM_RADIUS_PX,
    );
    if (isConfirmation) {
      clearBlankTapProtection();
      setInteractionState('penalty');
      missScene();
      return;
    }

    const nextProtection = { x, y, expiresAt: Date.now() + BLANK_TAP_CONFIRM_MS };
    blankTapRef.current = nextProtection;
    if (blankTapTimerRef.current !== null) window.clearTimeout(blankTapTimerRef.current);
    blankTapTimerRef.current = window.setTimeout(() => {
      if (blankTapRef.current !== nextProtection) return;
      blankTapRef.current = null;
      blankTapTimerRef.current = null;
      setInteractionState('ready');
      setMessage('保护提示已结束。拖动同步查看或点按已标记异常，不会误扣时间。');
    }, BLANK_TAP_CONFIRM_MS);
    setInteractionState('protected');
    setMessage(`这里没有登记异常。${BLANK_TAP_CONFIRM_MS / 1000} 秒内再次点按同一区域才会扣 ${MISTAKE_PENALTY_SECONDS} 秒；拖动同步查看不会扣时。`);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const tappedControl = (event.target as HTMLElement).closest('button');
    if (
      tappedControl
      || !round
      || round.mode !== 'controlled_difference'
      || progress.paused
      || remaining <= 0
      || (event.pointerType === 'mouse' && event.button !== 0)
    ) return;
    clearBlankTapProtection();
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      startedOnBlank: true,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setInteractionState('pressing');
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    const totalDistance = Math.hypot(
      event.clientX - dragRef.current.startX,
      event.clientY - dragRef.current.startY,
    );
    if (totalDistance < DRAG_THRESHOLD_PX) {
      dragRef.current.x = event.clientX;
      dragRef.current.y = event.clientY;
      return;
    }
    if (!dragRef.current.moved) {
      dragRef.current.moved = true;
      setInteractionState('dragging');
      setMessage('双图查看窗移动中。松开手指不会判定为误触。');
    }
    setOffset((current) => ({
      x: Math.max(-70, Math.min(70, current.x + dx / zoom)),
      y: Math.max(-70, Math.min(70, current.y + dy / zoom)),
    }));
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    const { moved, startedOnBlank } = dragRef.current;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current.active = false;
    if (startedOnBlank && !moved) {
      protectBlankTap(event.clientX, event.clientY);
      return;
    }
    if (moved) {
      setInteractionState('ready');
      setMessage('双图查看窗已停下。异常只在 B 检查图的标记处登记。');
    }
  };

  const changeZoom = (delta: number) => {
    setZoom((current) => {
      const next = Math.max(1, Math.min(2.2, Number((current + delta).toFixed(1))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const togglePause = () => {
    if (!round || round.mode !== 'controlled_difference' || remaining <= 0 || progress.found.length >= targetCount) return;
    const nextPaused = !progress.paused;
    updateProgress({ paused: nextPaused });
    setMessage(nextPaused ? '计时已冻结。' : '扫描已恢复。用一根拇指继续。');
    appendEvent(nextPaused ? 'pause' : 'resume');
  };

  const useHint = () => {
    if (!level || !round || hintUsed || progress.paused || remaining <= 0) return;
    updateProgress({ hintsUsed: [...progress.hintsUsed, levelIndex] });
    if (round.mode === 'controlled_difference') {
      setRemaining((current) => Math.max(0, current - HINT_PENALTY_SECONDS));
      updateProgress({ roundPenaltySeconds: progress.roundPenaltySeconds + HINT_PENALTY_SECONDS });
    }
    if (round.mode === 'controlled_difference') {
      const target = difference?.differences.find((item) => !progress.found.includes(item.id));
      if (target) {
        markDifference(target.id, true);
        setMessage(`提示已锁定：${target.label} 已扣除 ${HINT_PENALTY_SECONDS} 秒。`);
      }
    } else if (round.mode === 'director_choice') {
      const wrong = directorCandidates.find(
        (item) => !item.correct && !progress.directorExcluded.includes(item.id),
      );
      if (wrong) {
        updateProgress({ directorExcluded: [...progress.directorExcluded, wrong.id] });
        setMessage(`提示已排除候选 ${wrong.id}。剩余画面中继续核对蓝色主眼。`);
      } else {
        setMessage('提示已用。请在剩余候选中确认连续性合同。');
      }
    } else {
      const next = nextHintSequence(progress.sequence, sequencePuzzle.orderedIds);
      updateProgress({ sequence: next });
      setMessage(next.length === sequencePuzzle.orderedIds.length
        ? '提示已放齐四格，请点击“核对顺序”。'
        : `提示已放入下一格：${sequencePuzzle.tiles.find((tile) => tile.id === next[next.length - 1])?.phase ?? '起始'}。`);
    }
    appendEvent('hint_use', { penaltySeconds: round.mode === 'controlled_difference' ? HINT_PENALTY_SECONDS : 0 });
  };

  const chooseDirector = (candidateId: 'A' | 'B' | 'C') => {
    if (!round || round.mode !== 'director_choice' || progress.paused || progress.directorExcluded.includes(candidateId)) return;
    const candidate = directorCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    if (candidate.correct) {
      updateProgress({ paused: true });
      appendEvent('director_choice_correct', { candidate: candidateId });
      setMessage('连续性合同通过。蓝色主眼已确认。');
      window.setTimeout(() => completeCurrentRound(1), 280);
    } else {
      updateProgress({ directorExcluded: [...progress.directorExcluded, candidateId] });
      registerMistake(`director_choice_${candidateId}`);
      setMessage('这张选帧不符合连续性合同，再看一张。');
    }
  };

  const chooseSequenceTile = (tileId: number) => {
    if (!round || round.mode !== 'sequence_order' || progress.paused || progress.sequence.includes(tileId)) return;
    const next = [...progress.sequence, tileId];
    updateProgress({ sequence: next });
    appendEvent('sequence_select', { tileId, position: next.length });
    setMessage(`已排入 ${next.length} / ${sequencePuzzle.orderedIds.length}，可点上方步骤移除后再核对。`);
  };

  const removeSequenceTile = (tileId: number) => {
    if (!round || round.mode !== 'sequence_order' || progress.paused) return;
    updateProgress({ sequence: normalizeSequence(progress.sequence).filter((item) => item !== tileId) });
    appendEvent('sequence_remove', { tileId });
    setMessage('已移除该步骤，可以重新放入时间线。');
  };

  const verifySequence = () => {
    if (!round || round.mode !== 'sequence_order' || progress.paused || progress.sequence.length !== sequencePuzzle.orderedIds.length) return;
    const result = evaluateSequence(progress.sequence, sequencePuzzle.orderedIds);
    appendEvent('sequence_check', { correct: result.correct, order: progress.sequence.join('-') });
    if (result.correct) {
      updateProgress({ paused: true });
      setMessage('警报时间线已恢复。顺序校验通过。');
      window.setTimeout(() => completeCurrentRound(1), 280);
      return;
    }
    registerMistake('sequence_mismatch');
    updateProgress({ sequence: result.retained });
    setMessage(result.retained.length > 0
      ? `顺序不对，已保留前 ${result.retained.length} 个正确步骤，请从下一步继续。`
      : '顺序不对：先放入氧气灯仍为绿色的起始画面。');
  };

  const beginHook = () => {
    if (!level) return;
    updateProgress({ hooksSeen: Array.from(new Set([...progress.hooksSeen, levelIndex])), paused: false });
    appendEvent('story_hook_complete', { minimumDisplayMs: 3000 });
    setMessage(round?.mode === 'controlled_difference' ? DIFFERENCE_INTERACTION_HINT : `准备开始：${modeLabel(round?.mode ?? 'controlled_difference')}。`);
  };

  const restartRound = () => {
    if (!level || !round) return;
    updateProgress({
      found: [],
      sequence: [],
      directorExcluded: [],
      mistakes: 0,
      shotMistakes: 0,
      retryCount: progress.retryCount + 1,
      paused: false,
      roundStartedAt: nowIso(),
      roundPenaltySeconds: 0,
    });
    setSettlement(null);
    setSheet(null);
    setMessage('重新整理视线，任务重新开始。');
    appendEvent('round_retry');
  };

  const continueSettlement = () => {
    if (!settlement || !level) return;
    if (settlement.kind === 'round') {
      setSettlement(null);
      setSheet(null);
      const nextRound = settlement.completedRound + 1;
      setMessage(level.rounds[nextRound] ? `进入 R${String(nextRound + 1).padStart(2, '0')}：${modeLabel(level.rounds[nextRound].mode)}。` : '继续当前镜头。');
      return;
    }
    setRewardWatched(false);
    setRewardVideoError(false);
    setRewardVideoKey((current) => current + 1);
    setSheet('reward');
    appendEvent('reward_open', { shot: level.shot, rewardVideoId: level.rewardVideoId });
  };

  const continueReward = () => {
    if (!level) return;
    if (replayLevelIndex !== null) {
      updateProgress({
        currentLevel: routeLevels.length,
        currentRound: 0,
        found: [],
        sequence: [],
        directorExcluded: [],
        mistakes: 0,
        shotMistakes: 0,
        retryCount: 0,
        pendingRewardLevel: null,
        paused: false,
        roundPenaltySeconds: 0,
      });
      setReplayLevelIndex(null);
      setSettlement(null);
      setSheet(null);
      setMessage(`${level.shot} 重玩成绩已更新，回到章节归档。`);
      appendEvent('level_replay_complete', { shot: level.shot });
      return;
    }
    const nextLevel = levelIndex + 1;
    const isEpisodeComplete = nextLevel >= routeLevels.length;
    updateProgress({
      currentLevel: nextLevel,
      currentRound: 0,
      found: [],
      sequence: [],
      directorExcluded: [],
      mistakes: 0,
      shotMistakes: 0,
      retryCount: 0,
      pendingRewardLevel: null,
      paused: false,
      roundPenaltySeconds: 0,
      shotStartedAt: nowIso(),
      roundStartedAt: nowIso(),
    });
    setSettlement(null);
    setSheet(isEpisodeComplete ? 'recap' : null);
    appendEvent('shot_start', { fromShotId: level.shot, toShotId: isEpisodeComplete ? 'episode_complete' : routeLevels[nextLevel].shot, rewardWatched });
    setMessage(isEpisodeComplete ? 'XHC-S01-E01 已完成。' : `已解锁 ${routeLevels[nextLevel].shot}，准备下一镜。`);
  };

  const startReplay = (index: number) => {
    if (!progress.completed.includes(index) || !routeLevels[index]) return;
    const timestamp = nowIso();
    setReplayLevelIndex(index);
    setSettlement(null);
    setSheet(null);
    setRewardWatched(false);
    setRewardVideoError(false);
    setProgress((current) => ({
      ...current,
      currentLevel: index,
      currentRound: 0,
      found: [],
      sequence: [],
      directorExcluded: [],
      mistakes: 0,
      shotMistakes: 0,
      retryCount: 0,
      pendingRewardLevel: null,
      paused: false,
      roundPenaltySeconds: 0,
      shotStartedAt: timestamp,
      roundStartedAt: timestamp,
      hooksSeen: Array.from(new Set([...current.hooksSeen, index])),
    }));
    timerKeyRef.current = '';
    appendEvent('level_replay', { targetLevel: index, shot: routeLevels[index].shot });
    setMessage(`${routeLevels[index].shot} 已重开，原有章节成绩会保留到本次重玩完成。`);
  };

  const resetEpisode = () => {
    const fresh = createDefaultProgress(routeLevels);
    setProgress(fresh);
    setEvents([]);
    setSettlement(null);
    setSheet(null);
    setMessage('新现场已建立，从 SH001 开始。');
    timerKeyRef.current = '';
  };

  const downloadExport = (kind: 'json' | 'csv') => {
    const body = kind === 'json'
      ? JSON.stringify({ episodeId: 'XHC-S01-E01', progress, events }, null, 2)
      : [
        'id,name,at,episodeId,shotId,puzzleId,level,round,data',
        ...events.map((event) => [
          event.id,
          event.name,
          event.at,
          event.episodeId,
          event.shotId,
          event.puzzleId,
          event.level,
          event.round,
          JSON.stringify(event.data),
        ].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')),
      ].join('\n');
    const blob = new Blob([body], { type: kind === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mancha-xhc-s01-e01-events.${kind}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const shareEpisode = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const context = canvas.getContext('2d');
    if (!context) {
      setShareNotice('当前设备无法生成成绩卡。');
      return;
    }
    const background = context.createLinearGradient(0, 0, 900, 1200);
    background.addColorStop(0, '#202b29');
    background.addColorStop(1, '#0c1213');
    context.fillStyle = background;
    context.fillRect(0, 0, 900, 1200);
    context.fillStyle = '#f17b58';
    context.fillRect(54, 64, 11, 1072);
    context.fillStyle = '#d6df7e';
    context.font = '700 28px system-ui, sans-serif';
    context.fillText('漫剧质检报告', 104, 130);
    context.fillStyle = '#efeada';
    context.font = '800 62px system-ui, sans-serif';
    context.fillText('《最后一枚螺丝》', 104, 230);
    context.font = '800 92px system-ui, sans-serif';
    context.fillText(`${progress.completed.length} 镜 / 9 回合`, 104, 385);
    context.font = '600 32px system-ui, sans-serif';
    context.fillText(`误触 ${progress.mistakes} 次`, 104, 520);
    context.fillText(`提示 ${progress.hintsUsed.length} 次`, 104, 585);
    context.fillStyle = '#c9cbc3';
    context.font = '600 30px system-ui, sans-serif';
    context.fillText('我完成了这段故事的质检，你能更快吗？', 104, 880);
    context.fillStyle = '#7e8985';
    context.font = '500 21px system-ui, sans-serif';
    context.fillText('内部玩法测试成绩 · 卡片不含关卡答案', 104, 1030);
    const dataUrl = canvas.toDataURL('image/png');
    setShareCard({ dataUrl, filename: '漫茬-最后一枚螺丝-质检成绩.png' });
    setShareNotice('');
    setSheet('share-card');
    appendEvent('share_card_create', { templateId: 'episode-report-v1', result: 'success' });
  };

  const toggleRewardCaptions = () => {
    const next = !captionsOn;
    setCaptionsOn(next);
    const textTrack = rewardVideoRef.current?.textTracks[0];
    if (textTrack) textTrack.mode = next ? 'showing' : 'hidden';
  };

  const retryRewardVideo = () => {
    setRewardVideoError(false);
    setRewardVideoKey((current) => current + 1);
    appendEvent('reward_video_retry', { videoId: level?.rewardVideoId ?? '' });
  };

  const referenceSceneAsset = round?.mode === 'controlled_difference'
    ? difference?.referenceImage ?? difference?.image ?? level?.hookImage ?? 'sh001-first-v03.png'
    : level?.hookImage ?? 'sh001-first-v03.png';
  const inspectionSceneAsset = round?.mode === 'controlled_difference'
    ? difference?.image ?? difference?.referenceImage ?? level?.hookImage ?? 'sh001-first-v03.png'
    : level?.hookImage ?? 'sh001-first-v03.png';
  const observation: ObservationWindow | undefined = difference?.observation;
  const sharedSceneMediaStyle = useMemo<CSSProperties>(() => ({
    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
  }), [offset.x, offset.y, zoom]);

  const renderScenePanel = (interactive: boolean) => (
    <div
      className={`scene-panel ${interactive ? 'interactive' : 'reference'}`}
      data-interaction={interactive ? interactionState : 'reference'}
      data-testid={interactive ? 'panel-inspect' : 'panel-reference'}
      aria-label={interactive ? 'B 检查图，可点按异常或拖动查看；A 参考图会同步移动和缩放' : 'A 参考图，只用于对照，会与 B 检查图同步移动和缩放'}
      onContextMenu={(event) => event.preventDefault()}
      onSelect={(event) => event.preventDefault()}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerCancel={interactive ? (event) => {
        if (dragRef.current.pointerId === event.pointerId && event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        dragRef.current.active = false;
        setInteractionState('ready');
        setMessage('双图查看动作已取消，没有扣除时间。');
      } : undefined}
    >
      <div className="scene-media" style={sharedSceneMediaStyle}>
        <ResponsiveImage
          assetName={interactive ? inspectionSceneAsset : referenceSceneAsset}
          alt={difference?.imageAlt ?? level?.hookAlt ?? 'Mancha 现场观察画面'}
          className="scene-media-image"
          pictureClassName={`scene-media-picture ${observation?.renderMode === 'background-crop' ? `background-crop ${observation.backgroundPosition === '100% 0%' ? 'background-crop-right' : ''}` : ''}`}
          pictureStyle={observation?.renderMode === 'background-crop' ? cropPictureStyle(observation.backgroundPosition) : undefined}
          style={observation?.renderMode === 'background-crop'
            ? { width: '100%', height: 'auto', objectFit: 'initial' }
            : { objectPosition: observation?.objectPosition }}
          sizes="(max-width: 359px) 43vw, (max-width: 599px) 45vw, 420px"
          loading="eager"
          fetchPriority="high"
          metricKind="observation"
          draggable="false"
          onDragStart={(event) => event.preventDefault()}
        />
        <div className="scene-shade" />
        {interactive && difference?.differences.map((item: DifferenceDefinition) => (
          <span
            key={`overlay-${item.id}`}
            className={`difference-overlay ${item.visualClass} ${progress.found.includes(item.id) ? 'found' : ''}`}
            style={differenceOverlayStyle(item)}
            aria-hidden="true"
            data-testid={`difference-overlay-${item.id}`}
          />
        ))}
        {interactive && difference?.differences.map((item: DifferenceDefinition, index: number) => (
          <button
            key={item.id}
            type="button"
            className={`hotspot ${item.polygon ? 'polygon' : ''} ${progress.found.includes(item.id) ? 'found' : ''}`}
            style={differenceOverlayStyle(item)}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={(event) => { event.stopPropagation(); markDifference(item.id); }}
            aria-label={progress.found.includes(item.id) ? `${item.label}，已锁定` : `检查${item.label}`}
          >
            {progress.found.includes(item.id) && <b>{String(index + 1).padStart(2, '0')}</b>}
          </button>
        ))}
      </div>
    </div>
  );

  const renderControlledDifference = () => (
    <section className="observation" aria-label="双图同步观察画面" data-testid="panel-observation">
      <div className="observation-head">
        <span>{level?.source ?? 'REFERENCE'}</span>
        <strong>{progress.found.length} / {targetCount} LOCKED</strong>
      </div>
      <div className="comparison-grid">
        {renderScenePanel(false)}
        {renderScenePanel(true)}
      </div>
      <div className="inspection-guide" aria-label="双图同步找茬操作说明">
        <span className="guide-reference"><b>A</b> 同步查看</span>
        <span className="guide-inspect"><b>B</b> 点按异常</span>
        <span className="guide-drag">B 拖动 · A/B 同步移动 · {DRAG_THRESHOLD_PX}px 起算</span>
      </div>
      <div className={`inspection-note ${message.includes('扣除') || message.includes('错误') ? 'hint' : message.includes('通过') ? 'success' : ''}`} role="status" data-testid="status-inspection-message">
        <span>{difference?.interactionHint ?? DIFFERENCE_INTERACTION_HINT}<br />{message}</span>
        <small>A/B SYNC · X {String(Math.round(offset.x)).padStart(3, '0')} · Y {String(Math.round(offset.y)).padStart(3, '0')} · MAG {zoom.toFixed(1)}×</small>
      </div>
      <div className="scene-controls" aria-label="A/B 双图同步缩放控制">
        <button type="button" onClick={() => changeZoom(-0.2)} disabled={zoom <= 1} aria-label="同步缩小"><Minus size={17} /></button>
        <button type="button" onClick={() => changeZoom(0.2)} disabled={zoom >= 2.2} aria-label="同步放大"><Plus size={17} /></button>
      </div>
    </section>
  );

  const renderDirectorChoice = () => (
    <section className="puzzle-card director-card" aria-label="导演选择任务" data-testid="panel-director-choice">
      <div className="puzzle-card-head"><span>CONTINUITY CONTRACT · {level?.source}</span><strong>选择 1 / 3</strong></div>
      <div className="contract-list">
        {continuityContract.map((item, index) => <span key={item}><b>0{index + 1}</b>{item}</span>)}
      </div>
      <div className="candidate-grid">
        {directorCandidates.map((candidate) => {
          const excluded = progress.directorExcluded.includes(candidate.id);
          return (
            <button
              type="button"
              key={candidate.id}
              className={`candidate ${excluded ? 'excluded' : ''}`}
              onClick={() => chooseDirector(candidate.id)}
              disabled={excluded || progress.paused}
              data-testid={`button-candidate-${candidate.id}`}
            >
              <span className="candidate-image">
                <ResponsiveImage
                  assetName={candidate.image}
                  alt={candidate.label}
                  sizes="(max-width: 599px) 29vw, 140px"
                  loading="lazy"
                  fetchPriority="low"
                  metricKind="candidate"
                />
              </span>
              <span className="candidate-meta"><b>{candidate.id}</b><span>{candidate.label}</span></span>
              {excluded && <em>REJECTED</em>}
            </button>
          );
        })}
      </div>
      <div className="puzzle-note" role="status">{message}</div>
    </section>
  );

  const renderSequenceOrder = () => (
    <section className="puzzle-card sequence-card" aria-label="镜头排序任务" data-testid="panel-sequence-order">
      <div className="puzzle-card-head"><span>SHOT TIMELINE · {level?.source}</span><strong>{progress.sequence.length} / 4 PLACED</strong></div>
      <p className="puzzle-instruction">按事件真实发生顺序放入四格。可点击上方步骤移除，填满后再核对。</p>
      <div className="sequence-preview" aria-label="已放入的镜头顺序">
        {progress.sequence.length === 0 ? <span className="sequence-empty">从绿色氧气灯开始</span> : progress.sequence.map((id, index) => {
          const tile = sequencePuzzle.tiles.find((item) => item.id === id);
          return (
            <button type="button" key={id} onClick={() => removeSequenceTile(id)} disabled={progress.paused} aria-label={`移除第 ${index + 1} 步 ${tile?.phase ?? ''}`}>
              <b>0{index + 1}</b>{tile?.phase}<X size={11} />
            </button>
          );
        })}
      </div>
      <div className="sequence-grid">
        {sequencePuzzle.shuffledIds.map((id) => {
          const tile = sequencePuzzle.tiles.find((item) => item.id === id);
          const selected = progress.sequence.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={`sequence-tile ${selected ? 'selected' : ''}`}
              onClick={() => chooseSequenceTile(id)}
              disabled={selected || progress.paused}
              data-testid={`button-sequence-${id}`}
            >
               <span className="tile-image">
                 <ResponsiveImage
                   assetName={level?.sequenceImage ?? 'sh005-action-v03.png'}
                   alt=""
                   aria-hidden="true"
                   pictureClassName="tile-image-picture"
                   pictureStyle={cropPictureStyle(tile?.position)}
                   className="tile-image-image"
                   sizes="(max-width: 599px) 30vw, 160px"
                   loading="lazy"
                   fetchPriority="low"
                   metricKind="sequence-thumbnail"
                 />
               </span>
              <span className="tile-copy"><b>{tile?.time}</b><strong>{tile?.phase}</strong><small>{tile?.label}</small></span>
              {selected && <i><Check size={13} /></i>}
            </button>
          );
        })}
      </div>
      <div className="puzzle-note" role="status">{message}</div>
       <button className="verify-sequence-button" type="button" onClick={verifySequence} disabled={progress.sequence.length !== sequencePuzzle.orderedIds.length || progress.paused}>
         {progress.sequence.length === sequencePuzzle.orderedIds.length ? '核对镜头顺序' : `还差 ${sequencePuzzle.orderedIds.length - progress.sequence.length} 张`}
      </button>
    </section>
  );

  const renderCurrentPuzzle = () => {
    if (!level || !round) return null;
    if (round.mode === 'controlled_difference') return renderControlledDifference();
    if (round.mode === 'director_choice') return renderDirectorChoice();
    return renderSequenceOrder();
  };

  const renderCompletion = () => (
    <main className="app-shell completion-shell" data-testid="screen-completion">
      <header className="topbar">
        <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">EPISODE 01 · FIELD SESSION</div></div></div>
        <div className="top-actions"><span className="offline"><i />离线可玩</span>{user?.isAdmin && <a className="admin-review-link" href={`${routeBase}/internal-candidates`}>审核台</a>}</div>
      </header>
      <section className="completion-card">
        <span className="completion-kicker">XHC-S01-E01 · ARCHIVE COMPLETE</span>
        <h1>整集现场，<br />已归档。</h1>
        <p>{isInternalCandidatePreview ? 'SH002 / SH004 与 E01 新版本候选试玩记录已写入本机。它们不会进入公开玩家路线，也不会覆盖主线成绩。' : '三镜九回合的判断已写入本机事件日志。你保留了林见星下一步行动的完整时间线。'}</p>
        <div className="completion-stats"><strong>{progress.completed.length} / {routeLevels.length}</strong><span>SHOTS LOCKED</span><strong>{progress.shotResults.length}</strong><span>SETTLEMENTS</span></div>
        <section className="fairness-feedback" aria-label="公平性反馈">
          <strong>这些关卡是否公平、可判断？</strong>
          {progress.fairnessFeedback ? (
            <p>已匿名记录：{progress.fairnessFeedback === 'fair' ? '可以判断' : '有无解或不公平之处'}。</p>
          ) : (
            <div>
              <button type="button" onClick={() => { updateProgress({ fairnessFeedback: 'fair' }); appendEvent('fairness_feedback', { result: 'fair', anonymous: true }); }}>可以判断</button>
              <button type="button" onClick={() => { updateProgress({ fairnessFeedback: 'unfair' }); appendEvent('fairness_feedback', { result: 'unfair', anonymous: true }); }}>有无解或不公平之处</button>
            </div>
          )}
        </section>
        <button className="sheet-button" type="button" onClick={() => setSheet('recap')}><FolderOpen size={15} /> 打开章节回顾</button>
        <button className="sheet-button secondary" type="button" onClick={resetEpisode}><RotateCcw size={15} /> 重玩整集</button>
      </section>
      {sheet && <div className={`backdrop ${sheet === 'timeout' ? 'backdrop-timeout' : ''}`} data-testid={`dialog-backdrop-${sheet}`}>{renderSheet(sheet)}</div>}
    </main>
  );

  const renderSheet = (currentSheet: Exclude<Sheet, null>) => {
    if (currentSheet === 'brief') {
      return (
        <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="brief-title" data-testid="dialog-brief">
          <SheetHead eyebrow="MISSION BRIEF" title="先完成这一镜" onClose={() => setSheet(null)} />
          <p className="sheet-copy">{level?.brief}</p>
          {level?.candidateAssetNote && <p className="candidate-note">{level.candidateAssetNote}</p>}
          <div className="brief-row"><b>当前回合</b><span>R{String(roundIndex + 1).padStart(2, '0')} · {modeLabel(round?.mode ?? 'controlled_difference')}</span></div>
          <div className="brief-row"><b>目标</b><span>{difference?.instruction ?? modeDescription(round?.mode ?? 'controlled_difference')}</span></div>
          <div className="brief-row"><b>顺序</b><span>完成当前回合后，下一镜会从任务图自动开放。</span></div>
          <button className="sheet-button" type="button" onClick={() => setSheet(null)}>回到现场</button>
        </section>
      );
    }
    if (currentSheet === 'shots') {
      return (
        <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="shots-title" data-testid="dialog-shots">
          <SheetHead eyebrow="EPISODE MAP" title="镜头任务图" onClose={() => setSheet(null)} />
          <p className="sheet-copy">{isInternalCandidatePreview ? '这里展示 SH002 / SH004 与 E01 新版本的内部候选合同。审核标记为“通过”后，会按对应场次进入正式主线，而不是追加到章节末尾。' : '每个镜头都是林见星的一次生存判断。完成当前镜头后，后续协议自动开放。'}</p>
          <div className="shot-list">
            {routeLevels.map((shot, index) => {
              const done = progress.completed.includes(index);
              const current = index === levelIndex && !finished;
              return (
                  <button type="button" className={`shot ${done ? 'done' : ''} ${current ? 'current' : ''}`} key={shot.shot} onClick={() => done ? startReplay(index) : setMessage(current ? '当前镜头已定位。' : `${shot.shot} 尚未开放。`)}>
                  <b>{shot.shot}</b><span><strong>{shot.title}</strong><em>{shot.type} · {shot.rounds.length} 回合{shot.visibility === 'internal_candidate' ? ' · 内部候选' : ''}</em></span><i>{done ? 'DONE' : current ? 'NOW' : 'LOCKED'}</i>
                </button>
              );
            })}
          </div>
          <button className="sheet-button" type="button" onClick={() => setSheet(null)}>返回当前任务</button>
        </section>
      );
    }
    if (currentSheet === 'preferences') {
      return (
        <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="preferences-title" data-testid="dialog-preferences">
          <SheetHead eyebrow="PLAYER CHANNEL" title="账号与偏好" onClose={() => setSheet(null)} />
          <div className="preference"><span>奖励视频声音</span><button className={`switch ${!muted ? 'on' : ''}`} type="button" onClick={() => setMuted((current) => !current)}>{muted ? <><VolumeX size={14} /> 已静音</> : <><Volume2 size={14} /> 播放声音</>}</button></div>
          <div className="preference"><span>字幕</span><button className={`switch ${captionsOn ? 'on' : ''}`} type="button" onClick={() => setCaptionsOn((current) => !current)}>{captionsOn ? '开启' : '关闭'}</button></div>
          <div className="preference"><span>本机旧数据</span><span className="preference-value">{localStorage.getItem(migrationBackupKey) ? '已保留备份' : '无迁移记录'}</span></div>
           <div className="account-row"><span><b>当前账号</b><small>{user?.email ?? '已登录用户'}{user?.isAdmin ? ' · 管理员' : ''}</small></span><button type="button" onClick={() => void signOut().then(() => { window.location.assign(routeBase || '/'); })}>退出登录</button></div>
           {user?.isAdmin && !isInternalCandidatePreview && <a className="sheet-button admin-review-button" href={`${routeBase}/internal-candidates`}>打开候选审核工作台 <ArrowRight size={14} /></a>}
          <button className="sheet-button secondary" type="button" onClick={() => setSheet(null)}>完成</button>
        </section>
      );
    }
    if (currentSheet === 'timeout') {
      const timeoutTitle = round?.mode === 'controlled_difference' && remaining <= 0 ? '时间到。' : '本回合未通过。';
      return (
        <section className="sheet timeout timeout-sheet" role="dialog" aria-modal="true" aria-labelledby="timeout-title" data-testid="dialog-timeout">
          <div className="timeout-handle" aria-hidden="true" />
          <header className="sheet-head timeout-head">
            <div>
              <p className="timeout-kicker"><i /> FIELD SESSION / CHECK FAILED</p>
              <h2 id="timeout-title">{timeoutTitle}</h2>
            </div>
            <button className="close-button timeout-close" type="button" onClick={restartRound} aria-label="重新开始当前回合"><X size={18} /></button>
          </header>
          <p className="sheet-copy timeout-copy">这一回合没有完成校验。已保留你刚才的判断，可以只重试当前回合。</p>
          <div className="timeout-progress">
            <span><strong>{level?.shot} · R{String(roundIndex + 1).padStart(2, '0')}</strong><em>当前镜头</em></span>
            <b>{progress.found.length}<span>/{targetCount}</span></b>
          </div>
          <div className="timeout-actions">
            <button className="sheet-button" type="button" onClick={restartRound}><RotateCcw size={14} /> 重新开始当前回合</button>
            <button className="sheet-button secondary" type="button" onClick={() => setSheet(null)}>返回现场继续查看</button>
          </div>
          <p className="timeout-footnote">进度已保存 · 不会影响其他镜头</p>
        </section>
      );
    }
    if (currentSheet === 'success') {
      const isShot = settlement?.kind === 'shot';
      return (
        <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="success-title" data-testid="dialog-success">
          <SheetHead eyebrow={isShot ? 'QUALITY CHECK / SHOT PASSED' : 'QUALITY CHECK / ROUND PASSED'} title={isShot ? `${level?.shot}，已锁定。` : '本回合，已通过。'} onClose={isShot ? continueSettlement : () => { setSheet(null); updateProgress({ paused: false }); }} />
          <div className="success-badge"><span>{level?.title}<br />{isShot ? '三回合镜头判断完成' : `下一回合：R${String((settlement?.completedRound ?? 0) + 2).padStart(2, '0')}`}</span><strong>{isShot ? settlement?.result?.rating : 'OK'}</strong></div>
          {isShot && settlement?.result && <div className="stat-list"><div className="stat"><strong>{settlement.result.accuracy}%</strong><span>准确率</span></div><div className="stat"><strong>{settlement.result.mistakes}</strong><span>误触</span></div><div className="stat"><strong>{settlement.result.hints ? '—' : '+3'}</strong><span>提示奖励</span></div></div>}
          <button className="sheet-button" type="button" onClick={continueSettlement}>{isShot ? <><Play size={14} /> 查看镜头奖励</> : <><ArrowRight size={14} /> 继续下一回合</>}</button>
          <button className="sheet-button secondary" type="button" onClick={() => setSheet(null)}>稍后查看</button>
        </section>
      );
    }
    if (currentSheet === 'reward') {
      return (
        <section className="sheet reward-sheet" role="dialog" aria-modal="true" aria-labelledby="reward-title" data-testid="dialog-reward">
          <SheetHead eyebrow={`SHOT SETTLEMENT · ${level?.shot}`} title={level?.rewardTitle ?? '镜头奖励'} onClose={continueReward} />
          <p className="sheet-copy">{level?.rewardCopy}</p>
          <div className="reward-controls">
            <button type="button" onClick={toggleRewardCaptions}>{captionsOn ? '关闭字幕' : '打开字幕'}</button>
            <button type="button" onClick={() => setMuted((current) => !current)}>{muted ? <><VolumeX size={13} /> 打开声音</> : <><Volume2 size={13} /> 静音</>}</button>
          </div>
          <div className="reward-video-frame">
           <video
            key={rewardVideoKey}
            ref={rewardVideoRef}
            className="reward-video"
            controls
            autoPlay
             preload="metadata"
            playsInline
            muted={muted}
            onLoadStart={() => appendEvent('reward_video_start', { videoId: level?.rewardVideoId ?? '' })}
            onPlay={() => appendEvent('reward_video_play', { videoId: level?.rewardVideoId ?? '' })}
            onLoadedMetadata={(event) => {
              const textTrack = event.currentTarget.textTracks[0];
              if (textTrack) textTrack.mode = captionsOn ? 'showing' : 'hidden';
            }}
            onEnded={() => { setRewardWatched(true); appendEvent('reward_video_complete', { videoId: level?.rewardVideoId ?? '', completed: true }); }}
            onError={() => { setRewardVideoError(true); appendEvent('reward_video_error', { videoId: level?.rewardVideoId ?? '' }); }}
          >
            <source src={assetUrl(level?.reward ?? '')} type={level?.rewardMime ?? 'video/mp4'} />
            {level?.captions && <track kind="subtitles" src={assetUrl(level.captions)} srcLang="zh-CN" label="中文" default={captionsOn} />}
          </video>
          {rewardVideoError && <div className="reward-video-error" role="alert"><strong>片段暂时没有加载成功</strong><span>通关状态已经保留，可以重新加载视频或直接继续。</span><button type="button" onClick={retryRewardVideo}>重新加载片段</button></div>}
          </div>
          <div className="reward-meta"><span>{level?.rewardVideoId}</span><strong>{rewardWatched ? 'WATCHED' : 'OPTIONAL'}</strong></div>
          <button className="sheet-button" type="button" onClick={continueReward}>{levelIndex === routeLevels.length - 1 ? '进入章节回顾' : `解锁 ${routeLevels[levelIndex + 1].shot}`} <ArrowRight size={14} /></button>
        </section>
      );
    }
    if (currentSheet === 'provenance') {
      return (
        <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="provenance-title" data-testid="dialog-provenance">
          <SheetHead eyebrow="SOURCE & BOUNDARY" title="素材溯源" onClose={() => setSheet(null)} />
          <p className="sheet-copy">{isInternalCandidatePreview ? '候选素材按镜头分批导入；E01 新版本已进入本机试玩，但仍需盲测审核后才能进入公开主线。差异点与排序合同当前仅用于可玩性验证。' : '本章节使用已登记的内部候选素材。游戏中的差异点由展示层受控派生，仅用于可玩性验证。'}</p>
          <div className="provenance-list">
            {routeLevels.map((shot) => <div className="provenance-row" key={shot.shot}><b>{shot.shot}</b><span><strong>{shot.source}</strong><small>{shot.rewardVideoId} · {shot.visibility === 'internal_candidate' ? '候选视觉代理 / 不代表正式画面' : '内部候选片段'}</small></span></div>)}
          </div>
          {level?.candidateAssetNote && <p className="candidate-note">{level.candidateAssetNote}</p>}
          <p className="boundary-copy">成绩、奖励和评级不代表漫剧生产审核或正式优选结论；事件导出只包含本账号的本机/云端任务记录。</p>
          <button className="sheet-button" type="button" onClick={() => setSheet(null)}>返回章节回顾</button>
        </section>
      );
    }
    if (currentSheet === 'candidate-audit') {
      const generatedDraftCount = INTERNAL_CANDIDATE_LEVELS.filter((shot) => shot.shot.startsWith('OUT-')).length;
      const approvedCount = INTERNAL_CANDIDATE_LEVELS.filter((shot) => candidateReviews[shot.shot] === 'approved').length;
      const rejectedCount = INTERNAL_CANDIDATE_LEVELS.filter((shot) => candidateReviews[shot.shot] === 'rejected').length;
      return (
        <section className="sheet candidate-audit-sheet" role="dialog" aria-modal="true" aria-labelledby="candidate-audit-title" data-testid="dialog-candidate-audit">
          <SheetHead eyebrow="CANDIDATE REVIEW WORKBENCH" title="候选素材审核工作台" onClose={() => setSheet(null)} />
          <p className="sheet-copy">这里是内部审核。逐个确认 A/B 构图、差异热点和奖励视频；标记“通过”后，候选会按场次进入正式主线。</p>
          <div className="audit-summary">
            <div><strong>{INTERNAL_CANDIDATE_LEVELS.length}</strong><span>候选镜头</span></div>
            <div><strong>{generatedDraftCount}</strong><span>废片自动草稿</span></div>
            <div><strong>{approvedCount}</strong><span>已通过</span></div>
            <div><strong>{rejectedCount}</strong><span>需退回</span></div>
          </div>
          {generatedDraftCount === 0 && <div className="audit-empty" role="status">当前还没有从废片目录生成的新草稿。把素材放进 <code>outtakes/场次名/</code> 后重新构建，候选会出现在这里。</div>}
          <div className="candidate-audit-list">
            {INTERNAL_CANDIDATE_LEVELS.map((shot) => {
              const status = candidateReviews[shot.shot] ?? 'pending';
              return (
                <article className={`candidate-audit-card status-${status}`} key={shot.shot}>
                  <div className="candidate-audit-head">
                    <div><b>{shot.shot}</b><strong>{shot.title}</strong><small>{shot.source}</small></div>
                    <span>{status === 'approved' ? '已通过' : status === 'rejected' ? '需退回' : '待审核'}</span>
                  </div>
                  {shot.rounds.map((candidateRound, candidateRoundIndex) => {
                    const candidateDifference = currentDifference(candidateRound);
                    return (
                      <div className="candidate-audit-round" key={candidateRound.puzzleId}>
                        <div className="candidate-audit-round-title"><b>R{String(candidateRoundIndex + 1).padStart(2, '0')}</b><span>{candidateRound.mode === 'controlled_difference' ? '受控找茬' : modeLabel(candidateRound.mode)} · {candidateRound.puzzleId}</span></div>
                        {candidateDifference?.referenceImage && candidateDifference.image ? (
                          <div className="candidate-audit-images">
                            <figure><figcaption>A · 原图</figcaption><ResponsiveImage assetName={candidateDifference.referenceImage} alt={`${shot.title} A 原图`} sizes="145px" /></figure>
                            <figure><figcaption>B · 自动差异草稿</figcaption><ResponsiveImage assetName={candidateDifference.image} alt={`${shot.title} B 自动差异图`} sizes="145px" /></figure>
                          </div>
                        ) : (
                          <p className="candidate-audit-note">这一回合不是自动找茬局，请按镜头合同审核候选内容。</p>
                        )}
                        {candidateDifference && <div className="candidate-hotspots"><b>热点</b>{candidateDifference.differences.map((item) => <span key={item.id}>{item.x}% / {item.y}% · {item.label}</span>)}</div>}
                      </div>
                    );
                  })}
                  <div className="candidate-audit-actions" role="group" aria-label={`${shot.shot} 审核结果`}>
                    <button type="button" className={status === 'pending' ? 'active' : ''} onClick={() => updateCandidateReview(shot.shot, 'pending')}>待审核</button>
                    <button type="button" className={status === 'approved' ? 'active approve' : ''} onClick={() => updateCandidateReview(shot.shot, 'approved')}>通过</button>
                    <button type="button" className={status === 'rejected' ? 'active reject' : ''} onClick={() => updateCandidateReview(shot.shot, 'rejected')}>退回</button>
                  </div>
                </article>
              );
            })}
          </div>
           <p className="boundary-copy">审核状态保存在服务端；只有管理员标记为“通过”的候选会进入所有玩家的正式版，并按场次排序。</p>
          <button className="sheet-button" type="button" onClick={() => setSheet(null)}>返回候选试玩</button>
        </section>
      );
    }
    if (currentSheet === 'share-card') {
      return (
        <section className="sheet share-card-sheet" role="dialog" aria-modal="true" aria-labelledby="share-card-title" data-testid="dialog-share-card">
          <SheetHead eyebrow="SCORE SHARE CARD" title="不含关卡答案" onClose={() => setSheet('recap')} />
          {shareCard ? <img className="share-card-image" src={shareCard.dataUrl} alt="《最后一枚螺丝》质检成绩卡预览" /> : <p className="sheet-copy">成绩卡尚未生成。</p>}
          {shareCard && <a className="sheet-button share-download" href={shareCard.dataUrl} download={shareCard.filename}>保存 PNG 成绩卡</a>}
          <p className="boundary-copy">分享是自愿行为，不提供复活或过关奖励。</p>
        </section>
      );
    }
    return (
      <section className="sheet recap-sheet" role="dialog" aria-modal="true" aria-labelledby="recap-title" data-testid="dialog-recap">
        <SheetHead eyebrow="EPISODE ARCHIVE" title="章节回顾" onClose={() => setSheet(null)} />
        <p className="sheet-copy">XHC-S01-E01 的所有主线内容、奖励结果和事件记录都已迁移到本机现场。</p>
        <div className="recap-list">{routeLevels.map((shot, index) => {
          const result = progress.shotResults.find((item) => item.shotId === shot.shot);
          return <button type="button" className="recap-row" key={shot.shot} onClick={() => result && startReplay(index)} disabled={!result}><b>{shot.shot}</b><span><strong>{shot.title}</strong><em>{result?.rating ?? '—'} · {shot.rounds.length} 回合 · {result ? '点击重玩' : '未完成'}</em></span><i>{result ? <RotateCcw size={14} /> : <Check size={14} />}</i></button>;
        })}</div>
        <div className="export-actions"><button type="button" onClick={() => downloadExport('json')}><Download size={14} /> JSON</button><button type="button" onClick={() => downloadExport('csv')}><Download size={14} /> CSV</button><button type="button" onClick={shareEpisode}><Share2 size={14} /> 分享</button></div>
        {shareNotice && <p className="share-notice" role="status">{shareNotice}</p>}
        <button className="sheet-button secondary" type="button" onClick={() => setSheet('provenance')}><FileText size={14} /> 查看素材溯源</button>
        <button className="sheet-button" type="button" onClick={() => setSheet(null)}>完成回顾</button>
      </section>
    );
  };

  if (finished) return renderCompletion();
  if (!level || !round) return null;

  return (
    <main className="app-shell" data-testid="screen-mission-tactile">
      <header className="topbar">
        <div className="brand" data-testid="text-brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">EPISODE 01 · FIELD SESSION</div></div></div>
          <div className="top-actions"><span className="offline"><i />{isInternalCandidatePreview ? '内部候选 · 不同步' : cloudSync === 'ready' ? '云端已同步' : cloudSync === 'error' ? '同步需重试' : '同步中'}</span>{user?.isAdmin && !isInternalCandidatePreview && <a className="admin-review-link" href={`${routeBase}/internal-candidates`}>审核台</a>}<button className="icon-button" type="button" onClick={() => setSheet('preferences')} aria-label="打开账号与偏好设置"><Settings2 size={17} /></button></div>
      </header>
      {isInternalCandidatePreview && <div className="candidate-banner" role="status"><span><b>INTERNAL CANDIDATE LAB</b><small>SH002 / SH004 / E01 新版本 · 本机独立进度 · 通过审核后按场次进入正式版</small></span><div className="candidate-banner-actions"><button type="button" className="candidate-entry" onClick={() => setSheet('candidate-audit')}>打开审核工作台</button><a href={routeBase || '/'}>退出</a></div></div>}

      <button className="brief-toggle" type="button" onClick={() => setBriefOpen((current) => !current)} aria-expanded={briefOpen}>
        <span><small>MISSION {String(levelIndex + 1).padStart(2, '0')} / {routeLevels.length}</small><strong>{level.shot} · {level.title}</strong></span><em>{briefOpen ? '−' : '+'}</em>
      </button>
      {briefOpen && <div className="brief-inline"><div className="brief-row"><b>当前</b><span>R{String(roundIndex + 1).padStart(2, '0')} · {modeLabel(round.mode)}</span></div><div className="brief-row"><b>目标</b><span>{round.mode === 'controlled_difference' ? `${targetCount} 处异常；${difference?.instruction}` : modeDescription(round.mode)}</span></div></div>}

      <section className="timer-card" aria-labelledby="mission-title">
        <div className="timer-copy">
          <p className="eyebrow">{level.eyebrow} · R{String(roundIndex + 1).padStart(2, '0')}</p>
          <h1 id="mission-title">{level.title}</h1>
          <p>{round.mode === 'controlled_difference' ? difference?.instruction : modeDescription(round.mode)}</p>
          <div className={`timer-bar ${timerTone}`} aria-hidden="true"><span style={{ width: `${progressPercent}%` }} /></div>
        </div>
        <div className={`dial ${timerTone} ${round.mode !== 'controlled_difference' ? 'manual' : ''}`} data-testid="status-timer" aria-label={round.mode === 'controlled_difference' ? `剩余时间 ${remaining} 秒` : '手动校验'}>
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="dial-track" cx="60" cy="60" r="50" /><circle className="dial-progress" cx="60" cy="60" r="50" strokeDasharray={2 * Math.PI * 50} strokeDashoffset={2 * Math.PI * 50 * (1 - progressPercent / 100)} /></svg>
          <div className="dial-inner"><span>{round.mode === 'controlled_difference' ? 'TIME LEFT' : 'MANUAL CHECK'}</span><strong>{round.mode === 'controlled_difference' ? formatTime(remaining) : '--:--'}</strong></div>
          {round.mode === 'controlled_difference' && <button className="dial-action" type="button" onClick={togglePause} aria-label={progress.paused ? '继续计时' : '暂停计时'}>{progress.paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}</button>}
        </div>
      </section>

      <section className="progress-card" aria-label="任务进度" data-testid="panel-shot-progress">
        <div className="progress-top"><b>{progress.completed.length} / {routeLevels.length} SHOTS LOCKED</b><span>{level.shot} · R{String(roundIndex + 1).padStart(2, '0')}</span></div>
        <div className="progress-track" style={{ gridTemplateColumns: `repeat(${routeLevels.length}, minmax(0, 1fr))` }}>{routeLevels.map((shot, index) => {
          const done = progress.completed.includes(index);
          const current = index === levelIndex;
          return <button type="button" key={shot.shot} className={`${current ? 'current' : ''} ${done ? 'done' : ''}`} onClick={() => setMessage(done ? `${shot.shot} 已完成。` : current ? '当前镜头已定位。' : `${shot.shot} 尚未开放。`)}><i /><span>{shot.shot} · {done ? 'DONE' : current ? 'CURRENT' : 'LOCKED'}</span></button>;
        })}</div>
      </section>

      <div className="round-meta"><span>PUZZLE {round.puzzleId}</span><strong>{modeLabel(round.mode)} · 难度 {round.difficulty}</strong></div>
      {renderCurrentPuzzle()}

      <div className="console" aria-label="拇指控制台">
        <button className="console-button" type="button" onClick={() => setSheet('brief')}><b><FileText size={15} /></b><span>任务简报</span></button>
        <button className="console-button primary" type="button" onClick={togglePause} disabled={round.mode !== 'controlled_difference'}><b>{progress.paused ? '继续扫描' : '暂停扫描'}</b><span>{round.mode === 'controlled_difference' ? 'HOLD TIMER' : 'MANUAL MODE'}</span></button>
        <button className="console-button" type="button" onClick={useHint} disabled={hintUsed || progress.paused}><b>{hintUsed ? 'USED' : `−${HINT_PENALTY_SECONDS}s`}</b><span>{hintUsed ? '提示已用' : '要个提示'}</span></button>
      </div>

      <section className="subsystems">
        <div className="subsystems-head"><span>ACTIVE SUBSYSTEMS · {level.shot}</span><button type="button" onClick={() => setSheet('shots')}>查看任务图 →</button></div>
        <div className="mode-list"><div className={`mode ${round.mode === 'controlled_difference' ? 'active' : ''}`}><strong>受控找茬</strong><span>双图对照，锁定真实异常。</span></div><div className={`mode ${round.mode === 'director_choice' ? 'active' : ''}`}><strong>导演选择</strong><span>遵守连续性合同。</span></div><div className={`mode ${round.mode === 'sequence_order' ? 'active' : ''}`}><strong>镜头排序</strong><span>恢复事件时间线。</span></div></div>
      </section>

      {hookOpen && <div className="hook-overlay" role="dialog" aria-modal="true" aria-labelledby="hook-title"><div className="hook-card"><span className="hook-kicker">SHOT {level.shot} · STORY HOOK</span><ResponsiveImage assetName={level.hookImage} alt={level.hookAlt} pictureClassName="hook-image-picture" sizes="(max-width: 599px) calc(100vw - 32px), 390px" loading="eager" fetchPriority="high" metricKind="story-hook" /><div className="hook-copy"><p>{level.hookCopy}</p><h2 id="hook-title">{level.title}</h2><button className="sheet-button" type="button" disabled={!hookReady} onClick={beginHook}>{hookReady ? '开始任务' : '建立现场 · 01'}</button></div></div></div>}

      {sheet && !hookOpen && <div className={`backdrop ${sheet === 'timeout' ? 'backdrop-timeout' : ''}`} data-testid={`dialog-backdrop-${sheet}`} onClick={(event) => { if (event.target === event.currentTarget && sheet !== 'reward' && sheet !== 'success') setSheet(null); }}>{renderSheet(sheet)}</div>}
    </main>
  );
}

function SheetHead({ eyebrow, title, onClose }: { eyebrow: string; title: string; onClose: () => void }) {
  return <div className="sheet-head"><div><p>{eyebrow}</p><h2>{title}</h2></div><button className="close-button" type="button" onClick={onClose} aria-label="关闭"><X size={18} /></button></div>;
}

function PublicLanding() {
  return (
    <main className="app-shell landing-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">EPISODE 01 · FIELD SESSION</div></div></div>
        <span className="offline"><i />MISSION ONLINE</span>
      </header>
      <section className="landing-card">
        <span className="landing-kicker">XHC-S01-E01 · TACTILE MISSION</span>
        <h1>每一个异常，<br />都藏在现场。</h1>
        <p>用一根拇指扫描画面、遵守连续性合同、恢复失真的时间线。登录后，你的任务进度和事件记录会安全保存到云端。</p>
        <div className="landing-actions">
          <a className="sheet-button" href={`${routeBase}/sign-up`}>注册并开始任务 <ArrowRight size={14} /></a>
          <a className="sheet-button secondary" href={`${routeBase}/sign-in`}>已有账号，登录</a>
        </div>
        <div className="landing-notes"><span><b>01</b> 邮箱作为账号标识</span><span><b>02</b> 进度按账号隔离</span><span><b>03</b> 本机旧数据不会静默丢失</span></div>
        <a className="candidate-entry" href={`${routeBase}/internal-candidates`}>内部候选试玩入口 <ArrowRight size={12} /></a>
      </section>
    </main>
  );
}

function AuthLoading() {
  return (
    <main className="app-shell auth-loading">
      <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">CONNECTING FIELD SESSION</div></div></div>
      <p>正在连接现场账号…</p>
    </main>
  );
}

function SignOutPage() {
  const { signOut } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void signOut().then(() => {
      if (active) window.location.assign(routeBase || '/');
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);

  return (
    <main className="app-shell auth-loading" data-testid="screen-sign-out">
      <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">ENDING FIELD SESSION</div></div></div>
      <p>{failed ? '退出登录失败，请返回后重试。' : '正在退出现场账号…'}</p>
    </main>
  );
}

function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignIn = mode === 'sign-in';
  const { signIn, signUp } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    const message = isSignIn
      ? await signIn(email, password)
      : await signUp(email, password);
    if (message) {
      setError(message);
      setPending(false);
      return;
    }
    const requested = new URLSearchParams(window.location.search).get('redirect_url');
    const destination = requested?.startsWith(routeBase || '/')
      ? requested
      : routeBase || '/';
    navigate(destination);
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div><div className="brand-name">MANCHA</div><div className="brand-meta">EPISODE 01 · FIELD SESSION</div></div>
        </div>
        <div className="auth-copy">
          <span className="landing-kicker">{isSignIn ? 'RETURN TO FIELD' : 'CREATE FIELD ACCOUNT'}</span>
          <h1>{isSignIn ? '欢迎回来。' : '建立现场账号。'}</h1>
          <p>{isSignIn ? '登录后继续你的任务和云端进度。' : '用邮箱和密码保存任务进度。不需要 VPN 或第三方账号。'}</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label>邮箱<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
          <label>密码<input type="password" autoComplete={isSignIn ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="至少 8 位" minLength={8} maxLength={128} required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="sheet-button" type="submit" disabled={pending}>{pending ? '正在连接现场…' : isSignIn ? '登录并继续' : '注册并开始任务'}</button>
        </form>
        <p className="auth-switch">{isSignIn ? '还没有账号？' : '已经有账号？'} <a href={`${routeBase}/${isSignIn ? 'sign-up' : 'sign-in'}`}>{isSignIn ? '注册' : '登录'}</a></p>
        <a className="auth-back" href={routeBase || '/'}>返回公开入口</a>
      </section>
    </main>
  );
}

function InternalCandidateRoute() {
  const { loading, user } = useAuth();
  if (loading) return <AuthLoading />;
  if (user?.isAdmin) return <MissionTactile />;
  if (user) {
    return (
      <main className="app-shell auth-loading candidate-gate" data-testid="screen-candidate-forbidden">
        <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">INTERNAL CANDIDATE LAB</div></div></div>
        <h1>这里是管理员工作区。</h1>
        <p>当前账号可以游玩正式主线，但没有候选素材审核权限。</p>
        <a className="sheet-button" href={routeBase || '/'}>返回正式主线</a>
      </main>
    );
  }
  return (
    <main className="app-shell auth-loading candidate-gate" data-testid="screen-candidate-gate">
      <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">MANCHA</div><div className="brand-meta">INTERNAL CANDIDATE LAB</div></div></div>
      <h1>候选关卡试玩台</h1>
      <p>SH002、SH004 与 E01 新版本候选镜头只用于内部合同和公平性验证。请登录后开始；试玩记录不会写入公开主线，也不会覆盖主线成绩。</p>
      <a className="sheet-button" href={`${routeBase}/sign-in?redirect_url=${encodeURIComponent(`${routeBase}/internal-candidates`)}`}>登录后进入候选试玩</a>
      <a className="sheet-button secondary" href={routeBase || '/'}>返回公开入口</a>
    </main>
  );
}

function HomeRoute() {
  const { loading, user } = useAuth();
  if (loading) return <AuthLoading />;
  return user ? <MissionTactile /> : <PublicLanding />;
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/sign-in" component={() => <AuthPage mode="sign-in" />} />
      <Route path="/sign-up" component={() => <AuthPage mode="sign-up" />} />
      <Route path="/sign-out" component={SignOutPage} />
      <Route path="/internal-candidates" component={InternalCandidateRoute} />
      <Route path="/" component={HomeRoute} />
      <Route><Redirect to="/" /></Route>
    </Switch>
  );
}

export default function App() {
  return <AuthProvider><Router base={routeBase}><AppRouter /></Router></AuthProvider>;
}