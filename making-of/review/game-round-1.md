# Review: the game itself

Read at 7c961ff. Main moved to 0a3d81a (Twist-Off) during the review, so I reran the course, chase and random-input tests and four suites there. Line numbers are at 0a3d81a. Local tests only, no code changed. Wall physics and the cut to the podium were left out, as asked.

**Result: no critical finding, one major, seven minor. Places, laps, cup points, records and all seven drinks follow their rules in every test I ran.**

## Major

### G1. Opening the tips in the garage turns guests away and can leave a dead seat
`phones.js:89`, `phones.js:271`

Both lines require `state==='title'`, but the tips screen sets the state to `help`. The room itself stays open.

- **Guests are refused.** A guest who scans while the tips are open is thrown out with "Removed by host" (reproduced).
- **A seat gets stuck.** If a phone leaves while the tips are open, the one `vacant` message is ignored and never sent again. Reproduced with two phones: the race ran as split screen with a computer in the empty half. The seat was still taken 12 s after returning to the garage, Time Trial could not be chosen, and the P2 number could not be clicked.
- **Ways out I can see:** close the room, or have a new guest take that slot.
- **Suggest:** treat `help` opened from the garage as the garage in both places. Also clear seats whose phone is gone when the state returns to `title`.

## Minor

### G2. In split screen, effects freeze on a kart that has finished
`race.js:378`

- The line clears speed, boost and jets, but not `pulse`, `hic`, `spin`, `hop`, `strawTime` or `guard`. A finished kart is no longer updated, so they stay until the round ends, up to 10 s.
- **Reproduced:** 5.9 s after the line, the view still had the red Quake ring and red tint, the hiccup foam, and "BUMP TO PASS" beside "FINISHED!".
- **Suggest:** clear all timed effects once, when `p.finish` is set.

### G3. A second tab can overwrite a better record
`trial.js:86`, `main.js:28`

- Records are read once per class and then kept in memory. **Reproduced for ghosts:** tab A stored 40.1 s, then tab B stored 60.1 s over it. Winning times use the same pattern (read, not run).
- **Suggest:** read the stored value again just before writing, and write only if the new time is better.

### G4. A kart one lap down passes straight through the others
`race.js:366`, `chase.js:9, 86`

- Bumps compare total distance, while the display compares position on the track. Wakes and gold foam use the same total distance (read in the code).
- **Reproduced in Cap Chase:** beside the carrier but one lap down, the ticker said "1 m AHEAD", with no bump and no steal. In Race the karts also pass through each other.
- **When it happens:** not to anyone who keeps driving. With gas held 65% of the time and no steering, the kart was never more than 90 m behind. A player who stood still for the first 10 s was lapped after 37 s on Twist-Off, because the catch-up speed also stops beyond half a lap.
- **Suggest:** use the wrapped distance for contact and wakes, and the unwrapped distance for catch-up.

### G5. A lost graphics context leaves the race running behind a white screen
`engine.js` (no handler)

- **Reproduced** with `WEBGL_lose_context`: the clock and karts ran on, with no message. After recovery the picture returned, but the reflections stayed dark because the two captured cube maps are not redrawn.
- **Suggest:** pause on `webglcontextlost`, and call `captureBay()` on `webglcontextrestored`.

### G6. Ctrl+R restarts the race instead of reloading
`engine.js:81`

- Game keys are taken even with Ctrl, Alt or Cmd held. Reproduced. The same applies to Ctrl+P and others.
- **Suggest:** ignore key presses with a modifier other than Shift.

### G7. The ghost's shaders compile during the run
`trial.js:27-43`

- Three shader programs are built when the ghost first appears, about 0.5 s into the run. That frame took 14.5 ms of script against a median of 4.2 ms. No frame was lost on this fast GPU; a TV box may stutter.
- **Suggest:** include the ghost in `warmGarage()`, or draw it once before the countdown.

### G8. Two small mismatches
- **README, Cap Chase:** "Each grab is safe for 0.85 s" holds for Quake only. Bumps and foam wait 1.95 s (`chase.js`, `capGrace`).
- **Exact tie in Cap Chase:** `chase.js:63` moves the winner to 0 m before the podium is sorted. With equal time and equal grabs, the table and title named Bram but the podium order put Pip first. Very rare. Sort once and pass the order on.

## What holds

**Rules**
- Two karts crossing in the same tick get the right order and gap, in both directions.
- Cup points matched my own count over four heats and into a new cup. The tie rule matches its comment in the code (read).
- Assisted runs save nothing. A slower run does not replace a ghost. A restarted run counts as a normal run.
- Records are separate per course and class. They are not separate per kart, which matches the README. A faster run with another kart replaces the ghost.
- Drinks: a scripted four-seat fight gave the same 157 events at the same times, and the same end positions, at 12, 24 and 60 Hz. Every hit that ended was closed exactly once. The leader has a useful outcome for all seven drinks with nobody in range.
- If nobody drives, a race never ends by itself. I read this as intended.

**States**
- 16 runs with about 6,700 random actions found no exception, invalid number, wrong mode or course, or duplicate driver. They used keys, clicks, gamepads plugged and unplugged, focus loss, iris and title cards on, at 12 to 144 Hz.
- Storage that was blocked, full, or held junk or older records: the game started, raced and finished each time. When storage is full it still says "Ghost bottled!" although nothing is saved.
- Below 10 frames per second the race runs in slow motion instead of skipping (9.7 race seconds in 20 s at 5 fps).

**Frames**
- `profile.sh` at one and four views: no missed frame. Script time 2.8 and 5.7 ms median, 5.3 and 11.2 ms at worst.
- No shader was compiled mid-race in Race on three courses, four seats, or Cap Chase, Twist-Off included.
- 30 races on one course: memory level at 57 MB, with no growth in geometries, textures or scene objects.
- Each frame allocates about 255 KB with one view and 376 KB with four, mostly copies made in `track()`. Harmless here, but the first place to look if a TV box stutters.

**Injection:** I found no way in. Names come from the game's own lists, stored values are checked as numbers before use, and players cannot enter text on the big screen.

**Counter:** only the documented events were sent, also during random input. A counter that throws, or is not a function, did not disturb the game. The repository's browser tests block it by host name and request.

**Suites:** check, drinks, cues, visits, extensions, duel, reel, cadence and profile pass at 7c961ff. check, extensions, duel and cadence also pass at 0a3d81a.

## Not checked

- Real TVs, weak GPUs, Firefox and Safari, and real gamepads (simulated only).
- Resizing during a race, and a tab that is really hidden: both only read. The clock is capped at 0.1 s per frame.
- How the sound is heard, and whether the difficulty is fair.
- What GoatCounter's own script does on a LAN address.
- Geometry details in `toon.js`, `bay.js` and `landmarks.js`: skimmed for per-frame work, not reviewed line by line.
