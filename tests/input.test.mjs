import assert from 'node:assert/strict'
import test from 'node:test'
import { Session, trays } from '../src/session.ts'
import { HandGate, SWIPE_GRACE_MS } from '../src/hand.ts'
import { bindings, Composer, signs } from '../src/composer.ts'
import { Sprint } from '../src/sprint.ts'

const curl={facing:.1,index:1.41,middle:1,thumb:.43,ray:true}
const open={facing:.8,index:1.83,middle:1.92,thumb:1.3,ray:true}

test('held taps count once, and a pinch that began while pointing needs a release first',()=>{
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
  read(open);read(open)
  assert.equal(read(open,1),0)
  assert.equal(read(open,1),null)
  for(let i=0;i<5;i++)assert.equal(read(curl),null)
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

test('the swipe window never outlives typing, an overlap, a menu or lost tracking',()=>{
  function run(steps){
    const gate=new HandGate(), source={}
    for(let t=0;t<=110;t+=11)gate.sample({source,pose:curl,pressed:0,supported:true},t)
    let at=110, result
    for(const [ms,pose,pressed] of steps)result=gate.sample({source,pose,pressed,supported:true},at+=ms)
    return [result,gate.drop]
  }
  const swipe=1<<5, tap=1<<9
  assert.deepEqual(run([[11,open,0],[SWIPE_GRACE_MS,open,swipe]]),[null,'pointing'])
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

/** Enter a word by its groups, as swipes do. */
const enter=(c,word)=>{
  for(const l of word.toUpperCase())c.add(Object.keys(bindings.alphabets[c.language]).find(k=>bindings.alphabets[c.language][k].includes(l)))
}
/** On the page, Enter steps through the words. */
const step=s=>s.desktop('right0')
const tap=(s,side)=>s.route([{side,button:9}])
function english(text=''){
  const s=new Session()
  s.c.setLanguage('en')
  s.c.text=text
  return s
}

test('real word frequency ranks the choices',()=>{
  for(const [word,rival] of [['of','me'],['he','if'],['on','no']]){
    const {c}=english('x ')
    enter(c,word)
    assert.ok(c.matches.includes(word)&&c.matches.includes(rival),word+' '+c.matches)
  }
  const {c}=english('x ')
  enter(c,'of');assert.equal(c.draft,'of')
  c.clear();c.text='x ';enter(c,'he');assert.equal(c.draft,'he')
  // The standard TUV and WXYZ groups keep these common pairs apart.
  for(const [word,rival] of [['when','then'],['what','that']]){
    c.clear();c.text='x ';enter(c,word)
    assert.ok(c.draft===word&&!c.matches.includes(rival))
  }
})

test('on the page, Enter steps through the choices and Accept commits the word on show',()=>{
  const s=english('Come ')
  enter(s.c,'home')
  assert.deepEqual(s.c.matches,['good','home','gone'])
  for(const word of ['home','gone','good','home']){
    step(s)
    assert.equal(s.c.display,'Come '+word)
    assert.equal(s.c.text,'Come ')
  }
  tap(s,'left')
  assert.equal(s.c.text,'Come home ')
  // Another swipe starts from the groups again, not from the earlier choice.
  enter(s.c,'hom');step(s);enter(s.c,'e')
  assert.equal(s.c.draft,'good')
})

test('a longer word can be on show, and Accept never commits a word the draft does not show',()=>{
  const s=english('See you '), refused=[]
  s.onRefuse=side=>refused.push(side)
  enter(s.c,'tomorr')
  assert.equal(s.c.draft,'tomorr')
  tap(s,'left')
  assert.equal(s.c.text,'See you ')
  s.c.spelling=false
  step(s)
  assert.equal(s.c.draft,'tomorrow')
  tap(s,'left')
  assert.equal(s.c.text,'See you tomorrow ')
  enter(s.c,'home');s.c.spelling=true
  tap(s,'left')
  assert.equal(s.c.text,'See you tomorrow ','an unfinished spelling')
  s.c.clear()
  step(s)
  assert.match(s.message,/Type a word first/)
  assert.deepEqual(refused,['left','left'])
})

test('Delete right after Accept reopens the word with its choice',()=>{
  const s=english('Come ')
  enter(s.c,'home');step(s);tap(s,'left')
  tap(s,'right')
  assert.deepEqual([s.c.text,s.c.draft,s.c.tokens.length],['Come ','home',4])
  step(s);tap(s,'left')
  assert.equal(s.c.text,'Come gone ')
  tap(s,'right');tap(s,'right')
  assert.equal(s.c.tokens.length,3,'the second Delete removes one group')
  // After any other edit, Delete works one character at a time.
  s.c.clear();s.c.text='Come home ';tap(s,'right')
  assert.equal(s.c.text,'Come home')
})

test('on the page, a click opens a ring, the next one chooses, and any other click closes it',()=>{
  const s=english('Come ')
  enter(s.c,'home')
  s.desktop('pinch:right')
  assert.deepEqual(s.dial.right.options,['good','home','gone','Spell…'])
  s.desktop('pick:right:1')
  assert.equal(s.c.text,'Come home ')
  assert.equal(s.dial.right,undefined)
  s.desktop('pinch:left');s.desktop('pick:left:2')
  assert.equal(s.c.text,'Come home? ','an accepted word gives up its automatic space')
  s.desktop('pinch:left');s.desktop('left6')
  assert.deepEqual([s.dial.left,s.c.tokens.length],[undefined,1],'a swipe closes the ring')
  s.desktop('pinch:right');s.desktop('pinch:left')
  assert.deepEqual(Object.keys(s.dial),['left'],'one ring at a time')
  s.desktop('pinch:left')
  assert.deepEqual([s.dial.left,s.c.text],[undefined,'Come home? '],'a second click closes it')
})
test('on the page, signs come straight from the keys, and Delete takes a sign back with its word',()=>{
  const s=english()
  for(const id of ['left6',"sign:'",'right5','left9'])s.desktop(id)
  assert.equal(s.c.text,"I'm ")
  enter(s.c,'home');s.desktop('sign:.')
  assert.equal(s.c.text,"I'm good. ")
  tap(s,'right')
  assert.deepEqual([s.c.text,s.c.draft],["I'm ",'good'])
  const empty=english();empty.desktop('sign:.')
  assert.equal(empty.c.display,'')
})
test('contractions need no apostrophe, and common words keep their place',()=>{
  const first=(word,text='x ')=>{const {c}=english(text);enter(c,word);return c.matches}
  for(const [letters,word] of [['dont',"don't"],['thats',"that's"],['cant',"can't"],['youre',"you're"],['didnt',"didn't"],['ill',"I'll"],['hell',"he'll"]])
    assert.equal(first(letters)[0],word)
  for(const [letters,word] of [['im',"I'm"],['its',"it's"],['were',"we're"],['well',"we'll"],['id',"I'd"]])
    assert.ok(first(letters).includes(word),word+' '+first(letters))
  for(const word of ['in','its','were','well','he','side'])assert.equal(first(word)[0],word)
  assert.equal(first('dont','')[0],"Don't")
  const {c}=english('x ')
  enter(c,'don');assert.equal(c.draft,'don','the draft shows as many letters as were swiped')
  enter(c,'t');assert.equal(c.draft,"don't")
  assert.equal(c.commit(true),true);assert.equal(c.text,"x don't ")
})
test('after an apostrophe come the short endings, in small letters',()=>{
  const {c}=english('x')
  for(const [text,letters,want] of [["I'",'m','m'],["it'",'s','s'],["don'",'t','t'],["we'",'re','re'],["I'",'ve','ve'],["we'",'ll','ll'],["he'",'d','d']]){
    c.clear();c.text=text;enter(c,letters);assert.equal(c.draft,want,text)
  }
})

test('Swedish letters sit in the ABC and MNO groups',()=>{
  const c=new Composer()
  c.text='x '
  for(const word of ['smör','blåbär','räksmörgås','på','är','för']){
    enter(c,word)
    for(let i=0;i<3&&c.draft!==word;i++)c.nextWord()
    assert.equal(c.draft,word)
    c.tokens=[];c.pick=null;c.revision++
  }
  enter(c,'åö');c.spelling=true
  assert.deepEqual(c.spellingOptions,['A','B','C','Å','Ä'])
  c.resolve('Å')
  assert.deepEqual(c.spellingOptions,['M','N','O','Ö'])
})

test('Spell enters a name, and grapheme deletion stays whole',()=>{
  const {c}=english('Hi ')
  enter(c,'kvixa')
  assert.equal(c.commit(true),false)
  for(const l of 'KVIXA')c.resolve(l)
  assert.equal(c.commit(true),true)
  assert.equal(c.text,'Hi Kvixa ')
  c.clear()
  c.text='a\u030a'
  c.erase()
  assert.equal(c.text,'')
})

test('language and practice controls keep the text in free writing',()=>{
  const s=english('Hello ')
  s.sprint=new Sprint('pinch',()=>0,'en')
  s.desktop('practice');s.desktop('practice')
  assert.equal(s.c.text,'Hello ')
  s.desktop('language')
  assert.deepEqual([s.c.text,s.c.language,s.sprint.language],['Hello ','sv','sv'])
})

test('both hands can enter a group in the same frame and invalidate a stale suggestion',()=>{
  const s=new Session()
  s.route([{side:'right',button:5},{side:'left',button:7}])
  assert.equal(s.c.tokens.join(''),'36')
  s.c.clear()
  s.desktop('left6');s.desktop('left7')
  const revision=s.c.revision
  s.setHand('right','pointing')
  s.route([{side:'right',button:0,target:'word:Hej',revision},{side:'left',button:8}])
  assert.equal(s.c.draft,'Hej')
  assert.equal(s.c.text,'')
  s.setHand('left','pointing')
  s.route(['left','right'].map(side=>({side,button:0,target:'word:Hej',revision:s.c.revision})))
  assert.equal(s.c.text,'Hej ')
})

test('a tray keeps the opposite hand live, digits persist and punctuation closes',()=>{
  const s=new Session()
  const select=target=>s.route([{side:'right',button:0,target,revision:s.c.revision}])
  s.setHand('right','pointing')
  select('mode:123')
  s.route([{side:'left',button:5}])
  assert.deepEqual(s.c.tokens,['2'])
  s.c.erase()
  select('char:1');select('char:2')
  assert.equal(s.board,'123')
  select('mode:?!#');select('char:!')
  assert.equal(s.board,'ABC')
  assert.equal(s.c.text,'12! ')
  s.setHand('right','typing')
  select('char:1')
  assert.equal(s.c.text,'12! ')
})
test('every symbol of the ring is also on the tray',()=>{
  for(const sign of signs)assert.ok(trays['?!#'].includes(sign),sign)
})
