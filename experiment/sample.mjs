import {Trace} from '../src/trace.ts'
import fs from 'node:fs'
const t=new Trace()
t.begin({synthetic:true,build:'Original',frameRate:90})
const events=[[52,'left','swipe','left'],[94,'right','swipe','up'],[126,'left','swipe','right'],[202,'right','choice','2'],[206,'right','dropped','after pinch 44 ms'],[262,'left','swipe','tap'],[323,'right','late swipe','down'],[421,'left','short pinch',''],[520,'left','choice','1'],[548,'right','refused',''],[686,'left','swipe','up'],[710,'right','swipe','down']]
for(let i=0;i<800;i++){
 const hand=left=>{
  const j=left?i-447:i-145,dial=j>=0&&j<(left?73:57),lost=!left&&i>564&&i<592
  return {mode:lost?'lost':dial?'choosing':'typing',buttons:dial?1:0,evidence:lost?null:{facing:.1+.04*Math.cos(i/25),gap:dial?.08:.5,index:.9,middle:.7,thumb:.1},turn:dial?(left?18:28)*Math.sin(j*.025):undefined}
 }
 t.tick(1000*i/90+(i>538?32:0))
 for(const [j,s,k,d] of events)if(j===i)t.event(s,k,d)
 t.frame(1.3+.3*Math.sin(i/7),i%4===0,{left:hand(true),right:hand(false)})
}
fs.writeFileSync('experiment/Synthetic-trace.json',t.export())
