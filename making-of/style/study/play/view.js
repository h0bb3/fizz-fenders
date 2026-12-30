const fleet=[],pool=[],portraits=[]
let wakesMesh,fxMesh,views=1
const huds=[],cams=[camera,camera.clone(),camera.clone(),camera.clone()]
// Render the exact driver meshes for the position indicators. One readback
// at garage load keeps all the little portraits off the game render loop.
function teamPhoto(){
 const level=new T.Scene(),lens=new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,8)
 const size=140,target=new T.WebGLRenderTarget(size*4,size,{samples:4})
 target.texture.colorSpace=T.SRGBColorSpace
 const pixels=new Uint8Array(size*size*4*4)
 const headlight=new T.DirectionalLight(0xffefd6,1.95)
 headlight.position.set(-4,6,-5)
 level.add(headlight,new T.HemisphereLight(0xfffaff,0xffd0fe,2))
 lens.position.set(-.48,.21,-3.3);lens.lookAt(0,0,0)
 const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
 renderer.setClearColor(0,0)
 target.scissorTest=true
 for(let i=0;i<4;i++){
  const face=fleet[i][0].head.clone()
  face.position.set(0,-.26,0);level.add(face)
  target.scissor.set(i*size,0,size,size);target.viewport.copy(target.scissor)
  renderer.setRenderTarget(target);renderer.render(level,lens)
  level.remove(face)
 }
 renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha)
 renderer.readRenderTargetPixels(target,0,0,size*4,size,pixels)
 for(let i=0;i<4;i++){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=canvas.height=size
  const data=ctx.createImageData(size,size)
  for(let y=0;y<size;y++){
   const j=((size-y-1)*4+i)*size*4
   data.data.set(pixels.subarray(j,j+size*4),y*size*4)
  }
  ctx.putImageData(data,0,0)
  portraits.push('<img src="'+canvas.toDataURL()+'" alt="'+roster[i].name+'">')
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
 const w=views===1?innerWidth:Math.floor(innerWidth/2),h=views<3?innerHeight:Math.floor(innerHeight/2)
 for(let i=0;i<4;i++){
  const m=huds[i]('hud')
  Object.assign(m.style,{width:w+'px',height:h+'px',left:w*(i%2)+'px',top:h*Math.floor(i/2)+'px'})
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
 for(let id=0;id<(LOOK==='today'?4:6);id++){
  fleet.push([buildKart(id,false),buildKart(id,true)])
  if(id>3)continue
  const obj=group(scene),aura=group(obj)
  shadow(obj,0,.053,0,4.52,5.25)
  const wave=quakeRing(obj)
  for(let d of [-1,1]){
   const hose=group(aura,d*1.1,1.25,1.17)
   cyl(hose,light(ice),0,.22,0,.179,1.21)
   for(let j=0;j<4;j++)cyl(hose,light(vanilla),0,.11+j*.19,0,.185,.093)
   cyl(hose,light(ice),0,.81,.44,.187,1.13).rotation.x=PI/2
   ring(hose,chrome,0,.81,1,.185,.046)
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
 stockDrinks((s,x,item)=>{
   const c=item===1?punch:0x00c5f9
   const base=post(scene,s,x),g=group(base)
   shadow(base,0,.064,0,2.4,1.8)
   cyl(g,shiny(c),0,0,0,.58,1.42)
   for(let d of [-1,1])ring(g,light(vanilla),0,d*.688,0,.525,.079).rotation.x=PI/2
   for(let d of [-1,1]){
    let logo=group(g);logo.rotation.y=d===1?0:PI
    if(item===1){
     ring(logo,light(vanilla),0,0,.573,.31,.053,16)
     orb(logo,light(gold),0,0,.579,.142)
    }else{
     for(let q of [-1,1])for(let n=0;n<2;n++)box(logo,light(vanilla),q*.154,.19-n*.37,.56,.14,.475,.07).rotation.z=q*.84
    }
   }
   if(item===2)pipe(g,vanilla,[[0,.61,0],[0,1,0],[.45,1.21,0]],.085,6)
   bake(g)
   drinks.push({s,x,base,g,item})
 })
 fxMesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),480)
 wakesMesh=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial(),650)
 for(let m of [fxMesh,wakesMesh]){scene.add(m);m.frustumCulled=false;m.count=0}
}
function resetView(){
 $('board').replaceChildren()
 for(let p of cars){p.camX=p.x;p.fov=60}pool.length=marks.length=0
 $('pick').innerHTML='<div><kbd>←</kbd> <strong>'+roster[driverID].name+'</strong> <kbd>→</kbd></div><div><kbd>V</kbd> '+models[modelID]+'<small>'+(modelID?'POWER':'AGILE')+'</small></div>'
 $('pick').firstChild.onclick=()=>screenInput('ArrowRight')
 $('pick').lastChild.onclick=()=>screenInput('KeyV')
}
function burst(p,c,n){
 const a=track(p.s,p.x,.5+sin(p.air/1.12*PI)*4.65)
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
 const airborne=sin(p.air/1.12*PI)
 k.rig.position.y=.02+airborne*4.65+.24*sin(p.hop/.22*PI)+.9*sin(p.spin/.68*PI)
 k.rig.rotation.y=-p.turn*.198-p.slide*.42+p.spin/.68*TAU
 const kick=sin(p.kick/.33*PI)
 k.rig.rotation.x=airborne*.16+kick*.063
 k.rig.rotation.z=-p.turn*airborne*.19
 k.lamps.visible=!!(p.braking&&!title)
 k.tab.rotation.x=.45*p.pressure+1.27*kick
 k.dial.visible=!title&&p.pressure>.01
 k.dial.material.color.set(p.pressure===1?gold:p.pressure>.38?ice:vanilla)
 k.dial.geometry.setDrawRange(0,48*Math.floor(56*p.pressure))
 printTires(p,dt)
 k.body.rotation.z=p.turn*.068
 k.head.rotation.z=.057*sin(poseTime*2+p.i)+p.turn*.135
 p.anim=ease(p.anim,p.air>.06||state==='won'?1:0,dt*11)
 k.head.rotation.y=mix(title?.4+.14*sin(poseTime*1.55):-p.turn*.41, state==='won'?.65+sin(poseTime*6)*.27:PI-.22,p.anim)
 const waving=!film&&state==='won'&&p.i===hero
 k.grip.visible=!waving;k.wave.visible=waving
 if(waving){
  k.rig.position.y+=abs(sin(poseTime*4))*.19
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
 shield.visible=!title&&!!(p.deflect||p.guard&&(shaker||seats>1))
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
 if((p.drift||p.jet||p.scrape)&&dt&&p.v>0){
  const pos=track(p.s-1,p.x+(p.scrape?p.side:Math.sign(sin(poseTime*89)))+.54*p.slide,p.jet?2:.39)
  for(let j=0;j<4;j++)pool.push({c:p.jet?(j%2?ice:vanilla):p.pressure===1||p.scrape?gold:p.pressure>=.38?ice:vanilla,t:.18+random()*.17,p:pos.p.clone(),v:V(random()*5-2,random()*4,random()*5-2).addScaledVector(pos.f,14)})
 }
}
function moveCamera(cam,p,dt,title){
 const a=track(p.s,p.x),b=track(p.s+14,p.x*.8),height=sin(p.air/1.12*PI)*4
 if(title||state==='over'||state==='won'){
  const side=state==="title"?-.75+.061*sin(clock*.56):-.57+.25*sin(clock*1.4)
  cam.position.copy(a.p).addScaledVector(a.r,sin(side)*8.86).addScaledVector(a.f,cos(side)*8.86).addScaledVector(a.u,3.37+.222*sin(clock*.7))
  cam.up.copy(a.u);cam.lookAt(a.p.clone().addScaledVector(a.u,1.44))
  const final=cup&&heat===2&&state!=='title'
  cam.fov=(state==='title'?37:43)*clamp((final?1.64:1.46)/Math.max(.5,innerWidth/innerHeight),1,1.66)
  cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(final?.244:.204),-innerHeight*(-.061),innerWidth,innerHeight)
 }else{
  if(cam.view?.enabled)cam.clearViewOffset()
  p.camX=ease(p.camX,p.x,dt*8)
  const over=p.boost||p.surf
  p.fov=ease(p.fov,54+clamp(p.v/46)*9+(over?9:0),dt*6)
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
  cam.position.copy(a.p).addScaledVector(a.r,clamp(p.camX+p.slide*.38,-7.76,7.76)-p.x).addScaledVector(a.f,-8.92).addScaledVector(u,4.95+height)
  // A world-up chase arm can swing through the high-side signs. Compress
  // its sideways travel as it approaches the rail one kart-length behind.
  const behind=track(p.s-8.92),side=cam.position.clone().sub(behind.p).dot(behind.r)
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
 const c=$('map').getContext('2d')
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
 for(let i=trial?0:3;i>=0;i--){
  let p=cars[(i+self.i)%4];c.beginPath();c.arc(...xy(track(p.s).p),i?12:19,0,TAU);c.fillStyle=i?'#'+C(roster[p.id].paint).getHexString():'#ffcc1a';c.fill()
  c.strokeStyle=i?'#fff':'#121436';c.lineWidth=5;c.stroke()
  if(holder===p){
   c.beginPath();c.arc(...xy(track(p.s).p),25,0,TAU)
   c.strokeStyle='#ffae13';c.lineWidth=9;c.stroke()
  }
 }
}
function wind(p,$){
 const canvas=$('wind'),c=canvas.getContext('2d')
 if(canvas.width!==720||canvas.height!==450){canvas.width=720;canvas.height=450}
 const w=canvas.width,h=canvas.height
 c.clearRect(0,0,w,h)
 const intensity=clamp((p.v-35)/34)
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
  const z=mod(clock*2.35+i*.153,1),t=i*2.3999,r=(.36+.07*sin(i*85)+z*.34)
  const dx=cos(t),dy=sin(t),size=.001+.0012*sin(i*12)
  c.fillStyle=i%3?'white':'#74fffc';c.globalAlpha=intensity*.81*sin(PI*z)
  c.beginPath();c.moveTo(dx*r,dy*r);c.lineTo(dx*(r+.18)-size*dy,dy*(r+.18)+size*dx);c.lineTo(dx*(r+.18)+size*dy,dy*(r+.18)-size*dx);c.fill()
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
function driftGauge(p,el,cue){
 if(p.driftPops)learned[p.i]=true
 const first=!learned[p.i]&&p.s>=22&&p.s<158&&p.v>19&&!p.spin&&!lookingBack(p)
 if(!p.drift&&!first){markup(el,'');return}
 let message=cue
 if(!p.drift){
  const turn=zone===2?'←':'→'
  const steer=['←→','AD','JL','46'][p.i][+(turn==='→')]
  message=phone[p.i]||$('peers').children[p.i].classList.contains('present')?'HOLD '+turn+' + DRIFT':'HOLD '+steer+' + '+['SPACE','SHIFT','U','NUM 0'][p.i]
 }else if(!message){
  const bend=track(p.s+5).k
  const link=canLink(p,.36)
  if(link)message=p.drift===1?'← LINK OR RELEASE':'LINK OR RELEASE →'
  else if(p.pressure===1)message='MAX! RELEASE'
  else if(p.pressure>=.38)message='RELEASE TO POP'
  else if(!p.air&&p.drift*bend<-.004)message=bend<0?'SWING LEFT ←':'SWING RIGHT →'
  else message='SHAKE IT'
 }
 markup(el,'<label></label><div><i></i></div>')
 setText(el.firstChild,message)
 const bar=el.lastChild.firstChild
 el.classList.toggle('teach',!p.drift||message.startsWith('SWING'))
 bar.style.width=p.pressure*100+'%'
 bar.style.background=p.pressure===1?'#ffcd21':'#35ffdf'
}
function hud(p,$){
 const playing=state==='playing'&&p.i<views
 $('hud').hidden=!playing
 if(!playing)return
 const rank=rankOf(p)
 const inc=$('incoming')
 let cue=''
 inc.hidden=!shaker
 if(shaker){
  const safe=p.guard>=warning
  inc.classList.toggle('safe',safe)
  const ready=p.pressure>=.38
  if(ready)cue=warning<=(p.pressure===1?1.3:.76)?'RELEASE NOW!':'HOLD DRIFT'
  inc.children[0].textContent=safe?'BLOCK READY':p.item===1?'X TO COUNTER':cue||'DRIFT + POP'
  inc.children[1].style.width=(warning/fuse*100)+'%'
  inc.children[2].textContent=roster[shaker.id].name.toUpperCase()+' · QUAKE IN '+(Math.ceil(10*warning)/10).toFixed(1)+'s'
 }
 $('mirror').hidden=!lookingBack(p)
 // The same predicate drives the pink drink and the preview. No mystery misses.
 const nearby=p.item===1&&!trial?cars.filter(o=>inRange(p,o)&&!o.guard):[]
 const reach=$('range'),ids=nearby.map(o=>o.id).join('-')+(p.item===1&&!trial?'!':'')
 if(reach.dataset.ids!==ids){
  reach.dataset.ids=ids
  reach.innerHTML=!ids?'':nearby.length?'IN RANGE '+nearby.map(o=>portraits[o.id]).join(''):'BOOST ONLY'
 }
 if(!chase)setText($('score'),views>1?'P'+(p.i+1)+' · '+roster[p.id].name:formatScore(time))
 if(!trial)markup($('place'),rank+'<small>'+['','ST','ND','RD','TH'][rank]+'</small>')
 $('heatName').hidden=!cup||time>1.3
 if(!$('heatName').hidden)setText($('heatName'),circuits[heat].name.toUpperCase())
 if(!chase)setText($('lap'),cup?'HEAT '+(heat+1)+' / 3':trial?'TIME TRIAL':'LAP '+p.lap+' / '+laps)
 if(trial){
  markup($('place'),bottle?'<small>'+((p.s-ghostS)>=0?'+':'')+Math.round(p.s-ghostS)+' M</small>':'')
 }
 markup($('speed'),Math.round(p.v*3.6)+' <small>KM/H</small>')
 if($('pocket').className!=='drink'+p.item)$('pocket').className='drink'+p.item
 markup($('pocket'),p.item?'<b>'+['X','E','O','↵'][p.i]+'</b> '+items[p.item]:'')
 setText($('pop'),countdown>0?Math.ceil(countdown/.62):p.finish?'FINISHED!':chase&&time>42?Math.ceil(chaseLength-time):p.noticeTime>0?p.notice:!p.v&&time>1?['↑ GAS','W GAS','I GAS','8 GAS'][p.i]:finishTimer>0?Math.ceil(finishTimer)+' s':'')
 driftGauge(p,$('charge'),cue)
 $('mirror').classList.toggle('under',chase||!!shaker)
 chaseHUD(p,$)
 wind(p,$);mapHUD($,p)
}
function renderRace(){
 const w=views===1?innerWidth:Math.floor(innerWidth/2),h=views<3?innerHeight:Math.floor(innerHeight/2)
 const racing=state==='playing'||state==='paused'||state==='help'&&_helpFrom==='paused'
 if(views>1)renderer.setScissorTest(true)
 for(let i=0;i<views;i++){
  const cam=cams[i],p=cars[i],x=i%2*w,y=innerHeight-h*(1+Math.floor(i/2))
  const viewDir=lookingBack(p)?-1:1
  for(let o of cars){
   const delta=mod(o.s-p.s+lengthM/2,lengthM)-lengthM/2
   o.obj.visible=racing?(p===o||(!trial&&!o.finish&&(viewDir*delta>=-3.6||abs(o.x-p.x)>3.65)&&abs(delta)<175)):o.i===hero
   if(o.obj.visible){const far=racing&&p!==o&&abs(delta)>(views>=3?0:views===2?6:16);o.kart.detail(far);o.kart.toon?.detail(far||racing&&views>=3)}
  }
  for(let d of drinks){
   const delta=mod(d.s-p.s+lengthM/2,lengthM)-lengthM/2
   d.base.visible=!d.reset&&viewDir*delta>-2.55&&viewDir*delta<195
  }
  const ahead=tabS-mod(p.s,lengthM)
  for(const [j,g] of tabs.entries()){
   g.visible=racing&&j===p.lap-1&&ahead>-.6&&ahead<172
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
    '<span>'+roster[p.id].name+'</span><small>'+(p.human?'P'+(p.i+1):'CPU')+
    '</small><em></em><span></span></div>').join('')
 }
 const stamp=chase?Math.ceil(chaseLength-time)+' s':formatScore(time)
 setText(board.firstChild.lastChild,stamp)
 for(const [rank,p] of sortedCars().entries()){
  const row=board.children[p.i+1],status=row.children[4]
  if(row.style.order!==String(rank+1))row.style.order=rank+1
  setText(row.firstChild,String(rank+1))
  const badge=chase?holder===p?'CARRIER':p.takes+(p.takes===1?' grab':' grabs'):
   p.finish?'FINISHED':p.item===1?'QUAKE':p.item===2?'JETS':p.boost?'BOOST':''
  setText(status,badge)
  if(status.dataset.badge!==badge)status.dataset.badge=badge
  setText(row.lastChild,chase?p.kept.toFixed(2)+' s':p.finish?formatScore(p.finish):Math.ceil(finishLine-p.s)+' m left')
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
 const n=title?1:seats
 if(views!==n){views=n;layout()}
 for(let p of cars)hud(p,huds[p.i])
 liveBoard()
 for(let i=0;i<views;i++)moveCamera(cams[i],title?cars[hero]:cars[i],dt,title)
 mixSound(player)
}
// Motor, intake noise and the whistle from the pressure valve. No audio files.
let motor
function mixSound(p){
 if(!_audio||_audio.state!=='running')return
 const a=_audio
 if(!motor){
  const volume=a.createGain(),rev=a.createOscillator(),bass=a.createOscillator(),filter=a.createBiquadFilter(),wind=a.createGain(),valve=a.createOscillator(),squeal=a.createGain()
  rev.type='sawtooth';bass.type='triangle';valve.type='sine'
  volume.gain.value=wind.gain.value=squeal.gain.value=0
  filter.type='lowpass';filter.frequency.value=310
  rev.connect(filter);bass.connect(filter);filter.connect(volume).connect(a.destination)
  valve.connect(squeal).connect(a.destination)
  const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),arr=buf.getChannelData(0),src=a.createBufferSource(),hiss=a.createBiquadFilter()
  for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1
  src.buffer=buf;src.loop=true;hiss.type='bandpass';hiss.frequency.value=1150;src.connect(hiss).connect(wind).connect(a.destination)
  rev.start();bass.start();valve.start();src.start()
  motor={rev,bass,volume,wind,valve,squeal,filter,hiss}
 }
 const active=state==='playing'&&!_muted&&document.hasFocus(),speed=clamp(p.v/64)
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
