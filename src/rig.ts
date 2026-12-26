import { Vector3 } from 'three'
import { sides } from './composer.ts'
import type { Side } from './composer.ts'

// Where the keyboard goes. It is one piece: two circles side by side with the text on top, so the
// eyes never have to cross the text to find the next letter. It hangs in the middle between the
// hands, however far apart they are. Sizes are metres at half a metre from the eye.
/** The radius of a circle, and the way from the middle of the keyboard to the middle of a circle. */
export const WHEEL=.058, HALF=.062
export const CARD={w:.236,h:.0675}
/** The text rests on both circles. */
export const ABOVE=HALF+CARD.h/2
const degrees=Math.PI/180
/** Resting hands can be 60° below eye level. The letters stop here and float above the hands. */
export const LOWEST=37*degrees
// Down to here the letters sit exactly at the thumb, as when holding a phone.
const KNEE=33*degrees, NEAR=.42, NOMINAL=.5
const up=new Vector3(0,1,0)

/** Keep the hand's direction and distance, but ease the drop so it never passes LOWEST. */
export function float(eye:Vector3,hand:Vector3,out=new Vector3()){
  out.subVectors(hand,eye)
  const distance=Math.max(NEAR,out.length()), drop=Math.asin(Math.max(-1,Math.min(1,-out.y/out.length())))
  out.y=0
  // A hand straight below has no direction of its own.
  if(out.lengthSq()<1e-6)out.set(0,0,-1)
  const eased=drop<KNEE?drop:KNEE+(LOWEST-KNEE)*(1-Math.exp(-(drop-KNEE)/(LOWEST-KNEE)))
  out.normalize().multiplyScalar(distance*Math.cos(eased))
  out.y=-distance*Math.sin(eased)
  return out.add(eye)
}
/** Follow the hands smoothly. A thumb gesture barely moves the letters, a real move carries them along. */
export class Follower {
  at=new Vector3()
  ready=false
  step(target:Vector3,dt:number){
    if(!this.ready){this.at.copy(target);this.ready=true;return}
    const error=this.at.distanceTo(target)
    if(error<.003)return
    const t=Math.min(1,(error-.003)/.04), rate=2.5+15*t*t*(3-2*t)
    this.at.lerp(target,1-Math.exp(-rate*dt))
  }
}
/** A place that faces the wearer, with its right, its up and the way to the eye. Text stays level. */
export type Facing={x:Vector3,y:Vector3,z:Vector3}
export type Placement={at:Vector3}&Facing

export class Rig {
  private seen:Partial<Record<Side,Vector3>>={}
  private middle=new Follower()
  private target=new Vector3()
  scale=1
  /** The middle of the keyboard. Every part lies in its plane. */
  board:Placement=blank()
  wheels:Record<Side,Placement>={left:blank(),right:blank()}
  card:Placement=blank()
  get ready(){return this.middle.ready}
  reset(){this.seen={};this.middle.ready=false}
  /** Pass null for a hand that is lost or busy pointing. The other hand then carries the keyboard
   * alone. `room` moves the circles apart, in metres, while both rings are open. */
  update(eye:Vector3,hands:Record<Side,Vector3|null>,dt:number,room=0){
    const {seen,board,middle}=this
    for(const side of sides){
      const hand=hands[side], other=side==='left'?'right':'left'
      if(!hand)continue
      if(!hands[other])seen[other]?.add(hand).sub(seen[side]??hand)
      seen[side]=(seen[side]??new Vector3()).copy(hand)
    }
    if(!seen.left||!seen.right)return
    middle.step(float(eye,this.target.addVectors(seen.left,seen.right).multiplyScalar(.5),this.target),dt)
    board.at.copy(middle.at)
    const {at,x,y,z}=board
    z.subVectors(eye,at)
    this.scale=Math.max(.85,Math.min(1.35,z.length()/NOMINAL))
    z.normalize();x.crossVectors(up,z)
    if(x.lengthSq()<1e-6)x.set(1,0,0)
    x.normalize();y.crossVectors(z,x)
    const s=this.scale, place=(part:Placement,right:number,above:number)=>{
      part.at.copy(at).addScaledVector(x,right).addScaledVector(y,above)
      part.x.copy(x);part.y.copy(y);part.z.copy(z)
    }
    place(this.wheels.left,-HALF*s-room,0);place(this.wheels.right,HALF*s+room,0);place(this.card,0,ABOVE*s)
  }
  /** The line from a circle to its hand. It leaves the circle on the outside, below the text. */
  lead(side:Side,hand:Vector3,out:Vector3[]){
    const m=side==='left'?-1:1, {at,x,y}=this.wheels[side], {scale:s}=this
    const right=hand.clone().sub(at).dot(x)*m, above=hand.clone().sub(at).dot(y)
    const angle=Math.max(-58*degrees,Math.min(12*degrees,Math.atan2(above,right)))
    const way=x.clone().multiplyScalar(m*Math.cos(angle)).addScaledVector(y,Math.sin(angle)), from=at.clone().addScaledVector(way,(WHEEL+.0055)*s)
    const reach=from.distanceTo(hand)*.45, p1=from.clone().addScaledVector(way,reach), p2=hand.clone().addScaledVector(y,reach*.8)
    out.forEach((p,i)=>{
      const t=i/(out.length-1), u=1-t
      p.set(0,0,0).addScaledVector(from,u*u*u).addScaledVector(p1,3*u*u*t).addScaledVector(p2,3*u*t*t).addScaledVector(hand,t*t*t)
    })
    return out
  }
}
function blank():Placement{return {at:new Vector3(),x:new Vector3(1,0,0),y:new Vector3(0,1,0),z:new Vector3(0,0,1)}}
