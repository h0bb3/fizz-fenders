// The results, on a podium of crown caps: the winner takes a bow, the next two are good sports
// about it and the last one is not. It stands on the finish line and has a lens of its own, like
// the finish film. #podium=0 goes back to the winner's kart.
const podiumOn=driverLook==='ink'&&launchParam('podium')!=='0'
const podiumLens=new T.PerspectiveCamera(40,1,.08,620),actors=new Map(),podiums=new Map(),playing=[]
let stage
function crownCap(caps,col,y,r=1.12){
 const h=.36,teeth=21,geo=new T.CylinderGeometry(r*.88,r,h,teeth*4,4,true),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  // The skirt flares into teeth below a rounded shoulder.
  const down=.5-p.getY(i)/h,a=Math.atan2(p.getZ(i),p.getX(i)),q=1+.055*down*cos(a*teeth)+(down<.1?-.03:0)
  p.setX(i,p.getX(i)*q);p.setZ(i,p.getZ(i)*q)
 }
 geo.computeVertexNormals()
 const g=group(caps,0,y+h/2,0)
 mesh(g,geo,shiny(col))
 cyl(g,shiny(col),0,h/2-.005,0,r*.855,.02,r*.88,48)
 cyl(g,light(vanilla),0,h/2+.008,0,r*.66,.012,r*.66,48)
 return g
}
// Rank decides the act and the place. x runs to the left as the audience sees it.
function castPodium(){
 stage??=group(scene)
 for(const a of playing)a.group.removeFromParent()
 playing.length=0
 const final=cup&&heat===cupIds.length-1
 const order=trial?[player]:sortedCars()
 if(final)order.sort((a,b)=>totals[b.i]-totals[a.i])
 const last=order.length-1,alone=!last,beaten=alone&&state!=='won'
 const layout=order.length+(beaten?' beaten':''),built=podiums.has(layout)
 if(!built)podiums.set(layout,group(stage))
 const caps=podiums.get(layout)
 for(const g of podiums.values())g.visible=g===caps
 const spots=[[0,0,3],[2.32,.1,2],[-2.32,.1,1]]
 for(let i=0;i<=last;i++){
  const p=order[i],bottom=i===last&&!alone
  const [x,z,steps]=bottom?[last>3?-3.05:-3.72,last>3?-2.7:-1.5,0]:spots[i]??[(i%2?1:-1)*4.45,.5,0]
  const party=circuits[zone].midnight&&!alone
  const act=party&&!bottom&&!(final&&!i)?'toast':alone?beaten?'wait':'bow':bottom?'sulk':i===0?final?'lift':'bow':['','clap','wave'][i]??'wait'
  if(!actors.has(p.id))actors.set(p.id,toon.make(p.id))
  const drawing=actors.get(p.id),high=beaten?0:steps*.36
  if(!built){
   for(let k=0;k<high/.36-.1;k++)crownCap(caps,[gold,0xdfe8f5,0xf08a4a][i],k*.36).position.setX(x).setZ(z)
   shadow(caps,x,.035,z,high?3.1:2.1,high?3.1:1.9)
   if(high)shadow(caps,x,high+.02,z,1.7,1.5)
  }
  drawing.group.position.set(x,high,z)
  // The sulker has turned away from it all.
  drawing.group.rotation.y=bottom?.28:-x*.07
  stage.add(drawing.group)
  const line={act,look:act==='wave'?0:Math.sign(x)}
  if(party&&!bottom)line.sing=0
  drawing.settle(line,.4)
  playing.push({drawing,group:drawing.group,line,joins:party&&bottom?1.9:0})
 }
 stage.scale.setScalar(alone?.94:last>3?.64:.76)
 // Half the way from the first to the last of them, so the picture is centred.
 stage.userData.lean=alone||last>3?0:-1
 if(!built){finish(caps);if(kartLine)penLine(caps,'podium '+layout)}
}
let raised=false,sung=0
// Draws the podium instead of the race. False when there is none to draw.
function celebrate(dt){
 const now=state==='help'?_helpFrom:state
 const show=podiumOn&&(now==='won'||now==='over')
 if(!show){raised=false;return false}
 if(!raised){raised=true;sung=0;castPodium()}
 const spot=track(cars[hero].s)
 stage.position.copy(spot.p);stage.quaternion.copy(spot.q);stage.visible=true
 sung+=dt
 for(const a of playing){
  // On the course where midnight strikes they all sing. The sulker holds out for a while
  // and then joins in from the ground, where nobody is hidden.
  if(a.joins&&sung>a.joins){Object.assign(a.line,{act:'toast',seated:true,cheer:true,sing:0});a.joins=0;a.turning=true}
  if(a.line.sing!==undefined)a.line.sing=sung
  if(a.turning)a.group.rotation.y=ease(a.group.rotation.y,-.25,dt*7)
  a.drawing.update(a.line,dt)
 }
 for(const p of cars)p.obj.visible=false
 for(const d of drinks)d.base.visible=false
 for(const g of tabs)g.visible=false
 crown.visible=false
 stage.updateMatrixWorld(true)
 if(prize.visible){
  // The champion holds the cup up.
  prize.position.setFromMatrixPosition(playing[0].drawing.hand).add(V(.05,.24,0))
  playing[0].group.localToWorld(prize.position)
  prize.quaternion.copy(stage.quaternion);prize.rotateY(.4+.2*sin(clock*2));prize.scale.setScalar(.44)
 }
 const lens=podiumLens,aspect=innerWidth/max(1,innerHeight),side=-.10+.13*sin(clock*.5)
 lens.aspect=aspect
 const middle=spot.p.clone().addScaledVector(spot.r,stage.userData.lean*stage.scale.x)
 lens.position.copy(middle).addScaledVector(spot.r,sin(side)*11).addScaledVector(spot.f,cos(side)*11).addScaledVector(spot.u,3.3+.2*sin(clock*.7))
 lens.up.copy(spot.u);lens.lookAt(middle.addScaledVector(spot.u,2.1))
 lens.fov=40*clamp(1.5/aspect,1,1.66)
 // The table covers the left. Move the picture to the right of it.
 lens.setViewOffset(innerWidth,innerHeight,-innerWidth*.215,innerHeight*.02,innerWidth,innerHeight)
 lens.updateProjectionMatrix()
 sky.position.copy(lens.position);atmosphere(lens)
 renderer.setViewport(0,0,innerWidth,innerHeight)
 renderer.render(scene,lens)
 stage.visible=false;prize.scale.setScalar(.91)
 return true
}
// Where the iris closes: the winner's face, in pixels. Nothing when there is no podium.
function podiumFace(){
 if(!raised)return
 const v=playing[0].group.localToWorld(V().setFromMatrixPosition(playing[0].drawing.face)).project(podiumLens)
 return [(v.x*.5+.5)*innerWidth,(.5-v.y*.5)*innerHeight]
}
