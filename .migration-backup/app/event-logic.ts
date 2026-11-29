export function shotModeFromRounds(roundModes: readonly string[]) {
  const uniqueModes = Array.from(new Set(roundModes));
  return uniqueModes.length === 1 ? uniqueModes[0] : "mixed";
}

export function buildNextShotPayload(
  fromShotId: string,
  toShotId: string,
  rewardWatched: boolean,
  delayMs: number,
) {
  return {
    fromShotId,
    toShotId,
    rewardWatched,
    delayMs: Math.max(0, Math.round(delayMs)),
  };
}

export function normalizeTapCoordinate(valuePercent: number) {
  if (!Number.isFinite(valuePercent)) return 0;
  return Number((Math.min(100, Math.max(0, valuePercent)) / 100).toFixed(4));
}
