export type SequenceTile = {
  id: number;
  order: number;
  time: string;
  phase: string;
  label: string;
  position: string;
};

export const SEQUENCE_TILES: SequenceTile[] = [
  {
    id: 0,
    order: 0,
    time: "0.0 秒",
    phase: "起始",
    label: "氧气灯仍为绿色，警报尚未触发",
    position: "0% 0%",
  },
  {
    id: 1,
    order: 1,
    time: "2.2 秒",
    phase: "广播",
    label: "广播宣布氧气塔将在 72 小时后关闭",
    position: "100% 0%",
  },
  {
    id: 2,
    order: 2,
    time: "6.4 秒",
    phase: "变化",
    label: "氧气灯由远到近分区转红",
    position: "0% 100%",
  },
  {
    id: 3,
    order: 3,
    time: "10.0 秒",
    phase: "终态",
    label: "灯海全部转红，林见星决定盘库存",
    position: "100% 100%",
  },
];

export const ORDERED_SEQUENCE_IDS = [...SEQUENCE_TILES]
  .sort((a, b) => a.order - b.order)
  .map((tile) => tile.id);

export const SHUFFLED_SEQUENCE_IDS = [2, 0, 3, 1];

export function normalizeSequence(value: unknown): number[] {
  if (!Array.isArray(value)) return [];

  const validIds = new Set(ORDERED_SEQUENCE_IDS);
  const seen = new Set<number>();
  const normalized: number[] = [];

  for (const item of value) {
    if (
      typeof item === "number" &&
      Number.isInteger(item) &&
      validIds.has(item) &&
      !seen.has(item)
    ) {
      seen.add(item);
      normalized.push(item);
    }
  }

  return normalized;
}

export function evaluateSequence(value: unknown) {
  const sequence = normalizeSequence(value);
  const firstMismatch = sequence.findIndex(
    (tile, index) => tile !== ORDERED_SEQUENCE_IDS[index],
  );
  const complete = sequence.length === ORDERED_SEQUENCE_IDS.length;
  const correct = complete && firstMismatch === -1;
  const retained = sequence.slice(
    0,
    firstMismatch < 0 ? sequence.length : firstMismatch,
  );

  return { correct, retained };
}

export function nextHintSequence(value: unknown) {
  const sequence = normalizeSequence(value);
  const isPrefix = sequence.every(
    (tile, index) => tile === ORDERED_SEQUENCE_IDS[index],
  );
  const base = isPrefix ? sequence : [];
  if (base.length >= ORDERED_SEQUENCE_IDS.length) return base;
  return [...base, ORDERED_SEQUENCE_IDS[base.length]];
}
