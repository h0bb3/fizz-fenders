// The game on phones alone: no shared screen. Every phone shows the pad page (pad/) over this page
// in a frame. On the phone that opened the room, #pocket=host, this is the whole game and that
// phone is its own P1 (`seatLocalPad` in phones.js). On every other phone, #pocket=view, this page
// only draws: the host sends the race and this page shows it through that phone's own driver's lens.
//
// Two streams leave the host for each phone:
// - pictures, up to one per frame: for each kart the numbers a pose is made of (`poseKeys`), on the
//   unreliable stream, so a late one is dropped. The phone draws a little behind the newest and
//   blends two of them, or runs a short way on from the last when the next is late.
// - the rest, in order and reliably, every 50 ms: whatever else a kart or the round holds that
//   changed (`pocketLeaves`), what was thrown up as particles, and the screen the game is on.
//   A number that only counts down or up with the clock is sent once, with its rate.
// A view never sends anything back: its phone's own pad carries the input, as to a big screen.
// What comes from the host is another player's word. A view takes numbers for numbers and text only
// where there was text (which is only ever written as text), and builds its result tables itself.
const pocketCap=900           // bytes of JSON in one event, under the transport's 1024
const pocketSkip=new Set([...poseKeys,'i','id','model','fat','obj','aura','wave','guardBubble','kart','vehicle','fx',
 'history','historyHead','historySize','lastRack','contact','camX','fov','anim','next','seq','trail','strips','highest',
 'itemWait','nextDrink','turnLocal','temper','form','place','home','mood','wide','slipIn','painted'])
// These jump from one value to the next. Everything else in a picture is blended.
const pocketSteps=new Set(['drift','braking','rewind',...poseSteps])
const pocketStepAt=poseKeys.map(key=>pocketSteps.has(key))
const pocketKey=Object.fromEntries(poseKeys.map((key,i)=>[key,i]))
// What the round itself holds, by name: how to read it and how to put it back.
let pocketVars
function pocketWorld(){
 if(pocketVars)return pocketVars
 pocketVars={
  time:[()=>time,v=>{time=score=v}],countdown:[()=>countdown,v=>{countdown=v}],
  finishTimer:[()=>finishTimer,v=>{finishTimer=v}],hero:[()=>hero,v=>{if(cars[v])hero=v}],
  holder:[()=>holder,v=>{holder=v}],lock:[()=>lock,v=>{lock=v}],freezeReady:[()=>freezeReady,v=>{freezeReady=v}],
  capResult:[()=>capResult,v=>{capResult=v}],totals:[()=>totals,v=>{if(v?.length===totals.length)for(const [i,n] of v.entries())totals[i]=+n||0}]
 }
 for(const [k,d] of drinks.entries())pocketVars['d'+k]=[()=>d.reset,v=>{d.reset=v}]
 return pocketVars
}
const pocketKinds={time:'number',countdown:'number',finishTimer:'number',hero:'number',holder:'car',lock:'number',
 freezeReady:'number',capResult:'cars',totals:'numbers'}

// ---------------------------------------------------------------- the host
const pocketOut={pictureAt:0,batchAt:0,tick:0,events:[],serial:0,seen:new Map(),shake:0,moving:false,settle:0}
// A leaf is [car or -1, path, value]. A kart in a leaf is {$c:seat} and a plain object {$o:1},
// with its own leaves under it.
function pocketLeaf(v){
 if(v===null||typeof v==='boolean'||typeof v==='string')return v
 if(typeof v==='number')return Number.isFinite(v)?v:undefined
 if(typeof v!=='object')return undefined
 if(cars.includes(v))return {$c:v.i}
 if(Array.isArray(v)){
  const list=v.map(pocketLeaf)
  return list.length<=16&&list.every(a=>a!==undefined&&(a===null||typeof a!=='object'||'$c' in a))?list:undefined
 }
 return undefined
}
function pocketLeaves(){
 const out=[]
 const walk=(car,prefix,o,depth)=>{
  for(const key of Object.keys(o)){
   if(!depth&&pocketSkip.has(key))continue
   const v=o[key],leaf=pocketLeaf(v)
   if(leaf!==undefined)out.push([car,prefix+key,leaf])
   else if(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype&&depth<2){
    out.push([car,prefix+key,{$o:1}])
    walk(car,prefix+key+'.',v,depth+1)
   }
  }
 }
 for(const p of cars)walk(p.i,'',p,0)
 for(const [name,[read]] of Object.entries(pocketWorld())){
  const leaf=pocketLeaf(read())
  if(leaf!==undefined)out.push([-1,name,leaf])
 }
 return out
}
const pocketGuess=(rec,now)=>{
 const v=rec.v+rec.r*(now-rec.t)/1000
 return rec.r<0&&rec.v>0?max(0,v):v
}
function pocketPicture(now,moving){
 const data=new DataView(new ArrayBuffer(12+cars.length*(9+poseKeys.length*4)))
 data.setUint8(0,70);data.setUint8(1,phoneRound);data.setUint8(2,+moving)
 data.setFloat64(4,now)
 let at=12
 const starts=[]
 for(const p of cars){
  starts.push(at)
  data.setUint8(at,p.i)
  let lo=0,hi=0,to=at+9
  for(let k=0;k<poseKeys.length;k++){
   const v=+p[poseKeys[k]]
   if(!v||!Number.isFinite(v))continue
   if(k<32)lo|=1<<k;else hi|=1<<(k-32)
   data.setFloat32(to,v);to+=4
  }
  data.setUint32(at+1,lo>>>0);data.setUint32(at+5,hi>>>0)
  at=to
 }
 return {bytes:data.buffer.slice(0,at),starts,end:at}
}
// Over the relay a picture is an event of text, so it has to be smaller: the field in two halves.
function pocketHalves({bytes,starts,end}){
 const whole=new Uint8Array(bytes),cut=starts[cars.length>>1]
 const part=(from,to)=>{
  const out=new Uint8Array(12+to-from)
  out.set(whole.subarray(0,12));out.set(whole.subarray(from,to),12)
  return btoa(String.fromCharCode(...out))
 }
 return end<=660?[part(12,end)]:[part(12,cut),part(cut,end)]
}
// One message, in as many events as it needs. False when the stream is full: say it again later.
function pocketSend(pad,message){
 const text=JSON.stringify(message)
 if(text.length<=pocketCap-8&&new TextEncoder().encode(text).length<=pocketCap-8)return pad.send({pk:message})
 const parts=[]
 for(let at=0;at<text.length;){
  let size=640
  while(new TextEncoder().encode(JSON.stringify(text.slice(at,at+size))).length>pocketCap-60)size-=80
  parts.push(text.slice(at,at+size));at+=size
 }
 const id=pad.pocketPart=(pad.pocketPart||0)%1000+1
 return parts.every((part,i)=>pad.send({pc:[id,i,parts.length,part]}))
}
function pocketScreen(){
 const done=state==='won'||state==='over'
 return {state,from:_helpFrom,round:phoneRound,card:reelBusy(),
  cfg:{seats,crew:[...crew],kart:carChoice.slice(),mode:modeId,cls:classId,course:selected,heat},
  over:done?{title:$('over-title').textContent.slice(0,60)}:undefined,
  // What the players call themselves (`seatName()` in phones.js). Not part of the round: a
  // name may change in the middle of one.
  names:phones.some(entry=>entry?.name)?phones.map(entry=>entry?.name||''):undefined}
}
function pocketTell(entry,seat,leaves,screen,now){
 const pad=entry.pad,mine=entry.pocket??={sent:new Map(),screen:'',cfg:'',via:pad.transport}
 // Words on their way when a phone changes from the direct link to the relay, or back, may be
 // lost with the way they went. Tell it everything again.
 // The round's setup goes first then, as to a phone that is new: a view that has none takes it
 // as a new round and forgets what it was told before it.
 if(mine.via!==pad.transport){mine.via=pad.transport;mine.sent.clear();mine.screen=mine.cfg=''}
 const cfg=screen.round+JSON.stringify(screen.cfg),anew=cfg!==mine.cfg
 const key=JSON.stringify(screen)
 let said=false
 const scene=()=>{
  if(said||key===mine.screen&&!anew)return true
  if(!pocketSend(pad,{t:now,s:{...screen,me:seat}}))return false
  // Another course or field: the phone builds it, and is silent meanwhile.
  if(anew)sparePhone(entry,12000)
  mine.screen=key;mine.cfg=cfg;said=true
  return true
 }
 // A new round resets the view, so it comes first and everything after it is told again.
 // A result comes last: the table is built from what the karts hold by then.
 if(anew){
  if(!scene())return
  mine.sent.clear()
 }
 let batch=[],size=0
 const flush=()=>{
  const sent=!batch.length||pocketSend(pad,{t:now,u:batch.map(([leaf,r])=>r?[...leaf,r]:leaf)})
  if(sent)for(const [[car,path,v],r,text] of batch){
   const id=car+'.'+path
   mine.sent.set(id,{v,r,t:now,text})
   // A thing that is gone, or new, takes what hung under it along.
   if(v===null||v?.$o)for(const other of mine.sent.keys())if(other.startsWith(id+'.'))mine.sent.delete(other)
  }
  batch=[];size=0
  return sent
 }
 for(const leaf of leaves){
  const [car,path,v]=leaf,id=car+'.'+path,rec=mine.sent.get(id),number=typeof v==='number'
  const text=number?'':JSON.stringify(v)
  const was=pocketOut.seen.get(id)
  // A number that moves may be a little off for a while. One that has come to rest is told exactly:
  // a finishing time is read to the thousandth.
  const still=number&&was?.v===v
  if(rec&&(number?typeof rec.v==='number'&&(still?rec.v===v&&!rec.r||!v&&pocketGuess(rec,now)===0:abs(v-pocketGuess(rec,now))<.03):rec.text===text))continue
  // Only a clock runs. A count that went up by one while the host stood still for a second is
  // no clock, or a drink would be number 1.006 on the phones until the next word.
  const clock=number&&was&&typeof was.v==='number'&&now>was.t&&now-was.t<250&&!(Number.isInteger(v)&&Number.isInteger(was.v))
  const pace=clock?(v-was.v)/(now-was.t)*1000:0
  const r=abs(pace-1)<.2?1:abs(pace+1)<.2?-1:0
  const cost=id.length+text.length+(number?20:0)+10
  // A thing and what hangs under it go in one message, however long: a view that drew a threat
  // before it knew who threw it would stop.
  if(!path.includes('.')&&size+cost>pocketCap-120&&!flush())return
  // A clock that is told on a whole second would look like a count to the view, which lets no
  // whole number run: it stood at 2.000 there for the rest of the race. Tell it a hair off.
  // A finishing time is told exactly the first time: a phone cuts its film of the line by it.
  let say=v
  if(number&&!still&&path!=='finish'){
   say=+v.toFixed(4)
   if(r&&Number.isInteger(say))say+=1e-4
  }
  batch.push([number?[car,path,say]:leaf,r,text]);size+=cost
 }
 if(!flush())return
 // Each phone gets what was thrown up since it was last told, whichever batch that was.
 const events=pocketOut.events.filter(({n,e})=>n>(mine.told||0)&&(e[0]===0||e[1]===seat)).slice(-24).map(({e})=>e[0]?[1,e[2],e[3]]:e)
 if(!events.length||pocketSend(pad,{t:now,e:events}))mine.told=pocketOut.serial
 scene()
}
// Once per frame on the host, after the simulation has moved.
function pocketPublish(){
 const now=performance.now()
 ownSeat=phones.findIndex(entry=>entry?.pad.local)
 if(ownSeat>=0){
  pocketOut.shake=max(0,pocketOut.shake-(now-(pocketOut.at??now))/1000)
  shake=pocketOut.shake
 }
 pocketOut.at=now
 pocketTrim(now)
 const pads=phones.map((entry,seat)=>entry&&!entry.pad.local&&present(entry)?[entry,seat]:null).filter(Boolean)
 const racing=state==='playing'||state==='paused'||state==='won'||state==='over'||state==='help'&&_helpFrom!=='title'
 if(!pads.length){pocketOut.events.length=0;return}
 const moving=state==='playing'&&!countdown&&!reelBusy()
 // The frame the race stops in, for a pause or at the line, is told at once and whole, and a few
 // times over where a picture may be lost. A view that paused on an older picture moved when
 // the next one came: 71 cm, in a reader's count, through the relay.
 if(pocketOut.moving&&!moving)pocketOut.settle=6
 pocketOut.moving=moving
 const settling=pocketOut.settle>0,first=pocketOut.settle===6
 // By the clock and not by the frame: a screen of 240 Hz would send four times as much, and
 // through the relay the pictures alone would then use up all a phone may be told.
 if(settling||now-pocketOut.pictureAt>=(state==='playing'?14:200)){
  pocketOut.pictureAt=now
  if(settling)pocketOut.settle--
  const picture=pocketPicture(now,moving)
  let halves
  for(const [entry] of pads){
   if(entry.pad.picture(picture.bytes)||entry.pad.transport!=='relay')continue
   // Through the relay a picture is an event of text, and events are counted (90 a second for
   // everything a phone is told): thirty a second, half the field at a time.
   halves??=pocketHalves(picture)
   if(first)for(const half of halves)entry.pad.send({pp:half})
   else if(!settling&&now-(entry.textAt||0)>=32){
    entry.half=(entry.half||0)+1
    entry.pad.send({pp:halves[entry.half%halves.length]})
   }else continue
   entry.textAt=now
  }
 }
 if(now-pocketOut.batchAt<50)return
 pocketOut.batchAt=now
 const leaves=racing?pocketLeaves():[],screen=pocketScreen(),even=++pocketOut.tick%2===0
 // Ten times a second through the relay, twenty directly.
 for(const [entry,seat] of pads)if(even||entry.pad.transport!=='relay')pocketTell(entry,seat,leaves,screen,now)
 pocketOut.seen.clear()
 for(const [car,path,v] of leaves)pocketOut.seen.set(car+'.'+path,{v,t:now})
 // Through the relay a phone is told every second time: keep what it has not heard for a moment.
 pocketOut.events=pocketOut.events.filter(event=>now-event.at<300)
}
// What shakes a lens belongs to that driver alone, on the host's own phone as on the others.
const pocketJolts={wall:x=>.055+.052*x,bump:()=>.062,land:()=>.105,hit:()=>.084,pop:()=>.07,tab:()=>.07,strip:()=>.07,jump:()=>.07,link:()=>.07}
function pocketCue(name,p,x){
 if(!p||!Object.hasOwn(pocketJolts,name))return
 if(pocketHost){
  if(p.i===ownSeat)pocketOut.shake=max(pocketOut.shake,pocketJolts[name](+x||0))
  if(p.human&&pocketOut.events.length<64)pocketOut.events.push({n:++pocketOut.serial,at:performance.now(),e:[1,p.i,name,+(+x||0).toFixed(2)]})
 }
}
if(pocketHost){
 const spray=burst
 burst=function(p,c,n,x=p.x){
  if(!settlingGrid&&typeof c==='number'&&pocketOut.events.length<64)pocketOut.events.push({n:++pocketOut.serial,at:performance.now(),e:[0,p.i,c,n,+x.toFixed(2)]})
  spray(p,c,n,x)
 }
 // A phone that is put away stops drawing, and with it the race. Let nobody drive on blind.
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing'&&!reelBusy())show('paused')})
}

// ---------------------------------------------------------------- a view
const pocketWhole=(v,top)=>Number.isInteger(v)&&v>=0&&v<top
// Numbers that name a drink are looked up in a list: only one that is there gets in.
const pocketDrinkAt=poseKeys.map(key=>['usedDrink','hitDrink','laughDrink'].includes(key))
const pocketDrinkIn=new Set(['item','threat.id'])
const pocketIn={off:null,far:0,jit:0,gap:17,delay:60,heard:0,queue:[],parts:null,round:-1,cfg:'',me:-1,running:new Map(),
 rings:[],local:{steer:0,back:false},turn:0,shake:0,ready:false,last:[],beat:9,T:Infinity,names:[]}
function pocketHear(bytes){
 // The buffer comes from the pad page, another window: it is no ArrayBuffer of this one.
 let data
 try{data=new DataView(bytes)}catch{return}
 if(data.byteLength<12||data.byteLength>1400||data.getUint8(0)!==70)return
 const now=performance.now(),round=data.getUint8(1),moving=data.getUint8(2)&1,t=data.getFloat64(4),net=pocketIn
 // A clock a page can have: milliseconds since it was loaded. Beyond what a number counts
 // one by one, a loop that steps through the ticks of it would never end.
 if(!(t>=0&&t<1e12))return
 // The host's clock, as near as the fastest picture so far says. It may drift, slowly.
 const lead=now-t
 if(net.off===null||lead<net.off){net.off=lead;net.far=0}
 else if(lead-net.off>2000){
  // One picture that comes seconds late says nothing of the host's clock, and is too old to
  // draw. A dozen in a row do: the host's page was loaded again, and its clock began anew.
  if(++net.far<12)return
  net.off=lead;net.far=0
  for(const ring of net.rings)if(ring)ring.length=0
 }else{
  // Pictures that come later than the fastest one are a slower link, and the view waits
  // longer for them (`jit`). They never set the clock back: that turns the race back.
  net.far=0
  net.off+=min(.2,(lead-net.off)*.01)
 }
 net.heard=max(net.heard,t)
 net.jit=max(lead-net.off,net.jit*.985)
 net.at=now
 let at=12
 while(at+9<=data.byteLength){
  const car=data.getUint8(at),lo=data.getUint32(at+1),hi=data.getUint32(at+5)
  at+=9
  if(car>=fieldSize)return
  const ring=net.rings[car]??=[],old=ring.length>=24?ring.shift().v:null
  const v=old||new Float32Array(poseKeys.length)
  v.fill(0)
  for(let k=0;k<poseKeys.length;k++){
   if(!((k<32?lo>>>k:hi>>>(k-32))&1))continue
   if(at+4>data.byteLength)return
   const n=data.getFloat32(at);at+=4
   v[k]=!Number.isFinite(n)||pocketDrinkAt[k]&&!pocketWhole(n,items.length)?0:n
  }
  // How far apart a kart's pictures come decides how far behind the newest this phone draws.
  if(ring.length&&t>ring.at(-1).t)net.gap=mix(net.gap,min(250,t-ring.at(-1).t),.04)
  // Pictures can overtake one another. Keep each kart's in the host's order.
  let i=ring.length
  while(i&&ring[i-1].t>t)i--
  ring.splice(i,0,{t,round,moving,v})
 }
}
// Events from the host, as the pad page hands them on.
function pocketEvent(data){
 const net=pocketIn
 if(typeof data?.pp==='string'&&data.pp.length<=1400){
  try{pocketHear(Uint8Array.from(atob(data.pp),c=>c.charCodeAt(0)).buffer)}catch{}
 }else if(Array.isArray(data?.pc)){
  const [id,i,n,text]=data.pc
  if(typeof text!=='string'||!pocketWhole(n-1,64)||!pocketWhole(i,n)||text.length>1024)return
  if(net.parts?.id!==id)net.parts={id,list:[]}
  net.parts.list[i]=text
  if(i!==n-1||net.parts.list.length!==n||net.parts.list.includes(undefined))return
  let message
  try{message=JSON.parse(net.parts.list.join(''))}catch{}
  net.parts=null
  if(message&&typeof message==='object')net.queue.push({message,at:performance.now()})
 }else if(data?.pk&&typeof data.pk==='object')net.queue.push({message:data.pk,at:performance.now()})
 if(net.queue.length>600)net.queue.splice(0,net.queue.length-600)
}
// What the pad on this phone holds right now: the view looks back and turns its wheel at once.
function pocketLocal(input){
 pocketIn.local.steer=clamp(+input?.steer||0,-1,1)
 pocketIn.local.back=!!input?.back
}
// The table of a result, from what the karts hold. Their last numbers come after the screen
// does, so it is laid again with every word from the host while it shows.
function pocketBoard(){
 const over=pocketIn.over
 if(!over||state!=='won'&&state!=='over')return
 $('over-title').textContent=String(over.title??'').slice(0,60)
 const board=cup?cupBoard():null
 $('over-best').textContent=board?board.best:''
 const detail=board?board.detail:standings()
 if(detail!==pocketIn.board)$('over-detail').innerHTML=pocketIn.board=detail
}
// What a round is made of, as the host names it. Every part is an index into a list this page has too.
function pocketFits(c,me){
 return !!c&&Number.isInteger(c.seats)&&pocketWhole(c.seats-1,4)&&pocketWhole(me,c.seats)&&pocketWhole(c.mode,3)&&pocketWhole(c.cls,fizzClasses.length)&&
  pocketWhole(c.course,circuits.length)&&pocketWhole(c.heat,cupIds.length)&&Array.isArray(c.crew)&&c.crew.length===fieldSize&&
  c.crew.every(id=>pocketWhole(id,roster.length))&&new Set(c.crew).size===fieldSize&&Array.isArray(c.kart)&&c.kart.length===4&&
  // Cap Chase may be held on any course. A race stays off the arenas.
  c.kart.every(id=>pocketWhole(id,vehicles.length))&&(c.mode===2||!circuits[c.course].arena)
}
function pocketSetup(c,racing){
 const net=pocketIn
 window.pocketLink?.busy?.(12000)
 seats=c.seats;keyboardSeats=0
 for(let i=0;i<fieldSize;i++)crew[i]=c.crew[i]
 for(let i=0;i<4;i++){
  carChoice[i]=c.kart[i]
  // Every seat is a phone here, for the words in the HUD.
  phones[i]=i<seats?{stub:true,ready:true,pad:{connected:true,age:0,input:{steer:0}}}:null
 }
 driverID=crew[0];modelID=carChoice[0]
 modeId=c.mode;cup=c.mode===1;chase=c.mode===2;trial=false
 classId=c.cls;selected=c.course;heat=c.heat
 // reset() starts a cup over in the garage and moves it on by itself after a result. Here the
 // host has said which heat it is, also to a phone that comes to it from its own garage, in
 // the middle of a cup: a page that was loaded again showed the first course through the second heat.
 const was=state
 state=racing?'playing':'title'
 reset()
 state=was
 net.running.clear();net.turn=0;net.beat=9
 Object.assign(pocketReel,{count:0,next:0,stop:-Infinity,line:false,tape:false,crossed:[],waited:{}})
 for(const p of cars)p.trail=0
 // The band counts a new round in from the top (sound.js), on a phone that plays it.
 if(racing)onCue?.('start')
 warmField()
}
function pocketScene(s){
 const net=pocketIn,c=s.cfg
 if(!['title','playing','paused','won','over','help'].includes(s.state)||!pocketFits(c,s.me))return
 net.me=ownSeat=s.me
 // Names are another player's text: cut as the host cuts them, and only ever written as text.
 net.names=Array.isArray(s.names)?s.names.slice(0,4).map(cleanName):[]
 // The garage is the pad's, on top of this page. What is chosen there is built here meanwhile,
 // once it has stood for a moment, so that the course and the karts are there when the race starts:
 // building them stops this phone's pad for as long as it takes.
 if(s.state==='title'||s.state==='help'&&s.from==='title'){
  if(state!=='title')show('title')
  net.cfg='';net.over=null;net.ready=true
  const key=JSON.stringify(c)
  if(key!==net.garage){net.garage=key;net.garageAt=performance.now();net.pending=c}
  return
 }
 net.pending=null;net.garage=''
 const cfg=(s.round|0)+JSON.stringify(c),anew=cfg!==net.cfg
 if(anew){
  net.cfg=cfg;net.round=s.round|0
  pocketSetup(c,true)
 }
 // Tips opened from a pause are the host's to read: the race stands still here.
 const next=s.state==='help'?'paused':s.state
 // A race that ends under this phone's eyes has its shot of the line, as on the host: cut now,
 // from the pictures up to the one it stopped in, and shown with the result. A film that came
 // a frame later found the podium on the screen and its tune already playing.
 const ending=(next==='won'||next==='over')&&state==='playing'&&!anew
 if(ending){pocketRecord(Infinity);pocketFilms(true)}
 if(next!==state||anew&&next==='playing'){
  const begun=next==='playing'&&anew
  show(next)
  if(begun){reel.card=!!s.card;raiseCurtain()}
 }
 if(!s.card&&reelBusy())skipReel()
 net.over=s.over&&typeof s.over==='object'?s.over:null
 net.board=''
 pocketBoard()
 net.ready=true
 // What the karts hold is the host's word. A shot that cannot be laid out is left out.
 if(ending)try{announceLine()}catch(error){clearLineFilm();console.warn(error)}
}
// A value may only take the place of one of its own kind. Text stays where text was.
function pocketDecode(v,was,nested){
 if(v===null)return was===null||was===undefined||typeof was==='object'?[null]:undefined
 if(typeof v==='number')return Number.isFinite(v)&&(typeof was==='number'||typeof was==='boolean'||was===undefined||nested&&was===null)?[v]:undefined
 if(typeof v==='boolean')return typeof was==='boolean'||typeof was==='number'||was===undefined?[v]:undefined
 if(typeof v==='string')return typeof was==='string'&&!nested?[v.slice(0,48)]:undefined
 if(typeof v!=='object'||Array.isArray(v))return undefined
 const plain=was===null||was===undefined||typeof was==='object'&&!Array.isArray(was)
 if(pocketWhole(v.$c,fieldSize))return plain?[cars[v.$c]]:undefined
 if(v.$o)return plain?[was&&!cars.includes(was)&&Object.getPrototypeOf(was)===Object.prototype?was:{}]:undefined
 return undefined
}
function pocketPut(car,path,v,r,t){
 const net=pocketIn,id=car+'.'+path
 // A seat is a whole number: "1" finds a kart as well, and "map" finds something every list has.
 if(typeof path!=='string'||path.length>40||car!==-1&&!pocketWhole(car,fieldSize))return
 if(car===-1){
  const slot=Object.hasOwn(pocketWorld(),path)?pocketWorld()[path]:null,kind=pocketKinds[path]??'number'
  if(!slot)return
  let value
  if(kind==='number'){if(typeof v!=='number'||!Number.isFinite(v))return;value=v}
  else if(kind==='car'){if(v!==null&&!pocketWhole(v?.$c,fieldSize))return;value=v===null?null:cars[v.$c]}
  else if(kind==='cars'){
   if(v!==null&&!(Array.isArray(v)&&v.length===fieldSize&&v.every(a=>pocketWhole(a?.$c,fieldSize))))return
   value=v===null?null:v.map(a=>cars[a.$c])
  }else{if(!Array.isArray(v)||!v.every(a=>typeof a==='number'))return;value=v}
  slot[1](value)
  net.running.delete(id)
  if(r&&kind==='number'&&!Number.isInteger(v))net.running.set(id,{put:slot[1],v,r:Math.sign(r),t})
  return
 }
 const p=cars[car],keys=path.split('.')
 // No name that every object has: a kart keeps its own toString, and its prototype.
 if(!p||keys.length>3||pocketSkip.has(keys[0])||keys.some(key=>!key||key in Object.prototype))return
 let o=p
 for(let i=0;i<keys.length-1;i++){
  const inner=o[keys[i]]
  if(!inner||typeof inner!=='object'||cars.includes(inner)||Object.getPrototypeOf(inner)!==Object.prototype)return
  o=inner
 }
 const key=keys.at(-1),got=pocketDecode(v,Object.hasOwn(o,key)?o[key]:undefined,keys.length>1)
 if(!got||pocketDrinkIn.has(path)&&!pocketWhole(got[0],items.length))return
 const value=got[0]
 if(value===null||value!==o[key]&&typeof value==='object')for(const other of net.running.keys())if(other.startsWith(id+'.'))net.running.delete(other)
 o[key]=value
 net.running.delete(id)
 // Only a clock runs on: a count or a drink is a whole number and stays one.
 if(r&&typeof value==='number'&&!Number.isInteger(value)&&!pocketDrinkIn.has(path))net.running.set(id,{put:n=>{o[key]=n},v:value,r:Math.sign(r),t})
}
// The same goes for a word it cannot draw: the next one may put it right, so the frames go on.
const pocketGuard=run=>(...args)=>{
 try{run(...args);pocketGuard.failed=0}
 catch(error){if(!pocketGuard.failed++)console.warn(error)}
}
function pocketApply(message){
 // A word this page cannot take must not stop its frames.
 try{pocketTake(message)}catch(error){console.warn(error)}
}
function pocketTake({t,s,u,e}){
 if(s&&typeof s==='object')pocketScene(s)
 if(Array.isArray(u)){
  for(const leaf of u)if(Array.isArray(leaf))pocketPut(leaf[0],leaf[1],leaf[2],+leaf[3]||0,+t||0)
  pocketBoard()
 }
 if(Array.isArray(e)&&state==='playing')for(const event of e.slice(0,32)){
  if(!Array.isArray(event))continue
  if(event[0]===0){
   const p=pocketWhole(event[1],fieldSize)&&cars[event[1]],n=event[3],x=event[4]
   if(p&&Number.isFinite(event[2])&&n>0&&n<=40&&Number.isFinite(x))burst(p,event[2],n|0,clamp(x,-12,12))
  }else if(Object.hasOwn(pocketJolts,event[1]))pocketIn.shake=max(pocketIn.shake,min(.2,pocketJolts[event[1]](clamp(+event[2]||0))))
 }
}
// The host's clock at the moment this view draws.
function pocketNow(now){
 const net=pocketIn
 if(net.off===null)return Infinity
 const want=clamp(net.gap+net.jit+6,24,220)
 net.delay+=(want-net.delay)*.04
 return now-net.off-net.delay
}
function pocketPose(p,T){
 const ring=pocketIn.rings[p.i]
 if(!ring?.length)return
 let b=ring.length-1
 while(b>0&&ring[b-1].t>=T)b--
 const next=ring[b],prev=ring[b-1]
 const same=frame=>frame&&frame.round===(pocketIn.round&255)
 let a=next,z=next,f=0,run=0
 if(T<next.t&&same(prev)&&same(next)){a=prev;f=(T-prev.t)/max(1e-3,next.t-prev.t)}
 else if(!same(next))return
 else if(T>next.t&&next.moving&&state==='playing')run=min(.12,(T-next.t)/1000)
 for(let k=0;k<poseKeys.length;k++){
  const u=a.v[k],v=z.v[k]
  p[poseKeys[k]]=pocketStepAt[k]?(f<.5?u:v):u+(v-u)*f
 }
 if(run&&!p.stuck&&!p.rewind){
  const go=p.v*run*(p.drag?.84:1)
  p.s+=go;p.meters+=go;p.x=clamp(p.x+p.vx*run,-railLimit(p),railLimit(p))
 }
}
// The result waits for the picture the race stopped in, which the film of the line ends with:
// a picture may be lost and come again a frame later. Not for long, and everything after it waits too.
function pocketStay({message,at},now){
 const s=message.s
 return !!s&&(s.state==='won'||s.state==='over')&&state==='playing'&&now-at<400&&cars.some(p=>pocketIn.rings[p.i]?.at(-1)?.moving)
}
// Once per frame in a view, in place of the simulation.
function pocketFrame(dt){
 const net=pocketIn,now=performance.now(),T=net.T=pocketNow(now)
 while(net.queue.length&&(!(net.queue[0].message.t>T)||now-net.queue[0].at>400)&&!pocketStay(net.queue[0],now))pocketApply(net.queue.shift().message)
 pocketTrim(now)
 if(net.pending&&state==='title'&&now-net.garageAt>350){
  const c=net.pending
  net.pending=null
  pocketSetup(c,false)
  // The faces on the card before the race, while nobody waits for them: one at a time, since
  // each takes a while and this phone's pad stands still meanwhile.
  net.faces=crew.slice(0,seats);net.faceAt=performance.now()
 }else if(net.faces?.length&&state==='title'&&now-net.faceAt>300){
  window.pocketLink?.busy?.(8000)
  closeUp(net.faces.shift())
  net.faceAt=performance.now()
 }
 if(!net.ready||state==='title')return
 for(const p of cars)pocketPose(p,T)
 if(T<Infinity)for(const {put,v,r,t} of net.running.values()){
  const n=v+r*(T-t)/1000
  put(r<0&&v>0?max(0,n):n)
 }
 pocketRecord(T)
 pocketFilms(false)
 if(tape.stamp&&pocketTimed(cars[tape.winner]))tape.stamp=cars[tape.winner].finish
 // The three ticks and the go, for a phone that plays the band: the host's own cues stay with it.
 // The first tick is the band's own. A clock that is set right by a hair never ticks twice.
 const beat=Math.ceil(countdown/.62)
 if(state==='playing'&&beat<net.beat){
  if(net.beat<9)onCue?.(beat?'tick':'go',null,beat)
  net.beat=beat
 }
 const live=state==='playing'&&!countdown
 // The wheel in the hands turns with the thumb, before the host has heard of it.
 const own=cars[net.me]
 if(own&&live&&own.human&&!own.autopilot&&!own.spin&&!own.stuck&&!own.rewind&&!own.finish){
  net.turn=ease(net.turn,net.local.steer,dt*own.vehicle.response)
  own.turn=net.turn
 }else if(own)net.turn=own.turn
 phone[net.me]=net.local.back?256:0
 // The fizz behind a boost is laid here, where it is drawn.
 if(live){
  for(const p of cars){
   const last=net.last[p.i]??p.s
   net.last[p.i]=p.s
   if(!(p.boost||chase&&p===holder&&p.v>8)||p.finish){p.trail=0;continue}
   p.trail-=dt
   for(let n=0;p.trail<=0&&n<4;n++){
    wakes.push({gold:p===holder,s:mix(p.s,last,clamp(-p.trail/max(dt,1e-3))),x:p.x,life:1.72,seq:0,p})
    p.trail+=.038
   }
  }
  for(let i=wakes.length-1;i>=0;i--){
   const w=wakes[i]
   if(w.gold&&w.p!==holder){w.gold=false;w.life=min(.24,w.life)}
   if((w.life-=dt)<=0)wakes.splice(i,1)
  }
 }else if(state!=='paused'&&state!=='help')wakes.length=0
 shake=net.shake=max(0,net.shake-dt)
}

// ---------------------------------------------------------------- a view: the finish on film
// The host's two films are poses, one for every tick of the race (`lineFilm` in finish.js, `tape`
// in race.js). A view has those poses in the pictures it draws from, so nothing more is sent: it
// keeps the last two and a half seconds before the line, a pose every 120th of a second by the
// host's clock, and cuts both films out of them when it hears who crossed the line.
const pocketReel={frames:[],next:0,count:0,k:0,stop:-Infinity,line:false,tape:false,crossed:[],waited:{}}
const pocketReelSize=300,pocketTick=1000/120
const pocketWay=poseKeys.map(key=>key==='s'||key==='x'||key==='meters')
// A picture holds a place as 32 bits, and the line of some courses rounds to a place just before it.
const pocketHome=s=>!chase&&s>=finishLine-.01
// One kart at one moment of the host's clock, between two pictures and never past the newest.
// 0 where there is nothing to film: no picture, another round, or a race that stands still.
function pocketShot(p,T,dst){
 const ring=pocketIn.rings[p.i]
 if(!ring?.length)return 0
 let b=ring.length-1
 while(b>0&&ring[b-1].t>=T)b--
 const next=ring[b],prev=ring[b-1],round=pocketIn.round&255
 if(next.round!==round||T>next.t)return 0
 const parked=frame=>pocketHome(frame.v[pocketKey.s])&&!frame.v[pocketKey.v]
 const still=!next.moving,home=parked(next)
 // The moment of a picture is that picture, unless the race stopped in it: see below.
 let a=next,f=0
 if(T<next.t||still){
  if(prev?.round!==round)return 0
  a=prev;f=(T-prev.t)/max(1e-3,next.t-prev.t)
  // From a picture of a race that stood still, in a pause, nothing is blended: the next one
  // that moves may come 400 ms later, and the karts would crawl through all of that time.
  if(!a.moving)return 0
 }
 // Two pictures are not blended either when the later one is no part of the drive:
 // - A kart is parked in the very tick it crosses the line in, so the first picture from beyond
 //   the line has it at a standstill, its hands and its fizz at rest. Blended, it slowed down
 //   before the line and crossed it up to three ticks late, and a rival it beat by a nose was
 //   level with it in the picture.
 // - The picture a race stops in is laid out for the result: the winner in the middle of the
 //   road, in Cap Chase at the start. Two players who cross the line within a picture of each
 //   other end the race there.
 // Up to such a picture the film runs on from the one before, at the speed the kart had, and
 // no further than where it was parked. At the moment of that picture a kart that was parked
 // within reach is where the picture has it: it may have crossed in the last tick before it.
 if(still||home&&a!==next&&!parked(a)){
  const run=(T-a.t)/1000
  if(run>.2)return 0
  for(let k=0;k<poseKeys.length;k++)dst[poseKeys[k]]=a.v[k]
  if(!dst.stuck&&!dst.rewind&&!parked(a)){
   // Not a computer driver that the host drove home after the last player, in that same tick
   // (`finishField()`): it is parked beyond a line it was 60 m from.
   let go=dst.v*run*(dst.drag?.84:1)
   const left=home?next.v[pocketKey.s]-dst.s:Infinity
   go=max(0,T>=next.t&&left<go*1.3+.4?left:min(go,left))
   dst.s+=go;dst.meters+=go;dst.x=clamp(dst.x+dst.vx*run,-railLimit(p),railLimit(p))
  }
  return parked(a)?2:1
 }
 for(let k=0;k<poseKeys.length;k++){
  const u=a.v[k],v=next.v[k]
  dst[poseKeys[k]]=pocketStepAt[k]?(f<.5?u:v):u+(v-u)*f
 }
 return home?2:1
}
// One frame of the reel: every kart at its moment, or nothing when one of them has no pose then.
function pocketExpose(serial,when){
 const reel=pocketReel
 const frame=reel.frames[reel.next]??=cars.map(()=>({}))
 const before=reel.count?reel.frames[mod(reel.next-1,pocketReelSize)]:null
 for(const p of cars){
  const dst=frame[p.i],got=pocketShot(p,when(p),dst)
  if(!got)return
  dst.offRoad=false
  if(!pocketHome(dst.s))continue
  // The first frame beyond the line is the crossing. A kart that was home when the film began
  // crossed long ago.
  const since=reel.crossed[p.i]??=before?serial:-9
  // Home, it keeps the pose it crossed in.
  if(got===2&&before)for(let n=0;n<poseKeys.length;n++)if(!pocketWay[n])dst[poseKeys[n]]=before[p.i][poseKeys[n]]
  // It leaves the road after the line, as on the host, but not before a rival's close finish
  // is over, which is cut to the tick: a phone's ticks are not the race's own.
  dst.offRoad=serial-since>2
 }
 frame.k=serial
 reel.next=(reel.next+1)%pocketReelSize;reel.count=min(pocketReelSize,reel.count+1)
}
function pocketRecord(T){
 const reel=pocketReel
 if(reel.line&&reel.tape||T!==T)return
 // Only what every kart has a picture for: a tick waits for the pictures on their way.
 let limit=T
 for(const p of cars)limit=min(limit,pocketIn.rings[p.i]?.at(-1)?.t??-Infinity)
 const k=Math.floor(limit/pocketTick)
 if(!Number.isSafeInteger(k))return
 if(!(chase?time>chaseLength-3:cars.some(p=>p.s>=finishLine-230))){reel.k=k;return}
 // After a pause, a phone that stood still or a host whose clock began anew, the film goes on
 // from where the race does.
 if(!(k-reel.k<=60)||k<reel.k-240)reel.k=k-1
 for(let n=0;n<64&&reel.k<k;n++){
  const at=++reel.k*pocketTick
  pocketExpose(reel.k,()=>at)
 }
 // The moment a race stops in, for a pause or for good, is a frame of its own between two
 // ticks. A kart may cross the line in the last tick before it, and a race that two players
 // end a nose apart would have no shot of its line: one in five had none.
 const stops=[]
 for(const p of cars){
  const ring=pocketIn.rings[p.i]
  let j=ring.length-1
  if(ring[j].moving)return
  while(j>0&&!ring[j-1].moving)j--
  if(!j||ring[j].t>T)return
  stops[p.i]=ring[j].t
 }
 const last=max(...stops)
 if(!(last>reel.stop))return
 reel.stop=last
 pocketExpose(Math.floor(last/pocketTick)+.5,p=>stops[p.i])
}
// The last of the reel up to a tick, oldest first, as a film of its own.
function pocketCut(end,most){
 const reel=pocketReel,out=[]
 for(let i=0;i<reel.count&&out.length<most;i++){
  const frame=reel.frames[mod(reel.next-1-i,pocketReelSize)]
  if(frame.k<=end)out.unshift(frame.map(pose=>({...pose})))
 }
 return out
}
// The host's clock counts whole ticks, and a crossing lies inside one.
const pocketTickAfter=seconds=>Math.ceil(seconds/STEP-1e-6)*STEP
// A finishing time is the host's word: a film is only cut by one that a race can have.
const pocketTimed=p=>p.finish>0&&p.finish<1e6
// Once a frame while the race runs, and once more, `final`, when the result comes.
function pocketFilms(final){
 const reel=pocketReel
 // A crossing is told in words, a little after the pictures of it, and the words of one batch
 // may come a frame apart: the kart that is told first is not always the first over the line.
 // So a film waits six frames for the rest. A crossing that is not on the reel, on a page that
 // was loaded after it or through a link that stood still, is left out.
 const cut=(name,p,most)=>{
  if(!pocketTimed(p))return []
  const at=reel.crossed[p.i],waited=reel.waited[name]=(reel.waited[name]||0)+1
  if(at>0&&(final||waited>6))return pocketCut(at,most)
  return final||at===-9||waited>90?[]:null
 }
 if(!chase&&!reel.tape&&cars.some(p=>p.finish)){
  const first=sortedCars()[0],frames=cut('tape',first,241)
  if(frames){
   reel.tape=true
   if(frames.length>24){
    tape.frames=frames;tape.next=0
    tape.stamp=first.finish;tape.winner=first.i;tape.end=pocketTickAfter(first.finish)
   }
  }
 }
 if(!chase&&!reel.line&&cars.some(p=>p.human&&p.finish)){
  const focus=sortedCars().find(p=>p.human),frames=cut('line',focus,80)
  if(frames){
   reel.line=true
   if(frames.length>24){
    lineFilm.frames=frames;lineFilm.next=0
    lineFilm.focus=focus.i;lineFilm.end=pocketTickAfter(focus.finish)
   }
  }
 }
 // Cap Chase has no line: its shot ends with the last moment the karts moved in.
 if(chase&&final&&!reel.line){
  const frames=pocketCut(Infinity,80)
  reel.line=reel.tape=true
  if(frames.length>24){
   lineFilm.frames=frames;lineFilm.next=0
   lineFilm.focus=sortedCars()[0].i;lineFilm.end=chaseLength
  }
 }
}

// ---------------------------------------------------------------- both: a picture a phone can draw
// A phone has a quarter of a laptop's graphics. Draw fewer pixels until the frames come on time,
// and more again when there is time to spare. `renderTrim` in engine.js scales the 3D layer only.
const pocketPace={t:0,frames:0,slow:0,since:0}
function pocketTrim(now){
 const pace=pocketPace
 if(pace.t){
  const dt=now-pace.t
  pace.frames++
  if(dt>24)pace.slow++
 }
 pace.t=now
 if(!pace.since)pace.since=now
 if(now-pace.since<2000||document.hidden)return
 const late=pace.slow/max(1,pace.frames),was=renderTrim
 if(state==='playing'){
  if(late>.2)renderTrim=max(.5,renderTrim*.85)
  else if(late<.02&&pace.frames>110)renderTrim=min(1,renderTrim*1.08)
 }
 pace.frames=pace.slow=0;pace.since=now
 if(renderTrim!==was){renderScale();renderer.setSize(innerWidth,innerHeight)}
}
if(pocketRole){
 document.documentElement.classList.add('pocket')
 // The pad page on top takes every touch and has the sound's first tap.
 window.pocketLink={role:pocketRole,ready:()=>!!renderer&&cars.length>0&&typeof _last==='number',
  hear:pocketHear,event:pocketEvent,local:pocketLocal,sound:()=>_unlockSound(),
  // Also graphics that went before anybody listened for it.
  failed:()=>!renderer||graphicsLost||renderer.getContext?.()?.isContextLost?.()===true,seat:link=>seatLocalPad(link),open:()=>wantRoom(),
  // Whether this phone has the winner's film, for its Finish cam button.
  film:()=>!!tape.stamp,
  // A friend's phone plays the band when its owner turns it on, at the level of the pad's own
  // sounds. Neither is kept with the game's own settings: those are for this address as a big screen.
  music:(on,gain=.8)=>{
   _muted=!on
   if(!on)return
   window.soundFrame?.turn?.(gain)
   _unlockSound()
  },
  raised:()=>!!window.soundFrame?.raised?.()}
}
