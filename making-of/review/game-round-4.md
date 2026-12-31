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
