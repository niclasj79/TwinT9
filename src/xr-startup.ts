// Use the original WebXR base layer, not optional projection layers.
export function requestHandsSession(xr:Pick<XRSystem,'requestSession'>){
  return xr.requestSession('immersive-vr',{requiredFeatures:['hand-tracking']})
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

// The browser applies XR render state at the active animation frame. A rejected
// initial bind/clear need not imply the next frame will also be rejected.
export class NativeStartupGlError extends Error {
  readonly codes:number[]
  constructor(stage:string, codes:number[]) {
    super(stage+' produced WebGL '+codes.join(', ')+'.')
    this.codes=codes
  }
}

export function nativeStartupFrame(){
  let rejected=0
  return (active:boolean, clear:()=>void):'pending'|'retry'|'ready'=>{
    if(!active)return 'pending'
    try{clear();return 'ready'}catch(e){
      if(!(e instanceof NativeStartupGlError) || !e.codes.every(code=>code===1282||code===1286))throw e
      if(++rejected<3)return 'retry'
      throw new Error(e.message+' Rejected 3 startup frames.',{cause:e})
    }
  }
}
