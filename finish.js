// A separate lens follows the stored run-in. The original finishing order,
// scoring, positions, and input state are never modified by the review.
const finishLens=new T.PerspectiveCamera(42,1,.08,620)
let filmTime=0,armed=false
function reviewFinish(dt){
 const over=state==='won'||state==='over'
 const held=rearKeys.some((key,i)=>_held.has(key)||phone[i]&256)
 if(!over||!held||!armed||!tape.stamp){
  armed=over&&!held
  if(!$('review').hidden){
   $('review').hidden=true
   $('over').classList.remove('reviewing')
  }
  filmTime=0
  return false
 }
 const winner=cars[tape.winner]
 if($('review').hidden){
  $('review').hidden=false
  $('over').classList.add('reviewing')
  const runner=cars.filter(p=>p!==winner).sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.s-a.s)[0]
  const diff=runner.finish-tape.stamp
  const gap=runner.finish&&diff<.8?' &nbsp; · &nbsp; '+escapeHTML(roster[runner.id].name.toUpperCase())+' '+timeGap(diff)+(diff>=.1?' s':''):''
  $('filmResult').innerHTML=portraits[winner.id]+' '+escapeHTML(roster[winner.id].name.toUpperCase())+' &nbsp; '+formatScore(tape.stamp,3)+gap
 }
 const length=1.65
 filmTime=min(length,filmTime+dt*.4)
 const stamp=tape.stamp-length+filmTime
 const n=tape.frames.length
 const ticks=clamp((tape.end-stamp)/STEP,0,n-1)
 const frame=i=>tape.frames[mod(tape.next-1-i,n)]
 const a=frame(Math.floor(ticks)),b=frame(Math.ceil(ticks))
 const poses=cars.map(p=>{
  const q={...p,anim:0}
  for(const key of poseKeys){
   const u=+a[p.i][key],v=+b[p.i][key],f=ticks%1
   q[key]=poseSteps.has(key)?(f<.5?u:v):mix(u,v,f)
  }
  return q
 })
 const focus=poses[winner.i]
 const progress=filmTime/length
 const freeze=filmTime===length
 setText($('rate'),freeze?'AT THE LINE':'0.4×')
 setText($('atLine'),formatScore(stamp,3))
 $('elapsed').style.width=progress*100+'%'
 for(const p of poses){
  p.obj.visible=Math.abs(p.s-focus.s)<105
  if(!p.obj.visible)continue
  p.kart.detail(abs(p.s-focus.s)>20)
  drawCar(p,0,false,true,stamp)
 }
 prize.visible=confetti.visible=crown.visible=false
 for(const d of drinks)d.base.visible=false
 // A low tracking shot opens out for a pack finish. Look toward the
 // drivers from the safer, inside of the road.
 const lens=finishLens
 lens.aspect=innerWidth/innerHeight
 let lo=focus.x,hi=focus.x
 for(const p of poses){
  const weight=clamp((13-abs(p.s-focus.s))/8)
  const x=mix(focus.x,p.x,weight)
  lo=min(lo,x);hi=max(hi,x)
 }
 const middle=(lo+hi)*.5
 const scale=max(1,(hi-lo+5.9)/(lens.aspect*5.96))
 const point=track(focus.s,middle)
 const side=clamp(-middle*.77-3.1+progress*4,-5.4,5.4)*(1-clamp((progress-.8)/.2)**2)
 lens.position.copy(point.p).addScaledVector(point.f,8.6*scale).addScaledVector(point.u,(2.3+3.4*progress*progress)*scale).addScaledVector(point.r,side)
 lens.up.copy(point.u)
 lens.lookAt(point.p.clone().addScaledVector(point.u,1.42))
 lens.fov=40;lens.updateProjectionMatrix()
 sky.position.copy(lens.position);atmosphere(lens)
 renderer.setViewport(0,0,innerWidth,innerHeight)
 renderer.render(scene,lens)
 return true
}
