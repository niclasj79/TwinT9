import { sides } from './composer.ts'
import type { Side } from './composer.ts'
import type { Evidence, HandMode } from './hand.ts'

/** What one hand measured in one frame. */
export type HandReading={mode:HandMode,evidence:Evidence|null,buttons:number,
  wrist:'none'|'rest'|'engaged'|'ray',roll:number,reach:number,gap:number,recenters:number}
type Kind='swipe'|'late swipe'|'dropped'|'refused'|'wrist pinch'|'ray pinch'|'recentered'|'paused'
type Event={t:number,side:Side|'',kind:Kind,detail:string}

const modes:HandMode[]=['lost','unsupported','changing','typing','pointing']
const wrists:HandReading['wrist'][]=['none','rest','engaged','ray']
const perHand=['mode','facing','index','middle','thumb','buttons','wrist','roll','reach','gap']
const columns=['t','dt','cpu','paint',...sides.flatMap(h=>perHand.map(c=>h+'.'+c))]
const at=(name:string)=>columns.indexOf(name)
const WIDTH=columns.length, MAX_EVENTS=20000, PINCH_LOOKBACK_MS=150

function quantile(values:number[],q:number){
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b)
  return v.length?v[Math.min(v.length-1,Math.floor(q*v.length))]:NaN
}

/** Opt-in record of one VR session for tuning thresholds on real hands. It stays in
 * memory until the wearer saves it, and holds no entered text. The order of swipes can
 * still reveal what was typed. Rows go to one preallocated ring, so logging a frame
 * does not add garbage that would disturb the timing it measures. */
export class Trace {
  private rows:Float32Array
  private capacity:number
  private written=0
  private origin?:number
  private now=0
  private last=NaN
  private recenters:Record<Side,number>={left:0,right:0}
  events:Event[]=[]
  meta:Record<string,unknown>={}
  constructor(capacity=54000){ // Ten minutes at 90 Hz.
    this.capacity=capacity
    this.rows=new Float32Array(capacity*WIDTH)
  }
  begin(meta:Record<string,unknown>={}){
    this.written=this.now=0
    this.origin=undefined
    this.last=NaN
    this.recenters={left:0,right:0}
    this.events=[]
    this.meta=meta
  }
  get frames(){return Math.min(this.written,this.capacity)}
  /** Set the XR time before recording events of the same frame. */
  tick(now:number){this.origin??=now;this.now=now-this.origin}
  event(side:Side|'',kind:Kind,detail=''){
    if(this.events.length<MAX_EVENTS)this.events.push({t:Math.round(this.now),side,kind,detail})
  }
  /** Input is suspended. Don't report the pause as a slow frame. */
  pause(){
    if(Number.isNaN(this.last))return
    this.last=NaN
    this.event('','paused')
  }
  frame(cpu:number,painted:boolean,hands:Record<Side,HandReading>){
    let i=(this.written%this.capacity)*WIDTH
    const r=this.rows
    r[i++]=this.now;r[i++]=this.now-this.last;r[i++]=cpu;r[i++]=painted?1:0
    this.last=this.now
    this.written++
    for(const side of sides){
      const h=hands[side], e=h.evidence
      r[i++]=modes.indexOf(h.mode)
      r[i++]=e?e.facing:NaN;r[i++]=e?e.index:NaN;r[i++]=e?e.middle:NaN;r[i++]=e?e.thumb:NaN
      r[i++]=h.buttons;r[i++]=wrists.indexOf(h.wrist)
      r[i++]=h.roll;r[i++]=h.reach;r[i++]=h.gap
      if(h.recenters>this.recenters[side])this.event(side,'recentered')
      this.recenters[side]=h.recenters
    }
  }
  private value(row:number,column:number){
    const first=this.written>this.capacity?this.written%this.capacity:0
    return this.rows[((first+row)%this.capacity)*WIDTH+column]
  }
  private column(name:string){const c=at(name);return Array.from({length:this.frames},(_,i)=>this.value(i,c))}
  /** How far each wrist rolled just before its pinch was reported. */
  private pinchRoll(side:Side){
    const t=this.column('t'),roll=this.column(side+'.roll'),buttons=this.column(side+'.buttons'),wrist=this.column(side+'.wrist')
    const rolls:number[]=[]
    for(let i=1;i<t.length;i++){
      if(!(buttons[i]&1) || (buttons[i-1]&1) || ![1,2].includes(wrist[i-1]))continue
      let j=i-1
      while(j>0 && t[i]-t[j]<PINCH_LOOKBACK_MS && [1,2].includes(wrist[j-1]))j--
      rolls.push(Math.abs(roll[i-1]-roll[j]))
    }
    return rolls
  }
  summary():string{
    if(!this.frames)return 'No frames were recorded.'
    const n=(v:number,d=1)=>Number.isFinite(v)?v.toFixed(d):'–'
    const t=this.column('t'),dt=this.column('dt').filter(Number.isFinite),cpu=this.column('cpu'),paint=this.column('paint')
    const seconds=Math.max(.001,(t[t.length-1]-t[0])/1000), median=quantile(dt,.5)
    const lines=[
      n(seconds,0)+' s · '+this.frames+' frames'+(this.written>this.capacity?' (oldest frames dropped)':''),
      'Frame interval: median '+n(median)+' ms · p95 '+n(quantile(dt,.95))+' ms · long '+n(100*dt.filter(d=>d>median*1.5).length/Math.max(1,dt.length))+' %',
      'Script time: median '+n(quantile(cpu,.5))+' ms · p95 '+n(quantile(cpu,.95))+' ms',
      'Interface redraws: '+n(paint.reduce((a,b)=>a+b,0)/seconds)+' per second'
    ]
    for(const side of sides){
      const own=this.events.filter(e=>e.side===side), count=(...k:Kind[])=>own.filter(e=>k.includes(e.kind)).length
      const why=new Map<string,number>()
      for(const e of own)if(e.kind==='dropped')why.set(e.detail,(why.get(e.detail)??0)+1)
      const mode=this.column(side+'.mode'), wrist=this.column(side+'.wrist')
      const enters=(v:number[],code:number)=>v.filter((x,i)=>i>0 && x===code && v[i-1]!==code).length
      const rolls=this.pinchRoll(side)
      lines.push('',side.toUpperCase(),
        'Swipes and taps: '+count('swipe','late swipe')+' accepted, '+count('late swipe')+' of them late · '+count('refused')+' refused by the text rules',
        'Dropped: '+count('dropped')+(why.size?' ('+[...why].map(([k,v])=>k+' '+v).join(', ')+')':''),
        'Pinches: '+count('wrist pinch')+' wrist, '+count('ray pinch')+' ray',
        'Roll in the '+PINCH_LOOKBACK_MS+' ms before a pinch: median '+n(quantile(rolls,.5))+'° · p95 '+n(quantile(rolls,.95))+'° ('+rolls.length+')',
        'Ray opened '+enters(wrist,wrists.indexOf('ray'))+'× · recentered '+count('recentered')+'× · tracking lost '+enters(mode,modes.indexOf('lost'))+'×')
    }
    return lines.join('\n')
  }
  export(){
    const round=(v:number)=>Number.isFinite(v)?Math.round(v*1000)/1000:null
    return JSON.stringify({format:'twint9-trace',version:1,...this.meta,modes,wrists,columns,
      frames:Array.from({length:this.frames},(_,i)=>columns.map((_c,c)=>round(this.value(i,c)))),events:this.events})
  }
}
