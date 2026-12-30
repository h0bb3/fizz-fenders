import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {createServer} from '../server/server.js'
import {pack,unpack} from '../../pad/transport.js'

// Each case starts a different server on this port. Avoid reusing a
// previous case's pooled connection while that server is closing.
const localGet = path=>fetch('http://127.0.0.1:8644'+path,{headers:{Connection:'close'}})

async function roomServer(t,options={}) {
  const origin = 'https://h0bb3.github.io'
  const server = createServer({origins:[origin],...options})
  t.after(()=>server.shutdown())
  server.listen(8644,'127.0.0.1')
  await once(server,'listening')
  return async function dial(message) {
    const ws = new WebSocket('ws://127.0.0.1:8644/ws',{origin})
    const messages = [], waiting = []
    ws.closed = once(ws,'close').then(([code])=>code)
    ws.on('message', raw=>{
      const msg = JSON.parse(raw)
      if (waiting.length) waiting.shift()(msg)
      else messages.push(msg)
    })
    ws.next = () => messages.length ? Promise.resolve(messages.shift()) : new Promise(resolve=>waiting.push(resolve))
    ws.post = m => ws.send(JSON.stringify(m))
    await once(ws,'open')
    ws.post(message)
    return ws
  }
}
test('health, static boundaries and origin check',async t=>{
  await roomServer(t)
  const get = localGet
  assert.equal(await (await get('/health')).text(),'ok\n')
  assert.equal((await get('/link/demo/')).status,200)
  for (const path of ['/pad/', '/pad/vendor/qrcode.js', '/pad/padlink-host.js', '/sound/race.ogg', '/sound/race.mp3',
      '/pad/cast/driver-0.webp'])
    assert.equal((await get(path)).status,200,path)
  for (const path of ['/link/server/server.js','/pad/%2e%2e/link/server/server.js','/tools/relay.py',
      '/.git/config','/link/node_modules/ws/index.js','/link/test/browser.js','/sound/CREDITS.md','/sound/'])
    assert.equal((await get(path)).status,404,path)
  const ws = new WebSocket('ws://127.0.0.1:8644/ws',{origin:'https://other.invalid'})
  assert.match((await once(ws,'error'))[0].message,/403/)
})
test('local deployment probe works without proxy headers',async t=>{
  await roomServer(t,{cloudflare:true,lan:false,serveStatic:false})
  const response=await localGet('/health')
  assert.equal(await response.text(),'ok\n')
})
test('production listener accepts its assigned hostname only',async t=>{
  await roomServer(t,{publicHost:'kart.vibedit.app',lan:false,serveStatic:false})
  const ws = new WebSocket('ws://127.0.0.1:8644/ws',{origin:'https://h0bb3.github.io'})
  assert.match((await once(ws,'error'))[0].message,/403/)
  const valid = new WebSocket('ws://127.0.0.1:8644/ws',{
    origin:'https://h0bb3.github.io',headers:{Host:'kart.vibedit.app:8644'}
  })
  await once(valid,'open')
  valid.close()
})
test('automatic invitations leave capacity for explicit hosts',async t=>{
  const dial = await roomServer(t,{maxRooms:2})
  const first = await dial({type:'host',preview:true})
  await first.next()
  assert.equal(await (await dial({type:'host',preview:true})).closed,4003)
  assert.ok((await (await dial({type:'host'})).next()).code)
})
test('party reservations survive a race, then free the garage slot',async t=>{
  const dial = await roomServer(t,{grace:80,heartbeat:50})
  const host = await dial({type:'host',party:true,maxPads:1})
  const {code} = await host.next()
  const pad = await dial({type:'join',code})
  const {token} = await pad.next()
  await host.next()
  host.post({type:'lock',locked:true})
  await host.next()
  pad.close()
  await host.next()
  await delay(150)
  assert.equal(await (await dial({type:'join',code})).closed,4002)
  const back = await dial({type:'join',code,token})
  assert.equal((await back.next()).slot,0)
  await host.next()
  back.close()
  await host.next()
  host.post({type:'lock',locked:false})
  await host.next()
  assert.deepEqual(await host.next(),{type:'vacant',slot:0})
  assert.equal((await (await dial({type:'join',code})).next()).slot,0)
})
test('routing, sender identity, room limits, replacement and token grace',async t=>{
  const dial = await roomServer(t,{maxRooms:1,grace:150})
  const host = await dial({type:'host', maxPads:2})
  const {code} = await host.next()
  assert.match(code,/^[A-HJKMNP-Z2-9]{6}$/)
  assert.equal(await (await dial({type:'host'})).closed,4003)
  const join = {type:'join',code}
  const a = await dial(join), b = await dial(join)
  const {id} = await host.next(), other = await host.next()
  const {token} = await a.next()
  assert.equal((await b.next()).slot,1)
  assert.equal(await (await dial(join)).closed,4002)
  a.post({type:'ice',data:{candidate:'a'},id:other.id})
  assert.deepEqual(await host.next(),{type:'ice',data:{candidate:'a'},id})
  host.post({type:'offer',id:other.id,data:{type:'offer',sdp:'host'}})
  assert.deepEqual(await b.next(),{type:'offer',data:{type:'offer',sdp:'host'}})
  const resumed = await dial({...join,token})
  assert.equal(await a.closed,4004)
  assert.equal((await resumed.next()).slot,0)
  assert.equal((await host.next()).type,'leave')
  const fresh = await host.next()
  assert.notEqual(fresh.id,id)
  host.post({type:'event',id,data:{message:'stale'}})
  host.post({type:'event',id:fresh.id,data:{message:'fresh'}})
  assert.equal((await resumed.next()).data.message,'fresh')
  resumed.close()
  await host.next()
  assert.equal(await (await dial(join)).closed,4002)
  await delay(180)
  assert.equal((await (await dial(join)).next()).slot,0)
  host.post({type:'end'})
  assert.equal(await b.closed,4001)
})
test('caps, malformed frames, rate and forbidden direction',async t=>{
  const dial = await roomServer(t,{rate:3,maxPads:8})
  assert.equal(await (await dial({type:'host',maxPads:9})).closed,4000)
  const host = await dial({type:'host',maxPads:8})
  const {code} = await host.next()
  for (const [body,expected] of [['{',4000],['x'.repeat(17000),1009],['{"type":"offer"}',4000]]) {
    const ws = await dial({type:'join',code})
    ws.send(body)
    assert.equal(await ws.closed,expected)
  }
  const pad = await dial({type:'join',code})
  for (let i=0;i<8;i++) pad.post({type:'input',data:[i,0,1]})
  await delay(50)
  assert.equal(pad.readyState,WebSocket.OPEN)
  pad.post({type:'ice',data:{candidate:'candidate'}})
  assert.equal(await pad.closed,4008)
})
test('invalid signal body is isolated to its sender and ordinary events continue',async t=>{
  const dial = await roomServer(t)
  const host = await dial({type:'host'})
  const join = {type:'join', code:(await host.next()).code}
  const a = await dial(join), b = await dial(join)
  const first = await host.next(), second = await host.next()
  let nested = {}
  for (let i=0;i<10;i++) nested = {field:nested}
  a.post({type:'event',data:nested})
  assert.equal(await a.closed,4000)
  assert.deepEqual(await host.next(),{type:'leave',id:first.id})
  b.post({type:'event',data:{pong:42}})
  assert.deepEqual(await host.next(),{type:'event',id:second.id,data:{pong:42}})
})
test('room expiry closes both sides',async t=>{
  const dial = await roomServer(t,{ttl:120,heartbeat:50})
  const host = await dial({type:'host'})
  const pad = await dial({type:'join',code:(await host.next()).code})
  assert.equal(await host.closed,4001)
  assert.equal(await pad.closed,4001)
})
test('input bounds and flags',()=>{
  const state = unpack(pack(1,{steer:-2,drift:true,ok:true,ready:true}))
  assert.equal(state.steer,-1)
  assert.ok(state.drift && state.ok && state.ready && !state.back)
  for (const invalid of [[0,0,65536],[0,32768,0],[-1,0,1],null,{}]) assert.equal(unpack(invalid),undefined)
  // Bits 11–15: nothing for a pad of keys, else the stick's level in 30 steps.
  assert.deepEqual([state.axes,state.level],[false,0])
  assert.equal(pack(1,{gas:true,level:.5})[2],1)
  assert.equal(pack(1,{axes:true})[2],2048)
  for (const level of [0,.1,.5,1]) {
    const stick = unpack(pack(1,{axes:true,gas:true,level}))
    assert.ok(stick.axes && stick.gas && Math.abs(stick.level-level) < 1/60)
  }
  for (let word = 0; word < 65536; word++) {
    const {level,axes} = unpack([0,0,word])
    assert.ok(level >= 0 && level <= 1 && axes === word >= 2048)
  }
})

test('room limits per source, lock, resume, kick and host grace',async t=>{
  const dial = await roomServer(t,{hostGrace:150,heartbeat:50})
  const host = await dial({type:'host'})
  const {code,token} = await host.next()
  for (let i=0;i<3;i++) await (await dial({type:'host'})).next()
  assert.equal(await (await dial({type:'host'})).closed,4003)
  const pad = await dial({type:'join',code})
  await pad.next()
  await host.next()
  host.post({type:'lock',locked:true})
  assert.equal((await host.next()).locked,true)
  assert.equal(await (await dial({type:'join',code})).closed,4002)
  host.close()
  await host.closed
  assert.equal(await (await dial({type:'host',resume:{code,token:'wrong'}})).closed,4001)
  const next = await dial({type:'host',resume:{code,token}})
  assert.equal((await next.next()).code,code)
  const {id} = await next.next()
  next.post({type:'kick',id})
  assert.equal(await pad.closed,4005)
  next.close()
  await next.closed
  await delay(230)
  assert.equal(await (await dial({type:'host',resume:{code,token}})).closed,4001)
})
test('unoccupied rooms expire early',async t=>{
  const dial = await roomServer(t,{emptyTTL:120,heartbeat:50})
  const host = await dial({type:'host'})
  assert.equal(await host.closed,4001)
})
test('four relay event streams and a delayed input burst keep the room open', {timeout:8000}, async t=>{
  const dial = await roomServer(t)
  const host = await dial({type:'host'})
  const {code} = await host.next()
  const peers = []
  for (let i=0;i<4;i++) {
    const ws = await dial({type:'join',code})
    await ws.next()
    const {id} = await host.next()
    peers.push({id,ws})
  }
  // Three seconds of 60 Hz input delivered together by TCP.
  for (let i=0;i<180;i++) peers[0].ws.post({type:'input',data:[i,0,1]})
  for (let frame=0;frame<125;frame++) {
    for (const {id} of peers) host.post({type:'event',id,data:{position:frame}})
    await delay(16)
  }
  for (const {ws} of peers) {
    for (let frame=0;frame<125;frame++) assert.equal((await ws.next()).data.position,frame)
    assert.equal(ws.readyState,WebSocket.OPEN)
  }
  assert.equal(host.readyState,WebSocket.OPEN)
})

test('negotiation budgets are independent per direction',async ()=>{
  const {negotiationBudget} = await import('../server/limits.js')
  const allow = negotiationBudget()
  assert.ok(allow(false,'answer'))
  assert.ok(!allow(false,'answer'))
  assert.ok(allow(true,'offer'))
  for (let i=0;i<64;i++) assert.ok(allow(false,'ice'))
  assert.ok(!allow(false,'ice'))
  assert.ok(allow(true,'ice'))
})
test('raw connection slots are bounded per network and recycled on close',async ()=>{
  const {connectionGuard,sourceKey} = await import('../server/limits.js')
  const admit = connectionGuard(1)
  function socket(remoteAddress) {
    const s = Object.assign(new EventEmitter(),{remoteAddress,destroy(){ this.rejected = true }})
    admit(s)
    return s
  }
  const first = socket('fe80::1%eth0')
  assert.ok(!first.rejected)
  assert.ok(socket('fe80:0:0:0::2').rejected)
  assert.ok(!socket('2001:db8::1').rejected)
  first.emit('close')
  assert.ok(!socket('fe80::3').rejected)
  assert.equal(sourceKey('::ffff:c000:201'),sourceKey('192.0.2.1'))
  assert.equal(sourceKey('::ffff:192.0.2.1'),'192.0.2.1')
  assert.equal(sourceKey('invalid'),undefined)
})
test('short overruns recover, continuous excess stops',async ()=>{
  const tolerate = (await import('../server/limits.js')).excessGuard()
  for (let i=0;i<240;i++) assert.ok(tolerate(10000))
  for (let i=0;i<999;i++) assert.ok(tolerate(16000))
  assert.ok(!tolerate(16000))
  assert.ok(tolerate(21000))
})
test('over-depth game events never reach the relay and a bad event leaves the room intact',async t=>{
  const {Peer} = await import('../../pad/transport.js')
  let sent = 0
  const relay = {mode:'relay',signal(){ sent++; return true }}
  let body = {}
  for (let i=0;i<7;i++) body = {nested:body}
  assert.equal(Peer.prototype.send.call(relay,body),true)
  assert.equal(Peer.prototype.send.call(relay,{nested:body}),false)
  assert.equal(sent,1)
  const dial = await roomServer(t)
  const host = await dial({type:'host'})
  const ws = await dial({type:'join',code:(await host.next()).code})
  await ws.next()
  const {id} = await host.next()
  host.post({type:'event',id,data:{nested:body}})
  host.post({type:'event',id,data:{message:'ok'}})
  assert.deepEqual((await ws.next()).data,{message:'ok'})
})

// Exercise the actual upgrade handler with an in-memory transport. This lets
// the test control flush and error ordering without relying on TCP timing.
test('rejected upgrade releases on flush, error or timeout and leaves HTTP healthy', {timeout:5000}, async t=>{
  const server = createServer({lan:false})
  t.after(()=>server.shutdown())
  server.listen(8644,'127.0.0.1')
  await once(server,'listening')
  assert.ok(server.maxConnections < 512)
  for (const outcome of ['flush','error','timeout']) {
    const socket = Object.assign(new EventEmitter(),{
      localPort:8644,
      end(response,flushed) {
        assert.match(response,/^HTTP\/1\.1 403 /)
        assert.ok(this.listenerCount('error')>0)
        if (outcome === 'flush') flushed()
        if (outcome === 'error') this.emit('error',new Error('connection lost'))
      },
      destroy() { this.destroyed = true; this.emit('close') }
    })
    const closed = new Promise(resolve=>socket.once('close',resolve))
    server.emit('upgrade',{url:'/ws',headers:{},socket},socket,Buffer.alloc(0))
    await closed
    assert.ok(socket.destroyed)
    const response = await localGet('/health')
    assert.equal(await response.text(),'ok\n')
  }
})

test('all signal payload types enforce the nesting boundary', {timeout:5000}, async t=>{
  const dial = await roomServer(t,{maxPads:8})
  const host = await dial({type:'host',maxPads:8})
  const {code} = await host.next()
  let nested = {}
  for (let i=0;i<9;i++) nested = {field:nested}
  for (const type of ['event','input','relay','answer','ice','offer']) {
    const pad = await dial({type:'join',code})
    await pad.next()
    const {id} = await host.next()
    const data = type === 'input' ? [0,0,nested] :
      type === 'ice' ? {candidate:'candidate',nested} : {type,sdp:'description',nested}
    const sender = type === 'offer' ? host : pad
    sender.post({type,data,id})
    assert.equal(await sender.closed,4000)
    if (sender === pad) assert.deepEqual(await host.next(),{type:'leave',id})
    const response = await localGet('/health')
    assert.equal(await response.text(),'ok\n')
  }
})
