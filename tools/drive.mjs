// No dependencies. Run under nice -n 19 from the project root.
import {spawn} from 'node:child_process'
import {writeFileSync,mkdirSync,readFileSync,rmSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
const profile=process.cwd()+'/.work/chrome-'+process.pid
mkdirSync(profile,{recursive:true})
const live=process.env.LIVE==='1'
// Two harnesses on one machine need their own pair of ports. Some GPUs need another ANGLE backend, e.g. gl-egl.
const port=+process.env.PORT||8640,debugPort=+process.env.DEBUG_PORT||port+1,angle=process.env.ANGLE||'gl'
const web=live?null:spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','-d',process.env.ROOT||'.'],{stdio:'ignore'})
// The browser quits when the debugging pipe breaks. So it never outlives this script, however that ends.
const browser=spawn(process.env.CHROMIUM||'chromium',[
 '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND',
 ...(process.env.NO_GL?['--disable-webgl']:[]),
 '--headless=new','--mute-audio','--enable-gpu','--use-gl=angle','--use-angle='+angle,'--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--no-default-browser-check','--remote-debugging-port='+debugPort,'--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore',process.env.VERBOSE?'inherit':'ignore','pipe','pipe']})
let socket,seq=0,pending=new Map()
function close(){socket?.close();browser.kill();web?.kill()}
process.on('SIGINT',()=>{close();process.exit(1)})
process.on('SIGTERM',()=>{close();process.exit(1)})
process.on('SIGHUP',()=>{close();process.exit(1)})
for(const pipe of browser.stdio.slice(3))pipe.on('error',()=>{}).unref?.()
try{
 let p
 for(let i=0;i<70;i++){
  try{p=(await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json()).find(p=>p.type==='page');if(p)break}catch{}
  await wait(100)
 }
 socket=new WebSocket(p.webSocketDebuggerUrl)
 await once(socket,'open')
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  pending.set(++seq,{resolve,reject}); socket.send(JSON.stringify({id:seq,method,params}))
 })
 socket.onmessage=({data})=>{
  const {id,result,error,method,params}=JSON.parse(data)
  if(id){const q=pending.get(id); pending.delete(id); if(error)q.reject(error);else q.resolve(result)}
  if(method==='Network.loadingFailed'&&params.blockedReason==='inspector')console.log('Network filter blocked',params.type)
  if(method==='Network.responseReceived'&&/^https?:/.test(params.response.url)){
   const url=new URL(params.response.url)
   const health=live && url.href==='https://kart.vibedit.app:8443/health'
   if(!health && url.hostname!==(live?'h0bb3.github.io':'127.0.0.1')){console.error('Unexpected external response',url.hostname);process.exitCode=1}
  }
  if(method==='Runtime.exceptionThrown'){console.error(params.exceptionDetails.exception?.description??params.exceptionDetails);process.exitCode=1}
  if(method==='Runtime.consoleAPICalled')console.log(...params.args.map(a=>a.value||a.description))
 }
 // Apply before the first navigation, including live verification.
 async function preparePage(){
  await call('Network.enable')
  await call('Network.setBlockedURLs',{urls:['*://gc.zgo.at/*','*://goatcounter.com/*','*://*.goatcounter.com/*']})
  await call('Runtime.enable')
 }
 const js=async expression=>{let r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description);return r.result.value}
 await preparePage()
 await call('Page.enable')
 await call('Emulation.setDeviceMetricsOverride',{width:+process.env.WIDTH||1440,height:+process.env.HEIGHT||900,deviceScaleFactor:+process.env.DPR||1,mobile:false})
 console.log('UNMASKED_RENDERER_WEBGL',await js(`(()=>{let gl=document.createElement("canvas").getContext("webgl2");return gl?.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)})()`))
 if(process.argv[2]==='gpu'){}else{
 const real=process.env.REAL, hz=+process.env.HZ||30
 if(!real)await call('Page.addScriptToEvaluateOnNewDocument',{source:`
 let tick=100, raf=[];
 window.requestAnimationFrame=f=>raf.push(f);
 performance.now=()=>tick;
 window.step=n=>{while(n-->0){tick+=1000/${hz};const a=raf;raf=[];for(let f of a)f(tick)}}
 `})
 const base=live?'https://h0bb3.github.io/fizz-fenders/':'http://127.0.0.1:'+port+'/'+(process.env.GAME||'')
 // The iris, title cards and film weave would hold up timed keys. REEL=1 leaves them on.
 const still=process.env.REEL?'':'&iris=0&cards=0&weave=0'
 await call('Page.navigate',{url:base+(process.env.HASH||'#seed=5')+still})
 await wait(400)
 for(let i=0;i<80&&await js('document.readyState!=="complete"');i++)await wait(100)
 await js('document.fonts.ready.then(()=>true)')
 const advance=async t=>real?wait(t*1000):js('step('+Math.max(1,Math.round(t*hz))+')')
 await advance(.1)
 const held=new Set()
 async function keys(list){
  for(const code of held)if(!list.includes(code)){await call('Input.dispatchKeyEvent',{type:'keyUp',code,key:code});held.delete(code)}
  for(const code of list)if(!held.has(code)){await call('Input.dispatchKeyEvent',{type:'keyDown',code,key:code});held.add(code)}
 }
 async function until(test){
  // Keep the current keys down. Evaluate after each real frame, with a
  // wall-clock deadline even if the game stops advancing.
  if(!real)throw Error('until requires REAL=1')
  const ok=await js(`new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>resolve(false),15000)
   function check(){
    try{
     if(!(${test}))return requestAnimationFrame(check)
     clearTimeout(timer);resolve(true)
    }catch(e){reject(e)}
   }
   requestAnimationFrame(check)
  })`)
  if(!ok)throw Error('Timed out waiting for '+test)
 }
 for(const arg of process.argv.slice(2)){
  if(arg==='reload'){
   await keys([])
   await call('Page.reload',{ignoreCache:true})
   await wait(450)
   for(let i=0;i<80&&await js('document.readyState!=="complete"');i++)await wait(100)
   await js('document.fonts.ready.then(()=>true)')
   await advance(.1)
  }else if(arg.startsWith('until=')){
   const test=arg.slice(6)
   await until(test)
   console.log('Passed',test)
  }else if(arg.startsWith('assert=')){
   if(!await js('!!('+arg.slice(7)+')'))throw Error('Failed check '+arg.slice(7))
   console.log('Passed',arg.slice(7))
  }else if(arg.startsWith('size=')){
   const [width,height,deviceScaleFactor=1]=arg.slice(5).split('x').map(Number)
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
   await wait(90)
   await advance(.1)
  }else if(arg.startsWith('wait='))await wait(+arg.slice(5))
  else if(arg.startsWith('touch=')||arg.startsWith('slide=')){
   const points=JSON.parse(arg.slice(6)).map(([x,y],id)=>({x,y,id}))
   await call('Input.dispatchTouchEvent',{type:arg.startsWith('slide=')?'touchMove':points.length?'touchStart':'touchEnd',touchPoints:points})
   await wait(140)
  }else if(arg.startsWith('='))console.log(await js(arg.slice(1)))
  else if(arg.includes(':')){
   let [key,t]=arg.split(':')
   await keys(key?key.split('+'):[])
   if(real&&t==='')await until('true') // A tap held through a frame.
   else await advance(+t)
  }else{
   await wait(80)
   let shot=await call('Page.captureScreenshot',{format:'jpeg',quality:94})
   writeFileSync(arg+'.jpg',Buffer.from(shot.data,'base64'))
   console.log(arg,await js('document.body.innerText.slice(0,200).replaceAll("\\n"," ")'))
  }
 }
 }
}finally{
 close()
 if(browser.exitCode===null)await Promise.race([once(browser,'exit'),wait(1200)])
 rmSync(profile,{force:true,recursive:true,maxRetries:5,retryDelay:120})
}
