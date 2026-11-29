"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS } from "./difference-content";

const ROUND = DIFFERENCE_ROUNDS["sh001-r01"];
const ROUND_TIME = 36;

type Sheet = "brief" | "shots" | "preferences" | "success" | null;

const shots = [
  { id: "SH001", title: "最后一枚螺丝", mode: "受控找茬", state: "进行中" },
  { id: "SH003", title: "醒来的螺丝", mode: "导演选择", state: "锁定" },
  { id: "SH005", title: "警报顺序", mode: "镜头排序", state: "锁定" },
];

const styles = `
  .mt-root {
    --mt-ink: #f5efdf;
    --mt-muted: #a3a69e;
    --mt-dim: #69716e;
    --mt-night: #101416;
    --mt-panel: #1b2222;
    --mt-panel-hi: #242d2c;
    --mt-line: rgba(237, 229, 205, .14);
    --mt-line-hi: rgba(237, 229, 205, .28);
    --mt-lime: #d6df7e;
    --mt-lime-ink: #202818;
    --mt-coral: #f17b58;
    --mt-coral-soft: #ffb197;
    --mt-amber: #efc56b;
    width: min(100%, 460px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 12px 12px 26px;
    overflow: hidden;
    color: var(--mt-ink);
    background:
      radial-gradient(ellipse at 10% -15%, rgba(241, 123, 88, .24), transparent 46%),
      radial-gradient(ellipse at 110% 62%, rgba(214, 223, 126, .10), transparent 42%),
      var(--mt-night);
    font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif;
    isolation: isolate;
  }
  .mt-root::before {
    content: "";
    position: fixed;
    z-index: -1;
    inset: 0;
    pointer-events: none;
    opacity: .13;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.2'/%3E%3C/svg%3E");
    mix-blend-mode: screen;
  }
  .mt-root *, .mt-root *::before, .mt-root *::after { box-sizing: border-box; }
  .mt-root button { font: inherit; -webkit-tap-highlight-color: transparent; }
  .mt-root button:focus-visible { outline: 2px solid var(--mt-lime); outline-offset: 3px; }
  .mt-root button:disabled { cursor: not-allowed; opacity: .42; }
  .mt-header { display: flex; align-items: center; justify-content: space-between; min-height: 45px; margin-bottom: 11px; }
  .mt-brand { display: flex; align-items: center; gap: 9px; }
  .mt-mark {
    display: grid; width: 34px; height: 34px; place-items: center;
    border: 1px solid var(--mt-coral-soft); border-radius: 11px 11px 11px 3px;
    color: #2b1c15; background: var(--mt-coral); box-shadow: 0 10px 30px rgba(241,123,88,.15);
    font-family: ui-monospace, monospace; font-size: 17px; font-weight: 950;
  }
  .mt-brand-copy { display: grid; gap: 2px; }
  .mt-brand-copy strong { font-size: 13px; letter-spacing: .17em; }
  .mt-brand-copy span { color: var(--mt-dim); font-family: ui-monospace, monospace; font-size: 7px; letter-spacing: .12em; }
  .mt-header-actions { display: flex; align-items: center; gap: 6px; }
  .mt-live {
    display: flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 8px;
    border: 1px solid var(--mt-line); border-radius: 99px; color: var(--mt-muted);
    font-size: 8px; font-weight: 850;
  }
  .mt-live i { width: 6px; height: 6px; border-radius: 50%; background: var(--mt-lime); box-shadow: 0 0 0 3px rgba(214,223,126,.12); }
  .mt-icon {
    display: grid; width: 42px; height: 42px; place-items: center;
    border: 1px solid var(--mt-line); border-radius: 11px; color: var(--mt-muted);
    background: rgba(255,255,255,.035); cursor: pointer;
  }
  .mt-brief-toggle {
    display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%;
    padding: 12px 13px; border: 1px solid var(--mt-line); border-radius: 13px;
    color: var(--mt-ink); background: rgba(255,255,255,.035); cursor: pointer; text-align: left;
  }
  .mt-brief-toggle small { display: block; margin-bottom: 4px; color: var(--mt-coral-soft); font-family: ui-monospace, monospace; font-size: 8px; letter-spacing: .11em; }
  .mt-brief-toggle strong { display: block; font-size: 12px; }
  .mt-brief-toggle em { color: var(--mt-lime); font-size: 18px; font-style: normal; }
  .mt-brief { display: grid; gap: 7px; padding: 11px 13px 1px; animation: mt-reveal .2s ease both; }
  .mt-brief-row { display: grid; grid-template-columns: 42px 1fr; gap: 9px; color: var(--mt-muted); font-size: 9px; line-height: 1.5; }
  .mt-brief-row b { color: var(--mt-amber); font-family: ui-monospace, monospace; font-size: 8px; }

  .mt-timer-card {
    position: relative; display: grid; grid-template-columns: 1fr 132px; gap: 10px; align-items: center;
    min-height: 180px; margin-top: 10px; padding: 16px 13px 15px;
    border: 1px solid var(--mt-line-hi); border-radius: 20px;
    background: linear-gradient(135deg, rgba(39,47,45,.9), rgba(24,30,30,.94));
    box-shadow: 0 17px 42px rgba(0,0,0,.21), inset 0 1px 0 rgba(255,255,255,.045);
  }
  .mt-timer-card::after { content: "TACTILE MISSION INSTRUMENT / 01"; position: absolute; top: 10px; right: 14px; color: var(--mt-dim); font: 7px ui-monospace, monospace; letter-spacing: .08em; }
  .mt-timer-copy { padding-top: 17px; }
  .mt-eyebrow { margin: 0 0 9px; color: var(--mt-coral-soft); font: 800 8px ui-monospace, monospace; letter-spacing: .13em; }
  .mt-timer-copy h1 { max-width: 150px; margin: 0 0 11px; font-size: 25px; line-height: .98; letter-spacing: -.065em; }
  .mt-timer-copy p { margin: 0; color: var(--mt-muted); font-size: 9px; line-height: 1.55; }
  .mt-dial {
    position: relative; display: grid; width: 128px; height: 128px; place-items: center;
    border-radius: 50%; background: #171d1d; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06), 0 8px 18px rgba(0,0,0,.27);
  }
  .mt-dial svg { position: absolute; inset: 0; transform: rotate(-90deg); }
  .mt-dial-track { fill: none; stroke: rgba(245,239,223,.09); stroke-width: 7; }
  .mt-dial-progress { fill: none; stroke: var(--mt-lime); stroke-width: 7; stroke-linecap: round; transition: stroke-dashoffset .35s ease, stroke .2s ease; }
  .mt-dial.is-warning .mt-dial-progress { stroke: var(--mt-amber); }
  .mt-dial.is-critical .mt-dial-progress { stroke: var(--mt-coral); }
  .mt-dial-inner { position: relative; z-index: 1; display: grid; place-items: center; gap: 1px; text-align: center; }
  .mt-dial-inner span { color: var(--mt-muted); font: 8px ui-monospace, monospace; letter-spacing: .12em; }
  .mt-dial-inner strong { font: 800 29px ui-monospace, monospace; letter-spacing: -.08em; }
  .mt-dial-action {
    position: absolute; right: 1px; bottom: 2px; z-index: 2; display: grid; width: 37px; height: 37px;
    place-items: center; border: 3px solid #1b2222; border-radius: 50%; color: var(--mt-lime-ink);
    background: var(--mt-lime); box-shadow: 0 4px 12px rgba(0,0,0,.28); cursor: pointer; font-size: 13px;
  }
  .mt-timer-bar { height: 4px; margin-top: 11px; overflow: hidden; border-radius: 4px; background: rgba(245,239,223,.09); }
  .mt-timer-bar span { display: block; height: 100%; border-radius: inherit; background: var(--mt-lime); transition: width .35s ease, background .2s ease; }
  .mt-timer-bar.is-warning span { background: var(--mt-amber); }
  .mt-timer-bar.is-critical span { background: var(--mt-coral); }

  .mt-progress { display: grid; gap: 8px; margin: 12px 0 10px; padding: 10px 12px; border: 1px solid var(--mt-line); border-radius: 13px; background: rgba(255,255,255,.025); }
  .mt-progress-top { display: flex; justify-content: space-between; align-items: center; }
  .mt-progress-top b { color: var(--mt-lime); font: 11px ui-monospace, monospace; }
  .mt-progress-top span { color: var(--mt-dim); font: 8px ui-monospace, monospace; letter-spacing: .09em; }
  .mt-progress-track { display: grid; grid-template-columns: repeat(3,1fr); gap: 5px; }
  .mt-progress-track button { display: grid; gap: 5px; padding: 0; border: 0; color: var(--mt-dim); background: transparent; cursor: pointer; text-align: left; }
  .mt-progress-track button i { display: block; height: 5px; border-radius: 2px; background: rgba(245,239,223,.13); }
  .mt-progress-track button.is-current i { background: var(--mt-coral); }
  .mt-progress-track button.is-done i { background: var(--mt-lime); }
  .mt-progress-track button span { font: 8px ui-monospace, monospace; }
  .mt-progress-track button.is-current span { color: var(--mt-ink); }

  .mt-observation { margin-top: 11px; overflow: hidden; border: 1px solid var(--mt-line-hi); border-radius: 17px; background: var(--mt-panel); box-shadow: 0 18px 35px rgba(0,0,0,.2); }
  .mt-observation-head { display: flex; align-items: center; justify-content: space-between; min-height: 37px; padding: 0 11px; border-bottom: 1px solid var(--mt-line); background: rgba(28,36,35,.94); }
  .mt-observation-head span { color: var(--mt-muted); font: 8px ui-monospace, monospace; letter-spacing: .04em; }
  .mt-observation-head strong { color: var(--mt-lime); font: 9px ui-monospace, monospace; }
  .mt-scene { position: relative; aspect-ratio: 9 / 11; overflow: hidden; touch-action: none; cursor: crosshair; background: #242722; }
  .mt-scene-content { position: absolute; inset: 0; transform-origin: center; will-change: transform; transition: transform .2s ease; }
  .mt-scene img { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; -webkit-user-drag: none; filter: saturate(.77) contrast(1.08) brightness(.9); }
  .mt-scene-shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(4,7,11,.13), transparent 28%, rgba(4,7,11,.3)), linear-gradient(90deg, rgba(4,7,11,.12), transparent 20%, transparent 80%, rgba(4,7,11,.15)); }
  .mt-scene-corner { position: absolute; top: 9px; right: 9px; padding: 5px 6px; border: 1px solid rgba(255,255,255,.19); border-radius: 6px; color: #e4e4d7; background: rgba(8,13,18,.68); font: 7px ui-monospace, monospace; letter-spacing: .08em; pointer-events: none; }
  .mt-hotspot { position: absolute; z-index: 4; width: 58px; height: 58px; margin: -29px 0 0 -29px; padding: 0; border: 0; border-radius: 50%; color: transparent; background: transparent; cursor: crosshair; }
  .mt-hotspot.is-found { border: 2px solid var(--mt-lime); color: var(--mt-lime-ink); background: rgba(214,223,126,.25); box-shadow: 0 0 0 4px rgba(8,13,18,.3); cursor: default; animation: mt-pop .24s ease both; }
  .mt-hotspot.is-found b { display: grid; width: 100%; height: 100%; place-items: center; font: 12px ui-monospace, monospace; }
  .mt-scene-readout { position: absolute; bottom: 10px; left: 10px; z-index: 6; color: rgba(243,239,228,.72); font: 7px ui-monospace, monospace; pointer-events: none; }
  .mt-zoom-controls { position: absolute; right: 8px; bottom: 8px; z-index: 6; display: flex; gap: 5px; }
  .mt-zoom-controls button { display: grid; width: 42px; height: 42px; place-items: center; border: 1px solid rgba(255,255,255,.22); border-radius: 10px; color: var(--mt-ink); background: rgba(8,13,18,.78); font: 16px ui-monospace, monospace; cursor: pointer; backdrop-filter: blur(8px); }
  .mt-inspection-note { display: flex; align-items: center; min-height: 37px; padding: 8px 11px; border-top: 1px solid var(--mt-line); color: var(--mt-muted); background: rgba(25,32,32,.95); font-size: 9px; line-height: 1.45; }
  .mt-inspection-note.is-hint { color: var(--mt-amber); }
  .mt-inspection-note.is-success { color: var(--mt-lime); }

  .mt-thumb-console { display: grid; grid-template-columns: 1fr 1.45fr 1fr; gap: 6px; align-items: stretch; margin-top: 10px; padding: 6px; border: 1px solid var(--mt-line-hi); border-radius: 17px; background: rgba(19,26,27,.94); box-shadow: 0 14px 34px rgba(0,0,0,.3); backdrop-filter: blur(15px); }
  .mt-console-button { display: grid; min-height: 55px; place-items: center; gap: 2px; border: 0; border-radius: 11px; color: var(--mt-muted); background: transparent; cursor: pointer; }
  .mt-console-button b { color: var(--mt-ink); font: 11px ui-monospace, monospace; }
  .mt-console-button span { font-size: 8px; }
  .mt-console-button:hover { background: rgba(255,255,255,.05); }
  .mt-console-button.is-primary { color: var(--mt-lime-ink); background: var(--mt-lime); box-shadow: inset 0 -2px 0 rgba(32,40,24,.18); }
  .mt-console-button.is-primary b { color: var(--mt-lime-ink); font-size: 13px; }
  .mt-console-button.is-primary span { color: #465031; font-weight: 800; }
  .mt-subsystems { display: grid; gap: 8px; margin-top: 16px; padding-top: 13px; border-top: 1px solid var(--mt-line); }
  .mt-subsystems-head { display: flex; align-items: center; justify-content: space-between; }
  .mt-subsystems-head span { color: var(--mt-dim); font-size: 8px; font-weight: 850; letter-spacing: .12em; }
  .mt-subsystems-head button { padding: 0; border: 0; color: var(--mt-muted); background: transparent; font-size: 8px; cursor: pointer; }
  .mt-mode-list { display: grid; grid-template-columns: 1.25fr 1fr 1fr; gap: 6px; }
  .mt-mode { min-height: 54px; padding: 8px; border: 1px solid var(--mt-line); border-radius: 10px; background: rgba(255,255,255,.025); }
  .mt-mode strong { display: block; margin-bottom: 4px; color: var(--mt-muted); font: 8px ui-monospace, monospace; }
  .mt-mode span { display: block; color: var(--mt-dim); font-size: 7px; line-height: 1.45; }
  .mt-mode.is-active { border-color: rgba(241,123,88,.5); background: rgba(241,123,88,.09); }
  .mt-mode.is-active strong { color: var(--mt-coral-soft); }
  .mt-mode.is-active span { color: #c9c9bc; }

  .mt-backdrop { position: fixed; z-index: 30; inset: 0; display: grid; align-items: end; justify-items: center; padding: 12px; background: rgba(3,6,8,.78); backdrop-filter: blur(11px); }
  .mt-sheet { width: min(100%, 450px); max-height: calc(100dvh - 24px); overflow: auto; padding: 18px 15px 15px; border: 1px solid var(--mt-line-hi); border-radius: 20px; background: #1b2525; box-shadow: 0 25px 80px rgba(0,0,0,.5); animation: mt-rise .25s cubic-bezier(.2,.8,.2,1) both; }
  .mt-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 15px; }
  .mt-sheet-head p { margin: 0 0 4px; color: var(--mt-coral-soft); font: 900 8px ui-monospace, monospace; letter-spacing: .13em; }
  .mt-sheet-head h2 { margin: 0; font-size: 23px; letter-spacing: -.05em; }
  .mt-sheet-copy { margin: 0 0 15px; color: #c9cbc3; font-size: 11px; line-height: 1.65; }
  .mt-close { display: grid; width: 42px; height: 42px; flex: none; place-items: center; border: 1px solid var(--mt-line); border-radius: 11px; color: var(--mt-muted); background: rgba(255,255,255,.04); font-size: 19px; cursor: pointer; }
  .mt-shot-list { display: grid; gap: 7px; margin-bottom: 14px; }
  .mt-shot { display: grid; grid-template-columns: 46px 1fr auto; align-items: center; gap: 9px; min-height: 59px; padding: 8px 9px; border: 1px solid var(--mt-line); border-radius: 12px; background: rgba(255,255,255,.03); }
  .mt-shot b { color: var(--mt-coral-soft); font: 9px ui-monospace, monospace; }
  .mt-shot strong { display: block; margin-bottom: 3px; font-size: 10px; }
  .mt-shot span { color: var(--mt-muted); font-size: 8px; }
  .mt-shot em { color: var(--mt-dim); font-size: 8px; font-style: normal; }
  .mt-sheet-button { width: 100%; min-height: 49px; border: 0; border-radius: 13px; color: var(--mt-lime-ink); background: var(--mt-lime); font-size: 11px; font-weight: 900; cursor: pointer; }
  .mt-sheet-button.secondary { margin-top: 7px; border: 1px solid var(--mt-line); color: var(--mt-ink); background: rgba(255,255,255,.045); }
  .mt-preference { display: flex; align-items: center; justify-content: space-between; min-height: 56px; border-bottom: 1px solid var(--mt-line); color: var(--mt-muted); font-size: 10px; }
  .mt-switch { min-width: 76px; min-height: 32px; padding: 0 9px; border: 1px solid var(--mt-line-hi); border-radius: 99px; color: var(--mt-muted); background: rgba(255,255,255,.04); font-size: 8px; cursor: pointer; }
  .mt-switch.is-on { border-color: rgba(214,223,126,.55); color: var(--mt-lime-ink); background: var(--mt-lime); }
  .mt-success-badge { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; margin-bottom: 14px; padding: 14px; border: 1px solid rgba(214,223,126,.3); border-radius: 14px; background: rgba(214,223,126,.08); }
  .mt-success-badge span { color: var(--mt-muted); font-size: 9px; }
  .mt-success-badge strong { color: var(--mt-lime); font: 28px ui-monospace, monospace; }
  .mt-stat-list { display: grid; grid-template-columns: repeat(3,1fr); gap: 6px; margin-bottom: 15px; }
  .mt-stat { padding: 10px 8px; border: 1px solid var(--mt-line); border-radius: 10px; background: rgba(255,255,255,.03); }
  .mt-stat strong { display: block; margin-bottom: 4px; font: 15px ui-monospace, monospace; }
  .mt-stat span { color: var(--mt-dim); font-size: 7px; }
  @keyframes mt-pop { from { opacity: 0; transform: scale(.65); } to { opacity: 1; transform: scale(1); } }
  @keyframes mt-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes mt-reveal { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
  @media (min-width: 600px) { .mt-root { padding: 20px 18px 35px; } }
`;

function formatTime(seconds: number) {
  return `00:${String(Math.max(0, seconds)).padStart(2, "0")}`;
}

export function MissionTactile() {
  const [remaining, setRemaining] = useState(ROUND_TIME);
  const [paused, setPaused] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [message, setMessage] = useState("用一根拇指扫描，点按异常处。");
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
    setOffset((current) => ({
      x: Math.max(-62, Math.min(62, current.x + dx / zoom)),
      y: Math.max(-62, Math.min(62, current.y + dy / zoom)),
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

  function togglePause() {
    if (remaining <= 0 || found.length === ROUND.differences.length) return;
    setPaused((current) => !current);
    setMessage(paused ? "扫描已恢复。用一根拇指继续。" : "计时已冻结。");
  }

  function useHint() {
    if (hintUsed || remaining <= 0 || paused) return;
    setHintUsed(true);
    setRemaining((current) => Math.max(0, current - 3));
    setMessage("提示：先看右上设备的警示灯。");
  }

  const timerTone = remaining <= 8 ? "is-critical" : remaining <= 15 ? "is-warning" : "";
  const progressPercent = (remaining / ROUND_TIME) * 100;
  const noteTone = message.includes("扣除") || message.includes("失败") ? "is-hint" : message.includes("通过") ? "is-success" : "";
  const circumference = 2 * Math.PI * 50;

  return (
    <div className="mt-root">
      <style>{styles}</style>
      <header className="mt-header">
        <div className="mt-brand">
          <div className="mt-mark" aria-hidden="true">M</div>
          <div className="mt-brand-copy"><strong>MANCHA</strong><span>EPISODE 01 · FIELD SESSION</span></div>
        </div>
        <div className="mt-header-actions">
          <span className="mt-live"><i aria-hidden="true" />离线可玩</span>
          <button className="mt-icon" type="button" onClick={() => setSheet("preferences")} aria-label="打开偏好设置">···</button>
        </div>
      </header>

      <button className="mt-brief-toggle" type="button" onClick={() => setBriefOpen((current) => !current)} aria-expanded={briefOpen}>
        <span><small>MISSION 01 / 03</small><strong>设备局部复核 · 现在只做这一件事</strong></span>
        <em aria-hidden="true">{briefOpen ? "−" : "+"}</em>
      </button>
      {briefOpen && (
        <div className="mt-brief">
          <div className="mt-brief-row"><b>目标</b><span>锁定画面中的 3 处异常，先看右上设备。</span></div>
          <div className="mt-brief-row"><b>手势</b><span>点按登记；拖动画面，或用右下按钮放大。</span></div>
        </div>
      )}

      <section className="mt-timer-card" aria-labelledby="mt-title">
        <div className="mt-timer-copy">
          <p className="mt-eyebrow">危机倒计时 · 触感模式</p>
          <h1 id="mt-title">把异常<br />按住。</h1>
          <p>视线先到，拇指随后。别让画面替你做判断。</p>
          <div className={`mt-timer-bar ${timerTone}`} aria-hidden="true"><span style={{ width: `${progressPercent}%` }} /></div>
        </div>
        <div className={`mt-dial ${timerTone}`} aria-label={`剩余时间 ${remaining} 秒`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="mt-dial-track" cx="60" cy="60" r="50" />
            <circle className="mt-dial-progress" cx="60" cy="60" r="50" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - remaining / ROUND_TIME)} />
          </svg>
          <div className="mt-dial-inner"><span>TIME LEFT</span><strong>{formatTime(remaining)}</strong></div>
          <button className="mt-dial-action" type="button" onClick={togglePause} aria-label={paused ? "继续计时" : "暂停计时"}>{paused ? "▶" : "Ⅱ"}</button>
        </div>
      </section>

      <section className="mt-progress" aria-label="任务进度">
        <div className="mt-progress-top"><b>{found.length} / 3 LOCKED</b><span>SHOT PATH · 01</span></div>
        <div className="mt-progress-track">
          {shots.map((shot, index) => (
            <button type="button" key={shot.id} className={`${index === 0 ? "is-current" : ""} ${index === 0 && found.length === ROUND.differences.length ? "is-done" : ""}`} onClick={() => index === 0 ? setMessage("当前镜头已锁定在这里。") : setMessage(`${shot.id} 尚未开放。`)}>
              <i aria-hidden="true" /><span>{shot.id} · {index === 0 ? "CURRENT" : "LOCKED"}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-observation" aria-label="观察画面">
        <div className="mt-observation-head"><span>REF-E01-SH001-FIRST-v03</span><strong>{found.length} / 3 LOCKED</strong></div>
        <div className="mt-scene" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={() => { dragRef.current.active = false; }}>
          <div className="mt-scene-content" style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
            <img src="/__mockup/images/sh001-first-v03.png" alt="设备局部复核观察画面" draggable="false" />
            <div className="mt-scene-shade" />
            {ROUND.differences.map((difference, index) => (
              <button
                key={difference.id}
                type="button"
                className={`mt-hotspot ${found.includes(difference.id) ? "is-found" : ""}`}
                style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
                onClick={(event) => { event.stopPropagation(); markDifference(difference.id); }}
                aria-label={found.includes(difference.id) ? `${difference.label}，已锁定` : "检查此处"}
              >
                {found.includes(difference.id) && <b>{String(index + 1).padStart(2, "0")}</b>}
              </button>
            ))}
          </div>
          <div className="mt-scene-corner">DRAG / TAP TO INSPECT</div>
          <div className="mt-scene-readout">X {String(Math.round(offset.x)).padStart(3, "0")} · MAG {zoom.toFixed(1)}×</div>
          <div className="mt-zoom-controls">
            <button type="button" onClick={() => changeZoom(-0.2)} aria-label="缩小">−</button>
            <button type="button" onClick={() => changeZoom(0.2)} aria-label="放大">+</button>
          </div>
        </div>
        <div className={`mt-inspection-note ${noteTone}`} role="status">{message}</div>
      </section>

      <div className="mt-thumb-console" aria-label="拇指控制台">
        <button className="mt-console-button" type="button" onClick={() => setSheet("brief")}><b>01</b><span>任务简报</span></button>
        <button className="mt-console-button is-primary" type="button" onClick={togglePause}><b>{paused ? "继续扫描" : "暂停扫描"}</b><span>{paused ? "RESUME" : "HOLD TIMER"}</span></button>
        <button className="mt-console-button" type="button" onClick={useHint} disabled={hintUsed || remaining <= 0}><b>{hintUsed ? "USED" : "−3s"}</b><span>{hintUsed ? "提示已用" : "要个提示"}</span></button>
      </div>

      <section className="mt-subsystems">
        <div className="mt-subsystems-head"><span>ACTIVE SUBSYSTEMS</span><button type="button" onClick={() => setSheet("shots")}>查看任务图 →</button></div>
        <div className="mt-mode-list">
          <div className="mt-mode is-active"><strong>受控找茬</strong><span>只标记确实看见的异常。</span></div>
          <div className="mt-mode"><strong>一拇指</strong><span>轻点锁定，拖动取景。</span></div>
          <div className="mt-mode"><strong>离线</strong><span>现场信号已隔离。</span></div>
        </div>
      </section>

      {sheet && (
        <div className="mt-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setSheet(null); }}>
          {sheet === "brief" && (
            <section className="mt-sheet" role="dialog" aria-modal="true" aria-labelledby="mt-brief-title">
              <div className="mt-sheet-head"><div><p>MISSION BRIEF</p><h2 id="mt-brief-title">先完成这一镜</h2></div><button className="mt-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <p className="mt-sheet-copy">一只拇指就够了。点按登记异常，拖动查看边缘，右下角按钮控制缩放。误点会扣除 5 秒。</p>
              <div className="mt-brief-row"><b>目标</b><span>锁定画面中的 3 处异常。</span></div>
              <div className="mt-brief-row"><b>顺序</b><span>右上设备 → 仪表 → 下方螺帽。</span></div>
              <button className="mt-sheet-button" type="button" onClick={() => setSheet(null)}>回到观察画面</button>
            </section>
          )}
          {sheet === "shots" && (
            <section className="mt-sheet" role="dialog" aria-modal="true" aria-labelledby="mt-shots-title">
              <div className="mt-sheet-head"><div><p>EPISODE MAP</p><h2 id="mt-shots-title">镜头任务图</h2></div><button className="mt-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <p className="mt-sheet-copy">每个镜头都是林见星的一次生存判断。先完成当前镜头，后续协议才会开放。</p>
              <div className="mt-shot-list">{shots.map((shot) => <div className="mt-shot" key={shot.id}><b>{shot.id}</b><div><strong>{shot.title}</strong><span>{shot.mode}</span></div><em>{shot.state}</em></div>)}</div>
              <button className="mt-sheet-button" type="button" onClick={() => setSheet(null)}>返回当前任务</button>
            </section>
          )}
          {sheet === "preferences" && (
            <section className="mt-sheet" role="dialog" aria-modal="true" aria-labelledby="mt-preferences-title">
              <div className="mt-sheet-head"><div><p>PLAYER CHANNEL</p><h2 id="mt-preferences-title">播放偏好</h2></div><button className="mt-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <div className="mt-preference"><span>奖励视频声音</span><button className={`mt-switch ${!muted ? "is-on" : ""}`} type="button" onClick={() => setMuted((current) => !current)}>{muted ? "已静音" : "播放声音"}</button></div>
              <div className="mt-preference"><span>界面反馈</span><button className="mt-switch is-on" type="button" onClick={() => setMessage("界面反馈已保持开启。")}>开启</button></div>
              <button className="mt-sheet-button secondary" type="button" onClick={() => setSheet(null)}>完成</button>
            </section>
          )}
          {sheet === "success" && (
            <section className="mt-sheet" role="dialog" aria-modal="true" aria-labelledby="mt-success-title">
              <div className="mt-sheet-head"><div><p>SHOT VERIFIED</p><h2 id="mt-success-title">第一轮复核完成</h2></div><button className="mt-close" type="button" onClick={() => setSheet(null)} aria-label="关闭">×</button></div>
              <div className="mt-success-badge"><span>SH001 · 受控找茬<br />异常已锁定，协议继续</span><strong>S</strong></div>
              <div className="mt-stat-list"><div className="mt-stat"><strong>03</strong><span>发现异常</span></div><div className="mt-stat"><strong>{hintUsed ? "01" : "00"}</strong><span>使用提示</span></div><div className="mt-stat"><strong>{formatTime(ROUND_TIME - remaining)}</strong><span>用时</span></div></div>
              <p className="mt-sheet-copy">质检结果已锁定。下一镜正在等待你的判断。</p>
              <button className="mt-sheet-button" type="button" onClick={() => setSheet("shots")}>查看下一镜头</button>
              <button className="mt-sheet-button secondary" type="button" onClick={() => setSheet(null)}>留在任务现场</button>
            </section>
          )}
        </div>
      )}

      {paused && !sheet && (
        <div className="mt-backdrop">
          <section className="mt-sheet" role="dialog" aria-modal="true" aria-labelledby="mt-pause-title">
            <div className="mt-sheet-head"><div><p>MISSION HOLD</p><h2 id="mt-pause-title">任务已暂停</h2></div></div>
            <p className="mt-sheet-copy">倒计时已冻结。画面不会替你标出答案，准备好后继续扫描。</p>
            <button className="mt-sheet-button" type="button" onClick={togglePause}>继续任务</button>
          </section>
        </div>
      )}
    </div>
  );
}