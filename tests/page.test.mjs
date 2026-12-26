import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { signs } from '../src/composer.ts'
import { Drill } from '../src/speed.ts'
import { Session } from '../src/session.ts'
import { Sprint } from '../src/sprint.ts'

globalThis.Path2D??=Path2D
globalThis.document??={createElement:()=>createCanvas(1,1)}
const { Page }=await import('../src/page.ts')

function page(){
  const s=new Session();s.c.setLanguage('en');s.sprint=new Sprint('pinch',()=>0,'en')
  const p=new Page(createCanvas(1,1),s)
  const draw=()=>{p.fit();p.draw();return p.hits}
  // Click where the wearer of a mouse would: in the middle. The last control drawn lies on top.
  const click=id=>{
    const hits=draw(), t=hits.find(h=>h.id===id)
    assert.ok(t,id+' is on the page')
    const x=t.x+t.w/2, y=t.y+t.h/2, top=hits.findLast(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)
    assert.equal(top.id,id,'nothing covers '+id)
    s.desktop(id)
  }
  return {s,p,draw,click}
}
test('a sentence can be written on the page with clicks alone',()=>{
  const {s,click}=page()
  for(const id of ['left6','right5'])click(id)
  click("word:I'm");assert.equal(s.c.text,"I'm ")
  for(const id of ['left6','right5','right5','left7'])click(id)
  click('pinch:right');click('pick:right:1')
  click('pinch:left');click('pick:left:3')
  assert.equal(s.c.text,"I'm home! ")
  click('right9');assert.equal(s.c.text,"I'm home ",'delete takes the mark back')
  click('reset');assert.equal(s.c.display,'')
  click('language');assert.equal(s.c.language,'sv')
})
test('every option of both rings can be clicked, and so can the letters while spelling',()=>{
  const {s,click}=page()
  for(const [i,sign] of signs.entries()){s.c.clear();s.c.text='x';click('pinch:left');click('pick:left:'+i);assert.ok(s.c.text.includes(sign),sign)}
  s.c.clear();for(const id of ['left6','right5'])click(id)
  click('spell');click('left5');click('right7')
  assert.deepEqual([s.c.spelling,s.c.tokens.join('')],[false,'gn'])
  click('left9');assert.equal(s.c.text,'Gn ')
})
test('the page offers no switch between typing and pointing, and nothing lies outside it or overlaps',()=>{
  const {s,p,draw}=page()
  const check=name=>{
    const hits=draw()
    for(const h of hits)assert.ok(h.x>=0&&h.y>=0&&h.x+h.w<=p.width&&h.y+h.h<=p.height,name+' '+h.id)
    assert.ok(!hits.some(h=>/^(hand:|mode:|exit|recenter|sprint:(strict|forgiving))/.test(h.id)),name)
    // Options of an open ring may lie over the other circle. Nothing else may touch.
    const rest=hits.filter(h=>!h.id.startsWith('pick:')&&!/^(left|right)9$/.test(h.id))
    rest.forEach((a,i)=>{for(const b of rest.slice(i+1))assert.ok(a.x+a.w<=b.x+1||b.x+b.w<=a.x+1||a.y+a.h<=b.y+1||b.y+b.h<=a.y+1,name+' '+a.id+' '+b.id)})
  }
  check('empty');const free=p.height
  for(const id of ['left6','right5','right5','left7'])s.desktop(id)
  check('words');s.desktop('pinch:right');check('right ring');s.desktop('pinch:left');check('left ring');s.desktop('pinch:left')
  p.small=true;check('phone');p.small=false
  s.practice=true;check('practice');assert.ok(p.height>free,'room for the sentence')
  s.sprint.control('start',s.c);check('countdown');s.sprint.phase='result';check('result')
})
test('the system keyboard and the end of a test keep their own screens',()=>{
  const {s,draw}=page()
  s.sprint.setLayout('native-browser');s.practice=true
  assert.ok(draw().some(h=>h.id==='sprint:start')&&!draw().some(h=>h.id==='left5'))
  s.drill=new Drill(s.sprint,s.c,{session:1,keyboard:'system',half:2,left:[0]});draw()
})
