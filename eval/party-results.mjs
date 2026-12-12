// Archive a full run only if the measured file is still the game being shipped.
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const hash = text => createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const read = path => readFileSync(path,'utf8')
const historical = JSON.parse(read('eval/results.json')).current
const previous = 'd940eb414f5d5edc4f7dfc76b64adc0ed95a7d6f'
const html = execFileSync('git',['show',previous+':index.html'],{encoding:'utf8'})
assert.equal(hash(html), historical.htmlSha256)
assert(!html.includes('function makePartySim('))
const data = key => JSON.parse(read('artifacts/current/'+key+'.json'))
const run = data('summary')
assert(run.pass && run.mode==='full', 'Run npm test first')
assert.equal(run.htmlSha256,hash(read('index.html')))
const suites = Object.fromEntries(['simulation','play','layout','labels','party-sim','party-play','media','party-media'].map(key=>{
  assert.equal(run.results[key],true)
  return [key,data(key)]
}))
assert(suites['party-sim'].passed && suites['party-sim'].gamesPerCount===512)
assert(suites['party-play'].pass && suites['party-play'].passed===19)
assert(suites.play.pass && suites.layout.states===108 && suites.layout.pass && suites.labels.pass)
assert(suites.media.ok && suites['party-media'].ok && suites['party-media'].png.rows===12)
const baseline = {commit:previous,htmlSha256:hash(html),partyEngine:false,classicChecks:historical.results}
const target = 'artifacts/results-2.json'
writeFileSync(target,JSON.stringify({baseline,run,suites},null,2)+'\n')
console.log('Saved',target,run.htmlSha256)
