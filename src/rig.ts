import { Vector3 } from 'three'
import type { Side } from './composer.ts'

// Where the keyboard at the hands goes. Sizes are metres at half a metre from the eye.
export const WHEEL=.058
export const CARD={w:.158,h:.068}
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
/** Follow a hand smoothly. A thumb gesture barely moves the letters, a real move carries them along. */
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
/** An orientation that faces the wearer. All parts share one upright, so text stays level. */
export type Facing={x:Vector3,y:Vector3,z:Vector3}
export type Placement={at:Vector3}&Facing

export class Rig {
  private hands:Record<Side,Follower>={left:new Follower(),right:new Follower()}
  private target=new Vector3()
  scale=1
  /** 0 while the card fits between the wheels, 1 when it sits above them. */
  raised=0
  wheels:Record<Side,Placement>={left:blank(),right:blank()}
  card:Placement=blank()
  get ready(){return this.hands.left.ready&&this.hands.right.ready}
  reset(){this.hands.left.ready=this.hands.right.ready=false}
  /** Pass null for a hand that is lost or busy pointing. Its wheel waits where it was. */
  update(eye:Vector3,hands:Record<Side,Vector3|null>,dt:number){
    for(const side of ['left','right'] as Side[]){
      const hand=hands[side]
      if(hand)this.hands[side].step(float(eye,hand,this.target),dt)
    }
    if(!this.ready)return
    const {left,right}=this.wheels, middle=this.card.at
    left.at.copy(this.hands.left.at);right.at.copy(this.hands.right.at)
    middle.addVectors(left.at,right.at).multiplyScalar(.5)
    const distance=middle.distanceTo(eye)
    this.scale=Math.max(.85,Math.min(1.35,distance/NOMINAL))
    const z=new Vector3().subVectors(eye,middle).normalize(), x=new Vector3().crossVectors(up,z)
    if(x.lengthSq()<1e-6)x.set(1,0,0)
    x.normalize()
    const y=new Vector3().crossVectors(z,x), s=this.scale
    // Close or crossed hands must not push the wheels into each other.
    const apart=right.at.clone().sub(left.at).dot(x), least=(2*WHEEL+.012)*s, push=Math.max(0,least-apart)/2
    left.at.addScaledVector(x,-push);right.at.addScaledVector(x,push)
    const room=apart+2*push, needed=(2*WHEEL+CARD.w+.01)*s
    const t=Math.max(0,Math.min(1,(needed+.05*s-room)/(.05*s)))
    this.raised=t*t*(3-2*t)
    middle.addScaledVector(y,(.004+this.raised*(WHEEL+CARD.h/2+.012))*s).addScaledVector(z,-.045*s)
    for(const part of [left,right,this.card]){
      part.y.copy(y)
      part.z.subVectors(eye,part.at)
      part.z.addScaledVector(y,-part.z.dot(y)).normalize()
      part.x.crossVectors(y,part.z)
    }
  }
  /** One elastic strap, from the inner edge of a wheel to the side of the card. */
  strap(side:Side,out:Vector3[]){
    const m=side==='left'?1:-1, wheel=this.wheels[side], {card,scale:s,raised:r}=this, a=r*50*degrees, reach=(WHEEL+.005)*s
    const from=wheel.at.clone().addScaledVector(wheel.x,m*reach*Math.cos(a)).addScaledVector(wheel.y,reach*Math.sin(a))
    // Beside the card it meets the side. Below a raised card it meets the lower edge.
    const to=card.at.clone().addScaledVector(card.x,-m*CARD.w*(.5-.22*r)*s).addScaledVector(card.y,-CARD.h/2*r*s), pull=from.distanceTo(to)*.4
    const p1=from.clone().addScaledVector(wheel.x,m*pull*Math.cos(a)).addScaledVector(wheel.y,pull*Math.sin(a)), p2=to.clone().addScaledVector(card.x,-m*pull*(1-r)).addScaledVector(card.y,-pull*.6*r)
    out.forEach((p,i)=>{
      const t=i/(out.length-1), u=1-t
      p.set(0,0,0).addScaledVector(from,u*u*u).addScaledVector(p1,3*u*u*t).addScaledVector(p2,3*u*t*t).addScaledVector(to,t*t*t)
    })
    return out
  }
}
function blank():Placement{return {at:new Vector3(),x:new Vector3(1,0,0),y:new Vector3(0,1,0),z:new Vector3(0,0,1)}}
