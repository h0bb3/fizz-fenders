// Wide first rack, then pairs staggered with the triple racks. The middle of
// the road stays open at the pairs so you have to choose a flavor.
const drinkRacks=[
 [37,[-5.35,0,5.35],[2,1,2]],
 [192,[-2.8,2.8],[1,2]],
 [365,[-4.8,0,4.8],[2,1,2]],
 [539,[-2.8,2.8],[2,1]],
 [793,[-3.4,1.1,5.6],[1,2,1]],
 [946,[-2.8,2.8],[1,2]]
]
function stockDrinks(place){
 for(const [s,xs,items] of drinkRacks)xs.forEach((x,i)=>place(s,x,items[i]))
}
let tabS=jumpS+35
const tabRadius=3.35
const tabLane=p=>(zone===2?-1:1)*(p.lap===1?3.5:-3.5)
let laps=2,finishLine=laps*lengthM
const limit=width-1.6
const cars=[],drinks=[],wakes=[],items=['','CAP QUAKE','STRAW JETS']
const crew=[0,1,2,3]
function swapDriver(i,direction){
 const id=mod(crew[i]+direction,roster.length)
 if(seats===1){
  for(let j=0;j<4;j++)crew[j]=(id+j)%roster.length
 }else{
  const j=crew.indexOf(id)
  if(j>=0)crew[j]=crew[i]
  crew[i]=id
 }
 driverID=crew[0]
}
let driverID=0,modelID=0,time=0,clock=0,countdown=0,player
function alertHUD(p,str,t=.75){p.notice=str;p.noticeTime=t}
function sortedCars(){
 if(chase)return [...cars].sort((a,b)=>b.kept-a.kept||b.takes-a.takes||b.s-a.s)
 return [...cars].sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.s-a.s)}
function rankOf(a){return 1+sortedCars().indexOf(a)}
// Keep boost decisions independent of particle count and render cadence.
// A fixed seed also repeats the field on a restart.
let fieldSeed,shaker=null,warning=0,armedLap=0
const fuse=2.24
function raceRandom(){
 fieldSeed=(Math.imul(fieldSeed,1664525)+1013904223)>>>0
 return fieldSeed/4294967296
}
// Keep only the final two seconds leading up to the first crossing.
// Record poses, never a texture or an input stream. Nothing goes to disk.
const tape={frames:[],next:0,stamp:0,winner:0}
const poseKeys='s x v vx meters turn drift slide pressure air land hop bump kick boost jet pulse surf spin guard deflect braking'.split(' ')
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
 tape.frames.length=tape.next=tape.stamp=0
 cupReset()
 fieldSeed=FIXED_SEED?Number(launchParam('seed'))>>>0:(random()*4294967296)>>>0
 time=score=0;countdown=1.86;hero=finishTimer=shake=0;remoteFire.fill(false)
 shaker=null;warning=armedLap=0
 wakes.length=0
 for(let d of drinks)d.reset=0
 for(let i=0;i<4;i++){
  const id=crew[i],model=i<seats?carChoice[i]:id%vehicles.length,vehicle=vehicles[model]
  const p=cars[i]
  Object.assign(p,{i,id,model,vehicle,fat:vehicle.heavy,human:i<seats,s:seats===1?[-12,-6,-2,-7][i]:-9,x:seats===1?[0,-4,1,5.2][i]:[-2.08,2.08,-6.27,6.27][i],
   notice:'',noticeTime:0,finish:0,hitCount:0,poached:0,v:0,vx:0,turn:0,drift:0,pressure:0,loaded:false,chain:0,links:0,counter:0,scrape:0,side:0,braking:false,throttle:false,
   contact:null,seq:0,kick:0,boost:0,spin:0,surf:0,hop:0,air:0,land:0,item:0,bump:0,wall:0,trail:0,slide:0,pulse:0,jet:0,
   guard:0,deflect:0,blocked:0,warned:0,next:1.75+i*.48,lap:1,skid:0,meters:0,pops:0,driftPops:0,surfs:0,tabs:0,anim:0})
  if(p.kart)p.obj.remove(p.kart.rig)
  p.kart=fleet[id][model];p.obj.add(p.kart.rig)
 }
 player=cars[0]
 chaseReset();resetView();partyMenu();trialReset()
}
function screenInput(code){
 if(state!=='title')return code==='Space'
 if(code==='Tab'&&!cup){selected=(selected+1)%circuits.length;reset();sound(473,.12,'triangle',721);return true}
 if(code==='KeyP'){cup=!cup;trial=chase=false;reset();return true}
 if(code==='KeyG'){cup=false;chase=!chase;trial=false;reset();return true}
 if(code==='KeyT'){cup=chase=false;trial=!trial;seats=1;reset();return true}
 if(/^Digit[1-4]$/.test(code)){chooseSeats(+code[5]);return true}
 if(seats>1){
  const guest=bindings.findIndex((keys,i)=>i>0&&i<seats&&(code===keys[2]||code===keys[3]))
  if(guest>0){swapDriver(guest,code===bindings[guest][2]?-1:1);reset();return true}
 }
 const slot=['KeyV','KeyB','KeyN','KeyH'].indexOf(code)
 if(slot>0&&slot<seats)carChoice[slot]=(carChoice[slot]+1)%vehicles.length
 else if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(code))swapDriver(0,/Left|KeyA/.test(code)?-1:1)
 else if(['KeyV','ArrowDown','KeyS','ArrowUp','KeyW'].includes(code))modelID=(modelID+1)%vehicles.length
 else return false
 carChoice[0]=modelID;reset();sound(503,.12,'triangle',870);return true
}
function popBoost(p,amount){
 p.boost=max(amount,p.boost);p.v=max(p.v,min(p.v+10,66));p.pops++;p.kick=.33
 if(p.human){sound(153,.29,'sine',687);noise(.47,.15,1800);shake=.07}
}
function inRange(p,o){
 return !trial&&!o.finish&&o!==p&&abs(o.s-p.s)<=59&&o.spin<=.01
}
function fire(p){
 if(!p.item)return
 if(p.item===1){
  p.pulse=.94
  let hits=0,countered=false
  for(let o of cars){
   if(!inRange(p,o))continue
   if(o.guard>0){
    o.blocked++;o.deflect=.5;burst(o,ice,23)
    alertHUD(o,'POP BLOCK!',1);sound(886,.33,'sine',1354)
    continue
   }
   if(chase)tag(p,o,true)
   if(o===shaker){
    shaker=null;warning=0;countered=true;p.blocked++;burst(o,gold,14)
   }
   hits++;o.spin=.68;o.v*=.53;o.vx=(o.x>p.x?1:-1)*10;o.boost=o.surf=o.jet=0;o.pressure=o.drift=0
   burst(o,0xff3d79,24)
   if(o.human&&!chase)alertHUD(o,'CAP HIT!',.76)
  }
  p.hitCount+=hits;popBoost(p,.57)
  if(p===shaker){sound(172,.54,'sawtooth',31,.14);noise(.48,.27,970)}
  if(p.human){alertHUD(p,countered?'COUNTER!':hits?(holder===p?'CAPPED!  ×':'QUAKE!  ×')+hits:'CAP QUAKE!',.86);noise(.63,.39,840);sound(270,.5,'sawtooth',31,.14);shake=.22}
 }else{
  p.jet=1.77;popBoost(p,1.77)
  if(p.human)alertHUD(p,'STRAW JETS!',1.25)
 }
 p.item=0
}
function canLink(p,ahead){
 if(!p.loaded||p.pressure<.38||p.air||p.wall||!p.drift)return false
 return track(p.s+p.v*ahead).k*p.drift<-.004
}
// Inputs are relative to the tangent of this lane. The kart follows the bend,
// while tire force, cornering load and slip decide where it crosses the road.
function human(p,t,dt){
 const gas=input(p,'up'),brake=input(p,'down')
 const steer=+input(p,'right')-input(p,'left')
 if(input(p,'fire'))fire(p)
 p.turn=ease(p.turn,steer,dt*p.vehicle.response)
 p.braking=brake
 p.throttle=gas
 if(input(p,'drift')&&p.v>12&&!brake){
  if(!p.drift&&steer){
   p.drift=steer;p.hop=.22;p.loaded=false;p.chain=p.counter=0
   sound(221,.1,'triangle',388)
  }
  if(p.drift){
   // A quick countersteer opens the line. Hold it to throw the tail the other way.
   p.counter=steer===-p.drift?p.counter+dt:0
   if(p.counter>.23){
    // A linked drift has to carry real pressure from one bank to the
    // opposite bank. Waggling on a straight cannot power the kart.
    const link=canLink(p,.14)
    p.drift=steer;p.counter=0;p.loaded=false;p.pressure*=link?.65:.78;p.hop=.20
    if(link){
     p.chain++;p.links++;popBoost(p,.39);burst(p,ice,14)
     alertHUD(p,p.chain===1?'LINKED!':'LINKED!  ×'+p.chain,.68)
    }else p.chain=0
    sound(337,.12,'triangle',562,.09)
   }
   const old=p.pressure,correct=t.k*p.drift
   const rate=.30+clamp(correct*46,-.30,.72)
   if(!p.scrape&&!p.air)p.pressure=min(1,p.pressure+dt*rate*clamp(p.v/32))
   if(correct>.006&&p.pressure>=.38&&!p.air)p.loaded=true
   if(old<.38&&p.pressure>=.38||old<1&&p.pressure===1){
    const full=p.pressure===1
    sound(full?1200:760,.21,'sine',full?1600:1000);burst(p,full?gold:ice,10)
   }
  }
 }else if(p.drift){
  if(!brake&&p.pressure>=.38){
   const full=p.pressure===1
   p.driftPops++
   if(!chase&&!trial)p.guard=full?1.32:.78
   popBoost(p,full?1.32:.36+.39*p.pressure)
   if(!p.pulse&&!p.jet)alertHUD(p,full?'MAX POP!':'POP!',.54)
  }
  p.pressure=p.drift=p.counter=0
 }
 const drive=p.jet?74:p.boost?65:p.surf?57:p.vehicle.speed
 const gravity=clamp(-t.f.y*9.5,-4.5,5)
 let top=p.scrape?drive*.86:drive+gravity
 if(chase)top=chaseSpeed(p,top)
 if(brake){p.v=max(0,p.v-dt*47);p.boost=p.jet=p.surf=0}
 else if(gas||p.boost||p.surf){
  if(p.v<top)p.v=min(top,p.v+dt*(p.boost?57:p.surf?40:p.vehicle.accel+gravity))
  else p.v=max(top,p.v-dt*(p.scrape?45:19))
 }else p.v=max(0,p.v-dt*(12-gravity))
 const grip=p.vehicle.grip
 const push=clamp(t.k*263,-7.7,7.7)*clamp((p.v/44)**1.39,0,1.48)
 const turnRate=p.vehicle.turnRate*(brake?1.12:1)
 const effort=p.drift?p.turn*4.68+p.drift*2.35:p.turn*turnRate
 // The foil wings bite the air even when drift is still held. Ease the
 // outside load, let the driver aim, then bring tire grip back at touchdown.
 const flying=clamp(min(p.air,1.12-p.air)*7)
 const outward=abs(p.x)>6.35&&p.x*(effort-push)>0
 const cushion=outward?mix(1,.41,clamp((abs(p.x)-6.35)/1.65)):1
 let lateral=mix(effort-push,p.turn*11-push*.24,flying)*clamp(p.v/15)*cushion
 // The spring bumper pushes in for a fraction of a second even with a key held.
 // Steering away always wins.
 if(p.scrape&&p.side*lateral>-6){
  const spring=clamp(p.scrape/.18)
  lateral=mix(lateral,-p.side*6,spring)
 }
 const response=p.drift?(p.counter?10:6.7):grip
 p.vx=ease(p.vx,lateral,dt*response)
}
function hitWall(p){
 const d=Math.sign(p.x)
 const normalSpeed=abs(p.vx)
 p.x=d*limit
 p.side=d;p.scrape=.30
 if(!p.wall){
  // Fenders knock the kart clear. A glancing scrape costs less than going in square.
  const severity=clamp(normalSpeed/6)
  p.v*=1-(.087+.15*severity)*p.vehicle.scrub
  p.vx=-d*(7+2*severity)
  p.x-=d*.29
  p.pressure*=.56
  p.boost*=.54;p.jet*=.54
  burst(p,gold,9)
  if(p.human){shake=.055+.052*severity;noise(.18,.22,740)}
 }else p.vx=0
 p.wall=.59
}
// Three styles: the tow hunter crosses lanes, the apex driver takes short
// lines, the cruiser rides outside with longer runs between big boosts.
function cpu(p,t,dt){
 p.next-=dt
 const gap=Math.max(...cars.slice(0,seats).map(o=>o.s))-p.s
 const hunter=p.i===1,cutter=p.i===2
 const anticipation=track(p.s+11)
 const bend=t.k*.5+anticipation.k*.5
 let target=clamp((cutter?2.45:4.15)*sin(.015*p.s+p.i*2.7)+bend*(cutter?242:hunter?100:-70),-6.4,6.4)
 const toTab=tabS-mod(p.s,lengthM)
 if(toTab>0&&toTab<(cutter?74:55)&&(cutter||hunter&&gap>8))target=tabLane(p)
 if(gap>0&&gap<104&&!p.boost){
  const tow=wakes.find(w=>w.p.human&&w.s>p.s+4&&w.s<p.s+22&&w.life>.08)
  if(!p.air&&tow&&(hunter||cutter&&abs(p.x-tow.x)<5))target=tow.x
 }
 if(chase)target=chaseLine(p,target)
 const targetV=clamp((target-p.x)*2.1,-8.4,8.4)
 p.vx=ease(p.vx,targetV,dt*5)
 p.turn=ease(p.turn,clamp(targetV/11+t.k*19,-1,1),dt*8)
 if(p.next<=0&&p.v>28){
  p.next=(cutter?3.9:4.35)+raceRandom()*2.2-clamp(gap*.033,0,1.42)
  popBoost(p,.73+raceRandom()*.4+clamp(gap*.009,0,.4))
 }
 p.drift=abs(t.k)>.011&&p.next<1.38?Math.sign(t.k):0
 p.pressure=p.drift?clamp(1-p.next*.7):0
 const recover=clamp(gap*(gap<0?.14:.24),-10,[0,13,12,10][p.i])
 // The long race has a faster second gear when running well behind.
 const catchUp=laps===2&&!chase?clamp((gap-32)*.17,0,5.6):0
 const cruise=[0,43.6,46.8,42][p.i]+recover+catchUp-abs(t.k)*75
 let top=(p.jet?74:p.boost?65:p.surf?max(cruise,59):cruise)-t.f.y*9.5
 if(chase)top=chaseSpeed(p,top)
 p.v+=clamp(top-p.v,-dt*15,dt*(p.boost?55:19+p.i*1.7))
}
function tickCar(p,dt){
 for(let k of ['deflect','guard','kick','boost','surf','spin','wall','scrape','bump','hop','air','land','pulse','jet'])p[k]=max(0,p[k]-dt)
 const t=track(p.s)
 if(!p.spin){
  if(p.human)human(p,t,dt)
  else cpu(p,t,dt)
 }else p.vx*=1-dt*3
 p.slide=ease(p.slide,p.drift,dt*10)
 p.x+=dt*p.vx
 if(abs(p.x)>limit){
  if(p.air>.06){p.x=Math.sign(p.x)*limit;p.vx*=.25}
  else hitWall(p)
 }
 const old=p.s
 p.s+=p.v*dt*clamp(1+t.k*p.x*.69,.90,1.12)
 p.meters+=p.v*dt
 if((mod(old,lengthM)<diveIn&&mod(p.s,lengthM)>=diveIn)||(mod(old,lengthM)<diveOut&&mod(p.s,lengthM)>=diveOut)){
  burst(p,ice,35)
  if(p.human){noise(.49,.27,970);sound(191,.32,'sine',69,.11)}
 }
 if(mod(old,lengthM)<jumpS&&mod(p.s,lengthM)>=jumpS&&p.v>21){
  p.air=1.12;popBoost(p,.54)
  if(p.human){p.noticeTime=0;noise(.22,.14,3400)}
 }
 if(p.air&&mod(old,lengthM)<tabS&&mod(p.s,lengthM)>=tabS&&abs(p.x-tabLane(p))<=tabRadius){
  p.tabs++;popBoost(p,1.46);burst(p,gold,32)
  if(p.human){alertHUD(p,'TAB POP!',.92);sound(859,.38,'triangle',1844);noise(.53,.19,2800)}
 }
 if(p.air&&p.air<=dt){p.land=.21;burst(p,ice,16);if(p.human){shake=.105;noise(.25,.2,410)}}
 if(p.human&&!p.item){
  for(let d of drinks)if(!d.reset&&abs(mod(p.s,lengthM)-d.s)<1.9&&abs(p.x-d.x)<(d.s===37?2.16:1.88)){
   p.item=d.item;d.reset=3;burst(p,d.item===1?punch:ice,22);sound(636,.34,'triangle',1480);break
  }
 }
 // Rivals can take a blue jet when trailing. Each can remains available
 // for the human players, which keeps the back row in the game.
 if(!p.human&&!p.jet&&!p.boost&&player.s-p.s>12){
  for(const d of drinks)if(!d.reset&&d.item===2&&abs(mod(p.s,lengthM)-d.s)<1.9&&abs(p.x-d.x)<2.13){
    p.item=2;fire(p);break
  }
 }
 p.trail-=dt
 if((p.boost||chase&&p===holder&&p.v>8)&&p.trail<=0){
  wakes.push({gold:p===holder,s:p.s,x:p.x,life:1.72,seq:++p.seq,p});p.trail=.038
 }
 if(!p.boost&&!p.scrape&&!p.spin&&!p.braking&&p.v>9)for(let w of wakes)if(w.p!==p&&w.life>0&&abs(p.s-w.s)<2.35&&abs(p.x-w.x)<2.53){
  if(!w.gold)w.life=0
  if(!p.surf){p.surfs++;w.p.poached++;if(p.human&&!w.gold){alertHUD(p,'WAKE SURF!',.69);sound(337,.34,'triangle',1444)}}
  p.surf=.62;break
 }
 if(chase)p.lap=1+Math.floor(max(p.s,0)/lengthM)%2
 else if(!trial&&laps===2&&p.s>=lengthM&&p.lap===1){
  p.lap=2
  if(p.human){alertHUD(p,'FINAL LAP!',1.2);sound(645,.42,'triangle',916)}
 }
}
// One rival can wind up a Cap Quake per lap, from a real pickup.
// A fresh drift boost protects you. Quaking the rival first cancels it.
function rivalDrink(dt){
 if(chase||trial||laps<2||seats!==1)return
 if(shaker){
  warning-=dt
  if(shaker.spin||shaker.finish||player.finish||abs(shaker.s-player.s)>59){shaker=null;warning=0;return}
  if(warning<=0){
   if(inRange(shaker,player)){shaker.item=1;fire(shaker)}
   shaker=null;warning=0
  }
  return
 }
 if(armedLap>=player.lap||mod(player.s,lengthM)<225||player.s>=finishLine-245||rankOf(player)>2)return
 for(let o of cars){
  if(o.human||o.spin||o.finish||o.s>player.s+9||o.s<player.s-49)continue
  if(!drinks.some(d=>d.item===1&&!d.reset&&abs(d.s-mod(o.s,lengthM))<1.6&&abs(o.x-d.x)<2.06))continue
  shaker=o;player.warned++;armedLap=player.lap;warning=fuse
  sound(563,.36,'sawtooth',206,.07)
  break
 }
}
// Crossing order belongs to the line, even when two karts get there
// within one 120 Hz tick. Motion along the track is linear during a tick.
function crossedAt(from,to,mark,dt){
 return time-dt*clamp((to-mark)/max(1e-8,to-from))
}
function timeGap(seconds){
 const t=abs(seconds),sign=seconds<0?'−':'+'
 if(!t)return 'EVEN'
 if(t<.001)return sign+(t<.000005?'<0.01':(t*1000).toFixed(2))+' ms'
 return sign+(t<.1?Math.round(t*1000)+' ms':t.toFixed(2))
}
function update(dt){
 for(let p of cars)p.noticeTime-=dt
 if(countdown>0){
  const n=Math.ceil(countdown/.62);countdown=max(0,countdown-dt)
  if(n!==Math.ceil(countdown/.62)){
   sound(countdown?404:803,countdown?.14:.43,'square',countdown?388:1133,.06)
   if(!countdown)for(let p of cars)alertHUD(p,'GO!',.6)
  }
  return
 }
 score=time+=dt
 for(let d of drinks)d.reset=max(0,d.reset-dt)
 for(let i=wakes.length-1;i>=0;i--)if((wakes[i].life-=dt)<=0)wakes.splice(i,1)
 if(trial)return trialStep(dt)
 for(let p of cars)if(!p.finish){
  const from=p.s
  tickCar(p,dt)
  if(!chase&&p.s>=finishLine){
   p.finish=crossedAt(from,p.s,finishLine,dt)
   if(p.human&&!finishTimer){hero=p.i;finishTimer=10}
  }
 }
 recordRunIn()
 for(const p of cars)if(p.finish&&p.v)p.v=p.vx=p.drift=p.slide=p.pressure=p.boost=p.surf=p.jet=0
 for(let a of cars)for(let b of cars){
  if(a.finish||b.finish||a.i>=b.i||a.bump||b.bump||a.spin||b.spin||abs(a.s-b.s)>2.78||abs(a.x-b.x)>2.36)continue
  let d=a.x>b.x?1:-1
  if(chase){tag(a,b);tag(b,a)}
  a.bump=b.bump=.33
  a.vx=d*a.vehicle.bump;b.vx=-d*b.vehicle.bump
  a.x+=d*.32;b.x-=d*.32
  if(a.human){shake=.062;noise(.12,.22,750);sound(114,.16,'triangle',45)}
 }
 rivalDrink(dt)
 if(chase)return chaseStep(dt)
 if(finishTimer>0&&((finishTimer-=dt)<=0||cars.slice(0,seats).every(p=>p.finish))){
  // Clear the finish arch for the celebration.
  for(let p of cars){p.drift=p.slide=p.turn=p.air=p.pulse=p.jet=p.boost=p.spin=p.surf=p.land=p.hop=p.kick=p.braking=p.pressure=0}
  cars[hero].x=0;wakes.length=pool.length=0;shake=0
  let place=rankOf(cars[hero])
  sound(place===1?593:288,.62,'triangle',1200)
  if(cup)return awardCup()
  if(seats>1){
   const winner=sortedCars()[0]
   hero=winner.i;winner.x=0
   endRound(winner.human,{title:roster[winner.id].name.toUpperCase()+' WINS!',detail:''})
   $('over-detail').innerHTML=standings()
   return
  }
  score=player.finish
  endRound(place===1,{title:['','1ST PLACE!','2ND PLACE','3RD PLACE','4TH PLACE'][place]})
  $('over-detail').innerHTML=standings()+stats(player)
 }
}

function standings(){
 const order=sortedCars(),first=order[0]
 const digits=order.some((p,i)=>i&&p.finish&&p.finish-order[i-1].finish<.1)?3:2
 return '<div class="order">'+order.map((p,i)=>{
  let label=roster[p.id].name
  const viewer=p.human&&(seats===1?'YOU':'P'+(p.i+1))
  const gap=chase?p.takes+(p.takes===1?' grab':' grabs'):p.finish&&first.finish&&i?timeGap(p.finish-first.finish):''
  const value=chase?p.kept.toFixed(2)+' s':p.finish?formatScore(p.finish,digits):Math.ceil(finishLine-p.s)+' m left'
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
