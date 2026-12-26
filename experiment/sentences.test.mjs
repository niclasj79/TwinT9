import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {model,finishTrial,summary} from './pairs.js'
import {parseSentence,sentenceBlocks,startSentence,sentenceInput,sentenceStep} from './sentences.js'

const read=n=>JSON.parse(readFileSync(new URL(n+'.json',import.meta.url)))
const tables={DATA:read('results'),ORDER:read('order'),WIDE:read('wide'),ADAPTED:read('adapted')}
const config={a:'Original',b:'Bridge',lang:'sv',first:'A',pairs:12,list:42}

function enter(task,lang,m) {
  const run=startSentence(task,lang,100)
  let time=100,done=false
  const press=k=>{
    assert.equal(done,false)
    done=sentenceInput(run,m,k,'keys',time+=50)
  }
  for(const {word,mark} of run.tokens){
    const digits=m.encode(word)
    assert.match(digits,/^[0-7]+$/)
    for(const n of digits)press(+n)
    const index=m.predict(digits).indexOf(word)
    if(index>=0)press(String(index+1))
    else{
      press('spell')
      for(const c of word.replaceAll("'",''))press(String(sentenceStep(run,m).options.indexOf(c)+1))
      press('space')
    }
    if(mark)press(mark)
  }
  assert.equal(done,true)
  const row=finishTrial(task,run,time-100,1)
  assert.equal(row.ms,row.words.reduce((t,w)=>t+w.ms,0))
  assert.equal(row.actions, row.ms/50)
  return row
}

for (const lang of ['en','sv'])test(lang+' • all prompts remain playable, balanced and unfiltered',()=>{
  const cfg={...config,lang}
  const tasks=sentenceBlocks(cfg)
  assert.deepEqual(tasks,sentenceBlocks(cfg))
  assert.equal(tasks.length,26)
  const reverse=sentenceBlocks({...cfg,first:'B'})
  for(let i=0;i<tasks.length;i+=2){
    assert.equal(tasks[i].word,tasks[i+1].word)
    assert.equal(tasks[i].name,reverse[i+1].name)
    assert.notEqual(tasks[i].name,tasks[i+1].name)
    if(i)assert.notEqual(tasks[i].name,tasks[i-2].name)
  }
  for(const name of Object.keys(tables.DATA.schemes)){
    const m=model(name,lang,tables)
    for(const task of tasks.filter((_,i)=>i%2===0))enter({...task,name},lang,m)
  }
  const models=[cfg.a,cfg.b].map(n=>model(n,lang,tables))
  const rows=tasks.slice(0,11).map((t,i)=>({...enter(t,lang,models.find(m=>m.name===t.name)),order:i}))
  const result=summary(rows,cfg.a,cfg.b)
  assert.equal(result.pairs,4)
  const [a,b]=result.per
  assert.ok(a.spelled>b.spelled && b.spelled>0)
  assert.equal(b.tokens,a.tokens)
  assert.equal(a.tokens,rows.filter(r=>r.pair>0&&r.pair<=4&&r.name===a.name).reduce((n,r)=>n+r.tokens,0))
  assert.equal(a.fallbackRate,a.spelled/a.tokens)
})

test('custom names and compounds have independent ranks, no learned words or rank filter',()=>{
  const custom='Ålvea har en födelsedagspresent.\n\n  Ålvea   ringde!'
  const tasks=sentenceBlocks(config,custom)
  assert.equal(tasks.length,6)
  assert.equal(tasks[5].word,'Ålvea ringde!')
  for(const t of tasks.slice(2)){
    const row=enter(t,'sv',model(t.name,'sv',tables))
    assert.equal(row.words[0].rank,null)
    if(t.pair===1)assert.equal(row.words.at(-1).spelled,t.name==='Original')
  }
  assert.throws(()=>sentenceBlocks(config,'Hej!\n'.repeat(13)))
  assert.throws(()=>parseSentence('Ålvea','en'))
  assert.throws(()=>parseSentence('Hi 123!','en'))
  assert.throws(()=>parseSentence('a'.repeat(201),'en'))
  enter({name:'Bridge',word:'I’m here, Zavyne!'},'en',model('Bridge','en',tables))
})

test('misses, undo, spelling, acceptance and punctuation stay on the clock',()=>{
  const m=model('Bridge','sv',tables)
  const run=startSentence({word:'Ålvi?'},'sv',0)
  let t=0
  const press=k=>sentenceInput(run,m,k,'keys',++t)
  press(1);press('undo')
  for(const n of m.encode('ålvi'))press(+n)
  press('spell');press('1')
  assert.equal(run.letters,'')
  press('4');press('undo')
  assert.equal(run.letters,'')
  for(const k of ['4','3','3','3'])press(k)
  assert.equal(press('space'),false)
  assert.equal(press('!'),false)
  assert.equal(press('?'),true)
  assert.equal(run.words[0].ms,t)
  assert.equal(run.misses,2)
  assert.equal(run.undo,2)
  assert.equal(run.confusion.length,1)
})
