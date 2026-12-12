// node eval/wardrobe.mjs [--html index.html] [--out report.json] [--quick]
// Drive the game's actual controls in a new, isolated browser profile.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { launchBrowser } from './browser.mjs'

const { values:{html,out,quick} } = parseArgs({ options:{
  html:{type:'string'}, out:{type:'string'}, quick:{type:'boolean'}
} })
const url = 'https://wardrobe.test/last-fry/'
const key = 'last-fry.album.4'
const result = {suite:'wardrobe',pass:false,checks:[],errors:[]}
let browser
try {
  const source = await readFile(html ?? new URL('../index.html',import.meta.url),'utf8')
  browser = await launchBrowser()
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true,
    reducedMotion:'reduce', serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>result.errors.push(e.message))
  await page.route('**/*',route=>route.request().url()===url
    ? route.fulfill({contentType:'text/html; charset=utf-8',body:source}) : route.abort())
  await page.addInitScript(()=>{
    // Advance only the game's animation loop. Input, storage, dialogs and scoring are real.
    const raf=requestAnimationFrame.bind(window)
    let now=1000, frame
    window.requestAnimationFrame=cb=>cb.name==='frame' ? (frame=cb,1) : raf(cb)
    window.advanceUI=async ms=>{
      if (!ms) await new Promise(resolve=>raf(resolve))
      frame(now+=ms)
    }
  })
  const move = (ms=0)=>page.evaluate(ms=>window.advanceUI(ms),ms)
  const tap = selector=>page.tap(selector)
  const save = ()=>page.evaluate(k=>localStorage.getItem(k),key)
  const item = i=>page.locator('#wardrobe button').nth(i)
  const home = async ()=>{
    await tap('#change')
    await page.locator('#album').waitFor()
  }
  // Look for the ninja's indigo hood, tolerating changes in edge antialiasing on reload.
  const hoodPixels = ()=>page.locator('#field').evaluate(canvas=>{
    const {width,height}=canvas
    const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data
    let count=0
    for (let i=0;i<pixels.length;i+=4)
      if (pixels[i+3]===255 && Math.abs(pixels[i]-65)<5 && Math.abs(pixels[i+1]-70)<5 &&
          Math.abs(pixels[i+2]-126)<5) count++
    return count
  })
  async function album(games,selected) {
    await tap('#album')
    await page.locator('#albumDialog[open]').waitFor()
    assert.equal(await page.locator('#wardrobe button').count(),7)
    assert.equal(await page.locator('#wardrobe button[aria-pressed=true]').count(),1)
    assert.equal(await item(selected).getAttribute('aria-pressed'),'true')
    assert.equal(await item(1).getAttribute('aria-disabled'),String(!games))
    assert.equal(await page.locator('#wardrobe [aria-disabled=true]').count(),games?5:6)
    const stats=await page.innerText('#albumStats')
    assert.ok(stats.includes('玩过 '+games+' 局')&&stats.includes((games?2:1)+'/7'),stats)
  }
  async function play() {
    await tap('#start')
    await move()
    await tap('#keys .key:first-child')
    await move(15000)
    await page.locator('#result[open]').waitFor()
  }
  await page.goto(url)
  await album(0,0)
  const previews=await page.locator('#wardrobe canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()))
  assert.equal(new Set(previews).size,7)
  await tap('#albumDialog .close')
  result.checks.push('fresh-and-seven-looks')

  await play()
  const first=await save(), state=JSON.parse(first)
  assert.deepEqual(state.skins,[0,1])
  assert.equal(state.games,1)
  assert.equal(state.boosts,1)
  assert.deepEqual(state.types,['save'])
  result.checks.push('first-game-unlock')

  await tap('#watch')
  await move()
  await move(15000)
  await page.locator('#result[open]').waitFor()
  assert.equal(await save(),first)
  if (!quick) {
    await tap('#watch')
    await move()
    await tap('#replayQuit')
    await page.locator('#result[open]').waitFor()
    assert.equal(await save(),first)
  }
  await home()
  result.checks.push('replay-no-credit')

  const before=await hoodPixels()
  await album(1,0)
  await item(1).tap()
  assert.equal(await item(1).getAttribute('aria-pressed'),'true')
  assert.match(await page.innerText('#albumInfo'),/已穿戴.*红巾忍者/)
  await tap('#albumDialog .close')
  assert.deepEqual(JSON.parse(await save()),{...state,skin:1})
  const equipped=await hoodPixels()
  assert.ok(equipped>before+25,'Ninja hood absent after equipping')
  await page.reload()
  await album(1,1)
  await tap('#albumDialog .close')
  const restored=await hoodPixels()
  result.hoodPixels={before,equipped,restored}
  assert.ok(restored>before+25,'Ninja hood absent after reload')
  result.checks.push('equip-and-reload')

  await page.evaluate(k=>localStorage.setItem(k,'{broken'),key)
  await page.reload()
  await album(0,0)
  await tap('#albumDialog .close')
  await play()
  assert.deepEqual(JSON.parse(await save()),state,'A completed game should repair the corrupted save')
  result.checks.push('broken-json-and-recovery')

  if (!quick) {
    await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({
      games:-1,skin:6,skins:[1,2,3,4,5,6],types:['unknown'],boosts:'1000'
    })),key)
    await page.reload()
    await album(0,0)
    result.checks.push('invalid-progress-reset')
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{
      get(){throw new DOMException('Blocked','SecurityError')}
    }))
    await page.reload()
    await play()
    await home()
    await album(1,0)
    await item(1).tap()
    assert.equal(await item(1).getAttribute('aria-pressed'),'true')
    result.checks.push('blocked-storage-in-memory')
  }
  assert.deepEqual(result.errors,[])
  result.pass=true
} catch (e) {
  result.error=e.message.slice(0,1000)
  process.exitCode=1
} finally {
  await browser?.close()
}
if (out) {
  await mkdir(dirname(out),{recursive:true})
  await writeFile(out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
