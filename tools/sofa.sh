#!/bin/bash
# One Chromium, four independent touch profiles, direct and forced relay:
# first a whole party on the first pad layout, then one phone on the tilt pad
# with a faked motion sensor, then the sounds in
# the phones (these two not against the live site: they steer the host).
set -eu
cd "$(dirname "$0")/.."
nice -n 19 node link/test/race.js
if [ "${LIVE:-}" != 1 ]; then
  nice -n 19 node link/test/grip.js
  nice -n 19 node link/test/fx.js
fi
