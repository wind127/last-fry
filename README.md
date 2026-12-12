# 最后一根薯条 🍟

「我不饿」「你吃吧」「我就尝尝」同时冲向最后一根薯条。这一局，抢到的人请奶茶。

**[马上开抢](https://wind127.github.io/last-fry/)** · **[挑战 12 人奶茶局](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)** · [重看最后 0.1 秒翻盘](https://wind127.github.io/last-fry/replay.html) · [看经典局视频](https://wind127.github.io/last-fry/demo.mp4) · [下载单文件游戏](https://github.com/wind127/last-fry/raw/refs/heads/main/index.html)

[![十二只不同装扮的海鸥在沙滩上等开抢](./party.png)](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)

## 15 秒，三次冲刺

1. 点「换玩法」选 2 到 12 位选手。用朋友的外号改名，最多 6 个字。可选经典局、谁请奶茶、谁洗碗、谁买单，还能给这局起个名字。聚会约定由大家事先商量，游戏不会收款。
2. 选手各有一套打扮。专长可换成追击、逃跑或冲刺，分别擅长追上对手、叼着薯条跑和延长冲刺。想比比纯运气，就让大家都选全能。
3. 点「开抢！」，海鸥自动追逐。想帮谁就点底部的名字。键盘从左到右依次是 `1` 到 `9`、`0`、`-`、`=`。全场共享 3 次冲刺，每次间隔 1.5 秒。15 秒结束时，谁叼着薯条谁就赢。

这是同屏游戏。可以当场围观，也可以把赛后挑战发给不在场的朋友。

## 同一局，能不能换个冠军？

打开[四人经典回放](https://wind127.github.io/last-fry/replay.html)，先看看「你吃吧」如何压哨反超。点「同局挑战」，等倒计时到 1.0 秒左右，再点一下「我不饿」。看看这次谁赢。

- **同局挑战**保留开局、选手、专长和上次冠军。三次冲刺重新分配，换了冠军就挑战成功。「再抢一局」会换一个随机种子。
- **慢镜头**以 0.4 倍速看最后一次易手。点「看回放」能看完整比赛。
- **复制挑战链接**可让朋友重看你的比赛，或改写结局。在线版使用网址的片段，离线版可用「存回放网页」发送单文件。链接和文件都含局名、昵称、专长及冲刺记录，分享前请检查。
- **保存战报图**会列出所有选手的持有时间和抢断次数。[查看经典版战报](./report.png)
- **存视频**需要浏览器支持录制。保持页面在前台约 20 秒，再点「下载视频」。格式为 MP4 或 WebM。

## 修改与评测

下载 `index.html` 即可离线玩。HTML、CSS、JavaScript 和绘图都在这一个文件内。模拟每秒走 60 步。四人全能局沿用 `makeSim`，聚会规则在 `makePartySim`，选手绘制入口为 `drawPlayer`。

**[2.0 评测与试玩方案](./eval/RESULTS-2.md)** · [2.0 计划](./eval/PLAN-2.md) · [经典局评测](./eval/README.md)

开发环境使用 Node.js 20 或更高版本。改动网页后，先同步示例回放，再跑测试。

```sh
npm ci
npx playwright install chromium
npm run sync:replay
npm run test:quick
npm test
```

快速检查覆盖规则、触控、布局、回放兼容和同局挑战。完整评测还会实际录制并解码四人和十二人两段视频。只测聚会版可运行 `npm run test:party`。
