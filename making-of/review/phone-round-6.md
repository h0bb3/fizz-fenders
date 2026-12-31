**Verdict — hold 676edee.** Both transports sent wrong-way and stale lock. Five major, four minor, no critical.

## Major

- **Gas reverses steering after resize.** `pad/grip.js:236–247,258–264,293`. At 568×320 hold +10°, push +60% and give full gas. Widen to 728×320 without turning. Reduce gas to 70% at identical screen x. Host **+0.694 → −0.806** in one frame, opposite both hands. Narrowing mirrored it. Keep screen-space origin and reach until release.
- **Square during rotation.** `pad/grip.js:83–95`, `pad/pad.js:187,202–220`. Let one −27° reading plus raw pulses turn a 390×844 page. Report landscape 90°, resize through 390×390 for 1.35 s to 844×390. Host **−0.763 → 0 → +1 → −0.763**. Mirrored at 270°. Count square as upright in both checks to prevent double rotation.
- **Stale lock.** `pad/grip.js:147–155,179–183`. At +35° stop both streams just after a poll. Restore only raw motion at 440 ms. A −80% push gave +0.167, lifting gave **+1** even on the kart. The last poll saw 394 ms. Expire gravity before updating the heartbeat timestamp.
- **First grip skips the cap.** `pad/grip.js:212–230,323`. With 35° back lean, grip at 26° gave 0, at 27° **+0.763**, Centre there 0. After −20° in race one, first grip at +28° in Again gave +1. Level with −45% thumb gave +0.280, lifting +0.530. Use `level25(angle)` as Centre does. 60°→33°→60° at 10° back lean stayed +1. Even Centre leaves +1 at 60° by design. Indicate the limit.
- **R keeps the previous neutral.** `main.js:87–88`, `phones.js:200`, `pad/pad.js:355–362`. Calibrate P2/P4 at −20°/+20°. Finish P4, level both, press R, grip straight and lift. Both karts held +0.530/−0.530. Phase stayed playing. Send a round number and rearm calibration when it changes.

## Minor

- `pad/grip.js:89–94,190–191`. Tap Start with landscape type and old 0° just before 90° arrives. Level sent −1, then ±25° sent zero with Centre enabled. Learn natural orientation from a stable pair.
- `pad/grip.js:114–125,155`. First grip at 20° while type disagrees. Correcting type under the thumb gave +0.530 through lift. Second grip gave zero. Settle on the first usable reading under a held thumb.
- `pad/grip.js:148–155`. Change angle and type silently first. +0.763 lasted all 570 ms of disagreement. Poll for entry as well as exit.
- `pad/pad.js:156`. Late orientationchange restores tilt after one zero but drops gas and +60% thumb. At −20° that takes −0.030 to −0.530 until regrip. Skip release for duplicate notifications.

## Original replays

**fdae8a2**
1. At −85/−80% x, 20°→9°, less gas held −.756/−.673.
2. Rotation orders at 220–1650 ms including silent last held zero then +.763.
3. Angled rest still pulls as above.
4. Slide and lift both gave +1.

Minors closed or obsolete. Silent 15°+15° and 30° gave +.924. Timeout applied −.917/−.400 with 1% jitter worth .017. Gas-first 35° and one 22° worked. Settings and pause restored +.924. First neutral, square without API, portrait and both extrema pass. No grip-steer access or takeover timing left.

**f43f834**
1. Original split rotation closed. Square variant above.
2. After 4.6 s at 18°, 45° and back gave +1 then +.463 with either cadence, as expected with fixed zero.
3. Original 600 ms cleared. Shorter gap above.
4. +65%→−65% direct or via centre gave −.423, then −.756 at −85%.
5. 30°→−10° stayed near −.19.

Late event and sofa rest above. Edge +30 px now adds .281. Art byte nit fixed.

First axes frame neutral, then P4 +.530 at 20° until grip. P2/P4 cancelled to ±.03. 3,362 fixed-layout pairs, no wrong sign. Sweeps peaked at .14, rim flick 2, releasing full cancellation 1. P4 and P1 finished at full lock. First Finished frame cleared gas and steer through movement and pause. Grip and race passed direct and relay. Muted local Chromium, simulated phones, analytics blocked.
