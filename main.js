soundHint()
$('enableSound').onclick=()=>setMuted(false)
$('best').textContent = best === null ? '—' : formatScore(best);

function show(next) {
  if(graphicsLost&&next==='playing')return
  if(next==='won'||next==='over'||next==='title')for(const p of cars)endHits(p,true)
  if (next === 'paused' && reelBusy()) skipReel();   // a pad or a phone can pause during a title card
  if(next==='help'){
    $('trialTips').hidden=$('soloTips').hidden=!trial
    $('drinkTips').hidden=$('blockTips').hidden=$('joinTips').hidden=trial
    $('raceTips').hidden=modeId!==0
    $('cupTips').hidden=!cup
    $('chaseTips').hidden=!chase
    $('apexTip').hidden=!handling
    $('liftTip').hidden=handling!==2
    $('volumeTips').hidden=synth
  }
  const previous=state
  state = next;
  // The next result begins with nothing chosen, also where a hidden button keeps its focus.
  for(const id of ['again','toGarage'])$(id).blur()
  phoneScreen(next,previous)
  for(const pad of gamepads)if(pad)pad.fire=false
  for (const id of ['title', 'paused', 'over', 'help']) $(id).classList.toggle('show', id === next || (id === 'over' && next === 'won'));
}

function startRound() {
  if(graphicsLost)return
  if(state==='title'&&!readyToRace())return
  if(shutIris(startRound))return
  reset();
  warmField()
  _accumulator = 0;
  _stepPressed.clear();               // the key that started the round is not its first move
  show('playing');
  // The counter is optional, and so is the script that speaks to it: a blocker may stop both.
  if(typeof recordStart==='function')recordStart(modes[modeId],phones.filter(present).length)
  raiseCurtain()
  cue('start')
  sound(440, 0.12, 'square', 880);
}

function endRound(won, { title, detail } = {}) {
  if (state !== 'playing') return;
  const eligible = !player.assisted && modeId===0 && seats===1 && won
  if(eligible){
    const other=readBest(zone)
    if(other!==null&&(best===null||other<best))best=winRecords[zone]=other
  }
  const isBest = eligible && (best === null || score < best);
  if (isBest) { best = score; winRecords[zone]=best; if(!FIXED_SEED)saved.set(recordKey('best',zone), best); $('best').textContent = formatScore(best); }
  $('over-title').textContent = title ?? (won ? 'YOU WIN' : 'GAME OVER');
  $('over-detail').textContent = detail ?? `Score ${formatScore(score)}`;
  $('over-best').textContent = isBest ? 'New best!' : modeId===0&&seats===1&&best ? 'Best win · '+formatScore(best) : '';
  show(won ? 'won' : 'over');
  announceLine()
}


// The loop: keys → fixed-step simulation → draw → render. Game rules never run in draw.
const STEP = 1 / 120;
let _last;
let _accumulator = 0;

function frame(timestamp) {
  if(graphicsLost)return
  const now=Number.isFinite(timestamp)?timestamp:performance.now();
  const dt = Math.min(Math.max(0,(now-(_last??now))/1000), .1);_last=now;       // a hidden window must not leap ahead

  readGamepads()
  // A phone that only draws has no keys of its own: its host decides everything.
  if (pocketView) { _pressed.clear(); _stepPressed.clear(); _clicks.clear() }
  const waiting = runReel(dt);
  if (!waiting && (state === 'over' || state === 'won')) {
    // The page keeps Tab and Enter from the browser, so the choice between
    // the two buttons is made here. A key held over the line isn't a press.
    const garage = $('toGarage'), before = document.activeElement, chosen = () => document.activeElement === garage;
    if (_pressed.has('Tab')) (chosen() ? $('again') : garage).focus();
    if (_pressed.has('ArrowLeft')) $('again').focus();
    if (_pressed.has('ArrowRight')) garage.focus();
    // Enter only takes a choice that has been on screen for a frame.
    if (document.activeElement !== before) _pressed.delete('Enter');
    else if (chosen() && _pressed.delete('Enter')) _pressed.add('KeyQ');
  }
  if (waiting) {                       // an iris or a title card: any key only skips it
    _stepPressed.clear();
  } else if (state === 'help') {
    if (_pressed.size) show(_helpFrom);
  } else if (wasPressed('help') && state !== 'playing') {
    _helpFrom = state;
    show('help');
  } else if ((state === 'title' || state === 'over' || state === 'won') && (wasPressed('leave')||wasPressed('pause'))) {
    show('title'); reset()
  } else if (state === 'title' || state === 'over' || state === 'won') {
    // Gas, brake and steering held on the same frame as Enter belong to
    // the start. Don't switch the driver's selection underneath them.
    const starting=_pressed.has('Enter')||wasPressed('restart');
    const kept=[..._pressed].some(code => !(starting&&bindings.some(keys=>keys.includes(code))) && screenInput(code));
    if (starting || (!kept && state==='title' && wasPressed('action'))) startRound();
  } else if (state === 'paused') {
    if (wasPressed('pause')) show('playing');
    else if(wasPressed('leave')) {show('title'); reset()} else if(wasPressed('restart')) startRound()
  } else if(wasPressed('restart')) { startRound() } else if (wasPressed('pause')) {
    show('paused');
  }
  if (pocketView) pocketFrame(dt);    // a phone that only draws: the host has the simulation
  else if (irisOpening()) _stepPressed.clear();
  else if (state === 'playing' && !waiting) {
    _accumulator += dt;
    for (let steps = 0; _accumulator + 1e-9 >= STEP && steps < 12 && state === 'playing'; steps++) {
      _inStep = true;
      pollPhones()
      update(STEP);
      _inStep = false;
      _stepPressed.clear();
      _accumulator -= STEP;
    }
  }
  _pressed.clear();
  _clicks.clear();
  if (pocketHost) pocketPublish();
  // Under a phone's lobby nobody sees the garage. Draw it now and then, which keeps it warm,
  // and leave the phone's processor to the pad on top.
  if (pocketRole && state === 'title' && !waiting && !irisOpening() && ++_unseen % 8) { pumpSound(dt); return }

  if (typeof draw === 'function') draw(dt, _accumulator / STEP);
  pumpSound(dt)
  shake = Math.max(0, shake - dt);
  const shakeX = (Math.random() - 0.5) * shake, shakeY = (Math.random() - 0.5) * shake;
  const lens = ownSeat > 0 ? cams[ownSeat] : camera;   // a phone draws its own seat's lens alone
  lens.position.x += shakeX;
  lens.position.y += shakeY;
  if (!reviewFinish(dt) && !celebrate(dt) && !lineUp(dt)) renderRace();
  lens.position.x -= shakeX;
  lens.position.y -= shakeY;
}
let _unseen = 0

// Only the labelled controls start a round. A click anywhere else can
// enable sound without also accepting a rematch.
$('go').onclick=()=>{startRound(); $('go').blur()}
// Enter would follow the keyboard's choice. While the iris shuts, R would
// start the race a second time, and any other key only hurries it on.
$('again').onclick=()=>_pressed.add(reelBusy()?'Enter':'KeyR')
// A burst of clicks can land on Play or a picker where Garage stood.
// Keep the guard until the clicks move away or the burst stops.
let garageClick
$('toGarage').onclick=event=>{
 garageClick={x:event.clientX,y:event.clientY,time:event.timeStamp}
 _pressed.add('KeyQ')
}
$('title').addEventListener('click',event=>{
 const last=garageClick
 if(last && event.timeStamp-last.time<450 && Math.hypot(event.clientX-last.x,event.clientY-last.y)<24){
  last.time=event.timeStamp
  event.preventDefault()
  event.stopPropagation()
 }else garageClick=null
},true)
function watchGraphics(){
 const notice=$('graphicsHelp')
 const lost=event=>{
  event?.preventDefault()
  graphicsLost=true
  _pressed.clear();_held.clear();_stepPressed.clear();_clicks.clear()
  if(state==='playing')show('paused')
  notice.querySelector('p').textContent='Graphics interrupted. Waiting for WebGL 2 to return. If this persists, reload the page.'
  document.body.classList.add('noWebGL')
  notice.hidden=false
 }
 renderer.domElement.addEventListener('webglcontextlost',lost)
 // Graphics that went while the game's scripts were still coming (engine.js) are said now.
 if(graphicsLost||renderer.getContext().isContextLost()===true)lost()
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
  // Graphics that went before the garage was made: there is nothing to make again yet.
  if(bootLog.stage!=='run')return
  captureScenery()
  warmGarage()
  warmedKarts.clear()
  warmField()
  _last=undefined
  graphicsLost=false
  notice.hidden=true
  document.body.classList.remove('noWebGL')
 })
}
// The signs are drawn in two fonts, so the start waits for them, but not for ever: a font that
// does not come, or comes after eight seconds, leaves its signs in another face and the game runs.
// Waiting for both without a limit kept a phone's pad at «Loading…» for good (`bootLog` in index.html).
async function boot(){
bootLog.stage='fonts'
// Before the wait and before anything is built: graphics that go meanwhile are seen to go.
watchGraphics()
await Promise.race([Promise.allSettled([document.fonts.load("40px Lilita"),document.fonts.load("40px Barlow")]),new Promise(done=>setTimeout(done,8000))])
bootLog.stage='build'
build();
if (typeof resized === 'function') resized();
reset();
// The first shield, wave and air gate use different material programs.
// Compile them while the garage opens, before the clock starts.
bootLog.stage='warm'
warmGarage()
connectPads();bootLog.stage='run';renderer.setAnimationLoop(pocketView?pocketGuard(frame):frame);}
if(renderer)boot().catch(error=>{bootLog.failed=String(error?.message||error).slice(0,120)||'error';throw error})
