# How TwinT9 should feel

Keep your eyes on the sentence and your hands at rest. Thumb swipes enter letter groups, taps accept or delete, and a fingertip pinch asks for the next choice. Pointing is only for rare actions.

## What stays on screen

One panel holds everything. It is pinned in the room about 1.1 m ahead, level, and about 12° below eye level at its center, so the text sits just under the line of sight. It does not follow the head. Recenter moves it.

From top to bottom:

1. **Practice sentence**, only during practice.
2. **Your text**, up to three lines. It starts at a fixed left edge. Centered text would shift every accepted word on each swipe.
3. **Letter groups** entered for the current word, in the color of the hand that entered them. A guess can change with every swipe. This row only grows.
4. **Choices** for the word, or a tray, or a short message.
5. **Controls** for the ray, dimmed until a hand points. They sit above the maps because aiming far down turns the palm away and ends pointing.
6. **Both letter maps**, with each hand's readiness.

Accepted text is white. The current guess is softer and underlined in mint. A word chosen by pinching is violet, like the right hand.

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
| Typing | **Typing**, full map contrast, no ray | Swipes, side tap and fingertip pinch |
| Changing pose | The map fades. The layout does not move. | A swipe or pinch within 120 ms of typing. Nothing else. |
| Pointing | **Pointing**, dimmed map, ray and highlighted target | One fresh pinch on the highlighted target |
| Untracked | **No hand** | None until tracked and settled |

The hands are independent. One can point at a digit while the other types. A held pinch counts once, even if the hand drifts.

## Open questions for the headset

- Does the headset tell a side tap from a fingertip pinch reliably? Everything here depends on it.
- Is stepping through choices faster than reading and pointing?
- Are the forward and backward swipes weaker than left and right? This map uses them for about 40% of letters.
