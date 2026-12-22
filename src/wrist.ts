import type { Side } from './composer.ts'
import type { Joints } from './hand.ts'

type V={x:number,y:number,z:number}
type WristPose={position:V,axis:V,lateral:V,pinchGap?:number}
type WristChoice={kind:'wrist',slot:number}|{kind:'ray'}
/** Head position and heading. The nearest thing to a torso that WebXR reports. */
export type BodyFrame={eye:V,yaw:number}
const START_M=.08, RETURN_M=.045, START_MS=80, RETURN_MS=110
const STEP_DEG=3, HYSTERESIS_DEG=.7, TOP=0, SLOTS=13, ENGAGE_DEG=1.35
// Neutral needs a still hand. Give up waiting after a while so a tremor is no barrier.
const STILL_M=.01, STILL_DEG=4, STILL_MS=250, MAX_WAIT_MS=2000
// A resting hand pulls neutral along slowly. One left rolled or moved becomes neutral.
const FOLLOW_MS=1500, REST_RAY_MS=800, REST_ROLL_MS=4000
const sub=(a:V,b:V):V=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const add=(a:V,b:V):V=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z})
const mul=(a:V,s:number):V=>({x:a.x*s,y:a.y*s,z:a.z*s})
const mix=(a:V,b:V,f:number)=>add(mul(a,1-f),mul(b,f))
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
const cross=(a:V,b:V):V=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})
function unit(v:V){const length=Math.hypot(v.x,v.y,v.z);return length>.0001?mul(v,1/length):null}
const plane=(v:V,axis:V)=>unit(sub(v,mul(axis,dot(v,axis))))

/** Take heading from the head's right axis, which holds while the wearer looks down. */
export function bodyFrame(eye:V,q:V&{w:number}):BodyFrame{
  return {eye:{x:eye.x,y:eye.y,z:eye.z},
    yaw:Math.atan2(2*(q.w*q.y-q.x*q.z),1-2*(q.y*q.y+q.z*q.z))}
}
function toBody(pose:WristPose,{eye,yaw}:BodyFrame):WristPose{
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const turn=(v:V):V=>({x:c*v.x-s*v.z,y:v.y,z:s*v.x+c*v.z})
  return {position:turn(sub(pose.position,eye)),axis:turn(pose.axis),lateral:turn(pose.lateral)}
}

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
const steady=(a:WristPose,b:WristPose)=>{
  const d=sub(a.position,b.position), cosine=Math.cos(STILL_DEG*Math.PI/180)
  return Math.hypot(d.x,d.y,d.z)<STILL_M && dot(a.axis,b.axis)>cosine && dot(a.lateral,b.lateral)>cosine
}
// Smallest change that every frame of reference agrees on; none if they disagree.
const agreed=(v:number[])=>v.every(n=>n>0)?Math.min(...v):v.every(n=>n<0)?Math.max(...v):0

/** Compare the hand with its resting pose both in the room and relative to the body.
 * Turning only the head leaves the room pose alone; turning or moving the whole body
 * leaves the body pose alone. Only a real reach or roll shows up in both. */
export class WristNavigator{
  private neutral?:WristPose[]
  private anchor?:WristPose[]
  private source?:object
  private slot=TOP
  private ray=false
  private candidateSince:number|undefined
  private seenAt?:number
  private stillAt=0
  private rolledAt?:number
  private sampledAt?:number
  choice:WristChoice|null=null
  private side:Side
  private count=SLOTS
  engaged=false
  private step=STEP_DEG
  /** Last measured values, for the session log. */
  angle=0
  reach=0
  recenters=0
  constructor(side:Side){this.side=side}
  configure(count:number,step:number){
    if(this.count===count && this.step===step)return
    this.count=count;this.step=step;this.slot=TOP
  }
  reset(){
    this.neutral=this.anchor=this.source=this.seenAt=this.sampledAt=undefined
    this.clear()
    this.choice=null
  }
  private clear(){
    this.slot=TOP
    this.engaged=this.ray=false
    this.candidateSince=this.rolledAt=undefined
    this.angle=this.reach=0
  }
  private follow(now:WristPose[],f:number,position:boolean,twist:boolean){
    this.neutral=this.neutral!.map((n,i)=>{
      const axis=twist?unit(mix(n.axis,now[i].axis,f)):n.axis
      const lateral=axis&&(twist?plane(mix(n.lateral,now[i].lateral,f),axis):n.lateral)
      return {position:position?mix(n.position,now[i].position,f):n.position,axis:axis??n.axis,lateral:lateral??n.lateral}
    })
  }
  /** `pointing` keeps an outstretched open hand from becoming the new neutral. */
  sample(pose:WristPose|null,source:object,held:boolean,at:number,body?:BodyFrame,pointing=false){
    if(!pose){this.reset();return null}
    if(source!==this.source){this.reset();this.source=source}
    if(held){this.candidateSince=this.anchor=undefined;return this.choice}
    const now=body?[pose,toBody(pose,body)]:[pose]
    const elapsed=Math.max(0,Math.min(50,at-(this.sampledAt??at)))
    this.sampledAt=at
    if(!this.anchor || !this.anchor.some((a,i)=>now[i]&&steady(a,now[i]))){this.anchor=now;this.stillAt=at}
    const still=at-this.stillAt
    this.seenAt??=at
    if(!this.neutral || this.neutral.length!==now.length){
      if(still<STILL_MS && at-this.seenAt<MAX_WAIT_MS)return this.choice=null
      this.neutral=now
      this.clear()
    }else{
      const rolled=this.engaged && this.angle>ENGAGE_DEG
      // Time a roll from its own start. Resting beforehand must not cut it short.
      this.rolledAt=rolled?this.rolledAt??at:undefined
      if(this.ray?!pointing && still>=REST_RAY_MS:rolled && Math.min(still,at-this.rolledAt!)>=REST_ROLL_MS){
        this.neutral=now
        this.clear()
        this.recenters++
      }else if(!this.ray && still>=STILL_MS)this.follow(now,1-Math.exp(-elapsed/FOLLOW_MS),true,!rolled)
    }
    const base=this.neutral
    // Horizontal metres only: a rotation of the palm is not translation.
    this.reach=agreed(now.map((p,i)=>Math.hypot(p.position.x-base[i].position.x,p.position.z-base[i].position.z)))
    const crossing=this.ray?this.reach<RETURN_M:this.reach>START_M
    if(!crossing)this.candidateSince=undefined
    else{
      this.candidateSince??=at
      if(at-this.candidateSince>=(this.ray?RETURN_MS:START_MS)){
        this.ray=!this.ray
        this.candidateSince=undefined
      }
    }
    if(this.ray){this.engaged=false;return this.choice={kind:'ray'}}
    const angles=now.map((p,i)=>roll(base[i],p,this.side)).filter(a=>a!==null)
    if(angles.length===now.length){
      const angle=this.angle=agreed(angles)
      while(this.slot<this.count-1 && angle>(this.slot+.5)*this.step+HYSTERESIS_DEG)this.slot++
      while(this.slot>0 && angle<(this.slot-.5)*this.step-HYSTERESIS_DEG)this.slot--
      const gap=pose.pinchGap??Infinity
      // A relaxed typing hand measures about .68, so the strip must close well before that.
      this.engaged=angle>(this.engaged ? .55 : ENGAGE_DEG) || gap<(this.engaged ? .6 : .52)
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
