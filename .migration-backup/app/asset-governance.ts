export const GAME_ASSET_STATES = [
  "discovered",
  "rights_checked",
  "candidate",
  "needs_edit",
  "annotated",
  "qa_passed",
  "publishable",
  "blocked",
  "retired",
] as const;

export type GameAssetState = (typeof GAME_ASSET_STATES)[number];

const FORWARD_TRANSITIONS: Record<GameAssetState, readonly GameAssetState[]> = {
  discovered: ["rights_checked", "blocked", "retired"],
  rights_checked: ["candidate", "blocked", "retired"],
  candidate: ["needs_edit", "annotated", "blocked", "retired"],
  needs_edit: ["annotated", "blocked", "retired"],
  annotated: ["qa_passed", "needs_edit", "blocked", "retired"],
  qa_passed: ["publishable", "needs_edit", "blocked", "retired"],
  publishable: ["blocked", "retired"],
  blocked: ["discovered", "rights_checked", "candidate", "needs_edit", "annotated", "retired"],
  retired: [],
};

export function canTransitionGameAsset(from: GameAssetState, to: GameAssetState) {
  return FORWARD_TRANSITIONS[from].includes(to);
}

export function requireGameAssetTransition(
  from: GameAssetState,
  to: GameAssetState,
  reason: string,
) {
  if (!reason.trim()) throw new Error("A game-asset transition needs a reason");
  if (!canTransitionGameAsset(from, to)) {
    throw new Error(`Illegal game-asset transition: ${from} -> ${to}`);
  }
  return { from, to, reason: reason.trim() };
}
