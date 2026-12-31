**Accept 23acc5e.** The entry piles no longer hide either target. Two minor scenery issues remain.

Seed 5, 1440×900, 50 m/s, x=+8. Pixels changing by >4 levels on toggling the target in 750184b / 6766855 / 23acc5e.

| Pose | Before harbour | Parent | Now |
|---|---:|---:|---:|
| 241 can |563|0|563|
| 243.5 rival |2699|85|2699|
| 252.5 boost |1389|0|1328|
| 239 boost |733|120|734|

**Minor · landmarks.js:205–218.** Sampling every 2 m, I counted fewer than half the original pixels in 1/28 exit views (was 14) and 0/200 rear views (was 40). The 96% floor does not generalise. At 344 m, rival 444 m, both x=−8, I saw 291/1184 pixels. Hiding only the 358 m boat’s stern chain restored 1186. Same loss on the parent. Looking back at 336 m, a rival at 236 m kept 275/469. Limit the claim to the tested poses. No moored hull or line blocked my rays.

**Minor · landmarks.js:176–198,229.** Clipping triangles against pile shafts found the 222 m pile newly through the rudder, more bottle overlap at left 339 (8→55 triangles) and three chain links still inside left 351. Moving the 234 m boat 4 m farther out and those left piles to 344/353 cleared all three in a trial. All 544 pixel counts held.

TOP=6.5 unchanged. Half-metre lane and camera sweeps clear. Other five plots, geometry and RNG matched. In 40 views only 27 pixels differed by one level. AGENTS.md:44 matches bay.js:32–46. Four views 16.69/16.73 ms vs 16.67. Both runs missed frames (2/5), all outside the dive.
