import test from 'node:test'
import assert from 'node:assert/strict'
import { Trace } from '../src/trace.ts'

const typing={facing:.1,index:1.4,middle:1,thumb:.4,ray:true,gap:.7}
const hand=(o={})=>({mode:'typing',evidence:typing,buttons:0,...o})
const both=(left={},right={})=>({left:hand(left),right:hand(right)})

test('the summary counts inputs, reasons and slow frames, and lists what was recognized in order',()=>{
  const t=new Trace()
  t.begin({started:'2026-01-01T00:00:00.000Z'})
  for(let f=0;f<100;f++){
    t.tick(5000+f*10+(f>=50?40:0))
    if(f===10)t.event('left','swipe','up')
    if(f===20)t.event('left','late swipe','left')
    if(f===30)t.event('left','dropped','pointing')
    if(f===31)t.event('left','dropped','tracking')
    if(f===32)t.event('right','refused')
    // Taps with one held pinch between them, which entered the second option.
    if(f>=60&&f<80)t.event('right',f===72?'choice':'swipe',f===72?'2':'tap')
    if(f===81)t.event('right','choice','0')
    if(f===82)t.event('right','dropped','after pinch 90 ms')
    if(f===83)t.event('right','taken back','60 ms before a pinch')
    if(f===85)t.event('right','ray pinch','mode')
    t.frame(2,f%10===0,both({mode:f===40?'lost':'typing',evidence:f===40?null:typing}))
  }
  const s=t.summary()
  assert.match(s,/100 frames/)
  assert.match(s,/median 10\.0 ms .* long 1\.0 %/)
  assert.match(s,/LEFT\nSwipes and taps: 2 accepted, 1 of them late/)
  assert.match(s,/Dropped: 2 \(pointing 1, tracking 1\)/)
  assert.match(s,/tracking lost 1×/)
  assert.match(s,/RIGHT\nSwipes and taps: 19 accepted, 0 of them late · 1 refused/)
  assert.match(s,/RIGHT[^]*Dropped: 1 \(after pinch 1\)\nTaken back before a pinch: 1 · short pinches: 0\nChoices: 1 entered, 1 let go on nothing · ray pinches: 1/)
  assert.match(s,/LEFT[^]*in order: up ×1, left ×1\n[^]*RIGHT[^]*in order: tap ×12, choice 2 ×1, tap ×7, no choice ×1/)
})

test('the log keeps the newest frames, ignores pauses, exports gaps as null and restarts clean',()=>{
  const t=new Trace(50)
  t.begin({userAgent:'test'})
  for(let f=0;f<80;f++){
    if(f===60){t.pause();t.pause()}
    t.tick(f*10+(f>=60?9000:0))
    t.frame(1,false,both(f===79?{mode:'lost',evidence:null}:{}))
  }
  assert.equal(t.frames,50)
  assert.match(t.summary(),/oldest frames dropped/)
  assert.match(t.summary(),/long 0\.0 %/)
  const saved=JSON.parse(t.export()), column=n=>saved.frames.map(f=>f[saved.columns.indexOf(n)])
  assert.equal(saved.userAgent,'test')
  assert.equal(column('t')[0],300)
  assert.deepEqual(column('t'),[...column('t')].sort((a,b)=>a-b))
  assert.equal(column('dt')[30],null)
  assert.equal(column('left.index').at(-1),null)
  assert.equal(saved.modes[column('left.mode').at(-1)],'lost')
  assert.equal(saved.events.filter(e=>e.kind==='paused').length,1)
  t.begin()
  assert.deepEqual([t.frames,t.events.length,t.summary()],[0,0,'No frames were recorded.'])
})
