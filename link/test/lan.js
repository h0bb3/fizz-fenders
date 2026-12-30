// Two browser processes on one machine. Never grants media permission.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {blockAnalytics,firstLayout} from './network.js'
import {createServer} from '../server/server.js'
import {isIPv4} from 'node:net'
import assert from 'node:assert/strict'
const ip = process.env.LAN_IP
assert.ok(isIPv4(ip),'Set LAN_IP to this computer’s Wi-Fi IPv4 address')
const server = createServer()
const engines = []
try {
  server.listen(8645,ip)
  await once(server,'listening')
  for (let i=0;i<2;i++) engines.push(await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',args:['--mute-audio']}))
  const host = await engines[0].newPage()
  const pad = await engines[1].newPage({viewport:{width:812,height:375},hasTouch:true})
  for (const p of [host,pad]) await blockAnalytics(p)
  await firstLayout(pad)
  for (const p of [host,pad]) await p.addInitScript(()=>{
    window.detected = new Set()
    if (!window.RTCPeerConnection) return
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(...args) {
        super(...args)
        this.addEventListener('icecandidate',({candidate:c})=>{
          if (c) detected.add(c.type+(c.address?.endsWith('.local')?' mDNS':''))
        })
      }
    }
  })
  await host.goto('http://'+ip+':8645/link/demo/')
  await host.waitForFunction(()=>window.link)
  await pad.goto(await host.evaluate(()=>link.joinUrl))
  await host.waitForFunction(()=>link.pads[0]?.rtt != null)
  await pad.locator('#ready').tap()
  await host.waitForFunction(()=>link.pads[0]?.ready)
  for (const p of [host,pad]) console.log('ICE candidate types',await p.evaluate(()=>Array.from(detected)))
  console.log('Transport',await host.evaluate(()=>link.pads[0].transport))
} finally {
  await Promise.allSettled(engines.map(b=>b.close()))
  server.shutdown()
}
