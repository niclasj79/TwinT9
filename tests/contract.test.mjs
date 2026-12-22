import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = name => JSON.parse(readFileSync(new URL('../contracts/' + name + '.json', import.meta.url), 'utf8'))
const { typing, pointing, alphabets, quest } = load('gestures')
const examples = load('examples')

test('Quest inputs keep the four swipes, side tap, click and menu separate', () => {
  const gestures = Object.fromEntries(typing.map(t => [t.gesture, [t.button, t.arrow, t.left, t.right]]))
  assert.equal(typing.length, 5)
  assert.deepEqual(gestures, {
    'swipe-left': [5, '←', '2', '4'],
    'swipe-right': [6, '→', '7', '9'],
    'swipe-forward': [7, '↑', '3', '5'],
    'swipe-backward': [8, '↓', '6', '8'],
    'tap-thumb': [9, '●', 'confirmSpace', 'backspace']
  })
  assert.equal(quest.reservedMenuIndex, 4)
  assert.equal(pointing.button, 0)
  assert.equal(pointing.gesture, 'index-pinch')
  assert.deepEqual(pointing.quickCharacters, [',', 'å', 'ä', 'ö'])
  assert.deepEqual(pointing.modes, ['ABC', '123', '?!#'])
  for (const target of ['mode', 'suggestion', 'quickCharacter', 'close']) {
    assert.ok(pointing.targets.includes(target))
  }
})

test('both languages keep the same eight swipe groups and three separate Swedish buttons', () => {
  const digits = typing.filter(t => t.button !== 9).flatMap(t => [t.left, t.right]).sort()
  assert.equal(digits.join(''), '23456789')
  for (const lang of ['en', 'sv']) {
    const alphabet = alphabets[lang]
    assert.deepEqual(Object.keys(alphabet).sort(), digits)
    assert.deepEqual(Object.values(alphabet), ['ABC','DEF','GHI','JKL','MNO','PQRS','TUVW','XYZ'])
    const letters = Object.values(alphabet).join('') + pointing.quickCharacters.slice(1).join('').toUpperCase()
    assert.equal(letters,'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ')
  }
})

const steps = new Map(typing.flatMap(t => [['L' + t.arrow, t.left], ['R' + t.arrow, t.right]]))
for (const char of pointing.quickCharacters.slice(1)) steps.set('P·'+char.toUpperCase(), char)
for (const example of examples) {
  const { word, tokens, lang } = example
  test(lang + ' • ' + word + ' • one swipe or individual pinch per letter', () => {
    const alphabet = alphabets[lang]
    const chars = [...word.normalize('NFC').toLocaleUpperCase(lang)]
    assert.equal(example.steps.length, chars.length)
    assert.equal(tokens.length, chars.length)
    for (const [i, char] of chars.entries()) {
      const token = steps.get(example.steps[i])
      assert.equal(token, tokens[i])
      if ('ÅÄÖ'.includes(char)) assert.equal(example.steps[i],'P·'+char)
      else assert.ok(alphabet[token].includes(char), example.steps[i] + ' must reach ' + char)
    }
  })
}

test('the prediction test includes a genuine ambiguity and the Swedish transition path', () => {
  const words = Object.fromEntries(examples.map(x => [x.word, x.tokens]))
  assert.equal(words.good, '4663')
  assert.equal(words.home, words.good)
  assert.equal(words.Hej, '435')
  assert.equal(words.Åsa, 'å72')
  assert.equal(words.räksmörgås, '7ä576ö74å7')
})
