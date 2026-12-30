// Lay down pairs of ribbons in road coordinates. Join neighboring cross
// sections exactly, even on an offset lane whose bank changes rapidly.
function ribbon(material,capacity){
 const geo=new T.BufferGeometry(),indices=[]
 const attr=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(capacity*4*size),size)
  a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a)
  return a
 }
 const pos=attr('position',3),uv=attr('uv',2),color=attr('color',4)
 for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2)
 geo.setIndex(indices);geo.setDrawRange(0,0)
 const body=mesh(scene,geo,material)
 body.frustumCulled=false
 let count=0
 function vertex(point,u,v,tint,alpha){
  pos.setXYZ(count,point.x,point.y,point.z);uv.setXY(count,u,v)
  color.setXYZW(count++,tint.r,tint.g,tint.b,alpha)
 }
 function segment(a,b,c,va,vb,ca,cb){
  if(count>=capacity*4)return
  vertex(a[0],0,va,c,ca);vertex(a[1],1,va,c,ca)
  vertex(b[0],0,vb,c,cb);vertex(b[1],1,vb,c,cb)
 }
 function flush(){
  geo.setDrawRange(0,count*1.5)
  if(count)for(let a of [pos,uv,color]){
   a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true
  }
  count=0
 }
 return {segment,flush}
}
function ribbonPaint(draw){
 const tex=texture(128,256,draw)
 tex.wrapT=T.RepeatWrapping
 return print(tex,{side:T.DoubleSide,transparent:true,vertexColors:true,depthWrite:false,forceSinglePass:true,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
const tyreInk=ribbonPaint((ctx,w,h)=>{
 for(let i=0;i<w;i++){
  const alpha=(.42+.5*sin(i*.73)**8)*clamp(min(i,w-i)/12)
  ctx.fillStyle='rgba(255,255,255,'+alpha+')'
  ctx.fillRect(i,0,1,h)
 }
})
const froth=ribbonPaint((ctx,w,h)=>{
 const gradient=ctx.createLinearGradient(0,0,w,0)
 for(let [t,col] of [[0,'#2bfaff00'],[.11,'#22cfffbb'],[.17,'#41fcff'],[.34,'#cfffff'],[.44,'#ffffff'],[.63,'#35fff4'],[.82,'#00cbff'],[1,'#00e7ff00']])gradient.addColorStop(t,col)
 ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
 for(let i=0;i<42;i++){
  ctx.fillStyle=i%2?'#effffcbb':'#059bd246'
  ctx.beginPath();ctx.ellipse(6+(i*37)%116,12+(i*17)%230,2+i%4,2+i%7,0,0,TAU);ctx.fill()
 }
})
const skidBrush=ribbon(tyreInk,1100),foamBrush=ribbon(froth,550)
const honey=ribbonPaint((ctx,w,h)=>{
 ctx.fillStyle='#ff901c';ctx.fillRect(0,0,w,h)
 ctx.fillStyle='#ffeb0a';ctx.fillRect(9,0,w-18,h)
 ctx.fillStyle='#fff9cc';ctx.fillRect(39,0,w-78,h)
 for(let i=0;i<26;i++){
  ctx.beginPath();ctx.arc((i*73)%w,(i*45)%h,3+i%9,0,TAU);ctx.fill()
 }
})
const honeyBrush=ribbon(honey,200)
const foamTint=C(0xffffff),rubberTint=C(0x171134),marks=[]
function section(s,x,w,y){
 const t=track(s,x,y)
 return [t.p.clone().addScaledVector(t.r,-w),t.p.addScaledVector(t.r,w)]
}
function printTires(p,dt){
 if(!dt)return
 const active=state==='playing'&&!p.air&&!p.hop&&p.v>7&&(p.drift||p.braking||p.spin||p.scrape)
 if(!active){p.contact=null;return}
 const a=p.kart.rig.rotation.y,s=sin(a),c=cos(a),width=p.fat?.305:.242
 if(p.contact&&p.s-p.contact.s<.42)return
 const mark={s:p.s,w:width,t:clock,lines:[]}
 for(let d of [-1,1]){
  const off=(p.fat?1.18:1.04)*d
  const x=p.x+off*c+1.055*s,z=1.055*c-off*s
  mark.lines.push(section(p.s-z,x,width,.038))
 }
 if(p.contact&&p.s-p.contact.s<6)marks.push([p.contact,mark])
 p.contact=mark
}
function drawRibbons(){
 let first=0
 while(first<marks.length&&clock-marks[first][1].t>1.8)first++
 if(first)marks.splice(0,first)
 for(let [a,b] of marks){
  const ca=clamp(1.72-(clock-a.t)),cb=clamp(1.72-(clock-b.t))
  for(let d=0;d<2;d++)skidBrush.segment(a.lines[d],b.lines[d],rubberTint,0,1,ca,cb)
 }
 skidBrush.flush()
 const tips=[null,null,null,null]
 for(let w of wakes){
  const i=w.p.i,a=tips[i]
  w.stripes??=[-1,1].map(d=>section(w.s,w.x+d*.91,w.gold?.68:.36,.078))
  if(a&&w.s-a.s<4.2&&a.seq===w.seq-1){
   for(let d=0;d<2;d++)(w.gold?honeyBrush:foamBrush).segment(a.stripes[d],w.stripes[d],foamTint,a.s*.21,w.s*.21,clamp(a.life*1.7),clamp(w.life*1.7))
  }
  tips[i]=w
 }
 foamBrush.flush();honeyBrush.flush()
}
