import type { PolygonPoint } from "./hotspot-logic.ts";
import { OBSERVATION_WINDOWS, type ObservationWindow } from "./observation-window.ts";

export type DifferenceDefinition = {
  id: string;
  label: string;
  x: number;
  y: number;
  visualClass: string;
  polygon?: readonly PolygonPoint[];
};

export type DifferenceRoundDefinition = {
  title: string;
  instruction: string;
  image?: string;
  imageAlt?: string;
  observation: ObservationWindow;
  differences: DifferenceDefinition[];
};

export const DIFFERENCE_ROUNDS: Record<string, DifferenceRoundDefinition> = {
  "sh001-r01": {
    title: "设备局部复核",
    instruction: "先看右上设备，再扫仪表和下方螺帽。",
    observation: OBSERVATION_WINDOWS["sh001-r01"],
    differences: [
      { id: "lamp", label: "右上警示灯的罩盖角度反了", x: 82, y: 22, visualClass: "warning-lamp" },
      { id: "meter", label: "仪表指针偏过了一小格", x: 68, y: 70, visualClass: "amber-meter" },
      { id: "bolt", label: "螺帽内槽由六角变成圆槽", x: 37, y: 78, visualClass: "missing-bolt" },
    ],
  },
  "sh001-r02": {
    title: "上层警报复核",
    instruction: "从上方倒计时向左侧灯和人物耳侧扫描。",
    observation: OBSERVATION_WINDOWS["sh001-r02"],
    differences: [
      { id: "countdown-segment", label: "倒计时中段多了一道暗色断口", x: 52, y: 18, visualClass: "countdown-segment" },
      { id: "wall-status", label: "左侧状态灯的亮度低了一级", x: 21, y: 63, visualClass: "left-status-pip" },
      { id: "communicator", label: "耳侧通讯器的反光方向反了", x: 61, y: 82, visualClass: "ear-blue-beacon" },
    ],
  },
  "sh001-r03": {
    title: "逃生工具复核",
    instruction: "重点看手部工具、工具盒能量条和腰间锁扣。",
    observation: OBSERVATION_WINDOWS["sh001-r03"],
    differences: [
      { id: "screw-cap", label: "手中螺丝头的十字槽转了方向", x: 62, y: 37, visualClass: "screw-cap" },
      { id: "gauge-red", label: "工具盒能量条末格的色温偏暖", x: 70, y: 51, visualClass: "gauge-red" },
      { id: "belt-latch", label: "腰间锁扣右侧少了一道压纹", x: 52, y: 84, visualClass: "belt-latch" },
    ],
  },
  "sh003-r02": {
    title: "螺丝启动状态复核",
    instruction: "先看螺丝头部，再对照林见星的腕屏。",
    image: "/__mockup/images/sh003-first-v02.png",
    imageAlt: "林见星与已脱离链条的螺丝",
    observation: OBSERVATION_WINDOWS["sh003-r02"],
    differences: [
      { id: "main-eye-red", label: "螺丝主眼内圈少了一道高光", x: 80, y: 74, visualClass: "main-eye-red" },
      { id: "antenna-beacon-green", label: "螺丝天线顶端的反光点偏了一格", x: 90, y: 50, visualClass: "antenna-beacon-green" },
      { id: "wrist-screen-blue", label: "林见星腕屏末端的波形方向反了", x: 38, y: 66, visualClass: "wrist-screen-blue" },
    ],
  },
  "sh003-r03": {
    title: "脱困终态复核",
    instruction: "重点核对两人腰胸部，以及画面下方地面。",
    image: "/__mockup/images/sh003-first-v02.png",
    imageAlt: "林见星与螺丝脱困后的全身状态",
    observation: OBSERVATION_WINDOWS["sh003-r03"],
    differences: [
      { id: "belt-lock-red", label: "林见星腰带锁孔由横槽变成竖槽", x: 8, y: 31, visualClass: "belt-lock-red" },
      { id: "chest-ring-green", label: "螺丝胸口维修环少了一格刻度", x: 84, y: 74, visualClass: "chest-ring-green" },
      { id: "floor-marker-blue", label: "地面轨迹线中间断开了一小段", x: 52, y: 92, visualClass: "floor-marker-blue" },
    ],
  },
  "sh005-r01": {
    title: "警报前状态复核",
    instruction: "优先观察远处氧气塔、左侧入口和右上云层。",
    image: "/__mockup/images/sh005-action-v03.png",
    imageAlt: "氧气警报触发前的废料场",
    observation: OBSERVATION_WINDOWS["sh005-r01"],
    differences: [
      { id: "tower-beacon-red", label: "远处氧气塔顶少了一个反光点", x: 61, y: 42, visualClass: "tower-beacon-red" },
      { id: "gate-alert-amber", label: "入口控制台第二枚灯的色温偏暖", x: 7, y: 27, visualClass: "gate-alert-amber" },
      {
        id: "sky-marker-dark",
        label: "右上云层的透光轮廓发生了变化",
        x: 83,
        y: 20,
        visualClass: "sky-marker-dark",
        polygon: [[74, 20], [79, 11], [88, 13], [92, 21], [87, 29], [78, 27]],
      },
    ],
  },
  "sh005-r02": {
    title: "红灯扩散复核",
    instruction: "沿远处灯带、人物背部和右侧废料依次扫描。",
    image: "/__mockup/images/sh005-action-v03.png",
    imageAlt: "氧气警报开始扩散的废料场",
    observation: OBSERVATION_WINDOWS["sh005-r02"],
    differences: [
      { id: "horizon-green-gap", label: "远处灯带有一小段偏回琥珀色", x: 55, y: 48, visualClass: "horizon-green-gap" },
      { id: "back-beacon-blue", label: "林见星背部挂扣的反光方向反了", x: 51, y: 78, visualClass: "back-beacon-blue" },
      { id: "scrap-stripe-yellow", label: "右侧废料纹理少了一段斜向划痕", x: 82, y: 70, visualClass: "scrap-stripe-yellow" },
    ],
  },
};
