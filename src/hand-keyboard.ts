import * as T from 'three'
import { sides } from './composer.ts'
import type { Side } from './composer.ts'
import { calm } from './calm.ts'
import { HeroEffects } from './hero-effects.ts'
import { hero } from './hero.ts'
import { canvasMap, lamp } from './light.ts'
import type { Light } from './light.ts'
import { Card, CH, CW, PRACTICE } from './card.ts'
import { DIP, UNIT } from './look.ts'
import type { Look } from './look.ts'
import { Lead } from './lead.ts'
import { Rings } from './ring.ts'
import { parts, Wheel } from './wheel.ts'
import { Rig } from './rig.ts'
import type { Placement } from './rig.ts'
import type { Session, Skin } from './session.ts'

/** Everything at the hands: one body with the text and a circle for each thumb, and a line to each hand. */
export class HandKeyboard {
  rig=new Rig()
  private s:Session
  private skin:Skin
  private sets:Record<Skin,{wheels:Record<Side,Wheel>,rings:Rings,body:Light}>
  private card:{draw:Card,mesh:Light}
  private unseen:Light[]
  private warming?:Light
  private leads:Record<Side,Lead>
  private matrix=new T.Matrix4()
  private painted=-1
  private last=NaN
  /** 0 to 1: the circles make room for each other while both rings are open. */
  private room=0
  private fx:HeroEffects
  private tips:Record<Side,T.Vector3|null>={left:null,right:null}
  intensity={left:0,right:0}
  constructor(scene:T.Scene,s:Session,sky?:T.Texture){
    this.fx=new HeroEffects(scene,sky)
    this.s=s;this.skin=s.skin
    const show=(light:Light)=>{scene.add(light);return light}
    // Both looks are ready from the start, so that a change never stops the picture.
    const set=(look:Look)=>{
      const drawings=parts(look)
      return {wheels:{left:new Wheel('left',scene,look,drawings),right:new Wheel('right',scene,look,drawings)},rings:new Rings(scene,look),body:show(casing(look))}
    }
    this.sets={calm:set(calm),hero:set(hero)}
    const draw=new Card(s)
    draw.resize(1.75)
    const face=canvasMap(draw.panel)
    face.generateMipmaps=false;face.minFilter=T.LinearFilter
    const unit=UNIT/1000
    // Above the ring's shade, so that the words stay clear, and below its signs.
    this.card={draw,mesh:show(lamp(face,new T.PlaneGeometry(CW*unit,CH*unit),7.5,true))}
    this.card.mesh.geometry.translate(0,(PRACTICE-DIP)/2*unit,0)
    this.leads={left:new Lead('left',scene),right:new Lead('right',scene)}
    const all=({wheels,rings,body}:typeof this.sets.calm)=>[...sides.flatMap(h=>wheels[h].all),...rings.all,body]
    // Each luminous sheet is a single surface. No second transparent back-face pass.
    for(const light of all(this.sets.hero))light.material.forceSinglePass=true
    // Taken from the end: first the look in use, then the other one.
    this.unseen=[...all(this.sets[s.skin==='calm'?'hero':'calm']),...sides.flatMap(h=>this.leads[h].all),...all(this.sets[s.skin])]
  }
  get ready(){return this.rig.ready}
  /** `hands` holds the thumb's place on the index finger, or null while a hand is lost or pointing. */
  update(eye:T.Vector3,hands:Record<Side,T.Vector3|null>,now:number,shown:boolean,text:boolean,arms:Record<Side,{forearm(at:T.Vector3,along:T.Vector3):boolean,tip?:T.Vector3}>){
    const {s,rig}=this, before=this.sets[this.skin], changed=this.skin!==s.skin, dt=Number.isNaN(this.last)?0:Math.min(.05,Math.max(0,(now-this.last)/1000))
    if(this.warming){this.warming.visible=false;this.warming=undefined}
    this.last=now
    this.room+=((sides.every(h=>s.dial[h]?.sure)?1:0)-this.room)*(1-Math.exp(-dt*14))
    rig.update(eye,hands,dt,.024*this.room*rig.scale)
    this.skin=s.skin
    const {wheels,rings,body}=this.sets[s.skin]
    if(changed){
      before.rings.hide();before.body.visible=false
      for(const side of sides){before.wheels[side].hide();wheels[side].rebuild()}
    }
    const visible=shown&&rig.ready
    if(this.skin==='hero'&&!visible)rings.hide()
    else if(rig.ready)rings.update(s,rig.wheels,rig.scale,dt,rig.card.at,(side,at,along)=>arms[side].forearm(at,along))
    for(const side of sides){
      wheels[side].update(s,visible,dt,rig.wheels[side],rig.scale,arms[side].forearm(wristAt,wristTo)?wristAt:null,wristTo)
      this.leads[side].update(s,rig,hands[side],visible&&s.mode[side]!=='pointing',dt)
    }
    body.visible=visible&&text
    if(body.visible){this.set(body,rig.board);body.material.opacity=1}
    if(this.skin==='hero'&&visible){
      for(const h of sides){
        this.tips[h]=hands[h]?(arms[h].tip??hands[h]):null
        const dial=s.dial[h]
        this.intensity[h]+=((dial?.sure?1:dial?.36:s.flash[h]?.23:0)-this.intensity[h])*(1-Math.exp(-dt*13))
      }
      this.fx.update(s,rig,rings,eye,this.tips,dt)
      body.material.color.setRGB(1+.25*(this.intensity.left+this.intensity.right),1,1)
    }else{
      this.fx.hide();this.intensity.left=this.intensity.right=0
    }
    const next=visible?this.unseen.pop():undefined
    if(next && !next.visible){this.warming=next;next.visible=true;next.material.opacity=.003;next.scale.setScalar(.001)}
    this.card.mesh.visible=visible&&text
    if(this.card.mesh.visible){
      this.card.mesh.renderOrder=s.skin==='hero'?9.5:7.5
      this.set(this.card.mesh,rig.card)
      if(this.painted!==s.changes){this.painted=s.changes;this.card.draw.draw();this.card.mesh.material.map!.needsUpdate=true}
    }
  }
  private set(mesh:T.Object3D,{at,x,y,z}:Placement){
    mesh.position.copy(at)
    mesh.quaternion.setFromRotationMatrix(this.matrix.makeBasis(x,y,z))
    mesh.scale.setScalar(this.rig.scale)
  }
}
/** The body of a look, painted once. */
const BODY={w:290,h:236,px:4}
function casing(look:Look){
  const k=document.createElement('canvas'), g=k.getContext('2d')!, {w,h,px}=BODY
  k.width=w*px;k.height=h*px
  // More of it lies above the middle, where the text is.
  const middle=h-84
  g.setTransform(px,0,0,px,w/2*px,middle*px);look.body(g)
  const mesh=lamp(canvasMap(k),new T.PlaneGeometry(w/1000,h/1000),4,true)
  mesh.geometry.translate(0,(middle-h/2)/1000,0)
  return mesh
}
const wristAt=new T.Vector3(), wristTo=new T.Vector3()
