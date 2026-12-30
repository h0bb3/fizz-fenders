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
ACTIONS.modes=modes.map(m=>m.key).filter(Boolean)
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
 seats=n
 selectMode(modes[modeId].solo?0:modeId)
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

// The transport owns keepalives. Even an idle pad is a connected player.
const connectedPads=new Set()
function setPad(seat,bits){
 if(!Number.isInteger(seat)||seat<0||seat>3)return
 connectedPads.add(seat)
 if(state==='title'&&seats<seat+1)chooseSeats(seat+1)
 const edge=bits&~phone[seat]
 if(edge&32)remoteFire[seat]=true
 phone[seat]=bits
 $('peers').children[seat].classList.add('present')
 if(state==='title'){
  if(edge&64){carChoice[seat]=(carChoice[seat]+1)%vehicles.length;modelID=carChoice[0];reset()}
  if(edge&512){swapDriver(seat,1);reset()}
  if(seat===0&&edge&1024&&!cup)screenInput('Tab')
  if(seat===0&&edge&2048)cycleMode()
 }
 if(seat!==0)return
 if(edge&4096&&['paused','won','over'].includes(state)){show('title');reset()}
 else if(edge&8192&&state==='playing')show('paused')
 else if(edge&128){
  if(['title','won','over'].includes(state))startRound()
  else if(state==='paused')show('playing')
 }
}
function dropPad(seat){
 if(!connectedPads.delete(seat))return
 phone[seat]=0
 remoteFire[seat]=false
 $('peers').children[seat].classList.remove('present')
}
function padGauges(){
 return cars.map(p=>[
   p.id,p.model,p.human?p.item:0,Math.floor(p.pressure*100),
   !p.human?4:state==='title'?0:state==='playing'?1:state==='won'||state==='over'?3:2,
   trial?0:rankOf(p),p.item===1?cars.filter(o=>inRange(p,o)&&!o.guard).length:0,
   zone,modeId,heat,seats,
   shaker?(p.guard>=warning?3:p.pressure>=.38&&warning<=(p.pressure===1?1.3:.76)?2:1):canLink(p,.36)?p.drift===1?4:5:0
  ])
}
