import englishBooks from './english-books.json' with { type: 'json' }
import flex from './swedish-flex.json' with { type: 'json' }
import map from '../contracts/gestures.json' with { type: 'json' }
import { names } from './names.ts'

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
    far bar bär mor mör for superhjälte`,
  en: `hello good home gone hood help held hell world there here hand how are you today
    my name is please yes no the there that then thank thanks can could have your great
    amazing testing test type typing quick brown fox jump jumps over lazy dog time now
    find me give send text see we love I like a to and in of it if what this morning
    evening try again come back more all be well will day happy night new year phone
    ready for one two three go get hi from welcome right left near nice screen want
    friend Sweden lake star sky light play water way tea coffee some superhero`
}
// The ranked lists come from books and news, which put ii before hi, ml before ok and
// hel before hej. Lift only these everyday words, whose rivals are rarely wanted.
const everyday={sv:['hej'],en:['hi','ok']}
// People write names far more often than books do. Rank them like the 3000th word, which moves
// almost no everyday word. Some names are also common words, so those stay as they are.
const NAME_RANK=3000, alsoWords={sv:['axel','ben','dan','hans','matt','max','per','tom'],en:['per']}
const people=(lang:Language)=>names.filter(name=>!alsoWords[lang].includes(name.toLowerCase()))
// The word list has no apostrophes. These are typed by their letters alone, so I and M give I’m.
const short=`I'm don't it's that's can't you're I've I'll didn't doesn't isn't wasn't won't wouldn't couldn't
    shouldn't haven't hasn't hadn't aren't weren't we're they're we'll you'll they'll he's she's there's what's
    let's who's here's I'd you'd he'd we'd they'd we've you've they've`.split(/\s+/), SHORT_RANK=100
// Rarer than side, and about as common as hell.
const rarer="she'll he'll she'd it'll that'll where's how's when's ain't o'clock".split(' '), RARER_RANK=2500
/** What can follow an apostrophe. */
const endings=['s','t','m','re','ll','ve','d']
const bare=(word:string)=>word.replaceAll("'",'')
/** The start of a word, up to its nth letter. */
const upTo=(word:string,n:number)=>{let at=0;for(;at<word.length&&n>0;at++)if(word[at]!=="'")n--;return word.slice(0,at)}
type Entry={word:string,upper:string}
const starter=(lang:Language)=>[...new Set([...people(lang),...words[lang].split(/\s+/)])]
const keyMaps=Object.fromEntries((['sv','en'] as const).map(lang=>[
  lang,new Map(Object.entries(map.alphabets[lang]).flatMap(([key,letters])=>[...letters].map(letter=>[letter,key] as const)))
])) as Record<Language,Map<string,string>>
const keyFor=(char:string,lang:Language)=>keyMaps[lang].get(char.toUpperCase())??char.toUpperCase()
const indexes:Partial<Record<Language,Map<string,Entry[]>>>={}
function candidates(tokens:string[],lang:Language){
  let index=indexes[lang]
  if(!index){
    index=indexes[lang]=new Map()
    const originals=[...starter(lang),...(lang==='en'?[...short,...rarer]:[])], caseMap=new Map(originals.map(word=>[word.toLowerCase(),word]))
    const list=lang==='en'?englishBooks:flex, called=people(lang).map(name=>name.toLowerCase())
    const lower=(words:string[])=>lang==='en'?words.map(word=>word.toLowerCase()):[]
    const ranked=new Set([...everyday[lang],...list.slice(0,SHORT_RANK),...lower(short),...list.slice(SHORT_RANK,RARER_RANK),...lower(rarer),
      ...list.slice(RARER_RANK,NAME_RANK),...called,...list.slice(NAME_RANK),...caseMap.keys()])
    for(const lower of ranked){
      const word=caseMap.get(lower)??lower, upper=bare(word).toUpperCase()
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
export type State = Pick<Composer,'text'|'tokens'|'swiped'|'autoSpace'|'spelling'|'pick'|'revision'|'undo'>
/** The last choice of the right ring: pick the letters of this word one by one. */
export const SPELL = 'Spell…'
/** While spelling, letters lie clockwise from the left, the way the groups do. The tap is the fifth. */
const clockwise = map.spelling.buttons
export const marks = map.pinch.marks
/** All that the left ring holds: marks inward, symbols outward. */
export const signs = [...marks,...map.pinch.symbols]
/** How a sign joins the text. `auto` says that the text ends with a space that Accept or a mark added. */
export function attach(text:string, char:string, auto=false):{text:string,auto:boolean} {
  const closes=/^[,.:;?!)]$/.test(char), joins=/^['/_]$/.test(char)
  if ((closes || joins) && auto) text=text.slice(0,-1)
  if (char==='(' && /[^\s(]$/.test(text)) text+=' '
  // A dash or an equals sign joins the letters it follows. After a space, it gets one on both sides.
  const space=closes || (/^[-=]$/.test(char) && /\s$/.test(text))
  return {text:text+char+(space?' ':''),auto:space}
}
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
  /** The groups this word was swiped with, so that a picked letter can be taken back. */
  swiped: Token[] = []
  /** Words spelled before, the latest first. They come before every other match. */
  own: string[] = []
  onLearn: (own:string[])=>void = ()=>{}
  /** The word chosen by clicking. Null shows the best match so far. */
  pick: number|null = null
  revision = 0
  /** The state before the last accepted step. Any later edit makes it stale. */
  undo?: {revision:number,to:State}

  save(): State {
    const {text,swiped,autoSpace,spelling,pick,revision,undo}=this
    return {text,tokens:[...this.tokens],swiped,autoSpace,spelling,pick,revision,undo}
  }
  restore(state: State) { Object.assign(this,state) }
  /** Undo a step that was never meant, as if it had not happened. */
  takeBack(state: State) {
    const revision = this.revision+1, still = <T extends {revision:number}>(v?:T) => v && v.revision === state.revision ? {...v,revision} : v
    this.restore({...state,tokens:[...state.tokens],revision,undo:still(state.undo)})
  }
  clear() {
    this.text = ''
    this.tokens = []
    this.swiped = []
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
  get groups() { return this.tokens.map(t => group(t,this.language)) }
  get spellIndex() { return this.tokens.findIndex(ambiguous) }
  get spellingOptions() { return [...(this.groups[this.spellIndex] ?? '')] }
  /** While spelling: the hand that swiped this group, and the letter at each of its buttons. */
  get picker(): {side:Side,letters:Record<number,string>}|undefined {
    const token = this.tokens[this.spellIndex], side = this.spelling ? sides.find(h => map.typing.some(t => t[h] === token)) : undefined
    return side && {side,letters:Object.fromEntries(this.spellingOptions.map((letter,i) => [clockwise[i],letter]))}
  }
  /** Start to pick the letters of this word. */
  spell(): boolean {
    if (this.spellIndex === -1) return false
    if (this.swiped.length !== this.tokens.length) this.swiped = [...this.tokens]
    this.spelling = true
    this.pick = null
    this.revision++
    return true
  }
  /** Remember a word that no list knows, exactly as it was written. */
  learn(word: string) {
    this.own = [word,...this.own.filter(w => w.toLowerCase() !== word.toLowerCase())].slice(0,500)
    this.revision++
    this.onLearn(this.own)
  }
  get startSentence() { return /(?:^|[.!?])\s*['(]*$/.test(this.text) }
  private matchCache?:{signature:string,matches:string[]}
  get matches():string[]{
    const groups=this.groups
    if(!groups.length)return []
    const sentence=this.startSentence
    // Include actual state as forgiving Sprint can restore an earlier revision.
    const signature=[this.language,this.revision,sentence,...this.tokens].join(':')
    if(this.matchCache?.signature===signature)return this.matchCache.matches
    const exact:string[]=[], longer:string[]=[], after=/\p{L}'$/u.test(this.text)?endings:[]
    for(const {word,upper} of [...[...after,...this.own].map(word=>({word,upper:bare(word).toUpperCase()})),...candidates(this.tokens,this.language)]){
      if(upper.length<groups.length||!groups.every((g,i)=>g.includes(upper[i])))continue
      const bucket=upper.length===groups.length?exact:longer, form=sentence?capitalize(word):word
      if(bucket.length<3&&!bucket.some(w=>w.toLowerCase()===word.toLowerCase()))bucket.push(form)
      if(exact.length===3&&longer.length===3)break
    }
    let matches=[...exact,...longer].slice(0,3)
    if(this.spellIndex===-1){
      // Every letter is known. Only the capital is open, and an unknown word is most often a name.
      const literal=this.tokens.join(''), capital=capitalize(literal), form=exact[0]??capital
      matches=sentence?[form]:[...new Set([form,form===literal?capital:literal])]
    }
    this.matchCache={signature,matches}
    return matches
  }
  get exact() {
    const first = this.matches[0]
    return first && bare(first).length === this.tokens.length ? first : ''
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
      if (match) return upTo(match,this.tokens.length)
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
    if (this.swiped.length !== this.tokens.length) this.swiped = [...this.tokens]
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
    if (this.swiped.length && this.swiped.length === this.tokens.length) {
      // One step back while spelling: reopen the last letter, or stop if none was picked.
      const at = this.tokens.length-1-[...this.tokens].reverse().findIndex(t => !ambiguous(t))
      this.spelling = at < this.tokens.length
      if (this.spelling) this.tokens[at] = this.swiped[at]
      else this.swiped = []
      this.revision++
      return
    }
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
      this.spell()
      return false
    }
    // Spelled by hand and in no list, or listed without its capital.
    if (this.tokens.length && this.spellIndex === -1 && !this.listed(word)) this.learn(word)
    this.text += word + (space ? ' ' : '')
    this.autoSpace = space && !!word
    this.tokens = []
    this.swiped = []
    this.spelling = false
    this.pick = null
    this.undo = {revision:++this.revision,to:before}
    return true
  }
  private listed(word: string) {
    const same = this.startSentence ? (w:string) => capitalize(w) === word : (w:string) => w === word
    return this.own.some(same) || candidates(this.tokens,this.language).some(e => same(e.word))
  }
  private before(): State { return {...this.save(),undo:undefined} }
  mark(char: string): boolean {
    const before = this.before(), auto = this.autoSpace && !this.tokens.length
    if (!this.commit(false)) return false
    const joined = attach(this.text,char,auto)
    this.text = joined.text
    this.autoSpace = joined.auto
    this.undo = {revision:++this.revision,to:before}
    return true
  }
}
