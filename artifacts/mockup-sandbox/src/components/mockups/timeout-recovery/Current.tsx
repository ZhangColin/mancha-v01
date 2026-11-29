import { RotateCcw, X } from 'lucide-react';
import './_group.css';

export function Current() {
  return (
    <main className="frame" aria-label="当前时间到弹窗">
      <div className="frame-content">
        <div className="scene-status"><span>FIELD SESSION / LIVE SCAN</span><span>SH001 · R01</span></div>
        <section className="current-sheet">
          <header className="current-head">
            <div><p className="eyebrow">FIELD SESSION / CHECK FAILED</p><h2>时间到。</h2></div>
            <button className="close-button" type="button" aria-label="关闭"><X size={18} /></button>
          </header>
          <p className="sheet-copy">这一回合没有完成校验。原有进度和事件已经保留，整理视线后可以只重试当前回合。</p>
          <div className="status-badge"><span>当前镜头<br />SH001 · R01</span><strong>0 / 3</strong></div>
          <button className="sheet-button" type="button"><RotateCcw size={14} />重新开始当前回合</button>
          <button className="sheet-button secondary" type="button">查看现场</button>
        </section>
      </div>
    </main>
  );
}