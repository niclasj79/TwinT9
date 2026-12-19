# How TwinT9 should feel

A thumb swipe enters a letter group immediately. A thumb tap on the **side of the curled index finger** operates the center key. A **fingertip pinch** clicks a ray target only after that hand has switched to pointing.

## What stays on screen

Focus the demo text field by aiming and pinching. Consume that first pinch so it cannot click the new keyboard. Show a flat, translucent HUD about 90 cm ahead of the head. It moves and turns with the headset. Keep the text, candidate strip, two five-way pads and bottom control strip in fixed positions. Leave room for × at the top right. Hide it completely until a pointer is ready.

Show the current word underlined in the preview and up to three suggestions below it. The preview has no hit area. Keep both letter maps visible for beginners. Use teal on the left and violet on the right, with a hand label, status text and distinct icon on each pad. Flash only the key just entered. The static pads have no hover targets or traveling cursors.

![Typing and pointing, compared at the same scale](hand-states.svg)

## Two hands, two independent states

| Hand | Visible response | Accepted input from that hand |
| --- | --- | --- |
| Typing | Filled status dot and **Typing**. Full pad contrast. No ray. | Four swipes and a side tap. |
| Changing pose | Fade that pad toward the new state without moving the layout. | Neither action while ambiguous. Never queue a click. |
| Pointing | Pointer icon, **Pointing**, dimmed pad, matching ray and reticle. Outline the target under the ray. | One fresh fingertip pinch on an enabled target. |
| Untracked | **Hand out of view**. Dim the pad and remove its ray. | None until tracked and rearmed. |

- A relaxed curl with the thumb near the side of the index prepares typing. Opening the hand palm-out, ready to pinch, prepares pointing. Show the change **before** the user pinches. A ray alone does not establish intent.
- If either hand points, brighten and enable the suggestions, input modes and shortcuts, and show ×. Only pointing hands can click. If the last pointer leaves, disable those hit areas and hide × immediately. Existing pad labels and the draft stay in place.
- A pointing hand can choose a comma while the other types. If both point, both rays work. Never require the two hands to change pose together. Never turn a held pinch into a new click or a backspace.
- The × hides this keyboard and preserves the draft in the same field. It neither sends the text nor exits VR. Losing both hands also preserves the draft and keeps the HUD open.

## Direct input

| Thumb motion | Left hand | Right hand |
| --- | --- | --- |
| ↑ Forward | 2 · ABC | 3 · DEF |
| ← Left | 4 · GHI | 8 · TUV |
| → Right | 5 · JKL | 6 · MNO |
| ↓ Backward | 7 · PQRS | 9 · WXYZ |
| ● Tap and lift at the side of the index | Accept + space | Backspace |

This map stays identical in Swedish and English. Å, Ä and Ö are separate letters with three individual pointer buttons. Directions are from the wearer's perspective for both hands. The “knuckle tap” lands on the side of the middle segment of the bent index. Illustrate the thumb tip touching that segment. Reserve the fingertip-to-fingertip illustration for clicking.

## Text and shortcuts

The following are proposed starting rules for the first headset study. The [binding file](../contracts/gestures.json) names the actions.

- **Words.** Keep language, committed text and the unfinished sequence separately. Rank exact-length words first, longer completions next. A left tap commits the highest-ranked exact word plus one space. With no draft it inserts a space. A pinch on any suggestion accepts that specific word plus one space. For `4663`, test *good* and *home* as distinct choices.
- **Unknown words.** If the draft only has longer matches or no matches, never silently finish it. Offer *Spell* alongside the candidates. Let the pointer choose a literal for each unresolved group, preserving already fixed letters. Allow space once every position is resolved. Backspace removes one draft position first, then one committed grapheme, including a space.
- **Comma.** Show a direct comma target as soon as a hand points. One pinch commits an exact draft, attaches the comma and adds a space. If the word was just accepted, replace its one automatic space. Keep intentional spaces. An unresolved draft needs a choice first.
- **Å, Ä, Ö.** Put **, Å Ä Ö** side by side in both languages. Each letter has one pointer button. A pinch locks that exact letter into the current word without a space or dictionary switch. Keep literals even when a lookup fails. For *smör*, enter S, M, pinch Ö, then enter R. The Ö position remains fixed. For *mor*, use MNO for both M and O. A plain O swipe cannot produce *mör*. Preserve normal sentence and proper-name capitalization.
- **Modes.** The three mode buttons are **ABC**, **123** and **?!#**. Use trays for digits and punctuation. The three Swedish letters stay directly accessible. Opening a tray never remaps the typing hand. ABC returns to predictions. Keep digits open for repeated entry. A digit commits any resolved word without adding a space, then inserts the digit. A draft with unresolved letters needs a choice first. Close a one-shot tray after insertion. Close any tray when the last pointer leaves. Preserve the word and language on every pose change. Select English or Swedish in the demo before focusing the field.

## Walkthrough

With Swedish selected, swipe **L← R↑ L→** to compose *Hej*. Open the right palm, aim at the comma and pinch once. The preview now reads **Hej,** followed by one space. Release the pinch, keep pointing, move one button right and pinch **Å**. Swipe **L↓ L↑** for S and A. A short exact match (*år*) may appear before the final swipe. Tap the side of the left index to accept *Åsa* with one trailing space. Repeat with the left hand pointing. Curl it again before entering S.
