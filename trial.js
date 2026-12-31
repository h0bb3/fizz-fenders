// Bottle a run at 15 samples per second. The ghost is cosmetic and can't tow you.
let trial=false,recording=[],ghost=null,ghostS=0,ghostTime=0
function recordKey(key,i){
 // Older laps could retain extra boost by lifting the throttle. Preserve
 // those saves but start a separate record book for the corrected physics.
 if(key==='bottle')key='clean-lap'
 return (i?key+'-'+i:key)+(classId===1?'':'-class'+classId)+(seamRules()?'-seams'+seamRules():'')+'-v3'
}
function readRecord(key,i){return FIXED_SEED?null:saved.get(recordKey(key,i),null)}
let winRecords,bottles
const classRecords=[]
function readBest(i){
 const t=readRecord('best',i)
 return Number.isFinite(t)&&t>0?t:null
}
function readBottle(i){
 const b=readRecord('bottle',i)
 if(b?.model==null&&typeof b?.fat==='boolean')b.model=+b.fat
 if(!Number.isInteger(b?.id)||b.id<0||b.id>=roster.length||!Number.isInteger(b.model)||!vehicles[b.model]||!Number.isFinite(b.time)||b.time<=0)return null
 if(!Array.isArray(b.samples)||!b.samples.length||b.samples.length>2700||
    !b.samples.every(row=>Array.isArray(row)&&row.length===6&&row.every(Number.isFinite)))return null
 return b
}
function loadRecords(){
 if(!classRecords[classId]){
  winRecords=circuits.map((_,i)=>readBest(i))
  bottles=circuits.map((_,i)=>readBottle(i))
  classRecords[classId]={winRecords,bottles}
 }else{
  ;({winRecords,bottles}=classRecords[classId])
 }
}
let bottle,splitTimes=[]
const ghostPaint=new T.MeshPhongMaterial({transparent:true,opacity:.58,color:0x43f2fa,specular:0xffffff,shininess:54,depthWrite:true})
// A kart of its own, straight from the garage: its driver acts out the bottled run.
// Each driver and kart is built once, however many records are set.
const haunted=new Map()
function ghostKart(id,model){
 const key=id+'-'+model
 if(!haunted.has(key)){
  const car=buildKart(id,vehicles[model]),own=new Set(hauntDriver(car.pilot)),g=group()
  car.rig.traverse(m=>{
   if(m.material===pen||m.material===shadowInk)m.visible=false
   else if(m.isMesh&&!own.has(m))m.material=ghostPaint
  })
  car.dial.visible=car.lamps.visible=false
  g.add(car.rig);g.userData.car=car;haunted.set(key,g)
 }
 return haunted.get(key)
}
// A first lap needs a target before it has a ghost. Allow for the
// standing start and round up to a whole second for the garage card.
function trialTarget(){return Math.ceil(lengthM/(45.5*raceClass().pace)+.55)}
function trialMenu(){
 $('trial').innerHTML='<kbd>T</kbd> '+(trial?'Back to race':'Time trial')
 $('trial').onclick=()=>screenInput('KeyT')
 $('go').innerHTML='<kbd>ENTER</kbd> '+(trial?'GO':'RACE')+' <em>❯❯</em>'
}
function trialReset(){
 loadRecords()
 recording=[];splitTimes=[];ghostS=-12
 best=winRecords[zone]
 $('best').textContent=best===null?'—':formatScore(best)
 bottle=bottles[zone]
 if(ghost)ghost.visible=false
 if(trial&&bottle){
  const next=ghostKart(bottle.id,bottle.model)
  if(ghost!==next){
   if(ghost)scene.remove(ghost)
   scene.add(ghost=next)
   if(!ghost.userData.warmed){
    warmGarage()
    ghost.userData.warmed=true
   }
  }
 }
 trialMenu();chaseMenu();cupMenu()
}
function trialGap(stamp,previous){
 if(stamp===previous)return 'MATCH'
 return stamp<previous?resultGap(previous,stamp).replace('+','−'):resultGap(stamp,previous)
}
function trialStep(dt){
 const p=player
 if(recording.length<=time*15&&recording.length<2700){
  recording.push([p.s,p.x,p.turn,p.slide,p.air,p.boost].map(v=>Math.round(v*1000)/1000))
 }
 const from=p.s
 tickCar(p,dt)
 p.strawSide=strawHand(p)
 if(splitTimes.length<2&&p.s>=lengthM*(splitTimes.length+1)/3){
  const before=bottle?.splits?.[splitTimes.length]
  const stamp=crossedAt(from,p.s,lengthM*(splitTimes.length+1)/3,dt)
  splitTimes.push(stamp)
  const split=Number.isFinite(before)?trialGap(stamp,before):formatScore(stamp)
  alertHUD(p,'S'+splitTimes.length+'  '+split,1.04)
 }
 collectLine()
 if(p.s<lengthM)return
 score=time=crossedAt(from,p.s,lengthM,dt)
 cue('finish',p,1)
 // A different tab may have beaten the ghost we raced against.
 const other=readBottle(zone)
 if(other&&(!bottle||other.time<bottle.time))bottles[zone]=bottle=other
 const goal=!bottle?trialTarget():null
 const improved=!p.assisted&&(!bottle||time<bottle.time),change=bottle?trialGap(time,bottle.time):null
 if(improved&&time<180){
  bottles[zone]=bottle={time,id:p.id,model:p.model,samples:recording,splits:splitTimes}
  if(!FIXED_SEED)saved.set(recordKey('bottle',zone),bottle)
 }
 p.x=p.air=p.slide=p.pulse=p.jet=p.boost=p.turn=p.drift=p.surf=p.land=p.hop=p.kick=p.braking=p.pressure=0
 shake=wakes.length=pool.length=0
 sound(688,.56,'triangle',improved?1440:427)
 endRound(improved,{title:improved?'NEW TIME!':'TIME TRIAL',detail:formatScore(time,3)+(change===null?'':'   •   '+change)})
 $('over-best').textContent=p.assisted?'CPU assisted · No ghost saved':time>=180?'Capture limit 3 minutes':improved?(goal?(time<=goal?'Target beaten!':'Target '+formatScore(goal))+' · ':'')+'Ghost bottled!':'Best   '+formatScore(bottle.time)
}
function playback(showGhost){
 if(!ghost)return
 ghost.visible=false
 if(!showGhost||!bottle)return
 if(time>=bottle.time){ghostS=lengthM;return}
 const frames=bottle.samples,k=min(time*15,frames.length-1)
 const a=frames[Math.floor(k)],b=frames[Math.ceil(k)]
 const [s,x,turn,slide,air,boost]=a.map((v,i)=>mix(v,b[i],k%1))
 ghostS=s
 if(s<player.s-3||s>player.s+150||Math.hypot(s-player.s,x-player.x)<2.7)return
 const pos=track(s,x)
 ghost.position.copy(pos.p);ghost.quaternion.copy(pos.q);ghost.visible=true
 const {pilot,wings,jets}=ghost.userData.car
 for(const {wing} of wings){
  wing.visible=air>0;wing.scale.x=max(.001,clamp(glideLift(air)*2.7))
 }
 for(const o of jets)o.visible=boost>0
 poseGhost(pilot,clamp(time-ghostTime,0,.1),{turn,slide,air,boost,v:(a[0]-(frames[Math.floor(k)-1]??a)[0])*15});ghostTime=time
 ghost.children[0].rotation.z=-turn*.19*glideLift(air)
 ghost.children[0].rotation.y=-turn*.198-slide*.42
 ghost.children[0].position.y=.02+glideLift(air)*4.65
}
