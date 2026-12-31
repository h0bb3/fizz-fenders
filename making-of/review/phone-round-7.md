**Hold f790460.** All five original majors pass. Four major cases remain in orientation, wake and restart. Two minor, one nit. The sum behaved.

| 676edee fault | On c2872f1 | f790460 replay |
|---|---|---|
| Major 1 · Gas after resize | Yes | Closed, held ±.694 |
| 2 · Square during turn | Yes | Closed, zero for 1.35 s then correct |
| 3 · Stale lock | Worse | Closed at 440/540 ms, −.833 then 0 |
| 4 · First grip beyond cap | Yes | Closed, 27° and rematch 28° gave 0 |
| 5 · R restart | Yes | Closed, fresh grip cleared P2 and finished P4 |
| Minor 1 · Split Start | No | 260 ms closed, longer still fails |
| 2 · Inconsistent type at grip | No | Open with event |
| 3 · Silent first step | Yes | Closed in 17 ms |
| 4 · Late event | Worse | Original closed, silent variant open |

**Major**

- `pad/grip.js:93–120`. Start level, 844×390, landscape type still at 0°, grip. At 1 s host −1. Supply 90° at 1.45 s. ±25° stays dead through Centre and Again. Main recovers ±.697. Even 200 ms suffices after a 1.52 s type mismatch interrupted learning. Restart the timer on any mismatch or pair change. Allow correction of a disproved initial guess.
- `pad/grip.js:178–184,213–216`. Level neutral, +35°, stop sensors, hide 1.12 s, return with raw motion alone. −80% thumb gives +.167, lift +1 until fresh orientation. Also on main. Clear cached gravity on suspend instead of renewing its age.
- `pad/grip.js:371`. P2/P4 grip at ∓20°, level, hold straight gas through R. Round 2 arrives. ±.530 persists past GO and lift until regrip. Count a held thumb as a first grip and call settle() on round change.
- `pad/pad.js:370–381`, `pad/grip.js:46`. Close P2 in Cup heat two. R, reopen the same seat after GO at −20°. Round 3 arrives first. Grip and lift leave −.530 until Centre. Arm calibration on the first numbered race on a fresh page. A normal heat change advanced 1→2, a pause kept 1. Reloading mid-heat also lost a +20° neutral until Centre.

**Minor** · `pad/pad.js:160–169,247`. Grip at +20° with wrong type. Correct only type with an event at 90°. Gas drops, +.530 through lift. Also finish rotation silently, grip +60%, turn 10°, send late orientationchange. Gas drops, +.693 becomes +.193. Compare the control transform against the one at landing before releasing.

**Nit** · `pad/pad.css:38`. At 568×320 and 844×390 the 1.8 s warning hides Centre. Move it clear of Centre. Both triggers passed ±25°/25.1°.

Eight stable phone/tablet orientations gave 0, ±.697, 0. New seats were locked out. Finish and DNF passed. Local muted Chromium, simulated motion and visibility, direct and relay, analytics blocked. Logs in `.work/reread-f790460/`.
