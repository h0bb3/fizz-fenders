#!/bin/bash
# One muted browser at a time. Only the four-phone race runs live.
# Garage actions, simulated motion and phone sound use the local game.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 node link/test/race.js
if [ "${LIVE:-}" != 1 ]; then
  nice -n 19 node tools/host.mjs
  nice -n 19 node link/test/grip.js
  nice -n 19 node link/test/fx.js
  nice -n 19 node tools/pocket.mjs
  nice -n 19 node link/test/pocket.js
  nice -n 19 node link/test/stuck.js
fi
