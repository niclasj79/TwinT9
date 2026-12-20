import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene } from 'three'
import { HandContour } from '../src/hand-contour.ts'

globalThis.ProgressEvent ??= class extends Event {
  constructor(type, data){super(type);Object.assign(this,data)}
}
for(const side of ['left','right']){
  test(side+' vendor mesh loads, takes tracked poses, and detaches cleanly',async()=>{
    const blob=await readFile(new URL('../public/hands/'+side+'.glb',import.meta.url))
    const rig=await HandContour.load('data:model/gltf-binary;base64,'+blob.toString('base64'),0xb6fcf0)
    assert.equal(rig.root.visible,false)
    const scene=new Scene()
    scene.add(rig.root)
    assert.equal(rig.bones.size,25)
    const pose={transform:{position:{x:.08,y:.1,z:-.5},orientation:{x:0,y:0,z:0,w:1}}}
    assert.equal(rig.pose('wrist',pose),true)
    assert.deepEqual(rig.bones.get('wrist').position.toArray(),[.08,.1,-.5])
    assert.equal(rig.pose('index-finger-tip',pose),true)
    assert.equal(rig.pose('untracked-finger',pose),false)
    assert.equal(rig.pose('wrist',{transform:{position:pose.transform.position}}),false)
    assert.ok(rig.mesh.geometry.attributes.skinWeight.count>100)
    assert.equal(rig.mesh.frustumCulled,false)
    rig.dispose()
    assert.equal(scene.children.length,0)
  })
}
