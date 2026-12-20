import * as T from 'three'
import type {XRPart} from './hud.ts'

type Kind=XRPart['kind']
const kinds:Kind[]=['left','right','left-selector','right-selector','sprint']
const forward=new T.Vector3(), point=new T.Vector3(), up=new T.Vector3(0,1,0)
type Plate=T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>

export function atlasUV(mesh:T.Mesh,x:number,y:number,w:number,h:number,tw:number,th:number){
  const attr=mesh.geometry.getAttribute('uv')
  attr.setXY(0,x/tw,1-y/th)
  attr.setXY(1,(x+w)/tw,1-y/th)
  attr.setXY(2,x/tw,1-(y+h)/th)
  attr.setXY(3,(x+w)/tw,1-(y+h)/th)
  attr.needsUpdate=true
}

export class XRPanelRig {
  meshes:Record<Kind,Plate>
  private anchor?:{position:T.Vector3,rotation:T.Quaternion}
  private crops=new Map<Kind,string>()
  private lift={left:0,right:0}
  private time?:number
  constructor(scene:T.Scene,texture:T.Texture){
    const make=(kind:Kind)=>{
      const selector=kind.endsWith('-selector')
      const material=new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.04,depthWrite:true,depthTest:true,side:T.FrontSide})
      const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material)
      mesh.renderOrder=selector?2:1
      mesh.visible=false
      scene.add(mesh)
      return mesh
    }
    this.meshes={left:make('left'),right:make('right'),'left-selector':make('left-selector'),'right-selector':make('right-selector'),sprint:make('sprint')}
  }
  resetAnchor(){this.anchor=undefined}
  hide(){for(const k of kinds)this.meshes[k].visible=false}
  targets(){
    // Wrist strips are committed by roll+pinch, never mistaken for a ray hit.
    return [this.meshes.left,this.meshes.right,this.meshes.sprint].filter(m=>m.visible)
  }
  update(parts:XRPart[],eye:T.Vector3,rot:T.Quaternion,now:number,atlasWidth:number,atlasHeight:number,depth:number){
    const prev=this.time??now
    const f=1-Math.exp(-Math.max(0,Math.min(50,now-prev))/34)
    this.time=now
    for(const side of ['left','right'] as const){
      const target=parts.find(p=>p.kind===side+'-selector')?.active?1:0
      this.lift[side]+=(target-this.lift[side])*f
    }
    this.hide()
    if(!this.anchor && parts.some(p=>p.kind==='sprint')){
      forward.set(0,0,-1).applyQuaternion(rot).projectOnPlane(up)
      if(forward.lengthSq()<.001)forward.set(0,0,-1)
      forward.normalize()
      const yaw=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),forward)
      const position=new T.Vector3(-.72,-.03,-(depth+.16)).applyQuaternion(yaw).add(eye)
      const aim=eye.clone();aim.y=position.y
      const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(aim,position,up))
      this.anchor={position,rotation}
    }
    for(const p of parts){
      if(!(p.width>0&&p.height>0))continue
      const mesh=this.meshes[p.kind], k=p.kind
      const crop=[p.x,p.y,p.width,p.height,atlasWidth,atlasHeight].join(':')
      if(this.crops.get(k)!==crop){atlasUV(mesh,p.x,p.y,p.width,p.height,atlasWidth,atlasHeight);this.crops.set(k,crop)}
      if(k==='sprint' && this.anchor){
        const width=.49,height=Math.min(.91,width*p.height/p.width)
        mesh.scale.set(width,height,1)
        mesh.position.copy(this.anchor.position)
        mesh.quaternion.copy(this.anchor.rotation)
      } else if(k==='left'||k==='right') {
        const width=.324,height=width*p.height/p.width
        mesh.scale.set(width,height,1)
        mesh.position.copy(point.set(k==='left'?-.201:.201,0,-depth).applyQuaternion(rot).add(eye))
        mesh.quaternion.copy(rot)
        const dim=1-.80*this.lift[k]
        mesh.material.color.setRGB(dim,dim,dim)
      } else if(k==='left-selector'||k==='right-selector') {
        const side=k==='left-selector'?'left':'right',lift=this.lift[side]
        const width=side==='left'?.105:.200
        const height=Math.min(.52,width*p.height/p.width)
        const dist=depth+.055-.115*lift,perspective=dist/depth
        const x=side==='left'?-.010-width/2:.010+width/2
        mesh.scale.set(width*perspective,height*perspective,1)
        mesh.position.copy(point.set(x*perspective,(.168-height/2)*perspective,-dist).applyQuaternion(rot).add(eye))
        mesh.quaternion.copy(rot)
      }
      mesh.visible=true
      mesh.updateMatrixWorld(true)
    }
  }
}
