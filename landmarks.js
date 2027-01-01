// Animated scenery is updated once per
// frame and shared by every camera, including the underwater schools.
let landmarks=[]
const sceneryBuilders={mill,marina}
// What a builder cannot stand without: it reads the stations of its gap or its dive. A new course that borrows one
// without them gets a bare road and not a throw.
const sceneryNeeds={falls:c=>c.gap&&Number.isFinite(diveIn),twist:c=>c.gap,newyear:c=>c.gap}
function fixtures(){
 const frame=group(world)
 const key=circuits[zone].scenery
 if(key&&(!sceneryNeeds[key]||sceneryNeeds[key](circuits[zone])))sceneryBuilders[key](frame)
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
 for(const s of [238,515,893,963]){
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
 // Steam mains run close by both rails of the plain descent, under the third gauge. Critics who compared courses
 // blind read speed from big things beside the rail and from frames to drive through, and not from small lamps.
 for(const d of [-1,1]){
  const pts=[]
  for(let s=863;s<=926;s+=7)pts.push(track(s,d*12.3,s<864||s>925?-3:1.6).p)
  mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length*3,.85,8,false),copper)
  for(let s=873;s<920;s+=6){
   const flange=post(frame,s,d*12.3,1.6)
   ring(flange,ink,0,0,0,.98,.24,12);ring(flange,rim,0,0,.3,1,.1,12)
  }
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
 // A regatta is moored along the home straight, sails close by both rails.
 const cloth=(g,c,pts)=>{
  const geo=new T.BufferGeometry().setFromPoints([...pts,...pts.slice().reverse()].map(a=>V(...a)))
  geo.computeVertexNormals()
  return mesh(g,geo,paint(c))
 }
 for(const [n,[s,d]] of [[962,-1],[977,1],[992,-1],[1007,1],[1022,-1],[1037,1]].entries()){
  const boat=post(frame,s,d*13.4),sea=-track(s).p.y-4,sail=[0xff48ae,0x24ffee,vanilla][n%3]
  pod(boat,ink,0,sea+.5,-2.4,3.4,2.4,11.5)
  cyl(boat,sail,0,sea+1.75,-2.4,2.6,.5,3,10).scale.z=3.3
  cyl(boat,ink,0,(16+sea)/2,0,.2,16-sea,.28,6)
  cloth(boat,sail,[[0,3.1,-.5],[0,3.1,-7.6],[0,15.2,-.5]])
  cloth(boat,vanilla,[[0,3.1,.5],[0,12.4,.5],[0,3.1,4.4]])
  bar(boat,n%2?aqua:pink,V(0,15.2,-.5),V(0,3.1,-7.6),.11,.11,5)
  bar(boat,ink,V(0,3,-8),V(0,3,.2),.14,.14,5)
  pod(boat,n%2?pink:aqua,0,16.3,0,.6,.6,.6)
 }
 // The dive is the harbour seen from below: hulls lie on the surface over the road, anchor chains run down past it to
 // the bed with a mooring lamp on each, and mooring piles line the road, on the outside of both bends and in two rows
 // along the deep straight. A critic found the dive like Splashcap Bay's, and Tobias said yes to this look on
 // 31 December 2026, from a sketch. `coral:false` on the course leaves the reef's mounds out.
 if(Number.isFinite(diveIn)){
  const dark=0x121a44,hues=[0xff48ae,0x24ffee,vanilla,gold],sea=-4,bed=-45.6,deep=group(reefWorld)
  // Level distance from the centre line. An offset given to track() lies in the banked plane, which is nearer in plan.
  const flat=s=>{const a=track(s);return [a,V(a.r.x,0,a.r.z).normalize(),V(a.f.x,0,a.f.z).normalize()]}
  const beside=(s,x)=>{const [a,side]=flat(s);return a.p.clone().addScaledVector(side,x)}
  // A hull has a pointed bow, a full stern and a flat deck.
  const shell=unitPod.clone(),at=shell.attributes.position
  for(let i=0;i<at.count;i++){const z=at.getZ(i);at.setXYZ(i,at.getX(i)*(z>0?1-.82*z*z:1-.3*z*z),min(at.getY(i),.25),z)}
  shell.computeVertexNormals()
  const size=n=>[10+3*sin(n*2.1)**2,3.4+.6*sin(n*1.3)]
  // A boat from below is a pale hull in a lit waterline, with a keel, a rudder and a screw. `turn` is the angle of
  // its bow off the road's own way, to the right when positive. Returns where bow and stern meet the water.
  const hull=(parent,n,s,x,turn=0)=>{
   const [,side,ahead]=flat(s),here=beside(s,x),way=ahead.clone().multiplyScalar(cos(turn)).addScaledVector(side,sin(turn))
   const [long,beam]=size(n),boat=group(parent,here.x,sea,here.z),hue=hues[n%4]
   boat.rotation.y=Math.atan2(way.x,way.z)
   mesh(boat,shell,paint([0xfff1d0,0xffd9ec,0xd4fff6][n%3]),0,.1,0).scale.set(beam,3.2,long)
   mesh(boat,shell,paint(hue),0,.55,0).scale.set(beam*1.04,1.1,long*1.02)
   mesh(boat,shell,light(hue),0,-.1,0).scale.set(beam*1.1,.24,long*1.05)
   box(boat,dark,0,-3.9,long*.02,.36,1.8,long*.6)
   box(boat,dark,0,-3.2,-long*.74,.28,1.6,1.4)
   cyl(boat,gold,0,-2.6,-long*.64,.8,.18,.8,3).rotation.x=PI/2
   // Above the water: a cabin, a mast with a furled sail and a riding light.
   box(boat,hue,0,1.55,-long*.12,beam*.9,1.3,long*.42)
   cyl(boat,vanilla,0,6.2,long*.22,.2,10.6,.26,6)
   bar(boat,[vanilla,0xff48ae,0x24ffee][n%3],V(0,3.3,long*.22),V(0,3.3,-long*.5),.42,.42,6)
   pod(boat,light(hues[(n+1)%4]),0,11.8,long*.22,.6)
   return [1,-1].map(d=>here.clone().addScaledVector(way,d*long*.84).setY(sea-1.2))
  }
  // A mooring pile stands on the bed and carries a lamp above the water. Crown caps have settled on it like barnacles.
  const pile=(g,p,i)=>{
   cyl(g,0x6a55dc,p.x,(bed+2.7)/2,p.z,1.05,2.7-bed,1.25,10)
   for(const [j,y] of [-7,-13,-19,-25,-31].entries())cyl(g,light(hues[(i+j)%2]),p.x,y,p.z,1.16,.6,1.16,10)
   for(const [j,y] of [-10,-16,-22,-28].entries()){
    const a=i*2.4+j*2,cap=cyl(g,[punch,gold,vanilla][(i+j)%3],p.x+cos(a)*1.14,y,p.z+sin(a)*1.14,.6,.2,.68,8)
    cap.rotation.set(PI/2,0,PI/2-a,'ZYX')
   }
   cyl(g,dark,p.x,3.5,p.z,.14,1.7,.14,5)
   pod(g,light(hues[i%2]),p.x,4.6,p.z,.5)
  }
  // A moored boat has a line from each end to the nearest pile.
  const moor=(g,ends,posts)=>{
   for(const end of ends){
    const to=posts.reduce((a,b)=>a.distanceToSquared(end)<b.distanceToSquared(end)?a:b)
    bar(g,vanilla,V(end.x,sea+1,end.z),V(to.x,1.9,to.z),.09,.09,4)
   }
  }
  // Two jetties stand on eight piles each along the outside of the bends, with boats moored on their far side.
  // Each had a ninth pile, at 222 and at 446 m, that stood in an island of the bay, and so did the boat nearest
  // to it. The boats are 20 to 25 m long: these stations leave 2 m of water or more between two, and to an island.
  for(const [from,d,boats] of [[231,-1,[243,264,287]],[374,1,[385,405,422]]]){
   const jetty=group(world),piles=Array.from({length:8},(_,i)=>beside(from+i*9,d*18))
   for(const [i,p] of piles.entries()){
    pile(jetty,p,i)
    if(i){
     const q=piles[i-1],plank=group(jetty,(p.x+q.x)/2,2.45,(p.z+q.z)/2)
     plank.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
     box(plank,0x4a2f9e,0,0,0,3.6,.45,p.distanceTo(q)+1.2)
    }
   }
   for(const [i,s] of boats.entries()){const n=i+(d>0?5:1);moor(jetty,hull(jetty,n,s,d*(20.4+size(n)[1])),piles)}
   bake(jetty)
  }
  // Two rows of piles line the deep straight, with a boat tied up outside every other gap. A driver looks across
  // the inside of a bend at whoever is ahead, and a pile at 17.5 m stood in that line: the first two on the right
  // hid a can and a rival at 330 m from the way into the dive. So each row opens out towards the bend it would
  // stand inside of, the right one at its beginning and the left one at its end.
  const rows=group(world),out=i=>[17.5,17.5,17.5,20,24,30][i]
  for(let i=0;i<6;i++)for(const d of [-1,1]){
   const at=j=>beside(303+j*12,d*out(d>0?5-j:j))
   pile(rows,at(i),i+(d>0))
   if(i%2===(d>0?1:0)&&i<5){
    const n=i+10+(d>0),far=max(out(d>0?5-i:i),out(d>0?4-i:i+1))
    moor(rows,hull(rows,n,309+i*12,d*(far+2.3+size(n)[1])),[at(i),at(i+1)])
   }
  }
  // Three boats ride at anchor over the road. The middle one has a chain from the bow to the right and one from the
  // stern to the left. The first has the stern chain alone and the last the bow chain alone, each on the outside
  // of its bend: the other two hung where a driver looks across the inside, and hid a rival 100 m behind in the
  // look back at the way in, and one 100 m ahead on the way out. A chain is given by the station where it meets
  // the bed (0 for none), chosen so that it passes halfway between two piles, lamp and all. The lamp hangs at
  // kart height.
  const link=new T.TorusGeometry(.55,.12,4,8),iron=paint(0x8794c4),quarter=new T.Quaternion().setFromAxisAngle(V(1,0,0),PI/2)
  for(const [n,[s,bowTo,sternTo]] of [[310,0,287],[334,355,307],[358,378,0]].entries()){
   const ends=hull(rows,n+16,s,0,.9),road=track(s).p.y
   for(const [e,from] of ends.entries()){
    if(!(e?sternTo:bowTo))continue
    const hook=beside(e?sternTo:bowTo,e?-38:38).setY(bed),chain=group(deep),count=Math.round(hook.distanceTo(from)/1.12)
    const place=t=>from.clone().lerp(hook,t).add(V(0,-2.5*sin(t*PI),0))
    let lamp=from
    for(let i=0;i<=count;i++){
     const p=place(i/count),ring=mesh(chain,link,iron,p.x,p.y,p.z)
     ring.quaternion.setFromUnitVectors(V(1,0,0),place(i/count+.01).sub(p).normalize());if(i%2)ring.quaternion.multiply(quarter)
     ring.scale.x=1.35
     if(abs(p.y-road-5)<abs(lamp.y-road-5))lamp=p
    }
    cyl(chain,dark,lamp.x,lamp.y-.8,lamp.z,.5,.6,.7,8)
    orb(chain,light(hues[(n+e)%2]),lamp.x,lamp.y-2.2,lamp.z,1.25)
    // An anchor lies where the chain ends.
    const anchor=group(chain,hook.x,bed,hook.z);anchor.rotation.set(.5,n*1.9+e,.35)
    box(anchor,0x8794c4,0,1.9,0,.5,4.2,.5);box(anchor,0x8794c4,0,3.6,0,3,.4,.4)
    mesh(anchor,new T.TorusGeometry(2,.34,5,10,PI),iron,0,2,0).rotation.z=PI
   }
  }
  bake(rows)
  // Bottles that went overboard stand in the bed where the mounds were, on the inside of the bends and along the
  // far side of the straight. Their caps stay below the road, so the way out of a bend shows over them.
  const lost=group(deep)
  for(const [n,[s,d,drop]] of [[250,1,2],[266,1,4],[283,1,2.5],[345,-1,1],[355,-1,3.5],[371,-1,1.5],[386,-1,4],[401,-1,2],[417,-1,3]].entries()){
   const tall=track(s).p.y-drop-bed,wide=tall*.15,p=beside(s,d*(16+wide+3*sin(n*1.7)**2))
   const bottle=group(lost,p.x,bed,p.z),glass=[0xe0379c,0x3b56d8,0x17b7b0][n%3]
   bottle.rotation.set(.09*sin(n*2.3),n*1.3,.09*cos(n*2.3))
   cyl(bottle,glass,0,tall*.29,0,wide,tall*.58,wide,12)
   cyl(bottle,vanilla,0,tall*.33,0,wide*1.03,tall*.2,wide*1.03,12)
   cyl(bottle,light(hues[n%2]),0,tall*.33,0,wide*1.05,tall*.035,wide*1.05,12)
   cyl(bottle,glass,0,tall*.67,0,wide*.36,tall*.18,wide,12)
   cyl(bottle,glass,0,tall*.85,0,wide*.36,tall*.18,wide*.36,10)
   cyl(bottle,punch,0,tall*.965,0,wide*.46,tall*.05,wide*.46,10)
  }
  // All that is deep is one piece: it is small, and the reef is only drawn from below.
  bake(deep)
  // The reef's schools swam where the piles and chains are now. Here they keep to the open water beyond the boats.
  for(const [j,school] of fishShoals.entries()){
   const p=beside(diveIn+3+j*(diveOut-diveIn-22)/5,j%2?-40:40)
   school.x=p.x;school.shoal.position.z=p.z
  }
 }
 // The little bell-shaped divers collect bubbles in dangling straws.
 // Three float between two mooring piles of the harbour below, at 262, 333 and 355 m: at 258, 328 and 354 m each
 // was in one, or touched it.
 for(let [i,s] of [86,151,204,262.5,286,333,355,409,460,527,694,758,920,977].entries()){
  const d=i%2===0?1:-1
  // The offset lies in the banked road's plane. On a steep bank that is much nearer in plan, so keep 16 m level distance.
  const lean=track(s).r,a=track(s,d*max(15.7+2.5*sin(i),16/Math.hypot(lean.x,lean.z)))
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
// Splashcap Bay. Its crest into the dive hides the sharp left below, so a marker buoy on the outside of that bend
// shows the turn over the water before the road does.
function splashcap(frame){
 const apex=428,before=track(apex-30),ahead=before.f.clone().setY(0).normalize(),at=before.p.clone().addScaledVector(ahead,44)
 const buoy=group(world,at.x,-4.2,at.z),mast=group(buoy)
 buoy.rotation.y=Math.atan2(-ahead.x,-ahead.z)
 // A crown cap floats mouth down and carries a drinking straw for a mast.
 cyl(mast,punch,0,.4,0,4.6,2.4,5.4,18)
 cyl(mast,vanilla,0,1.7,0,4.2,.5,4.6,18)
 for(let i=0;i<18;i++){const a=i*TAU/18;pod(mast,punch,cos(a)*5.3,-.5,sin(a)*5.3,.9,.9,.9)}
 for(let i=0;i<3;i++)cyl(mast,i%2?vanilla:punch,0,2.9+i*1.7,0,.5,1.7,.5,8)
 box(mast,ink,0,10.2,-.12,14.4,6.7,.3)
 const way=track(apex+25).p.clone().sub(track(apex-25).p),left=way.x*ahead.z-way.z*ahead.x>0
 const sign=panel(mast,print(texture(512,256,(c,w,h)=>{
  c.fillStyle='#221642';c.fillRect(0,0,w,h);c.fillStyle='#ffb917'
  if(left){c.translate(w,0);c.scale(-1,1)}
  for(let i=0;i<3;i++){c.beginPath();for(const [x,y] of [[0,18],[84,18],[176,128],[84,238],[0,238],[92,128]])c.lineTo(22+i*160+x,y);c.fill()}
 })),0,10.2,.05,13.8,6.2)
 pod(mast,light(gold),0,14.5,0,1.1,1.1,1.1)
 bake(mast);thinFog(mast,.35)
 // Two straights had open water and far bottles beside them and read as slow. Bendy straws now stand in the water on
 // both sides of the one after the landing and cross over the road, as frames to drive through.
 for(const [n,s] of [786,806,826,846].entries()){
  const arch=post(frame,s,0),sea=-track(s).p.y-4.5,color=[punch,0x16c9b4,gold,punch][n]
  for(const d of [-1,1]){
   const bend=new T.CatmullRomCurve3([[12.6,6.4],[12.5,8.4],[11.4,10.5],[9,12],[5,13],[-2.4,14.2]].map(([x,y])=>V(d*x,y,d*.8))).getSpacedPoints(13)
   for(let j=0;j<13;j++)bar(arch,j%2?vanilla:color,bend[j],bend[j+1],.62,.62,10)
   for(let y=sea,j=0;y<6.4;y+=1.6,j++){const h=Math.min(1.6,6.4-y);cyl(arch,j%2?color:vanilla,d*12.6,y+h/2,d*.8,.62,h,.62,10)}
   for(let j=0;j<4;j++)ring(arch,vanilla,d*12.6,5.2+j*.42,d*.8,.66,.13,12).rotation.x=PI/2
  }
 }
 // Paper parasols as tall as a house lean over the rails of the home straight.
 for(const [n,[s,d]] of [[1042,-1],[1050,1],[1058,-1],[1066,1],[1074,-1],[1082,1],[1090,-1]].entries()){
  const parasol=group(post(frame,s,d*13.6)),sea=-track(s).p.y-4.5,[a,b]=[[punch,vanilla],[0x16c9b4,gold],[gold,punch]][n%3]
  parasol.rotation.z=d*.16
  cyl(parasol,vanilla,0,(10.6+sea)/2,0,.26,10.6-sea,.26,6)
  cyl(parasol,a,0,9.3,0,0,3,6.8,12)
  cyl(parasol,b,0,9.37,0,0,3,7.3,6)
  orb(parasol,ink,0,10.9,0,.4)
 }
 landmarks.push(t=>{mast.rotation.set(.045*sin(t*.9),0,.06*sin(t*.7+1));mast.position.y=.35*sin(t*1.3)})
}
sceneryBuilders.bay=splashcap
// Far set pieces keep a thin haze instead of the full fog, so a course's
// landmark still reads from the other side of the bay.
function thinFog(root,amount=.22){
 root.traverse(o=>{
  if(!o.isMesh)return
  o.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
    `#ifdef USE_FOG
     float haze=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*(cameraPosition.y<-4.?1.:${amount.toFixed(3)}));
     gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);
    #endif`)
  }
  o.material.customProgramCacheKey=()=>'thin'+amount
 })
 return root
}
// Highpour Falls. The fountain tower fills a giant glass through its
// swan neck. The road climbs the syrup line, leaves through the spout over
// the stream and winds down around the glass to its drain.
// Big soap bubbles with a bright rim, one draw call for all of them.
function bigBubbles(count){
 const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,16,10),new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 vertexShader:`varying vec3 N,P;
  void main(){
   vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
   P=p.xyz;N=normalMatrix*mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*p;
  }`,
 fragmentShader:`varying vec3 N,P;
  void main(){
   vec3 n=normalize(N);
   float edge=pow(1.-clamp(dot(n,-normalize(P)),0.,1.),2.2);
   float glint=smoothstep(.975,.99,dot(n,normalize(vec3(-.5,.67,.59))));
   vec3 color=mix(vec3(1.,.72,.82),vec3(1.,1.,.94),clamp(edge+glint,0.,1.));
   gl_FragColor=vec4(color,.05+edge*.8+glint*.85);
  }`
 }),count)
 world.add(bubbles);bubbles.frustumCulled=false;bubbles.renderOrder=2
 return bubbles
}
function falls(frame){
 const cherry=0xff4274,cream=0xfff1d0,lime=0x62cf2a
 const glassAt=V(42,0,96),towerAt=V(174,0,90),pumpAt=V(174,0,-100)
 const flow=(w,h,streaks)=>{
  const map=texture(w,h,c=>{
   c.fillStyle='#ff4274';c.fillRect(0,0,w,h)
   for(let i=0;i<streaks;i++){
    c.fillStyle=['#ff7fa0','#ff2a62','#fff3dc','#ffb1c4'][i%4]
    const x=random()*w,y=random()*h,l=h*(.12+random()*.3),t=2+random()*5
    // Wrap each streak so the scroll never shows a seam.
    for(const dy of [0,-h])c.fillRect(x,y+dy,t,l)
   }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
 }
 // The glass.
 const glass=group(world,glassAt.x,0,glassAt.z)
 glass.scale.set(1.26,1,1.26)
 cyl(glass,0xc9f4f6,0,-5,0,20.4,7,19.6,36)
 cyl(glass,cherry,0,30,0,23.5,64,19.4,36)
 cyl(glass,cream,0,62.6,0,23.7,1.6,23.5,36)
 for(let i=0;i<16;i++){
  const a=i*2.4,r=7+15*((i*.37)%1)
  pod(glass,cream,cos(a)*r,63.3,sin(a)*r,4+2*sin(i*5),1.5,4+2*cos(i*3))
 }
 // Foam runs over the rim in three places.
 for(const [a,len] of [[.5,22],[2.7,15],[4.4,28]])for(let j=0;j<6;j++){
  const y=72-j*len/6,r=25.3-(72-y)*.064
  pod(glass,cream,cos(a+j*.045)*r,y,sin(a+j*.045)*r,3.6-j*.42,3.4,2)
 }
 ring(glass,light(0xf2ffff),0,72,0,25.2,1.15,48).rotation.x=PI/2
 ring(glass,0xc9f4f6,0,-1.6,0,20.3,.9,48).rotation.x=PI/2
 // A striped straw and a wheel of lime on the rim.
 const from=V(-9,58,5),to=V(-33,112,23),step=to.clone().sub(from).multiplyScalar(1/12)
 for(let i=0;i<12;i++)bar(glass,i%2?cream:punch,from.clone().addScaledVector(step,i),from.clone().addScaledVector(step,i+1),2.3,2.3,14)
 bar(glass,punch,to,V(-47,115,33),2.3,2.3,14)
 orb(glass,punch,to.x,to.y,to.z,2.3)
 const wheel=group(glass,18.5,76,-17.5);wheel.rotation.set(0,-.76,.13)
 cyl(wheel,lime,0,0,0,12,2.2,12,28).rotation.x=PI/2
 for(const d of [-1,1]){
  cyl(wheel,cream,0,0,1.14*d,10.9,.14,10.9,28).rotation.x=PI/2
  for(let j=0;j<8;j++)mesh(wheel,new T.CircleGeometry(9.7,4,j*TAU/8+.06,TAU/8-.12),light(0xd4f55a),0,0,1.26*d).rotation.y=d<0?PI:0
  cyl(wheel,cream,0,0,1.3*d,1.3,.14,1.3,10).rotation.x=PI/2
 }
 bake(glass)
 const shell=mesh(glass,new T.CylinderGeometry(25.2,20.3,76,40,1,true),new T.MeshBasicMaterial({color:0xdcfdff,transparent:true,opacity:.2,depthWrite:false}),0,34,0)
 for(const a of [.9,1.12,3.9]){
  const glint=mesh(glass,new T.CylinderGeometry(25.3,20.4,66,2,1,true,a,a===1.12?.03:.085),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}),0,34,0)
  glint.renderOrder=1
 }
 thinFog(glass)
 // Ice turns slowly around the pour.
 const ice=group(world,glassAt.x,63,glassAt.z)
 ice.scale.set(1.26,1,1.26)
 for(let i=0;i<6;i++){
  const a=i*TAU/6+.3,r=i%2?14.5:11,size=8.4+2.4*sin(i*2.1)
  const cube=box(ice,0xd9fbff,cos(a)*r,sin(i*1.7)*1.1,sin(a)*r,size,size,size)
  cube.rotation.set(.5+i,i*.9,.3*i)
  box(ice,light(0xffffff),cos(a)*r,sin(i*1.7)*1.1+size*.2,sin(a)*r,size*.72,size*.72,size*.72).rotation.copy(cube.rotation)
 }
 bake(ice);thinFog(ice)
 landmarks.push(t=>{ice.rotation.y=-t*.11;ice.position.y=63+.7*sin(t*1.3)})
 // The tower.
 const tower=group(world,towerAt.x,0,towerAt.z)
 cyl(tower,0x2b2a63,0,16,0,24,48,27,32)
 cyl(tower,punch,0,41,0,24.8,3,24.8,32)
 cyl(tower,cream,0,68,0,19.5,52,21,32)
 for(let i=0;i<12;i++){
  const a=i*TAU/12
  cyl(tower,shiny(0xdfeef2),cos(a)*20,68,sin(a)*20,1.5,52,1.9,10)
 }
 for(const y of [52,84])cyl(tower,gold,0,y,0,21.6,2.2,21.6,32)
 cyl(tower,punch,0,101,0,27,14,22,32)
 cyl(tower,gold,0,94.6,0,24.2,1.6,23,32)
 cyl(tower,gold,0,108.6,0,27.6,1.6,27.6,32)
 mesh(tower,new T.SphereGeometry(25,32,12,0,TAU,0,PI/2),paint(cream),0,109,0)
 cyl(tower,shiny(0xdfeef2),0,134,0,3.4,8,6,16)
 // Lit windows wind up the shaft on the side of the glide.
 for(let i=0;i<10;i++){
  const a=-3.3+i*.52,y=58+i*2.6
  box(tower,light(0xffd95a),cos(a)*20.6,y,sin(a)*20.6,3,5,1.2).rotation.y=-a+PI/2
 }
 // The swan neck carries the drink over the road to the glass.
 const reach=glassAt.clone().sub(towerAt),span=reach.length(),aim=reach.normalize()
 const neck=[[24,103],[50,131],[.66*span,146],[.88*span,138],[span,120]].map(([d,y])=>[aim.x*d,y,aim.z*d])
 const tip=neck[4]
 pipe(tower,shiny(0xdfeef2),neck,5.2,40)
 for(const [x,y,z] of [neck[0],neck[4]])orb(tower,gold,x,y,z,6.6)
 cyl(tower,gold,tip[0],115.5,tip[2],6.4,5,5.4,20)
 cyl(tower,ink,tip[0],112.6,tip[2],5,1.2,5,20)
 bake(tower);thinFog(tower)
 // The marquee turns around the drum.
 const sign=texture(1024,128,(c,w,h)=>{
  c.fillStyle='#1b1846';c.fillRect(0,0,w,h)
  c.fillStyle='#ffcc18';c.fillRect(0,0,w,9);c.fillRect(0,h-9,w,9)
  c.font='92px Lilita, sans-serif';c.textBaseline='middle';c.textAlign='center'
  c.fillStyle='#fff5d5';c.fillText('HIGHPOUR',w*.27,h*.54)
  c.fillStyle='#46ffe0';c.fillText('ON TAP',w*.76,h*.54)
  c.fillStyle='#ff275a';for(const x of [.52,.995,.005]){c.beginPath();c.arc(w*x,h*.5,17,0,TAU);c.fill()}
 })
 sign.wrapS=T.RepeatWrapping;sign.repeat.x=3
 const marquee=mesh(world,new T.CylinderGeometry(27.9,27.9,10,48,1,true),print(sign),towerAt.x,101,towerAt.z)
 thinFog(marquee)
 // The tap handle rocks on top of the dome.
 const handle=group(world,towerAt.x,137,towerAt.z)
 bar(handle,shiny(0xdfeef2),V(0,0,0),V(0,26,0),2.6,1.7,12)
 orb(handle,punch,0,29,0,6.2,7.4,6.2)
 orb(handle,ink,0,0,0,4.2)
 bake(handle);thinFog(handle)
 // The pour itself, and the stream the karts fly over.
 const pour=flow(256,512,90),stream=flow(512,512,150)
 pour.repeat.set(2,1)
 const column=mesh(world,new T.CylinderGeometry(4.3,5.4,50,20,1,true),print(pour),glassAt.x,88,glassAt.z)
 thinFog(column)
 const splash=new T.InstancedMesh(unitPod,new T.MeshBasicMaterial({color:0xfff4de}),26)
 splash.position.set(glassAt.x,63,glassAt.z);world.add(splash);splash.frustumCulled=false
 thinFog(splash)
 const [gapIn,gapOut]=roadGap()
 stream.repeat.set(1,3)
 const ribbon=strip(-9.75,-.5,9.75,-.5,new T.MeshBasicMaterial({map:stream,transparent:true,opacity:.86,depthWrite:false}),1,gapIn-1,gapOut+2.5,36,true)
 ribbon.renderOrder=1
 // The stream spills over both edges and falls to the bay. The road below dives through it.
 const fall=flow(512,512,170),sheet=[],uv=[]
 for(const side of [-1,1])for(let s=gapIn-1;s<gapOut+1;s+=3){
  const a=track(s,side*9.6,-.6).p,b=track(min(s+3,gapOut+1),side*9.6,-.6).p
  sheet.push(a.x,a.y,a.z,b.x,b.y,b.z,a.x,-4.6,a.z,b.x,b.y,b.z,b.x,-4.6,b.z,a.x,-4.6,a.z)
  const u0=(s-gapIn)/26,u1=(s+3-gapIn)/26
  uv.push(u0,a.y/26,u1,b.y/26,u0,0,u1,b.y/26,u1,0,u0,0)
 }
 const curtain=new T.BufferGeometry()
 curtain.setAttribute('position',new T.Float32BufferAttribute(sheet,3));curtain.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const veil=mesh(world,curtain,new T.MeshBasicMaterial({map:fall,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}))
 veil.renderOrder=1;thinFog(veil,.5)
 for(const side of [-1,1])for(let s=gapIn;s<gapOut;s+=4.4){
  const a=track(s,side*(9.6+2.2*sin(s*3)),0).p
  // No foam in the road that dives through the falls.
  if(frames.some((f,j)=>j%4===0&&f.p.y<3&&Math.hypot(f.p.x-a.x,f.p.z-a.z)<13.5))continue
  pod(frame,cream,a.x,-3.9,a.z,3.2+1.3*sin(s*7),1.5,3.2+1.3*cos(s*5))
 }
 const m=new T.Matrix4()
 landmarks.push(t=>{
  marquee.rotation.y=t*.16
  handle.rotation.z=.42*sin(t*.7);handle.rotation.x=.1*sin(t*1.1)
  pour.offset.y=t*.9;stream.offset.y=t*1.5;fall.offset.y=t*.8;jet.offset.y=-t*1.1
  for(let i=0;i<26;i++){
   const f=mod(t*.8+i*.137,1),a=i*2.4,r=5+f*8.5,size=(1.5+1.1*sin(i*9))*(1-f*f)
   m.makeScale(size,size,size).setPosition(cos(a)*r,1+7*f*(1-f)*(1.5+sin(i*4)),sin(a)*r)
   splash.setMatrixAt(i,m)
  }
  splash.instanceMatrix.needsUpdate=true
 })
 // The road leaves through the spout. The pump inside the summit turn feeds it.
 const chrome=shiny(0xdfeef2)
 const spout=post(frame,jumpS-5,0)
 mesh(spout,new T.CylinderGeometry(12.7,14.4,11,36,1,true),new T.MeshPhongMaterial({color:0xdfeef2,shininess:72,specular:0x888888,side:T.DoubleSide}),0,2.3,0).rotation.x=PI/2
 for(const [z,r,c] of [[-5.5,12.7,gold],[5.5,14.4,gold],[-1.5,13.4,punch]])ring(spout,c,0,2.3,z,r,.62,48)
 const feed=track(jumpS-5,-14.2,4).p,top=track(jumpS-20,0).p.y
 const pump=group(frame,pumpAt.x,0,pumpAt.z)
 cyl(pump,0x2b2a63,0,top/2-4,0,13,top+4,15,24)
 cyl(pump,punch,0,top-1,0,13.6,2.4,13.6,24)
 cyl(pump,cream,0,top+6,0,11,12,12.4,24)
 cyl(pump,gold,0,top+12.6,0,11.8,1.4,11.8,24)
 mesh(pump,new T.SphereGeometry(11,24,8,0,TAU,0,PI/2),chrome,0,top+13,0)
 for(let i=0;i<6;i++)box(pump,light(0xffd95a),cos(i*TAU/6+.4)*11.9,top+6,sin(i*TAU/6+.4)*11.9,2.4,4,1).rotation.y=-(i*TAU/6+.4)+PI/2
 const out=V(pumpAt.x-11,top+8,pumpAt.z+9)
 bar(frame,chrome,out,feed,2.5,2.5,14)
 for(const t of [.1,.5,.9])orb(frame,gold,mix(out.x,feed.x,t),mix(out.y,feed.y,t),mix(out.z,feed.z,t),3.3)
 // A strip of fizz halfway round the ring breaks the long right in two.
 fizzStrips(frame)
 // Foam where the stream meets the road again.
 for(let i=0;i<13;i++)pod(frame,cream,...track(gapOut+1+sin(i*5)*1.6,-9+i*1.5,-.4).p.toArray(),2.1+.7*sin(i*3),1.1,2.3)
 // Two syrup lines run up the climb from their kegs, under chrome hoops.
 const lineIn=136,lineOut=236,lane=13.1,lines=[]
 for(const [d,color,label] of [[1,gold,'LEMON'],[-1,punch,'CHERRY']]){
  const pts=[]
  for(let s=lineIn;s<=lineOut;s+=7)pts.push(track(s,d*lane,1.5).p.toArray())
  const keg=track(lineIn-12,d*25).p
  pts.unshift([keg.x,keg.y+11,keg.z],[mix(keg.x,pts[0][0],.45),keg.y+10,mix(keg.z,pts[0][2],.45)])
  const end=track(lineOut+6,d*lane,1.5).p
  // Both lines end in the pump.
  // The lemon line crosses the road to the pump, so it first rises beside the road, clear of a camera at the rail.
  if(d>0)pts.push([end.x,end.y+9.5,end.z])
  pts.push([mix(end.x,pumpAt.x,.5),end.y+(d>0?13:6),mix(end.z,pumpAt.z,.5)+d*3],[pumpAt.x+d*4,end.y+10,pumpAt.z-8])
  mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),pts.length*3,1.5,8,false),shiny(color))
  for(let s=lineIn+9;s<lineOut;s+=18)ring(post(frame,s,d*lane,1.5),ink,0,0,0,1.72,.36,14)
  const barrel=group(frame,keg.x,0,keg.z)
  cyl(barrel,color,0,keg.y/2+1,0,8.6,keg.y+10,8.6,24)
  for(const y of [-1,keg.y*.5+1,keg.y+3])cyl(barrel,cream,0,y,0,8.9,1.5,8.9,24)
  cyl(barrel,ink,0,keg.y+6.6,0,7.6,1.4,8.6,24)
  cyl(barrel,chrome,0,keg.y+9,0,2.4,4,2.4,12)
  const band=billboard(label,d>0?'#ffcc18':'#ff275a',d>0?'#3b1d4d':'#fff5d5')
  for(const a of [.4,PI+.4])mesh(barrel,new T.CylinderGeometry(8.75,8.75,keg.y*.42,16,1,true,a-1.2,2.4),band,0,keg.y*.5+3.6,0)
  lines.push({d,samples:Array.from({length:Math.floor((lineOut-lineIn)/3)},(_,i)=>track(lineIn+i*3,d*lane,1.5))})
 }
 for(let s=lineIn+24;s<lineOut;s+=31){
  const hoop=post(frame,s,0)
  mesh(hoop,new T.TorusGeometry(lane,.62,6,30,PI),chrome,0,1.5,0)
  mesh(hoop,new T.TorusGeometry(lane,.3,6,30,PI),paint(ink),0,1.5,.7)
  for(let j=1;j<8;j++)pod(hoop,light(j%2?gold:ice),cos(j*PI/8)*lane,1.5+sin(j*PI/8)*lane,-.62,.52)
 }
 // Rings of light ride up both lines.
 const pulses=new T.InstancedMesh(new T.TorusGeometry(1.95,.42,6,14),new T.MeshBasicMaterial({color:0xfff7dc}),18)
 world.add(pulses);pulses.frustumCulled=false
 const spot=new T.Object3D()
 // Big bubbles climb past the bowl and the glass.
 const bubbles=bigBubbles(42)
 const columns=[66,137,205,268,318,352].map(a=>V(glassAt.x+cos(a*PI/180)*102,0,glassAt.z+sin(a*PI/180)*102))
 columns.push(V(glassAt.x-7,62,glassAt.z+9))
 // Three soda guns stand in the bay and top the glass up over the road.
 const jet=texture(128,512,(c,w,h)=>{
  c.fillStyle='#fff';c.fillRect(0,0,w,h)
  for(let i=0;i<60;i++){
   c.fillStyle=i%3?'#ffffffcc':'#00000022'
   const x=random()*w,y=random()*h,l=h*(.1+random()*.25)
   for(const dy of [0,-h])c.fillRect(x,y+dy,3+random()*5,l)
  }
 })
 jet.wrapS=jet.wrapT=T.RepeatWrapping;jet.repeat.set(1,5)
 // Each jet leaves a gun outside the ring, crosses low over the road as a gate and climbs into the glass.
 for(const [deg,color] of [[30,0xa5e636],[102,0xffa21c],[172,0x4fd8ff],[238,0xc58bff]]){
  const a=deg*PI/180,R=82-18*deg/270,road=41-30*deg/270
  const at=(r,y)=>V(glassAt.x+cos(a)*r,y,glassAt.z+sin(a)*r)
  const path=[at(R+23,road-7),at(R+11,road+10),at(R-3,road+17),at((R+34)/2,(road+17+84)/2+7),at(35,84),at(18,66)]
  mesh(world,new T.TubeGeometry(new T.CatmullRomCurve3(path),36,2,8,false),new T.MeshBasicMaterial({map:jet,color}))
  const aim=path[1].clone().sub(path[0]).normalize(),gun=path[0]
  cyl(frame,ink,gun.x,gun.y/2-5,gun.z,3,gun.y+6,4.4,14)
  cyl(frame,color,gun.x,gun.y-5.6,gun.z,3.5,1.6,3.5,14)
  orb(frame,chrome,gun.x,gun.y-1.5,gun.z,5.2)
  bar(frame,chrome,gun.clone().addScaledVector(aim,-2),gun.clone().addScaledVector(aim,6.5),2.9,1.9,14)
  const lip=gun.clone().addScaledVector(aim,6.5),collar=ring(frame,gold,lip.x,lip.y,lip.z,1.9,.5,16)
  collar.quaternion.setFromUnitVectors(V(0,0,1),aim)
  orb(frame,color,gun.x,gun.y+3.6,gun.z,2.3)
 }
 // Ice cubes bob where the road meets the bay, small and well clear of the view down the road.
 const floes=new T.InstancedMesh(unitBox,paint(0xc4f4ff),6)
 world.add(floes);floes.frustumCulled=false
 const berths=[[diveOut+2,38,6.5],[diveOut+18,-36,5.5],[diveOut-22,-40,6],[diveOut-28,42,5],[diveIn-4,-40,6.5],[diveIn+26,-37,5.5]].map(([s,x,size],i)=>({p:track(s,x).p.setY(-4.6),size,i}))
 landmarks.push(t=>{
  for(const [j,{samples}] of lines.entries())for(let i=0;i<9;i++){
   const at=mod(t*5.2+i*samples.length/9+j*3,samples.length-1),k=Math.floor(at),a=samples[k],b=samples[k+1]
   spot.position.copy(a.p).lerp(b.p,at-k);spot.quaternion.copy(a.q)
   spot.scale.setScalar(1+.14*sin(t*6+i));spot.updateMatrix()
   pulses.setMatrixAt(j*9+i,spot.matrix)
  }
  pulses.instanceMatrix.needsUpdate=true
  for(let i=0;i<42;i++){
   const c=columns[i%columns.length],f=mod(t*.07+i*.618,1),size=(1.5+2.3*sin(i*7.3)**2)*min(1,f*9)*(f>.96?1+(f-.96)*9:1)
   m.makeScale(size,size*(1+.06*sin(t*3+i)),size).setPosition(c.x+5*sin(i*2.1+f*9),c.y-3+f*(104-c.y),c.z+5*cos(i*1.3+f*7))
   bubbles.setMatrixAt(i,m)
  }
  bubbles.instanceMatrix.needsUpdate=true
  for(const {p,size,i} of berths){
   spot.position.set(p.x,p.y+.9*sin(t*.9+i*2),p.z)
   spot.rotation.set(.34*sin(i*5)+.05*sin(t*.7+i),i*1.1+t*.03,.3*cos(i*3)+.05*cos(t*.6+i))
   spot.scale.setScalar(size);spot.updateMatrix();floes.setMatrixAt(i,spot.matrix)
  }
  floes.instanceMatrix.needsUpdate=true
 })
}
sceneryBuilders.falls=falls
// A course's `boost` stretches, drawn as a strip of fizz: arrows that run ahead across the road and a lamp on each rail at both ends.
function fizzStrips(frame){
 const arrows=texture(256,256,(c,w,h)=>{
  c.clearRect(0,0,w,h)
  for(const [y,color] of [[0,'#46ffe0'],[128,'#fff9d5']]){
   c.fillStyle=color;c.beginPath()
   c.moveTo(14,y+120);c.lineTo(128,y+52);c.lineTo(242,y+120);c.lineTo(242,y+66);c.lineTo(128,y);c.lineTo(14,y+66)
   c.fill()
  }
 })
 arrows.wrapT=T.RepeatWrapping;arrows.repeat.set(1,1.5)
 for(const [from,to] of circuits[zone].boost||[]){
  const pad=strip(-7.4,.05,7.4,.05,print(arrows,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),1,from,to,6,true)
  pad.renderOrder=1
  for(const x of [-10.3,10.3])for(const s of [from,to]){const lamp=track(s,x,1.5).p;pod(frame,light(ice),lamp.x,lamp.y,lamp.z,.7)}
 }
 landmarks.push(t=>{arrows.offset.y=-t*1.6})
}
// Twist-Off, the Cap Chase ring. Two bottles have lost their caps and the biggest cap of all turns over the crossing.
function twist(frame){
 const hub=V(165,0,15),lobes=[[V(225,0,-45),1],[V(105,0,75),-1]],cream=0xfff1d0,chrome=shiny(0xdfeef2)
 const [gapIn,gapOut]=roadGap()
 // A span of glass carries the leap, so everyone sees who passes below.
 const glass=strip(-9.75,-.5,9.75,-.5,new T.MeshBasicMaterial({color:0xaef6ff,transparent:true,opacity:.3,depthWrite:false}),1,gapIn-1,gapOut+2,20,true)
 glass.renderOrder=1
 for(let s=gapIn;s<gapOut+2;s+=5.3)bar(frame,chrome,track(s,-10.4,-.9).p,track(s,10.4,-.9).p,.36,.36,6)
 for(const x of [-10.4,10.4])for(let s=gapIn-1;s<gapOut+2;s+=6){
  bar(frame,gold,track(s,x,-.5).p,track(min(s+6,gapOut+2),x,-.5).p,.55,.55,8)
  const lamp=track(s+3,x,.5).p
  pod(frame,light(s%12<6?ice:0xff39c7),lamp.x,lamp.y,lamp.z,.6)
 }
 // A strip of fizz on the lower road sends everyone under the glass at full pop.
 fizzStrips(frame)
 // The cap spins like a coin that will not settle.
 const above=track((gapIn+gapOut)/2).p.y+31
 const spin=group(world,hub.x,above,hub.z),cap=group(spin)
 cap.rotation.z=.34
 cyl(cap,gold,0,0,0,15,2.8,15,42)
 cyl(cap,gold,0,-2.5,0,15,2.4,17.6,42)
 cyl(cap,0xe09a00,0,-3.9,0,17.7,.5,17.7,42)
 for(let i=0;i<21;i++){const a=i*TAU/21;pod(cap,light(0xffd84a),cos(a)*17.4,-3.2,sin(a)*17.4,2.3,1.5,2.3)}
 cyl(cap,cream,0,-1.25,0,13.8,.3,13.8,42)
 bake(cap)
 const face=texture(512,512,(c,w,h)=>{
  c.fillStyle='#ffcc18';c.fillRect(0,0,w,h)
  c.translate(w/2,h/2)
  c.fillStyle='#ff275a';c.beginPath();c.arc(0,0,214,0,TAU);c.fill()
  c.fillStyle='#fff5d5';c.beginPath()
  for(let i=0;i<10;i++){const a=i*TAU/10-PI/2,r=i%2?92:206;c.lineTo(cos(a)*r,sin(a)*r)}
  c.fill()
  c.fillStyle='#1b1846';c.font='108px Lilita, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('CAP',0,8)
 })
 for(const [y,turn] of [[1.45,-PI/2],[-1.45,PI/2]])mesh(cap,new T.CircleGeometry(13.6,42),print(face),0,y,0).rotation.x=turn
 const glints=new T.InstancedMesh(unitPod,new T.MeshBasicMaterial({color:0xfff3b0}),14)
 world.add(glints);glints.frustumCulled=false
 // Each bottle stands beyond its lobe, open, and fizzes over.
 const foam=new T.InstancedMesh(unitPod,new T.MeshBasicMaterial({color:0xfff7e6}),36)
 world.add(foam);foam.frustumCulled=false
 const necks=[]
 for(const [[at,turn],color,word,paper,pen] of [[lobes[0],0x35c46b,'TWIST','#fff5d5','#ff275a'],[lobes[1],0xff8a1f,'OFF','#1b1846','#46ffe0']]){
  const out=at.clone().sub(hub).normalize(),base=at.clone().addScaledVector(out,99)
  const bottle=group(frame,base.x,-4,base.z)
  bottle.rotation.set(out.z*-.13,0,out.x*.13)
  cyl(bottle,color,0,24,0,15,48,15,28)
  cyl(bottle,color,0,55,0,6.2,14,15,28)
  cyl(bottle,color,0,69,0,6.2,14,6.2,20)
  cyl(bottle,cream,0,76.6,0,7.1,1.6,7.1,20)
  for(const y of [3,45])cyl(bottle,cream,0,y,0,15.3,1.5,15.3,28)
  const label=billboard(word,paper,pen)
  for(const a of [0,PI])mesh(bottle,new T.CylinderGeometry(15.25,15.25,17,20,1,true,a-1.25,2.5),label,0,25,0)
  for(let i=0;i<7;i++){const a=i*2.4;pod(bottle,cream,cos(a)*4,77.5+i%2,sin(a)*4,3.2,2.2,3.2)}
  bottle.updateMatrixWorld(true)
  necks.push(bottle.localToWorld(V(0,78,0)))
  // The whirlpool in the lobe turns the way the road does.
  const swirl=texture(512,512,(c,w,h)=>{
   c.translate(w/2,h/2)
   for(let arm=0;arm<5;arm++){
    c.beginPath()
    for(let i=0;i<=60;i++){const f=i/60,a=arm*TAU/5+f*4.2*turn,r=24+f*226;c.lineTo(cos(a)*r,sin(a)*r)}
    c.strokeStyle=arm%2?'#ffffffcc':'#7dfff0bb';c.lineWidth=13;c.lineCap='round';c.stroke()
   }
   const hole=c.createRadialGradient(0,0,4,0,0,74)
   hole.addColorStop(0,'#0a1a5cff');hole.addColorStop(1,'#0a1a5c00')
   c.fillStyle=hole;c.beginPath();c.arc(0,0,74,0,TAU);c.fill()
  })
  const pool=mesh(world,new T.CircleGeometry(41,40),print(swirl,{transparent:true,depthWrite:false}),at.x,-3.5,at.z)
  pool.rotation.x=-PI/2;pool.userData.turn=turn
  necks.at(-1).pool=pool
 }
 const bubbles=bigBubbles(22),m=new T.Matrix4()
 landmarks.push(t=>{
  spin.rotation.y=t*.55;spin.position.y=above+1.4*sin(t*.9)
  for(let i=0;i<14;i++){
   const a=t*.8+i*TAU/14,r=21+2*sin(t*2+i),size=.55+.4*sin(t*3+i*2)**2
   m.makeScale(size,size,size).setPosition(hub.x+cos(a)*r,spin.position.y-2+3*sin(a*2+i),hub.z+sin(a)*r)
   glints.setMatrixAt(i,m)
  }
  glints.instanceMatrix.needsUpdate=true
  for(const [j,neck] of necks.entries()){
   neck.pool.rotation.z=-neck.pool.userData.turn*t*.5
   for(let i=0;i<18;i++){
    const f=mod(t*.42+i/18,1),a=i*2.4,reach=3+f*13,size=(1.5+1.1*sin(i*5)**2)*(1-f*.7)
    m.makeScale(size,size,size).setPosition(neck.x+cos(a)*reach,neck.y+f*(1-f)*40-f*f*26,neck.z+sin(a)*reach)
    foam.setMatrixAt(j*18+i,m)
   }
   for(let i=0;i<11;i++){
    const f=mod(t*.09+i*.618,1),size=(1.2+1.9*sin(i*7.3)**2)*min(1,f*9)*(f>.95?1+(f-.95)*9:1),a=i*2.1+f*5
    m.makeScale(size,size,size).setPosition(neck.pool.position.x+cos(a)*(8+i*2.4),-3+f*46,neck.pool.position.z+sin(a)*(8+i*2.4))
    bubbles.setMatrixAt(j*11+i,m)
   }
  }
  foam.instanceMatrix.needsUpdate=true;bubbles.instanceMatrix.needsUpdate=true
 })
}
sceneryBuilders.twist=twist
// Midnight Pop, the last lap of the year. The road counts down from ten to the line, runs through the zero of 2027
// and leaps the face of the midnight clock.
function newyear(frame){
 const cream=0xfff1d0,navy=0x1b1846,m=new T.Matrix4(),spot=new T.Object3D()
 // Party hats as tall as a house stand close by both rails of the plain descent to the countdown.
 for(const [n,s] of [700,712,724,736,748,760,772,784].entries()){
  const d=n%2?1:-1,hat=post(frame,s,d*13.8),color=[0xff48ae,ice,gold,punch][n%4]
  for(let j=0;j<4;j++)cyl(hat,j%2?cream:color,0,1.85+j*1.9,0,2.7*(3-j)/4,1.9,2.7*(4-j)/4,14)
  cyl(hat,cream,0,.75,0,2.9,.5,2.9,14)
  orb(hat,light(gold),0,9.25,0,.85)
  cyl(hat,navy,0,-2.6,0,.4,6.2,.4,6)
 }
 // Marquee bulbs: every other one is lit, and the pattern steps along.
 const bulbs=texture(128,128,(c,w,h)=>{
  c.fillStyle='#5a1038';c.fillRect(0,0,w,h)
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
   const on=(i+j)%2===0,glow=c.createRadialGradient(32+i*64,32+j*64,2,32+i*64,32+j*64,27)
   glow.addColorStop(0,on?'#fffbe0':'#b8742a');glow.addColorStop(.55,on?'#ffd03e':'#7a3a2a');glow.addColorStop(1,'#5a103800')
   c.fillStyle=glow;c.beginPath();c.arc(32+i*64,32+j*64,27,0,TAU);c.fill()
  }
 })
 bulbs.wrapS=bulbs.wrapT=T.RepeatWrapping
 const marquee=print(bulbs)
 const lit=(g,x,y,z,w,h)=>{
  const face=panel(g,marquee,x,y,z,w,h),uv=face.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/6.4,uv.getY(i)*h/6.4)
  return face
 }
 // 2027 stands across the home straight in digits of seven strokes.
 const sign=group(world),W=40,H=60,S=6.6,at=track(45).p,base=-4
 const strokes={a:[0,H-S/2,W,S],g:[0,H/2,W,S],d:[0,S/2,W,S],f:[-(W-S)/2,H*.75,S,H/2],b:[(W-S)/2,H*.75,S,H/2],e:[-(W-S)/2,H*.25,S,H/2],c:[(W-S)/2,H*.25,S,H/2]}
 for(const [i,shape] of ['abged','abcdef','abged','abc'].entries()){
  const digit=group(sign,at.x+(i-1)*45,base,at.z)
  for(const key of shape){
   const [x,y,w,h]=strokes[key]
   box(digit,navy,x,y,0,w,h,5)
   lit(digit,x,y,2.56,w-.9,h-.9)
  }
 }
 const greeting=billboard('HAPPY NEW YEAR','#ff275a','#fff9d5',1536,128)
 box(sign,navy,at.x+22.5,base+H+7.4,at.z,153,13.6,3)
 panel(sign,greeting,at.x+22.5,base+H+7.4,at.z+1.56,150,12.5)
 for(const x of [-60,-22,22,60,105])box(sign,navy,at.x+x,base+H+.4,at.z,2,1.6,2)
 bake(sign);thinFog(sign,.3)
 // Ten gates count the last 200 m down to the line.
 const numerals=print(texture(1280,512,(c,w,h)=>{
  for(let n=1;n<=10;n++){
   const x=(n-1)%5*256,y=Math.floor((n-1)/5)*256
   c.fillStyle='#1b1846';c.fillRect(x,y,256,256)
   c.fillStyle=n<4?'#ff275a':n<7?'#ffcc18':'#46ffe0'
   for(let e=20;e<=236;e+=36)for(const [u,v] of [[e,20],[e,236],[20,e],[236,e]]){c.beginPath();c.arc(x+u,y+v,7,0,TAU);c.fill()}
   c.font=(n===10?168:212)+'px Lilita, sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.lineWidth=14;c.strokeStyle='#0c0a26';c.strokeText(n,x+128,y+140);c.fillText(n,x+128,y+140)
  }
 }))
 for(let n=1;n<=10;n++){
  // The gates stand upright, also where the road still banks out of the last bend.
  // and rise by what the bank lifts the outer edge, so the bar stays 7 m over the whole width.
  const here=track(lengthM-24-20*(n-1)),lift=9.8*abs(here.r.y),gate=group(frame,here.p.x,here.p.y+lift,here.p.z),col=(n-1)%5,row=Math.floor((n-1)/5)
  gate.rotation.y=Math.atan2(-here.f.x,-here.f.z)
  for(const d of [-1,1]){
   cyl(gate,n%2?0xff39c7:ice,d*12,2.8-lift,0,.32,13.6+lift*2,.32,8)
   pod(gate,light([gold,0xff39c7,ice][(n+(d>0))%3]),d*12,10.9,0,1.25,1.55,1.25)
  }
  const face=(x,y,w,h)=>{
   box(gate,navy,x,y,-.12,w+.4,h+.4,.3)
   const board=panel(gate,numerals,x,y,.06,w,h),uv=board.geometry.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,(col+uv.getX(i))/5,1-(row+1-uv.getY(i))/2)
  }
  // Only the last gate carries its number over the road. A board there hid the next bend and the rival ahead,
  // so the others wear theirs on both poles, beyond the rails, and a string of lamps is all that crosses.
  if(n===1){box(gate,navy,0,7.1,0,24.3,.6,.6);face(0,10.9,8,7.2)}
  else{
   for(const d of [-1,1])face(d*12.7,7.3,4.6,4.14)
   box(gate,navy,0,8.5,0,24,.1,.1)
   for(let x=-10.5;x<=10.5;x+=1.5)pod(gate,light([gold,0xff39c7,ice][(n+Math.round(x/1.5)+70)%3]),x,8.32,0,.24)
  }
 }
 // The podium looks back at the last gate from beyond the line, so its back says the year.
 const year=texture(512,460,(c,w,h)=>{
  c.fillStyle='#1b1846';c.fillRect(0,0,w,h)
  c.fillStyle='#ffcc18'
  for(let e=26;e<=486;e+=46)for(const v of [24,436]){c.beginPath();c.arc(e,v,9,0,TAU);c.fill()}
  for(let e=70;e<=390;e+=46)for(const u of [26,486]){c.beginPath();c.arc(u,e,9,0,TAU);c.fill()}
  // The lens cuts the board's upper third, so the year sits low on it.
  c.font='180px Lilita, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.lineWidth=14;c.strokeStyle='#0c0a26';c.strokeText('2027',256,300);c.fillStyle='#ff5a7c';c.fillText('2027',256,300)
 })
 const last=track(lengthM-24),back=group(frame,last.p.x,last.p.y,last.p.z)
 back.rotation.y=Math.atan2(last.f.x,last.f.z)
 panel(back,print(year),0,10.9,.3,8,7.2)
 // The same numbers lie painted on the road, since the nearest board hides the next from a driver's seat.
 const road=print(texture(1280,512,(c,w,h)=>{
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  for(let n=1;n<=10;n++){
   const x=(n-1)%5*256+128,y=Math.floor((n-1)/5)*256+138
   c.font=(n===10?190:236)+'px Lilita, sans-serif'
   c.lineWidth=20;c.strokeStyle='#1b1846';c.strokeText(n,x,y)
   c.fillStyle=n<4?'#ff5a7c':n<7?'#ffd84a':'#8dfff0';c.fillText(n,x,y)
  }
 }),{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const spots=[],marks=[],order=[],rows=7
 for(let n=1;n<=10;n++){
  const from=lengthM-24-20*(n-1)+3,col=(n-1)%5,row=Math.floor((n-1)/5),first=spots.length/3
  for(let i=0;i<=rows;i++)for(const u of [0,1]){
   const spot=track(from+13*i/rows,(u-.5)*11,.07).p
   spots.push(spot.x,spot.y,spot.z);marks.push((col+u)/5,1-(row+1-i/rows)/2)
  }
  for(let i=0;i<rows;i++){const k=first+i*2;order.push(k,k+1,k+2,k+1,k+3,k+2)}
 }
 const painted=new T.BufferGeometry()
 painted.setAttribute('position',new T.Float32BufferAttribute(spots,3))
 painted.setAttribute('uv',new T.Float32BufferAttribute(marks,2))
 painted.setIndex(order)
 mesh(world,painted,road).material.side=T.DoubleSide
 // The leap crosses the face of the midnight clock.
 const [gapIn,gapOut]=roadGap(),mid=track((gapIn+gapOut)/2).p,top=mid.y-7,R=33
 const tower=group(frame,mid.x,0,mid.z)
 cyl(tower,navy,0,(top-4)/2-.4,0,R,top+4,R+4,44)
 for(const [y,c] of [[top-1,gold],[top-7,0xff39c7],[top*.45,gold]])cyl(tower,c,0,y,0,R+.5+(top-y)*.1,1.3,R+.5+(top-y)*.1+.1,44)
 for(let i=0;i<24;i++){const a=i*TAU/24;pod(tower,gold,cos(a)*(R+.4),top-.2,sin(a)*(R+.4),3.1,1.5,3.1)}
 const face=mesh(world,new T.CircleGeometry(R-1.6,56),print(texture(512,512,(c,w,h)=>{
  c.translate(w/2,h/2)
  c.fillStyle='#fff1d0';c.beginPath();c.arc(0,0,256,0,TAU);c.fill()
  c.strokeStyle='#ffcc18';c.lineWidth=16;c.beginPath();c.arc(0,0,244,0,TAU);c.stroke()
  for(let i=0;i<60;i++){c.save();c.rotate(i*TAU/60);c.fillStyle=i%5?'#1b184688':'#1b1846';c.fillRect(i%5?-2:-5,-232,i%5?4:10,i%5?16:34);c.restore()}
  c.fillStyle='#1b1846';c.textAlign='center';c.textBaseline='middle';c.font='74px Lilita, sans-serif'
  for(const [n,a] of [[12,0],[3,1],[6,2],[9,3]])c.fillText(n,sin(a*PI/2)*158,-cos(a*PI/2)*158+6)
  c.fillStyle='#ff275a';c.font='46px Lilita, sans-serif';c.fillText('2027',0,84)
 })),mid.x,top+.05,mid.z)
 // Twelve points the way the road goes.
 const ahead=track(gapOut).p.clone().sub(track(gapIn).p),bearing=Math.atan2(ahead.x,ahead.z)
 face.quaternion.setFromEuler(new T.Euler(-PI/2,0,PI)).premultiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),bearing))
 thinFog(face,.4)
 const hands=[[20,1.9,navy],[26,1.2,navy],[28,.5,punch]].map(([length,wide,c],i)=>{
  const hand=group(world,mid.x,top+.5+i*.35,mid.z)
  box(hand,c,0,0,length/2-3,wide,.3,length)
  cyl(hand,gold,0,.1,0,2.2-i*.5,.5,2.2-i*.5,16)
  bake(hand);return hand
 })
 // Rockets go up all round the bay, and one burst follows another.
 const colors=[0xffd95a,0xff39c7,0x46ffe0,0xff5a3c,0xfff9d5,0x8a7bff,0x7dff6a].map(C)
 const shells=[[at.x-45,100,at.z-34,38],[at.x+22,122,at.z-48,46],[at.x+92,102,at.z-30,38],[mid.x+6,84,mid.z+120,34],[130,104,10,42],[mid.x-70,82,mid.z+40,34],
  [150,92,-215,40],[210,96,222,40],[318,88,150,38],[-22,100,-150,38]]
 const each=64,sparks=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({fog:false}),shells.length*each)
 world.add(sparks);sparks.frustumCulled=false
 // Each burst is a ball of sparks with a smaller ball inside it.
 const rays=Array.from({length:each},(_,j)=>{const y=1-2*(j+.5)/each,r=sqrt(1-y*y),a=j*2.39996;return V(cos(a)*r,y,sin(a)*r).multiplyScalar(j%3?1:.5)})
 const aim=rays.map(ray=>new T.Quaternion().setFromUnitVectors(V(0,1,0),ray.clone().normalize())),still=new T.Quaternion(),place=V(),size3=V()
 const round=shells.map(()=>-1),fired=shells.map(()=>-1)
 let struck=false
 for(let i=0;i<shells.length*each;i++)sparks.setColorAt(i,colors[0])
 // Confetti comes down over the line.
 const confetti=new T.InstancedMesh(unitBox,new T.MeshBasicMaterial(),150)
 // Where each piece falls is fixed, so the road is asked once and not on every frame.
 const drops=Array.from({length:150},(_,i)=>track(mod(i*37.7,130)-66))
 world.add(confetti);confetti.frustumCulled=false
 for(let i=0;i<150;i++)confetti.setColorAt(i,colors[i%colors.length])
 confetti.instanceColor.needsUpdate=true
 landmarks.push(t=>{
  bulbs.offset.x=Math.floor(t*3)%2*.5
  // The last five minutes of the year pass in twenty seconds, and the clock holds midnight for three.
  const lap=mod(t,23),minutes=55+5*min(1,lap/20)
  hands[0].rotation.y=bearing-(11+minutes/60)*TAU/12
  hands[1].rotation.y=bearing-minutes*TAU/60
  hands[2].rotation.y=bearing-(lap<20?Math.floor(lap*3)*TAU/60:0)
  const midnight=lap>=20,turned=midnight!==struck
  struck=midnight
  if(turned&&midnight)cue('midnight',null,{x:mid.x,y:top,z:mid.z})
  for(const [b,[x,y,z,reach]] of shells.entries()){
   const period=midnight?1.5:2.9+.37*b,turn=t/period+b*.37,f=turn%1,n=Math.floor(turn)
   if(n!==round[b]){round[b]=n;const c=colors[(n+b*3)%colors.length];for(let j=0;j<each;j++)sparks.setColorAt(b*each+j,c);sparks.instanceColor.needsUpdate=true}
   // Every shell is in a new round on the frame the pace changes. Those are not heard.
   if(turned)fired[b]=n
   else if(f>=.2&&fired[b]!==n){fired[b]=n;cue('burst',null,{x,y,z})}
   for(let j=0;j<each;j++){
    if(f<.2){
     const rise=f/.2,size=.7
     m.compose(place.set(x,y*(.25+.75*rise)-j*.3,z),still,size3.set(size,size*2,size))
    }else{
     const g=(f-.2)/.8,out=reach*(1-(1-g)**3),size=2.5*(1-g)**.55*(.7+.3*sin(t*31+j*1.7))
     // A spark is a streak along its own way out, and shortens as it slows.
     m.compose(place.set(x+rays[j].x*out,y+rays[j].y*out-15*g*g,z+rays[j].z*out),aim[j],size3.set(size*.5,size*(.8+3.2*(1-g)**2),size*.5))
    }
    sparks.setMatrixAt(b*each+j,m)
   }
  }
  sparks.instanceMatrix.needsUpdate=true
  for(let i=0;i<150;i++){
   const f=mod(t*(.11+.05*sin(i*12.9)**2)+i*.618,1),{p,r}=drops[i],x=sin(i*5.1)*12+2*sin(t*.9+i)
   spot.position.set(p.x+r.x*x,p.y+r.y*x+27*(1-f)+.4,p.z+r.z*x)
   spot.rotation.set(t*2.3+i,t*1.7+i*2,i)
   spot.scale.set(.5,.05,.3);spot.updateMatrix();confetti.setMatrixAt(i,spot.matrix)
  }
  confetti.instanceMatrix.needsUpdate=true
 })
}
sceneryBuilders.newyear=newyear
