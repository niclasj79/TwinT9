import * as T from 'three'
import { marks, sides, SPELL } from './composer.ts'
import type { Side } from './composer.ts'
import { OUT, START, STEP } from './dial.ts'
import { drawIcon, paper, typeface } from './hud.ts'
import { canvasMap, clamp, lamp, slice } from './light.ts'
import type { Light } from './light.ts'
import type { Look, RingPart } from './look.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

// A held pinch opens a ring of light in the place of the circle. It turns with the wrist and drags
// echoes of itself behind, and letting go of nothing winds it back. Lengths are millimetres.
/** The ring shows a turn about three times larger than it is, so small turns are easy to see.
 * An option takes 30 degrees of the ring, or 24 where seven must fit on one side. */
const GAIN=3, WIDE=30, TIGHT=24, CHIPS=47.5
const radians=Math.PI/180
/** Where an option lies, in degrees from the top toward the side the wrist turns to. */
export const chipAngle=(at:number,outward=false)=>START*GAIN+(at+.5)*(outward?TIGHT:WIDE)
/** Where a turn points on the ring, so that every step lands on its option. */
export const shown=(turn:number,outward=false)=>Math.min(turn,START)*GAIN+Math.max(0,turn-START)*(outward?TIGHT/OUT:WIDE/STEP)

/** Moves a low or high sign toward the middle, but leaves it low or high enough to tell apart. */
const lift=(sign:string)=>/[.,_]/.test(sign)?-.14:sign==="'"?.18:.04
export const FW=212, FH=184, FPX=5
/** The options and the current choice. They stay upright while everything else turns. */
export class Fan {
  /** Where each option was drawn, in millimetres from the middle. */
  chips:{x:number,y:number,w:number,h:number}[]=[]
  canvas=document.createElement('canvas')
  g=this.canvas.getContext('2d')!
  private side:Side
  private ink:Look['fan']
  private key=''
  constructor(side:Side,ink:Look['fan']){this.side=side;this.ink=ink;this.canvas.width=FW*FPX;this.canvas.height=FH*FPX}
  /** `way` is 1 when the options lie toward the other hand, -1 when away from it. */
  draw(options:readonly string[],slot:number,way:number,spelling:boolean):boolean{
    const {g,side,ink:look}=this, key=[options.join(' '),slot,way,spelling].join('|')
    if(key===this.key)return false
    this.key=key;this.chips=[]
    const color=look.seal?'#ffe89a':colors[side], right=(side==='left'?1:-1)*way, words=side==='right'
    const text=(label:string,x:number,y:number,size:number,ink:string,max=200,align:CanvasTextAlign='center')=>{
      g.font='720 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign=align;g.textBaseline='middle';g.fillText(label,x,y,max)
    }
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,FW*FPX,FH*FPX);g.setTransform(FPX,0,0,FPX,FW/2*FPX,FH/2*FPX)
    // The start: a gap in the ring where nothing is chosen.
    const rest=(START-2)*GAIN*radians
    g.lineWidth=2.2;g.lineCap='round';g.strokeStyle=slot<0&&options.length?look.bright:look.rest
    g.beginPath();g.arc(0,0,CHIPS,-Math.PI/2-rest,-Math.PI/2+rest);g.stroke()
    options.forEach((label,i)=>{
      // The left ring shows both ways at once: marks toward the other hand, symbols away from it.
      const out=!words&&i>=marks.length, on=i===slot, a=chipAngle(out?i-marks.length:i,out)*radians
      const x=(words?right:out?-1:1)*Math.sin(a)*CHIPS, y=-Math.cos(a)*CHIPS
      g.save();g.fillStyle=on?color:look.chip;g.strokeStyle=on?look.bright:look.line;g.lineWidth=on?1.2:.7
      if(on&&look.halo){g.shadowColor=look.halo;g.shadowBlur=26}
      if(look.seal&&!words){
        g.save();g.translate(x,y);g.rotate(a);g.strokeStyle=on?'#fff5b4':'#ff922d'
        g.lineWidth=on?.8:.45
        const d=(on?10:8.4)-(out?.8:0)
        g.strokeRect(-d,-d,2*d,2*d);g.rotate(Math.PI/4);g.strokeRect(-d,-d,2*d,2*d)
        g.restore()
      }
      g.beginPath()
      if(words){
        g.font='720 12px '+typeface
        const w=Math.min(54,g.measureText(label).width+11), from=right>0?x-9:x+9-w
        this.chips.push({x:from,y:y-9.5,w,h:19});g.roundRect(from,y-9.5,w,19,look.seal?3:8);g.fill();g.stroke();g.restore()
        text(label,from+w/2,y+.7,on&&look.seal?13.5:12,on?'#07172c':paper,w-6)
      }else{
        this.chips.push({x:x-9,y:y-9,w:18,h:18});g.arc(x,y,(on?11.5:10)-(out?1:0),0,2*Math.PI);g.fill();g.stroke();g.restore()
        const size=on?20:17
        text(label,x,y+lift(label)*size,size,on?'#07172c':paper)
      }
    })
    if(slot>=0){
      const label=options[slot]
      if(words)text(label,0,1,16,look.bright,50)
      else text(label,0,lift(label)*40,40,look.bright)
    }else if(options.length){
      if(words)drawIcon(g,'turn',0,-6,21,look.bright,right<0)
      else for(const m of [-1,1])drawIcon(g,'turn',m*10,-6,16,look.bright,m<0)
      text('Turn',0,13,9.5,look.bright)
    }else text(!words?'':spelling?'Swipe a letter':'No word yet',0,1,8.5,look.quiet,50)
    return true
  }
}

/** How far each echo trails behind the wrist, in seconds. */
const ECHOES=[.07,.15,.27,.42]
class Ring {
  /** 0 is closed and 1 is open. */
  open=0
  private side:Side
  private look:Look
  private tints:[T.Color,T.Color]
  private fan:Fan
  private lights:Record<'veil'|'glow'|'band'|'star'|'heart'|'beam'|'fan'|'cuff'|'cuff2'|'spark',Light>
  private echoes:Light[]
  private trail=ECHOES.map(()=>0)
  private angle=0
  private spin=0
  private shut=1
  private chosen=false
  private way=1
  constructor(side:Side,look:Look,add:(map:T.Texture|null,size:number,order:number,solid?:boolean)=>Light,maps:Partial<Record<RingPart,T.Texture>>){
    this.side=side;this.look=look;this.tints=look.ringTint(side)
    this.fan=new Fan(side,look.fan)
    const map=(part:RingPart)=>maps[part]??null
    const sheet=canvasMap(this.fan.canvas)
    this.lights={veil:add(map('veil'),162,7,true),glow:add(map('glow'),230,7),band:add(map('band'),176,8),star:add(map('star'),140,8),heart:add(map('heart'),90,8),
      beam:add(map('beam'),176,9),fan:add(sheet,1,10,true),cuff:add(map('band'),176,7),cuff2:add(map('band'),176,7),spark:add(map('glow'),60,11)}
    if(look.shards){
      // Narrow strips cut fill cost and let each line write itself around the hand.
      const strip=(light:Light,inner:number,size:number)=>{
        light.geometry.dispose()
        light.geometry=slice(inner,size/2,Math.PI/2,Math.PI*2,size,size,size/2,72)
      }
      strip(this.lights.band,64,176);strip(this.lights.star,41,140);strip(this.lights.heart,25,90)
      strip(this.lights.cuff,64,176);strip(this.lights.cuff2,64,176)
    }
    const fan=this.lights.fan
    fan.geometry.dispose();fan.geometry=new T.PlaneGeometry(FW/1000,FH/1000)
    this.echoes=ECHOES.map(()=>add(map('echo'),176,8))
  }
  get all():Light[]{return [...Object.values(this.lights),...this.echoes]}
  hide(){
    this.open=0;this.shut=1
    for(const light of this.all)light.visible=false
  }
  private place(light:Light,{at,x,y,z}:Placement,scale:number,turn:number,out:number,opacity:number,tilt=0){
    light.visible=opacity>.004&&!!light.material.map
    if(!light.visible)return
    light.position.copy(at).addScaledVector(z,out/1000*scale)
    light.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z)).multiply(roll.setFromEuler(euler.set(tilt,tilt*.6,turn*radians)))
    light.scale.setScalar(scale)
    light.material.opacity=opacity
  }
  update(s:Session,at:Placement,scale:number,dt:number,wrist:T.Vector3|null,along:T.Vector3,card:T.Vector3){
    const dial=s.dial[this.side], {lights,look:{motion,shine},tints}=this, sense=this.side==='left'?-1:1
    if(dial){
      if(this.shut>0){
        // A new pinch. Unfold from a small spin.
        this.shut=0;this.angle=0;this.trail.fill(0);this.way=1;this.spin=-150*motion.spin
        if(this.open>.3)this.open=.3
      }
      // A pinch too short to be meant shows only a glimmer.
      this.open+=((dial.sure?1:.32)-this.open)*(1-Math.exp(-dt*16))
      this.spin+=(dt*14*motion.spin)+(-this.spin*(1-Math.exp(-dt*7)))*(this.spin<-1?1:0)
      const {inward,outward}=s.ways(this.side), away=dial.turn<0, own=away&&outward!==undefined, count=own?outward!:inward
      const goal=(away?-1:1)*Math.min(shown(Math.abs(dial.turn),own),START*GAIN+count*(own?TIGHT:WIDE))
      if(Math.abs(dial.turn)>START*.5)this.way=dial.turn<0?-1:1
      this.angle+=(goal-this.angle)*(1-Math.exp(-dt*30))
      if(this.fan.draw(dial.options,dial.slot,this.way,s.c.spelling&&!s.check))lights.fan.material.map!.needsUpdate=true
      this.chosen=false
    }else if(this.shut<1){
      if(!this.shut)this.chosen=!!s.ended[this.side]
      this.shut=Math.min(1,this.shut+dt/.3)
      // Nothing chosen: everything turns back to where it began.
      if(!this.chosen){this.angle*=Math.exp(-dt*14);this.spin-=dt*620*motion.spin}
      else this.spin+=dt*240*motion.spin
    }
    if(this.shut>=1){this.hide();return}
    const gone=this.shut*this.shut*(3-2*this.shut), on=this.open*(1-gone)
    const size=scale*(.45+.55*this.open)*(this.chosen?1+motion.grow*gone:1-motion.shrink*gone), a=sense*this.angle, sway=.09*motion.sway*Math.sin(this.spin*radians*3)
    // It is born in the color of the letters and dies in it.
    const magic=clamp((this.open-.4)/.45)*(1-gone)
    for(const light of [lights.band,lights.star,lights.heart,lights.cuff,lights.cuff2])light.material.color.lerpColors(tints[0],tints[1],magic)
    for(const light of [lights.glow,lights.spark,lights.beam,...this.echoes])light.material.color.copy(tints[1])
    const rim=size*this.look.reach
    // Clear labels before the returning keys occupy their space.
    const labels=this.look.shards?clamp(1-this.shut*4.5):1
    if(this.look.shards){
      const trace=(l:Light,delay:number)=>l.geometry.setDrawRange(0,6*Math.ceil(72*clamp((this.open-delay)/(.96-delay))*(1-gone)))
      trace(lights.heart,.14);trace(lights.star,.38);trace(lights.band,.54)
      if(this.chosen){
        lights.band.material.color.lerpColors(tints[1],honey,gone)
        lights.star.material.color.copy(tints[1])
        lights.heart.material.color.copy(honey)
      }
      lights.star.material.color.lerp(honey,magic*.37)
      lights.heart.material.color.lerp(honey,magic*.68)
      if(dial?.slot!==undefined&&dial.options[dial.slot]===SPELL)lights.heart.material.color.copy(jade)
    }
    this.place(lights.veil,at,rim,0,-14,on*.8*labels)
    this.place(lights.glow,at,rim,0,-12,on*(this.chosen?shine.burst:shine.glow))
    this.place(lights.band,at,rim,a+sense*this.spin*.4,-9,on*shine.band,sway)
    this.place(lights.star,at,rim,-a*.8-sense*this.spin,-2,on*shine.star,-sway)
    this.place(lights.heart,at,rim,a*1.6+sense*this.spin*1.5,5,on*shine.heart,sway*.5)
    this.place(lights.beam,at,rim,a,8,on*shine.beam*(dial?.options.length||this.chosen?1:.15))
    this.place(lights.fan,at,size,0,12,labels*(dial?.sure?Math.min(1,on*1.15):on*(dial?0:.9)))
    this.echoes.forEach((light,i)=>{
      const before=this.trail[i]
      this.trail[i]+=(this.angle-before)*(1-Math.exp(-dt/ECHOES[i]))
      // An echo shows only while it trails behind.
      this.place(light,at,rim,sense*this.trail[i],-4-i*5,on*Math.min(1,Math.abs(this.angle-this.trail[i])/14)*shine.echo*(1-.19*i))
    })
    const cuffs=[lights.cuff,lights.cuff2]
    if(!wrist)for(const light of cuffs)light.visible=false
    else{
      const z=back.copy(along).negate(), x=side.crossVectors(at.y,z).normalize(), y=over.crossVectors(z,x)
      cuffs.forEach((light,i)=>this.place(light,{at:centreOf.copy(wrist).addScaledVector(z,.004+.042*i+.03*gone),x,y,z},(i?.52:.62)*(.6+.4*this.open)*(this.chosen?1+.4*gone:1),(i?-1.4:1)*(a+sense*this.spin*1.8),0,on*shine.cuffs[i]))
    }
    // The choice flies into the text.
    this.place(lights.spark,{...at,at:centreOf.copy(at.at).lerp(card,gone)},scale*(1-.5*gone),0,20,this.chosen?shine.spark*(1-gone*.6):0)
  }
}
const honey=new T.Color('#ffda71'), jade=new T.Color('#43ffac')
const matrix=new T.Matrix4(), roll=new T.Quaternion(), euler=new T.Euler()
const back=new T.Vector3(), side=new T.Vector3(), over=new T.Vector3(), centreOf=new T.Vector3()

export class Rings {
  private rings:Record<Side,Ring>
  constructor(scene:T.Scene,look:Look){
    const add=(map:T.Texture|null,size:number,order:number,solid=false)=>{
      const light=lamp(map,new T.PlaneGeometry(size/1000,size/1000),order,solid)
      scene.add(light)
      return light
    }
    const maps=look.ring()
    this.rings={left:new Ring('left',look,add,maps),right:new Ring('right',look,add,maps)}
  }
  get all(){return sides.flatMap(h=>this.rings[h].all.filter(l=>l.material.map))}
  hide(){for(const h of sides)this.rings[h].hide()}
  /** How far the ring of this hand is open, 0 to 1. */
  open(side:Side){return this.rings[side].open}
  update(s:Session,wheels:Record<Side,Placement>,scale:number,dt:number,card:T.Vector3,forearm:(side:Side,at:T.Vector3,along:T.Vector3)=>boolean){
    for(const h of sides)this.rings[h].update(s,wheels[h],scale,dt,forearm(h,wristAt,wristTo)?wristAt:null,wristTo,card)
  }
}
const wristAt=new T.Vector3(), wristTo=new T.Vector3()
