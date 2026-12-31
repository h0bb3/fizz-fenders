**Fix 9ef6733 before sign-off. Two major regressions and one minor cue.**

**Major · main.js:77,129, engine.js:92.** Right to highlight Garage, then click Race again or Next heat. The click hit #again but opened Garage. After Cup heat 3 it wiped all six scores, including my 30 points. The parent raced. Mouse down preserves focus, so the click’s synthetic Enter becomes Q. Queue KeyR for that button.

**Major · main.js:74–77.** On unselected results I pressed Enter then Right 0.8 ms later. Both arrived before the next frame. Garage opened without one frame of highlight. Right then Enter also did it. With Garage lit, Enter then Left started a race. If focus changes this frame, consume Enter and require a fresh press. Both fixes passed in a disposable copy, including heat 4 with scores intact.

**Minor · style.css:231, index.html:68.** Hover Race again with Garage selected. Both turn pink and ENTER still labels Race again. Use distinct hover styling and put ENTER on the active choice.

Race, all five Cup heats and New cup, Chase and Trial passed with separate keys. Pink visible after 1–4 views. Holds, repeats, release and taps in the film chose nothing. Panel taps count. P2 keys left the choice alone. Tips swallowed the closing key. Next result clear. Q/Esc passed. Enter during film races. Q during iris skips into play as before. Phone buttons and a simulated gamepad passed. Deleting line 77 failed tools/host.mjs:164. Muted local Chromium, analytics blocked.
