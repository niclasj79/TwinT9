import { Sprint } from './sprint.ts'
import './style.css'
import { Hud,W,H } from './hud.ts'
import { Session } from './session.ts'
import { requestHandsSession } from './xr-startup.ts'
import { beginXR } from './xr.ts'
import { Trace } from './trace.ts'
import { loadRuns, report, saveRun } from './results.ts'
import type { Signal } from './session.ts'
import { describe, loadCheck, saveCheck } from './check.ts'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const state=new Session()
const params=new URLSearchParams(location.search)
const native=params.get('native')==='1'
const trial=import.meta.env.DEV && params.has('trial')
const wantCheck=!native && (params.has('check') || params.get('trial')==='check')
const trace=params.has('trace')?new Trace():undefined
state.c.setLanguage('en')
state.sprint=new Sprint(native?'native-browser':'pinch',undefined,'en')
// Strict keeps every mistake, so both keyboards pay for their own corrections.
state.sprint.control('strict',state.c)
state.sprint.onResult=run=>{saveRun(run);showResults()}
state.practice=native
const nativeField=el<HTMLInputElement>('native-text')
let immersiveKeyboard=false
function nativeSetup(support:boolean){
  immersiveKeyboard=support
  state.sprint?.setLayout(state.xr?'native-vr':'native-browser')
  nativeField.classList.toggle('xr-keyboard',state.xr)
  nativeField.hidden=!native
}
if(native){
  nativeSetup(false)
  state.nativeStart=()=>{
    if(state.xr && !immersiveKeyboard){
      state.notify('System keyboard unavailable here. Exit VR and use the browser version.');return false
    }
    nativeField.value=''
    nativeField.focus({preventScroll:true})
    return document.activeElement===nativeField
  }
  state.nativeStop=()=>{nativeField.blur();nativeField.value=''}
  nativeField.addEventListener('beforeinput',e=>{if(/insertFromPaste|insertFromDrop/.test(e.inputType))e.preventDefault()})
  for(const name of ['paste','drop'])nativeField.addEventListener(name,e=>e.preventDefault())
  const readNative=(composing=false)=>{
    if(composing)return
    state.sprint?.nativeText(state.c,nativeField.value)
    if(nativeField.value!==state.c.text)nativeField.value=state.c.text
    if(state.sprint?.phase==='result')nativeField.blur()
    state.dirty();refresh()
  }
  nativeField.addEventListener('input',e=>readNative((e as InputEvent).isComposing))
  nativeField.addEventListener('compositionend',()=>readNative())
  nativeField.addEventListener('blur',()=>{if(state.sprint?.invalidate())state.dirty()})
}
state.onCheck=result=>{saveCheck(result);showCheck()}
/** The gesture check comes first until it has been passed once. */
const checkDue=()=>!native && !trial && loadCheck()?.verdict!=='pass'
function showCheck(){
  const last=native?undefined:loadCheck()
  el('check-result').hidden=!last
  el('check-text').textContent=last?describe(last):''
  // One instruction at a time: first the check, then how to type.
  el('check-note').hidden=!!last || !(wantCheck||checkDue())
  el('keys-note').hidden=native || !el('check-note').hidden
}
showCheck()
el('check-copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('check-text').textContent??'');el('check-copy').textContent='Copied'}
  catch{el('check-copy').textContent='Select text';window.getSelection()?.selectAllChildren(el('check-text'))}
}
function showResults(){el('results').textContent=report(loadRuns())}
showResults()
const hud=new Hud(el<HTMLCanvasElement>('hud'),state)
const targets=el('targets'), surface=el('surface'), entry=el<HTMLButtonElement>('enter')
const guide=el<HTMLDialogElement>('guide'), issue=el<HTMLDialogElement>('issue'), log=el<HTMLDialogElement>('log')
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
    button.style.cssText='left:'+t.x/W*100+'%;top:'+t.y/H*100+'%;width:'+t.w/W*100+'%;height:'+t.h/H*100+'%'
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
  hud.resize(Math.max(1.35,Math.min(2,surface.clientWidth/W*devicePixelRatio)))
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
const short:Record<string,string>={w:'left7',a:'left5',s:'left8',d:'left6',' ':'left9','.':'left0',q:'hand:left',e:'hand:right',
  arrowup:'right7',arrowdown:'right8',arrowleft:'right5',arrowright:'right6',backspace:'right9',enter:'right0'}
document.addEventListener('visibilitychange',()=>{if(document.hidden && !state.xr && state.sprint?.invalidate())state.dirty()})
window.addEventListener('keydown',e=>{
  if(native||guide.open||issue.open||log.open||state.xr||e.ctrlKey||e.altKey||e.metaKey)return
  const id=short[e.key.toLowerCase()]
  if(!id || (/^( |Enter)$/.test(e.key) && document.activeElement?.matches('button:focus-visible')))return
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
for(const dlg of [guide,issue,log])dlg.addEventListener('click',e=>{
  const rect=dlg.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close()
})
const url=window.location.origin+window.location.pathname+(native?'?native=1':trace?'?trace=1':params.has('check')?'?check':'')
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
if(trace)el('trace-note').hidden=false
function showLog(){
  if(!trace?.frames)return
  el('logText').textContent=trace.summary()
  el('logCopy').textContent='Copy summary'
  if(!log.open && !issue.open)log.showModal()
}
el('logCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('logText').textContent??'');el('logCopy').textContent='Copied'}
  catch{el('logCopy').textContent='Select text';window.getSelection()?.selectAllChildren(el('logText'))}
}
el('logSave').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([trace!.export()],{type:'application/json'}))
  link.download='twint9-trace-'+String(trace!.meta.started).slice(0,19).replace(/[^\d]+/g,'-')+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function entryLabel(){
  entry.querySelector('span')!.textContent=!state.check&&!wantCheck&&!checkDue()?'Enter VR':loadCheck()?'Repeat check':'Start check'
}
entryLabel()
function restore(){
  if(native)nativeSetup(false)
  entry.disabled=false
  entryLabel()
  showCheck()
  refresh()
  showLog()
}
entry.onclick=async()=>{
  if(state.xr)return
  armSound()
  if(state.check?.phase==='result')state.check=undefined
  // A check that was left early goes on where it stopped.
  if(!state.check && (checkDue()||wantCheck))state.startCheck()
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
    await beginXR(session,state,restore,detail=>problem(detail,'TwinT9 could not display VR'),{trace,emulated:trial})
    if(native && state.xr)nativeSetup((session as XRSession & {isSystemKeyboardSupported?:boolean}).isSystemKeyboardSupported===true)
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
if(import.meta.env.DEV && trial){
  import('../tests/trial.js').then(m=>m.prepare(state,entry))
}
