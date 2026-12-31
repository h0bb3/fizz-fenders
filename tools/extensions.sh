#!/bin/bash
# Add one throwaway copy of each entry to an isolated local site. Check that
# extending the catalog leaves competitors, cameras and lap counts intact.
set -eu
cd "$(dirname "$0")/.."
site=.work/extra
mkdir -p "$site"
mkdir -p "$site/pad"
cp pad/lobby.css pad/config.js "$site/pad/"
cp *.js *.css *.ttf index.html "$site/"
echo 'circuits.push({...circuits[0],name:"Pit",arena:true},{...circuits[0],name:"Extra",glide:2.6,tab:76,boost:[[55,75]]})' >> "$site/tracks.js"
echo 'roster.push({...roster[0],name:"Extra",number:"15"})' >> "$site/roster.js"
echo 'vehicles.push({...vehicles[1],name:"Extra",speed:51})' >> "$site/vehicles.js"
echo 'items.push({name:"Extra",color:0xffffff,use:p=>p.extra=1});drinkRacks[0][1][1]=items.length-1' >> "$site/items.js"
echo 'modes.push({name:"Extra",slug:"extra",key:"Digit5",reset:()=>player.extra=0,step:dt=>raceStep(dt)})' >> "$site/modes.js"
nice -n 19 env ROOT="$site" HZ=12 node tools/drive.mjs \
 'assert=[1000,1059.9,1060,1199.9,1200,1550].map(raceLaps).join()==="5,5,4,4,3,3"' \
 'assert=portraits.length===roster.length&&fleet.every(line=>line.length===vehicles.length)' \
 'assert=fleet.flat().every(k=>["head","wave","grip"].every(key=>k.rig.getObjectById(k.pilot[key].id)))' \
 'assert=circuits.every(c=>c.drinks.length===drinkRacks.length&&c.drinks.every((s,i)=>s>0&&(!i||s>c.drinks[i-1])&&s<plotCircuit(c).lengthM))' \
 'assert=drinkRacks.every(([xs,...menus])=>menus.every(ids=>xs.length===ids.length&&ids.every(i=>items[i]?.use)))' \
 'assert=firstArena>=0&&!cupIds.some(i=>circuits[i].arena)&&cupIds.at(-1)===circuits.length-1' \
 KeyG:.1 'assert=zone===firstArena&&chase' Digit2:.1 'assert=zone===firstArena' Digit1:.1 \
 '=selected=circuits.length-2;reset();true' Tab:.1 'assert=zone===circuits.length-1' \
 '=selected=firstArena;reset();true' KeyT:.1 'assert=trial&&zone===0' \
 '=selected=cupIds.at(-2);reset();true' Tab:.1 'assert=zone===cupIds.at(-1)&&!circuits[zone].arena' \
 KeyT:.1 '=selected=cupIds.at(-2);reset();true' Tab:.1 'assert=zone===cupIds.at(-1)' \
 ArrowLeft:.1 KeyV:.1 :.1 KeyV:.1 :.1 KeyV:.1 'assert=player.id===roster.length-1&&player.model===3&&new Set(crew).size===6' \
 '=selected=circuits.length-1;reset();true' Digit5:.1 'assert=modes[modeId].slug==="extra"&&circuits[zone].name==="Extra"' \
 Enter:.1 ArrowUp:4.25 'assert=player.item===items.length-1&&player.extra===0' \
 ArrowUp+KeyX:.2 'assert=player.extra===1&&player.item===0&&cars.length===6' \
 'assert=glideSeconds()===2.6&&tabS===jumpS+76&&tabs[0].position.distanceTo(track(tabS,tabLane(player),5.91).p)<.01' \
 '=player.s=jumpS-1;player.v=50;player.x=tabLane(player);true' ArrowUp:.15 'assert=player.air>2.4' \
 ArrowUp:1.2 'assert=player.air>1&&glideLift(player.air)>.97&&player.kart.wings.every(w=>w.wing.visible)' \
 ArrowUp:1.4 'assert=!player.air' \
 '=for(const p of [player,cars[1]]){p.strips=[];p.s=54;p.v=45;p.highest=54;p.boost=p.spin=p.air=0;p.next=99;p.item=0;p.pops=0;p.x=p.i*4};botReady=Infinity;true' \
 ArrowUp:.16 'assert=[player,cars[1]].every(p=>p.boost>0&&p.strips[0]===0&&p.pops===1)' \
 '=player.s=54;true' ArrowUp:.25 'assert=player.pops===1' \
 '=player.s=lengthM+54;true' ArrowUp:.16 'assert=player.strips[0]===1&&player.pops===2' \
 '=const testOverpass=()=>{const p=cars[1];p.s=player.s+315;p.obj.position.copy(player.obj.position);p.obj.position.y-=30;renderRace();return p.obj.visible};testOverpass()' \
 'assert=testOverpass()' \
 Escape:.1 KeyQ:.1 Tab:.1 'assert=zone===0&&world.parent===scene' \
 KeyP:.1 'assert=$("course").textContent.includes(cupIds.length+" HEATS")&&!$("cupInfo").textContent.includes("Pit")' \
 '=function phoneSnapshot(){
  let message;room={}
  phones[0]={ready:true,pad:{age:0,connected:true,send:({race})=>{message=race;return true}}}
  try{publishPhones();return message}finally{room=null;phones[0]=null}
 };true' \
 'assert=phoneSnapshot().track==="All "+cupIds.length' \
 '=heat=cupIds.length-2;show("won");true' 'assert=phoneSnapshot().next==="Next heat"' Enter:.1 'assert=zone===circuits.length-1&&cupIds[heat]===zone' \
 ArrowUp:160 'assert=state!=="playing"&&$("rematch").textContent.includes("New cup")&&phoneSnapshot().next==="New cup"' \
 Enter:.1 'assert=heat===0&&zone===0&&totals.every(n=>n===0)'
