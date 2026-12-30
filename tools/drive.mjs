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
const web=live?null:spawn('python3',process.env.RELAY?['tools/relay.py','--ip','127.0.0.1','--port',String(port)]:['-m','http.server',String(port),'--bind','127.0.0.1','-d',process.env.ROOT||'.'],{stdio:'ignore'})
const browser=spawn(process.env.CHROMIUM||'chromium',[
 '--host-resolver-rules=MAP gc.zgo.at ~NOTFOUND,MAP goatcounter.com ~NOTFOUND,MAP *.goatcounter.com ~NOTFOUND',
 '--headless=new','--enable-gpu','--use-gl=angle','--use-angle='+angle,'--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--no-default-browser-check','--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore',process.env.VERBOSE?'inherit':'ignore']})
let socket,seq=0,pending=new Map()
function close(){socket?.close();browser.kill();web?.kill()}
process.on('SIGINT',()=>{close();process.exit(1)})
process.on('SIGTERM',()=>{close();process.exit(1)})
try{
 let p
 for(let i=0;i<70;i++){
  try{p=(await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json()).find(p=>p.type==='page');if(p)break}catch{}
  await wait(100)
 }
 socket=new WebSocket(p.webSocketDebuggerUrl)
 await once(socket,'open')
 const tabs=[undefined]
 let sessionId
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  pending.set(++seq,{resolve,reject}); socket.send(JSON.stringify({id:seq,method,params,sessionId}))
 })
 socket.onmessage=({data})=>{
  const {id,result,error,method,params}=JSON.parse(data)
  if(id){const q=pending.get(id); pending.delete(id); if(error)q.reject(error);else q.resolve(result)}
  if(method==='Network.loadingFailed'&&params.blockedReason==='inspector')console.log('Network filter blocked',params.type)
  if(method==='Network.responseReceived'&&/^https?:/.test(params.response.url)){
   const url=new URL(params.response.url)
   if(url.hostname!==(live?'h0bb3.github.io':'127.0.0.1')){console.error('Unexpected external response',url.hostname);process.exitCode=1}
  }
  if(method==='Runtime.exceptionThrown'){console.error(params.exceptionDetails.exception?.description??params.exceptionDetails);process.exitCode=1}
  if(method==='Runtime.consoleAPICalled')console.log(...params.args.map(a=>a.value||a.description))
 }
 // Apply before navigation to every target, including each phone.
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
 await call('Page.navigate',{url:base+(process.env.HASH||'#seed=5')})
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
 for(const arg of process.argv.slice(2)){
  if(arg.startsWith('pads=')){
   // Four small controller tabs in this same Chromium instance. Give each
   // independent focus, as it would have on a separate phone.
   const url=await js('$("joinURL").textContent')
   if(!url)throw Error('Missing local relay URL')
   await call('Emulation.setFocusEmulationEnabled',{enabled:true})
   for(let j=0;j<+arg.slice(5);j++){
    const {targetId}=await call('Target.createTarget',{url:'about:blank',background:true})
    sessionId=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId
    tabs.push(sessionId)
    await preparePage()
    await call('Emulation.setFocusEmulationEnabled',{enabled:true})
    await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,mobile:true,deviceScaleFactor:1})
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3})
    await call('Page.navigate',{url})
    sessionId=tabs[0]
   }
   await wait(500)
  }else if(arg.startsWith('pad=')){
   sessionId=tabs[+arg.slice(4)]
  }else if(arg==='reload'){
   await keys([])
   await call('Page.reload',{ignoreCache:true})
   await wait(450)
   for(let i=0;i<80&&await js('document.readyState!=="complete"');i++)await wait(100)
   await js('document.fonts.ready.then(()=>true)')
   await advance(.1)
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
   await advance(+t)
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
