// Puts the cartoon drivers into the prototype. The game itself is unchanged: this only answers
// two questions, "who sits in the seat" and "what is he doing".
if (LOOK !== 'today') {
  const names = ['pip', 'bram', 'zing', 'lulu', 'nubbs', 'mojo'], EXTRA = new URLSearchParams(location.search)
  driver = function (parent, id, fat) {
    const seat = group(parent, 0, .96, .08), toon = CARTOONS.makeDriver(THREE, names[id], { look:LOOK, env:env.texture, bounce:roster[id].paint, ...(EXTRA.has('twos') ? { twos:+EXTRA.get('twos') } : {}) })
    seat.add(toon.group); parent.userData.toon = toon
    // Handles the prototype still turns; empty here.
    const head = group(parent)
    for (const [n, p] of [['eyes', head], ['leaf', head], ['grip', parent], ['wave', parent]]) group(p).name = n
    return head
  }
  // In ink and paint the kart gets the same pen line as its driver: one extra draw, chrome untouched.
  if (LOOK === 'ink' && EXTRA.get('kartline') !== '0') {
    const plain = buildKart
    buildKart = function (id, fat) {
      const k = plain(id, fat), can = k.body.children[0], pos = [], nor = [], idx = []
      for (const m of can.children) {
        if (m.material.map) continue
        const g = distanceMesh.get(m.geometry) ?? m.geometry, base = pos.length / 3
        pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + base)
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
      const size = new THREE.Vector4(), pen = new THREE.ShaderMaterial({ side:THREE.BackSide, uniforms:{ h:{ value:900 } },
        vertexShader:`uniform float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float px=-p.z*2./(projectionMatrix[1][1]*h);p.xyz+=normalize(normalMatrix*normal)*clamp(.026,1.1*px,6.*px);p.z-=.012;gl_Position=projectionMatrix*p;}`,
        fragmentShader:`void main(){gl_FragColor=vec4(.011,.005,.016,1.);\n#include <colorspace_fragment>\n}` })
      const line = mesh(can, g, pen); line.onBeforeRender = r => { r.getCurrentViewport(size); pen.uniforms.h.value = size.w; pen.uniformsNeedUpdate = true }
      k.line = line
      return k
    }
  }
}
function driverState(p) {
  const title = state === 'title' || state === 'help' && _helpFrom !== 'paused', done = state === 'won' || state === 'over', y = p.obj.position.y
  return p.act ?? { mode:title ? 'idle' : done ? (state === 'won' ? 'win' : 'lose') : p.finish ? (rankOf(p) < 3 ? 'win' : 'lose') : 'race',
    speed:clamp(p.v / 58), steer:p.turn, drift:p.drift, pressure:p.pressure, boost:p.boost > 0 || p.jet > 0 || p.surf > 0, pop:p.kick / .33,
    hit:p.spin > 0 ? max(.01, 1 - p.spin / .68) : 0, air:sin(p.air / 1.12 * PI), under:clamp((-y - 1.5) / 3), back:lookingBack(p), bump:p.bump / .33 }
}
if (LOOK !== 'today') {
  const plainDraw = drawCar
  drawCar = function (p, dt, ...rest) { plainDraw(p, dt, ...rest); p.kart.toon?.update(driverState(p), dt) }
  teamPhoto = function () {
    const S = 160, n = fleet.length, scene2 = new THREE.Scene(), lens = new THREE.PerspectiveCamera(20, 1, .1, 30), target = new THREE.WebGLRenderTarget(S * n, S, { samples:4 })
    target.texture.colorSpace = THREE.SRGBColorSpace; target.scissorTest = true
    const px = new Uint8Array(S * S * n * 4), before = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0)
    fleet.forEach(([k], i) => { const g = k.toon.group, seat = g.parent; scene2.add(g); k.toon.settle({ mode:'idle' }, .7); lens.position.set(-1.9, 2.3, -7.6); lens.lookAt(0, i === 1 || i === 2 ? 1.85 : 1.62, 0)
      target.scissor.set(i * S, 0, S, S); target.viewport.copy(target.scissor); renderer.setRenderTarget(target); renderer.render(scene2, lens); seat.add(g) })
    renderer.setRenderTarget(before); renderer.setClearColor(clear, alpha); renderer.readRenderTargetPixels(target, 0, 0, S * n, S, px)
    for (let i = 0; i < n; i++) { const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = S; const d = x.createImageData(S, S); for (let y = 0; y < S; y++) { const j = ((S - y - 1) * n + i) * S * 4; d.data.set(px.subarray(j, j + S * 4), y * S * 4) } x.putImageData(d, 0, 0); portraits.push('<img src="' + cv.toDataURL() + '" alt="' + roster[i].name + '">') }
    target.dispose()
  }
}
