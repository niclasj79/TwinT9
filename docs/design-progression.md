# How the keyboard moved to the hands

TwinT9 types with two thumbs in the air, using the letter groups of a phone keypad. This page shows how its design changed, what caused each change, and which ideas were dropped. The pictures come from the headset simulator and concept renders, not from a headset. The dates are from December 2026.

| Step | Where the letters are | What caused the change |
| --- | --- | --- |
| [1. First build](#1-one-panel-in-front-19-december) | One panel in front | The starting idea |
| [2. Wrist rolls](#2-wrist-rolls-and-more-panels-20-to-22-december) | Two panels that follow the head, plus selectors | Reach punctuation and word choices without pointing |
| [3. One gesture set](#3-one-gesture-set-one-pinned-panel-25-december) | One panel pinned in the room | Two design reviews found too many places to look and fragile gestures |
| [4. Guided tests](#4-tests-that-guide-themselves-25-december) | Unchanged | The first wearer could not remember the test script |
| [5. Three concepts](#5-the-wearers-idea-and-three-concepts-25-december) | Drawn at the hands, in three ways | The wearer missed the feeling of a phone keypad in the hands |
| [6. Thumb wheels](#6-thumb-wheels-as-built-25-december) | A wheel at each thumb | The concept closest to what the wearer described |
| [7. Turning ring](#7-the-pinch-becomes-a-turning-ring-25-december) | Unchanged | Switching between thumb and pinch failed on the headset |
| [8. Tech wheel](#8-tech-for-letters-magic-for-choices-25-december) | Unchanged, drawn as a machine | The wearer wanted the letters to match the ring |
| [9. Calm look](#9-a-calm-look-and-any-name-25-december) | Unchanged, and single letters while spelling | A name that could not be written, and a look that was fun but too loud |
| [10. One keyboard](#10-one-keyboard-between-the-hands-26-december) | Two circles side by side, with the text on top | The eyes had to cross the text to find the next letter |

## 1. One panel in front, 19 December

![The first build: one panel with two letter maps, and hands drawn as dots and lines](design/1-first-build.jpg)

Each thumb swipes in four directions for a letter group. A tap adds a space or deletes. Text, maps, digits and Swedish letters share one panel 90 cm ahead that follows the head.

**What held up:** four swipes and a tap per thumb, a color per hand, and a map that shows which hand is ready.

**What did not:** a comma, a digit or a second word choice needed a pointing pose, so the hands had to leave the typing position often.

## 2. Wrist rolls and more panels, 20 to 22 December

![Left: the build with overlapping panels. Right: a proposal with one sentence and its choices](design/2-panels-and-proposal.jpg)

Rolling a wrist inward opened a list of words or symbols, so the hands could stay down. The letters moved to two panels. Practice got a third panel, and the lists added two more.

**What did not hold up:** panels could cover each other. The draft on the left still read *good* while the list on the right said *home*. Symbols were only 3° of wrist roll apart.

The picture on the right is from the [spatial writing proposal](https://github.com/niclasj79/TwinT9/blob/main/docs/spatial-writing.md). It put the sentence and its choices in one place. That idea stayed.

## 3. One gesture set, one pinned panel, 25 December

![The pinned panel, while typing and while pointing at a digit](design/3-pinned-panel.jpg)

Two independent reviews ([first](https://github.com/niclasj79/TwinT9/blob/51166d3f8c/docs/spatial-writing-review-opus-2026-12-25.md), [second](https://github.com/niclasj79/TwinT9/blob/main/docs/spatial-writing-review-neon-2026-12-25.md)) agreed on the main problem: too many panels and too many kinds of gesture.

- Wrist rolls were removed. A right pinch shows the next word inside the sentence. A left pinch steps through punctuation.
- Letters run A–L on the left hand and M–Z on the right, clockwise. Forward and backward swipes, the harder ones, fell from 58% to 41% of English letters.
- All panels became one, pinned in the room. A row of letter groups shows what was entered, because the guessed word changes with every swipe.

## 4. Tests that guide themselves, 25 December

![Screens of the guided gesture check](design/4-guided-check.jpg)

The first test was a written list: 20 taps, 20 pinches, then ten swipes in each direction. The wearer's answer was that nobody can remember that inside a headset. The check now shows one gesture at a time, counts, and gives the verdict.

![The speed test asks for one thing at a time](design/5-guided-speed-test.jpg)

**Result on a headset:** 79 of 80 taps and pinches were recognized correctly, on the wearer's second attempt. The pinch stayed. Swiping backward with the right thumb was weakest, 8 of 10. It holds W, X, Y and Z, the rarest letters, so the map stayed too.

**First speed:** 5 to 8 words per minute in the first round. The wearer felt the letter positions begin to stick, and asked for something else.

## 5. The wearer's idea and three concepts, 25 December

The wearer wanted the letters at the hands instead of on a floating panel, like a phone keypad that is seen and felt. Two references guided the drawings: the weapon menu around the hand in *Half-Life: Alyx*, and a two-handed keyboard that stretches.

The first drafts used the real hand models at true viewing angles. Labels tilted, the held sheet curved too much, and the text in the first concept floated on its own.

![First drafts of the three concepts](design/6-concept-first-drafts.jpg)

The refined concepts keep every label level. In the first one, the text joined the wheels.

![Concept 1: thumb wheels joined by an elastic middle](design/7-concept-1-thumb-wheels.jpg)

| Concept | Strong side | Weak side | Decision |
| --- | --- | --- | --- |
| 1. Thumb wheels | Letters lie around the thumb, in the direction of the swipe | Covers part of the hand | **Built** |
| [2. Held sheet](design/7-concept-2-held-sheet.jpg) | One calm object | Letters are 5–8 cm from the thumb | Dropped for now |
| [3. Letters on the fingers](design/7-concept-3-letters-on-fingers.jpg) | Closest and lightest | Smallest letters, hidden by fingers | May return as a look for experienced typists |

![Concept 1 in motion: typing a word, then pulling the hands apart](design/7-concept-1.gif)

The [film](design/7-concepts-film.mp4) shows all three in motion.

## 6. Thumb wheels as built, 25 December

The concepts had an open question. Resting hands are 45–60° below eye level. Letters placed exactly at the hands would strain the neck.

![First working version in the simulator](design/8-build-first-look.jpg)

The first working version already let the letters float above resting hands. With raised hands, though, the thumb sat below its wheel, and the straps curled when the hands were close.

![The refined version in six situations](design/9-build-refined.jpg)

*Top: hands raised, pulled apart, close together. Bottom: resting on the lap, practising a sentence, one palm open for digits and Spell.*

| Rule | Reason |
| --- | --- |
| Down to 33° below eye level, the wheel sits exactly around the thumb | It feels attached, as a phone does |
| It never sinks below 37°. A thin line then joins it to the hand | The neck stays up when the hands rest |
| The text card stays level. Only the straps bend and stretch | Reading stays easy when the hands move |
| When the hands come close, the card rises above the wheels | Nothing overlaps |
| Small trembling is ignored. Real movement is followed smoothly | A thumb gesture must not shake its own letters |
| Digits, Spell and settings appear on the panel only while a palm is open | Rare actions do not crowd the hands |

The rules are in [rig.ts](https://github.com/niclasj79/TwinT9/blob/2878a646cc/src/rig.ts) and the drawing in [hand-keyboard.ts](https://github.com/niclasj79/TwinT9/blob/2878a646cc/src/hand-keyboard.ts).

## 7. The pinch becomes a turning ring, 25 December

The wheels were tried on a headset. The wearer liked this look best of all so far, but switching between the thumb and the pinch failed so often that typing was frustrating. Letters nobody meant were typed, and pinches were lost.

Two things were wrong, and one of them was the test:

- **The pinch typed at once.** Every misread pinch became a word or a mark. The thumb also brushes the index finger on its way to the fingertip and back, and the headset can report that as a tap or a swipe.
- **The gesture check never tested switching.** It asked for twenty taps in a row, then twenty pinches in a row. That passed with 79 of 80. Real typing switches all the time.

The wearer brought back the wrist from [step 2](#2-wrist-rolls-and-more-panels-20-to-22-december), with a twist: a pinch does nothing by itself. Hold it, turn the wrist to choose, and let go to enter. The start position is *nothing*. The look should recall the green time magic in *Doctor Strange*.

![Turning to a word, turning to a mark, and turning back to nothing](design/10-turning-ring.gif)

![The ring for words, for marks, on both hands, and with hands on the lap](design/10-turning-ring.jpg)

| Then, in step 2 | Now | Reason |
| --- | --- | --- |
| Rolling the wrist was always live | Only while a pinch is held | The hand can move freely while typing |
| 3° between symbols | 12° to start, then 10° for each option | A step must be larger than trembling |
| A list beside the hand | A ring around the thumb, with the choice in its middle | One place to look |
| A pinch confirmed the choice | Letting go confirms it | One movement instead of two |

Turning leaves echoes of light behind it, and letting go of nothing winds the ring back. In the first drawing, the signs on the ring looked like letters. They became moons, dots, waves and diamonds.

A buffer around every pinch keeps accidents out of the text. The [headset notes](https://github.com/niclasj79/TwinT9/blob/0be18a3d21/docs/webxr.md#keep-the-pinch-and-the-thumb-apart) list its rules.

The wearer also asked what a tap does, so the middle of each wheel now says it: ✓ accepts the word, ␣ adds a space, ⌫ deletes.

![The new check, on the keyboard itself](design/11-switching-check.jpg)

The new check runs on the keyboard itself. Every prompt needs a switch, and the result names each accident and its timing.

The turn is measured in [dial.ts](https://github.com/niclasj79/TwinT9/blob/0be18a3d21/src/dial.ts), the buffer is in [hand.ts](https://github.com/niclasj79/TwinT9/blob/0be18a3d21/src/hand.ts), and the ring is drawn in [ring.ts](https://github.com/niclasj79/TwinT9/blob/0be18a3d21/src/ring.ts).

## 8. Tech for letters, magic for choices, 25 December

The wearer liked the ring and wanted a cooler effect for the letters, too. The wish: something inspired by *Iron Man*, with the same level of detail but a feeling of tech instead of magic, and a neat change between the two.

![Typing a word, breaking the wheel into the ring, and locking it together again](design/12-tech-to-magic.gif)

![A swipe, the wheel breaking apart, splinters flying to the ring, and both looks side by side](design/12-tech-wheel.jpg)

The gestures did not change. The two looks have a job, too:

- **Blue machine:** the hand types letters. **Green magic:** the hand chooses.
- **The core is a status light.** All twelve cells are lit only while swipes count. After a pinch, the last cell closes when the buffer from step 7 ends. The wearer can see when the hand is ready instead of guessing.
- **The change takes no extra time.** The plates lock together while the buffer runs anyway.

Swipes light up the plate in the hand's own color, and a bracket slides along the rail to the last direction. In the first drawing, the plates faded before anyone could see them move. Now they fly farther and stay visible longer.

The wheel is drawn in [wheel.ts](https://github.com/niclasj79/TwinT9/blob/2205285182/src/wheel.ts). A [test](https://github.com/niclasj79/TwinT9/blob/2205285182/tests/webxr.test.mjs) compares its light with the real input on every frame.

## 9. A calm look and any name, 25 December

The wearer got stuck on a practice sentence: *"I don't understand how to write Maja."*

It was impossible with the thumbs. The English list did not have the name, so TwinT9 suggested the start of other words. The only way was to open a palm, aim at Spell and point at four letters, and nothing on the keyboard said so. The automated test had passed, because it spelled the name by pointing without a complaint.

![Swiping a new name, turning to Spell, picking each letter with a swipe, and accepting](design/13-spell.gif)

- **Spell… is the last option of the right ring.** The wheel then shows single letters, and one swipe picks each one. No pointing.
- **A spelled word is remembered,** with the capital that was chosen. It stays in the browser.
- **Common first names are included.** They move almost no everyday word from its place.
- **A new test writes every practice sentence** with swipes, taps and pinches only.

The superhero look of step 8 was fun, but too loud for every day. It is now an easter egg, behind a star and the word *superhero*. The default is calm: dark glass, white letters and the color of each hand.

![The calm wheels, the calm ring, spelling, and the superhero look](design/13-calm-look.jpg)

| Moving part | Superhero | Calm |
| --- | --- | --- |
| Status light | Twelve glowing cells | A thin circle that closes |
| Last swipe | A bracket on a rail and a bolt | A short line |
| Opening the ring | Plates twist off, splinters fly | Plates slide apart by 1 cm |
| Turning | Magic signs, echoes, forearm bands | Tick marks and a faint echo |

Both looks share one behavior. A look holds only [drawings and numbers](https://github.com/niclasj79/TwinT9/blob/ef3b0c179d/src/look.ts), so a louder superhero can't disturb typing.

## 10. One keyboard between the hands, 26 December

Switching between swipes and pinches now worked on the headset. With that solved, the wearer noticed something else:

> *"The circles should ALWAYS be next to each other and feel like two separate but adjacent halves of one keyboard rather than visualizing the input box between them. [...] my eyes still have to dart from one circle and back to the other all the time, because I'm not yet sure of all the letter positions."*

The clue came from the design itself. When the hands came together, the text moved on top of the circles, and that was easier to use. It also felt more like a phone held in both hands. So the exception became the rule, without having to bring the hands together.

![The hands move apart, down and together. The keyboard stays in one piece, and only the lines stretch](design/14-one-keyboard.gif)

| Before | Now | Why |
| --- | --- | --- |
| Each circle sat at its thumb, with the text in between | One piece between the hands: circles side by side, text on top | From one circle to the other it is 14° for the eyes, instead of 31° or more |
| Straps joined the circles and the text | The lower edge of the text follows both circles | It reads as one device |
| A straight line showed whose circle it was, only when it floated | A soft line always runs to each hand, and a swipe sends a spark along it | The wearer liked the lines. They keep the hands and the keyboard together |
| The ring was larger than the circle | The ring fits inside its circle | It does not cover the other half |

The placement is in [rig.ts](https://github.com/niclasj79/TwinT9/blob/dd5692b829/src/rig.ts).

**What this gives up:** the letters no longer sit exactly at the thumbs, as they have since [step 6](#6-thumb-wheels-as-built-25-december). A learner who looks for letters gains more from a short path for the eyes. The lines carry the feeling of "my hand, my circle".

### Symbols on the way out

The wearer wanted to write *I'm* and found no apostrophe. The left ring had free space on one side, so the direction of the turn now matters: toward the other hand for . , ? ! and away from it for ' - / ( ) _ =

![Typing, symbols on an outward turn, the word I'm, and the superhero look](design/14-joined.jpg)

- **Both sides are visible as soon as the pinch is held.** There is nothing to remember.
- **The most common symbol is the nearest.** The apostrophe needs 12°, the equals sign 54°.
- **Each symbol brings the right spaces,** and the text shows them before the wrist lets go.
- **Most apostrophes need no symbol at all.** The letters I and M now offer *I'm*. The word list had no contractions, which is why it never came up.

### A page that explains itself

The page without a headset had ten links and switches with names such as *Strict*, *Floating panel* and *Switching check*. Its keyboard also looked different from the one in VR.

![The page before and after, and the new menu](design/14-page.jpg)

- **The page shows the same keyboard as VR,** and every part can be clicked. The switch between typing and pointing is gone.
- **Everything that is not typing moved into one menu,** with a plain name, a time and one sentence each.
- **The first button is Enter VR.** The check no longer has to come first.

## What is still open

The wearer reports that switching between thumb and pinch works on the headset. There are no counted results from the [switching check](https://github.com/niclasj79/TwinT9/blob/dd5692b829/docs/test-plan.md#two-minute-switching-check) yet, and the joined keyboard has only been tried in the simulator. Two things need a real wrist: whether an outward turn of 54° is comfortable, and whether turning the left palm toward the face with a pinch ever opens the headset's own menu. The [speed test](https://github.com/niclasj79/TwinT9/blob/dd5692b829/docs/test-plan.md#speed-test) then decides whether TwinT9 gets close enough to the headset's own keyboard.
