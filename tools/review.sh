#!/bin/bash
# Keep the driving clock deterministic. Every browser gets fresh local storage.
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=24 node tools/drive.mjs "$@"; }
# Mark the actual rival, follow a change of position, then verify the drink.
browser Enter:.1 ArrowUp:3.3 \
 '=function prepSeal(id){reset();countdown=0;botReady=Infinity;for(const p of cars){p.s=75+p.i*9;p.x=p.i===0?0:p.i===1?-2:4;p.v=42;p.vx=0;p.safe=0}player.item=id;return true}prepSeal(4)' ArrowUp:.12 \
 'assert=drinkTarget(player)===cars[1]&&$("range").innerText.includes("REWIND")&&$("range").innerText.includes("BRAM")&&!$("locks").children[1].hidden&&$("locks").children[1].drink===4' \
 '=cars[1].s=player.s+27;cars[1].x=-4;true' ArrowUp:.12 \
 'assert=drinkTarget(player)===cars[2]&&$("range").innerText.includes("ZING")&&$("locks").mask===4' \
 ArrowUp+KeyX:.12 'assert=cars[2].threat?.from===player&&cars[2].threat.id===4' \
 '=prepSeal(1);warn(cars[2],player,4);true' ArrowUp:.08 'assert=$("range").innerText==="COUNTER NOW"&&$("locks").hidden' \
 '=prepSeal(3)' ArrowUp:.12 'assert=$("range").innerText.includes("INFECT")' \
 '=prepSeal(6);cars[4].guard=2;true' ArrowUp:.12 'assert=$("range").innerText.includes("FREEZE ×5")' \
 ArrowUp+KeyX:.13 ArrowUp:1.13 'assert=player.frozenCount===4&&$("pop").textContent==="FROZE ×4"&&!cars[4].stuck'
# A hit and a changing room full of effects at the line. Save the pose for
# the film, then let the second player race on without stale effects in P1.
browser Digit2:.1 Enter:.1 ArrowUp+KeyW:4 \
 '=Object.assign(player,{s:finishLine-.1,v:42,pulse:.7,spin:.2,hic:2,hop:.1,nextHic:0,strawTime:1,guard:2});true' ArrowUp+KeyW:.6 \
 'assert=player.finish&&state==="playing"&&player.parked&&lineFilm.frames.some(f=>f[0].hic>0)' \
 'assert=!player.pulse&&!player.spin&&!player.hic&&!player.hop&&!player.strawTime&&!player.guard&&$("incoming").hidden&&$("pop").textContent==="FINISHED!"' \
 'assert=resultGap(41.9151,41.5249)==="+0.390 s"&&trialGap(41.5249,41.9151)==="−0.390 s"&&winnerTitle({id:5})==="MO & JO WIN!"' \
 '=Object.assign(player,{finish:41.5249});cars[1].finish=41.9151;true' 'assert=standings().includes("+0.390 s")'
# The lap counter must not make the car next to you intangible.
browser Digit2:.1 KeyG:.1 Enter:.1 ArrowUp+KeyW:3.1 \
 '=const rival=cars[1];function setLap(){reset();countdown=0;botReady=Infinity;for(const p of cars){p.s=10+p.i*6;p.v=35;p.x=p.vx=0}rival.s=lengthM+111;player.s=110;takeCap(rival);lock=0;return true}setLap()' \
 'assert=capGap(player)===1&&chaseSpeed(player,44)===44' \
 '=function pass(lapsDown){
  setLap();player.s=0;rival.s=lapsDown*lengthM+12;lock=1
  const road={k:0,f:{y:0}}
  player.v=player.vehicle.speed*raceClass().pace+(handling===2?seamSpeed(player,road):0)
  const carrierSpeed=player.v-7
  setPad(0,1,{gas:1})
  let near=0
  for(let i=0;i<480;i++){
   human(player,road,STEP)
   if(capTow(player))throw Error("tow beside the carrier")
   if(abs(capGap(player))<7)near++
   player.s+=player.v*STEP;rival.s+=carrierSpeed*STEP
  }
  dropPad(0)
  return near*STEP
 }
 const sameLap=pass(0),lapped=pass(1);setLap();JSON.stringify([sameLap,lapped])' \
 'assert=abs(lapped-2)<.02&&abs(sameLap-lapped)<.02' ArrowUp+KeyW:.09 \
 'assert=holder===player&&player.bump&&player.notice==="YOU TOOK IT!"' \
 '=setLap();rival.s+=18;player.item=1;true' ArrowUp+KeyW:.09 \
 'assert=$("ticker").innerText.includes("STEAL")&&$("range").innerText.includes("STEAL")&&$("locks").mask===2' \
 '=player.item=0;wakes.push({s:player.s+lengthM+1,p:rival,x:player.x,life:1,gold:true});true' ArrowUp+KeyW:.041 \
 'assert=player.surf&&player.follow>0' \
 '=for(const p of cars){p.kept=0;p.takes=0;p.v=32};player.kept=rival.kept=20;holder=cars[3];lock=1;time=chaseLength;chaseStep(STEP);true' :2.2 \
 'assert=hero===1&&sortedCars()[0]===rival&&$("over-detail").querySelector(".result img").alt===roster[rival.id].name&&$("rematch").innerText.toLowerCase().includes("chase again")'
# Simulate a faster tab saving after the slower one has already started.
HASH='#local' browser \
 '=saved.set("best",30);saved.set("best-v3",41);saved.set("clean-lap",{id:2,model:0,time:16,samples:[[90,0,0,0,0,0]]});true' reload \
 'assert=best===null&&!bottle&&saved.get("best-v3")===41&&saved.get("best")===30&&saved.get("clean-lap").time===16' Enter:.1 ArrowUp:4 \
 '=saved.set(recordKey("best",zone),36.5);score=42;endRound(true);true' :.1 \
 'assert=best===36.5&&readBest(zone)===36.5&&saved.get("best-v3")===41' KeyQ:.1 KeyT:.1 Enter:.1 ArrowUp:4 \
 '=saved.set(recordKey("bottle",zone),{id:2,model:0,time:24.83,samples:[[90,0,0,0,0,0]]});time=31;player.s=lengthM-.1;true' ArrowUp:.13 :1.7 \
 'assert=bottle.time===24.83&&readBottle(zone).time===24.83&&$("rematch").innerText.toLowerCase().includes("retry")' \
 Enter:.1 'assert=ghost.userData.warmed' \
 '=window.shaders=renderer.info.programs.length;true' ArrowUp:3.1 \
 'assert=ghost.visible&&renderer.info.programs.length===shaders'
# Browser shortcuts, local phone availability and a real loss of the GPU.
browser 'assert=$("openPhones").disabled&&$("openPhones").textContent==="Play online to join by phone"&&$("openPhones").title.includes("LAN")' Enter:.12 ArrowUp:4.5 \
 '=for(const key of ["ctrlKey","metaKey","altKey"]){const e=new KeyboardEvent("keydown",{code:"KeyR",[key]:true,cancelable:true});if(!window.dispatchEvent(e))throw Error(key)}true' :.1 \
 'assert=time>2&&!countdown' \
 '=const loss=renderer.getContext().getExtension("WEBGL_lose_context");const last=time;const capture=captureBay;window.redrawn=0;captureBay=()=>{redrawn++;capture()};loss.loseContext();true' wait=450 ArrowUp:.45 \
 'assert=graphicsLost&&state==="paused"&&!$("graphicsHelp").hidden&&time===last' \
 '=loss.restoreContext();true' wait=1200 :.15 \
 'assert=!graphicsLost&&redrawn===1&&$("graphicsHelp").hidden&&state==="paused"&&time===last' \
 Escape:.1 ArrowUp:.9 'assert=state==="playing"&&time>last'
# A straggler gets a tow while driving, then loses the extra speed at
# fighting distance. The carrier never sees an instruction to chase itself.
browser Digit4:.1 KeyG:.1 Enter:.14 ArrowUp+KeyW+KeyI+Numpad8:3.3 \
 '=countdown=0;botReady=Infinity;for(const p of cars){p.s=300+p.i*6;p.v=44;p.vx=p.x=0;p.safe=10};player.s=63;holder=null;takeCap(cars[5]);true' \
 ArrowUp+KeyW+KeyI+Numpad8:1.55 \
 'assert=capTow(player)===1&&player.v>73&&$("ticker").textContent.includes("FIZZ TOW")&&holder===cars[5]' \
 'assert=huds.every(h=>[...h("capTable").querySelectorAll("span")].every(el=>el.scrollWidth<=el.clientWidth+1))' .work/tow \
 '=player.s=holder.s-35;true' ArrowUp+KeyW+KeyI+Numpad8:.1 'assert=capTow(player)===0' \
 '=player.s=holder.s-32;takeCap(player);true' ArrowUp+KeyW+KeyI+Numpad8:.12 \
 'assert=holder===player&&capTow(player)===0&&$("ticker").textContent.includes("YOUR CAP")&&!$("ticker").textContent.includes("CATCH")'
# A fractional phone pedal must never slow more than coasting. Compare
# identical starting states on both grades, in a bend and after a pop.
browser Enter:.1 \
 '=function pedalOrder(){
  const p=player
  let tests=0
  for(const vehicle of vehicles)for(const y of [-.3,0,.3])for(const k of [0,.022]){
   const t={k,f:{y}}
   for(const v of [10,vehicle.speed,vehicle.speed+.1,vehicle.peak]){
    let before=-1
    for(const level of [-1,-.1,0,.01,.1,.4,.7,.99,1]){
     Object.assign(p,{vehicle,v,vx:0,turn:0,drift:0,boost:0})
     setPad(0,level<0?2:level?1:0,{gas:max(0,level),brake:max(0,-level)})
     human(p,t,STEP)
     if(!Number.isFinite(p.v)||p.v<before-1e-9)throw Error([vehicle.name,y,k,v,level,before,p.v].join(","))
     before=p.v;tests++
    }
   }
  }
  dropPad(0)
  return tests
 }
 const checks=pedalOrder();reset();checks' 'assert=checks===648'
