export type ContentProductionRecord = {
  puzzleId: string;
  mode: string;
  productionMinutes: number | null;
  qaStatus: string;
};

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : Number(((sorted[middle - 1] + sorted[middle]) / 2).toFixed(2));
};

export function aggregateContentProduction(records: ContentProductionRecord[]) {
  const differenceMinutes = records
    .filter((record) => record.mode === "controlled_difference")
    .map((record) => record.productionMinutes)
    .filter((value): value is number => typeof value === "number" && value > 0);
  const byShot = new Map<string, ContentProductionRecord[]>();
  for (const record of records) {
    const shotId = record.puzzleId.match(/-SH\d{3}-/)?.[0].slice(1, -1);
    if (!shotId) continue;
    byShot.set(shotId, [...(byShot.get(shotId) ?? []), record]);
  }
  const sampledShotRecords = Array.from(byShot.values()).filter((shotRecords) => (
    shotRecords.length >= 3
    && shotRecords.every((record) => (
      typeof record.productionMinutes === "number" && record.productionMinutes > 0
    ))
  ));
  const qualifyingShots = sampledShotRecords.filter((shotRecords) => (
    shotRecords.filter((record) => record.qaStatus === "qa_passed").length >= 3
  )).length;
  const sampledShots = sampledShotRecords.length;

  return {
    controlledDifferenceSamples: differenceMinutes.length,
    controlledDifferenceMedianMinutes: median(differenceMinutes),
    sampledShots,
    qualifyingShots,
    qualifyingShotRate: sampledShots === 0
      ? null
      : Math.round((qualifyingShots / sampledShots) * 100),
  };
}
