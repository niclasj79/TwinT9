import { HeroPreview } from './hero-preview.ts'
import { bindings, sides } from './composer.ts'
import type { Side } from './composer.ts'
import { Card, CH, CW, looks, PRACTICE } from './card.ts'
import { drawIcon, Hud, paper, tapIcon } from './hud.ts'
import { LOW, plan, PX, TOP, UNIT, W as WIDE } from './look.ts'
import type { Labels } from './look.ts'
import { ABOVE, CARD, HALF } from './rig.ts'
import { Fan, FH, FW } from './ring.ts'
import { colors } from './session.ts'
import type { Session } from './session.ts'

/** Units of the page for each millimetre of the keyboard, and the middle of the keyboard. */
const S=3.42, X=500, TALL=498, BELOW=370, PROMPT=176
const radians=Math.PI/180
/** The page shows the keyboard as it looks in VR, and every part of it can be clicked. */
export class Page extends Hud {
  private card:Card
  private preview?:HeroPreview
  private painted=-1
  private sheets:Record<Side,{g:CanvasRenderingContext2D,written:string}>
  private fans:Record<Side,Fan>
  constructor(canvas:HTMLCanvasElement,state:Session){
    super(canvas,state)
    this.card=new Card(state)
    this.card.resize(2.4)
    const sheet=()=>{const k=document.createElement('canvas');k.width=WIDE*PX;k.height=(TOP+LOW)*PX;return {g:k.getContext('2d')!,written:''}}
    this.sheets={left:sheet(),right:sheet()}
    this.fans={left:new Fan('left',looks.calm.fan),right:new Fan('right',looks.calm.fan)}
    this.fit()
  }
  /** The system keyboard and the end of a test have screens of their own. */
  private get plain(){const {s}=this;return !!s.sprint?.native||!!s.drill?.done}
  /** Make room for a sentence to copy only while there is one. True when the height changed. */
  fit():boolean{
    const {s}=this, height=this.plain?s.drill?.done?600:480:TALL+BELOW+(s.practice&&s.sprint?PROMPT:0)
    if(height===this.height)return false
    this.height=height
    this.resize(this.panel.width/this.width)
    return true
  }
  draw(){
    const {s,g}=this
    if(this.plain){super.draw();return}
    const look=looks[s.skin], y=this.height-BELOW
    g.clearRect(0,0,this.width,this.height);this.hits=[]
    g.save();g.translate(X,y);g.scale(S,S)
    if(s.skin==='hero'){this.preview??=new HeroPreview();this.preview.begin(g)}
    else{this.preview?.reset();look.body(g)}
    g.restore()
    for(const side of sides)this.wheel(side,X+(side==='left'?-1:1)*HALF*1000*S,y)
    if(s.skin!=='hero'||this.painted!==s.changes){this.card.draw();this.painted=s.changes}
    const k=UNIT*S, left=X-CW/2*k, top=y-(ABOVE*1000+CARD.h*500)*S-PRACTICE*k
    g.drawImage(this.card.panel,left,top,CW*k,CH*k)
    for(const h of this.card.hits){
      this.hits.push({...h,x:left+h.x*k,y:top+h.y*k,w:h.w*k,h:h.h*k})
      if(this.mouseOver===h.id)this.rect(left+h.x*k,top+h.y*k,h.w*k,h.h*k,17,'#ffffff10',paper,2)
    }
    // Rings come last. Their words reach over the other circle.
    for(const side of sides)if(s.dial[side])this.ring(side,X+(side==='left'?-1:1)*HALF*1000*S,y)
    this.controls(y+306)
  }
  private wheel(side:Side,x:number,y:number){
    const {s,g}=this, {picker}=s.c, color=colors[side], open=!!s.dial[side], shy=picker&&picker.side!==side||sides.some(h=>h!==side&&s.dial[h])
    const {g:sheet}=this.sheets[side], picks=picker?.side===side?picker.letters:undefined, name=side==='left'?'Left hand, ':'Right hand, '
    const alphabet=bindings.alphabets[s.c.language] as Record<string,string>
    const labels:Labels=picks??Object.fromEntries(bindings.typing.filter(t=>t.button!==9).map(t=>[t.button,alphabet[t[side]]]))
    const key=[s.skin,this.loaded,...Object.entries(labels)].join()
    if(key!==this.sheets[side].written){this.sheets[side].written=key;looks[s.skin].letters(sheet,side,labels)}
    if(open&&s.skin!=='hero')return
    g.save();g.translate(x,y);g.scale(S,S);g.globalAlpha=shy?.4:1
    if(s.skin==='hero')this.preview!.draw(g,s,side,sheet.canvas)
    else g.drawImage(sheet.canvas,-WIDE/2,-TOP,WIDE,TOP+LOW)
    if(open){g.restore();return}
    const lit=(id:string)=>s.flash[side]===id?.55:this.mouseOver===id?.24:0
    for(const [button,degrees] of plan){
      const a=-degrees*radians, id=side+button, on=lit(id), dx=Math.round(Math.cos(a)), dy=Math.round(Math.sin(a))
      if(on){g.save();g.globalAlpha=on;g.fillStyle=color;g.beginPath();g.arc(0,0,57,a-.64,a+.64);g.arc(0,0,32.5,a+.64,a-.64,true);g.fill();g.restore()}
      const w=dx?25:52, h=dx?52:25
      if(labels[button])this.hit(id,name+labels[button],x+(dx*44.5-w/2)*S,y+(dy*44.5-h/2)*S,w*S,h*S)
    }
    const icon=side==='right'?'del':tapIcon(s), id=side+9
    if(lit(id)){g.save();g.globalAlpha=lit(id);g.fillStyle=color;g.beginPath();g.arc(0,0,22,0,7);g.fill();g.restore()}
    if(s.skin==='calm'){g.lineWidth=2;g.strokeStyle=color;g.beginPath();g.arc(0,0,23,0,7);g.stroke()}
    else g.globalAlpha*=1-this.preview!.hands[side].amount
    if(icon)drawIcon(g,icon,0,.2,21,paper,false,0,2.7)
    g.restore()
    this.hit(id,name+(side==='right'?'delete':labels[9]??{check:'accept the word',space:'space',spell:'spell the word','':'no action'}[icon as 'check']),x-19*S,y-19*S,38*S,38*S)
    const pinch='pinch:'+side
    if(this.mouseOver===pinch)this.rect(x-57*S,y+63*S,114*S,18.4*S,30,color+'22',color)
    this.hit(pinch,name+(side==='left'?'pinch for punctuation and symbols':'pinch for words'),x-57*S,y+63*S,114*S,18.4*S)
  }
  private ring(side:Side,x:number,y:number){
    const {s,g}=this, dial=s.dial[side]!, fan=s.skin==='hero'?this.preview!.hands[side].fan:this.fans[side], over=dial.options.findIndex((_,i)=>this.mouseOver==='pick:'+side+':'+i)
    fan.draw(dial.options,over,1,s.c.spelling)
    g.save();g.translate(x,y);g.scale(S,S)
    if(s.skin==='calm'){g.fillStyle='#071627c8';g.beginPath();g.arc(0,0,62,0,7);g.fill();g.lineWidth=.9;g.strokeStyle=colors[side];g.stroke()}
    g.drawImage(fan.canvas,-FW/2,-FH/2,FW,FH)
    g.restore()
    fan.chips.forEach((c,i)=>this.hits.push({id:'pick:'+side+':'+i,label:'Choose '+dial.options[i],x:x+c.x*S,y:y+c.y*S,w:c.w*S,h:c.h*S,ray:false}))
    this.hit('pinch:'+side,'Close without choosing',x-24*S,y-24*S,48*S,48*S)
  }
  protected override controls(y=0){
    const {s}=this, sv=s.c.language==='sv', h=46
    const row:[id:string,label:string,w:number,name:string,icon?:string,on?:boolean][]=[]
    if(s.practice&&s.sprint&&!s.drill){
      const busy=s.sprint.phase==='running'||s.sprint.phase==='countdown'
      row.push(['sprint:prev','‹',56,'Previous sentence'],
        busy?['sprint:stop','Stop',130,'Stop this sentence']:['sprint:start',s.sprint.phase==='result'?'Again':'Start',130,'Start this sentence',undefined,true],
        ['sprint:next','›',56,'Next sentence'])
    }
    if(!s.drill)row.push(['language',sv?'Svenska':'English',168,sv?'Swedish. Switch to English':'English. Switch to Swedish','globe'],['reset','Clear',130,'Clear the text','reset'])
    // Larger on a phone, for the finger.
    const k=this.small?1.3:1
    let x=X-(row.reduce((sum,[,,w])=>sum+w*k+10,-10))/2
    for(const [id,label,w,name,icon,on] of row){this.pill(id,label,x,y,w*k,h*k,!!on,name,icon);x+=w*k+10}
  }
  /** Draw the letters again when the typeface has arrived. */
  loaded=false
}
