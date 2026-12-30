#!/bin/bash
# Keep the experimental line separate from the stock physics, course
# reflections and record books. All trials use the normal browser harness.
set -eu
cd "$(dirname "$0")/.."
drive(){ nice -n 19 env HASH="#seed=5&seams=$1" HZ=24 node tools/drive.mjs "${@:2}"; }
drive 0 'assert=!handling&&!seams.length&&!world.userData.seamRoad&&recordKey("best",0)==="best"' \
 Enter:.1 ArrowUp:4.15 ArrowUp+ArrowRight+Space:1.21 \
 'assert=player.s>105&&player.s<117&&player.pressure<1&&!player.seams&&!$("seamHint").textContent'

drive 1 'assert=handling===1&&seams.length===6&&recordKey("bottle",0)==="clean-lap-seams1"' \
 '=const painted=world.userData.seamRoad;true' \
 KeyZ:.1 :.1 KeyZ:.1 'assert=classId===0&&!handling&&!seams.length&&!painted.parent&&$("apexTip").hidden&&recordKey("best",0)==="best-class0"' \
 :.1 KeyZ:.1 'assert=painted.parent===world&&handling===1' Enter:.1 ArrowUp:4.15 \
 ArrowUp+ArrowRight+Space:.47 'assert=$("seamHint").textContent.includes("DRIFT")' \
 ArrowUp+ArrowRight+Space:.74 'assert=player.seams===1&&player.pressure===1&&player.seamGain>.1&&$("seamHint").textContent.includes("APEX!")' \
 ArrowUp:.16 'assert=player.driftPops===1&&player.guard>1' \
 Escape:.1 KeyQ:.1 Tab:.1 'assert=!painted.parent&&world.userData.seamRoad.parent===world' \
 '=circuits.every((spec,i)=>{
 selected=i;reset()
 return seams.length&&seams.every(a=>track(a.s).k*a.side>.006&&abs(a.x)+seamRadius<limit&&
  !(spec.boost||[]).some(([s,e])=>s<a.s+seamLength/2&&e>a.s-seamLength/2)&&
  !(spec.gap&&a.s+seamLength/2>=jumpS&&a.s-seamLength/2<=jumpS+spec.gap[1])&&
  !(spec.midnight&&a.s+seamLength/2>=lengthM-204))
 })||(()=>{throw Error("seam on gap, paint or wrong bank")})()' \
 '=selected=0;reset();true' 'assert=painted.parent===world&&world.userData.seamRoad===painted' \
 Digit4:.1 Enter:.1 '=countdown=0;botReady=Infinity
 for(const p of cars.slice(0,4)){
  const sign=p.i===2?-1:1
  Object.assign(p,{s:106,v:44,x:p.i===1?-4:2.5,vx:0,drift:sign,pressure:.42,bump:.5})
  setPad(p.i,p.i===3?1:17,{steer:.65*sign,gas:1})
 };true' :.084 \
 'assert=player.seams===1&&!cars[1].seams&&!cars[2].seams&&!cars[3].seams&&player.turn>0&&player.turn<.65' \
 '=const cut=()=>{Object.assign(player,{x:2.5,pressure:.45,drift:1});cutSeam(player);return player.seams}
 player.s=111;const again=cut();player.s+=lengthM;const next=cut();true' \
 'assert=again===1&&next===2&&player.pressure>.88'

# Compare targets on level asphalt, on a climb, on a bank and on a pop.
drive 2 Enter:.1 'assert=handling===2&&recordKey("best",0)==="best-seams2"' \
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
