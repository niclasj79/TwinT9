# TwinT9

[Open the public practice page](https://twint9.niclasj.chatgpt.site/) in **Quest Browser**, enable hand tracking and choose **Enter VR**. Allow hand access and set the controllers down. TwinT9 is a standalone WebXR keyboard built with Three.js. It runs inside this page and keeps the text and hand data local.

## Pinch test build

This branch tests one simple set of gestures against the headset's own keyboard. [Open the test build](https://niclasj79.github.io/TwinT9/pinch/) in the Quest browser. It starts with a [guided gesture check](docs/test-plan.md#four-minute-gesture-check) of about four minutes. It has not been tried on a headset yet. The [main page](https://niclasj79.github.io/TwinT9/) still uses wrist rolls and the earlier letter map.

| Gesture | Left hand | Right hand |
| --- | --- | --- |
| Swipe ← ↑ → ↓ | ABC · DEF · GHI · JKL | MNO · PQRS · TUV · WXYZ |
| Tap the side of the index finger | Accept the word you see, add a space | Delete. Right after Accept, reopen the word |
| Pinch the fingertips | Period. Pinch again for , ? ! | Show the next word that fits |

In Swedish, Å and Ä are with ABC, and Ö is with MNO. Open a palm outward to aim at digits, Spell and settings.

## Try “Come home.”

Rest your hands and curl your fingers until each map reads **Typing**. Lift your thumb after each swipe.

| Step | Gesture | What to look for |
| --- | --- | --- |
| Come | Left ←, right ←, right ←, left ↑ | The row under the word shows **ABC MNO MNO DEF**. It never changes the groups you entered. |
| Accept | Left tap | The word turns white and a space follows. |
| home | Left →, right ←, right ←, left ↑ | The sentence shows *good*, the more common word. |
| Choose | Right pinch | The sentence changes to *home*. Nothing is committed yet. |
| Period | Left pinch | **Come home.** The pinch accepts the word and adds the mark. |
| Undo | Right tap | *home* opens again with its groups. |

## What works in this prototype

- The text, its letter groups, the word choices and both maps share one panel. It is pinned in the room about 1.1 m away, slightly below eye level. **Recenter** or the headset's own recenter moves it.
- Accept always commits the word on show. On the right hand, a pinch only changes the shown word, so a tap misread as a pinch commits nothing. On the left, a misread tap adds a period, and one right tap undoes it.
- Choices follow real word frequency. Use **Spell** for names and other unknown words.
- **Practice** shows a sentence above the text and times it. The page compares Strict runs with the [system keyboard](#compare-with-the-system-keyboard). Results stay on the device.
- Without a headset, click the keys. The keyboard equivalents are WASD, Space and period on the left, arrows, Backspace and Enter on the right. Q and E switch a hand to pointing.

**Device check.** The automated suite drives the production hand reader with Meta IWER at 72 and 90 Hz. Physical gesture recognition, stereo rendering and comfort still need a Quest trial. If a pad says **Check XR**, note its reported profile and button count. The session log lists what each hand was recognized as. The app requires Quest hand gamepads with microgesture buttons and never uses a fingertip pinch as a side tap.

## Develop

Use Node.js 22.18+ or 24 and npm.

```sh
npm ci
npm test
npm run build
npm run dev
```

Serve the contents of `dist/` at the root of an HTTPS origin for device testing. Localhost is suitable for desktop practice. For a development-only browser simulation on a WebGL 2 machine, append `?trial` to the Vite development URL and select **Start simulation**. The production bundle excludes the emulator. `npm run test:trial` runs the same simulation unattended in Chromium. It needs Playwright, and `CHROMIUM_PATH` if the browser is not Playwright's own.

To tune thresholds on real hands, open **Record a test session** (`?trace=1`), enter VR, type test phrases and exit. The page then shows a summary and can save the full log. See the [test plan](docs/test-plan.md#record-a-session).

| Reference | Contents |
| --- | --- |
| [Interaction design](docs/interaction.md) | Gestures, text rules and panel layout |
| [Gesture map](contracts/gestures.json) · [Examples](contracts/examples.json) | Direct inputs, button IDs and letter groups |
| [WebXR implementation](docs/webxr.md) | Device assumptions and event order |
| [Quest test plan](docs/test-plan.md) | Hardware trial and acceptance criteria |
| [Contract](tests/contract.test.mjs) · [Input](tests/input.test.mjs) · [Emulation](tests/webxr.test.mjs) | Automated checks |
| [Third-party notices](public/THIRD-PARTY.txt) | Bundled software and font licenses |

### Compare with the system keyboard

Add `?native=1` to the address of this build. Choose the same sentence, language and **Strict**, then select Start to bring up the headset keyboard. Do not dictate or use a physical keyboard. When both keyboards have typed the same sentence, the page shows how fast TwinT9 is in percent of the system keyboard. It uses the median of the latest three runs per sentence. Follow the [speed test](docs/test-plan.md#speed-test).

## Before this build is published

The published build remains the fallback. Do not promote this one before it presents the panel on a physical Quest. Hand meshes load only after the first full stereo frame.

Run `npm test` and `npm run build -- --base=/next/`. Optional production GPU-path simulation: provide Playwright and a Chromium binary, then run `CHROMIUM_PATH=/path/to/chromium node tests/browser-startup.mjs`. `npm run test:check` runs the guided check with simulated hands.

## License

TwinT9’s original source code is [MIT licensed](LICENSE). Third-party software, fonts, and dictionary data retain their own licenses; see [third-party notices](public/THIRD-PARTY.txt).
