import { bindings } from './composer.ts'
import type { Side } from './composer.ts'
import type { Joints } from './hand.ts'

// A held pinch turns like a dial. The wrist starts on "nothing", and each option
// is a wide step of its own, so trembling and the pinch itself choose nothing.
export const {startDegrees:START,stepDegrees:STEP,outwardStepDegrees:OUT,returnDegrees:BACK}=bindings.pinch.turn

type V={x:number,y:number,z:number}
const sub=(a:V,b:V):V=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const add=(a:V,b:V):V=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z})
const mul=(a:V,s:number):V=>({x:a.x*s,y:a.y*s,z:a.z*s})
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
const cross=(a:V,b:V):V=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})
function unit(v:V){const length=Math.hypot(v.x,v.y,v.z);return length>.0001?mul(v,1/length):null}
const flat=(v:V,axis:V)=>unit(sub(v,mul(axis,dot(v,axis))))

/** The line from wrist to knuckles, and the row of knuckles across it. Fingers don't move either. */
export type Palm={axis:V,across:V}
export function palm(j:Joints):Palm|null{
  const w=j.wrist, i=j['index-finger-phalanx-proximal'], p=j['pinky-finger-phalanx-proximal']
  if(!w||!i||!p)return null
  const axis=unit(sub(mul(add(i,p),.5),w)), across=axis&&flat(sub(i,p),axis)
  return axis&&across?{axis,across}:null
}
/** Degrees turned about the forearm. Inward, toward the other hand, is positive. */
export function turned(from:Palm,to:Palm,side:Side):number{
  // Carry the first pose along with any swing of the forearm, so only the twist is left.
  const swing=cross(from.axis,to.axis), cosine=dot(from.axis,to.axis)
  if(cosine<-.95)return 0
  const carried=add(add(from.across,cross(swing,from.across)),mul(cross(swing,cross(swing,from.across)),1/(1+cosine)))
  const base=flat(carried,to.axis)
  return base?Math.atan2(dot(cross(base,to.across),to.axis),dot(base,to.across))*180/Math.PI*(side==='left'?1:-1):0
}
/** How many options lie toward the other hand, and how many away from it. The outward ones come
 * last in the list. Without them, both directions offer the same options. */
export type Ways={inward:number,outward?:number}
/** The option under this turn, or -1 for nothing. `slot` is the current one. */
export function slotAt(turn:number,slot:number,{inward,outward}:Ways):number{
  const out=turn<0 && outward!==undefined, first=out?inward:0, count=out?outward!:inward
  const angle=Math.abs(turn), edge=(i:number)=>START+i*(out?OUT:STEP)
  let at=slot>=first&&slot<first+count?slot-first:-1
  while(at<count-1 && angle>=edge(at+1))at++
  while(at>=0 && angle<edge(at)-BACK)at--
  return at<0?-1:first+at
}
