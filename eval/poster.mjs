// Read back the downloaded PNG, including its QR code, without a live site or camera.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { launchBrowser } from './browser.mjs'

const {values}=parseArgs({options:{html:{type:'string',default:'index.html'},out:{type:'string'},quick:{type:'boolean'}}})
const source=await readFile(values.html,'utf8')
const decoder=createRequire(import.meta.url).resolve('jsqr')
const hosted='https://game.test/last-fry/'
const room={v:4,n:['我不饿','你吃吧','我就尝尝','我在减肥'],s:2704,a:[[111,0]]}
const roster=Array.from('甲乙丙丁戊己庚辛壬癸子丑',id=>'🍟海滩快递'+id)
const browser=await launchBrowser()
const checks=[]
const forward=(p,ms)=>p.evaluate(ms=>window.forward(ms),ms)

async function play(p,mode){
  const hash=mode==='room'?'#m='+Buffer.from(JSON.stringify(room)).toString('base64url'):''
  await p.goto(hosted+hash)
  if(mode==='party'){
    await p.tap('#setup')
    await p.selectOption('#count','12')
    await p.fill('#custom','今日最后一根薯条之争')
    await p.locator('.member:not([hidden]) input').evaluateAll((inputs,names)=>{
      inputs.forEach((el,i)=>el.value=names[i])
    },roster)
    await p.tap('#applyParty')
  }
  if(mode==='daily'){
    await p.tap('#daily')
    await p.tap('#enterDaily')
  }else await p.tap('#start')
  await forward(p,0)
  if(mode!=='room'){
    await forward(p,3000)
    await p.locator(mode==='daily'?'#dailyBoost':'.key').last().tap()
    await forward(p,12000)
  }else await forward(p,15000)
  assert.ok(await p.isVisible('#result'))
  const state=await p.evaluate(()=>({match,tick:sim.tick,owner:sim.owner,hold:sim.birds[0].hold,
    personality:gullPersonality(match)}))
  assert.equal(state.tick,900)
  if(mode==='room')assert.deepEqual(state.match,room)
  else{
    assert.deepEqual(state.match.a,[[180,mode==='party'?11:mode==='daily'?0:3]])
    assert.equal(state.match.v,mode==='daily'?3:mode==='party'?2:undefined)
    if(mode==='party')assert.deepEqual(state.match.n,roster)
  }
  return state
}

async function poster(p,mode){
  const {match,owner,hold,personality}=await play(p,mode)
  await p.tap('#cardButton')
  assert.ok(await p.isVisible('#personaDialog'))
  const content=await p.evaluate(()=>{
    for(const id of ['poster','savePoster']){
      const el=document.getElementById(id),r=el.getBoundingClientRect()
      if(!r.width||!r.height||r.top< -1||r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1)
        throw Error(id+' outside viewport')
      if(id==='savePoster'&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
        throw Error('save button obscured')
    }
    return window.posterText
  })
  const scored=mode==='daily'||mode==='room'
  const outcome=scored?(hold+(owner===0?120:0))+' 分':match.n[owner]
  const heading=scored?(mode==='daily'?'每日擂台':'好友房'):'本局赢家'
  const clean=s=>s.replace(/\s/g,'')
  const description=await p.getAttribute('#poster','aria-label')
  const fields=[personality.title,personality.line,personality.evidence,personality.trait]
  for(const text of fields)assert.ok(description?.includes(text),'missing from accessible label: '+text)
  for(const text of ['最后一根薯条','海鸥人格',...fields,'隐藏天赋',heading,outcome,'扫码']){
    assert.ok(clean(content.join('')).includes(clean(text)),'missing on poster: '+text)
  }
  const [file]=await Promise.all([p.waitForEvent('download'),p.tap('#savePoster')])
  const png=await readFile(await file.path())
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  await p.addScriptTag({path:decoder})
  const url=await p.evaluate(async b64=>{
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
    const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
    const target=document.querySelector('#poster'),{width,height}=image
    if(width!==900||height!==1280||width!==target.width||height!==target.height)throw Error('wrong poster size')
    const ctx=new OffscreenCanvas(width,height).getContext('2d')
    ctx.drawImage(image,0,0)
    image.close()
    const pixels=ctx.getImageData(0,0,width,height).data
    const original=target.getContext('2d').getImageData(0,0,width,height).data
    if(!pixels.every((v,i)=>v===original[i]))throw Error('download differs from poster')
    return jsQR(pixels,width,height)?.data
  },png.toString('base64'))
  assert.ok(url,'Cannot decode QR from the full PNG')
  assert.equal(url.split('#')[0],hosted)
  assert.match(url,/#m=[\w-]+$/)
  assert.deepEqual(JSON.parse(Buffer.from(url.split('#m=')[1],'base64url')),match)
  // Simulate a friend opening the decoded URL as a fresh navigation.
  await p.goto('about:blank')
  await p.goto(url)
  await p.tap('#start')
  await forward(p,0)
  await forward(p,15000)
  assert.deepEqual(await p.evaluate(()=>({match,owner:sim.owner,hold:sim.birds[0].hold,personality:lastPersona})),
    {match,owner,hold,personality})
  return {personality:personality.title,outcome,bytes:png.length,linkLength:url.length,replayed:true}
}

async function check(mode,width,height){
  const p=await browser.newPage({hasTouch:true,viewport:{width,height},serviceWorkers:'block'})
  const name=mode+' '+width+'x'+height,errors=[]
  p.setDefaultTimeout(10000)
  try{
    p.on('pageerror',e=>errors.push(e.message))
    await p.route(/^https?:/,r=>{
      const req=r.request()
      if(req.url()===hosted&&req.isNavigationRequest())return r.fulfill({contentType:'text/html;charset=utf-8',body:source})
      errors.push(req.url());return r.abort()
    })
    await p.routeWebSocket(/.*/,ws=>{errors.push(ws.url());return ws.close()})
    await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'))
    await p.addInitScript(()=>{
      const raf=requestAnimationFrame.bind(window),fill=CanvasRenderingContext2D.prototype.fillText
      let now=1000,next
      window.requestAnimationFrame=cb=>cb.name==='frame'?(next=cb,1):raf(cb)
      window.forward=ms=>next(now+=ms)
      window.posterText=[]
      CanvasRenderingContext2D.prototype.fillText=function(...args){
        if(this.canvas.id==='poster')window.posterText.push(args[0])
        return fill.apply(this,args)
      }
    })
    const detail=await poster(p,mode)
    assert.deepEqual(errors,[])
    checks.push({name,pass:true,detail})
  }catch(e){checks.push({name,pass:false,error:e.message.slice(0,500),errors})}
  finally{await p.context().close()}
}
try{
  for(const [w,h] of [[390,844],[320,568]]){
    const modes=values.quick?[w===390?'daily':'party']:['classic','daily','party','room']
    for(const mode of modes)await check(mode,w,h)
  }
}finally{await browser.close()}
const passed=checks.filter(row=>row.pass).length
const result={suite:'poster',checks,passed,failed:checks.length-passed,pass:passed===checks.length}
if(values.out){
  await mkdir(dirname(values.out),{recursive:true})
  await writeFile(values.out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if(!result.pass)process.exitCode=1
