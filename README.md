# The Last Fry 🍟

**The gull named “You Have It” snatched the fry with 0.1 seconds left. What if you'd saved one more dash?**

[简体中文](README.zh-CN.md) · **[Play now](https://wind127.github.io/last-fry/)** · [20-second gameplay video](https://wind127.github.io/last-fry/demo.mp4) · [Change the ending](https://wind127.github.io/last-fry/replay.html) · [Host a room](https://wind127.github.io/last-fry/#rooms) · [Install offline](#install-offline)

Waiting for dinner? Give four seagulls your friends' nicknames and put one phone on the table. The gulls chase the fry on their own. Tap a name to give that gull a dash. **Everyone shares three dashes. The winner gets the fry after 15 seconds.**

<p align="center">
  <a href="https://wind127.github.io/last-fry/"><img width="65%" src="preview.png" alt="Four seagulls eye the last fry. Tap to play."></a>
  <a href="https://wind127.github.io/last-fry/replay.html"><img width="31%" src="report.png" alt="You Have It takes the lead in the last 0.1 seconds. Tap for the replay."></a>
</p>

| Who's playing? | How to win |
| --- | --- |
| [One table, 2–12 gulls](#party-mode-for-2-to-12-players) | Name the gulls after your friends. Share three dashes. Whoever has the fry when time runs out wins. |
| [Everyone on their own phone](#rooms-for-friends) | Share a room code and play from the same start. Score points for possession, plus 120 if you finish with the fry. |
| [Just you](https://wind127.github.io/last-fry/#daily) | Control the red-capped gull, “I'm Not Hungry,” and try to beat 332. A new challenge arrives at midnight Beijing time. |

## Install offline

**Give this prompt to a local AI assistant.**

```text
Follow “Install offline” in the README at https://github.com/wind127/last-fry. Install the full offline package, keep my progress and give me permanent links to the local game and online rooms.
```

1. [Download the 4.0.1 offline package](https://wind127.github.io/last-fry/docs/last-fry-4.0.1.zip), check the [SHA-256 digest](docs/last-fry-4.0.1.sha256) and extract it to `Apps/last-fry/` under your home directory. Keep the game, sample replay, challenge card, instructions and checksum list. [Release notes](docs/RELEASE.md)
2. Double-click `index.html` for party mode or a pass-and-play relay. Use the same path and a regular window in the same browser to keep your collection and daily records. Back up an existing installation and leave its launch path in place. Use a separate browser profile to verify the game, your collection after reopening and `replay.html`. Return the full path to the game.
3. **Across devices**, open [Rooms](https://wind127.github.io/last-fry/#rooms) online and keep the host page open. Multiplayer uses PeerJS and WebRTC, which may fail on restricted networks. Online and offline progress are separate. To host your own copy, place both HTML files in the same directory on an HTTPS static site you control.

<p align="center">
  <a href="https://wind127.github.io/last-fry/#rooms"><img width="31%" src="docs/relay.png" alt="Best scores in a three-player relay on one device"></a>
  <a href="docs/duel-card.png"><img width="31%" src="docs/persona.png" alt="Fry Guardian personality card. Tap for the full image."></a>
  <a href="https://wind127.github.io/last-fry/#album"><img width="31%" src="docs/album.png" alt="Seven gull outfits and progress toward unlocking them"></a>
</p>

## Rooms for friends

1. The host opens **好友房**, enters a nickname, chooses 5, 15, 30 or 60 minutes and taps **创建联机房间** (Create room). Copy the invitation link, show the QR code or tell friends the 12-character room code.
2. Friends open the link, scan the code or enter it under **加入朋友**. Pick a unique nickname and tap **加入联机房间** (Join room). A room holds up to 12 players. Each seat stays reserved until the session ends.
3. Everyone plays independently from the same start and controls the dashes of “I'm Not Hungry” (我不饿). Earn 60 points per second of possession and another 120 for holding the fry at the end. Retry until the deadline. The host recalculates scores from submitted moves and the live leaderboard keeps each player's best result. Earlier arrivals win ties. Tap **回放** (Replay) to see how a friend did it.

**Keep the host page online.** The host can minimize the room to play other modes, but refreshing or closing the page ends the session. Disconnected players can tap **重新连接** (Reconnect) on their original page. The host's timer sets the deadline. To leave time for submissions, new games close in the final 16 seconds. A host can modify their page, so score recalculation offers no guarantee against cheating. Play for fun with friends.

[PeerJS](https://peerjs.com/client/getting-started) and WebRTC connect only after you tap the multiplayer button. The signaling service and other players may see your network address. Room members can see nicknames, scores and moves from each player's best round. Play with people you trust. Restricted networks may block connections. If you're together, pick **同屏接力** (Pass and play), add players on one device and take turns by tapping **上场**. This also works offline.

## What kind of seagull are you?

**[Open your collection](https://wind127.github.io/last-fry/#album) · [Beat the Fry Guardian's 405](https://wind127.github.io/last-fry/#m=eyJ2Ijo0LCJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSJdLCJzIjoyNjc0MTMxODQyLCJhIjpbWzE4MCwwXSxbNTQwLDBdLFs4NTgsMF1dfQ) · [View the full QR card](docs/duel-card.png)**

Give your three dashes to three different gulls and you're the Peacemaker. Never tap at all? You're a Front-Row Spectator. The game chooses one of 14 playful personalities based on timing, which gulls you helped and who held the fry. Tap **人格卡** on the results screen to see why, save the image or copy an invitation.

- **Invite players** with the room link or QR code. **Share a score** with a post-game challenge or personality card. A room challenge recreates the round after the room closes, without the room code or room nicknames. Party QR codes include the match name, player nicknames, specialties and moves. Check before sharing and use the saved full-size image for scanning.
- Finish a game to unlock the Red Scarf Ninja. Use 12 dashes in total, score at least 320 in one daily or room game, or join a party with at least six players to unlock other outfits. The collection lists six achievements and seven looks. An outfit changes only gull 1 on your device. Friends see their own outfit in replays.
- Collection progress stays in this browser. There are no uploads or cross-device sync. Replays don't count. With storage disabled, progress lasts only while the page stays open. Pass-and-play participants share one collection.

## Daily challenge

**[Today's challenge](https://wind127.github.io/last-fry/#daily) · Beat the sample score of 332 → [挑战 332 分](https://wind127.github.io/last-fry/#m=eyJ2IjozLCJkIjoiMjAyNi0xMi0xMiIsInMiOjI2NzQxMzE4NDIsIm4iOlsi5oiR5LiN6aW_Iiwi5L2g5ZCD5ZCnIiwi5oiR5bCx5bCd5bCdIiwi5oiR5Zyo5YeP6IKlIl0sImEiOltbMjA0LDBdLFs0NDAsMF0sWzg1OCwwXV19) · [Play with friends](https://wind127.github.io/last-fry/)**

<p align="center">
  <a href="https://wind127.github.io/last-fry/#daily"><img width="31%" src="docs/daily.png" alt="Daily challenge rules"></a>
  <img width="31%" src="docs/duel.png" alt="The red-capped gull dashes as the live score gap changes">
  <img width="31%" src="docs/victory.png" alt="A 405-point daily result">
</p>

A new round starts every day at midnight Beijing time. Everyone gets the same opening. You control only the red-capped “I'm Not Hungry.” Tap the red button or press Space to dash. You have three dashes with a 1.5-second cooldown.

- Score 60 points per second with the fry and 120 more if you finish with it. Score 500 for the “God of Fries” title. Scoring uses simulation steps. The seconds shown on the poster are for display.
- Tap **复制挑战链接** (Copy challenge link) after a game. A friend can tap **挑战分数** to take on your score for that day. The live gap compares scores at the same instant. The bonus arrives only at the finish. Old links still work on later days.
- Tap **再刷一次** to retry or **挑战此分** to target your last score. Reopen today's challenge to watch your best run. Watching someone else's replay leaves your record intact.
- Online browsers with system sharing also show **分享**. If local storage works, the game keeps the best moves for the 14 most recently saved dates, without a friends list. You can play with storage disabled, but closing the page may lose your records.

<details>
<summary>How can I beat 332?</summary>

For the linked example only, try dashing with 12.0, 6.0 and 0.7 seconds left. Automated tests hit steps 180, 540 and 858 exactly for a score of 405. Even small timing differences can change the outcome.

</details>

## Party mode for 2 to 12 players

**[Play now](https://wind127.github.io/last-fry/)** · **[Try the 12-player milk tea challenge](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)** · [Watch the final 0.1 seconds](https://wind127.github.io/last-fry/replay.html) · [Single-file game](index.html) (choose **Download raw file**)

[![Twelve gulls in different outfits line up on the beach](./party.png)](https://wind127.github.io/last-fry/#m=eyJuIjpbIuaIkeS4jemlvyIsIuS9oOWQg-WQpyIsIuaIkeWwseWwneWwnSIsIuaIkeWcqOWHj-iCpSIsIuWHj-iCpeaYjuWkqSIsIuWFiOaLjeS4queFpyIsIuiYuOeCueeVquiMhCIsIuWQg-mlseS6hiIsIueVmee7meaIkSIsIuS4gOWPo-WwseWlvSIsIumalOWjgeahjCIsIuWwkeadpeeCuSJdLCJzIjoyNzA0LCJhIjpbXSwidiI6MiwidCI6IuWRqOS6lOWltuiMtuWxgCIsImciOjEsInAiOlswLDEsMiwzLDAsMSwyLDMsMCwxLDIsM119)

1. Tap **换玩法** (Change mode) to pick 2 to 12 players and customize the match name and nicknames. Alongside classic play, buying milk tea, washing up and paying the bill, 3.0 adds picking up takeout, singing, taking photos and sending red envelopes. Agree on any stakes beforehand. The game collects no money.
2. Each player has a distinctive look. Choose pursuit for catching rivals, escape for running with the fry or dash for a longer burst. Set everyone to all-rounder for a game of chance.
3. Tap **开抢！** and the gulls take off. Tap a name at the bottom to help a gull. The keyboard shortcuts from left to right are `1` through `9`, `0`, `-` and `=`. Everyone shares 3 dashes, 1.5 seconds apart. Whoever holds the fry at the end of 15 seconds wins.

Gather around one screen or send a post-game challenge to someone who missed the party.

## Can you change the winner?

Open the [four-player classic replay](https://wind127.github.io/last-fry/replay.html). Watch “You Have It” (你吃吧) steal the fry at the buzzer. Tap **同局挑战** (Same-round challenge), wait until about 1.0 second remains and tap **我不饿**. Who wins this time?

- **Same-round challenge** keeps the start, players, specialties and previous champion. Redistribute the three dashes and make a different gull win. **再抢一局** starts with a new random seed.
- **Slow motion** shows the final turnover at 0.4× speed. Tap **看回放** to watch the entire match.
- **Copy challenge link** lets friends relive your game or change the ending. The online edition uses the URL fragment. Offline, choose **存回放网页** to share a single file. Both include match name, nicknames, specialties and dash history. Check them before sharing.
- **Save results image** lists each player's possession time and steals. Winners get performance-based titles such as “Buzzer Beater” and “Keeper of the Fry.”
- **Save video** requires browser recording support. Keep the page in front for about 20 seconds, then tap **下载视频** to download an MP4 or WebM.

<a name="修改与评测"></a>

## Development and evaluation

Download `index.html` to play offline. It contains the HTML, CSS, JavaScript and all drawing code. The simulation runs at 60 steps per second. Four all-rounders use `makeSim`, party rules live in `makePartySim` and `drawPlayer` draws the contestants.

**[4.0 social evaluation](./eval/RESULTS-4.md)** · [Current plan](./eval/PLAN-4.md) · [3.0 daily challenge](./eval/RESULTS-3.md) · [2.0 tests and playtest plan](./eval/RESULTS-2.md) · [Classic evaluation](./eval/README.md)

Use Node.js 20 or later. After changing the page, sync the sample replay before running tests.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run sync:replay
npm run test:quick
npm test
```

Quick checks cover rules, touch input, layout, replay compatibility, the daily challenge and sharing. The full suite also records and decodes three videos covering classic, 12-player and daily games. For focused checks use `npm run test:party`, `npm run test:daily`, `npm run test:rooms`, `npm run test:cards` or `npm run test:collection`.

Regular checks run offline. The separate `npm run test:online` uses a public signaling service to connect two isolated browser sessions for invitations, live standings, reconnection and closing a room. The script sends no invitations to other people.

Use `npm run sync:vendor` only when updating embedded libraries. It bundles PeerJS and the QR generator from the lockfile, preserves license notices in the HTML and synchronizes the sample replay. Deployment needs no runtime build.
