**HOLD 8939d0d.** Six of seven replays pass. Five seconds after the screen corrected, a left turn steered right. That major alone meets the release rule. The one-second wait and the new gas-only minor do not count against release.

| f790460 replay | 8939d0d |
|---|---|
| Major 1 · Split startup | Open with early grip at 1.45 s. Interrupted 200 ms case passed. |
| Major 2 · Wake | Closed. Hide at +35° for 1.12 s. Raw motion alone 0, opposite 80% stick −.833, lift 0. |
| Major 3 · Gas held through R | Closed. P2/P4 ±.530 → 0 through GO and lift, gas held until lift. |
| Major 4 · Rejoin | Closed. Cup heat 2 reload at +20° and return after missing R at −20° both gave 0 on grip and lift. |
| Minor 1 · Type corrected under thumb | Closed. All four notification cases kept gas, steering 0 through lift. |
| Minor 2 · Late orientationchange | Original closed. After 240 ms, gas 1 and +.693 held. |
| Nit · Warning hides Centre | Closed. Clear at 568×320 and 844×390. |

**Major · Main too? No.** `pad/grip.js:116–121,263–266`. At 844×390, landscape reporting 0°, grip level and give gas. After 1.45 s report 90° with a change event. The pad relearns the screen in 1.02 s but keeps the −25° neutral. Lift. At 5 s it still sends +.750 at level. Turn 10° left and it sends +.413 right, even after regrip. Main 87fb695 gives 0 then −.194. Centre fixes it. ±25° gave +1/0 with early grip and ±.697 without it. The builder's test at `link/test/grip.js:1617–1629` omits that grip. When `learn()` replaces an established orientation, clear `zero` and rearm calibration, including a held thumb. A test copy then matched main after correction.

**Minor · Main too? No.** `pad/pad.js:163–176`. Finish turning to landscape silently, 90° last. Grip before the 50 ms poll, push straight up then back to 80%. Gas stayed 0 in 8/12 trials, all landing 6–16 ms after 90°. Main kept gas 12/12. Calling `reframed` in pointerdown capture before taking the touch kept 12/12 in a test copy.

Pause, wake into restart and 99→0 passed. Direct and relay reproduced the bias. Local muted Chromium with simulated motion and visibility, analytics blocked. Logs in `.work/final-pad/`, including each build's `signed.log`.
