import assert from 'node:assert/strict'
import test from 'node:test'
import { Session } from '../src/session.ts'
import { HandGate, SWIPE_GRACE_MS } from '../src/hand.ts'
import { Composer } from '../src/composer.ts'

const curl={facing:.1,index:1.41,middle:1,thumb:.43,ray:true}
const open={facing:.8,index:1.83,middle:1.92,thumb:1.3,ray:true}

test('debounce holds, cross-pose pinches and overlapping tap/pinch signals',()=>{
  const gate=new HandGate(), source={}
  let time=0
  const read=(pose,pressed=0)=>gate.sample({pose,source,pressed,supported:true},time+=55)
  read(curl);read(curl)
  assert.equal(gate.mode,'typing')
  assert.equal(read(curl,1<<9),9)
  assert.equal(read(curl,1<<9),null)
  read(curl)
  assert.equal(read(curl,1<<9),9)
  read(curl)
  assert.equal(read(curl,513),null)
  assert.equal(read(open,1),null)
  assert.equal(read(open,1),null)
  read(open)
  assert.equal(read(open,1),0)
  assert.equal(read(open,1),null)
  assert.equal(read(curl),null)
  read(curl)
  assert.equal(read(curl,1<<7),7)
})

// Quest reports a swipe as the thumb lifts, when the curl can briefly read as open.
test('a swipe survives a short pose disturbance and is typed once',()=>{
  const lifted={facing:.5,index:1.5,middle:1.2,thumb:.95,ray:true}
  for(const hz of [72,90])for(const bad of [lifted,{...curl,index:.7},open])for(let frames=1;frames*1000/hz<SWIPE_GRACE_MS-1000/hz;frames++){
    const gate=new HandGate(), source={}, got=[]
    for(let f=0;f<60;f++){
      const pose=f>30-frames&&f<=30?bad:curl
      const button=gate.sample({source,pose,pressed:f>=30&&f<33?1<<7:0,supported:true},f*1000/hz)
      if(button!==null)got.push([button,gate.late])
    }
    assert.deepEqual(got,[[7,true]],JSON.stringify({hz,bad,frames}))
  }
})

test('the swipe window never outlives typing, a pinch, an overlap, a menu or lost tracking',()=>{
  function run(steps){
    const gate=new HandGate(), source={}
    for(let t=0;t<=110;t+=11)gate.sample({source,pose:curl,pressed:0,supported:true},t)
    let at=110, result
    for(const [ms,pose,pressed] of steps)result=gate.sample({source,pose,pressed,supported:true},at+=ms)
    return [result,gate.drop]
  }
  const swipe=1<<5, tap=1<<9
  assert.deepEqual(run([[11,open,0],[SWIPE_GRACE_MS,open,swipe]]),[null,'pointing'])
  assert.deepEqual(run([[11,open,1],[11,open,tap]]),[null,'changing'])
  assert.deepEqual(run([[11,curl,1],[11,curl,tap]]),[null,'unarmed'])
  assert.deepEqual(run([[11,open,swipe|1]]),[null,'overlap'])
  assert.deepEqual(run([[11,open,swipe|tap],[11,open,tap],[11,open,tap|swipe]]),[null,'changing'])
  assert.deepEqual(run([[11,curl,1<<4],[11,curl,swipe]]),[null,'unarmed'])
  assert.deepEqual(run([[11,null,0],[11,curl,swipe]]),[null,'unarmed'])
  assert.deepEqual(run([[11,null,swipe]]),[null,'tracking'])
})

test('the session types a late swipe and reports only refused ones',()=>{
  const s=new Session(), refused=[]
  s.onRefuse=side=>refused.push(side)
  s.setHand('left','changing')
  s.route([{side:'left',button:5}])
  assert.deepEqual([s.c.tokens,refused],[[],['left']])
  s.route([{side:'left',button:5,late:true}])
  assert.deepEqual([s.c.tokens.length,refused],[1,['left']])
})

test('hand ray alone does not imply pointing or enable clicks',()=>{
  const gate=new HandGate(), source={}
  const sample=(t,pose,supported=true)=>gate.sample({source,pose,pressed:0,supported},t)
  sample(0,curl);sample(70,curl)
  assert.equal(gate.mode,'typing')
  sample(130,{...open,ray:false});sample(215,{...open,ray:false})
  assert.notEqual(gate.mode,'pointing')
  sample(230,open,false)
  assert.equal(gate.mode,'unsupported')
  sample(285,null)
  assert.equal(gate.mode,'lost')
})

test('both hands can enter a group in the same frame and invalidate a stale suggestion',()=>{
  const s=new Session()
  s.route([{side:'right',button:5},{side:'left',button:7}])
  assert.equal(s.c.tokens.join(''),'34')
  s.c.clear()
  s.desktop('right5');s.desktop('left7')
  const revision=s.c.revision
  s.setHand('left','pointing')
  s.route([{side:'left',button:0,target:'word:Hej',revision},{side:'right',button:7}])
  assert.equal(s.c.draft,'Hej')
  assert.equal(s.c.text,'')
  s.setHand('right','pointing')
  s.route(['left','right'].map(side=>({side,button:0,target:'word:Hej',revision:s.c.revision})))
  assert.equal(s.c.text,'Hej ')
})

test('comma replaces only automatic space and supports either pointing hand',()=>{
  for(const hand of ['left','right']){
    const s=new Session()
    for(const key of ['right5','left7','right7','left9','hand:'+hand,'char:,'])s.desktop(key)
    assert.equal(s.c.text,'Hej, ')
    assert.equal(s.step,4)
    s.desktop('char:å')
    assert.equal(s.step,5)
    assert.equal(s.mode[hand],'pointing')
    if(hand==='left')s.desktop('hand:left')
    for(const key of ['left6','left5','left9'])s.desktop(key)
    assert.equal(s.c.text,'Hej, Åsa ')
  }
  const c=new Composer()
  c.commit(true);c.mark(',')
  assert.equal(c.text,' , ')
})

test('a tray keeps the opposite hand live, digits persist and punctuation closes',()=>{
  const s=new Session()
  s.desktop('hand:right')
  s.desktop('mode:123')
  s.desktop('left5')
  assert.deepEqual(s.c.tokens,['2'])
  s.c.erase()
  s.desktop('char:1');s.desktop('char:2')
  assert.equal(s.board,'123')
  s.desktop('mode:?!#');s.desktop('char:!')
  assert.equal(s.board,'ABC')
  assert.equal(s.c.text,'12! ')
  s.desktop('hand:right')
  s.desktop('char:,')
  assert.equal(s.c.text,'12! ')
})

test('literal Swedish letters, unknown names, completions, and grapheme deletion',()=>{
  const c=new Composer()
  for(const t of ['7','6','ö','7'])c.add(t)
  assert.equal(c.exact,'Smör')
  c.clear()
  for(const t of '99999')c.add(t)
  assert.equal(c.commit(true),false)
  for(const l of 'ZYZYZ')c.resolve(l)
  assert.equal(c.commit(true),true)
  assert.equal(c.text,'Zyzyz ')
  c.clear()
  c.text='a\u030a'
  c.erase()
  assert.equal(c.text,'')
  c.setLanguage('en')
  for(const t of '4663')c.add(t)
  assert.deepEqual(c.matches.slice(0,2),['Good','Home'])
  assert.equal(c.commit(true,'Home'),true)
  assert.equal(c.text,'Home ')
  for(const t of '43556')c.add(t)
  assert.equal(c.commit(true,'hello'),true)
  assert.equal(c.text,'Home hello ')
})

test('A and O swipes never stand in for Swedish letters in prediction or Spell',()=>{
  const c=new Composer()
  for (const [sequence, excluded, expected] of [
    ['327','Får','Far'],['227','Bär','Bar'],['667','Mör','Mor'],
    ['272','Åsa'],['7667','Smör'],['252227','Blåbär']
  ]){
    c.clear()
    for(const t of sequence)c.add(t)
    assert.ok(!c.matches.includes(excluded))
    assert.ok(!c.commit(true,excluded))
    if(expected)assert.ok(c.matches.includes(expected))
    c.spelling=true
    for(let i=0;i<sequence.length;i++){
      assert.ok(!c.spellingOptions.some(letter=>'ÅÄÖ'.includes(letter)))
      c.resolve(c.spellingOptions[0])
    }
  }
  for(const [sequence, expected] of [
    ['3å7','Får'],['2ä7','Bär'],['6ö7','Mör'],['25å2ä7','Blåbär'],['7ä576ö74å7','Räksmörgås']
  ]){
    c.clear()
    for(const t of sequence)c.add(t)
    assert.ok(c.matches.includes(expected),sequence+' should match '+expected)
  }
})

test('the three pointer keys insert exact letters in both languages and erase independently',()=>{
  for(const lang of ['sv','en']){
    const s=new Session()
    s.c.setLanguage(lang)
    for (const ch of 'åäö')s.desktop('char:'+ch)
    assert.equal(s.c.display,'')
    s.desktop('hand:left')
    s.desktop('mode:ÅÄÖ')
    assert.equal(s.board,'ABC')
    for (const ch of 'åäö')s.desktop('char:'+ch)
    assert.deepEqual(s.c.tokens,['å','ä','ö'])
    assert.equal(s.c.display,'Åäö')
    s.desktop('right9')
    assert.equal(s.c.display,'Åä')
    s.desktop('char:ö')
    s.desktop('hand:left')
    s.desktop('left9')
    assert.equal(s.c.text,'Åäö ')
  }
})

test('Diagonal keeps W on right down and XYZ on right right',()=>{
  const s=new Session()
  s.desktop('right8')
  assert.deepEqual(s.c.groups,['TUVW'])
  s.c.spelling=true
  assert.ok(s.c.spellingOptions.includes('W'))
  s.c.clear()
  s.desktop('right6')
  assert.deepEqual(s.c.groups,['XYZ'])
  s.c.spelling=true
  assert.ok(!s.c.spellingOptions.includes('W'))
})
test('wrist commits are isolated from default, stale text, and changed rows',()=>{
  const s=new Session()
  s.c.add('4');s.c.add('3');s.c.add('5')
  const p={side:'right',button:0,target:'word:Hej',revision:s.c.revision,board:'ABC',wrist:true}
  s.route([p]);assert.equal(s.c.text,'')
  s.wristExperiment=true
  s.c.add('3')
  s.route([p]);assert.equal(s.c.text,'')
  s.c.clear();s.board='123'
  s.route([{side:'left',button:0,target:'char:å',revision:s.c.revision,board:'ABC',wrist:true}])
  assert.equal(s.c.display,'')
  s.route([{side:'left',button:0,target:'char:0',revision:s.c.revision,board:'123',wrist:true}])
  assert.equal(s.c.text,'0')
  assert.equal(s.board,'123')
})
