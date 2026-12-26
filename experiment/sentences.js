// Stress prompts, independent of both dictionaries. Each four-pair block
// samples everyday text, names and longer words. The spelling path is timed.
const promptSets = {
  en: [
    ['Can you come home?', 'The train is late.', 'We can meet at seven.'],
    ['Elvynne called me.', 'Is Nivaro here?', 'Tell Zorielle to wait.'],
    ['Turn off notifications.', 'We picked strawberries.', 'Two firefighters arrived.'],
    ['Did Miravel bring the tickets?', 'Solvian, please call back.', 'Ask Ylvena about the trip.']
  ],
  sv: [
    ['Kan du komma hem?', 'Vi ses vid sjön.', 'Jag är på väg.'],
    ['Ålvea ringde mig.', 'Är Sölvian här?', 'Hälsa på Yrvina.'],
    ['Jag har en födelsedagspresent.', 'Hon slog världsrekord.', 'Vi arbetar inom äldreomsorgen.'],
    ['Hämta cykelnyckeln åt Märvyn.', 'Örvida missade morgontåget.', 'Var ligger skärgårdsbåten?']
  ]
}

export function parseSentence(line, lang) {
  const text = line.normalize('NFC').trim().replace(/\s+/g,' ').replaceAll('’',"'")
  const pattern = lang === 'sv' ? /^[a-zåäö]+(?:'[a-zåäö]+)*[,?!.]?$/i : /^[a-z]+(?:'[a-z]+)*[,?!.]?$/i
  const parts = text.split(' ')
  if (text.length > 200 || parts.some(p => !pattern.test(p))) {
    throw Error('Use up to 200 characters per line. Use letters in the selected language, spaces, apostrophes inside words and . , ? ! after words.')
  }
  return parts.map(part => {
    const mark = part.match(/[,.?!]$/)?.[0] || ''
    const label = part.slice(0,part.length-mark.length)
    return {label, word:label.toLowerCase(), mark}
  })
}

export function sentenceBlocks({a,b,lang,list,first,pairs}, custom='') {
  let seed = list >>> 0
  function shuffle(items) {
    const copy = items.slice()
    for (let i=copy.length-1; i>0; i--) {
      seed = (Math.imul(1664525,seed)+1013904223)>>>0
      const j = seed % (i+1)
      ;[copy[i],copy[j]] = [copy[j],copy[i]]
    }
    return copy
  }
  const sets = promptSets[lang].map(shuffle)
  const lines = custom.trim() ? custom.trim().split(/\r?\n/).filter(s=>s.trim())
    : [0,1,2].flatMap(i=>shuffle(sets.map(set=>set[i]))).slice(0,pairs)
  if (lines.length > 12) throw Error('Use at most 12 sentences.')
  const warmup = lang==='sv' ? 'Hej Ålvi.' : 'Hi Zavi.'
  return [warmup,...lines].flatMap((line,pair)=>{
    const word = parseSentence(line,lang).map(t=>t.label+t.mark).join(' ')
    const reversed = (pair%2===0) !== (first==='B')
    return (reversed?[b,a]:[a,b]).map(name=>({name,word,pair}))
  })
}

export function startSentence(task,lang,start) {
  return {start, since:start, tokens:parseSentence(task.word,lang), words:[],
    seq:'', letters:null, punctuation:false, actions:0, left:0, right:0,
    misses:0, undo:0, confusion:[], sources:new Set()}
}

export function sentenceStep(run,m) {
  const token = run.tokens[run.words.length]
  const bare = token.word.replaceAll("'",'')
  const groups = m.encode(bare)
  const choices = m.predict(run.seq)
  const rank = choices.indexOf(token.word)+1
  const exact = groups===run.seq
  const mode = run.punctuation ? 'mark' : run.letters!==null ?
    (run.letters.length===bare.length?'accept':'letter') :
    exact && !rank ? 'spell' : 'groups'
  const options = mode==='letter' ? [...m.keys[groups[run.letters.length]]] : choices
  return {token,bare,groups,rank,exact,mode,options}
}

// Return true only on the last commit. Wrong choices, corrections and
// spelling are charged to the current token. No cross-trial learned words.
export function sentenceInput(run,m,key,source,now) {
  const {token,bare,groups,rank,exact,mode,options} = sentenceStep(run,m)
  run.sources.add(source)
  run.actions++
  if (key==='undo') {
    run.undo++
    if (run.punctuation) run.punctuation=false
    else if (run.letters!==null) run.letters=run.letters.length ? run.letters.slice(0,-1) : null
    else run.seq=run.seq.slice(0,-1)
    return false
  }
  if (mode==='groups' && typeof key==='number') {
    if (run.seq.length>=groups.length) { run.misses++; return false }
    const i=run.seq.length
    if (+groups[i]!==key) run.confusion.push({letter:bare[i],actual:key,expected:+groups[i]})
    if (key<4) run.left++
    else run.right++
    run.seq+=key
    return false
  }
  const index = key==='space' ? 0 : ['1','2','3','4','5'].indexOf(key)
  if (mode==='spell' && key==='spell') { run.letters=''; return false }
  if (mode==='letter' && key!=='space' && options[index]===bare[run.letters.length]) {
    run.letters+=options[index]
    return false
  }
  const accepted = (mode==='groups' && exact && rank && index===rank-1)
    || (mode==='accept' && key==='space')
  if (accepted && token.mark) { run.punctuation=true; return false }
  if (!accepted && !(mode==='mark' && key===token.mark)) { run.misses++; return false }
  const end = Math.round(now-run.start)
  run.words.push({word:token.label,mark:token.mark,rank:rank||null,spelled:!rank,
    lettersSpelled:run.letters?.length||0,ms:end-Math.round(run.since-run.start)})
  run.since=now
  run.seq=''
  run.letters=null
  run.punctuation=false
  return run.words.length===run.tokens.length
}

export function sentenceCounts(words) {
  const spelled = words.filter(w=>w.spelled).length
  return {tokens:words.length, spelled, fallbackRate:words.length ? spelled/words.length : null,
    lettersSpelled:words.reduce((n,w)=>n+w.lettersSpelled,0),
    firstChoices:words.filter(w=>w.rank===1).length}
}
