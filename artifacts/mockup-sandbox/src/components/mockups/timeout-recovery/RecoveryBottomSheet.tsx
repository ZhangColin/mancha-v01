import { RotateCcw, X } from 'lucide-react';
import './_group.css';
import './RecoveryBottomSheet.css';

export function RecoveryBottomSheet() {
  return (
    <main className="frame recovery-canvas" aria-label="优化后的任务失败恢复卡">
      <div className="frame-content recovery-frame-content">
        <div className="scene-status"><span>FIELD SESSION / LIVE SCAN</span><span>SH001 · R01</span></div>
        <section className="recovery-sheet">
          <header className="recovery-head">
            <div>
              <p className="recovery-kicker"><i /> CHECK FAILED</p>
              <h2>时间到。</h2>
            </div>
            <button className="close-button recovery-close" type="button" aria-label="关闭"><X size={17} /></button>
          </header>
          <p className="recovery-copy">这一回合未完成。你的进度已经保留。</p>
          <div className="recovery-progress">
            <span><strong>SH001 · R01</strong><em>当前镜头</em></span>
            <b>0<span>/3</span></b>
          </div>
          <div className="recovery-actions">
            <button className="sheet-button" type="button"><RotateCcw size={14} />重新开始当前回合</button>
            <button className="sheet-button secondary" type="button">返回现场</button>
          </div>
        </section>
      </div>
    </main>
  );
}