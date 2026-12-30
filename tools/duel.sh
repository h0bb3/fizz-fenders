#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=24 node tools/drive.mjs "$@"; }
# The same CPU attack first hits the player, then gets blocked by a
# physical drift release on the second run. Keep both linked banks.
approach=(Enter:.1666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:.75)
browser "${approach[@]}" ArrowUp:1 'assert=player.threat?.from&&!player.threat.from.human&&player.threat.id===1&&!$("incoming").hidden' \
 ArrowUp+ArrowRight+Space:1.5 'assert=player.hitBy===1&&!player.blocked' \
 ArrowUp+ArrowRight+Space:.5 'assert=canLink(player,.36)' ArrowUp+ArrowLeft+Space:.45 \
 'assert=player.links===1&&player.boost>0&&player.pressure>.58' \
 ArrowUp+ArrowLeft+Space:1.8 ArrowUp+ArrowRight+Space:.44 'assert=player.chain===2' \
 ArrowUp+KeyX:.35 ArrowUp:.9 'assert=player.links===2&&player.driftPops===2&&!player.spin'
browser "${approach[@]}" ArrowUp:.5 'assert=player.threat?.left>1' \
 ArrowUp+ArrowRight+Space:1.25 'assert=player.pressure>.38' ArrowUp:.1 \
 'assert=player.guard>=player.threat.left&&player.guardBubble.visible' \
 ArrowUp:.48 'assert=player.blocked===1&&!player.hitBy&&!player.spin' ArrowUp:1.6 'assert=!player.guardBubble.visible'
# Put two noses within one simulation tick of the line after building
# a full two-second tape. The higher-index kart must win on elapsed time.
browser Enter:.17 ArrowUp:3.25 \
 '=player.s=finishLine-188;botReady=Infinity;true' ArrowUp:2.6 \
 '=for(const p of [player,cars[2]]){p.s=finishLine-(p.i?.001:.005);p.v=50;p.x=p.vx=0};true' ArrowUp:.16 \
 'assert=state==="over"&&sortedCars()[0].i===2&&player.finish>cars[2].finish&&player.finish-cars[2].finish<.0001&&$("over-detail").textContent.includes(" ms")' \
 KeyC:4.3 'assert=filmTime===1.65&&tape.winner===2&&tape.frames.length===241&&!$("review").hidden' \
 :.12 'assert=$("review").hidden&&rankOf(player)===2' Enter:.16 ArrowUp:3.85 \
 'assert=state==="playing"&&player.v>34&&tape.frames.length===0'
