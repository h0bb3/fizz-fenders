import {connect} from './connection.js'
import {neutral} from './transport.js'
import {skin} from './config.js'
import {grip} from './grip.js'
import {play, follow, volume, nextVolume, steps} from './sound.js'

const $ = id => document.getElementById(id)
const input = neutral()
let phase, round, waking = false, resultTimer, waved = false
let send = () => {}, lock, toastTimer
// The pad is held sideways: tilting steers, and so does the stick under one
// thumb, while the other has Drift and Drink (grip.js, `wheelpad` below).
// There is one layout.
// A phone that still has the first one in its storage (`layout`,
// `steering`) gets this one: those keys are no longer read.
let hostAxes = false
$('title').textContent = document.title = skin.title
$('icon').textContent = skin.item

function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').hidden = true, 1800)
}
// ---- The race on this phone ----
// Without a big screen the game itself is a frame under the pad (pocket.js
// in the game). On the phone that opened the room (#host) the frame runs
// the race and this pad is its own P1, with no network between them. On any
// other phone the frame only draws what the host sends: its pictures come
// on the unreliable stream and the rest as events, and both are handed on
// untouched. The frame gets no touch: the pad lies over all of it.
const hosting = location.hash === '#host'
let view, viewReady = false, heard = 0, entered = false
const game = () => viewReady ? view.contentWindow.pocketLink : undefined
function openView(role) {
  if (view) return
  view = $('view')
  document.body.classList.add('pocket')
  view.hidden = false
  view.src = '../index.html#pocket='+role
  watchView(role)
}
// Nobody is ready before the game under the pad runs, so Ready says «Loading…» until it does,
// and that must not last for ever. The game keeps a log of its start (`bootLog` in its page):
// a script that did not arrive is asked for once more without a word and then said; a start
// that broke is said with what broke; and a start that only takes long is said every half
// minute, with the same way to ask again, while the waiting goes on.
const patience = 30000
let watching = 0, loads = 0
function watchView(role) {
  // The game loads on the thread this pad answers its host from.
  send.spare?.(25000)
  const began = performance.now()
  let told = 0, closed = 0, said = false
  clearInterval(watching)
  const wait = watching = setInterval(() => {
    const waited = performance.now()-began
    // Nothing is known to be wrong: said every half minute, and waited for.
    const slow = trace => { if (waited > patience*(told+1)) { told++; stuck(role,'slow',trace) } }
    let api, log, whole = false, blank = true
    try {
      const page = view.contentWindow
      // The page that was asked to go stays until the next one answers, which it may never do.
      if (page.leaving) return slow('again')
      api = page.pocketLink
      log = page.bootLog
      whole = page.document.readyState === 'complete'
      blank = page.location.href === 'about:blank'
      closed = 0
    } catch {
      // A page of the browser's own, for an address that did not answer, is closed to this one.
      // It stays until the next page answers, so it is said once and the watch goes on.
      if (!closed) closed = waited
      if (waited-closed > 4000 && !said) { said = true; stuck(role,'missing','the page',true) }
      return
    }
    // How far the start came, the first error nobody caught, and what the start itself died of.
    const trace = [log?.stage,log?.errors[0],log?.failed].filter(Boolean).join(' · ')
    if (api?.failed()) return stuck(role,'draw',trace)
    if (log?.missing.length) return stuck(role,'missing',log.missing.join(' '))
    // A page that is whole and is not the game: the site's own page for an address it does not
    // have, or a copy of the game from before it kept a log.
    if (whole && !blank && !log) return stuck(role,'missing','the page')
    // Its start threw; or its scripts are through, and the one that answers this pad is not
    // there or the last of them never began the start.
    if (log?.failed || log && whole && (!api || log.stage === 'scripts')) return stuck(role,'broken',trace)
    if (!api?.ready()) return slow(trace)
    clearInterval(wait)
    $('stuck').hidden = true
    viewReady = true
    // The host's next word is up to a second away.
    if (phase === 'title' && $('ready').textContent === 'Loading…') {
      $('ready').textContent = 'Ready'
      $('ready').disabled = false
    }
    if (role === 'host') {
      // The game takes this pad as its first phone and answers as a host would.
      const link = api.seat({event})
      const push = () => { link.input(input); api.local(input) }
      send = Object.assign(push,{action:(action,phase) => link.action(action,phase),age:() => 0})
      setInterval(push,1000/60)
      status({slot:0,mode:'local'})
      // The room opens from the tap on the start card, and after this seat.
      if (entered) api.open()
    } else {
      // What the host said before this view could hear is gone: ask for all
      // of it again, once the question can be sent.
      const ask = () => { if (!send.action?.('view',phase || 'title')) setTimeout(ask,250) }
      ask()
      // After the question: sound that will not start must not keep the race from this phone.
      $('music').hidden = false
      try { tune() } catch (error) { console.error(error) }
      // It says when it is about to build something, and for how long at most.
      api.busy = ms => send.spare?.(ms)
      // The view on this phone hears of the thumbs at once, before the host
      // does: steady steering rides the stream and sends nothing of its own.
      setInterval(() => api.local(input),1000/60)
    }
    if (phase === 'title') $('ready').disabled = false
  },100)
}
function hear(bytes) {
  heard = performance.now()
  game()?.hear(bytes)
}
// The host has gone quiet: its phone was put away, or the way to it is gone.
// A name of one's own: see further down.
const clean = text => {
  let out = ''
  for (const sign of String(text ?? '').slice(0,64).replace(/[\p{C}\p{Z}]+/gu,' ').trim()) {
    if (out.length+sign.length > 11) break
    out += sign
  }
  return out.trim()
}
let named = '', seatNumber = 0, nameSent = -Infinity, nameTries = 0
try { named = clean(localStorage.getItem('padName')) } catch {}
setInterval(() => {
  $('away').hidden = !view || hosting || !phase || !heard || performance.now()-heard < 2500 || !$('end').hidden
},500)
function status({text,slot,mode,rtt,ended}) {
  if (text && !mode && text !== 'Reconnecting…') {
    reset()
    // A new pairing is a host this pad has not heard yet: it gets plain
    // keys until its first race event says that it reads levels.
    // Another host: it has not heard this phone's name either.
    if (text==='Pairing…') { phase = null; hostAxes = false; axes(); nameSent = -Infinity; nameTries = 0 }
  }
  if (!phase && slot !== undefined) {
    badge(slot+1)
    document.documentElement.style.setProperty('--accent',skin.colors[slot % skin.colors.length])
  }
  $('quality').textContent = text || (mode === 'local' ? 'This phone' : mode === 'rtc' ? 'Direct' : 'Relay') +
    (Number.isFinite(rtt) ? ' · ' + Math.round(rtt) + ' ms' : '')
  $('quality').classList.toggle('good',!!mode && (rtt ?? 0)<100)
  if (ended) {
    lock?.release().catch(()=>{})
    // The room is gone: the cards for a name and for a race that did not load lie over this one.
    naming(false)
    clearInterval(watching)
    $('stuck').hidden = true
    $('end').hidden = false
    $('end').querySelector('b').textContent = text
  }
}
const stuckWords = {
  draw:['This phone cannot draw the race','Its graphics did not start. Close other tabs and try again.'],
  missing:['The race did not load','A file did not arrive. Check the connection and try again.'],
  broken:['The race did not start on this phone','Try again, or open the link in another browser.'],
  slow:['Still loading the race…','A slow connection or an older phone can take a minute.']
}
function stuck(role,kind,detail = '',keep = false) {
  // A file that did not arrive: once more, without a word.
  if (kind === 'missing' && !loads) return reload(role)
  // A slow start is still waited for, and so is a page that may yet take a closed one's place.
  if (kind !== 'slow' && !keep) clearInterval(watching)
  // The card for a name, and its keyboard, would lie over the button.
  naming(false)
  $('stuckTitle').textContent = stuckWords[kind][0]
  $('stuckHint').textContent = stuckWords[kind][1]
  // What the game's own log says, small, for whoever is asked what the phone said.
  $('stuckCode').textContent = (kind+' · '+detail).slice(0,140)
  $('stuckWait').hidden = kind !== 'slow'
  $('retry').onclick = () => reload(role)
  $('stuck').hidden = false
}
function reload(role) {
  loads++
  $('stuck').hidden = true
  try { view.contentWindow.leaving = true } catch {}
  // Another address each time, so that a page kept from a load that broke is not the answer.
  view.src = '../index.html?again='+loads+'#pocket='+role
  watchView(role)
}
$('stuckWait').onclick = () => { $('stuck').hidden = true }
function event(data) {
  // The race itself, for the view under the pad. A view that has not loaded
  // yet misses it, and asks its host for everything when it has (openView).
  if (data.pk || data.pc || data.pp) {
    if (data.pp) heard = performance.now()
    if (viewReady) view.contentWindow.pocketLink.event(data)
    return
  }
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
// A thumb can roll from one button onto its neighbour without lifting.
// Recompute the union so releasing one pointer never releases another's key.
function buttons() {
  const held = new Set([...pointers.values(),...chords.values()])
  for (const el of document.querySelectorAll('[data-key]')) {
    input[el.dataset.key] = [...held].some(button => button.dataset.key === el.dataset.key)
    el.classList.toggle('held',held.has(el))
  }
  axes()
}
// Gas and brake come from the stick, and the snapshot says so (`axes`) to
// a host that has announced it reads levels. Any other host gets them as
// plain keys.
function axes() {
  wheelpad.apply()
  input.axes = hostAxes
}
// The bar in the middle shows the steering. Nothing is pressed there.
const wheel = $('wheel')
function steer(value) {
  input.steer = Math.min(1,Math.max(-1,value))
  wheel.style.setProperty('--position',(50+input.steer*34)+'%')
  wheel.setAttribute('aria-valuenow',Math.round(input.steer*100))
}
function release(e) {
  if (!pointers.delete(e.pointerId)) return
  chords.delete(e.pointerId)
  buttons()
  send()
}
for (const el of document.querySelectorAll('[data-key]')) {
  el.onpointerdown = e => {
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,el)
    buttons()
    send()
  }
  el.onlostpointercapture = el.onpointerup = el.onpointercancel = release
}
// The thumb that holds Drift rolls onto Drink to throw and back, without
// ever letting the drift go.
const reachable = {drift:['item'],item:['drift']}
for (const el of [$('drift'),$('drink')]) el.onpointermove = e => {
  if (pointers.get(e.pointerId) !== el) return
  const over = document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
  const extra = reachable[el.dataset.key].includes(over?.dataset.key) ? over : undefined
  if (extra === chords.get(e.pointerId)) return
  if (extra) chords.set(e.pointerId, extra)
  else chords.delete(e.pointerId)
  buttons()
  send()
}
function reset() {
  pointers.clear()
  chords.clear()
  document.querySelectorAll('.held').forEach(el => el.classList.remove('held'))
  wheelpad.release()
  Object.assign(input,neutral(),{ready:input.ready})
  steer(0)
  axes()
}
window.addEventListener('blur', () => { reset(); send() })
// Not in a field somebody writes in: a name is selected to be typed over.
// Nor in what a phone says of a race that did not load, which is there to be copied.
for (const type of ['contextmenu','selectstart','gesturestart','touchmove','dblclick'])
  document.addEventListener(type, e => {
    // A selection begins in the text itself, which is no element.
    const at = e.target?.nodeType === 1 ? e.target : e.target?.parentElement
    if (!at?.closest?.('input,textarea,#stuckCode')) e.preventDefault()
  }, {passive:false})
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

// The system has turned the screen: nothing held may survive the picture
// turning under the thumbs. What turns it is the screen's angle and nothing
// else, and the system tells of it in several events, some of them late
// and sometimes in none. So the angle is looked at: at every such event,
// many times a second, and before a touch is taken, since a thumb may land
// within milliseconds of the turn. Whatever is held when it has changed is
// let go, once, and a thumb that lands after that keeps its hold whatever
// is said later about the same turn.
const framing = () => screen.orientation?.angle ?? window.orientation ?? 0
let framed = framing()
function reframed() {
  if (framed === framing()) return
  framed = framing()
  reset()
  // Letting go also lets go of the steering, and a phone that is held
  // still says nothing new: what it last said is read again.
  wheelpad.resume()
  send()
}
window.addEventListener('orientationchange',reframed)
screen.orientation?.addEventListener?.('change',reframed)
document.addEventListener('pointerdown',reframed,true)
setInterval(reframed,50)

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
  // Driving goes on, and a phone held still in a bend says nothing new.
  else wheelpad.resume()
}
tap('gear', () => sheet($('sheet').hidden))
// A touch that starts on the resting sheet can end over a button that
// has since woken up. Suppress the click the browser makes on release.
$('sheet').addEventListener('touchstart', e => {
  if (e.target === $('sheet')) e.preventDefault()
}, {passive:false})
tap('done', () => sheet(false))
$('volume').lastElementChild.textContent = volume()
tap('volume', () => { $('volume').lastElementChild.textContent = nextVolume(); tune() })
// The band, on a phone that draws a friend's race: on until its owner turns
// it off here, which the phone remembers. The level is the one of this pad's
// own sounds. Sound starts from a tap only, so the first tap after the race
// has loaded starts it, and any later tap asks again.
let music = true
try { music = localStorage.getItem('padMusic') !== '0' } catch {}
function tune() {
  $('music').lastElementChild.textContent = music ? 'On' : 'Off'
  $('music').setAttribute('aria-pressed',music)
  if (!hosting) game()?.music(music,steps.find(step => step.name === volume())?.gain ?? 0)
}
tap('music', () => {
  music = !music
  try { localStorage.setItem('padMusic',music ? '1' : '0') } catch {}
  tune()
})

// ---- A name of one's own ----
// Written on a card of its own and kept on this phone. It goes to the host as the action
// `=Name`, twelve characters with the sign, and the host shows it wherever this seat was
// called P1 to P4. The host cuts it the same way (`cleanName()` in phones.js): keep the two alike.
function badge(player = seatNumber) {
  seatNumber = player
  const el = $('number')
  el.firstElementChild.textContent = named || (player ? 'P'+player : '–')
  el.lastElementChild.textContent = named ? (player ? 'P'+player : '') : 'Name ✎'
  el.classList.toggle('named',!!named)
  // A long name is written smaller, so that the row it stands in keeps its buttons.
  el.dataset.long = named.length > 8 ? 2 : named.length > 5 ? 1 : 0
  $('rename').lastElementChild.textContent = named || '–'
}
// `heard` is the name the host has for this seat, when it says. A host from before names
// says nothing, and is told a few times and then left alone.
function tellName(heard) {
  if (heard === named) { nameTries = 0; return }
  const now = performance.now()
  if (now-nameSent < 1500 || nameTries >= 6) return
  if (send.action?.('='+named,phase || 'title')) { nameSent = now; nameTries++ }
}
function naming(open) {
  if ($('named').hidden === !open) return
  reset()
  send()
  $('named').hidden = !open
  if (open) {
    $('name').value = named
    // From the tap itself, or a phone shows no keyboard.
    $('name').focus()
    $('name').select()
  } else {
    $('name').blur()
    wheelpad.resume()
  }
}
// No form: the page has one, for the room's code, and that one is found as the page's form.
function rename() {
  const next = clean($('name').value)
  if (next !== named) {
    named = next
    try { localStorage.setItem('padName',named) } catch {}
    nameSent = -Infinity
    nameTries = 0
    badge()
    tellName()
  }
  naming(false)
}
$('nameDone').onclick = rename
$('name').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); rename() } }
// The badge is the way in while nobody drives; the settings have it at any time. On the click
// and not as the finger lifts: the click that follows a lift lands on the card, which has
// come up under the finger by then, and takes the field's focus and the keyboard away again.
$('number').onclick = () => { if (phase === 'title' || !phase) naming(true) }
$('rename').onclick = () => { sheet(false); naming(true) }
badge()

// ---- Sideways, the start card and the thumbs ----
// Sideways: plenty of phones are locked to portrait by their owner, and an
// iPhone cannot be turned by a page. Rather than leave such a driver at a
// "turn your phone" card for ever, turn the picture a quarter inside the
// upright page. Gravity (grip.js) says which way; without a sensor the
// card's own button does it.
let lean = 0, insist = false, turnedNow = 0
// Upright as the styles see it (`orientation:portrait`): a square counts.
const upright = () => innerHeight >= innerWidth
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
  $('side').lastElementChild.textContent = lefty ? 'Left thumb' : 'Right thumb'
  $('how').textContent = 'The stick is under your '+(lefty ? 'left' : 'right')+' thumb · ☰ swaps the sides'
  wheelpad.measure()
}
function turn(next = lean) {
  lean = next
  const direction = !upright() ? 0 : lean || (insist ? turnedNow || 1 : 0)
  document.body.classList.toggle('sideways',direction !== 0)
  document.body.classList.toggle('counter',direction < 0)
  if (direction) {
    const pad = getComputedStyle(document.body)
    const edge = side => parseFloat(pad['padding'+side]) || 0
    stage.style.width = document.body.clientHeight-edge('Top')-edge('Bottom')+'px'
    stage.style.height = document.body.clientWidth-edge('Left')-edge('Right')+'px'
  } else stage.style.width = stage.style.height = ''
  if (direction !== turnedNow || (upright() && !direction)) {
    // Nothing held may survive the picture changing under the thumbs, or
    // the turn card lying over them.
    reset()
    send()
  }
  turnedNow = direction
  wheelpad.turned(direction)
}
// An upright page that has not turned itself shows the turn card over the
// controls. A phone on its side reads as full lock in that picture, so
// nothing is driven until the controls can be seen.
const covered = () => upright() && !turnedNow
const wheelpad = grip({$, input, steer, toast, turn, send:() => send(), refresh:axes,
  racing:() => !$('drive').hidden,
  driving:() => !$('drive').hidden && $('sheet').hidden && $('named').hidden && !document.hidden && !covered()})
axes()
side(lefty)
tap('side', () => side(!lefty))
tap('recentre', () => { wheelpad.centre(); send() })
tap('upright', () => { insist = true; turn() })
window.addEventListener('resize', () => { reframed(); turn() })
// One tap opens everything a page may only do from a tap: the motion
// question on iOS, fullscreen with the screen locked sideways where the
// platform has it (not on iPhone), the screen staying awake and the sound.
// It asks the driver nothing: tilt and stick both steer.
$('go').onclick = () => {
  $('gate').hidden = true
  // The game under the pad sounds from this same tap, and opens its room.
  entered = true
  if (hosting) { game()?.sound(); game()?.open() }
  wheelpad.start()
  const request = root.requestFullscreen || root.webkitRequestFullscreen
  if (request && !(document.fullscreenElement || document.webkitFullscreenElement))
    Promise.resolve(request.call(root)).then(() => screen.orientation?.lock?.('landscape')).catch(() => {})
  wake()
}
// On iOS a swipe from the screen edge under the thumb would leave the page.
$('drive').addEventListener('touchstart', e => e.preventDefault(), {passive:false})
$('full').hidden = !(root.requestFullscreen || root.webkitRequestFullscreen)
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else {
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root)
      // Leaving fullscreen drops the lock the start card took. Take it again.
      await screen.orientation?.lock?.('landscape').catch(() => {})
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
function command(action) {
  if (!send.action?.(action,phase)) toast(view ? 'Waiting for the host' : 'Waiting for the big screen')
}
// A game that had not loaded at the start card takes its sound from any later tap.
if (hosting) document.addEventListener('pointerup',() => game()?.sound(),true)
else document.addEventListener('pointerup',() => { if (music) tune() },true)

// ---- The way in, on the phone that runs the race ----
// The game says which room it has (`invite` in the title event): a code,
// and the address a friend's phone opens, as a QR code.
let invited = '', inviteUrl = ''
async function invite(i) {
  const box = $('invite')
  box.hidden = !i
  if (!i) return
  const key = JSON.stringify(i)
  if (key === invited) return
  invited = key
  const open = typeof i.code === 'string' && typeof i.url === 'string'
  $('inviteCode').textContent = open ? i.code : ''
  inviteUrl = open && /^https?:\/\//.test(i.url) ? i.url : ''
  $('inviteNote').textContent = open ? (inviteUrl ? 'Scan, or tap to send the link' : 'Friends scan this, or enter the code') : String(i.note || '').slice(0,40)
  $('inviteQR').hidden = !open
  box.classList.toggle('retry',!open && !!i.retry)
  if (!open) return
  const {default:qrCode} = await import('./vendor/qrcode.js')
  if (key !== invited) return
  const matrix = qrCode(0,'M')
  matrix.addData(i.url)
  matrix.make()
  const n = matrix.getModuleCount(), canvas = $('inviteQR'), pen = canvas.getContext('2d')
  canvas.width = canvas.height = (n+4)*4
  pen.fillStyle = '#fff'
  pen.fillRect(0,0,canvas.width,canvas.height)
  pen.fillStyle = '#000'
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (matrix.isDark(y,x)) pen.fillRect((x+2)*4,(y+2)*4,4,4)
}
// A tap sends the way in to a chat: the phone's own share sheet where there is one, or else
// the link is copied. Both need the tap, and a page on plain http has neither.
let sharing = false
async function shareInvite() {
  const url = inviteUrl, what = {title:'Fizz Fenders',text:'Join my race in Fizz Fenders',url}
  // One sheet at a time: a second tap while it is open is refused by the phone, and would copy.
  if (!url || sharing) return
  if (navigator.share && (!navigator.canShare || navigator.canShare(what))) {
    sharing = true
    try { await navigator.share(what); return } catch (error) {
      // Closed without a choice: nothing to say. Anything else: the copy below.
      if (error?.name === 'AbortError') return
    } finally { sharing = false }
  }
  try { await navigator.clipboard.writeText(url); return toast('Link copied') } catch {}
  const field = document.createElement('textarea')
  field.value = url
  field.readOnly = true
  field.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'
  document.body.append(field)
  field.select()
  // An iPhone selects nothing in a field by `select()` alone.
  try { field.setSelectionRange(0,url.length) } catch {}
  let copied = false
  try { copied = document.execCommand('copy') } catch {}
  field.remove()
  toast(copied ? 'Link copied' : 'Friends enter the code '+$('inviteCode').textContent)
}
tap('invite',() => { if ($('invite').classList.contains('retry')) game()?.open(); else shareInvite() })
for (const el of document.querySelectorAll('[data-action]'))
  tap(el.id,()=>{ if (!el.disabled) command(el.dataset.action) })

// ---- The garage: choose by picture ----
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
  const pictured = Array.isArray(g.cast) && Array.isArray(g.karts) &&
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
  // A phone that plays the band itself tunes its tells to that band.
  follow(music && !hosting && game() ? {...g,raised:game().raised()} : g)
  // No big screen: this phone draws the race itself, under the pad.
  if (g.pocket && !view) openView('view')
  const title = g.phase === 'title', live = g.phase === 'playing', finished = g.phase === 'results'
  // This driver has crossed the line and the race goes on for the others.
  const done = live && !!g.done
  // Before anything below sends a frame: what this host reads decides its shape.
  if (hostAxes !== !!g.axes) {
    hostAxes = !!g.axes
    axes()
  }
  const resumed = phase !== g.phase && live
  if (phase !== g.phase) {
    // Until the first screen arrives, Ready is a generic controller bit.
    // Carry an early tap into the garage once, as an ordered game action.
    // Not where this phone draws the race itself: nobody is ready before their view has loaded.
    const earlyReady = !phase && input.ready && title && !g.ready && !g.pocket
    input.ready = false
    // From the garage or a result, not a resume and not a phone that woke.
    const begun = live && (phase === 'title' || phase === 'results')
    phase = g.phase
    // A final pedal tap must never accept a result behind it.
    clearTimeout(resultTimer)
    $('goHome').disabled = $('next').disabled = finished
    if (finished) resultTimer = setTimeout(()=>{
      $('goHome').disabled = $('next').disabled = false
    },1500)
    reset()
    if (begun) wheelpad.newRace()
    send()
    if (earlyReady) command('ready')
  }
  // The host counts its rounds. A number this page has not seen is a race
  // that is new to it: one restarted in the middle of itself, where the
  // phase never changes and the thumbs may stay down, or the one a page
  // that was just opened or reloaded finds itself in.
  if (g.round !== undefined && g.round !== round) {
    round = g.round
    wheelpad.newRace()
  }
  // The styles follow the screen the game is on, where the race lies under the pad.
  document.body.dataset.phase = g.phase
  // The card before a race is read through the pad.
  document.body.classList.toggle('carded',live && !!g.card)
  root.style.setProperty('--accent',skin.colors[(g.player-1)%skin.colors.length])
  badge(g.player)
  // The host says which name it has for this seat: one that did not arrive is told again.
  tellName(typeof g.name === 'string' ? g.name : named ? undefined : '')
  $('title').textContent = g.driver
  $('number').setAttribute('aria-label','You are P'+g.player+' · '+g.driver)
  $('speed').hidden = !title || !g.speed
  // The clock that the first finisher started, for whoever still drives.
  $('place').textContent = g.tips ? (view ? 'Tips' : 'Tips on TV') : title ? g.readyCount+'/'+g.players+' ready' :
    live && !done && g.left > 0 ? g.place+' · '+g.left+' s' : g.place
  $('lobby').hidden = !title
  if (done !== waved) {
    waved = done
    // Nothing held on the way over the line is driven on behind the flag.
    reset()
    send()
  }
  $('drive').hidden = !live || done
  // The race is on again, and a phone held still in a bend says nothing new.
  if (resumed) wheelpad.resume()
  $('nav').hidden = $('menu').hidden = true
  $('pit').hidden = title || (live && !done)
  $('ready').hidden = !title
  // Nobody is ready before their own view of the race has loaded.
  $('ready').disabled = !!view && !viewReady
  $('ready').textContent = view && !viewReady ? 'Loading…' : g.ready ? 'Ready ✓' : 'Ready'
  invite(title && hosting ? g.invite : null)
  $('ready').setAttribute('aria-pressed',!!g.ready)
  $('start').hidden = !title || !g.leader
  $('start').disabled = g.tips || !g.canStart
  // The Finish cam is the film this phone has: its own, where it drew the race.
  $('rear').hidden = done || (!live && !(finished && g.film && (!view || game()?.film())))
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
  } else if (!live || done) {
    $('result').textContent = done ? 'Finished · '+g.place : finished ? g.place+' · '+g.driver : g.phase === 'paused' ? 'Paused' : view ? '' : 'On the big screen'
    $('goHome').hidden = $('next').hidden = done || !g.leader || g.phase === 'help'
    $('waiting').hidden = !done && (g.leader || g.phase === 'help')
    // A name is another player's text, and on a phone alone so is the host's word for it.
    $('waiting').textContent = !done ? 'Waiting for '+(clean(typeof g.boss === 'string' ? g.boss : '') || 'P'+g.captain) : g.left > 0 ? 'The others have '+g.left+' s' : 'Waiting for the others'
    $('next').textContent = finished ? g.next : 'Resume'
  } else {
    const color = Number.isInteger(g.color) ? '#'+(g.color&0xffffff).toString(16).padStart(6,'0') : ''
    $('drink').style.setProperty('--flavor',color)
    $('icon').textContent = g.drink || 'Drink'
    picture(g.art && Number.isInteger(g.item) && g.item > 0 ? g.item : 0)
    $('range').textContent = Number.isInteger(g.range) ? g.range+' in range' : ''
    $('drift').style.setProperty('--level',g.pressure+'%')
    $('pressure').textContent = g.cue || (g.pressure >= 100 ? 'Pop now!' : g.pressure >= 38 ? 'Release!' : 'Drift')
    $('charge').textContent = g.pressure+'%'
  }
}

// The drink in hand as the game's own picture (`cast/drink-<item>.webp`,
// numbered like the host's items), while the host says `art`: the pictures
// are a look the game has behind a switch, and the phone follows it. A
// drink without a baked picture keeps its name alone.
const baked = 7
let fetched = false
function picture(item) {
  const can = $('can')
  if (item && !fetched) {
    // All of them once, so that the next can is there the moment it is picked up.
    fetched = true
    for (let i = 1; i <= baked; i++) new Image().src = 'cast/drink-'+i+'.webp'
  }
  if (item && can.dataset.item !== String(item)) {
    can.dataset.item = item
    can.hidden = true
    can.onload = () => {
      if (can.dataset.item !== String(item)) return
      can.hidden = false
      $('drink').classList.add('art')
    }
    can.onerror = () => { can.hidden = true; $('drink').classList.remove('art') }
    can.src = 'cast/drink-'+item+'.webp'
  }
  if (!item) {
    can.hidden = true
    delete can.dataset.item
    can.removeAttribute('src')
  }
  $('drink').classList.toggle('art',!!item && !can.hidden)
}

$('end').querySelector('form').onsubmit = e => {
  e.preventDefault()
  const next = $('room').value.toUpperCase()
  // Replace the entry form so an accidental swipe cannot rejoin another room.
  location.replace('#'+next)
  if (next === code) location.reload()
}
// No room yet: this phone can open one and run the race itself.
$('hostHere').onclick = () => {
  location.replace('#host')
  location.reload()
}
const code = location.hash.slice(1).toUpperCase()
if (hosting) {
  $('gate').hidden = false
  $('quality').textContent = 'Starting…'
  openView('host')
} else if (/^[A-HJKMNP-Z2-9]{6}$/.test(code)) {
  $('gate').hidden = false
  send = connect({code,input,status,event,reset,picture:hear})
}
else status({text:'Enter the room code',ended:true})
