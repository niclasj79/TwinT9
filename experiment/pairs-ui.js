import {model, blocks, finishTrial, summary} from './pairs.js'
import {sentenceBlocks, startSentence, sentenceInput} from './sentences.js'
import {sentenceView} from './sentence-ui.js'

// Bind the lab experiment without changing the production keyboard's composer.
;(()=>{
 const code=['KeyA','KeyW','KeyD','KeyS','ArrowLeft','ArrowUp','ArrowRight','ArrowDown']
 const marks=['A','W','D','S','←','↑','→','↓']
 const visible=(id,v)=>$(id).hidden=!v
 const say=(id,s)=>$(id).textContent=s
 const on=(id,fn)=>$(id).onclick=fn
 const show=(a,b,c)=>{visible('setPair',a);visible('liveAB',b);visible('dataAB',c)}
 for(const id of ['sideA','sideB'])for(const n of names)$(id).add(new Option(n,n))
 let sentences=false
 function mode(active){
   sentences=active
   $('pairs').classList.toggle('sentences',active)
   for(const id of ['questAB','sentenceSetup','sentenceHelp','sentenceLimits','liveSentenceHelp','copyAB'])visible(id,active)
   for(const id of ['wordSetup','wordHelp','wordLimits','liveWordHelp','rankMatch'])visible(id,!active)
   $('sentenceMode').setAttribute('aria-pressed',String(active))
   $('wordMode').setAttribute('aria-pressed',String(!active))
   $('sideA').value=active?'Original':'Bridge'
   $('sideB').value=active?'Bridge':'OrbitPlus'
   $('pairCount').value=active?'4':'8'
   say('readyAB',active?'Start desktop trial':'Prepare warm-up')
   say('beginAB',active?'Reveal sentence':'Reveal word')
   say('pairWarn','')
   useCustom()
 }
 function useCustom(){
   const custom=sentences && !!$('customAB').value.trim()
   $('pairCount').disabled=custom
   $('listSeed').disabled=custom
 }
 $('customAB').oninput=useCustom
 on('sentenceMode',()=>mode(true))
 on('wordMode',()=>mode(false))
 $('copyLang').value=language
 mode(location.hash==='#sentences'||PARAMS.get('trial')==='sentences')
 let tasks=[],models={},rows=[],a,b,lang,run=null,config={},redoes=0
 const current=()=>tasks[rows.length]
 function setup(xr=false){
   if(!$('listSeed').reportValidity())return
   a=$('sideA').value;b=$('sideB').value;lang=$('copyLang').value
   if(a===b){say('pairWarn','Choose different layouts for A and B.');return}
   if(xr && (!sentences||![a,b].includes('Original')||![a,b].includes('Bridge'))){
     say('pairWarn','Choose Original and Bridge for the Quest trial.');return
   }
   say('pairWarn','')
   const tables={DATA,ORDER,WIDE,ADAPTED}
   models={[a]:model(a,lang,tables),[b]:model(b,lang,tables)}
   config={version:'desktop-pairs-1',a,b,lang,list:+$('listSeed').value,first:$('leadAB').value,sameRank:$('rankMatch').value==='same',pairs:+$('pairCount').value}
   if(sentences){
     config.version='desktop-sentences-1'
     config.sameRank=false
     config.custom=!!$('customAB').value.trim()
     if(config.custom)config.list=null
     try{tasks=sentenceBlocks(config,$('customAB').value)}
     catch(e){say('pairWarn',e.message);return}
     config.pairs=tasks.length/2-1
   }else tasks=blocks(models[a],models[b],lang,config.first==='B',config.pairs,config.list,config.sameRank)
   rows=[];redoes=0
   if(xr){
     config.version='webxr-sentences-1'
     launchXR()
     return
   }
   show(false,true,false);$('steps').max=tasks.length;nextWord()
 }
 async function launchXR(){
   const resume=rows.length>0
   function warn(message){
     say(resume?'xrNotice':'pairWarn',message)
   }
   if(!window.isSecureContext||!navigator.xr){
     warn('Open the public Lab in Quest Browser over HTTPS with hand tracking enabled. Desktop trials still work here.')
     return
   }
   const button=$(resume?'resumeAB':'enterAB')
   $('readyAB').disabled=button.disabled=true
   warn('Allow VR and hand tracking in Quest Browser.')
   let session,ended=false
   const restore=()=>{
     if(ended)return
     ended=true
     $('readyAB').disabled=button.disabled=false
     if(rows.length===tasks.length){finish();return}
     if(rows.length){
       show(false,false,false)
       visible('xrPaused',true)
       say('xrNotice',rows.length+' of '+tasks.length+' attempts saved in this tab. Resume to restart the unfinished sentence.')
     }else{
       show(true,false,false)
       say('pairWarn','VR ended before the first warm-up was complete. You can try again.')
     }
   }
   const problem=message=>say(rows.length?'xrNotice':'pairWarn',message)
   try{
     session=await TwinEngine.requestHandsSession(navigator.xr)
     show(false,false,false)
     visible('xrPaused',true)
     say('xrNotice','Follow the prompts in your headset.')
     $('resumeAB').disabled=$('endXR').disabled=true
     const state=TwinEngine.createTrial({tasks,models,lang,rows,interrupted:()=>redoes++})
     await TwinEngine.beginXR(session,state,()=>{
       $('resumeAB').disabled=$('endXR').disabled=false
       restore()
     },problem)
   }catch(error){
     if(session)await session.end().catch(()=>{})
     $('resumeAB').disabled=$('endXR').disabled=false
     restore()
     problem('Could not start VR. Open in Quest Browser, enable hand tracking and allow headset access. '+error.message)
   }
 }
 on('enterAB',()=>setup(true))
 on('resumeAB',launchXR)
 on('endXR',finish)
 function nextWord(info=''){
   run=null
   if(!current())return finish()
   const t=current(),m=models[t.name]
   $('steps').value=rows.length
   say('pairTitle',(lang==='sv'?'SV':'EN')+' · '+(t.name===a?'A':'B')+' / '+t.name+' · '+(rows.length+1)+' of '+tasks.length)
   say('kindAB',t.pair?(sentences?'Sentence pair ':'Word pair ')+t.pair+' of '+config.pairs:'Warm-up · unscored')
   say('copyAB','');say('promptAB','Ready?');say('enteredAB','');say('infoAB',info||'Timing starts on reveal.')
   visible('beginAB',true);visible('undoAB',false)
   $('suggestAB').replaceChildren()
   $('inputsAB').replaceChildren()
   for(let i of [0,4,1,5,2,6,3,7]){
    const el=document.createElement('button');el.className=i<4?'left':'right';el.dataset.group=i
    const cap=document.createElement('span');cap.textContent=marks[i]
    el.append(cap,m.keys[i].toUpperCase());el.onclick=()=>key(i,'screen')
    el.disabled=true
    $('inputsAB').append(el)
   }
   $('beginAB').focus({preventScroll:true})
   $('liveAB').scrollIntoView({block:'nearest'})
 }
 function begin(){
   const t=current()
   if(!t||run)return
   visible('beginAB',false);visible('undoAB',true)
   say('promptAB',t.word)
   for(const el of $('inputsAB').children)el.disabled=false
   run=sentences?startSentence(t,lang,tick()):{start:tick(),seq:'',actions:0,left:0,right:0,misses:0,undo:0,confusion:[],sources:new Set()}
   render()
 }
 function render(){
   const t=current(),m=models[t.name]
   if(sentences)return sentenceView(run,m,t,key)
   for(const el of $('inputsAB').children)el.classList.toggle('glow',!t.pair&&+el.dataset.group===+m.encode(t.word)[run.seq.length])
   say('enteredAB',Array.from(run.seq,n=>marks[+n]).join('  ')+'  '+Array.from({length:Math.max(0,t.word.length-run.seq.length)},()=>'·').join('  '))
   $('suggestAB').replaceChildren()
   const words=m.predict(run.seq)
   words.forEach((v,i)=>{
    const el=document.createElement('button')
    el.textContent=(i+1)+'  '+v;el.onclick=()=>key(8+i,'screen')
    $('suggestAB').append(el)
   })
   say('infoAB',run.seq.length>=t.word.length&&!words.includes(t.word)?'Check your groups. Use Backspace or Undo.':words.includes(t.word)?'Choose the matching word.':t.pair?'One group per letter.':'The next group is marked in gold.')
 }
 function key(n,source){
   if(!run)return
   const t=current(),m=models[t.name]
   if(sentences){
     const now=tick(),misses=run.misses
     if(sentenceInput(run,m,n,source,now)){
       rows.push(finishTrial(t,run,now-run.start,rows.length+1))
       nextWord('Saved. Reveal the next sentence when ready.')
     }else{
       render()
       if(run.misses>misses)say('infoAB','Try again. '+$('infoAB').textContent)
     }
     return
   }
   run.actions++;run.sources.add(source)
   if(n<8){
    if(run.seq.length>=t.word.length+3){say('infoAB','Use Undo to return to the word.');return}
    const expected=m.encode(t.word)[run.seq.length]
    if(expected!=null&&+expected!==n)run.confusion.push({letter:t.word[run.seq.length],actual:n,expected:+expected})
    if(n<4)run.left++;else run.right++
    run.seq+=n
   }else if(n===11){
    run.undo++;run.seq=run.seq.slice(0,-1)
   }else{
    if(m.predict(run.seq)[n-8]!==t.word){run.misses++;say('infoAB','That prediction does not match. Try again.');return}
    run.choice=n-8
    rows.push(finishTrial(t,run,tick()-run.start,rows.length+1))
    nextWord(t.pair?'Saved. Reveal the next word when ready.':'Warm-up complete for '+t.name+'.')
    return
   }
   render()
 }
 function cancel(){if(run){redoes++;nextWord('Interrupted. Reveal the same prompt for a fresh attempt.')}}
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 document.querySelectorAll('nav button').forEach(el=>el.addEventListener('click',()=>{
  if(el.dataset.tab!=='pairs')cancel()
  else if(!$('setPair').hidden)$('copyLang').value=language
 },true))
 window.addEventListener('keydown',e=>{
  if($('pairs').hidden||!run||e.ctrlKey||e.altKey||e.metaKey)return
  let n=code.indexOf(e.code)
  if(sentences){
    if(e.code==='Backspace')n='undo'
    else if(e.code==='Space')n='space'
    else if(e.key==='Enter')n='spell'
    else if(/^[1-5,.?!]$/.test(e.key))n=e.key
    if(n===-1)return
    e.preventDefault();if(!e.repeat)key(n,'keys')
    return
  }
  if(e.code==='Backspace')n=11
  if(e.code==='Space')n=8
  if(e.key==='1'||e.key==='2'||e.key==='3')n=7+Number(e.key)
  if(n<0)return
  e.preventDefault();if(!e.repeat)key(n,'keys')
 })
 function table(id,arr){
   $(id).replaceChildren()
   for(const row of arr){const tr=document.createElement('tr');for(const v of row){const cell=document.createElement('td');cell.textContent=v;tr.append(cell)}$(id).append(tr)}
 }
 function finish(){
   visible('xrPaused',false)
   run=null
   if(!rows.length){show(true,false,false);return}
   show(false,false,true)
   const {pairs,per,delta,second,diffs,firstA,firstB}=summary(rows,a,b)
   say('measuredAB',pairs+' complete '+(pairs===1?'pair':'pairs')+' · '+lang.toUpperCase()+(config.version==='webxr-sentences-1'?' · Quest hands':''))
   say('statsAB',!pairs?'Finish both attempts of a pair to compare.':(delta===0?'The paired median difference was zero.':(delta>0?a:b)+' took '+Math.abs(delta)+' ms less per '+(sentences?'sentence':'word')+' by paired median.')+' Second attempt minus first, across layouts, '+(second>0?'+':'')+second+' ms.')
   say('unitAB',sentences?'Sentence':'Word')
   say('rankAB',sentences?'Spelled':'Rank')
   say('retriedAB',sentences?'Retried sentences':'Retried words')
   visible('coverageAB',sentences&&pairs)
   if(sentences&&pairs){
     table('fallbackAB',per.map(r=>[r.name,r.spelled+' / '+r.tokens,(100*r.fallbackRate).toFixed(1)+'%',r.lettersSpelled,r.firstChoices]))
     say('missingAB',per.map(r=>{
       const missed=rows.filter(x=>x.name===r.name&&x.pair&&x.pair<=pairs).flatMap(x=>x.words.filter(w=>w.spelled).map(w=>w.word))
       return r.name+' needed spelling for '+(missed.length?missed.join(', '):'no words')+'.'
     }).join(' '))
   }
   table('pairedAB',pairs?per.map(x=>[x.name,x.ms,x.wpm.toFixed(1),x.actions,x.corrected,x.left+' / '+x.right]):[])
   table('eachAB',rows.map(r=>[r.pair||'Warm-up',r.word,r.name,r.ms,sentences?r.spelled:r.rank,r.undo,r.misses,r.source]))
   const chart=$('diffAB');chart.replaceChildren()
   if(pairs){
    const scale=Math.max(1,...diffs.map(d=>Math.abs(d.delta)))
    const title=document.createElement('p')
    title.textContent='Paired times · '+a+' faster to the left, '+b+' faster to the right.'
    chart.append(title)
    for(const d of diffs){
     const row=document.createElement('div')
     row.className='pairDiff'
     const guide=document.createElement('span'),bar=document.createElement('i'),detail=document.createElement('small')
     bar.style.width=49*Math.abs(d.delta)/scale+'%'
     bar.style[d.delta>0?'right':'left']='50%'
     bar.style.background=d.delta>0?tint[0]:tint[1]
     guide.append(bar)
     detail.textContent=d.delta===0?'Tie':(d.delta>0?a:b)+' · '+Math.abs(d.delta)+' ms'
     row.append(d.word,guide,detail)
     chart.append(row)
    }
    const note=document.createElement('p')
    const fmt=v=>v==null?'—':(v>0?'+':'')+v+' ms'
    note.className='caption'
    note.textContent='Median B minus A when A came first '+fmt(firstA)+'. When B came first '+fmt(firstB)+'. A sign change can indicate an order effect.'+(sentences?'':' The intended word changed prediction rank in '+diffs.filter(d=>d.rankA!==d.rankB).length+' of '+pairs+' pairs.')
    chart.append(note)
   }
   const missed=[]
   for(const r of rows.filter(r=>r.pair&&r.pair<=pairs))for(const e of r.confusion){
     const key=r.name+e.letter
     let m=missed.find(p=>p.key===key)
     if(!m){m={...e,key,name:r.name,count:0};missed.push(m)}
     m.count++
   }
   missed.sort((x,y)=>y.count-x.count)
   const item=missed[0]
   const mixed=new Set(rows.map(r=>r.source)).size>1||rows.some(r=>r.source==='mixed')
   say('adviceAB',(mixed?'Input methods varied. Repeat with one method. ':'')+(item?item.name+' · The letter '+item.letter.toUpperCase()+' went to a different group '+item.count+(item.count===1?' time. Its key is ':' times. Its key is ')+marks[item.expected]+'.':'For another comparison, reverse the starting order and change the list number.')+' Interrupted attempts excluded · '+redoes+'.')
   visible('drillAB',!!item);$('practiceAB').replaceChildren()
   let d=0
   function drill(){
    const box=$('practiceAB'),x=missed[d]
    if(!x){box.textContent='Review complete. Scores unchanged.';visible('drillAB',true);d=0;return}
    box.textContent=x.name+' · Find '+x.letter.toUpperCase()+'  '
    marks.forEach((v,i)=>{
      const el=document.createElement('button')
      el.textContent=v
      el.onclick=()=>{if(i===x.expected){d++;drill()}else{el.disabled=true;el.textContent=marks[i]+' · '+models[x.name].keys[i].toUpperCase()}}
      box.append(el)
    })
   }
   on('drillAB',()=>{visible('drillAB',false);drill()})
   $('dataAB').scrollIntoView({block:'nearest'})
 }
 function download(json){
   const fields=['order','pair','word','name','ms','wpm','actions','left','right','undo','misses','rank','source']
   if(sentences)fields.splice(fields.indexOf('rank'),1,'tokens','spelled','fallbackRate','lettersSpelled','firstChoices','spelledWords','scored')
   const csvRow=r=>{
     const row=sentences?{...r,spelledWords:r.words.filter(w=>w.spelled).map(w=>w.word).join(' '),scored:r.pair>0&&rows.some(other=>other.pair===r.pair&&other.name!==r.name)}:r
     return [lang,config.list,config.first,config.sameRank,...fields.map(f=>row[f])].map(v=>typeof v==='string'&&v.includes(',')?'"'+v+'"':v).join(',')
   }
   const data=json?JSON.stringify({config,interrupted:redoes,rows,results:summary(rows,a,b)},null,2):['language,list,first,same_rank,'+fields.join(','),...rows.map(csvRow)].join('\r\n')
   const el=document.createElement('a');el.download='TwinT9-'+lang+'-'+a+'-'+b+'-'+(config.version==='webxr-sentences-1'?'vr-':'')+(sentences?'sentences-':'')+(config.list??'custom')+(json?'.json':'.csv')
   el.href=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/csv'}))
   el.click();setTimeout(()=>URL.revokeObjectURL(el.href),5000)
 }
 on('readyAB',()=>setup());on('beginAB',begin);on('undoAB',()=>key(sentences?'undo':11,'screen'));on('stopPair',finish)
 on('csvAB',()=>download(false));on('jsonAB',()=>download(true))
 on('resetAB',()=>{tasks=[];rows=[];models={};show(true,false,false);$('leadAB').value=config.first==='A'?'B':'A';$('sideA').focus()})
 for(const selector of ['en','sv'])$(selector).addEventListener('click',()=>{if(!$('setPair').hidden)$('copyLang').value=selector})
 if(sentences||location.hash==='#pairs')tab('pairs')
})()
