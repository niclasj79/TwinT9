import type { Run } from './sprint.ts'

const KEY='twint9-runs-v1', KEEP=300, RECENT=3
type Store=Pick<Storage,'getItem'|'setItem'>
const local=()=>{try{return globalThis.localStorage}catch{return undefined}}

/** Finished Sprint runs. They stay on this device and hold no typed text. */
export function loadRuns(store:Store|undefined=local()):Run[]{
  try{const runs=JSON.parse(store?.getItem(KEY)??'[]');return Array.isArray(runs)?runs:[]}
  catch{return []}
}
export function saveRun(run:Run,store:Store|undefined=local()){
  try{store?.setItem(KEY,JSON.stringify([...loadRuns(store),run].slice(-KEEP)))}catch{/* Storage is full or blocked. */}
}
function median(values:number[]){
  const v=[...values].sort((a,b)=>a-b), i=v.length>>1
  return v.length%2?v[i]:(v[i-1]+v[i])/2
}
/** Compare only sentences typed with both keyboards in Strict mode, by their latest runs. */
export function compare(runs:Run[]){
  const speeds=new Map<string,[number[],number[]]>()
  for(const {native,lang,level,mode,wpm} of runs){
    if(mode!=='strict' || !(wpm>0))continue
    const key=lang+level, pair=speeds.get(key)??[[],[]]
    pair[native?1:0].push(wpm)
    speeds.set(key,pair)
  }
  const matched=[...speeds.values()].filter(([ours,system])=>ours.length && system.length)
    .map(pair=>pair.map(v=>median(v.slice(-RECENT))))
  if(!matched.length)return null
  return {sentences:matched.length,twint9:median(matched.map(m=>m[0])),system:median(matched.map(m=>m[1])),
    ratio:median(matched.map(m=>m[0]/m[1]))}
}
export function report(runs:Run[]):string{
  const c=compare(runs)
  if(!c)return 'Type the same practice sentences in Strict with both keyboards to compare their speed here.'
  return c.sentences+(c.sentences===1?' matched sentence':' matched sentences')+' in Strict: TwinT9 '+c.twint9.toFixed(1)+
    ' wpm, system keyboard '+c.system.toFixed(1)+' wpm. TwinT9 reaches '+Math.round(c.ratio*100)+' % of its speed.'
}
