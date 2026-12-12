import { strict as assert } from 'node:assert'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { launchBrowser } from './browser.mjs'

const { values } = parseArgs({ options: { html: { type:'string', default:'index.html' }, out: { type:'string' } } })
const file = pathToFileURL(resolve(values.html))
const source = await readFile(file,'utf8')
const hosted = 'https://game.test/last-fry/'
const title = '今晚谁请奶茶🍟'
const result = { suite:'party-play', checks:[] }
const browser = await launchBrowser()
const page = await browser.newPage({ hasTouch:true, reducedMotion:'reduce', viewport:{width:320,height:568} })
page.setDefaultTimeout(10000)
// Full navigations also wait for large, self-contained replay documents.
page.setDefaultNavigationTimeout(30000)
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.route(/^https?:/, r => r.request().url() === hosted
  ? r.fulfill({ contentType:'text/html; charset=utf-8', body:source }) : r.abort())
await page.addInitScript(() => {
  // Control only the game's next frame. Keep the actual simulation, DOM and touch handlers.
  const raf = requestAnimationFrame.bind(window)
  let now = 1000, next
  window.requestAnimationFrame = cb => cb.name === 'frame' ? (next = cb, 1) : raf(cb)
  window.move = (ms=0) => next(now += ms)
  Object.defineProperty(navigator,'clipboard',{value:{ writeText:async url => { window.copied = url } }})
})
async function check(name, test) {
  errors.length = 0
  try {
    const detail = await test()
    assert.deepEqual(errors,[])
    result.checks.push({ name, pass:true, detail })
  } catch (error) {
    result.checks.push({ name, pass:false, error:error.message.slice(0,600), errors:[...errors] })
  }
}
const move = ms => page.evaluate(ms => window.move(ms),ms)
const snapshot = () => page.evaluate(() => ({ match,settings,duel,tick:sim.tick,winner:sim.owner,lastTick,
  scores:sim.birds.map(b=>[b.hold,b.steals]),report:document.querySelector('#report').ariaLabel }))

// Check geometry before automation can scroll the target into view.
async function inspect(phase, count) {
  return page.evaluate(async ({phase,count}) => {
    await document.fonts.ready
    const selectors = phase === 'home' ? ['#setup','#start','.tag'] :
      phase === 'play' ? ['#help','#sound','.key'] : ['#challenge','#highlight','#watch','#again','#share']
    const issues = [], regions = []
    for (const selector of selectors) {
      const nodes = document.querySelectorAll(selector)
      if (nodes.length !== (selector.startsWith('.') ? count : 1)) issues.push('count '+selector)
      nodes.forEach((node,i) => {
        const name = selector + (nodes.length > 1 ? i+1 : '')
        const r = node.getBoundingClientRect()
        if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1)
          issues.push('outside '+name)
        if (node.disabled || !node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
          issues.push('blocked '+name)
        if (selector.startsWith('.')) {
          // Emoji glyphs can exceed line-height but must stay inside the button.
          const label = node.querySelector('span'), range = document.createRange()
          range.selectNodeContents(label)
          const text = range.getBoundingClientRect()
          if (label.textContent !== names[i] || text.left < r.left-1 || text.right > r.right+1 ||
              text.top < r.top-1 || text.bottom > r.bottom+1) issues.push('label '+name)
        }
        for (const [other,b] of regions) if (Math.min(b.right,r.right)-Math.max(b.left,r.left)>1 &&
          Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1) issues.push('overlap '+other+'/'+name)
        regions.push([name,r])
      })
    }
    return issues.map(x=>phase+' '+x)
  },{phase,count})
}

async function configure(n) {
  await page.goto(hosted)
  await page.tap('#setup')
  const theme = 1+n%3
  await page.locator('#themes button').nth(theme).tap()
  await page.fill('#custom',title)
  await page.selectOption('#count',String(n))
  const players = Array.from({length:n},(_,i)=>'🍟参赛者'+String(i+1).padStart(2,'0'))
  const styles = players.map((_,i)=>i%4)
  await page.evaluate(({players,styles})=>{
    const entries = document.querySelectorAll('.member:not([hidden])')
    if (entries.length !== players.length) throw Error('wrong roster length')
    entries.forEach((row,i)=>{
      row.querySelector('input').value=players[i]
      const role=row.querySelector('select')
      role.value=styles[i]
      role.dispatchEvent(new Event('change',{bubbles:true}))
    })
  },{players,styles})
  await page.tap('#applyParty')
  assert.ok((await page.innerText('#hint')).includes(title))
  assert.deepEqual(await page.evaluate(()=>({names,settings})),{names:players,settings:{title,theme,styles}})
}
async function matrix(n) {
  await configure(n)
  const issues = await inspect('home',n)
  await page.tap('#start')
  await move(0)
  issues.push(...await inspect('play',n))
  await page.locator('.key').last().tap()
  await move(1500)
  await page.locator('.key').first().tap()
  await move(13500)
  const s = await snapshot()
  assert.deepEqual(s.match.a,[[0,n-1],[90,0]])
  assert.equal(s.tick,900)
  assert.equal(s.scores.length,n)
  assert.ok(s.report.includes(s.match.n[n-1]))
  issues.push(...await inspect('result',n))
  assert.deepEqual(issues,[])
}
async function highlight(s) {
  await page.tap('#highlight')
  await move(0)
  const start = Math.max(0,s.lastTick-90), end = Math.min(900,s.lastTick+36)
  assert.deepEqual(await page.evaluate(()=>[sim.tick,slow.turn,slow.end]),[start,s.lastTick,end])
  await move(1000)
  assert.equal((await snapshot()).tick,start+24)
  await move((end-start-24)*1000/24-1)
  assert.equal((await snapshot()).tick,end-1)
  assert.equal(await page.isVisible('#result'),false)
  await move(1)
  assert.equal(await page.isVisible('#result'),true)
  assert.deepEqual(await snapshot(),s)
  return [start,end]
}
async function sample() {
  await page.goto(new URL('replay.html',file).href)
  await page.tap('#start')
  await page.tap('#replayQuit')
  const original = await snapshot()
  assert.deepEqual([original.match.s,original.winner,original.lastTick],[2704,1,894])
  const late = await highlight(original)
  await page.tap('#challenge')
  await move(0)
  await move(14000)
  await page.locator('.key').first().tap()
  await move(1000)
  const changed = await snapshot()
  assert.deepEqual([changed.match.s,changed.match.a,changed.match.ref,changed.duel,changed.winner],[2704,[[840,0]],[],1,0])
  assert.match(await page.innerText('#notice'),/挑战成功/)
  const early = await highlight(changed)
  return {late,early}
}
async function roundtrip() {
  await configure(12)
  await page.tap('#start')
  await move(0)
  await page.locator('.key').last().tap()
  await move(15000)
  const before = await snapshot()
  await page.tap('#challenge')
  await move(0)
  await move(14300)
  await page.locator('.key').nth(10).tap()
  await move(700)
  const after = await snapshot()
  assert.deepEqual(after.match,{...before.match,a:[[858,10]],ref:[[0,11]]})
  assert.equal(after.duel,before.winner)
  await page.tap('#link')
  const link = await page.evaluate(()=>window.copied)
  assert.equal(link.split('#')[0],hosted)
  assert.match(link,/#m=[\w-]+$/)
  const download = page.waitForEvent('download')
  await page.tap('#share')
  const replay = await readFile(await (await download).path(),'utf8')
  for (const url of [link,'data:text/html;charset=utf-8,'+encodeURIComponent(replay)]) {
    await page.goto('about:blank')
    await page.goto(url)
    assert.equal(await page.locator('.tag:disabled').count(),12)
    await page.tap('#start')
    await page.tap('#replayQuit')
    assert.deepEqual(await snapshot(),after)
    await page.reload()
    await page.tap('#takeOn')
    const fresh = await snapshot()
    assert.deepEqual(fresh.match,{...after.match,ref:after.match.a,a:[]})
    assert.deepEqual(fresh.settings,after.settings)
    assert.equal(fresh.duel,after.winner)
    assert.equal(fresh.tick,0)
  }
  return {players:12,linkLength:link.length}
}
async function malformed() {
  const match = {v:2,n:['甲','乙'],p:[0,3],s:99,t:'测试',g:1,a:[]}
  const cases = [{v:3},{n:['甲'],p:[0]},{p:[4,0]},{p:[1]},{s:0},{g:8},{a:[[0,2]]},
    {a:[[0,0],[89,1]]},{ref:[[900,0]]},{t:'12345678901'},{n:Array(13).fill('甲'),p:Array(13).fill(1)}]
  for (const fields of cases) {
    const encoded = Buffer.from(JSON.stringify({...match,...fields})).toString('base64url')
    await page.goto('about:blank')
    await page.goto(hosted+'#m='+encoded)
    assert.equal(await page.locator('.tag:enabled').count(),4,JSON.stringify(fields))
    assert.ok(await page.isVisible('#setup'))
  }
  return cases.length
}
async function noPicture() {
  await page.goto(hosted)
  // A one-second valid PCM WAV. Metadata is readable, but there is no video track.
  const ok = await page.evaluate(async () => {
    const pcm = new DataView(new ArrayBuffer(8044))
    for (const [offset, word] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) {
      for (let i=0; i<word.length; i++) pcm.setUint8(offset+i,word.charCodeAt(i))
    }
    for (const [offset,value] of [[4,8036],[16,16],[24,8000],[28,8000],[40,8000]]) pcm.setUint32(offset,value,true)
    for (const [offset,value] of [[20,1],[22,1],[32,1],[34,8]]) pcm.setUint16(offset,value,true)
    return hasPicture(new Blob([pcm],{type:'audio/wav'}))
  })
  assert.equal(ok,false)
}
try {
  if (!source.includes('function makePartySim(')) result.checks.push({name:'party',pass:false,error:'不支持多人模式'})
  else {
    for (const [width,height] of [[320,568],[568,320],[1366,768]]) {
      await page.setViewportSize({width,height})
      for (const n of [2,3,6,8,12]) await check(width+'x'+height+'/'+n,()=>matrix(n))
    }
    await check('sample-challenge-slow-motion',sample)
    await check('link-and-offline-challenge',roundtrip)
    await check('invalid-party-data',malformed)
    await check('reject-audio-only-export',noPicture)
  }
} finally {
  await browser.close()
}
result.passed = result.checks.filter(c=>c.pass).length
result.failed = result.checks.length-result.passed
result.pass = result.failed === 0
if (values.out) {
  await mkdir(dirname(values.out),{recursive:true})
  await writeFile(values.out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if (!result.pass) process.exitCode=1
