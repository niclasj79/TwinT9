# TwinT9 interaction review

**Design review · 25 December 2026 · Follow-on to the [spatial writing proposal](spatial-writing.md)**

**Verdict.** The proposal fixes the layout, but the bigger problem is the input model. Do the stable text field. Before you polish anything else, reduce the number of ways to choose, and test whether thumb swiping is good enough for long text.

**Limits**

- **The demo video arrived after Parts 1 and 2 were written.** They are based on the published build ([`867d2ad`](https://github.com/niclasj79/TwinT9/tree/867d2ad2cd5f2955ca16381cb9c5245cb5be429d)) running in the Quest simulator. [Part 3](#part-3-what-the-demo-video-adds) covers the video.
- **Real hand motion, comfort and tracking are still not judged.** The simulator and the video are both simulations.
- Part 1 was written before reading the proposed solutions. The section headings and the "Decision requested" paragraph had already been seen.
- Word percentages are estimates from the build's own dictionaries: the top 3,000 words, weighted by rank.

## Part 1: The interaction model

The job is to get a sentence out with eyes on the sentence and hands at rest.

**1. The main input is unproven.** Meta says [fast, repetitive thumb swiping can cause fatigue](https://developers.meta.com/horizon/design/design-microgestures/) and recommends a moderate pace. TwinT9 needs about five gestures per word. Meta also says hands must often stay higher so the cameras see them, which conflicts with "forearms supported".

**2. Similar gestures do opposite things.** Side tap and fingertip pinch both bring the thumb to the index finger. In the simulator, from rest:

| Hand | Side tap | Fingertip pinch |
| --- | --- | --- |
| Right | Deletes a letter | Accepts the word |
| Left | Accepts, adds a space | Accepts, adds a period |

**3. The draft shows words you did not write.** Typing "Hello" shows *I → If → Gel → Hell → Hello*. About 78% of English words change letters already on screen, which pulls the eyes to text that isn't ready.

**4. Many corrections are self-made.**

- **English:** the practice words rank above real word frequency ([`src/composer.ts:43`](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/composer.ts#L43)), so *me* beats *of* and *if* beats *he*. The first choice is right about 89% of the time. Frequency order alone gives about 97%.
- **Swedish:** about 23% of words need Å, Ä or Ö, the slowest input. Putting them on ABC and MNO lowers first-choice accuracy only from 96% to 94%.

**5. The left thumb does 70% of the work.** Moving Space to the right thumb gives 50/50.

**6. Symbol selection is too fine.** It packs 13 symbols into 3° steps of wrist roll ([`src/xr.ts:137`](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/xr.ts#L137)). [Pinching also disturbs hand aim](https://arxiv.org/abs/2602.01061), and the pinch lock only acts once the pinch registers.

**Alternative model:** use thumbs only for words. Tap Accept, and if the word is wrong, tap again at once for the next choice. The top three choices cover almost every dictionary word. Keep wrist roll for four punctuation marks, and the ray for rare actions.

## Part 2: The proposed solutions

| Proposal | Verdict |
| --- | --- |
| Stable text field | **Yes.** Pin it, with manual recenter. Skip follow mode for now. |
| Three guidance levels | **Simplify to two:** maps on or off. Three adds a decision. |
| Gesture feedback | **Yes.** "Undo word" is the best idea in the proposal; build it early. |
| Inline word preview by wrist roll | **Not as written.** See below. |
| Guided first use | **Yes**, but "Hello" exposes problem 3 in the first lesson. |
| Test order | **Reverse it.** The comparison with other methods comes third; it should come first. |

**The inline preview breaks in two ways if [`src/wrist.ts`](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/wrist.ts) stays unchanged:**

- **Accept commits the wrong word.** With *home* highlighted, the normal left tap commits *good*. In the proposed design the sentence would read "Come home" and become "Come good".
- **The preview reverts by itself.** Hold the roll still for about 4 seconds and the selection returns to *good*.

The rule should be: Accept always commits exactly what the sentence shows.

## Part 3: What the demo video adds

The video is a 42-second animation of the same build, labeled "Gesture simulation". It shows *Hello world* being typed. It does not change the verdicts above.

**1. The video shows a better design than the app.** It has one centered line of text, still hands, thumb input only, and no side lists or Sprint card. That is close to the alternative model in Part 1. Use it as the layout target for the first prototype.

**2. It already contains a fix for the changing draft.** The guess still jumps (*Hello w → to → top → work → world*), but a row under it shows the entered groups: *TUVW MNO PQRS JKL DEF*. Each swipe adds one group and never changes the earlier ones, so the row shows what the writer really did. The published VR view does not have it, and the proposal only highlights the latest group briefly. Add the full row, and make the guess less prominent until the word is accepted.

**3. The hands teach the wrong contact point.** The [interaction spec](interaction.md) says the thumb tap lands on the side of the middle segment of the index finger, and asks for that to be illustrated. In the video the thumb appears to land near the base knuckle or the edge of the palm (24 s and 34 s), and the marker dot covers the contact.

**4. The pose does not match the promise.** The forearms are upright and raised. The proposal describes supported forearms, and Meta suggests [a slight curl with the thumb facing up, as if holding a remote control](https://developers.meta.com/horizon/design/design-microgestures/).

**5. It shows only the easy path.** It shows one Delete tap, but never a wrong final word. Both words are the first prediction, and the phrase has no punctuation. The closing line, "Both hands can stay right where they are", is true for this phrase. In the published build, a comma or a second-choice word needs a wrist roll and a pinch, and digits need a reach. Show *Come home now.* as well, or limit the claim.

## Answers to the four reviewer questions

1. **Where to anchor the field?** In the room, slightly below eye level and beside the other person, not over their face. If the writer looks away, nothing moves and the draft stays.
2. **Which single cue to keep?** The entered letter groups, shown under the draft as in the demo video.
3. **Trust a wrist preview inline?** No. Show the choice below the sentence and change the text only on commit.
4. **What justifies learning eight directions at equal speed?** Eyes staying on the text and hands staying low, both measured. Without those, nothing does.

## Action points

1. **Fix the cheap items:** English word order, Space on the right thumb, and Accept commits what is shown. [`tests/integrated.test.mjs`](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/tests/integrated.test.mjs) checks the current word order, so run it after the change.
2. **Run one headset test before the layout work:** four 15-minute sessions against the Quest system keyboard, using Strict mode. Suggested stop rule: stop if TwinT9 is below 80% of its speed and shows no clear gain in eyes-on-text or comfort.
3. **If it passes,** build the pinned field, two guidance views and Undo word. Use the video's centered text and letter-group row as the layout.
4. **Correct the video before using it to teach:** thumb contact on the middle segment, a resting forearm pose, and one wrong-word correction.

**Sources:** [Meta microgestures](https://developers.meta.com/horizon/design/design-microgestures/) · [Qiu et al. 2026, pinch disturbance](https://arxiv.org/abs/2602.01061) (abstract and introduction only)
