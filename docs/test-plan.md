# Quest test plan

**Release question** — can a beginner type, point once and resume with either hand, without a missed letter, unwanted click or surprise close?

The device tests below are planned. Record hardware, OS, browser version, build, lighting, handedness and test language per run. Use the same short phrases for each alternative. Count failures on the first attempt, even if a retry succeeds.

## Four-minute gesture check

Do this first. It decides whether the pinch is usable. There is nothing to remember or count.

1. Open the [test build](https://niclasj79.github.io/TwinT9/pinch/) on the headset and select **Start check**.
2. Rest both hands on your lap. The check starts by itself.
3. Do what the panel shows. It ends with **Pass**, **Repeat** or **Stop**, and says what to do next.

The panel shows one gesture at a time, first as a moving picture. One dot fills per gesture, and the next gesture follows by itself. If the headset loses the hand or opens its menu, the check pauses and says how to hold the hand. Leaving VR keeps the finished gestures. The result stays on the page, where it can be copied.

| Part | Gestures | Why in this order |
| --- | --- | --- |
| 1 | 20 taps, then 20 pinches, left hand then right hand | These decide the result. If they fail, the check ends here. |
| 2 | 10 swipes in each direction, left hand then right hand | A weak direction does not stop the test, but may change the letter map. |

| Result | Rule | Decision |
| --- | --- | --- |
| Stop | More than 2 of a hand's 40 taps and pinches are seen as something else, or open the headset menu | Find another gesture for the next choice. |
| Repeat | More than 4 of a hand's 40 are not seen, or a hand is lost more than 3 times | Raise the hands a little and repeat. If the panel says TwinT9 ignored them, the app is at fault. |
| Pass | Anything else | Continue with the speed test. |

Three seconds without a gesture counts as one miss. A missed gesture that is repeated faster than that is not noticed, so the number of misses is a minimum. The rules are in [check.ts](../src/check.ts). Add `?check` to run it again after a pass.

## Speed test

Type for four 15-minute sessions, on different days if possible. In each session use both the test build and `?native=1`, in **Strict**, with the same sentences. Swap which one goes first each time. Include sentence 7, which has a name and runs over several lines.

The page shows the speed of TwinT9 in percent of the system keyboard. **Stop the project's input model if it stays below 80% and offers no clear gain in comfort or in keeping your eyes on the text.** After each session, write one line about tired thumbs, sore wrists and how often you looked at the maps.

## 1. Before wearing the headset

- With Node 22.18+ or 24, run `npm ci`, `npm test` and `npm run build` from the repository root. The tests cover the bindings, alphabet, composer, pose gate and XR input.
- [WebXR tests](../tests/webxr.test.mjs) use Meta’s [IWER](https://meta-quest.github.io/immersive-web-emulation-runtime/scripting-hands.html) to exercise tracked joints, gamepad edges, ray hits and text entry. The left hand points at 72 Hz and the right at 90 Hz. These are simulated rates. The tests run on the CPU and do not measure headset performance or recognition accuracy.
- Replay a held signal for three frames, a release, then a second press. Expect two inputs. Replay both hand sources in reversed array order. Expect identical results.

## 2. Establish that this browser can run the demo

On a Quest 3 or 3S, enable hand tracking, open [TwinT9](https://twint9.niclasj.chatgpt.site/) and choose **Enter VR**. Allow hand access. Add `?trace=1` to record what each hand is recognized as. For each hand, perform left, right, forward, backward, side tap and fingertip pinch ten times each. Record the observed button and any extra signals. Expect 5, 6, 7, 8, 9 and 0 respectively. Verify that menu input never edits text.

If a hand lacks required buttons or they do not follow the expected mapping, stop the typing trial on that configuration. Report the profile and raw observations. Never count an emulation pass as device support.

### Record a session

Open **Record a test session** on the page, or add `?trace=1`. Enter VR, run the checks below and exit. The summary answers the first questions. **Save full log** stores up to the last ten minutes, with one row per frame.

| Summary line | What to decide from it |
| --- | --- |
| Dropped, with reasons | Whether the 120 ms swipe window or the pose limits in [hand.ts](../src/hand.ts) need to change. `tracking` means the hand was not visible. |
| Accepted late | How often the swipe window saved a letter. Check these against letters nobody meant to type. |
| Refused by the text rules | A recognized gesture on the wrong key, not a tracking miss. |
| Recognized in order | Whether a tap is taken for a pinch or the reverse. Repeat one gesture and look for others in the run. |
| Frame interval, interface redraws | Whether redrawing the panels costs frames. |

The log holds no entered text, but the order of swipes can reveal it. Use synthetic phrases and keep saved logs out of Git.

## 3. Interaction checks

Repeat each asymmetric case with left and right exchanged where applicable.

| ID | Action | Expected observation |
| --- | --- | --- |
| H01 | Close with ×, point at the field to reopen it, then curl both hands. Turn and move the head. | The panel stays in the room. No carried-over click. Both maps read Typing. |
| H02 | Enter *hello*, tap left, then tap right. | *hello* gains one space, then reopens with its five groups. |
| H03 | Point with the right hand while swiping left with the left. Hold the ray over × without clicking. | The left hand still types. Nothing closes. |
| H04 | Enter `4663`, pinch right, pinch and hold, release, tap left. | *good*, *home*, *gone*, then exactly *gone* and one space. The hold counts once. |
| H05 | Enter *home*, pinch left four times, then tap right. | . , ? ! in turn, then *home* reopens. |
| H06 | In SV enter *räksmörgås* and *smör* by swipes only. | Both words appear without pointing. |
| H07 | Open 123 and ?!# in turn while the other hand types. Curl the pointing hand. | The typing hand keeps its map. The tray closes. No unsolicited edit. |
| H08 | Start pointing with a pinch already held, wave across ×, release, then pinch ×. Reopen. | The first action does nothing. The deliberate close preserves the draft. |
| H09 | Change pose mid-pinch, hide one hand, restore it, then open the headset menu. | No phantom space, deletion or mark. Recover without replay. |
| H10 | Swipe with one hand while pinching with the other. | The swipe survives. A pinch for the old word is dropped. |
| H11 | Enter a name, tap left, then point at each letter in Spell. | No invented word. The spelled name is accepted once. |
| H12 | Turn away 90° and choose Recenter, or hold the headset's own button. | The panel returns ahead of you, level, with the text intact. |

Check the visible labels in both languages. In Swedish verify that *far* and *får*, *bar* and *bär*, and *mor* and *mör* can each be reached with a right pinch.

## 4. Decide whether to proceed

Use these provisional targets for the first prototype. Run 20 type → point → type cycles per hand per participant. Split them between digits and Spell. Include at least one first-time user. Keep timing traces local and use synthetic text.

- **Safety of input** — zero accidental closes, double commits, cross-hand edits or tap/pinch substitutions. Investigate every occurrence before continuing.
- **Continuity** — at least 19 of 20 clean first attempts per hand. A clean cycle selects the intended target once and accepts the first deliberate return gesture. Report both hands separately.
- **Timing** — log the first frame meeting the pose criteria, the first visibly enabled frame, accepted pinch, return posture and first accepted swipe. Aim for p95 at or below 150 ms from pose evidence to a usable HUD in both directions. Report frame rate and sample count. This excludes the human motion before pose evidence.
- **Effort** — compare the left pinch for a comma with the ?!# tray. Alternate trial order. Report extra actions, retries and median time to the next correct character. Ask beginners which hand was ready to type and which could click before explaining the indicators.

Record each failed case with its ID, expected and actual output, event order and repro steps. Keep recordings, raw joint traces and personal text out of Git.
