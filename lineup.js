// The garage with company: every seat's own kart and driver on the grid, P1 and P2 in front, each
// with its line of keys. It only borrows the karts for the picture and has a lens of its own.
// #lineup=0 goes back to P1 alone and the list in the corner.
const lineupOn=launchParam('lineup')!=='0',lineupLens=new T.PerspectiveCamera(30,1,.08,620)
// By seats: [across, forward] in metres for each kart, then the lens: distance, height, and how far
// down the screen the middle of the picture sits. Across runs to the left as the audience sees it.
const lineupGrid=[,,{at:[[2.25,.4],[-1.5,.4]],far:17.5,up:4.2,mid:.385},
 {at:[[2.1,1.9],[-1.9,1.9],[.15,-3]],far:21,up:8,mid:.395},
 {at:[[2.75,1.9],[-1.0,1.9],[1.0,-3.1],[-3.35,-2.9]],far:21,up:8,mid:.395}]
// The code for the phones takes the lower right corner. The karts line up above it.
const lineupRow=[,,{at:[[2.2,.3],[-1.7,-.3]],far:22,up:4,mid:.245},
 {at:[[3.3,.6],[.1,-.6],[-3.1,.6]],far:25.5,up:4.6,mid:.25},
 {at:[[4.35,.8],[1.5,-.8],[-1.35,.8],[-4.2,-.8]],far:26,up:4.8,mid:.24}]
const lineupKarts=[],lineupHop=[],lineupPlace=[],lineupView={}
let lined=false
// In the row a tag takes two lines: who, and in what.
function foldTag(tag){
 if(tag.querySelector('br'))return
 const key=tag.querySelectorAll('kbd')[1],br=document.createElement('br'),text=tag.lastChild,i=text?.data?.indexOf(' · ')??-1
 if(key)key.before(br)
 else if(i>0){
  const dot=document.createElement('i'),rest=text.splitText(i)
  dot.textContent=' · ';rest.data=rest.data.slice(3);rest.before(dot,br)
 }
}
// Draws the garage. False when the ordinary picture will do.
function lineUp(dt){
 const now=state==='help'?_helpFrom:state,list=$('garage')
 if(!lineupOn||now!=='title'||seats<2){
  if(lined){lined=false;list.classList.remove('lined','row')}
  return false
 }
 const fresh=!lined,view=lineupView
 lined=true;list.classList.add('lined');list.classList.toggle('row',!$('join').hidden)
 for(const d of drinks)d.base.visible=false
 for(const g of tabs)g.visible=false
 crown.visible=false
 const spot=track(cars[0].s),row=!$('join').hidden,plan=(row?lineupRow:lineupGrid)[seats],aspect=innerWidth/max(1,innerHeight),lens=lineupLens
 for(const p of cars){
  const o=p.obj,i=p.i
  o.visible=i<seats
  if(!o.visible){lineupKarts[i]=lineupPlace[i]=undefined;continue}
  // A new choice drops in from above and lands on its springs.
  if(lineupKarts[i]!==p.kart){lineupKarts[i]=p.kart;lineupHop[i]=.34}
  lineupHop[i]=max(0,lineupHop[i]-dt)
  p.kart.detail(false)
  // They roll over to a new formation, except when the garage has just opened.
  const place=lineupPlace[i]??=[...plan.at[i]]
  for(const k of [0,1])place[k]=fresh?plan.at[i][k]:ease(place[k],plan.at[i][k],dt*5)
  const [x,z]=place
  o.position.copy(spot.p).addScaledVector(spot.r,x).addScaledVector(spot.f,z).addScaledVector(spot.u,.55*sin(lineupHop[i]/.34*PI))
  o.quaternion.copy(spot.q);o.rotateY(.34)
 }
 for(const k of ['far','up','mid'])view[k]=fresh?plan[k]:ease(view[k],plan[k],dt*5)
 lens.aspect=aspect
 const sway=-.02+.05*sin(clock*.5)
 lens.position.copy(spot.p).addScaledVector(spot.r,sin(sway)*view.far).addScaledVector(spot.f,cos(sway)*view.far).addScaledVector(spot.u,view.up)
 lens.up.copy(spot.u);lens.lookAt(spot.p.clone().addScaledVector(spot.u,1.5))
 lens.fov=30*clamp(1.6/aspect,1,1.7)
 lens.setViewOffset(innerWidth,innerHeight,-innerWidth*.215,innerHeight*(.5-view.mid),innerWidth,innerHeight)
 lens.updateProjectionMatrix();lens.updateMatrixWorld(true)
 for(let i=0;i<seats;i++){
  // The front row has its tags below the bumpers, the back row over the heads.
  const tag=list.children[i],o=cars[i].obj,back=!row&&i>1
  if(!tag)continue
  if(row)foldTag(tag)
  o.updateMatrixWorld(true)
  const v=o.localToWorld(back?V(0,4.0+(cars[i].kart.pilot.toon?.tall||0),0):V(0,row?.12:.02,row?-2.3:-2.25)).project(lens)
  tag.style.left=((v.x*.5+.5)*100).toFixed(2)+'%';tag.style.top=((.5-v.y*.5)*100).toFixed(2)+'%'
 }
 sky.position.copy(lens.position);atmosphere(lens)
 const gantry=world.userData.gantry      // it would stand in front of the lens
 if(gantry)gantry.visible=false
 renderer.setViewport(0,0,innerWidth,innerHeight)
 renderer.render(scene,lens)
 if(gantry)gantry.visible=true
 return true
}
// Where the iris closes when four friends leave the garage: on P1's face.
function lineupFace(){
 if(!lined||state!=='title')return
 const v=cars[0].obj.localToWorld(V(0,2.6,0)).project(lineupLens)
 return [(v.x*.5+.5)*innerWidth,(.5-v.y*.5)*innerHeight]
}
