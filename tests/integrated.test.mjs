import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {XRPanelRig} from '../src/xr-panels.ts'
import {Hud} from '../src/hud.ts'
import {Session} from '../src/session.ts'
import {Sprint,levels} from '../src/sprint.ts'
import {Composer,bindings} from '../src/composer.ts'
globalThis.Path2D??=Path2D

test('spatial atlas has separate ray-aimable boxes and a world-fixed Sprint',()=>{
  const rig=new XRPanelRig(new T.Scene(),new T.Texture()), s=new Session()
  s.integrated=true;s.sprint=new Sprint('integrated',()=>0,'en');s.setXR(true)
  const hud=new Hud(createCanvas(1,1),s,true)
  const eye=new T.Vector3(),rot=new T.Quaternion(),depth=.9
  hud.draw()
  let parts=hud.xrParts()
  rig.update(parts,eye,rot,0,hud.canvasWidth,930,depth)
  const sprint=rig.meshes.sprint.position.clone(), keyboard=rig.meshes.left.position.clone()
  assert.equal(rig.targets().length,3)
  assert.ok(sprint.x<keyboard.x && sprint.z<keyboard.z)
  const sprintHit=hud.hits.find(h=>h.id==='sprint:start')
  assert.ok(sprintHit.x>parts.find(x=>x.kind==='sprint').x)
  const material=rig.meshes.left.material
  assert.ok(material.depthWrite && material.depthTest)
  assert.ok(rig.meshes['left-selector'].position.z<keyboard.z)
  hud.setWristMode('left','wrist')
  parts=hud.xrParts()
  for(let t=40;t<=200;t+=40)rig.update(parts,eye,rot,t,hud.canvasWidth,930,depth)
  assert.ok(rig.meshes['left-selector'].position.z>rig.meshes.left.position.z)
  assert.ok(material.color.r<.23)
  assert.equal(rig.meshes.right.material.color.r,1)
  rig.update(parts,new T.Vector3(.2,.1,.3),rot,220,hud.canvasWidth,930,depth)
  assert.deepEqual(rig.meshes.sprint.position,sprint)
  assert.notDeepEqual(rig.meshes.left.position,keyboard)
})
test('English corpus covers every Sprint word and preserves the original exact ordering',()=>{
  const c=new Composer();c.setLanguage('en')
  const k=word=>[...word.toUpperCase()].map(l=>Object.keys(bindings.alphabets.en).find(t=>bindings.alphabets.en[t].includes(l))??l.toLowerCase())
  for(const w of [...new Set(levels.en.join(' ').toLowerCase().match(/[a-z]+/g)),'tomorrow','comfortable','international','computer']){
    c.clear();for(const t of k(w))c.add(t)
    assert.ok(c.matches.some(x=>x.toLowerCase()===w),w)
  }
  c.clear();for(const t of k('good'))c.add(t)
  assert.deepEqual(c.matches,['Good','Home','Gone'])
})
