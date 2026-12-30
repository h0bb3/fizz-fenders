import {isIP} from 'node:net'

export function sourceKey(address) {
  if (typeof address !== 'string') return
  const ip = address.split('%',1)[0]
  if (isIP(ip) === 4) return ip
  if (isIP(ip) !== 6) return
  // Normalize IPv6 before expanding the compressed zero group for /64.
  const [left,right] = new URL('http://['+ip+']/').hostname.slice(1,-1).split('::')
  const parts = left ? left.split(':') : []
  if (right !== undefined) {
    const tail = right ? right.split(':') : []
    parts.push(...Array(8-parts.length-tail.length).fill('0'),...tail)
  }
  if (parts.slice(0,6).join(':') === '0:0:0:0:0:ffff') {
    const [a,b] = parts.slice(6).map(x=>parseInt(x,16))
    return [a>>8,a&255,b>>8,b&255].join('.')
  }
  return parts.slice(0,4).join(':')
}

// Apply before HTTP headers and TLS. One proxy address can carry many users.
export function connectionGuard(limit) {
  const count = new Map()
  return socket => {
    socket.on('error',()=>socket.destroy())
    try {
      const key = sourceKey(socket.remoteAddress)
      if (!key || count.get(key) >= limit) return socket.destroy()
      count.set(key, (count.get(key) || 0)+1)
      socket.once('close',()=>{
        const left = count.get(key)-1
        if (left) count.set(key,left)
        else count.delete(key)
      })
    } catch { socket.destroy() }
  }
}

export function negotiationBudget() {
  const directions = [{ice:64,sdp:1},{ice:64,sdp:1}]
  return (host,type) => {
    const side = directions[Number(host)]
    if (type === 'ice') return side.ice-- > 0
    if (type === 'offer' || type === 'answer') return side.sdp-- > 0
    return true
  }
}

// Allow a short TCP backlog to drain, then disconnect sustained overruns.
export function excessGuard() {
  let since = 0, drops = 0
  return now => {
    if (now-since >= 5000) { since = now; drops = 0 }
    return ++drops < 1000
  }
}
