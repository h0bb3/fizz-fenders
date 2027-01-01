// Who the rivals are, in every kind of round, and that a field of tempers drives a race to its end. No browser.
//   nice -n 19 node tools/rivals.mjs
// How a race feels in numbers is tools/field.mjs.
import {game} from './bare.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const seed=process.argv[2]==='seeded'
const g=game(process.env.ROOT||'.',(seed?'#seed=5&':'#')+'drinks=1&iris=0&cards=0&weave=0')
for(let i=0;i<200&&!g.run('cars.length');i++)await wait(20)
let failed=0
const check=(name,code)=>{const ok=!!g.run('(()=>{'+code+'})()');console.log(ok?'ok  ':'FAIL',name);if(!ok)failed++}
if(seed){
 check('with a seed, a race that is started over is the same race',`const field=()=>cars.map(p=>[p.id,p.part,p.mood,p.slipIn]).join('|')
  for(const id of [0,1]){state='title';selectMode(id);reset();const first=field();for(state of ['playing','paused']){reset();if(field()!==first)return false}}return true`)
 process.exit(failed?1:0)
}
g.run(`var parts=()=>cars.map(p=>p.part).sort().join(''),rivals=()=>[1,2].map(n=>rivalOf(n)?.id)
var go=(id,n=1)=>{state='title';seats=n;selectMode(id);state='playing';reset()}
var drive=until=>{countdown=0;for(let i=0;i<120*200&&state==='playing'&&!until?.();i++)update(1/120)}`)
check('one player meets two rivals and three others',"go(0);return parts()==='012345'&&cars[0].part===0")
check('each driver comes with a temper of its own',"go(0);return cars.slice(1).every(p=>p.temper===tempers[p.id])&&new Set(cars.slice(1).map(p=>p.temper)).size===5")
check('every driver gets to be the rival',"const seen=new Set();for(let i=0;i<300;i++){state='title';reset();seen.add(rivalOf(1).id)}return seen.size===5")
check('with company there is one rival',"for(const n of [2,3,4]){go(0,n);if(cars.filter(p=>p.part===1).length!==1||cars.some(p=>p.part===2)||cars.slice(0,n).some(p=>p.part))return false}return true")
check('a cup keeps its rivals through all heats, and a new cup draws again',`go(1);const first=rivals().join()
 for(let i=1;i<cupIds.length;i++){state='won';reset();if(heat!==i||rivals().join()!==first)return false}
 const seen=new Set();for(let i=0;i<40;i++){state='title';reset();seen.add(rivals().join())}return seen.size>5`)
check('a race or a first heat that is started over keeps them, from the road and from a pause',`for(const id of [0,1])for(let i=0;i<20;i++){
  go(id);const first=rivals().join();for(const s of ['playing','paused','playing']){state=s;reset();if(rivals().join()!==first)return false}}return true`)
check('Cap Chase and Time Trial have none',"for(const id of [2,3]){go(id);if(cars.some(p=>p.part||p.temper!==seatTempers[p.i]))return false}return true")
check('a taken-over seat drives by its seat',"go(0,2);return cars[1].temper===seatTempers[1]&&!cars[1].part")
check('a driver without a temper here still drives',"const was=tempers.pop();go(0);const ok=cars.every(p=>p.temper);tempers.push(was);return ok")
check('the home run is driven in the form before it',`for(const part of [1,2,3,4,5]){
  go(0);const p=rivalOf(part);p.form.lift=3;p.s=finishLine-honest-60
  if(holdPlace(p,40,.001)===p.form)return false                          // nobody is there yet
  if(holdPlace(p,61,.001)!==p.form)return false                          // the player is
  p.s-=120;if(holdPlace(p,0,.001)!==p.form||abs(p.form.lift-3)>.1)return false   // and a rewind changes nothing
 }return true`)
check('a leader who is clear gets only the cap, and one far behind something that pulls',`go(0);for(const p of cars)p.s=300-p.i;cars[0].s=300+clearLead+2
 const all=p=>drinks.filter(d=>d.rack).map(d=>flavor(p,d))
 const clear=all(cars[0]).every(id=>id===7);cars[0].s=320;const near=all(cars[0]).some(id=>id!==7)
 cars[5].s=320-farBehind-2;return clear&&near&&!all(cars[5]).some(id=>id===1||id===3||id===4)`)
check('a computer driver finds a lane that no player is in',`go(0,2);selected=0;const p=rivalOf(1);for(const c of cars)c.s=900
 p.s=600;cars[0].s=600;cars[1].s=601;cars[0].x=0;cars[1].x=2.9;p.x=5.8
 const calm=()=>temperLine(Object.assign(p,{temper:{...p.temper,paint:0,elbow:0}}),track(600),0)
 if(abs(calm()-5.8)>.1)return false                                      // not across the two of them
 cars[0].x=-3;cars[1].x=3;cars[1].s=600;p.x=0;if(abs(calm())>.2)return false   // in the middle stays there
 cars[1].s=900;cars[0].x=1;p.x=-1;return calm()<=-1.89&&calm()>-2.5`)
check('a Root that lands in the tick the home run begins gives no help back',`go(0);const p=rivalOf(1);p.s=finishLine-262;p.highest=finishLine-249.8;return holdPlace(p,0,.01)===p.form`)
check('missed bubbles do not pay on the way back from a rewind',`classId=1;go(0);const p=rivalOf(1),a=seams[0];p.s=a.s;p.x=a.x;p.highest=a.s+20;p.next=3;paintPop(p);const no=p.next===3
 p.highest=a.s-1;paintPop(p);return no&&p.next<3`)
check('every field comes home, on each course and class',`for(let c=0;c<fizzClasses.length;c++)for(const id of cupIds){classId=c;selected=id;go(0)
  var held=input;input=(p,k)=>k==='up';cars[0].autopilot=true;drive();input=held
  if(cars.some(p=>!p.finish||!Number.isFinite(p.finish)))return console.log('class',c,'course',id,cars.map(p=>p.finish)),false}
 classId=1;return true`)
// The same with a seed in the address. A process holds one game, so this is another.
const seeded=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'seeded'],{stdio:'inherit'})
if(seeded.status)failed++
process.exit(failed?1:0)
