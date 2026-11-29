export type ImageLoadMetric = {
  assetName: string;
  source: string;
  kind: string;
  durationMs: number | null;
  transferSizeBytes: number | null;
  decoded: boolean;
};

const IMAGE_LOAD_EVENT = 'mancha:image-load';

function findResourceTiming(source: string) {
  if (typeof performance === 'undefined') return undefined;
  const entries = performance.getEntriesByName(source, 'resource');
  return entries.at(-1) as PerformanceResourceTiming | undefined;
}

export function recordImageLoad(
  assetName: string,
  source: string,
  kind: string,
  decoded: boolean,
) {
  const timing = findResourceTiming(source);
  const metric: ImageLoadMetric = {
    assetName,
    source,
    kind,
    durationMs: timing ? Math.round(timing.duration) : null,
    transferSizeBytes: timing?.transferSize || null,
    decoded,
  };

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ImageLoadMetric>(IMAGE_LOAD_EVENT, { detail: metric }));
  }
  if (import.meta.env.DEV) {
    console.debug('[mancha:image-load]', metric);
  }
}

export function getImageLoadEventName() {
  return IMAGE_LOAD_EVENT;
}