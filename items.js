// The index is the pocket ID on the TV and on the controllers. Zero is empty.
const items=[
 null,
 {name:'Cap Quake',short:'Quake',color:0xff275a,use:capQuake,range:49,tone:244,tip:'Pop one rival or cancel an incoming attack.'},
 {name:'Straw Jets',short:'Jets',color:0x00c5f9,use:strawJets,range:55,tone:765,tip:'Line up with your target or fly through the blue ring.'},
 {name:'Hic-Hop',short:'Hic!',color:0x95eb19,use:hicHop,range:71,tone:416,tip:'Give a rival the hiccups. Bump someone to pass them on.'},
 {name:'Rewind Root',short:'Root',color:0xba60ff,use:rewindRoot,range:88,tone:545,tip:'Pull the kart ahead back along its own tracks.'},
 {name:'Bendy Straw',short:'Bendy',color:0xff8215,use:bendyStraw,range:92,tone:348,tip:'Reel in a rival. Out front, hook the rail for a swing.'},
 {name:'Still Soda',short:'Still',color:0xffce35,use:stillSoda,range:Infinity,tone:871,tip:'Freeze the pack. Tap Drink to break out early.'},
 {name:'Flip Top',short:'Flip Top',color:0x13d5b2,use:flipTop,range:0,tone:615,tip:'Bounce the next hit back as a puff of foam.'}
]
// Alternate the two menus. Each time a menu returns, shift its cans one
// lane so the same line earns a different drink without changing the mix.
const drinkRacks=[
 [[-5.35,0,5.35],[2,1,2],[5,3,4]],
 [[-3.4,.4,4.2],[3,5,2],[4,2,6]],
 [[-4.8,0,4.8],[5,4,3],[3,6,5]],
 [[-3.8,0,3.8],[6,3,1],[1,4,2]],
 [[-3.4,1.1,5.6],[4,2,5],[2,5,3]],
 [[-3.8,0,3.8],[3,6,2],[5,1,4]]
]
function stockDrinks(place){
 for(const [j,[xs,ids]] of drinkRacks.entries())xs.forEach((x,i)=>place(circuits[zone].drinks[j],x,ids[i],j,i))
}
const clearLead=40,farBehind=95
// Is the kart in that place of the race further than this from p, in metres? Not in Cap Chase.
function roadBetween(p,place,metres){
 if(chase)return false
 const o=sortedCars()[place]
 return !o.finish&&abs(o.s-p.s)>metres
}
function flavor(p,d,rank=rankOf(p),lap=p.lap){
 const rack=drinkRacks[d.rack],menu=rack[lap%2?1:2]??rack[1]
 const id=menu[(d.lane+Math.floor((lap-1)/2))%menu.length]
 if(!items[id]?.short)return id
 if(trial)return 0
 if(d.rack===0&&lap===1)return id
 // The leader can hook the rail, get a defensive cap or aim at a jet gate.
 // One who is well clear gets the cap alone: no more speed for whoever needs it least.
 if(rank===1)return (id===5||id===2)&&!roadBetween(p,1,clearLead)?id:7
 // Far behind, a can that needs somebody near becomes one that pulls by itself.
 if(roadBetween(p,0,farBehind))return id===1?2:id===3?5:id===4&&rank<cars.length?2:id
 if(rank<=Math.ceil(cars.length/2)){
  if(id===6)return 5
  if(id===4)return 3
 }else if(rank===cars.length){
  if(id===1)return 4
  if(id===3&&d.rack===3)return 6
 }
 return id
}

let freezeReady=0,botReady=0
const rewindFrames=35
function resetDrinks(p){
 Object.assign(p,{threat:null,activeHits:0,frozenCount:0,developUntil:0,
  sip:0,usedDrink:0,flinch:0,hitDrink:0,laugh:0,laughDrink:0,hicJolt:0,yanked:0,tethered:0,strawSide:0,
  safe:0,drag:0,stuck:0,thaw:0,flipTime:0,flipText:'',hic:0,hiccups:0,passLock:0,passes:0,
  rewind:0,historyHead:0,historySize:0,aim:null,straw:null,strawTime:0,strawPop:0,
  bubble:0,itemWait:0,nextDrink:0,lastRack:null,highest:-Infinity,reflect:0,shot:0,hitBy:0,served:0})
 p.history??=Array.from({length:rewindFrames},()=>({}))
}
function fizzGap(p,o){
 const gap=o.s-p.s
 return chase?mod(gap+lengthM/2,lengthM)-lengthM/2:gap
}
function inRange(p,o,id=p.item){
 if(!id||trial||o===p||o.finish||o.spin||o.stuck||o.rewind||o.hic||o.safe||o.threat)return false
 const gap=fizzGap(p,o)
 if(abs(gap)>items[id].range)return false
 return id===1||id===3||id===6||gap>1
}
// Pick one rival. Prefer the carrier in Cap Chase and the car just ahead in a race.
function drinkTarget(p,id=p.item){
 if(!id||id===7||trial)return null
 let who=null,best=Infinity
 for(const o of cars){
  if(!inRange(p,o,id))continue
  const gap=fizzGap(p,o)
  const score=abs(gap)+(gap<0?17:0)+(id===2?abs(p.x-o.x)*3:0)-(chase&&o===holder?64:0)
  if(score<best){who=o;best=score}
 }
 return who
}
function controlled(p){return p.human&&!p.autopilot}
function flashDrink(p,text,color,duration=.86){
 burst(p,color,15)
 if(controlled(p))alertHUD(p,text,duration)
}
function windup(p,id){
 return controlled(p)?(id===2?.8:id===1?.96:1.13):raceClass().windup
}
function warn(p,o,id){
 if(!o)return false
 const duration=windup(p,id)
 o.threat={from:p,id,left:duration,total:duration}
 o.warned++;cue('warn',o,id)
 if(controlled(o)){
  // The rewind winds upwards, the freeze winds down to a stop.
  const freq=items[id].tone
  sound(freq,id===6?.63:.31,id===3?'triangle':'sawtooth',id===4?1270:id===6?57:freq*.45,.072)
  sound(freq*1.6,.39,'sine',id===5?170:freq*1.92,.1)
 }
 return true
}
function blockDrink(o){
 const hit=o.threat
 if(!hit)return
 o.threat=null;o.safe=1.35;o.blocked++;o.deflect=.5
 cue('block',o,hit.id)
 const p=hit.from
 if(p.straw===o){p.straw=null;p.strawTime=0}
 if(o.reflect){
  // A flip sends a harmless foam blast back, never a second full attack.
  if(!p.guard){p.drag=max(p.drag,.41);drinkHit(p,7,o)}
  const name=c=>c.human?'P'+(c.i+1):roster[c.id].name.toUpperCase()
  o.flipTime=p.flipTime=1.28
  o.flipText=name(p)+(p.guard?' BLOCKED':' SLOWED')
  p.flipText=p.guard?'FOAM BLOCKED':name(o)+' SLOWED YOU'
  flashDrink(p,p.guard?'FOAM BLOCK!':'FOAMED!',ice)
  if(controlled(p))sound(722,.19,'triangle',116)
 }
 flashDrink(o,o.reflect?'FLIP TOP!':'POP BLOCK!',ice)
 if(controlled(o))sound(886,.33,'sine',1354)
 if(controlled(p)&&!o.reflect&&hit.id!==6)alertHUD(p,'BLOCKED!',.65)
}
function fizzFallback(p){
 p.bubble=1.45;p.guard=max(p.guard,p.bubble)
 popBoost(p,.57)
 flashDrink(p,'FIZZ SHIELD!',ice)
}
function fire(p){
 if(!p.item||p.finish)return
 const id=p.item
 p.sip=.36;p.usedDrink=id
 cue('use',p,id)
 items[id].use(p)
 // Even a drink whose target just crossed the line empties the pocket.
 p.item=0;p.served++
}
function capQuake(p){
 p.pulse=.94
 if(controlled(p)){noise(.42,.27,840);sound(270,.5,'sawtooth',31,.14);shake=.12}
 if(p.threat){
  blockDrink(p);popBoost(p,.3)
  alertHUD(p,'COUNTER!',.8)
  return
 }
 const o=drinkTarget(p,1)
 if(!warn(p,o,1))return fizzFallback(p)
 flashDrink(p,'CAP QUAKE!',punch,.57)
}
function strawJets(p){
 p.jet=.98
 popBoost(p,.98)
 const o=drinkTarget(p,2)
 if(warn(p,o,2)){
  p.shot=o.threat.total
  flashDrink(p,'LINE UP!',ice,.68)
 }else{
  // With no rival to aim at, shoot a hoop down the road and thread it.
  const s=p.s+43*raceClass().pace
  // Ask for one deliberate nudge, even when firing from the outside wall.
  const side=abs(p.x)>1?-Math.sign(p.x):track(s).k<0?-1:1
  p.aim={s,x:p.x+side*3.35}
  flashDrink(p,'THREAD IT!',ice,.62)
 }
}
function hicHop(p){
 if(!warn(p,drinkTarget(p,3),3))return fizzFallback(p)
 flashDrink(p,'HIC-HOP!',items[3].color,1.08)
}
function rewindRoot(p){
 if(!warn(p,drinkTarget(p,4),4))return fizzFallback(p)
 flashDrink(p,'REWIND ROOT!',items[4].color)
}
function bendyStraw(p){
 const o=drinkTarget(p,5)
 p.straw=o
 p.strawPop=.32
 if(warn(p,o,5)){
  p.strawTime=o.threat.total
  flashDrink(p,'HOOKED!',items[5].color)
 }else{
  p.strawTime=.93
  p.railSide=p.x<0?-1:1
  popBoost(p,1.14);p.guard=max(p.guard,.8)
  flashDrink(p,'RAIL SWING!',items[5].color)
 }
}
function stillSoda(p){
 if(time<freezeReady||trial)return fizzFallback(p)
 let count=0
 for(const o of cars)if(inRange(p,o,6)&&warn(p,o,6))count++
 if(!count)return fizzFallback(p)
 p.frozenCount=0
 p.developUntil=time+windup(p,6)+1.55
 freezeReady=time+10
 flashDrink(p,'HOLD THAT POSE!',gold)
 sound(712,.35,'triangle',84,.13)
}
function flipTop(p){
 p.guard=2.3;p.reflect=2.3
 if(p.threat)blockDrink(p)
 else flashDrink(p,'FLIP TOP!',ice)
 popBoost(p,.32)
}

// Hiccups can spread to someone already being towed. Track each
// victim effect independently, including reflected foam.
const hitClock=[null,'spin','drag','hic','rewind','drag','stuck','drag']
function drinkHit(p,id,source){
 p.flinch=.4;p.hitDrink=id
 source.laugh=1.15;source.laughDrink=id
 p.activeHits|=1<<id
 cue('hit',p,id)
}
function endHits(p,all=false){
 if(!p.activeHits)return
 for(let id=1;id<hitClock.length;id++){
  const bit=1<<id
  if(p.activeHits&bit&&(all||!p[hitClock[id]])){
   p.activeHits&=~bit
   cue('off',p,id)
  }
 }
}
function strike(o){
 const {id,from:p}=o.threat
 if(o.guard>0)return blockDrink(o)
 o.threat=null
 const gap=fizzGap(p,o)
 if(p.finish||o.finish||abs(gap)>items[id].range+12||id===2&&abs(o.x-p.x)>2.35||id===4&&gap<=0){
  if(id===5){p.strawTime=0;p.straw=null}
  cue('miss',o,id)
  flashDrink(o,items[id].name.toUpperCase()+' MISSED!',ice,.55)
  if(controlled(p))alertHUD(p,'MISSED!',.54)
  return
 }
 // No piled-up hits. The last part of the home straight softens control loss.
 const near=!chase&&finishLine-o.s<72
 o.hitBy++;o.safe=controlled(p)?2.4:3.6;p.hitCount++
 let impact=''
 if(id===1){
  if(chase)tag(p,o,true)
  o.spin=near?.2:.4;o.v*=near?.94:.8;o.vx=(o.x>p.x?1:-1)*5
  o.pressure*=.52;o.drift=0;o.boost*=.55;o.jet*=.55
  o.pulse=.68
  impact='CAP POP!'
 }else if(id===2){
  o.drag=.42;p.jet=max(p.jet,.77);popBoost(p,.77)
  impact='SPLASH!'
 }else if(id===3){
  o.hic=near?1.32:3.42;o.nextHic=o.hic;o.hiccups=0;o.passLock=.24
  impact='HIC! BUMP TO PASS'
 }else if(id===4){
  o.rewind=min(o.historySize,near?10:rewindFrames)
  o.contact=null;o.yanked=.52
  impact='BACK YOU GO!'
 }else if(id===5){
  // The timer of the warning has just run out and let go of the rival. Hold on for the pull.
  p.straw=o;p.strawTime=.96;p.strawPop=0;o.drag=o.tethered=.88
  popBoost(p,1.02)
  impact='PULLED!'
 }else if(id===6){
  p.frozenCount++
  o.stuck=near?.17:.49
  impact='FROZEN!'
 }
 drinkHit(o,id,p)
 if(id!==6&&controlled(p))alertHUD(p,items[id].name.toUpperCase()+' HIT!',.67)
 flashDrink(o,impact,items[id].color,id===6?o.stuck:.68)
 if(controlled(o)){
  shake=.084
  sound(id===4?110:357,.32,id===3?'triangle':'sine',id===4?1050:49)
  if(id===1||id===2)noise(.24,.17,1010)
 }
}
function passHiccup(a,b){
 if(!a.hic||a.passLock||b.hic||b.guard||b.threat||b.stuck||b.rewind||b.finish)return
 b.hic=min(3,a.hic+.56);b.nextHic=b.hic;b.hiccups=0;b.passLock=.62;b.safe=max(b.safe,b.hic)
 a.hic=a.hicJolt=0;a.hiccups=0;a.passes++;a.safe=max(a.safe,1.05)
 cue('pass',a,3);endHits(a);drinkHit(b,3,a)
 flashDrink(a,'PASSED IT!',ice);flashDrink(b,'HIC! BUMP TO PASS',items[3].color)
 sound(132,.18,'triangle',764,.13)
}
// Store only the section the bottle can wind back. Retrace the actual lane,
// steering and height, skipping pickups, jump triggers and finish checks.
function rememberLane(p){
 const sample=p.history[p.historyHead]
 sample.s=p.s;sample.x=p.x;sample.turn=p.turn;sample.air=p.air;sample.slide=p.slide
 p.historyHead=(p.historyHead+1)%rewindFrames
 p.historySize=min(rewindFrames,p.historySize+1)
}
function drinkStep(p,dt){
 for(const key of ['thaw','flipTime','bubble','safe','drag','passLock','reflect','shot','strawPop','sip','flinch','laugh','hicJolt','yanked','tethered'])p[key]=max(0,p[key]-dt)
 if(p.strawTime){
  p.strawTime=max(0,p.strawTime-dt)
  if(!p.strawTime)p.straw=null
 }
 if(p.stuck){
  // A last escape tap can arrive just after the sepia frame disappears.
  // Consume the edge in human() so it cannot spend the next pickup.
  p.thaw=.30
  p.stuck=max(0,p.stuck-dt)
  if(controlled(p)&&input(p,'fire')){
   p.stuck=0
   flashDrink(p,'UNSTOPPED!',gold,.56)
   return true
  }
  if(p.stuck)return true
 }
 if(p.rewind){
  p.yanked=.52
  p.historyHead=mod(p.historyHead-1,rewindFrames)
  const sample=p.history[p.historyHead]
  p.s=sample.s;p.x=sample.x;p.turn=sample.turn;p.air=sample.air;p.slide=sample.slide
  p.historySize--;p.rewind--;p.vx=0
  if(!p.rewind){p.contact=null;p.hop=.22}
  return true
 }
 rememberLane(p)
 if(p.hic){
  p.hic=max(0,p.hic-dt)
  if(p.hic>0&&p.hic<=p.nextHic){
   p.nextHic=p.hic-.94
   p.hiccups++;p.hop=p.hicJolt=.22;p.v*=.89
   if(controlled(p))sound(153+p.hiccups*45,.14,'triangle',735,.14)
   burst(p,items[3].color,9)
  }
 }
 if(p.threat){
  const hit=p.threat
  hit.left-=dt
  if(hit.left<=.4&&hit.left+dt>.4&&controlled(p)&&!p.guard)sound(450,.13,'square',877,.044)
  if(!controlled(p)&&hit.left<=.16&&hit.left+dt>.16&&p.pressure>=.38&&raceRandom()<.38+.21*raceClass().skill+p.temper.nerve)p.guard=.61
 }
 return false
}
// Snapshot the hand holding the straw, never a reference to a live rival.
function strawHand(p){
 if(!p.strawTime)return 0
 return p.straw?(p.straw.x>p.x?1:-1):p.railSide
}
function checkAim(p,old){
 if(!p.aim)return
 if(old<p.aim.s&&p.s>=p.aim.s){
  if(abs(p.x-p.aim.x)<2.33){
   p.jet=max(p.jet,.82);popBoost(p,.82);flashDrink(p,'BULLSEYE!',ice)
  }
  p.aim=null
 }else if(p.s>p.aim.s+1||!p.jet)p.aim=null
}
function collectDrink(p){
 if(trial||p.item||p.spin||p.stuck||p.rewind)return
 const at=mod(p.s,lengthM)
 for(const d of drinks){
  if(abs(at-d.s)>1.9||abs(p.x-d.x)>(d.rack===0?2.16:1.92)||d.reset)continue
  if(!controlled(p)){
   // CPUs read the same racks. Keep a can available for human lines.
   if(trial||time<p.nextDrink||p.lastRack===d)continue
   p.lastRack=d;p.itemWait=(.59+raceRandom()*.62)*p.temper.thirst
   p.nextDrink=time+5.25-raceClass().skill*.8
  }else{
   d.reset=3
   sound(636,.34,'triangle',1480)
  }
  p.item=flavor(p,d);cue('pickup',p,p.item)
  burst(p,items[p.item].color,16)
  break
 }
}
function rivalDrink(dt){
 for(const p of cars){
  if(p.finish){
   if(p.threat)cue('miss',p,p.threat.id)
   p.threat=null;endHits(p,true);continue
  }
  if(p.threat&&p.threat.left<=0)strike(p)
 }
 for(const p of cars){
  if(controlled(p)||!p.item||p.finish||p.spin||p.stuck||p.rewind||p.autopilot&&trial)continue
  p.itemWait-=dt
  if(p.itemWait>0||p.s<190||time<botReady)continue
  if(!chase&&p.s>finishLine-125)continue
  const target=drinkTarget(p)
  if(!target&&(p.item===3||p.item===4)&&p.itemWait> -2)continue
  if(p.item===6&&freezeReady>time)p.item=5
  if(p.item===7&&!p.threat&&p.itemWait> -2)continue
  // Space out the field's attacks. Solo drivers get a clear warning first.
  if(p.item===6&&rankOf(p)<3)p.item=5
  fire(p);botReady=time+1.93-.29*raceClass().skill
 }
}
