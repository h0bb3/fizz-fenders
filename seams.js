// Select once per page. The default uses the same rules and record
// books as #seams=2. Easy Pop always keeps its original handling.
const seamOption=launchParam('seams')
const seamMode=seamOption==='0'?0:seamOption==='1'?1:2
const seamRules=()=>classId===0?0:seamMode
// [station in metres, inset from the centre line]. See tools/apex.mjs.
// Use the inside of real bends. Leave room for racks, ramps, countdown
// paint and the full-width strips. A second peak can invite a deeper cut.
const apexLines={
 bay:[[112,4.9],[289,5.4],[428,1.8],[487,1.8],[576,5.4],[887,2.3]],
 mill:[[59,4.9],[142,5.4],[340,1.8],[465,4.9],[554,5.3],[637,5.5],[1053,5]],
 marina:[[151,5.3],[265,1.8],[402,4.9],[510,5.2],[697,2.4],[841,1.8],[928,5.2]],
 falls:[[96,5.1],[294,5],[821,5.4],[1182,5]],
 twist:[[328,5.4]],
 newyear:[[144,5.2],[292,4.9],[331,5.4],[653,5]]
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
function resetBubbleDriver(p){
 Object.assign(p,{
  seams:0,seamGain:0,lastSeam:-Infinity,seamFlash:0,lastHint:-Infinity,hints:0,
  lastTouch:-Infinity,touches:0,touchFlash:0,closeFlash:0,
  seamExtra:0,apexDrift:false,apexUntil:0,softSide:0,softUntil:0,
  carry:0,carryUntil:0,exitUntil:0
 })
}
// The four tyre contacts follow the same yaw and axle spacing as the rig.
// Project them onto the painted lane, including the shoulder of each tyre.
function onBubbles(p,ds,dx){
 if(abs(ds)>seamLength/2+2||abs(dx)>seamRadius+2.6)return 0
 let close=false
 const yaw=p.turn*.198+p.slide*.42,c=cos(yaw),s=sin(yaw)
 const axle=p.fat?1.18:1.04,half=p.fat?.365:.31
 for(let side=-1;side<=1;side+=2)for(let end=-1;end<=1;end+=2){
  const x=dx+side*axle*c+end*1.055*s
  const z=ds+end*1.055*c-side*axle*s
  if(abs(z)>seamLength/2+half*abs(s))continue
  const gap=abs(x)-seamRadius-half*c
  if(gap<=0)return 1
  if(gap<.6)close=true
 }
 return close?-1:0
}
// One award per unwrapped station. A plain crossing can still become a
// drift while a tyre is on the bubbles. Rewind cannot refill the same mark.
function cutSeam(p){
 if(p.air||p.s<p.highest||!p.v)return
 const lap=Math.floor(p.s/lengthM),at=p.s-lap*lengthM
 for(const a of seams){
  const mark=lap*lengthM+a.s
  if(mark<=p.lastSeam)continue
  const contact=onBubbles(p,at-a.s,p.x-a.x)
  if(!contact)continue
  if(contact<0){
   if(p.drift===a.side&&p.s>=mark)p.closeFlash=time+.4
   return
  }
  if(p.drift!==a.side||p.scrape){
   if(mark>p.lastTouch){
    p.lastTouch=mark;p.touches++;p.touchFlash=time+.65
    burst(p,punch,5)
   }
   return
  }
  p.lastSeam=mark
  const gain=min(.44,1-p.pressure)
  p.pressure+=gain;p.seams++;p.seamGain+=gain
  // At gold, bank the surplus as extra thrust for this release only.
  const extra=(.44-gain)*.7
  p.apexDrift=true;p.seamExtra+=extra
  p.seamFlash=time+.65
  p.softSide=a.side;p.softUntil=time+.39
  burst(p,extra>.1?gold:punch,12)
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
// Full forward thrust as the rear wheels straighten. Sliding keeps a
// smaller share. A pop earned on the paint carries the full lift.
function seamSpeed(p,t){
 if(p.jet||p.air||p.surf)return 0
 if(p.boost)return time<p.apexUntil?2.4:0
 const straight=clamp((.006-abs(t.k))/.0035)
 const climb=clamp((t.f.y-.035)/.115)
 return 2.4*max(straight,climb)*(1-.6*abs(p.slide))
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
// A single lesson per seat, in the same slot as the drift instructions.
// Never put a lesson on top of a drink warning, a link or a result.
const learnedBubbles=[false,false,false,false]
function seamHint(p,$){
 if(p.seams>=2)learnedBubbles[p.i]=true
 if(p.finish||p.air||p.spin||p.threat||!$('incoming').hidden||lookingBack(p))return ''
 if(p.drift){
  if(p.pressure<1&&time<p.closeFlash&&time>=p.seamFlash)return 'CLOSE!'
  if(time<p.seamFlash)return p.seamExtra>.19?'APEX! LONG POP':'APEX! FIZZ'
  return ''
 }
 if(learnedBubbles[p.i]||p.scrape||p.pressure||$('pop').textContent||chase||p.drag)return ''
 if(time<p.touchFlash)return p.touches<=2?'DRIFT HERE!':''
 if(p.touches>=2||p.v<12)return ''
 const s=mod(p.s,lengthM)
 const ahead=seams.find(a=>a.s>s&&a.s<s+47)
 if(!ahead)return ''
 const mark=Math.floor(p.s/lengthM)*lengthM+ahead.s
 if(mark>p.lastHint){
  if(p.hints>=6)return ''
  p.lastHint=mark;p.hints++
 }
 return mark===p.lastHint?'DRIFT ON BUBBLES':''
}
