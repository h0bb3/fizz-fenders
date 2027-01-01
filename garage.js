// Not `chrome`: Samsung Internet keeps a name of its own there that no script may declare over,
// so this whole file was refused and no phone with that browser got past «Loading…».
const brightwork=paint(0xe4efff,'chrome'),darkChrome=paint(0x53668b,'chrome'),alloy=c=>paint(c,'coat'),rubber=paint(0x191733,'rubber')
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
    uniforms:{bay:{value:env.texture},deep:{value:wetEnv.texture},metal:{value:metal?1:0},still:{value:0}},
    vertexColors:true,
    vertexShader:`
    varying vec3 P,N,tint;
    void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;tint=color;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`
    uniform samplerCube bay,deep;uniform float metal,still;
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
     if(still>.5){
      float exposure=dot(col,vec3(.25,.65,.1));
      col=vec3(.045,.018,.009)+exposure*vec3(1.34,.92,.46);
     }
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
   })
  }
 }
 return g
}
brightwork.name=darkChrome.name='chrome'
// One extra draw puts the driver's pen line round a finished body. The chrome stays as it is.
// It keeps the coarser cut at every distance and never gets thinner than a pixel.
const pen=new T.ShaderMaterial({side:T.BackSide,fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),tall:{value:900}},
 vertexShader:`
 uniform float tall;
 #include <fog_pars_vertex>
 void main(){
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  float px=-mvPosition.z*2./(projectionMatrix[1][1]*tall);
  mvPosition.xyz+=normalize(normalMatrix*normal)*clamp(.026,1.1*px,6.*px);mvPosition.z-=.012;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }`,
 fragmentShader:`
 #include <fog_pars_fragment>
 void main(){
  gl_FragColor=vec4(.011,.005,.016,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`
})
// Every driver's body has the same shape, so each vehicle needs one line.
const paper=new T.Vector4(),penLines=new Map()
function penLine(g,vehicle){
 if(!penLines.has(vehicle))penLines.set(vehicle,traceBody(g))
 mesh(g,penLines.get(vehicle),pen).onBeforeRender=r=>{r.getCurrentViewport(paper);pen.uniforms.tall.value=paper.w;pen.uniformsNeedUpdate=true}
}
function traceBody(g){
 const p=[],n=[],idx=[]
 for(const {geometry,material} of g.children){
  if(material.map)continue
  const geo=distanceMesh.get(geometry)??geometry,base=p.length/3
  for(const v of geo.attributes.position.array)p.push(v)
  for(const v of geo.attributes.normal.array)n.push(v)
  for(const i of geo.index.array)idx.push(base+i)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));geo.setIndex(idx)
 return geo
}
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
 ring(tire,brightwork,x,0,0,r*.64,.049).rotation.y=PI/2
 cyl(tire,brightwork,x+.05,0,0,.135,.13).rotation.z=PI/2
 cyl(tire,shell(theme.paint),x+.124,0,0,.091,.04,.091,6).rotation.z=PI/2
 for(let i=0;i<6;i++){
  const a=i*PI/3
  bar(tire,brightwork,V(x+.05,0,0),V(x,r*.6*sin(a),r*.6*cos(a)),.05,.072,6)
 }
 return finish(tire)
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
function buildKart(id,vehicle){
 const fat=vehicle.heavy,dart=vehicle.dart
 const t=roster[id],rig=group(),body=group(rig),can=group(body),color=shell(t.paint),accent=shell(t.trim)
 const r=fat?.58:.51,axle=fat?1.18:1.04
 if(fat)body.position.y=.07
 if(dart){
  // A bottle-shaped monocoque. The front cap is the nose, with two raked fins aft.
  const path=[[.03,-2.16],[.27,-2.16],[.31,-2.03],[.36,-1.62],[.83,-.96],[.91,-.6],[.91,.54],[.74,1.43],[.69,1.55],[.01,1.55]]
  const bottle=mesh(can,new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),28),color,0,.72,0)
  bottle.rotation.x=PI/2;bottle.scale.z=.78
  for(const d of [-1,1]){
   const fin=group(can,.77*d,.87,1.15)
   fin.rotation.z=-.34*d;fin.rotation.x=.38
   orb(fin,accent,0,.21,0,.124,.77,.41)
   orb(fin,brightwork,0,.34,-.24,.088,.7,.144)
   orb(fin,light(vanilla),0,.44,.17,.13,.33,.118)
   pipe(can,brightwork,[[d*.21,.48,-2.14],[d*.71,.4,-1.55],[d*.92,.42,-.75],[d*.94,.47,.86]],.085,12)
   orb(can,accent,d*.76,.69,-.16,.22,.21,1.16)
  }
  cyl(can,accent,0,.72,-2.15,.38,.21,.38,16).rotation.x=PI/2
  ring(can,brightwork,0,.72,-2.25,.36,.065)
  ring(can,brightwork,0,.72,1.55,.647,.072)
  ring(can,accent,0,.72,1.49,.707,.069)
  cyl(can,brightwork,0,.72,1.56,.61,.09,.61,32).rotation.x=PI/2
  orb(can,rubber,0,1.12,0,.68,.26,.88)
 }else{
 box(can,darkChrome,0,.37,0,1.75,.28,2.95)
 orb(can,color,0,.71,0,1.12,.599,1.485)
 orb(can,rubber,0,1.11,0,.73,.265,.92)
 // Rolled can rims and polished pull tab.
 for(let d of [-1,1]){
  cyl(can,color,0,.727,.96*d,.738,1.177,.738,36).rotation.x=PI/2
  ring(can,brightwork,0,.727,d*1.557,.691,.068)
  ring(can,accent,0,.727,d*1.405,.737,.049)
  ring(can,light(vanilla),0,.727,d*1.31,.733,.02)
  cyl(can,d<0?color:brightwork,0,.727,d*1.558,.646,.055,.646,40).rotation.x=PI/2
 }
 }
 ring(can,darkChrome,0,.727,1.593,.542,.021)
 orb(can,ink,0,.57,1.607,.25,.19,.041)
 const tab=group(body,0,.682,1.665)
 ring(tab,brightwork,0,.193,0,.155,.066).scale.y=1.29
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
 box(can,brightwork,0,.682,1.662,.225,.161,.067)
 orb(can,darkChrome,0,.68,1.706,.055,.055,.03)
 // Twin syrup jets with white-hot centers.
 for(let d of [-1,1]){
  const x=d*.817
  pipe(can,brightwork,[[x,.78,1.71],[x,.78,1.28],[x,.34,.83],[x,.36,.15]],.16)
  cyl(can,darkChrome,x,.78,1.58,.223,.48,.172).rotation.x=PI/2
  ring(can,brightwork,x,.78,1.82,.198,.039)
  orb(can,light(punch),x,.78,1.824,.158,.158,.018)
  orb(can,light(gold),x,.78,1.84,.092,.092,.018)
  if(!dart)orb(can,color,d*.872,.672,-.06,.259,.377,1.26)
  pipe(can,brightwork,[[d*1.01,.36,.8],[d*1.12,.38,.4],[d*1.12,.38,-.45],[d*1.012,.36,-.9]],.082)
  orb(can,darkChrome,d*.707,.78,-1.44,.285,.248,.291)
  orb(can,light(vanilla),d*.707,.78,-1.62,.224,.19,.14)
  ring(can,brightwork,d*.707,.78,-1.668,.208,.042)
  if(!dart)pipe(can,brightwork,[[d*.75,.47,-1.66],[d*1.22,.42,-1.72],[d*1.235,.35,-1.83],[d*1.16,.33,-1.87]],.091,9)
  if(!dart)orb(can,accent,d*1.168,.369,-1.782,.116,.085,.12)
  if(fat){
   bar(can,darkChrome,V(d*.68,.83,1.16),V(d*.81,1.49,1.4),.079)
   box(can,accent,d*1.28,1.49,1.395,.077,.32,.59)
   orb(can,color,d*axle,1,-1.08,.488,.183,.706)
  }
 }
 if(fat)box(can,color,0,1.47,1.4,2.53,.132,.529)
 if(!dart)pipe(can,brightwork,[[-1.16,.33,-1.87],[-.66,.295,-1.96],[0,.294,-1.982],[.66,.295,-1.96],[1.16,.33,-1.87]],.084)
 const nose=dart?-2.29:-1.62
 ring(can,brightwork,0,.79,nose,.419,.03)
 const badge=texture(256,256,(c,w,h)=>{
  c.fillStyle='#fff7e2';c.beginPath();c.arc(128,128,128,0,TAU);c.fill()
  c.fillStyle='#1b1740';c.font='172px Lilita';c.textAlign='center';c.transform(1,0,-.14,1,0,0);c.fillText(t.number,152,185)
 })
 panel(can,print(badge,{transparent:true}),0,.79,nose-.006,.787,.787).rotation.y=PI
 finish(can)
 if(kartLine)penLine(can,vehicle)
 const pilot=buildDriver(body,id,vehicle),wheels=[],jets=[],template=wheelTemplate(t,fat)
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
   const section=box(sail,i===6?accent:i%4===0?brightwork:color,d*(u+.0625)*3,.1*u,.52*u,.4,.077,1.43-u*.73)
   section.rotation.y=-d*.12
   bar(sail,brightwork,V(d*u*3,u*.1,-.71+u*.88),V(d*v*3,v*.1,-.71+v*.88),.064)
   bar(sail,i%2?light(vanilla):light(t.trim),V(d*u*3,u*.1,.71+u*.16),V(d*v*3,v*.1,.71+v*.16),.068)
  }
  orb(sail,accent,d*3,.22,.52,.11,.41,.42)
  finish(sail);wings.push({wing,d})
 }
 const levels=[]
 rig.traverse(m=>{
  if(distanceMesh.has(m.geometry))levels.push([m,m.geometry,distanceMesh.get(m.geometry)])
 })
 // Separate the moving exhaust and wings from the shell so the distant
 // silhouette can share their animation. All cameras see the same pose.
 const live=group(rig)
 live.position.copy(body.position)
 // Do not bake the ink character into the chassis. Its face and limbs
 // depend on its own shader and the springs of this particular driver.
 if(pilot.toon)live.add(pilot.toon.group.parent)
 for(const j of jets)live.add(j)
 for(const {wing} of wings)live.add(wing)
 const show=rig.children.filter(o=>o!==live)
 dial.visible=lamps.visible=false
 const farRig=compactKart(show)
 rig.add(farRig);farRig.visible=false
 let low=false,compact=false
 const detail=(far,useCompact=false)=>{
  if(compact!==useCompact){
   compact=useCompact
   farRig.visible=compact
   for(const g of show)g.visible=!compact
  }
  if(far===low)return
  low=far
  for(const set of levels)set[0].geometry=set[far?2:1]
 }
 // Both levels of detail share the kart's film tint. Other seats
 // keep full colour, even when they use the same vehicle model.
 const still={value:0}
 rig.traverse(m=>{if(m.material?.uniforms?.metal)m.material.uniforms.still=still})
 return {rig,body,live,still,pilot,wheels,jets,wings,dial,tab,lamps,detail}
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
 prize.visible=show&&cup&&heat===cupIds.length-1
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
