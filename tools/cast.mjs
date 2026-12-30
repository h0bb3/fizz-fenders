// Bakes the small pictures of the cast for the phone page from the models in the game:
//   nice -n 19 node tools/cast.mjs [folder]      (default pad/cast)
// driver-<id>.webp (256 x 256) is a bust, kart-<vehicle>-<driver>.webp (320 x 200) the empty kart in
// that driver's paint, all on a transparent ground.
// IDs are the indices of roster and vehicles. Run it again when a driver, a kart or a colour changes.
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
const folder=process.argv[2]??'pad/cast'
const bake=`(()=>{
 const size=1024,files={},level=new T.Scene(),target=new T.WebGLRenderTarget(size,size,{samples:4})
 target.texture.colorSpace=T.SRGBColorSpace
 const sun=new T.DirectionalLight(0xffefd6,1.95);sun.position.set(-4,6,-5)
 level.add(sun,new T.HemisphereLight(0xfffaff,0xffd0fe,2))
 const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),pixels=new Uint8Array(size*size*4)
 const take=(name,lens)=>{
  level.updateMatrixWorld(true)
  renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.render(level,lens)
  renderer.readRenderTargetPixels(target,0,0,size,size,pixels)
  renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha)
  const big=document.createElement('canvas'),c=big.getContext('2d');big.width=big.height=size
  const sheet=c.createImageData(size,size)
  let l=size,r=0,t=size,b=0
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=((size-y-1)*size+x)*4,j=(y*size+x)*4
   for(let k=0;k<4;k++)sheet.data[j+k]=pixels[i+k]
   if(pixels[i+3]>8){l=min(l,x);r=max(r,x);t=min(t,y);b=max(b,y)}
  }
  c.putImageData(sheet,0,0)
  // Fill the picture, with the same small margin on every one.
  const small=document.createElement('canvas'),s=small.getContext('2d'),kart=name[0]==='k'
  small.width=kart?320:256;small.height=kart?200:256
  s.imageSmoothingQuality='high'
  const scale=min(small.width/(r-l+1),small.height/(b-t+1))*.97,w=(r-l+1)*scale,h=(b-t+1)*scale
  s.drawImage(big,l,t,r-l+1,b-t+1,(small.width-w)/2,(small.height-h)/(kart?1.1:2),w,h)
  files[name]=small.toDataURL('image/webp',.86)
 }
 const near=new T.OrthographicCamera(-1.3,1.3,1.3,-1.3,.1,8);near.position.set(-.48,.21,-3.3);near.lookAt(0,0,0)
 const far=new T.PerspectiveCamera(24,1,.1,60);far.position.set(-6.4,4.4,-10.4);far.lookAt(0,.8,0)
 for(let id=0;id<roster.length;id++){
  const face=fleet[id][0].pilot.head.clone();face.position.set(0,-.26,0);level.add(face);take('driver-'+id,near);level.remove(face)
  for(let v=0;v<vehicles.length;v++){
   const kart=buildKart(id,vehicles[v]);kart.detail(false)
   for(const {wing} of kart.wings)wing.visible=false
   for(const jet of kart.jets)jet.visible=false
   if(kart.pilot.toon)kart.pilot.toon.group.visible=false
   kart.rig.traverse(m=>{if(m.material===shadowInk)m.visible=false})
   level.add(kart.rig);take('kart-'+v+'-'+id,far);level.remove(kart.rig)
  }
 }
 target.dispose()
 return JSON.stringify(files)
})()`
const run=spawnSync('node',['tools/drive.mjs',':.2','='+bake],{encoding:'utf8',maxBuffer:64e6})
const line=run.stdout.split('\n').find(l=>l.startsWith('{"driver-0"'))
if(!line)throw Error('Nothing baked\n'+run.stdout.slice(-600)+run.stderr.slice(-900))
mkdirSync(folder,{recursive:true})
let total=0
for(const [name,url] of Object.entries(JSON.parse(line))){
 const data=Buffer.from(url.split(',')[1],'base64');total+=data.length
 writeFileSync(`${folder}/${name}.webp`,data)
}
console.log(Object.keys(JSON.parse(line)).length+' pictures, '+Math.round(total/1024)+' kB in '+folder)
