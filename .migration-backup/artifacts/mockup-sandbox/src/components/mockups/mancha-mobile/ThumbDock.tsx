"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS, type DifferenceDefinition } from "./difference-content";

type Overlay = "pause" | "recap" | null;

const INITIAL_DIFFERENCES = DIFFERENCE_ROUNDS["sh001-r01"].differences;
const SCENE_IMAGE = "/__mockup/images/sh001-first-v03.png";

function Marker({ difference, found }: { difference: DifferenceDefinition; found: boolean }) {
  if (!found) return null;
  return (
    <span
      className="td-marker"
      style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
      aria-label={`已标记：${difference.label}`}
    >
      <i />
    </span>
  );
}

export function ThumbDock() {
  const [found, setFound] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [hintId, setHintId] = useState<string | null>(null);
  const [notice, setNotice] = useState("轻触登记差异；双指或拖动移动观察窗。");
  const [timeLeft, setTimeLeft] = useState(30);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [settled, setSettled] = useState(false);
  const [muted, setMuted] = useState(true);
  const [language, setLanguage] = useState<"中" | "EN">("中");
  const sceneRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({
    id: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const progress = useMemo(
    () => Math.round((found.length / INITIAL_DIFFERENCES.length) * 100),
    [found.length],
  );
  const activeHint = INITIAL_DIFFERENCES.find((item) => item.id === hintId);
  const timeTone = timeLeft <= 8 ? "critical" : timeLeft <= 15 ? "warning" : "steady";

  useEffect(() => {
    if (settled || overlay === "pause" || timeLeft === 0) return;
    const interval = window.setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          setNotice("倒计时已结束，本回合判定失败。");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [overlay, settled]);

  function inspectAt(clientX: number, clientY: number) {
    if (!sceneRef.current || settled || timeLeft === 0) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const localX = (clientX - rect.left - rect.width / 2 - pan.x) / zoom + rect.width / 2;
    const localY = (clientY - rect.top - rect.height / 2 - pan.y) / zoom + rect.height / 2;
    const x = (localX / rect.width) * 100;
    const y = (localY / rect.height) * 100;
    const hit = INITIAL_DIFFERENCES.find((item) => (
      Math.abs(item.x - x) < 9 && Math.abs(item.y - y) < 11
    ));

    if (!hit) {
      setMistakes((value) => Math.min(3, value + 1));
      setNotice("这里没有登记差异，已消耗 1 次容错。");
      return;
    }
    if (found.includes(hit.id)) {
      setNotice("这一处已经标记过了，不会重复扣除容错。");
      return;
    }
    const next = [...found, hit.id];
    setFound(next);
    setHintId(null);
    if (next.length === INITIAL_DIFFERENCES.length) {
      setNotice("三处异常已锁定，可以提交质检结果。");
    } else {
      setNotice(`已锁定：${hit.label}`);
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    pointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current;
    if (pointer.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    if (distance > 7) pointer.moved = true;
    if (zoom <= 1 || !pointer.moved) return;
    const dx = event.clientX - pointer.lastX;
    const dy = event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    setPan((value) => ({
      x: Math.max(-48, Math.min(48, value.x + dx)),
      y: Math.max(-48, Math.min(48, value.y + dy)),
    }));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current;
    if (pointer.id !== event.pointerId) return;
    if (!pointer.moved) inspectAt(event.clientX, event.clientY);
    pointer.id = -1;
  }

  function changeZoom(next: number) {
    const value = Math.max(1, Math.min(2.6, Number(next.toFixed(1))));
    setZoom(value);
    if (value === 1) setPan({ x: 0, y: 0 });
    setNotice(value === 1 ? "观察窗已回到原始倍率。" : `观察窗倍率 ${value.toFixed(1)}×，可拖动平移。`);
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setNotice("观察窗已归中，先扫右上设备，再看下方螺帽。");
  }

  function useHint() {
    if (hints >= 1 || found.length === INITIAL_DIFFERENCES.length) return;
    const nextHint = INITIAL_DIFFERENCES.find((item) => !found.includes(item.id));
    setHints(1);
    setHintId(nextHint?.id ?? null);
    setNotice("提示已接入观察窗，放大后确认细节。");
  }

  function resetRound() {
    setFound([]);
    setMistakes(0);
    setHints(0);
    setHintId(null);
    setNotice("回合已重置，先扫右上设备，再看下方螺帽。");
    setTimeLeft(30);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSettled(false);
    setOverlay(null);
  }

  function confirmRound() {
    if (found.length === INITIAL_DIFFERENCES.length) {
      setSettled(true);
      return;
    }
    setNotice(`继续观察，当前还差 ${INITIAL_DIFFERENCES.length - found.length} 处。`);
  }

  const sceneStyle = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
  };

  return (
    <main className="td-app">
      <style>{`
        .td-app {
          --td-ink: #eff5ef;
          --td-muted: #9bb0a8;
          --td-dim: #658078;
          --td-bg: #071517;
          --td-panel: #0d2425;
          --td-panel-deep: #091b1d;
          --td-line: rgba(210, 237, 220, .15);
          --td-line-strong: rgba(210, 237, 220, .28);
          --td-copper: #db8050;
          --td-copper-soft: #f1ad79;
          --td-mint: #c6f3cd;
          --td-mint-ink: #0c2720;
          min-height: 100dvh;
          overflow-x: hidden;
          background:
            radial-gradient(circle at 12% 1%, rgba(60, 125, 106, .18), transparent 24rem),
            radial-gradient(circle at 95% 86%, rgba(185, 92, 53, .12), transparent 23rem),
            linear-gradient(180deg, #0a2022 0%, var(--td-bg) 56%);
          color: var(--td-ink);
          font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
        }
        .td-app *, .td-app *::before, .td-app *::after { box-sizing: border-box; }
        .td-app button { font: inherit; -webkit-tap-highlight-color: transparent; }
        .td-app button:focus-visible {
          outline: 2px solid var(--td-mint);
          outline-offset: 3px;
        }
        .td-frame {
          width: min(100%, 540px);
          min-height: 100dvh;
          margin: 0 auto;
          padding: 14px 13px 154px;
        }
        .td-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 42px;
          margin-bottom: 12px;
        }
        .td-brand { display: flex; align-items: center; gap: 10px; }
        .td-mark {
          display: grid;
          width: 34px;
          height: 34px;
          place-items: center;
          border: 1px solid rgba(241, 173, 121, .72);
          border-radius: 10px 10px 10px 3px;
          background: var(--td-copper);
          color: #28140d;
          font-size: 18px;
          font-weight: 950;
          transform: rotate(-4deg);
        }
        .td-brand-copy { display: grid; gap: 2px; }
        .td-brand-copy strong { font-size: 14px; letter-spacing: .1em; }
        .td-brand-copy small { color: var(--td-muted); font-size: 8px; letter-spacing: .16em; }
        .td-top-actions { display: flex; align-items: center; gap: 7px; }
        .td-icon {
          display: grid;
          min-width: 42px;
          min-height: 42px;
          place-items: center;
          border: 1px solid var(--td-line);
          border-radius: 12px;
          background: rgba(12, 38, 39, .8);
          color: var(--td-ink);
          cursor: pointer;
          font-size: 10px;
          font-weight: 850;
        }
        .td-icon.is-on { color: var(--td-mint); border-color: rgba(198, 243, 205, .42); }
        .td-status {
          display: none;
          align-items: center;
          min-height: 25px;
          padding: 0 9px;
          border: 1px solid rgba(198, 243, 205, .24);
          border-radius: 99px;
          color: var(--td-mint);
          font-size: 8px;
          font-weight: 800;
        }
        .td-status::before {
          content: "";
          width: 5px;
          height: 5px;
          margin-right: 5px;
          border-radius: 50%;
          background: var(--td-mint);
        }
        .td-progress {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 7px;
          margin: 0 2px 14px;
        }
        .td-shot {
          display: grid;
          grid-template-columns: 29px 1fr;
          min-height: 48px;
          align-items: center;
          gap: 7px;
          padding: 5px 7px;
          border: 1px solid var(--td-line);
          border-radius: 12px;
          background: rgba(10, 36, 37, .65);
          color: var(--td-dim);
          text-align: left;
        }
        .td-shot.is-current {
          border-color: rgba(219, 128, 80, .8);
          background: rgba(91, 51, 36, .42);
          color: var(--td-ink);
        }
        .td-shot:disabled { cursor: default; opacity: .62; }
        .td-shot-index {
          display: grid;
          width: 27px;
          height: 27px;
          place-items: center;
          border: 1px solid var(--td-line-strong);
          border-radius: 8px;
          font-family: ui-monospace, monospace;
          font-size: 9px;
          font-weight: 900;
        }
        .td-shot.is-current .td-shot-index { border-color: var(--td-copper-soft); color: var(--td-copper-soft); }
        .td-shot-copy { display: grid; gap: 1px; min-width: 0; }
        .td-shot-copy strong { font-family: ui-monospace, monospace; font-size: 9px; letter-spacing: .08em; }
        .td-shot-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 8px; }
        .td-context {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin: 0 2px 11px;
        }
        .td-kicker { color: var(--td-copper-soft); font-size: 9px; font-weight: 900; letter-spacing: .12em; }
        .td-context h1 { margin: 4px 0 0; font-size: clamp(25px, 7vw, 35px); line-height: 1.02; letter-spacing: -.06em; }
        .td-context-meta { display: grid; flex: none; justify-items: end; gap: 5px; color: var(--td-muted); font-size: 9px; text-align: right; }
        .td-context-meta strong { color: var(--td-mint); font-family: ui-monospace, monospace; font-size: 18px; }
        .td-context-meta strong small { font-size: 9px; }
        .td-context-meta .critical { color: #ff9f82; }
        .td-context-meta .warning { color: var(--td-copper-soft); }
        .td-context-meta span { color: var(--td-dim); }
        .td-brief {
          display: grid;
          gap: 5px;
          margin: 0 2px 11px;
          padding: 10px 12px;
          border-left: 2px solid var(--td-copper);
          background: rgba(219, 128, 80, .085);
        }
        .td-brief strong { color: var(--td-copper-soft); font-size: 9px; letter-spacing: .1em; }
        .td-brief p { margin: 0; color: #c7d6cc; font-size: 11px; line-height: 1.55; }
        .td-mode-strip {
          display: flex;
          align-items: center;
          gap: 6px;
          overflow: hidden;
          margin: 0 2px 11px;
          color: var(--td-dim);
          font-size: 8px;
          white-space: nowrap;
        }
        .td-mode-strip strong { flex: none; color: var(--td-muted); font-weight: 800; }
        .td-mode-strip span { padding: 5px 7px; border: 1px solid var(--td-line); border-radius: 99px; background: rgba(13, 42, 43, .55); }
        .td-mode-strip span.is-current { border-color: rgba(219, 128, 80, .54); color: var(--td-copper-soft); background: rgba(219, 128, 80, .1); }
        .td-instrument {
          position: relative;
          overflow: hidden;
          border: 1px solid var(--td-line-strong);
          border-radius: 21px;
          background: #061113;
          box-shadow: 0 22px 58px rgba(0, 0, 0, .3);
        }
        .td-instrument::before {
          content: "";
          position: absolute;
          z-index: 4;
          inset: 9px;
          pointer-events: none;
          border: 1px solid rgba(198, 243, 205, .18);
          border-radius: 14px;
        }
        .td-instrument-head {
          position: relative;
          z-index: 5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 38px;
          padding: 0 13px;
          border-bottom: 1px solid var(--td-line);
          background: rgba(9, 28, 29, .86);
          color: var(--td-muted);
          font-size: 9px;
          letter-spacing: .08em;
        }
        .td-instrument-head strong { color: var(--td-mint); font-family: ui-monospace, monospace; }
        .td-scene {
          position: relative;
          aspect-ratio: 1.04 / 1;
          overflow: hidden;
          cursor: crosshair;
          touch-action: none;
          user-select: none;
        }
        .td-scene-content { position: absolute; inset: 0; transform-origin: center; will-change: transform; }
        .td-scene-content img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          filter: saturate(.72) contrast(1.08) sepia(.08);
          -webkit-user-drag: none;
        }
        .td-scanline {
          position: absolute;
          z-index: 3;
          right: 0;
          bottom: 0;
          left: 0;
          height: 1px;
          background: rgba(198, 243, 205, .55);
          box-shadow: 0 0 16px rgba(198, 243, 205, .45);
          opacity: .4;
          animation: td-scan 4s linear infinite;
          pointer-events: none;
        }
        .td-corner {
          position: absolute;
          z-index: 5;
          width: 18px;
          height: 18px;
          border-color: rgba(198, 243, 205, .7);
          pointer-events: none;
        }
        .td-corner.tl { top: 16px; left: 16px; border-top: 1px solid; border-left: 1px solid; }
        .td-corner.tr { top: 16px; right: 16px; border-top: 1px solid; border-right: 1px solid; }
        .td-corner.bl { bottom: 16px; left: 16px; border-bottom: 1px solid; border-left: 1px solid; }
        .td-corner.br { right: 16px; bottom: 16px; border-right: 1px solid; border-bottom: 1px solid; }
        .td-marker {
          position: absolute;
          z-index: 7;
          display: grid;
          width: 42px;
          height: 42px;
          margin: -21px 0 0 -21px;
          place-items: center;
          border: 1px solid var(--td-mint);
          border-radius: 50%;
          background: rgba(198, 243, 205, .16);
          box-shadow: 0 0 0 5px rgba(7, 21, 23, .35);
          pointer-events: none;
          animation: td-lock 280ms ease-out both;
        }
        .td-marker i { width: 5px; height: 5px; border-radius: 50%; background: var(--td-mint); }
        .td-hint-ring {
          position: absolute;
          z-index: 6;
          width: 58px;
          height: 58px;
          margin: -29px 0 0 -29px;
          border: 1px dashed var(--td-copper-soft);
          border-radius: 50%;
          box-shadow: 0 0 0 5px rgba(219, 128, 80, .1);
          pointer-events: none;
          animation: td-hint 1.1s ease-in-out infinite;
        }
        .td-instrument-foot {
          display: flex;
          min-height: 42px;
          align-items: center;
          justify-content: space-between;
          padding: 0 13px;
          border-top: 1px solid var(--td-line);
          color: var(--td-muted);
          font-size: 9px;
        }
        .td-instrument-foot span:last-child { color: var(--td-mint); font-family: ui-monospace, monospace; }
        .td-notice {
          min-height: 32px;
          margin: 10px 2px 0;
          padding: 8px 10px;
          border: 1px solid var(--td-line);
          border-radius: 10px;
          color: var(--td-muted);
          font-size: 9px;
          line-height: 1.45;
          text-align: center;
        }
        .td-notice.is-active { border-color: rgba(219, 128, 80, .42); color: var(--td-copper-soft); }
        .td-lower-note {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin: 9px 2px 0;
          color: var(--td-dim);
          font-size: 8px;
        }
        .td-lower-note strong { color: var(--td-muted); font-weight: 700; }
        .td-dock-wrap {
          position: fixed;
          z-index: 20;
          right: 0;
          bottom: 0;
          left: 0;
          display: flex;
          justify-content: center;
          padding: 10px 12px max(12px, env(safe-area-inset-bottom));
          border-top: 1px solid var(--td-line);
          background: rgba(5, 18, 20, .92);
          backdrop-filter: blur(18px);
        }
        .td-dock {
          display: grid;
          width: min(100%, 516px);
          grid-template-columns: 1fr 1fr 1.42fr 1fr 1fr;
          gap: 6px;
          align-items: end;
        }
        .td-dock button {
          min-height: 56px;
          border: 1px solid var(--td-line);
          border-radius: 15px;
          background: rgba(13, 42, 43, .92);
          color: var(--td-ink);
          cursor: pointer;
          font-size: 10px;
          font-weight: 850;
          transition: transform 160ms ease, opacity 160ms ease, border-color 160ms ease;
        }
        .td-dock button:active { transform: translateY(2px); }
        .td-dock button strong { display: block; color: var(--td-mint); font-size: 18px; line-height: 1; }
        .td-dock button span { display: block; margin-top: 3px; color: var(--td-muted); font-size: 8px; }
        .td-dock button:disabled { cursor: default; opacity: .38; }
        .td-dock .td-confirm {
          min-height: 67px;
          border-color: rgba(198, 243, 205, .52);
          background: var(--td-mint);
          color: var(--td-mint-ink);
          transform: translateY(-5px);
          box-shadow: 0 10px 28px rgba(0, 0, 0, .28);
        }
        .td-dock .td-confirm:active { transform: translateY(-3px); }
        .td-dock .td-confirm strong, .td-dock .td-confirm span { color: var(--td-mint-ink); }
        .td-dock .td-hint strong { color: var(--td-copper-soft); }
        .td-dock .td-pan strong { font-size: 16px; }
        .td-modal-backdrop {
          position: fixed;
          z-index: 50;
          inset: 0;
          display: grid;
          align-items: end;
          justify-items: center;
          padding: 12px;
          background: rgba(2, 10, 12, .78);
          backdrop-filter: blur(12px);
        }
        .td-sheet {
          width: min(100%, 516px);
          padding: 20px 17px 17px;
          border: 1px solid var(--td-line-strong);
          border-radius: 22px;
          background: linear-gradient(145deg, #123031, #0a1b1d);
          box-shadow: 0 28px 90px rgba(0, 0, 0, .55);
          animation: td-sheet-in .3s cubic-bezier(.2, .8, .2, 1) both;
        }
        .td-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .td-sheet-kicker { color: var(--td-copper-soft); font-size: 9px; font-weight: 900; letter-spacing: .13em; }
        .td-sheet h2 { margin: 7px 0 5px; font-size: 25px; letter-spacing: -.045em; }
        .td-sheet p { margin: 0 0 16px; color: #bdd0c4; font-size: 11px; line-height: 1.65; }
        .td-close {
          display: grid;
          min-width: 44px;
          min-height: 44px;
          place-items: center;
          border: 1px solid var(--td-line);
          border-radius: 12px;
          background: rgba(255, 255, 255, .04);
          color: var(--td-muted);
          cursor: pointer;
          font-size: 20px;
        }
        .td-sheet-action, .td-sheet-secondary {
          width: 100%;
          min-height: 51px;
          border-radius: 14px;
          cursor: pointer;
          font-weight: 900;
        }
        .td-sheet-action { border: 0; background: var(--td-mint); color: var(--td-mint-ink); }
        .td-sheet-secondary { margin-top: 8px; border: 1px solid var(--td-line); background: rgba(255, 255, 255, .04); color: var(--td-ink); }
        .td-result { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin: 12px 0 17px; }
        .td-result article { display: grid; gap: 3px; padding: 11px 9px; border: 1px solid var(--td-line); border-radius: 11px; background: rgba(255, 255, 255, .035); }
        .td-result strong { color: var(--td-mint); font-family: ui-monospace, monospace; font-size: 18px; }
        .td-result span { color: var(--td-muted); font-size: 8px; }
        .td-recap-list { display: grid; gap: 8px; margin-bottom: 16px; }
        .td-recap-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--td-line); color: var(--td-muted); font-size: 10px; }
        .td-recap-row strong { color: var(--td-ink); }
        @keyframes td-scan { from { transform: translateY(-8px); } to { transform: translateY(270px); } }
        @keyframes td-lock { from { transform: scale(.65); opacity: .2; } to { transform: scale(1); opacity: 1; } }
        @keyframes td-hint { 0%, 100% { transform: scale(.88); opacity: .55; } 50% { transform: scale(1.1); opacity: 1; } }
        @keyframes td-sheet-in { from { transform: translateY(22px); opacity: .2; } to { transform: translateY(0); opacity: 1; } }
        @media (min-width: 390px) { .td-status { display: flex; } }
        @media (min-width: 540px) { .td-frame { padding-right: 18px; padding-left: 18px; } }
        @media (prefers-reduced-motion: reduce) {
          .td-scanline, .td-marker, .td-hint-ring, .td-sheet, .td-dock button { animation: none; transition: none; }
        }
      `}</style>

      <section className="td-frame">
        <header className="td-topbar">
          <div className="td-brand">
            <div className="td-mark" aria-hidden="true">M</div>
            <div className="td-brand-copy">
              <strong>MANCHA</strong>
              <small>场景连续性实验室</small>
            </div>
          </div>
          <div className="td-top-actions">
            <span className="td-status">离线可用</span>
            <button className={`td-icon ${muted ? "" : "is-on"}`} onClick={() => setMuted((value) => !value)} aria-label={muted ? "打开声音" : "关闭声音"}>
              {muted ? "静音" : "声音"}
            </button>
            <button className="td-icon" onClick={() => setOverlay("pause")} aria-label="暂停观察">暂停</button>
            <button className="td-icon" onClick={() => setLanguage((value) => value === "中" ? "EN" : "中")} aria-label="切换语言">{language}</button>
          </div>
        </header>

        <nav className="td-progress" aria-label="镜头进度">
          {["SH001", "SH003", "SH005"].map((shot, index) => (
            <button
              key={shot}
              disabled={index > 0}
              className={`td-shot ${index === 0 ? "is-current" : ""}`}
              onClick={() => index === 0 && setNotice("当前镜头：先完成 SH001 的三处质检。")}
              aria-current={index === 0 ? "step" : undefined}
            >
              <span className="td-shot-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="td-shot-copy"><strong>{shot}</strong><small>{["质检", "选帧", "排序"][index]}</small></span>
            </button>
          ))}
        </nav>

        <div className="td-context">
          <div>
            <span className="td-kicker">危机倒计时 · 观察任务</span>
            <h1>最后一枚螺丝</h1>
          </div>
          <div className="td-context-meta">
            <strong className={timeTone}>{String(timeLeft).padStart(2, "0")}<small> 秒</small></strong>
            <span>SH001 / R01</span>
          </div>
        </div>

        <div className="td-brief">
          <strong>林见星需要你的眼睛</strong>
          <p>两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。</p>
        </div>
        <div className="td-mode-strip" aria-label="本集三种任务">
          <strong>本集任务</strong>
          <span className="is-current">受控找茬</span>
          <span>导演选择</span>
          <span>镜头排序</span>
        </div>

        <section className="td-instrument" aria-label="场景观察窗">
          <div className="td-instrument-head">
            <span>REF-E01-SH001-FIRST-v03</span>
            <strong>容错 {Math.max(0, 2 - mistakes)} / 2</strong>
          </div>
          <div
            ref={sceneRef}
            className="td-scene"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label="拖动查看场景，轻触登记观察到的差异"
          >
            <div className="td-scene-content" style={sceneStyle}>
              <img src={SCENE_IMAGE} alt="林见星在压缩区内抓住最后一枚螺丝" draggable={false} />
              {INITIAL_DIFFERENCES.map((difference) => <Marker key={difference.id} difference={difference} found={found.includes(difference.id)} />)}
              {activeHint ? <span className="td-hint-ring" style={{ left: `${activeHint.x}%`, top: `${activeHint.y}%` }} aria-hidden="true" /> : null}
            </div>
            <span className="td-corner tl" aria-hidden="true" />
            <span className="td-corner tr" aria-hidden="true" />
            <span className="td-corner bl" aria-hidden="true" />
            <span className="td-corner br" aria-hidden="true" />
            <span className="td-scanline" aria-hidden="true" />
          </div>
          <div className="td-instrument-foot">
            <span>{zoom > 1 ? "拖动以平移观察窗" : "轻触登记 · 拖动查看"}</span>
            <span>{found.length} / {INITIAL_DIFFERENCES.length} 已锁定</span>
          </div>
        </section>

        <div className={`td-notice ${notice ? "is-active" : ""}`} aria-live="polite">{notice}</div>
        <div className="td-lower-note">
          <span><strong>观察窗口</strong> 设备局部复核</span>
          <span>拇指区已优化 · 单手可达</span>
        </div>
      </section>

      <footer className="td-dock-wrap" aria-label="拇指操作区">
        <div className="td-dock">
          <button className="td-pan" onClick={resetView} aria-label="归中观察窗">
            <strong>◎</strong><span>归中</span>
          </button>
          <button onClick={() => changeZoom(zoom - .2)} disabled={zoom <= 1} aria-label="缩小">
            <strong>−</strong><span>缩小</span>
          </button>
          <button className="td-confirm" onClick={confirmRound} aria-label={found.length === INITIAL_DIFFERENCES.length ? "提交质检" : "继续观察"}>
            <strong>{found.length === INITIAL_DIFFERENCES.length ? "确认" : `${progress}%`}</strong>
            <span>{found.length === INITIAL_DIFFERENCES.length ? "提交质检" : "继续观察"}</span>
          </button>
          <button onClick={() => changeZoom(zoom + .2)} disabled={zoom >= 2.6} aria-label="放大">
            <strong>+</strong><span>放大</span>
          </button>
          <button className="td-hint" onClick={useHint} disabled={hints >= 1 || settled} aria-label="使用提示">
            <strong>?</strong><span>{hints >= 1 ? "已用" : "提示"}</span>
          </button>
        </div>
      </footer>

      {(overlay || settled) && (
        <div
          className="td-modal-backdrop"
          role="presentation"
          onClick={(event) => event.target === event.currentTarget && !settled && setOverlay(null)}
        >
          {settled && !overlay ? (
            <div className="td-sheet" role="dialog" aria-modal="true" aria-labelledby="td-settlement-title">
              <div className="td-sheet-head">
                <div><span className="td-sheet-kicker">质检记录已封存</span><h2 id="td-settlement-title">你替她争取了时间。</h2></div>
                <button className="td-close" onClick={() => setSettled(false)} aria-label="关闭结算">×</button>
              </div>
              <p>异常已从同一底图中剥离。林见星可以继续拆下最后一枚螺丝。</p>
              <div className="td-result">
                <article><strong>S</strong><span>本镜评级</span></article>
                <article><strong>{timeLeft}s</strong><span>剩余时间</span></article>
                <article><strong>{mistakes}</strong><span>误触次数</span></article>
              </div>
              <button className="td-sheet-action" onClick={() => setSettled(false)}>完成本次观察</button>
              <button className="td-sheet-secondary" onClick={() => { setSettled(false); setOverlay("recap"); }}>查看镜头回顾</button>
            </div>
          ) : null}

          {overlay === "pause" ? (
            <div className="td-sheet" role="dialog" aria-modal="true" aria-labelledby="td-pause-title">
              <div className="td-sheet-head">
                <div><span className="td-sheet-kicker">观察暂停</span><h2 id="td-pause-title">现场不会消失。</h2></div>
                <button className="td-close" onClick={() => setOverlay(null)} aria-label="关闭暂停面板">×</button>
              </div>
              <p>你的当前进度保存在本机。回到观察窗后，倒计时会继续。</p>
              <button className="td-sheet-action" onClick={() => setOverlay(null)}>回到观察窗</button>
              <button className="td-sheet-secondary" onClick={() => setOverlay("recap")}>打开镜头回顾</button>
            </div>
          ) : null}

          {overlay === "recap" ? (
            <div className="td-sheet" role="dialog" aria-modal="true" aria-labelledby="td-recap-title">
              <div className="td-sheet-head">
                <div><span className="td-sheet-kicker">EPISODE 01 · 当前记录</span><h2 id="td-recap-title">林见星的逃生线</h2></div>
                <button className="td-close" onClick={() => setOverlay(null)} aria-label="关闭回顾">×</button>
              </div>
              <div className="td-recap-list">
                <div className="td-recap-row"><span>SH001 · 最后一枚螺丝</span><strong>{found.length === 3 ? "已完成" : "进行中"}</strong></div>
                <div className="td-recap-row"><span>SH003 · 导演选择</span><strong>待解锁</strong></div>
                <div className="td-recap-row"><span>SH005 · 镜头排序</span><strong>待解锁</strong></div>
              </div>
              <button className="td-sheet-action" onClick={() => setOverlay(null)}>继续当前镜头</button>
              <button className="td-sheet-secondary" onClick={resetRound}>重新开始本镜</button>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}

export default ThumbDock;