import * as T from 'three'
import type { Side } from './composer.ts'
import { paper, typeface } from './hud.ts'
import { offer } from './offer.ts'
import { around, circle, GOLD, ICE, picture, spot, TECH } from './light.ts'
import { body, CARD_W, LOW, plan, PX, screen, split, TEXT, TOP, W } from './look.ts'
import type { Labels, Look } from './look.ts'
import { colors } from './session.ts'

// The superhero look, an easter egg. The letters are a machine: four plates, a core and a rail.
// A held pinch breaks it apart into a ring of molten gold. Lengths are millimetres.
const radians=Math.PI/180, FIRE='#ff8b25', BRIGHT='#fff2bc'
const metal=(g:CanvasRenderingContext2D,x:number,y:number,inks:string[])=>{
  const grad=g.createLinearGradient(-x,-y,x,y)
  inks.forEach((c,i)=>grad.addColorStop(i/(inks.length-1),c))
  return grad
}
const enamel=['#530914','#ff6141','#ae0c15','#540819','#f93426','#810a14','#39060f']
const brass=['#a95312','#ffdd8f','#824010','#fff2c0','#efac46','#894418','#fff1ad']
const steel=['#b8d5ed','#3e5164','#101d32','#c0d8dd','#455466','#1f2936']

/** A plate with cut outer corners, centred on an angle. */
function plate(g:CanvasRenderingContext2D,a:number,r0:number,r1:number,half:number,corner:number){
  const c=corner/r1
  g.beginPath();g.arc(0,0,r0,a+half,a-half,true)
  g.lineTo(Math.cos(a-half)*(r1-corner),Math.sin(a-half)*(r1-corner));g.arc(0,0,r1,a-half+c,a+half-c)
  g.lineTo(Math.cos(a+half)*(r1-corner),Math.sin(a+half)*(r1-corner));g.closePath()
}
/** Everything with writing. It changes with the language, and for each letter while spelling. */
function letters(g:CanvasRenderingContext2D,side:Side,labels:Labels){
  const color=colors[side], left=side==='left'
  const text=(label:string,x:number,y:number,size:number,ink:string)=>{
    g.font='760 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x,y)
  }
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W*PX,(TOP+LOW)*PX)
  g.setTransform(PX,0,0,PX,W/2*PX,TOP*PX);g.lineJoin='round';g.lineCap='butt'
  for(const [button,degrees] of plan){
    const a=-degrees*radians, dx=Math.round(Math.cos(a)), dy=Math.round(Math.sin(a)), label=labels[button]??''
    plate(g,a,31.7,58.8,.703,5)
    g.fillStyle=metal(g,19,51,enamel);g.fill()
    g.strokeStyle=metal(g,44,21,brass);g.lineWidth=.94;g.stroke()
    plate(g,a,34.8,54.8,.6,4)
    g.lineWidth=1.1;g.strokeStyle=metal(g,35,38,steel);g.stroke()
    const glass=g.createRadialGradient(0,0,32,0,0,57)
    glass.addColorStop(0,'#060f1b');glass.addColorStop(1,'#102638');g.fillStyle=glass;g.fill()
    // Machined cells, faint enough to read over.
    g.save();g.clip();g.strokeStyle=TECH+'1c';g.lineWidth=.35;g.beginPath()
    for(let i=-9;i<10;i++)for(let k=-9;k<10;k++){
      const x=i*7.4+(k%2?3.7:0), y=k*6.4
      for(let n=0;n<=6;n++){const t=(n*60+30)*radians;n?g.lineTo(x+4*Math.cos(t),y+4*Math.sin(t)):g.moveTo(x+4*Math.cos(t),y+4*Math.sin(t))}
    }
    g.stroke();g.restore()
    plate(g,a,35,54.5,.595,4);g.lineWidth=.42;g.strokeStyle=TECH+'95';g.stroke()
    for(const dir of [-1,1])for(let n=0;n<3;n++){
      const b=a+dir*(.47+n*.068)
      g.strokeStyle=GOLD;g.lineWidth=1.3;g.beginPath();g.arc(0,0,56,b-.019,b+.019);g.stroke()
    }
    // The hand's own color on the outer edge, and two rivets of gold.
    g.save();g.shadowColor=color;g.shadowBlur=9;g.lineWidth=1.1;g.strokeStyle=color;g.beginPath();g.arc(0,0,57.2,a-.4,a+.4);g.stroke();g.restore()
    g.lineWidth=1.1;g.strokeStyle=GOLD;for(const m of [-.55,.55]){g.beginPath();g.arc(0,0,34.6,a+m-.035,a+m+.035);g.stroke()}
    const lines=dx?split(label):[label], r=45, big=label.length===1
    lines.forEach((line,i)=>text(line,dx*r,dy*r+(i-(lines.length-1)/2)*10+.4,big?17:dx?9.4:11.2,paper))
  }
  const plasma=g.createRadialGradient(0,0,0,0,0,18.5)
  for(const [at,ink] of [[0,'#072946'],[.56,'#044e81'],[.75,'#14d7ff'],[.81,'#ffffff'],[.91,ICE],[1,'#00aaff']] as const)plasma.addColorStop(at,ink)
  g.fillStyle=plasma;g.beginPath();g.arc(0,0,18.5,0,7);g.fill()
  g.strokeStyle=ICE;circle(g,15.4,1.3)
  g.strokeStyle=color;circle(g,17.8,.6)
  if(labels[9])text(labels[9],0,.8,19,paper)
  offer(g,left,{fill:'#04121ff4',line:FIRE+'cf',icon:BRIGHT,round:0})
}

const arc=(g:CanvasRenderingContext2D,r:number,from:number,to:number,w:number)=>{g.lineWidth=w;g.beginPath();g.arc(0,0,r,from*radians,to*radians);g.stroke()}
const wheel=()=>({
    // Open at the bottom, where the pinch label is.
    rail:picture(150,1024,g=>{
      g.lineCap='butt'
      arc(g,64.4,-232,52,.7);arc(g,69.6,-232,52,.35)
      for(let d=-230;d<=50;d+=5){
        const main=(d+270)%45===0, a=d*radians
        g.lineWidth=main?1.1:.4;g.strokeStyle=main?ICE:TECH
        g.beginPath();g.moveTo(Math.cos(a)*65,Math.sin(a)*65);g.lineTo(Math.cos(a)*(main?71.5:67),Math.sin(a)*(main?71.5:67));g.stroke()
      }
      g.strokeStyle=GOLD;g.shadowColor=GOLD
      for(const d of [-135,-45]){arc(g,67.6,d-7,d-1.5,2.4);arc(g,67.6,d+1.5,d+7,2.4)}
    },TECH),
    sweep:picture(150,768,g=>{
      g.lineCap='butt';arc(g,60.6,0,360,.3)
      for(const d of [0,180]){arc(g,60.6,d,d+58,1.5);arc(g,60.6,d+62,d+66,1.5);arc(g,60.6,d+70,d+72,1.5)}
    },TECH),
    // A bracket that slides along the rail to the last swipe.
    mark:picture(150,768,g=>{
      g.lineCap='butt';g.strokeStyle=ICE
      arc(g,60.4,-104,-76,1.6);for(const d of [-104,-76]){const a=d*radians;g.lineWidth=1.6;g.beginPath();g.moveTo(Math.cos(a)*61,Math.sin(a)*61);g.lineTo(Math.cos(a)*54,Math.sin(a)*54);g.stroke()}
      g.fillStyle=GOLD;g.shadowColor=GOLD;g.beginPath();g.moveTo(-2.4,-59);g.lineTo(2.4,-59);g.lineTo(0,-55);g.closePath();g.fill()
    },TECH),
    coil:picture(64,512,g=>{
      g.lineCap='butt'
      around(g,12,()=>{
        g.fillStyle=TECH;g.beginPath();g.arc(0,0,26.2,-Math.PI/2-.2,-Math.PI/2+.2);g.arc(0,0,20.4,-Math.PI/2+.17,-Math.PI/2-.17,true);g.closePath();g.fill()
        g.strokeStyle=ICE;arc(g,23.3,-98,-82,1.5)
      })
    },TECH),
    turbine:picture(64,512,g=>{
      circle(g,29.6,.5);g.lineCap='butt'
      around(g,24,i=>{g.strokeStyle=i%4?ICE:GOLD;arc(g,28,-95,-87,i%4?.8:2.2)})
      around(g,3,()=>{arc(g,29.6,-108,-72,1.7);g.lineWidth=.6;g.beginPath();g.moveTo(-1.6,-28.6);g.lineTo(0,-26.8);g.lineTo(1.6,-28.6);g.stroke()})
    },TECH),
    bolt:picture(50,384,g=>{
      const fill=g.createLinearGradient(0,22,0,-20);fill.addColorStop(0,TECH+'00');fill.addColorStop(1,ICE);g.fillStyle=fill
      g.beginPath();g.moveTo(-1.3,22);g.lineTo(-4.4,-12);g.lineTo(0,-20);g.lineTo(4.4,-12);g.lineTo(1.3,22);g.closePath();g.fill()
      g.lineWidth=1.3;g.strokeStyle=ICE;for(const x of [-1,1]){g.beginPath();g.moveTo(x*9,-1);g.lineTo(x*9,-11);g.lineTo(x*5.5,-15.5);g.stroke()}
    },TECH),
    shock:picture(120,768,g=>{circle(g,46,1.7);circle(g,42.5,.5);around(g,36,()=>{g.lineWidth=.5;g.beginPath();g.moveTo(0,-47.5);g.lineTo(0,-50);g.stroke()})},TECH),
    band:picture(112,768,g=>{
      g.lineCap='butt';circle(g,42.6,.4)
      around(g,6,i=>{arc(g,48,-114,-70,5.6);g.strokeStyle='#04121f';arc(g,48,-112.5,-71.5,3.4);g.strokeStyle=i%3?ICE:GOLD;arc(g,48,-95,-89,2.2);g.strokeStyle=TECH})
    },TECH)
})
/** Moons, dots, waves and diamonds. None may look like a letter on a keyboard. */
function sign(g:CanvasRenderingContext2D,i:number){
  g.lineWidth=.8;g.beginPath()
  if(i%5===0){g.arc(0,0,3.2,.62*Math.PI,2.38*Math.PI);g.arc(0,2.2,3.1,1.9*Math.PI,1.1*Math.PI,true);g.stroke()}
  else if(i%5===1){for(const x of [-2.9,0,2.9]){g.moveTo(x+.75,0);g.arc(x,0,.75,0,2*Math.PI)}g.fill()}
  else if(i%5===2){g.moveTo(0,-3.4);g.lineTo(2.6,0);g.lineTo(0,3.4);g.lineTo(-2.6,0);g.closePath();g.stroke();g.beginPath();g.arc(0,0,.8,0,2*Math.PI);g.fill()}
  else if(i%5===3){for(const y of [-1.7,1.7]){g.moveTo(-3.8,y);g.quadraticCurveTo(-1.9,y-2,0,y);g.quadraticCurveTo(1.9,y+2,3.8,y)}g.stroke()}
  else{g.arc(0,0,3.2,0,2*Math.PI);g.stroke();g.beginPath();g.arc(0,0,1.3,0,2*Math.PI);g.fill()}
}
// Neutral ink lets the same contours go from ion blue to orange without baking two maps.
const sigil=(size:number,res:number,paint:(g:CanvasRenderingContext2D)=>void)=>picture(size,res,paint,'#ffffff')
const band=()=>sigil(176,1024,g=>{
  around(g,10,()=>{
    arc(g,86,-105,-75,.5);arc(g,78,-102,-78,.4)
    g.beginPath();g.moveTo(-4,-81);g.lineTo(0,-86);g.lineTo(4,-81);g.lineWidth=1;g.stroke()
  })
  circle(g,68,.9);circle(g,80,1.2);circle(g,66,.35)
  around(g,72,i=>{g.lineWidth=i%6?.4:.9;g.beginPath();g.moveTo(0,-81.4);g.lineTo(0,i%6?-83:-85.4);g.stroke()})
  around(g,20,i=>{g.translate(0,-74);sign(g,i)})
})
const star=()=>sigil(140,1024,g=>{
  around(g,12,i=>{
    g.beginPath();g.moveTo(-16,-60);g.lineTo(0,-44);g.lineTo(16,-60);g.lineTo(-16,-60)
    g.lineWidth=.5;g.stroke()
    g.translate(0,-55);g.scale(.68,.68);sign(g,i+2)
  })
  circle(g,63,.7);circle(g,43.5,.8)
  for(const turn of [0,45]){g.save();g.rotate(turn*radians);g.lineWidth=.8;g.strokeRect(-44.5,-44.5,89,89);g.restore()}
  around(g,8,()=>{circle(g,2.4,.7,0,-63);g.lineWidth=.35;g.beginPath();g.moveTo(0,-43.5);g.lineTo(0,-60);g.stroke()})
})
const heart=()=>sigil(90,512,g=>{
  around(g,6,()=>{g.lineWidth=.6;g.beginPath();g.moveTo(-19,-33);g.lineTo(0,-27);g.lineTo(19,-33);g.stroke()})
  circle(g,31,.9);circle(g,27.5,.4)
  around(g,24,i=>{g.lineWidth=i%2?.4:.8;g.beginPath();g.moveTo(0,-31);g.lineTo(0,i%2?-33.4:-35.6);g.stroke()})
  around(g,3,()=>{g.lineWidth=1.6;g.beginPath();g.arc(0,0,38.5,-.42,.42);g.stroke()})
})
/** The part that shows where the wrist points: a beam from the middle and an arc on the rim. */
const beam=()=>sigil(176,1024,g=>{
  const fill=g.createLinearGradient(0,-26,0,-44)
  fill.addColorStop(0,FIRE+'20');fill.addColorStop(1,BRIGHT);g.fillStyle=fill
  g.beginPath();g.moveTo(-1.6,-27);g.lineTo(0,-43);g.lineTo(1.6,-27);g.closePath();g.fill()
  g.strokeStyle=BRIGHT;g.lineWidth=2.6;g.beginPath();g.arc(0,0,80,-Math.PI/2-.2,-Math.PI/2+.2);g.stroke()
  g.fillStyle=BRIGHT;g.beginPath();g.arc(0,-80,2.7,0,2*Math.PI);g.fill()
})
const echo=()=>sigil(176,1024,g=>{
  g.lineWidth=2.2;g.beginPath();g.arc(0,0,80,-Math.PI/2-.16,-Math.PI/2+.16);g.stroke()
  g.lineWidth=1;g.beginPath();g.moveTo(0,-29);g.lineTo(0,-64);g.stroke()
  g.lineWidth=.8;g.beginPath();g.arc(0,0,63,-Math.PI/2-.3,-Math.PI/2+.3);g.stroke()
})
/** Cut corners, brackets and a gold notch. Amber while a pinch is held. */
function display(g:CanvasRenderingContext2D,top:number,choosing:boolean,signal=''){
  const line=signal||(choosing?FIRE:TECH), strong=!!signal, x0=4, x1=CARD_W-4, c=18
  g.lineJoin='miter';screen(g,top,3,c,false);g.fillStyle='#051322ee';g.fill();g.lineWidth=strong?2.8:1.5;g.strokeStyle=line+(strong?'':'90');g.stroke()
  g.lineWidth=3.6;g.strokeStyle=strong?line:line===TECH?ICE:line
  for(const [x,m] of [[x0,1],[x1,-1]] as const){
    g.beginPath();g.moveTo(x,top+c+18);g.lineTo(x,top+c+3);g.lineTo(x+m*c,top+4);g.lineTo(x+m*(c+24),top+4);g.stroke()
    g.beginPath();g.moveTo(x,top+TEXT-34);g.lineTo(x,top+TEXT-11);g.lineTo(x+m*8,top+TEXT-4);g.lineTo(x+m*32,top+TEXT-4);g.stroke()
  }
  g.fillStyle=GOLD;g.fillRect(CARD_W/2-26,top+2,52,3.4)
  for(const m of [-1,1]){
    for(let i=0;i<8;i++){
      g.fillStyle=i<2?ICE:i<6?line:'#81332e'
      g.fillRect(CARD_W/2+m*(36+i*9)-3,top+2,6,3)
    }
  }
}
function frame(g:CanvasRenderingContext2D,y:number,h:number){
  const x0=3, x1=CARD_W-3, c=14, y1=y+h
  g.beginPath();g.moveTo(x0+c,y);g.lineTo(x1-c,y);g.lineTo(x1,y+c);g.lineTo(x1,y1-c);g.lineTo(x1-c,y1);g.lineTo(x0+c,y1);g.lineTo(x0,y1-c);g.lineTo(x0,y+c);g.closePath()
  g.fillStyle='#061524ee';g.fill();g.lineWidth=1.5;g.strokeStyle=TECH+'90';g.stroke()
}
/** The chassis: two edges, a honeycomb and gold bolts. */
function chassis(g:CanvasRenderingContext2D){
  body(g,76,16,false);g.fillStyle=metal(g,80,105,enamel);g.fill()
  body(g,72,14,false);g.strokeStyle=metal(g,120,23,brass);g.lineWidth=1.6;g.stroke()
  body(g,70,13,false);g.fillStyle='#050e1a';g.fill();g.strokeStyle=metal(g,80,62,steel);g.lineWidth=2;g.stroke()
  g.save();g.clip();g.strokeStyle=TECH+'16';g.lineWidth=.5;g.beginPath()
  for(let i=-16;i<17;i++)for(let k=-20;k<14;k++){
    const x=i*9.6+(k%2?4.8:0), y=k*8.3
    for(let n=0;n<=6;n++){const t=(n*60+30)*radians;n?g.lineTo(x+5.2*Math.cos(t),y+5.2*Math.sin(t)):g.moveTo(x+5.2*Math.cos(t),y+5.2*Math.sin(t))}
  }
  g.stroke();g.restore()
  for(const m of [-1,1]){
    g.save();g.scale(m,1)
    g.beginPath();g.moveTo(98,-141);g.lineTo(122,-141);g.lineTo(138,-125);g.lineTo(138,-25)
    g.lineTo(128,-35);g.lineTo(117,-56);g.lineTo(117,-124);g.closePath()
    g.fillStyle=metal(g,27,64,['#330310','#bf1c1a','#ff6f42','#870211','#470611','#ff6553','#a70817']);g.fill();g.strokeStyle=metal(g,40,120,brass);g.lineWidth=1.2;g.stroke()
    g.strokeStyle='#ffae77';g.lineWidth=.55
    g.beginPath();g.moveTo(117,-138);g.lineTo(122,-138);g.lineTo(135,-124);g.lineTo(135,-41);g.stroke()
    g.translate(126,-119);g.transform(1,.38,0,1,0,0)
    for(let i=0;i<11;i++){g.fillStyle='#260917';g.fillRect(-5,i*5,10,3.5);g.fillStyle=i<3?TECH:GOLD;g.fillRect(-5,i*5,10,1)}
    g.restore()
  }
  g.save();g.shadowColor=TECH;g.shadowBlur=9;body(g,76,16,false);g.lineWidth=.65;g.strokeStyle=ICE;g.stroke();g.restore()
  body(g,73.6,15,false);g.lineWidth=.35;g.strokeStyle=TECH+'70';g.stroke()
  // Chamfered central ridge between the two engines.
  g.beginPath();g.moveTo(-20,46);g.lineTo(0,20);g.lineTo(20,46);g.lineTo(0,36);g.closePath()
  g.fillStyle=metal(g,20,6,enamel);g.fill();g.lineWidth=.7;g.strokeStyle=metal(g,22,0,brass);g.stroke()
  g.fillStyle=ICE;g.beginPath();g.moveTo(-4,33);g.lineTo(0,26);g.lineTo(4,33);g.closePath();g.fill()
  g.fillStyle=GOLD;for(const m of [-1,1])g.fillRect(m*137.6-.7,-20,1.4,12)
}
/** From this machine's blue to the ring's gold, and back. */
const white=new T.Color(1,1,1), blue=new T.Color(TECH), amber=new T.Color(FIRE)
const over=(a:T.Color,b:T.Color)=>new T.Color(a.r/b.r,a.g/b.g,a.b/b.b)
export const hero:Look={
  letters, wheel, frame, screen:display, body:chassis, margin:15, reach:.84,
  ring:()=>({veil:spot('#1b0905fa','#2e120300'),glow:spot('#ffffffd0','#ffffff00',.05),band:band(),star:star(),heart:heart(),beam:beam(),echo:echo()}),
  wheelTint:()=>[white,over(amber,blue)],
  ringTint:()=>[blue.clone(),amber.clone()],
  shards:[blue,amber],
  fan:{seal:true,line:'#ffb03d',bright:BRIGHT,rest:'#ffc68480',chip:'#261009f7',quiet:'#ffdda2',halo:FIRE},
  motion:{fly:.044,lift:.041,twist:72,hover:.0028,kick:.0046,flash:.22,breathe:.1,spin:1.55,grow:.55,shrink:.78,sway:1.4},
  shine:{rail:.78,sweep:.8,turbine:.75,mark:1,dim:.2,coil:.72,bolt:1,shock:.9,bands:[.55,.34],
    glow:.32,burst:.7,band:1,star:.74,heart:.93,beam:1,echo:.8,cuffs:[.75,.5],spark:1}
}
