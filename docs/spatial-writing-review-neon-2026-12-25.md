# TwinT9 spatial writing — design review

**Follow-on design review · 25 December 2026 · Reviewer: Gemini Neon · Baseline: `main` (`8ec2d5e`) and integrated build (`867d2ad`)**

> **Review methodology.** To avoid anchoring on the proposed solutions, Part 1 was formed strictly from [TwinT9-demo.mp4](../captures/TwinT9-demo.mp4), [TwinT9-three-way.mp4](../captures/TwinT9-three-way.mp4), [writing-current.jpg](writing-current.jpg), [interaction.md](interaction.md), [gestures.json](../contracts/gestures.json), the integrated build (`867d2ad`: `src/wrist.ts`, `src/xr-panels.ts`, `src/xr.ts`), and only the problem framing of [spatial-writing.md](spatial-writing.md#L1-L26). Part 2 evaluates the proposed solutions ([spatial-writing.md](spatial-writing.md#L27-L98) and [writing-proposal.jpg](writing-proposal.jpg)) against that baseline.

---

## Part 1: First-Principles Review of the Current Interaction Model

Credit where it’s due: the thesis in [TwinT9-three-way.mp4](../captures/TwinT9-three-way.mp4) attacks the right enemy. Mid-air QWERTY raycasting and two-finger air-poking fail on gross-motor fatigue (shoulder abduction / "gorilla arm"), high Fitts’s Law travel across 26+ keys, and zero tactile stop. Moving input to **microgestures with tactile self-contact** (thumb on curled index finger, supported forearms) is a genuinely strong physical foundation.

That said, challenging the current interaction model from spatial human-factors first principles exposes **five structural weaknesses**—several deeper than panel overlap.

### 1. Spatial reference frames and optical ergonomics fight the human visual system

- **Hard 6DoF head-locking dense UI is an anti-pattern.** Placing the pads strictly head-locked at `0.9 m` (`xr-panels.ts` / [xr.ts](../src/xr.ts#L299-L301)) fights the vestibulo-ocular reflex (VOR). When you try to turn your head slightly to inspect the right pad or the prediction menu, the UI flees with your skull, forcing uncomfortable off-axis eye saccades.
- **Mixed coordinate frames guarantee collision.** Head-locking the keyboard while world-locking the task (`TWIN T9 / CHALLENGES` in [writing-current.jpg](writing-current.jpg)) violates spatial ownership. In real spatial computing, the conversation or document owns the world space; the keyboard is a subordinate tool and must never float *through* or *over* the thing you’re replying to.
- **`0.9 m` sits inside a comfort dead-zone on Quest 3.** Quest 3’s optical focal plane is ~`1.3 m`. At `0.9 m` with two side-by-side panels spanning ~`0.73 m` (~44° horizontal FOV), the user gets both vergence-accommodation strain and peripersonal-space crowding.
- **Inverted visual hierarchy.** In [writing-current.jpg](writing-current.jpg), the text you are authoring is crammed into a small single-line box at the top of the *left* pad while two giant D-pads dominate the center of view. Writing tools must make the **text** the hero, not the keyboard.

### 2. Severe split-attention and the "demo video illusion"

Comparing [TwinT9-demo.mp4](../captures/TwinT9-demo.mp4) and [TwinT9-three-way.mp4](../captures/TwinT9-three-way.mp4) with [writing-current.jpg](writing-current.jpg) reveals three perceptual gaps:

- **Dual-location reconciliation.** The demo videos center the text and drop predictions neatly below it. In the actual XR build, text sits top-left (`Hello, good`) while predictions pop up over the *right* pad (`home`)—forcing a ~25° gaze jump across panels to reconcile two conflicting words.
- **Eye-level demo hands vs. lap-level real hands.** Both videos place translucent hands right next to the pads in central vision. In seated reality ("forearms supported"), your hands sit 45°–60° *below* your gaze line—often outside the headset’s lower FOV and near the edge of Quest’s downward optical tracking frustum (where laps, sleeves, desks, and inward curl cause self-occlusion).
- **Mid-word T9 morphing triggers constant false-error alarms.** Watch `home` in [TwinT9-three-way.mp4](../captures/TwinT9-three-way.mp4) (`I → in → ion → good`). Every intermediate swipe looks visually "wrong," pulling foveal gaze relentlessly onto the text box to verify whether you mis-swiped or T9 is simply mid-word—directly competing with looking at the D-pads as a novice.

### 3. Biomechanics and stimulus-response (S-R) mapping friction

- **Thumb swipe axes are biomechanically asymmetric.** Sliding your thumb *along* the length of your curled index finger (proximal-distal) has a clean ~3–4 cm tactile rail. Sliding *across* the narrow ridge of the index finger (`↑`/`↓`) has ~1.5 cm of runway, slips easily, and is more prone to optical occlusion. Putting high-frequency letters (`E`, `D`, `O`, `N`, `M`) on `↑`/`↓` (`DEF`, `MNO`) taxes the weaker motion axis.
- **Mirrored anatomy vs. translational mapping.** Human hands are mirror-symmetric, not translation-symmetric. Extending the thumb distally along the index finger is the *same* motor program on both hands, yet it maps to `→` (`PQRS`) on the left and `←` (`GHI`) on the right.
- **Non-monotonic cross-hand letter layout hurts chunking.** In the integrated build and demo videos:
  - Left: `← ABC`, `↑ DEF`, `↓ MNO`, `→ PQRS`
  - Right: `← GHI`, `↑ JKL`, `↓ TUVW`, `→ XYZ`

  Reading across the middle row gives `ABC | Space | PQRS` — `GHI | Delete | XYZ`, jumping backwards alphabetically (`P → G`), and moving `W` from `WXYZ` to `TUVW` breaks legacy T9 muscle memory. Meanwhile `main`’s [interaction.md](interaction.md#L29-L35) uses a completely different layout. That raises the learning cliff dramatically.

### 4. Overloaded input grammar and fragile wrist kinematics

The integrated build (`867d2ad`) stacks **three distinct input modalities** onto the same bare hands with implicit pose transitions and zero physical detents:

1. **Discrete thumb microgestures** (4 swipes + side-tap per hand).
2. **Continuous 1D wrist-roll + pinch** (left wrist = 13 symbols / 10 digits; right wrist = predictions).
3. **2D reach-to-ray** (moving wrist horizontally >8 cm for 80 ms summons a ray).

Inspecting the actual thresholds in `867d2ad` (`src/wrist.ts` and `src/xr.ts`) exposes a major biomechanical risk:

- **Angular precision vs. range trap.** Right wrist uses **7° per slot**; left wrist uses **4° per slot** (`123`) and **3° per slot** (13 symbols: `. , ? ! ” - _ / ( ) å ä ö`), engaging at **1.35°** (`ENGAGE_DEG = 1.35`, `HYSTERESIS_DEG = 0.7`) or `pinchGap < 0.52`.
- Optical palm-plane roll jitter on Quest 3 at lap height—plus natural pronation during a thumb-index pinch—easily exceeds `1.35°–3°`. A 3° target width guarantees Midas-touch popups and Heisenberg slot-slips right as the user pinches. Conversely, widening steps to a reliable 12°–15° means a comfortable ~50° wrist roll can only hold **3–4 items**, making a 13-item symbol strip biomechanically unviable on a wrist roll.
- **Side-tap vs. fingertip-pinch proximity.** The side of the middle index phalanx (Space / Delete) and the index fingertip (Pinch) are ~1.5–2.5 cm apart. Coupling `pinchGap < 0.52` into wrist engagement makes unintended transitions between Space/Delete and wrist-pinch almost inevitable at typing speed.
- **Invisible drifting neutral.** Auto-recentering neutral after stillness (`FOLLOW_MS = 1500`, `REST_ROLL_MS = 4000`) means there is no proprioceptive "zero." Shifting posture or pausing to think silently relocates the dial under the user’s hand.

### 5. What the demo videos hide about real writing (the 80/20 trap)

- **Matched-timing choreography hides error and disambiguation cost.** [TwinT9-three-way.mp4](../captures/TwinT9-three-way.mp4) explicitly matches timing across methods and avoids out-of-vocabulary words, names, numbers, emails, Shift/acronyms, mid-sentence editing, and newlines.
- **High-frequency Swedish letters (`Å`, `Ä`, `Ö`) and OOV `Spell` break the low-effort loop.** The moment you need a name not in the dictionary—or `å/ä/ö` at slots 10–12 of a 3°-step left-wrist strip, or palm-out ray pointing on `main`—you lose the eyes-free, low-effort advantage and fall into a slower workflow than QWERTY.
- **Linear backspace only.** With no cursor navigation, fixing a typo two words back means destroying everything typed after it.

---

## Part 2: Review of the Proposed Solutions

Evaluating [spatial-writing.md](spatial-writing.md#L27-L98) and [writing-proposal.jpg](writing-proposal.jpg) against Part 1:

### What the proposal gets right

1. **Unifying the coordinate frame and pinning the text first** ([spatial-writing.md](spatial-writing.md#L29-L33)): Directly fixes the panel collision and VOR issues, and correctly puts the text—not the keyboard—at the center of visual attention.
2. **Inline candidate preview with acting-hand color** ([writing-proposal.jpg](writing-proposal.jpg), [spatial-writing.md](spatial-writing.md#L64-L66)): Major win. Previewing `Hello, home` inline in right-hand violet eliminates the dual-word split-attention bug completely.
3. **`Undo word`** ([spatial-writing.md](spatial-writing.md#L55)): One of the highest-leverage ideas in the document. Restoring underlying T9 groups + exact letters + choices directly neutralizes T9’s worst error-recovery cliff.
4. **Progressive disclosure (`Learning / Practised / Fluent`) and hiding inactive selectors completely** ([spatial-writing.md](spatial-writing.md#L35-L43)): Addresses the novice-to-expert transition cleanly and removes the peeking-sliver clutter from [writing-current.jpg](writing-current.jpg).
5. **Falsification rigor and phased study plan** ([spatial-writing.md](spatial-writing.md#L76-L91)): Explicitly stating what evidence overturns each bet, testing layout before polish, counting errors at first finish attempt in Strict mode, and distinguishing observed looks from measured gaze is strong UX research discipline.

---

### Where to push back hard

#### 1. Holding `wrist.ts` constant is the biggest blind spot in the proposal

Line 68 states: *"Keep the existing wrist selection and pinch lock constant during this comparison."*

- This redesigns the *visual container* while freezing the **most physically fragile interaction mechanism** (`1.35°` engage, `7°` right-wrist slots, **`3°` left-wrist slots for 13 symbols**).
- Notice that [writing-proposal.jpg](writing-proposal.jpg) only mocks the **best-case 3-item right-wrist row** (`good | home | gone`)—not the **13-item left-wrist symbol strip** (`å/ä/ö` at the far end of 3° slots) or `123` digits.
- **Recommendation:** Before running Step 2, run a 5-minute Quest 3 psychophysical sanity check on raw wrist-roll noise at lap posture. Cap wrist-roll selectors at **3–5 coarse zones (`12°–15°` each, `≥6°–8°` engage deadband)**—never 13 slots at 3°—and test a **non-roll alternative** for 3-word disambiguation (e.g., a clean discrete cycle gesture or momentary thumb-mode) if roll fails the 19/20 bar.

#### 2. Watch the inverted S-R polarity on the horizontal candidate row

Compare [writing-proposal.jpg](writing-proposal.jpg) with line 65:

- The interaction asks the user to *"Roll the right wrist **inward** to home."*
- Physically, rolling your right wrist inward moves the thumb **leftward** (toward your midline)—yet the selection highlight moves **rightward** (`good` left → `home` center → `gone` right).
- Worse, rolling the *left* wrist inward moves the thumb *rightward*. If both hands drive left-to-right strips via inward roll, **one hand will always feel backward**.
- **Recommendation:** Align highlight motion with the physical arc of the acting hand (for example, right-hand inward roll moving right-to-left, or centering the default candidate with bidirectional/radial cues matched to the forearm twist) and validate perceived direction on hardware immediately.

#### 3. Don't anchor the baseline to `90 cm`, and cut or defer Follow Mode

- **`90 cm` is a legacy head-locked HUD artifact.** Now that you are pinning the writing field in the world, start at **`1.2–1.4 m`**, pitched slightly below horizon (`-6° to -12°`) and tilted gently upward toward the eye. That aligns with Quest 3’s focal distance and feels natural for seated writing.
- **Skip automatic Follow Mode for seated writing.** Your own risk table flags why: yaw-only follow mistakes glances for torso turns. A world-pinned surface that stays rock-steady when you glance away—paired with an effortless **Recenter** (or VisionOS/Quest-style grab bar)—is almost always superior for seated message replies. Reserve lazy-follow only if you later target standing or walking use.

#### 4. Progressive disclosure (`Practised`) won't solve an unchunkable letter map—and needs hesitation-triggered peek

- Shrinking two cross-hand D-pads into *"compact left and right direction cues"* risks making labels harder to read at VR angular resolution without actually making the mapping easier to internalize.
- Two concrete upgrades:
  1. **Use hesitation-triggered ghost peek (Marking Menu pattern):** In `Practised` and `Fluent`, if the writer pauses mid-word for ~1.2 s (or holds a light peek cue), gently fade in the map peripherally without switching modes—and dismiss it the instant they swipe. That creates a true muscle-memory bridge rather than a manual view toggle.
  2. **Re-examine the 8-group mapping before locking it in:** Standardizing `PQRS / TUV / WXYZ` and making the cross-hand scan order monotonic (or clearly grouped by hand—e.g., A–L left, M–Z right—if dictionary collision stats allow) will do far more for `Learning → Fluent` graduation than UI styling.

#### 5. Keep directional thumb feedback inside the 30-second lesson only

Line 47 proposes showing a directional stroke at the thumb in `Learning`. With supported forearms in the user’s lap, thumb-located visuals are either **out of FOV** or act as **peripheral gaze magnets** that pull the writer’s neck and eyes down off the text (which the risk table on line 82 rightly suspects).

- Use an animated virtual hand **only** during the 30-second guided intro.
- During actual writing, keep all confirmation **at the caret** plus **subtle, differentiated spatial audio ticks** ([main.ts](../src/main.ts#L22-L36) already has a clean synth hook; extend it with distinct low-volume micro-ticks for swipe, confirm, wrist detent, undo, and error—audio is the best zero-gaze substitute for keycap tactility in XR).

#### 6. Rethink how `Undo word` is triggered and test realistic multi-line context

- **Make `Undo word` a zero-detour gesture:** Don't bury `Undo word` behind a ray-clickable button. When the caret sits immediately after an auto-committed word (+ auto-space), make the **first right side-tap (Backspace) reopen that word** with its original T9 groups, inline underline, and candidate row restored (a second tap then deletes a group as normal). Zero extra UI, one-tap recovery.
- **Test beyond a 2-word hero card:** [writing-proposal.jpg](writing-proposal.jpg) works nicely for `Hello, home`, but real replies wrap to 2–4 lines *underneath an incoming message thread*. Prototype a realistic mock conversation card above a 2–3 line reply box so you validate vertical gaze travel, candidate-row docking, and whether the candidate strip covers text or drifts too far from the active line.
- **Don't forget OOV / `Spell` and `Å/Ä/Ö` in `Fluent`:** Define how an expert user enters an unknown name (e.g., `Niclas`) or Swedish `Å/Ä/Ö` without crashing out of the fluent lap-height posture into arm-extended ray pointing.

---

## Direct Answers to the Four Reviewer Questions

Reference: [spatial-writing.md](spatial-writing.md#L93-L98).

1. **Where would you anchor the field during a conversation, and what should happen when the writer looks away?**
   Dock it **world-anchored** directly beneath the conversation/message window at **~1.2–1.5 m**, about **-6° to -12° below eye level**, tilted slightly upward toward the viewer. When the writer looks away (at a person, another window, or their lap), **keep it completely stationary**. Spatial stability creates trust and preserves peripheral orientation. Only move it via explicit **Recenter** (or direct grab-bar drag).

2. **Which single cue would you keep if both maps disappeared?**
   **A transient caret-anchored group echo** (a tiny, fleeting mint/violet directional glyph + letter group like `← GHI` right beneath the active caret for ~350–450 ms) paired with subtle directional audio ticks. Once fluent, you don’t need a lookup table—you need *zero-gaze-shift confirmation* that the optical tracker caught your lap-height swipe and heard the direction you intended.

3. **Would you trust a wrist preview to replace a word inline? What would make cancellation obvious?**
   **Yes—provided the wrist zone is wide enough (`≥12°–15°` steps, `≥6°–8°` engage deadband, max ~3–4 candidates) that resting or pinching doesn't jitter the text.** To make cancellation unmistakable:
   - Visually separate **committed text** (plain white), **active T9 draft** (soft dashed underline), and **wrist-previewing candidate** (acting-hand tint + solid underline + explicit `"Right pinch to accept"` pill).
   - Keep the neutral/default candidate subtly marked (`home` active, `good` tagged as neutral/base) with a tiny **roll-progress / dead-zone indicator** so you can feel/see yourself rolling back into neutral.
   - Crossing back into neutral must immediately snap the inline word back to `good`, hide the pinch prompt, and play a soft "return" tick; also let any fresh typing swipe cleanly cancel the wrist preview without requiring a pinch.

4. **What outcome would justify learning eight swipe directions if typing speed were equal across methods?**
   Three outcomes that raycasting and air-tapping fundamentally cannot match at equal WPM:
   1. **Sustained seated comfort / zero arm fatigue** over 10–30 minutes (forearms resting, near-zero shoulder elevation and wrist travel).
   2. **Unbroken visual presence**—keeping your eyes on the conversation, shared content, or people in passthrough without a giant floating QWERTY slab occluding your world.
   3. **Social discretion and future form-factor fit**—usable on a couch, airplane seat, or in public without waving arms, transferring directly to lightweight all-day AR glasses.

---

## Recommended Order of Adjustments Before Building

1. **Run a 5-minute Quest 3 wrist-roll noise and polarity test first**—don't freeze `wrist.ts`’s `3°/4°/7°` steps and `1.35°` engage threshold into the next study; resolve the left-wrist 13-symbol density problem and verify horizontal roll direction polarity.
2. **Build the unified, world-pinned layout at `1.2–1.4 m`** (skip automatic yaw-follow for now), including a realistic mock incoming message above a multi-line reply box.
3. **Wire smart Backspace-to-reopen for `Undo word`**, add caret-anchored micro-echoes + subtle audio ticks, and keep on-hand graphics strictly inside the 30-second onboarding.
4. **Add a multi-session learning check** (e.g., minute 1 vs. minute 20 / Day 2) alongside fatigue and eyes-on-content metrics—because an 8-direction T9 system will always look worse on cold minute-1 speed and only wins once the mapping shifts from visual search to motor memory.
