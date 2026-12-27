import * as T from 'three'
import { sides } from './composer.ts'
import type { Side } from './composer.ts'
import type { Session } from './session.ts'
import type { Rig } from './rig.ts'
import type { Rings } from './ring.ts'
import { clamp, ease, lamp, TECH } from './light.ts'
import { plan } from './look.ts'

const limit=320, tau=Math.PI*2
const fire=new T.Color('#ff8021'), gold=new T.Color('#ffdf73'), ice=new T.Color(TECH), green=new T.Color('#47ffad')
const tint=new T.Color(), pos=new T.Vector3(), dir=new T.Vector3(), scratch=new T.Object3D(), basis=new T.Matrix4(), rotation=new T.Quaternion()
const beat=()=>({last:0,turn:0,age:1,magic:0,erase:false,cast:false,dual:false,heading:0,flux:0})
const particle=()=>({at:new T.Vector3(),v:new T.Vector3(),life:0})
const lens=(map:T.Texture)=>{
  // Bend just the existing sky panorama, never capture or blur an eye buffer.
  const mesh=lamp(map,new T.RingGeometry(.0001,.068,28,4),7.1,true)
  mesh.material.forceSinglePass=true
  mesh.material.color.set('#ffb07a')
  return mesh
}

/** One bounded batch for both hands. World particles detach from the moving keyboard. */
export class HeroEffects {
  private batch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,side:T.DoubleSide,forceSinglePass:true
  }),limit)
  private lenses?:Record<Side,ReturnType<typeof lens>>
  private count=0
  private pool=Array.from({length:96},particle)
  private head=0
  private clock=0
  private victory=1
  private best=false
  private slow=0
  private active=false
  private linked=false
  private beat={left:beat(),right:beat()}
  constructor(scene:T.Scene,sky?:T.Texture){
    const b=this.batch
    b.renderOrder=7.3;b.visible=false;b.frustumCulled=false
    b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    b.setColorAt(0,ice);b.instanceColor!.setUsage(T.DynamicDrawUsage)
    scene.add(b)
    if(sky){
      this.lenses={left:lens(sky),right:lens(sky)}
      scene.add(this.lenses.left,this.lenses.right)
    }
  }
  hide(){
    if(!this.active)return
    this.active=this.linked=this.batch.visible=false
    if(this.lenses)this.lenses.left.visible=this.lenses.right.visible=false
    for(const p of this.pool)p.life=0
  }
  private streak(at:T.Vector3,angle:number,length:number,color:T.Color,bright:number,width=.001){
    if(this.count>=limit||bright<.02)return
    scratch.position.copy(at)
    scratch.quaternion.copy(rotation);scratch.rotateZ(angle)
    scratch.scale.set(length,width,1);scratch.updateMatrix()
    this.batch.setMatrixAt(this.count,scratch.matrix)
    this.batch.setColorAt(this.count++,tint.copy(color).multiplyScalar(bright))
  }
  private ripple(side:Side,rig:Rig,eye:T.Vector3,magic:number){
    const mesh=this.lenses?.[side]
    if(!mesh)return
    mesh.visible=magic>.12&&this.slow<.45
    if(!mesh.visible)return
    const {at,z}=rig.wheels[side], {position,uv}=mesh.geometry.attributes
    mesh.position.copy(at).addScaledVector(z,-.011*rig.scale)
    mesh.scale.setScalar(rig.scale*magic);mesh.quaternion.copy(rotation)
    mesh.material.opacity=magic*.27
    for(let i=0;i<position.count;i++){
      const bend=1+.32*Math.sin(this.clock*6-Math.floor(i/29)*1.3)
      dir.fromBufferAttribute(position,i).multiplyScalar(bend*rig.scale).applyQuaternion(rotation).add(mesh.position).sub(eye).normalize()
      uv.setXY(i,.5+.49*dir.x/Math.max(.0001,Math.hypot(dir.x,dir.z)),.42+.565*dir.y)
    }
    uv.needsUpdate=true
  }
  update(s:Session,rig:Rig,rings:Rings,eye:T.Vector3,tips:Record<Side,T.Vector3|null>,dt:number){
    const {board,scale:k}=rig, {x,y,z}=board
    rotation.setFromRotationMatrix(basis.makeBasis(x,y,z))
    this.count=0
    if(!this.active){
      this.active=true;this.clock=0;this.victory=1
      for(const h of sides)this.beat[h]=beat()
    }
    // Reduce secondary detail on sustained slow frames. Input, labels and readiness never change.
    this.slow+=((dt>.018?1:0)-this.slow)*(1-Math.exp(-dt*3))
    this.clock+=dt
    const picker=s.c.spelling?s.c.picker?.side:undefined
    const dual=!!(s.dial.left?.sure&&s.dial.right?.sure)
    for(const h of sides){
      const b=this.beat[h], at=rig.wheels[h].at, dial=s.dial[h], tip=tips[h], sign=h==='left'?-1:1
      const speed=dial?clamp(Math.abs(dial.turn-b.turn)/Math.max(.01,dt)/210):0
      b.turn=dial?.turn??0
      b.magic+=((dial?.sure?1:dial?.32:0)-b.magic)*(1-Math.exp(-dt*16))
      this.ripple(h,rig,eye,b.magic)
      if(s.flash[h]&&s.until[h]!==b.last){
        b.last=s.until[h];b.age=0;b.erase=s.flash[h]==='right9';b.cast=s.flash[h]===h+'0';b.dual=this.linked
        b.heading=(plan.find(p=>s.flash[h]===h+p[0])?.[1]??90)*Math.PI/180
        if(!b.erase&&(s.sprint?.phase==='result'||(b.cast&&/[.!?]/.test(s.ended[h])))){
          this.victory=0;this.best=!!s.sprint?.record&&s.sprint.phase==='result'
        }
      }
      b.age=clamp(b.age+dt/(b.dual?.41:.31))
      if(b.age<1){
        // A swipe travels from thumb through plate to the display. Delete draws it back.
        const n=b.dual?32:16
        for(let i=0;i<n;i++){
          const u=clamp(b.age*1.35-i*.35/n), t=b.erase?1-u:u
          if(!u||u===1)continue
          pos.copy(at).addScaledVector(x,Math.cos(b.heading)*.045*k).addScaledVector(y,Math.sin(b.heading)*.045*k)
          if(t<.32)pos.lerp(tip??at,1-t/.32)
          else pos.lerp(rig.card.at,(t-.32)/.68)
          const wave=Math.sin(t*Math.PI)
          pos.addScaledVector(z,k*.034*wave).addScaledVector(x,k*wave*Math.sin(i*3+t*12)*(b.dual?.016:.006))
          this.streak(pos,t*7+i,.005*k,b.cast?i%2?fire:gold:ice,(1-i/n)*wave*2,.002*k)
        }
      }
      if(tip&&dial&&b.magic<.97){
        for(let j=0;j<6;j++)this.streak(tip,j*.52+this.clock*4,k*(.009+.011*(1-b.magic)),j%2?gold:fire,1.35*(1-b.magic))
      }
      if(dial?.sure){
        b.flux+=dt*(23+speed*155)*(this.slow>.4?.35:1)
        while(b.flux>=1){
          b.flux--
          const p=this.pool[this.head++%this.pool.length], a=this.head*2.4+this.clock+sign*b.turn*.05
          const c=Math.cos(a),d=Math.sin(a), r=.07*k*rings.open(h)
          p.at.copy(at).addScaledVector(x,r*c).addScaledVector(y,r*d)
          p.v.copy(x).multiplyScalar(-d*sign).addScaledVector(y,c*sign).multiplyScalar(.082+.16*speed).addScaledVector(z,.055*Math.sin(a*7))
          p.life=.36
        }
      }
      if(picker===h&&!dial){
        for(let i=0;i<32;i++){
          const a=i*tau/32+this.clock*.85
          pos.copy(at).addScaledVector(x,.031*k*Math.cos(a)).addScaledVector(y,.031*k*Math.sin(a)).addScaledVector(z,.008*k)
          this.streak(pos,a+i%2*1.57,.004*k,green,.88)
        }
      }
    }
    this.linked=dual
    for(const p of this.pool){
      if(p.life<=0)continue
      p.life-=dt;p.at.addScaledVector(p.v,dt);p.v.y-=dt*.42
      this.streak(p.at,Math.atan2(p.v.dot(y),p.v.dot(x)),.005*k,p.life>.26?gold:fire,p.life*4,.00085*k)
    }
    if(dual){
      // A knot of interlocking diamonds suspended between the two independent selectors.
      for(let i=0;i<48;i++){
        const a=i*tau/24+(i<24?1:-1)*this.clock*2
        const r=k*(.012+.006*Math.cos(4*a+this.clock*4))
        pos.copy(board.at).addScaledVector(x,Math.cos(a)*r).addScaledVector(y,Math.sin(a)*r).addScaledVector(z,k*(.024+.008*Math.sin(2*a)))
        this.streak(pos,a+.785,k*.004,i%3?gold:green,1.2)
      }
      for(let i=-16;i<=16;i++){
        pos.copy(board.at).addScaledVector(x,i*k*.003).addScaledVector(y,k*.002*Math.sin(i*.78+this.clock*15)).addScaledVector(z,.019*k)
        this.streak(pos,.45*Math.cos(i*.78+this.clock*15),k*.005,fire,1.7)
      }
    }
    this.victory=clamp(this.victory+dt/.74)
    const win=this.victory<1, t=win?this.victory:clamp(this.clock/.8)
    if(t<1){
      for(let i=0;i<72;i++){
        const a=i*tau/72, r=k*ease(t)
        pos.copy(win?rig.card.at:board.at).addScaledVector(x,.151*r*Math.cos(a)).addScaledVector(y,(win?.062:.125)*r*Math.sin(a))
        this.streak(pos,a+Math.PI/2,.01*k,win?this.best?green:gold:ice,1.7*Math.sin(t*Math.PI))
      }
    }
    this.batch.visible=this.count>0;this.batch.count=this.count
    if(this.count){this.batch.instanceMatrix.needsUpdate=true;this.batch.instanceColor!.needsUpdate=true}
  }
}
