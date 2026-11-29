type EventRecord = {
  id?: string;
  name?: string;
  shotId?: string;
  puzzleId?: string;
  data?: Record<string, unknown>;
};

export type PlaytestBundle = {
  progress?: {
    sessionId?: string;
    currentLevel?: number;
    fairnessFeedback?: "fair" | "unfair" | null;
  };
  events?: EventRecord[];
};

const percentage = (numerator: number, denominator: number) =>
  denominator === 0 ? 0 : Math.round((numerator / denominator) * 100);

export function rewardFunnelCounts(events: EventRecord[]) {
  const startedRewards = new Set<string>();
  const completedRewards = new Set<string>();
  const nextShotClicks = new Set<string>();
  const rewardKey = (event: EventRecord, index: number) => {
    const explicitId = event.data?.rewardVideoId;
    if (typeof explicitId === "string" && explicitId.trim()) return explicitId.trim();
    if (event.shotId?.trim()) return `shot:${event.shotId.trim()}`;
    if (event.id?.trim()) return `event:${event.id.trim()}`;
    return `unknown:${index}`;
  };

  events.forEach((event, index) => {
    if (event.name === "reward_video_start") {
      startedRewards.add(rewardKey(event, index));
    }
    if (event.name === "reward_video_complete" && event.data?.completed === true) {
      completedRewards.add(rewardKey(event, index));
    }
    if (event.name === "next_shot_click" && event.data?.rewardWatched === true) {
      const fromShotId = event.data?.fromShotId;
      nextShotClicks.add(
        typeof fromShotId === "string" && fromShotId.trim()
          ? fromShotId.trim()
          : event.shotId?.trim() || event.id?.trim() || `unknown:${index}`,
      );
    }
  });

  const completedAfterStart = [...completedRewards]
    .filter((rewardId) => startedRewards.has(rewardId))
    .length;
  return {
    starts: startedRewards.size,
    completes: completedAfterStart,
    nextClicks: Math.min(nextShotClicks.size, completedAfterStart),
  };
}

export function aggregatePlaytests(bundles: PlaytestBundle[]) {
  let understood = 0;
  let firstShotCompleted = 0;
  let episodeCompleted = 0;
  let rewardStarts = 0;
  let rewardCompletes = 0;
  let postRewardNextClicks = 0;
  let fairnessResponses = 0;
  let unfairResponses = 0;

  const seenSessionIds = new Set<string>();
  const uniqueBundles: PlaytestBundle[] = [];
  let duplicateSessions = 0;
  let invalidSessions = 0;
  let ineligibleViewportSessions = 0;
  for (const bundle of bundles) {
    const events = Array.isArray(bundle.events) ? bundle.events : [];
    const sessionId = bundle.progress?.sessionId?.trim()
      || events.find((event) => event.name === "session_start")?.id
      || events[0]?.id;
    if (!sessionId) {
      invalidSessions += 1;
      continue;
    }
    if (seenSessionIds.has(sessionId)) {
      duplicateSessions += 1;
      continue;
    }
    seenSessionIds.add(sessionId);
    const viewportWidth = Number(events.find((event) => event.name === "episode_view")?.data?.viewportWidth);
    if (!Number.isFinite(viewportWidth) || viewportWidth < 360 || viewportWidth > 430) {
      ineligibleViewportSessions += 1;
      continue;
    }
    uniqueBundles.push(bundle);
  }

  for (const bundle of uniqueBundles) {
    const events = Array.isArray(bundle.events) ? bundle.events : [];
    if (events.some((event) =>
      event.name === "puzzle_complete"
      && event.puzzleId === "MC-XHC-S01-E01-SH001-R01"
      && Number(event.data?.hints ?? 0) === 0,
    )) understood += 1;
    if (events.some((event) => event.name === "shot_complete" && event.shotId === "SH001")) {
      firstShotCompleted += 1;
    }
    if (
      Number(bundle.progress?.currentLevel ?? 0) >= 3
      || events.some((event) => event.name === "next_shot_click" && (
        event.data?.toShotId === "episode_complete" || event.data?.toShot === "episode_complete"
      ))
    ) episodeCompleted += 1;
    const rewardFunnel = rewardFunnelCounts(events);
    rewardStarts += rewardFunnel.starts;
    rewardCompletes += rewardFunnel.completes;
    postRewardNextClicks += rewardFunnel.nextClicks;
    const eventFeedback = [...events].reverse().find((event) => event.name === "fairness_feedback")?.data?.result;
    const fairnessFeedback = eventFeedback ?? bundle.progress?.fairnessFeedback;
    if (fairnessFeedback === "fair" || fairnessFeedback === "unfair") {
      fairnessResponses += 1;
      if (fairnessFeedback === "unfair") unfairResponses += 1;
    }
  }

  const sessions = uniqueBundles.length;
  return {
    importedBundles: bundles.length,
    sessions,
    duplicateSessions,
    invalidSessions,
    ineligibleViewportSessions,
    sampleReady: sessions >= 5,
    fairnessResponses,
    fairnessSampleReady: fairnessResponses >= 5,
    metrics: {
      tutorialUnderstandingRate: percentage(understood, sessions),
      firstShotCompletionRate: percentage(firstShotCompleted, sessions),
      episodeCompletionRate: percentage(episodeCompleted, sessions),
      rewardVideoCompletionRate: percentage(rewardCompletes, rewardStarts),
      postRewardNextClickRate: percentage(postRewardNextClicks, rewardCompletes),
      unfairFeedbackRate: percentage(unfairResponses, fairnessResponses),
    },
  };
}
