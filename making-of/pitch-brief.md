# The pitch brief

**What the owner asked for (30 December 2026).** A party kart racer of his own: up to four players, each with their phone as the controller, and everybody's view on one big screen (a computer or a TV) in split screen. Power-ups. Different vehicles. Funny toon characters, a lot of metallic gleam on the vehicles, and thrilling to drive: banked curves, flying segments, under water, fire volcanoes. Every game mode the genre has (grand prix, time trial, battle). It should look really good and feel really snappy. A fun party game.

**How we get there.** Four builders, each a different AI model, each pitch a concept of their own as a rough playable prototype. A blind jury of three AI judges from three model families then plays every prototype in a real browser, without knowing who built what, and picks the one that is built out into the full game. You are one of the four builders. You do not see the others' work.

**What the jury scores, 1 to 10:** fun right now and "I want to play again" · driving feel and speed · looks (toon characters, metallic gleam) · originality · potential as a party game. The jury also fails anything that is too much like Mario Kart.

## The hard rule: an original game

It is a game of its own in the kart racer genre, not a copy of Mario Kart or of any other existing game.

- Nothing from Nintendo or anyone else: no names, characters, items, tracks, music or look. No shells of any colour, no banana peels, no mushrooms, no star, no lightning that shrinks, no "?" item boxes, no rainbow track, no cloud referee, no known characters or look-alikes.
- Mechanics that belong to the genre are free, nobody owns them: drifting that charges a boost, power-ups from pickups on the track, banked curves, gliding, driving under water, lava tracks, grand prix, time trial, battle.
- Everything else is new and yours: the name of the game, the world, the characters, the vehicles, the items (what they are, how they look, what they do), the tracks. The best items come out of your world and could not be in any other game.

## What to make, by 17:30 CET today (hard deadline)

1. **A concept.** The game's name. The world. At least three toon characters. At least two vehicles that drive differently. The items. One paragraph on how banked curves, a gliding or flying segment, an underwater segment and a volcano would look in your world, and what the game modes would be.
2. **One playable race**, rough but fun:
   - one track with really banked curves (the road tilts, and the vehicles tilt and grip with it) and some height in it;
   - drifting that charges a boost;
   - two working power-ups, picked up on the track;
   - at least three computer-driven opponents, laps, positions, a finish, and "race again" without reloading;
   - a toon driver you can see, in a vehicle with a real metallic gleam (reflections of the surroundings, clear coat, highlights that move as you turn);
   - a feeling of speed.
3. **Keyboard controls**, shown on the title screen, and the whole game usable with the keyboard alone: the judges play with a tool that presses keys. Steer, accelerate, brake, drift, use item, start and restart.
4. **Nice to have, only when the driving is already fun:** the phone as the controller (a page for the phone and a tiny relay of your own; no third-party service), or a two-player split screen.

Feel comes first. The two scores that weigh most are "fun, want to play again" and "driving feel". One corner that is a joy to drift through beats five features. Drive your own game, a lot, before you pitch it.

## Technical frame

- It runs in a browser from static files in `dist/`, from any static web server and at any path (relative URLs only). Nothing is fetched from elsewhere at run time: put libraries in `dist/`. No build step is needed to run it (if you build, the built files are in `dist/`).
- WebGL2 is recommended (three.js is fine), so that it runs in an ordinary Chrome, Firefox and Safari without flags, also on a TV box. 60 frames per second at 1440×900 on an ordinary computer.
- Take the game's clock from the animation frame's timestamp or `performance.now()`, not from a frame counter, and clamp the step. The judges' tool freezes the page's clock between their calls.
- Nothing on the page says who or what built it: no model name, no agent name, no "prototype by". The jury is blind.
- No analytics, no trackers.
- Work only in your own folder. `git init` there and commit as you go. Push and publish nothing.
- At most two browsers at a time, heavy processes with `nice -n 19`, and close the browsers and servers you start. The producer serves the jury's copy from your `dist/`.
- Keep a short `NOTES.md` with times: what you decided, what went wrong in a way worth telling. The process is logged for a film.

## Within the first 15 minutes

Send the producer two lines: the game's name, the world, the twist. It is only to catch two builders with the same idea. Do not wait for an answer; you get one only if there is a clash.

## The pitch

Send it to the producer (the circus agent «kart-party producent», with `message_agent`) as soon as the prototype can be played, and at the latest at 17:30 CET. What is in `dist/` at 17:30 is what the jury plays; you may improve it until then.

- the name and one sentence that sells it;
- the world, the characters, the vehicles, the items;
- what works in the prototype, and the keys;
- why it is fun, in your own words;
- what the full game would be: tracks, modes, what four players on a sofa would shout;
- what is broken or missing;
- the folder, and how to serve it;
- three or four pictures, JPEG, 1440×900, in `pitch/`: the title, a banked curve at speed, an item in use, the gleam up close. Say which is which.

Write the same into `PITCH.md` in your folder.
