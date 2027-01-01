// The Cup runs one heat per track. Build the later courses on first
// entry. Returning to the garage or replaying never creates another copy.
// Heat is an ordinal. Zone is a permanent catalog ID, also used in saves.
const cupIds=circuits.flatMap((c,i)=>c.arena?[]:[i])
const firstArena=circuits.findIndex(c=>c.arena)
let cup=false,heat=0,selected=cupIds[0],lastRoad=selected
function selectCourseMode(battle){
 if(!chase&&battle&&firstArena>=0){lastRoad=selected;selected=firstArena}
 if(!battle&&circuits[selected].arena)selected=lastRoad
}
function nextCourse(){
 selected=chase?(selected+1)%circuits.length:cupIds[(cupIds.indexOf(selected)+1)%cupIds.length]
}
const totals=Array(fieldSize).fill(0),prizes=[10,7,5,3,2,1],worlds=[]
function switchCircuit(i){
 if(zone===i)return
 worlds[zone]={frames,lengthM,diveIn,diveOut,jumpS,world,sky,sea,bubbles,fishShoals,reefWorld,eruption,tabs,landmarks,roadMap}
 world.removeFromParent()
 zone=i
 const fresh=!worlds[i]
 if(!fresh){
  ;({frames,lengthM,diveIn,diveOut,jumpS,world,sky,sea,bubbles,fishShoals,reefWorld,eruption,tabs,landmarks,roadMap}=worlds[i])
  scene.add(world)
 }else{
  ;({frames,lengthM,diveIn,diveOut,jumpS}=plotCircuit(circuits[i]))
  tabs=[];landmarks=[];roadMap=bubbles=null;fishShoals=[]
  buildBay()
  tabS=jumpS+tabOffset();buildTab()
 }
 tabS=jumpS+tabOffset()
 const stations=circuits[i].drinks
 for(let j=0,k=0;j<drinkRacks.length;j++)for(const x of drinkRacks[j][0]){
  const d=drinks[k++];d.s=stations[j]
  const pose=track(d.s,x)
  d.base.position.copy(pose.p);d.base.quaternion.copy(pose.q)
 }
 captureScenery()
 if(fresh)warmGarage()
}
// Restoring the device invalidates both reflection textures.
function captureScenery(){
 // Only the scenery belongs in the chrome, even on a rematch.
 const hide=scene.children.filter(g=>g!==world&&!g.isLight&&g.visible)
 const paint=world.userData.seamRoad,attached=paint?.parent===world
 if(attached)paint.removeFromParent()
 for(const o of hide)o.visible=false
 try{captureBay()}finally{
  for(const o of hide)o.visible=true
  if(attached)world.add(paint)
 }
}
function cupReset(){
 // Leave cached scenery clean for a new class and its chrome probe.
 if(seamMode)world.userData.seamRoad?.removeFromParent()
 if(!cup||state==='title'){heat=0;totals.fill(0)}
 else if(state==='won'||state==='over'){
  heat=(heat+1)%cupIds.length
  if(!heat)totals.fill(0)
 }
 switchCircuit(cup?cupIds[heat]:selected)
 laps=trial?1:chase?2:raceLaps(lengthM)
 finishLine=laps*lengthM
}
function cupMenu(){
 $('prix').onclick=()=>screenInput('KeyP')
 $('prix').innerHTML='<kbd>P</kbd> '+(cup?'Back to race':'Grand Prix')
 $('cupInfo').hidden=!cup
 $('course').onclick=cup?null:()=>screenInput('Tab')
 $('course').classList.toggle('selectable',!cup)
 if(!cup){
  const fresh=handling===2&&seats===1&&!chase&&(trial?!bottle&&readBottle(zone,0):!best&&readBest(zone,0))
  const suffix=trial?bottle?'TT '+formatScore(bottle.time):'BEAT '+formatScore(trialTarget()):chase?'CHASE':laps+' LAPS'
  $('course').innerHTML='<b></b> <kbd>TAB</kbd> '+circuits[zone].name.toUpperCase()+' <i>/</i> '+suffix+' <b></b>'
  if(fresh)$('course').innerHTML+='<span id="newRecords">New handling, new records</span>'
 }
 if(cup){
  $('cupInfo').innerHTML=cupIds.map(id=>escapeHTML(circuits[id].name)).join(' &nbsp; · &nbsp; ')+'<br>3–5 laps per heat. Most points wins.'
  $('course').innerHTML='<b></b> FIZZ CUP &nbsp; / &nbsp; '+cupIds.length+' HEATS <b></b>'
  $('go').innerHTML='<kbd>ENTER</kbd> RACE <em>❯❯</em>'
 }
 const next=cup&&heat<cupIds.length-1?'Next heat':cup?'New cup':trial?'Retry trial':chase?'Chase again':'Race again'
 $('again').querySelector('span').textContent=next
 $('holdCam').hidden=trial||chase
}
function awardCup(){
 const order=sortedCars(),final=heat===cupIds.length-1
 for(let i=0;i<fieldSize;i++)totals[order[i].i]+=prizes[i]
 // A tie goes to the kart that placed higher in the latest heat.
 const table=order.slice().sort((a,b)=>totals[b.i]-totals[a.i])
 const winner=final?table[0]:order[0]
 hero=winner.i;winner.x=0;winner.s=finishLine
 endRound(winner.human,{title:final?'CUP · '+winnerTitle(winner):'FIZZ CUP',detail:''})
 const board=cupBoard(order)
 $('over-detail').innerHTML=board.detail
 $('over-best').textContent=board.best
}
// The heat and the standings after it, from what the karts and `totals` hold. A phone that only
// draws builds the same table from what its host has sent (pocket.js).
function cupBoard(order=sortedCars()){
 const final=heat===cupIds.length-1
 const table=order.slice().sort((a,b)=>totals[b.i]-totals[a.i])
 const winner=final?table[0]:order[0]
 const rows=table.map((p,i)=>{
  const label=p.human?'<small>'+escapeHTML(seatName(p.i))+'</small>':p.part===1||p.part===2?'<small>RIVAL</small>':''
  const pos=order.indexOf(p)
  return '<div class="result'+(p.human?' human':'')+'"><b>'+(i+1)+'</b>'+portraits[p.id]+'<span>'+escapeHTML(roster[p.id].name)+'</span>'+label+
   '<em>'+ordinal(pos+1).toLowerCase()+' &nbsp; +'+prizes[pos]+'</em><span>'+totals[p.i]+(totals[p.i]===1?' pt':' pts')+'</span></div>'
 }).join('')
 const digits=finishDigits(order),first=order[0]
 const heatCall='HEAT '+(heat+1)+' · '+escapeHTML(circuits[zone].name.toUpperCase())
 const result=seats===1?'YOU · '+ordinal(order.indexOf(player)+1)+' · '+(player.finish?formatScore(player.finish,digits):'DNF'):''
 const heatWinner=escapeHTML(roster[first.id].name.toUpperCase())+' · '+formatScore(first.finish,digits)
 return {detail:'<div class="roundLabel">'+heatCall+'<b>HEAT WINNER &nbsp; '+heatWinner+'</b>'+result+'</div><div class="cupRanks">CUP STANDINGS</div><div class="order">'+rows+'</div>',
  best:final?'Cup champion · '+totals[winner.i]+' points':'Up next · '+circuits[cupIds[heat+1]].name}
}
