"use client";

import { useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

type Shot = {
  id: string;
  label: string;
  image: string;
  note: string;
  marks: Array<{ x: number; y: number; label: string }>;
};

const SHOTS: Shot[] = [
  {
    id: "SH001",
    label: "最后一枚螺丝",
    image: "/__mockup/images/sh001-first-v03.png",
    note: "设备局部复核 · 3 处受控异常",
    marks: [
      { x: 82, y: 22, label: "右上警示灯" },
      { x: 68, y: 70, label: "仪表指针" },
      { x: 37, y: 78, label: "螺帽内槽" },
    ],
  },
  {
    id: "SH003",
    label: "螺丝启动状态",
    image: "/__mockup/images/sh003-first-v02.png",
    note: "脱困终态复核 · 3 处受控异常",
    marks: [
      { x: 80, y: 74, label: "主眼高光" },
      { x: 90, y: 50, label: "天线反光" },
      { x: 38, y: 66, label: "腕屏波形" },
    ],
  },
  {
    id: "SH005",
    label: "警报前状态",
    image: "/__mockup/images/sh005-action-v03.png",
    note: "警报前状态复核 · 3 处受控异常",
    marks: [
      { x: 61, y: 42, label: "氧气塔顶" },
      { x: 7, y: 27, label: "入口控制台" },
      { x: 83, y: 20, label: "云层轮廓" },
    ],
  },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function InspectionVariant() {
  const [shotIndex, setShotIndex] = useState(0);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeMark, setActiveMark] = useState<number | null>(null);
  const [compareMode, setCompareMode] = useState<"split" | "overlay">("split");
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const shot = SHOTS[shotIndex];

  const transform = useMemo(
    () => `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
    [pan, scale],
  );

  function changeZoom(next: number) {
    const zoom = clamp(Number(next.toFixed(2)), 1, 3.5);
    setScale(zoom);
    if (zoom === 1) setPan({ x: 0, y: 0 });
  }

  function resetView() {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setActiveMark(null);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (scale === 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    panStart.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    setIsPanning(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!isPanning) return;
    const dx = event.clientX - panStart.current.x;
    const dy = event.clientY - panStart.current.y;
    const limit = (scale - 1) * 125;
    setPan({
      x: clamp(panStart.current.panX + dx, -limit, limit),
      y: clamp(panStart.current.panY + dy, -limit, limit),
    });
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsPanning(false);
  }

  function selectShot(index: number) {
    setShotIndex(index);
    resetView();
  }

  return (
    <main className="inspection-app">
      <style>{`
        .inspection-app {
          --ink: #171714;
          --paper: #f3efe4;
          --paper-deep: #dfd9c8;
          --acid: #d7f43b;
          --coral: #ff7048;
          --muted: #817b6f;
          min-height: 100dvh;
          color: var(--paper);
          background: #171713;
          font-family: "DM Sans", "Noto Sans SC", sans-serif;
          overflow: hidden;
          position: relative;
        }
        .inspection-app *, .inspection-app *::before, .inspection-app *::after { box-sizing: border-box; }
        .inspection-app::before {
          content: "";
          pointer-events: none;
          position: fixed;
          inset: 0;
          opacity: .07;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.7'/%3E%3C/svg%3E");
          z-index: 10;
        }
        .inspection-wrap { width: min(100%, 1180px); margin: 0 auto; padding: 18px 24px 32px; position: relative; z-index: 1; }
        .inspection-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; border-bottom: 1px solid #393831; padding-bottom: 16px; }
        .brand { display: flex; align-items: center; gap: 11px; }
        .brand-mark { width: 36px; height: 36px; display: grid; place-items: center; background: var(--acid); color: var(--ink); font: 900 24px/1 "Noto Sans SC", sans-serif; transform: rotate(-4deg); }
        .brand small, .header-meta, .section-label { color: var(--muted); font: 700 10px/1.2 "Space Mono", monospace; letter-spacing: .14em; text-transform: uppercase; }
        .brand h1 { margin: 0; font: 900 20px/1 "Noto Sans SC", sans-serif; letter-spacing: -.07em; }
        .header-meta { display: flex; align-items: center; gap: 12px; text-align: right; }
        .signal { width: 7px; height: 7px; border-radius: 50%; background: var(--acid); box-shadow: 0 0 0 4px #d7f43b1a; display: inline-block; }
        .top-action { color: var(--paper); background: transparent; border: 1px solid #49483f; border-radius: 999px; padding: 9px 12px; font: 700 10px "Space Mono", monospace; cursor: pointer; }
        .top-action:hover { border-color: var(--acid); color: var(--acid); }
        .intro { display: flex; justify-content: space-between; align-items: end; gap: 24px; padding: 28px 0 21px; }
        .intro h2 { margin: 8px 0 5px; font: 900 clamp(26px, 5vw, 48px)/.98 "Noto Sans SC", sans-serif; letter-spacing: -.08em; max-width: 620px; }
        .intro p { margin: 0; color: #aea899; font-size: 13px; max-width: 525px; }
        .mission-code { color: var(--coral); font: 800 11px "Space Mono", monospace; white-space: nowrap; }
        .progress-line { height: 2px; background: #35342f; margin-bottom: 18px; position: relative; }
        .progress-line span { display: block; width: 33%; height: 100%; background: var(--acid); transition: width .25s ease; }
        .workspace { display: grid; grid-template-columns: minmax(0, 1fr) 185px; gap: 18px; }
        .inspection-card { min-width: 0; background: #22221e; border: 1px solid #48473e; padding: 12px; box-shadow: 10px 10px 0 #0d0d0c; }
        .card-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
        .card-top strong { color: var(--paper); font-size: 12px; }
        .card-top span { color: var(--muted); font: 10px "Space Mono", monospace; }
        .view-toggle { display: flex; border: 1px solid #48473e; }
        .view-toggle button { color: #8c887e; border: 0; border-right: 1px solid #48473e; padding: 6px 9px; background: transparent; font: 700 10px "Space Mono", monospace; cursor: pointer; }
        .view-toggle button:last-child { border: 0; }
        .view-toggle button.active { color: var(--ink); background: var(--acid); }
        .compare-stage { aspect-ratio: 16 / 8.8; min-height: 280px; display: grid; grid-template-columns: 1fr 1fr; gap: 2px; overflow: hidden; background: #0b0b0a; cursor: grab; touch-action: none; position: relative; }
        .compare-stage:active { cursor: grabbing; }
        .compare-stage.overlay { display: block; }
        .image-pane { min-width: 0; position: relative; overflow: hidden; background: #11110f; }
        .image-pane + .image-pane::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 1px; background: var(--acid); z-index: 3; }
        .image-pane img { width: 100%; height: 100%; display: block; object-fit: cover; transform: var(--image-transform); transform-origin: center; user-select: none; pointer-events: none; transition: opacity .2s ease; }
        .overlay .image-pane:first-child { position: absolute; inset: 0; width: 100%; }
        .overlay .image-pane:last-child { position: absolute; inset: 0; width: 100%; opacity: .48; mix-blend-mode: screen; }
        .pane-tag { position: absolute; left: 8px; top: 8px; z-index: 4; padding: 5px 7px; color: var(--ink); background: var(--paper); font: 800 9px "Space Mono", monospace; letter-spacing: .08em; }
        .pane-tag.acid { background: var(--acid); }
        .mark { position: absolute; z-index: 5; width: 23px; height: 23px; translate: -50% -50%; border: 1px solid var(--coral); color: var(--coral); background: #171713dd; border-radius: 50%; display: grid; place-items: center; font: 800 10px "Space Mono", monospace; cursor: pointer; transition: background .2s ease, color .2s ease, transform .2s ease; }
        .mark:hover, .mark.selected { background: var(--coral); color: var(--ink); transform: scale(1.13); }
        .overlay .mark { display: none; }
        .stage-readout { position: absolute; right: 8px; bottom: 8px; z-index: 5; padding: 5px 7px; color: var(--paper); background: #171713cc; font: 9px "Space Mono", monospace; }
        .card-bottom { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 11px; }
        .selected-note { color: #aaa497; font-size: 11px; min-height: 17px; }
        .selected-note b { color: var(--coral); }
        .small-reset { color: var(--paper); background: transparent; border: 0; text-decoration: underline; text-underline-offset: 3px; font: 700 10px "Space Mono", monospace; cursor: pointer; }
        .rail { border-left: 1px solid #393831; padding-left: 16px; }
        .rail h3 { margin: 0 0 11px; font: 900 13px "Noto Sans SC", sans-serif; }
        .thumb-list { display: grid; gap: 10px; }
        .thumb { display: grid; grid-template-columns: 62px 1fr; gap: 9px; align-items: center; color: var(--paper); text-align: left; border: 1px solid #3c3b34; padding: 5px; background: #24241f; cursor: pointer; }
        .thumb.active { border-color: var(--acid); background: #2e301e; }
        .thumb img { width: 62px; height: 44px; object-fit: cover; filter: saturate(.75); }
        .thumb.active img { filter: saturate(1); }
        .thumb strong { display: block; font: 800 10px "Space Mono", monospace; }
        .thumb small { display: block; color: #999488; font-size: 10px; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .thumb-index { color: var(--acid); font: 900 10px "Space Mono", monospace; margin-bottom: 11px; }
        .inspector-tip { border-top: 1px solid #393831; margin-top: 18px; padding-top: 15px; color: #aaa497; font-size: 11px; line-height: 1.55; }
        .inspector-tip b { display: block; color: var(--paper); font-size: 11px; margin-bottom: 4px; }
        .bottom-dock { margin-top: 18px; display: flex; align-items: center; gap: 11px; padding: 10px; background: var(--acid); color: var(--ink); box-shadow: 8px 8px 0 #0d0d0c; }
        .dock-label { font: 900 10px "Space Mono", monospace; letter-spacing: .08em; white-space: nowrap; }
        .zoom-controls { margin-left: auto; display: flex; align-items: center; gap: 3px; }
        .zoom-controls button { width: 35px; height: 32px; border: 1px solid #9caf28; background: #e4fa6b; color: var(--ink); font: 900 16px "Space Mono", monospace; cursor: pointer; }
        .zoom-controls button:nth-child(2) { width: 66px; font-size: 10px; }
        .zoom-controls button:hover { background: var(--ink); color: var(--acid); }
        .dock-hint { font: 700 10px "Space Mono", monospace; opacity: .75; }
        @media (max-width: 720px) {
          .inspection-wrap { padding: 14px 14px 24px; }
          .inspection-header { align-items: start; }
          .header-meta { display: none; }
          .intro { padding: 22px 0 16px; display: block; }
          .intro h2 { font-size: 31px; }
          .intro p { font-size: 12px; line-height: 1.5; margin-top: 10px; }
          .mission-code { display: block; margin-top: 13px; }
          .workspace { display: block; }
          .rail { border-left: 0; padding: 18px 0 0; }
          .rail h3 { display: inline-block; margin-right: 10px; }
          .thumb-list { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 3px; }
          .thumb { min-width: 145px; grid-template-columns: 48px 1fr; }
          .thumb img { width: 48px; height: 38px; }
          .inspector-tip { display: none; }
          .compare-stage { min-height: 200px; aspect-ratio: 1.13 / 1; }
          .card-top { flex-wrap: wrap; }
          .card-top > span { order: 3; flex-basis: 100%; }
          .bottom-dock { position: sticky; bottom: 10px; z-index: 8; margin-top: 14px; }
          .dock-hint { display: none; }
          .zoom-controls { margin-left: auto; }
        }
      `}</style>

      <div className="inspection-wrap">
        <header className="inspection-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">茬</span>
            <div>
              <small>mobile continuity lab</small>
              <h1>漫茬 / 质检台</h1>
            </div>
          </div>
          <div className="header-meta">
            <span><i className="signal" /> LOCAL CACHE READY</span>
            <button type="button" className="top-action" onClick={() => window.alert("检查记录已保存在本机。")}>查看记录</button>
          </div>
        </header>

        <section className="intro">
          <div>
            <div className="section-label">SHOT INSPECTION / 01</div>
            <h2>把画面放大，<br />再相信你的判断。</h2>
            <p>左右同步观察同一底图与受控异常。拖动画布寻找细节，点击标记记录你的判断。</p>
          </div>
          <span className="mission-code">内部任务 · XHC-S01-E01</span>
        </section>

        <div className="progress-line" aria-label="任务进度"><span style={{ width: `${((shotIndex + 1) / SHOTS.length) * 100}%` }} /></div>

        <div className="workspace">
          <section className="inspection-card" aria-label="双图观察窗">
            <div className="card-top">
              <strong>{shot.id} · {shot.label}</strong>
              <span>{shot.note}</span>
              <div className="view-toggle" role="group" aria-label="切换观察模式">
                <button type="button" className={compareMode === "split" ? "active" : ""} onClick={() => setCompareMode("split")}>并排</button>
                <button type="button" className={compareMode === "overlay" ? "active" : ""} onClick={() => setCompareMode("overlay")}>叠合</button>
              </div>
            </div>

            <div
              className={`compare-stage ${compareMode}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label="可拖动、可缩放的双图观察窗"
            >
              <div className="image-pane">
                <span className="pane-tag">A / 参考帧</span>
                <img src={shot.image} alt={`${shot.label}参考画面`} style={{ "--image-transform": transform } as CSSProperties} draggable={false} />
              </div>
              <div className="image-pane">
                <span className="pane-tag acid">B / 待检帧</span>
                <img src={shot.image} alt={`${shot.label}待检画面`} style={{ "--image-transform": transform } as CSSProperties} draggable={false} />
                {shot.marks.map((mark, index) => (
                  <button
                    type="button"
                    className={`mark ${activeMark === index ? "selected" : ""}`}
                    key={mark.label}
                    style={{ left: `${mark.x}%`, top: `${mark.y}%` }}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setActiveMark(activeMark === index ? null : index)}
                    aria-label={`标记 ${index + 1}：${mark.label}`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
              <span className="stage-readout">{Math.round(scale * 100)}% · {isPanning ? "移动中" : "按住拖动"}</span>
            </div>

            <div className="card-bottom">
              <span className="selected-note" aria-live="polite">
                {activeMark === null ? "点击画面上的编号，查看异常线索" : <>已标记 <b>#{activeMark + 1}</b> · {shot.marks[activeMark].label}</>}
              </span>
              <button type="button" className="small-reset" onClick={resetView}>重置观察窗</button>
            </div>
          </section>

          <aside className="rail" aria-label="镜头缩略图导航">
            <span className="thumb-index">01—03 / SHOTS</span>
            <h3>选择镜头</h3>
            <div className="thumb-list">
              {SHOTS.map((item, index) => (
                <button type="button" key={item.id} className={`thumb ${index === shotIndex ? "active" : ""}`} onClick={() => selectShot(index)}>
                  <img src={item.image} alt="" />
                  <span><strong>{item.id}</strong><small>{item.label}</small></span>
                </button>
              ))}
            </div>
            <p className="inspector-tip"><b>观察提示</b>{shot.note.split("·")[0]}。双指或底部按钮放大后，拖动画面检查边缘细节。</p>
          </aside>
        </div>

        <footer className="bottom-dock" aria-label="拇指操作栏">
          <span className="dock-label">OBSERVE</span>
          <span className="dock-hint">双图同步</span>
          <div className="zoom-controls">
            <button type="button" onClick={() => changeZoom(scale - .5)} aria-label="缩小">−</button>
            <button type="button" onClick={resetView} aria-label="重置缩放">{Math.round(scale * 100)}%</button>
            <button type="button" onClick={() => changeZoom(scale + .5)} aria-label="放大">＋</button>
          </div>
        </footer>
      </div>
    </main>
  );
}

export default InspectionVariant;