**Accept 3c6a09f with one minor visibility fix.** No critical or major fault. Compared with 750184b. The obstruction also reproduces on 87fb695.

**Minor · Two piles mask the far side of the entry bend.** `landmarks.js:189–193`. In a 1440×900 seed 5 race I posed the kart at 50 m/s and x=+8. I toggled each target alone and counted pixels changing by more than four levels in any channel.

| Chase camera | Target | Parent | Published | Trial |
|---|---|---:|---:|---:|
| 241 m | right can at 332 m | 563 | 0 | 563 |
| 243.5 m | rival at 328 m, x=+7 | 2699 | 85 | 2699 |
| 252.5 m, boosted | rival at 348 m, x=+7 | 1389 | 0 | 1325 |

The can was still drawn but completely behind the first pile. The other two cans remained visible. The view clears well before pickup. In a disposable copy I moved just the right piles at 303 and 315 m from 17.5 to 23 and 19 m out, including the mooring endpoint. Some partial masking remains at 239 m under boost. The nearest hull stayed 1.57 m from the second post axis, beyond its 1.25 m maximum radius.

- TOP=6.5 passed. Independent half-metre sweeps around all 1048 m found no solid in a lane or crossing the chase, rear or finished-seat camera or its ray to the kart. Piles, bottles and chains measured at least 16.24, 16.17 and 15.43 m from the centre line in 3D. At 310/334/358 m the waterline is about 20 m up. Keel clearances at centre are 14.87/16.92/16.89 m.
- Distant exit edges can cross a chain or pile at the top of the view. No nearby bend or rival was lost. Both bubble marks stayed readable. A chain crossed a far corner of the 402 m mark through heavy fog, over 100 m from the camera.
- The other five plots, geometry, material colours and random sequence matched. All 40 sampled views matched a repeat parent run. One pixel varied between parent runs.
- Switched away and back twice. Cup heats 1–4 and actual WebGL loss and restore in heat 3 reused one Marina, six schools, three surface groups and one deep group of two meshes. No leftovers.
- Four views, 1440×900, Intel Arc, 1,341/1,339 frames. Both 16.67 ms mean and 16.8 ms p99, none over 25 ms. Mean draws 492→501 and triangles 1.131M→1.153M. Muted local Chromium, analytics blocked. Logs and matched views in `.work/reread-3c6a09f/`.
