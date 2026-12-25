import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/session.ts'
import { Sprint, levels } from '../src/sprint.ts'
import { bindings } from '../src/composer.ts'
import { Hud } from '../src/hud.ts'
import { compare, loadRuns, report, saveRun } from '../src/results.ts'
import { createCanvas, Path2D } from '@napi-rs/canvas'

globalThis.Path2D ??= Path2D

function game(lang='sv',mode='forgiving',level=0){
  let time=100
  const s=new Session()
  s.sprint=new Sprint('pinch',()=>time)
  s.practice=true
  s.desktop('sprint:'+lang)
  s.desktop('sprint:'+mode)
  for(let i=0;i<level;i++)s.desktop('sprint:next')
  s.desktop('sprint:start')
  return {s,g:s.sprint,advance:d=>{time+=d;s.tick(time)}}
}
const keys=Object.fromEntries(bindings.typing.filter(x=>x.button!==9).flatMap(x=>['left','right'].map(h=>[x[h],h+x.button])))
function swipe(s,letter){
  const digit=Object.entries(bindings.alphabets[s.c.language]).find(([k,set])=>set.includes(letter.toUpperCase()))?.[0]
  assert.ok(digit,letter)
  s.desktop(keys[digit])
}
for(const [lang,set] of Object.entries(levels))for(const mode of ['forgiving','strict']){
  test(lang+' '+mode+' completes every prompt through swipes, taps, pinches and Spell',()=>{
    for(const [i,target] of set.entries()){
      const {s,g,advance}=game(lang,mode,i)
      advance(3000)
      for(const token of target.match(/\p{L}+|[^\s]/gu)){
        if(/^\p{L}+$/u.test(token)){
          for(const ch of token.toLowerCase()){swipe(s,ch);advance(100)}
          const same=w=>w.toLowerCase()===token.toLowerCase()
          if(s.c.matches.some(same)){
            for(let n=0;n<3&&!same(s.c.shown);n++)s.desktop('right0')
          }else{
            s.desktop('hand:right');s.desktop('spell')
            for(const ch of token.toUpperCase())s.desktop('spell:'+ch)
            s.desktop('hand:right')
          }
          assert.ok(same(s.c.shown),token+' in '+target)
          s.desktop('left9')
        }else for(let n=0;n<4&&s.c.text.trimEnd().at(-1)!==token;n++)s.desktop('left0')
        advance(20)
      }
      assert.equal(g.phase,'result',target+' produced '+s.c.display)
      assert.ok(g.elapsed>0)
      assert.equal(s.c.text.trim().toLowerCase(),target.toLowerCase())
    }
  })
}
test('countdown blocks early input, forgiving preserves valid prediction state and timer',()=>{
  const {s,g,advance}=game()
  swipe(s,'v');assert.equal(s.c.display,'')
  advance(3000)
  swipe(s,'a');assert.equal(s.c.display,'')
  advance(700);assert.equal(g.elapsed,700)
  swipe(s,'v');swipe(s,'i')
  assert.equal(s.c.draft,'Vi')
  s.desktop('left0')
  assert.equal(s.c.draft,'Vi');assert.equal(s.c.text,'')
  s.desktop('left9');assert.equal(s.c.text,'Vi ')
})
test('strict leaves invalid inputs for backspace; clocks and personal-best categories are separate',()=>{
  const {s,g,advance}=game('en','strict')
  advance(2999);assert.equal(g.phase,'countdown')
  advance(1);swipe(s,'z');assert.notEqual(s.c.display,'')
  s.desktop('right9');assert.equal(s.c.display,'')
  assert.notEqual(new Sprint('native-browser').key,new Sprint('pinch').key)
  assert.ok(g.key.includes(':strict:'))
})
test('practice docks its prompt above the text and hides completely in free writing',()=>{
  const {s}=game()
  s.desktop('sprint:stop')
  const h=new Hud(createCanvas(1,1),s)
  h.resize(.6)
  h.draw()
  const start=h.hits.find(t=>t.id==='sprint:start')
  assert.ok(start.y<190)
  assert.equal(h.target(start.x+2,start.y+2),'sprint:start')
  s.desktop('practice');h.draw()
  assert.ok(!h.hits.some(t=>t.id.startsWith('sprint:')))
})
test('no two controls overlap in any state',()=>{
  const {s}=game('sv')
  const h=new Hud(createCanvas(1,1),s)
  h.resize(.6)
  const check=name=>{
    h.draw()
    h.hits.forEach((a,i)=>{
      assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=1000&&a.y+a.h<=930,name+' '+a.id)
      for(const b of h.hits.slice(i+1))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,name+' '+a.id+' '+b.id)
    })
  }
  for(const xr of [false,true]){
    s.setXR(xr)
    s.sprint.control('stop',s.c);check('ready')
    s.setHand('left','typing');s.setHand('right','pointing')
    for(const ch of '2272')s.c.add(ch);check('choices')
    s.c.spelling=true;check('spelling')
    for(const board of ['123','?!#']){s.board=board;check(board)}
    s.board='ABC';s.sprint.phase='result';check('result')
  }
})

test('native keyboard uses shared targets and countdown, keeps scores separate, and ignores wrong text in Forgiving',()=>{
  let t=100
  const s=new Session()
  s.sprint=new Sprint('native-browser',()=>t)
  s.nativeStart=()=>true
  s.desktop('sprint:start')
  assert.equal(s.sprint.nativeText(s.c,'Vi ses snart.'),false)
  t+=3000
  assert.ok(s.sprint.nativeText(s.c,'Vi '))
  assert.equal(s.sprint.nativeText(s.c,'Vi seta'),false)
  assert.equal(s.c.text,'Vi ')
  s.desktop('left7')
  assert.equal(s.c.text,'Vi ')
  t+=2000
  assert.ok(s.sprint.nativeText(s.c,'Vi ses snart. '))
  assert.equal(s.sprint.phase,'result')
  assert.equal(s.sprint.elapsed,2000)
  assert.notEqual(s.sprint.key,new Sprint('native-vr').key)
  assert.notEqual(s.sprint.key,new Sprint('pinch').key)
})

test('native Strict keeps mistakes, scores Swedish and English, and requires a working keyboard to start',()=>{
  let t=0
  const s=new Session()
  s.sprint=new Sprint('native-vr',()=>t)
  s.nativeStart=()=>false
  s.desktop('sprint:start')
  assert.equal(s.sprint.phase,'ready')
  s.nativeStart=()=>true
  s.desktop('sprint:en');s.desktop('sprint:strict');s.desktop('sprint:start')
  t=3400
  assert.ok(s.sprint.nativeText(s.c,'I lke'))
  assert.equal(s.c.text,'I lke')
  assert.equal(s.sprint.phase,'running')
  assert.ok(s.sprint.nativeText(s.c,'I like coffee.'))
  assert.equal(s.sprint.phase,'result')
  assert.equal(s.sprint.elapsed,400)
})

test('the speed comparison uses matched Strict sentences and their latest runs',()=>{
  const data={}, store={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v}}
  const run=(native,level,wpm,mode='strict',lang='en')=>saveRun({native,lang,level,mode,wpm},store)
  assert.match(report(loadRuns(store)),/^Type the same/)
  for(const wpm of [2,10,12,14])run(false,0,wpm)
  run(false,1,30)
  run(true,0,20);run(true,0,90,'forgiving');run(true,0,90,'strict','sv')
  assert.deepEqual(compare(loadRuns(store)),{sentences:1,twint9:12,system:20,ratio:.6})
  assert.match(report(loadRuns(store)),/reaches 60 %/)
  store.getItem=()=>'broken'
  assert.deepEqual(loadRuns(store),[])
})
test('a finished run reports its typing speed once',()=>{
  const {s,g,advance}=game('en','strict'), runs=[]
  g.onResult=run=>runs.push(run)
  advance(3000)
  for(const word of ['i','like','coffee']){for(const ch of word)swipe(s,ch);advance(2000);s.desktop('left9')}
  s.desktop('left0')
  assert.equal(g.phase,'result')
  // Fourteen characters are 2.8 words, typed in six seconds.
  assert.deepEqual(runs.map(r=>({...r,wpm:Math.round(r.wpm)})),[{native:false,lang:'en',level:0,mode:'strict',wpm:28}])
})
