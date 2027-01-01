// Sweep held-key strategies against the same field without a GPU.
// Physics, course samples and kart defs come from the game. The renderer and sound are stubs.
import {existsSync,readFileSync} from 'node:fs'
import {runInThisContext} from 'node:vm'
const source=name=>readFileSync((process.env.COURSE||'.')+'/'+name,'utf8')
globalThis.window=globalThis
runInThisContext(source('three.min.js'))
// The samples are read-only. Reuse them across identical courses in the
// matrix, including when comparing a build from before the experiment.
const maps=[]
const steering=Number(process.env.LOCK??1)
if(!(steering>0&&steering<=1))throw Error('LOCK must be in (0,1]')
const scenario=new Function('strategy','seed','heavy','trace','maps','steering','lift',[
 `const FIXED_SEED=true,launchParam=name=>name==='seed'?seed:name==='seams'?process.env.SEAMS:null
 function sample(i){return maps[i]??=plotCircuit(circuits[i])}`,
 source('art.js').split('function group(')[0],
 source('roster.js'),
 source('tracks.js'),
 source('modes.js'),
 source('items.js'),
 source('classes.js'),
 source('bay.js').split('function post(')[0].replace('=plotCircuit(circuits[0])','=sample(0)'),
 `if(process.env.ZONE){zone=+process.env.ZONE;({frames,lengthM,diveIn,diveOut,jumpS}=sample(zone))}`,
 existsSync((process.env.COURSE||'.')+'/seams.js')?source('seams.js'):'',
 source('chase.js'),source('race.js'),existsSync((process.env.COURSE||'.')+'/rivals.js')?source('rivals.js'):'const castField=()=>{}',
 String.raw`
const delay=Number(process.env.CHASE_DELAY||0),partners=[]
const escapeHTML=String,$=()=>({}),portraits=[],pool=[],seats=delay?4:1, trial=lift!==undefined, remoteFire=[],driverIndex=0, carChoice=[heavy,1,2,0]
const pocketView=false,seatName=i=>'P'+(i+1),state='title',heat=0,noop=()=>{},cup=false,cupReset=noop,collectLine=noop,clearLineFilm=noop,cue=noop,standingCues=noop,burst=noop,noise=noop,sound=noop,trialReset=noop,resetView=noop,partyMenu=noop,endRound=noop,formatScore=noop
classId=Number(process.env.CLASS??1)
chase=!!(process.env.CHASE||delay);modeId=chase?2:0
if(trial){laps=1;finishLine=lengthM}
let score=0,finishTimer=0,hero=0,shake=0, held={}
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const input=(p,action)=>{
 const down=(delay&&p.i?partners[p.i]:held)[action]
 return down&&(action==='left'||action==='right')?steering:!!down
}
const fleet=roster.map(()=>vehicles.map(()=>({rig:null})))
for(let i=0;i<fieldSize;i++)cars.push({obj:{add:noop}})
// Every driver gets to be the player, and so the others to be rivals.
if(process.env.FIELD)for(let j=0,d=(seed>>>8)%fieldSize;j<fieldSize;j++)crew[j]=(d+j)%fieldSize
stockDrinks((s,x,item,rack,lane)=>drinks.push({s,x,item,rack,lane,alt:drinkRacks[rack][2]?.[lane]}))
reset()
countdown=0
let straight=0,straightN=0,uphill=0,uphillN=0
let wall=0,edge=0,impacts=0,near=0,n=0,lead=0,passes=0,rank=fieldSize,drifts=0,steps=0,dishes=0,arm=0,tonic=0,slip=0,peakX=0
const film=process.env.FIELD?[]:null
let alone=0,joined=0,log=[],routeS=-Infinity,closest=Infinity,scrub=0,pops=0,full=0,blocked=0,attacked=0
// A full race can take more than two minutes on Easy Pop.
const maxTicks=120*(chase?chaseLength:trial?180:60*laps)
for(let j=0;j<maxTicks&&!player.finish;j++){
 const p=player,s=p.s,k=track(s+9).k,here=track(s),curve=here.k
 // Entry and exit speeds include momentum from a previous pop. Exclude
 // launch and active assists, plus jumps and spins.
 if(s>65&&!p.boost&&!p.surf&&!p.jet&&!p.spin&&!p.air){
  if(abs(curve)<.004){straight+=p.v;straightN++}
  if(here.f.y>.08){uphill+=p.v;uphillN++}
 }
 if(j%12===0){
  held=time<delay?{}:strategy({frame:j,player,time,k,curve,lap:mod(s,lengthM),cars,rand:random})
  if(lift&&!p.boost&&!p.surf&&p.v>p.vehicle.speed*raceClass().pace+.5)held.up=false
  if(delay)for(let i=1;i<4;i++){
   const k=track(cars[i].s+9).k,turn=time%2<1.38
   partners[i]={up:true,left:k<-.008&&turn,right:k>.008&&turn,drift:turn,fire:time%3<.2}
  }
  if(trace&&time<trace)log.push([time.toFixed(1),Math.round(s),Math.round(p.v),p.x.toFixed(2),p.vx.toFixed(1),Math.round(curve*1000),p.pressure.toFixed(2),p.wall?'rail':p.surf?'surf':p.boost?'pop':'-',held.left?'L':held.right?'R':'-',held.drift?'D':'-'].join('\t'))
 }
 if(trial){
  time+=1/120
  tickCar(player,1/120)
  if(player.s>=lengthM)return crossedAt(s,player.s,lengthM,1/120)
  continue
 }
 const hit=p.wall,touch=p.bump,slide=p.drift,prev=p.item,juice=p.boost,charge=p.pressure,spin=p.spin
 update(1/120)
 if(delay&&holder&&time>delay&&time+1e-8<chaseLength){
  const gap=abs(capGap(p))
  if(gap<52&&!joined)joined=time-delay
  if(time>chaseLength-10&&gap>80)alone+=1/120
 }
 if(p.wall>hit&&!hit)wall++
 if(!p.drift&&slide&&charge>=.38){
  pops++
  if(charge>=.99)full++
 }
 if(p.scrape)scrub++
 if(!spin&&p.spin)attacked++
 if(p.blocked)blocked=p.blocked
 if(abs(p.x)>6.95)edge++
 if(p.bump>touch)impacts++
 if(cars.some(c=>c.i&&abs(c.s-p.s)<30))near++
 if(!slide&&p.drift)drifts++
 if(!prev&&p.item)dishes++
 if(p.v>55)tonic++
 if(p.surf)slip++
 if(p.drift)arm++
 if(rankOf(player)!==rank)passes++
 rank=rankOf(player)
 if(rank===1)lead++
 steps++
 // Where everybody is, ten times a second, for tools/field.mjs. In the tick the player is home the others
 // are driven home too, so it would count as a leap.
 if(film&&j%12===0&&!p.finish)film.push([+time.toFixed(2),rank,...cars.map(c=>+c.s.toFixed(1))])
}
const second=sortedCars()[1]
// Once the trailing CPUs run through, compare crossing times at the
// same nominal speed used for a loss. A timed-out field has no runner-up time.
const margin=player.finish&&rank===1?(second.finish?55*(second.finish-player.finish):finishLine-second.s):55*(sortedCars()[0].finish-player.finish)
const dnf=cars.filter(c=>!c.finish).length
const behind=player.finish-sortedCars()[0].finish
const closestFinish=Math.min(...cars.slice(1).filter(p=>p.finish).map(p=>Math.abs(p.finish-player.finish)))
return {film,cast:cars.map(c=>[c.id,c.finish,c.s,c.part||0]),laps,lengthM,dnf,behind,closestFinish,straight,straightN,uphill,uphillN,seams:player.seams||0,gain:player.seamGain||0,alone,joined,finished:!!player.finish,links:player.links,warned:player.warned||0,margin,pops,full,scrub:100*scrub/steps,blocked,attacked,kept:player.kept,grabs:player.takes,changes:cars.reduce((t,o)=>t+o.takes,0),leader:sortedCars()[0].kept,seconds:player.finish||time,win:rank===1?100:0,rank,near:100*near/steps,lead:100*lead/steps,fast:100*tonic/steps,slip:100*slip/steps,edge:100*edge/steps,wall,impacts,passes,drifts,dishes,log}
`].join('\n'))
const run=(fn,seed,kart,trace)=>scenario(fn,seed,kart,trace,maps,steering)

const strategies={
 link:({time,k})=>({up:true,left:k<-.004,right:k>.004,drift:true}),
 flow:({time,k})=>({up:true,left:k<-.004,right:k>.004,drift:true,fire:time%2<.15}),
 toss:({time})=>({up:true,left:time%1.6<.8,right:time%1.6>=.8,drift:true,fire:time%2<.15}),
 noDrink:({time,k})=>({up:true,left:k<-.008,right:k>.008,drift:time%2.1<1.6}),
 tap:({time,k})=>({up:true,left:k<-.007&&time%1.5<.45,right:k>.007&&time%1.5<.45,fire:time%2<.1}),
 hold:({time,k})=>({up:true,left:k<-.007&&time%2<1.4,right:k>.007&&time%2<1.4,drift:time%2<1.4,fire:time%2.8<.1}),
 judge:({time,k})=>({up:true,left:k<-.007&&time%1.7<1.1,right:k>.007&&time%1.7<1.1,drift:time%3.4<1.1,fire:time%3.2<.1}),
 coast:()=>({up:true}),
 nudge:({time,k})=>({up:true,left:k<-.008&&time%1<.3,right:k>.008&&time%1<.3}),
 drinks:({frame})=>({up:true,fire:!(frame%120)}),
 lean:({time})=>({up:true,right:true,drift:time%2<1.6}),
 spam:({time})=>({up:true,right:true,drift:time%1.7<1.5,fire:time%1<.15}),
 rhythm:({time,k})=>({up:true,left:k<0,right:k>=0,drift:time%2.1<1.55,fire:time%1.9<.15}),
 line:({player:p,k,time})=>{
  const dir=Math.sign(k),delta=clampLane(k*320)-p.x-p.vx*.12
  const charge=p.v>18&&Math.abs(k)>.006&&p.pressure<1&&(!p.drift||dir===p.drift)
  const steer=p.drift?Math.sign(delta+dir*1.5):charge?dir:(Math.abs(delta)>1?Math.sign(delta):0)
  return {up:true,left:steer<0,right:steer>0,drift:charge,fire:!!p.item&&!p.boost}
 },
 // A player who knows the line and the drift, and loses the thread for a second in every four.
 club:o=>o.time%4<1?{up:true,left:o.k<-.008,right:o.k>.008}:strategies.line(o),
 novice:({time,k})=>({up:true,left:k<-.009&&time%2<1,right:k>.008&&time%2<1,drift:time%2<1,fire:time%3<.3}),
 tour:({time,k,player:p})=>({up:true,left:k<-.007&&p.x>-3,right:k>.007&&p.x<3,drift:time%2.1<1.38,fire:time%3.1<.1}),
 test:({time})=>({up:true,right:time>=2&&time<3.6,left:time>=4.5&&time<5.4,drift:time>=2&&time<3.6,fire:time>3.6&&time<3.72})
}
function clampLane(x){return Math.max(-4.2,Math.min(4.2,x))}
runInThisContext(source('vehicles.js'))
if(process.env.CHECK_RECOVERY){
 // A solo breakaway gets no extra time from the multiplayer allowance.
 // Even the slowest field must still reach the line on its own wheels.
 const courses=runInThisContext(source('tracks.js')+'\ncircuits.map(c=>!c.arena)')
 for(const [zone,race] of courses.entries())if(race){
  Object.assign(process.env,{ZONE:zone,CLASS:0})
  const r=run(strategies.line,34,0,false)
  if(!r.finished||r.rank!==1||r.dnf)throw Error('Easy Pop course '+zone+' · rank '+r.rank+' · DNFs '+r.dnf)
  console.log('Easy Pop course',zone,'· ideal line won, all CPUs finished')
 }
}else if(process.env.TRIAL_LIFT){
 // Same solo time trial twice. Lift only above cruise speed after a boost.
 const courses=runInThisContext(source('tracks.js')+'\ncircuits.map(c=>!c.arena)')
 const classes=runInThisContext(source('classes.js')+'\nfizzClasses.length')
 console.log('mode,course,level,kart,lock,style,held,lift')
 for(const mode of [0,1,2])for(const [zone,race] of courses.entries())if(race)for(let level=0;level<classes;level++){
  Object.assign(process.env,{SEAMS:mode,ZONE:zone,CLASS:level})
  for(const [kart] of vehicles.entries())for(const lock of [1,.65])for(const name of ['line','tour','rhythm']){
   const lap=lift=>scenario(strategies[name],34,kart,false,maps,lock,lift)
   const held=lap(false),lift=lap(true)
   if(!Number.isFinite(held+lift))throw Error('Trial did not finish')
   console.log([mode,zone,level,kart,lock,name,held,lift].join(','))
  }
 }
}else if(process.env.CHASE_DELAY){
 // A fourth seat starts late against three held-key players and two CPUs.
 console.log('course,strategy,seed,returnSeconds,last10Beyond80,grabs,heldSeconds')
 for(const zone of [4,0,3])for(const name of ['novice','coast','flow']){
  process.env.ZONE=zone
  for(let i=0;i<Number(process.env.RUNS||3);i++){
   const seed=i*153+34,r=run(strategies[name],seed,0,false)
   console.log([zone,name,seed,r.joined?r.joined.toFixed(2):'',r.alone.toFixed(2),r.grabs,r.kept.toFixed(2)].join(','))
  }
 }
}else if(process.env.FIELD){
 // One line of JSON per race, for tools/field.mjs to add up.
 for(const name of (process.env.ONLY||'novice').split(','))for(const model of vehicles.keys())for(let i=0;i<Number(process.env.RUNS||3);i++){
  // The same seeds for two versions, and no two races alike: a seed also picks the rivals.
  const seed=Math.imul((+process.env.SEED||1)+i+1000*model+4000*process.env.ZONE+40000*Object.keys(strategies).indexOf(name),2654435761)>>>0,{film,cast,laps,lengthM,wall}=run(strategies[name],seed,model,false)
  console.log(JSON.stringify({name,zone:+process.env.ZONE,level:+process.env.CLASS,model,seed,film,cast,laps,lengthM,wall}))
 }
}else if(process.env.MATRIX){
 // Long-form CSV makes two builds comparable down to the kart and seed.
 console.log('course,class,kart,strategy,seed,time,rank,scrape,edge,pops,near,wall,finished,lock,seams,gain,full,straight,straightN,uphill,uphillN,metres,laps,dnf,behind,closestFinish')
 const courses=runInThisContext(source('tracks.js')+'\ncircuits.map(c=>!c.arena)')
 const classes=runInThisContext(source('classes.js')+'\nfizzClasses.length')
 for(const [zone,race] of courses.entries())if(race)for(let level=0;level<classes;level++){
  process.env.ZONE=zone;process.env.CLASS=level
  for(const [model] of vehicles.entries())for(const [name,fn] of Object.entries({novice:strategies.novice,flow:strategies.flow,ideal:strategies.line,gas:strategies.coast})){
   for(let i=0;i<Number(process.env.RUNS||3);i++){
    const seed=i*153+34
    const r=run(fn,seed,model,false)
    console.log([zone,level,model,name,seed,r.seconds.toFixed(4),r.rank,r.scrub.toFixed(2),r.edge.toFixed(2),r.pops,r.near.toFixed(2),r.wall,+r.finished,steering,r.seams,r.gain.toFixed(3),r.full,r.straight.toFixed(2),r.straightN,r.uphill.toFixed(2),r.uphillN,r.lengthM.toFixed(2),r.laps,r.dnf,r.behind.toFixed(4),Number.isFinite(r.closestFinish)?r.closestFinish.toFixed(4):""].join(','))
   }
  }
 }
}else if(process.argv[2]){
 const row=run(strategies[process.argv[2]],9,0,+process.argv[3]||8)
 console.log('time\ts\tm/s\tx\tvx\tcurve\tcharge\tstate\tturn\tslide')
 console.log(row.log.join('\n'))
}else{
 const samples=+process.env.RUNS||5
 for(const [heavy,vehicle] of vehicles.entries()){
  console.log(vehicle.name)
  const rows={}
  for(const [name,fn] of Object.entries(strategies)){
   if(process.env.ONLY&&!process.env.ONLY.split(',').includes(name))continue
   const row={}
   for(let i=0;i<samples;i++){
    const result=run(fn,i*153+34,heavy,false)
    for(let [k,v] of Object.entries(result))if(k!=='log')row[k]=(row[k]||0)+v/samples
   }
   for(let k in row)row[k]=+row[k].toFixed(1)
   rows[name]=row
  }
  for(let [name,v] of Object.entries(rows)){
   if(process.env.CHASE)console.log(name.padEnd(7),v.win+'% win', v.kept+'s held',v.leader+'s winner',v.grabs+' grabs',v.changes+' changes')
   else if(process.env.MARGIN)console.log(name.padEnd(7),v.links+' links',v.seconds+' s',v.win+'%',v.margin+' m',v.near+'% near',v.pops+' pops',v.full+' full',v.scrub+'% rail',v.warned+' warning',v.attacked+' spun',v.blocked+' blocked')
   else console.log(name.padEnd(7),v.seconds+'s',v.win+'% win', v.near+'% near', v.edge+'% edge',v.wall+' hits',v.dishes+' cans',v.fast+'% >55')
  }
 }
}
