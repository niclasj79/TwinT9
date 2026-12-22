// Vite development-only. Exercise the actual WebXR input, frame loop, ray
// intersection and reducer. No state mutation or synthetic DOM clicks here.
import { XRDevice, metaQuest3 } from 'iwer'
import { Quaternion, Vector3 } from 'three'
import { Hud } from '../src/hud.ts'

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
  const rest=(side,roll=0)=>place(side,'microgesture',new Vector3(side==='left'?-.22:.22,-.184,-.42),
    new Quaternion().setFromAxisAngle(forward,radians(side==='left'?roll:-roll)))
  function face(degrees){
    heading.setFromAxisAngle(up,radians(degrees))
    d.quaternion.set(heading.x,heading.y,heading.z,heading.w)
    rest('left');rest('right')
  }
  face(0)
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
  async function rollTo(side,id){
    for(let roll=0;roll<=42 && s.hover[side]!==id;roll+=.75){rest(side,roll);await pause(60)}
    await wait(()=>s.hover[side]===id,side+' wrist to reach '+id)
  }
  async function pinch(side,done,why){
    d.hands[side].updatePinchValue(1)
    await wait(done,why)
    await pause(120)
    d.hands[side].updatePinchValue(0)
    await wait(()=>d.hands[side].pinchValue===0,'release')
  }
  // Point the hand's forward axis at one control on the integrated left panel.
  function aim(side,id){
    const hud=new Hud(document.createElement('canvas'),s,true)
    hud.draw()
    const hit=hud.hits.find(h=>h.id===id)
    const target=new Vector3(-.201+((hit.x+hit.w/2)/480-.5)*.324,(.5-(hit.y+hit.h/2)/930)*.324*930/480,-.9)
    const from=new Vector3(side==='left'?-.155:.155,-.255,-.56)
    place(side,'open',from,new Quaternion().setFromUnitVectors(forward,target.sub(from).normalize()))
  }
  async function run(){
    await wait(()=>s.xr && s.mode.left==='typing'&&s.mode.right==='typing','two typing hands')
    log('Hands active: '+s.info.left+' / '+s.info.right)
    await swipe('right','swipe-left')
    await swipe('left','swipe-forward')
    await swipe('right','swipe-forward')
    await swipe('right','swipe-forward')
    await swipe('left','swipe-backward')
    await wait(()=>s.c.draft==='Hello','first word')
    await swipe('left','tap')
    await wait(()=>s.c.text==='Hello ','accepted word')
    log('PASS swipes and tap / "Hello "')
    await pause(400)
    await rollTo('left','char:,')
    await pinch('left',()=>s.c.text==='Hello, ','comma by left wrist')
    log('PASS left wrist roll / comma')
    rest('left')
    await wait(()=>!s.hover.left,'left strip to close')
    for(let turn=0;turn<=45;turn+=3){
      face(turn)
      await pause(30)
      if(s.hover.left||s.hover.right)throw Error('A body turn selected '+JSON.stringify(s.hover)+' at '+turn+' degrees')
    }
    await swipe('right','swipe-left')
    await swipe('left','swipe-backward')
    await swipe('left','swipe-backward')
    await swipe('left','swipe-forward')
    await wait(()=>s.c.matches.includes('home'),'suggestions')
    await pause(400)
    await rollTo('right','word:home')
    await pinch('right',()=>s.c.text==='Hello, home ','word by right wrist')
    log('PASS 45 degree body turn, then right wrist roll / home')
    rest('right')
    await pause(400)
    aim('right','mode:123')
    await wait(()=>s.mode.right==='pointing' && s.hover.right==='mode:123','ray on 123')
    await pinch('right',()=>s.board==='123','digits by ray')
    log('PASS reach and ray / 123')
    log('Trial passed')
    // With ?trial&trace, leave VR so the page shows the session log.
    if(new URLSearchParams(location.search).has('trace'))s.exit()
  }
  entry.addEventListener('click',()=>run().catch(e=>log('FAIL '+e.message)),{once:true})
}
