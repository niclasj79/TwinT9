import assert from 'node:assert/strict'
import test from 'node:test'
import { Composer } from '../src/composer.ts'
import flex from '../src/swedish-flex.json' with { type: 'json' }
test('Flex dictionary has 20,000 unique licensed ranked entries and newly supported words',()=>{
  assert.equal(flex.length,20000)
  assert.equal(new Set(flex).size,20000)
  for(const [keys,word] of [['524','jag'],['267823','bostad'],['883ö7','utför']]){
    const c=new Composer()
    for(const key of keys)c.add(key)
    assert.ok(c.matches.map(x=>x.toLowerCase()).includes(word),[word,c.matches].join(' '))
  }
})
test('exact typed letters constrain the indexed results and sentence case follows context',()=>{
  const c=new Composer()
  for(const t of ['b','o','7','8','2','3'])c.add(t)
  assert.ok(c.matches.includes('Bostad'))
  assert.ok(c.matches.every(w=>w.toLowerCase().startsWith('bo')))
  c.text='En '
  assert.ok(c.matches.includes('bostad'))
})
