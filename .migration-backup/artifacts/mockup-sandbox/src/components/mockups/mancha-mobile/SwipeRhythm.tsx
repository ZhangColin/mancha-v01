"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DIFFERENCE_ROUNDS, type DifferenceDefinition } from "./difference-content";
import { CONTINUITY_CONTRACT, DIRECTOR_CANDIDATES } from "./director-logic";
import { evaluateSequence, normalizeSequence, SEQUENCE_TILES, SHUFFLED_SEQUENCE_IDS } from "./sequence-logic";

type Mode = "controlled_difference" | "director_choice" | "sequence_order";
type Locale = "zh-CN" | "en-US";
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
  rounds: { mode: Mode; targetCount: number; differenceSet?: keyof typeof DIFFERENCE_ROUNDS }[];
};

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

const CSS = `
  .swipe-rhythm { --ink:#091015; --paper:#dfe8df; --muted:#91a19d; --quiet:#60706d; --panel:#121d20; --panel2:#17272a; --line:rgba(204,231,218,.16); --mint:#9ae0c4; --coral:#ed927a; --gold:#e4b86f; --blue:#99cce3; min-height:100dvh; overflow:hidden; color:var(--paper); background:radial-gradient(circle at 90% 0%,rgba(154,224,196,.14),transparent 22rem),radial-gradient(circle at -8% 70%,rgba(237,146,122,.12),transparent 19rem),var(--ink); font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif; color-scheme:dark; }
  .swipe-rhythm *{box-sizing:border-box}.swipe-rhythm button{font:inherit;-webkit-tap-highlight-color:transparent}.swipe-rhythm button:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
  .sr-wrap{width:min(100%,560px);margin:0 auto;padding:15px 15px 70px}.sr-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px}.sr-brand{display:flex;align-items:center;gap:10px}.sr-glyph{display:grid;width:39px;height:39px;place-items:center;border:1px solid var(--mint);border-radius:14px 14px 14px 4px;background:var(--mint);color:#102622;font-size:20px;font-weight:950;box-shadow:0 10px 28px rgba(154,224,196,.14)}.sr-brand small{display:block;color:var(--quiet);font:8px ui-monospace,monospace;letter-spacing:.16em}.sr-brand strong{display:block;margin-top:3px;font-size:12px;letter-spacing:.08em}.sr-actions{display:flex;gap:6px}.sr-actions button,.sr-icon{min-width:44px;min-height:44px;padding:0 10px;border:1px solid var(--line);border-radius:12px;background:rgba(204,231,218,.045);color:var(--paper);cursor:pointer;font-size:10px;font-weight:850}.sr-actions button:first-child{color:var(--mint)}.sr-offline{display:flex;align-items:center;gap:6px;margin-top:10px;color:var(--quiet);font-size:9px}.sr-offline i{width:6px;height:6px;border-radius:99px;background:var(--mint);box-shadow:0 0 0 3px rgba(154,224,196,.11)}
  .sr-progress{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:19px}.sr-progress span{height:3px;border-radius:3px;background:rgba(204,231,218,.13)}.sr-progress span.is-on{background:var(--mint)}.sr-progress span.is-done{background:var(--gold)}
  .sr-rail{display:flex;align-items:center;justify-content:space-between;margin:8px 1px 0;color:var(--quiet);font:9px ui-monospace,monospace;letter-spacing:.1em}.sr-rail b{color:var(--mint);font-weight:800}
  .sr-deck{position:relative;margin-top:16px;overflow:hidden;touch-action:pan-y;border:1px solid rgba(204,231,218,.27);border-radius:25px;background:var(--panel);box-shadow:0 28px 80px rgba(0,0,0,.3)}.sr-card{min-height:490px;padding:17px;animation:sr-in .35s ease both}.sr-card.hero{position:relative;display:flex;align-items:flex-end;min-height:560px;padding:18px}.sr-card.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,8,10,.06) 20%,rgba(4,8,10,.18) 42%,rgba(4,8,10,.94) 100%);pointer-events:none}.sr-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 46%;filter:saturate(.76) contrast(1.1)}.sr-hero-top,.sr-hero-copy{position:relative;z-index:1}.sr-hero-top{position:absolute;top:16px;right:17px;left:17px;display:flex;justify-content:space-between;color:var(--paper);font:8px ui-monospace,monospace;letter-spacing:.13em}.sr-hero-top span:last-child{padding:6px 8px;border:1px solid rgba(204,231,218,.27);border-radius:99px;background:rgba(9,16,21,.48);color:var(--mint)}.sr-hero-copy small{color:var(--mint);font:9px ui-monospace,monospace;font-weight:800;letter-spacing:.15em}.sr-hero-copy h1{max-width:290px;margin:10px 0 10px;font-size:clamp(38px,12vw,55px);line-height:.96;letter-spacing:-.085em}.sr-hero-copy p{max-width:300px;margin:0;color:#d1dad3;font-size:12px;line-height:1.7}.sr-swipe-hint{display:flex;align-items:center;gap:8px;margin-top:22px;color:var(--gold);font-size:10px}.sr-swipe-hint b{font:13px ui-monospace,monospace}
  .sr-reveal{display:grid;align-content:center;min-height:490px}.sr-kicker{color:var(--coral);font:9px ui-monospace,monospace;font-weight:850;letter-spacing:.15em}.sr-reveal h2{max-width:380px;margin:13px 0 12px;font-size:36px;line-height:1;letter-spacing:-.08em}.sr-reveal-copy{margin:0;color:#ced8d1;font-size:13px;line-height:1.75}.sr-reveal-frame{position:relative;overflow:hidden;margin-top:24px;border:1px solid var(--line);border-radius:17px;background:var(--panel2)}.sr-reveal-frame img{display:block;width:100%;aspect-ratio:1.65;object-fit:cover;filter:saturate(.52) contrast(1.12)}.sr-reveal-frame:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,rgba(154,224,196,.2),transparent 42%,rgba(237,146,122,.16));mix-blend-mode:screen}.sr-facts{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:12px}.sr-facts div{padding:10px;border:1px solid var(--line);border-radius:11px;background:rgba(204,231,218,.04)}.sr-facts b{display:block;color:var(--mint);font:11px ui-monospace,monospace}.sr-facts span{display:block;margin-top:4px;color:var(--quiet);font-size:9px;line-height:1.4}
  .sr-puzzle{padding:15px 0 0}.sr-puzzle-head{display:flex;align-items:end;justify-content:space-between;gap:12px;padding:0 2px 13px}.sr-puzzle-head small{color:var(--coral);font:9px ui-monospace,monospace;letter-spacing:.14em}.sr-puzzle-head h2{margin:6px 0 0;font-size:27px;line-height:1;letter-spacing:-.07em}.sr-time{color:var(--mint);font:12px ui-monospace,monospace;font-weight:900}.sr-time.low{color:var(--coral)}.sr-stage{overflow:hidden;border:1px solid var(--line);border-radius:15px;background:var(--panel2)}.sr-image{position:relative;aspect-ratio:16/10;overflow:hidden;touch-action:none;background:#252d2a;cursor:crosshair}.sr-image-content{position:absolute;inset:0;transform-origin:center}.sr-image img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 48%;user-select:none;-webkit-user-drag:none;filter:saturate(.82) contrast(1.08)}.sr-grid{position:absolute;inset:0;pointer-events:none;opacity:.32;background:linear-gradient(90deg,rgba(154,224,196,.08) 1px,transparent 1px),linear-gradient(rgba(154,224,196,.06) 1px,transparent 1px);background-size:25% 100%,100% 25%}.sr-found,.sr-hint{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:99px;pointer-events:none}.sr-found{border:2px solid var(--mint);background:rgba(154,224,196,.16);animation:sr-pop .28s ease both}.sr-hint{border:1px dashed var(--gold);background:rgba(228,184,111,.13);animation:sr-pulse 1.2s ease-in-out infinite}.sr-caption{display:flex;justify-content:space-between;gap:8px;padding:10px 12px 11px;color:var(--muted);font-size:9px}.sr-caption span:last-child{font:9px ui-monospace,monospace;color:var(--quiet)}.sr-tools{display:grid;grid-template-columns:1fr repeat(3,44px);gap:6px;align-items:center;margin-top:9px}.sr-tools span{color:var(--quiet);font:9px ui-monospace,monospace}.sr-tools button{height:44px;border:1px solid var(--line);border-radius:11px;background:rgba(204,231,218,.045);color:var(--paper);cursor:pointer;font:11px ui-monospace,monospace}
  .sr-callout{margin-top:13px;padding:13px 14px;border-left:2px solid var(--mint);border-radius:3px 13px 13px 3px;background:rgba(154,224,196,.07)}.sr-callout strong{display:block;color:var(--mint);font-size:11px}.sr-callout p{margin:5px 0 0;color:#ced8d1;font-size:10px;line-height:1.6}.sr-notice{min-height:31px;margin:9px 0 0;padding:8px 10px;border:1px solid rgba(228,184,111,.24);border-radius:9px;background:rgba(228,184,111,.06);color:var(--gold);font-size:10px;line-height:1.45}.sr-notice:empty{display:none}.sr-bottom{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}.sr-bottom button,.sr-primary{min-height:48px;padding:0 14px;border:1px solid rgba(228,184,111,.35);border-radius:12px;background:rgba(228,184,111,.08);color:var(--gold);cursor:pointer;font-size:10px;font-weight:850}.sr-bottom button:disabled{opacity:.4;cursor:default}.sr-dots{color:var(--quiet);font:10px ui-monospace,monospace;letter-spacing:.12em}.sr-dots b{color:var(--paper)}
  .sr-contract{display:grid;gap:7px;padding:13px;border-left:2px solid var(--blue);border-radius:3px 13px 13px 3px;background:rgba(153,204,227,.08)}.sr-contract small{color:var(--blue);font:9px ui-monospace,monospace;font-weight:850;letter-spacing:.13em}.sr-contract span{color:#d7dfdc;font-size:10px;line-height:1.55}.sr-contract ul{display:grid;gap:4px;margin:0;padding:0;list-style:none}.sr-contract li{color:var(--muted);font-size:10px}.sr-contract li:before{content:"—";margin-right:7px;color:var(--blue)}.sr-candidates{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:12px}.sr-candidate{position:relative;overflow:hidden;padding:0 0 8px;border:1px solid var(--line);border-radius:13px;background:var(--panel);color:var(--paper);cursor:pointer}.sr-candidate:active{transform:scale(.98)}.sr-candidate.is-rejected{border-color:rgba(237,146,122,.42);opacity:.48}.sr-candidate img{display:block;width:100%;aspect-ratio:.74;object-fit:cover;object-position:center 45%;filter:saturate(.76) contrast(1.06)}.sr-candidate b{position:absolute;top:7px;left:7px;display:grid;width:24px;height:24px;place-items:center;border-radius:7px;background:rgba(9,16,21,.78);font:10px ui-monospace,monospace}.sr-candidate small{display:block;padding:7px 7px 0;color:var(--muted);font-size:9px}.sr-sequence{display:grid;gap:11px;margin-top:12px}.sr-guide{padding:12px;border:1px solid rgba(228,184,111,.22);border-radius:12px;background:rgba(228,184,111,.07);color:#d7d6cc;font-size:10px;line-height:1.5}.sr-guide b{display:block;margin-bottom:3px;color:var(--gold);font:9px ui-monospace,monospace;letter-spacing:.1em}.sr-slots{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.sr-slot{position:relative;display:grid;min-height:78px;place-items:center;overflow:hidden;padding:0;border:1px dashed var(--line);border-radius:10px;background:rgba(204,231,218,.03);color:var(--quiet);cursor:pointer}.sr-slot.is-filled{border-style:solid;border-color:rgba(154,224,196,.55)}.sr-slot>b{position:absolute;top:4px;left:4px;z-index:1;font:9px ui-monospace,monospace}.sr-tile{display:block;width:100%;height:100%;background-image:url("/__mockup/images/sh005-action-v03.png");background-size:200% 200%;background-repeat:no-repeat}.sr-slot em{position:absolute;right:4px;bottom:4px;padding:3px 4px;border-radius:4px;background:rgba(9,16,21,.8);color:var(--mint);font-size:7px;font-style:normal}.sr-bank{display:grid;grid-template-columns:repeat(2,1fr);gap:7px;padding:8px;border:1px solid var(--line);border-radius:13px;background:var(--panel)}.sr-bank button{overflow:hidden;padding:0;border:1px solid var(--line);border-radius:10px;background:#0d171a;color:var(--paper);text-align:left;cursor:pointer}.sr-bank button.is-used{opacity:.28}.sr-bank button .sr-tile{aspect-ratio:1}.sr-bank strong{display:block;padding:6px 7px 0;color:var(--coral);font:8px ui-monospace,monospace}.sr-bank small{display:block;padding:5px 7px 8px;color:var(--muted);font-size:9px}.sr-verify{min-height:49px;border:0;border-radius:12px;background:var(--mint);color:#102622;cursor:pointer;font-size:11px;font-weight:950}.sr-verify:disabled{background:rgba(204,231,218,.1);color:var(--quiet);cursor:default}
  .sr-dock{display:flex;justify-content:space-between;gap:8px;margin-top:16px}.sr-dock button{flex:1;min-height:50px;padding:0 10px;border:1px solid var(--line);border-radius:13px;background:rgba(204,231,218,.04);color:var(--muted);cursor:pointer;font-size:10px}.sr-dock button.is-current{border-color:rgba(154,224,196,.6);background:rgba(154,224,196,.1);color:var(--paper)}.sr-dock button.is-done{color:var(--mint)}
  .sr-modal-backdrop{position:fixed;z-index:20;inset:0;display:grid;align-items:end;justify-items:center;padding:14px;background:rgba(3,7,9,.8);backdrop-filter:blur(12px)}.sr-modal{width:min(100%,510px);max-height:calc(100dvh - 28px);overflow:auto;padding:20px;border:1px solid rgba(204,231,218,.28);border-radius:23px 23px 17px 17px;background:#111b1e;box-shadow:0 30px 100px rgba(0,0,0,.55);animation:sr-sheet .3s ease both}.sr-modal-head{display:flex;align-items:start;justify-content:space-between;gap:12px}.sr-modal-head small{color:var(--coral);font:9px ui-monospace,monospace;font-weight:900;letter-spacing:.13em}.sr-modal h2{margin:8px 0 0;font-size:28px;line-height:1.04;letter-spacing:-.07em}.sr-close{min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:11px;background:rgba(204,231,218,.04);color:var(--muted);cursor:pointer;font-size:10px}.sr-score{display:flex;align-items:center;gap:12px;margin:18px 0;padding:13px;border:1px solid rgba(154,224,196,.27);border-radius:14px;background:rgba(154,224,196,.08)}.sr-score b{color:var(--mint);font:37px ui-monospace,monospace;line-height:1}.sr-score span{color:var(--muted);font-size:10px;line-height:1.55}.sr-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:16px}.sr-metrics div{padding:11px 9px;border:1px solid var(--line);border-radius:10px;background:rgba(204,231,218,.035)}.sr-metrics b{display:block;font:15px ui-monospace,monospace}.sr-metrics span{display:block;margin-top:4px;color:var(--quiet);font-size:8px}.sr-modal p{color:var(--muted);font-size:11px;line-height:1.65}.sr-video{overflow:hidden;margin:15px 0;border-radius:14px;background:#050809}.sr-video video{display:block;width:100%;max-height:52dvh}.sr-video-error{display:grid;gap:8px;padding:36px 15px;color:var(--muted);text-align:center}.sr-video-error strong{color:var(--gold);font-size:12px}.sr-video-error small{font-size:9px}.sr-primary{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:53px;border-color:rgba(154,224,196,.45);background:var(--mint);color:#102622;font-size:12px}.sr-primary span:last-child{font:16px ui-monospace,monospace}.sr-modal-actions{display:grid;gap:8px;margin-top:14px}.sr-modal-actions button{min-height:48px}.sr-secondary{min-height:48px;border:1px solid var(--line);border-radius:12px;background:rgba(204,231,218,.04);color:var(--paper);cursor:pointer;font-size:10px;font-weight:850}.sr-secondary:disabled{opacity:.4;cursor:default}.sr-switches{display:flex;gap:7px;margin-top:12px}.sr-switches button{flex:1;min-height:43px;border:1px solid var(--line);border-radius:10px;background:rgba(204,231,218,.035);color:var(--muted);cursor:pointer;font-size:10px}.sr-switches button.is-on{border-color:rgba(154,224,196,.4);color:var(--mint)}.sr-recap-list{display:grid;gap:8px;margin:17px 0}.sr-recap-list div{display:flex;align-items:center;justify-content:space-between;padding:12px;border:1px solid var(--line);border-radius:11px;background:rgba(204,231,218,.035)}.sr-recap-list b{font:11px ui-monospace,monospace}.sr-recap-list span{color:var(--muted);font-size:10px}.sr-footer{margin-top:35px;color:var(--quiet);font:8px ui-monospace,monospace;line-height:1.7;text-align:center}@keyframes sr-in{from{transform:translateX(18px);opacity:0}to{transform:translateX(0);opacity:1}}@keyframes sr-pop{from{transform:scale(.7);opacity:0}to{transform:scale(1);opacity:1}}@keyframes sr-pulse{0%,100%{transform:scale(.88);opacity:.5}50%{transform:scale(1.12);opacity:1}}@keyframes sr-sheet{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}@media(prefers-reduced-motion:reduce){.swipe-rhythm *{animation-duration:.01ms!important;transition-duration:.01ms!important}}@media(min-width:540px){.sr-wrap{padding-right:22px;padding-left:22px}}
`;

export function SwipeRhythm() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [shotIndex, setShotIndex] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const [card, setCard] = useState(0);
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(TOTAL_SECONDS);
  const [found, setFound] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [shotMistakes, setShotMistakes] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintTarget, setHintTarget] = useState<DifferenceDefinition | null>(null);
  const [notice, setNotice] = useState("");
  const [completed, setCompleted] = useState<number[]>([]);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [rewardWatched, setRewardWatched] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [failReason, setFailReason] = useState<"mistakes" | "timeout">("mistakes");
  const [muted, setMuted] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [sequence, setSequence] = useState<number[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const deckPointer = useRef({ x: 0, moved: false });
  const scenePointer = useRef({ x: 0, y: 0, moved: false });

  const shot = SHOTS[shotIndex];
  const round = shot.rounds[roundIndex];
  const differenceRound = round.mode === "controlled_difference" && round.differenceSet ? DIFFERENCE_ROUNDS[round.differenceSet] : null;
  const differences = differenceRound?.differences ?? [];
  const image = differenceRound?.image ?? shot.hero;
  const language = locale === "zh-CN"
    ? { episode: "第 01 集 · 断层回声", cached: "已缓存 · 可离线继续", story: "林见星还不知道", next: "左滑，进入现场", reveal: "你已经看见关键事实", puzzle: "轮到你保住这一幕", continue: "继续", start: "开始观察", hint: "给我一点提示", used: "提示已使用", recap: "回顾", scene: "现场画面" }
    : { episode: "EP 01 · FRACTURE ECHO", cached: "CACHED · PLAYABLE OFFLINE", story: "LIN JIANXING DOES NOT KNOW YET", next: "SWIPE LEFT TO ENTER", reveal: "YOU CAUGHT THE KEY FACT", puzzle: "NOW HOLD THE FRAME", continue: "CONTINUE", start: "START OBSERVING", hint: "SHOW A HINT", used: "HINT USED", recap: "RECAP", scene: "SCENE FRAME" };

  useEffect(() => {
    if (!started || round.mode !== "controlled_difference" || settlementOpen || rewardOpen || failOpen) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [started, round.mode, settlementOpen, rewardOpen, failOpen]);

  useEffect(() => {
    if (remaining !== 0 || !started || settlementOpen || rewardOpen || failOpen) return;
    setFailReason("timeout");
    setFailOpen(true);
    setNotice("30 秒倒计时已结束，本回合判定失败。");
  }, [remaining, started, settlementOpen, rewardOpen, failOpen]);

  useEffect(() => {
    setRemaining(TOTAL_SECONDS);
    setFound([]);
    setMistakes(0);
    setHintUsed(false);
    setHintTarget(null);
    setSequence([]);
    setExcluded([]);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setStarted(false);
    setCard(0);
  }, [roundIndex, shotIndex]);

  const goCard = (next: number) => setCard(Math.max(0, Math.min(2, next)));
  const startObservation = () => { setStarted(true); setNotice(""); goCard(2); };
  const selectShot = (index: number) => {
    if (index > Math.min(2, completed.length) || index === shotIndex) return;
    setShotIndex(index); setRoundIndex(0); setShotMistakes(0); setNotice(""); setCard(0);
  };
  const finishRound = () => {
    if (roundIndex < shot.rounds.length - 1) {
      setRoundIndex((value) => value + 1);
      setNotice("这一轮已锁定。下一段现场正在显影。");
      setCard(1);
      return;
    }
    setCompleted((items) => Array.from(new Set([...items, shotIndex])));
    setStarted(false);
    setSettlementOpen(true);
  };
  const mistake = (message: string) => {
    setMistakes((value) => {
      const next = value + 1;
      if (next >= MAX_MISTAKES) { setFailReason("mistakes"); setFailOpen(true); }
      return next;
    });
    setShotMistakes((value) => value + 1);
    setNotice(message);
  };
  const inspectAt = (x: number, y: number) => {
    if (!started || settlementOpen || rewardOpen || failOpen || round.mode !== "controlled_difference") return;
    const target = differences.find((item) => Math.hypot(item.x - x, item.y - y) < 9);
    if (!target) { mistake("这里没有登记差异，已扣除一次容错。"); return; }
    if (found.includes(target.id)) { setNotice("这一处已经标记过了。"); return; }
    const next = [...found, target.id];
    setFound(next); setNotice(`已锁定一处异常：${target.label}`);
    if (next.length === differences.length) window.setTimeout(finishRound, 420);
  };
  const onSceneDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    scenePointer.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onSceneMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - scenePointer.current.x;
    const dy = event.clientY - scenePointer.current.y;
    if (Math.hypot(dx, dy) < 5) return;
    scenePointer.current.moved = true;
    setOffset((value) => ({ x: Math.max(-16, Math.min(16, value.x + dx / 3)), y: Math.max(-12, Math.min(12, value.y + dy / 3)) }));
    scenePointer.current.x = event.clientX; scenePointer.current.y = event.clientY;
  };
  const onSceneUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (scenePointer.current.moved || !started) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    inspectAt(((event.clientX - bounds.left) / bounds.width) * 100, ((event.clientY - bounds.top) / bounds.height) * 100);
  };
  const onDeckDown = (event: ReactPointerEvent<HTMLDivElement>) => { deckPointer.current = { x: event.clientX, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); };
  const onDeckUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const delta = event.clientX - deckPointer.current.x;
    if (Math.abs(delta) < 45) return;
    deckPointer.current.moved = true;
    if (delta < 0) goCard(card + 1); else goCard(card - 1);
  };
  const useHint = () => {
    if (hintUsed || !differences.length) return;
    setHintTarget(differences.find((item) => !found.includes(item.id)) ?? differences[0]);
    setHintUsed(true); setNotice("提示只会标记观察方向，不会替你完成选择。");
  };
  const chooseDirector = (id: string) => {
    if (!started || excluded.includes(id)) return;
    const candidate = DIRECTOR_CANDIDATES.find((item) => item.id === id);
    if (!candidate) return;
    if (candidate.correct) { setNotice("连续性条件全部匹配。"); window.setTimeout(finishRound, 360); return; }
    setExcluded((items) => [...items, id]); mistake("该画面仍有链条或动作方向不符。");
  };
  const chooseTile = (id: number) => { if (!started || sequence.includes(id) || sequence.length >= SEQUENCE_TILES.length) return; setSequence((items) => [...items, id]); };
  const verifySequence = () => {
    const result = evaluateSequence(sequence);
    if (result.correct) { setNotice("顺序正确：绿灯 → 广播 → 分区转红 → 全域红灯"); window.setTimeout(finishRound, 360); return; }
    mistake(result.retained.length ? "前段顺序正确，后续画面需要重新排列。" : "顺序还没有对上，再观察灯光和广播的先后。");
    setSequence(normalizeSequence(result.retained));
  };
  const resetEpisode = () => {
    setShotIndex(0); setRoundIndex(0); setCard(0); setStarted(false); setRemaining(TOTAL_SECONDS); setFound([]); setMistakes(0); setShotMistakes(0); setHintUsed(false); setHintTarget(null); setCompleted([]); setSettlementOpen(false); setRewardOpen(false); setRewardWatched(false); setRecapOpen(false); setFailOpen(false); setNotice("");
  };
  const openReward = () => { setSettlementOpen(false); setRewardOpen(true); setVideoError(false); };
  const continueAfterReward = () => {
    setRewardOpen(false); setRewardWatched(false);
    if (shotIndex < SHOTS.length - 1) { setShotIndex((value) => value + 1); setRoundIndex(0); setShotMistakes(0); } else setRecapOpen(true);
  };
  const rating = shotMistakes === 0 ? "S" : shotMistakes < 3 ? "A" : "B";

  const renderPuzzle = () => {
    if (round.mode === "director_choice") return (
      <div>
        <div className="sr-contract"><small>CONTINUITY CONTRACT</small><span>下一镜必须延续以下事实。不要猜哪张更好看，只判断哪张没有破坏现场。</span><ul>{CONTINUITY_CONTRACT.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div className="sr-candidates">{DIRECTOR_CANDIDATES.map((candidate) => <button key={candidate.id} type="button" className={`sr-candidate ${excluded.includes(candidate.id) ? "is-rejected" : ""}`} onClick={() => chooseDirector(candidate.id)} disabled={excluded.includes(candidate.id)}><img src={candidate.image} alt={`连续性候选 ${candidate.id}`} /><b>{candidate.id}</b><small>候选 {candidate.id}</small></button>)}</div>
      </div>
    );
    if (round.mode === "sequence_order") return (
      <div className="sr-sequence">
        <div className="sr-guide"><b>RESTORE THE MOMENT</b>先放入最早发生的画面。按绿灯、广播、红灯扩散的时间线恢复四格。</div>
        <div className="sr-slots">{[0, 1, 2, 3].map((slot) => { const id = sequence[slot]; const tile = typeof id === "number" ? SEQUENCE_TILES.find((item) => item.id === id) : null; return <button key={slot} type="button" className={`sr-slot ${tile ? "is-filled" : ""}`} onClick={() => setSequence((items) => items.filter((_, index) => index !== slot))}><b>{slot + 1}</b>{tile ? <><span className="sr-tile" style={{ backgroundPosition: tile.position }} /><em>{tile.phase}</em></> : <i>待选择</i>}</button>; })}</div>
        <div className="sr-bank">{SHUFFLED_SEQUENCE_IDS.map((id) => { const tile = SEQUENCE_TILES.find((item) => item.id === id); if (!tile) return null; return <button key={id} type="button" className={sequence.includes(id) ? "is-used" : ""} onClick={() => chooseTile(id)} disabled={sequence.includes(id)}><span className="sr-tile" style={{ backgroundPosition: tile.position }} /><strong>{tile.time}</strong><small>{tile.label}</small></button>; })}</div>
        <button type="button" className="sr-verify" onClick={verifySequence} disabled={sequence.length !== SEQUENCE_TILES.length}>确认顺序</button>
      </div>
    );
    return (
      <>
        <div className="sr-stage"><div className="sr-image" onPointerDown={onSceneDown} onPointerMove={onSceneMove} onPointerUp={onSceneUp} role="application" aria-label={language.scene}><div className="sr-image-content" style={{ transform: `translate(${offset.x}px,${offset.y}px) scale(${zoom})` }}><img src={image} alt={differenceRound?.imageAlt ?? shot.heroAlt} draggable={false} />{found.map((id) => { const item = differences.find((difference) => difference.id === id); return item ? <span key={id} className="sr-found" style={{ left: `${item.x}%`, top: `${item.y}%` }} /> : null; })}{hintTarget && !found.includes(hintTarget.id) ? <span className="sr-hint" style={{ left: `${hintTarget.x}%`, top: `${hintTarget.y}%` }} /> : null}</div><span className="sr-grid" /></div><div className="sr-caption"><span>拖动查看 · 点击锁定差异</span><span>{found.length} / {differences.length} LOCKED</span></div></div>
        <div className="sr-tools"><span>FRAME {shot.shot} · {roundIndex + 1}.0</span><button type="button" onClick={() => setZoom((value) => Math.max(1, Number((value - .2).toFixed(2))))}>−</button><button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>1×</button><button type="button" onClick={() => setZoom((value) => Math.min(2.35, Number((value + .2).toFixed(2))))}>＋</button></div>
      </>
    );
  };

  return (
    <div className="swipe-rhythm">
      <style>{CSS}</style>
      <div className="sr-wrap">
        <header className="sr-head"><div className="sr-brand"><span className="sr-glyph">M</span><div><small>MANCHA / SWIPE CUT</small><strong>{language.episode}</strong></div></div><div className="sr-actions"><button type="button" onClick={() => setLocale((value) => value === "zh-CN" ? "en-US" : "zh-CN")}>{locale === "zh-CN" ? "EN" : "中"}</button><button type="button" onClick={() => setRecapOpen(true)}>{language.recap}</button></div></header>
        <div className="sr-offline"><i />{language.cached}</div>
        <div className="sr-progress" aria-label="镜头进度">{SHOTS.map((item, index) => <span key={item.shot} className={completed.includes(index) ? "is-done" : index === shotIndex ? "is-on" : ""} />)}</div>
        <div className="sr-rail"><span>{shot.shot} / {shotIndex + 1} OF 3</span><b>{card === 0 ? "HOOK" : card === 1 ? "REVEAL" : "PLAY"}</b></div>

        <div className="sr-deck" onPointerDown={onDeckDown} onPointerUp={onDeckUp}>
          {card === 0 ? <section className="sr-card hero"><img className="sr-hero-img" src={shot.hero} alt={shot.heroAlt} /><div className="sr-hero-top"><span>{shot.eyebrow}</span><span>FIRST LOOK</span></div><div className="sr-hero-copy"><small>{language.story}</small><h1>{shot.title}</h1><p>{shot.hookCopy}</p><div className="sr-swipe-hint"><b>←</b>{language.next}</div></div></section> : null}
          {card === 1 ? <section className="sr-card sr-reveal"><span className="sr-kicker">FIELD NOTE / 0{roundIndex + 1}</span><h2>{language.reveal}</h2><p className="sr-reveal-copy">{shot.brief}</p><div className="sr-reveal-frame"><img src={shot.hero} alt="" /><div className="sr-facts"><div><b>01</b><span>同一底图</span></div><div><b>02</b><span>异常受控</span></div><div><b>03</b><span>时间有限</span></div></div></div><div className="sr-bottom"><span className="sr-dots">● ○ ○</span><button type="button" onClick={startObservation}>{language.start}<span> →</span></button></div></section> : null}
          {card === 2 ? <section className="sr-card sr-puzzle"><div className="sr-puzzle-head"><div><small>{shot.type} / {String(roundIndex + 1).padStart(2, "0")}</small><h2>{language.puzzle}</h2></div>{round.mode === "controlled_difference" ? <span className={`sr-time ${remaining <= 8 ? "low" : ""}`}>00:{String(remaining).padStart(2, "0")}</span> : <span className="sr-time">TASK 0{roundIndex + 1}</span>}</div>{renderPuzzle()}<div className="sr-callout"><strong>{shot.title}</strong><p>{differenceRound?.instruction ?? (round.mode === "director_choice" ? "合同要求：螺丝已摆脱链条，正面对林见星，主眼亮起蓝光。" : "观察绿灯、广播和红灯扩散状态，按剧情真正发生的先后顺序恢复警报过程。")}</p></div><p className="sr-notice" role="status">{notice}</p><div className="sr-bottom">{round.mode === "controlled_difference" ? <button type="button" onClick={useHint} disabled={!started || hintUsed}>{hintUsed ? language.used : language.hint}</button> : <button type="button" onClick={startObservation} disabled={started}>{started ? "观察进行中" : "开始本轮"}</button>}<span className="sr-dots"><b>{"● ".repeat(Math.max(0, MAX_MISTAKES - mistakes))}</b>{"○ ".repeat(Math.min(MAX_MISTAKES, mistakes))}</span></div></section> : null}
        </div>
        <nav className="sr-dock" aria-label="镜头选择">{SHOTS.map((item, index) => <button key={item.shot} type="button" className={`${index === shotIndex ? "is-current" : ""} ${completed.includes(index) ? "is-done" : ""}`} onClick={() => selectShot(index)} disabled={index > Math.min(2, completed.length)}>{item.shot}<br /><small>{item.type}</small></button>)}</nav>
        <footer className="sr-footer">{shot.shot} · {round.mode} · SWIPE STORY SESSION<br />先记住，再触碰。</footer>
      </div>

      {settlementOpen ? <div className="sr-modal-backdrop"><section className="sr-modal" role="dialog" aria-modal="true"><div className="sr-modal-head"><div><small>SHOT COMPLETE / {shot.shot}</small><h2>她暂时还活着。</h2></div><button type="button" className="sr-close" onClick={() => setSettlementOpen(false)}>关闭</button></div><div className="sr-score"><b>{rating}</b><span>现场连续性保持<br />{rating === "S" ? "没有误触。你看见了真正重要的细节。" : "有过偏差，但现场仍然可以继续。"}</span></div><div className="sr-metrics"><div><b>{shotMistakes}</b><span>本镜错误</span></div><div><b>3 / 3</b><span>回合完成</span></div><div><b>{completed.length} / 3</b><span>镜头进度</span></div></div><p>{shot.rewardCopy} 看完解锁短片，继续确认下一处现场。</p><button type="button" className="sr-primary" onClick={openReward}><span>解锁奖励短片</span><span>→</span></button></section></div> : null}
      {rewardOpen ? <div className="sr-modal-backdrop"><section className="sr-modal" role="dialog" aria-modal="true"><div className="sr-modal-head"><div><small>REWARD CUT / {shot.shot}</small><h2>{shot.rewardTitle}</h2></div><button type="button" className="sr-close" onClick={() => setRewardOpen(false)}>关闭</button></div><div className="sr-video">{videoError ? <div className="sr-video-error"><strong>奖励短片暂时无法载入</strong><small>可以重试播放，或使用本地演示完成本集流程。</small><button type="button" className="sr-secondary" onClick={() => setVideoError(false)}>重试</button></div> : <video key={shot.reward} controls playsInline muted={muted} onEnded={() => setRewardWatched(true)} onError={() => setVideoError(true)}><source src={shot.reward} type="video/mp4" /><track kind="captions" label="中文" srcLang="zh" src="/__mockup/images/reward-sh001.vtt" default={captionsOn} /></video>}</div><p>{shot.rewardCopy}</p><div className="sr-switches"><button type="button" className={muted ? "is-on" : ""} onClick={() => setMuted((value) => !value)}>声音 {muted ? "关" : "开"}</button><button type="button" className={captionsOn ? "is-on" : ""} onClick={() => setCaptionsOn((value) => !value)}>字幕 {captionsOn ? "开" : "关"}</button></div><div className="sr-modal-actions"><button type="button" className="sr-primary" onClick={() => setRewardWatched(true)}><span>{rewardWatched ? "短片已完成" : "模拟完成播放"}</span><span>{rewardWatched ? "✓" : "→"}</span></button><button type="button" className="sr-secondary" onClick={continueAfterReward} disabled={!rewardWatched}>{shotIndex === SHOTS.length - 1 ? "查看本集回顾" : "继续下一个镜头"}</button></div></section></div> : null}
      {recapOpen ? <div className="sr-modal-backdrop"><section className="sr-modal" role="dialog" aria-modal="true"><div className="sr-modal-head"><div><small>EPISODE RECAP</small><h2>你记住了哪些现场？</h2></div><button type="button" className="sr-close" onClick={() => setRecapOpen(false)}>关闭</button></div><div className="sr-recap-list">{SHOTS.map((item, index) => <div key={item.shot}><b>{item.shot}</b><span>{completed.includes(index) ? "连续性已确认" : index === shotIndex ? "正在观察" : "尚未解锁"}</span></div>)}</div><p>你的选择只保存在这台设备。下一次回来，林见星会从你停下的镜头继续。</p><div className="sr-modal-actions"><button type="button" className="sr-secondary" onClick={resetEpisode}>重置本集</button><button type="button" className="sr-primary" onClick={() => setRecapOpen(false)}><span>返回现场</span><span>→</span></button></div></section></div> : null}
      {failOpen ? <div className="sr-modal-backdrop"><section className="sr-modal" role="dialog" aria-modal="true"><div className="sr-modal-head"><div><small>CONTINUITY LOST</small><h2>{failReason === "timeout" ? "倒计时先结束了。" : "现场被误触打断。"}</h2></div><button type="button" className="sr-close" onClick={() => setFailOpen(false)}>关闭</button></div><p>{failReason === "timeout" ? "这一次没有足够时间确认差异。回到本轮，重新观察同一处现场。" : "容错已经用完，但镜头还没有丢失。你可以不改变进度，重新进入本轮。"}</p><div className="sr-modal-actions"><button type="button" className="sr-primary" onClick={() => { setFailOpen(false); setStarted(false); setRemaining(TOTAL_SECONDS); setFound([]); setMistakes(0); setHintTarget(null); setNotice("本轮已重置，差异仍然藏在原处。"); }}><span>重新观察本轮</span><span>→</span></button><button type="button" className="sr-secondary" onClick={() => setFailOpen(false)}>稍后继续</button></div></section></div> : null}
    </div>
  );
}

export default SwipeRhythm;