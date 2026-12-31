#!/bin/bash
# Music and effects in a real browser at real speed. The player counts what it played and a meter reads
# the output, so the checks need no ears. Run one part with: bash tools/sound.sh race
set -eu
cd "$(dirname "$0")/.."
export REAL=1 WIDTH=960 HEIGHT=600
# A key followed by a colon lasts through a frame. Keep holding the keys
# until the actual game or audio state arrives, with a 15 s deadline.
is() { echo "until=(()=>{const c=soundFrame.check(),h=n=>c.heard[n]||0;return $1})()"; }
ready="$(is 'c.names.every(n=>c.buffers[n])')"
whole="$(is 'c.names.every(n=>c.buffers[n])&&!c.failed&&!synth')"
meter='=(()=>{const c=soundFrame.check();window.peak=0;window.power={trim:[],duck:[],effects:[]};for(const n in power){const m=c.ctx.createScriptProcessor(4096,2,1);c[n].connect(m);m.connect(c.ctx.destination);m.onaudioprocess=e=>{let q=0;for(const k of [0,1])for(const v of e.inputBuffer.getChannelData(k)){if(n==="trim")peak=Math.max(peak,Math.abs(v));q+=v*v}power[n].push(q/8192)}}return "meter on"})()'
levels='=(()=>{const db=a=>(10*Math.log10(a.reduce((x,y)=>x+y,0)/a.length+1e-12)).toFixed(1);return "peak "+peak.toFixed(3)+", output "+db(power.trim)+" dB, music "+db(power.duck)+" dB, effects "+db(power.effects)+" dB"})()'
drive() { nice -n 19 node tools/drive.mjs "$@"; }
race() {
# M as the first gesture enables sound. Muting and turning the slider
# all the way down both leave a way back after a reload.
drive 'assert=$("enableSound").innerText==="Click for sound"' KeyM: "$ready" \
 'assert=!_muted&&!saved.get("muted")&&_audio.state==="running"&&$("enableSound").hidden&&state==="title"' \
 : KeyM: reload 'assert=_muted&&!$("enableSound").hidden&&$("enableSound").innerText.includes("Muted")' \
 KeyM: 'until=!_muted&&$("enableSound").hidden' \
 '=const v=$("volume").querySelector("input");v.value=0;v.oninput();true' 'assert=!$("enableSound").hidden&&$("enableSound").innerText.includes("Volume 0")' reload \
 'assert=!$("enableSound").hidden&&$("enableSound").innerText.includes("Volume 0")' \
 KeyV: 'until=_audio.state==="running"' Equal: 'assert=soundFrame.check().volume===.1&&$("enableSound").hidden' \
 Minus: 'assert=!$("enableSound").hidden&&$("enableSound").innerText.includes("Volume 0")' \
 KeyM: 'assert=!_muted&&soundFrame.check().volume===.8&&$("enableSound").hidden'
# Wait for the first cue at each transition. Recheck the totals at the
# menu so that a late duplicate cannot slip through the first match.
drive 'assert=!$("enableSound").hidden&&!_audio&&!performance.getEntriesByType("resource").some(r=>r.name.includes("/sound/"))' \
 KeyV: "$ready" "$whole" 'assert=$("enableSound").hidden' "$meter" : "$(is 'c.tune==="menu"')" KeyV: : '=window.selectAt=_audio.currentTime' 'until=_audio.currentTime-selectAt>.05' KeyV: "$(is 'h("select:-1")>1&&player.vehicle===vehicles[0]')" \
 Enter: ArrowUp: "$(is 'time>.25&&h("tick:-1")===3&&h("go:-1")===1&&c.tune==="race"')" '=window.raceAt=soundFrame.check().started' \
 ArrowUp: "$(is 'time>=3.3&&h("pickup:0")===1&&c.seat[0].loop.engine.g.gain.value>.05')" \
 ArrowUp+ArrowRight+Space: "$(is 'time>=4.9&&h("tell1-0:0")===1&&c.seat[0].loop.drift.g.gain.value>.05')" ArrowUp: "$(is 'h("pop:0")===1')" \
 'assert=soundFrame.check().heard["pickup:0"]===1' ArrowUp+KeyX: "$(is '[1,2,3,4,5,6,7].some(i=>h("use"+i+":0"))')" ArrowUp: 'until=time>=6.5' "$levels" \
 '=player.s=diveIn-12;1' ArrowUp: "$(is 'h("splash:0")===1&&c.wash.frequency.value<2500&&c.seat[0].water.frequency.value<4000')" \
 '=player.s=diveOut-10;1' ArrowUp: "$(is 'h("surface:0")===1&&c.wash.frequency.value>9000')" \
 Escape: "$(is 'state==="paused"&&c.wash.frequency.value<6000&&c.effects.gain.value<.01')" \
 Minus: "$(is 'c.volume===.7&&saved.get("volume")===.7')" Equal: Escape: 'until=state==="playing"' \
 '=player.lap=laps-1;player.s=finishLine-lengthM-8;1' ArrowUp: "$(is 'c.tune==="last"&&h("lap:-1")===1&&soundFrame.raised()')" \
 'assert=(()=>{const bars=(soundFrame.check().started-raceAt)/(36.923083/32);return Math.abs(bars-Math.round(bars))<.002})()' \
 '=player.s=finishLine-14;1' ArrowUp: "$(is 'lineFilm.duration>0&&h("line:0")===1&&!c.tune&&!h("win")&&!h("lose")')" \
 : "$(is 'raised&&h("line:0")===1&&(h("win")||h("lose"))===1&&c.seat[0].loop.engine.g.gain.value<.01')" \
 KeyM: : "$(is '_muted&&c.out.gain.value<.01')" KeyM: "$(is '!_muted&&c.tune==="menu"&&h("sulk:-1")===1')" "$levels" 'assert=peak>.05&&peak<1' \
 'assert=(()=>{const h=soundFrame.check().heard
  for(const key of ["go:-1","tell1-0:0","pop:0","splash:0","surface:0","lap:-1","line:0","sulk:-1"]){
   if(h[key]!==1)throw Error(key+" played "+(h[key]||0)+" times")
  }
  return h["tick:-1"]===3
 })()' \
 reload KeyV: "$ready" "$(is 'c.volume===.8')"
}
drinks() {
# Strike the player with each drink and look at the warning, the hit and what follows.
stage='=window.hitMe=id=>{reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=55+p.i*15;p.v=40;p.x=p.i?6:0;p.safe=p.i>1?99:0}for(let i=0;i<35;i++)rememberLane(player);player.safe=0;const p=cars[1];p.s=player.s-(id===4||id===5||id===2?20:-15);p.x=player.x;p.item=id;fire(p);if(player.threat)player.threat.from.v=player.v;return !!player.threat};1'
set -- KeyV: "$ready" "$meter" Enter: ArrowUp: 'until=time>.6' "$stage"
for id in 1 3 4 5; do set -- "$@" "assert=hitMe($id)" ArrowUp: "$(is "h('use$id:0')===1&&h('warn$id:0')===1&&!!c.seat[0].warning")" ArrowUp: "$(is "time>=13&&h('hit$id:0')===1&&!c.seat[0].warning")"; done
set -- "$@" "$(is 'h("snap:0")===1')" '=hitMe(3);player.threat.left=.05;1' ArrowUp: "$(is 'h("hic:0")>=2')" \
 'assert=hitMe(6)' ArrowUp: "$(is 'c.freeze==="slowing"&&c.rate<.9')" \
 'until=player.stuck>0' '=player.stuck=.45' "$(is 'player.stuck>0&&c.freeze==="silent"&&c.still.gain.value<.01&&c.effects.gain.value<.01')" \
 ArrowUp: "$(is 'h("thaw:0")===1&&!c.freeze&&c.rate===1&&c.still.gain.value>.9&&h("back in")===1')" \
 '=hitMe(1);player.guard=3;player.reflect=3;1' ArrowUp: "$(is 'h("block:0")===1&&h("hit7:0")===1')" \
 '=hitMe(1);cars[1].threat=null;player.item=7;fire(player);1' ArrowUp: "$(is 'time>=10.4&&h("use7:0")===1&&!c.seat[0].warning')" "$levels" 'assert=peak<1'
drive "$@"
}
shutter() {
# A Still Soda: one click for whoever throws it, then silence if somebody at the screen is caught.
aim='=window.aim=(from,...to)=>{reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=300+p.i*200;p.v=40;p.x=p.i%2?4:-4;p.safe=99}from.s=60;from.safe=0;to.forEach((o,i)=>{o.s=75+i*9;o.safe=0});from.item=6;fire(from);window.meterTape=[];return to.every(o=>o.threat)}'
tap='=(()=>{const c=soundFrame.check(),m=c.ctx.createScriptProcessor(1024,2,1);c.trim.connect(m);m.connect(c.ctx.destination);window.meterTape=[];m.onaudioprocess=e=>{let q=0;for(const k of [0,1])for(const v of e.inputBuffer.getChannelData(k))q=Math.max(q,Math.abs(v));meterTape.push([performance.now(),q,cars.slice(0,seats).some(p=>p.stuck)])};return 1})()'
quiet='=(()=>{const s=meterTape.filter(x=>x[2]),t=s[0]?.[0],late=s.filter(x=>x[0]>t+190&&x[0]<t+430).map(x=>x[1]),click=s.filter(x=>x[0]<t+150).map(x=>x[1]);window.loud=Math.max(...click);window.rest=Math.max(...late);return "click "+loud.toFixed(3)+", then "+rest.toFixed(5)+" in "+late.length+" blocks"})()'
drive KeyV: "$ready" Enter: ArrowUp: 'until=time>.6' "$aim" 'assert=aim(player,cars[1],cars[2])' ArrowUp: "$(is 'time>=13&&player.hitCount===2&&h("shutter:0")===1&&!h("silence")&&c.tune==="race"')"
drive Digit2: "$ready" Enter: ArrowUp+KeyW: 'until=time>.6' "$aim" "$tap" 'assert=aim(cars[0],cars[1])' ArrowUp+KeyW: "$(is 'time>=12.2&&cars[0].hitCount===1&&h("shutter:0")===1&&!h("shutter:1")&&h("silence")===1&&h("thaw:1")===1')" "$quiet" 'assert=loud>.05&&rest<.001' \
 'assert=aim(cars[3],cars[0],cars[1])' ArrowUp+KeyW: "$(is 'time>=12.8&&(cars[3].hitCount===1||cars[3].hitCount===2)')" "$(is 'h("shutter:0")===1&&!h("shutter:1")&&h("silence")===2')"
}
midnight() {
# The New Year course: its files come when it is chosen, the garage is silent, and the race counts down.
party="$(is 'c.newYear.every(n=>c.buffers[n])')"
log='=window.c0=n=>soundFrame.check().buffers[n];window.said=[];window.heardOf=(n)=>said.filter(x=>x[0].startsWith(n));1'
watch='=(()=>{
 const c=soundFrame.check(),s=c.ctx.createBufferSource.bind(c.ctx)
 window.strokes=[]
 c.ctx.createBufferSource=()=>{
  const n=s(),go=n.start.bind(n),stop=n.stop.bind(n)
  n.start=(at=0,o)=>{
   const name=c.newYear.find(k=>c.buffers[k]===n.buffer),now=c.ctx.currentTime
   if(name)said.push([name,Math.max(at,now)])
   if(name==="twelve"){
    const stroke={at,lead:at-now,rate:n.playbackRate.value}
    strokes.push(stroke);n.stop=t=>{stroke.cancelled=true;stop(t)}
   }
   return go(at,o)
  }
  return n
 }
 return 1
})()'
# Follow the actual sources through a pause, a Still Soda and a switch to the last lap.
interrupt='=(()=>{
 const ctx=soundFrame.check().ctx,queue=()=>strokes.filter(v=>!v.cancelled&&v.at>ctx.currentTime)
 const tick=options=>soundFrame(0,{...musicState(),...options})
 cue("midnight",null,player.obj.position);tick()
 const before=queue()
 show("paused");tick()
 if(before.length<2||queue().length)throw Error("clock during pause")
 show("playing");tick()
 const back=queue()
 tick({muted:true})
 if(!back.length||back.some(v=>v.cancelled))throw Error("resume or mute changed clock phase")
 player.threat={id:6,left:1};tick()
 if(back.some(v=>v.cancelled))throw Error("clock stopped while slowing")
 player.threat=null;player.stuck=1.35;tick({hush:true})
 if(back.some(v=>v.cancelled))throw Error("clock stopped in silence")
 window.sodaStart=ctx.currentTime
 return true
})()'
changeKey='=(()=>{
 const tick=()=>soundFrame(0,musicState())
 cue("midnight",null,player.obj.position);tick()
 player.lap=laps;tick()
 window.change=soundFrame.check().started
 return true
})()'
drive KeyV: "$ready" "$log" "$watch" 'assert=!soundFrame.check().newYear.some(c0)&&!performance.getEntriesByType("resource").some(r=>/burst|twelve|gate\d/.test(r.name))' \
 Tab: : Tab: : Tab: : Tab: 'assert=circuits[zone].midnight' '=clock=18.5;1' "$party" 'until=clock>=21.1' 'assert=said.length===0' "$meter" \
 Enter: ArrowUp: 'until=time>.6' '=said.length=0;botReady=Infinity;for(const p of cars){p.safe=99;p.s=p.i*9;p.x=p.i%2*8-4}clock=19.4;1' 'until=clock>=24.8&&heardOf("twelve").length>=12' \
 '=JSON.stringify(said.map(x=>[x[0],+(x[1]-said[0][1]).toFixed(2)]))' \
 'assert=strokes.length===12&&strokes.every(v=>!v.cancelled&&v.rate===1)&&strokes.some(v=>v.lead>.45)' \
 'assert=(()=>{const t=heardOf("twelve").map(x=>x[1]),b=36.923083/128;return t.length===12&&t.every((x,i)=>!i||Math.abs(x-t[i-1]-b)<.005)&&Math.abs((t[0]-soundFrame.check().started)/b%1-.5)>.48})()' \
 'assert=(()=>{const b=heardOf("burst").map(x=>x[1]);return b.length>4&&b.every((x,i)=>!i||x-b[i-1]>.2)&&new Set(heardOf("burst").map(x=>x[0])).size===3})()' "$levels" 'assert=peak<1' \
 '=said.length=0;player.s=lengthM-225;player.v=46;player.x=0;1' 'until=player.s>=lengthM' '=heardOf("gate").map(x=>x[0]).join()' \
 'assert=heardOf("gate").map(x=>x[0]).join()==="gate10,gate9,gate8,gate7,gate6,gate5,gate4,gate3,gate2,gate1"' "$levels" 'assert=peak<1&&!soundFrame.check().failed' \
 '=strokes.length=0;clock=2;true' "$interrupt" \
 "$(is 'c.freeze==="silent"&&c.effects.gain.value<.01&&c.ctx.currentTime>sodaStart+.7')" \
 'assert=strokes.some(v=>!v.cancelled&&v.at>sodaStart+.6)' \
 "$(is '!c.freeze&&c.effects.gain.value>.9&&c.ctx.currentTime>sodaStart+4')" \
 'assert=(()=>{const t=strokes.filter(v=>!v.cancelled),beat=36.923083/128
  return t.length===12&&t.every((v,i)=>!i||Math.abs(v.at-t[i-1].at-beat)<.005)
 })()' \
 "$changeKey" 'until=strokes.some(v=>!v.cancelled&&v.at>change+.2)' \
 'assert=strokes.filter(v=>!v.cancelled&&v.at>=change-.001).every(v=>Math.abs(v.rate-2**(2/12))<.001)&&strokes.some(v=>!v.cancelled&&Math.abs(v.at-change)<.001)' \
 Escape: KeyQ: 'assert=state==="title"&&strokes.every(v=>v.cancelled||v.at<=soundFrame.check().ctx.currentTime)' '=said.length=0;clock=18.9;1' 'until=clock>=21.4' 'assert=said.length===0'
}
four() {
drive Digit4: "$ready" "$meter" KeyB: KeyN: KeyH: \
 "$(is '[1,2,3].every(i=>h("select:"+i)===1)&&new Set(c.seat.slice(1).map(s=>s.pan.pan.value.toFixed(1))).size===3')" Enter: ArrowUp+KeyW+KeyI+Numpad8: \
 "$(is 'time>4&&[0,1,2,3].every(i=>c.seat[i].loop.engine.g.gain.value>.03)&&new Set(c.seat.map(s=>s.pan.pan.value.toFixed(1))).size===4')" \
 '=for(let i=0;i<4;i++)cue("tell",cars[i],1);1' "$(is '[0,1,2,3].every(i=>h("tell1-"+i+":"+i)>=1)')" "$levels" \
 '=cars[2].s=diveIn-10;1' ArrowUp+KeyW+KeyI+Numpad8: "$(is 'c.seat[2].water.frequency.value<4000&&c.seat[0].water.frequency.value>9000&&c.wash.frequency.value>5000&&c.wash.frequency.value<12000')" \
 '=for(let i=0;i<4;i++)for(const n of ["pop","hit"])cue(n,cars[i],n==="hit"?1:2);1' 'until=time>6' "$levels" 'assert=peak>.05&&peak<1' \
 '=(()=>{const t=performance.now();for(let i=0;i<2000;i++)soundFrame(.016,musicState());return "sound costs "+((performance.now()-t)/2000).toFixed(3)+" ms a frame with four seats"})()' \
 "$(is 'c.seat.every(s=>Object.keys(s.loop).length===4)')" Escape: KeyQ: Digit1: Enter: ArrowUp: "$(is 'time>1&&seats===1&&c.seat.map(s=>Object.keys(s.loop).length).join()==="4,0,0,0"&&c.seat[0].loop.engine.g.gain.value>.05')"
}
modes() {
# The title card plays the gramophone, the time trial keeps it, Cap Chase speeds up for its last ten seconds.
REEL=1 drive KeyV: "$ready" Enter: "$(is 'reel.act==="card"&&c.tune==="rag"&&h("needle:-1")===1&&!h("tick:-1")')" "$(is 'c.tune===""&&h("tick:-1")>=1')" "$(is 'c.tune==="race"&&h("tick:-1")===3')"
drive KeyT: "$ready" Enter: ArrowUp: "$(is 'time>1&&trial&&c.tune==="rag"')" Escape: KeyQ: KeyG: Enter: ArrowUp: "$(is 'time>1&&chase&&c.tune==="race"')" \
 '=takeCap(player);1' "$(is 'h("cap:0")===1')" '=lock=0;cars[1].v=30;takeCap(cars[1]);1' "$(is 'h("caplost:0")===1')" '=time=chaseLength-9.9;1' ArrowUp: "$(is 'c.tune==="last"')"
}
turns() {
# The band turns to the last lap on a bar. Until then the old tune is heard, in its own key. A restart
# before that bar silences both, and nothing plays into the next countdown.
ear='=(()=>{const c=soundFrame.check(),m=c.ctx.createAnalyser();m.fftSize=2048;c.still.connect(m);window.music=()=>{const x=new Float32Array(2048);m.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))};return 1})()'
drive KeyV: "$ready" "$ear" KeyP: Enter: ArrowUp: "$(is 'time>.35&&c.tune==="race"')" \
 '=player.lap=laps-1;player.s=finishLine-lengthM-3;1' 'until=soundFrame.check().tune==="last"' '=(()=>{const c=soundFrame.check();window.early=[c.started-c.ctx.currentTime>.4,soundFrame.raised(),music()>.01];return early.join()+", bar in "+(c.started-c.ctx.currentTime).toFixed(2)})()' 'assert=early.join()==="true,false,true"' \
 KeyR: : 'until=countdown>0&&countdown<.9' '=(async()=>{let top=0;for(let i=0;i<20;i++){top=Math.max(top,music());await new Promise(r=>setTimeout(r,25))}window.rest=top;return "music in the next countdown "+top.toFixed(4)})()' 'assert=countdown>0&&rest<.002' \
 ArrowUp: "$(is 'time>.2&&c.tune==="race"&&!soundFrame.raised()')" '=player.s=lengthM-3;1' ArrowUp: "$(is 'cup&&player.lap===2&&time>.2&&c.tune==="race"&&!soundFrame.raised()')" '=player.lap=laps-1;player.s=finishLine-lengthM-8;1' ArrowUp: "$(is 'c.tune==="last"&&soundFrame.raised()')"
# A pause in the middle of a Still Soda's warning holds the record at the speed it had.
drive KeyV: "$ready" Enter: ArrowUp: 'until=time>.6' \
 '=reset();countdown=0;time=10;botReady=Infinity;for(const p of cars){p.s=55+p.i*15;p.v=40;p.x=p.i?6:0;p.safe=p.i>1?99:0}player.safe=0;cars[1].s=player.s-15;cars[1].item=6;fire(cars[1]);!!player.threat' \
 ArrowUp: "$(is 'c.freeze==="slowing"&&c.rate<.95')" Escape: : "$(is 'state==="paused"&&c.freeze==="held"')" '=window.was=soundFrame.check().rate;window.pauseAt=_audio.currentTime' 'until=_audio.currentTime-pauseAt>1.6' "$(is 'state==="paused"&&Math.abs(c.rate-was)<.001&&was>.4&&was<.95&&!c.seat[0].warning')" \
 Escape: "$(is '!!c.seat[0].warning&&h("warn6:0")===2')" '=(async()=>{const seen=[];for(let i=0;i<12&&soundFrame.check().freeze!=="silent";i++){seen.push(soundFrame.check().rate);await new Promise(r=>setTimeout(r,25))}window.seen=seen;return "held at "+was.toFixed(3)+", then "+seen.map(x=>x.toFixed(2)).join(" ")})()' \
 'assert=seen.length>4&&seen.every((x,i)=>x<=was+.001&&(!i||x<=seen[i-1]+.001))&&seen.at(-1)<was' ArrowUp: "$(is 'time>12.5&&!c.freeze&&c.rate===1&&h("slowing")===1')"
}
fallback() {
# One file gone must not take the others with it: Ogg missing brings the MP3, both missing only that sound.
drive '=window.net=fetch;window.fetch=(u,...a)=>net(/tick.ogg|(go|lap)[.]/.test(u)?"sound/none":u,...a);1' KeyV: \
 "$(is 'c.names.filter(n=>!c.buffers[n]).sort().join()==="go,lap"&&!!c.failed&&c.format==="ogg"&&$("enableSound").hidden')"
# A single playable effect is no substitute for the engine and music.
drive '=window.net=fetch;window.fetch=(u,...a)=>u.includes("tick.")?net(u,...a):Promise.reject(Error("offline"));1' KeyV: \
 "$(is '!!c.failed&&c.buffers.tick&&Object.keys(c.buffers).length===1&&!$("enableSound").hidden&&$("enableSound").innerText.includes("Retry")')" \
 '=fetch=net;1' KeyM: "$ready" "$whole" "$(is '!_muted&&c.tune==="menu"&&$("enableSound").hidden')"
# A tab nobody sees is silent and goes on when it shows again, with the band and with the old oscillators.
rest='=(async()=>{
 const waitFor=async expected=>{
  const end=performance.now()+5000
  while(_audio.state!==expected&&performance.now()<end)await new Promise(r=>setTimeout(r,20))
  return _audio.state
 }
 const see=h=>{
  Object.defineProperty(document,"hidden",{value:h,configurable:true})
  document.dispatchEvent(new Event("visibilitychange"))
  return waitFor(h?"suspended":"running")
 }
 window.rested=[await see(true),(_unlockSound(),await see(true)),await see(false)].join()
 dispatchEvent(new Event("pagehide"));rested+=","+await waitFor("suspended")
 dispatchEvent(new Event("pageshow"));return rested+=","+await waitFor("running")
})()'
# MP3 stands in where a browser cannot read Ogg Opus. Without any files the race is whole and silent.
drive '=(()=>{const d=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(b,y,n){if(new Uint8Array(b)[0]===79)return Promise.reject(Error("no Opus"));return d.call(this,b,y,n)};return 1})()' KeyV: "$ready" "$whole" 'assert=soundFrame.check().format==="mp3"' "$rest" 'assert=rested==="suspended,suspended,running,suspended,running"'
# When the network is back the band comes in, also in the middle of a race.
drive '=window.net=fetch;window.fetch=()=>Promise.reject(Error("offline"));1' KeyV: Enter: ArrowUp: 'until=player.v>25&&state==="playing"&&!synth&&!Object.keys(soundFrame.check().buffers).length&&!!soundFrame.check().failed&&!$("enableSound").hidden&&$("enableSound").innerText.includes("Retry")' \
 '=fetch=net;dispatchEvent(new Event("online"));1' ArrowUp: "$ready" "$whole" ArrowUp: "$(is 'c.tune==="race"&&$("enableSound").hidden')"
HASH='#seed=5&sound=synth' drive KeyV: Enter: ArrowUp: 'until=time>1&&synth&&onCue===null&&typeof soundFrame==="undefined"&&!!motor' "$rest" 'assert=rested==="suspended,suspended,running,suspended,running"'
}
if [ $# = 0 ]; then race; drinks; shutter; midnight; four; modes; turns; fallback; else "$1"; fi
