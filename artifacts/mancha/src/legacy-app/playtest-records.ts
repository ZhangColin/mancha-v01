export type PlaytestLike = {
  progress?: {
    sessionId?: string;
    currentLevel?: number;
    fairnessFeedback?: "fair" | "unfair" | null;
  };
  events?: Array<{
    id?: string;
    name?: string;
    shotId?: string;
    puzzleId?: string;
    data?: Record<string, unknown>;
  }>;
};

export function playtestSessionId(bundle: PlaytestLike) {
  const events = Array.isArray(bundle.events) ? bundle.events : [];
  return bundle.progress?.sessionId?.trim()
    || events.find((event) => event.name === "session_start")?.id?.trim()
    || events[0]?.id?.trim()
    || "";
}

export function normalizePlaytestBundle(value: unknown): PlaytestLike | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as PlaytestLike;
  if (!Array.isArray(input.events) || input.events.length === 0) return null;
  const events = input.events
    .filter((event) => event && typeof event === "object" && !Array.isArray(event))
    .slice(0, 5000)
    .map((event) => ({
      id: typeof event.id === "string" ? event.id : undefined,
      name: typeof event.name === "string" ? event.name : undefined,
      shotId: typeof event.shotId === "string" ? event.shotId : undefined,
      puzzleId: typeof event.puzzleId === "string" ? event.puzzleId : undefined,
      data: event.data && typeof event.data === "object" && !Array.isArray(event.data)
        ? event.data
        : {},
    }));
  if (events.length === 0) return null;
  const progress = input.progress && typeof input.progress === "object"
    ? {
        sessionId: typeof input.progress.sessionId === "string"
          ? input.progress.sessionId.trim()
          : undefined,
        currentLevel: typeof input.progress.currentLevel === "number"
          && Number.isFinite(input.progress.currentLevel)
          ? input.progress.currentLevel
          : undefined,
        fairnessFeedback: input.progress.fairnessFeedback === "fair"
          || input.progress.fairnessFeedback === "unfair"
          ? input.progress.fairnessFeedback
          : null,
      }
    : undefined;
  return { progress, events };
}

export function mergePlaytestBundles(
  current: readonly unknown[],
  incoming: readonly unknown[],
  maximum = 10,
) {
  const bundles: PlaytestLike[] = [];
  const seenSessionIds = new Set<string>();
  let duplicateSessions = 0;
  let invalidBundles = 0;
  let overflowBundles = 0;

  for (const rawBundle of [...current, ...incoming]) {
    const bundle = normalizePlaytestBundle(rawBundle);
    if (!bundle) {
      invalidBundles += 1;
      continue;
    }
    const sessionId = playtestSessionId(bundle);
    if (!sessionId) {
      invalidBundles += 1;
      continue;
    }
    if (seenSessionIds.has(sessionId)) {
      duplicateSessions += 1;
      continue;
    }
    seenSessionIds.add(sessionId);
    if (bundles.length >= maximum) {
      overflowBundles += 1;
      continue;
    }
    bundles.push(bundle);
  }

  return {
    bundles,
    duplicateSessions,
    invalidBundles,
    overflowBundles,
  };
}
