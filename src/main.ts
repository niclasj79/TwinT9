import { heroSound } from './hero-audio.ts'
import { Sprint } from './sprint.ts'
import './style.css'
import { Page } from './page.ts'
import { Session } from './session.ts'
import { requestHandsSession } from './xr-startup.ts'
import { beginXR } from './xr.ts'
import { Trace } from './trace.ts'
import { loadRuns, report, saveRun } from './results.ts'
import type { Signal } from './session.ts'
import { describe, loadCheck, saveCheck } from './check.ts'
import { answers, describe as describeSpeed, Drill, earlier, loadSpeed, nextStep, questions, saveAnswer, saveTime, sentences, SESSIONS, speedStore } from './speed.ts'
import type { Answer } from './speed.ts'
import { signs } from './composer.ts'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const state=new Session()
const params=new URLSearchParams(location.search)
// Without anything in the address, the page is for typing. ?practice, ?check, ?speed and ?trace=1
// open the entries of the menu, and ?panel and ?native=1 are for development.
// The speed test takes one step per visit: the two keyboards set the page up differently.
const simulated=import.meta.env.DEV?params.get('trial'):null
const guided=simulated!==null?simulated==='speed':params.has('speed')
const layout=params.has('panel')?'panel':'hands'
state.layout=layout
const keep=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{/* Storage is full or blocked. */}}
const kept=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
if(params.has('hero')||kept('twint9-skin-v1')==='hero')state.skin='hero'
state.onSkin=skin=>{keep('twint9-skin-v1',skin);showSkin()}
// Words the wearer spelled. They stay in this browser.
try{const own=JSON.parse(kept('twint9-words-v1')??'[]');if(Array.isArray(own))state.c.own=own.filter(w=>typeof w==='string')}catch{/* Start empty. */}
state.c.onLearn=own=>{keep('twint9-words-v1',JSON.stringify(own));showWords()}
const box=speedStore(layout)
const step=guided?nextStep(loadSpeed(box)):undefined
const typing=step?.kind==='type'?step:undefined
const native=params.get('native')==='1' || typing?.keyboard==='system'
const trial=simulated!==null
const wantCheck=!native && (params.has('check') || simulated==='check')
const trace=params.has('trace')?new Trace():undefined
state.c.setLanguage('en')
state.sprint=new Sprint(native?'native-browser':'pinch',undefined,'en')
// Strict keeps every mistake, so both keyboards pay for their own corrections.
state.sprint.control('strict',state.c)
state.sprint.onResult=run=>{saveRun(run);showResults()}
state.practice=native||params.has('practice')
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
    // Between guided sentences the keyboard stays open.
    if(state.sprint?.phase==='result' && !state.drill)nativeField.blur()
    state.dirty();refresh()
  }
  nativeField.addEventListener('input',e=>readNative((e as InputEvent).isComposing))
  nativeField.addEventListener('compositionend',()=>readNative())
  nativeField.addEventListener('blur',()=>{if(state.sprint?.invalidate())state.dirty();entryLabel()})
}
state.onCheck=result=>{saveCheck(result);showCheck()}
function showCheck(){
  if(guided)return
  const last=wantCheck?loadCheck():undefined
  el('check-result').hidden=!last
  el('check-text').textContent=last?describe(last):''
}
/** One line says what this page is for. Every page but the first has a way back. */
function say(html:string){
  el('note').innerHTML=html
  el('back').hidden=!(guided||wantCheck||trace||native||params.has('practice'))
}
// These happen in the headset. Show only what to do, without a keyboard to try.
const headsetOnly=wantCheck||!!trace||(!!typing&&!native)
el('place').classList.toggle('alone',headsetOnly&&!trial)
say(trace?'<b>Recording is on.</b> Enter VR, repeat the problem, then exit to save it. Hand poses and timing stay on this device unless you save them. Don’t type anything private: the order of swipes can reveal it.':
  wantCheck?'<b>Check my gestures.</b> Put on the headset and select the green button. It asks for one thing at a time and then shows the result here.':
  native?'<b>System keyboard.</b> Select Start, then type the sentence.':
  params.has('practice')?'<b>Practise sentences.</b> Select Start and copy the sentence. In VR, open a palm outward to find Start.':
  'This is the keyboard as you see it in VR. Click it to try it, or put on your Quest and select <b>Enter VR</b>.')
showCheck()
el('check-copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('check-text').textContent??'');el('check-copy').textContent='Copied'}
  catch{el('check-copy').textContent='Select text';window.getSelection()?.selectAllChildren(el('check-text'))}
}
function showResults(){
  const text=state.practice&&!guided?report(loadRuns()):''
  el('results').hidden=!text
  el('results').textContent=text
}
showResults()
const hud=new Page(el<HTMLCanvasElement>('hud'),state)
const targets=el('targets'), surface=el('surface'), entry=el<HTMLButtonElement>('enter')
surface.hidden=headsetOnly&&!trial
// Only the regular online keyboard offers the movie. Keep the offline lab self-contained.
const movie=document.querySelector<HTMLDialogElement>('#movie')
if(movie&&!headsetOnly&&!guided&&!native&&!state.practice&&!trial){
  el('demo').hidden=false
  const video=movie.querySelector('video')!
  el('watch').onclick=()=>{
    movie.showModal()
    if(!video.src)video.src=video.dataset.src!
    // Some browsers require a second gesture on the native controls.
    void video.play().catch(()=>{})
  }
  movie.onclose=()=>video.pause()
  for(const link of document.querySelectorAll<HTMLAnchorElement>('.try-mode')){
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
      e.preventDefault()
      movie.close()
      // Try the same link in place so the current draft survives.
      if(state.skin==='hero')state.setSkin('calm')
      else{
        armSound()
        history.replaceState(null,'',link.href)
        state.skin='hero';state.onHero('suit');showSkin();state.dirty()
      }
      refresh()
      surface.scrollIntoView({block:'nearest'})
    }
  }
}
const guide=el<HTMLDialogElement>('guide'), issue=el<HTMLDialogElement>('issue'), more=el<HTMLDialogElement>('more'), log=el<HTMLDialogElement>('log')
let current=-1, shownTargets='', audio:AudioContext|undefined

function armSound(){
  if(!state.sound || !window.AudioContext) return
  try{
    audio??=new AudioContext()
    if(audio.state==='suspended')void audio.resume().catch(()=>{})
  }catch{audio=undefined}
}
state.onHero=(event,side)=>{
  if(state.sound&&audio&&audio.state!=='closed')heroSound(audio,event,side)
}
state.onSignal=(event:Signal,at=0,side)=>{
  if(!state.sound || !audio || audio.state!=='running')return
  const ctx=audio
  if(state.skin==='hero')return heroSound(ctx,event,side,at)
  // Turning climbs a scale, one note per option. The lowest note is "nothing".
  const turning=event==='turn', scale=[330,494,587,740,880,988,1175,1480]
  const tones=event==='finish'?[550,660,825]:[turning?scale[Math.min(at,scale.length-1)]:event==='key'?510:event==='erase'?245:690]
  tones.forEach((f,i)=>{
    const at=ctx.currentTime+i*.088
    const osc=ctx.createOscillator(), amp=ctx.createGain()
    osc.frequency.value=f
    if(!turning)osc.frequency.exponentialRampToValueAtTime(f*.78,at+.08)
    amp.gain.setValueAtTime(.0001,at)
    amp.gain.exponentialRampToValueAtTime(turning?.036:.068,at+.004)
    amp.gain.exponentialRampToValueAtTime(.0001,at+.095)
    osc.connect(amp);amp.connect(ctx.destination);osc.start(at);osc.stop(at+.1)
  })
}

function updateTargets(){
  const key=hud.height+hud.hits.map(t=>[t.id,t.label,Math.round(t.x),Math.round(t.y)].join('|')).join(';')
  if(key===shownTargets)return
  shownTargets=key
  const active=(document.activeElement as HTMLElement)?.dataset?.action
  const buttons=hud.hits.map(t=>{
    const button=document.createElement('button')
    button.type='button'
    button.dataset.action=t.id
    button.setAttribute('aria-label',t.label)
    button.style.cssText='left:'+t.x/hud.width*100+'%;top:'+t.y/hud.height*100+'%;width:'+t.w/hud.width*100+'%;height:'+t.h/hud.height*100+'%'
    return button
  })
  targets.replaceChildren(...buttons)
  if(active) buttons.find(b=>b.dataset.action===active)?.focus({preventScroll:true})
}
function refresh(){
  if(state.xr || current===state.changes)return
  current=state.changes
  hud.fit()
  surface.style.setProperty('--shape',String(hud.width/hud.height))
  hud.draw()
  updateTargets()
  const output=el('text')
  const value=state.c.display
  if(output.textContent!==value)output.textContent=value
}
let lastPreview=0
function screenLoop(){
  if(!state.xr&&!movie?.open){
    const now=performance.now()
    state.tick(now)
    if(state.skin==='hero'&&current===state.changes&&now-lastPreview>=32&&!document.hidden&&!native&&!state.drill?.done){
      lastPreview=now;hud.draw()
    }else refresh()
  }
  requestAnimationFrame(screenLoop)
}
const resize=()=>{
  hud.small=surface.clientWidth<540
  hud.resize(Math.max(1.35,Math.min(2,surface.clientWidth/hud.width*devicePixelRatio)))
  refresh()
}
new ResizeObserver(resize).observe(surface)
resize()
screenLoop()
document.fonts.ready.then(()=>{hud.loaded=true;state.dirty();refresh()})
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
const short:Record<string,string>={w:'left7',a:'left5',s:'left8',d:'left6',' ':'left9',
  arrowup:'right7',arrowdown:'right8',arrowleft:'right5',arrowright:'right6',backspace:'right9',enter:'right0'}
document.addEventListener('visibilitychange',()=>{if(document.hidden && !state.xr && state.sprint?.invalidate())state.dirty()})
window.addEventListener('keydown',e=>{
  if(native||document.querySelector('dialog[open]')||state.xr||e.ctrlKey||e.altKey||e.metaKey)return
  const id=short[e.key.toLowerCase()]??(signs.includes(e.key)?'sign:'+e.key:e.key==='Escape'?'close-ring':undefined)
  if(!id || (/^( |Enter)$/.test(e.key) && document.activeElement?.matches('button:focus-visible')))return
  e.preventDefault()
  if(!e.repeat){armSound();state.desktop(id);refresh()}
})
el('sound').onclick=()=>{
  state.sound=!state.sound
  el('sound').setAttribute('aria-pressed',String(state.sound))
  el('sound').textContent=state.sound?'On':'Off'
  armSound()
  state.onSignal('click')
}
el('help').onclick=()=>guide.showModal()
el('menu').onclick=()=>more.showModal()
function showSkin(){
  const hero=state.skin==='hero', button=el('skin')
  if(movie){
    for(const link of document.querySelectorAll<HTMLAnchorElement>('.try-mode')){
      link.textContent=hero?'Use Calm mode':'Try Superhero mode'
      link.href=hero?'./':'?hero'
    }
    if(!hero&&new URLSearchParams(location.search).has('hero')){
      const url=new URL(location.href);url.searchParams.delete('hero')
      history.replaceState(null,'',url)
    }
  }
  button.setAttribute('aria-pressed',String(hero))
  button.title=hero?'Superhero mode is on. It is more fun in VR.':'What does this do?'
}
el('skin').onclick=()=>{armSound();state.setSkin(state.skin==='hero'?'calm':'hero');state.onSignal('click')}
showSkin()
function showWords(){
  const {own}=state.c
  el('own-words').hidden=!own.length
  el('own-count').textContent=own.length===1?'1 word':own.length+' words'
}
el('forget').onclick=()=>{state.c.own=[];state.c.revision++;keep('twint9-words-v1','[]');showWords();state.dirty()}
showWords()
for(const dlg of [guide,issue,log,more])dlg.addEventListener('click',e=>{
  const rect=dlg.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close()
})
const url=window.location.origin+window.location.pathname+(trial?'':window.location.search)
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
/** Start or go on with one half of the speed test. */
function startDrill(){
  if(state.drill && !state.drill.done)return
  const next=nextStep(loadSpeed(box))
  if(next.kind!=='type')return
  const drill=state.drill=new Drill(state.sprint!,state.c,next)
  state.practice=true
  drill.onStart=()=>{nativeField.value=''}
  drill.onTime=(sentence,ms)=>saveTime(drill.keyboard,sentence,ms,box)
  drill.onDone=()=>state.xr?state.exit():location.reload()
  state.dirty()
}
if(native && typing)startDrill()
/** One question at a time takes the place of the keyboard. */
function ask(text:string,options:Record<string,string>,save:(value:string)=>void){
  el('ask').hidden=false
  el('surface').hidden=entry.hidden=el('place').hidden=el('check-result').hidden=true
  el('ask-text').textContent=text
  el('ask-buttons').replaceChildren(...Object.entries(options).map(([value,label])=>{
    const button=document.createElement('button')
    button.className='primary';button.textContent=label
    button.onclick=()=>{save(value);location.reload()}
    return button
  }))
}
function showGuide(){
  if(!guided||!step)return
  if(step.kind==='ask'){ask(questions[step.question],answers,value=>saveAnswer(step.question,value as Answer,box));return}
  const before=layout==='hands'?earlier():null
  const text=[describeSpeed(loadSpeed(box)),before?'With the design before this one: TwinT9 '+before.toFixed(1)+' words per minute.':''].filter(Boolean).join('\n')
  el('check-result').hidden=!text
  el('check-text').textContent=text
  if(step.kind==='done'){say('<b>The speed test is finished.</b> Thank you.');return}
  const {session,keyboard,half}=step, first=half===1, system=keyboard==='system'
  say('<b>Speed test, session '+session+' of at most '+SESSIONS+'. '+(first?'First':'Now')+(system?' the Quest keyboard, on this page.':' TwinT9, in VR.')+'</b> '+
    (system?'Use your hands, not controllers. Select the green button, then type each sentence as it appears. ':'Select the green button. Each sentence starts by itself. ')+
    (first?sentences.length+' short sentences here, then the same ones with the other keyboard. About 10 minutes in all.':'The same '+sentences.length+' sentences as before.')+
    (session===1&&!system?' Expect to be slow the first time.':'')+(session>1&&first?' Another day is best.':''))
}
showGuide()
function entryLabel(){
  entry.classList.toggle('flat',!!typing&&native)
  if(typing){
    const begun=state.drill?.started || typing.left.length<sentences.length
    entry.querySelector('span')!.textContent=begun?'Continue':'Start typing'
    return
  }
  entry.querySelector('span')!.textContent=!wantCheck?'Enter VR':loadCheck()?'Repeat check':'Start check'
}
entryLabel()
function restore(){
  if(native)nativeSetup(false)
  entry.disabled=false
  // One step is done. Load the page for the next one.
  if(guided&&state.drill?.done){
    const next=()=>location.reload()
    if(!trace?.frames){next();return}
    log.addEventListener('close',next,{once:true})
  }
  entryLabel()
  showCheck()
  showGuide()
  refresh()
  showLog()
}
entry.onclick=async()=>{
  if(state.xr)return
  armSound()
  if(native && typing){
    if(state.sprint!.phase==='ready' && state.nativeStart!())state.drill!.start?.()
    return
  }
  if(typing)startDrill()
  if(state.check?.phase==='result')state.check=undefined
  // A check that was left early goes on where it stopped.
  if(!state.check && wantCheck)state.startCheck()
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
if(import.meta.env.DEV && trial && !native && step?.kind!=='ask'){
  import('../tests/trial.js').then(m=>m.prepare(state,entry))
}
