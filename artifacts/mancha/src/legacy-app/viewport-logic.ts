export type ViewportTransform = {
  scale: number;
  panX: number;
  panY: number;
};

export type PercentPoint = {
  x: number;
  y: number;
};

export const DEFAULT_VIEWPORT: ViewportTransform = {
  scale: 1,
  panX: 0,
  panY: 0,
};

export function shouldCaptureScenePointer({
  pointerType,
  button,
  hitsHotspot,
}: {
  pointerType: string;
  button: number;
  hitsHotspot: boolean;
}) {
  if (pointerType === "mouse" && button !== 0) return false;
  return !hitsHotspot;
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));

export function clampViewport(transform: ViewportTransform): ViewportTransform {
  const scale = clamp(transform.scale, 1, 3);
  const maxPan = ((scale - 1) * 50);
  return {
    scale,
    panX: clamp(transform.panX, -maxPan, maxPan),
    panY: clamp(transform.panY, -maxPan, maxPan),
  };
}

export function screenPointToScene(
  point: PercentPoint,
  transform: ViewportTransform,
): PercentPoint {
  return {
    x: clamp(50 + ((point.x - 50 - transform.panX) / transform.scale), 0, 100),
    y: clamp(50 + ((point.y - 50 - transform.panY) / transform.scale), 0, 100),
  };
}

export function zoomViewportAt(
  transform: ViewportTransform,
  nextScale: number,
  anchor: PercentPoint = { x: 50, y: 50 },
  movedAnchor: PercentPoint = anchor,
): ViewportTransform {
  const sceneAnchor = screenPointToScene(anchor, transform);
  const scale = clamp(nextScale, 1, 3);
  return clampViewport({
    scale,
    panX: movedAnchor.x - 50 - (scale * (sceneAnchor.x - 50)),
    panY: movedAnchor.y - 50 - (scale * (sceneAnchor.y - 50)),
  });
}

export function panViewport(
  transform: ViewportTransform,
  deltaXPercent: number,
  deltaYPercent: number,
): ViewportTransform {
  return clampViewport({
    ...transform,
    panX: transform.panX + deltaXPercent,
    panY: transform.panY + deltaYPercent,
  });
}

export function clientPointToScene(
  client: { x: number; y: number },
  bounds: { left: number; top: number; width: number; height: number },
  transform: ViewportTransform,
): PercentPoint {
  const screenPoint = {
    x: ((client.x - bounds.left) / bounds.width) * 100,
    y: ((client.y - bounds.top) / bounds.height) * 100,
  };
  return screenPointToScene(screenPoint, transform);
}
