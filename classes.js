// Six positions share at most four human input slots and four cameras.
const fieldSize=6
const ordinal=n=>n+(['','ST','ND','RD'][n]||'TH')
// The middle class keeps the original top speeds. Each class gets its own ghosts.
// rival, close, reach, chase and field are for the drivers in rivals.js: m/s a rival has on its own, how far
// ahead it wants to be for the home run, m/s it may add to cruise and to pop with when behind, and m/s
// for the three others.
// rivalLift is what the bubbles give a computer driver, in m/s of cruising speed.
const fizzClasses=[
 {name:'Easy Pop',pace:.84,skill:-1,windup:2.1,rivalLift:0,finishSeconds:45,rival:-2.5,close:-22,reach:5,chase:6.5,field:[-1.5,-2.5,-3.5]},
 {name:'Full Fizz',pace:1,skill:0,windup:1.75,rivalLift:2,finishSeconds:35,rival:-1.5,close:-12,reach:6,chase:8.5,field:[-4,-6,-8]},
 {name:'Geyser',pace:1.16,skill:1,windup:1.45,rivalLift:0,finishSeconds:30,rival:-1.3,close:-13,reach:7,chase:9,field:[-3.5,-5,-7]}
]
let classId=1
const raceClass=()=>fizzClasses[classId]
function classMenu(){
 const button=$('fizzClass')
 button.innerHTML='<kbd>Z</kbd> '+raceClass().name+' <span aria-hidden="true">'+[0,1,2].map(n=>'<i class="'+(n<=classId?'lit':'')+'"></i>').join('')+'</span>'
 button.onclick=()=>screenInput('KeyZ')
}
