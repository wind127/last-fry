// node eval/simulation.mjs [--quick] [--html index.html] [--out report.json]
// Only run against trusted local HTML. The simulator itself is executable code.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';

const { values: { quick, html, out } } = parseArgs({ options: {
  quick: { type: 'boolean' }, html: { type: 'string' }, out: { type: 'string' }
} });
const games = quick ? 256 : 2048;
const pairs = quick ? 128 : 512;
const percent = (n, total) => +(100 * n / total).toFixed(2);
const seedAt = i => Math.imul(i, 0x9e3779b9) >>> 0;

function loadGame() {
  const text = readFileSync(html ?? new URL('../index.html', import.meta.url), 'utf8');
  // The function's closing brace is at the same indentation as its declaration.
  const source = text.match(/^([ \t]*)function makeSim\s*\(seed\)\s*\{[\s\S]*?^\1\}/m)?.[0];
  const gap = Number(text.match(/\bBOOST_GAP\s*=\s*(\d+)\b/)?.[1]
    ?? text.match(/sim\.tick\s*-\s*f\s*<\s*(\d+)/)?.[1]);
  if (!source || !Number.isInteger(gap) || gap <= 0) throw Error('无法提取 makeSim 或冲刺冷却帧数');
  return {
    makeSim: new Function('"use strict";\n' + source + '\nreturn makeSim;')(),
    sha256: createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex'),
    gap
  };
}

// Count possession and steals independently from observed changes, every frame.
function play(makeSim, seed, actions = [], compare = false) {
  const sim = makeSim(seed);
  const other = compare ? makeSim(seed) : null;
  const hold = [0,0,0,0], steals = [0,0,0,0];
  let first = -1, firstTick = 0, lastTick = 0, owner450, nextAction = 0;
  function fail(msg) {
    throw Error(msg + ' seed=' + seed + ' tick=' + sim.tick + ' actions=' + JSON.stringify(actions));
  }
  if (sim.tick !== 0 || sim.owner !== -1 || sim.birds.length !== 4) fail('初始状态异常');
  for (let t = 0; t < 900; t++) {
    const input = actions[nextAction]?.[0] === t ? actions[nextAction++][1] : -1;
    const prev = sim.owner;
    sim.step(input);
    if (other) {
      other.step(input);
      if (JSON.stringify(other) !== JSON.stringify(sim)) fail('重放逐帧状态不一致');
    }
    const id = sim.owner;
    if (sim.tick !== t+1 || !Number.isInteger(id) || id < (firstTick ? 0 : -1) || id > 3
        || !Number.isInteger(sim.guard) || sim.guard < 0 || sim.birds.length !== 4) fail('比赛状态异常');
    if (prev !== id) {
      const b = sim.birds[id], from = sim.birds[prev];
      if (Math.hypot(b.x - (from?.x ?? 400), b.y - (from?.y ?? 200)) > (from ? 80 : 40)) fail('隔空转手');
      if (prev < 0) { first = id; firstTick = t+1; }
      else steals[id]++;
      lastTick = t+1;
    }
    if (id !== -1) hold[id]++;
    if (t+1 === 450) owner450 = id;
    for (let i = 0; i < 4; i++) {
      const b = sim.birds[i];
      if (!(b.x >= 0 && b.x <= 800 && b.y >= 0 && b.y <= 400)
          || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) fail('坐标或速度异常');
      if (b.hold !== hold[i] || b.steals !== steals[i] || !Number.isInteger(b.dash) || b.dash < 0)
        fail('持有、抢断或冲刺计数异常');
    }
  }
  if (sim.owner < 0 || nextAction !== actions.length) fail('终局无赢家或输入未消费');
  const final = JSON.stringify(sim);
  sim.step(0);
  if (JSON.stringify(sim) !== final) fail('终场后仍可行动');
  return { winner: sim.owner, first, firstTick, lastTick, owner450, hold, steals };
}

function evaluate({ makeSim, gap, sha256 }) {
  const wins = [0,0,0,0], firsts = [0,0,0,0], hist = {};
  let late = 0, inRange = 0, total = 0, slowest = 0;
  // Apply the current input gap only to new play. Never censor a saved replay.
  const scenarios = {
    mid: [420], late: [858], burst: [840,868,894], spaced: [678,768,858]
  };
  const effects = {};
  for (const [key, attempts] of Object.entries(scenarios)) {
    const accepted = [];
    for (const t of attempts) if (!accepted.length || t - accepted.at(-1) >= gap) accepted.push(t);
    effects[key] = { attempts, accepted, measure: key === 'mid' ? 'owner450' : 'winner',
      base: 0, boosted: 0, gains: 0, losses: 0 };
  }
  // Each pair uses the same seed and the same target bird, rotating across seats.
  for (let i = 1; i <= games; i++) {
    const seed = seedAt(i), target = i % 4;
    const base = play(makeSim, seed);
    wins[base.winner]++;
    firsts[base.first]++;
    slowest = Math.max(slowest, base.firstTick);
    const n = base.steals.reduce((a,b) => a+b, 0);
    hist[n] = (hist[n] ?? 0) + 1;
    total += n;
    if (n >= 7 && n <= 13) inRange++;
    if (base.lastTick > 840) late++;
    if (i > pairs) continue;
    for (const e of Object.values(effects)) {
      const test = play(makeSim, seed, e.accepted.map(t => [t,target]));
      const before = base[e.measure] === target, after = test[e.measure] === target;
      if (before) e.base++;
      if (after) e.boosted++;
      if (!before && after) e.gains++;
      if (before && !after) e.losses++;
    }
  }
  for (const e of Object.values(effects)) {
    e.basePct = percent(e.base, pairs);
    e.boostedPct = percent(e.boosted, pairs);
    e.liftPp = percent(e.gains - e.losses, pairs);
  }

  // The public replay ends 0.1 s after the final steal. In the second archived
  // match applying the new cooldown would incorrectly change the winner to #1.
  const demo = play(makeSim, 2704, [], true);
  const legacy = play(makeSim, 1, [[840,1],[868,3],[894,0]], true);
  for (const seed of [0xffffffff, 0x80000000, seedAt(223)])
    play(makeSim, seed, [[0,0],[450,2],[899,3]], true);

  const winPct = wins.map(n => percent(n,games)), firstPct = firsts.map(n => percent(n,games));
  const pace = { stealsHistogram: hist, meanSteals: +(total/games).toFixed(3),
    within7to13Pct: percent(inRange,games), lastSecondChangePct: percent(late,games), slowestFirstTick: slowest };
  // About four binomial standard errors per seat, with extra margin for quick mode.
  const tolerance = quick ? 11 : 4;
  const checks = {
    fairWins: winPct.every(n => Math.abs(n-25) <= tolerance),
    fairFirsts: firstPct.every(n => Math.abs(n-25) <= tolerance),
    rhythm: pace.within7to13Pct >= 95 && slowest <= 120,
    lateDrama: pace.lastSecondChangePct >= 50 && pace.lastSecondChangePct <= 95,
    usefulMid: effects.mid.liftPp >= 20,
    usefulLate: effects.late.liftPp >= 20 && effects.late.boostedPct < 90,
    burstLimited: effects.burst.accepted.length === 1 && effects.burst.boostedPct < 90,
    spacedPlayable: effects.spaced.accepted.length === 3 && effects.spaced.boostedPct < 90,
    demoReplay: demo.winner === 1 && demo.lastTick === 894 && demo.hold.join() === '202,129,297,213',
    legacyReplay: legacy.winner === 3 && legacy.lastTick === 893 && legacy.hold.join() === '211,189,129,311'
  };
  return { passed: Object.values(checks).every(Boolean), checks, engineSha256: sha256,
    seedPlan: 'i=1..games, seed=Math.imul(i,0x9e3779b9)>>>0, first pairs target=i%4',
    games, wins, winPct, firsts, firstPct, pace, pairs, gapFrames: gap, effects,
    perFrameInvariants: true, deterministicReplayPairs: 5, demo, legacy };
}

try {
  const result = evaluate(loadGame());
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
  }
  console.log('基线', games, '局，胜率 (%)', result.winPct, '首抢率 (%)', result.firstPct);
  console.log('节奏', result.pace);
  console.log('配对样本', pairs, '冷却帧数', result.gapFrames, 'mid 看第 450 帧，其余看终场');
  for (const [key,e] of Object.entries(result.effects))
    console.log(key, e.accepted, e.basePct + '% → ' + e.boostedPct + '%', '净增', e.liftPp, '个百分点');
  const failed = Object.keys(result.checks).filter(k => !result.checks[k]);
  console.log(result.passed ? 'PASS' : 'FAIL ' + failed.join(', '));
  if (!result.passed) process.exitCode = 1;
} catch (error) {
  console.error('ERROR', error.message);
  process.exitCode = 2;
}
