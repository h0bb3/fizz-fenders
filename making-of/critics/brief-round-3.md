# A driving comparison: three builds of one game

You are a critic. You have been given a game to play and nothing else: not who made it, not its code, not what others think of it. You do not talk to other critics.

**What it is.** A party kart racer for up to four people on one big screen. You play it on a keyboard.

**What I want to know.** There are three builds of it: A, B and C. They are the same game with the same courses, drivers and items. They differ only in how the driving works and feels: one is the game as it is today, the other two are experiments. I do not tell you which is which or what was changed. Drive all three and tell me which one a player should get, and why. "No difference that matters" is an allowed answer if that is what you find; do not invent a difference to be helpful.

- A: http://127.0.0.1:8720/a/
- B: http://127.0.0.1:8720/b/
- C: http://127.0.0.1:8720/c/

**Play it for real.** You judge only what a player sees and does.

- Do not read the page's source, do not fetch its scripts, do not use developer tools or run scripts in the page, and do not look into folders other than your own.
- Play with `play` (below): a real Chrome on the GPU, and a picture after every call. Change build with `goto <address>`.
- You have 45 minutes. First spend five minutes in build B learning the keys from the screen alone and driving one race.
- Then drive the same programme in each build, in the order C, A, B (B a second time, now that you can drive): the speed class **Full Fizz**, kart **Pop Rocket**, two races on **Splashcap Bay** and one on **Highpour Falls**. In each race drive the bends three ways on purpose: just steering round; holding the drift all the way through; and aiming at the inside of the bend and choosing when to let the drift go. Look at the road in the bends, and at what the game writes on the screen.
- If time is left: one race on a course of your choice in the build you liked best and the one you liked least, in another kart.
- Record one clip of 10–20 seconds in each build of the same bend, the first long bend of Splashcap Bay (`rec a-bend` … `recstop`, and so on).
- Write your answers into `critique.json` as you go, so that nothing is lost if time runs out.

**The play tool.** `play --help` lists everything. PORT is your own port, given in your message.

```
play serve http://127.0.0.1:8720/b/ --out . --port PORT &      # once, from your own folder; wait for "playing"
play --port PORT "key Enter; hold ArrowUp 2"                  # prints the path of a picture: open it and look
play --port PORT "hold ArrowUp+ArrowLeft+Space 1.2"           # several keys held together for 1.2 s
play --port PORT "down ArrowUp; hold ArrowLeft 0.6; hold ArrowRight 0.4; up ArrowUp"   # keep the gas down while you steer
play --port PORT "burst 6 0.25"                               # six frames on one sheet: how it moves
play --port PORT "text"                                       # what is written on the page
play --port PORT "fps"                                        # how fast the game runs on this machine
play --port PORT "goto http://127.0.0.1:8720/c/"              # another build
play --port PORT "rec a-bend; hold ArrowUp 2; …"  then  "recstop"
play --port PORT stop                                         # when you are done
```

The picture is 1440×900. Between two calls the game stands still, so that you can think as long as you like and still play a fast game: hold the gas and steer for half a second or a second, look, decide, go on. A key pressed with `down` stays down between calls until `up`. Judge pace and speed by what happens within a call, in the bursts and in your clips. The machine is shared: note what `fps` says and do not blame the game for a busy machine. You cannot hear the sound; do not score it.

## The questions

1. For each build: what did you notice about the driving, in the bends and on the straights? Say what you did and what you saw, with the place on the course.
2. In which build did steering matter most: where did your own line through a bend change what you got out of it? In which could you hold one rhythm through every bend?
3. Did any build show you something on the road or on the screen that the others did not? Did you understand it without being told? Did it help, or was it clutter?
4. The straights: how fast did each build feel on a plain straight, 1 to 10? And apart from the builds: on which of the two courses did the plain straights feel faster, and what made them so?
5. Did any build feel unfair, twitchy or harder to keep on the road? Where?
6. Would a beginner on a sofa notice the difference? Would it help or hurt them?
7. Rank the three builds, best first, with one sentence each. How sure are you, 1 to 10?
8. Scores for each build, whole numbers from 1 to 10: driving feel; want one more race. Use the whole scale: 5 is an ordinary web game, 8 is one you would show a friend.

## critique.json

```json
{
  "critic": "your model family",
  "minutes_played": 0,
  "fps": "",
  "builds": {
    "A": {"noticed": "", "straight": 0, "feel": 0, "again": 0},
    "B": {"noticed": "", "straight": 0, "feel": 0, "again": 0},
    "C": {"noticed": "", "straight": 0, "feel": 0, "again": 0}
  },
  "answers": {"1": "", "2": "", "3": "", "4": "", "5": "", "6": "", "7": ""},
  "ranking": ["", "", ""],
  "sure": 0,
  "no_difference_that_matters": false,
  "faults": [{"severity": "critical|major|moderate|minor", "build": "A|B|C|all", "did": "", "saw": ""}],
  "one_sentence": ""
}
```
