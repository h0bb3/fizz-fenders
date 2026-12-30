#!/bin/bash
# One Chromium, four independent touch profiles, direct and forced relay.
set -eu
cd "$(dirname "$0")/.."
exec nice -n 19 node link/test/race.js
