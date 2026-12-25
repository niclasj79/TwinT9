import * as T from 'three'
import { marks } from './composer.ts'
import type { Side } from './composer.ts'
import { drawIcon, paper, typeface } from './hud.ts'
import { around, circle, picture, spot } from './light.ts'
import { LOW, plan, PX, split, TOP, W } from './look.ts'
import type { Labels, Look } from './look.ts'
import { colors } from './session.ts'

// The look TwinT9 starts with. Dark glass, white letters and the color of each hand. Only four
// things move, and each says something: the swiped plate, the last direction, the turn and the core.
const radians=Math.PI/180, CW=440, GLASS='#0a1c31'

function letters(g:CanvasRenderingContext2D,side:Side,labels:Labels){
  const color=colors[side], left=side==='left'
  const text=(label:string,x:number,y:number,size:number,ink:string)=>{
    g.font='720 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x,y)
  }
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W*PX,(TOP+LOW)*PX)
  g.setTransform(PX,0,0,PX,W/2*PX,TOP*PX);g.lineJoin='round';g.lineCap='round'
  for(const [button,degrees] of plan){
    const a=-degrees*radians, dx=Math.round(Math.cos(a)), dy=Math.round(Math.sin(a)), half=.64, label=labels[button]??''
    g.beginPath();g.arc(0,0,55,a-half,a+half);g.arc(0,0,32.5,a+half,a-half,true);g.closePath()
    g.lineWidth=3;g.fillStyle=g.strokeStyle=GLASS+'e4';g.stroke();g.fill()
    g.lineWidth=.8;g.strokeStyle=color+'a8';g.beginPath();g.arc(0,0,56.2,a-half+.03,a+half-.03);g.stroke()
    const lines=dx?split(label):[label], r=44
    lines.forEach((line,i)=>text(line,dx*r,dy*r+(i-(lines.length-1)/2)*10+.4,label.length===1?17:dx?9.8:10.8,paper))
  }
  g.beginPath();g.arc(0,0,16.5,0,2*Math.PI);g.fillStyle=GLASS+'f0';g.fill()
  if(labels[9])text(labels[9],0,.8,19,paper)
  // Below: a held pinch, its turn, and what it offers.
  const w=left?70:66
  g.beginPath();g.roundRect(-w/2,63,w,18,8);g.fillStyle=GLASS+'e0';g.fill();g.lineWidth=.5;g.strokeStyle=color+'70';g.stroke()
  drawIcon(g,'pinch',-w/2+9.5,71.6,12,color,false,0,2.4);drawIcon(g,'turn',-w/2+22.5,72.6,11,color,!left,0,2.4)
  text(left?marks.join('  '):'Words',14,72.6,left?13:11,paper)
}
/** Drawn in white. Each hand gives it its color. */
const ink='#ffffff'
const arc=(g:CanvasRenderingContext2D,r:number,half:number,w:number)=>{g.lineWidth=w;g.beginPath();g.arc(0,0,r,-Math.PI/2-half,-Math.PI/2+half);g.stroke()}
const wheel=()=>({
  coil:picture(64,512,g=>circle(g,23,2),ink),
  mark:picture(150,768,g=>arc(g,60.4,.2,1.8),ink),
  shock:picture(120,512,g=>circle(g,46,1.2),ink)
})
const ring=()=>({
  veil:spot('#071627e0','#07162700'),
  glow:spot('#ffffff70','#ffffff00',.05),
  band:picture(176,1024,g=>{
    circle(g,74,.7)
    around(g,48,i=>{g.lineWidth=i%4?.4:.9;g.beginPath();g.moveTo(0,-74);g.lineTo(0,i%4?-71.6:-69.6);g.stroke()})
  },ink),
  heart:picture(90,512,g=>circle(g,30,.7),ink),
  beam:picture(176,1024,g=>{arc(g,74,.17,2.4);g.lineWidth=1.2;g.beginPath();g.moveTo(0,-31.5);g.lineTo(0,-38);g.stroke()},ink),
  echo:picture(176,1024,g=>arc(g,74,.15,1.8),ink)
})
function frame(g:CanvasRenderingContext2D,y:number,h:number,_choosing:boolean,signal=''){
  g.beginPath();g.roundRect(3,y,CW-6,h,24);g.fillStyle='#0a1a30e2';g.fill()
  g.lineWidth=signal?2:1.4;g.strokeStyle=signal||'#cfe6ff50';g.stroke()
}
/** Two soft edges between the wheel and the text. */
function strap(side:Side){
  const k=document.createElement('canvas'),g=k.getContext('2d')!
  k.width=256;k.height=128
  const fill=g.createLinearGradient(0,0,256,0)
  fill.addColorStop(0,colors[side]+'12');fill.addColorStop(1,'#0a1a30b8');g.fillStyle=fill;g.fillRect(0,2,256,124)
  g.fillStyle=colors[side]+'80';g.fillRect(0,1,256,2.4);g.fillRect(0,124.6,256,2.4)
  return k
}
const tint=(side:Side):[T.Color,T.Color]=>[new T.Color(colors[side]),new T.Color(colors[side])]
export const calm:Look={
  letters, wheel, ring, frame, strap,
  wheelTint:tint, ringTint:tint,
  fan:{line:'#c3d6fc50',bright:paper,rest:'#9fb4cf90',chip:GLASS+'ee',quiet:'#b8c8dd'},
  motion:{fly:.011,lift:.008,twist:0,hover:.0014,kick:.003,flash:.1,breathe:0,spin:0,grow:.14,shrink:.12,sway:0},
  shine:{rail:0,sweep:0,turbine:0,mark:.85,dim:.16,coil:.8,bolt:0,shock:.35,bands:[0,0],
    glow:.1,burst:.3,band:.5,star:0,heart:.5,beam:1,echo:.35,cuffs:[0,0],spark:.55}
}
