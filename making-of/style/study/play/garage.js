const roster=[
 {name:'Pip',skin:0xff8708,shade:0xff5716,paint:0xff3151,trim:gold,leaf:0x74d225},
 {name:'Bram',skin:0x9162ff,shade:0x5422a6,paint:0x7643ff,trim:0x1af6e0,leaf:0x4af5c3},
 {name:'Zing',skin:0x99ec14,shade:0x308315,paint:0x00d7aa,trim:0xffed39,leaf:0xff9a0a},
 {name:'Lulu',skin:0xfa417f,shade:0xbb115c,paint:0x128aff,trim:0xff4c8e,leaf:0x37e49c},
 {name:'Nubbs',skin:0xe0ab62,shade:0xb47832,paint:0xffa31a,trim:0xe8402f,leaf:0x9fd35a},
 {name:'Mo & Jo',skin:0xc4102f,shade:0x8c0826,paint:0xfff0d2,trim:0xd3123c,leaf:0x8ad653}
]
const models=['Pop Rocket','Chunk GT']
const chrome=paint(0xe4efff,'chrome'),darkChrome=paint(0x53668b,'chrome'),alloy=c=>paint(c,'coat'),rubber=paint(0x191733,'rubber')
const env=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const wetEnv=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
function captureBay(){
 const wetProbe=new T.CubeCamera(.2,580,wetEnv)
 wetProbe.position.copy(track(isFinite(diveIn)?(diveIn+diveOut)*.5:jumpS,0,1.9).p);sky.position.copy(wetProbe.position)
 atmosphere(wetProbe);wetProbe.update(renderer,scene)

 const probe=new T.CubeCamera(.2,580,env)
 probe.position.copy(track(-13,0,1.8).p)
 sky.position.copy(probe.position)
 atmosphere(probe);probe.update(renderer,scene)
}
// Bake the paint and chrome separately, sharing a local capture of the circuit.
// Add a hard clearcoat glint and a softer band around the silhouette.
function finish(g){
 bake(g,true)
 for(let m of g.children){
  if(m.material.shininess!==72)continue
  if(m.material.name==='coat'||m.material.name==='chrome'){
   const metal=m.material.name==='chrome'
   m.material=new T.ShaderMaterial({
    uniforms:{bay:{value:env.texture},deep:{value:wetEnv.texture},metal:{value:metal?1:0}},
    vertexColors:true,
    vertexShader:`
    varying vec3 P,N,tint;
    void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;tint=color;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`
    uniform samplerCube bay,deep;uniform float metal;
    varying vec3 P,N,tint;
    void main(){
     vec3 n=normalize(N),v=normalize(cameraPosition-P),r=reflect(-v,n);
     vec3 sky=mix(textureCube(bay,r,1.3).rgb,textureCube(deep,r,1.0).rgb,smoothstep(1.,8.,-P.y));
     float f=pow(1.-clamp(dot(n,v),0.,1.),3.);
     float key=max(0.,dot(n,normalize(vec3(-.6,.9,.42))));
     float spec=pow(max(0.,dot(r,normalize(vec3(-.6,.8,.42)))),68.);
     float streak=smoothstep(.935,.995,cos((r.y+r.x*.19)*11.))*smoothstep(-.4,.05,r.y);
     vec3 base=tint*(.24+.32*n.y+.7*key+.52*sky)+sky*(.14+f*.42);
     vec3 silver=tint*(.08+sky*1.22+vec3(.01,.02,.08)*n.y);
     vec3 col=mix(base,silver,metal)+spec*1.5+streak*(.32+.34*f)+f*.24;
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
   })
  }
 }
 return g
}
chrome.name=darkChrome.name='chrome'
function shell(c){const m=alloy(c);m.name='coat';return m}
function wheelTemplate(theme,fat){
 const tire=group(),r=fat?.58:.51,w=fat?.73:.62
 // Rounded tyre shoulder, recessed dish and polished bead.
 const path=[[.31,-.5],[.445,-.5],[.49,-.43],[.51,-.31],[.51,.31],[.49,.43],[.445,.5],[.31,.5],[.31,-.5]]
 mesh(tire,new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x*r/.51,y*w)),32),rubber).rotation.z=-PI/2
 for(let d of [-1,1]){
  ring(tire,ink,d*w*.26,0,0,r*.988,.012).rotation.y=PI/2
  ring(tire,shell(theme.trim),d*w*.505,0,0,r*.8,.014).rotation.y=PI/2
 }
 const x=w*.5
 cyl(tire,darkChrome,0,0,0,r*.65,w,r*.65,32).rotation.z=PI/2
 ring(tire,chrome,x,0,0,r*.64,.049).rotation.y=PI/2
 cyl(tire,chrome,x+.05,0,0,.135,.13).rotation.z=PI/2
 cyl(tire,shell(theme.paint),x+.124,0,0,.091,.04,.091,6).rotation.z=PI/2
 for(let i=0;i<6;i++){
  const a=i*PI/3
  bar(tire,chrome,V(x+.05,0,0),V(x,r*.6*sin(a),r*.6*cos(a)),.05,.072,6)
 }
 return finish(tire)
}
function driver(parent,id,fat){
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
  eye.scale.y=[1,.872,1.04,.98][id]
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
  brow.rotation.z=d*[.29,.49,-.13,.22][id]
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
 for(let j=0;j<[2,5,1,7][id];j++){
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
 return head
}
// Tapered, two-tone exhaust. The bright core faces the viewer even in a slide.
const jetPaint=new T.ShaderMaterial({
 vertexShader:`
 varying float tail,front;
 void main(){
  tail=position.z*.5+.5;
  front=(normalMatrix*normal).z;
  vec3 p=position*vec3(1.-tail*.56,1.-tail*.56,1.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 varying float tail,front;
 void main(){
  float core=smoothstep(.35,.68,front-.36*tail);
  vec3 rim=mix(vec3(.12,.98,1.),vec3(.04,.44,1.),tail);
  gl_FragColor=vec4(mix(rim,vec3(1.,.998,.84),core),1.);
 }`
})
function buildKart(id,fat){
 const t=roster[id],rig=group(),body=group(rig),can=group(body),color=shell(t.paint),accent=shell(t.trim)
 const r=fat?.58:.51,axle=fat?1.18:1.04
 if(fat)body.position.y=.07
 box(can,darkChrome,0,.37,0,1.75,.28,2.95)
 orb(can,color,0,.71,0,1.12,.599,1.485)
 orb(can,rubber,0,1.11,0,.73,.265,.92)
 // Rolled can rims and polished pull tab.
 for(let d of [-1,1]){
  cyl(can,color,0,.727,.96*d,.738,1.177,.738,36).rotation.x=PI/2
  ring(can,chrome,0,.727,d*1.557,.691,.068)
  ring(can,accent,0,.727,d*1.405,.737,.049)
  ring(can,light(vanilla),0,.727,d*1.31,.733,.02)
  cyl(can,d<0?color:chrome,0,.727,d*1.558,.646,.055,.646,40).rotation.x=PI/2
 }
 ring(can,darkChrome,0,.727,1.593,.542,.021)
 orb(can,ink,0,.57,1.607,.25,.19,.041)
 const tab=group(body,0,.682,1.665)
 ring(tab,chrome,0,.193,0,.155,.066).scale.y=1.29
 finish(tab)
 const dial=ring(body,light(ice).clone(),0,.727,1.625,.525,.035,56)
 // The stock torus is indexed by tube ring. Sort along the circumference
 // so drawing a percentage lights a continuous part of the dial.
 const indices=dial.geometry.index.array,reordered=[]
 for(let j=0;j<56;j++)for(let i=0;i<8;i++){
  const start=(i*56+j)*6
  reordered.push(...indices.subarray(start,start+6))
 }
 dial.geometry.setIndex(reordered);dial.rotation.z=PI*.5
 const lamps=group(body)
 for(const d of [-1,1]){
  orb(lamps,light(0xff1741),d*.817,.78,1.86,.187,.187,.043)
  ring(lamps,light(0xff99a6),d*.817,.78,1.898,.13,.033,24)
 }
 bake(lamps)
 box(can,chrome,0,.682,1.662,.225,.161,.067)
 orb(can,darkChrome,0,.68,1.706,.055,.055,.03)
 // Twin syrup jets with white-hot centers.
 for(let d of [-1,1]){
  const x=d*.817
  pipe(can,chrome,[[x,.78,1.71],[x,.78,1.28],[x,.34,.83],[x,.36,.15]],.16)
  cyl(can,darkChrome,x,.78,1.58,.223,.48,.172).rotation.x=PI/2
  ring(can,chrome,x,.78,1.82,.198,.039)
  orb(can,light(punch),x,.78,1.824,.158,.158,.018)
  orb(can,light(gold),x,.78,1.84,.092,.092,.018)
  orb(can,color,d*.872,.672,-.06,.259,.377,1.26)
  pipe(can,chrome,[[d*1.01,.36,.8],[d*1.12,.38,.4],[d*1.12,.38,-.45],[d*1.012,.36,-.9]],.082)
  orb(can,darkChrome,d*.707,.78,-1.44,.285,.248,.291)
  orb(can,light(vanilla),d*.707,.78,-1.62,.224,.19,.14)
  ring(can,chrome,d*.707,.78,-1.668,.208,.042)
  pipe(can,chrome,[[d*.75,.47,-1.66],[d*1.22,.42,-1.72],[d*1.235,.35,-1.83],[d*1.16,.33,-1.87]],.091,9)
  orb(can,accent,d*1.168,.369,-1.782,.116,.085,.12)
  if(fat){
   bar(can,darkChrome,V(d*.68,.83,1.16),V(d*.81,1.49,1.4),.079)
   box(can,accent,d*1.28,1.49,1.395,.077,.32,.59)
   orb(can,color,d*axle,1,-1.08,.488,.183,.706)
  }
 }
 if(fat)box(can,color,0,1.47,1.4,2.53,.132,.529)
 pipe(can,chrome,[[-1.16,.33,-1.87],[-.66,.295,-1.96],[0,.294,-1.982],[.66,.295,-1.96],[1.16,.33,-1.87]],.084)
 ring(can,chrome,0,.79,-1.615,.419,.03)
 const badge=texture(256,256,(c,w,h)=>{
  c.fillStyle='#fff7e2';c.beginPath();c.arc(128,128,128,0,TAU);c.fill()
  c.fillStyle='#1b1740';c.font='172px Lilita';c.textAlign='center';c.transform(1,0,-.14,1,0,0);c.fillText(['07','23','45','99','11','22'][id],152,185)
 })
 panel(can,print(badge,{transparent:true}),0,.79,-1.62,.787,.787).rotation.y=PI
 finish(can)
 const head=driver(body,id,fat),wheels=[],jets=[],template=wheelTemplate(t,fat)
 for(let d of [-1,1]){
  for(let q of [-1,1]){
   const fork=group(rig,d*axle,r,q*1.055),wheel=template.clone()
   fork.rotation.y=d<0?PI:0;fork.add(wheel);wheels.push({wheel,fork,d,q})
   shadow(rig,d*axle,.047,q*1.055,1.27,1.75)
  }
  let jet=group(body,d*.817,.78,1.86)
  orb(jet,jetPaint,0,0,.53,.253,.253,.87)
  jets.push(jet)
 }
 const wings=[]
 for(const d of [-1,1]){
  const wing=group(body,.55*d,.96,0)
  const sail=group(wing)
  // The label unrolls between two lengths of foil.
  for(let i=0;i<8;i++){
   const u=i/8,v=(i+1)/8
   const section=box(sail,i===6?accent:i%4===0?chrome:color,d*(u+.0625)*3,.1*u,.52*u,.4,.077,1.43-u*.73)
   section.rotation.y=-d*.12
   bar(sail,chrome,V(d*u*3,u*.1,-.71+u*.88),V(d*v*3,v*.1,-.71+v*.88),.064)
   bar(sail,i%2?light(vanilla):light(t.trim),V(d*u*3,u*.1,.71+u*.16),V(d*v*3,v*.1,.71+v*.16),.068)
  }
  orb(sail,accent,d*3,.22,.52,.11,.41,.42)
  finish(sail);wings.push({wing,d})
 }
 const levels=[]
 rig.traverse(m=>{
  if(distanceMesh.has(m.geometry))levels.push([m,m.geometry,distanceMesh.get(m.geometry)])
 })
 let low=false
 const detail=far=>{
  if(far===low)return
  low=far
  for(const set of levels)set[0].geometry=set[far?2:1]
 }
 return {rig,body,head,wheels,jets,wings,dial,tab,lamps,detail,
  wave:rig.getObjectByName('wave'),grip:rig.getObjectByName('grip'),
  eyes:head.getObjectByName('eyes'),leaf:head.getObjectByName('leaf'),toon:body.userData.toon}
}

let prize,confetti
function buildPodium(){
 prize=group(scene);prize.scale.setScalar(.91)
 shadow(prize,0,.065,0,2.1,2.15)
 const cup=group(prize),brass=shell(0xffbf22),shine=light(0xffed84)
 cyl(cup,ink,0,.2,0,.47,.29,.58)
 cyl(cup,brass,0,.13,0,.58,.103,.58)
 cyl(cup,brass,0,.42,0,.39,.2,.26)
 cyl(cup,brass,0,.68,0,.15,.55,.18)
 orb(cup,brass,0,1.03,0,.53,.42,.53)
 cyl(cup,brass,0,1.36,0,.57,.6,.532)
 cyl(cup,shine,0,1.68,0,.55,.047)
 ring(cup,brass,0,1.67,0,.57,.072).rotation.x=PI/2
 for(let d of [-1,1]){
  pipe(cup,brass,[[d*.45,1.6,0],[d*.86,1.57,0],[d*.775,1.23,0],[d*.45,1.09,0]],.097)
 }
 cyl(cup,punch,0,1.31,-.546,.243,.059).rotation.x=PI/2
 ring(cup,shine,0,1.31,-.583,.243,.029)
 cyl(cup,shine,0,1.31,-.588,.129,.19,0,3).rotation.x=PI/2
 for(let i=0;i<8;i++)orb(cup,shiny(0xffeaaa),cos(i*2.39)*.3,1.66+.11*sin(i*3),sin(i*2.39)*.3,.17)
 const tab=group(cup,0,1.997,0);tab.rotation.z=.33
 ring(tab,brass,0,.13,0,.195,.065).scale.y=1.44
 box(tab,brass,0,-.17,0,.26,.23,.09)
 finish(cup);prize.visible=false
 confetti=new T.InstancedMesh(unitBox,new T.MeshBasicMaterial(),96)
 for(let i=0;i<confetti.count;i++)confetti.setColorAt(i,C([gold,punch,ice,vanilla,0x9592ff][i%5]))
 confetti.frustumCulled=false;confetti.visible=false;scene.add(confetti)
}
function animatePodium(){
 const show=state==='won'||state==='over'
 world.userData.gantry.visible=!show
 prize.visible=show&&cup&&heat===2
 if(prize.visible){
  const spot=track(lengthM+1.23,2.32)
  prize.position.copy(spot.p);prize.quaternion.copy(spot.q);prize.rotateY(.41)
 }
 confetti.visible=state==='won'
 if(!confetti.visible)return
 const basis=track(cars[hero].s)
 confetti.position.copy(basis.p);confetti.quaternion.copy(basis.q)
 const t=clock
 for(let i=0;i<confetti.count;i++){
  const phase=mod(i*.163+t*(.24+.12*sin(37*i)),1)
  dummy.position.set(6*sin(67*i)+.57*sin(6*t+i),8-9*phase,2+mod(i*2.64,6))
  dummy.rotation.set(4.5*t+i,9*t+i*3,t*2+i)
  dummy.scale.set(.088,.185,.021);dummy.updateMatrix()
  confetti.setMatrixAt(i,dummy.matrix)
 }
 confetti.instanceMatrix.needsUpdate=true
 dummy.quaternion.identity()
}
