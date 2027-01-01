// Who the computer drivers are. Each has a temper of its own, by roster index, and a part in the race:
// one or two are the player's rivals, the others are spread out behind and ahead on their own pace.
// Cap Chase, and a seat the computer takes over, keep the six drivers that go by seat, `seatTempers`.
//
// apex, tow  which line: short through the bends, or across the road into somebody's fizz. Neither: wide
// sway,bend  metres of weaving, and how far into a bend the line goes
// pace       m/s of cruising speed
// rest,loose seconds between two pops, and how much of it is chance
// pop        seconds a pop lasts longer
// paint      0-1, how well the pink bubbles are used
// care       seconds between two mistakes: a bend taken too wide, out to the rail. 0 makes none
// nerve      how much likelier a drink is blocked in time
// thirst     how long a drink is kept, 1 as before
// elbow      0-1, how much the door is shut on a player who comes up behind
// plan       as a rival: metres ahead of the player it likes to be until the race is half run
const tempers=[
 // Pip goes off like a cork, pops big and misses bends. Blames the brakes.
 {apex:true,tow:false,sway:3.2,bend:205,pace:45.2,rest:4.5,loose:2.6,pop:.14,paint:.5,care:17,nerve:-.1,thirst:.7,elbow:.2,plan:26},
 // Bram sits in your fizz and comes out of it late.
 {apex:false,tow:true,sway:4.15,bend:100,pace:44.2,rest:4.5,loose:2.2,pop:.05,paint:.2,care:34,nerve:0,thirst:1,elbow:.5,plan:-17},
 // Zing takes the short way, over every bubble, with small quick pops.
 {apex:true,tow:false,sway:1.6,bend:262,pace:44.9,rest:3.5,loose:1.3,pop:-.14,paint:1,care:30,nerve:.1,thirst:1.1,elbow:0,plan:7},
 // Lulu wants to be in front and to stay there, and drinks at once.
 {apex:false,tow:false,sway:3,bend:60,pace:45,rest:4.3,loose:2.2,pop:.06,paint:.3,care:24,nerve:-.05,thirst:.35,elbow:1,plan:17},
 // Nubbs has done all this before: no mistakes, a can kept for later, and time enough.
 {apex:true,tow:false,sway:.7,bend:236,pace:44.3,rest:4.3,loose:.8,pop:0,paint:.8,care:0,nerve:.3,thirst:2.4,elbow:.3,plan:-27},
 // Mo & Jo never agree on the line.
 {apex:false,tow:true,sway:5.9,bend:20,pace:44.9,rest:3.9,loose:3.2,pop:.04,paint:.3,care:16,nerve:0,thirst:.9,elbow:.1,plan:0,quarrel:true}
]
const seatTempers=[43,42.2,45.1,41,40.1,41.2].map((pace,i)=>({apex:i===2||i===4,tow:i===1||i===5,pace,pull:[11,13,12,10,9,10][i],
 sway:i===2||i===4?2.45:4.15,bend:i===2||i===4?242:i===1||i===5?100:-70,rest:i===2||i===4?4.12:4.54,loose:2.2,pop:0,paint:0,care:0,nerve:0,thirst:1,elbow:0}))
// A newcomer to the roster drives like a sensible one until it gets a temper here.
const temperOf=id=>tempers[id]??tempers[4]

// p.part: 0 none (a player, or a mode without rivals. A phone that only draws learns the parts from its host), 1 the rival, 2 the second one, 3 and on the rest of the field.
// A cup keeps its rivals from the first heat to the last, and a race that is started over in the middle has
// the same ones. Otherwise each start has new ones.
let lastRivals=[]
function castField(){
 const field=cars.slice(seats),race=!chase&&!trial&&!pocketView
 for(const p of cars){p.part=0;p.temper=seatTempers[p.i];p.form={lift:0,hurry:0,push:0};p.place={lift:0,hurry:0,push:0};p.home=false;p.wide=p.painted=p.mood=0}
 if(!race)return
 const names=field.map(p=>p.id),again=state==='playing'||state==='paused'
 // The first number of a small seed in the address says next to nothing. Let it go.
 raceRandom()
 // Draw everybody in turn: the first ones drawn are the rivals, unless there are some to keep. Those are
 // moved to the front after the draw, so that a seed gives the same race however it was started.
 const order=[]
 while(names.length)order.push(...names.splice(Math.floor(raceRandom()*names.length),1))
 if((again||cup&&heat>0)&&lastRivals.every(id=>order.includes(id))){
  order.sort((a,b)=>lastRivals.includes(b)-lastRivals.includes(a))
  if(lastRivals.length>1&&order[0]!==lastRivals[0])[order[0],order[1]]=[order[1],order[0]]
 }
 // With company on the road there is one rival: the players have each other.
 const rivals=seats===1?2:1
 lastRivals=order.slice(0,rivals)
 for(const p of field){
  const n=order.indexOf(p.id)
  p.temper=temperOf(p.id);p.part=n<rivals?n+1:n-rivals+3
  p.slipIn=p.temper.care*(.4+raceRandom())
  // How bold it is today: metres it wants to be ahead by on the home run, more or less.
  p.mood=(raceRandom()-.5)*2*moodSwing
 }
}
const rivalOf=n=>cars.find(p=>p.part===n)

// How a computer driver in a race holds its place. `gap` is how far the foremost player is ahead, in metres.
// Returns m/s on top of the temper's pace, seconds off the wait for the next pop, and m/s on top of a pop.
// Rivals catch up by popping more, as a player does, and only a little by cruising faster. From the moment
// the driver or the foremost player has `honest` metres left, nobody is helped or held back any more, not
// after a rewind either: everyone drives home in the form of their last few seconds.
const honest=250,moodSwing=16,fieldPlaces=[-35,-80,-125]
function holdPlace(p,gap,dt){
 const d=p.temper,rules=raceClass(),form=p.form
 // How far each has been counts: a Rewind Root can land in the very tick in which they get there.
 if(!p.home){
  let far=max(p.s,p.s+gap,p.highest)
  for(let i=0;i<seats;i++)far=max(far,cars[i].highest)
  p.home=far>=finishLine-honest
 }
 if(p.home)return form
 let lift,hurry,push
 if(p.part>2){
  // The rest mind their own race. They are only kept from driving out of it.
  const off=gap+fieldPlaces[p.part-3],far=max(0,off-70)
  lift=rules.field[p.part-3]+clamp(off*.045,-3,3.5)+min(19,far*.08)+clamp((gap+110)*.04,-7,0)
  hurry=clamp(off*.01,0,1.2)+clamp((gap+60)*.02,-2,0);push=min(10,far*.05)
 }else{
  const second=p.part===2,late=clamp((p.s/finishLine-.45)/.33),s=late*late*(3-2*late)
  const plan=(d.quarrel?19*sin(p.s*.011):d.plan)-(second?15:0)
  const off=gap+mix(plan,rules.close+p.mood-(second?7:0),s)
  lift=rules.rival-(second?.8:0)+clamp(off*(off<0?.17:.13),-7,rules.reach)+clamp((off-90)*.08,0,14)
  hurry=clamp(off*.11,-1.6,3.1);push=clamp(off*.4,-3,rules.chase)
 }
 form.lift=ease(form.lift,lift,dt*.22);form.hurry=ease(form.hurry,hurry,dt*.22);form.push=ease(form.push,push,dt*.22)
 const now=p.place
 now.lift=lift;now.hurry=hurry;now.push=push
 return now
}
// A mistake: too fast into a bend, and out to the rail. The rail itself takes the speed.
function slipUp(p,t,dt){
 const d=p.temper
 p.wide=max(0,p.wide-dt)
 if(!d.care||!p.part||p.s<160)return
 p.slipIn-=dt
 if(p.slipIn<=0&&abs(t.k)>.012&&p.v>36&&!p.air&&!p.spin){p.wide=.85;p.slipIn=d.care*(.55+.9*raceRandom())}
}
// What a lane costs for a driver beside the players: room that is missing, and above all a player between
// here and there. What it costs to go further decides between two that are free.
const laneRoom=2.9
function laneCost(p,x){
 let room=laneRoom,cost=0
 for(let i=0;i<seats;i++){
  const o=cars[i],to=lapDistance(o.s-p.s)
  if(o.finish||to<-5||to>9)continue
  room=min(room,abs(x-o.x))
  if(to>-3.5&&to<4.5&&(o.x-p.x)*(o.x-x)<0)cost+=1000
 }
 return cost+(laneRoom-room)*50
}
function sideLane(p,x){
 let best=x,cost=laneCost(p,x)
 if(cost<1)return x
 cost+=abs(x-p.x)
 const look=lane=>{
  if(abs(lane)>7)return
  const c=laneCost(p,lane)+abs(lane-p.x)
  if(c<cost){best=lane;cost=c}
 }
 look(clamp(p.x,-7,7));look(-7);look(7)
 for(let i=0;i<seats;i++)if(!cars[i].finish&&abs(lapDistance(cars[i].s-p.s))<9){
  look(cars[i].x-laneRoom);look(cars[i].x+laneRoom)
  // Boxed in, the middle of a gap is what is left.
  for(let j=0;j<i;j++)look((cars[i].x+cars[j].x)/2)
 }
 return best
}
// Where a driver of this temper would rather be than on its usual line, in metres from the middle.
function temperLine(p,t,x){
 const d=p.temper
 if(p.wide)return -Math.sign(t.k||1)*9
 if(handling&&d.paint){
  const at=mod(p.s,lengthM),mark=seams.find(a=>a.s>at-3&&a.s<at+38)
  if(mark)x=mix(x,mark.x,d.paint)
 }
 // The player nearest along the road, whatever lap they are on.
 let o=null,off=Infinity
 for(let i=0;i<seats;i++){
  const to=lapDistance(cars[i].s-p.s)
  if(!cars[i].finish&&abs(to)<abs(off)){o=cars[i];off=to}
 }
 if(!o)return x
 // Shut the door on a player who comes up behind, and who can still go round.
 if(d.elbow&&p.part<3&&off<-8&&off>-22)x=mix(x,clamp(o.x,-5,5),.55*d.elbow)
 // Side by side, race wheel to wheel and not through each other: take a lane next door.
 else x=sideLane(p,x)
 return x
}
// Over the pink bubbles the next pop comes sooner. Each mark pays once.
function paintPop(p){
 const lap=Math.floor(p.s/lengthM),at=p.s-lap*lengthM
 const a=seams.find(a=>abs(at-a.s)<2.5)
 if(p.s<p.highest||!a||p.painted===lap*lengthM+a.s||p.air||abs(p.x-a.x)>2.6)return
 p.painted=lap*lengthM+a.s;p.next-=.95*p.temper.paint
 burst(p,punch,5)
}
