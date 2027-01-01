// Who sits in the seat, in one switch: 'ink' is the cartoon cast in toon.js, 'classic' the first
// cast, drawn further down. #look=classic shows it without an edit.
const driverLook=launchParam('look')==='classic'?'classic':'ink'
// The pen line round the kart belongs to the ink drawing. #kartline=0 leaves the chrome bare.
const kartLine=driverLook==='ink'&&launchParam('kartline')!=='0'
function buildToon(parent,id){
 const drawing=toon.make(id)
 group(parent,0,.96,.08).add(drawing.group)
 // The drawing poses itself in its shader. These are the handles the rest of the game knows.
 const head=group(parent),grip=group(parent),wave=group(parent)
 // A portrait is a bust of its own: the live drawing can't be cloned out of its kart.
 head.clone=()=>{
  const bust=group(),face=toon.bust(id)
  // teamPhoto() lowers every head by .26 for its lens. A bust is centred already.
  face.position.y=.26;face.scale.setScalar(1.1);bust.add(face)
  return bust
 }
 return {head,grip,wave,toon:drawing}
}
// How far the wings are turned up while they are out, as drawCar() has it. The legs keep above them.
const flapOf=air=>air>0?.21+.1*sin(air*6):0
// Translate a car into acting. Nothing is written back to it.
function acting(p,title,film,kick){
 const done=state==='won'||state==='over'
 let mode='race'
 if(!film){
  // Only a player who lost stands there as `hero` without having won.
  if(title)mode=!done?'idle':state==='won'||!cars[hero].human?'win':'lose'
  else if(p.finish)mode=rankOf(p)*2<=cars.length?'win':'lose'
 }
 // All reactions come from the same clock as the car, including a frozen finish frame.
 const live=film||!title&&!p.finish,beset=p.stuck||p.rewind||p.hic||p.spin
 return {mode,speed:clamp(p.v/58),steer:p.turn,drift:film?abs(p.slide)>.4&&p.pressure>0?Math.sign(p.slide):0:p.drift,pressure:p.pressure,
  boost:p.boost>0||p.jet>0||p.surf>0,pop:kick,hit:p.spin>0?max(.01,1-p.spin/.4):0,air:glideLift(p.air),
  flap:flapOf(p.air),under:clamp((-p.obj.position.y-1.5)/3),back:!film&&!title&&lookingBack(p),bump:p.bump/.33,
  hiccups:!title&&p.hic>0,hic:!title&&p.hic>0&&p.hicJolt>0?max(.01,1-p.hicJolt/.22):0,
  yank:title?0:p.rewind>0||p.yanked>0?1:p.tethered>0?.65:p.drag>.05?.3:0,still:!title&&p.stuck>0,
  // The recording does not know who held what, so the films leave the drinks out.
  drink:!film&&!title&&!p.finish?p.item:0,used:!film&&p.sip>0?p.usedDrink:0,
  // Whoever has a shield up in time stays cool.
  alarm:!film&&!title&&p.threat&&p.guard<p.threat.left&&!beset?max(.01,p.threat.left/p.threat.total):0,alarmSide:p.threat?p.threat.from.x>p.x?-1:1:0,
  rope:!title&&!p.rewind?p.strawSide:0,gloat:live&&p.laugh>0&&!beset?1:0,
  ...film?lineCue(p):undefined}
}
// The shot of the finish: everyone cranes for the line. Then the winner of it, or of the duel in
// the picture, throws the arms up. Whoever lost out looks across at the other one and melts.
function lineCue(p){
 const f=lineFilm
 if(!f.duration)return
 const since=f.elapsed-f.arrive+.14
 if(since<0)return chase?undefined:{reach:f.elapsed>.2}
 if(trial)return state==='won'?{mode:'win',cheer:true}:undefined
 const order=sortedCars(),me=order.indexOf(cars[p.i]),leading=p.i===f.focus
 const duel=f.close&&(leading||p.i===f.rival),other=duel?cars[leading?f.rival:f.focus]:order[0]
 if(!me||(duel?me<order.indexOf(other):leading&&me<3))return {mode:'win',cheer:true}
 // Every player's own driver takes it to heart, one after the other in the order they came in.
 const late=since-(duel||leading?0:min(.45,.16*(me-1)))
 // At midnight nobody loses. A moment of dismay, and then it is a new year for all of them at once.
 if(!chase&&circuits[zone].midnight&&since>=.45)return {mode:'win',cheer:true}
 if((duel||leading||p.human)&&late>=0){
  // Who was on which side comes from the recording. A kart may have been moved since, to clear the arch.
  const n=f.frames.length,shot=f.frames[mod(f.next-1-Math.round((f.end-f.stop)/STEP),n)]
  return {mode:late<.36?'race':'lose',beaten:max(.01,late),lineSide:shot[other.i].x>shot[p.i].x?-1:1}
 }
 return chase?undefined:{reach:true}
}
// Whoever is picked in the garage says hello, once. A phone that is ready has its driver dancing.
const picked=[]
function greeting(k,p,act,title,dt){
 if(!title||!p.human||state==='won'||state==='over'){if(!p.human)picked[p.i]=undefined;k.greet=0;return}
 if(picked[p.i]!==p.id){picked[p.i]=p.id;k.greet=0}
 k.greet=(k.greet||0)+dt
 act.greet=k.greet
 if(phones[p.i]?.ready&&k.greet>1.7)act.mode='win'
}
// A tall head can hide a can, a rival or the inside of the next bend from its own player. Then it
// turns to glass, in that player's view alone. #veil=0 keeps every head solid.
const veilOn=driverLook==='ink'&&launchParam('veil')!=='0'
function clearSight(k,p,dt){
 let hidden=0
 if(veilOn&&dt&&state==='playing'&&p.human&&(ownSeat<0?p.i<views:p.i===ownSeat)&&!lookingBack(p)){
  // The lens is the last frame's. Head and hat fill an ellipse on the screen.
  const lens=cams[p.i],at=y=>k.toon.group.localToWorld(V(0,y,0)).project(lens)
  const low=at(1.05),high=at(2.3+k.toon.tall),y=(low.y+high.y)/2,h=abs(high.y-low.y)/2,w=h*1.05/lens.aspect
  const behind=(s,x,up)=>{const v=track(s,x,up).p.project(lens);return v.z<1&&((v.x-low.x)/w)**2+((v.y-y)/h)**2<1}
  const bend=track(p.s+32).k
  if(abs(bend)>.004)for(const d of [16,22,28,35,43])for(const x of [2.5,6])hidden+=behind(p.s+d,Math.sign(bend)*x,.2)*.22
  if(!trial)for(const d of drinks){
   const ahead=mod(d.s-p.s,lengthM)
   if(!d.reset&&ahead>6&&ahead<70&&behind(p.s+ahead,d.x,1))hidden+=.8
  }
  if(!trial)for(const o of cars){
   const ahead=lapDistance(o.s-p.s)
   if(o!==p&&!o.finish&&ahead>5&&ahead<45&&behind(p.s+ahead,o.x,1))hidden+=.6
  }
 }
 k.glass=ease(k.glass||0,clamp(hidden),dt*6)
}
// Called before each view is drawn. p is the player who looks.
function seeThrough(p,racing,ahead){
 snapshots(p,racing,ahead)
 for(const o of cars)o.kart.pilot.toon?.veil(racing&&ahead&&o===p?o.kart.pilot.glass||0:0)
}
function poseToon(k,p,dt,title,poseTime,kick){
 // The finish film sends copies of the cars, dt 0 and a clock of its own that can stand still or
 // start over, in between live calls that also have dt 0. Its time is the only one that counts then.
 const film=p!==cars[p.i],from=k.filmed
 // While the shot of the line runs, the cast belongs to it. The race behind it is not on screen.
 if(!film&&lineFilm.duration)return
 let step=dt
 // The picture stops on the line, but not the drivers.
 if(film){const now=lineFilm.duration?lineFilm.elapsed:poseTime;step=now-from;k.filmed=now}
 else if(dt)k.filmed=undefined
 toon.lamp.value.set(...tone([1,1,1],[1.03,.97,.90],[.88,.86,1.02]))
 const act=acting(p,title,film,kick)
 k.toon.veil(0)
 if(!film){greeting(k,p,act,title,dt);clearSight(k,p,dt)}
 if(film&&!(step>=0&&step<.3))k.toon.settle(act)
 else if(step>0)k.toon.update(act,step)
}
// A ghost's meshes all wear one see-through paint. The cartoon keeps its material, which holds
// its pose, and turns see-through itself. Returns the meshes to leave alone.
function hauntDriver(k){return k.toon?k.toon.haunt():[]}
// a is a row of the recording: how it steered, slid, flew and boosted at speed v.
function poseGhost(k,dt,{turn,slide,air,boost,v}){
 k.toon?.update({speed:clamp(v/58),steer:turn,drift:abs(slide)>.4?Math.sign(slide):0,pressure:abs(slide)>.4?.6:0,boost:boost>0,air:glideLift(air),flap:flapOf(air)},dt)
}

// The driver lives under the suspended body. Forward is -Z.
// Only head, grip and wave are read by portraits and tests.
function buildDriver(parent,id,vehicle){
 if(driverLook!=='classic')return buildToon(parent,id)
 const t=roster[id],mat=shiny(t.skin),body=group(parent,0,.96,.08)
 orb(body,paint(ink),0,.38,0,.49,.59,.42)
 orb(body,shiny(t.trim),0,.71,0,.54,.16,.53)
 orb(body,shiny(t.shade),0,.62,.48,.21,.19,.15)
 const head=group(body,0,1.34,-.04),face=group(head),arm=group()
 arm.name='grip'
 const h=id===2?.86:.77
 orb(face,mat,0,0,0,.88,h,.79)
 // The eyes move separately from the cheeks and brows.
 const eyes=group(head,0,.037,0)
 eyes.name='eyes'
 for(let d of [-1,1]){
  const eye=group(eyes,d*.326,0,-.677)
  eye.rotation.y=-d*.38
  eye.scale.y=[1,.872,1.04,.98][id]??1
  orb(eye,0x331638,0,.015,0,.249,.337,.099)
  orb(eye,light(0xfffbe4),0,0,-.027,.231,.311,.108)
  const pupil=group(eye,-d*.029,id===2?-.028:-.01,-.094)
  pupil.scale.x=id===2?.79:1
  if(id===2)pupil.scale.y=.87
  orb(pupil,shiny(0x211432),0,0,0,.167,.244,.082)
  orb(pupil,light(0xffffff),.054,.094,-.08,.058,.068,.025)
  orb(pupil,light(0xfff6df),-.052,-.081,-.08,.024)
  const cheek=group(face,d*.326,.037,-.677)
  cheek.rotation.y=eye.rotation.y
  orb(cheek,paint(t.shade),d*.182,-.287,-.008,.112,.057,.032)
  const brow=orb(cheek,ink,-d*.03,.345,.098,.16,.045,.045)
  brow.rotation.z=d*([.29,.49,-.13,.22][id]??.22)
  if(id===2)brow.position.z-=.12
  if(id===1){brow.position.y-=.088;brow.position.z-=.13;brow.scale.x=.21}
  for(let i=0;i<3;i++)pod(cheek,light(0xffec9c),d*(.207+i*.055),-.205+sin(i*4)*.022,.03,.021)
 }
 finish(eyes)
 if(id===0){
  orb(face,0x451435,0,-.263,-.742,.158,.121,.046)
  orb(face,0xff5569,0,-.317,-.764,.104,.05,.024)
  box(face,vanilla,.044,-.19,-.791,.059,.061,.019)
 }else if(id===1){
  pipe(face,ink,[[-.209,-.171,-.75],[-.145,-.232,-.761],[.005,-.253,-.759],[.148,-.206,-.75]],.024,14)
  cyl(face,vanilla,-.127,-.281,-.76,.041,.117,0,10)
 }else if(id===2){
  orb(face,0x491336,0,-.28,-.746,.164,.125,.051)
  orb(face,shiny(punch),.045,-.39,-.785,.111,.145,.05).rotation.z=.28
  pipe(face,0xb60f47,[[.022,-.333,-.835],[.043,-.402,-.838],[.057,-.445,-.831]],.009,6)
 }else{
  orb(face,0x421332,0,-.26,-.742,.16,.104,.044)
  orb(face,0xff7070,0,-.306,-.776,.10,.045,.027)
  for(const d of [-1,1]){
   pipe(face,ink,[[d*.499,.225,-.631],[d*.563,.263,-.615],[d*.585,.301,-.605]],.021,8)
  }
 }
 // Fruit crowns give a distinct silhouette from the chase camera too.
 const crown=group(head,0,h*.9,0);crown.name='leaf'
 if(id===4){
  // Nubbs kept his boater and waxed whiskers when he retired from the stage.
  for(const d of [-1,1]){
   orb(face,mat,d*.59,.28,.21,.38,.38,.41)
   orb(face,mat,d*.36,-.35,.49,.33,.31,.38)
   const tip=orb(face,0x522233,d*.21,-.19,-.803,.258,.108,.107)
   tip.rotation.z=d*.31
   pipe(face,0x522233,[[d*.14,-.18,-.83],[d*.38,-.16,-.81],[d*.47,-.071,-.762],[d*.45,-.03,-.74]],.048)
  }
  orb(face,shiny(t.skin),0,-.106,-.809,.132,.102,.136)
  cyl(crown,0xe89c41,0,-.012,0,.83,.079,.81,32)
  cyl(crown,0xffdb75,0,.135,0,.577,.31,.59,32)
  cyl(crown,light(punch),0,.085,0,.591,.128,.595,32)
  ring(crown,vanilla,0,.288,0,.54,.026).rotation.x=PI/2
  ring(crown,vanilla,0,.002,0,.814,.036).rotation.x=PI/2
 }else if(id===5){
  for(const d of [-1,1]){
   pipe(crown,0x296431,[[d*.53,-.42,0],[d*.31,.11,0],[0,.37,0]],.061)
   const l=orb(crown,shiny(d<0?t.leaf:0x158e5f),d*.32,.37,0,.41,.13,.23)
   l.rotation.z=d*.23
  }
 }else{
 cyl(crown,0x57344d,0,.115,0,.057,.3,.101).rotation.z=.22
 for(let j=0;j<([2,5,1,7][id]??2);j++){
  const l=group(crown,0,.085,0);l.rotation.y=id===0?j*PI+.17:j*2.39
  l.rotation.z=j%2?.97:.47
  orb(l,shiny(j%2?t.leaf:0x10c868),.33,0,0,.457,.112,.209)
  bar(l,0x86e744,V(0,.068,0),V(.7,.11,0),.026,.009)
 }
 }
 finish(crown)
 if(id===1)for(let i=0;i<6;i++)orb(face,mat,.47*sin(i*PI/3),.47,.46*cos(i*PI/3),.33,.32,.3)
 if(id===3)for(let i=0;i<13;i++)orb(face,vanilla,.66*sin(i*3),sin(i)*.35,.76*cos(i*3),.03,.073,.04)
 // Over-ear race radio with a cream band.
 pipe(face,ink,[[-.84,.01,.03],[-.65,.43,.43],[0,.497,.569],[.65,.43,.43],[.84,.01,.03]],.092)
 pipe(face,shiny(t.trim),[[-.84,.04,.04],[-.67,.47,.47],[0,.525,.61],[.67,.47,.47],[.84,.04,.04]],.051)
 for(let d of [-1,1]){
  orb(face,ink,d*.86,0,0,.158,.342,.342)
  cyl(face,shell(t.paint),d*.96,0,0,.286,.147).rotation.z=PI/2
  ring(face,brightwork,d*1.033,0,0,.253,.03).rotation.y=PI/2
  orb(face,shiny(t.trim),d*1.045,0,0,.042,.151,.152)
  for(let j=0;j<3;j++)orb(face,t.shade,d*(.25+.085*j),.085+.08*sin(j*4),.757-j*.041,.033)
  const side=d===-1?arm:body
  pipe(side,t.skin,[[d*.35,.49,0],[d*.63,.36,-.23],[d*.44,.54,-.66]],.116)
  orb(side,shiny(vanilla),d*.42,.54,-.69,.176,.178,.16)
 }
 ring(body,ink,0,.47,-.71,.404,.051).rotation.x=.67
 bar(body,darkChrome,V(0,.47,-.71),V(0,.01,-1.22),.06)
 finish(face)
 let jo,otherEyes
 if(id===5){
  const mo=group(head,-.515,-.01,-.16)
  mo.add(face,eyes)
  mo.scale.setScalar(.66)
  mo.rotation.z=.14
  jo=mo.clone();head.add(jo)
  jo.position.set(.515,.04,.16);jo.rotation.z=-.12
  otherEyes=jo.getObjectByName('eyes')
  jo.rotation.y=PI
 }
 // Bake the torso without the moving head.
 body.remove(head);finish(body);body.add(head)
 finish(arm);body.add(arm)
 const wave=group(body,-.36,.5,0)
 wave.name='wave';wave.visible=false
 pipe(wave,t.skin,[[0,0,0],[-.67,.08,-.32],[-.99,.43,-.24],[-1.02,1.09,-.17]],.119)
 cyl(wave,shiny(t.trim),-1.02,1.03,-.17,.169,.16,.15)
 orb(wave,shiny(vanilla),-1.02,1.29,-.17,.27,.25,.19)
 for(let j=-1;j<2;j++){
  const h=j?.174:.23
  orb(wave,shiny(vanilla),-1.02+j*.166,1.45+h*.2,-.18,.107,h,.131).rotation.z=-j*.24
 }
 orb(wave,shiny(vanilla),-.79,1.31,-.23,.126,.184,.146).rotation.z=-.66
 finish(wave)
 return {head,grip:arm,wave,eyes,leaf:crown,jo,otherEyes}
}

// poseTime follows the finish camera during playback. Do not advance physics here.
function poseDriver(k,p,dt,title,waving,poseTime,kick){
 if(k.toon)return poseToon(k,p,dt,title,poseTime,kick)
 k.head.rotation.z=.057*sin(poseTime*2+p.i)+p.turn*.135
 p.anim=ease(p.anim,p.air>.06||state==='won'?1:0,dt*11)
 k.head.rotation.y=mix(title?.4+.14*sin(poseTime*1.55):-p.turn*.41, state==='won'?.65+sin(poseTime*6)*.27:PI-.22,p.anim)
 k.grip.visible=!waving;k.wave.visible=waving
 if(waving){
  k.wave.rotation.z=-.064+.108*sin(poseTime*13)
  k.wave.rotation.x=.1*sin(poseTime*9)
 }
 const blink=clamp(1-abs(mod(poseTime+p.id*.19,3.8)-2.87)*11)
 const squish=p.spin?.18*sin(PI*p.spin/.4):p.land?.14*sin(p.land/.21*PI):-.046*kick
 k.eyes.scale.y=max(.095,1-blink*.96)
 if(k.jo){
  k.otherEyes.scale.y=max(.095,1-clamp(1-abs(mod(poseTime,3.8)-1.4)*12))
  k.jo.rotation.y=PI+(title?-1.98+.27*sin(poseTime*2):.28*sin(poseTime*2.7))-p.turn*.22
  k.jo.position.y=.044+.049*sin(poseTime*7)
 }
 k.head.scale.set(1+squish*.48,1-squish,1+squish*.48)
 k.leaf.rotation.z=.055*sin(poseTime*4.2+p.i)+.22*p.slide+.42*sin(poseTime*14)*p.bump
 k.leaf.rotation.x=.16*(p.v/55)+.15*sin(poseTime*19)*clamp(p.v/51)+.38*kick
 k.head.position.y=1.34+.035*sin(poseTime*3+p.i)+.021*sin(p.meters*1.3)-.19*sin(p.land/.21*PI)
}
