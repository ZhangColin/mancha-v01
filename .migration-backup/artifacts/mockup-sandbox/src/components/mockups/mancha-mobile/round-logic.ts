export type RoundCompletion =
  | { kind: "next_round"; nextRound: number }
  | { kind: "shot_complete" };

export function advanceRound(
  currentRound: number,
  totalRounds: number,
): RoundCompletion {
  const nextRound = currentRound + 1;
  return nextRound < totalRounds
    ? { kind: "next_round", nextRound }
    : { kind: "shot_complete" };
}

export function calculateShotScore(
  targetCount: number,
  mistakes: number,
  hintUsed: boolean,
) {
  const safeTarget = Math.max(1, targetCount);
  const safeMistakes = Math.max(0, mistakes);
  const accuracy = Math.round(
    (safeTarget / (safeTarget + safeMistakes)) * 100,
  );
  const rating = safeMistakes === 0 && !hintUsed
    ? "S"
    : safeMistakes <= 1
      ? "A"
      : "B";

  return { accuracy, rating: rating as "S" | "A" | "B" };
}
