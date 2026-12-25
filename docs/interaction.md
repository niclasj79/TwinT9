# How TwinT9 should feel

Keep your eyes on the sentence and your hands at rest. Thumb swipes enter letter groups, taps accept or delete, and a held pinch turns to a choice. Pointing is only for rare actions.

## Where things are in VR

**At each thumb**, a wheel with the four letter groups of that hand. Each group lies in the direction of its swipe. The middle shows what a tap does now: ✓ accepts the word, ␣ adds a space, ⌫ deletes. Under the wheel is what a held pinch offers.

**Between the hands**, a card with two lines of text, the letter groups entered for the current word, and up to three choices. Text starts at a fixed left edge. Centered text would shift every accepted word on each swipe. A practice sentence appears just above the text.

**In front, only when needed**, a panel for digits, symbols, Spell and settings. It appears while a palm is open, and for help and the result of the check. It is pinned about 1.1 m ahead. The other hand can go on typing at its wheel.

The wheels and the card follow the hands, not the head:

- With raised hands, a wheel sits exactly around the thumb. More than 33° below eye level it starts to float above the hand, and it never sinks lower than 37°. A thin line then shows which hand it belongs to.
- The card stays level and keeps its size. Only the straps stretch. When the hands come closer than about 33 cm, the card rises above the wheels.
- Movement under 3 mm is ignored, and small movement is followed slowly.
- A lost hand leaves its wheel in place, dimmed. Opening a palm hides that hand's wheel.

Accepted text is white. The current guess is softer and underlined in mint. A choice under a turned wrist takes the color of its hand. A recognized letter group lights up and moves outward.

The earlier [floating panel](design-progression.md#3-one-gesture-set-one-pinned-panel-25-december) holds everything in one place, including both letter maps. It is still used on the page without a headset.

## The wheel

The wheel looks like a machine and the ring looks like magic, so the hand's two jobs can't be confused. Every moving part shows something:

| Part | What it shows |
| --- | --- |
| The core, twelve blue cells around the middle | Full: swipes and taps count now. A gap: they do not |
| The four plates | A swiped plate jumps outward and lights up in the hand's color |
| The bracket on the rail | The direction of the last swipe |
| A wave from the middle | A swipe or a tap was entered |

A held pinch breaks the wheel apart. Its plates twist away, its splinters fly out to the ring, and blue turns to green. After letting go, the plates are back within 0.2 seconds. The last cell closes when swipes count, 0.25 seconds after the pinch.

## The turning ring

A held pinch replaces the letters with a ring of light around the thumb, and two bands around the forearm.

- **It starts on nothing.** A pinch alone, or one turned back to the start, enters nothing. The ring then winds back.
- **Turn to choose.** The first option comes after 12°, each further one after 10°. The last mark needs 42°. Either direction works, and the options open on the side the wrist turns to.
- **Let go to enter.** The text shows the result before that. The ring bursts and a spark flies into the text.
- **The ring shows a turn three times larger than it is.** A small turn is easy to see, and the options have room.
- **Echoes trail behind the turn.** They show the direction and speed of the wrist, and fade when it rests.
- **Each option has its own note.** A rising scale, with the lowest note for nothing.

The ring's signs are moons, dots, waves and diamonds. Early ones looked like letters, which has no place on a keyboard. The numbers are in the [binding file](../contracts/gestures.json), and the drawing in [ring.ts](../src/ring.ts).

## Gestures

| Thumb motion | Left hand | Right hand |
| --- | --- | --- |
| ← Left | ABC (sv: ÅÄ) | MNO (sv: Ö) |
| ↑ Forward | DEF | PQRS |
| → Right | GHI | TUV |
| ↓ Backward | JKL | WXYZ |
| ● Tap the side of the index | Accept + space | Delete |
| Pinch and hold, turn, let go | . , ? ! | A word that fits |

The groups run clockwise from the left, A–L on the left hand and M–Z on the right. The [binding file](../contracts/gestures.json) names the actions. The tap lands on the side of the middle segment of the bent index finger.

## Text rules

- **Accept commits what you see.** If the draft shows no complete word, Accept does nothing and offers Spell.
- **The right ring enters a word and a space.** It offers the same three choices as the card, in the same order. A longer word can be among them.
- **Delete right after a word was entered takes the whole step back.** The word reopens with its groups and its choice. After any other edit, Delete removes one group, then one character.
- **The left ring accepts the word and adds the mark.** Delete takes both back and reopens the word.
- **Choices follow word frequency.** The lists come from books and news, so *hi*, *ok* and *hej* are lifted by hand.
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
