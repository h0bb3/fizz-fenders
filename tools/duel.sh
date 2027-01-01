#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=24 node tools/drive.mjs "$@"; }
# The same CPU attack first hits the player, then gets blocked by a
# physical drift release on the second run. Keep both linked banks.
# One computer driver with a Quake is put behind the player, once the guard of the pop is gone, and throws by
# itself. Not the one the player has just hit. Nobody else is near. The blow is then timed for the bends that follow.
approach=(Enter:.1666666667 ArrowUp:4 ArrowUp+ArrowRight+Space:1.5 ArrowUp+KeyX:.75 ArrowUp:.4166666667
 '=for(const p of cars.slice(1))p.s-=300;Object.assign(cars[2],{s:191,x:player.x+5,v:player.v,item:1,itemWait:0});botReady=0;true'
 ArrowUp:.0833333333 'assert=player.threat?.from===cars[2]&&player.threat.left>1.6&&!cars[2].item' '=player.threat.left=1.43;true')
browser "${approach[@]}" ArrowUp:.5 'assert=player.threat?.from&&!player.threat.from.human&&player.threat.id===1&&!$("incoming").hidden' \
 ArrowUp+ArrowRight+Space:1.5 'assert=player.hitBy===1&&!player.blocked' \
 ArrowUp+ArrowRight+Space:.5 'assert=canLink(player,.36)&&$("charge").classList.contains("linkLeft")' ArrowUp+ArrowLeft+Space:.45 \
 'assert=player.links===1&&player.boost>0&&player.pressure>.58' \
 ArrowUp+ArrowLeft+Space:1.8 ArrowUp+ArrowRight+Space:.44 'assert=player.chain===2' \
 ArrowUp+KeyX:.35 ArrowUp:.9 'assert=player.links===2&&player.driftPops===2&&!player.spin'
browser "${approach[@]}" 'assert=player.threat?.left>1' \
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
# A shared garage has one set of controls per seat. Compare a level,
# straight launch and the initial response to the same tilted drift.
browser Digit3:.18 'assert=!$("pick").querySelector("kbd")&&$("garage").querySelectorAll(".choice").length===6' \
 '=const tagKey=()=>[...$("garage").querySelectorAll(".choice")];tagKey()[5].click();true' :.13 KeyN:.13 \
 'assert=carChoice.slice(0,3).join()==="0,1,2"' Enter:.12 \
 '=const testCars=cars.slice(0,3),levelRoad={f:{y:0},k:0}
 function roll(n){for(let j=0;j<n;j++)for(const p of testCars)human(p,levelRoad,STEP)}
 for(const p of testCars){setPad(p.i,1,{steer:0,gas:1});p.v=44;p.pressure=p.drift=1}
 roll(1);const launch=testCars.map(p=>p.v);roll(145);const peak=testCars.map(p=>p.v)
 for(const p of testCars)setPad(p.i,17,{steer:.65,gas:1})
 roll(24);const bite=testCars.map(p=>p.vx)
 for(const p of testCars)dropPad(p.i)
 JSON.stringify({launch,peak,bite})' \
 'assert=launch[2]>launch[0]+5&&launch[0]>launch[1]+4&&peak[1]>peak[0]+4&&peak[0]>peak[2]+1' \
 'assert=bite[2]>bite[0]+.5&&bite[0]>bite[1]+.5&&testCars.every(p=>p.guard===1.32)' \
 '=reset();countdown=0;botReady=Infinity;for(const p of cars)p.safe=5;player.item=4;true' :.1 \
 'assert=$("range").innerText.includes("BLOCK + BOOST")&&$("range").innerText.includes("NO TARGET")' \
 KeyX:.1 'assert=!player.item&&player.boost&&player.guard>1.3'
