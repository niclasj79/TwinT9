// Shared setup, timing, interruption and results remain in pairs-ui.
import {sentenceStep} from './sentences.js'
export function sentenceView(run,m,task,press) {
  const {token,bare,groups,mode,options,exact}=sentenceStep(run,m)
  const prompt=$('promptAB'),buttons=$('suggestAB')
  prompt.replaceChildren()
  run.tokens.forEach((t,i)=>{
    const part=document.createElement(t===token?'strong':'span')
    part.textContent=t.label+t.mark
    if(i)prompt.append(' ')
    prompt.append(part)
  })
  const completed=run.words.map(w=>w.word+w.mark).join(' ')
  $('copyAB').textContent=completed+(completed?' ':'')+(run.punctuation?token.label:run.letters??'')+'▏'
  $('enteredAB').textContent=mode==='groups' ? [...run.seq].map(i=>['A','W','D','S','←','↑','→','↓'][i]).join(' ')+' · '+run.seq.length+' / '+groups.length
    : mode==='letter' ? 'Letter '+(run.letters.length+1)+' of '+bare.length : ''
  for(const el of $('inputsAB').children){
    el.disabled=mode!=='groups'
    el.classList.toggle('glow',!task.pair && mode==='groups' && +el.dataset.group===+groups[run.seq.length])
  }
  buttons.replaceChildren()
  function option(label,key){
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>press(key,'screen')
    buttons.append(button)
  }
  let info
  if(mode==='mark'){
    option(token.mark,token.mark)
    info='Enter the punctuation mark.'
  }else if(mode==='spell'){
    option('Spell · Enter','spell')
    info='No matching prediction. Spell each letter.'
  }else if(mode==='accept'){
    option('Accept · Space','space')
    info='Confirm the spelling.'
  }else{
    options.forEach((v,i)=>option((i+1)+'  '+v,String(i+1)))
    info=mode==='letter'?'Pick the next letter by number.':exact?'Pick the matching word.':
      run.seq.length===groups.length?'Check your groups. Use Backspace or Undo.':
      task.pair?'One group per letter.':'The next group is marked in gold.'
  }
  $('infoAB').textContent=info
}
