**HOLD b4db9c4.** Both 8939d0d fixes pass. Centre can leave the host steering for over five seconds when main clears it. That alone meets the hold rule. The phone code on 6766855 matches 87fb695.

| Replay | b4db9c4 |
|---|---|
| Early grip at 0°, 90° after 1.45 s | Closed. Five seconds after correction, level 0 and left 10° −.194 through regrip. Mirrored 270° also centred. |
| Grip just after silent turn | Closed. Gas .87 in 36/36 trials, including 22 landing 6–16 ms after 90°. |

**Major · Centre can freeze the last turn. Main too? No.** `pad/grip.js:155–172,279–283`, `pad/pad.js:254`. Join a running race at 844×390 and 90°. Send one +20° reading with raw motion continuing. Press Centre, silently change type to portrait while the page stays wide, then lift 1.4–2.4 ms later. All five fast releases kept +.530. In direct and relay repeats the button stayed enabled. Three further taps failed and +.530 remained at about 5.3 s. Main gave 0. A straight stick grip or a new orientation sample clears the stale command. One tap centres again once the screen agrees. After sleep or timeout, Centre worked on the next valid orientation reading. `look()` clears the angle, so `watch()` sees no transition. Call `drive()` before returning on rejection.

**Major · Wake loses a valid neutral. Main too? No.** `pad/grip.js:116–125,273–278`. Grip at +20° on a correct screen, lift, hide 750 ms. Wake in the same round reporting landscape at 0° for 1.45 s, then correct to 90°. Five seconds later that same rest gave +.530. Moving 10° left from rest gave +.194 right. Main gave 0 and −.193. Regripping fixed it. This is the cost of resetting to level even when the original orientation returns. Keep the last calibration with its orientation for this round. Restore it only on a match with no held thumb. Clear on a new race.

**Minor · Held restart. Main too? Worse.** `pad/grip.js:289–295,404–406`. Hold gas at +20° after gripping level. Deliver a new round 2–4 ms after the silent type split. +.530 lasted until agreement. Main kept it afterwards too. Call `drive()` when `settle()` enters waiting.

Isolated fixes passed all three and the early-grip replay. Pause, four phones, Cup reload and missed R passed. Muted local Chromium, simulated motion and visibility, analytics blocked. See `retrycentre.log`, `wakelong.log` and `quickR.log` in `.work/next-pad-dGd75z/candidate-logs/`.
