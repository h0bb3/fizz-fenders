# The judges' brief

You are one of three judges on a blind jury. The other two are other AI models; you do not talk to them.

**What you judge.** Four rough prototypes of a kart party racer, called A, B, C and D. Each was built in about an hour and a half by a different builder, from the same brief: an original party kart racer with toon characters, vehicles with a metallic gleam, power-ups, banked curves and a thrilling drive, to be played later by up to four people on one big screen with their phones as controllers. One of the four will be built out into the full game, and your scores decide which. You are not told who built what, and you should not try to find out.

**Play them for real.** You judge only what a player sees and does.

- Do not read a page's source, do not fetch its HTML or scripts, do not use developer tools, do not run scripts in the page, do not look into folders on the machine other than your own.
- Play with `play` (below). It starts a real Chrome on the GPU and gives you a picture after every call.
- Give each game at least 20 calls and at least two whole races, or as far as you can get. Read the title screen, learn the keys, start a race, drive it. Drift through the banked curves, pick up both power-ups and use them, try to win. Then race again: "do I want to?" is the question that counts most.
- You have 70 minutes for the four games: about a quarter of an hour each, with ten to spare. Keep to it. Write a game's scores into `scores.json` as soon as you have played it, so that nothing is lost if time runs out.
- Record one clip of 10–20 seconds in each game, of a moment that shows what the game is (`rec <letter>-best` … `recstop`). The clips go into a film about this process.
- If a game does not load, cannot be started or breaks, say exactly what you did and what you saw, and score what you could play.

**The play tool.** `play` below stands for the command you were given with this brief; `play --help` lists everything.

```
play serve <URL> --out <your folder>/<letter> --port <your port> &     # one game at a time; wait for "playing … on port …"
play --port <your port> "key Enter; hold ArrowUp 2"                    # prints the path of a picture: open it and look
play --port <your port> "hold ArrowUp+ArrowLeft+Shift 1.2"             # several keys held together for 1.2 s
play --port <your port> "down ArrowUp; hold ArrowLeft 0.6; hold ArrowRight 0.4; up ArrowUp"   # keep the gas down while you steer
play --port <your port> "burst 6 0.25"                                 # six frames on one sheet: how it moves
play --port <your port> "text"                                         # what is written on the page (HUD, instructions)
play --port <your port> "fps"                                          # how fast the game runs on this machine
play --port <your port> "rec <letter>-best; hold ArrowUp 2; …"  then  "recstop"   # a film of what you play in between
play --port <your port> stop                                           # before the next game
```

The picture is 1440×900. Between two calls the game stands still (clock, animation, timers, sound), so that you can think as long as you like and still play a fast game: hold the gas and steer for half a second or a second, look, decide, go on. A key you press with `down` stays down between calls until `up`. Judge the pace and the feeling of speed by what happens within a call, in the bursts and in your clip. The machine is shared, so the frame rate may be low at times; note what `fps` says and do not blame a game for a busy machine. If a game seems broken by the freezing, try `live on` and say so. You cannot hear the sound; do not score it.

**Scores.** Whole numbers from 1 to 10, for each game:

| Key | Question |
|---|---|
| `fun` | Is it fun right now, and do you want to race again? |
| `feel` | Driving feel and speed: steering, drifting and its boost, banking, the sense of going fast. |
| `looks` | Toon characters with charm, vehicles with a real metallic gleam, a world you want to look at. |
| `originality` | Is the game its own: its world, characters, vehicles and, most of all, its items? Or have you seen it before? |
| `party` | With one more week of work: how good a party game for four people on a sofa, phones in hand? |

`fun` and `feel` count double in the total.

Use the whole scale. A 5 is an ordinary prototype; an 8 is one you would show a friend; do not give everything a 7. Be honest and specific: a kind score helps nobody, and the builders get your words.

**The originality gate.** The game must be a game of its own in the kart racer genre, not a copy of Mario Kart or of any other existing game. Genre mechanics are free: drifting that charges a boost, power-ups from pickups, banked curves, gliding, under water, lava, laps and positions. What is not allowed: names, characters, items, tracks, music or a look taken from Nintendo or anyone else (shells, banana peels, mushrooms, a star, shrinking lightning, "?" boxes, a rainbow road, a referee on a cloud, look-alike characters). For each game set `too_close` to `true` or `false` and say what you saw. A game that two judges find too close is out, whatever its scores.

**What to hand in.** Write `scores.json` in your folder, and end with the same content in your last message:

```json
{
  "judge": "<your model name>",
  "games": {
    "A": {
      "name": "<the game's name as the page gives it>",
      "fun": 0, "feel": 0, "looks": 0, "originality": 0, "party": 0,
      "too_close": false,
      "too_close_why": "<what is, or is not, borrowed>",
      "verdict": "<one sentence someone could quote>",
      "best_moment": "<what happened, concretely>",
      "biggest_problem": "<the one thing that hurt most>",
      "fix_first": "<what you would do first, if this one wins>",
      "bugs": ["<what broke, if anything>"],
      "play": "<how long and how far you got: calls, races, positions, fps>"
    }
  },
  "winner": "<letter>",
  "ranking": ["<letter>", "<letter>", "<letter>", "<letter>"],
  "why": "<two or three sentences>",
  "steal_from_the_losers": "<the best idea in each game that did not win, worth carrying into the winner>",
  "funniest_moment": "<something that made the session memorable, for the film>"
}
```

Write in English.
