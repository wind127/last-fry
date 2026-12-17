# 最后一根薯条 🍟

**「你吃吧」在最后 0.1 秒叼走了薯条。要是你还留着一次冲刺呢？**

[English](README.md) · **[直接开抢](https://wind127.github.io/last-fry/)** · [看 20 秒实机视频](https://wind127.github.io/last-fry/demo.mp4) · [改写压哨翻盘](https://wind127.github.io/last-fry/replay.html) · [开好友房](https://wind127.github.io/last-fry/#rooms) · [一键部署](#一键部署)

聚餐等菜，给四只海鸥换上朋友的外号，一部手机就能开抢。它们自己追着薯条跑，想帮谁就点谁的名字。**全桌共用三次机会，15 秒后见分晓。**

<p align="center">
  <a href="https://wind127.github.io/last-fry/"><img width="65%" src="preview.png" alt="四只海鸥盯着最后一根薯条，点击开抢"></a>
  <a href="https://wind127.github.io/last-fry/replay.html"><img width="31%" src="report.png" alt="你吃吧在最后 0.1 秒反超的战报，点击重看这一局"></a>
</p>

| 今晚和谁玩 | 怎么赢 |
| --- | --- |
| [一桌人，2–12 只海鸥](#212-人聚会) | 把朋友的外号填进去。大家共用三次冲刺，时间到时叼着薯条的那只赢。 |
| [各玩各的手机](#好友房) | 发房间码，大家从同一开局挑战。拿得久有分，终场还叼着再奖 120 分。 |
| [自己刷纪录](https://wind127.github.io/last-fry/#daily) | 控制红帽「我不饿」，试试超过示例的 332 分。每天北京时间零点换题。 |

## 一键部署

**一键部署 Prompt** · 复制给本机 AI 助手

```text
按 https://github.com/wind127/last-fry 的 README.zh-CN.md「一键部署」安装完整离线包，保留进度，给我固定游戏入口和好友联机入口。
```

1. [下载 4.0.1 离线包](https://wind127.github.io/last-fry/docs/last-fry-4.0.1.zip)，核对 [SHA-256](docs/last-fry-4.0.1.sha256)，解压到个人主目录的 `Apps/last-fry/`。保留游戏、示例回放、挑战卡、玩法说明与校验清单。[更新说明](docs/RELEASE.md)
2. 双击 `index.html` 玩聚会局或同屏接力。以后用同一浏览器的普通窗口打开同一路径，保留收藏和擂台纪录。已有安装先备份，别移动原入口。部署时用独立浏览器配置检查主游戏、收藏重开和 `replay.html`，交付游戏文件的完整路径。
3. **跨设备联机**　联网打开[好友房](https://wind127.github.io/last-fry/#rooms)，创建房间后保持房主页面在线。联机依赖 PeerJS 和 WebRTC，受限网络可能连不上。在线与离线进度各自保存。自建时只需在获授权的 HTTPS 静态站点上同目录放置两个 HTML。

<p align="center">
  <a href="https://wind127.github.io/last-fry/#rooms"><img width="31%" src="docs/relay.png" alt="三人同屏接力的最高分榜"></a>
  <a href="docs/duel-card.png"><img width="31%" src="docs/persona.png" alt="护薯镖师人格卡，点击查看原图"></a>
  <a href="https://wind127.github.io/last-fry/#album"><img width="31%" src="docs/album.png" alt="七种海鸥装扮和解锁进度"></a>
</p>

## 好友房

1. 房主点「好友房」，填昵称，选 5、15、30 或 60 分钟，点「创建联机房间」。复制邀请链接或亮出二维码。也可以告诉朋友 12 位房间码。
2. 朋友打开链接、扫码，或在「加入朋友」里填码。取个不重名的昵称，再点「加入联机房间」。最多 12 个席位，进入后保留到本场结束。
3. 每人独立挑战同一开局，控制「我不饿」冲刺。持有一秒得 60 分，终场还叼着加 120 分。截止前可反复玩，房主收到操作后重算成绩，榜单实时更新。只取个人最高分，同分按入场顺序排。点「回放」看朋友是怎么抢到的。

**房主需要保持页面在线**。收起房间可以继续玩其他模式，刷新或关闭房主页面会结束房间。选手断线后，可在原页面点「重新连接」。倒计时以房主为准，预留交分时间，最后 16 秒内不能再开新局。房间仅供朋友娱乐，房主可以修改自己的页面，复算无法保证对抗作弊。

联机使用 [PeerJS](https://peerjs.com/client/getting-started) 和 WebRTC，点击联机按钮才开始连接。连接可能向信令服务和其他参与者透露网络地址。房内成员能看到昵称、成绩和最佳局操作，请只和信任的朋友玩。受限网络可能连不上。坐在一起时，选「同屏接力」，在一台设备添加选手，点「上场」轮流挑战，断网也能玩。

## 你是哪种海鸥？

**[查看收藏册](https://wind127.github.io/last-fry/#album) · [挑战「护薯镖师」的 405 分](https://wind127.github.io/last-fry/#m=eyJ2Ijo0LCJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSJdLCJzIjoyNjc0MTMxODQyLCJhIjpbWzE4MCwwXSxbNTQwLDBdLFs4NTgsMF1dfQ) · [查看可扫码的原图](docs/duel-card.png)**

把三次冲刺分给三只海鸥，你会成为「端水大师」。一整局没按？那就是「前排看客」。游戏按冲刺时机、分配对象和当时的持有情况生成 14 种趣味人格。点战报上的「人格卡」可查看依据、保存图片或复制邀请。

- **邀人进房**用房内链接或二维码。**分享自己的分数**用赛后挑战或人格卡。后者只还原这局比赛，房间结束以后仍能挑战，不带房间码和房内昵称。聚会局的二维码包含局名、选手昵称、专长和操作，请留意分享范围。扫码请用保存的原图。
- 完成第一局解锁红巾忍者。累计 12 次冲刺、在每日擂台或好友房单局达到 320 分、参加至少六人的聚会等都能解锁新装扮。点首页的收藏册查看六个成就和七款造型。穿戴只改变本机的 1 号海鸥，回放在朋友的设备上使用对方选择的装扮。
- 收藏进度留在当前浏览器，不上传、不跨设备同步。看回放不累计，禁用存储时只记到本页关闭。同屏接力共用一份收藏册。

## 每日擂台

**[今日擂台](https://wind127.github.io/last-fry/#daily) · [挑战 332 分](https://wind127.github.io/last-fry/#m=eyJ2IjozLCJkIjoiMjAyNi0xMi0xMiIsInMiOjI2NzQxMzE4NDIsIm4iOlsi5oiR5LiN6aW_Iiwi5L2g5ZCD5ZCnIiwi5oiR5bCx5bCd5bCdIiwi5oiR5Zyo5YeP6IKlIl0sImEiOltbMjA0LDBdLFs0NDAsMF0sWzg1OCwwXV19) · [和朋友组一局](https://wind127.github.io/last-fry/)**

<p align="center">
  <a href="https://wind127.github.io/last-fry/#daily"><img width="31%" src="docs/daily.png" alt="每日擂台规则"></a>
  <img width="31%" src="docs/duel.png" alt="红帽冲刺与实时分差">
  <img width="31%" src="docs/victory.png" alt="405 分的擂台战报">
</p>

每天北京时间零点换一局。所有人面对相同的开局，能操作的只有红帽「我不饿」。点红色按钮或按空格冲刺，三次机会共用 1.5 秒冷却。

- 持有每秒得 60 分，终场还叼着再加 120 分。500 分可以拿到「薯条之神」。计分用模拟步数，海报上的秒数仅作展示。
- 赛后点「复制挑战链接」，朋友点「挑战分数」就能与同一天的你比赛。中途会显示同一时刻的分差，终场才加奖励。旧链接跨日仍能挑战。
- 点「再刷一次」重试当前擂台，点「挑战此分」把刚刚的分数设为目标。重新打开当天的擂台可看自己最佳一局的回放。只观看别人的回放不会改写你的纪录。
- 支持系统分享的在线浏览器还会显示「分享」。如果本机存储可用，游戏会保留最近写入的 14 个日期的最佳操作，不保存好友名单。禁用存储仍能玩，关闭页面后纪录可能丢失。

<details>
<summary>如何超过示例的 332 分？</summary>

只对上方链接中的那场比赛，试试在倒计时剩 12.0、6.0、0.7 秒时各冲一次。自动测试精确按在第 180、540、858 步，得到 405 分。手动操作稍有偏差也会改变结局。
</details>

## 2–12 人聚会

**[马上开抢](https://wind127.github.io/last-fry/)** · **[挑战 12 人奶茶局](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)** · [重看最后 0.1 秒翻盘](https://wind127.github.io/last-fry/replay.html) · [单文件游戏](index.html)（点 **Download raw file**）

[![十二只不同装扮的海鸥在沙滩上等开抢](./party.png)](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)

1. 点「换玩法」选 2 到 12 位选手，自定义局名和外号。除了经典局、请奶茶、洗碗和买单，3.0 还加入了拿外卖、唱歌、拍照和发红包。约定由大家事先商量，游戏不会收款。
2. 选手各有一套打扮。专长可换成追击、逃跑或冲刺，分别擅长追上对手、叼着薯条跑和延长冲刺。想比比纯运气，就让大家都选全能。
3. 点「开抢！」，海鸥自动追逐。想帮谁就点底部的名字。键盘从左到右依次是 `1` 到 `9`、`0`、`-`、`=`。全场共享 3 次冲刺，每次间隔 1.5 秒。15 秒结束时，谁叼着薯条谁就赢。

聚会模式可以同屏玩。可以当场围观，也可以把赛后挑战发给不在场的朋友。

## 同一局，能不能换个冠军？

打开[四人经典回放](https://wind127.github.io/last-fry/replay.html)，先看看「你吃吧」如何压哨反超。点「同局挑战」，等倒计时到 1.0 秒左右，再点一下「我不饿」。看看这次谁赢。

- **同局挑战**保留开局、选手、专长和上次冠军。三次冲刺重新分配，换了冠军就挑战成功。「再抢一局」会换一个随机种子。
- **慢镜头**以 0.4 倍速看最后一次易手。点「看回放」能看完整比赛。
- **复制挑战链接**可让朋友重看你的比赛，或改写结局。在线版使用网址的片段，离线版可用「存回放网页」发送单文件。链接和文件都含局名、昵称、专长及冲刺记录，分享前请检查。
- **保存战报图**会列出所有选手的持有时间和抢断次数。赢家按实际表现获得「压哨神嘴」「护薯大王」等称号。
- **存视频**需要浏览器支持录制。保持页面在前台约 20 秒，再点「下载视频」。格式为 MP4 或 WebM。

## 修改与评测

下载 `index.html` 即可离线玩。HTML、CSS、JavaScript 和绘图都在这一个文件内。模拟每秒走 60 步。四人全能局沿用 `makeSim`，聚会规则在 `makePartySim`，选手绘制入口为 `drawPlayer`。

**[4.0 社交版评测](./eval/RESULTS-4.md)** · [本轮计划](./eval/PLAN-4.md) · [3.0 每日擂台评测](./eval/RESULTS-3.md) · [2.0 评测与试玩方案](./eval/RESULTS-2.md) · [经典局评测](./eval/README.md)

开发环境使用 Node.js 20 或更高版本。改动网页后，先同步示例回放，再跑测试。

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run sync:replay
npm run test:quick
npm test
```

快速检查覆盖规则、触控、布局、回放兼容、擂台和分享流程。完整评测还会实际录制并解码经典局、十二人局和每日擂台三段视频。专项评测可运行 `npm run test:party`、`npm run test:daily`、`npm run test:rooms`、`npm run test:cards` 或 `npm run test:collection`。

常规评测不依赖公网。另运行 `npm run test:online`，通过公共信令服务为本次测试建立两份独立的浏览器会话，检查邀请、实时榜单、重连与散房。脚本不向其他人发送邀请。

只有更新内嵌库时才需要 `npm run sync:vendor`。它按锁文件打包 PeerJS 和二维码生成器，在 HTML 中保留许可声明，并同步示例回放。线上发布无需运行时构建。
