import { bindings, marks, sides } from './composer.ts'
import type {Side} from './composer.ts'
import { colors, Session, trays } from './session.ts'
import { explain } from './check.ts'
import type { Prompt, Thumb } from './check.ts'

export const W=1000, H=930
export type Hit={id:string,label:string,x:number,y:number,w:number,h:number,ray:boolean}
export const paper='#f6fbff', soft='#b8c8dd', amber='#ffcb70', mint=colors.left, lilac=colors.right
const ic:Record<string,string>={
  reset:'M4 10A8.5 8.5 0 1 1 6 18 M4 4v6h6',
  close:'M5 5l14 14M19 5L5 19',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5.8 5-5.8 15 0 20 5.8-5 5.8-15 0-20',
  up:'M12 21V3M4.5 10.5L12 3l7.5 7.5',
  arrow:'M12 21V3M4.5 10.5L12 3l7.5 7.5',
  del:'M8 4h12q2 0 2 2v12q0 2-2 2H8L1 12z M11 9l6 6M17 9l-6 6',
  pinch:'M5 21C4 13 6 8 12 6.5M19 21C20 13 18 8 12 6.5M12 3.2v.1',
  pointer:'M3 2l18 9-8 2-3 8z M14.5 14.5L21 21',
  check:'M3 13l6 6L21 5',
  space:'M3 9v8h18V9',
  switch:'M4 8h16l-4-4M20 16H4l4 4',
  hand:'M7 12V5a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-6a1.6 1.6 0 1 1 3.2 0v7-4a1.6 1.6 0 1 1 3.2 0v7c0 5-3 8-7 8-3 0-5-1-6.5-3L2 12.5c-1.1-1.9 1.1-3.5 2.6-2.1L7 13z',
  star:'M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z',
  spell:'M2.5 19L8 5l5.5 14M4.6 14h6.8M21.5 11.2v7.8M21.5 15a3.6 3.8 0 1 1-7.2 0 3.6 3.8 0 1 1 7.2 0',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2',
  tap:'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3C12 12 12 13 12 14M12 17v.2',
  turn:'M4.2 15.5A8.6 8.6 0 1 1 19.8 15.5M22.6 11.2l-2.8 4.6-4.5-3',
  eye:'M2 12q10-16 20 0-10 16-20 0M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0'
}
export function drawIcon(g:CanvasRenderingContext2D,name:string,x:number,y:number,size:number,color:string,mirror=false,angle=0,line=1.95){
  g.save();g.translate(x,y);g.rotate(angle*Math.PI/180);g.scale((mirror?-1:1)*size/24,size/24);g.translate(-12,-12)
  g.lineWidth=line;g.lineCap='round';g.lineJoin='round';g.strokeStyle=color
  g.stroke(new Path2D(ic[name]));g.restore()
}
const rotate:Record<number,number>={5:-90,6:90,7:0,8:180}
const names:Record<number,string>={0:'pinch',5:'left',6:'right',7:'forward',8:'backward',9:'tap'}
const modes={typing:'Typing',choosing:'Choosing',pointing:'Pointing',lost:'No hand',changing:'Ready?',unsupported:'Check XR'}
const tasks:Record<Thumb,string>={tap:'Tap',left:'Swipe left',right:'Swipe right',forward:'Swipe forward',backward:'Swipe back'}
const pointsTo:Record<Thumb,number|null>={tap:null,left:-90,right:90,forward:0,backward:180}
/** What the check asks for: a title, how to do it, and an arrow for swipes. */
export function task(prompt:Prompt,options:readonly string[]):{title:string,how:string,arrow:number|null}{
  if(prompt.thumb)return {title:tasks[prompt.thumb],how:prompt.thumb==='tap'?'Thumb on the side of the index finger':'Along the side of the index finger, then lift',arrow:pointsTo[prompt.thumb]}
  return {title:'Choose  '+options[prompt.slot],how:'Pinch and hold, turn, let go',arrow:null}
}
export const tapIcon=({c,check}:Session):''|'check'|'space'|'spell'=>check||!c.tokens.length?'space':c.spelling?'':c.shown?'check':'spell'
export const typeface='"DM Sans",Arial,sans-serif'

export class Hud {
  panel:HTMLCanvasElement
  g:CanvasRenderingContext2D
  hits:Hit[]=[]
  s:Session
  small=false
  mouseOver=''
  width:number
  height:number
  constructor(canvas:HTMLCanvasElement, state:Session, width=W, height=H){
    this.width=width;this.height=height
    this.panel=canvas
    this.g=canvas.getContext('2d',{alpha:true})!
    this.s=state
    this.resize(1.7)
  }
  resize(ratio:number){
    this.panel.width=Math.round(this.width*ratio)
    this.panel.height=Math.round(this.height*ratio)
    this.g.setTransform(this.panel.width/this.width,0,0,this.panel.height/this.height,0,0)
    this.s.dirty()
  }
  target(x:number,y:number):string {
    return this.hits.find(t=>t.ray && x>=t.x && x<=t.x+t.w && y>=t.y && y<=t.y+t.h)?.id??''
  }
  hit(id:string,label:string,x:number,y:number,w:number,h:number,ray=true){
    this.hits.push({id,label,x,y,w,h,ray})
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
  icon(name:string,x:number,y:number,size:number,color=paper,angle=0,mirror=false){drawIcon(this.g,name,x,y,size,color,mirror,angle)}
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
  /** Break text at spaces. Each line is a range of character positions. */
  wrap(text:string,width:number){
    const lines:{from:number,to:number}[]=[{from:0,to:0}]
    for(const {0:word,index} of text.matchAll(/\S+\s*|\s+/g)){
      const line=lines.at(-1)!
      if(index>line.from && this.g.measureText(text.slice(line.from,index)+word.trimEnd()).width>width)
        lines.push({from:index,to:index+word.length})
      else line.to=index+word.length
    }
    return lines
  }
  // One place to read and write. The text starts at a fixed left edge and never
  // recentres, so accepted words hold still while the current word changes.
  private field(){
    const s=this.s
    this.rect(60,196,880,176,21,'#031022b8','#b0d7ef45')
    const wordX=this.writing(88,226,752,this.small?44:40,54,3)
    if(s.pointer && !s.drill){
      this.pill('close','',874,206,56,56,false,'Close keyboard','close')
      // The easter egg. It hides in plain sight.
      if(s.xr&&s.layout==='hands')this.pill('skin','',874,270,56,56,s.skin==='hero','Superhero look','star')
    }
    this.groups(wordX,397,60,880,23)
  }
  /** The text with its unfinished word. Returns where that word starts. */
  writing(left:number,top:number,width:number,size:number,gap:number,rows:number){
    const g=this.g, k=size/40
    g.font='600 '+size+'px '+typeface
    const {text,start,by}=this.s.view, lines=this.wrap(text,width)
    const shown=lines.slice(-rows), ink=by?colors[by]:''
    let wordX=left
    shown.forEach(({from,to},i)=>{
      const y=top+i*gap, done=text.slice(from,Math.max(from,Math.min(to,start))), draft=text.slice(Math.max(from,start),to)
      g.font='600 '+size+'px '+typeface
      const x=left+g.measureText(done).width, w=g.measureText(draft).width
      if(done)this.txt(done,left,y,size,paper,600,width+60,'left')
      if(draft){
        // A guess stays softer than accepted text. A choice takes the color of its hand.
        this.txt(draft,x,y,size,ink||soft,600,width+60,'left')
        this.rect(x,y+25*k,w,ink?4:2.4,1,ink||mint)
        if(from<=start)wordX=x
      }
      if(i===shown.length-1)this.rect(x+w+3,y-22*k,3.6*k,44*k,2,mint)
    })
    if(!text)this.txt('Start typing…',left+14,top+1,34*k,'#95a8c0',550,460,'left')
    return wordX
  }
  /** Every group entered for this word. Later swipes add to the row and never rewrite it. */
  groups(x:number,y:number,left:number,width:number,size:number){
    const c=this.s.c, n=c.tokens.length
    if(!n)return
    const step=Math.min(84*size/23,width/n), from=Math.max(left,Math.min(x-8,left+width-step*n))
    c.tokens.forEach((token,i)=>{
      const side=sides.find(h=>bindings.typing.some(t=>t[h]===token))
      const here=c.spelling&&i===c.spellIndex, x=from+step*(i+.5)
      if(here&&side)this.rect(x-step/2+2,y-size*.85,step-4,size*1.7,size*.5,colors[side]+'2e',colors[side],1.6)
      this.txt(c.groups[i],x,y,size,side?colors[side]:paper,700,step-6)
    })
  }
  private choices(){
    const s=this.s,c=s.c,y=420,h=52
    if(s.message){this.txt(s.message,500,y+h/2,this.small?30:25,mint,560,890);return}
    if(s.board!=='ABC'){
      const chars=trays[s.board],w=880/chars.length
      chars.forEach((v,i)=>this.pill('char:'+v,v,60+w*i,y,w-8,h,false,'Insert '+v))
      return
    }
    if(c.spelling){
      const opts=c.spellingOptions,w=620/opts.length
      this.txt('Letter '+(c.spellIndex+1),66,y+h/2,24,soft,600,120,'left')
      opts.forEach((v,i)=>this.pill('spell:'+v,v,190+w*i,y,w-8,h,true,'Use '+v))
      this.pill('spell','Back',814,y,126,h)
      return
    }
    if(!c.tokens.length){
      this.txt(this.hint(),500,y+h/2,this.small?30:24,soft,500,880)
      return
    }
    const matches=c.matches, w=730/3, on=this.current()
    if(!matches.length)this.txt('A new word. Select Spell to pick its letters.',66,y+h/2,24,soft,520,730,'left')
    matches.forEach((word,i)=>this.pill('word:'+word,word,60+w*i,y,w-8,h,i===on,'Accept '+word))
    if(c.spellIndex!==-1)this.pill('spell','Spell',800,y,140,h,!matches.length)
  }
  private pad(hand:Side) {
    const s=this.s,isLeft=hand==='left',x=isLeft?266:734, color=colors[hand],mode=s.mode[hand]
    const typing=mode==='typing', pointing=mode==='pointing', title=isLeft?'Left hand':'Right hand'
    const top=542, mid=724, g=this.g
    if(!s.xr)this.hit('hand:'+hand,title+' · '+modes[mode]+'. Switch to '+(pointing?'typing':'pointing'),x-206,top,412,44,false)
    const high=this.highlight('hand:'+hand)
    if(high)this.rect(x-206,top,412,44,16,color+'13',high)
    this.icon(pointing?'pointer':'hand',x-178,top+22,29,color,0,isLeft&&!pointing)
    this.txt(title,x-154,top+23,this.small?28:25,paper,610,150,'left')
    this.rect(x+34,top+2,168,40,20,color+'18',pointing?color:color+'40')
    this.dot(x+54,top+22,6,typing||pointing?color:soft)
    this.txt(modes[mode],x+(s.xr?124:112),top+23,this.small?25:21,color,660,s.xr?126:92)
    if(!s.xr)this.icon('switch',x+182,top+22,20,color)
    const key=(b:number,mx:number,my:number,label:string)=>{
      const id=hand+b, hot=typing&&!!this.highlight(id), pressed=s.flash[hand]===id, action=b===9||b===0
      g.save()
      g.globalAlpha=s.strength[hand]
      if(hot){g.shadowBlur=23;g.shadowColor=color+'79'}
      const fill=g.createLinearGradient(mx,my-42,mx,my+42)
      fill.addColorStop(0,color+(action?'3a':'20'));fill.addColorStop(1,color+'08')
      this.rect(mx-68,my-42,136,84,18,pressed?color:hot?(isLeft?'#115052':'#41356a'):fill,color+(hot?'ff':action?'be':'72'),hot?3.5:1.75)
      g.shadowBlur=0
      const ink=pressed?'#081526':color
      if(b===0)this.icon('pinch',mx,my-17,28,ink)
      else if(b!==9)this.icon('arrow',mx,my-17,26,ink,rotate[b])
      else if(isLeft)this.icon(this.tapIcon()||'tap',mx,my-17,28,ink)
      else this.icon('del',mx,my-17,28,ink)
      this.txt(label,mx,my+18,b===0?22:this.small?32:27,pressed?'#081526':paper,660,124)
      g.restore()
      if(!s.xr)this.hit(id,title+' '+names[b]+' '+label,mx-68,my-42,136,84,false)
    }
    const alphabet=bindings.alphabets[s.c.language] as Record<string,string>, {picker}=s.c, picks=picker?.side===hand?picker.letters:undefined
    for(const item of bindings.typing){
      const b=item.button
      key(b,x+(b===5?-146:b===6?146:0),mid+(b===7?-92:b===8?92:0),picks&&(isLeft||b!==9)?picks[b]??'':b===9?(isLeft?{check:'Accept',spell:'Spell',space:'Space','':''}[this.tapIcon()]:'Delete'):alphabet[item[hand]])
    }
    key(0,x+(isLeft?-146:146),mid+92,isLeft?marks.join('  '):s.xr?'Words':'Next word')
  }
  /** What a left tap does now. Empty while spelling, when a tap has no use of its own. */
  tapIcon(){return tapIcon(this.s)}
  /** The word choice that is on show, or -1. */
  current(){const {c,dial}=this.s;return dial.right?.sure?dial.right.slot:c.pick??(c.exact?0:-1)}
  // Keep ray targets high. Aiming far down turns the palm away and ends pointing.
  private controls(){
    const s=this.s, y=482, h=48, on=!!s.pointer||!s.xr
    this.g.save();this.g.globalAlpha=on?1:.6
    let x=60
    const add=(id:string,label:string,w:number,active=false,accessible=label,icon?:string)=>{
      this.pill(id,label,x,y,w,h,active,accessible,icon);x+=w+9
    }
    for(const mode of bindings.pointing.modes)add('mode:'+mode,mode,78,s.board===mode,'Input mode '+mode)
    if(!s.drill)add('language',s.c.language.toUpperCase(),104,false,s.c.language==='sv'?'Swedish. Switch to English':'English. Switch to Swedish','globe')
    if(s.sprint && !s.drill)add('practice','Practice',118,s.practice,s.practice?'Hide practice sentences':'Show practice sentences')
    if(!s.drill)add('reset','',56,false,'Reset text','reset')
    if(s.xr){
      add('recenter','Recenter',122)
      add('guide','',52,false,'How to type','help')
      add('exit','Exit VR',113)
    }
    this.g.restore()
  }
  hint(){
    const s=this.s
    if(s.xr){
      const a=s.mode.left,b=s.mode.right
      if(a==='unsupported'||b==='unsupported') return 'Quest hand buttons unavailable. Check the browser and hand tracking.'
      if(a==='lost'&&b==='lost')return 'Raise both hands into view. Put the controllers down.'
    }
    if(s.sprint?.phase==='countdown')return 'Get ready…  '+s.sprint.count
    if(s.drill && s.sprint?.phase==='ready')return 'Curl your fingers on both hands. It starts by itself.'
    if(s.drill && s.sprint?.phase==='result')return s.drill.left.length>1?'Well done. The next sentence comes by itself.':'Well done. That was the last one.'
    if(s.c.cycling)return 'Click again for the next mark. Right tap takes it back.'
    if(s.c.undo?.revision===s.c.revision)return 'Right tap reopens the last word.'
    return s.xr?'Curl your fingers to type. Open a palm outward to point.':'Swipe with the arrow keys, or select a hand label to point.'
  }
  /** Practice prompt, directly above the text it asks for. */
  private prompt(){
    const p=this.s.sprint!, g=this.g, text=p.target
    const running=p.phase==='running'||p.phase==='countdown', done=p.phase==='result'
    const drill=this.s.drill
    const clock=p.phase==='countdown'?String(p.count):p.phase==='ready'?'':p.time
    if(drill){
      this.txt(drill.label+(done?'  ·  '+p.wpm.toFixed(0)+' words per minute':''),64,40,25,done?mint:soft,650,650,'left')
      if(!done)this.pill('drill:skip','Skip sentence',756,16,184,48)
    }else this.txt(p.label+(clock?'  ·  '+clock:'')+(done?'  ·  '+p.wpm.toFixed(1)+' wpm'+(p.record?'  ·  Best':''):''),64,40,25,done?mint:soft,650,running?700:480,'left')
    if(drill){/* The drill moves on by itself. */}
    else if(running)this.pill('sprint:stop','Stop',820,16,120,48,false,'Stop this run')
    else if(done){
      this.pill('sprint:retry','Retry',670,16,130,48,true)
      this.pill('sprint:next','Next',810,16,130,48)
    }else{
      this.pill('sprint:prev','‹',424,16,50,48,false,'Previous sentence')
      this.pill('sprint:next','›',482,16,50,48,false,'Next sentence')
      this.pill('sprint:forgiving','Forgiving',548,16,130,48,p.mode==='forgiving')
      this.pill('sprint:strict','Strict',686,16,104,48,p.mode==='strict')
      this.pill('sprint:start','Start',806,16,134,48,true)
    }
    g.font='600 30px '+typeface
    const progress=running||done?p.progress(this.s.c):0
    this.wrap(text,870).forEach(({from,to},i)=>{
      const y=92+i*37, line=text.slice(from,to)
      this.txt(line,64,y,30,paper,600,890,'left')
      if(progress>from)this.txt(text.slice(from,Math.min(to,progress)),64,y,30,mint,600,890,'left')
    })
  }
  private help(){
    this.glass(30,40,940,680)
    this.txt('How to type',500,100,48,paper,700)
    const lines:[string,string,string][]=[
      ['Swipe for a letter group','Rest your hands and curl your fingers loosely. Slide a thumb along','the side of the index finger. Left hand A–L, right hand M–Z.'],
      ['Tap the side of the index finger','Left tap accepts the word you see and adds a space.','Right tap deletes. Right after Accept, it reopens the word.'],
      ['Pinch and hold, turn your wrist, let go','Left hand: . , ? !  Right hand: words that fit, and Spell','for new words. A pinch without a turn does nothing.'],
      ['Open a palm outward to point','Aim and pinch for digits, symbols and settings.','Curl your fingers to type again.']
    ]
    lines.forEach(([a,b,c],i)=>{
      this.txt(a,500,166+i*114,31,i%2?lilac:mint,650)
      this.txt(b,500,205+i*114,25,paper,500,868)
      this.txt(c,500,238+i*114,25,paper,500,868)
    })
    this.pill('guide','Back to typing',320,634,360,62,true)
  }
  /** The check's own screens: before it starts, while a palm is open, and the result. */
  private checking(){
    const s=this.s, c=s.check!
    if(c.phase==='result'){this.verdict();return}
    this.glass(40,40,920,760)
    this.pill('check:skip','Skip check',650,92,142,50)
    this.pill('exit','Exit VR',804,92,116,50)
    if(c.phase!=='ready'){
      const {title,how}=task(c.prompt,c.options(c.prompt.side))
      this.txt(c.prompt.side==='left'?'LEFT HAND':'RIGHT HAND',500,300,34,colors[c.prompt.side],750)
      this.txt(title,500,375,72,paper,720,860)
      this.txt(how,500,450,32,soft,560,860)
      this.txt('Curl your fingers to go on.',500,560,30,amber,620,860)
      return
    }
    this.txt(c.index?'Welcome back':'Switching check',500,225,68,paper,700)
    this.txt(c.index?'The check goes on where you left off.':'About 2 minutes. One thing at a time, shown between your hands.',500,296,32,soft,550,860)
    this.txt('Hold your hands as if around a phone.',500,395,38,paper,620,860)
    this.txt('Thumbs on top, fingers loosely curled.',500,445,38,paper,620,860)
    for(const side of sides){
      const x=side==='left'?290:710, ok=s.mode[side]==='typing', color=colors[side]
      this.rect(x-190,520,380,92,26,color+(ok?'30':'0c'),color+(ok?'':'55'),ok?3:1.75)
      this.icon(ok?'check':'hand',x-142,566,34,ok?color:soft,0,!ok&&side==='left')
      this.txt(side==='left'?'Left hand':'Right hand',x-108,548,28,paper,650,250,'left')
      this.txt(ok?'Ready':s.mode[side]==='lost'?'Not seen. Raise it a little.':s.mode[side]==='unsupported'?'Not supported':'Curl your fingers',x-108,583,23,ok?color:soft,560,284,'left')
    }
    this.txt('It starts by itself when both hands are ready.',500,690,30,soft,550,860)
  }
  private verdict(){
    const r=this.s.check!.result!, [why,next]=explain(r), pass=r.verdict==='pass'
    this.glass(40,40,920,760)
    this.txt(pass?'Pass':r.verdict==='repeat'?'Repeat':'Not yet',500,130,82,pass?mint:amber,740)
    this.txt(why,500,212,34,paper,640,860)
    this.txt(next,500,260,28,soft,560,860)
    const columns={left:510,right:785}
    for(const side of sides)this.txt(side==='left'?'Left hand':'Right hand',columns[side],340,28,colors[side],680)
    ;([['Swipes and taps','thumb'],['Pinch and turn','choice']] as const).forEach(([name,kind],i)=>{
      const y=400+i*64
      if(i)this.rect(90,y-32,820,1,0,soft+'24')
      this.txt(name,96,y,30,paper,600,300,'left')
      for(const side of sides){const [clean,asked]=r.hands[side][kind];this.txt(clean+' / '+asked,columns[side],y,32,clean<asked?amber:paper,680)}
    })
    const kept=r.strays.before.length+r.strays.after.length
    this.txt(kept?kept+(kept===1?' accidental swipe or tap was':' accidental swipes and taps were')+' kept out of the text.':'',500,560,26,soft,560,860)
    if(pass){
      this.pill('check:type','Start typing',225,640,250,62,true)
      this.pill('check:again','Repeat check',488,640,170,62)
    }else{
      this.pill('check:again','Repeat check',225,640,250,62,r.verdict==='repeat')
      this.pill('check:type','Try typing',490,640,160,62)
    }
    this.pill('exit','Exit VR',665,640,110,62,!pass&&r.verdict!=='repeat')
    this.txt(pass?'Tap with either thumb to start typing, or open a palm outward to point.':'Your result is saved. Open a palm outward to point.',500,745,25,soft,560,860)
  }
  private finished(){
    const drill=this.s.drill!
    this.glass(40,180,920,400)
    this.icon('check',500,275,84,mint)
    this.txt('Done',500,375,68,paper,700)
    this.txt('All '+drill.total+' sentences typed.',500,445,32,paper,600,860)
    this.txt(this.s.xr?'Taking you back to the page…':'One moment…',500,495,30,soft,560,860)
  }
  draw(){
    const s=this.s
    this.g.clearRect(0,0,W,H)
    this.hits=[]
    if(s.xr&&s.check){this.checking();return}
    if(s.drill?.done){this.finished();return}
    if(s.guide){this.help();return}
    if(!s.focus){
      this.glass(43,295,914,329)
      this.txt('TwinT9',500,362,43,paper,700)
      this.pill('open',s.c.display||'Select to type',101,416,798,100,true,'Reopen keyboard')
      this.txt(s.xr?'Point at the text field and pinch to reopen.':'Select the field to continue typing.',500,570,25,soft)
      if(s.xr)this.pill('exit','Exit VR',405,678,190,67)
      return
    }
    const top=s.practice&&s.sprint?0:180
    if(s.sprint?.native){
      this.glass(24,top,952,476)
      this.prompt();this.field()
      this.txt('System keyboard',500,404,25,mint,650,860)
      this.txt(s.message || (s.drill?(s.sprint.phase==='ready'?'Select the green button at the top of the page.':this.hint()):s.sprint.phase==='ready'?'Choose Start. Point or tap the keys. Do not dictate.':'Enter the sentence above.'),500,445,25,soft,560,860)
      if(s.xr)this.pill('exit','Exit VR',405,490,190,56)
      return
    }
    const apart=s.xr&&s.layout==='hands'
    this.glass(24,top,952,(apart?556:884)-top)
    if(!top)this.prompt()
    this.field()
    this.choices()
    if(apart){this.controls();return}
    this.rect(499.5,556,1,296,0,'#aac1e444')
    this.pad('left');this.pad('right')
    this.controls()
  }
}
