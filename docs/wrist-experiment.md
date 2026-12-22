# TwinT9 wrist experiment

Opt in with `?wrist=1`. The usual VR entry, pinch and gesture mapping are unchanged without the query. This build can be hosted at `/wrist/` with `npm run build -- --base=/wrist/`; keep stable v5 at the root.

With your forearm supported, hold the hand still for a quarter of a second. That resting pose becomes its neutral. Turning or moving your whole body, or only looking aside, is neither a roll nor a reach. Neutral follows a resting hand slowly. A curled hand that settles somewhere new for 0.8 seconds, or stays rolled for 4 seconds, makes that its new neutral. The ray is hidden. In neutral the comma is highlighted. Roll the wrist to move the highlight across **ABC · 123 · ?!# · , · Å · Ä · Ö**. Use the usual pinch to select it; rotating on its own never sends an input. An opposite hand can stay in typing mode.

Move the wrist joint horizontally or forward roughly 8 cm from neutral for 80 ms to show the regular ray. Bring it within roughly 4.5 cm for 110 ms to switch back. Rotation and lifting vertically do not move the measured origin in that plane. Roll selection advances in 12-degree steps with a 3-degree dead band at each boundary. Both navigation mode and the last presented target stay locked through a pinch. Relaxing back to typing or losing tracking clears that hand's navigation state. (When the keyboard is closed, extend to use the ray and reopen it.)

**Headset check:** One trial, with forearms on your lap: type *Hej*, open your palm, pinch the highlighted comma, roll one slot to Å and pinch, then extend your forearm and check that the ray appears. Repeat only if you want to compare hands. Thresholds, perceived roll direction, tracking at lap height and comfort are hypotheses until tested on hardware.
