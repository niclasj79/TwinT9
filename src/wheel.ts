import * as T from 'three'
import { bindings } from './composer.ts'
import type { Side } from './composer.ts'
import { drawIcon, paper, tapIcon } from './hud.ts'
import { canvasMap, clamp, cut, ease, lamp, picture, slice } from './light.ts'
import type { Light } from './light.ts'
import { LOW, plan, PX, TOP, W } from './look.ts'
import type { Labels, Look, WheelPart } from './look.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

// The letters at one thumb: four plates and a core. A held pinch takes the wheel apart and the
// ring of ring.ts takes its place. It comes together again in the same time that swipes stay
// ignored, so a complete wheel with a full core is a ready hand. A look decides how that is drawn.
const radians=Math.PI/180
const REST=.19, FIRST=.75, APART=.26, SHARDS=40

const icons=['check','space','spell','del'] as const
type Icon=typeof icons[number]
const iconPicture=(name:Icon,x=0,y=.2,size=21)=>picture(24,192,g=>{g.shadowBlur=0;drawIcon(g,name,x,y,size,paper,false,0,2.7)})
/** The drawings that both hands share. */
export const parts=(look:Look)=>({...look.wheel(),
  icons:{check:iconPicture('check'),space:iconPicture('space',0,-1.6),spell:iconPicture('spell',0,0,23),del:iconPicture('del',-.8,0)}})
const scatter=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)}

// Raise the enamel face and roll its metal edges away from the viewer.
function armor(degrees:number){
  const plate=new T.RingGeometry(.030,.060,20,6,degrees*radians-.76,1.52)
  const p=plate.attributes.position
  for(let i=0;i<p.count;i++){
    const edge=Math.min(i%21,20-i%21)
    p.setZ(i,[0,.004,.005,.005,.005,.004,0][Math.floor(i/21)]-.002*Math.max(0,2-edge))
  }
  cut(plate,W,TOP+LOW,TOP)
  return plate
}

export class Wheel {
  group=new T.Group()
  /** 0 is a complete wheel and 1 is none, with the ring in its place. */
  apart=1
  private side:Side
  private look:Look
  private canvas=document.createElement('canvas')
  private g=this.canvas.getContext('2d')!
  private written=''
  private plates:{button:number,degrees:number,glass:Light,hot:Light,kick:number}[]
  private solid:Record<'core'|'label',Light>
  private lamps:Record<'rail'|'sweep'|'mark'|'coil'|'dim'|'turbine'|'bolt'|'shock',Light>
  private icons:Record<Icon,Light>
  private bands:Light[]
  private shards?:T.InstancedMesh<T.BufferGeometry,T.MeshBasicMaterial>
  private tints:[T.Color,T.Color]
  private icon:Icon|''='space'
  private pop=1
  private lit=0
  private loose=0
  private charge=0
  private first=true
  /** Taken apart and not yet ready again. */
  private broken=true
  private lock=0
  private tap=0
  /** Bright while this wheel can be used. Low while the other one picks a letter. */
  private wanted=1
  /** The label below. A held pinch has nothing to offer while spelling. */
  private offer=1
  /** New letters on the plates arrive with a small pop. */
  private fresh=1
  private until=0
  private clock=0
  private at=90
  private goal=90
  private speed=0
  private shot={heading:90,age:1}
  private wave={age:1,power:0}
  constructor(side:Side,scene:T.Scene,look:Look,maps:ReturnType<typeof parts>){
    this.side=side;this.look=look;this.tints=look.wheelTint(side)
    this.canvas.width=W*PX;this.canvas.height=(TOP+LOW)*PX
    const sheet=canvasMap(this.canvas), whole=2*Math.PI, up=Math.PI/2
    const add=(light:Light)=>{this.group.add(light);return light}
    this.plates=plan.map(([button,degrees])=>{
      const glass=add(lamp(sheet,look.shards?armor(degrees):slice(30,60,degrees*radians-.76,1.52,W,TOP+LOW,TOP),6,true))
      const hot=add(lamp(null,slice(32.5,57,degrees*radians-.63,1.26,1),7));hot.material.color.set(colors[side])
      return {button,degrees,glass,hot,kick:0}
    })
    const label=new T.PlaneGeometry(.118,.022);label.translate(0,-.072,0);cut(label,W,TOP+LOW,TOP)
    this.solid={core:add(lamp(sheet,slice(0,18.5,0,whole,W,TOP+LOW,TOP,40),7,true)),label:add(lamp(sheet,label,6,true))}
    const map=(part:WheelPart)=>maps[part]??null
    const full=(part:WheelPart,r0:number,r1:number,size:number,order:number)=>add(lamp(map(part),slice(r0,r1,up,whole,size),order))
    this.lamps={
      // Only on the outside. The text and the other circle take the rest.
      rail:add(lamp(map('rail'),slice(62.5,73,(side==='left'?130:-54)*radians,104*radians,150),5)),sweep:full('sweep',59,62.4,150,5),
      mark:add(lamp(map('mark'),slice(52,62,up-.27,.54,150),7)),
      coil:add(lamp(map('coil'),slice(19,27.6,up,whole,64,64,32,48),7)),dim:full('coil',19,27.6,64,7),turbine:full('turbine',26.4,31.4,64,7),
      bolt:add(lamp(map('bolt'),new T.PlaneGeometry(.05,.05),8)),shock:full('shock',40,52,120,8)
    }
    this.icons=Object.fromEntries(icons.map(name=>[name,add(lamp(maps.icons[name],new T.PlaneGeometry(.024,.024),8,true))])) as Record<Icon,Light>
    this.bands=maps.band?[0,1].map(()=>{const b=lamp(maps.band!,slice(41,52.5,0,whole,112),5);scene.add(b);return b}):[]
    if(look.shards){
      const chip=new T.BufferGeometry()
      chip.setAttribute('position',new T.Float32BufferAttribute([0,.0042,0,-.0026,-.002,0,.0034,-.0028,0],3))
      this.shards=new T.InstancedMesh(chip,new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending}),SHARDS)
      for(const p of this.plates)p.hot.material.forceSinglePass=true
      this.shards.material.forceSinglePass=true;this.shards.renderOrder=7.4;this.shards.frustumCulled=false;this.shards.visible=false
      this.group.add(this.shards)
    }
    scene.add(this.group);this.group.visible=false
  }
  /** Each drawing goes to the graphics chip when it is first seen. Do that before it is needed. */
  get all():Light[]{return [...this.plates.flatMap(p=>[p.glass,p.hot]),...Object.values(this.solid),...Object.values(this.lamps).filter(l=>l.material.map),...Object.values(this.icons),...this.bands]}
  /** Every cell of the core is lit: swipes count now. */
  get full(){const {coil}=this.lamps;return this.group.visible&&coil.visible&&coil.geometry.drawRange.count===6*48}
  hide(){
    this.group.visible=false;this.apart=1;this.broken=true;this.charge=0
    for(const b of this.bands)b.visible=false
  }
  /** Build the wheel slowly and with a wave, as when it is seen for the first time. */
  rebuild(){this.first=true;this.wave={age:0,power:1}}
  private set(light:Light,opacity:number,turn=0,scale=1,x=0,y=0,z=0){
    light.visible=opacity>.004
    if(!light.visible)return
    light.material.opacity=opacity
    light.position.set(x,y,z);light.rotation.z=turn*radians;light.scale.setScalar(scale)
  }
  private write(s:Session){
    const {side}=this, {picker}=s.c, picks=picker?.side===side?picker.letters:undefined
    const key=s.c.language+(picks?Object.values(picks).join(''):'')
    if(key===this.written)return
    if(this.written)this.fresh=0
    this.written=key
    const alphabet=bindings.alphabets[s.c.language] as Record<string,string>
    const labels:Labels=picks??Object.fromEntries(bindings.typing.filter(t=>t.button!==9).map(t=>[t.button,alphabet[t[side]]]))
    this.look.letters(this.g,side,labels)
    this.solid.core.material.map!.needsUpdate=true
  }
  private listen(s:Session){
    const flash=s.flash[this.side]
    if(!flash || s.until[this.side]===this.until)return
    this.until=s.until[this.side]
    const button=/^(?:left|right)([5-9])$/.exec(flash)?.[1]
    if(!button)return
    const hit=this.plates.find(p=>p.button===+button)
    this.wave={age:0,power:hit?.4:1}
    if(hit){hit.kick=1;this.goal=hit.degrees;this.shot={heading:hit.degrees,age:0}}
    else this.tap=1
  }
  update(s:Session,shown:boolean,dt:number,at:Placement,scale:number,wrist:T.Vector3|null,along:T.Vector3){
    const {side,lamps,look:{motion,shine},tints}=this, mode=s.mode[side], dial=s.dial[side], sense=side==='left'?-1:1
    // It builds itself again when the hand comes back.
    if(!shown || mode==='pointing'){this.hide();return}
    this.write(s)
    const near=(rate:number)=>1-Math.exp(-dt*rate), opening=!!dial?.sure
    this.listen(s)
    this.clock+=dt
    this.group.visible=true
    this.group.position.copy(at.at);this.group.quaternion.setFromRotationMatrix(matrix.makeBasis(at.x,at.y,at.z));this.group.scale.setScalar(scale)
    this.apart=clamp(this.apart+(opening?dt/APART:-dt/(this.first?FIRST:REST)))
    if(opening)this.broken=true
    if(!this.apart)this.first=false
    if(this.broken && !this.apart && mode==='typing'){this.broken=false;this.lock=1}
    const m=this.apart, lost=mode==='lost'||mode==='unsupported'
    this.lit+=((lost?.3:this.broken||mode!=='changing'?1:.75)-this.lit)*near(18)
    this.loose+=((dial&&!opening?1:0)-this.loose)*near(26)
    // The other hand needs the space, or the attention, for a moment.
    const other=side==='left'?'right':'left', busy=s.dial[other]?.sure&&!dial
    this.wanted+=((s.c.picker && !s.check && s.c.picker.side!==side?.28:busy?.42:1)-this.wanted)*near(16)
    this.offer+=((s.c.picker&&!s.check?.2:1)-this.offer)*near(16)
    this.fresh=Math.min(1,this.fresh+dt/.16)
    // The twelfth cell closes only while swipes count.
    const goal=lost?0:mode==='typing'&&!this.broken?1:.92*(1-m)
    this.charge+=(goal-this.charge)*near(lost?9:goal===1?70:30)
    this.lock*=Math.exp(-dt*7);this.tap*=Math.exp(-dt*9)
    const {lit}=this, here=lit*(1-m), glow=(light:Light)=>light.material.color.lerpColors(tints[0],tints[1],m)
    const written=ease(this.fresh)
    this.plates.forEach((p,i)=>{
      p.kick*=Math.exp(-dt*9)
      const u=clamp(m*1.48-i*.16), q=-u, d=opening?u*u:-(2.2*q*q*q+1.2*q*q), a=p.degrees*radians
      // Off the wheel, toward the wearer. On the way back it snaps in slightly too far.
      const r=motion.fly*d+motion.hover*this.loose+motion.kick*p.kick, turn=sense*d*motion.twist, size=(1-.35*Math.max(0,d)+.04*p.kick)*(.93+.07*written)
      const x=Math.cos(a)*r, y=Math.sin(a)*r, seen=lit*(1-u*u*u)*this.wanted*(.4+.6*written), heat=opening?motion.flash*2.3*Math.sin(Math.PI*u):0
      this.set(p.glass,seen,turn,size,x,y,motion.lift*d+.004*p.kick)
      this.set(p.hot,seen*Math.min(1,p.kick*.85+this.lock*motion.flash+heat),turn,size,x,y,motion.lift*d+.0045*p.kick)
      if(this.shards){
        // Hinge about the tangent, then fold the face edge-on into the vortex.
        const tilt=1.42*ease(u), z=motion.lift*d-.004*p.kick
        p.glass.rotation.set(Math.sin(a)*tilt,-Math.cos(a)*tilt,turn*radians,'ZXY')
        p.hot.rotation.copy(p.glass.rotation)
        p.glass.position.z=z;p.hot.position.z=z+.0055
        p.hot.material.color.lerpColors(this.look.shards![0],this.look.shards![1],ease(u))
      }
    })
    const inside=lit*(1-clamp(m*1.7))
    this.set(this.solid.core,inside,0,1+.1*this.tap,0,0,.002)
    this.set(this.solid.label,lit*(1-clamp(m*2))*this.offer)
    const icon=side==='right'?'del':tapIcon(s)
    if(icon!==this.icon){this.icon=icon;this.pop=0}
    this.pop=Math.min(1,this.pop+dt/.16)
    for(const name of icons)this.set(this.icons[name],name===icon?inside:0,0,(.55+.45*ease(this.pop))*(1+.3*this.tap),0,0,.005)
    // The core fills up as the hand gets ready.
    lamps.coil.geometry.setDrawRange(0,6*Math.round(48*clamp(this.charge)))
    const breath=shine.coil+motion.breathe*Math.sin(this.clock*1.5), {spin}=motion
    this.set(lamps.dim,here*shine.dim,sense*m*70*spin,1+.7*m*spin)
    this.set(lamps.coil,Math.min(1,here*(breath+.6*this.tap+.5*this.lock)),sense*m*70*spin,1+.7*m*spin+.07*this.tap,0,0,.003)
    this.set(lamps.turbine,here*shine.turbine,-this.clock*22-sense*m*160,1+.9*m)
    if(this.shards){
      lamps.turbine.position.z=.006+.009*this.loose
      lamps.turbine.rotation.z+=sense*(this.clock*1.25+this.loose*2+m*4)
      this.solid.core.position.z+=.006*this.loose
      lamps.coil.material.opacity=Math.min(1,lamps.coil.material.opacity+.35*this.loose)
    }
    this.set(lamps.sweep,here*shine.sweep,sense*(this.clock*9+m*120),1+.24*m,0,0,-.004)
    // The rail grows to the size of the ring's band and takes its color on the way.
    this.set(lamps.rail,shine.rail&&lit*Math.min(1,shine.rail+.5*this.lock)*(1-m*m),-sense*m*45,1+.2*m,0,0,-.007)
    const far=((this.goal-this.at)%360+540)%360-180
    this.speed+=(far*260-this.speed*23)*dt;this.at+=this.speed*dt
    this.set(lamps.mark,here*shine.mark*this.wanted,this.at-90,1+.2*m,0,0,.001)
    for(const light of Object.values(lamps))glow(light)
    const {shot,wave}=this
    shot.age=Math.min(1,shot.age+dt/.24);wave.age=Math.min(1,wave.age+dt/.3)
    const way=shot.heading*radians, out=.052+.034*ease(shot.age)
    this.set(lamps.bolt,here*(1-shot.age)*shine.bolt,shot.heading-90,.9+.35*shot.age,Math.cos(way)*out,Math.sin(way)*out,.008)
    this.set(lamps.shock,lit*(this.first?1:1-m)*wave.power*(1-wave.age)*shine.shock,0,.42+1.25*ease(wave.age),0,0,.006)
    if(this.shards)this.fly(this.shards,m,sense)
    this.bands.forEach((b,i)=>{
      b.visible=!!wrist&&here>.02
      if(!b.visible)return
      const z=back.copy(along).negate(), x=across.crossVectors(at.y,z).normalize(), y=over.crossVectors(z,x)
      b.position.copy(wrist!).addScaledVector(z,.004+.042*i)
      b.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z)).multiply(roll.setFromAxisAngle(front,(i?-1:1)*(this.at*.35+this.clock*5+m*90)*radians))
      b.scale.setScalar((i?.86:1)*(1+.05*this.lock));b.material.opacity=here*shine.bands[i]+.3*this.lock;glow(b)
    })
  }
  /** Splinters of the plates fly out and settle where the ring's signs will be, and back again. */
  private fly(shards:NonNullable<Wheel['shards']>,m:number,sense:number){
    shards.visible=m>0&&m<1
    if(!shards.visible)return
    const [from,to]=this.look.shards!
    for(let i=0;i<SHARDS;i++){
      const t=clamp(m*1.3-scatter(i,1)*.3), e=ease(t), hop=Math.sin(Math.PI*t)
      const start=plan[i%4][1]+(scatter(i,2)-.5)*70, end=i/SHARDS*360+sense*150
      const a=(start+(end-start+360*sense)*e)*radians, r=(34+scatter(i,3)*22)*(1-e)+74*e+14*hop
      dot.position.set(Math.cos(a)*r/1000,Math.sin(a)*r/1000,(.018+.028*scatter(i,6))*hop)
      dot.rotation.set(t*5*scatter(i,4),t*4,a+t*7);dot.scale.set(hop*.84,hop*(1+scatter(i,5)*2),hop)
      dot.updateMatrix();shards.setMatrixAt(i,dot.matrix)
      shards.setColorAt(i,tint.lerpColors(from,to,e))
    }
    shards.instanceMatrix.needsUpdate=true
    if(shards.instanceColor)shards.instanceColor.needsUpdate=true
  }
}
const matrix=new T.Matrix4(), roll=new T.Quaternion(), front=new T.Vector3(0,0,1), dot=new T.Object3D(), tint=new T.Color()
const back=new T.Vector3(), across=new T.Vector3(), over=new T.Vector3()
