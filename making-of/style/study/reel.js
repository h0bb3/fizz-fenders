// Era extras for the screens between races. Each has its own switch and nothing here runs during a
// race: ?iris=0 ?cards=0 ?weave=0
const Reel = (() => {
  const q = new URLSearchParams(location.search), on = k => q.get(k) !== '0' && LOOK !== 'today' && !q.has('stage')
  const film = LOOK === 'film', layer = document.createElement('canvas'), x = layer.getContext('2d')
  Object.assign(layer.style, { position:'fixed', inset:0, width:'100%', height:'100%', zIndex:90, pointerEvents:'none', display:'none' }); document.body.append(layer)
  const fit = () => { if (layer.width !== innerWidth || layer.height !== innerHeight) { layer.width = innerWidth; layer.height = innerHeight } }
  // The iris: a hand-cut hole, redrawn eight times a second.
  function hole(cx, cy, r, t) {
    fit(); const w = layer.width, h = layer.height, s = Math.floor(t * 8); x.clearRect(0, 0, w, h); if (r > Math.hypot(w, h)) return
    x.fillStyle = film ? '#0b090b' : '#1c1022'; x.beginPath(); x.rect(0, 0, w, h)
    if (r > 0) { for (let i = 0; i <= 72; i++) { const a = -i / 72 * Math.PI * 2, k = r * (1 + .012 * Math.sin(a * 5 + s * 2.4) + .008 * Math.sin(a * 11 - s)); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k) } }
    x.fill('evenodd')
  }
  const run = (seconds, draw) => new Promise(done => { const t0 = performance.now(); layer.style.display = 'block'; const f = () => { const t = (performance.now() - t0) / 1000; draw(Math.min(1, t / seconds), t); t < seconds ? requestAnimationFrame(f) : done() }; f() })
  const full = () => Math.hypot(innerWidth, innerHeight) * .75
  const where = () => { const v = new THREE.Vector3(0, 2.2, 0).applyMatrix4(cars[state === 'playing' ? 0 : hero].obj.matrixWorld).project(camera); return state === 'playing' && seats > 1 ? [innerWidth / 2, innerHeight / 2] : [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight] }
  const smooth = k => k * k * (3 - 2 * k)
  // Close to a ring round the face, hold it for a wink, shut.
  const close = (keep = .16) => { const [a, b] = where(), R = full(), r = innerHeight * keep; return run(.95, (k, t) => hole(a, b, k < .55 ? R + (r - R) * smooth(k / .55) : k < .84 ? r : r * (1 - smooth((k - .84) / .16)), t)) }
  const open = () => run(.55, (k, t) => { const [a, b] = where(); hole(a, b, full() * smooth(k) ** 1.5, t) }).then(() => { layer.style.display = 'none' })

  const LINES = { Pip:'WHO LOST A TOOTH AND BLAMES THE BRAKES', Bram:'WHOSE HAIR ARRIVES FIRST', Zing:'AND HIS ONLY LEAF', Lulu:'WHO IS FASTER BECAUSE IT SAYS SO', Nubbs:'WHO DID ALL THIS BEFORE THERE WERE WHEELS', 'Mo & Jo':'WHO HAVE NEVER AGREED ON A CORNER' }
  function card(k, t) {
    fit(); const w = layer.width, h = layer.height, u = Math.min(w / 1440, h / 900), s = Math.floor(t * 12), me = roster[cars[0].id], C = c => film ? '#efe6cf' : c
    x.setTransform(1, 0, 0, 1, 0, 0); const g = x.createRadialGradient(w / 2, h / 2, h * .1, w / 2, h / 2, w * .62); for (const [p, c] of film ? [[0, '#5a554c'], [.6, '#2b2826'], [1, '#0e0c0d']] : [[0, '#28a39c'], [.62, '#12605f'], [1, '#0a2f36']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(0, 0, w, h)
    x.translate(w / 2 + Math.sin(s * 2.1) * 1.1, h / 2 + Math.sin(s * 3.7) * 1.4); x.scale(u, u); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
    // A bottle label: scalloped seal behind, straw-striped frame.
    x.save(); x.rotate(t * .06); x.fillStyle = film ? '#ffffff12' : '#ffffff1f'; for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, 0); x.lineTo(-62, -900); x.lineTo(62, -900); x.fill() } x.restore()
    x.lineWidth = 16; x.strokeStyle = C('#fff4da'); x.beginPath(); x.roundRect(-630, -372, 1260, 744, 60); x.stroke(); x.setLineDash([22, 22]); x.strokeStyle = film ? '#1a1718' : '#e2263f'; x.stroke(); x.setLineDash([])
    const text = (str, y, size, fill, line = size * .17, arc = 0) => { x.font = size + 'px Lilita'; const put = (c, a, b, r) => { x.save(); x.translate(a, b); x.rotate(r); x.strokeStyle = '#1c1022'; x.lineWidth = line; x.strokeText(c, 0, size * .05); x.fillStyle = '#1c1022'; x.fillText(c, 0, size * .10); x.fillStyle = C(fill); x.fillText(c, 0, 0); x.restore() }
      if (!arc) return put(str, 0, y, 0); const widths = [...str].map(c => x.measureText(c).width * 1.04), W = widths.reduce((a, b) => a + b); let at = -W / 2; [...str].forEach((c, i) => { const m = at + widths[i] / 2; at += widths[i]; put(c, m, y + arc * (m / (W / 2)) ** 2, Math.atan(2 * arc * m / (W / 2) ** 2)) }) }
    text(circuits[zone].name.toUpperCase(), -205, 142, '#ffcc3a', 24, 66)
    text(seats > 1 ? 'A CAPER FOR ' + ['', '', 'TWO', 'THREE', 'FOUR'][seats] + ' FRUITS' : 'A CAPER IN ' + (laps === 1 ? 'ONE LAP' : 'TWO LAPS'), -62, 40, '#fff4da')
    const n = seats, size = n > 1 ? 210 : 250; for (let i = 0; i < n; i++) { const im = faces[cars[i].id]; if (!im?.complete) continue; const cx = (i - (n - 1) / 2) * 235, hop = Math.abs(Math.sin(t * 6.3 + i * 1.57)); x.save(); x.translate(cx, 96); x.beginPath(); x.arc(0, 0, size * .47, 0, 7); x.fillStyle = C(['#ff8a5c', '#ffcc3a', '#fff4da', '#7fd6d0'][i % 4]); x.fill(); x.lineWidth = 9; x.strokeStyle = '#1c1022'; x.stroke(); x.clip(); x.translate(0, size * .10); x.scale(1 + .05 * hop, 1 - .07 * hop); x.drawImage(im, -size * .5, -size * .56, size, size); x.restore() }
    if (n === 1) { text('STARRING ' + me.name.toUpperCase(), 262, 52, '#ffcc3a'); text(LINES[me.name], 316, 25, '#fff4da', 6) } else text(cars.slice(0, n).map(p => roster[p.id].name.toUpperCase()).join('  ·  '), 276, 40, '#ffcc3a')
    x.setTransform(1, 0, 0, 1, 0, 0)
  }
  let faces = [], busy = false, skip = false
  // Gate weave: the title and result screens tremble by a pixel, twelve times a second.
  const speck = document.createElement('canvas'); speck.width = speck.height = 160; { const c = speck.getContext('2d'), d = c.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i+1] = d.data[i+2] = v; d.data[i+3] = 9 } c.putImageData(d, 0, 0) }
  const grain = document.createElement('div'); Object.assign(grain.style, { position:'fixed', inset:'-90px', zIndex:80, pointerEvents:'none', display:'none', backgroundImage:`url(${speck.toDataURL()})`, boxShadow:'inset 0 0 220px 90px #14081a40' }); document.body.append(grain)
  let tick = -1, weaving = false
  function weave() {
    const menu = on('weave') && ['title', 'over', 'won', 'help', 'paused'].includes(state), n = Math.floor(performance.now() / 83)
    if (menu !== weaving) { weaving = menu; grain.style.display = menu ? 'block' : 'none'; for (const e of [renderer.domElement, ...document.querySelectorAll('.screen,#title,#over')]) { e.style.translate = ''; e.style.scale = menu && e === renderer.domElement ? '1.006' : '' } }
    if (menu && n !== tick) { tick = n; const a = Math.sin(n * 2.3) * .9 + Math.sin(n * .71) * .8, b = Math.sin(n * 1.7 + 1) * 1.1; renderer.domElement.style.translate = `${a.toFixed(2)}px ${b.toFixed(2)}px`; grain.style.backgroundPosition = `${n * 53 % 160}px ${n * 97 % 160}px`; const s = document.querySelector('#title.show,#over.show'); if (s) s.style.translate = `${(-a * .5).toFixed(2)}px ${(b * .6).toFixed(2)}px` }
    requestAnimationFrame(weave)
  }
  addEventListener('keydown', () => { skip = true }); addEventListener('pointerdown', () => { skip = true })
  return { on, install() {
    if (LOOK === 'today' || q.has('stage')) return
    faces = portraits.map(html => { const d = document.createElement('div'); d.innerHTML = html; return d.firstChild }); weave()
    const go = startRound; startRound = async function () {
      if (busy) return; busy = true
      try { if (on('iris')) await close(); if (on('cards')) { skip = false; await run(2.4, (k, t) => { if (!skip) card(k, t) ; else k = 1 }).then(() => 0) } } finally { busy = false }
      go(); if (on('iris')) await open(); else layer.style.display = 'none'
    }
  } }
})()
