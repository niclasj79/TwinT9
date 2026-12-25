import { bindings, marks, sides } from './composer.ts'
import type {Side} from './composer.ts'
import { colors, Session, trays } from './session.ts'
import { explain, faults, gestures, right, steps } from './check.ts'
import type { Gesture, Outcome } from './check.ts'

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
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2',
  tap:'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3C12 12 12 13 12 14M12 17v.2',
  eye:'M2 12q10-16 20 0-10 16-20 0M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0'
}
const rotate:Record<number,number>={5:-90,6:90,7:0,8:180}
const names:Record<number,string>={0:'pinch',5:'left',6:'right',7:'forward',8:'backward',9:'tap'}
const modes={typing:'Typing',pointing:'Pointing',lost:'No hand',changing:'Ready?',unsupported:'Check XR'}
const tasks:Record<Gesture,[string,string,string]>={
  tap:['Tap','Tap the side of your index finger with your thumb, then lift.','a tap'],
  pinch:['Pinch','Touch your thumb to the tip of your index finger, then open.','a pinch'],
  left:['Swipe left','Slide your thumb left along the index finger, then lift.','a swipe left'],
  right:['Swipe right','Slide your thumb right along the index finger, then lift.','a swipe right'],
  forward:['Swipe forward','Slide your thumb away from you, then lift.','a swipe forward'],
  backward:['Swipe back','Slide your thumb toward you, then lift.','a swipe back']
}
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
    if(s.pointer && !s.drill)this.pill('close','',874,206,56,56,false,'Close keyboard','close')
    this.groups(wordX,397,60,880,23)
  }
  /** The text with its unfinished word. Returns where that word starts. */
  writing(left:number,top:number,width:number,size:number,gap:number,rows:number){
    const c=this.s.c,g=this.g, k=size/40
    g.font='600 '+size+'px '+typeface
    const text=c.display, start=c.text.length, lines=this.wrap(text,width)
    const shown=lines.slice(-rows), picked=c.pick!==null
    let wordX=left
    shown.forEach(({from,to},i)=>{
      const y=top+i*gap, done=text.slice(from,Math.max(from,Math.min(to,start))), draft=text.slice(Math.max(from,start),to)
      g.font='600 '+size+'px '+typeface
      const x=left+g.measureText(done).width, w=g.measureText(draft).width
      if(done)this.txt(done,left,y,size,paper,600,width+60,'left')
      if(draft){
        // A guess stays softer than accepted text. A pinched choice takes the hand's color.
        this.txt(draft,x,y,size,picked?lilac:soft,600,width+60,'left')
        this.rect(x,y+25*k,w,picked?4:2.4,1,picked?lilac:mint)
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
      this.txt(c.groups[i],from+step*(i+.5),y,size,side?colors[side]:paper,700,step-6)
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
    const matches=c.matches, w=730/3, on=c.pick??(c.exact?0:-1)
    if(!matches.length)this.txt('Unknown word. Point at Spell to pick letters.',66,y+h/2,24,soft,520,730,'left')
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
      else if(isLeft){this.icon('tap',mx,my-17,27,ink);this.dot(mx,my-17,5,ink)}
      else this.icon('del',mx,my-17,28,ink)
      this.txt(label,mx,my+18,b===0?22:this.small?32:27,pressed?'#081526':paper,660,124)
      g.restore()
      if(!s.xr)this.hit(id,title+' '+names[b]+' '+label,mx-68,my-42,136,84,false)
    }
    const alphabet=bindings.alphabets[s.c.language] as Record<string,string>
    for(const item of bindings.typing){
      const b=item.button
      key(b,x+(b===5?-146:b===6?146:0),mid+(b===7?-92:b===8?92:0),b===9?(isLeft?'Accept':'Delete'):alphabet[item[hand]])
    }
    key(0,x+(isLeft?-146:146),mid+92,isLeft?marks.join('  '):'Next word')
  }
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
    if(s.drill && s.sprint?.phase==='ready')return s.drill.note??'Rest both hands and curl your fingers. It starts by itself.'
    if(s.drill && s.sprint?.phase==='result')return s.drill.left.length>1?'Well done. The next sentence comes by itself.':'Well done. That was the last one.'
    if(s.c.cycling)return 'Left pinch again for the next mark. Right tap takes it back.'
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
      ['Pinch thumb and index fingertips','Right pinch shows the next word choice.','Left pinch enters a period. Pinch again for , ? and !'],
      ['Open a palm outward to point','Aim and pinch for digits, Spell and settings.','Curl your fingers to type again.']
    ]
    lines.forEach(([a,b,c],i)=>{
      this.txt(a,500,166+i*114,31,i%2?lilac:mint,650)
      this.txt(b,500,205+i*114,25,paper,500,868)
      this.txt(c,500,238+i*114,25,paper,500,868)
    })
    this.pill('guide','Back to typing',320,634,360,62,true)
  }
  /** The wearer's own view of one hand, thumb on top. The index finger curls inward. */
  private demo(side:Side,gesture:Gesture,beat:number){
    const g=this.g, edge=colors[side], mirror=side==='right'?-1:1
    const paths:Partial<Record<Gesture,[number,number,number]>>={left:[-1,0,-90],right:[1,0,90],forward:[0,-1,0],backward:[0,1,180]}
    const path=paths[gesture]
    // Played in a loop first: hold, move, hold, return. Then it rests on the finished gesture.
    const t=beat<0?1:Math.max(0,Math.min(1,beat<4?0:beat<8?(beat-3)/4:beat<11?1:(14-beat)/4))
    const from:[number,number]=[path?-path[0]*mirror*46:0,path?-46-path[1]*30:-46]
    const to:[number,number]=path?[path[0]*mirror*46,-46+path[1]*30]:gesture==='pinch'?[66,34]:[0,-46]
    const x=from[0]+(to[0]-from[0])*t, y=from[1]+(to[1]-from[1])*t-(gesture==='tap'?(1-t)*34:0)
    g.save();g.translate(500,408);g.scale(mirror*.92,.92);g.lineCap=g.lineJoin='round'
    const limb=(line:string,width:number,fill:string)=>{
      const shape=new Path2D(line)
      g.lineWidth=width+7;g.strokeStyle=edge;g.stroke(shape)
      g.lineWidth=width;g.strokeStyle=fill;g.stroke(shape)
    }
    // Back of the hand and wrist, then the other fingers under the index finger.
    limb('M-176 118Q-152 60 -140 6',74,'#122b42')
    limb('M-122 40L30 40Q58 40 60 62',46,'#0f2439')
    // Away from the wearer, across, then back toward the wearer at the fingertip.
    limb('M-140 30Q-136 -50 -84 -50L58 -50Q100 -50 102 '+(gesture==='pinch'?20:4),52,'#1b3f58')
    const mark=gesture==='tap'?[0,-46]:gesture==='pinch'?[88,34]:null
    limb('M-118 104Q'+(x*.35-34)+' '+(y*.3+64)+' '+x+' '+y,44,side==='left'?'#26706f':'#57488e')
    if(mark){
      g.globalAlpha=t;g.lineWidth=5;g.strokeStyle=paper
      g.beginPath();g.arc(mark[0],mark[1],40,0,2*Math.PI);g.stroke()
    }
    g.restore()
    if(path){
      this.dot(500+mirror*212,396,46,'#ffffff1c')
      this.icon('arrow',500+mirror*212,396,54,paper,path[2])
    }
  }
  private dots(outcomes:Outcome[],count:number,color:string){
    const g=this.g
    for(let i=0;i<count;i++){
      const x=500+(i%10-4.5)*62, y=(count>10?646:668)+Math.floor(i/10)*48, o=outcomes[i]
      if(o==='ok'){this.dot(x,y,15,color);continue}
      const now=i===outcomes.length
      g.beginPath();g.arc(x,y,now?17:14,0,2*Math.PI)
      g.lineWidth=now?4:2.5;g.strokeStyle=o?amber:now?paper:soft+'70';g.stroke()
      if(o&&o!=='missed'&&o!=='ignored')this.icon('close',x,y,15,amber)
    }
  }
  /** One gesture at a time. Nothing here needs to be remembered or counted. */
  private checking(){
    const s=this.s, c=s.check!, on=!!s.pointer
    this.glass(40,40,920,760)
    const corner=(label:string)=>{
      this.g.save();this.g.globalAlpha=on?1:.55
      this.pill('check:skip',label,650,92,142,50)
      this.pill('exit','Exit VR',804,92,116,50)
      this.g.restore()
    }
    if(c.phase==='result'){this.verdict();return}
    // One segment per gesture. The current one fills as it is counted.
    const wide=840/steps.length
    steps.forEach((step,i)=>{
      const part=i<c.index?1:i>c.index?0:c.outcomes.length/step.count
      this.rect(80+wide*i,66,wide-8,9,4.5,soft+'38')
      if(part)this.rect(80+wide*i,66,Math.max(9,(wide-8)*part),9,4.5,colors[step.side])
    })
    corner('Skip check')
    if(c.phase==='ready'){
      this.txt(c.index?'Welcome back':'Gesture check',500,225,68,paper,700)
      this.txt(c.index?'The check goes on where you left off.':'About 4 minutes. One gesture at a time.',500,296,32,soft,550,860)
      this.txt('Rest both hands on your lap.',500,395,38,paper,620,860)
      this.txt('Thumbs on top, fingers loosely curled.',500,445,38,paper,620,860)
      for(const side of sides){
        const x=side==='left'?290:710, ok=s.mode[side]==='typing', color=colors[side]
        this.rect(x-190,520,380,92,26,color+(ok?'30':'0c'),color+(ok?'':'55'),ok?3:1.75)
        this.icon(ok?'check':'hand',x-142,566,34,ok?color:soft,0,!ok&&side==='left')
        this.txt(side==='left'?'Left hand':'Right hand',x-108,548,28,paper,650,250,'left')
        this.txt(ok?'Ready':s.mode[side]==='lost'?'Not seen. Raise it a little.':s.mode[side]==='unsupported'?'Not supported':'Curl your fingers',x-108,583,23,ok?color:soft,560,284,'left')
      }
      this.txt('It starts by itself when both hands are ready.',500,690,30,soft,550,860)
      return
    }
    const {side,gesture,count}=c.step, color=colors[side], [title,how]=tasks[gesture]
    this.txt((c.index+1)+' of '+steps.length,80,118,27,soft,600,300,'left')
    this.txt(side==='left'?'LEFT HAND':'RIGHT HAND',500,190,34,color,750)
    this.txt(title,500,258,78,paper,720,860)
    this.demo(side,gesture,c.beat)
    this.txt(how,500,586,30,paper,560,850)
    if(c.paused){
      const name=side+' hand'
      const [a,b]=c.paused==='menu'?['The menu opened.','Turn your thumb up, as if holding a remote control.']:
        c.paused==='lost'?['Paused. I can’t see your '+name+'.','Raise it a little.']:
        ['Paused.','Curl your fingers and rest your thumb on top.']
      this.txt(a,500,648,34,amber,680,860);this.txt(b,500,696,30,amber,560,860)
      return
    }
    if(c.phase==='lead'){
      this.txt(c.newHand?(c.index?'Now your '+side+' hand. ':'')+'Watch first.':'Next. Watch first.',500,642,30,soft,560,860)
      this.txt(String(c.count),500,706,64,color,740)
      return
    }
    this.dots(c.outcomes,count,color)
    const last=c.outcomes.at(-1)
    if(c.otherHand){this.txt('That was the other hand. Use your '+side+' hand.',500,752,28,amber,580,860);return}
    this.txt(!last?'Go. One at a time, at your own speed.':last==='ok'?c.outcomes.length+' of '+count:
      last==='missed'?'Not seen. Do it again.':last==='ignored'?'Seen, but not accepted. Keep going.':last==='menu'?'That opened the menu.':
      'The headset saw '+tasks[last.slice(3) as Gesture][2]+'. Just keep going.',500,752,28,!last||last==='ok'?soft:amber,580,860)
  }
  private verdict(){
    const r=this.s.check!.result!, [why,next]=explain(r), pass=r.verdict==='pass'
    this.txt(pass?'Pass':r.verdict==='stop'?'Stop':'Repeat',500,112,82,pass?mint:amber,740)
    this.txt(why,500,184,33,paper,640,860)
    this.txt(next,500,228,28,soft,560,860)
    const columns={left:510,right:785}
    for(const side of sides)this.txt(side==='left'?'Left hand':'Right hand',columns[side],284,26,colors[side],680)
    gestures.forEach((gesture,i)=>{
      const y=330+i*52
      if(i)this.rect(90,y-26,820,1,0,soft+'24')
      this.txt(tasks[gesture][0],96,y,28,paper,600,260,'left')
      for(const side of sides){
        const step=r.steps.find(s=>s.side===side&&s.gesture===gesture)
        if(!step){this.txt('–',columns[side],y,26,soft);continue}
        const bad=faults(step)
        this.txt(right(step)+' / '+step.count,columns[side],y-(bad?9:0),28,bad?amber:paper,680)
        if(bad)this.txt(bad,columns[side],y+14,18,amber,560,262)
      }
    })
    if(pass){
      this.pill('check:type','Start typing',225,664,250,62,true)
      this.pill('check:again','Repeat check',488,664,170,62)
    }else{
      this.pill('check:again','Repeat check',225,664,250,62,r.verdict==='repeat')
      this.pill('check:type','Try typing',490,664,160,62)
    }
    this.pill('exit','Exit VR',665,664,110,62,r.verdict==='stop')
    this.txt(pass?'Tap with either thumb to start typing, or open a palm outward to point.':'Your result is saved. Open a palm outward to point.',500,762,25,soft,560,860)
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
