import type { Side } from './composer.ts'

export type HandMode = 'typing' | 'pointing' | 'changing' | 'lost' | 'unsupported'
export type Evidence = { facing:number, index:number, middle:number, thumb:number, ray:boolean }
type Point = { x:number, y:number, z:number }
const delta=(a:Point,b:Point) => ({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const length=(a:Point) => Math.hypot(a.x,a.y,a.z)
const distance=(a:Point,b:Point) => length(delta(a,b))
export type Joints = Partial<Record<XRHandJoint,Point>>

// Use the palm plane, not the mere presence of a Quest pointing ray.
// The two anatomical normals have opposite winding in the same world coordinates.
export function measure(j:Joints, side:Side, eye:Point, ray:boolean):Evidence|null {
  const w=j.wrist, i=j['index-finger-phalanx-proximal'], p=j['pinky-finger-phalanx-proximal']
  const it=j['index-finger-tip'], mt=j['middle-finger-tip'], thumb=j['thumb-tip']
  const ip=j['index-finger-phalanx-intermediate']
  if(!w||!i||!p||!it||!mt||!thumb||!ip) return null
  const a=delta(i,w), b=delta(p,w), d=delta(w,eye)
  const n={x:a.y*b.z-a.z*b.y, y:a.z*b.x-a.x*b.z, z:a.x*b.y-a.y*b.x}
  const scale=length(a), width=distance(i,p), denom=length(n)*length(d)
  if(scale<.015 || width<.015 || denom<.00001) return null
  const facing=(side==='right'?1:-1)*(n.x*d.x+n.y*d.y+n.z*d.z)/denom
  return {facing, index:distance(it,w)/scale, middle:distance(mt,w)/scale,
    thumb:distance(thumb,ip)/width, ray}
}

export type HandSample = {
  source:object
  pose:Evidence|null
  pressed:number
  supported:boolean
}
export function readButtons(pad: Gamepad | null | undefined) {
  let mask=0
  if(pad) for(let i=0;i<10;i++) if(pad.buttons[i]?.pressed) mask|=1<<i
  return mask
}
export function isQuestHand(s:XRInputSource) {
  return !!s.hand && s.gamepad?.mapping==='xr-standard' && s.gamepad.buttons.length>=10 &&
    s.profiles.some(p=>p==='oculus-hand'||p==='meta-quest-hand')
}

const microMask=0b1111100000
const menu=1<<4
export class HandGate {
  mode:HandMode='lost'
  private previous=0
  private candidate:HandMode='lost'
  private stable:HandMode='lost'
  private since=0
  private armed=false
  private source?:object

  reset(mode:HandMode='lost') {
    this.mode=this.stable=this.candidate=mode
    this.armed=false
    this.previous=0
    this.source=undefined
  }
  private intent(p:Evidence, pinching:boolean):HandMode {
    const pointing=this.stable==='pointing'
    const outward=p.facing>(pointing ? .18 : .36)
    const open=p.index>1.63 || p.middle>1.59 || (p.index>1.48 && p.thumb>.9)
    if(p.ray && outward && (open || (pointing && pinching))) return 'pointing'
    // Don't infer a key from a pose. Only the device can report a key.
    if(!pinching && p.facing>-.8 && p.index>.75 &&
      (p.index<1.65 || p.middle<1.59 || p.thumb<.88)) return 'typing'
    return 'changing'
  }
  /** One edge per hand, per XR frame. Pinch 0 and tap 9 must never alias. */
  sample(s:HandSample|null, now:number):number|null {
    if(!s || !s.pose || (s.pressed&menu)) { this.reset(); return null }
    if(!s.supported) { this.reset('unsupported'); return null }
    if(this.source!==s.source){
      this.reset()
      this.source=s.source
      this.previous=s.pressed
    }
    const mask=s.pressed & (microMask|1)
    const rising=mask & ~this.previous
    this.previous=mask
    const next=this.intent(s.pose,!!(mask&1))
    if(next!==this.candidate) {
      this.candidate=next
      this.since=now
    }
    if(next==='changing' || (next!==this.stable && now-this.since<45)) {
      this.mode='changing'
      this.armed=false
      return null
    }
    if(this.stable!==next) this.armed=false
    this.stable=this.mode=next
    if(!mask) { this.armed=true; return null }
    if((mask&1) && (mask&microMask)) { this.armed=false; return null }
    if(!this.armed || !rising) return null
    if(rising & (rising-1)) { this.armed=false; return null }
    const button=31-Math.clz32(rising)
    if(next==='pointing' && button===0) { this.armed=false; return 0 }
    if(next==='typing' && button>=5) return button
    return null
  }
}
