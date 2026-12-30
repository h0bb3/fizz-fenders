// Animated scenery is updated once per
// frame and shared by every camera, including the underwater schools.
let landmarks=[]
const sceneryBuilders={mill,marina}
function fixtures(){
 const frame=group(world)
 const key=circuits[zone].scenery
 if(key)sceneryBuilders[key](frame)
 if(frame.children.length)bake(frame)
}
function mill(frame){
 const copper=shiny(0xed5730),rim=light(0xffcc30)
 const face=print(texture(512,512,(c,w,h)=>{
  c.translate(w/2,h/2)
  c.fillStyle='#ffefd5';c.fillRect(-256,-256,512,512)
  c.fillStyle='#1b183c';c.font='79px Lilita';c.textAlign='center';c.fillText('PSI',0,163)
  for(let i=0;i<=24;i++){
   c.save();c.rotate((i-12)*.18)
   c.fillStyle=i>=17?'#ff2050':'#221d42'
   c.fillRect(-6,-226,i%3?7:15,i%3?28:51)
   c.restore()
  }
 }))
 for(const s of [238,515,963]){
  const rack=post(frame,s,0)
  for(let d of [-1,1]){
   const column=group(rack,d*11.1,0,0)
   cyl(column,copper,0,4.7,0,1.08,11,1.08,16)
   for(let h of [1.2,2,7.3,9.3]){
    cyl(column,ink,0,h,0,1.22,.47,1.22,16)
    cyl(column,rim,0,h+.25,0,1.26,.14,1.26,16)
   }
   pipe(column,copper,[[0,5,0],[d*2.7,5.2,0],[d*4.52,6,0],[d*4.52,9.77,0]],.66)
   cyl(column,ink,d*4.52,9.6,0,.92,.72)
   cyl(column,rim,d*4.52,10,0,.94,.13)
  }
  bar(rack,copper,V(-11.1,10,0),V(11.1,10,0),1.08)
  bar(rack,ink,V(-11.1,10,.5),V(11.1,10,.5),.85)
  for(let j=-4;j<=4;j++)if(abs(j)>1){
   const b=group(rack,j*2.23,10,1.32)
   for(let i=0;i<2;i++)box(b,rim,i*.43,0,0,.27,1.06,.22).rotation.z=Math.sign(j)*-.42
  }
  cyl(rack,ink,0,10,1,3.3,1.23).rotation.x=PI/2
  ring(rack,rim,0,10,1.53,3.17,.23)
  mesh(rack,new T.CircleGeometry(2.94,40),face,0,10,1.69)
  const needle=post(world,s,0,10),rest=rack.quaternion.clone()
  box(needle,punch,0,1.04,1.78,.24,2.4,.15)
  orb(needle,ink,0,0,1.89,.37,.37,.15)
  bake(needle)
  landmarks.push(t=>{needle.quaternion.copy(rest);needle.rotateZ(-.62-.91*sin(2.3*t+s)-.065*sin(t*24))})
 }
 // Vent steam rises outside the guard rails.
 const vents=[]
 for(const s of [90,167,272,312,380,475,682,838,914,1021]){
  const d=track(s).k>0?-1:1
  const p=track(s,14.4*d).p
  const tube=group(frame,p.x,p.y,p.z)
  cyl(tube,0x762038,0,0,0,1.7,5)
  cyl(tube,rim,0,2.22,0,1.98,.37)
  cyl(tube,ink,0,2.54,0,1.77,.25)
  vents.push(p)
 }
 const steam=new T.InstancedMesh(unitPod,new T.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:.43,depthWrite:false}),vents.length*7)
 world.add(steam);steam.frustumCulled=false
 const m=new T.Matrix4()
 landmarks.push(t=>{
  for(let i=0;i<steam.count;i++){
   const j=Math.floor(i/7),p=vents[j]
   const f=mod(t*.52+i*.141+j*.39,1)
   const r=(.74+1.49*f)*(1-f**6)*(.85+.21*sin(i*7.8))
   m.makeScale(r,1.5*r,r).setPosition(p.x+sin(6*f+j)*1.01,p.y+2.6+f*14,p.z+1.6*f)
   steam.setMatrixAt(i,m)
  }
  steam.instanceMatrix.needsUpdate=true
 })
}
function marina(frame){
 const aqua=light(0x24ffee),pink=light(0xff48ae)
 // Luminous ribbing follows the roll of the closing left-hander.
 for(let i=0;i<11;i++){
  const arc=post(frame,784+i*12,0)
  const curve=new T.TorusGeometry(11.54,.35,6,32,PI)
  for(let [dz,col] of [[-.45,ink],[0,ink],[.42,aqua]]){
   mesh(arc,curve,paint(col),0,0,dz)
  }
  for(let j=0;j<7;j++){
   const a=(1+j)*PI/8
   orb(arc,j===3?pink:aqua,cos(a)*11.48,sin(a)*11.48,.93,.295)
  }
 }
 // The little bell-shaped divers collect bubbles in dangling straws.
 for(let [i,s] of [86,151,204,258,286,328,354,409,460,527,694,758,920,977].entries()){
  const d=i%2===0?1:-1
  const a=track(s,d*(15.7+2.5*sin(i)))
  const g=group(world)
  const size=1.12+.55*sin(i*7.21)**2
  g.position.copy(a.p);g.quaternion.copy(a.q)
  g.rotateY(-d*.62);g.scale.setScalar(size)
  const color=i%3===0?pink:aqua
  orb(g,color,0,0,0,1.43,1.34,1.17)
  ring(g,light(vanilla),0,-.52,0,1.36,.157).rotation.x=PI/2
  for(let side of [-1,1]){
   orb(g,ink,side*.48,.18,1.064,.178,.317,.114)
   orb(g,light(vanilla),side*.48-.033,.31,1.156,.067)
   orb(g,pink,side*.92,-.13,.91,.24,.1,.093)
  }
  for(let j=-2;j<3;j++){
   const x=j*.52
   pipe(g,j%2?color:light(vanilla),[[x,-.55,0],[x-.35,-1.34,-.1],[x,-2.62+sin(j)*.52,.23],[x+.22,-3+sin(j)*.43,0]],.104,9)
   orb(g,color,x+.22,-3+sin(j)*.43,0,.17)
  }
  bake(g)
  const height=g.position.y+(s>235&&s<429?5.5:8.5)
  landmarks.push(t=>{
   g.position.y=height+1.7*sin(i*2.34+t*1.65)
   g.scale.y=size*(1+.085*sin(t*3.3+i))
  })
 }
}
