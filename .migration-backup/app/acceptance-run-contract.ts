export const ACCEPTANCE_LEDGER_SCHEMA_VERSION = "mancha-acceptance-run-ledger-v1";
export const ACCEPTANCE_ATTESTATION_VERSION = "human-manual-acceptance-v1";
export const ACCEPTANCE_LEDGER_MAXIMUM = 200;
export const MOBILE_FULL_FLOW_TARGET = "XHC-S01-E01-MVP-3SHOT-TIMER-v1";
export const REWARD_VIDEO_TARGETS = [
  "XHC-S01-E01-SH001-CANDIDATE",
  "XHC-S01-E01-SH003-CANDIDATE",
  "XHC-S01-E01-SH005-CANDIDATE",
] as const;
export const OFFLINE_WEAK_NETWORK_TARGET = "XHC-S01-E01";

export const ACCEPTANCE_RUN_CHECKLISTS = {
  mobile_full_flow: [
    "correctFeedbackUnderstood",
    "errorFeedbackUnderstood",
    "repeatFeedbackUnderstood",
    "completionFeedbackUnderstood",
    "bothImagesHitSameDifference",
    "zoomPanMappingAccurate",
    "countdownStartsAtThirty",
    "wrongTapDeductsThreeSeconds",
    "timeoutOpensFailure",
    "retryAndResumePreserved",
  ],
  reward_video_av: [
    "replayWorks",
    "mutePreferencePersists",
    "captionsToggleWorks",
    "loadFailureCanRetry",
    "completionSurvivesFailure",
    "videoBoundaryClean",
    "audioBoundaryClean",
  ],
  offline_weak_network: [
    "imagePackPlayableOffline",
    "currentRoundRemainsPlayable",
    "videoFailureIsRecoverable",
    "completionSurvivesFailure",
    "videoRetryWorksAfterRecovery",
  ],
} as const;

export type AcceptanceRunType = keyof typeof ACCEPTANCE_RUN_CHECKLISTS;
export type AcceptanceRunOutcome = "passed" | "failed";

export const ACCEPTANCE_RUN_LABELS: Record<AcceptanceRunType, string> = {
  mobile_full_flow: "360–430 px 窄屏全流程",
  reward_video_av: "奖励视频音画与控制",
  offline_weak_network: "离线图片与弱网恢复",
};

export const ACCEPTANCE_CHECK_LABELS: Record<string, string> = {
  correctFeedbackUnderstood: "正确点击反馈清楚可理解",
  errorFeedbackUnderstood: "错误点击反馈清楚且不会清空整镜进度",
  repeatFeedbackUnderstood: "重复点击有明确反馈且不会重复计数",
  completionFeedbackUnderstood: "回合与镜头完成反馈清楚",
  bothImagesHitSameDifference: "点击 A/B 图对应位置都能命中同一差异",
  zoomPanMappingAccurate: "缩放与同步平移后命中坐标仍准确",
  countdownStartsAtThirty: "每个找茬回合从 30 秒开始倒计时",
  wrongTapDeductsThreeSeconds: "找茬点错一次立即扣除 3 秒",
  timeoutOpensFailure: "未找全时倒计时归零会进入失败与重试流程",
  retryAndResumePreserved: "提示、重试、退出后继续均保留已完成回合",
  replayWorks: "奖励视频可以重播",
  mutePreferencePersists: "静音状态在奖励间持续记忆",
  captionsToggleWorks: "字幕开关即时生效",
  loadFailureCanRetry: "加载失败后提供并完成重试",
  completionSurvivesFailure: "视频失败不会撤销通关状态",
  videoBoundaryClean: "视频起止画面边界没有明显错切",
  audioBoundaryClean: "音频起止边界没有明显错切",
  imagePackPlayableOffline: "断网后已缓存图片关卡仍可打开",
  currentRoundRemainsPlayable: "弱网下当前图片回合仍可完成",
  videoFailureIsRecoverable: "视频失败有可理解的恢复入口",
  videoRetryWorksAfterRecovery: "网络恢复后视频可重新加载播放",
};

export type AcceptanceRunInput = {
  runId: string;
  runType: AcceptanceRunType;
  targetId: string;
  testerId: string;
  deviceLabel: string;
  viewportWidth: number;
  checks: Record<string, boolean>;
  notes: string;
};

export type AcceptanceRunRecord = AcceptanceRunInput & {
  outcome: AcceptanceRunOutcome;
  contentHash: string;
  attestationVersion: typeof ACCEPTANCE_ATTESTATION_VERSION;
  createdAt: string;
};

export type AcceptanceLedgerResponse = {
  schemaVersion: typeof ACCEPTANCE_LEDGER_SCHEMA_VERSION;
  persistence: "project_d1";
  appendOnly: true;
  maximumRecords: typeof ACCEPTANCE_LEDGER_MAXIMUM;
  attestationRequired: true;
  productionStateWriteAllowed: false;
  releaseStateWriteAllowed: false;
  records: AcceptanceRunRecord[];
  duplicate?: boolean;
};

const RUN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function boundedString(value: unknown, maximum: number) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maximum ? normalized : null;
}

export function acceptanceRunOutcome(
  runType: AcceptanceRunType,
  checks: Record<string, boolean>,
): AcceptanceRunOutcome {
  return ACCEPTANCE_RUN_CHECKLISTS[runType].every((key) => checks[key] === true)
    ? "passed"
    : "failed";
}

export function normalizeAcceptanceRunInput(
  value: unknown,
  allowedTargets: Record<AcceptanceRunType, readonly string[]>,
): AcceptanceRunInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<AcceptanceRunInput>;
  if (typeof raw.runId !== "string" || !RUN_ID_PATTERN.test(raw.runId)) return null;
  if (
    raw.runType !== "mobile_full_flow"
    && raw.runType !== "reward_video_av"
    && raw.runType !== "offline_weak_network"
  ) return null;
  const targetId = boundedString(raw.targetId, 120);
  const testerId = boundedString(raw.testerId, 80);
  const deviceLabel = boundedString(raw.deviceLabel, 120);
  if (!targetId || !testerId || !deviceLabel) return null;
  if (!allowedTargets[raw.runType].includes(targetId)) return null;
  if (
    typeof raw.viewportWidth !== "number"
    || !Number.isInteger(raw.viewportWidth)
    || raw.viewportWidth < 360
    || raw.viewportWidth > 430
  ) return null;
  if (!raw.checks || typeof raw.checks !== "object" || Array.isArray(raw.checks)) return null;
  const expectedKeys = ACCEPTANCE_RUN_CHECKLISTS[raw.runType];
  const actualKeys = Object.keys(raw.checks);
  if (
    actualKeys.length !== expectedKeys.length
    || actualKeys.some((key) => !expectedKeys.includes(key as never))
    || expectedKeys.some((key) => typeof raw.checks?.[key] !== "boolean")
  ) return null;
  const checks = Object.fromEntries(expectedKeys.map((key) => [key, raw.checks?.[key] === true]));
  const notes = typeof raw.notes === "string" ? raw.notes.trim().slice(0, 1000) : "";
  if (acceptanceRunOutcome(raw.runType, checks) === "failed" && notes.length < 3) return null;
  return {
    runId: raw.runId.toLowerCase(),
    runType: raw.runType,
    targetId,
    testerId,
    deviceLabel,
    viewportWidth: raw.viewportWidth,
    checks,
    notes,
  };
}
