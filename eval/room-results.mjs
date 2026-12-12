// Verify 4.0 against the exact 3.0 input and results. Run after npm test and the opt-in live smoke.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync,writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const hash=source=>createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex')
const commit='87bc7cf549b6d26b1135f9428af49e644e6eddfb'
const previous=JSON.parse(read('eval/results-3.json'))
const old=execFileSync('git',['show',commit+':index.html'],{encoding:'utf8'})
assert.equal(hash(old),previous.run.htmlSha256)
const data=key=>JSON.parse(read('artifacts/current/'+key+'.json'))
const run=data('summary')
assert.equal(run.mode,'full')
assert.equal(run.pass,true)
assert.equal(run.htmlSha256,hash(read('index.html')))
const suites={}
const names=['simulation','play','layout','labels','party-sim','party-play','daily-sim','daily-play',
  'social','board','rooms','persona','poster','collection','wardrobe','media','party-media','daily-media']
for(const name of ['vendor','sync-replay',...names])assert.equal(run.results[name],true,name)
for(const name of names){
  const result=suites[name]=data(name)
  assert.equal(result.pass??result.ok??result.passed,true,name)
}
const unchanged=['simulation','party-sim','daily-sim','labels']
for(const name of unchanged)assert.deepEqual(suites[name],previous.suites[name],name+' differs from 3.0')
for(const [key,count] of Object.entries({play:12,'party-play':19,'daily-play':9,social:7,poster:8})){
  assert.equal(suites[key].passed,count)
  assert.equal(suites[key].checks.length,count)
}
assert.equal(suites.layout.passed,120)
assert.equal(suites['daily-media'].daily.score,332)
assert.equal(suites['party-media'].png.rows,12)
assert.equal(suites.rooms.checks.length,18)
assert.ok(suites.rooms.checks.includes('retry-after-failure-preserves-pending-score'))
assert.ok(suites.rooms.checks.includes('same-tab-deep-links'))
assert.equal(suites.wardrobe.checks.length,7)
assert.equal(suites.rooms.sourceSha256,run.htmlSha256)
assert.equal(suites.persona.samples,1024)
assert.equal(Object.keys(suites.persona.targeted).length,14)
assert.equal(suites.board.messages,960)
assert.equal(suites.collection.reloads,10000)
assert.ok(suites.poster.checks.every(check=>check.detail.replayed))
const online=JSON.parse(read('artifacts/online4-final.json'))
assert.equal(online.transport,'WebRTC + PeerJS')
assert.equal(online.checks.length,10)
assert.equal(online.pass,true)
assert.equal(online.sourceSha256,run.htmlSha256)
const baseline={commit,htmlSha256:hash(old),unchanged}
const output='artifacts/results-4.json'
writeFileSync(output,JSON.stringify({baseline,run,suites,online},null,2)+'\n')
console.log(output,run.htmlSha256)
for(const mode of ['media','party-media','daily-media']){
  const v=suites[mode].video
  console.log(mode,v.format,v.seconds,v.decodedFrames,v.audioSeconds,v.reportMeanError)
}
