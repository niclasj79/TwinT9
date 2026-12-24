# TwinT9 spatial writing

**Design proposal · 25 December 2026 · Open for review**

**Decision requested.** Should the next prototype give the text field a stable place in the scene and let writers put the gesture maps away? Build the stable layout first. Test how much guidance people need before choosing a default.

Imagine replying to a message while seated. Your forearms stay supported, your thumbs move against your index fingers, and you watch the reply take shape. When the prediction is wrong, you can preview the alternative in the sentence, confirm it and keep typing. The central hypothesis is that this will reduce reaching and interruptions without increasing correction effort. Speed, comfort and attention are open questions.

## What exists today

Open the [integrated build](https://niclasj79.github.io/TwinT9/) in Quest Browser, enable hand tracking, choose **Enter VR**, allow hand access and set the controllers down. The reviewed [source revision](https://github.com/niclasj79/TwinT9/tree/867d2ad2cd5f2955ca16381cb9c5245cb5be429d) was published through [GitHub Pages](https://github.com/niclasj79/TwinT9/commit/ecc0b1e2695bc6b247ec58871e2b4784826dc9f3). It differs from the [original interaction spec](interaction.md) on main. Use the [integrated gesture map](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/contracts/gestures.json) when reproducing these examples.

| Current build after a 45° turn | Proposed writing view at the same moment |
| --- | --- |
| ![Quest simulation showing the right pad obscuring the Sprint card. The draft says good while home is highlighted.](writing-current.jpg) | ![Concept showing home underlined in the sentence above three choices, with a right pinch prompt.](writing-proposal.jpg) |

The left image comes from a Quest 3 browser simulation. The right image is a mockup using the same simulated scene. It illustrates the reading order. Panel size and depth still need headset trials.

Three observations motivate the change.

- **The panels can collide.** The [panel rig](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/xr-panels.ts) places the pads 90 cm ahead of the headset and anchors Sprint in the room. Turning 45° during the [browser trial](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/tests/trial.js) put Sprint behind the right pad.
- **The writer has to reconcile two words.** The draft on the left still reads *good* while the wrist selector on the right highlights *home*. The current [interface](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/hud.ts) also leaves narrow slices of the recessed selectors visible at rest.
- **The first lesson is inconsistent.** The launch page teaches wrist rolls. Help leads with palm-out pointing. The default Sprint screen asks for language and scoring decisions before the writer has tried a swipe.

The standard emulator trial passed. An instrumented capture run missed a right-wrist selection. Repeat that transition on hardware before attributing the miss to recognition, timing or the capture setup. The synchronized video illustrates movement only. It provides no measured performance comparison.

## First prototype

### 1. Keep the text stable

Place a short reply field in the WebXR scene at a comfortable reading position. Start with the existing 90 cm distance as a test condition. Keep the text, candidate row and any visible maps in one coordinate frame. Hide Sprint outside practice. During a challenge, dock the prompt above the field and move setup controls out of the way.

Start with a pinned field and an explicit **Recenter** control. In a separate follow mode, allow small head movements without moving the field. For a sustained turn, ease the workspace toward the new heading and keep it level. Headset yaw alone can confuse a glance with a torso turn, so offer **Pin here** at any time. Freeze repositioning while a choice is in progress. Never let a moving target turn a held pinch into a click.

### 2. Let the writer choose the amount of guidance

| View | What stays visible | What appears on demand |
| --- | --- | --- |
| Learning | Draft, both labeled gesture maps and hand readiness | One animated thumb demonstrating the next gesture |
| Practised | Draft and compact left and right direction cues | Full map for the hand that needs help |
| Fluent | Draft and caret | Predictions, punctuation, tracking warnings and help |

Start new users in Learning. Let them choose a quieter view and restore both maps in one action without losing the draft. Keep a reachable help control in every view. Avoid automatic changes during a word. Hide inactive selectors completely, including their hit areas. Keep language, spelling, digits and exit available from a secondary menu.

### 3. Show exactly what a gesture did

Use the existing mint left hand and violet right hand. Pair color with direction, labels and shape. A recognized swipe briefly highlights its letter group near the draft. In Learning, also show a short directional stroke at the thumb. Base it on the accepted event so it remains legible even when the thumb is occluded. Try subtle hand shading and fingertip highlights. Keep sustained motion and sound optional.

| Event | Visible result |
| --- | --- |
| Uncommitted input | Underline the changing word. Keep committed text steady. |
| Acceptance | Remove the underline, advance the caret and indicate the inserted space. |
| Rejected attempt | Leave the draft intact and briefly indicate why, when known. Distinguish a Sprint rule from lost tracking. |
| Tracking loss | Mark only the affected hand unavailable. Cancel its pending selection. Require release before accepting a new pinch. |
| Wrong word accepted | Offer **Undo word** to restore its groups, exact letters and choices, removing its automatic space. Keep the right tap as single-step deletion. |

Preserve independent hands. A left side tap accepts an exact prediction and adds a space. A fingertip pinch selects a highlighted item. Protect Swedish Å, Ä and Ö as exact letters. If the opposite hand changes the draft during selection, invalidate the old choice and require a fresh selection.

## The interaction to get right

Use **Come home now.** in English. This example exposes an ambiguity that a demonstration of perfect predictions would miss.

1. Swipe the groups for *Come* and tap the side of the left index finger to accept.
2. Enter **GHI → MNO → MNO → DEF** (`4663`). The integrated predictor offers *good*, *home* and *gone*. Underline *good* in the sentence.
3. Roll the right wrist inward to *home*. Preview **Come home** in place with *home* underlined. Keep the same underlying groups. Returning to neutral without pinching restores *good*.
4. Pinch once to commit *home* and one space. Hold and release without repeating. Type *now*, then roll the left wrist and pinch the period. The result is **Come home now.**

Keep the choices directly under the draft. Begin with a flat row and a clear selection marker. Compare it with a shallow arc that brings the chosen word slightly forward and gives one optional tick per change. Keep the [existing wrist selection and pinch lock](https://github.com/niclasj79/TwinT9/blob/867d2ad2cd5f2955ca16381cb9c5245cb5be429d/src/wrist.ts) constant during this comparison. Offer pointing as a fallback for limited wrist motion.

## First use and the public demo

Aim for a roughly 30-second guided introduction, with no timeout. Show a relaxed hand, demonstrate one swipe, wait for the user to mirror it, then guide *Hello*. Teach left tap, right tap and the *good / home* choice. Let the user repeat or skip each step. Make the browser instructions and in-headset help teach the same sequence.

Open on a short reply inside the page. Let people try an untimed message and dismiss the input aids while keeping their text. Put **Sentence Sprint** and the [system keyboard comparison](https://twint9.niclasj.chatgpt.site/sprint/?native=1) in Practice. Explore passthrough later. The proposal covers text fields inside TwinT9's WebXR experience. Cross-application input would require separate platform work.

## What could overturn this direction?

| Risk | Cheaper alternative | Evidence that would change the decision |
| --- | --- | --- |
| Following the viewer makes text drift during reading | Pin the field and provide manual recentering | Writers frequently stop reading or chase the moving field. |
| Hiding maps turns typing into a memory test | Keep compact maps visible | Returning users reopen maps often or make more directional errors. |
| Hand effects draw attention away from the message | Show feedback at the caret alone | Looking down increases or people miss changes to the draft. |
| Wrist motion is unreliable or tiring | Keep the flat row and direct selection | Repeat attempts, accidental choices or discomfort outweigh reduced reaching. |
| A changing inline preview looks like an unwanted edit | Leave the draft fixed and emphasize the selected candidate | People cannot say which word is committed or what a pinch will accept. |

## Build and test in order

1. **Fix layout first.** Retain both maps. Test seated and standing, looking down, turning 45° in either direction, recentering and returning from tracking loss. No overlapping primary controls, inaccessible targets, lost drafts or unintended commits.
2. **Test writing and recovery.** Compare full and compact maps with the same predictor. Include a novice and a returning writer, a deliberate wrong choice, a held pinch, an opposite-hand swipe, an unknown name and *Hej, Åsa*. Extend the [Quest test plan](test-plan.md) to wrist selection. Use its provisional goal of 19 clean first attempts out of 20 per hand, with zero accidental commits or cross-hand edits. Report failures individually.
3. **Test attention and effort.** Compare TwinT9, controller rays and two-finger tapping on the same headset. Rotate method order and use matched phrases, practice time and correction rules. Use Strict mode for timed runs. Forgiving mode suppresses some errors. Record completion time through final punctuation, corrections, abandoned attempts, hand travel and self-reported fatigue. Count errors at the first attempt to finish, since Sprint only completes a correct sentence. Record observed looks toward the hands separately from measured gaze. Keep raw traces local and use synthetic text.
4. **Add polish selectively.** Test hand trails, curved selectors and automatic following one at a time. Keep a simpler fallback whenever an effect increases correction effort or discomfort. Report first-use and practised results separately.

**Questions for an independent reviewer**

- Where would you anchor the field during a conversation, and what should happen when the writer looks away?
- Which single cue would you keep if both maps disappeared?
- Would you trust a wrist preview to replace a word inline? What would make cancellation obvious?
- What outcome would justify learning eight swipe directions if typing speed were equal across methods?
