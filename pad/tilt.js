// Tilt steering from gravity alone: the phone is held sideways and turned
// like a wheel. Only beta and gamma are read. The compass (alpha) drifts and
// is never needed, since gravity already says which end of the phone is low.
const rad = Math.PI/180

// World "up" in the phone's own axes: x towards its right edge, y towards its
// top edge, z out of the screen. Euler beta flips when the screen passes
// upright, but this vector is continuous there, so nothing derived from it
// can jump.
export function up(beta, gamma) {
  const b = beta*rad, g = gamma*rad
  return [-Math.cos(b)*Math.sin(g), Math.sin(b), Math.cos(b)*Math.cos(g)]
}

// The same vector along the picture's right and up. `angle` is
// screen.orientation.angle: 90 with the phone's top to the left, 270 with it
// to the right. `turned` is the quarter turn the page gives itself when the
// system refuses to rotate (see sideways in pad.js): 1 clockwise, −1 counter.
export function inPicture([x,y,z], angle = 0, turned = 0) {
  let right = x, top = y
  if (angle === 90) [right,top] = [-y,x]
  else if (angle === 180) [right,top] = [-x,-y]
  else if (angle === 270 || angle === -90) [right,top] = [y,-x]
  if (turned > 0) [right,top] = [-top,right]
  else if (turned < 0) [right,top] = [top,-right]
  return [right,top,z]
}

// Degrees the wheel is turned, clockwise positive, within ±90.
// Upright, this is the turn of the phone in its own plane. Lying flat it is
// how far one end is lowered. Half of the screen's lean goes into the
// denominator so the two blend without a singular pose in between: the pure
// in-plane angle would be noise on a phone that lies flat.
export function wheelAngle([right,top,out]) {
  return Math.atan2(-right, Math.hypot(top, .5*out))/rad
}

export const sensitivities = [
  {name:'Calm', lock:44},
  {name:'Normal', lock:32},
  {name:'Quick', lock:22}
]
const deadZone = 4

// Steering −1..1 from the wheel angle and the driver's own neutral.
// Nothing moves inside the dead zone, so a phone held roughly level drives
// straight and a drift cannot pick a side by accident. Past it the steering
// grows from zero and reaches full lock at the chosen angle.
export function steering(angle, zero, lock) {
  const turn = angle-zero
  const past = Math.abs(turn)-deadZone
  return past <= 0 ? 0 : Math.sign(turn)*Math.min(1, past/(lock-deadZone))
}

// One sample in, one smoothed angle out. Hand tremor is under a degree and
// is averaged over some 40 ms. A real turn is many degrees between samples
// and passes straight through, so smoothing adds no lag to it.
export function smoother() {
  let value, last
  return (angle, time) => {
    if (value === undefined || time-last > 250) value = angle
    else {
      const gap = Math.abs(angle-value)
      const tau = 40/(1+(gap/1.2)**2)
      value += (angle-value)*(1-Math.exp(-Math.max(1,time-last)/tau))
    }
    last = time
    return value
  }
}
