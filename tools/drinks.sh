#!/bin/bash
# Keep the real 120 Hz collision, input, sound and HUD paths. Stage two seats
# with known gaps so each can be caught, countered, dodged and passed on.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env HZ=24 node tools/drive.mjs Digit2:.13 Enter:.13 ArrowUp+KeyW:3.3 \
 '=const victim=cars[1];function serve(id,gap=17){
 reset();countdown=0;botReady=Infinity
 for(const p of cars){p.s=40-p.i*15;p.x=p.vx=0;p.v=44;p.safe=p.i>1?10:0}
 player.s=72;victim.s=72+gap;player.item=id
 return true
 };serve(1)' ArrowUp+KeyW+KeyX:.35 \
 'assert=victim.threat.id===1&&!victim.spin&&player.pulse&&!player.item' \
 ArrowUp+KeyW:.7 'assert=victim.spin&&player.hitCount===1' \
 '=serve(3);victim.item=7;true' ArrowUp+KeyW+KeyX:.25 ArrowUp+KeyW+KeyE:.16 \
 'assert=victim.blocked===1&&!victim.threat&&victim.deflect&&player.drag&&!victim.item' \
 'assert=$("incoming").innerText.includes("P2 SLOWED YOU")&&huds[1]("incoming").innerText.includes("P1 SLOWED")&&$("incoming").innerText.includes("FLIP TOP")' \
 '=serve(4);victim.item=1;true' ArrowUp+KeyW+KeyX:.29 ArrowUp+KeyW+KeyE:.22 \
 'assert=victim.blocked===1&&!victim.threat&&!victim.item&&victim.pulse>0' \
 '=serve(3)' ArrowUp+KeyW+KeyX:.13 ArrowUp+KeyW:1.32 \
 'assert=victim.hic&&victim.hiccups&&victim.fx.foam.visible' \
 '=player.s=victim.s;player.x=victim.x;true' ArrowUp+KeyW:.12 \
 'assert=player.hic&&!victim.hic&&victim.passes===1&&$("incoming").innerText.includes("BUMP")' \
 '=serve(4)' ArrowUp+KeyW+KeyX:1.17 \
 '=const before=victim.s,history=victim.history.map(o=>o.s);true' ArrowUp+KeyW:.16 \
 'assert=victim.rewind&&before>victim.s+4&&history.includes(victim.s)&&victim.highest>before' \
 ArrowUp+KeyW:.42 'assert=!victim.rewind&&victim.s>before' \
 '=serve(4,-25)' ArrowUp+KeyW+KeyX:.2 'assert=!player.item&&player.guard&&player.boost&&!victim.threat' \
 '=serve(5)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.29 \
 'assert=player.fx.straw.tube.visible&&player.straw===victim&&victim.threat.id===5' \
 ArrowUp+KeyW:.91 'assert=victim.drag&&player.boost&&player.strawTime>0' \
 '=serve(5,-16)' ArrowUp+KeyW+KeyX:.16 'assert=player.strawTime&&!player.straw&&player.guard&&player.boost' \
 '=serve(2)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.87 'assert=player.jet&&victim.drag&&player.hitCount===1' \
 '=serve(2)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX+KeyD:.87 'assert=player.jet&&!victim.drag&&!player.hitCount' \
 '=serve(2,-16)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.22 'assert=!!player.aim&&player.jet' \
 '=player.x=player.aim.x;true' ArrowUp+KeyW:.55 'assert=!player.aim&&player.jet>.55' \
 '=serve(6);victim.item=3;for(const p of cars)p.safe=0;true' ArrowUp+KeyW+KeyX:1.21 \
 'assert=victim.stuck&&huds[1]("hud").dataset.effect==="still"&&victim.kart.still.value&&!player.kart.still.value&&huds[1]("pop").textContent==="FROZEN!"&&!player.stuck' \
 '=const stop=victim.s;true' ArrowUp+KeyW:.14 'assert=victim.s===stop' ArrowUp+KeyW+KeyE:.14 \
 'assert=!victim.stuck&&!victim.kart.still.value&&victim.s>stop&&victim.item===3&&victim.served===0' \
 '=player.item=6;true' ArrowUp+KeyW+KeyX:.13 'assert=player.bubble&&!player.item&&!victim.threat' \
 '=serve(6);victim.stuck=.04;true' ArrowUp+KeyW:.17 '=victim.item=3;true' ArrowUp+KeyW+KeyE:.1 \
 'assert=!victim.stuck&&victim.item===3&&!victim.served&&victim.thaw>0' ArrowUp+KeyW:.24 ArrowUp+KeyW+KeyE:.1 \
 'assert=!victim.item&&victim.served===1' \
 '=serve(1);const rack=drinks.find(d=>d.item===6);true' \
 'assert=flavor(victim,rack)===7&&flavor(cars[5],rack)===6&&flavor(player,rack)!==6' \
 '=const brush=v=>{const car={...player,vx:v,x:limit,v:50};hitWall(car);return car.v};true' \
 'assert=brush(.4)>49&&brush(7)<43'
# The centre can on the first rack is in sight before a driver crosses
# the line. Follow its menus through five laps, both on screen and in hand.
nice -n 19 env HZ=12 node tools/drive.mjs Tab:.1 :.1 Tab:.1 Enter:.1 ArrowUp:3 \
 'assert=laps===5&&zone===2' \
 '=function checkRack(){
  const d=drinks[1],ids=[]
  for(let n=1;n<=laps;n++){
   const line=(n-1)*lengthM
   player.lap=Math.max(1,n-1);player.s=line-8
   for(const p of cars.slice(1))p.s=line+100
   d.reset=0;player.item=0
   showDrinks(player,true,1,camera)
   if(!d.base.visible)return false
   player.lap=n;player.s=line+d.s;player.x=d.x
   collectDrink(player)
   if(!player.item||d.display!==player.item)return false
   ids.push(player.item)
  }
  player.s=finishLine-8;d.reset=0
  showDrinks(player,true,1,camera)
  return !d.base.visible&&ids.join()==="1,3,2,4,2"
 };true' 'assert=checkRack()' \
 '=player.s=4*lengthM+tabS-21;player.air=.88;player.highest=player.s;player.x=tabLane(player);player.v=50;true' ArrowUp:.083 \
 'assert=tabLane(player)===tabLane({lap:1})&&tabs[0].visible&&!tabs[1].visible' ArrowUp:.55 'assert=player.tabs===1'
# The drink in the hand. It pops up with the pocket, leaves with a throw, and nothing else throws it: not a
# new round, not a CPU that uses another one than it held. It never turns inside out on its way.
nice -n 19 env HZ=60 node tools/drive.mjs size=1440x900 Digit4:.13 Enter:.13 ArrowUp:3.3 \
 '=const holds=p=>p.kart.pilot.toon.holds,still=()=>{for(const p of cars){p.item=0;p.x=p.vx=0;p.safe=10;p.s=200-p.i*24}return true
 },turned=p=>p.kart.pilot.toon.uniforms.bones.value[28].determinant()<0;botReady=Infinity;still();player.item=6;true' ArrowUp:.3 \
 'assert=holds(player)===6&&$("pocket").className==="big"&&!holds(cars[1])' '=reset();true' :.017 \
 'assert=countdown>0&&!holds(player)&&!$("pocket").innerHTML' :.1 'assert=!holds(player)' :2 \
 '=countdown=0;still();player.item=2;true' ArrowUp:.3 'assert=holds(player)===2' \
 '=window.wrong=0;window.seen=0;const play=player.kart.pilot.toon.update;player.kart.pilot.toon.update=(...a)=>{play(...a);seen+=holds(player)===2;wrong+=turned(player)};true' \
 ArrowUp+KeyX:.4 'assert=!player.item&&seen>3&&!wrong&&!holds(player)' '=player.kart.pilot.toon.update=play;true' \
 '=const swap=(id,ready,ahead)=>{still();const p=cars[4];p.s=ahead?230:190.5;p.x=ahead?-5:0;if(!ahead)for(const o of cars)if(o!==p)o.s=205+o.i*9;p.item=id;p.itemWait=9;botReady=Infinity;freezeReady=ready;return p},robot=swap(6,Infinity,false);true' \
 :.3 'assert=holds(robot)===6&&rankOf(robot)>2' '=robot.itemWait=0;botReady=0;true' :.034 'assert=!robot.item&&robot.usedDrink===5&&holds(robot)===5' \
 '=swap(6,0,true);true' :.5 'assert=holds(robot)===6&&rankOf(robot)<3' '=robot.itemWait=0;botReady=0;true' :.034 'assert=!robot.item&&robot.usedDrink===5&&holds(robot)===5' \
 '=botReady=Infinity;const under=()=>{const box=huds[2]("locks"),pin=box.children[3]?.getBoundingClientRect()??{width:0},hides=[huds[2]("pocket"),huds[2]("range")].map(e=>e.getBoundingClientRect());return pin.width>0&&hides.some(b=>pin.left<b.right&&pin.right>b.left&&pin.top<b.bottom&&pin.bottom>b.top)};
 window.hidden=window.shown=0;true' \
 '=const sweep=(gap,x)=>{still();const p=cars[2],o=cars[3];p.s=300;p.v=o.v=0;p.item=3;o.s=300+gap;o.x=x;o.safe=0;return true};true' \
 '=sweep(8,2)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(8,5)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(8,8)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(12,2)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(12,5)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(12,8)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(18,2)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(18,5)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(18,8)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(26,2)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(26,5)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 '=sweep(26,8)' :.05 '=hidden+=under();shown+=huds[2]("locks").children[3]?.hidden===false;true' \
 'assert=shown>2&&!hidden'
# The first look, printed seals and no drink in the hand, is one switch away.
nice -n 19 env HZ=24 HASH='#seed=5&drinks=0' node tools/drive.mjs Enter:.13 ArrowUp:3.3 '=botReady=Infinity;player.item=6;true' ArrowUp:.3 \
 'assert=!bigDrinks&&!player.kart.pilot.toon.holds&&$("pocket").className==="drink6"'
