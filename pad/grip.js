// The tilt pad. Both hands hold the phone sideways. One thumb has Drift and
// Drink (ordinary buttons, see pad.js), the other a stick: up is gas, down
// is brake. Tilting the phone steers, and so does the stick pushed sideways:
// the steering is the one plus the other, in every frame. Nobody is asked
// which, nothing is remembered and neither ever takes over from the other,
// so no way of moving the two can make the steering jump.
// Which thumb gets the stick is pad.js's business (the `lefty` page).
import {up, inPicture, wheelAngle, steering, smoother, sensitivities} from './tilt.js'

const store = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key,value) { try { localStorage.setItem(key,value) } catch {} }
}

// A pedal, −1..1 of the stick's reach. The middle is dead so a resting thumb
// neither brakes nor creeps, and the last tenth is already full, so the
// thumb never has to find the exact rim.
const along = (v,dead) => {
  const past = (Math.abs(v)-dead)/(.9-dead)
  return past <= 0 ? 0 : Math.sign(v)*Math.min(1,past)
}
const axis = v => along(v,.16)
// The stick sideways has a wider dead middle, SIDE of its reach: a thumb
// that gives gas moves on an arc and wanders, and whoever steers by tilting
// must not be steered by that. Only a hand can say whether it is right.
const SIDE = .3
const push = v => along(v,SIDE)
// A neutral further from level would leave one direction without full lock.
const FAR = 25
const level25 = angle => Math.max(-FAR,Math.min(FAR,angle))
const screenAngle = () => screen.orientation?.angle ?? window.orientation ?? 0

// `turn(lean)` asks pad.js to turn the page for a phone whose long edge is
// up (1 right edge, −1 left edge, 0 upright); it answers through turned().
// `refresh()` has pad.js rebuild the snapshot after the stick has moved.
// `driving()` is true while the controls are on screen and in use, and
// `racing()` for as long as the race lasts, settings open or not.
export function grip({$, input, steer, send, toast, driving, racing, turn, refresh}) {
  const now = () => performance.now()
  const zone = $('stick')
  let sense = Number(store.get('grip-sense') ?? 1)
  if (!sensitivities[sense]) sense = 1
  let live = false, listening = false, granted = false, probe
  let angle = null, zero = 0, smooth = smoother(), settled = true
  // `last` is the latest gravity as the sensor gave it. The picture it is
  // read in (the screen's own turn and the page's) may change under it.
  let heard = 0, moved = 0, last = null
  let leaning = 0, leaningSince = 0, sideways = 0
  // Whether this device shows a wide picture at screen angle 0 (a tablet),
  // as it was at the tap on Start. See `between`.
  let natural = null
  let pointer = null, origin = [0,0], reach = 56, level = 0, side = 0

  function label() {
    $('sense').lastElementChild.textContent = sensitivities[sense].name
    $('sense').disabled = $('recentre').disabled = !live
  }
  // The steering: what the tilt says plus what the stick says. pad.js keeps
  // it within full lock. Without a reading (`angle` is null) the tilt says
  // nothing: before the sensor's first word, after its last, and while the
  // screen is being turned.
  const tilted = () => angle === null ? 0 : steering(angle,zero,sensitivities[sense].lock)
  function drive() {
    if (driving()) steer(tilted()+push(side))
  }

  // ---- Tilt ----
  // Which long edge is on top, in the page as the system shows it. A phone
  // locked to portrait never turns its page; gravity still says how it
  // lies, and pad.js turns the page itself.
  // Steering hard is a turn of the phone too. Only a clear new rest
  // counts, and in a race the page turns once, from upright to sideways:
  // a turn back would read full lock as "the phone was put upright".
  function leanOf(gravity) {
    const [right,top] = inPicture(gravity,screenAngle())
    return right > .6 ? 1 : right < -.6 ? -1 : top > .8 ? 0 : leaning
  }
  // The system tells of a turned screen in steps, in any order and at any
  // distance in time: the screen's angle, its type, the page's shape, and
  // pad.js putting its own turn back. Between them they disagree, and a
  // reading taken then is full lock the wrong way. While they disagree the
  // tilt says nothing, for as long as it lasts: the stick still steers.
  const between = () => {
    // The page turns its own picture only while it is upright (see `turn`
    // in pad.js): a wide page that is still turned is about to be put back.
    if (sideways && innerWidth > innerHeight) return true
    const type = screen.orientation?.type
    let wide
    if (type) {
      wide = type.startsWith('landscape')
      if (natural !== null && (screenAngle()%180 === 0) !== (wide === natural)) return true
    } else if (window.orientation !== undefined) wide = Math.abs(window.orientation) === 90
    else return false
    return innerWidth !== innerHeight && wide !== innerWidth > innerHeight
  }
  function sample(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
    heard = now()
    last = up(e.beta,e.gamma)
    if (!between()) {
      const lean = leanOf(last)
      if (lean !== leaning) { leaning = lean; leaningSince = heard }
      else rest(heard)
    }
    const woke = !live
    if (woke) {
      clearTimeout(probe)
      // Gravity turns the page before anybody has answered the motion
      // question, but it steers only once that was allowed.
      if (!granted) return
      live = true
      label()
    }
    read(heard)
    // A sensor that says its first word under a thumb: both hands are on
    // the phone, and this is the pose the race is driven from.
    if (woke && pointer !== null) settle()
  }
  // The latest gravity, in the picture as it is turned now.
  function read(at) {
    if (between()) {
      angle = null
      smooth = smoother()
    } else angle = smooth(wheelAngle(inPicture(last,screenAngle(),sideways)),at)
    drive()
  }
  // The picture may have changed under the last reading, or driving goes
  // on: a phone held still sends nothing new, so what it last said is read
  // again, in the picture as it is now.
  function again(turnedPicture) {
    if (turnedPicture) { smooth = smoother(); angle = null }
    if (live && last && fresh()) read(now())
    else drive()
  }
  // The phone has rested a new way up for long enough: turn the page. A
  // phone that lies quite still sends one sample and then nothing, so the
  // clock asks again (see alive).
  function rest(at) {
    if (heard && leaning !== sideways && at-leaningSince > 700 && (!racing() || !sideways)) turn(leaning)
  }
  // Is the sensor still alive? Chromium sends an orientation only when it
  // has changed by a tenth of a degree, so a steady hand in a long bend is
  // silent and must keep its lock. The raw motion event beside it never
  // pauses, which makes it the heartbeat: 400 ms without either means the
  // sensor is gone, not that the phone is still. Where no motion event
  // exists, only a long silence can tell.
  const fresh = () => now()-Math.max(heard,moved) <= (moved ? 400 : 2500)
  function alive() {
    if (last && !between()) rest(now())
    if (!live) return
    // Asleep, nothing arrives and nothing is driven. Judge afresh on waking.
    if (document.hidden) { heard = now(); return }
    if (!fresh()) return quiet('Tilt went quiet · the stick steers')
    // The picture has settled without another word from the phone.
    if (angle === null && last && !between()) read(now())
  }
  // No sensor answers, so only the stick steers. What the sensor last said
  // is forgotten: it is no longer how the phone lies. The next sample
  // brings the tilt back by itself.
  function quiet(message) {
    clearTimeout(probe)
    const was = live
    live = false
    angle = last = null
    smooth = smoother()
    label()
    if (was && driving()) { drive(); send() }
    if (message) toast(message)
  }
  function listen() {
    if (listening) return
    listening = true
    window.addEventListener('deviceorientation',sample)
    // pad.js lets go of everything on an orientationchange and has heard
    // of it first, so the tilt is read again after it, whatever changed.
    for (const type of ['orientationchange','resize']) window.addEventListener(type,() => again(true))
    screen.orientation?.addEventListener?.('change',() => again(true))
    // Only a motion event that carries a reading proves a live sensor.
    window.addEventListener('devicemotion',e => {
      if (Number.isFinite(e.accelerationIncludingGravity?.x) || Number.isFinite(e.rotationRate?.alpha)) moved = now()
    })
    document.addEventListener('visibilitychange',() => { heard = now() })
    setInterval(alive,100)
  }
  // Call from a tap: iOS shows its motion question only then, and every
  // driver is asked, since tilting is there for everybody.
  async function start() {
    // Nobody taps a button in the middle of turning the phone, so this is
    // the moment to learn how this device counts its screen angle.
    const type = screen.orientation?.type
    natural = type ? type.startsWith('landscape') === (screenAngle()%180 === 0) : null
    // Sensors exist only on a secure page, so a LAN game over http gets the stick.
    if (!isSecureContext || !window.DeviceOrientationEvent) return quiet('No tilt here · the stick steers')
    // Some browsers have the question and answer without it, so listen
    // whether it exists or not. Where it must be asked first, nothing
    // arrives before the answer.
    listen()
    granted = false
    try {
      // iOS asks before it gives a page its sensors: one dialog for both
      // events, and both must be asked for inside the tap. Motion is only the
      // heartbeat (see alive), so only a refused orientation stops tilting.
      const ask = type => type?.requestPermission ? type.requestPermission() : 'granted'
      try { Promise.resolve(ask(window.DeviceMotionEvent)).catch(() => {}) } catch {}
      if (await ask(window.DeviceOrientationEvent) !== 'granted') return quiet('Motion is off · the stick steers')
    } catch { return quiet('Motion is off · the stick steers') }
    granted = true
    clearTimeout(probe)
    // Desktop browsers and some tablets have the event and never fire it.
    if (!live) probe = setTimeout(() => quiet('No tilt sensor · the stick steers'),1500)
  }
  function centre() {
    if (angle === null) return
    zero = level25(angle)
    settled = true
    drive()
    toast('Centred')
  }
  // Nobody holds a phone exactly level. Each race takes its neutral when
  // the thumb first lands on the stick: that is the moment both hands hold
  // the phone the way they will drive. A phone turned further than a driver
  // would rest it keeps the neutral it had.
  function settle() {
    if (settled || angle === null) return
    settled = true
    if (Math.abs(angle) > FAR) return
    zero = angle
    // The steering sent so far was measured from the old neutral, and a
    // steady hand sends no new sample to correct it.
    drive()
  }

  // ---- Stick ----
  // Positions are measured from the middle of the zone, along the picture:
  // the page may be turned a quarter (see `turn`), the pointer is not.
  function measure() {
    const box = zone.getBoundingClientRect()
    const [w,h] = sideways ? [box.height,box.width] : [box.width,box.height]
    reach = Math.max(40,Math.min(64,h*.27))
    zone.style.setProperty('--reach',reach+'px')
    return {box,w,h}
  }
  function place(e) {
    const {box,w,h} = measure()
    const dx = e.clientX-(box.left+box.width/2), dy = e.clientY-(box.top+box.height/2)
    const point = sideways > 0 ? [dy,-dx] : sideways < 0 ? [-dy,dx] : [dx,dy]
    return {point,w,h}
  }
  function draw(x,y) {
    zone.style.setProperty('--ox',origin[0]+'px')
    zone.style.setProperty('--oy',origin[1]+'px')
    zone.style.setProperty('--kx',x*reach+'px')
    zone.style.setProperty('--ky',y*reach+'px')
    zone.classList.toggle('held',pointer !== null)
    zone.classList.toggle('braking',level < 0)
    zone.setAttribute('aria-valuenow',Math.round(level*100))
  }
  function move(e) {
    const {point} = place(e)
    const x = Math.max(-1,Math.min(1,(point[0]-origin[0])/reach))
    const y = Math.max(-1,Math.min(1,(point[1]-origin[1])/reach))
    const pedal = Math.sign(level)
    level = axis(-y)
    side = x
    drive()
    draw(x,y)
    refresh()
    // Steady movement rides the 60 Hz stream. Only stepping on or off a
    // pedal is an edge worth a frame of its own.
    if (Math.sign(level) !== pedal) send()
  }
  function let_go() {
    pointer = null
    level = side = 0
    origin = [0,0]
    drive()
    draw(0,0)
    refresh()
  }
  zone.onpointerdown = e => {
    e.preventDefault()
    if (pointer !== null || !driving()) return
    zone.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    settle()
    // The stick rests where the thumb lands, so nobody has to look for it.
    // Near the top or the bottom it stays far enough inside to keep its
    // full reach, so a thumb that lands high already gives gas and one
    // that lands low brakes. Sideways it rests exactly under the thumb,
    // wherever that is: landing never steers.
    const {point,h} = place(e)
    const room = Math.max(0,h/2-reach-6)
    origin = [point[0],Math.max(-room,Math.min(room,point[1]))]
    move(e)
    send()
  }
  zone.onpointermove = e => { if (e.pointerId === pointer) move(e) }
  zone.onpointerup = zone.onpointercancel = zone.onlostpointercapture = e => {
    if (e.pointerId !== pointer) return
    let_go()
    send()
  }
  // Write the stick into the snapshot. pad.js alone decides whether the
  // snapshot is marked as axes, since that depends on the host.
  function apply() {
    input.gas = level > 0
    input.brake = level < 0
    input.level = Math.abs(level)
  }

  $('sense').onclick = () => {
    sense = (sense+1)%sensitivities.length
    store.set('grip-sense',sense)
    label()
  }
  label()
  draw(0,0)
  return {
    start, centre, apply, measure,
    // Driving goes on after the settings, a pause or a blur.
    resume: () => again(false),
    // A new race, not a resume: its first grip sets the neutral.
    newRace() { settled = false },
    release() { if (pointer !== null) zone.releasePointerCapture?.(pointer); let_go() },
    // pad.js tells which way it has turned the page: 1 clockwise, −1
    // counter-clockwise, 0 not at all. The wheel angle jumps with it.
    turned(direction) {
      const changed = direction !== sideways
      sideways = direction
      measure()
      if (changed) again(true)
    }
  }
}
