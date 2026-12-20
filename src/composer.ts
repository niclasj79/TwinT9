import englishBooks from './english-books.json' with { type: 'json' }
import flex from './swedish-flex.json' with { type: 'json' }
import map from '../contracts/gestures.json' with { type: 'json' }

export type Language = 'sv' | 'en'
export type Side = 'left' | 'right'
export const sides: Side[] = ['left', 'right']
export const bindings = map
// Hand-picked words for the practice build. Order breaks ties within a rank.
// Keep proper names as written. Å, Ä and Ö are separate letters in Swedish.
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
    const teaching=['hej','åsa','år','smör','far','bar','mor','får','bär','mör','blåbär','räksmörgås']
    const ranked=new Set(lang==='en'?[...caseMap.keys(),...englishBooks]:[...teaching,...flex,...caseMap.keys()])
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
  revision = 0

  clear() {
    this.text = ''
    this.tokens = []
    this.autoSpace = this.spelling = false
    this.revision++
  }
  setLanguage(lang: Language) {
    this.language = lang
    this.spelling = false
    this.revision++
  }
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
  get draft() {
    if (!this.spelling) {
      const match = this.matches[0]
      if (match) return match.slice(0,this.tokens.length)
    }
    const mixed = this.tokens.map(t=>ambiguous(t)?'·':t).join('')
    return this.startSentence ? capitalize(mixed) : mixed
  }
  get display() { return this.text+this.draft }
  add(t: Token) {
    this.spelling = false
    this.tokens.push(t)
    this.revision++
  }
  resolve(letter:string) {
    if (!this.spelling || !this.spellingOptions.includes(letter)) return
    this.tokens[this.spellIndex] = letter.toLowerCase()
    this.spelling = this.spellIndex !== -1
    this.revision++
  }
  erase() {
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
    const word = chosen || this.exact
    if (this.tokens.length && !word) {
      this.spelling = true
      return false
    }
    this.text += word + (space ? ' ' : '')
    this.autoSpace = space && !!word
    this.tokens = []
    this.spelling = false
    this.revision++
    return true
  }
  mark(char: string): boolean {
    const trimSpace = this.autoSpace && !this.tokens.length && /^[,.:;?!]$/.test(char)
    if (!this.commit(false)) return false
    if (trimSpace) this.text = this.text.slice(0,-1)
    this.autoSpace = /^[,.:;?!]$/.test(char)
    this.text += char + (this.autoSpace ? ' ' : '')
    this.revision++
    return true
  }
}

export const lesson:readonly (readonly [Side,5|6|7|8|9,string]|readonly ['pointer',0,string])[] = [
  ['right',5,'H'], ['left',7,'e'], ['right',7,'j'], ['pointer',0,','],
  ['pointer',0,'Å'], ['left',6,'s'], ['left',5,'a'], ['left',9,'space']
] as const

export function progress(c:Composer):number {
  if(c.language !== 'sv') return -1
  const canBe = (word:string) => c.groups.length<=word.length &&
    c.groups.every((g,i)=>g.includes(word[i]))
  if(!c.text && canBe('HEJ')) return c.tokens.length
  if(c.text==='Hej ' && !c.tokens.length) return 3
  if(c.text==='Hej, ' && canBe('ÅSA')) return 4+c.tokens.length
  if(c.text.trim()==='Hej, Åsa' && !c.tokens.length) return 8
  return -1
}
