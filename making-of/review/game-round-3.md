# Fizz Fenders, third look at the game (dfe2c10..cf59518)

Read by «Granskare fizz-mobiler» (Claude), 31 December 2026, for the producer. Everything ran locally on ports 8680-8685, muted, with analytics blocked. No game code was changed and nothing was pushed.

**Result: no critical or major finding. Three minor ones (T1-T3), all about speed on the pedal. T1 is the one to fix first, because it changes lap times and therefore records.**

## Findings

### T1 (minor, balance): lifting the gas after a pop is faster than holding it, most of all in the Chunk
- **Where:** `race.js:208-211`, with `falloff` in `vehicles.js`. From 4119030 for the Chunk; the Pop Rocket had a smaller version of it already at dfe2c10.
- **See it:** let a pop run out and release the gas until the speed is back to normal. With the gas held the kart sheds its excess at `falloff` (Rocket 19, Chunk 29, Dart 12 m/s²). Released, every kart sheds 12.
- **Measured:** one lap with the field, 12 or 20 seeds per cell, same steering with and without the lift, Full Fizz, two steering styles ("line" and "tour"):

| Course | Chunk now, hold -> lift | Chunk at dfe2c10 | Rocket now | Dart now |
|---|---|---|---|---|
| Splashcap Bay | 18.1 -> 18.0, 19.6 -> 18.9 | 18.2 -> 18.2, 19.4 -> 19.1 | 18.9 -> 18.8, 19.4 -> 19.5 | 18.6 -> 18.6, 19.4 -> 19.3 |
| Course 1 | 19.9 -> 19.3, 20.2 -> 20.0 | 19.5 -> 19.5, 19.9 -> 19.7 | 19.8 -> 19.6, 20.5 -> 20.1 | 19.6 -> 19.7, 20.2 -> 20.2 |
| Course 2 | 17.8 -> 17.0, 18.9 -> 17.9 | 17.8 -> 17.5, 18.6 -> 18.4 | 17.8 -> 17.6, 19.2 -> 18.8 | 17.8 -> 18.0, 18.8 -> 18.8 |
| Highpour Falls | 21.8 -> 20.7, 23.1 -> 21.8 | 21.5 -> 21.1, 23.0 -> 22.7 | 21.7 -> 21.4, 23.0 -> 22.6 | 21.7 -> 21.7, 22.6 -> 22.7 |
| Midnight Pop | 17.7 -> 17.1, 19.6 -> 18.7 | 17.7 -> 17.7, 19.3 -> 19.0 | 18.1 -> 18.0, 19.2 -> 19.0 | 18.5 -> 18.5, 19.2 -> 19.2 |

- **Why it matters:** in the Chunk it is worth 0.1-1.3 s a lap. The weakness the kart was given (it sheds boost quickly) goes away for a driver who knows to lift, and a phone with Auto gas cannot lift.
- **Should:** releasing the gas should never keep more speed than holding it.
- **Suggestion, tried in a scratch copy:** above the kart's normal speed, coast at `max(12, falloff)`. On courses 1, 2, 3 and 5 the lift was then worth 0.2 s at most in the Chunk, 0.1 s in the others, and the times with the gas held did not change.

### T2 (minor, feel): a lightly held gas stick brakes harder than no gas
- **Where:** `race.js:198` and `:208`, from d87df71. Only pads that send a stick level (the tilt pad and the whole joystick); keys, gamepads and the first phone layout are not affected.
- **See it:** cruise in the Rocket at 46.3 m/s and ease the stick for 0.8 s. The average loss was 12.0 m/s² released, 19.8 at 10 % and at 40 % gas, 15.7 at 70 %, and 15.5 with 10 % **brake**.
- **Why:** `top` falls to `sqrt(gas)` of full speed, and the kart is pulled down to it at the rate meant for the end of a boost.
- **Should:** more gas should never slow the kart more. **Suggestion:** when `pedal<1`, slow no faster than coasting does.
- T1 and T2 share these lines, so one change can settle both.

### T3 (minor): in Cap Chase the Fizz Tow pulls a lapped player past the carrier
- **Where:** `chase.js`, `capTow`. It uses the unwrapped `holder.s-p.s`; contact, gold fizz and the HUD use the nearest copy of the road (`capGap`).
- **See it:** let one seat stand still on Twist-Off (807 m). It is a lap down after about 15 s. Put it 12 m behind the carrier on the road, one lap down, and hold gas. It passes at 89 m/s (320 km/h) and spends 0.3 s within 7 m of the carrier, against 2.0 s with the tow off. The HUD says STEAL IN 1.0 s while this happens.
- **Should:** the tow should let go near the carrier, as its comment says ("drops the line before weapon range"). **Suggestion:** no tow while `capGap(p)` is between about -20 and 54.
- The player still gets back to the leading lap this way, so it is a missed chance and not a lost game.

## The questions

**(a) Is `seams.js` inert with the switch off? Yes.**
- 040aa31 against its parent: 540 one-lap races (five courses, three classes, three karts, four driving styles, keys and 55 % steering) and the full set of Cap Chase strategies gave identical output, byte for byte.
- In the browser, ten rounds (race, cup heat, Cap Chase, Time Trial in two classes) gave the same hash of all six karts, sampled twice a second, and of the result text, for the parent, no switch, `seams=0` and `seams=3`.
- With the switch off the karts get no extra fields, no paint is built, the tip stays hidden, the hint stays empty and the record keys are the ordinary ones.
- With `seams=1` and `2`, wins and ghosts went to their own keys, and the ordinary ones were unchanged and read back afterwards. Easy Pop shares the ordinary records on purpose: it runs the ordinary rules.

**(b) Can the analog axes put a kart where the keys cannot? No, apart from T2's braking.**
- Full axes and keys give the same race, position for position.
- About 310,000 kart steps with four players on all six courses and three classes, fed random levels plus NaN, infinities, strings, objects and missing values: no bad number, nothing out of range, no kart past its rail limit after its own step, no wrong lap.
- A phone gone stale lets go in the same step. The CPU takes over after 2 s, and a phone that comes back with keys only does not inherit the old axes. Pausing leaves nothing stuck, and when P1 leaves the garage the axes follow P2 to the new seat.
- Drift still needs speed and no brake. A light brake cancels a charge, a boost and a jet exactly as a full one does.

**(c) Fizz Tow and `finishField`**
- Tow: 54 runs on six courses, three classes and three karts, from 150, 450 and 1,500 m back with random steering. None went past a rail, none shot past the carrier, and the gap closed to 54 m in 4-14 s from 150 m and 12-22 s from 450 m. From 1,500 m most runs were still closing in when my 25 s limit or the round ended. It never pulls the carrier or a CPU-driven seat. A Cap Chase with a late starter is identical at 12, 24, 60 and 144 Hz. The exception is T3.
- `finishField`: seven rounds with one and two players, identical to the microsecond at 12, 24 and 60 Hz. No crossing before the player's or after the ten-second limit, no kart past the line without a time, the player's own state and statistics untouched, the race clock restored. A player who has not finished stays DNF, and the CPUs then stop at the same limit. The longest case (1,199 steps in one frame) took 9 ms here; a weak TV box would show it as one short hitch behind the result.

**(d) Is the same number shown everywhere? Yes, N1 is fixed.** 220 forced finishes, 204 of them photo finishes, with gaps from under 0.001 ms to 0.7 s, one and two players, race and cup: film headline, the verdict line, seat tickets, table times, table gaps, Finish cam and its freeze frame never disagreed, and every gap equals the difference between the two times shown. N2 is fixed too (`drivers.js` now uses `lapDistance`).

**(e) Did a fix break something?** Only what T1 describes. All 14 suites I ran pass: check, cues, drinks, duel, extensions, fenders, line, profile, reel, review, seams, sound, visits, cadence. One and four views on Splashcap Bay missed no frame.

**749e511 and the transport:** the early Ready is sent once, only from the garage and only if the game does not already count the phone as ready. The five spare bits in the frame are range-checked, and an older host is never sent them. The phone tests race, recovery, fx and grip pass locally. The missing-vacancy case I left open last time (the big screen loses the server) is handled by 08270cc: `recovery` covers it, and the seat is freed after 8 s in the garage.

## Not checked
- How the three karts, the tow and the light gas feel in a hand. T1 comes from scripted driving, not from a person.
- Real phones, TVs, gamepads and other browsers, and the live server.
- The handling with `seams=1` or `2` beyond its own suite, its records and reading the code.
- `pad/`, `phones.js` outside the axes, Ready and vacancy paths, `sound.js`, and the scenery commits (skimmed only). `tools/sweep.sh` was not run.
- 920a2a4, which arrived while I was working.
