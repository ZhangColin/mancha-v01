"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS } from "./difference-content";

const ROUND = DIFFERENCE_ROUNDS["sh001-r01"];
const ROUND_TIME = 30;

type ShotId = "SH001" | "SH003" | "SH005";

const SHOTS: Array<{
  id: ShotId;
  title: string;
  mode: string;
  status: string;
}> = [
  { id: "SH001", title: "最后一枚螺丝", mode: "受控找茬", status: "正在执行" },
  { id: "SH003", title: "醒来的螺丝", mode: "导演选择", status: "待解锁" },
  { id: "SH005", title: "警报顺序", mode: "镜头排序", status: "待解锁" },
];

const styles = `
  .mf-root {
    --mf-void: #080b12;
    --mf-ink: #f4f1e8;
    --mf-muted: #a9abb0;
    --mf-dim: #6e737d;
    --mf-line: rgba(220, 226, 236, .14);
    --mf-line-strong: rgba(220, 226, 236, .27);
    --mf-panel: #111722;
    --mf-panel-2: #17202d;
    --mf-ember: #e56d3f;
    --mf-ember-soft: #ffb07c;
    --mf-lichen: #c5d86d;
    --mf-lichen-ink: #151b10;
    --mf-alert: #ec9b68;
    width: min(100%, 460px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 14px 14px 30px;
    overflow: hidden;
    color: var(--mf-ink);
    background:
      radial-gradient(ellipse at 50% -11%, rgba(229, 109, 63, .20), transparent 46%),
      radial-gradient(ellipse at 100% 38%, rgba(92, 112, 85, .11), transparent 38%),
      var(--mf-void);
    font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif;
    isolation: isolate;
  }

  .mf-root::before {
    content: "";
    position: fixed;
    z-index: -1;
    inset: 0;
    pointer-events: none;
    opacity: .2;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.2'/%3E%3C/svg%3E");
    mix-blend-mode: screen;
  }

  .mf-root *, .mf-root *::before, .mf-root *::after { box-sizing: border-box; }
  .mf-root button { font: inherit; -webkit-tap-highlight-color: transparent; }
  .mf-root button:focus-visible {
    outline: 2px solid var(--mf-lichen);
    outline-offset: 3px;
  }
  .mf-root button:disabled { cursor: not-allowed; }

  .mf-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 48px;
    margin-bottom: 13px;
  }
  .mf-brand { display: flex; align-items: center; gap: 10px; }
  .mf-mark {
    display: grid;
    width: 38px;
    height: 38px;
    place-items: center;
    border: 1px solid rgba(255, 176, 124, .7);
    border-radius: 12px 12px 12px 3px;
    color: #21130d;
    background: var(--mf-ember);
    font-family: ui-monospace, monospace;
    font-size: 19px;
    font-weight: 950;
    box-shadow: 0 10px 26px rgba(229, 109, 63, .16);
  }
  .mf-brand-copy { display: grid; gap: 2px; }
  .mf-brand-copy strong { font-size: 14px; letter-spacing: .16em; }
  .mf-brand-copy span {
    color: var(--mf-dim);
    font-family: ui-monospace, monospace;
    font-size: 8px;
    letter-spacing: .11em;
  }
  .mf-top-actions { display: flex; align-items: center; gap: 7px; }
  .mf-status {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 9px;
    border: 1px solid var(--mf-line);
    border-radius: 99px;
    color: var(--mf-muted);
    font-size: 8px;
    font-weight: 800;
  }
  .mf-status i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--mf-lichen);
    box-shadow: 0 0 0 3px rgba(197, 216, 109, .11);
  }
  .mf-quiet-button {
    display: grid;
    min-width: 44px;
    min-height: 44px;
    padding: 0 8px;
    place-items: center;
    border: 1px solid var(--mf-line);
    border-radius: 12px;
    color: var(--mf-muted);
    background: rgba(255, 255, 255, .035);
    font-size: 10px;
    font-weight: 900;
    cursor: pointer;
  }

  .mf-progress-wrap { margin-bottom: 15px; }
  .mf-progress-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .mf-kicker {
    color: var(--mf-ember-soft);
    font-family: ui-monospace, monospace;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .14em;
  }
  .mf-progress-head span:last-child {
    color: var(--mf-dim);
    font-family: ui-monospace, monospace;
    font-size: 9px;
  }
  .mf-progress-line {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .mf-progress-line::before {
    content: "";
    position: absolute;
    top: 10px;
    right: 13%;
    left: 13%;
    height: 1px;
    background: var(--mf-line);
  }
  .mf-shot-step {
    position: relative;
    z-index: 1;
    display: grid;
    justify-items: center;
    gap: 5px;
    min-height: 41px;
    padding: 0;
    border: 0;
    color: var(--mf-dim);
    background: transparent;
    cursor: default;
  }
  .mf-shot-step b {
    display: grid;
    width: 21px;
    height: 21px;
    place-items: center;
    border: 1px solid var(--mf-line-strong);
    border-radius: 50%;
    background: var(--mf-void);
    font-family: ui-monospace, monospace;
    font-size: 8px;
  }
  .mf-shot-step small { font-size: 8px; font-weight: 800; letter-spacing: .08em; }
  .mf-shot-step.is-current { color: var(--mf-ink); }
  .mf-shot-step.is-current b {
    border-color: var(--mf-ember);
    color: #24140d;
    background: var(--mf-ember);
    box-shadow: 0 0 0 4px rgba(229, 109, 63, .12);
  }
  .mf-shot-step.is-locked b { color: var(--mf-dim); }

  .mf-mission {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 11px;
    margin-bottom: 11px;
    padding: 15px 15px 14px;
    border: 1px solid rgba(229, 109, 63, .31);
    border-radius: 18px;
    background:
      linear-gradient(110deg, rgba(229, 109, 63, .13), transparent 64%),
      var(--mf-panel);
    box-shadow: 0 20px 50px rgba(0, 0, 0, .20);
  }
  .mf-mission::after {
    content: "SH001";
    position: absolute;
    right: 11px;
    bottom: 3px;
    color: rgba(229, 109, 63, .09);
    font-family: ui-monospace, monospace;
    font-size: 42px;
    font-weight: 950;
    letter-spacing: -.08em;
    pointer-events: none;
  }
  .mf-mission-copy, .mf-timer { position: relative; z-index: 1; }
  .mf-mission-copy { min-width: 0; }
  .mf-mission-copy p {
    margin: 0 0 5px;
    color: var(--mf-ember-soft);
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .10em;
  }
  .mf-mission-copy h1 {
    margin: 0 0 5px;
    font-size: clamp(24px, 7.5vw, 33px);
    line-height: 1.03;
    letter-spacing: -.055em;
  }
  .mf-mission-copy span {
    display: block;
    max-width: 240px;
    color: #c4c5c5;
    font-size: 11px;
    line-height: 1.55;
  }
  .mf-timer {
    display: grid;
    align-content: center;
    justify-items: end;
    min-width: 68px;
  }
  .mf-timer-label {
    color: var(--mf-muted);
    font-size: 8px;
    font-weight: 800;
    letter-spacing: .12em;
  }
  .mf-timer strong {
    margin: 3px 0 2px;
    color: var(--mf-lichen);
    font-family: ui-monospace, monospace;
    font-size: 25px;
    line-height: 1;
    letter-spacing: -.06em;
    font-variant-numeric: tabular-nums;
  }
  .mf-timer small { color: var(--mf-dim); font-size: 8px; }
  .mf-timer.is-warning strong { color: var(--mf-alert); }
  .mf-timer.is-critical strong { color: var(--mf-ember-soft); }
  .mf-timer-bar {
    grid-column: 1 / -1;
    height: 3px;
    overflow: hidden;
    border-radius: 99px;
    background: rgba(255,255,255,.07);
  }
  .mf-timer-bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--mf-lichen);
    transition: width .25s linear, background-color .2s ease;
  }
  .mf-timer-bar.is-warning span { background: var(--mf-alert); }
  .mf-timer-bar.is-critical span { background: var(--mf-ember); }

  .mf-context-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    padding: 0 3px;
  }
  .mf-context-row span {
    color: var(--mf-dim);
    font-size: 9px;
    line-height: 1.4;
  }
  .mf-context-row strong {
    color: var(--mf-lichen);
    font-size: 9px;
    font-weight: 900;
  }
  .mf-context-button {
    min-height: 44px;
    padding: 0 10px;
    border: 1px solid var(--mf-line);
    border-radius: 11px;
    color: var(--mf-muted);
    background: rgba(255,255,255,.035);
    font-size: 9px;
    cursor: pointer;
  }
  .mf-context {
    display: grid;
    gap: 9px;
    margin-bottom: 9px;
    padding: 12px 13px;
    border: 1px solid var(--mf-line);
    border-radius: 14px;
    background: rgba(17, 23, 34, .78);
    animation: mf-rise .2s ease both;
  }
  .mf-context p { margin: 0; color: #d6d4cb; font-size: 11px; line-height: 1.6; }
  .mf-contract-line { display: flex; gap: 8px; align-items: baseline; }
  .mf-contract-line b { color: var(--mf-lichen); font-size: 9px; white-space: nowrap; }
  .mf-contract-line span { color: var(--mf-muted); font-size: 10px; line-height: 1.5; }

  .mf-observation {
    position: relative;
    overflow: hidden;
    border: 1px solid var(--mf-line-strong);
    border-radius: 19px;
    background: #0d1118;
    box-shadow: 0 24px 64px rgba(0,0,0,.34);
  }
  .mf-observation-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 38px;
    padding: 0 11px;
    border-bottom: 1px solid var(--mf-line);
    background: rgba(17, 23, 34, .92);
  }
  .mf-observation-head span { color: var(--mf-muted); font-size: 9px; font-weight: 850; letter-spacing: .08em; }
  .mf-observation-head strong { color: var(--mf-lichen); font-family: ui-monospace, monospace; font-size: 10px; }
  .mf-scene {
    position: relative;
    aspect-ratio: 9 / 12.5;
    overflow: hidden;
    touch-action: none;
    cursor: crosshair;
    background: #22231f;
  }
  .mf-scene-content {
    position: absolute;
    inset: 0;
    transform-origin: center;
    will-change: transform;
  }
  .mf-scene img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    user-select: none;
    -webkit-user-drag: none;
    filter: saturate(.82) contrast(1.08) brightness(.9);
  }
  .mf-scene-shade {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(180deg, rgba(4, 7, 11, .15), transparent 30%, rgba(4, 7, 11, .27)),
      linear-gradient(90deg, rgba(4, 7, 11, .16), transparent 20%, transparent 80%, rgba(4, 7, 11, .18));
  }
  .mf-scene-corner {
    position: absolute;
    z-index: 3;
    top: 10px;
    right: 10px;
    padding: 5px 7px;
    border: 1px solid rgba(255,255,255,.20);
    border-radius: 7px;
    color: #e5e4da;
    background: rgba(8, 11, 18, .66);
    font-family: ui-monospace, monospace;
    font-size: 8px;
    letter-spacing: .08em;
    backdrop-filter: blur(8px);
    pointer-events: none;
  }
  .mf-hotspot {
    position: absolute;
    z-index: 4;
    width: 54px;
    height: 54px;
    margin: -27px 0 0 -27px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    color: transparent;
    background: transparent;
    cursor: crosshair;
  }
  .mf-hotspot.is-found {
    border: 2px solid var(--mf-lichen);
    color: var(--mf-lichen-ink);
    background: rgba(197, 216, 109, .22);
    box-shadow: 0 0 0 4px rgba(8,11,18,.28);
    cursor: default;
    animation: mf-mark .24s ease both;
  }
  .mf-hotspot.is-found span { display: grid; width: 100%; height: 100%; place-items: center; font-family: ui-monospace, monospace; font-size: 12px; font-weight: 950; }
  .mf-zoom-controls {
    position: absolute;
    z-index: 6;
    right: 9px;
    bottom: 9px;
    display: flex;
    gap: 6px;
  }
  .mf-zoom-controls button {
    display: grid;
    width: 44px;
    height: 44px;
    place-items: center;
    border: 1px solid rgba(255,255,255,.22);
    border-radius: 11px;
    color: var(--mf-ink);
    background: rgba(8,11,18,.76);
    font-family: ui-monospace, monospace;
    font-size: 17px;
    cursor: pointer;
    backdrop-filter: blur(9px);
  }
  .mf-zoom-readout {
    position: absolute;
    z-index: 6;
    bottom: 12px;
    left: 11px;
    color: rgba(244,241,232,.72);
    font-family: ui-monospace, monospace;
    font-size: 8px;
    pointer-events: none;
  }
  .mf-inspection-note {
    min-height: 36px;
    padding: 9px 12px;
    border-top: 1px solid var(--mf-line);
    color: var(--mf-muted);
    background: rgba(17, 23, 34, .92);
    font-size: 9px;
    line-height: 1.5;
  }
  .mf-inspection-note.is-hint { color: var(--mf-alert); }
  .mf-inspection-note.is-success { color: var(--mf-lichen); }

  .mf-tool-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 9px;
  }
  .mf-tool {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 48px;
    border: 1px solid var(--mf-line);
    border-radius: 13px;
    color: var(--mf-ink);
    background: rgba(255,255,255,.035);
    font-size: 10px;
    font-weight: 850;
    cursor: pointer;
  }
  .mf-tool b { color: var(--mf-lichen); font-family: ui-monospace, monospace; font-size: 12px; }
  .mf-tool:disabled { color: var(--mf-dim); opacity: .5; }
  .mf-tool:disabled b { color: var(--mf-dim); }

  .mf-subsystems {
    display: grid;
    gap: 8px;
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid var(--mf-line);
  }
  .mf-subsystems-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .mf-subsystems-title span { color: var(--mf-dim); font-size: 9px; font-weight: 850; letter-spacing: .12em; }
  .mf-subsystems-title button { padding: 0; border: 0; color: var(--mf-muted); background: transparent; font-size: 9px; cursor: pointer; }
  .mf-mode-list { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
  .mf-mode {
    min-height: 59px;
    padding: 9px 8px;
    border: 1px solid var(--mf-line);
    border-radius: 11px;
    background: rgba(255,255,255,.025);
  }
  .mf-mode strong { display: block; margin-bottom: 5px; color: var(--mf-muted); font-family: ui-monospace, monospace; font-size: 9px; }
  .mf-mode span { display: block; color: var(--mf-dim); font-size: 8px; line-height: 1.45; }
  .mf-mode.is-active { border-color: rgba(229,109,63,.50); background: rgba(229,109,63,.09); }
  .mf-mode.is-active strong { color: var(--mf-ember-soft); }
  .mf-mode.is-active span { color: #c5c2b9; }

  .mf-modal-backdrop {
    position: fixed;
    z-index: 50;
    inset: 0;
    display: grid;
    align-items: end;
    justify-items: center;
    padding: 14px;
    background: rgba(3, 5, 8, .78);
    backdrop-filter: blur(12px);
  }
  .mf-sheet {
    width: min(100%, 450px);
    max-height: calc(100dvh - 28px);
    overflow: auto;
    padding: 20px 17px 17px;
    border: 1px solid var(--mf-line-strong);
    border-radius: 22px;
    background: #121923;
    box-shadow: 0 25px 80px rgba(0,0,0,.5);
    animation: mf-rise .28s cubic-bezier(.2,.8,.2,1) both;
  }
  .mf-sheet-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 17px; }
  .mf-sheet-head p { margin: 0 0 5px; color: var(--mf-ember-soft); font-family: ui-monospace, monospace; font-size: 9px; font-weight: 900; letter-spacing: .12em; }
  .mf-sheet-head h2 { margin: 0; font-size: 24px; letter-spacing: -.045em; }
  .mf-close {
    display: grid;
    width: 44px;
    height: 44px;
    flex: none;
    place-items: center;
    border: 1px solid var(--mf-line);
    border-radius: 12px;
    color: var(--mf-muted);
    background: rgba(255,255,255,.04);
    font-size: 19px;
    cursor: pointer;
  }
  .mf-sheet-copy { margin: 0 0 17px; color: #c9c8c0; font-size: 12px; line-height: 1.7; }
  .mf-sheet-list { display: grid; gap: 8px; margin-bottom: 15px; }
  .mf-shot-card {
    display: grid;
    grid-template-columns: 47px 1fr auto;
    align-items: center;
    gap: 10px;
    min-height: 64px;
    padding: 8px 10px;
    border: 1px solid var(--mf-line);
    border-radius: 13px;
    color: var(--mf-ink);
    text-align: left;
    background: rgba(255,255,255,.035);
    cursor: default;
  }
  .mf-shot-card b { color: var(--mf-ember-soft); font-family: ui-monospace, monospace; font-size: 10px; }
  .mf-shot-card strong { display: block; margin-bottom: 3px; font-size: 11px; }
  .mf-shot-card span { color: var(--mf-muted); font-size: 9px; }
  .mf-shot-card em { color: var(--mf-dim); font-size: 8px; font-style: normal; }
  .mf-sheet-button {
    width: 100%;
    min-height: 50px;
    border: 0;
    border-radius: 14px;
    color: var(--mf-lichen-ink);
    background: var(--mf-lichen);
    font-weight: 900;
    cursor: pointer;
  }
  .mf-sheet-button.secondary {
    margin-top: 8px;
    border: 1px solid var(--mf-line);
    color: var(--mf-ink);
    background: rgba(255,255,255,.045);
  }
  .mf-settlement-score {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 17px;
    padding: 15px;
    border: 1px solid rgba(197,216,109,.25);
    border-radius: 15px;
    background: rgba(197,216,109,.07);
  }
  .mf-settlement-score span { color: var(--mf-muted); font-size: 10px; }
  .mf-settlement-score strong { color: var(--mf-lichen); font-family: ui-monospace, monospace; font-size: 26px; }
  .mf-stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 17px; }
  .mf-stat { padding: 11px 9px; border: 1px solid var(--mf-line); border-radius: 11px; background: rgba(255,255,255,.03); }
  .mf-stat strong { display: block; margin-bottom: 4px; font-family: ui-monospace, monospace; font-size: 16px; }
  .mf-stat span { color: var(--mf-dim); font-size: 8px; }
  .mf-video {
    display: grid;
    min-height: 210px;
    place-items: center;
    overflow: hidden;
    border-radius: 14px;
    background: #07090d;
    color: var(--mf-muted);
    font-size: 10px;
    text-align: center;
  }
  .mf-video video { display: block; width: 100%; max-height: 48dvh; background: #07090d; }
  .mf-video-fallback { padding: 30px; }
  .mf-video-fallback strong { display: block; margin-bottom: 7px; color: var(--mf-ember-soft); font-size: 13px; }
  .mf-video-fallback span { color: var(--mf-muted); line-height: 1.6; }
  .mf-recap-list { display: grid; gap: 9px; margin-bottom: 17px; }
  .mf-recap-row { display: flex; justify-content: space-between; gap: 10px; padding: 11px 0; border-bottom: 1px solid var(--mf-line); }
  .mf-recap-row strong { font-size: 11px; }
  .mf-recap-row span { color: var(--mf-muted); font-size: 10px; text-align: right; }
  .mf-preference { display: flex; align-items: center; justify-content: space-between; min-height: 50px; border-bottom: 1px solid var(--mf-line); color: #d7d4cc; font-size: 11px; }
  .mf-switch {
    min-width: 64px;
    min-height: 36px;
    padding: 0 10px;
    border: 1px solid var(--mf-line);
    border-radius: 99px;
    color: var(--mf-muted);
    background: rgba(255,255,255,.04);
    font-size: 9px;
    cursor: pointer;
  }
  .mf-switch.is-on { border-color: rgba(197,216,109,.4); color: var(--mf-lichen); background: rgba(197,216,109,.10); }

  @keyframes mf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes mf-mark { from { opacity: 0; transform: scale(.72); } to { opacity: 1; transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) {
    .mf-root *, .mf-root *::before, .mf-root *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  }
  @media (min-width: 600px) {
    .mf-root { padding: 22px 18px 35px; }
  }
`;

function formatTime(seconds: number) {
  return `00:${String(Math.max(0, seconds)).padStart(2, "0")}`;
}

export function MissionFirst() {
  const [remaining, setRemaining] = useState(ROUND_TIME);
  const [paused, setPaused] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintMessage, setHintMessage] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [sheet, setSheet] = useState<"shots" | "preferences" | "settlement" | "reward" | "recap" | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [locale, setLocale] = useState<"zh-CN" | "en-US">("zh-CN");
  const dragRef = useRef({ active: false, moved: false, x: 0, y: 0 });

  useEffect(() => {
    if (paused || sheet || found.length === ROUND.differences.length || remaining <= 0) return;
    const timer = window.setInterval(() => {
      setRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [found.length, paused, remaining, sheet]);

  useEffect(() => {
    if (remaining === 0 && found.length < ROUND.differences.length) {
      setHintMessage("倒计时结束，本回合判定失败。");
    }
  }, [found.length, remaining]);

  function markDifference(id: string) {
    if (paused || remaining <= 0 || found.includes(id)) return;
    const next = [...found, id];
    setFound(next);
    setHintMessage(next.length === ROUND.differences.length ? "三处异常已锁定，质检通过。" : `已锁定 ${next.length} 处异常，继续扫描。`);
    if (next.length === ROUND.differences.length) {
      window.setTimeout(() => setSheet("settlement"), 340);
    }
  }

  function missScene() {
    if (paused || remaining <= 0) return;
    setRemaining((current) => Math.max(0, current - 5));
    setHintMessage("这里没有登记差异，扣除 5 秒。");
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    dragRef.current = { active: true, moved: false, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) < 5) return;
    dragRef.current.moved = true;
    setOffset((current) => ({
      x: Math.max(-60, Math.min(60, current.x + dx / zoom)),
      y: Math.max(-60, Math.min(60, current.y + dy / zoom)),
    }));
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.moved) missScene();
    dragRef.current.active = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  function changeZoom(delta: number) {
    setZoom((current) => {
      const next = Math.max(1, Math.min(2.2, Number((current + delta).toFixed(1))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }

  function toggleLocale() {
    setLocale((current) => current === "zh-CN" ? "en-US" : "zh-CN");
  }

  const timerTone = remaining <= 8 ? "is-critical" : remaining <= 15 ? "is-warning" : "";
  const timerCopy = locale === "zh-CN" ? "剩余时间" : "TIME LEFT";
  const foundCopy = locale === "zh-CN" ? `异常 ${found.length} / 3` : `ANOMALIES ${found.length} / 3`;

  return (
    <div className="mf-root">
      <style>{styles}</style>

      <header className="mf-topbar">
        <div className="mf-brand">
          <div className="mf-mark" aria-hidden="true">M</div>
          <div className="mf-brand-copy">
            <strong>MANCHA</strong>
            <span>EPISODE 01 · LOCAL SESSION</span>
          </div>
        </div>
        <div className="mf-top-actions">
          <span className="mf-status"><i aria-hidden="true" />离线可玩</span>
          <button className="mf-quiet-button" type="button" onClick={toggleLocale} aria-label="切换语言">
            {locale === "zh-CN" ? "中" : "EN"}
          </button>
          <button className="mf-quiet-button" type="button" onClick={() => setSheet("preferences")} aria-label="打开偏好设置">···</button>
        </div>
      </header>

      <section className="mf-progress-wrap" aria-label="镜头进度">
        <div className="mf-progress-head">
          <span className="mf-kicker">{locale === "zh-CN" ? "林见星 · 生存校验" : "LIN JIANXING · SURVIVAL CHECK"}</span>
          <span>SHOT 01 / 03</span>
        </div>
        <div className="mf-progress-line">
          {SHOTS.map((shot, index) => (
            <button className={`mf-shot-step ${index === 0 ? "is-current" : "is-locked"}`} key={shot.id} type="button" onClick={() => index === 0 ? undefined : setSheet("shots")} aria-label={`${shot.id} ${shot.title}`}>
              <b>{index + 1}</b>
              <small>{shot.id}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="mf-mission" aria-labelledby="mission-title">
        <div className="mf-mission-copy">
          <p>危机倒计时 · 观察任务</p>
          <h1 id="mission-title">最后一枚螺丝</h1>
          <span>帮林见星完成质检。别让异常进入下一镜。</span>
        </div>
        <div className={`mf-timer ${timerTone}`} aria-label={`${timerCopy} ${remaining} 秒`}>
          <span className="mf-timer-label">{timerCopy}</span>
          <strong>{formatTime(remaining)}</strong>
          <small>容错 {Math.max(0, 2 - Math.min(2, found.length))} 次</small>
        </div>
        <div className={`mf-timer-bar ${timerTone}`} aria-hidden="true">
          <span style={{ width: `${(remaining / ROUND_TIME) * 100}%` }} />
        </div>
      </section>

      <div className="mf-context-row">
        <span>受控找茬 · 第 1 轮 · 轻度</span>
        <strong>{foundCopy}</strong>
        <button className="mf-context-button" type="button" onClick={() => setContextOpen((current) => !current)} aria-expanded={contextOpen}>
          {contextOpen ? "收起任务" : "任务简报"}
        </button>
      </div>

      {contextOpen && (
        <section className="mf-context" aria-label="任务简报">
          <p>两张图使用同一底图和裁切。找到 3 处受控异常，保证这一枚螺丝可以进入下一镜。</p>
          <div className="mf-contract-line"><b>扫描顺序</b><span>先看右上设备，再扫仪表和下方螺帽。</span></div>
          <div className="mf-contract-line"><b>操作</b><span>点按画面登记差异；双指替代方案：使用加减按钮放大并拖动画面。</span></div>
        </section>
      )}

      <section className="mf-observation" aria-label="观察画面">
        <div className="mf-observation-head">
          <span>REF-E01-SH001-FIRST-v03</span>
          <strong>{foundCopy}</strong>
        </div>
        <div
          className="mf-scene"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => { dragRef.current.active = false; }}
          role="application"
          aria-label="可拖动、可缩放的场景画面"
        >
          <div className="mf-scene-content" style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
            <img src="/__mockup/images/sh001-first-v03.png" alt="林见星在压缩区内抓住最后一枚螺丝" draggable={false} />
            {ROUND.differences.map((difference, index) => (
              <button
                className={`mf-hotspot ${found.includes(difference.id) ? "is-found" : ""}`}
                key={difference.id}
                type="button"
                style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => { event.stopPropagation(); markDifference(difference.id); }}
                aria-label={found.includes(difference.id) ? `已找到：${difference.label}` : "登记画面差异"}
              >
                {found.includes(difference.id) && <span>{index + 1}</span>}
              </button>
            ))}
          </div>
          <div className="mf-scene-shade" aria-hidden="true" />
          <span className="mf-scene-corner">INSPECT / 01</span>
          <span className="mf-zoom-readout">{Math.round(zoom * 100)}% · DRAG TO PAN</span>
          <div className="mf-zoom-controls" aria-label="缩放控制">
            <button type="button" onClick={() => changeZoom(-0.2)} aria-label="缩小">−</button>
            <button type="button" onClick={() => changeZoom(0.2)} aria-label="放大">+</button>
          </div>
        </div>
        <div className={`mf-inspection-note ${hintMessage.includes("这里") || hintMessage.includes("倒计时") ? "is-hint" : hintMessage.includes("通过") ? "is-success" : ""}`} role="status">
          {hintMessage || "画面中的异常没有标记。保持冷静，逐区扫描。"}
        </div>
      </section>

      <div className="mf-tool-row">
        <button
          className="mf-tool"
          type="button"
          disabled={hintUsed || found.length === ROUND.differences.length || remaining <= 0}
          onClick={() => {
            setHintUsed(true);
            setHintMessage("提示：优先检查右上设备，再扫仪表和下方螺帽。");
          }}
        >
          <b>H1</b>{hintUsed ? "提示已使用" : "给我一点提示"}
        </button>
        <button className="mf-tool" type="button" onClick={() => setPaused((current) => !current)}>
          <b>{paused ? "▶" : "Ⅱ"}</b>{paused ? "继续任务" : "暂停任务"}
        </button>
      </div>

      <section className="mf-subsystems" aria-label="本集任务">
        <div className="mf-subsystems-title">
          <span>本集任务协议</span>
          <button type="button" onClick={() => setSheet("shots")}>查看全部镜头</button>
        </div>
        <div className="mf-mode-list">
          <div className="mf-mode is-active"><strong>SH001</strong><span>受控找茬<br />当前任务</span></div>
          <div className="mf-mode"><strong>SH003</strong><span>导演选择<br />待解锁</span></div>
          <div className="mf-mode"><strong>SH005</strong><span>镜头排序<br />待解锁</span></div>
        </div>
      </section>

      {sheet && (
        <div className="mf-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setSheet(null); }}>
          {sheet === "shots" && (
            <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="shots-title">
              <div className="mf-sheet-head">
                <div><p>EPISODE MAP</p><h2 id="shots-title">镜头任务图</h2></div>
                <button className="mf-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button>
              </div>
              <p className="mf-sheet-copy">每个镜头都是林见星的一次生存判断。先完成当前镜头，后续协议才会开放。</p>
              <div className="mf-sheet-list">
                {SHOTS.map((shot, index) => (
                  <div className="mf-shot-card" key={shot.id}>
                    <b>{shot.id}</b>
                    <div><strong>{shot.title}</strong><span>{shot.mode}</span></div>
                    <em>{index === 0 ? "进行中" : "待解锁"}</em>
                  </div>
                ))}
              </div>
              <button className="mf-sheet-button" type="button" onClick={() => setSheet(null)}>返回当前任务</button>
            </section>
          )}

          {sheet === "preferences" && (
            <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="preferences-title">
              <div className="mf-sheet-head">
                <div><p>PLAYER CHANNEL</p><h2 id="preferences-title">播放偏好</h2></div>
                <button className="mf-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button>
              </div>
              <div className="mf-preference"><span>奖励视频声音</span><button className={`mf-switch ${!muted ? "is-on" : ""}`} type="button" onClick={() => setMuted((current) => !current)}>{muted ? "已静音" : "播放声音"}</button></div>
              <div className="mf-preference"><span>字幕</span><button className={`mf-switch ${captions ? "is-on" : ""}`} type="button" onClick={() => setCaptions((current) => !current)}>{captions ? "开启" : "关闭"}</button></div>
              <div className="mf-preference"><span>界面语言</span><button className="mf-switch is-on" type="button" onClick={toggleLocale}>{locale === "zh-CN" ? "中文" : "English"}</button></div>
              <button className="mf-sheet-button secondary" type="button" onClick={() => setSheet(null)}>完成</button>
            </section>
          )}

          {sheet === "settlement" && (
            <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="settlement-title">
              <div className="mf-sheet-head">
                <div><p>SHOT VERIFIED</p><h2 id="settlement-title">第一轮复核完成</h2></div>
                <button className="mf-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button>
              </div>
              <div className="mf-settlement-score"><span>SH001 · 受控找茬</span><strong>S</strong></div>
              <div className="mf-stat-grid"><div className="mf-stat"><strong>03</strong><span>发现异常</span></div><div className="mf-stat"><strong>{hintUsed ? "01" : "00"}</strong><span>使用提示</span></div><div className="mf-stat"><strong>{formatTime(ROUND_TIME - remaining)}</strong><span>用时</span></div></div>
              <p className="mf-sheet-copy">质检结果已锁定。继续推进镜头，林见星才能拿到下一条线索。</p>
              <button className="mf-sheet-button" type="button" onClick={() => setSheet("reward")}>解锁奖励片段</button>
              <button className="mf-sheet-button secondary" type="button" onClick={() => setSheet("recap")}>稍后查看回顾</button>
            </section>
          )}

          {sheet === "reward" && (
            <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="reward-title">
              <div className="mf-sheet-head">
                <div><p>REWARD CANDIDATE · SH001</p><h2 id="reward-title">熵逆仓启动</h2></div>
                <button className="mf-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button>
              </div>
              <div className="mf-video">
                <video controls muted={muted} playsInline preload="metadata">
                  <source src="/__mockup/images/reward-sh001.mp4" type="video/mp4" />
                  {captions && <track kind="captions" src="/__mockup/images/reward-sh001.vtt" srcLang="zh" label="中文字幕" default />}
                </video>
                <div className="mf-video-fallback"><strong>一枚螺丝，换来唯一的逃生机会。</strong><span>奖励视频加载失败时，仍可继续查看回顾。</span></div>
              </div>
              <p className="mf-sheet-copy">最低权限绑定完成。现在知道它为什么一直在等待。</p>
              <button className="mf-sheet-button" type="button" onClick={() => setSheet("recap")}>查看镜头回顾</button>
            </section>
          )}

          {sheet === "recap" && (
            <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="recap-title">
              <div className="mf-sheet-head">
                <div><p>SESSION RECAP</p><h2 id="recap-title">本次行动回顾</h2></div>
                <button className="mf-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button>
              </div>
              <div className="mf-recap-list">
                <div className="mf-recap-row"><strong>SH001 · 最后一枚螺丝</strong><span>已完成 · S 级</span></div>
                <div className="mf-recap-row"><strong>观察方式</strong><span>放大 {zoom.toFixed(1)}x · {found.length} 处锁定</span></div>
                <div className="mf-recap-row"><strong>下一条线</strong><span>SH003 · 导演选择</span></div>
              </div>
              <p className="mf-sheet-copy">林见星还没有脱离压缩区。下一镜需要确认螺丝是否真的醒来。</p>
              <button className="mf-sheet-button" type="button" onClick={() => setSheet(null)}>返回任务现场</button>
            </section>
          )}
        </div>
      )}

      {paused && !sheet && (
        <div className="mf-modal-backdrop">
          <section className="mf-sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title">
            <div className="mf-sheet-head"><div><p>MISSION HOLD</p><h2 id="pause-title">任务已暂停</h2></div></div>
            <p className="mf-sheet-copy">倒计时已冻结。画面不会替你标出答案，准备好后继续扫描。</p>
            <button className="mf-sheet-button" type="button" onClick={() => setPaused(false)}>继续任务</button>
          </section>
        </div>
      )}
    </div>
  );
}
