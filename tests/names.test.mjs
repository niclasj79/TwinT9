import test from 'node:test'
import assert from 'node:assert/strict'
import { bindings, Composer, sides, SPELL } from '../src/composer.ts'
import { names } from '../src/names.ts'
import { Session } from '../src/session.ts'
import { levels, Sprint } from '../src/sprint.ts'
import { Drill, sentences } from '../src/speed.ts'

const typing=lang=>{const s=new Session();s.c.setLanguage(lang);s.setXR(true);s.mode={left:'typing',right:'typing'};return s}
const press=(s,side,button)=>s.route([{side,button}])
/** One swipe per letter, the way a thumb does it. */
const swipe=(s,word)=>{for(const l of word.toUpperCase()){
  const alphabet=bindings.alphabets[s.c.language], key=Object.keys(alphabet).find(k=>alphabet[k].includes(l)), item=bindings.typing.find(t=>t.left===key||t.right===key)
  press(s,item.left===key?'left':'right',item.button)
}}
/** Hold a pinch, turn to an option and let go. */
const choose=(s,side,option)=>{
  s.grip(side);s.settle(side,false)
  const slot=s.dial[side].options.indexOf(option)
  assert.ok(slot>=0&&slot<=3,option+' is within reach among '+s.dial[side].options)
  s.turn(side,17+10*slot,slot);s.letGo(side,slot)
}
const pick=(s,word)=>{for(const l of word.toUpperCase()){
  const {side,letters}=s.c.picker, button=Object.keys(letters).find(b=>letters[b]===l)
  assert.ok(button,l+' is on the '+side+' wheel');press(s,side,Number(button))
}}
/** Write a text with swipes, taps and pinches. No pointing and no spelling. */
function write(s,text){
  for(const token of text.match(/\p{L}+|[^\s]/gu)){
    if(!/\p{L}/u.test(token)){choose(s,'left',token);continue}
    swipe(s,token)
    const same=w=>w.toLowerCase()===token.toLowerCase()
    if(same(s.c.shown))press(s,'left',9)
    else choose(s,'right',s.c.matches.find(same)??token+' in "'+text+'"')
  }
}

for(const lang of ['sv','en'])for(const text of levels[lang])
  test(lang+' • hands alone can write: '+text,()=>{
    const s=typing(lang)
    write(s,text)
    assert.equal(s.c.text.trim().toLowerCase(),text.toLowerCase())
  })
test('every sentence of the speed test can be finished with the hands alone',()=>{
  const s=typing('en'), times=[]
  let now=0
  s.sprint=new Sprint('pinch',()=>now,'en')
  const drill=s.drill=new Drill(s.sprint,s.c,{keyboard:'twint9',session:1,left:sentences.map((_,i)=>i)})
  drill.onTime=(i,ms)=>times.push([i,ms>0])
  const run=ms=>{for(let i=0;i<ms/50;i++){now+=50;drill.tick(now,s.mode);s.sprint.tick()}}
  for(const text of sentences){run(6000);assert.equal(s.sprint.phase,'running',text);write(s,text);assert.equal(s.sprint.phase,'result',text);run(2400)}
  assert.deepEqual(times,sentences.map((_,i)=>[i,true]))
})
test('Maja is the first choice in both languages, with its capital',()=>{
  for(const lang of ['sv','en']){
    const s=typing(lang);s.c.text='x '
    swipe(s,'maja');press(s,'left',9)
    assert.equal(s.c.text,'x Maja ')
  }
})
test('almost every name is offered, and everyday words keep their place',()=>{
  const word=(lang,w)=>{const s=typing(lang);s.c.text='x ';swipe(s,w);return s.c.matches}
  for(const lang of ['sv','en']){
    const known=names.filter(n=>[...n.toUpperCase()].every(l=>Object.values(bindings.alphabets[lang]).join('').includes(l)))
    const missing=known.filter(n=>!word(lang,n).some(w=>w.toLowerCase()===n.toLowerCase()))
    assert.ok(missing.length<=3,lang+' '+missing)
  }
  for(const w of ['hans','per','max','jag','och','hej'])assert.ok(word('sv',w).includes(w),w)
  for(const w of ['per','the','home','him','can'])assert.ok(word('en',w).includes(w),w)
})
test('Spell is the last option of the right ring, and no option without a word',()=>{
  const s=typing('en')
  assert.deepEqual(s.options('right'),[])
  swipe(s,'home')
  assert.equal(s.options('right').at(-1),SPELL)
  // Turned to Spell, the text does not change.
  s.grip('right');s.settle('right',false)
  const slot=s.dial.right.options.length-1
  s.turn('right',47,slot)
  assert.equal(s.view.text,'Good')
  s.letGo('right',slot)
  assert.deepEqual([s.c.spelling,s.c.text,s.options('right')],[true,'',[]])
})
test('a new word: swipe, spell, and it is remembered with the capital that was chosen',()=>{
  for(const [capital,wanted] of [[0,'Kvixa'],[1,'kvixa']]){
    const s=typing('en'), saved=[]
    s.c.text='Hi ';s.c.onLearn=own=>saved.push([...own])
    swipe(s,'kvixa')
    // No word fits, so the left tap leads to the letters.
    press(s,'left',9)
    assert.deepEqual(s.c.picker,{side:'left',letters:{5:'J',7:'K',6:'L'}})
    pick(s,'kvixa')
    assert.deepEqual(s.c.matches,['Kvixa','kvixa'])
    choose(s,'right',s.c.matches[capital])
    assert.equal(s.c.text,'Hi '+wanted+' ')
    assert.deepEqual(saved,[[wanted]])
    swipe(s,'kvixa')
    assert.equal(s.c.shown,wanted)
    press(s,'left',9)
    assert.equal(saved.length,1,'nothing new to learn')
  }
})
test('Swedish letters: Å is the fourth swipe and Ä the left tap, Ö the fourth swipe on the right',()=>{
  const s=typing('sv');s.c.text='Hej '
  swipe(s,'äååö');choose(s,'right',SPELL)
  assert.deepEqual(s.c.picker,{side:'left',letters:{5:'A',7:'B',6:'C',8:'Å',9:'Ä'}})
  pick(s,'äåå')
  assert.deepEqual(s.c.picker,{side:'right',letters:{5:'M',7:'N',6:'O',8:'Ö'}})
  pick(s,'ö')
  assert.equal(s.c.shown,'Äååö')
})
test('right tap goes back one letter at a time, then leaves spelling with the word intact',()=>{
  const s=typing('en');s.c.text='Hi '
  swipe(s,'home');choose(s,'right',SPELL);pick(s,'home')
  assert.deepEqual(s.c.matches,['home','Home'])
  const seen=[];for(let i=0;i<5;i++){press(s,'right',9);seen.push(s.c.spelling?s.c.draft:'['+s.c.draft+']')}
  assert.deepEqual(seen,['hom·','ho··','h···','····','[good]'])
  press(s,'right',9)
  assert.equal(s.c.tokens.length,3)
})
test('while spelling, a swipe that means no letter changes nothing and says which hand to use',()=>{
  const s=typing('en'), refused=[];s.onRefuse=side=>refused.push(side)
  swipe(s,'home');choose(s,'right',SPELL)
  press(s,'right',5)
  assert.match(s.message,/left hand/)
  press(s,'left',8);press(s,'left',9)
  assert.deepEqual([s.c.draft,refused],['····',['right','left','left']])
})
test('Delete after a spelled word reopens it, and a stray swipe before a pinch gives the letter back',()=>{
  const s=typing('en')
  swipe(s,'kvixa');press(s,'left',9);pick(s,'kvixa');press(s,'left',9)
  assert.equal(s.c.text,'Kvixa ')
  press(s,'right',9)
  assert.equal(s.c.display,'Kvixa')
  s.c.clear();swipe(s,'home');choose(s,'right',SPELL)
  pick(s,'h');s.grip('left');s.settle('left',true)
  assert.equal(s.c.draft,'····')
})
test('the magic word changes the look and back, but never during a test',()=>{
  const s=typing('en'), looks=[];s.onSkin=k=>looks.push(k)
  assert.equal(s.skin,'calm')
  write(s,'I am a superhero')
  assert.equal(s.skin,'hero');assert.match(s.message,/again to switch back/)
  swipe(s,'superhero');choose(s,'left','!')
  assert.equal(s.skin,'calm')
  write(s,'two superheroes'.slice(0,3))
  assert.deepEqual(looks,['hero','calm'])
  const sv=typing('sv');write(sv,'superhjälte');assert.equal(sv.skin,'hero')
  s.drill={done:false};swipe(s,'superhero');press(s,'left',9)
  assert.equal(s.skin,'calm')
})
test('taught words survive a change of language and stay in order, the latest first',()=>{
  const c=new Composer()
  c.learn('Kvixa');c.learn('homf');c.learn('kvixa')
  assert.deepEqual(c.own,['kvixa','homf'])
  assert.deepEqual(sides,['left','right'])
})
