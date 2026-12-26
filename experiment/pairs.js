import {sentenceCounts} from './sentences.js'
// A controlled copy task. Independent from the XR app, it shares the Lab prediction tables.
export const copyPool={
 en:'home tide book song family game wind time light bird river warm read seat blue good moon day tree wild fire fish work lake play garden sound paper earth house team star easy dream open night school quiet water forest find hand jump glass ship door spring run sun word test milk voice park magic rain dance town train snow yellow start kind help ocean thank green city'.split(' '),
 sv:'hem bok tid vind natt ljus sol hav hus hand skola dag spel barn läsa fågel familj sjö liten vinter svar öga vän gå köra resa varm vår höst fisk skog stad år bra mat fika båt snö bil kväll röd grön se ord vatten första hjälp röst dagbok blå glad stjärna jul äta luft spela träd sida dans lätt sommar vecka liv hör väg sjunga tänka solig möte'.split(' ')
}
export function model(name,lang,tables){
 const keys=tables.DATA.schemes[name].map(g=>lang==='sv'?g:g.replace(/[åäö]/g,''))
 const lookup={}
 keys.forEach((g,i)=>{for(const c of g)lookup[c]=i})
 const encode=word=>Array.from(word.replaceAll("'",''),c=>lookup[c]??'-').join('')
 const index=new Map()
 const source=(['OrbitPlus','Bridge'].includes(name)?tables.WIDE:['Frequency','Orbit'].includes(name)?tables.ADAPTED:tables.ORDER)[lang]
 for(const word of source){
  const k=encode(word)
  if(!index.has(k))index.set(k,[])
  const a=index.get(k)
  if(a.length<3)a.push(word)
 }
 return {name,keys,encode,predict:k=>index.get(k)||[]}
}
export function blocks(a,b,lang,startB,count,salt=0,sameRank=false){
 if(a.name===b.name)throw Error('Choose two different layouts.')
 const ranked=copyPool[lang].map(word=>({word,ia:a.predict(a.encode(word)).indexOf(word),ib:b.predict(b.encode(word)).indexOf(word)})).filter(w=>w.ia>=0&&w.ib>=0&&(!sameRank||w.ia===w.ib))
 if(ranked.length<count+2)throw Error('Too few shared prompts.')
 let rnd=Number(salt)>>>0
 for(let k=ranked.length-1;k>0;k--){
  rnd=(Math.imul(1664525,rnd)+1013904223)>>>0
  const j=rnd%(k+1)
  ;[ranked[k],ranked[j]]=[ranked[j],ranked[k]]
 }
 const pair=(word,i,reverse)=>[...(reverse?[b,a]:[a,b])].map(m=>({name:m.name,word,pair:i}))
 const tasks=pair(ranked[0].word,0,!startB)
 for(let i=1;i<=count;i++)tasks.push(...pair(ranked[i].word,i,i%2?startB:!startB))
 return tasks
}
const median=values=>{
 const sorted=values.slice().sort((x,y)=>x-y),n=sorted.length
 return n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:null
}
export function summary(records,a,b){
 const valid=records.filter(r=>r.pair>0)
 const pairs=[...new Set(valid.map(r=>r.pair))].map(i=>[a,b].map(n=>valid.find(r=>r.pair===i&&r.name===n))).filter(p=>p.every(Boolean))
 const per=[0,1].map(i=>{
  const rows=pairs.map(p=>p[i])
  const total=k=>rows.reduce((s,r)=>s+r[k],0)
  return {name:[a,b][i],wpm:median(rows.map(r=>r.wpm)),...(rows[0]?.words ? sentenceCounts(rows.flatMap(r=>r.words)) : {}),corrected:rows.filter(r=>r.undo+r.misses).length,actions:total('actions'),left:total('left'),right:total('right'),ms:median(rows.map(r=>r.ms)),misses:total('misses')}
 })
 const delta=median(pairs.map(p=>p[1].ms-p[0].ms))
 const diffs=pairs.map(([x,y])=>({word:x.word,delta:y.ms-x.ms,first:x.order<y.order?a:b,rankA:x.rank,rankB:y.rank}))
 const firstEffect=side=>median(diffs.filter(d=>d.first===side).map(d=>d.delta))
 return {pairs:pairs.length,per,delta,diffs,firstA:firstEffect(a),firstB:firstEffect(b),second:median(pairs.map(p=>p[0].order<p[1].order?p[1].ms-p[0].ms:p[0].ms-p[1].ms))}
}
export function finishTrial(task,run,elapsed,order){
 const ms=Math.max(1,Math.round(elapsed))
 return {...task,order,ms,wpm:task.word.length*12000/ms,actions:run.actions,left:run.left,right:run.right,misses:run.misses,undo:run.undo,...(run.words ? {words:run.words,...sentenceCounts(run.words)} : {rank:run.choice+1}),source:run.sources.size===1?[...run.sources][0]:'mixed',confusion:run.confusion.slice()}
}
