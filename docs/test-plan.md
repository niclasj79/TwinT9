# Quest test plan

**Release question** — can a beginner type, point once and resume with either hand, without a missed letter, unwanted click or surprise close?

The device tests below are planned. Record hardware, OS, browser version, build, lighting, handedness and test language per run. Use the same short phrases for each alternative. Count failures on the first attempt, even if a retry succeeds.

## Two-minute switching check

It tells whether the thumb and the pinch can share one hand. There is nothing to remember or count.

1. Open the [test build](https://niclasj79.github.io/TwinT9/pinch/) on the headset. Select **Practice and tests**, **Check my gestures**, and then **Start check**.
2. Hold your hands as if around a phone. The check starts by itself.
3. Do what the text above the circles says. It ends with **Pass**, **Repeat** or **Not yet**.

The check runs on the real keyboard. For each hand there are two practice rounds, then twelve prompts that alternate: a swipe or a tap, then a pinch that turns to an option. So every prompt needs a switch. A wrong input says what the headset saw, and the same prompt waits for the right one.

An earlier check asked for twenty taps in a row and then twenty pinches in a row. It passed with 79 of 80, but typing failed, because typing switches all the time. A pass in that check no longer counts.

| Result | Rule | Decision |
| --- | --- | --- |
| Pass | At most 2 of 24 prompts got a wrong input, or an accident just after the right one | Continue with the speed test. |
| Not yet | More than that. Inputs from the resting hand count too | Copy the result. It names what went wrong. |
| Repeat | A hand was lost more than 3 times | Raise the hands a little and repeat. |

The last lines of the result help to tune the app:

| Line | What to decide from it |
| --- | --- |
| Just before a pinch | Times close to 200 ms mean that accidents may come even earlier. `BEFORE_MS` in [hand.ts](../src/hand.ts) is then too short. |
| Just after one | Times close to 250 ms mean that `AFTER_MS` is too short. |
| Wrong, with "just after it" | An accident that got through the filter. |
| Another choice | The steps are too small, or letting go moves the wrist more than expected. |

Letting go of nothing is not a fault. Nine seconds without the right answer is. The rules are in [check.ts](../src/check.ts).

## Speed test

Select **Practice and tests**, then **Compare with the Quest keyboard**. Again there is nothing to remember, choose or note. One green button does the next step.

1. TwinT9 in VR: seven English sentences. Each starts by itself when both hands rest. The last one has a name and runs over two lines. A test proves that swipes, taps and pinches are enough for all of them.
2. VR closes by itself. The page asks for the same seven sentences with the Quest keyboard. Use hands, not controllers, and do not dictate.
3. Two questions, one at a time: which keyboard was more comfortable, and which let you keep your eyes on the text.

One session takes about ten minutes. Every second session starts with the Quest keyboard, because the second keyboard gains from sentences that were just typed. A break at any point goes on at the same sentence. **Skip sentence** leaves a sentence out for both.

| Result | Rule | Decision |
| --- | --- | --- |
| Pass | Two sessions in a row average at least 80% of the Quest keyboard's speed | Continue. The test ends early. |
| Slower, but better to use | Four sessions without a pass, and TwinT9 is chosen at least three times on the same question | Decide whether the gain is worth the speed. |
| Stop | Anything else after four sessions | Stop the project's input model. |

Speed is the total over all sentences finished with both keyboards, so mistakes and corrections count. The same sentences return every time, so both speeds are higher than for new text. The rules are in [speed.ts](../src/speed.ts). Results stay on the device. Each way of typing has its own results. The speed with the design before this one is shown for comparison.

## 1. Before wearing the headset

- With Node 22.18+ or 24, run `npm ci`, `npm test` and `npm run build` from the repository root. The tests cover the bindings, alphabet, composer, pose gate and XR input.
- [WebXR tests](../tests/webxr.test.mjs) use Meta’s [IWER](https://meta-quest.github.io/immersive-web-emulation-runtime/scripting-hands.html) to exercise tracked joints, gamepad edges, ray hits and text entry. The left hand points at 72 Hz and the right at 90 Hz. These are simulated rates. The tests run on the CPU and do not measure headset performance or recognition accuracy.
- Replay a held signal for three frames, a release, then a second press. Expect two inputs. Replay both hand sources in reversed array order. Expect identical results.

## 2. Establish that this browser can run the demo

On a Quest 3 or 3S, enable hand tracking, open [TwinT9](https://twint9.niclasj.chatgpt.site/) and choose **Enter VR**. Allow hand access. Add `?trace=1` to record what each hand is recognized as. For each hand, perform left, right, forward, backward, side tap and fingertip pinch ten times each. Record the observed button and any extra signals. Expect 5, 6, 7, 8, 9 and 0 respectively. Verify that menu input never edits text.

If a hand lacks required buttons or they do not follow the expected mapping, stop the typing trial on that configuration. Report the profile and raw observations. Never count an emulation pass as device support.

### Record a session

Select **Practice and tests**, then **Record a problem**. Enter VR, run the checks below and exit. The summary answers the first questions. **Save full log** stores up to the last ten minutes, with one row per frame.

| Summary line | What to decide from it |
| --- | --- |
| Dropped, with reasons | Whether the 120 ms swipe window or the pose limits in [hand.ts](../src/hand.ts) need to change. `tracking` means the hand was not visible. |
| Accepted late | How often the swipe window saved a letter. Check these against letters nobody meant to type. |
| Refused by the text rules | A recognized gesture on the wrong key, not a tracking miss. |
| Taken back before a pinch, short pinches | How often the headset reports accidents around a pinch. The full log has their times. |
| Choices | How often a pinch was let go on nothing. Many of these mean that the first turn is too large. |
| Recognized in order | Whether one gesture is taken for another. Repeat one and look for others in the run. |
| Frame interval, interface redraws | Whether redrawing the panels costs frames. |

The log holds no entered text, but the order of swipes can reveal it. Use synthetic phrases and keep saved logs out of Git.

## 3. Interaction checks

Repeat each asymmetric case with left and right exchanged where applicable.

| ID | Action | Expected observation |
| --- | --- | --- |
| H01 | Close with ×, point at the field to reopen it, then curl both hands. Turn and move the head. | The panel stays in the room. No carried-over click. Both circles are ready. |
| H02 | Enter *hello*, tap left, then tap right. | *hello* gains one space, then reopens with its five groups. |
| H03 | Point with the right hand while swiping left with the left. Hold the ray over × without clicking. | The left hand still types. Nothing closes. |
| H04 | Enter `4663`. Pinch right and hold for five seconds, let go. Pinch again, turn to the third word, let go. | Nothing, then exactly *gone* and one space. |
| H05 | Enter *home*. Turn the left ring to each mark and back to the start, let go. Then enter a question mark and tap right. | Nothing, then *home?*, then *home* reopens. |
| H06 | In SV enter *räksmörgås* and *smör* by swipes only. | Both words appear without pointing. |
| H07 | Open 123 and ?!# in turn while the other hand types. Curl the pointing hand. | The typing hand keeps its letters. The tray closes. No unsolicited edit. |
| H08 | Start pointing with a pinch already held, wave across ×, release, then pinch ×. Reopen. | The first action does nothing. The deliberate close preserves the draft. |
| H09 | Change pose mid-pinch, hide one hand, restore it, then open the headset menu. | No phantom space, deletion or mark. Recover without replay. |
| H10 | Hold the right ring on a word and swipe with the left hand. | The swipe survives. The ring goes back to nothing with the new words. |
| H13 | Pinch with the left hand and turn outward to each symbol, up to =. | Each one can be reached in comfort. The headset menu stays closed. |
| H14 | Write *I'm* twice: swipe I and M and choose it, then swipe I, turn outward to ', swipe M. | *I'm* both times. |
| H15 | Move the hands apart, together, down and up while typing. | The circles stay side by side with the text on top. Only the lines stretch. |
| H11 | Swipe a name that is not offered. Turn the right ring to Spell…, swipe each letter, tap left. Swipe the same name again. | No invented word. The name is accepted once, and offered first the second time. |
| H12 | Turn away 90° and choose Recenter, or hold the headset's own button. | The panel returns ahead of you, level, with the text intact. |

Check the visible labels in both languages. In Swedish verify that *far* and *får*, *bar* and *bär*, and *mor* and *mör* can each be reached with the right ring.

## 4. Decide whether to proceed

Use these provisional targets for the first prototype. Run 20 type → point → type cycles per hand per participant. Split them between digits and Spell. Include at least one first-time user. Keep timing traces local and use synthetic text.

- **Safety of input** — zero accidental closes, double commits, cross-hand edits or tap/pinch substitutions. Investigate every occurrence before continuing.
- **Continuity** — at least 19 of 20 clean first attempts per hand. A clean cycle selects the intended target once and accepts the first deliberate return gesture. Report both hands separately.
- **Timing** — log the first frame meeting the pose criteria, the first visibly enabled frame, accepted pinch, return posture and first accepted swipe. Aim for p95 at or below 150 ms from pose evidence to a usable HUD in both directions. Report frame rate and sample count. This excludes the human motion before pose evidence.
- **Effort** — compare the left ring for a comma with the ?!# tray. Alternate trial order. Report extra actions, retries and median time to the next correct character. Ask beginners which hand was ready to type and which could click before explaining the indicators.

Record each failed case with its ID, expected and actual output, event order and repro steps. Keep recordings, raw joint traces and personal text out of Git.
