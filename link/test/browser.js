import {chromium,webkit} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {blockAnalytics,fakeSensor,pose,enter,stick} from './network.js'
import {createServer} from '../server/server.js'

const port = Number(process.env.PORT||8642)
const server = createServer()
const errors = []
let browser, safari
try {
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  if (process.env.WEBKIT) safari = await webkit.launch({executablePath:process.env.WEBKIT})
  async function page(mobile = false, engine = browser) {
    const p = await engine.newPage({viewport:mobile ? {width:844,height:390} : {width:1366,height:768},
      hasTouch:mobile, isMobile:mobile})
    await blockAnalytics(p)
    if (mobile) {
      await fakeSensor(p)
      // A headless browser has no screen to fill.
      await p.addInitScript(()=>{ Element.prototype.requestFullscreen = async ()=>{} })
    }
    p.on('pageerror', e=>{ errors.push(e); console.error(e) })
    p.setDefaultTimeout(11000)
    return p
  }
  const host = await page()
  const a = await page(true)
  const b = await page(true,safari || browser)
  await host.addInitScript(()=>{
    window.WebSocket = class extends WebSocket {
      constructor(...args) { super(...args); window.signal = this }
    }
  })
  await host.goto('http://127.0.0.1:'+port+'/link/demo/')
  await host.waitForFunction(()=>window.link)
  const join = await host.evaluate(()=>link.joinUrl)
  await host.evaluate(()=>{
    window.samples = [[],[]]
    window.times = [[],[]]
    link.on('change',p=>{
      if (p.rtt !== null && samples[p.slot].at(-1) !== p.rtt) samples[p.slot].push(p.rtt)
      if (p.lastInput !== null && times[p.slot].at(-1) !== p.lastInput) times[p.slot].push(p.lastInput)
    })
  })
  const wait = (fn,arg) => host.waitForFunction(fn,arg)
  const item = b.locator('[data-key=item]')
  await a.addInitScript(()=>{
    const rtcSend = RTCDataChannel.prototype.send
    RTCDataChannel.prototype.send = function(data) {
      if (window.dropInput && this.label === 'input') return
      return rtcSend.call(this,data)
    }
    window.WebSocket = class extends WebSocket {
      constructor(...args) { super(...args); window.padSocket = this }
    }
  })
  await a.goto(join)
  await wait(()=>link.pads[0]?.transport === 'rtc')
  await b.goto(join)
  await wait(()=>link.pads[1]?.connected)
  if (!safari) await wait(()=>link.pads[1]?.transport === 'rtc')
  // The start card. Both phones have a sensor that says nothing yet, so
  // only their sticks steer.
  await enter(a)
  await enter(b)
  await a.getByText('No tilt sensor · the stick steers').waitFor()
  if (process.env.SHOTS) {
    await host.screenshot({path:'../.work/host.png'})
    await a.screenshot({path:'../.work/controller.png'})
    await host.locator('canvas').screenshot({path:'../.work/code.png'})
  }
  console.log('Initial transports',await host.evaluate(()=>link.pads.map(p=>p.transport)))
  // Real touch contacts on the phone DOM. One thumb pushes the stick into
  // its corner: gas and full left lock. This host has not said that it reads
  // levels, so gas arrives as a plain key.
  const cdp = await a.context().newCDPSession(a)
  const touch = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const zone = await a.locator('#stick').boundingBox()
  const rest = {x:zone.x+zone.width/2,y:zone.y+zone.height/2,id:0}
  await touch('touchStart',[rest])
  const reach = await a.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
  const points = [{x:rest.x-reach*1.1,y:rest.y-reach*1.1,id:0}]
  await touch('touchMove',points)
  await wait(()=>link.pads[0].input.gas && !link.pads[0].input.axes && link.pads[0].input.steer < -.85 && !link.pads[1].input.gas)
  await host.evaluate(()=>{times[0]=[]})
  await wait(()=>times[0].length>=90)
  const hz = await host.evaluate(()=>1000*(times[0].length-1)/(times[0].at(-1)-times[0][0]))
  console.log('Held input Hz',hz.toFixed(1))
  assert.ok(hz>45 && hz<72)
  // The other thumb comes down on Drift, rolls onto Drink and back.
  const middle = async key => {
    const box = await a.locator('[data-key='+key+']').boundingBox()
    return {x:box.x+box.width/2,y:box.y+box.height/2,id:1}
  }
  await touch('touchStart',[points[0],await middle('drift')])
  await wait(()=>link.pads[0].input.gas && link.pads[0].input.drift && link.pads[0].input.steer < -.85)
  await touch('touchMove',[points[0],await middle('item')])
  await wait(()=>link.pads[0].input.gas && link.pads[0].input.drift && link.pads[0].input.item)
  await touch('touchMove',[points[0],await middle('drift')])
  await wait(()=>link.pads[0].input.gas && link.pads[0].input.drift && !link.pads[0].input.item && link.pads[0].input.steer < -.85)
  // Stop input while leaving the channel, heartbeat and pressed pointers intact.
  await a.evaluate(()=>{ window.dropInput = true })
  await wait(()=>link.pads[0].connected && link.pads[0].age > 350 &&
    !link.pads[0].input.gas && !link.pads[0].input.drift && !link.pads[0].input.steer)
  console.log('Neutral on silent input loss')
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await a.evaluate(()=>{ window.dropInput = false })
  await wait(()=>link.pads[0].age < 200)
  await wait(()=>!link.pads[0].input.gas && !link.pads[0].input.steer && !link.pads[0].input.drift)
  await b.locator('#ready').tap()
  await wait(()=>link.pads[1].ready)
  await host.locator('article button').first().click()
  await a.getByText('Player 1 · Rumble').waitFor()
  await a.locator('#menu').tap()
  await a.locator('[data-key=ok]').hover()
  await a.mouse.down()
  await wait(()=>link.pads[0].input.ok)
  await a.mouse.up()
  await a.locator('#menu').tap()
  // The sensor of the first phone comes to life, held sideways: tilting
  // steers, Centre takes a new neutral, and the stick adds to the tilt.
  const tilt = wheel => a.evaluate(({beta,gamma})=>hold(beta,gamma),pose(wheel))
  await tilt(0)
  await a.locator('#recentre:enabled').waitFor()
  await wait(()=>link.pads[0].input.steer === 0)
  await tilt(15)
  await wait(()=>link.pads[0].input.steer > .33 && link.pads[0].input.steer < .39)
  await tilt(-40)
  await wait(()=>link.pads[0].input.steer === -1)
  await tilt(10)
  await wait(()=>link.pads[0].input.steer > .18 && link.pads[0].input.steer < .24)
  await a.locator('#recentre').tap()
  await wait(()=>link.pads[0].input.steer === 0)
  await tilt(25)
  await wait(()=>link.pads[0].input.steer > .3)
  const push = await stick(a,-1,1)
  await wait(()=>link.pads[0].input.steer < -.5 && link.pads[0].input.steer > -.75)
  await tilt(10)
  await wait(()=>link.pads[0].input.steer === -1)
  await push(0,0)
  await a.mouse.up()
  await wait(()=>link.pads[0].input.steer === 0 && !link.pads[0].input.gas)
  // The settings no longer ask which of the two steers.
  await a.locator('#gear').tap()
  assert.deepEqual(await a.evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(el=>el.offsetWidth).map(el=>el.id)),
    ['sense','side','full','volume','rename','done'])
  // They rest for a moment after they open.
  await a.waitForTimeout(450)
  await a.locator('#done').tap()
  await a.evaluate(()=>steady(false))
  await wait(()=>samples[0].length>=6)
  // Stall negotiation, preserving the real fallback timer and the same storage.
  await b.addInitScript(()=>{
    if (window.RTCPeerConnection)
      RTCPeerConnection.prototype.setRemoteDescription = () => new Promise(()=>{})
  })
  await host.evaluate(()=>{
    window.oldPad = link.pads[1]
    samples[1]=[]
  })
  const started = Date.now()
  await b.reload()
  await wait(()=>link.pads[1] && link.pads[1] !== oldPad && !oldPad.connected && link.pads[1].transport === 'relay')
  console.log('Resumed slot 1, relay after',Date.now()-started,'ms')
  // The start card again.
  await enter(b)
  await item.hover()
  await b.mouse.down()
  await wait(()=>link.pads[1].input.item && !link.pads[0].input.item)
  await b.mouse.up()
  await wait(()=>!link.pads[1].input.item)
  await host.evaluate(()=>link.pads[1].send({message:'Relay event'}))
  await b.getByText('Relay event').waitFor()
  await wait(()=>samples[1].length>=6)
  const samples = await host.evaluate(()=>window.samples)
  for (const [i,list] of samples.entries()) {
    list.sort((a,b)=>a-b)
    const q = f=>list[Math.ceil(f*list.length)-1].toFixed(2)
    console.log(i?'Relay':'RTC','RTT ms, n='+list.length,'p50='+q(.5),'p95='+q(.95))
  }
  await host.evaluate(()=>{ window.original = link.pads[0] })
  await stick(a)
  await wait(()=>original.input.gas)
  await a.evaluate(()=>{ window.oldSocket=padSocket; padSocket.close() })
  await a.waitForFunction(()=>padSocket !== oldSocket && padSocket.readyState === 1)
  await host.waitForTimeout(500)
  await wait(()=>original === link.pads[0] && original.connected && original.input.gas && original.age < 150)
  await host.evaluate(()=>{ window.oldSignal=signal; signal.close() })
  await wait(()=>signal !== oldSignal && signal.readyState === 1)
  await wait(()=>original === link.pads[0] && original.connected && original.input.gas && original.age < 150)
  console.log('Both signalling sockets reconnected with RTC still driving')
  await a.mouse.up()
  await wait(()=>!original.input.gas)
  await a.reload()
  await wait(()=>!original.connected && link.pads[0]?.transport === 'rtc' && link.pads[1]?.transport === 'relay')
  await host.reload()
  await host.waitForFunction(()=>window.link?.pads[0]?.transport === 'rtc' && link.pads[1]?.transport === 'relay')
  assert.equal(await host.evaluate(()=>link.joinUrl),join)
  console.log('Host reload restored the room and both pads')
  await host.evaluate(()=>link.lock())
  await wait(()=>link.locked)
  await host.evaluate(()=>link.pads[0].kick())
  await wait(()=>!link.pads[0])
  await a.getByText('Removed by host',{exact:true}).last().waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS')
} finally {
  await safari?.close()
  await browser?.close()
  server.shutdown()
}
