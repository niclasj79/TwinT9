import { Sprint } from './sprint.ts'
import './style.css'
import { Hud,W,H } from './hud.ts'
import { Session } from './session.ts'
import { requestHandsSession } from './xr-startup.ts'
import { beginXR } from './xr.ts'
import type { Signal } from './session.ts'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const state=new Session()
const wrist=new URLSearchParams(location.search).get('wrist')==='1'
state.sprint=new Sprint(wrist?'wrists':'v5')
const hud=new Hud(el<HTMLCanvasElement>('hud'),state)
const targets=el('targets'), surface=el('surface'), entry=el<HTMLButtonElement>('enter')
const guide=el<HTMLDialogElement>('guide'), issue=el<HTMLDialogElement>('issue')
let current=-1, layout='', audio:AudioContext|undefined

function armSound(){
  if(!state.sound || !window.AudioContext) return
  try{
    audio??=new AudioContext()
    if(audio.state==='suspended')void audio.resume().catch(()=>{})
  }catch{audio=undefined}
}
state.onSignal=(event:Signal)=>{
  if(!state.sound || !audio || audio.state!=='running')return
  const ctx=audio
  const tones=event==='finish'?[550,660,825]:[event==='key'?510:event==='erase'?245:690]
  tones.forEach((f,i)=>{
    const at=ctx.currentTime+i*.088
    const osc=ctx.createOscillator(), amp=ctx.createGain()
    osc.frequency.value=f
    osc.frequency.exponentialRampToValueAtTime(f*.78,at+.08)
    amp.gain.setValueAtTime(.0001,at)
    amp.gain.exponentialRampToValueAtTime(.068,at+.004)
    amp.gain.exponentialRampToValueAtTime(.0001,at+.095)
    osc.connect(amp);amp.connect(ctx.destination);osc.start(at);osc.stop(at+.1)
  })
}

function updateTargets(){
  const key=hud.hits.map(t=>t.id+'|'+t.label).join(';')
  if(key===layout)return
  layout=key
  const active=(document.activeElement as HTMLElement)?.dataset?.action
  const buttons=hud.hits.map(t=>{
    const button=document.createElement('button')
    button.type='button'
    button.dataset.action=t.id
    button.setAttribute('aria-label',t.label)
    button.style.cssText='left:'+t.x/hud.canvasWidth*100+'%;top:'+t.y/H*100+'%;width:'+t.w/hud.canvasWidth*100+'%;height:'+t.h/H*100+'%'
    return button
  })
  targets.replaceChildren(...buttons)
  if(active) buttons.find(b=>b.dataset.action===active)?.focus({preventScroll:true})
}
function refresh(){
  if(state.xr || current===state.changes)return
  current=state.changes
  surface.classList.toggle('closed',!state.focus)
  hud.draw()
  updateTargets()
  const output=el('text')
  const value=state.c.display
  if(output.textContent!==value)output.textContent=value
  el('switchTip').style.visibility=state.focus?'visible':'hidden'
}
function screenLoop(){
  if(!state.xr){state.tick(performance.now());refresh()}
  requestAnimationFrame(screenLoop)
}
const resize=()=>{
  hud.small=surface.clientWidth<540
  hud.resize(Math.max(1.35,Math.min(2,surface.clientWidth/hud.canvasWidth*devicePixelRatio)))
  refresh()
}
new ResizeObserver(resize).observe(surface)
resize()
screenLoop()
document.fonts.ready.then(()=>{state.dirty();refresh()})
targets.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch')return
  hud.mouseOver=(e.target as HTMLElement).dataset.action||''
  state.dirty()
})
targets.addEventListener('pointerout',()=>{hud.mouseOver='';state.dirty()})
targets.addEventListener('click',e=>{
  const id=(e.target as HTMLElement).dataset.action
  if(!id)return
  armSound()
  state.desktop(id)
  refresh()
})
const short:Record<string,string>={w:'left7',a:'left5',s:'left8',d:'left6',' ':'left9',q:'hand:left',e:'hand:right',
  arrowup:'right7',arrowdown:'right8',arrowleft:'right5',arrowright:'right6',backspace:'right9',',':'char:,',å:'char:å',ä:'char:ä',ö:'char:ö'}
document.addEventListener('visibilitychange',()=>{if(document.hidden && state.sprint?.invalidate())state.dirty()})
window.addEventListener('keydown',e=>{
  if(guide.open||issue.open||state.xr||e.ctrlKey||e.altKey||e.metaKey)return
  const id=short[e.key.toLowerCase()]
  if(!id || (e.key===' ' && document.activeElement?.matches('button:focus-visible')))return
  e.preventDefault()
  if(!e.repeat){armSound();state.desktop(id);refresh()}
})
el('sound').onclick=()=>{
  state.sound=!state.sound
  el('sound').setAttribute('aria-pressed',String(state.sound))
  armSound()
  state.onSignal('click')
}
el('help').onclick=()=>guide.showModal()
for(const dlg of [guide,issue])dlg.addEventListener('click',e=>{
  const rect=dlg.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close()
})
if(wrist){
  const note=el('wrist-note')
  note.hidden=false
}
const url=window.location.origin+window.location.pathname+(wrist?'?wrist=1':'')
el('address').textContent=url
el('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);el('copy').textContent='Copied'}
  catch{el('copy').textContent='Select link';window.getSelection()?.selectAllChildren(el('address'))}
}
function problem(detail:string,title='Open in Quest Browser'){
  el('issueTitle').textContent=title
  el('detail').textContent=detail
  if(!issue.open)issue.showModal()
}
function restore(){
  entry.disabled=false
  entry.querySelector('span')!.textContent='Enter VR'
  refresh()
}
entry.onclick=async()=>{
  if(state.xr)return
  armSound()
  if(!navigator.xr || !window.isSecureContext){
    problem('Open this link directly in Meta Quest Browser. Enable hand tracking, choose Enter VR and allow hand access.')
    return
  }
  entry.disabled=true
  entry.querySelector('span')!.textContent='Starting…'
  let session:XRSession|undefined
  try{
    // Request directly during the trusted click.
    session=await requestHandsSession(navigator.xr)
    await beginXR(session,state,restore,detail=>problem(detail,'TwinT9 could not display VR'),wrist)
  }catch(e){
    if(session)await session.end().catch(()=>{})
    if(state.xr)state.setXR(false)
    restore()
    const reason=(e as Error).name
    if((e as Error).message?.includes('WebGL'))problem('WebGL 2 is unavailable in this browser. Use Quest Browser with hardware acceleration for the immersive view.','WebGL 2 required')
    else if(reason==='NotSupportedError')problem('This browser did not offer immersive VR with hand tracking. Open the link in Quest Browser with hand tracking enabled.')
    else if(reason==='SecurityError'||reason==='NotAllowedError') problem('Open the link directly in Quest Browser, allow immersive VR and hand tracking, then try Enter VR again.','Allow headset access')
    else problem('Check hand tracking, close any other VR session and retry. '+(e as Error).message,'Could not start VR')
  }
}

// The emulation module is removed from production by Vite.
if(import.meta.env.DEV && location.search.includes('trial')){
  import('../tests/trial.js').then(m=>m.prepare(state,entry))
}
