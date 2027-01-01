// Local only. Restart the signalling service with a fresh room store while
// a pair of browsers has live, independent RTC data channels.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,enter,stick} from './network.js'

const port=Number(process.env.PORT||8646)
const root='http://127.0.0.1:'+port+'/'
let server,browser
async function start(){
  server=createServer({grace:500,heartbeat:250})
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
}
try{
  await start()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist']})
  const tv=await browser.newPage()
  const pad=await browser.newPage({viewport:{width:740,height:320},isMobile:true,hasTouch:true})
  const errors=[]
  for(const page of [tv,pad]){
    await blockAnalytics(page)
    await page.addInitScript(()=>{
      // A headless browser has no screen for the pad to fill.
      if(location.pathname.includes('/pad/'))Element.prototype.requestFullscreen=async()=>{}
      const schedule=window.setTimeout
      window.setTimeout=(fn,ms,...args)=>schedule(fn,fn.name==='open'&&window.delayRetry ? 12000 : ms,...args)
      window.WebSocket=class extends WebSocket {
        constructor(...args){super(...args);window.signal=this}
      }
    })
    page.on('pageerror',err=>errors.push(err))
    page.setDefaultTimeout(12000)
  }
  await tv.goto(root)
  await tv.locator('#openPhones').click()
  await tv.waitForFunction(()=>room?.code)
  const url=await tv.locator('#qr').getAttribute('href')
  const join=async()=>{
    await pad.goto(url)
    await tv.waitForFunction(()=>room.pads[0]?.transport==='rtc' && connectedPads.size===1)
    // The start card. This phone has no motion sensor, so its stick steers.
    await enter(pad)
    await pad.locator('#cast .pick').first().waitFor()
  }
  await join()
  await tv.locator('#peers button').first().click()
  await tv.waitForFunction(()=>!phones.some(Boolean))
  await pad.locator('#end').getByText('Removed by host').waitFor()
  await pad.goto('about:blank')
  await join()
  const second=await browser.newPage()
  await blockAnalytics(second)
  const tips=async()=>{
    await tv.keyboard.press('/')
    await tv.waitForFunction(()=>state==='help'&&_helpFrom==='title')
    await pad.getByText('Tips on TV').waitFor()
    assert.ok(await pad.locator('#start').isDisabled())
    assert.ok(await pad.locator('#ready').isEnabled())
  }
  await tips()
  await second.goto(url)
  await tv.waitForFunction(()=>connectedPads.size===2 && seats===2)
  // Past the start card, where the guest can see it.
  await enter(second,false)
  assert.ok(await second.locator('#gate').isHidden())
  await second.getByText('Tips on TV').waitFor()
  await second.locator('#ready').click()
  await tv.waitForFunction(()=>phones[1].ready)
  const driver=await tv.evaluate(()=>crew[1])
  await pad.goto('about:blank')
  await tv.waitForFunction(()=>state==='help' && seats===1 && connectedPads.has(0) && phones[0]?.slot===1)
  assert.equal(await tv.evaluate(()=>crew[0]),driver)
  await tv.keyboard.press('/')
  await second.locator('#start:enabled').waitFor()
  assert.equal(await second.locator('#number b').textContent(),'P1')
  await tv.keyboard.press('t')
  await tv.waitForFunction(()=>trial && !phones[1])
  await tv.keyboard.press('t')
  await tv.waitForFunction(()=>!trial)
  console.log('Garage tips admitted P2, released P1, kept the driver and allowed Time Trial')
  // Lose the host socket between leave and vacant. No server message will
  // repeat the vacancy when signalling resumes.
  await tv.evaluate(()=>{
    const off=room.on('leave',()=>{
      off()
      window.delayRetry=true
      window.oldSignal=signal
      signal.close()
    })
  })
  await second.close()
  await tv.waitForFunction(()=>!connectedPads.size && $('join').hidden)
  await tv.waitForTimeout(1000)
  assert.ok(await tv.evaluate(()=>!!phones[0]))
  await tv.waitForFunction(()=>!phones.some(Boolean))
  assert.ok(await tv.evaluate(()=>!connectedPads.size && $('join').hidden))
  await tv.waitForFunction(()=>signal!==oldSignal && !$('join').hidden)
  await tv.evaluate(()=>window.delayRetry=false)
  console.log('Missing vacancy recovered after the garage reservation')
  await join()
  await pad.locator('#ready').tap()
  await tv.waitForFunction(()=>document.querySelector('#peers button').classList.contains('ready'))
  const rect=await tv.locator('#peers button').first().boundingBox()
  await tv.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
  await tv.waitForTimeout(100)
  assert.ok(await tv.evaluate(()=>state==='title'&&!reelBusy()))
  await tips()
  await tv.evaluate(()=>{window.oldSignal=signal;signal.close()})
  await tv.waitForFunction(()=>signal!==oldSignal && signal.readyState===1 && !$('join').hidden)
  assert.ok(await tv.evaluate(()=>!room.locked))
  await tv.keyboard.press('/')
  await pad.locator('#start:enabled').waitFor()
  // A direct controller keeps its ready seat even when only the
  // signalling socket is missing for longer than the old eight seconds.
  await tv.evaluate(()=>{window.inGarage=room.pads[0]})
  await pad.evaluate(()=>{window.delayRetry=true;window.oldSignal=signal;signal.close()})
  await tv.waitForTimeout(12500)
  await pad.waitForFunction(()=>signal!==oldSignal&&signal.readyState===1)
  await pad.evaluate(()=>window.delayRetry=false)
  assert.ok(await tv.evaluate(()=>room.pads[0]===inGarage&&phones[0].ready&&inGarage.age<350))
  console.log('Garage kept the same active direct seat across a 12 second signalling outage')
  const strayTap=async action=>{
    const button=pad.getByText(action,{exact:true})
    await button.waitFor()
    const {x,y,width,height}=await button.boundingBox()
    assert.ok(await button.isDisabled())
    await pad.touchscreen.tap(x+width/2,y+height/2)
  }
  await pad.locator('#start').tap()
  await tv.waitForFunction(()=>reel.act==='shut')
  await pad.waitForTimeout(100)
  await pad.locator('#start').tap()
  await strayTap('Skip')
  await pad.getByText('Skip',{exact:true}).tap()
  await strayTap('Pause')
  await tv.waitForTimeout(620)
  assert.ok(await tv.evaluate(()=>state==='playing'&&!reelBusy()))
  await pad.getByText('Pause',{exact:true}).waitFor()
  // The thumb stays on the stick, pushed up, through everything below.
  await stick(pad)
  await tv.waitForFunction(()=>player.throttle&&padAxes[0].active&&padAxes[0][0]===1)
  // The direct data channels stay up while signalling is unavailable.
  await tv.evaluate(()=>{window.original=room.pads[0]})
  for(const pages of [[pad],[pad,tv]]){
    for(const page of pages)await page.evaluate(()=>{
      window.delayRetry=true
      window.oldSignal=signal
      signal.close()
    })
    await tv.waitForTimeout(12500)
    for(const page of pages)await page.waitForFunction(()=>signal!==oldSignal&&signal.readyState===1)
    for(const page of pages)await page.evaluate(()=>window.delayRetry=false)
    assert.ok(await tv.evaluate(()=>original===room.pads[0] && original.age<350 &&
      player.throttle && !player.autopilot && !player.assisted))
  }
  console.log('Direct input survived 12 seconds without phone and then both signalling sockets')
  server.shutdown()
  await tv.waitForTimeout(1400)
  await start()
  await tv.waitForFunction(()=>document.querySelector('#openPhones').textContent.includes('Direct only'))
  await pad.mouse.up()
  await tv.waitForFunction(()=>!player.throttle)
  await stick(pad)
  await tv.waitForFunction(()=>player.throttle && !player.autopilot && room.pads[0].transport==='rtc')
  await pad.locator('#pause').tap()
  await pad.locator('#goHome').tap()
  await tv.locator('#openPhones').click()
  await tv.waitForFunction(()=>!room)
  await pad.locator('#end').waitFor()
  assert.deepEqual(errors,[])
  console.log('Seat removal, vacancy, direct play through service restart and clean exit passed')
}finally{
  await browser?.close()
  server?.shutdown()
}
