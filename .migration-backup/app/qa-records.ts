export type QaRecordDraft = {
  maker: string;
  blindReviewer: string;
  secondBlindReviewer: string;
  blindViewportWidth: number | null;
  secondBlindViewportWidth: number | null;
  qaATechnicalPassed: boolean;
  qaBBlindPassed: boolean;
  qaCBlindPassed: boolean;
  productionMinutes: number | null;
  draftPoints: { x: number; y: number }[];
  updatedAt: string;
};

const EMPTY_TIMESTAMP = "1970-01-01T00:00:00.000Z";

export function normalizeQaRecordDraft(value: unknown): QaRecordDraft {
  const input = value && typeof value === "object"
    ? value as Partial<QaRecordDraft>
    : {};
  const numberOrNull = (candidate: unknown) => (
    typeof candidate === "number" && Number.isFinite(candidate) ? candidate : null
  );
  const points = Array.isArray(input.draftPoints)
    ? input.draftPoints.filter((point) => (
      point
      && typeof point.x === "number"
      && typeof point.y === "number"
      && point.x >= 0
      && point.x <= 1
      && point.y >= 0
      && point.y <= 1
    )).map((point) => ({ x: point.x, y: point.y }))
    : [];
  return {
    maker: typeof input.maker === "string" ? input.maker.trim() : "",
    blindReviewer: typeof input.blindReviewer === "string" ? input.blindReviewer.trim() : "",
    secondBlindReviewer: typeof input.secondBlindReviewer === "string" ? input.secondBlindReviewer.trim() : "",
    blindViewportWidth: numberOrNull(input.blindViewportWidth),
    secondBlindViewportWidth: numberOrNull(input.secondBlindViewportWidth),
    qaATechnicalPassed: input.qaATechnicalPassed === true,
    qaBBlindPassed: input.qaBBlindPassed === true,
    qaCBlindPassed: input.qaCBlindPassed === true,
    productionMinutes: numberOrNull(input.productionMinutes),
    draftPoints: points,
    updatedAt: typeof input.updatedAt === "string" && !Number.isNaN(Date.parse(input.updatedAt))
      ? input.updatedAt
      : EMPTY_TIMESTAMP,
  };
}

const mergeString = (current: string, incoming: string) => {
  if (!current) return { value: incoming, conflict: false };
  if (!incoming || current.toLocaleLowerCase() === incoming.toLocaleLowerCase()) {
    return { value: current, conflict: false };
  }
  return { value: current, conflict: true };
};

const mergeNumber = (current: number | null, incoming: number | null) => {
  if (current === null) return { value: incoming, conflict: false };
  if (incoming === null || current === incoming) return { value: current, conflict: false };
  return { value: current, conflict: true };
};

export function mergeQaRecordMaps(
  current: Record<string, unknown>,
  incoming: Record<string, unknown>,
  allowedPuzzleIds: readonly string[],
) {
  const allowed = new Set(allowedPuzzleIds);
  const drafts: Record<string, QaRecordDraft> = {};
  for (const [puzzleId, value] of Object.entries(current)) {
    if (allowed.has(puzzleId)) drafts[puzzleId] = normalizeQaRecordDraft(value);
  }
  const conflicts: { puzzleId: string; field: string }[] = [];
  let ignoredUnknownPuzzles = 0;

  for (const [puzzleId, rawIncoming] of Object.entries(incoming)) {
    if (!allowed.has(puzzleId)) {
      ignoredUnknownPuzzles += 1;
      continue;
    }
    const base = normalizeQaRecordDraft(drafts[puzzleId]);
    const next = normalizeQaRecordDraft(rawIncoming);
    const maker = mergeString(base.maker, next.maker);
    const blindReviewer = mergeString(base.blindReviewer, next.blindReviewer);
    const secondBlindReviewer = mergeString(base.secondBlindReviewer, next.secondBlindReviewer);
    const blindViewportWidth = mergeNumber(base.blindViewportWidth, next.blindViewportWidth);
    const secondBlindViewportWidth = mergeNumber(base.secondBlindViewportWidth, next.secondBlindViewportWidth);
    const productionMinutes = mergeNumber(base.productionMinutes, next.productionMinutes);
    for (const [field, result] of Object.entries({
      maker,
      blindReviewer,
      secondBlindReviewer,
      blindViewportWidth,
      secondBlindViewportWidth,
      productionMinutes,
    })) {
      if (result.conflict) conflicts.push({ puzzleId, field });
    }
    const pointKeys = new Set<string>();
    const draftPoints = [...base.draftPoints, ...next.draftPoints].filter((point) => {
      const key = `${point.x.toFixed(4)}:${point.y.toFixed(4)}`;
      if (pointKeys.has(key)) return false;
      pointKeys.add(key);
      return true;
    });
    drafts[puzzleId] = {
      maker: maker.value,
      blindReviewer: blindReviewer.value,
      secondBlindReviewer: secondBlindReviewer.value,
      blindViewportWidth: blindViewportWidth.value,
      secondBlindViewportWidth: secondBlindViewportWidth.value,
      qaATechnicalPassed: maker.conflict ? false : base.qaATechnicalPassed || next.qaATechnicalPassed,
      qaBBlindPassed: blindReviewer.conflict || blindViewportWidth.conflict
        ? false
        : base.qaBBlindPassed || next.qaBBlindPassed,
      qaCBlindPassed: secondBlindReviewer.conflict || secondBlindViewportWidth.conflict
        ? false
        : base.qaCBlindPassed || next.qaCBlindPassed,
      productionMinutes: productionMinutes.conflict ? null : productionMinutes.value,
      draftPoints,
      updatedAt: new Date(Math.max(Date.parse(base.updatedAt), Date.parse(next.updatedAt))).toISOString(),
    };
  }

  return { drafts, conflicts, ignoredUnknownPuzzles };
}
