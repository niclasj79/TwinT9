import test from 'node:test'
import assert from 'node:assert/strict'
import {Check, describe, explain, judge, loadCheck, saveCheck, steps, weak} from '../src/check.ts'

const buttons={pinch:0,left:5,right:6,forward:7,backward:8,tap:9}
function setup(){
  const c=new Check(), modes={left:'typing',right:'typing'}, heard=[]
  c.onSignal=e=>heard.push(e)
  let now=0
  const wait=ms=>{for(let t=0;t<ms;t+=10)c.tick(now+=10,modes)}
  const press=(gesture,side=c.step.side)=>c.press(side,buttons[gesture])
  /** Skip to one step, just as its count starts. */
  const at=i=>{c.index=i;c.phase='lead';wait(c.lead+20);assert.equal(c.phase,'run')}
  return {c,modes,heard,wait,press,at,skip:ms=>{now+=ms}}
}
const run=(i,...outcomes)=>({...steps[i],outcomes:[...outcomes,...Array(steps[i].count-outcomes.length).fill('ok')]})
const some=(n,outcome)=>Array(n).fill(outcome)

test('it starts only when both hands are ready, without a button',()=>{
  const {c,modes,wait}=setup()
  modes.right='lost';wait(5000)
  assert.equal(c.phase,'ready')
  modes.right='typing';wait(1250)
  assert.equal(c.phase,'lead')
  assert.equal(c.count,5)
})

test('gestures count one at a time, and only the hand that was asked for',()=>{
  const {c,press,wait,at,heard}=setup()
  c.press('left',9)
  at(0)
  assert.deepEqual(c.outcomes,[])
  press('tap');wait(2900);press('tap','right')
  assert.equal(c.otherHand,true)
  wait(2900);press('pinch');wait(600)
  assert.equal(c.otherHand,false)
  assert.deepEqual(c.outcomes,['ok','as pinch'])
  assert.deepEqual(heard,['key','erase'])
  while(c.outcomes.length<20){press('tap');wait(500)}
  wait(300)
  assert.deepEqual([c.phase,c.index,c.outcomes.length],['lead',1,0])
})

test('one motion reported twice counts once, as the fault it is',()=>{
  const {c,press,wait,at}=setup()
  at(4)
  press('left');wait(200);press('tap')
  assert.deepEqual(c.outcomes,['as tap'])
  wait(600);press('tap');wait(100);press('left')
  assert.deepEqual(c.outcomes,['as tap','as tap'])
  wait(600);press('left');wait(60);press('left')
  assert.deepEqual(c.outcomes,['as tap','as tap','ok'])
  // Quick deliberate repeats all count, also when each is misread.
  wait(300);press('left');wait(300);press('left')
  assert.equal(c.outcomes.length,5)
  wait(600);press('tap');wait(300);press('tap');wait(50);press('tap')
  assert.deepEqual(c.outcomes.slice(5),['as tap','as tap'])
})

test('three seconds without a gesture is a miss, and a late answer repairs it',()=>{
  const {c,press,wait,at}=setup()
  at(0);press('tap');wait(3010)
  assert.deepEqual(c.outcomes,['ok','missed'])
  wait(200);press('tap')
  assert.deepEqual(c.outcomes,['ok','ok'])
  wait(1000);c.ignored('left')
  assert.deepEqual(c.outcomes,['ok','ok','ignored'])
})

test('a gesture the headset never sees does not hold the wearer up',()=>{
  const {c,wait,at}=setup()
  at(0);wait(5*3000+100)
  assert.deepEqual(c.outcomes,some(20,'missed'))
  wait(800)
  assert.equal(c.index,1)
})

test('time stands still while the hand is away or the headset menu is open',()=>{
  const {c,modes,wait,at,press,skip}=setup()
  at(1);press('pinch')
  modes.left='changing';wait(500)
  assert.equal(c.paused,'')
  modes.left='lost';wait(9000)
  assert.deepEqual([c.paused,c.lost,c.outcomes],['lost',1,['ok']])
  modes.left='typing';wait(2900)
  assert.deepEqual([c.paused,c.outcomes],['',['ok']])
  // A pinch that opens the menu is a failed pinch, counted once.
  c.menu();c.menu();modes.left='lost';skip(60000);wait(3000)
  assert.deepEqual([c.paused,c.lost,c.outcomes],['menu',1,['ok','menu']])
  modes.left='typing';wait(20)
  assert.equal(c.paused,'')
})

test('leaving VR keeps finished gestures and repeats the one in progress',()=>{
  const {c,press,wait,at}=setup()
  at(2);press('tap');wait(500);c.resume()
  assert.deepEqual([c.phase,c.index,c.outcomes],['ready',2,[]])
  wait(1250)
  assert.equal(c.phase,'lead')
})

test('the verdict allows one mix-up in twenty per hand and tells faults apart',()=>{
  const all=(...changed)=>steps.map((_,i)=>changed.find(([n])=>n===i)?.[1]??run(i))
  assert.equal(judge(all()),'pass')
  assert.equal(judge(all([0,run(0,'as pinch')],[1,run(1,'as tap')])),'pass')
  assert.equal(judge(all([0,run(0,'as pinch')],[1,run(1,'as tap','menu')])),'stop')
  // Two on each hand is within the limit on both.
  assert.equal(judge(all([1,run(1,'as tap','as tap')],[3,run(3,'as tap','as tap')])),'pass')
  assert.equal(judge(all([2,run(2,...some(5,'missed'))])),'repeat')
  assert.equal(judge(all(),4),'repeat')
  const slow={date:'',verdict:'pass',lost:0,steps:all([11,run(11,...some(3,'missed'))])}
  assert.equal(judge(slow.steps),'pass')
  assert.deepEqual(weak(slow).map(s=>s.side+s.gesture),['rightbackward'])
  assert.match(explain(slow)[1],/right hand back/)
  const own={date:'',verdict:'repeat',lost:0,steps:all([1,run(1,...some(6,'ignored'))])}
  assert.match(explain(own).join(' '),/fault in the app/)
  assert.match(describe(own),/REPEAT[^]*Left hand: tap 20\/20, pinch 14\/20 \(6 ignored\)/)
})

test('the latest result is kept on the device, and damage is harmless',()=>{
  const box=new Map(), store={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)}
  assert.equal(loadCheck(store),undefined)
  const r={date:'2026-12-25',verdict:'pass',lost:0,steps:[run(0)]}
  saveCheck(r,store)
  assert.deepEqual(loadCheck(store),r)
  // A retry shows what came before.
  saveCheck({...r,verdict:'stop'},store);saveCheck(r,store)
  assert.deepEqual(loadCheck(store).earlier,['pass','stop'])
  assert.match(describe(loadCheck(store)),/Earlier checks: pass, stop$/)
  for(const bad of ['{','null','[]','{"steps":3}']){box.set([...box.keys()][0],bad);assert.equal(loadCheck(store),undefined)}
  assert.doesNotThrow(()=>saveCheck(r,{getItem:()=>null,setItem:()=>{throw Error('full')}}))
})
