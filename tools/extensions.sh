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
echo 'circuits.push({...circuits[0],name:"Extra"})' >> "$site/tracks.js"
echo 'roster.push({...roster[0],name:"Extra",number:"15"})' >> "$site/roster.js"
echo 'vehicles.push({...vehicles[1],name:"Extra",speed:51})' >> "$site/vehicles.js"
echo 'items.push({name:"Extra",color:0xffffff,use:p=>p.extra=1});drinkRacks[0][1][1]=items.length-1' >> "$site/items.js"
echo 'modes.push({name:"Extra",slug:"extra",key:"Digit5",reset:()=>player.extra=0,step:dt=>raceStep(dt)})' >> "$site/modes.js"
nice -n 19 env ROOT="$site" HZ=12 node tools/drive.mjs \
 'assert=portraits.length===roster.length&&fleet.every(line=>line.length===vehicles.length)' \
 'assert=fleet.flat().every(k=>["head","wave","grip"].every(key=>k.rig.getObjectById(k.pilot[key].id)))' \
 'assert=circuits.every(c=>c.drinks.length===drinkRacks.length&&c.drinks.every((s,i)=>s>0&&(!i||s>c.drinks[i-1])&&s<plotCircuit(c).lengthM))' \
 'assert=drinkRacks.every(([xs,ids])=>xs.length===ids.length&&ids.every(i=>items[i]?.use))' \
 ArrowLeft:.1 KeyV:.1 :.1 KeyV:.1 :.1 KeyV:.1 'assert=player.id===roster.length-1&&player.model===3&&new Set(crew).size===6' \
 '=selected=circuits.length-1;reset();true' Digit5:.1 'assert=modes[modeId].slug==="extra"&&circuits[zone].name==="Extra"' \
 Enter:.1 ArrowUp:4.25 'assert=player.item===items.length-1&&player.extra===0' \
 ArrowUp+KeyX:.2 'assert=player.extra===1&&player.item===0&&cars.length===6' \
 Escape:.1 KeyQ:.1 Tab:.1 'assert=zone===0&&world.parent===scene' \
 KeyP:.1 'assert=$("course").textContent.includes(circuits.length+" SPRINTS")' \
 '=heat=circuits.length-2;show("won");true' Enter:.1 'assert=zone===circuits.length-1&&heat===zone' \
 ArrowUp:32 'assert=state!=="playing"&&$("rematch").textContent.includes("New cup")' \
 Enter:.1 'assert=heat===0&&zone===0&&totals.every(n=>n===0)'
