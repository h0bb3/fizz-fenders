// The results screen already accepts a rematch while this short shot plays.
// Keep the first LOCAL finish as well as the winner's longer manual replay.
// A late finisher should see their own kart, even if the CPU won by a mile.
const lineFilm={frames:[],next:0,end:0,focus:0,elapsed:0,duration:0}
function clearLineFilm(){
 lineFilm.frames.length=lineFilm.next=lineFilm.end=lineFilm.duration=0
 $('finishCall').hidden=true
 $('over').classList.remove('calling')
}
function collectLine(){
 const f=lineFilm
 if(f.end)return
 if(chase?time<chaseLength-.68:!cars.some(p=>p.human&&p.s>(trial?lengthM:finishLine)-96))return
 const frame=f.frames[f.next]??=cars.map(()=>({}))
 for(const p of cars){
  const dst=frame[p.i]
  for(const key of poseKeys)dst[key]=p[key]
  dst.offRoad=!!p.finish&&!p.v
 }
 f.next=(f.next+1)%80
 if(chase?time+1e-8>=chaseLength:trial?player.s>=lengthM:cars.some(p=>p.human&&p.finish)){
  const focus=trial?player:chase?sortedCars()[0]:sortedCars().find(p=>p.human)
  f.focus=focus.i;f.end=time
 }
}
function announceLine(){
 const f=lineFilm
 if(!f.end)return
 const order=sortedCars(),focus=cars[f.focus]
 const gap=p=>chase?abs(p.kept-focus.kept):p.finish&&focus.finish?abs(p.finish-focus.finish):abs(p.s-focus.s)/max(1,p.v,focus.v)
 const beside=trial?null:order.filter(p=>p!==focus).sort((a,b)=>gap(a)-gap(b))[0]
 const close=beside&&gap(beside)<.36
 const margin=!close||chase?'':beside.finish?timeGap(gap(beside)).replace(/^\+/,'')+(gap(beside)>=.1?' s':''):
  abs(beside.s-focus.s).toFixed(1)+' m'
 // A rival already over the line leaves the road on the very next
 // simulation tick. End at their crossing when the local kart lost narrowly.
 const earlier=close&&!chase&&beside.finish&&beside.finish<focus.finish
 const back=earlier?clamp(Math.floor((f.end-beside.finish)/STEP),0,f.frames.length-1):0
 f.stop=f.end-back*STEP
 f.span=min(close?.47:.28,(f.frames.length-1-back)*STEP)
 const shot=$('finishCall')
 const label=trial?'TIME TRIAL':chase?'CAP CHASE':cup?'HEAT '+(heat+1):'RACE'
 shot.querySelector('strong').textContent=close&&!chase?'PHOTO FINISH'+(margin?'  ·  '+margin:''):label
 shot.querySelector('footer').innerHTML=cars.slice(0,seats).map(p=>{
  const rank=ordinal(1+order.indexOf(p))
  const value=trial?formatScore(time,3):chase?p.kept.toFixed(2)+' s':p.finish?formatScore(p.finish,3):'DNF'
  return '<div>'+portraits[p.id]+'<span>'+(seats>1?'P'+(p.i+1):escapeHTML(roster[p.id].name))+'</span><b>'+(trial?'TIME':rank)+'</b><i>'+value+'</i></div>'
 }).join('')
 shot.hidden=false
 $('over').classList.add('calling')
 f.close=close;f.rival=close?beside.i:-1
 f.arrive=close?1.28:.76;f.duration=close?1.95:1.42;f.elapsed=0
}
function showLine(dt,over,manual){
 const f=lineFilm
 if(!f.duration)return false
 f.elapsed+=dt
 if(!over||manual||reelBusy()||f.elapsed>=f.duration){
  $('finishCall').hidden=true
  $('over').classList.remove('calling')
  f.duration=0
  return false
 }
 const progress=clamp(f.elapsed/f.arrive)
 const stamp=f.stop-(1-progress)*f.span
 const scale=clamp(f.elapsed*6)
 $('finishCall').style.setProperty('--stamp',.7+.3*scale+.12*sin(PI*scale))
 renderFilm(f,stamp,progress,f.focus)
 return true
}

// A separate lens follows the stored run-in. The original finishing order,
// scoring, positions, and input state are never modified by the review.
const finishLens=new T.PerspectiveCamera(42,1,.08,620)
let filmTime=0,armed=false
function reviewFinish(dt){
 const over=state==='won'||state==='over'
 const held=rearKeys.some((key,i)=>_held.has(key)||phone[i]&256)
 if(showLine(dt,over,held&&armed&&tape.stamp)){
  armed=!held;return true
 }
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
 const progress=filmTime/length
 const freeze=filmTime===length
 setText($('rate'),freeze?'AT THE LINE':'0.4×')
 setText($('atLine'),formatScore(stamp,3))
 $('elapsed').style.width=progress*100+'%'
 renderFilm(tape,stamp,progress,tape.winner)
 return true
}
function renderFilm(strip,stamp,progress,lead){
 const n=strip.frames.length
 const ticks=clamp((strip.end-stamp)/STEP,0,n-1)
 const frame=i=>strip.frames[mod(strip.next-1-i,n)]
 const a=frame(Math.floor(ticks)),b=frame(Math.ceil(ticks))
 const poses=cars.map(p=>{
  const q={...p,anim:0,offRoad:frame(Math.round(ticks))[p.i].offRoad}
  for(const key of poseKeys){
   const u=+a[p.i][key],v=+b[p.i][key],f=ticks%1
   q[key]=poseSteps.has(key)?(f<.5?u:v):mix(u,v,f)
  }
  return q
 })
 const focus=poses[lead]
 for(const p of poses){
  p.obj.visible=p===focus||!trial&&!p.offRoad&&Math.abs(p.s-focus.s)<105
  if(!p.obj.visible)continue
  p.kart.detail(abs(p.s-focus.s)>20)
  drawCar(p,0,false,true,stamp)
 }
 prize.visible=confetti.visible=crown.visible=false
 for(const d of drinks)d.base.visible=false
 // A low tracking shot opens out for a pack finish. Look toward the
 // drivers from the safer, inside of the road.
 // It stays under the pennants, which hang 7.2 m above the road.
 const lens=finishLens
 lens.aspect=innerWidth/innerHeight
 let lo=focus.x,hi=focus.x
 for(const p of poses){
  if(p.offRoad||trial&&p!==focus)continue
  const weight=clamp((13-abs(p.s-focus.s))/8)
  const x=mix(focus.x,p.x,weight)
  lo=min(lo,x);hi=max(hi,x)
 }
 const middle=(lo+hi)*.5
 const scale=max(1,(hi-lo+5.9)/(lens.aspect*5.96))
 const point=track(focus.s,middle)
 const side=clamp(-middle*.77-3.1+progress*4,-5.4,5.4)*(1-clamp((progress-.8)/.2)**2)
 lens.position.copy(point.p).addScaledVector(point.f,8.6*scale).addScaledVector(point.u,min(6.2,(2.3+3.4*progress*progress)*scale)).addScaledVector(point.r,side)
 lens.up.copy(point.u)
 lens.lookAt(point.p.clone().addScaledVector(point.u,1.42))
 lens.fov=40;lens.updateProjectionMatrix()
 sky.position.copy(lens.position);atmosphere(lens)
 renderer.setViewport(0,0,innerWidth,innerHeight)
 renderer.render(scene,lens)
}
