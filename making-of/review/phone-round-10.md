**Publish 60c9ab7 tonight.** Main can reverse steering on a gas adjustment after resize, miss a deliberate reversal, revive full lock after a sensor gap and carry an old neutral through restart. The candidate passed all three replays, and I would give more weight to avoiding those ordinary driving failures than to the costs of combined inputs and delayed tilt.

**All three closed**
- **Centre.** At a controlled 2 ms between the silent type change and release, b4db9c4 kept +.530 three times. 60c9ab7 sent 0 all three times. It stayed clear through three more taps and 5.3 s of disagreement. Centre worked again after agreement.
- **Wake.** The +20° neutral survived 1.45 s of incorrect angle reporting. Five seconds after correction, rest gave 0 and a 10° turn left gave −.193. The variant confined to sleep passed too.
- **Held restart.** New rounds arrived 1.7–2.8 ms after the silent split. Steering went from +.530 to 0 with gas 1 throughout.

| Remaining behaviour | Main too? | Real mobile order? |
|---|---|---|
| Beyond 30%, sideways thumb movement adds to tilt | No | Yes · ordinary thumb arc |
| Opposite inputs cancel. Lifting can expose full lock | No | Yes · release while tilted |
| Returning tilt adds to the stick mid-push | No | Unknown · exact sensor interruption |
| Landing near a screen edge limits outward travel | Worse | Yes · little glass left |
| Rest beyond the 25° cap can still pull | Worse | Yes · angled grip |
| Steering can start before the first grip | Worse | Yes · tilt before touching |
| Restart with gas held or first grip after reload can centre a bend | No | Yes · grip while turning |
| A real screen turn releases held controls | Yes | Yes · auto-rotation |
| Tilt waits about 1 s on first load or relearning | No | Yes · quick start or reload |
| Wrong angle lasting over 1 s can give wrong lock until corrected | Worse | Unknown · no hardware timing evidence |
| Type and shape disagree over 1 s. Stick only, retry Centre | No | Unknown · duration of split |
| Raw motion alone on wake leaves tilt off. Main can revive old lock | Worse | Unknown · sensor delivery order |

Main is 23acc5e, phone code unchanged from 87fb695. Muted local Chromium, simulated motion and visibility, analytics blocked. Mobile likelihoods are judgments. No physical phone tested. Logs in `.work/next-pad-ZcPbDB/`.
