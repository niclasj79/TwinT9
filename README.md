# TwinT9

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Open the public practice page](https://twint9.niclasj.chatgpt.site/) in **Quest Browser**, enable hand tracking and choose **Enter VR**. Allow hand access and set the controllers down. TwinT9 is a standalone WebXR keyboard built with Three.js. It runs inside this page and keeps the text and hand data local.

## Pinch keyboard

![One keyboard between the hands: the text on top, a circle for each thumb below, and a line to each hand](docs/design/hands-keyboard.jpg)

See [how the design got here](docs/design-progression.md), from the first panel to one keyboard that hangs between the hands.

[Open TwinT9](https://niclasj79.github.io/TwinT9/) in the Quest browser. Select **Enter VR** and type. One wearer has used it on a headset and reports that switching between swipes and pinches works. The joined keyboard and the outward turn have not been tried on a headset yet. The [pinch URL](https://niclasj79.github.io/TwinT9/pinch/) opens the same keyboard. The [classic build](https://niclasj79.github.io/TwinT9/classic/) keeps wrist rolls and the earlier letter map.

## TwinT9 Lab

[Open the Lab](https://niclasj79.github.io/TwinT9/lab/) or [start Original versus Bridge](https://niclasj79.github.io/TwinT9/lab/?trial=sentences). No sign-in is required. Try all seven English and Swedish variants, learn the groups in Thumb Flight, compare matched words or full sentences, replay a gesture log and read the research. Select **Download offline Lab** for a standalone copy.

On Quest, open the [English](https://niclasj79.github.io/TwinT9/lab/?trial=sentences) or [Swedish](https://niclasj79.github.io/TwinT9/lab/?trial=sentences&lang=sv) full-sentence trial with hand tracking enabled. Keep Original and Bridge selected and choose **Enter VR**. Both keyboards run in the same immersive session. The separate Quest system keyboard comparison is under **Practice and tests**.

The trials keep your data in the browser. Downloads can contain prompt text or gestures. Keep real session exports out of Git. See the [Lab guide](experiment/README.md) for scoring, source files, build instructions and data licenses.

| Gesture | Left hand | Right hand |
| --- | --- | --- |
| Swipe ← ↑ → ↓ | ABC · DEF · GHI · JKL | MNO · PQRS · TUV · WXYZ |
| Tap the side of the index finger | Accept the word you see, add a space | Delete. Right after Accept, reopen the word |
| Pinch and hold, turn the wrist, let go | Toward the other hand: . , ? !<br>Away from it: ' - / ( ) _ = | A word that fits, or Spell… |

A pinch without a turn does nothing. In Swedish, Å and Ä are with ABC, and Ö is with MNO. Open a palm outward to aim at digits and settings.

**I’m, don’t, it’s:** skip the apostrophe. Swipe the letters and choose the word.

**A name TwinT9 does not know:** swipe it as usual, then turn the right ring to **Spell…**. The circles show single letters, and one swipe picks each one. Accept with a left tap. TwinT9 knows the word the next time. Taught words stay in your browser, and the page can forget them.

## Try “Come home.”

Rest your hands and curl your fingers until the line around the middle of each circle is closed. Lift your thumb after each swipe.

| Step | Gesture | What to look for |
| --- | --- | --- |
| Come | Left ←, right ←, right ←, left ↑ | The row under the word shows **ABC MNO MNO DEF**. It never changes the groups you entered. |
| Accept | Left tap | The word turns white and a space follows. |
| home | Left →, right ←, right ←, left ↑ | The sentence shows *good*, the more common word. |
| Choose | Right pinch, turn until *home* lights up, let go | The sentence shows *home* before you let go. |
| Period | Left pinch, turn toward the other hand to the first mark, let go | **Come home.** The mark takes the place of the space. |
| Undo | Right tap | One tap takes the period back. |

## What works in this prototype

- In VR, the keyboard is one piece: two circles side by side, with the text on top of them. It hangs in the middle between the hands, however far apart they are, and a line runs from each circle to its hand. With resting hands it floats higher, so the head stays up.
- Open a palm outward and a panel appears about 1.1 m ahead, with digits, symbols and settings. It goes away when the hand closes.
- The middle of each circle shows what a tap does now: ✓ accepts the word, ␣ adds a space, ⌫ deletes.
- The line around the middle is a full circle while swipes count. After a pinch it closes when the hand is ready again.
- Calm is the default. Select the star, write *superhero*, or [open Superhero mode](https://niclasj79.github.io/TwinT9/?hero). The link leaves the saved preference alone. Select the star again to switch back.
- In Superhero mode, hold a pinch to unfold the ring on that hand. Turn to highlight a choice, then release to cast it into the text. Return to the gap before releasing to cancel. To try both rings, swipe a word, choose a candidate on the right, then choose punctuation on the left and release the left hand first. The last reactor segment lights when swipes are ready again.
- A pinch turns the circle into a ring. It starts on nothing. The first option comes after 12° of turn. Each further one comes after 10°, or 7° for the seven symbols. Letting go enters what the text shows.
- Swipes and taps that the headset reports by accident around a pinch are [kept out of the text](docs/webxr.md#keep-the-pinch-and-the-thumb-apart).
- Choices follow real word frequency. Common first names are included, and **Spell…** adds any other word.
- Without a headset, the page shows the same keyboard. Click the circles, and click the label below one to open its ring. The keyboard equivalents are WASD and Space on the left, arrows and Backspace on the right, and Enter for the next word. Punctuation and symbols come straight from their keys.
- **Practice and tests** on the page holds everything that is not typing: practice sentences, a gesture check, the comparison with the Quest keyboard, and a recorder for problems. Results stay on the device.

**Device check.** The automated suite drives the production hand reader with Meta IWER at 72 and 90 Hz. Physical gesture recognition, stereo rendering and comfort still need a Quest trial. The session log lists what each hand was recognized as. The app requires Quest hand gamepads with microgesture buttons and never uses a fingertip pinch as a side tap.

## Develop

Use Node.js 22.18+ or 24 and npm.

```sh
npm ci
npm test
npm run build
npm run dev
```

Serve the contents of `dist/` at the root of an HTTPS origin for device testing. Localhost is suitable for desktop practice. For a development-only browser simulation on a WebGL 2 machine, append `?trial` to the Vite development URL and select **Start simulation**. The production bundle excludes the emulator. `npm run test:trial` runs the same simulation unattended in Chromium. It needs Playwright, and `CHROMIUM_PATH` if the browser is not Playwright's own.

To tune thresholds on real hands, open **Practice and tests**, choose **Record a problem** (`?trace=1`), enter VR, type test phrases and exit. The page then shows a summary and can save the full log. See the [test plan](docs/test-plan.md#record-a-session).

| Reference | Contents |
| --- | --- |
| [Design progression](docs/design-progression.md) | Every step from the first panel to one keyboard between the hands, with pictures |
| [Interaction design](docs/interaction.md) | Layout, gestures and text rules |
| [Gesture map](contracts/gestures.json) · [Examples](contracts/examples.json) | Direct inputs, button IDs and letter groups |
| [WebXR implementation](docs/webxr.md) | Device assumptions and event order |
| [Quest test plan](docs/test-plan.md) | Hardware trial and acceptance criteria |
| [Contract](tests/contract.test.mjs) · [Input](tests/input.test.mjs) · [Held pinch](tests/dial.test.mjs) · [Emulation](tests/webxr.test.mjs) | Automated checks |
| [Third-party notices](public/THIRD-PARTY.txt) | Bundled software and font licenses |

### Compare with the system keyboard

**Practice and tests** → **Compare with the Quest keyboard** leads through a [speed test](docs/test-plan.md#speed-test), one step at a time. For development, `?native=1` opens practice with the system keyboard, and `?panel` puts everything on the earlier floating panel.

## Verification

Verify panel presentation on physical Quest hardware before drawing conclusions about headset use. Hand meshes load only after the first full stereo frame.

With Playwright available and `CHROMIUM_PATH` set, `npm run test:hero` checks the preview and renders the keyboard in WebGL through assembly, a single pinch, a two-handed cast and a return to Calm. Set `HERO_SHOTS` to an existing directory to save frames. The draw counts cover the keyboard in isolation. Check sustained frame timing on Quest with both hands visible and both rings turning.

Run `npm test` and `npm run build -- --base=/next/`. Optional production GPU-path simulation: provide Playwright and a Chromium binary, then run `CHROMIUM_PATH=/path/to/chromium node tests/browser-startup.mjs`. `npm run test:check` and `npm run test:speed` run the guided tests with simulated hands.

## License

TwinT9’s original source code is [MIT licensed](LICENSE). Third-party software, fonts, and dictionary data retain their own licenses. See [third-party notices](public/THIRD-PARTY.txt) and [Lab data attribution](experiment/README.md#build-and-attribution).
