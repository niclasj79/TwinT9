import type * as T from 'three'
import type { Side } from './composer.ts'
import { ABOVE, CARD, HALF } from './rig.ts'

// A look is only drawings and numbers. How the wheel and the ring behave is the same in all of
// them, so a new look can't change how typing works. Lengths in drawings are millimetres.
/** Clockwise from the top: the button of each swipe and where its letters lie. */
export const plan:[button:number,degrees:number][]=[[7,90],[6,0],[8,-90],[5,180]]
/** The drawing with the letters: its width, and what lies above and below the thumb. */
export const W=136, TOP=66, LOW=88, PX=7
/** The text card has units of its own. Its text area is TEXT high and rests on the circles, and it
 * goes DIP further down into the valley between them. */
export const CARD_W=656, TEXT=188, DIP=92, UNIT=CARD.w*1000/CARD_W
const radians=Math.PI/180
/** The outline of the text area, from `top` in card units. Its lower edge follows both circles. */
export function screen(g:CanvasRenderingContext2D,top:number,inset:number,corner:number,round:boolean){
  const low=top+TEXT, r=HALF*1000/UNIT, middle=CARD_W/2, x0=inset, x1=CARD_W-inset, tip=30*radians, k=corner*.45
  // Every corner is round, or cut.
  const bend=(x:number,y:number,x2:number,y2:number)=>{if(round)g.quadraticCurveTo(x,y,x2,y2);else g.lineTo(x2,y2)}
  g.beginPath();g.moveTo(x0+corner,top+inset);g.lineTo(x1-corner,top+inset);bend(x1,top+inset,x1,top+inset+corner)
  g.lineTo(x1,low-k-inset);bend(x1,low-inset,x1-k,low-inset);g.lineTo(middle+r,low-inset)
  g.arc(middle+r,low+r,r+inset,-Math.PI/2,-Math.PI+tip,true)
  const dip=low+r-Math.sin(tip)*r
  g.quadraticCurveTo(middle,dip+16-inset,middle-r+Math.cos(tip)*(r+inset),low+r-Math.sin(tip)*(r+inset))
  g.arc(middle-r,low+r,r+inset,-tip,-Math.PI/2,true)
  g.lineTo(x0+k,low-inset);bend(x0,low-inset,x0,low-k-inset);g.lineTo(x0,top+inset+corner);bend(x0,top+inset,x0+corner,top+inset);g.closePath()
}
/** The body that holds the text and both circles, in millimetres from the middle, with y down.
 * `edge` is the radius around a circle. */
export function body(g:CanvasRenderingContext2D,edge:number,corner:number,round:boolean){
  const c=HALF*1000, x=c+edge, top=-ABOVE*1000-CARD.h*500-(edge-c)-1, meet=Math.acos((c-5)/edge)
  g.beginPath();g.moveTo(-x+corner,top);g.lineTo(x-corner,top)
  if(round)g.quadraticCurveTo(x,top,x,top+corner);else g.lineTo(x,top+corner)
  g.lineTo(x,0);g.arc(c,0,edge,0,Math.PI-meet)
  g.quadraticCurveTo(0,Math.sin(meet)*edge-6,-c+Math.cos(meet)*edge,Math.sin(meet)*edge)
  g.arc(-c,0,edge,meet,Math.PI);g.lineTo(-x,top+corner)
  if(round)g.quadraticCurveTo(-x,top,-x+corner,top)
  g.closePath()
}
/** What each button writes. 9 is the middle, and only a fifth letter needs it. */
export type Labels=Record<number,string|undefined>
/** Long groups at the sides take two lines, such as ABC over ÅÄ. */
export const split=(label:string)=>label.length>4||/[ÅÄÖ]/.test(label)&&label.length>1?[label.slice(0,3),label.slice(3)]:[label]
export type WheelPart='rail'|'sweep'|'mark'|'coil'|'turbine'|'bolt'|'shock'|'band'
export type RingPart='veil'|'glow'|'band'|'star'|'heart'|'beam'|'echo'
export type Look={
  letters(g:CanvasRenderingContext2D,side:Side,labels:Labels):void
  /** Behind the text, from `top` in card units. `signal` is a color that asks for attention. */
  screen(g:CanvasRenderingContext2D,top:number,choosing:boolean,signal?:string):void
  /** A frame of its own above the text, for a sentence to copy. */
  frame(g:CanvasRenderingContext2D,y:number,h:number):void
  /** The body that holds the text and both circles, in millimetres from the middle, with y down. */
  body(g:CanvasRenderingContext2D):void
  /** Drawings that both hands share. A part that is left out is never drawn. */
  wheel():Partial<Record<WheelPart,T.Texture>>
  ring():Partial<Record<RingPart,T.Texture>>
  /** The color of the wheel while typing and as it opens, and of the ring as it opens and when open. */
  wheelTint(side:Side):[T.Color,T.Color]
  ringTint(side:Side):[T.Color,T.Color]
  shards?:[T.Color,T.Color]
  fan:{line:string,bright:string,rest:string,chip:string,quiet:string,halo?:string,seal?:boolean}
  /** How far the body reaches above the text area, in millimetres. */
  margin:number
  /** The size of the ring of light, where 1 is as drawn. */
  reach:number
  /** How far things move: metres, degrees, or a share of the size. */
  motion:Record<'fly'|'lift'|'twist'|'hover'|'kick'|'flash'|'breathe'|'spin'|'grow'|'shrink'|'sway',number>
  /** How bright each part is, 0 to 1. */
  shine:Record<'rail'|'sweep'|'turbine'|'mark'|'dim'|'coil'|'bolt'|'shock'|'glow'|'burst'|'band'|'star'|'heart'|'beam'|'echo'|'spark',number>&
    Record<'bands'|'cuffs',[number,number]>
}
