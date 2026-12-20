import type { Side } from './composer.ts'
import type { Joints } from './hand.ts'

type V={x:number,y:number,z:number}
type WristPose={position:V,axis:V,lateral:V,pinchGap?:number}
type WristChoice={kind:'wrist',slot:number}|{kind:'ray'}
const START_M=.08, RETURN_M=.045, START_MS=80, RETURN_MS=110
const STEP_DEG=3, HYSTERESIS_DEG=.7, TOP=0, SLOTS=13
const sub=(a:V,b:V):V=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const add=(a:V,b:V):V=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z})
const mul=(a:V,s:number):V=>({x:a.x*s,y:a.y*s,z:a.z*s})
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
const cross=(a:V,b:V):V=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})
function unit(v:V){const length=Math.hypot(v.x,v.y,v.z);return length>.0001?mul(v,1/length):null}
const plane=(v:V,axis:V)=>unit(sub(v,mul(axis,dot(v,axis))))

export function wristPose(joints:Joints):WristPose|null{
  const w=joints.wrist,i=joints['index-finger-phalanx-proximal'],p=joints['pinky-finger-phalanx-proximal']
  if(!w||!i||!p)return null
  const axis=unit(sub(mul(add(i,p),.5),w))
  const lateral=axis&&plane(sub(i,p),axis)
  const thumb=joints['thumb-tip'], index=joints['index-finger-tip']
  const width=Math.hypot(i.x-p.x,i.y-p.y,i.z-p.z)
  const gap=thumb&&index&&width>.015 ? Math.hypot(thumb.x-index.x,thumb.y-index.y,thumb.z-index.z)/width : undefined
  return axis&&lateral?{position:{...w},axis,lateral,pinchGap:gap}:null
}
function roll(base:WristPose,current:WristPose,side:Side){
  // Transport the neutral lateral vector by the wrist-axis swing before measuring twist.
  const turn=cross(base.axis,current.axis), cosine=dot(base.axis,current.axis)
  if(cosine<-.95)return null
  const n=add(add(base.lateral,cross(turn,base.lateral)),mul(cross(turn,cross(turn,base.lateral)),1/(1+cosine)))
  const lateral=plane(n,current.axis)
  return lateral?Math.atan2(dot(cross(lateral,current.lateral),current.axis),dot(lateral,current.lateral))*180/Math.PI*(side==='left'?1:-1):null
}
export class WristNavigator{
  private neutral?:WristPose
  private source?:object
  private slot=TOP
  private ray=false
  private candidateSince:number|undefined
  choice:WristChoice|null=null
  private side:Side
  private count=SLOTS
  engaged=false
  private step=STEP_DEG
  constructor(side:Side){this.side=side}
  configure(count:number,step:number){
    if(this.count===count && this.step===step)return
    this.count=count;this.step=step;this.slot=TOP
  }
  reset(){
    this.neutral=this.source=undefined
    this.slot=TOP
    this.engaged=false
    this.ray=false
    this.candidateSince=undefined
    this.choice=null
  }
  sample(pose:WristPose|null,source:object,held:boolean,at:number){
    if(!pose){this.reset();return null}
    if(source!==this.source){this.reset();this.source=source}
    if(held){this.candidateSince=undefined;return this.choice}
    this.neutral??=pose
    const base=this.neutral
    // Session-local X/Z metres only: a rotation of the palm is not translation.
    const delta=Math.hypot(pose.position.x-base.position.x,pose.position.z-base.position.z)
    const crossing=this.ray?delta<RETURN_M:delta>START_M
    if(!crossing)this.candidateSince=undefined
    else{
      this.candidateSince??=at
      if(at-this.candidateSince>=(this.ray?RETURN_MS:START_MS)){
        this.ray=!this.ray
        this.candidateSince=undefined
      }
    }
    if(this.ray){this.engaged=false;return this.choice={kind:'ray'}}
    const angle=roll(base,pose,this.side)
    if(angle!==null){
      while(this.slot<this.count-1 && angle>(this.slot+.5)*this.step+HYSTERESIS_DEG)this.slot++
      while(this.slot>0 && angle<(this.slot-.5)*this.step-HYSTERESIS_DEG)this.slot--
      const gap=pose.pinchGap??Infinity
      this.engaged=angle>(this.engaged ? .55 : 1.35) || gap<(this.engaged ? .69 : .52)
    }
    return this.choice={kind:'wrist',slot:this.slot}
  }
}

export type WristTarget={id:string,revision:number,board:string}
/** Lock the last shown target on a fresh isolated pinch; rearm only on release. */
export class WristPinch{
  private armed=false
  private target?:WristTarget
  locked?:WristTarget
  reset(){this.armed=false;this.target=this.locked=undefined}
  update(mask:number,target?:WristTarget):WristTarget|undefined{
    if(mask===0){this.armed=!!target;this.target=target;this.locked=undefined;return}
    if(mask!==1){this.reset();return}
    if(!this.armed)return
    this.armed=false
    this.locked=this.target
    return this.locked
  }
}
