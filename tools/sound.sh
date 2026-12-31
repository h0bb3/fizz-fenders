#!/bin/bash
# Music and effects in a real browser at real speed. The player counts what it played and a meter reads
# the output, so the checks need no ears. Run one part with: bash tools/sound.sh race
set -eu
cd "$(dirname "$0")/.."
export REAL=1 WIDTH=960 HEIGHT=600
is() { echo "assert=(()=>{const c=soundFrame.check(),h=n=>c.heard[n]||0;return $1})()"; }
ready='=(async()=>{for(let i=0;i<150;i++){const c=soundFrame.check();if(c.names.every(n=>c.buffers[n]))break;await new Promise(r=>setTimeout(r,100))}const c=soundFrame.check();return c.format+", missing: "+c.names.filter(n=>!c.buffers[n])+c.failed})()'
whole="$(is 'c.names.every(n=>c.buffers[n])&&!c.failed&&!synth')"
meter='=(()=>{const c=soundFrame.check();window.peak=0;window.power={trim:[],duck:[],effects:[]};for(const n in power){const m=c.ctx.createScriptProcessor(4096,2,1);c[n].connect(m);m.connect(c.ctx.destination);m.onaudioprocess=e=>{let q=0;for(const k of [0,1])for(const v of e.inputBuffer.getChannelData(k)){if(n==="trim")peak=Math.max(peak,Math.abs(v));q+=v*v}power[n].push(q/8192)}}return "meter on"})()'
levels='=(()=>{const db=a=>(10*Math.log10(a.reduce((x,y)=>x+y,0)/a.length+1e-12)).toFixed(1);return "peak "+peak.toFixed(3)+", output "+db(power.trim)+" dB, music "+db(power.duck)+" dB, effects "+db(power.effects)+" dB"})()'
drive() { nice -n 19 node tools/drive.mjs "$@"; }
race() {
# M as the first gesture enables sound. Muting and turning the slider
# all the way down both leave a way back after a reload.
drive 'assert=$("enableSound").innerText==="Click for sound"' KeyM:.2 "$ready" \
 'assert=!_muted&&!saved.get("muted")&&_audio.state==="running"&&$("enableSound").hidden&&state==="title"' \
 :.1 KeyM:.1 reload 'assert=_muted&&!$("enableSound").hidden&&$("enableSound").innerText.includes("Muted")' \
 KeyM:.2 'assert=!_muted&&$("enableSound").hidden' \
 '=const v=$("volume").querySelector("input");v.value=0;v.oninput();true' reload \
 'assert=!$("enableSound").hidden&&$("enableSound").innerText.includes("Volume 0")' \
 KeyM:.2 'assert=!_muted&&soundFrame.check().volume===.8&&$("enableSound").hidden'
drive 'assert=!$("enableSound").hidden&&!_audio&&!performance.getEntriesByType("resource").some(r=>r.name.includes("/sound/"))' \
 KeyV:.2 "$ready" "$whole" 'assert=$("enableSound").hidden' "$meter" :.6 "$(is 'c.tune==="menu"')" KeyV:.2 :.1 KeyV:.2 "$(is 'h("select:-1")>1&&player.vehicle===vehicles[0]')" \
 Enter:.1 ArrowUp:2.2 "$(is 'h("tick:-1")===3&&h("go:-1")===1&&c.tune==="race"')" '=window.raceAt=soundFrame.check().started' \
 ArrowUp:3 "$(is 'h("pickup:0")===1&&c.seat[0].loop.engine.g.gain.value>.05')" \
 ArrowUp+ArrowRight+Space:1.6 "$(is 'h("tell1-0:0")===1&&c.seat[0].loop.drift.g.gain.value>.05')" ArrowUp:.3 "$(is 'h("pop:0")===1')" \
 ArrowUp+KeyX:.3 "$(is '[1,2,3,4,5,6,7].some(i=>h("use"+i+":0"))')" ArrowUp:1.5 "$levels" \
 '=player.s=diveIn-12;1' ArrowUp:.9 "$(is 'h("splash:0")===1&&c.wash.frequency.value<2500&&c.seat[0].water.frequency.value<4000')" \
 '=player.s=diveOut-10;1' ArrowUp:1 "$(is 'h("surface:0")===1&&c.wash.frequency.value>9000')" \
 Escape:.2 :.5 "$(is 'state==="paused"&&c.wash.frequency.value<6000&&c.effects.gain.value<.01')" \
 Minus:.1 :.1 "$(is 'c.volume===.7&&saved.get("volume")===.7')" Equal:.1 :.1 Escape:.1 \
 '=player.lap=laps-1;player.s=finishLine-lengthM-8;1' ArrowUp:2.6 "$(is 'c.tune==="last"&&h("lap:-1")===1&&soundFrame.raised()')" \
 'assert=(()=>{const bars=(soundFrame.check().started-raceAt)/(36.923083/32);return Math.abs(bars-Math.round(bars))<.002})()' \
 '=player.s=finishLine-14;1' ArrowUp:.5 '=if(finishTimer)finishTimer=.05;1' ArrowUp:.4 "$(is 'lineFilm.duration>0&&h("line:0")===1&&!c.tune&&!h("win")&&!h("lose")')" \
 :2.1 "$(is 'raised&&h("line:0")===1&&(h("win")||h("lose"))===1&&c.seat[0].loop.engine.g.gain.value<.01')" \
 KeyM:.1 :.4 "$(is '_muted&&c.out.gain.value<.01')" KeyM:.1 :7.4 "$(is 'c.tune==="menu"&&h("sulk:-1")===1')" "$levels" 'assert=peak>.05&&peak<1' \
 reload KeyV:.2 "$ready" "$(is 'c.volume===.8')"
}
drinks() {
# Strike the player with each drink and look at the warning, the hit and what follows.
stage='=window.hitMe=id=>{reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=55+p.i*15;p.v=40;p.x=p.i?6:0;p.safe=p.i>1?99:0}for(let i=0;i<35;i++)rememberLane(player);player.safe=0;const p=cars[1];p.s=player.s-(id===4||id===5||id===2?20:-15);p.x=player.x;p.item=id;fire(p);if(player.threat)player.threat.from.v=player.v;return !!player.threat};1'
set -- KeyV:.2 "$ready" "$meter" Enter:.1 ArrowUp:2.6 "$stage"
for id in 1 3 4 5; do set -- "$@" "assert=hitMe($id)" ArrowUp:.5 "$(is "h('use$id:0')===1&&h('warn$id:0')===1&&!!c.seat[0].warning")" ArrowUp:2.5 "$(is "h('hit$id:0')===1&&!c.seat[0].warning")"; done
set -- "$@" "$(is 'h("snap:0")===1')" '=hitMe(3);player.threat.left=.05;1' ArrowUp:2.4 "$(is 'h("hic:0")>=2')" \
 'assert=hitMe(6)' ArrowUp:.8 "$(is 'c.freeze==="slowing"&&c.rate<.9')" \
 '=(async()=>{for(let i=0;i<200&&!player.stuck;i++)await new Promise(r=>setTimeout(r,10));player.stuck=.45;await new Promise(r=>setTimeout(r,120));const c=soundFrame.check();return window.hushed=c.freeze==="silent"&&c.still.gain.value<.01&&c.effects.gain.value<.01})()' 'assert=hushed' \
 ArrowUp:1.2 "$(is 'h("thaw:0")===1&&!c.freeze&&c.rate===1&&c.still.gain.value>.9&&h("back in")===1')" \
 '=hitMe(1);player.guard=3;player.reflect=3;1' ArrowUp:2.2 "$(is 'h("block:0")===1&&h("hit7:0")===1')" \
 '=hitMe(1);cars[1].threat=null;player.item=7;fire(player);1' ArrowUp:.4 "$(is 'h("use7:0")===1&&!c.seat[0].warning')" "$levels" 'assert=peak<1'
drive "$@"
}
shutter() {
# A Still Soda: one click for whoever throws it, then silence if somebody at the screen is caught.
aim='=window.aim=(from,...to)=>{reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=300+p.i*200;p.v=40;p.x=p.i%2?4:-4;p.safe=99}from.s=60;from.safe=0;to.forEach((o,i)=>{o.s=75+i*9;o.safe=0});from.item=6;fire(from);window.meterTape=[];return to.every(o=>o.threat)}'
tap='=(()=>{const c=soundFrame.check(),m=c.ctx.createScriptProcessor(1024,2,1);c.trim.connect(m);m.connect(c.ctx.destination);window.meterTape=[];m.onaudioprocess=e=>{let q=0;for(const k of [0,1])for(const v of e.inputBuffer.getChannelData(k))q=Math.max(q,Math.abs(v));meterTape.push([performance.now(),q,cars.slice(0,seats).some(p=>p.stuck)])};return 1})()'
quiet='=(()=>{const s=meterTape.filter(x=>x[2]),t=s[0]?.[0],late=s.filter(x=>x[0]>t+190&&x[0]<t+430).map(x=>x[1]),click=s.filter(x=>x[0]<t+150).map(x=>x[1]);window.loud=Math.max(...click);window.rest=Math.max(...late);return "click "+loud.toFixed(3)+", then "+rest.toFixed(5)+" in "+late.length+" blocks"})()'
drive KeyV:.2 "$ready" Enter:.1 ArrowUp:2.6 "$aim" 'assert=aim(player,cars[1],cars[2])' ArrowUp:3 "$(is 'player.hitCount===2&&h("shutter:0")===1&&!h("silence")&&c.tune==="race"')"
drive Digit2:.2 "$ready" Enter:.1 ArrowUp+KeyW:2.6 "$aim" "$tap" 'assert=aim(cars[0],cars[1])' ArrowUp+KeyW:2.2 "$(is 'cars[0].hitCount===1&&h("shutter:0")===1&&!h("shutter:1")&&h("silence")===1&&h("thaw:1")===1')" "$quiet" 'assert=loud>.05&&rest<.001' \
 'assert=aim(cars[3],cars[0],cars[1])' ArrowUp+KeyW:2.8 "$(is 'cars[3].hitCount===1||cars[3].hitCount===2')" "$(is 'h("shutter:0")===1&&!h("shutter:1")&&h("silence")===2')"
}
midnight() {
# The New Year course: its files come when it is chosen, the garage is silent, and the race counts down.
party='=(async()=>{for(let i=0;i<100;i++){const c=soundFrame.check();if(c.newYear.every(n=>c.buffers[n]))break;await new Promise(r=>setTimeout(r,100))}return "new year sounds "+soundFrame.check().newYear.filter(n=>c0(n)).length})()'
log='=window.c0=n=>soundFrame.check().buffers[n];window.said=[];window.heardOf=(n)=>said.filter(x=>x[0].startsWith(n));1'
watch='=(()=>{const c=soundFrame.check(),s=c.ctx.createBufferSource.bind(c.ctx);c.ctx.createBufferSource=()=>{const n=s(),go=n.start.bind(n);n.start=(at=0,o)=>{const c=soundFrame.check(),name=[...c.newYear].find(k=>c.buffers[k]===n.buffer);if(name)said.push([name,Math.max(at,c.ctx.currentTime)]);return go(at,o)};return n};return 1})()'
drive KeyV:.2 "$ready" "$log" "$watch" 'assert=!soundFrame.check().newYear.some(c0)&&!performance.getEntriesByType("resource").some(r=>/burst|twelve|gate\d/.test(r.name))' \
 Tab:.1 :.4 Tab:.1 :.4 Tab:.1 :.4 Tab:.1 :1 'assert=circuits[zone].midnight' '=clock=18.5;1' "$party" :2.6 'assert=said.length===0' "$meter" \
 Enter:.1 ArrowUp:2.6 '=said.length=0;botReady=Infinity;for(const p of cars){p.safe=99;p.s=p.i*9;p.x=p.i%2*8-4}clock=19.4;1' ArrowUp:5.4 \
 '=JSON.stringify(said.map(x=>[x[0],+(x[1]-said[0][1]).toFixed(2)]))' \
 'assert=(()=>{const t=heardOf("twelve").map(x=>x[1]),b=36.923083/128;return t.length===12&&t.every((x,i)=>!i||Math.abs(x-t[i-1]-b)<.005)&&Math.abs((t[0]-soundFrame.check().started)/b%1-.5)>.48})()' \
 'assert=(()=>{const b=heardOf("burst").map(x=>x[1]);return b.length>4&&b.every((x,i)=>!i||x-b[i-1]>.2)&&new Set(heardOf("burst").map(x=>x[0])).size===3})()' "$levels" 'assert=peak<1' \
 '=said.length=0;player.s=lengthM-225;player.v=46;player.x=0;1' ArrowUp:5.6 '=heardOf("gate").map(x=>x[0]).join()' \
 'assert=heardOf("gate").map(x=>x[0]).join()==="gate10,gate9,gate8,gate7,gate6,gate5,gate4,gate3,gate2,gate1"' "$levels" 'assert=peak<1&&!soundFrame.check().failed' \
 Escape:.1 KeyQ:.2 'assert=state==="title"' '=said.length=0;clock=18.9;1' :2.5 'assert=said.length===0'
}
four() {
drive Digit4:.2 "$ready" "$meter" KeyB:.15 KeyN:.15 KeyH:.15 \
 "$(is '[1,2,3].every(i=>h("select:"+i)===1)&&new Set(c.seat.slice(1).map(s=>s.pan.pan.value.toFixed(1))).size===3')" Enter:.1 ArrowUp+KeyW+KeyI+Numpad8:6.4 \
 "$(is '[0,1,2,3].every(i=>c.seat[i].loop.engine.g.gain.value>.03)&&new Set(c.seat.map(s=>s.pan.pan.value.toFixed(1))).size===4')" \
 '=for(let i=0;i<4;i++)cue("tell",cars[i],1);1' "$(is '[0,1,2,3].every(i=>h("tell1-"+i+":"+i)>=1)')" "$levels" \
 '=cars[2].s=diveIn-10;1' ArrowUp+KeyW+KeyI+Numpad8:.8 "$(is 'c.seat[2].water.frequency.value<4000&&c.seat[0].water.frequency.value>9000&&c.wash.frequency.value>5000&&c.wash.frequency.value<12000')" \
 '=for(let i=0;i<4;i++)for(const n of ["pop","hit"])cue(n,cars[i],n==="hit"?1:2);1' ArrowUp+KeyW+KeyI+Numpad8:2 "$levels" 'assert=peak>.05&&peak<1' \
 '=(()=>{const t=performance.now();for(let i=0;i<2000;i++)soundFrame(.016,musicState());return "sound costs "+((performance.now()-t)/2000).toFixed(3)+" ms a frame with four seats"})()' \
 "$(is 'c.seat.every(s=>Object.keys(s.loop).length===4)')" Escape:.1 KeyQ:.2 Digit1:.2 Enter:.1 ArrowUp:3 "$(is 'seats===1&&c.seat.map(s=>Object.keys(s.loop).length).join()==="4,0,0,0"&&c.seat[0].loop.engine.g.gain.value>.05')"
}
modes() {
# The title card plays the gramophone, the time trial keeps it, Cap Chase speeds up for its last ten seconds.
REEL=1 drive KeyV:.2 "$ready" Enter:.1 :1.9 "$(is 'reel.act==="card"&&c.tune==="rag"&&h("needle:-1")===1&&!h("tick:-1")')" :2.5 "$(is 'c.tune===""&&h("tick:-1")>=1')" :1.8 "$(is 'c.tune==="race"&&h("tick:-1")===3')"
drive KeyT:.2 "$ready" Enter:.1 ArrowUp:3 "$(is 'trial&&c.tune==="rag"')" Escape:.1 KeyQ:.2 KeyG:.2 Enter:.1 ArrowUp:3 "$(is 'chase&&c.tune==="race"')" \
 '=takeCap(player);1' "$(is 'h("cap:0")===1')" '=lock=0;cars[1].v=30;takeCap(cars[1]);1' "$(is 'h("caplost:0")===1')" '=time=chaseLength-9.9;1' ArrowUp:2.6 "$(is 'c.tune==="last"')"
}
turns() {
# The band turns to the last lap on a bar. Until then the old tune is heard, in its own key. A restart
# before that bar silences both, and nothing plays into the next countdown.
ear='=(()=>{const c=soundFrame.check(),m=c.ctx.createAnalyser();m.fftSize=2048;c.still.connect(m);window.music=()=>{const x=new Float32Array(2048);m.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))};return 1})()'
drive KeyV:.2 "$ready" "$ear" KeyP:.2 Enter:.1 ArrowUp:2.15 "$(is 'c.tune==="race"')" \
 '=(async()=>{player.lap=laps-1;player.s=finishLine-lengthM-3;for(let i=0;i<150&&soundFrame.check().tune!=="last";i++)await new Promise(r=>setTimeout(r,5));const c=soundFrame.check();window.early=[c.started-c.ctx.currentTime>.4,soundFrame.raised(),music()>.01];return early.join()+", bar in "+(c.started-c.ctx.currentTime).toFixed(2)})()' 'assert=early.join()==="true,false,true"' \
 KeyR:.05 :.95 '=(async()=>{let top=0;for(let i=0;i<20;i++){top=Math.max(top,music());await new Promise(r=>setTimeout(r,25))}window.rest=top;return "music in the next countdown "+top.toFixed(4)})()' 'assert=countdown>0&&rest<.002' \
 ArrowUp:2 "$(is 'c.tune==="race"&&!soundFrame.raised()')" '=player.s=lengthM-3;1' ArrowUp:.45 "$(is 'cup&&player.lap===2&&c.tune==="race"&&!soundFrame.raised()')" '=player.lap=laps-1;player.s=finishLine-lengthM-8;1' ArrowUp:2.8 "$(is 'c.tune==="last"&&soundFrame.raised()')"
# A pause in the middle of a Still Soda's warning holds the record at the speed it had.
drive KeyV:.2 "$ready" Enter:.1 ArrowUp:2.6 \
 '=reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=55+p.i*15;p.v=40;p.x=p.i?6:0;p.safe=p.i>1?99:0}player.safe=0;cars[1].s=player.s-15;cars[1].item=6;fire(cars[1]);!!player.threat' \
 ArrowUp:.4 "$(is 'c.freeze==="slowing"&&c.rate<.95')" Escape:.05 :.15 '=window.was=soundFrame.check().rate' :1.6 "$(is 'state==="paused"&&Math.abs(c.rate-was)<.001&&was>.4&&was<.95&&!c.seat[0].warning')" \
 Escape:.05 "$(is '!!c.seat[0].warning&&h("warn6:0")===2')" '=(async()=>{const seen=[];for(let i=0;i<12&&soundFrame.check().freeze!=="silent";i++){seen.push(soundFrame.check().rate);await new Promise(r=>setTimeout(r,25))}window.seen=seen;return "held at "+was.toFixed(3)+", then "+seen.map(x=>x.toFixed(2)).join(" ")})()' \
 'assert=seen.length>4&&seen.every((x,i)=>x<=was+.001&&(!i||x<=seen[i-1]+.001))&&seen.at(-1)<was' ArrowUp:2.6 "$(is '!c.freeze&&c.rate===1&&h("slowing")===1')"
}
fallback() {
# One file gone must not take the others with it: Ogg missing brings the MP3, both missing only that sound.
drive '=window.net=fetch;window.fetch=(u,...a)=>net(/tick.ogg|(go|lap)[.]/.test(u)?"sound/none":u,...a);1' KeyV:.2 '=(async()=>{for(let i=0;i<80&&Object.keys(soundFrame.check().buffers).length<soundFrame.check().names.length-2;i++)await new Promise(r=>setTimeout(r,100));return 1})()' \
 "$(is 'c.names.filter(n=>!c.buffers[n]).sort().join()==="go,lap"&&!!c.failed&&c.format==="ogg"&&$("enableSound").hidden')"
# A tab nobody sees is silent and goes on when it shows again, with the band and with the old oscillators.
rest='=(async()=>{const see=async h=>{Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"));await new Promise(r=>setTimeout(r,100));return _audio.state};window.rested=[await see(true),(_unlockSound(),await see(true)),await see(false)].join();dispatchEvent(new Event("pagehide"));await new Promise(r=>setTimeout(r,100));rested+=","+_audio.state;dispatchEvent(new Event("pageshow"));await new Promise(r=>setTimeout(r,100));return rested+=","+_audio.state})()'
# MP3 stands in where a browser cannot read Ogg Opus. Without any files the race is whole and silent.
drive '=(()=>{const d=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(b,y,n){if(new Uint8Array(b)[0]===79)return Promise.reject(Error("no Opus"));return d.call(this,b,y,n)};return 1})()' KeyV:.2 "$ready" "$whole" 'assert=soundFrame.check().format==="mp3"' "$rest" 'assert=rested==="suspended,suspended,running,suspended,running"'
# When the network is back the band comes in, also in the middle of a race.
drive '=window.net=fetch;window.fetch=()=>Promise.reject(Error("offline"));1' KeyV:.2 Enter:.1 ArrowUp:5 'assert=player.v>25&&state==="playing"&&!synth&&!Object.keys(soundFrame.check().buffers).length&&!!soundFrame.check().failed&&!$("enableSound").hidden&&$("enableSound").innerText.includes("Retry")' \
 '=fetch=net;dispatchEvent(new Event("online"));1' ArrowUp:2.5 "$ready" "$whole" ArrowUp:.3 "$(is 'c.tune==="race"&&$("enableSound").hidden')"
HASH='#seed=5&sound=synth' drive KeyV:.2 Enter:.1 ArrowUp:3 'assert=synth&&onCue===null&&typeof soundFrame==="undefined"&&!!motor' "$rest" 'assert=rested==="suspended,suspended,running,suspended,running"'
}
if [ $# = 0 ]; then race; drinks; shutter; midnight; four; modes; turns; fallback; else "$1"; fi
