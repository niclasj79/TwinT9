import englishBooks from './english-books.json' with { type: 'json' }
import flex from './swedish-flex.json' with { type: 'json' }
import map from '../contracts/gestures.json' with { type: 'json' }

export type Language = 'sv' | 'en'
export type Side = 'left' | 'right'
export const sides: Side[] = ['left', 'right']
export const bindings = map
// Hand-picked words. They supply capitals for names and fill gaps in the ranked lists,
// but never outrank real word frequency.
const words = {
  sv: `hej hel helt heja hejsan Åsa Åse bra där är på smör blåbär räksmörgås kaffe fika
    hallå god morgon tack så mycket snälla hur mår du jag vi mig det för en ett äpple
    äta öga öl ö öppen köpa kör gärna fint kan vill möte och med ja nej nu hemma sedan
    ha här i av att som den inte har kommer till dig min din vän varmt välkommen Sverige
    Stockholm svenska skriva test världen vacker idag kväll ses snart grattis kram barn
    får hälsa också vad roligt tid när funkar prova normal hand vänster höger händer
    flyga tåg gå går jagar åka börja träna gott nytt år fredag helg dag smörgås
    Niclas Anna Kalle Lisa Johan Erik Sara Elsa fin solen snö vind stjärna sjö natt
    älskar älg glädje lycka då göra var lite bara oss vår plats skola hejda båt tackar
    far bar bär mor mör for`,
  en: `hello good home gone hood help held hell world there here hand how are you today
    my name is please yes no the there that then thank thanks can could have your great
    amazing testing test type typing quick brown fox jump jumps over lazy dog time now
    find me give send text see we love I like a to and in of it if what this morning
    evening try again come back more all be well will day happy night new year phone
    ready for one two three go get hi from welcome right left near nice screen want
    friend Sweden lake star sky light play water way tea coffee some`
}
// The ranked lists come from books and news, which put ii before hi, ml before ok and
// hel before hej. Lift only these everyday words, whose rivals are rarely wanted.
const everyday={sv:['hej'],en:['hi','ok']}
type Entry={word:string,upper:string}
const starter=(lang:Language)=>[...new Set(words[lang].split(/\s+/))]
const keyMaps=Object.fromEntries((['sv','en'] as const).map(lang=>[
  lang,new Map(Object.entries(map.alphabets[lang]).flatMap(([key,letters])=>[...letters].map(letter=>[letter,key] as const)))
])) as Record<Language,Map<string,string>>
const keyFor=(char:string,lang:Language)=>keyMaps[lang].get(char.toUpperCase())??char.toUpperCase()
const indexes:Partial<Record<Language,Map<string,Entry[]>>>={}
function candidates(tokens:string[],lang:Language){
  let index=indexes[lang]
  if(!index){
    index=indexes[lang]=new Map()
    const originals=starter(lang), caseMap=new Map(originals.map(word=>[word.toLowerCase(),word]))
    const ranked=new Set([...everyday[lang],...(lang==='en'?englishBooks:flex),...caseMap.keys()])
    for(const lower of ranked){
      const word=caseMap.get(lower)??lower, upper=word.toUpperCase()
      const entry={word,upper}, first=keyFor(upper[0],lang)
      for(const key of upper.length===1?[first]:[first,first+keyFor(upper[1],lang)]){
        const bucket=index.get(key)
        if(bucket)bucket.push(entry)
        else index.set(key,[entry])
      }
    }
  }
  return index.get(tokens.slice(0,2).map(t=>keyFor(t,lang)).join(''))??[]
}

type Token = string // A single T9 digit or an exact Unicode letter.
export type State = Pick<Composer,'text'|'tokens'|'autoSpace'|'spelling'|'pick'|'revision'|'undo'|'cycle'>
export const marks = map.pinch.marks
const group = (t: Token, lang: Language) =>
  (map.alphabets[lang] as Record<string,string>)[t] ?? t.toUpperCase()
const ambiguous = (t: Token) => /^[2-9]$/.test(t)
const capitalize = (s:string) => s.slice(0,1).toUpperCase()+s.slice(1)
const splitter = new Intl.Segmenter('sv', {granularity:'grapheme'})

export class Composer {
  language: Language = 'sv'
  text = ''
  tokens: Token[] = []
  autoSpace = false
  spelling = false
  /** The word chosen by clicking. Null shows the best match so far. */
  pick: number|null = null
  revision = 0
  /** The state before the last accepted step. Any later edit makes it stale. */
  undo?: {revision:number,to:State}
  /** The mark entered by the last click, which the next click replaces. */
  cycle?: {revision:number,index:number}

  save(): State {
    const {text,autoSpace,spelling,pick,revision,undo,cycle}=this
    return {text,tokens:[...this.tokens],autoSpace,spelling,pick,revision,undo,cycle}
  }
  restore(state: State) { Object.assign(this,state) }
  /** Undo a step that was never meant, as if it had not happened. */
  takeBack(state: State) {
    const revision = this.revision+1, still = <T extends {revision:number}>(v?:T) => v && v.revision === state.revision ? {...v,revision} : v
    this.restore({...state,tokens:[...state.tokens],revision,undo:still(state.undo),cycle:still(state.cycle)})
  }
  clear() {
    this.text = ''
    this.tokens = []
    this.autoSpace = this.spelling = false
    this.pick = null
    this.revision++
  }
  setLanguage(lang: Language) {
    this.language = lang
    this.spelling = false
    this.pick = null
    this.revision++
  }
  /** True while the next click on the marks would replace the one just entered. */
  get cycling() { return this.cycle?.revision === this.revision }
  get groups() { return this.tokens.map(t => group(t,this.language)) }
  get spellIndex() { return this.tokens.findIndex(ambiguous) }
  get spellingOptions() { return [...(this.groups[this.spellIndex] ?? '')] }
  get startSentence() { return !this.text.trim() || /[.!?]\s*$/.test(this.text) }
  private matchCache?:{signature:string,matches:string[]}
  get matches():string[]{
    const groups=this.groups
    if(!groups.length)return []
    const sentence=this.startSentence
    // Include actual state as forgiving Sprint can restore an earlier revision.
    const signature=[this.language,this.revision,sentence,...this.tokens].join(':')
    if(this.matchCache?.signature===signature)return this.matchCache.matches
    const exact:string[]=[], longer:string[]=[]
    for(const {word,upper} of candidates(this.tokens,this.language)){
      if(word.length<groups.length||!groups.every((g,i)=>g.includes(upper[i])))continue
      const bucket=word.length===groups.length?exact:longer
      if(bucket.length<3)bucket.push(sentence?capitalize(word):word)
      if(exact.length===3&&longer.length===3)break
    }
    const literal=this.tokens.join('')
    if(this.spellIndex===-1&&!exact.length)exact.push(sentence?capitalize(literal):literal)
    const matches=[...exact,...longer].slice(0,3)
    this.matchCache={signature,matches}
    return matches
  }
  get exact() {
    const first = this.matches[0]
    return first && first.length === this.tokens.length ? first : ''
  }
  /** The word that Accept commits. Always the same word the draft shows. */
  get shown() {
    if (this.spelling && this.spellIndex !== -1) return ''
    return this.pick === null ? this.exact : this.matches[this.pick] ?? ''
  }
  get draft() {
    if (!this.spelling) {
      if (this.pick !== null) return this.shown
      const match = this.matches[0]
      if (match) return match.slice(0,this.tokens.length)
    }
    const mixed = this.tokens.map(t=>ambiguous(t)?'·':t).join('')
    return this.startSentence ? capitalize(mixed) : mixed
  }
  get display() { return this.text+this.draft }
  add(t: Token) {
    this.spelling = false
    this.pick = null
    this.tokens.push(t)
    this.revision++
  }
  /** Show the next choice for this word. Nothing is committed. Only the page uses this. */
  nextWord(): boolean {
    const count = this.matches.length
    if (this.spelling || !count) return false
    const from = this.pick ?? (this.exact ? 0 : -1), to = (from+1)%count
    if (to === from) return false
    this.pick = to
    this.revision++
    return true
  }
  resolve(letter:string) {
    if (!this.spelling || !this.spellingOptions.includes(letter)) return
    this.tokens[this.spellIndex] = letter.toLowerCase()
    this.spelling = this.spellIndex !== -1
    this.revision++
  }
  // Directly after an accepted step, take that whole step back. A word reopens
  // with its groups and choice. Otherwise remove one group or one character.
  erase() {
    const last = this.undo
    if (last?.revision === this.revision) {
      this.restore({...last.to,tokens:[...last.to.tokens],revision:this.revision+1})
      return
    }
    this.pick = null
    if (this.tokens.length) {
      this.tokens.pop()
      if (this.spellIndex === -1) this.spelling = false
    } else {
      this.text = this.text.slice(0, [...splitter.segment(this.text)].at(-1)?.index ?? 0)
      this.autoSpace = false
    }
    this.revision++
  }
  // With no exact word, the draft stays intact for a deliberate literal choice.
  commit(space:boolean, chosen?:string): boolean {
    if (chosen && !this.matches.includes(chosen)) return false
    const word = chosen || this.shown, before = this.before()
    if (this.tokens.length && !word) {
      this.spelling = true
      return false
    }
    this.text += word + (space ? ' ' : '')
    this.autoSpace = space && !!word
    this.tokens = []
    this.spelling = false
    this.pick = null
    this.undo = {revision:++this.revision,to:before}
    return true
  }
  private before(): State { return {...this.save(),undo:undefined,cycle:undefined} }
  mark(char: string): boolean {
    const before = this.before(), trimSpace = this.autoSpace && !this.tokens.length && /^[,.:;?!]$/.test(char)
    if (!this.commit(false)) return false
    if (trimSpace) this.text = this.text.slice(0,-1)
    this.autoSpace = /^[,.:;?!]$/.test(char)
    this.text += char + (this.autoSpace ? ' ' : '')
    this.undo = {revision:++this.revision,to:before}
    return true
  }
  /** Enter the first mark, or replace the one the last click entered. Only the page uses this. */
  nextMark(): boolean {
    if (!this.cycling) {
      if (!this.display.trim() || !this.mark(marks[0])) return false
      this.cycle = {revision:this.revision,index:0}
      return true
    }
    const index = (this.cycle!.index+1)%marks.length
    this.text = this.text.slice(0,-2)+marks[index]+' '
    this.revision++
    this.cycle = {revision:this.revision,index}
    if (this.undo) this.undo = {...this.undo,revision:this.revision}
    return true
  }
}
