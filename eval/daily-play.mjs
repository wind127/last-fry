import { strict as assert } from 'node:assert'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { launchBrowser } from './browser.mjs'

const { values } = parseArgs({ options: { html:{type:'string',default:'index.html'}, out:{type:'string'} } })
const source = await readFile(values.html,'utf8')
const hosted = 'https://game.test/last-fry/'
const midnight = Date.parse('2026-12-31T16:00:00Z') // New Year in UTC+8, still December in New York.
const result = { suite:'daily-play', checks:[] }
const browser = await launchBrowser()

async function check(name, test, width=390, height=844) {
  const page = await browser.newPage({hasTouch:true, reducedMotion:'reduce', timezoneId:'America/New_York',
    viewport:{width,height}})
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  try {
    await page.route(/^https?:/, r=>r.request().url()===hosted
      ? r.fulfill({contentType:'text/html; charset=utf-8',body:source}) : r.abort())
    await page.clock.setFixedTime(new Date(midnight-1))
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window)
      let now = 1000, next
      window.requestAnimationFrame = cb => cb.name==='frame' ? (next=cb,1) : raf(cb)
      // Let real dialog close events run before fast-forwarding a new game.
      window.move = async ms=>{
        if (!ms) await new Promise(resolve=>raf(resolve))
        next(now+=ms)
      }
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{ window.copied=s }}})
    })
    const detail = await test(page)
    assert.deepEqual(errors,[])
    result.checks.push({name,pass:true,detail})
  } catch (e) {
    result.checks.push({name,pass:false,error:e.message.slice(0,500),errors})
  } finally { await page.context().close() }
}
const move = (p,ms=0)=>p.evaluate(ms=>window.move(ms),ms)
const clip = p=>p.evaluate(()=>match)
const number = n=>new RegExp('(?:^|\\D)'+n+'(?!\\d)')

// Inspect in place, without giving click() a chance to auto-scroll.
async function visible(p,...selectors) {
  const issues = await p.evaluate(async list=>{
    await document.fonts.ready
    const bad=[], regions=[]
    for (const selector of list) {
      const el=document.querySelector(selector)
      if (!el) {bad.push('missing '+selector); continue}
      const r=el.getBoundingClientRect()
      if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
          el.disabled || !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) bad.push(selector)
      for(const [name,b] of regions) if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>1 &&
        Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1) bad.push(name+'/'+selector)
      regions.push([selector,r])
    }
    return bad
  },selectors)
  assert.deepEqual(issues,[])
}
async function enter(p) {
  await p.goto(hosted)
  await visible(p,'#daily','#setup','#start')
  await p.tap('#daily')
  assert.ok(await p.isVisible('#dailyIntro'))
  await visible(p,'#enterDaily')
  await p.tap('#enterDaily')
  await move(p)
  await visible(p,'#dailyBoost','#help','#sound')
  const { day,seed,names }=await p.evaluate(()=>({day:dailyDay(),seed:dailySeed(dailyDay()),names:defaults}))
  assert.equal(day,'2026-12-31')
  assert.deepEqual(await clip(p),{v:3,d:day,s:seed,n:names,a:[]})
}
async function report(p) {
  assert.ok(await p.isVisible('#result'))
  const s=await p.evaluate(()=>({match,tick:sim.tick,owner:sim.owner,hold:sim.birds[0].hold,score:dailyScore(sim)}))
  assert.equal(s.tick,900)
  assert.equal(s.score,s.hold+(s.owner===0?120:0))
  assert.match(await p.getAttribute('#report','aria-label'),new RegExp('红帽\\s*'+s.score+'\\s*分'))
  return s
}
async function controls(p) {
  await enter(p)
  await p.keyboard.press('2')
  await p.keyboard.press('4')
  assert.deepEqual((await clip(p)).a,[])
  await p.tap('#dailyBoost')
  await move(p,1499)
  await p.keyboard.press('Space')
  assert.deepEqual((await clip(p)).a,[[0,0]])
  await move(p,1)
  await p.keyboard.press('Space')
  await move(p,1500)
  await p.tap('#dailyBoost')
  await move(p,1500)
  await p.keyboard.press('Space')
  await move(p,10500)
  const s=await report(p)
  assert.deepEqual(s.match.a,[[0,0],[90,0],[180,0]])
  await visible(p,'#again','#challenge','#change','#share','#link')
  return s.score
}
async function retry(p) {
  await enter(p)
  await move(p,15000)
  const first=await report(p)
  await p.tap('#again')
  await move(p)
  await move(p,15000)
  // An old close event must not clear the newly opened scorecard.
  await p.dispatchEvent('#result','close')
  assert.deepEqual(await report(p),first)
  await p.tap('#again')
  await move(p)
  await move(p,14300)
  await p.tap('#dailyBoost')
  await move(p,700)
  const last=await report(p)
  await p.tap('#change')
  await p.locator('#daily').waitFor()
  await p.reload()
  await p.tap('#daily')
  const best=Math.max(first.score,last.score)
  assert.match(await p.innerText('#dailyBest'),number(best))
  return {first:first.score,last:last.score,best}
}
async function boundary(p) {
  await enter(p)
  const yesterday=await clip(p)
  await p.clock.setFixedTime(new Date(midnight))
  assert.equal(await p.evaluate(()=>dailyDay()),'2027-01-01')
  await move(p,15000)
  await p.tap('#again')
  assert.deepEqual(await clip(p),yesterday)
  await move(p)
  await move(p,15000)
  await p.tap('#change')
  await p.tap('#daily')
  await p.tap('#enterDaily')
  const today=await clip(p)
  assert.equal(today.d,'2027-01-01')
  assert.notEqual(today.s,yesterday.s)
  assert.equal(today.s,await p.evaluate(()=>dailySeed(dailyDay())))
}
async function share(p) {
  await enter(p)
  await p.tap('#dailyBoost')
  await move(p,15000)
  const original=await report(p)
  await p.tap('#challenge')
  await move(p)
  assert.deepEqual(await clip(p),{...original.match,ref:original.match.a,a:[]})
  await move(p,13500)
  await p.keyboard.press('Space')
  await move(p,1500)
  const race=await report(p)
  assert.deepEqual(race.match.a,[[810,0]])
  await p.tap('#link')
  const link=await p.evaluate(()=>window.copied)
  assert.equal(link.split('#')[0],hosted)
  assert.deepEqual(JSON.parse(Buffer.from(link.split('#m=')[1],'base64url')),race.match)
  const file=p.waitForEvent('download')
  await p.tap('#share')
  const html=await readFile(await (await file).path(),'utf8')
  for(const url of [link,'data:text/html;charset=utf-8,'+encodeURIComponent(html)]) {
    await p.goto('about:blank')
    await p.goto(url)
    await visible(p,'#takeOn','#start','#fresh')
    await p.tap('#start')
    await p.tap('#replayQuit')
    assert.deepEqual(await report(p),race)
    await p.reload()
    await p.tap('#takeOn')
    assert.deepEqual(await clip(p),{...race.match,ref:race.match.a,a:[]})
    await p.reload()
    await p.tap('#fresh')
    await visible(p,'#daily','#setup','#start')
    await p.tap('#start')
    assert.equal((await clip(p)).v,undefined)
  }
  return {score:race.score,linkLength:link.length}
}
async function receiver(p) {
  // This context has never played a game. Watching a stronger player must not set a record.
  await p.goto(hosted)
  const foreign=await p.evaluate(()=>dailyClip(dailyDay(),[[810,0]]))
  await p.goto('about:blank')
  await p.goto(hosted+'#m='+Buffer.from(JSON.stringify(foreign)).toString('base64url'))
  await p.tap('#start')
  await move(p)
  await move(p,15000)
  const watched=await report(p)
  assert.deepEqual(watched.match,foreign)
  await p.tap('#change')
  await p.tap('#daily')
  assert.match(await p.innerText('#dailyBest'),/首战/)
  assert.ok(await p.isHidden('#bestReplay'))
  await p.tap('#enterDaily')
  await move(p)
  for (let i=0;i<3;i++) {
    await p.tap('#dailyBoost')
    await move(p,1500)
  }
  await move(p,10500)
  const own=await report(p)
  assert.deepEqual(own.match.a,[[0,0],[90,0],[180,0]])
  assert.ok(own.score<watched.score)
  await p.goto('about:blank')
  await p.goto(hosted)
  await p.tap('#daily')
  assert.match(await p.innerText('#dailyBest'),number(own.score))
  await visible(p,'#bestReplay','#enterDaily')
  await p.tap('#bestReplay')
  await visible(p,'#replayQuit')
  await move(p)
  await move(p,15000)
  assert.deepEqual(await report(p),own)
  return {watched:watched.score,replayed:own.score}
}
async function malformed(p) {
  await enter(p)
  const m=await clip(p)
  const cases=[{d:'2026-02-30'},{d:'2026-12-30'},{s:m.s===1?2:1},{n:['甲','乙','丙','丁']},
    {a:[[2,1]]},{a:[[0,0],[89,0]]},{a:[[0,0],[90,0],[180,0],[270,0]]},{ref:[[900,0]]},{ref:[[0,2]]}]
  for (const patch of cases) {
    const encoded=Buffer.from(JSON.stringify({...m,...patch})).toString('base64url')
    await p.goto('about:blank')
    await p.goto(hosted+'#m='+encoded)
    assert.ok(await p.isVisible('#daily') && !await p.isVisible('#takeOn'),JSON.stringify(patch))
    assert.equal(await p.locator('.tag:enabled').count(),4)
  }
  return cases.length
}
try {
  if (!source.includes('id="daily"')) result.checks.push({name:'daily',pass:false,error:'No daily challenge'})
  else {
    for(const [w,h] of [[320,568],[568,320],[1366,768]]) await check(w+'x'+h,controls,w,h)
    await check('utc+8-year-boundary',boundary)
    await check('same-day-retry-and-best',retry)
    await check('challenge-link-and-offline',share)
    await check('fresh-receiver-and-best-replay',receiver)
    await check('forged-matches',malformed)
    await check('no-storage',async p=>{
      await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}}))
      await enter(p)
      await move(p,15000)
      return (await report(p)).score
    })
  }
} finally { await browser.close() }
result.passed=result.checks.filter(c=>c.pass).length
result.failed=result.checks.length-result.passed
result.pass=result.failed===0
if(values.out) {
  await mkdir(dirname(values.out),{recursive:true})
  await writeFile(values.out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if(!result.pass)process.exitCode=1
