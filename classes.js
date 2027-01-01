// Six positions share at most four human input slots and four cameras.
const fieldSize=6
const ordinal=n=>n+(['','ST','ND','RD'][n]||'TH')
// The middle class keeps the original top speeds. Each class gets its own ghosts.
// rivalLift is what the bubbles give a computer driver, in m/s of cruising speed.
const fizzClasses=[
 {name:'Easy Pop',pace:.84,skill:-1,windup:2.1,rivalLift:0,finishSeconds:45},
 {name:'Full Fizz',pace:1,skill:0,windup:1.75,rivalLift:2,finishSeconds:35},
 {name:'Geyser',pace:1.16,skill:1,windup:1.45,rivalLift:0,finishSeconds:30}
]
let classId=1
const raceClass=()=>fizzClasses[classId]
function classMenu(){
 const button=$('fizzClass')
 button.innerHTML='<kbd>Z</kbd> '+raceClass().name+' <span aria-hidden="true">'+[0,1,2].map(n=>'<i class="'+(n<=classId?'lit':'')+'"></i>').join('')+'</span>'
 button.onclick=()=>screenInput('KeyZ')
}
