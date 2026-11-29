import {
  copyFile,
  mkdir,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, extname, join, relative } from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const sourceRoots = [
  join(root, 'outtakes'),
  join(root, '废片'),
  join(root, 'content', 'outtakes'),
  join(root, 'content', '废片'),
];
const outputRoot = join(root, 'public', 'assets', 'outtakes');
const responsiveOutputRoot = join(root, 'public', 'assets', 'responsive', 'outtakes');
const reportPath = join(root, 'public', 'data', 'outtake-review-report.json');
const generatedPath = join(root, 'src', 'generated-outtake-content.ts');

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const videoExtensions = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const editTemplates = [
  [
    { x: 0.28, y: 0.28, width: 0.085, height: 0.06, sourceOffset: [0.045, 0.012], flip: 'horizontal', visualClass: 'warning-lamp' },
    { x: 0.68, y: 0.5, width: 0.075, height: 0.052, sourceOffset: [-0.04, 0.018], flip: 'vertical', visualClass: 'amber-meter' },
    { x: 0.48, y: 0.76, width: 0.08, height: 0.048, sourceOffset: [0.035, -0.018], flip: 'horizontal', visualClass: 'screw-cap' },
  ],
  [
    { x: 0.2, y: 0.42, width: 0.072, height: 0.058, sourceOffset: [0.05, 0.018], flip: 'vertical', visualClass: 'left-status-pip' },
    { x: 0.76, y: 0.34, width: 0.09, height: 0.045, sourceOffset: [-0.045, 0.02], flip: 'horizontal', visualClass: 'belt-latch' },
    { x: 0.58, y: 0.82, width: 0.065, height: 0.052, sourceOffset: [-0.035, -0.02], flip: 'vertical', visualClass: 'ear-blue-beacon' },
  ],
  [
    { x: 0.34, y: 0.2, width: 0.08, height: 0.045, sourceOffset: [0.04, 0.018], flip: 'horizontal', visualClass: 'countdown-segment' },
    { x: 0.72, y: 0.62, width: 0.085, height: 0.05, sourceOffset: [-0.04, -0.02], flip: 'vertical', visualClass: 'chest-ring-green' },
    { x: 0.22, y: 0.78, width: 0.075, height: 0.055, sourceOffset: [0.045, -0.018], flip: 'horizontal', visualClass: 'scrap-stripe-yellow' },
  ],
];

const titleFromSlug = (slug) => slug.replaceAll(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const slugify = (value, fallback = 'outtake') => {
  const slug = value.toLowerCase().replaceAll(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
  return slug || fallback;
};
const videoMime = (file) => ({
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
}[extname(file).toLowerCase()] ?? 'video/mp4');

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(directory, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

async function findSourceGroups() {
  const groups = [];
  for (const sourceRoot of sourceRoots) {
    if (!(await exists(sourceRoot))) continue;
    const entries = await readdir(sourceRoot, { withFileTypes: true });
    const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => join(sourceRoot, entry.name));
    const directFiles = entries.filter((entry) => entry.isFile()).map((entry) => join(sourceRoot, entry.name));
    if (directFiles.some((file) => imageExtensions.has(extname(file).toLowerCase()) || videoExtensions.has(extname(file).toLowerCase()))) {
      groups.push({ slug: slugify(basename(sourceRoot), 'outtakes'), directory: sourceRoot, sourceRoot });
    }
    for (const directory of directories) {
      groups.push({
        slug: slugify(basename(directory), 'outtake'),
        directory,
        sourceRoot,
      });
    }
  }
  return groups.filter((group, index, all) => all.findIndex((item) => item.slug === group.slug) === index);
}

function selectOriginal(images) {
  return images.find((file) => /(^|[-_.])(original|source|reference|a)([-_.]|$)/i.test(basename(file)))
    ?? images[0];
}

async function featherMask(width, height) {
  const edge = Math.max(1, Math.round(Math.min(width, height) * 0.16));
  const innerWidth = Math.max(1, width - edge * 2);
  const innerHeight = Math.max(1, height - edge * 2);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="x" x1="0" x2="1"><stop offset="0" stop-color="black"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient><linearGradient id="y" y1="0" y2="1"><stop offset="0" stop-color="black"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient></defs><rect x="${edge}" y="0" width="${innerWidth}" height="${height}" fill="url(#x)"/><rect x="0" y="${edge}" width="${width}" height="${innerHeight}" fill="url(#y)"/></svg>`;
  return sharp(Buffer.from(svg)).greyscale().png().toBuffer();
}

function getPlacement(edit, width, height) {
  const patchWidth = Math.max(12, Math.round(width * edit.width));
  const patchHeight = Math.max(12, Math.round(height * edit.height));
  const targetX = Math.round(width * edit.x);
  const targetY = Math.round(height * edit.y);
  const sourceX = clamp(Math.round(targetX + edit.sourceOffset[0] * width), Math.round(patchWidth / 2), width - Math.round(patchWidth / 2));
  const sourceY = clamp(Math.round(targetY + edit.sourceOffset[1] * height), Math.round(patchHeight / 2), height - Math.round(patchHeight / 2));
  return {
    patchWidth,
    patchHeight,
    targetLeft: clamp(targetX - Math.round(patchWidth / 2), 0, width - patchWidth),
    targetTop: clamp(targetY - Math.round(patchHeight / 2), 0, height - patchHeight),
    sourceLeft: clamp(sourceX - Math.round(patchWidth / 2), 0, width - patchWidth),
    sourceTop: clamp(sourceY - Math.round(patchHeight / 2), 0, height - patchHeight),
  };
}

async function generateDifference(sourcePath, outputPath, edits) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Missing dimensions for ${sourcePath}`);
  const composites = [];
  for (const edit of edits) {
    const placement = getPlacement(edit, metadata.width, metadata.height);
    let patch = sharp(sourcePath).extract({
      left: placement.sourceLeft,
      top: placement.sourceTop,
      width: placement.patchWidth,
      height: placement.patchHeight,
    });
    if (edit.flip === 'horizontal') patch = patch.flop();
    if (edit.flip === 'vertical') patch = patch.flip();
    const patchBuffer = await patch.png().toBuffer();
    composites.push({
      input: await sharp(patchBuffer).joinChannel(await featherMask(placement.patchWidth, placement.patchHeight)).png().toBuffer(),
      left: placement.targetLeft,
      top: placement.targetTop,
    });
  }
  await mkdir(join(outputRoot), { recursive: true });
  await sharp(sourcePath).composite(composites).removeAlpha().png().toFile(outputPath);
}

async function generateResponsive(assetPath, assetName) {
  for (const width of [320, 640, 960]) {
    const stem = assetName.replace(/\.[^/.]+$/, '');
    const outputBase = join(responsiveOutputRoot, `${stem}-${width}`);
    await mkdir(dirname(outputBase), { recursive: true });
    await sharp(assetPath).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${outputBase}.webp`);
    await sharp(assetPath).resize({ width, withoutEnlargement: true }).avif({ quality: 48 }).toFile(`${outputBase}.avif`);
  }
}

async function buildGroup(group) {
  const files = await listFiles(group.directory);
  const images = files.filter((file) => imageExtensions.has(extname(file).toLowerCase()));
  const videos = files.filter((file) => videoExtensions.has(extname(file).toLowerCase()));
  if (!images.length || !videos.length) return null;

  const original = selectOriginal(images);
  const imageOutputDir = join(outputRoot, group.slug);
  await rm(imageOutputDir, { recursive: true, force: true });
  await mkdir(imageOutputDir, { recursive: true });

  const originalName = `outtake-${group.slug}-original.png`;
  const originalOutput = join(imageOutputDir, originalName);
  await sharp(original).png().toFile(originalOutput);
  await generateResponsive(originalOutput, `outtakes/${group.slug}/${originalName}`);

  const rounds = [];
  const reportVideos = [];
  for (const [index, video] of videos.entries()) {
    const roundNumber = index + 1;
    const roundId = `outtake-${group.slug}-r${String(roundNumber).padStart(2, '0')}`;
    const diffName = `outtake-${group.slug}-diff-r${String(roundNumber).padStart(2, '0')}.png`;
    const diffOutput = join(imageOutputDir, diffName);
    const edits = editTemplates[index % editTemplates.length];
    await generateDifference(original, diffOutput, edits);
    await generateResponsive(diffOutput, `outtakes/${group.slug}/${diffName}`);

    const videoName = `reward-${group.slug}-${String(roundNumber).padStart(2, '0')}${extname(video).toLowerCase()}`;
    const videoOutput = join(imageOutputDir, videoName);
    await copyFile(video, videoOutput);
    const caption = files.find((file) => basename(file, extname(file)) === basename(video, extname(video)) && extname(file).toLowerCase() === '.vtt');
    let captionName = '';
    if (caption) {
      captionName = `${basename(video, extname(video))}.vtt`;
      await copyFile(caption, join(imageOutputDir, captionName));
    }

    const imagePath = `outtakes/${group.slug}/${diffName}`;
    const referencePath = `outtakes/${group.slug}/${originalName}`;
    const rewardPath = `outtakes/${group.slug}/${videoName}`;
    const captionPath = captionName ? `outtakes/${group.slug}/${captionName}` : '';
    const differenceDefinitions = edits.map((edit, editIndex) => ({
      id: `auto-${roundNumber}-${editIndex + 1}`,
      label: `自动草稿差异 ${editIndex + 1}（需要审核）`,
      x: Math.round(edit.x * 100),
      y: Math.round(edit.y * 100),
      visualClass: edit.visualClass,
    }));

    rounds.push({
      key: roundId,
      shot: `OUT-${group.slug.toUpperCase()}-${String(roundNumber).padStart(2, '0')}`,
      title: `${titleFromSlug(group.slug)} · 废片 ${String(roundNumber).padStart(2, '0')}`,
      source: `${relative(root, original)} + ${relative(root, video)}`,
      originalPath: referencePath,
      diffPath: imagePath,
      rewardPath,
      captionPath,
      rewardMime: videoMime(video),
      differences: differenceDefinitions,
      roundNumber,
    });
    reportVideos.push({
      sourceVideo: relative(root, video),
      generatedRound: roundId,
      generatedDifferenceImage: relative(join(root, 'public'), diffOutput),
      rewardAsset: rewardPath,
      reviewRequired: true,
    });
  }
  return { ...group, original: relative(root, original), rounds, videos: reportVideos };
}

function renderGeneratedModule(groups) {
  const differenceRounds = {};
  const levels = [];
  for (const group of groups) {
    for (const round of group.rounds) {
      differenceRounds[round.key] = {
        title: round.title,
        instruction: '自动生成草稿：请先确认三处差异都清晰、合理且适合手机屏幕。',
        interactionHint: '这是自动生成的内部候选局。完成盲测和素材审核后，才应进入公开主线。',
        referenceImage: round.originalPath,
        image: round.diffPath,
        imageAlt: `${round.title} 自动差异草稿`,
        observation: { renderMode: 'object-cover', objectPosition: '50% 50%' },
        differences: round.differences,
      };
      levels.push({
        shot: round.shot,
        type: '自动草稿 · 受控找茬',
        eyebrow: '废片导入候选 · 待审核',
        title: round.title,
        brief: '本局由原始图片和废片视频自动生成，仅用于内部试玩和差异审核。',
        reward: round.rewardPath,
        captions: round.captionPath,
        rewardMime: round.rewardMime,
        rewardTitle: `${round.title} · 废片奖励`,
        rewardCopy: '完成这局找茬后观看对应的废片片段。',
        rewardVideoId: `OUTTAKE-${round.shot}`,
        source: round.source,
        hookImage: round.originalPath,
        hookAlt: `${round.title} 原始图片`,
        hookCopy: '请检查自动生成的三处差异是否足够清晰，并确认奖励视频内容对应本局。',
        visibility: 'internal_candidate',
        candidateAssetNote: '自动导入草稿：差异图、热点和奖励视频均需人工审核后，才可进入公开主线。',
        rounds: [{
          puzzleId: `MC-XHC-S01-E01-${round.shot}-R01`,
          mode: 'controlled_difference',
          differenceSet: round.key,
          difficulty: 1,
          targetCount: round.differences.length,
        }],
      });
    }
  }
  return `/* Generated by scripts/import-outtake-drafts.mjs. Do not edit by hand. */\nimport type { DifferenceRoundDefinition } from './difference-content';\nimport type { MissionShot } from './mainline-content';\n\nexport const OUTTAKE_DIFFERENCE_ROUNDS: Record<string, DifferenceRoundDefinition> = ${JSON.stringify(differenceRounds, null, 2)};\nexport const OUTTAKE_CANDIDATE_LEVELS: MissionShot[] = ${JSON.stringify(levels, null, 2)};\n`;
}

const groups = [];
  await rm(outputRoot, { recursive: true, force: true });
  await rm(responsiveOutputRoot, { recursive: true, force: true });
for (const group of await findSourceGroups()) {
  const built = await buildGroup(group);
  if (built) groups.push(built);
}

await mkdir(join(root, 'public', 'data'), { recursive: true });
await mkdir(join(root, 'src'), { recursive: true });
await writeFile(generatedPath, renderGeneratedModule(groups), 'utf8');
await writeFile(reportPath, JSON.stringify({
  generatedAt: new Date().toISOString(),
  status: groups.length ? 'drafts_ready_for_review' : 'no_outtake_sources_found',
  sourceDirectories: [...new Set(groups.map((group) => relative(root, group.sourceRoot ?? group.directory)))],
  groups: groups.map(({ slug, original, rounds, videos }) => ({ slug, original, roundCount: rounds.length, videos })),
  reviewRoute: '/internal-candidates',
  reviewRules: [
    '确认原图与自动生成 B 图构图一致。',
    '确认三处差异在 320px 手机屏幕上可辨认。',
    '确认热点坐标能点中差异且不会误触。',
    '确认奖励视频与该废片场次对应。',
  ],
}, null, 2), 'utf8');

console.log(groups.length
  ? `Imported ${groups.reduce((count, group) => count + group.rounds.length, 0)} outtake draft rounds from ${groups.length} source group(s).`
  : 'No outtake source groups found; generated an empty candidate set.');