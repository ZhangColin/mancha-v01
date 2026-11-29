export type ShareCardStats = {
  shots: number;
  rounds: number;
  mistakes: number;
  hints: number;
  elapsedSeconds: number;
};

export function buildShareCardCopy(stats: ShareCardStats) {
  const minutes = Math.floor(stats.elapsedSeconds / 60);
  const seconds = String(stats.elapsedSeconds % 60).padStart(2, "0");
  return {
    kicker: "漫剧质检报告",
    title: "《最后一枚螺丝》",
    progress: `${stats.shots} 镜 / ${stats.rounds} 回合`,
    metrics: [
      `完成用时 ${minutes}:${seconds}`,
      `误触 ${stats.mistakes} 次`,
      `提示 ${stats.hints} 次`,
    ],
    challenge: "我完成了这段故事的质检，你能更快吗？",
    disclosure: "内部玩法测试成绩 · 卡片不含关卡答案",
    filename: "漫茬-最后一枚螺丝-质检成绩.png",
  };
}
