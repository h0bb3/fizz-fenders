#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
# Real-time frame cadence and CPU submissions, excluding the garage build.
# Use VIEWS=4 for one run or ZONE=2 to profile the third course.
export REAL=1
for n in ${VIEWS:-1 4}; do
 case "$n" in
  1) base=ArrowUp ;;
  2) base=ArrowUp+KeyW ;;
  3) base=ArrowUp+KeyW+KeyI ;;
  4) base=ArrowUp+KeyW+KeyI+Numpad8 ;;
  *) echo "Choose one to four views" >&2; exit 2 ;;
 esac
 # Circuit IDs are permanent. Tab skips arenas in Race, so use the
 # catalog ID directly and enter Cap Chase for a battle-only course.
 course=()
 if [[ ${ZONE:-0} != 0 ]];then
  [[ $ZONE =~ ^[1-9][0-9]*$ ]] || exit 2
  course+=("=if(circuits[$ZONE].arena)selectMode(2);selected=$ZONE;reset();true" :.3)
 fi
 nice -n 19 node tools/drive.mjs "Digit$n:.15" "${course[@]}" \
 "assert=seats===$n&&zone===${ZONE:-0}" \
 '=const profile=[],main=frame
 let previous=0
 renderer.info.autoReset=false
 renderer.setAnimationLoop(t=>{
  const before=performance.now()
  renderer.info.reset()
  main(t)
  const info=renderer.info
  if(state==="playing"&&countdown===0)profile.push([
   t-previous,performance.now()-before,info.render.triangles,info.render.calls,
   time,player.s,info.programs.length,info.memory.geometries,
   +cars.some(p=>p.stuck>0),+cars.some(p=>p.rewind>0),+cars.some(p=>p.strawTime>0)
  ])
  previous=t
 })
 true' Enter:.14 "${base}:4.0" "${base}+Space+ArrowRight:1.55" "${base}+KeyX:1" \
 "${base}+ArrowRight+Space:1.49" "${base}:1" "${base}+ArrowLeft+Space:1.44" \
 "${base}+KeyX:1" "${base}+ArrowRight+Space:1.35" "${base}:1.15" \
 "${base}+ArrowRight+Space:1.41" "${base}:1.75" "${base}+ArrowLeft:0.28" \
 "${base}+ArrowRight+Space:1.35" "${base}+KeyX:1.42" "${base}:3.7" \
 "assert=views===$n&&profile.length>200&&player.s>600" \
 '=function metric(i){
  const a=profile.map(r=>r[i]).sort((a,b)=>a-b)
  return [a.reduce((a,b)=>a+b)/a.length,...[.5,.95,.99,1].map(q=>a[Math.ceil(a.length*q)-1])].map(v=>+v.toFixed(2))
 }
 const slow=profile.filter((a,i)=>a[0]>25||a[1]>20||a[6]!==profile[i-1]?.[6])
 JSON.stringify({
  track:circuits[zone].name,views,field:cars.length,frames:profile.length,
  missed:profile.filter(a=>a[0]>25).length,
  slow:slow.sort((a,b)=>Math.max(b[0],b[1])-Math.max(a[0],a[1])).slice(0,9).map(a=>a.map(v=>+v.toFixed(2))),
  avgMedian95th99thMax:{rAF:metric(0),msJS:metric(1),triangles:metric(2),draws:metric(3)},
  gl:renderer.info.memory,s:player.s
 })'
done
