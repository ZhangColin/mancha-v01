import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const assetsDir = join(root, 'public', 'assets');

// These are intentionally local texture/shape edits. They copy pixels from the
// same source image rather than changing hue, saturation, brightness, or contrast.
const variants = [
  {
    source: 'sh001-first-v03.png',
    output: 'sh001-first-v03-diff-r01.png',
    renderMode: 'object-cover',
    objectPositionY: 0.48,
    edits: [
      { x: 60, y: 31, size: [0.1, 0.075], sourceOffset: [-0.035, 0.02], flip: 'horizontal', mark: 'ear-piece', markScale: 1.3 },
      { x: 69, y: 65, size: [0.1, 0.06], sourceOffset: [0.035, 0.015], mark: 'gauge-notch', markScale: 1.3 },
      { x: 60, y: 72, size: [0.09, 0.065], sourceOffset: [0.06, -0.018], flip: 'vertical', mark: 'screw-slot', markScale: 1.35 },
    ],
  },
  {
    source: 'sh001-first-v03.png',
    output: 'sh001-first-v03-diff-r02.png',
    renderMode: 'object-cover',
    objectPositionY: 0.2,
    edits: [
      { x: 52, y: 18, size: [0.075, 0.028], sourceOffset: [0.035, 0.012], flip: 'horizontal' },
      { x: 21, y: 63, size: [0.04, 0.04], sourceOffset: [0.045, 0.025] },
      { x: 61, y: 82, size: [0.038, 0.034], sourceOffset: [-0.035, -0.025], flip: 'horizontal' },
    ],
  },
  {
    source: 'sh001-first-v03.png',
    output: 'sh001-first-v03-diff-r03.png',
    renderMode: 'object-cover',
    objectPositionY: 0.78,
    edits: [
      { x: 62, y: 37, size: [0.052, 0.04], sourceOffset: [0.045, 0.02], flip: 'horizontal' },
      { x: 70, y: 51, size: [0.075, 0.028], sourceOffset: [-0.04, 0.015] },
      { x: 52, y: 84, size: [0.065, 0.026], sourceOffset: [0.035, -0.018], flip: 'vertical' },
    ],
  },
  {
    source: 'sh003-first-v02.png',
    output: 'sh003-first-v02-diff-r02.png',
    renderMode: 'object-cover',
    objectPositionY: 0.46,
    edits: [
      { x: 80, y: 74, size: [0.052, 0.052], sourceOffset: [-0.045, -0.02], flip: 'horizontal' },
      { x: 90, y: 50, size: [0.034, 0.038], sourceOffset: [-0.055, 0.025], flip: 'vertical' },
      { x: 38, y: 66, size: [0.052, 0.04], sourceOffset: [0.05, 0.018] },
    ],
  },
  {
    source: 'sh003-first-v02.png',
    output: 'sh003-first-v02-diff-r03.png',
    renderMode: 'object-cover',
    objectPositionY: 0.7,
    edits: [
      { x: 8, y: 31, size: [0.05, 0.034], sourceOffset: [0.055, 0.02], flip: 'horizontal' },
      { x: 84, y: 74, size: [0.055, 0.052], sourceOffset: [-0.05, -0.025], flip: 'vertical' },
      { x: 52, y: 92, size: [0.085, 0.022], sourceOffset: [0.035, -0.025] },
    ],
  },
  {
    source: 'sh005-action-v03.png',
    output: 'sh005-action-v03-diff-r01.png',
    renderMode: 'background-crop',
    displayedCrop: 'left',
    edits: [
      { x: 61, y: 42, size: [0.042, 0.034], sourceOffset: [-0.04, 0.018], flip: 'horizontal' },
      { x: 7, y: 27, size: [0.05, 0.028], sourceOffset: [0.045, 0.018] },
      { x: 83, y: 20, size: [0.065, 0.045], sourceOffset: [-0.06, 0.025], flip: 'vertical' },
    ],
  },
  {
    source: 'sh005-action-v03.png',
    output: 'sh005-action-v03-diff-r02.png',
    renderMode: 'background-crop',
    displayedCrop: 'right',
    edits: [
      { x: 55, y: 48, size: [0.07, 0.026], sourceOffset: [0.045, 0.02], flip: 'horizontal' },
      { x: 51, y: 78, size: [0.04, 0.045], sourceOffset: [-0.045, -0.02], flip: 'vertical' },
      { x: 82, y: 70, size: [0.065, 0.04], sourceOffset: [-0.045, 0.02] },
    ],
  },
  {
    source: 'sh004-last-v02.png',
    output: 'sh004-last-v02-diff-r01.png',
    renderMode: 'object-cover',
    objectPositionY: 0.54,
    edits: [
      { x: 76, y: 18, size: [0.065, 0.04], sourceOffset: [-0.05, 0.025], flip: 'horizontal' },
      { x: 63, y: 61, size: [0.05, 0.05], sourceOffset: [0.05, -0.02], flip: 'vertical' },
      { x: 87, y: 76, size: [0.07, 0.035], sourceOffset: [-0.055, -0.02], flip: 'horizontal' },
    ],
  },
  {
    source: 'e01-v14-sh001-first.png',
    output: 'e01-v14-sh001-first-diff-r01.png',
    renderMode: 'object-cover',
    objectPositionY: 0.5,
    edits: [
      { x: 50, y: 20, size: [0.07, 0.04], sourceOffset: [0.04, 0.02], mark: 'gauge-notch' },
      { x: 60, y: 41, size: [0.06, 0.05], sourceOffset: [-0.035, 0.02], flip: 'horizontal', mark: 'ear-piece' },
      { x: 51, y: 82, size: [0.07, 0.05], sourceOffset: [0.045, -0.02], flip: 'vertical', mark: 'screw-slot' },
    ],
  },
  {
    source: 'e01-v14-sh001-first.png',
    output: 'e01-v14-sh001-first-diff-r02.png',
    renderMode: 'object-cover',
    objectPositionY: 0.28,
    edits: [
      { x: 16, y: 10, size: [0.055, 0.04], sourceOffset: [0.04, 0.02], flip: 'horizontal', mark: 'warning-lamp' },
      { x: 84, y: 61, size: [0.06, 0.05], sourceOffset: [-0.04, 0.015], mark: 'gauge-notch' },
      { x: 50, y: 76, size: [0.06, 0.04], sourceOffset: [0.04, -0.015], flip: 'vertical', mark: 'screw-slot' },
    ],
  },
  {
    source: 'e01-v14-sh001-first.png',
    output: 'e01-v14-sh001-first-diff-r03.png',
    renderMode: 'object-cover',
    objectPositionY: 0.72,
    edits: [
      { x: 51, y: 59, size: [0.065, 0.05], sourceOffset: [-0.035, 0.02], flip: 'horizontal', mark: 'screw-slot' },
      { x: 50, y: 82, size: [0.08, 0.05], sourceOffset: [0.03, -0.02], mark: 'gauge-notch' },
      { x: 86, y: 79, size: [0.055, 0.04], sourceOffset: [-0.04, 0.02], flip: 'horizontal', mark: 'warning-lamp' },
    ],
  },
  {
    source: 'e01-v02-sh002-first.png',
    output: 'e01-v02-sh002-first-diff-r01.png',
    renderMode: 'object-cover',
    objectPositionY: 0.5,
    edits: [
      { x: 25, y: 70, size: [0.065, 0.05], sourceOffset: [0.04, 0.02], flip: 'horizontal', mark: 'ear-piece' },
      { x: 29, y: 34, size: [0.07, 0.04], sourceOffset: [0.04, 0.018], mark: 'gauge-notch' },
      { x: 85, y: 45, size: [0.055, 0.045], sourceOffset: [-0.04, 0.02], flip: 'vertical', mark: 'warning-lamp' },
    ],
  },
  {
    source: 'e01-v02-sh002-first.png',
    output: 'e01-v02-sh002-first-diff-r02.png',
    renderMode: 'object-cover',
    objectPositionY: 0.63,
    edits: [
      { x: 36, y: 70, size: [0.06, 0.05], sourceOffset: [-0.04, 0.018], flip: 'horizontal', mark: 'ear-piece' },
      { x: 74, y: 61, size: [0.065, 0.045], sourceOffset: [0.035, -0.02], mark: 'screw-slot' },
      { x: 31, y: 83, size: [0.07, 0.04], sourceOffset: [0.04, -0.015], flip: 'vertical', mark: 'gauge-notch' },
    ],
  },
];

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

async function featherMask(width, height) {
  const svg = Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="fade" cx="50%" cy="50%" r="58%">
          <stop offset="0%" stop-color="white" stop-opacity=".95"/>
          <stop offset="48%" stop-color="white" stop-opacity=".82"/>
          <stop offset="76%" stop-color="white" stop-opacity=".34"/>
          <stop offset="100%" stop-color="black" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#fade)"/>
    </svg>
  `);
  return sharp(svg).png().toBuffer();
}

function structuralMark(mark, width, height, scale = 1) {
  const cx = width / 2;
  const cy = height / 2;
  const stroke = Math.max(3, Math.round(Math.min(width, height) * 0.1 * scale));
  const svgByMark = {
    'ear-piece': `
      <circle cx="${cx}" cy="${cy}" r="${Math.min(width, height) * .2 * scale}" fill="#191716" fill-opacity=".9"/>
      <path d="M ${cx - width * 0.13 * scale} ${cy + height * 0.08 * scale} L ${cx + width * 0.13 * scale} ${cy - height * 0.08 * scale}"
        fill="none" stroke="#c1aa92" stroke-opacity=".88" stroke-width="${Math.max(2, Math.round(stroke * .42))}" stroke-linecap="round"/>`,
    'gauge-notch': `
      <rect x="${cx - width * 0.25 * scale}" y="${cy - height * 0.08 * scale}" width="${width * 0.5 * scale}" height="${Math.max(5, height * 0.16 * scale)}"
        rx="${height * 0.08 * scale}" fill="#0b1419" fill-opacity=".92"/>
      <path d="M ${cx - width * 0.2 * scale} ${cy + height * 0.14 * scale} L ${cx + width * 0.2 * scale} ${cy + height * 0.14 * scale}"
        fill="none" stroke="#9fc5ce" stroke-opacity=".9" stroke-width="${Math.max(2, Math.round(stroke * .45))}" stroke-linecap="round"/>`,
    'screw-slot': `
      <ellipse cx="${cx}" cy="${cy}" rx="${width * 0.27 * scale}" ry="${height * 0.2 * scale}" fill="#191716" fill-opacity=".96"/>
      <path d="M ${cx - width * 0.2 * scale} ${cy + height * 0.1 * scale} L ${cx + width * 0.2 * scale} ${cy - height * 0.1 * scale}"
        fill="none" stroke="#d2c3b4" stroke-opacity=".95" stroke-width="${Math.max(3, Math.round(stroke * .55))}" stroke-linecap="round"/>`,
  };
  if (!svgByMark[mark]) return null;
  return Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      ${svgByMark[mark]}
    </svg>
  `);
}

function cropCenter(edit, width, height) {
  const [patchWidthRatio, patchHeightRatio] = edit.size;
  const patchWidth = Math.max(8, Math.round(width * patchWidthRatio));
  const patchHeight = Math.max(8, Math.round(height * patchHeightRatio));
  const displayedX = edit.x / 100;
  const sourceX = edit.displayedCrop === 'right'
    ? 0.5 + displayedX / 2
    : edit.displayedCrop === 'left'
      ? displayedX / 2
      : displayedX;
  const targetX = Math.round(sourceX * width);
  // The hotspot coordinates are percentages of the visible panel, while the
  // source image can be vertically cropped by object-fit: cover. Use the
  // midpoint between the supported mobile (2:3) and desktop (3:4) panels so
  // the same local edit remains inside the hit area at both breakpoints.
  const panelAspect = 0.708;
  const sourceAspect = width / height;
  const renderedWidthFactor = edit.renderMode === 'background-crop' ? 2 : 1;
  const visibleSourceHeight = Math.min(1, sourceAspect / (panelAspect * renderedWidthFactor));
  const topCrop = edit.renderMode === 'object-cover'
    ? (1 - visibleSourceHeight) * (edit.objectPositionY ?? 0.5)
    : 0;
  const targetY = Math.round((topCrop + (edit.y / 100) * visibleSourceHeight) * height);
  // Use the hotspot's own texture as the donor. Mirroring that local patch
  // changes an edge, slot, scratch, or pointer direction without introducing
  // a distant color/lighting patch.
  const [sourceOffsetX, sourceOffsetY] = edit.sourceOffset ?? [0, 0];
  const sourceXCenter = Math.round(sourceX * width + sourceOffsetX * width);
  const sourceYCenter = Math.round((topCrop + (edit.y / 100) * visibleSourceHeight) * height + sourceOffsetY * height);
  return {
    patchWidth,
    patchHeight,
    targetLeft: clamp(targetX - Math.round(patchWidth / 2), 0, width - patchWidth),
    targetTop: clamp(targetY - Math.round(patchHeight / 2), 0, height - patchHeight),
    sourceLeft: clamp(sourceXCenter - Math.round(patchWidth / 2), 0, width - patchWidth),
    sourceTop: clamp(sourceYCenter - Math.round(patchHeight / 2), 0, height - patchHeight),
  };
}

async function generateVariant(variant) {
  const sourcePath = join(assetsDir, variant.source);
  const outputPath = join(assetsDir, variant.output);
  const source = sharp(sourcePath);
  const metadata = await source.metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Missing dimensions for ${variant.source}`);
  const composites = [];

  for (const edit of variant.edits) {
    const placement = cropCenter({
      ...edit,
      displayedCrop: variant.displayedCrop,
      renderMode: variant.renderMode,
      objectPositionY: variant.objectPositionY,
    }, metadata.width, metadata.height);
    let patch = sharp(sourcePath).extract({
      left: placement.sourceLeft,
      top: placement.sourceTop,
      width: placement.patchWidth,
      height: placement.patchHeight,
    });
    if (edit.flip === 'horizontal') patch = patch.flop();
    if (edit.flip === 'vertical') patch = patch.flip();
    if (!edit.flip) patch = patch.flop();
    const patchBuffer = await patch.png().toBuffer();
    const mask = await featherMask(placement.patchWidth, placement.patchHeight);
    composites.push({
      input: await sharp(patchBuffer).joinChannel(mask).png().toBuffer(),
      left: placement.targetLeft,
      top: placement.targetTop,
    });
    const mark = structuralMark(edit.mark, placement.patchWidth, placement.patchHeight, edit.markScale);
    if (mark) {
      composites.push({
        input: mark,
        left: placement.targetLeft,
        top: placement.targetTop,
      });
    }
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await source.composite(composites).removeAlpha().png().toFile(outputPath);
  console.log(`Generated ${variant.output}`);
}

await Promise.all(variants.map(generateVariant));