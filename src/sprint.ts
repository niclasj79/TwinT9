import { marks } from './composer.ts'
import type { Composer, Language } from './composer.ts'

export const levels={
  sv:['Vi ses snart.','Jag vill ha kaffe.','Hej, hur mår du?','Kan du köpa smör?','Elsa älskar blåbär.','Tack så mycket!',
    'Hej Maja, jag är på väg hem nu. Kan du skicka den nya tiden för mötet i morgon?'],
  en:['I like coffee.','Can you help me?','Hello, my friend!','See you in the morning.','Come home now.','The quick brown fox jumps over the lazy dog.',
    'Hi Maja, I am on my way home now. Can you send me the new time for the meeting tomorrow?']
}
export type SprintLayout='pinch'|'native-browser'|'native-vr'
export type SprintMode='forgiving'|'strict'
export type Run={native:boolean,lang:Language,level:number,mode:SprintMode,wpm:number}
type Phase='ready'|'countdown'|'running'|'result'
const clean=(s:string)=>s.normalize('NFC').toLowerCase()
export class Sprint{
  language:Language='sv'
  mode:SprintMode='forgiving'
  level=0
  phase:Phase='ready'
  elapsed=0
  count=3
  best:number|null=null
  record=false
  private startAt=0
  private visibleTick=-1
  layout:SprintLayout
  /** Reports a finished run to whoever compares the methods. */
  onResult:(run:Run)=>void=()=>{}
  private now:()=>number
  constructor(layout:SprintLayout='pinch',now=()=>performance.now(),language:Language='sv'){this.layout=layout;this.now=now;this.language=language;this.refreshBest()}
  get native(){return this.layout==='native-browser'||this.layout==='native-vr'}
  setLanguage(language:Language){this.language=language;this.level=0;this.refreshBest()}
  setLevel(level:number){this.level=level;this.refreshBest()}
  setLayout(layout:SprintLayout){this.layout=layout;this.refreshBest()}
  get target(){return levels[this.language][this.level]}
  get label(){return (this.language==='sv'?'SV':'EN')+' · '+(this.level+1)+'/'+levels[this.language].length+' · '+(this.mode==='strict'?'Strict':'Forgiving')}
  get time(){return (this.elapsed/1000).toFixed(2)+' s'}
  /** Five characters count as one word, the usual typing measure. */
  get wpm(){return this.elapsed?this.target.length/5/(this.elapsed/60000):0}
  get key(){return ['twint9-sprint-v1',this.language,this.level,this.mode,this.layout,this.native?'system':'frequency'].join(':')}
  private refreshBest(){
    try{const b=Number(globalThis.localStorage?.getItem(this.key));this.best=b>0 && Number.isFinite(b)?b:null}
    catch{this.best=null}
  }
  control(id:string,c:Composer){
    if(id==='start'||id==='retry'){
      c.clear();c.setLanguage(this.language)
      this.phase='countdown';this.startAt=this.now()+3000;this.count=3;this.elapsed=0;this.visibleTick=-1;this.record=false
    }else{
      if(id==='sv'||id==='en')this.setLanguage(id)
      if(id==='next')this.level=(this.level+1)%levels[this.language].length
      if(id==='prev')this.level=(this.level+levels[this.language].length-1)%levels[this.language].length
      if(id==='forgiving'||id==='strict')this.mode=id
      this.phase='ready';this.elapsed=0;this.record=false;this.refreshBest()
      c.clear();c.setLanguage(this.language)
    }
  }
  tick(){
    if(this.phase==='countdown'){
      const left=Math.ceil((this.startAt-this.now())/1000)
      if(left<=0){this.phase='running';return true}
      if(left!==this.count){this.count=left;return true}
    }
    if(this.phase==='running'){
      this.elapsed=Math.max(0,this.now()-this.startAt)
      const n=Math.floor(this.elapsed/100)
      if(n!==this.visibleTick){this.visibleTick=n;return true}
    }
    return false
  }
  invalidate(){
    if(this.phase!=='countdown' && this.phase!=='running')return false
    this.phase='ready';this.elapsed=0;return true
  }
  acceptable(c:Composer){
    const target=clean(this.target), raw=clean(c.text)
    if(raw.trimEnd()===target)return c.tokens.length===0
    // Reaching ? or ! passes through the earlier marks. Allow them while pinching.
    const at=raw.trimEnd().length-1
    if(c.cycling && target.startsWith(raw.slice(0,at)) && marks.includes(target[at]))return true
    if(!target.startsWith(raw))return false
    if(!c.tokens.length)return true
    const next=target.slice(raw.length).match(/^\p{L}+/u)?.[0]
    return !!next && c.groups.length<=next.length && c.groups.every((g,i)=>clean(g).includes(next[i]))
  }
  progress(c:Composer){
    const raw=clean(c.text), target=clean(this.target)
    let i=0
    while(i<raw.length && i<target.length && raw[i]===target[i])i++
    if(i===raw.length)for(const g of c.groups){
      if(!target[i]||!clean(g).includes(target[i]))break
      i++
    }
    return i
  }
  nativeText(c:Composer,value:string){
    if(!this.native)return false
    this.tick()
    if(this.phase!=='running')return false
    if(this.mode==='forgiving' && value.length<c.text.length)return false
    return this.apply(c,()=>{c.text=value;c.autoSpace=false;c.revision++;return true})
  }
  apply(c:Composer,action:()=>boolean){
    this.tick()
    if(this.phase==='countdown'||this.phase==='result')return false
    if(this.phase!=='running')return action()
    const before=c.save()
    const ok=action()
    if(this.mode==='forgiving' && !this.acceptable(c)){c.restore(before);return false}
    if(ok && c.tokens.length===0 && clean(c.text).trimEnd()===clean(this.target)){
      this.elapsed=Math.max(1,this.now()-this.startAt);this.phase='result'
      if(this.best===null || this.elapsed<this.best){
        this.best=this.elapsed;this.record=true
        try{globalThis.localStorage?.setItem(this.key,String(this.best))}catch{}
      }
      this.onResult({native:this.native,lang:this.language,level:this.level,mode:this.mode,wpm:this.wpm})
    }
    return ok
  }
}
