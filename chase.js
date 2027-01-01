// Cap Chase. Follow someone's *line* instead of trying to hit the kart.
// The tail of gold foam records their actual path, including changes of lane.
const chaseLength=45,capStart=57,capGrace=1.95,capSafe=.85
let chase=false,capResult=null,holder=null,lock=0,stalled=0
function chaseReset(){
 capResult=null;holder=null;lock=stalled=0
 for(const p of cars)Object.assign(p,{kept:0,takes:0,follow:0,capNoticeUntil:0})
}
function capGap(p){return holder?mod(holder.s-p.s+lengthM/2,lengthM)-lengthM/2:0}
// A freeze and a rewind retain road speed for the restart. Neither is
// forward motion for the purpose of earning time or grabbing a cap.
function capMoving(p){return !p.stuck&&!p.rewind}
function takeCap(p){
 const last=holder
 if(!p||last===p||p.spin||p.v<9||!capMoving(p))return
 holder=p;lock=capGrace;stalled=0;p.takes++
 for(let o of cars)o.follow=0
 for(let w of wakes)if(w.gold){w.gold=false;w.life=min(.24,w.life)}
 burst(p,gold,28);cue('cap',p);if(last)cue('caplost',last)
 if(p.human){
  alertHUD(p,last?'YOU TOOK IT!':'YOUR CAP!',.79)
  p.capNoticeUntil=time+.79
  sound(470,.32,'triangle',1660);noise(.16,.11,3850)
 }
 if(last?.human){
  alertHUD(last,roster[p.id].name.toUpperCase()+' TOOK IT!',.82)
  last.capNoticeUntil=time+.82
  sound(590,.3,'triangle',170)
 }
}
function tag(p,o,quake=false){
 // A Quake already in flight cannot undo a new grab instantly. A Quake
 // launched after the grab can still cut through the normal contact lock.
 if(holder&&o===holder&&lock<=(quake?capGrace-capSafe:0))takeCap(p)
}
function chaseStep(dt){
 const first=cars.reduce((a,b)=>a.s>b.s?a:b)
 if(!holder){
  if(first.s>=capStart)takeCap(first)
 }else{
  if(holder.v>10&&capMoving(holder)){holder.kept+=dt;stalled=0}
  else if((stalled+=dt)>.8&&lock<=capGrace-capSafe){
   // A parked kart cannot squirrel the cap away from the pack.
   const moving=cars.filter(p=>p!==holder&&p.v>12&&!p.spin&&capMoving(p))
   moving.sort((a,b)=>abs(capGap(a))-abs(capGap(b)))
   takeCap(moving[0])
  }
  if(!lock&&first.s-holder.s>=50)takeCap(first)
  lock=max(0,lock-dt)
  if(!lock){
   let claim=null
   for(const p of cars){
    if(p===holder||p.spin||p.v<12||!capMoving(p)){p.follow=0;continue}
    const inFoam=wakes.some(w=>w.gold&&abs(lapDistance(p.s-w.s))<2.5&&abs(p.x-w.x)<2.41)
    const duration=controlled(p)?.21:.39
    p.follow=clamp(p.follow+dt*(inFoam?1:-1.6)/duration)
    if(p.follow>=1&&(!claim||abs(capGap(p))<abs(capGap(claim))))claim=p
   }
   if(claim)takeCap(claim)
  }
 }
 collectLine()
 standingCues(time+1e-8>=chaseLength)
 if(time+1e-8<chaseLength)return
 capResult=sortedCars()
 const winner=capResult[0],results=standings()
 hero=winner.i;winner.s=winner.x=0;shake=pool.length=wakes.length=0
 for(const p of cars)p.turn=p.air=p.drift=p.slide=p.jet=p.pulse=p.boost=p.spin=p.surf=p.land=p.hop=p.kick=p.braking=p.pressure=0
 sound(winner.human?590:280,.6,'triangle',1250)
 endRound(winner.human,{title:winnerTitle(winner),detail:''})
 $('over-detail').innerHTML=results
}
// Rivals pace the carrier. When out in front they try to block a pass,
// when trailing they turn into the line the cap took a moment ago.
function chaseLine(p,x){
 if(!holder)return x
 const gap=capGap(p)
 if(holder===p)return clamp(x+2*sin(p.s*.053),-6.1,6.1)
 if(gap>2&&gap<92){
  const column=wakes.find(w=>w.gold&&abs(lapDistance(w.s-p.s-13.5))<8.5)
  if(column)return column.x
 }
 if(abs(gap)<18)return holder.x
 return x
}
// Use signed progress for the ordinary chase. If the carrier gets more
// than half a lap ahead, both assists fade with physical separation.
function pursuitGap(p){
 const gap=holder.s-p.s
 return gap>lengthM/2?abs(capGap(p)):gap
}
function capTow(p){
 if(!holder||p===holder||!controlled(p)||!p.throttle||p.braking)return 0
 return clamp((pursuitGap(p)-54)/80)
}
function chaseSpeed(p,top){
 if(!holder)return top
 if(holder===p)return top*.935
 if(p.human)return top+clamp((pursuitGap(p)-30)*.22,0,20)
 const gap=holder.s-p.s
 if(gap<-7)return min(top,max(42,top+gap*.095))
 return clamp(max(top,holder.v+gap*.15),38,71)
}

function chaseMenu(){
 $('chase').innerHTML='<kbd>G</kbd> '+(chase?'Back to race':'Cap Chase')
 $('chase').onclick=()=>screenInput('KeyG')
 $('chaseInfo').hidden=!chase
 if(chase){
  $('go').innerHTML='<kbd>ENTER</kbd> PLAY <em>❯❯</em>'
 }
}
// Keep the clock and the next move separate from the running score.
// The leader on points and the carrier often aren't the same driver.
function canStealQuake(p){
 // Compare immunity at the projected hit, not the moment of firing.
 return p.item===1&&!p.threat&&!!holder&&lock<=capGrace-capSafe+windup(p,1)
}
function capInstruction(p){
 if(!holder)return 'RACE FOR THE CAP'
 const lead=cars.reduce((a,b)=>a.s>b.s?a:b)
 const gap=capGap(p)
 if(holder===p){
  if(p.v<10||!capMoving(p))return 'YOUR CAP · DRIVE!'
  return lead.s>p.s+28?'YOUR CAP · '+Math.ceil(lead.s-p.s)+'/50 m BACK':'YOUR CAP · DODGE!'
 }
 if(canStealQuake(p)&&drinkTarget(p)===holder&&!holder.guard)return drinkButton(p)+' · STEAL WITH QUAKE'
 if(lead===p&&gap<-8)return gap<=-50?'KEEP THE LEAD!':'LEAD BY 50 m · '+Math.ceil(50+gap)+' TO GO'
 if(capTow(p)>.05&&abs(gap)>53)return 'FIZZ TOW · '+Math.ceil(mod(holder.s-p.s,lengthM))+' m'
 if(lock>0)return 'STEAL IN '+lock.toFixed(1)+' s'
 if(p.follow>.02)return 'SURF · '+Math.ceil(p.follow*100)+'%'
 if(abs(gap)<7&&!lock)return 'BUMP THE CARRIER!'
 return gap>0&&gap<58?'SURF GOLD · 0.21 s':'CATCH THE GOLD CAP!'
}
function chaseHUD(p,$){
 const t=$('ticker'),table=$('capTable')
 t.hidden=table.hidden=!chase
 $('leftHUD').hidden=chase
 if(!chase)return
 const mine=holder===p
 // The table is built once for a field, and for the names its players race under.
 const cast=cars.map(o=>o.id).join()+':'+seats+':'+cars.slice(0,seats).map(o=>seatName(o.i)).join('\n')
 if(table.cast!==cast){
  table.cast=cast
  table.innerHTML='<header>TIME HELD</header>'+cars.map(o=>{
   const name=o.human?(seats===1?'YOU':seatName(o.i)):roster[o.id].name
   return '<div><b></b>'+portraits[o.id]+'<span>'+escapeHTML(name)+'</span><i>CAP</i><em></em></div>'
  }).join('')
 }
 for(const [rank,o] of sortedCars().entries()){
  const row=table.children[o.i+1]
  if(row.style.order!==String(rank+1))row.style.order=rank+1
  const cls=(o===holder?'carrier ':'')+(o===p?'me':'')
  if(row.className!==cls)row.className=cls
  setText(row.firstChild,String(rank+1))
  setText(row.lastChild,o.kept.toFixed(1)+'s')
 }
 setText(t.children[0],Math.ceil(chaseLength-time)+'s')
 setText(t.children[1],capInstruction(p))
 t.className=mine?'mine':''
 t.children[2].style.width=(lock?lock/capGrace:p.follow)*100+'%'
}
let crown
function buildCrown(){
 crown=group(scene)
 const cap=group(crown)
 // A brass crimped skirt around a cherry-red seal.
 cyl(cap,shiny(0xff9710),0,0,0,.81,.3,.93,32)
 for(let i=0;i<20;i++){
  const a=i/20*TAU
  box(cap,shiny(gold),.871*sin(a),-.061,.871*cos(a),.184,.36,.19).rotation.y=a
 }
 cyl(cap,light(0xffdf21),0,.154,0,.86,.12,.87,40)
 cyl(cap,light(punch),0,.23,0,.658,.05,.658,40)
 ring(cap,light(vanilla),0,.265,0,.68,.054,32).rotation.x=PI/2
 orb(cap,light(vanilla),0,.28,.09,.295,.06,.27)
 cyl(cap,light(vanilla),0,.29,-.13,.02,.46,.294,16).rotation.x=-PI/2
 cap.rotation.x=1.22
 bake(crown)
 crown.visible=false
}
function showCap(p,racing,back){
 crown.visible=false
 if(!chase||!racing)return
 const s=holder?holder.s:capStart,delta=mod(s-p.s+lengthM/2,lengthM)-lengthM/2
 if(holder!==p&&((back?-1:1)*delta<-3||abs(delta)>174))return
 const height=holder?4.13+4.65*glideLift(holder.air):3.1
 const a=track(s,holder?holder.x:0,height+sin(clock*6)*.17)
 crown.position.copy(a.p);crown.quaternion.copy(a.q)
 crown.rotateY((back?PI:0)+sin(clock*4)*.43)
 crown.rotateZ(.24*sin(clock*4.4))
 crown.scale.setScalar(!holder?1.9:holder===p?.63:1.04+clamp(abs(delta)*.021,0,1.8))
 crown.visible=true
}
