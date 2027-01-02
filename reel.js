// The picture-house trimmings: an iris shuts on the driver, a title card names the course, and the
// menus tremble like film in a gate. Each has its own switch and none of them runs during a race.
// #iris=0, #cards=0 and #weave=0 turn them off without an edit.
const reelOn={iris:launchParam('iris')!=='0',cards:launchParam('cards')!=='0',weave:launchParam('weave')!=='0'}
const reelTimes={shut:.95,card:2.4,open:.55}
// What each driver is billed as, by roster index.
const billing=['WHO LOST A TOOTH AND BLAMES THE BRAKES','WHOSE HAIR ARRIVES FIRST','AND HIS ONLY LEAF',
 'WHO IS FASTER BECAUSE IT SAYS SO','WHO DID ALL THIS BEFORE THERE WERE WHEELS','WHO HAVE NEVER AGREED ON A CORNER']
const reelSheet=document.createElement('canvas'),reelInk=reelSheet.getContext('2d')
reelSheet.id='reel';reelSheet.hidden=true
const reelGrain=document.createElement('div')
reelGrain.id='grain';reelGrain.hidden=true
document.body.append(reelGrain,reelSheet)
// act is what the film does now: shut, card, open or nothing. `then` starts the round in the dark.
const reel={act:'',t:0,then:null,card:false,centre:[0,0],tick:-1}
const reelBusy=()=>reel.act==='shut'||reel.act==='card'
// The countdown waits for the iris, or its 3 would pass behind the ink. The keys work meanwhile.
const irisOpening=()=>reel.act==='open'&&reel.t<reelTimes.open*.8

// startRound() asks before it does anything. True means the iris has the call and will repeat it
// once it has shut. A restart in the middle of a race never waits.
function shutIris(start){
 if(reel.then===start&&reel.act==='dark')return false
 if(reelBusy()){skipReel();return true}
 const restart=state==='playing'||state==='paused'
 // A rematch on the same course has been billed already.
 reel.card=!restart&&(state==='title'||cup)
 if(restart||!reelOn.iris)return false
 reel.act='shut';reel.t=0;reel.then=start;reel.centre=irisCentre()
 return true
}
// The round is set up and stands still at the start. Bill it, then let the light in.
function raiseCurtain(){
 if(state!=='playing')return
 if(reelOn.cards&&reel.card){reel.act='card';reel.t=0;reel.faces=cars.slice(0,seats).map(p=>closeUp(p.id));for(const id of roster.keys())billFace(id)}
 else if(reel.act==='dark'){reel.act='open';reel.t=0}
 reel.card=false
}
// Runs once per frame. True while the menus and the race must wait.
function runReel(dt){
 weaveGate()
 if(!reel.act)return false
 if(reelBusy()&&(_pressed.size||_clicks.size)){
  skipReel()
  // The iris can start the round in this very frame. R just skipped it.
  _pressed.delete('KeyR')
 }
 reel.t+=dt
 if(reel.act==='shut'&&reel.t>=reelTimes.shut){
  const start=reel.then
  reel.act='dark';start();reel.then=null
  if(reel.act==='dark'){reel.act='open';reel.t=0}   // nobody was ready after all
 }
 else if(reel.act==='card'&&reel.t>=reelTimes.card){reel.act=reelOn.iris?'open':'';reel.t=0}
 else if(reel.act==='open'&&reel.t>=reelTimes.open)reel.act=''
 reelSheet.hidden=!reel.act
 if(reel.act)drawReel()
 return reelBusy()
}
// One press skips whatever is left of it, iris and card.
function skipReel(){reel.t=9;reel.card=false}

function irisCentre(){
 if(state==='playing'&&seats>1)return [innerWidth/2,innerHeight/2]
 // While C holds the replay up, that is the picture, with a lens of its own.
 const film=!$('review').hidden,face=film?undefined:podiumFace()??lineupFace();if(face)return face
 const p=cars[film?tape.winner:state==='playing'?0:hero],v=V(0,2.2,0).applyMatrix4(p.obj.matrixWorld).project(film?finishLens:camera)
 return [(v.x*.5+.5)*innerWidth,(.5-v.y*.5)*innerHeight]
}
function drawReel(){
 const w=innerWidth,h=innerHeight,c=reelInk
 if(reelSheet.width!==w||reelSheet.height!==h){reelSheet.width=w;reelSheet.height=h}
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h)
 if(reel.act==='card')return titleCard(c,w,h,reel.t)
 const smooth=k=>k*k*(3-2*k),wide=Math.hypot(w,h)*.75,ring=h*.16
 let r
 if(reel.act==='shut'){
  // Close to a ring round the face, hold it for a wink, shut. The face may be taking a bow.
  reel.centre=irisCentre()
  const k=clamp(reel.t/reelTimes.shut)
  r=k<.55?mix(wide,ring,smooth(k/.55)):k<.84?ring:ring*(1-smooth((k-.84)/.16))
 }else{
  reel.centre=irisCentre()
  r=wide*smooth(clamp(reel.t/reelTimes.open))**1.5
 }
 // A hand-cut hole: its edge is redrawn eight times a second.
 const s=Math.floor(reel.t*8),[x,y]=reel.centre
 c.fillStyle='#1c1022';c.beginPath();c.rect(0,0,w,h)
 if(r>0)for(let i=0;i<=72;i++){
  const a=-i/72*TAU,q=r*(1+.012*sin(a*5+s*2.4)+.008*sin(a*11-s))
  c[i?'lineTo':'moveTo'](x+cos(a)*q,y+sin(a)*q)
 }
 c.fill('evenodd')
}

// One sharp close-up per driver, rendered in the dark the first time it is needed.
const closeUps=[],billFaces=[]
function closeUp(id){
 if(closeUps[id])return closeUps[id]
 const size=384,level=new T.Scene(),lens=new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,8)
 const target=new T.WebGLRenderTarget(size,size,{samples:4}),pixels=new Uint8Array(size*size*4)
 target.texture.colorSpace=T.SRGBColorSpace
 level.add(new T.DirectionalLight(0xffefd6,1.95),new T.HemisphereLight(0xfffaff,0xffd0fe,2))
 const face=fleet[id][0].pilot.head.clone()
 face.position.set(0,-.26,0);level.add(face)
 lens.position.set(-.48,.21,-3.3);lens.lookAt(0,0,0)
 const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
 renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.render(level,lens)
 renderer.readRenderTargetPixels(target,0,0,size,size,pixels)
 renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);target.dispose()
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 canvas.width=canvas.height=size
 const data=c.createImageData(size,size)
 for(let y=0;y<size;y++)data.data.set(pixels.subarray((size-y-1)*size*4,(size-y)*size*4),y*size*4)
 c.putImageData(data,0,0)
 return closeUps[id]=canvas
}
// The rivals on the card are the small portraits of the results: nothing to render on a phone.
function billFace(id){
 return billFaces[id]??=Object.assign(new Image(),{src:new DOMParser().parseFromString(portraits[id],'text/html').querySelector('img').src})
}
function cardLine(){
 if(cup)return 'HEAT '+(heat+1)+' OF '+cupIds.length+'  ·  '+laps+' LAPS'
 if(trial)return 'A CAPER AGAINST THE CLOCK'
 if(chase)return 'A CAPER IN '+chaseLength+' SECONDS'
 if(seats>1)return 'A CAPER FOR '+['TWO','THREE','FOUR'][seats-2]+' FRUITS  ·  '+laps+' LAPS'
 return 'A CAPER IN '+['THREE','FOUR','FIVE'][laps-3]+' LAPS'
}
function titleCard(c,w,h,t){
 const s=Math.floor(t*12),g=c.createRadialGradient(w/2,h/2,h*.1,w/2,h/2,w*.62)
 g.addColorStop(0,'#28a39c');g.addColorStop(.62,'#12605f');g.addColorStop(1,'#0a2f36')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 c.translate(w/2+sin(s*2.1)*1.1,h/2+sin(s*3.7)*1.4)
 c.scale(min(w/1440,h/900),min(w/1440,h/900))
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
 // Sunrays behind a bottle label with a striped straw for a frame.
 c.save();c.rotate(t*.06);c.fillStyle='#ffffff1f'
 for(let i=0;i<24;i++){c.rotate(PI/12);c.beginPath();c.moveTo(0,0);c.lineTo(-62,-1400);c.lineTo(62,-1400);c.fill()}
 c.restore()
 c.lineWidth=16;c.strokeStyle='#fff4da';c.beginPath();c.roundRect(-630,-372,1260,744,60);c.stroke()
 c.setLineDash([22,22]);c.strokeStyle='#e2263f';c.stroke();c.setLineDash([])
 // Letters sit on an arc when `arc` says how far its ends drop. Long lines shrink to the label.
 const write=(str,y,size,fill,line=size*.17,arc=0)=>{
  c.font=size+'px Lilita'
  const room=1130,wide=c.measureText(str).width*1.04
  if(wide>room){line*=room/wide;size*=room/wide;c.font=size+'px Lilita'}
  const put=(text,x,y,turn)=>{
   c.save();c.translate(x,y);c.rotate(turn)
   c.strokeStyle=c.fillStyle='#1c1022';c.lineWidth=line
   c.strokeText(text,0,size*.05);c.fillText(text,0,size*.1)
   c.fillStyle=fill;c.fillText(text,0,0);c.restore()
  }
  if(!arc)return put(str,0,y,0)
  const widths=[...str].map(a=>c.measureText(a).width*1.04),half=widths.reduce((a,b)=>a+b)/2
  let x=-half
  for(const [i,a] of [...str].entries()){
   const m=x+widths[i]/2;x+=widths[i]
   put(a,m,y+arc*(m/half)**2,Math.atan(2*arc*m/half**2))
  }
 }
 write(circuits[zone].name.toUpperCase(),-205,142,'#ffcc3a',24,66)
 write(cardLine(),-62,40,'#fff4da')
 const n=reel.faces.length,size=n>1?210:250
 for(const [i,face] of reel.faces.entries()){
  const hop=abs(sin(t*6.3+i*1.57))
  c.save();c.translate((i-(n-1)/2)*235,96);c.beginPath();c.arc(0,0,size*.47,0,TAU)
  c.fillStyle=['#ff8a5c','#ffcc3a','#fff4da','#7fd6d0'][i%4];c.fill()
  c.lineWidth=9;c.strokeStyle='#1c1022';c.stroke();c.clip()
  c.translate(0,size*.04);c.scale(1+.05*hop,1-.07*hop)
  c.drawImage(face,-size*.45,-size*.45,size*.9,size*.9);c.restore()
 }
 if(n===1){
  write('STARRING '+roster[cars[0].id].name.toUpperCase(),262,52,'#ffcc3a')
  write(billing[cars[0].id]??'IN A FIRST APPEARANCE',316,25,'#fff4da',6)
 }else write(cars.slice(0,n).map(p=>roster[p.id].name.toUpperCase()).join('  ·  ')+(rivalOf(1)?'  AGAINST  '+roster[rivalOf(1).id].name.toUpperCase():''),276,40,'#ffcc3a')
 if(n>1)return
 // The rivals look on from either side. Read from the karts, as a phone learns them during the card.
 for(const part of [1,2]){
  const p=rivalOf(part),x=part===1?420:-420
  if(!p)continue
  const face=billFace(p.id)
  c.save();c.translate(x,120);c.rotate((part===1?1:-1)*(.05+.03*sin(t*4)));c.beginPath();c.arc(0,0,84,0,TAU)
  c.fillStyle='#'+C(roster[p.id].paint).getHexString();c.fill();c.lineWidth=8;c.strokeStyle='#1c1022';c.stroke();c.clip()
  if(face.complete&&face.naturalWidth)c.drawImage(face,-84,-84,168,168)
  c.restore()
  c.save();c.translate(x,0);write('RIVAL',6,26,'#fff4da');write(roster[p.id].name.toUpperCase(),232,38,'#ffcc3a');c.restore()
 }
}

// Gate weave: twelve times a second the menu picture moves by a pixel under a little grain. Not in
// a race, not in the finish film, and not for anyone who asked their system for less motion.
const calm=matchMedia('(prefers-reduced-motion: reduce)')
{
 const speck=document.createElement('canvas'),c=speck.getContext('2d')
 speck.width=speck.height=160
 const d=c.createImageData(160,160)
 for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()*255;d.data[i+3]=9}
 c.putImageData(d,0,0)
 reelGrain.style.backgroundImage='url('+speck.toDataURL()+')'
}
function weaveGate(){
 const on=reelOn.weave&&!calm.matches&&state!=='playing'&&$('review').hidden,style=renderer.domElement.style
 if(on===reelGrain.hidden){
  reelGrain.hidden=!on
  style.scale=on?'1.006':'';style.translate=$('title').style.translate=$('over').style.translate=''
 }
 const n=Math.floor(performance.now()/83)
 if(!on||n===reel.tick)return
 reel.tick=n
 const x=sin(n*2.3)*.9+sin(n*.71)*.8,y=sin(n*1.7+1)*1.1
 style.translate=x.toFixed(2)+'px '+y.toFixed(2)+'px'
 reelGrain.style.backgroundPosition=n*53%160+'px '+n*97%160+'px'
 $('title').style.translate=$('over').style.translate=(-x*.5).toFixed(2)+'px '+(y*.6).toFixed(2)+'px'
}
