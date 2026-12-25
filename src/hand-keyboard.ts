import * as T from 'three'
import { bindings, marks, sides } from './composer.ts'
import type { Side } from './composer.ts'
import { Hud, amber, paper, soft, typeface } from './hud.ts'
import { CARD, Rig, WHEEL } from './rig.ts'
import type { Placement } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

const CW=440, CH=400, unit=CARD.w/CW
/** The card's text area is this many units high and sits at the bottom. Practice text goes above it. */
const TEXT=188

/** Text, letter groups and choices between the hands. Nothing on it needs a ray. */
class Card extends Hud {
  constructor(state:Session){super(document.createElement('canvas'),state,CW,CH)}
  draw(){
    const s=this.s,g=this.g,p=s.practice?s.sprint:undefined, top=CH-TEXT
    g.clearRect(0,0,CW,CH)
    this.hits=[]
    if(p){
      const drill=s.drill, running=p.phase==='running'||p.phase==='countdown', done=p.phase==='result'
      g.font='600 23px '+typeface
      const lines=this.wrap(p.target,CW-36), high=44+lines.length*31+(drill?.note?26:0), y=top-8-high
      this.rect(3,y,CW-6,high,20,'#0a1a30d8','#cfe6ff45',1.4)
      this.txt((drill?.label??p.label)+(done?'  ·  '+p.wpm.toFixed(0)+' words per minute':''),18,y+21,17.5,done?colors.left:soft,640,CW-36,'left')
      if(drill?.note)this.txt(drill.note,18,y+47,20,amber,640,CW-36,'left')
      const progress=running||done?p.progress(s.c):0, first=y+52+(drill?.note?26:0)
      g.font='600 23px '+typeface
      lines.forEach(({from,to},i)=>{
        this.txt(p.target.slice(from,to),18,first+i*31,23,paper,600,CW-20,'left')
        if(progress>from)this.txt(p.target.slice(from,Math.min(to,progress)),18,first+i*31,23,colors.left,600,CW-20,'left')
      })
    }
    this.rect(3,top+2,CW-6,TEXT-5,24,'#0a1a30de','#cfe6ff55',1.4)
    const x=this.writing(22,top+32,CW-60,29,40,2)
    this.groups(x,top+107,16,CW-32,19)
    this.options(top+127)
  }
  private options(y:number){
    const s=this.s,c=s.c,w=(CW-20)/3
    const say=(text:string,color=soft)=>{
      this.g.font='560 19px '+typeface
      const lines=this.wrap(text,CW-40).slice(0,2)
      lines.forEach(({from,to},i)=>this.txt(text.slice(from,to).trim(),CW/2,y+25+(i-(lines.length-1)/2)*24,19,color,560,CW-30))
    }
    if(s.message)return say(s.message,colors.left)
    if(sides.every(h=>s.mode[h]==='lost'))return say('I can’t see your hands. Raise them a little.',amber)
    if(c.spelling)return say('Open a palm outward to pick letter '+(c.spellIndex+1)+'.',colors.left)
    if(!c.tokens.length)return say(this.hint())
    const matches=c.matches, on=c.pick??(c.exact?0:-1)
    if(!matches.length)return say('Unknown word. Open a palm outward to spell it.')
    matches.forEach((word,i)=>{
      this.rect(10+w*i+3,y+2,w-6,46,14,i===on?'#74ffe528':'#b8cdff12',i===on?'#82ffe4a0':'#c3d6fc35',1.5)
      this.txt(word,10+w*(i+.5),y+26,23,i===on?colors.left:paper,620,w-18)
    })
  }
}

// Wheel drawings are measured in millimetres around the thumb.
const WW=136, WT=62, WB=88, PX=6
const way:Record<number,[number,number]>={5:[-1,0],6:[1,0],7:[0,-1],8:[0,1]}
/** Long groups at the sides take two lines, such as ABC over ÅÄ. */
const split=(label:string)=>label.length>4||/[ÅÄÖ]/.test(label)?[label.slice(0,3),label.slice(3)]:[label]

class Wheel {
  side:Side
  canvas=document.createElement('canvas')
  g=this.canvas.getContext('2d')!
  private key=''
  constructor(side:Side){this.side=side;this.canvas.width=WW*PX;this.canvas.height=(WT+WB)*PX}
  /** Draw only when something on this wheel changed. True when it did. */
  draw(s:Session):boolean{
    const {side,g}=this, mode=s.mode[side], alpha=mode==='lost'?.3:.45+.55*Math.max(0,Math.min(1,(s.strength[side]-.38)/.62)), pressed=s.flash[side]
    const key=[s.c.language,pressed,alpha.toFixed(2)].join()
    if(key===this.key)return false
    this.key=key
    const color=colors[side], alphabet=bindings.alphabets[s.c.language] as Record<string,string>
    const text=(label:string,x:number,y:number,size:number,ink:string)=>{
      g.font='720 '+size+'px '+typeface;g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x,y)
    }
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,this.canvas.width,this.canvas.height)
    g.setTransform(PX,0,0,PX,WW/2*PX,WT*PX);g.globalAlpha=alpha;g.lineJoin='round'
    for(const item of bindings.typing){
      const dir=way[item.button]
      if(!dir)continue
      // A pressed letter moves outward, the way the thumb went.
      const on=pressed===side+item.button, out=on?3:0, a=Math.atan2(dir[1],dir[0]), half=.64, r0=31+out, r1=55+out, back=on?color:'#0a1c31dd'
      g.beginPath();g.arc(0,0,r1,a-half,a+half);g.arc(0,0,r0,a+half,a-half,true);g.closePath()
      g.lineWidth=3;g.fillStyle=g.strokeStyle=back;g.stroke();g.fill()
      g.lineWidth=.7;g.strokeStyle=color+(on?'':'b0');g.beginPath();g.arc(0,0,r1+1.4,a-half,a+half);g.stroke()
      const lines=dir[0]?split(alphabet[item[side]]):[alphabet[item[side]]], r=(r0+r1)/2+.5, size=dir[0]?10.2:10.8
      lines.forEach((line,i)=>text(line,dir[0]*r,dir[1]*r+(i-(lines.length-1)/2)*10+.4,size,on?'#07172c':paper))
    }
    const tap=pressed===side+'9', pinch=pressed===side+'0', left=side==='left'
    g.lineWidth=1;g.strokeStyle=paper+(tap?'':'90');g.beginPath();g.arc(0,0,tap?13:9.5,0,2*Math.PI);g.stroke()
    // Below the wheel, tap on the outer side and pinch on the inner side.
    const labels:[string,number,boolean][]=left?[['Accept',38,tap],[marks.join(' '),42,pinch]]:[['Next word',54,pinch],['Delete',36,tap]]
    let x=-(labels[0][1]+labels[1][1]+3)/2
    for(const [label,w,on] of labels){
      const pinching=label!=='Accept'&&label!=='Delete', middle=x+w/2, ink=on?'#07172c':color
      g.beginPath();g.roundRect(x,64,w,15,6);g.fillStyle=on?color:'#0a1c31dd';g.fill();g.lineWidth=.6;g.strokeStyle=color+'90';g.stroke()
      if(pinching){
        g.lineWidth=1;g.lineCap='round';g.strokeStyle=ink
        for(const m of [-1,1]){g.beginPath();g.moveTo(x+7+m*2.6,75);g.quadraticCurveTo(x+7+m*2.6,70.8,x+7,70.2);g.stroke()}
        g.beginPath();g.arc(x+7,68.2,.7,0,2*Math.PI);g.fillStyle=ink;g.fill()
      }
      text(label,middle+(pinching?4:0),71.9,left&&pinching?9.4:7.9,ink)
      x+=w+3
    }
    g.globalAlpha=1
    return true
  }
}

const SEGMENTS=20
/** The letters at each thumb and the text between the hands. It follows the hands, not the head. */
export class HandKeyboard {
  rig=new Rig()
  private s:Session
  private wheels:Record<Side,{draw:Wheel,mesh:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>}>
  private card:{draw:Card,mesh:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>}
  private straps:Record<Side,T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>>
  private leads:Record<Side,T.Mesh>
  private points=Array.from({length:SEGMENTS+1},()=>new T.Vector3())
  private matrix=new T.Matrix4()
  private painted=-1
  private last=NaN
  constructor(scene:T.Scene,s:Session){
    this.s=s
    const sheet=(canvas:HTMLCanvasElement,w:number,h:number,order:number,mipmaps:boolean)=>{
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=mipmaps;map.minFilter=mipmaps?T.LinearMipmapLinearFilter:T.LinearFilter
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide}))
      mesh.renderOrder=order;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
      return mesh
    }
    const wheel=(side:Side)=>{
      const draw=new Wheel(side), mesh=sheet(draw.canvas,WW/1000,(WT+WB)/1000,5,true)
      // Put the wheel's centre, not the drawing's, at the thumb.
      mesh.geometry.translate(0,(WT-WB)/2000,0)
      return {draw,mesh}
    }
    this.wheels={left:wheel('left'),right:wheel('right')}
    const draw=new Card(s)
    draw.resize(2)
    this.card={draw,mesh:sheet(draw.panel,CW*unit,CH*unit,6,false)}
    this.card.mesh.geometry.translate(0,(CH-TEXT)/2*unit,0)
    const strap=(side:Side)=>{
      const mesh=sheet(strapTexture(side),1,1,4,true)
      mesh.geometry.dispose();mesh.geometry=new T.PlaneGeometry(1,1,SEGMENTS,1)
      return mesh
    }
    this.straps={left:strap('left'),right:strap('right')}
    const lead=(side:Side)=>{
      const mesh=new T.Mesh(new T.CylinderGeometry(.0006,.0011,1,6),new T.MeshBasicMaterial({color:colors[side],transparent:true,opacity:.4,depthWrite:false,depthTest:false}))
      mesh.renderOrder=3;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
      return mesh
    }
    this.leads={left:lead('left'),right:lead('right')}
  }
  get ready(){return this.rig.ready}
  /** `hands` holds the thumb's place on the index finger, or null while a hand is lost or pointing. */
  update(eye:T.Vector3,hands:Record<Side,T.Vector3|null>,now:number,shown:boolean,text:boolean){
    const {s,rig}=this, dt=Number.isNaN(this.last)?0:Math.min(.05,Math.max(0,(now-this.last)/1000))
    this.last=now
    rig.update(eye,hands,dt)
    const visible=shown&&rig.ready
    for(const side of sides){
      const {draw,mesh}=this.wheels[side], strap=this.straps[side], lead=this.leads[side], hand=hands[side], on=visible&&s.mode[side]!=='pointing'
      mesh.visible=on
      strap.visible=visible&&text
      if(on){
        this.set(mesh,rig.wheels[side])
        if(draw.draw(s))mesh.material.map!.needsUpdate=true
      }
      if(strap.visible)this.stretch(side)
      // When the wheel floats well above a resting hand, a thin line shows whose it is.
      const from=hand&&vec.copy(rig.wheels[side].at).addScaledVector(rig.wheels[side].y,-WHEEL*rig.scale*1.38)
      lead.visible=on&&!!from&&rig.wheels[side].at.distanceTo(hand!)>.07
      if(lead.visible){
        const line=dir.subVectors(hand!,from!), length=line.length()
        lead.position.copy(from!).addScaledVector(line,.5);lead.scale.y=length
        lead.quaternion.setFromUnitVectors(yAxis,line.normalize())
      }
    }
    this.card.mesh.visible=visible&&text
    if(this.card.mesh.visible){
      this.set(this.card.mesh,rig.card)
      if(this.painted!==s.changes){this.painted=s.changes;this.card.draw.draw();this.card.mesh.material.map!.needsUpdate=true}
    }
  }
  private set(mesh:T.Mesh,{at,x,y,z}:Placement){
    mesh.position.copy(at)
    mesh.quaternion.setFromRotationMatrix(this.matrix.makeBasis(x,y,z))
    mesh.scale.setScalar(this.rig.scale)
  }
  private stretch(side:Side){
    const {rig}=this, mesh=this.straps[side], at=mesh.geometry.attributes.position as T.BufferAttribute, points=rig.strap(side,this.points)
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
const vec=new T.Vector3(), dir=new T.Vector3(), yAxis=new T.Vector3(0,1,0)
/** Two edges and four ribs. The ribs spread apart as the strap gets longer. */
function strapTexture(side:Side){
  const k=document.createElement('canvas'),g=k.getContext('2d')!
  k.width=256;k.height=128
  const fill=g.createLinearGradient(0,0,256,0)
  fill.addColorStop(0,colors[side]+'26');fill.addColorStop(1,'#0a1a30c8');g.fillStyle=fill;g.fillRect(0,2,256,124)
  g.fillStyle=colors[side]+'a0';g.fillRect(0,1,256,3);g.fillRect(0,124,256,3)
  g.fillStyle=colors[side]+'78'
  for(let i=0;i<4;i++)g.fillRect(28+i*54,16,4,96)
  return k
}
