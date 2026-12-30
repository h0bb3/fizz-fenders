# Fizz Fenders

## Hard rule

Make a game of its own. Only genre mechanics may carry over from Mario Kart or any other game. Every character, silhouette, vehicle, track, drink, name, sound and visual identity must be original. No look-alikes, copied scenes, borrowed items, music, brand references or reskins. Build ideas out of the soda fountain. The driver art direction is original 1930s rubber-hose cartoon mascots with ink lines, pie-cut eyes, gloves and expressive squash and stretch. Tobias approved the ink and paint drivers on 30 December 2026. Later changes of their look go to him first.

## Working here

- Serve this directory directly. The root and any subdirectory must work without a build, CDN or package installation. Use relative URLs. Keep the canonical link and the single optional GoatCounter tag in the host page. Block the counter in **every** test, including live verification. Add no other external fetches.
- Use English. Keep model identities, internal assignments, machine paths and private material out of game files and README. Keep licences with distributed dependencies. The producer owns `making-of/` and adds it separately. Leave it untouched. The controller maintainer owns `pad/`, `link/`, `phones.js` and the transition from `tools/relay.py`.
- On the shared laptop run heavy commands under `nice -n 19`. Use ports 8640–8649. Run the suites sequentially. Limit browsers to two, close what you start and keep temporary work under ignored `.work/`.
- Files are ordered classic scripts in `index.html`. Export a top-level function or const in this shared lexical scope. Load new code before its first use. The host sends catalog labels to phones. Keep catalog initialization free of rendering, DOM access and game state. Track, roster, vehicle, mode and item IDs are zero-based array indices. Append entries to preserve saved and transmitted IDs.
- `engine.js` creates the renderer, shared keyboard state, seeded RNG, storage and Web Audio. `main.js` owns screens, `startRound()`, `endRound()` and `frame(timestamp)`. The frame delta is clamped to 100 ms. Physics runs in 1/120 s steps. Never time a rule by rendered frames. `#seed=5` repeats the field and isolates race records. Use `raceRandom()` for race decisions and `random()` for scenery and particles.
- `race.js` owns six car states. `fieldSize` in `classes.js` is independent of the four seats, cameras and controller slots. Use `controlled(p)` for a human currently at the wheel, `p.human` to retain their seat even during CPU takeover. `raceClass()` supplies pace, skill and attack windup. Class 1 keeps the original records. `p.i` is the seat, `p.id` the driver and `p.model` the kart. Distance `p.s` accumulates in metres across laps, `p.x` is signed lateral offset and `p.v` is m/s. Keep gameplay in the fixed step. `view.js` draws a shared scene with one to four cameras, cached portraits and a HUD per seat. `spray.js` handles surface effects. `finish.js` replays the last crossing using the pose ring buffer. Add replay-visible fields to `poseKeys` in `race.js`.
- Target 60 fps at 1440×900, including four views. Bake stationary meshes, reuse buffers and update scenery once per frame. Keep the dry and wet cube captures and moving clear-coat highlights in `garage.js`. Profile before and after touching hot paths.

## Seams

### Track

Append a plain entry to `circuits` in `tracks.js`.

```js
// points is a list of [x,y,z] triples. Supply an original complete loop.
{name, theme, scenery, firstTurn, tabSide, jump, drinks, points, bank, gap, clear, arena, glide, tab, boost, quiet, midnight}
```

- `name` is a short display string. `theme` is 0 for day, 1 for hot or 2 for night. Use an empty string for `scenery` or register a key in `sceneryBuilders` in `landmarks.js`. Its function receives `frame` and adds static geometry there. Add moving groups to `world` and push `seconds => ...` into `landmarks`. The current world and callbacks are cached by `switchCircuit(i)` in `cup.js`.
- `firstTurn` and `tabSide` are +1 for right or −1 for left. Set `jump` to a fraction of a lap with room for the tab and the landing. `drinks` contains one increasing metre position per rack in `items.js`, currently six. The first is normally 37 m.
- `plotCircuit(spec)` in `bay.js` closes the Catmull–Rom spline automatically. Use Y up, face roughly −Z at the start and avoid repeating the first point. Y below −4 defines a single dive interval from first to last wet sample. `track(s,x=0,y=0)` returns `{p,r,u,f,q,k,angle}` for position, right, up, forward, orientation, signed curvature and bank. `post(parent,s,x,y)` places an aligned group. The road half-width is 9.6 m.
- Set `arena:true` for a Cap Chase-only course. Entering Chase selects the first arena and Tab cycles every course. Keep at least one regular race course first. Do not reorder IDs. `zone` and `selected` index `circuits`. `heat` indexes `cupIds`, a list of regular course IDs built in `cup.js`. Use `cupIds.length` for race and phone cup counts and `circuits[cupIds[heat]]` for the course. Race and Time Trial skip arenas.
- Optional `glide` is airtime in seconds (default 1.12). `tab` is distance from the takeoff lip in metres (default 35). Set both for a long leap, e.g. `glide:2.6,tab:76`. Place the tab near the apex and before the lap ends. A long glide needs a straight to come down on, because a kart in the air cannot be steered off the rail: with `glide:2.1` Highpour Falls flies 117 to 138 m from the lip, against 72 m at the default, and its ring begins 145 m after the lip. Use `glideSeconds()`, `tabOffset()` and `glideLift(p.air)` everywhere, including camera, crown, ghost and replay. A gap keeps a braking kart airborne until it clears the far edge.
- Optional `boost:[[55,75],[238,251]]` uses non-overlapping half-open intervals in metres from the start. Draw the strips in the course scenery. Each grounded kart gets one 0.4 s pop per strip per lap. Rewind cannot collect the same strip twice. Test the fields with `bash tools/extensions.sh`, including a temporary arena between two race IDs.
- `bank`, `gap` and `clear` are optional. `bank` multiplies the roll of the road, default 1. Handling reads the curvature `k` only, so a steeper bank changes the look and leaves the driving alone. `gap:[from,to]` leaves the road, rails, posts and supports out between those metres after the jump lip. `roadGap()` returns the two stations. The scenery builder draws a stream under the wings with `strip(x,y,x2,y2,material,repeat,s0,s1,steps,true)`. `clear:[[x,z,radius],...]` keeps the bay's islands off a course's own set pieces. An island stands 19 m or more from every stretch of road, yet a leaning bottle or a palm reaches further. `islands()` in `bay.js` therefore moves such a prop back on its island, or leaves it out, when it would stand in a road or hang less than 8 m over it. The random sequence is unchanged, so every other island stays as it was.
- A course may pass over itself. Keep 21 m between centre lines in plan or 14 m in height. A support never stands in a road that passes below it. Beyond 175 m along the track, a rival still renders within a straight-line distance of 200 m. Run `ZONE=3 ONLY=coast,flow,novice nice -n 19 node tools/pace.mjs` and compare rail hits with the first three courses. Alternate left and right bends. A driver who steers in bursts is carried to the outside of every bend and nothing brings them back on a straight, so bends that all turn the same way add up. The first Highpour Falls had only right-handers and a bowl of 450°, and cost the `novice` strategy seven rail hits a lap. With left-handers before its ring of 270° the same strategy touches the rail 0 times.
- `buildBay()` furnishes every road alike. Boards stand on legs with their lower edge above the posts, since a post in front of a letter or an arrow was a complaint, and have a back, since they are seen from behind across a bend. Arrow boards start 30 m before a bend sharper than |k| .013. Pennant lines on drinking straws hang over stretches calmer than |k| .0125, outside the glide and the dive and never under an overpass. Their lowest point is 7 m up, clear of a gliding kart and of the chase camera. Fish schools swim 23 m beside the road. At 15 m they crossed the view of the bend at a water exit.
- Optional `midnight:true` marks the New Year course for the drivers' act at its line and on its podium. The course scenery does not read it.
- Optional `quiet:[[from,to],...]` in metres from the start keeps the pennants off a stretch where the course hangs its own things over the road. Midnight Pop uses it for its countdown gates and its sign. A numeral behind a pennant line could not be read. A set piece over a banked road stands upright on `track(s).p` with the yaw of `f` alone, since `post()` leans with the bank, and what a driver should read faces local +Z of a `post()`.
- Fog hides scenery beyond about 250 m. `thinFog(root)` in `landmarks.js` gives a baked far landmark a light haze instead. `fixtures()` bakes `frame` after the builder returns. A group that is already baked loses its colours there, so add it to `world`.
- Tab selection, cup heats, controller names and per-course saves use the array. Test `ZONE=3 ONLY=coast,flow nice -n 19 node tools/pace.mjs` for the fourth course. Drive both approaches to the rails, inspect the jump and dive, complete the cup, switch away and back and verify the ghost on a reload. Run the extension and race suites.

### Mode

Append to `modes` in `modes.js`. Export named logic from a dedicated script loaded before `race.js`. Wrap calls in arrows so phone catalog loading works without that script.

```js
{name:'Display name',slug:'lower-case',key:'Digit5',solo:false,
 reset:()=>newModeReset(),step:dt=>newModeStep(dt),
 compare:(a,b)=>b.points-a.points,hud:(p,field)=>newModeHUD(p,field)}
```

`name`, a unique slug, an unused physical key and `step(dt)` are required for an addition. The rest are optional. `selectMode(id)` and `cycleMode()` handle keyboard toggles, phone cycling and solo seats. Add a visible garage button in `index.html` and `style.css` wired to `screenInput(key)`. Update the help. IDs 0–3 select Race, Grand Prix, Cap Chase and Time Trial.

`reset()` runs after shared car setup, including garage previews. Initialize all mode state on each reset. Only `startRound()` records a start. `step(dt)` owns the simulation after countdown, clock, drink and wake timers. Delegate to `raceStep(dt)` for normal pack and finish rules or call `tickCar(p,dt)` yourself and end once via `endRound(won,{title,detail})`. Set `hero` to the winning seat. `compare(a,b)` sorts best first. `hud(p,field)` runs after the standard HUD and uses `field('score')` etc. Avoid global element IDs for a seat. See `cup.js`, `chase.js` and `trial.js` for scoring and replay examples. Add held-key checks for selection, scoring, pause, win, restart, return to Race and mode events. Check split views and phone cycling.

### Drink

Append a record to `items` in `items.js`. Keep zero empty. For example, a single-target drink can use this shape.

```js
{name:'Drink name',short:'Name',color:0x32b4ff,use:useDrink,range:55,
 call:'WARNING',tone:510,tip:'Short instruction for the garage.'}
```

Export `function useDrink(p)` there. `fire(p)` calls it once and clears the slot. Add its ID to `drinkRacks`, where each row holds equal length arrays `[lateralOffsets,firstLapIDs,secondLapIDs]`. Tracks set longitudinal distances. `flavor(p,d)` is shared between the visible can and actual pickup. It handles position and lap. Time Trial has no pickups. Its ghost record uses the `clean-lap` prefix so earlier boosted laps cannot set the new target. Add the printed symbol to `seal(id)` in `fountain.js`. The pocket and help use the same art. Add a matching `.drinkN` background in `style.css`.

Set up timers in `resetDrinks(p)` and decay them in `drinkStep(p,dt)`. Use `drinkTarget(p,id)`, `warn(p,o,id)` and `strike(o)` for telegraphed hits. Include a counter and a fallback with no target. Respect immunity, the shortened effect near the finish and `p.highest` during rewind. `collectDrink` handles pickup and `rivalDrink` handles CPU timing. In `fountain.js`, build props in `buildFountain()`, pose them in `drawDrink()`, select visible props per camera in `showDrinks()` and expose instructions in `drinkHUD()`. Check controller labels and cues in `padGauges()` and `pad/pad.js`. Extend `tools/drinks.sh` and `tools/duel.sh` for pickup, one-shot use, miss, hit, block, CPU warning and reset. Verify results at different frame rates.

Cap Chase has six starters. `chase.js` protects a grab from all steals for .85 s. A Quake can then steal before contact and gold wake claims unlock at 1.95 s. Frozen and rewinding karts cannot grab or bank time. Test `bash tools/cues.sh` and compare cap turnover with `CHASE=1 ONLY=coast,hold,judge,novice,tour RUNS=5 nice -n 19 node tools/pace.mjs`.

### Finish film

Call `collectLine()` once per live tick after moving and scoring, before parking the field. The short `lineFilm` follows the first local crossing, the solo time-trial kart or the cap winner. `endRound()` calls `announceLine()` while the actual result becomes available. The shared shot plays for 1.42 s or 1.95 s for a close finish. Manual review still uses the separate winner's `tape`. The drivers act on the shot's own clock, so they go on when the picture stops on the line. `lineCue()` in `drivers.js` has everyone crane for it, the winner of the race or of the duel in the picture cheer, and the one who lost out gape and melt. With more seats the other players' drivers follow in finishing order. The lens stays below 6.2 m, under the pennants. Run `bash tools/line.sh` for the four modes, including a close loss and rematch.

### Sound provider

- In a classic script after `engine.js` and before `main.js`, assign `onCue=(name,p,x)=>{...}` and define `soundFrame(dt,mix)`. Set `synth=false` to silence the current oscillators, noise and motor together. `sound.js` is the provider the game ships with. `#sound=synth` leaves it out and brings the oscillators back. See Sound below.
- `cue(name,p=null,x=0)` reports simulation events once for every human and CPU. Filter by `p.i` (zero-based seat), `p.human` and `p.autopilot`. Read the car synchronously. A frame may contain several ticks. The finish camera never sends a second set of cues.
- Global events are `start`, `select` (sometimes a car), `tick` (number remaining) and `go`. Driving events are `drift`, `swing`, `link` (chain), `tell` and `pop` (1 ready, 2 full), `wall` (severity 0–1), `bump` (each car), `surf`, `jump` (glide seconds), `tab`, `land`, `strip` (index), `splash` and `surface`. Scoring emits `lap` and `lastLap` (new lap), `cap`, `caplost`, `place` (changed rank) and `finish` (rank after same-tick crossings resolve).
- Drink events carry the item ID in `x`. Collector gets `pickup`, user gets `use`, target gets `warn` then `hit` on strike, `block` or `miss`. Reflected foam hits the attacker as ID 7. A Hic-Hop handover sends `pass` and `off` to the old holder and `hit` to the new one. Each victim gets `off` when their effect ends, including early escapes. Stop remaining sounds on restart or leaving play.
- Once after drawing, `soundFrame(dt,mix)` gets elapsed seconds and `musicState(player)`. Call `musicState(cars[i])` for another seat. `scene` is one of `menu`, `countdown`, `race`, `last-lap`, `underwater`, `results`. Flags `lastLap` and `underwater` can both be true. Respect `paused`, `muted` and `hush` (Still Soda). Run `bash tools/cues.sh` with its silent listener and `bash tools/cadence.sh` for tick stability.

### Driver

Append `{name,number,skin,shade,paint,trim,leaf}` to `roster` in `roster.js`. Use strings for the name and two-digit race number, numeric RGB colours for the rest. The kart uses paint, trim and number. Use textContent or escapeHTML for names. `driverLook` at the top of `drivers.js` is the one switch for the whole cast: `ink` is the rubber-hose cartoons in `toon.js`, `classic` the first cast. `#look=classic` shows it without an edit and `#kartline=0` takes the pen line off the karts. The cartoons add their own body colours, shape and mouths under the same index in `CAST` in `toon.js`. A roster entry without art there gets a plain round head in its roster colours. `drivers.js` is the seam.

- `buildDriver(parent,id,vehicle)` attaches a fresh driver to the suspended body, in metres with +Y up and −Z forward. Return `{head,grip,wave,...}`. All three are descendants of the rig. `head.clone()` must return a portrait around its own origin for `teamPhoto()`. The cartoons answer with a bust of their own that fits itself to the frame. Other returned parts are private to the artist. Current body anchor is (0, 0.96, 0.08) and head centre is 1.34 above it. Use the primitives in `art.js`. Call `finish(group)` separately for rigid parts because it merges child geometry.
- `poseDriver(pilot,p,dt,title,waving,poseTime,kick)` animates those handles in place. `p` includes turn, slide, air, land, spin and bump. `poseTime` is in seconds and follows the finish replay, where dt can be zero. Keep simulation values intact. Scope the artist's edits to the driver and roster.
- Drink poses belong to each car. Timers are seconds remaining unless specified. `sip` (.36) with `usedDrink` identifies the user, `flinch` (.4) with `hitDrink` the victim and `laugh` (1.15) with `laughDrink` the successful thrower, passer or reflector. IDs persist until replaced or reset. Read them only while the matching timer is positive.
- `hic` and `hicJolt` (.22) distinguish Hic-Hop from ordinary hops. `rewind` counts history samples remaining, `yanked` holds the pose .52 s past rewind, `tethered` is the .88 s pull, `drag` includes spray and foam, `stuck` is Still Soda. `strawSide` (−1 left, 0 none, 1 right) keeps the original hand even in the finish film. Add numeric state to `poseKeys` in `race.js`, using `poseSteps` for IDs and signs which must change discretely. Keep references and render-time counters out of `acting()`. Test both the live cast and tape with `bash tools/reel.sh`.
- `hauntDriver(pilot)` prepares a driver for the ghost and returns the meshes that keep their own material. `poseGhost(pilot,dt,row)` acts out a row of the recording. `trial.js` builds each ghost kart fresh with `buildKart`, once per driver and kart.

The live group stays separate from the compact rival chassis in `distance.js`. A cartoon is one draw call, plus one for its ink line. Its limbs and joints are bent in the vertex shader from that driver's own uniforms. Hence never swap the material or clone a driver to pose it apart, and make another one with `toon.make(id)` instead. The geometry is shared, and `distanceMesh` holds its coarser cut for `detail(far)`. The acting runs on springs, so it needs elapsed time. In the finish film `p` is a copy of the car, `dt` is zero and `poseTime` is the film's clock. `poseToon` steps by the change in that clock and settles afresh when it jumps. The states a drawing can act are listed at the top of `toon.js`, the drinks among them: `hiccups` and `hic`, `yank`, `rope`, `still` and `gloat`, `alarm` for somebody who is aimed at, and `greet` for the hello of a driver who was just picked. `acting()` in `drivers.js` translates a car into them. A rewind lasts .3 s, so its act runs on to .5, and a landed hit gives its owner a laugh. `still` stops the drawing after a start of fright and turns it sepia. Judge changes small and from behind first, since that is how drivers are mostly seen. Keep Lulu's 99 on its square paper bib: a round patch reads as somebody else's character.

Run `tools/extensions.sh`. Cycle every face and kart, check the rear silhouette and front portrait, drive a jump, inspect a victory wave and hold C over a close finish. Check a ghost and all four cameras. Compare the four-view profile.

### Reel

`reel.js` holds the trimmings between races: the iris that shuts on the driver, the title card and the film weave on the menus. `reelOn` switches each one, as do `#iris=0`, `#cards=0` and `#weave=0`. None of them runs during a race. `startRound()` asks `shutIris()` first and is called again once the iris has shut. The round is then reset, so the card can read `zone`, `seats` and `laps`, and the race stands still while `runReel(dt)` returns true. A press skips all of it, a pause also pauses, and a restart in the middle of a race never waits. A new course gets a card, a rematch only the iris. `billing` holds each driver's line by roster index. `cardLine()` describes the round, so give a new mode its line there.

`podium.js` draws the results: a podium of crown caps with a lens of its own, in place of the race view, as the finish film does. `castPodium()` gives each place an act from the end of `pose()` in `toon.js` (`bow`, `lift` for the cup champion, `clap`, `wave`, `wait`, `sulk`). It takes any number of karts up to six and one for a time trial. The podium drivers are drawings of their own, kept per roster index in `actors`, and `playing` lists the ones on stage. `#podium=0` shows the winner's kart instead. A course with `midnight:true` in `circuits` is the turn of the year, and nobody loses there: everybody cheers at the line after a moment of dismay, and on the podium they all raise their cans (`toast`) and sway to one clock, `sung`. The last one joins in after 1.9 s, from the ground.

`lineup.js` draws the garage for two to four seats: each seat's own kart and driver, with the seat's line from `partyMenu()` as a tag. It borrows `cars[i].obj` for the picture after `drawCar` has placed it and never touches `p.s` or `p.x`. `lineupGrid` is the usual formation. When the code for the phones shows, `lineupRow` puts everybody above it. `greeting()` in `drivers.js` starts the hello when a seat gets another driver and lets a driver dance while its phone is ready. `#lineup=0` shows P1 alone.

`snap.js` shows the thrower of a Still Soda whom it caught: corners round each rival it is aimed at, then a snapshot with the name for 1.7 s. It is called once per view and writes only in that player's own HUD. A driver with any drink on the way acts `alarm`: a jump, a look over the shoulder on the thrower's side, then the nerves. It stops at a shield that will hold.

`clearSight()` in `drivers.js` measures what a player's own driver hides: a can, a rival or the inside of a bend. Only the bend is considered in Time Trial. `seeThrough()` then turns that head to glass for that camera only, with its ink line kept. Tobias approved the glass heads on 30 December 2026, from a before-and-after picture and the live game. Tinted glass with the ink line is the approved look, so changes to it go to him first. `#veil=0` keeps every head solid.

### Vehicle

Append `{name,tag,heavy,speed,accel,response,grip,turnRate,scrub,bump}` to `vehicles` in `vehicles.js`. The two strings label the menu. `heavy` selects the wide body and tyre tracks. Optional `dart:true` selects the tapered chassis. Speed is m/s, acceleration m/s², response and grip are steering and lateral easing rates, turnRate is lateral speed, scrub multiplies wall loss, and bump is lateral collision speed. Each seat's `carChoice` indexes this array. Tune those numbers before changing shared physics.

For different geometry extend `buildKart(id,vehicle)` in `garage.js`. Return `{rig,body,live,still,pilot,wheels,jets,wings,dial,tab,lamps,detail}`. The per-kart `still` uniform tints the metal at both detail levels. Wheels contain `{wheel,fork,d,q}` for side and axle signs. Wings contain `{wing,d}`. Jets are groups. Keep the pressure dial, brake lights, driver attachment and `detail(far,compact=false)` mesh switch usable by `view.js`, `trial.js` and `finish.js`. Run the extension suite, compare `ONLY=flow,coast,judge MARGIN=1 nice -n 19 node tools/pace.mjs`, and test keyboard and phone selection, drift, impact recovery and ghost playback.

### Phones

On Pages, `phones.js` checks /health in the visible garage and opens a room automatically. The response is opaque across origins, so only a confirmed room displays a QR. Hide it while signalling is down. Automatic invitations are one-shot previews. An empty preview expires after one minute, at most one per source and at most half the room capacity. Manual close suppresses retries. LAN stays opt-in. Test with `node link/test/availability.js` using local fixtures. The live client test uses `LIVE=1 bash tools/sofa.sh` with analytics blocked.

Use party rooms for the game. Keep a working direct phone link in the garage if signalling drops. Once direct input and signalling are both lost, reserve the seat for eight seconds, then free it and compact the other seats. Protect the shared Skip and Pause button from stray taps for 550 ms after each change. Lock in play, keep existing tokens until unlock and allow direct controls to outlive a signalling restart. During a locked race a missing signalling socket alone must never detach a direct phone. Let the host request fallback when input or heartbeats stop. Use `node link/test/recovery.js` to check this locally. Budget game events separately from steering. During a card the leading phone shows Skip instead of Pause. A short gap up to two seconds preserves lobby leadership and Ready while driving still cuts out at 350 ms. Explicitly enable audio on the host through a local gesture. Guard results actions against stray pedal taps for 1.5 seconds.

Always display the seat assigned by the game. A transport slot can have a different number. Heartbeats must never overwrite that seat or its colour. Maintain a minimum 44 CSS pixel target even while pressed. Use brightness and inset highlights for touch feedback. Send names and drink colours from the game catalogs as data and render labels with textContent.

The phone stack is based on Kart Link 5b183ee. The transport is in `pad/` and the Node server, documentation and tests in `link/`. On Pages use `wss://kart.vibedit.app:8443/ws` through Cloudflare with only `https://h0bb3.github.io` as the additional Origin. LAN uses the game origin. The LAN server inserts the `fizz-link` meta tag on its game page. A static host skips the WebSocket request unless explicitly configured via `#lan=1`. Never read a signalling address from a QR code. Keep the public listener separate from the website with STATIC=0 and LAN=0.

A transport slot is distinct from a seat. In the garage, reserve keyboard positions by number and gamepads with A. Phones take remaining positions in order. `garageOpenForPads()` includes the tips opened from the garage. Honour joins and vacancies there, but keep the race locked during tips opened from Pause. The first active phone manages the race. On loss, release all drive latches including queued fire and drift pressure. Check input age independently of RTT every physics step (350 ms cutoff). Use `p.autopilot` after two seconds, leaving `p.human` intact for cameras, finish logic and resumption. Never set the CPU cruise speed for P1 back to zero. A gamepad disconnect switches to CPU immediately. A CPU-assisted lap still finishes but cannot replace a solo best or a saved ghost.

`setPad(seat,bits)` uses 1 gas, 2 brake, 4 left, 8 right, 16 drift, 32 drink and 256 rear. Menu actions are ordered events separate from snapshots. `padGauges()` returns [driver, model, item, chargePercent, phase, rank, inRange, zone, modeId, heat, seats, cue]. Phase 0–4 means garage, racing, paused, results or inactive. Cue 0–5 means none, hold, release, guarded, link left or link right. The host translates to named fields before sending. Count only live phones at race start. The phone has no counter. The live harness permits the exact HTTPS health URL alongside the Pages host. The pinned local HTTP health probe must work on loopback without Cloudflare headers. Keep explicit fragment and buffer limits on the WebSocket server in addition to the message size cap.

## Sound

- Tobias chose the sound on 30 December 2026, from the listening page: a mix of A, the old records, and B, the pit band, with the music 4 dB louder against the effects than that page had it. The records play in the garage, on the title card, on the podium and in the time trial. The band plays the races, because its tunes can follow them. Effects are recorded objects and the band's own instruments. Go easy on brass and slide whistle.
- `sound.js` holds the levels in dB, one table for tunes and one for shots. Each of the 64 sounds is one name in `sound/`, as `.ogg` and `.mp3`. Nothing is fetched before the first press. A missing file is silent. The old synth stays in `engine.js` behind `#sound=synth`, which `tools/cues.sh` uses.
- The last lap starts on a bar line of the race tune, so the exact loop lengths and bar counts in `loops` belong to the files. Change both together. A `warn` sound is 2.1 s long and ends on the strike with a last call .4 s before it. The player starts it later when `threat.left` is shorter.
- The shutter click (`shutter`) is for whoever throws a Still Soda and catches somebody, once a throw. Tobias heard it on the listening page and said yes on 30 December 2026. It has its own way to the speakers, past the effects bus, because that bus shuts on the same frame when somebody at the screen is caught. A player caught by the computer hears only the silence.
- While the shot of the line runs (`lineFilm.duration`), only the bell and the crowd play. The music of the results starts on the frame the podium comes up.
- Seats differ by place between the speakers, by motor pitch and by the instrument of the drift tells (xylophone, banjo, clarinet, bell). Keep new per-kart sounds mono and send them to the seat's own bus.
- `bash tools/sound.sh` runs the player at real speed and reads a meter on its output. Parts: `race`, `drinks`, `shutter`, `four`, `modes`, `fallback`.
- Tobias judges sound himself. He hears a new sound before it replaces anything in the game. `making-of/listen/` is the page he listens on. Its clips are previews and the game does not load them.
- Use only recordings that are CC0 or in the public domain in both the USA and the EU, the tune and the recording each, or make the sound here. List every file with address, author, licence and date in a credits file, as in `making-of/listen/CREDITS.md`. A CC0 label on an upload proves nothing unless the uploader made the recording or held the rights.
- Codecs pad the start and end of a file. A loop therefore carries 150 ms of its own other end on both sides, with `loopStart` at 0.15 s and `loopEnd` at 0.15 s plus the exact loop length. This also holds for MP3.
- Clips are Ogg Opus. Older Safari cannot decode that, so try Opus first and fall back to MP3 when `decodeAudioData` fails.

## Headless checks

Run from the root with Bash, Python 3, Node 22.4+ with built-in WebSocket and GPU-enabled Chromium. Set `CHROMIUM` to an executable if necessary. Only the phone suites need dependencies. Run `npm ci --prefix link` once. The harness binds loopback ports 8640 and 8641, uses one temporary profile and closes its processes. Confirm the printed `UNMASKED_RENDERER_WEBGL` names a hardware GPU. Software rendering cannot establish frame rate.

Three environment settings adapt `tools/drive.mjs`, and the keyboard suites, to the machine. `ANGLE` picks Chromium's ANGLE backend (default `gl`). If the printed renderer is SwiftShader or empty, try `ANGLE=gl-egl`. `PORT` moves the game server (default 8640) and `DEBUG_PORT` the browser's debugging port (default `PORT+1`). `SOFA_PORT` moves the separate local phone test server (default 8646). Two people testing on one machine each take their own pair, e.g. `PORT=8647`. `tools/relay.py` accepts ports 8640–8699.

```sh
for suite in fenders line review check extensions visits drinks duel cues sofa cadence reel sound; do
  nice -n 19 bash "tools/$suite.sh" || exit 1
done
nice -n 19 bash tools/profile.sh
```

For a handling comparison, `nice -n 19 env MATRIX=1 node tools/pace.mjs` prints one CSV row per sprint. It uses all non-arena courses, all classes and karts and three matching seeds. The strategies are intermittent steering and items (novice), holding drift through bends (flow), aiming for the apex and releasing a full charge (ideal), and throttle alone (gas). Compare against the same harness with `COURSE` set to a folder containing the earlier scripts. Use `RUNS` to change the number of seeds.

The suites cover nested hosting, real held keys, all modes, a temporary catalog expansion, counter failures, seven drinks, class records, unavailable WebGL, battle interactions, photo finish, four touch tabs and identical physics at 12, 24 and 60 Hz. The profile uses wall time for one and four views. `VIEWS=4` limits it to four. Read the frame interval distribution and slow frames alongside draw counts, memory and JS duration. Cube captures run when building or selecting a track. The garage warms shaders in a single-pixel draw. Keyboard timing suites disable the iris, cards and weave. `REEL=1` keeps them on as in `tools/reel.sh`. The default driver freezes time between instructions. An empty key releases all controls. A second press of the same key requires a release between presses.

```sh
nice -n 19 env HZ=12 node tools/drive.mjs .work/title Enter:.1 ArrowUp:4 \
  ArrowUp+ArrowRight+Space:1.55 'assert=player.pressure===1' \
  ArrowUp+KeyX:.25 .work/bend 'assert=player.boost>0'
```

`tools/drive.mjs` blocks `gc.zgo.at`, `goatcounter.com` and its subdomains via Chromium host rules and CDP before navigation. The phone suites apply equivalent rules to each Playwright page. Keep these blocks in every test. Use the harness for live checks too. `visits.js` emits play once, again once and mode and connected pad counts at each start. Resuming a race does not count. Use a stub for event tests. Never send test visits.

## Publishing

The person who does the work also publishes it, without asking for permission at each step. Everyone fetches and rebases their unpublished work on the latest `origin/main` before pushing. Resolve conflicts and run the checks on the rebased result. Once checks pass, push to `main`. Never force-push. If main advances, fetch, rebase and test again.

GitHub Pages deploys the root of `main`. Wait for the deployment of the pushed commit and check [the live game](https://h0bb3.github.io/fizz-fenders/) with `nice -n 19 bash tools/live.sh`. Verify that a race runs and restarts. Report the commit and the live result.

Deleting things, rewriting history or changing this Publishing section requires Tobias's explicit yes.
