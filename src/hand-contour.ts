import { Bone, MeshBasicMaterial, SkinnedMesh } from 'three'
import type { Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export class HandContour {
  readonly root:Object3D
  readonly mesh:SkinnedMesh
  readonly bones:Map<string,Bone>
  private constructor(root:Object3D,mesh:SkinnedMesh,bones:Map<string,Bone>){
    this.root=root;this.mesh=mesh;this.bones=bones
  }
  static async load(url:string,color:string|number){
    const {scene}=await new GLTFLoader().loadAsync(url)
    let mesh:SkinnedMesh|undefined
    scene.traverse(obj=>{if(obj instanceof SkinnedMesh)mesh=obj})
    if(!mesh || mesh.skeleton.bones.length!==25)throw new Error('Invalid generic-hand rig')
    const bones=new Map(mesh.skeleton.bones.map(b=>[b.name,b]))
    if(bones.size!==25 || !bones.has('wrist'))throw new Error('Invalid generic-hand joint names')
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose()
    mesh.material=new MeshBasicMaterial({color,transparent:true,opacity:.56,depthWrite:false,depthTest:false})
    mesh.renderOrder=2
    mesh.frustumCulled=false
    scene.visible=false
    return new HandContour(scene,mesh,bones)
  }
  pose(name:string,pose:XRJointPose){
    const bone=this.bones.get(name)
    if(!bone || !pose.transform.orientation)return false
    const {position:p,orientation:q}=pose.transform
    bone.position.set(p.x,p.y,p.z)
    bone.quaternion.set(q.x,q.y,q.z,q.w)
    return true
  }
  dispose(){
    this.root.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.skeleton.dispose()
    for(const material of Array.isArray(this.mesh.material)?this.mesh.material:[this.mesh.material])material.dispose()
  }
}
