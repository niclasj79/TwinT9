import { sides } from './composer.ts'
import type { Side } from './composer.ts'
import type { Evidence, HandMode } from './hand.ts'

/** What one hand measured in one frame. */
export type HandReading={mode:HandMode,evidence:Evidence|null,buttons:number,turn?:number}
type Kind='swipe'|'late swipe'|'dropped'|'refused'|'choice'|'short pinch'|'taken back'|'ray pinch'|'paused'
type Event={t:number,side:Side|'',kind:Kind,detail:string}

const modes:HandMode[]=['lost','unsupported','changing','typing','pointing','choosing']
const perHand=['mode','facing','index','middle','thumb','gap','buttons','turn']
const columns=['t','dt','cpu','paint',...sides.flatMap(h=>perHand.map(c=>h+'.'+c))]
const at=(name:string)=>columns.indexOf(name)
const WIDTH=columns.length, MAX_EVENTS=20000, ORDER_LIMIT=40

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
      r[i++]=e?.gap??NaN;r[i++]=h.buttons;r[i++]=h.turn??NaN
    }
  }
  private value(row:number,column:number){
    const first=this.written>this.capacity?this.written%this.capacity:0
    return this.rows[((first+row)%this.capacity)*WIDTH+column]
  }
  private column(name:string){const c=at(name);return Array.from({length:this.frames},(_,i)=>this.value(i,c))}
  /** What the headset recognized, in order. Repeat one gesture to see what it was taken for. */
  private order(side:Side){
    const runs:[string,number][]=[]
    for(const {side:s,kind,detail} of this.events){
      if(s!==side || !['swipe','late swipe','choice'].includes(kind))continue
      const name=kind==='choice'?detail==='0'?'no choice':'choice '+detail:detail
      if(runs.at(-1)?.[0]===name)runs.at(-1)![1]++
      else runs.push([name,1])
    }
    return (runs.length>ORDER_LIMIT?'… ':'')+(runs.slice(-ORDER_LIMIT).map(([k,n])=>k+' ×'+n).join(', ')||'nothing')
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
      for(const e of own)if(e.kind==='dropped'){const w=e.detail.replace(/ \d+ ms$/,'');why.set(w,(why.get(w)??0)+1)}
      const none=own.filter(e=>e.kind==='choice'&&e.detail==='0').length
      const mode=this.column(side+'.mode')
      const enters=(v:number[],code:number)=>v.filter((x,i)=>i>0 && x===code && v[i-1]!==code).length
      lines.push('',side.toUpperCase(),
        'Swipes and taps: '+count('swipe','late swipe')+' accepted, '+count('late swipe')+' of them late · '+count('refused')+' refused by the text rules',
        'Dropped: '+count('dropped')+(why.size?' ('+[...why].map(([k,v])=>k+' '+v).join(', ')+')':''),
        'Taken back before a pinch: '+count('taken back')+' · short pinches: '+count('short pinch'),
        'Choices: '+(count('choice')-none)+' entered, '+none+' let go on nothing · ray pinches: '+count('ray pinch')+' · tracking lost '+enters(mode,modes.indexOf('lost'))+'×',
        'Recognized in order: '+this.order(side))
    }
    return lines.join('\n')
  }
  export(){
    const round=(v:number)=>Number.isFinite(v)?Math.round(v*1000)/1000:null
    return JSON.stringify({format:'twint9-trace',version:3,...this.meta,modes,columns,
      frames:Array.from({length:this.frames},(_,i)=>columns.map((_c,c)=>round(this.value(i,c)))),events:this.events})
  }
}
