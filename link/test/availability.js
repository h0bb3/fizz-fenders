// Exercise the Pages URL with local assets and simulated Cloudflare responses.
// A /health reply alone, including an opaque proxy error, never produces a QR.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {blockAnalytics} from './network.js'
import {fileURLToPath} from 'node:url'

const root='https://h0bb3.github.io/fizz-fenders/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
  args:['--mute-audio','--enable-gpu','--use-gl=angle','--use-angle='+(process.env.ANGLE||'gl'),'--ignore-gpu-blocklist']})
try{
  const tv=await browser.newPage()
  const errors=[]
  tv.on('pageerror',e=>errors.push(e.message))
  await blockAnalytics(tv)
  await tv.route(root+'**',async route=>{
    const file=new URL(route.request().url()).pathname.slice('/fizz-fenders/'.length)||'index.html'
    await route.fulfill({path:fileURLToPath(new URL('../../'+file,import.meta.url))})
  })
  let probes=0,connections=0
  await tv.route('https://kart.vibedit.app:8443/health',route=>{
    probes++
    return probes===1?route.abort():route.fulfill({status:probes===2?522:200,body:'ok'})
  })
  await tv.routeWebSocket('wss://kart.vibedit.app:8443/ws',ws=>{
    connections++
    ws.onMessage(raw=>{
      if(JSON.parse(raw).type!=='host')return
      if(connections===1)return ws.close()
      ws.send(JSON.stringify({type:'hosted',code:'ABC234',token:'test',keep:[],locked:false}))
    })
  })
  await tv.addInitScript(()=>{
    const schedule=window.setTimeout
    window.setTimeout=(fn,ms,...args)=>schedule(fn,fn.name==='start'?800:ms,...args)
  })
  await tv.goto(root)
  await tv.waitForFunction(()=>!!document.querySelector('#openPhones').onclick)
  assert.ok(await tv.locator('#openPhones').isDisabled())
  assert.equal(await tv.locator('#qr canvas').count(),0)
  await tv.locator('#join').waitFor({timeout:8000})
  assert.equal(probes,3)
  assert.equal(connections,2)
  assert.equal(await tv.locator('#qr').getAttribute('href'),root+'pad/#ABC234')
  await tv.locator('#leaveRoom').click()
  await tv.waitForTimeout(1100)
  assert.equal(probes,3)
  assert.equal(await tv.locator('#join').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Offline, proxy failure, automatic QR and manual close passed')
}finally{
  await browser.close()
}
