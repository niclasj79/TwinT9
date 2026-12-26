# WebXR implementation

**Target** — a standalone, hands-only page in Meta Quest Browser on Quest 3 or 3S. The demo owns its text field. System-wide text entry is a separate future integration.

## First build

[Open the practice build](https://twint9.niclasj.chatgpt.site/). The field is focused on entry. Pinch × and then the field to exercise refocusing.

- [main.ts](../src/main.ts) starts WebXR from a trusted button click and opens the practice and test pages.
- [xr.ts](../src/xr.ts) reads the frames and rays. [hand.ts](../src/hand.ts) checks each device and gates button edges against its pose.
- [trace.ts](../src/trace.ts) keeps the opt-in session log in memory. [trial.js](../tests/trial.js) is the development simulation.
- [session.ts](../src/session.ts) orders simultaneous events. [composer.ts](../src/composer.ts) maintains the draft and ranks local matches. [hud.ts](../src/hud.ts) draws the panel and defines the hit areas. [rig.ts](../src/rig.ts) places the keyboard between the hands, and [hand-keyboard.ts](../src/hand-keyboard.ts) puts its parts together. [card.ts](../src/card.ts) draws the text, [wheel.ts](../src/wheel.ts) moves the letters, [ring.ts](../src/ring.ts) the ring of a held pinch and [lead.ts](../src/lead.ts) the lines to the hands. [page.ts](../src/page.ts) shows the same keyboard on the page. [calm.ts](../src/calm.ts) and [hero.ts](../src/hero.ts) draw them. [dial.ts](../src/dial.ts) measures the turn of the wrist.

## Headset design and trial

Prove the two hand transitions on real hardware before investing in a large dictionary. Use TypeScript, Vite, Three.js and WebXR types. Bundle locally for the device trial, serve over HTTPS and request an `immersive-vr` session from a user action with `hand-tracking` required. Handle denied access, unavailable immersive sessions and missing hand support with an explanatory screen and a retry. Keep the desktop test harness visibly separate.

Use `WebGLRenderer.xr` and `setAnimationLoop`. Follow the hands with the letters and the text, using the placement rules in [rig.ts](../src/rig.ts). Pin the panel for rare actions 1.1 m ahead of the viewer at a drop of 12°, level and facing the viewer, 0.825 m wide. Pin it when a palm opens, on Recenter and when the reference space resets. Check legibility in the headset. Use a single panel mesh with a CanvasTexture or equivalent, and the same rectangle data for drawing and hit testing. Transform a ray from `targetRaySpace` along local −Z into the same reference space. Use `THREE.Raycaster` against the panel and map the hit UV into the UI, accounting for the texture's vertical axis. Ignore hidden and disabled controls.

## Read the two hands

Work from `XRSession.inputSources` and match each `source.hand` by `handedness`, regardless of enumeration order. Ignore controllers and unassigned sources. Keep history per source, clearing it on removal or replacement. The hand's own `source.gamepad` is the input, even on a hands-only device.

| Quest hand button | Role in TwinT9 |
| --- | --- |
| 0 | Index fingertip pinch. At rest: hold, turn and let go for a mark or a symbol (left) or a word (right). While pointing: select |
| 1–3 | Unused |
| 4 | Reserved for menu, never a keyboard action |
| 5 / 6 | Left / right swipe |
| 7 / 8 | Forward / backward swipe, drawn ↑ / ↓ |
| 9 | Thumb tap on the side of the index |

Confirm the [binding data](../contracts/gestures.json) using a diagnostic view of profiles, mapping, button count and edges per hand. The adapter accepts `oculus-hand` or `meta-quest-hand` with `xr-standard` and at least ten buttons. Validate both actual hand sources. With unknown profiles, absent buttons or unverified ordering, report unsupported input and offer diagnostics. Do not silently substitute pinch for tap. These indices are specific to the Quest hand layout.

Sample `buttons[i].pressed` every XR frame and consume the rising edge once. Keep sampling suppressed buttons to avoid replays. Seed the previous state from the first frame and rearm after release. Use **one** pinch path, button 0, with no second action from WebXR select events or Three.js pinch events. A recognized swipe direction already uses wearer coordinates. Do not mirror the left hand again.

## Make the mode visible before the click

1. Read wrist, index and little-finger metacarpophalangeal joints plus index, middle and thumb joints using `XRFrame.getJointPose`. Compute a handedness-correct palm normal from the wrist and the two knuckles. Check it against the viewer-to-hand direction. Verify normal signs with both palms. Normalize finger distances by palm width.
2. **Typing evidence** is a loose curl with thumb near the side of the index. Allow the thumb to move throughout a swipe. **Pointing evidence** is a palm facing away from the wearer with fingers relaxed out of the typing curl and a valid target ray. Latch pointing during the actual pinch while palm orientation and tracking stay valid. A valid emulated ray can also exist while typing.
3. Use separate entry and exit thresholds, with short time-based stabilization. The prototype allows 45 ms to stabilize a new pose and fades the pad over 90 ms. Tune from traces. The fade must never delay an enabled input. A tracking gap is not a transition gesture. Cancel that hand's pending input immediately and require a clean release before rearming.
4. An ambiguous pose starts neither action. Quest reports a swipe as the thumb lifts, and that lift can briefly spoil the measured curl, so a swipe or side tap still counts for 120 ms after its hand was last settled in typing. An overlapping signal, a menu or lost tracking closes that window at once. Ignore side tap and swipes in pointing. Suppress conflicting simultaneous events on a single hand and require release. On pointing entry show the ray and controls immediately, then require an open sample before the first pinch. On return, preserve the first new swipe. Releasing a pinch is never a tap.
5. Freeze input on session blur, system menu or session end. Clear all pressed states and targets, preserve text and rearm after valid tracking. Never turn a system gesture into a click.

## Keep the pinch and the thumb apart

The thumb brushes the index finger on its way to the fingertip and back. The headset can report that as a tap or a swipe. An earlier build accepted them 45 ms after the pose looked right, and it accepted a pinch only within 120 ms of typing. The first typed letters nobody meant. The second lost pinches when the thumb was slow. [hand.ts](../src/hand.ts) now works as follows:

1. **Any pinch outside pointing opens the ring.** It enters nothing by itself, so it needs no settled pose first.
2. **A pinch is meant once it lasts 160 ms or turns to an option.** A shorter one is ignored, and a tap that came with it counts. A tap near the fingertip can look like both.
3. **When a pinch is meant, a swipe or tap from the last 200 ms before it is undone.** The text goes back to exactly what it was.
4. **While it is held, only the turn counts.** The turn is measured about the forearm, from the wrist and two knuckles, relative to the hand's pose when the pinch began. Toward the other hand is positive, and on the left hand the sign decides between marks and symbols. Going back a step needs 2.5° extra, so trembling at an edge changes nothing.
5. **It must stay open for 60 ms to count as let go.** Tracking can flicker while the wrist turns. A hand may vanish for 200 ms. After that, the pinch ends and enters nothing.
6. **Letting go uses the option from 70 ms before.** Opening the fingers can jerk the wrist.
7. **For 250 ms after letting go, swipes and taps are ignored.** The core of the circle keeps a gap for as long. After pointing, the pause is 150 ms.

These times are estimates. The check and the session log report how close real accidents come to them.

## Share one composer

Use separate input adapters and a pure text reducer. Keep one state per hand, one draft per field and one immutable list of visible targets per frame. Process events in observed time order. For an exact frame tie, take direct entries first, left then right, followed by pointer actions, left then right. Record ties because their physical order is unknowable. Deduplicate identical pointer hits on the same target in the same frame. Keep both independent direct entries.

Bind suggestion IDs to the draft revision. Reject stale or hidden targets instead of picking a different word under a moving ray. If a click on × wins, stop routing to that field. The demo includes [example words](../contracts/examples.json) and a small set of alternatives. In the version 6 contract, each word’s `tokens` string holds one swipe digit per letter. In Swedish, å and ä belong to group 2 and ö to group 6. Spell replaces a digit with a literal letter, and the matcher then checks that exact letter. Exact-length words rank first, in word-frequency order. Do not send hand data or entered text to a service.

## References

- [Meta Quest Browser hand input](https://developers.meta.com/vr/documentation/web/webxr-hands/) covers the hand ray, joint poses and system gestures.
- [Meta IWER hand scripting](https://meta-quest.github.io/immersive-web-emulation-runtime/scripting-hands.html#microgestures) identifies the Quest button indices and describes how to simulate them. Use emulated hand sources with gamepads for this test.
- [WebXR Hand Input](https://www.w3.org/TR/webxr-hand-input-1/) defines the joint interface. The standard alone does not guarantee Quest microgesture buttons.
- [Three.js WebXRManager](https://threejs.org/docs/pages/WebXRManager.html) and the [hand input example](https://threejs.org/examples/webxr_vr_handinput.html) cover rendering and session integration.
