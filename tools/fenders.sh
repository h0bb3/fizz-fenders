#!/bin/bash
# Brush, ride and leave the same rail. Then change which seat is behind
# the lens. Test the real camera with an incoming straw in the same lane.
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=12 node tools/drive.mjs "$@"; }
browser KeyZ:.1 :.1 KeyZ:.1 KeyP:.1 Enter:.12 ArrowUp:47 \
 'assert=classId===0&&rankOf(player)===6&&player.finish&&player.driftPops===0'
browser ArrowLeft:.13 Enter:.13 ArrowUp:4.08 \
 '=const nearCar=cars[1];function park(s,x){nearCar.s=player.s+s;nearCar.x=player.x+x;nearCar.v=player.v;nearCar.vx=0;nearCar.bump=1;return true}park(-3.2,.3)' ArrowUp:.083 \
 'assert=!nearCar.obj.visible&&player.obj.visible' \
 '=park(-8.9,.4);nearCar.straw=player;nearCar.strawTime=.93;true' ArrowUp:.083 \
 'assert=!nearCar.obj.visible&&nearCar.fx.straw.tube.visible&&nearCar.fx.straw.tube.material.transparent' \
 '=park(1.7,3.8)' ArrowUp:.083 'assert=nearCar.obj.visible' \
 '=park(3.2,.3)' ArrowUp+KeyC:.083 'assert=!nearCar.obj.visible&&player.obj.visible' \
 '=player.x=limit;player.vx=1.2;player.wall=player.grind=player.railTime=0;const cruising=player.v;hitWall(player);true' \
 'assert=player.v>cruising*.97' ArrowUp+ArrowRight:2.5 'assert=player.grind>.8&&player.v<32' \
 ArrowUp+ArrowLeft:.7 'assert=!player.grind&&player.v>32'
