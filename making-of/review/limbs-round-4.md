**Verdict — request changes on 626bb7b. Accept 4769d89 and e18fd41 with minor follow-up.** I used the supplied `.work/follow-up.bundle`. The stock run and seed 14 pass. Seed 73 brings back a brief arm through a leg. No critical finding.

Run `CAST=1 ONLY=race SEED=73 DRIVER=4,1 JOBS=2 nice -n 19 node tools/limbs.mjs`. Node and Chromium (BROWSER=1 JOBS=1 PORT=8660) both exited 1. I compared the same seats and drivers on 750184b.

## Major

**Nubbs's sleeve crosses his leg.** `toon.js:735–750,870,884,1015–1017`. Seat 2, 51.133 s, right drift underwater as rewind begins. Right arm in right leg **17.4 cm** for one sample, up from 4.4 cm on the parent. I checked the curves at 86 points each and got 17.9 cm. The side view shows the two stripes intersecting. See the middle column of `.work/reread-626bb7b/newyank.jpg` against `wasyank.jpg`. At line 750 try `clear(r, 5)` for the final pass on all limbs. Restricting it to arms during the yank left 13.7 cm.

## Minor

- **Drink through shoe.** `toon.js:753,987–988`. Seat 5, 57.883 s, as the tow ends. Straw Jets overlapped the right shoe for one sample, Nubbs 12.5 cm and Bram 10.2 cm. Both below 4 cm on the parent. See `newshoe.jpg` in the same folder. Lower the two bottom SIGN samples from .42 to .22. In a disposable copy these two changes together cleared all three deep groups and the sustained brim contact over 43,200 seed 73 frames for these two drivers. This was a targeted check. I did not retest other seeds, speed or cost with the changes.
- **Speed limits exceeded.** `toon.js:754–767,884–890,996`, `AGENTS.md:105`. Seed 5, Bram in seat 4 at 15.067 s. Left shoe movement was 11.9 cm after limiting, **64.9 cm after clearance** (38.9 m/s, limit 20). Parent 51.8 cm. Both shoes snap up at takeoff in front and rear views. Mo & Jo in seat 6 at 18.283 s, right palm 60.3 cm after the arc and **78.8 cm** after clearance (47.3 m/s, limit 34). I counted 143 over-limit hand steps and 336 foot steps in driving. Budget the final displacement, anticipate the wing and check bone centres. If clearance takes priority, describe the speeds as targets.
- **Missing first step.** `tools/limbs.mjs:378–382,462`. In Pip's straight I moved the right cuff 1.25 m sideways from sample 2 onward. JUMP=2 reported zero. Starting it at sample 2 gave 124.6 cm at 0.02 s. Require three points only for JUMP=1. Label JUMP=2 as distance.
- **Nubbs's brim.** `toon.js:999–1017`. The two sustained stock contacts are his right sleeve against his hat in the left flight, 6.5 cm for 0.25 s at 0.33 s, and long flight, 6.9 cm for 0.28 s at 2.05 s. Visible in close-up. Ease his elbow outward while he holds the hat and releases it.

## Previous report

1. **Airborne hits closed.** `tools/limbs.mjs:186–196,218–219`. I counted 24, 24, 49, 24, 29 and 22 overlapping samples for items 1, 3, 4, 5, 6 and 7. Planted arm crossings registered for 29 frozen flight samples, 53 right tow, 18 straight and 3 braking. **Nit** · Lead-in skips hands. Set the warning start to zero and correct the comment. Hits land at 0.72–0.73 s.
2. **Stock exit closed.** 132 acts, 178,908 frames, 685 groups above 4 cm, zero above 10 cm. Pip's two wing failures are gone.
3. **Flight, films, drift and clock closed.** 122 airborne samples against 68, 85 frames for clear finishes against 117 for photos. Both drift links reversed twice. Clock advanced.
4. **Partly closed.** Brim above. Foamed shoes and rewound head no longer had sustained contact.
5. **Drinks closed.** All seven held and thrown. Zero ID mismatches over 13,488 inventory and 1,674 throw samples. Bram's Rewind Root cleared his berries. DRINKS=1 is separate.
6. **Coverage improved.** JOBS=3 took 91 s. **Nit** · `tools/limbs.mjs:195,315–320,441–444`. Node and Chromium agreed on all 144 groups in 20 acts. Seven rows differed slightly. Starting clock at zero removed five differences. The other two were 1 mm. Use a common starting clock per act.

## Comparisons

- CAST=1 ONLY=race SEED=14, seat 3, 30.90 s. Lulu's arm reached 41.2 cm into the tin. Seven sustained deep groups and seven additional short ones fell to zero. Seed 37 also passed. **Minor** · Seat 1 at 37.90 s, Nubbs looked back during a left drift. His left glove met his head by 7.1 cm for 0.27 s. Allow more space in the look-back pose at `toon.js:908,982–996`.
- JUMP=2 maximum 128.8 → 79.0 cm. On b4c9ff3 recordings Nubbs's seat 5 palm step at 54 s fell from 115 to 41.9 cm beside the brow. Bram in seat 2 at 14.67 s went from 99.3 to 48 cm. Pip's rail-release knee steps at 1.33 s fell from 28.6/32.5 to 16.2/24 cm.
- 4769d89 matched its parent in 56,604 pose comparisons including 6,600 random inputs per driver. Median Chromium ms per six updates in nine interleaved batches were 1.23 parent, 0.82 optimized and 0.95 final. Shared machine, poses only.

Muted local Chromium, analytics blocked. Staged views, some cropped. No tracked changes or push.
