import { DIFFERENCE_ROUNDS, type DifferenceRoundDefinition } from './difference-content';
import { OUTTAKE_CANDIDATE_LEVELS } from './generated-outtake-content';

export const EPISODE_ID = 'XHC-S01-E01';

export type RoundMode = 'controlled_difference' | 'director_choice' | 'sequence_order';

export type MissionRound = {
  puzzleId: string;
  mode: RoundMode;
  difficulty: number;
  targetCount: number;
  differenceSet?: string;
  sequenceSet?: string;
};

export type MissionShot = {
  shot: string;
  type: string;
  eyebrow: string;
  title: string;
  brief: string;
  reward: string;
  captions: string;
  rewardTitle: string;
  rewardCopy: string;
  rewardVideoId: string;
  rewardMime?: string;
  source: string;
  hookImage: string;
  sequenceImage?: string;
  hookAlt: string;
  hookCopy: string;
  rounds: MissionRound[];
  directorCandidates?: DirectorCandidate[];
  continuityContract?: readonly string[];
  visibility?: 'public' | 'internal_candidate';
  candidateAssetNote?: string;
};

export const LEVELS: MissionShot[] = [
  {
    shot: 'SH001',
    type: '受控找茬',
    eyebrow: '危机倒计时 · 观察任务',
    title: '最后一枚螺丝',
    brief: '两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。',
    reward: 'reward-sh004-v01.mp4',
    captions: 'reward-sh004-v01.vtt',
    rewardTitle: '熵逆仓启动',
    rewardCopy: '一枚螺丝，换来唯一的逃生机会。',
    rewardVideoId: 'XHC-S01-E01-SH001-CANDIDATE',
    source: 'REF-E01-SH001-FIRST-v03',
    hookImage: 'sh001-first-v03.png',
    hookAlt: '林见星在压缩区内抓住最后一枚螺丝',
    hookCopy: '倒计时只剩十秒。先看清林见星身边的装置，再开始质检。',
    rounds: [
      { puzzleId: 'MC-XHC-S01-E01-SH001-R01', mode: 'controlled_difference', differenceSet: 'sh001-r01', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-R02', mode: 'controlled_difference', differenceSet: 'sh001-r02', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-R03', mode: 'controlled_difference', differenceSet: 'sh001-r03', difficulty: 2, targetCount: 3 },
    ],
  },
  {
    shot: 'SH003',
    type: '导演选择',
    eyebrow: '连续性审查 · 选帧任务',
    title: '哪张才是醒来的螺丝？',
    brief: '合同要求：螺丝已摆脱链条，正面对林见星，主眼亮起蓝光。选出最符合下一镜的画面。',
    reward: 'reward-sh003.mp4',
    captions: 'reward-sh003.vtt',
    rewardTitle: '螺丝开口了',
    rewardCopy: '最低权限绑定完成。一个陌生声音改变了局面。',
    rewardVideoId: 'XHC-S01-E01-SH003-CANDIDATE',
    source: 'REF-E01-SH003 多版本候选',
    hookImage: 'sh003-first-v02.png',
    hookAlt: '林见星面对已经脱离链条并亮起主眼的螺丝',
    hookCopy: '被救出的螺丝第一次亮起主眼。确认它是否真的完成启动。',
    rounds: [
      { puzzleId: 'MC-XHC-S01-E01-SH003-R01', mode: 'director_choice', difficulty: 1, targetCount: 1 },
      { puzzleId: 'MC-XHC-S01-E01-SH003-R02', mode: 'controlled_difference', differenceSet: 'sh003-r02', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH003-R03', mode: 'controlled_difference', differenceSet: 'sh003-r03', difficulty: 2, targetCount: 3 },
    ],
  },
  {
    shot: 'SH005',
    type: '镜头排序',
    eyebrow: '警报升级 · 顺序任务',
    title: '把危机排回正确顺序',
    brief: '观察绿灯、广播和红灯扩散状态，按剧情真正发生的先后顺序恢复警报过程。',
    reward: 'reward-sh005.mp4',
    captions: 'reward-sh005.vtt',
    rewardTitle: '72 小时氧气危机',
    rewardCopy: '红灯亮起，整座废料场只剩三天。',
    rewardVideoId: 'XHC-S01-E01-SH005-CANDIDATE',
    source: 'REF-E01-SH005-ACTION-v03',
    hookImage: 'sh005-first-v03.png',
    hookAlt: '林见星站在废舰荒原，远处是氧气塔与灯海',
    hookCopy: '荒原灯海还没有全部转红。记住警报触发前的状态。',
    rounds: [
      { puzzleId: 'MC-XHC-S01-E01-SH005-R01', mode: 'controlled_difference', differenceSet: 'sh005-r01', difficulty: 2, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH005-R02', mode: 'controlled_difference', differenceSet: 'sh005-r02', difficulty: 2, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH005-R03', mode: 'sequence_order', difficulty: 2, targetCount: 1 },
    ],
  },
];

export const INTERNAL_CANDIDATE_LEVELS: MissionShot[] = [
  {
    shot: 'SH002',
    type: '镜头排序',
    eyebrow: '内部候选 · 液压缝脱险',
    title: '把脱险动作排回现场',
    brief: '候选合同：卡榫先卡住液压缝，林见星再拉住铁链让螺丝滚出压缩区，最后压缩墙闭合。',
    reward: 'reward-sh002-v01.mp4',
    captions: 'reward-sh002-v01.vtt',
    rewardTitle: '压缩墙合拢',
    rewardCopy: '卡榫只争取到几秒，但足够让螺丝滚出最后一道缝。',
    rewardVideoId: 'XHC-S01-E01-SH002-CANDIDATE-REWARD-V01',
    source: 'REF-E01-SH002-FIRST-v02 + ACTION-v04 + LAST-v06',
    hookImage: 'sh002-first-v02.png',
    sequenceImage: 'sh002-action-v04.png',
    hookAlt: '林见星与螺丝被困在压缩区，液压墙即将闭合',
    hookCopy: '不要先看结果。记住卡榫、铁链和闭合墙之间的先后关系。',
    visibility: 'internal_candidate',
    candidateAssetNote: '已导入 SH002 FIRST v02、ACTION v04、LAST v06 与候选奖励片；候选仍仅供内部验证，权利与盲测审核通过前不会进入公开主线。',
    rounds: [
      {
        puzzleId: 'MC-XHC-S01-E01-SH002-CANDIDATE-R01',
        mode: 'sequence_order',
        sequenceSet: 'sh002-r01',
        difficulty: 2,
        targetCount: 1,
      },
    ],
  },
  {
    shot: 'SH004',
    type: '受控找茬',
    eyebrow: '内部候选 · 墙后第一眼',
    title: '确认她看见了什么',
    brief: '候选合同：压缩墙已关闭，林见星转身第一次看到灰黄天空与废舰堆；找出 3 处低提示度异常。',
    reward: 'reward-sh001.mp4',
    captions: 'reward-sh001.vtt',
    rewardTitle: '墙外不是仓库',
    rewardCopy: '灰黄天空露出来了。她终于确认，这里不是自己熟悉的仓库。',
    rewardVideoId: 'XHC-S01-E01-SH004-CANDIDATE-REWARD-V01',
    source: 'REF-E01-SH004-FIRST-v02 + ACTION-v02 + LAST-v02',
    hookImage: 'sh004-first-v02.png',
    hookAlt: '林见星在废舰控制台旁回头，第一次看见墙外的天空',
    hookCopy: '墙已经在身后闭合。先确认她转身看到的空间，再扫描画面里的细小异常。',
    visibility: 'internal_candidate',
    candidateAssetNote: '已导入 SH004 FIRST v02、ACTION v02、LAST v02 与候选奖励片；候选仍仅供内部验证，权利与盲测审核通过前不会进入公开主线。',
    rounds: [
      {
        puzzleId: 'MC-XHC-S01-E01-SH004-CANDIDATE-R01',
        mode: 'controlled_difference',
        differenceSet: 'sh004-r01',
        difficulty: 2,
        targetCount: 3,
      },
    ],
  },
  {
    shot: 'SH001-V14',
    type: '受控找茬 · 新版本',
    eyebrow: 'E01 新素材候选 · 压缩仓',
    title: '最后一枚螺丝：新现场',
    brief: '使用 E01 新导入的 FIRST v14、ACTION v09、LAST v26 素材，完成设备异常、连续性和动作顺序复核。',
    reward: 'imported/xhc-s01-e01/sh001-reward.mp4',
    captions: 'reward-sh001.vtt',
    rewardTitle: '投入口开启',
    rewardCopy: '倒计时归零前，最后一枚螺丝终于进入投入口。',
    rewardVideoId: 'XHC-S01-E01-SH001-IMPORTED-V14',
    source: 'REF-E01-SH001-FIRST-v14 + ACTION-v09 + LAST-v26',
    hookImage: 'e01-v14-sh001-first.png',
    sequenceImage: 'e01-v14-sh001-action.png',
    hookAlt: '林见星在压缩仓投入口前检查螺丝',
    hookCopy: '这是 E01 的新版本现场。先记住倒计时、投入口和她手里的最后一枚螺丝。',
    continuityContract: ['倒计时从 10 秒推进到 6 秒', '螺丝从手中进入投入口', '出口提示在终态亮起'],
    directorCandidates: [
      { id: 'A', image: 'e01-v14-sh001-first.png', sha256: 'e750b907b9e11fe17a29c106bbfb1f70b1d7785d24d4b6399866ed220121394b', label: '倒计时 10 秒，螺丝仍在手中', correct: false },
      { id: 'B', image: 'e01-v14-sh001-action.png', sha256: '50c0ca1097db8a31c982a72b898092cedf203f57be11500a3dd534392044b4b4', label: '动作板混入多个时间点', correct: false },
      { id: 'C', image: 'e01-v14-sh001-last.png', sha256: '905eb09751753a9c09df9bc089b69089718b198e9600032402804dfce09d4137', label: '倒计时 6 秒，投入口进入终态', correct: true },
    ],
    visibility: 'internal_candidate',
    candidateAssetNote: 'E01 新素材试跑包：SH001 FIRST v14、ACTION v09、LAST v26 与设备/环境/身份参考素材。当前只进入内部候选试玩，不覆盖原 SH001 主线。',
    rounds: [
      { puzzleId: 'MC-XHC-S01-E01-SH001-IMPORTED-R01', mode: 'controlled_difference', differenceSet: 'e01-v14-sh001-r01', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-IMPORTED-R02', mode: 'director_choice', difficulty: 1, targetCount: 1 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-IMPORTED-R03', mode: 'controlled_difference', differenceSet: 'e01-v14-sh001-r02', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-IMPORTED-R04', mode: 'sequence_order', sequenceSet: 'e01-v14-sh001-sequence', difficulty: 1, targetCount: 1 },
      { puzzleId: 'MC-XHC-S01-E01-SH001-IMPORTED-R05', mode: 'controlled_difference', differenceSet: 'e01-v14-sh001-r03', difficulty: 2, targetCount: 3 },
    ],
  },
  {
    shot: 'SH002-V02',
    type: '受控找茬 · 新版本',
    eyebrow: 'E01 新素材候选 · 液压缝',
    title: '螺丝脱困：新现场',
    brief: '使用 E01 新导入的 SH002 FIRST v02、ACTION v08、LAST v19 素材，复核机器人状态与脱困时间线。',
    reward: 'imported/xhc-s01-e01/sh002-reward.mp4',
    captions: 'reward-sh002-v01.vtt',
    rewardTitle: '门外的空气',
    rewardCopy: '压缩墙打开，林见星和螺丝终于看见废舰外的光。',
    rewardVideoId: 'XHC-S01-E01-SH002-IMPORTED-V02',
    source: 'REF-E01-SH002-FIRST-v02 + ACTION-v08 + LAST-v19',
    hookImage: 'e01-v02-sh002-first.png',
    sequenceImage: 'e01-v02-sh002-action.png',
    hookAlt: '林见星和螺丝在液压缝旁准备脱困',
    hookCopy: '注意螺丝的双眼、液压墙锁扣和她脚边的铁链，再开始复核。',
    continuityContract: ['螺丝仍被铁链牵制', '林见星先打开液压墙', '最后两者一起离开压缩区'],
    directorCandidates: [
      { id: 'A', image: 'e01-v02-sh002-first.png', sha256: '25d7db3cfff2deaa419b47eb82e4f68f1dc80402341510e4a259b7bf2c032043', label: '液压墙未开，铁链仍然牵制螺丝', correct: false },
      { id: 'B', image: 'e01-v02-sh002-action.png', sha256: '3138fc6dc2f027450a9240ea8d2d77dcfdb132254cfc7cbb94354df8658e9562', label: '动作板包含多个阶段，不能作为终态', correct: false },
      { id: 'C', image: 'e01-v02-sh002-last.png', sha256: '269ead85c9e187be27368cefb284612d7c650ccc45aaa8902e2bb1f8d04cc732', label: '液压墙打开，两者已进入出口', correct: true },
    ],
    visibility: 'internal_candidate',
    candidateAssetNote: 'E01 新素材试跑包：SH002 FIRST v02、ACTION v08、LAST v19 与环境/身份参考素材。当前只进入内部候选试玩，不覆盖原 SH002 主线。',
    rounds: [
      { puzzleId: 'MC-XHC-S01-E01-SH002-IMPORTED-R01', mode: 'controlled_difference', differenceSet: 'e01-v02-sh002-r01', difficulty: 1, targetCount: 3 },
      { puzzleId: 'MC-XHC-S01-E01-SH002-IMPORTED-R02', mode: 'director_choice', difficulty: 1, targetCount: 1 },
      { puzzleId: 'MC-XHC-S01-E01-SH002-IMPORTED-R03', mode: 'sequence_order', sequenceSet: 'e01-v02-sh002-sequence', difficulty: 1, targetCount: 1 },
      { puzzleId: 'MC-XHC-S01-E01-SH002-IMPORTED-R04', mode: 'controlled_difference', differenceSet: 'e01-v02-sh002-r02', difficulty: 2, targetCount: 3 },
    ],
  },
  ...OUTTAKE_CANDIDATE_LEVELS,
];

function sceneNumberForShot(shot: MissionShot) {
  const match = `${shot.shot} ${shot.source}`.match(/(?:^|[^A-Z])SH(\d+)/i);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function shotVariantRank(shot: MissionShot) {
  if (/^SH\d+$/i.test(shot.shot)) return 0;
  if (/^SH\d+-V/i.test(shot.shot)) return 1;
  if (/^OUT-/i.test(shot.shot)) return 2;
  return 3;
}

/**
 * Public mission content is the stable mainline plus approved internal candidates.
 * Candidates are ordered by their scene number, then placed after the base scene
 * or alongside other versions of that same scene.
 */
export function buildPublishedLevels(reviewStatuses: Record<string, string>) {
  const approvedCandidates = INTERNAL_CANDIDATE_LEVELS
    .filter((shot) => shot.visibility === 'internal_candidate' && reviewStatuses[shot.shot] === 'approved')
    .map((shot) => ({
      ...shot,
      visibility: 'public' as const,
      candidateAssetNote: undefined,
    }));
  return [...LEVELS, ...approvedCandidates]
    .sort((left, right) => {
      const sceneDelta = sceneNumberForShot(left) - sceneNumberForShot(right);
      if (sceneDelta !== 0) return sceneDelta;
      const variantDelta = shotVariantRank(left) - shotVariantRank(right);
      if (variantDelta !== 0) return variantDelta;
      return left.shot.localeCompare(right.shot, 'en');
    });
}

export type DirectorCandidate = {
  id: 'A' | 'B' | 'C';
  image: string;
  sha256: string;
  label: string;
  correct: boolean;
};

export const CONTINUITY_CONTRACT = ['螺丝已摆脱链条', '螺丝正面对林见星', '蓝色主眼已经亮起'] as const;

export const DIRECTOR_CANDIDATES: DirectorCandidate[] = [
  { id: 'A', image: 'sh003-first-v03.png', sha256: 'adba2576df9ee59010110c23ef8092f5cfabe3719c6dee6b2611701def583b0b', label: '链条仍在，主眼未亮', correct: false },
  { id: 'B', image: 'sh003-first-v02.png', sha256: 'ea224f0b378a7838b268704cd57b90f50ecff67ced828a4b2f935b2611b5f312', label: '已脱困，蓝色主眼亮起', correct: true },
  { id: 'C', image: 'sh003-last-v03.png', sha256: '58def3f3d5a6ad31dfa24e109d5329cbd54d2b75131de1b930ca355835dbf5e5', label: '链条未解除，动作方向不符', correct: false },
];

export type SequenceTile = {
  id: number;
  order: number;
  time: string;
  phase: string;
  label: string;
  position: string;
};

export const SEQUENCE_TILES: SequenceTile[] = [
  { id: 0, order: 0, time: '0.0 秒', phase: '起始', label: '氧气灯仍为绿色，警报尚未触发', position: '0% 0%' },
  { id: 1, order: 1, time: '2.2 秒', phase: '广播', label: '广播宣布氧气塔将在 72 小时后关闭', position: '100% 0%' },
  { id: 2, order: 2, time: '6.4 秒', phase: '变化', label: '氧气灯由远到近分区转红', position: '0% 100%' },
  { id: 3, order: 3, time: '10.0 秒', phase: '终态', label: '灯海全部转红，林见星决定盘库存', position: '100% 100%' },
];

export const ORDERED_SEQUENCE_IDS = [0, 1, 2, 3];
export const SHUFFLED_SEQUENCE_IDS = [2, 0, 3, 1];

export type SequencePuzzle = {
  tiles: SequenceTile[];
  orderedIds: number[];
  shuffledIds: number[];
};

export const SEQUENCE_PUZZLES: Record<string, SequencePuzzle> = {
  'sh002-r01': {
    tiles: [
      { id: 0, order: 0, time: '0.0 秒', phase: '卡榫抬起', label: '液压缝开始闭合，林见星抬起卡榫', position: '0% 0%' },
      { id: 1, order: 1, time: '1.8 秒', phase: '缝隙停住', label: '卡榫卡住液压缝，压缩墙暂时停住', position: '100% 0%' },
      { id: 2, order: 2, time: '4.6 秒', phase: '拉住铁链', label: '她拉住铁链，螺丝滚出压缩区', position: '0% 100%' },
      { id: 3, order: 3, time: '8.2 秒', phase: '墙体闭合', label: '压缩墙在身后闭合，脱险动作完成', position: '100% 100%' },
    ],
    orderedIds: [0, 1, 2, 3],
    shuffledIds: [2, 0, 3, 1],
  },
  'e01-v14-sh001-sequence': {
    tiles: [
      { id: 0, order: 0, time: '10 秒', phase: '持螺丝', label: '倒计时 10 秒，她把最后一枚螺丝举到投入口', position: '0% 0%' },
      { id: 1, order: 1, time: '9 秒', phase: '开始旋入', label: '倒计时变为 9 秒，螺丝开始进入中心槽位', position: '100% 0%' },
      { id: 2, order: 2, time: '9 秒', phase: '投入口启动', label: '投入口启动，中心装置亮起并锁定螺丝', position: '0% 100%' },
      { id: 3, order: 3, time: '6 秒', phase: '出口终态', label: '倒计时变为 6 秒，出口提示切换为终态', position: '100% 100%' },
    ],
    orderedIds: [0, 1, 2, 3],
    shuffledIds: [2, 0, 3, 1],
  },
  'e01-v02-sh002-sequence': {
    tiles: [
      { id: 0, order: 0, time: '6 秒', phase: '抓住卡扣', label: '林见星抓住墙侧卡扣，螺丝仍被铁链牵制', position: '0% 0%' },
      { id: 1, order: 1, time: '6 秒', phase: '开启液压墙', label: '她拉开液压锁，压缩墙开始上升', position: '100% 0%' },
      { id: 2, order: 2, time: '1 秒', phase: '带出螺丝', label: '墙体打开，她拉住铁链把螺丝带向出口', position: '0% 100%' },
      { id: 3, order: 3, time: '0 秒', phase: '完成脱困', label: '出口打开，两者一起离开压缩区', position: '100% 100%' },
    ],
    orderedIds: [0, 1, 2, 3],
    shuffledIds: [2, 0, 3, 1],
  },
};

export function sequencePuzzleFor(round: MissionRound | undefined): SequencePuzzle {
  return (round?.sequenceSet ? SEQUENCE_PUZZLES[round.sequenceSet] : undefined)
    ?? {
      tiles: SEQUENCE_TILES,
      orderedIds: ORDERED_SEQUENCE_IDS,
      shuffledIds: SHUFFLED_SEQUENCE_IDS,
    };
}

export const ROUND_TIME_SECONDS = 30;
export const MISTAKE_PENALTY_SECONDS = 3;
export const HINT_PENALTY_SECONDS = 3;

export const assetUrl = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`;

export function currentDifference(round: MissionRound | undefined): DifferenceRoundDefinition | null {
  return round?.mode === 'controlled_difference' && round.differenceSet
    ? DIFFERENCE_ROUNDS[round.differenceSet] ?? null
    : null;
}

export function normalizeSequence(value: unknown, validIds = ORDERED_SEQUENCE_IDS): number[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set(validIds);
  const seen = new Set<number>();
  return value.filter((item): item is number => {
    if (typeof item !== 'number' || !Number.isInteger(item) || !valid.has(item) || seen.has(item)) return false;
    seen.add(item);
    return true;
  });
}

export function evaluateSequence(value: unknown, orderedIds = ORDERED_SEQUENCE_IDS) {
  const sequence = normalizeSequence(value, orderedIds);
  const firstMismatch = sequence.findIndex((tile, index) => tile !== orderedIds[index]);
  return {
    correct: sequence.length === orderedIds.length && firstMismatch === -1,
    retained: sequence.slice(0, firstMismatch < 0 ? sequence.length : firstMismatch),
  };
}

export function nextHintSequence(value: unknown, orderedIds = ORDERED_SEQUENCE_IDS): number[] {
  const sequence = normalizeSequence(value, orderedIds);
  const isPrefix = sequence.every((tile, index) => tile === orderedIds[index]);
  const base = isPrefix ? sequence : [];
  if (base.length >= orderedIds.length) return base;
  return [...base, orderedIds[base.length]];
}