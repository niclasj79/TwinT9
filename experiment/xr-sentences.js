import {Composer} from '../src/composer.ts'
import {Session} from '../src/session.ts'
import {Sprint} from '../src/sprint.ts'
import {finishTrial} from './pairs.js'
import {parseSentence} from './sentences.js'

// Both variants have the pinch keyboard's 2..9 groups. Look up the exact
// three Lab candidates, without completions, learned words or cross-run caches.
class TrialComposer extends Composer {
  get matches(){
    if(!this.tokens.length)return []
    const {word,label}=this.trial.token??{}
    if(this.spellIndex===-1){
      const literal=this.tokens.join('')
      return [literal===word?.replaceAll("'",'') ? label : literal]
    }
    const seq=this.tokens.map(t=>Number(t)-2).join('')
    return this.trial.model.predict(seq).map(w=>w===word?label:w)
  }
  learn(){} // A spelling must never train either arm.
  spell(){
    const t=this.trial
    if(t.phase!=='running'||!t.token||this.spelling)return false
    const seq=t.model.encode(t.token.word)
    if(this.tokens.map(n=>Number(n)-2).join('')!==seq){
      t.message('Check the groups first. Right tap undoes a swipe.')
      return false
    }
    if(t.rank){
      t.message('Choose the matching prediction with the right ring.')
      return false
    }
    if(!super.spell())return false
    t.run.actions++
    return true
  }
  takeBack(state){
    super.takeBack(state)
    this.trial.restoreCounts(state.revision)
  }
}

function attempt(){
  return {actions:0,left:0,right:0,undo:0,misses:0,words:[],confusion:[],sources:new Set(['webxr-hands'])}
}

// Use the regular countdown, HUD and strict gesture path. Only the paired
// trial receives results. No sprint bests, phrases or profiles are persisted.
class TrialSprint extends Sprint {
  get target(){return this.phase==='ready'||this.phase==='countdown'?'':this.task.word}
  get token(){return this.tokens[this.run.words.length]}
  get pendingMark(){
    return this.token?.mark && this.composer.text.length===this.token.end
  }
  get rank(){
    const word=this.token.word
    return this.model.predict(this.model.encode(word)).indexOf(word)+1
  }
  load(task,model,c){
    this.task=task
    this.model=model
    this.composer=c
    let offset=0
    this.tokens=parseSentence(task.word,this.language).map(token=>{
      const end=offset+token.label.length+token.mark.length
      offset=end+1
      return {...token,end}
    })
    this.run=attempt()
    this.previous=null
    this.control('strict',c)
    c.undo=undefined
  }
  invalidate(){
    if(!super.invalidate())return false
    this.restart()
    return true
  }
  restoreCounts(revision){
    if(this.previous?.revision!==revision)return
    this.run=this.previous.run
    this.previous=null
  }
  apply(c,action){
    this.tick()
    if(this.phase!=='running')return false
    const before=c.save(), token=this.token, r=this.run
    this.previous={revision:c.revision,run:{...r,words:r.words.slice(),confusion:r.confusion.slice()}}
    const ok=action()
    if(!ok){
      // A tap on an unknown draft can open the same letter picker as Spell.
      if(!c.spelling){r.actions++;r.misses++}
      return false
    }
    r.actions++
    const undo=c.text.length<before.text.length || (c.text===before.text && (
      c.tokens.length<before.tokens.length || before.tokens.some((v,i)=>!/^\d$/.test(v)&&/^\d$/.test(c.tokens[i]))))
    if(undo){
      r.undo++
      // An immediate undo reopens the most recent word or mark. Once
      // that snapshot expires, don't strand a partial committed word.
      if(c.text.length<before.text.length && before.undo?.revision!==before.revision){
        c.restore(before)
        return false
      }
      while(r.words.length && this.tokens[r.words.length-1].end>c.text.trimEnd().length)r.words.pop()
      return true
    }
    if(this.pendingMark && c.tokens.length>before.tokens.length){
      c.restore(before)
      r.misses++
      this.message('Enter the punctuation with your left hand.')
      return false
    }
    if(c.tokens.length>before.tokens.length){
      const n=Number(c.tokens.at(-1))-2
      if(n<4)r.left++
      else r.right++
      const bare=token.word.replaceAll("'",''), i=before.tokens.length
      if(i<bare.length){
        const expected=+this.model.encode(bare)[i]
        if(n!==expected)r.confusion.push({letter:bare[i],actual:n,expected})
      }
    }
    const reject=message=>{
      c.restore(before)
      r.misses++
      this.message(message)
      return false
    }
    if(c.text===before.text){
      if(before.spelling){
        const index=before.tokens.findIndex(t=>/^[2-9]$/.test(t))
        if(index>=0 && c.tokens[index]!==token.word.replaceAll("'",'')[index])
          return reject('Try that letter again on the highlighted wheel.')
      }
      return true
    }
    const upto=this.task.word.slice(0,token.end)
    const pending=token.mark && c.text===upto.slice(0,-1)+' '
    if(c.text!==upto+' '&&!pending)
      return reject('Check the word or punctuation. Right tap undoes a swipe.')
    // A word and its trailing mark can be committed in one wrist turn,
    // or in two steps. The mark belongs to the same timed token.
    if(pending)return true
    const end=Math.max(1,Math.round(this.elapsed))
    const rank=this.rank
    r.words.push({word:token.label,mark:token.mark,rank:rank||null,spelled:!rank,
      lettersSpelled:rank?0:token.word.replaceAll("'",'').length,ms:end-r.words.reduce((s,w)=>s+w.ms,0)})
    if(r.words.length===this.tokens.length){
      this.phase='result'
      this.elapsed=end
      this.complete(r,end)
    }
    return true
  }
}

// One immersive session covers the warm-ups and both attempts of every
// pair. Never preview text before timing starts, even after an interruption.
export function createTrial({tasks,models,lang,rows,interrupted,now}){
  const s=new Session(), c=new TrialComposer(), p=new TrialSprint('pinch',now,lang)
  s.c=c
  s.sprint=p
  s.practice=true
  s.layout='hands'
  c.trial=p
  let since=null, lost=null
  const load=()=>{
    const task=tasks[rows.length]
    p.load(task,models[task.name],c)
    s.message=''
    s.dial={}
    s.board='ABC'
    since=lost=null
    s.dirty()
  }
  p.message=text=>s.notify(text)
  p.restart=()=>{
    interrupted()
    load()
    s.notify('Interrupted. Restarting this sentence.')
  }
  p.complete=(run,elapsed)=>{
    rows.push(finishTrial(p.task,run,elapsed,rows.length+1))
    since=null
  }
  s.drill={
    system:false,done:false,total:tasks.length,
    get left(){return tasks.slice(rows.length)},
    get label(){
      const t=p.task, pair=t.pair?'Pair '+t.pair+' of '+(tasks.length/2-1):'Warm-up · unscored'
      return t.name+'  ·  '+pair+(p.phase==='countdown'?'  ·  '+p.count:'')
    },
    get hint(){
      if(p.phase==='result')return rows.length===tasks.length?'Session complete. Returning to results.':'Saved. Next keyboard: '+tasks[rows.length].name
      if(p.phase!=='running')return ''
      if(p.pendingMark)return 'Left pinch and turn for '+p.token.mark
      if(c.spelling)return ''
      if(c.tokens.length && c.spellIndex===-1)return 'Left tap to accept the spelling.'
      const seq=p.model.encode(p.token.word)
      const entered=c.tokens.map(n=>Number(n)-2).join('')
      if(!seq.startsWith(entered))return 'Check the groups. Right tap undoes a swipe.'
      if(seq===entered){
        if(!p.rank)return 'Right pinch, turn to Spell and release.'
        return ''
      }
      if(!p.task.pair){
        const n=+seq[entered.length], hand=n<4?'Left':'Right'
        return hand+' thumb · '+['swipe left','swipe forward','swipe right','swipe back'][n%4]+' for '+p.model.keys[n].toUpperCase()
      }
      if(entered && !c.matches.length)return 'Keep swiping · '+entered.length+' of '+seq.length+' groups'
      return ''
    },
    interrupt:()=>p.invalidate(),
    skipLabel:'Retry sentence',
    skip(){return p.invalidate()},
    tick(time,modes){
      const ready=modes.left==='typing'&&modes.right==='typing'
      if(p.phase==='result'){
        since??=time
        if(time-since<2300)return false
        if(rows.length===tasks.length){this.done=true;s.exit()}
        else load()
        return true
      }
      if(p.phase==='ready'){
        if(!ready||s.guide){since=null;return false}
        since??=time
        if(time-since>=1000){p.control('start',c);since=null;return true}
      }else{
        const missing=['lost','unsupported'].includes(modes.left)||['lost','unsupported'].includes(modes.right)
        if(missing)lost??=time
        else lost=null
        if(s.guide||lost!==null&&time-lost>=1200)return p.invalidate()
      }
      return false
    }
  }
  load()
  return s
}
