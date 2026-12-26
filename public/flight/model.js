// The public keyboard uses separate pointer targets for punctuation and Å Ä Ö.
// Keep the two pads in west, north, east, south order. Tests check the contract.
export const groups = ['GHI','ABC','JKL','PQRS','TUV','DEF','MNO','WXYZ',',','Å','Ä','Ö']
export const keys = ['a','w','d','s','arrowleft','arrowup','arrowright','arrowdown',',','å','ä','ö']
export const routes = {
  en: ['hello', 'good morning', 'two thumbs', 'follow the river home',
       'a quick brown fox jumps over the lazy dog', 'abcdefghijklmnopqrstuvwxyz'],
  sv: ['hej', 'hej, åsa', 'vi åker hem', 'ät blåbär på ön',
       'en räksmörgås med ägg', 'abcdefghijklmnopqrstuvwxyzåäö']
}
export function target(letter) {
  return groups.findIndex(g => g.includes(letter.toUpperCase()))
}
export function parse(text, lang) {
  const clean = text.normalize('NFC').trim().toLowerCase().replace(/\s+/gu,' ')
  const valid = lang === 'sv' ? /^[a-zåäö, ]+$/ : /^[a-z, ]+$/
  if (!valid.test(clean) || clean.length > 70 || !/[a-zåäö]/.test(clean)) return null
  return clean
}
export function direction(dx,dy) {
  if (Math.hypot(dx,dy)<14) return null
  return Math.abs(dx)>Math.abs(dy) ? (dx>0?2:0) : (dy>0?3:1)
}
export function begin(text) {
  return {text, index:0, attempts:0, hits:0, run:0, longest:0, misses:new Map()}
}
export const complete = game => game.index === game.text.length
export function choose(game,group) {
  if (complete(game) || !Number.isInteger(group) || !groups[group]) return
  const letter = game.text[game.index]
  game.attempts++
  if (group !== target(letter)) {
    game.misses.set(letter,(game.misses.get(letter)||0)+1)
    game.run=0
    return false
  }
  game.hits++
  game.longest=Math.max(game.longest,++game.run)
  game.index++
  while(game.text[game.index]===' ') game.index++
  return true
}
export function retry(game) {
  const letters=[...game.misses.keys()].sort((a,b)=>game.misses.get(b)-game.misses.get(a))
  return letters.length ? [letters.join(''),[...letters].reverse().join(''),letters.join('')].join(' ') : ''
}
