;(()=>{
 const routes={
 sv:[['Sista tåget','hej åsa hej olle'],['Till Tungelsta','vi åker hem i natt'],['Guld i gräset','en liten fågel ser en glimt av sol'],['Ö för ö','åk över ån och hämta blåbär på ön'],['Trollsländan','en sexbent vän med vingar av tunna glas'],['Hela alfabetet','abcdefghijklmnopqrstuvwxyzåäö']],
 en:[['Night train','you and me'],['Back home','we go home at dusk'],['Sunlight','one little bird sees a flash of gold'],['River lights','a silver river winds around the island'],['Dragonfly','six legs and two pairs of wings made of glass'],['Across the alphabet','abcdefghijklmnopqrstuvwxyz']]
 }
 const box=$('flight'),codes=['KeyA','KeyW','KeyD','KeyS','ArrowLeft','ArrowUp','ArrowRight','ArrowDown']
 let v=variant,L=language,taught=true,state=null,points=[],held=new Map(),best={}
 const tr=(en,sv)=>L==='sv'?sv:en,esc=v=>String(v).replace(/[&<>"']/g,q=>'&#'+q.charCodeAt(0)+';')
 const grp=()=>DATA.schemes[v].map(g=>L==='sv'?g:g.replace(/[åäö]/g,'')),locate=c=>grp().findIndex(s=>s.includes(c)),dir=i=>(i<4?tr('Left','Vänster'):tr('Right','Höger'))+' · '+tr(['west','north','east','south'],['väst','norr','öst','söder'])[i%4]
 const ticket=i=>v+L+i+(taught?'g':'f')
 try{best=JSON.parse(localStorage.getItem('thumb-flight-v3'))||{}}catch{}
 function startScreen(){
  state=null;held.clear();box.classList.remove('active')
  const rows=routes[L]
  box.innerHTML='<div class="kicker">'+tr('Practice · eight directions','Övning · åtta riktningar')+'</div><h1 class="flightTitle">'+tr('Flight school for thumbs','Flygskola för tummarna')+'</h1><p>'+tr('One gesture per letter. Swipe from the centre of either wheel, or tap a group. Spaces are automatic. This exercise isolates directional memory before trying prediction or VR.','En gest per bokstav. Svep från mitten av ett hjul eller tryck på en bokstavsgrupp. Mellanslag läggs till automatiskt. Öva in riktningarna före ordval eller VR.')+'</p><div class="row"><select id="stickV" aria-label="Layout">'+names.map(k=>'<option '+(k===v?'selected':'')+'>'+k+'</option>').join('')+'</select><button id="support3">'+tr('Guidance ','Vägledning ')+(taught?tr('on','på'):tr('off','av'))+'</button><button id="fLang">'+tr('På svenska','In English')+'</button></div><div id="ticket">'+rows.map(([t,s],i)=>'<button data-trip="'+i+'"><b>'+t+'</b><span>'+s.replaceAll(' ','').length+tr(' gestures',' gester')+'</span><em>'+(best[ticket(i)]?tr('Best ','Bäst ')+Number(best[ticket(i)])+' %':tr('Start','Starta'))+'</em></button>').join('')+'</div><div class="fBox"><h2>'+tr('Choose your phrase','Välj en egen fras')+'</h2><p>'+tr('Use letters and spaces. Custom phrases stay in this tab.','Använd bokstäver och mellanslag. Din fras stannar i fliken.')+'</p><form class="row" id="write3"><input id="ownLine" maxlength="70" required aria-label="'+tr('Your phrase','Din fras')+'" placeholder="'+tr('e.g. midnight train','till exempel snö över stan')+'"><button>'+tr('Try it','Prova')+'</button></form><div role="status" id="not3"></div></div>'
  $('stickV').onchange=e=>{v=e.target.value;variant=v;view();startScreen()}
  $('support3').onclick=()=>{taught=!taught;startScreen()}
  $('fLang').onclick=()=>$((L==='en'?'sv':'en')).click()
  box.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>begin(+b.dataset.trip,rows[+b.dataset.trip][1]))
  $('write3').onsubmit=e=>{e.preventDefault();const w=$('ownLine').value.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');if(!w||[...w].some(q=>q!==' '&&locate(q)<0)){$('not3').textContent=tr('Use the English alphabet and spaces.','Använd svenska bokstäver och mellanslag.');return}begin(-1,w)}
 }
 function begin(i,phrase){
  held.clear()
  const plan=phrase.replaceAll(' ','').split('')
  state={i,phrase,plan,done:0,wrong:0,misses:{},tries:[],streak:0,longest:0,pulse:false}
  box.classList.add('active')
  box.innerHTML='<div class="fBox fplay"><div class="row top"><b>'+v+' · '+(i>=0?routes[L][i][0]:tr('Practice','Övning'))+'</b><button id="flightExit">'+tr('Exit','Avsluta')+'</button></div><div class="track3">'+plan.map(()=>'<i></i>').join('')+'</div><div id="promptFlight"></div><div id="hint3" class="message3" role="status"></div><div id="belt3">'+[0,1].map(j=>'<div class="stick3" data-hand="'+j+'">'+grp().slice(j*4,j*4+4).map((w,k)=>'<button data-group3="'+(4*j+k)+'" aria-label="'+dir(4*j+k)+' '+w+'">'+w.toUpperCase()+'<span>'+(['A','W','D','S','W','N','E','S'][j*4+k])+'</span></button>').join('')+'<div class="hub3">'+(j?tr('R','H'):tr('L','V'))+'</div></div>').join('')+'</div><div class="message3" id="count3"></div><details><summary>'+tr('Controls','Så styr du')+'</summary><p>'+tr('Swipe at least 14 pixels in a cardinal direction, or tap the letters. A W D S control the left wheel. The arrow keys control the right. The highlighted letter advances when you enter its group.','Svep minst 14 pixlar i ett väderstreck eller tryck på bokstäverna. A W D S styr det vänstra hjulet. Piltangenterna styr det högra. Den markerade bokstaven går vidare när du väljer rätt grupp.')+'</p></details></div>'
  $('flightExit').onclick=startScreen
  for(const s of box.querySelectorAll('[data-hand]')){
   s.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();s.setPointerCapture(e.pointerId);held.set(e.pointerId,{x:e.clientX,y:e.clientY,k:e.target.closest('button')?.dataset.group3})}
   s.onpointercancel=s.onlostpointercapture=e=>held.delete(e.pointerId)
   s.onpointerup=e=>{
    const f=held.get(e.pointerId);if(!f)return
    held.delete(e.pointerId)
    let dx=e.clientX-f.x,dy=e.clientY-f.y
    if(Math.hypot(dx,dy)>=14)input(+s.dataset.hand*4+(Math.abs(dx)>Math.abs(dy)?(dx>0?2:0):(dy>0?3:1)))
    else if(f.k!==undefined)input(+f.k)
   }
   for(const b of s.querySelectorAll('button'))b.onclick=e=>{if(e.detail===0)input(+b.dataset.group3)}
  }
  refresh(false);box.scrollIntoView({block:'start'})
 }
 function refresh(showError){
  let s=state,k=0
  $('promptFlight').innerHTML=s.phrase.split('').map(c=>{if(c===' ')return ' ';let n=k++;return n<s.done?'<b>'+c+'</b>':n===s.done?'<mark>'+c+'</mark>':c}).join('')
  let d=locate(s.plan[s.done])
  box.querySelectorAll('[data-group3]').forEach(b=>b.classList.toggle('hotkey',(taught||showError)&&+b.dataset.group3===d))
  $('hint3').textContent=(showError?tr('Try again · ','Försök igen · '):'')+(taught||showError?dir(d)+' · '+grp()[d].toUpperCase():tr('Find the next group','Hitta nästa grupp'))
  $('count3').textContent=s.done+' / '+s.plan.length+' · '+s.streak+tr(' in a row',' i rad')
 }
 function input(k){
  let s=state;if(!s||box.hidden)return
  const c=s.plan[s.done],d=locate(c)
  s.tries.push({k,d})
  if(k!==d){s.wrong++;s.misses[c]=(s.misses[c]||0)+1;s.streak=0;refresh(true);return}
  $('flight').querySelectorAll('.track3 i')[s.done].className='ok'
  s.done++;s.streak++;s.longest=Math.max(s.longest,s.streak)
  if(s.done===s.plan.length)end(s);else refresh(false)
 }
 function end(s){
  state=null;held.clear();box.classList.remove('active')
  const score=Math.round(100*s.done/s.tries.length),lost=Object.keys(s.misses).sort((a,b)=>s.misses[b]-s.misses[a])
  if(s.i>=0){best[ticket(s.i)]=Math.max(score,+best[ticket(s.i)]||0);try{localStorage.setItem('thumb-flight-v3',JSON.stringify(best))}catch{}}
  box.innerHTML='<div class="fBox"><div class="kicker">'+v+' · '+(taught?tr('Guided','Med hjälp'):tr('Independent','Utan hjälp'))+'</div><h1 class="flightTitle">'+score+tr('% hits',' % rätt')+'</h1><p>'+s.done+' / '+s.tries.length+tr(' group choices · longest clean streak ',' gruppval · längsta obrutna serie ')+s.longest+'</p><div class="row">'+(lost.length?'<button id="fix3">'+tr('Practise the misses','Öva på missarna')+'</button>':'')+'<button id="repeat3">'+tr('Repeat','En gång till')+'</button><button id="exit3">'+tr('All routes','Alla banor')+'</button></div><div id="errList">'+grp().map((g,j)=>{let r=s.tries.filter(t=>t.d===j);return '<p><b>'+g.toUpperCase()+'</b><span>'+r.filter(t=>t.k===j).length+' / '+r.length+'</span></p>'}).join('')+'</div><a href="?build='+v+'&lang='+L+'">'+tr('Open the full keyboard','Öppna hela tangentbordet')+'</a></div>'
  $('repeat3').onclick=()=>begin(s.i,s.phrase);$('exit3').onclick=startScreen
  if(lost.length)$('fix3').onclick=()=>begin(-1,[lost.join(''),[...lost].reverse().join(''),lost.join('')].join(' '))
  box.scrollIntoView({block:'start'})
 }
 document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{held.clear();state=null;if(b.dataset.tab==='flight'){v=variant;L=language;startScreen()}}))
 $('thumbStart').onclick=()=>document.querySelector('[data-tab="flight"]').click()
 for(let x of ['sv','en'])$(x).addEventListener('click',()=>{if(!box.hidden){L=x;startScreen()}})
 window.addEventListener('keydown',e=>{if(!state||box.hidden||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;let k=codes.indexOf(e.code);if(k>=0){e.preventDefault();input(k)}})
 function flightRoute(){if(location.hash==='#flight'&&box.hidden)$('thumbStart').click()}
 window.addEventListener('hashchange',flightRoute)
 flightRoute()
})();
