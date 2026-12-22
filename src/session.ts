import type { Sprint } from './sprint.ts'
import { bindings, Composer, progress, sides } from './composer.ts'
import type {Side} from './composer.ts'
import type {HandMode} from './hand.ts'

export const colors={left:'#72f7d8',right:'#c1acff'}
export const trays={'123':[...'1234567890'],'?!#':[...",.?!:;'-/@"]}
export const wristChars=['.',',','?','!','”','-','_','/','(',')','å','ä','ö']
export type Board = 'ABC'|keyof typeof trays
/** `late` marks a swipe the hand gate accepted just after the pose left typing. */
export type Press = {side:Side, button:number, target?:string, revision?:number, wrist?:boolean, board?:string, late?:boolean}
export type Signal = 'key'|'click'|'erase'|'finish'
export class Session {
  c = new Composer()
  sprint?:Sprint
  nativeStart?:()=>boolean
  nativeStop?:()=>void
  mode: Record<Side,HandMode>={left:'typing',right:'typing'}
  hover:Record<Side,string>={left:'',right:''}
  last:Record<Side,string>={left:'',right:''}
  flash:Record<Side,string>={left:'',right:''}
  strength:Record<Side,number>={left:1,right:1}
  private transition:Record<Side,number>={left:0,right:0}
  until:Record<Side,number>={left:0,right:0}
  board: Board='ABC'
  focus=true
  integrated=false
  xr=false
  wristExperiment=false
  guide=false
  diagnostics=false
  sound=true
  message=''
  messageEnd=0
  changes=0
  info: Record<Side,string>={left:'',right:''}
  onSignal: (event:Signal)=>void=()=>{}
  /** A recognized swipe or tap that the text rules refused. */
  onRefuse: (side:Side)=>void=()=>{}
  exit: ()=>void=()=>{}
  dirty(){this.changes++}
  get pointer():Side|undefined {return sides.find(h=>this.mode[h]==='pointing')}
  get step(){return progress(this.c)}
  setHand(side:Side, mode:HandMode) {
    if(mode===this.mode[side]) return
    this.mode[side]=mode
    // Hit testing follows actual state immediately. Only the pad ink fades.
    this.transition[side]=this.xr ? performance.now()+90 : 0
    if(!this.xr)this.strength[side]=mode==='typing'?1:.38
    this.hover[side]=''
    if(!this.pointer && !(this.wristExperiment && this.board==='123'))this.board='ABC'
    this.message=''
    this.dirty()
  }
  setHover(side:Side,id:string) {
    if(this.hover[side]===id) return
    this.hover[side]=id
    this.dirty()
  }
  setXR(xr:boolean){
    this.xr=xr
    this.focus=true
    this.board='ABC'
    this.diagnostics=this.guide=false
    for(const side of sides){
      this.setHand(side,xr?'lost':'typing')
      this.last[side]=this.info[side]=this.hover[side]=''
    }
    this.message=''
    this.dirty()
  }
  notify(message:string){
    this.message=message
    this.messageEnd=performance.now()+2400
    this.dirty()
  }
  tick(time:number){
    if(this.sprint?.tick())this.dirty()
    for(const h of sides){
      const end=this.transition[h]
      if(!end)continue
      const goal=this.mode[h]==='typing'?1:this.mode[h]==='pointing'?.38:.56
      const blend=Math.max(0,Math.min(1,1-(end-time)/90))
      this.strength[h]+=(goal-this.strength[h])*blend
      if(time>=end)this.transition[h]=0
      this.dirty()
    }
    for(const h of sides) if(this.flash[h] && time>=this.until[h]) {
      this.flash[h]=''
      this.dirty()
    }
    if(this.message && time>=this.messageEnd) {this.message=''; this.dirty()}
  }
  private entered(side:Side,key:string,event:Signal){
    this.flash[side]=key
    this.until[side]=performance.now()+155
    this.onSignal(event)
    this.dirty()
  }
  private routeDirect(press:Press){
    if(!this.typeDirect(press))this.onRefuse(press.side)
  }
  private typeDirect({side,button,late}:Press):boolean{
    if(this.sprint?.native || !this.focus || this.guide || (this.mode[side]!=='typing' && !late)) return false
    const action=bindings.typing.find(t=>t.button===button)?.[side]
    if(!action)return false
    if(action==='backspace' && this.sprint?.phase==='running' && this.sprint.mode==='forgiving')return false
    this.message=''
    const before=this.step
    const write=()=>{
      if(action==='backspace') this.c.erase()
      else if(action==='confirmSpace'){if(!this.c.commit(true))return false}
      else this.c.add(action)
      return true
    }
    if(!(this.sprint?this.sprint.apply(this.c,write):write())){
      if(!this.sprint && action==='confirmSpace')this.board='ABC'
      return false
    }
    this.entered(side,side+button,before!==8&&this.step===8?'finish':action==='backspace'?'erase':'key')
    return true
  }
  // Pointer targets belong to the last presented frame. Attach the text revision
  // so another hand cannot accidentally select a new candidate at the same spot.
  route(presses:Press[]){
    const ordered=sides.flatMap(h=>presses.filter(p=>p.side===h))
    for(const p of ordered) if(p.button!==0) this.routeDirect(p)
    const used=new Set<string>()
    for(const {side,button,target:id,revision,wrist,board} of ordered) {
      if(wrist && (!this.wristExperiment || revision!==this.c.revision || board!==this.board || !this.focus || this.guide || ['lost','unsupported'].includes(this.mode[side])))continue
      if(button!==0 || !id || (!wrist && this.mode[side]!=='pointing') || used.has(id)) continue
      if((id.startsWith('word:')||id.startsWith('spell:'))&&revision!==this.c.revision) continue
      used.add(id)
      if(!this.focus && !['open','exit'].includes(id)) continue
      const old=this.step
      const activate=()=>wrist?this.wristAction(side,id):this.action(id)
      const edits=/^(char:|word:|spell:)/.test(id)
      if(edits && this.sprint?.native)continue
      if(!(this.sprint&&edits?this.sprint.apply(this.c,activate):activate()))continue
      this.entered(side,id,old!==8&&this.step===8?'finish':'click')
      if(['close','open','exit','reset','guide'].includes(id)) break
    }
  }
  wristTargets(side:Side):string[]{
    if(!this.focus || this.guide)return []
    if(side==='right')return this.board==='ABC' && !this.c.spelling?this.c.matches.map(w=>'word:'+w):[]
    return (this.board==='123'?trays['123']:wristChars).map(c=>'char:'+c)
  }
  private wristAction(side:Side,id:string){
    if(!this.wristTargets(side).includes(id))return false
    if(side==='right')return this.action(id)
    const char=id.slice(5)
    if(char && 'åäö'.includes(char)){this.c.add(char);return true}
    return this.c.mark(char)
  }
  private sprintControl(id:string){
    const ctrl=id.slice(7)
    if(!this.sprint || !['sv','en','start','retry','next','prev','forgiving','strict','stop'].includes(ctrl))return false
    const start=ctrl==='start'||ctrl==='retry'
    if(start && this.sprint.native && !this.nativeStart?.())return false
    if(!start && this.sprint.native)this.nativeStop?.()
    this.sprint.control(ctrl,this.c);this.board='ABC';this.focus=true;this.dirty();return true
  }
  private action(id:string):boolean{
    if(id.startsWith('sprint:'))return this.sprintControl(id)
    if(this.sprint && (id==='language'||id==='reset'))return this.sprintControl('sprint:'+(id==='reset'?'stop':this.sprint.language==='sv'?'en':'sv'))

    const c=this.c
    this.message=''
    if(id==='exit'){this.exit();return true}
    if(id==='guide'){this.guide=!this.guide;this.board='ABC';return true}
    if(this.guide) return false
    if(id==='open'||id==='close') {this.focus=id==='open';this.board='ABC';return true}
    if(id==='debug'){this.diagnostics=!this.diagnostics;return true}
    if(id==='reset'){c.clear();this.board='ABC';return true}
    if(id==='language') {c.setLanguage(c.language==='sv'?'en':'sv');this.board='ABC';return true}
    if(id.startsWith('mode:')) {
      const board=id.slice(5)
      if(!bindings.pointing.modes.includes(board)) return false
      this.board=board as Board
      c.spelling=false
      return true
    }
    if(id==='spell'&&c.spellIndex!==-1){c.spelling=!c.spelling;this.board='ABC';return true}
    if(id.startsWith('spell:')) {c.resolve(id.slice(6));return true}
    if(id.startsWith('word:')) return c.commit(true,id.slice(5))
    if(id.startsWith('char:')){
      if(this.wristExperiment && this.wristTargets('left').includes(id))return this.wristAction('left',id)
      const char=id.slice(5)
      if(bindings.pointing.quickCharacters.includes(char) && char!==',') {
        c.add(char)
        if(this.board!=='123') this.board='ABC'
        return true
      }
      if(char!==',' && (this.board==='ABC' || !trays[this.board].includes(char))) return false
      if(!c.mark(char)) {this.board='ABC';return true}
      if(this.board!=='123') this.board='ABC'
      return true
    }
    return false
  }
  // Screen controls simulate a change of posture explicitly. Pointing must
  // still be selected before any ray-only keyboard actions.
  desktop(id:string) {
    if(this.xr) return
    if(id.startsWith('sprint:')){this.sprintControl(id);return}
    if(id.startsWith('hand:')){
      const h=id.slice(5) as Side
      this.setHand(h,this.mode[h]==='typing'?'pointing':'typing')
      this.onSignal('click')
    }else if(/^(left|right)[5-9]$/.test(id)){
      const side=id.slice(0,-1) as Side
      if(this.mode[side]!=='typing') return this.notify('Switch this hand back to Typing first.')
      this.route([{side,button:Number(id.slice(-1))}])
    }else if(['reset','language','open','guide'].includes(id)){
      this.action(id)
      this.dirty()
    }else if(this.pointer){
      this.route([{side:this.pointer,button:0,target:id,revision:this.c.revision}])
    }else this.notify('Select either hand above the keys to start pointing.')
  }
}
