#!/bin/bash
# Approach the same warning three ways in a fixed-seed race.
set -eu
cd "$(dirname "$0")/.."
approach=(
 Enter:.16666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:.75 \
 ArrowUp:1 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:1 ArrowUp+ArrowLeft+Space:1.5 \
 ArrowUp:.75 ArrowUp+ArrowRight+Space:1.25 ArrowUp+KeyX:.75 ArrowUp+ArrowRight:.5 \
 ArrowUp+ArrowRight+Space:1.55 ArrowUp:1.2 ArrowUp+KeyX:.75 ArrowUp+Space+ArrowLeft:1.25
)
saveDrink=(
 Enter:.16666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp:.75 \
 ArrowUp:1 ArrowUp+ArrowRight+Space:1.5 ArrowUp:1 ArrowUp+ArrowLeft+Space:1.5 \
 ArrowUp:.75 ArrowUp+ArrowRight+Space:1.25 ArrowUp:.75 ArrowUp+ArrowRight:.5 \
 ArrowUp+ArrowRight+Space:1.55 ArrowUp:1.2 ArrowUp:.75
)
browser(){ nice -n 19 env HZ=24 node tools/drive.mjs "$@"; }
browser "${approach[@]}" ArrowUp:2.86 'assert=player.warned===1&&player.blocked===0&&player.spin>0'
browser "${approach[@]}" ArrowUp:.75 'assert=!!shaker&&warning>1.8' \
 ArrowUp+Space+ArrowRight:1.5 ArrowUp+KeyX:.3 'assert=player.guard>=warning&&player.guardBubble.visible' \
 ArrowUp:.26 'assert=player.blocked===1&&!player.spin' ArrowUp:1.6 'assert=!player.guardBubble.visible'
browser "${saveDrink[@]}" 'assert=!!shaker&&player.item===1' ArrowUp+KeyX:.35 \
 'assert=!shaker&&player.blocked===1&&player.hitCount>0'
browser  :.5 Digit4:.14 Enter:.14 ArrowUp+KeyW+KeyI+Numpad8:4.15 ArrowUp+KeyW+KeyI+Numpad8+KeyD+ShiftLeft:1.55 ArrowUp+KeyW+KeyI+Numpad8:.15 ArrowUp+KeyW+KeyI+Numpad8+KeyF+KeyC+KeyX:.333  'assert=player.hitCount===2&&cars[1].blocked===1&&!cars[1].spin&&cars[2].spin>0&&cars[3].spin>0'
# Link the first two changes of bank under water. Release and counter.
browser Enter:.1666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:.75 \
 ArrowUp:1 ArrowUp+ArrowRight+Space:1.5 'assert=canLink(player,.36)' ArrowUp+ArrowRight+Space:.5 \
 ArrowUp+ArrowLeft+Space:.45 'assert=player.links===1&&player.boost>0&&player.pressure>.7' \
 ArrowUp+ArrowLeft+Space:.56 ArrowUp+ArrowLeft+Space:.6 ArrowUp+ArrowLeft+Space:.65 \
 ArrowUp+ArrowRight+Space:.44 'assert=player.chain===2&&!!shaker' ArrowUp+KeyX:.35 ArrowUp:.9 \
 'assert=player.links===2&&player.driftPops===2&&player.blocked===1&&!player.spin' \
 ArrowUp+ArrowRight+Space:1.55 ArrowUp+KeyX:.8 ArrowUp+ArrowRight:.5 ArrowUp+ArrowRight+Space:1.55 \
 ArrowUp:1.2 ArrowUp+KeyX:.75 ArrowUp+Space+ArrowLeft:1.25 ArrowUp:.75 ArrowUp+Space+ArrowRight:1.5 \
 ArrowUp+KeyX:1 ArrowUp:.25 ArrowUp+ArrowRight+Space:1.55 ArrowUp+KeyX:.75 ArrowUp:.6 \
 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:1 ArrowUp+ArrowLeft+Space:1.6 ArrowUp:.75 \
 ArrowUp+ArrowRight+Space:1.25 ArrowUp+KeyX:.75 ArrowUp+ArrowRight+Space:1.08 ArrowUp+ArrowLeft:.72 \
 ArrowUp:.70 ArrowUp+KeyX:.75 ArrowUp+Space+ArrowLeft:1.25 ArrowUp:.75 ArrowUp+Space+ArrowRight:1.5 \
 ArrowUp+KeyX:1 ArrowUp:7 'assert=state==="over"&&sortedCars()[0].id===2&&player.tabs===2' \
 'assert=player.finish>cars[2].finish&&player.finish-cars[2].finish<.0001&&$("over-detail").textContent.includes("+0.09 ms")' \
 KeyC:4.3 'assert=filmTime===1.65&&tape.winner===2&&tape.frames.length===241&&!$("review").hidden' \
 :.12 'assert=$("review").hidden&&rankOf(player)===2' Enter:.16 ArrowUp:3.85 \
 'assert=state==="playing"&&player.v>34&&tape.frames.length===0'
