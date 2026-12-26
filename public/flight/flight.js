import {groups,keys,routes,target,parse,direction,begin,choose,complete,retry} from './model.js'

const el = id => document.getElementById(id)
const pads = document.querySelectorAll('.pad')
const held = new Map()
const buttons = []
let lang = new URLSearchParams(location.search).get('lang')==='sv' ? 'sv' : 'en'
let guided = true, game, route = -1
const t = (en,sv) => lang==='en'?en:sv
const label = i => i>=8 ? t('Point','Peka')+' · '+groups[i] :
  (i<4?t('Left','Vänster'):t('Right','Höger'))+' '+['←','↑','→','↓'][i%4]+' · '+groups[i]
function view(id) {
  held.clear()
  for (const section of ['menu','play','results']) el(section).hidden = section!==id
  el('lang').hidden = id!=='menu'
  window.scrollTo(0,0)
}
const key = i => 'twint9.flight.1.'+lang+'.'+guided+'.'+i
function best(i) {
  try {return Number(localStorage.getItem(key(i)))||0} catch {return 0}
}
function menu() {
  game = null
  view('menu')
  document.documentElement.lang = lang
  el('lang').textContent = t('Svenska','English')
  el('intro').textContent = t('On-screen practice · two thumbs','Öva på skärmen · två tummar')
  el('about').textContent = t('Swipe on either pad or tap a group for the highlighted letter. Spaces advance automatically. Try again without hints when you know the way.',
    'Svep på ett hjul eller tryck på gruppen med den markerade bokstaven. Mellanslag läggs till automatiskt. Prova utan stöd när du hittar rätt.')
  el('guide').textContent = guided?t('Hints on','Med stöd'):t('Hints off','Utan stöd')
  el('guide').setAttribute('aria-pressed',String(guided))
  el('routes').replaceChildren()
  routes[lang].forEach((phrase,i)=>{
    const b = document.createElement('button')
    const n = document.createElement('small')
    n.textContent = t('Route ','Bana ')+(i+1)
    const s = document.createElement('span')
    s.textContent = best(i)?t('Best ','Bäst ')+best(i)+'%':t('Start','Starta')
    b.append(n,i===5?t('Alphabet','Alfabetet'):phrase,s)
    b.onclick = ()=>start(phrase,i)
    el('routes').append(b)
  })
  el('warning').textContent = ''
  el('custom').textContent = t('Your own phrase','Egen fras')
  el('start').textContent = t('Practise','Öva')
  el('privacy').textContent = t('Only best scores for preset routes are saved on this browser. Custom phrases stay in this tab.','Bara bästa resultat på färdiga banor sparas i webbläsaren. Egna fraser stannar i fliken.')
}
el('lang').onclick = ()=>{lang=lang==='sv'?'en':'sv';menu()}
el('guide').onclick = ()=>{guided=!guided;menu()}
document.querySelector('form').onsubmit = e=>{
  e.preventDefault()
  const phrase = parse(el('phrase').value,lang)
  if(!phrase) {
    el('warning').textContent = t('Use English letters, commas and spaces.','Använd svenska bokstäver, kommatecken och mellanslag.')
    return
  }
  el('phrase').value=''
  start(phrase,-1)
}

groups.forEach((g,i)=>{
  const b = document.createElement('button')
  b.textContent = g
  if(i<8) {
    const hint = document.createElement('span')
    hint.textContent = ['A','W','D','S','←','↑','→','↓'][i]
    b.append(hint)
    pads[i>>2].append(b)
    // Pointer input is handled on release. Keep native keyboard and AT activation.
    b.onclick = e=>{if(e.detail===0) input(i)}
  } else {
    el('point').append(b)
    b.onclick = ()=>input(i)
  }
  buttons.push(b)
})
pads.forEach((pad,hand)=>{
  pad.append(document.createElement('strong'))
  pad.onpointerdown = e=>{
    if(e.button!==0) return
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    held.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.target.closest('button')})
  }
  pad.onpointercancel = pad.onlostpointercapture = e=>held.delete(e.pointerId)
  pad.onpointerup = e=>{
    const from = held.get(e.pointerId)
    if(!from) return
    held.delete(e.pointerId)
    const move = direction(e.clientX-from.x,e.clientY-from.y)
    if(move!==null) input(hand*4+move)
    else if(from.button) input(buttons.indexOf(from.button))
  }
})
window.addEventListener('blur',()=>held.clear())
window.addEventListener('keydown',e=>{
  if(!game || el('play').hidden || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
  if(e.key==='Escape') return menu()
  const i = keys.indexOf(e.key.toLowerCase())
  if(i<0 || (i>8 && lang==='en')) return
  e.preventDefault()
  if(!e.repeat) input(i)
})
function start(text,i) {
  route=i
  game=begin(text)
  view('play')
  el('exit').textContent=t('Exit','Avsluta')
  el('controls').textContent=t('WASD on the left, arrows on the right. Tap the separate keys below to practise pointing.','WASD till vänster, piltangenter till höger. Tryck på de separata knapparna nedan för att öva på att peka.')
  pads[0].lastChild.textContent=t('L','V')
  pads[1].lastChild.textContent=t('R','H')
  buttons.forEach((b,j)=>{b.hidden=j>8 && lang==='en';b.setAttribute('aria-label',label(j))})
  refresh(false)
  el('prompt').focus()
}
function refresh(error) {
  const {text,index,hits,run}=game
  const letter=text[index], wanted=target(letter), show=guided||error
  el('past').textContent=text.slice(0,index)
  document.querySelector('mark').textContent=letter
  el('rest').textContent=text.slice(index+1)
  el('count').textContent=hits+' / '+text.replaceAll(' ','').length+' · '+run+t(' in a row',' i rad')
  document.querySelector('progress').value=index/text.length
  buttons.forEach((b,i)=>b.classList.toggle('hot',show && i===wanted))
  el('hint').textContent=letter.toUpperCase()+' · '+(error?t('Try again · ','Försök igen · '):'')+(show?label(wanted):t('Find the group','Hitta gruppen'))
}
function input(i) {
  if(!game||el('play').hidden) return
  const correct=choose(game,i)
  if(!complete(game)) return refresh(!correct)
  view('results')
  const score=Math.round(100*game.hits/game.attempts)
  if(route>=0 && score>best(route)) try{localStorage.setItem(key(route),String(score))}catch{}
  el('finish').textContent=t('Group accuracy','Träffsäkerhet')
  el('score').textContent=score+'%'
  el('stats').textContent=game.hits+' / '+game.attempts+t(' correct · longest streak ',' rätt · längsta svit ')+game.longest
  el('misses').textContent=[...game.misses].map(([letter,n])=>letter.toUpperCase()+' × '+n).join(' · ')
  el('fix').hidden=!game.misses.size
  el('fix').textContent=t('Practise misses','Öva på missarna')
  el('again').textContent=t('Again','Igen')
  el('next').textContent=t('Next route','Nästa bana')
  el('next').hidden=route<0||route===routes[lang].length-1
  el('home').textContent=t('All routes','Alla banor')
  el('score').focus()
}
el('home').onclick=el('exit').onclick=menu
el('fix').onclick=()=>start(retry(game),-1)
el('next').onclick=()=>start(routes[lang][route+1],route+1)
el('again').onclick=()=>start(game.text,route)
menu()
