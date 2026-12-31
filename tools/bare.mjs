// The game in plain node, without a browser or a picture: every script of index.html, a page that answers to
// anything, and a renderer that does nothing. For measuring what the scripts compute, such as poses.
//   echo 'cars.map(p=>p.id).join()' | node tools/bare.mjs      runs an expression with a race on the grid
// Nothing that is drawn, laid out, heard or sent can be checked this way, nor how long a frame takes.
// HASH and ROOT are those of drive.mjs.
import {readFileSync} from 'node:fs'; import vm from 'node:vm'
// The phones are fetched by an import that does not exist here, and nobody needs them.
process.on('unhandledRejection',e=>{if(e?.code!=='ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING')throw e})
const later=setTimeout
export function game(root='.',hash='#seed=5&drinks=1&iris=0&cards=0&weave=0'){
 const store={},html=readFileSync(root+'/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]); let raf=[]
 const make=()=>{const own={style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},width:300,height:150,clientWidth:1440,clientHeight:900,innerHTML:'',textContent:'',hidden:false,value:''}
  return new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:k in own?own[k]:k==='then'?undefined:k==='querySelectorAll'?q=>q==='[id]'?ids.map(id=>{const e=make();e.id=id;return e}):[]:k==='length'?0:k==='getBoundingClientRect'?()=>({left:0,top:0,right:0,bottom:0,width:0,height:0}):k==='data'?(own.data=Object.assign(new Uint8ClampedArray(4*64*64),{set(){}})):(own[k]=make()),set:(t,k,v)=>{own[k]=v;return true},apply:()=>make(),construct:()=>make(),has:()=>true})}
 const doc=make(),c=globalThis,put=o=>{for(const [k,value] of Object.entries(o))Object.defineProperty(c,k,{value,writable:true,configurable:true})}
 put({performance:{now:()=>c.tick??0,mark(){},measure(){}},document:doc,navigator:{userAgent:'',getGamepads:()=>[],maxTouchPoints:0},location:{hash,href:'http://127.0.0.1/',origin:'http://127.0.0.1',pathname:'/',search:'',protocol:'http:',hostname:'127.0.0.1'},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>delete store[k]},
  setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},requestAnimationFrame:f=>raf.push(f),cancelAnimationFrame(){},addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),innerWidth:1440,innerHeight:900,devicePixelRatio:1,fetch:()=>new Promise(()=>{}),Image:make(),Path2D:make(),AudioContext:make(),MutationObserver:make(),ResizeObserver:make(),getComputedStyle:()=>make(),FontFace:make()})
 c.window=c.self=c;c.document.hidden=false
 const list=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1])
 for(const f of list){vm.runInThisContext(readFileSync(root+'/'+f,'utf8'),{filename:f})
  if(f==='three.min.js')vm.runInThisContext(`{const real=THREE;const quiet=class{constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};this.coordinateSystem=2000;this.xr={enabled:false};this.capabilities={getMaxAnisotropy:()=>1,isWebGL2:true,maxTextureSize:4096};this.info={render:{},memory:{},programs:[],reset(){}};this.extensions={has:()=>true,get:()=>({})};this.properties={get:()=>({})};return new Proxy(this,{get:(t,k)=>k in t?t[k]:k==='getContext'?()=>document.createElement('canvas'):k==='getCurrentViewport'||k==='getSize'||k==='getDrawingBufferSize'||k==='getViewport'?v=>v.set(0,0,1440,900):()=>null,set:(t,k,v)=>{t[k]=v;return true}})}};window.THREE={...real,WebGLRenderer:quiet}}`)}
 return {c,run:s=>vm.runInThisContext(s),raf:()=>{const a=raf;raf=[];return a}}
}
if(process.argv[1].endsWith('bare.mjs')){const g=game(process.env.ROOT||'.',(process.env.HASH||'#seed=5')+'&iris=0&cards=0&weave=0');await new Promise(d=>later(d,50))
 for(let i=0;i<200&&!g.run('cars.length');i++)await new Promise(d=>later(d,20))
 let code='';for await(const b of process.stdin)code+=b
 g.run("selectMode(0);reset();countdown=0;state='playing'");process.stdout.write(String(g.run(code))+'\n',()=>process.exit(0))}
