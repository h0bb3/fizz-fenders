#!/bin/bash
# Replay the same timed physical presses. Only the frame cadence changes.
set -eu
cd "$(dirname "$0")/.."
for hz in 12 24 60; do
  log=$(nice -n 19 env HZ=$hz node tools/drive.mjs \
    Enter:.16666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:.75 \
    ArrowUp:1 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:1 ArrowUp+ArrowLeft+Space:1.5 \
    ArrowUp:.75 ArrowUp+ArrowRight+Space:1.25 ArrowUp+KeyX:1.25 ArrowUp+ArrowRight+Space:1.25 \
    ArrowUp:1.5 ArrowUp+KeyX:.75 ArrowUp+Space+ArrowLeft:1.25 ArrowUp:.75 \
    ArrowUp+Space+ArrowRight:1.5 ArrowUp+KeyX:1 \
    '=JSON.stringify([time,cars.map(c=>[c.i,c.s,c.x,c.v,c.pops,c.hitCount,c.surfs])])')
  pose=$(tail -1 <<< "$log")
  echo "$hz Hz $pose"
  test -n "$pose" && test "${reference:-$pose}" = "$pose" || exit 1
  reference=$pose
done
