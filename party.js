// Each seat has independent keyboard and phone input. All cameras see the same race.
let seats=1,hero=0,finishTimer=0
const carChoice=[0,1,0,1],phone=[0,0,0,0],remoteFire=[false,false,false,false]
const bindings=[
 ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyX'],
 ['KeyW','KeyS','KeyA','KeyD','ShiftLeft','KeyE'],
 ['KeyI','KeyK','KeyJ','KeyL','KeyU','KeyO'],
 ['Numpad8','Numpad5','Numpad4','Numpad6','Numpad0','NumpadEnter']
]
const rearKeys=['KeyC','KeyF','KeyY','Numpad1']
ACTIONS.rear=rearKeys
ACTIONS.party=bindings.flat().concat(['Digit1','Digit2','Digit3','Digit4','KeyB','KeyN','KeyH'])
const controls=['up','down','left','right','drift','fire']
function input(p,action){
 const k=controls.indexOf(action)
 const down=seats===1?(action==='fire'?wasPressed(action):isHeld(action)):(action==='fire'?_stepPressed:_held).has(bindings[p.i][k])
 if(action==='fire'){
  const val=remoteFire[p.i];remoteFire[p.i]=false
  return val||down
 }
 return down||!!(phone[p.i]&(1<<k))
}
function lookingBack(p){
 return (state==='playing'||state==='paused')&&(_held.has(rearKeys[p.i])||!!(phone[p.i]&256))
}
function chooseSeats(n){
 trial=false;seats=n
 reset()
}
const soloGuide=$('guide').innerHTML
function partyMenu(){
 $('party').innerHTML=seats===1?'<kbd>2 – 4</kbd> Split screen':'<kbd>1 – 4</kbd> Players &nbsp; / &nbsp; '+seats+' racing'
 $('party').onclick=()=>chooseSeats(seats===1?2:1)
 $('guide').innerHTML=seats===1?soloGuide:[
  '<div><b>P1</b> Arrows · Space · X</div>',
  '<div><b>P2</b> WASD · Shift · E</div>',
  '<div><b>P3</b> IJKL · U · O</div>',
  '<div><b>P4</b> Num 8456 · 0 · Enter</div>'
 ].slice(0,seats).join('')
 if(seats>1)$('guide').innerHTML+='<div class="legend">DRIVE &nbsp;·&nbsp; DRIFT &nbsp;·&nbsp; DRINK<br>R &nbsp;Restart &nbsp; ESC &nbsp;Pause</div>'
 $('garage').innerHTML=seats===1?'':cars.slice(0,seats).map(p=>'<div>P'+(p.i+1)+' <kbd>'+['← →','A D','J L','4 6'][p.i]+'</kbd> '+roster[p.id].name+' <kbd>'+['V','B','N','H'][p.i]+'</kbd> '+vehicles[carChoice[p.i]].name+'</div>').join('')
 $('guide').classList.toggle('packed',seats>2)
}
const padsParam=new URLSearchParams(location.search).get('party')
function connectPads(){
 if(!padsParam)return
 const stream=new EventSource('events?party='+encodeURIComponent(padsParam))
 const last=[0,0,0,0]
 shareGauges(()=>last.some(t=>t>0&&performance.now()-t<900))
 stream.onmessage=event=>{
  const msg=JSON.parse(event.data),{seat,bits}=msg
  if(msg.url){
   $('join').hidden=false
   $('joinURL').textContent=msg.url
   if(msg.qr){$('qr').src='join.png?party='+encodeURIComponent(padsParam);$('qr').hidden=false}
   return
  }
  if(seat<0||seat>3)return
  if(state==='title'&&seats<seat+1)chooseSeats(seat+1)
  const edge=bits&~phone[seat]
  if(edge&32)remoteFire[seat]=true
  phone[seat]=bits;last[seat]=performance.now()
  $('peers').children[seat].classList.add('present')
  if(state==='title'){
   if(edge&64){carChoice[seat]=(carChoice[seat]+1)%vehicles.length;modelID=carChoice[0];reset()}
   if(edge&512){swapDriver(seat,1);reset()}
   if(seat===0&&edge&1024&&!cup)screenInput('Tab')
   if(seat===0&&edge&2048){
    if(cup)screenInput('KeyG')
    else if(chase)screenInput(seats>1?'KeyG':'KeyT')
    else screenInput(trial?'KeyT':'KeyP')
   }
  }
  if(seat!==0)return
  if(edge&4096&&['paused','won','over'].includes(state)){show('title');reset()}
  else if(edge&8192&&state==='playing')show('paused')
  else if(edge&128){
   if(['title','won','over'].includes(state))startRound()
   else if(state==='paused')show('playing')
  }
 }
 setInterval(()=>{
  for(let i=0;i<4;i++)if(performance.now()-last[i]>660){
   phone[i]=0;remoteFire[i]=false;$('peers').children[i].classList.remove('present')
  }
 },160)
}

// Reply to each pad's regular check-in with its own drink and drift gauge.
// Send only changed readings while someone is connected. Inputs use SSE
// independently, so a delayed reading cannot hold up the next steering event.
function shareGauges(active){
 let posted='',busy=false
 setInterval(async()=>{
  if(!active()||busy)return
  const body=JSON.stringify(cars.map(p=>[
   p.id,p.model,p.human?p.item:0,Math.floor(p.pressure*100),
   !p.human?4:state==='title'?0:state==='playing'?1:state==='won'||state==='over'?3:2,
   trial?0:rankOf(p),p.item===1?cars.filter(o=>inRange(p,o)&&!o.guard).length:0,
   zone,cup?1:chase?2:trial?3:0,heat,seats,
   shaker?(p.guard>=warning?3:p.pressure>=.38&&warning<=(p.pressure===1?1.3:.76)?2:1):canLink(p,.36)?p.drift===1?4:5:0
  ]))
  if(body===posted)return
  busy=true
  try{
   const res=await fetch('gauges?party='+encodeURIComponent(padsParam),{
    method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(900)
   })
   if(res.ok)posted=body
  }catch{}
  busy=false
 },67)
}
