// Music and recorded effects. The rules call cue(name,car,detail), the frame calls soundFrame(dt,mix).
// Speed, pressure, warnings and hiccups are read from the cars. Nothing here changes the race.
// Every file is fetched after the first press. A sound that is not there yet, or never comes, is silent.
// This is the one switch: #sound=synth goes back to the oscillators in engine.js.
const soundLook=launchParam('sound')==='synth'?'synth':'band'
if(soundLook==='band')window.soundFrame=(()=>{
synth=false
// Exact seconds of each loop, then its bars if the tune may change on a bar line. A file holds 150 ms
// of the other end on both sides, so what a codec pads never reaches the loop.
const pad=.15,loops={menu:[19.198021],rag:[21.887021],race:[36.923083,32],last:[32.542375,32],engine:[1.6],drift:[1.5],air:[2],under:[4]}
// The records play in the garage, on the title card, on the podium and in the time trial. The band plays the races.
const tunes={menu:-7,rag:-6,race:-5,last:-5,win:-5,lose:-6},beds=['engine','drift','air','under']
// Level in dB. room is heard by everybody, tuned follows the tune, gap stops a rattle, duck dips the music.
const shots={
 tick:{db:-6,room:1},go:{db:-5,room:1},lap:{db:-5,room:1},select:{db:-11},needle:{db:-9,room:1},sulk:{db:-10,room:1},
 pop:{db:-4},link:{db:-7,tuned:1},surf:{db:-9,gap:.4},strip:{db:-7},pickup:{db:-7},tab:{db:-5,tuned:1},
 wall:{db:-8,gap:.35},bump:{db:-9,gap:.25},land:{db:-8},splash:{db:-5},surface:{db:-8},up:{db:-14,tuned:1},down:{db:-15,tuned:1},
 use1:{db:-5},use2:{db:-6},use3:{db:-6},use4:{db:-6},use5:{db:-6},use6:{db:-6},use7:{db:-6},
 hit1:{db:-3,duck:5},hit2:{db:-4,duck:4},hit3:{db:-4,duck:4},hit4:{db:-3,duck:8},hit5:{db:-4,duck:4},hit7:{db:-5},
 hic:{db:-5},snap:{db:-6},thaw:{db:-7},shutter:{db:-5,gap:.5},
 burst1:{db:-6,room:1},burst2:{db:-6,room:1},burst3:{db:-6,room:1},twelve:{db:-4,room:1,tuned:1},block:{db:-4,duck:3},cap:{db:-4,duck:3},caplost:{db:-4,duck:4},line:{db:-5}
}
for(let i=1;i<=10;i++)shots['gate'+i]={db:-6,tuned:1}
for(let i=0;i<4;i++){shots['tell1-'+i]={db:-7,tuned:1};shots['tell2-'+i]={db:-5,tuned:1}}
// Only the course where midnight strikes needs these. They are fetched when it is chosen.
const newYear=Object.keys(shots).filter(name=>/^(burst|twelve|gate)/.test(name))
const warnings=[1,2,3,4,5,6].map(i=>'warn'+i),warningTime=2.1,warningLevel=-7
// Each seat stands between the speakers about where its picture is, and its motor has a pitch of its own.
const places=[[0],[-.7,.7],[-.45,.45,-.95],[-.45,.45,-.95,.95]],pitch=[1,1.12,.9,1.25]
const level=d=>10**(d/20)
// Across runs to the left as the audience sees it.
const garagePlace=i=>clamp(-(($('join').hidden?lineupGrid:lineupRow)[seats].at[i][0])/4.5,-.9,.9)
const all=['tick','go','race','select','engine','drift','tell1-0','pop','tell2-0','pickup',...Object.keys(tunes),...beds,...warnings,...Object.keys(shots)].filter(name=>!newYear.includes(name))
let volume=clamp(+saved.get('volume',.8)||0),format='ogg',loading=null,failed=''
let ctx,out,trim,wash,duck,still,effects,room,seat=[]
let tune=null,wanted='',stingEnd=0,sulkAt=0,raced=false,called=false,counting=false,held=0,freeze='',rank=[0,0,0]
const buffers={},last={},worn={},heard={},voices=new Map()

const decode=bytes=>new Promise((yes,no)=>ctx.decodeAudioData(bytes,yes,no)?.catch(no))
async function fetchSound(name){
 let error,unread=false
 for(const type of format==='ogg'?['ogg','mp3']:['mp3']){
  const r=await fetch('sound/'+name+'.'+type)
  if(!r.ok){error=Error(name+' '+r.status);continue}
  const bytes=await r.arrayBuffer()
  try{buffers[name]=await decode(bytes);if(unread)format=type;return}
  catch(e){error=e;unread=true}                      // no Ogg Opus here: older Safari
 }
 throw error
}
// Asks for what is still missing. When the network was away it asks again, ever more seldom.
const asked=new Set(all)
let again=0,tries=0
function load(names=[]){
 for(const name of names)asked.add(name)
 const queue=[...asked].filter(name=>!buffers[name])
 return loading=fetchAll(queue).then(()=>{failed='';tries=0;soundHint();return true},e=>{
  failed=e.message;again=performance.now()+min(30000,1000*2**tries++);soundHint();return false
 })
}
async function fetchAll(queue){
 if(!queue.length)return
 let error
 // The first one settles the format for the rest. Should it be missing, the others still come.
 try{await fetchSound(queue.shift())}catch(e){error=e}
 await Promise.all(Array.from({length:6},async()=>{
  while(queue.length){const name=queue.shift();try{await fetchSound(name)}catch(e){error=e}}
 }))
 if(error)throw error
}
function gain(to,value=1){const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
function filter(to){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=20000;f.Q.value=.4;f.connect(to);return f}
function wire(){
 ctx=_audio
 trim=gain(ctx.destination,level(-3))                // the compressor lifts what it holds down
 const guard=ctx.createDynamicsCompressor();guard.threshold.value=-5;guard.knee.value=3;guard.ratio.value=14;guard.attack.value=.003;guard.release.value=.16
 guard.connect(trim);out=gain(guard,0)
 wash=filter(out);duck=gain(wash);still=gain(duck)
 effects=gain(out);room=gain(effects)
 for(let i=0;i<4;i++){
  const pan=ctx.createStereoPanner();pan.connect(effects)
  // The shutter has a way of its own past the effects: it is the last thing heard before the silence.
  const shutter=ctx.createStereoPanner();shutter.connect(out)
  const water=filter(pan);seat[i]={pan,water,shutter,bus:gain(water),loop:{},warning:null,hiccups:0,gates:0}
 }
}
const glide=(param,value,t=.06)=>param.setTargetAtTime(value,ctx.currentTime,t)
function source(name,to,db,{rate=1,at=0,offset=0}={}){
 const s=ctx.createBufferSource(),g=gain(to,level(db));s.buffer=buffers[name];s.playbackRate.value=rate
 if(loops[name]){s.loop=true;s.loopStart=pad;s.loopEnd=pad+loops[name][0];offset+=pad}
 s.connect(g);s.start(at,offset);s.onended=()=>{g.disconnect();voices.delete(s)}
 return {s,g,name}
}
function fade(v,at=ctx.currentTime,length=.06){v.g.gain.cancelScheduledValues(at);v.g.gain.setTargetAtTime(0,at,length/3);v.s.stop(at+length*2)}
function count(key){heard[key]=(heard[key]||0)+1}
const crowd=()=>[0,2,3.5,4.5][seats-1]
function shot(name,p,{db=0,at=0,rate=1,side=null}={}){
 const spec=shots[name];if(!spec||!buffers[name])return
 const i=spec.room||!p?-1:p.i,key=name+':'+i,now=ctx.currentTime,since=now-(last[key]??-9)
 if(since<(spec.gap||.04)||voices.size-(bell?.pending.length||0)>=28)return
 if(spec.gap){
  // A pack rubs shoulders all the time. No two knocks are alike, and a row of them gets quieter.
  worn[key]=max(0,(worn[key]||0)-since/1.2)+1
  db-=min(7,2*(worn[key]-1));rate*=.92+.16*Math.random()
 }
 last[key]=now;count(key)
 if(spec.tuned&&inLast(at))rate*=2**(2/12)  // the band plays the last lap a tone up
 if(name==='shutter')seat[i].shutter.pan.value=places[seats-1][i]
 let place=null
 if(side!==null){place=ctx.createStereoPanner();place.pan.value=side;place.connect(room)}
 const v=source(name,place||(i<0?room:name==='shutter'?seat[i].shutter:seat[i].bus),spec.db+db-(i<0?0:crowd()*.6),{rate,at})
 voices.set(v.s,v)
 if(spec.duck&&db>-3){
  duck.gain.cancelScheduledValues(now);duck.gain.setTargetAtTime(level(-spec.duck/seats),now,.02);duck.gain.setTargetAtTime(1,now+.45,.3)
 }
}
function hushVoices(keep){for(const [s,v] of voices)if(!keep||s.buffer!==buffers[keep])fade(v);for(const me of seat)if(me.warning){fade(me.warning);me.warning=null}}

// ---- the music follows the race
function barAfter(t){
 const [length,bars]=loops[tune.name],bar=length/bars
 return tune.started+Math.ceil((t-tune.started)/bar)*bar
}
// Until that bar the tune before it is still heard, and still in its own key.
let leaving=null
const inLast=(at=0)=>tune?.name==='last'&&max(at,ctx.currentTime)>=tune.started-.01
function play(name){
 const now=ctx.currentTime;let at=now+.02,out=.35
 if(tune){
  // The band turns the page on a bar line. A snare roll of .55 s leads into it.
  if(name==='last'&&tune.name==='race'&&!freeze){at=barAfter(now+.6);out=.06;shot('lap',null,{at:at-.55})}
  if(leaving?.until>now)fade(leaving,now+.02,.06)
  fade(tune,at,out);leaving=tune;leaving.until=at+out*2
 }
 tune=null;freeze='';glide(still.gain,1,.02)
 if(!name)return
 if(name==='rag'&&countdown){shot('needle');at=now+.35}
 tune=source(name,still,tunes[name],{at});tune.started=at;count(name)
}
// A phone that draws a friend's race (pocket.js) plays the band for its own driver: the last lap,
// the dive, the Still Soda and the result are that seat's. Its own moments are its pad's to play.
const mine=p=>!pocketView||p.i===ownSeat
function finalStretch(){
 if(trial)return false
 if(chase)return time>chaseLength-10
 return cars.some(p=>p.human&&mine(p)&&musicState(p).lastLap)
}
function direct(){
 if(reel.act==='shut')return ''
 if(state==='playing'||state==='paused'){
  raced=true;called=false
  if(countdown>0)return reel.act==='card'||wanted==='rag'&&!counting?'rag':''
  return trial?'rag':finalStretch()?'last':'race'
 }
 if(state==='won'||state==='over'){
  const sting=state==='won'&&(!pocketView||hero===ownSeat)?'win':'lose'
  if(raced){
   stopClock()
   // The shot of the line belongs to the bell and the crowd. The music of the results comes with the podium.
   if(lineFilm.duration){
    if(!called){
     called=true;hushVoices('line')
     if(!cars.some(p=>p.human&&ctx.currentTime-(last['line:'+p.i]??-9)<.5))shot('line',player,{db:-2})
    }
    return ''
   }
   if(!buffers[sting])return ''
   raced=false;hushVoices('line')
   stingEnd=ctx.currentTime+buffers[sting].duration
   if(!trial)sulkAt=stingEnd-.3
   return sting
  }
  if(ctx.currentTime<stingEnd&&(wanted==='win'||wanted==='lose'))return wanted
 }
 raced=false
 return 'menu'
}
// Still Soda. The record slows while the warning runs, then the whole room is silent for as long as
// somebody at the screen is stuck. The band comes back in on a bar line.
// A pause holds the record at the speed it had, and it slows on from there.
let slow=null
const slowed=now=>slow?slow.from+(.3-slow.from)*clamp((now-slow.at)/slow.length):1
const turning=now=>leaving?.until>now?[tune,leaving]:[tune]
function holdStill(hush){
 const banded=tune&&loops[tune.name]&&state==='playing'&&!countdown
 const threat=cars.find(p=>p.human&&mine(p)&&p.threat?.id===6)?.threat
 const now=ctx.currentTime
 if(hush){
  if(freeze!=='silent'){freeze='silent';glide(still.gain,0,.008);glide(effects.gain,0,.008);count('silence')}
 }else if(threat&&banded){
  if(freeze!=='slowing'){
   if(!freeze){slow=null;count('slowing')}
   slow={from:freeze==='held'?slow.from:1,at:now,length:max(.02,threat.left)};freeze='slowing'
   for(const {s} of turning(now)){s.playbackRate.setValueAtTime(slow.from,now);s.playbackRate.linearRampToValueAtTime(.3,now+slow.length)}
  }
 }else if(threat&&tune&&state==='paused'&&(freeze==='slowing'||freeze==='held')){
  if(freeze==='slowing'){
   slow.from=slowed(now);freeze='held'
   for(const {s} of turning(now)){s.playbackRate.cancelScheduledValues(now);s.playbackRate.setValueAtTime(slow.from,now)}
  }
 }else if(freeze){
  freeze='';glide(still.gain,1,.01)
  if(banded){
   const [length,bars]=loops[tune.name],bar=bars?length/bars:0,name=tune.name
   const offset=bar?mod(Math.round((now-tune.started)/bar)*bar,length):mod(now-tune.started,length)
   for(const v of turning(now))fade(v,now,.03)
   leaving=null;tune=source(name,still,tunes[name],{offset});tune.started=now-offset;count('back in')
  }
 }
 glide(effects.gain,hush?0:state==='paused'?0:1,hush?.008:.04)
}

// ---- what every seat hears of its own kart
function mixSeat(p,active){
 const me=seat[p.i],here=active&&p.i<seats&&!p.finish&&!pocketView
 // Somebody who left takes their motor along.
 if(p.i>=seats)for(const name in me.loop){fade(me.loop[name]);delete me.loop[name]}
 for(const name of beds)if(here&&!me.loop[name]&&buffers[name])me.loop[name]=source(name,me.bus,-90)
 const set=(name,db,rate)=>{
  const v=me.loop[name];if(!v)return
  glide(v.g.gain,here&&db>-60?level(db):0,.05);if(rate)glide(v.s.playbackRate,rate,.05)
 }
 if(here)glide(me.pan.pan,places[seats-1][p.i],.02)
 const speed=clamp(p.v/64),less=crowd(),stopped=p.stuck||p.rewind
 // Three gears, and a boost pulls past the last one. A heavy kart is lower, a light one higher.
 const gear=mod(p.v,17)/17,body=p.vehicle.heavy?.87:p.vehicle.accel>vehicles[0].accel?1.12:1
 set('engine',stopped?-90:-16+4*speed-less,(.5+.42*speed+.07*gear+(p.boost||p.jet?.12:0))*body*(seats>1?pitch[p.i]:1))
 set('drift',p.drift&&!p.air&&!stopped?-19+7*p.pressure-less:-90,.85+.5*p.pressure)
 set('air',p.air>.05&&!stopped?-15-less:-90,1)
 const under=here&&musicState(p).underwater
 set('under',under?-13-less:-90,1)
 glide(me.water.frequency,under?900:20000,.05)
 // The warning ends on the strike, with its last call .4 s before. Less time means a later entry.
 const threat=here&&!p.autopilot&&p.threat
 // A pause ends it as well, and afterwards it enters again where the threat has got to.
 if(me.warning&&(!threat||me.warning.threat!==threat)){fade(me.warning);me.warning=null}
 if(threat&&!me.warning&&threat.id<7&&buffers['warn'+threat.id]&&threat.left>.05){
  me.warning=source('warn'+threat.id,me.bus,warningLevel-less*.4,{offset:max(0,warningTime-threat.left)})
  me.warning.threat=threat;count('warn'+threat.id+':'+p.i)
 }
 // One sound for each hiccup, a little higher every time.
 if(here&&p.hic&&p.hiccups>me.hiccups)shot('hic',p,{rate:.94+.07*p.hiccups})
 me.hiccups=p.hic?p.hiccups:0
}
// ---- midnight: rockets round the bay, the clock and the ten gates down to the line
let festive=null,volley=0,lastBurst=-9,bell=null
// How a place in the world is heard by whoever is nearest: the level it loses, and its side for a single player.
function hearing(at,near){
 let best=null
 for(const p of cars.slice(0,seats)){
  const away=V(at.x,at.y,at.z).sub(p.obj.position),d=away.length()
  if(!mine(p))continue
  if(!best||d<best.d)best={d,side:seats>1&&!pocketView?0:clamp(away.dot(track(p.s).r)/max(1,d),-1,1)*.8}
 }
 if(!best)return {db:-99,side:0}
 return {db:-20*Math.log10(max(1,best.d/near)),side:best.side}
}
const partying=()=>state==='playing'&&countdown<=0||state==='won'||state==='over'
// Ten shells burst up to seven times a second. The far ones are only seen, and no two start together.
function burst(at){
 const now=ctx.currentTime,h=hearing(at,95)
 if(!partying()||h.db<-12||now-lastBurst<.24)return
 lastBurst=now;volley++
 shot('burst'+(1+volley%3),null,{db:h.db-(volley%2?2:0),side:h.side,rate:.94+.12*mod(volley*.618,1)})
}
// Keep enough of the twelve strokes on the audio clock to span a slow
// frame. Set distance and pan again in the original 60 ms window when
// possible. A stalled frame leaves the earlier estimate in place.
function placeStroke(v){
 const h=hearing(bell.at,60)
 v.g.gain.value=level(shots.twelve.db+max(h.db,-9))
 v.place.pan.value=h.side*.75
}
function stopClock(hold=false){
 if(!bell)return
 for(const v of bell.pending)if(v.at>ctx.currentTime){
  v.s.stop();voices.delete(v.s);bell.left++;heard['twelve:-1']--
 }
 bell.pending.length=0;bell.next=0
 if(!hold)bell=null
}
function toll(){
 if(!bell)return
 const paused=state==='paused'||state==='help'&&_helpFrom==='paused'
 if(!partying())return stopClock(paused)
 const now=ctx.currentTime
 while(bell.pending.length&&bell.pending[0].at<=now)bell.pending.shift()
 for(const v of bell.pending)if(!v.placed&&v.at<=now+.06){placeStroke(v);v.placed=true}
 if(!bell.left){if(!bell.pending.length)bell=null;return}
 if(!buffers.twelve)return
 // The last-lap change is announced at least .6 s ahead. Finish the
 // old bar on its own beat, then strike in the new key at the change.
 while(bell.left){
  // Still Soda slows the band and hushes the effects bus. The clock
  // keeps striking at the original interval, even through the silence.
  // Align only when starting, never to the new bar chosen on thaw.
  const start=bell.next<now,next=start?now+.02:bell.next
  const old=tune?.name==='last'&&leaving?.name==='race'&&next<tune.started-.001
  const band=old?leaving:tune,loop=band&&loops[band.name]
  const beat=loop?.[1]?loop[0]/loop[1]/4:.27
  let at=next
  if(start&&loop?.[1]&&!freeze)at=band.started+Math.ceil((next-band.started)/beat)*beat
  if(old&&at>=tune.started-.001){bell.next=tune.started;continue}
  bell.next=at
  if(at>now+.6)return
  const place=ctx.createStereoPanner();place.connect(room)
  const v=source('twelve',place,shots.twelve.db,{at,rate:inLast(at)?2**(2/12):1})
  v.at=at;v.place=place;v.placed=at<=now+.06;placeStroke(v)
  voices.set(v.s,v);bell.pending.push(v);count('twelve:-1')
  bell.left--;bell.next=old?min(at+beat,tune.started):at+beat
 }
}
// Gates passed since the start. A rewind does not count one twice.
const gatesBy=s=>10*Math.floor(s/lengthM)+clamp(Math.floor((mod(s,lengthM)-lengthM+204)/20)+1,0,10)
function gates(p,active){
 const me=seat[p.i],n=gatesBy(p.s)
 if(active&&p.i<seats&&mine(p)&&!p.finish&&n>me.gates&&!p.rewind)shot('gate'+(10-mod(n-1,10)),p)
 me.gates=active?max(me.gates,n):n
}
// A place gained or lost counts once it has held for most of a second. Only when you race alone.
function watchPlace(p,dt){
 if(seats>1||trial||chase||p.finish||countdown>0||time<4){rank=[0,0,0];return}
 const now=rankOf(p);let [settled,next,since]=rank
 if(!settled)settled=now
 since=now===next?since+dt:0
 if(now!==settled&&since>.8){shot(now<settled?'up':'down',p);settled=now}
 rank=[settled,now,since]
}
onCue=(name,p,x)=>{
 if(!ctx)return
 if(name==='burst'){burst(x);return}
 if(name==='midnight'){stopClock();if(partying())bell={left:12,next:0,at:x,pending:[]};return}
 if(name==='start'){stopClock();hushVoices();counting=false;held=countdown;return}
 if(name==='tick'||name==='go'){shot(name);return}
 if(name==='select'){
  // With several players each pick is heard from where that kart stands in the garage.
  if(p&&seats>1){seat[p.i].pan.pan.setValueAtTime(garagePlace(p.i),ctx.currentTime);shot(name,p,{rate:pitch[p.i]})}
  else shot(name)
  return
 }
 if(name==='use'){
  // Everybody within reach hears a drink being opened. Your own is louder than a rival's.
  if(p.human)shot('use'+x,p)
  else for(const q of cars)if(q.human&&!q.finish&&abs(fizzGap(p,q))<49)shot('use'+x,q,{db:-8})
  return
 }
 if(name==='hit'){
  // One click for whoever threw the Still Soda, however many it caught. The caught hear nothing at all.
  if(x===6){const by=cars.find(q=>q!==p&&q.human&&q.laughDrink===6&&q.laugh>1.14);if(by)shot('shutter',by);return}
  if(p.human)shot('hit'+x,p)
  // Whoever threw it hears it land.
  const from=cars.find(q=>q!==p&&q.human&&q.laughDrink===x&&q.laugh>1.14)
  if(from)shot('hit'+x,from,{db:-7})
  return
 }
 if(!p?.human)return
 if(name==='tell'){if(!p.autopilot)shot('tell'+x+'-'+p.i,p)}
 else if(name==='off'){if(x===5)shot('snap',p);if(x===6)shot('thaw',p)}
 else if(name==='pop')shot(name,p,{db:x===2?0:-4})
 else if(name==='wall')shot(name,p,{db:-8+8*x})
 else if(name==='finish')shot('line',p,{db:x<=3?0:-7})
 else shot(name,p)
}
function soundFrame(dt,mix){
 if(!_audio||_audio.state!=='running')return
 if(!loading){wire();load()}
 else if(again&&performance.now()>again){again=0;load()}
 glide(out.gain,mix.muted||document.hidden?0:(volume/.8)**2,.03)
 // The title card holds the countdown, so the first tick waits for the clock and not for the start.
 if(state==='playing'&&!counting&&countdown>0&&countdown<held){counting=true;shot('tick')}
 held=countdown
 const next=direct()
 if(next!==wanted&&(!next||buffers[next])){wanted=next;play(next)}
 holdStill(mix.hush)
 if(sulkAt&&ctx.currentTime>sulkAt){sulkAt=0;if(state==='won'||state==='over')shot('sulk')}
 const active=state==='playing'&&countdown<=0
 for(let i=0;i<4;i++)mixSeat(cars[i],active)
 if(circuits[zone].midnight){
  festive??=loading.then(()=>load(newYear))
  for(let i=0;i<4;i++)gates(cars[i],active)
  toll()
 }else stopClock()
 const racing=cars.slice(0,seats).filter(p=>!p.finish&&mine(p))
 const under=active&&racing.length?racing.filter(p=>musicState(p).underwater).length/racing.length:0
 // One of four under water takes a quarter of the way down. The tune drops into the sea with the last of them.
 glide(wash.frequency,20000*(480/20000)**(mix.paused||state==='help'&&_helpFrom==='paused'?.42:under),.07)
 if(state==='playing')watchPlace(player,dt)
}

// ---- volume: minus and plus, or the slider while paused. It is remembered.
const slider=document.createElement('label'),knob=document.createElement('input')
slider.id='volume';slider.style.cssText='display:flex;align-items:center;justify-content:center;gap:.8em;margin-top:.6em'
Object.assign(knob,{type:'range',min:0,max:1,step:.05,value:volume,ariaLabel:'Sound volume'})
knob.style.cssText='width:12em;height:2.2em;accent-color:var(--sun)'
slider.append('− Volume +',knob)
function setVolume(v){volume=clamp(Math.round(v*20)/20);knob.value=volume;saved.set('volume',volume);soundHint()}
knob.oninput=()=>setVolume(+knob.value)
knob.onchange=()=>knob.blur()
$('paused').firstElementChild.append(slider)
addEventListener('keydown',event=>{
 const step={Minus:-.1,NumpadSubtract:-.1,Equal:.1,NumpadAdd:.1}[event.code]
 if(step&&!event.ctrlKey&&!event.metaKey)setVolume(volume+step)
})
// A stray effect can load even when the garage and the race are silent.
// Keep retrying individual effects quietly if the continuous sounds work.
const essential=['menu','rag','race','last','engine']
soundFrame.notice=()=>!volume?'Volume 0 · Press M':failed&&essential.some(n=>!buffers[n])?'Sound failed · Retry':''
soundFrame.restore=()=>{
 if(!volume)setVolume(.8)
 if(again)again=1
}
// The band plays the last lap a tone up. The phones follow the key.
soundFrame.raised=()=>!!tune&&inLast()
// The level for this visit alone, from a phone's pad. The game's own volume stays as it was saved.
soundFrame.turn=gain=>{volume=clamp(.8*Math.sqrt(clamp(+gain||0)/.8))}
addEventListener('online',()=>{if(again)again=1})
// For the checks: what is playing and how often each sound was heard, by name and seat (-1 is the room).
soundFrame.check=()=>({format,volume,failed,names:[...new Set(all)],newYear,buffers,loading,tune:tune?.name||'',started:tune?.started,freeze,heard,seat,ctx,out,trim,wash,duck,still,effects,rate:tune?.s.playbackRate.value})
return soundFrame
})()
