// Fizz Fenders: the drivers, as rubber-hose cartoons.
//
//   const d = makeDriver(THREE, 'pip', {look:'ink'})
//   seat.add(d.group)            // origin = the seat, forward = local -Z, 1 unit = the game's
//   d.update(state, dt)          // once per frame, before rendering
//
// state (all optional): {mode:'race'|'idle'|'win'|'lose', speed 0..1, steer -1..1 (right +),
//   drift -1|0|1, pressure 0..1, boost bool, pop 0..1 (the kick just after a release), hit 0..1
//   (progress of a spin, 0 = none), air 0..1, under 0..1, back bool, bump 0..1}
//
// One draw call for the driver, one for its ink line. Every rigid part follows a matrix in
// `bones`; every limb is a cubic Bézier in `curves` and is bent in the vertex shader.

export const LOOKS = ['ink', 'film', 'toy']
export const CAST = {
  pip:   { name:'Pip',     no:'07', skin:0xff8412, dark:0xe85a0c, leaf:0x4fae2f, leaf2:0x86cf3a, suit:[0xfff0cf,0x16918f], shoe:0x137c7c, cap:0xff3151, wheel:0xc92a3c, kart:0xff3151, trim:0xffcc18, grey:.50 },
  bram:  { name:'Bram',    no:'23', skin:0x8a58ea, dark:0x5a2bb8, leaf:0x2fc7a4, leaf2:0x7be8c8, suit:[0xffc93a,0x3b1c74], shoe:0x1fb7a0, cap:0x1af6e0, wheel:0x3b1c74, kart:0x7643ff, trim:0x1af6e0, grey:.21 },
  zing:  { name:'Zing',    no:'45', skin:0xa2e01c, dark:0x5fae12, leaf:0x1f8f3c, leaf2:0x7fd63f, suit:[0xfff0cf,0xff7a1a], shoe:0xe85f12, cap:0xffed39, wheel:0x157f68, kart:0x00d7aa, trim:0xffed39, grey:.74 },
  lulu:  { name:'Lulu',    no:'99', skin:0xf0284f, dark:0xb80f3c, leaf:0x2f9e45, leaf2:0x7bd04a, suit:[0xfff0cf,0x1d5fd1], shoe:0x1a4bb0, cap:0xff4c8e, wheel:0x1a4bb0, kart:0x128aff, trim:0xff4c8e, grey:.40 },
  nubbs: { name:'Nubbs',   no:'11', skin:0xe0ab62, dark:0xb47832, leaf:0x5aa83a, leaf2:0x9fd35a, suit:[0xfff0cf,0xb3203c], shoe:0x7c2320, cap:0xe8402f, wheel:0x7c2320, kart:0xffa31a, trim:0xe8402f, grey:.66 },
  mojo:  { name:'Mo & Jo', no:'22', skin:0xc4102f, dark:0x8c0826, leaf:0x3da544, leaf2:0x8ad653, suit:[0xfff0cf,0x2a2346], shoe:0x2a2346, cap:0xd3123c, wheel:0xd3123c, kart:0xfff0d2, trim:0xd3123c, grey:.17 },
}
export const IDS = Object.keys(CAST)

const { sin, cos, abs, min, max, sqrt, PI, exp, floor, round, sign, atan2 } = Math
const TAU = PI * 2, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t
const ease = (a, b, r, dt) => mix(a, b, 1 - exp(-r * dt)), bell = x => sin(clamp(x) * PI)
const INK = 0x1c1022, CREAM = 0xfff4da

// Bones and curves.
const B = { torso:0, head:1, hat:2, eyeL:3, eyeR:4, pupL:5, pupR:6, browL:7, browR:8, gripL:9, gripR:10, openL:11, openR:12,
  footL:13, footR:14, wheel:15, can:16, stars:17, dizL:18, dizR:19, head2:20, eye2L:21, eye2R:22, pup2L:23, pup2R:24, diz2L:25, diz2R:26 }
const NB = 27
const K = { armL:0, armR:1, legL:2, legR:3, tail:4, neck:5, neck2:6, stem:7, stem2:8 }, NC = 9

// ---------------------------------------------------------------- modelling
// Everything is a surface P(u,v) round a centre line C(u,v). Normals are taken from the surface,
// so any shape gets a clean ink line.
class Sculpt {
  constructor(T, q, tone) { Object.assign(this, { T, q, tone, p:[], n:[], c:[], rig:[], uv:[], idx:[] }) }
  surface(bone, col, P, C, nu, nv, o = {}) {
    const T = this.T, base = this.p.length / 3, { flex = 0, gloss = 0, ink = 1, kind = 0, uv, role } = o
    nu = max(o.minU ?? 5, round(nu * this.q)); nv = max(o.minV ?? 2, round(nv * this.q))
    const m = new T.Matrix4()
    if (o.at || o.rot || o.scale) m.compose(new T.Vector3(...(o.at ?? [0,0,0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.rot ?? [0,0,0]))), new T.Vector3(...(o.scale ?? [1,1,1])))
    const f = (u, v) => new T.Vector3(...P(u, v)).applyMatrix4(m), g = (u, v) => new T.Vector3(...C(u, v)).applyMatrix4(m)
    const e = 1e-3, colour = new T.Color(); let votes = 0
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, a = f(u, v), w = clamp(v, 4e-3, 1 - 4e-3)
      const nrm = f(u + e, w).sub(f(u - e, w)).cross(f(u, w + e).sub(f(u, w - e))).normalize()
      if (nrm.dot(a.clone().sub(g(u, v))) < 0) { nrm.negate(); votes++ } else votes--
      this.p.push(a.x, a.y, a.z); this.n.push(nrm.x, nrm.y, nrm.z)
      const [r, gr, b] = colour.set(this.tone(typeof col === 'function' ? col(u, v) : col, role)).toArray()
      this.c.push(r, gr, b, gloss)
      this.rig.push(bone, round(255 * clamp(typeof flex === 'function' ? flex(a) : flex)), round(100 * ink), kind)
      this.uv.push(...(uv ? uv(u, v) : [0, 0]))
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1
      if (votes > 0) this.idx.push(a, c, b, b, c, d); else this.idx.push(a, b, c, b, d, c)
    }
    return this
  }
  ball(bone, col, at, r, o = {}) {
    if (typeof r === 'number') r = [r, r, r]
    const [w, h] = o.seg ?? [14, 9]
    return this.surface(bone, col, (u, v) => { const a = u * TAU, b = v * PI; return [r[0] * sin(b) * cos(a), r[1] * cos(b), r[2] * sin(b) * sin(a)] }, () => [0,0,0], w, h, { minU:6, minV:4, ...o, at })
  }
  // A head: any function from a direction to a point.
  blob(bone, col, surf, o = {}) {
    const c = o.centre ?? [0, 0, 0], [w, h] = o.seg ?? [26, 17]
    return this.surface(bone, col, (u, v) => { const a = u * TAU, b = v * PI; return surf(sin(b) * cos(a), cos(b), sin(b) * sin(a)) }, () => c, w, h, { minU:10, minV:7, ...o })
  }
  tube(bone, col, pts, r, o = {}) {
    const T = this.T, curve = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a)), !!o.closed), rad = typeof r === 'function' ? r : () => r
    const up = new T.Vector3(...(o.up ?? [.123, .98, .17])).normalize()
    const spine = v => curve.getPoint(o.closed ? ((v % 1) + 1) % 1 : clamp(v)), at = v => {
      const s = spine(v), t = curve.getTangent(o.closed ? ((v % 1) + 1) % 1 : clamp(v, .001, .999)), x = up.clone().addScaledVector(t, -up.dot(t)).normalize(); return { s, x, y:t.clone().cross(x), t } }
    const cap = o.closed ? 0 : (o.cap ?? .08)
    return this.surface(bone, col, (u, v) => {
      const { s, x, y } = at(v), end = cap ? sqrt(clamp(1 - max(0, 1 - min(v, 1 - v) / cap) ** 2, .0004)) : 1, a = u * TAU, R = rad(clamp(v), a) * end
      return s.addScaledVector(x, cos(a) * R * (o.flat ?? 1)).addScaledVector(y, sin(a) * R).toArray()
    }, (u, v) => spine(v).toArray(), o.sides ?? 7, o.seg ?? 10, { minU:4, minV:3, ...o })
  }
  // Turned shapes. bands: [[v0, v1, colour], ...] with hard edges.
  lathe(bone, col, prof, o = {}) {
    const T = this.T, curve = new T.CatmullRomCurve3(prof.map(([r, y]) => new T.Vector3(r, y, 0)), false, 'catmullrom', o.tension ?? .5)
    const P = (u, v) => { const q = o.linear ? (() => { const k = clamp(v) * (prof.length - 1), i = min(prof.length - 2, floor(k)), f = k - i; return { x:mix(prof[i][0], prof[i+1][0], f), y:mix(prof[i][1], prof[i+1][1], f) } })() : curve.getPoint(clamp(v)); const a = u * TAU, R = max(.0005, q.x) * (o.flute ? 1 + o.flute[1] * cos(a * o.flute[0]) : 1); return [R * cos(a) * (o.ax ?? 1), q.y, R * sin(a) * (o.az ?? 1)] }
    const C = (u, v) => [0, o.linear ? P(u, v)[1] - .02 * sign(v - .5) : curve.getPoint(clamp(v)).y * .7 + .3 * curve.getPoint(.5).y, 0]
    for (const [a, b, c] of o.bands ?? [[0, 1, col]]) this.surface(bone, c, (u, v) => P(u, mix(a, b, v)), (u, v) => C(u, mix(a, b, v)), o.sides ?? 18, max(1, (o.seg ?? 12) * (b - a)), { minU:8, minV:1, ...o })
    return this
  }
  leaf(bone, col, pts, w, o = {}) {
    const T = this.T, curve = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), side = new T.Vector3(...(o.side ?? [1, 0, 0])).normalize(), th = o.thick ?? .05
    const shape = v => sin(PI * clamp(v) ** (o.taper ?? .72)) ** .8
    const P = (u, v) => { const s = curve.getPoint(clamp(v)), t = curve.getTangent(clamp(v, .001, .999)), x = side.clone().addScaledVector(t, -side.dot(t)).normalize(), y = t.clone().cross(x), a = u * TAU, k = shape(v)
      return s.addScaledVector(x, cos(a) * w * k + .001).addScaledVector(y, sin(a) * th * min(1, k * 1.5) + (o.fold ?? .12) * w * abs(cos(a)) * k).toArray() }
    this.surface(bone, col, P, (u, v) => { const s = curve.getPoint(clamp(v)); return s.toArray() }, o.sides ?? 10, o.seg ?? 9, { minU:6, minV:5, ...o })
    if (o.vein) this.tube(bone, o.vein, pts.map((p, i) => i === pts.length - 1 ? pts[i - 1].map((q, k) => mix(q, p[k], .75)) : p), v => .028 * (1.1 - v), { ...o, ink:0, sides:5, seg:7, flat:1.9 * (th / .05) })
    return this
  }
  hose(k, col, r, o = {}) {
    const rad = typeof r === 'function' ? r : () => r
    return this.surface(NB + k, col, (u, v) => { const a = u * TAU, [x, y] = o.shape ? o.shape(a, v) : [cos(a) * rad(v), sin(a) * rad(v)]; return [x, y, v] }, (u, v) => o.centre ? [...o.centre(v), v] : [0, 0, v], o.sides ?? 8, o.seg ?? 14, { minU:5, minV:7, uv:(u, v) => [v * (o.turns ?? 5), u], ...o })
  }
  // A sheet that lies on a head: mouths, numbers, cheeks.
  patch(bone, col, surf, [az, el], [w, h], cell, o = {}) {
    const c = o.centre ?? [0, 0, 0], lift = o.lift ?? 1.012, s = o.facing ?? 1
    return this.surface(bone, col, (u, v) => { const a = az + (u - .5) * w, e = el + (.5 - v) * h, p = surf(sin(a) * cos(e), sin(e), -s * cos(a) * cos(e)); return p.map((x, i) => c[i] + (x - c[i]) * lift) },
      () => c, 8, 6, { minU:4, minV:3, ink:0, kind:2, uv:(u, v) => [cell[0] + (s > 0 ? 1 - u : u), cell[1] + v], ...o })
  }
  build() {
    const T = this.T, g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('tint', new T.Float32BufferAttribute(this.c, 4))
    g.setAttribute('rig', new T.BufferAttribute(new Uint8Array(this.rig), 4))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, .2), 3.4)
    return g
  }
}

// ---------------------------------------------------------------- heads
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => [cx + x * rx, cy + y * ry, cz + z * rz]
// Eye placement, mouth placement, where the hat sits, and the shape itself. All in head space
// (origin = the chin, so a squash lands on the neck).
function anatomy(id, look) {
  const toy = look === 'toy'
  if (toy && id !== 'nubbs' && id !== 'mojo') {
    const h = id === 'zing' ? .80 : .72
    return { c:[0, .70, 0], surf:ell(0, .70, 0, .82, h, .74), eye:[.40, .07, .205, .285], look:.0, mouth:[0, -.42, .62, .60], hat:.70 + h * .93, ears:.80 }
  }
  switch (id) {
    case 'pip': return { c:[0, .64, 0], surf:(x, y, z) => { const d = 1 - .10 * exp(-((1 - y) / .05)) ; return [x * .80 * d, .64 + y * .66 * d, z * .76 * d] }, eye:[.265, .20, .19, .285], mouth:[0, -.40, 1.12, .92], hat:1.22, ears:.80 }
    case 'bram': return { c:[0, .60, 0], surf:ell(0, .60, 0, .66, .62, .64), eye:[.31, .02, .185, .265], mouth:[.0, -.52, .95, .76], hat:.98, ears:.66 }
    case 'zing': return { c:[0, .74, 0], surf:(x, y, z) => { const n = .17 * exp(-((1 - y) / .10)) + .06 * exp(-((1 + y) / .08)), w = .64 * (1 - .05 * y); return [x * w, .74 + y * (.74 + n), z * w * .98] }, eye:[.33, .12, .18, .30], mouth:[0, -.36, .95, .74], hat:1.60, ears:.64 }
    case 'lulu': return { c:[0, .70, 0], surf:(x, y, z) => { const w = .80 * (1 + .16 * y - .20 * max(0, -y) ** 2); return [x * w, .70 + y * .70, z * w * .92] }, eye:[.27, .17, .185, .30], mouth:[0, -.35, .80, .64], hat:1.28, ears:.80 }
    case 'nubbs': return { c:[0, .70, 0], surf:(x, y, z) => { const w = .50 * (1 + .14 * sin(y * 5 + 1.2)); return [x * w + .05 * sin(y * 3), .70 + y * .74, z * w * .98] }, eye:[.38, .28, .155, .25], mouth:[0, -.38, 1.2, .72], hat:1.36, ears:.54 }
    case 'mojo': return { c:[0, .50, 0], surf:(x, y, z) => { const d = 1 - .13 * exp(-((1 - y) / .06)); return [x * .53 * d, .50 + y * .50 * d, z * .52 * d] }, eye:[.31, .16, .135, .215], mouth:[0, -.40, 1.0, .78], hat:.94, ears:.53 }
  }
}

function sculptHead(S, id, look, A) {
  const c = CAST[id], toy = look === 'toy', H = B.head, G = toy ? .8 : .9, row = IDS.indexOf(id)
  const skin = { gloss:G, role:'skin' }, D = { centre:A.c }
  const heads = id === 'mojo' ? [[H, B.eyeL, B.eyeR, B.pupL, B.pupR, B.dizL, B.dizR], [B.head2, B.eye2L, B.eye2R, B.pup2L, B.pup2R, B.diz2L, B.diz2R]] : [[H, B.eyeL, B.eyeR, B.pupL, B.pupR, B.dizL, B.dizR]]
  const flexFrom = (y0, h) => p => clamp((p.y - y0) / h)

  for (const [k, [hd, eL, eR, pL, pR, dL, dR]] of heads.entries()) {
    S.blob(hd, c.skin, A.surf, { ...skin, ...D })
    S.patch(hd, c.skin, A.surf, A.mouth, A.mouth.slice(2), [0, row], { ...skin, ...D, gloss:toy ? G : .1 })
    const [, , rx, ry] = A.eye
    for (const [d, e, p, z] of [[-1, eL, pL, dL], [1, eR, pR, dR]]) {
      S.ball(e, 0xfffdf2, [0, 0, 0], [rx, ry, .11], { seg:[18, 11], gloss:0, role:'eye' })
      // Bram's heavy lids; Lulu's lashes.
      if (id === 'bram') S.surface(e, c.dark, (u, v) => { const a = u * TAU, b = v * PI * .40; return [(rx + .022) * sin(b) * cos(a), (ry + .022) * cos(b), .135 * sin(b) * sin(a)] }, () => [0,0,0], 14, 5, { rot:[0, 0, d * .22], gloss:.1, role:'skin' })
      if (id === 'lulu' || k === 1) for (let i = 0; i < 3; i++) { const a = PI / 2 - d * (.55 + i * .33), q = [cos(a) * rx * .98, sin(a) * ry * .98], s = 1.36; S.tube(e, INK, [[...q, -.03], [q[0] * 1.2, q[1] * 1.1 , -.06], [q[0] * s, q[1] * s * .97, -.05]], v => .021 * (1.15 - v), { ink:0, sides:5, seg:4 }) }
      // The pie: an oval pupil with a slice taken out.
      const a0 = PI * .44, a1 = PI * 2.12, asp = rx / ry
      S.surface(p, INK, (u, v) => { const a = mix(a0, a1, u), r = v * .64, x = -cos(a) * r, y = sin(a) * r * asp * 1.42; const w = sqrt(max(0, 1 - x * x - y * y)); return [x * 1.04, y * 1.04, -w * 1.04 - .10] }, () => [0, 0, 0], 22, 3, { minU:12, ink:0, role:'ink' })
      // Dizzy: a spiral instead of a pupil.
      S.tube(z, INK, Array.from({ length:15 }, (_, i) => { const a = i * .78, r = .05 + i * .053; return [cos(a) * r, sin(a) * r, -sqrt(max(.02, 1 - r * r)) * 1.04 - .10] }), .085, { ink:0, sides:4, seg:30, minV:24, up:[0, 0, 1], flat:.5, role:'ink' })
      if (!toy && id !== 'nubbs') S.surface(hd, id === 'mojo' ? 0xff6a7d : id === 'bram' ? 0xb98cff : id === 'zing' ? 0xe0f56a : 0xff6b45, (u, v) => { const a = u * TAU, r = v; const q = A.surf(...unit(d * (A.eye[0] + .36 + cos(a) * r * .15), -.17 + sin(a) * r * .10)); return q.map((x, i) => A.c[i] + (x - A.c[i]) * 1.008) }, () => A.c, 12, 1, { minV:1, ink:0, gloss:0, role:'blush' })
    }
    const nose = A.surf(...unit(0, id === 'zing' ? -.13 : -.12))
    if (id === 'nubbs') S.ball(hd, c.skin, [nose[0] + .03, nose[1] + .02, nose[2] - .06], [.13, .11, .16], { ...skin, seg:[12, 8] })
    else if (!toy) S.ball(hd, id === 'mojo' ? 0xe63352 : c.dark, [nose[0], nose[1], nose[2] - .02], id === 'zing' ? [.075, .065, .13] : [.085, .065, .07], { gloss:1, seg:[10, 7], role:'nose' })
  }
  // Brows float in front of the forehead, as they did.
  const bw = { pip:.13, bram:.17, zing:.13, lulu:.11, nubbs:.15, mojo:.10 }[id], bt = { pip:.034, bram:.045, zing:.034, lulu:.026, nubbs:.05, mojo:.028 }[id]
  for (const [b, d] of [[B.browL, -1], [B.browR, 1]]) S.tube(b, id === 'nubbs' ? CREAM : INK, [[-bw, -.02, 0], [0, .035, -.03], [bw, -.02, 0]], v => bt * (.45 + .55 * bell(v)), { ink:id === 'nubbs' ? 1 : 0, sides:6, seg:7, role:'ink' })

  if (toy && A.ears && id !== 'mojo') {   // today's headphones
    const e = A.ears, y = A.c[1]
    S.tube(H, INK, [[-e, y + .05, .03], [-e * .80, y + .42, .40], [0, y + .50, .56 * e / .8], [e * .80, y + .42, .40], [e, y + .05, .03]], .085, { gloss:.4, seg:18, role:'ink' })
    for (const d of [-1, 1]) {
      S.ball(H, INK, [d * e, y, 0], [.13, .31, .31], { gloss:.3, role:'ink' })
      S.lathe(H, c.kart, [[0, -.07], [.24, -.07], [.27, -.03], [.27, .05], [.22, .08], [0, .08]], { linear:true, seg:10, sides:20, at:[d * (e + .11), y, 0], rot:[0, 0, -d * PI / 2], gloss:1, role:'metal' })
      S.ball(H, c.trim, [d * (e + .18), y, 0], [.05, .14, .14], { gloss:1 })
    }
  }

  if (id === 'pip') {
    const F = { flex:flexFrom(-.02, .85), gloss:.5 }, h = B.hat
    S.tube(h, 0x7a4a2a, [[0, -.12, 0], [.01, .06, 0], [.05, .19, .02]], v => .075 - .02 * v, { ...F, seg:4 })
    for (const [d, l, cl] of [[-1, 1, c.leaf], [1, .92, c.leaf2]]) S.leaf(h, cl, [[d * .02, .06, 0], [d * .26, .34 * l, .03], [d * .56, .52 * l, .10], [d * .86, .46 * l, .17]], .215, { ...F, side:[0, .35, 1], vein:0x2f7a22, role:'leaf' })
    if (!toy) { // orange-peel pores
      for (let i = 0; i < 22; i++) { const a = i * 2.4, e = .75 - i * .068, u = unit(a, e); if (u[2] < -.25) continue; const p = A.surf(...u); S.ball(H, c.dark, p, [.022, .022, .022], { seg:[5, 4], minU:5, minV:3, ink:0, role:'dark' }) }
    }
  }
  if (id === 'bram') {
    const h = B.hat, F = { flex:flexFrom(-.25, 1.25), gloss:1 }
    if (toy) {
      for (let i = 0; i < 6; i++) S.ball(H, c.skin, [.44 * sin(i * PI / 3), 1.13, .43 * cos(i * PI / 3)], [.31, .30, .28], skin)
      for (let j = 0; j < 5; j++) crownLeaf(S, h, j % 2 ? c.leaf : 0x10c868, j * 2.39, j % 2 ? .97 : .47, .62, .17, F)
    } else {
      // The hairdo: rings of drupelets that swell, sweep forward and end in one proud curl.
      const rings = [[-.34, .56, 10, .215, 0], [-.10, .64, 10, .235, .02], [.19, .62, 9, .25, .0], [.47, .50, 8, .245, -.05], [.70, .30, 5, .235, -.12]]
      rings.forEach(([y, r, n, s, z], k) => { for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * TAU, x = sin(a) * r, zz = cos(a) * r * .92 + z; if (k < 2 && zz < -.20 && abs(x) < .64) continue; S.ball(h, (i + k) % 3 === 0 ? 0xa678ff : (i + k) % 3 === 1 ? c.skin : 0x7440d8, [x, y, zz], [s, s * .97, s], { ...F, seg:[10, 7], role:'hair' }) } })
      S.ball(h, 0xa678ff, [0, .86, -.20], .25, { ...F, seg:[12, 8], role:'hair' }); S.ball(h, c.skin, [.04, .98, -.42], .19, { ...F, seg:[12, 8], role:'hair' }); S.ball(h, 0xa678ff, [.07, .93, -.61], .13, { ...F, seg:[10, 7], role:'hair' })
      // Two small leaves and the comb he never takes out.
      S.leaf(h, c.leaf, [[.0, .92, .02], [.10, 1.12, .12], [.24, 1.20, .28]], .10, { ...F, role:'leaf', seg:6 })
      S.leaf(h, c.leaf2, [[-.02, .92, .02], [-.12, 1.10, .10], [-.28, 1.12, .22]], .09, { ...F, role:'leaf', seg:6 })
      const k = { ...F, gloss:.6, role:'accent', rot:[.30, 0, .42], at:[.16, .50, .72] }
      S.tube(h, 0xffc93a, [[-.27, .12, 0], [0, .16, 0], [.27, .12, 0]], .065, { ...k, seg:6 })
      for (let i = 0; i < 5; i++) S.tube(h, 0xffc93a, [[-.22 + i * .11, .10, 0], [-.22 + i * .11, -.17, -.02]], .032, { ...k, seg:3, sides:5 })
    }
  }
  if (id === 'zing') {
    const h = B.hat, F = { flex:flexFrom(-.02, 1.05), gloss:.5 }
    if (toy) { S.tube(h, 0x57344d, [[0, -.12, 0], [.03, .1, 0], [.07, .22, 0]], .07, { ...F, seg:4 }); S.leaf(h, c.trim, [[0, .1, 0], [.26, .3, 0], [.56, .4, 0], [.92, .3, 0]], .21, { ...F, side:[0, 0, 1], vein:0x86e744, role:'leaf' }) }
    else {
      // Exactly one leaf. It is enormous, it is ironed, and it doubles as a wind vane.
      S.tube(h, 0x6b7f22, [[0, -.10, 0], [.0, .05, 0], [.02, .16, .0]], .055, { ...F, seg:4 })
      S.leaf(h, c.leaf, [[.02, .08, 0], [-.02, .42, .06], [.10, .80, .10], [.42, 1.10, .16]], .30, { ...F, side:[1, .1, .12], vein:0xd8f58a, role:'accent', seg:12, thick:.05, taper:.62 })
      // Goggles pushed up, strap round the back.
      const y = A.c[1] + .30, loop = Array.from({ length:14 }, (_, i) => { const a = i / 14 * TAU, p = A.surf(...unit(a, .40 - .10 * cos(a))); return [p[0] * 1.02, p[1], p[2] * 1.02] })
      S.tube(H, 0x9a4a1e, loop, .062, { closed:true, seg:28, sides:6, up:[0, 1, 0], flat:1.25, gloss:.3, role:'strap' })
      S.ball(H, 0xffd34a, A.surf(...unit(PI, .5)).map((v, i) => i === 2 ? v + .05 : v), [.10, .085, .05], { gloss:1, role:'accent' })
      for (const d of [-1, 1]) { const p = A.surf(...unit(d * .36, .63)), o = { at:[p[0] * 1.06, p[1] + .02, p[2] * 1.12], rot:[-PI / 2 + .62, 0, -d * .30] }
        S.lathe(H, 0xffd34a, [[.135, -.05], [.175, -.04], [.185, .02], [.165, .06], [.13, .05]], { ...o, linear:true, seg:8, sides:16, gloss:1, role:'metal' })
        S.lathe(H, 0x8fe6ea, [[0, .045], [.08, .04], [.145, .02]], { ...o, seg:4, sides:14, gloss:1, ink:0, role:'glass' }) }
    }
  }
  if (id === 'lulu') {
    const h = B.hat, F = { flex:flexFrom(.05, .9), gloss:.4 }
    if (toy) for (let j = 0; j < 7; j++) crownLeaf(S, h, j % 2 ? c.leaf : 0x10c868, j * 2.39, j % 2 ? .97 : .47, .62, .17, { ...F, flex:flexFrom(0, .8) })
    else {
      // A starry cap of leaves with upturned tips, one blossom behind the ear.
      for (let j = 0; j < 7; j++) { const a = (j + .5) / 7 * TAU, s = sin(a), k = cos(a); S.leaf(h, j % 2 ? c.leaf : c.leaf2, [[s * .05, .06, k * .05], [s * .40, .13, k * .38], [s * .74, -.03, k * .68], [s * 1.00, .13, k * .92]], .235, { ...F, side:[k, 0, -s], vein:0x1d6d2c, role:'leaf', flex:p => .55 * clamp(sqrt(p.x * p.x + p.z * p.z) - .3), seg:9 }) }
      S.tube(h, 0x3a8a38, [[0, .0, 0], [.03, .22, 0], [.14, .40, .04], [.26, .38, .06]], v => .062 - .02 * v, { ...F, seg:7, role:'leaf' })
      const at = [.62, .12, .40]; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; S.ball(h, 0xfffaf0, [at[0] + .06 + .0 * cos(a), at[1] + sin(a) * .14, at[2] + cos(a) * .14], [.06, .105, .105], { gloss:.2, seg:[8, 6], role:'glove' }) }
      S.ball(h, 0xffc62e, [at[0] + .13, at[1], at[2]], [.055, .08, .08], { gloss:.6, seg:[8, 6], role:'accent' })
    }
    // Seeds in rows, and the number that makes her faster.
    for (let i = 0; i < 30; i++) { const e = .62 - floor(i / 8) * .37, a = (i % 8 + (floor(i / 8) % 2) * .5) / 8 * TAU + .2, u = unit(a, e), back = Math.cos(a) < -.55 && e < .5 && e > -.5
      if (u[2] < -.42 || (back && !toy)) continue; const p = A.surf(...u); S.ball(H, 0xffe9a8, p, [.034, .055, .034], { seg:[6, 5], minU:5, minV:4, ink:.0, role:'seed' }) }
    if (!toy) S.patch(H, c.skin, A.surf, [0, -.12], [1.10, .95], [0, 6], { centre:A.c, facing:-1, lift:1.03, kind:3, gloss:.1, role:'skin' })
  }
  if (id === 'nubbs') {
    const nub = (x, y, z, rx, ry, rz, r) => S.ball(H, c.skin, [x, y, z], [rx, ry, rz], { ...skin, rot:[0, 0, r], seg:[14, 10] })
    nub(-.52, .92, .03, .34, .205, .22, -.55); nub(.50, .52, .05, .30, .20, .21, .50); nub(-.40, .28, .08, .20, .17, .18, .5); nub(.40, 1.12, .10, .19, .17, .18, .8)
    S.ball(H, 0xf2cf8e, [-.83, 1.115, .03], [.055, .10, .12], { rot:[0, 0, -.55], ink:0, gloss:.2, role:'pale' }); S.ball(H, 0xf2cf8e, [.765, .665, .05], [.05, .095, .11], { rot:[0, 0, .5], ink:0, gloss:.2, role:'pale' })
    // Growth rings, drawn as short strokes round the back.
    for (const [e, a0, a1] of [[.55, 1.6, 4.0], [.18, 2.3, 4.9], [-.22, 1.5, 3.7], [-.60, 2.2, 4.4]]) S.tube(H, c.dark, Array.from({ length:7 }, (_, i) => A.surf(...unit(mix(a0, a1, i / 6), e)).map((v, k) => A.c[k] + (v - A.c[k]) * 1.005)), v => .021 * bell(.08 + v * .84), { ink:0, sides:5, seg:12, role:'dark' })
    // Moustache of a retired hoofer.
    const m = A.surf(...unit(0, -.27)); for (const d of [-1, 1]) S.tube(H, CREAM, [[d * .01, m[1] + .01, m[2] - .03], [d * .15, m[1] - .02, m[2] - .06], [d * .30, m[1] - .01, m[2] + .02], [d * .40, m[1] + .11, m[2] + .08]], v => .088 * (1 - v * .78), { gloss:.2, seg:8, role:'glove' })
    // A boater, made of straws of course.
    const h = B.hat, F = { gloss:.35, rot:[.06, 0, -.17], at:[.04, -.02, .0], flex:0 }
    S.lathe(h, 0xf7dc92, [[.05, -.03], [.50, -.035], [.86, -.03], [.89, .0], [.86, .03], [.50, .035], [.47, .04]], { ...F, linear:true, seg:7, sides:26, role:'straw' })
    S.lathe(h, 0xf7dc92, [[.475, .02], [.47, .19], [.462, .285], [.42, .32], [.22, .325], [0, .325]], { ...F, linear:true, seg:10, sides:24, role:'straw' })
    S.lathe(h, 0xb3203c, [[.485, .035], [.49, .06], [.487, .15], [.478, .175]], { ...F, linear:true, seg:4, sides:24, ink:0, role:'accent' })
    S.lathe(h, 0xd9b25c, [[.645, .037], [.67, .042], [.695, .037]], { ...F, linear:true, seg:2, sides:24, ink:0, role:'dark' })
    if (toy) S.lathe(h, 0xb3203c, [[.86, -.025], [.90, .0], [.86, .025]], { ...F, linear:true, seg:3, sides:24, ink:0, role:'accent' })
  }
  if (id === 'mojo') {
    const h = B.hat, F = { gloss:.5, flex:flexFrom(-.05, .8) }
    S.ball(h, 0x6d8a2c, [0, 0, 0], [.10, .08, .09], { ...F, seg:[10, 7], role:'leaf' })
    S.leaf(h, c.leaf, [[0, .02, 0], [.22, .24, .05], [.52, .33, .10], [.86, .20, .14]], .215, { ...F, side:[0, .2, 1], vein:0xb8ec7c, role:'accent', seg:9 })
    S.leaf(h, c.leaf2, [[0, .02, 0], [-.16, .22, .04], [-.40, .29, .08], [-.62, .18, .10]], .15, { ...F, side:[0, .2, 1], vein:0x2f8a34, role:'accent', seg:7 })
  }
}
const unit = (az, el) => [sin(az) * cos(el), sin(el), -cos(az) * cos(el)]
function crownLeaf(S, bone, col, yaw, tilt, len, w, o) {
  const pts = [0, .33, .66, 1].map(t => { const r = t * len * cos(tilt), y = .06 + t * len * sin(tilt); return [r * cos(yaw), y, -r * sin(yaw)] })
  S.leaf(bone, col, pts, w, { side:[sin(yaw), 0, cos(yaw)], vein:0x86e744, role:'leaf', thick:.09, seg:8, ...o })
}

// ---------------------------------------------------------------- body, gloves, shoes, props
function sculptBody(S, id, look) {
  const c = CAST[id], toy = look === 'toy', film = look === 'film', wide = id === 'mojo' ? 1.5 : id === 'nubbs' ? .86 : 1
  const prof = [[.36, -.10], [.44, .08], [.40, .28], [.31, .46], [.20, .58], [.05, .63], [0, .63]], [a, b] = c.suit
  if (toy) { S.lathe(B.torso, INK, prof, { ax:wide, az:.88, role:'ink', gloss:.4 }); S.surface(B.torso, c.trim, (u, v) => { const q = v * TAU, r = .25 * wide + .085 * cos(q); return [r * cos(u * TAU), .53 + .075 * sin(q), r * sin(u * TAU) * .9 / wide] }, (u) => [.25 * wide * cos(u * TAU), .53, .25 * sin(u * TAU) * .9], 18, 7, { gloss:.8 }) }
  else S.lathe(B.torso, a, prof, { ax:wide, az:.88, seg:15, role:'suit', gloss:.1, bands:[[0,.12,b],[.12,.25,a],[.25,.37,b],[.37,.49,a],[.49,.60,b],[.60,.71,a],[.71,1,b]] })
  // Limbs. Paper straws in colour, black on film, fruit-coloured on the toy.
  const limb = toy ? c.skin : film ? INK : CREAM, kind = look === 'ink' ? 1 : 0, L = { kind, gloss:toy ? .8 : .35, role:film ? 'ink' : 'limb' }
  for (const k of [K.armL, K.armR]) S.hose(k, limb, .098, { ...L, turns:7, seg:16 })
  for (const k of [K.legL, K.legR]) S.hose(k, limb, .108, { ...L, turns:7, seg:16 })
  S.hose(K.neck, limb, .13, { ...L, turns:2, seg:7 })
  if (id === 'mojo') { S.hose(K.neck2, limb, .13, { ...L, turns:2, seg:7 }); for (const k of [K.stem, K.stem2]) S.hose(k, 0x6d8a2c, v => .048 + .02 * v, { gloss:.4, seg:12, role:'leaf' }) }
  if (id === 'pip' && !toy) { // his scarf is his own peel, cut in one go
    const coil = v => { const r = .17 * bell(.12 + v * .8) * v ** .5, a = v * 15; return [cos(a) * r, sin(a) * r] }
    S.hose(K.tail, (u) => u > .5 ? c.skin : 0xffe3a6, .1, { shape:(a, v) => { const [x, y] = coil(v), q = v * 15 + .5, w = .165 * (1 - .75 * v ** 3), t = .035, X = cos(a) * w, Y = sin(a) * t; return [x + X * cos(q) - Y * sin(q), y + X * sin(q) + Y * cos(q)] }, centre:coil, seg:34, sides:8, minV:22, gloss:.5, role:'accent' })
    S.surface(B.torso, c.skin, (u, v) => { const q = v * TAU, r = .24 + .10 * cos(q); return [r * cos(u * TAU) * 1.1, .55 + .085 * sin(q) + .03 * sin(u * TAU), r * sin(u * TAU)] }, u => [.24 * cos(u * TAU) * 1.1, .55 + .03 * sin(u * TAU), .24 * sin(u * TAU)], 18, 7, { gloss:.5, role:'accent' })
  }
  if (id === 'nubbs' && !toy) for (const d of [-1, 1]) { S.ball(B.torso, 0xb3203c, [d * .17, .56, -.27], [.16, .105, .07], { rot:[0, 0, d * .15], gloss:.4, role:'accent', seg:[10, 7] }) }
  if (id === 'nubbs') S.hose(K.tail, 0xb3203c, .1, { shape:(a, v) => [cos(a) * .10 * (1 + .35 * v), sin(a) * .022], seg:10, sides:8, gloss:.3, role:'accent' })
  if (id === 'lulu' && !toy) { for (const d of [-1, 1]) S.ball(B.torso, 0xffc93a, [d * .21, .47, .27], [.19, .125, .07], { rot:[0, 0, d * .35], gloss:.3, role:'accent', seg:[10, 7] }); S.ball(B.torso, 0xffc93a, [0, .47, .31], [.07, .07, .06], { gloss:.3, role:'accent', seg:[8, 6] }) }

  // Gloves: three fingers and a thumb, cuffed with a bottle cap.
  const gl = CREAM, g = { gloss:.25, role:'glove', seg:[10, 7] }
  for (const [grip, open, d] of [[B.gripL, B.openL, -1], [B.gripR, B.openR, 1]]) {
    // Round a rod along Y; the arm comes in from +Z.
    S.ball(grip, gl, [0, 0, .07], [.165, .205, .15], { ...g, seg:[14, 9] })
    for (let i = -1; i <= 1; i++) S.ball(grip, gl, [-d * .02, i * .125 + .01, -.075], [.125, .072, .115], g)
    S.ball(grip, gl, [-d * .135, .10, .02], [.07, .13, .08], { ...g, rot:[0, 0, d * .5] })
    S.lathe(grip, c.cap, [[.10, -.03], [.205, -.045], [.215, .0], [.15, .05], [.09, .06]], { linear:true, seg:4, sides:30, minU:20, flute:[10, .08], at:[0, 0, .245], rot:[-PI / 2, 0, 0], gloss:1, role:'accent' })
    // Open: fingers up +Y.
    S.ball(open, gl, [0, .05, 0], [.185, .19, .11], { ...g, seg:[14, 9] })
    for (let i = -1; i <= 1; i++) S.tube(open, gl, [[i * .10, .13, 0], [i * .145, .27, -.01], [i * .185, .40 - abs(i) * .03, -.03]], v => .078 + .012 * v, { ...g, seg:6, sides:8, cap:.28 })
    S.tube(open, gl, [[-d * .10, .02, 0], [-d * .24, .09, -.02], [-d * .30, .20, -.03]], .073, { ...g, seg:5, sides:8, cap:.28 })
    S.lathe(open, c.cap, [[.10, -.03], [.205, -.045], [.215, .0], [.15, .05], [.09, .06]], { linear:true, seg:4, sides:30, minU:20, flute:[10, .08], at:[0, -.165, 0], gloss:1, role:'accent' })
  }
  for (const [f, d] of [[B.footL, -1], [B.footR, 1]]) { // big round shoes, toe towards -Z, ankle at the origin
    S.ball(f, c.shoe, [d * .01, -.10, -.20], [.215, .175, .265], { gloss:.9, role:'shoe', seg:[14, 10] })
    S.ball(f, c.shoe, [0, -.08, .03], [.155, .145, .19], { gloss:.9, role:'shoe', seg:[12, 8] })
    S.surface(f, CREAM, (u, v) => { const a = u * TAU, z = -.12 + sin(a) * .36, w = (.20 + (z < -.12 ? .025 : -.015)), b = v * PI; return [cos(a) * w * sin(b) + d * .01, -.235 + .05 * cos(b), mix(-.12, z, sin(b))] }, () => [0, -.235, -.12], 18, 4, { gloss:.1, role:'glove' })
    S.lathe(f, toy ? CREAM : c.suit[0], [[.10, .02], [.15, .02], [.155, .07], [.11, .10]], { linear:true, seg:4, sides:12, gloss:.2, role:'glove' })
  }
  // The steering wheel is a crown cork on a stalk.
  S.surface(B.wheel, c.wheel, (u, v) => { const a = u * TAU, q = v * TAU, r = .56 + .062 * cos(q); return [r * cos(a), r * sin(a), .062 * sin(q)] }, u => [.56 * cos(u * TAU), .56 * sin(u * TAU), 0], 30, 7, { minU:18, gloss:1, role:'shoe' })
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * TAU / 3; S.tube(B.wheel, CREAM, [[cos(a) * .12, sin(a) * .12, -.03], [cos(a) * .55, sin(a) * .55, 0]], .042, { gloss:.8, seg:3, sides:6, cap:0, role:'metal' }) }
  S.lathe(B.wheel, c.cap, [[.05, .06], [.13, .055], [.19, .02], [.205, -.05]], { flute:[10, .06], sides:30, minU:20, seg:3, rot:[PI / 2, 0, 0], gloss:1, role:'accent' })

  // The can he shakes through a drift. Bone scale = pressure.
  S.lathe(B.can, c.kart, [[.05, -.27], [.13, -.27], [.165, -.23], [.17, 0], [.165, .23], [.13, .27], [.05, .27]], { linear:true, seg:12, sides:16, gloss:1, role:'accent', bands:[[0,.18,0xe8eefc],[.18,.40,c.kart],[.40,.60,CREAM],[.60,.82,c.kart],[.82,1,0xe8eefc]] })
  // Stars for a knock on the head.
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = i % 2 ? .13 : .18
    S.surface(B.stars, i % 2 ? CREAM : 0xffd028, (u, v) => { const q = u * TAU, b = v * PI, r = s * (1 + .42 * cos(q * 5)) * sin(b); return [cos(q) * r, sin(q) * r, s * .34 * cos(b)] }, () => [0, 0, 0], 20, 4, { minU:20, minV:2, at:[sin(a) * .78, .06 * sin(i * 3), cos(a) * .78], rot:[0, a, .3 * i], gloss:.2, role:'star' }) }
}

// ---------------------------------------------------------------- drawn mouths
const M = { smile:0, laugh:1, grit:2, yell:3, wobble:4, frown:5, puff:6 }
function drawSheet(T) {
  const N = 128, cv = document.createElement('canvas'); cv.width = N * 8; cv.height = N * 8
  const x = cv.getContext('2d'), ink = '#1c1022', red = '#7d1030', tongue = '#ff6d6a', teeth = '#fff8e2'
  const stroke = (w = 8) => { x.strokeStyle = ink; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke() }
  const ticks = (y, w) => { for (const d of [-1, 1]) { x.beginPath(); x.arc(64 + d * w, y, 11, d > 0 ? -1.9 : PI - 1.3, d > 0 ? 1.3 : PI + 1.9); stroke(6) } }
  const grin = (w, top, deep, fill = {}) => { // a D on its side
    const path = () => { x.beginPath(); x.moveTo(64 - w, top); x.quadraticCurveTo(64, top + 13, 64 + w, top); x.bezierCurveTo(64 + w * .92, top + deep * 1.18, 64 - w * .92, top + deep * 1.18, 64 - w, top); x.closePath() }
    x.save(); path(); x.fillStyle = red; x.fill(); x.clip()
    x.fillStyle = tongue; x.beginPath(); x.ellipse(64 + (fill.t ?? 0), top + deep * .98, w * .56, deep * .42, 0, 0, TAU); x.fill()
    if (fill.teeth) { x.fillStyle = teeth; x.beginPath(); x.moveTo(64 - w, top - 3); x.lineTo(64 + w, top - 3); x.lineTo(64 + w, top + fill.teeth * .6); x.quadraticCurveTo(64, top + 14 + fill.teeth, 64 - w, top + fill.teeth * .6); x.fill() }
    if (fill.gap) { x.fillStyle = teeth; for (const d of [-1, 1]) { x.beginPath(); x.roundRect(64 + d * 17 - 12, top - 4, 24, 33, 7); x.fill(); x.strokeStyle = ink; x.lineWidth = 4; x.stroke() } }
    x.restore(); path(); stroke(8)
  }
  for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) {
    x.save(); x.translate(k * N, r * N); x.beginPath(); x.rect(1, 1, N - 2, N - 2); x.clip()
    const id = IDS[r]
    if (k === M.smile) {
      if (id === 'pip') { grin(46, 40, 50, { gap:true }); ticks(40, 47) }
      else if (id === 'bram') { x.beginPath(); x.moveTo(24, 66); x.bezierCurveTo(48, 88, 86, 82, 104, 42); stroke(9); x.beginPath(); x.moveTo(76, 73); x.lineTo(84, 92); x.lineTo(91, 63); x.closePath(); x.fillStyle = teeth; x.fill(); stroke(5); x.beginPath(); x.arc(106, 40, 11, -2.4, .8); stroke(6) }
      else if (id === 'zing') { x.beginPath(); x.moveTo(22, 44); x.bezierCurveTo(40, 88, 88, 88, 106, 44); stroke(9); x.beginPath(); x.moveTo(66, 76); x.bezierCurveTo(62, 116, 98, 118, 95, 66); x.closePath(); x.fillStyle = tongue; x.fill(); stroke(7); x.beginPath(); x.moveTo(80, 76); x.lineTo(81, 94); stroke(4); ticks(42, 45) }
      else if (id === 'lulu') { grin(27, 48, 34, { teeth:8 }); x.beginPath(); x.moveTo(37, 48); x.quadraticCurveTo(50, 34, 64, 46); x.quadraticCurveTo(78, 34, 91, 48); stroke(8) }
      else if (id === 'nubbs') { grin(30, 58, 34, { teeth:10 }) }
      else { x.beginPath(); x.moveTo(26, 46); x.bezierCurveTo(44, 84, 84, 84, 102, 46); stroke(9); x.fillStyle = teeth; x.beginPath(); x.rect(52, 74, 24, 17); x.fill(); stroke(6); x.beginPath(); x.moveTo(64, 75); x.lineTo(64, 90); stroke(4); ticks(44, 42) }
    }
    if (k === M.laugh) { grin(id === 'nubbs' ? 40 : 50, id === 'nubbs' ? 50 : 34, 70, { teeth:id === 'pip' ? 0 : 14, gap:id === 'pip' }); if (id !== 'nubbs') ticks(32, 51); if (id === 'bram') { x.beginPath(); x.moveTo(84, 48); x.lineTo(91, 68); x.lineTo(98, 42); x.fillStyle = teeth; x.fill(); stroke(5) } }
    if (k === M.grit) { const y = id === 'nubbs' ? 58 : 44; x.beginPath(); x.roundRect(18, y, 92, 42, 20); x.fillStyle = teeth; x.fill(); stroke(8); x.beginPath(); x.moveTo(20, y + 21); x.lineTo(108, y + 21); for (const q of [38, 55, 73, 90]) { x.moveTo(q, y + 3); x.lineTo(q, y + 39) } stroke(4) }
    if (k === M.yell) { const y = id === 'nubbs' ? 76 : 66; x.save(); x.beginPath(); x.ellipse(64, y, 31, id === 'nubbs' ? 38 : 48, 0, 0, TAU); x.fillStyle = red; x.fill(); x.clip(); x.fillStyle = tongue; x.beginPath(); x.ellipse(64, y + 38, 25, 24, 0, 0, TAU); x.fill(); x.fillStyle = teeth; x.fillRect(38, y - 56, 52, 23); x.restore(); x.beginPath(); x.ellipse(64, y, 31, id === 'nubbs' ? 38 : 48, 0, 0, TAU); stroke(8) }
    if (k === M.wobble) { x.beginPath(); x.moveTo(18, 66); for (let i = 1; i < 7; i++) x.quadraticCurveTo(18 + i * 15.5 - 8, 66 + (i % 2 ? -26 : 26), 18 + i * 15.5, 66); stroke(9) }
    if (k === M.frown) { const y = id === 'nubbs' ? 96 : 86; x.beginPath(); x.moveTo(30, y); x.bezierCurveTo(44, y - 42, 84, y - 42, 98, y); stroke(9); x.beginPath(); x.arc(64, y + 8, 14, -2.6, -.5); stroke(5) }
    if (k === M.puff) { x.beginPath(); x.ellipse(64, 66, 13, 12, 0, 0, TAU); x.fillStyle = red; x.fill(); stroke(8); for (const d of [-1, 1]) { x.beginPath(); x.arc(64 + d * 40, 62, 17, d > 0 ? -1 : PI - 1, d > 0 ? 1.2 : PI + 1); stroke(6) } }
    x.restore()
  }
  // Lulu's race number: a paper bib, four pins, hung a little crooked.
  x.save(); x.translate(64, 6 * N + 64); x.rotate(-.06); x.beginPath(); x.roundRect(-50, -40, 100, 80, 6); x.fillStyle = '#fff4da'; x.fill(); stroke(7)
  x.fillStyle = ink; x.font = '68px Lilita, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('99', 0, 5)
  x.fillStyle = '#e2263f'; for (const [a, b] of [[-41, -31], [41, -31], [-41, 31], [41, 31]]) { x.beginPath(); x.arc(a, b, 4.5, 0, TAU); x.fill() } x.restore()
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t
}

// ---------------------------------------------------------------- shaders
const POSE = `
uniform mat4 bones[${NB}]; uniform vec3 curves[${NC * 4}]; uniform vec4 bend[${NC}]; uniform vec3 sway; uniform float boil;
attribute vec4 rig; attribute vec4 tint;
void pose(inout vec3 p, inout vec3 n){
  int b=int(rig.x+.5);
  if(b>=${NB}){
    int k=b-${NB}; float t=p.z,s=1.-t; vec3 a=curves[k*4],c=curves[k*4+1],d=curves[k*4+2],e=curves[k*4+3]; float r=bend[k].w;
    vec3 T=normalize(3.*s*s*(c-a)+6.*s*t*(d-c)+3.*t*t*(e-d)+vec3(1e-5));
    vec3 X=normalize(bend[k].xyz-T*dot(bend[k].xyz,T)),Y=cross(T,X);
    p=s*s*s*a+3.*s*s*t*c+3.*s*t*t*d+t*t*t*e+(X*p.x+Y*p.y)*r; n=normalize(X*n.x+Y*n.y+T*n.z*.2);
  }else{
    float f=rig.y/255.; p+=sway*f*f; p.y-=dot(sway.xz,sway.xz)*f*f*.35;
    mat4 m=bones[b]; vec3 q=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));
    p=(m*vec4(p,1.)).xyz; n=normalize(mat3(m)*(n/max(q,vec3(1e-6))));
  }
}
// The drawing breathes: each new drawing differs a hair from the last.
float wob(vec3 p){return sin(dot(p,vec3(5.1,7.3,4.7))+boil*2.399)*.5+sin(dot(p,vec3(-9.2,4.1,8.3))+boil*4.1)*.5;}
`
const FILL_V = `${POSE}
varying vec3 vN,vP; varying vec4 vTint; varying vec2 vUv; varying float vKind,vWob;
#include <fog_pars_vertex>
void main(){
  vec3 p=position,n=normal; vWob=wob(position*2.); pose(p,n);
  vTint=tint; vUv=uv; vKind=rig.w; vN=mat3(modelMatrix)*n; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz;
  vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const LINE_V = `${POSE}
uniform vec3 line; // world width, least pixels, viewport height
varying float vInk;
#include <fog_pars_vertex>
void main(){
  vec3 p=position,n=normal; float w=rig.z*.01,o=wob(position*2.); pose(p,n);
  vec4 mvPosition=modelViewMatrix*vec4(p,1.);
  float px=-mvPosition.z*2./(projectionMatrix[1][1]*line.z);
  float width=clamp(line.x*(1.+.34*o),line.y*px,7.*px)*w;
  mvPosition.xyz+=normalize(normalMatrix*n)*width; mvPosition.z-=.004;
  vInk=w; gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const LINE_F = `uniform vec3 ink; uniform float under; varying float vInk;
#include <fog_pars_fragment>
void main(){ if(vInk<.05)discard; gl_FragColor=vec4(mix(ink,ink+vec3(0.,.03,.07),under),1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
const FILL_F = look => `
uniform sampler2D sheet; uniform vec2 mouth; uniform vec3 bounce,stripe,sunDir; uniform float under,time,boil,flash; ${look === 'toy' ? 'uniform samplerCube env; uniform float envOn;' : ''}
varying vec3 vN,vP; varying vec4 vTint; varying vec2 vUv; varying float vKind,vWob;
#include <fog_pars_fragment>
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec3 base=vTint.rgb; float gloss=vTint.a;
  if(vKind>.5&&vKind<1.5){ float s=fract(vUv.x-vUv.y),w=fwidth(vUv.x-vUv.y); if(w>.5)w=.05; base=mix(base,stripe,smoothstep(.5-w,.5+w,s)*(1.-smoothstep(1.-w,1.,s))); }
  else if(vKind>1.5){ vec2 c=vKind<2.5?vUv+mouth:vUv; vec4 t=texture2D(sheet,c/8.); ${look === 'film' ? 't.rgb=vec3(pow(dot(t.rgb,vec3(.3,.55,.15)),.9));' : ''} base=mix(base,t.rgb,t.a); }
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  // The key light is the sun, pulled halfway to the camera's shoulder so a face or the back of a
  // head is always drawn, never lost in shade.
  vec3 r=normalize(cross(vec3(0.,1.,0.),v)),L=normalize(sunDir*.75+v*.42-r*.42+vec3(0.,.35,0.)),R=reflect(-v,n);
  float l=dot(n,L),e=1.-max(0.,dot(n,v));
${look === 'ink' ? `
  float w=max(fwidth(l),.012),j=vWob*.035;
  float lit=smoothstep(-w,w,l-.06+j);
  vec3 dark=base*vec3(.50,.36,.52)+vec3(.012,.0,.022);
  vec3 col=mix(dark,base,lit);
  col=mix(col,min(base*1.18+.035,vec3(1.)),smoothstep(-w,w,l-.80+j)*.55*step(.05,gloss));
  col+=bounce*(1.-lit)*max(0.,-n.y+.15)*.42*smoothstep(.02,.2,max(base.r,max(base.g,base.b)));
  col=mix(col,base,.8*step(gloss,.02)); // eyes, pupils and pen strokes are flat paint
  float s=dot(R,normalize(L+v*.15)),ws=max(fwidth(s),.004);
  col=mix(col,vec3(1.,.97,.88),smoothstep(.945-ws,.945+ws,s+vWob*.008)*smoothstep(.3,.8,gloss)*.95);
  float s2=dot(R,normalize(L*.55+v*.4+r*.75)); col=mix(col,vec3(1.,.97,.88),smoothstep(.985,.988,s2)*smoothstep(.6,.9,gloss)*.8);` : ''}
${look === 'film' ? `
  // Airbrushed greys, one hand-tinted spot, grain and a lamp that is not quite steady.
  float g=smoothstep(-.55,.95,l); vec3 col=base*mix(.20,1.10,g)+.016;
  col*=1.-.55*pow(e,3.2);
  float s=max(0.,dot(R,normalize(L+v*.15))); col+=(smoothstep(.90,.985,s)*.62+.10*pow(s,7.))*smoothstep(.25,.9,gloss);
  float f=floor(time*18.); float grain=hash(floor(gl_FragCoord.xy/1.25)+vec2(f*17.3,f*9.1))-.5;
  col*=1.+.055*sin(f*2.7)*sin(f*1.13); col+=grain*(.012+.13*max(col.r,0.));
  float scratch=step(.996,hash(vec2(floor(gl_FragCoord.x/1.5),floor(time*7.))));
  col=mix(col,base*vec3(1.),.8*step(gloss,.02)); col+=scratch*.05; col*=vec3(1.03,.985,.90);` : ''}
${look === 'toy' ? `
  float d=.5+.5*l; vec3 col=base*(.40+.80*d*d)+base*bounce*max(0.,-n.y)*.25;
  float s=max(0.,dot(R,normalize(L+v*.15))),F=pow(e,3.);
  vec3 sky=mix(vec3(.55,.8,1.),textureCube(env,R,1.5).rgb,envOn);
  col=mix(col,sky,gloss*(.028+.44*F)); col+=gloss*(pow(s,90.)*1.5+smoothstep(.955,.985,s)*.30);
  float band=smoothstep(.93,.99,cos((R.y+R.x*.19)*11.))*smoothstep(0.,.3,R.y); col+=band*gloss*.10;` : ''}
  col=mix(col,vec3(1.,.95,.7),flash);
  col=mix(col,col*vec3(.40,.86,1.02)+vec3(.0,.02,.035),under*.62);
  gl_FragColor=vec4(max(col,0.),1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

// ---------------------------------------------------------------- assembly
const store = new WeakMap()
function shop(T) { if (!store.has(T)) store.set(T, { geo:new Map(), sheet:null }); return store.get(T) }
function toneFor(T, id, look) {
  if (look !== 'film') return col => col
  const k = CAST[id].grey, c = new T.Color(), grey = v => c.setRGB(v, v * .975, v * .90).getHex()
  return (col, role) => {
    if (role === 'accent' || role === 'leaf' && id !== 'bram') return col === CREAM || col === 0xe8eefc ? grey(.9) : c.set(col).multiplyScalar(.92).lerp(new T.Color(.42, .36, .28), .22).getHex()
    if (role === 'skin' || role === 'hair') return grey(role === 'hair' ? k * (col === 0xa678ff ? 1.5 : col === 0x7440d8 ? .7 : 1) : col === CAST[id].dark ? k * .6 : k)
    if (role === 'ink') return grey(.012); if (role === 'eye' || role === 'glove' || role === 'card') return grey(.95)
    if (role === 'nose') return grey(k > .4 ? k * .45 : .55); if (role === 'blush') return grey(k > .4 ? k * .78 : k * 1.8)
    c.set(col); const y = c.r * .3 + c.g * .59 + c.b * .11
    return grey(role === 'suit' ? (y > .6 ? .92 : .03) : role === 'shoe' ? .035 : role === 'seed' ? .9 : role === 'dark' ? k * .5 : role === 'leaf' ? (k > .4 ? .16 : .62) * (col === CAST[id].leaf2 ? 1.35 : 1) : clamp(y * 1.05))
  }
}
function geometryOf(T, id, look, q) {
  const s = shop(T), key = id + look + q
  if (!s.geo.has(key)) { const S = new Sculpt(T, q, toneFor(T, id, look)); sculptHead(S, id, look, anatomy(id, look)); sculptBody(S, id, look); s.geo.set(key, S.build()) }
  return s.geo.get(key)
}

export function makeDriver(T, id, opts = {}) {
  const look = opts.look ?? 'ink', c = CAST[id], A = anatomy(id, look), toy = look === 'toy', twins = id === 'mojo', s = shop(T)
  s.sheet ??= drawSheet(T)
  const group = new T.Group(); group.name = 'driver'
  const line = { ink:[.030, 1.15], film:[.034, 1.25], toy:[0, 0] }[look], V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
  const lin = h => { const k = new T.Color(h); return V(k.r, k.g, k.b) }
  const uniforms = { ...T.UniformsUtils.clone(T.UniformsLib.fog),
    bones:{ value:Array.from({ length:NB }, () => new T.Matrix4()) }, curves:{ value:Array.from({ length:NC * 4 }, () => V()) }, bend:{ value:Array.from({ length:NC }, () => new T.Vector4(0, 0, 1, 1)) },
    sway:{ value:V() }, boil:{ value:0 }, sheet:{ value:s.sheet }, mouth:{ value:new T.Vector2() }, bounce:{ value:lin(opts.bounce ?? c.kart) }, stripe:{ value:lin(c.suit[1]) }, sunDir:{ value:V(-.505, .786, .359) },
    under:{ value:0 }, time:{ value:0 }, flash:{ value:0 }, line:{ value:V(line[0], line[1], 900) }, ink:{ value:lin(look === 'film' ? 0x0c0a0c : INK) }, env:{ value:opts.env ?? null }, envOn:{ value:opts.env ? 1 : 0 } }
  const near = geometryOf(T, id, look, 1), far = geometryOf(T, id, look, .5)
  const fill = new T.Mesh(near, new T.ShaderMaterial({ uniforms, vertexShader:FILL_V, fragmentShader:FILL_F(look), fog:true })), meshes = [fill]
  if (line[0]) { const m = new T.Mesh(near, new T.ShaderMaterial({ uniforms, vertexShader:LINE_V, fragmentShader:LINE_F, side:T.BackSide, fog:true })); meshes.push(m)
    const size = new T.Vector4(); m.onBeforeRender = r => { r.getCurrentViewport(size); uniforms.line.value.z = size.w; m.material.uniformsNeedUpdate = true } }
  group.add(...meshes)

  // ---- the animation
  const twos = opts.twos ?? (look === 'film' ? 12 : 0), rnd = IDS.indexOf(id) * 1.7
  const g = { steer:0, speed:0, drift:0, press:0, boost:0, pop:0, hit:0, air:0, under:0, back:0, win:0, lose:0, bump:0, side:1, freeL:0, freeR:0 }
  const spr = () => ({ x:0, v:0 }), lean = spr(), tilt = spr(), stretch = spr(), back = spr(), swX = spr(), swZ = spr(), swY = spr(), hatY = spr(), yaw = spr(), pull = spr()
  const step = (q, to, k, d, dt) => { q.v += ((to - q.x) * k - q.v * d) * dt; q.x += q.v * dt }
  let t = rnd, beat = rnd, held = 0, first = true, spin = 0, hitBefore = 0, popBefore = 0, airBefore = 0
  const E = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), P = V(), Sc = V(), tmp = new T.Matrix4()
  const bones = uniforms.bones.value, curves = uniforms.curves.value, bend = uniforms.bend.value
  const mat = (i, parent, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const m = bones[i].compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Sc.set(sx, sy, sz)); if (parent) m.premultiply(parent); return m }
  const at = (m, x, y, z) => V(x, y, z).applyMatrix4(m)

  function simulate(st, dt) {
    const on = (k, v, r) => { g[k] = first ? v : ease(g[k], v, r, dt) }
    const mode = st.mode ?? 'race', hit = st.hit ?? 0, pop = st.pop ?? 0, drift = sign(st.drift ?? 0)
    on('steer', st.steer ?? 0, 14); on('speed', mode === 'race' ? st.speed ?? 0 : 0, 6); on('drift', drift ? 1 : 0, 13); on('press', st.pressure ?? 0, 18)
    on('boost', st.boost ? 1 : 0, st.boost ? 16 : 6); on('air', (st.air ?? 0) > .02 ? 1 : 0, 9); on('under', st.under ?? 0, 5); on('back', st.back ? 1 : 0, 11)
    on('win', mode === 'win' ? 1 : 0, 9); on('lose', mode === 'lose' ? 1 : 0, 5); on('bump', st.bump ?? 0, 30); on('hit', hit > 0 ? 1 : 0, hit > 0 ? 40 : 9); on('pop', pop, 40)
    if (drift) g.side = drift
    if (hit > 0 && !hitBefore) { stretch.v -= 13; hatY.v += 9; tilt.v += 9; spin = 0 } hitBefore = hit
    if (pop > 0 && !popBefore) { stretch.v += 10.5; swZ.v += 9; pull.v += 3 } popBefore = pop
    const land = airBefore && !(st.air > .02); if (land) { stretch.v -= 8; hatY.v += 3.5; swY.v -= 4 } airBefore = st.air > .02
    if ((st.bump ?? 0) > .02 && g.bump < .3) { stretch.v -= 40 * dt; tilt.v += 60 * dt * sign(sin(t * 50)) }
    // Everything on top of the body follows late and overshoots. That is the whole trick.
    const L = g.steer * .8 + g.drift * g.side * .5 
    step(lean, L, 150, 15, dt); step(tilt, L * .55 - lean.v * .05, 120, 8.5, dt); step(yaw, g.back * PI * .93 * (g.side || 1) + (1 - g.back) * (-g.steer * .42 - g.drift * g.side * .30), 130, 17, dt)
    step(stretch, .30 * g.boost - .16 * g.lose + .05 * g.air, 190, 11, dt); step(pull, g.boost, 110, 12, dt); step(back, g.speed, 40, 9, dt)
    step(swX, -lean.v * .035 - L * .12 + .035 * sin(t * 17) * g.speed + .10 * sin(t * 2.2) * g.under, 95, 6, dt)
    step(swZ, .20 * g.speed + .42 * g.boost + .03 * sin(t * 23) * g.speed - .1 * g.lose, 95, 6.5, dt)
    step(swY, -.42 * g.lose + .10 * g.under - .10 * g.boost, 80, 7, dt); step(hatY, g.air * .06, 130, 9, dt)
    t += dt; beat += dt * (g.under > .5 ? 1.1 : mode === 'win' ? 2.4 : mode === 'lose' ? .7 : 2.0); spin += dt
    const free = g.hit > .4 || g.win > .5 || g.lose > .5 ? 1 : 0, out = g.drift > .4 && !free
    on('freeL', free || (out && g.side > 0) || (g.back > .5 && g.side > 0 && !free) || 0 ? 1 : 0, 17); on('freeR', free || (out && g.side < 0) || (g.back > .5 && g.side < 0) || (g.air > .5 && !out) ? 1 : 0, 17)
    first = false
  }

  // A limb keeps its length: short reach = big loop, long reach = a taut line that thins.
  const chord = V(), mid = V(), bin = V()
  function limb(k, a, b, bulge, len, wave = 0, r = 1) {
    chord.subVectors(b, a); const d = chord.length() || 1e-3, slack = sqrt(max(0, len * len - d * d)) * .62
    mid.copy(bulge).addScaledVector(chord, -bulge.dot(chord) / (d * d)); if (mid.lengthSq() < 1e-4) mid.set(.01, 1, 0); mid.normalize(); bin.crossVectors(chord, mid).normalize()
    const o = k * 4; curves[o].copy(a); curves[o + 3].copy(b)
    curves[o + 1].copy(a).addScaledVector(chord, .12).addScaledVector(mid, slack * 1.12 + wave); curves[o + 2].copy(b).addScaledVector(chord, -.12).addScaledVector(mid, slack * 1.12 - wave)
    bend[k].set(bin.x, bin.y, bin.z, r * clamp(sqrt(len / max(d, len * .9)), .62, 1.1))
  }

  function pose(st) {
    const hop = cos(beat * TAU), idle = mix(1, .32, g.speed) * (1 - g.under * .5) * (1 - g.hit), dance = g.win
    const rattle = g.drift * (.35 + g.press), shake = sin(t * 46) * rattle
    // body
    let sq = 1 + stretch.x + hop * .055 * idle + dance * .10 * hop + shake * .02; sq = clamp(sq, .45, 1.75); const fat = 1 / sqrt(sq)
    const lx = -.10 - .16 * g.speed * (1 - g.boost) + .42 * pull.x + .34 * g.lose * -1 + .05 * g.under
    const torso = mat(B.torso, null, dance * .10 * sin(beat * PI), .22 + g.air * .14 + .06 * dance * abs(hop) + shake * .012, .06 + .16 * pull.x, lx, -lean.x * .22, -lean.x * .30 + dance * .16 * sin(beat * PI), fat, sq, fat)
    // head(s)
    const heads = twins ? [[B.head, -.43, 0], [B.head2, .43, 1]] : [[B.head, 0, 0]]
    const Hm = []
    for (const [b, x, k] of heads) {
      const ph = hop * (k ? -1 : 1), neck = at(torso, x * .55 / 1.0, .58, 0), up = .17 + max(0, stretch.x) * .42 + g.win * .05 + .025 * ph * idle
      const hs = clamp(1 + stretch.x * .55 - .045 * ph * idle + .06 * g.boost, .5, 1.5), hf = (1 / sqrt(hs)) * (1 + .07 * g.under)
      let ry = yaw.x + .10 * sin(t * .9 + k * 2) * (1 - g.speed), rx = .07 * ph * idle + .10 * g.boost - .06 * g.speed - g.lose * .52 + .12 * g.air
      if (k) { ry = PI * .90 - yaw.x * .5 + .12 * sin(t * 1.3); rx = -.04 + .06 * ph * idle + g.lose * .4 }
      if (g.hit > .02) ry += g.hit * sin(spin * 9 + k) * .5
      mat(b, null, neck.x + x * .52 - lean.x * .0, neck.y + up - (k ? .10 : 0) * 1, neck.z + .02 - g.lose * .16, rx, ry, (k ? -1 : 1) * 0 - tilt.x * .42 + dance * .20 * sin(beat * PI + k) + shake * .04, hf, hs, hf)
      Hm.push(bones[b]); limb(k ? K.neck2 : K.neck, at(torso, x * .5, .42, 0), at(bones[b], 0, .12, 0), V(0, 0, 1), .1)
    }
    // hat, hair, leaf
    if (twins) {
      const a = at(Hm[0], 0, A.hat, 0), b = at(Hm[1], 0, A.hat, 0), j = V().addVectors(a, b).multiplyScalar(.5); j.y += .62 + hatY.x * .4 + swY.x * .3; j.x += swX.x * .5; j.z += .06 + swZ.x * .45
      mat(B.hat, null, j.x, j.y, j.z, swZ.x * .4, 0, -swX.x)
      a.copy(at(Hm[0], 0, A.hat - .09, 0)); b.copy(at(Hm[1], 0, A.hat - .09, 0)); limb(K.stem, a, j, V(-1, .5, 0), 1.08); limb(K.stem2, b, j, V(1, .5, 0), 1.08)
    } else mat(B.hat, Hm[0], 0, A.hat + max(-.04, hatY.x * .5), 0, hatY.x * .35, 0, hatY.x * .3)
    uniforms.sway.value.set(swX.x, swY.x, swZ.x)
    if (g.back > .4) { uniforms.sway.value.x *= -1; uniforms.sway.value.z *= -1 }

    // eyes
    const lid = clamp(1 - abs(((t + rnd) % 3.6) - 2.7) * 12), wide = .10 * g.pop + .12 * g.boost + .10 * g.air - .12 * g.drift - .1 * g.lose, dizzy = g.hit > .35
    const open = max(.07, 1 + wide - lid * .95), [az, el, rx, ry] = A.eye
    Hm.forEach((m, k) => { for (const [d, e, p, z] of k ? [[-1, B.eye2L, B.pup2L, B.diz2L], [1, B.eye2R, B.pup2R, B.diz2R]] : [[-1, B.eyeL, B.pupL, B.dizL], [1, B.eyeR, B.pupR, B.dizR]]) {
      const q = A.surf(...unit(d * az, el)); mat(e, m, q[0] * .985, q[1], q[2] * .985, -.10 * 0, -d * az * .75, d * -.05, 1, dizzy ? 1.06 : open)
      const lk = k ? 0 : g.steer * .34 * (1 - g.back) + g.drift * g.side * .1, u = -.10 * g.lose - (k ? .08 : .02) + .10 * g.air
      mat(p, bones[e], 0, 0, 0, clamp(u, -.35, .35), -lk + d * .13 * (toy ? .6 : 1), 0, dizzy ? 0 : rx, dizzy ? 0 : ry, dizzy ? 0 : .11)
      mat(z, bones[e], 0, 0, 0, 0, 0, -spin * 14 * d, dizzy ? rx : 0, dizzy ? ry : 0, dizzy ? .11 : 0) } })
    for (const [b, d] of [[B.browL, -1], [B.browR, 1]]) { const q = A.surf(...unit(d * az, el)), raise = ry + .055 + .10 * (g.boost + g.air + g.win * .6 + g.hit) - .045 * g.drift, tiltB = { pip:.10, bram:.26, zing:-.16, lulu:.06, nubbs:-.22, mojo:-.1 }[id]
      mat(b, Hm[0], q[0], q[1] + raise * max(.8, open), q[2] * .96 - .03, 0, -d * az * .8, d * (tiltB + .42 * g.drift - .45 * g.lose - .2 * g.boost), 1) }
    const face = dizzy ? M.wobble : g.win > .5 ? M.laugh : g.lose > .5 ? M.frown : g.pop > .1 || g.boost > .5 ? M.yell : g.under > .5 ? M.puff : g.drift > .5 ? M.grit : g.air > .5 ? M.laugh : M.smile
    uniforms.mouth.value.set(face, 0)

    // wheel, gloves, arms
    const turn = -(g.steer * .95 + g.drift * g.side * .25) * (1 - g.hit * .5) + g.hit * sin(spin * 22) * .5
    const wheel = mat(B.wheel, null, 0, .74, -.62, -.92, 0, turn, 1), jx = sin(t * 60) * .012 * g.speed
    const sh = d => at(torso, d * (twins ? .52 : id === 'nubbs' ? .22 : .27), .47, 0)
    const canUp = g.drift * (1 - g.hit) * (1 - g.win) * (1 - g.lose)
    for (const [d, grip, openB, curve, w] of [[-1, B.gripL, B.openL, K.armL, g.freeL], [1, B.gripR, B.openR, K.armR, g.freeR]]) {
      const a = sh(d), on = at(wheel, d * .56 * cos(.12), .56 * sin(.12), .02), free = V(), ph = beat * PI + (d > 0 ? PI / 2 : 0)
      const holding = canUp > .3 && d === -g.side
      if (g.win > .4) free.set(d * (.98 + .12 * cos(ph * 2)), 1.75 + .42 * sin(ph * 2), -.15 + .1 * cos(ph))
      else if (g.lose > .4) free.set(d * 1.34, -.18 + .04 * sin(t * 2 + d), .30)
      else if (g.hit > .3) free.set(d * (1.25 + .1 * sin(spin * 30)), 1.35 + .35 * sin(spin * 26 + d), -.1 + .3 * cos(spin * 20))
      else if (g.back > .5) free.set(d * .92, .92, .62)
      else if (g.air > .5) { const q = at(Hm[0], d * (twins ? -.35 : .62), A.hat + (id === 'zing' ? -.62 : -.28), .10); free.copy(q) }
      if (holding) free.set(d * (1.34 + .05 * shake), 1.98 + .20 * sin(t * 34) * (.4 + g.press), .34 + .10 * cos(t * 34))
      free.x += lean.x * .15
      const h = V().lerpVectors(on, free, clamp(w)); h.y += .35 * bell(w) * .5; h.x += jx
      const fist = w < .5 || holding, reach = twins ? 1.0 : id === 'nubbs' ? 1.32 : 1.18
      const dir = h.clone().sub(a).normalize(), bulge = V(d * 1.0, w > .5 ? -.25 : -.42, w > .5 ? .25 : .42)
      if (g.lose > .4) bulge.set(d, .9, 0); if (g.boost > .3 && w < .5) bulge.set(d * .5, .15, .6)
      let cuff
      if (fist) {
        if (w < .5) { bones[grip].copy(wheel).setPosition(h); tmp.makeRotationY(d * .75); bones[grip].multiply(tmp); cuff = at(bones[grip], 0, 0, .27) }
        else { // round the can: the arm comes in along local +Z
          const z = dir.clone().negate(), y = V(1, .35 * d, .12).addScaledVector(z, -V(1, .35 * d, .12).dot(z)).normalize(), x = y.clone().cross(z)
          bones[grip].makeBasis(x, y, z).setPosition(h); cuff = at(bones[grip], 0, 0, .27) }
        mat(openB, null, 0, 0, 0, 0, 0, 0, 0)
      } else {
        const y = g.lose > .4 ? V(d * .25, -1, .05).normalize() : g.back > .5 ? V(d * .25, .25, 1).normalize() : g.air > .5 && g.hit < .3 && g.win < .3 ? V(-d * .55, .75, -.2).normalize() : V(d * .45 + .35 * sin(ph * 2), 1, -.1).normalize()
        const z = V(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = y.clone().cross(z); bones[openB].makeBasis(x, y, z).setPosition(h); cuff = at(bones[openB], 0, -.19, 0)
        mat(grip, null, 0, 0, 0, 0, 0, 0, 0)
      }
      if (d === -1) { if (holding) bones[B.can].copy(bones[grip]); else if (g.side > 0) bones[B.can].makeScale(0, 0, 0) } else { if (holding) bones[B.can].copy(bones[grip]); else if (g.side < 0) bones[B.can].makeScale(0, 0, 0) }
      if (holding) { const k = 1 + .55 * g.press + .05 * sin(t * 60) * g.press; bones[B.can].multiply(tmp.makeScale(k, 1 + .25 * g.press, k)) }
      limb(curve, a, cuff, bulge, reach, .05 * sin(t * 5 + d) * g.under + .03 * shake)
    }
    if (canUp <= .3) bones[B.can].makeScale(0, 0, 0)

    // legs over the side of the can, shoes keeping time
    for (const [d, foot, curve] of [[-1, B.footL, K.legL], [1, B.footR, K.legR]]) {
      const hip = V(d * (twins ? .42 : .30), .36, .0), tap = max(0, cos(beat * PI + (d > 0 ? 0 : PI))) ** 2, f = V(d * 1.27, -.03, -.02), into = lean.x * d
      let rx = -.34 * tap * idle * 1.4, ry = -d * .30, rz = 0, w
      f.y += .07 * tap * idle; f.x += max(0, -into) * .16; f.y += max(0, -into) * .22
      const go = (k, x, y, z, a, b, c) => { f.lerp(P.set(d * x, y, z), k); rx = mix(rx, a, k); ry = mix(ry, d * b, k); rz = mix(rz, d * c, k) }
      if ((w = g.drift) > .01 && d === -g.side) go(w, 1.55, .42 + .06 * sin(t * 30), -.10, .25, -.7, -.5)
      if ((w = clamp(pull.x)) > .01) go(w, .86 + .05 * sin(t * 19), .86 + .10 * sin(t * 31 + d * 1.4), 1.25, 2.55 + .25 * sin(t * 31 + d), -.15, 0)
      if ((w = g.air * (1 - g.boost * .4)) > .01) { const a = t * 17 + (d > 0 ? PI : 0); go(w, 1.18, .22 + .26 * sin(a), -.05 + .42 * cos(a), .5 * cos(a), -.1, 0) }
      if ((w = g.under * (1 - g.boost) * (1 - g.speed * .2)) > .01) { const a = t * 5; go(w * .85, 1.35 + .16 * sin(a), .16 + .12 * cos(a), .25 + .25 * sin(a), .9 + .5 * sin(a), -.7, 0) }
      if ((w = g.hit) > .01) go(w, 1.55 + .1 * sin(spin * 31), .75 + .22 * sin(spin * 28 + d), -.30, 1.0, -.9, -.8)
      if ((w = g.win) > .01) { const k = max(0, sin(beat * PI + (d > 0 ? 0 : PI))); go(w, 1.18 + .25 * k, .0 + .95 * k, -.25 - .25 * k, 1.05 * k, -.25, -.2 * k) }
      if ((w = g.lose) > .01) go(w, 1.24, -.24, .05, -.35, -.75, 0)
      mat(foot, null, f.x, f.y, f.z, rx, ry, rz, toy ? .95 : 1.06)
      limb(curve, hip, at(bones[foot], 0, .06, .02), V(d * .45, 1, 0), 1.45, .06 * sin(t * 4 + d) * g.under + .05 * sin(t * 31) * pull.x)
    }

    // the peel, or the hat ribbon
    if (id === 'pip' && !toy) { const a = at(torso, .05, .55, .24), l = .55 + .55 * g.speed + .35 * g.boost, b = V(a.x + .35 * swX.x * 2 + .10 * sin(t * 6), a.y - .28 + .42 * back.x + .18 * g.under + .06 * sin(t * 9) - .1 * g.lose, a.z + l); limb(K.tail, a, b, V(0, 1, .2), l * 1.04, .16 * sin(t * 8.5) * (.3 + back.x), 1.15) }
    if (id === 'nubbs') { const a = at(bones[B.hat], .0, .06, g.back > .5 ? -.50 : .50), l = .42 + .22 * g.speed + .1 * g.boost, b = V(a.x + swX.x * 1.2 + .06 * sin(t * 7), a.y - .30 + .26 * back.x + .04 * sin(t * 11), a.z + l * (.45 + .55 * back.x)); limb(K.tail, a, b, V(0, 1, 0), l * 1.1, .09 * sin(t * 10) * (.3 + back.x)); const o = K.tail * 4; bend[K.tail].x = 1; bend[K.tail].y = 0; bend[K.tail].z = 0 }
    const top = at(Hm[0], 0, A.hat - .02, 0), sk = g.hit > .05 ? g.hit : 0
    mat(B.stars, null, twins ? 0 : top.x, top.y + .10, top.z, .12, spin * 6.5, .10, sk)
  }

  const api = { group, id, look, uniforms, twos,
    update(st = {}, dt = 1 / 60) {
      uniforms.time.value += dt; held += dt
      if (twos && !first && held < 1 / twos) return
      const n = min(24, max(1, Math.ceil(held * 90))); for (let i = 0; i < n; i++) simulate(st, held / n)
      held = 0; uniforms.boil.value = look === 'toy' ? 0 : floor(t * 8); uniforms.under.value = g.under; uniforms.flash.value = 0
      pose(st)
    },
    detail(isFar) { for (const m of meshes) m.geometry = isFar ? far : near },   // for other people's karts and small views
    ink(on) { if (meshes[1]) meshes[1].visible = on },
    settle(st, seconds = 1.5) { for (let i = 0; i < seconds * 60; i++) api.update(st, 1 / 60) },
    stats:() => ({ draws:meshes.length, triangles:near.index.count / 3 * meshes.length, far:far.index.count / 3 * meshes.length }) }
  return api
}
