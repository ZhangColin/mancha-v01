"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS } from "./difference-content";

const ROUND = DIFFERENCE_ROUNDS["sh001-r01"];
const ROUND_TIME = 30;

type Sheet = "brief" | "shots" | "preferences" | "success" | null;

const shots = [
  { id: "SH001", title: "最后一枚螺丝", mode: "受控找茬", state: "当前" },
  { id: "SH003", title: "醒来的螺丝", mode: "导演选择", state: "锁定" },
  { id: "SH005", title: "警报顺序", mode: "镜头排序", state: "锁定" },
];

const styles = `
  .mpg-root {
    --mpg-ink: #f3efe4;
    --mpg-muted: #a2a6a7;
    --mpg-dim: #6e7779;
    --mpg-night: #080d12;
    --mpg-panel: #121a20;
    --mpg-panel-hi: #19232a;
    --mpg-line: rgba(218, 230, 221, .15);
    --mpg-line-hi: rgba(218, 230, 221, .29);
    --mpg-acid: #d3dc78;
    --mpg-acid-ink: #1e2412;
    --mpg-flare: #ef7853;
    --mpg-flare-soft: #ffb18d;
    --mpg-yellow: #efc46e;
    width: min(100%, 460px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 12px 12px 28px;
    overflow: hidden;
    color: var(--mpg-ink);
    background:
      radial-gradient(ellipse at 18% -12%, rgba(239, 120, 83, .23), transparent 45%),
      radial-gradient(ellipse at 100% 68%, rgba(171, 194, 112, .08), transparent 38%),
      var(--mpg-night);
    font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif;
    isolation: isolate;
  }
  .mpg-root::before {
    content: "";
    position: fixed;
    z-index: -1;
    inset: 0;
    pointer-events: none;
    opacity: .15;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.22'/%3E%3C/svg%3E");
    mix-blend-mode: screen;
  }
  .mpg-root *, .mpg-root *::before, .mpg-root *::after { box-sizing: border-box; }
  .mpg-root button { font: inherit; -webkit-tap-highlight-color: transparent; }
  .mpg-root button:focus-visible { outline: 2px solid var(--mpg-acid); outline-offset: 3px; }
  .mpg-root button:disabled { cursor: not-allowed; opacity: .42; }

  .mpg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 45px;
    margin-bottom: 11px;
  }
  .mpg-brand { display: flex; align-items: center; gap: 9px; }
  .mpg-mark {
    display: grid;
    width: 34px;
    height: 34px;
    place-items: center;
    border: 1px solid var(--mpg-flare-soft);
    border-radius: 11px 11px 11px 3px;
    color: #251710;
    background: var(--mpg-flare);
    box-shadow: 0 10px 30px rgba(239, 120, 83, .14);
    font-family: ui-monospace, monospace;
    font-size: 17px;
    font-weight: 950;
  }
  .mpg-brand-copy { display: grid; gap: 2px; }
  .mpg-brand-copy strong { font-size: 13px; letter-spacing: .17em; }
  .mpg-brand-copy span { color: var(--mpg-dim); font-family: ui-monospace, monospace; font-size: 7px; letter-spacing: .12em; }
  .mpg-header-actions { display: flex; align-items: center; gap: 6px; }
  .mpg-live {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 0 8px;
    border: 1px solid var(--mpg-line);
    border-radius: 99px;
    color: var(--mpg-muted);
    font-size: 8px;
    font-weight: 850;
  }
  .mpg-live i { width: 6px; height: 6px; border-radius: 50%; background: var(--mpg-acid); box-shadow: 0 0 0 3px rgba(211, 220, 120, .11); }
  .mpg-menu, .mpg-icon-button {
    display: grid;
    width: 42px;
    height: 42px;
    place-items: center;
    border: 1px solid var(--mpg-line);
    border-radius: 11px;
    color: var(--mpg-muted);
    background: rgba(255,255,255,.035);
    cursor: pointer;
  }
  .mpg-menu { font-size: 15px; line-height: 1; letter-spacing: .11em; }

  .mpg-telemetry {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 13px;
    margin-bottom: 10px;
    padding: 13px 13px 12px;
    border: 1px solid rgba(239, 120, 83, .36);
    border-radius: 17px;
    background: linear-gradient(112deg, rgba(239, 120, 83, .16), rgba(18, 26, 32, .96) 58%);
    box-shadow: 0 20px 50px rgba(0,0,0,.2);
  }
  .mpg-telemetry-copy { min-width: 0; }
  .mpg-eyebrow { margin: 0 0 4px; color: var(--mpg-flare-soft); font-family: ui-monospace, monospace; font-size: 8px; font-weight: 900; letter-spacing: .14em; }
  .mpg-telemetry h1 { margin: 0 0 5px; font-size: clamp(24px, 7.2vw, 33px); line-height: 1; letter-spacing: -.06em; }
  .mpg-telemetry-copy > span { display: block; max-width: 215px; color: #c3c7c3; font-size: 10px; line-height: 1.5; }
  .mpg-time {
    display: grid;
    align-content: center;
    justify-items: end;
    min-width: 89px;
    text-align: right;
  }
  .mpg-time-label { color: var(--mpg-muted); font-size: 8px; font-weight: 850; letter-spacing: .1em; }
  .mpg-time strong {
    display: block;
    margin: 2px 0 3px;
    color: var(--mpg-acid);
    font-family: ui-monospace, monospace;
    font-size: 28px;
    line-height: .95;
    letter-spacing: -.09em;
    font-variant-numeric: tabular-nums;
  }
  .mpg-time small { color: var(--mpg-dim); font-size: 8px; }
  .mpg-time.is-warning strong { color: var(--mpg-yellow); }
  .mpg-time.is-critical strong { color: var(--mpg-flare-soft); }
  .mpg-time-bar { grid-column: 1 / -1; display: flex; gap: 4px; height: 5px; }
  .mpg-time-bar span { flex: 1; overflow: hidden; border-radius: 99px; background: rgba(255,255,255,.09); }
  .mpg-time-bar i { display: block; height: 100%; border-radius: inherit; background: var(--mpg-acid); transform-origin: left; transition: transform .25s linear, background-color .2s ease; }
  .mpg-time-bar .is-warning i { background: var(--mpg-yellow); }
  .mpg-time-bar .is-critical i { background: var(--mpg-flare); }

  .mpg-progress {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 46px;
    margin-bottom: 9px;
    padding: 7px 10px;
    border: 1px solid var(--mpg-line);
    border-radius: 13px;
    background: rgba(18, 26, 32, .75);
  }
  .mpg-progress-label { display: grid; flex: none; gap: 2px; }
  .mpg-progress-label b { color: var(--mpg-acid); font-family: ui-monospace, monospace; font-size: 11px; }
  .mpg-progress-label span { color: var(--mpg-dim); font-size: 7px; font-weight: 850; letter-spacing: .08em; }
  .mpg-progress-track { display: flex; flex: 1; gap: 5px; min-width: 0; }
  .mpg-progress-track span { position: relative; flex: 1; height: 27px; border: 1px solid var(--mpg-line); border-radius: 6px; background: rgba(255,255,255,.035); }
  .mpg-progress-track span::after { content: ""; position: absolute; inset: 4px; border-radius: 3px; background: transparent; }
  .mpg-progress-track span.is-done::after { background: var(--mpg-acid); }
  .mpg-progress-track span.is-current { border-color: var(--mpg-flare); }
  .mpg-progress-track span.is-current::after { background: rgba(239,120,83,.24); }
  .mpg-progress-track small { position: absolute; z-index: 1; inset: 0; display: grid; place-items: center; color: var(--mpg-muted); font-family: ui-monospace, monospace; font-size: 8px; }
  .mpg-progress-track span.is-done small { color: var(--mpg-acid-ink); font-weight: 900; }
  .mpg-progress-note { flex: none; color: var(--mpg-muted); font-size: 8px; text-align: right; }
  .mpg-progress-note b { display: block; color: var(--mpg-ink); font-family: ui-monospace, monospace; font-size: 12px; }

  .mpg-intent {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0 2px 8px;
  }
  .mpg-intent span { color: var(--mpg-dim); font-size: 9px; }
  .mpg-intent strong { color: var(--mpg-acid); font-size: 9px; font-weight: 900; }
  .mpg-intent button { min-height: 36px; padding: 0 9px; border: 1px solid var(--mpg-line); border-radius: 9px; color: var(--mpg-muted); background: rgba(255,255,255,.03); font-size: 8px; cursor: pointer; }

  .mpg-brief {
    display: grid;
    gap: 8px;
    margin: -1px 0 9px;
    padding: 12px;
    border: 1px solid var(--mpg-line-hi);
    border-radius: 13px;
    background: rgba(18,26,32,.96);
    animation: mpg-rise .2s ease both;
  }
  .mpg-brief p { margin: 0; color: #d4d6cd; font-size: 10px; line-height: 1.55; }
  .mpg-brief-row { display: flex; gap: 8px; align-items: baseline; }
  .mpg-brief-row b { flex: none; color: var(--mpg-acid); font-family: ui-monospace, monospace; font-size: 8px; }
  .mpg-brief-row span { color: var(--mpg-muted); font-size: 9px; line-height: 1.45; }

  .mpg-observation {
    position: relative;
    overflow: hidden;
    border: 1px solid var(--mpg-line-hi);
    border-radius: 17px;
    background: #0a0f12;
    box-shadow: 0 25px 65px rgba(0,0,0,.35);
  }
  .mpg-observation-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 34px;
    padding: 0 10px;
    border-bottom: 1px solid var(--mpg-line);
    background: rgba(18,26,32,.94);
  }
  .mpg-observation-head span { color: var(--mpg-muted); font-family: ui-monospace, monospace; font-size: 8px; letter-spacing: .05em; }
  .mpg-observation-head strong { color: var(--mpg-acid); font-family: ui-monospace, monospace; font-size: 9px; }
  .mpg-scene { position: relative; aspect-ratio: 9 / 12.3; overflow: hidden; touch-action: none; cursor: crosshair; background: #20231f; }
  .mpg-scene-content { position: absolute; inset: 0; transform-origin: center; will-change: transform; }
  .mpg-scene img { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; -webkit-user-drag: none; filter: saturate(.8) contrast(1.08) brightness(.9); }
  .mpg-scene-shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(4,7,11,.12), transparent 29%, rgba(4,7,11,.28)), linear-gradient(90deg, rgba(4,7,11,.14), transparent 20%, transparent 80%, rgba(4,7,11,.16)); }
  .mpg-scene-corner { position: absolute; top: 9px; right: 9px; padding: 5px 6px; border: 1px solid rgba(255,255,255,.19); border-radius: 6px; color: #e4e4d7; background: rgba(8,13,18,.68); font-family: ui-monospace, monospace; font-size: 7px; letter-spacing: .08em; pointer-events: none; backdrop-filter: blur(7px); }
  .mpg-hotspot { position: absolute; z-index: 4; width: 58px; height: 58px; margin: -29px 0 0 -29px; padding: 0; border: 0; border-radius: 50%; color: transparent; background: transparent; cursor: crosshair; }
  .mpg-hotspot.is-found { border: 2px solid var(--mpg-acid); color: var(--mpg-acid-ink); background: rgba(211,220,120,.24); box-shadow: 0 0 0 4px rgba(8,13,18,.3); cursor: default; animation: mpg-mark .24s ease both; }
  .mpg-hotspot.is-found b { display: grid; width: 100%; height: 100%; place-items: center; font-family: ui-monospace, monospace; font-size: 12px; }
  .mpg-scene-readout { position: absolute; bottom: 10px; left: 10px; z-index: 6; color: rgba(243,239,228,.72); font-family: ui-monospace, monospace; font-size: 7px; pointer-events: none; }
  .mpg-zoom-controls { position: absolute; right: 8px; bottom: 8px; z-index: 6; display: flex; gap: 5px; }
  .mpg-zoom-controls button { display: grid; width: 42px; height: 42px; place-items: center; border: 1px solid rgba(255,255,255,.22); border-radius: 10px; color: var(--mpg-ink); background: rgba(8,13,18,.78); font-family: ui-monospace, monospace; font-size: 16px; cursor: pointer; backdrop-filter: blur(8px); }
  .mpg-inspection-note { display: flex; align-items: center; min-height: 35px; padding: 8px 11px; border-top: 1px solid var(--mpg-line); color: var(--mpg-muted); background: rgba(18,26,32,.94); font-size: 9px; line-height: 1.45; }
  .mpg-inspection-note.is-hint { color: var(--mpg-yellow); }
  .mpg-inspection-note.is-success { color: var(--mpg-acid); }

  .mpg-bottom-dock {
    position: sticky;
    z-index: 8;
    bottom: 9px;
    display: grid;
    grid-template-columns: 1fr 1.1fr 1fr;
    gap: 5px;
    margin: 9px 0 0;
    padding: 5px;
    border: 1px solid var(--mpg-line-hi);
    border-radius: 15px;
    background: rgba(15,22,27,.9);
    box-shadow: 0 12px 34px rgba(0,0,0,.3);
    backdrop-filter: blur(15px);
  }
  .mpg-dock-button { display: grid; min-height: 48px; place-items: center; gap: 1px; border: 0; border-radius: 10px; color: var(--mpg-muted); background: transparent; font-size: 8px; cursor: pointer; }
  .mpg-dock-button b { color: var(--mpg-ink); font-family: ui-monospace, monospace; font-size: 11px; }
  .mpg-dock-button.is-primary { color: var(--mpg-acid-ink); background: var(--mpg-acid); }
  .mpg-dock-button.is-primary b { color: var(--mpg-acid-ink); }
  .mpg-dock-button:disabled { background: rgba(255,255,255,.03); }

  .mpg-subsystems { display: grid; gap: 8px; margin-top: 16px; padding-top: 13px; border-top: 1px solid var(--mpg-line); }
  .mpg-subsystems-head { display: flex; align-items: center; justify-content: space-between; }
  .mpg-subsystems-head span { color: var(--mpg-dim); font-size: 8px; font-weight: 850; letter-spacing: .12em; }
  .mpg-subsystems-head button { padding: 0; border: 0; color: var(--mpg-muted); background: transparent; font-size: 8px; cursor: pointer; }
  .mpg-mode-list { display: grid; grid-template-columns: 1.25fr 1fr 1fr; gap: 6px; }
  .mpg-mode { min-height: 54px; padding: 8px; border: 1px solid var(--mpg-line); border-radius: 10px; background: rgba(255,255,255,.025); }
  .mpg-mode strong { display: block; margin-bottom: 4px; color: var(--mpg-muted); font-family: ui-monospace, monospace; font-size: 8px; }
  .mpg-mode span { display: block; color: var(--mpg-dim); font-size: 7px; line-height: 1.45; }
  .mpg-mode.is-active { border-color: rgba(239,120,83,.5); background: rgba(239,120,83,.09); }
  .mpg-mode.is-active strong { color: var(--mpg-flare-soft); }
  .mpg-mode.is-active span { color: #c9c9bc; }

  .mpg-backdrop { position: fixed; z-index: 30; inset: 0; display: grid; align-items: end; justify-items: center; padding: 12px; background: rgba(3,6,8,.78); backdrop-filter: blur(11px); }
  .mpg-sheet { width: min(100%, 450px); max-height: calc(100dvh - 24px); overflow: auto; padding: 18px 15px 15px; border: 1px solid var(--mpg-line-hi); border-radius: 20px; background: #131d23; box-shadow: 0 25px 80px rgba(0,0,0,.5); animation: mpg-rise .25s cubic-bezier(.2,.8,.2,1) both; }
  .mpg-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 15px; }
  .mpg-sheet-head p { margin: 0 0 4px; color: var(--mpg-flare-soft); font-family: ui-monospace, monospace; font-size: 8px; font-weight: 900; letter-spacing: .13em; }
  .mpg-sheet-head h2 { margin: 0; font-size: 23px; letter-spacing: -.05em; }
  .mpg-sheet-copy { margin: 0 0 15px; color: #c9cbc3; font-size: 11px; line-height: 1.65; }
  .mpg-close { display: grid; width: 42px; height: 42px; flex: none; place-items: center; border: 1px solid var(--mpg-line); border-radius: 11px; color: var(--mpg-muted); background: rgba(255,255,255,.04); font-size: 19px; cursor: pointer; }
  .mpg-shot-list { display: grid; gap: 7px; margin-bottom: 14px; }
  .mpg-shot { display: grid; grid-template-columns: 46px 1fr auto; align-items: center; gap: 9px; min-height: 59px; padding: 8px 9px; border: 1px solid var(--mpg-line); border-radius: 12px; background: rgba(255,255,255,.03); }
  .mpg-shot b { color: var(--mpg-flare-soft); font-family: ui-monospace, monospace; font-size: 9px; }
  .mpg-shot strong { display: block; margin-bottom: 3px; font-size: 10px; }
  .mpg-shot span { color: var(--mpg-muted); font-size: 8px; }
  .mpg-shot em { color: var(--mpg-dim); font-size: 8px; font-style: normal; }
  .mpg-sheet-button { width: 100%; min-height: 49px; border: 0; border-radius: 13px; color: var(--mpg-acid-ink); background: var(--mpg-acid); font-size: 11px; font-weight: 900; cursor: pointer; }
  .mpg-sheet-button.secondary { margin-top: 7px; border: 1px solid var(--mpg-line); color: var(--mpg-ink); background: rgba(255,255,255,.045); }
  .mpg-success-badge { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; margin-bottom: 14px; padding: 14px; border: 1px solid rgba(211,220,120,.3); border-radius: 14px; background: rgba(211,220,120,.08); }
  .mpg-success-badge span { color: var(--mpg-muted); font-size: 9px; }
  .mpg-success-badge strong { color: var(--mpg-acid); font-family: ui-monospace, monospace; font-size: 28px; }
  .mpg-stat-list { display: grid; grid-template-columns: repeat(3,1fr); gap: 6px; margin-bottom: 15px; }
  .mpg-stat { padding: 10px 8px; border: 1px solid var(--mpg-line); border-radius: 10px; background: rgba(255,255,255,.03); }
  .mpg-stat strong { display: block; margin-bottom: 4px; font-family: ui-monospace, monospace; font-size: 15px; }
  .mpg-stat span { color: var(--mpg-dim); font-size: 7px; }
  .mpg-preference { display: flex; align-items: center; justify-content: space-between; min-height: 48px; border-bottom: 1px solid var(--mpg-line); color: #d7d5cc; font-size: 10px; }
  .mpg-switch { min-width: 61px; min-height: 33px; border: 1px solid var(--mpg-line); border-radius: 99px; color: var(--mpg-muted); background: rgba(255,255,255,.04); font-size: 8px; cursor: pointer; }
  .mpg-switch.is-on { border-color: rgba(211,220,120,.4); color: var(--mpg-acid); background: rgba(211,220,120,.1); }
  @keyframes mpg-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes mpg-mark { from { opacity: 0; transform: scale(.72); } to { opacity: 1; transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) { .mpg-root *, .mpg-root *::before, .mpg-root *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
  @media (min-width: 600px) { .mpg-root { padding: 20px 18px 35px; } }
`;

function formatTime(seconds: number) {
  return `00:${String(Math.max(0, seconds)).padStart(2, "0")}`;
}

export function MissionProgressive() {
  const [remaining, setRemaining] = useState(ROUND_TIME);
  const [paused, setPaused] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [message, setMessage] = useState("");
  const [briefOpen, setBriefOpen] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [muted, setMuted] = useState(true);
  const dragRef = useRef({ active: false, moved: false, x: 0, y: 0 });

  useEffect(() => {
    if (paused || sheet || found.length === ROUND.differences.length || remaining <= 0) return;
    const timer = window.setInterval(() => setRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [found.length, paused, remaining, sheet]);

  useEffect(() => {
    if (remaining === 0 && found.length < ROUND.differences.length) setMessage("时间到。本轮校验失败，复盘后再试。");
  }, [found.length, remaining]);

  function markDifference(id: string) {
    if (paused || remaining <= 0 || found.includes(id)) return;
    const next = [...found, id];
    setFound(next);
    setMessage(next.length === ROUND.differences.length ? "三处异常已锁定。质检通过。" : `已锁定 ${next.length} / 3，继续扫描。`);
    if (next.length === ROUND.differences.length) window.setTimeout(() => setSheet("success"), 320);
  }

  function missScene() {
    if (paused || remaining <= 0) return;
    setRemaining((current) => Math.max(0, current - 5));
    setMessage("未登记异常，扣除 5 秒。");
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
    setOffset((current) => ({ x: Math.max(-62, Math.min(62, current.x + dx / zoom)), y: Math.max(-62, Math.min(62, current.y + dy / zoom)) }));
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

  const timerTone = remaining <= 8 ? "is-critical" : remaining <= 15 ? "is-warning" : "";
  const progressPercent = (remaining / ROUND_TIME) * 100;
  const noteTone = message.includes("扣除") || message.includes("失败") ? "is-hint" : message.includes("通过") ? "is-success" : "";

  return (
    <div className="mpg-root">
      <style>{styles}</style>
      <header className="mpg-header">
        <div className="mpg-brand">
          <div className="mpg-mark" aria-hidden="true">M</div>
          <div className="mpg-brand-copy"><strong>MANCHA</strong><span>EPISODE 01 · FIELD SESSION</span></div>
        </div>
        <div className="mpg-header-actions">
          <span className="mpg-live"><i aria-hidden="true" />离线可玩</span>
          <button className="mpg-menu" type="button" onClick={() => setSheet("preferences")} aria-label="打开偏好设置">···</button>
        </div>
      </header>

      <section className="mpg-telemetry" aria-labelledby="mpg-title">
        <div className="mpg-telemetry-copy">
          <p className="mpg-eyebrow">危机倒计时 · 观察任务</p>
          <h1 id="mpg-title">最后一枚螺丝</h1>
          <span>帮林见星完成质检。别让异常进入下一镜。</span>
        </div>
        <div className={`mpg-time ${timerTone}`} aria-label={`剩余时间 ${remaining} 秒`}>
          <span className="mpg-time-label">TIME LEFT</span>
          <strong>{formatTime(remaining)}</strong>
          <small>{remaining <= 8 ? "立即锁定" : "保持扫描"}</small>
        </div>
        <div className={`mpg-time-bar ${timerTone}`} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((segment) => (
            <span key={segment}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, progressPercent / 100 * 6 - segment))})` }} /></span>
          ))}
        </div>
      </section>

      <section className="mpg-progress" aria-label="任务进度">
        <div className="mpg-progress-label"><b>01 / 03</b><span>SHOT PATH</span></div>
        <div className="mpg-progress-track">
          {shots.map((shot, index) => (
            <span className={`${index === 0 ? "is-current" : ""} ${index === 0 && found.length === ROUND.differences.length ? "is-done" : ""}`} key={shot.id}>
              <small>{index === 0 && found.length === ROUND.differences.length ? "OK" : shot.id.slice(-2)}</small>
            </span>
          ))}
        </div>
        <div className="mpg-progress-note"><b>{found.length} / 3</b>异常锁定</div>
      </section>

      <div className="mpg-intent">
        <span>受控找茬 · 第 1 轮 · 轻度</span>
        <strong>{Math.max(0, 2 - Math.min(2, found.length))} 次容错</strong>
        <button type="button" onClick={() => setBriefOpen((current) => !current)} aria-expanded={briefOpen}>{briefOpen ? "收起简报" : "任务简报"}</button>
      </div>

      {briefOpen && (
        <section className="mpg-brief" aria-label="任务简报">
          <p>两张图使用同一底图和裁切。找到 3 处受控异常，保证这一枚螺丝可以进入下一镜。</p>
          <div className="mpg-brief-row"><b>先看</b><span>右上设备，再扫仪表和下方螺帽。</span></div>
          <div className="mpg-brief-row"><b>操作</b><span>点按画面登记；拖动画面，或用右下按钮放大。</span></div>
        </section>
      )}

      <section className="mpg-observation" aria-label="观察画面">
        <div className="mpg-observation-head"><span>REF-E01-SH001-FIRST-v03</span><strong>{found.length} / 3 LOCKED</strong></div>
        <div
          className="mpg-scene"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => { dragRef.current.active = false; }}
          role="application"
          aria-label="可拖动、可缩放的场景画面"
        >
          <div className="mpg-scene-content" style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
            <img src="/__mockup/images/sh001-first-v03.png" alt="林见星在压缩区内抓住最后一枚螺丝" draggable={false} />
            {ROUND.differences.map((difference, index) => (
              <button
                className={`mpg-hotspot ${found.includes(difference.id) ? "is-found" : ""}`}
                key={difference.id}
                type="button"
                style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => { event.stopPropagation(); markDifference(difference.id); }}
                aria-label={found.includes(difference.id) ? `已找到：${difference.label}` : "登记画面差异"}
              >
                {found.includes(difference.id) && <b>{index + 1}</b>}
              </button>
            ))}
          </div>
          <div className="mpg-scene-shade" aria-hidden="true" />
          <span className="mpg-scene-corner">INSPECT / 01</span>
          <span className="mpg-scene-readout">{Math.round(zoom * 100)}% · DRAG TO PAN</span>
          <div className="mpg-zoom-controls" aria-label="缩放控制">
            <button type="button" onClick={() => changeZoom(-0.2)} aria-label="缩小">−</button>
            <button type="button" onClick={() => changeZoom(0.2)} aria-label="放大">+</button>
          </div>
        </div>
        <div className={`mpg-inspection-note ${noteTone}`} role="status">{message || "画面中的异常没有标记。逐区扫描，保持冷静。"}</div>
      </section>

      <nav className="mpg-bottom-dock" aria-label="单手操作">
        <button className="mpg-dock-button" type="button" disabled={hintUsed || found.length === ROUND.differences.length || remaining <= 0} onClick={() => { setHintUsed(true); setMessage("提示：优先检查右上设备，再扫仪表和下方螺帽。"); }}>
          <b>H1</b><span>{hintUsed ? "提示已用" : "提示"}</span>
        </button>
        <button className="mpg-dock-button is-primary" type="button" onClick={() => setPaused((current) => !current)}>
          <b>{paused ? "▶" : "Ⅱ"}</b><span>{paused ? "继续扫描" : "暂停计时"}</span>
        </button>
        <button className="mpg-dock-button" type="button" onClick={() => setSheet("brief")}>
          <b>i</b><span>任务重点</span>
        </button>
      </nav>

      <section className="mpg-subsystems" aria-label="本集任务">
        <div className="mpg-subsystems-head"><span>本集任务协议</span><button type="button" onClick={() => setSheet("shots")}>查看全部镜头</button></div>
        <div className="mpg-mode-list">
          {shots.map((shot, index) => <div className={`mpg-mode ${index === 0 ? "is-active" : ""}`} key={shot.id}><strong>{shot.id}</strong><span>{shot.mode}<br />{shot.state}</span></div>)}
        </div>
      </section>

      {sheet && (
        <div className="mpg-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setSheet(null); }}>
          {sheet === "brief" && (
            <section className="mpg-sheet" role="dialog" aria-modal="true" aria-labelledby="mpg-brief-title">
              <div className="mpg-sheet-head"><div><p>MISSION BRIEF</p><h2 id="mpg-brief-title">先完成这一镜</h2></div><button className="mpg-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <p className="mpg-sheet-copy">一只拇指就够了。点按登记异常，拖动查看边缘，右下角按钮控制缩放。误点会扣除 5 秒。</p>
              <div className="mpg-brief-row"><b>目标</b><span>锁定画面中的 3 处异常。</span></div>
              <div className="mpg-brief-row"><b>顺序</b><span>右上设备 → 仪表 → 下方螺帽。</span></div>
              <button className="mpg-sheet-button" type="button" onClick={() => setSheet(null)}>回到观察画面</button>
            </section>
          )}
          {sheet === "shots" && (
            <section className="mpg-sheet" role="dialog" aria-modal="true" aria-labelledby="mpg-shots-title">
              <div className="mpg-sheet-head"><div><p>EPISODE MAP</p><h2 id="mpg-shots-title">镜头任务图</h2></div><button className="mpg-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <p className="mpg-sheet-copy">每个镜头都是林见星的一次生存判断。先完成当前镜头，后续协议才会开放。</p>
              <div className="mpg-shot-list">{shots.map((shot) => <div className="mpg-shot" key={shot.id}><b>{shot.id}</b><div><strong>{shot.title}</strong><span>{shot.mode}</span></div><em>{shot.state}</em></div>)}</div>
              <button className="mpg-sheet-button" type="button" onClick={() => setSheet(null)}>返回当前任务</button>
            </section>
          )}
          {sheet === "preferences" && (
            <section className="mpg-sheet" role="dialog" aria-modal="true" aria-labelledby="mpg-preferences-title">
              <div className="mpg-sheet-head"><div><p>PLAYER CHANNEL</p><h2 id="mpg-preferences-title">播放偏好</h2></div><button className="mpg-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <div className="mpg-preference"><span>奖励视频声音</span><button className={`mpg-switch ${!muted ? "is-on" : ""}`} type="button" onClick={() => setMuted((current) => !current)}>{muted ? "已静音" : "播放声音"}</button></div>
              <div className="mpg-preference"><span>界面反馈</span><button className="mpg-switch is-on" type="button" onClick={() => setMessage("界面反馈已保持开启。")}>开启</button></div>
              <button className="mpg-sheet-button secondary" type="button" onClick={() => setSheet(null)}>完成</button>
            </section>
          )}
          {sheet === "success" && (
            <section className="mpg-sheet" role="dialog" aria-modal="true" aria-labelledby="mpg-success-title">
              <div className="mpg-sheet-head"><div><p>SHOT VERIFIED</p><h2 id="mpg-success-title">第一轮复核完成</h2></div><button className="mpg-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <div className="mpg-success-badge"><span>SH001 · 受控找茬<br />异常已锁定，协议继续</span><strong>S</strong></div>
              <div className="mpg-stat-list"><div className="mpg-stat"><strong>03</strong><span>发现异常</span></div><div className="mpg-stat"><strong>{hintUsed ? "01" : "00"}</strong><span>使用提示</span></div><div className="mpg-stat"><strong>{formatTime(ROUND_TIME - remaining)}</strong><span>用时</span></div></div>
              <p className="mpg-sheet-copy">质检结果已锁定。下一镜正在等待你的判断。</p>
              <button className="mpg-sheet-button" type="button" onClick={() => setSheet("shots")}>查看下一镜头</button>
              <button className="mpg-sheet-button secondary" type="button" onClick={() => setSheet(null)}>留在任务现场</button>
            </section>
          )}
        </div>
      )}

      {paused && !sheet && (
        <div className="mpg-backdrop">
          <section className="mpg-sheet" role="dialog" aria-modal="true" aria-labelledby="mpg-pause-title">
            <div className="mpg-sheet-head"><div><p>MISSION HOLD</p><h2 id="mpg-pause-title">任务已暂停</h2></div></div>
            <p className="mpg-sheet-copy">倒计时已冻结。画面不会替你标出答案，准备好后继续扫描。</p>
            <button className="mpg-sheet-button" type="button" onClick={() => setPaused(false)}>继续任务</button>
          </section>
        </div>
      )}
    </div>
  );
}