import test from 'node:test'
import assert from 'node:assert/strict'
import { OUT, palm, slotAt, START, STEP, turned } from '../src/dial.ts'
import { AFTER_MS, BEFORE_MS, BLINK_MS, HandGate, OPEN_MS, SURE_MS } from '../src/hand.ts'
import { Session } from '../src/session.ts'
import { Check } from '../src/check.ts'
import { bindings, signs } from '../src/composer.ts'

const curl={facing:.1,index:1.41,middle:1,thumb:.43,ray:true}, open={facing:.8,index:1.83,middle:1.92,thumb:1.3,ray:true}
const TAP=1<<9, LEFT=1<<5, RIGHT=1<<6
const spin=degrees=>{const a=degrees*Math.PI/180;return {axis:{x:0,y:0,z:-1},across:{x:-Math.sin(a),y:Math.cos(a),z:0}}}

test('the first option needs a clear turn, each option is a wide step, and either direction works',()=>{
  assert.deepEqual([START,STEP,OUT],[12,10,7])
  const both=n=>({inward:n})
  let slot=-1
  const seen=[]
  for(let a=0;a<=60;a++){const next=slotAt(a,slot,both(4));if(next!==slot)seen.push([a,slot=next])}
  assert.deepEqual(seen,[[12,0],[22,1],[32,2],[42,3]])
  for(const wobble of [-1.5,1.5,-2])assert.equal(slotAt(32+wobble,2,both(4)),2,'trembling at an edge')
  assert.equal(slotAt(9,0,both(4)),-1,'back to nothing')
  assert.equal(slotAt(-25,-1,both(4)),1)
  assert.equal(slotAt(80,-1,both(3)),2)
  assert.equal(slotAt(80,-1,both(0)),-1)
  assert.equal(slotAt(30,3,both(2)),1,'the list got shorter')
})

test('the left hand has marks inward and symbols outward, and a turn never slips from one to the other',()=>{
  const left={inward:4,outward:7}, seen=[]
  let slot=-1
  for(let a=0;a>=-70;a--){const next=slotAt(a,slot,left);if(next!==slot)seen.push([a,slot=next])}
  assert.deepEqual(seen,[[-12,4],[-19,5],[-26,6],[-33,7],[-40,8],[-47,9],[-54,10]])
  assert.equal(slotAt(-24.5,6,left),6,'trembling at an edge')
  assert.equal(slotAt(-9,4,left),-1,'back to nothing')
  // Tracking may jump across the start. The old side is forgotten.
  assert.deepEqual([slotAt(15,10,left),slotAt(-15,3,left),slotAt(5,10,left)],[0,4,-1])
  assert.deepEqual([slotAt(50,-1,{inward:0,outward:0}),slotAt(-50,-1,{inward:0,outward:0})],[-1,-1])
})

test('a turn is measured about the forearm, inward is positive on both hands, and an arm swing is not a turn',()=>{
  for(const [side,sign] of [['right',1],['left',-1]])assert.ok(Math.abs(turned(spin(0),spin(sign*25),side)-25)<.01,side)
  const swing=a=>{const c=Math.cos(a),s=Math.sin(a);return {axis:{x:-s,y:0,z:-c},across:{x:0,y:1,z:0}}}
  assert.ok(Math.abs(turned(swing(0),swing(.5),'right'))<.01)
  assert.equal(palm({}),null)
})

/** Play a list of [duration, buttons, turn, pose] at a frame rate, and collect what comes out. */
function play(script,{hz=90,side='right',ways={inward:3}}={}){
  const gate=new HandGate(side), source={}, out=[]
  gate.ways=ways
  let now=0, sign=side==='right'?1:-1
  for(const [ms,pressed,turn=0,pose=curl] of [[300,0],...script])for(let end=now+ms;now<end;now+=1000/hz){
    const button=gate.sample({source,pose,pressed,supported:true,palm:spin(sign*turn)},now)
    if(button!==null)out.push(button)
    if(gate.event==='sure'&&gate.stray!==null)out.push('undo')
    if(gate.event==='let go')out.push('choice '+(gate.chosen+1))
    if(['short','cancelled'].includes(gate.event))out.push(gate.event)
    if(gate.drop)out.push('drop '+gate.drop)
  }
  return {out,gate}
}
const got=(script,o)=>play(script,o).out

test('a pinch alone enters nothing, however long it is held',()=>{
  for(const hz of [72,90])for(const ms of [200,1000,5000])assert.deepEqual(got([[ms,1],[400,0]],{hz}),['choice 0'])
})
test('turn and let go enters the option, on both hands and in both directions',()=>{
  for(const side of ['left','right'])for(const hz of [72,90])for(const way of [1,-1])for(const [turn,n] of [[8,0],[17,1],[27,2],[50,3]])
    assert.deepEqual(got([[120,1],[300,1,way*turn],[400,0,way*turn]],{hz,side}),['choice '+n],[side,hz,way,turn].join())
})
test('an outward turn of the left hand reaches every symbol at both frame rates',()=>{
  for(const hz of [72,90])for(let i=0;i<7;i++)
    assert.deepEqual(got([[120,1],[300,1,-(START+(i+.5)*OUT)],[400,0,-(START+(i+.5)*OUT)]],{hz,side:'left',ways:{inward:4,outward:7}}),['choice '+(5+i)])
})
test('turning back to the start and letting go enters nothing',()=>{
  assert.deepEqual(got([[100,1],[200,1,30],[200,1,3],[300,0]]),['choice 0'])
})
test('a jerk of the wrist while the fingers open does not change the option',()=>{
  assert.deepEqual(got([[100,1],[300,1,27],[40,1,38],[300,0,45]]),['choice 2'])
})
test('a slow thumb still opens the choices. No pose has to come first',()=>{
  const odd={...curl,index:.7}
  assert.deepEqual(got([[900,0,0,odd],[100,1,0,odd],[300,1,17],[300,0]]),['choice 1'])
})
test('swipes and taps on the way into a pinch are taken back',()=>{
  for(const stray of [TAP,LEFT,RIGHT])for(const gap of [20,80,140])
    assert.deepEqual(got([[22,stray],[gap,0],[400,1],[400,0]]),[31-Math.clz32(stray),'undo','choice 0'],stray+' '+gap)
  // A swipe that was finished well before is kept.
  assert.deepEqual(got([[22,LEFT],[BEFORE_MS+30,0],[400,1],[400,0]]),[5,'choice 0'])
})
test('swipes and taps during a pinch and just after it are ignored, and later ones count',()=>{
  assert.deepEqual(got([[200,1],[33,1|TAP],[200,1,17],[OPEN_MS+20,0],[400,0]]),['drop pinching','choice 1'])
  for(const wait of [10,80,150])
    assert.deepEqual(got([[300,1,0],[wait,0],[33,TAP],[500,0]]).filter(x=>x!=='choice 0'),['drop after pinch'],'after '+wait)
  assert.deepEqual(got([[300,1],[AFTER_MS+80,0],[33,TAP],[200,0]]),['choice 0',9])
  // A stray that is still held when the pause ends must not count late.
  assert.deepEqual(got([[300,1],[180,0],[200,TAP],[200,0]]),['choice 0','drop after pinch'])
})
test('a tap that also reads as a very short pinch still counts, once',()=>{
  assert.deepEqual(got([[44,1],[33,1|TAP],[300,0]]),[9,'short'])
  assert.deepEqual(got([[44,1|TAP],[300,0]]),[9,'short'])
  assert.deepEqual(got([[60,1],[300,0]]),['short'])
  assert.deepEqual(got([[60,1],[90,0],[33,TAP],[200,0]]),['short',9])
  assert.ok(60<SURE_MS)
})
test('tracking that flickers while the wrist turns does not let go',()=>{
  assert.deepEqual(got([[150,1],[100,1,17],[33,0,17],[200,1,27],[33,0,27],[100,1,27],[300,0,27]]),['choice 2'])
  assert.deepEqual(got([[150,1],[200,1,17],[BLINK_MS-60,0,17,null],[150,1,17],[300,0,17]]),['choice 1'])
  assert.deepEqual(got([[150,1],[200,1,17],[BLINK_MS+60,0,17,null],[400,1,17],[300,0]]),['cancelled'])
  assert.deepEqual(got([[150,1],[200,1,17],[50,1<<4],[300,0]]),['cancelled'],'the headset menu')
})
test('a pointing hand still clicks with a pinch, and closing it types nothing by accident',()=>{
  assert.deepEqual(got([[300,0,0,open],[200,1,40,open],[300,0,0,open]]),[0])
  assert.deepEqual(got([[300,0,0,open],[90,0],[33,TAP],[300,0],[33,TAP],[100,0]]),['drop pointing',9])
})

const english=text=>{const s=new Session();s.xr=true;s.c.setLanguage('en');s.c.text=text;s.mode={left:'typing',right:'typing'};return s}
const enter=(s,word)=>{
  for(const l of word.toUpperCase()){
    const key=Object.keys(bindings.alphabets.en).find(k=>bindings.alphabets.en[k].includes(l)), item=bindings.typing.find(t=>t.left===key||t.right===key)
    s.route([{side:item.left===key?'left':'right',button:item.button}])
  }
}
const choose=(s,side,slot,stray=false)=>{s.grip(side);s.settle(side,stray);if(slot>=0)s.turn(side,17,slot);const seen=s.view.text;s.letGo(side,slot);return seen}

test('the right hand enters the chosen word with a space, and the text shows it before',()=>{
  const s=english('Come ')
  enter(s,'home')
  assert.equal(s.c.draft,'good')
  assert.equal(choose(s,'right',1),'Come home')
  assert.equal(s.c.text,'Come home ')
  s.route([{side:'right',button:9}])
  assert.deepEqual([s.c.text,s.c.tokens.length],['Come ',4],'Delete takes the word back')
  assert.equal(choose(s,'right',-1),'Come good')
  assert.deepEqual([s.c.text,s.c.tokens.length,s.view.by],['Come ',4,undefined])
})
test('the left hand accepts the word and enters the mark',()=>{
  const s=english('Come ')
  enter(s,'home');choose(s,'right',1)
  assert.equal(choose(s,'left',2),'Come home?')
  assert.equal(s.c.text,'Come home? ')
  enter(s,'of')
  assert.equal(choose(s,'left',0),'Come home? Of.')
  s.route([{side:'right',button:9}])
  assert.deepEqual([s.c.text,s.c.tokens.length],['Come home? ',2])
  const empty=english('')
  choose(empty,'left',0);assert.equal(empty.c.text,'')
  assert.equal(choose(empty,'left',signs.indexOf('(')),'(','a symbol can come first')
  choose(empty,'right',-1);assert.match(empty.message,/Swipe first/)
})
test('the text shows each sign as it will be entered, with its spaces',()=>{
  const says=(before,word,sign)=>{const s=english(before);enter(s,word);const seen=choose(s,'left',signs.indexOf(sign));assert.equal(seen,s.c.text.trimEnd());return s.c.text}
  assert.deepEqual("'-/()_=".split('').map(sign=>says('x ','of',sign)),["x of'",'x of-','x of/','x of (','x of) ','x of_','x of='])
  const s=english('');enter(s,'a');s.route([{side:'left',button:9}])
  assert.equal(choose(s,'left',signs.indexOf('=')),'A =');assert.equal(s.c.text,'A = ')
  s.route([{side:'right',button:9}])
  assert.equal(s.c.text,'A ','Delete takes the sign and its space back')
  assert.equal(choose(s,'left',signs.indexOf("'")),"A'",'an apostrophe takes the space away')
  // With a word chosen on the right hand at the same time.
  const b=english('x ');enter(b,'home');for(const h of ['right','left']){b.grip(h);b.settle(h,false)};b.turn('right',27,1);b.turn('left',-37,signs.indexOf('('))
  assert.equal(b.view.text,'x home (');b.letGo('left',signs.indexOf('('));assert.equal(b.c.text,'x home (')
})
test('with both hands turned, whoever lets go first enters what the text shows',()=>{
  const both=()=>{const s=english('Come ');enter(s,'home');for(const h of ['right','left']){s.grip(h);s.settle(h,false)};s.turn('right',27,1);s.turn('left',37,2);return s}
  const a=both()
  assert.equal(a.view.text,'Come home?')
  a.letGo('left',2)
  assert.equal(a.c.text,'Come home? ')
  assert.equal(a.turn('right',27,1),false,'the word is used up')
  const b=both()
  b.letGo('right',1)
  assert.equal(b.view.text,'Come home?')
  b.letGo('left',2)
  assert.equal(b.c.text,'Come home? ')
})
test('a stray letter disappears before the choices are shown, with everything as it was',()=>{
  const s=english('Come ')
  enter(s,'home')
  s.route([{side:'right',button:5}])
  assert.equal(s.c.tokens.length,5)
  choose(s,'right',1,true)
  assert.equal(s.c.text,'Come home ')
  // A stray tap accepted the word. Taking it back must bring the word back too.
  enter(s,'of');s.route([{side:'left',button:9}])
  choose(s,'left',1,true)
  assert.equal(s.c.text,'Come home of, ')
  // Delete still reopens the last word after a stray was taken back.
  s.c.clear();s.c.text='x ';enter(s,'home');s.route([{side:'left',button:9}]);s.route([{side:'right',button:7}])
  choose(s,'right',-1,true);s.route([{side:'right',button:9}])
  assert.deepEqual([s.c.text,s.c.tokens.length],['x ',4])
})
test('only this hand’s own last step is taken back',()=>{
  const s=english('x ')
  s.route([{side:'right',button:5}]);s.route([{side:'left',button:7}])
  choose(s,'right',-1,true)
  assert.equal(s.c.tokens.length,2)
})
test('when the other hand changes the word, the turn starts again from nothing',()=>{
  const s=english('x ')
  enter(s,'hom');s.grip('right');s.settle('right',false)
  assert.equal(s.turn('right',17,1),true)
  s.route([{side:'left',button:7}])
  assert.equal(s.turn('right',17,1),false)
  assert.deepEqual([s.dial.right.slot,s.dial.right.options],[-1,['good','home','gone','Spell…']])
  const {gate}=play([[150,1],[200,1,17]])
  assert.equal(gate.hold.slot,0)
  gate.rezero()
  assert.deepEqual([gate.hold.slot,gate.hold.turn],[-1,0])
})
test('each option has its own sound, and lost hands enter nothing',()=>{
  const s=english('x '), heard=[]
  s.onSignal=(e,n)=>heard.push(e+(n??''))
  s.grip('left');s.settle('left',false);s.turn('left',17,0);s.turn('left',27,1);s.turn('left',2,-1)
  assert.deepEqual(heard,['turn1','turn2','turn0'])
  heard.length=0;s.turn('left',-15,4);s.turn('left',-23,5);s.turn('left',2,-1)
  assert.deepEqual(heard,['turn1','turn2','turn0'],'outward starts from the same low note')
  s.turn('left',17,0);s.release('left')
  assert.equal(s.c.text,'x ')
  assert.equal(s.dial.left,undefined)
})
test('the check forgets a stray that the text would have dropped',()=>{
  const s=english('');s.check=new Check()
  const c=s.check, modes={left:'typing',right:'typing'}
  let now=0
  const wait=ms=>{for(let t=0;t<ms;t+=10)c.tick(now+=10,modes)}
  wait(1300);wait(4600)
  assert.equal(c.phase,'run')
  s.route([{side:'left',button:9}])
  assert.equal(c.slip,'a tap')
  s.grip('left');s.settle('left',true)
  assert.equal(c.slip,'')
  s.letGo('left',0)
  assert.equal(c.done,true)
})
