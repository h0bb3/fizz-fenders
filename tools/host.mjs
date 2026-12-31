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
 // Finish through the normal scoring and film in each mode.
 const finish=()=>tv.evaluate(()=>{
  countdown=0
  time=chase?chaseLength-.1:42
  player.s=finishLine-2
  player.v=50
  player.next=99
 })
 const frames=()=>tv.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const chosen=()=>tv.evaluate(()=>document.activeElement.closest('#rematch button')?.id||'')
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
   await finish()
   if(action==='phone'){
    await home.waitFor()
    assert.ok(await home.isDisabled())
    const r=await home.boundingBox()
    const touch=()=>phone.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
    await touch()
    await phone.waitForFunction(()=>!document.getElementById('goHome').disabled)
    assert.equal(await tv.evaluate(()=>phaseName()),'results')
    // A phone steers its kart, never the choice on the result screen.
    await tv.locator('#rematch').waitFor()
    for(let i=0;i<3;i++){
     await tv.evaluate(()=>{phones[0].pad.input.steer=1;phone[0]|=8})
     await frames()
    }
    assert.equal(await chosen(),'','The phone chose a button')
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
   await frames()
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
 // Choose between the two buttons with the keyboard alone.
 await tv.mouse.move(5,5)
 const pink=id=>tv.evaluate(id=>getComputedStyle($(id)).backgroundColor===getComputedStyle($('over').firstElementChild).borderBottomColor,id)
 const labels=()=>tv.evaluate(()=>[...document.querySelectorAll('#rematch button kbd')].filter(k=>k.offsetWidth).map(k=>k.textContent))
 const press=async key=>{await tv.keyboard.press(key);await frames()}
 for(let mode=0;mode<4;mode++){
  await tv.evaluate(id=>selectMode(id),mode)
  await press('Enter')
  await tv.waitForFunction(()=>state==='playing')
  // Steering held over the line repeats, but chooses nothing. Enter still races.
  await tv.keyboard.down('ArrowRight')
  await finish()
  await tv.locator('#rematch').waitFor()
  for(let i=0;i<3;i++){
   await tv.keyboard.down('ArrowRight')
   await frames()
   assert.equal(await chosen(),'','Steering held over the line chose a button')
  }
  await tv.keyboard.up('ArrowRight')
  await frames()
  assert.equal(await chosen(),'')
  await press('Enter')
  await tv.waitForFunction(()=>state==='playing')
  assert.equal(await tv.evaluate(()=>heat),mode===1?1:0)
  await finish()
  await tv.locator('#rematch').waitFor()
  for(const [key,id] of [['ArrowRight','toGarage'],['ArrowLeft','again'],['Tab','toGarage'],['Tab','again'],['ArrowRight','toGarage']]){
   await press(key)
   assert.equal(await chosen(),id,key+' on the result screen')
   assert.ok(await pink(id))
   assert.deepEqual(await labels(),id==='again'?['ENTER','Q']:['R','ENTER'])
  }
  // A mouse on the other button looks different, and its click means that button.
  const before=await tv.evaluate(()=>({heat,totals:totals.join()}))
  await tv.locator('#again').hover()
  assert.ok(await pink('toGarage')&&!await pink('again'))
  await tv.locator('#again').click()
  await tv.waitForFunction(()=>state!=='won'&&state!=='over')
  assert.deepEqual(await tv.evaluate(()=>({state,heat,totals:totals.join()})),
   {state:'playing',heat:mode===1?2:0,totals:before.totals},'A click on Race again followed the keyboard choice')
  if(mode===1)assert.match(before.totals,/[1-9]/)
  await tv.mouse.move(5,5)
  await finish()
  await tv.locator('#rematch').waitFor()
  // Two keys before the same frame only choose. Enter needs a choice that was on screen.
  for(const [keys,id] of [[['Enter','ArrowRight'],'toGarage'],[['Enter','ArrowLeft'],'again'],[['ArrowRight','Enter'],'toGarage'],[['ArrowLeft','Enter'],'again'],[['Tab','Enter'],'toGarage']]){
   await tv.evaluate(keys=>{for(const type of ['keydown','keyup'])for(const code of keys)dispatchEvent(new KeyboardEvent(type,{code}))},keys)
   await frames()
   assert.ok(await tv.evaluate(()=>state==='won'||state==='over'),keys.join(' and ')+' in one frame left the result screen')
   assert.equal(await chosen(),id)
  }
  // Leaving clears the choice at once, not when the browser next lays out the page.
  assert.ok(await tv.evaluate(()=>{
   const was=state
   show('title')
   const clear=document.activeElement===document.body
   show(was)
   return clear
  }))
  // Tips swallow the key that closes them.
  await press('Slash')
  assert.equal(await tv.evaluate(()=>state),'help')
  await press('ArrowRight')
  assert.ok(await tv.evaluate(()=>state==='over'||state==='won'))
  assert.equal(await chosen(),'')
  await press('ArrowRight')
  await press('Enter')
  assert.ok(await tv.evaluate(id=>state==='title'&&modeId===id&&!heat&&!reelBusy(),mode),'Enter on Garage did not open the garage')
 }
 console.log('Garage via arrows, Tab and Enter passed in all four modes')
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
