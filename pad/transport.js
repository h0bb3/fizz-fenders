const keys = ['gas','brake','drift','item','up','down','left','right','ok','back','ready']
// Bits 11–15 of the key word carry the stick of the tilt pad: 0 means keys
// only (full gas or brake, steering not yet past a dead zone); 1–31 means
// the pad sends axes, and the gas or brake held is (n−1)/30 of full.
const axes = keys.length
export const neutral = () => unpack([0,0,0])
export const pack = (seq, input) => [seq >>> 0,
  Math.round(Math.max(-1, Math.min(1, input.steer || 0)) * 32767),
  keys.reduce((bits,k,i) => bits | (input[k] ? 1 << i : 0), 0) |
    (input.axes ? 1 + Math.round(Math.max(0, Math.min(1, input.level || 0)) * 30) << axes : 0)]
export function unpack(frame) {
  if (!Array.isArray(frame) || frame.length !== 3 || !frame.every(Number.isInteger)) return
  const [seq, steer, bits] = frame
  if (seq < 0 || seq > 0xffffffff || Math.abs(steer) > 32767 || bits < 0 || bits > 0xffff) return
  const stick = bits >>> axes
  const input = {steer:steer / 32767, axes:stick > 0, level:stick ? (stick-1) / 30 : 0}
  keys.forEach((k,i) => { input[k] = Boolean(bits & (1 << i)) })
  return input
}
export function write(ws, message) {
  const limit = message.type === 'input' ? 256 : 32768
  if (ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount > limit) return false
  try { ws.send(JSON.stringify(message)); return true } catch { return false }
}

function bounded(value, depth = 0) {
  if (value === null || typeof value !== 'object') return true
  return depth < 8 && Object.values(value).every(child=>bounded(child,depth+1))
}

// Ordered signalling, two negotiated SCTP streams, one irreversible switch per connection.
export class Peer {
  constructor({host, signal, onMode, onEvent, onInput, onPicture, timeout = 3500}) {
    Object.assign(this, {host, signal, onMode, onEvent, onInput, onPicture})
    this.queue = Promise.resolve()
    this.ice = []
    this.timer = setTimeout(() => this.fallback(), timeout)
    queueMicrotask(() => this.enqueue(() => this.start()))
  }
  enqueue(fn) {
    this.queue = this.queue.then(() => {
      if (!this.closed && this.mode !== 'relay') return fn()
    }).catch(() => this.fallback())
  }
  async start() {
    const pc = this.pc = new RTCPeerConnection({iceServers:[]})
    const state = this.state = pc.createDataChannel('input',
      {negotiated:true, id:0, ordered:false, maxRetransmits:0})
    const events = this.events = pc.createDataChannel('events', {negotiated:true, id:1})
    state.binaryType = 'arraybuffer'
    for (const ch of [state, events]) {
      ch.onclose = ch.onerror = () => this.fallback()
      ch.onopen = () => {
        if (this.closed || this.mode || state.readyState !== 'open' || events.readyState !== 'open') return
        clearTimeout(this.timer)
        this.mode = 'rtc'
        this.onMode('rtc')
      }
    }
    // Match the relay's per-pad budget before decoding direct traffic.
    // A steering stream must never consume the reliable channel's
    // allowance for heartbeats, Pause or other menu actions.
    const budget = rate => {
      let tokens = rate, last = performance.now()
      return () => {
        if (!this.host) return true
        const now = performance.now()
        tokens = Math.min(rate,tokens+(now-last)*rate/1000)
        last = now
        if (tokens < 1) return false
        tokens--
        return true
      }
    }
    const admitInput = budget(120), admitEvent = budget(30)
    state.onmessage = ({data}) => {
      // The other way on the same unreliable stream, the host sends a phone
      // that draws its own view pictures of the race. Only a phone takes one,
      // and only from its own host: it is drawn, never passed on.
      if (!this.host) {
        if (!this.closed && this.mode === 'rtc' && data instanceof ArrayBuffer && data.byteLength <= 1200)
          this.onPicture?.(data)
        return
      }
      if (!admitInput()) return
      if (!this.host || this.closed || this.mode !== 'rtc' || !(data instanceof ArrayBuffer) || data.byteLength !== 8) return
      const d = new DataView(data)
      this.onInput([d.getUint32(0),d.getInt16(4),d.getUint16(6)])
    }
    events.onmessage = ({data}) => {
      if (!admitEvent()) return
      if (this.closed || this.mode === 'relay' || typeof data !== 'string' || data.length > 1024) return
      let event
      try { event = JSON.parse(data) } catch { return }
      if (event && typeof event === 'object') this.onEvent(event)
    }
    pc.onicecandidate = ({candidate}) => {
      if (candidate && !this.closed && this.mode !== 'relay') this.signal('ice', candidate.toJSON())
    }
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') this.fallback()
    }
    if (this.host) {
      await pc.setLocalDescription(await pc.createOffer())
      if (!this.closed && !this.mode) this.signal('offer', pc.localDescription.toJSON())
    }
  }
  receive({type, data}) {
    if (this.closed) return
    if (type === 'relay') return this.fallback(false)
    if (type === 'input' || type === 'event') {
      if (this.mode !== 'relay') return
      if (type === 'input' && this.host) this.onInput(data)
      if (type === 'event' && data && typeof data === 'object') this.onEvent(data)
      return
    }
    this.enqueue(async () => {
      const pc = this.pc
      if (type === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(data)
        else this.ice.push(data)
      } else if (type === (this.host ? 'answer' : 'offer')) {
        await pc.setRemoteDescription(data)
        if (!this.host) {
          await pc.setLocalDescription(await pc.createAnswer())
          if (!this.closed && !this.mode) this.signal('answer', pc.localDescription.toJSON())
        }
        for (const c of this.ice.splice(0)) await pc.addIceCandidate(c)
      }
    })
  }
  fallback(notify = true) {
    if (this.closed || this.mode === 'relay') return
    clearTimeout(this.timer)
    this.mode = 'relay'
    this.pc?.close()
    if (notify) this.signal('relay')
    this.onMode('relay')
  }
  send(event) {
    if (!this.mode || this.closed) return false
    if (!event || typeof event !== 'object' || Array.isArray(event)) return false
    let json
    try { json = JSON.stringify(event) } catch { return false }
    if (!json || new TextEncoder().encode(json).length > 1024) return false
    const data = JSON.parse(json)
    if (!data || typeof data !== 'object' || Array.isArray(data) || !bounded(data)) return false
    if (this.mode === 'relay') return this.signal('event', data)
    if (this.events.readyState !== 'open' || this.events.bufferedAmount > 16384) return false
    try { this.events.send(json); return true } catch { this.fallback(); return false }
  }
  input(frame) {
    if (this.closed || !this.mode) return
    if (this.mode === 'relay') return this.signal('input', frame)
    if (this.state.readyState !== 'open' || this.state.bufferedAmount > 1024) return
    const d = new DataView(new ArrayBuffer(8))
    d.setUint32(0, frame[0])
    d.setInt16(4, frame[1])
    d.setUint16(6, frame[2])
    try { this.state.send(d.buffer); return true } catch { return false }
  }
  // A picture of the race for a phone that draws its own view (pocket.js).
  // Only the host sends one, only directly, and a late one is dropped: the
  // next is 17 ms away. Over the relay the pictures travel as events.
  picture(bytes) {
    if (this.closed || !this.host || this.mode !== 'rtc' || !(bytes instanceof ArrayBuffer) || bytes.byteLength > 1200) return false
    if (this.state.readyState !== 'open' || this.state.bufferedAmount > 4096) return false
    try { this.state.send(bytes); return true } catch { return false }
  }
  close() {
    this.closed = true
    clearTimeout(this.timer)
    this.pc?.close()
  }
}
