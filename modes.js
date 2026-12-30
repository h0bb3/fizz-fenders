// Numeric IDs travel to controllers. Keep existing entries in order.
// Step owns the entire simulation after the countdown and shared timers.
const modes=[
 {name:'Race',slug:'race',key:null,step:dt=>raceStep(dt)},
 {name:'Fizz Cup',slug:'grand-prix',key:'KeyP',step:dt=>raceStep(dt)},
 {name:'Cap Chase',slug:'cap-chase',key:'KeyG',step:dt=>raceStep(dt)},
 {name:'Time Trial',slug:'time-trial',key:'KeyT',solo:true,step:dt=>trialStep(dt)}
]
let modeId=0
function selectMode(id){
 if(modes[id].solo && (phones.slice(1).some(Boolean)||gamepads.slice(1).some(Boolean)))return
 if(id!==modeId)cue('select')
 selectCourseMode(id===2)
 modeId=id
 cup=id===1
 chase=id===2
 trial=id===3
 if(modes[id].solo){seats=1;keyboardSeats=0}
 reset()
}
function cycleMode(){
 let next=modeId
 do next=(next+1)%modes.length
 while(seats>1&&modes[next].solo)
 selectMode(next)
}
