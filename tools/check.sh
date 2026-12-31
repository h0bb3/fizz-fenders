#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export HZ=12
browser() { nice -n 19 node tools/drive.mjs "$@"; }
mkdir -p .work/mount/fizz-fenders
for file in *.js *.css *.ttf index.html pad; do ln -sfn "../../../$file" .work/mount/fizz-fenders/; done
# Mount one directory deep. Use physical key codes throughout.
GAME=fizz-fenders/ ROOT=.work/mount browser 'assert=state==="title"' Enter:.1 ArrowUp:4.0 \
 'assert=player.item===1' ArrowUp+ArrowRight+Space:1.55 'assert=player.pressure===1' \
 ArrowUp+KeyX:.25 'assert=player.boost>0&&player.pulse>0&&cars.filter(c=>c.threat?.from===player).length===1&&!cars.some(c=>c.spin)' ArrowUp:.83 'assert=player.hitCount===1&&cars.filter(c=>c.spin).length===1' \
 Escape:.1 'assert=state==="paused"' :.1 Escape:.1 ArrowUp:150 \
 'assert=player.finish>0&&player.lap===laps&&laps===4' Enter:.1 'assert=time===0&&countdown>0' \
 ArrowUp:2.5 ArrowDown:1 'assert=player.v===0' KeyR:.12 'assert=countdown>1.5'
browser KeyT:.12 'assert=!bottle&&$("course").innerText.includes("BEAT "+formatScore(trialTarget()))' Slash:.1 'assert=state==="help"&&!$("trialTips").hidden&&$("drinkTips").hidden&&$("blockTips").hidden' :.1 Slash:.1 Enter:.1 ArrowUp:3 'assert=$("lap").innerText.includes("LAP 1 / 1 · BEAT ")' ArrowUp:37 'assert=bottle.time<37&&state==="won"' \
 Enter:.1 :2.35 ArrowUp:3.85 'assert=ghost.visible&&ghostS>player.s'
browser Digit4:.1 Enter:.14 ArrowUp+KeyW+KeyI+Numpad8:4.15 \
 'assert=views===4&&cars.every(c=>c.v>25)&&cars[2].item===2' \
 ArrowUp+KeyW+KeyI+Numpad8+KeyO+KeyF+Numpad1:.18 'assert=cars[2].jet>.78&&lookingBack(cars[1])&&lookingBack(cars[3])' \
 ArrowUp+KeyW+KeyI+Numpad8:155 'assert=cars.length===6&&cars.slice(0,4).every(c=>c.finish)&&state===(sortedCars()[0].human?"won":"over")'
# Real touch, gauges, disconnects and mixed seats use the same local game
# server in tools/sofa.sh. Keep this regression suite usable with no installs.
browser '=window.buttons=[];Object.defineProperty(navigator,"getGamepads",{value:()=>[{index:0,connected:true,mapping:"standard",buttons,axes:[0]}]});true' \
 Digit1:.1 '=buttons[0]={pressed:true};true' :.1 'assert=seats===2&&gamepads[1]' \
 Enter:.1 ArrowUp:4 'assert=cars[0].v>25&&cars[1].v>25&&!cars[2].human'
# The gold wake can change hands, but the normal race record belongs
# only to a solo Race win.
browser KeyG:.1 'assert=firstArena<0||zone===firstArena' '=selected=cupIds[0];reset();true' Enter:.1 ArrowUp:4 ArrowUp+ArrowRight+Space:1.55 \
 'assert=chase&&!!holder&&holder!==player&&player.item===1' '=lock=2;true' ArrowUp+KeyX:.3 'assert=holder.threat?.id===1' ArrowUp:.82 \
 'assert=holder===player&&player.kept>0&&player.takes===1' ArrowUp:43 \
 'assert=["over","won"].includes(state)&&time>=44.99&&time<45.01&&best===null' \
 'assert=$("over-detail").querySelectorAll(".result").length===6&&cars.reduce((t,p)=>t+p.takes,0)>3' \
 Enter:.1 'assert=chase&&!holder&&player.kept===0' \
 Escape:.1 KeyQ:.1 KeyG:.1 'assert=state==="title"&&!chase&&!trial'
# A full cup, retrying the second heat and starting over with a clean ledger.
count=$(node -p "require('node:vm').runInNewContext(require('node:fs').readFileSync('tracks.js','utf8')+';circuits.filter(c=>!c.arena).length')")
extra=()
for ((i=3;i<count;i++)); do
 extra+=(Enter:.1 ArrowUp:180 "assert=player.lap===laps&&laps===raceLaps(lengthM)&&zone===cupIds[$i]&&heat===$i&&totals.reduce((a,b)=>a+b)===$((28*(i+1)))&&state!=='playing'")
done
browser KeyP:.1 Enter:.1 ArrowUp:150 'assert=cup&&heat===0&&laps===4&&player.lap===laps&&totals.reduce((a,b)=>a+b)===28' \
 Enter:.1 ArrowUp:4 'assert=zone===cupIds[1]&&player.item===1' KeyR:.12 'assert=heat===1&&totals.reduce((a,b)=>a+b)===28' \
 ArrowUp:158 Enter:.1 ArrowUp:180 'assert=laps===5&&player.lap===laps&&zone===cupIds[2]&&totals.reduce((a,b)=>a+b)===84&&state!=="playing"&&best===null' \
 "${extra[@]}" Enter:.1 'assert=cup&&zone===0&&totals.every(n=>n===0)' Escape:.1 KeyQ:.1 KeyP:.1 'assert=!cup&&laps===4'
# Keep two distinct local records across a real reload. The test profile
# is private to this process and removed after Chromium closes.
HASH=#local browser KeyT:.12 Tab:.12 Enter:.13 ArrowUp:42 'assert=!FIXED_SEED&&bottle&&bottle.splits.length===2' \
 KeyQ:.1 KeyZ:.1 'assert=classId===2&&!bottle' :.1 KeyZ:.1 'assert=classId===0&&!bottle' :.1 KeyZ:.1 'assert=classId===1&&bottle?.id===player.id' \
 Tab:.1 Enter:.1 ArrowUp:42 'assert=bottle!==bottles[1]&&bottle===bottles[2]' reload \
 'assert=bottles[0]===null&&bottles[1]?.time>20&&bottles[2]?.time<37' KeyT:.12 Tab:.12 :.12 Tab:.12 \
 Enter:.12 :2.35 ArrowUp:11.46 'assert=ghost.visible&&ghostS>player.s&&splitTimes.length===1'
# A held first start, a wrong-way slide and a countersteer. A successful
# release retires the first-bend tip for this seat.
browser KeyV:.15 Enter+ArrowUp+ArrowRight:.16 'assert=player.fat&&player.id===0' \
 ArrowUp:3.88 'assert=$("charge").textContent.includes("SPACE")' ArrowUp+ArrowLeft+Space:.75 \
 'assert=$("charge").textContent.includes("RIGHT")' ArrowUp+ArrowRight+Space:1.55 \
 'assert=player.pressure>=.38' ArrowUp:.15 'assert=player.driftPops===1&&player.boost>0' \
 KeyR:.1 ArrowUp:4 'assert=!$("charge").textContent' Escape:.1 Slash:.12 'assert=state==="help"&&!$("drinkTips").hidden&&$("drinkList").children.length===items.length-1&&!$("volumeTips").hidden' \
 ArrowUp:.15 'assert=state==="paused"'
# The fourth live panel must fit a wide TV and stay with the right driver.
browser Digit3:.1 KeyD:.1 Tab:.1 :.1 Tab:.1 Enter:.1 ArrowUp+KeyW+KeyI:4.15 size=1920x810 \
 'assert=views===3&&$("board").childElementCount===7&&cars.every(c=>{const row=$("board").children[c.i+1],b=row.getBoundingClientRect();return b.bottom<=innerHeight&&b.top>innerHeight/2&&+row.style.order===rankOf(c)&&row.querySelector("img").alt===roster[c.id].name})'
# A controller that disappears can finish a trial, but the CPU cannot
# displace the player's saved ghost.
browser '=window.device={index:0,connected:true,mapping:"standard",buttons:[{pressed:true}],axes:[0]};Object.defineProperty(navigator,"getGamepads",{value:()=>[device]});true' \
 :.1 KeyT:.1 Enter:.1 :.2 '=device.connected=false;true' :37 \
 'assert=player.assisted&&state==="over"&&!bottle&&$("over-best").textContent.includes("No ghost")'
# The stream must carry a braking kart across a physical break in the road.
browser KeyZ:.1 :.1 KeyZ:.1 '=selected=circuits.findIndex(c=>c.gap);reset();true' Enter:.16 ArrowUp:3 \
 '=player.s=jumpS-3;player.v=31;true' ArrowDown:1.55 \
 'assert=player.s-jumpS>35&&player.s-jumpS<circuits[zone].gap[1]&&player.air>0&&player.v>30' \
 ArrowDown:2.6 'assert=player.s-jumpS>circuits[zone].gap[1]&&!player.air&&player.v===0'
NO_GL=1 browser 'assert=!renderer&&$("graphicsHelp").offsetHeight>0&&$("graphicsHelp").innerText.includes("WebGL 2")&&!$("title").offsetHeight'
