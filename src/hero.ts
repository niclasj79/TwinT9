import * as T from 'three'
import { marks } from './composer.ts'
import type { Side } from './composer.ts'
import { drawIcon, paper, typeface } from './hud.ts'
import { around, BRIGHT, circle, EMERALD, GOLD, ICE, picture, spot, TECH } from './light.ts'
import { LOW, plan, PX, split, TOP, W } from './look.ts'
import type { Labels, Look } from './look.ts'
import { colors } from './session.ts'

// The superhero look, an easter egg. The letters are a machine: four plates, a core and a rail.
// A held pinch breaks it apart into a ring of green magic. Lengths are millimetres.
const radians=Math.PI/180
const CW=440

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
    plate(g,a,32.5,57,.655,5)
    const glass=g.createRadialGradient(0,0,32,0,0,57)
    glass.addColorStop(0,'#04101df2');glass.addColorStop(1,'#0b2a42e6');g.fillStyle=glass;g.fill()
    // Machined cells, faint enough to read over.
    g.save();g.clip();g.strokeStyle=TECH+'1c';g.lineWidth=.35;g.beginPath()
    for(let i=-9;i<10;i++)for(let k=-9;k<10;k++){
      const x=i*7.4+(k%2?3.7:0), y=k*6.4
      for(let n=0;n<=6;n++){const t=(n*60+30)*radians;n?g.lineTo(x+4*Math.cos(t),y+4*Math.sin(t)):g.moveTo(x+4*Math.cos(t),y+4*Math.sin(t))}
    }
    g.stroke();g.restore()
    plate(g,a,32.5,57,.655,5);g.lineWidth=.7;g.strokeStyle=TECH+'c8';g.stroke()
    // The hand's own color on the outer edge, and two rivets of gold.
    g.save();g.shadowColor=color;g.shadowBlur=9;g.lineWidth=1.7;g.strokeStyle=color;g.beginPath();g.arc(0,0,57.2,a-.4,a+.4);g.stroke();g.restore()
    g.lineWidth=1.1;g.strokeStyle=GOLD;for(const m of [-.55,.55]){g.beginPath();g.arc(0,0,34.6,a+m-.035,a+m+.035);g.stroke()}
    const lines=dx?split(label):[label], r=45, big=label.length===1
    lines.forEach((line,i)=>text(line,dx*r,dy*r+(i-(lines.length-1)/2)*10+.4,big?17:dx?9.4:11.2,paper))
  }
  g.beginPath();g.arc(0,0,17,0,2*Math.PI);g.fillStyle='#04121ff4';g.fill();g.lineWidth=1.1;g.strokeStyle=color;g.stroke()
  if(labels[9])text(labels[9],0,.8,19,paper)
  // Below: a held pinch, its turn, and what it offers.
  const label=left?marks.join('  '):'Words', w=left?72:68, x=w/2, y0=63, y1=81
  g.beginPath();g.moveTo(-x+5,y0);g.lineTo(x-5,y0);g.lineTo(x,y0+5);g.lineTo(x,y1-5);g.lineTo(x-5,y1);g.lineTo(-x+5,y1);g.lineTo(-x,y1-5);g.lineTo(-x,y0+5);g.closePath()
  g.fillStyle='#04121fe8';g.fill();g.lineWidth=.6;g.strokeStyle=EMERALD+'a8';g.stroke()
  drawIcon(g,'pinch',-x+10.5,71.6,12,EMERALD,false,0,2.4);drawIcon(g,'turn',-x+23.5,72.6,11,EMERALD,!left,0,2.4)
  text(label,14,72.6,left?13:11,paper)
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
      arc(g,72.4,-101,-79,1.5);for(const d of [-101,-79]){const a=d*radians;g.lineWidth=1.5;g.beginPath();g.moveTo(Math.cos(a)*73,Math.sin(a)*73);g.lineTo(Math.cos(a)*66,Math.sin(a)*66);g.stroke()}
      g.fillStyle=GOLD;g.shadowColor=GOLD;g.beginPath();g.moveTo(-2.6,-71);g.lineTo(2.6,-71);g.lineTo(0,-66.6);g.closePath();g.fill()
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
const band=()=>picture(176,1024,g=>{
  circle(g,68,.9);circle(g,80,1.2);circle(g,66,.35)
  around(g,72,i=>{g.lineWidth=i%6?.4:.9;g.beginPath();g.moveTo(0,-81.4);g.lineTo(0,i%6?-83:-85.4);g.stroke()})
  around(g,20,i=>{g.translate(0,-74);sign(g,i)})
})
const star=()=>picture(140,1024,g=>{
  circle(g,63,.7);circle(g,43.5,.8)
  for(const turn of [0,45]){g.save();g.rotate(turn*radians);g.lineWidth=.8;g.strokeRect(-44.5,-44.5,89,89);g.restore()}
  around(g,8,()=>{circle(g,2.4,.7,0,-63);g.lineWidth=.35;g.beginPath();g.moveTo(0,-43.5);g.lineTo(0,-60);g.stroke()})
})
const heart=()=>picture(90,512,g=>{
  circle(g,31,.9);circle(g,27.5,.4)
  around(g,24,i=>{g.lineWidth=i%2?.4:.8;g.beginPath();g.moveTo(0,-31);g.lineTo(0,i%2?-33.4:-35.6);g.stroke()})
  around(g,3,()=>{g.lineWidth=1.6;g.beginPath();g.arc(0,0,38.5,-.42,.42);g.stroke()})
})
/** The part that shows where the wrist points: a beam from the middle and an arc on the rim. */
const beam=()=>picture(176,1024,g=>{
  const fill=g.createLinearGradient(0,-26,0,-44)
  fill.addColorStop(0,EMERALD+'20');fill.addColorStop(1,BRIGHT);g.fillStyle=fill
  g.beginPath();g.moveTo(-1.6,-27);g.lineTo(0,-43);g.lineTo(1.6,-27);g.closePath();g.fill()
  g.strokeStyle=BRIGHT;g.lineWidth=2.6;g.beginPath();g.arc(0,0,80,-Math.PI/2-.2,-Math.PI/2+.2);g.stroke()
  g.fillStyle=BRIGHT;g.beginPath();g.arc(0,-80,2.7,0,2*Math.PI);g.fill()
})
const echo=()=>picture(176,1024,g=>{
  g.lineWidth=2.2;g.beginPath();g.arc(0,0,80,-Math.PI/2-.16,-Math.PI/2+.16);g.stroke()
  g.lineWidth=1;g.beginPath();g.moveTo(0,-29);g.lineTo(0,-64);g.stroke()
  g.lineWidth=.8;g.beginPath();g.arc(0,0,63,-Math.PI/2-.3,-Math.PI/2+.3);g.stroke()
})
/** A plate with cut corners, brackets and a gold notch. Green while a pinch is held. */
function frame(g:CanvasRenderingContext2D,y:number,h:number,choosing:boolean,signal=''){
  const line=signal||(choosing?EMERALD:TECH), strong=!!signal, x0=3, x1=CW-3, y1=y+h, c=15
  const path=(d:number)=>{g.beginPath();g.moveTo(x0+c,y+d);g.lineTo(x1-c,y+d);g.lineTo(x1-d,y+c);g.lineTo(x1-d,y1-c);g.lineTo(x1-c,y1-d);g.lineTo(x0+c,y1-d);g.lineTo(x0+d,y1-c);g.lineTo(x0+d,y+c);g.closePath()}
  path(1);g.fillStyle='#061524e8';g.fill();g.lineWidth=strong?2.4:1.4;g.strokeStyle=line+(strong?'':'80');g.stroke()
  g.lineWidth=3.4;g.strokeStyle=strong?line:line===TECH?ICE:line
  for(const [x,m] of [[x0+1,1],[x1-1,-1]] as const)for(const [at,n] of [[y+1,1],[y1-1,-1]] as const){
    g.beginPath();g.moveTo(x,at+n*(c+13));g.lineTo(x,at+n*c);g.lineTo(x+m*c,at);g.lineTo(x+m*(c+20),at);g.stroke()
  }
  g.fillStyle=GOLD;g.fillRect(CW/2-13,y,26,3)
}
/** Two edges and a row of arrows toward the text. They spread apart as the strap gets longer. */
function strap(side:Side){
  const k=document.createElement('canvas'),g=k.getContext('2d')!
  k.width=256;k.height=128
  const fill=g.createLinearGradient(0,0,256,0)
  fill.addColorStop(0,TECH+'2c');fill.addColorStop(1,'#071627cc');g.fillStyle=fill;g.fillRect(0,2,256,124)
  g.fillStyle=TECH+'b4';g.fillRect(0,1,256,3);g.fillRect(0,124,256,3)
  g.lineWidth=5;g.lineJoin='miter'
  for(let i=0;i<5;i++){
    const x=(side==='left'?1:-1)*11, at=30+i*47
    g.strokeStyle=(i===2?GOLD:colors[side])+(i===2?'c0':'88')
    g.beginPath();g.moveTo(at-x,24);g.lineTo(at+x,64);g.lineTo(at-x,104);g.stroke()
  }
  return k
}
/** From this machine's blue to the ring's green, and back. */
const white=new T.Color(1,1,1), blue=new T.Color(TECH), green=new T.Color(EMERALD)
const over=(a:T.Color,b:T.Color)=>new T.Color(a.r/b.r,a.g/b.g,a.b/b.b)
export const hero:Look={
  letters, wheel, frame, strap,
  ring:()=>({veil:spot('#03120ad8','#03120a00'),glow:spot(EMERALD+'90',EMERALD+'00',.05),band:band(),star:star(),heart:heart(),beam:beam(),echo:echo()}),
  wheelTint:()=>[white,over(green,blue)],
  ringTint:()=>[over(blue,green),white],
  shards:[blue,green],
  fan:{line:EMERALD+'b0',bright:BRIGHT,rest:'#8fb8a680',chip:'#06170fe6',quiet:'#b8d8c8',halo:EMERALD},
  motion:{fly:.036,lift:.034,twist:52,hover:.0028,kick:.0046,flash:.22,breathe:.1,spin:1,grow:.55,shrink:.5,sway:1},
  shine:{rail:.78,sweep:.8,turbine:.75,mark:1,dim:.2,coil:.72,bolt:1,shock:.9,bands:[.55,.34],
    glow:.2,burst:.6,band:.9,star:.55,heart:.8,beam:1,echo:.8,cuffs:[.75,.5],spark:1}
}
