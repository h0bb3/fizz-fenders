import {chromium} from 'playwright-core'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createServer} from '../server/server.js'
import {blockAnalytics,fakeSensor,pose,enter} from './network.js'

// Phones alone: Ready says «Loading…» until the game under the pad runs, and that must end, one
// way or the other. A friend's phone joins a room eight times, each time with something in the
// way of the game: a slowed processor on a slow net, a font that fails, a font that never
// answers, a script that fails once, a script that always fails, a start that throws, a script
// that never answers, graphics that do not start. Each time the phone either gets to Ready and
// the host hears it, or says what is wrong and offers to try again, which then works.
// An Android phone's Chrome, with sound that needs a tap. SHOTS=folder keeps pictures.
const port=Number(process.env.SOFA_PORT||8646)
const root='http://127.0.0.1:'+port+'/'
const shots=process.env.SHOTS
const server=createServer()
let browser
try {
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--mute-audio','--autoplay-policy=document-user-activation-required','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist',
      '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND']})
  const userAgent='Mozilla/5.0 (Linux; Android 14; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  async function phone(){
    const p=await browser.newPage({viewport:{width:780,height:360},isMobile:true,hasTouch:true,deviceScaleFactor:3,userAgent})
    p.setDefaultTimeout(30000)
    await blockAnalytics(p)
    await fakeSensor(p)
    await p.addInitScript(()=>{
      Element.prototype.requestFullscreen=async()=>{}
      // Every card about a race that did not load, as the pad shows it.
      if(location.pathname.endsWith('/pad/'))addEventListener('DOMContentLoaded',()=>{
        window.cards=[]
        const card=document.querySelector('#stuck')
        new MutationObserver(()=>{if(!card.hidden)cards.push(document.querySelector('#stuckTitle').textContent)}).observe(card,{attributes:true,attributeFilter:['hidden']})
      })
      // A phone whose graphics do not start, when the test says so.
      if(location.hash.includes('pocket=')&&parent.noGraphics){
        const real=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(kind,...rest){return /webgl/.test(kind)?null:real.call(this,kind,...rest)}
      }
    })
    return p
  }
  const inner=(p,code)=>p.evaluate(code=>document.querySelector('#view').contentWindow.eval(code),code)
  const shot=async(p,name)=>{if(shots)await p.screenshot({path:shots+'/stuck-'+name+'.png'})}

  const host=await phone()
  const errors=[]
  host.on('pageerror',e=>{errors.push(e);console.error(e)})
  await host.goto(root+'pad/#host')
  await host.waitForFunction(()=>{try{return document.querySelector('#view').contentWindow.pocketLink.ready()}catch{return false}},null,{timeout:90000})
  await enter(host)
  await host.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
  await host.waitForFunction(()=>document.querySelector('#inviteCode').textContent.length===6&&!document.querySelector('#invite').hidden)
  const code=await host.locator('#inviteCode').textContent()

  const guest=await phone()
  const cdp=await guest.context().newCDPSession(guest)
  await cdp.send('Network.enable')
  const file=name=>url=>url.pathname.endsWith('/'+name)
  // The friend's phone opens the room's address, with `way` in the way of the game's files.
  async function join(way){
    const routes=[]
    const route=async(name,handler)=>{const match=file(name);await guest.route(match,handler);routes.push([match,handler])}
    await way?.(route)
    // Not the whole page: a file that never answers keeps it from being whole.
    if(guest.url().includes('/pad/'))await guest.reload({waitUntil:'domcontentloaded'})
    else await guest.goto(root+'pad/#'+code,{waitUntil:'domcontentloaded'})
    await enter(guest)
    await guest.evaluate(({beta,gamma})=>hold(beta,gamma),pose(0))
    // In the garage, with the game asked for.
    await guest.waitForFunction(()=>document.body.dataset.phase==='title'&&!document.querySelector('#view').hidden,null,{timeout:60000})
    return async()=>{for(const [match,handler] of routes)await guest.unroute(match,handler)}
  }
  const label=()=>guest.locator('#ready').textContent()
  // Ready can be pressed, and the host hears it.
  async function ready(timeout=60000){
    await guest.waitForFunction(()=>{
      const button=document.querySelector('#ready')
      return document.body.dataset.phase==='title'&&button.textContent==='Ready'&&!button.disabled&&!button.hidden
    },null,{timeout})
    assert.equal(await guest.locator('#stuck').isHidden(),true)
    await host.waitForFunction(()=>document.querySelector('#view').contentWindow.eval('!!phones[1]&&!phones[1].ready'))
    // The button takes no tap for a moment after it changes.
    for(let n=0;n<40&&!await inner(host,'phones[1].ready');n++){
      if(await label()==='Ready')await guest.locator('#ready').tap()
      await guest.waitForTimeout(250)
    }
    assert.equal(await inner(host,'phones[1].ready'),true,'the host did not hear Ready')
    await guest.waitForFunction(()=>document.querySelector('#ready').textContent==='Ready ✓')
  }
  const cards=()=>guest.evaluate(()=>cards)
  // The card comes up with this title, and its small print has this in it.
  async function card(title,print,timeout=30000){
    await guest.waitForFunction(title=>!document.querySelector('#stuck').hidden&&document.querySelector('#stuckTitle').textContent===title,title,{timeout})
    assert.match(await guest.locator('#stuckCode').textContent(),print)
    assert.equal(await guest.locator('#retry').isVisible(),true)
  }
  const frame=()=>guest.evaluate(()=>document.querySelector('#view').getAttribute('src'))

  // ---- A slow phone on a slow net: it takes its time and gets there, with no card ----
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:6})
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1500*125,uploadThroughput:750*125})
  let began=Date.now()
  let clear=await join()
  assert.equal(await label(),'Loading…')
  await shot(guest,'loading')
  await ready(120000)
  assert.deepEqual(await cards(),[])
  console.log('a phone slowed six times on 1.5 Mbit/s is ready after '+((Date.now()-began)/1000).toFixed(1)+' s')
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})

  // ---- A font that fails: the game starts without it ----
  clear=await join(async route=>{
    await route('Lilita.ttf',r=>r.abort('connectionreset'))
    await route('Barlow.ttf',r=>r.abort('connectionreset'))
  })
  await ready(20000)
  assert.deepEqual(await cards(),[])
  await clear()

  // ---- A font that never answers: the game waits eight seconds for it, and no longer ----
  began=Date.now()
  clear=await join(route=>route('Barlow.ttf',()=>{}))
  await guest.waitForTimeout(3000)
  assert.equal(await label(),'Loading…')
  assert.equal(await inner(guest,'bootLog.stage'),'fonts')
  await ready(20000)
  assert(Date.now()-began>7500,'the game did not wait for its font')
  assert.deepEqual(await cards(),[])
  await clear()

  // ---- A script that fails once: asked for again without a word ----
  let asked=0
  clear=await join(route=>route('toon.js',r=>asked++?r.continue():r.abort('connectionreset')))
  await ready(30000)
  assert.equal(asked,2)
  assert.match(await frame(),/\?again=1#pocket=view$/)
  assert.deepEqual(await cards(),[])
  await clear()

  // ---- A script that always fails: the phone says so, and Try again works once it comes ----
  clear=await join(route=>route('podium.js',r=>r.abort('connectionreset')))
  await card('The race did not load',/^missing · podium\.js/)
  assert.equal(await label(),'Loading…')
  assert.equal(await guest.locator('#stuckWait').isHidden(),true)
  await shot(guest,'missing')
  // Again with the file still gone: the same card, not a wait without end.
  await guest.locator('#retry').tap()
  await guest.waitForFunction(()=>cards.length===2)
  await card('The race did not load',/podium\.js/)
  await clear()
  await guest.locator('#retry').tap()
  await ready(30000)
  assert.equal((await cards()).length,2)

  // ---- A start that throws: the phone says what broke ----
  clear=await join(route=>route('garage.js',r=>r.fulfill({contentType:'text/javascript',body:'throw new Error("no garage today")'})))
  await card('The race did not start on this phone',/^broken · .*no garage today/)
  await shot(guest,'broken')
  await clear()
  await guest.locator('#retry').tap()
  await ready(30000)

  // ---- A script that never answers: after half a minute the phone says it is still loading ----
  let held
  began=Date.now()
  clear=await join(route=>route('main.js',r=>{held=r}))
  await card('Still loading the race…',/^slow · scripts/,45000)
  assert(Date.now()-began>29000,'the card came before half a minute was up')
  assert.equal(await guest.locator('#stuckWait').isVisible(),true)
  await shot(guest,'slow')
  // Keep waiting: the card goes, the waiting goes on, and the game that comes is taken.
  await guest.locator('#stuckWait').tap()
  await guest.locator('#stuck').waitFor({state:'hidden'})
  assert.equal(await label(),'Loading…')
  await held.continue()
  await ready(30000)
  await clear()

  // ---- Graphics that do not start: said, with the same way to try again ----
  await guest.evaluate(()=>{sessionStorage.setItem('noGraphics','1')})
  await guest.addInitScript(()=>{if(location.pathname.endsWith('/pad/'))window.noGraphics=sessionStorage.getItem('noGraphics')==='1'})
  clear=await join()
  await card('This phone cannot draw the race',/^draw/)
  await shot(guest,'draw')
  await guest.evaluate(()=>{window.noGraphics=false})
  await guest.locator('#retry').tap()
  await ready(30000)

  assert.deepEqual(errors,[])
  console.log('stuck ok')
} finally {
  await browser?.close()
  server.shutdown()
}
