// Who the rivals are, in every kind of round, and that a field of tempers drives a race to its end. No browser.
//   nice -n 19 node tools/rivals.mjs
// How a race feels in numbers is tools/field.mjs.
import {game} from './bare.mjs'
import {setTimeout as wait} from 'node:timers/promises'
const g=game(process.env.ROOT||'.','#drinks=1&iris=0&cards=0&weave=0')
for(let i=0;i<200&&!g.run('cars.length');i++)await wait(20)
let failed=0
const check=(name,code)=>{const ok=!!g.run('(()=>{'+code+'})()');console.log(ok?'ok  ':'FAIL',name);if(!ok)failed++}
g.run(`var parts=()=>cars.map(p=>p.part).sort().join(''),rivals=()=>[1,2].map(n=>rivalOf(n)?.id)
var go=(id,n=1)=>{state='title';seats=n;selectMode(id);state='playing';reset()}
var drive=until=>{countdown=0;for(let i=0;i<120*200&&state==='playing'&&!until?.();i++)update(1/120)}`)
check('one player meets two rivals and three others',"go(0);return parts()==='012345'&&cars[0].part===0")
check('each driver comes with a temper of its own',"go(0);return cars.slice(1).every(p=>p.temper===tempers[p.id])&&new Set(cars.slice(1).map(p=>p.temper)).size===5")
check('every driver gets to be the rival',"const seen=new Set();for(let i=0;i<300;i++){reset();seen.add(rivalOf(1).id)}return seen.size===5")
check('with company there is one rival',"for(const n of [2,3,4]){go(0,n);if(cars.filter(p=>p.part===1).length!==1||cars.some(p=>p.part===2)||cars.slice(0,n).some(p=>p.part))return false}return true")
check('a cup keeps its rivals through all heats, and a new cup draws again',`go(1);const first=rivals().join()
 for(let i=1;i<cupIds.length;i++){state='won';reset();if(heat!==i||rivals().join()!==first)return false}
 const seen=new Set();for(let i=0;i<40;i++){state='title';reset();seen.add(rivals().join())}return seen.size>5`)
check('Cap Chase and Time Trial have none',"for(const id of [2,3]){go(id);if(cars.some(p=>p.part||p.temper!==seatTempers[p.i]))return false}return true")
check('a taken-over seat drives by its seat',"go(0,2);return cars[1].temper===seatTempers[1]&&!cars[1].part")
check('a driver without a temper here still drives',"const was=tempers.pop();go(0);const ok=cars.every(p=>p.temper);tempers.push(was);return ok")
check('the home run is driven in the form before it',`go(0);const p=rivalOf(1);p.s=finishLine-honest+1;p.form.lift=3;return holdPlace(p,80,.01)===p.form&&holdPlace(p,-80,.01).lift===3`)
check('a leader who is clear gets only the cap, and one far behind something that pulls',`go(0);for(const p of cars)p.s=300-p.i;cars[0].s=300+clearLead+2
 const all=p=>drinks.filter(d=>d.rack).map(d=>flavor(p,d))
 const clear=all(cars[0]).every(id=>id===7);cars[0].s=320;const near=all(cars[0]).some(id=>id!==7)
 cars[5].s=320-farBehind-2;return clear&&near&&!all(cars[5]).some(id=>id===1||id===3)`)
check('every field comes home, on each course and class',`for(let c=0;c<fizzClasses.length;c++)for(const id of cupIds){classId=c;selected=id;go(0)
  var held=input;input=(p,k)=>k==='up';cars[0].autopilot=true;drive();input=held
  if(cars.some(p=>!p.finish||!Number.isFinite(p.finish)))return console.log('class',c,'course',id,cars.map(p=>p.finish)),false}
 classId=1;return true`)
process.exit(failed?1:0)
