// Bottle a run at 15 samples per second. The ghost is cosmetic and can't tow you.
let trial=false,recording=[],ghost=null,ghostS=0
function recordKey(key,i){return i?key+'-'+i:key}
function readRecord(key,i){return FIXED_SEED?null:saved.get(recordKey(key,i),null)}
const winRecords=circuits.map((_,i)=>{
 const t=readRecord('best',i)
 return Number.isFinite(t)&&t>0?t:null
})
const bottles=circuits.map((_,i)=>{
 const b=readRecord('bottle',i)
 if(b?.model==null&&typeof b?.fat==='boolean')b.model=+b.fat
 if(!Number.isInteger(b?.id)||b.id<0||b.id>=roster.length||!Number.isInteger(b.model)||!vehicles[b.model]||!Number.isFinite(b.time)||b.time<=0)return null
 if(!Array.isArray(b.samples)||!b.samples.length||b.samples.length>2700||
    !b.samples.every(row=>Array.isArray(row)&&row.length===6&&row.every(Number.isFinite)))return null
 return b
})
let bottle,splitTimes=[]
const ghostPaint=new T.MeshPhongMaterial({transparent:true,opacity:.58,color:0x43f2fa,specular:0xffffff,shininess:54,depthWrite:true})
function trialMenu(){
 $('trial').innerHTML='<kbd>T</kbd> '+(trial?'Back to race':'Time trial')
 $('trial').onclick=()=>screenInput('KeyT')
 $('go').innerHTML='<kbd>ENTER</kbd> '+(trial?'GO':'RACE')+' <em>❯❯</em>'
}
function trialReset(){
 recording=[];splitTimes=[];ghostS=-12
 best=winRecords[zone]
 $('best').textContent=best===null?'—':formatScore(best)
 bottle=bottles[zone]
 if(ghost)ghost.visible=false
 if(trial&&bottle&&(!ghost||ghost.userData.record!==bottle)){
  if(ghost)scene.remove(ghost)
  ghost=group(scene)
  ghost.userData.record=bottle
  const car=fleet[bottle.id][bottle.model],rig=car.rig.clone()
  if(!rig)return
  ghost.add(rig)
  const originals=[],copy=new Map()
  car.rig.traverse(m=>originals.push(m))
  let i=0
  rig.traverse(m=>{
   copy.set(originals[i++],m)
   if(m.isMesh)m.material=ghostPaint
  })
  copy.get(car.pilot.grip).visible=true;copy.get(car.pilot.wave).visible=false
  copy.get(car.dial).visible=copy.get(car.lamps).visible=false
  ghost.userData.wings=car.wings.map(w=>copy.get(w.wing))
  ghost.userData.jets=car.jets.map(j=>copy.get(j))
  rig.rotation.set(0,0,0);rig.position.set(0,0,0)
 }
 trialMenu();chaseMenu();cupMenu()
}
function trialStep(dt){
 const p=player
 if(recording.length<=time*15&&recording.length<2700){
  recording.push([p.s,p.x,p.turn,p.slide,p.air,p.boost].map(v=>Math.round(v*1000)/1000))
 }
 const from=p.s
 tickCar(p,dt)
 if(splitTimes.length<2&&p.s>=lengthM*(splitTimes.length+1)/3){
  const before=bottle?.splits?.[splitTimes.length]
  const stamp=crossedAt(from,p.s,lengthM*(splitTimes.length+1)/3,dt)
  splitTimes.push(stamp)
  const split=Number.isFinite(before)?(abs(stamp-before)<.1?timeGap(stamp-before):(stamp>before?'+':'')+(stamp-before).toFixed(2)+' s'):formatScore(stamp)
  alertHUD(p,'S'+splitTimes.length+'  '+split,1.04)
 }
 if(p.s<lengthM)return
 score=time=crossedAt(from,p.s,lengthM,dt)
 const improved=!p.assisted&&(!bottle||time<bottle.time),change=bottle?time-bottle.time:null
 if(improved&&time<180){
  bottles[zone]=bottle={time,id:p.id,model:p.model,samples:recording,splits:splitTimes}
  if(!FIXED_SEED)saved.set(recordKey('bottle',zone),bottle)
 }
 p.x=p.air=p.slide=p.pulse=p.jet=p.boost=p.turn=p.drift=p.surf=p.land=p.hop=p.kick=p.braking=p.pressure=0
 shake=wakes.length=pool.length=0
 sound(688,.56,'triangle',improved?1440:427)
 endRound(improved,{title:improved?'NEW TIME!':'TIME TRIAL',detail:formatScore(time,3)+(change===null?'':'   •   '+(change===0?'MATCH':abs(change)<.1?timeGap(change):(change>0?'+':'')+change.toFixed(2)+' s'))})
 $('over-best').textContent=p.assisted?'CPU assisted · No ghost saved':time>=180?'Capture limit 3 minutes':improved?'Ghost bottled!':'Best   '+formatScore(bottle.time)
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
 for(const o of ghost.userData.wings){
  o.visible=air>0;o.scale.x=max(.001,clamp(sin(air/1.12*PI)*2.7))
 }
 for(const o of ghost.userData.jets)o.visible=boost>0
 ghost.children[0].rotation.z=-turn*.19*sin(air/1.12*PI)
 ghost.children[0].rotation.y=-turn*.198-slide*.42
 ghost.children[0].position.y=.02+sin(air/1.12*PI)*4.65
}
