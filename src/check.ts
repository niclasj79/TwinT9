import type { Side } from './composer.ts'
import type { HandMode } from './hand.ts'

/** A guided check of what the headset recognizes. It shows one gesture at a time, counts,
 * moves on by itself and ends with a verdict, so the wearer has nothing to remember. */
export type Gesture='tap'|'pinch'|'left'|'forward'|'right'|'backward'
/** `ignored` means the headset reported a gesture but TwinT9 did not accept it. */
export type Outcome='ok'|'missed'|'ignored'|'menu'|`as ${Gesture}`
export type Verdict='pass'|'repeat'|'stop'
type Step={side:Side,gesture:Gesture,count:number}
export type StepResult=Step&{outcomes:Outcome[]}
/** `earlier` lists the verdicts of previous checks, so a retry never hides a failure. */
export type CheckResult={date:string,verdict:Verdict,lost:number,steps:StepResult[],earlier?:Verdict[]}

export const gestures:Gesture[]=['tap','pinch','left','forward','right','backward']
const swipes=gestures.slice(2)
const byButton:Record<number,Gesture>={0:'pinch',5:'left',6:'right',7:'forward',8:'backward',9:'tap'}
// Taps and pinches decide the outcome, so they come first on both hands.
export const steps:Step[]=[
  ...(['left','right'] as Side[]).flatMap(side=>(['tap','pinch'] as Gesture[]).map(gesture=>({side,gesture,count:20}))),
  ...(['left','right'] as Side[]).flatMap(side=>swipes.map(gesture=>({side,gesture,count:10})))
]
const DECIDING=4
const SETTLE=1200, LEAD=3000, LEAD_NEW_HAND=5000, END=700
/** No gesture seen for this long counts as one miss. */
const WAIT=3000
/** One thumb motion can be reported twice. Signals this close belong together. */
const SAME=400, BOUNCE=150
const PAUSE=700, GIVE_UP=5
/** Per hand, out of 40 taps and pinches. Two mix-ups are 1 in 20. */
const MAX_MIXED=2, MAX_UNSEEN=4, MAX_LOST=3

const unseen=(o:Outcome)=>o==='missed'||o==='ignored'
const mixed=(o:Outcome)=>o!=='ok'&&!unseen(o)
export const tally=(outcomes:Outcome[],test:(o:Outcome)=>boolean)=>outcomes.filter(test).length

export function judge(results:StepResult[],lost=0):Verdict{
  const perHand=(['left','right'] as Side[]).map(side=>results.filter(r=>r.side===side&&!swipes.includes(r.gesture)).flatMap(r=>r.outcomes))
  if(perHand.some(o=>tally(o,mixed)>MAX_MIXED))return 'stop'
  return lost>MAX_LOST || perHand.some(o=>tally(o,unseen)>MAX_UNSEEN)?'repeat':'pass'
}

export class Check {
  phase:'ready'|'lead'|'run'|'result'='ready'
  index=0
  results:StepResult[]=[]
  outcomes:Outcome[]=[]
  /** Why the check waits, or empty. */
  paused:''|'lost'|'pose'|'menu'=''
  lost=0
  /** The last gesture came from the hand that should rest. */
  otherHand=false
  result?:CheckResult
  onDone:(result:CheckResult)=>void=()=>{}
  onSignal:(event:'key'|'erase'|'finish')=>void=()=>{}
  private last=NaN
  /** Time in the current phase. It stands still while the check is paused. */
  private clock=0
  private away=0
  private seen=-Infinity
  private changed=false

  get step(){return steps[this.index]}
  get count(){return Math.ceil((this.lead-this.clock)/1000)}
  get lead(){return this.index&&steps[this.index-1].side===this.step.side?LEAD:LEAD_NEW_HAND}
  /** Position in the looping demonstration, in steps that are cheap to redraw. */
  get beat(){return this.phase==='lead'?Math.floor(this.clock/90)%14:-1}
  get newHand(){return !this.index||steps[this.index-1].side!==this.step.side}

  private enter(phase:Check['phase']){
    this.phase=phase
    this.clock=0
    this.otherHand=false
    this.seen=-Infinity
    this.changed=true
  }
  /** VR started again. Keep finished gestures and repeat the one in progress. */
  resume(){
    if(this.phase==='result')return
    this.outcomes=[]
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
      this.watch(modes[this.step.side],dt)
      if(!this.paused)this.advance(dt)
    }
    return this.changed || (this.phase==='lead'&&before!==[this.count,this.beat].join())
  }
  /** A gesture bends the hand briefly. Only a longer absence pauses the check. */
  private watch(mode:HandMode,dt:number){
    if(mode==='typing'){
      this.away=0
      if(this.paused){
        this.paused=''
        if(this.phase==='run')this.seen=this.clock
        this.changed=true
      }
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
      if(this.clock<this.lead)return
      this.enter('run')
      this.seen=0
      return
    }
    const idle=this.clock-this.seen, {count}=this.step
    if(this.outcomes.length>=count){if(idle>=END)this.finishStep();return}
    if(idle<WAIT)return
    this.record('missed')
    // The headset does not know this gesture at all. Don't make the wearer go on.
    if(this.outcomes.length>=GIVE_UP && this.outcomes.slice(-GIVE_UP).every(unseen))
      while(this.outcomes.length<count)this.outcomes.push('missed')
  }
  private finishStep(){
    this.results.push({...this.step,outcomes:this.outcomes})
    this.outcomes=[]
    const verdict=judge(this.results,this.lost)
    if(this.index+1<steps.length && !(this.index+1===DECIDING && verdict==='stop')){
      this.index++
      this.enter('lead')
      return
    }
    this.enter('result')
    this.result={date:new Date().toISOString(),verdict,lost:this.lost,steps:this.results}
    this.onSignal('finish')
    this.onDone(this.result)
  }
  private record(outcome:Outcome){
    this.outcomes.push(outcome)
    this.otherHand=false
    this.seen=this.clock
    this.changed=true
    this.onSignal(outcome==='ok'?'key':'erase')
  }
  private note(outcome:Outcome){
    if(this.phase!=='run')return
    const age=this.clock-this.seen, last=this.outcomes.at(-1)
    if(last && age<SAME){
      // A late answer replaces the miss. A second, different signal spoils a good one.
      if(unseen(last) ? !unseen(outcome) : last==='ok' && mixed(outcome)){
        this.outcomes[this.outcomes.length-1]=outcome
        this.onSignal(outcome==='ok'?'key':'erase')
        return
      }
      // The same signal again is a new attempt, unless it only bounced.
      if(outcome!==last || age<BOUNCE)return
    }
    if(this.outcomes.length<this.step.count)this.record(outcome)
  }
  /** A gesture that would have typed something. True when it asks to leave a passed check. */
  press(side:Side,button:number):boolean{
    if(this.phase==='result')return button===9 && this.result?.verdict==='pass' && this.clock>1500
    const gesture=byButton[button]
    if(!gesture || this.paused)return false
    if(side!==this.step.side){
      if(this.phase==='run'){this.otherHand=true;this.seen=this.clock}
    }else this.note(gesture===this.step.gesture?'ok':`as ${gesture}`)
    return false
  }
  /** The headset reported a gesture that TwinT9 did not accept. */
  ignored(side:Side){
    if(side===this.step.side && !this.paused)this.note('ignored')
  }
  /** A pinch with the palm toward the wearer opens the headset menu instead. */
  menu(){
    if((this.phase!=='run'&&this.phase!=='lead') || this.paused==='menu')return
    if(this.step.gesture==='pinch')this.note('menu')
    this.paused='menu'
    this.away=PAUSE
    this.changed=true
  }
}

const labels:Record<Gesture,string>={tap:'tap',pinch:'pinch',left:'left',forward:'forward',right:'right',backward:'back'}
/** What went wrong in one step, such as "2 as tap, 1 unseen". Empty when nothing did. */
export function faults({outcomes}:StepResult):string{
  const count=new Map<string,number>()
  for(const o of outcomes){
    if(o==='ok')continue
    const name=o==='missed'?'unseen':o==='menu'?'opened the menu':o==='ignored'?o:'as '+labels[o.slice(3) as Gesture]
    count.set(name,(count.get(name)??0)+1)
  }
  return [...count].map(([name,n])=>n+' '+name).join(', ')
}
export const right=(r:StepResult)=>tally(r.outcomes,o=>o==='ok')
/** Swipes don't stop the test, but a weak direction may need another letter map. */
export const weak=(r:CheckResult)=>r.steps.filter(s=>swipes.includes(s.gesture)&&right(s)<s.count*.8)

export function explain(r:CheckResult):[string,string]{
  if(r.verdict==='pass'){
    const slow=weak(r).map(s=>s.side+' hand '+labels[s.gesture])
    return ['The headset tells your taps and pinches apart.',
      slow.length?'Weak swipes: '+slow.join(', ')+'.':'All four swipes work on both hands.']
  }
  if(r.verdict==='stop')return ['Taps and pinches get mixed up too often.','The pinch needs another gesture. You are done.']
  const missing=r.steps.flatMap(s=>s.outcomes).filter(unseen), own=missing.filter(o=>o==='ignored').length
  if(own*2>missing.length)return ['TwinT9 ignored gestures that the headset saw.','This is a fault in the app, not in your hands. No need to repeat.']
  return ['The headset missed too many gestures.','Raise your hands a little and repeat the check.']
}
/** Plain text for the page, to read out or copy. */
export function describe(r:CheckResult):string{
  const hand=(side:Side)=>(side==='left'?'Left hand: ':'Right hand: ')+r.steps.filter(s=>s.side===side)
    .map(s=>labels[s.gesture]+' '+right(s)+'/'+s.count+(faults(s)?' ('+faults(s)+')':'')).join(', ')
  return ['Gesture check: '+r.verdict.toUpperCase()+'. '+explain(r).join(' '),hand('left'),hand('right'),'Hand lost: '+r.lost+'×'+(r.earlier?.length?'. Earlier checks: '+r.earlier.join(', '):'')].join('\n')
}

const KEY='twint9-check-v1'
type Store=Pick<Storage,'getItem'|'setItem'>
const local=()=>{try{return globalThis.localStorage}catch{return undefined}}
/** The latest finished check. It stays on this device. */
export function loadCheck(store:Store|undefined=local()):CheckResult|undefined{
  try{const r=JSON.parse(store?.getItem(KEY)??'null');return Array.isArray(r?.steps)?r:undefined}catch{return undefined}
}
export function saveCheck(r:CheckResult,store:Store|undefined=local()){
  const last=loadCheck(store), earlier=last?[...last.earlier??[],last.verdict].slice(-9):undefined
  try{store?.setItem(KEY,JSON.stringify({...r,earlier}))}catch{/* Storage is full or blocked. */}
}
