# 废片素材导入目录

把每个场次的**一张原始图片**和若干奖励视频放在一个子目录内：

```text
outtakes/
  SH006/
    original.png
    reward-01.mp4
    reward-01.vtt
    reward-02.mp4
```

也支持把目录命名为 `废片/SH006/`，或放在 `content/outtakes/SH006/`、`content/废片/SH006/`。

规则：

- 原始图片优先使用文件名包含 `original`、`source`、`reference` 或 `a` 的图片；否则使用目录内第一张图片。
- 每个视频会生成一局内部候选找茬，并自动绑定为该局的奖励视频。
- 系统会从原图自动派生 B 图和三个候选热点。
- 自动生成内容只进入 `/internal-candidates`，审核通过前不会进入公开主线。
- 运行 `pnpm --filter @workspace/mancha-tactile run content:outtakes` 可单独生成草稿和审核报告。