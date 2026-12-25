import test from 'node:test'
import assert from 'node:assert/strict'
import {Session} from '../src/session.ts'
import {Sprint} from '../src/sprint.ts'
import {describe, Drill, judge, loadSpeed, measure, nextStep, saveAnswer, saveTime, sentences} from '../src/speed.ts'

const memory=()=>{const box=new Map();return {getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v),box}}
const N=sentences.length
/** A finished session where TwinT9 takes `ratio` of the system keyboard's speed. */
const session=(ratio,comfort='same',eyes='same')=>({date:'',times:{twint9:Array(N).fill(1000/ratio),system:Array(N).fill(1000)},comfort,eyes})

test('one step at a time, and the order swaps every session',()=>{
  const store=memory(), seen=[]
  for(let i=0;i<200;i++){
    const step=nextStep(loadSpeed(store))
    if(step.kind==='done'){seen.push(step.verdict);break}
    if(step.kind==='ask'){seen.push(step.question);saveAnswer(step.question,'same',store);continue}
    const name=step.session+' '+step.keyboard+' '+step.half
    if(seen.at(-1)!==name)seen.push(name)
    saveTime(step.keyboard,step.left[0],step.keyboard==='system'?1000:2000,store)
  }
  assert.deepEqual(seen,['1 twint9 1','1 system 2','comfort','eyes','2 system 1','2 twint9 2','comfort','eyes',
    '3 twint9 1','3 system 2','comfort','eyes','4 system 1','4 twint9 2','comfort','eyes','stop'])
})
test('a break goes on at the same sentence, and nothing is saved twice',()=>{
  const store=memory()
  saveTime('twint9',0,1500,store);saveTime('twint9',1,null,store);saveTime('twint9',1,900,store)
  assert.deepEqual(nextStep(loadSpeed(store)).left,[2,3,4,5,6])
  assert.deepEqual(loadSpeed(store)[0].times.twint9,[1500,null])
})
test('speed is measured only on sentences finished with both keyboards',()=>{
  const s=session(.5)
  s.times.twint9[6]=null;s.times.system[5]=null
  assert.ok(Math.abs(measure(s).ratio-.5)<1e-9)
  assert.equal(measure({date:'',times:{twint9:Array(N).fill(null),system:Array(N).fill(1)}}),null)
  // Five letters are one word.
  const one={date:'',times:{twint9:[60000],system:[30000]}}
  assert.ok(Math.abs(measure(one).twint9-sentences[0].length/5)<1e-9)
})
test('the verdict needs both orders, and stops only after four slow sessions',()=>{
  assert.equal(judge([session(.95)]),undefined)
  assert.equal(judge([session(.7),session(.95)]),'pass')
  assert.equal(judge([session(.6),session(.7),session(.7)]),undefined)
  assert.equal(judge([session(.4),session(.5),session(.6),session(.7)]),'stop')
  const liked=session(.6,'twint9'), eyes=session(.6,'same','twint9')
  assert.equal(judge([liked,liked,liked,session(.6)]),'gain')
  assert.equal(judge([liked,liked,eyes,eyes]),'stop')
  assert.match(describe([session(.6,'twint9','system')]),/1 of at most 4[^]*TwinT9 reached 60%\. Comfort: TwinT9\. Eyes on the text: Quest keyboard\./)
  assert.equal(describe([]),'')
})
test('damaged storage starts over instead of failing',()=>{
  const store=memory()
  saveTime('twint9',0,1,store)
  for(const bad of ['{','{}','[{}]','[null]']){store.box.set([...store.box.keys()][0],bad);assert.deepEqual(loadSpeed(store),[])}
})

function drill(keyboard,left){
  let now=0
  const s=new Session(), times=[], heard=[]
  s.sprint=new Sprint(keyboard==='system'?'native-browser':'pinch',()=>now,'sv')
  if(keyboard==='twint9')s.setXR(true)
  s.drill=new Drill(s.sprint,s.c,{keyboard,session:1,left})
  s.drill.onTime=(...a)=>times.push(a)
  s.drill.onDone=()=>heard.push('done')
  s.drill.onStart=()=>heard.push('start')
  const wait=ms=>{for(let t=0;t<ms;t+=20){now+=20;s.tick(now)}}
  return {s,times,heard,wait}
}
test('in VR each sentence starts by itself, in Strict and in English',()=>{
  const {s,times,heard,wait}=drill('twint9',[0,1])
  wait(3000)
  assert.equal(s.sprint.phase,'ready')
  s.mode.left=s.mode.right='typing';wait(1300)
  assert.equal(s.sprint.phase,'countdown')
  assert.deepEqual([s.sprint.mode,s.c.language,s.sprint.target],['strict','en',sentences[0]])
  wait(3100)
  // A lost view restarts the sentence. It is not counted.
  s.sprint.invalidate();wait(4500)
  assert.equal(s.sprint.phase,'running')
  s.sprint.apply(s.c,()=>{s.c.text=sentences[0];return true});wait(40)
  assert.equal(times.length,1)
  assert.ok(times[0][0]===0 && times[0][1]>0)
  wait(2300)
  assert.deepEqual([s.sprint.phase,s.sprint.target,s.c.text],['countdown',sentences[1],''])
  wait(3100);s.drill.skip()
  assert.deepEqual(times[1],[1,null])
  assert.equal(s.drill.done,true)
  wait(4000);wait(4000)
  assert.deepEqual(heard.filter(h=>h==='done'),['done'])
})
test('on the page the first sentence waits for a click, and the rest follow',()=>{
  const {s,times,wait}=drill('system',[5,6])
  wait(5000)
  assert.equal(s.sprint.phase,'ready')
  s.drill.start();wait(3100)
  s.sprint.nativeText(s.c,sentences[5]);wait(2300)
  assert.equal(times.length,1)
  assert.equal(s.sprint.phase,'countdown')
})
