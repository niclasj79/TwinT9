import test from 'node:test'
import assert from 'node:assert/strict'
import { Check, describe, explain, loadCheck, prompts, saveCheck } from '../src/check.ts'

const buttons={left:5,right:6,forward:7,backward:8,tap:9}
function setup(){
  const c=new Check(), modes={left:'typing',right:'typing'}, heard=[]
  c.onSignal=e=>heard.push(e)
  let now=0
  const wait=ms=>{for(let t=0;t<ms;t+=10)c.tick(now+=10,modes)}
  const press=(thumb,side=c.prompt.side)=>c.press(side,buttons[thumb])
  const right=()=>{const {side,thumb,slot}=c.prompt;thumb?press(thumb):c.choose(side,slot)}
  const run=()=>{while(c.phase!=='run'||c.done)wait(10)}
  /** Answer prompts until this one is on show. */
  const to=i=>{for(run();c.index<i;run())right();assert.equal(c.index,i)}
  const finish=()=>{while(c.phase!=='result'){if(c.phase==='run'&&!c.done)right();wait(10)}}
  return {c,modes,heard,wait,press,right,run,to,finish,skip:ms=>{now+=ms}}
}

test('every counted prompt needs a switch between the thumb and a held pinch',()=>{
  for(const side of ['left','right']){
    const own=prompts.filter(p=>p.side===side&&!p.practice)
    assert.equal(own.length,12)
    own.forEach((p,i)=>assert.equal(!!p.thumb,i%2===0))
    assert.deepEqual([...new Set(own.flatMap(p=>p.thumb??[]))].sort(),['backward','forward','left','right','tap'])
    assert.deepEqual([...new Set(own.flatMap(p=>p.slot??[]))].sort(),side==='left'?[0,1,2,3]:[0,1,2])
  }
})
test('it starts only when both hands are ready, without a button',()=>{
  const {c,modes,wait}=setup()
  modes.right='lost';wait(5000)
  assert.equal(c.phase,'ready')
  modes.right='typing';wait(1250)
  assert.equal(c.phase,'lead')
  assert.equal(c.count,5)
})
test('right answers all the way give a pass and lead on',()=>{
  const {c,finish,wait,heard}=setup()
  let saved;c.onDone=r=>saved=r
  finish()
  assert.equal(saved.verdict,'pass')
  assert.deepEqual(explain(saved),['24 of 24 right at the first try.','Switching works. You can type.'])
  assert.equal(heard.at(-1),'finish')
  assert.equal(c.press('left',9),false)
  wait(1600)
  assert.equal(c.press('left',9),true)
})
test('a wrong input is counted, explained, and the same prompt waits for the right one',()=>{
  const {c,to,press,right,finish}=setup()
  to(2)
  assert.deepEqual([c.prompt.thumb,c.number],['right',1])
  press('tap')
  assert.deepEqual([c.index,c.done,c.slip],[2,false,'a tap'])
  right();assert.equal(c.done,true)
  to(3);c.choose('left',2)
  assert.equal(c.slip,'another choice')
  finish()
  assert.deepEqual(c.result.hands.left,{thumb:[5,6],choice:[5,6]})
  assert.deepEqual(c.result.wrong,['a tap for a swipe right','another choice for choice 2'])
  assert.equal(c.result.verdict,'pass','two in twenty-four')
})
test('a stray right after a right answer still counts against it',()=>{
  const {c,to,press,right,wait,finish}=setup()
  to(3);right();wait(200);press('tap')
  assert.equal(c.done,true)
  finish()
  assert.deepEqual(c.result.wrong,['a tap for choice 2, just after it'])
  assert.deepEqual(c.result.hands.left.choice,[5,6])
})
test('letting go of nothing asks for a longer turn and is not a fault',()=>{
  const {c,to,finish}=setup()
  to(3);c.choose('left',-1)
  assert.deepEqual([c.slip,c.done],['nothing chosen',false])
  finish()
  assert.equal(c.result.wrong.length,0)
})
test('practice never counts, and no answer in nine seconds moves on',()=>{
  const {c,run,wait,press,to,finish}=setup()
  run();press('tap');wait(9100)
  assert.equal(c.index,1)
  to(4);wait(9100);assert.equal(c.index,5)
  finish()
  assert.deepEqual(c.result.wrong,['no answer for a tap'])
})
test('three faults, or inputs from the resting hand, are not good enough yet',()=>{
  const {c,to,press,finish}=setup()
  to(4);press('left');press('tap','right');c.choose('right',1);c.choose('right',-1)
  finish()
  assert.deepEqual([c.result.verdict,c.result.resting],['not yet',2])
  assert.match(explain(c.result)[1],/fault, not yours/)
  assert.match(describe(c.result),/NOT YET[^]*Typed by the resting hand: 2/)
})
test('time stands still while the hand is away or the headset menu is open',()=>{
  const {c,modes,wait,to,skip}=setup()
  to(3)
  modes.left='choosing';wait(3000)
  assert.equal(c.paused,'')
  modes.left='lost';wait(20000)
  assert.deepEqual([c.paused,c.lost,c.index],['lost',1,3])
  modes.left='typing';wait(20);assert.equal(c.paused,'')
  c.menu();c.menu();modes.left='lost';skip(60000);wait(3000)
  assert.deepEqual([c.paused,c.lost],['menu',1])
  modes.left='typing';wait(20)
  assert.equal(c.paused,'')
})
test('leaving VR keeps the answers and repeats the prompt in progress',()=>{
  const {c,to,wait}=setup()
  to(6);c.resume()
  assert.deepEqual([c.phase,c.index],['ready',6])
  wait(1250)
  assert.equal(c.phase,'lead')
})
test('the result names what the filter kept out, for tuning',()=>{
  const {c,to,finish}=setup()
  c.filtered('after',50)
  to(3);c.filtered('before',88.4);c.filtered('after',40);c.filtered('after',181);c.filtered('short')
  finish()
  assert.match(describe(c.result),/^Switching check: PASS\. 24 of 24[^]*Left hand: swipes and taps 6\/6, choices 6\/6\nRight hand: [^\n]*\nAccidents kept out of the text: 1 just before a pinch \(88 ms\), 2 just after one \(40–181 ms\), 1 very short pinch\nHand lost: 0×$/)
})
test('the latest result is kept on the device, and an earlier kind of check does not count',()=>{
  const box=new Map([['twint9-check-v1','{"verdict":"pass","steps":[]}']]), store={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)}
  assert.equal(loadCheck(store),undefined)
  const {c,finish}=setup();finish()
  const r=c.result
  saveCheck(r,store)
  assert.deepEqual(loadCheck(store),JSON.parse(JSON.stringify(r)))
  saveCheck({...r,verdict:'not yet'},store);saveCheck(r,store)
  assert.deepEqual(loadCheck(store).earlier,['pass','not yet'])
  assert.match(describe(loadCheck(store)),/Earlier checks: pass, not yet$/)
  for(const bad of ['{','null','[]','{"steps":3}']){box.set('twint9-check-v2',bad);assert.equal(loadCheck(store),undefined)}
  assert.doesNotThrow(()=>saveCheck(r,{getItem:()=>null,setItem:()=>{throw Error('full')}}))
})
