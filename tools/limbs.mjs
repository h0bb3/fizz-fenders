// Finds limbs that pass through things:
//   JOBS=3 nice -n 19 node tools/limbs.mjs          every driver, every act, every kart, on three cores
//   ONLY=bow,sulk DRIVER=0,5 node tools/limbs.mjs   some of them
//   MIN=.02 ALL=1 node tools/limbs.mjs              shallower ones too, and every short brush
// The poses are the game's. It drives real rounds with scripted hands on the wheel, at 120 Hz: every
// drink taken and used, drifts, jumps, dives, rails, the shot of the finish, and a minute of a full race.
// What drawCar() then tells the drawing is recorded, with the place of the tin, the pull-tab, the front
// wheels and the wings. Every driver acts out every round, against the tins of all three karts at once: one
// way of driving, three shells. Each seat of the full race is acted out by two drivers, or by all six with
// CAST=1. The podium and the garage are written down here, since they are one state each. All of it is
// sampled in every frame, at 60 Hz.
// Arms and legs are tubes along the curves the shader gets, of the radius it gives them. Gloves, shoes,
// heads, hats, the body, the drinks and the karts are their own meshes, turned into distance fields of
// 1.3 to 4 cm and tested at every third corner. Read a depth as good to about 2 cm. Hair and goggles count
// as they sit when nothing bends them. Not measured: what the shader does to a mesh besides moving its bone
// (sway, necks, stems, ribbons), eyes and brows, the ink line, the coarse rival karts, a hat against a kart.
// What is meant to touch, such as a palm on a cheek, is in `may` with the depth it may have.
// A place is one part in another, for one driver in one act, however often they meet there. Two lists come
// out: what stays deeper than MIN (metres, default .04) for a quarter of a second without a break, and what
// is deeper than 10 cm for a shorter time and not on the first list. Exits with 1 when anything at all is
// deeper than 10 cm.
// The drink in a hand is the one the round gave, in its own shape, and so is one that is thrown.
// DRINKS=1 is a harder test: a drink in the hand all the time, measured as all seven at once.
// DRINKS=0 measures the look of #drinks=0.
// JUMP=1 lists jerks instead: how far a limb lands from where its last step was taking it, the worst of each
// place. JUMP=2 lists how far it goes in a frame. Compare them with an earlier version, since every change of
// act has some. JUMP=3 lists how far the middle of a limb goes in a frame beyond what its two ends do, which
// is an elbow that snaps while the hand rests, and any limb whose middle hangs further than 80 cm from the
// line between its ends: that one has lost its way home, and neither the depth nor the speed tells.
// SEED=6 drives another race, with other hands on the wheel. SEED=6,7,8 drives three and lists the deepest
// place of each at the end:
//   CAST=1 ONLY=race SEED=6,7,8 JOBS=3 nice -n 19 node tools/limbs.mjs
// ROOT=<folder> measures the game in another folder with this tool. TIMES=1 says how long it took.
// It runs the game in plain node (bare.mjs). BROWSER=1 asks Chromium instead, for the same answer.
import {spawn} from 'node:child_process'
const {env}=process,min=+(env.MIN??(env.JUMP?.25:.04)),all=!!env.ALL,jump=!!env.JUMP,drinks=env.DRINKS==='1',jobs=max(1,+(env.JOBS??1))
function max(a,b){return a>b?a:b}
function min0(a,b){return a<b?a:b}
const wanted=env.DRIVER?.split(',').map(Number)??[0,1,2,3,4,5]
const probe=(drivers,seed)=>`(()=>{
const only=${JSON.stringify(env.ONLY?.split(',')??null)},who=${JSON.stringify(drivers)},limit=${min},jump=${jump},move=${env.JUMP==='2'},alone=${env.JUMP==='3'},DEEP=.1,H=1/60
const {round,hypot,sign}=Math
const B=['torso','head','hat','eyeL','eyeR','pupL','pupR','browL','browR','left hand','right hand','left hand','right hand','left shoe','right shoe','wheel','can','','','','head 2','','','','','','','','drink']
const M4=()=>new T.Matrix4(),P=(x,y,z)=>new T.Vector3(x,y,z)
// ---- a distance field from any heap of closed shapes. Three rows of rays vote on what is inside.
function field(tris,h){
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
 for(let i=0;i<tris.length;i++){lo[i%3]=min(lo[i%3],tris[i]);hi[i%3]=max(hi[i%3],tris[i])}
 const pad=5,n=lo.map((v,a)=>Math.ceil((hi[a]-v)/h)+2*pad),o=lo.map(v=>v-pad*h),N=n[0]*n[1]*n[2],votes=new Uint8Array(N)
 const stride=[1,n[0],n[0]*n[1]]
 for(let a=0;a<3;a++){
  const u=(a+1)%3,v=(a+2)%3,rows=new Map()
  for(let t=0;t<tris.length;t+=9){
   const q=[0,3,6].map(k=>[tris[t+k+a],tris[t+k+u],tris[t+k+v]]),[A,Bb,C]=q
   const area=(Bb[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(Bb[2]-A[2]);if(abs(area)<1e-12)continue
   const i0=max(0,Math.ceil((min(A[1],Bb[1],C[1])-o[u])/h-.5)),i1=min(n[u]-1,Math.floor((max(A[1],Bb[1],C[1])-o[u])/h-.5))
   const j0=max(0,Math.ceil((min(A[2],Bb[2],C[2])-o[v])/h-.5)),j1=min(n[v]-1,Math.floor((max(A[2],Bb[2],C[2])-o[v])/h-.5))
   for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    // A hair off the grid, so that a ray never runs along an edge.
    const x=o[u]+(i+.5)*h+1.3e-5,y=o[v]+(j+.5)*h+2.7e-5
    const w1=((x-A[1])*(C[2]-A[2])-(C[1]-A[1])*(y-A[2]))/area,w2=((Bb[1]-A[1])*(y-A[2])-(x-A[1])*(Bb[2]-A[2]))/area
    if(w1<0||w2<0||w1+w2>1)continue
    const key=i*4096+j;let row=rows.get(key);if(!row)rows.set(key,row=[])
    row.push([A[0]+w1*(Bb[0]-A[0])+w2*(C[0]-A[0]),area>0?1:-1])
   }
  }
  for(const [key,row] of rows){
   row.sort((p,q)=>p[0]-q[0]);let turns=0;const base=Math.floor(key/4096)*stride[u]+key%4096*stride[v]
   for(let k=0;k<row.length-1;k++){
    turns+=row[k][1];if(!turns)continue
    const c0=max(0,Math.ceil((row[k][0]-o[a])/h-.5)),c1=min(n[a]-1,Math.floor((row[k+1][0]-o[a])/h-.5))
    for(let c=c0;c<=c1;c++)votes[base+c*stride[a]]++
   }
  }
 }
 // Exact distance transform, one axis at a time.
 const far=1e6,pass=inside=>{
  const f=new Float32Array(N);for(let i=0;i<N;i++)f[i]=(votes[i]>=2)===inside?0:far
  for(let a=0;a<3;a++){
   const m=n[a],s=stride[a],g=new Float64Array(m),v=new Int32Array(m),z=new Float64Array(m+1)
   for(let i=0;i<N;i++){
    if(Math.floor(i/s)%m)continue
    for(let q=0;q<m;q++)g[q]=f[i+q*s]
    let k=0;v[0]=0;z[0]=-1e9;z[1]=1e9
    for(let q=1;q<m;q++){
     let x;while((x=((g[q]+q*q)-(g[v[k]]+v[k]*v[k]))/(2*q-2*v[k]))<=z[k])k--
     v[++k]=q;z[k]=x;z[k+1]=1e9
    }
    k=0;for(let q=0;q<m;q++){while(z[k+1]<q)k++;f[i+q*s]=(q-v[k])**2+g[v[k]]}
   }
  }
  return f
 }
 const out=pass(true),inn=pass(false),d=new Float32Array(N)
 for(let i=0;i<N;i++)d[i]=(votes[i]>=2?.5-sqrt(inn[i]):sqrt(out[i])-.5)*h
 return {d,n,o,h,lo,hi}
}
const g=[0,0,0]
// Distance at a point of the field's own space, and the slope there in g. Far away it is just far.
function look(F,x,y,z){
 const {d,n,o,h}=F,a=(x-o[0])/h-.5,b=(y-o[1])/h-.5,c=(z-o[2])/h-.5
 const i=Math.floor(a),j=Math.floor(b),k=Math.floor(c)
 if(i<0||j<0||k<0||i>=n[0]-1||j>=n[1]-1||k>=n[2]-1){g[0]=0;g[1]=1;g[2]=0;return 9}
 const p=a-i,q=b-j,r=c-k,s=n[0],t=n[0]*n[1],e=i+j*s+k*t
 const a0=d[e],a1=d[e+1],b0=d[e+s],b1=d[e+s+1],c0=d[e+t],c1=d[e+t+1],e0=d[e+t+s],e1=d[e+t+s+1]
 const m0=mix(a0,a1,p),m1=mix(b0,b1,p),m2=mix(c0,c1,p),m3=mix(e0,e1,p)
 g[0]=mix(mix(a1-a0,b1-b0,q),mix(c1-c0,e1-e0,q),r)/h;g[1]=mix(m1-m0,m3-m2,r)/h;g[2]=(mix(m2,m3,q)-mix(m0,m1,q))/h
 return mix(mix(m0,m1,q),mix(m2,m3,q),r)
}
// ---- the parts of a driver
const soup=(geo,m,keep)=>{const a=geo.attributes.position,ix=geo.index?.array,n=ix?ix.length:a.count,t=[],v=P(),out=[]
 for(let i=0;i<n;i+=3){const tri=[0,1,2].map(k=>ix?ix[i+k]:i+k);if(keep&&!tri.every(keep))continue
  t.length=0;for(const k of tri){v.fromBufferAttribute(a,k);if(m)v.applyMatrix4(m);t.push(v.x,v.y,v.z)}out.push(...t)}return out}
// The smallest ball round the box of a field, to skip what is far away.
const ball=F=>{const c=F.lo.map((v,a)=>(v+F.hi[a])/2);return {c,r:hypot(...F.lo.map((v,a)=>(F.hi[a]-v)/2))}}
// Points all over a part, about 5 cm apart.
const skin=({d,n,o,h})=>{const p=[];for(let k=0;k<n[2];k+=2)for(let j=0;j<n[1];j+=2)for(let i=0;i<n[0];i+=2)if(abs(d[i+n[0]*(j+n[1]*k)])<h)p.push(o[0]+(i+.5)*h,o[1]+(j+.5)*h,o[2]+(k+.5)*h);return p}
const solids=[1,2,0,9,10,11,12,13,14,15,16,20,28],HELD=4
const cans=[];let every // the seven drinks, each with its own shape, and all of them as one
function solidOf(tris,h){
 const seen=new Set(),pts=[];for(let i=0;i<tris.length;i+=3){const k=tris.slice(i,i+3).map(v=>round(v*200)).join();if(!seen.has(k)){seen.add(k);pts.push(tris[i],tris[i+1],tris[i+2])}}
 const F=field(tris,h),few=[];for(let i=0;i<pts.length;i+=9)few.push(pts[i],pts[i+1],pts[i+2])
 return {field:F,pts:few,...ball(F)}
}
function parts(id){
 const d=toon.make(id),geo=d.group.children[0].geometry,rig=geo.attributes.rig,made={}
 for(const b of solids){
  const tris=[]
  if(b<28)tris.push(...soup(geo,null,i=>rig.getX(i)===b&&rig.getW(i)<2))
  else if(typeof bigDrinks!=='undefined'&&bigDrinks)for(let k=1;k<8;k++){d.settle({mode:'race',drink:k},.1);const own=soup(d.group.children[2].geometry);cans[k]??=solidOf(own,.0125);tris.push(...own)}
  if(!tris.length)continue
  made[b]={...b===28&&every?every:solidOf(tris,b===0||b===1||b===2||b>=20?.025:.0125),name:B[b],b:+b}
  if(b===28)every=made[b]
 }
 return {d,made}
}
// ---- the parts of a kart, each with a field in its own space and its place seen from the seat
const PARTS=8,ROW=19
const garage3=vehicles.map((v,m)=>{
 const kart=buildKart(0,v),bits=[]
 kart.rig.updateMatrixWorld(true)
 const bit=(name,o,...from)=>{const back=o.matrixWorld.clone().invert(),tris=[]
  for(const q0 of from)q0.traverse(q=>{if(q.isMesh&&!q.material.map&&q.material!==shadowInk&&q.material!==pen&&!q.material.isShadow)tris.push(...soup(q.geometry,back.clone().multiply(q.matrixWorld)))})
  const F=field(tris,name==='tin'||name==='wheel'?.04:.03);bits.push({name,o,field:F,skin:name==='wing'?skin(F):null,...ball(F)})}
 bit('tin',kart.body,kart.body.children[0]);bit('tab',kart.tab,kart.tab)
 for(const w of kart.wheels)bit('wheel',w.fork,w.wheel)
 for(const w of kart.wings){w.wing.scale.x=1;w.wing.rotation.z=0;w.wing.updateMatrixWorld(true);bit('wing',w.wing,w.wing)}
 if(bits.length!==PARTS)throw Error('A kart has '+bits.length+' parts')
 return {name:v.name,kart,bits,seat:kart.pilot.toon.group}
})
const mx=M4(),my=M4(),mc=P()
// Per part the way from the seat into it, and where the middle of it is.
function places(){const out=new Float32Array(3*PARTS*ROW)
 garage3.forEach((k,m)=>{k.kart.rig.updateMatrixWorld(true);mx.copy(k.seat.matrixWorld).invert()
  k.bits.forEach((b,i)=>{const at=(m*PARTS+i)*ROW;my.multiplyMatrices(mx,b.o.matrixWorld);mc.set(...b.c).applyMatrix4(my)
   if(b.name==='wing'&&(!b.o.visible||b.o.scale.x<.03))out[at+16]=1e6;else{out.set(my.invert().elements,at);out.set([mc.x,mc.y,mc.z],at+16)}})})
 return out}
// ---- the recorder. The three karts take the place of the player's own for a moment and are drawn by the
// game. Their drivers write down what they are told.
let told
const clocks={}
for(const [m,k] of garage3.entries()){const d=k.kart.pilot.toon
 d.update=(st,dt)=>{if(!m)told={st:{...st},dt}};d.settle=st=>{if(!m)told={st:{...st},cut:true}}}
const drawn=drawCar
function shot(p,dt,title=false,film=false,at=clock){
 const own=p.kart;told=null
 // The film's clock belongs to the driver, not to the kart that stands in.
 for(const [m,k] of garage3.entries()){const seat=k.kart.pilot,key=p.i+'|'+m;seat.filmed=clocks[key];p.kart=k.kart;drawn(p,dt,title,film,at);clocks[key]=seat.filmed}
 p.kart=own;pool.length=0
 return told&&{...told,karts:places()}
}
// ---- rounds with somebody at the wheel. Seat 1 is the driver, seat 2 the other one.
const you=cars[0],foe=cars[1],free={steer:0,gas:1,brake:0,drift:0,fire:0,back:0}
const press=(i,h)=>setPad(i,(h.drift?16:0)|(h.fire?32:0)|(h.back?256:0)|(h.brake?2:0)|(h.steer<0?4:0)|(h.steer>0?8:0)|(h.gas?1:0),{steer:h.steer,gas:h.gas,brake:h.brake})
// Tap back to the middle of the road, as a person does.
const lane=(p,x=0)=>clamp(track(p.s).k*20+(x-p.x)*.22-p.vx*.05,-1,1)
const bends={}
function stretch(q,long=110){
 // Where the road turns to one side the longest, or to neither: well clear of the lip and the water.
 return bends[zone+':'+q]??=(()=>{let best=-1e9,at=60;for(let s=60;s<lengthM-long-20;s+=4){let sum=0,ok=true
  for(let d=-70;d<long;d+=5){const x=s+d;if(x>jumpS-20&&x<jumpS+120||x>diveIn-20&&x<diveOut+20)ok=false;if(d>=0){const k=track(x).k;sum+=q?clamp(k*q,-.02,.02):-abs(k)}}
  if(ok&&sum>best){best=sum;at=s}}return at})()
}
const rounds=[],round1=(name,long,hands,o={})=>rounds.push({name,long,hands,...o})
function drive({name,long,hands,at=0,x=0,lead=1.2,v=44,zone:z=0,begin,check,foeAt=-14,foeX=2.4,grid}){
 clock=0;selected=z;keyboardSeats=2;refreshSeats();reset();if(zone!==z)throw Error(name+' is on the wrong course')
 if(!grid)countdown=0;botReady=Infinity;state='playing'
 for(const p of cars){p.s=-400-30*p.i;p.safe=99;p.v=grid?0:v}
 const s=typeof at==='function'?at():at
 you.s=grid?-9:s-v*lead;you.x=x;foe.s=you.s+foeAt;foe.x=foeX;you.safe=0
 for(const d of drinks)d.reset=99
 const go={long,q:0,last:{}},frames=[];begin?.(go);you.highest=you.s
 for(let f=-round((grid?0:lead)*60);f<round(long*60);f++){
  const t=f/60,h={...free,...(t<0?{steer:lane(you,x)}:hands(t,go))}
  press(0,h);press(1,{...free,gas:0,...go.foe})
  for(let k=0;k<2;k++){
   // The other one keeps station, so that nothing misses.
   if(foeAt!==null&&!foe.free){foe.s=you.s+(go.foeAt??foeAt);foe.x=clamp(you.x+(go.foeX??foeX),-7,7);foe.v=you.v;foe.vx=0;foe.highest=foe.s}
   update(STEP)
  }
  clock+=H;const a=shot(you,H);if(a)frames.push({...a,t})
 }
 if(check&&!check(frames.filter(f=>f.t>=0).map(f=>f.st)))throw Error(name+' did not happen')
 return frames
}
const LINKED=.27 // seconds of countersteer that throw the tail the other way
const slide=(t,q,from=0)=>t<from?{steer:lane(you)}:{drift:1,steer:q*(t<from+.3?1:.8)}
const sides=f=>[1,-1].forEach(q=>f(q,q>0?' right':' left'))
const straight=()=>stretch(0),into=q=>()=>stretch(q),lip=()=>jumpS
const names=['','capped','splashed','hiccups','rewound','towed','frozen','foamed']
const hit=(id,side=1)=>go=>{go.foeX=id===2?.3:side*2.4}
// soon: how long the warning is, where the usual one would land too late.
const hitBy=(id,t0,hands,soon=9)=>(t,go)=>{
 if(!go.sent&&t>=t0){go.sent=true;you.safe=you.guard=0;if(id===7){you.item=3;go.fire=t;go.foeAt=16;foe.safe=0;foe.guard=foe.reflect=4}else{warn(foe,you,id);you.threat.left=min(you.threat.left,soon)}}
 if(id===7&&foe.threat)foe.threat.left=min(foe.threat.left,soon)
 return {...hands(t,go),fire:id===7&&t-go.fire<.02?1:0}}
// What the drawing is told while a drink works on its driver.
const suffers=[null,st=>st.hit>0,null,st=>st.hiccups,st=>st.yank===1,st=>st.yank>.5,st=>st.still,st=>st.yank>0]
const wasHit=id=>()=>id===7?you.hitDrink===7:you.hitBy>0&&you.hitDrink===id
for(const id of [1,2,3,4,5,6,7]){
 const long=id===3?4.8:id===7?2.4:2.9
 round1('drink: '+names[id],long,hitBy(id,.05,()=>({steer:lane(you)})),{at:straight,begin:hit(id),check:wasHit(id)})
 sides((q,s)=>round1('drink: '+names[id]+' in a drift'+s,long,hitBy(id,.05,t=>slide(t,q)),{at:into(q),begin:hit(id,-q),check:wasHit(id)}))
 // The warning comes at the start of the act and is short, so that the hit lands .72 s later, in the air.
 if(id!==2)round1('drink: '+names[id]+' in the air',2.6,hitBy(id,0,()=>({steer:lane(you)}),.72),{at:lip,lead:.8,begin:hit(id),check:sts=>sts.filter(st=>st.air>0&&suffers[id](st)).length>=10})
}
const uses=(id,t0,hands)=>(t,go)=>{if(!go.got&&t>=.05){go.got=true;you.item=id;foe.safe=0;freezeReady=0}return {...hands(t,go),fire:t>=t0&&t<t0+.02?1:0}}
const used=id=>()=>you.usedDrink===id
for(const id of [1,2,3,4,5,6,7]){
 round1('drink: uses '+id,id===5?3:2.6,uses(id,.5,()=>({steer:lane(you)})),{at:straight,foeAt:16,foeX:id===2?.4:2.4,check:used(id)})
 if(id!==5)sides((q,s)=>round1('drink: uses '+id+' in a drift'+s,2.6,uses(id,.9,t=>slide(t,q)),{at:into(q),foeAt:16,foeX:id===2?.4:q*2.4,check:used(id)}))
}
sides((side,s)=>{
 round1('drink: pulls a rival'+s,3,uses(5,.5,()=>({steer:lane(you)})),{at:straight,foeAt:16,foeX:side*2.6,check:used(5)})
 sides((q,d)=>round1('drink: pulls a rival'+s+' in a drift'+d,3,uses(5,.6,t=>slide(t,q)),{at:into(q),foeAt:16,foeX:side*2.6,check:used(5)}))
 round1('drink: swings on the rail'+s,2.4,uses(5,.4,()=>({steer:lane(you,side*4)})),{at:straight,x:side*4,foeAt:-300,check:used(5)})
})
round1('drive: straight',2.4,()=>({steer:lane(you)}),{at:straight})
round1('drive: from the grid',4.2,()=>({steer:0}),{grid:true})
round1('drive: from lock to lock',5,t=>({steer:sin(t*1.2566)}),{at:straight})
round1('drive: slalom',3.2,t=>({steer:sign(sin(t*4))}),{at:straight})
round1('drive: brakes',2,t=>({gas:0,brake:t<1.4?1:0,steer:lane(you)}),{at:straight})
round1('drive: dives',4.2,()=>({steer:lane(you)}),{at:()=>diveIn-6})
round1('drive: long flight',3.2,()=>({steer:lane(you)}),{zone:circuits.findIndex(c=>c.glide>1.5),at:lip,check:sts=>sts.filter(st=>st.air>0).length>100})
round1('drive: flies',2.2,()=>({steer:lane(you)}),{at:lip,check:sts=>sts.some(st=>st.air>0)})
sides((q,s)=>{
 round1('drive: bend'+s,2.2,()=>({steer:q}),{at:into(q),x:-q*3})
 // The longest bend to the left is a short one, and a rail costs the pressure.
 round1('drive: drift and pop'+s,4,t=>t<(q<0?1.2:2.1)?slide(t,q):{steer:lane(you)},{at:into(q),check:()=>you.driftPops>0})
 round1('drive: short drift'+s,2.2,t=>t<.9?slide(t,q):{steer:lane(you)},{at:into(q)})
 round1('drive: drift with taps'+s,2.6,t=>({drift:1,steer:t<.4?q:(t-.4)%.5<.15?-q:q}),{at:into(q)})
 round1('drive: links a drift'+s,3.4,t=>({drift:1,steer:t<1.1?q:t<2.3?-q:q}),{at:into(q),check:sts=>[q,-q].every(w=>sts.some(st=>st.drift===w))})
 round1('drive: flies in a bend'+s,2.2,()=>({steer:q}),{at:lip})
 round1('drive: flies out of a drift'+s,2.4,t=>t<.75?slide(t,q):{steer:0},{at:()=>jumpS-30})
 round1('drive: flies and lands in a drift'+s,2.6,t=>t<.5?{steer:lane(you)}:{drift:1,steer:q},{at:lip})
 round1('drive: into the rail'+s,2,t=>({steer:t<1.1?q:-q}),{at:straight,x:q*4})
 round1('drive: bumped'+s,1.8,(t,go)=>{if(!go.sent&&t>.2){go.sent=true;foe.free=true;foe.s=you.s;foe.x=you.x+q*2;foe.vx=-q*6}return {steer:lane(you)}},{at:straight,begin:()=>{foe.free=false}})
 round1('drive: dives in a drift'+s,3,t=>slide(t,q),{at:()=>diveIn-4})
 round1('drive: looks back in a drift'+s,2.8,t=>({...slide(t,q),back:t>.7&&t<1.7}),{at:into(q)})
 round1('drive: looks back in a bend'+s,2.6,t=>({steer:q,back:t>.3&&t<1.5}),{at:into(q),x:-q*3})
})
round1('drive: looks back',2.4,t=>({steer:lane(you),back:t>.3&&t<1.5}),{at:straight})
// ---- the shot of the finish, as the game cuts and plays it, for the winner and for the one beside
function film(name,{q=0,first=true,side=1,id=0,gap=.8}){
 selected=0;keyboardSeats=2;refreshSeats();reset();countdown=0;botReady=Infinity;state='playing'
 for(const p of cars){p.s=-400-30*p.i;p.safe=99;p.v=44}
 you.s=finishLine-88;you.x=-side*1.6;foe.x=side*1.6;foe.s=you.s+(first?-gap:gap);for(const p of [you,foe])p.highest=p.s
 for(const d of drinks)d.reset=99
 const out=[[],[]],hold=()=>{foe.v=you.v=44;you.x=-side*1.6;foe.x=side*1.6}
 for(let f=0;f<240&&state==='playing';f++){
  const near=you.s>finishLine-50;if(near&&id&&!out.sent){out.sent=true;you.safe=0;foe.threat=null;you.threat={from:foe,id,left:.01,total:1}}
  press(0,near&&q?{...free,drift:1,steer:q}:{...free,steer:0});press(1,{...free,steer:0});for(let k=0;k<2&&state==='playing';k++){hold();update(STEP)}
 }
 if(!lineFilm.duration)throw Error('No shot of the finish: '+name)
 if(!!lineFilm.close!==gap<9)throw Error('The wrong shot of the finish: '+name)
 const kept=drawCar,see=renderer.render;let film
 // renderFilm() draws every car through drawCar(). Nothing needs to reach the screen.
 renderer.render=()=>{};drawCar=(p,dt,title,isFilm,at)=>{if(p.i<2){const a=shot(p,dt,title,isFilm,at);if(a)film[p.i].push(a)}}
 try{film=out;for(let f=0;f<240&&showLine(H,true,false);f++);}finally{renderer.render=see;drawCar=kept;state='playing'}
 return out
}
const films=[]
sides((side,s)=>{for(const first of [true,false])films.push([' photo finish'+s+(first?', ahead':', behind'),{side,first}])
 films.push([' photo finish in a drift'+s+', ahead',{side,q:side}],[' photo finish in a drift'+s+', behind',{side,q:side,first:false}],[' photo finish in a drift'+s+', leaning out, behind',{side,q:-side,first:false}])})
films.push([' photo finish with the hiccups',{id:3,first:false}],[' photo finish, towed',{id:5,first:false}],[' clear win',{gap:22}],[' clear loss',{gap:22,first:false}])
// ---- a minute of a full race: four people with restless hands, two of the game's own drivers, all the drinks
function race(seconds){
 clock=0;selected=0;keyboardSeats=4;refreshSeats();reset();countdown=0;state='playing'
 let seed=20260101+${Math.imul(+seed-5,7919)};const dice=()=>((seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296
 const out=cars.map(()=>[]),hand=cars.map(()=>({until:0}))
 for(let f=0;f<seconds*60;f++){
  const t=f/60
  for(let i=0;i<4;i++){const p=cars[i],h=hand[i]
   if(t>=h.until){const r=dice(),k=sign(track(p.s+20).k)||1
    h.kind=r<.4?'drift':r<.5?'link':r<.6?'swerve':r<.65?'brake':'lane';h.q=dice()<.8?k:-k;h.until=t+.5+dice()*(h.kind==='lane'?1:1.9);h.from=t;h.back=dice()<.08}
   const l=t-h.from,s=h.kind==='lane'||h.kind==='brake'?lane(p,h.q*2):h.kind==='swerve'?h.q:h.kind==='link'&&l>.8?-h.q:abs(p.x)>5.5&&p.x*h.q>0&&dice()<.5?-h.q:h.q
   if(p.item&&!h.fire)h.fire=t+.3+dice()*1.8
   const fire=p.item&&t>h.fire;if(fire||!p.item)h.fire=0
   press(i,{steer:s,gas:1,brake:h.kind==='brake'&&l<.5?1:0,drift:h.kind==='drift'||h.kind==='link',fire,back:h.back&&l<.9})
  }
  update(STEP);update(STEP);clock+=H
  cars.forEach((p,i)=>{const a=shot(p,H);if(a)out[i].push({...a,t})})
 }
 return out
}
// ---- the podium and the garage, a state each
const stand=(name,long,f,o={})=>({name,long,lead:.4,f:typeof f==='function'?f:()=>f,...o})
const home=(name,long,f)=>({name,long,kart:true,lead:{mode:'idle'},f})
const written=[
 stand('bow',8.8,{act:'bow',look:0}),stand('lift',4,{act:'lift',look:0}),
 ...[1,-1].flatMap(q=>[stand('clap '+q,4,{act:'clap',look:q}),stand('wave '+q,4,{act:'wave',look:0}),stand('wait '+q,5,{act:'wait',look:q}),stand('sulk '+q,8.8,{act:'sulk',look:q}),
  stand('sulk, then toast '+q,6,t=>t<1.9?{act:'sulk',look:q}:{act:'toast',look:q,seated:true,cheer:true,sing:t-1.9})]).filter(a=>a.name!=='wave -1'),
 stand('toast',7,t=>({act:'toast',look:0,sing:t})),
 home('home, happy',4,()=>({mode:'win'})),home('home, sad',4,()=>({mode:'lose'})),
 home('hello',3,t=>({mode:'idle',speed:0,greet:t+.01})),
 home('hello, then ready',4,t=>({mode:t<1.7?'idle':'win',speed:0,greet:t+.01})),
 home('garage',4,()=>({mode:'idle',speed:0}))
]
const asked=name=>!only||only.some(o=>name.includes(o))
const acts=written.filter(a=>asked(a.name)).map(a=>({...a,frames:null}))
const t0=Date.now()
const titled=(()=>{const p=cars[0];reset();shot(p,0,true);return places()})()
for(const r of rounds)if(asked(r.name))acts.push({name:r.name,kart:true,frames:drive(r)})
for(const [name,o] of films)if(asked('line:'+name)){const [a,b]=film(name,o);acts.push({name:'line:'+name,kart:true,frames:a})
 if(!o.q&&!o.id)acts.push({name:'line:'+name+', the other one',kart:true,frames:b})}
if(asked('race')){const all=race(60);for(let i=0;i<6;i++)acts.push({name:'race: seat '+(i+1),kart:true,frames:all[i],for:${JSON.stringify(!!env.CAST)}?null:[i,(i+4)%6]})}
for(const a of acts)if(a.frames&&a.frames.length<20)throw Error(a.name+' has '+a.frames.length+' frames')
const recorded=Date.now()-t0
${drinks}&&acts.forEach(a=>{if(a.kart&&a.frames&&!a.name.startsWith('line')){a.name+=', holding';for(const f of a.frames)f.st.drink=HELD}})
// ---- what is meant to touch, and how deep a glove may sink in. now: what the driver is doing, or just did.
function may(name,now,a,b){
 const hand=/hand/.test(a)||/hand/.test(b),on=w=>w.test(a)||w.test(b)
 if(hand&&on(/wheel/))return .09
 if(/shoe/.test(a)&&/shoe/.test(b))return .03
 if(!hand)return 0
 if(/^(bow|wait|wave)/.test(name)&&on(/torso/)||/^clap/.test(name)&&/hand/.test(a)&&/hand/.test(b))return .09
 // A hat held in the wind, a hand on the mouth, a wave, a head in the hands.
 if(on(/hat|head/)&&(now.air||now.hic||now.greet||now.sad||/^sulk|sad$/.test(name)))return .09
 return 0
}
const arm=.098,leg=.108,K={'left arm':[0,arm,9,11],'right arm':[1,arm,10,12],'left leg':[2,leg,13],'right leg':[3,leg,14]}
const LIMBS=Object.entries(K),TUBE=37,weights=Array.from({length:TUBE},(_,i)=>{const s=i/(TUBE-1),q=1-s;return [q*q*q,3*q*q*s,3*q*s*s,s*s*s]})
const doing=st=>Object.entries(st).filter(([k,v])=>v&&v!==true&&k!=='mode'&&k!=='speed'||v===true).map(([k,v])=>v===true?k:k+' '+(typeof v==='number'?+v.toFixed(2):v)).join(', ')
const rows=new Map();let measured=0
for(const id of who){
 const {made}=parts(id),list=Object.values(made)
 for(const act of acts){
  if(act.for&&!act.for.includes(id))continue
  const d=toon.make(id),{bones,curves,bend}=d.uniforms,B=bones.value,frames=act.frames??Array.from({length:round(act.long*60)},(_,i)=>({st:act.f((i+1)/60),dt:H,t:(i+1)/60,karts:titled}))
  // One contact at a time, as long as it lasts without a break.
  const live=new Map(),shut=(r,c)=>{const n=c.last-c.first+1;if(n>=15&&(!r.hold||c.depth>r.hold.depth))r.hold={...c,n};if(!r.peak||c.depth>r.peak.depth)r.peak={...c,n}}
  let f=0,st,t=0;const now={air:0,hic:0,greet:0,sad:0}
  const note=(a,b,depth,x,y,z)=>{
   if(depth<limit||depth<may(act.name,now,a,b))return
   const key=[id,act.name,a,b].join('|');let r=rows.get(key),c=live.get(key)
   if(!r)rows.set(key,r={id,act:act.name,a,b})
   if(c&&c.last<f-1){shut(r,c);c=null}
   if(!c)live.set(key,c={first:f,last:f,depth:0})
   c.last=f;if(depth>c.depth){c.depth=depth;c.t=t;c.at=[x,y,z];c.doing=doing(st)}
  }
  if(act.frames)d.settle(act.frames[0].st,.6);else if(typeof act.lead==='number')d.settle(act.f(0),act.lead);else d.settle(act.lead,1.2)
  const pts=LIMBS.map(()=>new Float32Array(TUBE*3)),wide=[0,0,0,0],seen=LIMBS.map(()=>new Uint8Array(TUBE))
  const inv=list.map(()=>M4()),up=list.map(()=>false),mid=list.map(()=>[0,0,0,0]),v=P(),track3=[]
  // How far a point is from a part, in metres of the world: the field is in the part's own, squashed space.
  const from=(F,e,o,x,y,z)=>{
   const s=look(F,e[o]*x+e[o+4]*y+e[o+8]*z+e[o+12],e[o+1]*x+e[o+5]*y+e[o+9]*z+e[o+13],e[o+2]*x+e[o+6]*y+e[o+10]*z+e[o+14]);if(s>8)return 9
   const k=hypot(g[0],g[1],g[2]);if(k<.5)return s
   return s*k/hypot(e[o]*g[0]+e[o+1]*g[1]+e[o+2]*g[2],e[o+4]*g[0]+e[o+5]*g[1]+e[o+6]*g[2],e[o+8]*g[0]+e[o+9]*g[1]+e[o+10]*g[2])}
  // A wing unfolds from nothing. In a space that is squashed to a tenth the nearest place is not the nearest in
  // the world, so what seems to touch a short wing is held against points all over it, where they really are.
  const near=(b,e,o,x,y,z)=>{const s=from(b.field,e,o,x,y,z);if(s<=0||s>.13||hypot(e[o],e[o+4],e[o+8])<1.5)return s
   const w=my.fromArray(e,o).invert().elements,p=b.skin;let best=.0169
   for(let i=0;i<p.length;i+=3){const u=p[i],v=p[i+1],t=p[i+2];best=min(best,(w[0]*u+w[4]*v+w[8]*t+w[12]-x)**2+(w[1]*u+w[5]*v+w[9]*t+w[13]-y)**2+(w[2]*u+w[6]*v+w[10]*t+w[14]-z)**2)}
   return best**.5}
  const corners=list.map(p=>new Float32Array(p.pts.length))
  for(const frame of frames){
   st=frame.st;t=frame.t??f/60
   if(frame.cut)d.settle(st);else d.update(st,frame.dt)
   if(t<0)continue
   f++;measured++
   for(const k in now)now[k]=max(0,now[k]-1)
   if(st.air>0)now.air=30;if(st.hic>0||st.hiccups)now.hic=30;if(st.greet)now.greet=30;if(st.beaten||st.mode==='lose')now.sad=30
   const c=curves.value
   if(alone){
    const now=LIMBS.map(([,[k]])=>{const o=k*4,line=P().addVectors(c[o],c[o+3]).multiplyScalar(.5);return [c[o].clone(),P().addVectors(c[o+1],c[o+2]).multiplyScalar(.375).addScaledVector(line,.25),c[o+3].clone(),line]})
    now.forEach(([a,m,e,line],i)=>{const l=track3[0]?.[i],out=m.distanceTo(line);if(l)note(LIMBS[i][0]+', middle','one frame, by itself',m.distanceTo(l[1])-(a.distanceTo(l[0])+e.distanceTo(l[2]))/2,m.x,m.y,m.z);if(out>.8)note(LIMBS[i][0]+', middle','the air, far out',out,m.x,m.y,m.z)})
    track3[0]=now;continue}
   if(jump){
    // How far a point lands from where its last step was taking it.
    const spots=LIMBS.flatMap(([name,[k]])=>{const o=k*4,m=P().addScaledVector(c[o],.125).addScaledVector(c[o+1],.375).addScaledVector(c[o+2],.375).addScaledVector(c[o+3],.125);return [[name+', middle',m],[name+', end',c[o+3].clone()]]})
    spots.push(['head',P(0,.6,0).applyMatrix4(B[1])]);track3.push(spots)
    if(f>(move?1:2))for(const [i,[name,p]] of spots.entries()){const a=track3[f-2][i][1],b=track3[f-3]?.[i][1];note(name,move?'one frame':'its own way',move?hypot(p.x-a.x,p.y-a.y,p.z-a.z):hypot(p.x-2*a.x+b.x,p.y-2*a.y+b.y,p.z-2*a.z+b.z),p.x,p.y,p.z)}
    continue}
   if(!${drinks}&&d.holds){const i=list.findIndex(p=>p.b===28),own=cans[d.holds];if(list[i].field!==own.field){list[i]={...list[i],...own};corners[i]=new Float32Array(own.pts.length)}}
   list.forEach((p,i)=>{const e=B[p.b].elements;up[i]=abs(e[0])+abs(e[1])+abs(e[2])>1e-4;if(!up[i])return
    inv[i].copy(B[p.b]).invert();v.set(...p.c).applyMatrix4(B[p.b]);mid[i]=[v.x,v.y,v.z,p.r*sqrt(max(e[0]**2+e[1]**2+e[2]**2,e[4]**2+e[5]**2+e[6]**2,e[8]**2+e[9]**2+e[10]**2))]
    const q=p.pts,w=corners[i];for(let n=0;n<q.length;n+=3){const x=q[n],y=q[n+1],z=q[n+2];w[n]=e[0]*x+e[4]*y+e[8]*z+e[12];w[n+1]=e[1]*x+e[5]*y+e[9]*z+e[13];w[n+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}})
   const K8=act.kart?frame.karts:null
   const solid=(i,x,y,z)=>{const m=mid[i];return up[i]&&(x-m[0])**2+(y-m[1])**2+(z-m[2])**2<(m[3]+.13)**2?from(list[i].field,inv[i].elements,0,x,y,z):9}
   const bit=(m,k,x,y,z)=>{const o=(m*PARTS+k)*ROW,b=garage3[m].bits[k];return (x-K8[o+16])**2+(y-K8[o+17])**2+(z-K8[o+18])**2<(b.r*1.12+.13)**2?(b.name==='wing'?near(b,K8,o,x,y,z):from(b.field,K8,o,x,y,z)):9}
   const torso=list.findIndex(p=>p.b===0)
   // Nobody sees what goes on inside the body, or inside the kart when all three hide it.
   const hidden=(x,y,z)=>solid(torso,x,y,z)<0||K8&&bit(0,0,x,y,z)<0&&bit(1,0,x,y,z)<0&&bit(2,0,x,y,z)<0
   LIMBS.forEach(([,[k,r]],n)=>{const o=k*4,p=pts[n],[a,b1,b2,e]=[c[o],c[o+1],c[o+2],c[o+3]];wide[n]=r*bend.value[k].w
    for(let i=0;i<TUBE;i++){const [q0,q1,q2,q3]=weights[i];p[i*3]=q0*a.x+q1*b1.x+q2*b2.x+q3*e.x;p[i*3+1]=q0*a.y+q1*b1.y+q2*b2.y+q3*e.y;p[i*3+2]=q0*a.z+q1*b1.z+q2*b2.z+q3*e.z
     seen[n][i]=hidden(p[i*3],p[i*3+1],p[i*3+2])?0:1}})
   // Tubes against tubes.
   for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=pts[i],b=pts[j];let best=81,at=-1
    for(let m=0;m<TUBE;m++)if(seen[i][m])for(let n=0;n<TUBE;n++)if(seen[j][n]){const e=(a[m*3]-b[n*3])**2+(a[m*3+1]-b[n*3+1])**2+(a[m*3+2]-b[n*3+2])**2;if(e<best){best=e;at=m*3}}
    if(at>=0)note(LIMBS[i][0],LIMBS[j][0],wide[i]+wide[j]-sqrt(best),a[at],a[at+1],a[at+2])}
   // Tubes against solids. A limb starts inside the body, so count from where it has come out.
   LIMBS.forEach(([name,[,,...own]],n)=>{const p=pts[n],w=wide[n],end=(TUBE-1)*3
    list.forEach((q,i)=>{
     if(!up[i]||own.includes(q.b))return
     // The arm that holds the can ends at it.
     const o=B[q.b].elements,near=(q.b===16||q.b===28)&&hypot(o[12]-p[end],o[13]-p[end+1],o[14]-p[end+2])<.5
     let out=q.b!==0,worst=-9,at=0
     // A leg begins inside the body, wherever that leans.
     for(let m=n>1&&q.b===0?TUBE/5|0:0;m<TUBE;m++){if(near&&hypot(o[12]-p[m*3],o[13]-p[m*3+1],o[14]-p[m*3+2])<.45)break
      const s=solid(i,p[m*3],p[m*3+1],p[m*3+2]);if(!out){if(s>=w)out=true;continue}if(w-s>worst&&(q.b===0||seen[n][m])){worst=w-s;at=m*3}}
     if(!out)note(name,'torso, all along',.2,p[54],p[55],p[56]);else if(worst>0)note(name,q.name,worst,p[at],p[at+1],p[at+2])
    })})
   // Gloves, shoes, the can and heads against solids.
   list.forEach((p,i)=>{const a=p.b;if(!up[i]||a===0||a===2||a===15)return
    list.forEach((q,j)=>{const b=q.b
     if(!up[j]||a===b||b===16||b===28||((a===1||a===20)&&b!==15&&b!==20)||a<15&&b<15&&b>8&&(p.name===q.name||a>b)||(a===16||a===28)&&(b===9||b===10)&&B[a].elements.slice(12,15).every((v,k)=>abs(v-B[b].elements[12+k])<.3))return
     if((a===1&&b===0)||(a===20&&b===0))return
     const l=mid[i],m=mid[j];if((l[0]-m[0])**2+(l[1]-m[1])**2+(l[2]-m[2])**2>(l[3]+m[3])**2)return
     let worst=0,at=-1;const w=corners[i]
     for(let n=0;n<w.length;n+=3){const s=-solid(j,w[n],w[n+1],w[n+2]);if(s>worst&&(s<=limit||b===0||!hidden(w[n],w[n+1],w[n+2]))){worst=s;at=n}}
     if(at>=0)note(p.name,q.name,worst,w[at],w[at+1],w[at+2])
    })
    // The kart, each part where the game had it.
    if(K8)for(let m=0;m<3;m++)for(let k=0;k<PARTS;k++){
     const o=(m*PARTS+k)*ROW,b=garage3[m].bits[k],l=mid[i];if((l[0]-K8[o+16])**2+(l[1]-K8[o+17])**2+(l[2]-K8[o+18])**2>(l[3]+b.r*1.12)**2)continue
     let worst=0,at=-1;const w=corners[i];for(let n=0;n<w.length;n+=3){const s=-bit(m,k,w[n],w[n+1],w[n+2]);if(s>worst){worst=s;at=n}}
     if(at>=0)note(p.name,b.name+': '+garage3[m].name,worst,w[at],w[at+1],w[at+2])}
   })
   if(K8)LIMBS.forEach(([name],n)=>{const p=pts[n],w=wide[n]
    for(let m=0;m<3;m++)for(let k=0;k<PARTS;k++){
     let out=n<2||k>0,worst=0,at=-1
     for(let i=0;i<TUBE;i++){const s=bit(m,k,p[i*3],p[i*3+1],p[i*3+2]);if(!out){if(s>=w*.5)out=true}else if(w-s>worst){worst=w-s;at=i*3}}
     if(at>=0)note(name,garage3[m].bits[k].name+': '+garage3[m].name,worst,p[at],p[at+1],p[at+2])}})
  }
  for(const [key,c] of live)shut(rows.get(key),c)
 }
}
return JSON.stringify({done:acts.length,measured,recorded:recorded,took:Date.now()-t0,rows:[...rows.values()]})
})()`
const port=+env.PORT||8640,seeds=(env.SEED||'5').split(',')
const run=(drivers,n,seed)=>new Promise((done,fail)=>{
 const e={...env,PORT:String(port+2*n),HASH:'#seed='+seed+'&drinks='+(env.DRINKS==='0'?0:1)};if(jobs>1)delete e.DEBUG_PORT
 const child=env.BROWSER?spawn('node',['tools/drive.mjs','Digit2:.13','Enter:.13','ArrowUp:.3','='+probe(drivers,seed)],{env:e}):spawn('node',['tools/bare.mjs'],{env:e});let out='',err=''
 if(!env.BROWSER)child.stdin.end(probe(drivers,seed))
 child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b)
 child.on('close',()=>{const line=out.split('\n').find(l=>l.startsWith('{"done"'));line?done(JSON.parse(line)):fail(Error('Nothing measured\n'+out.slice(-600)+err.slice(-1500)))})
})
// Every seed is a job, or several with some of the drivers each when there are more jobs than seeds.
const share=min0(Math.ceil(jobs/seeds.length),wanted.length),queue=seeds.flatMap(seed=>Array.from({length:share},(_,n)=>({seed,drivers:wanted.filter((_,i)=>i%share===n)}))),parts=[]
await Promise.all(Array.from({length:min0(jobs,queue.length)},async(_,n)=>{for(let q;q=queue.shift();){const p=await run(q.drivers,n,q.seed);for(const r of p.rows){r.seed=q.seed;if(seeds.length>1)r.act+=', seed '+q.seed}parts.push(p)}}))
const done=parts[0].done*seeds.length,rows=parts.flatMap(p=>p.rows),names=['Pip','Bram','Zing','Lulu','Nubbs','Mo & Jo'],measured=parts.reduce((a,p)=>a+p.measured,0)
if(env.TIMES)console.error(parts.map(p=>`${p.measured} frames, recorded in ${p.recorded} ms, all in ${p.took} ms`).join('\n'))
// The same fault on several karts is one place. Its longest contact and its deepest one may be different ones.
const by=new Map()
for(const r of rows){const [kind,kart]=r.b.split(': '),key=[r.id,r.act,r.a,kind].join('|');let e=by.get(key)
 if(!e)by.set(key,e={...r,b:kind,hold:null,peak:null,holds:[],peaks:[]})
 if(r.hold){if(kart)e.holds.push(kart);if(!e.hold||r.hold.depth>e.hold.depth)e.hold=r.hold}
 if(kart&&r.peak.depth>.1)e.peaks.push(kart);if(!e.peak||r.peak.depth>e.peak.depth)e.peak=r.peak}
const list=[...by.values()].sort((a,b)=>a.act.localeCompare(b.act)||a.id-b.id||b.peak.depth-a.peak.depth)
const say=(r,c,karts)=>console.log([r.act.padEnd(44),(names[r.id]??'#'+r.id).padEnd(8),(r.a+' in '+r.b+(karts.length?' ('+(karts.length===3?'all karts':karts.join(', '))+')':'')).padEnd(46),((c.depth*100).toFixed(1)+' cm').padStart(8),('at '+c.t.toFixed(2)+' s').padStart(11),('for '+(c.n/60).toFixed(2)+' s').padStart(11),c.at.map(v=>v.toFixed(2)).join(' ').padStart(18),' '+c.doing].join(' '))
const cm=Math.round(min*100)
if(jump){
 list.sort((a,b)=>b.peak.depth-a.peak.depth);for(const r of list)say(r,r.peak,[])
 console.log(`${list.length} places ${env.JUMP>1?'go further':'jerk more'} than ${cm} cm in a frame, in ${new Set(list.map(r=>r.act)).size} of ${done} acts, the worst ${Math.round((list[0]?.peak.depth??0)*100)} cm`)
}else{
 const stay=list.filter(r=>r.hold),deep=stay.filter(r=>r.hold.depth>.1),pass=list.filter(r=>r.peak.depth>.1&&!(r.hold?.depth>.1))
 console.log(`Deeper than ${cm} cm for a quarter of a second or more:`);for(const r of stay)say(r,r.hold,r.holds)
 console.log('\nDeeper than 10 cm for less:');for(const r of pass)say(r,r.peak,r.peaks)
 if(all){console.log('\nThe rest:');for(const r of list)if(!stay.includes(r)&&!pass.includes(r))say(r,r.peak,[])}
 console.log(`\n${list.length} places deeper than ${cm} cm, in ${new Set(list.map(r=>r.act)).size} of ${done} acts, ${measured} frames. ${stay.length} of them last a quarter of a second without a break, ${deep.length} of those deeper than 10 cm. ${pass.length} more are deeper than 10 cm for a shorter time`)
 if(seeds.length>1){console.log('\nThe deepest of each seed:');for(const seed of seeds){const r=list.filter(r=>r.seed===seed).reduce((a,r)=>!a||r.peak.depth>a.peak.depth?r:a,null);if(r)say(r,r.peak,r.peaks);else console.log('none, seed '+seed)}}
 process.exitCode=deep.length+pass.length?1:0
}
