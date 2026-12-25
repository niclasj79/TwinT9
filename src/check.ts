import { marks, sides } from './composer.ts'
import type { Side } from './composer.ts'
import type { HandMode } from './hand.ts'

/** A guided check of switching between the two ways to use a hand: the thumb on the side of
 * the finger, and a held pinch that turns. It asks for one thing at a time, on the real
 * keyboard, and ends with a verdict, so the wearer has nothing to remember. */
export type Thumb='tap'|'left'|'forward'|'right'|'backward'
export type Prompt={side:Side,practice?:boolean}&({thumb:Thumb,slot?:undefined}|{slot:number,thumb?:undefined})
export type Verdict='pass'|'repeat'|'not yet'
type Score=[clean:number,asked:number]
/** Times are milliseconds from the fingertips meeting or parting. `earlier` keeps old verdicts. */
export type CheckResult={date:string,verdict:Verdict,lost:number,
  hands:Record<Side,{thumb:Score,choice:Score}>,wrong:string[],resting:number,
  strays:{before:number[],after:number[],short:number},earlier?:Verdict[]}

const byButton:Record<number,Thumb>={5:'left',6:'right',7:'forward',8:'backward',9:'tap'}
const words=['good','home','gone']
const plan:Record<Side,{thumbs:Thumb[],slots:number[]}>={
  left:{thumbs:['right','tap','forward','left','tap','backward'],slots:[1,0,2,3,0,2]},
  right:{thumbs:['left','tap','forward','right','tap','backward'],slots:[1,0,2,1,2,0]}
}
/** Every prompt after the practice needs a switch, as in real typing. */
export const prompts:Prompt[]=sides.flatMap(side=>[
  {side,slot:0,practice:true},{side,slot:1,practice:true},
  ...plan[side].thumbs.flatMap((thumb,i):Prompt[]=>[{side,thumb},{side,slot:plan[side].slots[i]}])
])
const counted=prompts.filter(p=>!p.practice).length
/** One in twelve may go wrong. More than that is felt in every sentence. */
const MAX_WRONG=Math.floor(counted/12), MAX_LOST=3
const SETTLE=1200, LEAD=4500, PAUSE=700
/** After a right answer. A stray now still counts against it. */
const NEXT=750
/** Nothing right for this long counts as a miss, and the check goes on. */
const WAIT=9000

const names:Record<Thumb,string>={tap:'a tap',left:'a swipe left',right:'a swipe right',forward:'a swipe forward',backward:'a swipe back'}
const other='another choice', nothing='nothing chosen', missed='no answer'

export class Check {
  phase:'ready'|'lead'|'run'|'result'='ready'
  index=0
  /** Why the check waits, or empty. */
  paused:''|'lost'|'pose'|'menu'=''
  lost=0
  /** The prompt was answered. The next one comes in a moment. */
  done=false
  /** What came instead of the answer, if anything. */
  slip=''
  result?:CheckResult
  onDone:(result:CheckResult)=>void=()=>{}
  onSignal:(event:'key'|'erase'|'finish')=>void=()=>{}
  private clean:boolean[]=[]
  private wrong:string[]=[]
  private resting=0
  private strays:CheckResult['strays']={before:[],after:[],short:0}
  private before?:()=>void
  private last=NaN
  /** Time in the current phase or prompt. It stands still while the check is paused. */
  private clock=0
  private away=0
  private changed=false

  get prompt(){return prompts[this.index]}
  get count(){return Math.ceil((LEAD-this.clock)/1000)}
  /** Position in the looping demonstration, in steps that are cheap to redraw. */
  get beat(){return this.phase==='lead'?Math.floor(this.clock/110)%20:-1}
  /** This prompt's place among the counted ones of its hand, or 0 for practice. */
  get number(){
    const {side,practice}=this.prompt
    return practice?0:prompts.slice(0,this.index+1).filter(p=>p.side===side&&!p.practice).length
  }
  options(side:Side):readonly string[]{return this.phase==='result'||this.phase==='ready'?[]:side==='left'?marks:words}

  private enter(phase:Check['phase']){
    this.phase=phase
    this.clock=0
    this.done=false
    this.slip=''
    this.changed=true
  }
  /** VR started again. Keep the answers and repeat the prompt in progress. */
  resume(){
    if(this.phase==='result')return
    this.paused=''
    this.last=NaN
    this.enter('ready')
  }
  tick(now:number,modes:Record<Side,HandMode>):boolean{
    // The loop stops while the headset menu is open. Don't count that time.
    const dt=Number.isNaN(this.last)?0:Math.max(0,Math.min(100,now-this.last)), before=[this.count,this.beat].join()
    this.last=now
    this.changed=false
    if(this.phase==='ready'){
      this.clock=modes.left==='typing'&&modes.right==='typing'?this.clock+dt:0
      if(this.clock>=SETTLE)this.enter('lead')
    }else if(this.phase==='result')this.clock+=dt
    else{
      this.watch(modes[this.prompt.side],dt)
      if(!this.paused)this.advance(dt)
    }
    return this.changed || (this.phase==='lead'&&before!==[this.count,this.beat].join())
  }
  /** A gesture bends the hand briefly. Only a longer absence pauses the check. */
  private watch(mode:HandMode,dt:number){
    if(mode==='typing'||mode==='choosing'){
      this.away=0
      if(this.paused){this.paused='';this.changed=true}
      return
    }
    this.away+=dt
    const why=mode==='lost'||mode==='unsupported'?'lost':'pose'
    if(this.away<PAUSE || this.paused===why || this.paused==='menu')return
    if(why==='lost')this.lost++
    this.paused=why
    this.changed=true
  }
  private advance(dt:number){
    this.clock+=dt
    if(this.phase==='lead'){
      if(this.clock>=LEAD)this.enter('run')
      return
    }
    if(this.done){if(this.clock>=NEXT)this.next();return}
    if(this.clock<WAIT)return
    this.fault(missed)
    this.next()
  }
  private next(){
    this.clean[this.index]??=true
    const {side}=this.prompt
    if(this.index+1===prompts.length){this.finish();return}
    this.index++
    this.enter(this.prompt.side===side?'run':'lead')
  }
  private finish(){
    const score=(side:Side,choice:boolean):Score=>{
      const own=prompts.flatMap((p,i)=>p.side===side&&!p.practice&&(p.slot!==undefined)===choice?[this.clean[i]]:[])
      return [own.filter(Boolean).length,own.length]
    }
    const hand=(side:Side)=>({thumb:score(side,false),choice:score(side,true)})
    const hands={left:hand('left'),right:hand('right')}
    const bad=sides.flatMap(h=>[hands[h].thumb,hands[h].choice]).reduce((n,[clean,asked])=>n+asked-clean,0)+this.resting
    const verdict=this.lost>MAX_LOST?'repeat':bad>MAX_WRONG?'not yet':'pass'
    this.result={date:new Date().toISOString(),verdict,lost:this.lost,hands,wrong:this.wrong,resting:this.resting,strays:this.strays}
    this.enter('result')
    this.onSignal('finish')
    this.onDone(this.result)
  }
  private fault(what:string){
    this.clean[this.index]=false
    this.slip=what
    this.changed=true
    if(this.prompt.practice)return
    const {thumb,slot}=this.prompt
    this.wrong.push(what+(thumb?' for '+names[thumb]:' for choice '+(slot!+1))+(this.done?', just after it':''))
  }
  private answer(right:boolean,what:string){
    if(this.phase!=='run' || this.paused)return
    if(right && !this.done){
      this.done=true
      this.slip=''
      this.clock=0
      this.changed=true
      this.onSignal('key')
      return
    }
    // The same signal again right after the answer is still something nobody asked for.
    this.fault(what)
    this.onSignal('erase')
  }
  /** A swipe or tap that would have typed something. True when it asks to leave a passed check. */
  press(side:Side,button:number):boolean{
    if(this.phase==='result')return button===9 && this.result?.verdict==='pass' && this.clock>1500
    const thumb=byButton[button], {index,done,slip,resting,clock}=this, clean=this.clean[index], wrong=[...this.wrong]
    if(!thumb)return false
    this.before=()=>{
      if(this.index!==index || this.phase!=='run')return
      Object.assign(this,{done,slip,resting,clock,wrong,changed:true})
      this.clean[index]=clean
    }
    if(side!==this.prompt.side){if(this.phase==='run'&&!this.paused)this.resting++;return false}
    this.answer(thumb===this.prompt.thumb,names[thumb])
    return false
  }
  /** The last swipe or tap was a stray on the way into a pinch. The text drops it, so drop it here. */
  takeBack(){this.before?.();this.before=undefined}
  /** A held pinch ended on an option, or on nothing. */
  choose(side:Side,slot:number){
    if(this.phase==='result' || this.phase==='ready')return
    if(side!==this.prompt.side){if(slot>=0&&this.phase==='run'&&!this.paused)this.resting++;return}
    // Letting go of nothing enters nothing. It costs a second try, not a correction.
    if(slot<0){
      if(this.phase==='run' && !this.paused && !this.done){this.slip=nothing;this.changed=true}
      return
    }
    this.answer(slot===this.prompt.slot,this.prompt.thumb?'a choice':other)
  }
  /** What the filter kept out of the text. It tells whether its times fit this wearer. */
  filtered(kind:'before'|'after'|'short',ms=0){
    if(this.phase!=='run')return
    if(kind==='short')this.strays.short++
    else this.strays[kind].push(Math.round(ms))
  }
  /** The headset menu opened over the check. */
  menu(){
    if((this.phase!=='run'&&this.phase!=='lead') || this.paused==='menu')return
    this.paused='menu'
    this.away=PAUSE
    this.changed=true
  }
}

const total=(r:CheckResult)=>sides.flatMap(h=>[r.hands[h].thumb,r.hands[h].choice]).reduce(([a,b],[c,d])=>[a+c,b+d],[0,0])
export function explain(r:CheckResult):[string,string]{
  const [clean,asked]=total(r), score=clean+' of '+asked+' right at the first try.'
  if(r.verdict==='pass')return [score,'Switching works. You can type.']
  if(r.verdict==='repeat')return [score,'The headset lost your hand too often. Raise your hands a little and repeat.']
  return [score,'This is the app’s fault, not yours. The result shows what to change.']
}
const count=(list:string[])=>{
  const n=new Map<string,number>()
  for(const v of list)n.set(v,(n.get(v)??0)+1)
  return [...n].map(([v,k])=>k+' × '+v).join(', ')
}
const range=(v:number[])=>v.length>1?Math.min(...v)+'–'+Math.max(...v)+' ms':v[0]+' ms'
/** Plain text for the page, to read out or copy. */
export function describe(r:CheckResult):string{
  const hand=(side:Side)=>{
    const {thumb,choice}=r.hands[side]
    return (side==='left'?'Left hand: ':'Right hand: ')+'swipes and taps '+thumb.join('/')+', choices '+choice.join('/')
  }
  const {before,after,short}=r.strays, kept=[
    before.length&&before.length+' just before a pinch ('+range(before)+')',
    after.length&&after.length+' just after one ('+range(after)+')',
    short&&short+(short===1?' very short pinch':' very short pinches')
  ].filter(Boolean)
  return ['Switching check: '+r.verdict.toUpperCase()+'. '+explain(r).join(' '),hand('left'),hand('right'),
    ...(r.wrong.length?['Wrong: '+count(r.wrong)]:[]),
    ...(r.resting?['Typed by the resting hand: '+r.resting]:[]),
    'Accidents kept out of the text: '+(kept.join(', ')||'none'),
    'Hand lost: '+r.lost+'×'+(r.earlier?.length?'. Earlier checks: '+r.earlier.join(', '):'')].join('\n')
}

// Version 1 tested each gesture alone and passed, while switching between them failed.
const KEY='twint9-check-v2'
type Store=Pick<Storage,'getItem'|'setItem'>
const local=()=>{try{return globalThis.localStorage}catch{return undefined}}
/** The latest finished check. It stays on this device. */
export function loadCheck(store:Store|undefined=local()):CheckResult|undefined{
  try{const r=JSON.parse(store?.getItem(KEY)??'null');return r?.hands?.left&&r.hands.right&&r.strays?r:undefined}catch{return undefined}
}
export function saveCheck(r:CheckResult,store:Store|undefined=local()){
  const last=loadCheck(store), earlier=last?[...last.earlier??[],last.verdict].slice(-9):undefined
  try{store?.setItem(KEY,JSON.stringify({...r,earlier}))}catch{/* Storage is full or blocked. */}
}
