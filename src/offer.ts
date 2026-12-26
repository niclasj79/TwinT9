import { bindings, marks } from './composer.ts'
import { drawIcon, paper, typeface } from './hud.ts'

/** The label below a circle: a held pinch, the ways it turns and what lies there. */
export function offer(g:CanvasRenderingContext2D,left:boolean,{fill,line,icon,round}:{fill:string,line:string,icon:string,round:number}){
  const y=72.2, w=left?112:70, h=17, c=round||4
  g.beginPath()
  if(round)g.roundRect(-w/2,y-h/2,w,h,round)
  else{g.moveTo(-w/2+c,y-h/2);g.lineTo(w/2-c,y-h/2);g.lineTo(w/2,y-h/2+c);g.lineTo(w/2,y+h/2-c);g.lineTo(w/2-c,y+h/2);g.lineTo(-w/2+c,y+h/2);g.lineTo(-w/2,y+h/2-c);g.lineTo(-w/2,y-h/2+c);g.closePath()}
  g.fillStyle=fill;g.fill();g.lineWidth=.5;g.strokeStyle=line;g.stroke()
  g.fillStyle=paper;g.textBaseline='middle';g.textAlign='center'
  const words=(text:string,x:number,size:number)=>{g.font='720 '+size+'px '+typeface;g.fillText(text,x,y+.6)}
  const turn=(x:number,back:boolean)=>drawIcon(g,'turn',x,y+.9,10,icon,back,0,2.4)
  drawIcon(g,'pinch',left?0:-w/2+10,y,11.5,icon,false,0,2.4)
  if(!left){turn(-w/2+23,true);words('Words',14.5,11);return}
  // The pinch in the middle, and each way it turns with the first things that lie there.
  turn(-13,true);turn(13,false)
  ;[...bindings.pinch.symbols.slice(0,3),'…'].forEach((sign,i)=>words(sign,-w/2+6+i*8.4,12))
  marks.forEach((sign,i)=>words(sign,w/2-6-(marks.length-1-i)*8.4,12))
}
