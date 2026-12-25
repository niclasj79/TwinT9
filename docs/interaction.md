# How TwinT9 should feel

Keep your eyes on the sentence and your hands at rest. Thumb swipes enter letter groups, taps accept or delete, and a held pinch turns to a choice. Pointing is only for rare actions.

## Where things are in VR

**At each thumb**, a wheel with the four letter groups of that hand. Each group lies in the direction of its swipe. The middle shows what a tap does now: ✓ accepts the word, ␣ adds a space, Aa picks the letters of a word nobody knows yet, ⌫ deletes. Under the wheel is what a held pinch offers.

**Between the hands**, a card with two lines of text, the letter groups entered for the current word, up to three choices, and Spell. Text starts at a fixed left edge. Centered text would shift every accepted word on each swipe. A practice sentence appears just above the text.

**In front, only when needed**, a panel for digits, symbols and settings. It appears while a palm is open, and for help and the result of the check. It is pinned about 1.1 m ahead. The other hand can go on typing at its wheel.

The wheels and the card follow the hands, not the head:

- With raised hands, a wheel sits exactly around the thumb. More than 33° below eye level it starts to float above the hand, and it never sinks lower than 37°. A thin line then shows which hand it belongs to.
- The card stays level and keeps its size. Only the straps stretch. When the hands come closer than about 33 cm, the card rises above the wheels.
- Movement under 3 mm is ignored, and small movement is followed slowly.
- A lost hand leaves its wheel in place, dimmed. Opening a palm hides that hand's wheel.

Accepted text is white. The current guess is softer and underlined in mint. A choice under a turned wrist takes the color of its hand. A recognized letter group lights up and moves outward.

The earlier [floating panel](design-progression.md#3-one-gesture-set-one-pinned-panel-25-december) holds everything in one place, including both letter maps. It is still used on the page without a headset.

## The wheel

The look is calm: dark glass, white letters and the color of each hand. Only a few parts move, and each shows something:

| Part | What it shows |
| --- | --- |
| The core, a circle around the middle | Closed: swipes and taps count now. A gap: they do not |
| The four plates | A swiped plate moves outward and lights up in the hand's color |
| The short line outside | The direction of the last swipe |
| A faint wave from the middle | A swipe or a tap was entered |

A held pinch moves the plates apart and the ring takes their place. After letting go, the plates are back within 0.2 seconds. The core closes when swipes count, 0.25 seconds after the pinch.

**The easter egg** is a superhero look. The wheel becomes a blue machine that breaks into a ring of green magic. Select the star on the page or on the panel, or write *superhero* (*superhjälte* in Swedish). The same way leads back. A test in progress is never interrupted.

A look holds only drawings and numbers, in [calm.ts](../src/calm.ts) and [hero.ts](../src/hero.ts). The behavior in [wheel.ts](../src/wheel.ts) is shared, so a look can't change how typing works.

## A word nobody knows

Names, places and slang are often missing from word lists. Every word can still be written with the hands alone:

1. Swipe the word as usual.
2. Turn the right ring to **Spell…**, its last option. When no word fits, the left tap shows Aa and does the same.
3. The wheel that has the first letter now shows single letters, clockwise from the left. One swipe picks the letter. The card says which hand is next, and the other wheel is dim. In Swedish, Å is the swipe ↓ and Ä is the tap.
4. Choose the capital or the small letter, and accept.

Right tap takes back one letter at a time. TwinT9 offers a taught word first the next time. Taught words stay in the browser, and one click on the page forgets them.

## The turning ring

A held pinch replaces the letters with a ring around the thumb.

- **It starts on nothing.** A pinch alone, or one turned back to the start, enters nothing. The ring then winds back.
- **Turn to choose.** The first option comes after 12°, each further one after 10°. The last mark and Spell after three words need 42°. Either direction works, and the options open on the side the wrist turns to.
- **Let go to enter.** The text shows the result before that. The ring fades and a spark moves into the text.
- **The ring shows a turn three times larger than it is.** A small turn is easy to see, and the options have room.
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
| Pinch and hold, turn, let go | . , ? ! | A word that fits, or Spell… |

The groups run clockwise from the left, A–L on the left hand and M–Z on the right. The [binding file](../contracts/gestures.json) names the actions. The tap lands on the side of the middle segment of the bent index finger.

## Text rules

- **Accept commits what you see.** If the draft shows no complete word, Accept enters nothing and starts to spell.
- **The right ring enters a word and a space.** It offers the same choices as the card, in the same order. A longer word can be among them, and Spell comes last.
- **Delete right after a word was entered takes the whole step back.** The word reopens with its groups and its choice. After any other edit, Delete removes one group, then one character.
- **The left ring accepts the word and adds the mark.** Delete takes both back and reopens the word.
- **Choices follow word frequency.** The lists come from books and news, so *hi*, *ok* and *hej* are lifted by hand. Common first names rank like the 3000th word.
- **A turn answers the text it was made for.** If the other hand changes the word, the right ring goes back to nothing with the new words.
- **An accident leaves no trace.** A swipe or tap that turns out to be part of a pinch is undone before the choices appear.
- **On the page without a headset**, a click on a pinch key steps through the marks or the words instead.

## Hand states

| Hand | Visible response | Accepted input from that hand |
| --- | --- | --- |
| Typing | Letters at full contrast, no ray | Swipes, side tap and a held pinch |
| Choosing | The ring instead of the letters | The turn of the wrist, then letting go. Swipes and taps are ignored. |
| Changing pose, or just after letting go | The core of the wheel has a gap until swipes count again | A pinch. A swipe within 120 ms of typing, but not in the 250 ms after a pinch. |
| Pointing | No wheel. The panel, a ray and a highlighted target | One fresh pinch on the highlighted target |
| Untracked | The wheel stays in place, dimmed | None until tracked and settled |

The hands are independent. One can point at a digit while the other types.

## Open questions for the headset

- Do the letters still feel attached when they float above resting hands?
- Does looking down at the hands tire the neck more than a panel at eye level?
- Does switching between the thumb and a pinch now work at least 22 times out of 24?
- Is 12° far enough to avoid accidents, and 42° close enough for comfort?
- Does turning outward with a held pinch ever open the headset's own menu?
- Are the forward and backward swipes weaker than left and right? This map uses them for about 40% of letters.
