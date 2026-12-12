// Render the three README screenshots and verify the linked example in a fresh offline profile.
import { mkdir, readFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { launchBrowser } from './browser.mjs'

const readme=await readFile('README.md','utf8')
const source=await readFile('index.html','utf8')
const clip=readme.match(/\[挑战 332 分\]\(https:\/\/wind127\.github\.io\/last-fry\/(#m=[\w-]+)\)/)?.[1]
assert(clip,'Missing README invitation')
const url='https://game.test/last-fry/'
await mkdir('artifacts/preview',{recursive:true})
const browser=await launchBrowser()
try{
  const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
  await p.route(/^https?:/,r=>r.request().url()===url?r.fulfill({contentType:'text/html;charset=utf-8',body:source}):r.abort())
  await p.clock.setFixedTime(new Date('2026-12-12T10:00:00+08:00'))
  await p.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    let now=1000,next
    window.requestAnimationFrame=cb=>cb.name==='frame'?(next=cb,1):raf(cb)
    window.forward=ms=>next(now+=ms)
  })
  const shot=file=>p.screenshot({path:'artifacts/preview/'+file+'.png'})
  const move=ms=>p.evaluate(ms=>forward(ms),ms)
  await p.goto(url+'#daily')
  await p.locator('#dailyIntro').waitFor()
  await shot('daily')
  await p.goto('about:blank')
  await p.goto(url+clip)
  assert.match(await p.innerText('#hint'),/332/)
  await p.tap('#takeOn')
  await move(0)
  await move(3000)
  await p.tap('#dailyBoost')
  await move(6000)
  await p.tap('#dailyBoost')
  await move(700)
  await shot('duel')
  await move(4600)
  await p.tap('#dailyBoost')
  await move(700)
  assert.equal(await p.isVisible('#result'),true)
  const data=await p.evaluate(()=>({day:match.d,score:dailyScore(sim),rival,actions:match.a}))
  assert.deepEqual(data,{day:'2026-12-12',score:405,rival:332,actions:[[180,0],[540,0],[858,0]]})
  await shot('victory')
  console.log(JSON.stringify(data))
}finally{await browser.close()}
