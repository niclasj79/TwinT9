import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {model,blocks,summary,finishTrial} from './pairs.js'
const read=n=>JSON.parse(fs.readFileSync(new URL(n+'.json',import.meta.url)))
const tables={DATA:read('results'),ORDER:read('order'),WIDE:read('wide'),ADAPTED:read('adapted')}
for(const lang of ['en','sv'])test('All 21 layout pairs '+lang+' are answerable, balanced and reproducible',()=>{
 const list=Object.keys(tables.DATA.schemes).map(n=>model(n,lang,tables))
 for(const [i,a] of list.entries())for(const b of list.slice(i+1)){
  for(const firstB of [true,false]){
   const tasks=blocks(a,b,lang,firstB,12,42)
   const fair=blocks(a,b,lang,firstB,12,42,true)
   assert(fair.every(t=>a.predict(a.encode(t.word)).indexOf(t.word)===b.predict(b.encode(t.word)).indexOf(t.word)))
   assert.deepEqual(blocks(a,b,lang,firstB,12,42),tasks)
   assert.equal(tasks.length,26)
   assert.equal(tasks[2].name,firstB?b.name:a.name)
   assert.equal(new Set(tasks.map(t=>t.word)).size,13)
   assert.equal(tasks.filter((r,i)=>r.pair&&i%2===0&&r.name===a.name).length,6)
   for(const t of tasks){
    const m=t.name===a.name?a:b
    assert(m.predict(m.encode(t.word)).includes(t.word))
   }
  }
 }
})
test('Paired medians ignore warmup and unfinished pairs. Rate and side counts use actual inputs.',()=>{
 const r={actions:7,left:3,right:2,misses:0,undo:1,choice:0,sources:new Set(['keys']),confusion:[]}
 const run=(name,pair,elapsed,order)=>finishTrial({name,pair,word:'light'},r,elapsed,order)
 const rows=[run('A',0,1,1),run('A',1,3000,2),run('B',1,2800,3),run('B',2,2500,4),run('A',2,2900,5),run('A',3,90,6)]
 assert.equal(rows[1].wpm,20)
 const out=summary(rows,'A','B')
 assert.equal(out.pairs,2);assert.equal(out.delta,-300);assert.equal(out.second,100);assert.equal(out.per[0].corrected,2)
 assert.equal(out.per[0].left,6);assert.equal(out.firstA,-200);assert.equal(out.firstB,-400)
})
