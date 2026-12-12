// Default tests intercept all network access. --online uses only this run's own PeerJS clients.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { createRequire } from 'node:module'
import { launchBrowser } from './browser.mjs'
const { values:{html,out,online,url,quick} }=parseArgs({options:{
  html:{type:'string',default:'index.html'},out:{type:'string'},online:{type:'boolean'},
  url:{type:'string'},quick:{type:'boolean'}
}})
const decoder=createRequire(import.meta.url).resolve('jsqr')
const source=await readFile(html,'utf8')
const hash=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const base=url||'https://game.test/last-fry/'
if(url&&!online)throw Error('Use --online to test a deployed copy')
const browser=await launchBrowser()
const result={suite:'rooms',transport:online?'WebRTC + PeerJS':'isolated BroadcastChannel',checks:[],errors:[],pass:false}
result.sourceSha256=hash(source)
const pages=[]
const options={viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'}
const sharedContext=!online&&await browser.newContext(options)
const board=p=>p.evaluate(()=>room.view)
function virtualPeers(){
  // Only the transport is replaced. Same serialization and application messages in both runs.
  class Events{
    handlers={}
    on(event,cb){(this.handlers[event]??=[]).push(cb)}
    emit(event,data){for(const cb of this.handlers[event]||[])cb(data)}
  }
  class Port extends Events{
    open=true
    constructor(tx){super();this.tx=tx}
    send(data){this.tx('data',data)}
    close(){if(this.open){this.open=false;this.tx('close');this.emit('close')}}
  }
  PeerClient=class extends Events{
    constructor(id){
      super()
      this.id=id;this.connections=new Map()
      this.channel=new BroadcastChannel('last-fry-private-test')
      this.channel.onmessage=({data:{event,from,to,data}})=>{
        if(to!==this.id)return
        if(event==='connect'){
          this.emit('connection',this.link(from));this.send(from,'open')
        }else this.connections.get(from)?.emit(event,data)
      }
      if(window.blockNextPeer){
        const mode=window.blockNextPeer
        window.blockNextPeer=null
        if(mode==='fail')setTimeout(()=>this.emit('error'),10)
      }else setTimeout(()=>this.emit('open'),10)
    }
    link(to){
      const conn=new Port((event,data)=>this.send(to,event,data))
      this.connections.set(to,conn);return conn
    }
    connect(to){const conn=this.link(to);this.send(to,'connect');return conn}
    send(to,event,data){this.channel.postMessage(JSON.parse(JSON.stringify({from:this.id,to,event,data})))}
    destroy(){for(const c of this.connections.values())c.close();this.channel.close()}
  }
}
async function client(hash=''){
  const p=online?await browser.newPage(options):await sharedContext.newPage()
  pages.push(p)
  p.setDefaultTimeout(online?29000:12500)
  p.on('pageerror',e=>result.errors.push(e.message))
  if(!url)await p.route('**/*',route=>{
    const request=route.request()
    if(request.url()===base)return route.fulfill({contentType:'text/html; charset=utf-8',body:source})
    if(online)return route.continue()
    result.errors.push('Unexpected network request');return route.abort()
  })
  if(!online)await p.routeWebSocket('**/*',ws=>{result.errors.push('Unexpected WebSocket');ws.close()})
  await p.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window)
    let clock=1000,step
    window.requestAnimationFrame=cb=>cb.name==='frame'?(step=cb,1):raf(cb)
    window.forward=ms=>step(clock+=ms)
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}})
  })
  const response=await p.goto(base+hash)
  if(url)assert.equal((await response.text()).replaceAll('\r\n','\n')===source.replaceAll('\r\n','\n'),true,'Deployed game differs from local source')
  if(!online)await p.evaluate(virtualPeers)
  return p
}
async function play(p,ms){
  await p.click('#runRoom')
  const game=await p.evaluate(ms=>{
    forward(0);forward(ms);$('dailyBoost').click();forward(15000-ms)
    return {round:match,points:dailyScore(sim),step:sim.tick,share:shareURL(),title:$('report').getAttribute('aria-label')}
  },ms)
  assert.equal(game.step,900)
  assert.ok(game.title.includes('好友擂台')&&!game.title.includes('undefined'))
  assert.equal(game.round.v,4)
  assert.deepEqual(game.round.a,[[ms*.06,0]])
  assert.deepEqual(Object.keys(game.round).sort(),['a','n','s','v'])
  assert.deepEqual(JSON.parse(Buffer.from(game.share.split('#m=')[1],'base64url')),game.round)
  assert.equal(await p.innerText('#change'),'回房间')
  return game
}
async function back(p){
  await p.click('#change');await p.waitForSelector('#roomBoard')
}
async function connect(p,nick){
  await p.fill('#nick',nick)
  await p.click('#connectRoom')
  await p.waitForFunction(()=>!$('roomBoard').hidden||!$('roomForm').hidden)
  if(!await p.isVisible('#roomBoard'))throw Error(await p.innerText('#roomMsg'))
}
async function hotseat(p){
  await p.click('#friends')
  await p.click('#localRoom')
  assert.match(await p.innerText('#roomMsg'),/昵称/)
  await p.fill('#nick','接力甲')
  await p.selectOption('#duration','5')
  await p.click('#localRoom')
  assert.equal(await p.isVisible('#inviteStrip'),false)
  const first=await play(p,1000)
  await back(p)
  await p.fill('#addName','接力甲');await p.click('#addSeat')
  assert.match(await p.innerText('#roomMsg'),/使用/)
  await p.fill('#addName','接力乙');await p.click('#addSeat')
  const second=await play(p,4000)
  await back(p)
  assert.equal(first.round.s,second.round.s)
  const rows=(await board(p)).rows
  assert.deepEqual(rows.map(x=>x.score),[first.points,second.points].sort((a,b)=>b-a))
  await p.click('#ranking [data-seat="1"] button')
  assert.match(await p.innerText('#runRoom'),/接力甲/)
  if(!quick)for(let i=3;i<=12;i++){
    await p.fill('#addName','薯条选手'+i);await p.click('#addSeat')
  }
  if(!quick)assert.ok(await p.isDisabled('#addSeat'))
  await p.click('#roomHome');await p.click('#friends')
  assert.equal(await p.locator('#ranking li').count(),quick?2:12)
  await p.evaluate(()=>{room.offset=3600001;tickRoom()})
  assert.ok(await p.isDisabled('#runRoom'))
  assert.equal(await p.innerText('#roomTime'),'已截止')
  assert.equal(await p.evaluate(()=>localStorage.getItem(dailyKey)),null)
  await p.click('#roomLeave')
  result.checks.push('offline-hotseat','duplicate-name','seat-selection','expiry','daily-storage-separate')
}
try{
  const host=await client()
  if(!online)await hotseat(host)
  await host.click('#friends')
  await host.selectOption('#duration','15')
  await connect(host,'房主')
  await host.click('#inviteRoom')
  const invite=await host.evaluate(()=>window.copied)
  assert.ok(invite.startsWith(new URL('./',base).href+'#r='))
  const code=invite.split('#r=')[1]
  assert.match(code,/^[A-HJ-NP-Z2-9]{12}$/)
  assert.equal((await host.innerText('#roomCode')).replaceAll(' ',''),code)
  await host.click('#qrToggle')
  await host.addScriptTag({path:decoder})
  const decoded=await host.evaluate(()=>{
    const c=$('inviteQR'),d=c.getContext('2d').getImageData(0,0,c.width,c.height)
    return jsQR(d.data,d.width,d.height)?.data
  })
  assert.equal(decoded,invite)
  await host.click('#qrToggle')
  result.checks.push('invitation-url-code-and-qr')
  const guest=await client('#r='+code)
  assert.equal(await guest.inputValue('#joinCode'),code)
  assert.ok(await guest.evaluate(()=>room===null&&($('roomDialog').open)))
  await connect(guest,'客人')
  await host.waitForFunction(()=>room.view.rows.length===2)
  assert.deepEqual(await board(guest),await board(host))
  result.checks.push('explicit-join','two-clients-consistent')
  const [a,b]=await Promise.all([play(host,2000),play(guest,8000)])
  assert.equal(a.round.s,b.round.s)
  await guest.waitForFunction(()=>room.scoreQueue===null&&$('notice').textContent.includes('房主已确认'))
  await guest.waitForFunction(()=>room.view.rows.every(row=>row.score!==null))
  const final=await board(host)
  assert.deepEqual(await board(guest),final)
  assert.deepEqual(final.rows.map(x=>x.score),[a.points,b.points].sort((x,y)=>y-x))
  assert.ok(!JSON.stringify(final).includes(code))
  assert.equal(final.rows.find(x=>x.name==='客人').score,b.points)
  await Promise.all([back(host),back(guest)])
  result.checks.push('simultaneous-play','host-confirmation','score-replay-privacy','identical-ranking')
  await host.click('#ranking [data-seat="2"] button')
  await host.click('#replayQuit')
  assert.equal(await host.evaluate(()=>dailyScore(sim)),b.points)
  await back(host)
  assert.deepEqual(await board(host),final)
  result.checks.push('cross-player-replay')
  // Drop the channel, then enter again with the original ticket, without an extra seat.
  await guest.evaluate(()=>room.link.close())
  await guest.waitForSelector('#reconnect')
  await guest.click('#reconnect')
  await guest.waitForFunction(()=>room&&!room.offline&&$('roomWait').hidden)
  assert.deepEqual(await board(guest),final)
  await host.waitForFunction(()=>room.connections.size===1)
  result.checks.push('rejoin-keeps-score')
  if(!online&&!quick){
    const rev=await guest.evaluate(()=>room.view.revision)
    await host.evaluate(()=>{
      const bad=structuredClone(room.view)
      bad.rows[0].score+=99;bad.revision++
      roomSend([...room.connections.values()][0],{type:'board',now:Date.now(),board:bad})
    })
    await guest.evaluate(()=>roomSend(room.link,{type:'score',token:333,seed:room.view.seed,a:[[11,1]],score:900}))
    await guest.waitForFunction(()=>$('roomMsg').textContent.includes('冲刺记录无效'))
    assert.equal((await board(guest)).revision,rev)
    assert.deepEqual(await board(host),final)
    result.checks.push('invalid-packets-rejected')
  }
  if(!online){
    // Lose the channel during a real round. The result must survive two failed attempts.
    await guest.click('#runRoom')
    const pending=await guest.evaluate(()=>{
      forward(0);room.link.close();forward(8000);$('dailyBoost').click();forward(7000)
      return {seat:room.seat,id:room.id,queue:room.scoreQueue}
    })
    assert.deepEqual(pending.queue.a,b.round.a)
    await back(guest)
    for(const attempt of ['fail','cancel','close']){
      await guest.evaluate(reason=>window.blockNextPeer=reason,attempt)
      await guest.click('#reconnect')
      if(attempt==='cancel')await guest.click('#cancelJoin')
      if(attempt==='close'){
        await guest.click('#roomDialog .close')
        await guest.waitForFunction(()=>!$('roomDialog').open&&room?.peer===null)
        await guest.click('#friends')
      }
      await guest.waitForSelector('#reconnect')
      assert.deepEqual(await guest.evaluate(()=>({seat:room.seat,id:room.id,queue:room.scoreQueue})),pending)
    }
    await guest.click('#reconnect')
    await guest.waitForFunction(()=>room&&!room.offline&&!room.scoreQueue&&$('roomMsg').textContent.includes('房主已确认'))
    assert.deepEqual(await board(host),final)
    assert.deepEqual(await board(guest),final)
    result.checks.push('retry-after-failure-preserves-pending-score')
  }
  await host.click('#roomLeave')
  await guest.waitForSelector('#reconnect')
  assert.equal(await guest.isDisabled('#runRoom'),true)
  result.checks.push('host-departure')
  if(!online){
    await guest.click('#roomLeave')
    await guest.evaluate(()=>location.hash='#album')
    await guest.waitForSelector('#albumDialog[open]')
    await guest.click('#albumDialog .close')
    await guest.evaluate(code=>location.hash='#r='+code,code)
    await guest.waitForSelector('#roomForm')
    assert.equal(await guest.inputValue('#joinCode'),code)
    assert.ok(await guest.evaluate(()=>room===null))
    await guest.click('#roomDialog .close')
    await guest.evaluate(hash=>location.hash=hash,new URL(b.share).hash)
    await guest.waitForSelector('#takeOn')
    assert.deepEqual(await guest.evaluate(()=>shared),b.round)
    result.checks.push('same-tab-deep-links')
  }
  assert.deepEqual(result.errors,[])
  result.pass=true
}catch(err){
  result.errors.push(String(err?.stack||err).replace(/#r=[A-Z2-9]{12}/g,'#r=…'))
  process.exitCode=1
}finally{
  await browser.close()
  if(out){
    await mkdir(dirname(out),{recursive:true})
    await writeFile(out,JSON.stringify(result,null,2)+'\n')
  }
  console.log(JSON.stringify(result,null,2))
}
