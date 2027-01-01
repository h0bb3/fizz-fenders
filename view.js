const fleet=[],pool=[],portraits=[]
let wakesMesh,fxMesh,views=1
// A phone that shows one driver alone: the seat it follows, or -1 for the shared screen, where
// view n belongs to seat n. Cameras, HUDs and everything else stay indexed by seat.
let ownSeat=-1,laidFor=-1
const viewSeat=n=>ownSeat<0?n:ownSeat
const huds=[],cams=[camera,camera.clone(),camera.clone(),camera.clone()]
// Render the exact driver meshes for the position indicators. One readback
// at garage load keeps all the little portraits off the game render loop.
function teamPhoto(){
 const level=new T.Scene(),lens=new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,8)
 const size=140,target=new T.WebGLRenderTarget(size*roster.length,size,{samples:4})
 target.texture.colorSpace=T.SRGBColorSpace
 const pixels=new Uint8Array(size*size*4*roster.length)
 const headlight=new T.DirectionalLight(0xffefd6,1.95)
 headlight.position.set(-4,6,-5)
 level.add(headlight,new T.HemisphereLight(0xfffaff,0xffd0fe,2))
 lens.position.set(-.48,.21,-3.3);lens.lookAt(0,0,0)
 const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
 renderer.setClearColor(0,0)
 target.scissorTest=true
 for(let i=0;i<roster.length;i++){
  const face=fleet[i][0].pilot.head.clone()
  face.position.set(0,-.26,0);level.add(face)
  target.scissor.set(i*size,0,size,size);target.viewport.copy(target.scissor)
  renderer.setRenderTarget(target);renderer.render(level,lens)
  level.remove(face)
 }
 renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha)
 renderer.readRenderTargetPixels(target,0,0,size*roster.length,size,pixels)
 for(let i=0;i<roster.length;i++){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=canvas.height=size
  const data=ctx.createImageData(size,size)
  for(let y=0;y<size;y++){
   const j=((size-y-1)*roster.length+i)*size*4
   data.data.set(pixels.subarray(j,j+size*4),y*size*4)
  }
  ctx.putImageData(data,0,0)
  portraits.push('<img src="'+canvas.toDataURL()+'" alt="'+escapeHTML(roster[i].name)+'">')
 }
 target.dispose()
}
function prepareHUDs(){
 const main=$('hud')
 for(let i=0;i<4;i++){
  const h=i?main.cloneNode(true):main
  if(i){document.body.appendChild(h);h.removeAttribute('id')}
  h.className='overlay'
  const fields={hud:h}
  for(let f of h.querySelectorAll('[id]')){
   fields[f.id]=f;f.dataset.field=f.id
   if(i)f.removeAttribute('id')
  }
  huds.push(k=>fields[k])
  h.hidden=true
 }
}
function layout(){
 // A window that changes its size before the garage is built has nothing to lay out yet.
 if(!huds.length)return
 const w=views===1?innerWidth:Math.floor(innerWidth/2),h=views<3?innerHeight:Math.floor(innerHeight/2)
 for(let i=0;i<4;i++){
  const m=huds[i]('hud'),n=ownSeat<0?i:0
  huds[i]('rivals').corner=null
  Object.assign(m.style,{width:w+'px',height:h+'px',left:w*(n%2)+'px',top:h*Math.floor(n/2)+'px'})
  m.classList.toggle('split',views>1);m.classList.toggle('quad',views>2)
  cams[i].aspect=w/h
 }
}
function resized(){layout()}
// A Quake expands along the bank. Keep the stripe width in metres,
// thin out the tail and fade any part that comes between a lens and its kart.
function quakeRing(parent){
 const paint=new T.ShaderMaterial({
  uniforms:{radius:{value:1}},transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  vertexShader:`varying vec2 coord;varying float depth;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    coord=position.xy;depth=-p.z;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`uniform float radius;varying vec2 coord;varying float depth;
   void main(){
    float d=(length(coord)-1.)*radius;
    if(d>.88||d< -1.65||depth<1.6)discard;
    float a=atan(coord.y,coord.x);
    float wave=d+.044*sin(a*22.+radius)+.026*sin(a*46.-radius);
    float edge=max(.012,fwidth(wave));
    float stripe=1.-smoothstep(.19,.19+edge,abs(wave));
    float rim=1.-smoothstep(.047,.047+edge,abs(wave+.122));
    float haze=1.-smoothstep(.12,1.15,abs(wave+.31));
    float speck=length(vec2(sin(a*23.)*radius*.043,wave+.65+.22*sin(13.*a+radius*.8)));
    float fizz=1.-smoothstep(.092,.092+edge,speck);
    vec3 col=mix(vec3(1.,.045,.32),vec3(1.,.98,.75),max(rim,fizz));
    float intensity=max(max(stripe*.96,fizz*.85),haze*.36);
    float visible=smoothstep(1.6,6.6,depth)*(1.-smoothstep(12.,21.65,radius));
    gl_FragColor=vec4(col,intensity*visible);
   }`
 })
 // The core stays legible when another driver sees the wave edge on.
 const core=new T.ShaderMaterial({
  uniforms:paint.uniforms,transparent:true,depthWrite:false,
  vertexShader:`uniform float radius;varying float depth,crest;
   void main(){
    vec3 n=vec3(normalize(position.xy),0.);
    vec3 ring=n+normal*min(.062,.26/radius);
    vec4 p=modelViewMatrix*vec4(ring,1.);
    depth=-p.z;crest=normal.z;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`uniform float radius;varying float depth,crest;
   void main(){
    float fade=smoothstep(2.4,6.8,depth)*(1.-smoothstep(12.,21.65,radius));
    vec3 col=mix(vec3(1.,.055,.27),vec3(1.,.97,.78),smoothstep(.72,.81,crest));
    gl_FragColor=vec4(col,fade);
   }`
 })
 const g=mesh(parent,new T.PlaneGeometry(2.8,2.8),paint)
 mesh(g,new T.TorusGeometry(1,.05,12,64),core)
 g.rotation.x=-PI/2
 return g
}
function build(){
 prepareHUDs();buildBay();captureBay();buildTab();buildCrown()
 for(let id=0;id<roster.length;id++)fleet.push(vehicles.map(spec=>buildKart(id,spec)))
 for(let seat=0;seat<fieldSize;seat++){
  const obj=group(scene),aura=group(obj)
  shadow(obj,0,.053,0,4.52,5.25)
  const wave=quakeRing(obj)
  for(let d of [-1,1]){
   const hose=group(aura,d*1.1,1.25,1.17)
   cyl(hose,light(ice),0,.22,0,.179,1.21)
   for(let j=0;j<4;j++)cyl(hose,light(vanilla),0,.11+j*.19,0,.185,.093)
   cyl(hose,light(ice),0,.81,.44,.187,1.13).rotation.x=PI/2
   ring(hose,brightwork,0,.81,1,.185,.046)
   orb(hose,light(0x15c9ff),0,.81,1.56,.16,.16,1.12)
  }
  const guardBubble=mesh(obj,unitBall,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},
   vertexShader:`varying vec3 N,P;
   void main(){P=(modelViewMatrix*vec4(position,1.)).xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*vec4(P,1.);}`,
   fragmentShader:`uniform float opacity;varying vec3 N,P;
   void main(){
    vec3 n=normalize(N);
    float edge=pow(1.-clamp(dot(n,-normalize(P)),0.,1.),2.);
    float glint=smoothstep(.981,.989,dot(n,normalize(vec3(-.5,.67,.59))));
    vec3 color=mix(vec3(.1,1.,.92),vec3(.98,1.,.84),clamp(edge*1.5+glint,0.,1.));
    gl_FragColor=vec4(color,opacity*(.052+edge*1.4+.83*glint));
   }`
  }))
  cars.push({obj,aura,wave,guardBubble})
 }
 teamPhoto();buildPodium()
 buildFountain()
 fxMesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),480)
 wakesMesh=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial(),650)
 for(let m of [fxMesh,wakesMesh]){scene.add(m);m.frustumCulled=false;m.count=0}
}
function resetView(){
 if(seamMode){
  paintSeams()
  for(const $ of huds)setText($('seamHint'),'')
 }
 $('board').replaceChildren()
 for(let p of cars){p.camX=p.x;p.fov=60}pool.length=marks.length=0
 // Split-screen controls already live under each kart. Use this
 // space to explain what the different chassis are good at.
 const split=seats>1
 $('pick').classList.toggle('traits',split)
 if(split){
  $('pick').innerHTML=vehicles.map(v=>'<span>'+escapeHTML(v.name)+'<b>'+escapeHTML(v.trait||v.tag)+'</b></span>').join('')
  return
 }
 $('pick').innerHTML='<div><kbd>←</kbd> <strong>'+escapeHTML(roster[driverID].name)+'</strong> <kbd>→</kbd></div><div><kbd>V</kbd> '+vehicles[modelID].name+'<small>'+vehicles[modelID].tag+'</small></div>'
 $('pick').firstChild.onclick=()=>screenInput('ArrowRight')
 $('pick').lastChild.onclick=()=>screenInput('KeyV')
}
function burst(p,c,n,x=p.x){
 if(settlingGrid)return
 const a=track(p.s,x,.5+glideLift(p.air)*4.65)
 for(let i=0;i<n;i++)pool.push({v:V(random()*13-6.5,random()*7,random()*10-5),p:a.p.clone(),t:.26+random()*.48,c:i%3?c:vanilla})
}
const dummy=new T.Object3D()
function instance(m,p,c,x,y=x,z=x){
 if(m.count>=m.instanceMatrix.count)return
 dummy.position.copy(p);dummy.scale.set(x,y,z);dummy.updateMatrix()
 m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,C(c))
}
function particles(dt){
 fxMesh.count=wakesMesh.count=0
 for(let i=pool.length-1;i>=0;i--){
  const a=pool[i];a.t-=dt
  if(a.t<0){pool.splice(i,1);continue}
  a.p.addScaledVector(a.v,dt);a.v.y-=12*dt
  instance(fxMesh,a.p,a.c,min(.133,a.t*.43))
 }
 for(let a of wakes){
  if(!a.pos)a.pos=track(a.s,a.x,.12)
  const f=a.pos
  dummy.quaternion.copy(f.q)
  for(let d of [-1,1]){
   const size=min(1,a.life*2),phase=a.s*3+d
   const b=f.p.clone().addScaledVector(f.r,d*.94)
   b.addScaledVector(f.r,sin(phase*4.86)*.22)
   instance(wakesMesh,b,a.gold?gold:0x54fced,.11*size,.095,.33)
   b.addScaledVector(f.u,.29+.23*sin(phase+clock*7)).addScaledVector(f.r,sin(phase)*.34)
   instance(wakesMesh,b,vanilla,size*(.12+.05*sin(phase)))
  }
 }
 dummy.quaternion.identity()
 for(let m of [fxMesh,wakesMesh]){
  m.instanceMatrix.needsUpdate=true
  if(m.instanceColor)m.instanceColor.needsUpdate=true
 }
}
function drawCar(p,dt,title,film=false,poseTime=clock){
 const a=track(p.s,p.x),k=p.kart
 // The outside lane rises during a banking transition. Fit the tires to that lane.
 const along=track(p.s+1.23,p.x).p.sub(track(p.s-1.23,p.x).p).normalize()
 const normal=a.r.clone().cross(along).normalize()
 p.obj.position.copy(a.p)
 p.obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(a.r,normal,along.negate()))
 k.still.value=+(!title&&p.stuck>0)
 const airborne=glideLift(p.air)
 k.rig.position.y=.02+airborne*4.65+.24*sin(p.hop/.22*PI)+.9*sin(p.spin/.4*PI)
 k.rig.rotation.y=-p.turn*.198-p.slide*.42+p.spin/.4*TAU
 const kick=sin(p.kick/.33*PI)
 k.rig.rotation.x=airborne*.16+kick*.063
 k.rig.rotation.z=-p.turn*airborne*.19
 k.lamps.visible=!!(p.braking&&!title)
 k.tab.rotation.x=.45*p.pressure+1.27*kick
 // Pressure bulges the painted tin around the driver. The wheels and
 // pilot have independent mounts and keep their original silhouettes.
 const bulge=p.pressure**2*(1+.11*sin(poseTime*30))
 k.body.scale.set(1+.071*bulge,1+.065*bulge-.033*kick,1)
 k.dial.visible=!title&&p.pressure>.01
 k.dial.material.color.set(p.pressure===1?gold:p.pressure>=.38?punch:vanilla)
 k.dial.geometry.setDrawRange(0,48*Math.floor(56*p.pressure))
 printTires(p,dt)
 k.body.rotation.z=k.live.rotation.z=p.turn*.068
 const waving=!film&&state==='won'&&p.i===hero
 if(waving)k.rig.position.y+=abs(sin(poseTime*4))*.19
 poseDriver(k.pilot,p,dt,title,waving,poseTime,kick)
 for(let {wheel,fork,d,q} of k.wheels){
  wheel.rotation.x=-p.meters*d/.51
  fork.rotation.y=(d<0?PI:0)+(q<0?(title?.28:-p.turn*.36+p.slide*.6):0)
 }
 for(let {wing,d} of k.wings){
  wing.visible=p.air>0;wing.scale.x=max(.001,clamp(airborne*2.7))
  wing.rotation.z=d*(.21+.1*sin(p.air*6))
 }
 for(let j of k.jets){
  j.visible=!!(p.boost||p.surf);j.scale.z=(p.surf&&!p.boost?.68:1.04)+.24*sin(poseTime*48)+.32*kick
 }
 p.aura.visible=p.jet>0;p.aura.rotation.copy(k.rig.rotation);p.aura.position.y=k.rig.position.y
 const shield=p.guardBubble
 shield.visible=!title&&!!(p.deflect||p.guard&&(p.threat||p.bubble||seats>1||p.reflect||p.strawTime))
 if(shield.visible){
  shield.position.y=k.rig.position.y+1.58
  const spread=p.deflect?(.5-p.deflect)*2.8:0
  shield.scale.setScalar(2.42+spread)
  shield.material.uniforms.opacity.value=p.deflect?clamp(p.deflect*3):clamp(p.guard*9)*.81
 }
 p.wave.visible=p.pulse>0
 if(p.wave.visible){
  const radius=1+(.94-p.pulse)*22
  p.wave.scale.setScalar(radius)
  p.wave.material.uniforms.radius.value=radius
 }
 p.wave.position.y=.72
 drawDrink(p,title||film,poseTime)
 if((p.drift||p.jet||p.scrape)&&dt&&p.v>0){
  const pos=track(p.s-1,p.x+(p.scrape?p.side:Math.sign(sin(poseTime*89)))+.54*p.slide,p.jet?2:.39)
  for(let j=0;j<4;j++)pool.push({c:p.jet?(j%2?ice:vanilla):p.scrape?gold:vanilla,t:.18+random()*.17,p:pos.p.clone(),v:V(random()*5-2,random()*4,random()*5-2).addScaledVector(pos.f,14)})
 }
}
function moveCamera(cam,p,dt,title){
 cam.near=title?.08:3.25
 const a=track(p.s,p.x),b=track(p.s+14,p.x*.8),height=glideLift(p.air)*4
 if(title||state==='over'||state==='won'){
  // Room for a tall head.
  const tall=p.kart.pilot.toon?.tall||0,far=8.86*(1+tall*.17)
  const side=state==="title"?-.75+.061*sin(clock*.56):-.57+.25*sin(clock*1.4)
  cam.position.copy(a.p).addScaledVector(a.r,sin(side)*far).addScaledVector(a.f,cos(side)*far).addScaledVector(a.u,3.37+.222*sin(clock*.7))
  cam.up.copy(a.u);cam.lookAt(a.p.clone().addScaledVector(a.u,1.44+tall*.5))
  const final=cup&&heat===cupIds.length-1&&state!=='title'
  cam.fov=(state==='title'?37:43)*clamp((final?1.64:1.46)/Math.max(.5,innerWidth/innerHeight),1,1.66)
  cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(final?.244:.204),-innerHeight*(-.061),innerWidth,innerHeight)
 }else{
  if(cam.view?.enabled)cam.clearViewOffset()
  p.camX=ease(p.camX,p.x,dt*8)
  const over=p.boost||p.surf
  const rush=clamp((p.v-12)/36)
  p.fov=ease(p.fov,54+15*rush+(over?8:0),dt*6)
  cam.fov=p.fov+(views===2?9:0)
  const u=a.u.clone().lerp(Y,.57).normalize()
  const back=lookingBack(p)
  if(back){
   const behind=track(p.s-14,p.x*.8)
   cam.position.copy(a.p).addScaledVector(a.r,clamp(p.camX,-5.65,5.65)-p.x).addScaledVector(a.f,7.36).addScaledVector(u,4.21+height)
   cam.up.copy(a.u).lerp(Y,.76).normalize()
   cam.lookAt(behind.p.clone().lerp(a.p.clone().addScaledVector(a.f,-14),.48).addScaledVector(u,height*.68))
   cam.updateProjectionMatrix()
   return
  }
  const arm=8.92-.68*rush
  cam.position.copy(a.p).addScaledVector(a.r,clamp(p.camX+p.slide*.38,-7.76,7.76)-p.x).addScaledVector(a.f,-arm).addScaledVector(u,5.92+height)
  // A world-up chase arm can swing through the high-side signs. Compress
  // its sideways travel as it approaches the rail one kart-length behind.
  const behind=track(p.s-arm),side=cam.position.clone().sub(behind.p).dot(behind.r)
  if(abs(side)>5.45){
   const safe=5.45+2.25*Math.tanh((abs(side)-5.45)/2.25)
   cam.position.addScaledVector(behind.r,Math.sign(side)*safe-side)
  }
  cam.up.copy(a.u).lerp(Y,.76).normalize()
  const target=b.p.clone().lerp(a.p.clone().addScaledVector(a.f,14),.51).addScaledVector(u,height*1.35-.15).addScaledVector(a.r,p.turn*1.36)
  cam.lookAt(target)
 }
 cam.updateProjectionMatrix();sky.position.copy(cam.position)
}
let roadMap
function mapHUD($,self){
 const map=$('map'),c=map.getContext('2d'),scale=views>2?.5:1
 if(map.width!==420*scale){
  map.width=420*scale;map.height=350*scale;c.scale(scale,scale)
 }
 c.clearRect(0,0,420,350)
 const xy=p=>[p.x+44,p.z+159]
 if(!roadMap){
  roadMap=document.createElement('canvas');roadMap.width=420;roadMap.height=350
  const path=roadMap.getContext('2d')
  path.beginPath()
  for(let i=0;i<frames.length;i+=9)path.lineTo(...xy(frames[i].p))
  path.closePath()
  for(let [col,w] of [['#121436bb',24],['#fff7dd',9]]){path.strokeStyle=col;path.lineWidth=w;path.stroke()}
 }
 c.drawImage(roadMap,0,0)
 // Reserve the bright numbered bottle caps for local players. Put the
 // viewer at the exact position and fan out ties with short pointer lines.
 const spots=[]
 function dot(p,pos,r){
  const [u,v]=xy(pos)
  let x=clamp(u,r,420-r),y=clamp(v,r,350-r)
  for(let n=0;n<28&&spots.some(q=>(q.x-x)**2+(q.y-y)**2<(q.r+r+2)**2);n++){
   x=clamp(u+cos(n*2.4)*(r+23+n*2.5),r,420-r)
   y=clamp(v+sin(n*2.4)*(r+23+n*2.5),r,350-r)
  }
  spots.push({x,y,u,v,p,r})
 }
 for(let i=0;i<seats;i++){
  const p=cars[(self.i+i)%seats]
  dot(p,p.obj.position,seats===1?19:24)
 }
 if(trial){
  // The bottled kart may be outside the camera, below it or at the line.
  if(bottle)dot(null,track(ghostS).p,19)
 }else for(const p of cars)if(!p.human)dot(p,p.obj.position,p.part===1||p.part===2?15:12)
 for(const {x,y,u,v,p} of spots){
  if(abs(x-u)+abs(y-v)<2)continue
  c.beginPath();c.moveTo(u,v);c.lineTo(x,y)
  c.strokeStyle='#141232';c.lineWidth=9;c.stroke()
  c.strokeStyle=!p?'#41ffff':p.human?seatTint[p.i]:'#fff8df';c.lineWidth=4;c.stroke()
 }
 for(const {x,y,p} of spots.reverse()){
  if(!p){
   c.fillStyle='#47f8ff';c.strokeStyle='#151234';c.lineWidth=5
   c.beginPath();c.arc(x,y,18,0,TAU);c.fill();c.stroke()
   c.fillStyle='#151234';c.textAlign='center';c.textBaseline='middle'
   c.font='30px Lilita';c.fillText('G',x,y+2)
   continue
  }
  if(!p.human){
   const rival=p.part===1||p.part===2
   c.beginPath();c.arc(x,y,rival?14:11,0,TAU)
   c.fillStyle='#'+C(roster[p.id].paint).getHexString();c.fill()
   c.strokeStyle=p===holder?'#ffcd21':'#fff';c.lineWidth=p===holder?10:rival?6:4;c.stroke()
   continue
  }
  c.beginPath();c.arc(x,y,seats===1?18:22,0,TAU)
  c.fillStyle=seats===1?'#ffcf1c':seatTint[p.i];c.fill()
  c.strokeStyle='#141232';c.lineWidth=5;c.stroke()
  if(holder===p||seats>1&&p===self){
   c.beginPath();c.arc(x,y,28,0,TAU)
   c.strokeStyle=p===holder?'#ffb200':'white';c.lineWidth=7;c.stroke()
  }
  if(seats>1){
   c.fillStyle='#141232';c.textAlign='center';c.textBaseline='middle'
   c.font='41px Lilita';c.fillText(String(p.i+1),x,y+3)
  }
 }
}
// Same seat colours as the phone badges in pad/config.js.
const seatTint=['#41ffda','#ffc718','#ff7991','#bfacff']
const markerPoint=V()
function markerAnchor(o,cam){
 // Project along the kart's own up axis so a badge sits above the driver's
 // hat on a bank. Follow the actual suspension, including hops and jumps.
 const head=3.82+(o.kart.pilot.toon?.tall||0)*.62+o.kart.rig.position.y
 return o.obj.localToWorld(markerPoint.set(0,head,0)).project(cam)
}
function seatMarkers(p,cam,racing){
 const box=huds[p.i]('rivals')
 box.hidden=!racing||seats<2&&!rivalOf(1)
 if(box.hidden)return
 if(!box.childElementCount)box.innerHTML=cars.map((o,i)=>'<b style="--seat:'+(seatTint[i]??'#fff4da')+'">P'+(i+1)+'</b>').join('')
 const used=[]
 for(let i=0;i<cars.length;i++){
  const label=box.children[i],o=cars[i],rival=o.part===1||o.part===2
  label.hidden=true
  // A player wears the seat's colour. A rival wears a name on cream, like the cans.
  const text=(rival?roster[o.id].name:seatName(i)).toUpperCase()
  if(label.textContent!==text){
   label.textContent=text
   label.style.setProperty('--seat',rival?'#fff4da':seatTint[i]??'#fff4da')
  }
  if(i>=seats&&!rival||i===p.i||o.finish&&rival||!o.obj.visible||o.obj.position.distanceToSquared(cam.position)>100*100)continue
  const a=markerAnchor(o,cam)
  if(abs(a.x)>.95||abs(a.y)>.93||abs(a.z)>1)continue
  const x=clamp((1+a.x)*50,6,94)
  let y=clamp((1-a.y)*50,19,78)
  while(used.some(([u,v])=>abs(u-x)<8&&abs(v-y)<7))y-=7
  const covered=chase?x<23&&y<39:x<box.corner?.right&&y<box.corner.bottom
  if(y<15||covered||x>75&&y<22||behindPocket(huds[p.i]('locks'),x,y))continue
  used.push([x,y])
  label.hidden=false
  label.style.left=x.toFixed(2)+'%'
  label.style.top=y.toFixed(2)+'%'
 }
}
// The box round a name or a number on this view now, in per cent of the view: middle, half width, top and
// bottom. Reckoned from the sizes in style.css, which go by the width of the window, and not read back.
function tagSpot(box,i){
 const label=box.children[i]
 if(box.hidden||!label||label.hidden)return null
 const ux=views>1?2:1,uy=innerWidth/innerHeight*(views>2?2:1),y=parseFloat(label.style.top)
 return {x:parseFloat(label.style.left),y,half:(label.textContent.length*.31+.45)*1.13*ux,top:y-1.6*uy,low:y+.45*uy}
}
// A seal on the actual kart in this camera, matching the can in this
// seat's pocket. Never reuse the previous camera's visibility or projection.
function markTargets(p,cam){
 const box=huds[p.i]('locks')
 box.hidden=!box.mask||!!p.finish
 if(box.hidden)return
 if(!box.childElementCount)box.innerHTML=cars.map(()=>'<i hidden><img alt=""></i>').join('')
 const used=[]
 for(const o of cars){
  const pin=box.children[o.i]
  if(!(box.mask&(1<<o.i))||!o.obj.visible){pin.hidden=true;continue}
  const a=markerAnchor(o,cam)
  if(abs(a.x)>.95||abs(a.y)>.94||abs(a.z)>1){pin.hidden=true;continue}
  let x=(1+a.x)*50,y=(1-a.y)*50
  // Beside the name of that kart, to the right or else to the left, and never over the name of another.
  const tags=huds[p.i]('rivals'),own=tagSpot(tags,o.i),wide=(views>1?2.07:1.3),tall=(views>1?2.6:3.2)*innerWidth/innerHeight*(views>2?2:1)
  const taken=()=>y<12||x>97||x<3||x<24&&y<39||x>73&&y<29||behindPocket(box,x,y)||used.some(([u,v])=>abs(u-x)<4&&abs(v-y)<7)
   ||cars.some(c=>{const t=c!==o&&tagSpot(tags,c.i);return t&&abs(t.x-x)<t.half+wide&&t.low>y-tall&&t.top<y+.6})
  if(own){x=own.x+own.half+wide+.6;y=own.y}
  // With five simultaneous targets, keep the closest marks attached
  // to the cars. Don't stack a tower of dots over a distant pack.
  if(taken()){
   if(own)x=own.x-own.half-wide-.6;else y-=7
   if(taken()){pin.hidden=true;continue}
  }
  used.push([x,y])
  if(pin.drink!==box.drink){
   pin.firstChild.src=drinkIcons[box.drink];pin.drink=box.drink
  }
  pin.hidden=false
  pin.style.left=x.toFixed(2)+'%'
  pin.style.top=y.toFixed(2)+'%'
 }
}
function wind(p,$){
 const canvas=$('wind'),c=canvas.getContext('2d')
 const w=720,h=450,scale=views>2?2/3:1
 if(canvas.width!==w*scale||canvas.height!==h*scale){
  canvas.width=w*scale;canvas.height=h*scale;c.scale(scale,scale)
 }
 c.clearRect(0,0,w,h)
 const intensity=p.stuck?0:clamp((p.v-24)/40)
 const water=clamp((-p.obj.position.y-2)/6)
 if(water>0){
  c.save()
  const wash=c.createLinearGradient(0,0,0,h)
  wash.addColorStop(0,'#2cfff846');wash.addColorStop(.58,'#00cbf806');wash.addColorStop(1,'#001c7b66')
  c.globalAlpha=water;c.fillStyle=wash;c.fillRect(0,0,w,h)
  for(let i=0;i<28;i++){
   const t=mod(i*1.27+clock*(.48+i*.016),1),x=(.5+Math.sign(i%2-.5)*(.21+.22*sin(i*7.311)**2+.08*t))*w,y=(1.1-t*1.22)*h,r=(2+sin(i*25.27)*1.75+2*t)*1.56
   c.strokeStyle='#5deaff9a';c.lineWidth=1.5;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke()
   c.strokeStyle='#f0ffebdf';c.beginPath();c.arc(x,y,r*.79,3.8,5);c.stroke()
  }
  c.restore()
 }
 if(p.pulse){
  const ring=.94-p.pulse
  const glow=c.createRadialGradient(w/2,h/2,h*.33,w/2,h/2,w*.56)
  glow.addColorStop(0,'#ff154300');glow.addColorStop(1,'#ff1543')
  c.globalAlpha=clamp(1-ring*2.7)*.55;c.fillStyle=glow;c.fillRect(0,0,w,h);c.globalAlpha=1
 }
 if(!intensity)return
 c.save();c.translate(w/2,h*.46);c.scale(w,h)
 for(let i=0;i<64;i++){
  const z=mod(p.meters*.071+i*.153,1),t=i*2.3999,r=(.35+.065*sin(i*85)+z*.35)
  const dx=cos(t),dy=sin(t),size=.0015+.0011*sin(i*12),streak=.053+.16*intensity
  c.fillStyle=i%3?'white':'#74fffc';c.globalAlpha=intensity*.81*sin(PI*z)
  c.beginPath();c.moveTo(dx*r,dy*r);c.lineTo(dx*(r+streak)-size*dy,dy*(r+streak)+size*dx);c.lineTo(dx*(r+streak)+size*dy,dy*(r+streak)-size*dx);c.fill()
 }
 c.restore()
}
// Preserve nodes when only another seat has changed.
function markup(el,str){
 if(el.lastValue!==str){el.innerHTML=str;el.lastValue=str}
}
function setText(el,str){
 if(el.textContent!==str)el.textContent=str
}
// Only teach the first corner. A stalled slide gets one actionable cue
// in the gauge itself, leaving the center of the road clear.
const learned=[false,false,false,false]
function driftGauge(p,el,cue,apex){
 if(p.driftPops)learned[p.i]=true
 const first=!apex&&!learned[p.i]&&p.s>=22&&p.s<158&&p.v>19&&!p.spin&&!lookingBack(p)
 if(!p.drift&&!first){
  if(el.firstChild){markup(el,'');el.classList.remove('linkLeft','linkRight','apex','longPop')}
  return
 }
 let message=cue,link=0
 const right=(p.drift||circuits[zone].firstTurn)>0
 const key=phones[p.i]?'DRIFT':gamepads[p.i]?'X':['SPACE','SHIFT','U','NUM 0'][p.i]
 const tap=phones[p.i]||gamepads[p.i]?(right?'→':'←'):['←→','AD','JL','46'][p.i][+right]
 const tip='HOLD '+key+' · TAP '+tap
 if(!p.drift)message=tip
 else if(!message){
  const bend=track(p.s+5).k
  // A held counter takes .23 s to switch, then checks .23 s ahead.
  if(!lookingBack(p)&&canLink(p,.46))link=-p.drift
  if(link)message=(handling?'HOLD ':'STEER ')+(link<0?'LEFT':'RIGHT')+' TO LINK'
  else if(apex)message=apex
  else if(handling&&p.seamExtra>.19&&p.pressure===1)message='RELEASE · LONG POP'
  else if(p.pressure===1)message='MAX FIZZ! RELEASE'
  else if(p.pressure>=.38)message=learned[p.i]?'RELEASE TO POP':'HOLD FOR GOLD'
  else if(!p.air&&p.drift*bend<-.004)message=bend<0?'SWING LEFT ←':'SWING RIGHT →'
  else message=learned[p.i]?'SHAKE IT':tip
 }
 markup(el,'<label></label><div><i></i></div>')
 setText(el.firstChild,message)
 el.classList.toggle('longPop',!!cue&&!!handling&&p.seamExtra>.19&&p.pressure===1)
 el.classList.toggle('apex',!!apex&&message===apex)
 el.classList.toggle('linkLeft',link<0)
 el.classList.toggle('linkRight',link>0)
 const bar=el.lastChild.firstChild
 el.classList.toggle('teach',message===tip||message.startsWith('SWING'))
 bar.style.width=p.pressure*100+'%'
 bar.style.backgroundColor=p.pressure===1?'#ffcd21':p.pressure>=.38?'#ff3460':'#ffb4a1'
 bar.style.backgroundPositionY=(clock%1*2).toFixed(2)+'em'
}
// A finished seat follows the next local player in seat order. Passing a
// rival never changes the shot. Each lens moves independently of the driver.
const watching=[]
function nextRacer(p){
 if(p.finish&&finishTimer>0)for(let j=1;j<seats;j++){
  const other=cars[(p.i+j)%seats]
  if(!other.finish)return other
 }
 return null
}
function followRacer(cam,p,i){
 if(cam.view?.enabled)cam.clearViewOffset()
 const a=track(p.s,p.x),lift=glideLift(p.air)*4.65
 const side=clamp(-p.x*.6+2.6*sin(clock*.64+i*2),-5,5)
 cam.position.copy(a.p).addScaledVector(a.f,8.6).addScaledVector(a.r,side).addScaledVector(a.u,3.8+lift*.5)
 cam.up.copy(a.u).lerp(Y,.35)
 cam.lookAt(a.p.addScaledVector(a.u,1.65+lift))
 cam.near=3.25;cam.fov=views===2?60:50
 cam.updateProjectionMatrix()
}
function hud(p,$){
 const playing=state==='playing'&&(ownSeat<0?p.i<views:p.i===ownSeat)
 $('hud').hidden=!playing
 if(!playing)return
 const rank=rankOf(p)
 const cue=drinkHUD(p,$)
 chaseHUD(p,$)
 $('mirror').hidden=!lookingBack(p)
 const watch=watching[p.i]
 $('hud').classList.toggle('watching',!!watch)
 $('cutoff').hidden=finishTimer<=0
 if(finishTimer>0)setText($('cutoff'),Math.ceil(finishTimer)+' s LEFT')
 if(watch)setText($('liveSeat'),'LIVE · '+seatName(watch.i)+' '+roster[watch.id].name+' · '+Math.ceil(finishLine-watch.s)+' m left')
 if(!chase)setText($('score'),watch?seatName(p.i)+' · '+formatScore(p.finish):views>1?seatName(p.i)+' · '+roster[p.id].name:formatScore(time))
 if(!trial)markup($('place'),rank+'<small>'+ordinal(rank).slice(1)+'</small>')
 $('heatName').hidden=!cup||time>1.3
 if(!$('heatName').hidden)setText($('heatName'),circuits[zone].name.toUpperCase())
 if(!chase){
  const round=cup?'HEAT '+(heat+1)+'/'+cupIds.length+' · ':''
  setText($('lap'),trial?'LAP 1 / 1 · BEAT '+formatScore(bottle?.time??trialTarget()):round+'LAP '+p.lap+' / '+laps)
  // Keep the seat badge clear of the actual lap box, including the
  // longer Cup heading. Measure only when this corner changes size.
  if(views>1&&!watch){
   const box=$('rivals'),cut=finishTimer>0
   if(box.corner?.rank!==rank||box.corner.cut!==cut||box.corner.cup!==cup||box.corner.id!==p.id){
    const b=$('leftHUD').getBoundingClientRect(),area=$('hud').getBoundingClientRect()
    box.corner={rank,cut,cup,id:p.id,right:100*(b.right-area.left+innerWidth*.017)/area.width,
     bottom:100*(b.bottom-area.top+innerWidth*.02)/area.height}
   }
  }
 }
 if(trial){
  markup($('place'),bottle?'<small>'+((p.s-ghostS)>=0?'+':'')+Math.round(p.s-ghostS)+' M</small>':'')
 }
 markup($('speed'),Math.round((p.stuck?0:p.v)*3.6)+' <small>KM/H</small>')
 const tally=p.developUntil>time&&p.developUntil-time<=1.55
 $('pop').classList.toggle('tally',tally)
 setText($('pop'),countdown>0?Math.ceil(countdown/.62):p.finish?'FINISHED!':chase&&time>42?Math.ceil(chaseLength-time):tally?(p.frozenCount?'FROZE ×'+p.frozenCount:'ALL ESCAPED!'):p.noticeTime>0?p.notice:!p.v&&time>1?(phones[p.i]?'TAP GAS':gamepads[p.i]?'A GAS':['↑ GAS','W GAS','I GAS','8 GAS'][p.i]):'')
 const apex=handling?seamHint(p,$):''
 if(handling)setText($('seamHint'),p.drift?'':apex)
 driftGauge(p,$('charge'),cue,apex)
 $('mirror').classList.toggle('under',chase||!!p.threat)
 modes[modeId].hud?.(p,$)
 wind(p,$);mapHUD($,p)
}
// Protect a corridor from this lens to this driver's silhouette. A
// shoulder-to-shoulder rival stays in view, even on a steeply banked turn.
const eyeSelf=V(),eyeOther=V()
function lensPoint(out,o,cam){
 out.copy(o.obj.position)
 out.y+=1.55+glideLift(o.air)*4.65
 return out.applyMatrix4(cam.matrixWorldInverse)
}
function blocksDriver(o,cam){
 const q=lensPoint(eyeOther,o,cam)
 if(q.z>-6.7)return true
 if(q.z<eyeSelf.z-.25)return false
 const ratio=q.z/eyeSelf.z
 return abs(q.x-eyeSelf.x*ratio)<2.13&&abs(q.y-eyeSelf.y*ratio)<3.15
}
function renderRace(){
 const w=views===1?innerWidth:Math.floor(innerWidth/2),h=views<3?innerHeight:Math.floor(innerHeight/2)
 const racing=state==='playing'||state==='paused'||state==='help'&&_helpFrom==='paused'
 if(views>1)renderer.setScissorTest(true)
 for(let n=0;n<views;n++){
  const i=viewSeat(n),cam=cams[i],p=watching[i]||cars[i],x=n%2*w,y=innerHeight-h*(1+Math.floor(n/2))
  const viewDir=watching[i]||lookingBack(p)?-1:1
  cam.updateMatrixWorld()
  lensPoint(eyeSelf,p,cam)
  for(let o of cars){
   const delta=mod(o.s-p.s+lengthM/2,lengthM)-lengthM/2
   // Overpasses put distant parts of the road inside the same camera.
   const along=abs(delta)<175
   const nearby=along?viewDir*delta>=-3.6||abs(o.x-p.x)>3.65:
    o.obj.position.distanceToSquared(p.obj.position)<200*200
   o.obj.visible=racing?(p===o||!trial&&!o.finish&&nearby&&!blocksDriver(o,cam)):o.i===hero
   if(o.obj.visible){
    const opponent=racing&&p!==o,distance=abs(delta)
    // A quarter-screen driver is around 100px tall. Keep the ink shaders
    // and suspension, but use the lighter geometry for all four cameras.
    o.kart.detail(views>=3||opponent&&distance>(views===2?6:16),
     opponent&&(views>=3||distance>(views===2?11:24)))
   }
  }
  seeThrough(cars[i],racing,viewDir>0)
  if(trial&&ghost&&racing)ghost.visible=ghost.visible&&ghostS>p.s-1.6&&viewDir>0
  if(racing&&!watching[i]){seatMarkers(p,cam,racing);markTargets(p,cam)}
  showDrinks(p,racing,viewDir,cam)
  const ahead=tabS-mod(p.s,lengthM)
  for(const [j,g] of tabs.entries()){
   g.visible=racing&&j===tabIndex(p)&&ahead>-.6&&ahead<172
   if(g.visible){
    // Fade as the camera passes the tab, including near misses.
    const fade=clamp((ahead+.6)/8)
    for(const o of g.children)o.material.opacity=fade
   }
  }
  showCap(p,racing,viewDir<0)
  renderer.setViewport(x,y,w,h)
  if(views>1)renderer.setScissor(x,y,w,h)
  sky.position.copy(cam.position);atmosphere(cam)
  renderer.render(scene,cam)
 }
 if(views>1){renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)}
}
// Live fourth panel for three-player races. Move one row per seat
// between ranks, keeping all portraits and labels mounted.
function liveBoard(){
 const board=$('board')
 board.hidden=views!==3||state!=='playing'
 if(board.hidden)return
 if(!board.childElementCount){
  const title=chase?'CAP CHASE':circuits[zone].name.toUpperCase()
  board.innerHTML='<header><h2>'+title+'</h2><strong></strong></header>'+
   cars.map(p=>'<div class="result'+(p.human?' human':'')+'"><b></b>'+portraits[p.id]+
    '<span>'+escapeHTML(roster[p.id].name)+'</span><small>'+(p.human?escapeHTML(seatName(p.i)):'CPU')+
    '</small><em></em><span></span></div>').join('')
 }
 const stamp=chase?Math.ceil(chaseLength-time)+' s':formatScore(time)
 setText(board.firstChild.lastChild,stamp)
 for(const [rank,p] of sortedCars().entries()){
  const row=board.children[p.i+1],status=row.children[4]
  if(row.style.order!==String(rank+1))row.style.order=rank+1
  setText(row.firstChild,String(rank+1))
  const badge=chase?holder===p?'CARRIER':p.takes+(p.takes===1?' grab':' grabs'):
   p.finish?'FINISHED':p.item?items[p.item].short.toUpperCase():p.boost?'BOOST':''
  setText(status,badge)
  if(status.dataset.badge!==badge)status.dataset.badge=badge
  setText(row.lastChild,chase?p.kept.toFixed(3)+' s':p.finish?formatScore(p.finish):Math.ceil(finishLine-p.s)+' m left')
 }
}
function draw(dt){
 if(state==='paused'||state==='help'||!$('review').hidden)dt=0
 clock+=dt;reefAnimation();sea.material.uniforms.time.value=clock
 const title=['title','over','won'].includes(state)||state==='help'&&_helpFrom!=='paused'
 for(let p of cars)drawCar(p,dt,title)
 animatePodium()
 playback(trial&&!title)
 for(let d of drinks){
  d.base.visible=!d.reset
  d.g.position.y=1.27+.21*sin(clock*3+d.x);d.g.rotation.set(.16,.33*sin(clock*2+d.x),.23*cos(clock*2+d.x))
 }
 particles(dt);drawRibbons()
 const n=title||ownSeat>=0?1:seats
 if(views!==n||laidFor!==ownSeat){views=n;laidFor=ownSeat;layout()}
 for(let i=0;i<huds.length;i++){
  watching[i]=title?null:nextRacer(cars[i])
  hud(cars[i],huds[i])
 }
 liveBoard()
 for(let n=0;n<views;n++){
  const i=title?n:viewSeat(n)
  if(watching[i])followRacer(cams[i],watching[i],i)
  else moveCamera(cams[i],title?cars[hero]:cars[i],dt,title)
 }
 mixSound(player)
 hushFountain(state==='playing'&&cars.some(p=>p.human&&p.stuck&&(!pocketView||p.i===ownSeat)))
}
// Motor, intake noise and the whistle from the pressure valve. No audio files.
let motor
function mixSound(p){
 if(!synth&&!motor||!_audio||_audio.state!=='running')return
 const a=_audio
 if(!motor){
  const volume=a.createGain(),rev=a.createOscillator(),bass=a.createOscillator(),filter=a.createBiquadFilter(),wind=a.createGain(),valve=a.createOscillator(),squeal=a.createGain()
  rev.type='sawtooth';bass.type='triangle';valve.type='sine'
  volume.gain.value=wind.gain.value=squeal.gain.value=0
  filter.type='lowpass';filter.frequency.value=310
  rev.connect(filter);bass.connect(filter);filter.connect(volume).connect(effectsBus)
  valve.connect(squeal).connect(effectsBus)
  const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),arr=buf.getChannelData(0),src=a.createBufferSource(),hiss=a.createBiquadFilter()
  for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1
  src.buffer=buf;src.loop=true;hiss.type='bandpass';hiss.frequency.value=1150;src.connect(hiss).connect(wind).connect(effectsBus)
  rev.start();bass.start();valve.start();src.start()
  motor={rev,bass,volume,wind,valve,squeal,filter,hiss}
 }
 const active=synth&&state==='playing'&&!_muted&&document.hasFocus(),speed=clamp(p.v/64)
 const rpm=38+p.v*1.8+mod(p.v,17)*1.9+sin(clock*56)*1.6
 const set=(param,v,t=.055)=>param.setTargetAtTime(v,a.currentTime,t)
 set(motor.rev.frequency,rpm);set(motor.bass.frequency,rpm*.51)
 set(motor.volume.gain,active?.044+.012*speed:0)
 set(motor.filter.frequency,155+speed*252)
 set(motor.hiss.frequency,p.obj.position.y<-4?310:p.drift?2100:840)
 set(motor.wind.gain,active?.044*speed+(p.drift?.076:p.boost?.05:0):0)
 set(motor.squeal.gain,active&&p.drift?.009:0)
 set(motor.valve.frequency,351+p.pressure*418)
}

// A shader may still link on its first draw after compile(). Exercise every
// material variant on a single pixel before turning on the race clock.
function warmDraw(roots,karts=[]){
 const flags=[]
 for(const root of roots)root.traverse(o=>{
  flags.push([o,o.frustumCulled,o.visible])
  o.frustumCulled=false;o.visible=true
 })
 renderer.setScissorTest(true)
 renderer.setScissor(0,0,1,1)
 try{
  renderer.render(scene,camera)
  if(karts.length){
   for(const kart of karts)kart.detail(true)
   renderer.render(scene,camera)
  }
 }finally{
  renderer.setScissorTest(false)
  for(const kart of karts)kart.detail(false)
  for(const [o,cull,visible] of flags){o.frustumCulled=cull;o.visible=visible}
 }
}
function warmGarage(){
 for(const m of [fxMesh,wakesMesh])m.setColorAt(0,C(0xffffff))
 // A rack only attaches a flavour when a camera approaches. Its copies
 // share geometry with these otherwise detached originals.
 const cans=canLabels.filter(Boolean)
 scene.add(...cans)
 try{warmDraw([scene])}finally{scene.remove(...cans)}
 for(const texture of drinkLabels())renderer.initTexture(texture)
}

// The selected field can change after the course has warmed. Draw both
// resolutions once per rig, including hidden compact bodies, before GO.
const warmedKarts=new Set()
function warmField(){
 const cold=cars.filter(p=>!warmedKarts.has(p.kart)&&(!trial||p===player))
 if(!cold.length)return
 const shown=world.visible,karts=cold.map(p=>p.kart)
 for(const kart of karts)kart.detail(false)
 world.visible=false
 try{warmDraw(cold.map(p=>p.obj),karts)}finally{world.visible=shown}
 for(const kart of karts)warmedKarts.add(kart)
}
