export type PendingShotResult = {
  shotId: string;
};

export function findPendingShotResult<T extends PendingShotResult>(
  pendingRewardLevel: number | null,
  currentLevel: number,
  shotId: string | undefined,
  shotResults: readonly T[],
) {
  if (pendingRewardLevel === null || pendingRewardLevel !== currentLevel || !shotId) {
    return null;
  }
  return shotResults.find((result) => result.shotId === shotId) ?? null;
}
