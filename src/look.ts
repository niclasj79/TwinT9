import type * as T from 'three'
import type { Side } from './composer.ts'

// A look is only drawings and numbers. How the wheel and the ring behave is the same in all of
// them, so a new look can't change how typing works. Lengths in drawings are millimetres.
/** Clockwise from the top: the button of each swipe and where its letters lie. */
export const plan:[button:number,degrees:number][]=[[7,90],[6,0],[8,-90],[5,180]]
/** The drawing with the letters: its width, and what lies above and below the thumb. */
export const W=136, TOP=66, LOW=88, PX=7
/** What each button writes. 9 is the middle, and only a fifth letter needs it. */
export type Labels=Record<number,string|undefined>
/** Long groups at the sides take two lines, such as ABC over ÅÄ. */
export const split=(label:string)=>label.length>4||/[ÅÄÖ]/.test(label)&&label.length>1?[label.slice(0,3),label.slice(3)]:[label]
export type WheelPart='rail'|'sweep'|'mark'|'coil'|'turbine'|'bolt'|'shock'|'band'
export type RingPart='veil'|'glow'|'band'|'star'|'heart'|'beam'|'echo'
export type Look={
  letters(g:CanvasRenderingContext2D,side:Side,labels:Labels):void
  /** The frame of the text card. `signal` is a color that asks for attention. */
  frame(g:CanvasRenderingContext2D,y:number,h:number,choosing:boolean,signal?:string):void
  strap(side:Side):HTMLCanvasElement
  /** Drawings that both hands share. A part that is left out is never drawn. */
  wheel():Partial<Record<WheelPart,T.Texture>>
  ring():Partial<Record<RingPart,T.Texture>>
  /** The color of the wheel while typing and as it opens, and of the ring as it opens and when open. */
  wheelTint(side:Side):[T.Color,T.Color]
  ringTint(side:Side):[T.Color,T.Color]
  shards?:[T.Color,T.Color]
  fan:{line:string,bright:string,rest:string,chip:string,quiet:string,halo?:string}
  /** How far things move: metres, degrees, or a share of the size. */
  motion:Record<'fly'|'lift'|'twist'|'hover'|'kick'|'flash'|'breathe'|'spin'|'grow'|'shrink'|'sway',number>
  /** How bright each part is, 0 to 1. */
  shine:Record<'rail'|'sweep'|'turbine'|'mark'|'dim'|'coil'|'bolt'|'shock'|'glow'|'burst'|'band'|'star'|'heart'|'beam'|'echo'|'spark',number>&
    Record<'bands'|'cuffs',[number,number]>
}
