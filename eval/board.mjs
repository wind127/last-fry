// Host state only. These are deterministic delivery orders, not network clients.
// node eval/board.mjs [--quick] [--html index.html] [--out results.json]
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values:{ html, out, quick } } = parseArgs({ options:{
  html:{type:'string'}, out:{type:'string'}, quick:{type:'boolean'}
} })
const id = i => i.toString(16).padStart(32,'0')
const keys = (...ticks) => ticks.map(t=>[t,0])
const until = 1900000000000, now = until-1

function contracts({newBoard,validBoard}) {
  const b=newBoard(2704,until)
  assert.deepEqual(b.snapshot(),{seed:2704,until,revision:0,rows:[]})
  assert.equal(validBoard(b.snapshot()),true)
  let rejected=0
  function unchanged(call,ok=false) {
    const before=b.snapshot(), message=call()
    if (ok) assert.equal(message,'')
    else {
      assert.equal(typeof message,'string')
      assert.match(message,/[\u3400-\u9fff]/)
      rejected++
    }
    assert.deepEqual(b.snapshot(),before)
  }
  for (const token of [undefined,1,'','a'.repeat(31),'A'.repeat(32),'g'.repeat(32),'a'.repeat(33)])
    unchanged(()=>b.join(token,'甲',now))
  for (const name of [null,1,'',' 甲','甲 ','甲乙丙丁戊己庚','甲\n乙','甲\u0000乙','a\x7fb',
    'a\u061cb','a\u200fb','a\u202eb','a\u2067b','\ud800','\u200b']) unchanged(()=>b.join(id(1),name,now))
  unchanged(()=>b.submit(id(1),[],now))
  unchanged(()=>b.join(id(1),'甲',until))
  unchanged(()=>b.join(id(1),'甲',NaN))
  const host='🍟今天谁买单'
  assert.equal(b.join(id(1),host,now),'')
  unchanged(()=>b.join(id(1),host,now),true)
  unchanged(()=>b.join(id(1),'改名',now))
  unchanged(()=>b.join(id(2),host,now))
  assert.equal(b.join(id(2),'乙',now),'')
  assert.equal(b.join(id(3),'丙',now),'')
  assert.deepEqual(b.snapshot().rows.map(r=>[r.score,r.a]),Array.from({length:3},()=>[null,null]))
  const invalid=[{},null,'',Array(2),[null],[[0]],[[1,0,1]],[[2,1]],[[1,'0']],[['1',0]],
    keys(-1),keys(900),keys(1.5),keys(0,89),keys(1,1),keys(220,100),keys(0,90,180,270)]
  for (const a of invalid) unchanged(()=>b.submit(id(1),a,now))
  unchanged(()=>b.submit(id(1),[],until))
  unchanged(()=>b.submit(id(1),[],NaN))
  assert.equal(b.submit(id(2),keys(888),now),'')
  assert.equal(b.submit(id(1),[],now),'')
  unchanged(()=>b.submit(id(1),keys(888),now),true) // distinct inputs, same score
  assert.deepEqual(b.snapshot().rows.map(r=>[r.seat,r.score]),[[1,202],[2,202],[3,null]])
  const a=keys(0,90,180)
  assert.equal(b.submit(id(2),a,now),'')
  a[0][0]=4
  const saved=b.snapshot()
  assert.deepEqual(saved.rows[0],{seat:2,name:'乙',score:362,a:keys(0,90,180)})
  assert.equal(saved.revision,6)
  assert.equal(validBoard(saved),true)
  const copy=b.snapshot()
  copy.rows[0].a[0][0]=500
  copy.rows.pop()
  assert.deepEqual(b.snapshot(),saved)
  unchanged(()=>b.submit(id(2),keys(0,90,180),now),true)
  unchanged(()=>b.submit(id(2),keys(858),now),true)
  assert.equal(b.submit(id(3),keys(809,899),now),'')
  unchanged(()=>b.join(id(1),host,until+1),true) // reconnect is read-only
  unchanged(()=>b.join(id(4),'丁',until+1))
  unchanged(()=>b.submit(id(1),keys(858),until+1))
  return { rejected, exactGap:90, latestTick:899, snapshot:saved }
}

function tampering(validBoard,view) {
  const bad=[null,{},[],{...view,id:id(1)},{...view,seed:0},{...view,seed:2**32},
    {...view,until:NaN},{...view,revision:4},{...view,revision:1e6},{...view,rows:null},
    {...view,rows:Array(3)},{...view,rows:Array(13).fill(view.rows[0])}]
  for (const patch of [{id:id(1)},{name:'丙'},{name:'丙 '},{seat:1},{seat:4},{score:363},{score:'362'},
    {score:null},{a:null},{a:keys(0,89,180)},{a:keys(858)},{a:[[858,1]]}]) {
    const copy=structuredClone(view)
    Object.assign(copy.rows[0],patch)
    bad.push(copy)
  }
  const [a,b,c]=view.rows
  bad.push({...view,rows:[b,a,c]}, {...view,rows:[a,c,b]},
    {...view,rows:[{...a,score:b.score,a:b.a},b,c]})
  for (const item of bad) assert.equal(validBoard(item),false,'Accepted invalid snapshot '+JSON.stringify(item))
  return bad.length
}

function deliveries({newBoard,makeSim,validBoard}) {
  const rooms=quick?3:16
  const plans=[keys(),keys(858),keys(0,90,180),keys(809,899)]
  let messages=0, improved=0
  for (let r=1;r<=rooms;r++) {
    const seed=Math.imul(r,0x9e3779b9)>>>0
    const board=newBoard(seed,until)
    let x=seed
    function shuffle(list) {
      for (let i=list.length-1;i>0;i--) {
        x ^= x<<13; x ^= x>>>17; x ^= x<<5
        const j=(x>>>0)%(i+1)
        ;[list[i],list[j]]=[list[j],list[i]]
      }
      return list
    }
    // The first 12 arrivals claim seats, even when all 16 requests share a timestamp.
    const arrivals=shuffle(Array.from({length:16},(_,i)=>i+1))
    const roster=arrivals.slice(0,12)
    arrivals.forEach((i,k)=>assert.equal(board.join(id(i),'海鸥'+i,now)==='',k<12))
    const rows=roster.map((i,k)=>({seat:k+1,name:'海鸥'+i,score:null,a:null}))
    const scores=plans.map(a=>{
      const sim=makeSim(seed), times=new Set(a.map(pair=>pair[0]))
      for (let t=0;t<900;t++) sim.step(times.has(t)?0:-1)
      return sim.birds[0].hold+(sim.owner===0?120:0)
    })
    // Independent reference model for late deliveries and duplicate submissions.
    let revision=12
    const queue=shuffle(roster.flatMap((_,k)=>[0,1,2,3,1].map(index=>[k,index])))
    for (const [k,index] of queue) {
      const row=rows[k], token=id(roster[k])
      assert.equal(board.submit(token,plans[index],now),'')
      if (row.score===null || scores[index]>row.score) {
        row.score=scores[index]
        row.a=plans[index]
        revision++
        improved++
      }
      assert.equal(board.join(token,row.name,now),'')
      const actual=board.snapshot()
      const ranked=rows.slice().sort((a,b)=>(b.score??-1)-(a.score??-1)||a.seat-b.seat)
      assert.deepEqual(actual,{seed,until,revision,rows:ranked})
      messages++
    }
    const final=board.snapshot()
    assert.equal(validBoard(JSON.parse(JSON.stringify(final))),true)
    assert.deepEqual(final.rows.map(row=>row.seat),Array.from({length:12},(_,i)=>i+1))
    for (const i of roster) assert.ok(!JSON.stringify(final).includes(id(i)))
  }
  return { rooms, arrivalsPerRoom:16, playersPerRoom:12, messages, improved }
}

function run() {
  const page=readFileSync(html??new URL('../index.html',import.meta.url),'utf8')
  if (!/\bfunction newBoard\b/.test(page)) return {supported:false,pass:false,reason:'该页面不支持房间榜单'}
  const gap=Number(page.match(/\bBOOST_GAP\s*=\s*(\d+)/)?.[1])
  assert.equal(gap,90)
  const names=['makeSim','dailyScore','validDailyActions','validBoardName','boardPoints','boardOrder','validBoard','newBoard']
  const functions=names.map(name=>{
    const source=page.match(new RegExp('^([ \\t]*)function '+name+'\\([\\s\\S]*?^\\1\\}','m'))?.[0]
    if (!source) throw Error('无法提取 '+name)
    return source
  })
  const engine=new Function('BOOST_GAP','"use strict";\n'+functions.join('\n')+'\nreturn {makeSim,newBoard,validBoard}')(gap)
  const {snapshot,...checks}=contracts(engine)
  return {supported:true,pass:true,scope:'host logic only',...checks,
    rejectedViews:tampering(engine.validBoard,snapshot),...deliveries(engine)}
}

let result
try { result=run() }
catch (error) { result={pass:false,error:error.stack}; process.exitCode=2 }
if (out) {
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify(result,null,2)+'\n')
}
console.log(JSON.stringify(result))
if (!result.pass && !process.exitCode) process.exitCode=1
