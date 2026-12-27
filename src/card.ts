import { sides, SPELL } from './composer.ts'
import { prompts } from './check.ts'
import { calm } from './calm.ts'
import { hero } from './hero.ts'
import { Hud, amber, paper, soft, task, typeface } from './hud.ts'
import { CARD_W, DIP, TEXT, UNIT } from './look.ts'
import type { Look } from './look.ts'
import { colors } from './session.ts'
import type { Session, Skin } from './session.ts'

export const looks:Record<Skin,Look>={calm,hero}

/** Room for a practice sentence above the text area. Sizes are card units. */
export const PRACTICE=226, CW=CARD_W, CH=PRACTICE+TEXT+DIP

/** Text, letter groups and choices, right above the circles. In VR nothing
 * on it needs a ray. On the page, the words can be clicked. */
export class Card extends Hud {
  constructor(state:Session){super(document.createElement('canvas'),state,CW,CH)}
  private screen(signal=''){
    looks[this.s.skin].screen(this.g,PRACTICE,sides.some(k=>this.s.dial[k]?.sure),signal)
  }
  draw(){
    const s=this.s,g=this.g,p=s.practice?s.sprint:undefined, top=PRACTICE
    g.clearRect(0,0,CW,CH)
    this.hits=[]
    if(s.check){this.asking(top);return}
    if(p){
      const drill=s.drill, running=p.phase==='running'||p.phase==='countdown', done=p.phase==='result'
      g.font='600 23px '+typeface
      const all=this.wrap(p.target,CW-36), progress=running||done?p.progress(s.c):0
      const start=this.promptStart(all,progress,4)
      const lines=all.slice(start,start+4), high=44+lines.length*31, y=top-looks[s.skin].margin/UNIT-10-high
      looks[s.skin].frame(g,y,high)
      this.txt((drill?.label??p.label)+(done?'  ·  '+p.wpm.toFixed(0)+' words per minute':''),18,y+21,17.5,done?colors.left:soft,640,s.skin==='hero'&&done&&p.record?CW-186:CW-36,'left')
      if(s.skin==='hero'&&done&&p.record)this.txt('PERSONAL BEST',CW-16,y+21,16,'#54ffae',800,142,'right')
      const first=y+52
      g.font='600 23px '+typeface
      lines.forEach(({from,to},i)=>{
        this.txt(p.target.slice(from,to),18,first+i*31,23,paper,600,CW-20,'left')
        if(progress>from)this.txt(p.target.slice(from,Math.min(to,progress)),18,first+i*31,23,colors.left,600,CW-20,'left')
      })
    }
    this.screen()
    // The line in progress is always the lower one, close to the letters.
    const cast=s.skin==='hero'&&(s.flash.left==='left0'||s.flash.right==='right0'||s.flash.left==='left9')
    if(cast){g.save();g.shadowColor=p?.record?'#47ffad':'#ffb634';g.shadowBlur=12}
    const x=this.writing(24,top+36,CW-64,31,41,2,true)
    if(cast)g.restore()
    this.groups(x,top+113,18,CW-36,18)
    this.options(top+129)
  }
  /** The check asks for one thing at a time, where the text will be. */
  private asking(top:number){
    const c=this.s.check!, {prompt}=c, color=colors[prompt.side], hand=prompt.side==='left'?'Left hand':'Right hand', {title,how,arrow}=task(prompt,c.options(prompt.side))
    const box=(signal='')=>this.screen(signal)
    if(c.paused){
      const [a,b]=c.paused==='menu'?['The menu opened.','Turn your thumb up, as if holding a phone.']:c.paused==='lost'?['I can’t see your '+hand.toLowerCase()+'.','Raise it a little.']:['Paused.','Curl your fingers, thumb on top.']
      box(amber);this.txt(a,CW/2,top+74,29,amber,680,CW-36);this.txt(b,CW/2,top+116,22,paper,560,CW-36)
      return
    }
    if(c.phase==='lead'){
      box(color);this.txt((prompt.side==='left'?'First your left hand':'Now your right hand'),CW/2,top+40,25,color,700,CW-36)
      this.txt('Pinch and hold. Turn. Let go.',CW/2,top+88,29,paper,700,CW-30)
      this.txt('A pinch alone does nothing.',CW/2,top+122,20,soft,560,CW-36)
      this.txt(String(c.count),CW/2,top+158,30,color,740)
      return
    }
    const asked=prompts.filter(p=>p.side===prompt.side&&!p.practice).length
    box(c.done?color:c.slip?amber:'')
    this.txt(hand+(c.number?'  ·  '+c.number+' of '+asked:'  ·  Practice'),CW/2,top+30,20,color,680,CW-36)
    if(c.done){this.icon('check',CW/2,top+92,62,color);this.txt(c.slip?'Right, but '+c.slip+' came too.':'',CW/2,top+154,20,amber,600,CW-30);return}
    this.txt(title,CW/2+(arrow===null?0:-24),top+82,46,paper,740,CW-(arrow===null?30:110))
    if(arrow!==null){this.g.font='740 46px '+typeface;this.icon('arrow',CW/2+Math.min(CW-110,this.g.measureText(title).width)/2+14,top+81,38,color,arrow)}
    this.txt(!c.slip?how:c.slip==='nothing chosen'?'Nothing chosen. Turn further, then let go.':'That was '+c.slip+'. Try again.',CW/2,top+144,21,c.slip?amber:soft,600,CW-30)
  }
  private options(y:number){
    const s=this.s,c=s.c
    const say=(text:string,color=soft)=>{
      this.g.font='560 19px '+typeface
      const lines=this.wrap(text,CW-40).slice(0,2)
      lines.forEach(({from,to},i)=>this.txt(text.slice(from,to).trim(),CW/2,y+25+(i-(lines.length-1)/2)*24,19,color,560,CW-30))
    }
    if(s.message)return say(s.message,colors.left)
    if(!s.xr && sides.some(h=>s.dial[h]))return say('In VR you turn your wrist to choose. Here, click one.',s.dial.left?colors.left:colors.right)
    if(s.dial.left?.sure && !s.dial.right?.sure)return say(s.dial.left.slot<0?'Turn to choose. Let go to enter it.':'Let go to enter it.',colors.left)
    if(sides.every(h=>s.mode[h]==='lost'))return say('I can’t see your hands. Raise them a little.',amber)
    const {picker}=c
    if(picker)return say('Swipe to letter '+(c.spellIndex+1)+' of '+c.tokens.length+' with your '+picker.side+' hand.',colors[picker.side])
    if(s.drill?.hint && !s.dial.right?.sure)return say(s.drill.hint)
    if(!c.tokens.length)return say(this.hint())
    const ink=s.dial.right?.sure?colors.right:colors.left, {matches}=c, on=this.current(), more=c.spellIndex!==-1
    // The same order as on the ring. Spell comes last.
    const small=96, w=(CW-24-(more?small:0))/3
    if(!matches.length)this.txt('A new word?',24,y+27,21,soft,560,CW-150,'left')
    if(more){
      const hot=on===matches.length, x=CW-12-small
      this.hit('spell','Spell this word letter by letter',x+3,y+2,small-6,48)
      this.rect(x+3,y+2,small-6,48,15,hot?ink+'38':'#0000',hot?ink:'#c3d6fc28',hot?2.5:1.2)
      this.txt(SPELL,x+small/2,y+27,20,hot?ink:soft,600,small-14)
    }
    matches.forEach((word,i)=>{
      this.hit('word:'+word,'Accept '+word,12+w*i+3,y+2,w-6,48)
      this.rect(12+w*i+3,y+2,w-6,48,15,i===on?ink+'38':'#b8cdff12',i===on?ink:'#c3d6fc35',i===on&&s.dial.right?2.5:1.5)
      if(s.skin==='hero'&&i===on){
        const g=this.g
        g.save();g.strokeStyle=s.dial.right?.sure?'#ffbf57':'#9af4ff';g.lineWidth=3
        for(const m of [-1,1])for(const n of [-1,1]){
          const x=12+w*(i+.5)+m*(w/2-4), t=y+26+n*23
          g.beginPath();g.moveTo(x-12*m,t);g.lineTo(x,t);g.lineTo(x,t-9*n);g.stroke()
        }
        g.restore()
      }
      this.txt(word,12+w*(i+.5),y+27,25,i===on?ink:paper,620,w-18)
    })
  }
}
