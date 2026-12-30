#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export HZ=12
browser() { nice -n 19 node tools/drive.mjs "$@"; }
mkdir -p .work/mount/fizz-fenders
for file in *.js *.css *.ttf index.html; do ln -sfn "../../../$file" .work/mount/fizz-fenders/; done
# Mount one directory deep. Use physical key codes throughout.
GAME=fizz-fenders/ ROOT=.work/mount browser 'assert=state==="title"' Enter:.1 ArrowUp:4.0 \
 'assert=player.item===1' ArrowUp+ArrowRight+Space:1.55 'assert=player.pressure===1' \
 ArrowUp+KeyX:.25 'assert=player.boost>0&&player.pulse>0&&cars.some(c=>c.spin)' \
 Escape:.1 'assert=state==="paused"' :.1 Escape:.1 ArrowUp:53 \
 'assert=player.finish>0&&player.lap===2' Enter:.1 'assert=time===0&&countdown>0' \
 ArrowUp:2.5 ArrowDown:1 'assert=player.v===0' KeyR:.12 'assert=countdown>1.5'
browser KeyT:.12 Enter:.1 ArrowUp:29 'assert=bottle.time<28&&state==="won"' \
 Enter:.1 :2.35 ArrowUp:3.85 'assert=ghost.visible&&ghostS>player.s'
browser Digit4:.1 Enter:.14 ArrowUp+KeyW+KeyI+Numpad8:4.15 \
 'assert=views===4&&cars.every(c=>c.v>25)&&cars[2].item===2' \
 ArrowUp+KeyW+KeyI+Numpad8+KeyO+KeyF+Numpad1:.18 'assert=cars[2].jet>1.46&&lookingBack(cars[1])&&lookingBack(cars[3])' \
 ArrowUp+KeyW+KeyI+Numpad8:52 'assert=cars.every(c=>c.finish)&&state==="won"'
# The phone is a second page inside the same browser. Go through the LAN
# server on loopback, including the gauges sent back by the game.
RELAY=1 browser wait=300 \
 '=const pad=document.createElement("iframe");pad.src=$("joinURL").textContent;pad.style.cssText="position:fixed;top:0;left:0;width:844px;height:390px;border:0;z-index:8";document.body.appendChild(pad);pad.src' wait=350 'touch=[[293,220]]' 'touch=[]' wait=250 \
 '=const remote=pad.contentDocument;true' 'touch=[[801,32]]' 'touch=[]' :0.15 \
 'assert=state==="playing"' :3.98 wait=300 \
 'assert=player.v>40&&remote.getElementById("drink").innerText.includes("Cap Quake")' 'touch=[[300,283],[602,298]]' :1.55 wait=250 \
 'assert=player.pressure===1&&remote.getElementById("pressure").innerText==="POP NOW!"' 'touch=[]' :.29 \
 'assert=player.boost>.9' 'touch=[[511,140]]' :.24 'touch=[]' \
 'assert=player.pulse>0' 'touch=[[619,32]]' \
 'assert=lookingBack(player)' 'touch=[]' 'touch=[[125,133]]' 'touch=[]' 'touch=[[116,306],[743,144]]' \
 'assert=phone[0]===5' 'slide=[[313,295],[674,284]]' \
 'assert=phone[0]===25' 'slide=[[300,135],[518,125]]' \
 'assert=phone[0]===25' 'touch=[]' \
 'assert=phone[0]===0' \
 '=const second=pad.cloneNode();second.style.top="470px";document.body.append(second);true' wait=350 'touch=[[293,690]]' 'touch=[]' \
 'assert=second.contentDocument.getElementById("prompt").textContent.startsWith("Taken")' 'touch=[[381,690]]' 'touch=[]' wait=250 \
 'assert=seats===1&&phone[1]===1' 'touch=[[288,763],[755,770]]' \
 'assert=phone[1]===25' '=second.remove()' :1.2 wait=310 \
 'assert=phone[1]===0'
# The gold wake can change hands, but the normal race record belongs
# only to a two-lap solo win.
browser KeyG:.1 Enter:.1 ArrowUp:4 ArrowUp+ArrowRight+Space:1.55 \
 'assert=chase&&!!holder&&holder!==player&&player.item===1' ArrowUp+KeyX:.3 \
 'assert=holder===player&&player.kept>0&&player.takes===1' ArrowUp:43 \
 'assert=["over","won"].includes(state)&&time>=44.99&&time<45.01&&best===null' \
 'assert=$("over-detail").querySelectorAll(".result").length===4&&cars.reduce((t,p)=>t+p.takes,0)>3' \
 Enter:.1 'assert=chase&&!holder&&player.kept===0' \
 Escape:.1 KeyQ:.1 KeyG:.1 'assert=state==="title"&&!chase&&!trial'
# A full cup, retrying the second sprint and starting over with a clean ledger.
count=$(node -p "require('node:vm').runInNewContext(require('node:fs').readFileSync('tracks.js','utf8')+';circuits.length')")
extra=()
for ((i=3;i<count;i++)); do
 extra+=(Enter:.1 ArrowUp:45 "assert=zone===$i&&heat===$i&&totals.reduce((a,b)=>a+b)===$((14*(i+1)))&&state!=='playing'")
done
browser KeyP:.1 Enter:.1 ArrowUp:31 'assert=cup&&heat===0&&laps===1&&totals.reduce((a,b)=>a+b)===14' \
 Enter:.1 ArrowUp:4 'assert=zone===1&&player.item===1' KeyR:.12 'assert=heat===1&&totals.reduce((a,b)=>a+b)===14' \
 ArrowUp:32 Enter:.1 ArrowUp:31 'assert=zone===2&&totals.reduce((a,b)=>a+b)===42&&state!=="playing"&&best===null' \
 "${extra[@]}" Enter:.1 'assert=cup&&zone===0&&totals.every(n=>n===0)' Escape:.1 KeyQ:.1 KeyP:.1 'assert=!cup&&laps===2'
# Keep two distinct local records across a real reload. The test profile
# is private to this process and removed after Chromium closes.
HASH=#local browser KeyT:.12 Tab:.12 Enter:.13 ArrowUp:31 'assert=!FIXED_SEED&&bottle&&bottle.splits.length===2' \
 KeyQ:.1 Tab:.1 Enter:.1 ArrowUp:30 'assert=bottle!==bottles[1]&&bottle===bottles[2]' reload \
 'assert=bottles[0]===null&&bottles[1]?.time>25&&bottles[2]?.time<25' KeyT:.12 Tab:.12 :.12 Tab:.12 \
 Enter:.12 :2.35 ArrowUp:9.46 'assert=ghost.visible&&ghostS>player.s&&splitTimes.length===1'
# A held first start, a wrong-way slide and a countersteer. A successful
# release retires the first-bend tip for this seat.
browser KeyV:.15 Enter+ArrowUp+ArrowRight:.16 'assert=player.fat&&player.id===0' \
 ArrowUp:3.88 'assert=$("charge").textContent.includes("SPACE")' ArrowUp+ArrowLeft+Space:.75 \
 'assert=$("charge").textContent.includes("RIGHT")' ArrowUp+ArrowRight+Space:1.55 \
 'assert=player.pressure>=.38' ArrowUp:.15 'assert=player.driftPops===1&&player.boost>0' \
 KeyR:.1 ArrowUp:4 'assert=!$("charge").textContent' Escape:.1 Slash:.12 'assert=state==="help"' \
 ArrowUp:.15 'assert=state==="paused"'
# The fourth live panel must fit a wide TV and stay with the right driver.
browser Digit3:.1 KeyD:.1 Tab:.1 :.1 Tab:.1 Enter:.1 ArrowUp+KeyW+KeyI:4.15 size=1920x810 \
 'assert=views===3&&$("board").childElementCount===5&&cars.every(c=>{const row=$("board").children[c.i+1],b=row.getBoundingClientRect();return b.bottom<=innerHeight&&b.top>innerHeight/2&&+row.style.order===rankOf(c)&&row.querySelector("img").alt===roster[c.id].name})'
