# TwinT9

[Open the public practice page](https://twint9.niclasj.chatgpt.site/) in **Quest Browser**, enable hand tracking and choose **Enter VR**. Allow hand access and set the controllers down. TwinT9 is a standalone WebXR keyboard built with Three.js. It runs inside this page and keeps the text and hand data local.

See [how the design evolved](docs/design-progression.md), from the first floating panel to letters around each thumb.

## Thumb Flight

Choose **Try Thumb Flight** on the practice screen or open **How to type**. The trainer opens in a separate tab and leaves the keyboard draft alone. Use **Svenska** for Swedish. With the development server running you can also open `/flight/index.html?lang=sv`.

- Tap a letter group or swipe on either pad. On a keyboard use WASD for the left hand and the arrow keys for the right. Comma, Å, Ä and Ö use separate targets.
- Practise with hints, then turn them off. Mistakes keep you on the same letter. Repeat just the missed letters or try your own phrase.
- Accuracy counts correct group or pointer selections divided by attempts. Spaces advance automatically. This exercise does not measure words per minute, prediction, or headset tracking.
- Only best scores for the preset routes are stored locally, separately by language and hint mode. Custom phrases stay in the tab.

## Experiments

Try [Default v5](https://twint9.niclasj.chatgpt.site/), [Wrists](https://twint9.niclasj.chatgpt.site/wrist/?wrist=1), or [Big Lists](https://twint9.niclasj.chatgpt.site/big-lists/). The two experiments are opt-in.

## Try “Hej, Åsa”

Leave **SV** selected. Loosely curl both hands until each pad reads **Typing**. Swipe along the side of your index finger and lift your thumb after each movement. ↑ means forward and ↓ means backward. The preview can change until the whole word is entered.

| Step | Gesture | What to look for |
| --- | --- | --- |
| Hej | Left ←, right ↑, left → | The preview settles on **Hej**. |
| Comma | Turn either palm out, aim at **,** and pinch your fingertips once. | That pad shows **Pointing**. The comma adds one space. |
| Å | Release the pinch, keep pointing and pinch **Å** one button to the right. | The word now starts with an exact å. No extra space is added. |
| sa | With the left hand in **Typing**, swipe ↓ then ↑. | The preview may show *år* after the first swipe, then **Åsa** after the second. |
| Finish | Tap the side of your curled left index finger with your thumb. | A check mark appears and a space is added. A right side tap deletes one step. |

Point at **↺** to reset and repeat with the opposite pointing hand. Try leaving the right hand pointing while entering S and A with the left. The **×** appears only while pointing and preserves the draft. Point at the field to reopen it.

![Concept drawing of the two states, with the right hand pointing at the comma while the left can still type.](docs/hand-states.svg)

## What works in this prototype

- Four swipes and a side tap on each hand give ten direct inputs. A fingertip pinch selects a word, a symbol or a control while pointing.
- The head-relative panel sits 90 cm from the viewer. Hand labels, rays and selection feedback are independent.
- Swedish and English share the familiar ABC–WXYZ groups. **Å**, **Ä** and **Ö** each have one dedicated pointer button. Pinch to enter one exact letter without changing mode or inserting a space.
- Small Swedish and English word lists demonstrate local prediction. Use **Spell** for unknown words. The spelling choices for ABC and MNO contain only the letters on those keys.
- Without a headset, click the pads and hand labels. The keyboard equivalents are WASD and Space on the left, arrows and Backspace on the right. Q and E change the left and right hand pose independently.

**Device check.** The automated suite drives the production hand reader with Meta IWER at 72 and 90 Hz. Physical gesture recognition, stereo rendering and comfort still need a Quest trial. If a pad says **Check XR**, note its reported profile and button count. The ⓘ control in VR shows the latest accepted gesture on each hand. The app requires Quest hand gamepads with microgesture buttons and never uses a fingertip pinch as a side tap.

## Develop

Use Node.js 22.18+ or 24 and npm.

```sh
npm ci
npm test
npm run build
npm run dev
```

Serve the contents of `dist/` at the root of an HTTPS origin for device testing. Localhost is suitable for desktop practice. For a development-only browser simulation on a WebGL 2 machine, append `?trial` to the Vite development URL and select **Start simulation**. The production bundle excludes the emulator.

| Reference | Contents |
| --- | --- |
| [Spatial writing proposal](docs/spatial-writing.md) | Integrated WebXR build, proposed writing view, trade-offs and headset study |
| [Interaction design](docs/interaction.md) | Hand transitions, text rules and HUD behavior |
| [Gesture map](contracts/gestures.json) · [Examples](contracts/examples.json) | Direct inputs, button IDs and letter groups |
| [WebXR implementation](docs/webxr.md) | Device assumptions and event order |
| [Quest test plan](docs/test-plan.md) | Hardware trial and acceptance criteria |
| [Contract](tests/contract.test.mjs) · [Input](tests/input.test.mjs) · [Emulation](tests/webxr.test.mjs) | Automated checks |
| [Third-party notices](public/THIRD-PARTY.txt) | Bundled software and font licenses |

## License

TwinT9’s original source code is [MIT licensed](LICENSE). Third-party software, fonts, and dictionary data retain their own licenses; see [third-party notices](public/THIRD-PARTY.txt).
