**Accept 0477915. All three closed.**

- With Garage chosen, clicking Next heat took Cup heat 3 to 4 with all scores intact (30/21/15/9/6/3). Clicks worked in all four modes. Two clicks 0–800 ms apart gave one start cue and one mode event. My earlier KeyR-only fix counted twice across frames.
- In either order, Enter plus an arrow changing focus only chose. Tab + Enter passed. A fresh Enter confirmed. Focus cleared synchronously on leaving either button.
- Hover is purple, selection pink. With Garage chosen, R raced and Enter opened Garage. The host label check caught my planted Q for R.

**Minor · reel.js:43–48, main.js:101.** Press R twice 100 ms apart. Race and Cup each logged two starts in one frame, as on 8078289. Click then R also did it. Heat advanced once. Consuming KeyR on skip fixed both in a trial.

**Nit · main.js:31, index.html:67–70.** Choose Garage, press R. At 100 ms “ENTER Garage” still shows but Enter skips into play. Setting #rematch opacity to zero while the iris shuts cleared the stale prompt and kept double clicks working.

Muted local Chromium, analytics blocked, counts captured locally.
