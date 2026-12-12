# 最后一根薯条 🍟

「我不饿」「你吃吧」「我就尝尝」「我在减肥」同时冲向最后一根薯条。你觉得谁会吃到？

**[在线开抢](https://wind127.github.io/last-fry/)** · [看 20 秒演示](https://wind127.github.io/last-fry/demo.mp4) · [重看最后 0.1 秒翻盘](https://wind127.github.io/last-fry/replay.html) · [下载单文件游戏](https://github.com/wind127/last-fry/raw/refs/heads/main/index.html) · [看样例战报](./report.png)

[![四只海鸥在沙滩上围住最后一根薯条](./preview.png)](https://wind127.github.io/last-fry/)

## 玩一局

点上面的预览图即可开玩，手机和电脑都支持。想离线玩，下载 `index.html` 后用浏览器打开。

1. 点海鸥头顶的名字，换成朋友的外号，最多 6 个字。
2. 点「开抢！」，四只海鸥会自动追逐薯条。你可以围观，也可以点底部名字或按数字键 1 到 4 帮它冲刺。
3. 全场共享 3 次冲刺，每次间隔 1.5 秒。15 秒结束时，谁叼着薯条谁赢。一直领先也可能在最后 0.1 秒被抢走。

## 把比赛发给朋友

- **回放链接**最适合发到群里。在线玩完一局，点「复制回放链接」，朋友打开就能看。链接包含昵称和冲刺操作，不要填私人信息。
- **战报图**会列出赢家、每只海鸥持有薯条的时间和抢断次数。
- **回放网页**包含昵称、随机种子和冲刺记录。朋友用浏览器打开后，可以看同一场比赛，也可以重新组局。这里有一份[示例回放](https://github.com/wind127/last-fry/raw/refs/heads/main/replay.html)。
- **短视频**需要浏览器支持录制。点「存视频」，保持页面在前台约 20 秒，再点「下载视频」。格式取决于浏览器，可能是 MP4 或 WebM。

这是同屏游戏，四只海鸥由程序控制。昵称和比赛数据在本机处理，分享前记得检查昵称。

## 修改游戏

打开 `index.html` 就能看到完整的 HTML、CSS 和 JavaScript，不需要构建工具。画面用 Canvas 2D 绘制，比赛按每秒 60 步模拟。修改 `makeSim` 可以调整追逐和冲刺规则，修改 `drawGull` 可以给海鸥换装。

## 运行评测

[查看评测结果与复现步骤](./eval/README.md) · [评测计划](./eval/PLAN.md)

开发时使用 Node.js 20 或更高版本。直接玩游戏无需安装这些工具。

```sh
npm ci
npx playwright install chromium
npm run test:quick
npm test
```

改动 `index.html` 后，运行 `npm run sync:replay` 更新样例，再运行测试。快速检查覆盖比赛、操作、屏幕布局和动态昵称遮挡。完整评测还会实际录制并解码一段 20 秒的短视频。
