// node eval/daily-sim.mjs [--quick] [--html index.html] [--out results.json]
// Read only trusted pages. All strategies share the same daily fixtures.
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values:{html, out, quick} } = parseArgs({ options:{
  html:{type:'string'}, out:{type:'string'}, quick:{type:'boolean'}
} })
const days = quick ? 48 : 365
const tiers = [0,240,320,400,500]
const round = x => +x.toFixed(2)

function fixtures({dailyDay,dailySeed,dailyMedal}) {
  // Beijing midnight, with a year rollover and a leap day.
  for (const [before,after] of [['2025-12-31','2026-01-01'],['2028-02-28','2028-02-29'],['2028-02-29','2028-03-01']]) {
    const midnight = Date.parse(after+'T00:00:00+08:00')
    assert.equal(dailyDay(midnight-1),before)
    assert.equal(dailyDay(midnight),after)
  }
  for (const day of [undefined,null,[],0,'','0000-01-01','2026-2-01','2026-02-29','2026-04-31',
    '1900-02-29','2026-01-00','2026-13-01',' 2026-03-01','2026-01-01T00:00:00Z']) assert.equal(dailySeed(day),0)
  assert.equal(dailySeed('2028-02-29'),4001080351)
  assert.equal(dailySeed('2026-12-12'),2674131842)
  const titles = tiers.map(dailyMedal)
  assert.equal(new Set(titles).size,tiers.length)
  for (let i=0; i<tiers.length; i++) {
    assert.ok(typeof titles[i] === 'string' && titles[i].length > 0)
    assert.equal(dailyMedal((tiers[i+1] ?? 1021)-1),titles[i])
  }
  return titles
}

// Sort three independent attempts, then add the mandatory spacing. The RNG is
// separate from the match seed and blind to who holds the fry.
function blind(i) {
  let x = Math.imul(i+1,0x9e3779b9)
  return Array.from({length:3},()=>{
    x ^= x<<13; x ^= x>>>17; x ^= x<<5
    return Math.floor((x>>>0)/4294967296*720)
  }).sort((a,b)=>a-b).map((t,j)=>t+90*j)
}

function timed(s, index, age) {
  // Reserve a sprint for the final 0.7 seconds. In earlier windows, close in
  // on a nearby rival shortly after a steal, or use the sprint by the deadline.
  if (index===2) return s.tick >= 858
  if (s.tick >= [330,660][index]) return true
  if (s.tick < [120,420][index] || s.owner<=0 || age>36) return false
  const me=s.birds[0], rival=s.birds[s.owner]
  return Math.hypot(me.x-rival.x,me.y-rival.y)<170
}

function play(engine, seed, plan) {
  const sim = engine.makeSim(seed), actions=[]
  let hold=0, age=0
  for (let t=0; t<900; t++) {
    const prev=sim.owner, j=actions.length
    const press = j<3 && (plan ? plan[j]===t : timed(sim,j,age))
    if (press) actions.push(t)
    sim.step(press?0:-1)
    age = prev===sim.owner ? age+1 : 1
    if (sim.owner===0) hold++
  }
  assert.equal(sim.tick,900)
  assert.equal(sim.birds[0].hold,hold)
  assert.ok(sim.owner>=0 && sim.owner<4)
  assert.equal(actions.length,plan?.length ?? 3)
  assert.ok(actions.every((t,i)=>!i || t-actions[i-1]>=90))
  const won=sim.owner===0, score=engine.dailyScore(sim)
  assert.equal(score,hold+(won?120:0))
  return { score, won, hold, actions, medal:engine.dailyMedal(score) }
}

function summarize(rows, titles) {
  const scores=rows.map(r=>r.score).sort((a,b)=>a-b)
  const average = key => round(rows.reduce((n,r)=>n+r[key],0)/days)
  const medals = Object.fromEntries(titles.map(t=>[t,rows.filter(r=>r.medal===t).length]))
  return { mean:average('score'), meanHold:average('hold'), wins:rows.filter(r=>r.won).length,
    p10:scores[Math.floor(days*.1)], median:scores[Math.floor(days*.5)], p90:scores[Math.floor(days*.9)], medals }
}

function evaluate(engine) {
  const titles = fixtures(engine)
  const rows = {idle:[],fixed:[],blind:[],fixedLate:[],timed:[]}, seeds = new Set()
  const date = i => new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)
  for (let i=0; i<days; i++) {
    const day=date(i), seed=engine.dailySeed(day)
    assert.ok(Number.isInteger(seed) && seed>0 && seed<=0xffffffff && !seeds.has(seed),day)
    seeds.add(seed)
    // fixedLate shares the timed strategy's last sprint, isolating earlier decisions.
    const plans = {idle:[], fixed:[180,450,720], blind:blind(i), fixedLate:[120,420,858], timed:null}
    for (const [key,plan] of Object.entries(plans)) {
      const run = play(engine,seed,plan)
      rows[key].push(run)
      if (key==='timed') assert.deepEqual(play(engine,engine.dailySeed(day),run.actions),run,'Replay '+day)
    }
  }
  const stats = Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,summarize(v,titles)]))
  const better = key => rows.timed.filter((r,i)=>r.score>rows[key][i].score).length
  const paired = { aboveBlind:better('blind'), aboveFixed:better('fixed'), aboveFixedLate:better('fixedLate'), aboveIdle:better('idle') }
  const top = titles.at(-1)
  // Broad regression limits. A strategy should improve scores without making
  // every close race predictable or handing out the top badge automatically.
  const checks = {
    fixedHelps:stats.fixed.mean>stats.idle.mean+35,
    timedHelps:stats.timed.mean>stats.blind.mean+45 && stats.timed.mean>stats.fixed.mean+35,
    earlyDecisionsMatter:stats.timed.meanHold>stats.fixedLate.meanHold+18 && paired.aboveFixedLate>days*.5,
    pairedAdvantage:paired.aboveBlind>=days*.60 && paired.aboveFixed>=days*.55,
    contested:stats.timed.wins>=days*.55 && stats.timed.wins<days && stats.idle.wins<days*.5,
    medalSpread:titles.every(t=>Object.values(stats).some(s=>s.medals[t]>0)) &&
      stats.timed.medals[top]>stats.blind.medals[top] && stats.timed.medals[top]<=days*.30
  }
  return { supported:true, passed:Object.values(checks).every(Boolean), days, start:date(0), end:date(days-1),
    uniqueSeeds:seeds.size, replayPairs:days, thresholds:tiers, stats, paired, checks }
}

function run() {
  const text=readFileSync(html ?? new URL('../index.html',import.meta.url),'utf8')
  if (!/\bfunction dailySeed\b/.test(text)) return {supported:false,passed:false,reason:'该页面不支持每日挑战'}
  const functions=['makeSim','dailyDay','dailySeed','dailyScore','dailyMedal']
  const bodies=functions.map(name=>{
    const source=text.match(new RegExp('^([ \\t]*)function '+name+'\\([\\s\\S]*?^\\1\\}','m'))?.[0]
    if (!source) throw Error('无法提取 '+name)
    return source
  })
  const engine=new Function('"use strict";\n'+bodies.join('\n')+'\nreturn {'+functions.join(',')+'}')()
  return evaluate(engine)
}

try {
  const report=run()
  if (out) {
    mkdirSync(dirname(out),{recursive:true})
    writeFileSync(out,JSON.stringify(report,null,2)+'\n')
  }
  console.log(JSON.stringify(report))
  if (!report.passed) process.exitCode=1
} catch (error) {
  console.error(error.message)
  process.exitCode=2
}
