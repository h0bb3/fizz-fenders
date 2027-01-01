import qrCode from './vendor/qrcode.js'
import {Peer, unpack, neutral, write} from './transport.js'
import {signalUrl as defaultUrl} from './config.js'

function qr(url, size = 320) {
  const matrix = qrCode(0, 'M')
  matrix.addData(url)
  matrix.make()
  const n = matrix.getModuleCount()
  const scale = Math.max(1, Math.ceil(size / (n+8)))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = (n+8)*scale
  canvas.style.width = size + 'px'
  canvas.style.height = 'auto'
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle = 'black'
  for (let y=0;y<n;y++) for (let x=0;x<n;x++)
    if (matrix.isDark(y,x)) ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
  return canvas
}

export function host({signalUrl = defaultUrl, maxPads = 4, party = false, preview = false,
  padUrl = new URL('./',import.meta.url), rtcTimeout = 3500} = {}) {
  return new Promise((resolve,reject) => {
    const storageKey = 'kart-host:' + JSON.stringify([location.pathname,signalUrl,maxPads])
    let socket, timeout, retry, resume, reconnects = 0, closed = false, detached = false
    try { resume = JSON.parse(sessionStorage.getItem(storageKey)) || undefined } catch {}
    const listeners = new Map(), peers = new Map()
    const emit = (event, arg) => {
      for (const fn of listeners.get(event) || []) {
        try { fn(arg) } catch (e) { queueMicrotask(() => { throw e }) }
      }
    }
    const link = {
      pads:[],
      on(event, fn) {
        if (!listeners.has(event)) listeners.set(event,new Set())
        const set = listeners.get(event)
        set.add(fn)
        return () => set.delete(fn)
      },
      qr(size) { return qr(link.joinUrl,size) },
      lock(locked = true) { return write(socket,{type:'lock',locked}) },
      close() {
        write(socket,{type:'end'})
        socket?.close(4010,'Host closed')
        stop(new CloseEvent('close',{code:4010,reason:'Host closed'}))
      }
    }
    function join({slot, name, id}) {
      let lastSeq, lastPong, lastPing, stale = false
      let budget = 90, refill = performance.now(), lastTick = refill, actions = 4, lastAction = refill, grace = 0
      const pings = new Set()
      const pad = {
        slot, name, connected:false, transport:null, rtt:null, input:neutral(), lastInput:null,
        get age() { return this.lastInput === null ? Infinity : performance.now() - this.lastInput },
        get ready() { return this.input.ready },
        // The phone knows when it sent this frame, so an answer that names it tells its age there.
        get seq() { return lastSeq },
        kick(full = false) {
          pad.removed = !peer.closed && write(socket,{type:'kick',id,full})
          return pad.removed
        },
        // A picture of the race for a phone that draws its own view.
        // False when it could not go directly: the caller may send it as an event.
        picture(bytes) { return peer.picture(bytes) },
        // A phone that draws its own view builds it on the thread its pad answers
        // from, and is silent meanwhile. That is no lost link: leave the direct
        // one alone for so long, and for eight seconds past its last sign of life
        // at most, so a link that did die is left within twelve. Driving still
        // stops with the input's age, as ever.
        spare(ms) { grace = Math.max(grace,performance.now()+Math.min(30000,Math.max(0,+ms || 0))) },
        send(event) {
          const now = performance.now()
          budget = Math.min(90,budget + (now-refill)*.09)
          refill = now
          if (budget < 1 || !peer.send(event)) return false
          budget--
          return true
        }
      }
      const peer = new Peer({
        host:true, timeout:rtcTimeout, signal:(type,data) => write(socket,{type,id,data}),
        onMode(mode) {
          if (detached && mode !== 'rtc') return leave(id)
          if (mode === 'rtc') write(socket,{type:'direct',id})
          pings.clear()
          pad.transport = mode
          pad.connected = true
          pad.rtt = null
          lastPong = performance.now()
          lastPing = 0
          tick(true)
          emit('change',pad)
        },
        onInput(frame) {
          const input = unpack(frame)
          if (!input) return
          const delta = (frame[0] - lastSeq) >>> 0
          if (lastSeq !== undefined && (!delta || delta >= 0x80000000)) return
          lastSeq = frame[0]
          stale = false
          pad.lastInput = performance.now()
          Object.assign(pad.input,input)
          emit('change',pad)
        },
        onEvent(event) {
          if (typeof event.action === 'string' && event.action.length <= 12 && typeof event.phase === 'string') {
            // Ordered menu actions can reset the whole garage. Budget them
            // independently from the continuous steering stream.
            const now = performance.now()
            actions = Math.min(4,actions+(now-lastAction)*.008)
            lastAction = now
            if (actions < 1) return
            actions--
            emit('action',{pad,action:event.action,phase:event.phase})
          } else if (pings.delete(event.pong)) {
            lastPong = performance.now()
            pad.rtt = lastPong - event.pong
            emit('change',pad)
          }
        }
      })
      const tick = (force = false) => {
        const now = performance.now()
        if (!pad.connected) return
        if (now-lastTick > 500) lastPong = now
        lastTick = now
        if (!stale && pad.lastInput !== null && pad.age > 350) {
          stale = true
          Object.assign(pad.input,neutral(),{ready:pad.ready})
          emit('change',pad)
        }
        // The grace covers silence and no more: eight seconds past the last sign of life.
        const input = pad.lastInput ?? started
        if (peer.mode === 'rtc' && (now-Math.max(lastPong,Math.min(grace,lastPong+8000)) > 3000 ||
            now-Math.max(input,Math.min(grace,input+8000)) > 4000))
          return peer.fallback()
        if (force || now-lastPing >= 750) {
          lastPing = now
          pings.add(now)
          if (pings.size > 8) pings.delete(pings.values().next().value)
          peer.send({ping:now,rtt:pad.rtt})
        }
      }
      const started = performance.now()
      peers.set(id,{peer,pad,tick})
      link.pads[slot] = pad
      emit('join',pad)
    }
    function leave(id) {
      const entry = peers.get(id)
      if (!entry) return
      const {pad,peer} = entry
      peers.delete(id)
      peer.close()
      pad.connected = false
      Object.assign(pad.input,neutral())
      link.pads[pad.slot] = null
      emit('leave',pad)
      if (detached && !peers.size) stop(new CloseEvent('close',{code:4001,reason:'Room expired'}))
    }
    const timer = setInterval(() => { for (const p of peers.values()) p.tick() },50)
    function stop(e) {
      if (closed) return
      closed = true
      clearTimeout(retry)
      clearTimeout(timeout)
      clearInterval(timer)
      try { sessionStorage.removeItem(storageKey) } catch {}
      for (const id of peers.keys()) leave(id)
      reject(Object.assign(Error(e.reason || 'Signalling unavailable'),{code:e.code}))
      emit('close',e)
    }
    function open() {
      if (closed) return
      const ws = socket = new WebSocket(signalUrl)
      timeout = setTimeout(()=>ws.close(),10000)
      ws.onopen = () => {
        const keep = [...peers].filter(([,p])=>p.peer.mode === 'rtc').map(([id])=>id)
        write(ws,{type:'host', maxPads, resume, keep, preview, party})
      }
      ws.onmessage = ({data}) => {
        if (closed || ws !== socket) return
        const m = JSON.parse(data)
        if (m.type === 'hosted') {
          clearTimeout(timeout)
          reconnects = 0
          link.code = m.code
          link.locked = m.locked
          resume = {code:m.code,token:m.token}
          try { sessionStorage.setItem(storageKey,JSON.stringify(resume)) } catch {}
          for (const id of peers.keys()) if (!m.keep.includes(id)) leave(id)
          const url = new URL(padUrl,location.href)
          url.hash = m.code
          link.joinUrl = url.href
          emit('online',true)
          resolve(link)
        } else if (m.type === 'vacant') emit('vacant',m.slot)
        else if (m.type === 'join') join(m)
        else if (m.type === 'leave') leave(m.id)
        else if (m.type === 'locked') link.locked = m.locked
        else peers.get(m.id)?.peer.receive(m)
      }
      ws.onclose = e => {
        if (closed || ws !== socket) return
        clearTimeout(timeout)
        if (!link.code && resume && e.code === 4001) {
          resume = undefined
          return open()
        }
        if (!link.code || [4000,4004].includes(e.code)) return stop(e)
        emit('online',false)
        for (const [id,p] of peers) if (p.peer.mode !== 'rtc') leave(id)
        if (e.code === 4001 || e.code === 4003 || reconnects >= 10) {
          if (!peers.size || !party || e.reason === 'Room closed') return stop(e)
          // A working direct race is independent of the lifetime of the
          // signalling room. The garage can explicitly end it to invite again.
          if (e.code === 4001 || e.code === 4003) {
            detached = true
            emit('detached')
            return
          }
        }
        retry = setTimeout(open,Math.min(4000,300 * 2 ** reconnects++))
      }
    }
    open()
  })
}
export const PadLink = {host}
export default PadLink
