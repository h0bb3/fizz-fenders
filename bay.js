// Signed curvature drives both banking and handling.
const width=9.6,mod=(a,b)=>((a%b)+b)%b,sampleCount=1600,seaLevel=-4
const Y=V(0,1,0)
function plotCircuit(spec){
 const route=new T.CatmullRomCurve3(spec.points.map(a=>V(...a)),true,'catmullrom',.55)
 route.arcLengthDivisions=3500
 const lengthM=route.getLength()
 const at=s=>route.getPointAt(mod(s/lengthM,1))
 const tangent=(s,d=1)=>at(s+d).sub(at(s-d)).normalize()
 function bend(s,d=15){
  const a=tangent(s-d,5),b=tangent(s+d,5)
  return (a.x*b.z-a.z*b.x)/(2*d)
 }
 // Distribute roll over the approach and exit. On a bank the outside lane
 // must travel farther vertically, so constrain the slope as well as the angle.
 const rawFrames=Array.from({length:sampleCount},(_,i)=>{
  const s=i*lengthM/sampleCount,k=bend(s)
  return {p:at(s),f:tangent(s),k,angle:.87*Math.tanh((k*.29+bend(s,29)*.71)*68)}
 })
 function smoothed(i,key,radius){
  let total=0,weight=0
  for(let j=-radius;j<=radius;j++){
   const w=.5+.5*cos(j*PI/radius)
   total+=w*rawFrames[mod(i+j,sampleCount)][key];weight+=w
  }
  return total/weight
 }
 const roll=rawFrames.map((_,i)=>smoothed(i,'angle',46)*1.066*(spec.bank||1))
 // A road that is not diving keeps its lower edge out of the water. Where the bank would put it under, the roll is
 // held back. The first 16 m beside a dive are excluded when that limit is computed: there the road comes up
 // through the surface. The limit is then eased in over 15 m to either side, which does reach into those 16 m.
 const metre=sampleCount/lengthM,near=Math.round(16*metre),ease=Math.round(15*metre)
 const dives=rawFrames.map(t=>t.p.y<seaLevel)
 let dry=rawFrames.map(({p},i)=>{
  if(dives[i])return 1
  for(let j=-near;j<=near;j++)if(dives[mod(i+j,sampleCount)])return 1
  return Math.min(1,Math.asin(clamp((p.y-seaLevel-.6)/width))/Math.max(1e-6,abs(roll[i])))
 })
 if(dry.some(v=>v<1)){
  const least=dry.map((_,i)=>{let v=1;for(let j=-ease;j<=ease;j++)v=Math.min(v,dry[mod(i+j,sampleCount)]);return v})
  dry=least.map((_,i)=>{
   let total=0,weight=0
   for(let j=-ease;j<=ease;j++){const w=.5+.5*cos(j*PI/(ease+1));total+=w*least[mod(i+j,sampleCount)];weight+=w}
   return total/weight
  })
 }
 const frames=rawFrames.map(({p,f,k},i)=>{
  const angle=roll[i]*dry[i]
  const r=f.clone().cross(Y).normalize().applyAxisAngle(f,angle)
  const u=r.clone().cross(f).normalize()
  return {p,r,u,f,k,angle,q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,u,f.clone().negate()))}
 })
 const wet=frames.map((t,i)=>t.p.y<seaLevel?i:-1).filter(i=>i>=0)
 return {frames,lengthM,jumpS:lengthM*spec.jump,
  diveIn:wet.length?Math.round(wet[0]*lengthM/sampleCount):Infinity,
  diveOut:wet.length?Math.round(wet.at(-1)*lengthM/sampleCount):Infinity}
}
let zone=0
const glideSeconds=()=>circuits[zone].glide??1.12
const tabOffset=()=>circuits[zone].tab??35
const glideLift=air=>sin(clamp(air/glideSeconds())*PI)
let {frames,lengthM,jumpS,diveIn,diveOut}=plotCircuit(circuits[0])
function track(s,x=0,y=0){
 const t=mod(s/lengthM,1)*sampleCount,i=Math.floor(t),a=frames[i],b=frames[(i+1)%sampleCount],l=t-i
 const p=a.p.clone().lerp(b.p,l),r=a.r.clone().lerp(b.r,l),u=a.u.clone().lerp(b.u,l),f=a.f.clone().lerp(b.f,l)
 return {p:p.addScaledVector(r,x).addScaledVector(u,y),r,u,f,q:a.q.clone().slerp(b.q,l),k:mix(a.k,b.k,l),angle:mix(a.angle,b.angle,l)}
}
function post(g,s,x,y=0){
 const a=track(s,x,y),m=group(g);m.position.copy(a.p);m.quaternion.copy(a.q);return m
}
function roadCanvas(c,w,h){
 let grad=c.createLinearGradient(0,0,w,0)
 for(let [t,col] of [[0,'#241e47'],[.11,'#484476'],[.4,'#615985'],[.63,'#615986'],[.9,'#474474'],[1,'#241e47']])grad.addColorStop(t,col)
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 if(circuits[zone].theme){c.fillStyle=circuits[zone].theme===1?'#68153062':'#21114f88';c.fillRect(0,0,w,h)}
 for(let i=0;i<1300;i++){
  c.fillStyle=random()<.5?'#16153a09':'#ffecd909'
  c.fillRect(random()*w,random()*h,random()*6,random()*420)
 }
 let pixels=c.getImageData(0,0,w,h)
 for(let i=0;i<pixels.data.length;i+=4){
  const n=(random()-.5)*16
  for(let j=0;j<3;j++)pixels.data[i+j]+=n
 }
 c.putImageData(pixels,0,0)
 for(let i=0;i<2;i++){
  c.save();if(i){c.translate(w,0);c.scale(-1,1)}
  c.fillStyle=tone('#ff4862','#ff6804','#a444eb');c.fillRect(0,0,52,h)
  c.fillStyle='#ffedd7'
  for(let j=0;j<8;j++)c.fillRect(0,j*h/8,52,h/16)
  c.fillRect(64,0,7,h)
  c.fillStyle='#fef2fa56';c.fillRect(81,0,2,h)
  c.fillRect(350,0,7,142);c.fillRect(350,h/2,7,142)
  c.fillStyle='#201c3d33';c.fillRect(114,0,3,h);c.fillRect(287,0,3,h)
  // A pair of strokes and a gap every 6.4 m. Paint them into the
  // asphalt so the cadence stays tied to speed, even on a steep climb.
  for(let j=0;j<3;j++){
   c.save();c.translate(88,(j+.16)*h/3);c.transform(1,-.48,0,1,0,0)
   c.fillStyle='#fff6dc88';c.fillRect(0,0,77,18)
   c.fillStyle='#fff6dc4a';c.fillRect(0,31,53,11)
   c.restore()
  }
  c.restore()
 }
 c.fillStyle='#13173b66';c.fillRect(0,0,w,3)
}
// A course may leave the road out for a stretch after its jump. Metres
// from the lip, e.g. gap:[4,60]. Its scenery draws what the karts fly over.
function roadGap(){
 const gap=circuits[zone].gap
 return gap?[jumpS+gap[0],jumpS+gap[1]]:[Infinity,Infinity]
}
function strip(x,y,x2,y2,mat,repeat=1,s0=0,s1=lengthM,steps=800,whole=false){
 // A twisting bank is not a plane. Subdivide across it to match the
 // continuously varying frame used by the tires and contact shadows.
 const geo=new T.BufferGeometry(),p=[],uv=[],idx=[],lanes=y<0&&y2<0?1:abs(x-x2)>12?10:1
 // Every strip breaks at exactly the same two stations.
 const [gapIn,gapOut]=whole?[Infinity,Infinity]:roadGap(),stations=[]
 for(let i=0;i<=steps;i++)stations.push(mix(s0,s1,i/steps))
 for(const s of [gapIn,gapOut])if(s>s0&&s<s1)stations.push(s)
 stations.sort((a,b)=>a-b)
 for(const [i,s] of stations.entries()){
  const t=(s-s0)/(s1-s0),a=track(s,x,y).p,b=track(s,x2,y2).p
  const open=i&&(s+stations[i-1])/2>gapIn&&(s+stations[i-1])/2<gapOut
  for(let col=0;col<=lanes;col++){
   const k=col/lanes,j=i*(lanes+1)+col
   p.push(mix(a.x,b.x,k),mix(a.y,b.y,k),mix(a.z,b.z,k))
   uv.push(k,t*repeat)
   if(col&&i&&!open){
    const l=j-lanes-1
    idx.push(l-1,l,j-1,j-1,l,j)
   }
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
 mat.side=T.DoubleSide
 return mesh(world,geo,mat)
}
function billboard(txt,bg,fg,w=768,h=192){
 return print(texture(w,h,(c,w,h)=>{
 c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle'
 c.translate(w*.5,h*.53);c.transform(1,0,-.14,1,0,0)
 c.font=h*.83+'px Lilita, sans-serif';c.fillText(txt,0,0,w*.9)
 }),{side:T.DoubleSide})
}
const tone=(day,hot,night)=>[day,hot,night][circuits[zone].theme]
let world,sky,sea
function buildBay(){
 world=group(scene)
 const entry=track(diveIn===Infinity?0:diveIn).p,exit=track(diveOut===Infinity?0:diveOut).p
 sky=mesh(world,new T.SphereGeometry(480,40,22),new T.ShaderMaterial({
  defines:{REGION:circuits[zone].theme},side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 dir;void main(){
   vec3 d=normalize(dir);float t=smoothstep(-.05,.55,d.y);
   vec3 c=mix(vec3(1.,.959,.77),vec3(.23,.85,1.),smoothstep(-.08,.24,d.y));
   c=mix(c,vec3(.045,.43,.98),t*.88);
   c+=vec3(.45,.32,.13)*pow(max(0.,dot(d,normalize(vec3(-.6,.41,-.5)))),10.);
   #if REGION == 1
   c=mix(vec3(1.,.72,.23),vec3(.78,.08,.28),smoothstep(.0,.39,d.y));
   c=mix(c,vec3(.31,.035,.23),smoothstep(.32,.68,d.y));
   float sun=length(d-normalize(vec3(-.72,.26,.56)));
   c+=vec3(.5,.8,.33)*smoothstep(.24, .93,1.-sun);
   c=mix(c,vec3(1.,1.,.77),1.-smoothstep(.134,.137,sun));
   #elif REGION == 2
   c=mix(vec3(.44,.145,.59),vec3(.105,.091,.337),smoothstep(-.075,.23,d.y));
   c=mix(c,vec3(.028,.046,.16),smoothstep(.2,.62,d.y));
   float a=atan(d.x,d.z);
   float band=.28+.058*sin(a*5.)+.038*sin(a*9.);
   c+=vec3(.04,.74,.54)*exp(-abs(d.y-band)*17.)*(.44+.19*sin(a*12.)+.11*sin(a*38.));
   float moon=length(d-normalize(vec3(.77,.42,-.45)));
   c+=vec3(.1,.35,.32)*exp(-moon*5.);
   c=mix(c,vec3(.75,1.,.86),1.-smoothstep(.105,.107,moon));
   #endif
   c=mix(c,vec3(.01,.53,.73),smoothstep(0.,13.,-cameraPosition.y));gl_FragColor=vec4(c,1.);}`
 }))
 sky.renderOrder=10
 sea=mesh(world,new T.PlaneGeometry(1100,1100),new T.ShaderMaterial({
  defines:{REGION:circuits[zone].theme},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  uniforms:{time:{value:0},entry:{value:new T.Vector2(entry.x,-entry.z)},exit:{value:new T.Vector2(exit.x,-exit.z)}},vertexShader:`varying vec2 p;void main(){p=position.xy+vec2(150.,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform float time;uniform vec2 entry,exit;void main(){
  float d=distance(vec2(cameraPosition.x,-cameraPosition.z),p);
  float a=sin(p.x*.27+time)+sin(p.y*.54)+sin(.6*p.y+.24*p.x+time);
  float b=sin(.99*p.y+.67*p.x-time)+sin(p.y*.87-.82*p.x+time)+cos(.51*p.x);
  vec3 c=mix(vec3(.015,.65,.82),vec3(.09,.95,.85),.5+.25*a);
  c+=vec3(.53,.43,.36)*smoothstep(2.4,2.52,b);
  float alpha=1.;
  if(gl_FrontFacing){
   // Fade the surface right at the two dive gates to keep the road legible.
   float corridor=min(distance(p,entry),distance(p,exit));
   alpha=.16+.84*smoothstep(12.,38.,corridor);
  }else{
   c=mix(vec3(.015,.38,.72),vec3(.11,.91,.94),(1.-smoothstep(10.,120.,d)))+.14*a+.06*b;
   alpha=.12+.88*smoothstep(12.,38.,distance(p,exit))*smoothstep(1.,8.,-4.-cameraPosition.y);c+=vec3(.4,.36,.15)*smoothstep(2.16,2.52,b);
  }
  #if REGION == 1
  float boil=.5+.24*(a+.61*sin(.164*p.x+.17*p.y-time*1.35));
  vec3 syrup=mix(vec3(.48,.045,.116),vec3(1.,.265,.028),smoothstep(.0,.48,boil));
  syrup=mix(syrup,vec3(1.,.86,.11),smoothstep(.68,.77,boil));
  syrup+=vec3(.43,.36,.15)*smoothstep(2.4,2.52,b);
  gl_FragColor=vec4(mix(syrup,vec3(1.,.51,.19),smoothstep(60.,285.,d)),1.);
  #else
  #if REGION == 2
  c=gl_FrontFacing?mix(vec3(.052,.073,.28),vec3(.065,.302,.71),c.r+.15*a)+vec3(.33,.86,.54)*smoothstep(2.11,2.26,b):c*vec3(.49,.74,.94);
  gl_FragColor=vec4(mix(c,gl_FrontFacing?vec3(.34,.18,.61):vec3(.01,.12,.43),smoothstep(46.,280.,d)),alpha);
  #else
  gl_FragColor=vec4(mix(c,gl_FrontFacing?vec3(1.,.94,.76):vec3(.01,.48,.67),smoothstep(46.,280.,d)),alpha);
  #endif
  #endif
 }`
 }),150,-4,0);sea.rotation.x=-PI/2
 const road=texture(1024,1024,roadCanvas);road.wrapT=T.RepeatWrapping
 strip(-width,0,width,0,new T.MeshLambertMaterial({map:road}),Math.round(lengthM/19.2))
 const rails=texture(1024,128,(c,w,h)=>{
  c.fillStyle='#152046';c.fillRect(0,0,w,h)
  c.fillStyle='#4b4a81';c.fillRect(0,28,w,40)
  c.fillStyle=tone('#11cdd0','#ff6615','#9d43ff');c.fillRect(0,10,w,18);c.fillStyle=tone('#85fff0','#ffdf41','#ef84ff');c.fillRect(0,8,w,9)
  c.fillStyle='#fff4dc';c.fillRect(0,82,w,6)
  c.fillStyle='#ff4a67';c.fillRect(0,98,w,24);c.fillRect(0,0,60,h)
  c.fillStyle='#ffd03e';c.fillRect(60,0,15,h)
  c.fillStyle='#fffbe0';for(let i=0;i<4;i++){c.fillRect(150+i*250,39,80,11)}
 });rails.wrapT=T.RepeatWrapping;rails.wrapS=T.RepeatWrapping;rails.rotation=PI/2;rails.center.set(.5,.5)
 const railMat=print(rails)
 const edge=light(tone(ice,0xffac20,0xff72c4)),base=paint(ink)
 for(let d of [-1,1]){
  const x=d*width
  strip(x,0,x,1.02,railMat,96);strip(x,1.02,x+.5*d,1.02,edge)
  strip(x+.5*d,1.02,x+.5*d,-1.45,base);strip(x+.52*d,-.73,x+.52*d,-1.18,light(punch))
 }
 strip(-10,-1.4,10,-1.4,base,1,0,lengthM,260)
 const check=print(texture(512,64,(c,w,h)=>{for(let i=0;i<24;i++)for(let j=0;j<3;j++){c.fillStyle=(i+j)%2?'#fff5d5':'#16143c';c.fillRect(i*w/24,j*h/3,23,22)}}))
 strip(-8.6,.026,8.6,.026,check,1,-1,1,5)
 const deco=group(world),arch=post(world,0,0)
 world.userData.gantry=arch
 // Sink the uprights into the rail. Join each to the unchanged centre sign.
 const leg=width+1,inner=6.7,outer=leg+.9,wing=(inner+outer)/2
 for(let d of [-1,1]){
  for(let i=0;i<3;i++)box(arch,[ink,punch,vanilla][i],d*leg,4,0,1.6-i*.43,8+i*.2,1.3+i*.2)
  box(arch,ink,d*wing,8.35,0,outer-inner,2,1.2)
  for(const face of [-1,1]){
   const flag=panel(arch,check,d*wing,8.35,face*.64,outer-inner-.2,1.55)
   if(face<0)flag.rotation.y=PI
  }
 }
 box(arch,ink,0,8.4,0,14.4,3.4,1.6)
 box(arch,gold,0,8.4,0,14,3.15,1.75)
 panel(arch,billboard('FIZZ FENDERS','#ff3058','#fff5dc',1024,206),0,8.4,.91,13.7,2.81)
 // The rear view sees the far side of the arch.
 panel(arch,billboard('FIZZ FENDERS','#fff5dc','#ff3058',1024,206),0,8.4,-.91,13.7,2.81).rotation.y=PI
 const arrows=[-1,1].map(d=>print(texture(256,128,c=>{
  c.fillStyle='#221642';c.fillRect(0,0,256,128);c.fillStyle='#ffb917'
  if(d<0){c.translate(256,0);c.scale(-1,1)}
  for(let i=0;i<3;i++){c.beginPath();for(let [x,y] of [[0,0],[43,0],[90,64],[43,128],[0,128],[47,64]])c.lineTo(i*84+x,y);c.fill()}
 })))
 const labels=[billboard('FIZZ!','#fa245b','#fff5cb'),billboard('SURF','#092446','#52ffe2'),billboard('POP!','#ffb419','#461638')]
 const [gapIn,gapOut]=roadGap()
 // Close the open section at both ends of a gap.
 for(const [s,d] of [[gapIn,-1],[gapOut,1]])if(isFinite(s)){
  const cap=post(deco,s+d*.12,0)
  box(cap,ink,0,-.72,0,21.04,1.46,.24)
  for(const side of [-1,1])box(cap,punch,side*9.85,.51,0,.54,1.02,.24)
  box(cap,vanilla,0,-.1,d*.02,19.2,.2,.3)
 }
 // A support never stands in a road that passes below it.
 const crossing=(a,s)=>frames.some((f,j)=>j%2===0&&f.p.y<a.y-3&&Math.hypot(f.p.x-a.x,f.p.z-a.z)<16&&
  abs(mod(j*lengthM/sampleCount-s+lengthM/2,lengthM)-lengthM/2)>40)
 const pennant=new T.BufferGeometry()
 pennant.setAttribute('position',new T.Float32BufferAttribute([-.66,0,0,0,-1.4,0,.66,0,0,.66,0,0,0,-1.4,0,-.66,0,0],3))
 pennant.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,-1,0,0,-1,0,0,-1],3))
 const flags=tone([punch,gold,ice,vanilla],[0xffe14a,vanilla,0xff5a1f,0x2a1a4a],[0xff39c7,ice,gold,vanilla]).map(light)
 const streak={[-1]:0,1:0}
 for(let i=0;i<100;i++){
  const s=i*lengthM/100,a=track(s),k=a.k,soon=track(s+30).k
  let warned=false
  if(s>gapIn-1&&s<gapOut+1)continue
  for(let d of [-1,1]){
   const b=post(deco,s,d*9.94)
   box(b,ink,0,1.1,0,.5,2.24,.5)
   box(b,light(vanilla),0,1.98,0,.54,.42,.55)
   // Boards stand on legs above the posts, so no post covers an arrow or a letter,
   // and a board seen from behind shows its back instead of mirrored letters.
   // Arrows start 30 m before a sharp bend, so a change of direction over a crest or under water is announced in time.
   if(d*k<-.013||d*soon<-.013){
    warned=true
    // Three boards announce a bend. Round a long one every second post is enough, since a wall of them
    // filled a quarter of the screen from the outside line. They stand 2.6 m beyond the rail for the same reason.
    if(++streak[d]>3&&streak[d]%2===0)continue
    const sign=group(b,d*2.6,3.78,0);sign.rotation.y=-d*1.22
    box(sign,punch,0,0,-.11,4.72,2.14,.21)
    panel(sign,arrows[d<0?1:0],0,0,.02,4.5,1.93)
    for(const x of [-1.55,1.55])box(sign,ink,x,-2.1,-.11,.3,2.1,.3)
   }else if(streak[d]=0,i&&i%4===0){
    const sign=group(b,d*.95,3.66,0);sign.rotation.y=-d*1.46
    panel(sign,labels[(i/4+1)%3],0,0,0,8.8,2.25)
    box(sign,ink,0,0,-.1,8.96,2.41,.16)
    for(const x of [-3.1,3.1])box(sign,ink,x,-2.1,-.1,.3,2.1,.3)
   }
  }
  // Pennants on drinking straws hang over the calm stretches, where little else tells how fast the road goes by.
  const fromLip=mod(s-jumpS+lengthM/2,lengthM)-lengthM/2
  if(i%2&&!warned&&a.p.y>1.5&&[-12,0,12].every(d=>abs(track(s+d).k)<.0125)&&(fromLip<-14||fromLip>glideSeconds()*66+10)&&
   !circuits[zone].quiet?.some(([from,to])=>s>=from&&s<=to)&&
   !frames.some((f,j)=>j%4===0&&f.p.y>a.p.y+3&&f.p.y<a.p.y+13&&Math.hypot(f.p.x-a.p.x,f.p.z-a.p.z)<15)){
   const line=post(deco,s,0),hang=x=>9.9-1.3*(1-(x/10.75)**2)
   for(const d of [-1,1]){
    cyl(line,vanilla,d*10.75,4.6,0,.2,10.8,.2,6)
    for(const y of [1.5,3.6,5.7,7.8])cyl(line,punch,d*10.75,y,0,.235,.8,.235,6)
   }
   for(let j=0;j<5;j++){const x=-10.75+j*4.3;bar(line,ink,V(x,hang(x),0),V(x+4.3,hang(x+4.3),0),.06,.06,4)}
   for(let j=0;j<11;j++){const x=-8.6+j*1.72;mesh(line,pennant,flags[(j+i)%4],x,hang(x),0)}
  }
  if(i%3===0&&a.p.y>2&&!crossing(a.p,s)){
   const b=group(deco,a.p.x,0,a.p.z)
   cyl(b,0x44437a,0,a.p.y/2-5,0,3.4,a.p.y+1,4.6,10)
   cyl(b,punch,0,a.p.y-5.45,0,4,.9,4,10)
  }
 }
 const ramp=print(texture(512,256,(c,w,h)=>{
  c.fillStyle='#00bfa7';c.fillRect(0,0,w,h);c.fillStyle='#b9ffcf'
  for(let i=-1;i<3;i++){c.beginPath();for(let [x,y] of [[0,100],[256,0],[512,100],[512,150],[256,50],[0,150]])c.lineTo(x,y+i*128);c.fill()}
 }))
 strip(-8.6,.04,8.6,.04,ramp,1,jumpS-8,jumpS,12)
 bake(deco);bake(arch)
 islands();reef();volcano();fixtures()
}
// Group nearby props in short runs instead of giving the entire coast
// one huge bounding sphere. Each camera drops the runs outside its view.
function bakeSectors(root,num,fog=true){
 const pieces=root.children.slice()
 for(let i=0;i<pieces.length;i+=num){
  const piece=group(root)
  for(const g of pieces.slice(i,i+num))piece.add(g)
  bake(piece)
  if(!fog)for(const m of piece.children)m.material.fog=false
 }
}
function islands(){
 const colors=tone([0xff355e,0xff950a,0x793efa,0x06cfba],[0xdf154f,0x71354d,0xc73728,0xff8812],[0xfc279e,0x8062fa,0x234bab,0x08b5bd])
 const leaves=tone([0x007e70,0x00b070,0x8dd736],[0x9b1a35,0xff3f19,0xffc620],[0x1e267e,0x3421ac,0x1473c1])
 const bands=colors.map((col,i)=>billboard(tone(['PIP','ZEST','FIZZ','LIME'],['HEAT','BOIL','HOT!','POP'],['LULU','MOON','NITE','GLOW'])[i],'#'+C(col).getHexString(),'#fff6d6'))
 const islands=group(world),clouds=group(world)
 for(let i=0;i<36;i++){
  const a=i/36*TAU
  let g=group(clouds,155+cos(a)*290,43+random()*54,sin(a)*260)
  g.rotation.y=-a
  for(let j=0;j<6;j++){
   let size=7+random()*14
   pod(g,light(tone(j===0?0xffefdb:0xfffdf3,j===0?0xde473b:0xff8050,j===0?0x402174:0x34266b)),random()*18,random()*10,j*9-22,size*1.3,size*.82,size)
  }
 }
 bakeSectors(clouds,4,false)
 function palm(g,h){
  let top=V(2,h,0)
  bar(g,0x9d4655,V(0,0,0),top,.6,.35,8)
  for(let j=0;j<7;j++){
   let l=group(g,2,h,0);l.rotation.y=j*2.39
   const sp=5+random()*4,dy=random()*3
   bar(l,leaves[j%3],V(0,0,0),V(sp*.52,dy+1,0),.35,1.3,5).scale.z=1.28
   bar(l,leaves[j%3],V(sp*.52,dy+1,0),V(sp,dy-1,0),1.3,.04,5).scale.z=1.28
  }
  for(let j=0;j<3;j++)pod(g,j%2?gold:punch,2+sin(j*2)*.7,h-.3,cos(j*2)*.7,.78)
 }
 function bottle(g,h,i){
  const c=colors[i],r=h*.19
  let body=group(g);body.rotation.z=.14;body.rotation.y=random()*TAU
  cyl(body,c,0,h*.32,0,r,h*.64,r,16)
  cyl(body,c,0,h*.71,0,r*.5,h*.14,r,16)
  cyl(body,c,0,h*.86,0,r*.5,h*.16,r*.5,16)
  cyl(body,vanilla,0,h*.94,0,r*.61,h*.05,r*.61,16)
  cyl(body,punch,0,h*.978,0,r*.63,h*.05,r*.63,16)
  for(let j of [.16,.53])cyl(body,vanilla,0,h*j,0,r*1.02,h*.024,r*1.02,16)
  for(let a of [0,PI]){
   let band=group(body);band.rotation.y=a
   mesh(band,new T.CylinderGeometry(r*1.012,r*1.012,h*.28,12,1,true,-1.47,2.94),bands[i],0,h*.35,0)
  }
 }
 function slice(g,r){
  const l=group(g,0,2,0);l.rotation.set(.16,random()*PI,-.4)
  cyl(l,0xff7b03,0,0,0,r,2,r,24).rotation.x=PI/2
  for(let d of [-1,1]){
   cyl(l,vanilla,0,0,1.03*d,r*.9,.12,r*.9,24).rotation.x=PI/2
   for(let j=0;j<9;j++)mesh(l,new T.CircleGeometry(r*.79,4,j*TAU/9,.617),light(gold),0,0,1.16*d).rotation.y=d<0?PI:0
   cyl(l,vanilla,0,0,d*1.19,r*.12,.16,r*.12,9).rotation.x=PI/2
  }
 }
 const box=new T.Box3()
 for(let i=0;i<68;i++){
  const s=i*lengthM/68,side=i%2?1:-1,a=track(s),v=a.r.clone().setY(0).normalize()
  const b=a.p.clone().addScaledVector(v,(23+random()*16)*side)
  if(a.p.y<-2||frames.some((f,j)=>j%8===0&&Math.hypot(f.p.x-b.x,f.p.z-b.z)<19))continue
  // A course keeps the bay's islands off its own set pieces with clear:[[x,z,radius],...].
  if(circuits[zone].clear?.some(([x,z,r])=>Math.hypot(b.x-x,b.z-z)<r))continue
  let g=group(islands,b.x,-4,b.z);g.rotation.y=-Math.atan2(v.z,v.x)
  const h=4+random()*max(10,a.p.y)
  pod(g,tone(0xf89659,0x642445,0x1b245e),0,0,0,14,h,12)
  pod(g,tone(0xffda73,0xa13d3e,0x6137b7),0,.54*h,0,12,h*.61,11)
  let top=group(g,0,h,0),stand=group(top)
  if(i%4===0||i%5===1)bottle(stand,22+random()*21,i%4)
  else if(i%3===0)slice(stand,8)
  else palm(stand,8+random()*9)
  for(let j=0;j<5;j++)pod(top,leaves[j%3],random()*14-7,0,random()*12-6,3,2+random()*3,3)
  // An island stands 19 m or more from every stretch of road, but a leaning bottle or a palm reaches further.
  // Whatever would stand in the road or hang low over it, on this stretch or on one that passes nearby,
  // steps back on its island, and goes if that is not enough.
  let blame
  const reaches=part=>{
   blame=null
   part.updateMatrixWorld(true)
   part.traverse(m=>{
    if(blame||!m.isMesh)return
    box.setFromObject(m)
    blame=frames.find((f,j)=>j%2===0&&f.p.y-2.6<box.max.y&&box.min.y<f.p.y+8&&
     Math.hypot(max(box.min.x-f.p.x,0,f.p.x-box.max.x),max(box.min.z-f.p.z,0,f.p.z-box.max.z))<10.3)
   })
   return blame
  }
  g.updateMatrixWorld(true)
  for(const back of [4,8,0]){
   if(!reaches(stand))break
   if(!back){top.remove(stand);break}
   stand.position.copy(V(b.x-blame.p.x,0,b.z-blame.p.z).normalize().applyAxisAngle(V(0,1,0),-g.rotation.y).multiplyScalar(back))
  }
  for(const plant of top.children.slice(1))if(reaches(plant))top.remove(plant)
 }
 bakeSectors(islands,6)
 // Distant terraced syrup cliffs.
 const cliffs=group(world)
 for(let i=0;i<52;i++){
  let a=i*TAU/52,x=155+cos(a)*(238+random()*50),z=sin(a)*(210+random()*40),h=18+random()*70
  if(Math.hypot(x-128,z-239)<71)continue
  // A course may reach the ring. A cliff then steps outward until its foot stands clear of the road, whatever the road's height.
  for(let out=0;out<8&&frames.some((f,j)=>j%4===0&&Math.hypot(f.p.x-x,f.p.z-z)<40);out++){x+=cos(a)*14;z+=sin(a)*14}
  cyl(cliffs,tone(0xd35873,0x8d2443,0x25216b),x,h*.4-8,z,11,h,23,9)
  cyl(cliffs,tone(0xffb56e,0xf94728,0x7832b3),x,h*.89-9,z,10,h*.12,12,9)
  pod(cliffs,tone(0x22b698,0xff8f0b,0x09629a),x,h*.95-9,z,11,6,11)
 }
 bake(cliffs)
}
let bubbles,fishShoals=[],reefWorld
function reef(){
 reefWorld=group(world)
 if(!Number.isFinite(diveIn))return
 const coral=group(reefWorld)
 const floor=mesh(reefWorld,new T.PlaneGeometry(550,530),paint(0x0b5991),220,-46,0)
 floor.rotation.x=-PI/2
 // The old delivery route sinks through the sparkling-water reservoir.
 // A course whose scenery furnishes the bed itself says `coral:false`. The mounds are still made, unseen, so that
 // the random sequence, and with it everything built later, stays as it was.
 const mounds=circuits[zone].coral===false?new T.Group():coral
 for(let s=diveIn-33;s<diveOut+26;s+=7){
  const f=track(s)
  for(let d of [-1,1]){
   const here=f.p.clone().addScaledVector(f.r.clone().setY(0).normalize(),d*(17+random()*14))
   const size=8+random()*7,height=11+random()*11
   const base=group(mounds,here.x,-45,here.z)
   pod(base,0x166ba8,0,0,0,size*.9,height,size*.9)
   pod(base,0x118dc0,0,height*.68,0,size*.7,height*.39,size*.7)
   const colors=[0xf54471,0xff963a,0x03e9c5,0xab51ee]
   for(let j=0;j<7;j++){
    const h=3+random()*8,r=.4+random()*.83
    let x=j*1.52-5.3,y=height+h*.45,z=random()*4-2
    const l=group(base,x,y,z)
    l.rotation.z=sin(j*3.41)*.37
    cyl(l,colors[Math.floor(random()*4)],0,0,0,r,h,r*.58,8)
    cyl(l,0x303076,0,h*.5+.02,0,r*.73,.07,r*.68,8)
   }
  }
 }
 // Centre the opening halfway up the 6 m kart and camera clearance.
 // That keeps the feet in the rails without pinching the top of the lane.
 const rise=3
 for(let s of [diveIn-22,diveIn-1,diveOut-8,diveOut+13]){
  const gate=post(coral,s,0,rise)
  gate.scale.x=1.11
  for(let j=0;j<3;j++){
   const hoop=ring(gate,[0x192059,0x3fc9ff,vanilla][j],0,0,j*.67,10.94,[1.34,.83,.365][j],42)
   hoop.scale.y=.98
  }
  for(let j=0;j<9;j++){
   const a=PI*(j+1)/10
   pod(gate,light(j%2?gold:ice),cos(a)*10.78,sin(a)*10.6,1.68,.375)
  }
 }
 const tag=billboard(circuits[zone].theme===2?'MOON DIVE':'DEEP FIZZ','#0c2763','#63ffef')
 panel(post(coral,diveIn-23,0),tag,0,9.43+rise,2.25,10,2.22)
 bakeSectors(coral,14)
 for(let j=0;j<6;j++){
  const shoal=group(reefWorld),g=group(shoal)
  // A school keeps to the side of the road. Closer, its fish swam across the view of the bend ahead.
  const t=track(diveIn+3+j*(diveOut-diveIn-22)/5,j%2?-23:23)
  shoal.position.copy(t.p);shoal.rotation.y=j*.44
  const orange=circuits[zone].theme===2?light(j%3===1?ice:0xff39c7):j%3===1?gold:punch
  for(let i=0;i<6;i++){
   const f=group(g,random()*7,random()*5,random()*9-4)
   const scale=i===0?1.63:.59+random()*.49
   f.scale.setScalar(scale)
   pod(f,orange,0,0,0,1.25,1,.48)
   pod(f,vanilla,-.16,0,0,.36,1.02,.52)
   for(let d of [-1,1]){
    pod(f,vanilla,.64,.27,d*.37,.29)
    pod(f,ink,.68,.26,d*.55,.157)
    pod(f,orange,-1.34,d*.32,0,.68,.32,.24).rotation.z=d*-.61
   }
  }
  bake(g);fishShoals.push({shoal,y:min(-12,t.p.y+7),x:t.p.x,phase:j})
 }
 bubbles=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0x96fff6,transparent:true,opacity:.48,depthWrite:false}),360)
 reefWorld.add(bubbles)
 const m=new T.Matrix4()
 for(let i=0;i<360;i++){
  const t=track(diveIn-15+random()*(diveOut-diveIn+26),(random()>.5?1:-1)*(8+random()*12))
  const r=.055+random()**3*.49
  m.makeScale(r,r,r).setPosition(t.p.x,-40+random()*35,t.p.z)
  bubbles.setMatrixAt(i,m)
 }
}
function reefAnimation(){
 for(const animate of landmarks)animate(clock)
 erupt()
 for(let {shoal,y,x,phase} of fishShoals){
  shoal.position.y=y+sin(clock*1.22+phase)*1.3
  shoal.position.x=x+sin(clock*.65+phase)*3.2
  shoal.rotation.z=.14*cos(clock*2.7+phase)
 }
 if(bubbles)bubbles.position.y=sin(clock*.63)*3.4
}
function atmosphere(cam){
 const wet=clamp((-cam.position.y+2)/12)
 scene.fog.color.set(tone(0xfff3ce,0xff9440,0x46277c)).lerp(C(circuits[zone].theme===2?0x0a347e:0x039cbd),wet)
 scene.fog.density=.0052+.018*wet
 reefWorld.visible=cam.position.y<12
 sun.color.set(tone(0xfff0cc,0xffd999,0xb4bfff)).lerp(C(0x66eeff),wet)
}
let eruption
function volcano(){
 const g=group(world,128,-6,239),crater=group(g)
 g.scale.set(1,.74,1)
 cyl(crater,0x732f67,0,27,0,23,70,63,12)
 cyl(crater,0xb64258,0,59,0,22,17,28,12)
 cyl(crater,light(0xff3f19),0,67,0,22.4,6,24,12)
 cyl(crater,light(0xffcc14),0,71,0,23,4,22,12)
 for(let i=0;i<14;i++){
  const l=group(crater);l.rotation.y=i*TAU/14
  const y=10+25*sin(i*4.52)**2
  pipe(l,light(0xff4a12),[[0,70,22],[1.3,59,26],[-2,48,31],[0,y,60-y*.57]],3.5,9)
  pipe(l,light(0xffb514),[[0,69,25],[1.3,59,29],[-2,48,34],[0,y,63-y*.57]],1.62,9)
  pod(l,0x963c58,0,1,39,22,22,19)
 }
 for(let i=0;i<13;i++)pod(crater,0xff7840,sin(i*3)*11,69+i*1.31,cos(i*3)*12,5,8,6)
 bake(crater)
 eruption=new T.InstancedMesh(unitPod,new T.MeshBasicMaterial(),58)
 g.add(eruption)
 for(let i=0;i<58;i++)eruption.setColorAt(i,C(i%2?gold:0xff6419))
}
function erupt(){
 const m=new T.Matrix4()
 for(let i=0;i<58;i++){
  const t=mod(i*.163+clock*.45,1),h=72+(110+64*sin(i))*t*(1-t),r=13+t*21,d=1+1.6*sin(i*7)**2
  m.makeScale(d,d*1.25,d).setPosition(cos(i*2.4)*r,h,sin(i*2.4)*r)
  eruption.setMatrixAt(i,m)
 }
 eruption.instanceMatrix.needsUpdate=true
}

// A punched, rolled gold can tab. Drivers get the same shot at it even
// when their friends are on a different lap in a neighboring viewport.
let tabs=[]
function buildTab(){
 const outline=new T.Shape()
 outline.moveTo(4.44,0)
 outline.bezierCurveTo(4.44,4.7,3.98,8.52,0,8.52)
 outline.bezierCurveTo(-3.98,8.52,-4.44,4.7,-4.44,0)
 outline.absarc(0,0,4.44,PI,TAU,false)
 const hole=new T.Path()
 hole.absarc(0,0,3.78,0,TAU,true)
 outline.holes.push(hole)
 const metal=new T.ExtrudeGeometry(outline,{steps:1,depth:.29,bevelThickness:.14,bevelSize:.14,bevelSegments:3,curveSegments:26})
 for(let lap of [1,2]){
  const g=post(world,tabS,tabLane({lap}),5.91)
  mesh(g,metal,shiny(0xff9b12))
  ring(g,light(0xffdf14),0,0,.4,4.1,.38,48)
  ring(g,light(vanilla),0,0,.51,3.75,.086,48)
  ring(g,light(0xff8440),0,5.84,.49,1.82,.31)
  cyl(g,light(ink),0,5.84,.56,1.76,.14,1.76,32).rotation.x=PI/2
  ring(g,light(0xffed9b),0,5.84,.71,1.68,.125)
  for(let i=0;i<2;i++)for(let d of [-1,1]){
   box(g,light(ice),d*.455,5.32+i*.92,.75,1.18,.39,.07).rotation.z=-d*.56
  }
  for(let i=0;i<18;i++){
   const k=i*TAU/18
   const dot=orb(g,light(vanilla),4.12*cos(k),4.12*sin(k),.77,.177)
   dot.scale.z=.08
  }
  // The gold lane is exactly the width of the jump target. It belongs to
  // this tab so each split view sees the correct takeoff, even a lap apart.
  const x=tabLane({lap})
  for(const side of [-1,1]){
   const edge=x+side*tabRadius
   for(let j=0;j<13;j++){
    const s=jumpS-64+5*j
    const a=track(s,edge,.10).p,b=track(s+3,edge,.10).p
    g.attach(bar(world,light(gold),a,b,.132,.132,6))
    if(j%2===0&&j<12){
     const m=track(s+1,edge-side*.7,.11).p
     const n=track(s+2.6,edge-side*2.7,.11).p
     g.attach(bar(world,light(gold),m,n,.22,.22,6))
    }
   }
   for(let j=1;j<=9;j++){
    const t=j/10,y=.42+5.25*sin(t*PI*.5)
    const b=track(jumpS+tabOffset()*t,edge,y).p
    g.attach(pod(world,light(j%2?gold:vanilla),b.x,b.y,b.z,j%2?.24:.126))
   }
  }
  bake(g)
  for(const o of g.children){
   o.material.transparent=true
   o.material.depthWrite=false
   o.renderOrder=2
  }
  tabs.push(g)
 }
}
