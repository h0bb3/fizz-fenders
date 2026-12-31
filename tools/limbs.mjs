// Finds limbs that pass through things:
//   nice -n 19 node tools/limbs.mjs                 every driver, every act, every kart
//   ONLY=bow,sulk DRIVER=0,5 node tools/limbs.mjs   some of them
//   MIN=.02 ALL=1 node tools/limbs.mjs              shallower ones too, and a row for each kart
// It steps each act through its whole length at 60 Hz, on the drawing's own springs, and takes the
// curves and matrices its shader gets. Arms and legs are tubes of the radius the shader gives
// them. Gloves, shoes, heads, hats, the body, the can and the karts are their own meshes, turned into
// distance fields of 2.5 cm (karts 4 cm), so read a depth as good to about 2 cm. What is meant to
// touch, such as a hand on a cheek, is in `touch` with the depth it may have.
// Lists what is deeper than MIN (metres, default .04) for a quarter of a second or more, and with ALL=1
// also what only brushes by. Exits with 1 when something listed is deeper than 10 cm.
// DRINKS=1 takes the drivers with a drink in the hand, and measures all seven drinks at once as one shape.
// JUMP=1 lists jerks instead. Compare them with an earlier version: every change of act has some.
import {spawnSync} from 'node:child_process'
const min=+(process.env.MIN??.04),all=!!process.env.ALL,jump=!!process.env.JUMP,drinks=!!process.env.DRINKS
const probe=`(()=>{
const only=${JSON.stringify(process.env.ONLY?.split(',')??null)},who=${JSON.stringify(process.env.DRIVER?.split(',').map(Number)??null)},limit=${min},jump=${jump}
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
// ---- the parts
const soup=(geo,m,keep)=>{const a=geo.attributes.position,ix=geo.index?.array,n=ix?ix.length:a.count,t=[],v=P(),out=[]
 for(let i=0;i<n;i+=3){const tri=[0,1,2].map(k=>ix?ix[i+k]:i+k);if(keep&&!tri.every(keep))continue
  t.length=0;for(const k of tri){v.fromBufferAttribute(a,k);if(m)v.applyMatrix4(m);t.push(v.x,v.y,v.z)}out.push(...t)}return out}
const solids=[1,2,0,9,10,11,12,13,14,15,16,20,28],HELD=4
function parts(id){
 const d=toon.make(id),geo=d.group.children[0].geometry,rig=geo.attributes.rig,made={}
 for(const b of solids){
  const tris=[]
  if(b<28)tris.push(...soup(geo,null,i=>rig.getX(i)===b&&rig.getW(i)<2))
  else if(bigDrinks)for(let k=1;k<8;k++){d.settle({mode:'race',drink:k},.1);tris.push(...soup(d.group.children[2].geometry))}
  if(!tris.length)continue
  const seen=new Set(),pts=[];for(let i=0;i<tris.length;i+=3){const k=tris.slice(i,i+3).map(v=>round(v*200)).join();if(!seen.has(k)){seen.add(k);pts.push(tris[i],tris[i+1],tris[i+2])}}
  made[b]={field:field(tris,b===0||b===1||b===2||b>=20?.025:.0125),pts,name:B[b]}
 }
 return {d,made}
}
const {round,hypot}=Math
const chassis=vehicles.map((v,k)=>{
 const kart=buildKart(0,v),seat=kart.pilot.toon.group;kart.rig.updateMatrixWorld(true)
 const back=seat.matrixWorld.clone().invert(),tin=[],wheels=[],wing=[]
 const of=(o,m)=>{o.updateMatrixWorld(true);o.traverse(q=>{if(q.isMesh&&!q.material.map&&q.material!==shadowInk&&q.material!==pen&&!q.material.isShadow)m.push(...soup(q.geometry,back.clone().multiply(q.matrixWorld)))})}
 for(const w of kart.wings)w.wing.scale.x=1,w.wing.rotation.z=0,w.wing.updateMatrixWorld(true)
 of(kart.body.children[0],tin);of(kart.tab,tin);for(const w of kart.wheels)of(w.wheel,wheels);for(const w of kart.wings)of(w.wing,wing)
 const root=kart.body.matrixWorld.clone().premultiply(back)
 return {name:v.name,tin:field(tin,.04),wheels:field(wheels,.04),wing:field(wing,.04),root:P().setFromMatrixPosition(root)}
})
// ---- the acts. A step gives a state for the seconds since the act began.
const go={mode:'race',speed:.9},up=(t,a,b)=>clamp((t-a)/(b-a)),every=(t,s,d)=>t%s<d?max(.01,t%s/d):0
const race=(name,long,f,o={})=>({name,long,kart:true,lead:go,f:t=>({...go,...f(t)}),...o})
const stand=(name,long,f,o={})=>({name,long,lead:.4,f:typeof f==='function'?f:()=>f,...o})
const both=(name,long,f,o)=>[1,-1].map(q=>race(name+(q>0?' right':' left'),long,t=>f(t,q),o))
const pull=(t,q)=>({drift:q,steer:q*.8,pressure:up(t,.1,1.3)})
const acts=[
 stand('bow',8.8,{act:'bow',look:0}),stand('lift',4,{act:'lift',look:0}),
 ...[1,-1].flatMap(q=>[stand('clap '+q,4,{act:'clap',look:q}),stand('wave '+q,4,{act:'wave',look:0}),stand('wait '+q,5,{act:'wait',look:q}),stand('sulk '+q,8.8,{act:'sulk',look:q}),
  stand('sulk, then toast '+q,6,t=>t<1.9?{act:'sulk',look:q}:{act:'toast',look:q,seated:true,cheer:true,sing:t-1.9})]).filter(a=>a.name!=='wave -1'),
 stand('toast',7,t=>({act:'toast',look:0,sing:t})),
 race('line: win',4,t=>t<.9?{reach:true}:{mode:'win',cheer:true}),
 ...both('line: beaten',4,(t,q)=>t<.9?{reach:true}:t<1.26?{beaten:t-.89,lineSide:q}:{mode:'lose',beaten:t-.89,lineSide:q}),
 race('home, happy',4,()=>({mode:'win'})),race('home, sad',4,()=>({mode:'lose'})),
 race('hello',3,t=>t<1.7?{mode:'idle',speed:0,greet:t+.01}:{mode:'idle',speed:0},{lead:{mode:'idle'}}),
 race('hello, then ready',4,t=>({mode:t<1.7?'idle':'win',speed:0,greet:t+.01}),{lead:{mode:'idle'}}),
 race('garage',4,()=>({mode:'idle',speed:0}),{lead:{mode:'idle'}}),
 race('drink: hiccups',3.4,t=>({hiccups:true,hic:every(t,.62,.22)})),
 ...both('drink: hiccups in a drift',3,(t,q)=>({hiccups:true,hic:every(t,.62,.22),...pull(t,q)})),
 race('drink: rewound',2,t=>t<.82?{yank:1}:{}),race('drink: towed',1.6,t=>t<.88?{yank:.65}:{}),race('drink: dragged',1.4,t=>t<.8?{yank:.3}:{}),
 ...both('drink: holds the straw',2,(t,q)=>t<1.2?{rope:q}:{}),...both('drink: holds the straw in a bend',2,(t,q)=>t<1.2?{rope:q,steer:-q}:{steer:-q}),
 race('drink: stopped',1.5,t=>t<.9?{still:true}:{}),
 ...both('drink: laughs',2.6,(t,q)=>t<.6?pull(t,q):t<1.75?{gloat:1}:{}),
 ...both('drink: warned',2,(t,q)=>t<1.13?{alarm:max(.01,1-t/1.13),alarmSide:q}:{}),...both('drink: warned in a drift',2,(t,q)=>({...pull(t,q),...t<1.13?{alarm:max(.01,1-t/1.13),alarmSide:q}:{}})),
 race('drive: straight',2.5,()=>({})),...both('drive: bend',2,(t,q)=>({steer:q})),race('drive: steers from lock to lock',5,t=>({steer:sin(t*1.2566)})),race('drive: slalom',4,t=>({steer:Math.sign(sin(t*4))})),
 ...both('drive: drift and pop',3.4,(t,q)=>t<1.6?pull(t,q):{boost:t<2.5,pop:t<1.93?sin((t-1.6)/.33*PI):0,steer:q*.3}),
 ...both('drive: drift, from full lock to countersteer',4,(t,q)=>({...pull(t,q),steer:q*cos(up(t,.6,3.4)*PI)})),
 ...both('drive: one drift into the next',3,(t,q)=>t<1.2?pull(t,q):pull(t-1.2,-q)),
 race('drive: spun',1.6,t=>t<.4?{hit:max(.01,t/.4)}:{}),race('drive: bumped',1.5,t=>({bump:t<.33?1-t/.33:0})),
 race('drive: flies',2.4,t=>t<1.5?{air:sin(t/1.5*PI)}:{}),...both('drive: flies in a bend',2.4,(t,q)=>t<1.5?{air:sin(t/1.5*PI),steer:q}:{steer:q}),
 race('drive: dives',4,t=>({under:up(t,.3,1)})),race('drive: dives with a boost',3,t=>({under:up(t,.3,1),boost:t>1})),
 ...both('drive: looks back',3,(t,q)=>t<.5?pull(t,q):t<2?{back:true}:{}),...both('drive: looks back in a drift',3,(t,q)=>({...pull(t,q),back:t>.8&&t<2}))
].map(a=>!bigDrinks||!/^dri/.test(a.name)?a:{...a,name:a.name+', holding',lead:{...a.lead,drink:HELD},f:t=>({...a.f(t),drink:HELD})})
 .filter(a=>!only||only.some(o=>a.name.includes(o)))
// What is meant to touch, and how deep a glove may sink in.
const touch=[
 [/bow/,/right hand/,/torso/,.09],[/wait|wave/,/hand/,/torso/,.09],[/sulk|beaten/,/hand/,/hat|head/,.09],[/clap/,/hand/,/hand/,.09],
 [/hiccups/,/right hand/,/hat|head/,.09],[/flies|hello/,/hand/,/hat|head/,.09],[/./,/hand/,/wheel/,.09],
 // The seat: hips, thighs and heels rest on the can they sit in.
 [/./,/shoe/,/shoe/,.03]]
const arm=.098,leg=.108,K={'left arm':[0,arm,9,11],'right arm':[1,arm,10,12],'left leg':[2,leg,13],'right leg':[3,leg,14]}
const rows=new Map()
for(let id=0;id<roster.length;id++){
 if(who&&!who.includes(id))continue
 const {made}=parts(id)
 for(const act of acts){
  const d=toon.make(id),{bones,curves,bend}=d.uniforms,B=bones.value
  const note=(a,b,depth,t,x,y,z)=>{
   let ok=0;for(const [w,p,q,m] of touch)if(w.test(act.name)&&(p.test(a)&&q.test(b)||p.test(b)&&q.test(a)))ok=max(ok,m)
   if(depth<max(limit,ok))return
   const key=[id,act.name,a,b].join('|'),r=rows.get(key)
   if(!r)rows.set(key,{id,act:act.name,a,b,depth,t,n:1,at:[x,y,z]});else{r.n++;if(depth>r.depth){r.depth=depth;r.t=t;r.at=[x,y,z]}}
  }
  if(typeof act.lead==='number')d.settle(act.f(0),act.lead);else{d.settle(act.lead,1.2)}
  const inv=[],v=P(),grad=P(),frames=round(act.long*60)
  // How far a point is from a part, in metres of the world: the field is in the part's own, squashed space.
  const from=(b,x,y,z)=>{const I=inv[b];if(!I)return 9
   v.set(x,y,z).applyMatrix4(I);const s=look(made[b].field,v.x,v.y,v.z);if(s>8)return 9
   const e=I.elements;grad.set(e[0]*g[0]+e[1]*g[1]+e[2]*g[2],e[4]*g[0]+e[5]*g[1]+e[6]*g[2],e[8]*g[0]+e[9]*g[1]+e[10]*g[2])
   const k=hypot(g[0],g[1],g[2]);return k<.5?s:s*k/grad.length()}
  // JUMP=1 looks for jerks instead: how far a point lands from where its last step was taking it.
  const track=[];if(jump){for(let f=1;f<=frames;f++){const t=f/60;d.update(act.f(t),1/60)
    const c=curves.value,spots=Object.entries(K).flatMap(([name,[k]])=>{const o=k*4,mid=P().addScaledVector(c[o],.125).addScaledVector(c[o+1],.375).addScaledVector(c[o+2],.375).addScaledVector(c[o+3],.125);return [[name+', middle',mid],[name+', end',c[o+3].clone()]]})
    spots.push(['head',P(0,.6,0).applyMatrix4(B[1])]);track.push(spots)
    if(f>2)for(const [i,[name,p]] of spots.entries()){const a=track[f-2][i][1],b=track[f-3][i][1],j=hypot(p.x-2*a.x+b.x,p.y-2*a.y+b.y,p.z-2*a.z+b.z);note(name,'its own way',j,t,p.x,p.y,p.z)}}
   continue}
  for(let f=1;f<=frames;f++){
   const t=f/60,st=act.f(t);d.update(st,1/60);if(f%2)continue
   for(const b in made){const m=B[b],e=m.elements;inv[b]=abs(e[0])+abs(e[1])+abs(e[2])<1e-4?null:m.clone().invert()}
   // Nobody sees what goes on inside the body, or inside the kart when all three hide it.
   const hidden=p=>made[0]&&from(0,...p)<0||act.kart&&chassis.every(k=>look(k.tin,...p)<0)
   const lines=Object.entries(K).map(([name,[k,r,...own]])=>{
    const c=curves.value,o=k*4,w=r*bend.value[k].w,p=[]
    for(let i=0;i<=36;i++){const s=i/36,q=1-s,A=q*q*q,Bz=3*q*q*s,C=3*q*s*s,D=s*s*s;p.push([0,1,2].map(a=>{const x='xyz'[a];return A*c[o][x]+Bz*c[o+1][x]+C*c[o+2][x]+D*c[o+3][x]}))}
    return {name,k,p,w,own,seen:p.map(q=>!hidden(q))}})
   // Tubes against tubes.
   for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=lines[i],b=lines[j];let best=9,at
    for(const [m,p] of a.p.entries())if(a.seen[m])for(const [n,q] of b.p.entries())if(b.seen[n]){const e=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(e<best){best=e;at=p}}
    if(at)note(a.name,b.name,a.w+b.w-sqrt(best),t,...at)}
   // Tubes against solids. A limb starts inside the body, so count from where it has come out.
   for(const l of lines){
    for(const b in made){
     if(!inv[b]||l.own.includes(+b))continue
     // The arm that holds the can ends at it.
     if(b==='16'&&v.setFromMatrixPosition(B[16]).distanceTo(P(...l.p[36]))<.5)continue
     if(b==='28'&&v.setFromMatrixPosition(B[28]).distanceTo(P(...l.p[36]))<.5)continue
     let out=b!=='0',worst=-9,at
     for(const [m,p] of l.p.entries()){const s=from(b,...p);if(!out){if(s>=l.w)out=true;continue}if(l.w-s>worst&&(b==='0'||l.seen[m])){worst=l.w-s;at=p}}
     if(!out)note(l.name,'torso, all along',.2,t,...l.p[18]);else if(at)note(l.name,made[b].name,worst,t,...at)
    }
   }
   // Gloves, shoes, the can and heads against solids.
   for(const a of [9,10,11,12,13,14,16,1,20,28]){
    if(!made[a]||!inv[a])continue
    for(const b of a===1||a===20?[15,20]:[0,1,2,20,9,10,11,12,13,14,15]){
     if(!inv[b]||a===b||a<15&&b<15&&b>8&&(made[a].name===made[b].name||a>b)||(a===16||a===28)&&(b===9||b===10))continue
     let worst=-9,at;const q=made[a].pts,w=P()
     for(let i=0;i<q.length;i+=9){w.set(q[i],q[i+1],q[i+2]).applyMatrix4(B[a]);const s=-from(b,w.x,w.y,w.z);if(s>worst&&(s<=limit||b===0||!hidden([w.x,w.y,w.z]))){worst=s;at=[w.x,w.y,w.z]}}
     if(at)note(made[a].name,made[b].name,worst,t,...at)
    }
   }
   // The kart. Its tin swells with the pressure, and the wings come out in the air.
   if(act.kart)for(const k of chassis){
    const swell=(st.pressure??0)**2*1.11,sx=1+.071*swell,sy=1+.065*swell,{root}=k,sail=st.air>0?max(.001,clamp(st.air*2.7)):0
    // The body leans on its wheels in a bend, as in view.js. A banked road tilts them both.
    const roll=(st.steer??0)*.068,rc=cos(roll),rs=sin(roll)
    const tin=(x,y,z)=>min(look(k.tin,root.x+(x-root.x)/sx,root.y+(y-root.y)/sy,z),look(k.wheels,root.x+(x-root.x)*rc-(y-root.y)*rs,root.y+(x-root.x)*rs+(y-root.y)*rc,z))
    const wing=(x,y,z)=>{if(!sail)return 9;const side=x<0?-1:1,hx=root.x+.55*side,hy=root.y+.96,q=-side*(.21+.1*sin(t*6)),c=cos(q),s=sin(q),X=x-hx,Y=y-hy
     return look(k.wing,hx+(X*c-Y*s)/sail,hy+X*s+Y*c,z)}
    for(const l of lines){
     let out=l.name.includes('arm'),worst=-9,at,flap=-9,where
     for(const p of l.p){const s=tin(...p);if(!out){if(s>=l.w*.5)out=true}else if(l.w-s>worst){worst=l.w-s;at=p}
      const e=l.w-wing(...p);if(e>flap){flap=e;where=p}}
     if(at)note(l.name,'kart: '+k.name,worst,t,...at);if(where)note(l.name,'wing: '+k.name,flap,t,...where)
    }
    for(const a of [9,10,11,12,13,14,16,1,20,28]){if(!made[a]||!inv[a])continue
     let worst=-9,at,flap=-9,where;const q=made[a].pts,w=P()
     for(let i=0;i<q.length;i+=9){w.set(q[i],q[i+1],q[i+2]).applyMatrix4(B[a]);const s=-tin(w.x,w.y,w.z),e=-wing(w.x,w.y,w.z);if(s>worst){worst=s;at=[w.x,w.y,w.z]}if(e>flap){flap=e;where=[w.x,w.y,w.z]}}
     if(at)note(made[a].name,'kart: '+k.name,worst,t,...at);if(where)note(made[a].name,'wing: '+k.name,flap,t,...where)}
   }
  }
 }
}
return JSON.stringify({done:acts.length,rows:[...rows.values()]})
})()`
const run=spawnSync('node',['tools/drive.mjs',':.2','='+probe],{encoding:'utf8',maxBuffer:64e6,env:{...process.env,...drinks?{HASH:'#seed=5&drinks=1'}:{}}})
const line=run.stdout.split('\n').find(l=>l.startsWith('{"done"'))
if(!line)throw Error('Nothing measured\n'+run.stdout.slice(-600)+run.stderr.slice(-2500))
const {done,rows}=JSON.parse(line),names=['Pip','Bram','Zing','Lulu','Nubbs','Mo & Jo']
let list=rows
if(!all){
 // The same fault on several karts is one row.
 const by=new Map()
 for(const r of rows){const [kind,kart]=r.b.split(': '),key=[r.id,r.act,r.a,kind].join('|'),e=by.get(key)
  if(!e)by.set(key,{...r,b:kind,karts:kart?[kart]:[]});else{if(kart)e.karts.push(kart);if(r.depth>e.depth)Object.assign(e,{depth:r.depth,t:r.t,at:r.at});e.n=Math.max(e.n,r.n)}}
 list=[...by.values()].map(r=>({...r,b:r.b+(r.karts.length?' ('+(r.karts.length===3?'all karts':r.karts.join(', '))+')':'')}))
}
list.sort((a,b)=>a.act.localeCompare(b.act)||a.id-b.id||b.depth-a.depth)
const lasts=r=>r.n/30>=.25,bad=list.filter(r=>lasts(r)&&r.depth>.1)
for(const r of list)if(all||lasts(r))console.log([r.act.padEnd(34),(names[r.id]??'#'+r.id).padEnd(8),(r.a+' in '+r.b).padEnd(46),(Math.round(r.depth*100)+' cm').padStart(6),('at '+r.t.toFixed(2)+' s').padStart(11),('for '+(r.n/30).toFixed(2)+' s').padStart(11),r.at.map(v=>v.toFixed(2)).join(' ').padStart(18)].join(' '))
const deep=Math.round(min*100)
console.log(`${list.length} places deeper than ${deep} cm, in ${new Set(list.map(r=>r.act)).size} of ${done} acts. ${list.filter(lasts).length} of them last a quarter of a second or more and are listed, ${bad.length} of those are deeper than 10 cm`)
process.exitCode=bad.length?1:0
