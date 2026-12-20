import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/session.ts'
import { Sprint, levels } from '../src/sprint.ts'
import { bindings } from '../src/composer.ts'
import { Hud } from '../src/hud.ts'
import { createCanvas, Path2D } from '@napi-rs/canvas'

globalThis.Path2D ??= Path2D

function game(lang='sv',mode='forgiving',level=0){
  let time=100
  const s=new Session()
  s.sprint=new Sprint('v5',()=>time)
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
function aim(s,id){
  s.desktop('hand:right')
  s.desktop(id)
  s.desktop('hand:right')
}
for(const [lang,set] of Object.entries(levels))for(const mode of ['forgiving','strict']){
  test(lang+' '+mode+' completes all six prompts through real keyboard controls',()=>{
    for(const [i,target] of set.entries()){
      const {s,g,advance}=game(lang,mode,i)
      advance(3000)
      for(const token of target.match(/\p{L}+|[^\s]/gu)){
        if(/^\p{L}+$/u.test(token)){
          for(const ch of token.toLowerCase()){
            if('åäö'.includes(ch))aim(s,'char:'+ch)
            else swipe(s,ch)
            advance(100)
          }
          const match=s.c.matches.find(w=>w.toLowerCase()===token.toLowerCase())
          assert.ok(match,token+' in '+target)
          if(s.c.exact===match)s.desktop('left9')
          else aim(s,'word:'+match)
        }else{
          if(token!==','){
            s.desktop('hand:right');s.desktop('mode:?!#');s.desktop('char:'+token);s.desktop('hand:right')
          }else aim(s,'char:,')
        }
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
  aim(s,'char:?')
  assert.equal(s.c.draft,'Vi');assert.equal(s.c.text,'')
  s.desktop('left9');assert.equal(s.c.text,'Vi ')
})
test('strict leaves invalid inputs for backspace; clocks and personal-best categories are separate',()=>{
  const {s,g,advance}=game('en','strict')
  advance(2999);assert.equal(g.phase,'countdown')
  advance(1);swipe(s,'z');assert.notEqual(s.c.display,'')
  s.desktop('right9');assert.equal(s.c.display,'')
  assert.notEqual(new Sprint('wrists').key,new Sprint('v5').key)
  assert.ok(g.key.includes(':strict:'))
})
test('Sprint canvas draws a separate left card with real start hit and shifted keyboard targets',()=>{
  const {s}=game()
  s.desktop('sprint:stop')
  const h=new Hud(createCanvas(1,1),s)
  h.resize(.6)
  h.draw()
  const start=h.hits.find(t=>t.id==='sprint:start')
  assert.ok(start.x<380)
  assert.equal(h.target(start.x+2,start.y+2),'sprint:start')
  assert.ok(h.hits.find(t=>t.id==='language').x>380)
  assert.equal(h.canvasWidth,1380)
})
