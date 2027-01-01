#!/bin/bash
# Brush, ride and leave the same rail. Then change which seat is behind
# the lens. Test the real camera with an incoming straw in the same lane.
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=12 node tools/drive.mjs "$@"; }
browser KeyZ:.1 :.1 KeyZ:.1 KeyP:.1 Enter:.12 ArrowUp:175 \
 'assert=classId===0&&rankOf(player)===6&&player.finish&&player.driftPops===0'
browser ArrowLeft:.13 Enter:.13 ArrowUp:4.08 \
 '=const nearCar=cars[1];function park(s,x){nearCar.s=player.s+s;nearCar.x=player.x+x;nearCar.v=player.v;nearCar.vx=0;nearCar.bump=1;return true}park(-3.2,.3)' ArrowUp:.083 \
 'assert=!nearCar.obj.visible&&player.obj.visible' \
 '=park(-8.9,.4);nearCar.straw=player;nearCar.strawTime=.93;true' ArrowUp:.083 \
 'assert=!nearCar.obj.visible&&nearCar.fx.straw.tube.visible&&nearCar.fx.straw.tube.material.transparent' \
 '=park(1.7,3.8)' ArrowUp:.083 'assert=nearCar.obj.visible' \
 '=park(3.2,.3)' ArrowUp+KeyC:.083 'assert=!nearCar.obj.visible&&player.obj.visible' \
 '=player.x=limit;player.vx=1.2;player.wall=0;const cruising=player.v;hitWall(player);true' \
 'assert=player.v>cruising*.97' \
 '=player.s=104;player.x=-limit;player.v=45;player.vx=-6;player.wall=player.drift=player.pressure=player.boost=player.surf=player.spin=0;hitWall(player);window.struck=player.v;player.vx=-6;hitWall(player);true' \
 'assert=player.v===struck&&struck<43&&player.vx>8' ArrowUp:.083 'assert=player.x>-limit+.7&&player.v>struck-2.5&&player.wall' \
 ArrowUp+ArrowRight+Space:.167 'assert=player.x>-limit+1.6&&!player.scrape&&!player.wall&&player.pressure>.04&&player.drift===1'
# Two brief taps charge gold. The release instruction must be there at gold. Nobody is near, since a bump
# costs charge, and the line runs outside the pink bubbles.
firstGold(){
 browser Enter:.1 '=for(const p of cars.slice(1))p.s-=300;player.x=-2;true' ArrowUp:4 'assert=$("charge").textContent.includes("HOLD SPACE · TAP")' \
  ArrowUp+ArrowRight+Space:.47 ArrowUp+Space:.52 'assert=$("charge").textContent.includes("GOLD")' \
  ArrowUp+ArrowRight+Space:.24 ArrowUp+Space:.41 "$@" \
  'assert=player.pressure===1&&player.kart.body.scale.x>1.05&&$("charge").textContent.includes("RELEASE")' \
  ArrowUp:.35 'assert=player.boost>0&&player.driftPops===1'
}
HASH='#seed=5&seams=0' firstGold
firstGold 'assert=player.pressure===1&&player.kart.body.scale.x>1.05&&$("charge").textContent.includes("RELEASE")&&!player.seams' ArrowUp+Space:.33
# Four cameras disagree about who's in front, but agree on scores.
browser Digit4:.1 KeyG:.1 Enter:.13 ArrowUp+KeyW+KeyI+Numpad8:4.15 \
 '=cars[0].s=90;cars[1].s=105;cars[0].x=-1;cars[1].x=2;takeCap(cars[1]);player.kept=8;true' \
 ArrowUp+KeyW+KeyI+Numpad8:.16 \
 'assert=huds.every(h=>h("capTable").children.length===7&&h("capTable").children[1].style.order==="1"&&h("capTable").children[2].classList.contains("carrier")&&h("leftHUD").hidden)' \
 'assert=!huds[0]("rivals").children[1].hidden&&huds[0]("rivals").children[1].innerText==="P2"&&huds[1]("rivals").children[1].hidden' \
 'assert=huds[1]("ticker").textContent.includes("YOUR CAP")&&huds[0]("ticker").textContent.includes("STEAL")'
# Force a hit on either side of Highpour just as the kart leaves the lip.
# The wings absorb the rebound, but a deliberate cut still crosses lanes.
browser Tab:.1 :.1 Tab:.1 :.1 Tab:.1 KeyT:.1 Enter:.12 ArrowUp:3 \
 'assert=zone===3&&trial' \
 '=function atLip(side){reset();countdown=0;Object.assign(player,{s:jumpS-.6,x:side*(limit-.01),v:45,vx:side*8});return true}atLip(1)' ArrowUp:.083 \
 'assert=player.air&&player.wall&&!player.scrape&&Math.abs(player.vx)<.1&&player.x>7.5' \
 ArrowUp:2.5 'assert=!player.air&&player.s>jumpS+circuits[zone].gap[1]' \
 '=atLip(-1)' ArrowUp:.083 'assert=player.air&&player.wall&&!player.scrape&&Math.abs(player.vx)<.1&&player.x< -7.5' \
 ArrowUp+ArrowRight:.42 'assert=player.x> -5&&!player.wall' \
 '=atLip(-1);player.s=jumpS-4;true' ArrowUp:.083 ArrowUp+ArrowRight:.167 \
 'assert=player.air&&!player.wall&&player.vx>8&&player.x> -6'
# P3 projects onto P4's lap box. Keep its label off the text but
# show it again immediately when the kart is clear.
browser Digit4:.1 Enter:.1 ArrowUp:3 \
 '=function badge(){
  const view=huds[3],box=view("hud").getBoundingClientRect(),lap=view("lap").getBoundingClientRect()
  const label=view("rivals").children[2],anchor=markerAnchor
  cars[2].obj.visible=true
  let x=(lap.left+lap.width/2-box.left)/box.width,y=(lap.top+lap.height/2-box.top)/box.height
  markerAnchor=o=>o.i===2?{x:2*x-1,y:1-2*y,z:0}:{z:2}
  seatMarkers(cars[3],cams[3],true)
  const hidden=label.hidden
  x=y=.5;seatMarkers(cars[3],cams[3],true)
  markerAnchor=anchor
  return hidden&&!label.hidden
 };true' 'assert=badge()' size=1920x810 'assert=badge()' \
 Escape:.1 KeyQ:.1 KeyP:.1 Enter:.1 ArrowUp:3 'assert=cup&&badge()'
