import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,fakeSensor,pose,enter,stick} from './network.js'

// The game on phones alone: no big screen. One phone opens the room and runs
// the race under its own pad, another joins with the code and draws the same
// race through its own driver's lens, with the finish on film and, when its
// owner wants it, the band. Direct and forced relay, one Chromium.
// SHOTS=folder keeps pictures of both phones. ONLY=rtc or relay runs one.
// LIVE=1 plays it on the published game, through its own signalling, with the counter blocked.
const port=Number(process.env.SOFA_PORT||8646)
const live=process.env.LIVE==='1'
const root=live?'https://h0bb3.github.io/fizz-fenders/':'http://127.0.0.1:'+port+'/'
const shots=process.env.SHOTS, only=process.env.ONLY
const server=live?null:createServer()
let browser
const open={}
try {
  if(server){
    server.listen(port,'127.0.0.1')
    await once(server,'listening')
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
      '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
  for(const transport of ['rtc','relay'])if(!only||only===transport){
    try{await play(transport)}
    catch(error){
      // What each phone and the game under it held when it went wrong.
      for(const [name,p] of Object.entries(open)){
        const seen=await p.evaluate(()=>{
          let game
          try{game=document.querySelector('#view').contentWindow.eval(`({state,time:+time.toFixed(2),countdown,seats,own:ownSeat,card:reelBusy(),s:cars.map(p=>Math.round(p.s)),auto:cars.map(p=>+!!p.autopilot),
            phones:phones.map(e=>e&&{ready:e.ready,age:Math.round(e.pad.age),mode:e.pad.transport,lost:e.lost}),view:{off:pocketIn.off,delay:Math.round(pocketIn.delay),queue:pocketIn.queue.length,ready:pocketIn.ready}})`)}catch(e){game=String(e)}
          return {phase:document.body.dataset.phase,quality:document.querySelector('#quality').textContent,ready:document.querySelector('#ready').textContent,
            start:document.querySelector('#start').disabled,ended:!document.querySelector('#end').hidden,game}
        }).catch(e=>String(e).split('\n')[0])
        console.error(transport,name,JSON.stringify(seen))
      }
      throw error
    }
  }
  console.log('pocket ok')
} finally {
  await browser?.close()
  server?.shutdown()
}

async function play(transport){
  const errors=[]
  async function phone(){
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
    p.setDefaultTimeout(30000)
    p.on('pageerror',e=>{errors.push(e);console.error(e)})
    // What this phone asks the counter for. Every such request is stopped before it leaves.
    p.counted=[]
    p.on('request',r=>{if(/gc\.zgo\.at|goatcounter/.test(r.url()))p.counted.push(r.frame()===p.mainFrame()?'pad':'game')})
    await blockAnalytics(p)
    await fakeSensor(p)
    // Runs in the pad page and in the game under it.
    await p.addInitScript(relay=>{
      if(relay)window.RTCPeerConnection=undefined
      Element.prototype.requestFullscreen=async()=>{}
    },transport==='relay')
    return p
  }
  // The game under a phone's pad.
  const inner=(p,code)=>p.evaluate(code=>document.querySelector('#view').contentWindow.eval(code),code)
  const until=(p,code,timeout=30000)=>p.waitForFunction(code=>{
    try{return document.querySelector('#view').contentWindow.eval(code)}catch{return false}
  },code,{timeout})
  const phase=(p,name,timeout=30000)=>p.waitForFunction(name=>document.body.dataset.phase===name,name,{timeout})
  const shot=async(p,name)=>{if(shots)await p.screenshot({path:shots+'/'+transport+'-'+name+'.png'})}
  // A phone that was away for a moment is not ready any more: say it again.
  async function allReady(pages,host){
    for(let n=0;n<60&&await host.locator('#start').isDisabled();n++){
      for(const p of pages)if(await p.locator('#ready').textContent()==='Ready')await p.locator('#ready').tap()
      await host.waitForTimeout(250)
    }
    assert(!await host.locator('#start').isDisabled(),'everybody ready')
  }

  // ---- One phone alone: it opens a room, and can race before anybody comes ----
  const host=await phone()
  open.host=host
  await host.goto(root+'pad/#host')
  // A page that is only loaded opens no room: that takes the tap on the start card.
  await until(host,'pocketLink.ready()&&!!localPad',90000)
  await host.waitForTimeout(1200)
  assert.equal(await inner(host,'!room&&!opening'),true,'no room before the tap')
  await enter(host)
  await host.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
  await host.waitForFunction(()=>document.querySelector('#inviteCode').textContent.length===6&&
    document.querySelector('#inviteQR').width>40&&!document.querySelector('#invite').hidden)
  const code=await host.locator('#inviteCode').textContent()
  assert.match(code,/^[A-HJKMNP-Z2-9]{6}$/)
  // ---- A tap on the way in sends it to a chat: the phone's share sheet, or the link copied ----
  assert.equal(await host.locator('#inviteNote').textContent(),'Scan, or tap to send the link')
  await host.evaluate(()=>{window.sharedWith=[];navigator.share=async what=>{sharedWith.push(what)};navigator.canShare=()=>true})
  await host.locator('#invite').tap()
  await host.waitForFunction(()=>sharedWith.length===1)
  const sent=await host.evaluate(()=>sharedWith[0])
  assert.equal(sent.url,await inner(host,'room.joinUrl'));assert(sent.url.startsWith('http')&&sent.url.endsWith('pad/#'+code),sent.url)
  assert.equal(sent.title,'Fizz Fenders')
  // A sheet that is closed without a choice says nothing. Without a sheet the link is copied.
  await host.evaluate(()=>{
    window.copied=[]
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{copied.push(text)}}})
    navigator.share=async()=>{throw Object.assign(new Error('closed'),{name:'AbortError'})}
  })
  await host.locator('#invite').tap()
  await host.waitForTimeout(300)
  assert.equal(await host.evaluate(()=>copied.length),0,'a closed share sheet copied the link')
  await host.evaluate(()=>{navigator.share=undefined})
  await host.locator('#invite').tap()
  await host.waitForFunction(()=>copied.length===1&&document.querySelector('#toast').textContent==='Link copied'&&!document.querySelector('#toast').hidden)
  assert.equal(await host.evaluate(()=>copied[0]),sent.url)
  // The page a chat fetches for its preview says what it is, with a picture that is there.
  const card=await host.evaluate(()=>Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')].map(m=>[m.getAttribute('property'),m.content])))
  assert.equal(card['og:title'],'Fizz Fenders');assert.match(card['og:image'],/\/share\.jpg$/)
  assert((await host.request.get(root+'share.jpg')).ok(),'the preview picture is not served')
  // ---- A name of one's own: written on a card, kept on the phone ----
  assert.equal(await host.locator('#number small').textContent(),'Name ✎')
  await shot(host,'lobby-unnamed')
  const name=async(p,text,way='#number')=>{
    if(way==='#rename'){await p.locator('#gear').tap();await p.waitForTimeout(400)}
    await p.locator(way).tap()
    await p.waitForFunction(()=>!document.querySelector('#named').hidden&&document.activeElement?.id==='name')
    await p.locator('#name').fill(text)
    if(shots&&text==='Åsa')await shot(p,'name-guest')
    await p.locator('#nameDone').tap()
    await p.waitForFunction(()=>document.querySelector('#named').hidden)
  }
  await name(host,'Tobias')
  assert.equal(await host.locator('#number b').textContent(),'Tobias');assert.equal(await host.locator('#number small').textContent(),'P1')
  await until(host,'phones[0].name==="Tobias"&&seatName(0)==="Tobias"')
  assert.equal(await host.evaluate(()=>localStorage.getItem('padName')),'Tobias')
  assert.equal(await inner(host,'pocketRole'),'host')
  assert.equal(await host.locator('#quality').textContent(),'This phone')
  assert.equal(await host.locator('#number small').textContent(),'P1')
  // The view under the pad is no visit of its own, and nothing is sent. The phone that runs the
  // race has the counter's tag, for its races; its pad page has none.
  assert.equal(await inner(host,'window.goatcounter.no_onload===true&&!window.goatcounter.count'),true)
  assert.equal(await inner(host,'document.querySelectorAll("script[data-goatcounter]").length'),1)
  assert(host.counted.length>0&&!host.counted.includes('pad'),'the host phone: '+host.counted)
  assert.equal(await inner(host,'document.documentElement.classList.contains("pocket")&&getComputedStyle(document.querySelector("#title")).display'),'none')
  await shot(host,'lobby-host')
  await allReady([host],host)
  await host.locator('#start').tap()
  await phase(host,'playing')
  await until(host,'state==="playing"&&seats===1&&ownSeat===0&&views===1&&cars[0].human')
  await until(host,'time>.4',60000)
  await stick(host,0,1)
  await until(host,'cars[0].v>5')
  await host.mouse.up()
  await host.locator('#pause').tap()
  await phase(host,'paused')
  await host.locator('#goHome').tap()
  await phase(host,'title')
  await until(host,'state==="title"')
  assert.equal(await host.locator('#inviteCode').textContent(),code,'the room outlives a race')

  // ---- A second phone comes in with the code ----
  const guest=await phone()
  open.guest=guest
  await guest.goto(root+'pad/#'+code)
  await enter(guest)
  await guest.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
  // Nobody is ready before their own view of the race has loaded.
  await guest.waitForFunction(()=>document.body.classList.contains('pocket'))
  await guest.waitForFunction(()=>document.querySelector('#ready').textContent==='Ready'&&!document.querySelector('#ready').disabled,null,{timeout:90000})
  assert.equal(await inner(guest,'pocketRole'),'view')
  // A phone that only draws asks the counter for nothing: no tag, no request.
  assert.equal(await inner(guest,'document.querySelectorAll("script[data-goatcounter]").length+document.querySelectorAll("script[src*=zgo]").length'),0)
  assert.equal(await guest.locator('#number b').textContent(),'P2')
  assert(await guest.locator('#invite').isHidden(),'only the host shows the way in')
  await guest.waitForFunction(mode=>document.querySelector('#quality').textContent.startsWith(mode),transport==='rtc'?'Direct':'Relay')
  assert.equal(await inner(host,'phones[1].pad.transport'),transport)
  // Count what reaches the view, and how.
  await guest.evaluate(()=>{
    const link=document.querySelector('#view').contentWindow.pocketLink,hear=link.hear,event=link.event
    window.heard={pictures:0,text:0,events:0}
    link.hear=bytes=>{heard.pictures++;hear(bytes)}
    link.event=data=>{data.pp?heard.text++:heard.events++;event(data)}
  })
  // ---- The friend's name, on both phones, as text ----
  await name(guest,'Åsa')
  assert.equal(await guest.locator('#number b').textContent(),'Åsa');assert.equal(await guest.locator('#number small').textContent(),'P2')
  await until(host,'seatName(1)==="Åsa"')
  await until(guest,'seatName(0)==="Tobias"&&seatName(1)==="Åsa"')
  assert.equal(await inner(host,'document.querySelector("#garage").children[1].firstChild.data.trim()'),'Åsa')
  // ---- The band plays on a friend's phone from its first tap after the race has loaded ----
  // Nobody asked for it: it is on until its owner turns it off in ☰.
  assert.equal(await guest.evaluate(()=>localStorage.getItem('padMusic')),null)
  assert.equal(await inner(host,'_audio.state'),'running')
  await until(guest,'_audio?.state==="running"&&!_muted&&soundFrame.check().tune==="menu"',60000)
  await host.locator('#gear').tap()
  assert(await host.locator('#music').isHidden(),'the phone that runs the race has no switch: it plays the band')
  await host.waitForTimeout(400)
  await host.locator('#done').tap()
  await guest.locator('#gear').tap()
  assert.equal(await guest.locator('#music').textContent(),'MusicOn')
  assert.equal(await guest.locator('#rename').textContent(),'NameÅsa')
  await guest.waitForTimeout(400)
  await shot(guest,'settings-guest')
  await guest.locator('#done').tap()
  // Its own setting, not the game's: this address as a big screen keeps what it had.
  assert.equal(await inner(guest,'saved.get("muted",false)'),false)
  const sounds='(()=>{const h=soundFrame.check().heard;return {tick:h["tick:-1"]||0,go:h["go:-1"]||0,race:h.race||0,motor:soundFrame.check().seat.filter(me=>Object.keys(me.loop).length).length}})()'
  await guest.locator('#cast .pick').nth(3).tap()
  await until(host,'crew[1]===3')
  await shot(guest,'lobby-guest')
  await allReady([guest,host],host)
  await shot(host,'lobby-ready')
  await host.locator('#start').tap()
  await Promise.all([phase(host,'playing'),phase(guest,'playing')])
  await until(guest,'state==="playing"&&pocketIn.ready')
  const setup='JSON.stringify([seats,[...crew],carChoice.slice(0,seats),modeId,classId,selected,laps,views])'
  assert.equal(await inner(guest,setup),await inner(host,setup),'the same round on both phones')
  assert.equal(await inner(host,'ownSeat'),0)
  assert.equal(await inner(guest,'ownSeat'),1)
  await shot(guest,'card-guest')
  // Each phone has its own driver's HUD, alone and over the whole screen.
  await until(host,'time>.3',60000)
  await until(guest,'time>.2&&!huds[1]("hud").hidden',60000)
  assert.equal(await inner(guest,'huds[1]("hud").style.left+huds[0]("hud").hidden'),'0pxtrue')
  assert.equal(await inner(host,'huds[0]("hud").style.left+huds[1]("hud").hidden'),'0pxtrue')
  // Its own camera: behind its own kart.
  const behind=seat=>`(()=>{const a=cams[${seat}].position,b=cars[${seat}].obj.position;return Math.hypot(a.x-b.x,a.z-b.z)<25})()`
  await until(guest,behind(1))
  await until(host,behind(0))

  // ---- Driving: the guest's thumbs move its kart on the host, and the host's picture moves it on the guest ----
  await stick(host,0,1)
  const push=await stick(guest,0,1)
  await until(host,'cars[1].s>30&&cars[0].s>30',60000)
  await until(guest,'cars[1].s>30&&cars[0].s>30',60000)
  await push(.9,1)
  await until(host,'cars[1].turn>.3')
  // The wheel in the hands follows the thumb on the phone itself.
  await until(guest,'cars[1].turn>.3')
  await push(0,1)
  await shot(host,'race-host');await shot(guest,'race-guest')
  // The band counted the race in and plays it. The motors and a player's own moments stay with
  // the host's phone and with the pad.
  await until(guest,'soundFrame.check().tune==="race"',60000)
  assert.deepEqual(await inner(guest,sounds),{tick:3,go:1,race:1,motor:0})
  const glance='JSON.stringify({t:time,s:cars.map(p=>p.s),item:cars.map(p=>p.item),lap:cars.map(p=>p.lap)})'
  const [there,here]=(await Promise.all([inner(host,glance),inner(guest,glance)])).map(JSON.parse)
  assert(Math.abs(there.t-here.t)<1.5,'clock: '+there.t+' '+here.t)
  for(const [i,s] of there.s.entries())assert(Math.abs(s-here.s[i])<90,'kart '+i+': '+s+' '+here.s[i])
  const heard=await guest.evaluate(()=>heard)
  // Direct, the pictures come on the unreliable stream. Through the relay they are events of text.
  if(transport==='rtc')assert(heard.pictures>20&&!heard.text,JSON.stringify(heard))
  else assert(heard.text>8&&!heard.pictures,JSON.stringify(heard))
  assert(heard.events>3,JSON.stringify(heard))
  console.log(transport,'view:',JSON.stringify(await inner(guest,'({delay:Math.round(pocketIn.delay),jitter:Math.round(pocketIn.jit),gap:Math.round(pocketIn.gap),trim:renderTrim})')),JSON.stringify(heard))
  // A drink in the hand shows on the button, with the picture the host's event names.
  await inner(host,'cars[1].item=1;cars[0].item=2')
  await guest.waitForFunction(()=>document.querySelector('#drink').classList.contains('art'))
  await until(guest,'cars[1].item===1&&cars[0].item===2')

  // ---- A pause is everybody's, and so is a host whose phone is put away ----
  await host.locator('#pause').tap()
  await Promise.all([phase(host,'paused'),phase(guest,'paused')])
  await until(guest,'state==="paused"')
  await shot(guest,'paused-guest')
  const frozen=await inner(guest,'cars[0].s')
  await guest.waitForTimeout(500)
  assert.equal(await inner(guest,'cars[0].s'),frozen)
  await host.locator('#next').tap()
  await Promise.all([phase(host,'playing'),phase(guest,'playing')])
  await until(guest,'state==="playing"')
  await inner(host,`Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))`)
  await until(host,'state==="paused"')
  await phase(guest,'paused')
  await inner(host,`delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))`)
  await host.locator('#next').tap()
  await Promise.all([phase(host,'playing'),phase(guest,'playing')])

  // ---- A word the view cannot draw does not end its frames, and the next one puts it right ----
  const frames='(window.ran??=(()=>{const f=()=>{ran.n++;requestAnimationFrame(f)};requestAnimationFrame(f);return {n:0}})()).n'
  await inner(guest,frames)
  await inner(guest,'pocketLink.event({pk:{t:0,u:[[1,"threat",{$o:1}]]}})')
  await until(guest,'pocketGuard.failed>3')
  const drawn=await inner(guest,frames)
  await until(guest,frames+'>'+(drawn+5))
  await inner(guest,'pocketLink.event({pk:{t:0,u:[[1,"threat",null]]}})')
  await until(guest,'pocketGuard.failed===0&&cars[1].threat===null')

  // ---- A phone whose page is loaded again in the middle of a race is told all of it again ----
  await host.mouse.up();await guest.mouse.up()
  await inner(host,'cars[0].item=3')
  await guest.reload()
  await enter(guest)
  await guest.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
  await phase(guest,'playing',90000)
  await until(guest,'pocketRole==="view"&&state==="playing"&&pocketIn.ready&&ownSeat===1&&cars[0].item===3&&time>1',90000)
  assert.equal(await inner(guest,setup),await inner(host,setup),'the same round after a reload')
  await stick(guest,0,1)
  await until(host,'!cars[1].autopilot&&cars[1].throttle',30000)
  await guest.mouse.up()

  // ---- The line: the same table on both ----
  await stick(host,0,1);await stick(guest,0,1)
  // Every phone has the shot of the line: the host from its race, a friend's from the pictures it drew.
  const watch=`window.filmed={shot:0,call:0,at:0};setInterval(()=>{if(lineFilm.duration){filmed.shot++;filmed.at||=performance.now();filmed.focus=lineFilm.focus;filmed.close=!!lineFilm.close
   if(!document.querySelector('#finishCall').hidden)filmed.call++}},20)`
  await inner(host,watch);await inner(guest,watch)
  await inner(host,'for(const p of cars){p.item=0;p.s=finishLine-50-(p.human?45:0)-p.i*5;p.lap=laps;p.highest=p.s}')
  await until(guest,'lineFilm.duration>0&&lineFilm.elapsed>.5',90000)
  await shot(guest,'film-guest')
  await Promise.all([phase(host,'results',90000),phase(guest,'results',90000)])
  await until(guest,'state!=="playing"&&document.querySelector("#over-detail").textContent.length>20')
  const table='document.querySelector("#over-title").textContent+"|"+document.querySelector("#over-detail").textContent+"|"+document.querySelector("#over-best").textContent'
  await guest.waitForTimeout(800)
  assert.equal(await inner(guest,table),await inner(host,table),'one result')
  assert.match(await guest.locator('#result').textContent(),/^(\d(ST|ND|RD|TH)|DNF) · /)
  assert(await guest.locator('#next').isHidden()&&await guest.locator('#waiting').isVisible(),'the first phone decides what is next')
  await host.mouse.up();await guest.mouse.up()
  await host.waitForTimeout(2600)
  await shot(host,'results-host');await shot(guest,'results-guest')
  const [filmThere,filmHere]=[await inner(host,'filmed'),await inner(guest,'filmed')]
  assert(filmThere.shot>20&&filmThere.call>20,'the host showed the line: '+JSON.stringify(filmThere))
  assert(filmHere.shot>20&&filmHere.call>20,'the friend\'s phone showed the line: '+JSON.stringify(filmHere))
  assert.equal(filmHere.focus,filmThere.focus);assert.equal(filmHere.close,filmThere.close)
  const strip='JSON.stringify({n:tape.frames.length,stamp:tape.stamp,winner:tape.winner,end:+tape.end.toFixed(3),line:lineFilm.frames.length,stop:+lineFilm.stop.toFixed(3)})'
  const [tapeThere,tapeHere]=[JSON.parse(await inner(host,strip)),JSON.parse(await inner(guest,strip))]
  assert.equal(tapeHere.stamp,tapeThere.stamp);assert.equal(tapeHere.winner,tapeThere.winner)
  assert(Math.abs(tapeHere.end-tapeThere.end)<.01&&Math.abs(tapeHere.stop-tapeThere.stop)<.01,JSON.stringify([tapeThere,tapeHere]))
  assert(tapeHere.n>60&&tapeHere.line>40,'the films on the friend\'s phone: '+JSON.stringify([tapeThere,tapeHere]))
  // The podium's tune is for this phone's own driver.
  await until(guest,'soundFrame.check().heard[state==="won"&&hero===ownSeat?"win":"lose"]>=1',30000)
  // Finish cam: the winner's run-in, on the phone that holds the button.
  for(const p of [host,guest]){
    assert.equal(await p.locator('#rear').textContent(),'Finish cam')
    const box=await p.locator('#rear').boundingBox()
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await p.mouse.down()
    await until(p,'!document.querySelector("#review").hidden&&filmTime>.3')
    if(p===guest)await shot(guest,'cam-guest')
    await p.mouse.up()
    await until(p,'document.querySelector("#review").hidden')
  }
  assert.equal(await inner(host,'document.querySelector("#review").hidden'),true)
  // And off again: the band is silent, the pad keeps its own sounds.
  await guest.locator('#gear').tap()
  await guest.waitForTimeout(400)
  await guest.locator('#music').tap()
  assert.equal(await guest.locator('#music').textContent(),'MusicOff')
  await guest.locator('#done').tap()
  await until(guest,'_muted===true')
  assert.equal(await guest.evaluate(()=>localStorage.getItem('padMusic')),'0')
  // The names stand in the result, and a name that looks like markup is text on both phones.
  for(const p of [host,guest])assert.deepEqual(await inner(p,'[...document.querySelectorAll(".order .result small")].map(el=>el.textContent).filter(text=>text==="Tobias"||text==="Åsa").sort()'),['Tobias','Åsa'])
  await name(guest,'<img src=x onerror=alert(1)>','#rename')
  assert.equal(await guest.locator('#number b').textContent(),'<img src=x')
  await until(host,'seatName(1)==="<img src=x"')
  await until(guest,'seatName(1)==="<img src=x"')
  await name(guest,'Åsa','#rename')
  await until(host,'seatName(1)==="Åsa"')
  for(const p of [host,guest]){
    assert.equal(await inner(p,'document.querySelectorAll("img[src=x]").length'),0)
    assert.equal(await p.evaluate(()=>document.querySelectorAll('img[src=x]').length),0)
  }

  // ---- Again, then the garage, then another mode ----
  await host.locator('#next').tap()
  await Promise.all([phase(host,'playing'),phase(guest,'playing')])
  await until(guest,'state==="playing"&&time<3&&cars[1].s<20&&!cars[1].finish')
  await until(host,'time>.2',60000)
  await host.locator('#pause').tap()
  await phase(guest,'paused')
  await host.locator('#goHome').tap()
  await Promise.all([phase(host,'title'),phase(guest,'title')])
  await until(guest,'state==="title"')
  // Cap Chase, on its own course, with the cap where the host has it.
  await host.locator('#mode').tap()
  await until(host,'modeId===1')
  await host.waitForTimeout(150)
  await host.locator('#mode').tap()
  await until(host,'modeId===2&&chase')
  await allReady([guest,host],host)
  await host.locator('#start').tap()
  await Promise.all([phase(host,'playing'),phase(guest,'playing')])
  await until(guest,'state==="playing"&&chase&&!!circuits[zone].arena')
  assert.equal(await inner(guest,setup),await inner(host,setup))
  await until(host,'time>.2',60000)
  await inner(host,'holder=cars[1];lock=0')
  await until(guest,'holder===cars[1]')
  await shot(guest,'chase-guest')
  // The table of the chase is built once a field: it has the names all the same.
  for(const p of [host,guest])assert.deepEqual(await inner(p,'[...huds[ownSeat<0?0:ownSeat]("capTable").querySelectorAll("span")].slice(0,2).map(el=>el.textContent)'),['Tobias','Åsa'])
  // The friend's page again, in the middle of the chase: the band stays off, as its owner left
  // it, and the name comes with the phone.
  await inner(host,'phones[1].name=""')
  await guest.reload()
  await enter(guest)
  await until(guest,'pocketRole==="view"&&state==="playing"&&chase',90000)
  await guest.locator('#gear').tap()
  assert.equal(await guest.locator('#music').textContent(),'MusicOff')
  assert.equal(await guest.locator('#rename').textContent(),'NameÅsa')
  await guest.waitForTimeout(400)
  await guest.locator('#done').tap()
  await until(host,'seatName(1)==="Åsa"')
  await until(guest,'seatName(1)==="Åsa"&&seatName(0)==="Tobias"')
  assert.equal(await inner(guest,'_audio===null||_muted===true'),true,'the band played on a phone whose owner turned it off')

  // ---- The host goes: the others are told, and do not race on blind ----
  await host.close()
  await guest.waitForFunction(()=>!document.querySelector('#away').hidden||!document.querySelector('#end').hidden,null,{timeout:20000})
  await shot(guest,'away-guest')
  assert.deepEqual(guest.counted,[],'a phone that only draws asked the counter for something')
  await guest.close()
  assert.deepEqual(errors,[])
  console.log(transport,'ok')
}
