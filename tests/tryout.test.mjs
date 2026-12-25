import test from 'node:test'
import assert from 'node:assert/strict'
import {Session} from '../src/session.ts'
import {Sprint} from '../src/sprint.ts'
import {Drill, pace, saveTime, loadSpeed, sentences} from '../src/speed.ts'
import {loadTry, nextTry, saveTry, speedStore, stages} from '../src/tryout.ts'

const memory=()=>{const box=new Map();return {getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v),box}}
test('the try-out shows both layouts, then asks, then gets out of the way',()=>{
  const store=memory(), seen=[]
  for(let next;(next=nextTry(loadTry(store)));){
    seen.push(next.kind==='try'?stages[next.from].layout:next.question)
    if(next.kind==='try')saveTry({done:next.from+1},store)
    else saveTry(next.question==='keep'?{keep:'hands'}:{hold:'same'},store)
  }
  assert.deepEqual(seen,['hands','hands','hands','panel','hands','keep','hold'])
  assert.equal(nextTry({done:5,keep:'panel'}),undefined)
  assert.ok(stages.every(s=>sentences[s.sentence]))
  store.setItem('twint9-tryout-v1','{"done":"x"}')
  assert.deepEqual(loadTry(store),{done:0})
})
test('each stage sets the layout and tells how to hold the hands',()=>{
  let now=0
  const s=new Session(), done=[]
  s.sprint=new Sprint('pinch',()=>now,'en');s.setXR(true)
  s.drill=new Drill(s.sprint,s.c,{keyboard:'twint9',session:0,left:stages.slice(2).map(x=>x.sentence),stages})
  s.drill.onTime=()=>done.push(s.drill.number)
  const wait=ms=>{for(let t=0;t<ms;t+=20){now+=20;s.tick(now)}}
  wait(40)
  assert.deepEqual([s.layout,s.drill.label],['hands','Try-out  ·  3 of 5'])
  assert.match(s.drill.note,/lap/)
  s.mode.left=s.mode.right='typing';wait(4500)
  assert.equal(s.sprint.target,sentences[stages[2].sentence])
  s.drill.skip();wait(40)
  assert.equal(s.layout,'panel')
  s.drill.skip();wait(40)
  assert.equal(s.layout,'hands')
  s.drill.skip()
  assert.deepEqual(done,[3,4,5])
  assert.equal(s.drill.done,true)
})
test('speed results of the two layouts never mix',()=>{
  const store=memory()
  saveTime('twint9',0,24000,speedStore('panel',store))
  assert.deepEqual(loadSpeed(speedStore('hands',store)),[])
  saveTime('twint9',0,12000,speedStore('hands',store))
  // The first round on the panel is still there, also under its old name.
  assert.ok(Math.abs(pace(loadSpeed(store))-7)<1e-9)
  assert.ok(Math.abs(pace(loadSpeed(speedStore('hands',store)))-14)<1e-9)
  assert.equal(pace([]),null)
})
