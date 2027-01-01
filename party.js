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
ACTIONS.class=['KeyZ']
ACTIONS.modes=modes.map(m=>m.key).filter(Boolean)
ACTIONS.party=bindings.flat().concat(['Digit1','Digit2','Digit3','Digit4','KeyB','KeyN','KeyH'])
const controls=['up','down','left','right','drift','fire']
function input(p,action){
 const k=controls.indexOf(action)
 const pad=gamepads[p.i]
 if(pad){
  if(action!=='fire')return !!(pad.buttons&(1<<k))
  const fire=pad.fire
  pad.fire=false
  return fire
 }
 const axes=padAxes[p.i]
 if(axes.active&&k>=0&&k<4)return axes[k]
 if(phones[p.i] && (k===2 || k===3) && (phone[p.i]&(1<<k)))return Math.abs(phones[p.i].pad.input.steer)
 const down=!phones[p.i]&&(seats===1?(action==='fire'?wasPressed(action):isHeld(action)):(action==='fire'?_stepPressed:_held).has(bindings[p.i][k]))
 if(action==='fire'){
  const val=remoteFire[p.i];remoteFire[p.i]=false
  return val||down
 }
 return down||!!(phone[p.i]&(1<<k))
}
function lookingBack(p){
 return (state==='playing'||state==='paused')&&(_held.has(rearKeys[p.i])||!!((phone[p.i]|gamepads[p.i]?.buttons)&256))
}
let keyboardSeats=0
function localSeat(i){return i<keyboardSeats||!!gamepads[i]}
function refreshSeats(){
 seats=Math.max(1,keyboardSeats,1+phones.findLastIndex(Boolean),1+gamepads.findLastIndex(Boolean))
 selectMode(seats>1&&modes[modeId].solo?0:modeId)
}
function chooseDriver(i,direction){
 for(let d=1;d<roster.length;d++){
  const other=crew.indexOf(mod(crew[i]+d*direction,roster.length))
  if(phones[other]?.ready)continue
  swapDriver(i,d*direction)
  reset();cue('select',cars[i])
  return
 }
}
function changeKart(i){
 carChoice[i]=(carChoice[i]+1)%vehicles.length
 modelID=carChoice[0]
 reset();cue('select',cars[i])
}
function chooseSeats(n){
 keyboardSeats=n
 refreshSeats()
}
const soloGuide=$('guide').innerHTML
function partyMenu(){
 classMenu()
 $('party').innerHTML=seats===1?'<kbd>2 – 4</kbd> Split screen':'<kbd>1 – 4</kbd> Players &nbsp; / &nbsp; '+seats+' racing'
 $('party').title='Press A on a gamepad to join'
 $('party').onclick=()=>chooseSeats(seats===1?2:1)
 $('guide').innerHTML=seats===1?soloGuide:[
  '<div><b>P1</b> Arrows · Space · X</div>',
  '<div><b>P2</b> WASD · Shift · E</div>',
  '<div><b>P3</b> IJKL · U · O</div>',
  '<div><b>P4</b> Num 8456 · 0 · Enter</div>'
 ].slice(0,seats).map((text,i)=>phones[i]?'<div><b>'+escapeHTML(seatName(i))+'</b> Phone</div>':
  gamepads[i]?'<div><b>P'+(i+1)+'</b> Gamepad</div>':text).join('')
 if(seats>1)$('guide').innerHTML+='<div class="legend">DRIVE &nbsp;·&nbsp; DRIFT &nbsp;·&nbsp; DRINK<br>R &nbsp;Restart &nbsp; ESC &nbsp;Pause</div>'
 $('garage').innerHTML=seats===1?'':cars.slice(0,seats).map(p=>{
  const i=p.i,local=!phones[i]&&!gamepads[i]
  const steer=local?['← →','A D','J L','4 6'][i]:phones[i]?'Phone':'Pad'
  const kart=local?'<kbd>'+['V','B','N','H'][i]+'</kbd>':' · '
  return '<div>'+escapeHTML(seatName(i))+' <kbd>'+steer+'</kbd> '+escapeHTML(roster[p.id].name)+kart+vehicles[carChoice[i]].name+'</div>'
 }).join('')
 // Preserve the click targets for keyboard guests in the lineup.
 for(const [i,tag] of [...$('garage').children].entries()){
  if(phones[i]||gamepads[i])continue
  const [driver,kart]=tag.querySelectorAll('kbd')
  driver.classList.add('choice');kart.classList.add('choice')
  driver.onclick=()=>screenInput(bindings[i][3])
  kart.onclick=()=>screenInput(['KeyV','KeyB','KeyN','KeyH'][i])
 }
 const tips=document.createElement('button')
 tips.innerHTML='<kbd>/</kbd> Tips'
 tips.onclick=()=>{_helpFrom=state;show('help')}
 $('guide').append(tips)
 $('guide').classList.toggle('packed',seats>2)
}

// The transport owns keepalives. Even an idle pad is a connected player.
const connectedPads=new Set()
// The four motion channels share the same order as bindings. Store a
// snapshot, not a reference to a later, possibly stale, transport frame.
const padAxes=Array.from({length:4},()=>({active:false}))
function setPad(seat,bits,axes){
 if(!Number.isInteger(seat)||seat<0||seat>3)return
 const a=padAxes[seat]
 a.active=!!axes
 if(axes){
  const steer=clamp(+axes.steer||0,-1,1)
  a[0]=clamp(+axes.gas||0);a[1]=clamp(+axes.brake||0)
  a[2]=max(0,-steer);a[3]=max(0,steer)
 }
 const wasConnected=connectedPads.has(seat)
 connectedPads.add(seat)
 if(bits&32 && !(phone[seat]&32))remoteFire[seat]=true
 phone[seat]=bits
 if(!wasConnected)$('peers').children[seat].classList.add('present')
}
function dropPad(seat){
 if(!connectedPads.delete(seat))return
 padAxes[seat].active=false
 phone[seat]=0
 remoteFire[seat]=false
 $('peers').children[seat].classList.remove('present','ready')
}
function padGauges(){
 return cars.slice(0,4).map(p=>[
   p.id,p.model,p.human?p.item:0,Math.floor(p.pressure*100),
   !p.human?4:state==='title'?0:state==='playing'?1:state==='won'||state==='over'?3:2,
   trial?0:rankOf(p),p.item===1?cars.filter(o=>inRange(p,o)&&!o.guard).length:0,
   zone,modeId,heat,seats,
   p.threat?(p.guard>=p.threat.left?3:p.pressure>=.38&&p.threat.left<=(p.pressure===1?1.3:.76)?2:1):canLink(p,.36)?p.drift===1?4:5:0
  ])
}
