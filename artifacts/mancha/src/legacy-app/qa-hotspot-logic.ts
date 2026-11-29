import { polygonHotspotStyle, type PolygonPoint } from "./hotspot-logic.ts";

export type QaRegisteredHotspot = {
  x: number;
  y: number;
  shape: "circle" | "polygon";
  radius?: number;
  points?: readonly PolygonPoint[];
};

export function qaRegisteredHotspotStyle(
  hotspot: QaRegisteredHotspot,
  hitTargetCssPx: number,
) {
  const targetSize = Number.isFinite(hitTargetCssPx) && hitTargetCssPx > 0
    ? hitTargetCssPx
    : 52;

  if (hotspot.shape === "polygon" && hotspot.points && hotspot.points.length >= 3) {
    return {
      ...polygonHotspotStyle(hotspot.points.map(([x, y]) => [x * 100, y * 100])),
      minWidth: `${targetSize}px`,
      minHeight: `${targetSize}px`,
    };
  }

  return {
    left: `${hotspot.x * 100}%`,
    top: `${hotspot.y * 100}%`,
    width: `${targetSize}px`,
    height: `${targetSize}px`,
    margin: 0,
    transform: "translate(-50%, -50%)",
  };
}
