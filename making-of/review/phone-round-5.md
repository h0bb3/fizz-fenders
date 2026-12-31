**Verdict — request changes on f43f834. Accept 04e31b5.** All eight originals pass. Opposite lock remains possible. No critical issue.

## Major

1. **Rotation can still reverse steering.** `pad/grip.js:172–195,245–247`. Repeat case 2, resizing 1.25 s before the OS changes from portrait 0° to landscape 90°. Both transports sent +0.763 → 0 → **−1** about a second into the gap → +0.763. Angle first gave +1 in the gap. Hold neutral beyond retry 12. Check angle too. Changing type at resize with angle 220 ms late gave −1.

2. **Silence preserves an old neutral.** `pad/grip.js:91,154–161`. Start on Stick at level. Centre the thumb, wait 620 ms, shift to 18°, rest 4.6 s, turn to 45° over 200 ms and return to 18°. Repeated angles gave +0.750 then 0. Raw pulses alone at rest gave **+1 then +0.463**, mirrored at −18°. Race input and kart turn held +0.463 for 1 s. Easing to 30° in 2 s, resting and turning to 57° even bypassed the 25° rule. Advance both saved references through a gap using the held pose. Only `calm` catches up now.

3. **Old lock returns on lift.** `pad/grip.js:137,225–238,364`. At 35° with gas held, stop both streams for 600 ms. Steer left with −80% stick, restart only raw motion for 400 ms and lift. RTC and relay jumped from −0.865 to **+1** without a new angle. Invalidate pre-loss gravity on timeout. Retain new readings pending lift.

4. **A fast reversal can miss Stick.** `pad/grip.js:327–344`. At 568×320 hold gas, turn 20°, push +65%, unwind to 9°, move to −65% in one touch event then −85%. Both transports kept steering right at +0.160. Including a centre sample gave −0.662 then −0.932. Compare signed endpoints. Absolute values lose the crossing.

5. **Delayed takeover.** `pad/grip.js:154–161`. Turn from 30° to −10° in 200 ms. Stick stayed at zero. Repeating the final angle switched to −0.974 after another 440 ms without moving. With pulses alone it stayed zero. Require a fresh crossing after a rejected turn.

## Minor and reach limits

- `pad/pad.js:156`, `pad/grip.js:245–247`. Screen change and resize restored +0.763. A late window orientationchange erased it until another sample. Replay fresh tilt after reset even if the picture already matches.
- `pad/grip.js:305,329–344,375–378`. 568×320 and 844×390 took 57.6 CSS px in a bend. 89% stayed on Tilt, 91% took Stick. After unwinding, going from 80% to 86% failed, backing inside 60% and crossing again worked. Landing 6 px inside the right edge already saturated x. Pushing 30 px farther did nothing against −0.530. Count deliberate additional travel from an edge landing before clipping.
- `pad/grip.js:38,160–161`. At 35° back lean a quick 27° left turn from 26° took Tilt at −0.754. From 27°, 30° and 35° it did nothing. The limit uses computed angle. Hint “Level to tilt” on rejection.

## Earlier cases, b4c9ff3 → f43f834

1. **Closed** · `pad/grip.js:329–346`. 20°→9°, x −85% or −80%, vertical reach 100%→70%. −0.932 or −0.865 became steady +0.160. A −95% push took Stick.
2. **Closed** · `pad/grip.js:180–195`. One 27° reading, raw pulses, 390×844, page turns, 0°→90° and 844×390. −1 became +0.763. Both orders held zero between coherent events 220 ms apart.
3. **Closed** · `pad/grip.js:91,161`. Rest 620 ms, 60°→33° in 12 samples at 10° back lean, then return. +0.138 and +1 became 0 and 0. Abrupt 60°→35° and 45°→18° also passed.
4. **Closed** · `pad/grip.js:335,356`. After 580 ms sideways with raw pulses, slide to centre on gas and turn 35° in 200 ms. +1 became zero like lifting.
5. **Closed** · `pad/grip.js:154–161`. From level after 2 s, two 15° steps 100 ms apart gave +0.924 like repeating angles. Same for 30° after 3.1 s.
6. **Closed** · `pad/grip.js:119–137,233,364`. Loss at +0.817 under −85% or −54% kept gas and zero steer through a 1% move. Gas before a 35° turn allowed +1. One 22° sample while steering gave +0.597 on lift.
7. **Closed** · `pad/pad.js:172,381`. Settings and pause each restored +0.924 without fresh angles.
8. **Closed** · `link/test/grip.js:418–433,860–868,989–998,1030–1038,1101–1111,1200–1203`. First neutral, Tilt storage and reload, portrait takeover, absent API, both extrema and slow/quick endpoints asserted.

## Drink

`phones.js:216–223`, `pad/pad.js:414,426–451`, `pad/pad.css:68–78`. At 568×320 all seven fit either side at 73×73 in 154×97 buttons with intact labels and range. Tapping the picture fired. Item 8 got a 404 and showed its name and range. Next image worked. Without art, zero image requests and the old text button. **Nit** · `AGENTS.md:175`. Actual wrapped events were 236–241 bytes of 1024 with a drink. Change nine to eight for `,"art":1`.

RTC passed. Relay passed in parts after interruption. Muted local Chromium, analytics blocked. Simulated sensors and touch. No physical phone, tracked edits or push.
