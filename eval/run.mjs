import { spawnSync, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { values: { baseline, quick, 'video-out': video } } = parseArgs({ options: {
  baseline: { type: 'boolean' }, quick: { type: 'boolean' }, 'video-out': { type: 'string' }
} })
if (quick && video) throw Error('Quick runs skip video recording.')
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const ref = 'a9d9f9023b4400e1fc6a4d6ea18eb74ede5b14a7'
const dir = join('artifacts', (baseline ? 'baseline' : 'current') + (quick ? '-quick' : ''))
mkdirSync(dir, { recursive: true })
if (baseline) {
  for (const file of ['index.html', 'replay.html']) {
    const bytes = execFileSync('git', ['show', ref + ':' + file])
    writeFileSync(join(dir, file), bytes)
  }
}
const html = baseline ? join(dir, 'index.html') : 'index.html'
const summary = {
  version: baseline ? ref : 'working tree',
  htmlSha256: createHash('sha256').update(readFileSync(html, 'utf8').replaceAll('\r\n','\n')).digest('hex'),
  mode: quick ? 'quick' : 'full', node: process.version, platform: process.platform, results: {}
}
const suites = ['simulation', 'play', 'layout', 'labels']
if (!baseline) suites.push('party-sim', 'party-play', 'daily-sim', 'daily-play', 'social')
const social = ['board','rooms','persona','poster','collection','wardrobe']
if (!baseline) suites.push(...social)
if (!quick) suites.push('media')
if (!quick && !baseline) suites.push('party-media', 'daily-media')
if (!baseline) suites.unshift('vendor','sync-replay')
for (const suite of suites) {
  const path = join(dir, suite + '.json')
  const checkOnly = ['vendor','sync-replay'].includes(suite)
  const args = checkOnly ? ['--check'] : ['--html', html, '--out', path]
  if ((suite === 'simulation' || suite.endsWith('-sim') || social.includes(suite)) && quick) args.push('--quick')
  if (suite === 'party-media') args.push('--party')
  if (suite === 'daily-media') args.push('--daily')
  if (suite === 'media' && video) args.push('--video-out', video)
  console.log('\n▶ ' + suite)
  const script = suite.endsWith('-media') ? 'media' : suite
  const { status, error, stdout, stderr } = spawnSync(process.execPath, ['eval/'+script+'.mjs', ...args],
    { encoding: 'utf8', timeout: 300000, windowsHide: true })
  if (error) console.error(error.message)
  if (stderr) console.error(stderr.trim())
  if (status !== 0 || suite === 'simulation') console.log(stdout.trim().slice(0, 2200))
  const pass = status === 0
  summary.results[suite] = pass
  if (!pass) process.exitCode = 1
  console.log(pass ? 'PASS' : 'FAIL', suite, checkOnly ? '' : path)
}
if (createHash('sha256').update(readFileSync(html, 'utf8').replaceAll('\r\n','\n')).digest('hex') !== summary.htmlSha256) {
  console.error('Game changed during evaluation. Rerun before publishing.')
  process.exitCode = 1
  summary.results.unchanged = false
}
summary.pass = Object.values(summary.results).every(Boolean)
writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary, null, 2)+'\n')
console.log('\n' + (summary.pass ? 'PASS' : 'FAIL'), summary.mode, dir)
