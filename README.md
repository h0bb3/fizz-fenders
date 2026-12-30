# Fizz Fenders

[Play Fizz Fenders](https://h0bb3.github.io/fizz-fenders/)

Six soda mascots, a soda fountain running at full pressure and one big screen. Drift to shake up a boost. The rival who slips past you leaves a trail of fizz you can surf straight back into the lead.

Race Pip, Bram, Zing, Lulu, Nubbs or the cherry twins Mo & Jo. The Pop Rocket balances cornering and speed. The heavier Chunk GT shrugs off bumps and reaches the highest top speed. The light Seltzer Dart launches fastest and turns on a dime.

Splashcap Bay, Boilworks and Moonjuice Marina take you from high banks to the seabed and back into the air. Highpour Falls is the fourth, where the road climbs beside two syrup lines, leaves through a spout and flies a long glide over a stream of cherry soda, circles a giant glass on a banked ring and dives through the falls. The cup ends at Midnight Pop, the last lap of the year: ten gates count the road down to the line, it runs through the zero of a lit 2027 and leaps the face of a clock that is about to strike twelve, with fireworks over the bay. Cap Chase has a ring of its own, Twist-Off: a figure of eight at night where the upper road leaps the lower one over a span of glass, so you always see who has the cap.

## First race

The drink seal above a kart marks the automatic target. Match it to the portrait and action under your pocket. Move closer to switch targets. In Cap Chase the carrier has priority within reach. Still Soda marks the whole eligible pack and counts actual freezes.

Press **Enter**, hold **↑** and steer right into the first bend. Hold **Space** and tap the steering key. Let the kart drift between taps. Release Space when the soda reaches the pink stage, or build pressure until the can swells and the gauge turns gold for a bigger pop. In an S-bend, keep holding drift and reverse your steering at the link prompt. Aim for the gold pull tab in the air.

Watch for the sparkling trail behind a boosting kart and line up your wheels with it. Brush the rail and you can recover quickly. Lean on it and the friction builds.

## Drinks

Pick up a can and press **X** to use it. Your pocket shows the target. Each view shows the cans that driver can collect. The second lap changes the flavours. The back of the pack gets stronger attacks and the leader gets more defence.

| Drink | What to do |
| --- | --- |
| Cap Quake | Spin one rival or save it to cancel a warning. A hit can steal the gold cap. |
| Straw Jets | Boost and line up with your target for a second burst. If the road is clear, aim for the blue ring. |
| Hic-Hop | Give another driver the hiccups. If you catch them, bump a rival to pass them on. |
| Rewind Root | Wind the next kart backwards through the lane it just took. |
| Bendy Straw | Hook the kart ahead for a tow. In front, swing off the rail. |
| Still Soda | Freeze the pack in sepia. Tap Drink to escape early without using your can. |
| Flip Top | Turn an incoming hit into a puff of foam that slows the attacker. |

When the red warning sounds, charge a drift and release just before the bar runs out. A gold pop protects you longer. You can also dodge jets by changing lanes. Attacks with no valid target give a short shield and boost, so your pocket always clears.

## Garage

A title card introduces the course before a race. Press any key to skip it.

Use **Tab** to change course. **Z** cycles through Easy Pop, Full Fizz and Geyser. Each step raises top speed and rival skill. Winning times and ghosts are separate for each class. Pick **1–4** players before starting. The computer fills the remaining positions on the six-kart grid. Each player can use their steering keys to choose a driver and their kart key to change vehicles.

| Mode | Key | Goal |
| --- | --- | --- |
| Race | Default | Cross the line first after two laps. |
| Grand Prix | P | Win the Fizz Cup on points over one sprint per course. |
| Cap Chase | G | Keep the cap longest in 45 seconds. Bump the carrier, surf their gold trail or land a Quake to steal it. After a grab, Cap Quake can steal again after 0.85 s. Bumps, gold foam and a 50 m lead unlock after 1.95 s. Stay on gold foam for 0.21 s to steal. Frozen or rewinding karts cannot grab or score. |
| Time Trial | T | Beat your ghost on a solo lap without drinks. Earlier times with drinks stay stored separately. |

Press a mode key again to return to Race. Press **Enter** to start, advance or race again. **Esc** pauses and resumes. **Q** returns to the garage from pause or results. **R** restarts the current race, **M** toggles sound, **−** and **+** change the volume and **/** opens tips in the garage or while paused. The shared finish shot shows each player’s result. Hold the rear-view key after a race or cup heat to see the finish in slow motion.

| Seat | Gas | Brake | Steer | Drift | Drink | Rear | Kart |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | ↑ | ↓ | ← → | Space | X | C | V |
| P2 | W | S | A D | Left Shift | E | F | B |
| P3 | I | K | J L | U | O | Y | N |
| P4 | Num 8 | Num 5 | Num 4 6 | Num 0 | Num Enter | Num 1 | H |

## Four phones, one screen

On the website, the garage shows a QR code as soon as the room opens. If the service is unavailable, you can still play on the keyboard, with gamepads or on a LAN. An unused invitation closes after one minute. Select **Join with phones** to reopen it. For sound, select **Enable sound** on the big screen. Scan the QR code or open the displayed address on a phone and enter the six-character room code. Each player needs a separate phone. Keep the code in the room and the game and phone pages in the foreground.

- Tap **Driver** and **Kart** to cycle through choices. P1 chooses the track and mode. In mixed groups the first phone handles the menus. The cup runs every course in order.
- Tap **Ready** on each phone. P1 taps **Race!**, then **Gas** or **Auto gas**. Slide to steer or select **Tilt** on a compatible HTTPS device. Slide from Gas onto Drift or your drink to keep accelerating. Release Drift at cyan or gold for a pop.
- P1 can pause, resume, start another race or return to the garage. Hold **Finish cam** after a race to watch the finish. If a phone drops out its controls release, then the computer drives after two seconds. Reopen the same page in the same browser to reclaim the seat.
- To mix controls, reserve keyboard positions first with **1–4**. Press **A** on a standard gamepad to join. Pick a driver with left or right and a kart with **X**. Drive with **A** or the right trigger, brake with the left trigger, steer with the stick or D-pad, drift with **X**, drink with **B** and look back with **Y**. P1 can start or pause with **Start**. Computers fill the remaining positions.

The website pairs through Cloudflare and the game's own [Kart Link server](link/README.md). Input travels directly between browsers when possible. A WebSocket relay carries it if the network blocks direct play. Keyboard and gamepad play work independently of the phone service.

### Offline LAN

Download and extract the [game files](https://github.com/h0bb3/fizz-fenders/archive/refs/heads/main.zip). With Node 20 or later, install the server dependency once while online, in the folder containing the game.

```sh
npm ci --prefix link --omit=dev
```

Start the local game and controller server.

```sh
node link/server/server.js
```

A static server alone supports keyboard and gamepad play. The included LAN server also accepts phones. If you already proxy the same-origin `/ws` endpoint yourself, append `#lan=1` to the game URL.

Open the printed Wi-Fi address on the big screen and select **Join with phones**. Use a trusted network where devices can reach one another. Keep the server off the public internet. Plain HTTP supports touch controls. Stop the server with Ctrl+C.

## Run locally

For keyboard play, serve this directory with any static web server. For example, run `python3 -m http.server 8640 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8640/). Use a browser with WebGL 2. There is no build or dependency installation.

The browser stores your sound setting and volume, winning times and time trial ghosts locally. The game page uses GoatCounter for visits, first and second starts, mode choices and the number of phones connected at each start. The phone page has no counter. Blocking the counter leaves gameplay intact.

## Credits and licences

Fizz Fenders © 2026 Tobias Olsson. Original game code and artwork are released under the [MIT licence](LICENSE). The scenery, vehicles and drivers are built from geometry in the browser. The two tunes the band plays in the races are original. The rest of the sound comes from recordings in the public domain or under CC0 1.0, listed file by file in [sound credits](sound/CREDITS.md). See [third-party notices](THIRD_PARTY.md) for bundled libraries, fonts and template credits.

- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, [MIT](pad/vendor/LICENSE.txt).
- [three.js](https://threejs.org/) by the three.js authors, [MIT](three-LICENSE.txt).
- "The Oriole" by James Scott, played by Fred Van Eps in 1923, and "12th Street Rag" by Euday L. Bowman, played by the All Star Trio in 1920. Both are in the public domain.
- Instrument samples from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) and the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, CC0 1.0.
- Cans and fizz by [muted.io](https://muted.io/soda), impacts by [Kenney](https://kenney.nl/), a few sounds shipped with [Sonic Pi](https://github.com/sonic-pi-net/sonic-pi), all CC0 1.0, and field recordings from [Wikimedia Commons](https://commons.wikimedia.org/), CC0 1.0 or public domain.
- Barlow by the Barlow Project Authors, [SIL Open Font License 1.1](Barlow-OFL.txt).
- Lilita by Juan Montoreano, [SIL Open Font License 1.1](Lilita-OFL.txt).
- Game loop, input, storage and audio adapted from the Omarchy game template by David Heinemeier Hansson, [MIT](LICENSE).
