import {chromium,webkit} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {blockAnalytics,firstLayout} from './network.js'
import {createServer} from '../server/server.js'

const server = createServer()
const errors = []
let browser, safari
try {
  server.listen(8642,'127.0.0.1')
  await once(server,'listening')
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  if (process.env.WEBKIT) safari = await webkit.launch({executablePath:process.env.WEBKIT})
  async function page(mobile = false, engine = browser) {
    const p = await engine.newPage({viewport:mobile ? {width:844,height:390} : {width:1366,height:768},
      hasTouch:mobile, isMobile:mobile})
    await blockAnalytics(p)
    await firstLayout(p)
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
  await host.goto('http://127.0.0.1:8642/link/demo/')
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
  const gas = a.locator('[data-key=gas]')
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
  if (process.env.SHOTS) {
    await host.screenshot({path:'../.work/host.png'})
    await a.screenshot({path:'../.work/controller.png'})
    await host.locator('canvas').screenshot({path:'../.work/code.png'})
  }
  console.log('Initial transports',await host.evaluate(()=>link.pads.map(p=>p.transport)))
  // Real simultaneous touch contacts on the phone DOM.
  const cdp = await a.context().newCDPSession(a)
  const box = await gas.boundingBox(), wheel = await a.locator('#wheel').boundingBox()
  const points = [{x:box.x+box.width/2,y:box.y+box.height/2,id:0},
    {x:wheel.x+wheel.width*.18,y:wheel.y+wheel.height/2,id:1}]
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await wait(()=>link.pads[0].input.gas && link.pads[0].input.steer < -.85 && !link.pads[1].input.gas)
  await host.evaluate(()=>{times[0]=[]})
  await wait(()=>times[0].length>=90)
  const hz = await host.evaluate(()=>1000*(times[0].length-1)/(times[0].at(-1)-times[0][0]))
  console.log('Held input Hz',hz.toFixed(1))
  assert.ok(hz>45 && hz<72)
  const drift = await a.locator('[data-key=drift]').boundingBox()
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[
    {x:drift.x+drift.width/2,y:drift.y+drift.height/2,id:0},points[1]]})
  await wait(()=>link.pads[0].input.gas && link.pads[0].input.drift && link.pads[0].input.steer < -.85)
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
  // Simulate the iOS permission gesture and a landscape sensor, then calibrate.
  await a.evaluate(()=>{
    Object.defineProperty(screen.orientation,'angle',{value:90})
    window.mockOrientation = beta=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma:0}))
    DeviceOrientationEvent.requestPermission = async ()=>'granted'
  })
  await a.locator('#tilt').tap()
  await a.locator('#center').waitFor()
  await a.evaluate(()=>mockOrientation(180))
  await wait(()=>link.pads[0].input.steer === 0)
  await a.evaluate(()=>mockOrientation(170))
  await wait(()=>link.pads[0].input.steer > .25 && link.pads[0].input.steer < .32)
  await a.evaluate(()=>mockOrientation(34))
  await wait(()=>link.pads[0].input.steer === 1)
  await a.locator('#center').tap()
  await wait(()=>link.pads[0].input.steer === 0)
  await a.locator('#tilt').tap()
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
  await gas.hover()
  await a.mouse.down()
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
