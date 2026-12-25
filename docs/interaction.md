# How TwinT9 should feel

Keep your eyes on the sentence and your hands at rest. Thumb swipes enter letter groups, taps accept or delete, and a fingertip pinch asks for the next choice. Pointing is only for rare actions.

## Where things are in VR

**At each thumb**, a wheel with the four letter groups of that hand. Each group lies in the direction of its swipe. The ring in the middle marks the tap. Under the wheel are the names of the tap and the pinch.

**Between the hands**, a card with two lines of text, the letter groups entered for the current word, and up to three choices. Text starts at a fixed left edge. Centered text would shift every accepted word on each swipe. A practice sentence appears just above the text.

**In front, only when needed**, a panel for digits, symbols, Spell and settings. It appears while a palm is open, and for help and the gesture check. It is pinned about 1.1 m ahead. The other hand can go on typing at its wheel.

The wheels and the card follow the hands, not the head:

- With raised hands, a wheel sits exactly around the thumb. More than 33° below eye level it starts to float above the hand, and it never sinks lower than 37°. A thin line then shows which hand it belongs to.
- The card stays level and keeps its size. Only the straps stretch. When the hands come closer than about 33 cm, the card rises above the wheels.
- Movement under 3 mm is ignored, and small movement is followed slowly.
- A lost hand leaves its wheel in place, dimmed. Opening a palm hides that hand's wheel.

Accepted text is white. The current guess is softer and underlined in mint. A word chosen by pinching is violet, like the right hand. A recognized letter group lights up and moves outward.

The earlier [floating panel](design-progression.md#3-one-gesture-set-one-pinned-panel-25-december) holds everything in one place, including both letter maps. It is still used on the page without a headset.

## Gestures

| Thumb motion | Left hand | Right hand |
| --- | --- | --- |
| ← Left | ABC (sv: ÅÄ) | MNO (sv: Ö) |
| ↑ Forward | DEF | PQRS |
| → Right | GHI | TUV |
| ↓ Backward | JKL | WXYZ |
| ● Tap the side of the index | Accept + space | Delete |
| Pinch the fingertips | Next punctuation mark | Next word |

The groups run clockwise from the left, A–L on the left hand and M–Z on the right. The [binding file](../contracts/gestures.json) names the actions. The tap lands on the side of the middle segment of the bent index finger.

## Text rules

- **Accept commits what you see.** If the draft shows no complete word, Accept does nothing and offers Spell.
- **A right pinch never commits.** It steps through up to three choices inside the sentence and wraps around. A longer word can be among them. Another swipe returns to the best guess.
- **Delete right after Accept takes the whole step back.** The word reopens with its groups and its choice. After any other edit, Delete removes one group, then one character.
- **A left pinch accepts the word and adds a period.** Pinch again to replace it with a comma, a question mark and an exclamation mark. Delete takes the mark back and reopens the word.
- **Choices follow word frequency.** The lists come from books and news, so *hi*, *ok* and *hej* are lifted by hand.
- **A pinch answers the text it was made for.** If the other hand changes the word in the same frame, the pinch is dropped.

## Hand states

| Hand | Visible response | Accepted input from that hand |
| --- | --- | --- |
| Typing | Letters at full contrast, no ray | Swipes, side tap and fingertip pinch |
| Changing pose | The letters fade. | A swipe or pinch within 120 ms of typing. Nothing else. |
| Pointing | No wheel. The panel, a ray and a highlighted target | One fresh pinch on the highlighted target |
| Untracked | The wheel stays in place, dimmed | None until tracked and settled |

The hands are independent. One can point at a digit while the other types. A held pinch counts once, even if the hand drifts.

## Open questions for the headset

- Do the letters still feel attached when they float above resting hands?
- Does looking down at the hands tire the neck more than a panel at eye level?
- Does the headset tell a side tap from a fingertip pinch reliably? Everything here depends on it.
- Is stepping through choices faster than reading and pointing?
- Are the forward and backward swipes weaker than left and right? This map uses them for about 40% of letters.
