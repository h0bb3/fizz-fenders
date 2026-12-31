// The tilt pad on simulated phones: a touch screen and a faked motion sensor.
// One Chromium, direct and forced relay. Prints the input latency it measures.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,fakeSensor,pose} from './network.js'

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
        localStorage.removeItem('grip-steer')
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
      // Count the input frames that leave the phone, on either path.
      window.frames={count:0,bytes:0}
      const relaySend=WebSocket.prototype.send
      WebSocket.prototype.send=function(data){
        if(typeof data==='string'&&data.startsWith('{"type":"input"')){frames.count++;frames.bytes+=data.length}
        return relaySend.call(this,data)
      }
      if(window.RTCDataChannel){
        const directSend=RTCDataChannel.prototype.send
        RTCDataChannel.prototype.send=function(data){
          if(this.label==='input'){frames.count++;frames.bytes+=data.byteLength}
          return directSend.call(this,data)
        }
      }
    },[transport==='relay',sensor,layout,asks])
    return p
  }
  const tv=await page({width:1280,height:720},{mobile:false})
  const wait=(fn,arg)=>tv.waitForFunction(fn,arg)
  const shot=async(p,id)=>{ if(shots)await p.screenshot({path:shots+'/'+id+'.png'}) }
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
    await pad.locator('#go').tap()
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
    await guest.locator('#go').tap()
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
    await pad.locator('#hint',{hasText:'Tilt to steer'}).waitFor()
    assert.ok(await pad.locator('[data-key=gas]').isHidden())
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
    await pad.locator('#gear').tap()
    assert.equal(await steerOf(),0)
    await pad.locator('#sense').tap()
    await pad.getByText('Quick').waitFor()
    await shot(pad,'settings')
    await pad.locator('#done').tap()
    const quick=await steady()
    assert.ok(quick>normal+.2,'quick '+quick+' normal '+normal)
    await pad.reload()
    await wait(t=>room.pads[0]?.transport===t && connectedPads.has(0)&&phones[0]&&!phones[0].lost,transport)
    await pad.locator('#go').tap()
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
    // Sideways movement of the thumb means nothing while tilt steers.
    await thumb('touchMove',cy-reach,cx+reach)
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
    assert.equal(await pad.locator('#number').textContent(),'P1')
    await thumb('touchStart',box.y+8)
    await wait(()=>padAxes[0][0]>.7&&cars[0].throttle)
    await thumb('touchEnd')
    await tilt(0)
    console.log(transport,'a phone that sleeps goes neutral, the CPU takes over, and it wakes in its own seat')

    // ---- A steady hand is silent, a dead sensor hands over to the stick ----
    await tilt(20)
    await wait(()=>padAxes[0][3]>.4)
    await pad.evaluate(()=>steady(true))
    await pad.waitForTimeout(1500)
    assert.ok((await steerOf())>.4,'a steady hand keeps its lock')
    // Motion events without a reading prove nothing: the sensor is dead.
    await pad.evaluate(()=>steady('empty'))
    await wait(()=>phones[0].pad.input.steer===0)
    await pad.locator('#hint',{hasText:'Stick steers too'}).waitFor()
    await pad.getByText('Tilt went quiet').waitFor()
    await pad.evaluate(()=>steady(false))
    await thumb('touchStart',cy)
    await thumb('touchMove',cy-reach,cx-reach)
    await wait(()=>padAxes[0][2]===1&&padAxes[0][0]===1)
    // The sensor returns while the thumb steers. The thumb keeps the kart
    // until it lifts: full left must not become full right under it.
    await tilt(50)
    await pad.waitForTimeout(400)
    assert.deepEqual(await axesOf(),[1,0,-1])
    await thumb('touchEnd')
    await pad.locator('#hint',{hasText:'Tilt to steer'}).waitFor()
    await wait(()=>padAxes[0][3]===1&&padAxes[0][0]===0)
    await tilt(0)
    console.log(transport,'a steady hand keeps its lock, a dead sensor hands the steering to the stick and takes it back')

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
    // ---- Chosen on the start card: the stick is a whole joystick, under either thumb ----
    {
      const own=await page({width:844,height:390},{asks:'granted'})
      const touch=await own.context().newCDPSession(own)
      const hands=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      const chosen=()=>own.evaluate(()=>[...document.querySelectorAll('#gate .chosen')].map(b=>b.id))
      await own.goto(url)
      await back()
      assert.deepEqual(await chosen(),['go'])
      await own.locator('#how',{hasText:'under the left thumb'}).waitFor()
      await own.locator('#goStick').tap()
      // Whoever steers with the stick is not asked for the motion sensor.
      assert.deepEqual(await own.evaluate(()=>[asked,fullscreens]),[[],1])
      await own.locator('#hint',{hasText:'Stick steers too'}).waitFor()
      assert.ok(await own.locator('#recentre').isHidden())
      const joystick=async(mirrored,picture)=>{
        const stick=await own.locator('#stick').boundingBox(),drift=await own.locator('#drift').boundingBox(),drink=await own.locator('#drink').boundingBox()
        assert.ok(mirrored?stick.x+stick.width<drift.x:drift.x+drift.width<stick.x,'stick '+(mirrored?'left':'right'))
        assert.ok(Math.abs(drink.x-drift.x)<1&&drink.y<drift.y)
        const x=stick.x+stick.width/2,y=stick.y+stick.height/2
        const finger={id:1,x:drift.x+drift.width/2,y:drift.y+drift.height/2}
        await hands('touchStart',[{id:0,x,y}])
        const reach=await own.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
        const thumb=(dx,dy)=>({id:0,x:x+dx*reach,y:y+dy*reach})
        await hands('touchMove',[thumb(0,-1)])
        await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][2]===0&&padAxes[0][3]===0)
        // Analog on both axes at once.
        await hands('touchMove',[thumb(.53,-.53)])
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
      // A sensor that happens to answer does not steer.
      await own.evaluate(({beta,gamma})=>hold(beta,gamma),pose(30))
      await joystick(false,'stick-mode-844x390')
      await own.evaluate(()=>clearInterval(sensor))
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
      // A second tap right after ☰ lands on the sheet: it neither presses the
      // setting that appeared under the finger nor the Drink button beneath.
      const tapAt=async box=>{ await hands('touchStart',[{id:0,x:box.x+box.width/2,y:box.y+box.height/2}]); await hands('touchEnd',[]) }
      const settings=()=>own.evaluate(()=>[...document.querySelectorAll('#sheet span')].map(s=>s.textContent).join())
      await tv.evaluate(()=>{ window.pressed=[0,0]; room.on('change',p=>{ if(p.input.item)pressed[0]++; if(p.input.drift)pressed[1]++ }) })
      const quickTaps=async()=>{
        await tv.evaluate(()=>{ cars[0].item=1; pressed=[0,0] })
        const gear=await own.locator('#gear').boundingBox(),set=await settings()
        // Where the settings will lie, to tap a spot that has both a
        // setting and the button beneath it.
        await own.locator('#gear').tap()
        await own.waitForTimeout(450)
        const lie=await own.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(b=>b.offsetWidth).map(b=>{
          const r=b.getBoundingClientRect()
          return [r.left,r.top,r.right,r.bottom]
        }))
        await own.locator('#done').tap()
        for(const id of ['#drink','#drift']){
          const box=await own.locator(id).boundingBox()
          const spots=lie.map(([l,t,r,b])=>[Math.max(l,box.x),Math.max(t,box.y),Math.min(r,box.x+box.width),Math.min(b,box.y+box.height)])
            .filter(([l,t,r,b])=>r-l>24&&b-t>24)
          assert.ok(spots.length,'no setting lies over '+id)
          const [l,t,r,b]=spots[0],under={x:(l+r)/2,y:(t+b)/2,width:0,height:0}
          await tapAt(gear)
          await own.waitForTimeout(60)
          await tapAt(under)
          await own.waitForTimeout(450)
          assert.ok(await own.locator('#sheet').isVisible(),'the tap over '+id+' closed or left the sheet')
          // A setting does lie there, and it was not pressed.
          assert.ok(await own.evaluate(([x,y])=>!!document.elementFromPoint(x,y).closest('#sheet button'),[under.x,under.y]))
          assert.equal(await settings(),set)
          await own.locator('#done').tap()
        }
        assert.deepEqual(await tv.evaluate(()=>[cars[0].item,pressed,phone[0]]),[1,[0,0],0])
      }
      await quickTaps()
      await own.locator('#gear').tap()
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
      await quickTaps()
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
      // Both choices are remembered and stand on the start card.
      await own.reload()
      await back()
      assert.deepEqual(await chosen(),['goStick'])
      await own.locator('#goSide',{hasText:'Left thumb'}).waitFor()
      await own.locator('#how',{hasText:'under the right thumb'}).waitFor()
      await shot(own,'start-card-mirrored')
      await own.locator('#goSide').tap()
      await own.locator('#how',{hasText:'under the left thumb'}).waitFor()
      await own.locator('#goSide').tap()
      await own.locator('#goSide',{hasText:'Left thumb'}).waitFor()
      // Back to tilting, with the stick still under the left thumb.
      await own.locator('#go').tap()
      assert.deepEqual(await own.evaluate(()=>asked),[['motion',true],['orientation',true]])
      await own.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
      await own.locator('#hint',{hasText:'Tilt to steer'}).waitFor()
      await wait(()=>padAxes[0].active&&padAxes[0][3]>.4)
      const stick=await own.locator('#stick').boundingBox(),drift=await own.locator('#drift').boundingBox()
      assert.ok(stick.x+stick.width<drift.x)
      await hands('touchStart',[{id:0,x:stick.x+stick.width/2,y:stick.y+8}])
      await wait(()=>padAxes[0][0]>.7&&padAxes[0][3]>.4)
      await shot(own,'mirrored-tilt-844x390')
      await hands('touchEnd',[])
      await own.evaluate(()=>{ localStorage.removeItem('grip-side'); localStorage.removeItem('grip-steer') })
      await own.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'the start card chooses tilt or a whole joystick and which thumb gets it; both are remembered')
    }

    // ---- A phone locked upright comes back to a running race ----
    {
      const locked=await page({width:390,height:844},{asks:'granted'})
      const back=()=>wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      const lie=(wheel,side,lean=35)=>locked.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel,lean,side))
      const turned=side=>locked.waitForFunction(s=>document.body.classList.contains('sideways')&&document.body.classList.contains('counter')===(s<0),side)
      await tv.evaluate(()=>{ window.peak=0; room.on('change',p=>{ peak=Math.max(peak,Math.abs(p.input.steer)) }) })
      for(const side of [1,-1]){
        await locked.goto(url)
        await locked.reload()
        await back()
        await locked.evaluate(()=>{ window.screenAngle=0 })
        await tv.evaluate(()=>{ peak=0 })
        // The phone already lies level on its side when Tilt is chosen. Until
        // the page has turned, the turn card covers the controls, and in the
        // upright picture that pose is full lock: none of it may be driven.
        await locked.locator('#go').tap()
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
      // Whoever steers with the stick is asked nothing, and gravity still
      // turns the page: from one sample, since a phone at rest sends no more.
      await locked.reload()
      await back()
      await locked.evaluate(()=>{ window.screenAngle=0 })
      await locked.locator('#goStick').tap()
      await locked.evaluate(({beta,gamma})=>{
        steady(true)
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
      },pose(0,35,-1))
      await turned(-1)
      assert.deepEqual(await locked.evaluate(()=>asked),[])
      await locked.locator('#hint',{hasText:'Stick steers too'}).waitFor()
      await tv.evaluate(()=>{ peak=0 })
      await lie(30,-1)
      await locked.waitForTimeout(300)
      assert.equal(await tv.evaluate(()=>peak),0)
      await locked.evaluate(()=>{ steady(false); localStorage.removeItem('grip-steer') })
      await locked.close()
      await wait(()=>!connectedPads.has(0))
      console.log(transport,'a phone locked upright drives nothing before its page has turned, and turns it for a stick driver too')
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
      await plain.locator('#go').tap()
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
      await plain.getByText('Stick steers too').waitFor()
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
      await move('touchMove',.53,-1)
      await wait(()=>padAxes[0][0]===1&&padAxes[0][3]>.4&&padAxes[0][3]<.6)
      await move('touchMove',1,.53)
      await wait(()=>padAxes[0][3]===1&&padAxes[0][1]>.4&&padAxes[0][1]<.6&&padAxes[0][0]===0)
      if(kind==='absent')await shot(plain,'stick-steers')
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(()=>padAxes[0][3]===0&&padAxes[0][1]===0)
      if(kind==='refused'){
        await plain.waitForTimeout(300)
        assert.equal(await steerOf(),0)
        await plain.locator('#hint',{hasText:'Stick steers too'}).waitFor()
      }
      console.log(transport,'sensor',kind+': the stick steers, brakes and gives gas')
      if(kind==='silent'){
        // The sensor comes to life after all, e.g. motion allowed in settings.
        await plain.locator('#gear').tap()
        await plain.locator('#steerBy').tap()
        await plain.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
        await plain.locator('#done').tap()
        await plain.locator('#hint',{hasText:'Tilt to steer'}).waitFor()
        await wait(()=>padAxes[0].active&&padAxes[0][3]>.4)
        await plain.locator('#gear').tap()
        await plain.locator('#steerBy').tap()
        await plain.locator('#done').tap()
        await plain.getByText('Stick steers too').waitFor()
        await wait(()=>padAxes[0][3]===0)
        await plain.reload()
        await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
        assert.deepEqual(await plain.evaluate(()=>[...document.querySelectorAll('#gate .chosen')].map(b=>b.id)),['goStick'])
        await plain.locator('#goStick').tap()
        await plain.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
        await plain.getByText('Stick steers too').waitFor()
        await plain.waitForTimeout(300)
        assert.equal(await steerOf(),0)
        console.log(transport,'the driver can choose the stick with a working sensor, and it is remembered')
      }
      await plain.close()
      await wait(()=>!connectedPads.has(0))
    }

    // ---- The first layout is gone: a phone that had chosen it gets this pad ----
    {
      const old=await page({width:844,height:390},{layout:'classic'})
      const touch=await old.context().newCDPSession(old)
      await old.goto(url)
      await wait(()=>connectedPads.has(0)&&phones[0]&&!phones[0].lost)
      // It lands on the start card as a new phone does: tilt lit, the stick
      // on the right, and nothing of the first layout on the page.
      await old.locator('#go').waitFor()
      assert.deepEqual(await old.evaluate(()=>[localStorage.getItem('layout'),localStorage.getItem('steering'),
        [...document.querySelectorAll('#gate .chosen')].map(b=>b.id),document.body.className,
        document.querySelectorAll('#swap,#tilt,#center,#auto,[data-key=gas],[data-key=brake],.pedals').length,
        document.querySelector('#gate').textContent.includes('First layout')]),
        ['classic','tilt',['go'],'',0,false])
      await old.locator('#go').tap()
      await old.evaluate(({beta,gamma})=>hold(beta,gamma),pose(18))
      await old.locator('#hint',{hasText:'Tilt to steer'}).waitFor()
      const zone=await old.locator('#stick').boundingBox()
      assert.ok(zone.x>422,'stick on the right')
      const x=zone.x+zone.width/2,y=zone.y+zone.height/2
      const thumb=(type,dy,more=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:0,x,y:y+dy},...more]})
      await thumb('touchStart',0)
      await thumb('touchMove',-80)
      await wait(()=>padAxes[0].active&&padAxes[0][0]===1&&padAxes[0][3]>.4&&padAxes[0][3]<.6)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      // The settings have no Controls any more, and nothing is clipped.
      await old.locator('#gear').tap()
      await old.waitForTimeout(450)
      for(const [width,height] of [[844,390],[740,360],[568,320]]){
        await old.setViewportSize({width,height})
        assert.deepEqual(await old.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(el=>el.offsetWidth).map(el=>{
          const r=el.getBoundingClientRect()
          return el.id+(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth||r.height<44||r.width<44?' clipped':'')
        })),['steerBy','sense','side','full','volume','done'],'settings at '+width+'×'+height)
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
      await old.close()
      await wait(()=>!connectedPads.has(0))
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
