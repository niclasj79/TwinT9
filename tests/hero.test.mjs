import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/session.ts'

test('Superhero effects distinguish intent, reversal and a two-handed commit without changing text',()=>{
  const results=[]
  for(const skin of ['calm','hero']){
    const s=new Session(), cues=[]
    s.onHero=(cue,h)=>cues.push([cue,h])
    s.setSkin(skin)
    s.setXR(true);s.setHand('left','typing');s.setHand('right','typing')
    s.grip('left');s.release('left')
    assert.equal(cues.length,skin==='hero'?1:0)
    s.grip('left');s.settle('left',false);s.letGo('left',-1)
    assert.equal(s.c.display,'')
    s.route([{side:'left',button:7}])
    for(const side of ['left','right']){
      s.grip(side);s.settle(side,false)
      s.turn(side,28,side==='left'?2:1)
    }
    const preview=s.view.text
    s.letGo('left',2);s.release('right')
    assert.equal(s.c.text.trim(),preview.trim())
    assert.match(s.c.text,/\?/)
    results.push(s.c.text)
    assert.deepEqual(cues,skin==='calm'?[]:[
      ['suit',undefined],['open','left'],['reverse','left'],
      ['open','left'],['open','right'],['dual','left'],['reverse','right']
    ])
  }
  assert.equal(results[0],results[1])
})
