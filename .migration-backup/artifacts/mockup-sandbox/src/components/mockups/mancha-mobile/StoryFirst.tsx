"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS, type DifferenceDefinition } from "./difference-content";
import { CONTINUITY_CONTRACT, DIRECTOR_CANDIDATES } from "./director-logic";
import {
  evaluateSequence,
  normalizeSequence,
  SEQUENCE_TILES,
  SHUFFLED_SEQUENCE_IDS,
} from "./sequence-logic";

type Locale = "zh-CN" | "en-US";
type ShotMode = "controlled_difference" | "director_choice" | "sequence_order";
type Round = {
  mode: ShotMode;
  targetCount: number;
  differenceSet?: keyof typeof DIFFERENCE_ROUNDS;
};
type Shot = {
  shot: "SH001" | "SH003" | "SH005";
  type: string;
  eyebrow: string;
  title: string;
  brief: string;
  hero: string;
  heroAlt: string;
  hookCopy: string;
  reward: string;
  rewardTitle: string;
  rewardCopy: string;
  rounds: Round[];
};
type Viewport = { zoom: number; x: number; y: number };

const SHOTS: Shot[] = [
  {
    shot: "SH001",
    type: "受控找茬",
    eyebrow: "危机倒计时 · 观察任务",
    title: "最后一枚螺丝",
    brief: "两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。",
    hero: "/__mockup/images/sh001-first-v03.png",
    heroAlt: "林见星在压缩区内抓住最后一枚螺丝",
    hookCopy: "倒计时只剩十秒。先看清林见星身边的装置，再开始质检。",
    reward: "/__mockup/images/reward-sh001.mp4",
    rewardTitle: "熵逆仓启动",
    rewardCopy: "一枚螺丝，换来唯一的逃生机会。",
    rounds: [
      { mode: "controlled_difference", differenceSet: "sh001-r01", targetCount: 3 },
      { mode: "controlled_difference", differenceSet: "sh001-r02", targetCount: 3 },
      { mode: "controlled_difference", differenceSet: "sh001-r03", targetCount: 3 },
    ],
  },
  {
    shot: "SH003",
    type: "导演选择",
    eyebrow: "连续性审查 · 选帧任务",
    title: "哪张才是醒来的螺丝？",
    brief: "合同要求：螺丝已摆脱链条，正面对林见星，主眼亮起蓝光。选出最符合下一镜的画面。",
    hero: "/__mockup/images/sh003-first-v02.png",
    heroAlt: "林见星面对已经脱离链条并亮起主眼的螺丝",
    hookCopy: "被救出的螺丝第一次亮起主眼。确认它是否真的完成启动。",
    reward: "/__mockup/images/reward-sh003.mp4",
    rewardTitle: "螺丝开口了",
    rewardCopy: "最低权限绑定完成。一个陌生声音改变了局面。",
    rounds: [
      { mode: "director_choice", targetCount: 1 },
      { mode: "controlled_difference", differenceSet: "sh003-r02", targetCount: 3 },
      { mode: "controlled_difference", differenceSet: "sh003-r03", targetCount: 3 },
    ],
  },
  {
    shot: "SH005",
    type: "镜头排序",
    eyebrow: "警报升级 · 顺序任务",
    title: "把危机排回正确顺序",
    brief: "观察绿灯、广播和红灯扩散状态，按剧情真正发生的先后顺序恢复警报过程。",
    hero: "/__mockup/images/sh005-first-v03.png",
    heroAlt: "林见星站在废舰荒原，远处是氧气塔与灯海",
    hookCopy: "荒原灯海还没有全部转红。记住警报触发前的状态。",
    reward: "/__mockup/images/reward-sh005.mp4",
    rewardTitle: "72 小时氧气危机",
    rewardCopy: "红灯亮起，整座废料场只剩三天。",
    rounds: [
      { mode: "controlled_difference", differenceSet: "sh005-r01", targetCount: 3 },
      { mode: "controlled_difference", differenceSet: "sh005-r02", targetCount: 3 },
      { mode: "sequence_order", targetCount: 1 },
    ],
  },
];

const TOTAL_SECONDS = 30;
const MAX_MISTAKES = 3;

const STORY_FIRST_CSS = `
  .story-first {
    --sf-void: #070b10;
    --sf-ink: #f2efe7;
    --sf-muted: #a6adb2;
    --sf-faint: #69737c;
    --sf-panel: #111920;
    --sf-panel-2: #17232a;
    --sf-line: rgba(205, 229, 226, .15);
    --sf-line-strong: rgba(205, 229, 226, .32);
    --sf-teal: #8ed9c9;
    --sf-teal-dark: #142a2b;
    --sf-coral: #ef896f;
    --sf-amber: #e6b56a;
    --sf-blue: #91c8e3;
    min-height: 100dvh;
    overflow: hidden;
    color: var(--sf-ink);
    background:
      radial-gradient(circle at 82% 4%, rgba(142, 217, 201, .12), transparent 18rem),
      radial-gradient(circle at 0% 34%, rgba(239, 137, 111, .08), transparent 20rem),
      var(--sf-void);
    font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    color-scheme: dark;
  }
  .story-first *, .story-first *::before, .story-first *::after { box-sizing: border-box; }
  .story-first button { font: inherit; -webkit-tap-highlight-color: transparent; }
  .story-first button:focus-visible {
    outline: 2px solid var(--sf-teal);
    outline-offset: 3px;
  }
  .sf-inner { width: min(100%, 540px); margin: 0 auto; padding: 14px 15px 78px; }
  .sf-topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; }
  .sf-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .sf-mark {
    display: grid; width: 39px; height: 39px; flex: none; place-items: center;
    border: 1px solid rgba(142, 217, 201, .78); border-radius: 13px 13px 13px 4px;
    background: var(--sf-teal); color: #102122; font-size: 21px; font-weight: 950;
    box-shadow: 0 8px 24px rgba(142, 217, 201, .16);
  }
  .sf-brand-copy { display: grid; gap: 2px; min-width: 0; }
  .sf-brand-copy span { color: var(--sf-faint); font-family: ui-monospace, monospace; font-size: 8px; letter-spacing: .16em; }
  .sf-brand-copy strong { overflow: hidden; color: var(--sf-ink); font-size: 12px; letter-spacing: .08em; text-overflow: ellipsis; white-space: nowrap; }
  .sf-top-actions { display: flex; gap: 6px; }
  .sf-top-actions button, .sf-ghost-button {
    min-width: 44px; min-height: 44px; padding: 0 10px; border: 1px solid var(--sf-line);
    border-radius: 12px; background: rgba(205, 229, 226, .045); color: var(--sf-ink);
    cursor: pointer; font-size: 10px; font-weight: 850;
  }
  .sf-top-actions button:first-child { color: var(--sf-teal); }
  .sf-top-actions button:disabled { color: var(--sf-faint); opacity: .48; cursor: default; }
  .sf-offline { display: flex; align-items: center; gap: 5px; margin-top: 10px; color: var(--sf-faint); font-size: 9px; }
  .sf-offline i { width: 6px; height: 6px; border-radius: 50%; background: var(--sf-teal); box-shadow: 0 0 0 3px rgba(142, 217, 201, .1); }
  .sf-kicker { color: var(--sf-coral); font-family: ui-monospace, monospace; font-size: 9px; font-weight: 800; letter-spacing: .14em; }
  .sf-opener { position: relative; margin-top: 17px; overflow: hidden; border: 1px solid var(--sf-line-strong); border-radius: 23px; background: var(--sf-panel); box-shadow: 0 30px 90px rgba(0, 0, 0, .32); }
  .sf-opener::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(5, 9, 12, .08) 22%, rgba(5, 9, 12, .12) 42%, rgba(5, 9, 12, .92) 100%); }
  .sf-opener img { display: block; width: 100%; aspect-ratio: .83; object-fit: cover; object-position: 50% 46%; filter: saturate(.76) contrast(1.12); }
  .sf-opener-top, .sf-opener-copy { position: absolute; z-index: 1; right: 17px; left: 17px; }
  .sf-opener-top { top: 16px; display: flex; align-items: center; justify-content: space-between; color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 8px; letter-spacing: .12em; }
  .sf-opener-top span:last-child { padding: 6px 8px; border: 1px solid rgba(205, 229, 226, .25); border-radius: 99px; background: rgba(7, 11, 16, .48); color: var(--sf-teal); backdrop-filter: blur(8px); }
  .sf-opener-copy { bottom: 20px; }
  .sf-opener-copy small { display: block; color: var(--sf-teal); font-family: ui-monospace, monospace; font-size: 9px; font-weight: 800; letter-spacing: .15em; }
  .sf-opener-copy h1 { max-width: 275px; margin: 9px 0 9px; color: #f7f3e9; font-size: clamp(35px, 12vw, 52px); line-height: .98; letter-spacing: -.08em; }
  .sf-opener-copy p { max-width: 290px; margin: 0; color: #d5d7d1; font-size: 12px; line-height: 1.7; }
  .sf-scanline { position: absolute; z-index: 1; right: 17px; bottom: 15px; left: 17px; height: 1px; background: rgba(142, 217, 201, .42); transform-origin: left; animation: sf-scan 3.8s ease-in-out infinite; }
  .sf-chapter { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 18px 2px 0; }
  .sf-chapter strong { color: var(--sf-ink); font-size: 13px; letter-spacing: .08em; }
  .sf-chapter span { color: var(--sf-faint); font-family: ui-monospace, monospace; font-size: 9px; }
  .sf-promise { display: grid; gap: 10px; margin: 11px 0 0; padding: 16px 16px 15px; border-left: 2px solid var(--sf-coral); background: linear-gradient(100deg, rgba(239, 137, 111, .1), transparent); }
  .sf-promise p { margin: 0; color: #dddcd5; font-size: 13px; line-height: 1.75; }
  .sf-promise p strong { color: var(--sf-coral); font-weight: 800; }
  .sf-promise small { color: var(--sf-faint); font-size: 9px; line-height: 1.55; }
  .sf-primary {
    display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 54px;
    padding: 0 17px; border: 1px solid rgba(142, 217, 201, .45); border-radius: 15px;
    background: var(--sf-teal); color: #112223; cursor: pointer; font-size: 13px; font-weight: 950;
    box-shadow: 0 14px 34px rgba(142, 217, 201, .13); transition: transform .2s ease, background-color .2s ease;
  }
  .sf-primary:active { transform: translateY(1px) scale(.99); }
  .sf-primary span:last-child { font-family: ui-monospace, monospace; font-size: 16px; }
  .sf-secondary { min-height: 50px; padding: 0 15px; border: 1px solid var(--sf-line); border-radius: 14px; background: rgba(205, 229, 226, .045); color: var(--sf-ink); cursor: pointer; font-size: 11px; font-weight: 850; }
  .sf-secondary:disabled { color: var(--sf-faint); opacity: .42; cursor: default; }
  .sf-shot-track { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin: 20px 0 0; }
  .sf-shot { position: relative; display: grid; gap: 5px; min-height: 58px; padding: 8px 7px; border: 1px solid var(--sf-line); border-radius: 13px; background: rgba(205, 229, 226, .03); color: var(--sf-faint); text-align: left; cursor: pointer; }
  .sf-shot::before { content: ""; position: absolute; top: -1px; right: 16%; left: 16%; height: 2px; background: transparent; }
  .sf-shot strong { color: inherit; font-family: ui-monospace, monospace; font-size: 10px; letter-spacing: .1em; }
  .sf-shot small { overflow: hidden; color: inherit; font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }
  .sf-shot.is-active { border-color: rgba(142, 217, 201, .62); background: rgba(142, 217, 201, .1); color: var(--sf-ink); }
  .sf-shot.is-active::before { background: var(--sf-teal); }
  .sf-shot.is-done { color: var(--sf-teal); }
  .sf-shot:disabled { cursor: default; }
  .sf-observation { scroll-margin-top: 12px; margin-top: 44px; padding-top: 1px; }
  .sf-section-head { display: flex; align-items: end; justify-content: space-between; gap: 12px; margin-bottom: 13px; }
  .sf-section-head h2 { margin: 4px 0 0; color: var(--sf-ink); font-size: 25px; line-height: 1.03; letter-spacing: -.06em; }
  .sf-section-head p { max-width: 112px; margin: 0; color: var(--sf-faint); font-size: 9px; line-height: 1.5; text-align: right; }
  .sf-stage-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 49px; padding: 9px 12px; border: 1px solid var(--sf-line); border-radius: 14px 14px 0 0; background: var(--sf-panel); }
  .sf-stage-bar strong { color: var(--sf-teal); font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: .08em; }
  .sf-stage-bar span { color: var(--sf-muted); font-size: 10px; }
  .sf-timer { display: flex; align-items: center; gap: 5px; color: var(--sf-teal); font-family: ui-monospace, monospace; font-size: 12px; font-weight: 900; font-variant-numeric: tabular-nums; }
  .sf-timer.is-low { color: var(--sf-coral); }
  .sf-timer i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .sf-progress-line { height: 3px; overflow: hidden; background: rgba(205, 229, 226, .08); }
  .sf-progress-line span { display: block; height: 100%; background: var(--sf-teal); transition: width .25s ease; }
  .sf-image-card { overflow: hidden; border: 1px solid var(--sf-line); border-top: 0; border-radius: 0 0 17px 17px; background: var(--sf-panel); }
  .sf-scene { position: relative; aspect-ratio: 16 / 10; overflow: hidden; background: #242b2a; touch-action: none; cursor: crosshair; }
  .sf-scene-content { position: absolute; inset: 0; transform-origin: center; will-change: transform; }
  .sf-scene img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 48%; user-select: none; -webkit-user-drag: none; filter: saturate(.82) contrast(1.08); }
  .sf-scene-grid { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(142, 217, 201, .06) 1px, transparent 1px), linear-gradient(rgba(142, 217, 201, .05) 1px, transparent 1px); background-size: 25% 100%, 100% 25%; opacity: .32; }
  .sf-found-marker { position: absolute; width: 48px; height: 48px; margin: -24px 0 0 -24px; border: 2px solid var(--sf-teal); border-radius: 50%; background: rgba(142, 217, 201, .16); box-shadow: 0 0 0 3px rgba(7, 11, 16, .4); pointer-events: none; animation: sf-mark .3s ease both; }
  .sf-hint-marker { position: absolute; width: 48px; height: 48px; margin: -24px 0 0 -24px; border: 1px dashed var(--sf-amber); border-radius: 50%; background: rgba(230, 181, 106, .13); pointer-events: none; animation: sf-hint 1.2s ease-in-out infinite; }
  .sf-scene-caption { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px 11px; color: var(--sf-muted); font-size: 9px; line-height: 1.5; }
  .sf-scene-caption span:last-child { color: var(--sf-faint); font-family: ui-monospace, monospace; }
  .sf-toolbar { display: grid; grid-template-columns: 1fr auto auto auto; align-items: center; gap: 6px; margin-top: 9px; }
  .sf-toolbar > span { color: var(--sf-faint); font-size: 9px; }
  .sf-toolbar button { min-width: 44px; min-height: 44px; padding: 0 9px; border: 1px solid var(--sf-line); border-radius: 11px; background: rgba(205, 229, 226, .045); color: var(--sf-ink); cursor: pointer; font-family: ui-monospace, monospace; font-size: 11px; }
  .sf-toolbar button:active { background: rgba(142, 217, 201, .14); }
  .sf-round-copy { margin: 13px 0 0; padding: 13px 14px; border-left: 2px solid var(--sf-teal); border-radius: 3px 12px 12px 3px; background: rgba(142, 217, 201, .07); }
  .sf-round-copy strong { display: block; margin-bottom: 4px; color: var(--sf-teal); font-size: 11px; }
  .sf-round-copy p { margin: 0; color: #d2d7d2; font-size: 11px; line-height: 1.6; }
  .sf-notice { min-height: 36px; margin: 9px 0 0; padding: 9px 11px; border: 1px solid rgba(230, 181, 106, .24); border-radius: 10px; background: rgba(230, 181, 106, .06); color: var(--sf-amber); font-size: 10px; line-height: 1.5; }
  .sf-notice:empty { display: none; }
  .sf-hint-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; }
  .sf-hint-button { min-height: 48px; padding: 0 15px; border: 1px solid rgba(230, 181, 106, .35); border-radius: 13px; background: rgba(230, 181, 106, .08); color: var(--sf-amber); cursor: pointer; font-size: 11px; font-weight: 850; }
  .sf-hint-button:disabled { opacity: .36; cursor: default; }
  .sf-tolerance { display: grid; justify-items: end; gap: 4px; color: var(--sf-faint); font-size: 9px; }
  .sf-tolerance b { color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 12px; letter-spacing: .16em; }
  .sf-director, .sf-sequence { display: grid; gap: 12px; }
  .sf-contract { display: grid; gap: 7px; padding: 13px 14px; border-left: 2px solid var(--sf-blue); border-radius: 3px 13px 13px 3px; background: rgba(145, 200, 227, .08); }
  .sf-contract small { color: var(--sf-blue); font-family: ui-monospace, monospace; font-size: 9px; font-weight: 850; letter-spacing: .13em; }
  .sf-contract span { color: #d8dedc; font-size: 11px; line-height: 1.6; }
  .sf-contract ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .sf-contract li { color: var(--sf-muted); font-size: 10px; }
  .sf-contract li::before { content: "—"; margin-right: 7px; color: var(--sf-blue); }
  .sf-candidates { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .sf-candidate { position: relative; overflow: hidden; min-height: 184px; padding: 0 0 9px; border: 1px solid var(--sf-line); border-radius: 14px; background: var(--sf-panel); color: var(--sf-ink); cursor: pointer; transition: border-color .2s ease, transform .2s ease; }
  .sf-candidate:active { transform: scale(.98); }
  .sf-candidate.is-selected { border-color: var(--sf-teal); background: rgba(142, 217, 201, .1); }
  .sf-candidate.is-rejected { border-color: rgba(239, 137, 111, .42); opacity: .57; }
  .sf-candidate img { display: block; width: 100%; aspect-ratio: .74; object-fit: cover; object-position: center 45%; filter: saturate(.76) contrast(1.06); }
  .sf-candidate b { position: absolute; top: 7px; left: 7px; display: grid; width: 25px; height: 25px; place-items: center; border: 1px solid rgba(205, 229, 226, .25); border-radius: 8px; background: rgba(7, 11, 16, .78); color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 10px; }
  .sf-candidate small { display: block; padding: 8px 8px 0; color: var(--sf-muted); font-size: 9px; line-height: 1.35; }
  .sf-sequence-guide { padding: 12px 13px; border: 1px solid rgba(230, 181, 106, .23); border-radius: 13px; background: rgba(230, 181, 106, .07); color: #d9d7cd; font-size: 10px; line-height: 1.55; }
  .sf-sequence-guide strong { display: block; margin-bottom: 3px; color: var(--sf-amber); font-family: ui-monospace, monospace; font-size: 9px; letter-spacing: .1em; }
  .sf-slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .sf-slot { position: relative; display: grid; min-height: 83px; overflow: hidden; place-items: center; padding: 0; border: 1px dashed var(--sf-line-strong); border-radius: 11px; background: rgba(205, 229, 226, .03); color: var(--sf-faint); cursor: pointer; }
  .sf-slot > b { position: absolute; top: 5px; left: 5px; z-index: 1; display: grid; width: 19px; height: 19px; place-items: center; border-radius: 6px; background: rgba(7, 11, 16, .78); color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 9px; }
  .sf-slot.is-filled { border-style: solid; border-color: rgba(142, 217, 201, .52); }
  .sf-slot .sf-tile-image { width: 100%; height: 100%; border-radius: 0; }
  .sf-tile-image { display: block; aspect-ratio: 1; background-image: url("/__mockup/images/sh005-action-v03.png"); background-size: 200% 200%; background-repeat: no-repeat; }
  .sf-slot em { position: absolute; right: 4px; bottom: 4px; padding: 3px 5px; border-radius: 5px; background: rgba(7, 11, 16, .78); color: var(--sf-teal); font-size: 7px; font-style: normal; }
  .sf-bank { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; padding: 9px; border: 1px solid var(--sf-line); border-radius: 14px; background: var(--sf-panel); }
  .sf-bank button { overflow: hidden; min-height: 125px; padding: 0; border: 1px solid var(--sf-line); border-radius: 11px; background: #0d1419; color: var(--sf-ink); text-align: left; cursor: pointer; }
  .sf-bank button.is-used { opacity: .3; }
  .sf-bank button small { display: block; padding: 7px 8px 8px; color: var(--sf-muted); font-size: 9px; line-height: 1.4; }
  .sf-bank button strong { display: block; padding: 7px 8px 0; color: var(--sf-coral); font-family: ui-monospace, monospace; font-size: 8px; letter-spacing: .08em; }
  .sf-verify { width: 100%; min-height: 52px; border: 0; border-radius: 14px; background: var(--sf-teal); color: #112223; cursor: pointer; font-size: 12px; font-weight: 950; }
  .sf-verify:disabled { background: rgba(205, 229, 226, .1); color: var(--sf-faint); cursor: default; }
  .sf-unlock-note { display: grid; gap: 7px; margin-top: 48px; padding: 15px; border: 1px solid var(--sf-line); border-radius: 15px; background: rgba(205, 229, 226, .035); }
  .sf-unlock-note strong { color: var(--sf-ink); font-size: 11px; }
  .sf-unlock-note p { margin: 0; color: var(--sf-faint); font-size: 10px; line-height: 1.6; }
  .sf-modal-backdrop { position: fixed; z-index: 20; inset: 0; display: grid; align-items: end; justify-items: center; padding: 14px; background: rgba(3, 6, 8, .78); backdrop-filter: blur(12px); }
  .sf-modal { width: min(100%, 490px); max-height: calc(100dvh - 28px); overflow: auto; padding: 20px; border: 1px solid var(--sf-line-strong); border-radius: 23px 23px 17px 17px; background: #10181e; box-shadow: 0 30px 100px rgba(0, 0, 0, .55); animation: sf-sheet .32s ease both; }
  .sf-modal-head { display: flex; align-items: start; justify-content: space-between; gap: 12px; }
  .sf-modal-head small { color: var(--sf-coral); font-family: ui-monospace, monospace; font-size: 9px; font-weight: 900; letter-spacing: .13em; }
  .sf-modal h2 { margin: 7px 0 0; color: var(--sf-ink); font-size: 26px; line-height: 1.08; letter-spacing: -.06em; }
  .sf-close { min-width: 44px; min-height: 44px; border: 1px solid var(--sf-line); border-radius: 12px; background: rgba(205, 229, 226, .045); color: var(--sf-muted); cursor: pointer; font-size: 11px; }
  .sf-rating { display: flex; align-items: center; gap: 11px; margin: 19px 0; padding: 13px; border: 1px solid rgba(142, 217, 201, .28); border-radius: 15px; background: rgba(142, 217, 201, .08); }
  .sf-rating b { color: var(--sf-teal); font-family: ui-monospace, monospace; font-size: 36px; line-height: 1; }
  .sf-rating span { color: var(--sf-muted); font-size: 10px; line-height: 1.55; }
  .sf-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 17px; }
  .sf-metrics article { display: grid; gap: 5px; padding: 11px 9px; border: 1px solid var(--sf-line); border-radius: 11px; background: rgba(205, 229, 226, .035); }
  .sf-metrics strong { color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 15px; }
  .sf-metrics span { color: var(--sf-faint); font-size: 8px; }
  .sf-modal p { color: var(--sf-muted); font-size: 11px; line-height: 1.65; }
  .sf-video { overflow: hidden; margin: 15px 0; border-radius: 15px; background: #050708; }
  .sf-video video { display: block; width: 100%; max-height: 52dvh; background: #050708; }
  .sf-video-error { display: grid; gap: 8px; padding: 38px 16px; color: var(--sf-muted); text-align: center; }
  .sf-video-error strong { color: var(--sf-amber); font-size: 12px; }
  .sf-video-error small { font-size: 9px; line-height: 1.5; }
  .sf-modal-actions { display: grid; gap: 8px; margin-top: 14px; }
  .sf-modal-actions.row { grid-template-columns: 1fr 1fr; }
  .sf-switches { display: flex; gap: 7px; margin-top: 12px; }
  .sf-switches button { min-height: 44px; flex: 1; border: 1px solid var(--sf-line); border-radius: 11px; background: rgba(205, 229, 226, .035); color: var(--sf-muted); cursor: pointer; font-size: 10px; }
  .sf-switches button.is-on { color: var(--sf-teal); border-color: rgba(142, 217, 201, .4); }
  .sf-recap-list { display: grid; gap: 8px; margin: 17px 0; }
  .sf-recap-list article { display: flex; align-items: center; justify-content: space-between; gap: 9px; padding: 12px; border: 1px solid var(--sf-line); border-radius: 12px; background: rgba(205, 229, 226, .035); }
  .sf-recap-list strong { color: var(--sf-ink); font-family: ui-monospace, monospace; font-size: 11px; }
  .sf-recap-list span { color: var(--sf-muted); font-size: 10px; text-align: right; }
  .sf-footer { margin-top: 38px; color: var(--sf-faint); font-family: ui-monospace, monospace; font-size: 8px; line-height: 1.7; text-align: center; }
  @keyframes sf-scan { 0%, 100% { transform: scaleX(.35); opacity: .35; } 50% { transform: scaleX(1); opacity: .8; } }
  @keyframes sf-mark { from { transform: scale(.72); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @keyframes sf-hint { 0%, 100% { transform: scale(.88); opacity: .55; } 50% { transform: scale(1.14); opacity: 1; } }
  @keyframes sf-sheet { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
  @media (min-width: 540px) { .sf-inner { padding-right: 22px; padding-left: 22px; } }
  @media (prefers-reduced-motion: reduce) {
    .story-first *, .story-first *::before, .story-first *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; }
  }
`;

export function StoryFirst() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [shotIndex, setShotIndex] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(TOTAL_SECONDS);
  const [roundFound, setRoundFound] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [shotMistakes, setShotMistakes] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintTarget, setHintTarget] = useState<DifferenceDefinition | null>(null);
  const [notice, setNotice] = useState("");
  const [completedShots, setCompletedShots] = useState<number[]>([]);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [rewardWatched, setRewardWatched] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [failReason, setFailReason] = useState<"mistakes" | "timeout">("mistakes");
  const [muted, setMuted] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [viewport, setViewport] = useState<Viewport>({ zoom: 1, x: 0, y: 0 });
  const [sequence, setSequence] = useState<number[]>([]);
  const [directorExcluded, setDirectorExcluded] = useState<string[]>([]);
  const observationRef = useRef<HTMLElement>(null);
  const dragRef = useRef({ x: 0, y: 0, moved: false });

  const shot = SHOTS[shotIndex];
  const round = shot.rounds[roundIndex];
  const differenceRound = round.mode === "controlled_difference" && round.differenceSet
    ? DIFFERENCE_ROUNDS[round.differenceSet]
    : null;
  const differences = differenceRound?.differences ?? [];
  const currentImage = differenceRound?.image ?? shot.hero;
  const progressPercent = Math.round((roundFound.length / Math.max(1, round.targetCount)) * 100);
  const unlockedIndex = Math.min(2, completedShots.length);
  const canStart = !settlementOpen && !rewardOpen && !failOpen;
  const language = locale === "zh-CN"
    ? {
      episode: "第 01 集 · 断层回声",
      record: "回顾",
      offline: "已缓存 · 可离线继续",
      storyLabel: "林见星还不知道",
      promise: "你只需要记住现场。差异会改变她能不能活着离开。",
      promiseNote: "完成这一镜后，解锁一段仅属于本集的短片。",
      begin: started ? "观察进行中" : "进入观察",
      shotProgress: `镜头 ${shotIndex + 1} / 3`,
      inspect: "现在轮到你检查",
      inspectNote: "把叙事线索留在脑中，再触碰画面。",
      drag: "拖动查看 · 双指缩放替代为按钮缩放",
      hint: "给我一点提示",
      used: "提示已使用",
      errors: "容错",
      seconds: "剩余",
      scene: "现场画面",
      candidate: "选择下一帧",
      sequence: "恢复事件顺序",
    }
    : {
      episode: "EP 01 · FRACTURE ECHO",
      record: "RECAP",
      offline: "CACHED · PLAYABLE OFFLINE",
      storyLabel: "LIN JIANXING DOES NOT KNOW YET",
      promise: "Hold the scene in your memory. One wrong detail may decide whether she gets out.",
      promiseNote: "Finish this shot to unlock its private episode clip.",
      begin: started ? "OBSERVATION LIVE" : "START OBSERVING",
      shotProgress: `SHOT ${shotIndex + 1} / 3`,
      inspect: "Your turn to inspect",
      inspectNote: "Keep the story in your head before touching the frame.",
      drag: "Drag to inspect · use buttons to zoom",
      hint: "SHOW A HINT",
      used: "HINT USED",
      errors: "TOLERANCE",
      seconds: "LEFT",
      scene: "SCENE FRAME",
      candidate: "Choose the next frame",
      sequence: "Restore event order",
    };

  useEffect(() => {
    if (!started || round.mode !== "controlled_difference" || settlementOpen || rewardOpen || failOpen) return;
    const timer = window.setInterval(() => {
      setRemaining((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [failOpen, rewardOpen, round.mode, settlementOpen, started]);

  useEffect(() => {
    if (remaining !== 0 || !started || settlementOpen || rewardOpen || failOpen) return;
    setFailReason("timeout");
    setFailOpen(true);
    setNotice("30 秒倒计时已结束，本回合判定失败。");
  }, [failOpen, remaining, rewardOpen, settlementOpen, started]);

  useEffect(() => {
    setRemaining(TOTAL_SECONDS);
    setRoundFound([]);
    setMistakes(0);
    setHintUsed(false);
    setHintTarget(null);
    setSequence([]);
    setDirectorExcluded([]);
    setViewport({ zoom: 1, x: 0, y: 0 });
    setStarted(false);
  }, [roundIndex, shotIndex]);

  const startObservation = () => {
    if (!canStart) return;
    setStarted(true);
    setNotice("");
    window.setTimeout(() => observationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  };

  const selectShot = (index: number) => {
    if (index > unlockedIndex || index === shotIndex) return;
    setShotIndex(index);
    setRoundIndex(0);
    setShotMistakes(0);
    setNotice("");
    window.setTimeout(() => observationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  };

  const completeRound = () => {
    if (roundIndex < shot.rounds.length - 1) {
      setRoundIndex((value) => value + 1);
      setNotice(`第 ${roundIndex + 1} 轮完成。下一段现场已经准备好。`);
      window.setTimeout(() => observationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      return;
    }
    setCompletedShots((items) => Array.from(new Set([...items, shotIndex])));
    setStarted(false);
    setSettlementOpen(true);
  };

  const registerMistake = (message: string) => {
    setMistakes((value) => {
      const next = value + 1;
      if (next >= MAX_MISTAKES) {
        setFailReason("mistakes");
        setFailOpen(true);
      }
      return next;
    });
    setShotMistakes((value) => value + 1);
    setNotice(message);
  };

  const inspectAt = (x: number, y: number) => {
    if (!started || settlementOpen || rewardOpen || failOpen) return;
    if (round.mode !== "controlled_difference") return;
    const target = differences.find((item) => Math.hypot(item.x - x, item.y - y) < 9);
    if (!target) {
      registerMistake("这里没有登记差异，已扣除一次容错。");
      return;
    }
    if (roundFound.includes(target.id)) {
      setNotice("这一处已经标记过了，不会重复扣除容错。");
      return;
    }
    const nextFound = [...roundFound, target.id];
    setRoundFound(nextFound);
    setNotice(`已锁定一处异常：${target.label}`);
    if (nextFound.length === differences.length) {
      window.setTimeout(completeRound, 420);
    }
  };

  const handleScenePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleScenePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (Math.hypot(dx, dy) < 5) return;
    dragRef.current.moved = true;
    setViewport((value) => ({
      ...value,
      x: Math.max(-16, Math.min(16, value.x + dx / 3)),
      y: Math.max(-12, Math.min(12, value.y + dy / 3)),
    }));
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
  };

  const handleScenePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (dragRef.current.moved || !started) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    inspectAt(((event.clientX - bounds.left) / bounds.width) * 100, ((event.clientY - bounds.top) / bounds.height) * 100);
  };

  const adjustZoom = (delta: number) => {
    setViewport((value) => ({ ...value, zoom: Math.max(1, Math.min(2.35, Number((value.zoom + delta).toFixed(2)))) }));
  };

  const useHint = () => {
    if (hintUsed || differences.length === 0) return;
    const target = differences.find((item) => !roundFound.includes(item.id)) ?? differences[0];
    setHintTarget(target);
    setHintUsed(true);
    setNotice("提示只会短暂标记观察方向，不会替你完成选择。");
  };

  const chooseDirector = (candidateId: string) => {
    if (!started || directorExcluded.includes(candidateId)) return;
    const candidate = DIRECTOR_CANDIDATES.find((item) => item.id === candidateId);
    if (!candidate) return;
    if (candidate.correct) {
      setNotice("连续性条件全部匹配。");
      window.setTimeout(completeRound, 360);
      return;
    }
    setDirectorExcluded((items) => [...items, candidateId]);
    registerMistake("该画面仍有链条或动作方向不符，请重新检查镜头合同。");
  };

  const chooseSequenceTile = (tileId: number) => {
    if (!started || sequence.includes(tileId) || sequence.length >= SEQUENCE_TILES.length) return;
    setSequence((items) => [...items, tileId]);
    setNotice("");
  };

  const verifySequence = () => {
    const result = evaluateSequence(sequence);
    if (result.correct) {
      setNotice("顺序正确：绿灯 → 广播 → 分区转红 → 全域红灯");
      window.setTimeout(completeRound, 360);
      return;
    }
    registerMistake(result.retained.length > 0 ? "前段顺序正确，后续画面需要重新排列。" : "顺序还没有对上，再观察灯光和广播的先后。");
    setSequence(normalizeSequence(result.retained));
  };

  const clearSequenceSlot = (index: number) => {
    if (!sequence[index] && sequence[index] !== 0) return;
    setSequence((items) => items.filter((_, itemIndex) => itemIndex !== index));
  };

  const resetEpisode = () => {
    setShotIndex(0);
    setRoundIndex(0);
    setStarted(false);
    setRemaining(TOTAL_SECONDS);
    setRoundFound([]);
    setMistakes(0);
    setShotMistakes(0);
    setHintUsed(false);
    setHintTarget(null);
    setCompletedShots([]);
    setSettlementOpen(false);
    setRewardOpen(false);
    setRewardWatched(false);
    setRecapOpen(false);
    setFailOpen(false);
    setNotice("");
  };

  const openReward = () => {
    setSettlementOpen(false);
    setRewardOpen(true);
    setVideoError(false);
  };

  const continueAfterReward = () => {
    setRewardOpen(false);
    setRewardWatched(false);
    if (shotIndex < SHOTS.length - 1) {
      setShotIndex((value) => value + 1);
      setRoundIndex(0);
      setShotMistakes(0);
      window.setTimeout(() => observationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } else {
      setRecapOpen(true);
    }
  };

  const roundLabel = round.mode === "controlled_difference"
    ? differenceRound?.title ?? "设备局部复核"
    : round.mode === "director_choice"
      ? language.candidate
      : language.sequence;

  const sceneTransform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;
  const formattedTime = `00:${String(remaining).padStart(2, "0")}`;
  const rating = shotMistakes === 0 ? "S" : shotMistakes < 3 ? "A" : "B";

  const renderDifferencePuzzle = () => (
    <>
      <div className="sf-image-card">
        <div
          className="sf-scene"
          onPointerDown={handleScenePointerDown}
          onPointerMove={handleScenePointerMove}
          onPointerUp={handleScenePointerUp}
          role="application"
          aria-label={language.scene}
        >
          <div className="sf-scene-content" style={{ transform: sceneTransform }}>
            <img src={currentImage} alt={differenceRound?.imageAlt ?? shot.heroAlt} draggable={false} />
            {roundFound.map((id) => {
              const item = differences.find((difference) => difference.id === id);
              return item ? <span key={id} className="sf-found-marker" style={{ left: `${item.x}%`, top: `${item.y}%` }} aria-hidden="true" /> : null;
            })}
            {hintTarget && !roundFound.includes(hintTarget.id) ? (
              <span className="sf-hint-marker" style={{ left: `${hintTarget.x}%`, top: `${hintTarget.y}%` }} aria-hidden="true" />
            ) : null}
          </div>
          <span className="sf-scene-grid" aria-hidden="true" />
        </div>
        <div className="sf-scene-caption">
          <span>{language.drag}</span>
          <span>{roundFound.length} / {differences.length} LOCKED</span>
        </div>
      </div>
      <div className="sf-toolbar">
        <span>FRAME {shot.shot} · {roundIndex + 1}.0</span>
        <button type="button" onClick={() => adjustZoom(-.2)} aria-label="缩小画面">−</button>
        <button type="button" onClick={() => setViewport({ zoom: 1, x: 0, y: 0 })} aria-label="重置画面">1×</button>
        <button type="button" onClick={() => adjustZoom(.2)} aria-label="放大画面">＋</button>
      </div>
    </>
  );

  const renderDirectorPuzzle = () => (
    <div className="sf-director">
      <div className="sf-contract">
        <small>CONTINUITY CONTRACT</small>
        <span>下一镜必须延续以下事实。不要猜哪张更好看，只判断哪张没有破坏现场。</span>
        <ul>{CONTINUITY_CONTRACT.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
      <div className="sf-candidates">
        {DIRECTOR_CANDIDATES.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            className={`sf-candidate ${directorExcluded.includes(candidate.id) ? "is-rejected" : ""}`}
            onClick={() => chooseDirector(candidate.id)}
            disabled={directorExcluded.includes(candidate.id)}
            aria-label={`候选 ${candidate.id}`}
          >
            <img src={candidate.image} alt={`连续性候选 ${candidate.id}`} />
            <b>{candidate.id}</b>
            <small>候选 {candidate.id}</small>
          </button>
        ))}
      </div>
    </div>
  );

  const renderSequencePuzzle = () => (
    <div className="sf-sequence">
      <div className="sf-sequence-guide">
        <strong>RESTORE THE MOMENT</strong>
        先放入最早发生的画面。按绿灯、广播、红灯扩散的时间线恢复四格。
      </div>
      <div className="sf-slots">
        {[0, 1, 2, 3].map((slotIndex) => {
          const tileId = sequence[slotIndex];
          const tile = typeof tileId === "number" ? SEQUENCE_TILES.find((item) => item.id === tileId) : null;
          return (
            <button key={slotIndex} type="button" className={`sf-slot ${tile ? "is-filled" : ""}`} onClick={() => clearSequenceSlot(slotIndex)} aria-label={`第 ${slotIndex + 1} 格`}>
              <b>{slotIndex + 1}</b>
              {tile ? <><span className="sf-tile-image" style={{ backgroundPosition: tile.position }} /><em>{tile.phase}</em></> : <i>待选择</i>}
            </button>
          );
        })}
      </div>
      <div className="sf-bank">
        {SHUFFLED_SEQUENCE_IDS.map((tileId) => {
          const tile = SEQUENCE_TILES.find((item) => item.id === tileId);
          if (!tile) return null;
          return (
            <button key={tile.id} type="button" className={sequence.includes(tile.id) ? "is-used" : ""} onClick={() => chooseSequenceTile(tile.id)} disabled={sequence.includes(tile.id)}>
              <span className="sf-tile-image" style={{ backgroundPosition: tile.position }} />
              <strong>{tile.time}</strong>
              <small>{tile.label}</small>
            </button>
          );
        })}
      </div>
      <button type="button" className="sf-verify" onClick={verifySequence} disabled={sequence.length !== SEQUENCE_TILES.length}>确认顺序</button>
    </div>
  );

  const shotModeLabel = round.mode === "controlled_difference" ? shot.type : round.mode === "director_choice" ? "导演选择" : "镜头排序";

  return (
    <div className="story-first">
      <style>{STORY_FIRST_CSS}</style>
      <div className="sf-inner">
        <header className="sf-topbar">
          <div className="sf-brand">
            <span className="sf-mark" aria-hidden="true">M</span>
            <div className="sf-brand-copy">
              <span>MANCHA V0.1</span>
              <strong>{language.episode}</strong>
            </div>
          </div>
          <div className="sf-top-actions">
            <button type="button" onClick={() => setLocale((value) => value === "zh-CN" ? "en-US" : "zh-CN")} aria-label="切换语言">
              {locale === "zh-CN" ? "EN" : "中"}
            </button>
            <button type="button" onClick={() => setRecapOpen(true)}>{language.record}</button>
          </div>
        </header>

        <div className="sf-offline"><i aria-hidden="true" />{language.offline}</div>

        <main>
          <section className="sf-opener" aria-labelledby="story-first-title">
            <img src={shot.hero} alt={shot.heroAlt} />
            <div className="sf-opener-top">
              <span>{shot.shot} / {language.shotProgress}</span>
              <span>FIRST LOOK</span>
            </div>
            <div className="sf-opener-copy">
              <small>{language.storyLabel}</small>
              <h1 id="story-first-title">{shot.title}</h1>
              <p>{shot.hookCopy}</p>
            </div>
            <span className="sf-scanline" aria-hidden="true" />
          </section>

          <div className="sf-chapter">
            <strong>{shot.eyebrow}</strong>
            <span>{shotModeLabel} · {language.shotProgress}</span>
          </div>

          <section className="sf-promise">
            <p>{language.promise} <strong>{shot.rewardCopy}</strong></p>
            <small>{language.promiseNote}</small>
            <button type="button" className="sf-primary" onClick={startObservation} disabled={!canStart}>
              <span>{language.begin}</span><span>→</span>
            </button>
          </section>

          <nav className="sf-shot-track" aria-label="镜头进度">
            {SHOTS.map((item, index) => (
              <button
                key={item.shot}
                type="button"
                className={`sf-shot ${index === shotIndex ? "is-active" : ""} ${completedShots.includes(index) ? "is-done" : ""}`}
                onClick={() => selectShot(index)}
                disabled={index > unlockedIndex}
                aria-current={index === shotIndex ? "step" : undefined}
              >
                <strong>{item.shot}</strong>
                <small>{item.type}</small>
              </button>
            ))}
          </nav>

          <section className="sf-observation" ref={observationRef} aria-labelledby="observation-title">
            <div className="sf-section-head">
              <div>
                <span className="sf-kicker">{shotModeLabel} / {String(roundIndex + 1).padStart(2, "0")}</span>
                <h2 id="observation-title">{language.inspect}</h2>
              </div>
              <p>{language.inspectNote}</p>
            </div>

            <div className="sf-stage-bar">
              <strong>{roundLabel}</strong>
              {round.mode === "controlled_difference" ? (
                <span className={`sf-timer ${remaining <= 8 ? "is-low" : ""}`}><i aria-hidden="true" />{formattedTime} {language.seconds}</span>
              ) : <span>{round.targetCount} TASK</span>}
            </div>
            <div className="sf-progress-line"><span style={{ width: round.mode === "controlled_difference" ? `${progressPercent}%` : started ? "68%" : "0%" }} /></div>

            {round.mode === "controlled_difference" ? renderDifferencePuzzle() : round.mode === "director_choice" ? renderDirectorPuzzle() : renderSequencePuzzle()}

            <div className="sf-round-copy">
              <strong>{shot.brief}</strong>
              <p>{differenceRound?.instruction ?? (round.mode === "director_choice" ? "合同要求：螺丝已摆脱链条，正面对林见星，主眼亮起蓝光。选出最符合下一镜的画面。" : "观察绿灯、广播和红灯扩散状态，按剧情真正发生的先后顺序恢复警报过程。")}</p>
            </div>
            <p className="sf-notice" role="status">{notice}</p>

            {round.mode === "controlled_difference" ? (
              <div className="sf-hint-row">
                <button type="button" className="sf-hint-button" onClick={useHint} disabled={!started || hintUsed}>{hintUsed ? language.used : language.hint}</button>
                <div className="sf-tolerance"><span>{language.errors}</span><b>{"● ".repeat(Math.max(0, MAX_MISTAKES - mistakes))}{"○ ".repeat(Math.min(MAX_MISTAKES, mistakes))}</b></div>
              </div>
            ) : (
              <div className="sf-hint-row">
                <span className="sf-tolerance"><span>{language.errors}</span><b>{"● ".repeat(Math.max(0, MAX_MISTAKES - mistakes))}{"○ ".repeat(Math.min(MAX_MISTAKES, mistakes))}</b></span>
                <button type="button" className="sf-hint-button" onClick={startObservation} disabled={started}>{started ? language.begin : "开始本轮"}</button>
              </div>
            )}
          </section>

          <section className="sf-unlock-note">
            <strong>下一段剧情还在黑暗里</strong>
            <p>完成 SH001 的三轮现场复核，才能确认林见星是否真的救出了螺丝。每个镜头都会改变你看到的下一段。</p>
          </section>
        </main>

        <footer className="sf-footer">
          {shot.shot} · {round.mode} · DEVICE-LOCAL SESSION<br />
          画面仅用于本集连续性观察
        </footer>
      </div>

      {settlementOpen ? (
        <div className="sf-modal-backdrop" role="presentation">
          <section className="sf-modal" role="dialog" aria-modal="true" aria-labelledby="settlement-title">
            <div className="sf-modal-head">
              <div><small>SHOT COMPLETE / {shot.shot}</small><h2 id="settlement-title">她暂时还活着。</h2></div>
              <button type="button" className="sf-close" onClick={() => setSettlementOpen(false)}>关闭</button>
            </div>
            <div className="sf-rating"><b>{rating}</b><span>现场连续性保持<br />{rating === "S" ? "没有误触。你看见了真正重要的细节。" : "有过偏差，但现场仍然可以继续。"}</span></div>
            <div className="sf-metrics">
              <article><strong>{shotMistakes}</strong><span>本镜错误</span></article>
              <article><strong>{roundIndex + 1}/3</strong><span>回合完成</span></article>
              <article><strong>{completedShots.length}/3</strong><span>镜头进度</span></article>
            </div>
            <p>{shot.rewardCopy} 看完解锁短片，继续确认下一处现场。</p>
            <button type="button" className="sf-primary" onClick={openReward}><span>解锁奖励短片</span><span>→</span></button>
          </section>
        </div>
      ) : null}

      {rewardOpen ? (
        <div className="sf-modal-backdrop" role="presentation">
          <section className="sf-modal" role="dialog" aria-modal="true" aria-labelledby="reward-title">
            <div className="sf-modal-head">
              <div><small>REWARD CUT / {shot.shot}</small><h2 id="reward-title">{shot.rewardTitle}</h2></div>
              <button type="button" className="sf-close" onClick={() => setRewardOpen(false)}>关闭</button>
            </div>
            <div className="sf-video">
              {videoError ? (
                <div className="sf-video-error"><strong>奖励短片暂时无法载入</strong><small>可以重试播放，或使用本地演示完成本集流程。</small><button type="button" className="sf-secondary" onClick={() => setVideoError(false)}>重试</button></div>
              ) : (
                <video
                  key={shot.reward}
                  controls
                  playsInline
                  muted={muted}
                  onEnded={() => setRewardWatched(true)}
                  onError={() => setVideoError(true)}
                  aria-label={shot.rewardTitle}
                >
                  <source src={shot.reward} type="video/mp4" />
                  <track kind="captions" label="中文" srcLang="zh" src="/__mockup/images/reward-sh001.vtt" default={captionsOn} />
                </video>
              )}
            </div>
            <p>{shot.rewardCopy}</p>
            <div className="sf-switches">
              <button type="button" className={muted ? "is-on" : ""} onClick={() => setMuted((value) => !value)}>声音 {muted ? "关" : "开"}</button>
              <button type="button" className={captionsOn ? "is-on" : ""} onClick={() => setCaptionsOn((value) => !value)}>字幕 {captionsOn ? "开" : "关"}</button>
            </div>
            <div className="sf-modal-actions">
              <button type="button" className="sf-primary" onClick={() => setRewardWatched(true)}><span>{rewardWatched ? "短片已完成" : "模拟完成播放"}</span><span>{rewardWatched ? "✓" : "→"}</span></button>
              <button type="button" className="sf-secondary" onClick={continueAfterReward} disabled={!rewardWatched}>{shotIndex === SHOTS.length - 1 ? "查看本集回顾" : "继续下一个镜头"}</button>
            </div>
          </section>
        </div>
      ) : null}

      {recapOpen ? (
        <div className="sf-modal-backdrop" role="presentation">
          <section className="sf-modal" role="dialog" aria-modal="true" aria-labelledby="recap-title">
            <div className="sf-modal-head">
              <div><small>EPISODE RECAP</small><h2 id="recap-title">你记住了哪些现场？</h2></div>
              <button type="button" className="sf-close" onClick={() => setRecapOpen(false)}>关闭</button>
            </div>
            <div className="sf-recap-list">
              {SHOTS.map((item, index) => (
                <article key={item.shot}>
                  <strong>{item.shot}</strong>
                  <span>{completedShots.includes(index) ? "连续性已确认" : index === shotIndex ? "正在观察" : "尚未解锁"}</span>
                </article>
              ))}
            </div>
            <p>你的选择只保存在这台设备。下一次回来，林见星会从你停下的镜头继续。</p>
            <div className="sf-modal-actions row">
              <button type="button" className="sf-secondary" onClick={resetEpisode}>重置本集</button>
              <button type="button" className="sf-primary" onClick={() => setRecapOpen(false)}><span>返回现场</span><span>→</span></button>
            </div>
          </section>
        </div>
      ) : null}

      {failOpen ? (
        <div className="sf-modal-backdrop" role="presentation">
          <section className="sf-modal" role="dialog" aria-modal="true" aria-labelledby="failure-title">
            <div className="sf-modal-head">
              <div><small>CONTINUITY LOST</small><h2 id="failure-title">{failReason === "timeout" ? "倒计时先结束了。" : "现场被误触打断。"}</h2></div>
              <button type="button" className="sf-close" onClick={() => setFailOpen(false)}>关闭</button>
            </div>
            <p>{failReason === "timeout" ? "这一次没有足够时间确认差异。回到本轮，重新观察同一处现场。" : "容错已经用完，但镜头还没有丢失。你可以不改变进度，重新进入本轮。"}</p>
            <div className="sf-modal-actions">
              <button type="button" className="sf-primary" onClick={() => { setFailOpen(false); setStarted(false); setRemaining(TOTAL_SECONDS); setRoundFound([]); setMistakes(0); setHintTarget(null); setNotice("本轮已重置，差异仍然藏在原处。"); }}><span>重新观察本轮</span><span>→</span></button>
              <button type="button" className="sf-secondary" onClick={() => setFailOpen(false)}>稍后继续</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default StoryFirst;