import {Agent,get} from 'node:https'
import {connectionGuard} from '../server/limits.js'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from '../server/server.js'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
const tls = {cert:readFileSync(process.env.TLS_CERT),key:readFileSync(process.env.TLS_KEY)}
const origin = 'https://h0bb3.github.io'
const server = createServer({tls, origins:[origin], lan:false, serveStatic:false})
try {
  server.listen(8643,'127.0.0.1')
  await once(server,'listening')
  const host = new WebSocket('wss://127.0.0.1:8643/ws',{origin,ca:tls.cert})
  await once(host,'open')
  host.send('{"type":"host"}')
  assert.equal(JSON.parse((await once(host,'message'))[0]).type,'hosted')
  server.setSecureContext(tls)
  const pad = new WebSocket('wss://127.0.0.1:8643/ws',{origin,ca:tls.cert})
  await once(pad,'open')
  assert.equal(host.readyState,WebSocket.OPEN)
  console.log('WSS verified before and after certificate reload')

  // Exercise the same admission guard at a one-slot limit with real TLS.
  // The secondary 127/8 loopback address is available by default on Linux.
  if (process.platform === 'linux') {
    server.prependListener('connection',connectionGuard(1))
    const pool = new Agent({keepAlive:true})
    function check(localAddress,agent=false) {
      return new Promise((resolve,reject)=>{
        get('https://127.0.0.1:8643/health',{agent,localAddress,ca:tls.cert},res=>{
          res.resume()
          res.on('end',()=>resolve(res.statusCode))
        }).on('error',reject)
      })
    }
    try {
      assert.equal(await check('127.0.0.1',pool),200)
      await assert.rejects(check('127.0.0.1'),{code:'ECONNRESET'})
      assert.equal(await check('127.0.0.2'),200)
    } finally { pool.destroy() }
    await delay(100)
    assert.equal(await check('127.0.0.1'),200)
    console.log('TLS connection isolation and slot reuse passed')
  }
} finally { server.shutdown() }
