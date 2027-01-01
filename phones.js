// The transport slot follows the phone's resume token. The seat belongs to
// this race and can differ when local players joined the garage first.
const phones = Array(4).fill(null)
// A player's own name, typed on their phone. It stands wherever a seat is called P1 to P4, on
// the big screen and on every phone. It is another person's text: write it with textContent or
// escapeHTML, as a driver's name. Eleven characters, since it travels as the action `=Name` and
// an action has twelve, and since a longer one fits no label.
const seatNameLength=11
function cleanName(text){
 if(typeof text!=='string')return ''
 // Nothing that is no sign: line breaks, marks that turn the text round, signs nobody has defined.
 let out=''
 for(const sign of text.slice(0,64).replace(/[\p{C}\p{Z}]+/gu,' ').trim()){
  if(out.length+sign.length>seatNameLength)break
  out+=sign
 }
 return out.trim()
}
// A phone that draws somebody else's race has the names from its host (pocket.js).
const seatName=i=>(typeof pocketView!=='undefined'&&pocketView?pocketIn.names[i]:phones[i]?.name)||'P'+(i+1)
let room, opening = false
// The game on phones alone (pocket.js). #pocket=host: this page runs the race inside the pad page
// of the phone that opened the room, which is its own P1 through `localPad`. #pocket=view: this page
// only draws what a host sends, inside the pad page of any other phone.
const pocketRole = ['host','view'].includes(launchParam('pocket')) ? launchParam('pocket') : ''
const pocketHost = pocketRole==='host', pocketView = pocketRole==='view'
let localPad = null
const fresh = pad => !!pad?.connected && pad.age <= 350
const garageOpenForPads = () => state==='title'||state==='help'&&_helpFrom==='title'
const phaseName = () => garageOpenForPads()?'title':state==='over'||state==='won' ? 'results' : state
// Short network hiccups neutralize driving without changing lobby authority.
function present(entry){
 // In the garage a phone that builds its own view of the race is silent for a while (`spared`,
 // pocket.js): it has not left, and stays as ready as it was.
 return entry?.pad.connected && (entry.pad.age < 2000 || garageOpenForPads() && performance.now() < entry.spared)
}
// A phone without a big screen loads the game, then builds each course and field it is told of,
// on the thread its pad answers from. Expect silence for so long.
function sparePhone(entry,ms){
 if(!pocketHost||!entry||entry.pad.local)return
 entry.spared=performance.now()+ms
 entry.pad.spare?.(ms)
}
function leaderSeat(){
 return phones.findIndex(present)
}
function readyToRace(){
 return phones.every(entry=>!entry || (present(entry) && entry.ready) ||
  (entry.lost!=null && performance.now()-entry.lost>=2000 && !present(entry)))
}
function clearDrive(p){
 p.throttle=p.braking=p.loaded=false
 p.boost=p.jet=p.surf=p.pressure=p.drift=p.turn=p.counter=p.chain=0
}
function releasePhone(i){
 const entry=phones[i]
 if(!entry || entry.lost!=null)return
 entry.lost=performance.now()
 if(!present(entry))entry.ready=false
 dropPad(i)
 clearDrive(cars[i])
}
function readPhone(i){
 const entry=phones[i]
 if(!entry)return
 const {pad}=entry
 if(!fresh(pad)){
  releasePhone(i)
  return
 }
 if(entry.lost!=null){
  clearDrive(cars[i])
  entry.lost=null
  entry.last=''
 }
 const b=pad.input
 const bits=(b.gas?1:0)|(b.brake?2:0)|(b.steer<-.12?4:0)|(b.steer>.12?8:0)|
   (b.drift?16:0)|(b.item?32:0)|(b.back?256:0)
 const active=state==='playing'?bits:bits&256
 // The tilt pad sends axes: steering past its own dead zone and the level
 // of its stick. Hand every fresh sample of a race to the physics. A pad
 // that sends keys only, and every pad outside a race, uses the bits alone,
 // which also clears axes left from the race.
 const axes=b.axes&&state==='playing'
 if(axes)setPad(i,active,{steer:b.steer,gas:b.gas?b.level:0,brake:b.brake?b.level:0})
 else if(!connectedPads.has(i)||phone[i]!==active||entry.axes)setPad(i,active)
 entry.axes=axes
}
function pollPhones(){
 for(let i=0;i<4;i++){
  const entry=phones[i]
  if(!entry){
   if(i<seats)cars[i].autopilot=gamepads[i]?.lost || ((i>0||phones.some(Boolean)) && !localSeat(i))
   continue
  }
  readPhone(i)
  const p=cars[i]
  p.autopilot=entry.lost!=null && performance.now()-entry.lost>=2000
  if(entry.lost!=null && !p.autopilot)clearDrive(p)
 }
}
function vacatePhone(i){
 phones[i]=null
 // Only shift seats after the reservation expires in the garage. Keep the
 // selected driver and kart with each phone, even when P1 was the one to go.
 for(let j=i+1;j<phones.length;j++){
  const entry=phones[j]
  if(!entry)continue
  const to=phones.findIndex((other,k)=>k<j && !other && !localSeat(k))
  if(to<0)continue
  dropPad(j)
  phones[to]=entry
  phones[j]=null
  entry.last=''
  for(const choices of [crew,carChoice]){
   const value=choices[to]
   choices[to]=choices[j]
   choices[j]=value
  }
  readPhone(to)
 }
 driverID=crew[0]
 modelID=carChoice[0]
 refreshSeats()
}
function vacantSlot(slot){
 const i=phones.findIndex(entry=>entry?.slot===slot)
 if(i<0 || room.pads[slot])return
 // A vacancy can cross the race lock. Apply it on return, unless the
 // slot has since rejoined with a fresh entry.
 phones[i].vacant=true
 if(garageOpenForPads())vacatePhone(i)
}
function reconcilePhones(now){
 for(let i=phones.length-1;i>=0;i--){
  const entry=phones[i]
  if(!entry || entry.pad.connected || room.pads[entry.slot])continue
  // The host can miss the one-shot vacancy while signalling is down.
  // Count only garage time and never expire a phone still pairing.
  entry.until??=now+8000
  if(entry.vacant || now>=entry.until)vacatePhone(i)
 }
}
function acceptPhone(pad){
 let i=phones.findIndex(entry=>entry?.slot===pad.slot)
 if(i<0){
  if(!garageOpenForPads())return pad.kick()
  i=phones.findIndex((entry,index)=>!entry && !localSeat(index))
  if(i<0)return pad.kick(true)
 }
 phones[i]={slot:pad.slot,pad,ready:false,last:'',sent:0,lost:phones[i]?.lost??null}
 sparePhone(phones[i],25000)
 if(garageOpenForPads())refreshSeats()
 readPhone(i)
}
// A phone that chooses by picture names the driver or kart it wants. A
// driver comes from whoever has it, as with the keys, unless that phone is ready.
function pickFromPhone(i,kind,id){
 if(kind==='kart'){
  if(id>=vehicles.length||id===carChoice[i])return
  carChoice[i]=id
  modelID=carChoice[0]
 }else{
  if(id>=roster.length||id===crew[i]||phones[crew.indexOf(id)]?.ready)return
  swapDriver(i,mod(id-crew[i],roster.length))
 }
 reset();cue('select',cars[i])
}
function phoneAction({pad,action,phase}){
 const i=phones.findIndex(entry=>entry?.pad===pad)
 // A phone whose own view of the race has just loaded, or loaded again, knows nothing of it:
 // tell it everything (pocket.js). Whatever the screen, and no more often than a view can load.
 if(action==='view'){
  const entry=phones[i],now=performance.now()
  if(pocketHost&&entry&&!pad.local&&!(now-entry.viewAt<1500)){entry.viewAt=now;entry.pocket=null;sparePhone(entry,12000)}
  return
 }
 // A name is its player's own, whatever is on the screen.
 if(action[0]==='='){
  const entry=phones[i],name=cleanName(action.slice(1))
  if(entry&&name!==(entry.name||'')){
   entry.name=name
   // Also behind the tips, when they were opened from the garage.
   if(garageOpenForPads())partyMenu()
   publishPhones()
  }
  return
 }
 if(graphicsLost || i<0 || !fresh(pad) || phase!==phaseName())return
 // The iris still shows the old menu. A second Race or Next tap there
 // would call startRound again and skip the upcoming card.
 if(phase!=='playing' && reelBusy())return
 const entry=phones[i],leader=i===leaderSeat(), now=performance.now()
 if(entry.action===action&&now-entry.actionAt<70)return
 entry.action=action
 entry.actionAt=now
 if(phase==='title'){
  if(action==='ready')entry.ready=!entry.ready
  else if(state==='help')return
  else if(/^(driver|kart)\d$/.test(action)&&!entry.ready)pickFromPhone(i,action.slice(0,-1),+action.at(-1))
  else if(action==='driver'&&!entry.ready)chooseDriver(i,1)
  else if(action==='kart'&&!entry.ready)changeKart(i)
  else if(leader && action==='track' && !cup)screenInput('Tab')
  else if(leader && action==='mode')cycleMode()
  else if(leader && action==='class' && typeof raceClass==='function')screenInput('KeyZ')
  else if(leader && action==='start' && readyToRace())startRound()
 }else if(leader){
  if(action==='skip' && phase==='playing' && reelBusy())skipReel()
  else if(action==='pause' && phase==='playing' && !reelBusy())show('paused')
  else if(action==='garage' && ['paused','results'].includes(phase)){show('title');reset()}
  else if(action==='next'){
   if(phase==='results')startRound()
   if(phase==='paused')show('playing')
  }
 }
 publishPhones()
}
// A player's own moments also sound in that player's phone. They leave at once, ahead of the
// gauges, and are lost rather than late: the phone knows when it sent frame `seq`. A Still Soda is silent there as it is on the big screen.
const phoneSounds={pickup:'pickup',pop:'boost',strip:'strip',tab:'strip',lap:'lap'}
// Every round the game starts, also a restart in the middle of a race,
// which the phase alone does not show. The phones take a new neutral then.
let phoneRound=0
function phoneCue(name,p,x){
 if(name==='start')phoneRound=(phoneRound+1)%100
 if(pocketHost)pocketCue(name,p,x)
 if(!room||!p?.human||p.autopilot)return
 const entry=phones[p.i]
 // The host's own phone hears the game itself.
 if(!entry||entry.pad.local||!fresh(entry.pad))return
 const fx=name==='hit'?x!==6&&'hit':name==='wall'?x>.4&&'wall':name==='tell'?x===2?'full':'spark':phoneSounds[name]
 if(fx)entry.pad.send({fx,seq:entry.pad.seq})
}
function publishPhones(){
 if(!room&&!localPad)return
 const now=performance.now()
 if(room&&garageOpenForPads())reconcilePhones(now)
 const players=phones.filter(present),leader=leaderSeat()
 if(phaseName()==='title'){
  const waiting=phones.flatMap((entry,i)=>entry&&present(entry)&&!entry.ready?[seatName(i)]:[])
  const label=waiting.length?'Ready up · '+waiting.join(' '):readyToRace()?'':'Pairing…'
  if($('phoneWait').textContent!==label)$('phoneWait').textContent=label
  $('phoneHint').hidden=!waiting.length
 }
 const readyCount=players.filter(entry=>entry.ready).length
 const phase=phaseName()
 const gauges=players.length?padGauges():[]
 const knocked=(p,entry)=>p.spin>0||p.bump>0||p.wall>0||p.hitCount>entry.hits
 for(const [i,entry] of phones.entries()){
  if(!entry)continue
  const p=cars[i],pad=entry.pad
  // No rumble is owed outside a race: what has happened by then counts as told. That goes for
  // a phone that is heard from and for one that is not just then, or a pause it was silent
  // through would leave a tick for when the race goes on.
  if(phase!=='playing'){
   entry.hit=knocked(p,entry)
   entry.hits=p.hitCount
   entry.pops=p.pops
  }
  // When the kart's latest pop was first seen here, whoever is heard from: see the rumble below.
  if(p.pops!==entry.seen){
   entry.seen=p.pops
   entry.since=now
  }
  if(!fresh(pad)){
   releasePhone(i)
   if(!present(entry))entry.ready=false
   continue
  }
  const [id,model,item,pressure,,rank,range,,,,,cue]=gauges[i]
  // `name` is the name this phone has here, so that a phone whose name did not arrive tells it again.
  const race={phase,player:i+1,name:entry.name||'',leader:i===leader,axes:1,driver:roster[id].name,
   place:rank?rank+(['ST','ND','RD'][rank-1]||'TH'):'Trial',captain:leader+1}
  // No shared screen: the phone draws its own view of the race under its pad.
  if(pocketHost)race.pocket=1
  // The phone that runs the race also shows the others the way in.
  if(pad.local&&phase==='title')race.invite=pocketInvite()
  if(phase==='title')Object.assign(race,{
   // The phone chooses by picture: its pictures share these indices.
   id,model,cast:roster.map(driver=>driver.name),karts:vehicles.map(kart=>kart.name),tags:vehicles.map(kart=>kart.tag),
   held:roster.map((_,driver)=>{
    const seat=crew.indexOf(driver)
    return seat<0||seat>=seats||seat===i?0:phones[seat]?.ready?-seat-1:seat+1
   }),
   tips:state==='help',ready:entry.ready,readyCount,players:players.length,canStart:readyToRace(),
   kart:vehicles[model].name,track:cup?'All '+cupIds.length:circuits[zone].name,
   mode:modes[modeId].name,cup,speed:typeof raceClass==='function'?raceClass().name:null
  })
  // A seat that has crossed the line waits for the others: `done`, and no
  // lap to count. `left` is what the finish clock (`finishTimer`) leaves
  // the rest of the field, in whole seconds, for every phone in the race.
  if(phase==='playing'&&!chase&&!trial){
   if(p.finish)race.done=1
   else race.place+=' · Lap '+p.lap+'/'+laps
   if(finishTimer>0)race.left=Math.ceil(finishTimer)
  }
  // The phones follow the game's look: while the big drink pictures are behind
  // their switch (`bigDrinks` in drinkart.js), `art` says that the switch is on.
  if(phase==='playing'&&typeof bigDrinks!=='undefined'&&bigDrinks)race.art=1
  if(phase==='playing')race.round=phoneRound
  if(phase==='playing')Object.assign(race,{
   raised:typeof soundFrame==='function'&&!!soundFrame.raised?.(),
   card:reelBusy(),pressure,item,drink:items[item]?.name,color:items[item]?.color,
   range:items[item]?.range>0 ? cars.filter(o=>inRange(p,o,item)&&!o.guard).length :
    item===1||range>0?range:null,
   cue:['','Hold drift','Pop now!','Guard up','← Link','Link →'][cue]
  })
  // A seat the finish clock ran out on has no place: DNF, as on the big screen.
  if(phase==='results'&&!chase&&!trial&&!p.finish)race.place='DNF'
  // Whoever the others wait for, by name.
  if(phase!=='title'&&phase!=='playing'&&phones[leader]?.name)race.boss=phones[leader].name
  // A phone that drew the race itself has a film of its own, and its pad asks it (pocket.js).
  if(phase==='results')Object.assign(race,{
   film:!!tape.stamp,next:cup?heat<cupIds.length-1?'Next heat':'New cup':'Again!'
  })
  // A hit rumbles as it begins and a pop ticks, one of the two in a message. The phone has
  // been told of what went out to it and of nothing else: a pop that came with the start of
  // a hit, or in a message that could not be sent, gets its tick in the next one, and a hit
  // that could not be sent its rumble. The phone ends one rumble when it begins another, so
  // a hit and a pop at once are felt as one rumble about as long as the hit's. A late tick
  // tells nothing: it is owed for a third of a second from when the pop was seen (`since`),
  // by the clock on the wall, since the race's own timers stand still for a kart that is
  // stopped in time.
  const hit=knocked(p,entry)
  entry.hits=p.hitCount
  const struck=hit&&!entry.hit
  const popped=p.pops>entry.pops&&now-entry.since<330
  const rumble=struck?120:popped?55:0
  const data=JSON.stringify(race)
  const sent=(rumble||data!==entry.last||now-entry.sent>900)&&pad.send({race,rumble})
  if(sent){
   entry.last=data
   entry.sent=now
  }
  if(!struck||sent)entry.hit=hit
  if(!popped||sent&&!struck)entry.pops=p.pops
  $('peers').children[i].classList.toggle('ready',entry.ready)
 }
}
function phoneScreen(next,previous){
 // A view has the host's seats, and no room of its own.
 if(pocketView)return
 if(!room&&!localPad){
  if(garageOpenForPads()&&phones.some(Boolean)){
   phones.fill(null)
   refreshSeats()
  }
  return
 }
 if(next==='title'){
  if(previous!=='help')for(const entry of phones)if(entry)entry.ready=false
  room?.lock(false)
 }else if(next==='playing'){
  for(const entry of phones)if(entry)entry.until=null
  room?.lock()
  // startRound raises the card just after show('playing'). Publish its
  // actual button once, without flashing Pause before Skip.
  queueMicrotask(publishPhones)
  return
 }
 publishPhones()
}
// The phone that runs the race is its own P1. The pad page it sits in hands its input straight
// across and takes the game's events the same way: no room, no network, nothing to lose.
function seatLocalPad(link){
 if(!pocketHost||localPad||typeof link?.event!=='function')return null
 const pad=localPad={slot:'local',local:true,connected:true,transport:'local',rtt:0,removed:false,
  input:{steer:0,axes:false,level:0},lastInput:null,seq:0,
  // The pad is this very page: a slow frame is no lost phone.
  get age(){return this.lastInput===null?Infinity:0},
  kick(){return false},picture(){return false},
  send(event){try{link.event(event);return true}catch{return false}}}
 acceptPhone(pad)
 keepPublishing()
 return {
  // One snapshot of the pad, as the transport would unpack it.
  input(frame){
   if(!frame||typeof frame!=='object')return
   pad.seq++
   pad.lastInput=performance.now()
   for(const key of ['gas','brake','drift','item','back','axes'])pad.input[key]=!!frame[key]
   pad.input.steer=clamp(+frame.steer||0,-1,1)
   pad.input.level=clamp(+frame.level||0)
   const i=phones.findIndex(entry=>entry?.pad===pad)
   if(i>=0)readPhone(i)
  },
  action(action,phase){
   if(typeof action!=='string'||action.length>12||typeof phase!=='string')return false
   phoneAction({pad,action,phase})
   return true
  }
 }
}
// What the others need to come in: the code, and the address their phones open.
function pocketInvite(){
 if(room?.code&&!$('join').hidden)return {code:room.code,url:room.joinUrl}
 // The garage's own button knows why there is no room. Say it in a phone's words.
 const text=$('openPhones').textContent
 if(room||opening||!/Retry|Join with|online/.test(text))return {note:'Opening a room…'}
 return /online/.test(text)?{note:'Friends can join on the website'}:{note:'No room · Tap to try again',retry:true}
}
// The phones are told how the game stands fifteen times a second, with or without a room.
let publishTimer
const keepPublishing=()=>{publishTimer??=setInterval(publishPhones,67)}
async function connectPads(){
 const open=$('openPhones')
 if(pocketView)return
 const persisted='fizz-fenders:invite:'+location.pathname
 const {onPages,signalUrl}=await import('./pad/config.js')
 // The LAN host advertises the same-origin phone service in the document.
 // A plain file server needs no speculative WebSocket connection to /ws.
 if(!onPages&&!document.querySelector('meta[name="fizz-link"]')&&launchParam('lan')!=='1'){
  open.textContent='Play online to join by phone'
  open.title='Use the LAN launcher in the README or play on the website.'
  return
 }
 let automatic=onPages, retry, wake, waking=false
 async function keepScreenOn(){
  if(!room || !navigator.wakeLock || document.hidden || waking || (wake&&!wake.released))return
  waking=true
  try{
   wake=await navigator.wakeLock.request('screen')
   if(!room || document.hidden)await wake.release()
  }catch{}finally{waking=false}
 }
 const badges=[...$('peers').children]
 badges.forEach((button,i)=>{
  button.onclick=()=>{
   const entry=phones[i]
   if(entry && present(entry) && !entry.ready)entry.pad.kick()
  }
 })
 const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
 $('scanTitle').textContent=loopback?'Use a LAN IP for phones':'SCAN TO JOIN'
 function waiting(){
  $('join').hidden=true
  open.hidden=false
  open.disabled=automatic
  open.textContent=automatic?'Phones · Checking…':'Join with phones'
 }
 function invite(online){
  $('join').hidden=!online
  open.hidden=online
  if(!online){
   open.disabled=true
   open.textContent='Phones · Reconnecting'
  }
 }
 $('leaveRoom').onclick=()=>{
  automatic=false
  room?.close()
 }
 async function start(){
  clearTimeout(retry)
  if(room || opening)return
  if(automatic && (document.hidden || !garageOpenForPads())){
   retry=setTimeout(start,5000)
   return
  }
  opening=true
  if(!automatic)open.textContent='Opening room…'
  try{
   if(onPages){
    // Cross-origin /health has no CORS headers. A response only signals
    // reachability. Only the authenticated TLS room handshake reveals a QR.
    const health=new URL('/health',signalUrl)
    health.protocol='https:'
    await fetch(health,{mode:'no-cors',credentials:'omit',cache:'no-store',
     referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
    if(document.hidden || !garageOpenForPads()){waiting();return}
   }
   const {host}=await import('./pad/padlink-host.js')
   room=await host({party:true,preview:automatic})
   // A confirmed invitation is one-shot. Never recreate expired idle rooms.
   automatic=false
   keepScreenOn()
   room.lock(!garageOpenForPads())
   try{sessionStorage.setItem(persisted,'yes')}catch{}
   $('qr').replaceChildren(room.qr(420))
   $('qr').href=room.joinUrl
   $('code').textContent=room.code
   $('joinURL').textContent=room.joinUrl.split('#')[0].replace(/^https?:\/\//,'')
   invite(true)
   room.on('online',online=>{
    invite(online)
    if(online)room.lock(!garageOpenForPads())
   })
   room.on('detached',()=>{
    open.disabled=false
    open.textContent='Direct only · Close room'
   })
   room.on('vacant',vacantSlot)
   room.on('join',acceptPhone)
   room.on('action',phoneAction)
   room.on('change',pad=>{
    const i=phones.findIndex(entry=>entry?.pad===pad)
    if(i>=0)readPhone(i)
   })
   room.on('leave',pad=>{
    const i=phones.findIndex(entry=>entry?.pad===pad)
    if(i<0)return
    releasePhone(i)
    if(pad.removed)vacantSlot(pad.slot)
   })
   room.on('close',()=>{
    room=null
    wake?.release().catch(()=>{})
    $('phoneWait').textContent=''
    try{sessionStorage.removeItem(persisted)}catch{}
    if(garageOpenForPads()){
     phones.fill(null)
     // The host's own phone needs no room to stay.
     if(localPad)acceptPhone(localPad)
     refreshSeats()
    }
    waiting()
    if(automatic)retry=setTimeout(start,10000)
   })
   for(const pad of room.pads)if(pad)acceptPhone(pad)
  }catch(error){
   if(error.code===4003)automatic=false
   waiting()
   if(error.code===4003){
    if(error.message==='Room limit')open.textContent='Rooms busy · Retry'
   }else open.textContent=automatic?'Phones · Connecting…':'Phones offline · Retry'
  }finally{
   opening=false
   if(automatic&&!room)retry=setTimeout(start,10000)
  }
 }
 waiting()
 open.onclick=()=>{
  _unlockSound()
  if(room)room.close()
  else start()
 }
 keepPublishing()
 document.addEventListener('visibilitychange',()=>{
  keepScreenOn()
  if(automatic&&!document.hidden)start()
 })
 let restore=false
 try{restore=!!sessionStorage.getItem(persisted)}catch{}
 // With phones alone the room is the game, so it is a real one and no preview. A real room is
 // only ever opened from a tap: here the one on the start card of this phone's own pad, which
 // comes after that pad has its seat (`wantRoom`). A page that is merely loaded, in somebody
 // else's frame, opens nothing, and nobody who comes back to a room is seated before its host.
 if(pocketHost){
  automatic=false
  openRoom=start
  if(roomWanted)start()
 }else if(automatic||restore)start()
}
let openRoom=null,roomWanted=false
function wantRoom(){
 if(!pocketHost||!localPad)return
 roomWanted=true
 if(!room&&!opening)openRoom?.()
}
