// Vite development-only. Exercise the actual WebXR input, frame loop, ray
// intersection and reducer. No state mutation or synthetic DOM clicks here.
import { XRDevice, metaQuest3 } from 'iwer'
import { Mesh, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { Hud, W, H } from '../src/hud.ts'
import { panelWidth, pinPanel } from '../src/xr.ts'
import { bindings, marks, signs } from '../src/composer.ts'
import { prompts } from '../src/check.ts'

export async function prepare(s,entry){
  const d=new XRDevice(metaQuest3,{stereoEnabled:false})
  d.installRuntime({forceInstall:true})
  d.primaryInputMode='hand'
  const up=new Vector3(0,1,0), forward=new Vector3(0,0,-1), radians=v=>v*Math.PI/180
  const heading=new Quaternion()
  // Place a hand relative to the wearer, so turning the body carries it along.
  function place(side,poseId,offset,turn=new Quaternion()){
    const hand=d.hands[side], p=offset.clone().applyQuaternion(heading), q=heading.clone().multiply(turn)
    hand.poseId=poseId
    hand.position.set(d.position.x+p.x,d.position.y+p.y,d.position.z+p.z)
    hand.quaternion.set(q.x,q.y,q.z,q.w)
  }
  /** The typing pose, turned inward by some degrees. */
  const rest=(side,turn=0)=>place(side,'microgesture',new Vector3(side==='left'?-.22:.22,-.184,-.42),new Quaternion().setFromAxisAngle(new Vector3(0,0,1),radians(side==='left'?-turn:turn)))
  function face(degrees){
    heading.setFromAxisAngle(up,radians(degrees))
    d.quaternion.set(heading.x,heading.y,heading.z,heading.w)
    rest('left');rest('right')
  }
  face(0)
  // For taking pictures from the outside.
  window.simulation={device:d,state:s}
  const report=document.createElement('pre')
  report.id='trial'
  report.style.cssText='position:fixed;left:8px;top:8px;color:white;background:#091324cf;padding:8px;z-index:2147483647;font-size:12px;max-width:95vw;white-space:pre-wrap;pointer-events:none'
  document.body.append(report)
  const log=m=>{report.textContent+=m+'\n'}
  log('IWER Quest 3 / Start simulation to exercise both hands')
  entry.querySelector('span').textContent='Start simulation'
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  async function wait(ok,why){
    const start=performance.now()
    while(!ok()) {
      if(!s.xr)throw Error('VR closed while waiting for '+why)
      if(performance.now()-start>11000)throw Error(why+' '+JSON.stringify([s.mode,s.info,s.hover,s.last,s.c.display]))
      await pause(20)
    }
  }
  const swipe=(hand,gesture)=>d.remote.dispatch('microgesture',{device:'hand-'+hand,gesture})
  /** Enter a word by its groups. */
  async function type(word){
    for(const l of word.toUpperCase()){
      const key=Object.keys(bindings.alphabets.en).find(k=>bindings.alphabets.en[k].includes(l))
      const item=bindings.typing.find(t=>t.left===key||t.right===key)
      await swipe(item.left===key?'left':'right',item.gesture)
    }
  }
  // Fingers close over about a fifth of a second, as real ones do.
  async function pinch(side,done,why){
    for(let v=.1;v<1;v+=.1){d.hands[side].updatePinchValue(v);await pause(20)}
    d.hands[side].updatePinchValue(1)
    await wait(done,why)
    await pause(120)
    d.hands[side].updatePinchValue(0)
    await wait(()=>d.hands[side].pinchValue===0,'release')
    await pause(150)
  }
  /** Hold a pinch, turn to an option (0 is the first), and let go. */
  async function choose(side,slot){
    // The first four lie inward. The symbols of the left hand follow outward. The simulated wrist reads about a tenth low.
    const out=side==='left'?slot-marks.length:-1, goal=out<0?17+10*slot:-(16.5+7.7*out)
    for(let v=.1;v<1;v+=.1){d.hands[side].updatePinchValue(v);await pause(16)}
    d.hands[side].updatePinchValue(1)
    await wait(()=>s.dial[side]?.sure,'the ring')
    for(let i=1;i<=10;i++){rest(side,goal*i/10);await pause(16)}
    await wait(()=>s.dial[side]?.slot===slot,'option '+(slot+1))
    await pause(150)
    d.hands[side].updatePinchValue(0)
    await wait(()=>!s.dial[side],'letting go')
    rest(side)
    await wait(()=>s.mode[side]==='typing','the hand back')
    await pause(60)
  }
  // Point the hand's forward axis at one control on the pinned panel.
  function aim(side,id){
    const hud=new Hud(document.createElement('canvas'),s)
    hud.draw()
    const hit=hud.hits.find(h=>h.id===id), panel=new Mesh(new PlaneGeometry(1,1)), eye=new Vector3(d.position.x,d.position.y,d.position.z)
    pinPanel(panel,eye,new Quaternion(),bindings.hudDistanceMetres)
    const target=panel.localToWorld(new Vector3(((hit.x+hit.w/2)/W-.5)*panelWidth,(.5-(hit.y+hit.h/2)/H)*panelWidth*H/W,0))
    const from=new Vector3(side==='left'?-.155:.155,-.255,-.42)
    place(side,'open',from,new Quaternion().setFromUnitVectors(forward,target.sub(eye).sub(from).normalize()))
  }
  async function run(){
    await wait(()=>s.xr && s.mode.left==='typing'&&s.mode.right==='typing','two typing hands')
    log('Hands active: '+s.info.left+' / '+s.info.right)
    await type('come')
    await wait(()=>s.c.draft==='Come','first word')
    await swipe('left','tap')
    await wait(()=>s.c.text==='Come ','accepted word')
    log('PASS swipes and tap / "Come "')
    // Look around. The text must stay where it is and nothing may be entered.
    for(const turn of [15,30,45,30,15,0]){face(turn);await pause(60)}
    if(s.c.display!=='Come ')throw Error('Looking around typed '+s.c.display)
    await wait(()=>s.mode.left==='typing'&&s.mode.right==='typing','hands back')
    await pause(150)
    log('PASS looking around types nothing')
    await type('home')
    await wait(()=>s.c.draft==='good','first choice')
    await pause(200)
    await pinch('right',()=>s.dial.right?.sure,'a pinch without a turn')
    if(s.c.display!=='Come good')throw Error('A pinch alone typed '+s.c.display)
    log('PASS a pinch alone types nothing')
    await wait(()=>s.mode.right==='typing','right hand back')
    await choose('right',1)
    await wait(()=>s.c.text==='Come home ','second word by a turn')
    log('PASS right pinch, turn, let go / home')
    await swipe('right','tap')
    await wait(()=>s.c.tokens.length===4 && s.c.text==='Come ','reopened word')
    log('PASS Delete takes the choice back')
    await choose('right',1)
    await choose('left',2)
    await wait(()=>s.c.text==='Come home? ','question mark by a turn')
    log('PASS left pinch, turn, let go / question mark')
    await type('im')
    await pause(250)
    await choose('right',s.c.matches.indexOf("I'm"))
    await wait(()=>s.c.text==="Come home? I'm ",'I’m without an apostrophe')
    await choose('left',signs.indexOf('('))
    await wait(()=>s.c.text==="Come home? I'm (",'a bracket by an outward turn')
    log("PASS I'm, and an outward turn / (")
    aim('right','mode:123')
    await wait(()=>s.mode.right==='pointing' && s.hover.right==='mode:123','ray on 123')
    await pinch('right',()=>s.board==='123','digits by ray')
    aim('right','char:7')
    await wait(()=>s.hover.right==='char:7','ray on 7')
    await pinch('right',()=>s.c.text==="Come home? I'm (7",'digit by ray')
    log('PASS palm out and ray / 7')
    log('Trial passed')
    // With ?trial&trace, leave VR so the page shows the session log.
    if(new URLSearchParams(location.search).has('trace'))s.exit()
  }
  /** Follow the guided check, with three wrong answers on the left hand. It must say Not yet. */
  async function check(){
    await wait(()=>s.xr && s.check?.phase==='lead','the check to start by itself')
    log('PASS check starts without a button')
    const c=s.check
    for(let shown=-1;c.phase!=='result';){
      if(c.phase!=='run' || c.done || c.index===shown){await pause(20);continue}
      const {side,thumb,slot}=prompts[shown=c.index]
      if([4,6,10].includes(shown)){
        await swipe(side,'swipe-left')
        await wait(()=>c.slip,'the wrong answer to be seen')
      }
      if(thumb)await swipe(side,{tap:'tap',left:'swipe-left',right:'swipe-right',forward:'swipe-forward',backward:'swipe-backward'}[thumb])
      else await choose(side,slot)
      await wait(()=>c.done||c.index!==shown||c.phase==='result','an answer to prompt '+(shown+1))
      if(shown===2||shown===3||shown===16)log('PASS '+side+' '+(thumb??'choice'))
    }
    log('Result '+c.result.verdict)
    await pause(300)
    aim('left','exit')
    await wait(()=>s.hover.left==='exit','ray on Exit VR')
    log('Trial passed')
    await pause(400)
    pinch('left',()=>!s.xr,'exit').catch(()=>{})
  }
  /** The TwinT9 half of a speed session: type one sentence, skip one, and be sent back to the page. */
  async function speed(){
    const c=s.c, same=w=>c.shown.toLowerCase()===w
    await wait(()=>s.xr && s.sprint.phase==='running','the sentence to start by itself')
    log('PASS sentence starts without a button')
    for(const word of s.sprint.target.toLowerCase().match(/\p{L}+/gu)){
      await type(word)
      await wait(()=>c.tokens.length===word.length,'letters of '+word)
      const slot=c.matches.findIndex(m=>m.toLowerCase()===word)
      if(slot<0)throw Error('No '+word+' in '+c.matches)
      if(same(word))await swipe('left','tap')
      else await choose('right',slot)
      await wait(()=>!c.tokens.length,'accepted '+word)
    }
    await pause(150)
    await choose('left',marks.indexOf(s.sprint.target.at(-1)))
    await wait(()=>s.sprint.phase==='result','the end of the sentence')
    log('PASS typed / '+c.text)
    await wait(()=>s.sprint.phase==='countdown'||s.sprint.phase==='running','the next sentence by itself')
    aim('right','drill:skip')
    await wait(()=>s.hover.right==='drill:skip','ray on Skip sentence')
    await pinch('right',()=>s.drill.done,'skip')
    log('Trial passed')
  }
  const trials={check,speed,none:async()=>{}}
  entry.addEventListener('click',()=>(trials[new URLSearchParams(location.search).get('trial')]??run)().catch(e=>log('FAIL '+e.message)),{once:true})
}
