let tabS=jumpS+tabOffset()
const tabRadius=3.35
const tabIndex=p=>(p.lap-1)%2
const tabLane=p=>circuits[zone].tabSide*(tabIndex(p)?-3.5:3.5)
// Use the measured centre line, so the distance stays the same across classes and karts.
const raceLaps=metres=>metres<1060?5:metres<1200?4:3
let laps=raceLaps(lengthM),finishLine=laps*lengthM
// Axle offset + half a tyre and the raised chrome bead. Only Chunk
// needs the extra clearance. The painted kerb is still drivable.
const limit=width-1.42
const railLimit=p=>p.fat?width-1.60:limit
const cars=[],drinks=[],wakes=[]
const crew=Array.from({length:fieldSize},(_,i)=>i)
function swapDriver(i,direction){
 const id=mod(crew[i]+direction,roster.length)
 if(seats===1){
  for(let j=0;j<fieldSize;j++)crew[j]=(id+j)%roster.length
 }else{
  const j=crew.indexOf(id)
  if(j>=0)crew[j]=crew[i]
  crew[i]=id
 }
 driverID=crew[0]
}
let driverID=0,modelID=0,time=0,clock=0,countdown=0,player
function alertHUD(p,str,t=.75){
 // A grab leaves a short wake. Its surf message mustn't immediately
 // overwrite which side won the cap, even on a Quake or a lapped bump.
 if(chase&&time<p.capNoticeUntil)return
 p.notice=str;p.noticeTime=t
}
// Progress stays unwrapped for laps, finish order and catch-up. Physical
// contact uses the nearest copy of the road, including across the seam.
function lapDistance(delta){
 return abs(delta)<=lengthM/2?delta:delta-lengthM*Math.round(delta/lengthM)
}
function sortedCars(){
 if(chase&&capResult)return capResult.slice()
 if(modes[modeId].compare)return [...cars].sort(modes[modeId].compare)
 if(chase)return [...cars].sort((a,b)=>b.kept-a.kept||b.takes-a.takes||b.s-a.s)
 return [...cars].sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.s-a.s)}
function rankOf(a){return 1+sortedCars().indexOf(a)}
// Keep boost decisions independent of particle count and render cadence.
// A fixed seed also repeats the field on a restart.
let fieldSeed
function raceRandom(){
 fieldSeed=(Math.imul(fieldSeed,1664525)+1013904223)>>>0
 return fieldSeed/4294967296
}
// Keep only the final two seconds leading up to the first crossing.
// Record poses, never a texture or an input stream. Nothing goes to disk.
const tape={frames:[],next:0,stamp:0,winner:0}
const poseSteps=new Set(['usedDrink','hitDrink','laughDrink','strawSide'])
const poseKeys='s x v vx meters turn drift slide pressure air land hop bump kick boost jet pulse surf spin guard deflect braking hic stuck rewind strawTime strawPop shot drag sip flinch laugh hicJolt yanked tethered'.split(' ').concat(...poseSteps)
function recordRunIn(){
 if(tape.stamp||chase||!cars.some(p=>p.s>=finishLine-211))return
 const frame=tape.frames[tape.next]??=cars.map(()=>({}))
 for(const p of cars){
  const dst=frame[p.i]
  for(const name of poseKeys)dst[name]=p[name]
 }
 tape.next=(tape.next+1)%241
 if(cars.some(p=>p.finish)){
  const first=sortedCars()[0]
  tape.stamp=first.finish;tape.winner=first.i;tape.end=time
 }
}
function reset(){
 clearLineFilm()
 tape.frames.length=tape.next=tape.stamp=0
 cupReset()
 if(seamMode)resetSeams()
 fieldSeed=FIXED_SEED?Number(launchParam('seed'))>>>0:(random()*4294967296)>>>0
 time=score=0;countdown=1.86;hero=finishTimer=finishIdle=finishCut=shake=0;remoteFire.fill(false)
 freezeReady=botReady=0
 wakes.length=0
 for(let d of drinks)d.reset=0
 for(let i=0;i<fieldSize;i++){
  const id=crew[i],model=i<seats?carChoice[i]:id%vehicles.length,vehicle=vehicles[model]
  const p=cars[i]
  Object.assign(p,{i,id,model,vehicle,fat:vehicle.heavy,human:i<seats,autopilot:false,assisted:false,s:seats===1?[-12,-6,-2,-7,-13,-15][i]:i<4?-9:-15,x:seats===1?[0,-4,1,5.2,-4.75,4.7][i]:[-2.08,2.08,-6.27,6.27,-3.9,3.9][i],
   notice:'',noticeTime:0,finish:0,parked:false,lastPlace:0,announced:false,hitCount:0,poached:0,v:0,vx:0,turn:0,drift:0,pressure:0,loaded:false,chain:0,links:0,counter:0,scrape:0,side:0,braking:false,throttle:false,
   strips:[],contact:null,seq:0,kick:0,boost:0,spin:0,surf:0,hop:0,air:0,land:0,item:0,bump:0,wall:0,trail:0,slide:0,pulse:0,jet:0,
   guard:0,deflect:0,blocked:0,warned:0,next:1.75+i*.48,lap:1,skid:0,meters:0,pops:0,driftPops:0,surfs:0,tabs:0,anim:0})
  if(seamMode)resetBubbleDriver(p)
  resetDrinks(p)
  if(p.kart)p.obj.remove(p.kart.rig)
  p.kart=fleet[id][model];p.obj.add(p.kart.rig)
 }
 player=cars[0]
 castField()
 chaseReset();resetView();partyMenu();trialReset()
 modes[modeId].reset?.()
}
function screenInput(code){
 if(state!=='title')return code==='Space'
 if(code==='Tab'&&!cup){nextCourse();reset();cue('select');sound(473,.12,'triangle',721);return true}
 const id=modes.findIndex(m=>m.key===code)
 if(id>0){selectMode(modeId===id?0:id);return true}
 if(code==='KeyZ'){
  classId=(classId+1)%fizzClasses.length
  reset();cue('select');sound(300+classId*110,.17,'triangle',570+classId*200);return true
 }
 if(/^Digit[1-4]$/.test(code)){chooseSeats(+code[5]);return true}
 if(seats>1){
  const guest=bindings.findIndex((keys,i)=>i>0&&i<seats&&(code===keys[2]||code===keys[3]))
  if(guest>0){swapDriver(guest,code===bindings[guest][2]?-1:1);reset();cue('select',cars[guest]);return true}
 }
 const slot=['KeyV','KeyB','KeyN','KeyH'].indexOf(code)
 if(slot>0&&slot<seats)carChoice[slot]=(carChoice[slot]+1)%vehicles.length
 else if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(code))swapDriver(0,/Left|KeyA/.test(code)?-1:1)
 else if(['KeyV','ArrowDown','KeyS','ArrowUp','KeyW'].includes(code))modelID=(modelID+1)%vehicles.length
 else return false
 carChoice[0]=modelID;reset();cue('select',cars[slot>0?slot:0]);sound(503,.12,'triangle',870);return true
}
function popBoost(p,amount){
 const chassis=controlled(p)?p.vehicle:null
 p.boost=max(amount,p.boost)
 p.v=max(p.v,min(p.v+(chassis?.kick??10),((chassis?.peak??65)+1)*raceClass().pace))
 p.pops++;p.kick=.33
 if(p.human){sound(153,.29,'sine',687);noise(.47,.15,1800);shake=.07}
}
function canLink(p,ahead){
 if(!p.loaded||p.pressure<.38||p.air||p.wall||!p.drift)return false
 return track(p.s+p.v*ahead).k*p.drift<-.004
}
// Inputs are relative to the tangent of this lane. The kart follows the bend,
// while tire force, cornering load and slip decide where it crosses the road.
function human(p,t,dt){
 const gas=+input(p,'up'),brake=+input(p,'down')
 const turn=+input(p,'right')-input(p,'left')
 const steer=Math.sign(turn)
 const firing=input(p,'fire')
 if(finishTimer&&firing)finishIdle=0
 if(firing){
  if(!p.thaw)fire(p)
  else if(p.item)alertHUD(p,'CAN SAVED!',.45)
 }
 // Drift direction is discrete. A phone can still steer a gentle arc.
 const away=abs(p.x)>5.9&&turn*p.x<0
 // Catch the bumper on the first input frame, even when crossing from
 // a fully held wrong-way slide. No old steering lock survives the catch.
 if(away&&p.wall){
  if(steer===-p.drift)p.counter=.23
  p.scrape=p.wall=0;p.turn=turn
 }
 p.turn=ease(p.turn,turn,dt*p.vehicle.response)
 p.braking=!!brake
 p.throttle=!!gas
 if(input(p,'drift')&&p.v>12&&!brake){
  if(!p.drift&&steer){
   if(handling){p.seamExtra=0;p.apexDrift=false}
   p.drift=steer;p.hop=.22;p.loaded=false;p.chain=p.counter=0
   cue('drift',p);sound(221,.1,'triangle',388)
  }
  if(p.drift){
   // A quick countersteer opens the line. Hold it to throw the tail the other way.
   p.counter=steer===-p.drift?p.counter+dt:0
   if(p.counter>.23){
    // A linked drift has to carry real pressure from one bank to the
    // opposite bank. Waggling on a straight cannot power the kart.
    const link=canLink(p,.23)
    p.drift=steer;p.counter=0;p.loaded=false;p.pressure*=link?.65:.78;p.hop=.20
    if(link){
     p.chain++;p.links++;popBoost(p,.39);burst(p,ice,14)
     alertHUD(p,p.chain===1?'LINKED!':'LINKED!  ×'+p.chain,.68)
    }else p.chain=0
    cue(link?'link':'swing',p,p.chain);sound(337,.12,'triangle',562,.09)
   }
   const old=p.pressure,correct=t.k*p.drift
   const rate=.30+clamp(correct*46,-.30,.72)
   if(!p.scrape&&!p.air){
    p.pressure=min(1,p.pressure+dt*rate*clamp(p.v/32))
    if(handling)cutSeam(p)
   }
   if(correct>.006&&p.pressure>=.38&&!p.air)p.loaded=true
   if(old<.38&&p.pressure>=.38||old<1&&p.pressure===1){
    const full=p.pressure===1
    cue('tell',p,full?2:1);sound(full?1200:760,.21,'sine',full?1600:1000);burst(p,vanilla,10)
   }
  }
 }else if(p.drift){
  if(!brake&&p.pressure>=.38){
   const full=p.pressure===1
   p.driftPops++;cue('pop',p,full?2:1)
   if(!trial)p.guard=max(p.guard,full?1.32:.78)
   const duration=(full?1.32:.36+.39*p.pressure)+(handling?p.seamExtra:0)
   if(handling&&p.apexDrift)p.apexUntil=time+duration
   popBoost(p,duration)
   if(!p.pulse&&!p.jet&&!p.threat)alertHUD(p,handling&&p.seamExtra>.19?'LONG POP!':full?'MAX POP!':'POP!',.54)
  }
  if(handling){p.seamExtra=0;p.apexDrift=false}
  p.pressure=p.drift=p.counter=0
 }
 if(handling&&!p.drift)cutSeam(p)
 const drive=(p.jet?p.vehicle.peak+9:p.boost?p.vehicle.peak:p.surf?57:p.vehicle.speed)*raceClass().pace
 const gravity=clamp(-t.f.y*9.5,-4.5,5)
 // Unbalanced cornering load scrubs speed at the front tyres. A tap into
 // the turn, a drift, or leaving the bend frees them immediately.
 const slip=p.drift||p.air||p.boost||p.surf?0:clamp((abs(t.k)-.003)*103)*clamp(1-p.turn*Math.sign(t.k)*1.8)
 const lift=handling===2?seamSpeed(p,t):0
 let top=(drive+gravity+lift)*(1-.32*slip)
 const tow=chase?capTow(p):0
 if(chase)top=chaseSpeed(p,top)
 if(tow)top=mix(top,89*raceClass().pace,tow)
 // Above the full-throttle target every pedal position pays the same
 // kart and corner resistance. A lift can never preserve more of a pop.
 const falloff=p.v>p.vehicle.speed*raceClass().pace?p.vehicle.falloff:19
 const overrun=max(top,p.v-dt*(falloff+8*slip))
 const coast=min(overrun,p.v-dt*(12-gravity))
 // Partial gas can raise the cruising target, never act as a brake.
 const pedal=p.boost||p.surf?1:gas
 const target=pedal===1?top:top*Math.sqrt(pedal)
 if(brake){
  p.v=max(0,mix(min(coast,p.v-dt*12),p.v-dt*47,brake))
  p.boost=p.jet=p.surf=0
 }else if(p.v<target){
  const accel=p.boost?p.vehicle.thrust:p.surf?40:p.vehicle.accel*raceClass().pace+gravity
  p.v=min(target,p.v+(p.scrape?0:dt*pedal)*(accel+28*tow))
 }else p.v=pedal===1?overrun:max(target,coast)
 // The tyres load up with speed. Leave the steering alone in a bend
 // and the kart runs wide. A loaded drift keeps its familiar line.
 // The jet stream steadies the rear axle while the driver aims.
 const force=p.drift?263:p.jet?206:348
 const push=clamp(t.k*force,-9,9)*clamp((p.v/44)**1.39,0,1.48)
 const turnRate=p.vehicle.turnRate*(brake?mix(1.18,1.32,brake):1.18)
 const effort=p.drift?p.turn*p.vehicle.driftRate+p.drift*2.35:p.turn*turnRate
 const flying=clamp(min(p.air,glideSeconds()-p.air)*7)
 let lateral=mix(effort-push,p.turn*11-push*.24,flying)*clamp(p.v/15)
 // Keep room for a deeper tap on the inside. On a bank the load is
 // already on the opposite side, so holding the drift tightens gradually.
 if(p.drift&&p.x*p.drift>3&&t.k*p.drift>.004&&p.x*lateral>0){
  lateral*=1-.88*clamp((abs(p.x)-3)/3.65)
 }
 if(handling)lateral=coastExit(p,t.k,turn,lateral)
 // Only the distant part of a Cap Chase gets tow assistance. The
 // wheel still works and chooses the lane for the final approach.
 if(tow)lateral=mix(lateral,p.turn*7-p.x*.75,tow)
 if(away)lateral=steer*max(lateral*steer,abs(turn)*7.4)
 if(p.scrape)lateral=-p.side*max(-p.side*lateral,8.5)
 const response=away?21:p.drift?(p.counter?10:p.vehicle.driftGrip):p.vehicle.grip
 p.vx=ease(p.vx,lateral,dt*response)
}
function hitWall(p){
 const d=Math.sign(p.x)
 const normalSpeed=max(0,p.vx*d)
 p.x=d*(railLimit(p)-.02)
 // The first brush after a cut bounces off the inside rail for free.
 // Any further impact on this patch uses the normal wall rules.
 const soft=handling&&controlled(p)&&p.softSide===d&&time<p.softUntil&&abs(p.s-p.lastSeam)<16
 if(handling)p.softSide=0
 if(soft){
  burst(p,punch,7,d*(width-.04));cue('wall',p,0)
  p.wall=.10
 }else if(!p.wall){
  // Charge speed once, even if a neighbour nudges the kart straight back.
  const severity=clamp((normalSpeed-1)/6)**1.32
  p.v*=1-(.014+.237*severity)*p.vehicle.scrub
  p.pressure*=.96-.25*severity
  p.boost*=1-.4*severity;p.jet*=1-.4*severity
  burst(p,gold,9,d*(width-.04));cue('wall',p,severity)
  if(p.human){shake=.055+.052*severity;noise(.18,.22,740)}
  p.wall=.36
 }
 p.side=d;p.scrape=soft?0:.17
 p.vx=-d*max(8.5+min(3,normalSpeed*.32),-p.vx*d)
}
// Three styles: the tow hunter crosses lanes, the apex driver takes short
// lines, the cruiser rides outside with longer runs between big boosts.
// rivals.js says who drives how, and who is a rival.
function cpu(p,t,dt){
 const d=p.temper,part=p.part
 p.next-=dt
 if(part)slipUp(p,t,dt)
 // Once a player is home, the field drives on as it was. The line would hold it back.
 const gap=part&&finishTimer?p.behind:Math.max(...cars.slice(0,seats).map(o=>o.s))-p.s
 p.behind=gap
 const hunter=d.tow,cutter=d.apex
 const {pace,skill}=raceClass()
 const anticipation=track(p.s+11*pace)
 const bend=t.k*.5+anticipation.k*.5
 let target=clamp(d.sway*sin(.015*p.s+p.i*2.7)+bend*d.bend,-6.4,6.4)
 const toTab=tabS-mod(p.s,lengthM)
 if(toTab>0&&toTab<(cutter?74:55)&&(cutter||hunter&&gap>8))target=tabLane(p)
 if(gap>0&&gap<104&&!p.boost){
  const tow=wakes.find(w=>w.p.human&&abs(lapDistance(w.s-p.s-13))<9&&w.life>.08)
  if(!p.air&&tow&&(hunter||cutter&&abs(p.x-tow.x)<5))target=tow.x
 }
 if(chase)target=chaseLine(p,target)
 else if(part)target=temperLine(p,t,target)
 if(p.hic&&!p.passLock){
  const rival=cars.find(o=>o!==p&&!o.finish&&!o.guard&&abs(lapDistance(p.s-o.s))<9)
  if(rival)target=rival.x
 }
 if(p.aim)target=p.aim.x
 if(p.shot){
  const mark=cars.find(o=>o.threat?.from===p&&o.threat.id===2)
  if(mark)target=mark.x
 }
 const targetV=clamp((target-p.x)*2.1,-8.4,8.4)
 p.vx=ease(p.vx,targetV,dt*(5+skill))
 p.turn=ease(p.turn,clamp(targetV/11+t.k*19,-1,1),dt*8)
 const oldDrift=p.drift,oldPressure=p.pressure
 const place=part?holdPlace(p,gap,dt):null
 if(part&&handling&&d.paint)paintPop(p)
 if(p.next<=0&&p.v>28&&!p.wide){
  if(oldDrift)cue('pop',p,oldPressure>=.99?2:1)
  const wait=d.rest+raceRandom()*d.loose
  p.next=part?max(1.15,wait-place.hurry-skill*.5):wait-clamp(gap*.024,0,1.25)-skill*.69
  popBoost(p,.73+d.pop+raceRandom()*.4+(part?max(0,place.hurry)*.16:clamp(gap*.009,0,.4)))
 }
 p.drift=abs(t.k)>.011&&p.next<1.38?Math.sign(t.k):0
 p.pressure=p.drift?clamp(1-p.next*.7):0
 if(p.drift&&oldDrift!==p.drift)cue(oldDrift?'swing':'drift',p)
 if(p.pressure>=.38&&oldPressure<.38)cue('tell',p,1)
 if(p.pressure>=.99&&oldPressure<.99)cue('tell',p,2)
 const recover=part?place.lift:clamp(gap*(gap<0?.14:.24),skill<0?-2.8:-7,d.pull)
 // The long race has a faster second gear when running well behind.
 const race=!chase&&!trial
 const catchUp=race&&!part?clamp((gap-32)*.13,0,3.8):0
 // Close long breakaways on throttle and pops. On Easy Pop leave
 // beginners extra room to pull away before the faster recovery starts.
 const recoveryGap=skill<0?100:55
 const recoverSpeed=part?place.push:race?clamp((gap-recoveryGap)*.08,0,12):0
 // The bubble rules lift the player on straights and climbs. The field gets a flat share.
 const lift=race&&handling===2?raceClass().rivalLift:0
 const cruise=d.pace+recover+catchUp+recoverSpeed-abs(t.k)*(75-16*skill)+skill*3.6+lift
 // Better drivers stay on the throttle through the end of a pop.
 // A pack of six can surf each other almost continuously. Scale how
 // efficiently CPUs ride that wake without taking any tow away from P1–4.
 const push=skill<0?57:skill>0?65:62
 const tow=skill<0?50:skill>0?59:55
 let top=(p.jet?74:p.boost?min(part?70:74,push+recoverSpeed):p.surf?max(cruise,tow):cruise)*pace-t.f.y*9.5
 if(chase)top=chaseSpeed(p,top)
 p.v+=clamp(top-p.v,-dt*15,dt*pace*(p.boost?55:19+(p.i%4)*1.7+skill*1.8))
}
// Each strip belongs to an absolute lap, so rewind cannot pay it twice.
function boostStrips(p){
 const strips=circuits[zone].boost
 if(!strips||p.s<0||p.air||p.spin||p.s<=p.highest)return
 const lap=Math.floor(p.s/lengthM),at=p.s-lap*lengthM
 for(let i=0;i<strips.length;i++){
  const [from,to]=strips[i]
  if(at<from||at>=to||p.strips[i]===lap)continue
  p.strips[i]=lap;cue('strip',p,i)
  popBoost(p,.4)
 }
}
function tickCar(p,dt){
 if(drinkStep(p,dt)){endHits(p);return}
 for(let k of ['deflect','guard','kick','boost','surf','spin','wall','scrape','bump','hop','air','land','pulse','jet'])p[k]=max(0,p[k]-dt)
 endHits(p)
 const t=track(p.s)
 if(!p.spin){
  if(p.human&&!p.autopilot)human(p,t,dt)
  else{
   if(p.autopilot)p.assisted=true
   cpu(p,t,dt)
  }
 }else p.vx*=1-dt*3
 p.slide=ease(p.slide,p.drift,dt*10)
 p.x+=dt*p.vx
 const edge=railLimit(p)
 if(abs(p.x)>edge){
  if(p.air>.06){p.x=Math.sign(p.x)*edge;p.vx*=.25}
  else hitWall(p)
 }
 const old=p.s
 const gap=circuits[zone].gap
 // The stream carries even a braking kart. Time alone cannot tell us
 // that it has reached solid ground, especially after a slow launch.
 const fromLip=mod(old,lengthM)-jumpS
 if(gap&&fromLip>=0&&fromLip<gap[1]+6)p.v=max(p.v,40*raceClass().pace)
 p.s+=p.v*dt*(p.drag?.84:1)*clamp(1+t.k*p.x*.69,.90,1.12)
 p.meters+=p.v*dt
 if((mod(old,lengthM)<diveIn&&mod(p.s,lengthM)>=diveIn)||(mod(old,lengthM)<diveOut&&mod(p.s,lengthM)>=diveOut)){
  burst(p,ice,35);cue(mod(old,lengthM)<diveIn&&mod(p.s,lengthM)>=diveIn?'splash':'surface',p)
  if(p.human){noise(.49,.27,970);sound(191,.32,'sine',69,.11)}
 }
 if(p.s>p.highest&&mod(old,lengthM)<jumpS&&mod(p.s,lengthM)>=jumpS&&(gap||p.v>21)){
  // Wings absorb a recent rail kick at takeoff. Steering off the rail
  // cancels the bumper in human(), so the driver keeps a deliberate cut.
  if(controlled(p)&&p.wall&&!p.spin&&p.vx*p.side<0&&p.turn*p.side>=-.05){
   p.vx=0;p.scrape=0
  }
  p.air=glideSeconds();popBoost(p,.54);cue('jump',p,p.air)
  if(p.human){p.noticeTime=0;noise(.22,.14,3400)}
 }
 if(gap){
  const progress=(mod(p.s,lengthM)-jumpS)/(gap[1]+6)
  if(progress>=0&&progress<1)p.air=max(p.air,glideSeconds()*(1-progress))
 }
 if(p.s>p.highest&&p.air&&mod(old,lengthM)<tabS&&mod(p.s,lengthM)>=tabS&&abs(p.x-tabLane(p))<=tabRadius){
  cue('tab',p);p.tabs++;popBoost(p,1.46);burst(p,gold,32)
  if(p.human){alertHUD(p,'TAB POP!',.92);sound(859,.38,'triangle',1844);noise(.53,.19,2800)}
 }
 if(p.air&&p.air<=dt){if(!p.land)cue('land',p);p.land=.21;burst(p,ice,16);if(p.human){shake=.105;noise(.25,.2,410)}}
 boostStrips(p)
 checkAim(p,old)
 if(p.s>p.highest){collectDrink(p);p.highest=p.s}
 p.trail-=dt
 if((p.boost||chase&&p===holder&&p.v>8)&&p.trail<=0){
  wakes.push({gold:p===holder,s:p.s,x:p.x,life:1.72,seq:++p.seq,p});p.trail=.038
 }
 if(!p.boost&&!p.scrape&&!p.spin&&!p.braking&&p.v>9)for(let w of wakes)if(w.p!==p&&w.life>0&&abs(lapDistance(p.s-w.s))<2.35&&abs(p.x-w.x)<2.53){
  if(!w.gold)w.life=0
  if(!p.surf){cue('surf',p);p.surfs++;w.p.poached++;if(p.human&&!w.gold){alertHUD(p,'WAKE SURF!',.69);sound(337,.34,'triangle',1444)}}
  p.surf=.62;break
 }
 if(chase)p.lap=1+Math.floor(max(p.s,0)/lengthM)%2
 // Keep the lap earned even if Rewind Root takes us back across the line.
 else if(!trial&&p.lap<laps&&p.s>=p.lap*lengthM){
  p.lap++
  cue('lap',p,p.lap)
  if(p.lap===laps){
   cue('lastLap',p,p.lap)
   if(p.human){alertHUD(p,'FINAL LAP!',1.2);sound(645,.42,'triangle',916)}
  }else if(p.human)alertHUD(p,'LAP '+p.lap,1)
 }
}
// Crossing order belongs to the line, even when two karts get there
// within one 120 Hz tick. Motion along the track is linear during a tick.
function crossedAt(from,to,mark,dt){
 return time-dt*clamp((to-mark)/max(1e-8,to-from))
}
// A single clock for the finish board, seat tickets and both films.
// Two cars closer than a millisecond get two extra hundredths of a ms.
function finishDigits(order=sortedCars()){
 for(let i=1;i<order.length;i++){
  if(!order[i].finish)break
  const gap=order[i].finish-order[i-1].finish
  if(gap<.001)return 5
 }
 return 3
}
function resultGap(later,earlier,digits=3){
 const scale=10**digits
 const shown=Math.round(later*scale)-Math.round(earlier*scale)
 if(!shown){
  const gap=later-earlier
  if(!gap)return 'EVEN'
  return gap<.000005?'+<0.01 ms':'+'+(gap*1000).toFixed(2)+' ms'
 }
 // Every photo finish is in milliseconds. Use seconds for wider gaps.
 return later-earlier<.36?'+'+(shown*1000/scale).toFixed(max(0,digits-3))+' ms':'+'+(shown/scale).toFixed(digits)+' s'
}
function update(dt){
 for(let p of cars)p.noticeTime-=dt
 if(countdown>0){
  const n=Math.ceil(countdown/.62);countdown=max(0,countdown-dt)
  if(n!==Math.ceil(countdown/.62)){
   cue(countdown?'tick':'go',null,n-1)
   if(!countdown)standingCues()
   sound(countdown?404:803,countdown?.14:.43,'square',countdown?388:1133,.06)
   if(!countdown)for(let p of cars)alertHUD(p,'GO!',.6)
  }
  return
 }
 score=time+=dt
 ageTrack(dt)
 modes[modeId].step(dt)
}
function ageTrack(dt){
 for(let d of drinks)d.reset=max(0,d.reset-dt)
 for(let i=wakes.length-1;i>=0;i--)if((wakes[i].life-=dt)<=0)wakes.splice(i,1)
}
// Retire a seat after both film buffers have captured its crossing.
function parkFinisher(p){
 p.parked=true
 endHits(p,true)
 p.threat=p.straw=p.aim=null
 for(const key of ['v','vx','turn','drift','slide','pressure','boost','surf','jet','air','land','hop','kick','spin','guard','reflect','deflect','pulse','bubble','strawSide','strawTime','strawPop','drag','thaw','flipTime','hic','hicJolt','rewind','stuck','scrape','wall','bump','braking','flinch','sip','laugh','tethered','yanked','shot','item','developUntil'])p[key]=0
}
// Solo only needs to settle the CPUs. A split field gets time for the
// slower seats to drive home, with more room at lower class speeds.
function finishAllowance(){return seats===1?10:raceClass().finishSeconds}
let finishIdle=0,finishCut=0
function driveField(dt){
 for(let p of cars)if(!p.finish){
  const from=p.s
  tickCar(p,dt)
  if(!chase&&p.s>=finishLine){
   p.finish=crossedAt(from,p.s,finishLine,dt)
   if(p.human&&!finishTimer){hero=p.i;finishTimer=finishAllowance()}
  }
 }
 for(let a of cars)for(let b of cars){
  if(a.stuck||b.stuck||a.rewind||b.rewind||a.finish||b.finish||a.i>=b.i||a.bump||b.bump||a.spin||b.spin||abs(lapDistance(a.s-b.s))>2.78||abs(a.x-b.x)>2.36)continue
  let d=a.x>b.x?1:-1
  if(chase){tag(a,b);tag(b,a)}
  if(a.hic)passHiccup(a,b);else if(b.hic)passHiccup(b,a)
  a.bump=b.bump=.33;cue('bump',a);cue('bump',b)
  a.vx=d*a.vehicle.bump;b.vx=-d*b.vehicle.bump
  a.x+=d*.32;b.x-=d*.32
  if(a.human){shake=.062;noise(.12,.22,750);sound(114,.16,'triangle',45)}
 }
 rivalDrink(dt)
}
// Complete the CPU sprint under the same rules as the visible race.
// No estimated times, extra player inputs, effects or ticks of replay.
// Use only the time left on the first local finisher’s clock.
let settlingGrid=false
function finishField(dt){
 if(cars.some(p=>p.human&&!p.finish)||cars.every(p=>p.finish))return
 const clockAtCut=time
 settlingGrid=true
 try{
  for(let n=0;n<Math.floor(finishTimer/dt)&&cars.some(p=>!p.finish);n++){
   time+=dt
   ageTrack(dt)
   driveField(dt)
   for(const p of cars)if(p.finish&&!p.parked)parkFinisher(p)
  }
 }finally{
  time=clockAtCut
  settlingGrid=false
 }
}
function raceStep(dt){
 driveField(dt)
 for(const p of cars)p.strawSide=strawHand(p)
 if(!chase)collectLine()
 recordRunIn()
 for(const p of cars)if(p.finish&&!p.parked)parkFinisher(p)
 if(chase)return chaseStep(dt)
 standingCues()
 // A resting phone can keep steering. Only the pedals and drift can
 // reclaim the seconds removed by an idle cut. The clock kept ticking
 // meanwhile, so adding back that difference preserves the deadline.
 if(seats>1&&(finishTimer>5||finishCut)){
  if(cars.some(p=>!p.finish&&controlled(p)&&(input(p,'up')||input(p,'down')||input(p,'drift')))){
   finishTimer+=finishCut
   finishIdle=finishCut=0
  }else if(cars.some(p=>p.human&&!p.finish&&(p.v||p.autopilot||p.stuck||p.rewind||p.spin)))finishIdle=0
  else if(!finishCut&&(finishIdle+=dt)>=8){
   finishCut=finishTimer-5
   finishTimer=5
  }
 }
 if(finishTimer>0&&((finishTimer-=dt)<=0||cars.slice(0,seats).every(p=>p.finish))){
  finishField(dt)
  standingCues()
  // Clear the finish arch for the celebration.
  for(let p of cars){p.drift=p.slide=p.turn=p.air=p.pulse=p.jet=p.boost=p.spin=p.surf=p.land=p.hop=p.kick=p.braking=p.pressure=0}
  cars[hero].x=0;wakes.length=pool.length=0;shake=0
  let place=rankOf(cars[hero])
  sound(place===1?593:288,.62,'triangle',1200)
  if(cup)return awardCup()
  if(seats>1){
   const winner=sortedCars()[0]
   hero=winner.i;winner.x=0
   endRound(winner.human,{title:winnerTitle(winner),detail:''})
   $('over-detail').innerHTML=standings()
   return
  }
  score=player.finish
  endRound(place===1,{title:ordinal(place)+(place===1?' PLACE!':' PLACE')})
  $('over-detail').innerHTML=standings()+stats(player)
 }
}

function standings(){
 const order=sortedCars(),first=order[0]
 const digits=finishDigits(order)
 return '<div class="order">'+order.map((p,i)=>{
  let label=escapeHTML(roster[p.id].name)
  const viewer=p.human?seats===1?'YOU':'P'+(p.i+1):p.part===1||p.part===2?'RIVAL':''
  const gap=chase?p.takes+(p.takes===1?' grab':' grabs'):p.finish&&first.finish&&i?resultGap(p.finish,first.finish,digits):''
  const value=chase?p.kept.toFixed(3)+' s':p.finish?formatScore(p.finish,digits):'DNF'
  return '<div class="result'+(p.human?' human':'')+'"><b>'+(i+1)+'</b>'+portraits[p.id]+'<span>'+label+'</span>'+
   (viewer?'<small>'+viewer+'</small>':'')+'<em>'+gap+'</em><span>'+value+'</span></div>'
 }).join('')+'</div>'
}
function stats(p){
 const stat=(n,label)=>n+' '+label+(n===1?'':'S')
 const earned=[stat(p.driftPops,'POP'),stat(p.surfs,'SURF'),stat(p.hitCount,'HIT'),stat(p.tabs,'TAB')]
 if(p.links)earned.push(stat(p.links,'LINK'))
 if(p.blocked)earned.push(stat(p.blocked,'BLOCK'))
 return '<div class="stats">'+earned.join(' &nbsp; • &nbsp; ')+'</div>'
}
