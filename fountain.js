// The same printed seals appear on the cans, the driver's pocket and warnings.
const drinkIcons=[],canLabels=[]
function seal(id){
 if(bigDrinks){
  const art=drinkCard(id)
  drinkIcons[id]=art.toDataURL()
  return print(texture(320,320,c=>c.drawImage(art,0,0)),{transparent:true,alphaTest:.3,depthWrite:true})
 }
 const img=texture(160,160,c=>{
  c.translate(80,80)
  const black='#191432',cream='#fffbe0',color='#'+items[id].color.toString(16).padStart(6,'0')
  function disc(x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  function line(points,width,stroke=black){
   c.lineWidth=width;c.strokeStyle=stroke;c.lineCap='round';c.lineJoin='round'
   c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
   c.stroke()
  }
  disc(0,0,78,black);disc(0,0,70,cream);disc(0,0,62,color)
  switch(id){
   case 1:
    disc(0,0,46,black);disc(0,0,37,cream);disc(0,0,28,color);disc(0,0,14,black);break
   case 2:
    for(let i of [-14,16]){
     line([[-30,15+i],[0,-14+i],[30,15+i]],24)
     line([[-30,15+i],[0,-14+i],[30,15+i]],11,cream)
    }
    break
   case 3:
    disc(-9,9,38,black);disc(-9,9,30,cream)
    disc(30,-29,18,black);disc(30,-29,11,cream)
    disc(-21,2,5,black);disc(3,2,5,black);disc(-9,19,10,black);break
   case 4:
    for(let x of [-16,21]){
     const tri=new Path2D()
     tri.moveTo(x-25,0);tri.lineTo(x+12,-28);tri.lineTo(x+12,28);tri.closePath()
     c.lineWidth=10;c.strokeStyle=black;c.stroke(tri);c.fillStyle=cream;c.fill(tri)
    }
    break
   case 5:
    line([[-16,40],[-16,-12],[12,-34],[34,-20]],27)
    line([[-16,40],[-16,-12],[12,-34],[34,-20]],14,cream)
    for(const y of [5,23])line([[-22,y+3],[-10,y-3]],6,'#ed3847')
    break
   case 6:
    disc(0,0,45,black);disc(0,0,36,cream)
    for(const x of [-11,11])line([[x,-15],[x,15]],12)
    break
   default:
    line([[-37,-22],[0,-37],[37,-22],[31,14],[0,41],[-31,14],[-37,-22]],14)
    line([[-17,-2],[-2,11],[19,-13]],12,cream)
  }
  disc(-39,-45,6,cream)
 })
 drinkIcons[id]=img.image.toDataURL()
 return print(img,{transparent:true,alphaTest:.3,depthWrite:true})
}
function canArt(id){
 const g=group()
 cyl(g,shiny(items[id].color),0,0,0,.645,1.54)
 for(const d of [-1,1]){
  ring(g,light(vanilla),0,d*.74,0,.58,.084).rotation.x=PI/2
  ring(g,light(ink),0,d*.61,0,.64,.031).rotation.x=PI/2
 }
 if(id===2||id===5)pipe(g,vanilla,[[0,.61,0],[0,1,0],[.45,1.21,0]],.085,6)
 bake(g)
 const icon=seal(id)
 for(const d of [-1,1])panel(g,icon,0,0,d*.646,1.21,1.21).rotation.y=d<0?PI:0
 return g
}
function buildFountain(){
 for(let id=1;id<items.length;id++)canLabels[id]=canArt(id)
 for(let i=1;i<items.length;i++){
  const row=document.createElement('div'),image=new Image(),label=document.createElement('b')
  image.alt='';image.src=drinkIcons[i]
  label.textContent=items[i].name
  row.append(image,label,items[i].tip||'')
  $('drinkList').append(row)
 }
 $('closeTips').onclick=()=>show(_helpFrom)
 stockDrinks((s,x,item,rack,lane)=>{
  const base=post(scene,s,x),g=group(base)
  shadow(base,0,.064,0,2.4,1.8)
  const copies=canLabels.map(label=>label.clone())
  drinks.push({s,x,base,g,item,rack,lane,copies})
 })
 for(let p of cars){
  const foam=group(p.obj)
  for(let i=0;i<5;i++){
   const r=.35-i*.051
   pod(foam,light(0x9ff326),.64*cos(i*4),i*.25,.28*sin(i*3),r)
   pod(foam,light(vanilla),.64*cos(i*4)+r*.45,i*.25+r*.47,.28*sin(i*3)+.61*r,.21*r)
  }
  bake(foam)
  const aim=group(scene)
  ring(aim,light(0x0076df),0,0,0,2.28,.21,40)
  ring(aim,light(vanilla),0,0,0,2.26,.105,40)
  for(let i=0;i<12;i++){
   const d=i*TAU/12
   box(aim,light(ice),2.27*sin(d),2.27*cos(d),.19,.18,.52,.16).rotation.z=-d
  }
  bake(aim)
  const straw=makeStraw()
  p.fx={foam,aim,straw}
  // The straws on the jetpack are rigid.
  bake(p.aura)
 }
}
// One dynamic tube on each kart. The bends follow the road even on a hairpin.
function makeStraw(){
 const count=26,sides=7
 const geo=new T.BufferGeometry(),indices=[],colors=[]
 const position=new T.BufferAttribute(new Float32Array((count+1)*sides*3),3)
 position.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<=count;i++)for(let j=0;j<sides;j++){
  const color=C(i%2?0xff4924:0xfffbcf).multiplyScalar(j<3?.69:1)
  colors.push(color.r,color.g,color.b)
  if(i===count)continue
  const a=i*sides+j,b=i*sides+(j+1)%sides
  indices.push(a,b,a+sides,b,b+sides,a+sides)
 }
 geo.setAttribute('position',position)
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices)
 // Fade each fragment by depth in this viewport. The same straw can
 // cross one lens while its far end is visible to the other three.
 const hose=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
 hose.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
   'diffuseColor.a *= smoothstep(6.6, 10.1, 1.0 / gl_FragCoord.w);\n#include <opaque_fragment>')
 }
 const tube=mesh(scene,geo,hose)
 tube.frustumCulled=false
 const nozzle=group(scene)
 cyl(nozzle,shiny(0xff5634),0,0,0,.51,.5,.18).rotation.x=PI/2
 ring(nozzle,light(vanilla),0,0,.23,.47,.087)
 bake(nozzle)
 function draw(p,t,active){
  tube.visible=nozzle.visible=active
  if(!active)return
  const o=p.straw,span=o?fizzGap(p,o):27
  const reach=1-clamp(p.strawPop/.32)**2
  const toX=o?o.x+(p.x>o.x?1:-1)*1.17:p.railSide*9.24
  const startHeight=2.76+glideLift(p.air)*4.65
  const endHeight=o?2.45+glideLift(o.air)*4.65:1.04
  for(let i=0;i<=count;i++){
   const k=i/count*reach,bow=sin(k*PI)
   const sample=track(p.s+k*span,mix(p.x+(toX>p.x?1:-1)*.86,toX,k)+sin(k*12-t*16)*bow*.67,
    mix(startHeight,endHeight,k)+bow*(2.5+.35*sin(t*16)))
   const radius=(i%2?.17:.21)+.03*bow
   for(let j=0;j<sides;j++){
    const a=TAU*j/sides,x=radius*cos(a),y=radius*sin(a)
    const v=sample.p,r=sample.r,u=sample.u
    position.setXYZ(i*sides+j,v.x+r.x*x+u.x*y,v.y+r.y*x+u.y*y,v.z+r.z*x+u.z*y)
    if(i===count&&j===0){nozzle.position.copy(v);nozzle.quaternion.copy(sample.q)}
   }
  }
  position.needsUpdate=true
 }
 return {draw,tube,nozzle}
}
function drawDrink(p,hide,t){
 const {straw,aim,foam}=p.fx
 straw.draw(p,t,!hide&&!p.finish&&p.strawTime>0)
 if(p.hic&&!hide){
  foam.visible=true
  foam.position.y=3.46+p.kart.rig.position.y+sin(t*12)*.27
  foam.rotation.y=t*4
  p.kart.rig.rotation.z+=.14*sin(t*11)
  p.kart.rig.position.y+=.36*sin(p.hop/.22*PI)
 }else foam.visible=false
 aim.visible=false
 if(p.aim&&!hide){
  const a=track(p.aim.s,p.aim.x,2)
  aim.position.copy(a.p);aim.quaternion.copy(a.q)
  aim.rotateZ(t*1.35)
 }
}
function showDrinks(p,racing,viewDir,cam){
 const rank=rankOf(p)
 for(const d of drinks){
  const delta=mod(d.s-p.s+lengthM/2,lengthM)-lengthM/2
  d.base.visible=!trial&&!d.reset&&viewDir*delta>-2.55&&viewDir*delta<176
  if(!d.base.visible)continue
  // The next rack is visible before crossing the line. Show its new
  // menu on approach, and no cans beyond the finish.
  const at=p.s+delta
  if(!chase&&at>=finishLine){d.base.visible=false;continue}
  const id=flavor(p,d,rank,chase?p.lap:1+Math.floor(max(0,at)/lengthM))
  // The flavor rendered in a viewport is the one that driver would get.
  if(d.display!==id){d.display=id;d.g.clear();d.g.add(d.copies[id])}
 }
 for(const o of cars){
  const {aim,straw}=o.fx
  aim.visible=!!(p===o&&racing&&p.aim&&viewDir===1&&aim.position.distanceToSquared(cam.position)>75)
  straw.nozzle.visible=straw.tube.visible&&straw.nozzle.position.distanceToSquared(cam.position)>67
 }
}
function drinkButton(p){
 return phones[p.i]?'DRINK':gamepads[p.i]?'B':['X','E','O','↵'][p.i]
}
// Where the big pocket and the ribbon under it stand in a view, in percent, with room for a mark, which
// hangs from its foot. It is measured when their text or the window changes.
function pocketCorner(marks,overlay,pocket,reach){
 const key=[pocket.stamp,reach.stamp,innerWidth,innerHeight,views].join()
 if(marks.taken?.key===key)return
 const all=overlay.getBoundingClientRect(),mark=innerWidth*(views>1?.0207:.026)
 if(!all.width)return
 marks.taken=pocket.className==='big'?[pocket,reach,...reach.children].map(e=>e.getBoundingClientRect()).filter(b=>b.width).map(b=>
  ({x:(b.left-mark*.6-all.left)/all.width*100,from:(b.top-all.top)/all.height*100,to:(b.bottom+mark*1.4-all.top)/all.height*100})):[]
 marks.taken.key=key
}
const behindPocket=(marks,x,y)=>!!marks.taken?.some(b=>x>b.x&&y>b.from&&y<b.to)
function drinkHUD(p,$){
 const inc=$('incoming'),pocket=$('pocket'),reach=$('range'),overlay=$('hud')
 const hit=p.threat,id=p.item,key=drinkButton(p)
 const soda=items[id]
 if(pocket.stamp!==id+key){
  pocket.stamp=id+key
  pocket.className='drink'+id
  pocket.innerHTML=id?'<img alt="" src="'+drinkIcons[id]+'"><b>'+key+'</b> '+soda.name.toUpperCase():''
  // The picture stands free, big, with the name on a ribbon under it.
  if(bigDrinks&&id){
   pocket.className='big'
   pocket.innerHTML='<img alt="" src="'+drinkIcons[id]+'"><span class="drink'+id+'"><b>'+key+'</b> '+soda.name.toUpperCase()+'</span>'
  }
 }
 // The exact same selector runs on fire. A counter, a cooling camera
 // and a rail swing have no opponent, so never paint one by mistake.
 const aiming=p.shot?cars.find(r=>r.threat?.from===p&&r.threat.id===2):null
 const aim=aiming||(id===1&&hit||id===6||!soda?.range?null:drinkTarget(p))
 const marks=$('locks')
 let mask=0,count=0
 if(aim)mask=1<<aim.i
 else if(id===6&&time>=freezeReady)for(const r of cars)if(inRange(p,r,id)){
  mask|=1<<r.i;count++
 }
 marks.mask=mask
 marks.drink=aiming?2:id
 const counter=id===1&&hit
 const steal=chase&&aim===holder&&canStealQuake(p)
 const fallback='BLOCK + BOOST'
 const verb=aiming?abs(aiming.x-p.x)<2.35?'LOCKED!':aiming.x>p.x?'AIM RIGHT →':'← AIM LEFT':
  counter?'COUNTER NOW':id===6&&count?'FREEZE ×'+count:
  aim?.reflect?'FLIP TOP!':aim?.guard?'GUARDED':aim?[null,steal?'STEAL':'SPIN','LINE UP','INFECT','REWIND','HOOK'][id]||'TARGET':
  ['',fallback,'AIM FOR RING',fallback,fallback,'HOOK RAIL',fallback,'RETURN A HIT'][id]||''
 const name=aim?(aim.human?'P'+(aim.i+1):roster[aim.id].name.toUpperCase()):''
 const hint=verb+(aim&&fizzGap(p,aim)<0?' ↓':'')
 const stamp=id+hint+name+(aim?.id??'')
 if(reach.stamp!==stamp){
  reach.stamp=stamp
  reach.innerHTML=escapeHTML(hint)+(aim?portraits[aim.id]+'<strong>'+escapeHTML(name)+'</strong>':'')+
   (verb===fallback?'<small>NO TARGET · 1.45 s GUARD</small>':id===3&&aim?'<small>SPREADS ON BUMPS</small>':'')
 }
 if(bigDrinks)pocketCorner(marks,overlay,pocket,reach)
 const status=p.stuck?'still':p.rewind?'rewinding':p.hic?'hic':p.drag?'dragged':''
 if(overlay.dataset.effect!==status)overlay.dataset.effect=status
 let cue=''
 const flip=!hit&&!p.hic&&!p.stuck&&!p.rewind&&p.flipTime>0
 inc.hidden=!flip&&!hit&&!p.hic&&!p.stuck&&!p.rewind
 if(!inc.hidden){
  const icon=flip?7:hit?.id||(p.stuck?6:p.rewind?4:3)
  if(inc.icon!==icon){inc.icon=icon;inc.lastElementChild.src=drinkIcons[icon]}
  const duration=hit?.left||0,safe=hit&&p.guard>=duration
  const ready=p.pressure>=.38
  if(hit&&!safe)cue=ready?(duration<=(p.pressure===1?1.3:.76)?'RELEASE NOW!':'HOLD DRIFT'):'DRIFT + POP'
  const action=flip?p.flipText:!hit?p.stuck?key+' TO ESCAPE':p.rewind?'REWIND!':'BUMP TO PASS':
   safe?'BLOCK READY':id===7||id===1?key+' TO COUNTER':hit.id===2&&!ready?'DODGE OR POP':cue
  setText(inc.children[0],action)
  setText(inc.children[2],flip?'FLIP TOP · FOAM':hit?items[hit.id].name.toUpperCase()+' · '+(hit.from.human?'P'+(hit.from.i+1):roster[hit.from.id].name.toUpperCase()):p.stuck?'STILL SODA · 0 BPM':p.rewind?'REWIND ROOT':'HIC-HOP!')
  inc.classList.toggle('safe',!!safe||flip)
  inc.children[1].style.transform='scaleX('+clamp(flip?p.flipTime/1.28:hit?duration/hit.total:p.hic?p.hic/3.42:p.rewind?p.rewind/rewindFrames:p.stuck/.49)+')'
 }
 return cue
}

function drinkLabels(){
 const textures=new Set()
 for(const label of canLabels)label?.traverse(o=>{if(o.material?.map)textures.add(o.material.map)})
 return textures
}
