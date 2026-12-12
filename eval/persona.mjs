// node eval/persona.mjs [--quick] [--html index.html] [--out result.json]
// Test the actual embedded scripts in a trusted local page, without a browser.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values:{ html, out, quick } } = parseArgs({ options:{
  html:{type:'string'}, out:{type:'string'}, quick:{type:'boolean'}
} })
const count = quick ? 32 : 256
const defaults = ['我不饿','你吃吧','我就尝尝','我在减肥']
const modes = ['classic','party','daily','room']

// Synthetic players, not estimates of real user frequencies. Draw timings
// independently of the simulation. Sorting before spacing preserves cooldowns.
function fixture(mode, i, dailySeed) {
  let x = Math.imul(i+1,0x9e3779b9)
  const rand = n => {
    x ^= x<<13; x ^= x>>>17; x ^= x<<5
    return Math.floor((x>>>0)/4294967296*n)
  }
  const n = mode==='party' ? 2+i%11 : 4
  const s = rand(0xffffffff)+1
  const k = [0,1,1,2,2,3,3,3,3,3][i%10]
  const solo = mode==='daily' || mode==='room', favorite = rand(n)
  const times = Array.from({length:k},()=>rand(900-90*(k-1))).sort((a,b)=>a-b)
  const a = times.map((t,j)=>[t+90*j, solo ? 0 : rand(2) ? favorite : rand(n)])
  if (mode==='party') return {v:2,n:Array.from({length:n},(_,j)=>'海鸥'+j),s,a,p:Array.from({length:n},()=>rand(4))}
  if (mode==='daily') {
    const d = new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)
    return {v:3,n:defaults,d,s:dailySeed(d),a}
  }
  return mode==='room' ? {v:4,n:defaults,s,a} : {n:defaults,s,a}
}

// Build an independent ownership timeline to verify the facts behind each
// result. Several traits may apply, so do not prescribe the tie-break order.
function verify(makePartySim, m, card) {
  assert.deepEqual(Object.keys(card).sort(),['evidence','id','line','title','trait'])
  for (const [key,max] of Object.entries({id:24,title:6,line:32,trait:12,evidence:26})) {
    const value=card[key]
    assert.ok(typeof value==='string' && value.trim() && Array.from(value).length<=max,key+' '+value)
  }
  assert.ok(Array.from(card.title).length>=2)
  const sim=makePartySim(m.s,m.n.length,m.p||[]), timeline=[sim.owner]
  const keys=new Map(m.a)
  for (let t=0;t<900;t++) {
    sim.step(keys.get(t)??-1)
    timeline.push(sim.owner)
  }
  const n=m.a.length, first=m.a[0]?.[0], last=m.a.at(-1)?.[0], target=m.a.at(-1)?.[1]
  const distinct=new Set(m.a.map(a=>a[1])).size
  const guards=m.a.filter(([t,id])=>timeline[t]===id).length
  const attacks=m.a.filter(([t,id])=>timeline[t]>=0 && timeline[t]!==id)
  const catches=attacks.filter(([t,id])=>timeline.slice(t+1,t+31).includes(id))
  const steals=timeline.filter((id,t)=>t>0 && timeline[t-1]>=0 && timeline[t-1]!==id).length
  const facts={
    watch:!n && card.evidence.includes('易手 '+steals+' 次'),
    share:distinct===3,
    buzzer:last>=840 && timeline[last]!==target && sim.owner===target,
    escort:guards>=2 && card.evidence.startsWith(guards+' 次'),
    rush:n===3 && last<300,
    wait:first>=600 && card.evidence.includes('第 '+(1+Math.floor(first/60))+' 秒'),
    save:n===1,
    return:catches.some(([t,id])=>timeline.slice(Math.max(0,t-61),t).includes(id)),
    launch:timeline[first]===-1,
    beat:n===3 && Math.abs((m.a[1][0]-first)-(last-m.a[1][0]))<18,
    fan:n>=2 && distinct===1 && ![3,4].includes(m.v) && card.evidence.includes('给了 '+(target+1)+' 号'),
    switch:guards>0 && attacks.length>0,
    catch:catches.length>=2 && card.evidence.startsWith(catches.length+' 次'),
    chase:n>0 && attacks.length===n
  }
  assert.equal(facts[card.id],true,JSON.stringify({m,card}))
}

function evaluate({gullPersonality: classify,makePartySim,dailySeed}) {
  const titles = new Map(), totals = {}, distribution = {}
  let active=0
  for (const mode of modes) {
    const group=distribution[mode]={}
    for (let i=0;i<count;i++) {
      const m=fixture(mode,i,dailySeed)
      const copy=structuredClone(m), card=classify(m)
      assert.deepEqual(m,copy,'Input was mutated')
      assert.deepEqual(classify(copy),card,'Non-reproducible result')
      verify(makePartySim,m,card)
      const {id,title}=card
      if (titles.has(id)) assert.equal(titles.get(id),title)
      titles.set(id,title)
      totals[id]=(totals[id]||0)+1
      group[id]=(group[id]||0)+1
      if (m.a.length) active++
    }
  }

  // Hold the seed fixed and vary the controls. Then hold the controls fixed
  // and vary the seed to check that the live situation also matters.
  const controlled={watch:[],save:[[300,0]],rush:[[0,0],[90,0],[180,0]],wait:[[660,0]],
    share:[[100,0],[300,1],[500,2]],buzzer:[[858,0]]}
  const observed=new Set()
  for (const [expected,a] of Object.entries(controlled)) {
    const m={n:defaults,s:2704,a}, card=classify(m)
    assert.equal(card.id,expected)
    verify(makePartySim,m,card)
    observed.add(card.id)
  }
  // Exercise every published type independently of the sampled distribution.
  const cases={
    watch:[1,[]],save:[1,[[10,0]]],wait:[1,[[660,0]]],rush:[1,[[0,0],[90,0],[180,0]]],
    share:[1,[[10,0],[125,1],[260,2]]],launch:[1,[[0,0],[550,1]]],
    escort:[1,[[100,0],[350,0],[600,0]]],return:[1,[[110,0],[390,1]]],
    fan:[1,[[110,0],[370,0]]],switch:[1,[[110,0],[370,0]],4],buzzer:[2,[[858,0]]],
    chase:[2,[[110,0],[390,1]]],catch:[2,[[110,0],[370,0]],4],beat:[3,[[100,0],[350,0],[600,0]]]
  }
  const targeted={}
  for(const [expected,[s,a,v]] of Object.entries(cases)){
    const m={s,n:defaults,a,...(v?{v}:{})},card=classify(m)
    assert.equal(card.id,expected)
    verify(makePartySim,m,card)
    targeted[expected]=card.title
  }
  const sameInputs={}
  for (let i=1;i<=count;i++) {
    const m={v:4,n:defaults,s:Math.imul(i,0x9e3779b9)>>>0,a:[[113,0],[365,0],[756,0]]}
    const card=classify(m)
    verify(makePartySim,m,card)
    sameInputs[card.id]=(sameInputs[card.id]||0)+1
  }
  const topActivePct=+(100*Math.max(...Object.entries(totals).filter(([k])=>k!=='watch').map(([,v])=>v))/active).toFixed(2)
  const checks={
    allReachable:new Set(Object.values(targeted)).size===14,
    variety:titles.size>=8 && new Set(titles.values()).size===titles.size,
    noDominantType:topActivePct<40,
    modeCoverage:modes.every(mode=>Object.keys(distribution[mode]).length>=5),
    situationMatters:Object.keys(sameInputs).length>=3,
    controlsMatter:observed.size===6
  }
  return {supported:true,pass:Object.values(checks).every(Boolean),samplesPerMode:count,samples:count*modes.length,
    distinct:titles.size,topActivePct,titles:Object.fromEntries(titles),totals,distribution,sameInputs,targeted,checks}
}

function run() {
  const page=readFileSync(html??new URL('../index.html',import.meta.url),'utf8')
  if (!/\bfunction gullPersonality\b/.test(page)) return {supported:false,pass:false,reason:'该页面不支持海鸥人格'}
  const names=['makeSim','makePartySim','dailySeed','gullPersonality']
  const functions=names.map(name=>{
    const source=page.match(new RegExp('^([ \\t]*)function '+name+'\\([\\s\\S]*?^\\1\\}','m'))?.[0]
    if (!source) throw Error('无法提取 '+name)
    return source
  })
  return evaluate(new Function('"use strict";\n'+functions.join('\n')+'\nreturn {'+names.join(',')+'}')())
}

let result
try { result=run() }
catch (error) { result={pass:false,error:error.message}; process.exitCode=2 }
if (out) {
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if (!result.pass && !process.exitCode) process.exitCode=1
