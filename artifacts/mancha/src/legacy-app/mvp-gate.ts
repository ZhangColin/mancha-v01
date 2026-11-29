import type { AcceptanceEvidenceSummary } from "./acceptance-gate.ts";

export const MVP_GATE_THRESHOLDS = {
  sessions: { minimum: 5, maximum: 10 },
  fairnessResponses: { minimum: 5 },
  tutorialUnderstandingRate: { minimum: 90 },
  firstShotCompletionRate: { minimum: 60 },
  threeShotCompletionRate: { minimum: 35 },
  rewardVideoCompletionRate: { minimum: 80 },
  postRewardNextClickRate: { minimum: 35 },
  unfairFeedbackRate: { maximum: 10 },
  controlledDifferenceSamples: { minimum: 5 },
  controlledDifferenceMedianMinutes: { maximum: 10 },
  sampledShots: { minimum: 3 },
  qualifyingShotRate: { minimum: 40 },
} as const;

type GateInput = {
  playtest: {
    sessions: number;
    fairnessResponses: number;
    metrics: {
      tutorialUnderstandingRate: number;
      firstShotCompletionRate: number;
      episodeCompletionRate: number;
      rewardVideoCompletionRate: number;
      postRewardNextClickRate: number;
      unfairFeedbackRate: number;
    };
  };
  content: {
    controlledDifferenceSamples: number;
    controlledDifferenceMedianMinutes: number | null;
    sampledShots: number;
    qualifyingShotRate: number | null;
  };
  qaPassedPuzzles: number;
  totalPuzzles: number;
  crossAcceptance: AcceptanceEvidenceSummary;
};

export function evaluateMvpGate(input: GateInput) {
  const reasons: { code: string; label: string }[] = [];
  const { playtest, content } = input;
  const thresholds = MVP_GATE_THRESHOLDS;

  if (playtest.sessions < thresholds.sessions.minimum || playtest.sessions > thresholds.sessions.maximum) {
    reasons.push({ code: "playtest_sessions", label: "需要 5–10 个唯一匿名试玩会话" });
  }
  if (playtest.fairnessResponses < thresholds.fairnessResponses.minimum) {
    reasons.push({ code: "fairness_responses", label: "至少需要 5 份公平性回答" });
  }
  const minimumMetrics = [
    ["tutorial_understanding", "教学关理解率需达到 90%", playtest.metrics.tutorialUnderstandingRate, thresholds.tutorialUnderstandingRate.minimum],
    ["first_shot_completion", "首镜完整通关率需达到 60%", playtest.metrics.firstShotCompletionRate, thresholds.firstShotCompletionRate.minimum],
    ["three_shot_completion", "当前三镜完整通关率需达到 35%", playtest.metrics.episodeCompletionRate, thresholds.threeShotCompletionRate.minimum],
    ["reward_completion", "奖励视频完成率需达到 80%", playtest.metrics.rewardVideoCompletionRate, thresholds.rewardVideoCompletionRate.minimum],
    ["post_reward_next", "奖励后续玩率需达到 35%", playtest.metrics.postRewardNextClickRate, thresholds.postRewardNextClickRate.minimum],
  ] as const;
  for (const [code, label, value, minimum] of minimumMetrics) {
    if (value < minimum) reasons.push({ code, label });
  }
  if (playtest.metrics.unfairFeedbackRate > thresholds.unfairFeedbackRate.maximum) {
    reasons.push({ code: "unfair_feedback", label: "无解/不公平反馈需不高于 10%" });
  }
  if (content.controlledDifferenceSamples < thresholds.controlledDifferenceSamples.minimum) {
    reasons.push({ code: "production_time_samples", label: "至少需要 5 组真实找茬制作时长" });
  }
  if (
    content.controlledDifferenceMedianMinutes === null
    || content.controlledDifferenceMedianMinutes > thresholds.controlledDifferenceMedianMinutes.maximum
  ) {
    reasons.push({ code: "production_time_median", label: "找茬制作中位时长需不高于 10 分钟" });
  }
  if (content.sampledShots < thresholds.sampledShots.minimum) {
    reasons.push({ code: "sampled_shots", label: "当前 3 个镜头都需形成完整制作样本" });
  }
  if (content.qualifyingShotRate === null || content.qualifyingShotRate < thresholds.qualifyingShotRate.minimum) {
    reasons.push({ code: "qualifying_shot_rate", label: "每镜至少 3 个合格任务的比例需达到 40%" });
  }
  if (input.totalPuzzles === 0 || input.qaPassedPuzzles !== input.totalPuzzles) {
    reasons.push({ code: "blind_qa", label: "全部 9 关需完成技术检查与两人独立盲测" });
  }
  if (!input.crossAcceptance.mobileFullFlowPassed) {
    reasons.push({ code: "mobile_full_flow", label: "需要至少 1 次 360–430 px 真人完整三镜全流程通过记录" });
  }
  if (
    input.crossAcceptance.rewardVideoPassedTargets.length
    !== input.crossAcceptance.rewardVideoRequiredTargets.length
  ) {
    reasons.push({ code: "reward_video_av", label: "三段奖励视频都需完成人工控制、画面和声音边界验收" });
  }
  if (!input.crossAcceptance.offlineWeakNetworkPassed) {
    reasons.push({ code: "offline_weak_network", label: "需要至少 1 次真实离线图片与弱网视频恢复通过记录" });
  }

  return {
    readyForHumanExpansionDecision: reasons.length === 0,
    reasons,
    releaseAllowed: false,
  };
}
