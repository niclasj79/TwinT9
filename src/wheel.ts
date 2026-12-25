import * as T from 'three'
import { bindings, marks } from './composer.ts'
import type { Side } from './composer.ts'
import { drawIcon, paper, typeface } from './hud.ts'
import { around, canvasMap, circle, clamp, cut, ease, EMERALD, GOLD, ICE, lamp, picture, slice, TECH } from './light.ts'
import type { Light } from './light.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

// The letters at one thumb, built like a machine: four plates, a core and a rail around them.
// A held pinch takes it apart into the ring of ring.ts. It locks together again in the same
// time that swipes stay ignored, so a complete wheel with a lit core is a ready hand.
const radians=Math.PI/180
/** Clockwise from the top: the button of each swipe and where its letters lie. */
const plan:[button:number,degrees:number][]=[[7,90],[6,0],[8,-90],[5,180]]
const REST=.19, FIRST=.75, APART=.26
const W=136, TOP=66, LOW=88, PX=7, SHARDS=40
/** Long groups at the sides take two lines, such as ABC over ÅÄ. */
const split=(label:string)=>label.length>4||/[ÅÄÖ]/.test(label)?[label.slice(0,3),label.slice(3)]:[label]

/** A plate with cut outer corners, centred on an angle. */
function plate(g:CanvasRenderingContext2D,a:number,r0:number,r1:number,half:number,corner:number){
  const c=corner/r1
  g.beginPath();g.arc(0,0,r0,a+half,a-half,true)
  g.lineTo(Math.cos(a-half)*(r1-corner),Math.sin(a-half)*(r1-corner));g.arc(0,0,r1,a-half+c,a+half-c)
  g.lineTo(Math.cos(a+half)*(r1-corner),Math.sin(a+half)*(r1-corner));g.closePath()
}
/** Everything with writing. It changes only with the language. */
function letters(g:CanvasRenderingContext2D,side:Side,alphabet:Record<string,string>){
  const color=colors[side], left=side==='left'
  const text=(label:string,x:number,y:number,size:number,ink:string)=>{
    g.font='760 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x,y)
  }
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W*PX,(TOP+LOW)*PX)
  g.setTransform(PX,0,0,PX,W/2*PX,TOP*PX);g.lineJoin='round';g.lineCap='butt'
  for(const [button,degrees] of plan){
    const a=-degrees*radians, dx=Math.round(Math.cos(a)), dy=Math.round(Math.sin(a)), item=bindings.typing.find(t=>t.button===button)!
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
    const label=alphabet[item[side]], lines=dx?split(label):[label], r=45
    lines.forEach((line,i)=>text(line,dx*r,dy*r+(i-(lines.length-1)/2)*10+.4,dx?9.4:11.2,paper))
  }
  g.beginPath();g.arc(0,0,17,0,2*Math.PI);g.fillStyle='#04121ff4';g.fill();g.lineWidth=1.1;g.strokeStyle=color;g.stroke()
  // Below: a held pinch, its turn, and what it offers.
  const label=left?marks.join('  '):'Words', w=left?72:68, x=w/2, y0=63, y1=81
  g.beginPath();g.moveTo(-x+5,y0);g.lineTo(x-5,y0);g.lineTo(x,y0+5);g.lineTo(x,y1-5);g.lineTo(x-5,y1);g.lineTo(-x+5,y1);g.lineTo(-x,y1-5);g.lineTo(-x,y0+5);g.closePath()
  g.fillStyle='#04121fe8';g.fill();g.lineWidth=.6;g.strokeStyle=EMERALD+'a8';g.stroke()
  drawIcon(g,'pinch',-x+10.5,71.6,12,EMERALD,false,0,2.4);drawIcon(g,'turn',-x+23.5,72.6,11,EMERALD,!left,0,2.4)
  text(label,14,72.6,left?13:11,paper)
}

const arc=(g:CanvasRenderingContext2D,r:number,from:number,to:number,w:number)=>{g.lineWidth=w;g.beginPath();g.arc(0,0,r,from*radians,to*radians);g.stroke()}
/** The drawings that both hands share. */
export function parts(){
  return {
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
    },TECH),
    check:picture(24,192,g=>{drawIcon(g,'check',0,.2,21,paper,false,0,2.7)},TECH),
    space:picture(24,192,g=>{drawIcon(g,'space',0,-1.6,21,paper,false,0,2.7)},TECH),
    del:picture(24,192,g=>{drawIcon(g,'del',-.8,0,21,paper,false,0,2.7)},TECH)
  }
}
type Icon='check'|'space'|'del'
/** From this machine's blue to the ring's green. */
const white=new T.Color(1,1,1), green=new T.Color(EMERALD), blue=new T.Color(TECH), shift=new T.Color(green.r/blue.r,green.g/blue.g,green.b/blue.b)
const scatter=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)}

export class Wheel {
  group=new T.Group()
  /** 0 is a complete wheel and 1 is none, with the ring in its place. */
  apart=1
  private side:Side
  private canvas=document.createElement('canvas')
  private g=this.canvas.getContext('2d')!
  private written=''
  private plates:{button:number,degrees:number,glass:Light,hot:Light,kick:number}[]
  private solid:Record<'core'|'label',Light>
  private lamps:Record<'rail'|'sweep'|'mark'|'coil'|'dim'|'turbine'|'bolt'|'shock',Light>
  private icons:Record<Icon,Light>
  private bands:Light[]
  private shards:T.InstancedMesh<T.BufferGeometry,T.MeshBasicMaterial>
  private icon:Icon='space'
  private pop=1
  private lit=0
  private loose=0
  private charge=0
  private first=true
  /** Taken apart and not yet ready again. */
  private broken=true
  private lock=0
  private tap=0
  private until=0
  private clock=0
  private at=90
  private goal=90
  private speed=0
  private shot={heading:90,age:1}
  private wave={age:1,power:0}
  constructor(side:Side,scene:T.Scene,maps:ReturnType<typeof parts>){
    this.side=side
    this.canvas.width=W*PX;this.canvas.height=(TOP+LOW)*PX
    const sheet=canvasMap(this.canvas), whole=2*Math.PI, up=Math.PI/2
    const add=(light:Light)=>{this.group.add(light);return light}
    this.plates=plan.map(([button,degrees])=>{
      const glass=add(lamp(sheet,slice(30,60,degrees*radians-.76,1.52,W,TOP+LOW,TOP),6,true))
      const hot=add(lamp(null,slice(32.5,57,degrees*radians-.63,1.26,1),7));hot.material.color.set(colors[side])
      return {button,degrees,glass,hot,kick:0}
    })
    const label=new T.PlaneGeometry(.076,.022);label.translate(0,-.072,0);cut(label,W,TOP+LOW,TOP)
    this.solid={core:add(lamp(sheet,slice(0,18.5,0,whole,W,TOP+LOW,TOP,40),7,true)),label:add(lamp(sheet,label,6,true))}
    const full=(map:T.Texture,r0:number,r1:number,size:number,order:number)=>add(lamp(map,slice(r0,r1,up,whole,size),order))
    this.lamps={
      rail:add(lamp(maps.rail,slice(62.5,73,-54*radians,288*radians,150),5)),sweep:full(maps.sweep,59,62.4,150,5),
      mark:add(lamp(maps.mark,slice(64.5,74.5,up-.23,.46,150),7)),
      coil:add(lamp(maps.coil,slice(19,27.6,up,whole,64,64,32,48),7)),dim:full(maps.coil,19,27.6,64,7),turbine:full(maps.turbine,26.4,31.4,64,7),
      bolt:add(lamp(maps.bolt,new T.PlaneGeometry(.05,.05),8)),shock:full(maps.shock,40,52,120,8)
    }
    const icon=(name:Icon)=>add(lamp(maps[name],new T.PlaneGeometry(.024,.024),8,true))
    this.icons={check:icon('check'),space:icon('space'),del:icon('del')}
    this.bands=[0,1].map(()=>{const b=lamp(maps.band,slice(41,52.5,0,whole,112),5);scene.add(b);return b})
    const chip=new T.BufferGeometry()
    chip.setAttribute('position',new T.Float32BufferAttribute([0,.0042,0,-.0026,-.002,0,.0034,-.0028,0],3))
    this.shards=new T.InstancedMesh(chip,new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending}),SHARDS)
    this.shards.renderOrder=9;this.shards.frustumCulled=false;this.shards.visible=false
    this.group.add(this.shards);scene.add(this.group);this.group.visible=false
  }
  /** Each drawing goes to the graphics chip when it is first seen. Do that before it is needed. */
  get all():Light[]{return [...this.plates.flatMap(p=>[p.glass,p.hot]),...Object.values(this.solid),...Object.values(this.lamps),...Object.values(this.icons),...this.bands]}
  private set(light:Light,opacity:number,turn=0,scale=1,x=0,y=0,z=0){
    light.visible=opacity>.004
    if(!light.visible)return
    light.material.opacity=opacity
    light.position.set(x,y,z);light.rotation.z=turn*radians;light.scale.setScalar(scale)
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
    const {side,lamps}=this, mode=s.mode[side], dial=s.dial[side], sense=side==='left'?-1:1
    if(!shown || mode==='pointing'){
      // It builds itself again when the hand comes back.
      this.group.visible=false;this.apart=1;this.broken=true;this.charge=0
      for(const b of this.bands)b.visible=false
      return
    }
    if(this.written!==s.c.language){
      this.written=s.c.language
      letters(this.g,side,bindings.alphabets[s.c.language] as Record<string,string>)
      ;(this.solid.core.material.map as T.CanvasTexture).needsUpdate=true
    }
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
    // The twelfth cell closes only while swipes count.
    const goal=lost?0:mode==='typing'&&!this.broken?1:.92*(1-m)
    this.charge+=(goal-this.charge)*near(lost?9:goal===1?70:30)
    this.lock*=Math.exp(-dt*7);this.tap*=Math.exp(-dt*9)
    const {lit}=this, here=lit*(1-m), glow=(light:Light)=>light.material.color.lerpColors(white,shift,m)
    this.plates.forEach((p,i)=>{
      p.kick*=Math.exp(-dt*9)
      const u=clamp(m*1.48-i*.16), q=-u, d=opening?u*u:-(2.2*q*q*q+1.2*q*q), a=p.degrees*radians
      // Off the wheel, twisting toward the wearer. On the way back it snaps in slightly too far.
      const r=.036*d+.0028*this.loose+.0046*p.kick, turn=sense*d*52, size=1-.35*Math.max(0,d)+.04*p.kick, x=Math.cos(a)*r, y=Math.sin(a)*r
      const seen=lit*(1-u*u*u), heat=opening?.5*Math.sin(Math.PI*u):0
      this.set(p.glass,seen,turn,size,x,y,.034*d+.004*p.kick)
      this.set(p.hot,seen*Math.min(1,p.kick*.85+this.lock*.22+heat),turn,size,x,y,.034*d+.0045*p.kick)
    })
    const inside=lit*(1-clamp(m*1.7))
    this.set(this.solid.core,inside,0,1+.1*this.tap,0,0,.002)
    this.set(this.solid.label,lit*(1-clamp(m*2)))
    const icon:Icon=side==='right'?'del':s.c.tokens.length&&!s.check?'check':'space'
    if(icon!==this.icon){this.icon=icon;this.pop=0}
    this.pop=Math.min(1,this.pop+dt/.16)
    for(const name of Object.keys(this.icons) as Icon[])this.set(this.icons[name],name===icon?inside:0,0,(.55+.45*ease(this.pop))*(1+.3*this.tap),0,0,.005)
    // The core fills up as the hand gets ready.
    lamps.coil.geometry.setDrawRange(0,6*Math.round(48*clamp(this.charge)))
    const breath=.72+.1*Math.sin(this.clock*1.5)
    this.set(lamps.dim,here*.2,sense*m*70,1+.7*m)
    this.set(lamps.coil,Math.min(1,here*(breath+.6*this.tap+.5*this.lock)),sense*m*70,1+.7*m+.07*this.tap,0,0,.003)
    this.set(lamps.turbine,here*.75,-this.clock*22-sense*m*160,1+.9*m)
    this.set(lamps.sweep,here*.8,sense*(this.clock*9+m*120),1+.24*m,0,0,-.004)
    // The rail grows to the size of the ring's band and turns green on the way.
    this.set(lamps.rail,lit*Math.min(1,.78+.5*this.lock)*(1-m*m),-sense*m*45,1+.2*m,0,0,-.007)
    const far=((this.goal-this.at)%360+540)%360-180
    this.speed+=(far*260-this.speed*23)*dt;this.at+=this.speed*dt
    this.set(lamps.mark,here,this.at-90,1+.2*m,0,0,.001)
    for(const light of Object.values(lamps))glow(light)
    const {shot,wave}=this
    shot.age=Math.min(1,shot.age+dt/.24);wave.age=Math.min(1,wave.age+dt/.3)
    const way=shot.heading*radians, out=.052+.034*ease(shot.age)
    this.set(lamps.bolt,here*(1-shot.age),shot.heading-90,.9+.35*shot.age,Math.cos(way)*out,Math.sin(way)*out,.008)
    this.set(lamps.shock,here*wave.power*(1-wave.age)*.9,0,.42+1.25*ease(wave.age),0,0,.006)
    this.fly(m,sense)
    this.bands.forEach((b,i)=>{
      b.visible=!!wrist&&here>.02
      if(!b.visible)return
      const z=back.copy(along).negate(), x=across.crossVectors(at.y,z).normalize(), y=over.crossVectors(z,x)
      b.position.copy(wrist!).addScaledVector(z,.004+.042*i)
      b.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z)).multiply(roll.setFromAxisAngle(front,(i?-1:1)*(this.at*.35+this.clock*5+m*90)*radians))
      b.scale.setScalar((i?.86:1)*(1+.05*this.lock));b.material.opacity=here*(i?.34:.55)+.3*this.lock;glow(b)
    })
  }
  /** Splinters of the plates fly out and settle where the ring's signs will be, and back again. */
  private fly(m:number,sense:number){
    const {shards}=this
    shards.visible=m>0&&m<1
    if(!shards.visible)return
    for(let i=0;i<SHARDS;i++){
      const t=clamp(m*1.3-scatter(i,1)*.3), e=ease(t), hop=Math.sin(Math.PI*t)
      const from=plan[i%4][1]+(scatter(i,2)-.5)*70, to=i/SHARDS*360+sense*150
      const a=(from+(to-from)*e)*radians, r=(34+scatter(i,3)*22)*(1-e)+74*e+14*hop
      dot.position.set(Math.cos(a)*r/1000,Math.sin(a)*r/1000,.026*hop)
      dot.rotation.set(t*5*scatter(i,4),t*4,a+t*7);dot.scale.setScalar(hop*(.7+scatter(i,5)))
      dot.updateMatrix();shards.setMatrixAt(i,dot.matrix)
      shards.setColorAt(i,tint.lerpColors(blue,green,e))
    }
    shards.instanceMatrix.needsUpdate=true
    if(shards.instanceColor)shards.instanceColor.needsUpdate=true
  }
}
const matrix=new T.Matrix4(), roll=new T.Quaternion(), front=new T.Vector3(0,0,1), dot=new T.Object3D(), tint=new T.Color()
const back=new T.Vector3(), across=new T.Vector3(), over=new T.Vector3()
