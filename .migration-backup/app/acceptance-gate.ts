import {
  MOBILE_FULL_FLOW_TARGET,
  OFFLINE_WEAK_NETWORK_TARGET,
  REWARD_VIDEO_TARGETS,
  type AcceptanceRunRecord,
  type AcceptanceRunType,
} from "./acceptance-run-contract.ts";

export type AcceptanceEvidenceSummary = {
  totalRecords: number;
  currentTargets: number;
  mobileFullFlowPassed: boolean;
  rewardVideoPassedTargets: string[];
  rewardVideoRequiredTargets: string[];
  offlineWeakNetworkPassed: boolean;
  currentFailedTargets: { runType: AcceptanceRunType; targetId: string }[];
  ready: boolean;
};

function recordTime(record: AcceptanceRunRecord) {
  const parsed = Date.parse(record.createdAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function summarizeAcceptanceRuns(
  records: readonly AcceptanceRunRecord[],
): AcceptanceEvidenceSummary {
  const latestByTarget = new Map<string, AcceptanceRunRecord>();
  for (const record of records) {
    const key = `${record.runType}|${record.targetId}`;
    const current = latestByTarget.get(key);
    if (!current || recordTime(record) > recordTime(current)) latestByTarget.set(key, record);
  }

  const mobile = latestByTarget.get(`mobile_full_flow|${MOBILE_FULL_FLOW_TARGET}`);
  const offline = latestByTarget.get(`offline_weak_network|${OFFLINE_WEAK_NETWORK_TARGET}`);
  const rewardVideoPassedTargets = REWARD_VIDEO_TARGETS.filter((targetId) => (
    latestByTarget.get(`reward_video_av|${targetId}`)?.outcome === "passed"
  ));
  const currentFailedTargets = [...latestByTarget.values()]
    .filter((record) => record.outcome === "failed")
    .map((record) => ({ runType: record.runType, targetId: record.targetId }))
    .sort((a, b) => `${a.runType}|${a.targetId}`.localeCompare(`${b.runType}|${b.targetId}`));
  const mobileFullFlowPassed = mobile?.outcome === "passed";
  const offlineWeakNetworkPassed = offline?.outcome === "passed";
  const ready = Boolean(
    mobileFullFlowPassed
    && rewardVideoPassedTargets.length === REWARD_VIDEO_TARGETS.length
    && offlineWeakNetworkPassed,
  );

  return {
    totalRecords: records.length,
    currentTargets: latestByTarget.size,
    mobileFullFlowPassed,
    rewardVideoPassedTargets: [...rewardVideoPassedTargets],
    rewardVideoRequiredTargets: [...REWARD_VIDEO_TARGETS],
    offlineWeakNetworkPassed,
    currentFailedTargets,
    ready,
  };
}
