# Fizz Fenders

[Play Fizz Fenders](https://h0bb3.github.io/fizz-fenders/)

Four fruit mascots, a soda fountain running at full pressure and one big screen. Drift to shake up a boost. The rival who slips past you leaves a trail of fizz you can surf straight back into the lead.

Race Pip, Bram, Zing or Lulu in the nimble Pop Rocket or the heavier, faster Chunk GT. Splashcap Bay, Boilworks and Moonjuice Marina take you from high banks to the seabed and back into the air. The cup ends at Highpour Falls, where the road climbs the syrup lines of a fountain tower, leaves through its spout over a stream of cherry soda and winds down around a giant glass to the drain.

## First race

Press **Enter**, hold **↑** and steer right into the first bend. Hold **Space** as you turn, then let go when the gauge turns cyan. Wait for gold for a bigger pop. In an S-bend, keep holding drift and reverse your steering at the link prompt. Aim for the gold pull tab in the air.

Press **X** to drink a pickup. Pink **Cap Quake** spins nearby karts. The faces on your display show who is in range. Release a charged drift just before the wave hits to block it. Blue **Straw Jets** fires a pair of rocket straws. Watch for the sparkling trail behind a boosting kart and line up your wheels with it.

## Garage

A title card introduces the course before a race. Press any key to skip it.

Use **Tab** to change course. Pick **1–4** players before starting. The computer fills the other positions. Each player can use their steering keys to choose a driver and their kart key to change vehicles.

| Mode | Key | Goal |
| --- | --- | --- |
| Race | Default | Cross the line first after two laps. |
| Grand Prix | P | Win the Fizz Cup on points over one sprint per course. |
| Cap Chase | G | Keep the cap longest in 45 seconds. Bump the carrier, surf their gold trail or land a Quake to steal it. |
| Time Trial | T | Beat your best lap and its ghost. Solo only. |

Press a mode key again to return to Race. Press **Enter** to start, advance or race again. **Esc** pauses and resumes. **Q** returns to the garage from pause or results. **R** restarts the current race, **M** toggles sound and **/** opens tips in the garage or while paused. Hold the rear-view key after a race or cup heat to see the finish in slow motion.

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

Open the printed Wi-Fi address on the big screen and select **Join with phones**. Use a trusted network where devices can reach one another. Keep the server off the public internet. Plain HTTP supports touch controls. Stop the server with Ctrl+C.

## Run locally

For keyboard play, serve this directory with any static web server. For example, run `python3 -m http.server 8640 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8640/). Use a browser with WebGL 2. There is no build or dependency installation.

The browser stores your sound setting, winning times and time trial ghosts locally. The game page uses GoatCounter for visits, first and second starts, mode choices and the number of phones connected at each start. The phone page has no counter. Blocking the counter leaves gameplay intact.

## Credits and licences

Fizz Fenders © 2026 Tobias Olsson. Original game code and artwork are released under the [MIT licence](LICENSE). The scenery, vehicles and drivers are built from geometry in the browser. Sound effects are synthesized with Web Audio. See [third-party notices](THIRD_PARTY.md) for bundled libraries, fonts and template credits.

- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, [MIT](pad/vendor/LICENSE.txt).
- [three.js](https://threejs.org/) by the three.js authors, [MIT](three-LICENSE.txt).
- Barlow by the Barlow Project Authors, [SIL Open Font License 1.1](Barlow-OFL.txt).
- Lilita by Juan Montoreano, [SIL Open Font License 1.1](Lilita-OFL.txt).
- Game loop, input, storage and audio adapted from the Omarchy game template by David Heinemeier Hansson, [MIT](LICENSE).
