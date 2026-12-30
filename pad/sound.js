// The phone's own sounds: what happens to this player, never the music. The files are the game's.
// The host sends names in `fx`. A name that comes late or while the sound is off is dropped, never queued.
const kit = {
  pickup:{file:'pickup',db:-4}, hit:{file:'hit1',db:-2,cut:.55}, wall:{file:'wall',db:-6},
  boost:{file:'pop',db:0}, strip:{file:'strip',db:0}, lap:{file:'tab',db:-1},
  spark:{file:'tell1',db:-5,seat:true,tuned:true}, full:{file:'tell2',db:0,seat:true,tuned:true}
}
export const steps = [{name:'Loud',gain:.8},{name:'Soft',gain:.28},{name:'Off',gain:0}]
let step = 0
try { step = Math.min(steps.length-1,Math.max(0,Number(localStorage.getItem('padSound')) || 0)) } catch {}
let ctx, out, seat = 0, raised = false, retry, tries = 0
const buffers = new Map(), pending = new Map(), voices = new Map()

const decode = bytes => new Promise((yes,no) => ctx.decodeAudioData(bytes,yes,no)?.catch(no))
async function fetchSound(file) {
  let error
  for (const type of ['ogg','mp3']) try {      // older Safari has no Ogg Opus
    const answer = await fetch(new URL('../sound/'+file+'.'+type,import.meta.url))
    if (!answer.ok) throw Error(file+' '+answer.status)
    buffers.set(file,await decode(await answer.arrayBuffer()))
    return
  } catch (e) { error = e }
  throw error
}
const fileOf = spec => spec.file+(spec.seat ? '-'+seat : '')
function load() {
  if (!ctx || !steps[step].gain) return
  for (const spec of Object.values(kit)) {
    const file = fileOf(spec)
    if (buffers.has(file) || pending.has(file)) continue
    pending.set(file,fetchSound(file).then(()=>{ tries = 0 },again).finally(()=>pending.delete(file)))
  }
}
// A phone loses its network now and then. Ask again for what is missing, ever more seldom.
function again() {
  if (!retry) retry = setTimeout(()=>{ retry = undefined; load() },Math.min(30000,1000*2**tries++))
}
function reload() {
  clearTimeout(retry)
  retry = undefined
  tries = 0
  load()
}
// Browsers allow sound after a tap only, and a phone call or the lock screen can take it away again.
function unlock() {
  if (!steps[step].gain || document.hidden) return
  if (!ctx) {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    // Mix with the player's own music and obey the silent switch, where the phone lets a page say so.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch {}
    ctx = new Context({latencyHint:.03})
    out = ctx.createGain()
    out.gain.value = steps[step].gain
    out.connect(ctx.destination)
    load()
  }
  if (ctx.state !== 'running') ctx.resume().catch(()=>{})
}
for (const type of ['pointerup','touchend','click','keydown']) window.addEventListener(type,unlock,true)
function rest(hidden) {
  if (!ctx) return
  // Half a sound must not go on where it was when the phone comes back.
  if (hidden) for (const [name,voice] of voices) {
    voice.gain.disconnect()
    voice.source.stop()
    voices.delete(name)
  } else reload()
  ;(hidden ? ctx.suspend() : ctx.resume()).catch(()=>{})
}
window.addEventListener('online',reload)
document.addEventListener('visibilitychange',()=>rest(document.hidden))
window.addEventListener('pagehide',()=>rest(true))
window.addEventListener('pageshow',()=>rest(document.hidden))

function fade(voice,at,time = .03) {
  voice.gain.gain.setTargetAtTime(0,at,time/3)
  voice.source.stop(at+time*2)
}
export function play(name) {
  const spec = kit[name], buffer = spec && buffers.get(fileOf(spec))
  if (!buffer || ctx.state !== 'running' || !steps[step].gain) return false
  const now = ctx.currentTime, source = ctx.createBufferSource(), gain = ctx.createGain()
  if (voices.has(name)) fade(voices.get(name),now)
  source.buffer = buffer
  if (spec.tuned && raised) source.playbackRate.value = 2**(2/12)   // the band plays the last lap a tone up
  gain.gain.value = 10**(spec.db/20)
  source.connect(gain).connect(out)
  const voice = {source,gain}
  voices.set(name,voice)
  source.onended = () => { gain.disconnect(); if (voices.get(name) === voice) voices.delete(name) }
  source.start()
  if (spec.cut) fade(voice,now+spec.cut,.12)
  return true
}
// Call with each `race` from the host: the tells follow the seat, and the key the band plays in.
export function follow(race) {
  const {player} = race
  raised = !!race.raised
  if (seat === player-1) return
  seat = player-1
  load()
}
export const volume = () => steps[step].name
export function nextVolume() {
  step = (step+1)%steps.length
  try { localStorage.setItem('padSound',step) } catch {}
  unlock()
  load()
  if (ctx) out.gain.setTargetAtTime(steps[step].gain,ctx.currentTime,.015)
  play('pickup')                                // hear the level that was chosen
  return volume()
}
export const check = () => ({state:ctx?.state,seat,raised,volume:volume(),loaded:[...buffers.keys()].sort(),voices:[...voices.keys()]})
