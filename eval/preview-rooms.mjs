// Generate public screenshots using a local relay and fictional players. No live invites.
import { launchBrowser } from './browser.mjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const source=await readFile('index.html','utf8')
const browser=await launchBrowser()
try{
  await mkdir('artifacts/rooms',{recursive:true})
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  page.on('pageerror',e=>console.error(e))
  const shot=name=>page.screenshot({path:'artifacts/rooms/'+name+'.png'})
  const tap=id=>page.click('#'+id)
  const url='https://wind127.github.io/last-fry/'
  await page.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=utf-8',body:source}):r.abort())
  await page.addInitScript(()=>{
    const original=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=2674131842,a):original(a)
    const raf=requestAnimationFrame.bind(window)
    let clock=100,step
    window.requestAnimationFrame=cb=>cb.name==='frame'?(step=cb,1):raf(cb)
    window.forward=ms=>step(clock+=ms)
  })
  await page.goto(url)
  await shot('home')
  await tap('friends')
  await shot('form')
  await page.fill('#nick','我就吃一根')
  await tap('localRoom')
  for(const [name,times] of [['',[3400,7334,14300]],['土豆主任',[1000,2500,5500]],['薯条刺客',[3000,9000,14300]]]){
    if(name){await page.fill('#addName',name);await tap('addSeat')}
    await tap('runRoom')
    await page.evaluate(times=>{
      forward(0)
      let prev=0
      for(const t of times){forward(t-prev);$('dailyBoost').click();prev=t}
      forward(15000-prev)
    },times)
    if(name==='薯条刺客'){
      await shot('result')
      await tap('cardButton')
      await shot('persona')
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('jsqr')})
      const {png,link,expected}=await page.evaluate(()=>{
        const c=$('poster'),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height)
        return {png:c.toDataURL().split(',')[1],link:jsQR(pixels.data,c.width,c.height)?.data,expected:shareURL()}
      })
      assert.equal(link,expected)
      await writeFile('artifacts/rooms/duel-card.png',Buffer.from(png,'base64'))
      console.log(link)
      await page.click('#personaDialog .close')
    }
    await tap('change')
    await page.waitForSelector('#roomBoard')
  }
  await shot('relay')
  await tap('roomLeave')
  await tap('album')
  await page.locator('#wardrobe button').nth(2).click()
  await shot('album')
  await page.click('#albumDialog .close')
  for(const [width,height] of [[1366,768],[568,320],[320,568],[768,1024]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>layout())
    await shot('home'+width)
  }
}finally{await browser.close()}
