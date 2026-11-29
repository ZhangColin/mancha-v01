"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS, type DifferenceDefinition } from "./difference-content";

type Overlay = "pause" | "recap" | null;

const DIFFERENCES = DIFFERENCE_ROUNDS["sh001-r01"].differences;
const SCENE_IMAGE = "/__mockup/images/sh001-first-v03.png";

function Marker({ difference, found }: { difference: DifferenceDefinition; found: boolean }) {
  if (!found) return null;
  return (
    <span
      className="ta-marker"
      style={{ left: `${difference.x}%`, top: `${difference.y}%` }}
      aria-label={`已标记：${difference.label}`}
    >
      <i />
    </span>
  );
}

export function ThumbArcDock() {
  const [found, setFound] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [hintId, setHintId] = useState<string | null>(null);
  const [notice, setNotice] = useState("沿弧线操作。拇指不必离开屏幕底部。");
  const [timeLeft, setTimeLeft] = useState(30);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [settled, setSettled] = useState(false);
  const [muted, setMuted] = useState(true);
  const [language, setLanguage] = useState<"中" | "EN">("中");
  const sceneRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ id: -1, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false });

  const progress = useMemo(() => Math.round((found.length / DIFFERENCES.length) * 100), [found.length]);
  const activeHint = DIFFERENCES.find((item) => item.id === hintId);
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
  }, [overlay, settled, timeLeft]);

  function inspectAt(clientX: number, clientY: number) {
    if (!sceneRef.current || settled || timeLeft === 0) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const localX = (clientX - rect.left - rect.width / 2 - pan.x) / zoom + rect.width / 2;
    const localY = (clientY - rect.top - rect.height / 2 - pan.y) / zoom + rect.height / 2;
    const x = (localX / rect.width) * 100;
    const y = (localY / rect.height) * 100;
    const hit = DIFFERENCES.find((item) => Math.abs(item.x - x) < 9 && Math.abs(item.y - y) < 11);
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
    setNotice(next.length === DIFFERENCES.length ? "三处异常已锁定，可以提交质检结果。" : `已锁定：${hit.label}`);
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
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 7) pointer.moved = true;
    if (zoom <= 1 || !pointer.moved) return;
    const dx = event.clientX - pointer.lastX;
    const dy = event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    setPan((value) => ({ x: Math.max(-52, Math.min(52, value.x + dx)), y: Math.max(-52, Math.min(52, value.y + dy)) }));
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

  function useHint() {
    if (hints >= 1 || found.length === DIFFERENCES.length) return;
    const nextHint = DIFFERENCES.find((item) => !found.includes(item.id));
    setHints(1);
    setHintId(nextHint?.id ?? null);
    setNotice("提示已接入观察窗，放大后确认细节。");
  }

  function confirmRound() {
    if (found.length === DIFFERENCES.length) {
      setSettled(true);
      return;
    }
    setNotice(`继续观察，当前还差 ${DIFFERENCES.length - found.length} 处。`);
  }

  const sceneStyle = { transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` };

  return (
    <main className="ta-app">
      <style>{`
        .ta-app {
          --ink: #f4eadc; --muted: #b6aa9a; --dim: #756f67; --bg: #17171b;
          --panel: #242329; --line: rgba(244, 234, 220, .15); --line-strong: rgba(244, 234, 220, .27);
          --coral: #ef866c; --coral-soft: #ffad91; --lime: #d7e5a0; --lime-ink: #242818;
          min-height: 100dvh; overflow-x: hidden; color: var(--ink);
          background: radial-gradient(circle at 8% 0%, rgba(210, 119, 84, .16), transparent 22rem),
            radial-gradient(circle at 100% 58%, rgba(180, 204, 117, .10), transparent 20rem), var(--bg);
          font-family: "Noto Sans SC", "PingFang SC", system-ui, sans-serif;
        }
        .ta-app *, .ta-app *::before, .ta-app *::after { box-sizing: border-box; }
        .ta-app button { font: inherit; -webkit-tap-highlight-color: transparent; }
        .ta-app button:focus-visible { outline: 2px solid var(--lime); outline-offset: 3px; }
        .ta-frame { width: min(100%, 540px); min-height: 100dvh; margin: 0 auto; padding: 15px 14px 226px; }
        .ta-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 17px; }
        .ta-brand { display: flex; align-items: center; gap: 10px; }
        .ta-mark { display: grid; width: 35px; height: 35px; place-items: center; border: 1px solid var(--coral-soft); border-radius: 13px 13px 13px 4px; background: var(--coral); color: #34150f; font-size: 18px; font-weight: 950; transform: rotate(-5deg); }
        .ta-brand strong { display: block; font-size: 14px; letter-spacing: .14em; }
        .ta-brand small { display: block; margin-top: 3px; color: var(--muted); font-size: 8px; letter-spacing: .14em; }
        .ta-actions { display: flex; gap: 6px; }
        .ta-icon { min-width: 41px; min-height: 41px; border: 1px solid var(--line); border-radius: 12px; background: rgba(37, 36, 44, .86); color: var(--ink); cursor: pointer; font-size: 9px; font-weight: 850; }
        .ta-icon.on { color: var(--lime); border-color: rgba(215, 229, 160, .45); }
        .ta-status { display: none; align-items: center; padding: 0 9px; border: 1px solid rgba(215, 229, 160, .26); border-radius: 99px; color: var(--lime); font-size: 8px; font-weight: 800; }
        .ta-status::before { content: ""; width: 5px; height: 5px; margin-right: 5px; border-radius: 50%; background: var(--lime); }
        .ta-progress { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 17px; }
        .ta-shot { display: grid; grid-template-columns: 29px 1fr; align-items: center; gap: 7px; min-height: 49px; padding: 5px 7px; border: 1px solid var(--line); border-radius: 13px; background: rgba(35, 34, 41, .68); color: var(--dim); text-align: left; }
        .ta-shot.current { border-color: rgba(239, 134, 108, .75); background: rgba(110, 56, 47, .30); color: var(--ink); }
        .ta-shot:disabled { cursor: default; opacity: .56; }
        .ta-shot-index { display: grid; width: 27px; height: 27px; place-items: center; border: 1px solid var(--line-strong); border-radius: 8px; font-family: ui-monospace, monospace; font-size: 9px; font-weight: 900; }
        .ta-shot.current .ta-shot-index { border-color: var(--coral-soft); color: var(--coral-soft); }
        .ta-shot-copy { display: grid; gap: 1px; min-width: 0; }
        .ta-shot-copy strong { font-family: ui-monospace, monospace; font-size: 9px; letter-spacing: .08em; }
        .ta-shot-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 8px; }
        .ta-context { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
        .ta-kicker { color: var(--coral-soft); font-size: 9px; font-weight: 900; letter-spacing: .13em; }
        .ta-context h1 { margin: 5px 0 0; font-family: Georgia, serif; font-size: clamp(28px, 8vw, 39px); line-height: .98; letter-spacing: -.06em; }
        .ta-meta { display: grid; justify-items: end; gap: 4px; color: var(--muted); font-size: 9px; text-align: right; }
        .ta-meta strong { color: var(--lime); font-family: ui-monospace, monospace; font-size: 19px; }
        .ta-meta strong small { font-size: 9px; }
        .ta-meta strong.warning { color: var(--coral-soft); } .ta-meta strong.critical { color: #ff846e; }
        .ta-brief { display: grid; gap: 5px; margin-bottom: 12px; padding: 10px 12px; border-left: 2px solid var(--coral); background: rgba(239, 134, 108, .09); }
        .ta-brief strong { color: var(--coral-soft); font-size: 9px; letter-spacing: .1em; } .ta-brief p { margin: 0; color: #d6cfc5; font-size: 11px; line-height: 1.55; }
        .ta-mode { display: flex; gap: 6px; overflow: hidden; margin-bottom: 12px; color: var(--dim); font-size: 8px; white-space: nowrap; }
        .ta-mode b { flex: none; padding: 5px 0; color: var(--muted); } .ta-mode span { padding: 5px 8px; border: 1px solid var(--line); border-radius: 99px; background: rgba(37, 36, 44, .6); } .ta-mode .current { border-color: rgba(239, 134, 108, .55); color: var(--coral-soft); }
        .ta-instrument { position: relative; overflow: hidden; border: 1px solid var(--line-strong); border-radius: 22px; background: #111216; box-shadow: 0 24px 60px rgba(0, 0, 0, .30); }
        .ta-instrument::before { content: ""; position: absolute; z-index: 4; inset: 9px; pointer-events: none; border: 1px solid rgba(215, 229, 160, .18); border-radius: 15px; }
        .ta-head, .ta-foot { display: flex; align-items: center; justify-content: space-between; padding: 0 13px; color: var(--muted); font-size: 9px; }
        .ta-head { position: relative; z-index: 5; min-height: 38px; border-bottom: 1px solid var(--line); background: rgba(28, 27, 33, .90); letter-spacing: .08em; } .ta-head strong, .ta-foot span:last-child { color: var(--lime); font-family: ui-monospace, monospace; }
        .ta-scene { position: relative; aspect-ratio: 1.04 / 1; overflow: hidden; cursor: crosshair; touch-action: none; user-select: none; }
        .ta-content { position: absolute; inset: 0; transform-origin: center; will-change: transform; } .ta-content img { display: block; width: 100%; height: 100%; object-fit: cover; filter: saturate(.70) contrast(1.08) sepia(.08); -webkit-user-drag: none; }
        .ta-scan { position: absolute; z-index: 3; right: 0; bottom: 0; left: 0; height: 1px; background: rgba(215, 229, 160, .62); box-shadow: 0 0 15px rgba(215, 229, 160, .40); opacity: .42; animation: ta-scan 4s linear infinite; pointer-events: none; }
        .ta-corner { position: absolute; z-index: 5; width: 18px; height: 18px; border-color: rgba(215, 229, 160, .70); pointer-events: none; } .ta-corner.tl { top: 16px; left: 16px; border-top: 1px solid; border-left: 1px solid; } .ta-corner.tr { top: 16px; right: 16px; border-top: 1px solid; border-right: 1px solid; } .ta-corner.bl { bottom: 16px; left: 16px; border-bottom: 1px solid; border-left: 1px solid; } .ta-corner.br { right: 16px; bottom: 16px; border-right: 1px solid; border-bottom: 1px solid; }
        .ta-marker { position: absolute; z-index: 7; display: grid; width: 42px; height: 42px; margin: -21px 0 0 -21px; place-items: center; border: 1px solid var(--lime); border-radius: 50%; background: rgba(215, 229, 160, .16); box-shadow: 0 0 0 5px rgba(20, 20, 24, .4); pointer-events: none; animation: ta-lock 280ms ease-out both; } .ta-marker i { width: 5px; height: 5px; border-radius: 50%; background: var(--lime); }
        .ta-hint { position: absolute; z-index: 6; width: 58px; height: 58px; margin: -29px 0 0 -29px; border: 1px dashed var(--coral-soft); border-radius: 50%; box-shadow: 0 0 0 5px rgba(239, 134, 108, .10); pointer-events: none; animation: ta-hint 1.1s ease-in-out infinite; }
        .ta-foot { min-height: 42px; border-top: 1px solid var(--line); } .ta-notice { min-height: 34px; margin-top: 11px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; color: var(--muted); font-size: 9px; line-height: 1.45; text-align: center; } .ta-notice.active { border-color: rgba(239, 134, 108, .43); color: var(--coral-soft); }
        .ta-lower { display: flex; justify-content: space-between; gap: 10px; margin-top: 9px; color: var(--dim); font-size: 8px; } .ta-lower strong { color: var(--muted); }
        .ta-dock-wrap { position: fixed; z-index: 20; right: 0; bottom: 0; left: 0; display: flex; justify-content: center; padding: 0 10px max(8px, env(safe-area-inset-bottom)); pointer-events: none; }
        .ta-dock { position: relative; width: min(100%, 520px); height: 191px; pointer-events: auto; }
        .ta-arc { position: absolute; right: 5%; bottom: -58px; left: 5%; height: 220px; border: 1px solid rgba(215, 229, 160, .18); border-bottom: 0; border-radius: 50% 50% 0 0 / 70% 70% 0 0; background: linear-gradient(180deg, rgba(29, 30, 34, .83), rgba(23, 23, 27, .97)); box-shadow: 0 -18px 38px rgba(0, 0, 0, .24); }
        .ta-arc::after { content: "拇指操作弧"; position: absolute; top: 20px; left: 50%; color: rgba(215, 229, 160, .35); font-size: 7px; letter-spacing: .22em; transform: translateX(-50%); white-space: nowrap; }
        .ta-control { position: absolute; display: grid; place-items: center; width: 62px; height: 62px; border: 1px solid var(--line-strong); border-radius: 50%; background: rgba(47, 46, 54, .96); color: var(--ink); cursor: pointer; box-shadow: 0 10px 20px rgba(0, 0, 0, .25); transition: transform 160ms ease, border-color 160ms ease, opacity 160ms ease; }
        .ta-control:active { transform: scale(.94); } .ta-control:disabled { cursor: default; opacity: .38; } .ta-control strong { display: block; color: var(--lime); font-size: 21px; line-height: 1; } .ta-control span { display: block; margin-top: 3px; color: var(--muted); font-size: 8px; font-weight: 850; }
        .ta-control.pan { left: 12%; bottom: 67px; } .ta-control.zoom-out { left: 29%; bottom: 14px; } .ta-control.hint { right: 12%; bottom: 67px; } .ta-control.zoom-in { right: 29%; bottom: 14px; } .ta-control.hint strong { color: var(--coral-soft); } .ta-control.zoom-out strong, .ta-control.zoom-in strong { font-size: 20px; }
        .ta-control.confirm { left: 50%; bottom: 14px; width: 83px; height: 83px; border-color: rgba(215, 229, 160, .65); background: var(--lime); color: var(--lime-ink); transform: translateX(-50%); } .ta-control.confirm:active { transform: translateX(-50%) scale(.94); } .ta-control.confirm strong, .ta-control.confirm span { color: var(--lime-ink); } .ta-control.confirm strong { font-size: 16px; }
        .ta-modal { position: fixed; z-index: 50; inset: 0; display: grid; align-items: end; justify-items: center; padding: 12px; background: rgba(10, 10, 13, .78); backdrop-filter: blur(12px); }
        .ta-sheet { width: min(100%, 516px); padding: 20px 17px 17px; border: 1px solid var(--line-strong); border-radius: 22px; background: linear-gradient(145deg, #303039, #1c1b21); box-shadow: 0 28px 90px rgba(0, 0, 0, .55); animation: ta-sheet-in .3s cubic-bezier(.2, .8, .2, 1) both; }
        .ta-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; } .ta-sheet-kicker { color: var(--coral-soft); font-size: 9px; font-weight: 900; letter-spacing: .13em; } .ta-sheet h2 { margin: 7px 0 5px; font-family: Georgia, serif; font-size: 26px; letter-spacing: -.045em; } .ta-sheet p { margin: 0 0 16px; color: #d3cbc1; font-size: 11px; line-height: 1.65; }
        .ta-close { display: grid; min-width: 44px; min-height: 44px; place-items: center; border: 1px solid var(--line); border-radius: 12px; background: rgba(255, 255, 255, .04); color: var(--muted); cursor: pointer; font-size: 20px; }
        .ta-sheet-action, .ta-sheet-secondary { width: 100%; min-height: 51px; border-radius: 14px; cursor: pointer; font-weight: 900; } .ta-sheet-action { border: 0; background: var(--lime); color: var(--lime-ink); } .ta-sheet-secondary { margin-top: 8px; border: 1px solid var(--line); background: rgba(255, 255, 255, .04); color: var(--ink); }
        .ta-result { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin: 12px 0 17px; } .ta-result article { display: grid; gap: 3px; padding: 11px 9px; border: 1px solid var(--line); border-radius: 11px; background: rgba(255, 255, 255, .035); } .ta-result strong { color: var(--lime); font-family: ui-monospace, monospace; font-size: 18px; } .ta-result span { color: var(--muted); font-size: 8px; }
        .ta-recap { display: grid; gap: 8px; margin-bottom: 16px; } .ta-recap-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 10px; } .ta-recap-row strong { color: var(--ink); }
        @keyframes ta-scan { from { transform: translateY(-8px); } to { transform: translateY(270px); } } @keyframes ta-lock { from { transform: scale(.65); opacity: .2; } to { transform: scale(1); opacity: 1; } } @keyframes ta-hint { 0%, 100% { transform: scale(.88); opacity: .55; } 50% { transform: scale(1.1); opacity: 1; } } @keyframes ta-sheet-in { from { transform: translateY(22px); opacity: .2; } to { transform: translateY(0); opacity: 1; } }
        @media (min-width: 390px) { .ta-status { display: flex; } } @media (min-width: 540px) { .ta-frame { padding-right: 18px; padding-left: 18px; } }
        @media (max-width: 365px) { .ta-control { width: 56px; height: 56px; } .ta-control.pan { left: 9%; } .ta-control.hint { right: 9%; } .ta-control.zoom-out { left: 25%; } .ta-control.zoom-in { right: 25%; } .ta-control.confirm { width: 76px; height: 76px; } }
        @media (prefers-reduced-motion: reduce) { .ta-scan, .ta-marker, .ta-hint, .ta-sheet, .ta-control { animation: none; transition: none; } }
      `}</style>

      <section className="ta-frame">
        <header className="ta-top">
          <div className="ta-brand">
            <div className="ta-mark" aria-hidden="true">M</div>
            <div><strong>MANCHA</strong><small>场景连续性实验室</small></div>
          </div>
          <div className="ta-actions">
            <span className="ta-status">离线可用</span>
            <button className={`ta-icon ${muted ? "" : "on"}`} onClick={() => setMuted((value) => !value)} aria-label={muted ? "打开声音" : "关闭声音"}>{muted ? "静音" : "声音"}</button>
            <button className="ta-icon" onClick={() => setOverlay("pause")} aria-label="暂停观察">暂停</button>
            <button className="ta-icon" onClick={() => setLanguage((value) => value === "中" ? "EN" : "中")} aria-label="切换语言">{language}</button>
          </div>
        </header>

        <nav className="ta-progress" aria-label="镜头进度">
          {["SH001", "SH003", "SH005"].map((shot, index) => (
            <button key={shot} disabled={index > 0} className={`ta-shot ${index === 0 ? "current" : ""}`} onClick={() => index === 0 && setNotice("当前镜头：先完成 SH001 的三处质检。")} aria-current={index === 0 ? "step" : undefined}>
              <span className="ta-shot-index">{String(index + 1).padStart(2, "0")}</span><span className="ta-shot-copy"><strong>{shot}</strong><small>{["质检", "选帧", "排序"][index]}</small></span>
            </button>
          ))}
        </nav>

        <div className="ta-context">
          <div><span className="ta-kicker">危机倒计时 · 观察任务</span><h1>最后一枚螺丝</h1></div>
          <div className="ta-meta"><strong className={timeTone}>{String(timeLeft).padStart(2, "0")}<small> 秒</small></strong><span>SH001 / R01</span></div>
        </div>
        <div className="ta-brief"><strong>林见星需要你的眼睛</strong><p>两张图使用同一底图和裁切。找出 3 处受控异常，帮林见星完成质检。</p></div>
        <div className="ta-mode" aria-label="本集三种任务"><b>本集任务</b><span className="current">受控找茬</span><span>导演选择</span><span>镜头排序</span></div>

        <section className="ta-instrument" aria-label="场景观察窗">
          <div className="ta-head"><span>REF-E01-SH001-FIRST-v03</span><strong>容错 {Math.max(0, 2 - mistakes)} / 2</strong></div>
          <div ref={sceneRef} className="ta-scene" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} role="application" aria-label="拖动查看场景，轻触登记观察到的差异">
            <div className="ta-content" style={sceneStyle}>
              <img src={SCENE_IMAGE} alt="林见星在压缩区内抓住最后一枚螺丝" draggable={false} />
              {DIFFERENCES.map((difference) => <Marker key={difference.id} difference={difference} found={found.includes(difference.id)} />)}
              {activeHint ? <span className="ta-hint" style={{ left: `${activeHint.x}%`, top: `${activeHint.y}%` }} aria-hidden="true" /> : null}
            </div>
            <span className="ta-corner tl" aria-hidden="true" /><span className="ta-corner tr" aria-hidden="true" /><span className="ta-corner bl" aria-hidden="true" /><span className="ta-corner br" aria-hidden="true" /><span className="ta-scan" aria-hidden="true" />
          </div>
          <div className="ta-foot"><span>{zoom > 1 ? "拖动以平移观察窗" : "轻触登记 · 拖动查看"}</span><span>{found.length} / {DIFFERENCES.length} 已锁定</span></div>
        </section>
        <div className={`ta-notice ${notice ? "active" : ""}`} aria-live="polite">{notice}</div>
        <div className="ta-lower"><span><strong>观察窗口</strong> 设备局部复核</span><span>单手可达 · 弧线操作</span></div>
      </section>

      <footer className="ta-dock-wrap" aria-label="拇指弧线操作区">
        <div className="ta-dock">
          <div className="ta-arc" aria-hidden="true" />
          <button className="ta-control pan" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); setNotice("观察窗已归中，先扫右上设备，再看下方螺帽。"); }} aria-label="归中观察窗"><strong>◎</strong><span>归中</span></button>
          <button className="ta-control zoom-out" onClick={() => changeZoom(zoom - .2)} disabled={zoom <= 1} aria-label="缩小"><strong>−</strong><span>缩小</span></button>
          <button className="ta-control confirm" onClick={confirmRound} aria-label={found.length === DIFFERENCES.length ? "提交质检" : "继续观察"}><strong>{found.length === DIFFERENCES.length ? "确认" : `${progress}%`}</strong><span>{found.length === DIFFERENCES.length ? "提交质检" : "继续观察"}</span></button>
          <button className="ta-control zoom-in" onClick={() => changeZoom(zoom + .2)} disabled={zoom >= 2.6} aria-label="放大"><strong>+</strong><span>放大</span></button>
          <button className="ta-control hint" onClick={useHint} disabled={hints >= 1 || settled} aria-label="使用提示"><strong>?</strong><span>{hints >= 1 ? "已用" : "提示"}</span></button>
        </div>
      </footer>

      {(overlay || settled) && (
        <div className="ta-modal" role="presentation" onClick={(event) => event.target === event.currentTarget && !settled && setOverlay(null)}>
          {settled && !overlay ? (
            <div className="ta-sheet" role="dialog" aria-modal="true" aria-labelledby="ta-settlement-title">
              <div className="ta-sheet-head"><div><span className="ta-sheet-kicker">质检记录已封存</span><h2 id="ta-settlement-title">你替她争取了时间。</h2></div><button className="ta-close" onClick={() => setSettled(false)} aria-label="关闭结算">×</button></div>
              <p>异常已从同一底图中剥离。林见星可以继续拆下最后一枚螺丝。</p>
              <div className="ta-result"><article><strong>S</strong><span>本镜评级</span></article><article><strong>{timeLeft}s</strong><span>剩余时间</span></article><article><strong>{mistakes}</strong><span>误触次数</span></article></div>
              <button className="ta-sheet-action" onClick={() => setSettled(false)}>完成本次观察</button><button className="ta-sheet-secondary" onClick={() => { setSettled(false); setOverlay("recap"); }}>查看镜头回顾</button>
            </div>
          ) : null}
          {overlay === "pause" ? (
            <div className="ta-sheet" role="dialog" aria-modal="true" aria-labelledby="ta-pause-title">
              <div className="ta-sheet-head"><div><span className="ta-sheet-kicker">观察暂停</span><h2 id="ta-pause-title">现场不会消失。</h2></div><button className="ta-close" onClick={() => setOverlay(null)} aria-label="关闭暂停面板">×</button></div>
              <p>你的当前进度保存在本机。回到观察窗后，倒计时会继续。</p><button className="ta-sheet-action" onClick={() => setOverlay(null)}>回到观察窗</button><button className="ta-sheet-secondary" onClick={() => setOverlay("recap")}>打开镜头回顾</button>
            </div>
          ) : null}
          {overlay === "recap" ? (
            <div className="ta-sheet" role="dialog" aria-modal="true" aria-labelledby="ta-recap-title">
              <div className="ta-sheet-head"><div><span className="ta-sheet-kicker">EPISODE 01 · 当前记录</span><h2 id="ta-recap-title">林见星的逃生线</h2></div><button className="ta-close" onClick={() => setOverlay(null)} aria-label="关闭回顾">×</button></div>
              <div className="ta-recap"><div className="ta-recap-row"><span>SH001 · 最后一枚螺丝</span><strong>{found.length === 3 ? "已完成" : "进行中"}</strong></div><div className="ta-recap-row"><span>SH003 · 导演选择</span><strong>待解锁</strong></div><div className="ta-recap-row"><span>SH005 · 镜头排序</span><strong>待解锁</strong></div></div>
              <button className="ta-sheet-action" onClick={() => setOverlay(null)}>继续当前镜头</button><button className="ta-sheet-secondary" onClick={resetRound}>重新开始本镜</button>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}

export default ThumbArcDock;