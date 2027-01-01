import {connectionGuard, sourceKey, negotiationBudget, excessGuard} from './limits.js'
import http from 'node:http'
import https from 'node:https'
import {readFileSync} from 'node:fs'
import { networkInterfaces } from 'node:os'
import { randomBytes, randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'

const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const code = () => Array.from({length: 6}, () => letters[randomInt(letters.length)]).join('')
const token = () => randomBytes(24).toString('base64url')
const types = {html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml', ttf:'font/ttf', png:'image/png', webp:'image/webp',
  ogg:'audio/ogg', mp3:'audio/mpeg', jpg:'image/jpeg'}

async function serve(req, res, serveStatic) {
  const end = (status, data, mime = 'text/plain') => {
    res.writeHead(status, {'Content-Type': mime + '; charset=utf-8', 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer'})
    res.end(data)
  }
  const path = req.url.split('?')[0]
  if (path === '/health') return end(200, 'ok\n')
  if (serveStatic && ['/link/demo', '/pad'].includes(path)) {
    res.writeHead(302, {Location: path + '/'})
    return res.end()
  }
  const file = path.endsWith('/') ? path + 'index.html' : path
  const mime = types[file.split('.').pop()]
  // Expose only browser assets. No tools, tests, server code, dotfiles or dependencies.
  const asset = /^\/(?:[\w-]+(?:\.min)?\.(?:js|css|ttf)|index\.html|(?:pad\/(?:vendor\/)?|link\/demo\/)[\w-]+\.(?:html|js|css)|sound\/[\w-]+\.(?:ogg|mp3)|pad\/cast\/[\w-]+\.webp|share\.jpg)$/
  if (serveStatic && typeof mime === 'string' && asset.test(file)) {
    try {
      const data = await readFile(new URL('../..' + file, import.meta.url))
      if (file === '/index.html') return end(200, data.toString().replace('<head>', '<head><meta name="fizz-link" content="lan">'), mime)
      return end(200, data, mime)
    } catch {}
  }
  end(404, 'Not found')
}

// Only small bounded records may reach another connection. Cap nesting before
// serializing JSON, including any optional fields supplied by browser engines.
function shallow(value, depth = 0) {
  if (!value || typeof value !== 'object') return true
  return depth < 8 && Object.values(value).every(child => shallow(child, depth + 1))
}

function validPayload(type, data, host, size) {
  if (type === 'relay') return data === undefined
  if (type === 'input') return !host && size <= 128 && Array.isArray(data) &&
    data.length === 3 && data.every(Number.isInteger)
  if (!data || typeof data !== 'object' || Array.isArray(data) || !shallow(data)) return false
  if (type === 'event') return size <= 2048
  if (type === 'ice') return size <= 2048 && typeof data.candidate === 'string'
  return type === (host ? 'offer' : 'answer') && data.type === type && typeof data.sdp === 'string'
}

export function createServer({
  tls, publicHost, cloudflare = false, hostGrace = 45000, emptyTTL = 600000, origins = [], lan = true, serveStatic = true, maxRooms = 100, maxPads = 4,
  rate = 150, ttl = 6 * 3600000, grace = 120000, heartbeat = 15000
} = {}) {
  for (const n of [maxRooms, maxPads, rate, ttl, grace, heartbeat, hostGrace, emptyTTL])
    if (!Number.isSafeInteger(n) || n < 1) throw Error('Expected positive integer settings')
  if (maxPads > 8) throw Error('MAX_PADS must be 1–8')
  const rooms = new Map()
  const allowedHost = req => !publicHost || req.headers.host === publicHost ||
    req.headers.host === publicHost + ':' + req.socket.localPort
  const handler = (req, res) => {
    if (!allowedHost(req)) { res.writeHead(421); return res.end() }
    // Static assets use many parallel requests on LAN. Public listeners
    // only serve health checks, charged separately from WebSocket joins.
    if (!serveStatic) {
      // The public endpoint serves only occasional health probes.
      res.setHeader('Connection','close')
      if (!sourceFor(req,true)) { res.writeHead(429); return res.end() }
    }
    return serve(req, res, serveStatic)
  }
  const timeouts = {headersTimeout:10000,connectionsCheckingInterval:1000}
  const server = tls ? https.createServer({...timeouts,...tls,handshakeTimeout:5000}, handler) :
    http.createServer(timeouts,handler)
  if (tls) server.on('tlsClientError', (_error,socket)=>socket.destroy())
  server.prependListener('connection',connectionGuard(cloudflare ? 128 : 32))
  const socketLimit = maxRooms * (maxPads + 1) + 32
  server.maxConnections = Math.min(448,socketLimit + 32)
  // Bound message assembly overhead as well as payload bytes.
  const wss = new WebSocketServer({noServer:true, maxPayload:16384, perMessageDeflate:false,
    maxFragments:16, maxBufferedChunks:128})
  // Account per source, including pending handshakes. Proxied mode requires a
  // CF-only firewall. Never trust a forwarded header on a direct listener.
  const sources = new Map()
  function sourceFor(req,http = false) {
    const remote = req.socket.remoteAddress
    // The pinned health probe runs directly on loopback, without Cloudflare.
    const localProbe = http && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)
    const ip = cloudflare && !localProbe ? req.headers['cf-connecting-ip'] : remote
    const key = sourceKey(ip)
    if (!key) return
    let src = sources.get(key)
    if (!src) {
      if (sources.size >= 4096) return
      src = {sockets:0,rooms:0,http:40,credits:40,last:Date.now()}
      sources.set(key,src)
    }
    const now = Date.now()
    const elapsed = (now-src.last)/1000
    src.http = Math.min(40,src.http+elapsed*2)
    src.credits = Math.min(40,src.credits+elapsed)
    src.last = now
    if (http) {
      if (src.http < 1) return
      src.http--
      return src
    }
    if (src.credits < 1 || src.sockets >= 24) return
    src.credits--
    return src
  }
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    const guard = setTimeout(() => socket.destroy(), 1000)
    socket.once('close', () => clearTimeout(guard))
    try {
      const port = req.socket.localPort
      const local = ['localhost','[::1]','127.0.0.1']
      if (lan) for (const i of Object.values(networkInterfaces()).flat())
        if (i.family === 'IPv4') local.push(i.address)
      const origin = req.headers.origin
      const allowed = origins.includes(origin) ||
        local.some(h => origin === (tls ? 'https://' : 'http://') + h + ':' + port)
      const source = allowedHost(req) && req.url === '/ws' && allowed && sourceFor(req)
      if (!source || wss.clients.size >= socketLimit)
        return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n', () => socket.destroy())
      wss.handleUpgrade(req, socket, head, ws => {
        clearTimeout(guard)
        source.sockets++
        ws.once('close', () => source.sockets--)
        wss.emit('connection', ws, source)
      })
    } catch { socket.destroy() }
  })

  function send(ws, data, padSocket) {
    if (ws?.readyState !== WebSocket.OPEN) return
    if (ws.bufferedAmount > 131072) {
      if (padSocket && data.type !== 'input') padSocket.close(4008, 'Peer busy')
      return
    }
    try { ws.send(JSON.stringify(data)) }
    catch { ws.terminate() }
  }
  function reserve(room,pad,now) {
    // A race may last longer than the ordinary resume window. Only a
    // previously authenticated player may return while the room is locked.
    // A party's direct input can still be active without signalling.
    // The host monitors its pongs and asks for relay on a real link loss.
    const active = room.party && pad.direct && pad.id
    pad.until = room.locked || active ? room.expires : now + (room.party ? Math.min(grace,8000) : grace)
  }
  function finish(room,reason = 'Room closed') {
    if (rooms.get(room.code) !== room) return
    rooms.delete(room.code)
    room.owner.rooms--
    room.host?.close(4001, reason)
    for (const pad of room.pads) pad?.ws?.close(4001, reason)
  }
  function detach(room,pad) {
    if (!pad.id) return
    send(room.host,{type:'leave',id:pad.id})
    pad.id = null
    pad.direct = false
  }
  function pair(room,pad) {
    Object.assign(pad,{id:token(),direct:false,allow:negotiationBudget()})
    const {id, slot, name} = pad
    send(pad.ws, {type:'joined', slot, token:pad.token, id})
    send(room.host, {type:'join', slot, name, id})
  }
  wss.on('connection', (ws, source) => {
    let room, pad, credits = rate, bytes = 131072, last = Date.now()
    const tolerateExcess = excessGuard()
    const handshake = setTimeout(() => ws.close(4000, 'Join timeout'), 7000)
    ws.alive = true
    ws.on('pong', () => { ws.alive = true })
    ws.on('error', () => ws.terminate())
    ws.on('close', closeCode => {
      clearTimeout(handshake)
      if (!room || rooms.get(room.code) !== room) return
      if (room.host === ws) {
        if (closeCode === 4010) return finish(room)
        room.host = null
        room.until = Date.now() + hostGrace
        return
      }
      if (pad?.ws !== ws) return
      pad.ws = null
      if (closeCode === 4010) detach(room,pad)
      reserve(room,pad,Date.now())
      if (pad.direct) {
        // Only signalling disappeared. The host monitors the data channel
        // independently and requests relay if it stops carrying input.
        pad.keepUntil = room.party ? pad.until : Date.now() + 5000
      }
      else detach(room,pad)
      if (!room.pads.some(p => p?.ws)) room.emptySince = Date.now()
    })
    function host(m, now) {
      const count = m.maxPads ?? maxPads
      if (!Number.isInteger(count) || count < 1 || count > maxPads) return ws.close(4000, 'Invalid pad count')
      if (m.resume) {
        const previous = rooms.get(m.resume.code)
        if (!previous || previous.token !== m.resume.token || previous.pads.length !== count ||
            (!previous.host && previous.until <= now)) return ws.close(4001,'Room unavailable')
        room = previous
        const stale = room.host
        room.host = ws
        stale?.close(4004,'Resumed elsewhere')
      } else {
        if (source.rooms >= 4) {
          const abandoned = [...rooms.values()].find(r=>r.owner === source && !r.host && !r.pads.some(p=>p?.ws))
          if (abandoned) finish(abandoned)
        }
        // Automatic garage invitations can never occupy the last half
        // of the service or more than one empty room per source.
        const preview = m.preview === true
        if (preview && (rooms.size >= Math.ceil(maxRooms/2) ||
            [...rooms.values()].some(r=>r.preview && r.owner === source)))
          return ws.close(4003,'Tap to open a room')
        if (rooms.size >= maxRooms || source.rooms >= 4) return ws.close(4003,'Room limit')
        let key = code()
        while (rooms.has(key)) key = code()
        room = {host:ws, owner:source, code:key, token:token(), pads:Array(count).fill(null),
          preview, party:m.party === true, locked:false, emptySince:now, expires:now+ttl}
        rooms.set(key,room)
        source.rooms++
      }
      credits = rate*count
      bytes = 131072*count
      const keep = room.pads.filter(p => p?.direct && p.id && Array.isArray(m.keep) && m.keep.includes(p.id))
      send(ws,{type:'hosted',code:room.code,token:room.token,locked:room.locked,keep:keep.map(p=>p.id)})
      for (const p of room.pads) {
        if (!p || keep.includes(p)) continue
        if (p.ws) pair(room,p)
        else {
          if (p.direct && room.party) {
            p.direct = false
            reserve(room,p,now)
          }
          p.id = null; p.direct = false
        }
      }
    }
    function enter(m) {
      clearTimeout(handshake)
      const now = Date.now()
      if (m.type === 'host') return host(m,now)
      if (m.type !== 'join' || !(room = rooms.get(m.code))) return ws.close(4001, 'Room unavailable')
      const slots = room.pads
      const old = slots.find(p => p && p.token === m.token && (p.ws || p.until > now))
      const slot = old ? old.slot : slots.findIndex(p => !p || (!p.ws && p.until <= now))
      if (!old && room.locked) return ws.close(4002,'Race in progress')
      if (slot < 0) return ws.close(4002,'Room full')
      room.preview = false
      room.emptySince = null
      if (old?.direct && old.id && m.keep === old.id && (old.ws || old.keepUntil > now)) {
        const stale = old.ws
        pad = old
        pad.ws = ws
        stale?.close(4004,'Resumed elsewhere')
        return send(ws,{type:'continued',id:pad.id})
      }
      if (old) {
        const stale = old.ws
        old.ws = null
        stale?.close(4004, 'Resumed elsewhere')
        detach(room,old)
      }
      const name = old?.name || (typeof m.name === 'string' && m.name.trim().slice(0,20)) || 'Player ' + (slot+1)
      pad = slots[slot] = {slot, name, ws, token:old?.token || token()}
      pair(room,pad)
    }
    ws.on('message', (raw, binary) => {
      try { route(raw, binary) }
      catch { ws.terminate() }
    })
    function route(raw, binary) {
      if (ws.readyState !== WebSocket.OPEN) return
      const now = Date.now()
      const host = ws === room?.host
      const multiplier = host ? room.pads.length : 1
      const dt = (now-last)/1000
      credits = Math.min(multiplier*rate, credits + dt*multiplier*rate)
      bytes = Math.min(multiplier*131072, bytes + dt*multiplier*131072)
      last = now
      let m
      try { if (!binary) m = JSON.parse(raw) } catch {}
      if (!m || typeof m.type !== 'string') return ws.close(4000, 'Invalid message')
      if (credits < 1 || raw.length > bytes) {
        if ((m.type === 'input' || m.type === 'event') && tolerateExcess(now)) return
        return ws.close(4008,'Rate limit')
      }
      credits--
      bytes -= raw.length
      if (!room) return enter(m)
      if (rooms.get(room.code) !== room) return
      if (host && m.type === 'end') return finish(room)
      if (host && m.type === 'lock') {
        const locked = m.locked === true
        if (locked !== room.locked) {
          room.locked = locked
          for (const p of room.pads) if (p && !p.ws && p.until > now) reserve(room,p,now)
        }
        return send(ws,{type:'locked',locked:room.locked})
      }
      const peer = host ? room.pads.find(p => p && p.id && p.id === m.id) : pad
      if (!peer || (!host && peer.ws !== ws)) return
      if (host && m.type === 'kick') {
        room.pads[peer.slot] = null
        detach(room,peer)
        peer.ws?.close(4005,m.full === true ? 'No free seats' : 'Removed by host')
        peer.ws = null
        if (!room.pads.some(p=>p?.ws)) room.emptySince = now
        return
      }
      if (host && m.type === 'direct') { peer.direct = true; return }
      const {type,data} = m
      if (type === 'relay') {
        peer.direct = false
        if (!peer.ws) {
          if (room.party) reserve(room,peer,now)
          return detach(room,peer)
        }
      }
      if (!peer.ws) return
      if (!validPayload(type,data,host,raw.length)) {
        if (host && type === 'event') return
        return ws.close(4000,'Invalid route')
      }
      if (!peer.allow(host,type)) return ws.close(4008,'Signalling limit')
      send(host ? peer.ws : room.host,{type,data,id:host ? undefined : peer.id},peer.ws)
    }
  })

  const sweep = setInterval(()=>{
    const now = Date.now()
    for (const room of rooms.values()) {
      if (now >= room.expires || (!room.host && now >= room.until) ||
          (room.emptySince !== null && now-room.emptySince >= (room.preview ? Math.min(emptyTTL,60000) : emptyTTL))) {
        finish(room,'Room expired')
        continue
      }
      for (const p of room.pads) {
        if (!p || p.ws) continue
        if (p.id && (p.keepUntil <= now || p.until <= now)) detach(room,p)
        if (p.until <= now) {
          room.pads[p.slot] = null
          if (room.party) send(room.host,{type:'vacant',slot:p.slot})
        }
      }
    }
    for (const [ip,src] of sources)
      if (!src.sockets && !src.rooms && now-src.last > 60000) sources.delete(ip)
  },Math.min(heartbeat,500))
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate()
      else if (ws.readyState === WebSocket.OPEN) { ws.alive = false; ws.ping() }
    }
  }, heartbeat)
  server.on('close', () => { clearInterval(timer); clearInterval(sweep) })
  server.shutdown = () => {
    for (const ws of wss.clients) ws.terminate()
    wss.close()
    server.close()
  }
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env
  const loadTLS = () => ({cert:readFileSync(env.TLS_CERT), key:readFileSync(env.TLS_KEY)})
  const tls = env.TLS_CERT || env.TLS_KEY ? loadTLS() : undefined
  const options = {tls, cloudflare:env.CLOUDFLARE === '1', publicHost:env.PUBLIC_HOST, origins:(env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
    lan:env.LAN !== '0', serveStatic:env.STATIC !== '0',
    maxRooms:Number(env.MAX_ROOMS ?? 100), maxPads:Number(env.MAX_PADS ?? 4)}
  const server = createServer(options)
  if (tls) process.on('SIGHUP', () => {
    try {
      server.setSecureContext(loadTLS())
      console.log('TLS certificate reloaded')
    } catch { console.error('TLS reload failed') }
  })
  const port = Number(env.PORT ?? 8648)
  server.listen(port, env.BIND || '0.0.0.0', () => {
    console.log('Kart Link listening on port', port)
    if (options.serveStatic && options.lan)
      for (const i of Object.values(networkInterfaces()).flat())
        if (!i.internal && i.family === 'IPv4') console.log((tls ? 'https://' : 'http://') + i.address + ':' + port + '/')
  })
  process.once('SIGTERM', () => server.shutdown())
  process.once('SIGINT', () => server.shutdown())
}
