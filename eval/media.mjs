import { launchBrowser } from './browser.mjs';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  html: { type: 'string' }, out: { type: 'string' }, 'video-out': { type: 'string' },
  party: { type: 'boolean' }, daily: { type: 'boolean' }
} });
const source = values.html ? pathToFileURL(resolve(values.html)) : new URL('../index.html', import.meta.url);
const party = !!values.party, daily = !!values.daily;
assert(!(daily && party), 'Use --party or --daily separately');
// Fixed daily share, including a winning steal at tick 881. Independent of the system clock.
const clip = { v:3, d:'2026-12-12', s:2674131842, n:['我不饿','你吃吧','我就尝尝','我在减肥'],
  a:[[204,0],[440,0],[858,0]] };
if (daily) source.hash = 'm='+Buffer.from(JSON.stringify(clip)).toString('base64url');
const result = { suite: daily ? 'daily-media' : party ? 'party-media' : 'media', ok: false, seed: daily ? clip.s : 2704 };
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({ acceptDownloads: true, serviceWorkers: 'block' });
  const errors = [], downloads = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('download', d => downloads.push(d));
  await page.route(/^https?:/, route => route.abort());
  await page.addInitScript(({ seed, party, daily }) => {
    // Daily mode must restore the seed and inputs from the share itself.
    const random = crypto.getRandomValues.bind(crypto);
    if (!daily) crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 ? a.fill(seed) : random(a);
    // Observe the actual canvas text and encoder, without substituting a fake recorder.
    window.reportWords = [];
    window.movieWords = new Set();
    window.recorders = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === 'report') window.reportWords.push(String(args[0]));
      if ((party || daily) && !this.canvas.id && this.canvas.width === 720 && this.canvas.height === 1280)
        window.movieWords.add(String(args[0]));
      return fill.apply(this, args);
    };
    if (window.MediaRecorder) {
      const start = MediaRecorder.prototype.start;
      MediaRecorder.prototype.start = function (...args) {
        window.recorders.push(this);
        return start.apply(this, args);
      };
    }
  }, { seed: result.seed, party, daily });
  await page.goto(source.href);
  if (party) {
    assert(await page.locator('#setup').isVisible(), 'Page does not support party mode');
    await page.click('#setup');
    await page.locator('#themes button').nth(1).click();
    await page.fill('#custom', '周五奶茶局');
    await page.selectOption('#count', '12');
    await page.locator('.member').evaluateAll(rows => rows.forEach((row,i) => {
      const role = row.querySelector('select');
      role.value = i % 4;
      role.dispatchEvent(new Event('change'));
    }));
    await page.click('#applyParty');
  }
  const names = await page.locator('#labels .tag span').allTextContents();
  assert.equal(names.length, party ? 12 : 4);
  assert.equal(new Set(names).size, names.length);
  await page.click('#start');
  if (daily) {
    assert(await page.locator('#replayQuit').isVisible(), 'Daily link was not restored as a replay');
    assert.deepEqual(await page.evaluate(() => match), clip);
    await page.click('#replayQuit');
  }
  await page.locator('#result[open]').waitFor({ timeout: 45000 });
  assert(await page.locator('#movie').isVisible(), 'This browser does not offer video export');
  if (party) {
    result.party = await page.evaluate(() => ({
      title: match.t, theme: match.g, styles: match.p, lastTick, winner: sim.owner
    }));
    assert.deepEqual(result.party, { title:'周五奶茶局', theme:1,
      styles:names.map((_,i)=>i%4), lastTick:881, winner:11 });
  }
  if (daily) {
    const { state, words, label } = await page.evaluate(() => ({
      state:{ day:match.d, tick:sim.tick, lastTick, winner:names[sim.owner], hold:sim.birds[0].hold,
        steals:sim.birds[0].steals, score:Number(document.querySelector('#score').textContent) },
      words:window.reportWords, label:document.querySelector('#report').getAttribute('aria-label')
    }));
    assert.deepEqual(state,{day:clip.d,tick:900,lastTick:881,winner:clip.n[0],hold:212,steals:3,score:332});
    const bonus = state.score-state.hold;
    assert.equal(bonus,120);
    const medal = '抢薯能手';
    assert.ok(label.startsWith(clip.d+' 每日擂台 · 红帽 332 分，'+medal+'。'));
    assert.ok(label.includes(clip.n[0]+'持有3.5秒，抢断3次'));
    for (const text of ['每日擂台',clip.d,medal,'15 秒   ·   红帽抢断 3 次'])
      assert.ok(words.includes(text),'Missing daily poster text: '+text);
    for (const [key,value] of [['红帽得分','332'],['终场赢家',clip.n[0]],['叼了 3.5 秒','212 分'],
      ['终场奖励','+120 分'],['本机最高','未挑战']]) {
      assert.ok(words.includes(key),'Missing daily poster field: '+key);
      assert.equal(words[words.indexOf(key)+1],value,key);
    }
    result.daily = { ...state, bonus, medal };
  }

  // Reopen the actual downloads. Playwright owns temporary files and cleans them on close.
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'assetCheck'; input.type = 'file'; input.hidden = true;
    document.body.append(input);
  });
  async function download(button, extension) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
    assert.match(file.suggestedFilename(), extension);
    const path = await file.path();
    assert(path && resolve(path).startsWith(resolve(tmpdir())), 'Expected a temporary browser download');
    await page.locator('#assetCheck').setInputFiles(path);
    return file.suggestedFilename().split('.').pop();
  }

  await download('#save', /\.png$/);
  result.png = await page.evaluate(async ({names,party,daily}) => {
    const file = document.querySelector('#assetCheck').files[0];
    const img = await createImageBitmap(file);
    const report = document.querySelector('#report');
    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    const expected = report.getContext('2d').getImageData(0, 0, img.width, img.height).data;
    if (!pixels.every((v, i) => v === expected[i])) throw Error('Downloaded PNG differs from the result');
    const info = { width:img.width, height:img.height, bytes:file.size };
    if (daily) return { ...info, winnerIndex:sim.owner };
    const label = report.getAttribute('aria-label');
    const winner = names.find(n => label.startsWith(n + ' 赢得'));
    const words = window.reportWords;
    // Compact reports have a second header between the two sets of six rows.
    const rows = party ? words.slice(words.indexOf('抢断')+1).filter(w =>
      names.includes(w) || /^\d+(?:\.\d+)?[秒次]$/.test(w)) : words.slice(-12);
    if (rows.length !== 3*names.length) throw Error('Wrong number of score cells');
    const stats = names.map((n,i) => {
      const row = rows.indexOf(n);
      if (row < 0 || row % 3 || !label.includes(n + '持有' + rows[row+1].replace(' ', '') + '，抢断' + rows[row+2].replace(' ', '')))
        throw Error('Incomplete or inconsistent score row');
      if (party && (rows[row+1] !== (sim.birds[i].hold/60).toFixed(1)+'秒' ||
          rows[row+2] !== sim.birds[i].steals+'次')) throw Error('Score differs from simulation');
      return parseFloat(rows[row+1]);
    });
    const badge = party ? '奶茶我请' : '本局赢家';
    if (party && !words.includes('周五奶茶局')) throw Error('Missing custom title');
    if (!winner || rows[0] !== winner || !words.includes(badge) || words[words.indexOf(badge) + 1] !== winner)
      throw Error('Report winner does not match the score table');
    return { ...info, winnerIndex: names.indexOf(winner),
      rows: stats.length, heldSeconds: +stats.reduce((a,b) => a+b).toFixed(1) };
  }, {names,party,daily});
  assert.deepEqual([result.png.width, result.png.height], [900, 1040]);
  if (!daily) assert(result.png.heldSeconds > 10 && result.png.heldSeconds <= 15.2);
  assert.equal(result.png.winnerIndex, daily ? 0 : party ? 11 : 1, 'Unexpected winner for seed '+result.seed);

  const movie = page.locator('#movie');
  await movie.click();
  await page.waitForFunction(() => window.recorders[0]?.state === 'recording');
  await page.waitForTimeout(550);
  await movie.click();
  await page.waitForFunction(() => window.recorders[0].state === 'inactive'
    && window.recorders[0].stream.getTracks().every(t => t.readyState === 'ended'));
  assert.equal(downloads.length, 1, 'Cancellation unexpectedly triggered a download');
  result.cancelled = true;
  if (party || daily) await page.evaluate(() => window.movieWords.clear());
  await movie.click();
  await page.waitForFunction(() => document.querySelector('#movie').textContent !== '取消录制',
    undefined, { timeout: 45000 });
  assert.match(await movie.innerText(), /下载/, await page.innerText('#notice'));
  const ext = await download('#movie', /\.(mp4|webm)$/);
  assert.equal(downloads.length, 2);
  result.video = await page.evaluate(async ({ext,party,daily}) => {
    if (daily) {
      for (const word of ['每日擂台 · 2026-12-12','红帽 0 分 · 终场叼住 +120','累计持有时间','我不饿'])
        if (!window.movieWords.has(word)) throw Error('Missing daily movie text: '+word);
      if (![...window.movieWords].some(w => /^红帽 [1-9]\d+ 分 · 终场叼住 \+120$/.test(w)))
        throw Error('Daily video never shows the player earning points');
    }
    if (party) {
      const expected = ['周五奶茶局', '累计持有时间', ...names.map((_,i)=>String(i+1)),
        '「'+names[11]+'」叼走了薯条！'];
      for (const word of expected) if (!window.movieWords.has(word)) throw Error('Missing movie text: '+word);
    }
    const file = document.querySelector('#assetCheck').files[0];
    const bytes = await file.arrayBuffer();
    const header = new TextDecoder('latin1').decode(bytes.slice(0, 65536));
    const mp4 = ext === 'mp4';
    const recorder = window.recorders[1];
    if (!recorder.mimeType.startsWith('video/' + ext) ||
        !(mp4 ? header.slice(4,8) === 'ftyp' && header.includes('avc1') && header.includes('mp4a')
          : header.includes('webm') && header.includes('V_VP8') && header.includes('A_OPUS')))
      throw Error('Unexpected media container or missing audio/video codec');
    const audio = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes);
    const samples = audio.getChannelData(0);
    const peak = (start, end) => +samples.subarray(start*audio.sampleRate, end*audio.sampleRate)
      .reduce((max, sample) => Math.max(max, Math.abs(sample)), 0).toFixed(4);
    const v = document.createElement('video');
    v.muted = true;
    v.src = URL.createObjectURL(file);
    v.playbackRate = 4;
    const end = new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error('Video playback timed out')), 25000);
      v.onended = () => { clearTimeout(timer); ok(); };
      v.onerror = () => { clearTimeout(timer); fail(Error(v.error.message)); };
    });
    await Promise.all([v.play(), end]);
    URL.revokeObjectURL(v.src);
    // Check both the whole end card and the winner's name. Allow for video compression.
    const ctx = new OffscreenCanvas(720, 832).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(v, 0, -95);
    const actual = ctx.getImageData(0, 0, 720, 832).data;
    ctx.drawImage(document.querySelector('#report'), 0, 0, 720, 832);
    const reference = ctx.getImageData(0, 0, 720, 832).data;
    function difference(x, y, w, h) {
      let sum = 0;
      for (let j = y; j < y+h; j++) for (let i = x; i < x+w; i++) {
        const offset = (j*720+i)*4;
        for (let k = offset; k < offset+3; k++) sum += Math.abs(actual[k]-reference[k]);
      }
      return +(sum/(w*h*3)).toFixed(2);
    }
    return { format: ext, mime: recorder.mimeType, bytes: file.size, width: v.videoWidth, height: v.videoHeight,
      seconds: +v.currentTime.toFixed(3), decodedFrames: v.getVideoPlaybackQuality().totalVideoFrames,
      audioChannels: audio.numberOfChannels, audioPeak: peak(0, 22), audioSeconds: +audio.duration.toFixed(3),
      introPeak: peak(0, 1), finishPeak: peak(16.5, 17.7),
      reportMeanError: difference(0,0,720,832),
      winnerMeanError: daily ? difference(366,410,255,56) : party ? difference(300,160,365,76) : difference(336,175,328,70),
      ...(daily ? { scoreMeanError:difference(337,148,270,136), medalMeanError:difference(403,285,210,62),
        bonusMeanError:difference(263,535,194,59) } : {}),
      ...(party ? {scoresMeanError:[difference(26,410,334,352),difference(360,410,334,352)]} : {}) };
  }, {ext,party,daily});
  const v = result.video;
  assert.deepEqual([v.width, v.height], [720, 1280]);
  assert(v.seconds >= 19 && v.seconds <= 22 && v.decodedFrames > 60, 'Invalid video duration or frame count');
  assert(v.audioChannels >= 1 && v.audioPeak > 0.005, 'Missing or silent audio');
  assert(v.reportMeanError < 12 && v.winnerMeanError < 15, 'Video ending differs from the winner report');
  if (daily) assert([v.scoreMeanError,v.medalMeanError,v.bonusMeanError].every(n=>n<15),
    'Video daily score, medal or bonus differs from the PNG');
  if (party) assert(v.scoresMeanError.every(n=>n<15), 'Video score columns differ from the PNG');
  assert(Math.abs(v.audioSeconds - v.seconds) < 1, 'Audio timeline does not span the recording');
  assert(v.introPeak < 0.005 && v.finishPeak > 0.005, 'Sound effects do not match intro and victory timing');
  assert.deepEqual(errors, []);
  if (values['video-out']) {
    const destination = resolve(values['video-out']);
    assert(destination.toLowerCase().endsWith('.' + ext), 'Output path does not match recorded video format');
    await mkdir(dirname(destination), { recursive: true });
    await downloads[1].saveAs(destination);
  }
  result.ok = true;
} catch (error) {
  result.error = error.message;
  process.exitCode = 1;
} finally {
  await browser?.close();
}
const json = JSON.stringify(result, null, 2) + '\n';
process.stdout.write(json);
if (values.out) {
  await mkdir(dirname(resolve(values.out)), { recursive: true });
  await writeFile(values.out, json);
}
