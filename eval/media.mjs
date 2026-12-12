import { launchBrowser } from './browser.mjs';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  html: { type: 'string' }, out: { type: 'string' }, 'video-out': { type: 'string' }
} });
const source = values.html ? pathToFileURL(resolve(values.html)) : new URL('../index.html', import.meta.url);
const result = { suite: 'media', ok: false, seed: 2704 };
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({ acceptDownloads: true, serviceWorkers: 'block' });
  const errors = [], downloads = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('download', d => downloads.push(d));
  await page.route(/^https?:/, route => route.abort());
  await page.addInitScript(seed => {
    // Repeat the published match, including its last-second steal.
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 ? a.fill(seed) : random(a);
    // Observe the actual canvas text and encoder, without substituting a fake recorder.
    window.reportWords = [];
    window.recorders = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === 'report') window.reportWords.push(String(args[0]));
      return fill.apply(this, args);
    };
    if (window.MediaRecorder) {
      const start = MediaRecorder.prototype.start;
      MediaRecorder.prototype.start = function (...args) {
        window.recorders.push(this);
        return start.apply(this, args);
      };
    }
  }, result.seed);
  await page.goto(source.href);
  const names = await page.locator('#labels .tag span').allTextContents();
  assert.equal(names.length, 4);
  await page.click('#start');
  await page.locator('#result[open]').waitFor({ timeout: 45000 });
  assert(await page.locator('#movie').isVisible(), 'This browser does not offer video export');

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
  result.png = await page.evaluate(async names => {
    const file = document.querySelector('#assetCheck').files[0];
    const img = await createImageBitmap(file);
    const report = document.querySelector('#report');
    const label = report.getAttribute('aria-label');
    const winner = names.find(n => label.startsWith(n + ' 赢得'));
    const words = window.reportWords;
    const rows = words.slice(-12);
    const stats = names.map(n => {
      const row = rows.indexOf(n);
      if (row < 0 || row % 3 || !label.includes(n + '持有' + rows[row+1].replace(' ', '') + '，抢断' + rows[row+2].replace(' ', '')))
        throw Error('Incomplete or inconsistent score row');
      return parseFloat(rows[row+1]);
    });
    if (!winner || rows[0] !== winner || !words.includes('本局赢家') || words[words.indexOf('本局赢家') + 1] !== winner)
      throw Error('Report winner does not match the score table');
    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    const expected = report.getContext('2d').getImageData(0, 0, img.width, img.height).data;
    if (!pixels.every((v, i) => v === expected[i])) throw Error('Downloaded PNG differs from the result');
    return { width: img.width, height: img.height, bytes: file.size, winnerIndex: names.indexOf(winner),
      rows: stats.length, heldSeconds: +stats.reduce((a,b) => a+b).toFixed(1) };
  }, names);
  assert.deepEqual([result.png.width, result.png.height], [900, 1040]);
  assert(result.png.heldSeconds > 10 && result.png.heldSeconds <= 15.2);
  assert.equal(result.png.winnerIndex, 1, 'Unexpected winner for sample 2704');

  const movie = page.locator('#movie');
  await movie.click();
  await page.waitForFunction(() => window.recorders[0]?.state === 'recording');
  await page.waitForTimeout(550);
  await movie.click();
  await page.waitForFunction(() => window.recorders[0].state === 'inactive'
    && window.recorders[0].stream.getTracks().every(t => t.readyState === 'ended'));
  assert.equal(downloads.length, 1, 'Cancellation unexpectedly triggered a download');
  result.cancelled = true;
  await movie.click();
  await page.locator('#movie', { hasText: '下载' }).waitFor({ timeout: 45000 });
  const ext = await download('#movie', /\.(mp4|webm)$/);
  assert.equal(downloads.length, 2);
  result.video = await page.evaluate(async ext => {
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
      reportMeanError: difference(0,0,720,832), winnerMeanError: difference(336,175,328,70) };
  }, ext);
  const v = result.video;
  assert.deepEqual([v.width, v.height], [720, 1280]);
  assert(v.seconds >= 19 && v.seconds <= 22 && v.decodedFrames > 60, 'Invalid video duration or frame count');
  assert(v.audioChannels >= 1 && v.audioPeak > 0.005, 'Missing or silent audio');
  assert(v.reportMeanError < 12 && v.winnerMeanError < 15, 'Video ending differs from the winner report');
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
