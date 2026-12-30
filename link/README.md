# Kart Link in Fizz Fenders

The big screen runs the game. The phone sends input snapshots and receives its own gauges and menu state. The browser modules, QR encoder and fonts are included locally. No third-party STUN or TURN service is used. See [production settings](DEPLOY.md) for the separate WebSocket listener.

## LAN

Install the Node 20+ server dependency once from the game root while online.

```sh
npm ci --prefix link --omit=dev
```

```sh
node link/server/server.js
```

On a trusted network open the **Wi-Fi IPv4 URL** on the big screen, for example http://192.168.1.10:8648/. Select **Join with phones**. Scan the code or open the displayed pad URL and type the six characters. Loopback on a phone points to itself. Switch off guest isolation if phones cannot reach the server. No internet is needed after setup. Plain HTTP does not provide encryption on the LAN. Use HTTPS for motion controls and wake lock. Fullscreen and vibration depend on device support.

## Game integration

`pad/padlink-host.js` exports `host()`. Invitations resolve to its own directory, relative to the installed game. The only parameter is a room code in the URL fragment. Both endpoints take the signalling URL from `pad/config.js`. The Pages site uses WSS, local games use the same host and port as the game.

`phones.js` maps each transport slot to a game seat. Menu commands travel as ordered events with a phase. The host checks ownership, phase and freshness before acting. The pad receives a `race` event containing its seat number, driver, place and current screen. On the grid this includes the kart, track, mode and ready status. During play it includes the drink, pressure, cue and target count. The TV can start play when all connected phones are ready. Offline reservations do not hold up the lobby after the two-second handover.

### Never latch the throttle

Write a complete input state to **every game slot on every physics step**, including vacant slots. Skipping a missing pad leaves the previous throttle in any game that caches controls. The host immediately releases the slot on leave and releases every slot on room close. During silent loss it checks pad.age itself, even when the host still reports connected. Kart Link also emits a neutral change after 350 ms of silence on its next timer tick. No disconnect detector is instantaneous.

Clear throttle, steering, drift, queued input actions and any game-side auto-accelerate or boost latch for that player. Apply a brake or pause that kart if your physics requires it. Never retain a previous pad.input object across ticks, replay buffered commands after reconnect, or infer readiness from a reserved slot. A resumed pad starts neutral until fresh input arrives.

### API details

- Host options are signalUrl, maxPads (4), padUrl (the host module directory), and rtcTimeout (3500 ms). Returns a promise. link.code, link.joinUrl and link.qr(size) expose the invitation. QR returns a canvas with the requested CSS width in pixels.
- link.pads is indexed by zero-based slot and can contain holes and nulls. join announces a reserved slot before the transport is ready. change updates connected, transport, rtt, input and ready. leave clears input and invalidates that object. Resume emits a fresh join with the same slot. Retain game state by slot during brief absences. A later guest may reuse the slot after expiry.
- pad.name defaults to Player 1 etc. Treat names as text. pad.transport is null while pairing, then rtc or relay. pad.rtt is a round trip in ms or null. pad.age is ms since the latest accepted state arrived locally, initially Infinity. Neither measures motion-to-display latency.
- pad.input contains steer from −1 to 1 and booleans gas, brake, drift, item, up, down, left, right, ok, back and ready. pad.ready mirrors input.ready. The host neutralizes driving and menu buttons after 350 ms of silence. Ready remains latched until the player changes it or leaves. Require fresh input as well as ready before starting a race.
- pad.send(object) queues up to 1024 UTF-8 bytes of JSON, with at most eight object/array levels. It returns false when unavailable or over the local 90-event/s budget per pad. True means queued locally. Congestion or server limits can discard events. The phone recognizes rumble (ms, capped at 500), message, item (short icon) and menu (boolean). Listen for the pad page's padlink CustomEvent to consume other event.detail values such as position or finished. ping and pong are reserved. The event channel uses reliable ordering. Re-send important UI state on reconnection or transport change.
- link.on returns an unsubscribe function. link.close() ends the room. close handlers receive a CloseEvent. A signalling interruption triggers automatic reconnect. A same-tab host reload can reclaim the room for 45 seconds using sessionStorage. The key is scoped to the page path, endpoint and pad count. Use one host per game tab. Reload restores pairing, not game state. Explicit close, expiry or a server restart ends the room. On terminal close, call host again to show a new code.
- link.lock() prevents new players joining. Existing reservations may resume. link.lock(false) unlocks. Wait for link.locked to reflect server acknowledgement. pad.kick() revokes that slot and removes the current player. Lock first to keep them from returning with the room code. Both methods return whether the command was queued.
- Change title, item and colors in pad/config.js. CSS variables in pad/pad.css include --bg, --surface, --ink, --muted, --accent, --danger and --radius. The slot color overrides --accent.

## Transport and limits

A six-character random code admits anyone who knows it while unlocked. Keep the QR private to the party. One host and up to four pads by default. Configure both MAX_PADS and maxPads for larger games, up to eight. Only the host can address pads. The server assigns peer IDs and never shares resume tokens with the host. A phone keeps its token in local storage by room and endpoint. Use separate phones or browser profiles for multiple players. A new tab sharing the token takes over that slot. With storage blocked, reconnection in the same page still works but reload loses the token. By default disconnected slots are held for two minutes. The game's party option holds them for eight seconds in the garage and protects existing reservations throughout a locked race. An automatic preview lasts one minute without a join. Only one empty preview per source is allowed, and at least half the room capacity is reserved for explicit requests when all the rooms are empty. Rooms expire after six hours or ten minutes without pads. Established direct game controls keep working when signalling is lost, including after server expiry. In direct-only mode close the room in the garage to start a new one. Relay and new joins require a working room. In a party room the host monitors the direct data channel in the garage and during play. It requests relay on input or heartbeat loss. A working direct connection keeps its seat during a signalling outage. Once both paths are lost the garage reservation lasts eight seconds, including while tips are open. The five-second signalling grace applies only to non-party rooms.

Host candidates only, with an empty iceServers array. Browsers may mask Wi-Fi addresses behind mDNS names. If names cannot resolve, guest isolation blocks peer traffic or NAT prevents a direct connection, use the same signalling server as a WebSocket relay. This avoids third-party data handling and another public UDP service. Either peer can switch both streams after a timeout, ICE failure, channel closure or missing heartbeat. A new connection tries RTC again. The relay can read relayed data and both peers' signalling. RTC data goes directly between peers.

RTC stream 0 is unordered with maxRetransmits 0. A full input snapshot is eight bytes in network order (uint32 sequence, int16 steering scaled by 32767, uint16 button mask). The relay uses the equivalent JSON array. Old or repeated snapshots are discarded. Held controls run near 60 Hz with immediate button edges and roughly 10 Hz neutral updates, with a 100 ms burst after a change. RTC stream 1 is ordered and reliable for events and RTT ping/pong.

| Setting | Default | Meaning |
| --- | --- | --- |
| BIND, PORT | 0.0.0.0, 8648 | IPv4 listener |
| CLOUDFLARE | 0 | Set to 1 **only** behind the Cloudflare-only firewall. Uses CF-Connecting-IP for quotas, rejects upgrades without a valid address |
| PUBLIC_HOST | unset | Restrict requests and upgrades to the configured host with optional listener port |
| ORIGINS | empty | Additional comma-separated exact origins with scheme and optional port, no trailing slash |
| LAN | 1 | Allow this machine's IPv4 origins on the listener port. Set to 0 in production. Loopback on the listener port remains allowed |
| STATIC | 1 | Serve the game, pad/ and link/demo/. Set to 0 for WSS-only deployment with /health |
| MAX_ROOMS, MAX_PADS | 100, 4 | In-memory caps |
| TLS_CERT, TLS_KEY | unset | PEM full chain and key. Set both for native TLS. SIGHUP reloads them |

WebSocket upgrades use /ws. GET /health returns ok. The server limits messages to 16 KiB, 150 messages and 128 KiB per second per pad with one second of burst credit. Host budgets scale by configured slots. Short bursts of excess input or events are dropped. Sustained overruns (1000 dropped messages in a five-second window) disconnect that sender. Other rate violations close that socket. Per source IPv4 address or IPv6 /64, up to 24 open WebSockets, four rooms and 40 initial upgrade attempts are allowed, replenishing one attempt per second. These limits include failed code guesses and apply across shared public addresses. Public HTTP health requests have a separate allowance of 40 per source, replenishing twice per second. Before upgrade, raw TCP connections are limited to 32 per direct source or 128 per proxy network, with a five-second TLS handshake deadline. Address counters are transient, never logged. The listener also bounds total connections, queues and ICE counts and checks routing direction. No payloads are persisted or logged. An Origin allow-list is a browser control and does not authenticate clients.

## Tests

Run the following from the link directory. Install the development dependency playwright-core. It downloads no browser.

```sh
npm ci
```

```sh
nice -n 19 npm test
```

The four-player test drives the entire game from touch events through RTC and forced WebSocket relay. It uses isolated storage, real network timers and accelerated game frames. Set LIVE=1 to check the published Pages build with counting blocked. The gamepad in this test is simulated.

```sh
nice -n 19 node test/race.js
```

The separate transport demo at /link/demo/ exercises the lower-level controls. The headless test uses /usr/bin/chromium or CHROMIUM. It opens one host and two isolated pad pages in one browser. WEBKIT optionally points to a compatible Playwright WebKit executable for pad two.

```sh
nice -n 19 npm run browser
```

For two Chromium processes on the same laptop, substitute the machine's actual Wi-Fi IP.

```sh
LAN_IP=192.168.1.10 nice -n 19 node test/lan.js
```

For a local WSS test, supply a test certificate trusted as its own CA with an IP SAN of 127.0.0.1 and the matching key. Keep them outside version control.

```sh
TLS_CERT=../.work/test.crt TLS_KEY=../.work/test.key nice -n 19 node test/tls.js
```

Vendored QR generation is qrcode-generator 2.0.4 by Kazuhiko Arase, distributed under the [MIT license](../pad/vendor/LICENSE.txt).
