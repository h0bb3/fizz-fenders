#!/bin/bash
# Keep the racing camera running until all seats are done, then share the film. The drivers act on
# the clock of the shot alone: the race behind it must not start them over in every frame.
# In the narrow loss the rival crosses on the right, and the beaten kart has been moved past it since.
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=12 node tools/drive.mjs "$@"; }
line='=for(const p of cars){p.s=finishLine-53-p.i*3.7;p.next=99;p.boost=p.surf=0;p.v=48;p.x=-5.4+p.i*2.15;p.vx=0};botReady=Infinity;true'
browser Enter:.15 ArrowUp:3.6 "$line" ArrowUp:1.75 \
 'assert=player.finish&&lineFilm.close&&!$("finishCall").hidden&&$("finishCall").innerText.includes(ordinal(rankOf(player)))&&!raised' .work/finishSolo \
 'assert=lineCue(player).reach&&lineCue(cars[lineFilm.rival]).reach' \
 :.8 'assert=!$("finishCall").hidden&&lineCue(player).cheer&&lineCue(cars[lineFilm.rival]).beaten>0&&lineFilm.elapsed>lineFilm.arrive' \
 'assert=finishLens.position.clone().sub(track(player.s).p).dot(track(player.s).u)<6.5' \
 '=window.head=()=>player.kart.pilot.toon.uniforms.bones.value[1].elements.join();window.was=head();true' :.1 'assert=!$("finishCall").hidden&&head()!==was' \
 :.8 'assert=$("finishCall").hidden&&raised' KeyC:.25 'assert=!$("review").hidden' \
 :.2 Enter:.15 'assert=lineFilm.frames.length===0&&$("finishCall").hidden' \
 ArrowUp:3.6 "$line" '=cars[1].s=player.s+8.8;cars[1].x=0;true' ArrowUp:2.55 \
 'assert=rankOf(player)===2&&lineFilm.close&&lineFilm.stop<lineFilm.end&&cars[1].obj.visible&&player.obj.visible' \
 'assert=$("finishCall").innerText.includes("2ND")' \
 'assert=(()=>{lineFilm.elapsed=1.3;const me=lineCue(player),rival=lineCue(cars[1]);return me.beaten>0&&rival.cheer&&me.lineSide===-1&&player.x>cars[1].x})()'
browser Digit4:.1 KeyP:.1 Enter:.15 ArrowUp:3.6 "$line" ArrowUp+KeyW+KeyI+Numpad8:1.85 \
 'assert=cup&&!$("finishCall").hidden&&$("finishCall").querySelectorAll("footer div").length===4&&cars.slice(0,4).every(p=>p.finish)' .work/finishFour \
 '=window.acted=()=>player.kart.pilot.toon.uniforms.time.value-lineFilm.elapsed;window.start=acted();true' :.25 'assert=lineFilm.duration&&abs(acted()-start)<.01' \
 'assert=(()=>{lineFilm.elapsed=lineFilm.arrive+.36;return cars.slice(0,4).filter(p=>lineCue(p).cheer).length===1&&cars.slice(0,4).filter(p=>lineCue(p).beaten>0).length===3})()' \
 'assert=(()=>{const course=circuits[zone],was=course.midnight;course.midnight=true;const all=cars.every(p=>lineCue(p).cheer);course.midnight=was;return all})()' \
 :2 'assert=raised&&$("finishCall").hidden' Enter:.16 'assert=heat===1&&state==="playing"'
browser KeyT:.1 Enter:.15 ArrowUp:3.6 '=player.s=lengthM-35;true' ArrowUp:1.41 \
 'assert=trial&&!player.item&&!drinks.some(d=>d.base.visible)&&!$("finishCall").hidden&&$("finishCall").innerText.includes("TIME TRIAL")' .work/finishTrial \
 :1.6 'assert=raised' KeyQ:.1 KeyT:.1 KeyG:.1 Digit4:.1 Enter:.15 ArrowUp:4.3 \
 '=time=chaseLength-.75;true' ArrowUp+KeyW+KeyI+Numpad8:1.32 \
 'assert=chase&&!$("finishCall").hidden&&$("finishCall").innerText.includes("CAP CHASE")&&!tape.stamp' .work/finishChase \
 :2 'assert=raised'
# The same two displayed clocks decide the film, the podium and the
# manual replay. A driver who is still approaching gets to finish too.
browser Digit2:.13 Enter:.13 ArrowUp+KeyW:4 \
 '=function splitFinish(early,late){
   time=late;player.finish=early;cars[1].finish=late
   for(const p of cars){p.s=finishLine-(p.i<2?0:3*p.i);p.v=43;p.x=-6+2.4*p.i;p.vx=0}
   finishTimer=finishAllowance();recordRunIn()
   collectLine();true
  }splitFinish(41.52449,41.54551);true' :.16 \
 'assert=state==="won"&&cars.every(p=>p.finish)&&$("finishCall").innerText.includes("22 ms")' \
 :2 'assert=$("photoResult").innerText.includes("22 ms")&&$("over-detail").innerText.includes("+22 ms")' \
 KeyC:.16 'assert=$("filmResult").innerText.includes("+22 ms")' :.1 Enter:.13 ArrowUp+KeyW:3 \
 '=splitFinish(41.5249,41.8151);cars.slice(2).forEach(p=>p.s-=50*p.i);true' :.17 \
 'assert=$("finishCall").innerText.includes("290 ms")&&$("over-detail").textContent.includes("+290 ms")' \
 :2 Enter:.13 ArrowUp+KeyW:3 '=splitFinish(39.34101,39.34132);true' :.16 \
 'assert=$("finishCall").innerText.includes("0.31 ms")&&$("over-detail").textContent.includes("39.34101")&&$("over-detail").textContent.includes("39.34132")' .work/finishMicro \
 :2 'assert=$("photoResult").innerText.includes("0.31 ms")' .work/boardMicro
# Whoever is beaten looks across at the winner as they crossed the line. Afterwards the winner's kart
# is moved to the middle of the road, here to the other side of the beaten one.
run='=for(const p of cars){p.s=finishLine-53-p.i*3.7;p.next=99;p.boost=p.surf=0;p.v=48;p.x=[6.4,2.3,-3,-5,0,-1][p.i];p.vx=0};botReady=Infinity;true'
browser Digit2:.13 Enter:.15 ArrowUp:3.6 "$run" ArrowUp+KeyW:2.4 \
 'assert=lineFilm.close&&!player.x&&(()=>{lineFilm.elapsed=1.35;const cue=lineCue(cars[1]);return cue.beaten>0&&cue.lineSide===-1})()'
# One player is still on lap one when the other enters the last lap.
# No film or cutoff until the actual finish. A driver holding the brake keeps the full countdown.
browser KeyP:.1 Digit2:.1 Enter:.1 ArrowUp+KeyW:3 \
 '=botReady=Infinity;Object.assign(player,{lap:laps-1,s:finishLine-lengthM-2,v:45});true' ArrowUp:.2 \
 'assert=player.lap===laps&&$("lap").innerText==="HEAT 1/"+cupIds.length+" · LAP 4 / 4"&&huds[1]("lap").innerText.endsWith("LAP 1 / 4")&&!finishTimer&&!lineFilm.end&&!tape.frames.length' \
 '=player.s=finishLine-2;true' ArrowUp:.2 'assert=player.finish&&finishTimer>34.7&&finishTimer<=35&&lineFilm.end&&tape.stamp&&watching[0]===cars[1]&&!watching[1]' \
 'assert=huds[1]("cutoff").innerText==="35 s LEFT"&&$("liveSeat").innerText.includes("LIVE · P2")' \
 '=window.firstStamp=lineFilm.end;window.spectator=cams[0].position.clone();true' KeyS:9.5 \
 'assert=state==="playing"&&finishTimer>25&&cams[0].position.distanceTo(spectator)>.1' \
 Escape:.1 '=window.heldTime=finishTimer;true' :1 'assert=state==="paused"&&finishTimer===heldTime' Escape:.1 \
 KeyS:24.9 'assert=state==="playing"&&finishTimer>0&&huds[1]("cutoff").innerText==="1 s LEFT"&&lineFilm.end===firstStamp' :.6 'assert=state!=="playing"&&!cars[1].finish&&lineFilm.duration&&totals.reduce((a,b)=>a+b)===28'

# A late driver can finish beyond ten seconds. Follow the next unfinished
# seat without moving the finish clock or waiting after the last crossing.
browser KeyZ:.1 Digit4:.1 Enter:.1 ArrowUp+KeyW+KeyI+Numpad8:4 \
 '=for(const p of cars){p.s=finishLine-(p.i===0?2:p.i===1?150:800);p.lap=laps;p.v=48};botReady=Infinity;true' \
 ArrowUp+KeyW+KeyI+Numpad8:.2 'assert=finishTimer>29.7&&finishTimer<=30&&watching[0]===cars[1]' \
 KeyW+KeyI+Numpad8:5 'assert=cars[1].finish&&watching[0]===cars[2]&&watching[1]===cars[2]&&finishTimer<25' \
 KeyI+Numpad8:6 'assert=state==="playing"&&!cars[2].finish&&finishTimer<19' \
 KeyI+Numpad8:12 'assert=state!=="playing"&&cars.slice(0,4).every(p=>p.finish)&&cars[3].finish-player.finish>10&&finishTimer>0' \
 Enter:.1 'assert=!finishTimer&&!watching.some(Boolean)&&huds.every(h=>h("cutoff").hidden)'
browser KeyZ:.1 :.1 KeyZ:.1 'assert=finishAllowance()===10' Digit2:.1 Enter:.1 ArrowUp+KeyW:4 \
 '=player.s=finishLine-2;player.lap=laps;true' ArrowUp+KeyW:.2 'assert=finishTimer>44.7&&finishTimer<=45'
# A kart that is moving, even off throttle, holds the clock open. Count
# eight stopped seconds together, then give the idle seats a final five.
browser Digit3:.1 Enter:.1 ArrowUp+KeyW:4 \
 '=player.s=finishLine-2;player.lap=laps;botReady=Infinity;true' ArrowUp:.2 \
 KeyI:9 'assert=finishTimer>25&&!cars[1].v&&cars[2].v>0' \
 :8 'assert=finishTimer>17&&!cars[2].v' \
 KeyW:.1 :7.6 'assert=finishTimer>9&&state==="playing"' \
 :.6 'assert=finishTimer>4&&finishTimer<=5&&huds[2]("cutoff").innerText==="5 s LEFT"' \
 :5 'assert=state!=="playing"&&!cars[1].finish&&!cars[2].finish&&lineFilm.duration'
# Tilt alone must let the clock drop. Pedals or drift on a remaining
# seat restore the original deadline, even on a second or third cut.
browser Digit2:.1 KeyP:.1 Enter:.1 ArrowUp:4 \
 '=player.s=finishLine-2;player.lap=laps;botReady=Infinity;setPad(1,0,{steer:.2});true' ArrowUp:.2 \
 '=const deadline=time+finishTimer,restored=()=>abs(time+finishTimer-deadline)<.00001
 const tilt=()=>setPad(1,0,{steer:-1});true' :7.5 \
 'assert=player.finish&&restored()&&cars[1].turn>.19&&!cars[1].v' :1.4 \
 'assert=finishTimer>3.5&&finishTimer<4.5' ArrowUp+KeyE+KeyF:.25 \
 'assert=finishTimer<4.5&&!restored()' \
 '=setPad(1,2,{steer:.2,brake:.3});true' :.1 \
 'assert=restored()&&finishTimer>25&&finishTimer<26&&huds[1]("cutoff").innerText==="26 s LEFT"' \
 '=tilt();true' :7.6 'assert=restored()' :1 'assert=finishTimer>4&&finishTimer<5' \
 ShiftLeft:.1 'assert=restored()&&finishTimer>16&&finishTimer<18' \
 :8.5 'assert=finishTimer>4&&finishTimer<5' \
 '=setPad(1,1,{steer:0,gas:.7});true' :.3 \
 'assert=restored()&&cars[1].v>0&&finishTimer>7&&finishTimer<9' \
 :6 'assert=restored()&&finishTimer>1&&finishTimer<3' \
 :3 'assert=state!=="playing"&&!cars[1].finish&&lineFilm.duration' \
 Enter:.1 'assert=!finishTimer&&state==="playing"'
# Measure the extra speed at an 80 m gap with a pop already at cruise.
# The same gap is below the Easy Pop recovery threshold. This is the rule by seat, for a player's kart
# the computer drives. A rival never pops past 70, however far behind.
browser '=function popSpeed(gap,part=0){
  const rival=cars[1];player.s=100+gap
  Object.assign(rival,{s:100,v:70*raceClass().pace,boost:1,next:2,part,temper:part?tempers[1]:seatTempers[1]})
  for(let i=0;i<120;i++)cpu(rival,{k:0,f:{y:0}},STEP)
  return rival.v/raceClass().pace
 };true' \
 'assert=abs(popSpeed(55)-62)<.001&&abs(popSpeed(80)-64)<.001&&abs(popSpeed(300,1)-70)<.001&&popSpeed(-40,1)<62' KeyZ:.1 \
 'assert=abs(popSpeed(55)-65)<.001&&abs(popSpeed(80)-67)<.001' :.1 KeyZ:.1 \
 'assert=abs(popSpeed(80)-57)<.001&&abs(popSpeed(125)-59)<.001'
nice -n 19 env CHECK_RECOVERY=1 node tools/pace.mjs
# Stopped in time with a drink in the hand just before the clock runs out: the film leaves the drink out.
browser Digit4:.1 KeyG:.1 Enter:.15 ArrowUp:4.3 \
 '=const holds=()=>player.kart.pilot.toon.holds;botReady=Infinity;player.item=2;player.safe=0;true' ArrowUp:.5 'assert=chase&&holds()===2' \
 '=time=chaseLength-.3;player.stuck=.49;true' :.25 'assert=!lineFilm.duration&&player.stuck&&holds()===2' \
 :.17 'assert=lineFilm.duration&&!$("finishCall").hidden&&player.kart.pilot.toon.uniforms.sepia.value===1&&!holds()' :.5 'assert=lineFilm.duration&&!holds()'
