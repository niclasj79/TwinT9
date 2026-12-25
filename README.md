# TwinT9

[Open the public practice page](https://twint9.niclasj.chatgpt.site/) in **Quest Browser**, enable hand tracking and choose **Enter VR**. Allow hand access and set the controllers down. TwinT9 is a standalone WebXR keyboard built with Three.js. It runs inside this page and keeps the text and hand data local.

## Pinch test build

![A held pinch opens a ring around the right thumb. Turning the wrist picks a word](docs/design/hands-keyboard.jpg)

See [how the design got here](docs/design-progression.md), from the first panel to a ring that turns with the wrist.

This branch tests one simple set of gestures against the headset's own keyboard. [Open the test build](https://niclasj79.github.io/TwinT9/pinch/) in the Quest browser. It starts with a [guided switching check](docs/test-plan.md#two-minute-switching-check) of about two minutes. The letters at the hands have been tried on a headset. There are no check results for the turning ring yet. The [main page](https://niclasj79.github.io/TwinT9/) still uses wrist rolls and the earlier letter map.

| Gesture | Left hand | Right hand |
| --- | --- | --- |
| Swipe ← ↑ → ↓ | ABC · DEF · GHI · JKL | MNO · PQRS · TUV · WXYZ |
| Tap the side of the index finger | Accept the word you see, add a space | Delete. Right after Accept, reopen the word |
| Pinch and hold, turn the wrist, let go | . , ? ! | A word that fits, or Spell… |

A pinch without a turn does nothing. In Swedish, Å and Ä are with ABC, and Ö is with MNO. Open a palm outward to aim at digits, symbols and settings.

**A name TwinT9 does not know:** swipe it as usual, then turn the right ring to **Spell…**. The wheel shows single letters, and one swipe picks each one. Accept with a left tap. TwinT9 knows the word the next time. Taught words stay in your browser, and the page can forget them.

## Try “Come home.”

Rest your hands and curl your fingers until each map reads **Typing**. Lift your thumb after each swipe.

| Step | Gesture | What to look for |
| --- | --- | --- |
| Come | Left ←, right ←, right ←, left ↑ | The row under the word shows **ABC MNO MNO DEF**. It never changes the groups you entered. |
| Accept | Left tap | The word turns white and a space follows. |
| home | Left →, right ←, right ←, left ↑ | The sentence shows *good*, the more common word. |
| Choose | Right pinch, turn until *home* lights up, let go | The sentence shows *home* before you let go. |
| Period | Left pinch, turn to the first mark, let go | **Come home.** The mark takes the place of the space. |
| Undo | Right tap | One tap takes the period back. |

## What works in this prototype

- In VR, the letters sit in a wheel around each thumb. The text, its letter groups and the word choices are on a card between the hands, joined by elastic straps. With resting hands, the wheels float higher, so the head stays up.
- Open a palm outward and a panel appears about 1.1 m ahead, with digits, symbols and settings. It goes away when the hand closes. Add `?free&panel` to the address to type on the earlier floating panel, with both letter maps on it.
- The middle of each wheel shows what a tap does now: ✓ accepts the word, ␣ adds a space, ⌫ deletes.
- The line around the middle is a full circle while swipes count. After a pinch it closes when the hand is ready again.
- The look is calm by default. There is an easter egg: select the star, or write *superhero*.
- A pinch opens a ring around the thumb. It starts on nothing. The first option comes after 12° of turn and each further one after 10°, in either direction. Letting go enters what the text shows.
- Swipes and taps that the headset reports by accident around a pinch are [kept out of the text](docs/webxr.md#keep-the-pinch-and-the-thumb-apart).
- Choices follow real word frequency. Common first names are included, and **Spell…** adds any other word.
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
| [Design progression](docs/design-progression.md) | Every step from the first panel to the turning ring, with pictures |
| [Interaction design](docs/interaction.md) | Gestures, text rules and panel layout |
| [Gesture map](contracts/gestures.json) · [Examples](contracts/examples.json) | Direct inputs, button IDs and letter groups |
| [WebXR implementation](docs/webxr.md) | Device assumptions and event order |
| [Quest test plan](docs/test-plan.md) | Hardware trial and acceptance criteria |
| [Contract](tests/contract.test.mjs) · [Input](tests/input.test.mjs) · [Held pinch](tests/dial.test.mjs) · [Emulation](tests/webxr.test.mjs) | Automated checks |
| [Third-party notices](public/THIRD-PARTY.txt) | Bundled software and font licenses |

### Compare with the system keyboard

After a passed switching check, the test build leads through a [speed test](docs/test-plan.md#speed-test) against the headset's own keyboard, one step at a time. To compare freely instead, add `?free` for TwinT9 or `?native=1` for the system keyboard, and choose the same sentence in **Strict**.

## Before this build is published

The published build remains the fallback. Do not promote this one before it presents the panel on a physical Quest. Hand meshes load only after the first full stereo frame.

Run `npm test` and `npm run build -- --base=/next/`. Optional production GPU-path simulation: provide Playwright and a Chromium binary, then run `CHROMIUM_PATH=/path/to/chromium node tests/browser-startup.mjs`. `npm run test:check` and `npm run test:speed` run the guided tests with simulated hands.

## License

TwinT9’s original source code is [MIT licensed](LICENSE). Third-party software, fonts, and dictionary data retain their own licenses; see [third-party notices](public/THIRD-PARTY.txt).
