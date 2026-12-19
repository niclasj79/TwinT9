import test from 'node:test'
import assert from 'node:assert/strict'
import { firstFrameGuard, requestHandsSession } from '../src/xr-startup.ts'

test('immersive entry keeps hand tracking required and negotiates Three projection layers',async()=>{
  const session={}
  let request
  const xr={requestSession(mode,options){request={mode,options};return Promise.resolve(session)}}
  const pending=requestHandsSession(xr)
  assert.deepEqual(request,{mode:'immersive-vr',options:{requiredFeatures:['hand-tracking'],optionalFeatures:['layers']}})
  assert.equal(await pending,session)
})

test('no submitted first frame times out with the last startup checkpoint',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const reports=[]
  const guard=firstFrameGuard(detail=>reports.push(detail),50)
  guard.waitingAt('waiting for a visible viewer pose')
  t.mock.timers.tick(49)
  assert.deepEqual(reports,[])
  t.mock.timers.tick(1)
  assert.deepEqual(reports,['No frame arrived while waiting for a visible viewer pose.'])
  guard.failedAt('test',new Error('duplicate'))
  assert.equal(reports.length,1)
})

test('a submitted frame or normal session exit cancels the startup watchdog',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const reports=[]
  firstFrameGuard(detail=>reports.push(detail),50).painted()
  firstFrameGuard(detail=>reports.push(detail),50).stop()
  t.mock.timers.tick(50)
  assert.deepEqual(reports,[])
})

test('a first-frame exception becomes one actionable failure',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const reports=[]
  const guard=firstFrameGuard(detail=>reports.push(detail),50)
  guard.failedAt('drawing the first immersive frame',new Error('framebuffer unavailable'))
  t.mock.timers.tick(50)
  assert.deepEqual(reports,['Error while drawing the first immersive frame: framebuffer unavailable'])
})
