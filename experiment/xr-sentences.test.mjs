import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SPELL} from '../src/composer.ts'
import {createTrial} from './xr-sentences.js'
import {model,summary} from './pairs.js'
import {sentenceBlocks,parseSentence} from './sentences.js'

const read=n=>JSON.parse(readFileSync(new URL(n+'.json',import.meta.url)))
const tables={DATA:read('results'),ORDER:read('order'),WIDE:read('wide')}
function trial(lang,custom='',first='A'){
  const models=Object.fromEntries(['Original','Bridge'].map(n=>[n,model(n,lang,tables)]))
  const tasks=sentenceBlocks({a:'Original',b:'Bridge',lang,first,pairs:12,list:42},custom)
  let time=0,interrupted=0,exited=false
  const rows=[]
  const s=createTrial({lang,tasks,models,rows,now:()=>time,interrupted:()=>interrupted++})
  s.exit=()=>exited=true
  s.setXR(true)
  for(const hand of ['left','right'])s.setHand(hand,'typing')
  const tick=n=>s.tick(time+=n)
  const tap=(side,button=9)=>{tick(60);s.route([{side,button}])}
  const turn=(side,option)=>{
    tick(200)
    s.grip(side);s.settle(side,false)
    const slot=s.dial[side].options.indexOf(option)
    assert.ok(slot>=0,option+' missing from '+s.dial[side].options)
    s.turn(side,18+10*slot,slot);s.letGo(side,slot)
  }
  function start(){
    tick(10);tick(1010)
    assert.equal(s.sprint.phase,'countdown')
    assert.equal(s.sprint.target,'')
    tick(3010)
    assert.equal(s.sprint.phase,'running')
  }
  function enter(t){
    start()
    const c=s.c,m=models[t.name]
    assert.equal(s.sprint.target,t.word)
    assert.ok(s.drill.label.includes(t.name))
    for(const {word,label,mark} of parseSentence(t.word,lang)){
      const seq=m.encode(word)
      for(const n of seq)tap(+n<4?'left':'right',[5,7,6,8][+n%4])
      const rank=m.predict(seq).indexOf(word)
      if(rank<0){
        turn('right',SPELL)
        for(const letter of word.replaceAll("'",'')){
          const {side,letters}=c.picker
          tap(side,+Object.keys(letters).find(k=>letters[k]===letter.toUpperCase()))
        }
        assert.equal(c.shown,label)
      }else assert.equal(c.matches[rank],label)
      if(rank>0)turn('right',label)
      else if(!mark||rows.length%2)tap('left')
      if(mark)turn('left',mark)
    }
    assert.equal(c.text.trim(),t.word)
    assert.equal(s.sprint.phase,'result')
    assert.deepEqual(c.own,[])
    const r=rows.at(-1)
    assert.equal(r.source,'webxr-hands')
    assert.equal(r.ms,r.words.reduce((sum,w)=>sum+w.ms,0))
    assert.ok(r.ms<3000+r.actions*200)
    tick(10);tick(2400)
  }
  return {s,tasks,models,rows,tick,start,tap,turn,enter,exited:()=>exited,interrupted:()=>interrupted}
}
for(const lang of ['sv','en'])test('XR • both dictionaries, every '+lang+' sentence, actual Session inputs',()=>{
  const t=trial(lang,'','B')
  for(const task of t.tasks)t.enter(task)
  assert.ok(t.exited())
  const result=summary(t.rows,'Original','Bridge')
  assert.equal(result.pairs,12)
  assert.ok(result.per[0].spelled>result.per[1].spelled && result.per[1].spelled>0)
  assert.equal(t.rows[2].name,'Bridge')
  assert.equal(t.rows[4].name,'Original')
  assert.ok(t.rows.every(r=>!r.undo&&!r.misses))
})
test('XR • names, Swedish compounds, spelling and matched scoring',()=>{
  const t=trial('sv','Ålvea har en födelsedagspresent.\nÄr Örvida här?')
  for(const task of t.tasks)t.enter(task)
  assert.equal(t.rows[2].words[0].spelled,true)
  assert.equal(t.rows[3].words[0].spelled,true)
  assert.equal(t.rows[2].words.at(-1).spelled,true)
  assert.equal(t.rows[3].words.at(-1).spelled,false)
})
test('XR • interrupts discard unscored attempts and retry the same arm',()=>{
  const t=trial('en','I’m home, Zavyne!')
  t.start()
  t.tap('left',5);t.tap('right')
  assert.equal(t.s.sprint.run.undo,1)
  t.s.drill.interrupt()
  assert.equal(t.interrupted(),1)
  assert.equal(t.s.c.display,'')
  t.start()
  t.s.setHand('left','lost')
  t.tick(20);t.tick(1300)
  assert.equal(t.interrupted(),2)
  assert.equal(t.rows.length,0)
  t.s.setHand('left','typing')
  t.enter(t.tasks[0]);t.enter(t.tasks[1]);t.enter(t.tasks[2])
  assert.equal(summary(t.rows,'Original','Bridge').pairs,0)
  t.enter(t.tasks[3])
  assert.equal(summary(t.rows,'Original','Bridge').pairs,1)
  assert.equal(t.s.c.language,'en')
})

test('XR • undo, stray suppression, wrong letters and punctuation stay in the same attempt',()=>{
  const t=trial('sv','Ålvea har en födelsedagspresent.')
  t.start()
  const {s,tap,turn}=t
  const p=s.sprint,c=s.c
  tap('left',6)
  s.grip('left');s.settle('left',true);s.release('left')
  assert.equal(p.run.actions,0)
  assert.equal(c.tokens.length,0)
  for(const key of [6,7,8])tap('left',key)
  tap('left')
  assert.equal(p.run.words.length,1)
  tap('right')
  assert.equal(p.run.words.length,0)
  tap('left')
  for(const n of [0,3,6,2])tap(n<4?'left':'right',[5,7,6,8][n%4])
  turn('right',SPELL)
  tap('left',5)
  assert.equal(c.spellIndex,0)
  for(const [side,key] of [['left',8],['left',6],['right',6],['left',6]])tap(side,key)
  assert.equal(c.shown,'Ålvi')
  tap('left')
  assert.equal(p.pendingMark,true)
  turn('left','!')
  assert.equal(c.text,'Hej Ålvi ')
  turn('left','.')
  assert.equal(t.rows[0].undo,1)
  assert.equal(t.rows[0].misses,2)
  assert.equal(t.rows[0].lettersSpelled,4)
  assert.equal(t.rows[0].tokens,2)
})

test('XR • restart from completed attempts preserves pair order and excludes partial timing',()=>{
  const t=trial('sv','Hämta cykelnyckeln åt Märvyn.')
  for(const task of t.tasks.slice(0,3))t.enter(task)
  t.start()
  t.tap('left',5)
  t.s.sprint.invalidate()
  const resumed=createTrial({...t,lang:'sv',interrupted:()=>{}})
  assert.equal(resumed.sprint.task.name,'Bridge')
  assert.equal(resumed.sprint.task.word,t.rows.at(-1).word)
  assert.equal(resumed.sprint.phase,'ready')
  assert.equal(resumed.sprint.run.actions,0)
  assert.equal(resumed.c.display,'')
  assert.equal(t.rows.length,3)
})
