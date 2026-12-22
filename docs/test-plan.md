# Quest test plan

**Release question** — can a beginner type, point once and resume with either hand, without a missed letter, unwanted click or surprise close?

The device tests below are planned. Record hardware, OS, browser version, build, lighting, handedness and test language per run. Use the same short phrases for each alternative. Count failures on the first attempt, even if a retry succeeds.

## 1. Before wearing the headset

- With Node 22.18+ or 24, run `npm ci`, `npm test` and `npm run build` from the repository root. The tests cover the bindings, alphabet, composer, pose gate and XR input.
- [WebXR tests](../tests/webxr.test.mjs) use Meta’s [IWER](https://meta-quest.github.io/immersive-web-emulation-runtime/scripting-hands.html) to exercise tracked joints, gamepad edges, ray hits and text entry. The left hand points at 72 Hz and the right at 90 Hz. These are simulated rates. The tests run on the CPU and do not measure headset performance or recognition accuracy.
- Replay a held signal for three frames, a release, then a second press. Expect two inputs. Replay both hand sources in reversed array order. Expect identical results.

## 2. Establish that this browser can run the demo

On a Quest 3 or 3S, enable hand tracking, open [TwinT9](https://twint9.niclasj.chatgpt.site/) and choose **Enter VR**. Allow hand access. Point at ⓘ and pinch to display each profile, button count and last accepted button. Hide diagnostics again to see suggestions. For each hand, perform left, right, forward, backward, side tap and fingertip pinch ten times each. Record the observed button and any extra signals. Expect 5, 6, 7, 8, 9 and 0 respectively. Verify that menu input never edits text.

If a hand lacks required buttons or they do not follow the expected mapping, stop the typing trial on that configuration. Report the profile and raw observations. Never count an emulation pass as device support.

### Record a session

Open **Record a test session** on the page, or add `?trace=1`. Enter VR, run the checks below and exit. The summary answers the first questions. **Save full log** stores up to the last ten minutes, with one row per frame.

| Summary line | What to decide from it |
| --- | --- |
| Dropped, with reasons | Whether the 120 ms swipe window or the pose limits in [hand.ts](../src/hand.ts) need to change. `tracking` means the hand was not visible. |
| Accepted late | How often the swipe window saved a letter. Check these against letters nobody meant to type. |
| Refused by the text rules | A recognized gesture on the wrong key, not a tracking miss. |
| Roll in the 150 ms before a pinch | The smallest safe step for wrist selection. A step below twice the p95 value can pick a neighbour. |
| Ray opened, recentered | Whether the resting pose in [wrist.ts](../src/wrist.ts) moves when nobody asked it to. |
| Frame interval, interface redraws | Whether redrawing the panels costs frames. |

The log holds no entered text, but the order of swipes can reveal it. Use synthetic phrases and keep saved logs out of Git.

## 3. Interaction checks

Repeat each asymmetric case with left and right exchanged where applicable.

| ID | Action | Expected observation |
| --- | --- | --- |
| H01 | The demo starts focused. Close it with ×, pinch the field to refocus, then curl both hands. Turn and translate the head. | HUD appears once and follows at about 90 cm. No carried-over click. Both pads read Typing. No × or enabled pointer targets. |
| H02 | Switch to EN. Enter `43556`, including two separate L→ swipes. Tap left, then right. | *hello* gains exactly one space then loses only that space. No cursor navigation. |
| H03 | Point with the right while swiping L←. Hold the ray over × without clicking. | Left still enters 4. Only the right status changes. Ray, controls and × appear before pinch. No close or repeat input. |
| H04 | Type `4663` with *good* ranked first. Point at *home*, pinch and hold, then release and curl. | Exactly *home* and one space. No deletion, second choice or lost first returning gesture. |
| H05 | In SV compose *Hej*. Point and pinch comma. Release, keep pointing and pinch the adjacent Å. With the left hand typing, swipe ↓ ↑ and side tap. Repeat with the opposite pointer and after accepting *Hej* with a left tap. | Each path produces *Hej, Åsa* with one space after the comma. Dragging a held pinch from comma to Å does nothing until released and pinched again. |
| H06 | Enter *räksmörgås* using [the Swedish example](../contracts/examples.json). Type *smör* with the Ö button. Repeat with MNO in place of Ö. | Seven swipes and three pointed letters (Ä, Ö, Å) produce the first word. Only explicit Ö matches *smör*. There is no space inside either word. |
| H07 | Open 123 and ?!# in turn. Check the three individual Å, Ä and Ö buttons. Use the opposite hand to type. Withdraw the pointer. | Tray opens only by pinch. Typing hand keeps its mapping. Last pointer leaving hides × and disables hit areas. No unsolicited edit. |
| H08 | Enter pointing with a pinch already held, wave across ×, release, deliberately pinch ×. Refocus. | First action does nothing. Deliberate close preserves the draft. Refocus restores it. Session stays active. |
| H09 | Switch pose mid-pinch, occlude one hand, restore it, then invoke the headset menu. | No phantom space, deletion or click. Only the lost hand pauses until system UI takes focus. Recover without replay. |
| H10 | Two simultaneous swipes, then two pointers on one suggestion. Also test a suggestion changing as the other hand types. | Both swipes survive. One suggestion commits once. A stale selection never commits a different word. |
| H11 | Enter an unknown name, choose Spell and resolve letters. Correct a composed Swedish character. | No invented completion or digits leak into the field. One delete removes one grapheme. |
| H12 | Alternate pointing hands, letting both point for a moment. Go back to typing one at a time. | Two distinct reticles. × persists until the last pointer exits. No layout jump or global reset. |

Check the visible swipe labels in both languages, including **ABC** and **MNO**. In Swedish verify *far* against *får*, *bar* against *bär* and *mor* against *mör*. Each pair differs in the second input. Entering a plain A or O group must exclude the corresponding word with Å, Ä or Ö. Spell must offer only the letters printed on the selected swipe group.

## 4. Decide whether to proceed

Use these provisional targets for the first prototype. Run 20 type → point → type cycles per hand per participant. Split them between commas and alternative words. Include at least one first-time user. Keep timing traces local and use synthetic text.

- **Safety of input** — zero accidental closes, double commits, cross-hand edits or tap/pinch substitutions. Investigate every occurrence before continuing.
- **Continuity** — at least 19 of 20 clean first attempts per hand. A clean cycle selects the intended target once and accepts the first deliberate return gesture. Report both hands separately.
- **Timing** — log the first frame meeting the pose criteria, the first visibly enabled frame, accepted pinch, return posture and first accepted swipe. Aim for p95 at or below 150 ms from pose evidence to a usable HUD in both directions. Report frame rate and sample count. This excludes the human motion before pose evidence.
- **Effort** — compare a direct comma with the punctuation tray, then try comma and Å in a single pointing pose. Alternate trial order. Report extra actions, retries and median time to the next correct character. Ask beginners which hand was ready to type and which could click before explaining the indicators.

Record each failed case with its ID, expected and actual output, event order and repro steps. Keep recordings, raw joint traces and personal text out of Git.
