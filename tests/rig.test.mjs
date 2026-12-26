import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {ABOVE, CARD, float, Follower, HALF, LOWEST, Rig, WHEEL} from '../src/rig.ts'

const eye=new Vector3(.2,1.2,-.3), deg=Math.PI/180
const down=p=>{const v=p.clone().sub(eye);return Math.asin(-v.y/v.length())/deg}
/** Hands `apart` metres, `low` degrees below the eye, `far` metres away, facing `turn`. */
function hands(apart,low,far=.5,turn=0,tilt=0){
  const at=x=>new Vector3(x,-far*Math.sin(low*deg)+x*tilt,-far*Math.cos(low*deg)).applyAxisAngle(new Vector3(0,1,0),turn).add(eye)
  return {left:at(-apart/2),right:at(apart/2)}
}
function settle(h){const r=new Rig();r.update(eye,h,.011);return r}

test('letters stay at raised hands and never sink below 37 degrees',()=>{
  const near=new Vector3().copy(eye).add(new Vector3(.1,-.2,-.42))
  assert.ok(float(eye,near).distanceTo(near)<1e-9)
  let last=0
  for(let low=10;low<=88;low+=2){
    const {left}=hands(.3,low), p=float(eye,left)
    assert.ok(down(p)<LOWEST/deg+1e-6 && down(p)>=last-1e-9,low+' gives '+down(p));last=down(p)
    // Still straight above its hand in the wearer's view.
    const yaw=v=>Math.atan2(v.x-eye.x,-(v.z-eye.z))
    assert.ok(Math.abs(yaw(p)-yaw(left))<1e-6)
  }
  assert.ok(Number.isFinite(float(eye,eye.clone().add(new Vector3(0,-.5,0))).x))
})
test('text and letters stay level when the wearer turns or the hands are uneven',()=>{
  for(const turn of [0,1,-2.5])for(const tilt of [0,.3,-.4]){
    const r=settle(hands(.36,30,.5,turn,tilt))
    for(const part of [r.card,r.wheels.left,r.wheels.right]){
      assert.ok(Math.abs(part.x.dot(part.y))<1e-9 && Math.abs(part.x.dot(part.z))<1e-9)
      assert.ok(part.z.dot(eye.clone().sub(part.at).normalize())>.97,'faces the wearer')
    }
    assert.ok(Math.abs(r.card.x.y)<.02,'level line '+r.card.x.y)
  }
})
test('the circles are always side by side with the text on top, however the hands are held',()=>{
  for(const low of [15,35,55,80])for(const far of [.38,.5,.65])for(const tilt of [0,.3])for(let apart=-.1;apart<.8;apart+=.05){
    const r=settle(hands(apart,low,far,.4,tilt)), s=r.scale, {left,right}=r.wheels, name=[low,far,tilt,apart.toFixed(2)].join()
    const across=right.at.clone().sub(left.at), up=r.card.at.clone().sub(r.board.at)
    assert.ok(Math.abs(across.length()-2*HALF*s)<1e-9 && Math.abs(across.dot(r.board.x)-across.length())<1e-9,'circles '+name)
    assert.ok(Math.abs(up.length()-ABOVE*s)<1e-9 && Math.abs(up.dot(r.board.y)-up.length())<1e-9,'text '+name)
  }
  assert.ok(HALF>WHEEL && ABOVE-CARD.h/2>=WHEEL,'nothing overlaps')
  // Between the letters of two circles, the eyes move at most 14 degrees. Side by side with the text it was 31.
  assert.ok(2*Math.atan(HALF/.5)/deg<14.2)
})
test('the keyboard hangs in the middle between the hands, and only the lines stretch',()=>{
  const narrow=settle(hands(.2,30)), wide=settle(hands(.6,30))
  assert.ok(Math.abs(narrow.board.at.x-wide.board.at.x)<1e-9)
  const points=()=>Array.from({length:9},()=>new Vector3())
  for(const side of ['left','right'])for(const [apart,low] of [[.36,30],[.6,30],[.3,60]]){
    const h=hands(apart,low), r=settle(h), line=r.lead(side,h[side],points()), at=r.wheels[side].at
    assert.ok(line[8].distanceTo(h[side])<1e-9,'it ends at the hand')
    assert.ok(Math.abs(line[0].distanceTo(at)-(WHEEL+.0055)*r.scale)<1e-9,'it starts at the edge of the circle')
    // On the outside and never through the text.
    assert.ok(line[0].clone().sub(at).dot(r.board.x)*(side==='left'?-1:1)>0 && line.every(p=>p.clone().sub(at).dot(r.board.y)<HALF*r.scale))
  }
})
test('the circles make room for two open rings, and only then',()=>{
  const r=settle(hands(.36,30)), before=r.wheels.left.at.distanceTo(r.wheels.right.at), card=r.card.at.clone()
  r.update(eye,hands(.36,30),.011,.024)
  assert.ok(Math.abs(r.wheels.left.at.distanceTo(r.wheels.right.at)-before-.048)<1e-9)
  assert.ok(r.card.at.distanceTo(card)<1e-9)
})
test('a trembling hand leaves the letters still, a real move is followed, a lost hand waits',()=>{
  const f=new Follower(), p=new Vector3(0,0,0);f.step(p,.011)
  for(let i=0;i<300;i++)f.step(new Vector3(.0025*Math.sin(i),.0015*Math.cos(i*1.7),0),.011)
  assert.equal(f.at.length(),0)
  // A thumb gesture pulls the finger 8 mm for a fifth of a second.
  for(let i=0;i<18;i++)f.step(new Vector3(.008,0,0),.011)
  assert.ok(f.at.x<.0045,'gesture moved it '+f.at.x)
  for(let i=0;i<40;i++)f.step(new Vector3(.2,0,0),.011)
  assert.ok(f.at.x>.19,'followed to '+f.at.x)
})
test('when one hand is lost, the other carries the keyboard on without a jump',()=>{
  const r=settle(hands(.36,30)), before=r.board.at.clone(), h=hands(.36,30)
  r.update(eye,{left:null,right:h.right},.011)
  assert.ok(r.board.at.distanceTo(before)<1e-9)
  const moved=h.right.clone().add(new Vector3(.05,0,0))
  for(let i=0;i<200;i++)r.update(eye,{left:null,right:moved},.011)
  assert.ok(Math.abs(r.board.at.x-before.x-.05)<.006,'it follows the hand '+(r.board.at.x-before.x))
  const still=r.board.at.clone()
  r.update(eye,{left:null,right:null},.011)
  assert.ok(r.board.at.distanceTo(still)<1e-3)
  const one=new Rig();one.update(eye,{left:h.left,right:null},.011);assert.equal(one.ready,false)
})
