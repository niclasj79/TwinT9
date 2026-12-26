import type { Composer, Side } from './composer.ts'
import type { HandMode } from './hand.ts'
import type { Layout } from './session.ts'
import { levels } from './sprint.ts'
import type { Sprint } from './sprint.ts'

/** A guided comparison with the headset's own keyboard. It decides what comes next, so
 * the wearer never chooses a sentence, a mode or an order, and never notes a time. */
export type Keyboard='twint9'|'system'
export type Answer='twint9'|'same'|'system'
type Question='comfort'|'eyes'
/** Milliseconds per sentence, or null when it was skipped. */
type Times=(number|null)[]
export type SpeedSession={date:string,times:Record<Keyboard,Times>}&Partial<Record<Question,Answer>>
export type Verdict='pass'|'gain'|'stop'
export type Step=
  {kind:'type',session:number,keyboard:Keyboard,half:1|2,left:number[]}|
  {kind:'ask',session:number,question:Question}|
  {kind:'done',verdict:Verdict}

export const SESSIONS=4, GOAL=.8
export const language='en'
export const sentences=levels[language]
export const questions:Record<Question,string>={
  comfort:'Which keyboard was more comfortable for your hands?',
  eyes:'With which keyboard could you keep your eyes on the text?'
}
export const answers:Record<Answer,string>={twint9:'TwinT9',same:'No difference',system:'Quest keyboard'}

/** The second keyboard gains from the first, so the order swaps every session. */
const order=(session:number):Keyboard[]=>session%2?['twint9','system']:['system','twint9']
const left=(s:SpeedSession|undefined,k:Keyboard)=>sentences.map((_,i)=>i).filter(i=>s?.times[k][i]===undefined)
const open=(s:SpeedSession)=>left(s,'twint9').length>0||left(s,'system').length>0||!s.comfort||!s.eyes

export function nextStep(sessions:SpeedSession[]):Step{
  const last=sessions.at(-1), current=last&&open(last)?last:undefined
  if(!current){
    const verdict=judge(sessions)
    if(verdict)return {kind:'done',verdict}
  }
  const session=sessions.length+(current?0:1)
  for(const [i,keyboard] of order(session).entries()){
    const rest=left(current,keyboard)
    if(rest.length)return {kind:'type',session,keyboard,half:i?2:1,left:rest}
  }
  return {kind:'ask',session,question:current!.comfort?'eyes':'comfort'}
}
/** Total speed over the sentences that both keyboards finished. */
export function measure({times}:SpeedSession){
  let letters=0, ours=0, system=0
  sentences.forEach((text,i)=>{
    const a=times.twint9[i], b=times.system[i]
    if(a&&b){letters+=text.length;ours+=a;system+=b}
  })
  const wpm=(ms:number)=>letters/5/(ms/60000)
  return letters?{twint9:wpm(ours),system:wpm(system),ratio:system/ours}:null
}
/** TwinT9's own speed over what was finished, even in a session that was left half done. */
export function pace(sessions:SpeedSession[]):number|null{
  let letters=0, ms=0
  for(const {times} of sessions)sentences.forEach((text,i)=>{const t=times.twint9[i];if(t){letters+=text.length;ms+=t}})
  return ms?letters/5/(ms/60000):null
}
export function judge(sessions:SpeedSession[]):Verdict|undefined{
  const closed=sessions.filter(s=>!open(s)), pair=closed.slice(-2).map(s=>measure(s)?.ratio??0)
  // Two sessions hold one of each order. Use both, so neither order decides alone.
  if(pair.length===2 && (pair[0]+pair[1])/2>=GOAL)return 'pass'
  if(closed.length<SESSIONS)return undefined
  const clear=(q:Question)=>closed.filter(s=>s[q]==='twint9').length>=SESSIONS-1
  return clear('comfort')||clear('eyes')?'gain':'stop'
}
function current(sessions:SpeedSession[]){
  const last=sessions.at(-1)
  if(last && open(last))return last
  const fresh:SpeedSession={date:new Date().toISOString(),times:{twint9:[],system:[]}}
  sessions.push(fresh)
  return fresh
}
export function describe(sessions:SpeedSession[]):string{
  const closed=sessions.filter(s=>!open(s)), verdict=judge(sessions)
  if(!closed.length)return ''
  const head=verdict==='pass'?'Speed test: PASS. TwinT9 is close enough to the Quest keyboard.':
    verdict==='gain'?'Speed test: SLOWER, BUT BETTER TO USE. You preferred TwinT9 in most sessions.':
    verdict==='stop'?'Speed test: STOP. TwinT9 stayed too slow, with no clear gain.':
    'Speed test: '+closed.length+' of at most '+SESSIONS+' sessions done.'
  return [head,...closed.map((s,i)=>{
    const m=measure(s)
    return 'Session '+(i+1)+': '+(m?'TwinT9 '+m.twint9.toFixed(1)+' and Quest keyboard '+m.system.toFixed(1)+' words per minute. TwinT9 reached '+Math.round(m.ratio*100)+'%.':'no sentence was finished with both.')+
      ' Comfort: '+answers[s.comfort!]+'. Eyes on the text: '+answers[s.eyes!]+'.'
  })].join('\n')
}

const KEY='twint9-speed-v1'
type Store=Pick<Storage,'getItem'|'setItem'>
const local=()=>{try{return globalThis.localStorage}catch{return undefined}}
const named=(name:string,store:Store|undefined):Store|undefined=>store&&{getItem:k=>store.getItem(k+name),setItem:(k,v)=>store.setItem(k+name,v)}
/** Every change to how typing works gets its own results, or old and new speeds would mix.
 * The floating panel, with a pinch that typed by itself, keeps the name it always had. */
export function speedStore(layout:Layout,store:Store|undefined=local()):Store|undefined{
  return named(layout==='panel'?'':'-one',store)
}
/** The pace with the latest earlier design: a circle at each hand, or before that the panel. */
export function earlier(store:Store|undefined=local()):number|null{
  return pace(loadSpeed(named('-turn',store)))??pace(loadSpeed(store))
}
/** Times and answers stay on this device and hold no typed text. */
export function loadSpeed(store:Store|undefined=local()):SpeedSession[]{
  try{
    const list=JSON.parse(store?.getItem(KEY)??'[]')
    return Array.isArray(list)&&list.every(s=>Array.isArray(s?.times?.twint9)&&Array.isArray(s?.times?.system))?list:[]
  }catch{return []}
}
function save(sessions:SpeedSession[],store:Store|undefined){
  try{store?.setItem(KEY,JSON.stringify(sessions))}catch{/* Storage is full or blocked. */}
}
export function saveTime(keyboard:Keyboard,sentence:number,ms:number|null,store:Store|undefined=local()){
  const sessions=loadSpeed(store), {times}=current(sessions)
  // Keep holes out of the list. JSON would turn them into skipped sentences.
  if(times[keyboard].length!==sentence)return
  times[keyboard].push(ms===null?null:Math.round(ms))
  save(sessions,store)
}
export function saveAnswer(question:Question,answer:Answer,store:Store|undefined=local()){
  const sessions=loadSpeed(store)
  current(sessions)[question]=answer
  save(sessions,store)
}

const SETTLE=1200, REST=2200, LEAVE=3200
/** Runs sentences back to back: one half of a speed session. */
export class Drill {
  keyboard:Keyboard
  session:number
  left:number[]
  done=false
  onTime:(sentence:number,ms:number|null)=>void=()=>{}
  onStart:()=>void=()=>{}
  onDone:()=>void=()=>{}
  private sprint:Sprint
  private c:Composer
  private clock=0
  private last=NaN
  private reported=false
  private left0:number
  /** `left` holds the sentences still to do. */
  constructor(sprint:Sprint,c:Composer,{keyboard,session,left}:{keyboard:Keyboard,session:number,left:number[]}){
    this.sprint=sprint;this.c=c;this.keyboard=keyboard;this.session=session;this.left=[...left];this.left0=left.length
    sprint.control('strict',c)
    this.load()
  }
  get system(){return this.keyboard==='system'}
  get total(){return sentences.length}
  get number(){return Math.min(this.total,this.total-this.left.length+1)}
  get label(){return 'Speed test  ·  Sentence '+this.number+' of '+this.total}
  get started(){return this.left.length<this.left0}
  private load(){
    this.sprint.setLanguage(language)
    this.sprint.setLevel(this.left[0])
    this.sprint.control('ready',this.c)
    this.clock=0
    this.reported=false
  }
  start(){
    if(this.done || this.sprint.phase!=='ready')return
    this.clock=0
    this.onStart()
    this.sprint.control('start',this.c)
  }
  skip(){
    if(this.done || this.reported)return false
    this.onTime(this.left[0],null)
    this.advance()
    return true
  }
  private advance(){
    this.left.shift()
    this.clock=0
    if(!this.left.length){this.done=true;return}
    this.load()
    this.start()
  }
  /** True when the view changed. */
  tick(now:number,modes:Record<Side,HandMode>):boolean{
    const dt=Number.isNaN(this.last)?0:Math.max(0,Math.min(100,now-this.last))
    this.last=now
    if(this.done){
      const before=this.clock
      this.clock+=dt
      if(before<LEAVE && this.clock>=LEAVE)this.onDone()
      return false
    }
    const {phase}=this.sprint
    if(phase==='ready' && !this.system){
      // In VR a sentence starts by itself. On the page the text field needs a click first.
      this.clock=modes.left==='typing'&&modes.right==='typing'?this.clock+dt:0
      if(this.clock>=SETTLE){this.start();return true}
    }
    if(phase==='result'){
      if(!this.reported){this.reported=true;this.clock=0;this.onTime(this.left[0],this.sprint.elapsed);return true}
      this.clock+=dt
      if(this.clock>=REST){this.advance();return true}
    }
    return false
  }
}
