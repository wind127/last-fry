// Check the same classic fixtures and the new challenges against the measured release.
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync,writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read = name=>readFileSync(name,'utf8')
const hash = s=>createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex')
const previous=JSON.parse(read('eval/results-2.json'))
const commit='3b23b9aa98263ec432df17c832148c2634eae267'
const old=execFileSync('git',['show',commit+':index.html'],{encoding:'utf8'})
assert.equal(hash(old),previous.run.htmlSha256)
assert.equal(old.includes('function dailySeed('),false)
const data=name=>JSON.parse(read('artifacts/current/'+name+'.json'))
const run=data('summary')
assert(run.pass && run.mode==='full','Run npm test first')
assert.equal(hash(read('index.html')),run.htmlSha256)
assert.equal(run.results['sync-replay'],true)
const suites={}
for(const name of ['simulation','play','layout','labels','party-sim','party-play','daily-sim','daily-play','social','media','party-media','daily-media']){
  assert.equal(run.results[name],true,name)
  const result=suites[name]=data(name)
  assert.equal(result.pass??result.ok??result.passed,true,name)
}
for(const key of ['simulation','party-sim','labels'])assert.deepEqual(suites[key],previous.suites[key],key+' differs from 2.0')
assert.equal(suites.layout.passed,108)
for(const [key,n] of Object.entries({play:12,'party-play':19,'daily-play':9,social:7})){
  assert.equal(suites[key].passed,n)
  assert.equal(suites[key].checks.length,n)
}
assert.equal(suites['daily-sim'].uniqueSeeds,365)
assert.equal(suites['daily-sim'].replayPairs,365)
assert.equal(suites['daily-media'].daily.score,332)
assert.equal(suites['party-media'].png.rows,12)
const baseline={commit,htmlSha256:hash(old),daily:false,unchanged:['simulation','party-sim','labels']}
const output='artifacts/results-3.json'
writeFileSync(output,JSON.stringify({baseline,run,suites},null,2)+'\n')
console.log(output,run.htmlSha256)
for(const mode of ['media','party-media','daily-media']){
  const v=suites[mode].video
  console.log(mode,v.format,v.seconds,v.decodedFrames,v.audioSeconds,v.reportMeanError)
}
