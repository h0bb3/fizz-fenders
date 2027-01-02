#!/bin/bash
# Check the default, both comparisons, course reflections and record books.
set -eu
cd "$(dirname "$0")/.."
drive(){ nice -n 19 env HASH="#seed=5&seams=$1" HZ=24 node tools/drive.mjs "${@:2}"; }
# Use the existing #seams=2 book even on a plain visit. Faster times
# from another ruleset must never become the target on a reload.
nice -n 19 env HASH='#local' HZ=24 node tools/drive.mjs \
 'assert=handling===2&&world.userData.seamRoad.parent===world&&recordKey("best",0)==="best-seams2-v4"&&recordKey("bottle",0)==="clean-lap-seams2-v3"' \
 '=saved.set("best-v4",70);saved.set("clean-lap-v3",{id:0,model:0,time:18,samples:[[90,0,0,0,0,0]]});1' reload \
 'assert=!best&&!bottle&&$("newRecords").innerText==="New handling, new records"&&$("newRecords").getBoundingClientRect().bottom<$("pick").getBoundingClientRect().top' \
 KeyT:.1 'assert=trial&&!!$("newRecords")&&!bottle' KeyZ:.1 'assert=classId===2&&!$("newRecords")' \
 '=for(const [suffix,t] of [["",70],["-seams1",71],["-seams2",72],["-class0",90]]){
  saved.set("best"+suffix+"-v4",t)
  saved.set("clean-lap"+suffix+"-v3",{id:0,model:0,time:t/4,samples:[[90,0,0,0,0,0]]})
 };true' reload 'assert=best===72&&bottle.time===18&&!$("newRecords")' \
 KeyG:.1 Slash:.1 'assert=state==="help"&&!$("apexTip").hidden&&!$("liftTip").hidden&&$("apexTip").getClientRects().length&&$("apexTip").previousElementSibling.innerText.includes("Shake it")&&$("apexTip").innerText.includes("CLOSE!")&&$("closeTips").getBoundingClientRect().bottom<=innerHeight' \
 Escape:.1 KeyZ:.1 'assert=classId===2&&handling===2&&best===null&&!bottle&&recordKey("best",1)==="best-1-class2-seams2-v4"' \
 :.1 KeyZ:.1 Slash:.1 'assert=classId===0&&!handling&&$("apexTip").hidden&&!$("apexTip").getClientRects().length&&$("liftTip").hidden' \
 Escape:.1 KeyG:.1 'assert=best===90&&bottle.time===22.5' \
 '=location.hash="seams=3"' reload 'assert=handling===2&&best===72' \
 '=location.hash="seams="' reload 'assert=handling===2&&bottle.time===18' \
 '=location.hash="seams=0"' reload Slash:.1 'assert=!handling&&$("apexTip").hidden&&best===70&&bottle.time===17.5' \
 '=location.hash="seams=1"' reload Slash:.1 'assert=handling===1&&!$("apexTip").hidden&&$("liftTip").hidden&&best===71&&bottle.time===17.75' \
 '=location.hash="seams=2"' reload 'assert=handling===2&&best===72&&bottle.time===18'

drive 0 'assert=!handling&&!seams.length&&!world.userData.seamRoad&&recordKey("best",0)==="best-v4"' \
 Enter:.1 ArrowUp:4.15 ArrowUp+ArrowRight+Space:1.21 \
 'assert=player.s>105&&player.s<117&&player.pressure<1&&!player.seams&&!$("seamHint").textContent'

drive 1 'assert=handling===1&&seams.length===6&&recordKey("bottle",0)==="clean-lap-seams1-v3"' \
 '=const painted=world.userData.seamRoad,original=captureBay
 let attached
 try{captureBay=()=>{attached=painted.parent;throw Error("probe")};captureScenery()}
 catch(e){if(e.message!=="probe")throw e}finally{captureBay=original}
 true' 'assert=attached===null&&painted.parent===world' \
 KeyZ:.1 :.1 KeyZ:.1 'assert=classId===0&&!handling&&!seams.length&&!painted.parent&&$("apexTip").hidden&&recordKey("best",0)==="best-class0-v4"' \
 :.1 KeyZ:.1 'assert=painted.parent===world&&handling===1' Enter:.1 ArrowUp:4.15 \
 ArrowUp+ArrowRight+Space:.47 'assert=player.drift&&!$("seamHint").textContent' \
 ArrowUp+ArrowRight+Space:.74 'assert=player.seams===1&&player.pressure===1&&player.seamGain>.1&&$("charge").textContent.includes("APEX!")&&!$("seamHint").textContent' \
 ArrowUp:.16 'assert=player.driftPops===1&&player.guard>1' \
 Escape:.1 KeyQ:.1 Tab:.1 'assert=!painted.parent&&world.userData.seamRoad.parent===world' \
 '=circuits.every((spec,i)=>{
 selected=i;reset()
 // On a reversal a kart is still crossing the road. Test a centre
 // approach and the inside lane there, and the rail on settled bends.
 const crossing={bay:[428,487,887],mill:[340],marina:[265,697,841]}[spec.scenery]||[]
 return seams.length&&crossing.every(s=>seams.some(a=>a.s===s))&&
  seams.every(a=>track(a.s).k*a.side>.006&&abs(a.x)>=seamRadius&&abs(a.x)+seamRadius<limit&&
  a.s-seamLength/2>10&&a.s+seamLength/2<lengthM-10&&
  spec.drinks.every(s=>abs(a.s-s)>seamLength/2+3)&&
  (a.s+seamLength/2<jumpS-64||a.s-seamLength/2>jumpS)&&
  [-1,1].some(side=>[-seamLength/2,0,seamLength/2].every(d=>[-seamRadius,seamRadius].every(x=>side*(track(a.s+d,a.x+x).p.y+4)>0)))&&
  vehicles.every(v=>{
   const p={turn:a.side,slide:a.side,fat:v.heavy}
   const line=x=>onBubbles(p,0,a.side*x-a.x)===1
   return crossing.includes(a.s)?line(0)&&line(5):line(railLimit(p)-.02)
  })&&
  !(spec.boost||[]).some(([s,e])=>s<a.s+seamLength/2&&e>a.s-seamLength/2)&&
  !(spec.gap&&a.s+seamLength/2>=jumpS&&a.s-seamLength/2<=jumpS+spec.gap[1])&&
  !(spec.midnight&&a.s+seamLength/2>=lengthM-204))
 })||(()=>{throw Error("bad bubble placement or tyre contact")})()' \
 '=selected=0;reset();true' 'assert=painted.parent===world&&world.userData.seamRoad===painted' \
 Digit4:.1 Enter:.1 '=countdown=0;botReady=Infinity
 for(const p of cars.slice(0,4)){
  const sign=p.i===2?-1:1
  Object.assign(p,{s:106,v:44,x:p.i===1?-4:2.5,vx:0,drift:sign,pressure:.42,bump:.5})
  setPad(p.i,p.i===3?1:17,{steer:.65*sign,gas:1})
 };true' :.084 \
 'assert=player.seams===1&&!cars[1].seams&&!cars[2].seams&&!cars[3].seams&&cars[3].touches===1&&player.turn>0&&player.turn<.65' \
 '=const cut=()=>{Object.assign(player,{x:2.5,pressure:.45,drift:1});cutSeam(player);return player.seams}
 player.s=111;const again=cut();player.s+=lengthM;const next=cut();true' \
 'assert=again===1&&next===2&&player.pressure>.88'

# Compare targets on level asphalt, on a climb, on a bank and on a pop.
drive 2 Enter:.1 'assert=handling===2&&recordKey("best",0)==="best-seams2-v4"' \
 '=function steady(k,y,boost){
  reset();setPad(0,1,{steer:0,gas:1})
  Object.assign(player,{v:44,boost})
  for(let i=0;i<120;i++)human(player,{k,f:{y}},STEP)
  return player.v
 }
 const flat=steady(0,0,0),hill=steady(.02,.2,0),corner=steady(.02,0,0),pop=steady(0,0,1)
 true' 'assert=abs(flat-48.7)<.001&&hill>corner&&corner<46.3&&pop===65' \
 '=reset();setPad(0,1,{steer:.65,gas:1});Object.assign(player,{turn:.65,v:48,vx:4})
 const bend=k=>{time+=STEP;human(player,{k,f:{y:0}},STEP)}
 bend(.011);setPad(0,1,{steer:0,gas:1});bend(0);true' \
 'assert=player.carry>0&&abs(player.carryUntil-time-.30)<.001' \
 '=const released=player.carry;for(let i=0;i<37;i++)bend(0);true' \
 'assert=time>player.carryUntil&&player.vx<released*.6' \
 '=player.carry=4;player.carryUntil=time+.3;setPad(0,1,{steer:-.65,gas:1});bend(0);true' \
 'assert=!player.carry&&player.turn<0' \
 '=player.carry=4;player.carryUntil=time+.3;setPad(0,2,{steer:0,brake:.6});bend(0);true' \
 'assert=!player.carry&&player.braking'

# The field and a seat taken over by the computer both gain 2 m/s in Full Fizz Race and Cup.
# Run the takeover through tickCar so the test also checks who is at the wheel.
drive 2 Enter:.1 '=function gains(mode,takeover){
  selectMode(mode)
  const p=takeover?player:cars[1]
  p.autopilot=takeover
  return [0,1,2].map(level=>{
   classId=level
   const speeds=[0,1,2].map(rules=>{
    handling=rules
    Object.assign(p,{v:43,next:9,assisted:false})
    // Same stretch of road, level with P1, with no drinks, boosts or wakes.
    for(let i=0;i<120;i++){
     p.s=-12;p.x=p.vx=0
     tickCar(p,STEP)
    }
    if(takeover&&!(p.human&&p.assisted&&!p.part))throw Error("no CPU takeover")
    return p.v
   })
   return speeds.slice(1).map(v=>+(v-speeds[0]).toFixed(3)).join()
  }).join(" ")
 }
 const field=[0,1,2,3].map(id=>gains(id,false))
 const taken=[0,1,2,3].map(id=>gains(id,true))
 const lift="0,0 0,2 0,0",stock="0,0 0,0 0,0"
 JSON.stringify({field,taken})' \
 'assert=field.join()===[lift,lift,stock,stock].join()&&taken.join()===field.join()'

# A full can crossing on the outside tyres banks time. Countersteer must be held.
drive 2 KeyT:.1 Enter:.1 ArrowUp:3.85 ArrowUp+ArrowRight+Space:1.46 \
 'assert=player.pressure===1&&!player.seams&&!$("seamHint").textContent' \
 ArrowUp+ArrowRight+Space:.18 \
 'assert=player.x>4.25&&player.seams===1&&player.seamExtra>.30&&$("charge").textContent==="APEX! LONG POP"' \
 '=driftGauge(player,$("charge"),"HOLD DRIFT","");true' \
 'assert=$("charge").textContent==="HOLD DRIFT"&&getComputedStyle($("charge"),"::before").content.includes("LONG POP")' \
 ArrowUp:.12 'assert=!$("charge").classList.contains("longPop")&&player.boost>1.45&&!player.seamExtra&&seamSpeed(player,track(player.s))===2.4' \
 '=Object.assign(player,{s:321,x:0,v:45,vx:0,drift:1,loaded:true,pressure:1,boost:0});true' \
 ArrowUp+ArrowRight+Space:.042 'assert=$("charge").textContent==="HOLD LEFT TO LINK"' \
 ArrowUp+ArrowLeft+Space:.17 'assert=!player.links' ArrowUp+ArrowLeft+Space:.125 'assert=player.links===1' \
 '=const tyre=(x,fat=false)=>onBubbles({turn:0,slide:0,fat},0,x)
 const edgeOK=tyre(3.09)===1&&tyre(-3.11)===-1&&tyre(3.28,true)===1&&tyre(4)===0
 function glance(side,delay=0){
  reset()
  Object.assign(player,{s:289,x:7.45,v:164/3.6,vx:8,drift:1,pressure:.42,boost:.6})
  cutSeam(player);time+=delay
  player.x=side*limit;player.vx=side*8;hitWall(player)
  return [player.v*3.6,player.pressure,player.boost,player.scrape,player.softSide,player.vx*side]
 }
 const outer=glance(-1),late=glance(1,.4),brush=glance(1)
 time+=.15;player.wall=0;player.vx=8;hitWall(player)
 const second=player.v*3.6
 JSON.stringify([brush,outer,late,second])' \
 'assert=edgeOK&&abs(brush[0]-164)<.001&&brush[1]>.85&&brush[2]===.6&&!brush[3]&&!brush[4]&&brush[5]<0&&outer[0]<125&&late[0]===outer[0]&&second<125'

# A plain crossing prompts twice at most. A warning or shout gets priority.
drive 2 KeyT:.1 Enter:.1 ArrowUp:4.08 ArrowUp+ArrowRight:.55 \
 'assert=$("seamHint").textContent==="DRIFT ON BUBBLES"&&!$("charge").textContent' \
 ArrowUp:1.04 'assert=player.touches===1&&!player.seams&&$("seamHint").textContent==="DRIFT HERE!"' \
 '=const prompt=()=>seamHint(player,huds[0])
 player.threat={};const warning=prompt();player.threat=null
 $("pop").textContent="SURF!";const shout=prompt();$("pop").textContent=""
 player.seams=2;const learnedNow=prompt();player.seams=0;true' \
 'assert=!warning&&!shout&&!learnedNow&&!prompt()' \
 '=Object.assign(player,{s:112,x:seams[0].x-3.75,drift:1,turn:1,slide:1,pressure:.7});cutSeam(player);true' \
 'assert=!player.seams&&prompt()==="CLOSE!"' \
 '=player.pressure=1;const goldMiss=prompt();driftGauge(player,$("charge"),"",goldMiss);true' \
 'assert=!goldMiss&&$("charge").textContent.includes("RELEASE")'

# Count each approach once, even across a frame, a rewind and a lap boundary.
drive 2 KeyT:.1 Enter:.1 ArrowUp:2.5 '=Object.assign(player,{v:44,x:0})
 const approach=i=>{
  player.s=seams[i%seams.length].s-30+Math.floor(i/seams.length)*lengthM
  return seamHint(player,huds[0])
 }
 const prompts=[0,0,1,2,1,3,4,5,5,6,7].map(approach)
 JSON.stringify(prompts)' \
 'assert=prompts.join("|")===[1,1,1,1,0,1,1,1,1,0,0].map(n=>n?"DRIFT ON BUBBLES":"").join("|")'
