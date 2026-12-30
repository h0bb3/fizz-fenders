# Second look at the game: dfe2c10

Compared with 0a3d81a, the last version I tested. Local tests only, no code changed. The two commits after dfe2c10 (f91755d, 1eb7100) are not included.

**Result: G1 to G8 are fixed, and I found nothing they broke. The new code has no critical or major finding, and two minor ones.**

## The fixes

| Finding | Result |
| --- | --- |
| G1 tips and phones | Holds. A guest can join while the tips are open. A phone that leaves meanwhile frees its seat, and Time Trial can be chosen afterwards. The case where the host loses signalling is still open and belongs to the phone maintainer. |
| G2 effects after the line | Holds for Quake, hiccups, spin, hop, straw, freeze and a drink still in the air. All clear 5 s later, with no warning panel. |
| G3 two tabs | Holds for ghosts and winning times, in both directions. |
| G4 one lap apart | Holds in Race and Cap Chase, also across the start line. One leftover, see N2. |
| G5 graphics loss | Holds in the garage, in a race of four and during the finish film. The clock stops, the message shows, and the reflections come back identical. |
| G6 browser shortcuts | Holds for Ctrl, Alt and Cmd. |
| G7 ghost shaders | Holds. 52 programs before and after the ghost appears. |
| G8 cap tie and README | Holds. Title, table and podium agree in an exact tie, and the README has the right times. |

## New findings, both minor

### N1. The finish film can show a different gap from the table
`finish.js:33`, `finish.js:97`

- The film uses `timeGap` on the exact difference. The table uses `resultGap`, which subtracts the rounded times it shows.
- **Reproduced:** 41.5249 and 41.8151 give "0.29 s" in the film and "+0.30" in the table. 41.52449 and 41.54551 give "21 ms" and "+22 ms". It happened in 24 of 177 photo finishes, always by one in the last digit. Finish cam uses the same function (read, not run).
- **Suggest:** use `resultGap` in both places, with the same number of digits as the table.

### N2. A driver's head does not turn to glass for a kart one lap apart
`drivers.js`, `clearSight`: `const ahead=o.s-p.s`

- Drinks in the same function use wrapped distance, karts do not. Found by reading, not reproduced. Appearance only.
- **Suggest:** `lapDistance(o.s-p.s)`.

## Your questions

- **Can the film or a ticket differ from the table?** Places, times, held seconds and winner never did, in 315 rounds of Race, Cup and Cap Chase with one to four players, including 17 players who did not finish. Only the gap can, see N1.
- **Can a rebound push a kart through a rail?** No. About 120,000 simulation steps of random driving on all six courses, with 1,389 wall hits. A bump from another kart can put a kart up to 0.32 m past the limit for one step, and the wall then returns it. The bump code did this before too.
- **Out of the lap count, or past the line?** No. No jump along the track, no wrong lap, no kart past the line without a finish time. The longest time held at a wall below 12 m/s with gas on was 0.37 s.
- **Records after `clean-lap`?** Right. The old record stays untouched under its own key and is not used. New ones are separate per course and class. Assisted runs save nothing. No drink appeared or was picked up in a full trial lap on the five road courses.
- **Five heats?** Right. Points matched my own count over five heats and into a new cup. The last heat, the champion, the trophy and "New cup" come at heat five. I found no four left in the code.
- **Drinks:** the scripted four-seat fight is identical at 12, 24 and 60 Hz (142 events).

## Frames and random input

- Midnight Pop, one and four views: no missed frame. Script time 2.8 and 4.3 ms median, 7.0 and 13.7 ms at worst.
- No shader was compiled mid-race with glass heads, snapshots and target marks active (three courses, one to four seats).
- 22 runs with 9,240 random actions: no exception and no broken state.
- All 13 suites pass: review, line, reel, visits, profile, fenders, sound, cadence, extensions, drinks, cues, duel, check.

## Not checked

- Real TVs, weak GPUs, other browsers, real phones and real gamepads.
- How the walls, the steering and the sound feel, and whether the opponents are now fair (c8a9ef8 only read).
- The Midnight Pop scenery in `landmarks.js` and the drawing in `toon.js`: skimmed only.
- `sound.js`: read once, and its suite passes. Not reviewed in depth.
