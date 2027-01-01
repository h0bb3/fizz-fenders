import {Peer, pack, write} from './transport.js'
import {signalUrl} from './config.js'

export function connect({code, input, status, event, reset, picture}) {
  const key = 'kart-link:' + signalUrl + ':' + code
  let token, ws, peer, timer, watchdog, retry, stopped = false, detached = false, tries = 0
  const sent = new Array(256) // [sequence, time] of the latest frames that left
  let lastPing, lastSent, seq, previous, mode, slot, id, repeatUntil = 0, grace = 0
  try { token = localStorage.getItem(key) } catch {}
  const send = (force = false) => {
    if (!mode) return
    const frame = pack(seq, input)
    const now = performance.now()
    // Coalesce high-refresh steering with the 60 Hz timer. Button edges
    // and returning to centre still go out immediately.
    if (previous && previous[2] === frame[2] && frame[1] && now-lastSent < 10) return
    const changed = !previous || frame[1] !== previous[1] || frame[2] !== previous[2]
    if (changed) repeatUntil = now+100
    if (!force && now > repeatUntil && !frame[1] && !(frame[2] & 1023) && now-lastSent < 90) return
    if (!peer.input(frame)) return
    sent[frame[0]%sent.length] = [frame[0],now]
    previous = frame
    seq++
    lastSent = now
  }
  function pump() {
    clearTimeout(timer)
    let next = performance.now()
    function step() {
      send()
      next = Math.max(next + 1000/60, performance.now()+4)
      timer = setTimeout(step,next-performance.now())
    }
    step()
  }
  function dropPeer() {
    clearTimeout(timer)
    mode = null
    previous = null
    peer?.close()
    peer = null
  }
  function disconnect() {
    clearTimeout(retry)
    clearInterval(watchdog)
    if (!ws) return
    ws.onclose = ws.onmessage = ws.onopen = null
    ws.close(4010,'Pad suspended')
    ws = null
  }
  function pair(m) {
    dropPeer()
    reset()
    slot = m.slot
    id = m.id
    token = m.token
    try { localStorage.setItem(key,token) } catch {}
    seq = 0
    sent.fill(undefined)
    status({slot,text:'Pairing…'})
    peer = new Peer({
      host:false, signal:(type,data) => write(ws,{type,data}),
      onPicture:picture,
      onMode(transport) {
        if (detached && transport !== 'rtc') {
          stopped = true
          disconnect()
          dropPeer()
          status({text:'Room expired',ended:true})
          return
        }
        tries = 0
        mode = transport
        lastPing = performance.now()
        status({slot,mode})
        pump()
      },
      onEvent(data) {
        if (typeof data.ping === 'number') {
          lastPing = performance.now()
          peer.send({pong:data.ping})
          status({slot,mode,rtt:data.rtt})
        } else event(data)
      }
    })
  }
  function open() {
    disconnect()
    if (stopped || document.hidden) return
    detached = false
    if (mode !== 'rtc') {
      dropPeer()
      status({text:tries ? 'Reconnecting…' : 'Connecting…'})
    }
    ws = new WebSocket(signalUrl)
    ws.onopen = () => write(ws,{type:'join', code, token, keep:mode === 'rtc' ? id : undefined})
    ws.onmessage = ({data}) => {
      const m = JSON.parse(data)
      if (m.type === 'joined') pair(m)
      else if (m.type === 'continued') {
        if (mode !== 'rtc' || id !== m.id) { dropPeer(); open(); return }
        tries = 0
        status({slot,mode})
      } else peer?.receive(m)
    }
    ws.onclose = ({code,reason}) => {
      disconnect()
      if (mode === 'rtc' && code === 4001 && (reason === 'Room unavailable' || reason === 'Room expired')) {
        detached = true
        status({slot,mode})
        watchdog = setInterval(()=>{
          if (performance.now()-lastPing > 6000) {
            clearInterval(watchdog)
            peer?.fallback()
          }
        },1000)
        return
      }
      if ([4000,4001,4002,4004,4005].includes(code)) {
        stopped = true
        dropPeer()
        reset()
        status({text:reason || 'Disconnected', ended:true})
      } else {
        if (mode !== 'rtc') dropPeer()
        status({text:'Reconnecting…'})
        retry = setTimeout(open, Math.min(5000,350 * 2 ** tries++))
      }
    }
    lastPing = performance.now()
    watchdog = setInterval(() => {
      const silence = performance.now()-Math.max(lastPing,Math.min(grace,lastPing+8000))
      if (silence > 6000 && mode === 'rtc') peer.fallback()
      else if (silence > 8000) open()
    },1000)
  }
  function suspend() {
    reset()
    send(true)
    disconnect()
    dropPeer()
  }
  document.addEventListener('visibilitychange', () => document.hidden ? suspend() : open())
  window.addEventListener('pagehide',suspend)
  window.addEventListener('pageshow', () => { if (!ws) open() })
  window.addEventListener('online', () => { if (!ws || !mode) open() })
  open()
  const flush = () => send(true)
  flush.action = (action,phase) => peer?.send({action,phase})
  // This page is about to stand still, building the race it draws. What it does
  // not hear meanwhile says nothing of its host: for eight seconds past the
  // last ping at most.
  flush.spare = ms => { grace = Math.max(grace,performance.now()+Math.min(30000,Math.max(0,+ms || 0))) }
  // Milliseconds since that frame left. A frame this pairing does not remember is too old to tell.
  flush.age = n => {
    const entry = sent[n%sent.length]
    return entry?.[0] === n ? performance.now()-entry[1] : Infinity
  }
  return flush
}
