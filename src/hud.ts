import { bindings, lesson, sides } from './composer.ts'
import type {Side} from './composer.ts'
import { colors, Session, trays } from './session.ts'

export const W=1000, H=930
export type XRPart={kind:'left'|'right'|'left-selector'|'right-selector'|'sprint',x:number,y:number,width:number,height:number,active?:boolean}
export type Hit={id:string,label:string,x:number,y:number,w:number,h:number,ray:boolean}
const paper='#f6fbff', soft='#b8c8dd', mint=colors.left, lilac=colors.right
const ic:Record<string,string>={
  reset:'M4 10A8.5 8.5 0 1 1 6 18 M4 4v6h6',
  close:'M5 5l14 14M19 5L5 19',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5.8 5-5.8 15 0 20 5.8-5 5.8-15 0-20',
  up:'M12 21V3M4.5 10.5L12 3l7.5 7.5',
  arrow:'M12 21V3M4.5 10.5L12 3l7.5 7.5',
  del:'M8 4h12q2 0 2 2v12q0 2-2 2H8L1 12z M11 9l6 6M17 9l-6 6',
  pointer:'M3 2l18 9-8 2-3 8z M14.5 14.5L21 21',
  check:'M3 13l6 6L21 5',
  space:'M3 9v8h18V9',
  switch:'M4 8h16l-4-4M20 16H4l4 4',
  hand:'M7 12V5a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-6a1.6 1.6 0 1 1 3.2 0v7-4a1.6 1.6 0 1 1 3.2 0v7c0 5-3 8-7 8-3 0-5-1-6.5-3L2 12.5c-1.1-1.9 1.1-3.5 2.6-2.1L7 13z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2',
  tap:'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3C12 12 12 13 12 14M12 17v.2',
  eye:'M2 12q10-16 20 0-10 16-20 0M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0'
}
const rotate:Record<number,number>={5:-90,6:90,7:0,8:180}
const names:Record<number,string>={5:'left',6:'right',7:'forward',8:'backward',9:'tap'}
const modes={typing:'Typing',pointing:'Pointing',lost:'No hand',changing:'Ready?',unsupported:'Check XR'}
const typeface='"DM Sans",Arial,sans-serif'

export class Hud {
  panel:HTMLCanvasElement
  g:CanvasRenderingContext2D
  hits:Hit[]=[]
  wristExperiment=false
  wristModes:Partial<Record<Side,'wrist'|'ray'>>={}
  setWristMode(side:Side,mode:'wrist'|'ray'|undefined){
    if(this.wristModes[side]===mode)return
    this.wristModes[side]=mode
    this.s.dirty()
  }
  s:Session
  small=false
  private offset=0
  get legacyWidth(){return W+(this.s.sprint?380:0)}
  get canvasWidth(){return this.spatial?1920:this.legacyWidth}
  mouseOver=''
  readonly spatial:boolean
  constructor(canvas:HTMLCanvasElement, state:Session, spatial=false){
    this.panel=canvas
    this.g=canvas.getContext('2d',{alpha:true})!
    this.s=state
    this.spatial=spatial
    this.resize(1.7)
  }
  resize(ratio:number){
    this.panel.width=Math.round(this.canvasWidth*ratio)
    this.panel.height=Math.round(H*ratio)
    this.g.setTransform(this.panel.width/this.canvasWidth,0,0,this.panel.height/H,0,0)
    this.s.dirty()
  }
  target(x:number,y:number):string {
    return this.hits.find(t=>t.ray && x>=t.x && x<=t.x+t.w && y>=t.y && y<=t.y+t.h)?.id??''
  }
  hit(id:string,label:string,x:number,y:number,w:number,h:number,ray=true){
    this.hits.push({id,label,x:x+this.offset,y,w,h,ray})
  }
  rect(x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient,stroke:string|CanvasGradient='',line=1.5){
    const g=this.g
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill()
    if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke()}
  }
  dot(x:number,y:number,r:number,fill:string){
    this.g.beginPath();this.g.arc(x,y,r,0,2*Math.PI);this.g.fillStyle=fill;this.g.fill()
  }
  txt(str:string,x:number,y:number,size:number,color=paper,weight=550,max=990,align:CanvasTextAlign='center'){
    const g=this.g
    g.font=weight+' '+size+'px '+typeface
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
    g.fillText(str,x,y,max)
  }
  icon(name:string,x:number,y:number,size:number,color=paper,angle=0,mirror=false){
    const g=this.g
    g.save();g.translate(x,y);g.rotate(angle*Math.PI/180);g.scale((mirror?-1:1)*size/24,size/24);g.translate(-12,-12)
    g.lineWidth=1.95;g.lineCap='round';g.lineJoin='round';g.strokeStyle=color
    g.stroke(new Path2D(ic[name]));g.restore()
  }
  highlight(id:string){
    const s=this.s
    for(const h of sides) if(id===s.flash[h] || id===s.hover[h]) return colors[h]
    return id===this.mouseOver?paper:''
  }
  glass(x:number,y:number,w:number,h:number) {
    const g=this.g
    const grad=g.createLinearGradient(x,y,x+w,y+h)
    grad.addColorStop(0,'rgba(11,38,55,.93)')
    grad.addColorStop(.46,'rgba(12,24,46,.94)')
    grad.addColorStop(1,'rgba(31,28,63,.93)')
    const line=g.createLinearGradient(x,y,x+w,y+120)
    line.addColorStop(0,'#83decd88');line.addColorStop(.49,'#bcd5ef4d');line.addColorStop(1,'#b9a6ff99')
    this.rect(x,y,w,h,42,grad,line,2)
  }
  pill(id:string,label:string,x:number,y:number,w:number,h:number,active=false,accessible=label,icon?:string){
    const high=this.highlight(id)
    this.hit(id,accessible,x,y,w,h)
    this.rect(x,y,w,h,Math.min(18,h/3),high?high+'38':active?'#74ffe521':'#b8cdff12',
      high||(active?'#82ffe4a0':'#c3d6fc35'),high?2.8:1.5)
    if(icon) this.icon(icon,x+(label?29:w/2),y+h/2,27,high||paper)
    if(label) this.txt(label,x+w/2+(icon?14:0),y+h/2+1,this.small?31:24,active?mint:paper,620,w-(icon?48:12))
  }
  heading(){
    const s=this.s,step=s.step,g=this.g
    g.save()
    g.shadowColor='#030c22';g.shadowBlur=15
    this.txt(s.sprint?'TwinT9 · Sprint Keyboard':step===8?'Hej, Åsa  ✓':step<0?'Free typing':'Type “Hej, Åsa”',500,42,this.small?58:47,paper,660,700)
    g.restore()
    if(s.sprint)return
    if(step>=0 && step<8) {
      lesson.forEach(([hand,button,char],i)=>{
        const x=500+(i-3.5)*93, color=hand==='pointer'?paper:colors[hand]
        const current=step===i
        this.rect(x-40,86,80,48,14,current?color:step>i?'#133c47e8':'#0a142cc9',current?color:'#e4faff44',1.5)
        const fg=current?'#07182c':step>i?mint:color
        if(step>i) this.icon('check',x,110,24,fg)
        else if(hand==='pointer'){
          this.icon('pointer',x-11,110,22,fg)
          this.txt(char,x+13,char===','?105:110,char===','?34:24,fg,750)
        }else{
          this.txt(hand[0].toUpperCase(),x-14,111,23,fg,700)
          if(button===9){this.icon('tap',x+13,110,24,fg);this.dot(x+13,110,4,fg)}
          else this.icon('arrow',x+13,110,22,fg,rotate[button])
        }
      })
    }else{
      this.rect(169,82,662,54,24,'#0b172bd9')
      this.txt(step===8?'Phrase complete. Try the other hand next.':'Type a word or reset to practise again.',500,110,24,step===8?mint:soft,560,630)
    }
  }
  field(){
    const s=this.s,c=s.c,open=!!s.pointer, g=this.g
    this.rect(43,193,914,88,21,'#03102297','#b0d7ef45')
    g.save()
    g.beginPath();g.rect(62,202,625,72);g.clip()
    const size=this.small?46:38
    g.font='550 '+size+'px '+typeface
    const word=c.draft
    const textWidth=g.measureText(c.text).width, wordWidth=g.measureText(word).width
    const x=Math.min(74,676-textWidth-wordWidth), caret=x+wordWidth+textWidth
    this.txt(c.text,x,238,size,paper,550,100000,'left')
    this.txt(word,x+textWidth,238,size,paper,550,100000,'left')
    if(word)this.rect(x+textWidth,264,wordWidth,2.4,1,mint)
    this.rect(caret+2,215,3.8,43,2,mint)
    if(!c.display)this.txt('Start typing…',90,239,this.small?42:34,'#95a8c0',460,550,'left')
    g.restore()
    this.pill('language',c.language.toUpperCase(),697,205,107,64,false,
      c.language==='sv'?'Swedish. Switch to English':'English. Switch to Swedish','globe')
    this.pill('reset','',814,205,60,64,false,'Reset practice','reset')
    if(open)this.pill('close','',884,205,60,64,false,'Close keyboard','close')
    if(!open){
      // Maintain the reset and language positions without leaving a stray target.
      this.icon('hand',914,237,32,'#88a4be')
    }
  }
  strip(){
    const s=this.s, c=s.c
    if(s.message) {this.txt(s.message,500,329,this.small?32:24,mint,520,890);return}
    if(c.spelling && s.board==='ABC'){
      const opts=c.spellingOptions
      this.txt('Letter '+(c.spellIndex+1),108,329,24,soft,600,126)
      const width=630/opts.length
      opts.forEach((v,i)=>this.pill('spell:'+v,v,182+width*i,296,width-10,63,true,'Use '+v))
      this.pill('spell','Back',817,296,140,63)
    }else if(s.board!=='ABC'){
      const chars=trays[s.board], w=924/chars.length
      chars.forEach((v,i)=>this.pill('char:'+v,v,43+w*i,296,w-10,63,false,'Insert '+v))
    }else if(c.tokens.length){
      const matches=c.matches
      if(!matches.length)this.txt('Choose Spell to enter each letter.',400,329,25,soft,520,650)
      const w=753/Math.max(1,matches.length)
      matches.forEach((word,i)=>this.pill('word:'+word,word,43+w*i,296,w-10,63,i===0&&!!c.exact,'Accept '+word))
      if(c.spellIndex!==-1)this.pill('spell','Spell',796,296,161,63,!matches.length)
    }else{
      const text=s.step===8?'Use Reset to start again.':s.step===4?'Choose Å just to the right of the comma.':
        s.xr?'Curl your fingers to type. Open your palm to point.':
        'Select a key to practise, or enter VR to use your hands.'
      this.txt(text,500,329,this.small?33:24,soft,500,892)
    }
  }
  pad(hand:Side) {
    const s=this.s,isLeft=hand==='left',x=isLeft?266:734, color=colors[hand],mode=s.mode[hand]
    const typing=mode==='typing', pointing=mode==='pointing', title=isLeft?'Left hand':'Right hand'
    const c=s.c
    const step=this.s.sprint?undefined:lesson[s.step]
    const hotHand=step && (step[0]==='pointer' ? !s.pointer : step[0]===hand && !typing)
    if(!s.xr)this.hit('hand:'+hand,title+' · '+modes[mode]+'. Switch to '+(pointing?'typing':'pointing'),x-199,374,398,62,false)
    const high=this.highlight('hand:'+hand)
    if(high || hotHand)this.rect(x-198,374,396,62,20,color+'13',high||color+'80')
    this.icon(pointing?'pointer':'hand',x-156,405,33,color,0,isLeft&&!pointing)
    this.txt(title,x-65,407,this.small?31:26,paper,610,137)
    this.rect(x+19,381,172,49,24,color+'18',pointing?color:color+'40')
    this.dot(x+40,405,6,typing||pointing?color:soft)
    this.txt(pointing&&this.wristModes[hand]?(this.wristModes[hand]==='ray'?'Ray':'Wrist'):modes[mode],x+(s.xr?111:100),407,this.small?26:21,color,660,s.xr?126:92)
    if(!s.xr)this.icon('switch',x+165,405,21,color)
    const padColor=isLeft?'#115052':'#41356a'
    for(const item of bindings.typing){
      const b=item.button, key=hand+b
      const mx=x+(b===5?-146:b===6?146:0), my=593+(b===7?-99:b===8?99:0)
      const label=b===9?(isLeft?'Space':'Delete'):(bindings.alphabets[c.language] as Record<string,string>)[item[hand]]
      const next=typing&&step?.[0]===hand && step?.[1]===b
      const hot=typing&&!!this.highlight(key), pressed=s.flash[hand]===key
      const g=this.g
      g.save()
      g.globalAlpha=s.strength[hand]
      if(typing&&(hot||next)) { g.shadowBlur=hot?23:16;g.shadowColor=color+'79' }
      const fill=g.createLinearGradient(mx,my-44,mx,my+44)
      fill.addColorStop(0, color+(b===9?'3a':'20')); fill.addColorStop(1,color+'08')
      this.rect(mx-68,my-44,136,88,18,pressed?color:hot||next?padColor:fill,color+(next||hot?'ff':b===9?'be':'72'),next||hot?3.5:1.75)
      g.shadowBlur=0
      const ink=pressed?'#081526':color
      if(b!==9)this.icon('arrow',mx,my-18,27,ink,rotate[b])
      else if(isLeft) {this.icon('tap',mx,my-18,28,ink);this.dot(mx,my-18,5,ink)}
      else this.icon('del',mx,my-18,29,ink)
      this.txt(label,mx,my+17,this.small?33:27,pressed?'#081526':paper,660,121)
      g.restore()
      if(!s.xr)this.hit(key,title+' '+names[b]+' '+label,mx-68,my-44,136,88,false)
    }
  }
  controlRow(){
    const s=this.s, g=this.g, on=!!s.pointer
    this.rect(43,760,914,1,0,'#95b1cc4d')
    const {modes,quickCharacters}=bindings.pointing
    const step=this.s.sprint?undefined:lesson[s.step]
    if(this.wristExperiment && s.xr){
      const ids=s.wristTargets('left'), width=914/Math.max(1,ids.length)
      this.txt('LEFT WRIST',124,759,18,colors.left,660,165)
      for(const [i,mode] of modes.entries()){
        const x=327+i*119, key='mode:'+mode
        this.hit(key,'Input mode '+mode,x,738,108,43,on)
        this.rect(x,738,108,43,12,this.highlight(key)?'#759cee60':s.board===mode?'#6a8cc050':'#c0d3fd12','#c0d3fd55')
        this.txt(mode,x+54,760,22,paper,630,92)
      }
      ids.forEach((key,i)=>{
        const x=43+i*width, label=key.slice(5).toUpperCase(), highlight=this.highlight(key)
        this.hit(key,'Insert '+label,x,786,width-5,70,on)
        this.rect(x,786,width-5,70,12,highlight?highlight+'55':'#c0d3fd12',highlight||'#c0d3fd55',highlight?3:1.5)
        this.txt(label,x+(width-5)/2,822,35,paper,650,width-13)
      })
      return
    }
    for(const [i,t] of [...modes,...quickCharacters].entries()){
      const mode=i<modes.length
      const x=mode?43+i*140:495+(i-modes.length)*118
      const w=mode?130:108
      const key=(mode?'mode:':'char:')+t
      const label=t.toUpperCase()
      const highlight=this.highlight(key)
      const next=on && !mode && step?.[0]==='pointer' && step[2]===label
      const active=mode && s.board===t
      g.save();g.globalAlpha=on?1:.63
      this.hit(key,(mode?'Input mode ':'Insert ')+label,x,786,w,70,on)
      this.rect(x,786,w,70,17,highlight&&on?highlight+'35':next?'#6cfed841':active?'#4c718960':'#c0d3fd12',
        highlight|| (next?mint:active?'#acdbffb0':'#c0d3fd55'),next||highlight?3:1.5)
      this.txt(label,x+w/2,t===','?814:822,t===','?50:!mode?34:this.small?33:26,paper,630,w-10)
      g.restore()
    }
    this.rect(474,794,1.5,53,0,'#c0d3fd49')
  }
  hint(){
    const s=this.s, step=s.step, key=lesson[step]
    if(s.message) return ''
    if(s.sprint?.phase==='countdown')return 'Get ready…'
    if(s.sprint?.phase==='result')return 'Run complete. Choose Retry or Next on the left.'
    if(s.sprint?.phase==='running')return this.wristExperiment && s.xr?'Left roll picks symbols · Right roll picks words':'Choose punctuation in the ?!# row.'
    if(s.xr){
      const a=s.mode.left,b=s.mode.right
      if(a==='unsupported'||b==='unsupported') return 'Quest hand buttons unavailable. Check the browser and hand tracking.'
      if(a==='lost'&&b==='lost')return 'Raise both hands into view. Put the controllers down.'
    }
    if(s.xr&&this.wristExperiment)return 'Left roll: symbols or digits. Right roll: words. Pinch to pick; reach forward to aim.'
    if(step===8)return 'Keep typing to try your own words.'
    if(!s.focus)return 'Point at the text field and pinch to reopen.'
    if(s.c.spelling)return s.pointer?'Choose a letter to lock it in place.':'Start pointing to choose an exact letter.'
    if(key?.[0]==='pointer'){
      const label=key[2]===','?'the comma':key[2]
      if(!s.pointer)return s.xr?'Open either palm outward to point at '+label+'.':'Click either hand label to switch to Pointing.'
      if(key[2]==='Å')return s.xr?'Release, aim at Å and pinch again. Keep your palm open.':'Click Å with the same pointing hand.'
      return s.xr?'Aim at the comma and pinch your fingertips.':'Click the comma once.'
    }
    if(key){
      const [hand,b,char]=key
      if(s.mode[hand]!=='typing')return s.xr?'Curl your '+hand+' hand to resume typing.':'Click the '+hand+' hand label to resume typing.'
      if(b===9)return s.xr?'Tap the side of your left index finger to confirm.':'Choose Space on the left pad to confirm.'
      const arrow=b===7?'up':b===8?'down':names[b]
      return s.xr?'Swipe '+arrow+' with your '+hand+' thumb for “'+char+'”.':
        'Use the '+hand+' pad’s '+arrow+' key for “'+char+'”.'
    }
    if(s.xr)return 'Tap the left index side for Space. Tap the right for Delete.'
    return s.pointer?'Select a suggestion or a symbol. Switch back to resume typing.':'Switch either hand to Pointing for suggestions and symbols.'
  }
  sprintBox(){
    const p=this.s.sprint!
    const done=p.phase==='result', running=p.phase==='running' || p.phase==='countdown'
    this.glass(13,161,352,720)
    this.txt('TWIN T9  /  CHALLENGES',189,206,18,mint,700,315)
    this.txt('Sentence Sprint',189,253,34,paper,720,315)
    this.txt(p.label+' · '+(p.native?'System keyboard':p.layout==='integrated'?'TwinT9':p.layout==='wrists'?'Wrists':'v5'),189,296,22,soft,600,315)
    const words=p.target.split(' ')
    let lines:string[]=['']
    const g=this.g
    g.font='650 32px '+typeface
    for(const word of words){
      const last=lines.at(-1)!
      const next=last?last+' '+word:word
      if(last && g.measureText(next).width>302)lines.push(word)
      else lines[lines.length-1]=next
    }
    const progress=p.progress(this.s.c)
    let chars=0
    lines.forEach((line,i)=>{
      const x=38,y=351+i*39
      this.txt(line,x,y,32,paper,650,302,'left')
      const prefix=line.slice(0,Math.max(0,progress-chars))
      if(running && prefix)this.txt(prefix,x,y,32,mint,650,302,'left')
      if(running && progress>=chars && progress<chars+line.length){
        const advance=Math.min(292,g.measureText(prefix).width)
        const width=Math.min(300-advance,Math.max(6,g.measureText(line[prefix.length]??' ').width))
        this.rect(x+advance,y+19,width,3,1,mint)
      }
      chars+=line.length+1
    })
    this.rect(38,527,301,6,3,'#c0d3fd22')
    if(progress)this.rect(38,527,301*progress/p.target.length,6,3,mint)
    const clock=p.phase==='countdown'?String(p.count):p.phase==='ready'?'Ready?':p.time
    this.txt(clock,189,599,60,done?mint:paper,750,303)
    this.txt(done?(p.record?'PERSONAL BEST':'SENTENCE COMPLETE'):p.best!==null?'Best '+(p.best/1000).toFixed(2)+' s':p.phase==='running'?'TIMER RUNNING':'',189,648,19,soft,650,306)
    if(running){
      this.pill('sprint:stop','Stop',38,755,302,70,false,'Stop this run')
    }else if(done){
      this.pill('sprint:retry','Retry',38,721,144,74,true)
      this.pill('sprint:next','Next',195,721,144,74)
    }else{
      this.pill('sprint:sv','Svenska',38,671,144,49,p.language==='sv')
      this.pill('sprint:en','English',195,671,144,49,p.language==='en')
      this.pill('sprint:forgiving','Forgiving',38,727,144,49,p.mode==='forgiving')
      this.pill('sprint:strict','Strict',195,727,144,49,p.mode==='strict')
      this.pill('sprint:prev','‹',38,790,56,59,false,'Previous sentence')
      this.pill('sprint:start','Start',105,790,165,59,true)
      this.pill('sprint:next','›',281,790,58,59,false,'Next sentence')
    }
  }
  draw(){
    const g=this.g
    g.clearRect(0,0,this.canvasWidth,H)
    this.hits=[]
    if(this.xrParts().length){this.drawIntegrated();return}
    if(this.s.sprint)this.sprintBox()
    this.offset=this.legacyWidth-W
    g.save();g.translate(this.offset,0)
    try{this.drawKeyboard()}finally{g.restore();this.offset=0}
  }
  xrParts():XRPart[]{
    const s=this.s
    if(!this.spatial||!s.focus||s.guide||s.sprint?.native)return []
    return [
      {kind:'left',x:0,y:0,width:480,height:930,active:this.wristModes.left==='wrist'},
      {kind:'right',x:500,y:0,width:480,height:930,active:this.wristModes.right==='wrist'},
      {kind:'left-selector',x:1000,y:0,width:210,height:720,active:this.wristModes.left==='wrist'},
      {kind:'right-selector',x:1220,y:0,width:310,height:304,active:this.wristModes.right==='wrist'},
      ...(s.sprint?[{kind:'sprint' as const,x:1540,y:145,width:380,height:751}]:[])
    ]
  }
  private drawIntegrated(){
    const s=this.s, g=this.g
    const scope=(x:number,draw:()=>void)=>{
      g.save();g.translate(x,0);this.offset=x
      try{draw()}finally{g.restore();this.offset=0}
    }
    const paintPad=(side:Side,x:number)=>scope(x,()=>{
      const left=side==='left', color=colors[side]
      // An opaque front makes the recessed selector genuinely disappear behind it.
      this.rect(5,119,470,701,34,'#0b172b',color+'95',2.2)
      const glow=g.createLinearGradient(10,125,470,813)
      glow.addColorStop(0,left?'#18484d':'#3e2d61')
      glow.addColorStop(.52,'#102038');glow.addColorStop(1,'#0b172b')
      this.rect(8,122,464,695,33,glow)
      this.rect(31,157,25,4,2,color)
      this.txt(left?'T W I N T 9':'C O N T R O L S',69,161,19,color,700,342,'left')
      if(left){
        this.rect(24,194,432,126,21,'#060e1e','#91eed735',1.5)
        const display=s.c.display||'Start typing…'
        const chunks=display.length>45?display.slice(-45):display
        const short=chunks.length>22
        this.txt(chunks.slice(0,short?Math.ceil(chunks.length/2):chunks.length),43,short?231:251,31,s.c.display?paper:soft,660,395,'left')
        if(short)this.txt(chunks.slice(Math.ceil(chunks.length/2)),43,275,31,paper,660,395,'left')
      }else{
        this.pill('language',s.c.language.toUpperCase(),24,194,110,57,false,'Switch language','globe')
        this.pill('reset','',145,194,61,57,false,'Reset typing','reset')
        this.pill('guide','',216,194,61,57,false,'How to type','help')
        this.pill('exit','Exit VR',290,194,165,57,false)
        this.txt('Roll in to see predictions',240,283,24,soft,600,395)
      }
      g.save();g.translate(left?-26:-494,-28)
      this.pad(side);g.restore()
      const mode=s.board
      if(left){
        this.pill('mode:ABC','ABC',24,727,100,54,mode==='ABC')
        this.pill('mode:123','123',135,727,100,54,mode==='123')
        this.pill('mode:?!#','?!#',246,727,100,54,mode==='?!#')
        if(s.pointer)this.pill('close','',357,727,91,54,false,'Close keyboard','close')
      }else if(mode==='ABC'&&s.c.tokens.length&&s.c.spellIndex!==-1){
        if(s.c.spelling){
          const options=s.c.spellingOptions
          this.pill('spell','Back',22,727,88,54)
          options.forEach((v,i)=>this.pill('spell:'+v,v,117+i*83,727,78,54))
        }else this.pill('spell','Spell',24,727,180,54)
      }else if(mode==='?!#'){
        const keys=trays[mode]
        keys.forEach((v,i)=>this.pill('char:'+v,v,24+(i%6)*72,709+Math.floor(i/6)*47,64,43))
      }
      this.txt(left?'Roll left inward · symbols / digits':'Roll right inward · predicted words',240,851,21,soft,600,444)
      if(left && s.message)this.txt(s.message,240,888,23,mint,650,451)
    })
    paintPad('left',0);paintPad('right',500)
    for(const side of sides){
      const left=side==='left', color=colors[side], width=left?210:310, height=left?720:304
      scope(left?1000:1220,()=>{
        const active=this.wristModes[side]==='wrist'
        const ids=s.wristTargets(side)
        this.rect(4,4,width-8,height-8,20,active?'#101b33':'#10182b',color+(active?'bb':'60'),active?3:2)
        this.txt(left?(s.board==='123'?'NUMBERS':'SYMBOLS'):'PREDICTIONS',left?width-18:18,32,18,color,730,width-26,left?'right':'left')
        if(!ids.length)this.txt('Type a letter',18,103,25,soft,550,width-31,'left')
        ids.forEach((id,i)=>{
          const label=id.slice(id.indexOf(':')+1)
          const row=left?48:71, y=54+i*row
          const lit=s.hover[side]===id||s.flash[side]===id
          this.rect(11,y,width-22,row-6,9,lit?color+'44':'#e2edff0b',lit?color:'#d6e5ff16',lit?2.8:1)
          this.txt(label,left?width-32:22,y+(row-6)/2,left?31:30,paper,lit?760:620,width-52,left?'right':'left')
          if(active&&lit)this.dot(left?31:width-26,y+(row-6)/2,4,color)
        })
      })
    }
    if(s.sprint)scope(1540,()=>this.sprintBox())
  }
  private drawKeyboard(){
    const s=this.s
    if(s.guide){
      this.glass(30,90,940,730)
      this.txt('How to type',500,164,50,paper,700)
      const help=[
        ['Type with your thumbs','Curl your fingers loosely. Slide your thumb along','the side of the index finger, then lift. One swipe for A–Z.'],
        ['Tap the side of your index finger','Left tap accepts a word and adds a space.','Right tap deletes one step.'],
        ['Open either palm to point','Aim and pinch your fingertips. Pick the comma, then Å.','Å, Ä and Ö each have their own button. Curl to type again.']
      ]
      help.forEach(([a,b,c],i)=>{
        this.txt(a,500,251+i*144,32,i===1?lilac:mint,650)
        this.txt(b,500,296+i*144,26,paper,500,868)
        this.txt(c,500,333+i*144,26,paper,500,868)
      })
      this.pill('guide','Back to typing',320,691,360,78,true)
      return
    }
    if(!s.focus) {
      this.glass(43,295,914,329)
      this.txt('TwinT9',500,362,43,paper,700)
      this.pill('open',s.c.display||'Select to type',101,416,798,100,true,'Reopen keyboard')
      this.txt(s.xr?this.hint():'Select the field to continue typing.',500,570,25,soft)
      if(s.xr)this.pill('exit','Exit VR',405,678,190,67)
      return
    }
    if(s.sprint?.native){
      this.glass(40,161,920,650)
      this.txt('SYSTEM KEYBOARD',500,225,42,paper,730,860)
      this.txt(s.xr?'Immersive · Quest Browser':'Browser comparison',500,292,27,soft,600,860)
      const words=s.c.display.split(' ');const lines:string[]=['']
      this.g.font='650 44px '+typeface
      for(const word of words){
        const next=lines.at(-1)!+(lines.at(-1)?' ':'')+word
        if(lines.at(-1) && this.g.measureText(next).width>800)lines.push(word)
        else lines[lines.length-1]=next
      }
      lines.slice(-4).forEach((line,i)=>this.txt(line,500,390+i*62,44,paper,650,800))
      this.txt(s.message || (s.sprint.phase==='ready'?'Choose Start. Use point or direct touch, not dictation.':'Use the keyboard to enter the target sentence.'),500,690,25,soft,600,850)
      if(s.xr)this.pill('exit','Exit VR',851,16,137,65)
      return
    }
    this.heading()
    this.glass(10,161,980,720)
    this.field()
    this.strip()
    this.pad('left');this.pad('right')
    this.rect(499.5,394,1,335,0,'#aac1e444')
    this.controlRow()
    this.txt(this.hint(),500,912,this.small?33:23,paper,560,948)
    if(s.xr){
      this.pill('guide','',12,16,68,65,false,'How to type','help')
      this.pill('debug','',93,16,68,65,s.diagnostics,'Diagnostics','info')
      this.pill('exit','Exit VR',851,16,137,65)
      if(s.diagnostics || s.mode.left==='unsupported'||s.mode.right==='unsupported'){
        this.hits=this.hits.filter(t=>t.y<286 || t.y>=366)
        this.rect(29,286,942,80,14,'#071323')
        sides.forEach((h,i)=>this.txt(h+'   '+s.info[h]+'   '+s.last[h],500,307+36*i,23,colors[h],550,916))
      }
    }
  }
}
