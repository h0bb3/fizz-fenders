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
# A fractional phone snapshot must reach the fixed step even if its bits
# never change. Exercise both steering directions and clear on drop.
for hz in 12 24 60; do
  log=$(nice -n 19 env HZ=$hz node tools/drive.mjs KeyT:.16666666667 Enter:.16666666667 :2.25 \
    '=setPad(0,9,{steer:.25,gas:.5,brake:0});true' :1 \
    'assert=player.v>9&&player.v<14&&Math.abs(player.turn-.25)<.001' \
    '=setPad(0,9,{steer:.08,gas:1,brake:0});true' :1 \
    'assert=player.v>30&&Math.abs(player.turn-.08)<.001' \
    '=setPad(0,6,{steer:-.5,gas:0,brake:.5});true' :.5 \
    'assert=player.v>15&&player.v<24&&player.turn<-.49' \
    '=setPad(0,1);true' :.25 'assert=!padAxes[0].active&&player.throttle' \
    '=setPad(0,1,{steer:1,gas:1});dropPad(0);true' :.25 'assert=!player.throttle&&!padAxes[0].active' \
    '=JSON.stringify([time,player.s,player.x,player.v,player.turn])')
  pose=$(tail -1 <<< "$log")
  echo "$hz Hz analog $pose"
  test -n "$pose" && test "${analog:-$pose}" = "$pose" || exit 1
  analog=$pose
done
