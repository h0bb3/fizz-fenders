import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,firstLayout} from './network.js'

const live=process.env.LIVE==='1'
const port=Number(process.env.SOFA_PORT||8646)
const root=live?'https://h0bb3.github.io/fizz-fenders/':'http://127.0.0.1:'+port+'/'
const server=live?null:createServer()
let browser
try {
  if(server){
    server.listen(port,'127.0.0.1')
    await once(server,'listening')
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
      '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
  for(const transport of ['rtc','relay'])await race(transport)
} finally {
  await browser?.close()
  server?.shutdown()
}

async function race(transport){
  const errors=[],pads=[]
  async function page(mobile=false){
    const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},
      isMobile:mobile,hasTouch:mobile})
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>{errors.push(e);console.error(e)})
    await blockAnalytics(p)
    await firstLayout(p)
    await p.addInitScript(relay=>{
      if(relay)window.RTCPeerConnection=undefined
      window.rumbles=[]
      window.wakeRequests=0
      Object.defineProperty(navigator,'wakeLock',{value:{async request(type){
        if(type==='screen')window.wakeRequests++
        return {released:false,async release(){this.released=true}}
      }}})
      Object.defineProperty(navigator,'vibrate',{value:n=>rumbles.push(n)})
    },transport==='relay')
    return p
  }
  const tv=await page()
  const wait=(fn,arg)=>tv.waitForFunction(fn,arg)
  const tap=(i,id)=>pads[i].locator('#'+id).tap()
  const shot=async(p,id)=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+id+'.png'})
  }
  async function checkLayout(p,width,height){
    await p.setViewportSize({width,height})
    const clipped=await p.evaluate(()=>{
      const all=[...document.querySelectorAll('button,#wheel,#number,#place,#title')]
      return all.filter(el=>{
        const r=el.getBoundingClientRect()
        if(!r.width)return false
        return r.top<0||r.bottom>innerHeight||r.left<18||r.right>innerWidth-18||
          (el.matches('button,#wheel')&&(r.width<44||r.height<44))
      }).map(el=>el.id||el.textContent)
    })
    assert.deepEqual(clipped,[],width+'×'+height)
  }
  try{
    await tv.goto(root+'#seed=5')
    await wait(()=>!!document.querySelector('#openPhones')?.onclick)
    await tv.evaluate(()=>{
      window.starts=[]
      window.goatcounter={count:e=>starts.push(e.path)}
    })
    // A previous visit from this address can already own the automatic
    // preview. In that case the server offers a manual invitation.
    if(live)await wait(()=>room?.code || !document.querySelector('#openPhones').disabled)
    if(!await tv.evaluate(()=>!!room))await tv.locator('#openPhones').click()
    await wait(()=>room?.code)
    const url=await tv.locator('#qr').getAttribute('href')
    assert.ok(url.startsWith(root+'pad/#'))
    await shot(tv,'invite')
    const openTips=async(garage=false)=>{
      await tv.keyboard.press('/')
      await wait(()=>state==='help')
      await pads[0].getByText(garage?'Tips on TV':'On the big screen').waitFor()
      assert.ok(await pads[0].locator('#next').isHidden())
    }
    for(let i=0;i<4;i++){
      const p=await page(true)
      pads.push(p)
      if(i===1){
        await openTips(true)
        await p.goto(url)
        await wait(t=>seats===2 && room.pads[1]?.transport===t && connectedPads.has(1),transport)
        await p.getByText('Tips on TV').waitFor()
        await p.goto('about:blank')
        await wait(()=>state==='help' && seats===1 && !phones[1] && connectedPads.size===1)
        await tv.keyboard.press('/')
        await wait(()=>state==='title' && !room.locked)
        console.log(transport,'guest joined and left during garage tips')
      }
      if(i===3){
        await p.goto(root+'pad/')
        await p.fill('#room',url.split('#')[1])
        await p.locator('form button').tap()
      }else await p.goto(url)
      await wait(([i,t])=>room.pads[i]?.transport===t && connectedPads.has(i),[i,transport])
      await p.locator('#driver').waitFor()
    }
    await shot(tv,'joined')
    await shot(pads[0],'garage')
    await wait(()=>document.getElementById('phoneWait').textContent.includes('P4'))
    await tv.keyboard.press('Enter')
    await tv.waitForTimeout(100)
    assert.equal(await tv.evaluate(()=>state),'title')
    await wait(()=>_audio?.state==='running'&&wakeRequests>0)
    // The band has to come from this server too: a missing file leaves the game silent.
    await wait(()=>soundFrame.check().tune&&soundFrame.check().buffers.race)
    assert.equal(await tv.evaluate(()=>soundFrame.check().failed),'')
    await shot(tv,'waiting')
    await checkLayout(pads[2],568,320)
    assert.equal(await pads[2].evaluate(()=>wakeRequests),1)
    await shot(pads[2],'third')
    await pads[2].getByText('Zing',{exact:true}).first().waitFor()
    if(await pads[0].locator('#speed').isVisible()){
      assert.ok(await pads[1].locator('#speed').isDisabled())
      await tap(0,'speed')
      await wait(()=>classId===2)
      await pads[0].waitForFunction(()=>document.querySelector('#speed').textContent==='Geyser')
      await pads[0].waitForTimeout(100)
      await tap(0,'speed')
      await wait(()=>classId===0)
      await pads[0].waitForTimeout(100)
      await tap(0,'speed')
      await wait(()=>classId===1)
    }
    await tap(1,'driver')
    await wait(()=>crew[1]===2)
    for(const id of [4,5]){
      const name=await tv.evaluate(i=>roster[i].name,id)
      await tap(3,'driver')
      await wait(i=>crew[3]===i,id)
      await pads[3].waitForFunction(n=>document.querySelector('#driver span').textContent===n,name)
      await pads[3].waitForTimeout(100)
    }
    await tap(3,'kart')
    await wait(()=>carChoice[3]===(1+1)%vehicles.length)
    assert.ok(await pads[1].locator('#track').isDisabled())
    await tap(0,'track')
    await wait(()=>zone===1)
    await pads[0].waitForFunction(()=>document.querySelector('#track span').textContent.includes('Boil'))
    await tap(0,'mode')
    await wait(()=>cup)
    await Promise.all(pads.map((_,i)=>tap(i,'ready')))
    await wait(()=>readyToRace())
    await tap(0,'start')
    await wait(()=>state==='playing')
    if(transport==='rtc'){
      const skip=pads[0].getByText('Skip',{exact:true})
      await skip.waitFor()
      await pads[0].locator('#pause:enabled').waitFor()
      await skip.hover()
      await pads[0].mouse.down()
      await wait(()=>!reelBusy())
      await pads[0].getByText('Pause',{exact:true}).waitFor()
      await pads[0].locator('#pause:enabled').waitFor()
      await pads[0].mouse.up()
    }
    await Promise.all(pads.map((_,i)=>tap(i,'auto')))
    await wait(()=>state==='playing' && phone.every(bits=>bits&1))
    await shot(pads[0],'driving')
    await checkLayout(pads[2],568,320)
    await checkLayout(pads[1],740,300)
    assert.deepEqual(await tv.evaluate(()=>starts),['play','mode-grand-prix','pads-4'])
    console.log(transport,'four drivers, track, cup and start')
    await wait(()=>!reelBusy())
    await pads[0].getByText('Pause',{exact:true}).waitFor()
    // Hold the real steering slider and sample a thumb at 120 Hz.
    const wheel=pads[0].locator('#wheel')
    await wheel.hover()
    await pads[0].mouse.down()
    await wheel.evaluate(el=>{
      const box=el.getBoundingClientRect()
      window.steering=setInterval(()=>{
        const x=box.x+box.width*(.5+.24*Math.sin(performance.now()/400))
        el.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:x}))
      },1000/120)
    })
    await wait(()=>Math.abs(phones[0].pad.input.steer)>.2)
    await pads[0].waitForTimeout(5400)
    await tap(0,'pause')
    await wait(()=>state==='paused')
    await pads[0].evaluate(()=>clearInterval(window.steering))
    await pads[0].mouse.up()
    await openTips()
    assert.ok(await tv.evaluate(()=>room.locked && !garageOpenForPads()))
    await tv.keyboard.press('/')
    await wait(()=>state==='paused')
    await tap(0,'next')
    await wait(()=>state==='playing')
    await Promise.all(pads.map((_,i)=>tap(i,'auto')))
    await wait(()=>cars.slice(0,4).every(p=>p.throttle && p.v>5))
    // The data channel can stay open while snapshots silently stop.
    if(transport==='rtc'){
      await pads[0].evaluate(()=>{
        const send=RTCDataChannel.prototype.send
        RTCDataChannel.prototype.send=function(data){
          if(this.label!=='input')return send.call(this,data)
        }
      })
      await wait(()=>room.pads[0].connected && room.pads[0].age>350 &&
        !phone[0]&&!remoteFire[0]&&!player.throttle&&!player.drift&&!player.boost&&!player.autopilot)
    }
    await pads[0].goto('about:blank')
    await wait(()=>!connectedPads.has(0)&&!phone[0]&&!player.throttle&&!player.autopilot)
    await wait(()=>player.autopilot && player.assisted && player.v>10)
    assert.ok(await tv.evaluate(()=>performance.now()-phones[0].lost>=2000))
    await pads[0].goto(url)
    await wait(()=>connectedPads.has(0)&&!player.autopilot&&!phone[0])
    await tap(0,'auto')
    await wait(()=>phone.every(bits=>bits&1))
    console.log(transport,'neutral, CPU takeover and same-seat resume')
    // Advance the game's real fixed-step loop faster, keeping network timers
    // on wall time. Skip redundant GPU draws between the rendered frames.
    await tv.evaluate(()=>{
      renderer.setAnimationLoop(null)
      const render=renderRace
      let n=0
      renderRace=()=>{if(++n%45===0)render()}
      const timer=setInterval(()=>{
        frame(_last+100)
        if(state!=='playing'){
          clearInterval(timer)
          renderRace=render
          _last=undefined
          renderer.setAnimationLoop(frame)
        }
      },10)
    })
    await wait(()=>state==='won'||state==='over')
    assert.ok(await tv.evaluate(()=>cars.slice(0,4).every(p=>p.finish>0)))
    await pads[0].locator('#next').waitFor()
    assert.ok(await pads[0].locator('#next').isDisabled())
    const next=await pads[0].locator('#next').boundingBox()
    await pads[0].touchscreen.tap(next.x+next.width/2,next.y+next.height/2)
    await shot(pads[0],'finish')
    assert.ok(await tv.evaluate(()=>phaseName()==='results'))
    assert.ok(await pads[0].evaluate(()=>rumbles.length>0))
    assert.ok(await tv.evaluate(t=>room.pads.every(p=>p.transport===t),transport))
    await pads[3].locator('#rear').hover()
    await pads[3].mouse.down()
    await wait(()=>!document.querySelector('#review').hidden)
    await pads[3].mouse.up()
    await wait(()=>document.querySelector('#review').hidden)
    await openTips()
    assert.ok(await tv.evaluate(()=>room.locked && !garageOpenForPads()))
    await tv.keyboard.press('/')
    await wait(()=>phaseName()==='results')
    await tap(0,'next')
    await wait(()=>heat===1&&state==='playing'&&!reelBusy())
    await pads[0].getByText('Pause',{exact:true}).waitFor()
    await tap(0,'pause')
    await tap(0,'goHome')
    await wait(()=>state==='title')
    if(transport==='rtc'){
      await tv.locator('#leaveRoom').click()
      await tv.keyboard.press('1')
      await wait(()=>keyboardSeats===1)
      await tv.evaluate(()=>{
        window.buttons=[{pressed:true}]
        Object.defineProperty(navigator,'getGamepads',{value:()=>[
          {connected:true,index:0,mapping:'standard',axes:[0],buttons}
        ]})
      })
      await wait(()=>seats===2&&!!gamepads[1])
      await tv.locator('#openPhones').click()
      await wait(()=>room?.code)
      // Input can reach the host before the first garage update reaches P3.
      // Reproduce that ordering locally, without relying on machine load.
      if(!live)await tv.evaluate(()=>{
        const off=room.on('join',pad=>{
          off()
          const send=pad.send
          pad.send=data=>data.race?false:send(data)
          window.releaseGarage=()=>{pad.send=send;publishPhones()}
        })
      })
      await pads[0].goto(await tv.locator('#qr').getAttribute('href'))
      await wait(()=>connectedPads.has(2))
      if(live)await pads[0].locator('#start').waitFor()
      else assert.ok(await pads[0].locator('#start').isHidden())
      await tap(0,'ready')
      if(!live)await tv.evaluate(()=>window.releaseGarage())
      await wait(()=>phones[2]?.ready && leaderSeat()===2 && readyToRace())
      await tap(0,'start')
      await tap(0,'auto')
      await tv.keyboard.down('ArrowUp')
      await wait(()=>cars.slice(0,3).every(p=>p.throttle && p.v>5) && !cars[3].human && cars[3].v>5)
      await tv.keyboard.up('ArrowUp')
      await pads[0].waitForTimeout(1000)
      assert.equal(await pads[0].locator('#number').textContent(),'P3')
      assert.equal(await pads[0].evaluate(()=>document.documentElement.style.getPropertyValue('--accent')),'#ff7991')
      console.log('Keyboard, gamepad, phone and CPU share a race')
    }else{
      // A single centre-grid car reaches the pink can on the first rack.
      await tv.locator('#leaveRoom').click()
      await tv.locator('#openPhones').click()
      await wait(()=>room?.code)
      const pad=pads[0]
      await pad.goto(await tv.locator('#qr').getAttribute('href'))
      await pad.locator('#driver').waitFor()
      await tap(0,'ready')
      await tap(0,'start')
      await tap(0,'auto')
      await pad.getByText('Cap Quake',{exact:true}).waitFor()
      await pad.waitForFunction(()=>document.querySelector('#range').textContent.includes('in range'))
      const cdp=await pad.context().newCDPSession(pad)
      const points=[]
      for(const [id,part] of [['wheel',.9],['drift',.5]]){
        const {x,y,width,height}=await pad.locator('#'+id).boundingBox()
        points.push({id:points.length,x:x+width*part,y:y+height/2})
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
      await wait(()=>phone[0]===25&&player.pressure===1)
      await pad.getByText('100%',{exact:true}).waitFor()
      await shot(pad,'charged')
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(()=>player.boost>0&&player.driftPops>0)
      await tap(0,'drink')
      await wait(()=>player.pulse>0)
      await pad.waitForFunction(()=>rumbles.includes(55))
      console.log('Drink, target count, drift, pop vibration and item use passed')
    }
    assert.deepEqual(errors,[])
    console.log(transport,'full race, results, next heat and garage passed')
  }catch(e){
    console.error(await tv.evaluate(()=>({state,seats,zone,modeId,phone,transports:room?.pads.map(p=>p?.transport),time})).catch(()=>null))
    throw e
  }finally{
    await tv.evaluate(()=>room?.close()).catch(()=>{})
    await Promise.all([...pads,tv].map(p=>p.context().close()))
  }
}
