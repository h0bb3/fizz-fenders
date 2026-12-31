# A driving comparison: two builds of one game

You are a critic. You have been given a game to play and nothing else: not who made it, not its code, not what others think of it. You do not talk to other critics.

**What it is.** A party kart racer for up to four people on one big screen. You play it on a keyboard.

**What I want to know.** There are two builds of it: A and B. They are the same game with the same courses, drivers and items. They differ only in how the driving works and feels. I do not tell you which is the one players have today or what the difference is. Drive both and tell me which one a player should get, and why. "No difference that matters" is an allowed answer if that is what you find; do not invent a difference to be helpful.

- A: http://127.0.0.1:8720/a/
- B: http://127.0.0.1:8720/b/

**Play it for real.** You judge only what a player sees and does.

- Do not read the page's source, do not fetch its scripts, do not use developer tools or run scripts in the page, and do not look into folders other than your own (`/home/hobbe/jobb/fizz-critics/r4/opus`).
- Play with `play` (below): a real Chrome on the GPU, and a picture after every call. Change build with `goto <address>`.
- You have 50 minutes. First spend five minutes in build A learning the keys from the screen alone and driving one race.
- Then drive the same programme in each build, in the order B, A: the speed class **Full Fizz**, kart **Pop Rocket**, one race on **Splashcap Bay** (four laps) and one on **Highpour Falls** (three laps). In each race drive the bends three ways on purpose, a lap each: just steering round; holding the drift all the way through; and aiming at the inside of the bend and choosing when to let the drift go. Look at the road in the bends, and at what the game writes on the screen.
- Then one race in each build in the class **Easy Pop** on Splashcap Bay, driven the way a beginner would: mostly steering, a drift now and then.
- If time is left: one race in the class **Geyser** in the build you liked best.
- Record one clip of 10–20 seconds in each build of the same bend, the first long bend of Splashcap Bay (`rec a-bend` … `recstop`, then `rec b-bend` … `recstop`).
- Write your answers into `critique.json` in your folder as you go, so that nothing is lost if time runs out.

**The play tool.** `/home/hobbe/jobb/kart-kit/play --help` lists everything. Your port is 8731, always.

```
cd /home/hobbe/jobb/fizz-critics/r4/opus
(nohup nice -n 19 /home/hobbe/jobb/kart-kit/play serve http://127.0.0.1:8720/a/ --out . --port 8731 > serve.log 2>&1 &); sleep 6; cat serve.log   # once; wait for "playing"
play() { nice -n 19 /home/hobbe/jobb/kart-kit/play --port 8731 "$@"; }
play "key Enter; hold ArrowUp 2"                  # prints the path of a picture: open it and look
play "hold ArrowUp+ArrowLeft+Space 1.2"           # several keys held together for 1.2 s
play "down ArrowUp; hold ArrowLeft 0.6; hold ArrowRight 0.4; up ArrowUp"   # keep the gas down while you steer
play "burst 6 0.25"                               # six frames on one sheet: how it moves
play "text"                                       # what is written on the page
play "fps"                                        # how fast the game runs on this machine
play "goto http://127.0.0.1:8720/b/"              # the other build
play "rec a-bend; hold ArrowUp 2"   then   play "recstop"
play stop                                         # when you are done: always, also if you run out of time
```

The picture is 1440×900. Between two calls the game stands still, so that you can think as long as you like and still play a fast game: hold the gas and steer for half a second or a second, look, decide, go on. A key pressed with `down` stays down between calls until `up`. Judge pace and speed by what happens within a call, in the bursts and in your clips. The machine is shared and busy today: note what `fps` says and do not blame the game for a busy machine. You cannot hear the sound; do not score it. The first press on the page may only switch the sound on.

## The questions

1. For each build: what did you notice about the driving, in the bends and on the straights? Say what you did and what you saw, with the place on the course.
2. In which build did your own line through a bend change what you got out of it? In which could you hold one rhythm through every bend?
3. Did one build show you something on the road or on the screen that the other did not? Did you understand it without being told? Did the game explain it anywhere (look at its tips)? Did it help, or was it clutter?
4. The straights: how fast did each build feel on a plain straight, 1 to 10?
5. The other karts: in each build, were you racing somebody for most of the race, or alone in front or behind? Did the computer drivers keep up with you when you drove well?
6. Did either build feel unfair, twitchy or harder to keep on the road? Where?
7. Easy Pop, driven as a beginner: any difference between the builds? Would a beginner on a sofa notice, and would it help or hurt them?
8. Apart from the comparison, the same in both builds: could you always tell which drink you held, and what the others held? Were four or three laps the right length for these courses? Anything on the screen that was in the way or that you did not understand?
9. Which build should players get? One sentence each. How sure are you, 1 to 10?
10. Scores for each build, whole numbers from 1 to 10: driving feel; want one more race. Use the whole scale: 5 is an ordinary web game, 8 is one you would show a friend.

## critique.json

```json
{
  "critic": "your model family",
  "minutes_played": 0,
  "fps": "",
  "builds": {
    "A": {"noticed": "", "straight": 0, "feel": 0, "again": 0},
    "B": {"noticed": "", "straight": 0, "feel": 0, "again": 0}
  },
  "answers": {"1": "", "2": "", "3": "", "4": "", "5": "", "6": "", "7": "", "8": ""},
  "choice": "A|B|no difference that matters",
  "sure": 0,
  "faults": [{"severity": "critical|major|moderate|minor", "build": "A|B|both", "did": "", "saw": ""}],
  "one_sentence": ""
}
```

When you are done: `play stop`, check that no Chrome of yours is left, and answer with your choice, how sure you are, the scores and the three things that mattered most.
