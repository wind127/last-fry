// node eval/collection.mjs [--html index.html] [--out report.json] [--quick]
// Evaluate trusted local game code. No DOM, browser storage or network.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values: { html, out, quick } } = parseArgs({ options: {
  html: { type:'string' }, out: { type:'string' }, quick: { type:'boolean' }
} })
const games = quick ? 100 : 10000

function checkSaves({ missions, normalizeAlbum: normalize, earnAlbum: earn }) {
  const initial = normalize(null)
  assert.deepEqual(initial, { games:0, skin:0, skins:[0], types:[], redBest:0, boosts:0, crew:0, variety:0, fans:0 })
  const bad = [undefined, '', true, -1, [], [1,2,3], { skin:3, skins:[0,3,3,7], types:['fan'] },
    Object.create({games:8, boosts:24, types:['rush']}),
    { games:'5', redBest:Infinity, boosts:2.5, crew:-3, fans:NaN, types:{}, variety:66 },
    { games:Number.MAX_SAFE_INTEGER, skin:6, skins:[6], boosts:1e10, types:Array(10000).fill('watch') }]
  for (const row of bad) assert.deepEqual(normalize(row), initial)
  const mixed = { games:4, redBest:1021, boosts:12, crew:99, fans:4, variety:14,
    types:['watch', 'watch', null, 'arbitrary', {}, 'save'], skin:3, skins:[9], names:['test'], history:[{}] }
  const clean = normalize(mixed)
  assert.deepEqual(clean, { games:4, skin:3, skins:[0,1,3], types:['watch','save'],
    redBest:0, boosts:12, crew:2, variety:2, fans:0 })
  assert.deepEqual(normalize({ ...mixed, skin:5 }), { ...clean, skin:0 })
  assert.deepEqual(normalize(clean), clean)
  assert.notEqual(normalize(clean).types, clean.types)
  assert.notEqual(normalize(clean).skins, clean.skins)
  assert.deepEqual(earn(clean, { n:['a','b'], a:[] }, { tick:899 }, 'fan'), clean)
  const end = { tick:900, owner:0, birds:[{hold:200}] }
  const clip = { n:['a','b','c','d'], a:[[30,0],[120,0],[310,0]] }
  for (const v of [1,2,3,4]) {
    const a = earn(null, { ...clip, v }, end, 'watch')
    assert.equal(a.redBest, v>=3 ? 320 : 0)
    assert.equal(a.skins.includes(2), v>=3)
    assert.equal(a.fans, 1)
  }
  const capped = earn({games:9999999, boosts:29999997}, clip, end, 'watch')
  assert.equal(capped.games, 9999999)
  assert.equal(capped.boosts, capped.games*3)
  assert.deepEqual(normalize(capped), capped)
  assert.deepEqual(missions.map(m => [m.key,m.goal]),
    [['games',1],['redBest',320],['boosts',12],['crew',6],['variety',5],['fans',3]])
  for (const {name,desc} of missions)
    assert.ok(name.length>0 && [...name].length<=6 && desc.length>0 && [...desc].length<=15)
  return bad.length + 2
}

// Four modes with changing seeds, cooldown-safe controls and synthetic names.
function fixture(i, dailySeed) {
  const v = i%4+1, solo = v>=3, count = v===2 ? 2+i%11 : 4
  const plans = [[], [200], [640], [0,95,190], [150,445,825], [110,380,858], [320,603]]
  const plan = plans[i%plans.length]
  const a = plan.map((t,j)=>[t, solo ? 0 : (i%3 ? i+j : 0)%count])
  const n = Array.from({length:count},(_,j)=>'海鸥'+j)
  const s = Math.imul(i+1,0x9e3779b9)>>>0
  if (v===3) {
    const d = new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)
    return {v,n,a,d,s:dailySeed(d)}
  }
  return v===1 ? {n,a,s} : {v,n,a,s}
}

function evaluate(engine) {
  const malformedCases = checkSaves(engine)
  const { makePartySim, dailySeed, gullPersonality, normalizeAlbum, earnAlbum } = engine
  const unlocked = {}, types = new Set(), expected = [0]
  let album = normalizeAlbum(null), boosts = 0, crew = 0, redBest = 0, fans = 0, maxBytes = 0
  for (let i=0; i<games; i++) {
    const match = fixture(i,dailySeed)
    const sim = makePartySim(match.s,match.n.length)
    let press = 0
    for (let t=0; t<900; t++) sim.step(match.a[press]?.[0]===t ? match.a[press++][1] : -1)
    const persona = gullPersonality(match)
    const prior = JSON.stringify(album)
    const next = earnAlbum(album,match,sim,persona)
    assert.equal(JSON.stringify(album),prior,'Previous save mutated')
    assert.equal(next.skin,album.skin,'Equipped skin changed unexpectedly')
    boosts += match.a.length
    crew = Math.max(crew,match.n.length)
    fans = Math.max(fans,new Set(match.a.map(m=>m[1])).size)
    if (match.v>=3) redBest = Math.max(redBest,sim.birds[0].hold+(sim.owner===0?120:0))
    types.add(persona.id)
    const progress = [true,redBest>=320,boosts>=12,crew>=6,types.size>=5,fans>=3]
    progress.forEach((earned,j)=>{
      if (earned && !expected.includes(j+1)) {
        expected.push(j+1)
        unlocked[j+1] = i+1
      }
    })
    assert.deepEqual(next, {games:i+1, skin:album.skin, skins:expected.sort((a,b)=>a-b),
      types:[...types], variety:types.size, boosts, crew, fans, redBest})
    // Equip a different earned item and reload after every round.
    const bytes = JSON.stringify({...next,skin:next.skins[i%next.skins.length]})
    maxBytes = Math.max(maxBytes,Buffer.byteLength(bytes))
    album = normalizeAlbum(JSON.parse(bytes))
    assert.equal(JSON.stringify(album),bytes,'Reload changed the collection')
  }
  assert.deepEqual(album.skins,[0,1,2,3,4,5,6])
  assert.ok(maxBytes<=512,'The collection must not grow with match history')
  return { supported:true, pass:true, games, reloads:games, unlocked, maxBytes, malformedCases,
    types:album.types.length, boosts, crew, fans, redBest }
}

function run() {
  const text = readFileSync(html ?? new URL('../index.html',import.meta.url),'utf8')
  if (!/\bfunction earnAlbum\b/.test(text)) return { supported:false, pass:false, reason:'该页面不支持外观收藏' }
  const names = ['dailySeed','makeSim','makePartySim','dailyScore','gullPersonality','normalizeAlbum','earnAlbum']
  const missions = text.match(/^[ \t]*const missions\s*=\s*\[[\s\S]*?^[ \t]*\];?/m)?.[0]
  if (!missions) throw Error('无法提取 missions')
  const bodies = names.map(name=>{
    const source = text.match(new RegExp('^([ \\t]*)function '+name+'\\([\\s\\S]*?^\\1\\}','m'))?.[0]
    if (!source) throw Error('无法提取 '+name)
    return source
  })
  return evaluate(new Function('"use strict";\n'+missions+'\n'+bodies.join('\n')+'\nreturn {missions,'+names.join(',')+'}')())
}

let result
try { result=run() }
catch (e) { result={pass:false, error:e.message}; process.exitCode=2 }
if (out) {
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if (!result.pass && !process.exitCode) process.exitCode=1
