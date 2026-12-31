// Standard Gamepad mapping. Reserve a local seat only on an explicit join.
// Read once per display frame and consume button edges once per physics step.
const gamepads=Array(4).fill(null)
function readGamepads(){
 let devices
 try{devices=navigator.getGamepads?.()}catch{return}
 if(!devices)return
 for(const [i,pad] of gamepads.entries()){
  if(!pad || devices[pad.index]?.connected)continue
  if(state==='title'){
   gamepads[i]=null
   refreshSeats()
  }else if(!pad.lost){
   pad.buttons=0
   pad.fire=false
   pad.lost=true
   clearDrive(cars[i])
   cars[i].autopilot=true
  }
 }
 for(const device of devices){
  if(!device?.connected || device.mapping!=='standard')continue
  if(_audio?.state!=='running' && navigator.userActivation?.isActive && device.buttons.some(b=>b.pressed))_unlockSound()
  const down=n=>device.buttons[n]?.pressed
  const axis=device.axes[0]||0
  let i=gamepads.findIndex(p=>p?.index===device.index)
  if(i<0){
   if(state!=='title'||!down(0))continue
   i=gamepads.findIndex((p,j)=>!p&&!phones[j]&&j>=keyboardSeats)
   if(i<0)continue
   gamepads[i]={index:device.index,buttons:1}
   refreshSeats()
  }
  const pad=gamepads[i]
  if(pad.lost){
   clearDrive(cars[i])
   pad.lost=false
   cars[i].autopilot=false
  }
  const bits=(down(0)||down(7)?1:0)|(down(6)?2:0)|(down(14)||axis<-.3?4:0)|
   (down(15)||axis>.3?8:0)|(down(2)?16:0)|(down(1)?32:0)|(down(3)?256:0)|(down(9)?128:0)
  const edge=bits&~pad.buttons
  pad.buttons=bits
  if(state==='playing'&&edge&32)pad.fire=true
  if(state==='title'&&edge&28){
   if(edge&12)chooseDriver(i,edge&4?-1:1)
   if(edge&16)changeKart(i)
  }
  if(edge&128 && i===0){
   if(state==='playing')show('paused')
   else if(state==='paused')show('playing')
   else if(['title','won','over'].includes(state))startRound()
  }
 }
}
