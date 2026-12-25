import type { Sprint } from './sprint.ts'
import { bindings, Composer, sides } from './composer.ts'
import type {Side} from './composer.ts'
import type {HandMode} from './hand.ts'
import { Check } from './check.ts'
import type { CheckResult } from './check.ts'
import type { Drill } from './speed.ts'

export const colors={left:'#72f7d8',right:'#c1acff'}
export const trays={'123':[...'1234567890'],'?!#':[...",.?!:;'-/@"]}
/** Where the letters are in VR: in wheels at the hands, or on one panel pinned in the room. */
export type Layout='hands'|'panel'
export type Board = 'ABC'|keyof typeof trays
/** `late` marks a swipe the hand gate accepted just after the pose left typing.
 * `rest` marks a fingertip pinch made in the typing posture, without a ray target. */
export type Press = {side:Side, button:number, target?:string, revision?:number, late?:boolean, rest?:boolean}
export type Signal = 'key'|'click'|'erase'|'finish'
export class Session {
  c = new Composer()
  sprint?:Sprint
  /** The guided gesture check. In VR it takes the place of the keyboard until it ends. */
  check?:Check
  /** One half of the guided speed test. It picks and starts the sentences. */
  drill?:Drill
  onCheck:(result:CheckResult)=>void=()=>{}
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
  xr=false
  layout:Layout='panel'
  /** Show Sentence Sprint above the text field. */
  practice=false
  guide=false
  sound=true
  message=''
  messageEnd=0
  changes=0
  info: Record<Side,string>={left:'',right:''}
  onSignal: (event:Signal)=>void=()=>{}
  /** A recognized swipe or tap that the text rules refused. */
  onRefuse: (side:Side)=>void=()=>{}
  exit: ()=>void=()=>{}
  recenter: ()=>void=()=>{}
  dirty(){this.changes++}
  startCheck(){
    const check=this.check=new Check()
    check.onSignal=event=>this.onSignal(event)
    check.onDone=result=>this.onCheck(result)
    this.dirty()
  }
  get pointer():Side|undefined {return sides.find(h=>this.mode[h]==='pointing')}
  setHand(side:Side, mode:HandMode) {
    if(mode===this.mode[side]) return
    this.mode[side]=mode
    // Hit testing follows actual state immediately. Only the pad ink fades.
    this.transition[side]=this.xr ? performance.now()+90 : 0
    if(!this.xr)this.strength[side]=mode==='typing'?1:.38
    this.hover[side]=''
    if(!this.pointer)this.board='ABC'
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
    this.guide=false
    for(const side of sides){
      this.setHand(side,xr?'lost':'typing')
      this.last[side]=this.info[side]=this.hover[side]=''
    }
    this.message=''
    if(xr)this.check?.resume()
    this.dirty()
  }
  notify(message:string){
    this.message=message
    this.messageEnd=performance.now()+2400
    this.dirty()
  }
  tick(time:number){
    if(this.sprint?.tick())this.dirty()
    if(this.xr && this.check?.tick(time,this.mode))this.dirty()
    if(this.drill && this.drill.system!==this.xr && this.drill.tick(time,this.mode))this.dirty()
    if(this.drill?.layout && this.drill.layout!==this.layout){this.layout=this.drill.layout;this.dirty()}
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
    if(this.drill?.done || this.sprint?.native || !this.focus || this.guide || (this.mode[side]!=='typing' && !late)) return false
    const action=bindings.typing.find(t=>t.button===button)?.[side]
    if(!action)return false
    if(action==='backspace' && this.sprint?.phase==='running' && this.sprint.mode==='forgiving')return false
    this.message=''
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
    this.entered(side,side+button,this.finished()??(action==='backspace'?'erase':'key'))
    return true
  }
  private finished():Signal|undefined{return this.sprint?.phase==='result'?'finish':undefined}
  /** Left pinch: next punctuation mark. Right pinch: next word choice. */
  private pinch({side,revision}:Press):boolean{
    // The other hand just changed the text, so this pinch answers an old word.
    if(this.sprint?.native || !this.focus || this.guide || revision!==this.c.revision)return false
    this.message=''
    const write=()=>side==='left'?this.c.nextMark():this.c.nextWord()
    const done=this.sprint?this.sprint.apply(this.c,write):write()
    this.entered(side,side+'0',this.finished()??'click')
    if(!done)this.notify(side==='right'?(this.c.tokens.length?'No other word. Point at Spell to pick letters.':'Type a word first.'):
      this.c.tokens.length?'Unknown word. Point at Spell to pick letters.':'')
    return done
  }
  // Pointer targets belong to the last presented frame. Attach the text revision
  // so another hand cannot accidentally select a new candidate at the same spot.
  route(presses:Press[]){
    const ordered=sides.flatMap(h=>presses.filter(p=>p.side===h))
    if(this.xr && this.check){this.routeCheck(ordered);return}
    for(const p of ordered) if(p.button!==0) this.routeDirect(p)
    for(const p of ordered) if(p.rest && !this.pinch(p)) this.onRefuse(p.side)
    const used=new Set<string>()
    for(const {side,button,target:id,revision,rest} of ordered) {
      if(button!==0 || rest || !id || this.mode[side]!=='pointing' || used.has(id)) continue
      if((id.startsWith('word:')||id.startsWith('spell:'))&&revision!==this.c.revision) continue
      used.add(id)
      if(!this.focus && !['open','exit'].includes(id)) continue
      const activate=()=>this.action(id)
      const edits=/^(char:|word:|spell:)/.test(id)
      if(edits && this.sprint?.native)continue
      if(!(this.sprint&&edits?this.sprint.apply(this.c,activate):activate()))continue
      this.entered(side,id,edits?this.finished()??'click':'click')
      if(['close','open','exit','reset','guide'].includes(id)) break
    }
  }
  private routeCheck(presses:Press[]){
    for(const {side,button,target,rest} of presses){
      if(button || rest){
        if(this.check!.press(side,button)){this.check=undefined;break}
      }else if(target && this.mode[side]==='pointing'){
        this.entered(side,target,'click')
        if(target==='exit')this.exit()
        else if(target==='check:again')this.startCheck()
        else this.check=undefined
        break
      }
    }
    this.dirty()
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
    if(id==='recenter'){this.recenter();return true}
    if(id==='drill:skip')return !!this.drill?.skip()
    if(id==='practice'){
      // Opening practice keeps the text. Only a started run clears it.
      this.practice=!this.practice
      return this.sprint?.phase==='ready' || this.sprintControl('sprint:stop')
    }
    if(this.sprint && this.practice && (id==='language'||id==='reset'))return this.sprintControl('sprint:'+(id==='reset'?'stop':this.sprint.language==='sv'?'en':'sv'))

    const c=this.c
    this.message=''
    if(id==='exit'){this.exit();return true}
    if(id==='guide'){this.guide=!this.guide;this.board='ABC';return true}
    if(this.guide) return false
    if(id==='open'||id==='close') {this.focus=id==='open';this.board='ABC';return true}
    if(id==='reset'){c.clear();this.board='ABC';return true}
    if(id==='language') {
      c.setLanguage(c.language==='sv'?'en':'sv')
      this.sprint?.setLanguage(c.language)
      this.board='ABC';return true
    }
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
      const char=id.slice(5)
      if(this.board==='ABC' || !trays[this.board].includes(char)) return false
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
    }else if(/^(left|right)[05-9]$/.test(id)){
      const side=id.slice(0,-1) as Side
      if(this.mode[side]!=='typing') return this.notify('Switch this hand back to Typing first.')
      const button=Number(id.slice(-1))
      this.route([{side,button,rest:!button,revision:this.c.revision}])
    }else if(['reset','language','open','guide','practice','drill:skip'].includes(id)){
      this.action(id)
      this.dirty()
    }else if(this.pointer){
      this.route([{side:this.pointer,button:0,target:id,revision:this.c.revision}])
    }else this.notify('Select a hand label above the keys to start pointing.')
  }
}
