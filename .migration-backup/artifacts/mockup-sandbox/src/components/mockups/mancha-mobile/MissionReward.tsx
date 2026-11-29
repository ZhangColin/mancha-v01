import { useState } from "react";

const styles = `
  .mr-root {
    --mr-void: #080b12;
    --mr-ink: #f4f1e8;
    --mr-muted: #a9abb0;
    --mr-dim: #707782;
    --mr-line: rgba(220,226,236,.14);
    --mr-line-strong: rgba(220,226,236,.28);
    --mr-panel: #111722;
    --mr-ember: #e56d3f;
    --mr-ember-soft: #ffb07c;
    --mr-lichen: #c5d86d;
    --mr-lichen-ink: #151b10;
    width: min(100%, 460px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 14px 14px 28px;
    overflow: hidden;
    color: var(--mr-ink);
    background:
      radial-gradient(ellipse at 55% -12%, rgba(229,109,63,.24), transparent 43%),
      radial-gradient(ellipse at 100% 52%, rgba(197,216,109,.09), transparent 39%),
      var(--mr-void);
    font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif;
    isolation: isolate;
  }
  .mr-root *, .mr-root *::before, .mr-root *::after { box-sizing: border-box; }
  .mr-root::before {
    content: "";
    position: fixed;
    z-index: -1;
    inset: 0;
    pointer-events: none;
    opacity: .17;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.18'/%3E%3C/svg%3E");
    mix-blend-mode: screen;
  }
  .mr-root button { font: inherit; -webkit-tap-highlight-color: transparent; }
  .mr-root button:focus-visible { outline: 2px solid var(--mr-lichen); outline-offset: 3px; }
  .mr-topbar { display:flex; align-items:center; justify-content:space-between; min-height:48px; }
  .mr-brand { display:flex; align-items:center; gap:10px; }
  .mr-mark {
    display:grid; width:38px; height:38px; place-items:center;
    border:1px solid rgba(255,176,124,.72); border-radius:12px 12px 12px 3px;
    color:#21130d; background:var(--mr-ember); font-family:ui-monospace,monospace;
    font-size:19px; font-weight:950; box-shadow:0 10px 26px rgba(229,109,63,.18);
  }
  .mr-brand-copy { display:grid; gap:2px; }
  .mr-brand-copy strong { font-size:14px; letter-spacing:.16em; }
  .mr-brand-copy span { color:var(--mr-dim); font-family:ui-monospace,monospace; font-size:8px; letter-spacing:.11em; }
  .mr-top-actions { display:flex; align-items:center; gap:7px; }
  .mr-status {
    display:flex; align-items:center; gap:6px; min-height:32px; padding:0 9px;
    border:1px solid var(--mr-line); border-radius:99px; color:var(--mr-muted);
    font-size:8px; font-weight:800; letter-spacing:.05em;
  }
  .mr-status i { width:6px; height:6px; border-radius:50%; background:var(--mr-lichen); box-shadow:0 0 0 3px rgba(197,216,109,.11); }
  .mr-kicker { margin:23px 0 8px; color:var(--mr-ember-soft); font-family:ui-monospace,monospace; font-size:9px; font-weight:900; letter-spacing:.13em; }
  .mr-hero { position:relative; margin:0 -2px; }
  .mr-hero h1 { max-width:360px; margin:0; font-size:clamp(38px,11vw,54px); line-height:.94; letter-spacing:-.075em; }
  .mr-hero h1 span { color:var(--mr-lichen); }
  .mr-hero-copy { max-width:290px; margin:15px 0 0; color:#c9c8c0; font-size:12px; line-height:1.65; }
  .mr-code {
    position:absolute; right:-5px; top:10px; color:rgba(229,109,63,.2);
    font-family:ui-monospace,monospace; font-size:39px; font-weight:950; letter-spacing:-.1em;
    writing-mode:vertical-rl; pointer-events:none;
  }
  .mr-settlement {
    position:relative; margin-top:23px; padding:15px; border:1px solid rgba(197,216,109,.31);
    border-radius:20px; background:linear-gradient(135deg, rgba(197,216,109,.12), rgba(17,23,34,.98) 55%);
    box-shadow:0 22px 58px rgba(0,0,0,.24);
    animation:mr-rise .55s cubic-bezier(.2,.8,.2,1) both;
  }
  .mr-settlement::after {
    content:"SETTLED"; position:absolute; right:14px; top:16px; color:rgba(197,216,109,.24);
    font-family:ui-monospace,monospace; font-size:9px; font-weight:900; letter-spacing:.16em;
  }
  .mr-settlement-head { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; margin-bottom:18px; }
  .mr-settlement-head p { margin:0 0 6px; color:var(--mr-muted); font-family:ui-monospace,monospace; font-size:9px; letter-spacing:.11em; }
  .mr-settlement-head h2 { margin:0; font-size:22px; letter-spacing:-.055em; }
  .mr-score { display:grid; justify-items:end; }
  .mr-score strong { color:var(--mr-lichen); font-family:ui-monospace,monospace; font-size:49px; line-height:.84; letter-spacing:-.12em; }
  .mr-score small { margin-top:6px; color:var(--mr-muted); font-size:8px; font-weight:800; letter-spacing:.08em; }
  .mr-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:7px; }
  .mr-stat { min-height:69px; padding:11px 9px; border:1px solid var(--mr-line); border-radius:12px; background:rgba(8,11,18,.32); }
  .mr-stat strong { display:block; margin-bottom:5px; color:var(--mr-ink); font-family:ui-monospace,monospace; font-size:18px; letter-spacing:-.07em; }
  .mr-stat:first-child strong { color:var(--mr-lichen); }
  .mr-stat span { color:var(--mr-dim); font-size:8px; }
  .mr-rule { height:1px; margin:17px 0 14px; background:var(--mr-line); }
  .mr-earned-line { display:flex; align-items:center; gap:8px; color:var(--mr-muted); font-size:9px; }
  .mr-earned-line b { color:var(--mr-lichen); font-family:ui-monospace,monospace; font-size:10px; }
  .mr-earned-line i { width:5px; height:5px; border-radius:50%; background:var(--mr-lichen); }
  .mr-reward {
    position:relative; display:grid; min-height:182px; margin-top:12px; overflow:hidden;
    border:1px solid rgba(229,109,63,.39); border-radius:17px; background:#0a0e15;
  }
  .mr-reward-image { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.42; filter:saturate(.7) contrast(1.12); }
  .mr-reward::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg, rgba(8,11,18,.98) 0%, rgba(8,11,18,.74) 50%, rgba(8,11,18,.28) 100%); }
  .mr-reward-content { position:relative; z-index:1; display:flex; flex-direction:column; justify-content:center; align-items:flex-start; padding:20px; }
  .mr-reward-label { color:var(--mr-ember-soft); font-family:ui-monospace,monospace; font-size:9px; font-weight:900; letter-spacing:.16em; }
  .mr-reward h3 { max-width:220px; margin:9px 0 7px; font-size:24px; line-height:1.02; letter-spacing:-.06em; }
  .mr-reward p { max-width:210px; margin:0; color:#c4c5c5; font-size:10px; line-height:1.6; }
  .mr-lock { position:absolute; z-index:2; right:17px; top:17px; display:grid; width:36px; height:36px; place-items:center; border:1px solid rgba(255,176,124,.48); border-radius:50%; color:var(--mr-ember-soft); background:rgba(8,11,18,.52); font-family:ui-monospace,monospace; font-size:13px; }
  .mr-primary {
    width:100%; min-height:52px; margin-top:12px; border:0; border-radius:14px;
    color:var(--mr-lichen-ink); background:var(--mr-lichen); font-size:12px; font-weight:950;
    cursor:pointer; box-shadow:0 12px 28px rgba(197,216,109,.12); transition:transform .18s ease, background-color .18s ease;
  }
  .mr-primary:active { transform:translateY(2px); }
  .mr-secondary {
    width:100%; min-height:44px; margin-top:8px; border:1px solid var(--mr-line); border-radius:12px;
    color:var(--mr-muted); background:rgba(255,255,255,.035); font-size:10px; cursor:pointer;
  }
  .mr-next { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:20px; padding-top:15px; border-top:1px solid var(--mr-line); }
  .mr-next-copy { display:grid; gap:4px; }
  .mr-next-copy span { color:var(--mr-dim); font-size:8px; font-weight:800; letter-spacing:.12em; }
  .mr-next-copy strong { font-size:12px; }
  .mr-next b { color:var(--mr-ember-soft); font-family:ui-monospace,monospace; font-size:11px; }
  .mr-revealed { animation:mr-reveal .45s cubic-bezier(.2,.8,.2,1) both; }
  .mr-revealed .mr-reward { min-height:260px; border-color:rgba(197,216,109,.48); }
  .mr-revealed .mr-reward-image { opacity:.65; filter:saturate(.86) contrast(1.15); }
  .mr-revealed .mr-reward::after { background:linear-gradient(90deg, rgba(8,11,18,.92), rgba(8,11,18,.3) 80%); }
  .mr-revealed .mr-reward-content { justify-content:flex-end; padding:22px; }
  .mr-revealed .mr-reward h3 { font-size:27px; color:var(--mr-ink); }
  .mr-revealed .mr-lock { color:var(--mr-lichen-ink); background:var(--mr-lichen); border-color:var(--mr-lichen); }
  .mr-revealed .mr-reward-label { color:var(--mr-lichen); }
  .mr-revealed .mr-reward p { color:#e0dfd5; }
  .mr-stamp { display:inline-flex; align-items:center; gap:7px; margin-bottom:12px; padding:7px 9px; border:1px solid rgba(197,216,109,.45); border-radius:6px; color:var(--mr-lichen); background:rgba(8,11,18,.44); font-family:ui-monospace,monospace; font-size:8px; font-weight:900; letter-spacing:.12em; }
  .mr-stamp i { width:6px; height:6px; border-radius:50%; background:var(--mr-lichen); }
  .mr-foot { display:flex; align-items:center; justify-content:space-between; margin-top:24px; color:var(--mr-dim); font-family:ui-monospace,monospace; font-size:8px; letter-spacing:.1em; }
  .mr-foot span:last-child { color:var(--mr-ember-soft); }
  @keyframes mr-rise { from { opacity:0; transform:translateY(13px); } to { opacity:1; transform:translateY(0); } }
  @keyframes mr-reveal { from { opacity:.2; transform:scale(.985); } to { opacity:1; transform:scale(1); } }
  @media (prefers-reduced-motion:reduce) { .mr-settlement, .mr-revealed { animation:none; } }
`;

export function MissionReward() {
  const [revealed, setRevealed] = useState(false);
  const [recap, setRecap] = useState(false);

  return (
    <main className="mr-root">
      <style>{styles}</style>
      <header className="mr-topbar">
        <div className="mr-brand">
          <div className="mr-mark" aria-hidden="true">M</div>
          <div className="mr-brand-copy">
            <strong>MANCHA</strong>
            <span>FIELD OPERATIONS / 07</span>
          </div>
        </div>
        <div className="mr-top-actions">
          <div className="mr-status"><i /> ROUND CLOSED</div>
        </div>
      </header>

      <p className="mr-kicker">LIN JIANXING · SURVIVAL CHECK / SETTLEMENT</p>
      <section className="mr-hero" aria-labelledby="reward-heading">
        <span className="mr-code">SH001</span>
        <h1 id="reward-heading">你看见了<br /><span>不该漏掉的。</span></h1>
        <p className="mr-hero-copy">
          最后一枚螺丝已被锁定。不是运气，是你在倒计时里保持了观察。
        </p>
      </section>

      {!recap ? (
        <section className={revealed ? "mr-settlement mr-revealed" : "mr-settlement"} aria-label="回合结算">
          <div className="mr-settlement-head">
            <div>
              <p>ROUND 01 / CONTROLLED FIND</p>
              <h2>{revealed ? "奖励已到账" : "质检结果已锁定"}</h2>
            </div>
            <div className="mr-score">
              <strong>S</strong>
              <small>FIELD GRADE</small>
            </div>
          </div>
          <div className="mr-stats">
            <div className="mr-stat"><strong>03</strong><span>发现异常</span></div>
            <div className="mr-stat"><strong>00</strong><span>使用提示</span></div>
            <div className="mr-stat"><strong>18.6s</strong><span>完成用时</span></div>
          </div>
          <div className="mr-rule" />
          <div className="mr-earned-line"><i /><b>SETTLEMENT COMPLETE</b><span>观察协议通过</span></div>
          <div className="mr-reward">
            <img className="mr-reward-image" src="/__mockup/images/sh001-first-v03.png" alt="压缩区的观察画面" draggable={false} />
            <div className="mr-lock" aria-hidden="true">{revealed ? "✓" : "▣"}</div>
            <div className="mr-reward-content">
              {revealed && <div className="mr-stamp"><i /> REWARD UNLOCKED</div>}
              <span className="mr-reward-label">{revealed ? "FRAGMENT 01 / RECOVERED" : "NEXT EVIDENCE / LOCKED"}</span>
              <h3>{revealed ? "一枚螺丝，换来唯一的逃生机会。" : "这里藏着下一条线索。"}</h3>
              <p>{revealed ? "最低权限绑定完成。现在知道它为什么一直在等待。" : "完成结算，领取本回合的证据片段。"}</p>
            </div>
          </div>
          <button className="mr-primary" type="button" onClick={() => setRevealed((value) => !value)}>
            {revealed ? "重看奖励片段" : "解锁奖励片段"}
          </button>
          <button className="mr-secondary" type="button" onClick={() => setRecap(true)}>
            查看镜头回顾
          </button>
        </section>
      ) : (
        <section className="mr-settlement mr-revealed" aria-label="镜头回顾">
          <div className="mr-settlement-head">
            <div><p>ROUND 01 / RECAP</p><h2>你的判断留下了痕迹</h2></div>
            <div className="mr-score"><strong>S</strong><small>FIELD GRADE</small></div>
          </div>
          <div className="mr-stats">
            <div className="mr-stat"><strong>1.4x</strong><span>观察倍率</span></div>
            <div className="mr-stat"><strong>03</strong><span>锁定区域</span></div>
            <div className="mr-stat"><strong>SH003</strong><span>下一条线</span></div>
          </div>
          <div className="mr-rule" />
          <div className="mr-earned-line"><i /><b>EPISODE PROGRESS 01 / 03</b><span>已保存</span></div>
          <div className="mr-reward">
            <img className="mr-reward-image" src="/__mockup/images/sh001-first-v03.png" alt="已完成的第一镜头画面" draggable={false} />
            <div className="mr-reward-content">
              <span className="mr-reward-label">NEXT SHOT / DIRECTOR'S CHOICE</span>
              <h3>下一镜：醒来的螺丝</h3>
              <p>林见星还没有脱离压缩区。线索已为下一次判断保留。</p>
            </div>
          </div>
          <button className="mr-primary" type="button" onClick={() => setRecap(false)}>返回奖励片段</button>
        </section>
      )}

      <div className="mr-next">
        <div className="mr-next-copy"><span>EPISODE MAP</span><strong>一集任务协议</strong></div>
        <b>01 / 03</b>
      </div>
      <footer className="mr-foot"><span>MANCHA / PRIVATE CUT</span><span>READY FOR NEXT SHOT</span></footer>
    </main>
  );
}

export default MissionReward;