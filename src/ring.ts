import * as T from 'three'
import { sides } from './composer.ts'
import type { Side } from './composer.ts'
import { START, STEP } from './dial.ts'
import { drawIcon, paper, typeface } from './hud.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

// A held pinch opens a ring of light around the thumb. It turns with the wrist and drags
// echoes of itself behind, and letting go of nothing winds it back. Lengths are millimetres.
const EMERALD='#4dffa4', BRIGHT='#d9ffe9'
/** The ring shows a turn three times larger than it is, so small turns are easy to see. */
const GAIN=3, CHIPS=55
const radians=Math.PI/180
const centre=(slot:number)=>(START+(slot+.5)*STEP)*GAIN
/** Where the options lie, in degrees from the top toward the side the wrist turns to. */
export const chipAngles=(count:number)=>Array.from({length:count},(_,i)=>centre(i))

function picture(size:number,px:number,paint:(g:CanvasRenderingContext2D)=>void){
  const k=document.createElement('canvas'), g=k.getContext('2d')!
  k.width=k.height=px
  g.setTransform(px/size,0,0,px/size,px/2,px/2);g.lineCap='round';g.lineJoin='round'
  g.strokeStyle=g.fillStyle=EMERALD;g.shadowColor=EMERALD;g.shadowBlur=px/90
  paint(g)
  const map=new T.CanvasTexture(k)
  map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter
  return map
}
const circle=(g:CanvasRenderingContext2D,r:number,w:number,x=0,y=0)=>{g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke()}
const around=(g:CanvasRenderingContext2D,n:number,each:(i:number)=>void)=>{for(let i=0;i<n;i++){g.save();g.rotate(i/n*2*Math.PI);each(i);g.restore()}}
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
const spot=(inner:string,outer:string,at=1)=>picture(100,256,g=>{
  const fill=g.createRadialGradient(0,0,0,0,0,50)
  fill.addColorStop(0,inner);fill.addColorStop(at*.7,inner);fill.addColorStop(1,outer)
  g.shadowBlur=0;g.fillStyle=fill;g.fillRect(-50,-50,100,100)
})

const FW=212, FH=184, FPX=5
/** The options and the current choice. They stay upright while everything else turns. */
class Fan {
  canvas=document.createElement('canvas')
  g=this.canvas.getContext('2d')!
  private side:Side
  private key=''
  constructor(side:Side){this.side=side;this.canvas.width=FW*FPX;this.canvas.height=FH*FPX}
  /** `way` is 1 when the options lie toward the other hand, -1 when away from it. */
  draw(options:readonly string[],slot:number,way:number):boolean{
    const {g,side}=this, key=[options.join(' '),slot,way].join('|')
    if(key===this.key)return false
    this.key=key
    const color=colors[side], right=(side==='left'?1:-1)*way, words=side==='right'
    const text=(label:string,x:number,y:number,size:number,ink:string,max=200,align:CanvasTextAlign='center')=>{
      g.font='720 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign=align;g.textBaseline='middle';g.fillText(label,x,y,max)
    }
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,FW*FPX,FH*FPX);g.setTransform(FPX,0,0,FPX,FW/2*FPX,FH/2*FPX)
    // The start: a gap in the ring where nothing is chosen.
    const rest=(START-2)*GAIN*radians
    g.lineWidth=2.2;g.lineCap='round';g.strokeStyle=slot<0&&options.length?BRIGHT:'#8fb8a680'
    g.beginPath();g.arc(0,0,CHIPS,-Math.PI/2-rest,-Math.PI/2+rest);g.stroke()
    options.forEach((label,i)=>{
      const on=i===slot, a=centre(i)*radians, x=right*Math.sin(a)*CHIPS, y=-Math.cos(a)*CHIPS
      g.save();g.fillStyle=on?color:'#06170fe6';g.strokeStyle=on?BRIGHT:EMERALD+'b0';g.lineWidth=on?1.2:.7
      if(on){g.shadowColor=EMERALD;g.shadowBlur=26}
      g.beginPath()
      if(words){
        g.font='720 12px '+typeface
        const w=Math.min(54,g.measureText(label).width+11), from=right>0?x-9:x+9-w
        g.roundRect(from,y-9.5,w,19,8);g.fill();g.stroke();g.restore()
        text(label,from+w/2,y+.7,12,on?'#07172c':paper,w-6)
      }else{
        g.arc(x,y,on?12.5:11,0,2*Math.PI);g.fill();g.stroke();g.restore()
        text(label,x,y-(label===','||label==='.'?4:-1),on?21:18,on?'#07172c':paper)
      }
    })
    if(slot>=0){
      const label=options[slot]
      if(words)text(label,0,1,16,BRIGHT,50)
      else text(label,0,label===','||label==='.'?-8:2,42,BRIGHT)
    }else if(options.length){
      drawIcon(g,'turn',0,-6,22,BRIGHT,right<0)
      text('Turn',0,14,9.5,BRIGHT)
    }else text(words?'No word yet':'',0,1,8.5,'#b8d8c8',50)
    return true
  }
}

type Light=T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
/** How far each echo trails behind the wrist, in seconds. */
const ECHOES=[.07,.15,.27,.42]
class Ring {
  /** 0 is closed and 1 is open. The letters and the strap make room for it. */
  open=0
  private side:Side
  private fan:Fan
  private lights:Record<'veil'|'glow'|'band'|'star'|'heart'|'beam'|'fan'|'cuff'|'cuff2'|'spark',Light>
  private echoes:Light[]
  private trail=ECHOES.map(()=>0)
  private angle=0
  private spin=0
  private shut=1
  private chosen=false
  private way=1
  constructor(side:Side,add:(map:T.Texture,size:number,order:number,solid?:boolean)=>Light,maps:Record<string,T.Texture>){
    this.side=side
    this.fan=new Fan(side)
    const sheet=new T.CanvasTexture(this.fan.canvas)
    sheet.colorSpace=T.SRGBColorSpace;sheet.minFilter=T.LinearMipmapLinearFilter
    this.lights={veil:add(maps.veil,178,7,true),glow:add(maps.glow,230,7),band:add(maps.band,176,8),star:add(maps.star,140,8),heart:add(maps.heart,90,8),
      beam:add(maps.beam,176,9),fan:add(sheet,1,10,true),cuff:add(maps.band,176,7),cuff2:add(maps.band,176,7),spark:add(maps.glow,60,11)}
    const fan=this.lights.fan
    fan.geometry.dispose();fan.geometry=new T.PlaneGeometry(FW/1000,FH/1000)
    this.echoes=ECHOES.map(()=>add(maps.echo,176,8))
  }
  private place(light:Light,{at,x,y,z}:Placement,scale:number,turn:number,out:number,opacity:number,tilt=0){
    light.visible=opacity>.004
    if(!light.visible)return
    light.position.copy(at).addScaledVector(z,out/1000*scale)
    light.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z)).multiply(roll.setFromEuler(euler.set(tilt,tilt*.6,turn*radians)))
    light.scale.setScalar(scale)
    light.material.opacity=opacity
  }
  update(s:Session,at:Placement,scale:number,dt:number,wrist:T.Vector3|null,along:T.Vector3,card:T.Vector3){
    const dial=s.dial[this.side], {lights}=this, sense=this.side==='left'?-1:1
    if(dial){
      if(this.shut>0){
        // A new pinch. Unfold from a small spin.
        this.shut=0;this.angle=0;this.trail.fill(0);this.way=1;this.spin=-150
        if(this.open>.3)this.open=.3
      }
      // A pinch too short to be meant shows only a glimmer.
      this.open+=((dial.sure?1:.32)-this.open)*(1-Math.exp(-dt*16))
      this.spin+=(dt*14)+(-this.spin*(1-Math.exp(-dt*7)))*(this.spin<-1?1:0)
      const edge=(START+dial.options.length*STEP)*GAIN, goal=Math.max(-edge,Math.min(edge,dial.turn*GAIN))
      if(Math.abs(dial.turn)>START*.5)this.way=dial.turn<0?-1:1
      this.angle+=(goal-this.angle)*(1-Math.exp(-dt*30))
      if(this.fan.draw(dial.options,dial.slot,this.way))lights.fan.material.map!.needsUpdate=true
      this.chosen=false
    }else if(this.shut<1){
      if(!this.shut)this.chosen=!!s.ended[this.side]
      this.shut=Math.min(1,this.shut+dt/.3)
      // Nothing chosen: everything turns back to where it began.
      if(!this.chosen){this.angle*=Math.exp(-dt*14);this.spin-=dt*620}
      else this.spin+=dt*240
    }
    if(this.shut>=1){
      this.open=0
      for(const light of [...Object.values(lights),...this.echoes])light.visible=false
      return
    }
    const gone=this.shut*this.shut*(3-2*this.shut), on=this.open*(1-gone)
    const size=scale*(.45+.55*this.open)*(this.chosen?1+.55*gone:1-.5*gone), a=sense*this.angle, sway=.09*Math.sin(this.spin*radians*3)
    this.place(lights.veil,at,size,0,-14,on*.8)
    this.place(lights.glow,at,size,0,-12,on*(this.chosen?.6:.2))
    this.place(lights.band,at,size,a+sense*this.spin*.4,-9,on*.9,sway)
    this.place(lights.star,at,size,-a*.8-sense*this.spin,-2,on*.55,-sway)
    this.place(lights.heart,at,size,a*1.6+sense*this.spin*1.5,5,on*.8,sway*.5)
    this.place(lights.beam,at,size,a,8,on*(dial?.options.length||this.chosen?1:.15))
    this.place(lights.fan,at,size,0,12,dial?.sure?Math.min(1,on*1.15):on*(dial?0:.9))
    this.echoes.forEach((light,i)=>{
      const before=this.trail[i]
      this.trail[i]+=(this.angle-before)*(1-Math.exp(-dt/ECHOES[i]))
      // An echo shows only while it trails behind.
      this.place(light,at,size,sense*this.trail[i],-4-i*5,on*Math.min(1,Math.abs(this.angle-this.trail[i])/14)*(.8-.15*i))
    })
    const cuffs=[lights.cuff,lights.cuff2]
    if(!wrist)for(const light of cuffs)light.visible=false
    else{
      const z=back.copy(along).negate(), x=side.crossVectors(at.y,z).normalize(), y=over.crossVectors(z,x)
      cuffs.forEach((light,i)=>this.place(light,{at:centreOf.copy(wrist).addScaledVector(z,.004+.042*i+.03*gone),x,y,z},(i?.52:.62)*(.6+.4*this.open)*(this.chosen?1+.4*gone:1),(i?-1.4:1)*(a+sense*this.spin*1.8),0,on*(i?.5:.75)))
    }
    // The choice flies into the text.
    this.place(lights.spark,{...at,at:centreOf.copy(at.at).lerp(card,gone)},scale*(1-.5*gone),0,20,this.chosen?1-gone*.6:0)
  }
}
const matrix=new T.Matrix4(), roll=new T.Quaternion(), euler=new T.Euler()
const back=new T.Vector3(), side=new T.Vector3(), over=new T.Vector3(), centreOf=new T.Vector3()

export class Rings {
  private rings:Record<Side,Ring>
  constructor(scene:T.Scene){
    const add=(map:T.Texture,size:number,order:number,solid=false)=>{
      const mesh=new T.Mesh(new T.PlaneGeometry(size/1000,size/1000),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false,
        side:T.DoubleSide,blending:solid?T.NormalBlending:T.AdditiveBlending}))
      mesh.renderOrder=order;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
      return mesh
    }
    const maps={veil:spot('#03120ad8','#03120a00'),glow:spot(EMERALD+'90',EMERALD+'00',.05),band:band(),star:star(),heart:heart(),beam:beam(),echo:echo()}
    this.rings={left:new Ring('left',add,maps),right:new Ring('right',add,maps)}
  }
  /** How far the ring of this hand is open, 0 to 1. */
  open(side:Side){return this.rings[side].open}
  update(s:Session,wheels:Record<Side,Placement>,scale:number,dt:number,card:T.Vector3,forearm:(side:Side,at:T.Vector3,along:T.Vector3)=>boolean){
    for(const h of sides)this.rings[h].update(s,wheels[h],scale,dt,forearm(h,wristAt,wristTo)?wristAt:null,wristTo,card)
  }
}
const wristAt=new T.Vector3(), wristTo=new T.Vector3()
