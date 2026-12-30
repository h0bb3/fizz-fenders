import {connect} from './connection.js'
import {neutral} from './transport.js'
import {skin} from './config.js'
import {grip} from './grip.js'
import {play, follow, volume, nextVolume} from './sound.js'

const $ = id => document.getElementById(id)
const input = neutral()
let phase, auto = false, waking = false, resultTimer
let send = () => {}, lock, toastTimer, tilting = false, zero, angle, sampleTimer
let remembered = false
try { remembered = localStorage.getItem('steering') === 'tilt' } catch {}
// The tilt pad (grip.js) is the layout a phone gets. The first layout, with
// a slider and four pedals, stays one tap away under ☰ and is what `classic`
// means below. Everything in this file that the two share is unmarked.
let classic = false, wheelpad, hostAxes = false
try { classic = localStorage.getItem('layout') === 'classic' } catch {}
document.body.classList.toggle('grip',!classic)
$('title').textContent = document.title = skin.title
$('icon').textContent = skin.item

function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').hidden = true, 1800)
}
function status({text,slot,mode,rtt,ended}) {
  if (text && !mode && text !== 'Reconnecting…') {
    reset()
    if (text==='Pairing…') phase = null
  }
  if (!phase && slot !== undefined) {
    $('number').textContent = 'P'+(slot+1)
    document.documentElement.style.setProperty('--accent',skin.colors[slot % skin.colors.length])
  }
  $('quality').textContent = text || (mode === 'rtc' ? 'Direct' : 'Relay') +
    (Number.isFinite(rtt) ? ' · ' + Math.round(rtt) + ' ms' : '')
  $('quality').classList.toggle('good',!!mode && (rtt ?? 0)<100)
  if (ended) {
    lock?.release().catch(()=>{})
    $('end').hidden = false
    $('end').querySelector('b').textContent = text
  }
}
function event(data) {
  if (data.race) gauges(data.race)
  if (data.rumble && navigator.vibrate) navigator.vibrate(Math.min(500,Math.max(0,Number(data.rumble))))
  // A channel that stood still delivers its sounds in a heap afterwards. Those are dropped.
  if (data.fx && !(data.seq >= 0 && send.age?.(data.seq) > 300)) play(data.fx)
  if (typeof data.item === 'string') $('icon').textContent = data.item.slice(0,3)
  if (typeof data.message === 'string') toast(data.message.slice(0,48))
  if (typeof data.menu === 'boolean') menu(data.menu)
  window.dispatchEvent(new CustomEvent('padlink',{detail:data}))
}

const pointers = new Map()
const chords = new Map()
// A gas press can slide onto drift or item without lifting off the throttle.
// Recompute the union so releasing one pointer never releases another's key.
function buttons() {
  const held = new Set([...pointers.values(),...chords.values()])
  for (const el of document.querySelectorAll('[data-key]')) {
    input[el.dataset.key] = [...held].some(button => button.dataset.key === el.dataset.key) || (el === gas && auto)
    el.classList.toggle('held',held.has(el))
  }
  axes()
}
// On the tilt pad gas and brake come from the stick, and the snapshot says
// so (`axes`) to a host that has announced it reads levels.
function axes() {
  if (!wheelpad) return
  wheelpad.apply()
  input.axes = hostAxes
}
const wheel = $('wheel')
function steer(value) {
  input.steer = Math.min(1,Math.max(-1,value))
  wheel.style.setProperty('--position',(50+input.steer*34)+'%')
  wheel.setAttribute('aria-valuenow',Math.round(input.steer*100))
}
function slide(e) {
  const box = wheel.getBoundingClientRect()
  steer(((e.clientX-box.left)/box.width-.5)/.34)
}
function release(e) {
  const el = pointers.get(e.pointerId)
  if (!el) return
  pointers.delete(e.pointerId)
  chords.delete(e.pointerId)
  if (el === wheel) steer(0)
  else buttons()
  send()
}
for (const el of [wheel,...document.querySelectorAll('[data-key]')]) {
  el.onpointerdown = e => {
    e.preventDefault()
    if (el === wheel && (tilting || [...pointers.values()].includes(wheel))) return
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,el)
    if (el === wheel) slide(e)
    else buttons()
    send()
  }
  el.onlostpointercapture = el.onpointerup = el.onpointercancel = release
}
const gas = document.querySelector('[data-key=gas]')
// The same goes for the left thumb of the tilt pad: holding Drift, it rolls
// onto Drink to throw and back, without ever letting the drift go.
const reachable = {gas:['item','drift'],drift:['item'],item:['drift']}
for (const el of [gas,$('drift'),$('drink')]) el.onpointermove = e => {
  if (pointers.get(e.pointerId) !== el) return
  const over = document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
  const extra = reachable[el.dataset.key].includes(over?.dataset.key) ? over : undefined
  if (extra === chords.get(e.pointerId)) return
  if (extra) chords.set(e.pointerId, extra)
  else chords.delete(e.pointerId)
  buttons()
  send()
}
wheel.onpointermove = e => { if (pointers.get(e.pointerId) === wheel) { slide(e); send() } }
function reset() {
  auto = false
  $('auto').setAttribute('aria-pressed',false)
  pointers.clear()
  chords.clear()
  document.querySelectorAll('.held').forEach(el => el.classList.remove('held'))
  wheelpad?.release()
  Object.assign(input,neutral(),{ready:input.ready})
  steer(0)
  axes()
}
window.addEventListener('blur', () => { reset(); send() })
for (const type of ['contextmenu','selectstart','gesturestart','touchmove','dblclick'])
  document.addEventListener(type, e => e.preventDefault(), {passive:false})
function menu(enabled) {
  if ($('drive').hidden === enabled) return
  reset()
  $('drive').hidden = enabled
  $('nav').hidden = !enabled
  $('menu').textContent = enabled ? 'Drive' : 'Menu'
  $('menu').setAttribute('aria-pressed',enabled)
  send()
}
function tap(id,fn) {
  const button = typeof id === 'string' ? $(id) : id
  let pressed,action
  button.onpointerdown = e => {
    if (button.disabled || e.button !== 0) return
    pressed = e.pointerId
    action = button.dataset.action
  }
  button.onpointercancel = () => { pressed = undefined }
  button.onpointerup = e => {
    if (e.pointerId === pressed && action === button.dataset.action && !button.disabled && e.button === 0) fn()
    pressed = undefined
  }
  button.onclick = e => { if (e.detail === 0) fn() } // keyboard or assistive activation
}
tap('menu', () => menu(!$('drive').hidden))
tap('ready', () => {
  if (phase) return command('ready')
  input.ready = !input.ready
  $('ready').setAttribute('aria-pressed',input.ready)
  send()
})

function orient(e) {
  if (!tilting || !Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
  clearTimeout(sampleTimer)
  sampleTimer = setTimeout(() => { steer(0); send() },1200)
  const rotation = screen.orientation?.angle ?? window.orientation ?? 90
  // Euler beta flips at upright. Elevation is continuous in either orientation.
  const elevation = Math.asin(Math.sin(e.beta*Math.PI/180))*180/Math.PI
  angle = rotation === 90 ? elevation : rotation === 270 || rotation === -90 ? -elevation : e.gamma
  zero ??= 0
  if ($('drive').hidden || document.hidden) return
  const diff = (angle-zero+540)%360-180
  steer(Math.sign(diff)*Math.max(0,Math.abs(diff)-2)/28)
}
function setMode(active, save = true) {
  reset()
  tilting = active
  zero = angle = undefined
  clearTimeout(sampleTimer)
  $('tilt').setAttribute('aria-pressed',active)
  $('tilt').textContent = active ? 'Use slider' : 'Tilt'
  $('center').hidden = !active
  $('hint').textContent = active ? 'Tilt to steer' : 'Slide to steer'
  if (active) {
    window.addEventListener('deviceorientation',orient)
    sampleTimer = setTimeout(() => { setMode(false,false); toast('No motion data · use slider') },2500)
  } else window.removeEventListener('deviceorientation',orient)
  if (save) try { localStorage.setItem('steering',active ? 'tilt' : 'slider') } catch {}
}
async function enableTilt() {
  if (!isSecureContext || !window.DeviceOrientationEvent) return toast('Tilt needs HTTPS and motion sensors')
  try {
    if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted')
      return toast('Motion permission required')
    setMode(true)
  } catch { toast('Motion permission required') }
}
$('tilt').onclick = () => tilting ? setMode(false) : enableTilt()
tap('center', () => { zero = angle; steer(0); send(); toast('Centred') })
window.addEventListener('orientationchange', () => { zero = undefined; reset(); send() })
if (classic && remembered && isSecureContext && window.DeviceOrientationEvent) {
  if (DeviceOrientationEvent.requestPermission) $('tilt').textContent = 'Enable tilt'
  else setMode(true,false)
}

const root = document.documentElement
const stage = $('stage')
function sheet(open) {
  reset()
  send()
  $('sheet').hidden = !open
  // It opens as the finger lifts, and the click of that same tap, or a
  // second quick one, would press whatever setting now lies under the
  // finger. Only the buttons rest: the sheet itself must keep taking the
  // touches, or they fall through to the pad beneath and throw a drink.
  const buttons = $('sheet').querySelectorAll('button')
  for (const button of buttons) button.inert = open
  if (open) setTimeout(() => { for (const button of buttons) button.inert = false },350)
}
tap('gear', () => sheet($('sheet').hidden))
tap('done', () => sheet(false))
$('volume').lastElementChild.textContent = volume()
tap('volume', () => { $('volume').lastElementChild.textContent = nextVolume() })
$('swap').lastElementChild.textContent = classic ? 'Slider and pedals' : 'Tilt and stick'
// These three belong to the tilt pad.
for (const id of ['steerBy','sense','side']) $(id).hidden = classic
tap('swap', () => {
  try { localStorage.setItem('layout',classic ? 'grip' : 'classic') } catch {}
  location.reload()
})

// ---- The tilt pad's own page furniture ----
// Sideways: plenty of phones are locked to portrait by their owner, and an
// iPhone cannot be turned by a page. Rather than leave such a driver at a
// "turn your phone" card for ever, turn the picture a quarter inside the
// upright page. Gravity (grip.js) says which way; without a sensor the
// card's own button does it.
let lean = 0, insist = false, turnedNow = 0
// Which thumb has the stick. The other one gets Drift and Drink.
let lefty = false
try { lefty = localStorage.getItem('grip-side') === 'left' } catch {}
function side(left) {
  if (left !== lefty) try { localStorage.setItem('grip-side',left ? 'left' : 'right') } catch {}
  lefty = left
  // Nothing held may survive the buttons changing places.
  reset()
  send()
  document.body.classList.toggle('lefty',lefty)
  $('side').lastElementChild.textContent = $('goSide').lastElementChild.textContent = lefty ? 'Left thumb' : 'Right thumb'
  $('how').textContent = 'Drift and Drink are under the '+(lefty ? 'right' : 'left')+' thumb'
  wheelpad?.measure()
}
function turn(next = lean) {
  lean = next
  const upright = innerHeight > innerWidth
  const direction = classic || !upright ? 0 : lean || (insist ? turnedNow || 1 : 0)
  document.body.classList.toggle('sideways',direction !== 0)
  document.body.classList.toggle('counter',direction < 0)
  if (direction) {
    const pad = getComputedStyle(document.body)
    const edge = side => parseFloat(pad['padding'+side]) || 0
    stage.style.width = document.body.clientHeight-edge('Top')-edge('Bottom')+'px'
    stage.style.height = document.body.clientWidth-edge('Left')-edge('Right')+'px'
  } else stage.style.width = stage.style.height = ''
  if (direction !== turnedNow || (upright && !direction)) {
    // Nothing held may survive the picture changing under the thumbs, or
    // the turn card lying over them.
    reset()
    send()
  }
  turnedNow = direction
  wheelpad?.turned(direction)
}
if (!classic) {
  // An upright page that has not turned itself shows the turn card over the
  // controls. A phone on its side reads as full lock in that picture, so
  // nothing is driven until the controls can be seen.
  const covered = () => innerHeight > innerWidth && !turnedNow
  wheelpad = grip({$, input, steer, toast, turn, send:() => send(), refresh:axes,
    racing:() => !$('drive').hidden,
    driving:() => !$('drive').hidden && $('sheet').hidden && !document.hidden && !covered()})
  axes()
  side(lefty)
  tap('side', () => side(!lefty))
  tap('recentre', () => { wheelpad.centre(); send() })
  tap('upright', () => { insist = true; turn() })
  window.addEventListener('resize', () => turn())
  // One tap opens everything a page may only do from a tap: the motion
  // question on iOS (only for a driver who tilts), fullscreen with the
  // screen locked sideways where the platform has it (not on iPhone), and
  // the screen staying awake. The same tap says how this driver steers.
  $(wheelpad.wanted === 'stick' ? 'goStick' : 'go').classList.add('chosen')
  $('goSide').onclick = () => side(!lefty)
  const begin = way => {
    $('gate').hidden = true
    wheelpad.steerBy(way)
    const request = root.requestFullscreen || root.webkitRequestFullscreen
    if (request && !(document.fullscreenElement || document.webkitFullscreenElement))
      Promise.resolve(request.call(root)).then(() => screen.orientation?.lock?.('landscape')).catch(() => {})
    wake()
  }
  $('go').onclick = () => begin('tilt')
  $('goStick').onclick = () => begin('stick')
  // On iOS a swipe from the screen edge under the thumb would leave the page.
  $('drive').addEventListener('touchstart', e => e.preventDefault(), {passive:false})
}
$('full').hidden = !(root.requestFullscreen || root.webkitRequestFullscreen)
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else {
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root)
      // Leaving fullscreen drops the lock the start card took. Take it again.
      if (!classic) await screen.orientation?.lock?.('landscape').catch(() => {})
    }
  } catch { toast('Fullscreen unavailable') }
}
async function wake() {
  if (waking || !$('end').hidden || document.hidden || !navigator.wakeLock || (lock && !lock.released)) return
  waking = true
  try {
    lock = await navigator.wakeLock.request('screen')
    if (document.hidden || !$('end').hidden) await lock.release()
  } catch {} finally { waking = false }
}
document.addEventListener('visibilitychange',wake)
document.addEventListener('pointerdown',wake)
window.addEventListener('pageshow',wake)
window.addEventListener('hashchange', () => location.reload())
tap('auto', () => {
  auto = !auto
  $('auto').setAttribute('aria-pressed',auto)
  buttons()
  send()
})
function command(action) {
  if (!send.action?.(action,phase)) toast('Waiting for the big screen')
}
for (const el of document.querySelectorAll('[data-action]'))
  tap(el.id,()=>{ if (!el.disabled) command(el.dataset.action) })

// ---- The garage of the tilt pad: choose by picture ----
// The host sends its catalogs as data (names of `cast` and `karts`, `tags`),
// what this seat has (`id`, `model`) and who holds each driver (`held`: a
// seat number, negative when that seat is ready and keeps it). The pictures
// are baked from the game's models into cast/, by the same indices. A host
// that sends no catalog gets the buttons that step through the choices.
let catalog = ''
function pickers(g) {
  const key = JSON.stringify([g.cast,g.karts])
  if (key === catalog) return
  catalog = key
  for (const [box,kind,names] of [[$('cast'),'driver',g.cast],[$('karts'),'kart',g.karts]])
    box.replaceChildren(...names.slice(0,10).map((name,i) => {
      const button = document.createElement('button'), picture = new Image(), label = document.createElement('span')
      button.className = 'pick'
      button.setAttribute('role','radio')
      button.setAttribute('aria-label',String(name))
      picture.alt = ''
      picture.draggable = false
      // A driver added to the game before its picture is baked shows its name.
      picture.onerror = () => button.classList.add('blank')
      picture.onload = () => button.classList.remove('blank')
      label.textContent = String(name).slice(0,12)
      button.append(picture,label)
      tap(button, () => command(kind+i))
      return button
    }))
}
function garage(g) {
  const pictured = !classic && Array.isArray(g.cast) && Array.isArray(g.karts) &&
    Number.isInteger(g.id) && Number.isInteger(g.model)
  document.body.classList.toggle('pictured',pictured)
  if (!pictured) return
  pickers(g)
  const show = (picture,file) => { if (picture.dataset.file !== file) picture.src = 'cast/'+(picture.dataset.file = file)+'.webp' }
  const fixed = g.tips || g.ready
  for (const [i,button] of [...$('cast').children].entries()) {
    const seat = Number(g.held?.[i]) || 0
    show(button.firstChild,'driver-'+i)
    button.setAttribute('aria-checked',i === g.id)
    button.disabled = fixed || seat < 0
    if (seat) button.dataset.seat = 'P'+Math.abs(seat)
    else delete button.dataset.seat
  }
  for (const [i,button] of [...$('karts').children].entries()) {
    show(button.firstChild,'kart-'+i+'-'+g.id)
    button.setAttribute('aria-checked',i === g.model)
    button.disabled = fixed
  }
  show($('face'),'driver-'+g.id)
  show($('ride'),'kart-'+g.model+'-'+g.id)
  $('who').textContent = g.driver
  $('what').textContent = [g.kart,g.tags?.[g.model]].filter(Boolean).join(' · ')
}

// The top corner changes from Race to Skip to Pause under the same
// thumb. Ignore a trailing tap, including one held across the transition.
let cornerTimer,cornerAction
function startCorner(action) {
  if (cornerAction === action) return
  cornerAction = action
  const button = $('pause')
  clearTimeout(cornerTimer)
  button.disabled = true
  if (action) cornerTimer = setTimeout(()=>{ button.disabled = false },550)
}
function gauges(g) {
  follow(g)
  const title = g.phase === 'title', live = g.phase === 'playing', finished = g.phase === 'results'
  if (phase !== g.phase) {
    // Until the first screen arrives, Ready is a generic controller bit.
    // Carry an early tap into the garage once, as an ordered game action.
    const earlyReady = !phase && input.ready && title && !g.ready
    input.ready = false
    // From the garage or a result, not a resume and not a phone that woke.
    if (live && (phase === 'title' || phase === 'results')) wheelpad?.newRace()
    phase = g.phase
    // A final pedal tap must never accept a result behind it.
    clearTimeout(resultTimer)
    $('goHome').disabled = $('next').disabled = finished
    if (finished) resultTimer = setTimeout(()=>{
      $('goHome').disabled = $('next').disabled = false
    },1500)
    reset()
    send()
    if (earlyReady) command('ready')
  }
  if (hostAxes !== !!g.axes) {
    hostAxes = !!g.axes
    axes()
  }
  root.style.setProperty('--accent',skin.colors[(g.player-1)%skin.colors.length])
  $('number').textContent = 'P'+g.player
  $('title').textContent = g.driver
  $('number').setAttribute('aria-label','You are P'+g.player+' · '+g.driver)
  $('speed').hidden = !title || !g.speed
  $('place').textContent = g.tips ? 'Tips on TV' : title ? g.readyCount+'/'+g.players+' ready' : g.place
  $('lobby').hidden = !title
  $('drive').hidden = !live
  $('nav').hidden = $('menu').hidden = true
  $('pit').hidden = title || live
  $('ready').hidden = !title
  $('ready').textContent = g.ready ? 'Ready ✓' : 'Ready'
  $('ready').setAttribute('aria-pressed',!!g.ready)
  $('start').hidden = !title || !g.leader
  $('start').disabled = g.tips || !g.canStart
  $('auto').hidden = !live
  $('rear').hidden = !live && !(finished && g.film)
  $('rear').textContent = finished ? 'Finish cam' : 'Rear'
  startCorner(live && g.leader ? (g.card ? 'skip' : 'pause') : null)
  $('pause').hidden = !live || !g.leader
  $('pause').textContent = g.card ? 'Skip' : 'Pause'
  $('pause').dataset.action = g.card ? 'skip' : 'pause'
  if (title) {
    for (const id of ['driver','kart','mode','track']) $(id).lastElementChild.textContent = g[id]
    $('speed').textContent = $('klass').lastElementChild.textContent = g.speed || ''
    $('speed').disabled = $('klass').disabled = g.tips || !g.leader
    $('klass').hidden = !g.speed
    garage(g)
    $('track').disabled = g.tips || !g.leader || g.cup
    $('mode').disabled = g.tips || !g.leader
    $('driver').disabled = $('kart').disabled = g.tips || g.ready
  } else if (!live) {
    $('result').textContent = finished ? g.place+' · '+g.driver : g.phase === 'paused' ? 'Paused' : 'On the big screen'
    $('goHome').hidden = $('next').hidden = !g.leader || g.phase === 'help'
    $('waiting').hidden = g.leader || g.phase === 'help'
    $('waiting').textContent = 'Waiting for P'+g.captain
    $('next').textContent = finished ? g.next : 'Resume'
  } else {
    const color = Number.isInteger(g.color) ? '#'+(g.color&0xffffff).toString(16).padStart(6,'0') : ''
    $('drink').style.setProperty('--flavor',color)
    $('icon').textContent = g.drink || 'Drink'
    $('range').textContent = Number.isInteger(g.range) ? g.range+' in range' : ''
    $('drift').style.setProperty('--level',g.pressure+'%')
    $('pressure').textContent = g.cue || (g.pressure >= 100 ? 'Pop now!' : g.pressure >= 38 ? 'Release!' : 'Drift')
    $('charge').textContent = g.pressure+'%'
  }
}

$('end').querySelector('form').onsubmit = e => {
  e.preventDefault()
  const next = $('room').value.toUpperCase()
  // Replace the entry form so an accidental swipe cannot rejoin another room.
  location.replace('#'+next)
  if (next === code) location.reload()
}
const code = location.hash.slice(1).toUpperCase()
if (/^[A-HJKMNP-Z2-9]{6}$/.test(code)) {
  $('gate').hidden = classic
  send = connect({code,input,status,event,reset})
}
else status({text:'Enter the room code',ended:true})
