// Opt-in handling comparison. A fresh load selects one ruleset for the
// whole party. The same seeds and the same karts work in every version.
const seamMode=max(0,['0','1','2'].indexOf(launchParam('seams')))
const seamRules=()=>classId===0?0:seamMode
// [station in metres, inset from the centre line]. See tools/apex.mjs.
// Use the inside of real bends. Leave room for racks, ramps, countdown
// paint and the full-width strips. A second peak can invite a deeper cut.
const apexLines={
 bay:[[112,2.5],[289,4.6],[428,3.2],[487,2.5],[576,4.6],[887,2.6]],
 mill:[[59,2.7],[142,4.5],[340,3.5],[465,2.7],[554,4.3],[637,5],[1053,3.5]],
 marina:[[151,4.2],[265,2.6],[402,2.8],[551,4.1],[697,3],[841,2.6],[928,4]],
 falls:[[96,3.6],[294,3],[821,4.8],[1152,3.4]],
 twist:[[342,4.6]],
 newyear:[[144,4],[292,2.6],[331,4.6],[653,3.1]]
}
const seamRadius=1.75,seamLength=14
let seams=[],handling=0
function resetSeams(){
 handling=seamRules()
 const spec=circuits[zone]
 seams=handling?(apexLines[spec.scenery]||[]).map(([s,inset])=>{
  const side=Math.sign(track(s).k)
  return {s,x:side*inset,side}
 }):[]
}
// A cut tops up pressure, never fires the boost. You still choose when to
// spend it. Keep the unwrapped station so a rewind cannot refill it.
function cutSeam(p){
 if(p.pressure<.16||p.pressure>=1||p.wall||p.s<p.highest)return
 const lap=Math.floor(p.s/lengthM),at=p.s-lap*lengthM
 for(const a of seams){
  if(abs(at-a.s)>seamLength/2||p.drift!==a.side||abs(p.x-a.x)>seamRadius)continue
  const mark=lap*lengthM+a.s
  if(mark<=p.lastSeam)return
  p.lastSeam=mark
  const gain=min(.44,1-p.pressure)
  p.pressure+=gain;p.seams++;p.seamGain+=gain
  p.seamFlash=time+.62;p.seamPercent=max(1,Math.round(gain*100))
  burst(p,punch,10)
  return
 }
}
// Only carry a deliberate steer out of a bend. Coasting into an outside
// wall, changing lanes on a straight or letting go after a bump never arms
// this. New steering or braking takes priority immediately.
function coastExit(p,k,turn,lateral){
 if(p.wall||p.scrape||p.bump||p.air||p.braking||p.v<18||abs(p.x)>6.4){
  p.exitUntil=p.carry=0
  return lateral
 }
 if(abs(k)>.006){
  p.carry=0
  if(turn*k>0||p.drift*k>0)p.exitUntil=time+.27
  return lateral
 }
 if(turn||p.drift){p.carry=0;return lateral}
 if(time<p.exitUntil&&p.turn*p.vx>0){
  p.carry=clamp(p.vx,-8,8)
  p.carryUntil=time+.30
  p.exitUntil=0
 }
 if(!p.carry||time>=p.carryUntil)return lateral
 const elapsed=1-(p.carryUntil-time)/.30
 const unwind=1-elapsed*elapsed
 const side=Math.sign(p.carry)
 return side*max(lateral*side,abs(p.carry)*unwind)
}
function roadLift(t){
 const straight=clamp((.006-abs(t.k))/.0035)
 const climb=clamp((t.f.y-.035)/.115)
 return 2.4*max(straight,climb)
}

// A single curved mesh per world. Length runs along the road, so a charge
// mark never reads as one of the full-width boost strips.
let fizzPaint
// Keep paint out of the cached reflection probes when switching class
// and returning to a visited course.
function paintSeams(){
 const old=world.userData.seamRoad
 if(old){if(handling)world.add(old);return}
 if(!seams.length)return
 fizzPaint??=print(texture(256,768,(c,w,h)=>{
  const line=(draw,width,color)=>{
   c.beginPath();draw();c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  c.lineCap=c.lineJoin='round'
  const cream='#fffbe7',pink='#ff5983',dark='#64143d'
  c.fillStyle='#ff1766cb';c.beginPath();c.roundRect(16,12,w-32,h-24,88);c.fill()
  for(let i=0;i<2;i++){
   c.save()
   if(i){c.translate(w,h);c.rotate(PI)}
   for(const [width,color] of [[37,dark],[27,cream],[9,pink]]){
    line(()=>{c.moveTo(60,40);c.quadraticCurveTo(20,66,20,124);c.lineTo(20,268)},width,color)
    line(()=>{c.moveTo(w-60,40);c.quadraticCurveTo(w-20,66,w-20,124);c.lineTo(w-20,268)},width,color)
   }
   c.restore()
  }
  function bubble(x,y,r){
   c.beginPath();c.arc(x,y,r,0,TAU)
   c.fillStyle=pink;c.fill()
   c.lineWidth=18;c.strokeStyle=dark;c.stroke()
   c.lineWidth=10;c.strokeStyle=cream;c.stroke()
   line(()=>c.arc(x,y,r*.61,PI*1.1,PI*1.45),max(6,r*.22),cream)
  }
  bubble(120,134,42);bubble(165,232,24);bubble(118,375,78)
  bubble(169,525,39);bubble(98,626,34);bubble(164,692,20)
 }),{side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const points=[],uv=[],faces=[],rows=14
 for(const a of seams){
  const first=points.length/3
  for(let i=0;i<=rows;i++)for(let u=0;u<=1;u++){
   const pos=track(a.s+(i/rows-.5)*seamLength,a.x+(u*2-1)*seamRadius,.045).p
   points.push(pos.x,pos.y,pos.z);uv.push(u,i/rows)
  }
  for(let i=0;i<rows;i++){
   const j=first+2*i
   faces.push(j,j+2,j+1,j+1,j+2,j+3)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(faces)
 world.userData.seamRoad=mesh(world,geo,fizzPaint)
}
function seamHint(p,el){
 let msg=''
 if(!p.finish&&!p.stuck&&!p.rewind&&!p.spin&&!p.air&&!p.threat&&!lookingBack(p)){
  if(time<p.seamFlash)msg='APEX! +'+p.seamPercent+'%'
  else if(!p.seams&&p.pressure<1&&p.v>12){
   const s=mod(p.s,lengthM)
   if(seams.some(a=>a.s>s&&a.s<s+47))msg='DRIFT ON BUBBLES'
  }
 }
 setText(el,msg)
}
