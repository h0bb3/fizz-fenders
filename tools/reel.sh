#!/bin/bash
# The iris, the title card, the film weave and the podium. The other suites run without the first three.
set -eu
cd "$(dirname "$0")/.."
export REEL=1 HZ=30
browser() { nice -n 19 node tools/drive.mjs "$@"; }
# Left alone: shut, card with the race standing still, open, race. The 3 waits for the iris, so all of
# the countdown is seen. Nothing of the reel stays in the race.
browser 'assert=!$("grain").hidden&&$("reel").hidden' Enter:.1 'assert=reel.act==="shut"&&state==="title"' \
 :1 'assert=reel.act==="card"&&state==="playing"&&time===0&&countdown===1.86&&$("grain").hidden&&cardLine()==="A CAPER IN FOUR LAPS"' .work/card \
 :2.4 'assert=reel.act==="open"&&countdown===1.86' :.7 'assert=!reel.act&&$("reel").hidden&&countdown<1.86&&countdown>1.24' ArrowUp:3 'assert=player.v>25' \
 KeyR:.1 'assert=!reel.act&&time===0&&countdown>1.5' ArrowUp:4 Escape:.1 'assert=state==="paused"&&!$("grain").hidden' \
 KeyQ:.1 'assert=state==="title"' KeyP:.1 Enter:.1 KeyM:.1 'assert=state==="playing"&&reel.act==="open"' \
 '=show("over");true' :.1 Enter:1.1 'assert=reel.act==="card"&&heat===1&&cardLine()==="HEAT 2 OF "+cupIds.length+"  ·  "+laps+" LAPS"' \
 '=show("paused");true' :.1 'assert=state==="paused"&&reel.act==="open"' Escape:.1 ArrowUp:3.5 'assert=player.v>20' \
 Escape:.1 KeyR:.1 'assert=state==="playing"&&heat===1&&!reel.act'
# A rematch gets the iris without the card, and a second start during it only hurries it on.
browser Enter:.1 KeyM:.1 ArrowUp:2 '=show("over");true' :.1 Enter:.1 'assert=reel.act==="shut"&&!reel.card' \
 :1 'assert=reel.act==="open"&&state==="playing"' :1 '=show("over");true' :.1 Enter:.1 '=startRound();true' :.1 \
 'assert=state==="playing"&&countdown>1.5'
# So does a double click on the button, which starts and counts one race.
browser Enter:.1 KeyM:.1 ArrowUp:2 '=window.starts=0;const heard=onCue;onCue=(name,...rest)=>{if(name==="start")starts++;heard?.(name,...rest)};show("over");true' :.1 \
 '=$("again").click();true' :.1 'assert=reel.act==="shut"&&!starts' '=$("again").click();true' :1.2 'assert=state==="playing"&&starts===1'
# R can hurry the card or the iris on, but must not also restart the round.
browser Enter:1.1 'assert=reel.act==="card"&&phoneRound===1' KeyR:.1 \
 'assert=phoneRound===1&&reel.act==="open"' ArrowUp:2 '=show("over");true' :.1 Enter:.2 KeyR:.1 \
 'assert=state==="playing"&&phoneRound===2&&reel.act==="open"'
# Four players share a card. Each switch works alone.
browser Digit4:.1 Enter:1.2 'assert=reel.act==="card"&&reel.faces.length===4' .work/card4
HASH='#seed=5&iris=0' browser Enter:.1 'assert=reel.act==="card"&&state==="playing"' :2.5 'assert=!reel.act&&countdown<1.86'
HASH='#seed=5&cards=0' browser Enter:1.1 'assert=reel.act==="open"&&countdown===1.86' Escape:.1 'assert=state==="paused"' :.1 Escape:.1 'assert=state==="playing"' :.6 'assert=!reel.act&&countdown<1.86&&countdown>1.24'
HASH='#seed=5&weave=0' browser :.2 'assert=$("grain").hidden&&!renderer.domElement.style.translate'
# The podium: winner first, last one on the ground, no copy per result, and out of the way of the
# finish film, the help and the next race. Then the cup final, where the champion holds the cup.
line='{[2,1,3,4,5,0].forEach((i,k)=>{const p=cars[i];p.finish=62+k*.4;p.s=finishLine+1;p.v=0});finishTimer=1}true'
browser Enter:.1 KeyM:.1 ArrowUp:2 "=$line" :2.2 \
 'assert=state==="over"&&raised&&playing.map(a=>a.line.act).join()==="bow,clap,wave,wait,wait,sulk"&&playing[0].drawing===actors.get(cars[2].id)' \
 'assert=!stage.visible&&podiumFace()[0]>innerWidth/2' .work/podium KeyC:.6 'assert=!$("review").hidden' :.1 Slash:.1 'assert=state==="help"&&raised' \
 :.1 KeyC:.1 :.1 Enter:.1 :.1 Enter:.1 ArrowUp:2 'assert=state==="playing"&&!raised' "=$line" :2.2 'assert=raised&&podiums.size===1&&actors.size===6'
browser KeyP:.1 Enter:.1 KeyM:.1 '=heat=cupIds.length-1;switchCircuit(cupIds[heat]);true' ArrowUp:2 "=$line" :2.2 \
 'assert=playing[0].line.act==="lift"&&prize.visible&&prize.scale.x===.91' .work/champion
# Where midnight strikes they raise their cans and sway to one clock. The last one sulks for a while first.
browser '=circuits[0].midnight=true;true' Enter:.1 KeyM:.1 ArrowUp:2 "=$line" :3.1 \
 'assert=raised&&playing.slice(0,5).every(a=>a.line.act==="toast"&&a.line.sing===sung)&&playing[5].line.act==="sulk"' \
 :1.5 'assert=playing.every(a=>a.line.act==="toast"&&a.line.sing===sung)&&playing[5].line.seated' .work/toast
browser KeyP:.1 Enter:.1 KeyM:.1 '=heat=cupIds.length-1;circuits[cupIds[heat]].midnight=true;switchCircuit(cupIds[heat]);true' ArrowUp:2 "=$line" :3.1 \
 'assert=playing[0].line.act==="lift"&&playing[0].line.sing===sung&&prize.visible&&playing[1].line.act==="toast"'
HASH='#seed=5&podium=0' browser Enter:.1 KeyM:.1 ArrowUp:2 "=$line" :2.2 'assert=state==="over"&&!raised&&cars[hero].obj.visible'
# The drivers act the drinks, victim and culprit, by the same rules that hit them. Hold a hiccup,
# a pull and a freeze long enough to be seen, and keep hold of the straw while it pulls. Whoever is
# aimed at gets the nerves unless a shield is up. The thrower of a Still Soda gets corners round the
# rival and one snapshot of each who was caught, and nobody else sees them. A look back keeps them.
nice -n 19 env HZ=30 node tools/drive.mjs Digit2:.13 Enter:.13 ArrowUp+KeyW:3.3 \
 '=const victim=cars[1],plays=p=>acting(p,false,false,0);function serve(id){
 reset();countdown=0;botReady=Infinity;for(const p of cars){p.s=40-p.i*15;p.x=p.vx=0;p.v=44;p.safe=p.i>1?10:0}
 player.s=72;victim.s=89;player.item=id;return true};serve(3)' ArrowUp+KeyW+KeyX:.1 ArrowUp+KeyW:1.2 \
 'assert=plays(victim).hiccups&&plays(player).gloat' ArrowUp+KeyW:1 'assert=victim.hiccups>1&&!plays(player).gloat' \
 '=serve(4)' ArrowUp+KeyW+KeyX:1.17 ArrowUp+KeyW:.1 'assert=victim.rewind&&plays(victim).yank===1' \
 ArrowUp+KeyW:.3 'assert=!victim.rewind&&plays(victim).yank===1' ArrowUp+KeyW:.6 'assert=!plays(victim).yank' \
 '=serve(5)' ArrowUp+KeyW+KeyX:.2 'assert=plays(player).rope&&!plays(victim).yank' \
 ArrowUp+KeyW:1.2 'assert=player.straw===victim&&plays(victim).yank===.65&&plays(player).rope' \
 'assert=player.fx.straw.tube.geometry.attributes.position.array.every(Number.isFinite)' \
 ArrowUp+KeyW:1 'assert=!plays(player).rope&&!plays(victim).yank' \
 '=serve(6);window.count=q=>document.querySelectorAll(q).length;true' ArrowUp+KeyW+KeyX:.3 \
 'assert=plays(victim).alarm>.3&&!plays(player).alarm&&count(".finder:not([hidden])")===1&&!count(".finder.click")&&!count(".roll figure")' \
 'assert=(()=>{victim.guard=9;const cool=plays(victim).alarm;victim.guard=0;return cool===0})()' \
 ArrowUp+KeyW+KeyX:.95 'assert=victim.stuck&&plays(victim).still&&!plays(victim).alarm&&!plays(player).still' \
 'assert=count(".finder.click")===1&&count(".roll figure")===1&&document.querySelector(".roll figcaption").textContent===roster[victim.id].name&&huds[0]("hud").contains(document.querySelector(".roll"))' \
 ArrowUp+KeyW+KeyC:.04 'assert=lookingBack(player)&&count(".roll figure")===1&&!count(".finder:not([hidden])")' \
 ArrowUp+KeyW:.04 'assert=count(".roll figure")===1&&count(".finder:not([hidden])")===1' \
 ArrowUp+KeyW:.7 'assert=!plays(victim).still' ArrowUp+KeyW:1.2 'assert=!count(".roll figure")&&!count(".finder")' \
 '=serve(5);time=25;player.s=finishLine-27;victim.s=finishLine-20
 player.x=-2;victim.x=2;fire(player);strike(victim)
 const filmActs=[],readAct=acting
 acting=(p,title,film,kick)=>{
  const pose=readAct(p,title,film,kick)
  if(film)filmActs[p.i]=pose
  return pose
 };true' ArrowUp+KeyW:1 \
 'assert=tape.stamp&&tape.frames.some(f=>f[0].laughDrink===5&&f[0].laugh>0&&f[0].strawSide===1&&f[1].hitDrink===5&&f[1].tethered>0)' \
 '=player.straw=null;player.strawSide=player.laugh=victim.tethered=0;true' KeyC:.43 \
 'assert=filmActs[0].gloat&&filmActs[0].rope===1&&filmActs[1].yank===.65' \
 KeyC:4 'assert=filmActs[0].gloat&&filmTime===1.65' \
 Enter:1.15 'assert=state==="playing"&&reel.act==="open"&&countdown>1.5&&cars.every(p=>!p.laugh&&!p.tethered&&!p.usedDrink&&!p.hitDrink&&!p.strawSide&&!p.hicJolt&&!p.yanked)'
# The garage with company: everyone on screen with a tag of their own, also above the code for the
# phones, a hello for each new pick and only then, and the grid untouched when the race starts.
seen='[...$("garage").children].every((t,i)=>{const r=t.getBoundingClientRect(),j=$("join").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<innerHeight*.86&&(!j.width||r.bottom<=j.top+1||r.right<=j.left)})'
browser :.2 'assert=!lined&&cars[0].kart.pilot.greet>0' Digit4:.2 :.5 "assert=lined&&\$('garage').children.length===4&&cars.every(p=>p.obj.visible===p.i<4)&&$seen" \
 'assert=cars.slice(0,4).every(p=>p.kart.pilot.toon.uniforms.veil.value===0&&p.kart.pilot.greet<1.7)' :2 'assert=cars[1].kart.pilot.greet>1.7' \
 '=window.was=cars[1].id;swapDriver(1,1);reset();true' :.2 'assert=cars[1].id!==was&&cars[1].kart.pilot.greet<.5' \
 '=$("join").hidden=false;true' :2 "assert=\$('garage').classList.contains('row')&&$seen" '=$("join").hidden=true;true' \
 '=window.grid=cars.map(p=>[p.s,p.x]).join();true' Slash:.1 'assert=state==="help"&&lined' :.1 Slash:.1 :.1 Digit1:.2 'assert=!lined&&!$("garage").classList.contains("lined")' \
 Digit4:.2 'assert=cars.map(p=>[p.s,p.x]).join()===grid' Enter:1.2 'assert=state==="playing"&&!lined'
HASH='#seed=5&lineup=0' browser Digit4:.4 'assert=!lined&&cars.filter(p=>p.obj.visible).length===1'
# A head in the way turns to glass in its own view, unless #veil=0 keeps it solid.
# Park Bram nine metres from a fresh can in the centre of the first straight.
veil='=const d=drinks.find(d=>!d.rack&&!d.x);d.reset=0;player.s=d.s-9;player.x=player.camX=d.x;player.v=player.vx=player.turn=player.boost=player.surf=0;for(const p of cars.slice(1)){p.s=player.s-80;p.v=0};true'
for on in 1 0; do
 HASH="#seed=5&iris=0&cards=0$([ $on = 1 ] || echo "&veil=0")" browser ArrowRight:.1 :.1 Enter:.1 ArrowUp:2.4 "$veil" :.65 "assert=driverID===1&&d.base.visible&&(player.kart.pilot.glass>.3)===($on===1)&&(player.kart.pilot.toon.uniforms.veil.value>.3)===($on===1)"
done
# A rival counts on whatever lap it is: one lap up and frozen, first in front of the head, then behind the kart.
for ahead in 9 -9; do
 HASH="#seed=5&iris=0&cards=0" browser ArrowRight:.1 :.1 Enter:.1 ArrowUp:2.4 "$veil" "=for(const c of drinks)c.reset=99;cars[1].s=player.s+lengthM+$ahead;cars[1].x=player.x;cars[1].stuck=9;true" :.65 \
  "assert=cars[1].s-player.s>lengthM/2&&(player.kart.pilot.glass>.3)===($ahead>0)"
done
# Same camera in a clean trial. Unused actors and cans must not trigger the effect.
HASH="#seed=5&iris=0&cards=0" browser ArrowRight:.1 KeyT:.1 Enter:.1 ArrowUp:2.4 "$veil" '=cars[1].s=d.s;cars[1].x=d.x;true' :.65 'assert=trial&&!d.base.visible&&player.kart.pilot.glass<.1'
# The phones choose from baked pictures, one for each driver and one for each kart in each driver's paint.
browser '=Promise.all(roster.flatMap((r,d)=>["driver-"+d,...vehicles.map((v,k)=>"kart-"+k+"-"+d)]).map(async n=>{const i=new Image();i.src="pad/cast/"+n+".webp";await i.decode();return i.naturalWidth>=256})).then(all=>window.pictures=all.filter(Boolean).length)' 'assert=pictures===roster.length*(1+vehicles.length)'
# A race that starts in the middle of a hello. Every joint of every driver stays a number.
sound='for(const p of cars)for(const m of p.kart.pilot.toon.uniforms.bones.value)if(!m.elements.every(Number.isFinite))window.broken=true'
browser "=const drawn=renderRace;window.broken=false;window.shots=0;renderRace=()=>{shots++;$sound;drawn()};true" Digit4:.25 Enter:.06 KeyM:.1 :.5 'assert=state==="playing"&&shots>9&&!broken'
# Nothing turns a head at a stroke: a hello, a defeat or a glance that is cut short eases out, for
# every driver and to either side. The largest turn between two frames, in degrees.
turn='=window.worst=(script,limit)=>roster.every((r,id)=>{const d=toon.make(id),p=V(),s=V(),q=new T.Quaternion(),was=new T.Quaternion();let most=0,n=0;d.settle({mode:"idle"});for(const [seconds,state] of script)for(let i=0;i<seconds*60;i++){d.update(state(i/60),1/60);d.uniforms.bones.value[1].decompose(p,q,s);if(n++)most=max(most,2*Math.acos(min(1,abs(q.dot(was))))*180/PI);was.copy(q)}return most<limit});true'
browser "$turn" 'assert=[.2,.35,.5,.65,.8,1.2].every(cut=>worst([[cut,t=>({mode:"idle",greet:t})],[1.5,()=>({mode:"race"})]],14))' \
 'assert=[-1,1].every(lineSide=>worst([[.4,()=>({mode:"race",reach:true})],[.36,t=>({mode:"race",beaten:t+.01,lineSide})],[.1,t=>({mode:"lose",beaten:t+.37,lineSide})],[.8,()=>({mode:"win",cheer:true})]],12))' \
 'assert=[-1,1].every(side=>{const p=cars[0],o=cars[1];p.x=0;o.x=-side;p.threat={from:o,left:1,total:1};const alarmSide=acting(p,false,false,0).alarmSide;p.threat=null;const after=acting(p,false,false,0);return alarmSide===side&&worst([[.4,()=>({mode:"race"})],[.25,t=>({mode:"race",alarm:1-t,alarmSide})],[.8,()=>({...after,mode:"race"})]],8)})'
# The iris of a rematch closes on the winner in the replay while C holds that up, and the Y button
# of a gamepad asks for the replay as C does.
run='=for(const p of cars){p.s=finishLine-53-p.i*3.7;p.next=99;p.boost=p.surf=0;p.v=48;p.x=[6.4,2.3,-3,-5,0,-1][p.i];p.vx=0};botReady=Infinity;true'
browser Digit2:.13 KeyM:.1 Enter:.1 KeyM:.1 ArrowUp+KeyW:4 "$run" ArrowUp+KeyW:1.8 :3 KeyC:5 KeyC+Enter:.1 KeyC:.4 \
 'assert=reel.act==="shut"&&!$("review").hidden&&(()=>{const v=V(0,2.2,0).applyMatrix4(cars[tape.winner].obj.matrixWorld).project(finishLens);return Math.hypot((v.x*.5+.5)*innerWidth-reel.centre[0],(.5-v.y*.5)*innerHeight-reel.centre[1])<40})()'
HASH='#seed=5&iris=0&cards=0' browser Digit2:.13 Enter:.13 ArrowUp+KeyW:4 "$run" ArrowUp+KeyW:1.8 :3 'assert=raised&&$("review").hidden' \
 '=Object.defineProperty(navigator,"getGamepads",{value:()=>[{connected:true,index:0,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===3}))}]});gamepads[0]={index:0,buttons:0};true' \
 :.4 'assert=!$("review").hidden'
