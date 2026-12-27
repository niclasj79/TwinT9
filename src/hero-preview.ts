import type { Side } from './composer.ts'
import type { Session } from './session.ts'
import { hero } from './hero.ts'
import { clamp, ease } from './light.ts'
import { LOW, plan, TOP, W } from './look.ts'
import { Fan } from './ring.ts'

type Brush=CanvasRenderingContext2D
const tau=Math.PI*2
const hand=(h:Side)=>({fan:new Fan(h,hero.fan),open:false,start:0,from:1,amount:1,until:0,hit:-1,erase:false,cast:false})
const tint=(image:HTMLCanvasElement,color:string)=>{
  const g=image.getContext('2d')!
  g.save();g.resetTransform();g.shadowBlur=0;g.globalCompositeOperation='source-in';g.fillStyle=color
  g.fillRect(0,0,image.width,image.height);g.restore()
  return image
}

/** A flat preview with the same artwork and stationary hit boxes. No animation loop in XR. */
export class HeroPreview {
  hands={left:hand('left'),right:hand('right')}
  private wheel=hero.wheel()
  private ring=hero.ring()
  private body=document.createElement('canvas')
  private last=-1
  constructor(){
    const g=this.body.getContext('2d')!
    this.body.width=1160;this.body.height=944;g.setTransform(4,0,0,4,580,608);hero.body(g)
    tint(this.ring.band!.image as HTMLCanvasElement,'#ff912a');tint(this.ring.star!.image as HTMLCanvasElement,'#ffba43');tint(this.ring.heart!.image as HTMLCanvasElement,'#ffe293')
    tint(this.ring.glow!.image as HTMLCanvasElement,'#ff5707')
  }
  begin(g:Brush){
    const t=performance.now()/1000
    if(this.last<0)for(const h of Object.values(this.hands)){h.start=t;h.from=h.amount=1;h.open=false}
    this.last=t
    g.drawImage(this.body,0,0,1160,944,-145,-152,290,236)
  }
  reset(){this.last=-1}
  draw(g:Brush,s:Session,h:Side,sheet:HTMLCanvasElement){
    const b=this.hands[h], t=this.last, open=!!s.dial[h], sign=h==='left'?-1:1
    if(open!==b.open){b.start=t;b.from=b.amount;b.open=open}
    if(s.flash[h]&&s.until[h]!==b.until){
      b.hit=t;b.until=s.until[h];b.erase=s.flash[h]==='right9';b.cast=s.flash[h]===h+'0'
    }
    const age=t-b.start
    const m=b.amount=b.from+((open?1:0)-b.from)*ease(clamp(age/(open?.35:.31)))
    const light=(image:HTMLCanvasElement,size:number,angle:number,opacity:number)=>{
      if(opacity<.003)return
      g.save();g.rotate(angle);g.globalCompositeOperation='lighter';g.globalAlpha*=opacity
      g.drawImage(image,-size/2,-size/2,size,size);g.restore()
    }
    if(m<1){
      light(this.wheel.coil!.image as HTMLCanvasElement,64+43*m,sign*m*2,.87*(1-m))
      light(this.wheel.turbine!.image as HTMLCanvasElement,64+54*m,-sign*(t*.85+5*m),1-m)
      light(this.wheel.sweep!.image as HTMLCanvasElement,150+24*m,sign*(t*.32+2*m),.74*(1-m))
      const face=()=>g.drawImage(sheet,-W/2,-TOP,W,TOP+LOW)
      if(!m)face()
      else{
        g.save();g.globalAlpha*=1-m;g.beginPath();g.arc(0,0,19,0,tau);g.rect(-60,61,120,23);g.clip();face();g.restore()
        plan.forEach(([,d],i)=>{
          const a=-d*Math.PI/180,u=clamp(m*1.36-i*.12)
          g.save();g.globalAlpha*=1-u*u;g.rotate(sign*u*1.25)
          g.translate(Math.cos(a)*u*24,Math.sin(a)*u*24);g.scale(1-u*.34,1-u*.34)
          g.beginPath();g.arc(0,0,60,a-.76,a+.76);g.arc(0,0,30,a+.76,a-.76,true);g.clip();face();g.restore()
        })
      }
      if(s.c.picker?.side===h){
        g.save();g.strokeStyle='#5cffad';g.setLineDash([2,2]);g.lineDashOffset=t*10;g.lineWidth=.9
        g.beginPath();g.arc(0,0,30.6,0,tau);g.stroke();g.restore()
      }
    }
    if(m>0){
      const size=.34+.54*m, spin=sign*(t*.24+3.1*m)
      g.save();g.globalAlpha*=m
      g.drawImage(this.ring.veil!.image as HTMLCanvasElement,-84*size,-84*size,168*size,168*size)
      light(this.ring.glow!.image as HTMLCanvasElement,212*size,0,.53)
      g.beginPath();g.moveTo(0,0);g.arc(0,0,86,-Math.PI/2,tau*m-Math.PI/2);g.clip()
      light(this.ring.band!.image as HTMLCanvasElement,176*size,spin,1)
      light(this.ring.star!.image as HTMLCanvasElement,140*size,-spin*1.5,.92)
      light(this.ring.heart!.image as HTMLCanvasElement,90*size,spin*2,1)
      g.restore()
      g.save();g.globalCompositeOperation='lighter'
      for(let i=0;i<70;i++){
        const a=i*2.4+spin, f=(t*1.7+i*.618)%1
        g.save();g.rotate(a);g.globalAlpha*=m*(1-f);g.translate(80*size+f*16,0)
        g.fillStyle=i%2?'#ff8b21':'#ffce61';g.fillRect(0,0,.72,1.3+6*Math.sin(Math.PI*m));g.restore()
      }
      g.restore()
    }
    const progress=clamp((t-b.hit)/.34)
    if(progress<1){
      light(this.wheel.shock!.image as HTMLCanvasElement,72+124*progress,0,.85*(1-progress))
      g.save();g.globalCompositeOperation='lighter';g.fillStyle=b.cast?'#ffad38':'#94faff'
      for(let i=0;i<14;i++){
        const u=clamp(progress*1.45-i*.034),v=b.erase?1-u:u
        g.globalAlpha=Math.sin(Math.PI*u);g.fillRect(-sign*61*v+Math.sin(i*3+v*9)*5,-82*v,1.5,4)
      }
      g.restore()
    }
  }
}
