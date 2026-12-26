import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {groups, keys, routes, target, parse, direction, begin, choose, complete, retry} from '../public/flight/model.js'
const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const {typing,alphabets,pointing}=JSON.parse(read('contracts/gestures.json'))

test('both practice pads match the public contract and desktop shortcuts',()=>{
  const arrows=['←','↑','→','↓']
  for(const lang of ['en','sv']){
    const expected=['left','right'].flatMap(hand=>arrows.map(arrow=>{
      const token=typing.find(t=>t.arrow===arrow)[hand]
      return alphabets[lang][token]
    }))
    assert.deepEqual(groups.slice(0,8),expected)
  }
  assert.deepEqual(groups.slice(8),pointing.quickCharacters.map(x=>x.toUpperCase()))
  assert.deepEqual(keys,['a','w','d','s','arrowleft','arrowup','arrowright','arrowdown',',','å','ä','ö'])
  assert.deepEqual([...'hej,åsa'].map(target),[0,5,2,8,9,3,1])
})
test('all presets complete exactly once, with automatic spaces',()=>{
  for (const [lang,rows] of Object.entries(routes)){
    assert.equal(rows.length,6)
    for (const text of rows){
      assert.equal(parse(text,lang),text)
      const g=begin(text)
      for (const c of text.replaceAll(' ','')) assert.equal(choose(g,target(c)),true)
      assert.ok(complete(g))
      choose(g,0)
      assert.equal(g.attempts,text.replaceAll(' ','').length)
      assert.equal(g.longest,g.hits)
      assert.equal(retry(g),'')
    }
  }
})
test('a miss keeps the current target, resets the streak and feeds a focused retry',()=>{
  const g=begin('hej')
  for(const i of [0,0,5,5,1]) choose(g,i)
  assert.equal(g.index,2)
  assert.equal(g.run,0)
  assert.equal(g.attempts,5)
  choose(g,2)
  assert.equal(g.hits,3)
  assert.equal(g.longest,1)
  assert.equal(retry(g),'je ej je')
})
test('touch slop, dominant axis and opposite directions',()=>{
  assert.equal(direction(6,7),null)
  assert.deepEqual([[-14,0],[1,-28],[31,-12],[4,21]].map(d=>direction(...d)),[0,1,2,3])
})
test('input normalizes Swedish and rejects unsupported symbols and empty prompts',()=>{
  assert.equal(parse('  HeJ,  A\u030Asa   ','sv'),'hej, åsa')
  for (const invalid of [' ', ',,', 'åsa','123','<b>','a'.repeat(71)])assert.equal(parse(invalid,'en'),null)
})
test('trainer is opt-in and dependency free',()=>{
  assert.match(read('index.html'),/href="\.\/flight\/index.html"/)
  assert.match(read('public/flight/index.html'),/type="module" src=".\/flight.js"/)
  assert.doesNotMatch(read('public/flight/flight.js'),/fetch\(|sendBeacon|WebSocket|https?:/)
})
