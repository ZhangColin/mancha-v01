export type QaReviewInput = {
  maker: string;
  blindReviewer: string;
  secondBlindReviewer?: string;
  blindViewportWidth?: number | null;
  secondBlindViewportWidth?: number | null;
  qaATechnicalPassed: boolean;
  qaBBlindPassed: boolean;
  qaCBlindPassed?: boolean;
};

export type QaReviewStatus =
  | "draft"
  | "qa_a_passed"
  | "qa_b_passed"
  | "blocked_same_reviewer"
  | "blocked_invalid_viewport"
  | "qa_passed";

const isAcceptedViewport = (width: number | null | undefined) => (
  typeof width === "number" && Number.isFinite(width) && width >= 360 && width <= 430
);

export function evaluateQaReview(input: QaReviewInput): QaReviewStatus {
  const maker = input.maker.trim();
  const reviewer = input.blindReviewer.trim();
  const secondReviewer = (input.secondBlindReviewer ?? "").trim();
  if (!input.qaATechnicalPassed || !maker) return "draft";
  if (!input.qaBBlindPassed || !reviewer) return "qa_a_passed";
  const makerKey = maker.toLocaleLowerCase();
  const reviewerKey = reviewer.toLocaleLowerCase();
  const secondReviewerKey = secondReviewer.toLocaleLowerCase();
  if (makerKey === reviewerKey) {
    return "blocked_same_reviewer";
  }
  if (!isAcceptedViewport(input.blindViewportWidth)) return "blocked_invalid_viewport";
  if (!input.qaCBlindPassed || !secondReviewer) return "qa_b_passed";
  if (makerKey === secondReviewerKey || reviewerKey === secondReviewerKey) {
    return "blocked_same_reviewer";
  }
  if (!isAcceptedViewport(input.secondBlindViewportWidth)) return "blocked_invalid_viewport";
  return "qa_passed";
}

export function normalizedHotspotPoint(
  client: { x: number; y: number },
  bounds: { left: number; top: number; width: number; height: number },
) {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return {
    x: Number(clamp((client.x - bounds.left) / bounds.width).toFixed(4)),
    y: Number(clamp((client.y - bounds.top) / bounds.height).toFixed(4)),
  };
}
