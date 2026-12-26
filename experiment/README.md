# TwinT9 Lab

[Open TwinT9 Lab](https://niclasj79.github.io/TwinT9/lab/) to compare seven keyboard variants in English and Swedish. The Lab includes Thumb Flight, two desktop A/B trials, local gesture replay, and the research report. The regular keyboard and Lab share the same source and gesture engine.

For offline use, choose **Download offline Lab** on the page and open the saved HTML in Chrome or Edge. It contains the models, keyboards and report. The repository copy is [public/lab/index.html](../public/lab/index.html).

## Thumb Flight

[Open the trainer](https://niclasj79.github.io/TwinT9/lab/#flight), or select **Thumb flight** in the standalone file. Choose a language and layout. Tap a group, swipe on a wheel or use WASD and the arrows. Finish with guidance off and replay just the letters you missed.

Six routes × seven layout variants × two languages give 84 combinations. Scores reflect correct group selections per attempt. Spaces advance automatically. Custom phrases stay in memory and only best scores for preset routes use local storage. Swedish groups follow the experimental layouts. Original and Bridge match the regular pinch keyboard.

Keep the practice separate from measurement. Record prior exposure if you train on a layout before an A/B trial. The trainer does not measure typing speed, hand tracking, or prediction accuracy.

### Source and verification

Edit `experiment/flight.js` and `experiment/flight.css` alongside the lab templates. Follow [START.txt](../START.txt) for prerequisites and rebuilding the standalone file. Run `npm run test:lab` after rebuilding. Test on a real headset before making claims about XR input.

## Full sentences

[Start Original vs Bridge](https://niclasj79.github.io/TwinT9/lab/?trial=sentences) or open **A/B trial** and select **Full sentences** in the standalone file. Choose English or Svenska. List 42 starts with four scored pairs. Each layout gets an unscored warm-up. You can also paste one to twelve short sentences, one per line. Use fictional names. Custom lines run in order.

Type each group with A W D S or the arrow keys, or tap the on-screen groups. Pick a prediction with 1–3. Space picks the first. When the intended word is missing after the correct groups, press Enter for Spell. Pick one numbered letter per group, then Space to accept. Enter punctuation when prompted. Backspace undoes the current step. Letter case, word spacing and internal apostrophes are automatic. No words are learned between attempts.

The clock runs from reveal through final acceptance or punctuation, including corrections and spelling. Both keyboards receive the same prompt, with alternating order. Switching tabs restarts the current attempt. The paired medians and spelling table exclude warm-ups and incomplete pairs. Fallback rate divides tokens spelled by all tokens in completed pairs. CSV includes a scored flag and spelling counts per attempt. JSON includes each token's prediction rank (null for spelling), elapsed time and spelling count. Both include the text you typed. Store them privately.

These are desktop stress tests. The built-in lists intentionally include unfamiliar names and longer words. They do not estimate normal vocabulary coverage or Quest speed. Use the same input method throughout. Change the list and reverse the starting order between sessions.

### Matched words

Trials alternate order and repeat the same word on both layouts. Both must predict it in their top three. The optional rank filter matches the prediction slot. Compare within-person paired differences and count interrupted or incomplete pairs separately. Warm-ups do not count. A first session mixes learning and familiarity with speed. Repeat with the other starting order on a different day before interpreting a ranking. Desktop events and synthetic gesture traces cannot establish Quest results.

Read [the research notes](../TwinT9-Research.md), including sections 7 and 8, and use the exact build and test steps in START.txt. Keep dictionary, font, hand asset and software notices with builds. Never commit participant exports.

## Build and attribution

Run commands from the repository root. The standard Vite build ships the checked-in standalone file. After changing Lab templates or shared keyboard source, run `npm run build:lab` with Pandoc available, then `npm test` and `npm run build`. Commit the rebuilt file and report. The full reproduction pipeline in [START.txt](../START.txt) is only needed to regenerate data.

The original code is [MIT licensed](../LICENSE). The adapted rankings and expanded word lists derived from wordfreq are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [wordfreq attribution](wordfreq-notices.txt), the [research methods](../TwinT9-Research.md) and [keyboard credits](../public/THIRD-PARTY.txt). Only the synthetic fixture belongs in the source tree. Keep participant exports and real traces private.
