export const DIFFERENCE_ROUND_SECONDS = 30;
export const MISTAKE_PENALTY_SECONDS = 3;
export const DIFFERENCE_ROUND_MS = DIFFERENCE_ROUND_SECONDS * 1000;

const safeMilliseconds = (value: number) => (
  Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
);

export function subtractElapsedTime(remainingMs: number, elapsedMs: number) {
  return Math.max(0, safeMilliseconds(remainingMs) - safeMilliseconds(elapsedMs));
}

export function applyMistakeTimePenalty(
  remainingMs: number,
  penaltySeconds = MISTAKE_PENALTY_SECONDS,
) {
  return subtractElapsedTime(remainingMs, Math.max(0, penaltySeconds) * 1000);
}

export function restoreDifferenceTime(
  roundStartedAt: string,
  mistakes: number,
  now = Date.now(),
) {
  const startedAt = new Date(roundStartedAt).getTime();
  const elapsedMs = Number.isFinite(startedAt) ? Math.max(0, now - startedAt) : 0;
  const penaltyMs = Math.max(0, Math.floor(mistakes)) * MISTAKE_PENALTY_SECONDS * 1000;
  return subtractElapsedTime(DIFFERENCE_ROUND_MS, elapsedMs + penaltyMs);
}

export function countdownSeconds(remainingMs: number) {
  return Math.ceil(safeMilliseconds(remainingMs) / 1000);
}

export function formatCountdown(remainingMs: number) {
  return `00:${String(countdownSeconds(remainingMs)).padStart(2, "0")}`;
}

export function countdownTone(remainingMs: number) {
  const seconds = countdownSeconds(remainingMs);
  if (seconds <= 0) return "expired" as const;
  if (seconds <= 5) return "critical" as const;
  if (seconds <= 10) return "warning" as const;
  return "steady" as const;
}
