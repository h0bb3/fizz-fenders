// The driver lives under the suspended body. Forward is -Z.
// Only head, grip and wave are read by portraits or ghost playback.
function buildDriver(parent,id,vehicle){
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
 cyl(crown,0x57344d,0,.115,0,.057,.3,.101).rotation.z=.22
 for(let j=0;j<([2,5,1,7][id]??2);j++){
  const l=group(crown,0,.085,0);l.rotation.y=id===0?j*PI+.17:j*2.39
  l.rotation.z=j%2?.97:.47
  orb(l,shiny(j%2?t.leaf:0x10c868),.33,0,0,.457,.112,.209)
  bar(l,0x86e744,V(0,.068,0),V(.7,.11,0),.026,.009)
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
  ring(face,chrome,d*1.033,0,0,.253,.03).rotation.y=PI/2
  orb(face,shiny(t.trim),d*1.045,0,0,.042,.151,.152)
  for(let j=0;j<3;j++)orb(face,t.shade,d*(.25+.085*j),.085+.08*sin(j*4),.757-j*.041,.033)
  const side=d===-1?arm:body
  pipe(side,t.skin,[[d*.35,.49,0],[d*.63,.36,-.23],[d*.44,.54,-.66]],.116)
  orb(side,shiny(vanilla),d*.42,.54,-.69,.176,.178,.16)
 }
 ring(body,ink,0,.47,-.71,.404,.051).rotation.x=.67
 bar(body,darkChrome,V(0,.47,-.71),V(0,.01,-1.22),.06)
 finish(face)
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
 return {head,grip:arm,wave,eyes,leaf:crown}
}

// poseTime follows the finish camera during playback. Do not advance physics here.
function poseDriver(k,p,dt,title,waving,poseTime,kick){
 k.head.rotation.z=.057*sin(poseTime*2+p.i)+p.turn*.135
 p.anim=ease(p.anim,p.air>.06||state==='won'?1:0,dt*11)
 k.head.rotation.y=mix(title?.4+.14*sin(poseTime*1.55):-p.turn*.41, state==='won'?.65+sin(poseTime*6)*.27:PI-.22,p.anim)
 k.grip.visible=!waving;k.wave.visible=waving
 if(waving){
  k.wave.rotation.z=-.064+.108*sin(poseTime*13)
  k.wave.rotation.x=.1*sin(poseTime*9)
 }
 const blink=clamp(1-abs(mod(poseTime+p.id*.19,3.8)-2.87)*11)
 const squish=p.spin?.18*sin(PI*p.spin/.68):p.land?.14*sin(p.land/.21*PI):-.046*kick
 k.eyes.scale.y=max(.095,1-blink*.96)
 k.head.scale.set(1+squish*.48,1-squish,1+squish*.48)
 k.leaf.rotation.z=.055*sin(poseTime*4.2+p.i)+.22*p.slide+.42*sin(poseTime*14)*p.bump
 k.leaf.rotation.x=.16*(p.v/55)+.15*sin(poseTime*19)*clamp(p.v/51)+.38*kick
 k.head.position.y=1.34+.035*sin(poseTime*3+p.i)+.021*sin(p.meters*1.3)-.19*sin(p.land/.21*PI)
}
