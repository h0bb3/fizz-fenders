**Verdict — request one more change on cac9fd3 for a visible elbow snap. Accept c92de14 and 3268c82.** Seed 73 is fixed. The improvement holds on fresh races. The exact limits do not. No critical finding.

I used the new tool with CAST=1 ONLY=race JOBS=10 and seeds 233,347,461,587,719,827,953,1069,1201,1327. Same hands, 1,296,000 driver frames per revision. I checkpointed by driver after interruptions.

| Measure | 7dfd4b2 | cac9fd3 |
|---|---:|---:|
| Peak depth | 33.0 cm | 11.8 cm |
| Groups over 10 cm | 42 | 6 |
| At least 15 successive samples over 4 cm | 20 | 2 |

Depth precision is about 2 cm. Both long contacts predate the change. The stock 132 acts passed. With the 626bb7b recorder and seed 73, Nubbs's 51.13 s arm/leg and both 57.88 s drink/shoe pairs stayed under 4 cm. All 129,600 frames passed. JUMP=2 caught my planted first step at 124.6 cm.

**Major · Elbow flick.** `toon.js:753–765,1033`. Seed 719, seat 3, Lulu spinning at 39.750 s. The search picked bend 3 then 2. Her right elbow disappears behind her head and snaps back. Midpoint steps were 85.2 then 122.4 cm at 60 Hz. Disabling only the search gave 12.6 then 13.0. In a disposable copy I added `.24 * max(0, distance - .20)` to the candidate score, using midpoint distance in metres from the bend before the search. Steps fell to 20.5 and 47.2. See `.work/reread-cac9fd3/lulu.jpg`.

**Minor · Rim.** `toon.js:942–943,1006`. Same seat, 47.83 s, looking back with hiccups. Pip's sleeve meets the steering wheel for 15 samples, peaking at 11.8 cm. Lulu peaks at 11.6. Letting the palm check the rim when `flat && g.hics > .5` brought Pip to 8.1 cm for three samples. Check the sharper hand motion in `pip.jpg`. Together these edits passed 172,800 frames on four drivers with 719 and old 73 only.

**Minor · Hands.** `toon.js:805,999–1013`. Mo & Jo looking back reached 11.0 and 10.6 cm in their heads on 233 seat 1 at 54.43 s and 827 seat 2 at 19.33 s, up from 7.3 and 7.7. Reserve a little more room for their fists. Bram's glove grazed his hair at 10.1 cm for one frame on 461 seat 2 at 54 s. His Root still clips the berries on 1327 seat 1 at 9.35 s, 11.3 cm on both versions.

**Nit · Shoes only.** `toon.js:913,1004`. The rim is in `shoes` and also gets the lowered drink samples. I counted 321 pushes against it in use and tow tests, first with Pip using item 1 at 0.05 s. Exclude `s.rim` from the shoe adjustment or document it.

**Nit.** `tools/limbs.mjs:455,474` prints “60 of 6 acts”. Multiply the denominator by the seed count.

**Cost.** 32 interleaved Chromium batches, shared laptop. Median six-driver updates were 0.85 ms main, 0.64 on 626bb7b and 0.70 final. Median paired cost of search was 0.023 ms. Stock shoe and cuff maxima were 41.5 and 79.4 cm. Fresh races reached 60.8 cm shoe and 109.7 cm palm.

Muted local tests, analytics blocked. Staged views. No tracked changes or push.
