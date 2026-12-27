import type { Sprint } from './sprint.ts'
import { attach, bindings, Composer, marks, sides, signs, SPELL } from './composer.ts'
import type {Side, State} from './composer.ts'
import type {HandMode} from './hand.ts'
import { Check } from './check.ts'
import type { CheckResult } from './check.ts'
import type { Drill } from './speed.ts'
import type { Ways } from './dial.ts'

export const colors={left:'#72f7d8',right:'#c1acff'}
export const trays={'123':[...'1234567890'],'?!#':[...",.?!:;'-/()_=@"]}
/** Where the letters are in VR: in wheels at the hands, or on one panel pinned in the room. */
export type Layout='hands'|'panel'
/** The look at the hands. The superhero one is an easter egg. */
export type Skin='calm'|'hero'
export const egg=/(?:^|[^\p{L}])(?:superhero|superhjälte)\P{L}*$/iu
export type Board = 'ABC'|keyof typeof trays
/** `late` marks a swipe the hand gate accepted just after the pose left typing.
 * Button 0 is a pinch while pointing. For a held one, see `Dial`. */
export type Press = {side:Side, button:number, target?:string, revision?:number, late?:boolean}
/** A held pinch. Turning the wrist moves `slot` along the options, and letting go enters it. */
export type Dial = {options:readonly string[], slot:number, turn:number, sure:boolean, revision:number}
export type Signal = 'key'|'click'|'erase'|'finish'|'turn'
export class Session {
  c = new Composer()
  sprint?:Sprint
  /** The guided gesture check. In VR it takes the place of the keyboard until it ends. */
  check?:Check
  /** A guided speed test or a paired Lab trial controls the prompt and timing. */
  drill?:Pick<Drill,'done'|'label'|'total'|'system'|'tick'|'skip'> & {
    readonly left:readonly unknown[]
    readonly started?:boolean
    readonly hint?:string
    readonly skipLabel?:string
    start?:()=>void
    interrupt?:()=>void
  }
  onCheck:(result:CheckResult)=>void=()=>{}
  nativeStart?:()=>boolean
  nativeStop?:()=>void
  mode: Record<Side,HandMode>={left:'typing',right:'typing'}
  hover:Record<Side,string>={left:'',right:''}
  dial:Partial<Record<Side,Dial>>={}
  /** How the last held pinch ended, for the picture at the hand. */
  ended:Record<Side,string>={left:'',right:''}
  private written:Partial<Record<Side,{state:State,revision:number}>>={}
  last:Record<Side,string>={left:'',right:''}
  flash:Record<Side,string>={left:'',right:''}
  strength:Record<Side,number>={left:1,right:1}
  private transition:Record<Side,number>={left:0,right:0}
  until:Record<Side,number>={left:0,right:0}
  board: Board='ABC'
  focus=true
  xr=false
  layout:Layout='panel'
  skin:Skin='calm'
  onSkin:(skin:Skin)=>void=()=>{}
  /** Show Sentence Sprint above the text field. */
  practice=false
  guide=false
  sound=true
  message=''
  messageEnd=0
  changes=0
  info: Record<Side,string>={left:'',right:''}
  /** `step` raises the note of a turn, so the options can be told apart by ear. */
  onSignal: (event:Signal,step?:number,side?:Side)=>void=()=>{}
  /** A recognized swipe or tap that the text rules refused. */
  onRefuse: (side:Side)=>void=()=>{}
  exit: ()=>void=()=>{}
  recenter: ()=>void=()=>{}
  dirty(){this.changes++}
  onHero:(cue:'suit'|'open'|'reverse'|'cast'|'dual',side?:Side)=>void=()=>{}
  setSkin(skin:Skin){
    this.skin=skin
    this.onSkin(skin)
    if(skin==='hero')this.onHero('suit')
    this.notify(skin==='hero'?'Superhero mode! Write superhero again to switch back.':'Back to the calm look.')
  }
  /** Writing the magic word changes the look, but never during a test. */
  private magic(before:State){
    if(before.tokens.length && !this.c.tokens.length && !this.drill && this.sprint?.phase!=='running' && egg.test(this.c.text))
      this.setSkin(this.skin==='calm'?'hero':'calm')
  }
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
      this.last[side]=this.info[side]=this.hover[side]=this.ended[side]=''
    }
    this.dial={}
    this.written={}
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
    for(const h of sides){
      const end=this.transition[h]
      if(!end)continue
      const goal=this.mode[h]==='typing'?1:this.mode[h]==='choosing'?0:this.mode[h]==='pointing'?.38:.56
      const blend=Math.max(0,Math.min(1,1-(end-time)/90))
      this.strength[h]+=(goal-this.strength[h])*blend
      if(time>=end)this.transition[h]=0
      // At the hands, the wheels fade by themselves. Don't redraw the text for that.
      if(!this.xr || this.layout==='panel')this.dirty()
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
    if(this.skin==='hero'&&key===side+'0')this.onHero(this.dial[side==='left'?'right':'left']?.sure?'dual':'cast',side)
    this.onSignal(event,0,side)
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
    const state=this.c.save(), {picker}=this.c, letter=picker?.side===side?picker.letters[button]:undefined
    if(picker && action!=='backspace' && !letter){
      if(picker.side!==side)this.notify('This letter is on your '+picker.side+' hand.')
      return false
    }
    const write=()=>{
      if(letter) this.c.resolve(letter)
      else if(action==='backspace') this.c.erase()
      else if(action==='confirmSpace'){if(!this.c.commit(true))return false}
      else this.c.add(action)
      return true
    }
    if(!(this.sprint?this.sprint.apply(this.c,write):write())){
      if(!this.sprint && action==='confirmSpace')this.board='ABC'
      return false
    }
    this.written[side]={state,revision:this.c.revision}
    this.entered(side,side+button,this.finished()??(action==='backspace'?'erase':'key'))
    if(action==='confirmSpace' && !letter)this.magic(state)
    return true
  }
  private finished():Signal|undefined{return this.sprint?.phase==='result'?'finish':undefined}
  /** What a held pinch offers: marks and symbols on the left hand, words on the right. */
  options(side:Side):readonly string[]{
    if(this.check)return this.check.options(side)
    if(this.drill?.done || this.sprint?.native || !this.focus || this.guide)return []
    if(side==='left')return signs
    // The way out when no word fits is always the last option.
    return this.c.spelling?[]:this.c.spellIndex===-1?this.c.matches:[...this.c.matches,SPELL]
  }
  /** The left hand turns inward for marks and outward for symbols. Words lie both ways. */
  ways(side:Side):Ways{
    const {length}=this.dial[side]?.options??this.options(side), inward=side==='left'?Math.min(marks.length,length):length
    return side==='left'?{inward,outward:length-inward}:{inward}
  }
  /** Fingertips meet. Nothing is chosen yet. */
  grip(side:Side){
    this.dial[side]={options:this.options(side),slot:-1,turn:0,sure:false,revision:this.c.revision}
    this.dirty()
  }
  /** The pinch is meant. `stray` says that this hand's last swipe or tap was part of the movement. */
  settle(side:Side,stray:boolean){
    const dial=this.dial[side], last=this.written[side]
    if(!dial)return
    // Leave a finished sentence alone, and a text the other hand has changed since.
    if(stray && this.check)this.check.takeBack()
    else if(stray && last?.revision===this.c.revision && this.sprint?.phase!=='result')this.c.takeBack(last.state)
    this.written[side]=undefined
    this.message=''
    if(this.skin==='hero'&&!dial.sure)this.onHero('open',side)
    this.dial[side]={...dial,options:this.options(side),sure:true,revision:this.c.revision}
    this.dirty()
  }
  /** False when the options changed under a turned wrist, so that the turn must start again. */
  turn(side:Side,turn:number,slot:number):boolean{
    const dial=this.dial[side]
    if(!dial)return true
    if(side==='right' && dial.sure && dial.revision!==this.c.revision && !this.check){
      this.dial[side]={...dial,options:this.options(side),slot:-1,turn:0,revision:this.c.revision}
      this.dirty()
      return false
    }
    dial.turn=turn
    if(slot!==dial.slot){
      dial.slot=slot
      // Both ways start from the lowest note.
      this.onSignal('turn',side==='left'&&slot>=marks.length?slot-marks.length+1:slot+1,side)
      this.dirty()
    }
    return true
  }
  /** Fingertips part. Enter the option, if there is one. */
  letGo(side:Side,slot:number){
    const dial=this.dial[side], value=dial?.options[slot]
    delete this.dial[side]
    if(this.skin==='hero'&&dial?.sure&&value===undefined)this.onHero('reverse',side)
    this.ended[side]=value??''
    this.dirty()
    if(this.check){if(dial)this.check.choose(side,slot);return}
    if(!dial || value===undefined){
      if(dial && !dial.options.length && side==='right')this.notify(this.c.spelling?'Swipe to pick the letter.':'No word to choose yet. Swipe first.')
      return
    }
    if(value===SPELL){this.c.spell();this.entered(side,side+'0','click');return}
    if(side==='left' && marks.includes(value) && !this.c.display.trim()){this.notify('Type a word first.');this.onRefuse(side);return}
    // With both hands turned, the text shows the right hand's word and this mark. Enter both.
    const word=side==='left'?this.dial.right?.options[this.dial.right.slot]:undefined, {pick}=this.c, before=this.c.save()
    if(word!==undefined && this.c.matches.includes(word))this.c.pick=this.c.matches.indexOf(word)
    const write=()=>side==='left'?this.c.mark(value):this.c.commit(true,value)
    if(!(this.sprint?this.sprint.apply(this.c,write):write())){
      this.ended[side]=''
      this.c.pick=pick
      if(this.c.spelling)this.notify('Not a whole word yet. Pick its letters.')
      this.onRefuse(side)
      return
    }
    this.entered(side,side+'0',this.finished()??'click')
    this.magic(before)
  }
  /** The pinch was not meant, or the hand was lost. Nothing is entered. */
  release(side:Side){
    if(!this.dial[side])return
    if(this.skin==='hero'&&this.dial[side]?.sure)this.onHero('reverse',side)
    delete this.dial[side]
    this.ended[side]=''
    this.dirty()
  }
  /** The text as it would read if the wearer let go now. */
  get view():{text:string,start:number,by?:Side}{
    const c=this.c, plain={text:c.display,start:c.text.length}, {left,right}=this.dial
    if(this.check)return plain
    const pointed=right?.options[right.slot], word=pointed===SPELL?undefined:pointed, mark=left?.options[left.slot]
    if(word!==undefined)return {text:mark===undefined?c.text+word:attach(c.text+word,mark).text.trimEnd(),start:c.text.length,by:'right'}
    if(mark===undefined || (marks.includes(mark) && !plain.text.trim()) || (c.tokens.length&&!c.shown))return c.pick===null?plain:{...plain,by:'right'}
    const text=attach(c.text+(c.tokens.length?c.shown:''),mark,c.autoSpace&&!c.tokens.length).text.trimEnd()
    return {text,start:c.tokens.length?c.text.length:text.length-1,by:'left'}
  }
  /** On the page, the Enter key steps through the words. */
  private nextWord():boolean{
    const write=()=>this.c.nextWord(), done=this.sprint?this.sprint.apply(this.c,write):write()
    this.entered('right','right0',this.finished()??'click')
    if(!done)this.notify(this.c.tokens.length?'No other word. Choose Spell to pick letters.':'Type a word first.')
    return done
  }
  // Pointer targets belong to the last presented frame. Attach the text revision
  // so another hand cannot accidentally select a new candidate at the same spot.
  route(presses:Press[]){
    const ordered=sides.flatMap(h=>presses.filter(p=>p.side===h))
    if(this.xr && this.check){this.routeCheck(ordered);return}
    for(const p of ordered) if(p.button!==0) this.routeDirect(p)
    const used=new Set<string>()
    for(const {side,button,target:id,revision} of ordered) {
      if(button!==0 || !id || this.mode[side]!=='pointing' || used.has(id)) continue
      if((id.startsWith('word:')||id.startsWith('spell:'))&&revision!==this.c.revision) continue
      used.add(id)
      if(!this.focus && !['open','exit'].includes(id)) continue
      if(this.select(side,id) && ['close','open','exit','reset','guide'].includes(id)) break
    }
  }
  /** Use one control. False when it had nothing to do. */
  private select(side:Side,id:string):boolean{
    const activate=()=>this.action(id), edits=/^(char:|word:|spell:)/.test(id)
    if(edits && this.sprint?.native)return false
    if(!(this.sprint&&edits?this.sprint.apply(this.c,activate):activate()))return false
    this.entered(side,id,edits?this.finished()??'click':'click')
    return true
  }
  private routeCheck(presses:Press[]){
    for(const {side,button,target} of presses){
      if(button){
        this.entered(side,side+button,'key')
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
    if(id==='skin'){this.setSkin(this.skin==='calm'?'hero':'calm');return true}
    if(id==='spell'&&c.spellIndex!==-1){if(c.spelling)c.spelling=false;else c.spell();this.board='ABC';return true}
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
  /** A click or a key on the page. There is no wrist here, so a click opens a ring and the next
   * click chooses from it. */
  desktop(id:string) {
    if(this.xr) return
    const [kind,side,slot]=id.split(':') as [string,Side,string], open=sides.find(h=>this.dial[h])
    const choose=(h:Side,at:number)=>{this.settle(h,false);this.turn(h,0,at);this.letGo(h,at)}
    if(kind==='pick'){choose(side,Number(slot));return}
    // Any other click closes an open ring.
    for(const h of sides)this.release(h)
    if(kind==='pinch'){if(open!==side){this.grip(side);this.settle(side,false)}}
    else if(kind==='sign'){if(!this.sprint?.native){this.grip('left');choose('left',signs.indexOf(id.slice(5)))}}
    else if(id==='right0'){if(!this.sprint?.native)this.nextWord()}
    else if(/^(left|right)[5-9]$/.test(id))this.route([{side:id.slice(0,-1) as Side,button:Number(id.slice(-1)),revision:this.c.revision}])
    else if(kind==='sprint')this.sprintControl(id)
    else this.select(kind==='char'?'left':'right',id)
    this.dirty()
  }
}
