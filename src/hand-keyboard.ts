import * as T from 'three'
import { sides, SPELL } from './composer.ts'
import { prompts } from './check.ts'
import type { Side } from './composer.ts'
import { Hud, amber, paper, soft, task, typeface } from './hud.ts'
import { calm } from './calm.ts'
import { hero } from './hero.ts'
import { canvasMap, lamp } from './light.ts'
import type { Light } from './light.ts'
import type { Look } from './look.ts'
import { Rings } from './ring.ts'
import { parts, Wheel } from './wheel.ts'
import { CARD, Rig, WHEEL } from './rig.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session, Skin } from './session.ts'

export const looks:Record<Skin,Look>={calm,hero}

const CW=440, CH=400, unit=CARD.w/CW
/** The card's text area is this many units high and sits at the bottom. Practice text goes above it. */
const TEXT=188

/** Text, letter groups and choices between the hands. Nothing on it needs a ray. */
class Card extends Hud {
  constructor(state:Session){super(document.createElement('canvas'),state,CW,CH)}
  private frame(y:number,h:number,signal=''){
    looks[this.s.skin].frame(this.g,y,h,sides.some(k=>this.s.dial[k]?.sure),signal)
  }
  draw(){
    const s=this.s,g=this.g,p=s.practice?s.sprint:undefined, top=CH-TEXT
    g.clearRect(0,0,CW,CH)
    this.hits=[]
    if(s.check){this.asking(top);return}
    if(p){
      const drill=s.drill, running=p.phase==='running'||p.phase==='countdown', done=p.phase==='result'
      g.font='600 23px '+typeface
      const lines=this.wrap(p.target,CW-36), high=44+lines.length*31, y=top-8-high
      this.frame(y,high)
      this.txt((drill?.label??p.label)+(done?'  ·  '+p.wpm.toFixed(0)+' words per minute':''),18,y+21,17.5,done?colors.left:soft,640,CW-36,'left')
      const progress=running||done?p.progress(s.c):0, first=y+52
      g.font='600 23px '+typeface
      lines.forEach(({from,to},i)=>{
        this.txt(p.target.slice(from,to),18,first+i*31,23,paper,600,CW-20,'left')
        if(progress>from)this.txt(p.target.slice(from,Math.min(to,progress)),18,first+i*31,23,colors.left,600,CW-20,'left')
      })
    }
    this.frame(top+2,TEXT-5)
    const x=this.writing(22,top+32,CW-60,29,40,2)
    this.groups(x,top+107,16,CW-32,19)
    this.options(top+127)
  }
  /** The check asks for one thing at a time, where the text will be. */
  private asking(top:number){
    const c=this.s.check!, {prompt}=c, color=colors[prompt.side], hand=prompt.side==='left'?'Left hand':'Right hand', {title,how,arrow}=task(prompt,c.options(prompt.side))
    const box=(signal='')=>this.frame(top+2,TEXT-5,signal)
    if(c.paused){
      const [a,b]=c.paused==='menu'?['The menu opened.','Turn your thumb up, as if holding a phone.']:c.paused==='lost'?['I can’t see your '+hand.toLowerCase()+'.','Raise it a little.']:['Paused.','Curl your fingers, thumb on top.']
      box(amber);this.txt(a,CW/2,top+74,29,amber,680,CW-36);this.txt(b,CW/2,top+116,22,paper,560,CW-36)
      return
    }
    if(c.phase==='lead'){
      box(color);this.txt((prompt.side==='left'?'First your left hand':'Now your right hand'),CW/2,top+40,25,color,700,CW-36)
      this.txt('Pinch and hold. Turn. Let go.',CW/2,top+88,29,paper,700,CW-30)
      this.txt('A pinch alone does nothing.',CW/2,top+122,20,soft,560,CW-36)
      this.txt(String(c.count),CW/2,top+158,30,color,740)
      return
    }
    const asked=prompts.filter(p=>p.side===prompt.side&&!p.practice).length
    box(c.done?color:c.slip?amber:'')
    this.txt(hand+(c.number?'  ·  '+c.number+' of '+asked:'  ·  Practice'),CW/2,top+30,20,color,680,CW-36)
    if(c.done){this.icon('check',CW/2,top+92,62,color);this.txt(c.slip?'Right, but '+c.slip+' came too.':'',CW/2,top+154,20,amber,600,CW-30);return}
    this.txt(title,CW/2+(arrow===null?0:-24),top+82,46,paper,740,CW-(arrow===null?30:110))
    if(arrow!==null){this.g.font='740 46px '+typeface;this.icon('arrow',CW/2+Math.min(CW-110,this.g.measureText(title).width)/2+14,top+81,38,color,arrow)}
    this.txt(!c.slip?how:c.slip==='nothing chosen'?'Nothing chosen. Turn further, then let go.':'That was '+c.slip+'. Try again.',CW/2,top+144,21,c.slip?amber:soft,600,CW-30)
  }
  private options(y:number){
    const s=this.s,c=s.c
    const say=(text:string,color=soft)=>{
      this.g.font='560 19px '+typeface
      const lines=this.wrap(text,CW-40).slice(0,2)
      lines.forEach(({from,to},i)=>this.txt(text.slice(from,to).trim(),CW/2,y+25+(i-(lines.length-1)/2)*24,19,color,560,CW-30))
    }
    if(s.message)return say(s.message,colors.left)
    if(s.dial.left?.sure && !s.dial.right?.sure)return say(s.dial.left.slot<0?'Turn to choose. Let go to enter it.':'Let go to enter it.',colors.left)
    if(sides.every(h=>s.mode[h]==='lost'))return say('I can’t see your hands. Raise them a little.',amber)
    const {picker}=c
    if(picker)return say('Swipe to letter '+(c.spellIndex+1)+' of '+c.tokens.length+' with your '+picker.side+' hand.',colors[picker.side])
    if(!c.tokens.length)return say(this.hint())
    const ink=s.dial.right?.sure?colors.right:colors.left, {matches}=c, on=this.current(), more=c.spellIndex!==-1
    // The same order as on the ring. Spell comes last.
    const small=78, w=(CW-20-(more?small:0))/3
    if(!matches.length)this.txt('A new word?',24,y+26,20,soft,560,CW-130,'left')
    if(more){
      const hot=on===matches.length, x=CW-10-small
      this.rect(x+3,y+2,small-6,46,14,hot?ink+'38':'#0000',hot?ink:'#c3d6fc28',hot?2.5:1.2)
      this.txt(SPELL,x+small/2,y+26,18.5,hot?ink:soft,600,small-14)
    }
    matches.forEach((word,i)=>{
      this.rect(10+w*i+3,y+2,w-6,46,14,i===on?ink+'38':'#b8cdff12',i===on?ink:'#c3d6fc35',i===on&&s.dial.right?2.5:1.5)
      this.txt(word,10+w*(i+.5),y+26,23,i===on?ink:paper,620,w-18)
    })
  }
}

const SEGMENTS=20
/** The letters at each thumb and the text between the hands. It follows the hands, not the head. */
export class HandKeyboard {
  rig=new Rig()
  private s:Session
  private skin:Skin
  private sets:Record<Skin,{wheels:Record<Side,Wheel>,rings:Rings,straps:Record<Side,Light>}>
  private card:{draw:Card,mesh:Light}
  private unseen:Light[]
  private leads:Record<Side,T.Mesh>
  private points=Array.from({length:SEGMENTS+1},()=>new T.Vector3())
  private matrix=new T.Matrix4()
  private painted=-1
  private last=NaN
  constructor(scene:T.Scene,s:Session){
    this.s=s;this.skin=s.skin
    const show=(light:Light)=>{scene.add(light);return light}
    // Both looks are ready from the start, so that a change never stops the picture.
    const set=(look:Look)=>{
      const drawings=parts(look), strap=(side:Side)=>show(lamp(canvasMap(look.strap(side)),new T.PlaneGeometry(1,1,SEGMENTS,1),4,true))
      return {wheels:{left:new Wheel('left',scene,look,drawings),right:new Wheel('right',scene,look,drawings)},rings:new Rings(scene,look),straps:{left:strap('left'),right:strap('right')}}
    }
    this.sets={calm:set(calm),hero:set(hero)}
    const draw=new Card(s)
    draw.resize(2)
    const face=canvasMap(draw.panel)
    face.generateMipmaps=false;face.minFilter=T.LinearFilter
    this.card={draw,mesh:show(lamp(face,new T.PlaneGeometry(CW*unit,CH*unit),6,true))}
    this.card.mesh.geometry.translate(0,(CH-TEXT)/2*unit,0)
    const lead=(side:Side)=>{
      const mesh=new T.Mesh(new T.CylinderGeometry(.0006,.0011,1,6),new T.MeshBasicMaterial({color:colors[side],transparent:true,opacity:.4,depthWrite:false,depthTest:false}))
      mesh.renderOrder=3;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
      return mesh
    }
    this.leads={left:lead('left'),right:lead('right')}
    const all=({wheels,rings}:typeof this.sets.calm)=>[...sides.flatMap(h=>wheels[h].all),...rings.all]
    // Taken from the end: first the look in use, then the other one.
    this.unseen=[...all(this.sets[s.skin==='calm'?'hero':'calm']),...all(this.sets[s.skin])]
  }
  get ready(){return this.rig.ready}
  /** `hands` holds the thumb's place on the index finger, or null while a hand is lost or pointing. */
  update(eye:T.Vector3,hands:Record<Side,T.Vector3|null>,now:number,shown:boolean,text:boolean,arms:Record<Side,{forearm(at:T.Vector3,along:T.Vector3):boolean}>){
    const {s,rig}=this, before=this.sets[this.skin], changed=this.skin!==s.skin, dt=Number.isNaN(this.last)?0:Math.min(.05,Math.max(0,(now-this.last)/1000))
    this.last=now
    rig.update(eye,hands,dt)
    this.skin=s.skin
    const {wheels,rings,straps}=this.sets[s.skin]
    if(changed){
      before.rings.hide()
      for(const side of sides){before.wheels[side].hide();before.straps[side].visible=false;wheels[side].rebuild()}
    }
    const visible=shown&&rig.ready
    if(rig.ready)rings.update(s,rig.wheels,rig.scale,dt,rig.card.at,(side,at,along)=>arms[side].forearm(at,along))
    for(const side of sides){
      const strap=straps[side], lead=this.leads[side], hand=hands[side], on=visible&&s.mode[side]!=='pointing'
      wheels[side].update(s,visible,dt,rig.wheels[side],rig.scale,arms[side].forearm(wristAt,wristTo)?wristAt:null,wristTo)
      strap.visible=visible&&text
      if(strap.visible){this.stretch(side,strap);strap.material.opacity=1-.9*rings.open(side)}
      // When the wheel floats well above a resting hand, a thin line shows whose it is.
      const from=hand&&vec.copy(rig.wheels[side].at).addScaledVector(rig.wheels[side].y,-WHEEL*rig.scale*1.38)
      lead.visible=on&&!!from&&rig.wheels[side].at.distanceTo(hand!)>.07
      if(lead.visible){
        const line=dir.subVectors(hand!,from!), length=line.length()
        lead.position.copy(from!).addScaledVector(line,.5);lead.scale.y=length
        lead.quaternion.setFromUnitVectors(yAxis,line.normalize())
      }
    }
    const next=visible?this.unseen.pop():undefined
    if(next && !next.visible){next.visible=true;next.material.opacity=.003;next.scale.setScalar(.001)}
    this.card.mesh.visible=visible&&text
    if(this.card.mesh.visible){
      this.set(this.card.mesh,rig.card)
      if(this.painted!==s.changes){this.painted=s.changes;this.card.draw.draw();this.card.mesh.material.map!.needsUpdate=true}
    }
  }
  private set(mesh:T.Object3D,{at,x,y,z}:Placement){
    mesh.position.copy(at)
    mesh.quaternion.setFromRotationMatrix(this.matrix.makeBasis(x,y,z))
    mesh.scale.setScalar(this.rig.scale)
  }
  private stretch(side:Side,mesh:Light){
    const {rig}=this, at=mesh.geometry.attributes.position as T.BufferAttribute, points=rig.strap(side,this.points)
    points.forEach((p,i)=>{
      const t=i/SEGMENTS, wide=(CARD.h/2-.004)*(1-rig.raised)+.018*rig.raised, half=(.012+(wide-.012)*t*t*(3-2*t))*rig.scale
      dir.subVectors(points[Math.min(SEGMENTS,i+1)],points[Math.max(0,i-1)])
      // Across the strap, in the plane the wearer sees.
      vec.crossVectors(rig.card.z,dir).normalize()
      if(side==='right')vec.negate()
      at.setXYZ(i,p.x+vec.x*half,p.y+vec.y*half,p.z+vec.z*half)
      at.setXYZ(i+SEGMENTS+1,p.x-vec.x*half,p.y-vec.y*half,p.z-vec.z*half)
    })
    at.needsUpdate=true
  }
}
const wristAt=new T.Vector3(), wristTo=new T.Vector3()
const vec=new T.Vector3(), dir=new T.Vector3(), yAxis=new T.Vector3(0,1,0)
