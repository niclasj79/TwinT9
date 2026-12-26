import type { Side } from './composer.ts'
import { slotAt, turned } from './dial.ts'
import type { Palm, Ways } from './dial.ts'

export type HandMode = 'typing' | 'choosing' | 'pointing' | 'changing' | 'lost' | 'unsupported'
export type Evidence = { facing:number, index:number, middle:number, thumb:number, ray:boolean, gap?:number }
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
    thumb:distance(thumb,ip)/width, gap:distance(thumb,it)/width, ray}
}

export type HandSample = {
  source:object
  pose:Evidence|null
  pressed:number
  supported:boolean
  palm?:Palm|null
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
// Quest reports a swipe as the thumb lifts, which can spoil the measured curl for a
// few frames. Accept it if this hand was settled in typing this recently.
export const SWIPE_GRACE_MS=120
// The thumb brushes the index finger on its way to the fingertip and back, and the headset
// can take that for a tap or a swipe. These times keep such strays out of the text.
/** A pinch held this long, or turned to an option, is meant. A shorter one never happened. */
export const SURE_MS=160
/** A swipe or tap this shortly before a pinch that was meant belongs to the pinch. */
export const BEFORE_MS=200
/** After letting go, the thumb needs this long to get back to the side of the finger. */
export const AFTER_MS=250
/** The pinch must stay open this long to count as let go. Tracking can flicker as the wrist turns. */
export const OPEN_MS=60
/** Opening the fingers can jerk the wrist. Use the option from just before. */
export const SETTLED_MS=70
/** A hand may vanish this long in the middle of a pinch. */
export const BLINK_MS=200
const AFTER_POINTING_MS=150

export type Drop=''|'tracking'|'menu'|'unsupported'|'overlap'|'changing'|'pointing'|'unarmed'|'pinching'|'after pinch'
/** A pinch in progress. `slot` is the option under the wrist, -1 for nothing. */
export type Hold={at:number,sure:boolean,turn:number,slot:number}
type Grip=Hold&{seen:number,base:Palm|null,typing:boolean,pending:number,open:number,trail:[number,number][]}
export class HandGate {
  side:Side
  mode:HandMode='lost'
  /** How many options a pinch offers now, each way. */
  ways:Ways={inward:0}
  hold?:Hold
  /** What happened to a pinch in the last sample. `short` means it was not meant as one. */
  event:''|'start'|'sure'|'let go'|'short'|'cancelled'=''
  /** With `let go`: the option entered, or -1 for nothing. */
  chosen=-1
  /** With `sure`: how long before the pinch this hand's last swipe or tap came, if it was a stray. */
  stray:number|null=null
  /** With a drop after a pinch: the time since letting go. */
  since=0
  /** The swipe just returned arrived after the pose left typing. */
  late=false
  /** Why the last sample ignored a fresh swipe or tap. */
  drop:Drop=''
  private raw=0
  private previous=0
  private candidate:HandMode='lost'
  private stable:HandMode='lost'
  private began=0
  private armed=false
  private typedAt=-Infinity
  private acceptedAt=-Infinity
  private quietFrom=-Infinity
  private quietTo=-Infinity
  private source?:object
  private get grip(){return this.hold as Grip|undefined}
  constructor(side:Side='left'){this.side=side}

  reset(mode:HandMode='lost') {
    this.mode=this.stable=this.candidate=mode
    this.armed=false
    this.typedAt=this.acceptedAt=this.quietTo=-Infinity
    this.previous=0
    this.source=undefined
    if(this.hold){this.hold=undefined;this.event='cancelled'}
  }
  /** The options changed. Start again from "nothing" at the present turn. */
  rezero(){
    const h=this.grip
    if(h)Object.assign(h,{base:null,turn:0,slot:-1,trail:[]})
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
  private accept(button:number,now:number){this.acceptedAt=now;return button}
  private lateSwipe(rising:number, mask:number, now:number, reason:Drop):number|null {
    const swipe=rising&microMask
    if(!swipe) return null
    if((mask&1) || (rising&(rising-1))) {
      this.typedAt=-Infinity
      this.drop='overlap'
      return null
    }
    if(now-this.typedAt>SWIPE_GRACE_MS) { this.drop=reason; return null }
    this.late=true
    return this.accept(31-Math.clz32(swipe),now)
  }
  /** While the fingertips touch, only the turn of the wrist counts. */
  private holding(h:Grip,mask:number,rising:number,palm:Palm|null|undefined,now:number):number|null {
    h.seen=now
    const micro=rising&microMask
    if(micro) {
      if(h.sure) {
        const parted=!(mask&1)
        this.drop=parted?'after pinch':'pinching'
        this.since=parted&&!Number.isNaN(h.open)?now-h.open:0
      } else if(!(micro&(micro-1))) h.pending=31-Math.clz32(micro)
    }
    if(mask&1) {
      h.open=NaN
      if(palm) {
        h.base??=palm
        h.turn=turned(h.base,palm,this.side)
        const slot=slotAt(h.turn,h.slot,this.ways)
        if(slot!==h.slot) h.trail.push([now,h.slot=slot])
      }
      if(!h.sure && (h.slot>=0 || now-h.at>=SURE_MS)) {
        h.sure=true
        this.event='sure'
        const age=h.at-this.acceptedAt
        this.stray=age<=BEFORE_MS?age:null
        if(h.pending) this.drop='pinching'
      }
      this.mode=h.sure?'choosing':h.typing?'typing':'changing'
      return null
    }
    if(Number.isNaN(h.open)) h.open=now
    if(now-h.open<OPEN_MS) return null
    this.hold=undefined
    if(h.sure) {
      this.event='let go'
      this.chosen=-1
      for(const [at,slot] of h.trail) if(at<=h.open-SETTLED_MS) this.chosen=slot
      this.mode=this.stable=this.candidate='changing'
      this.armed=false
      this.typedAt=-Infinity
      this.quietFrom=h.open
      this.quietTo=h.open+AFTER_MS
      return null
    }
    // Too short to be meant. A tap near the fingertip can look like this, so let the tap count.
    this.event='short'
    if(!h.typing) return null
    this.mode=this.stable=this.candidate='typing'
    this.armed=!mask
    this.typedAt=now
    return h.pending?this.accept(h.pending,now):null
  }
  /** One edge per hand, per XR frame. Pinch 0 and tap 9 must never alias. */
  sample(s:HandSample|null, now:number):number|null {
    const fresh=!!s && !!(s.pressed & ~this.raw & microMask), h=this.grip
    this.raw=s?.pressed??0
    this.late=false
    this.drop=this.event=''
    this.stray=null
    if(h && (!s || !s.pose) && !(this.raw&menu) && now-h.seen<BLINK_MS) return null
    if(!s || !s.pose || (s.pressed&menu)) {
      if(fresh) this.drop=s!.pressed&menu?'menu':'tracking'
      this.reset()
      return null
    }
    if(!s.supported) {
      if(fresh) this.drop='unsupported'
      this.reset('unsupported')
      return null
    }
    if(this.source!==s.source){
      if(fresh) this.drop='unarmed'
      this.reset()
      this.source=s.source
      this.previous=s.pressed
    }
    const mask=s.pressed & (microMask|1)
    let rising=mask & ~this.previous
    this.previous=mask
    if(this.grip) return this.holding(this.grip,mask,rising,s.palm,now)
    const next=this.intent(s.pose,!!(mask&1))
    // Outside pointing, any pinch may open the choices. It enters nothing by itself,
    // so it needs no settled pose first.
    if(rising&1 && next!=='pointing' && this.stable!=='pointing') {
      const typing=this.stable==='typing' || now-this.typedAt<=SWIPE_GRACE_MS, micro=rising&microMask
      const hold:Grip={at:now,sure:false,turn:0,slot:-1,seen:now,base:s.palm??null,typing,open:NaN,trail:[],
        pending:micro&&!(micro&(micro-1))?31-Math.clz32(micro):0}
      this.hold=hold
      this.event='start'
      this.mode=typing?'typing':'changing'
      return null
    }
    const quiet=now<this.quietTo
    if(quiet && rising&microMask) {
      this.drop=this.quietFrom>-Infinity?'after pinch':'pointing'
      this.since=now-this.quietFrom
      rising&=~microMask
      this.armed=false
    }
    if(mask&1) this.typedAt=-Infinity
    if(next!==this.candidate) {
      this.candidate=next
      this.began=now
    }
    if(next==='changing' || (next!==this.stable && now-this.began<45)) {
      this.mode='changing'
      this.armed=false
      return this.lateSwipe(rising,mask,now,'changing')
    }
    if(this.stable!==next) {
      this.armed=false
      // Closing the palm brings the thumb down on the finger, much like letting go of a pinch.
      if(this.stable==='pointing') {this.quietFrom=-Infinity;this.quietTo=now+AFTER_POINTING_MS}
    }
    this.stable=this.mode=next
    // The letters stay dim until they count again.
    if(next==='typing' && now<this.quietTo) {
      this.mode='changing'
      this.armed=false
      return null
    }
    if(!mask) {
      this.armed=true
      if(next==='typing') this.typedAt=now
      return null
    }
    if((mask&1) && (mask&microMask)) {
      this.armed=false
      if(rising&microMask) this.drop='overlap'
      return null
    }
    if(this.armed && rising && !(rising&(rising-1))) {
      const button=31-Math.clz32(rising)
      if(next==='pointing' && button===0) { this.armed=false; return 0 }
      if(next==='typing' && button>=5) return this.accept(button,now)
    }
    if(rising&(rising-1)) this.armed=false
    return this.lateSwipe(rising,mask,now,next==='pointing'?'pointing':'unarmed')
  }
}
