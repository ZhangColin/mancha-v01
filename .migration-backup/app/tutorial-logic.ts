export const TUTORIAL_LEVEL_INDEX = 0;

export function shouldOpenFailure(mistakes: number) {
  return mistakes >= 3;
}

export function tutorialHighlightId(
  levelIndex: number,
  roundIndex: number,
  found: readonly string[],
  hotspotIds: readonly string[],
) {
  if (levelIndex !== TUTORIAL_LEVEL_INDEX || roundIndex !== 0) return null;
  const firstHotspotId = hotspotIds[0];
  return firstHotspotId && !found.includes(firstHotspotId) ? firstHotspotId : null;
}
