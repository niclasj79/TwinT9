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
    'swipe-left': [5, '←', '4', '8'],
    'swipe-right': [6, '→', '5', '6'],
    'swipe-forward': [7, '↑', '2', '3'],
    'swipe-backward': [8, '↓', '7', '9'],
    'tap-thumb': [9, '●', 'confirmSpace', 'backspace']
  })
  assert.equal(quest.reservedMenuIndex, 4)
  assert.equal(pointing.button, 0)
  assert.equal(pointing.gesture, 'index-pinch')
  assert.deepEqual(pointing.quickCharacters, [',', 'å', 'ä', 'ö'])
  assert.deepEqual(pointing.modes, ['ABC', '123', '?!#', 'ÅÄÖ'])
  for (const target of ['mode', 'suggestion', 'quickCharacter', 'close']) {
    assert.ok(pointing.targets.includes(target))
  }
})

test('all eight digits are reachable and each local letter occurs exactly once', () => {
  const digits = typing.filter(t => t.button !== 9).flatMap(t => [t.left, t.right]).sort()
  assert.equal(digits.join(''), '23456789')
  for (const lang of ['en', 'sv']) {
    const alphabet = alphabets[lang]
    assert.deepEqual(Object.keys(alphabet).sort(), digits)
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' + (lang === 'sv' ? 'ÅÄÖ' : '')
    assert.deepEqual([...Object.values(alphabet).join('')].sort(), [...letters].sort())
  }
  assert.equal(alphabets.sv['2'], 'ABCÅÄ')
  assert.equal(alphabets.sv['6'], 'MNOÖ')
})

const steps = new Map(typing.flatMap(t => [['L' + t.arrow, t.left], ['R' + t.arrow, t.right]]))
for (const example of examples) {
  const { word, digits, lang } = example
  test(lang + ' • ' + word + ' • one direct swipe per letter', () => {
    const alphabet = alphabets[lang]
    const chars = [...word.normalize('NFC').toLocaleUpperCase(lang)]
    assert.equal(example.steps.length, chars.length)
    assert.equal(digits.length, chars.length)
    for (const [i, char] of chars.entries()) {
      const digit = steps.get(example.steps[i])
      assert.equal(digit, digits[i])
      assert.ok(alphabet[digit].includes(char), example.steps[i] + ' must reach ' + char)
    }
  })
}

test('the prediction test includes a genuine ambiguity and the Swedish transition path', () => {
  const words = Object.fromEntries(examples.map(x => [x.word, x.digits]))
  assert.equal(words.good, '4663')
  assert.equal(words.home, words.good)
  assert.equal(words.Hej, '435')
  assert.equal(words.Åsa, '272')
  assert.equal(words.räksmörgås, '7257667427')
})
