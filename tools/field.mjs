// What a race is like to be in: how the computer drivers spread out, whom the player meets, and when and
// by how much it is decided. It drives pace.mjs, one process per course and class, and adds the races up.
//   RUNS=12 JOBS=8 nice -n 19 node tools/field.mjs       five courses, three karts, four kinds of player
//   COURSE=folder  the earlier scripts in that folder     CLASS=1  one class     ONLY=novice,club
// A player who is a fixed rule stands in for a person here. Compare two versions with it, and trust no single number.
import {spawn} from 'node:child_process'; import {createInterface} from 'node:readline'
const kinds=(process.env.ONLY||'novice,tour,club,line').split(','),classes=(process.env.CLASS||'1').split(','),zones=(process.env.ZONE||'0,1,2,3,5').split(',')
const names=['Pip','Bram','Zing','Lulu','Nubbs','Mo & Jo'],mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:NaN,share=(a,f)=>100*a.filter(f).length/a.length
const mid=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
const races=[],work=classes.flatMap(CLASS=>zones.flatMap(ZONE=>kinds.map(ONLY=>({CLASS,ZONE,ONLY})))),failed=[]
function judge({film,cast,laps,lengthM,name,level,wall}){
 const end=laps*lengthM,last=film.at(-1),rows=film.filter(r=>r[0]>10)
 // Whoever had not arrived ten seconds after the player gets a time at 50 m/s for what is left.
 const mine=cast[0][1]||last[0]
 const times=cast.map(([id,t,s],i)=>t||mine+(i?10:0)+Math.max(0,end-s)/50),cpu=times.slice(1),order=times.map((t,i)=>i).sort((a,b)=>times[a]-times[b])
 const rank=order.indexOf(0)+1,near=Math.min(...cpu.map(t=>Math.abs(t-mine))),lap=film.filter(r=>r[2]>=end-lengthM),stretch=film.filter(r=>r[2]>=end-300)
 let changed=-1;for(let i=1;i<film.length;i++)if(film[i][1]!==film[i-1][1])changed=i
 // The fastest five seconds of the player and of the fastest computer driver, in m/s.
 const fast=k=>{let v=0;for(let i=50;i<film.length;i++)v=Math.max(v,(film[i][k]-film[i-50][k])/(film[i][0]-film[i-50][0]));return v}
 const sorted=[...cpu].sort((a,b)=>a-b),gaps=r=>r.slice(3).map(s=>Math.abs(s-r[2]))
 return {name,level,rank,dnf:cast[0][1]&&cast.some(c=>!c[1]),fastMe:fast(2),fastCpu:Math.max(...[3,4,5,6,7].map(fast)),fastRival:cast.some(c=>c[3]===1)?fast(2+cast.findIndex(c=>c[3]===1)):NaN,wall,near,done:!!cast[0][1],spread:sorted[4]-sorted[0],step:mid(sorted.slice(1).map((t,i)=>t-sorted[i])),
  pack:mean(rows.map(r=>Math.max(...r.slice(3))-Math.min(...r.slice(3)))),crowd:mean(rows.map(r=>gaps(r).filter(g=>g<30).length)),
  bunch:share(rows,r=>{const s=r.slice(3).sort((a,b)=>a-b);return Math.min(s[3]-s[0],s[4]-s[1])<30}),clump:share(rows,r=>gaps(r).filter(g=>g<30).length>=4),duel:share(rows,r=>{const n=gaps(r).filter(g=>g<30).length;return n>0&&n<3}),alone:share(rows,r=>Math.min(...gaps(r))>60),
  before:lap[0]?.[1]??rank,late:stretch[0]?.[1]??rank,swaps:lap.filter((r,i)=>i&&r[1]!==lap[i-1][1]).length,since:changed<0?99:last[0]-film[changed][0],
  top:mine-Math.min(...cpu),order:order.filter(i=>i).map(i=>cast[i][0]),parts:cast.map(c=>c[3]),cast:cast.map(c=>c[0]),times,mine}
}
async function one(env){
 const p=spawn(process.execPath,['tools/pace.mjs'],{env:{...process.env,...env,FIELD:'1'},stdio:['ignore','pipe','inherit']})
 const over=new Promise(r=>p.on('exit',r))
 for await(const line of createInterface({input:p.stdout}))races.push(judge(JSON.parse(line)))
 if(await over)failed.push(env)
}
await Promise.all(Array.from({length:+process.env.JOBS||4},async()=>{while(work.length)await one(work.shift())}))
const rows=(title,list)=>{
 const n=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'-',avg=k=>mean(list.map(r=>r[k]))
 const won=list.filter(r=>r.rank===1),lost=list.filter(r=>r.rank>1)
 return {title,races:list.length,win:n(share(list,r=>r.rank===1)),rank:n(avg('rank')),'1st-last CPU s':n(avg('spread')),'did not finish %':n(share(list,r=>r.dnf)),'between CPUs s':n(avg('step'),2),'pack m':n(avg('pack'),0),'within 30 m':n(avg('crowd'),2),
  '4 CPUs in 30 m %':n(avg('bunch')),'4 within 30 m %':n(avg('clump')),'1-2 near %':n(avg('duel')),'alone %':n(avg('alone')),'nearest s':n(mid(list.map(r=>r.near)),2),'<.5 s %':n(share(list,r=>r.near<.5)),
  'place at last lap <> end':n(share(list,r=>r.before!==r.rank)),'place at 300 m <> end':n(share(list,r=>r.late!==r.rank)),'top 2 within .5 s %':n(share(list,r=>{const t=[...r.times].sort((a,b)=>a-b);return r.rank<3&&t[1]-t[0]<.5})),
  'fastest 5 s, you':n(avg('fastMe')),'fastest 5 s, CPU':n(avg('fastCpu')),'fastest 5 s, rival':n(avg('fastRival')),'won by s':n(mid(won.map(r=>-r.top)),2),'lost by s':n(mid(lost.map(r=>r.top)),2)}
}
for(const level of classes){
 const all=races.filter(r=>r.level==level)
 console.log('\nclass '+level)
 const table=[...kinds.map(k=>rows(k,all.filter(r=>r.name===k))),rows('all',all)],keys=Object.keys(table[0])
 for(const k of keys)console.log(k.padEnd(25),...table.map(t=>String(t[k]).padStart(8)))
 console.log('best CPU, by driver    ',names.map((m,i)=>m+' '+share(all.filter(r=>r.order.includes(i)),r=>r.order[0]===i).toFixed(0)+'%').join('  '))
 console.log('mean place among CPUs  ',names.map((m,i)=>m+' '+mean(all.filter(r=>r.order.includes(i)).map(r=>r.order.indexOf(i)+1)).toFixed(1)).join('  '))
 const lead=all.filter(r=>r.parts.includes(1)),as=i=>lead.filter(r=>r.cast[r.parts.indexOf(1)]===i)
 if(lead.length)console.log('as the rival, beats you',names.map((m,i)=>m+' '+(as(i).length?share(as(i),r=>r.times[r.parts.indexOf(1)]<r.mine).toFixed(0)+'% of '+as(i).length:'-')).join('  '))
 if(all.some(r=>r.parts.some(Boolean)))for(const part of [1,2,3,4,5]){
  const list=all.filter(r=>r.parts.includes(part)),at=list.map(r=>r.times[r.parts.indexOf(part)]-r.mine)
  console.log((['','the rival','the second rival'][part]??'field '+(part-2)).padEnd(22),'beats the player '+share(at,t=>t<0).toFixed(0)+'%','within .5 s '+share(at,t=>Math.abs(t)<.5).toFixed(0)+'%','within 1 s '+share(at,t=>Math.abs(t)<1).toFixed(0)+'%','median '+mid(at).toFixed(2)+' s')
 }
}
if(failed.length){console.error('failed',failed);process.exit(1)}
