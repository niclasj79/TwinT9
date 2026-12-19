// Vite development-only. Exercise the actual WebXR input, frame loop, ray
// intersection and reducer. No state mutation or synthetic DOM clicks here.
import { XRDevice, metaQuest3 } from 'iwer'

export async function prepare(s,entry){
  const d=new XRDevice(metaQuest3,{stereoEnabled:false})
  d.installRuntime({forceInstall:true})
  d.primaryInputMode='hand'
  function pose(side,pointing,targetX=549){
    const hand=d.hands[side]
    hand.poseId=pointing?'open':'microgesture'
    const x=pointing ? (targetX-500)*.000675 : side==='left' ? -.22 : .22
    hand.position.set(d.position.x+x,d.position.y-(pointing?.2403:.184),d.position.z-.42)
    hand.quaternion.set(0,0,0,1)
  }
  pose('left',false); pose('right',false)
  const report=document.createElement('pre')
  report.style.cssText='position:fixed;left:8px;top:8px;color:white;background:#091324cf;padding:8px;z-index:2147483647;font-size:12px;max-width:95vw;white-space:pre-wrap;pointer-events:none'
  document.body.append(report)
  const log=m=>{report.textContent+=m+'\n'}
  log('IWER Quest 3 / Start simulation to exercise both hands')
  entry.querySelector('span').textContent='Start simulation'
  async function wait(ok,why){
    const start=performance.now()
    while(!ok()) {
      if(performance.now()-start>11000)throw Error(why+' '+JSON.stringify([s.mode,s.info,s.hover,s.last,s.c.display]))
      await new Promise(resolve=>setTimeout(resolve,30))
    }
  }
  async function run(){
    await wait(()=>s.xr && s.mode.left==='typing'&&s.mode.right==='typing','two typing hands')
    log('Hands active: '+s.info.left+' / '+s.info.right)
    const swipe=(hand,gesture)=>d.remote.dispatch('microgesture',{device:'hand-'+hand,gesture})
    for(const side of ['right','left']){
      if(side==='left') {
        for(let i=0;i<9;i++)await swipe('right','tap')
        await wait(()=>s.c.display==='','delete phrase')
      }
      await swipe('left','swipe-left')
      await swipe('right','swipe-forward')
      await swipe('left','swipe-right')
      await wait(()=>s.c.draft==='Hej','first word')
      pose(side,true)
      await wait(()=>s.hover[side]==='char:,' && s.mode[side]==='pointing','aim at comma')
      log(side+' ray on comma. Other hand '+s.mode[side==='left'?'right':'left'])
      d.hands[side].updatePinchValue(1)
      await wait(()=>s.c.text==='Hej, ','pinch')
      await new Promise(r=>setTimeout(r,160))
      d.hands[side].updatePinchValue(0)
      await wait(()=>d.hands[side].pinchValue===0,'release')
      pose(side,true,667)
      await wait(()=>s.hover[side]==='char:å','aim at Å')
      d.hands[side].updatePinchValue(1)
      await wait(()=>s.step===5,'pinch Å')
      d.hands[side].updatePinchValue(0)
      await wait(()=>d.hands[side].pinchValue===0,'release Å')
      pose(side,false)
      await wait(()=>s.mode[side]==='typing','resume')
      await swipe('left','swipe-backward')
      await swipe('left','swipe-forward')
      await swipe('left','tap')
      await wait(()=>s.c.text==='Hej, Åsa '&&s.step===8,'completion')
      log('PASS '+side+' pinch / '+JSON.stringify(s.c.text))
    }
    log('Both trials passed')
  }
  entry.addEventListener('click',()=>run().catch(e=>log('FAIL '+e.message)),{once:true})
}
