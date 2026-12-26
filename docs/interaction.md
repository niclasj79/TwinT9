# How TwinT9 should feel

Keep your eyes on the sentence and your hands at rest. Thumb swipes enter letter groups, taps accept or delete, and a held pinch turns to a choice. Pointing is only for rare actions.

## Where things are in VR

The keyboard is one piece with three parts:

- **Two circles side by side**, one for each thumb, with the four letter groups of that hand. Each group lies in the direction of its swipe. The middle shows what a tap does now: ✓ accepts the word, ␣ adds a space, Aa picks the letters of a word nobody knows yet, ⌫ deletes. The label below shows what a held pinch offers.
- **The text on top.** From below: up to three choices and Spell, the letter groups entered for the current word, and two lines of text. The line in progress is always the lower one, close to the letters. Text starts at a fixed left edge. Centered text would shift every accepted word on each swipe. A practice sentence appears just above.
- **A line from each circle to its hand.** A swipe sends a spark along it.

The circles are always next to each other. A learner looks from one to the other for every letter, so that path must be short: 14° between the middles, where it was at least 31° with the text between them.

**In front, only when needed**, a panel for digits, symbols and settings. It appears while a palm is open, and for help and the result of the check. It is pinned about 1.1 m ahead. The other hand can go on typing at its circle.

The keyboard follows the hands, not the head:

- It hangs in the middle between the thumbs, level and facing the wearer. More than 33° below eye level it starts to float above the hands, and it never sinks lower than 37°.
- It keeps its shape and size when the hands move apart or together. Only the lines stretch. They fade when a thumb is at its circle.
- Movement under 3 mm is ignored, and small movement is followed slowly.
- When one hand is lost or points, the other one carries the keyboard. The circle of a lost hand is dimmed, and that of a pointing hand is hidden.
- While both rings are open, the circles move 5 cm further apart, because words need the space. Then they come back.

Accepted text is white. The current guess is softer and underlined in mint. A choice under a turned wrist takes the color of its hand. A recognized letter group lights up and moves outward.

The page without a headset shows the same keyboard, and every part of it can be clicked. There is no switch between typing and pointing.

## The circles

The look is calm: dark glass, white letters and the color of each hand. Only a few parts move, and each shows something:

| Part | What it shows |
| --- | --- |
| The core, a circle around the middle | Closed: swipes and taps count now. A gap: they do not |
| The four plates | A swiped plate moves outward and lights up in the hand's color |
| The short line outside | The direction of the last swipe |
| A faint wave from the middle | A swipe or a tap was entered |

A held pinch moves the plates apart and the ring takes their place. After letting go, the plates are back within 0.2 seconds. The core closes when swipes count, 0.25 seconds after the pinch.

**The easter egg** is a superhero look. The keyboard becomes a blue machine that breaks into a ring of green magic. Select the star on the page or on the panel, or write *superhero* (*superhjälte* in Swedish). The same way leads back. A test in progress is never interrupted.

A look holds only drawings and numbers, in [calm.ts](../src/calm.ts) and [hero.ts](../src/hero.ts). The behavior in [wheel.ts](../src/wheel.ts) is shared, so a look can't change how typing works.

## A word nobody knows

Names, places and slang are often missing from word lists. Every word can still be written with the hands alone:

1. Swipe the word as usual.
2. Turn the right ring to **Spell…**, its last option. When no word fits, the left tap shows Aa and does the same.
3. The circle that has the first letter now shows single letters, clockwise from the left. One swipe picks the letter. The text says which hand is next, and the other circle is dim. In Swedish, Å is the swipe ↓ and Ä is the tap.
4. Choose the capital or the small letter, and accept.

Right tap takes back one letter at a time. TwinT9 offers a taught word first the next time. Taught words stay in the browser, and **Practice and tests** on the page can forget them.

## The turning ring

A held pinch replaces the letters with a ring in the same circle. The other circle dims while it is open.

- **It starts on nothing.** A pinch alone, or one turned back to the start, enters nothing. The ring then winds back.
- **Turn to choose.** The first option comes after 12°, each further one after 10°. The last mark and Spell after three words need 42°.
- **On the left hand, the direction matters.** Toward the other hand: . , ? ! Away from it: ' - / ( ) _ = in steps of 7°, with the rarest last at 54°. Both sides are visible before the turn. On the right hand, the words open on the side the wrist turns to.
- **Let go to enter.** The text shows the result before that. The ring fades and a spark moves into the text.
- **The ring shows a turn about three times larger than it is.** A small turn is easy to see, and the options have room.
- **Echoes trail behind the turn.** They show the direction and speed of the wrist, and fade when it rests.
- **Each option has its own note.** A rising scale, with the lowest note for nothing.

The numbers are in the [binding file](../contracts/gestures.json), and the drawing in [ring.ts](../src/ring.ts).

## Gestures

| Thumb motion | Left hand | Right hand |
| --- | --- | --- |
| ← Left | ABC (sv: ÅÄ) | MNO (sv: Ö) |
| ↑ Forward | DEF | PQRS |
| → Right | GHI | TUV |
| ↓ Backward | JKL | WXYZ |
| ● Tap the side of the index | Accept + space | Delete |
| Pinch and hold, turn, let go | Toward the other hand: . , ? !<br>Away from it: ' - / ( ) _ = | A word that fits, or Spell… |

The groups run clockwise from the left, A–L on the left hand and M–Z on the right. The [binding file](../contracts/gestures.json) names the actions. The tap lands on the side of the middle segment of the bent index finger.

## Text rules

- **Accept commits what you see.** If the draft shows no complete word, Accept enters nothing and starts to spell.
- **The right ring enters a word and a space.** It offers the same choices as the row above the circles, in the same order. A longer word can be among them, and Spell comes last.
- **Delete right after a word was entered takes the whole step back.** The word reopens with its groups and its choice. After any other edit, Delete removes one group, then one character.
- **The left ring accepts the word and adds the sign.** Delete takes both back and reopens the word.
- **Each sign brings its own spaces.** The text shows them before the wrist lets go:

  | Sign | Rule |
  | --- | --- |
  | . , ? ! ) | No space before, one after |
  | ' / _ | Joins both sides. The space after an accepted word goes away |
  | ( | A space before, none after |
  | - = | Joins the letters it follows. After a space, it gets one on both sides |

- **Contractions need no apostrophe.** I and M offer *I’m*, and the letters of *dont* give *don’t*. Common ones rank like the 100th word. After an apostrophe, the short endings such as *m*, *s* and *re* come first.
- **Choices follow word frequency.** The lists come from books and news, so *hi*, *ok* and *hej* are lifted by hand. Common first names rank like the 3000th word.
- **A turn answers the text it was made for.** If the other hand changes the word, the right ring goes back to nothing with the new words.
- **An accident leaves no trace.** A swipe or tap that turns out to be part of a pinch is undone before the choices appear.
- **On the page without a headset**, a click on the label below a circle opens its ring, and the next click chooses. Signs also come straight from their keys.

## Hand states

| Hand | Visible response | Accepted input from that hand |
| --- | --- | --- |
| Typing | Letters at full contrast, no ray | Swipes, side tap and a held pinch |
| Choosing | The ring instead of the letters | The turn of the wrist, then letting go. Swipes and taps are ignored. |
| Changing pose, or just after letting go | The core of the circle has a gap until swipes count again | A pinch. A swipe within 120 ms of typing, but not in the 250 ms after a pinch. |
| Pointing | No letters for this hand. The panel, a ray and a highlighted target | One fresh pinch on the highlighted target |
| Untracked | The circle stays in place, dimmed | None until tracked and settled |

The hands are independent. One can point at a digit while the other types.

## Open questions for the headset

- Do the circles still feel like the wearer's own hands when they are not at the thumbs?
- Is a turn of 54° outward comfortable, and are steps of 7° wide enough?
- Does turning the left palm toward the face with a held pinch ever open the headset's own menu?
- Does the keyboard hang at a good height for the neck?
- Are the forward and backward swipes weaker than left and right? This map uses them for about 40% of letters.
