# TwinT9

**Two thumbs, one gesture per letter group.** A hand-tracked keyboard concept for Quest Browser, designed as a standalone WebXR demo using Three.js. This repository contains the design, input bindings and tests for the bindings. The app and headset trials are still ahead.

![The same Swedish keyboard in two states. On the left both hands type. On the right the left hand can keep typing while the right points at the comma. Only the second state shows the close control.](docs/hand-states.svg)

## Try the movement

1. Curl your fingers loosely. Swipe a thumb along the side of your index finger. Each swipe enters one group immediately.
2. **Tap the side of the bent index finger** with your left thumb to accept the word and add a space. The same tap on the right deletes one step.
3. **Turn either palm outward** to point. That pad changes to *Pointing*. Touch thumb tip to index fingertip to choose a suggestion, character, input mode or ×. The other hand can keep typing.
4. Release and curl the pointing hand again. Resume without a confirmation gesture.

## Start here

| For | Reference |
| --- | --- |
| Design | [HUD, hand transitions and typing rules](docs/interaction.md) |
| Engineering | [WebXR and Three.js integration plan](docs/webxr.md) |
| Bindings | [Ten direct inputs and a separate pinch](contracts/gestures.json) · [English and Swedish sequences](contracts/examples.json) |
| Verification | [Quest test plan and success criteria](docs/test-plan.md) · [Executable checks](tests/contract.test.mjs) |

**First build target** — type *Hej*, point at the comma, pinch once, curl back and finish *Åsa* without a gesture being dropped or counted twice. The composer should show **Hej, Åsa**. Then swap pointing hands.

Run `node --test` with Node.js 22 or later to verify the specification data. No packages or headset are needed for these checks. They do not measure hand recognition or prediction quality.
