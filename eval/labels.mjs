import { launchBrowser } from './browser.mjs'
import { parseArgs } from 'node:util'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'

const { values } = parseArgs({ options: {
  html: { type: 'string', default: 'index.html' }, out: { type: 'string' }
} })
const url = pathToFileURL(resolve(values.html)).href
const sizes = [[320, 568], [568, 320], [390, 844], [1366, 768]]
const seeds = [2704, 10937]
const stride = 15

// Read the final nameplate geometry from actual canvas text draws, independently
// of the renderer's placement algorithm. Dimensions are in CSS pixels.
async function sample({ seeds, stride }) {
  await document.fonts.ready
  const paint = ctx.fillText
  const cards = []
  ctx.fillText = function (text, x, y, maxWidth) {
    if (names.includes(text)) {
      const size = Number(this.font.match(/([\d.]+)px/)[1])
      const width = (maxWidth ?? this.measureText(text).width) + 8
      if (![x, y, size, width].every(Number.isFinite) || size <= 0 || width <= 8) {
        throw new Error('Invalid bounds for ' + text)
      }
      cards.push({ text, x, y, rx: width / 2, ry: (size + 8) / 2 })
    }
    return paint.apply(this, arguments)
  }
  const intersects = (a, b) =>
    Math.abs(a.x - b.x) < a.rx + b.rx && Math.abs(a.y - b.y) < a.ry + b.ry
  try {
    return seeds.map(seed => {
      start(null)
      sim = makeSim(seed)
      const stats = { seed, frames: 0, labels: 0, occluded: 0, overlaps: 0, outside: 0 }
      for (let tick = 0; tick < 900; tick++) {
        if (tick % stride === 0) {
          cards.length = 0
          render()
          if (cards.length !== 4 || new Set(cards.map(c => c.text)).size !== 4) {
            throw new Error('Expected four distinct labels at seed ' + seed + ', tick ' + tick)
          }
          stats.frames++
          // Ignore extremities (wings, beaks, accessories) and tiny idle motion.
          const cores = sim.birds.map((_, i) => {
            const [x, y] = point(i)
            return { x, y, rx: 30 * scale, ry: 24 * scale }
          })
          for (const card of cards) {
            stats.labels++
            if (cores.some(bird => intersects(card, bird))) {
              stats.occluded++
              stats.firstOcclusion ??= tick
            }
            if (cards.some(other => other !== card && intersects(card, other))) stats.overlaps++
            const { x, y, rx, ry } = card
            if (x < rx || x + rx > w || y < ry || y + ry > h) stats.outside++
          }
        }
        advance(true)
      }
      return stats
    })
  } finally {
    ctx.fillText = paint
  }
}

const report = { suite: 'labels', stride, maxOcclusionRate: 0.01, samples: [] }
let browser
try {
  browser = await launchBrowser()
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.goto(url)
    for (const result of await page.evaluate(sample, { seeds, stride })) {
      report.samples.push({ viewport: width + 'x' + height, ...result })
    }
  }
} catch (error) {
  report.error = error.message
} finally {
  await browser?.close()
}
for (const key of ['frames', 'labels', 'occluded', 'overlaps', 'outside']) {
  report[key] = report.samples.reduce((sum, row) => sum + row[key], 0)
}
report.occlusionRate = report.labels ? report.occluded / report.labels : null
report.pass = !report.error && report.frames === sizes.length * seeds.length * 900 / stride &&
  report.occlusionRate < report.maxOcclusionRate && !report.overlaps && !report.outside
if (values.out) {
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(values.out, JSON.stringify(report, null, 2) + '\n')
}
console.log(JSON.stringify(report))
if (!report.pass) process.exitCode = 1
