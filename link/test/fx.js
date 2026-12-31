// The phone's own sounds: from a cue in the race to a sound in the right phone.
// Real Web Audio in a muted browser, two phones, direct and forced relay.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics} from './network.js'

const port=Number(process.env.SOFA_PORT||8646)
const root='http://127.0.0.1:'+port+'/'
const server=createServer()
let browser
try {
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
      '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
  for(const transport of ['rtc','relay'])await sounds(transport)
} finally {
  await browser?.close()
  server.shutdown()
}

async function sounds(transport){
  const errors=[],pages=[]
  async function page(viewport,mobile,layout){
    const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile})
    pages.push(p)
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>{errors.push(e);console.error(e)})
    await blockAnalytics(p)
    await p.addInitScript(([relay,layout])=>{
      if(relay)window.RTCPeerConnection=undefined
      // What a phone kept that last used the first layout, which is gone.
      if(layout)try{localStorage.setItem('layout',layout)}catch{}
      Element.prototype.requestFullscreen=async()=>{}
      // Write down what starts, with the wall clock.
      window.started=[]
      window.contexts=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...a){
        started.push({at:performance.timeOrigin+performance.now(),length:this.buffer.duration,rate:this.playbackRate.value})
        return start.apply(this,a)
      }
      window.AudioContext=class extends AudioContext{constructor(...a){super(...a);contexts++}}
      // A meter on what reaches the speaker.
      const join=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(to,...a){
        if(to instanceof AudioDestinationNode){window.meter=this.context.createAnalyser();join.call(this,meter)}
        return join.call(this,to,...a)
      }
      window.level=()=>{const x=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))}
      // Hold back what the big screen sends, in order, as a bad network does.
      window.held=null
      window.release=()=>{const all=held;window.held=null;for(const send of all)send()}
      for(const Channel of [window.RTCDataChannel,WebSocket])if(Channel){
        const send=Channel.prototype.send
        Channel.prototype.send=function(data){
          if(held&&this.label!=='input')held.push(()=>send.call(this,data))
          else return send.call(this,data)
        }
      }
    },[transport==='relay',layout])
    return p
  }
  const check=p=>p.evaluate(async()=>(await import('./sound.js')).check())
  // waitForFunction takes the promise of an async condition for a yes, so ask from here.
  async function until(p,what){
    for(let i=0;i<150;i++){if(what(await check(p)))return;await p.waitForTimeout(40)}
    assert.fail(what+' '+JSON.stringify(await check(p)))
  }
  try{
    const tv=await page({width:1280,height:720},false)
    const wait=(fn,arg)=>tv.waitForFunction(fn,arg)
    await tv.goto(root+'#seed=5&iris=0&cards=0&weave=0')
    await wait(()=>!!document.querySelector('#openPhones')?.onclick)
    await tv.locator('#openPhones').click()
    await wait(()=>room?.code)
    const url=await tv.locator('#qr').getAttribute('href')
    const pads=[]
    for(let i=0;i<2;i++){
      pads.push(await page({width:844,height:390},true,i?'classic':''))
      const files=[]
      pads[i].on('request',r=>{if(r.url().includes('/sound/'))files.push(r.url().split('/').pop())})
      // The second phone has no network when it asks for its sounds.
      if(i)await pads[i].route('**/sound/*',route=>route.abort())
      await pads[i].goto(url)
      await wait(([i,t])=>room.pads[i]?.transport===t&&connectedPads.has(i),[i,transport])
      // Nothing is fetched and no sound is opened before the first tap.
      assert.deepEqual([files.length,await pads[i].evaluate(()=>contexts)],[0,0])
      // The first tap is the start card's, and it is the one that opens the
      // sound: before any other tap there is a context, and it runs.
      await pads[i].locator('#go').tap()
      await pads[i].waitForFunction(()=>contexts===1)
      await until(pads[i],c=>c.state==='running')
      await pads[i].locator('#ready').tap()
      if(i){
        await until(pads[i],c=>c.state==='running')
        while(files.length<16)await pads[i].waitForTimeout(40)
        assert.equal((await check(pads[i])).loaded.length,0)
        await pads[i].unroute('**/sound/*')
      }
      await until(pads[i],c=>c.state==='running'&&c.loaded.length>=8)
      const c=await check(pads[i])
      assert.deepEqual([c.state,c.seat,c.volume],['running',i,'Loud'])
      assert.ok(c.loaded.includes('tell1-'+i)&&c.loaded.includes('tell2-'+i),c.loaded.join())
      assert.equal(await pads[i].evaluate(()=>contexts),1)
    }
    await wait(()=>readyToRace())
    await pads[0].locator('#start').tap()
    await wait(()=>state==='playing'&&countdown<=0)

    // ---- Each moment sounds once, in its own phone only ----
    // Let the CPU karts and the walls be: the cues below are the only ones for these seats.
    await tv.evaluate(()=>{
      window.real=phoneCue
      phoneCue=()=>{}
      window.fire=(seat,name,x)=>{const at=performance.timeOrigin+performance.now();real(name,cars[seat],x);return at}
    })
    for(const p of pads){await p.waitForTimeout(150);await p.evaluate(()=>started.length=0)}
    const delays=[]
    for(const [name,x] of [['pickup',1],['hit',2],['wall',.9],['pop',1],['strip',0],['tell',1],['tell',2]]){
      const at=await tv.evaluate(([name,x])=>fire(0,name,x),[name,x])
      await pads[0].waitForFunction(()=>started.length===1)
      delays.push(await pads[0].evaluate(at=>started[0].at-at,at))
      await pads[0].waitForTimeout(60)
      assert.equal(await pads[0].evaluate(()=>started.splice(0).length),1,name)
    }
    assert.equal(await pads[1].evaluate(()=>started.length),0)
    console.log(transport,'cue to phone sound: median',delays.sort((a,b)=>a-b)[3].toFixed(1),'ms, worst',delays.at(-1).toFixed(1))
    // A Still Soda is silent, so is a light brush, a rival's drink and a seat the CPU steers.
    await tv.evaluate(()=>{
      fire(0,'hit',6);fire(0,'wall',.1);fire(3,'hit',1);fire(0,'finish',1);fire(0,'tick',0)
      cars[0].autopilot=true;fire(0,'pickup',1);cars[0].autopilot=false
    })
    await pads[0].waitForTimeout(250)
    assert.equal(await pads[0].evaluate(()=>started.length),0)
    // The band plays the last lap a tone up, and so do the tells.
    // A restart takes both down again.
    for(const [i,up] of [false,true,false].entries()){
      await tv.evaluate(up=>{soundFrame.raised=()=>up},up)
      await until(pads[1],c=>c.raised===up)
      await tv.evaluate(()=>fire(1,'tell',1))
      await pads[1].waitForFunction(n=>started.length===n,i+1)
    }
    assert.deepEqual(await pads[1].evaluate(()=>started.map(s=>+s.rate.toFixed(3))),[1,1.122,1])

    // ---- What a standing channel delivers afterwards is not played, what comes next is ----
    await pads[1].evaluate(()=>started.length=0)
    await tv.evaluate(()=>{window.held=[];fire(1,'pickup',1);fire(1,'hit',1)})
    await tv.waitForTimeout(1050)
    assert.ok(await tv.evaluate(()=>{const n=held.length;release();return n})>=2)
    await pads[1].waitForTimeout(200)
    assert.equal(await pads[1].evaluate(()=>started.length),0)
    await wait(()=>fresh(phones[1]?.pad))
    await tv.evaluate(()=>fire(1,'pickup',1))
    await pads[1].waitForFunction(()=>started.length===1)

    // ---- The button in the settings: loud, soft, off, and remembered ----
    await pads[0].locator('#gear').tap()
    await pads[0].locator('#volume').waitFor()
    // The tap that opens the settings must not press the one that comes up under the finger.
    await pads[0].waitForTimeout(450)
    assert.deepEqual(await pads[0].evaluate(()=>[localStorage.getItem('grip-sense'),document.querySelector('#volume span').textContent]),[null,'Loud'])
    for(const [w,h] of [[568,320],[667,375],[844,390]]){
      await pads[0].setViewportSize({width:w,height:h})
      const bad=await pads[0].evaluate(()=>[...document.querySelectorAll('#sheet button')].filter(b=>{
        const r=b.getBoundingClientRect(),t=[...b.children].map(c=>c.getBoundingClientRect())
        return !b.hidden&&(r.top<0||r.left<0||r.bottom>innerHeight||r.right>innerWidth||r.height<44||
          t.some(c=>c.top<r.top||c.bottom>r.bottom||c.left<r.left||c.right>r.right))
      }).map(b=>b.id))
      if(process.env.SHOTS)await pads[0].screenshot({path:process.env.SHOTS+'/sheet-'+w+'.png'})
      assert.deepEqual(bad,[],w+'×'+h)
    }
    const label=()=>pads[0].locator('#volume span').textContent()
    assert.equal(await label(),'Loud')
    await pads[0].locator('#volume').tap()
    assert.equal(await label(),'Soft')
    await pads[0].locator('#volume').tap()
    assert.equal(await label(),'Off')
    await pads[0].locator('#done').tap()
    await pads[0].evaluate(()=>started.length=0)
    await tv.evaluate(()=>fire(0,'pickup',1))
    await pads[0].waitForTimeout(250)
    assert.equal(await pads[0].evaluate(()=>started.length),0)
    assert.equal(await pads[0].evaluate(()=>localStorage.getItem('padSound')),'2')

    // ---- A phone put away is silent, and wakes without old sounds ----
    const see=hidden=>pads[1].evaluate(h=>{
      Object.defineProperty(document,'hidden',{value:h,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    },hidden)
    await pads[1].waitForTimeout(900)
    await tv.evaluate(()=>fire(1,'hit',1))
    await pads[1].waitForFunction(()=>level()>.05)
    await see(true)
    await until(pads[1],c=>c.state==='suspended')
    await pads[1].evaluate(()=>started.length=0)
    await tv.evaluate(()=>fire(1,'hit',1))
    await pads[1].waitForTimeout(200)
    await see(false)
    await until(pads[1],c=>c.state==='running')
    // The hit that was cut short stays away too.
    const peak=await pads[1].evaluate(async()=>{let top=0;for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,25));top=Math.max(top,level())}return top})
    assert.ok(peak<.001,'after sleep '+peak)
    assert.equal(await pads[1].evaluate(()=>started.length),0)
    await wait(()=>fresh(phones[1]?.pad))
    // The real hook is in place: a real drink on the road sounds in the phone.
    await tv.evaluate(()=>{phoneCue=real;cue('pickup',cars[1],1)})
    await pads[1].waitForFunction(()=>started.length===1)
    assert.deepEqual(errors,[])
    console.log(transport,'phone sounds passed')
  }finally{await Promise.allSettled(pages.map(p=>p.close()))}
}
