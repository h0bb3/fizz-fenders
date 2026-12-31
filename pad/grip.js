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
  // `settled`: this race has its neutral. `waiting`: the thumb that should
  // have set it landed while the tilt could not be believed.
  let angle = null, zero = 0, smooth = smoother(), settled = true, waiting = false
  // `last` is the latest gravity as the sensor gave it. The picture it is
  // read in (the screen's own turn and the page's) may change under it.
  let heard = 0, moved = 0, last = null
  let leaning = 0, leaningSince = 0, sideways = 0
  // Whether this device shows a wide picture at screen angle 0 (a tablet),
  // as far as its screen has said so for long enough. See `learn`.
  let natural = null, pair = null, pairSince = 0, looked = 0
  // The neutral of this race that was read under the other account of the
  // screen, with that account, for when it comes back. See `learn`.
  let kept = null
  // While a thumb is down the stick is where it was taken hold of on the
  // glass: `grab` has its middle there and the way the picture was turned.
  let pointer = null, grab = null, reach = 56, level = 0, side = 0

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
  // Can the tilt be believed right now? One answer, from what is so at
  // this moment, asked wherever the tilt is read: there is a sensor, it has
  // been heard from lately, and the picture its reading is turned into is
  // the one on the glass.
  const trusted = () => live && last !== null && fresh() && agreed()
  // The system tells of a turned screen in steps, in any order and at any
  // distance in time: the screen's angle, its type, the page's shape, and
  // pad.js putting its own turn back. Between them they disagree, and a
  // reading taken then is full lock the wrong way. While they disagree the
  // tilt says nothing, for as long as it lasts: the stick still steers.
  // A square page counts as upright, as it does to pad.js and the styles.
  function agreed() {
    const wide = innerWidth > innerHeight
    // The page turns its own picture only while it is upright (see `turn`
    // in pad.js): a wide page that is still turned is about to be put back.
    if (sideways && wide) return doubt()
    const type = screen.orientation?.type
    if (type) {
      const screenWide = type.startsWith('landscape')
      if (screenWide !== wide) return doubt()
      return learn(screenWide === (screenAngle()%180 === 0))
    }
    if (window.orientation !== undefined) return (Math.abs(window.orientation) === 90) === wide
    return true
  }
  // An angle says nothing without knowing whether this device is wide or
  // tall at angle 0. The device never changes, but what its screen says of
  // it can be wrong, at any time and for any length of time, so nothing is
  // held for good: an angle and a type are believed once they have agreed
  // with the page's shape and with each other in the same way for a whole
  // second, without a break and with somebody looking all the while, and a
  // different pair that stands as long takes its place. Until it does the
  // tilt says nothing. A screen being turned says many things, none of
  // them for a second.
  function learn(fits) {
    const at = now()
    if (fits !== pair || at-looked > 250) { pair = fits; pairSince = at }
    else if (at-pairSince >= 1000 && natural !== pair) {
      // What was believed until now was not so. A neutral is a reading,
      // and no better than the picture it was read in: it goes with the
      // belief, and the next grip takes a new one, or the thumb that is
      // down does, from the first reading in the picture as it is now.
      // It is kept, though, with the account it was read under: a screen
      // that was right, then wrong for a while and right again gives the
      // driver's own neutral back, unless a thumb is down to take a new one.
      if (natural !== null) {
        const back = kept && kept.under === pair && pointer === null ? kept : null
        if (settled) kept = {zero, under:natural}
        if (back) { zero = back.zero; settled = true; waiting = false }
        else { zero = 0; settled = false; waiting = pointer !== null }
      }
      natural = pair
    }
    looked = at
    return fits === natural
  }
  // The screen and the page disagree outright: whatever was being timed
  // starts over when they agree again.
  function doubt() {
    pair = null
    looked = now()
    return false
  }
  function sample(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma) || document.hidden) return
    heard = now()
    last = up(e.beta,e.gamma)
    lie(heard)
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
  }
  // The one place the tilt is read: the latest gravity, in the picture as
  // it is turned now, or nothing when it cannot be believed.
  function look(at) {
    if (trusted()) angle = smooth(wheelAngle(inPicture(last,screenAngle(),sideways)),at)
    else if (angle !== null) { angle = null; smooth = smoother() }
  }
  function read(at) {
    look(at)
    // The thumb that should have set this race's neutral is still down,
    // and this may be the first reading it can be set from.
    if (waiting) settle()
    drive()
  }
  // Whether the tilt can be believed may change without a word from
  // anybody, so it is looked at for every frame that is sent: both when it
  // stops being so and when it is so again.
  function watch() {
    const fits = agreed()
    if ((angle !== null) !== (fits && trusted())) read(now())
  }
  setInterval(watch,1000/60)
  // The picture may have changed under the last reading, or driving goes
  // on: a phone held still sends nothing new, so what it last said is read
  // again, in the picture as it is now.
  function again(turnedPicture) {
    if (turnedPicture) { smooth = smoother(); angle = null }
    read(now())
  }
  // Which way up the phone lies, and for how long it has. Once it has
  // rested a new way up for long enough, the page is turned. A phone that
  // lies quite still sends one sample and then nothing, so the clock asks
  // again (see alive), also when that one sample came while the screen's
  // own account of itself could not be believed yet.
  function lie(at) {
    if (!last || !agreed()) return
    const lean = leanOf(last)
    if (lean !== leaning) { leaning = lean; leaningSince = at }
    else if (leaning !== sideways && at-leaningSince > 700 && (!racing() || !sideways)) turn(leaning)
  }
  // Is the sensor still alive? Chromium sends an orientation only when it
  // has changed by a tenth of a degree, so a steady hand in a long bend is
  // silent and must keep its lock. The raw motion event beside it never
  // pauses, which makes it the heartbeat: 400 ms without either means the
  // sensor is gone, not that the phone is still. Where no motion event
  // exists, only a long silence can tell.
  const fresh = () => now()-Math.max(heard,moved) <= (moved ? 400 : 2500)
  function alive() {
    lie(now())
    if (!live) return
    // Asleep, nothing arrives and nothing is driven. Judge afresh on waking.
    if (document.hidden) return asleep()
    if (!fresh()) quiet('Tilt went quiet · the stick steers')
  }
  // A hidden page hears nothing, and what it heard before is not how the
  // phone lies when it is shown again: the sensor gets its time to answer
  // anew, and until its next word the tilt says nothing.
  function asleep() {
    heard = now()
    if (last === null) return
    last = null
    read(heard)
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
      if (!Number.isFinite(e.accelerationIncludingGravity?.x) && !Number.isFinite(e.rotationRate?.alpha)) return
      // A heartbeat that comes back after too long a silence must not make
      // the old reading young again: the sensor was gone, and so is what
      // it last said.
      if (live && !document.hidden && !fresh()) quiet('Tilt went quiet · the stick steers')
      moved = now()
    })
    document.addEventListener('visibilitychange',() => { if (document.hidden) asleep(); else heard = now() })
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
  // A neutral stops at 25°. Further over than that the kart still pulls
  // afterwards, and the driver is told why.
  function neutral() {
    zero = level25(angle)
    settled = true
    waiting = false
    return zero === angle
  }
  function centre() {
    look(now())
    // Nothing to centre on. Looking may have been what found that out, so
    // what is steered is made what the tilt now says, which is nothing.
    if (angle === null) return drive()
    toast(neutral() ? 'Centred' : 'Too far over · hold the phone more level')
    drive()
  }
  // Nobody holds a phone exactly level. Each race takes its neutral when
  // the thumb first lands on the stick: that is the moment both hands hold
  // the phone the way they will drive. If the tilt cannot be believed just
  // then, the first reading under that same thumb sets it (see `read`).
  function settle() {
    if (settled) return
    // From the tilt as it can be believed at this very moment, not as it
    // was when somebody last looked.
    look(now())
    waiting = angle === null
    // The same here: the thumb waits, and steers without the tilt meanwhile.
    if (waiting) return drive()
    if (!neutral()) toast('Too far over · hold the phone more level')
    // The steering sent so far was measured from the old neutral, and a
    // steady hand sends no new sample to correct it.
    drive()
  }

  // ---- Stick ----
  // The reach follows the zone's size, but never under a thumb that is down.
  function measure() {
    const box = zone.getBoundingClientRect()
    const [w,h] = sideways ? [box.height,box.width] : [box.width,box.height]
    if (pointer === null) {
      reach = Math.max(40,Math.min(64,h*.27))
      zone.style.setProperty('--reach',reach+'px')
    }
    return {box,w,h}
  }
  // From the glass to the picture, which the page may have turned a quarter
  // (see `turn`); the pointer is not turned with it. A minus turns it back.
  const picture = (dx,dy,turn) => turn > 0 ? [dy,-dx] : turn < 0 ? [-dy,dx] : [dx,dy]
  function draw(x,y) {
    // Where the stick was taken hold of, from the middle of the zone as it
    // lies now.
    let rest = [0,0]
    if (grab) {
      const box = zone.getBoundingClientRect()
      rest = picture(grab.x-(box.left+box.width/2),grab.y-(box.top+box.height/2),sideways)
    }
    zone.style.setProperty('--ox',rest[0]+'px')
    zone.style.setProperty('--oy',rest[1]+'px')
    zone.style.setProperty('--kx',x*reach+'px')
    zone.style.setProperty('--ky',y*reach+'px')
    zone.classList.toggle('held',pointer !== null)
    zone.classList.toggle('braking',level < 0)
    zone.setAttribute('aria-valuenow',Math.round(level*100))
  }
  function move(e) {
    // Measured on the glass from where the stick was taken hold of. The
    // page may be resized under the thumb: that moves the zone, not the stick.
    const point = picture(e.clientX-grab.x,e.clientY-grab.y,grab.turn)
    const x = Math.max(-1,Math.min(1,point[0]/reach))
    const y = Math.max(-1,Math.min(1,point[1]/reach))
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
    pointer = grab = null
    waiting = false
    level = side = 0
    measure()
    drive()
    draw(0,0)
    refresh()
  }
  zone.onpointerdown = e => {
    e.preventDefault()
    if (pointer !== null || !driving()) return
    zone.setPointerCapture(e.pointerId)
    // The stick rests where the thumb lands, so nobody has to look for it.
    // Near the top or the bottom it stays far enough inside to keep its
    // full reach, so a thumb that lands high already gives gas and one
    // that lands low brakes. Sideways it rests exactly under the thumb,
    // wherever that is: landing never steers.
    const {box,h} = measure()
    const middle = [box.left+box.width/2,box.top+box.height/2]
    const point = picture(e.clientX-middle[0],e.clientY-middle[1],sideways)
    const room = Math.max(0,h/2-reach-6)
    const rest = picture(point[0],Math.max(-room,Math.min(room,point[1])),-sideways)
    grab = {x:middle[0]+rest[0],y:middle[1]+rest[1],turn:sideways}
    pointer = e.pointerId
    settle()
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
    // A new race, not a resume: its next grip sets the neutral, and a
    // thumb that is held through its beginning is that grip.
    newRace() {
      settled = waiting = false
      kept = null
      if (pointer !== null) settle()
    },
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
