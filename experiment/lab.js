const $=s=>document.getElementById(s),names=Object.keys(DATA.schemes)
const p=(a,b)=> (100*a/(b||1)).toFixed(2)+'%',tick=()=>performance.now()
if(location.protocol==='file:')$('offline').hidden=true
else $('keyboardHome').href='../'
let language=LANG,variant='OrbitPlus',mode='external',playing=false
const captions={Original:'Standard pinch-cycle. The book and forum word lists set the order.',Motion:'Only the swipe assignments change. This keeps the original prediction collisions.',Frequency:'The same groups and vocabulary. The order follows wordfreq.',Orbit:'Groups optimized for both languages, with new rankings and the original vocabulary.',OrbitRank:'The Orbit letter groups with the original ranking. Isolates layout effects.',Bridge:'Larger vocabulary. Familiar groups. Try this first if you already know the keyboard.',OrbitPlus:'Larger vocabulary and new groups. Best first-choice recall on both test sets. The learning cost is unknown.'}
for(const a of names)$('choice').add(new Option(a,a))
const group=()=>DATA.schemes[variant].map(g=>(language==='en'?g.replace(/[åäö]/g,''):g).toUpperCase())
const stats=()=>DATA.data[language][mode], fields=z=>[p(z.top1,z.words),p(z.top3,z.words),p(z.spell,z.words),p(z.ambiguous,z.words),p(z.left,z.actions),p(z.same,z.within),p(z.repeat,z.letters-z.words),p(z.reversal,z.letters-z.words),(z.actions/z.words).toFixed(3)]
function view(){
 $('choice').value=variant
 for(const l of ['en','sv'])$(l).setAttribute('aria-pressed',String(l===language))
 const r=stats(), n=r[variant], b=r.Original
 $('rows').innerHTML=names.map(a=>'<tr data-build="'+a+'" class="'+(a==variant?'sel':'')+'"><td>'+a+'</td>'+fields(r[a]).map(m=>'<td>'+m+'</td>').join('')+'</tr>').join('')
 $('rows').querySelectorAll('tr').forEach(t=>t.onclick=()=>{variant=t.dataset.build;view()})
 $('word').textContent=variant
 $('sample').textContent=n.words.toLocaleString('en-US')+' '+(language==='sv'?'SV':'EN')+' TOKENS'
 $('metrics').innerHTML=[['First choice','top1','words'],['Available in top three','top3','words'],['Left-hand actions','left','actions'],['Consecutive same hand','same','within']].map(([label,a,d])=>'<div class="metric"><div class="row top"><span>'+label+'</span><b>'+p(n[a],n[d])+'</b></div><div class="track"><span style="width:'+p(n[a],n[d])+'"></span><i style="left:'+p(b[a],b[d])+'"></i></div></div>').join('')
 $('hint').textContent=captions[variant]
 let diff=(100*n.top1/n.words-100*b.top1/b.words).toFixed(2)
 $('figures').textContent=(mode==='external'?language==='sv'?'UD Swedish Talbanken. ':'UD English EWT. ':'One million wordfreq draws. Development model only. ')+variant+' vs Original, first-choice change '+(diff>0?'+':'')+diff+' pp'+(mode==='external'?' (95% sentence-bootstrap interval '+DATA.data[language].ci[variant].map(m=>m.toFixed(2)).join(' to ')+').':'.')
 $('launch').href='?build='+variant+'&lang='+language
 $('record').href=$('launch').href+'&trace=1'
 $('subtitle').textContent=language==='sv'?'Sju tangentbord. Prova ett ord och se hur arbetet fördelas mellan händerna. Välj Open keyboard för att skriva själv.':'Seven playable keyboards. Try a word, see where the work goes and test the strongest alternative on your own hands.'
 runWord(false)
}
$('choice').onchange=e=>{variant=e.target.value;view()};$('dataset').onchange=e=>{mode=e.target.value;view()}
for(const l of ['en','sv'])$(l).onclick=()=>{language=l;$('phrase').value=l==='sv'?'räksmörgås':'home';view()}
$('download').onclick=()=>{let a=document.createElement('a');a.download='TwinT9-'+language+'-'+mode+'.csv';a.href=URL.createObjectURL(new Blob([['variant,first,top3,spell,ambiguous,left,same,repeat,reverse,actionsPerWord',...names.map(n=>[n,...fields(stats()[n])].join(','))].join('\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
const tint=['#78efd4','#cfb5ff']
let animation
function wheels(hot=-1){
 const c=$('dial').getContext('2d'),g=group()
 c.clearRect(0,0,1000,430);c.textAlign='center';c.textBaseline='middle'
 for(let i=0;i<2;i++){
  const x=246+508*i,y=214
  for(let k=0;k<4;k++){
   let a=(k-2)*Math.PI/2,step=i*4+k,lit=hot===step
   c.beginPath();c.arc(x,y,198,a-.754,a+.754);c.arc(x,y,78,a+.754,a-.754,true);c.closePath()
   c.fillStyle=lit?tint[i]:tint[i]+'14';c.fill();c.strokeStyle=tint[i]+'60';c.lineWidth=2;c.stroke()
   c.font='700 '+(g[step].length>4?27:33)+'px DM';c.fillStyle=lit?'#081927':tint[i];c.fillText(g[step],x+Math.cos(a)*139,y+Math.sin(a)*133,103)
  }
  c.fillStyle=tint[i];c.font='600 35px DM';c.fillText(i?'⌫':'✓',x,y)
 }
}
function runWord(anim=true){
 clearInterval(animation);let t=$('phrase').value.trim().toLowerCase().replaceAll('’',"'"),g=group(),key=c=>g.findIndex(a=>a.includes(c.toUpperCase()))
 const seq=Array.from(t.replaceAll("'",''),key),msg=$('outcome')
 wheels()
 if(!seq.length||seq.includes(-1)){msg.textContent='Enter one word using the selected alphabet.';return}
 const list=['Original','Motion','OrbitRank'].includes(variant)?ORDER:['Bridge','OrbitPlus'].includes(variant)?WIDE:ADAPTED
 let words=[],i=0
 for(const v of list[language]){
  const m=v.replaceAll("'",'')
  if(m.length===seq.length&&seq.every((a,j)=>key(m[j])===a)){words.push(v);if(words.length===3)break}
 }
 const done=()=>{wheels();msg.textContent=(words.length?words.join('  /  '):'No exact matches')+'   ·   '+(words.includes(t)?'choice '+(words.indexOf(t)+1):'use Spell')+'   ·   '+seq.length+' swipes'}
 if(!anim){done();return}
 function frame(){if(i>=seq.length){done();clearInterval(animation);return}let z=seq[i++];wheels(z);msg.textContent=seq.slice(0,i).map(k=>(k<4?'L':'R')+'←↑→↓'[k%4]).join('  ·  ')}
 frame();animation=setInterval(frame,420)
}
$('play').onclick=()=>runWord();$('phrase').onkeydown=e=>{if(e.key==='Enter')runWord()};$('phrase').oninput=()=>runWord(false)
function tab(n){for(const k of ['bench','replay','paper','pairs','flight'])$(k).hidden=k!==n;document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===n)));if(n!=='replay')pause()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab))
let trace,start,end,pos,idx,last=0,evt=-1,shown=-2,columns,frameAt,canvas
const problem=e=>['dropped','refused','taken back','late swipe','short pinch','tracking lost'].includes(e.kind)
const at=(r,key)=>r[columns[key]], fmt=x=>Number.isFinite(x)?x.toFixed(2):'—'
function pause(){playing=false;$('toggle').textContent='Play'}
function setup(t,title){
 pause()
 if(t.format!=='twint9-trace'||t.version!==3||!Array.isArray(t.modes)||!Array.isArray(t.columns)||!Array.isArray(t.frames)||!t.frames.length||t.frames.length>85000||!Array.isArray(t.events)||t.events.length>30000)throw Error('Use an unmodified TwinT9 trace version 3.')
 const c=Object.fromEntries(t.columns.map((k,i)=>[k,i]))
 if(['t','dt','cpu','left.mode','right.mode','left.turn','right.turn'].some(k=>!(k in c))||t.frames.some((r,i)=>!Array.isArray(r)||r.length!==t.columns.length||!Number.isFinite(r[c.t])||r.some(x=>x!==null&&!Number.isFinite(x))||i&&r[c.t]<t.frames[i-1][c.t])||t.events.some(e=>!e||!Number.isFinite(e.t)||typeof e.kind!=='string'||typeof e.detail!=='string'))throw Error('Invalid frame or event fields.')
 trace=t;columns=c;start=t.frames[0][c.t];end=t.frames.at(-1)[c.t];if(end<=start)end=start+1
 const first=start
 let lost=[]
 for(let i=1;i<t.frames.length;i++)for(const side of ['left','right'])if(t.modes[at(t.frames[i],side+'.mode')]==='lost'&&t.modes[at(t.frames[i-1],side+'.mode')]!=='lost')lost.push({side,kind:'tracking lost',detail:'',t:at(t.frames[i],'t')})
 const es=t.events.filter(e=>e.t>=first-.5&&e.t<=end+.5);t.events=es.concat(lost).sort((a,b)=>a.t-b.t)
 $('traceName').textContent=title+'  ·  '+t.frames.length+' frames  ·  '+t.events.length+' events including loss transitions'
 $('pointer').max=end-start
 const spans=t.frames.map(r=>at(r,'dt')).filter(Number.isFinite).sort((a,b)=>a-b)
 $('timing').textContent='p95 frame  '+fmt(spans[Math.floor(spans.length*.95)])+' ms'
 $('error').textContent='';shown=-2
 canvas=document.createElement('canvas');canvas.width=1150;canvas.height=385;let ctx=canvas.getContext('2d')
 for(const [j,key] of ['left.turn','right.turn','dt'].entries()){
  const y=76+j*110;ctx.strokeStyle='#304761';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1150,y);ctx.stroke()
  if(j<2){ctx.setLineDash([6,9]);for(let m of [-12,12]){ctx.beginPath();ctx.moveTo(0,y+m);ctx.lineTo(1150,y+m);ctx.stroke()}ctx.setLineDash([])}
  ctx.fillStyle=tint[j]||'#ffcb79';ctx.font='24px DM';ctx.fillText(['L   roll °','R   roll °','Δ   ms'][j],12,y-31)
  ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=3.5;ctx.beginPath()
  let prev=false
  for(let r of t.frames){let v=at(r,key);if(v==null){prev=false;continue}let xx=(at(r,'t')-start)/(end-start)*1150,yy=y-Math.max(-48,Math.min(v,48));if(!prev)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);prev=true}
  ctx.stroke()
 }
 for(let e of t.events){ctx.fillStyle=problem(e)?'#ff9868':tint[e.side==='left'?0:1];ctx.fillRect((e.t-start)/(end-start)*1148,321,4,problem(e)?51:23)}
 seek(start)
}
function findBefore(a,v,f){let l=0,h=a.length;while(l<h){let m=(l+h)>>1;if(f(a[m])<=v)l=m+1;else h=m}return l-1}
function seek(v){
 pos=Math.max(start,Math.min(v,end));$('pointer').value=pos-start
 idx=Math.max(0,findBefore(trace.frames,pos,r=>at(r,'t')));const r=trace.frames[idx]
 evt=findBefore(trace.events,pos+.01,e=>e.t)
 const x=(pos-start)/(end-start)*1147
 const ctx=$('tape').getContext('2d');ctx.clearRect(0,0,1150,385);ctx.drawImage(canvas,0,0);ctx.fillStyle='#fffbec';ctx.fillRect(x,0,3,382)
 $('clock').textContent=((pos-start)/1000).toFixed(2)+' s / '+((end-start)/1000).toFixed(2)+' s'
 $('pose').replaceChildren()
 for(const side of ['left','right']){
  const val=k=>at(r,side+'.'+k),a=document.createElement('div'),b=document.createElement('p');a.className='panelTitle '+side
  a.textContent=side+'   ·   '+String(trace.modes[val('mode')]||'—').slice(0,25)+'   '+fmt(val('turn'))+'°'
  b.className='caption';b.textContent='Facing '+fmt(val('facing'))+'   ·   Gap '+fmt(val('gap'))+'   ·   Buttons '+(val('buttons')??'—')
  $('pose').append(a,b)
 }
 const label=e=>((e.t-start)/1000).toFixed(2)+' s   '+String(e.side||'').slice(0,8)+'   '+e.kind.slice(0,40)+'   '+e.detail.slice(0,85)
 $('eventLane').textContent='Frame '+(idx+1)+'   ·   CPU '+fmt(at(r,'cpu'))+' ms   ·   '+(evt>=0?label(trace.events[evt]):'Before first event')
 if(shown!==evt){
  $('events').replaceChildren();shown=evt
  for(let j=Math.max(0,evt-2);j<Math.min(evt+70,trace.events.length);j++){
   const e=trace.events[j],b=document.createElement('button');b.textContent=label(e);b.className=(problem(e)?'flag ':'')+(j===evt?'now':'');b.onclick=()=>{pause();seek(e.t)};$('events').append(b)
  }
  $('events').scrollTop=0
 }
}
$('toggle').onclick=()=>{if(playing)return pause();if(pos>=end)seek(start);last=tick();playing=true;$('toggle').textContent='Pause'}
function animate(t){if(playing){seek(pos+(t-last)*Number($('rate').value));last=t;if(pos>=end)pause()}requestAnimationFrame(animate)}
$('pointer').oninput=e=>{pause();seek(start+Number(e.target.value))}
$('tape').onclick=e=>{pause();seek(start+(end-start)*e.offsetX/e.target.clientWidth)}
$('next').onclick=()=>{pause();seek(trace.events.find(e=>e.t>pos+.05)?.t??end)}
$('prev').onclick=()=>{pause();seek(trace.events.findLast(e=>e.t<pos-.05)?.t??start)}
$('loss').onclick=()=>{pause();const p=trace.events.filter(problem);if(p.length)seek((p.find(e=>e.t>pos+.05)||p[0]).t);else $('error').textContent='No flagged events in this trace.'}
$('load').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>50000000)throw Error('Maximum size 50 MB.');setup(JSON.parse(await f.text()),f.name)}catch(ex){$('error').textContent=ex.message}e.target.value=''}
$('demo').onclick=()=>setup(structuredClone(SAMPLE),'Synthetic example')
$('demo').onclick();view();animate(0)
/* FLIGHT_CODE */
if(location.hash==='#trace')tab('replay');if(location.hash==='#paper')tab('paper')
