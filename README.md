# Fizz Fenders

[Play Fizz Fenders](https://h0bb3.github.io/fizz-fenders/)

Four fruit mascots, a soda fountain running at full pressure and one big screen. Drift to shake up a boost. The rival who slips past you leaves a trail of fizz you can surf straight back into the lead.

Race Pip, Bram, Zing or Lulu in the nimble Pop Rocket or the heavier, faster Chunk GT. Splashcap Bay, Boilworks and Moonjuice Marina take you from high banks to the seabed and back into the air.

## First race

Press **Enter**, hold **↑** and steer right into the first bend. Hold **Space** as you turn, then let go when the gauge turns cyan. Wait for gold for a bigger pop. In an S-bend, keep holding drift and reverse your steering at the link prompt. Aim for the gold pull tab in the air.

Press **X** to drink a pickup. Pink **Cap Quake** spins nearby karts. The faces on your display show who is in range. Release a charged drift just before the wave hits to block it. Blue **Straw Jets** fires a pair of rocket straws. Watch for the sparkling trail behind a boosting kart and line up your wheels with it.

## Garage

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

The hosted game supports shared-keyboard play. Phone play currently uses a small local relay. Use a trusted Wi-Fi network that lets devices reach one another. Keep the relay off the public internet.

1. Download the [game files](https://github.com/h0bb3/fizz-fenders/archive/refs/heads/main.zip) and unzip them on the computer connected to the big screen.
2. Open a terminal in the folder containing `index.html`. Run `python3 tools/relay.py` with Python 3 installed.
3. Open the **TV** address printed in the terminal on that computer. Each phone opens the **Phones** address, including its room code. If `qrencode` is installed on the computer, scan the code on the garage screen.
4. Choose different seats from P1 through P4 and turn the phones sideways. P1 selects the course and mode, starts the race and controls pause and rematches. The other players pick their own drivers and karts. Auto gas starts on. Hold a direction and Drift with your thumbs, then release Drift to pop.
5. Keep the phone pages in the foreground. Stop the relay with Ctrl+C when you're done.

If the printed phone address uses the wrong network adapter, run `python3 tools/relay.py --ip LAN_ADDRESS` with the computer's Wi-Fi IPv4 address. A keyboard can share a seat with a phone.

## Run locally

For keyboard play, serve this directory with any static web server. For example, run `python3 -m http.server 8640 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8640/). Use a browser with WebGL 2. There is no build or dependency installation.

The browser stores your sound setting, winning times and time trial ghosts locally. The game page uses GoatCounter for visits, first and second starts, mode choices and the number of phones connected at each start. The phone page has no counter. Blocking the counter leaves gameplay intact.

## Credits and licences

Fizz Fenders © 2026 Tobias Olsson. Original game code and artwork are released under the [MIT licence](LICENSE). The scenery, vehicles and drivers are built from geometry in the browser. Sound effects are synthesized with Web Audio. See [third-party notices](THIRD_PARTY.md) for bundled libraries, fonts and template credits.

- [three.js](https://threejs.org/) by the three.js authors, [MIT](three-LICENSE.txt).
- Barlow by the Barlow Project Authors, [SIL Open Font License 1.1](Barlow-OFL.txt).
- Lilita by Juan Montoreano, [SIL Open Font License 1.1](Lilita-OFL.txt).
- Game loop, input, storage and audio adapted from the Omarchy game template by David Heinemeier Hansson, [MIT](LICENSE).
