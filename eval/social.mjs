// Capture the native share arguments locally. No recipient, live network or external service.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { launchBrowser } from './browser.mjs'

const {values} = parseArgs({options:{html:{type:'string',default:'index.html'},out:{type:'string'}}})
const source = await readFile(values.html,'utf8')
const url = 'https://game.test/last-fry/'
const browser = await launchBrowser()
const checks=[], errors=[]
try {
  const p=await browser.newPage({hasTouch:true,viewport:{width:320,height:568}})
  p.setDefaultTimeout(10000)
  await p.route(/^https?:/,r=>r.request().url()===url?r.fulfill({contentType:'text/html;charset=utf-8',body:source}):r.abort())
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    let now=1000,next
    window.requestAnimationFrame=cb=>cb.name==='frame'?(next=cb,1):raf(cb)
    window.forward=ms=>next(now+=ms)
    window.invites=[]
    Object.defineProperty(navigator,'share',{value:async data=>{
      if(window.rejectShare)throw new DOMException('Dismissed',window.rejectShare)
      window.invites.push(data)
    }})
  })
  const move=ms=>p.evaluate(ms=>forward(ms),ms)
  async function test(name,body){
    try{
      errors.length=0
      await p.goto('about:blank')
      const detail=await body()
      assert.deepEqual(errors,[])
      checks.push({name,pass:true,detail})
    }catch(e){checks.push({name,pass:false,error:e.message.slice(0,500),errors:[...errors]})}
  }
  async function invitation(){
    await p.tap('#send')
    const {data,m}=await p.evaluate(()=>({data:window.invites.at(-1),m:match}))
    assert.equal(data.url.split('#')[0],url)
    assert.deepEqual(JSON.parse(Buffer.from(data.url.split('#m=')[1],'base64url')),m)
    assert.match(data.title,/最后一根薯条/)
    return data
  }
  async function playDaily(){
    await p.goto(url+'#daily')
    assert.ok(await p.isVisible('#dailyIntro'))
    await p.tap('#enterDaily')
    await move(0)
    await move(3000)
    await p.tap('#dailyBoost')
    await move(12000)
    assert.ok(await p.isVisible('#result'))
  }
  await test('daily-invitation-and-live-duel',async()=>{
    await playDaily()
    const score=await p.evaluate(()=>dailyScore(sim))
    const data=await invitation()
    assert.ok(data.text.includes(score+' 分'))
    await p.goto('about:blank')
    await p.goto(data.url)
    await p.tap('#takeOn')
    await move(0)
    await move(6500)
    const delta=await p.evaluate(()=>{
      const replay=makeSim(match.s)
      for(let t=0;t<390;t++)replay.step(t===180?0:-1)
      if(ghost.tick!==390||ghost.birds[0].hold!==replay.birds[0].hold)throw Error('Reference score diverged')
      return sim.birds[0].hold-replay.birds[0].hold
    })
    const bar=await p.innerText('#instruction')
    assert.ok(bar.includes('擂主 '+score+' 分'))
    assert.ok(bar.includes(delta>0?'领先 '+delta:delta<0?'落后 '+(-delta):'暂时持平'))
    await move(8500)
    assert.deepEqual(await p.evaluate(()=>[ghost.tick,dailyScore(ghost),rival]),[900,score,score])
    return {score,delta}
  })
  await test('cancel-and-fallback',async()=>{
    await playDaily()
    await p.evaluate(()=>window.rejectShare='AbortError')
    await p.tap('#send')
    assert.equal(await p.isVisible('#notice'),false)
    await p.evaluate(()=>window.rejectShare='NotAllowedError')
    await p.tap('#send')
    assert.match(await p.innerText('#notice'),/复制挑战链接/)
    assert.equal(await p.evaluate(()=>invites.length),0)
  })
  await test('daily-preserves-party-roster',async()=>{
    await p.goto(url)
    await p.tap('#setup')
    await p.selectOption('#count','8')
    await p.fill('#custom','周六八人局')
    await p.locator('#themes button').nth(6).tap()
    await p.tap('#applyParty')
    const state=()=>p.evaluate(()=>({names,settings}))
    const party=await state()
    await p.tap('#daily')
    await p.tap('#enterDaily')
    await move(0)
    await move(15000)
    await p.tap('#change')
    await p.locator('#daily').waitFor()
    assert.deepEqual(await state(),party)
  })
  for(const [i,name] of ['谁拿外卖','谁唱歌','谁拍照','谁发红包'].entries()){
    await test(name,async()=>{
      await p.goto(url)
      await p.tap('#setup')
      await p.getByRole('button',{name,exact:true}).tap()
      await p.tap('#applyParty')
      await p.tap('#start')
      await move(0)
      await move(15000)
      const card=await p.getAttribute('#report','aria-label')
      const title=await p.evaluate(()=>awardTitle(sim,lastTick))
      assert.ok(card.includes(title))
      const data=await invitation()
      assert.ok(data.text.includes(title)&&data.title.includes(name))
      await p.goto('about:blank')
      await p.goto(data.url)
      assert.equal(await p.evaluate(()=>settings.theme),i+4)
      await p.tap('#start')
      await p.tap('#replayQuit')
      assert.equal(await p.getAttribute('#report','aria-label'),card)
    })
  }
}finally{await browser.close()}
const passed=checks.filter(row=>row.pass).length
const result={suite:'social',checks,passed,failed:checks.length-passed,pass:passed===checks.length}
if(values.out){
  await mkdir(dirname(values.out),{recursive:true})
  await writeFile(values.out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if(!result.pass)process.exitCode=1
