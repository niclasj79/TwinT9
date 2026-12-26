import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = name => JSON.parse(readFileSync(new URL('../contracts/' + name + '.json', import.meta.url), 'utf8'))
const { typing, pinch, pointing, alphabets, quest } = load('gestures')
const examples = load('examples')

test('Quest inputs keep the four swipes, side tap, click and menu separate', () => {
  const gestures = Object.fromEntries(typing.map(t => [t.gesture, [t.button, t.arrow, t.left, t.right]]))
  assert.equal(typing.length, 5)
  assert.deepEqual(gestures, {
    'swipe-left': [5, '←', '2', '6'],
    'swipe-right': [6, '→', '4', '8'],
    'swipe-forward': [7, '↑', '3', '7'],
    'swipe-backward': [8, '↓', '5', '9'],
    'tap-thumb': [9, '●', 'confirmSpace', 'backspace']
  })
  assert.equal(quest.reservedMenuIndex, 4)
  assert.equal(pointing.button, 0)
  assert.equal(pointing.gesture, 'index-pinch')
  assert.deepEqual([pinch.button, pinch.gesture, pinch.left, pinch.right], [0, 'index-pinch', 'mark', 'word'])
  // A step of 3 degrees was too fine for a wrist. Starting must take more than one step.
  assert.ok(pinch.turn.stepDegrees >= 10 && pinch.turn.startDegrees > pinch.turn.stepDegrees)
  assert.ok(pinch.turn.startDegrees + 3 * pinch.turn.stepDegrees <= 45, 'the last mark stays within easy reach')
  assert.deepEqual(pinch.marks, ['.', ',', '?', '!'])
  // Outward, a relaxed wrist reaches about 80 degrees. The rarest symbols lie last.
  assert.equal(pinch.symbols.join(''), "'-/()_=")
  assert.ok(pinch.turn.startDegrees + 6 * pinch.turn.outwardStepDegrees <= 55)
  assert.deepEqual(pointing.modes, ['ABC', '123', '?!#'])
  for (const target of ['mode', 'suggestion', 'spell', 'close']) {
    assert.ok(pointing.targets.includes(target))
  }
})

test('while spelling, letters lie clockwise from the left like the groups, and only the left hand has a fifth', () => {
  const { spelling } = load('gestures')
  assert.deepEqual(spelling.buttons.slice(0, 4), ['←', '↑', '→', '↓'].map(arrow => typing.find(t => t.arrow === arrow).button))
  assert.equal(spelling.buttons[4], 9)
  // The right tap stays free to take a letter back.
  for (const alphabet of Object.values(alphabets)) for (const t of typing.filter(t => t.button !== 9)) {
    assert.ok(alphabet[t.left].length <= 5 && alphabet[t.right].length <= 4)
  }
})

test('letters run clockwise from the left, A–L on the left hand and M–Z on the right', () => {
  const clockwise = ['←', '↑', '→', '↓'].map(arrow => typing.find(t => t.arrow === arrow))
  const order = lang => ['left', 'right'].map(hand => clockwise.map(t => alphabets[lang][t[hand]]).join(' '))
  assert.deepEqual(order('en'), ['ABC DEF GHI JKL', 'MNO PQRS TUV WXYZ'])
  assert.deepEqual(order('sv'), ['ABCÅÄ DEF GHI JKL', 'MNOÖ PQRS TUV WXYZ'])
})

const steps = new Map(typing.flatMap(t => [['L' + t.arrow, t.left], ['R' + t.arrow, t.right]]))
for (const example of examples) {
  const { word, tokens, lang } = example
  test(lang + ' • ' + word + ' • one swipe per letter', () => {
    const alphabet = alphabets[lang]
    const chars = [...word.normalize('NFC').toLocaleUpperCase(lang)]
    assert.equal(example.steps.length, chars.length)
    assert.equal(tokens.length, chars.length)
    for (const [i, char] of chars.entries()) {
      const token = steps.get(example.steps[i])
      assert.equal(token, tokens[i])
      assert.ok(alphabet[token].includes(char), example.steps[i] + ' must reach ' + char)
    }
  })
}

test('the prediction test includes a genuine ambiguity and the Swedish transition path', () => {
  const words = Object.fromEntries(examples.map(x => [x.word, x.tokens]))
  assert.equal(words.good, '4663')
  assert.equal(words.home, words.good)
  assert.equal(words.Hej, '435')
  assert.equal(words.Åsa, '272')
  assert.equal(words.räksmörgås, '7257667427')
})
