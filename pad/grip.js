// The tilt pad. Both hands hold the phone sideways. One thumb has Drift and
// Drink (ordinary buttons, see pad.js), the other a stick: up is gas, down
// is brake. Tilting the phone steers, and so does the stick pushed sideways.
// Both are there all the time and nobody is asked which. One of them steers
// at a time: the one the driver last used on purpose (see `take`). Without
// a motion sensor it is always the stick.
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

// Taking the steering over. While tilting steers, the stick has to be
// pushed PUSH of its reach sideways: a thumb that wanders while it gives gas
// stays well inside that. With the phone turned into a bend it takes
// PUSH_TURNED, nearly all of it, because that is where a tilting driver's
// thumb strains most. The push has to cross that mark outwards: a thumb that
// already lies beyond it when the mark comes down takes nothing. While the
// stick steers, the phone has to be turned TURN degrees from the way it has
// been resting. That resting pose is wherever the phone is while the thumb
// steers and for AFTER ms more (people lean into the bends they steer with a
// thumb), and follows the phone over REST ms otherwise, so a phone held
// askew, or a hand that slowly shifts, steers nothing.
const PUSH = .6, PUSH_TURNED = .9, TURN = 20, AFTER = 400, REST = 1200
// A neutral further from level would leave one direction without full
// lock, so Centre stops there, and a phone that rests further over than
// that is not being held to tilt: the stick keeps the steering.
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
  // Which of the two steers, as the driver last used them. The phone keeps
  // it, and a new phone tilts. A missing or refused sensor is not kept: the
  // stick steers for as long as nothing is `live`, and that is all.
  let by = store.get('grip-steer') === 'stick' ? 'stick' : 'tilt'
  let sense = Number(store.get('grip-sense') ?? 1)
  if (!sensitivities[sense]) sense = 1
  let live = false, listening = false, granted = false, probe
  let angle = null, zero = 0, smooth = smoother(), settled = true
  // `last` is the latest gravity as the sensor gave it. The picture it is
  // read in (the screen's own turn and the page's) may change under it.
  let heard = 0, moved = 0, last = null, readAs = null, turning = false, again
  let leaning = 0, leaningSince = 0, sideways = 0
  let pointer = null, origin = [0,0], reach = 56, level = 0, thumbX = 0, knobY = 0
  // The stick's sideways part of its reach, the phone's resting pose while
  // the stick steers, and when the thumb was last sideways. `before` is
  // that pose as it was 0.3 to 0.6 s ago: the turn that takes the steering
  // has already pulled `calm` a few degrees along by the time it is seen.
  let side = 0, calm = null, calmAt = 0, pushedAt = -AFTER
  let before = null, noted = null, notedAt = 0
  const tilts = () => live && by === 'tilt'
  // The picture a reading is read in: the screen's own turn and the page's.
  const picture = () => screenAngle()+'/'+sideways

  function label() {
    $('hint').textContent = tilts() ? 'Tilt steers' : 'Stick steers'
    $('sense').lastElementChild.textContent = sensitivities[sense].name
    $('sense').disabled = !live
    $('recentre').disabled = !tilts()
    zone.classList.toggle('both',!tilts())
  }
  // The other one takes the steering, and the phone remembers it.
  function take(way) {
    if (by === way) return
    by = way
    store.set('grip-steer',way)
    if (way === 'stick') {
      calm = before = noted = angle
      calmAt = notedAt = now()
    } else {
      // Tilting starts from the way the phone was resting, so the turn that
      // took the steering is already steering.
      zero = before ?? calm ?? 0
      settled = true
    }
    label()
  }

  // ---- Tilt ----
  // Which long edge is on top, in the page as the system shows it. A phone
  // locked to portrait never turns its page; gravity still says how it
  // lies, and pad.js turns the page itself, also for a stick driver.
  // Steering hard is a turn of the phone too. Only a clear new rest
  // counts, and in a race the page turns once, from upright to sideways:
  // a turn back would read full lock as "the phone was put upright".
  function leanOf(gravity) {
    const [right,top] = inPicture(gravity,screenAngle())
    return right > .6 ? 1 : right < -.6 ? -1 : top > .8 ? 0 : leaning
  }
  function sample(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
    heard = now()
    last = up(e.beta,e.gamma)
    const lean = leanOf(last)
    if (lean !== leaning) { leaning = lean; leaningSince = heard }
    else rest(heard)
    // The picture is changing under the phone, or has changed without a
    // word yet: this reading is kept, and read once the picture is known.
    if (turning) return
    if (readAs && readAs !== picture()) return reframe()
    const woke = !live
    if (woke && !wake()) return
    read(heard)
    // A thumb that was already giving gas has both hands on the phone:
    // this is the pose the race is driven from.
    if (woke && pointer !== null) settle()
  }
  // The sensor answers. Gravity turns the page before anybody has allowed
  // motion, but it steers only once that was allowed. A thumb that is
  // steering with the stick keeps the steering until it stops: the two
  // would disagree, and the kart would jump from one to the other.
  function wake() {
    clearTimeout(probe)
    if (!granted || (pointer !== null && Math.abs(side) > .16)) return false
    live = true
    label()
    return true
  }
  const fresh = () => now()-Math.max(heard,moved) <= (moved ? 400 : 2500)
  // The latest gravity, in the picture as it is turned now.
  function read(at) {
    const held = angle
    readAs = picture()
    angle = smooth(wheelAngle(inPicture(last,screenAngle(),sideways)),at)
    if (by === 'stick') {
      if (pointer !== null && Math.abs(side) > .16) pushedAt = at
      // Outside a race the phone is put down, passed on and picked up.
      // None of that is steering: only the pose it ends in counts.
      if (calm === null || held === null || !driving() || at-pushedAt < AFTER) {
        calm = before = noted = angle
        notedAt = at
      } else {
        // A phone at rest may send nothing for seconds. All that time it
        // lay the way it last said, so the rest is brought up to now with
        // that, and only then is the new reading held against it.
        calm += (held-calm)*(1-Math.exp(-(at-calmAt)/REST))
        if (at-notedAt > 300) { before = noted; noted = calm; notedAt = at }
      }
      calmAt = at
      // The neutral the tilt would start from, and the turn seen from it:
      // both must say the same direction, from a pose a driver can hold.
      const from = before ?? calm
      if (Math.abs(angle-calm) >= TURN && Math.abs(from) <= FAR && (angle-from)*(angle-calm) > 0) take('tilt')
    }
    if (by === 'tilt' && driving()) steer(steering(angle,zero,sensitivities[sense].lock))
  }
  // The picture changed under the last reading: pad.js turned the page, or
  // the system turned the screen. A phone held still sends nothing new, so
  // what it last said is read again in the picture as it is now. The
  // system tells of a turn in several steps, in any order (the screen's
  // angle, the page's shape, and pad.js putting its own turn back), and
  // between them they disagree: nothing is steered until they agree, or
  // for a second at most.
  const between = () => {
    // The page turns its own picture only while it is upright (see `turn`
    // in pad.js): a wide page that is still turned is about to be put back.
    if (sideways && innerWidth > innerHeight) return true
    const type = screen.orientation?.type
    const wide = type ? type.startsWith('landscape') : window.orientation === undefined ? null : Math.abs(window.orientation) === 90
    return wide !== null && innerWidth !== innerHeight && wide !== innerWidth > innerHeight
  }
  function reframe() {
    smooth = smoother()
    angle = calm = null
    turning = true
    if (by === 'tilt' && driving()) steer(0)
    const look = tries => {
      clearTimeout(again)
      if (between() && tries < 12) { again = setTimeout(look,80,tries+1); return }
      turning = false
      readAs = picture()
      if (!last) return
      const lean = leanOf(last)
      if (lean !== leaning) { leaning = lean; leaningSince = now() }
      if (live) read(now())
    }
    look(0)
  }
  // Driving goes on after the settings or a pause, and the phone may not
  // have moved since.
  function resume() {
    if (!turning && live && last && fresh() && readAs === picture()) read(now())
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
    if (!live) return
    // Asleep, nothing arrives and nothing is driven. Judge afresh on waking.
    if (document.hidden) { heard = now(); return }
    const silence = now()-Math.max(heard,moved)
    if (silence > (moved ? 400 : 2500)) quiet('Tilt went quiet · the stick steers')
  }
  // No sensor answers, so the stick steers, whichever the driver uses. The
  // next sample brings the tilt back by itself. Only somebody who was
  // tilting needs to be told.
  function quiet(message) {
    clearTimeout(probe)
    // Only a lock that came from the tilt is taken back. A thumb that
    // already steers with the stick keeps its own.
    if (tilts() && driving()) {
      steer(0)
      // The thumb did not steer where it lies now, and must not start to
      // without moving: the stick's middle goes under it.
      if (pointer !== null) { origin[0] = thumbX; side = 0; draw(0,knobY) }
      send()
    }
    live = false
    angle = calm = null
    label()
    if (message && by === 'tilt') toast(message)
  }
  function listen() {
    if (listening) return
    listening = true
    window.addEventListener('deviceorientation',sample)
    const turnedBySystem = () => { if (readAs && readAs !== picture()) reframe() }
    for (const type of ['orientationchange','resize']) window.addEventListener(type,turnedBySystem)
    screen.orientation?.addEventListener?.('change',turnedBySystem)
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
    steer(0)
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
  // `landed`: the thumb has just come down. Where it lands is not a push.
  function move(e,landed) {
    const {point} = place(e)
    const x = Math.max(-1,Math.min(1,(point[0]-origin[0])/reach))
    const y = Math.max(-1,Math.min(1,(point[1]-origin[1])/reach))
    const pedal = Math.sign(level), was = landed ? Math.abs(x) : Math.abs(side)
    level = axis(-y)
    side = x
    thumbX = point[0]
    knobY = y
    // Sideways now, or until this very move: the thumb has been steering.
    if (Math.abs(x) > .16 || was > .16) pushedAt = now()
    // A push this far sideways is meant: from here on the stick steers.
    // Only the move that crosses the mark outwards counts. Giving more or
    // less gas with a thumb that lies out there is not a push.
    // A thumb already past the lower mark when the phone comes level can
    // still take the steering, by going on to the higher one.
    if (tilts()) {
      const turned = angle !== null && Math.abs(steering(angle,zero,sensitivities[sense].lock)) > .25
      const crossed = mark => was < mark && Math.abs(x) >= mark
      if (crossed(PUSH_TURNED) || (!turned && crossed(PUSH))) take('stick')
    }
    if (!tilts()) steer(axis(x))
    draw(tilts() ? 0 : x,y)
    refresh()
    // Steady movement rides the 60 Hz stream. Only stepping on or off a
    // pedal is an edge worth a frame of its own.
    if (Math.sign(level) !== pedal) send()
  }
  function let_go() {
    const held = pointer !== null
    pointer = null
    if (Math.abs(side) > .16) pushedAt = now()
    level = side = knobY = 0
    origin = [0,0]
    if (!tilts() && held) steer(0)
    draw(0,0)
    refresh()
    // A sensor that woke while this thumb steered has waited for it, and
    // the race has no neutral yet if it woke after the thumb landed.
    if (held && !live && last && fresh() && wake()) { read(now()); settle() }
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
    move(e,true)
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
    start, centre, apply, measure, resume,
    // A new race, not a resume: its first grip sets the neutral.
    newRace() { settled = false },
    release() { if (pointer !== null) zone.releasePointerCapture?.(pointer); let_go() },
    // pad.js tells which way it has turned the page: 1 clockwise, −1
    // counter-clockwise, 0 not at all. The wheel angle jumps with it.
    turned(direction) {
      const changed = direction !== sideways
      sideways = direction
      measure()
      if (changed) reframe()
    },
    get tilting() { return tilts() }
  }
}
