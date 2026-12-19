// Keep session negotiation aligned with Three's VRButton without weakening hand access.
export function requestHandsSession(xr:Pick<XRSystem,'requestSession'>){
  return xr.requestSession('immersive-vr',{requiredFeatures:['hand-tracking'],optionalFeatures:['layers']})
}

export function firstFrameGuard(report:(detail:string)=>void, timeoutMs=7000){
  let pending=true
  let stage='binding the immersive renderer'
  const timer=setTimeout(()=>fail('No frame arrived while '+stage+'.'),timeoutMs)
  function stop(){
    pending=false
    clearTimeout(timer)
  }
  function fail(detail:string){
    if(!pending)return
    stop()
    report(detail)
  }
  return {
    waitingAt(next:string){stage=next},
    painted:stop,
    failedAt(next:string,e:unknown){fail('Error while '+next+': '+(e instanceof Error?e.message:String(e)))},
    stop
  }
}
