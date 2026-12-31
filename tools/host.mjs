// The TV gets no local input until after the phone has raced and returned.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {createServer} from '../link/server/server.js'
import {blockAnalytics,enter} from '../link/test/network.js'

const {chromium}=createRequire(new URL('../link/package.json',import.meta.url))('playwright-core')
const port=Number(process.env.SOFA_PORT||8646),server=createServer()
// --garage runs the results regression alone, including on versions
// with no sound button or lap display on the phone.
const garageOnly=process.argv.includes('--garage')
let browser
try{
 server.listen(port,'127.0.0.1')
 await once(server,'listening')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--mute-audio','--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
   '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
 const tv=await browser.newPage({viewport:{width:1440,height:900}})
 const phone=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
 for(const page of [tv,phone]){
  await blockAnalytics(page)
  page.setDefaultTimeout(10000)
 }
 await tv.addInitScript(()=>sessionStorage.setItem('fizz-fenders:invite:/','yes'))
 await phone.addInitScript(()=>{Element.prototype.requestFullscreen=async()=>{}})
 await tv.goto('http://127.0.0.1:'+port+'/#seed=5&iris=0&cards=0&weave=0')
 await tv.locator('#qr canvas').waitFor()
 await phone.goto(await tv.locator('#qr').getAttribute('href'))
 await enter(phone,'stick')
 await phone.locator('#cast .pick').first().waitFor()
 const hint=tv.locator('#enableSound')
 if(!garageOnly){
  const qr=await tv.locator('#qr').boundingBox()
  const box=await hint.boundingBox()
  assert.ok(box.y+box.height<qr.y)
 }
 const tap=id=>phone.locator('#'+id).tap()
 const home=phone.locator('#goHome')
 for(const action of ['phone','Q','click','burst']){
  for(let mode=0;mode<4;mode++){
   await tv.evaluate(id=>selectMode(id),mode)
   if(action==='phone'){
    await tap('ready')
    await tap('start')
   }else await tv.locator('#go').click()
   await tv.waitForFunction(()=>state==='playing')
   if(!garageOnly&&action==='phone')assert.ok(await hint.isVisible())
   if(!garageOnly&&action==='phone'&&mode<2){
    const total=await tv.evaluate(()=>laps)
    const label=phone.locator('#place')
    await label.filter({hasText:'Lap 1/'+total}).waitFor()
    await tv.evaluate(()=>{
     countdown=0
     player.lap=laps-1
     player.s=finishLine-lengthM-1
     player.v=50
    })
    await label.filter({hasText:'Lap '+total+'/'+total}).waitFor()
   }
   // Finish through the normal scoring and film in each mode.
   await tv.evaluate(()=>{
    countdown=0
    time=chase?chaseLength-.1:42
    player.s=finishLine-2
    player.v=50
    player.next=99
   })
   if(action==='phone'){
    await home.waitFor()
    assert.ok(await home.isDisabled())
    const r=await home.boundingBox()
    const touch=()=>phone.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
    await touch()
    await phone.waitForFunction(()=>!document.getElementById('goHome').disabled)
    assert.equal(await tv.evaluate(()=>phaseName()),'results')
    await touch()
    await phone.locator('#ready').waitFor()
    await touch()
    await tv.waitForFunction(()=>state==='title'&&!room.locked)
    assert.ok(await tv.evaluate(()=>!phones[0].ready&&!_audio))
   }else{
    await tv.locator('#rematch').waitFor()
    if(action==='Q'){
     await tv.keyboard.press('q')
     await tv.waitForFunction(()=>state==='title')
     await tv.keyboard.press('q')
    }else{
     // Hit-test the displayed shortcut. A programmatic click misses fall-through to the canvas.
     const burst=action==='burst'
     const r=await tv.locator(burst?'#toGarage':'#rematch kbd').last().boundingBox()
     const click=()=>tv.mouse.click(r.x+r.width*(burst ? .65 : .5),r.y+r.height/2)
     await click()
     await tv.waitForFunction(()=>state==='title')
     await click()
     if(burst)await click()
    }
   }
   await tv.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   assert.ok(await tv.evaluate(id=>state==='title'&&modeId===id&&!heat&&!reelBusy()&&player.model===0,mode))
  }
  if(action==='phone'){
   if(!garageOnly){
    await hint.click()
    await tv.waitForFunction(()=>_audio?.state==='running'&&$('enableSound').hidden)
    await tv.evaluate(()=>_audio.suspend())
    await hint.waitFor()
    await tv.keyboard.press('k')
    await hint.waitFor({state:'hidden'})
   }
   await tv.locator('#leaveRoom').click()
   await tv.waitForFunction(()=>!room&&!phones[0])
  }
  console.log('Garage via',action,'passed in all four modes')
 }
 if(!garageOnly){
  // Hit-test the actual slider through the pause overlay.
  await tv.keyboard.press('Enter')
  await tv.waitForFunction(()=>state==='playing')
  await tv.keyboard.press('Escape')
  const knob=tv.locator('#volume input')
  await knob.waitFor()
  const r=await knob.boundingBox()
  await tv.mouse.click(r.x+1,r.y+r.height/2)
  await tv.waitForFunction(()=>saved.get('volume')===0&&$('enableSound').innerText.includes('Volume 0'))
  await tv.mouse.click(r.x+r.width-1,r.y+r.height/2)
  await tv.waitForFunction(()=>saved.get('volume')===1&&$('enableSound').hidden&&state==='paused')
  // Start without a host gesture. Check both split layouts and the film clock.
  await tv.reload()
  await tv.waitForFunction(()=>!!player)
  const sizes=[[960,540],[1280,720],[1440,900],[1920,1080]]
  for(const n of [4,2]){
   await tv.evaluate(n=>{show('title');chooseSeats(n);startRound()},n)
   await tv.waitForFunction(n=>views===n&&!$('hud').hidden,n)
   for(const [width,height] of sizes){
    await tv.setViewportSize({width,height})
    await tv.waitForFunction(()=>parseFloat($('hud').style.width)===Math.floor(innerWidth/2))
    const box=await hint.boundingBox()
    const map=await tv.locator('[data-field="map"]').nth(n===4?2:0).boundingBox()
    assert.ok(box.x>0&&box.x+box.width<width/2&&box.y>height/2&&box.y+box.height<map.y)
   }
  }
  await tv.evaluate(()=>{
   countdown=0;time=42
   for(const p of cars){p.s=finishLine-5-p.i;p.v=48}
  })
  await tv.locator('#rematch').waitFor()
  await tv.evaluate(()=>_held.add('KeyC'))
  await tv.locator('#review').waitFor()
  for(const [width,height] of sizes){
   await tv.setViewportSize({width,height})
   const header=await tv.locator('#review header').boundingBox()
   assert.ok((await hint.boundingBox()).y>header.y+header.height)
  }
  console.log('Sound hint clears split views and Finish Cam header')
 }
}finally{
 await browser?.close()
 server.shutdown()
}
