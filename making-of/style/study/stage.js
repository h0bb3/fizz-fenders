// The photographer. Only wakes for ?stage=1: stops the loop, hides the menus, poses six karts.
if (new URLSearchParams(location.search).has('stage')) ready.then(() => {
  renderer.setAnimationLoop(null)
  for (const el of document.body.children) if (el !== renderer.domElement && el.tagName !== 'SCRIPT') el.style.display = 'none'
  state = 'playing'; countdown = 0
  const cast = fleet.map((f, i) => { const c = i < 4 ? cars[i] : (() => { const obj = group(scene); shadow(obj, 0, .053, 0, 4.52, 5.25); return { obj, aura:obj.add(cars[0].aura.clone()).children.at(-1), wave:obj.add(cars[0].wave.clone()).children.at(-1), guardBubble:obj.add(cars[0].guardBubble.clone()).children.at(-1) } })()
    return c })
  const zero = { finish:0, v:0, vx:0, turn:0, drift:0, pressure:0, scrape:0, side:0, braking:false, kick:0, boost:0, spin:0, surf:0, hop:0, air:0, land:0, bump:0, slide:0, pulse:0, jet:0, guard:0, deflect:0, meters:0, anim:0, camX:0, fov:58, trail:0 }
  cast.forEach((p, i) => { const h = i % 2; if (i < 4 && p.kart) p.obj.remove(p.kart.rig); Object.assign(p, structuredClone(zero), { i, id:i, fat:!!h }); p.kart = fleet[i][h]; p.obj.add(p.kart.rig); p.obj.visible = false })
  window.gpu = renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  const lens = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .08, 620)
  renderer.info.autoReset = false
  window.stage = {
    cast, diveIn, diveOut, jumpS, lengthM, lens,
    set(i, o) { Object.assign(cast[i], o); cast[i].obj.visible = true },
    hide() { for (const p of cast) p.obj.visible = false; for (const d of drinks) d.base.visible = false; for (const g of tabs) g.visible = false; wakes.length = pool.length = 0; ribbonsOff() },
    step(dt, n = 1) { for (let k = 0; k < n; k++) { clock += dt; reefAnimation(); sea.material.uniforms.time.value = clock; for (const p of cast) if (p.obj.visible) { p.s += p.v * dt; p.meters += p.v * dt; drawCar(p, dt, p.idle) } particles(dt) } },
    chase(i, view = 1) { const p = cast[i], w = innerWidth, h = innerHeight; views = view; lens.view && lens.clearViewOffset(); lens.aspect = w / h; p.camX = p.x; moveCamera(lens, p, .2, false) },
    look(i, { back = -6, side = 3, up = 2.2, at = 1.7, ahead = 0, fov = 34, shift = 0 }) { const p = cast[i], a = track(p.s, p.x); lens.position.copy(a.p).addScaledVector(a.f, back).addScaledVector(a.r, side).addScaledVector(a.u, up); lens.up.copy(a.u).lerp(Y, .5).normalize(); lens.fov = fov; lens.aspect = innerWidth / innerHeight; lens.lookAt(a.p.clone().addScaledVector(a.u, at).addScaledVector(a.f, ahead).addScaledVector(a.r, shift)); lens.updateProjectionMatrix() },
    render() { sky.position.copy(lens.position); atmosphere(lens); renderer.info.reset(); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.render(scene, lens); return { draws:renderer.info.render.calls, triangles:renderer.info.render.triangles } },
    jpeg(q = .9) { this.render(); return renderer.domElement.toDataURL('image/jpeg', q) },
  }
  function ribbonsOff() { try { drawRibbons() } catch {} }
  window.staged = true
})
