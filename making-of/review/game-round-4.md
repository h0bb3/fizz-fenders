# Fizz Fenders, fourth look: d6d4d96 against 72377f0

Read by «Granskare fizz-mobiler» (Claude), 31 December 2026, for the producer. Local only, ports 8680-8688, muted, analytics blocked, no game code changed, nothing pushed. Chromium on the real GPU, and Firefox 153 with a software display and a silent sound device.

**Result: both faults are fixed. No critical or major finding, three minor ones (H1-H3).**

## Findings

### H1 (minor): the first key can take the sound away, or start something
- **Where:** `main.js:66` (M), `main.js:80-88` (the other keys); text in `index.html:106`.
- **See it:** load the game with the hint showing and press **M**, the key the pause screen and the tips call "Sound". The same press starts the audio *and* mutes it: context `running`, `_muted` true, hint gone, no sound. The mute is saved, so the next visit is silent with no hint from the start.
- With Space or Enter as the first key, sound comes on and the race starts, if no phone is still un-ready. P, G, T, Z and Tab change mode, speed or course. The keys always did that, but the hint now invites any key.
- **Should:** the first M should only turn sound on. **Suggestion:** if the audio is not running, let M unlock and set `_muted=false`; when the game is muted, show "Muted, press M" in the same place. For the other keys, "Click for sound" is the safest text, since a click has no side effect.

### H2 (minor): the hint covers the clock in the Finish cam
- **Where:** `style.css:338`, `#over.show~#enableSound{left:auto;right:2%}`; the clock is `#atLine`, right-aligned in the Finish cam header.
- **See it:** a phone-only race, no click on the computer, then hold Finish cam on the phone. The time at the line lies wholly under the hint, at 1920x1080, 1280x720, 1024x768 and 2560x1080. The winner's time at the bottom left is still readable.
- **Suggestion:** hide the hint while `#review` is up, or keep it left of the clock.

### H3 (minor): a third quick click on Garage can start a new round
- **Where:** `main.js:121-133`. The guard swallows one click and then clears itself.
- **See it:** click Garage three times, 60 or 120 ms apart, in Cap Chase at 1280x720: the third click lands on Play and the round starts. In Time Trial it changes the kart. Race and Cup have nothing under that spot. Two clicks up to 440 ms apart are safe in every mode; at 600 ms the second click counts, on purpose.
- **Suggestion:** swallow every click at that spot for about half a second instead of only the first.

## The sound hint

| Case | Chromium | Firefox 153 |
|---|---|---|
| Never touched, garage and race | up | up |
| Escape or Shift only (not a gesture) | up, context stays suspended | up, same |
| Any other key, or a click anywhere | gone, running | gone once it runs (up to about 2 s here) |
| Tab hidden, then back | up while hidden, gone on return | real tab switch: gone 1-3 s after return |
| `resume()` rejected on return | up, and the next click starts it | not run |
| Context closed | up, and stays up: no key or click brings sound back | not run |
| `#sound=synth` | same as the records | not run |
| Muted with M, or muted from last time | hidden, silent (H1) | not run |
| Touch tap | gone, running | not run |

- In Chromium the tab switch was simulated by setting `document.hidden`; in Firefox it was a real one.
- The hint is right about the *context*. It cannot know that the volume is 0 or that the sound files failed to load: then it is gone and the room is silent. The files are asked for again on their own. A browser with no audio at all shows the hint for ever. All three are rare.
- **Gamepad:** the line in `gamepads.js` is correct, and Chrome does count a press. Chromium's own source (`navigator_gamepad.cc`, `gamepad_comparisons.cc`) notifies a user activation from `getGamepads()` when a button is above 0.9 and the page is visible and, behind a feature flag, focused. The commit reads the activation just after that call. I did not run it with a real gamepad: a virtual one would have joined other agents' games on this machine. A scripted pad, which carries no activation, left the hint up as it should.
- **Clicks on it** do nothing but sound: three clicks each in the garage, tips, race, pause, film and results changed no mode, course, kart, seat or heat.
- **Cover:** checked in 47 screens at each of four window sizes, with one to four views. Clear of the QR code and room code, places, laps, drinks, warnings, maps, speed and countdown. In the garage it touches only the empty top edge of the logo. With two views it lies over the middle of the split line and about 165 px (of 1920) into each view, over the edge of the road. H2 is the one real overlap.

## The Garage fault
- **Cause:** the results row was plain text that let clicks through. A click on "Garage" hit the picture behind it, and any click there meant "race again". Now both are real buttons, and a click on the picture starts nothing, in the garage too.
- **Which path was broken:** only the mouse. On 72377f0 the phone and Q led to the garage in all four modes, and so did the phone with the first layout just before it was removed. If the owner pressed Garage on a *phone*, this commit does not explain what they saw: worth asking which one it was.
- **Now:** phone, Q and click pass in Race, Cup, Cap Chase and Time Trial, during the phone's 1.5 s guard, after it, and on a second press (except H3). During the 1.4-2 s finish film the mouse buttons are not on screen yet, and a click there does nothing. Q works then.
- **`tools/host.mjs` on the parent:** it fails, but at once and on where the hint stands, so it never reaches the Garage steps. With the hint checks taken out it passes for phone and Q and fails at the first click, as it should.

## cup.js and the tests
- `cup.js` changed only because the row is no longer rebuilt as text: it sets the label on the button and hides the Finish cam line in Time Trial and Cap Chase. Labels are right in all four modes.
- Cup flow by clicks: five heats on five courses, 28 points a heat, "New cup" after the fifth with the points back at zero. Leaving in heat 2 through pause and Q, or after heat 1 with Garage, clears heat and points.
- `sofa.sh`: nothing removed, `host.mjs` added. `sound.sh`: the first check is stricter (the hint must be up) and one was added.
- All passed at d6d4d96: 14 suites (check, review, extensions, line, cues, drinks, duel, fenders, seams, reel, visits, sound, cadence, profile) and the phone tests host, race, recovery, fx and grip.

## Not checked
- Real speakers, a real gamepad, Safari, the live server, and a real phone.
- e420cef (the drivers' arms), which is not part of this commit.

# Second commit: 2266cd5 against 39df8c5 (three to five laps)

31 December 2026, same reader and same rules. Ports 8680-8689, muted, no game code changed, nothing pushed. The driving figures come from the game's own scripts run by scripted drivers, not by people: **apex** (`line`: aims for the inside, full pops), **loose** (`novice`: steers, drifts and fires on a rhythm), **flow** (holds the drift through every bend), **steer only** (`nudge`: gas and short taps, no drift) and **gas only**.

**Result: laps, drinks, tabs, cues, phones and records are right. One major finding: the ten-second cutoff did not grow with the race, so slower players at the same screen are now often timed out.**

## Findings

### L1 (major): slower local players get DNF
- **Where:** `race.js:465`, `finishTimer=10` from the first local finish. The line is unchanged, but the race is now 1.5 to 2.5 times as long (3 to 5 times in the Cup), and so are the gaps between people.
- **Seen in the real game:** two seats, Splashcap Bay, Full Fizz, P1 apex and P2 loose. P1 finishes in 69.7 s with P2 605 m behind. Ten seconds later the race is cut with P2 27 m from the line: "DNF". On the parent the same two finish 4.1 s apart in Race and 3.1 s apart in the Cup.
- **How often:** 60 four-seat races per line-up (five courses, three classes, four seeds):

| Line-up | Seat | DNF, parent 2 laps | DNF now | Seconds behind the first player if allowed to finish: median / max |
|---|---|---|---|---|
| apex, flow, loose, gas only | flow | 0 | 49 | 12.5 / 18.7 |
| | loose | 0 | 37 | 10.8 / 19.7 |
| apex, loose, apex, loose | loose (P2 / P4) | 0 / 0 | 33 / 36 | 12.0 / 19.9 and 11.3 / 19.1 |
| loose, steer only, loose, steer only | steer only (P2 / P4) | 42 / 55 | 60 / 60 | 23.2 / 36.4 and 27.4 / 38.7 |
| four similar drivers | any | 0 | 10 seats in 9 races | about 7 / 12 |

- With one lap (the parent's Cup) only the gas-only driver was ever timed out.
- **Should:** everyone who drives the course gets to finish. **Suggestion:** let the allowance follow the distance. 20 s covers every loose and flow driver above. About 30 s covers most who only steer. The race ends as soon as the last local player is home, so equal players wait no longer than now. Show the seconds left to those still driving. `tools/line.sh` and `AGENTS.md` state the ten seconds and must follow.

### L2 (minor, a matter of taste): a good driver races alone
- **Where:** `race.js:307-311`. The new recovery starts 100 m behind the first local seat.
- **Seen, solo, apex driver:** share of the race with no kart within 80 m, parent two laps against now: Easy Pop 58 -> 79 %, Full Fizz 24 -> 57 %, Geyser 7 -> 26 %. The largest lead averages 197, 156 and 115 m.
- **Suggestion:** if the pack should stay in sight, start the recovery at 50 to 60 m. Try it by hand first: too much of it punishes good driving.

### L3 (minor): no test guards the new recovery
- With the recovery set to zero, cues, drinks, extensions and line all pass. The other suites were not run with that fault. It matters: without it 42 of 45 apex races on Easy Pop end with timed-out CPUs, in 7 of them the whole field.
- **Suggestion:** one assertion on `tools/pace.mjs`: apex driver, Easy Pop, no DNF.

## What was asked

**Laps and time.** The rule is applied to the measured centre line. Mean race time in seconds, solo, loose driver (apex to gas only in brackets):

| Course | Metres | Laps | Easy Pop | Full Fizz | Geyser |
|---|---|---|---|---|---|
| Splashcap Bay | 1,108 | 4 | 97 (83-149) | 81 (69-122) | 68 (60-107) |
| Boilworks | 1,156 | 4 | 100 (88-151) | 86 (73-125) | 72 (63-111) |
| Moonjuice Marina | 1,048 | 5 | 118 (99-171) | 96 (83-143) | 82 (71-124) |
| Highpour Falls | 1,239 | 3 | 83 (74-118) | 67 (61-99) | 57 (52-85) |
| Midnight Pop | 1,032 | 5 | 121 (101-163) | 100 (83-137) | 85 (71-119) |
| **Cup, driving only** | | 21 | **8:39** (7:25-12:32) | **7:12** (6:10-10:27) | **6:06** (5:16-9:05) |

The Cup was about 2:10, 1:49 and 1:33 for the loose driver, so it is now four times as long, before cards, films and results. Worth telling the owner.

**Cap Chase** is unaffected. `laps=2` is only a number there; every reader of it is behind a "not Chase" check. The Chase runs of `pace.mjs`, including the late-start one, are identical to the parent's to the last digit.

**Drinks.** Can on the road = drink in the hand, every time: five full races in the browser, two with one seat and three with four, 294 pickups on every lap, with a rewind forced straight after each new lap. No mismatch. A rewound kart keeps its lap, gets no second cue, and cannot collect a rack twice. CPUs take from the same table through the same function. No cans are drawn beyond the finish. The gold tab was hit on every lap by every seat.

**Last lap.** `lastLap` comes once, on the real last lap, after three, four or five laps, and not again after a rewind. The music follows it, in the Cup too.

**Text.** Title card, garage, tips and HUD give the right numbers. "HEAT 5/5 · LAP 5 / 5" fits with one to four views at three window sizes.

**Phones.** The lap goes into the existing `place` text, so an older pad page shows it without knowing about it. The event in a race is about 250 bytes; the limit is 2,048. "1ST · Lap 5/5" fits the pad header at seven screen sizes, the smallest 568x320.

**The finish.** `finishField` still runs the CPUs through the ordinary steps, so none can be placed better than it drove. The recovery adds speed only beyond 100 m behind the first local seat, and the highest CPU speed did not rise (66, 78 and 90 m/s before and after). In 540 solo races every CPU finished. A DNF is shown as DNF. The replay buffer and finish film record only the last stretch, so race length does not matter.

**The pack and the classes, solo.**
- Gas only: last in all 135 races, 33, 36 and 39 s behind on average.
- Easy Pop, loose driver: wins 96 % (89 % on the parent's two laps). Steer only: 5.5th, 8 s behind (4.7th and 3 s).
- Full Fizz, loose driver: 2.8th on average, a kart within 30 m for 90 % of the race. Steer only is now 23 s behind (10 s).
- Geyser, loose driver: 5.0th, 3 s behind (5.3rd, 2 s).

**Records.** Race wins use `-v4`. Trial ghosts keep `-v3`, and so do the `#seams` ghosts under their own names. A saved `best-v3` stays in storage and is not read as a new best.

## The 15 test files
I found no weaker assertion and none that cannot fail. Most changes are longer drives plus a lap count.
- **Proof by fault:** I put eleven faults into copies of the game. Ten were caught: tab side, last-lap cue on lap two, cans drawn by the old lap, cans beyond the finish, no rotation, wins under the old key, wrong lap rule, replay started a lap early, no lap on the phone, and the last-lap tune from lap two. The eleventh is L3.
- `sound.sh`: the old check that the Cup's band turned at 60 % of its single lap is gone with that rule, and a check that lap two does *not* turn it is new.
- `live.sh` now asserts that the first race on the public site is finished with `player.lap===laps` and `laps===4`. That is stricter, and it fails until this commit is deployed. I read it only; it drives the public site.
- `line.sh` now fixes the ten-second DNF of a late seat as intended behaviour: see L1.
- All passed at 2266cd5: the 14 suites and the phone tests host, race, recovery, fx and grip.

## Not checked
- How the longer races feel to people, real phones, real speakers, the live server.
- The commits between d6d4d96 and 39df8c5 (drivers' arms, `#drinks=1`).

# Third commit: ccec4bf against fb9320b (the answers to H1-H3)

31 December 2026, same reader and same rules. Chromium on the real GPU, Firefox 153 with a software display.

**Result: H1, H2 and H3 are closed. Two new minor findings (K1, K2) and one older fault (K3).**

| | Closed by doing? | What I saw |
|---|---|---|
| H1 first M | **Yes** | First M: audio runs, not muted, `muted` saved as false, hint gone, in both browsers. Second M mutes and says "Muted · Press M", and so does the page after a reload. M or a click on the hint unmutes. The hint now says "Click for sound"; Space and Enter still start, as decided. |
| H2 Finish cam clock | **Yes** | The clock is clear at 1920x1080, 1280x720, 1024x768 and 2560x1080, with the longest text. |
| H3 third click on Garage | **Yes** | Bursts of 3, 5 and 6 clicks, 60 to 400 ms apart, in all four modes: 16 of 16 stay in the garage with the same kart. The new burst test fails on d6d4d96 at the burst, as it should. |

## Findings

### K1 (minor): changing the volume does not refresh the hint, so it can be wrong for ever
- **Where:** `sound.js`, `setVolume()`. It never calls `soundHint()`.
- **See it:** save volume 0, reload, click once, then press **+** three times. The volume is 0.3 and the game is audible, but "Volume 0 · Press M" stays up, also through a race. Pressing M as it says then *mutes* the game.
- **The other way:** press **−** down to 0 while the sound runs: silence and no hint.
- **Why the test misses it:** `tools/sound.sh` sets the slider to 0 and reloads at once, and the reload draws the right text.
- **Suggestion:** call `soundHint()` in `setVolume()`, and test both directions without a reload.

### K2 (minor): "Sound failed" only covers a total failure
- **Where:** `sound.js`, `soundFrame.notice`: it needs *no* file at all to have arrived.
- **See it:** let `tick` load and block the rest: one of 64 files, a silent game, no hint. One missing effect should stay quiet, as the comment says, but missing music should not.
- **Suggestion:** decide by the tunes (`race`, `menu`) instead of by an empty list.

### K3 (minor, older than this commit): the volume slider on pause cannot be used with a mouse
- **Where:** `style.css`, `.screen{pointer-events:none}`; only buttons get it back.
- **See it:** pause and click anywhere on the slider: nothing happens, and the click lands on the picture. The same on 2266cd5, and from the history since the slider was added. README offers it. **−** and **+** work.
- **Suggestion:** `#volume{pointer-events:auto}`.

## The new texts and states
- **Up for ever?** Only by K1, or in a browser with no audio at all (as before). "Muted" stays through a race, in P1's view (P3's with three or four views), for people who muted on purpose. That is what I asked for in H1; if it bothers anyone, show it in the garage and on pause only.
- **Does retry fetch on every click?** No. Clicks elsewhere fetch nothing. A click on the hint, or M, starts one round, and not while a round is running. A round is up to 128 requests when everything fails (64 sounds, Ogg then MP3). Ten clicks in about a second gave five rounds with instant failures. Each failed round also doubles the wait before the next automatic one, up to 30 s, so clicking makes the game slower to recover by itself. Harmless.
- **M while files are missing** retries and does not mute.
- **Firefox** needs one to three seconds to start audio. A second M in that time does not mute. Fine.
- **Placement:** clear of maps, places, laps, warnings, speed, countdown, QR code and results in 47 screens at each of four sizes, with the longest text.

## Is the sound suite fragile by construction? Yes
Every check waits a fixed *wall-clock* time and then asserts something the *game clock* must have reached. The game clock moves at most 0.1 s per frame (`main.js`, `dt`), so any frame longer than that puts the game behind the test for good.
- **Not CPU shortage as such:** all eight parts passed on two cores (twice), on one core (twice), and on one core shared with one and with three busy loops.
- **Long frames do it.** In copies with artificial delays, on a free machine:

| Delay put into each frame | Parts that failed |
|---|---|
| none | none of 8 |
| 60 ms | race, midnight, turns |
| 130 ms | drinks, midnight, modes, turns |
| 450 ms on 2 % of frames, first run | race, drinks, midnight, modes, turns |
| the same, second run | race, drinks, shutter, midnight, modes |

- In the last two rows `drinks` and `modes` failed at different checks: the pattern the pad builder saw. I could not observe their machine load, so that this was the cause is likely, not proven.
- **Tightest:** the start (`:2.2` s for a 1.86 s countdown that must end), the twelve strokes and `Enter:.1 :1.9` for the title card.
- **Suggestion:** wait for the state with a limit ("until `c.tune==='race'`, at most 10 s") instead of a fixed time, and let the suite print its longest frame, so a red run says whether the machine was the reason. Until then, a red run on a busy machine means "run again alone".
- With `ANGLE=gl`, the default, headless Chromium on this machine has no WebGL and every part fails at once. Use `ANGLE=gl-egl`.

## Tests
- `host.mjs` passes at ccec4bf with and without `--garage`. With `--garage`, the parent of d6d4d96 passes phone and Q and fails at the mouse click, as the builder says.
- All 14 suites except cadence and profile were run here and pass, and so do the phone tests race, recovery, fx and grip.

# Fourth commit: be6a7c1 against 6ad71ca (time to finish, live tracking shot)

31 December 2026, same reader and same rules. Real GPU, local only. One caution: "finished" states in the picture, cost and end-of-race tests were staged by moving karts close to the line. The two-seat race and the simulated races were driven from start to finish.

**Result: L1, L2 and L3 are closed. No fault found in the tracking shot. Two new minor findings (M1, M2) and one gap in the tests (M3).**

| | Closed by doing? | What I saw |
|---|---|---|
| L1 slower players get DNF | **Yes** | Splashcap Bay, two seats, Full Fizz: P1 70.1 s, P2 **78.7 s and home**, with 27 s left on the clock. On the parent, P2 is still cut 27 m from the line. |
| L2 a good driver races alone | **Yes** | Apex driver's largest lead, median: Full Fizz 156 to 121 m, Geyser 115 to 90 m. Easy Pop is unchanged on purpose (197 m). This driver still wins every race; the two weaker drivers' win rates move by 5 points at most (loose, Full Fizz: 38 to 36 %). |
| L3 no test for the recovery | **Yes** | With the recovery switched off, `line.sh` fails: "Easy Pop course 0, rank 1, DNFs 4". |

## Four-seat races again
Four line-ups, 60 races each, on the five race courses in all three classes:

| Driver | Easy Pop, 45 s | Full Fizz, 35 s | Geyser, 30 s |
|---|---|---|---|
| Apex, flow, loose, rhythm, tour | 0 DNF | 0 | 0 |
| Only steers, never drifts | 0 of 40, last one home after 38.7 s | 0 of 40, 32.0 s | 0 of 40, 28.9 s |
| Only holds gas, never steers | 16 of 20 | 20 of 20 | 20 of 20 |

- The allowances fit. The margin for a driver who only steers is 1.1 s on Geyser, 3.0 s on Full Fizz and 6.3 s on Easy Pop.
- The countdown is shown to those still driving: seen with two, three and four views, and in every sample of P2's last 8.7 s above. It is its own label, so pickups and warnings no longer hide it. It stands still on pause.

## Findings

### M1 (minor): the finished player's phone does not know that they have finished
- **Where:** `phones.js` / `pad/pad.js`: the phase stays `playing` until the results.
- **See it:** two phones, P1 crosses the line. P1's phone keeps Gas, Drift ("0%") and Drink, and "1ST · Lap 4/4", until everybody is home. By the code, a finished kart is no longer driven, so only Pause does anything. This was so before, but for at most 10 s; now it can be 45. Neither phone shows the clock.
- **Suggestion:** "Finished · 1ST" in place of the lap, and dim the pedals. Keep Pause for the leader.

### M2 (minor, your decision): one player who has stopped holds up the rest
- **See it:** a seat that cannot get home keeps the others waiting for the whole 45, 35 or 30 s, in every heat of a Cup. In the simulation that was 56 of 60 races with a player who only holds gas. The only way out is Pause, then Garage, which gives up the race.
- **Suggestion:** when every player still out has given no input for about 8 s, cut the clock to 5 s. I did not test a phone that disconnects in this phase.

### M3 (minor): the new 55 m limit has no test
- **See it:** set it back to 100 m for Full Fizz and Geyser and `line.sh` still passes. The new check only drives Easy Pop.
- **Suggestion:** one Full Fizz race in the same check, with a ceiling on the median lead.

## The tracking shot
- **What:** a finished player's own view shows the next local player still driving, from the front, with name and metres left. It goes in seat order and moves on when that one finishes. It lasts until the last local player is home or the clock runs out. Players still driving see their own view as before.
- **Picture:** 40 places, eight on each race course, with the kart in different lanes: the kart is in view and unobstructed every time, also under water, in the air and with the tallest head. Two finished players get the same picture, which is fine.
- **Untrue?** Nothing found. The label matched the kart in every frame, the place shown is the finished player's own final place, finished karts are not drawn, and I logged no bursts or sound cues from a finished player. I did not listen to the engine mix in this phase.
- **Film and results:** the results came once, with one call to the finish line film, in a four-seat race, a first heat and the last heat.

### Cost in four views
| | Parent | be6a7c1 |
|---|---|---|
| `profile.sh`, frames over 25 ms, two runs each, alternating | 0 of 1,339 and 0 of 1,340 | 0 of 1,341 and 0 of 1,338 |
| Everyone driving: draws, triangles | 452, 1.16 M | 452, 1.16 M |
| Three finished, one driving: draws, triangles | 326, 0.67 M | 359, 0.94 M |
| The same: long frames in 6 s, two runs | 0, 0 | 0, 0 |

- The shot costs more than the empty views before it, but less than four people driving.
- **The builder's 161 of 1,198 is not the tracking shot.** `profile.sh` never reaches a finish, so the shot is not in that measurement at all. I did not see their machine, but load on it is the likely reason.
- Settling the CPUs at the end took 10 to 14 ms, once, with CPUs 900 m from home.

## The rest of what was asked
- **Cup:** the first heat ends with "Next heat" and the last with "New cup", points given once.
- **Cap Chase and Time Trial:** no clock and no tracking shot; both end as before. Solo still gives 10 s.
- **1.5 s guard:** starts at the results, not at the player's own finish. A tap inside it did nothing, the buttons opened after 1,500 ms, and Garage then worked. A pause during the tracking shot shows Garage and Resume, and Resume goes back to it.
- **Back to ten seconds:** `line.sh` fails. **Tracking shot removed:** fails. **Recovery off:** fails.

## Tests
- Pass: line, review, cues, extensions, drinks, duel, fenders, seams, visits, check, reel, cadence, profile (four views), host, and the phone tests race, recovery and fx.
- **sound:** failed once at the end of my series, at the `warn6` check, which allows 50 ms after a pause. All eight parts passed when run again. This is the fragility described under ccec4bf; the commit does not touch the sound.
- **phone grip:** my first run hit my own 200 s limit (it needs 345 s). The second timed out at line 1187 while I ran the sound suite beside it. After that it passed on both the parent and this commit, run side by side. The commit does not touch the phone layer. This test is also sensitive to load.

# Fifth commit: 750184b against 3a59f66 (pink bubbles as the default)

31 December 2026, same reader and same rules. The machine was shared: simulations in node, then one browser at a time at low priority and in short runs. I ran only the `seams` and `fenders` suites, no sound and no real-time profile.

**Result: correct. No saved record is lost or mixed, Easy Pop is unchanged, and the finish allowances still hold. Six minor points (N1-N6), none of which needs the default taken back.**

## Findings

### N1 (minor): a returning player's times and ghosts disappear without a word
- **See it:** saved stock wins and ghosts on Full Fizz and Geyser, then open the game as usual: no best time and no ghost, and Time Trial offers the first-time target again. Easy Pop still shows its own. Everything is still stored and comes back with `#seams=0`.
- **Why it matters:** only the README says so. In the game it looks as if the records were deleted.
- **Suggestion:** one line in the garage when a stock record exists and the new book is empty, for example "New handling, new records".

### N2 (minor): two marks lie in the yellow run-up to the ramp
- **Where:** `seams.js`: Moonjuice Marina 551 m (the run-up starts at 523 m) and Twist-Off 342 m (it starts at 341 m). The ramps themselves are clear.
- **See it:** pink paint under the yellow lines and arrows. On Marina the player sees "DRIFT ON BUBBLES" while the yellow lane shows where to take off.
- **Suggestion:** move or drop them, or accept them on purpose; a matter of taste. The placement check in `tools/seams.sh` covers strips, gaps, the midnight numerals and the side of the bend, but not the run-up, the drink racks or the start.

### N3 (minor): the hint never gives up on a player who misses the paint
- **Where:** `seamHint()`: it stops after two touches or two bonuses, not after a number of showings.
- **See it:** a player who only holds gas gets "DRIFT ON BUBBLES" 16 times in two laps of Highpour Falls (9 s in all) and 12 times on Midnight Pop.
- **Suggestion:** stop after about six showings.

### N4 (minor): the tip uses words that are explained after it
- "Drift over them on the inside for faster charge or a longer pop at gold" comes before "Shake it", which explains drift, pop and gold. A new player reads it in the wrong order.
- **Suggestion:** move Pink bubbles below Shake it. "CLOSE!" and "APEX!" are not explained anywhere; "CLOSE! Touch the bubbles" would explain itself.
- "CLOSE!" also takes the place of "RELEASE" at gold for up to 0.4 s. `fenders.sh` shows that on the very first bend. In my 20 runs it hid the release cue for 0.5 s in all, in one run.

### N5 (minor): an unknown value gives the old handling
- `#seams=3` and `#seams=` select 0, with the stock records. For a default of 2, a mistyped value should give 2.

### N6 (minor, rare): the paint is reflected in the karts after the graphics restart
- `main.js`, `webglcontextrestored`, calls `captureScenery()` with the paint on the road. I lost and restored the context: the paint was in that capture. In course and class switches it is not, as intended.
- **Suggestion:** detach it in `captureScenery()` instead of in `cupReset()`.

## Records and ghosts
Saved values were put in by hand, then read back on each page (win / ghost, seconds):

| Saved | Page | Easy Pop | Full Fizz | Geyser |
|---|---|---|---|---|
| Stock only | default | 90 / 24 | none | none |
| Stock only | `#seams=0` | 90 / 24 | 70 / 20 | 60 / 17 |
| `seams2` only | default | none | 72 / 21 | 64 / 18 |
| `seams2` only | `#seams=0` | none | none | none |
| Both | default and `#seams=2` | 90 / 24 | 72 / 21 | 64 / 18 |
| Both | `#seams=0` | 90 / 24 | 70 / 20 | 60 / 17 |
| Both | `#seams=1` | 90 / 24 | 71 / 20.5 | none |

- Loading, and changing class on, any of these pages changed no saved value. Two-lap wins and `-v3` race wins are left alone and never shown.
- As a stock player on the default page I drove a full Time Trial and won a race (the race staged near the line). Only `clean-lap-seams2-v3` and `best-seams2-v4` were written; every older key kept its value.
- A ghost cannot be played back under another rule: the rule is part of the key and is fixed for the page. The separate books matter: with the same inputs the default is up to 1.95 s a lap faster, and up to 0.99 s slower.

## Handling over the new distances
Default against `#seams=0`, same seeds, 30 solo races per cell (all five race courses, all karts):

| Driver | Full Fizz: wins | Full Fizz: mean time | Geyser: wins | Geyser: mean time |
|---|---|---|---|---|
| Apex | 100 to 100 % | 74.0 to 71.5 s | 100 to 100 % | 63.2 to 61.4 s |
| Drifting beginner | **37 to 60 %** | 86.2 to 84.4 s | 7 to 7 % | 72.9 to 72.1 s |
| Always drifting ("flow") | 17 to 27 % | 86.2 to 85.6 s | 0 to 3 % | 72.8 to 72.4 s |
| Gas only | 0, always sixth | 125.5 to 122.9 s | 0, always sixth | 109.1 to 107.8 s |

- **Easy Pop:** the same with both settings in every figure, solo, four seats and Time Trial.
- **Running away:** the apex driver's largest lead, median, grows from 116 to 142 m on Full Fizz and from 86 to 106 m on Geyser. That takes back most of what the 55 m recovery limit gained. No CPU was timed out in any solo race.
- **Allowances:** in 240 four-seat races per setting, only the gas-only driver is timed out, as before. The tightest are those who only steer: 31.9 of 35 s on Full Fizz and 27.5 of 30 s on Geyser.
- **For the owner:** Full Fizz gets clearly easier for a beginner who drifts. That may be welcome; it is the largest change in the numbers.

## The paint and the other modes
- All 29 marks are clear of the start, ramps, drink racks, gaps, full-width strips and midnight numerals, and on the inside of a bend. The run-ups are N2.
- Visible and readable under water, at night and in four views. The player's own driver can cover part of a mark at the last moment.
- **Cost confirmed:** eight draws and 1,344 triangles in four views. I did not measure frame times.
- Race, Cup, Cap Chase and Time Trial: the right paint after class change, course change, start and restart, none on Easy Pop, never two sets. All five Cup heats and the new cup after them show the marks of their own course only.
- **Cap Chase:** 108 simulated rounds per driver and setting on three courses. The gas-only driver still almost never wins (1 %), the drifting beginner goes from 29 to 32 %, and the apex driver holds the cap for 21.5 s instead of 18.2.
- **Pit Tips** fit in all four modes at 1920x1080, 1280x720, 1366x650, 1024x768 and 1280x600. The bubble tip is hidden on Easy Pop and with `#seams=0`.
- No page errors in any run.

## Tests
`seams` and `fenders` pass here. Each of these faults makes `seams.sh` fail: the default silently back to stock, the default set to 1, Easy Pop given the bubbles and the lift, the default writing to the stock record keys, and the paint not taken off before a class change. `live.sh` also asserts the default on the published page (read, not run).

---

# Sixth commit: 8764108 against 7dfd4b2 (sound controls, idle finishes, labels), with 45cfb49 (the finished phone)

**Verdict:** correct, and it can stay. K1, K2, K3, M1 and M3 are closed. M2 is closed for keyboard, gamepad and a phone that lies level, but **not for a phone that steers by tilt and is put down askew** (P1). That is the default way to hold a phone, so fix P1 next. Three smaller points.

| Point | Closed? | By doing |
|---|---|---|
| K1 volume and hint | **Yes** | 0 saved, reload, + three times: the hint goes. − to 0 while driving: it comes. + takes it away. |
| K2 partial sound failure | **Yes** | One file blocked at a time: the hint shows for each of `menu`, `rag`, `race`, `last`, `engine`, and when only `tick` arrives. It stays away when only `go` and `lap` are missing. With the network back it goes by itself. |
| K3 slider by mouse | **Yes** | Click, drag and drag past the end at 1280x720 (one view), 1920x810 (two) and 960x540 (four). The hint lies clear of the slider and can be clicked. After Escape the arrow keys steer the kart, not the slider. |
| M1 finished phone | **Yes** | Two phones: "Finished · 1ST / The others have 31 s", the other "6TH · Lap 1/4 · 31 s". Phone and screen were more than 1 s apart in 8 of 885 samples, and the phones follow the cut to 5. |
| M2 stopped player | **Partly** | See P1. Otherwise: standing still, 12.9 s instead of 35; letting go at full speed, 16.3 to 16.6 s in the three classes. |
| M3 the 55 m limit | **Yes** | Set back to 100 m, `line.sh` fails. |
| Seat label on the lap box | **Yes** | Driven in two to four views at four sizes: 0 overlaps. The parent has 11 with the same script, all at 1920x810. |

## Findings

### P1 (minor, but M2 stays open where most people play): a tilted phone counts as input
- **Where:** `race.js`, `human()`: `turn` resets `finishIdle`. A phone in tilt mode sends steering all the time, with no thumb on it. The dead zone is 4° from the driver's neutral.
- **See it:** two phones. P1 finishes, P2 has let go and lays the phone down 8° to one side (steering 0.13): everybody waits the full 35 s. The same at 20°. Laid level, or flat on a table: 13 s. Any steering above 0 is enough; 0.01 does it.
- **Suggestion:** drop `turn` from that condition. The clock only runs while the kart stands still, and steering moves nothing then. I tried it in a copy: the wait is 12.9 s at every steering value. `line.sh` uses a tap on `KeyA` as the sign of life; use the gas key instead.

### P2 (minor, your decision): coming back after the cut does not give the time back
- **See it:** P2 stands still for 8 s, the clock goes from 27 to 5, and P2 drives on 1 s later: DNF 4 s after that, with 22 s of the allowance never used. Nothing on the phone or the screen warns before the cut.
- **Suggestion:** remember what was cut and give it back on the first gas; or say "Still there?" from about 5 s.

### P3 (minor): `sound.sh` no longer notices a sound that plays twice
- **Where:** `tools/sound.sh`: the checks were made at a fixed time and are now `until=`, true at the first instant. `h("splash:0")===1` passes before a second splash can come.
- **See it:** make the splash sound again 0.25 s later (heard twice): the new `race` part passes, the parent's fails. The parent's passes without the fault.
- **Suggestion:** after the part, one `assert` that the one-off sounds (`splash`, `surface`, `pop`, `go`) are still at 1.

### P4 (minor, older than this commit): the phone of a driver who did not finish shows a place
- **See it:** the screen says DNF, the phone "6TH · Bram". With shorter waits it is seen more often. Suggest "DNF · Bram".

## What the idle rule does in the other cases
| Case | Result |
|---|---|
| Coasts on purpose | Never counted while the kart moves. From full speed it takes 2.5 to 10.6 s to stop, on all six courses, and only then do the 8 s begin. |
| Keyboard, one key held | Gas, brake or drift: the full 35 s. Drink held, look back, or left and right together: counts as idle, 12.9 s. A tap on gas each 7 s holds the clock open. |
| Phone stalls for 3 s | The CPU takes the kart for a moment, the count starts again, no early cut. |
| Phone stalls for 1.2 s near the end of the count | The count goes on: cut at 8 s. Reasonable. |
| Phone gone, or gamepad lost (CPU seat) | Never idle: the full allowance, as before. When the CPU seat is home, an idle seat gets its own 8 + 5 s. |
| One idle, one still driving | The clock stays open for the driver. The idle one's 8 s start when the driver is home, so up to 13 s more. |
| Frozen by a Still Soda | The count starts again. |
| Pause, restart, next Cup heat | Clock and count stand still on pause; both are 0 after a restart; the next heat works and points are given. |
| Solo, Time Trial, Cap Chase | Not touched: no clock and no count in 70 s without input, and Cap Chase ends at 45 s. |
| CPUs still out when the clock is cut | Six races, up to four CPUs out when P1 came home: none got DNF. |

## Tests
- `fenders`, `line`, `host.mjs` and all eight parts of `sound` pass here, `sound` on a machine with a load of about 28. The longer waits do their job.
- Each fault fails its suite at the right check: no cut, coasting counted as idle, 100 m on Full Fizz, the label over the lap box, no hint refresh, "Sound failed" only for a total failure, the slider without the mouse.
- `link/test/grip.js` passes over both transports, run one at a time (the first try, both together, hit my own 280 s limit in the second half). It covers "Finished", the clock on both phones and Pause.
- **Not checked:** real phones (tilt was a simulated sensor), the real-time profile, frame times, and the suites this commit does not touch.

---

# Seventh commit: 08cc22d (clock strokes) and 397a591 (moved bubbles, tips, records) against c2872f1

**Verdict:** both can stay. With no stall the twelve strokes are the same as before to the millisecond, and a 450 ms stall no longer makes a hole. N1 to N6 are closed. But two things around the clock sound different from before, which the owner should know (Q1), and the marks went too far in on seven bends: drivers who hit them yesterday now miss (Q2).

## 08cc22d, the clock

How: `sound.js` itself, parent and new, run in node against a simulated audio clock with the same frames, 40 starting points per case. Then once in a real page.

| Case | Parent | 08cc22d |
|---|---|---|
| No stall: 60 fps, 30 fps, jitter, 20 to 45 ms frames, one and four seats | 3,840 strokes | same time, level, side and pitch: largest difference 0 |
| Stall 100 ms | hole in 5 of 40 | none |
| Stall 250 ms | 26 of 40 | none |
| Stall 450 ms | 40 of 40, gap up to 3 beats | none |
| Stall 600 ms | 40 of 40, up to 3 beats | none |
| Stall 900 ms (longer than the look-ahead) | up to 4 beats | up to 3 beats, then on the beat again |
| Stall 1,500 ms | up to 7 beats | up to 5 beats |

- **Always twelve,** also after a stall longer than the look-ahead. A stroke that falls inside a stall keeps the level it was given up to 0.6 s earlier: at most 2.7 dB off when driving past the clock at 45 m/s.
- **The beat:** all on the band's beat. New and better: when the last lap is announced the strokes stay on the old band's beat until the bar where the tune changes. The parent went over to the new tune's grid as soon as the last lap was announced.
- **Nothing left behind:** restart, pause and garage, garage directly, course change in the same frame: no stroke starts after the frame that leaves. If that very frame is stalled, a stroke queued for the stall is heard, which cannot be avoided. Never twice.
- **Pause** holds the rest and goes on afterwards. Tips opened from pause no longer lose the rest (the parent did).
- **Real page:** undisturbed, 450 ms stall and 2 s hidden tab: twelve strokes, one beat apart. 1,000 ms: twelve with one gap of 2 beats. Restart and garage: nothing queued.

## Findings

### Q1 (for the owner's ear, not a fault): two cases do not sound as before
- **Still Soda:** the parent went on striking through the warning, and struck unheard in the silence. Now the clock stops at the warning and gives the remaining strokes when the band is back. Example: 4 strokes, 3.1 s without, then 8.
- **Finish:** the parent went on striking over the shot of the line. Now it stops when the last driver is home. That follows the rule in AGENTS.md (only the bell and the crowd there), but it is a change.

### Q2 (minor): seven marks are now too far in for the drivers who hit them yesterday
- **Why:** all seven come just after the road has turned the other way. The kart is still in the middle of the road at the mark (mean 1 m on the wrong side to 2.6 m inside), so it passes outside the paint. Nobody is at the rail there, so the rail rule helps no one.
- **See it:** share of passes that hit, Full Fizz and Geyser, 18 races per course and driver:

| Mark now | Good line: yesterday, now | Rail-hugger: yesterday, now | With 3.7 m inset (line, hugger) |
|---|---|---|---|
| Splashcap Bay 428 | 96, 68 % | 82, 25 % | 90, 76 % |
| Splashcap Bay 487 | 69, 14 % | 99, 24 % | 36, 78 % |
| Splashcap Bay 887 | 100, 21 % | 99, 42 % | 74, 86 % |
| Boilworks 340 | 62, 28 % | 24, 3 % | 62, 18 % |
| Marina 265 | 48, 0 % | 78, 1 % | 16, 18 % |
| Marina 697 | 100, 98 % | 97, 6 % | 100, 82 % |
| Marina 841 | 74, 7 % | 93, 48 % | 33, 69 % |

- 72 to 90 passes per figure. All seven are the first mark after the road has turned the other way.
- **They can be reached on purpose:** a driver who steers for the mark hits five of them in 90 to 100 % of passes, 428 in 69 % and Boilworks 340 in 33 % (yesterday 93 and 68 %).
- **Suggestion:** give these seven yesterday's inset (2.5 to 3.5 m) or 3.7 m, and check the rail contact only where karts reach the rail. Moving them 12 or 22 m later did not help. The other 22 marks are fine as they are: the always-drifting driver now hits Splashcap 112 in 88 % (yesterday 36 to 38 %), which was the critic's strip.

### Q3 (minor, your decision): a ghost from yesterday ran on other marks
- **Where:** the keys are still `-seams2`. Nothing is lost, but the lap is not quite the same: the best lap of all my drivers is 0.13 to 0.37 s slower than yesterday in nine of ten course and class pairs (0.08 s faster on Boilworks, Full Fizz). A record from yesterday is therefore a little harder to beat, and its ghost cuts where there is no paint now.
- **Suggestion:** the default was out for about a day. If Q2 is changed too, change the marks once more and then give the keys a new number, once. Otherwise leave it.

## 397a591: N1 to N6
| Point | Closed? | By doing |
|---|---|---|
| N1 lost records | **Yes** | "New handling, new records" under the course name in Race and Time Trial when only stock saves exist. Not in Cup, Cap Chase, with two players, on Easy Pop, or where there is no old record. Clear of the other text at five sizes. |
| N2 run-ups | **Yes** | Marina 551 to 510 m, Twist-Off 342 to 328 m; both end before the 64 m run-up. 510 lies at the entry of the bend, but 86 to 95 % of the good drivers hit it. |
| N3 prompt for ever | **Yes** | Gas only, two and a half laps: at most six marks (4 to 13 showings, the count includes interruptions at the same mark). |
| N4 tips and labels | **Yes** | Bubbles come after "Shake it", "CLOSE!" is explained, and at gold RELEASE stays. During an attack at gold the bar keeps a "LONG POP" tab. "APEX!" itself is still not explained; the word comes with FIZZ or LONG POP, which is enough. |
| N5 unknown value | **Yes** | `#seams=3` and `#seams=` give the default and its records. |
| N6 reflections | **Yes** | Lost and restored graphics: no paint in the capture (it was there before). The paint is back on the road afterwards. |

- **Placement:** all 29 marks are clear of the start, ramps with a 64 m run-up, racks, gaps, strips and numerals, and on the inside. Every mark now touches the tyres of a kart drifting along the rail, light and heavy; yesterday 7 of 29 did for the heavy kart and 2 for the light one.
- **Tip against the game:** true. It is hidden on Easy Pop, also when opened from pause, and fits in every mode at five sizes. The tip about straights is right for the default and hidden for `#seams=1`.

## The pace matrix, 60 solo races per figure
| Driver, class | No bubbles | Yesterday | Now |
|---|---|---|---|
| Drifting beginner, Full Fizz: wins | 38 % | 62 % | 55 % |
| Always drifting, Full Fizz | 18 % | 25 % | 32 % |
| Good line, Full Fizz: time, median of largest lead | 74.0 s, 117 m | 71.4 s, 144 m | 72.0 s, 138 m |
| Drifting beginner, Geyser | 3 % | 8 % | 5 % |
| Tour (drifts in every bend), Geyser | 43 % | 77 % | 67 % |
| Good line, Geyser | 63.3 s, 86 m | 61.4 s, 105 m | 62.0 s, 96 m |

- A small step back towards the field, mostly because of Q2. 55 against 62 % is within chance for 60 races. The gas-only driver is last as before, Easy Pop is the same in every figure, and no CPU was timed out.
- **Cap Chase:** 108 rounds per driver: gas-only never wins, the good line holds the cap for 18.0 s (yesterday 18.4), the beginner wins 29 % (31 %).

## Tests
`seams`, `fenders` and the `midnight` part of `sound` pass here. **Not run:** the other `sound` parts and suites (the artist's round), frame times, real devices. I listened to nothing.

---

# Eighth commit: bec2535 (finish clock, sound counts) and c0f26e1 (clock through Still Soda, seven strips), with the road change f2320e8

**Verdict:** both are correct and can stay. P1, P2, P3, Q1a and Q2 are closed. I found nothing that must be fixed; two remarks at the end.

## bec2535: P1 to P3
| Point | Closed? | By doing |
|---|---|---|
| P1 tilted phone | **Yes** | Steering 0, 0.01, 0.2 and 1 without a thumb: 12.9 s each. Also with three phones over the real link, one laid 20 degrees to the side. |
| P2 time back | **Yes** | One tap on gas, brake or drift 1 s after the cut: 3.7 to 25.7 s. The first deadline held in every case, to the millisecond. |
| P3 sounds that play twice | **Yes** | With a second splash 0.25 s later, `sound race` fails: "splash:0 played 2 times". |

| What "gives the time back" could do wrong | Result |
|---|---|
| Tap on gas each 7 s, never driving | No cut. The race ends at 35.0 s, as it would without the rule. Each 8.5 s: three cuts, three returns, 35.0 s. Each 12 s: 35.0 s. |
| Back in the last 0.1 s | 0.1 to 22.1 s, ends at 35.0 s. |
| Two idle, one returns and drives | The clock is back for both. When the returned driver is home, the other gets a new 8 + 5 s: 28.0 s in all. |
| Finished driver presses gas; drink, look back, steering | Nothing comes back. |
| Rolled by a bump after the cut | Nothing comes back, ends at 12.9 s. |
| Gas while held by a Still Soda after the cut | Comes back. |
| Phones | Screen and three phones: 5, 4, 3, then 25, 24 on all. More than 1 s apart in 1 of 107 samples (the moment of the cut). |
| Pause for 20 s after the cut | Clock and removed seconds stand still. |
| Restart, next Cup heat | All three values are 0, also with gas held into the heat. Five heats, each with a cut: points for all, cup ends normally. Cut, back, home at 14.0 s: 2nd place and its points. |
| Solo, Cap Chase | Not touched. |

## c0f26e1: the clock
- **Still Soda:** `sound.js` of the parent of 08cc22d against now, on the simulated audio clock. The warning, the strike and the return of the band placed at each of the twelve strokes, slightly before and after, with one and four seats, seat 1 or 3 caught, and five lengths of warning and silence. **28,872 strokes: no difference** in time, level, side or pitch. Always twelve.
- **In the real game,** muted, with a real can thrown at three moments: twelve strokes, one beat apart, one or two of them in the silence. The same when P2 of two is caught, and when a computer is caught (no silence then).
- **Stalls:** the whole table from the seventh read is unchanged: none lost up to 600 ms. A 250 or 450 ms stall in the warning, at the strike, in the silence or at the return: no hole in 96 runs (the old parent: 73 of 96).
- **No stall:** 3,840 strokes, still no difference.
- **Mixed cases:** last lap announced before or during a soda, two sodas in a row, pause in the silence: twelve strokes. Finish or garage in the silence: nothing afterwards.

## c0f26e1: the seven strips
Share of passes that hit, Full Fizz and Geyser, 72 passes per figure: yesterday / 397a591 / now.

| Mark | Inset now | Good line | Rail-hugger | Aims for it | Always drifting |
|---|---|---|---|---|---|
| Splashcap 428 | 1.8 | 96 / 68 / **100** | 82 / 25 / **96** | 93 / 69 / 99 | 7 / 1 / 40 |
| Splashcap 487 | 1.8 | 69 / 14 / **90** | 99 / 24 / **100** | 100 / 90 / 100 | 90 / 81 / 89 |
| Splashcap 887 | 2.3 | 100 / 21 / **100** | 99 / 42 / **100** | 100 / 100 / 100 | 3 / 1 / 6 |
| Boilworks 340 | 1.8 | 62 / 28 / **94** | 24 / 3 / **68** | 68 / 33 / 92 | 14 / 8 / 17 |
| Marina 265 | 1.8 | 48 / 0 / **78** | 78 / 1 / **87** | 100 / 92 / 100 | 1 / 1 / 1 |
| Marina 697 | 2.4 | 100 / 98 / **100** | 97 / 6 / **98** | 100 / 98 / 100 | 2 / 0 / 3 |
| Marina 841 | 1.8 | 74 / 7 / **98** | 93 / 48 / **100** | 100 / 100 / 100 | 89 / 24 / 92 |

- As good as yesterday or better on all seven for the first three drivers. The always-drifting driver misses 887, 265 and 697, as the builder says, and did so yesterday too.
- **Placement:** all 29 marks are clear of the start, the 64 m run-ups, racks, gaps, strips and numerals. The other 22 still reach a kart at the rail.
- **On the road after f2320e8:** measured against the road mesh at 30 points per mark: every mark lies 3.5 to 5.1 cm above the road, none buried, none beside it. Twist-Off 328 is 400 m from the changed stretch. Highpour 1182 lies at its end: paint 4.5 to 5.0 cm above the road, and dry (lowest point 3.5 m above the sea).
- **Pace** on Splashcap, Boilworks and Marina, 54 races per figure: good line on Full Fizz 73.1 to 72.5 s, largest lead 142 to 145 m; on Geyser 63.1 to 62.3 s, 100 to 116 m. Beginner's time on Full Fizz the same (85.9 s). Gas-only never wins, no CPU timed out, Easy Pop the same in every figure.

## Remarks (nothing to do now)
- **A phone that drops out after the cut:** the CPU takes the kart, but the seconds do not come back, and the seat gets DNF. Before the cut the CPU keeps the clock open. That driver had not touched anything for 8 s, so I would leave it.
- **Marina 402 and 928:** not among the seven, but the good line now hits them in 63 and 36 % (yesterday 100 and 60 %). A driver who aims for them hits both in 99 % or more. Look at them the next time marks are moved.

## Tests
- `line`, `seams`, `sound race` and `sound midnight` pass.
- Each fault fails its suite at the right check: steering counts as input, no time back, a second splash, the clock held during a soda, Splashcap 428 back at 5 m.
- **Not run:** the other suites, frame times, real phones. I listened to nothing. The limbs (fcb1d38) were not part of this read.

# Garage by keyboard
**Verdict: yes, one keyboard route restarts the race when the player means Garage, then and now: move towards Garage with an arrow or Tab, then press Enter.** Arrows and Tab do nothing, and Enter always means "race again". Q and Escape always reach the Garage.

23acc5e and d6d4d96^ behave the same in Race, Cup heat 1, last heat, Cap Chase and time trial (77 keys each):

| Key | Result screen |
|---|---|
| Q, Escape | Garage (a Cup's points are cleared) |
| Enter, R | Next race, heat or cup |
| / | Tips; the next key only closes them, Q too |
| M / C held | Sound / finish cam |
| G, Space, arrows, Tab, X, E, all others | Nothing |

- **Focus:** on no button at arrival, and Tab cannot move it. If something else focuses Garage, Enter still restarts.
- **After a mouse click on Garage:** now you are in the Garage, where Enter or Space starts a race as usual. On d6d4d96^ the click itself restarted, and Q then did nothing.
- **Held over the finish:** nothing fires, on release either. Tapping Enter through the finish restarts at once; tapping drift or drink keys does not.
- **Enter, then Q while the iris closes (0.95 s):** the race starts anyway.
- **Keyboard plus phone:** same keys, and the phone's Garage button works.

**What the owner met:** most likely the mouse click. By keyboard, only arrow or Tab plus Enter fits.

**Smallest fix**, in `frame()` before `runReel`, on `over`/`won`: Right focuses Garage, Left "again", Tab swaps; Enter with Garage focused counts as Q. Six lines, tried on a scratch copy in four modes: Right or Tab + Enter gives Garage, plain Enter still races, steering held over the line changes nothing. The pink highlight is already in the CSS.

**Not tested:** other browsers than Chromium, a real phone, the phone as P1 on the old tree.
