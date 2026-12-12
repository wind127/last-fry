// Browser contracts for a complete game and replay. Keep the game's actual step/render loop.
import { launchBrowser } from './browser.mjs'
import { strict as assert } from 'node:assert'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: {
  html: { type: 'string', default: 'index.html' }, out: { type: 'string' }
} })
const html = resolve(values.html)
const source = await readFile(html, 'utf8')
const offline = pathToFileURL(html).href
const sample = new URL('replay.html', offline).href
const origin = 'https://game.test/'
const hosted = origin + 'last-fry/'
const browser = await launchBrowser()
const summary = { suite: 'play', browser: browser.version(), checks: [] }

// Hold the game's animation callback. Drive it with synthetic frame times, including a slow display.
// The browser still handles keyboard, touch, form submission, modal focus, downloads and rendering.
function controlledClock() {
  let time = 1000, next
  const request = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => {
    if (callback.name !== 'frame') return request(callback)
    next = callback
    return 1
  }
  window.advanceMs = (ms, interval = 100) => {
    do {
      const dt = Math.min(ms, interval)
      time += dt
      ms -= dt
      const draw = next
      next = null
      draw(time)
    } while (ms > 0)
  }
}
async function check(name, test, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true,
    ...options })
  const errors = []
  context.setDefaultTimeout(10000)
  await context.addInitScript(controlledClock)
  context.on('page', p => p.on('pageerror', err => errors.push(err.message)))
  await context.route(/^https?:/, route => {
    const url = route.request().url()
    if (url === hosted) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: source })
    errors.push('unexpected request: ' + url)
    return route.abort()
  })
  const p = await context.newPage()
  let detail
  try {
    detail = await test(p, context)
    assert.deepEqual(errors, [])
    summary.checks.push({ name, pass: true, detail })
  } catch (error) {
    summary.checks.push({ name, pass: false, error: error.message.slice(0, 350), errors })
  } finally {
    await context.close()
  }
}
const move = (p, ms, interval) => p.evaluate(([ms, interval]) => window.advanceMs(ms, interval), [ms, interval])
const snapshot = p => p.evaluate(() => ({
  seed: match.s, names: match.n, inputs: match.a, frame: sim.tick, owner: sim.owner,
  holds: sim.birds.map(b => b.hold), steals: sim.birds.map(b => b.steals), lastTick,
  winner: document.getElementById('report').getAttribute('aria-label')
}))
async function begin(p, url = offline) {
  await p.goto(url)
  await p.tap('#start')
  await move(p, 0)
}
async function rename(p, name) {
  await p.locator('.tag').first().tap()
  await p.fill('#name', name)
  await p.locator('#name').press('Enter')
  await p.locator('#edit').waitFor({ state: 'hidden' })
}
await check('sample-golden', async p => {
  await begin(p, sample)
  await move(p, 15000)
  const s = await snapshot(p)
  assert.deepEqual([s.seed, s.frame, s.owner, s.lastTick, s.holds], [2704, 900, 1, 894, [202,129,297,213]])
  assert.equal(await p.isVisible('#result'), true)
  return { seed: s.seed, lastTick: s.lastTick, owner: s.owner }
})
await check('timing-at-8-20-60-fps', async p => {
  const frames = []
  for (const interval of [125, 50, 1000/60]) {
    await begin(p, sample)
    await move(p, 15000, interval)
    frames.push((await snapshot(p)).frame)
  }
  assert.deepEqual(frames, [900, 900, 900])
  return frames
})
await check('no-early-zero', async p => {
  await begin(p)
  await move(p, 14984)
  assert.equal(await p.innerText('#clock'), '0.1')
  assert.equal(await p.isVisible('#result'), false)
  await move(p, 16)
  assert.equal(await p.innerText('#clock'), '0.0')
  assert.equal(await p.isVisible('#result'), true)
})
await check('help-pauses-match-and-input', async p => {
  await begin(p)
  await move(p, 1500)
  const before = await snapshot(p)
  await p.tap('#help')
  await p.keyboard.press('2')
  await move(p, 3000)
  assert.deepEqual(await snapshot(p), before)
  await p.tap('#gotit')
  await move(p, 0)
  // In a busy browser, the dialog's queued close event can arrive a frame later.
  await p.evaluate(() => document.querySelector('#rules').dispatchEvent(new Event('close')))
  await move(p, 1000)
  assert.equal((await snapshot(p)).frame, before.frame + 60)
})
await check('cooldown-edge-and-three-boost-limit', async p => {
  await begin(p)
  await p.keyboard.press('Control+1')
  await p.locator('.key').nth(1).tap()
  await move(p, 1499)
  await p.keyboard.press('2')
  assert.deepEqual((await snapshot(p)).inputs, [[0, 1]])
  assert.match(await p.innerText('#instruction'), /秒/)
  await move(p, 1)
  await p.keyboard.press('4')
  await move(p, 1500)
  await p.locator('.key').first().tap()
  await move(p, 1500)
  await p.keyboard.press('3')
  assert.deepEqual((await snapshot(p)).inputs, [[0,1],[90,3],[180,0]])
  assert.equal(await p.locator('.key:disabled').count(), 4)
})
await check('six-unicode-characters', async p => {
  await p.goto(offline)
  await rename(p, '🍟今天谁买单')
  assert.equal(await p.locator('.tag span').first().innerText(), '🍟今天谁买单')
})
await check('download-reopen-reset', async (p, context) => {
  await p.goto(offline)
  await rename(p, '<&"昵称>')
  await p.tap('#start')
  await move(p, 0)
  for (const k of ['1','4','3']) {
    await move(p, 2300)
    await p.keyboard.press(k)
  }
  await move(p, 8100)
  const original = await snapshot(p)
  assert.equal(original.inputs.length, 3)
  assert.equal(original.names[0], '<&"昵称>')
  const download = p.waitForEvent('download')
  await p.tap('#share')
  const file = await (await download).path()
  // Browser download files have UUID names without a .html extension.
  const replay = await readFile(file, 'utf8')
  const fresh = await context.newPage()
  await fresh.goto('data:text/html;charset=utf-8,' + encodeURIComponent(replay))
  await fresh.tap('#start')
  await move(fresh, 0)
  await move(fresh, 15000)
  assert.deepEqual(await snapshot(fresh), original)
  await fresh.close()
  await p.bringToFront()
  await p.tap('#watch')
  await p.tap('#replayQuit')
  assert.deepEqual(await snapshot(p), original)
  await p.tap('#again')
  const restart = await snapshot(p)
  assert.deepEqual(restart.names, original.names)
  assert.deepEqual(restart.inputs, [])
  assert.equal(restart.frame, 0)
})
await check('share-link-roundtrip', async (p, context) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin })
  await p.goto(hosted)
  await rename(p, '🍟<&我')
  await p.tap('#start')
  await move(p, 0)
  await move(p, 14200)
  await p.keyboard.press('2')
  await move(p, 800)
  const original = await snapshot(p)
  assert.ok(await p.isVisible('#link'), 'No link-sharing action')
  await p.tap('#link')
  await p.waitForFunction(() => document.getElementById('notice').textContent.includes('已复制'))
  const url = await p.evaluate(() => navigator.clipboard.readText())
  assert.equal(url.split('#')[0], hosted)
  assert.match(url, /#m=[\w-]+$/)
  const recipient = await context.newPage()
  await begin(recipient, url)
  await move(recipient, 15000)
  assert.deepEqual(await snapshot(recipient), original)
  return { length: url.length }
})
await check('clipboard-fallback', async p => {
  await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {value: undefined}))
  await begin(p, hosted)
  await move(p, 15000)
  assert.ok(await p.isVisible('#link'), 'No manual link fallback')
  await p.tap('#link')
  assert.equal(await p.isVisible('#manual'), true)
  assert.ok((await p.inputValue('#manual')).startsWith(hosted+'#m='))
})
await check('invalid-replay-falls-back', async p => {
  const corrupt = { n: ['a','b','c','d'], s: 1, a: [[920,9]] }
  const bad = source.replace('name="match" content=""', 'name="match" content="'+encodeURIComponent(JSON.stringify(corrupt))+'"')
  await p.goto('data:text/html;charset=utf-8,' + encodeURIComponent(bad))
  assert.equal(await p.locator('.tag:enabled').count(), 4)
  assert.equal(await p.locator('.tag span').first().innerText(), '我不饿')
  await p.goto(hosted+'#m=invalid')
  await p.tap('#start')
  assert.equal(await p.isVisible('#keys'), true)
})
await check('old-rapid-input-replay', async p => {
  const fixture = {n:['一','二','三','四'], s:2704, a:[[840,1],[868,1],[894,1]]}
  const old = source.replace('name="match" content=""', 'name="match" content="'+encodeURIComponent(JSON.stringify(fixture))+'"')
  await begin(p, 'data:text/html;charset=utf-8,' + encodeURIComponent(old))
  await move(p, 15000)
  const restored = await snapshot(p)
  assert.deepEqual(restored.inputs, fixture.a)
  assert.deepEqual([restored.owner, restored.lastTick, restored.holds], [1,858,[202,165,261,213]])
})
await check('game-without-mediarecorder', async p => {
  await p.addInitScript(() => { window.MediaRecorder = undefined })
  await begin(p)
  await move(p, 15000)
  assert.equal(await p.isVisible('#movie'), false)
  assert.equal(await p.isVisible('#save'), true)
  assert.equal(await p.isVisible('#share'), true)
})
await browser.close()
summary.passed = summary.checks.filter(c => c.pass).length
summary.failed = summary.checks.length - summary.passed
summary.pass = summary.failed === 0
if (values.out) {
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(values.out, JSON.stringify(summary, null, 2)+'\n')
}
console.log(JSON.stringify(summary))
if (!summary.pass) process.exitCode = 1
