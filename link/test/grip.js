// The tilt pad on simulated phones: a touch screen and a faked motion sensor.
// One Chromium, direct and forced relay. Prints the input latency it measures.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,fakeSensor,pose,stick} from './network.js'

const port=Number(process.env.SOFA_PORT||8646)
const root='http://127.0.0.1:'+port+'/'
const server=createServer()
const only=process.env.ONLY
let browser
try {
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
      '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
  for(const transport of ['rtc','relay'])if(!only||only===transport)await drive(transport)
} finally {
  await browser?.close()
  server.shutdown()
}

async function drive(transport){
  const errors=[],pages=[]
  const shots=process.env.SHOTS
  // One phone, so one context: its pages share the token that gives a phone
  // its seat back in a locked race.
  const phone=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  // `asks`: the phone is an iPhone and answers the motion question this way.
  async function page(viewport,{mobile=true,sensor=true,layout,guest,asks}={}){
    const p=guest?await browser.newPage({viewport,isMobile:true,hasTouch:true}):mobile?await phone.newPage():await browser.newPage({viewport})
    if(mobile&&!guest)await p.setViewportSize(viewport)
    pages.push(p)
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>{errors.push(e);console.error(e)})
    await blockAnalytics(p)
    await fakeSensor(p)
    await p.addInitScript(([relay,sensor,layout,asks])=>{
      if(relay)window.RTCPeerConnection=undefined
      if(asks){
        window.asked=[]
        // As on iOS: only inside a tap, and the motion half may fail by itself.
        const inTap=()=>navigator.userActivation.isActive
        DeviceOrientationEvent.requestPermission=async()=>{asked.push(['orientation',inTap()]);return asks}
        DeviceMotionEvent.requestPermission=()=>{asked.push(['motion',inTap()]);return Promise.reject(new Error('NotAllowedError'))}
      }
      // A phone that last used the first layout, which is gone, and its tilt.
      if(layout)try{
        localStorage.setItem('layout',layout)
        localStorage.setItem('steering','tilt')
        localStorage.removeItem('grip-side')
      }catch{}
      window.rumbles=[]
      window.fullscreens=0
      window.locks=[]
      Object.defineProperty(navigator,'vibrate',{value:n=>rumbles.push(n)})
      Object.defineProperty(navigator,'wakeLock',{value:{async request(){
        return {released:false,async release(){this.released=true}}
      }}})
      // A headless browser has no screen to fill. Count the requests instead.
      Element.prototype.requestFullscreen=async()=>{fullscreens++}
      if(screen.orientation)screen.orientation.lock=async type=>{locks.push(type)}
      // A page served over http on a LAN has no motion sensor at all.
      if(!sensor)delete window.DeviceOrientationEvent
      window.wall=()=>performance.timeOrigin+performance.now()
      // Count the input frames that leave the phone, on either path, and
      // keep what each says in its five level bits. The race events are
      // noted as they arrive, with the number of frames sent until then.
      window.frames={count:0,bytes:0}
      window.sentLevels=[]
      window.sentSteers=[]
      window.raceEvents=[]
      const parse=JSON.parse
      JSON.parse=function(...a){
        const value=parse.apply(this,a),race=value?.race||value?.data?.race
        if(race?.phase)raceEvents.push([race.phase,!!race.axes,sentLevels.length])
        return value
      }
      const relaySend=WebSocket.prototype.send
      WebSocket.prototype.send=function(data){
        if(typeof data==='string'&&data.startsWith('{"type":"input"')){
          frames.count++;frames.bytes+=data.length
          sentLevels.push(parse(data).data[2]>>11)
          sentSteers.push(parse(data).data[1])
        }
        return relaySend.call(this,data)
      }
      if(window.RTCDataChannel){
        const directSend=RTCDataChannel.prototype.send
        RTCDataChannel.prototype.send=function(data){
          if(this.label==='input'){
            frames.count++;frames.bytes+=data.byteLength
            sentLevels.push(new DataView(data).getUint16(6)>>11)
            sentSteers.push(new DataView(data).getInt16(4))
          }
          return directSend.call(this,data)
        }
      }
    },[transport==='relay',sensor,layout,asks])
    return p
  }
  const tv=await page({width:1280,height:720},{mobile:false})
  const wait=(fn,arg)=>tv.waitForFunction(fn,arg)
  const shot=async(p,id)=>{ if(shots)await p.screenshot({path:shots+'/'+id+'.png'}) }
  // What the screen of a page that has just opened says of itself is
  // believed once it has stood for a second, and the tilt with it. A test
  // that lands a thumb waits for that, by tilting the first seat's phone
  // and putting it level again.
  const believed=async p=>{
    await p.evaluate(({beta,gamma})=>hold(beta,gamma),pose(20))
    await wait(()=>phones[0].pad.input.steer>.4)
    await p.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
    await wait(()=>phones[0].pad.input.steer===0)
  }
  // Something changes and a finger comes down within milliseconds, before
  // the page has looked at anything. The page stands still for a moment
  // right after the change (a phone does that), the touch waits, and it is
  // the first thing the page takes when it moves again, ahead of its clocks.
  const justAfter=async(p,change,touch)=>{
    const stalled=p.evaluate(change=>{
      new Function(change)()
      const began=performance.now()
      while(performance.now()-began<150);
    },change)
    await new Promise(done=>setTimeout(done,40))
    const touched=touch()
    await stalled
    await touched
  }
  // The message on a phone and its Centre button do not lie over each other.
  const clearOfCentre=p=>p.evaluate(()=>{
    const [a,b]=['toast','recentre'].map(id=>document.getElementById(id).getBoundingClientRect())
    return a.width>0&&b.width>0&&(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)
  })
  // Past the start card. The card is gone a moment after the tap, and a
  // touch sent before that lands on the card instead of the pad.
  // After a reload the game still counts the page from before as its
  // phone for a moment. Pairing lets go of whatever is held, so nothing is
  // touched before this page itself has heard from the game.
  const leave=async p=>{
    await p.waitForFunction(()=>raceEvents.length>0)
    await p.locator('#go').tap()
    await p.locator('#gate').waitFor({state:'hidden'})
  }
  const steerOf=()=>tv.evaluate(()=>phones[0].pad.input.steer)
  // A physics step only keeps the axes of a fresh sample, so read them there.
  const axesOf=()=>tv.evaluate(()=>padAxes[0].active?[padAxes[0][0],padAxes[0][1],padAxes[0][3]-padAxes[0][2]]:null)
  try{
    await tv.goto(root+'#seed=5&iris=0&cards=0&weave=0')
    await wait(()=>!!document.querySelector('#openPhones')?.onclick)
    await tv.locator('#openPhones').click()
    await wait(()=>room?.code)
    const url=await tv.locator('#qr').getAttribute('href')

    // ---- Portrait: the card, then a page that turns itself ----
    const pad=await page({width:390,height:844},{asks:'granted'})
    const cdp=await pad.context().newCDPSession(pad)
    const tilt=(wheel,back,side)=>pad.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel,back,side))
    const steady=async()=>{ await pad.waitForTimeout(140); return steerOf() }
    await pad.goto(url)
    await wait(t=>room.pads[0]?.transport===t && connectedPads.has(0),transport)
    await leave(pad)
    assert.equal(await pad.evaluate(()=>fullscreens),1)
    // Both halves of the iPhone's motion question were asked inside the tap.
    assert.deepEqual(await pad.evaluate(()=>asked),[['motion',true],['orientation',true]])
    assert.deepEqual(await pad.evaluate(()=>locks),['landscape'])
    await pad.locator('#turn').waitFor()
    await pad.getByText('Turn your phone sideways').waitFor()
    await shot(pad,'portrait-card')
    // No sensor has spoken yet, so the page cannot know the phone was turned.
    assert.ok(!await pad.evaluate(()=>document.body.classList.contains('sideways')))
    // The owner has locked the screen upright and turns the phone anyway:
    // the screen angle stays 0 and gravity moves to the right edge.
    await pad.evaluate(()=>{window.screenAngle=0})
    await tilt(0,35,1)
    await pad.waitForFunction(()=>document.body.classList.contains('sideways')&&!document.body.classList.contains('counter'))
    assert.ok(await pad.locator('#turn').isHidden())
    await pad.locator('#cast .pick').first().waitFor()
    const turnedBox=await pad.evaluate(()=>{
      const r=document.querySelector('#stage').getBoundingClientRect()
      const number=document.querySelector('#number').getBoundingClientRect()
      // The picture's top left corner, with the seat badge, is the page's top right.
      return [r.left>=0,r.top>=0,r.right<=innerWidth,r.bottom<=innerHeight,r.height>r.width*1.5,
        number.left>innerWidth/2&&number.top<innerHeight/4]
    })
    assert.deepEqual(turnedBox,[true,true,true,true,true,true])
    await shot(pad,'portrait-turned')
    await tilt(0,35,-1)
    await pad.waitForFunction(()=>document.body.classList.contains('counter'))
    await tilt(0,35,1)
    await pad.waitForFunction(()=>!document.body.classList.contains('counter'))
    console.log(transport,'portrait shows the turn card, a locked screen turns its own page both ways')

    // ---- The garage: driver and kart are chosen by their pictures ----
    const garage=()=>pad.evaluate(()=>({
      face:document.querySelector('#face').dataset.file,ride:document.querySelector('#ride').dataset.file,
      who:document.querySelector('#who').textContent,what:document.querySelector('#what').textContent,
      loaded:[...document.querySelectorAll('#lobby img')].every(i=>i.complete&&i.naturalWidth>0),
      drivers:[...document.querySelectorAll('#cast .pick')].map(b=>(b.getAttribute('aria-checked')==='true'?'*':'')+(b.dataset.seat||'')+(b.disabled?'x':'')),
      karts:[...document.querySelectorAll('#karts .pick')].map(b=>b.firstChild.dataset.file+(b.getAttribute('aria-checked')==='true'?'*':''))
    }))
    const names=await tv.evaluate(()=>[roster.map(r=>r.name),vehicles.map(v=>v.name),vehicles.map(v=>v.tag)])
    await pad.waitForFunction(()=>[...document.querySelectorAll('#lobby img')].every(i=>i.complete&&i.naturalWidth>0))
    let seen=await garage()
    assert.deepEqual([seen.face,seen.ride,seen.who,seen.what],['driver-0','kart-0-0',names[0][0],names[1][0]+' · '+names[2][0]])
    assert.deepEqual(seen.drivers,['*','','','','',''])
    assert.deepEqual(seen.karts,['kart-0-0*','kart-1-0','kart-2-0'])
    assert.ok(await pad.locator('#driver').isHidden()&&await pad.locator('#kart').isHidden())
    // Lulu, by her picture: the big screen gets her, and the karts come in her paint.
    await pad.locator('#cast .pick').nth(3).tap()
    await wait(()=>crew[0]===3)
    await pad.waitForFunction(name=>document.querySelector('#who').textContent===name,names[0][3])
    await pad.locator('#karts .pick').nth(1).tap()
    await wait(()=>carChoice[0]===1&&cars[0].model===1)
    await pad.waitForFunction(()=>document.querySelector('#ride').dataset.file==='kart-1-3'&&
      [...document.querySelectorAll('#lobby img')].every(i=>i.complete&&i.naturalWidth>0))
    seen=await garage()
    assert.deepEqual([seen.face,seen.who,seen.what],['driver-3',names[0][3],names[1][1]+' · '+names[2][1]])
    assert.deepEqual(seen.drivers,['','','','*','',''])
    assert.deepEqual(seen.karts,['kart-0-3','kart-1-3*','kart-2-3'])
    // The pictures are the game's own: same file as the one the artist baked.
    const bytes=await pad.evaluate(async()=>(await (await fetch('cast/driver-3.webp')).arrayBuffer()).byteLength)
    assert.ok(bytes>4000,'picture '+bytes)
    // As it goes out: wrapped with its rumble, in UTF-8.
    const event=await tv.evaluate(()=>new TextEncoder().encode(JSON.stringify({race:JSON.parse(phones[0].last),rumble:0})).length)
    console.log(transport,'garage event is',event,'bytes of 1024')
    assert.ok(event<700)
    // A second phone: its driver wears its seat number on the first phone.
    const guest=await page({width:740,height:360},{guest:true})
    await guest.goto(url)
    await wait(()=>connectedPads.has(1)&&seats===2)
    await leave(guest)
    // ---- A host that sends no catalog: the garage steps through its choices ----
    await tv.evaluate(()=>{
      const undo=phones.filter(Boolean).map(({pad})=>{
        const send=pad.send
        pad.send=data=>send(data.race?{...data,race:{...data.race,cast:undefined,karts:undefined,tags:undefined}}:data)
        return ()=>{pad.send=send}
      })
      window.sayCatalog=()=>undo.forEach(f=>f())
    })
    await pad.waitForFunction(()=>!document.body.classList.contains('pictured'))
    await guest.waitForFunction(()=>!document.body.classList.contains('pictured'))
    assert.ok(await pad.locator('#cast').isHidden()&&await pad.locator('#klass').isHidden())
    assert.equal(await pad.locator('#driver span').textContent(),names[0][3])
    assert.equal(await pad.locator('#kart span').textContent(),names[1][1])
    // Only the leader sets the class and the track. Everybody steps a driver and a kart.
    assert.ok(await guest.locator('#speed').isDisabled()&&await guest.locator('#track').isDisabled()&&await guest.locator('#mode').isDisabled())
    assert.ok(await guest.locator('#driver').isEnabled()&&await guest.locator('#kart').isEnabled())
    for(const [next,label] of [[2,'Geyser'],[0],[1]]){
      await pad.locator('#speed').tap()
      await wait(n=>classId===n,next)
      if(label)await pad.waitForFunction(text=>document.querySelector('#speed').textContent===text,label)
      await pad.waitForTimeout(100)
    }
    await pad.locator('#driver').tap()
    await wait(()=>crew[0]!==3)
    const stepped=await tv.evaluate(()=>crew[0])
    await pad.waitForFunction(name=>document.querySelector('#driver span').textContent===name,names[0][stepped])
    await pad.locator('#kart').tap()
    await wait(()=>carChoice[0]===2)
    await pad.waitForFunction(name=>document.querySelector('#kart span').textContent===name,names[1][2])
    // The first phone is upright with its picture turned, the second lies on its side.
    for(const p of [pad,guest]){
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#lobby button,#ready,#start,#speed')].filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width&&(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth||r.width<44||r.height<44)
      }).map(el=>el.id)),[],'stepping garage of the '+(p===guest?'second':'first')+' phone')
      await shot(p,'garage-steps'+(p===guest?'-guest':''))
    }
    // With the catalog again, the pictures are back and say the same.
    await tv.evaluate(()=>sayCatalog())
    await pad.locator('#cast .pick').nth(3).waitFor()
    await pad.waitForFunction(i=>document.querySelector('#cast .pick[aria-checked=true]')===document.querySelectorAll('#cast .pick')[i],stepped)
    await pad.locator('#cast .pick').nth(3).tap()
    await wait(()=>crew[0]===3)
    await pad.locator('#karts .pick').nth(1).tap()
    await wait(()=>carChoice[0]===1)
    await guest.locator('#cast .pick').first().waitFor()
    console.log(transport,'without a catalog the garage steps through drivers, karts and classes, and only the leader sets class and track')
    await guest.locator('#cast .pick').nth(4).tap()
    await wait(()=>crew[1]===4)
    await pad.waitForFunction(()=>document.querySelectorAll('#cast .pick')[4].dataset.seat==='P2')
    // Taking a driver from somebody who is not ready swaps the two.
    await pad.locator('#cast .pick').nth(4).tap()
    await wait(()=>crew[0]===4&&crew[1]===3)
    await guest.waitForFunction(name=>document.querySelector('#who').textContent===name,names[0][3])
    // Ready keeps the driver: the other phone can no longer take it.
    await guest.locator('#ready').tap()
    await pad.waitForFunction(()=>document.querySelectorAll('#cast .pick')[3].disabled)
    assert.deepEqual((await garage()).drivers,['','','','P2x','*',''])
    await tv.evaluate(()=>phoneAction({pad:phones[0].pad,action:'driver3',phase:'title'}))
    assert.deepEqual(await tv.evaluate(()=>[crew[0],crew[1]]),[4,3])
    await guest.waitForFunction(()=>[...document.querySelectorAll('#lobby .pick')].every(b=>b.disabled))
    // The first phone has the race settings, the second sees them.
    assert.ok(await guest.locator('#mode').isDisabled()&&await guest.locator('#klass').isDisabled())
    await pad.setViewportSize({width:844,height:390})
    await pad.evaluate(()=>{window.screenAngle=90})
    await tilt(0)
    await pad.waitForFunction(()=>!document.body.classList.contains('sideways'))
    for(const [p,width,height] of [[pad,844,390],[pad,740,360],[pad,568,320],[pad,568,230],[guest,740,360]]){
      await p.setViewportSize({width,height})
      const clipped=await p.evaluate(()=>[...document.querySelectorAll('button,#mine,#number,#place')].filter(el=>{
        const r=el.getBoundingClientRect()
        if(!r.width)return false
        return r.top<0||r.bottom>innerHeight||r.left<18||r.right>innerWidth-18||(el.matches('button')&&(r.width<44||r.height<44))
      }).map(el=>el.id||el.getAttribute('aria-label')))
      assert.deepEqual(clipped,[],'garage '+width+'×'+height)
      // No picture may lie over its neighbour, however little height is left.
      const overlap=await p.evaluate(()=>{
        const boxes=[...document.querySelectorAll('#lobby .pick')].map(b=>b.getBoundingClientRect())
        return boxes.some((a,i)=>boxes.some((b,j)=>j>i&&a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5))
      })
      assert.ok(!overlap,'pictures overlap at '+width+'×'+height)
      await shot(p,'garage-'+(p===guest?'guest-':'')+width+'x'+height)
    }
    await pad.locator('#klass').tap()
    await wait(()=>classId===2)
    await pad.waitForFunction(()=>document.querySelector('#klass span').textContent==='Geyser')
    await pad.waitForTimeout(100)
    await pad.locator('#klass').tap()
    await wait(()=>classId===0)
    await pad.waitForTimeout(100)
    await pad.locator('#klass').tap()
    await wait(()=>classId===1)
    await guest.close()
    await wait(()=>seats===1&&!phones[1])
    await pad.setViewportSize({width:390,height:844})
    await pad.evaluate(()=>{window.screenAngle=0})
    await tilt(0,35,1)
    await pad.waitForFunction(()=>document.body.classList.contains('sideways'))
    console.log(transport,'driver and kart are chosen by picture, a taken driver shows its seat, Ready keeps it')

    // ---- A race ----
    await pad.locator('#ready').tap()
    await wait(()=>readyToRace())
    await pad.locator('#start').tap()
    await wait(()=>state==='playing'&&!reelBusy())
    await pad.locator('#stick').waitFor()
    // Nobody holds a phone level. This driver rests it 12° to the right and
    // then holds it still, so no new sample arrives: the first thumb on the
    // stick makes that the neutral, at once.
    await tilt(12,35,1)
    await wait(()=>phones[0].pad.input.steer>.2)
    await pad.evaluate(()=>steady(true))
    let box=await pad.locator('#stick').boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,x:box.x+box.width/2,y:box.y+box.height/2}]})
    await wait(()=>padAxes[0].active&&padAxes[0][3]===0)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await tilt(30,35,1)
    // 18° past the new neutral, a little less with the screen leaning back.
    await wait(()=>phones[0].pad.input.steer>.42&&phones[0].pad.input.steer<.52)
    await tilt(12,35,1)
    await pad.locator('#recentre').tap()
    await tilt(0,35,1)
    await pad.locator('#recentre').tap()
    await pad.getByText('Centred').waitFor()
    console.log(transport,'the first grip of a race takes the neutral, Centre takes it back')
    // Still upright: the stick is reached along the picture, not the page.
    const mid={x:box.x+box.width/2,y:box.y+box.height/2}
    // The picture's top is the page's right edge here.
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,...mid}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:0,x:mid.x+70,y:mid.y}]})
    await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][1]===0)
    await tilt(20,35,1)
    await wait(()=>padAxes[0][3]>.4&&cars[0].turn>.2)
    await tilt(-20,35,1)
    await wait(()=>padAxes[0][2]>.4&&cars[0].turn<-.2)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:0,x:mid.x-70,y:mid.y}]})
    await wait(()=>padAxes[0][1]===1&&padAxes[0][0]===0)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await wait(()=>padAxes[0][0]===0&&padAxes[0][1]===0)
    await shot(pad,'driving-turned')
    console.log(transport,'turned page: stick and tilt follow the picture')

    // ---- Landscape proper, both ways round ----
    for(const [width,height] of [[844,390],[740,360],[568,320]]){
      await pad.setViewportSize({width,height})
      await pad.evaluate(()=>{window.screenAngle=90})
      await tilt(0)
      await pad.waitForFunction(()=>!document.body.classList.contains('sideways'))
      const clipped=await pad.evaluate(()=>{
        const all=[...document.querySelectorAll('button,#stick,#number,#place,#title')]
        return all.filter(el=>{
          const r=el.getBoundingClientRect()
          if(!r.width)return false
          return r.top<0||r.bottom>innerHeight||r.left<18||r.right>innerWidth-18||
            (el.matches('button,#stick')&&(r.width<44||r.height<44))
        }).map(el=>el.id||el.textContent)
      })
      assert.deepEqual(clipped,[],width+'×'+height)
      await shot(pad,'driving-'+width+'x'+height)
    }
    await pad.setViewportSize({width:844,height:390})
    assert.equal(await pad.locator('[data-key=gas],[data-key=brake]').count(),0)
    for(const side of [1,-1]){
      await pad.evaluate(angle=>{window.screenAngle=angle},side>0?90:270)
      await tilt(0,35,side)
      assert.equal(await steady(),0)
      // Level within the dead zone: a phone held roughly straight drives straight.
      await tilt(3,35,side)
      assert.equal(await steady(),0)
      await tilt(18,35,side)
      const right=await steady()
      assert.ok(right>.45&&right<.55,'right '+right)
      await tilt(-18,35,side)
      const left=await steady()
      assert.ok(Math.abs(left+right)<.02,'left '+left)
      await tilt(40,35,side)
      assert.equal(await steady(),1)
      await tilt(-75,35,side)
      assert.equal(await steady(),-1)
    }
    await pad.evaluate(()=>{window.screenAngle=90})
    // Steering must not depend on how far the screen leans back, and must
    // not jump when it passes upright, where the Euler angles flip.
    const leans=[]
    for(const back of [70,45,20,5,1,-1,-5,-20]){
      const {beta}=pose(15,back)
      await tilt(15,back)
      leans.push([back,Math.round(beta),+(await steady()).toFixed(2)])
    }
    console.log(transport,'15° of wheel at each lean [lean, beta, steer]',JSON.stringify(leans))
    assert.ok(leans.some(([,beta])=>Math.abs(beta)>90),'the poses cross the Euler flip')
    // Lying far back, a turn in the phone's own plane is mostly a turn about
    // the vertical, which gravity cannot see: it still steers the right way,
    // and lowering one end (below) is what answers fully there.
    for(const [back,,value] of leans)assert.ok(value>(back>60?.1:.3)&&value<.45,'lean '+back+' gives '+value)
    // Lying nearly flat, lowering one end still steers that way.
    await tilt(0,88)
    assert.equal(await steady(),0)
    const flat=pose(0,88)
    await pad.evaluate(({beta,gamma})=>hold(beta+20,gamma),flat)
    const lowered=await steady()
    await pad.evaluate(({beta,gamma})=>hold(beta-20,gamma),flat)
    assert.ok(lowered*(await steady())<-.2,'flat '+lowered)
    console.log(transport,'tilt steers both ways in both landscape directions, through upright and lying flat')

    // ---- A neutral of the driver's own, and the sensitivity ----
    await tilt(10)
    await pad.locator('#recentre').tap()
    await pad.getByText('Centred').waitFor()
    assert.equal(await steady(),0)
    await tilt(24)
    const centred=await steady()
    await tilt(-4)
    assert.ok(Math.abs(centred+await steady())<.02)
    await tilt(0)
    await pad.locator('#recentre').tap()
    await tilt(18)
    const normal=await steady()
    // With the settings open nothing is steered, and the frame that says so
    // leaves the phone before the settings show: `opened` is the number of
    // frames sent by the time they do.
    await pad.evaluate(()=>{
      window.opened=null
      const sheet=document.querySelector('#sheet')
      new MutationObserver((_,watch)=>{ if(!sheet.hidden){ opened=sentSteers.length; watch.disconnect() } }).observe(sheet,{attributes:true})
    })
    await pad.locator('#gear').tap()
    // It has to cross to the big screen first.
    await tv.waitForFunction(()=>phones[0].pad.input.steer===0,null,{timeout:1000})
    await pad.waitForTimeout(150)
    {
      const [at,before,since]=await pad.evaluate(()=>[opened,sentSteers[opened-2],sentSteers.slice(opened-1)])
      assert.ok(at>1&&before!==0&&since.length>1&&since.every(steer=>steer===0),'frames around the opening of the settings: '+before+' | '+since)
    }
    await pad.locator('#sense').tap()
    await pad.getByText('Quick').waitFor()
    await shot(pad,'settings')
    await pad.locator('#done').tap()
    const quick=await steady()
    assert.ok(quick>normal+.2,'quick '+quick+' normal '+normal)
    await pad.reload()
    await wait(t=>room.pads[0]?.transport===t && connectedPads.has(0)&&phones[0]&&!phones[0].lost,transport)
    await leave(pad)
    await tilt(18)
    await wait(q=>Math.abs(phones[0].pad.input.steer-q)<.02,quick)
    await pad.locator('#gear').tap()
    await pad.locator('#sense').tap()
    await pad.locator('#sense').tap()
    await pad.getByText('Normal').waitFor()
    await pad.locator('#done').tap()
    console.log(transport,'Centre takes a new neutral, the sensitivity is kept across a reload')

    // ---- Right thumb: the stick's range ----
    box=await pad.locator('#stick').boundingBox()
    const cx=box.x+box.width/2,cy=box.y+box.height/2
    const thumb=(type,y,x=cx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:0,x,y}]})
    await tilt(0)
    await thumb('touchStart',cy)
    // The stick measures its reach when a thumb lands.
    const reach=await pad.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
    await pad.waitForTimeout(120)
    assert.deepEqual(await axesOf(),[0,0,0])
    const levels=[]
    for(const part of [.1,.3,.53,.75,.92,1.4]){
      await thumb('touchMove',cy-part*reach)
      await pad.waitForTimeout(120)
      levels.push((await axesOf())[0])
    }
    console.log(transport,'gas at 10, 30, 53, 75, 92 and 140 % of the reach',JSON.stringify(levels.map(v=>+v.toFixed(2))))
    assert.equal(levels[0],0)
    assert.ok(levels[1]>.1&&levels[1]<.3&&levels[2]>.4&&levels[2]<.6&&levels[3]>.7&&levels[3]<.9)
    assert.deepEqual(levels.slice(4),[1,1])
    await wait(()=>cars[0].throttle&&cars[0].v>5)
    // Half a stick is a slower cruise, not a slower start to the same speed.
    await thumb('touchMove',cy-.53*reach)
    await pad.waitForTimeout(2500)
    const cruise=await tv.evaluate(()=>cars[0].v)
    await thumb('touchMove',cy-reach)
    await wait(v=>cars[0].v>v+8,cruise)
    await thumb('touchMove',cy+.53*reach)
    await pad.waitForTimeout(120)
    const braking=await axesOf()
    assert.ok(braking[0]===0&&braking[1]>.4&&braking[1]<.6,'brake '+braking)
    assert.ok(await tv.evaluate(()=>cars[0].braking))
    // A thumb that wanders sideways means nothing while tilt steers.
    await thumb('touchMove',cy-reach,cx+.3*reach)
    await pad.waitForTimeout(120)
    assert.deepEqual(await axesOf(),[1,0,0])
    await thumb('touchEnd')
    await pad.waitForTimeout(120)
    assert.deepEqual(await axesOf(),[0,0,0])
    // A thumb that lands high in the zone already gives gas, low brakes.
    await thumb('touchStart',box.y+8)
    await wait(()=>padAxes[0][0]>.7)
    await thumb('touchEnd')
    await thumb('touchStart',box.y+box.height-8)
    await wait(()=>padAxes[0][1]>.7)
    await thumb('touchEnd')
    await wait(()=>padAxes[0][1]===0)
    console.log(transport,'the stick is analog both ways and rests where the thumb lands')

    // ---- Left thumb with tilt: drift, pop and a drink in one grip ----
    await tv.evaluate(()=>{ cars[0].item=1 })
    // The Drink button follows the game's look: the drink as a big picture
    // only while the host shows its own big pictures.
    const art=await tv.evaluate(()=>typeof bigDrinks!=='undefined'&&bigDrinks)
    await pad.waitForFunction(()=>document.querySelector('#icon').textContent!=='Drink')
    await pad.waitForTimeout(300)
    assert.deepEqual(await pad.evaluate(()=>[document.querySelector('#drink').classList.contains('art'),!document.querySelector('#can').hidden]),[art,art])
    assert.equal(await tv.evaluate(()=>JSON.parse(phones[0].last).art),art?1:undefined)
    const drift=await pad.locator('#drift').boundingBox(), drink=await pad.locator('#drink').boundingBox()
    const hands=points=>cdp.send('Input.dispatchTouchEvent',{type:points.length?'touchMove':'touchEnd',touchPoints:points})
    const gasThumb={id:0,x:cx,y:box.y+8}
    const onDrift={id:1,x:drift.x+drift.width/2,y:drift.y+drift.height/2}
    const onDrink={id:1,x:drink.x+drink.width/2,y:drink.y+drink.height/2}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasThumb]})
    await wait(()=>cars[0].v>20)
    // Drift is held with the phone level: nothing happens until it is tilted
    // into the bend, which is "hold drift, tap steer" for a wheel.
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasThumb,onDrift]})
    await wait(()=>phone[0]&16)
    await pad.waitForTimeout(250)
    assert.equal(await tv.evaluate(()=>cars[0].drift),0)
    await tilt(20)
    await wait(()=>cars[0].drift===1)
    await wait(()=>cars[0].pressure>=.38)
    await pad.getByText('%',{exact:false}).first().waitFor()
    await shot(pad,'drifting')
    // The thumb rolls from Drift onto Drink and back. The drift never lets go.
    const used=await tv.evaluate(()=>cars[0].item)
    await hands([gasThumb,onDrink])
    await wait(()=>cars[0].item===0)
    assert.ok(used>0&&await tv.evaluate(()=>cars[0].drift===1&&(phone[0]&16)>0))
    await hands([gasThumb,onDrift])
    await wait(()=>!(phone[0]&32))
    assert.equal(await tv.evaluate(()=>cars[0].drift),1)
    // Tilting back through level keeps the drift: only the thumb ends it.
    await tilt(0)
    await pad.waitForTimeout(200)
    assert.equal(await tv.evaluate(()=>cars[0].drift),1)
    const pops=await tv.evaluate(()=>cars[0].driftPops)
    // (The debugger's touch screen lifts all fingers at once.)
    await hands([])
    await wait(n=>cars[0].driftPops>n&&cars[0].boost>0,pops)
    await pad.waitForFunction(()=>rumbles.includes(55))
    // A swing to the other side: hold drift and tilt across for a quarter second.
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasThumb]})
    await wait(()=>cars[0].v>20&&!cars[0].boost)
    await tilt(-20)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasThumb,onDrift]})
    await wait(()=>cars[0].drift===-1)
    await tilt(20)
    await wait(()=>cars[0].drift===1)
    await hands([])
    await tilt(0)
    console.log(transport,'left thumb drifts, pops and throws while the phone steers and the right thumb holds gas')

    // ---- Latency: from the phone's sensor or glass to the host's input ----
    await tv.evaluate(()=>{
      window.padMarks=[]
      room.on('change',p=>padMarks.push([performance.timeOrigin+performance.now(),p.input.steer,p.input.drift,p.input.level]))
    })
    await pad.evaluate(()=>{
      window.touched=[]
      addEventListener('pointerdown',()=>touched.push(wall()),true)
    })
    const lag={tilt:[],drift:[],stick:[]}
    const median=list=>list.slice().sort((a,b)=>a-b)[list.length>>1]
    for(let i=0;i<15;i++){
      await tilt(0)
      await pad.waitForTimeout(90+i*7)
      await tv.evaluate(()=>{padMarks.length=0})
      await tilt(25)
      await wait(()=>padMarks.some(m=>m[1]>.3))
      lag.tilt.push(await tv.evaluate(()=>padMarks.find(m=>m[1]>.3)[0])-await pad.evaluate(()=>tiltAt))
    }
    await tilt(0)
    for(const [name,point,hit] of [['drift',onDrift,2],['stick',{id:0,x:cx,y:box.y+8},3]])for(let i=0;i<15;i++){
      await pad.waitForTimeout(90+i*7)
      await tv.evaluate(()=>{padMarks.length=0})
      await pad.evaluate(()=>{touched.length=0})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
      await wait(hit=>padMarks.some(m=>m[hit]),hit)
      lag[name].push(await tv.evaluate(hit=>padMarks.find(m=>m[hit])[0],hit)-await pad.evaluate(()=>touched[0]))
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    const report=Object.entries(lag).map(([name,list])=>name+' median '+median(list).toFixed(1)+' ms, worst '+Math.max(...list).toFixed(1))
    console.log(transport,'tilt pad to host:',report.join(' · '))
    for(const list of Object.values(lag))assert.ok(median(list)<60,'latency '+list)

    // ---- What the busiest driving costs against the limits ----
    // A wheel that never rests (a new angle 120 times a second) and a thumb
    // sliding up and down the stick, on and off the pedals, at the screen's rate.
    await pad.evaluate(()=>{
      clearInterval(window.sensor)
      window.sensor=setInterval(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',
        {alpha:0,beta:25*Math.sin(performance.now()/90),gamma:-55})),1000/120)
      frames.count=frames.bytes=0
      frames.since=performance.now()
    })
    for(let i=0;i<60;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[
        {id:0,x:cx,y:cy-reach*Math.sin(i/3)}]})
      await pad.waitForTimeout(16)
    }
    const cost=await pad.evaluate(()=>{
      const seconds=(performance.now()-frames.since)/1000
      return [frames.count/seconds,frames.bytes/frames.count]
    })
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await tilt(0)
    console.log(transport,'busiest driving sends '+cost[0].toFixed(0)+' frames a second of '+cost[1].toFixed(0)+' bytes (the server allows 150 a second of 128 bytes, the host 120)')
    assert.ok(cost[0]>40&&cost[0]<100,'frames '+cost)
    await wait(()=>padAxes[0].active&&padAxes[0][0]===0&&padAxes[0][3]===0&&!(phone[0]&16))

    // ---- A phone that sleeps and wakes ----
    await thumb('touchStart',box.y+8)
    await tilt(20)
    await wait(()=>padAxes[0][0]>.7&&padAxes[0][3]>.4)
    await pad.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
      Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await wait(()=>!connectedPads.has(0)&&!padAxes[0].active&&!phone[0]&&!cars[0].throttle)
    await wait(()=>cars[0].autopilot)
    await pad.evaluate(()=>{
      delete document.hidden
      delete document.visibilityState
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await wait(()=>connectedPads.has(0)&&!cars[0].autopilot)
    // The thumb was lifted while the phone slept. Nothing is held on waking.
    await thumb('touchEnd')
    await pad.waitForTimeout(200)
    await wait(()=>padAxes[0].active&&padAxes[0][3]>.4)
    assert.deepEqual((await axesOf()).slice(0,2),[0,0])
    assert.equal(await pad.locator('#number b').textContent(),'P1')
    await thumb('touchStart',box.y+8)
    await wait(()=>padAxes[0][0]>.7&&cars[0].throttle)
    await thumb('touchEnd')
    await tilt(0)
    console.log(transport,'a phone that sleeps goes neutral, the CPU takes over, and it wakes in its own seat')

    // ---- A steady hand is silent, a dead sensor leaves the stick alone to steer ----
    await tilt(20)
    await wait(()=>padAxes[0][3]>.4)
    await pad.evaluate(()=>steady(true))
    await pad.waitForTimeout(1500)
    assert.ok((await steerOf())>.4,'a steady hand keeps its lock')
    // Motion events without a reading prove nothing: the sensor is dead.
    await pad.evaluate(()=>steady('empty'))
    await wait(()=>phones[0].pad.input.steer===0)
    await pad.locator('#recentre').waitFor({state:'hidden'})
    await pad.getByText('Tilt went quiet').waitFor()
    await pad.evaluate(()=>steady(false))
    await thumb('touchStart',cy)
    await thumb('touchMove',cy-reach,cx-reach)
    await wait(()=>padAxes[0][2]===1&&padAxes[0][0]===1)
    // The sensor returns while the thumb steers, with the phone turned the
    // other way: the two are added, as if it had never been away.
    await tilt(20)
    await pad.locator('#recentre:enabled').waitFor()
    await wait(()=>padAxes[0][0]===1&&padAxes[0][2]>.35&&padAxes[0][2]<.6)
    await thumb('touchEnd')
    await wait(()=>padAxes[0][3]>.4&&padAxes[0][3]<.65&&padAxes[0][0]===0)
    await tilt(0)
    console.log(transport,'a steady hand keeps its lock, a dead sensor leaves the stick to steer alone, and the tilt is added again when it returns')

    // ---- Stale input: the stream stops, the stick must not stay down ----
    if(transport==='rtc'){
      await thumb('touchStart',box.y+8)
      await wait(()=>padAxes[0][0]>.7)
      await pad.evaluate(()=>{
        const send=RTCDataChannel.prototype.send
        RTCDataChannel.prototype.send=function(data){ if(this.label!=='input')return send.call(this,data) }
      })
      await wait(()=>room.pads[0].connected&&room.pads[0].age>350&&!padAxes[0].active&&!phone[0]&&!cars[0].throttle)
      console.log('input older than 350 ms releases gas and axes')
      await thumb('touchEnd')
    }

    await pad.close()
    // ---- The stick takes the steering: a whole joystick, under either thumb ----
    {
      const own=await page({width:844,height:390},{asks:'granted'})
      const touch=await own.context().newCDPSession(own)
      const hands=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await own.goto(url)
      await back()
      // The start card asks nothing: one button, and where the stick is.
      assert.deepEqual(await own.evaluate(()=>[...document.querySelectorAll('#gate button')].map(b=>b.id)),['go'])
      await own.locator('#how',{hasText:'under your right thumb'}).waitFor()
      await shot(own,'start-card-844x390')
      await leave(own)
      // Everybody is asked for the motion sensor, in the tap.
      assert.deepEqual(await own.evaluate(()=>[asked,fullscreens]),[[['motion',true],['orientation',true]],1])
      // The sensor answers, the phone is held level, and the stick alone steers.
      await own.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
      await own.locator('#recentre:enabled').waitFor()
      await wait(()=>padAxes[0].active&&padAxes[0][3]===0&&padAxes[0][2]===0)
      const joystick=async(mirrored,picture)=>{
        const stick=await own.locator('#stick').boundingBox(),drift=await own.locator('#drift').boundingBox(),drink=await own.locator('#drink').boundingBox()
        assert.ok(mirrored?stick.x+stick.width<drift.x:drift.x+drift.width<stick.x,'stick '+(mirrored?'left':'right'))
        assert.ok(Math.abs(drink.x-drift.x)<1&&drink.y<drift.y)
        const x=stick.x+stick.width/2,y=stick.y+stick.height/2
        const finger={id:1,x:drift.x+drift.width/2,y:drift.y+drift.height/2}
        await hands('touchStart',[{id:0,x,y}])
        const reach=await own.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
        const thumb=(dx,dy)=>({id:0,x:x+dx*reach,y:y+dy*reach})
        // A whole joystick: full gas and full lock in the corner, and
        // straight ahead with the thumb straight up.
        await hands('touchMove',[thumb(-1,-1)])
        await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][2]===1)
        assert.ok(await own.locator('#recentre').isVisible())
        await hands('touchMove',[thumb(0,-1)])
        await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][2]===0&&padAxes[0][3]===0)
        // Analog on both axes at once.
        await hands('touchMove',[thumb(.6,-.53)])
        await wait(()=>[0,3].every(i=>padAxes[0][i]>.4&&padAxes[0][i]<.6))
        // Full gas with full lock in either corner, full brake with full lock below.
        await hands('touchMove',[thumb(-1,-1)])
        await wait(()=>padAxes[0][0]===1&&padAxes[0][2]===1)
        await hands('touchMove',[thumb(1,-1)])
        await wait(()=>padAxes[0][0]===1&&padAxes[0][3]===1)
        await hands('touchMove',[thumb(1,1)])
        await wait(()=>padAxes[0][1]===1&&padAxes[0][3]===1&&padAxes[0][0]===0)
        // Drift as with tilt: hold Drift with the other thumb, push the stick into the bend.
        await hands('touchMove',[thumb(0,-1)])
        await wait(()=>padAxes[0][3]===0&&cars[0].v>20)
        await hands('touchStart',[thumb(0,-1),finger])
        await wait(()=>phone[0]&16)
        await own.waitForTimeout(250)
        assert.equal(await tv.evaluate(()=>cars[0].drift),0)
        await hands('touchMove',[thumb(.8,-1),finger])
        await wait(()=>cars[0].drift===1&&padAxes[0][0]===1)
        await wait(()=>cars[0].pressure>=.38)
        await shot(own,picture)
        // The stick crosses over and the drift swings with it.
        await hands('touchMove',[thumb(-1,-1),finger])
        await wait(()=>cars[0].drift===-1)
        await hands('touchEnd',[])
        await wait(()=>!phone[0]&&!padAxes[0][0]&&!padAxes[0][2])
      }
      await joystick(false,'stick-mode-844x390')
      // The full-lock drift can leave a wall hit active. Rumble fires on the
      // rising edge, so publish neutral and the new knock in one host turn.
      await own.evaluate(()=>{ rumbles.length=0 })
      await wait(()=>{
        const p=cars[0],entry=phones[0]
        if(!fresh(entry?.pad)||entry.hits!==p.hitCount)return false
        p.spin=p.wall=p.bump=0
        publishPhones()
        p.bump=.33
        publishPhones()
        return true
      })
      await own.waitForFunction(()=>rumbles.includes(120))
      // What the phone is told of a hit and a pop. The host publishes fifteen
      // times a second, so the two often fall in one message, and a message
      // may be refused when too many go out at once. The kart is stood still
      // in the middle of the road first, so that nothing else happens to it;
      // should a rival knock it all the same, that is one more 120, and the
      // checks below count around it.
      const told=async({hit,pop,refuse,pause,silent,again},ms=400)=>{
        // (Taking the kart off the rail lets a pop go that the rail held
        // back: that one is over, and told of, before anything is counted.)
        await tv.evaluate(()=>{ window.stoodStill=()=>{
          const p=cars[0],entry=phones[0]
          p.v=p.vx=p.x=p.spin=p.wall=p.bump=0
          return state==='playing'&&fresh(entry?.pad)&&p.kick===0&&!entry.hit&&entry.pops===p.pops&&
            !(performance.now()<entry.popUntil||performance.now()<entry.scoreUntil)
        } })
        await wait(()=>stoodStill())
        await own.waitForTimeout(150)
        await own.evaluate(()=>{ rumbles.length=0 })
        await wait(({hit,pop,refuse,pause,silent,again})=>{
          if(!stoodStill())return false
          const p=cars[0],entry=phones[0],pad=entry.pad
          const send=pad.send.bind(pad)
          let refused=0
          window.unrefuse=()=>{ pad.send=send }
          // Refused so many times, or for half a second.
          const until=performance.now()+500
          if(refuse)pad.send=event=>(refuse==='long'?performance.now()<until:refused++<refuse)?false:send(event)
          if(hit==='score')p.hitCount++
          else if(hit)p.bump=.33
          if(pop){ p.pops++; p.kick=.33 }
          if(silent!=='brief')publishPhones()
          if(silent){
            // A missed publication, or a pause and resume, all in this turn.
            const age=Object.getOwnPropertyDescriptor(pad,'age')
            Object.defineProperty(pad,'age',{get:()=>1e9,configurable:true})
            if(silent==='brief')publishPhones()
            else{
              show('paused')
              publishPhones()
              show('playing')
              publishPhones()
            }
            Object.defineProperty(pad,'age',age)
            if(silent==='new hit'){
              // Only the first input sees the old impact end. Another
              // knock comes before the next publication, 67 ms later.
              p.bump=0
              readPhone(0)
              p.bump=.33
              publishPhones()
            }
          }
          if(pause)show('paused')
          // Another pop so much later.
          if(again)setTimeout(()=>{ p.pops++; p.kick=.33 },again)
          return true
        },{hit,pop,refuse,pause,silent,again})
        await own.waitForTimeout(ms)
        await tv.evaluate(()=>unrefuse())
        return own.evaluate(()=>rumbles.join())
      }
      const ticks=list=>list.split(',').filter(n=>n==='55').length
      // Both in one message: the hit's rumble, and the pop's tick in the next.
      let felt=await told({hit:true,pop:true})
      assert.ok(felt.startsWith('120,55')&&ticks(felt)===1,'a pop in the same message as the start of a hit: '+felt)
      // A message that was refused: the tick, or the rumble, goes in the next.
      felt=await told({pop:true,refuse:1})
      assert.equal(ticks(felt),1,'a pop whose message was refused: '+felt)
      felt=await told({hit:true,refuse:1})
      assert.ok(felt.startsWith('120')&&!ticks(felt),'a hit whose message was refused: '+felt)
      // Landing a drink has no impact timer on the thrower. Keep rivals
      // from bumping this kart while counting the thrower's rumbles.
      await tv.evaluate(()=>{ cars[0].stuck=3 })
      felt=await told({hit:'score',silent:'brief'},200)
      assert.equal(felt,'120','a drink landed during a brief silence: '+felt)
      felt=await told({hit:'score',refuse:1},200)
      assert.equal(felt,'120','a drink landed when the message was refused: '+felt)
      // Refused for half a second: a rumble that late tells nothing. The kart
      // is stopped in time meanwhile, as by a Still Soda, so that the race's
      // own timers stand still and only the clock on the wall runs.
      await tv.evaluate(()=>{ cars[0].stuck=3 })
      felt=await told({hit:true,refuse:'long'},900)
      assert.deepEqual([felt,await tv.evaluate(()=>cars[0].bump>0)],['',true],'a frozen hit whose message was refused: '+felt)
      await tv.evaluate(()=>{ cars[0].stuck=3 })
      felt=await told({pop:true,refuse:'long'},900)
      assert.deepEqual([ticks(felt),await tv.evaluate(()=>cars[0].kick>0)],[0,true],'a pop that could not be told of for half a second: '+felt)
      await tv.evaluate(()=>{ cars[0].stuck=0 })
      // The limit runs from each pop: one that comes 300 ms after a pop that
      // could not be told of, while messages are still refused, gets its tick.
      felt=await told({pop:true,refuse:'long',again:300},900)
      assert.equal(ticks(felt),1,'a pop after one that could not be told of: '+felt)
      // And from when the pop came, not from when the phone was last heard
      // from: silent for 600 ms, then a pop as it is back.
      await wait(()=>stoodStill())
      await own.waitForTimeout(150)
      await own.evaluate(()=>{ rumbles.length=0 })
      await tv.evaluate(()=>{
        const pad=phones[0].pad
        window.ageWas=Object.getOwnPropertyDescriptor(pad,'age')
        Object.defineProperty(pad,'age',{get:()=>1e9,configurable:true})
      })
      await own.waitForTimeout(600)
      await tv.evaluate(()=>{
        const p=cars[0]
        Object.defineProperty(phones[0].pad,'age',ageWas)
        p.pops++
        p.kick=.33
        publishPhones()
      })
      await own.waitForTimeout(300)
      felt=await own.evaluate(()=>rumbles.join())
      assert.equal(ticks(felt),1,'a pop as a phone is heard from again: '+felt)
      // The race is paused in the very turn: nothing is owed when it goes on.
      felt=await told({hit:true,pop:true,pause:true})
      await tv.evaluate(()=>show('playing'))
      await wait(()=>state==='playing')
      await own.waitForTimeout(400)
      felt=await own.evaluate(()=>rumbles.join())
      assert.ok(felt.startsWith('120')&&!ticks(felt),'a pop and a hit as the race was paused: '+felt)
      // A phone that was not heard from through a pause: what it was owed
      // before is not told after. The hit's message was refused, so nothing
      // at all is felt; looked at soon, before a rival can come by.
      felt=await told({hit:true,pop:true,refuse:1,silent:true},150)
      assert.equal(felt,'','a hit and a pop owed to a phone that was silent through a pause: '+felt)
      felt=await told({hit:true,pop:true,refuse:1,silent:'new hit'},150)
      assert.equal(felt,'120','only the new hit on return from a silent pause: '+felt)
      // A second tap right after ☰ lands on the sheet: it neither presses the
      // setting that appeared under the finger nor the Drink button beneath.
      const downAt=box=>hands('touchStart',[{id:0,x:box.x+box.width/2,y:box.y+box.height/2}])
      const settings=()=>own.evaluate(()=>[...document.querySelectorAll('#sheet span')].map(s=>s.textContent).join())
      await tv.evaluate(()=>{ window.pressed=[0,0]; room.on('change',p=>{ if(p.input.item)pressed[0]++; if(p.input.drift)pressed[1]++ }) })
      // Everything a setting pressed by mistake would change.
      const kept=()=>own.evaluate(()=>JSON.stringify([[...document.querySelectorAll('#sheet span')].map(s=>s.textContent),
        ['grip-side','grip-sense','padSound'].map(key=>localStorage.getItem(key)),asked.length,fullscreens,locks.length,
        document.body.className]))
      const quickTaps=async()=>{
        await tv.evaluate(()=>{ cars[0].item=1; pressed=[0,0] })
        const gear=await own.locator('#gear').boundingBox(),set=await settings()
        // Where the settings that can be pressed will lie.
        await own.locator('#gear').tap()
        await own.waitForTimeout(450)
        const lie=await own.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(b=>b.offsetWidth&&!b.disabled).map(b=>{
          const r=b.getBoundingClientRect()
          return [b.id,r.left,r.top,r.right,r.bottom]
        }))
        await own.locator('#done').tap()
        const before=await kept(),tried=[]
        // Judge only the start. Cancel a late touch on a busy machine, but let
        // an early one go all the way through to the browser's own click, even
        // if the buttons have woken up in the meantime.
        await own.evaluate(()=>{
          if(window.tapDelay!==undefined)return
          window.tapDelay=null
          const sheet=document.querySelector('#sheet')
          let opened=0
          new MutationObserver(()=>{
            if(!sheet.hidden){ opened=performance.now(); tapDelay=null }
          }).observe(sheet,{attributes:true,attributeFilter:['hidden']})
          addEventListener('pointerdown',()=>{
            if(!sheet.hidden)tapDelay=performance.now()-opened
          },true)
        })
        // Every such setting, tapped where it lies over Drink, Drift or the stick.
        for(const id of ['#drink','#drift','#stick']){
          const box=await own.locator(id).boundingBox()
          const spots=lie.map(([name,l,t,r,b])=>[name,Math.max(l,box.x),Math.max(t,box.y),Math.min(r,box.x+box.width),Math.min(b,box.y+box.height)])
            .filter(([,l,t,r,b])=>r-l>24&&b-t>24)
          assert.ok(spots.length,'no setting lies over '+id)
          for(const [name,l,t,r,b] of spots)for(const held of [false,true]){
            const under={x:(l+r)/2,y:(t+b)/2,width:0,height:0}
            for(let tries=0;;tries++){
              await downAt(gear)
              await hands('touchEnd',[])
              await own.waitForTimeout(60)
              await downAt(under)
              const delay=await own.evaluate(()=>tapDelay)
              assert.notEqual(delay,null,'no second press on the open sheet')
              if(delay<=347)break
              await hands('touchCancel',[])
              assert.ok(tries<5,'the second tap came '+Math.round(delay)+' ms after the sheet opened, six times over')
              await own.locator('#done').tap()
            }
            if(held)await own.waitForTimeout(370)
            await hands('touchEnd',[])
            if(!held)await own.waitForTimeout(370)
            assert.ok(await own.locator('#sheet').isVisible(),'the tap on '+name+' over '+id+' closed or left the sheet')
            // That setting does lie there, can be pressed, and was not.
            assert.equal(await own.evaluate(([x,y])=>document.elementFromPoint(x,y).closest('#sheet button:enabled')?.id,[under.x,under.y]),name)
            assert.equal(await settings(),set)
            await own.locator('#done').tap()
            assert.equal(await kept(),before,(held?'a held press':'a tap')+' on '+name+' over '+id+' changed something')
            tried.push(name)
          }
        }
        assert.deepEqual(await tv.evaluate(()=>[cars[0].item,pressed,phone[0]]),[1,[0,0],0])
        return [...new Set(tried)].sort().join()
      }
      // With the stick on either side, every setting that lies under a control gets its turn. The
      // top row, Tilt and the thumb, lies above them since the settings have a third row, for the name.
      assert.equal(await quickTaps(),'done,full,rename,volume')
      await own.locator('#gear').tap()
      // Fullscreen still works on a deliberate tap after the guard.
      const filled=await own.evaluate(()=>fullscreens)
      await own.waitForFunction(()=>!document.querySelector('#full').inert)
      await own.locator('#full').tap()
      assert.equal(await own.evaluate(()=>fullscreens),filled+1)
      // The other hand: the same pad mirrored, from the settings.
      await own.locator('#side',{hasText:'Right thumb'}).waitFor()
      await own.setViewportSize({width:568,height:320})
      assert.deepEqual(await own.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width&&(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth||r.height<44)
      }).map(el=>el.id)),[],'settings at 568×320')
      await shot(own,'settings-568x320')
      await own.setViewportSize({width:844,height:390})
      await own.waitForTimeout(400)
      await own.locator('#side').tap()
      await own.locator('#side',{hasText:'Left thumb'}).waitFor()
      await own.locator('#done').tap()
      await joystick(true,'mirrored-stick-844x390')
      assert.equal(await quickTaps(),'done,full,rename,volume')
      for(const [width,height] of [[844,390],[740,360],[568,320]]){
        await own.setViewportSize({width,height})
        const clipped=await own.evaluate(()=>[...document.querySelectorAll('button,#stick,#number,#place,#title')].filter(el=>{
          const r=el.getBoundingClientRect()
          if(!r.width||getComputedStyle(el).visibility==='hidden')return false
          return r.top<0||r.bottom>innerHeight||r.left<18||r.right>innerWidth-18||(el.matches('button,#stick')&&(r.width<44||r.height<44))
        }).map(el=>el.id||el.textContent))
        assert.deepEqual(clipped,[],'mirrored '+width+'×'+height)
        await shot(own,'mirrored-'+width+'x'+height)
      }
      await own.setViewportSize({width:844,height:390})
      // The phone remembers the thumb.
      await own.reload()
      await back()
      await own.locator('#how',{hasText:'under your left thumb'}).waitFor()
      await shot(own,'start-card-mirrored')
      await leave(own)
      assert.deepEqual(await own.evaluate(()=>asked),[['motion',true],['orientation',true]])
      // Tilting with the stick under the left thumb.
      await own.evaluate(({beta,gamma})=>hold(beta,gamma),pose(20))
      await own.locator('#recentre:enabled').waitFor()
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.4&&padAxes[0][3]<.65)
      const stick=await own.locator('#stick').boundingBox(),drift=await own.locator('#drift').boundingBox()
      assert.ok(stick.x+stick.width<drift.x)
      // The page is new to this race: its first grip takes the pose as the
      // neutral, and the phone steers from there.
      await hands('touchStart',[{id:0,x:stick.x+stick.width/2,y:stick.y+8}])
      await wait(()=>padAxes[0][0]>.7&&padAxes[0][3]===0)
      await own.evaluate(({beta,gamma})=>hold(beta,gamma),pose(40))
      await wait(()=>padAxes[0][0]>.7&&padAxes[0][3]>.4&&padAxes[0][3]<.65)
      await shot(own,'mirrored-tilt-844x390')
      await hands('touchEnd',[])
      await own.evaluate(()=>localStorage.removeItem('grip-side'))
      await own.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'the start card asks nothing; the stick is a whole joystick under either thumb, tilting adds to it, and the thumb is remembered')
    }

    // ---- A phone locked upright comes back to a running race ----
    {
      const locked=await page({width:390,height:844},{asks:'granted'})
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      const lie=(wheel,side,lean=35)=>locked.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel,lean,side))
      const turned=side=>locked.waitForFunction(s=>document.body.classList.contains('sideways')&&document.body.classList.contains('counter')===(s<0),side)
      await tv.evaluate(()=>{
        window.peak=window.low=window.high=0
        room.on('change',p=>{ peak=Math.max(peak,Math.abs(p.input.steer)); low=Math.min(low,p.input.steer); high=Math.max(high,p.input.steer) })
      })
      for(const side of [1,-1]){
        await locked.goto(url)
        await locked.reload()
        await back()
        await locked.evaluate(()=>{ window.screenAngle=0 })
        await tv.evaluate(()=>{ peak=0 })
        // The phone already lies level on its side at the tap on Start. Until
        // the page has turned, the turn card covers the controls, and in the
        // upright picture that pose is full lock: none of it may be driven.
        await leave(locked)
        await lie(0,side)
        await locked.waitForTimeout(350)
        assert.ok(await locked.locator('#turn').isVisible())
        await turned(side)
        await locked.waitForTimeout(250)
        assert.equal(await tv.evaluate(()=>peak),0,'steering sent before the page had turned, side '+side)
        await lie(20,side)
        await wait(()=>padAxes[0].active&&padAxes[0][3]>.3)
        await lie(0,side)
        await wait(()=>padAxes[0][3]===0)
        if(side>0){
          // In a race a hard turn of the phone is never "put upright", settings open or not.
          await locked.locator('#gear').tap()
          await lie(70,side,12)
          await locked.waitForTimeout(1200)
          assert.ok(await locked.evaluate(()=>document.body.classList.contains('sideways'))&&await locked.locator('#turn').isHidden())
          await lie(0,side)
          await locked.locator('#done').tap()
        }
      }
      // A phone at rest says where it lies once and then nothing more. The
      // page turns from that one sample, and the tilt it showed steers as
      // soon as the page has turned, without waiting for another.
      const once=(wheel,side)=>locked.evaluate(({beta,gamma})=>{
        steady(true)
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
      },pose(wheel,35,side))
      await locked.reload()
      await back()
      await locked.evaluate(()=>{ window.screenAngle=0 })
      await tv.evaluate(()=>{ peak=0 })
      await leave(locked)
      await once(27,-1)
      assert.equal(await tv.evaluate(()=>peak),0)
      await turned(-1)
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.6&&padAxes[0][3]<.9)
      // The lock is taken off and the system turns the screen itself, under
      // a phone that does not move. It tells of that in steps: the screen's
      // angle, its type and the page's shape, in any order and any time
      // apart. Between them they disagree, and nothing of that may steer.
      // While the screen and the page disagree about the shape, the tilt
      // says nothing for as long as it lasts, here a second and a half.
      // Where only the angle is odd, with a type and a page that agree,
      // nothing but time can tell a turn from a device that is built that
      // way: that is believed after a second (see the next block but
      // three), so those steps come half a second apart here. The same pose is the
      // same steering once they agree.
      {
        const lying=await steerOf()
        const pin=type=>locked.evaluate(type=>{ window.screenType=type||undefined },type)
        const angle=(to,type)=>locked.evaluate(([to,type])=>{ window.screenAngle=to; window.screenType=type||undefined; dispatchEvent(new Event('orientationchange')) },[to,type])
        const shape=()=>locked.setViewportSize({width:844,height:390})
        const orders={
          'the screen first':[()=>angle(270,'landscape-primary'),async()=>{ await shape(); await pin() }],
          'the page first':[async()=>{ await pin('portrait-primary'); await shape() },()=>angle(270)],
          'the angle alone first':[()=>angle(270,'portrait-primary'),async()=>{ await shape(); await pin() },300],
          'the angle last':[shape,()=>angle(270),300],
          // No event tells of the last step here: the pad finds out by looking.
          'the angle last and without a word':[shape,()=>locked.evaluate(()=>{ window.screenAngle=270 }),300],
          // Nor of the first step here.
          'the screen first and without a word':[()=>locked.evaluate(()=>{ window.screenAngle=270; window.screenType='landscape-primary' }),async()=>{ await shape(); await pin() }],
          // On its way the page is square for a while, which counts as upright.
          'through a square page':[async()=>{ await angle(270,'landscape-primary'); await locked.setViewportSize({width:390,height:390}) },async()=>{ await shape(); await pin() }]
        }
        for(const [order,[first,second,between=1500]] of Object.entries(orders)){
          await tv.evaluate(()=>{ low=high=0 })
          await first()
          // Also a change that nobody tells of is seen at once.
          await locked.waitForTimeout(250)
          assert.equal(await steerOf(),0,'steering a quarter of a second into the turn, '+order)
          // A phone that is being turned keeps talking meanwhile.
          await locked.evaluate(({beta,gamma})=>{ dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma})) },pose(27,35,-1))
          await locked.waitForTimeout(between)
          assert.equal(await steerOf(),0,'steering between the steps, '+order)
          await second()
          await wait(lying=>Math.abs(phones[0].pad.input.steer-lying)<.02,lying).catch(async()=>{
            throw Error('after the turn, '+order+': steering '+await steerOf()+', lying '+lying+', the page '+JSON.stringify(await locked.evaluate(()=>[innerWidth,innerHeight,screen.orientation.angle,screen.orientation.type,document.body.className,document.querySelector('#recentre').disabled,document.querySelector('#toast').hidden?'':document.querySelector('#toast').textContent])))
          })
          await locked.waitForTimeout(300)
          assert.ok(await locked.evaluate(()=>!document.body.classList.contains('sideways')))
          const [low,high]=await tv.evaluate(()=>[low,high])
          assert.ok(low===0&&Math.abs(high-lying)<.02,'the system turned the screen, '+order+': steering went from '+low+' to '+high+', lying '+lying)
          // The lock goes on again: the screen is upright and the page turns itself, as before.
          await tv.evaluate(()=>{ low=high=0 })
          await locked.evaluate(()=>{ window.screenAngle=0 })
          await locked.setViewportSize({width:390,height:844})
          await turned(-1)
          await wait(lying=>Math.abs(phones[0].pad.input.steer-lying)<.02,lying)
          assert.equal(await tv.evaluate(()=>low),0,'the screen went upright again, '+order)
        }
      }
      await locked.evaluate(()=>steady(false))
      await locked.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a phone locked upright drives nothing before its page has turned; a phone lying still turns it and then steers by the tilt it showed')
    }

    // ---- A square screen is upright too ----
    // The styles call a square upright and lay the turn card over the pad.
    // So must the page: nothing is driven behind the card, and the card
    // can be left, by gravity and by its own button.
    {
      const square=await page({width:390,height:390},{asks:'granted'})
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await square.goto(url)
      await back()
      await square.evaluate(()=>{ window.screenAngle=0 })
      await tv.evaluate(()=>{ peak=0 })
      await leave(square)
      // Held upright and turned like a wheel: full lock in that picture.
      await square.evaluate(()=>hold(80,30))
      await square.locator('#turn').waitFor()
      await square.waitForTimeout(500)
      assert.ok(await square.locator('#turn').isVisible()&&await square.evaluate(()=>!document.body.classList.contains('sideways')))
      assert.equal(await tv.evaluate(()=>peak),0,'steering sent behind the turn card of a square screen')
      // Laid on its side, the picture turns and the tilt steers.
      await square.evaluate(({beta,gamma})=>hold(beta,gamma),pose(20,35,1))
      await square.waitForFunction(()=>document.body.classList.contains('sideways'))
      assert.ok(await square.locator('#turn').isHidden())
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.3)
      await square.evaluate(()=>steady(false))
      await square.close()
      // Without a sensor the card's own button turns the picture.
      const bare=await page({width:390,height:390},{sensor:false})
      await bare.goto(url)
      await back()
      assert.ok(await bare.evaluate(()=>!('DeviceOrientationEvent' in window)))
      await leave(bare)
      await bare.locator('#turn').waitFor()
      await bare.locator('#upright').tap()
      await bare.waitForFunction(()=>document.body.classList.contains('sideways'))
      assert.ok(await bare.locator('#turn').isHidden()&&await bare.locator('#stick').isVisible())
      await bare.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a square screen drives nothing behind its turn card, and gravity or the button turns the picture')
    }

    // ---- Tilt and stick both steer: the one plus the other ----
    // Measured as the big screen receives it, in a running race.
    {
      const mix=await page({width:844,height:390},{asks:'granted'})
      const touch=await mix.context().newCDPSession(mix)
      await mix.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      // A phone that drove an earlier version may have this in its storage. Nothing reads it.
      await mix.evaluate(()=>localStorage.setItem('grip-steer','stick'))
      await mix.reload()
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(mix)
      let lies=0
      const lie=wheel=>{ lies=wheel; return mix.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel)) }
      // The phone turns from one pose to another in so many milliseconds.
      const turnTo=async(wheel,ms)=>{
        const n=Math.max(1,Math.round(ms/16))
        await mix.evaluate(async([poses,ms])=>{
          clearInterval(sensor)
          const began=performance.now()
          for(const [i,{beta,gamma}] of poses.entries()){
            dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
            await new Promise(done=>setTimeout(done,Math.max(0,began+(i+1)*ms/poses.length-performance.now())))
          }
          hold(poses.at(-1).beta,poses.at(-1).gamma)
        },[Array.from({length:n},(_,i)=>pose(lies+(wheel-lies)*(i+1)/n)),ms])
        lies=wheel
      }
      // One reading of the sensor and nothing after it, as from a phone at rest.
      const word=wheel=>{ lies=wheel; return mix.evaluate(({beta,gamma})=>{ dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma})) },pose(wheel)) }
      await believed(mix)
      await lie(0)
      await mix.locator('#recentre:enabled').waitFor()
      const box=await mix.locator('#stick').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
      const land=()=>touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,x,y}]})
      await land()
      const reach=await mix.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
      const thumb=(dx,dy=-1)=>touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:0,x:x+dx*reach,y:y+dy*reach}]})
      const lift=()=>touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      const two=v=>+v.toFixed(2)
      const near=(value,want,slack=.04)=>Math.abs(value-want)<=slack
      const clamp=v=>Math.max(-1,Math.min(1,v))
      // What is steered once something has been done and held.
      const held=async(act,ms=300)=>{ await act(); await mix.waitForTimeout(ms); return two(await steerOf()) }
      // Every value of the steering that arrives while something is done,
      // in order, after the one it started from. A frame that only repeats
      // what was steered before is left out.
      await tv.evaluate(()=>{ window.trace=[]; room.on('change',p=>{ if(p===phones[0]?.pad)trace.push(+p.input.steer.toFixed(3)) }) })
      const values=async(act,ms=300)=>{
        const from=await tv.evaluate(()=>{ trace.length=0; return +phones[0].pad.input.steer.toFixed(3) })
        await act()
        await mix.waitForTimeout(ms)
        const seen=await tv.evaluate(()=>trace.slice())
        return [from,...seen].filter((value,i,all)=>!i||value!==all[i-1])
      }
      const largestStep=v=>Math.max(0,...v.slice(1).map((value,i)=>Math.abs(value-v[i])))
      const rising=v=>v.every((value,i)=>!i||value>=v[i-1]-.002)
      // The stick sideways as grip.js reads it: dead to 30 % of the reach, full at 90 %.
      const push=part=>Math.abs(part)<=.3?0:Math.sign(part)*Math.min(1,(Math.abs(part)-.3)/.6)
      const centre=async()=>{ await lift(); await mix.locator('#recentre').tap(); await land(); await thumb(0,0) }
      // The square gate is there from the start, and no line says who steers.
      assert.deepEqual(await mix.evaluate(()=>{
        const gate=getComputedStyle(document.querySelector('#stick b'))
        return [Math.abs(parseFloat(gate.width)-parseFloat(gate.height))<1,document.querySelector('#hint')]
      }),[true,null])

      // This phone has "the stick steers" in its storage, from an older
      // version. It is not read: the tilt steers. Nothing writes that word
      // either, whatever is done below.
      await lie(20)
      await wait(()=>phones[0].pad.input.steer>.4)
      await lie(0)
      await wait(()=>phones[0].pad.input.steer===0)
      await mix.evaluate(()=>localStorage.setItem('grip-steer','kept'))

      // 1. A driver who tilts, at full gas, with a thumb that wanders sideways.
      await thumb(0)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      const wander=[]
      for(const part of [.15,.3,.45,.6,.75,.9,-.3,-.6])wander.push([part*100,await held(()=>thumb(part))])
      console.log(transport,'tilt driver, phone level, full gas, thumb sideways [% of reach, steering]',JSON.stringify(wander))
      for(const [part,steer] of wander)assert.ok(near(steer,push(part/100)),'thumb '+part+' % sideways steered '+steer)
      assert.deepEqual(wander.filter(w=>Math.abs(w[0])<=30).map(w=>w[1]),[0,0,0],'the dead middle')
      assert.equal(wander[5][1],1)
      // In a bend the phone is turned 20°, and the thumb pushes with it or against it.
      await thumb(0)
      await lie(20)
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.4)
      await mix.waitForTimeout(300)
      const bend=two(await steerOf()),strained=[]
      for(const part of [-.3,-.45,-.6,-.9,.45,.9])strained.push([part*100,await held(()=>thumb(part))])
      console.log(transport,'tilt driver, phone turned 20° (steering '+bend+'), full gas, thumb sideways [% of reach, steering]',JSON.stringify(strained))
      for(const [part,steer] of strained)assert.ok(near(steer,clamp(bend+push(part/100))),'thumb '+part+' % sideways in a bend steered '+steer)
      assert.equal(strained[0][1],bend,'a thumb inside the dead middle changes nothing in a bend')

      // 2. A driver who steers with the stick, and the way the phone is held.
      // The thumb rests on the stick and gives no gas, so the race lasts.
      await thumb(0,0)
      await lie(0)
      await wait(()=>phones[0].pad.input.steer===0)
      const askew=[]
      for(const wheel of [4,10,20,25,30,-20,0])askew.push([wheel,await held(()=>turnTo(wheel,600),500)])
      const tilted=wheel=>askew.find(a=>a[0]===wheel)[1]
      console.log(transport,'stick driver, thumb resting on the stick, the phone held askew after the race began [degrees, steering]',JSON.stringify(askew))
      assert.ok(tilted(4)===0&&tilted(0)===0&&tilted(10)>.1&&tilted(10)<.3&&tilted(20)>.45&&tilted(20)<.62&&tilted(25)>tilted(20)&&tilted(30)>.8,'askew '+JSON.stringify(askew))
      assert.ok(near(tilted(-20),-tilted(20),.02))
      // Centre makes the pose the phone is held in the neutral: nothing is
      // added there, and the stick steers exactly as with the phone level.
      const parts=[.45,.6,.9],level=[],centred=[]
      for(const part of parts)level.push(await held(()=>thumb(part,0),250))
      await thumb(0,0)
      await turnTo(20,600)
      await centre()
      await wait(()=>phones[0].pad.input.steer===0)
      for(const part of parts)centred.push(await held(()=>thumb(part,0),250))
      await thumb(0,0)
      console.log(transport,'stick driver, phone held 20° askew and Centre pressed: the stick [% of reach, steering]',JSON.stringify(parts.map((part,i)=>[part*100,centred[i]])))
      assert.deepEqual(centred,level)
      assert.ok(near(level[0],.25)&&near(level[1],.5)&&level[2]===1)
      // Further over than 25° Centre goes as far as a neutral can, and a pull is left.
      await turnTo(40,600)
      await centre()
      await mix.getByText('Too far over · hold the phone more level').waitFor()
      assert.ok(await clearOfCentre(mix),'the message hides Centre')
      await shot(mix,'too-far-over-844x390')
      await mix.waitForTimeout(300)
      const pull=two(await steerOf())
      console.log(transport,'stick driver, phone held 40° askew and Centre pressed: steering left',pull)
      assert.ok(pull>.25&&pull<.5,'pull at 40° '+pull)
      await turnTo(0,600)
      await centre()
      await wait(()=>phones[0].pad.input.steer===0)
      // Leaning into the bend the thumb steers adds to it, and straightening up takes it away again.
      const alone=await held(()=>thumb(.6,0))
      const leant=await held(()=>turnTo(25,300),500)
      const straight=await held(()=>turnTo(0,300),500)
      console.log(transport,'stick driver, thumb 60 % sideways (steering '+alone+'), leans the phone 25° into the bend and back [leant, straight again]',JSON.stringify([leant,straight]))
      assert.ok(near(leant,clamp(alone+tilted(25)))&&straight===alone,'leant '+leant+' straight '+straight)
      // Against each other they cancel.
      const cancelled=await held(async()=>{ await thumb(-.6,0); await lie(20) },500)
      console.log(transport,'the phone turned 20° one way and the thumb 60 % the other: steering',cancelled)
      assert.ok(near(cancelled,tilted(20)+push(-.6)),'cancelled '+cancelled)

      // 3. Nothing takes over, so nothing jumps. The thumb goes from rim
      // to rim against a turned phone, and the phone from one side to the
      // other against a thumb: the steering follows in small steps and
      // never turns back.
      await thumb(-1,0)
      await mix.waitForTimeout(300)
      const swept=await values(async()=>{ for(let i=-19;i<=20;i++){ await thumb(i/20,0); await mix.waitForTimeout(12) } })
      assert.ok(swept.length>12&&rising(swept)&&largestStep(swept)<.4&&near(swept[0],tilted(20)-1)&&swept.at(-1)===1,'thumb swept from rim to rim: '+swept)
      await thumb(.6,0)
      await turnTo(-40,400)
      await mix.waitForTimeout(300)
      const rolled=await values(()=>turnTo(40,600))
      assert.ok(rolled.length>12&&rising(rolled)&&largestStep(rolled)<.4&&near(rolled[0],push(.6)-1)&&rolled.at(-1)===1,'phone rolled from side to side: '+rolled)
      console.log(transport,'largest step of the steering between two frames: thumb swept rim to rim in 0.7 s',two(largestStep(swept)),'· phone rolled 80° in 0.6 s',two(largestStep(rolled)))
      // The thumb flicks from one rim to the other between two frames: that is where it steers.
      await lie(0)
      await thumb(1,0)
      await wait(()=>phones[0].pad.input.steer===1)
      const flicked=await values(()=>thumb(-1,0))
      assert.deepEqual(flicked,[1,-1])
      await thumb(0,0)
      // The stick rests under the thumb wherever it lands sideways, also
      // at the very edge of its zone: landing steers nothing, and the
      // push is counted from there.
      await lift()
      const edge=box.x+box.width-6
      const landed=await values(()=>touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,x:edge,y}]}))
      const pulled=await held(()=>touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:0,x:edge-.6*reach,y}]}))
      assert.deepEqual([landed,pulled],[[0],-.5],'landing at the edge of the zone')
      await lift()
      await land()
      await thumb(0,0)
      // The page is resized under a thumb that is down, without the phone
      // being turned: the zone moves and changes size, the stick stays
      // where the thumb took hold of it on the glass. Less gas at the same
      // place on the glass steers what it steered.
      await lie(10)
      const pushed=await held(()=>thumb(.6))
      assert.ok(near(pushed,tilted(10)+.5),'pushed '+pushed)
      for(const [width,height] of [[1004,390],[700,390],[844,300]]){
        const resized=await values(async()=>{
          await mix.setViewportSize({width,height})
          await mix.waitForTimeout(200)
          await thumb(.6,-.7)
          await thumb(.6,-.5)
        })
        const gas=(await axesOf())[0]
        assert.ok(resized.every(v=>near(v,pushed,.02))&&gas>.4&&gas<.6,'the page went '+width+'×'+height+' under the thumb: steering '+resized+', gas '+gas)
        await mix.setViewportSize({width:844,height:390})
        await mix.waitForTimeout(200)
        await thumb(.6)
        assert.ok(near(two(await steerOf()),pushed,.02))
      }
      // The system says once more that the screen was turned, long after
      // it was: nothing has changed, so nothing is let go of.
      const told=await values(()=>mix.evaluate(()=>{ dispatchEvent(new Event('orientationchange')); dispatchEvent(new Event('resize')) }))
      assert.ok(told.every(v=>near(v,pushed,.02))&&(await axesOf())[0]===1,'a late word of the turn: steering '+told+', gas '+(await axesOf())[0])
      // The screen is turned the other way up without a word from the
      // system, under a thumb that holds gas: the picture has turned under
      // it, so it is let go of.
      await mix.evaluate(()=>{ window.screenAngle=270 })
      await wait(()=>padAxes[0].active&&padAxes[0][0]===0)
      await lift()
      await mix.evaluate(({beta,gamma})=>hold(beta,gamma),pose(10,35,-1))
      await mix.waitForTimeout(200)
      // A thumb lands after that turn, and only then does the system say
      // that the screen was turned: the thumb took hold in the picture as
      // it is, and keeps its hold.
      await land()
      const after=await held(()=>thumb(.6))
      const late=await values(()=>mix.evaluate(()=>{
        dispatchEvent(new Event('orientationchange'))
        screen.orientation.dispatchEvent(new Event('change'))
        dispatchEvent(new Event('resize'))
      }))
      assert.ok(near(after,tilted(10)+.5)&&late.every(v=>near(v,after,.02))&&(await axesOf())[0]===1,'the turn was told of after the thumb had landed: steering '+after+' then '+late+', gas '+(await axesOf())[0])
      await lift()
      await mix.evaluate(()=>{ window.screenAngle=90 })
      // The phone lies still on a table with one end a little lower, and
      // has said so once. The screen is turned the other way up without a
      // word, and back: letting go takes the steering with it, so the one
      // word is read again in the picture as it is turned, the other way.
      const flat=pose(0,88)
      await mix.evaluate(({beta,gamma})=>{
        steady(true)
        dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:beta+20,gamma}))
      },flat)
      await wait(()=>phones[0].pad.input.steer>.2)
      await mix.waitForTimeout(200)
      const lower=await steerOf()
      for(const [angle,want] of [[270,-lower],[90,lower]]){
        await mix.evaluate(angle=>{ window.screenAngle=angle },angle)
        await wait(want=>Math.abs(phones[0].pad.input.steer-want)<.03,want)
      }
      await lie(10)
      await mix.waitForTimeout(200)
      // The screen ends a turn without a word and the thumb lands at once,
      // before anybody has looked: it is taken in the picture as it is,
      // and keeps its gas.
      // (A press of the mouse here and below: the page takes it the moment
      // it moves again, where a touch sent by a test comes a frame later.)
      await mix.mouse.move(x,y)
      await justAfter(mix,'window.screenAngle=270',()=>mix.mouse.down())
      await mix.mouse.move(x,y-reach)
      await mix.waitForTimeout(300)
      assert.equal((await axesOf())[0],1,'a thumb that landed right after a turn nobody told of')
      await mix.mouse.up()
      await mix.evaluate(()=>{ window.screenAngle=90 })
      // Centre is pressed as the screen begins to turn, before anybody has
      // looked. A neutral is taken from the tilt as it can be believed at
      // that moment, and there is none: the press does nothing, and the
      // bend is steered as before when the screen has sorted itself out.
      // (Pressed the same way while nothing turns, it centres.)
      const button=await mix.locator('#recentre').boundingBox()
      await mix.mouse.move(button.x+button.width/2,button.y+button.height/2)
      const press=()=>Promise.all([mix.mouse.down(),mix.mouse.up()])
      // The phone is held still all the while and says each pose once:
      // the press must also leave the steering at what the tilt says now,
      // which is nothing until the screen has sorted itself out, or the
      // bend from before would be steered on with nobody to end it.
      // (A pause before the one word, or it is smoothed into the last of
      // the stream before it and never finished.)
      await mix.evaluate(()=>steady(true))
      await mix.waitForTimeout(300)
      await word(20)
      await wait(bend=>Math.abs(phones[0].pad.input.steer-bend)<.03,tilted(20))
      await justAfter(mix,'',press)
      await wait(()=>phones[0].pad.input.steer===0)
      await mix.getByText('Centred').waitFor({state:'hidden'})
      await word(0)
      await wait(bend=>Math.abs(phones[0].pad.input.steer+bend)<.03,tilted(20))
      await justAfter(mix,"window.screenType='portrait-primary'",press)
      await mix.waitForTimeout(200)
      const said=await mix.locator('#toast').isVisible(),meanwhile=await steerOf()
      await mix.evaluate(()=>{ window.screenType=undefined })
      await mix.waitForTimeout(300)
      assert.ok(!said&&meanwhile===0&&near(await steerOf(),-tilted(20)),'Centre pressed as the screen began to turn: steering '+meanwhile+' then '+await steerOf()+(said?', and it said so':''))
      // Level is straight ahead again for what follows.
      await mix.locator('#recentre').tap()
      await wait(()=>phones[0].pad.input.steer===0)
      await lie(10)
      await mix.waitForTimeout(200)
      await land()
      await thumb(0,0)
      await lie(0)
      await wait(()=>phones[0].pad.input.steer===0)
      // A turn of the phone that is then held steers what it steers, and
      // nothing more happens while it is held.
      await turnTo(15,200)
      await mix.waitForTimeout(400)
      const resting=await values(()=>mix.waitForTimeout(1500),0)
      assert.ok(resting.length===1&&near(resting[0],(tilted(10)+tilted(20))/2,.06),'held at 15°: '+resting)

      // 4. The sensor. A phone at rest is silent, apart from its raw
      // heartbeat. Nothing is remembered through the silence: one word
      // after three seconds steers exactly what a steady stream would.
      await mix.evaluate(()=>steady(true))
      await word(0)
      await mix.waitForTimeout(3000)
      const single=await values(()=>word(30))
      assert.ok(single.length===2&&near(single[1],tilted(30),.02),'one word of 30° after a silence: '+single)
      const home=await values(()=>word(0))
      assert.deepEqual(home.slice(1),[0])
      // The sensor dies in a bend, under a thumb that pushes against it.
      // What the tilt said is gone and the stick steers alone.
      await lie(20)
      await thumb(-.6)
      await mix.waitForTimeout(300)
      const both=two(await steerOf())
      await mix.evaluate(()=>steady(false))
      await mix.getByText('Tilt went quiet').waitFor()
      await mix.locator('#recentre').waitFor({state:'hidden'})
      await mix.waitForTimeout(200)
      const dead=two(await steerOf())
      assert.ok(near(both,tilted(20)+push(-.6))&&near(dead,push(-.6))&&(await axesOf())[0]===1,'both '+both+', dead '+dead)
      // Only the raw heartbeat returns, without a word of how the phone
      // lies, and the thumb lifts: straight ahead, and it stays so. The
      // pose from before the sensor died is not how the phone lies now.
      await mix.evaluate(()=>steady(true))
      await mix.waitForTimeout(400)
      assert.ok(near(two(await steerOf()),dead))
      const lifted=await values(lift,900)
      assert.deepEqual(lifted.slice(1),[0],'the thumb lifted after the sensor died')
      // It comes back, and the tilt steers again as if it had never been away.
      await mix.evaluate(()=>steady(true))
      await lie(20)
      await mix.locator('#recentre:enabled').waitFor()
      await wait(bend=>Math.abs(phones[0].pad.input.steer-bend)<.03,tilted(20))
      // The same when the silence is only just too long, and the heartbeat
      // returns before anybody has looked: a heartbeat does not make an
      // old reading young again.
      await lie(35)
      await wait(()=>phones[0].pad.input.steer===1)
      await mix.evaluate(()=>new Promise(done=>{
        steady(true)
        setTimeout(()=>{ steady(false); setTimeout(()=>{ steady(true); done() },412) },300)
      }))
      await mix.waitForTimeout(300)
      assert.equal(await steerOf(),0,'the heartbeat came back 412 ms after everything stopped')
      await land()
      const lone=await held(()=>thumb(-.8,0))
      const freed=await values(lift,600)
      assert.ok(near(lone,push(-.8))&&freed.at(-1)===0&&freed.every(v=>v<=0),'after a short silence: thumb '+lone+', lifted '+freed)
      await lie(20)
      await mix.locator('#recentre:enabled').waitFor()
      await wait(bend=>Math.abs(phones[0].pad.input.steer-bend)<.03,tilted(20))
      // The phone goes dark in a bend and wakes with its heartbeat alone.
      // What it said before it slept is not how it lies now: the thumb
      // steers alone, and lifted it is straight ahead, until the sensor
      // says how the phone lies.
      await lie(35)
      await wait(()=>phones[0].pad.input.steer===1)
      await mix.evaluate(()=>{
        steady(false)
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
        Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'})
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await mix.waitForTimeout(1120)
      // Its last word comes while it is still dark, and counts for nothing either.
      await mix.evaluate(({beta,gamma})=>{
        dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
        delete document.hidden
        delete document.visibilityState
        document.dispatchEvent(new Event('visibilitychange'))
        steady(true)
      },pose(35))
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost&&!cars[0].autopilot&&padAxes[0].active)
      await mix.waitForTimeout(300)
      assert.equal(await steerOf(),0,'woken with the heartbeat alone')
      await land()
      const awake=await held(()=>thumb(-.8,0))
      const rested=await values(lift,600)
      assert.ok(near(awake,push(-.8))&&rested.at(-1)===0&&rested.every(v=>v<=0),'woken with the heartbeat alone: thumb '+awake+', lifted '+rested)
      await lie(20)
      await wait(bend=>Math.abs(phones[0].pad.input.steer-bend)<.03,tilted(20))
      console.log(transport,'the sensor dies in a bend under a thumb pushing 60 % against it: steering',both,'becomes',dead,'· thumb lifted 0 · sensor back',tilted(20))
      // Held still in a bend the phone says nothing new. After the settings
      // and after a pause the bend is still steered.
      await lie(30)
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.8)
      await mix.evaluate(()=>steady(true))
      await mix.waitForTimeout(300)
      const bent=await steerOf()
      const again=()=>wait(bent=>Math.abs(phones[0].pad.input.steer-bent)<.02,bent)
      await mix.locator('#gear').tap()
      await wait(()=>phones[0].pad.input.steer===0)
      await mix.waitForTimeout(450)
      await mix.locator('#done').tap()
      await again()
      await mix.locator('#pause').tap()
      await wait(()=>state==='paused')
      await wait(()=>phones[0].pad.input.steer===0)
      await mix.locator('#next').tap()
      await wait(()=>state==='playing')
      await again()
      console.log(transport,'a phone held still in a bend (steering '+two(bent)+') steers it again after the settings and after a pause')
      await lie(0)
      await wait(()=>phones[0].pad.input.steer===0)
      await land()
      await thumb(0,0)
      // All of it was measured in a running race, with the thumb on the stick.
      assert.deepEqual(await tv.evaluate(()=>[state,padAxes[0].active]),['playing',true])
      assert.ok(await mix.locator('#stick').isVisible())
      await lift()
      assert.equal(await mix.evaluate(()=>localStorage.getItem('grip-steer')),'kept')
      await mix.evaluate(()=>{ steady(false); localStorage.removeItem('grip-steer') })
      await mix.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'both steer all the time: the steering is the tilt plus the stick, with a dead middle for a thumb that only gives gas')
    }

    // ---- Without a sensor the stick steers too ----
    for(const kind of ['refused','absent','silent']){
      const plain=await page({width:844,height:390},{sensor:kind!=='absent',asks:kind==='refused'?'denied':undefined})
      const touch=await plain.context().newCDPSession(plain)
      await plain.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      if(kind==='absent'){
        await shot(plain,'start-card')
        assert.ok(!(await plain.locator('#gate').textContent()).includes('First layout'))
        await plain.setViewportSize({width:568,height:320})
        const outside=await plain.evaluate(()=>[...document.querySelector('#gate').children].filter(el=>{
          const r=el.getBoundingClientRect()
          return r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth
        }).map(el=>el.textContent))
        assert.deepEqual(outside,[],'start card at 568×320')
        await shot(plain,'start-card-568x320')
        await plain.setViewportSize({width:844,height:390})
      }
      await leave(plain)
      if(kind==='silent'){
        // The pad waits a moment for the sensor before it says the stick
        // steers. A thumb that is steering with it by then keeps its lock.
        const zone=await plain.locator('#stick').boundingBox()
        const at=(type,dx,dy)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:0,x:zone.x+zone.width/2+dx,y:zone.y+zone.height/2+dy}]})
        await at('touchStart',0,0)
        await at('touchMove',80,-80)
        await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][3]===1)
        await plain.getByText('No tilt sensor · the stick steers').waitFor()
        await plain.waitForTimeout(200)
        assert.deepEqual(await axesOf(),[1,0,1])
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }
      await plain.getByText(kind==='refused'?'Motion is off · the stick steers':'the stick steers').waitFor()
      // A refused sensor stays refused, whatever it sends.
      if(kind==='refused')await plain.evaluate(({beta,gamma})=>hold(beta,gamma),pose(30))
      await plain.locator('#recentre').waitFor({state:'hidden'})
      assert.ok(await plain.locator('#recentre').isDisabled())
      const zone=await plain.locator('#stick').boundingBox()
      const x=zone.x+zone.width/2,y=zone.y+zone.height/2
      let reach=0
      const move=(type,dx,dy)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:0,x:x+dx*reach,y:y+dy*reach}]})
      await move('touchStart',0,0)
      reach=await plain.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
      // A square gate: full gas and full lock together in the corner.
      await move('touchMove',-1,-1)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][2]===1)
      await move('touchMove',.6,-1)
      await wait(()=>padAxes[0][0]===1&&padAxes[0][3]>.4&&padAxes[0][3]<.6)
      await move('touchMove',1,.53)
      await wait(()=>padAxes[0][3]===1&&padAxes[0][1]>.4&&padAxes[0][1]<.6&&padAxes[0][0]===0)
      if(kind==='absent')await shot(plain,'stick-steers')
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(()=>padAxes[0][3]===0&&padAxes[0][1]===0)
      if(kind==='refused'){
        await plain.waitForTimeout(300)
        assert.equal(await steerOf(),0)
      }
      console.log(transport,'sensor',kind+': the stick steers, brakes and gives gas')
      if(kind==='silent'){
        // The sensor comes to life after all, and the phone is tilted: it
        // steers by itself, nobody has to choose it, and the stick adds to it.
        // No thumb has taken a neutral from it in this race, so the first
        // one that lands does, and the phone steers from that pose.
        await plain.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
        await plain.locator('#recentre:enabled').waitFor()
        await wait(()=>padAxes[0].active&&padAxes[0][3]>.4)
        await move('touchStart',0,0)
        await wait(()=>phones[0].pad.input.steer===0)
        await plain.evaluate(({beta,gamma})=>hold(beta,gamma),pose(36))
        await wait(()=>padAxes[0][3]>.4&&padAxes[0][3]<.6)
        await plain.waitForTimeout(200)
        const tilted=await steerOf()
        await move('touchMove',-1,-1)
        await wait(tilted=>padAxes[0][0]===1&&Math.abs(phones[0].pad.input.steer-(tilted-1))<.03,tilted)
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await wait(tilted=>padAxes[0].active&&padAxes[0][0]===0&&Math.abs(phones[0].pad.input.steer-tilted)<.03,tilted)
        console.log(transport,'a sensor that wakes steers by itself, and the stick adds to it')
      }
      await plain.close()
      await wait(()=>!connectedPads.has(0))
    }

    // ---- A sensor that wakes under a thumb ----
    {
      const late=await page({width:844,height:390},{asks:'granted'})
      const touch=await late.context().newCDPSession(late)
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await late.goto(url)
      await back()
      await leave(late)
      const zone=await late.locator('#stick').boundingBox()
      const x=zone.x+zone.width/2,y=zone.y+zone.height/2
      const at=(type,dx,dy)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:0,x:x+dx,y:y+dy}]})
      // The race gets its neutral, level, and then the sensor goes away.
      const gone=async()=>{
        await late.evaluate(()=>steady(false))
        await late.getByText('Tilt went quiet · the stick steers').waitFor()
        await late.locator('#recentre').waitFor({state:'hidden'})
        await late.getByText('Tilt went quiet · the stick steers').waitFor({state:'hidden'})
      }
      await believed(late)
      await late.locator('#recentre:enabled').waitFor()
      await at('touchStart',0,0)
      await late.waitForTimeout(100)
      await at('touchEnd')
      await gone()
      // The thumb only gives gas when the sensor says its first word: the
      // tilt steers at once, and lifting the thumb changes nothing.
      await at('touchStart',0,0)
      await at('touchMove',0,-90)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      await late.evaluate(({beta,gamma})=>hold(beta,gamma),pose(22))
      await late.locator('#recentre:enabled').waitFor()
      await wait(()=>padAxes[0][3]>.4&&padAxes[0][3]<.75&&padAxes[0][0]===1)
      await late.waitForTimeout(200)
      const gassed=await steerOf()
      await at('touchEnd')
      await late.waitForTimeout(300)
      assert.equal(await steerOf(),gassed)
      // The thumb steers full left when a phone at rest says its one word.
      // From that word on the tilt is added to the thumb, and when the
      // thumb lifts the tilt is what is left, without another word from
      // the sensor.
      await gone()
      await at('touchStart',0,0)
      await at('touchMove',-90,0)
      await wait(()=>padAxes[0].active&&padAxes[0][2]===1)
      await late.evaluate(({beta,gamma})=>{
        steady(true)
        dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
      },pose(22))
      await wait(gassed=>Math.abs(phones[0].pad.input.steer-(gassed-1))<.03,gassed)
      await late.waitForTimeout(400)
      assert.ok(Math.abs(await steerOf()-(gassed-1))<.03)
      await at('touchEnd')
      await wait(gassed=>Math.abs(phones[0].pad.input.steer-gassed)<.03,gassed)
      await late.evaluate(()=>steady(false))
      await late.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a sensor that wakes under a thumb in a race that has its neutral: the tilt is added from its first word, and is what is left when the thumb lifts')
    }

    // ---- A screen that says the wrong angle while the page loads ----
    // The phone was being turned as the page opened: for the first 0.6 s
    // the screen says angle 0 with a wide page, then 90. What a device is at
    // angle 0 is learned from an angle and a type that have stood for a
    // second, so the first pair is not taken for it, and the tilt steers.
    {
      const turning=await page({width:844,height:390},{asks:'granted'})
      await turning.addInitScript(()=>{ window.screenAngle=0; setTimeout(()=>{ window.screenAngle=90 },600) })
      await turning.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(turning)
      await turning.evaluate(({beta,gamma})=>hold(beta,gamma),pose(20))
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.4&&padAxes[0][3]<.65)
      await turning.evaluate(({beta,gamma})=>hold(beta,gamma),pose(-20))
      await wait(()=>padAxes[0][2]>.4&&padAxes[0][2]<.65)
      // What is timed must stand without a break. The wrong angle for
      // 0.3 s, then a type that does not fit the page at all for 1.5 s,
      // then the wrong angle again for 0.2 s: that is not a second of it.
      // The tilt says nothing all the while and never the wrong lock, and
      // is back at once with the right angle, which it knew.
      const quietly=async act=>{
        await tv.evaluate(()=>{ trace.length=0 })
        await act()
        await wait(()=>phones[0].pad.input.steer<-.4&&phones[0].pad.input.steer>-.65)
        return tv.evaluate(()=>trace.slice())
      }
      const broken=await quietly(()=>turning.evaluate(()=>new Promise(done=>{
        window.screenAngle=0
        setTimeout(()=>{ window.screenType='portrait-primary' },300)
        setTimeout(()=>{ window.screenType=undefined },1820)
        setTimeout(()=>{ window.screenAngle=90; done() },2020)
      })))
      assert.ok(broken.includes(0)&&broken.every(v=>v<=0&&v>-.65),'a wrong angle that stood 0.3 s and 0.2 s with a break between: '+broken)
      // The same when nobody could look in between, because the page stood
      // still for 1.3 s (a phone does that): time that nobody saw does not count.
      const unseen=await quietly(async()=>{
        await turning.evaluate(()=>{ window.screenAngle=0 })
        await turning.waitForTimeout(100)
        await turning.evaluate(()=>{
          window.screenType='portrait-primary'
          const began=performance.now()
          while(performance.now()-began<1300);
          window.screenType=undefined
        })
        await turning.waitForTimeout(250)
        await turning.evaluate(()=>{ window.screenAngle=90 })
      })
      assert.ok(unseen.includes(0)&&unseen.every(v=>v<=0&&v>-.65),'a wrong angle over a time when the page stood still: '+unseen)
      await turning.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a screen that says the wrong angle for the first 0.6 s of the page is not believed, nor one that says it in pieces, and the tilt steers')
    }

    // ---- A screen that says the wrong angle for as long as it likes ----
    // The page opens sideways and the screen says angle 0 for seconds,
    // as a tablet would: nothing can tell that it is not so, and it is
    // believed. Then the screen says 90. That is believed in its turn once
    // it has stood for a second, and the tilt steers both ways.
    // The page was opened in the middle of a race, with the phone held
    // 20° over: that race is new to it, so its first grip takes the
    // neutral, and again after a reload.
    {
      const lying=await page({width:844,height:390},{asks:'granted'})
      await lying.addInitScript(()=>{ window.screenAngle=0 })
      await lying.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(lying)
      const lieAt=wheel=>lying.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel))
      const steers=(low,high)=>wait(([low,high])=>phones[0].pad.input.steer>=low&&phones[0].pad.input.steer<=high,[low,high])
      await lieAt(25)
      await lying.locator('#recentre:enabled').waitFor()
      await lying.waitForTimeout(1500)
      const began=Date.now()
      await lying.evaluate(()=>{ window.screenAngle=90 })
      await steers(.6,.8)
      const took=Date.now()-began
      assert.ok(took<1600,'the right angle was believed after '+took+' ms')
      await lieAt(-25)
      await steers(-.8,-.6)
      await lying.locator('#recentre').tap()
      await wait(()=>phones[0].pad.input.steer===0)
      // The same with a driver who grips at once, level, and gives gas:
      // the wrong picture is believed after a second, and the neutral is
      // read in it. The screen says 90, with its event, and the thumb is
      // let go of. When that is believed, the neutral goes with the
      // picture it was read in: level is straight ahead again, a turn to
      // the left steers left, and the next grip takes a new neutral.
      await lying.reload()
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(lying)
      const righted=()=>lying.evaluate(()=>{
        window.screenAngle=90
        screen.orientation.dispatchEvent(new Event('change'))
        dispatchEvent(new Event('orientationchange'))
      })
      await lieAt(0)
      await lying.locator('#recentre:enabled').waitFor()
      await stick(lying,0,1)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      await lying.waitForTimeout(1500)
      await righted()
      await lying.mouse.up()
      await lieAt(25)
      await steers(.6,.8)
      await lieAt(0)
      await steers(0,0)
      await lieAt(-10)
      await steers(-.3,-.1)
      await stick(lying,0,0)
      await steers(0,0)
      await lieAt(-20)
      await steers(-.3,-.1)
      await lying.mouse.up()
      // And with a thumb that comes down again 15° over while the right
      // picture is not yet believed, and stays: it is the grip that takes
      // the new neutral, from the first reading in that picture.
      await lying.reload()
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(lying)
      await lieAt(0)
      await lying.locator('#recentre:enabled').waitFor()
      await stick(lying,0,1)
      await lying.waitForTimeout(1500)
      await righted()
      await lieAt(15)
      await stick(lying,0,1)
      await lying.waitForTimeout(1300)
      assert.deepEqual([await tv.evaluate(()=>phones[0].pad.input.steer),await tv.evaluate(()=>padAxes[0][0])],[0,1],'a thumb that was down when the right picture was believed')
      await lieAt(40)
      await steers(.6,.8)
      await lieAt(5)
      await steers(-.3,-.1)
      await lying.mouse.up()
      await lying.reload()
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      await leave(lying)
      for(const again of [false,true]){
        // The page begins with the wrong angle each time it is loaded.
        await lying.evaluate(()=>{ window.screenAngle=90 })
        await lieAt(20)
        await wait(()=>padAxes[0].active&&padAxes[0][3]>.4&&padAxes[0][3]<.65)
        await stick(lying,0,0)
        await wait(()=>phones[0].pad.input.steer===0)
        await lying.mouse.up()
        await lying.waitForTimeout(300)
        assert.equal(await tv.evaluate(()=>phones[0].pad.input.steer),0,'the first grip of a page opened in the middle of a race')
        if(again)break
        await lying.reload()
        await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
        await leave(lying)
      }
      // The neutral, 20° over, was read under the right account of the
      // screen. The screen says the wrong angle again for a second and a
      // half, in the middle of the race, as after a sleep, and puts itself
      // right: the neutral comes back with the account it was read under.
      const wrongFor=async ms=>{
        await lying.evaluate(()=>{ window.screenAngle=0 })
        await lying.waitForTimeout(ms)
        await lying.evaluate(()=>{ window.screenAngle=90 })
      }
      await lieAt(20)
      await steers(0,0)
      await wrongFor(1450)
      await lying.waitForTimeout(1300)
      assert.equal(await tv.evaluate(()=>phones[0].pad.input.steer),0,'the neutral from before the screen was wrong')
      await lieAt(10)
      await steers(-.3,-.1)
      // Not under a thumb that has come down meanwhile, 5° over: that
      // thumb takes the new neutral.
      await wrongFor(1450)
      await lieAt(5)
      await stick(lying,0,0)
      await lying.waitForTimeout(1300)
      assert.equal(await tv.evaluate(()=>phones[0].pad.input.steer),0,'a thumb that came down before the screen was believed again')
      await lieAt(15)
      await steers(.1,.3)
      await lying.mouse.up()
      await lying.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a screen that said the wrong angle for seconds is put right',took,'ms after it says the right one, and a neutral goes and comes with the picture it was read in; a page opened or reloaded in the middle of a race takes its neutral at the first grip')
    }

    // ---- The first layout is gone: a phone that had chosen it gets this pad ----
    {
      const old=await page({width:844,height:390},{layout:'classic'})
      const touch=await old.context().newCDPSession(old)
      await old.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      // It lands on the start card as a new phone does, the stick on the
      // right, and nothing of the first layout on the page.
      await old.locator('#go').waitFor()
      assert.deepEqual(await old.evaluate(()=>[localStorage.getItem('layout'),localStorage.getItem('steering'),
        [...document.querySelectorAll('#gate button')].map(b=>b.id),document.body.className,
        document.querySelectorAll('#swap,#tilt,#center,#auto,[data-key=gas],[data-key=brake],.pedals').length,
        document.querySelector('#gate').textContent.includes('First layout')]),
        ['classic','tilt',['go'],'',0,false])
      await leave(old)
      await old.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
      await old.locator('#recentre:enabled').waitFor()
      const zone=await old.locator('#stick').boundingBox()
      assert.ok(zone.x>422,'stick on the right')
      const x=zone.x+zone.width/2,y=zone.y+zone.height/2
      const thumb=(type,dy,more=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:0,x,y:y+dy},...more]})
      // The first grip takes the pose as the neutral, and it tilts from there.
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.4&&padAxes[0][3]<.6)
      await thumb('touchStart',0)
      await thumb('touchMove',-80)
      await wait(()=>padAxes[0][0]===1&&padAxes[0][3]===0)
      await old.evaluate(({beta,gamma})=>hold(beta,gamma),pose(36))
      await wait(()=>padAxes[0][0]===1&&padAxes[0][3]>.4&&padAxes[0][3]<.6)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      // The settings have no Controls any more, and nothing is clipped.
      await old.locator('#gear').tap()
      await old.waitForTimeout(450)
      for(const [width,height] of [[844,390],[740,360],[568,320]]){
        await old.setViewportSize({width,height})
        assert.deepEqual(await old.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(el=>el.offsetWidth).map(el=>{
          const r=el.getBoundingClientRect()
          return el.id+(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth||r.height<44||r.width<44?' clipped':'')
        })),['sense','side','full','volume','rename','done'],'settings at '+width+'×'+height)
      }
      await old.setViewportSize({width:844,height:390})
      await shot(old,'settings-844x390')
      await old.locator('#done').tap()
      console.log(transport,'a phone with the first layout in its storage gets the start card and tilts; the settings have no Controls')

      // ---- A pad of plain keys still drives ----
      // The five spare bits stay 0 for a host that has not said it reads
      // levels: that is the frame the first layout sent, and an older pad
      // page still open on a phone sends it. Here the big screen stops
      // saying so to this phone, and the same pad answers with keys.
      await tv.evaluate(()=>{
        const pad=phones[0].pad,send=pad.send
        window.sayAxes=()=>{pad.send=send}
        pad.send=data=>send(data.race?{...data,race:{...data.race,axes:undefined}}:data)
      })
      await wait(()=>phones[0].pad.input.axes===false)
      const drift=await old.locator('#drift').boundingBox(),drink=await old.locator('#drink').boundingBox()
      const mid=box=>({x:box.x+box.width/2,y:box.y+box.height/2})
      await thumb('touchStart',0)
      // Half gas is a whole key, with the tilt as the steering.
      await thumb('touchMove',-35)
      await wait(()=>!padAxes[0].active&&phone[0]===9&&cars[0].throttle&&cars[0].turn>.2)
      assert.deepEqual(await tv.evaluate(()=>{const b=phones[0].pad.input;return [b.axes,b.level,b.gas,b.brake,b.steer>.4&&b.steer<.6]}),[false,0,true,false,true])
      // The other thumb comes down on Drift and rolls onto Drink.
      await thumb('touchStart',-35,[{id:1,...mid(drift)}])
      await wait(()=>!padAxes[0].active&&phone[0]===25)
      await thumb('touchMove',-35,[{id:1,...mid(drink)}])
      await wait(()=>!padAxes[0].active&&phone[0]===57)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await thumb('touchStart',0)
      await thumb('touchMove',35)
      await wait(()=>!padAxes[0].active&&phone[0]===10&&phones[0].pad.input.level===0)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(()=>phone[0]===8)
      // Said again, the levels come back.
      await tv.evaluate(()=>sayAxes())
      await wait(()=>phones[0].pad.input.axes===true)
      await thumb('touchStart',0)
      await thumb('touchMove',-35)
      await wait(()=>padAxes[0].active&&padAxes[0][0]>.2&&padAxes[0][0]<.8)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      console.log(transport,'a pad of plain keys (spare bits 0) drives: gas, brake, steering, Drift and Drink')

      // ---- The first frame after a change of phase ----
      // An event may change the phase and what the host reads at once. The
      // frame the pad sends on a change of phase, the first after that
      // event, already speaks the way the event said. Here the host reads
      // levels while it is paused and plain keys while it races.
      const first=()=>old.evaluate(()=>{
        let i=raceEvents.length-1
        while(i>0&&raceEvents[i-1][0]===raceEvents[i][0])i--
        return [...raceEvents[i].slice(0,2),sentLevels[raceEvents[i][2]]]
      })
      await old.locator('#pause').tap()
      await wait(()=>state==='paused')
      await old.locator('#next').waitFor()
      assert.deepEqual(await first(),['paused',true,1])
      await tv.evaluate(()=>{
        const pad=phones[0].pad,send=pad.send
        window.sayAxes=()=>{pad.send=send}
        pad.send=data=>send(data.race?{...data,race:{...data.race,axes:data.race.phase==='paused'?1:undefined}}:data)
      })
      await old.locator('#next').tap()
      await wait(()=>state==='playing')
      await old.locator('#stick').waitFor()
      assert.deepEqual(await first(),['playing',false,0])
      await old.locator('#pause').tap()
      await wait(()=>state==='paused')
      await old.locator('#next').waitFor()
      assert.deepEqual(await first(),['paused',true,1])
      await tv.evaluate(()=>sayAxes())
      await old.locator('#next').tap()
      await wait(()=>state==='playing'&&phones[0].pad.input.axes===true)
      await old.locator('#stick').waitFor()
      assert.deepEqual(await first(),['playing',true,1])
      console.log(transport,'the first frame after a change of phase speaks the way that event said')
      await old.close()
      await wait(()=>!connectedPads.has(0))
    }
    // ---- The drink in hand as the game's big picture ----
    // The pictures are a look the game has behind a switch (`#drinks=1`).
    // With it on, the host says so in its race event and the phone shows the
    // drink it holds as `cast/drink-<item>.webp`, as big as its button.
    {
      // A big screen with the switch one way or the other, and a phone in its race.
      const fetched=[]
      const pour=async drinks=>{
        await tv.evaluate(()=>room?.close())
        await tv.goto('about:blank')
        await tv.goto(root+'#drinks='+drinks+'&seed=5&iris=0&cards=0&weave=0')
        await wait(()=>!!document.querySelector('#openPhones')?.onclick)
        await tv.locator('#openPhones').click()
        await wait(()=>room?.code)
        assert.equal(await tv.evaluate(()=>bigDrinks),drinks===1)
        const sip=await page({width:844,height:390})
        sip.on('request',request=>{ if(/cast\/drink-/.test(request.url()))fetched.push(request.url()) })
        // One picture has not been baked yet, as for a drink added later.
        await sip.route('**/cast/drink-5.webp',route=>route.abort())
        await sip.goto(await tv.locator('#qr').getAttribute('href'))
        await wait(t=>room.pads[0]?.transport===t&&connectedPads.has(0),transport)
        await leave(sip)
        await sip.locator('#ready').tap()
        await wait(()=>readyToRace())
        await sip.locator('#start').tap()
        await wait(()=>state==='playing'&&!reelBusy())
        await sip.locator('#stick').waitFor()
        return sip
      }
      let sip=await pour(1)
      const look=()=>sip.evaluate(()=>{
        const box=id=>{ const r=document.querySelector(id).getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom] }
        const can=document.querySelector('#can')
        return {art:document.querySelector('#drink').classList.contains('art'),shown:!can.hidden&&can.naturalWidth,
          file:can.getAttribute('src'),name:document.querySelector('#icon').textContent,button:box('#drink'),can:box('#can'),text:box('#icon')}
      })
      const inHand=async item=>{
        await tv.evaluate(item=>{ cars[0].item=item },item)
        await sip.waitForFunction(name=>document.querySelector('#icon').textContent===name,await tv.evaluate(item=>items[item]?.name||'Drink',item))
      }
      // Empty-handed the button is as ever.
      let seen=await look()
      assert.deepEqual([seen.art,seen.shown,seen.name],[false,false,'Drink'])
      const count=await tv.evaluate(()=>items.length-1)
      for(let item=1;item<=count;item++){
        await inHand(item)
        if(item===5){
          // No picture: the name alone, as before the pictures.
          await sip.waitForTimeout(300)
          seen=await look()
          assert.deepEqual([seen.art,seen.shown],[false,false],'a drink without a picture')
          continue
        }
        await sip.waitForFunction(item=>{
          const can=document.querySelector('#can')
          return !can.hidden&&can.naturalWidth===384&&can.getAttribute('src')==='cast/drink-'+item+'.webp'&&document.querySelector('#drink').classList.contains('art')
        },item)
        seen=await look()
        const [left,top,right,bottom]=seen.button,[l,t,r,b]=seen.can
        // Big: nearly the height of the button, whole, and the name beside it.
        assert.ok(b-t>.85*(bottom-top)&&l>=left&&t>=top&&r<=right&&b<=bottom,'picture '+item+' '+JSON.stringify(seen))
        assert.ok(seen.text[0]>=r-1&&seen.text[2]<=right&&seen.text[1]>=top&&seen.text[3]<=bottom,'name '+item+' '+JSON.stringify(seen))
        await shot(sip,'drink-'+item)
      }
      // The longest name on smaller phones: the picture stays big and the name whole.
      await inHand(4)
      for(const [width,height] of [[740,360],[568,320],[844,390]]){
        await sip.setViewportSize({width,height})
        await sip.waitForTimeout(200)
        seen=await look()
        const [left,top,right,bottom]=seen.button,[l,t,r,b]=seen.can
        assert.ok(b-t>.7*(bottom-top)&&l>=left&&r<=right&&t>=top&&b<=bottom,'picture at '+width+'×'+height+' '+JSON.stringify(seen))
        assert.ok(seen.text[0]>=r-1&&seen.text[2]<=right+.5&&seen.text[1]>=top&&seen.text[3]<=bottom,'name at '+width+'×'+height+' '+JSON.stringify(seen))
        // No word of the name is cut in two.
        assert.ok(await sip.evaluate(()=>{
          const el=document.querySelector('#icon'),range=document.createRange(),words=[...el.textContent.matchAll(/\S+/g)]
          return words.every(w=>{ range.setStart(el.firstChild,w.index); range.setEnd(el.firstChild,w.index+w[0].length); return range.getClientRects().length===1 })
        }),'a word of the name is broken at '+width+'×'+height)
        await shot(sip,'drink-4-'+width+'x'+height)
      }
      const event=await tv.evaluate(()=>[new TextEncoder().encode(JSON.stringify({race:JSON.parse(phones[0].last),rumble:0})).length,JSON.parse(phones[0].last).art])
      assert.equal(event[1],1)
      // A tap on the picture is a tap on the button: the drink is used, and the picture goes with it.
      const can=await sip.locator('#can').boundingBox()
      await sip.touchscreen.tap(can.x+can.width/2,can.y+can.height/2)
      await wait(()=>cars[0].item===0)
      await sip.waitForFunction(()=>document.querySelector('#can').hidden&&!document.querySelector('#drink').classList.contains('art')&&document.querySelector('#icon').textContent==='Drink')
      console.log(transport,'with the host\'s big drinks on, the phone shows the drink in hand as its picture, big; the race event is then',event[0],'bytes of 1024')
      await sip.close()
      await wait(()=>!connectedPads.has(0))
      // With the switch off (`#drinks=0`, whichever way the game has it by
      // default) the button is as it was before the pictures: the name
      // alone, nothing said in the event, no picture fetched.
      fetched.length=0
      sip=await pour(0)
      await inHand(1)
      await sip.waitForTimeout(400)
      seen=await look()
      assert.deepEqual([seen.art,seen.shown,seen.file,seen.name],[false,false,null,'Cap Quake'])
      assert.deepEqual([await tv.evaluate(()=>'art' in JSON.parse(phones[0].last)),fetched],[false,[]])
      assert.equal(await sip.evaluate(()=>getComputedStyle(document.querySelector('#drink')).display),'flex')
      await sip.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'with the big drinks off the phone shows the name alone and fetches no picture')
    }
    // ---- A driver who has finished waits for the others ----
    // With several seats the race goes on after the first local finish,
    // for as long as the finish clock gives the others. The phone of the
    // driver who is home says so, and every phone shows that clock.
    {
      // Back in the garage, where the room takes a second phone.
      await tv.evaluate(()=>{ show('title'); reset() })
      await wait(()=>state==='title'&&!reelBusy())
      const link=await tv.locator('#qr').getAttribute('href')
      const home=await page({width:844,height:390})
      await home.goto(link)
      await wait(t=>room.pads[0]?.transport===t&&connectedPads.has(0),transport)
      const still=await page({width:568,height:320},{guest:true})
      await still.goto(link)
      await wait(()=>connectedPads.has(1)&&seats===2)
      for(const p of [home,still]){
        await leave(p)
        await p.locator('#ready').tap()
      }
      await wait(()=>readyToRace())
      await home.locator('#start').tap()
      await wait(()=>state==='playing'&&!reelBusy()&&countdown<=0)
      const steerOfSeat=seat=>tv.evaluate(seat=>phones[seat].pad.input.steer,seat)
      const lieAt=(p,wheel)=>p.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel))
      // The second phone's sensor has said nothing in this race. Its first
      // word comes under a thumb that rests on the stick, with the phone
      // 15° over: that pose is the neutral this race is driven from.
      await stick(still,0,0)
      await lieAt(still,15)
      await still.locator('#recentre:enabled').waitFor()
      await still.waitForTimeout(300)
      assert.equal(await steerOfSeat(1),0)
      await lieAt(still,33)
      await wait(()=>phones[1].pad.input.steer>.38&&phones[1].pad.input.steer<.56)
      await lieAt(still,15)
      await wait(()=>phones[1].pad.input.steer===0)
      await still.mouse.up()
      // The first phone's sensor talks, 20° over, but its screen is in the
      // middle of a turn when the thumb lands, so the tilt is not believed.
      // The screen sorts itself out under the thumb: the first reading
      // that can be believed is the neutral, not a lock of 20°.
      // The system says so with an event, and the angle is what it was:
      // nothing has turned under the thumb, which keeps its gas.
      await home.evaluate(()=>{ window.screenType='portrait-primary' })
      await lieAt(home,20)
      await home.locator('#recentre:enabled').waitFor()
      await stick(home,0,1)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      await home.waitForTimeout(200)
      assert.equal(await steerOfSeat(0),0)
      await home.evaluate(()=>{
        window.screenType=undefined
        dispatchEvent(new Event('orientationchange'))
        screen.orientation.dispatchEvent(new Event('change'))
      })
      await home.waitForTimeout(400)
      assert.deepEqual([await steerOfSeat(0),await tv.evaluate(()=>padAxes[0][0])],[0,1],'the screen sorted itself out under the thumb')
      await lieAt(home,38)
      await wait(()=>phones[0].pad.input.steer>.38&&phones[0].pad.input.steer<.56)
      await lieAt(home,20)
      await wait(()=>phones[0].pad.input.steer===0)
      await home.mouse.up()
      // On the small phone too the message about Centre leaves Centre in sight.
      await lieAt(still,45)
      await still.waitForTimeout(200)
      await still.locator('#recentre').tap()
      await still.getByText('Too far over · hold the phone more level').waitFor()
      assert.ok(await clearOfCentre(still),'the message hides Centre on the small phone')
      await shot(still,'too-far-over-568x320')
      await lieAt(still,15)
      await still.waitForTimeout(200)
      await still.locator('#recentre').tap()
      await wait(()=>phones[1].pad.input.steer===0)
      // The race is started again in the middle of it (R at the screen).
      // The phase never changes, but it is a new race. The second phone
      // takes a new neutral at its next grip, and keeps the old one until
      // then. The first driver holds gas straight ahead through it all:
      // a thumb that is down when the race begins is its first grip.
      const again=async(start=()=>tv.evaluate(()=>startRound()))=>{
        const round=await tv.evaluate(()=>phoneRound)
        await start()
        await wait(()=>state==='playing'&&!reelBusy()&&countdown<=0)
        await wait(round=>phoneRound!==round&&[0,1].every(seat=>JSON.parse(phones[seat].last).round===phoneRound),round)
      }
      await lieAt(still,0)
      await wait(()=>phones[1].pad.input.steer<-.25)
      await lieAt(home,0)
      await wait(()=>phones[0].pad.input.steer<-.45)
      await stick(home,0,1)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      // The first phone is held still, and its screen begins to turn a
      // moment before the new race comes: the thumb cannot take a neutral
      // yet and waits, and what was steered by the old one is not steered
      // on meanwhile. The neutral is taken when the screen has sorted
      // itself out.
      await home.evaluate(({beta,gamma})=>{
        steady(true)
        dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
      },pose(0))
      await home.waitForTimeout(200)
      assert.ok(await steerOfSeat(0)<-.45)
      await again(()=>justAfter(home,"window.screenType='portrait-primary'",()=>tv.evaluate(()=>startRound())))
      assert.deepEqual([await steerOfSeat(0),await tv.evaluate(()=>padAxes[0][0])],[0,1],'a thumb held into a new race while the screen was turning')
      await home.evaluate(()=>{ window.screenType=undefined })
      await still.waitForTimeout(300)
      assert.ok(await steerOfSeat(1)<-.25,'the old neutral until the grip')
      assert.deepEqual([await steerOfSeat(0),await tv.evaluate(()=>padAxes[0][0])],[0,1],'a thumb held through the restart')
      await lieAt(home,10)
      await wait(()=>phones[0].pad.input.steer>.1&&phones[0].pad.input.steer<.3)
      await lieAt(home,0)
      await home.mouse.up()
      // The second driver's thumb lands as the screen begins to turn,
      // before anybody has looked. A neutral is taken from the tilt as it
      // can be believed at that moment, and there is none: the thumb
      // waits, and takes it when the screen has sorted itself out, with
      // the phone 10° over by then.
      const zone=await still.locator('#stick').boundingBox()
      await still.mouse.move(zone.x+zone.width/2,zone.y+zone.height/2)
      await justAfter(still,"window.screenType='portrait-primary'",()=>still.mouse.down())
      await lieAt(still,10)
      await still.waitForTimeout(200)
      await still.evaluate(()=>{ window.screenType=undefined })
      await still.waitForTimeout(300)
      assert.equal(await steerOfSeat(1),0,'a thumb that landed as the screen began to turn')
      await lieAt(still,0)
      await wait(()=>phones[1].pad.input.steer<-.1&&phones[1].pad.input.steer>-.3)
      await lieAt(still,10)
      await wait(()=>phones[1].pad.input.steer===0)
      await still.mouse.up()
      await still.waitForTimeout(200)
      assert.deepEqual([await steerOfSeat(0),await steerOfSeat(1)],[0,0])
      // The second phone's screen says the wrong angle from here until the
      // next race has begun. Its neutral, 10° over, is kept for when the
      // screen is right again, but only for the race it was taken in.
      await still.evaluate(()=>{ window.screenAngle=0 })
      await still.waitForTimeout(1300)
      // Once more, and this time the first driver holds on with the phone
      // 30° over, further than a neutral goes. It goes as far as it can,
      // as Centre does, and says so. Full gas and a little lock, and so
      // over the line.
      await lieAt(home,30)
      await stick(home,.5,1)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1)
      const said=home.getByText('Too far over · hold the phone more level').waitFor()
      await again()
      await said
      await still.evaluate(()=>{ window.screenAngle=90 })
      await wait(()=>phones[1].pad.input.steer>.1&&phones[1].pad.input.steer<.3)
      await home.waitForTimeout(200)
      const capped=await steerOfSeat(0)
      assert.ok(capped>.35&&capped<.5,'the first grip with the phone 30° over steered '+capped)
      assert.ok(!/ s$/.test(await still.locator('#place').textContent()))
      await tv.evaluate(()=>{ const p=cars[0]; p.lap=laps; p.s=finishLine-6; p.v=Math.max(p.v,30) })
      await wait(()=>cars[0].finish>0&&finishTimer>0)
      const clock=await tv.evaluate(()=>Math.ceil(finishTimer))
      // Home: no pedals, no Drift, no lap; the place, and what the others have left.
      await home.locator('#result',{hasText:/^Finished · \d(ST|ND|RD|TH)$/}).waitFor()
      await home.locator('#waiting',{hasText:/^The others have \d+ s$/}).waitFor()
      assert.deepEqual(await home.evaluate(()=>['drive','goHome','next','rear','pause','gear'].map(id=>{ const el=document.getElementById(id); return el.hidden||!el.getClientRects().length })),
        [true,true,true,true,false,false])
      assert.equal(await home.locator('#place').textContent(),await home.evaluate(()=>document.querySelector('#result').textContent.split(' · ')[1]))
      const waits=Number((await home.locator('#waiting').textContent()).match(/\d+/)[0])
      assert.ok(waits<=clock&&waits>=clock-3&&clock>=10,'the clock on the phone '+waits+', on the big screen '+clock)
      // The gas the thumb still holds is not driven on behind the flag.
      await wait(()=>!padAxes[0].active||(padAxes[0][0]===0&&padAxes[0][2]===0&&padAxes[0][3]===0))
      assert.equal(await tv.evaluate(()=>phones[0].pad.input.steer),0)
      await shot(home,'finished-waiting')
      // The one still driving keeps the pad, and sees the clock beside the lap.
      await still.locator('#place',{hasText:/^\d(ST|ND|RD|TH) · Lap \d\/\d · \d+ s$/}).waitFor()
      assert.ok(await still.locator('#stick').isVisible()&&await still.locator('#pit').isHidden())
      const fits=await still.evaluate(()=>{
        const box=id=>document.getElementById(id).getBoundingClientRect()
        const place=box('place'),title=box('title'),rear=box('rear')
        return place.left>=title.right&&place.right<=rear.left&&place.width>0
      })
      assert.ok(fits,'the place with its clock does not fit the top of a small phone')
      await shot(still,'driving-on-the-clock')
      const event=await tv.evaluate(()=>phones.slice(0,2).map(entry=>{ const race=JSON.parse(entry.last); return [race.done,race.left>0,new TextEncoder().encode(JSON.stringify({race,rumble:0})).length] }))
      assert.deepEqual(event.map(e=>e.slice(0,2)),[[1,true],[undefined,true]])
      // The clock runs on the phone as it does on the big screen.
      await home.waitForFunction(was=>Number(document.querySelector('#waiting').textContent.match(/\d+/)?.[0])<was,waits)
      // The first phone still has Pause, and comes back to its flag.
      await home.mouse.up()
      await home.waitForTimeout(600)
      await home.locator('#pause').tap()
      await wait(()=>state==='paused')
      await home.locator('#result',{hasText:'Paused'}).waitFor()
      assert.ok(await home.locator('#next').isVisible()&&await home.locator('#goHome').isVisible())
      await home.waitForTimeout(600)
      await home.locator('#next').tap()
      await wait(()=>state==='playing')
      await home.locator('#result',{hasText:'Finished'}).waitFor()
      assert.ok(await home.locator('#next').isHidden()&&await home.locator('#drive').isHidden())
      // The other one runs out of time: the results, for both, and the
      // phone of the one who never came home says DNF, as the big screen does.
      await tv.evaluate(()=>{ finishTimer=.05 })
      await wait(()=>phaseName()==='results')
      assert.equal(await tv.evaluate(()=>cars[1].finish),0)
      await home.locator('#goHome').waitFor()
      await home.locator('#result',{hasText:/^\d(ST|ND|RD|TH) · /}).waitFor()
      await still.locator('#result',{hasText:/^DNF · /}).waitFor()
      await still.locator('#waiting',{hasText:'Waiting for P1'}).waitFor()
      assert.equal(await still.locator('#place').textContent(),'DNF')
      assert.ok(await still.locator('#drive').isHidden())
      await home.close()
      await still.close()
      await wait(()=>!connectedPads.has(0)&&!connectedPads.has(1))
      console.log(transport,'a driver who is home sees Finished, the place and the seconds the others have; the one still driving sees the clock beside the lap, and DNF when it runs out · events',event.map(e=>e[2]).join(' and '),'bytes of 1024')
    }
    assert.deepEqual(errors,[])
    console.log(transport,'tilt pad passed')
  }catch(e){
    console.error(await tv.evaluate(()=>({state,seats,phone,axes:padAxes[0],steer:phones[0]?.pad.input,transports:room?.pads.map(p=>p?.transport)})).catch(()=>null))
    if(shots)for(const [i,p] of pages.entries())await p.screenshot({path:shots+'/fail-'+i+'.png'}).catch(()=>{})
    throw e
  }finally{
    await tv.evaluate(()=>room?.close()).catch(()=>{})
    await Promise.all(pages.map(p=>p.close().catch(()=>{})))
    await phone.close().catch(()=>{})
  }
}
