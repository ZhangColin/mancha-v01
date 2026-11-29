"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS, type DifferenceDefinition } from "./difference-content";

type Sheet = "pause" | "recap" | "settlement" | "reward" | null;

const SHOT_DATA = [
  { id: "SH001", label: "质检", title: "最后一枚螺丝", mode: "受控找茬" },
  { id: "SH003", label: "选帧", title: "哪张才是醒来的螺丝？", mode: "导演选择" },
  { id: "SH005", label: "排序", title: "把危机排回正确顺序", mode: "镜头排序" },
];

const INITIAL_DIFFERENCES = DIFFERENCE_ROUNDS["sh001-r01"].differences;
const SCENE_IMAGE = "/__mockup/images/sh001-first-v03.png";

function Marker({ difference, found }: { difference: DifferenceDefinition; found: boolean }) {
  if (!found) return null;
  return (
    <span
      className="gf-marker"
      style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
      aria-label={`已标记：${difference.label}`}
    >
      <i />
    </span>
  );
}

export function GestureFirst() {
  const [found, setFound] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [hintId, setHintId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [timeLeft, setTimeLeft] = useState(30);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [sheet, setSheet] = useState<Sheet>(null);
  const [language, setLanguage] = useState<"中" | "EN">("中");
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [rewardWatched, setRewardWatched] = useState(false);
  const [settled, setSettled] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({
    id: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  useEffect(() => {
    if (settled || sheet === "pause") return;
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
  }, [settled, sheet]);

  const progress = Math.round((found.length / INITIAL_DIFFERENCES.length) * 100);
  const activeHint = INITIAL_DIFFERENCES.find((item) => item.id === hintId);
  const timeTone = timeLeft <= 8 ? "critical" : timeLeft <= 15 ? "warning" : "steady";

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

    if (hit) {
      if (found.includes(hit.id)) {
        setNotice("这一处已经标记过了，不会重复扣除容错。");
        return;
      }
      const next = [...found, hit.id];
      setFound(next);
      setHintId(null);
      setNotice(next.length === INITIAL_DIFFERENCES.length ? "三处异常已锁定，正在提交质检结果。" : `已锁定：${hit.label}`);
      if (next.length === INITIAL_DIFFERENCES.length) {
        window.setTimeout(() => setSettled(true), 550);
      }
      return;
    }

    setMistakes((value) => Math.min(3, value + 1));
    setNotice("这里没有登记差异，已消耗 1 次容错。");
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
      x: Math.max(-42, Math.min(42, value.x + dx)),
      y: Math.max(-42, Math.min(42, value.y + dy)),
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
    setSettled(false);
    setSheet(null);
  }

  function toggleLanguage() {
    setLanguage((value) => value === "中" ? "EN" : "中");
  }

  const sceneStyle = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
  };

  return (
    <main className="gf-app">
      <style>{`
        .gf-app {
          --gf-ink: #eaf3ed;
          --gf-muted: #8fa6a0;
          --gf-dim: #5f7770;
          --gf-bg: #071417;
          --gf-panel: #0d2022;
          --gf-panel-2: #12292a;
          --gf-line: rgba(196, 236, 216, .14);
          --gf-line-strong: rgba(196, 236, 216, .28);
          --gf-copper: #d47b4a;
          --gf-copper-soft: #efaa72;
          --gf-phosphor: #b9f0c2;
          --gf-phosphor-ink: #092019;
          min-height: 100dvh;
          overflow-x: hidden;
          background:
            radial-gradient(circle at 85% 4%, rgba(45, 115, 101, .2), transparent 28rem),
            linear-gradient(180deg, #0b2022 0%, var(--gf-bg) 52%);
          color: var(--gf-ink);
          font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
        }
        .gf-app *, .gf-app *::before, .gf-app *::after { box-sizing: border-box; }
        .gf-app button { font: inherit; -webkit-tap-highlight-color: transparent; }
        .gf-app button:focus-visible {
          outline: 2px solid var(--gf-phosphor);
          outline-offset: 3px;
        }
        .gf-frame {
          width: min(100%, 540px);
          min-height: 100dvh;
          margin: 0 auto;
          padding: 12px 12px 104px;
        }
        .gf-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 46px;
          margin-bottom: 10px;
        }
        .gf-brand {
          display: flex;
          align-items: center;
          gap: 9px;
        }
        .gf-mark {
          display: grid;
          width: 34px;
          height: 34px;
          place-items: center;
          border: 1px solid rgba(239, 170, 114, .65);
          border-radius: 9px 9px 9px 2px;
          background: var(--gf-copper);
          color: #24130d;
          font-size: 19px;
          font-weight: 950;
          transform: rotate(-4deg);
        }
        .gf-brand-copy { display: grid; gap: 1px; }
        .gf-brand-copy strong { font-size: 14px; letter-spacing: .08em; }
        .gf-brand-copy small {
          color: var(--gf-muted);
          font-size: 8px;
          letter-spacing: .16em;
          text-transform: uppercase;
        }
        .gf-top-actions { display: flex; align-items: center; gap: 6px; }
        .gf-icon {
          display: grid;
          min-width: 44px;
          min-height: 44px;
          place-items: center;
          border: 1px solid var(--gf-line);
          border-radius: 12px;
          background: rgba(12, 36, 37, .78);
          color: var(--gf-ink);
          cursor: pointer;
          font-size: 10px;
          font-weight: 850;
        }
        .gf-icon.is-on { color: var(--gf-phosphor); border-color: rgba(185, 240, 194, .4); }
        .gf-offline {
          display: none;
          min-height: 27px;
          align-items: center;
          padding: 0 8px;
          border: 1px solid rgba(185, 240, 194, .24);
          border-radius: 99px;
          color: var(--gf-phosphor);
          font-size: 8px;
          font-weight: 800;
        }
        .gf-offline::before {
          content: "";
          width: 5px;
          height: 5px;
          margin-right: 5px;
          border-radius: 50%;
          background: var(--gf-phosphor);
        }
        .gf-progress {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 6px;
          margin: 0 2px 12px;
        }
        .gf-shot {
          display: grid;
          grid-template-columns: 30px 1fr;
          min-height: 50px;
          align-items: center;
          gap: 7px;
          padding: 5px 7px;
          border: 1px solid var(--gf-line);
          border-radius: 12px;
          background: rgba(11, 34, 35, .62);
          color: var(--gf-dim);
          text-align: left;
        }
        .gf-shot.is-current {
          border-color: rgba(212, 123, 74, .75);
          background: rgba(83, 48, 35, .45);
          color: var(--gf-ink);
        }
        .gf-shot.is-locked { opacity: .68; }
        .gf-shot-index {
          display: grid;
          width: 28px;
          height: 28px;
          place-items: center;
          border: 1px solid var(--gf-line-strong);
          border-radius: 8px;
          font-family: ui-monospace, monospace;
          font-size: 9px;
          font-weight: 900;
        }
        .gf-shot.is-current .gf-shot-index { border-color: var(--gf-copper-soft); color: var(--gf-copper-soft); }
        .gf-shot-copy { display: grid; gap: 1px; min-width: 0; }
        .gf-shot-copy strong { font-family: ui-monospace, monospace; font-size: 9px; letter-spacing: .08em; }
        .gf-shot-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 8px; }
        .gf-context {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin: 0 2px 10px;
        }
        .gf-context h1 {
          margin: 3px 0 0;
          font-size: clamp(24px, 7vw, 34px);
          line-height: 1.05;
          letter-spacing: -.055em;
        }
        .gf-kicker {
          color: var(--gf-copper-soft);
          font-size: 9px;
          font-weight: 900;
          letter-spacing: .12em;
        }
        .gf-context-meta {
          display: grid;
          flex: none;
          justify-items: end;
          gap: 5px;
          color: var(--gf-muted);
          font-size: 9px;
          text-align: right;
        }
        .gf-context-meta strong { color: var(--gf-phosphor); font-family: ui-monospace, monospace; font-size: 17px; }
        .gf-context-meta span { color: var(--gf-dim); }
        .gf-brief {
          display: grid;
          gap: 5px;
          margin: 0 2px 10px;
          padding: 10px 12px;
          border-left: 2px solid var(--gf-copper);
          background: rgba(212, 123, 74, .08);
        }
        .gf-brief strong { color: var(--gf-copper-soft); font-size: 9px; letter-spacing: .1em; }
        .gf-brief p { margin: 0; color: #c4d2ca; font-size: 11px; line-height: 1.55; }
        .gf-mode-strip {
          display: flex;
          align-items: center;
          gap: 6px;
          overflow: hidden;
          margin: 0 2px 10px;
          color: var(--gf-dim);
          font-size: 8px;
          white-space: nowrap;
        }
        .gf-mode-strip strong { flex: none; color: var(--gf-muted); font-weight: 800; }
        .gf-mode-strip span {
          padding: 5px 7px;
          border: 1px solid var(--gf-line);
          border-radius: 99px;
          background: rgba(13, 42, 43, .55);
        }
        .gf-mode-strip span.is-current {
          border-color: rgba(212, 123, 74, .52);
          color: var(--gf-copper-soft);
          background: rgba(212, 123, 74, .1);
        }
        .gf-instrument {
          position: relative;
          overflow: hidden;
          border: 1px solid var(--gf-line-strong);
          border-radius: 20px;
          background: #071011;
          box-shadow: 0 22px 60px rgba(0, 0, 0, .28);
        }
        .gf-instrument::before {
          content: "";
          position: absolute;
          z-index: 4;
          inset: 9px;
          pointer-events: none;
          border: 1px solid rgba(185, 240, 194, .18);
          border-radius: 14px;
        }
        .gf-instrument-head {
          position: relative;
          z-index: 5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 38px;
          padding: 0 13px;
          border-bottom: 1px solid var(--gf-line);
          background: rgba(9, 27, 28, .8);
          color: var(--gf-muted);
          font-size: 9px;
          letter-spacing: .08em;
        }
        .gf-instrument-head strong { color: var(--gf-phosphor); font-family: ui-monospace, monospace; }
        .gf-scene {
          position: relative;
          aspect-ratio: 1.04 / 1;
          overflow: hidden;
          cursor: crosshair;
          touch-action: none;
          user-select: none;
        }
        .gf-scene-content {
          position: absolute;
          inset: 0;
          transform-origin: center;
          will-change: transform;
        }
        .gf-scene-content img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          filter: saturate(.72) contrast(1.08) sepia(.08);
          -webkit-user-drag: none;
        }
        .gf-scanline {
          position: absolute;
          z-index: 3;
          right: 0;
          bottom: 0;
          left: 0;
          height: 1px;
          background: rgba(185, 240, 194, .52);
          box-shadow: 0 0 16px rgba(185, 240, 194, .45);
          opacity: .4;
          animation: gf-scan 4s linear infinite;
          pointer-events: none;
        }
        .gf-corner {
          position: absolute;
          z-index: 5;
          width: 18px;
          height: 18px;
          border-color: rgba(185, 240, 194, .7);
          pointer-events: none;
        }
        .gf-corner.tl { top: 16px; left: 16px; border-top: 1px solid; border-left: 1px solid; }
        .gf-corner.tr { top: 16px; right: 16px; border-top: 1px solid; border-right: 1px solid; }
        .gf-corner.bl { bottom: 16px; left: 16px; border-bottom: 1px solid; border-left: 1px solid; }
        .gf-corner.br { right: 16px; bottom: 16px; border-right: 1px solid; border-bottom: 1px solid; }
        .gf-marker {
          position: absolute;
          z-index: 7;
          display: grid;
          width: 42px;
          height: 42px;
          margin: -21px 0 0 -21px;
          place-items: center;
          border: 1px solid var(--gf-phosphor);
          border-radius: 50%;
          background: rgba(185, 240, 194, .16);
          box-shadow: 0 0 0 5px rgba(7, 20, 23, .35);
          pointer-events: none;
          animation: gf-lock 280ms ease-out both;
        }
        .gf-marker i { width: 5px; height: 5px; border-radius: 50%; background: var(--gf-phosphor); }
        .gf-hint-ring {
          position: absolute;
          z-index: 6;
          width: 58px;
          height: 58px;
          margin: -29px 0 0 -29px;
          border: 1px dashed var(--gf-copper-soft);
          border-radius: 50%;
          box-shadow: 0 0 0 5px rgba(212, 123, 74, .1);
          pointer-events: none;
          animation: gf-hint 1.1s ease-in-out infinite;
        }
        .gf-instrument-foot {
          display: flex;
          min-height: 42px;
          align-items: center;
          justify-content: space-between;
          padding: 0 13px;
          border-top: 1px solid var(--gf-line);
          color: var(--gf-muted);
          font-size: 9px;
        }
        .gf-instrument-foot span:last-child { color: var(--gf-phosphor); font-family: ui-monospace, monospace; }
        .gf-tools {
          display: grid;
          grid-template-columns: 1fr 1.25fr 1fr;
          gap: 7px;
          margin: 9px 0 8px;
        }
        .gf-tool {
          display: grid;
          min-height: 48px;
          place-items: center;
          gap: 2px;
          border: 1px solid var(--gf-line);
          border-radius: 13px;
          background: rgba(13, 42, 43, .78);
          color: var(--gf-ink);
          cursor: pointer;
        }
        .gf-tool strong { color: var(--gf-phosphor); font-size: 16px; line-height: 1; }
        .gf-tool small { color: var(--gf-muted); font-size: 8px; font-weight: 800; }
        .gf-tool.is-primary {
          border-color: rgba(212, 123, 74, .48);
          background: rgba(212, 123, 74, .14);
        }
        .gf-tool:disabled { cursor: default; opacity: .45; }
        .gf-zoom-readout {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          color: var(--gf-muted);
          font-family: ui-monospace, monospace;
          font-size: 10px;
        }
        .gf-zoom-readout b { min-width: 38px; color: var(--gf-phosphor); text-align: center; }
        .gf-notice {
          min-height: 31px;
          margin: 0 2px 8px;
          padding: 7px 10px;
          border: 1px solid var(--gf-line);
          border-radius: 10px;
          color: var(--gf-muted);
          font-size: 9px;
          line-height: 1.5;
          text-align: center;
        }
        .gf-notice.is-active { border-color: rgba(212, 123, 74, .4); color: var(--gf-copper-soft); }
        .gf-lower-note {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin: 0 2px;
          color: var(--gf-dim);
          font-size: 8px;
        }
        .gf-lower-note strong { color: var(--gf-muted); font-weight: 700; }
        .gf-bottom {
          position: fixed;
          z-index: 20;
          right: 0;
          bottom: 0;
          left: 0;
          display: flex;
          justify-content: center;
          padding: 8px 12px max(10px, env(safe-area-inset-bottom));
          border-top: 1px solid var(--gf-line);
          background: rgba(5, 18, 20, .93);
          backdrop-filter: blur(18px);
        }
        .gf-bottom-inner {
          display: grid;
          width: min(100%, 516px);
          grid-template-columns: 1fr 1.45fr 1fr;
          gap: 7px;
        }
        .gf-bottom button {
          min-height: 52px;
          border: 1px solid var(--gf-line);
          border-radius: 14px;
          background: rgba(13, 42, 43, .88);
          color: var(--gf-ink);
          cursor: pointer;
          font-size: 10px;
          font-weight: 850;
        }
        .gf-bottom button strong { display: block; color: var(--gf-phosphor); font-size: 14px; }
        .gf-bottom button span { display: block; margin-top: 2px; color: var(--gf-muted); font-size: 8px; }
        .gf-bottom .gf-bottom-main {
          border-color: rgba(185, 240, 194, .48);
          background: var(--gf-phosphor);
          color: var(--gf-phosphor-ink);
        }
        .gf-bottom .gf-bottom-main strong, .gf-bottom .gf-bottom-main span { color: var(--gf-phosphor-ink); }
        .gf-modal-backdrop {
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
        .gf-sheet {
          width: min(100%, 516px);
          max-height: calc(100dvh - 24px);
          overflow: auto;
          padding: 20px 17px 17px;
          border: 1px solid var(--gf-line-strong);
          border-radius: 22px;
          background: linear-gradient(145deg, #123031, #0a1b1d);
          box-shadow: 0 28px 90px rgba(0, 0, 0, .55);
          animation: gf-sheet-in .3s cubic-bezier(.2, .8, .2, 1) both;
        }
        .gf-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .gf-sheet-kicker { color: var(--gf-copper-soft); font-size: 9px; font-weight: 900; letter-spacing: .13em; }
        .gf-sheet h2 { margin: 7px 0 5px; font-size: 25px; letter-spacing: -.045em; }
        .gf-sheet p { margin: 0 0 16px; color: #bdd0c4; font-size: 11px; line-height: 1.65; }
        .gf-close {
          display: grid;
          min-width: 44px;
          min-height: 44px;
          place-items: center;
          border: 1px solid var(--gf-line);
          border-radius: 12px;
          background: rgba(255,255,255,.04);
          color: var(--gf-muted);
          cursor: pointer;
        }
        .gf-sheet-action {
          width: 100%;
          min-height: 52px;
          border: 0;
          border-radius: 14px;
          background: var(--gf-phosphor);
          color: var(--gf-phosphor-ink);
          cursor: pointer;
          font-weight: 900;
        }
        .gf-sheet-secondary {
          width: 100%;
          min-height: 48px;
          margin-top: 8px;
          border: 1px solid var(--gf-line);
          border-radius: 13px;
          background: rgba(255,255,255,.04);
          color: var(--gf-ink);
          cursor: pointer;
          font-weight: 800;
        }
        .gf-result {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 7px;
          margin: 12px 0 17px;
        }
        .gf-result article {
          display: grid;
          gap: 3px;
          padding: 11px 9px;
          border: 1px solid var(--gf-line);
          border-radius: 11px;
          background: rgba(255,255,255,.035);
        }
        .gf-result strong { color: var(--gf-phosphor); font-family: ui-monospace, monospace; font-size: 18px; }
        .gf-result span { color: var(--gf-muted); font-size: 8px; }
        .gf-recap-list { display: grid; gap: 8px; margin-bottom: 16px; }
        .gf-recap-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--gf-line); color: var(--gf-muted); font-size: 10px; }
        .gf-recap-row strong { color: var(--gf-ink); }
        .gf-video {
          display: grid;
          min-height: 178px;
          place-items: center;
          margin: 5px 0 16px;
          border: 1px solid var(--gf-line-strong);
          border-radius: 15px;
          background:
            linear-gradient(rgba(5, 24, 25, .55), rgba(5, 24, 25, .85)),
            url("/__mockup/images/sh001-first-v03.png") center / cover;
          color: var(--gf-phosphor);
          font-size: 10px;
          letter-spacing: .13em;
        }
        .gf-video span { padding: 9px 12px; border: 1px solid rgba(185, 240, 194, .4); border-radius: 99px; background: rgba(5, 18, 20, .68); }
        @keyframes gf-scan { from { transform: translateY(-8px); } to { transform: translateY(270px); } }
        @keyframes gf-lock { from { transform: scale(.65); opacity: .2; } to { transform: scale(1); opacity: 1; } }
        @keyframes gf-hint { 0%, 100% { transform: scale(.88); opacity: .55; } 50% { transform: scale(1.1); opacity: 1; } }
        @keyframes gf-sheet-in { from { transform: translateY(22px); opacity: .2; } to { transform: translateY(0); opacity: 1; } }
        @media (min-width: 390px) { .gf-offline { display: flex; } }
        @media (min-width: 540px) { .gf-frame { padding-right: 18px; padding-left: 18px; } }
        @media (prefers-reduced-motion: reduce) {
          .gf-scanline, .gf-marker, .gf-hint-ring, .gf-sheet { animation: none; }
        }
      `}</style>

      <section className="gf-frame">
        <header className="gf-topbar">
          <div className="gf-brand">
            <div className="gf-mark" aria-hidden="true">M</div>
            <div className="gf-brand-copy">
              <strong>MANCHA</strong>
              <small>场景连续性实验室</small>
            </div>
          </div>
          <div className="gf-top-actions">
            <span className="gf-offline">离线可用</span>
            <button className={`gf-icon ${muted ? "" : "is-on"}`} onClick={() => setMuted((value) => !value)} aria-label={muted ? "打开声音" : "关闭声音"}>
              {muted ? "静音" : "声音"}
            </button>
            <button className="gf-icon" onClick={toggleLanguage} aria-label="切换语言">{language}</button>
          </div>
        </header>

        <nav className="gf-progress" aria-label="镜头进度">
          {SHOT_DATA.map((shot, index) => (
            <button key={shot.id} disabled={index > 0} className={`gf-shot ${index === 0 ? "is-current" : "is-locked"}`} onClick={() => index === 0 && setNotice("当前镜头：先完成 SH001 的三处质检。")} aria-current={index === 0 ? "step" : undefined}>
              <span className="gf-shot-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="gf-shot-copy"><strong>{shot.id}</strong><small>{shot.label}</small></span>
            </button>
          ))}
        </nav>

        <div className="gf-context">
          <div>
            <span className="gf-kicker">危机倒计时 · 观察任务</span>
            <h1>最后一枚螺丝</h1>
          </div>
          <div className="gf-context-meta">
            <strong className={`gf-timer-${timeTone}`}>{String(timeLeft).padStart(2, "0")}<small> 秒</small></strong>
            <span>SH001 / R01</span>
          </div>
        </div>

        <div className="gf-brief">
          <strong>林见星需要你的眼睛</strong>
          <p>两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。</p>
        </div>
        <div className="gf-mode-strip" aria-label="本集三种任务">
          <strong>本集任务</strong>
          <span className="is-current">受控找茬</span>
          <span>导演选择</span>
          <span>镜头排序</span>
        </div>

        <section className="gf-instrument" aria-label="场景观察窗">
          <div className="gf-instrument-head">
            <span>REF-E01-SH001-FIRST-v03</span>
            <strong>容错 {Math.max(0, 2 - mistakes)} / 2</strong>
          </div>
          <div
            ref={sceneRef}
            className="gf-scene"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label="拖动查看场景，轻触登记观察到的差异"
          >
            <div className="gf-scene-content" style={sceneStyle}>
              <img src={SCENE_IMAGE} alt="林见星在压缩区内抓住最后一枚螺丝" draggable={false} />
              {INITIAL_DIFFERENCES.map((difference) => <Marker key={difference.id} difference={difference} found={found.includes(difference.id)} />)}
              {activeHint ? <span className="gf-hint-ring" style={{ left: `${activeHint.x}%`, top: `${activeHint.y}%` }} aria-hidden="true" /> : null}
            </div>
            <span className="gf-corner tl" aria-hidden="true" />
            <span className="gf-corner tr" aria-hidden="true" />
            <span className="gf-corner bl" aria-hidden="true" />
            <span className="gf-corner br" aria-hidden="true" />
            <span className="gf-scanline" aria-hidden="true" />
          </div>
          <div className="gf-instrument-foot">
            <span>{zoom > 1 ? "拖动以平移观察窗" : "轻触登记 · 拖动查看"}</span>
            <span>{found.length} / {INITIAL_DIFFERENCES.length} 已锁定</span>
          </div>
        </section>

        <div className="gf-tools" aria-label="观察工具">
          <button className="gf-tool" onClick={() => changeZoom(zoom - .2)} disabled={zoom <= 1} aria-label="缩小">
            <strong>−</strong><small>缩小</small>
          </button>
          <div className="gf-zoom-readout" aria-live="polite">
            <span>倍率</span><b>{zoom.toFixed(1)}×</b>
          </div>
          <button className="gf-tool is-primary" onClick={() => changeZoom(zoom + .2)} disabled={zoom >= 2.6} aria-label="放大">
            <strong>+</strong><small>放大</small>
          </button>
        </div>

        <div className={`gf-notice ${notice ? "is-active" : ""}`} aria-live="polite">
          {notice || "先扫描画面，再决定是否标记。异常标记出现后才会记录。"}
        </div>
        <div className="gf-lower-note">
          <span><strong>观察窗口</strong> 设备局部复核</span>
          <span>触觉优先 · 单手可达</span>
        </div>
      </section>

      <footer className="gf-bottom">
        <div className="gf-bottom-inner">
          <button onClick={useHint} disabled={hints >= 1 || settled}>
            <strong>提示</strong><span>{hints >= 1 ? "已使用" : "1 次可用"}</span>
          </button>
          <button className="gf-bottom-main" onClick={() => found.length === INITIAL_DIFFERENCES.length ? setSettled(true) : setNotice("继续观察，当前还差 " + (INITIAL_DIFFERENCES.length - found.length) + " 处。")}>
            <strong>{found.length === INITIAL_DIFFERENCES.length ? "提交质检" : "继续观察"}</strong>
            <span>{found.length} / {INITIAL_DIFFERENCES.length} 差异锁定</span>
          </button>
          <button onClick={() => setSheet("pause")}>
            <strong>暂停</strong><span>保存进度</span>
          </button>
        </div>
      </footer>

      {(sheet || settled) && (
        <div className="gf-modal-backdrop" role="presentation" onClick={(event) => event.target === event.currentTarget && !settled && setSheet(null)}>
          {settled && !sheet ? (
            <div className="gf-sheet" role="dialog" aria-modal="true" aria-labelledby="gf-settlement-title">
              <div className="gf-sheet-head">
                <div><span className="gf-sheet-kicker">质检记录已封存</span><h2 id="gf-settlement-title">你替她争取了时间。</h2></div>
                <button className="gf-close" onClick={() => setSettled(false)} aria-label="关闭结算">×</button>
              </div>
              <p>异常已从同一底图中剥离。林见星可以继续拆下最后一枚螺丝。</p>
              <div className="gf-result">
                <article><strong>S</strong><span>本镜评级</span></article>
                <article><strong>{timeLeft}s</strong><span>剩余时间</span></article>
                <article><strong>{mistakes}</strong><span>误触次数</span></article>
              </div>
              <button className="gf-sheet-action" onClick={() => { setSettled(false); setSheet("reward"); }}>解锁奖励片段</button>
              <button className="gf-sheet-secondary" onClick={() => setSheet("recap")}>查看镜头回顾</button>
            </div>
          ) : null}

          {sheet === "pause" ? (
            <div className="gf-sheet" role="dialog" aria-modal="true" aria-labelledby="gf-pause-title">
              <div className="gf-sheet-head">
                <div><span className="gf-sheet-kicker">观察暂停</span><h2 id="gf-pause-title">现场不会消失。</h2></div>
                <button className="gf-close" onClick={() => setSheet(null)} aria-label="关闭暂停面板">×</button>
              </div>
              <p>你的当前进度保存在本机。回到观察窗后，倒计时会继续。</p>
              <button className="gf-sheet-action" onClick={() => setSheet(null)}>回到观察窗</button>
              <button className="gf-sheet-secondary" onClick={() => setSheet("recap")}>打开镜头回顾</button>
            </div>
          ) : null}

          {sheet === "recap" ? (
            <div className="gf-sheet" role="dialog" aria-modal="true" aria-labelledby="gf-recap-title">
              <div className="gf-sheet-head">
                <div><span className="gf-sheet-kicker">EPISODE 01 · 当前记录</span><h2 id="gf-recap-title">林见星的逃生线</h2></div>
                <button className="gf-close" onClick={() => setSheet(null)} aria-label="关闭回顾">×</button>
              </div>
              <div className="gf-recap-list">
                <div className="gf-recap-row"><span>SH001 · 最后一枚螺丝</span><strong>{found.length === 3 ? "已完成" : "进行中"}</strong></div>
                <div className="gf-recap-row"><span>SH003 · 导演选择</span><strong>待解锁</strong></div>
                <div className="gf-recap-row"><span>SH005 · 镜头排序</span><strong>待解锁</strong></div>
              </div>
              <button className="gf-sheet-action" onClick={() => setSheet(null)}>继续当前镜头</button>
            </div>
          ) : null}

          {sheet === "reward" ? (
            <div className="gf-sheet" role="dialog" aria-modal="true" aria-labelledby="gf-reward-title">
              <div className="gf-sheet-head">
                <div><span className="gf-sheet-kicker">候选奖励片段 · SH001</span><h2 id="gf-reward-title">熵逆仓启动</h2></div>
                <button className="gf-close" onClick={() => setSheet(null)} aria-label="关闭奖励片段">×</button>
              </div>
              <div className="gf-video" role="img" aria-label="奖励片段预览"><span>{rewardWatched ? "片段已记录" : "播放奖励片段"}</span></div>
              <p>一枚螺丝，换来唯一的逃生机会。字幕{captions ? "已开启" : "已关闭"}。</p>
              <button className="gf-sheet-action" onClick={() => { setRewardWatched(true); setCaptions((value) => !value); }}>播放 / 切换字幕</button>
              <button className="gf-sheet-secondary" onClick={() => { setSheet(null); resetRound(); }}>进入下一次观察</button>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}

export default GestureFirst;