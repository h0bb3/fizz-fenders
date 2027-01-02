const NAME='fizz-fenders';
function formatScore(v,precision=3){
 const unit=10**precision,n=Math.round(v*unit)
 return Math.floor(n/(60*unit))+':'+((n%(60*unit))/unit).toFixed(precision).padStart(3+precision,'0')
}

function launchParam(name) {
  return new URLSearchParams(location.hash.slice(1)).get(name);
}

// Saved data. Storage can fail or hold junk; the game must still run.
const saved = {
  get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(`omarchy-game:${NAME}:${key}`)); return v ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`omarchy-game:${NAME}:${key}`, JSON.stringify(value)); } catch {} },
  remove(key) { try { localStorage.removeItem(`omarchy-game:${NAME}:${key}`); } catch {} },
};

// Seeded randomness, so #seed=1 plays the same round on every run.
const FIXED_SEED = launchParam('seed') !== null;
let _seed = Number(launchParam('seed') ?? Date.now()) >>> 0;
function random() {
  _seed = (_seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), _seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Without WebGL nothing can draw, so say so in the window rather than show a title screen that never starts.
// How far the start has come and what went wrong, kept by the page's first script.
const bootLog=window.bootLog||(window.bootLog={stage:'',missing:[],errors:[],failed:''})
let renderer,graphicsLost=false;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  renderer=null
  document.body.classList.add('noWebGL')
  document.getElementById('graphicsHelp').hidden=false
}
// Graphics that go while the rest of the game is still being fetched: known from the first moment
// (`watchGraphics()` in main.js takes over once the game starts).
renderer?.domElement.addEventListener('webglcontextlost',()=>{graphicsLost=true})
// A TV can report a 4K framebuffer. Keep the 3D layer within a little
// over 1080p and leave all of the text at the display's native resolution.
// A phone that draws its own view trims this further when frames come late (pocket.js).
let renderTrim=1
function renderScale(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2350000/(innerWidth*innerHeight)))*renderTrim)
}
if(renderer){
 renderScale()
 renderer.setSize(innerWidth,innerHeight)
 renderer.outputColorSpace=THREE.SRGBColorSpace
 document.body.prepend(renderer.domElement)
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x75e3ff);
scene.fog = new THREE.FogExp2(0xfff3ce, .0052);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .08, 620);
scene.add(new THREE.HemisphereLight(0xfffaff, 0xffc7ec, 1.68));
const sun = new THREE.DirectionalLight(0xfff0cc, 2.12);
sun.position.set(-45, 70, 32);
scene.add(sun);
const rim = new THREE.DirectionalLight(0xbdeeff, 1.05);
rim.position.set(6,4,-9);
scene.add(rim);

addEventListener('resize', () => {
  if(!renderer)return
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderScale();
  renderer.setSize(innerWidth, innerHeight);
  if (typeof resized === 'function') resized();
});

// Keys. isHeld() is what is down now. wasPressed() is what went down since it was last asked: once per
// frame for the screens, and once per simulation step inside update(), so a press is never lost or doubled.
const ACTIONS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  action: ['Space','Enter'], drift:['Space','ShiftLeft','ShiftRight'], swap:['KeyV','Tab'],fire:['KeyX','KeyE','KeyF'], restart:['KeyR'], pause: ['Escape'], prix: ['KeyP'], leave: ['KeyQ'], mute: ['KeyM'], help: ['Slash'],
};
const _held = new Set(), _pressed = new Set(), _stepPressed = new Set();
let _inStep = false;
let _restartAt = -Infinity;
const isHeld = action => ACTIONS[action].some(code => _held.has(code));
const wasPressed = action => ACTIONS[action].some(code => (_inStep ? _stepPressed : _pressed).has(code));
addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || graphicsLost) return
  if (Object.values(ACTIONS).flat().includes(event.code)) event.preventDefault();
  if (!event.repeat) {
    // Two taps of R within 100 ms are one request, even across a slow frame.
    if (ACTIONS.restart.includes(event.code)) {
      if (event.timeStamp - _restartAt <= 100) return
      _restartAt = event.timeStamp
    }
    _pressed.add(event.code); _stepPressed.add(event.code);
  }
  _held.add(event.code);
});
addEventListener('keyup', event => _held.delete(event.code));
addEventListener('blur', () => _held.clear());

const _clicks = new Set()
renderer?.domElement.addEventListener('pointerdown', event => { _clicks.add(event.button); });
renderer?.domElement.addEventListener('contextmenu', event => event.preventDefault());
document.addEventListener('mousedown', event => { if (event.target.closest('button')) event.preventDefault(); });  // a clicked button must not keep focus for Space

// One sound provider for all seats. The synth remains the default until
// a provider installs onCue, defines soundFrame and turns synth off.
let onCue=null,synth=true
function cue(name,p=null,x=0){
 if(settlingGrid)return
 onCue?.(name,p,x)
 if(typeof phoneCue==='function')phoneCue(name,p,x)
}
function musicState(p=player){
 const playing=state==='playing'||state==='paused'
 const lastLap=playing&&!chase&&!trial&&laps>1&&p.lap===laps
 const underwater=playing&&p.obj.position.y<-4
 const scene=!playing?(state==='won'||state==='over'?'results':'menu'):
  countdown?'countdown':underwater?'underwater':lastLap?'last-lap':'race'
 return {scene,lastLap,underwater,paused:state==='paused',muted:_muted,hush:quiet}
}
function pumpSound(dt){
 if(typeof soundFrame==='function')soundFrame(dt,musicState())
}
// Call after the whole field moves, before any results camera moves a car.
// Two finishers in one tick must hear their interpolated crossing order.
function standingCues(end=false){
 if(!onCue||trial)return
 const order=sortedCars()
 for(let i=0;i<order.length;i++){
  const p=order[i],place=i+1
  if(p.lastPlace&&p.lastPlace!==place)cue('place',p,place)
  p.lastPlace=place
  if(!p.announced&&(end||p.finish)){
   p.announced=true
   cue('finish',p,place)
  }
 }
}

// Synthesized effects unlock on the first input.
let effectsBus=null,quiet=false
function hushFountain(hush){
 if(!effectsBus||hush===quiet)return
 quiet=hush
 effectsBus.gain.setTargetAtTime(hush?0:1,_audio.currentTime,.009)
}
let _audio = null, _muted = saved.get('muted', false);
// Listen across the whole tab, including controls outside the canvas. Touch
// can grant activation only on release. A resume request can still be blocked.
function soundMessage(){
  if(_muted)return 'Muted · Press M'
  return window.soundFrame?.notice?.()||(_audio?.state==='running'?'':'Click for sound')
}
function soundHint(){
  const button=$('enableSound'),message=soundMessage()
  button.hidden=!message
  if(message)button.querySelector('span').textContent=message
}
function setMuted(muted){
  _muted=muted
  saved.set('muted',muted)
  if(!muted)window.soundFrame?.restore?.()
  soundHint()
}
addEventListener('keydown',event=>{
  // Decide before resume can change the context state. A first M enables sound.
  if(ACTIONS.mute.includes(event.code)&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!graphicsLost)
    setMuted(!soundMessage())
  _unlockSound()
},true)
addEventListener('click',_unlockSound,true)
addEventListener('pointerup',event=>{if(event.pointerType!=='mouse')_unlockSound()},true)
function _unlockSound() {
  if(document.hidden||_audio?.state==='running')return
  try {
    if(!_audio){
      // The smallest buffer, 10 ms, runs dry on a busy machine, and the sound drops out.
      _audio=new AudioContext({latencyHint:.03})
      _audio.addEventListener('statechange',soundHint)
      soundHint()
      effectsBus=_audio.createGain()
      effectsBus.connect(_audio.destination)
    }
    _audio.resume().catch(()=>{})
  } catch {}
}
// A tab nobody sees makes no sound, whoever provides it. It goes on where it was when it shows again.
function restSound(rest){
  if(!_audio||_audio.state==='closed')return
  (rest?_audio.suspend():_audio.resume()).catch(()=>{})
}
document.addEventListener('visibilitychange',()=>restSound(document.hidden))
addEventListener('pagehide',()=>restSound(true))
addEventListener('pageshow',()=>restSound(document.hidden))
function sound(freq = 440, seconds = 0.1, type = 'square', slideTo = freq, volume = 0.15) {
  if (settlingGrid || !synth || _muted || _audio?.state !== 'running') return;
  const t = _audio.currentTime, osc = _audio.createOscillator(), gain = _audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(effectsBus);
  osc.start(t);
  osc.stop(t + seconds);
}
// Noise for knocks, thuds, explosions and mechanical clicks: lower `tone` sounds duller.
function noise(seconds = 0.15, volume = 0.2, tone = 2000) {
  if (settlingGrid || !synth || _muted || _audio?.state !== 'running') return;
  const t = _audio.currentTime, buffer = _audio.createBuffer(1, Math.ceil(_audio.sampleRate * seconds), _audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = _audio.createBufferSource(), filter = _audio.createBiquadFilter(), gain = _audio.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = tone;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  source.connect(filter).connect(gain).connect(effectsBus);
  source.start(t);
}

function escapeHTML(s){
 return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
const $ = id => document.getElementById(id);
let state = 'title', score = 0, best = null, shake = 0;
let _helpFrom = 'title';
