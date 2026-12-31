#!/bin/bash
# Exercise the published root in a fresh profile with analytics blocked.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env LIVE=1 HZ=12 node tools/drive.mjs \
 'assert=document.querySelector("link[rel=canonical]").href===location.origin+location.pathname' \
 'assert=!window.goatcounter&&state==="title"&&renderer.getContext().drawingBufferWidth>0' \
 'assert=handling===2&&world.userData.seamRoad.parent===world' \
 Enter:.1 ArrowUp:4.15 'assert=player.item===1' ArrowUp+ArrowRight+Space:1.55 \
 'assert=player.pressure===1&&player.seams===1' ArrowUp+KeyX:.25 'assert=player.boost>0&&cars.filter(p=>p.threat?.from===player).length===1' \
 ArrowUp:.83 'assert=player.hitCount===1&&cars.length===6' \
 .work/live ArrowUp:150 'assert=player.finish>0&&player.lap===laps&&laps===4&&["won","over"].includes(state)' \
 Enter:.1 'assert=countdown>1.5&&state==="playing"'
