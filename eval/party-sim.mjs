// Run on a trusted game page. No browser, dependencies or separate engine copy.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values: { html, out, quick } } = parseArgs({ options: {
  html: { type: 'string' }, out: { type: 'string' }, quick: { type: 'boolean' }
} })
const games = quick ? 64 : 512
const seedAt = i => Math.imul(i, 0x9e3779b9) >>> 0
const round = n => +n.toFixed(3)

function measure(makePartySim, count) {
  const zeros = () => Array(count).fill(0)
  const wins = zeros(), firsts = zeros()
  let lastFirst = 0, turns = 0, inRange = 0, samples = 0, crowd = 0
  for (let i = 1; i <= games; i++) {
    const seed = seedAt(i), sim = makePartySim(seed, count, zeros())
    const holds = zeros(), steals = zeros()
    const fail = msg => { throw Error(msg + ' count=' + count + ' seed=' + seed + ' tick=' + sim.tick) }
    if (sim.tick !== 0 || sim.owner !== -1 || sim.birds.length !== count) fail('初始状态异常')
    let changes = 0
    for (let t = 1; t <= 900; t++) {
      const prev = sim.owner
      sim.step()
      const id = sim.owner
      if (sim.tick !== t || !Number.isInteger(id) || id >= count || id < (prev < 0 ? -1 : 0)) fail('持有人或帧号异常')
      if (prev !== id) {
        if (prev < 0) {
          firsts[id]++
          lastFirst = Math.max(lastFirst, t)
        } else {
          steals[id]++
          changes++
        }
        const from = sim.birds[prev], to = sim.birds[id]
        if (Math.hypot(to.x-(from?.x ?? 400), to.y-(from?.y ?? 200)) > (from ? 80 : 41)) fail('隔空抢断')
      }
      if (id >= 0) holds[id]++
      for (let k = 0; k < count; k++) {
        const b = sim.birds[k]
        if (!(b.x >= 0 && b.x <= 800 && b.y >= 0 && b.y <= 400)
            || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) fail('坐标或速度异常')
        if (b.hold !== holds[k] || b.steals !== steals[k]) fail('计分异常')
      }
      // One sample every half second after the opening rush, in simulation units.
      if (t >= 90 && t % 30 === 0) {
        let packed = false
        for (let j = 0; j < count; j++) for (let k = 0; k < j; k++) {
          const a = sim.birds[j], b = sim.birds[k]
          if ((a.x-b.x)**2 + (a.y-b.y)**2 < 34**2) packed = true
        }
        samples++
        if (packed) crowd++
      }
    }
    if (sim.owner < 0) fail('终场无赢家')
    const final = JSON.stringify(sim)
    sim.step(0)
    if (JSON.stringify(sim) !== final) fail('终场未冻结')
    wins[sim.owner]++
    turns += changes
    if (changes >= 7 && changes <= 13) inRange++
  }
  // Fair seats have binomial marginal counts. Check both first grabs and wins.
  const expected = games/count, sd = Math.sqrt(expected * (1-1/count))
  const maxZ = Math.max(...wins.concat(firsts).map(n => Math.abs(n-expected)/sd))
  const fair = maxZ <= 4.5 && (quick || Math.min(...wins,...firsts) > 0)
  const passed = fair && lastFirst <= 120 && inRange >= .95*games && crowd <= .05*samples
  return { count, passed, wins, firsts, maxZ: round(maxZ), lastFirst, avgSteals: round(turns/games),
    between7and13Pct: round(100*inRange/games), crowdedSamplePct: round(100*crowd/samples) }
}

function replay(makePartySim, makeSim, count, classic = false) {
  const styles = Array.from({length:count}, (_,i)=>classic ? 0 : (i+1)%4)
  const seed = classic ? 2704 : seedAt(count)
  const a = makePartySim(seed, count, styles)
  const b = classic ? makeSim(seed) : makePartySim(seed, count, styles.slice())
  for (let t = 0; t < 900; t++) {
    const action = t === 0 ? count-1 : t === 420 ? 0 : t === 858 ? count-1 : -1
    a.step(action)
    b.step(action)
    if (JSON.stringify(a) !== JSON.stringify(b)) throw Error('逐帧回放不一致 count=' + count + ' tick=' + (t+1))
    if (!t && !(a.birds[count-1].dash > 0)) throw Error('末位选手未响应冲刺 count=' + count)
  }
  if (!(a.owner >= 0 && a.owner < count && a.tick === 900)) throw Error('回放终局异常')
}

// Counterfactual skill test. Change only the first grabber's skill, preserving
// seed, opponents and position. Compare the phase each ability actually targets.
function skills(makePartySim) {
  const pairs = quick ? 16 : 128
  let earlier = 0, travel = 0, escape = 0, extra = 0
  const advance = s => { while (s.tick < 120 && s.owner < 0) s.step() }
  function distance(s, id) {
    let total = 0
    for (let t = 0; t < 12; t++) {
      const b = s.birds[id], x = b.x, y = b.y
      s.step()
      total += Math.hypot(b.x-x, b.y-y)
    }
    return total
  }
  for (let i = 1; i <= pairs; i++) {
    const seed = seedAt(i), base = makePartySim(seed, 6, Array(6).fill(0))
    advance(base)
    const id = base.owner
    const variant = type => makePartySim(seed, 6, Array.from({length:6}, (_,k)=>k === id ? type : 0))
    const fast = variant(1), runner = variant(2)
    advance(fast)
    advance(runner)
    if (runner.owner !== id || runner.tick !== base.tick) throw Error('逃跑型改变开局 seed=' + seed)
    if (fast.owner === id) earlier += base.tick - fast.tick
    travel += distance(base,id)
    escape += distance(runner,id)
    const normal = variant(0), dash = variant(3)
    normal.step(id)
    dash.step(id)
    extra += dash.birds[id].dash - normal.birds[id].dash
  }
  const earlierFrames = round(earlier/pairs), travelGainPct = round(100*(escape/travel-1)), extraDashFrames = extra/pairs
  return { pairs, count: 6, earlierFrames, travelGainPct, extraDashFrames,
    passed: earlierFrames > .25 && earlierFrames < 6 && travelGainPct > 1 && travelGainPct < 12 && extraDashFrames === 4 }
}

function evaluate() {
  const text = readFileSync(html ?? new URL('../index.html', import.meta.url), 'utf8')
  if (!/\bfunction makePartySim\b/.test(text)) return { supported:false, passed:false, reason:'该页面不支持多人引擎' }
  const classic = text.match(/^([ \t]*)function makeSim\([\s\S]*?^\1\}/m)?.[0]
  const party = text.match(/^([ \t]*)function makePartySim\([\s\S]*?^\1\}/m)?.[0]
  if (!classic || !party) throw Error('无法从页面提取引擎')
  const { makeSim, makePartySim } = new Function('"use strict";\n' + classic + '\n' + party + '\nreturn {makeSim,makePartySim}')()
  const seats = []
  for (let n = 2; n <= 12; n++) {
    seats.push(measure(makePartySim,n))
    replay(makePartySim,makeSim,n)
  }
  replay(makePartySim,makeSim,4,true)
  const effects = skills(makePartySim)
  return { supported:true, passed:seats.every(s=>s.passed) && effects.passed,
    gamesPerCount:games, seeds:'Math.imul(i,0x9e3779b9)>>>0 for i=1..gamesPerCount',
    seats, mixedReplays:11, classic4Compatible:true, effects }
}

try {
  const result = evaluate()
  if (out) {
    mkdirSync(dirname(out), { recursive:true })
    writeFileSync(out,JSON.stringify(result,null,2)+'\n')
  }
  if (result.supported) {
    console.table(result.seats.map(({wins,firsts,...rest})=>rest))
    console.log('每种人数样本',games,'技能配对结果',result.effects)
  }
  console.log(!result.supported ? result.reason : result.passed ? 'PASS' : 'FAIL')
  if (!result.passed) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
