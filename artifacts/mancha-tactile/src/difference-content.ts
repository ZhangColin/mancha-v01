import { OUTTAKE_DIFFERENCE_ROUNDS } from './generated-outtake-content';

export type ObservationWindow = {
  renderMode: 'object-cover' | 'background-crop';
  objectPosition?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
};

export type DifferenceDefinition = {
  id: string;
  label: string;
  x: number;
  y: number;
  visualClass: string;
  polygon?: readonly [number, number][];
};

export type DifferenceRoundDefinition = {
  title: string;
  instruction: string;
  interactionHint: string;
  referenceImage?: string;
  image?: string;
  imageAlt?: string;
  observation: ObservationWindow;
  differences: DifferenceDefinition[];
};

export const DIFFERENCE_INTERACTION_HINT = 'A 参考图与 B 检查图始终同步移动、缩放；只在 B 检查图点按异常。拖动浏览不会扣时，轻点空白会先提示。';

export const OBSERVATION_WINDOWS: Record<string, ObservationWindow> = {
  'sh001-r01': { renderMode: 'object-cover', objectPosition: '50% 48%' },
  'sh001-r02': { renderMode: 'object-cover', objectPosition: '50% 20%' },
  'sh001-r03': { renderMode: 'object-cover', objectPosition: '50% 78%' },
  'sh003-r02': { renderMode: 'object-cover', objectPosition: '50% 46%' },
  'sh003-r03': { renderMode: 'object-cover', objectPosition: '50% 70%' },
  'sh005-r01': {
    renderMode: 'background-crop',
    backgroundSize: '200% auto',
    backgroundPosition: '0% 0%',
  },
  'sh005-r02': {
    renderMode: 'background-crop',
    backgroundSize: '200% auto',
    backgroundPosition: '100% 0%',
  },
};

export const DIFFERENCE_ROUNDS: Record<string, DifferenceRoundDefinition> = {
  'sh001-r01': {
    title: '设备局部复核',
    instruction: '先看右上设备，再扫仪表和下方螺帽。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh001-first-v03.png',
    image: 'sh001-first-v03-diff-r01.png',
    observation: OBSERVATION_WINDOWS['sh001-r01'],
    differences: [
      { id: 'lamp', label: '人物耳侧通讯器的反光方向反了', x: 60, y: 31, visualClass: 'warning-lamp' },
      { id: 'meter', label: '工具盒蓝色能量条中段多了一道断口', x: 69, y: 65, visualClass: 'amber-meter' },
      { id: 'bolt', label: '手中螺丝头的槽口方向反了', x: 60, y: 72, visualClass: 'missing-bolt' },
    ],
  },
  'sh001-r02': {
    title: '上层警报复核',
    instruction: '从上方倒计时向左侧灯和人物耳侧扫描。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh001-first-v03.png',
    image: 'sh001-first-v03-diff-r02.png',
    observation: OBSERVATION_WINDOWS['sh001-r02'],
    differences: [
      { id: 'countdown-segment', label: '倒计时中段多了一道暗色断口', x: 52, y: 18, visualClass: 'countdown-segment' },
      { id: 'wall-status', label: '左侧状态灯的亮度低了一级', x: 21, y: 63, visualClass: 'left-status-pip' },
      { id: 'communicator', label: '耳侧通讯器的反光方向反了', x: 61, y: 82, visualClass: 'ear-blue-beacon' },
    ],
  },
  'sh001-r03': {
    title: '逃生工具复核',
    instruction: '重点看手部工具、工具盒能量条和腰间锁扣。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh001-first-v03.png',
    image: 'sh001-first-v03-diff-r03.png',
    observation: OBSERVATION_WINDOWS['sh001-r03'],
    differences: [
      { id: 'screw-cap', label: '手中螺丝头的十字槽转了方向', x: 62, y: 37, visualClass: 'screw-cap' },
      { id: 'gauge-red', label: '工具盒能量条末格的色温偏暖', x: 70, y: 51, visualClass: 'gauge-red' },
      { id: 'belt-latch', label: '腰间锁扣右侧少了一道压纹', x: 52, y: 84, visualClass: 'belt-latch' },
    ],
  },
  'sh003-r02': {
    title: '螺丝启动状态复核',
    instruction: '先看螺丝头部，再对照林见星的腕屏。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh003-first-v02.png',
    image: 'sh003-first-v02-diff-r02.png',
    imageAlt: '林见星与已脱离链条的螺丝',
    observation: OBSERVATION_WINDOWS['sh003-r02'],
    differences: [
      { id: 'main-eye-red', label: '螺丝主眼内圈少了一道高光', x: 80, y: 74, visualClass: 'main-eye-red' },
      { id: 'antenna-beacon-green', label: '螺丝天线顶端的反光点偏了一格', x: 90, y: 50, visualClass: 'antenna-beacon-green' },
      { id: 'wrist-screen-blue', label: '林见星腕屏末端的波形方向反了', x: 38, y: 66, visualClass: 'wrist-screen-blue' },
    ],
  },
  'sh003-r03': {
    title: '脱困终态复核',
    instruction: '重点核对两人腰胸部，以及画面下方地面。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh003-first-v02.png',
    image: 'sh003-first-v02-diff-r03.png',
    imageAlt: '林见星与螺丝脱困后的全身状态',
    observation: OBSERVATION_WINDOWS['sh003-r03'],
    differences: [
      { id: 'belt-lock-red', label: '林见星腰带锁孔由横槽变成竖槽', x: 8, y: 31, visualClass: 'belt-lock-red' },
      { id: 'chest-ring-green', label: '螺丝胸口维修环少了一格刻度', x: 84, y: 74, visualClass: 'chest-ring-green' },
      { id: 'floor-marker-blue', label: '地面轨迹线中间断开了一小段', x: 52, y: 92, visualClass: 'floor-marker-blue' },
    ],
  },
  'sh005-r01': {
    title: '警报前状态复核',
    instruction: '优先观察远处氧气塔、左侧入口和右上云层。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh005-action-v03.png',
    image: 'sh005-action-v03-diff-r01.png',
    imageAlt: '氧气警报触发前的废料场',
    observation: OBSERVATION_WINDOWS['sh005-r01'],
    differences: [
      { id: 'tower-beacon-red', label: '远处氧气塔顶少了一个反光点', x: 61, y: 42, visualClass: 'tower-beacon-red' },
      { id: 'gate-alert-amber', label: '入口控制台第二枚灯的色温偏暖', x: 7, y: 27, visualClass: 'gate-alert-amber' },
      {
        id: 'sky-marker-dark',
        label: '右上云层的透光轮廓发生了变化',
        x: 83,
        y: 20,
        visualClass: 'sky-marker-dark',
        polygon: [[74, 20], [79, 11], [88, 13], [92, 21], [87, 29], [78, 27]],
      },
    ],
  },
  'sh005-r02': {
    title: '红灯扩散复核',
    instruction: '沿远处灯带、人物背部和右侧废料依次扫描。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh005-action-v03.png',
    image: 'sh005-action-v03-diff-r02.png',
    imageAlt: '氧气警报开始扩散的废料场',
    observation: OBSERVATION_WINDOWS['sh005-r02'],
    differences: [
      { id: 'horizon-green-gap', label: '远处灯带有一小段偏回琥珀色', x: 55, y: 48, visualClass: 'horizon-green-gap' },
      { id: 'back-beacon-blue', label: '林见星背部挂扣的反光方向反了', x: 51, y: 78, visualClass: 'back-beacon-blue' },
      { id: 'scrap-stripe-yellow', label: '右侧废料纹理少了一段斜向划痕', x: 82, y: 70, visualClass: 'scrap-stripe-yellow' },
    ],
  },
  'e01-v14-sh001-r01': {
    title: '压缩仓设备复核',
    instruction: '先看倒计时与耳侧通讯器，再扫下方投入口。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'e01-v14-sh001-first.png',
    image: 'e01-v14-sh001-first-diff-r01.png',
    imageAlt: '林见星在压缩仓设备前检查螺丝',
    observation: { renderMode: 'object-cover', objectPosition: '50% 50%' },
    differences: [
      { id: 'countdown', label: '倒计时数字中段多了一道断口', x: 50, y: 20, visualClass: 'countdown-segment' },
      { id: 'communicator', label: '耳侧通讯器的反光方向反了', x: 60, y: 41, visualClass: 'ear-blue-beacon' },
      { id: 'screw', label: '手中螺丝头的槽口方向反了', x: 51, y: 82, visualClass: 'screw-cap' },
    ],
  },
  'e01-v14-sh001-r02': {
    title: '出口装置复核',
    instruction: '从左上警示灯扫到右侧控制台，再核对手边工具。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'e01-v14-sh001-first.png',
    image: 'e01-v14-sh001-first-diff-r02.png',
    imageAlt: '压缩仓出口装置与倒计时',
    observation: { renderMode: 'object-cover', objectPosition: '50% 28%' },
    differences: [
      { id: 'warning', label: '左上警示灯的罩盖角度反了', x: 16, y: 10, visualClass: 'warning-lamp' },
      { id: 'control-panel', label: '右侧控制台边缘少了一道亮线', x: 84, y: 61, visualClass: 'amber-meter' },
      { id: 'tool', label: '手边工具的槽口方向反了', x: 50, y: 76, visualClass: 'missing-bolt' },
    ],
  },
  'e01-v14-sh001-r03': {
    title: '投入口终态复核',
    instruction: '重点查看手部动作、中央投入口和右侧出口提示。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'e01-v14-sh001-first.png',
    image: 'e01-v14-sh001-first-diff-r03.png',
    imageAlt: '压缩仓投入口终态',
    observation: { renderMode: 'object-cover', objectPosition: '50% 72%' },
    differences: [
      { id: 'hand-tool', label: '手中螺丝的槽口方向反了', x: 51, y: 59, visualClass: 'screw-cap' },
      { id: 'inlet-ring', label: '中央投入口内环少了一段刻纹', x: 50, y: 82, visualClass: 'amber-meter' },
      { id: 'exit-panel', label: '右侧出口提示灯的反光位置变了', x: 86, y: 79, visualClass: 'warning-lamp' },
    ],
  },
  'e01-v02-sh002-r01': {
    title: '脱困现场复核',
    instruction: '先看螺丝主眼和远处蓝色装置，再扫右侧液压墙。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'e01-v02-sh002-first.png',
    image: 'e01-v02-sh002-first-diff-r01.png',
    imageAlt: '林见星与螺丝在液压缝旁脱困',
    observation: { renderMode: 'object-cover', objectPosition: '50% 50%' },
    differences: [
      { id: 'robot-eye', label: '螺丝左侧主眼内圈少了一道高光', x: 25, y: 70, visualClass: 'main-eye-red' },
      { id: 'blue-ring', label: '远处蓝色环形装置的反光偏了一格', x: 29, y: 34, visualClass: 'ear-blue-beacon' },
      { id: 'hydraulic-lock', label: '右侧液压墙锁扣少了一道压纹', x: 85, y: 45, visualClass: 'belt-latch' },
    ],
  },
  'e01-v02-sh002-r02': {
    title: '机器人状态复核',
    instruction: '核对螺丝双眼、林见星手部和脚边铁链。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'e01-v02-sh002-first.png',
    image: 'e01-v02-sh002-first-diff-r02.png',
    imageAlt: '螺丝与林见星准备离开压缩区',
    observation: { renderMode: 'object-cover', objectPosition: '50% 63%' },
    differences: [
      { id: 'robot-eye-right', label: '螺丝右侧主眼的高光方向反了', x: 36, y: 70, visualClass: 'main-eye-red' },
      { id: 'hand-latch', label: '林见星手边卡扣少了一道亮边', x: 74, y: 61, visualClass: 'missing-bolt' },
      { id: 'chain-link', label: '脚边铁链中间少了一个连接环', x: 31, y: 83, visualClass: 'belt-latch' },
    ],
  },
  'sh004-r01': {
    title: '墙外第一眼复核',
    instruction: '先确认灰黄天空，再扫人物胸前和右侧废舰边缘。',
    interactionHint: DIFFERENCE_INTERACTION_HINT,
    referenceImage: 'sh004-last-v02.png',
    image: 'sh004-last-v02-diff-r01.png',
    imageAlt: '林见星转身面对墙外天空与废舰堆',
    observation: { renderMode: 'object-cover', objectPosition: '50% 54%' },
    differences: [
      { id: 'sky-marker-dark', label: '灰黄天空边缘有一块透光轮廓偏暗', x: 76, y: 18, visualClass: 'sky-marker-dark' },
      { id: 'chest-ring-green', label: '胸前维修环少了一格细刻度', x: 63, y: 61, visualClass: 'chest-ring-green' },
      { id: 'scrap-stripe-yellow', label: '右侧废舰边缘少了一道斜向划痕', x: 87, y: 76, visualClass: 'scrap-stripe-yellow' },
    ],
  },
};

Object.assign(DIFFERENCE_ROUNDS, OUTTAKE_DIFFERENCE_ROUNDS);