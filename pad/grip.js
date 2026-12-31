// The tilt pad. Both hands hold the phone sideways: tilting it steers, one
// thumb has Drift and Drink (those are ordinary buttons, see pad.js) and
// the other has a stick for gas and brake. The driver may let that stick
// steer as well, as a whole joystick, and without a motion sensor it does.
// Which thumb gets the stick is pad.js's business (the `lefty` page).
import {up, inPicture, wheelAngle, steering, smoother, sensitivities} from './tilt.js'

const store = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key,value) { try { localStorage.setItem(key,value) } catch {} }
}

// A stick axis, −1..1 of its reach. The middle is dead so a resting thumb
// neither brakes nor creeps, and the last tenth is already full, so the
// thumb never has to find the exact rim.
const axis = v => {
  const past = (Math.abs(v)-.16)/(.9-.16)
  return past <= 0 ? 0 : Math.sign(v)*Math.min(1,past)
}

// `turn(lean)` asks pad.js to turn the page for a phone whose long edge is
// up (1 right edge, −1 left edge, 0 upright); it answers through turned().
// `refresh()` has pad.js rebuild the snapshot after the stick has moved.
// `driving()` is true while the controls are on screen and in use, and
// `racing()` for as long as the race lasts, settings open or not.
export function grip({$, input, steer, send, toast, driving, racing, turn, refresh}) {
  const now = () => performance.now()
  const zone = $('stick')
  // What the driver chose. A missing or refused sensor is not remembered,
  // so the next visit tries to tilt again.
  let wanted = store.get('grip-steer') === 'stick' ? 'stick' : 'tilt'
  let sense = Number(store.get('grip-sense') ?? 1)
  if (!sensitivities[sense]) sense = 1
  let tilting = false, listening = false, granted = false, probe
  let angle = null, zero = 0, smooth = smoother(), settled = true
  let heard = 0, moved = 0
  let leaning = 0, leaningSince = 0, sideways = 0
  let pointer = null, origin = [0,0], reach = 56, level = 0

  function label() {
    $('hint').textContent = tilting ? 'Tilt to steer' : 'Stick steers too'
    $('steerBy').lastElementChild.textContent = tilting ? 'Tilt' : 'Stick'
    $('sense').lastElementChild.textContent = sensitivities[sense].name
    $('sense').disabled = $('recentre').disabled = !tilting
    zone.classList.toggle('both',!tilting)
  }

  // ---- Tilt ----
  function sample(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
    heard = now()
    const gravity = up(e.beta,e.gamma)
    const rotation = screen.orientation?.angle ?? window.orientation ?? 0
    // A phone locked to portrait never turns its page. Gravity still says
    // which long edge is on top, and pad.js turns the page itself, also for
    // a driver who steers with the stick.
    const [right,top] = inPicture(gravity,rotation)
    // Steering hard is a turn of the phone too. Only a clear new rest
    // counts, and in a race the page turns once, from upright to sideways:
    // a turn back would read full lock as "the phone was put upright".
    const lean = right > .6 ? 1 : right < -.6 ? -1 : top > .8 ? 0 : leaning
    if (lean !== leaning) { leaning = lean; leaningSince = heard }
    else rest(heard)
    if (!tilting) {
      clearTimeout(probe)
      // Gravity may be heard without a question (see askMotion), but it
      // steers only for a driver who chose to tilt and was allowed to.
      // A thumb that is steering with the stick keeps the steering until it
      // lifts: the two would disagree, and the kart would jump between them.
      if (wanted !== 'tilt' || !granted || pointer !== null) return
      tilting = true
      label()
    }
    angle = smooth(wheelAngle(inPicture(gravity,rotation,sideways)),heard)
    if (driving()) steer(steering(angle,zero,sensitivities[sense].lock))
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
  function alive() {
    rest(now())
    if (!tilting) return
    // Asleep, nothing arrives and nothing is driven. Judge afresh on waking.
    if (document.hidden) { heard = now(); return }
    const silence = now()-Math.max(heard,moved)
    if (silence > (moved ? 400 : 2500)) stickSteers('Tilt went quiet · the stick steers')
  }
  // The stick takes over the steering: by choice, or because no sensor
  // answers. In the second case the next sample brings tilt back by itself.
  function stickSteers(message) {
    clearTimeout(probe)
    // Only a lock that came from the tilt is taken back. A thumb that
    // already steers with the stick keeps its own.
    if (tilting && driving()) { steer(0); send() }
    tilting = false
    angle = null
    label()
    if (message) toast(message)
  }
  function listen() {
    if (listening) return
    listening = true
    window.addEventListener('deviceorientation',sample)
    // Only a motion event that carries a reading proves a live sensor.
    window.addEventListener('devicemotion',e => {
      if (Number.isFinite(e.accelerationIncludingGravity?.x) || Number.isFinite(e.rotationRate?.alpha)) moved = now()
    })
    document.addEventListener('visibilitychange',() => { heard = now() })
    setInterval(alive,100)
  }
  // Call from a tap: iOS shows its motion question only then.
  async function askMotion() {
    // Listening asks nobody anything, and gravity is worth hearing however
    // the driver steers: it turns the page of a phone locked upright. Some
    // browsers have the question and answer without it, so do not go by
    // whether it exists. Where it must be asked first, nothing arrives.
    if (isSecureContext && window.DeviceOrientationEvent) listen()
    if (wanted !== 'tilt') return stickSteers()
    // Sensors exist only on a secure page, so a LAN game over http gets the stick.
    if (!isSecureContext || !window.DeviceOrientationEvent) return stickSteers('No tilt here · the stick steers')
    granted = false
    try {
      // iOS asks before it gives a page its sensors: one dialog for both
      // events, and both must be asked for inside the tap. Motion is only the
      // heartbeat (see alive), so only a refused orientation stops tilting.
      const ask = type => type?.requestPermission ? type.requestPermission() : 'granted'
      try { Promise.resolve(ask(window.DeviceMotionEvent)).catch(() => {}) } catch {}
      if (await ask(window.DeviceOrientationEvent) !== 'granted') return stickSteers('Motion is off · the stick steers')
    } catch { return stickSteers('Motion is off · the stick steers') }
    granted = true
    clearTimeout(probe)
    // Desktop browsers and some tablets have the event and never fire it.
    if (!tilting) probe = setTimeout(() => stickSteers('No tilt sensor · the stick steers'),1500)
  }
  function centre() {
    if (angle === null) return
    // A neutral far from level would leave one direction without full lock.
    zero = Math.max(-25,Math.min(25,angle))
    settled = true
    steer(0)
    toast('Centred')
  }
  // Nobody holds a phone exactly level. Each race takes its neutral when
  // the right thumb first lands on the stick: that is the moment both hands
  // hold the phone the way they will drive. A phone turned further than a
  // driver would rest it keeps the neutral it had.
  function settle() {
    if (settled || angle === null) return
    settled = true
    if (Math.abs(angle) > 15) return
    zero = angle
    // The steering sent so far was measured from the old neutral, and a
    // steady hand sends no new sample to correct it.
    steer(0)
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
    const before = Math.sign(level)
    level = axis(-y)
    if (!tilting) steer(axis(x))
    draw(tilting ? 0 : x,y)
    refresh()
    // Steady movement rides the 60 Hz stream. Only stepping on or off a
    // pedal is an edge worth a frame of its own.
    if (Math.sign(level) !== before) send()
  }
  function let_go() {
    const held = pointer !== null
    pointer = null
    level = 0
    origin = [0,0]
    if (!tilting && held) steer(0)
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
    // Near an edge it stays far enough inside to keep its full reach, so
    // a thumb that lands high already gives gas and one that lands low brakes.
    const {point,w,h} = place(e)
    const room = (size,v) => Math.max(-(size/2-reach-6),Math.min(size/2-reach-6,v))
    origin = [w/2 > reach+6 ? room(w,point[0]) : 0, h/2 > reach+6 ? room(h,point[1]) : 0]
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

  // The driver's choice, from the start card or the settings: 'tilt' or
  // 'stick'. Call from a tap, since tilting may have to ask for motion.
  function steerBy(way) {
    wanted = way === 'stick' ? 'stick' : 'tilt'
    store.set('grip-steer',wanted)
    return askMotion()
  }
  $('steerBy').onclick = () => steerBy(tilting ? 'stick' : 'tilt')
  $('sense').onclick = () => {
    sense = (sense+1)%sensitivities.length
    store.set('grip-sense',sense)
    label()
  }
  label()
  draw(0,0)
  return {
    steerBy, centre, apply, measure,
    get wanted() { return wanted },
    // A new race, not a resume: its first grip sets the neutral.
    newRace() { settled = false },
    release() { if (pointer !== null) zone.releasePointerCapture?.(pointer); let_go() },
    // pad.js tells which way it has turned the page: 1 clockwise, −1
    // counter-clockwise, 0 not at all. The wheel angle jumps with it.
    turned(direction) {
      if (direction !== sideways) smooth = smoother()
      sideways = direction
      measure()
    },
    get tilting() { return tilting }
  }
}
