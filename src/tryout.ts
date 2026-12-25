import type { Stage } from './speed.ts'
import type { Layout } from './session.ts'

/** A guided first look at the keyboard at the hands, next to the floating panel.
 * Nothing is timed. It ends with two questions, and the answer sets the layout from then on. */
export type Hold='raised'|'lap'|'same'
export type Tryout={done:number,keep?:Layout,hold?:Hold}
export const stages:(Stage&{sentence:number})[]=[
  {sentence:0,layout:'hands',note:'Hold your hands up, as if around a phone.'},
  {sentence:1,layout:'hands',note:'Move your hands apart and together as you type.'},
  {sentence:3,layout:'hands',note:'Now rest both hands on your lap.'},
  {sentence:4,layout:'panel',note:'Now the floating panel, to compare.'},
  {sentence:2,layout:'hands',note:'Back to your hands. Hold them as you like best.'}
]
export const questions={
  keep:{text:'Which one do you want to keep?',answers:{hands:'Letters at my hands',panel:'Floating panel'}},
  hold:{text:'Where did your hands feel best?',answers:{raised:'Raised, like a phone',lap:'On my lap',same:'No difference'}}
} as const
export type Next={kind:'try',from:number}|{kind:'ask',question:keyof typeof questions}|undefined
export function nextTry(t:Tryout):Next{
  if(t.done<stages.length)return {kind:'try',from:t.done}
  if(!t.keep)return {kind:'ask',question:'keep'}
  return t.keep==='hands'&&!t.hold?{kind:'ask',question:'hold'}:undefined
}

const KEY='twint9-tryout-v1'
type Store=Pick<Storage,'getItem'|'setItem'>
const local=()=>{try{return globalThis.localStorage}catch{return undefined}}
export function loadTry(store:Store|undefined=local()):Tryout{
  try{const t=JSON.parse(store?.getItem(KEY)??'null');return Number.isInteger(t?.done)&&t.done>=0?t:{done:0}}catch{return {done:0}}
}
export function saveTry(change:Partial<Tryout>,store:Store|undefined=local()){
  try{store?.setItem(KEY,JSON.stringify({...loadTry(store),...change}))}catch{/* Storage is full or blocked. */}
}
/** Speed results of the two layouts must not mix. The panel keeps the name it always had. */
export function speedStore(layout:Layout,store:Store|undefined=local()):Store|undefined{
  return layout==='panel'?store:store&&{getItem:k=>store.getItem(k+'-hands'),setItem:(k,v)=>store.setItem(k+'-hands',v)}
}
