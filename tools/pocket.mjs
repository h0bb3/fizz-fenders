// The game on phones alone (pocket.js), without a browser: the host's game and one phone's view of it, each in
// a node process of its own (tools/bare.mjs), with a link between them that is late, uneven and lossy.
// It checks what a picture cannot show: that the view holds what the host holds, a little later.
//   node tools/pocket.mjs                 direct (pictures on the unreliable stream) and relay (pictures as text)
//   LAG=80 JITTER=40 LOSS=.1 node tools/pocket.mjs     a worse link; the defaults are 35 ms, 20 ms and 3 %
// Prints how far the view's karts are from where the host had them at the moment the view shows.
import {fork} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const role=process.env.POCKET_ROLE
if(role){
 const {game}=await import('./bare.mjs')
 const g=game('.','#seed=5&drinks=1&iris=0&cards=0&weave=0&pocket='+role),run=g.run
 for(let i=0;i<400&&!run('typeof cars==="object"&&cars.length');i++)await new Promise(done=>setImmediate(done))
 const state=`({state,time,seats,own:ownSeat,mode:modeId,course:zone,heat,lastCup:cupIds.at(-1),laps,crew:[...crew],hero,holder:holder?holder.i:-1,
  cars:cars.map(p=>({s:p.s,x:p.x,v:p.v,lap:p.lap,item:p.item,finish:p.finish||0,human:!!p.human,drift:p.drift,notice:p.noticeTime>0?p.notice:'',
   threat:p.threat?[p.threat.from.i,p.threat.id]:null,kept:p.kept,takes:p.takes,stuck:p.stuck>0})),
  order:sortedCars().map(p=>p.i),totals:[...totals],left:Math.ceil(finishTimer),names:[0,1].map(seatName),
  // The two films of a finish: how long, where they end, and where every kart is 0, 8 and 24 ticks before that.
  film:(()=>{
   const at=(f,i)=>f.frames[mod(f.next-1-i,f.frames.length)]
   // And how far any kart on the road goes back, or leaps on, from one frame to the next, in the last
   // three quarters of a second: before that this test has put the karts where it wants them.
   // A kart that a Flip Top takes back goes back.
   const steps=f=>{let back=0,leap=0;for(let i=0;i<Math.min(90,f.frames.length-1);i++)for(const [c,q] of at(f,i).entries()){const was=at(f,i+1)[c];if(q.offRoad||was.offRoad||q.rewind||was.rewind)continue;back=Math.max(back,was.s-q.s);leap=Math.max(leap,q.s-was.s)};return {back,leap}}
   const cut=f=>({n:f.frames.length,end:f.end,...steps(f),poses:[0,8,24].map(i=>at(f,i).map(q=>[q.s,q.x,q.v,q.offRoad?1:0]))})
   return {line:lineFilm.end?{...cut(lineFilm),focus:lineFilm.focus,duration:lineFilm.duration,close:!!lineFilm.close,rival:lineFilm.rival,stop:lineFilm.stop,span:lineFilm.span}:null,
    tape:tape.stamp?{...cut(tape),stamp:tape.stamp,winner:tape.winner}:null}
  })(),
  sane:Number.isFinite(shake)&&typeof seats==='number'&&Array.prototype.map.x===undefined&&cars.every(p=>p.toString===Object.prototype.toString&&p.valueOf===Object.prototype.valueOf)})`
 if(role==='host'){
  // Two phones: this one, and one that is told the race. What it is told goes to the parent.
  globalThis.told=[]
  run(`globalThis.mode='rtc'
   const fake=(local)=>({slot:local?'local':1,local,connected:true,age:0,rtt:20,input:{steer:0,axes:false,level:0},seq:0,get transport(){return local?'local':mode},
    kick(){},picture(bytes){if(local||mode!=='rtc')return false;told.push(['p',Buffer.from(bytes).toString('base64')]);return true},
    send(event){if(!local&&(event.pk||event.pc||event.pp))told.push(['e',JSON.stringify(event)]);return true}})
   // The phone that runs the race, as the pad page seats it, and a second one.
   seatLocalPad({event(){}}).input({gas:true,axes:true,level:1});acceptPhone(fake(false))
   for(const entry of phones)if(entry)entry.ready=true`)
  process.on('message',([what,arg])=>{
   if(what==='run')run(arg)
   if(what==='frame'){
    // One frame of the host: its clock, its steps and what it sends.
    globalThis.tick=arg
    run(`if(state==='playing'&&!reelBusy()){setPad(0,1,{steer:.25*Math.sin(tick/900),gas:1,brake:0});setPad(1,1|(Math.sin(tick/1300)>.6?16:0),{steer:.4*Math.sin(tick/700),gas:1,brake:0})
     for(let n=0;n<2&&state==='playing';n++)update(1/120)}
     pocketPublish()`)
    process.send(['told',globalThis.told.splice(0),run(state)])
   }
  })
 }else process.on('message',([what,arg])=>{
  if(what==='run')run(arg)
  if(what==='p')run('pocketHear')(Uint8Array.from(Buffer.from(arg,'base64')).buffer)
  if(what==='e')run('pocketEvent')(JSON.parse(arg))
  if(what==='frame'){
   globalThis.tick=arg
   run('pocketFrame(1/60)')
   process.send(['seen',run(state),run('({T:pocketNow(performance.now()),delay:pocketIn.delay,queue:pocketIn.queue.length})')])
  }
 })
 process.send(['ready'])
}else{
 const lag=+(process.env.LAG??35),jitter=+(process.env.JITTER??20),loss=+(process.env.LOSS??.03)
 let seed=7
 const random=()=>(seed=seed*1664525+1013904223>>>0)/4294967296
 for(const mode of ['rtc','relay']){
  const child=name=>{
   const c=fork(fileURLToPath(import.meta.url),{env:{...process.env,POCKET_ROLE:name}})
   c.inbox=[];c.waiters=[]
   c.on('message',m=>c.waiters.length?c.waiters.shift()(m):c.inbox.push(m))
   c.on('exit',code=>{if(code){console.error(name,'stopped');process.exit(1)}})
   c.next=()=>c.inbox.length?Promise.resolve(c.inbox.shift()):new Promise(done=>c.waiters.push(done))
   return c
  }
  const host=child('host'),view=child('view')
  try{
   await host.next();await view.next()
   // The view's clock is another phone's: it starts somewhere else.
   const skew=123456.5
   let tick=1000,wire=[],truth=[],seen,where,extra=()=>0
   const worst={along:0,side:0,clock:0},sum={along:0,n:0},split={whole:0,shakes:0}
   const frame=async(check=true)=>{
    tick+=1000/60
    host.send(['frame',tick])
    const [,told,there]=await host.next()
    truth.push({t:tick,...there})
    if(truth.length>90)truth.shift()
    for(const [kind,data] of told){
     // A thing comes with what hangs under it, in one message: a view draws between two.
     const word=kind==='e'&&JSON.parse(data).pk,said=word?.u
     // A count is no clock: it is never sent with a rate to run on by.
     for(const leaf of said||[]){
      if(['item','lap','hitCount','hero'].includes(leaf[1]))assert(!leaf[3],'a count was sent as a clock: '+JSON.stringify(leaf))
      // And a clock is never told on a whole number, which a view takes for a count and holds still.
      assert(!leaf[3]||!Number.isInteger(leaf[2]),'a clock was told as a whole number: '+JSON.stringify(leaf))
     }
     for(const e of word?.e||[])if(e[0]===1&&e[1]==='wall'&&e[2]===.37)split.shakes++
     for(const [car,path,v] of said||[])if(v?.$o&&path==='threat'){
      split.whole++
      assert(said.some(leaf=>leaf[0]===car&&leaf[1]==='threat.from'),'a throw was told without its thrower')
     }
     // The unreliable stream loses and reorders. The reliable one is only late, and keeps its order.
     if(kind==='p'&&random()<loss)continue
     const at=tick+lag+random()*jitter+extra(kind)
     wire.push({at:kind==='e'?Math.max(at,wire.findLast(w=>w.kind==='e')?.at??0):at,kind,data})
    }
    wire.sort((a,b)=>a.at-b.at)
    while(wire.length&&wire[0].at<=tick){const w=wire.shift();view.send([w.kind,w.data])}
    view.send(['frame',tick+skew])
    ;[,seen,where]=await view.next()
    if(!check||seen.state!=='playing'||there.state!=='playing'||!(there.time>2))return
    // Where the host had each kart at the moment the view shows.
    // The view reckons in the host's clock, whatever its own says.
    const T=where.T,b=truth.findIndex(f=>f.t>=T)
    if(b<1)return
    const a=truth[b-1],z=truth[b],f=(T-a.t)/(z.t-a.t)
    for(const [i,p] of seen.cars.entries()){
     const along=Math.abs(p.s-(a.cars[i].s+(z.cars[i].s-a.cars[i].s)*f)),side=Math.abs(p.x-(a.cars[i].x+(z.cars[i].x-a.cars[i].x)*f))
     worst.along=Math.max(worst.along,along);worst.side=Math.max(worst.side,side)
     sum.along+=along;sum.n++
    }
    worst.clock=Math.max(worst.clock,Math.abs(seen.time-(a.time+(z.time-a.time)*f)))
   }
   // Long enough for a word to cross the link and for the view to come to it.
   const slack=Math.ceil((lag+jitter+260)*.06)
   const settle=async n=>{for(let i=0;i<n+slack;i++)await frame(false)}
   const both=async()=>{await settle(40);return [truth.at(-1),seen]}
   // The view shows the host as it was a moment ago. What changes by itself is compared with that.
   const lately=pick=>truth.slice(-30).some(f=>JSON.stringify(pick(f))===JSON.stringify(pick(seen)))
   host.send(['run',`mode='${mode}'`])
   // The finish on film: a view cuts its own out of the pictures it drew from, and it is the host's.
   const films={n:0,close:0,worst:0}
   const sameFilm=(there,here,what)=>{
    for(const name of ['line','tape']){
     const a=there.film[name],b=here.film[name]
     assert.equal(!!b,!!a,what+': the '+name+' film on the host '+!!a+', on the phone '+!!b)
     if(!a)continue
     films.n++
     const lead=name==='line'?a.focus:a.winner
     if(name==='line'){
      for(const key of ['focus','duration','close','rival'])assert.equal(b[key],a[key],what+': '+key+' of the shot of the line')
      assert(Math.abs(b.stop-a.stop)<1/119&&Math.abs(b.span-a.span)<.02,what+': the shot stops at '+b.stop+' for '+b.span+' s, on the host at '+a.stop+' for '+a.span)
      if(a.close)films.close++
     }else{
      assert.equal(b.winner,a.winner);assert.equal(b.stamp,a.stamp)
     }
     assert(Math.abs(b.end-a.end)<1/119,what+': the '+name+' film ends at '+b.end+', on the host at '+a.end)
     assert(b.n>=Math.min(a.n,name==='line'?80:241)-30,what+': the '+name+' film has '+b.n+' frames, on the host '+a.n)
     // Nobody goes back in it, and nobody leaps: a kart does 75 m/s at most, .63 m a tick. Where a
     // race went on after a pause the film is a frame of the host short, and one more for each of
     // the first pictures after it that were lost.
     assert(b.back<.12&&b.leap<2.6,what+': in the '+name+' film a kart goes back '+b.back.toFixed(2)+' m or leaps '+b.leap.toFixed(2)+' m in one frame')
     for(const [k,frame] of a.poses.entries())for(const [i,[s,x,v,off]] of frame.entries()){
      const [s2,x2,v2,off2]=b.poses[k][i]
      // A kart that has left the road is not drawn: where it is parked says nothing.
      if(off&&off2)continue
      // The kart the film is about, and a rival it beat or lost to by a nose, are in the picture to the end.
      if(!k&&(i===lead||name==='line'&&a.close&&i===a.rival)){
       assert(!off2,what+': kart '+i+' is gone from the last frame of the '+name+' film')
       assert(!v||v2>v*.8,what+': kart '+i+' stands still in the last frame of the '+name+' film')
      }
      if(off!==off2)continue
      const along=Math.abs(s2-s),across=Math.abs(x2-x)
      films.worst=Math.max(films.worst,along)
      assert(along<1.2&&across<.5,what+': kart '+i+' '+[8,24][k-1]+' ticks before the end of the '+name+' film is '+along.toFixed(2)+' m along and '+across.toFixed(2)+' m across from the host\'s')
     }
    }
   }

   // ---- The garage, then a race ----
   await settle(30)
   assert.equal(seen.state,'title')
   host.send(['run','startRound()'])
   await settle(20)
   assert.equal(seen.state,'playing','the view follows into the race')
   assert.equal(seen.own,1);assert.equal(seen.seats,2)
   for(const key of ['mode','course','laps','crew'])assert.deepEqual(seen[key],truth.at(-1)[key],key)
   for(let i=0;i<60*14;i++)await frame()
   let [there,here]=[truth.at(-1),seen]
   assert(there.cars[0].s>200&&there.cars[1].s>200,'both phones drive')
   for(const [i,p] of here.cars.entries()){
    assert.equal(p.lap,there.cars[i].lap);assert.equal(p.human,there.cars[i].human)
   }
   // Drinks, a throw on its way and a word on the screen: each where the host has it.
   host.send(['run',`cars[1].item=1;cars[0].item=4;cars[0].threat={from:cars[1],id:1,left:3,total:3};cars[1].notice='<b>HELLO</b>';cars[1].noticeTime=3`])
   ;[there,here]=await both()
   assert.deepEqual(here.cars.map(p=>p.item),there.cars.map(p=>p.item))
   assert.deepEqual(there.cars[0].threat,[1,1],'the host still has the throw')
   assert.deepEqual(here.cars[0].threat,[1,1]);assert.equal(here.cars[1].notice,'<b>HELLO</b>')
   host.send(['run','cars[0].threat=null'])
   ;[there,here]=await both()
   assert.equal(here.cars[0].threat,null)
   // A host that stood still for a second: the drink it took meanwhile is a number and no clock.
   host.send(['run','cars[1].item=0'])
   await settle(20)
   tick+=1000
   host.send(['run','cars[1].item=1'])
   ;[there,here]=await both()
   assert.equal(there.cars[1].item,1);assert.equal(here.cars[1].item,1)
   // What shakes a lens reaches its phone whichever batch it falls in: through the relay a
   // phone is told every second time.
   for(let k=0;k<4;k++){
    host.send(['run',`pocketCue('wall',cars[1],.37)`])
    for(let i=0;i<7+k;i++)await frame(false)
   }
   await settle(10)
   assert.equal(split.shakes,4,'shakes told: '+split.shakes)
   // One picture that comes two seconds late does not move the view's clock.
   const clock=where.T,late=Buffer.alloc(12)
   late[0]=70;late[2]=1;late.writeDoubleBE(clock-2100,4)
   view.send(['p',late.toString('base64')])
   await frame(false)
   assert(Math.abs(where.T-clock-1000/60)<30,'the clock of the view jumped by '+(where.T-clock)+' ms')
   // A link that grows slower, for every second picture or for all of them, never turns the
   // clock of the view back, nor its own kart. A rule that took such pictures for a new clock
   // after forty of them threw a phone 20 m back and forth.
   for(const every of [2,1]){
    let n=0,last=where.T,place=seen.cars[1].s
    extra=kind=>kind==='p'&&n++%every?0:430
    for(let i=0;i<300;i++){
     await frame(false)
     assert(where.T>last,'the clock of the view went back by '+(last-where.T).toFixed(1)+' ms on a link that grew slower')
     assert(seen.cars[1].s>place-.5,'a kart went back by '+(place-seen.cars[1].s).toFixed(2)+' m on a link that grew slower')
     last=where.T;place=seen.cars[1].s
    }
    extra=()=>0
    await settle(240)
   }
   // Much at once, more than one event holds: every throw still comes whole.
   for(let round=0;round<20;round++){
    host.send(['run',`for(const p of cars){p.threat={from:cars[(p.i+1+${round})%cars.length],id:1+(p.i+${round})%3,left:3,total:3}
     p.notice='${'w'.repeat(round*2+1)}'+p.i;p.noticeTime=3}`])
    await both()
    assert(lately(f=>f.cars.map(p=>p.threat)),'throws: '+JSON.stringify(seen.cars.map(p=>p.threat)))
    host.send(['run','for(const p of cars)p.threat=null'])
    await both()
    // The computer's drivers throw too, so compare with the host and not with nothing.
    assert(lately(f=>f.cars.map(p=>p.threat)),'throws: '+JSON.stringify(seen.cars.map(p=>p.threat)))
   }
   assert(split.whole>=100,'throws told: '+split.whole)

   // ---- A pause holds the view still, and the race goes on from where it was ----
   // The karts have moved on since the last picture when the pause comes.
   host.send(['run',`update(1/120);update(1/120);update(1/120);show('paused')`])
   // From the frame the view is paused in, nothing on it moves: it has the host's last picture.
   for(let i=0;i<120+slack&&seen.state!=='paused';i++)await frame(false)
   assert.equal(seen.state,'paused')
   const held=seen.cars.map(p=>p.s)
   await settle(30)
   assert.deepEqual(seen.cars.map(p=>p.s),held,'a kart moved on a paused phone')
   for(const [i,p] of truth.at(-1).cars.entries())assert(Math.abs(p.s-held[i])<.01,'paused '+(p.s-held[i]).toFixed(2)+' m from the host')
   // The clock goes on from a whole second: 1.95 s and three frames is 2.000.
   host.send(['run',`time=score=1.95;show('playing')`])
   await settle(20)
   assert.equal(seen.state,'playing')
   for(let i=0;i<60*3;i++)await frame(false)
   assert(lately(f=>+f.time.toFixed(1))&&seen.time>4,'the clock stood on the phone: '+seen.time+' against '+truth.at(-1).time)
   for(let i=0;i<60;i++)await frame()

   // ---- The line: the same order and the same times, to the last digit ----
   host.send(['run','for(const p of cars){p.item=0;p.s=finishLine-95-p.i*7;p.lap=laps;p.highest=p.s}'])
   // With a pause some 30 m before the line: the film goes on from where the race does.
   for(let i=0;i<60;i++)await frame(false)
   host.send(['run',`show('paused')`])
   await settle(40)
   assert.equal(seen.state,'paused')
   host.send(['run',`show('playing')`])
   await frame(false)
   for(let i=0;i<60*40&&truth.at(-1).state==='playing';i++)await frame(false)
   ;[there,here]=await both()
   assert.notEqual(there.state,'playing','the race ends')
   assert.equal(here.state,there.state)
   assert.deepEqual(here.order,there.order);assert.deepEqual(here.cars.map(p=>p.finish),there.cars.map(p=>p.finish));assert.equal(here.hero,there.hero)
   assert(there.film.line&&there.film.tape,'the host has both films')
   sameFilm(there,here,'race')

   // ---- Two players a nose apart end the race in one tick: each such finish has its films ----
   // The second one crosses in the last tick before the picture the race stops in, or the one
   // before that, depending on where in a frame the line falls, and the film's own ticks lie anywhere
   // between the host's frames: each race begins 2.9 ms off the last. One such race in five had no film.
   for(let n=0;n<8;n++){
    tick+=2.9
    host.send(['run','startRound()'])
    await settle(40)
    assert.equal(seen.state,'playing')
    host.send(['run',`for(const p of cars){p.item=0;p.s=finishLine-70-p.i*7;p.lap=laps;p.highest=p.s;p.v=58;p.boost=0}
     cars[0].s=cars[0].highest=finishLine-40-${n}*.13;cars[1].s=cars[1].highest=cars[0].s-.06`])
    for(let i=0;i<60*40&&truth.at(-1).state==='playing';i++)await frame(false)
    ;[there,here]=await both()
    assert.notEqual(there.state,'playing');assert.equal(here.state,there.state)
    assert(there.film.line&&there.film.tape&&there.cars[0].finish&&there.cars[1].finish,'the host has both films of a nose')
    sameFilm(there,here,'nose '+n)
   }

   // ---- Again, and then Cap Chase with the cap changing hands ----
   host.send(['run','startRound()'])
   await settle(30)
   assert.equal(seen.state,'playing');assert(seen.time<1&&seen.cars.every(p=>!p.finish&&p.s<5),'a new round')
   host.send(['run',`show('title');reset();selectMode(2)`])
   await settle(30)
   assert.equal(seen.state,'title')
   host.send(['run','for(const entry of phones)if(entry)entry.ready=true;startRound()'])
   await settle(30)
   assert.equal(seen.state,'playing');assert.equal(seen.mode,2);assert.equal(seen.course,truth.at(-1).course)
   for(let i=0;i<60*4;i++)await frame()
   host.send(['run','takeCap(cars[3])'])
   ;[there,here]=await both()
   assert.equal(there.holder,3);assert.equal(here.holder,3)
   for(let i=0;i<60*3;i++)await frame()
   ;[there,here]=await both()
   assert(Math.abs(here.cars[3].kept-there.cars[3].kept)<.5,'time with the cap: '+here.cars[3].kept+' '+there.cars[3].kept)
   // The chase runs out: its shot ends with the last moment the karts moved in.
   host.send(['run','time=chaseLength-4'])
   for(let i=0;i<60*8&&truth.at(-1).state==='playing';i++)await frame(false)
   ;[there,here]=await both()
   assert.notEqual(there.state,'playing','the chase ends');assert.equal(here.state,there.state)
   assert(there.film.line&&!there.film.tape,'the host has the shot of a chase')
   sameFilm(there,here,'chase')

   // ---- Cap Chase on a course that is no arena: Tab offers every course there ----
   const again=`for(const entry of phones)if(entry)entry.ready=true;startRound()`
   host.send(['run',`show('title');selected=cupIds.at(-1);reset()`])
   await settle(40)
   host.send(['run',again])
   ;[there,here]=await both()
   assert.equal(there.mode,2);assert.equal(there.course,there.lastCup,'the host chases on a race course')
   assert.equal(here.state,'playing');assert.equal(here.course,there.course);assert.equal(here.mode,2)

   // ---- A cup: the second heat, also on a phone whose page was loaded again in the middle of it ----
   host.send(['run',`show('title');reset();selectMode(1)`])
   await settle(40)
   host.send(['run',again])
   await settle(40)
   assert.equal(seen.state,'playing');assert.equal(seen.heat,0)
   // A computer driver comes home a nose ahead of the first phone: the shot stops where that one
   // crossed, and it is parked in that very tick.
   host.send(['run','for(const p of cars){p.item=0;p.s=finishLine-40-p.i*7;p.lap=laps;p.highest=p.s;p.v=58;p.boost=0};cars[3].s=finishLine-38.5;cars[3].highest=cars[3].s'])
   for(let i=0;i<60*40&&truth.at(-1).state==='playing';i++)await frame(false)
   ;[there,here]=await both()
   assert.notEqual(there.state,'playing');assert.deepEqual(here.totals,there.totals)
   assert(there.film.line?.close&&there.film.line.rival===3&&there.order[0]===3,'the heat was no close loss: '+JSON.stringify([there.order,there.film.line?.close,there.film.line?.rival]))
   sameFilm(there,here,'heat')
   host.send(['run','startRound()'])
   ;[there,here]=await both()
   assert.equal(there.heat,1);assert.equal(here.heat,1);assert.equal(here.course,there.course);assert.equal(here.state,'playing')
   // The page again: its game is in its own garage and knows nothing, and its pad asks for all of it.
   view.send(['run',`show('title');heat=0;totals.fill(0);switchCircuit(cupIds[0]);Object.assign(pocketIn,{cfg:'',round:-1,ready:false,over:null})`])
   host.send(['run',`phoneAction({pad:phones[1].pad,action:'view',phase:'title'})`])
   ;[there,here]=await both()
   assert.equal(here.state,'playing');assert.equal(here.heat,1);assert.equal(here.course,there.course,'the second heat after a reload')
   assert.deepEqual(here.totals,there.totals);assert.notEqual(Math.max(...here.totals),0)
   // The same page while its link changes its way: the setup still comes before the rest.
   for(let i=0;i<60*7;i++)await frame(false)
   view.send(['run',`show('title');heat=0;totals.fill(0);switchCircuit(cupIds[0]);Object.assign(pocketIn,{cfg:'',round:-1,ready:false,over:null})`])
   host.send(['run',`mode='${mode==='rtc'?'relay':'rtc'}'`])
   ;[there,here]=await both()
   assert.equal(here.state,'playing');assert.equal(here.heat,1)
   assert(there.time>2&&Math.abs(here.time-there.time)<.5,'the clock after a change of link: '+here.time+' against '+there.time)
   host.send(['run',`mode='${mode}'`])
   await settle(20)

   // ---- A name of one's own, cut by the host and cut again by the phone that draws ----
   host.send(['run',`phoneAction({pad:phones[1].pad,action:'=<i>Zed</i>',phase:''})`])
   ;[there,here]=await both()
   assert.deepEqual(there.names,['P1','<i>Zed</i>']);assert.deepEqual(here.names,there.names)
   assert.equal(here.state,'playing','a name began a new round')
   // A host that cuts nothing: too long, with a sign that turns the text round, and no text at all.
   host.send(['run',`phones[1].name='x'.repeat(40)+'\\u202e<b>';phones[0].name={a:1}`])
   ;[there,here]=await both()
   assert.deepEqual(here.names,['P1','xxxxxxxxxxx'])
   host.send(['run',`phones[1].name='a\\u202eb  c\\n';phones[0].name=''`])
   ;[there,here]=await both()
   assert.deepEqual(here.names,['P1','a b c'])
   host.send(['run',`phones[1].name=''`])
   ;[there,here]=await both()
   assert.deepEqual(here.names,['P1','P2'])

   // ---- What the view refuses: a host is another player's phone ----
   const before=JSON.stringify(seen)
   for(const bad of [{pk:{t:0,u:[[1,'__proto__.x',1],[1,'obj',null],[1,'constructor',1],[0,'notice',{$o:1}],[0,'item','<img>'],[9,'item',1],[0,'kart.pilot',null]]}},
    {pk:{t:0,s:{state:'playing',round:3,me:7,cfg:{seats:2}}}},{pk:{t:0,s:{state:'title',me:0,cfg:{seats:99,crew:[0,0,0,0,0,0],kart:[0,0,0,0],mode:0,cls:0,course:0,heat:0}}}},
    {pc:[1,0,1,'{"t":0,"u":[[0,"vehicle",null]]}']},{pp:'AAAA'},{pk:null},{pk:'x'},
    // Names that every object answers to, and a part that is no place in a list.
    {pk:{t:0,u:[[1,'toString',1],[1,'valueOf',2],[0,'notice.hasOwnProperty',3]]}},{pk:{t:0,e:[[1,'constructor',1],[1,'toString',1],[0,'length',3,2,0],[0,-1,3,2,0]]}},
    {pc:[7,'length',1,'{}']},{pc:[8,-1,1,'{}']},{pc:[9,0,1e9,'{}']},
    // A drink that is in no list.
    {pk:{t:0,u:[[0,'item',99],[1,'item',-1],[1,'item',1.5],[1,'item',true]]}},
    // A seat that is no whole number, and a round whose seats are text.
    {pk:{t:0,u:[['1','lap',77],['map','x',1],[1.5,'lap',77],['length','lap',77]]}},
    {pk:{t:0,s:{state:'playing',round:99,me:1,cfg:{seats:'2',crew:[0,1,2,3,4,5],kart:[0,0,0,0],mode:0,cls:0,course:0,heat:0}}}}])view.send(['e',JSON.stringify(bad)])
   view.send(['p',Buffer.from([70,0,1,0,0,0,0,0,0,0,0,0,200,255,255,255,255]).toString('base64')])
   view.send(['frame',tick+skew])
   const [,after]=await view.next()
   assert.equal(after.state,'playing');assert.equal(after.own,1);assert.equal(typeof after.cars[0].item,'number')
   assert(after.sane,'a host put a word where none belongs')
   assert(after.cars.every(p=>p.lap!==77),'a seat that is no number found a kart')
   assert.equal(after.mode,JSON.parse(before).mode,'a round with text for seats was taken')
   assert(after.cars.every(p=>Number.isInteger(p.item)&&p.item>=0&&p.item<8),'a drink that is none: '+after.cars.map(p=>p.item))
   assert.equal(JSON.stringify(after.cars.map(p=>p.human)),JSON.stringify(JSON.parse(before).cars.map(p=>p.human)))
   // A clock no page can have, near the line: the film steps through the ticks of the host's clock,
   // and beyond what a number counts one by one it would never come to the end of them.
   view.send(['run',`{for(const p of cars){p.s=finishLine-10;p.lap=laps};phoneRound=pocketIn.round
    for(const late of [1000,1020])pocketHear(pocketPicture(2**53*(1000/120)+late,true).bytes)}`])
   view.send(['frame',tick+skew])
   const alive=await Promise.race([view.next(),new Promise(done=>setTimeout(done,20000,null))])
   assert(alive,'a view that was told an impossible clock never came back')
   assert.equal(alive[1].state,'playing')
   assert(worst.along<6&&worst.side<1.2&&worst.clock<.12,JSON.stringify(worst))
   console.log(mode,'link',lag+'–'+(lag+jitter)+' ms,',Math.round(loss*100)+' % of pictures lost · the view draws',Math.round(where.delay),'ms behind the newest picture · off by at most',
    worst.along.toFixed(2),'m along and',worst.side.toFixed(2),'m across,',(sum.along/sum.n).toFixed(2),'m on average · clock',(worst.clock*1000).toFixed(0),'ms ·',
    films.n,'films of a finish,',films.close,'close, within',films.worst.toFixed(2),'m of the host\'s')
  }finally{host.kill();view.kill()}
 }
 console.log('pocket ok')
}
