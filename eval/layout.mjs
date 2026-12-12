import { launchBrowser } from './browser.mjs'
import { parseArgs } from 'node:util'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const { values } = parseArgs({ options: {
  html: { type: 'string', default: 'index.html' }, out: { type: 'string' }
} })
const url = pathToFileURL(resolve(values.html)).href
const hosted = 'https://game.test/last-fry/'
const source = await readFile(values.html, 'utf8')
const sizes = [
  [320, 568], [360, 640], [390, 844], // portrait phones
  [568, 320], [667, 375], [844, 390], // landscape phones
  [768, 1024], [1024, 768], [1366, 768],
  ...(source.includes('id="club"') ? [[1280, 960]] : [])
]
// A trimmed suffix makes all four boost targets look the same.
const longNames = [...'一二三四'].map(n => '薯条参赛者' + n)

// Measure the initial viewport before any Playwright click can scroll controls into view.
async function inspect(nicknames) {
  await document.fonts.ready
  const select = selector => document.querySelector(selector)
  const all = selector => Array.from(document.querySelectorAll(selector))
  if (nicknames) {
    all('.tag').forEach((tag, i) => {
      tag.click()
      select('#name').value = nicknames[i]
      select('#form').requestSubmit()
    })
  }
  const phases = {}
  function measure(phase, controls, content) {
    const issues = phases[phase] = []
    const regions = []
    const outside = (r, box) => r.left < box.left - 1 || r.right > box.right + 1 ||
      r.top < box.top - 1 || r.bottom > box.bottom + 1
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
    for (const selector of [...controls, ...content]) {
      const nodes = all(selector)
      const count = ['.tag', '.key'].includes(selector) ? 4 : 1
      if (nodes.length !== count) issues.push('count ' + selector + '=' + nodes.length)
      nodes.forEach((node, i) => {
        const name = selector + (count === 4 ? i + 1 : '')
        let rect = node.getBoundingClientRect()
        if (!rect.width || !rect.height || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
          issues.push('hidden ' + name)
          return
        }
        // HUD and instructions are block elements. Only their text should count as an obstacle.
        if (['#clock', '#hint', '#live', '#instruction'].includes(selector)) {
          const range = document.createRange()
          range.selectNodeContents(node)
          const text = range.getBoundingClientRect()
          // The font's em box can exceed the CSS line height even for plain digits.
          rect = { left: text.left, right: text.right,
            top: Math.max(rect.top, text.top), bottom: Math.min(rect.bottom, text.bottom) }
        }
        const visible = !outside(rect, viewport)
        if (!visible || (phase === 'result' && outside(rect, select('#result').getBoundingClientRect()))) {
          issues.push('outside ' + name)
        }
        if (controls.includes(selector) && visible) {
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
          if (!node.contains(hit) || node.disabled) issues.push('blocked ' + name)
        }
        if (count === 4) {
          const label = node.querySelector('span')
          if (!label || (nicknames && label.textContent !== nicknames[i]) ||
              label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1 ||
              outside(label.getBoundingClientRect(), rect)) issues.push('nickname ' + name)
        }
        // The close button intentionally sits over an empty corner of the report.
        if (selector === '#report') return
        for (const [other, r] of regions) {
          const dx = Math.min(r.right, rect.right) - Math.max(r.left, rect.left)
          const dy = Math.min(r.bottom, rect.bottom) - Math.max(r.top, rect.top)
          if (dx > 1 && dy > 1) issues.push('overlap ' + other + '/' + name)
        }
        regions.push([name, rect])
      })
    }
  }
  const start = ['#help', '#sound', '.tag', '#start']
  if (select('#setup')) start.push('#setup')
  if (select('#daily')) start.push('#daily')
  if (select('#club')) start.push('#friends','#album')
  measure('start', start, ['#logo', '#hint'])
  select('#start').click()
  measure('play', ['#help', '#sound', '.key'], ['#clock', '#live', '#instruction'])
  // Exercise the real result dialog, advancing the simulation without a 15 s wait.
  finishReplay()
  const result = ['#result .close', '#save', '#again', '#watch', '#share', '#change']
  if (select('#duels')) result.push('#challenge', '#highlight')
  if (select('#cardButton')) result.push('#cardButton')
  if (!select('#movie').hidden) result.push('#movie')
  if (select('#link') && !select('#link').hidden) result.push('#link')
  measure('result', result, ['#report'])
  return phases
}

const report = {
  suite: 'layout', viewports: sizes.map(v => v.join('x')), cases: 0,
  states: 0, passed: 0, failed: 0, failures: []
}
let browser
try {
  browser = await launchBrowser()
  for (const [width, height] of sizes) {
    const touch = Math.max(width, height) <= 1024
    const page = await browser.newPage({
      viewport: { width, height }, reducedMotion: 'reduce', isMobile: touch, hasTouch: touch
    })
    await page.route(hosted, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: source }))
    for (const location of ['offline', 'hosted']) for (const names of ['default', 'long']) {
      await page.goto(location === 'offline' ? url : hosted)
      const phases = await page.evaluate(inspect, names === 'long' ? longNames : null)
      report.cases++
      for (const [phase, issues] of Object.entries(phases)) {
        report.states++
        if (issues.length) {
          report.failed++
          report.failures.push({ viewport: width + 'x' + height, location, names, phase, issues })
        } else report.passed++
      }
    }
    await page.close()
  }
} catch (error) {
  report.error = error.message
} finally {
  await browser?.close()
}
report.pass = !report.error && report.failed === 0 && report.states === sizes.length * 2 * 2 * 3
if (values.out) {
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(values.out, JSON.stringify(report, null, 2) + '\n')
}
console.log(JSON.stringify(report))
if (!report.pass) process.exitCode = 1
