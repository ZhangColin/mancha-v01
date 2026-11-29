export type PolygonPoint = readonly [number, number];

export function polygonHotspotStyle(points: readonly PolygonPoint[]) {
  if (points.length < 3) throw new Error("A polygon hotspot needs at least three points");
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const right = Math.max(...xs);
  const bottom = Math.max(...ys);
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) throw new Error("Polygon hotspot has no area");

  const clipPath = points.map(([x, y]) => (
    `${(((x - left) / width) * 100).toFixed(2)}% ${(((y - top) / height) * 100).toFixed(2)}%`
  )).join(", ");

  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${width}%`,
    height: `${height}%`,
    margin: 0,
    clipPath: `polygon(${clipPath})`,
  };
}
