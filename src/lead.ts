import * as T from 'three'
import type { Side } from './composer.ts'
import { canvasMap, clamp, ease, lamp, spot } from './light.ts'
import type { Light } from './light.ts'
import type { Rig } from './rig.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

const SEGMENTS=20
/** A light line from a circle to the thumb it belongs to. A swipe sends a spark along it, so the
 * hand and its circle feel like one thing, even when the hand rests far below. */
export class Lead {
  all:Light[]
  private side:Side
  private line:Light
  private end:Light
  private spark:Light
  private points=Array.from({length:SEGMENTS+1},()=>new T.Vector3())
  private age=1
  private until=0
  constructor(side:Side,scene:T.Scene){
    this.side=side
    const k=document.createElement('canvas'), g=k.getContext('2d')!
    k.width=256;k.height=16
    const along=g.createLinearGradient(0,0,256,0);along.addColorStop(0,colors[side]);along.addColorStop(1,colors[side]+'50')
    g.fillStyle=along;g.fillRect(0,3,256,10)
    const dot=spot(colors[side],colors[side]+'00',.4)
    this.line=lamp(canvasMap(k),new T.PlaneGeometry(1,1,SEGMENTS,1),3,true)
    this.end=lamp(dot,new T.PlaneGeometry(.011,.011),3,true)
    this.spark=lamp(dot,new T.PlaneGeometry(.014,.014),4)
    this.all=[this.line,this.end,this.spark]
    for(const light of this.all)scene.add(light)
  }
  hide(){for(const light of this.all)light.visible=false}
  update(s:Session,rig:Rig,hand:T.Vector3|null,shown:boolean,dt:number){
    const {side,points}=this, {wheels,board,scale}=rig, until=s.until[side]
    if(/[5-9]$/.test(s.flash[side]) && until!==this.until)this.age=0
    this.until=until
    this.age=Math.min(1,this.age+dt/.17)
    // It fades out as the hand comes up to its circle.
    const far=hand&&shown?ease(clamp((wheels[side].at.distanceTo(hand)-.07*scale)/(.03*scale))):0
    if(far<.01){this.hide();return}
    rig.lead(side,hand!,points)
    const at=this.line.geometry.attributes.position as T.BufferAttribute
    points.forEach((p,i)=>{
      along.subVectors(points[Math.min(SEGMENTS,i+1)],points[Math.max(0,i-1)])
      across.crossVectors(board.z,along).normalize().multiplyScalar((1.5-.7*i/SEGMENTS)*scale/1000)
      at.setXYZ(i,p.x+across.x,p.y+across.y,p.z+across.z)
      at.setXYZ(i+SEGMENTS+1,p.x-across.x,p.y-across.y,p.z-across.z)
    })
    at.needsUpdate=true
    const place=(light:Light,opacity:number,t:number)=>{
      light.visible=opacity>.004
      light.material.opacity=opacity
      light.position.copy(points[Math.round(t*SEGMENTS)]);light.quaternion.setFromRotationMatrix(basis.makeBasis(board.x,board.y,board.z));light.scale.setScalar(scale)
    }
    this.line.visible=true;this.line.material.opacity=far*.62
    place(this.end,far*.7,1)
    place(this.spark,this.age<1?far:0,1-ease(this.age))
  }
}
const along=new T.Vector3(), across=new T.Vector3(), basis=new T.Matrix4()
