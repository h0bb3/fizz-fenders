// The drivers as 1930s rubber-hose cartoons. drivers.js seats them and maps the race to a state.
//
//   const d = toon.make(id)          // id = roster index
//   seat.add(d.group)        // origin = the seat, forward = local -Z, metres
//   d.update(state, dt)      // once per frame, before rendering
//
// state (all optional): {mode:'race'|'idle'|'win'|'lose', speed 0..1, steer -1..1 (right +),
//   drift -1|0|1, pressure 0..1, boost bool, pop 0..1 (the kick just after a release), hit 0..1
//   (progress of a spin, 0 = none), air 0..1, under 0..1, back bool, bump 0..1}
// Drinks (all optional): {hiccups bool, hic 0..1 (one jolt, 0 = between two), yank 0..1 (dragged
//   backwards), rope -1|0|1 (which hand holds on to somebody else), still bool (stopped in time), gloat 0..1,
//   drink 0..7 (the one in the hand, an index of items. Not with #drinks=0), used 0..7 (the one that was just used)}
// {alarm 1..0 (how long until a drink aimed at him lands), alarmSide -1|1 (1 = the thrower is to the left)}
// At the finish line: {reach true, cheer true with mode 'win', beaten seconds since with mode 'lose' after .36, lineSide -1|1 (1 = the winner is to the left)}
// In the garage: {greet seconds since this driver was picked}. Each has a greeting of 1.7 s.
// Out of the kart: {act:'bow'|'lift'|'clap'|'wave'|'wait'|'sulk'|'toast', sing seconds (all who have it sway together), seated, look -1..1 (which way the winner is, + to the driver's left)}
//
// One draw call for the driver, one for its ink line. Every rigid part follows a matrix in `bones`.
// Every limb is a cubic Bezier in `curves`. Both bend in the vertex shader, so never swap the
// material, and never clone a driver to pose it on its own: make another, the geometry is shared.
const toon = (() => {
// Body colours, by roster index. Kart paint, trim and number come from the roster.
const CAST = [
  { key:'pip',   skin:0xff8412, dark:0xe85a0c, leaf:0x4fae2f, leaf2:0x86cf3a, suit:[0xfff0cf,0x16918f], shoe:0x137c7c, cap:0xff3151, wheel:0xc92a3c },
  { key:'bram',  skin:0x8a58ea, dark:0x5a2bb8, leaf:0x2fc7a4, leaf2:0x7be8c8, suit:[0xffc93a,0x3b1c74], shoe:0x1fb7a0, cap:0x1af6e0, wheel:0x3b1c74, tall:.62 },
  { key:'zing',  skin:0xa2e01c, dark:0x5fae12, leaf:0x1f8f3c, leaf2:0x7fd63f, suit:[0xfff0cf,0xff7a1a], shoe:0xe85f12, cap:0xffed39, wheel:0x157f68, tall:.78 },
  { key:'lulu',  skin:0xf0284f, dark:0xb80f3c, leaf:0x2f9e45, leaf2:0x7bd04a, suit:[0xfff0cf,0x1d5fd1], shoe:0x1a4bb0, cap:0xff4c8e, wheel:0x1a4bb0 },
  { key:'nubbs', skin:0xe0ab62, dark:0xb47832, leaf:0x5aa83a, leaf2:0x9fd35a, suit:[0xfff0cf,0xb3203c], shoe:0x7c2320, cap:0xe8402f, wheel:0x7c2320, tall:.2 },
  { key:'mojo',  skin:0xc4102f, dark:0x8c0826, leaf:0x3da544, leaf2:0x8ad653, suit:[0xfff0cf,0x2a2346], shoe:0x2a2346, cap:0xd3123c, wheel:0xd3123c },
]
// A driver added to the roster without art of its own gets a plain round head in its roster colours.
const castOf = id => CAST[id] ?? (t => ({ key:'plain', skin:t.skin, dark:t.shade, leaf:t.leaf, leaf2:t.leaf, suit:[0xfff0cf, t.shade], shoe:t.shade, cap:t.trim, wheel:t.trim }))(roster[id])

// The rest of the arithmetic (clamp, mix, sin ...) is the game's own, from art.js.
const { exp, floor, round, sign } = Math
const follow = (a, b, r, dt) => mix(a, b, 1 - exp(-r * dt)), bell = x => sin(clamp(x) * PI)
const INK = 0x1c1022, CREAM = 0xfff4da

// Bones and curves.
const B = { torso:0, head:1, hat:2, eyeL:3, eyeR:4, pupL:5, pupR:6, browL:7, browR:8, gripL:9, gripR:10, openL:11, openR:12,
  footL:13, footR:14, wheel:15, can:16, stars:17, dizL:18, dizR:19, head2:20, eye2L:21, eye2R:22, pup2L:23, pup2R:24, diz2L:25, diz2R:26, alarm:27, drink:28 }
const NB = 29
const K = { armL:0, armR:1, legL:2, legR:3, tail:4, neck:5, neck2:6, stem:7, stem2:8 }, NC = 9

// ---------------------------------------------------------------- modelling
// Everything is a surface P(u,v) round a centre line C(u,v). Normals are taken from the surface,
// so any shape gets a clean ink line.
class Sculpt {
  constructor(q) { Object.assign(this, { q, p:[], n:[], c:[], rig:[], uv:[], idx:[] }) }
  surface(bone, col, P, C, nu, nv, o = {}) {
    const base = this.p.length / 3, { flex = 0, gloss = 0, ink = 1, kind = 0, uv } = o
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
      const [r, gr, b] = colour.set(typeof col === 'function' ? col(u, v) : col).toArray()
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
    const curve = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a)), !!o.closed), rad = typeof r === 'function' ? r : () => r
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
    const curve = new T.CatmullRomCurve3(prof.map(([r, y]) => new T.Vector3(r, y, 0)), false, 'catmullrom', o.tension ?? .5)
    const P = (u, v) => { const q = o.linear ? (() => { const k = clamp(v) * (prof.length - 1), i = min(prof.length - 2, floor(k)), f = k - i; return { x:mix(prof[i][0], prof[i+1][0], f), y:mix(prof[i][1], prof[i+1][1], f) } })() : curve.getPoint(clamp(v)); const a = u * TAU, R = max(.0005, q.x) * (o.flute ? 1 + o.flute[1] * cos(a * o.flute[0]) : 1); return [R * cos(a) * (o.ax ?? 1), q.y, R * sin(a) * (o.az ?? 1)] }
    const C = (u, v) => [0, o.linear ? P(u, v)[1] - .02 * sign(v - .5) : curve.getPoint(clamp(v)).y * .7 + .3 * curve.getPoint(.5).y, 0]
    for (const [a, b, c] of o.bands ?? [[0, 1, col]]) this.surface(bone, c, (u, v) => P(u, mix(a, b, v)), (u, v) => C(u, mix(a, b, v)), o.sides ?? 18, max(1, (o.seg ?? 12) * (b - a)), { minU:8, minV:1, ...o })
    return this
  }
  leaf(bone, col, pts, w, o = {}) {
    const curve = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), side = new T.Vector3(...(o.side ?? [1, 0, 0])).normalize(), th = o.thick ?? .05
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
    const g = new T.BufferGeometry()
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
function anatomy(id) {
  switch (id) {
    case 'pip': case 'plain': return { c:[0, .64, 0], surf:(x, y, z) => { const d = 1 - .10 * exp(-((1 - y) / .05)) ; return [x * .80 * d, .64 + y * .66 * d, z * .76 * d] }, eye:[.265, .20, .19, .285], mouth:[0, -.40, 1.12, .92], hat:1.22 }
    case 'bram': return { c:[0, .60, 0], surf:ell(0, .60, 0, .66, .62, .64), eye:[.31, .02, .185, .265], mouth:[.0, -.52, .95, .76], hat:.98 }
    case 'zing': return { c:[0, .74, 0], surf:(x, y, z) => { const n = .17 * exp(-((1 - y) / .10)) + .06 * exp(-((1 + y) / .08)), w = .64 * (1 - .05 * y); return [x * w, .74 + y * (.74 + n), z * w * .98] }, eye:[.33, .12, .18, .30], mouth:[0, -.36, .95, .74], hat:1.60 }
    case 'lulu': return { c:[0, .70, 0], surf:(x, y, z) => { const w = .80 * (1 + .16 * y - .20 * max(0, -y) ** 2); return [x * w, .70 + y * .70, z * w * .92] }, eye:[.27, .17, .185, .30], mouth:[0, -.35, .80, .64], hat:1.28 }
    case 'nubbs': return { c:[0, .70, 0], surf:(x, y, z) => { const w = .50 * (1 + .14 * sin(y * 5 + 1.2)); return [x * w + .05 * sin(y * 3), .70 + y * .74, z * w * .98] }, eye:[.38, .28, .155, .25], mouth:[0, -.38, 1.2, .72], hat:1.36 }
    case 'mojo': return { c:[0, .50, 0], surf:(x, y, z) => { const d = 1 - .13 * exp(-((1 - y) / .06)); return [x * .53 * d, .50 + y * .50 * d, z * .52 * d] }, eye:[.31, .16, .135, .215], mouth:[0, -.40, 1.0, .78], hat:.94 }
  }
}

function sculptHead(S, index, A) {
  const c = castOf(index), id = c.key, H = B.head, G = .9, row = CAST[index] ? index : 0
  const skin = { gloss:G }, D = { centre:A.c }
  const heads = id === 'mojo' ? [[H, B.eyeL, B.eyeR, B.pupL, B.pupR, B.dizL, B.dizR], [B.head2, B.eye2L, B.eye2R, B.pup2L, B.pup2R, B.diz2L, B.diz2R]] : [[H, B.eyeL, B.eyeR, B.pupL, B.pupR, B.dizL, B.dizR]]
  const flexFrom = (y0, h) => p => clamp((p.y - y0) / h)

  for (const [k, [hd, eL, eR, pL, pR, dL, dR]] of heads.entries()) {
    S.blob(hd, c.skin, A.surf, { ...skin, ...D })
    S.patch(hd, c.skin, A.surf, A.mouth, A.mouth.slice(2), [0, row], { ...skin, ...D, gloss:.1 })
    const [, , rx, ry] = A.eye
    for (const [d, e, p, z] of [[-1, eL, pL, dL], [1, eR, pR, dR]]) {
      S.ball(e, 0xfffdf2, [0, 0, 0], [rx, ry, .11], { seg:[18, 11], gloss:0 })
      // Bram's heavy lids; Lulu's lashes.
      if (id === 'bram') S.surface(e, c.dark, (u, v) => { const a = u * TAU, b = v * PI * .40; return [(rx + .022) * sin(b) * cos(a), (ry + .022) * cos(b), .135 * sin(b) * sin(a)] }, () => [0,0,0], 14, 5, { rot:[0, 0, d * .22], gloss:.1 })
      if (id === 'lulu' || k === 1) for (let i = 0; i < 3; i++) { const a = PI / 2 - d * (.55 + i * .33), q = [cos(a) * rx * .98, sin(a) * ry * .98], s = 1.36; S.tube(e, INK, [[...q, -.03], [q[0] * 1.2, q[1] * 1.1 , -.06], [q[0] * s, q[1] * s * .97, -.05]], v => .021 * (1.15 - v), { ink:0, sides:5, seg:4 }) }
      // The pie: an oval pupil with a slice taken out.
      const a0 = PI * .44, a1 = PI * 2.12, asp = rx / ry
      S.surface(p, INK, (u, v) => { const a = mix(a0, a1, u), r = v * .64, x = -cos(a) * r, y = sin(a) * r * asp * 1.42; const w = sqrt(max(0, 1 - x * x - y * y)); return [x * 1.04, y * 1.04, -w * 1.04 - .10] }, () => [0, 0, 0], 22, 3, { minU:12, ink:0 })
      // Dizzy: a spiral instead of a pupil.
      S.tube(z, INK, Array.from({ length:15 }, (_, i) => { const a = i * .78, r = .05 + i * .053; return [cos(a) * r, sin(a) * r, -sqrt(max(.02, 1 - r * r)) * 1.04 - .10] }), .085, { ink:0, sides:4, seg:30, minV:24, up:[0, 0, 1], flat:.5 })
      if (id !== 'nubbs') S.surface(hd, id === 'mojo' ? 0xff6a7d : id === 'bram' ? 0xb98cff : id === 'zing' ? 0xe0f56a : 0xff6b45, (u, v) => { const a = u * TAU, r = v; const q = A.surf(...unit(d * (A.eye[0] + .36 + cos(a) * r * .15), -.17 + sin(a) * r * .10)); return q.map((x, i) => A.c[i] + (x - A.c[i]) * 1.008) }, () => A.c, 12, 1, { minV:1, ink:0, gloss:0 })
    }
    const nose = A.surf(...unit(0, id === 'zing' ? -.13 : -.12))
    if (id === 'nubbs') S.ball(hd, c.skin, [nose[0] + .03, nose[1] + .02, nose[2] - .06], [.13, .11, .16], { ...skin, seg:[12, 8] })
    else S.ball(hd, id === 'mojo' ? 0xe63352 : c.dark, [nose[0], nose[1], nose[2] - .02], id === 'zing' ? [.075, .065, .13] : [.085, .065, .07], { gloss:1, seg:[10, 7] })
  }
  // Brows float in front of the forehead, as they did.
  const bw = { plain:.13, pip:.13, bram:.17, zing:.13, lulu:.11, nubbs:.15, mojo:.10 }[id], bt = { plain:.034, pip:.034, bram:.045, zing:.034, lulu:.026, nubbs:.05, mojo:.028 }[id]
  for (const [b, d] of [[B.browL, -1], [B.browR, 1]]) S.tube(b, id === 'nubbs' ? CREAM : INK, [[-bw, -.02, 0], [0, .035, -.03], [bw, -.02, 0]], v => bt * (.45 + .55 * bell(v)), { ink:id === 'nubbs' ? 1 : 0, sides:6, seg:7 })

  if (id === 'pip' || id === 'plain') {
    const F = { flex:flexFrom(-.02, .85), gloss:.5 }, h = B.hat
    S.tube(h, 0x7a4a2a, [[0, -.12, 0], [.01, .06, 0], [.05, .19, .02]], v => .075 - .02 * v, { ...F, seg:4 })
    for (const [d, l, cl] of [[-1, 1, c.leaf], [1, .92, c.leaf2]]) S.leaf(h, cl, [[d * .02, .06, 0], [d * .26, .34 * l, .03], [d * .56, .52 * l, .10], [d * .86, .46 * l, .17]], .215, { ...F, side:[0, .35, 1], vein:0x2f7a22 })
    // orange-peel pores
    for (let i = 0; i < 22; i++) { const a = i * 2.4, e = .75 - i * .068, u = unit(a, e); if (u[2] < -.25) continue; const p = A.surf(...u); S.ball(H, c.dark, p, [.022, .022, .022], { seg:[5, 4], minU:5, minV:3, ink:0 }) }
  }
  if (id === 'bram') {
    const h = B.hat, F = { flex:flexFrom(-.25, 1.25), gloss:1 }
    // The hairdo: rings of drupelets that swell, sweep forward and end in one proud curl.
    const rings = [[-.34, .56, 10, .215, 0], [-.10, .64, 10, .235, .02], [.19, .62, 9, .25, .0], [.47, .50, 8, .245, -.05], [.70, .30, 5, .235, -.12]]
    rings.forEach(([y, r, n, s, z], k) => { for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * TAU, x = sin(a) * r, zz = cos(a) * r * .92 + z; if (k < 2 && zz < -.20 && abs(x) < .64) continue; S.ball(h, (i + k) % 3 === 0 ? 0xa678ff : (i + k) % 3 === 1 ? c.skin : 0x7440d8, [x, y, zz], [s, s * .97, s], { ...F, seg:[10, 7] }) } })
    S.ball(h, 0xa678ff, [0, .86, -.20], .25, { ...F, seg:[12, 8] }); S.ball(h, c.skin, [.04, .98, -.42], .19, { ...F, seg:[12, 8] }); S.ball(h, 0xa678ff, [.07, .93, -.61], .13, { ...F, seg:[10, 7] })
    // Two small leaves and the comb he never takes out.
    S.leaf(h, c.leaf, [[.0, .92, .02], [.10, 1.12, .12], [.24, 1.20, .28]], .10, { ...F, seg:6 })
    S.leaf(h, c.leaf2, [[-.02, .92, .02], [-.12, 1.10, .10], [-.28, 1.12, .22]], .09, { ...F, seg:6 })
    const k = { ...F, gloss:.6, rot:[.30, 0, .42], at:[.16, .50, .72] }
    S.tube(h, 0xffc93a, [[-.27, .12, 0], [0, .16, 0], [.27, .12, 0]], .065, { ...k, seg:6 })
    for (let i = 0; i < 5; i++) S.tube(h, 0xffc93a, [[-.22 + i * .11, .10, 0], [-.22 + i * .11, -.17, -.02]], .032, { ...k, seg:3, sides:5 })
  }
  if (id === 'zing') {
    const h = B.hat, F = { flex:flexFrom(-.02, 1.05), gloss:.5 }
    // Exactly one leaf. It is enormous, it is ironed, and it doubles as a wind vane.
    S.tube(h, 0x6b7f22, [[0, -.10, 0], [.0, .05, 0], [.02, .16, .0]], .055, { ...F, seg:4 })
    S.leaf(h, c.leaf, [[.02, .08, 0], [-.02, .42, .06], [.10, .80, .10], [.42, 1.10, .16]], .30, { ...F, side:[1, .1, .12], vein:0xd8f58a, seg:12, thick:.05, taper:.62 })
    // Goggles pushed up above the brows, strap round the back.
    const y = A.c[1] + .30, loop = Array.from({ length:14 }, (_, i) => { const a = i / 14 * TAU, p = A.surf(...unit(a, .60 + .10 * cos(a))); return [p[0] * 1.02, p[1], p[2] * 1.02] })
    S.tube(H, 0x9a4a1e, loop, .062, { closed:true, seg:28, sides:6, up:[0, 1, 0], flat:1.25, gloss:.3 })
    S.ball(H, 0xffd34a, A.surf(...unit(PI, .5)).map((v, i) => i === 2 ? v + .05 : v), [.10, .085, .05], { gloss:1 })
    for (const d of [-1, 1]) { const p = A.surf(...unit(d * .50, .84)), o = { at:[p[0] * 1.06, p[1] + .02, p[2] * 1.12], rot:[-PI / 2 + .95, 0, -d * .42] }
      S.lathe(H, 0xffd34a, [[.135, -.05], [.175, -.04], [.185, .02], [.165, .06], [.13, .05]], { ...o, linear:true, seg:8, sides:16, gloss:1 })
      S.lathe(H, 0x8fe6ea, [[0, .045], [.08, .04], [.145, .02]], { ...o, seg:4, sides:14, gloss:1, ink:0 }) }
  }
  if (id === 'lulu') {
    const h = B.hat, F = { flex:flexFrom(.05, .9), gloss:.4 }
    // A starry cap of leaves with upturned tips, one blossom behind the ear.
    for (let j = 0; j < 7; j++) { const a = (j + .5) / 7 * TAU, s = sin(a), k = cos(a); S.leaf(h, j % 2 ? c.leaf : c.leaf2, [[s * .05, .06, k * .05], [s * .40, .13, k * .38], [s * .74, -.03, k * .68], [s * 1.00, .13, k * .92]], .235, { ...F, side:[k, 0, -s], vein:0x1d6d2c, flex:p => .55 * clamp(sqrt(p.x * p.x + p.z * p.z) - .3), seg:9 }) }
    S.tube(h, 0x3a8a38, [[0, .0, 0], [.03, .22, 0], [.14, .40, .04], [.26, .38, .06]], v => .062 - .02 * v, { ...F, seg:7 })
    const at = [.62, .12, .40]; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; S.ball(h, 0xfffaf0, [at[0] + .06 + .0 * cos(a), at[1] + sin(a) * .14, at[2] + cos(a) * .14], [.06, .105, .105], { gloss:.2, seg:[8, 6] }) }
    S.ball(h, 0xffc62e, [at[0] + .13, at[1], at[2]], [.055, .08, .08], { gloss:.6, seg:[8, 6] })
    // Seeds in rows, and the number that makes her faster.
    for (let i = 0; i < 30; i++) { const e = .62 - floor(i / 8) * .37, a = (i % 8 + (floor(i / 8) % 2) * .5) / 8 * TAU + .2, u = unit(a, e), back = Math.cos(a) < -.55 && e < .5 && e > -.5
      if (u[2] < -.42 || back) continue; const p = A.surf(...u); S.ball(H, 0xffe9a8, p, [.034, .055, .034], { seg:[6, 5], minU:5, minV:4, ink:.0 }) }
    S.patch(H, c.skin, A.surf, [0, -.12], [1.10, .95], [0, 6], { centre:A.c, facing:-1, lift:1.03, kind:3, gloss:.1 })
  }
  if (id === 'nubbs') {
    const nub = (x, y, z, rx, ry, rz, r) => S.ball(H, c.skin, [x, y, z], [rx, ry, rz], { ...skin, rot:[0, 0, r], seg:[14, 10] })
    nub(-.52, .92, .03, .34, .205, .22, -.55); nub(.50, .52, .05, .30, .20, .21, .50); nub(-.40, .28, .08, .20, .17, .18, .5); nub(.40, 1.12, .10, .19, .17, .18, .8)
    S.ball(H, 0xf2cf8e, [-.83, 1.115, .03], [.055, .10, .12], { rot:[0, 0, -.55], ink:0, gloss:.2 }); S.ball(H, 0xf2cf8e, [.765, .665, .05], [.05, .095, .11], { rot:[0, 0, .5], ink:0, gloss:.2 })
    // Growth rings, drawn as short strokes round the back.
    for (const [e, a0, a1] of [[.55, 1.6, 4.0], [.18, 2.3, 4.9], [-.22, 1.5, 3.7], [-.60, 2.2, 4.4]]) S.tube(H, c.dark, Array.from({ length:7 }, (_, i) => A.surf(...unit(mix(a0, a1, i / 6), e)).map((v, k) => A.c[k] + (v - A.c[k]) * 1.005)), v => .021 * bell(.08 + v * .84), { ink:0, sides:5, seg:12 })
    // Moustache of a retired hoofer.
    const m = A.surf(...unit(0, -.27)); for (const d of [-1, 1]) S.tube(H, CREAM, [[d * .01, m[1] + .01, m[2] - .03], [d * .15, m[1] - .02, m[2] - .06], [d * .30, m[1] - .01, m[2] + .02], [d * .40, m[1] + .11, m[2] + .08]], v => .088 * (1 - v * .78), { gloss:.2, seg:8 })
    // A boater, made of straws of course.
    const h = B.hat, F = { gloss:.35, rot:[.06, 0, -.17], at:[.04, -.02, .0], flex:0 }
    S.lathe(h, 0xf7dc92, [[.05, -.03], [.50, -.035], [.86, -.03], [.89, .0], [.86, .03], [.50, .035], [.47, .04]], { ...F, linear:true, seg:7, sides:26 })
    S.lathe(h, 0xf7dc92, [[.475, .02], [.47, .19], [.462, .285], [.42, .32], [.22, .325], [0, .325]], { ...F, linear:true, seg:10, sides:24 })
    S.lathe(h, 0xb3203c, [[.485, .035], [.49, .06], [.487, .15], [.478, .175]], { ...F, linear:true, seg:4, sides:24, ink:0 })
    S.lathe(h, 0xd9b25c, [[.645, .037], [.67, .042], [.695, .037]], { ...F, linear:true, seg:2, sides:24, ink:0 })
  }
  if (id === 'mojo') {
    const h = B.hat, F = { gloss:.5, flex:flexFrom(-.05, .8) }
    S.ball(h, 0x6d8a2c, [0, 0, 0], [.10, .08, .09], { ...F, seg:[10, 7] })
    S.leaf(h, c.leaf, [[0, .02, 0], [.22, .24, .05], [.52, .33, .10], [.86, .20, .14]], .215, { ...F, side:[0, .2, 1], vein:0xb8ec7c, seg:9 })
    S.leaf(h, c.leaf2, [[0, .02, 0], [-.16, .22, .04], [-.40, .29, .08], [-.62, .18, .10]], .15, { ...F, side:[0, .2, 1], vein:0x2f8a34, seg:7 })
  }
}
const unit = (az, el) => [sin(az) * cos(el), sin(el), -cos(az) * cos(el)]

// ---------------------------------------------------------------- body, gloves, shoes, props
function sculptBody(S, index) {
  const c = castOf(index), id = c.key, livery = roster[index], wide = id === 'mojo' ? 1.5 : id === 'nubbs' ? .86 : 1
  const prof = [[.36, -.10], [.44, .08], [.40, .28], [.31, .46], [.20, .58], [.05, .63], [0, .63]], [a, b] = c.suit
  S.lathe(B.torso, a, prof, { ax:wide, az:.88, seg:15, gloss:.1, bands:[[0,.12,b],[.12,.25,a],[.25,.37,b],[.37,.49,a],[.49,.60,b],[.60,.71,a],[.71,1,b]] })
  // Limbs are striped paper straws.
  const limb = CREAM, L = { kind:1, gloss:.35 }
  for (const k of [K.armL, K.armR]) S.hose(k, limb, .098, { ...L, turns:7, seg:16 })
  for (const k of [K.legL, K.legR]) S.hose(k, limb, .108, { ...L, turns:7, seg:16 })
  S.hose(K.neck, limb, .13, { ...L, turns:2, seg:7 })
  if (id === 'mojo') { S.hose(K.neck2, limb, .13, { ...L, turns:2, seg:7 }); for (const k of [K.stem, K.stem2]) S.hose(k, 0x6d8a2c, v => .048 + .02 * v, { gloss:.4, seg:12 }) }
  if (id === 'pip') { // his scarf is his own peel, cut in one go
    const coil = v => { const r = .17 * bell(.12 + v * .8) * v ** .5, a = v * 15; return [cos(a) * r, sin(a) * r] }
    S.hose(K.tail, (u) => u > .5 ? c.skin : 0xffe3a6, .1, { shape:(a, v) => { const [x, y] = coil(v), q = v * 15 + .5, w = .165 * (1 - .75 * v ** 3), t = .035, X = cos(a) * w, Y = sin(a) * t; return [x + X * cos(q) - Y * sin(q), y + X * sin(q) + Y * cos(q)] }, centre:coil, seg:34, sides:8, minV:22, gloss:.5 })
    S.surface(B.torso, c.skin, (u, v) => { const q = v * TAU, r = .24 + .10 * cos(q); return [r * cos(u * TAU) * 1.1, .55 + .085 * sin(q) + .03 * sin(u * TAU), r * sin(u * TAU)] }, u => [.24 * cos(u * TAU) * 1.1, .55 + .03 * sin(u * TAU), .24 * sin(u * TAU)], 18, 7, { gloss:.5 })
  }
  if (id === 'nubbs') for (const d of [-1, 1]) { S.ball(B.torso, 0xb3203c, [d * .17, .56, -.27], [.16, .105, .07], { rot:[0, 0, d * .15], gloss:.4, seg:[10, 7] }) }
  if (id === 'nubbs') S.hose(K.tail, 0xb3203c, .1, { shape:(a, v) => [cos(a) * .10 * (1 + .35 * v), sin(a) * .022], seg:10, sides:8, gloss:.3 })
  if (id === 'lulu') { for (const d of [-1, 1]) S.ball(B.torso, 0xffc93a, [d * .21, .47, .27], [.19, .125, .07], { rot:[0, 0, d * .35], gloss:.3, seg:[10, 7] }); S.ball(B.torso, 0xffc93a, [0, .47, .31], [.07, .07, .06], { gloss:.3, seg:[8, 6] }) }

  // Gloves: three fingers and a thumb, cuffed with a bottle cap.
  const gl = CREAM, g = { gloss:.25, seg:[10, 7] }
  for (const [grip, open, d] of [[B.gripL, B.openL, -1], [B.gripR, B.openR, 1]]) {
    // Round a rod along Y; the arm comes in from +Z.
    S.ball(grip, gl, [0, 0, .07], [.165, .205, .15], { ...g, seg:[14, 9] })
    for (let i = -1; i <= 1; i++) S.ball(grip, gl, [-d * .02, i * .125 + .01, -.075], [.125, .072, .115], g)
    S.ball(grip, gl, [-d * .135, .10, .02], [.07, .13, .08], { ...g, rot:[0, 0, d * .5] })
    S.lathe(grip, c.cap, [[.10, -.03], [.205, -.045], [.215, .0], [.15, .05], [.09, .06]], { linear:true, seg:4, sides:30, minU:20, flute:[10, .08], at:[0, 0, .245], rot:[-PI / 2, 0, 0], gloss:1 })
    // Open: fingers up +Y.
    S.ball(open, gl, [0, .05, 0], [.185, .19, .11], { ...g, seg:[14, 9] })
    for (let i = -1; i <= 1; i++) S.tube(open, gl, [[i * .10, .13, 0], [i * .145, .27, -.01], [i * .185, .40 - abs(i) * .03, -.03]], v => .078 + .012 * v, { ...g, seg:6, sides:8, cap:.28 })
    S.tube(open, gl, [[-d * .10, .02, 0], [-d * .24, .09, -.02], [-d * .30, .20, -.03]], .073, { ...g, seg:5, sides:8, cap:.28 })
    S.lathe(open, c.cap, [[.10, -.03], [.205, -.045], [.215, .0], [.15, .05], [.09, .06]], { linear:true, seg:4, sides:30, minU:20, flute:[10, .08], at:[0, -.165, 0], gloss:1 })
  }
  for (const [f, d] of [[B.footL, -1], [B.footR, 1]]) { // big round shoes, toe towards -Z, ankle at the origin
    S.ball(f, c.shoe, [d * .01, -.10, -.20], [.215, .175, .265], { gloss:.9, seg:[14, 10] })
    S.ball(f, c.shoe, [0, -.08, .03], [.155, .145, .19], { gloss:.9, seg:[12, 8] })
    S.surface(f, CREAM, (u, v) => { const a = u * TAU, z = -.12 + sin(a) * .36, w = (.20 + (z < -.12 ? .025 : -.015)), b = v * PI; return [cos(a) * w * sin(b) + d * .01, -.235 + .05 * cos(b), mix(-.12, z, sin(b))] }, () => [0, -.235, -.12], 18, 4, { gloss:.1 })
    S.lathe(f, c.suit[0], [[.10, .02], [.15, .02], [.155, .07], [.11, .10]], { linear:true, seg:4, sides:12, gloss:.2 })
  }
  // The steering wheel is a crown cork on a stalk.
  S.surface(B.wheel, c.wheel, (u, v) => { const a = u * TAU, q = v * TAU, r = .56 + .062 * cos(q); return [r * cos(a), r * sin(a), .062 * sin(q)] }, u => [.56 * cos(u * TAU), .56 * sin(u * TAU), 0], 30, 7, { minU:18, gloss:1 })
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * TAU / 3; S.tube(B.wheel, CREAM, [[cos(a) * .12, sin(a) * .12, -.03], [cos(a) * .55, sin(a) * .55, 0]], .042, { gloss:.8, seg:3, sides:6, cap:0 }) }
  S.lathe(B.wheel, c.cap, [[.05, .06], [.13, .055], [.19, .02], [.205, -.05]], { flute:[10, .06], sides:30, minU:20, seg:3, rot:[PI / 2, 0, 0], gloss:1 })

  // The can he shakes through a drift. Bone scale = pressure.
  S.lathe(B.can, livery.paint, [[.05, -.27], [.13, -.27], [.165, -.23], [.17, 0], [.165, .23], [.13, .27], [.05, .27]], { linear:true, seg:12, sides:16, gloss:1, bands:[[0,.18,0xe8eefc],[.18,.40,livery.paint],[.40,.60,CREAM],[.60,.82,livery.paint],[.82,1,0xe8eefc]] })
  // Alarm: ink strokes round the head, and two drops of sweat. In the plane of the back, to be read from there.
  for (const [q, a, b] of [[-1.02, 1.04, 1.52], [-.46, 1.18, 1.80], [.46, 1.18, 1.80], [1.02, 1.04, 1.52]])
    S.tube(B.alarm, 0xffd028, [[sin(q) * a, cos(q) * a, 0], [sin(q) * (a + b) / 2, cos(q) * (a + b) / 2, 0], [sin(q) * b, cos(q) * b, 0]], v => .07 + .09 * v, { gloss:0, sides:7, seg:4, cap:.25 })
  for (const d of [-1, 1]) S.surface(B.alarm, 0x9be4ff, (u, v) => { const q = u * TAU, b = v * PI, r = .15 * sin(b) * (1 - .55 * max(0, cos(b))); return [cos(q) * r, .27 * cos(b), sin(q) * r] }, () => [0, 0, 0], 9, 7, { minU:6, minV:5, gloss:1, at:[d * 1.26, .02, 0], rot:[0, 0, -d * 1.05] })
  // Stars for a knock on the head.
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, s = i % 2 ? .13 : .18
    S.surface(B.stars, i % 2 ? CREAM : 0xffd028, (u, v) => { const q = u * TAU, b = v * PI, r = s * (1 + .42 * cos(q * 5)) * sin(b); return [cos(q) * r, sin(q) * r, s * .34 * cos(b)] }, () => [0, 0, 0], 20, 4, { minU:20, minV:2, at:[sin(a) * .78, .06 * sin(i * 3), cos(a) * .78], rot:[0, a, .3 * i], gloss:.2 }) }
}

// ---------------------------------------------------------------- drawn mouths
const M = { smile:0, laugh:1, grit:2, yell:3, wobble:4, frown:5, puff:6 }
function drawSheet() {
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
    const id = CAST[r].key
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
  x.fillStyle = ink; x.font = '68px Lilita, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(roster[3].number, 0, 5)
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
varying vec3 vN,vP; varying vec4 vTint; varying vec2 vUv; varying float vKind,vWob,vUp;
#include <fog_pars_vertex>
void main(){
  vec3 p=position,n=normal; vWob=wob(position*2.); pose(p,n); vUp=smoothstep(.85,1.25,p.y);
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
const LINE_F = `uniform vec3 ink; uniform float under,ghost,sepia; varying float vInk;
#include <fog_pars_fragment>
void main(){ if(vInk<.05)discard; gl_FragColor=vec4(mix(mix(ink,ink+vec3(0.,.03,.07),under),vec3(.0,.10,.20),ghost),ghost>.5?.7:1.); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.055,.024,.010),sepia);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
const FILL_F = `
uniform sampler2D sheet; uniform vec2 mouth; uniform vec3 bounce,stripe,sunDir; uniform float under,time,boil,ghost,sepia,veil,flash; uniform vec3 lamp;
varying vec3 vN,vP; varying vec4 vTint; varying vec2 vUv; varying float vKind,vWob,vUp;
#include <fog_pars_fragment>
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec3 base=vTint.rgb; float gloss=vTint.a;
  if(vKind>.5&&vKind<1.5){ float s=fract(vUv.x-vUv.y),w=fwidth(vUv.x-vUv.y); if(w>.5)w=.05; base=mix(base,stripe,smoothstep(.5-w,.5+w,s)*(1.-smoothstep(1.-w,1.,s))); }
  else if(vKind>1.5){ vec2 c=vKind<2.5?vUv+mouth:vUv; vec4 t=texture2D(sheet,c/8.); base=mix(base,t.rgb,t.a); }
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  // The key light is the sun, pulled halfway to the camera's shoulder so a face or the back of a
  // head is always drawn, never lost in shade.
  vec3 r=normalize(cross(vec3(0.,1.,0.),v)),L=normalize(sunDir*.75+v*.42-r*.42+vec3(0.,.35,0.)),R=reflect(-v,n);
  float l=dot(n,L),e=1.-max(0.,dot(n,v));
  float w=max(fwidth(l),.012),j=vWob*.035;
  float lit=smoothstep(-w,w,l-.06+j);
  vec3 dark=base*vec3(.50,.36,.52)+vec3(.012,.0,.022);
  vec3 col=mix(dark,base,lit);
  col=mix(col,min(base*1.18+.035,vec3(1.)),smoothstep(-w,w,l-.80+j)*.55*step(.05,gloss));
  col+=bounce*(1.-lit)*max(0.,-n.y+.15)*.42*smoothstep(.02,.2,max(base.r,max(base.g,base.b)));
  col=mix(col,base,.8*step(gloss,.02)); // eyes, pupils and pen strokes are flat paint
  float s=dot(R,normalize(L+v*.15)),ws=max(fwidth(s),.004);
  col=mix(col,vec3(1.,.97,.88),smoothstep(.945-ws,.945+ws,s+vWob*.008)*smoothstep(.3,.8,gloss)*.95);
  float s2=dot(R,normalize(L*.55+v*.4+r*.75)); col=mix(col,vec3(1.,.97,.88),smoothstep(.985,.988,s2)*smoothstep(.6,.9,gloss)*.8);
  col*=lamp;
  col=mix(col,col*vec3(.40,.86,1.02)+vec3(.0,.02,.035),under*.62);
  col=mix(col,vec3(1.,.63,.30)*pow(dot(col,vec3(.36,.50,.14))*1.15+.012,.90),sepia);
  col=mix(col,vec3(1.,.97,.88),flash);
  if(ghost>.5)col=mix(vec3(.01,.24,.36),vec3(.36,1.,1.),clamp(dot(col,vec3(.35,.5,.15))*1.25+.35*e*e,0.,1.));
  gl_FragColor=vec4(max(col,0.),ghost>.5?.66:1.-.70*veil*vUp);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

// ---------------------------------------------------------------- assembly
const shapes = new Map(), lamp = { value:new T.Vector3(1, 1, 1) }   // one light for the whole cast, set per track
let sheet
// Near and far share the art and differ in how finely it is cut. distanceMesh lets a kart's
// detail(far) switch the driver along with everything else.
// The seven drinks as a driver holds them: the objects of the pictures in drinkart.js. The fist is at
// the origin and the drink stands on it. It has two faces, since it is read from behind and in front.
const drinkShapes = []
function drinkShape(id) {
  if (drinkShapes[id]) return drinkShapes[id]
  const S = new Sculpt(.8), b = B.drink, both = f => { f(1); f(-1) }, INK = 0x191432, FROTH = 0xfff6d8
  // A straw: a tube in stripes, cut where the colour changes so that the edges stay hard.
  const straw = (pts, r, one, two, n, o = {}) => {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)))
    for (let i = 0; i < n; i++) S.tube(b, i % 2 ? two : one, [0, .5, 1].map(k => curve.getPoint((i + k) / n).toArray()), v => r * (o.ripple?.((i + v) / n) ?? 1), { cap:0, sides:o.sides ?? 9, seg:o.seg ?? 3, gloss:.7, up:[0, 0, 1] }) }
  if (id === 1) { // Cap Quake
    const face = (r0, z0, r1, z1, col, o = {}) => both(k => S.lathe(b, col, [[r0, z0], [r1, z1]], { linear:true, seg:2, sides:26, minU:18, at:[0, .56, 0], rot:[k * PI / 2, 0, 0], gloss:.8, ...o }))
    S.lathe(b, 0xff375f, [[.30, .10], [.40, .08], [.45, .0], [.50, -.09], [.44, -.10], [.30, -.05]], { linear:true, seg:10, sides:63, minU:63, flute:[21, .035], at:[0, .56, 0], rot:[PI / 2, 0, 0], gloss:1 })
    face(.002, .125, .10, .125, 0xff375f, { ink:0 }); face(.10, .124, .22, .12, FROTH, { ink:0 }); face(.22, .12, .34, .09, 0xff375f, { ink:0 })
    S.ball(b, 0xb01343, [0, .56, 0], [.33, .33, .10], { ink:0 })
  } else if (id === 2) { // Straw Jets
    for (const x of [-.13, .13]) { straw([[x, -.02, 0], [x, .60, 0], [x, 1.22, 0]], .115, 0x18a8ff, FROTH, 8); S.ball(b, 0x0a4f96, [x, 1.22, 0], [.10, .012, .10], { ink:0 }) }
    S.lathe(b, 0xffce35, [[.05, -.075], [.27, -.075], [.27, .075], [.05, .075]], { linear:true, seg:6, sides:18, at:[0, .52, 0], scale:[1, 1, .62], gloss:1 })
    for (const [x, y, r] of [[-.17, -.04, .15], [.17, -.04, .15], [0, -.10, .14], [-.30, -.02, .10], [.30, -.05, .10]]) S.ball(b, 0xbfe9ff, [x, y, 0], r, { seg:[10, 7] })
  } else if (id === 3) { // Hic-Hop: the balloon itself, on a straw
    straw([[0, -.16, 0], [0, .10, 0], [0, .36, 0]], .05, FROTH, 0x5fae0b, 5, { sides:7 })
    S.blob(b, 0xa4ee1f, (x, y, z) => [x * .60, .74 + y * .40, z * .15], { centre:[0, .74, 0], gloss:.8 })
    S.tube(b, 0xa4ee1f, [[-.22, .50, 0], [-.32, .34, 0], [-.44, .20, 0]], v => .13 * (1 - v) + .012, { flat:.8, sides:8, seg:6 })
    const stroke = (k, pts) => S.tube(b, FROTH, pts.map(([x, y]) => [k * x, .74 + y, k * (.02 + .15 * sqrt(max(.05, 1 - (x / .60) ** 2 - (y / .40) ** 2)))]), .042, { sides:6, seg:max(3, pts.length * 2), cap:.12, ink:.7 })
    both(k => { stroke(k, [[-.42, .16], [-.41, -.15]]); stroke(k, [[-.22, .17], [-.21, -.16]]); stroke(k, [[-.41, 0], [-.22, 0]]); stroke(k, [[-.08, .18], [-.07, -.16]])
      stroke(k, [[.24, .13], [.13, .18], [.06, .07], [.06, -.06], [.13, -.16], [.24, -.12]]); stroke(k, [[.38, .17], [.375, -.03]]); stroke(k, [[.375, -.13], [.374, -.15]]) })
  } else if (id === 4) { // Rewind Root
    const at = (a, r = .40) => [r * cos(a), .62 + r * sin(a), 0], from = 2.75, turn = 4.75 // seen from behind it runs back round, against the clock
    S.tube(b, 0xa84cf5, Array.from({ length:15 }, (_, i) => at(from + turn * i / 14, .40 + .022 * sin(i * 1.7))), v => .085 + .035 * v + .008 * sin(v * 40), { sides:9, seg:30, cap:.02, up:[0, 0, 1], gloss:.6 })
    const [hx, hy] = at(from + turn + .10), a = from + turn + .10
    S.lathe(b, 0xffce35, [[.002, -.02], [.12, -.03], [.23, -.06], [.11, .14], [.002, .34]], { linear:true, seg:7, sides:14, at:[hx, hy, 0], rot:[0, 0, a], scale:[1, 1, .6], gloss:.8 })
    for (const [p, q] of [[2.8, 2.55], [2.9, 2.95], [2.95, 3.35], [4.0, 3.8], [5.4, 5.7]]) S.tube(b, 0xa84cf5, [at(p), at((p + q) / 2, .55), at(q, .66)], v => .045 * (1.15 - v), { sides:6, seg:5 })
    straw([[0, -.16, 0], [0, .04, 0], [0, .24, 0]], .06, 0x7d2bd0, 0xa84cf5, 1, { sides:7 })
  } else if (id === 5) { // Bendy Straw
    straw([[-.12, -.22, 0], [-.12, .20, 0], [-.12, .62, 0]], .115, 0xff8215, FROTH, 5)
    straw([[-.12, .62, 0], [-.09, .90, 0], [.10, 1.06, 0], [.30, .94, 0], [.36, .72, 0]], .115, 0xffa345, 0xff8215, 1, { seg:44, ripple:v => 1.02 + .20 * cos(v * TAU * 7.5) })
    straw([[.36, .72, 0], [.375, .58, 0], [.38, .40, 0]], .115, FROTH, 0xff8215, 3)
  } else if (id === 6) { // Still Soda
    S.lathe(b, 0xffc61e, [[.02, -.14], [.25, -.14], [.33, .56]], { linear:true, seg:4, sides:18, gloss:.9 }); S.lathe(b, 0xdff2ff, [[.33, .56], [.365, .76], [.31, .76], [.02, .60]], { linear:true, seg:4, sides:18, gloss:1 })
    // Two straws with square ends stand in it like a pause sign, and the same sign is on the glass.
    for (const x of [-.13, .13]) { S.lathe(b, FROTH, [[.04, .50], [.088, .50], [.088, 1.18], [.045, 1.18], [.03, 1.02]], { linear:true, seg:8, sides:10, at:[x, 0, 0], gloss:.7 })
      both(k => S.surface(b, INK, (u, v) => { const q = u * TAU, h = v * PI, c = cos(q), e = sin(q), m = max(abs(c), abs(e)), r = min(1, sin(h) * 1.9); return [x + .062 * c / m * r, .22 + .21 * e / m * r, k * (.245 + .05 * cos(h) + (.22 * e / m * r) * .115)] }, () => [x, .22, k * .2], 16, 6, { minU:16, minV:4, ink:0 })) }
  } else { // Flip Top
    S.lathe(b, 0x13cdb0, [[.02, -.16], [.27, -.16], [.30, -.10], [.30, .28], [.24, .42], [.12, .54], [.11, .66]], { linear:true, seg:12, sides:18, gloss:1 }); S.lathe(b, 0x0c9c8b, [[.05, .66], [.15, .66], [.15, .75], [.05, .75]], { linear:true, seg:5, sides:14, gloss:1 })
    both(k => S.ball(b, FROTH, [0, .10, k * .20], [.19, .17, .12], { ink:0, seg:[12, 8] }))
    for (const [x, y, r] of [[.02, .92, .17], [.22, 1.00, .19], [.10, 1.17, .18], [.36, 1.17, .16], [.26, 1.32, .14]]) S.ball(b, FROTH, [x, y, 0], r, { seg:[11, 8] })
    S.tube(b, 0xd7dcea, [[-.13, .60, 0], [-.30, .66, 0], [-.38, .84, 0]], .028, { sides:6, seg:6 }); S.ball(b, FROTH, [-.40, .97, 0], [.15, .13, .14], { seg:[11, 8] }); S.ball(b, 0xff5c4a, [-.385, .855, 0], [.105, .045, .105], { seg:[10, 5] })
  }
  return drinkShapes[id] = S.build()
}
function geometryOf(id) {
  if (!shapes.has(id)) {
    const cut = q => { const S = new Sculpt(q); sculptHead(S, id, anatomy(castOf(id).key)); sculptBody(S, id); return S.build() }
    const near = cut(1); distanceMesh.set(near, cut(.5)); shapes.set(id, near)
  }
  return shapes.get(id)
}

// How far a part reaches from its centre in every direction, on a globe of 24 by 13, taken from its
// mesh. It is what keeps a hand on a cheek and an arm outside a leg.
const AZ = 24, EL = 13, reaches = new Map()
// The box a globe fits in, from its own centre, and two slopes that take the shoulders off it, to be done
// with a point beside it before any angles.
function boxed(map) {
  const lo = [0, 0, 0], hi = [0, 0, 0], off = [0, 0], { far } = map
  // Between its directions a globe may bulge a little past the straight line. So look at the halfway points too, and leave some room.
  for (let n = 0; n < EL * 2 - 1; n++) { const j = min(EL - 2, n >> 1), g = n / 2 - j, e = (n / 2 / (EL - 1) - .5) * PI, flat = cos(e) * 1.02, up = sin(e) * 1.02
    for (let m = 0; m < AZ * 2; m++) { const a = m >> 1, b = (a + 1) % AZ, f = m / 2 - a, l = mix(mix(far[j * AZ + a], far[j * AZ + b], f), mix(far[j * AZ + AZ + a], far[j * AZ + AZ + b], f), g), way = m / 2 / AZ * TAU
      const x = sin(way) * flat * l, y = up * l, z = cos(way) * flat * l
      lo[0] = min(lo[0], x); lo[1] = min(lo[1], y); lo[2] = min(lo[2], z); hi[0] = max(hi[0], x); hi[1] = max(hi[1], y); hi[2] = max(hi[2], z)
      off[0] = max(off[0], .6 * abs(x) + .8 * y); off[1] = max(off[1], .8 * y + .6 * abs(z)) } }
  return Object.assign(map, { lo, hi, off })
}
function globe(centre, points) {
  const far = new Float32Array(AZ * EL)
  for (const [x, y, z] of points) { const X = x - centre[0], Y = y - centre[1], Z = z - centre[2], r = Math.hypot(X, Y, Z) || 1e-6
    const i = round((Math.atan2(X, Z) / TAU + 1) * AZ) % AZ, j = round((Math.asin(clamp(Y / r, -1, 1)) / PI + .5) * (EL - 1)); far[j * AZ + i] = max(far[j * AZ + i], r) }
  // The poles are one point each, and a gap in the mesh takes after its neighbours.
  for (const j of [0, EL - 1]) far.fill(max(...far.subarray(j * AZ, j * AZ + AZ)), j * AZ, j * AZ + AZ)
  for (let round = 0; round < AZ; round++) { const was = far.slice(); let gaps = 0
    for (let j = 0; j < EL; j++) for (let i = 0; i < AZ; i++) if (!was[j * AZ + i]) { gaps++; let n = 0, sum = 0
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = was[clamp(j + b, 0, EL - 1) * AZ + (i + a + AZ) % AZ]; if (v) { n++; sum += v } } if (n) far[j * AZ + i] = sum / n }
    if (!gaps) break }
  // squat: how much faster it curves up than sideways, for the way a surface faces
  const wide = (far[6 * AZ + 6] + far[6 * AZ + 18]) / 2; return boxed({ centre, far, most:max(...far), squat:(wide / far[(EL - 1) * AZ]) ** 2 })
}
function reachOf(id, A) {
  if (!reaches.has(id)) {
    const { position:p, rig } = geometryOf(id).attributes, head = [], torso = [], hat = []
    for (let i = 0; i < p.count; i++) { const b = rig.getX(i), q = [p.getX(i), p.getY(i), p.getZ(i)]
      if (b === B.head && rig.getW(i) < 2) head.push(q); else if (b === B.hat) hat.push(q); else if (b === B.torso) torso.push(q) }
    // Only hair, a cap of leaves and a boater are in the way. A lone leaf gives.
    const solid = { bram:[0, .30, 0], lulu:[0, -.25, 0], nubbs:[0, .10, 0] }[castOf(id).key]
    reaches.set(id, { head:globe(A.c, head), torso:globe([0, .24, 0], torso), hat:solid && globe(solid, hat) })
  }
  return reaches.get(id)
}
// p squares it off, 2 is an egg.
const roundTin = (x, y, z, rx, ry, rz, p = 2) => ({ centre:[x, y, z], most:max(rx, ry, rz) * (p > 2 ? 1.3 : 1), far:Float32Array.from({ length:AZ * EL }, (_, k) => { const a = k % AZ / AZ * TAU, e = (floor(k / AZ) / (EL - 1) - .5) * PI
  return (abs(sin(a) * cos(e) / rx) ** p + abs(sin(e) / ry) ** p + abs(cos(a) * cos(e) / rz) ** p) ** (-1 / p) }) })
// The can itself lies on its side: a drum of radius R and half length L, with the sills round it.
function canTin(x, y, z, rx, ry, rz, R, L) { const tin = roundTin(x, y, z, rx, ry, rz); tin.most = max(tin.most, Math.hypot(R, L))
  tin.far = tin.far.map((far, k) => { const a = k % AZ / AZ * TAU, e = (floor(k / AZ) / (EL - 1) - .5) * PI; return max(far, min(R / max(1e-6, Math.hypot(sin(a) * cos(e), sin(e))), L / max(1e-6, abs(cos(a) * cos(e))))) }); return tin }
// The karts as a driver meets them, the widest of each: the tin, the pad of the seat, the wheels, the
// fins and posts at the back and the pipes along the sills, from the driver's own origin.
const DECK = [canTin(0, -.25, -.08, 1.12, .60, 1.485, .80, 1.66), roundTin(0, .15, -.08, .73, .265, .92), ...[-1, 1].flatMap(d => [roundTin(d * 1.22, -.32, -1.18, .46, .55, .80, 3), roundTin(d * 1.12, -.44, .975, .57, .58, .58)]), ...[-1, 1].map(d => roundTin(d * .95, .20, 1.2, .35, .77, .50, 4))]
  .map(map => ({ map:boxed(map), m:new T.Matrix4(), inv:new T.Matrix4(), mid:new T.Vector3(...map.centre), span:map.most, thin:1 }))
// The top of the tin in front of a driver and behind, for a head that is thrown that far.
const RIDGE = [-1.6, -1.3, -1, .5, .95, 1.25, 1.55].flatMap(z => [[0, .60], [.33, .52], [-.33, .52]].map(([x, y]) => new T.Vector3(x, y, z)))
// A rod is points along a line and a radius. Its pieces lie in one row of numbers: start, way, length squared.
const pieces = points => {
  const out = new Float64Array(points.length * 7 - 7)
  for (let i = 1, n = 0; i < points.length; i++) { const a = points[i - 1], b = points[i], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; out[n++] = a.x; out[n++] = a.y; out[n++] = a.z; out[n++] = x; out[n++] = y; out[n++] = z; out[n++] = x * x + y * y + z * z }
  return out
}
const SILLS = [-1, 1].map(d => { const points = [new T.Vector3(d * 1.13, -.58, -.6), new T.Vector3(d * 1.13, -.58, .4)]; return { points, line:pieces(points), r:.09, mid:new T.Vector3(d * 1.13, -.58, -.1), span:.6 } })

function make(index) {
  const c = castOf(index), id = c.key, A = anatomy(id), twins = id === 'mojo'
  sheet ??= drawSheet()
  const group = new T.Group(); group.name = 'toon'
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
  const lin = h => { const k = new T.Color(h); return V(k.r, k.g, k.b) }
  const uniforms = { ...T.UniformsUtils.clone(T.UniformsLib.fog),
    bones:{ value:Array.from({ length:NB }, () => new T.Matrix4()) }, curves:{ value:Array.from({ length:NC * 4 }, () => V()) }, bend:{ value:Array.from({ length:NC }, () => new T.Vector4(0, 0, 1, 1)) },
    sway:{ value:V() }, boil:{ value:0 }, sheet:{ value:sheet }, mouth:{ value:new T.Vector2() }, bounce:{ value:lin(roster[index].paint) }, stripe:{ value:lin(c.suit[1]) }, sunDir:{ value:V(-.505, .786, .359) },
    under:{ value:0 }, time:{ value:0 }, line:{ value:V(.030, 1.15, 900) }, ink:{ value:lin(INK) }, ghost:{ value:0 }, sepia:{ value:0 }, veil:{ value:0 }, flash:{ value:0 }, lamp }
  const near = geometryOf(index)
  const fill = new T.Mesh(near, new T.ShaderMaterial({ uniforms, vertexShader:FILL_V, fragmentShader:FILL_F, fog:true }))
  const outline = new T.Mesh(near, new T.ShaderMaterial({ uniforms, vertexShader:LINE_V, fragmentShader:LINE_F, side:T.BackSide, fog:true })), meshes = [fill, outline]
  const size = new T.Vector4(); outline.onBeforeRender = r => { r.getCurrentViewport(size); uniforms.line.value.z = size.w; outline.material.uniformsNeedUpdate = true }
  group.add(...meshes)
  // The drink in the hand. The same paint and the same pen, one bone of its own.
  const cup = bigDrinks ? meshes.map(m => { const c = new T.Mesh(drinkShape(1), m.material); c.onBeforeRender = m.onBeforeRender; c.frustumCulled = false; c.visible = false; return c }) : []
  if (bigDrinks) { group.add(...cup); for (let i = 2; i < 8; i++) drinkShape(i) }

  // ---- the animation
  const rnd = index * 1.7
  const g = { steer:0, speed:0, drift:0, press:0, boost:0, pop:0, hit:0, air:0, under:0, back:0, win:0, lose:0, bump:0, side:1, peek:0, hics:0, jolt:0, yank:0, rope:0, hand:1, still:0, gloat:0, greet:0, alarm:0, glance:0, reach:0, shock:0, beat:0, cheer:0, sing:0, freeL:0, freeR:0 }
  const spr = () => ({ x:0, v:0 }), lean = spr(), tilt = spr(), stretch = spr(), back = spr(), swX = spr(), swZ = spr(), swY = spr(), hatY = spr(), yaw = spr(), pull = spr(), bow = spr(), scoop = spr(), pour = spr()
  const step = (q, to, k, d, dt) => { q.v += ((to - q.x) * k - q.v * d) * dt; q.x += q.v * dt }
  let t = rnd, beat = rnd, show = 0, stopped = 0, hicBefore = 0, joltFor = 0, held = 0, first = true, spin = 0, hitBefore = 0, popBefore = 0, airBefore = 0, greeted = 0, greetAt = 9, lineSide = 1, alarmSide = 1, warned = 0, cheered = 0, lost = 0
  const E = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), P = V(), Sc = V(), tmp = new T.Matrix4()
  const bones = uniforms.bones.value, curves = uniforms.curves.value, bend = uniforms.bend.value
  const mat = (i, parent, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const m = bones[i].compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Sc.set(sx, sy, sz)); if (parent) m.premultiply(parent); return m }
  const at = (m, x, y, z) => V(x, y, z).applyMatrix4(m)

  function simulate(st, dt) {
    const on = (k, v, r) => { g[k] = first ? v : follow(g[k], v, r, dt) }
    const mode = st.mode ?? 'race', hit = st.hit ?? 0, pop = st.pop ?? 0, drift = sign(st.drift ?? 0)
    on('steer', st.steer ?? 0, 14); on('speed', mode === 'race' ? st.speed ?? 0 : 0, 6); on('drift', drift ? 1 : 0, 13); on('press', st.pressure ?? 0, 18)
    on('boost', st.boost ? 1 : 0, st.boost ? 16 : 6); on('air', (st.air ?? 0) > .02 ? 1 : 0, 9); on('under', st.under ?? 0, 5); on('back', st.back ? 1 : 0, 11)
    on('win', mode === 'win' ? 1 : 0, 9); on('lose', mode === 'lose' ? 1 : 0, st.beaten ? 13 : 5); on('bump', st.bump ?? 0, 30); on('hit', hit > 0 ? 1 : 0, hit > 0 ? 40 : 9); on('pop', pop, 40)
    if (drift) g.side = drift
    if (hit > 0 && !hitBefore) { stretch.v -= 13; hatY.v += 9; tilt.v += 9; spin = 0 } hitBefore = hit
    if (pop > 0 && !popBefore) { stretch.v += 10.5; swZ.v += 9; pull.v += 3 } popBefore = pop
    // What the drinks do. A hiccup throws the hat, a rewind drags the body out behind the kart.
    const hic = st.hic ?? 0; if (hic > 0 && !hicBefore) { stretch.v += 12; hatY.v += 15; tilt.v += 5 * sign(sin(t * 9)); joltFor = .24 } hicBefore = hic; joltFor -= dt
    on('hics', st.hiccups ? 1 : 0, 9); on('jolt', joltFor > 0 ? 1 : 0, 34); on('yank', (st.yank ?? 0) * (1 - .6 * (st.gloat ?? 0)), 20); on('rope', st.rope ? 1 : 0, 13); if (st.rope) g.hand = st.rope; on('gloat', st.gloat ?? 0, 11)
    // Picked in the garage: up out of the seat, and then the turn each of them is known for.
    const hello = st.greet > 0 && st.greet < 1.7; if (hello && !greeted) { stretch.v += 9; hatY.v += 7 } greeted = hello; on('greet', hello ? 1 : 0, 13)
    // What a race or a new state cuts short is still easing out. The hello runs to its end, and the sides stay.
    if (st.greet >= 0) greetAt = st.greet; else greetAt += dt
    if (st.lineSide) lineSide = st.lineSide; if (st.alarmSide) alarmSide = st.alarmSide
    // Somebody has a drink aimed at this one: a jump, a look over that shoulder, and then the nerves.
    const alarm = st.alarm > 0; if (alarm && !warned) { stretch.v += 8; hatY.v += 9 } warned = alarm; on('alarm', alarm ? 1 : 0, 20); on('glance', st.alarm > .42 ? 1 : 0, 13)
    // At the finish line. Necks out for it, and then one of them has won.
    if (st.cheer && !cheered) { stretch.v += 12; hatY.v += 15 } cheered = st.cheer; on('cheer', st.cheer ? 1 : 0, 14); on('sing', st.sing >= 0 ? 1 : 0, 5); on('reach', st.reach ? 1 : 0, 9)
    const beaten = st.beaten > 0; if (beaten && !lost) { stretch.v += 9; hatY.v += 13 } lost = beaten; on('beat', beaten ? 1 : 0, 20); on('shock', beaten && st.beaten < .36 ? 1 : 0, 30)
    if (st.still && !g.still) { hatY.v += 13; stretch.v += 6 } on('still', st.still ? 1 : 0, 45)
    const land = airBefore && !(st.air > .02); if (land) { stretch.v -= 8; hatY.v += 3.5; swY.v -= 4 } airBefore = st.air > .02
    if ((st.bump ?? 0) > .02 && g.bump < .3) { stretch.v -= 40 * dt; tilt.v += 60 * dt * sign(sin(t * 50)) }
    // On the podium. A bow takes four seconds: wave, wind up, down, and back with a wobble.
    const act = st.act, was = show; if (act) show += dt
    const q = show % 4.4, down = act === 'bow' && q > 1.9 && q < 3.2, crossed = s => was % 4.4 < s && q >= s
    step(bow, act === 'bow' ? down ? 1 : q > 1.6 && q <= 1.9 ? -.22 : 0 : 0, down ? 105 : 80, down ? 13 : 9, dt)
    step(scoop, act === 'bow' && q > 1.5 && q < 3.5 ? 1 : 0, 130, 22, dt) // the hand is on the belly before the body goes down
    if (act === 'bow' && crossed(3.2)) { stretch.v += 4; hatY.v += 5 }
    // The loser steals a look at the winner, then snorts.
    const peek = act === 'sulk' && q > 2.5 && q < 3.4; g.peek = peek ? 1 : 0; if (act === 'sulk' && crossed(3.4)) { stretch.v += 5; hatY.v += 3 }
    // Everything on top of the body follows late and overshoots. That is the whole trick.
    const L = g.steer * .8 + g.drift * g.side * .5 
    step(lean, L, 150, 15, dt); step(tilt, L * .55 - lean.v * .05, 120, 8.5, dt); step(yaw, (twins ? 0 : g.back * PI * .22 * (g.side || 1)) + (1 - g.back) * (-g.steer * .42 - g.drift * g.side * .30) + g.gloat * PI * .60 * (g.side || 1) + g.glance * (1 - g.back) * PI * .56 * alarmSide + g.shock * .50 * lineSide + (st.look ?? 0) * (act === 'sulk' ? peek ? .75 : -.35 : .35), 130, 17, dt)
    step(stretch, .30 * g.boost - .16 * g.lose + .05 * g.air, 190, 11, dt); step(pull, g.boost, 110, 12, dt); step(back, g.speed, 40, 9, dt)
    step(swX, -lean.v * .035 - L * .12 + .035 * sin(t * 17) * g.speed + .10 * sin(t * 2.2) * g.under, 95, 6, dt)
    step(swZ, -.75 * g.yank + .20 * g.speed + .42 * g.boost + .03 * sin(t * 23) * g.speed - .1 * g.lose, 95, 6.5, dt)
    step(swY, -.42 * g.lose + .10 * g.under - .10 * g.boost, 80, 7, dt); step(hatY, g.air * .06, 130, 9, dt)
    t += dt; beat += dt * (g.under > .5 ? 1.1 : mode === 'win' || act === 'lift' ? 2.4 : act === 'clap' ? 1.7 : mode === 'lose' ? .7 : 2.0); spin += dt
    // A drink pops up in the hand, and leaves it with a throw when it was used. Anything else that takes
    // it away, such as a new round, just empties the hand. A CPU may use another one than it held.
    if (bigDrinks) {
      const has = st.drink && !act && mode === 'race' ? st.drink : 0
      if (has && has !== drink) { pour.x = .05; pour.v = 9; thrown = 0; serve(has); drink = has } else if (!has && drink) { if (st.used && mode === 'race' && !act && !hit) { thrown = .26; serve(st.used) } drink = 0 }
      if (!st.used) thrown = 0
      thrown = max(0, thrown - dt); step(pour, drink ? 1 : 0, 300, 17, dt); if (pour.x < 0 || !drink && !thrown) pour.x = pour.v = 0
      const other = g.rope > .5 && g.hand > 0 ? -1 : 1; if (other !== cupHand) { cupHand = other; pour.x = min(pour.x, .05) } // the right hand is on somebody's straw
    }
    const cupping = d => (drink || thrown) && d === cupHand
    const free = act || g.still > .5 || g.hit > .4 || g.win > .5 || g.lose > .5 || g.shock > .5 ? 1 : 0, out = g.drift > .4 && !free && !drink
    on('freeL', free || g.greet > .4 && (id === 'pip' || id === 'lulu') || g.yank > .8 || g.gloat > .5 || g.rope > .5 && g.hand < 0 || (out && g.side > 0) || (g.back > .5 && g.side > 0 && !free) || cupping(-1) ? 1 : 0, 17); on('freeR', free || g.greet > .4 || g.yank > .8 || g.gloat > .5 || g.rope > .5 && g.hand > 0 || g.hics > .5 && g.yank < .5 || (out && g.side < 0) || (g.back > .5 && g.side < 0) || (g.air > .5 && !out) || cupping(1) ? 1 : 0, 17)
    first = false
  }

  // A limb keeps its length: short reach = big loop, long reach = a taut line that thins.
  const chord = V(), mid = V(), bin = V(), sides = [V(), V(), V(), V()]
  let turning = 1
  function limb(k, a, b, bulge, len, wave = 0, r = 1) {
    chord.subVectors(b, a); const d = chord.length() || 1e-3, slack = sqrt(max(0, len * len - d * d)) * .62
    const across = bulge.length(); mid.copy(bulge).addScaledVector(chord, -bulge.dot(chord) / (d * d)); const sure = mid.length() / across; if (mid.lengthSq() < 1e-4) mid.set(.01, 1, 0); mid.normalize()
    // A knee or an elbow turns over to its new side, the slower the less the limb cares which side it is.
    if (k < 4) { const last = sides[k]; if (last.lengthSq()) { mid.lerp(last, clamp(1.05 - sure) ** .5 * (1 - turning)).addScaledVector(chord, -mid.dot(chord) / (d * d)); if (mid.lengthSq() < 1e-4) mid.copy(last); mid.normalize() } last.copy(mid) }
    bin.crossVectors(chord, mid).normalize()
    const o = k * 4; curves[o].copy(a); curves[o + 3].copy(b)
    curves[o + 1].copy(a).addScaledVector(chord, .12).addScaledVector(mid, slack * 1.12 + wave); curves[o + 2].copy(b).addScaledVector(chord, -.12).addScaledVector(mid, slack * 1.12 - wave)
    bend[k].set(bin.x, bin.y, bin.z, r * clamp(sqrt(len / max(d, len * .9)), .62, 1.1))
  }

  // ---- nothing goes through anything else
  const solids = [], rods = [], shoes = [], q0 = V(), q1 = V(), q2 = V(), q3 = V(), linear = (m, v) => { const e = m.elements, { x, y, z } = v; return v.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z) }
  // mid and span: a ball round the whole solid, to be done with what is far away at once.
  // thin: how much longer than in the world a length can be in there, at the most.
  const thinOf = ({ elements:e }) => 1 / sqrt(min(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]))
  const solid = (map, m, thin = thinOf(m)) => ({ map, m, inv:m.clone().invert(), mid:V(...map.centre).applyMatrix4(m), span:map.most * m.getMaxScaleOnAxis(), thin })
  const block = (map, m, thin) => { const s = solid(map, m, thin); solids.push(s); return s }
  // The way out for a ball of radius r at p, written to q0. False when it is clear.
  function shove(s, p, r) {
    if (s.sail) return lift(s.sail, p, r)
    const { map, mid, span } = s, x = p.x - mid.x, y = p.y - mid.y, z = p.z - mid.z, dd = x * x + y * y + z * z
    if (dd > (span + r * 1.05) ** 2) return false
    // A hand on the wheel is just a ball.
    if (!map) { const l = sqrt(dd); if (l >= span + r) return false; q0.set(x, y, z).multiplyScalar((span + r - l) / max(l, 1e-3)); return true }
    // In the solid's own space, from its centre. Most of what comes this far is beside it.
    const e = s.inv.elements, c = map.centre, { lo, hi, off } = map, over = r * s.thin, W = 1 / (e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15])
    let qy = (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) * W - c[1]; if (qy > hi[1] + over || qy < lo[1] - over) return false
    let qx = (e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) * W - c[0]; if (qx > hi[0] + over || qx < lo[0] - over) return false
    let qz = (e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]) * W - c[2]; if (qz > hi[2] + over || qz < lo[2] - over) return false
    if (.6 * abs(qx) + .8 * qy > off[0] + over || .8 * qy + .6 * abs(qz) > off[1] + over) return false
    const l = sqrt(qx * qx + qy * qy + qz * qz); if (l < 1e-3) { qx = qy = 0; qz = 1 } else { const il = 1 / l; qx *= il; qy *= il; qz *= il }
    linear(s.m, q0.set(qx, qy, qz)); const gap = radius(map.far, qx, qy, qz) + r / q0.length() - l
    if (gap <= 0) return false
    q0.multiplyScalar(gap); return true
  }
  // A wing: a plank out from the seat, where the way is always up, and a plate at the end of it.
  function lift(sail, p, r) {
    const x = sail.d * p.x - .55, y = p.y, out = x * sail.c + y * sail.s, up = y * sail.c - x * sail.s, tip = 3 * sail.long, over = .10 + .10 * min(1, out / tip) + r - up
    const high = (up - .22) / (.41 + r)
    if (abs(out - tip) < .14 + r && abs(high) < 1) { const deep = p.z - .44 + .42 * sqrt(1 - high * high) + r; if (deep > 0 && deep < .84 + 2 * r) { // in front of the plate, or over it if that is not so far
        const rise = .22 + (.41 + r) * sqrt(max(0, 1 - ((p.z - .44) / (.42 + r)) ** 2)) - up; if (rise > 0 && rise < deep) q0.set(-sail.d * sail.s, sail.c, 0).multiplyScalar(rise); else q0.set(0, 0, -deep); return true } }
    if (out < -r || out > tip + r * .5 || abs(p.z + .08) > .80 + r * .7 || over <= 0 || over > .95) return false
    q0.set(-sail.d * sail.s, sail.c, 0).multiplyScalar(over); return true
  }
  // What a globe reaches in a direction of length one.
  function radius(far, x, y, z) {
    const u = (Math.atan2(x, z) / TAU + 1) * AZ, v = (Math.asin(clamp(y, -1, 1)) / PI + .5) * (EL - 1), i = floor(u), j = min(EL - 2, floor(v)), f = u - i, a = j * AZ + i % AZ, b = j * AZ + (i + 1) % AZ
    return mix(mix(far[a], far[b], f), mix(far[a + AZ], far[b + AZ], f), v - j)
  }
  // How far the surface of a solid is from its middle, on the way to p.
  function edge({ map, m, inv }, p) {
    const [cx, cy, cz] = map.centre; q1.copy(p).applyMatrix4(inv); q1.x -= cx; q1.y -= cy; q1.z -= cz; q1.normalize()
    const l = radius(map.far, q1.x, q1.y, q1.z); return linear(m, q1).length() * l
  }
  // Rods are the legs, once they are placed: points along a curve, and a radius.
  const rod = (points, r, rim) => { const a = points[0], b = points[rim ? points.length >> 1 : points.length - 1], mid = a.clone().add(b).multiplyScalar(.5); let span = 0; for (const p of points) span = max(span, p.distanceToSquared(mid)); return { points, line:pieces(points), r, rim, mid, span:sqrt(span) + r } }
  function dodge({ line, r:R, mid, span }, p, r) {
    if (p.distanceToSquared(mid) > (span + r) ** 2) return false
    // What has just been moved clear lies right on the edge. So the last word is about lengths, not their squares.
    const best = sqrt(hitch(line, p, 1.01 * (R + r) ** 2)); if (best >= R + r) return false
    q0.copy(q3).multiplyScalar((R + r - best) / max(best, 1e-3)); return true
  }
  // The nearest place on a rod, if it is nearer than best: how far, squared, and the way from there in q3, on which piece and how far along it.
  let near2 = 0, piece = 0, along1 = 0
  function hitch(line, { x, y, z }, best) {
    near2 = best
    for (let n = 0, i = 0; n < line.length; n += 7, i++) {
      const ax = x - line[n], ay = y - line[n + 1], az = z - line[n + 2], dx = line[n + 3], dy = line[n + 4], dz = line[n + 5]
      let k = (ax * dx + ay * dy + az * dz) / line[n + 6]; k = k < 0 ? 0 : k > 1 ? 1 : k
      const bx = ax - dx * k, by = ay - dy * k, bz = az - dz * k, l = bx * bx + by * by + bz * bz
      if (l < near2) { near2 = l; piece = i; along1 = k; q3.set(bx, by, bz) }
    }
    return near2
  }
  const grab = new T.Matrix4(), turned = new T.Matrix4(), place = V(), away = V(), t0 = V(), t1 = V(), t2 = V(), t3 = V(), m0 = V(), m1 = V(), m2 = V(), m3 = V(), ankles = V(), spots = Array.from({ length:13 }, () => V()), WAY = Float64Array.from({ length:52 }, (_, i) => { const s = (i >> 2) / 12, u = 1 - s; return [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s][i & 3] })
  const spot = (o, i, to) => { const n = i * 4, w = WAY[n], h = WAY[n + 1], k = WAY[n + 2], q = WAY[n + 3], a = curves[o], b = curves[o + 1], c = curves[o + 2], d = curves[o + 3]; to.x = a.x * w + b.x * h + c.x * k + d.x * q; to.y = a.y * w + b.y * h + c.y * k + d.y * q; to.z = a.z * w + b.z * h + c.z * k + d.z * q; return to }
  const nudge = (o, i, by) => { const s = i / 12, u = 1 - s, w1 = 3 * u * u * s, w2 = 3 * u * s * s, w = max(.15, w1 * w1 + w2 * w2); curves[o + 1].addScaledVector(by, w1 / w); curves[o + 2].addScaledVector(by, w2 / w) }
  // Two tubes that cross: move the first along the normal of both, to the side where most of it is.
  function pass(o, r, { points, line, r:R, mid, span }) {
    const wide = (span + r) ** 2; let best = 1.01 * (R + r) ** 2, i0 = 0, j0 = 0, k0 = 0
    for (let i = 1; i < 12; i++) if (spots[i].distanceToSquared(mid) < wide && hitch(line, spots[i], best) < best) { best = near2; i0 = i; j0 = piece; k0 = along1; away.copy(q3) }
    best = sqrt(best); if (best >= R + r) return false
    q3.copy(away)
    t0.subVectors(spots[i0 + 1], spots[i0 - 1]).normalize(); t1.subVectors(points[j0 + 1], points[j0]).normalize(); away.crossVectors(t0, t1)
    const slant = away.length()
    if (slant > .35 && points.length > 2 && j0 + k0 > .5 && j0 + k0 < points.length - 1.5) {
      away.multiplyScalar(1 / slant); m0.set(0, 0, 0); m1.set(0, 0, 0); for (const p of spots) m0.addScaledVector(p, 1 / 13); for (const p of points) m1.addScaledVector(p, 1 / points.length)
      if (m0.sub(m1).dot(away) < 0) away.negate(); away.multiplyScalar(max(0, R + r - q3.dot(away)))
    } else away.copy(q3).multiplyScalar((R + r - best) / max(best, 1e-3))
    nudge(o, i0, away); return true
  }
  // Bend a limb's two inner points until it is outside every solid, and every rod it is given.
  // It starts from where it had to go the last time and eases there, or two limbs that swap places would flicker.
  let ease = 1, loose = .2
  const SLACK = .035, arms = [null, null]
  const bent = Array.from({ length:4 }, () => [V(), V()]), raw = [V(), V()]
  // How the two points hung from the line between the ends when the limb was last drawn.
  const hung = Array.from({ length:4 }, () => [V(), V()]), kept = [V(), V()], owed = [0, 0, 0, 0]
  const ROUND = [[.5, .1, 0], [.4, .1, .5], [.4, .1, -.5], [.35, .55, .1], [.4, -.35, .1]]
  function skirt(k, r, against, legs, trunk) { const o = k * 4; ply(k, o, r, against, legs, trunk); for (const j of [0, 1]) hung[k][j].copy(curves[o + 1 + j]).sub(m0.lerpVectors(curves[o], curves[o + 3], (1 + j) / 3)) }
  function ply(k, o, r, against, legs, trunk) {
    for (const j of [0, 1]) { raw[j].copy(curves[o + 1 + j]); curves[o + 1 + j].addScaledVector(bent[k][j], .6) }
    // Only what is within reach of the four points it hangs on.
    let far = 0; mid.copy(curves[o]).add(curves[o + 3]).multiplyScalar(.5); for (let j = 0; j < 4; j++) far = max(far, mid.distanceToSquared(curves[o + j])); far = sqrt(far)
    const reach = s => s.sail || s.mid.distanceToSquared(mid) < (s.span + far + r + .1) ** 2, near = against.filter(reach), close = legs.filter(reach)
    const clear = (r, turns, last) => { let least = 1e9; for (let turn = 0; turn < turns; turn++) { let moved = false, deep = 0; if (last) { t2.copy(curves[o + 1]); t3.copy(curves[o + 2]) }
      for (let i = 1; i < 12; i++) { spot(o, i, place); for (const s of near) if (!(s === trunk && i < 4) && !(k > 1 && i < 3 && s === DECK[0]) && shove(s, place, s.room && i < 11 ? r + s.room * (i < 9 ? 1 : .5) : r)) { moved = true; deep = max(deep, q0.lengthSq()); nudge(o, i, q0); spot(o, i, place) } }
      // An elbow stays on its own side. Under a head that is thrown back it would come out on the other.
      if (k < 2) { const d = k ? 1 : -1, x = min(.22, d * curves[o].x, d * curves[o + 3].x) - d * spot(o, 6, place).x; if (x > .01) { moved = true; nudge(o, 6, q0.set(d * x, 0, 0)) } }
      let fresh = false; for (const l of close) { if (!fresh) for (let i = 0; i < 13; i++) spot(o, i, spots[i]); fresh = !pass(o, r, l); if (!fresh) { moved = true; deep = max(deep, away.lengthSq()) } }
      if (!moved || last && deep < 4e-4) return true; if (last && deep < least) { least = deep; m2.copy(t2); m3.copy(t3) } }
      if (last) { curves[o + 1].copy(m2); curves[o + 2].copy(m3) } } // no way out on all sides: the best that was seen
    const free = clear(r, 3); let shift = 0
    for (const j of [0, 1]) { const c = curves[o + 1 + j]; m0.copy(c); bent[k][j].lerp(c.sub(raw[j]).clampLength(0, .7), ease); c.addVectors(raw[j], bent[k][j]); shift = max(shift, m0.distanceTo(c)) }
    // Easing may lag behind by a few centimetres, never by more. If it moved less than that, there is nothing to look for.
    // How far the middle goes in this frame without its ends. A leap is seen before a sleeve that dips into something, so it counts as depth.
    const leap = () => .375 * m0.copy(curves[o + 1]).add(curves[o + 2]).sub(curves[o]).sub(curves[o + 3]).sub(hung[k][0]).sub(hung[k][1]).length()
    if ((free && shift <= SLACK || clear(r, 6, true)) && leap() < loose) { owed[k] = 0; return }
    let most = 0
    // What a place costs for every frame it is held: how deep it is in anything, much more once that can be seen, and how far it is from where the limb was meant to go. An elbow behind the head has no short way home to the wheel.
    const stay = () => { most = 0
      for (let i = 1; i < 12; i++) { spot(o, i, spots[i]); for (const s of near) if (!(s === trunk && i < 4) && !(k > 1 && i < 3 && s === DECK[0]) && shove(s, spots[i], r)) most = max(most, q0.length())
        for (const l of close) { const R = l.r + r, far = hitch(l.line, spots[i], R * R); if (far < R * R) most = max(most, R - sqrt(far)) } }
      return most + 10 * max(0, most - .07) + (k > 1 ? .1 : .4) * max(0, max(curves[o + 1].distanceTo(raw[0]), curves[o + 2].distanceTo(raw[1])) - .5) + (k > 1 ? 0 : max(0, spots[6].z - .6)) }
    // A leap is paid once, and one long leap is dearer than two short ones. What it was dearer to stay than to leap adds up in `owed`, so a limb never hangs in a bad place for long. A clear place that is only a little off adds nothing, or an elbow would jump while the driver rests.
    let least = 1e9, held = 0, home = 1e9, gone = 0, sunk = 0
    const best = () => { const a = stay(), l = leap(), x = max(0, l - loose), now = a + max(0, .8 * x * (1 + 2 * x) - owed[k]); home = min(home, a); if (now < least) { least = now; held = a; gone = l; sunk = most; for (const j of [0, 1]) kept[j].copy(curves[o + 1 + j]) } }
    best(); if (least < .06) { owed[k] = 0; return }
    const d = k & 1 ? 1 : -1, last = () => { for (const j of [0, 1]) curves[o + 1 + j].lerpVectors(curves[o], curves[o + 3], (1 + j) / 3).add(hung[k][j]) }
    // Each way is tried whole, half, and as a step towards it that is no leap. The first of them is to stay as it hung.
    const step = () => { const l = leap(); if (l <= loose) return; t2.copy(curves[o + 1]); t3.copy(curves[o + 2]); for (const f of l > 2 * loose ? [loose / l, .5] : [loose / l]) { last(); curves[o + 1].lerp(t2, f); curves[o + 2].lerp(t3, f); best(); if (f === .5) { clear(r, 4, true); best() } } }
    step(); last(); best(); clear(r, 6, true); best(); step()
    for (const [x, y, z] of ROUND) {
      if (least < .03) break
      for (const j of [0, 1]) { const c = curves[o + 1 + j].lerpVectors(curves[o], curves[o + 3], (1 + j) / 3); c.x += d * x; c.y += y; c.z += z }
      clear(r, 6, true); best(); step() }
    owed[k] = gone > loose * 1.01 ? 0 : owed[k] + max(0, held - home - (sunk < .04 ? .1 : 0))
    for (const j of [0, 1]) { curves[o + 1 + j].copy(kept[j]); bent[k][j].subVectors(kept[j], raw[j]).clampLength(0, .7) } // and starts from there in the next frame
  }
  // Every drink is a flat sign on the fist, up to 1.4 wide and as high. Where its stand-ins sit: aside and up.
  const SIGN = [[-.34, .42], [.34, .42], [-.36, .84], [.36, .84], [-.24, 1.14], [.24, 1.14]]
  // A hand or a foot has a top speed in m/s, and gets there in a twenty-fifth of a second from where it was last seen. So a new act starts in two or three frames and not in one.
  const paces = Array.from({ length:4 }, () => ({ at:V(), v:-1 }))
  const start = (k, p, top, dt) => { const { at, v } = paces[k]; const far = min(top, v + top * 25 * dt) * dt; if (v < 0 || p.distanceTo(at) <= far) return false; p.sub(at).setLength(far).add(at); return true }
  // The same for a hand, which goes round the heads in an arc on its way, past the side that is its own.
  const swing = (k, p, top, dt, d) => {
    const { at, v } = paces[k], far = min(top, v + top * 25 * dt) * dt; if (v < 0 || p.distanceTo(at) <= far) return false
    m1.copy(solids[0].mid); if (twins) m1.add(solids[1].mid).multiplyScalar(.5)
    const a = q1.subVectors(at, m1), b = q2.subVectors(p, m1), la = max(.01, a.length()), lb = max(.01, b.length()); a.multiplyScalar(1 / la); b.multiplyScalar(1 / lb)
    const turn = Math.acos(clamp(a.dot(b), -1, 1)), f = far / Math.hypot(turn * (la + lb) / 2, lb - la)
    if (f >= 1) return false
    // What of the way ahead stands across a. Straight through the middle there is none, and then it is outwards.
    q3.copy(b).addScaledVector(a, -a.dot(b)); if (turn > 2.6) q3.x += d * (turn - 2.6); q3.addScaledVector(a, -a.dot(q3)); if (q3.lengthSq() < 1e-8) q3.set(0, 1, 0).addScaledVector(a, -a.y); q3.normalize()
    p.copy(m1).addScaledVector(a, cos(turn * f) * mix(la, lb, f)).addScaledVector(q3, sin(turn * f) * mix(la, lb, f)); return true }
  const land = (k, p, dt) => { const q = paces[k]; if (dt > 0) q.v = q.v < 0 ? 0 : p.distanceTo(q.at) / dt; q.at.copy(p) }
  const steps = [V(), V()], trips = [0, 1].map(() => ({ kind:0, aim:V(), was:V(), left:V(), out:V(), way:null }))
  let posed = 0, drink = 0, thrown = 0, cupHand = 1, served = 0
  const serve = id => { if (id !== served) for (const c of cup) c.geometry = drinkShape(id); served = id }
  const empty = () => { drink = thrown = pour.x = pour.v = 0; bones[B.drink].makeScale(0, 0, 0); for (const c of cup) c.visible = false }
  const along = k => Array.from({ length:13 }, (_, i) => spot(k * 4, i, V()))

  function pose(st) {
    const elapsed = clamp(uniforms.time.value - posed, 0, .1); posed = uniforms.time.value; ease = 1 - exp(-elapsed * 45); loose = 12 * elapsed; turning = 1 - exp(-elapsed * 22)
    const act = st.act, sulk = act === 'sulk', seated = sulk || !!st.seated, up0 = act ? seated ? -.13 : .95 : 0, dip = clamp(bow.x, -.4, 1.15)
    const hop = cos(beat * TAU), idle = mix(1, .32, g.speed) * (1 - g.under * .5) * (1 - g.hit) * (1 - .8 * g.sing), dance = g.win
    // Everybody who sings sways to the same clock, the head a little after the body.
    const sway = g.sing * sin((st.sing ?? 0) * TAU / 2.3), after = g.sing * sin((st.sing ?? 0) * TAU / 2.3 - .6)
    const rattle = g.drift * (.35 + g.press), shake = sin(t * 46) * rattle
    // body
    let sq = 1 + stretch.x + hop * .055 * idle + dance * .10 * hop + shake * .02; sq = clamp(sq, .45, 1.75); const fat = 1 / sqrt(sq)
    const lx = -.10 - .16 * g.speed * (1 - g.boost) + .42 * pull.x - .34 * g.lose - 1.02 * dip - (sulk ? .16 : 0) + .80 * g.yank + .34 * g.rope + g.gloat * (.10 + .07 * sin(t * 24)) + .12 * g.jolt + .05 * g.under + .035 * g.alarm * (1 - g.glance) * sin(t * 52) - .50 * g.reach + .20 * g.shock
    const torso = mat(B.torso, null, dance * .10 * sin(beat * PI) + .10 * sway, .22 + up0 + g.air * .14 + .06 * dance * abs(hop) + shake * .012, .06 + .16 * pull.x + .30 * dip + .46 * g.yank + .10 * g.rope, lx, -lean.x * .22, -lean.x * .30 + dance * .16 * sin(beat * PI) - .20 * sway, fat, sq, fat)
    // The wheel. The upper hand goes with it. The lower one lets the rim slide through it, or it would end in the lap.
    const turn = -(g.steer * .95 + g.drift * g.side * .25) * (1 - g.hit * .5) + g.hit * sin(spin * 22) * .5
    const wheel = mat(B.wheel, null, 0, .74, -.62, -.92, 0, turn, 1), rim = wheel.clone().multiply(tmp.makeRotationZ(-turn)), jx = sin(t * 60) * .012 * g.speed
    const holdAt = d => { const lift = d * turn; return .12 + (lift > 0 ? .34 * (1 - exp(-lift / .34)) : (twins ? -.20 : -.34) * (1 - exp(lift / .34))) }
    const onRim = d => { const a = holdAt(d); return at(rim, d * .56 * cos(a), .56 * sin(a), .02) }
    const gripAt = (m, d, h) => m.copy(rim).multiply(tmp.makeRotationZ(d * (holdAt(d) - .12))).setPosition(h).multiply(tmp.makeRotationY(d * .95))
    const fists = act ? [] : [[-1, g.freeL], [1, g.freeR]].flatMap(([d, w]) => { const p = onRim(d), l = 1 - clamp(w * 2), m = gripAt(new T.Matrix4(), d, p); return [[p, (.17 + .05 * g.back) * l], [at(m, 0, 0, .17), ((twins ? .24 : .19) + .06 * g.back) * l]] })
    const hoop = act ? [] : Array.from({ length:13 }, (_, i) => [at(rim, .56 * cos(i / 12 * TAU), .56 * sin(i / 12 * TAU), 0), .05 + .18 * g.hics])
    const shapes = reachOf(index, A)
    // head(s)
    const heads = twins ? [[B.head, -.48, 0], [B.head2, .48, 1]] : [[B.head, 0, 0]]
    const Hm = []
    for (const [b, x, k] of heads) {
      const ph = hop * (k ? -1 : 1), neck = at(torso, x * .55 / 1.0, .58, 0), up = .17 + (twins ? .10 * g.drift : 0) + max(0, stretch.x) * .42 + g.win * .05 + .12 * g.hics + .025 * ph * idle
      const hs = clamp(1 + stretch.x * .55 - .045 * ph * idle + .06 * g.boost, .5, 1.5), hf = (1 / sqrt(hs)) * (1 + .07 * g.under)
      let ry = yaw.x + .10 * sin(t * .9 + k * 2) * (1 - g.speed), rx = .07 * ph * idle + .10 * g.boost - .06 * g.speed - g.lose * (.52 - .30 * g.beat) + .46 * g.reach + .12 * g.air - .72 * dip - (sulk ? .10 : 0) + 1.02 * g.yank + .22 * g.jolt + g.gloat * (.30 + .13 * sin(t * 24)) - .12 * g.hics * (1 - g.jolt)
      if (k) { ry = PI * .90 - yaw.x * .5 + .12 * sin(t * 1.3); rx = -.04 + .06 * ph * idle + g.lose * .4; if (act) { ry = -.22 + yaw.x + .06 * sin(t * 1.3); rx = .06 * ph * idle - .72 * clamp(dip * 1.3 - .3) }
        const round = max(g.cheer, g.beat); if (round > .01) { ry = mix(ry, -.15 + yaw.x, round); rx = mix(rx, g.lose * -.22, round) } } // Jo has to see this
      if (id === 'lulu') { const s = clamp((greetAt - .12) / .85); ry += TAU * s * s * (3 - 2 * s) }   // once round, and the 99 goes by
      if (g.greet > .01) {
        if (id === 'bram') { rx += .16 * g.greet; ry += .22 * g.greet * sin(t * 3.5) }
        else if (id === 'nubbs') rx -= .30 * g.greet
        else if (k) { ry = mix(ry, -.15, g.greet); rx += .10 * g.greet }    // Jo turns round to say hello too
      }
      if (g.hit > .02) ry += g.hit * sin(spin * 9 + k) * .5
      mat(b, null, neck.x + x * .52 - lean.x * .0, neck.y + up - (k ? .10 : 0) * 1 + (twins ? .34 : .22) * g.reach, neck.z + .02 - g.lose * .16 - g.reach * (.46 + .07 * sin(t * 23 + k * 2)), rx, ry, (k ? -1 : 1) * 0 - tilt.x * .42 + .36 * g.beat * g.lose * lineSide + dance * .20 * sin(beat * PI + k) - .24 * after + shake * .04, hf, hs, hf)
      Hm.push(bones[b])
    }
    const ridge = g.yank > .02 || g.reach > .02 || g.pop > .02 || g.hit > .02 ? RIDGE.map(p => [p, .05]) : []
    // A head gives way to the wheel and to the hands on it, and to the tin. Two cherries sit side by side, never in one another.
    for (let turn = 0; turn < 2; turn++) {
      if (!act) for (const m of Hm) { let s = solid(shapes.head, m); for (const [p, r] of [...fists, ...hoop, ...ridge]) if (r > .01 && shove(s, p, r)) { m.elements[12] -= q0.x; m.elements[13] -= q0.y; m.elements[14] -= q0.z; s = solid(shapes.head, m) } }
      if (!twins) continue
      const a = at(Hm[0], 0, A.c[1], 0), b = at(Hm[1], 0, A.c[1], 0), r = edge(solid(shapes.head, Hm[0]), b) + edge(solid(shapes.head, Hm[1]), a) - .02, l = b.sub(a).length()
      if (l < r) { b.y *= .4; b.multiplyScalar((r - l) / 2 / b.length()); for (const [m, s] of [[Hm[0], -1], [Hm[1], 1]]) { m.elements[12] += s * b.x; m.elements[13] += s * b.y; m.elements[14] += s * b.z } }
    }
    for (const [, x, k] of heads) limb(k ? K.neck2 : K.neck, at(torso, x * .5, .42, 0), at(Hm[k], 0, .12, 0), V(0, 0, 1), .1)
    // hat, hair, leaf
    if (twins) {
      const a = at(Hm[0], 0, A.hat, 0), b = at(Hm[1], 0, A.hat, 0), j = V().addVectors(a, b).multiplyScalar(.5); j.y += .62 + hatY.x * .4 + swY.x * .3; j.x += swX.x * .5; j.z += .06 + swZ.x * .45
      mat(B.hat, null, j.x, j.y, j.z, swZ.x * .4, 0, -swX.x)
      a.copy(at(Hm[0], 0, A.hat - .09, 0)); b.copy(at(Hm[1], 0, A.hat - .09, 0)); limb(K.stem, a, j, V(-1, .5, 0), 1.08); limb(K.stem2, b, j, V(1, .5, 0), 1.08)
    } else { const tip = id === 'nubbs' ? g.greet : 0; mat(B.hat, Hm[0], .34 * tip, A.hat + .40 * tip + max(-.04, hatY.x * .5 + .10 * g.jolt), -.06 * tip, hatY.x * .35, 0, hatY.x * .3 - .42 * tip) }
    uniforms.sway.value.set(swX.x, swY.x, swZ.x)
    if (g.back > .4) { uniforms.sway.value.x *= -1; uniforms.sway.value.z *= -1 }

    // eyes
    const lid = clamp(1 - abs(((t + rnd) % 3.6) - 2.7) * 12), wide = .10 * g.pop + .12 * g.boost + .10 * g.air - .12 * g.drift - .1 * g.lose + .22 * (g.jolt + g.yank + g.still + g.alarm + g.shock) - .72 * g.gloat - .10 * g.reach - (id === 'bram' ? .22 : -.10) * g.greet, dizzy = g.hit > .35
    const open = max(.07, 1 + wide - lid * .95), [az, el, rx, ry] = A.eye
    Hm.forEach((m, k) => { for (const [d, e, p, z] of k ? [[-1, B.eye2L, B.pup2L, B.diz2L], [1, B.eye2R, B.pup2R, B.diz2R]] : [[-1, B.eyeL, B.pupL, B.dizL], [1, B.eyeR, B.pupR, B.dizR]]) {
      const q = A.surf(...unit(d * az, el)); mat(e, m, q[0] * .985, q[1], q[2] * .985, -.10 * 0, -d * az * .75, d * -.05, 1, dizzy ? 1.06 : open)
      const lk = k ? 0 : g.steer * .34 * (1 - g.back) + g.drift * g.side * .1 - g.back * (twins ? 0 : g.side) * .46 - (st.look ?? 0) * (st.act === 'sulk' ? g.peek ? .5 : -.35 : .5), u = -.10 * g.lose - (k ? .08 : .02) + .10 * g.air
      mat(p, bones[e], 0, 0, 0, clamp(u, -.35, .35), -lk + d * .13, 0, dizzy ? 0 : rx, dizzy ? 0 : ry, dizzy ? 0 : .11)
      mat(z, bones[e], 0, 0, 0, 0, 0, -spin * 14 * d, dizzy ? rx : 0, dizzy ? ry : 0, dizzy ? .11 : 0) } })
    for (const [b, d] of [[B.browL, -1], [B.browR, 1]]) { const q = A.surf(...unit(d * az, el)), raise = ry + .055 + .10 * min(1.2, g.boost + g.air + g.win * .6 + g.hit + g.jolt + g.yank + g.still + g.alarm + g.shock) - .045 * g.drift - .035 * g.reach, tiltB = { plain:.10, pip:.10, bram:.26, zing:-.16, lulu:.06, nubbs:-.22, mojo:-.1 }[id]
      mat(b, Hm[0], q[0], q[1] + raise * clamp(open, .8, 1.05), q[2] * .96 - .03, 0, -d * az * .8, d * (tiltB + .42 * g.drift + .30 * g.reach - .45 * g.lose - .2 * g.boost + (sulk ? .40 : act === 'wait' ? .22 : 0)), 1) }
    const face = dizzy ? M.wobble : g.shock > .5 || g.still > .5 || g.yank > .4 || g.jolt > .4 ? M.yell : g.greet > .5 && id !== 'nubbs' && id !== 'bram' || g.gloat > .5 ? M.laugh : g.glance > .5 ? M.yell : g.alarm > .5 ? M.wobble : g.hics > .5 ? M.puff : sulk ? M.frown : act === 'wait' ? M.grit : act === 'clap' ? M.smile : act === 'toast' && sin((st.sing ?? 0) * TAU / 1.15) > .1 ? M.yell : act ? M.laugh : g.win > .5 ? M.laugh : g.lose > .5 ? M.frown : g.reach > .5 ? M.grit : g.pop > .1 || g.boost > .5 ? M.yell : g.under > .5 ? M.puff : g.drift > .5 ? M.grit : g.air > .5 ? M.laugh : M.smile
    uniforms.mouth.value.set(face, 0)

    // What nobody may put a hand, an arm or a leg through: the heads and, in a kart, the tin and the seat.
    solids.length = rods.length = shoes.length = 0; const sills = act ? [] : SILLS
    for (const m of Hm) block(shapes.head, m)
    // The hat sits on the head without a size of its own. A brim is thinner than its map can tell, so a sleeve stays a little farther off.
    if (shapes.hat) block(shapes.hat, bones[B.hat], solids[0].thin).room = id === 'nubbs' ? .08 : 0
    if (!act) solids.push(...DECK)
    const walls = solids.slice(), trunk = block(shapes.torso, torso)
    // A leg also keeps clear of the hands on the wheel, of where the arms were a frame ago, and above the wings.
    const knees = walls.slice(), sleeves = act ? [] : arms.filter(Boolean)
    for (const [p, r] of fists) if (r > .03) knees.push({ mid:p, span:r })
    const sails = act || !st.flap ? [] : [-1, 1].map(d => ({ sail:{ d, c:cos(st.flap), s:sin(st.flap), long:max(.02, clamp((st.air ?? 0) * 2.7)) } })); knees.push(...sails)

    // legs over the side of the can, shoes keeping time
    const ring = act ? null : rod(hoop.map(h => h[0]), .062, true), below = [...sills, ...sleeves, ...ring && max(g.rope, g.yank) > .05 ? [ring] : []]
    for (const [d, foot, curve] of [[-1, B.footL, K.legL], [1, B.footR, K.legR]]) {
      const hip = act && !seated ? at(torso, d * (twins ? .46 : .28), .05, 0) : V(d * (twins ? .46 : .32), .31 + up0, twins ? -.20 : -.10), tap = max(0, cos(beat * PI + (d > 0 ? 0 : PI))) ** 2, f = V(d * 1.38, .0, .08), into = lean.x * d
      let rx = -.34 * tap * idle * 1.4, ry = -d * .30, rz = 0, w
      f.y += .07 * tap * idle + (act ? 0 : .07 * abs(g.steer)); f.x += max(0, -into) * .16; f.y += max(0, -into) * .22
      const go = (k, x, y, z, a, b, c) => { f.lerp(P.set(d * x, y, z), k); rx = mix(rx, a, k); ry = mix(ry, d * b, k); rz = mix(rz, d * c, k) }
      if ((w = g.drift) > .01 && d === -g.side) go(w, 1.55, .42 + .06 * sin(t * 30), -.10, .25, -.7, -.5)
      if ((w = clamp(pull.x)) > .01) go(w, 1.06 + .05 * sin(t * 19), 1.20 + .10 * sin(t * 31 + d * 1.4), 1.25, 2.55 + .25 * sin(t * 31 + d), -.15, 0)
      if ((w = g.air * (1 - g.boost * .4)) > .01) { const a = t * 17 + (d > 0 ? PI : 0); go(w, 1.26, .78 + .20 * sin(a), -.02 + .38 * cos(a), .5 * cos(a), -.1, 0) } // he runs on his own wings
      if ((w = g.under * (1 - g.boost) * (1 - g.speed * .2)) > .01) { const a = t * 5; go(w * .85, 1.35 + .16 * sin(a) + (d === -g.side ? .20 * g.drift : 0), .16 + .12 * cos(a), .25 + .25 * sin(a), .9 + .5 * sin(a), -.7, 0) }
      if ((w = g.jolt * (1 - g.yank)) > .01) go(w, 1.62, .52, -.12, .7, -.8, -.6)
      if ((w = g.gloat) > .01) go(w, 1.36, .10 + .30 * max(0, sin(t * 12 + (d > 0 ? PI : 0))), -.10, -.3, -.5, 0)
      if ((w = g.rope * (1 - g.gloat)) > .01) go(w, 1.08, .66, -.80, .75, -.2, 0)
      if ((w = g.yank) > .01) go(w, 1.50 + .10 * sin(t * 27 + d), .92 + .14 * sin(t * 31 + d * 1.4), -.95, 1.1, -.5, -.3)
      if ((w = g.still) > .01) go(w, 1.58, .62, -.18, .8, -.9, -.5)
      if ((w = g.hit) > .01) go(w, 1.55 + .1 * sin(spin * 31), .75 + .22 * sin(spin * 28 + d), -.30, 1.0, -.9, -.8)
      if ((w = g.win) > .01) { const k = max(0, sin(beat * PI + (d > 0 ? 0 : PI))); go(w, 1.36 + .12 * k, .0 + .95 * k, -.06 - .10 * k, .75 * k, -.25, -.2 * k) }
      if ((w = g.lose) > .01) go(w, 1.40, -.10, .06, -.35, -.45, 0)
      if (act) {
        const lift = act === 'lift' || act === 'bow' ? .20 * tap * (1 - clamp(dip * 2)) : act === 'wave' ? .08 * tap : act === 'toast' ? .13 * max(0, d * sway) : 0
        ry = -d * .32; rz = 0; f.set(d * (twins ? .50 : .38), .30 + lift, -.02); rx = -lift * 1.2
        if (act === 'bow' && d < 0) { f.z += .42 * clamp(dip); rx -= .5 * clamp(dip); f.y += .06 * clamp(dip) }
        if (act === 'wait' && d > 0) rx = .42 * max(0, sin(t * 11))
        if (seated) { f.set(d * .74, .36, -1.02); rx = 1.12 + .08 * sin(t * 1.7 + d); ry = -d * (.42 + .16 * sin(t * 2.3)) }
      }
      // A shoe is two balls for this, the heel and the toe, the way it points.
      Q2.setFromEuler(E.set(rx, ry, rz, 'YXZ')); m0.set(0, -.13, -.01).applyQuaternion(Q2); m1.set(0, -.13, -.25).applyQuaternion(Q2); const over = !act && abs(rx) > 1 ? ankles.set(0, .06, .02).applyQuaternion(Q2) : null // upside down, the ankle is what hangs lowest
      // The wing unfolds right through a shoe. It has to be on its way over it before the tip comes, two or three frames after the kart left the ground.
      if (sails.length) { const { c, s } = sails[0].sail; f.y = max(f.y, (max(0, d * f.x - .55) * s + .40) / c) }
      start(d < 0 ? 2 : 3, f, 20, elapsed)
      const step = steps[d < 0 ? 0 : 1], kick = (r, turns, all) => { for (let turn = 0; turn < turns; turn++) { let moved = false; for (const w of knees) if (all || !w.sail) for (const part of [m0, m1]) if (shove(w, place.addVectors(f, part), r + (w === DECK[0] ? .09 * g.press * g.press : 0))) { f.add(q0); moved = true } if (over) for (const w of walls) if (shove(w, place.addVectors(f, over), .13)) { f.add(q0); moved = true } if (!moved) return true } }
      // The end of a wing sweeps past a foot in three frames when it folds. That may graze the shoe, but it must not kick it, so only what is deep in it moves at once.
      mid.copy(f); const out = kick(.26, 3, true); step.lerp(f.sub(mid), ease); if (!out || step.distanceTo(f) > SLACK) { f.addVectors(mid, step); kick(.26 - SLACK, 3) } else f.addVectors(mid, step)
      kick(.19, 1, true); land(d < 0 ? 2 : 3, f, elapsed)
      mat(foot, null, f.x, f.y, f.z, rx, ry, rz, 1.06); shoes.push(rod([at(bones[foot], 0, -.09, .02), at(bones[foot], 0, -.10, -.26)], .24))
      const ankle = at(bones[foot], 0, .06, .02), fly = act ? 0 : clamp(g.air), low = act ? 0 : clamp(max(g.rope, 2 * g.yank * (1 - max(g.freeL, g.freeR) * g.yank))) * (1 - fly); limb(curve, hip, ankle, act && !seated ? V(d, .1, -.5) : V(d * .45 * (1 - fly), 1 - .9 * low, .35 * fly), act ? seated ? 1.16 : .96 : min(twins ? 1.24 : 1.32, .12 * (1 - fly) + (1.12 - .07 * fly) * hip.distanceTo(ankle)), .06 * sin(t * 4 + d) * g.under + .05 * sin(t * 31) * pull.x)
      skirt(curve, .115, knees, below); rods.push(rod(along(curve), .112))
    }

    // gloves, arms
    const sh = d => { const p = at(torso, d * (twins ? .52 : id === 'nubbs' ? .22 : .27), .47, twins ? .10 : 0); if (!act) { p.y = max(p.y, .60 + .22 * clamp((p.z - .4) / .6)); for (let i = 0; i < Hm.length; i++) if (shove(solids[i], p, .07)) p.add(q0) } return p }
    if (ring) shoes.push(ring)
    const canUp = g.drift * (1 - g.hit) * (1 - g.win) * (1 - g.lose)
    for (const [d, grip, openB, curve, w] of [[-1, B.gripL, B.openL, K.armL, g.freeL], [1, B.gripR, B.openR, K.armR, g.freeR]]) {
      const a = sh(d), on = onRim(d), free = V(d * 1.05, 1.15, -.10), ph = beat * PI + (d > 0 ? PI / 2 : 0)
      const cupped = (drink || thrown) && d === cupHand && !act, holding = cupped || !bigDrinks && canUp > .3 && d === -g.side || act === 'toast' && d > 0
      // A palm that lies on something: aim inside of it, and the hand comes to rest on the outside.
      const mine = walls[twins && d > 0 ? 1 : 0]
      let fingers, palm, flat, brim, b0 = 0
      const lay = (solid, x, y, z, along) => { flat = solid; free.copy(at(solid.m, x, y, z)); fingers = along }, put = (x, y, z) => { flat = undefined; free.set(x, y, z) }
      if (g.win > .4) free.set(d * ((twins ? 1.42 : 1.06) + .12 * cos(ph * 2)), 1.75 + .42 * sin(ph * 2), -.15 + .1 * cos(ph))
      else if (g.lose > .4) free.set(d * (1.44 + .7 * (1 - g.lose)), .26 + .9 * (1 - g.lose) + .04 * sin(t * 2 + d) + (d === -g.side ? .55 * g.drift : 0), .40)
      else if (g.hit > .3) free.set(d * ((twins ? 1.6 : 1.25) + .1 * sin(spin * 30)), 1.35 + .35 * sin(spin * 26 + d), -.1 + .3 * cos(spin * 20))
      else if (g.back > .5) free.set(d * .92, .92 + .55 * clamp(pull.x), .62)
      else if (g.air > .5) if (id === 'bram') lay(walls[1], .42, .55, -.10, V(-.45, 1, .1)); else if (id === 'nubbs') lay(walls[1], .46, .40, .02, V(-.85, .1, -.3)); else lay(mine, d * (twins ? .3 : .45) * (twins && d > 0 ? -1 : 1), A.c[1] + .36, .12, V(-d * .35, 1, -.2))
      if (!act && w > .3) {
        if (g.greet > .3) {
          if (id === 'nubbs') { flat = undefined; free.copy(at(bones[B.hat], .82, -.06, -.10)); fingers = V(-.55, .8, 0); brim = true }
          else if (id === 'bram') lay(walls[1], .50, .30 + .34 * sin(t * 7), -.10, V(-.45, 1, .1))
          else if (id === 'zing') { const out = clamp((greetAt - .95) / .16); flat = undefined; free.copy(at(Hm[0], .66, .80, -.50)).lerp(P.set(1.55, 1.78, -.55), out); fingers = V(mix(-.95, .7, out), mix(.35, .8, out), 0) }
          else if (id === 'lulu') { put(d * 1.42, 1.18 + .10 * sin(t * 16 + d), -.30); fingers = V(d, .55, -.1) }
          else put((d > 0 ? 1.30 : -1.30) + .24 * sin(t * 12), 1.70 + .06 * sin(t * 24), -.28), fingers = V(.5 * sin(t * 12 - .5), 1, 0)
        }
        else if (g.shock > .4) { const q = unit(d * .80, -.42); lay(mine, q[0] * .4, A.c[1] + q[1] * .4, q[2] * .4, V(d * .15, 1, 0)) }
        else if (g.still > .4) { put(d * 1.24, 1.92 + .10 * d, -.12); fingers = V(d * .5, 1, 0) }
        else if (g.hit > .3) { /* as for a knock */ }
        else if (g.yank > .8) { put(d * (1.78 + .08 * sin(t * 29 + d)), 1.62 + .16 * sin(t * 33 + d * 1.7), -.62); fingers = V(d * .7, .5, -.75) } // left behind by the rest
        else if (g.rope > .5 && d === g.hand) { put(d * .92, 1.62, -.16); fingers = V(d * .15, .9, -.55) }
        else if (g.gloat > .5 && d === -g.side) { put(d * (twins ? 1.44 : 1.16), .86 + .32 * abs(sin(t * 12)) + .62 * g.air, .06); fingers = V(d * .3, -.4, -1); palm = V(0, 1, 0) }
        else if (g.gloat > .5) { put(d * ((twins ? 1.44 : 1.22) + .06 * sin(t * 24)), 1.74 + .10 * sin(t * 24), .10); fingers = V(d * .9, .8, .3) }
        else if (g.hics > .5 && g.rope < .5 && d > 0) { // a hand over the mouth, thrown off by every jolt, and Jo's by a boost
          if (g.jolt < .5 && !(twins && g.boost > .5)) { const q = unit(.12, -.34); lay(mine, q[0] * .4, A.c[1] + q[1] * .4, q[2] * .4, V(-1, -.12, 0)) } else { put(id === 'bram' || twins ? 1.70 : 1.38, 1.50, -.20); fingers = V(.8, .7, 0) } }
      }
      if (act) {
        const s = sin(ph * 2)
        if (act === 'clap') { free.set(d * (.15 + .17 * (1 + cos(beat * TAU))), up0 + .74, -.84); fingers = V(-d * .12, .75, -.65); palm = V(d, 0, 0) }
        else if (sulk) { const q = unit(d * .85, -.45); lay(mine, q[0] * .4, A.c[1] + q[1] * .4, q[2] * .4, V(d * .15, 1, 0)) }
        else if (act === 'wait' || act === 'wave' && d < 0) lay(trunk, d * .30, .36, -.04, V(-d * .15, -.25, -1))
        else if (act === 'wave') { free.set(1.16 + .26 * sin(t * 8), up0 + 1.72, -.18); fingers = V(.55 * sin(t * 8 - .5), 1, 0) }
        else if (act === 'toast') { // the can goes up to everybody, the other arm out to the neighbour
          if (d > 0) free.set((id === 'bram' || id === 'nubbs' ? 1.34 : 1.18) + .30 * sway, up0 + 2.26 - .12 * abs(sway), -.20)
          else { free.set(-1.30 + .16 * sway, up0 + .98 + .34 * sway, -.24); fingers = V(-1, .35 + .4 * sway, -.1) } }
        else if (act === 'lift' && d > 0) { free.set(1.22, up0 + 1.42 + .10 * abs(hop), -.20); fingers = V(.5, .85, 0) }
        else free.set(d * (1.10 + .10 * cos(ph * 2)), up0 + 1.62 + .30 * s, -.22)
        if (act === 'bow') { // one hand on the heart, the other flung out behind
          const b = b0 = clamp(d > 0 ? scoop.x : dip), wave = V(d * .45 + .35 * s, 1, -.1)
          if (d < 0) { free.lerp(at(torso, -1.20, .62, .25), b); free.x -= (twins ? .8 : .45) * bell(b); free.z -= .35 * bell(b) }
          else free.multiplyScalar((1 - b) ** 2).addScaledVector(P.set(twins ? 2.3 : 1.75, up0 + .70, -.95), 2 * b * (1 - b)).addScaledVector(at(torso, .02, .16, -.16), b * b) // a wide sweep, under the chin
          fingers = wave.lerp(d > 0 ? V(-1, .15, 0) : V(-.9, .5, .4), b); if (d > 0 && b > .8) flat = trunk
        }
      }
      // The hand holds the drink and nothing else. Without one, the arm of a drift is thrown out for balance.
      if (cupped) {
        const k = thrown ? 1 - thrown / .26 : 0, up = g.gloat * .30 * abs(sin(t * 12)) + g.air * .38 + g.hit * .3 + .035 * sin(t * 5.2) * (1 - g.speed * .4)
        if (g.hit < .3 && g.yank < .8 && g.still < .4 || thrown) free.set(d * ((twins ? 1.70 : id === 'bram' ? 1.60 : 1.46) + .06 * g.speed * sin(t * 2.6)), (twins ? 1.30 : 1.40) + .14 * g.drift + up, .06)
        else free.x += d * .35 // clear of a head that spins
        if (thrown) { free.y += .75 * bell(k * .9 + .1); free.z += .35 - 1.5 * k }
        flat = brim = undefined
      } else if (bigDrinks && canUp > .3 && d === -g.side && w > .05) { free.set(d * (1.48 + .03 * shake), 1.70 + .10 * sin(t * 11), .10); fingers = V(d * .75, .75, .1); flat = brim = undefined }
      else if (holding && act !== 'toast') put(d * ((twins ? 1.56 : 1.36) + .05 * shake), 1.98 + .20 * sin(t * 34) * (.4 + g.press), .34 + .10 * cos(t * 34))
      free.x += lean.x * .15
      // From one act to the next a hand travels from where it was seen, which is outside of everything. What is left of the way fades out.
      const trip = trips[d < 0 ? 0 : 1], kind = act === 'bow' ? act : flat || brim ? 1 : act ? act : [g.win > .4, g.lose > .4, g.shock > .4, g.still > .4, g.hit > .3, g.yank > .8, g.rope > .5, g.gloat > .5, g.hics > .5, g.jolt > .5, g.greet > .3, g.back > .5, g.air > .5, holding || bigDrinks && canUp > .3].findIndex(Boolean)
      if (w < .05) trip.left.set(0, 0, 0); else if (kind !== trip.kind || trip.aim.distanceTo(free) > .4) { trip.left.copy(trip.was).sub(on).multiplyScalar(1 / max(w, .25)).add(on).sub(free); trip.out.set(0, 0, 0) }
      trip.kind = kind; trip.aim.copy(free); trip.left.multiplyScalar(exp(-elapsed * 16)); free.add(trip.left)
      const h = V().lerpVectors(on, free, clamp(w)), arc = (.175 + .35 * g.lose) * bell(w); h.y += arc; h.x += jx
      const fist = w < .5 || holding, long = twins ? 1.0 : id === 'nubbs' ? 1.32 : 1.18
      const y = fist ? null : fingers ? fingers.normalize().clone() : g.lose > .4 ? V(d * .25, -1, .05).normalize() : g.back > .5 ? V(d * .25, .25, 1).normalize() : V(d * .45 + .35 * sin(ph * 2), 1, -.1).normalize()
      if (y && !flat && trip.way) { P.copy(trip.way).negate().lerp(y, ease); if (P.lengthSq() > .05) y.copy(P).normalize() }
      // A resting palm faces out from the middle of a head, or from the axis of the body. The fingertips
      // lie against it, so that the cuff stands clear.
      const z = palm ?? V(0, 0, 1), settle = () => { if (!flat || !y) return
        const q = place.copy(h).applyMatrix4(flat.inv); q.y = flat === trunk ? 0 : (q.y - flat.map.centre[1]) * flat.map.squat; linear(flat.m, z.copy(q)).normalize()
        y.copy(fingers).addScaledVector(z, -fingers.dot(z)).normalize().addScaledVector(z, -.30).normalize(); across?.crossVectors(y, z).normalize() }
      // Out of everything that is in the way: the palm first, then the fingers, or the fist and what it holds.
      let clear, across, open, held = false, firm = min(1, w * 5) // a hand on the wheel stays there
      const behind = paces[d < 0 ? 0 : 1].v >= 0 && paces[d < 0 ? 0 : 1].at.distanceTo(h) > .1
      const from = V().copy(h), standing = V(d * .16 + lean.x * .20 + g.drift * (.03 + .06 * g.press) * sin(t * 46), 1, .06 + .10 * g.speed).normalize(), wide = cupped ? V(1, 0, d * .22).addScaledVector(standing, -standing.x - standing.z * d * .22).normalize() : null
      // How a fist is turned. Round the wheel it follows the rim, round a can the arm comes in along its local +Z, and on the way from one to the other it turns.
      const wrist = m => {
        if (w > .02) {
          const z = V().subVectors(a, h).normalize(), y = cupped ? V().copy(standing) : V(1, .35 * d, .12); y.addScaledVector(z, -y.dot(z)).normalize(); m.makeBasis(V().crossVectors(y, z), y, z)
          if (w < .5) { const k = 2 * w; m.makeRotationFromQuaternion(Q.setFromRotationMatrix(gripAt(grab, d, h)).slerp(Q2.setFromRotationMatrix(m), k * k * (3 - 2 * k))) }
          // The sleeve leads on from where it was in the last frame, also when an open hand becomes a fist.
          if (trip.way) { const x = V(), y = V(), z = V(); m.extractBasis(x, y, z); P.copy(z).lerp(trip.way, 1 - ease); if (P.lengthSq() > .05) { z.copy(P).normalize(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < .01) y.crossVectors(z, x); y.normalize(); m.makeBasis(x.crossVectors(y, z), y, z) } }
        } else gripAt(m, d, h)
        return m }
      if ((w > .02 || behind) && !brim) {
        across = y ? V().crossVectors(y, palm ?? V(0, 0, 1)).normalize() : null; const sleeve = V()
        let most = 0; const push = (up, r, side = 0) => { let moved = false; const spot = () => { place.copy(h); if (up) place.addScaledVector(fist ? sleeve : y, up); if (side) place.addScaledVector(across, side); return place }
          for (const s of solids) if (shove(s, spot(), r)) { most = max(most, q0.lengthSq()); h.addScaledVector(q0, firm); moved = true }
          // The drink on the fist gives way sideways, as far as it takes to come out from under a brim too.
          if (cupped && !thrown) for (const [x, up] of SIGN) for (const s of [...solids, ...shoes]) { const low = s.points && !s.rim && up < .5; if ((s.points ? dodge : shove)(s, place.copy(h).addScaledVector(standing, low ? .22 : up).addScaledVector(wide, x), low ? .24 : .35)) { // a shoe may come at it from below
            const n = q0.length(), away = Math.hypot(q0.x, q0.z), k = firm; if (s.points) h.addScaledVector(q0, k); else if (away > .4 * n) { h.x += q0.x * k * (n / away) ** 2; h.z += q0.z * k * (n / away) ** 2 } else h.x += d * n * k; moved = true } }
          for (const s of [...rods, ...shoes]) if ((!s.rim || held || flat && g.hics > .5) && dodge(s, spot(), r)) { most = max(most, q0.lengthSq()); h.addScaledVector(q0, firm); moved = true }
          return moved }
        clear = (less, turns, last) => { let least = 1e9; for (let turn = 0; turn < turns; turn++) { most = 0; if (last) t2.copy(h); if (fist) sleeve.setFromMatrixColumn(wrist(turned), 2); else settle(); if (!(fist ? push(0, (cupped ? .27 : holding ? .27 + .12 * g.press : .20) - less) | push(.19, .22 - less) : flat ? push(0, .105 - less) | push(-.17, .19 - less) | push(.34, .07 - less) | push(.16, .08 - less, -.22) | push(.16, .08 - less, .22) : push(.04, .17 - less) | push(.32, .13 - less) | push(-.17, .21 - less) | push(.15, .08 - less, -d * .24) | push(.32, .09 - less, d * .12))) return true; if (last) { if (most < 4e-4) return true; if (most < least) { least = most; t3.copy(t2) } } } if (last) h.copy(t3) }
        open = clear(0, 5)
      }
      trip.out.lerp(from.subVectors(h, from), w > .02 ? ease : 1); h.sub(from).add(trip.out)
      // Where it wants to go may lie behind a head. Held back to its pace, it slides round it.
      if (act ? start(d < 0 ? 0 : 1, h, 34, elapsed) : swing(d < 0 ? 0 : 1, h, 34, elapsed, d)) { held = true; firm = 1; clear?.(flat ? 0 : SLACK, 8, true) } else if (!open || from.distanceTo(trip.out) > SLACK) clear?.(flat ? 0 : SLACK, 8, true); land(d < 0 ? 0 : 1, h, elapsed); trip.was.copy(h); trip.was.y -= arc
      const dir = h.clone().sub(a).normalize(), bulge = V(d * 1.0, w > .5 ? -.25 : -.42, w > .5 ? .25 : .42)
      if (cupped) bulge.set(d, .12, .3)
      if (g.lose > .4) bulge.set(d, .9, 0); else if (flat && !act && g.hics > .5) bulge.set(d, .8, .1); else if (flat && !act && id === 'nubbs' && g.air > .5) bulge.set(d, .25, .1)
      if (g.boost > .3 && w < .5) bulge.set(d * .5, .15, .6); else if (w < .5 && !act) bulge.y += .85 * max(g.air, g.yank)
      if (g.gloat > .5 && g.yank > .2) bulge.set(d, .3, .1)
      let cuff
      if (fist) {
        wrist(bones[grip]).setPosition(h); cuff = at(bones[grip], 0, 0, .27); trip.way = V().setFromMatrixColumn(bones[grip], 2)
        mat(openB, null, 0, 0, 0, 0, 0, 0, 0)
      } else {
        settle(); z.addScaledVector(y, -y.dot(z)).normalize(); const x = y.clone().cross(z); bones[openB].makeBasis(x, y, z).setPosition(h); cuff = at(bones[openB], 0, -.19, 0); trip.way = y.clone().negate()
        mat(grip, null, 0, 0, 0, 0, 0, 0, 0)
      }
      if (cupped) { // it stands in the fist with a face to the back, whichever way the fingers point
        const z = V(-d * .22, 0, 1), q = 1.12 * pour.x * (thrown ? clamp(thrown / .10) : 1) * (1 + .06 * g.press * sin(t * 60)); z.addScaledVector(standing, -z.dot(standing)).normalize()
        bones[B.drink].makeBasis(V().crossVectors(standing, z), standing, z).setPosition(h); bones[B.drink].multiply(tmp.makeScale(q, q, q))
      } else if (d === -1) { if (holding) bones[B.can].copy(bones[grip]); else if (g.side > 0) bones[B.can].makeScale(0, 0, 0) } else { if (holding) bones[B.can].copy(bones[grip]); else if (g.side < 0) bones[B.can].makeScale(0, 0, 0) }
      if (holding && !cupped) { const k = 1 + .55 * g.press + .05 * sin(t * 60) * g.press; bones[B.can].multiply(tmp.makeScale(k, 1 + .25 * g.press, k)) }
      limb(curve, a, cuff, bulge, min(long, .30 + 1.25 * a.distanceTo(cuff)), .05 * sin(t * 5 + d) * g.under + .03 * shake)
      skirt(curve, .10, [...solids, ...sails], [...rods, ...shoes], trunk)
      const sleeve = rod(along(curve), .10); arms[d < 0 ? 0 : 1] = sleeve; rods.push(sleeve)
    }
    if (!cup.length || act || !(drink || thrown)) bones[B.drink].makeScale(0, 0, 0)
    if ((canUp <= .3 || bigDrinks) && act !== 'toast') bones[B.can].makeScale(0, 0, 0)
    for (const c of cup) c.visible = !act && !!(drink || thrown) && pour.x > .01
    if (act) bones[B.wheel].makeScale(0, 0, 0)

    // the peel, or the hat ribbon
    if (id === 'pip') { const a = at(torso, .05, .55, .24), l = .55 + .55 * g.speed + .35 * g.boost, b = V(a.x + .35 * swX.x * 2 + .10 * sin(t * 6), a.y - .28 + .42 * back.x + .18 * g.under + .06 * sin(t * 9) - .1 * g.lose, a.z + l); limb(K.tail, a, b, V(0, 1, .2), l * 1.04, .16 * sin(t * 8.5) * (.3 + back.x), 1.15) }
    if (id === 'nubbs') { const a = at(bones[B.hat], .0, .06, g.back > .5 ? -.50 : .50), l = .42 + .22 * g.speed + .1 * g.boost, b = V(a.x + swX.x * 1.2 + .06 * sin(t * 7), a.y - .30 + .26 * back.x + .04 * sin(t * 11), a.z + l * (.45 + .55 * back.x)); limb(K.tail, a, b, V(0, 1, 0), l * 1.1, .09 * sin(t * 10) * (.3 + back.x)); const o = K.tail * 4; bend[K.tail].x = 1; bend[K.tail].y = 0; bend[K.tail].z = 0 }
    const top = at(Hm[0], 0, A.hat - .02, 0), sk = g.hit > .05 ? g.hit : 0
    const pulse = g.alarm > .02 ? g.alarm * (1 - g.still) * (.92 + .16 * abs(sin(t * 12))) * (twins ? 1.16 : 1) : 0, heart = at(Hm[0], 0, A.c[1] + .06, 0)
    mat(B.alarm, null, twins ? 0 : heart.x, heart.y, heart.z, 0, 0, .05 * sin(t * 31), pulse)
    mat(B.stars, null, twins ? 0 : top.x, top.y + .10, top.z, .12, spin * 6.5, .10, sk)
  }

  const api = { group, uniforms, tall:c.tall ?? 0, face:bones[B.head], hand:bones[B.openR],
    update(st = {}, dt = 1 / 60) {
      // Stopped in time: a tenth of a second to take fright, then not a line moves.
      stopped = st.still ? stopped + dt : 0; uniforms.sepia.value = clamp(stopped / .07); uniforms.flash.value = st.still ? clamp(1.25 - stopped / .11) : 0
      if (stopped > .15 && !first) { if (drink && !st.drink || thrown && !st.used) empty(); return }
      uniforms.time.value += dt; held += dt
      const n = min(24, max(1, Math.ceil(held * 90))); for (let i = 0; i < n; i++) simulate(st, held / n)
      held = 0; uniforms.boil.value = floor(t * 8); uniforms.under.value = g.under
      pose(st)
    },
    // The drink that shows in the hand, 0 for none.
    get holds() { return cup.length && cup[0].visible ? served : 0 },
    settle(st, seconds = .6) { for (let i = 0; i < seconds * 60; i++) api.update(st, 1 / 60) },
    // Yesterday's run, in yesterday's soda: see-through, one colour, same acting.
    // Head and hat turn to tinted glass, 0..1, and keep their ink line. The paint goes first and hides
    // the inside of the line. For one camera: set it before each view.
    veil(v) { uniforms.veil.value = v; for (const m of meshes) m.material.transparent = v > .01 },
    haunt() { uniforms.ghost.value = 1; for (const m of meshes) m.material.transparent = true; return [...meshes, ...cup] } }
  api.settle({ mode:'idle' }, .2)
  return api
}

// Head and hat alone, facing -Z, centred on the origin and fitted into a box two units wide.
function bust(index) {
  const d = make(index), { bones, curves, bend } = d.uniforms, keep = [B.head, B.hat, B.eyeL, B.eyeR, B.pupL, B.pupR, B.browL, B.browR, B.head2, B.eye2L, B.eye2R, B.pup2L, B.pup2R]
  d.settle({ mode:'idle' })
  bones.value.forEach((m, i) => { if (!keep.includes(i)) m.makeScale(0, 0, 0) })
  bend.value.forEach((v, k) => { if (k !== K.stem && k !== K.stem2) { v.w = 0; for (let i = 0; i < 4; i++) curves.value[k * 4 + i].set(0, 1.5, 0) } })
  const geo = d.group.children[0].geometry.attributes, box = new T.Box3(), p = new T.Vector3()
  for (let i = 0; i < geo.position.count; i++) if (keep.includes(geo.rig.getX(i))) box.expandByPoint(p.fromBufferAttribute(geo.position, i).applyMatrix4(bones.value[geo.rig.getX(i)]))
  const size = box.getSize(new T.Vector3()), g = new T.Group(), s = 2 / max(size.x, size.y); box.getCenter(p)
  d.group.scale.setScalar(s); d.group.position.set(-p.x * s, -p.y * s, 0); g.add(d.group)
  return g
}

return { make, bust, lamp }
})()
