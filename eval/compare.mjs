// Build a compact, shareable comparison. Detailed failures remain in artifacts/.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
function collect(dir) {
  const load = file => JSON.parse(readFileSync('artifacts/' + dir + '/' + file + '.json','utf8'))
  const run = load('summary'), sim = load('simulation'), play = load('play')
  const layout = load('layout'), labels = load('labels'), media = load('media')
  assert.equal(run.mode, 'full')
  for (const data of [layout, labels]) assert.equal(data.error, undefined)
  assert.equal(sim.games, 2048)
  assert.ok(media.video && media.png)
  assert.equal(layout.states, 108)
  assert.equal(play.checks.length, 12)
  assert.equal(labels.labels, 1920)
  return {
    ...run, browser: play.browser, simulation: sim,
    play: Object.fromEntries(play.checks.map(c => [c.name, c.pass])),
    layout: { viewports: layout.viewports, states: layout.states, passed: layout.passed,
      failedByPhase: Object.fromEntries(['start','play','result'].map(phase =>
        [phase, layout.failures.filter(f => f.phase === phase).length])) },
    labels, media
  }
}
const baseline = collect('baseline'), current = collect('current')
assert.ok(current.pass, 'Run the complete suite successfully before reporting')
assert.equal(current.browser, baseline.browser, 'Use the same browser for both runs')
assert.equal(current.simulation.seedPlan, baseline.simulation.seedPlan)
const result = { baseline, current }
writeFileSync('artifacts/comparison.json', JSON.stringify(result, null, 2)+'\n')
console.table(Object.entries(result).map(([version, r]) => ({
  version, burstPct: r.simulation.effects.burst.boostedPct, play: Object.values(r.play).filter(Boolean).length,
  layout: r.layout.passed, occluded: r.labels.occluded, audioSeconds: r.media.video.audioSeconds,
  videoSeconds: r.media.video.seconds
})))
