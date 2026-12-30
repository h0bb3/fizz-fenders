// Geometry and finish shop. Forward is local -Z.
const T=THREE, V=(...a)=>new T.Vector3(...a), C=c=>new T.Color(c), PI=Math.PI, TAU=2*PI
const {cos,sin,abs,min,max,sqrt}=Math, clamp=(x,a=0,b=1)=>max(a,min(b,x)), mix=(a,b,x)=>a+(b-a)*x
const ease=(a,b,t)=>mix(a,b,1-Math.exp(-t))
const ink=0x171632,vanilla=0xfff9d5,ice=0x46ffe0,punch=0xff275a,gold=0xffcc18
function group(p,x=0,y=0,z=0){
 const g=new T.Group();p?.add(g);g.position.set(x,y,z);return g
}
function mesh(p,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);p?.add(m);m.position.set(x,y,z);return m
}
const swatches=new Map()
function paint(col,kind='flat'){
 if(col?.isMaterial)return col
 const key=col+':'+kind
 if(swatches.has(key))return swatches.get(key)
 let m=kind==='light'?new T.MeshBasicMaterial({color:col}):
 kind==='flat'?new T.MeshLambertMaterial({color:col}):
 new T.MeshPhongMaterial({color:col,shininess:kind==='rubber'?12:72,specular:kind==='rubber'?0x202139:0x888888})
 m.userData.finish=kind;swatches.set(key,m);return m
}
const light=c=>paint(c,'light'), shiny=c=>paint(c,'gloss')
const unitBall=new T.SphereGeometry(1,24,16),unitBox=new T.BoxGeometry(),unitPod=new T.SphereGeometry(1,10,7)
function shape(g,geo,c,x,y,z,w,h,d){
 const m=mesh(g,geo,paint(c),x,y,z);m.scale.set(w,h,d);return m
}
const buttonBall=new T.SphereGeometry(1,14,10)
const orb=(g,c,x,y,z,w,h=w,d=w)=>shape(g,max(w,h,d)<.2?buttonBall:unitBall,c,x,y,z,w,h,d)
const pod=(g,c,x,y,z,w,h=w,d=w)=>shape(g,unitPod,c,x,y,z,w,h,d)
const box=(g,c,x,y,z,w,h,d)=>shape(g,unitBox,c,x,y,z,w,h,d)
function cyl(g,c,x,y,z,r,h,bot=r,n=24){
 return mesh(g,new T.CylinderGeometry(r,bot,h,n),paint(c),x,y,z)
}
function ring(g,c,x,y,z,r,t,n=32){
 return mesh(g,new T.TorusGeometry(r,t,8,n),paint(c),x,y,z)
}
function bar(g,c,a,b,r,t=r,n=10){
 const v=b.clone().sub(a),m=cyl(g,c,...a.clone().lerp(b,.5).toArray(),t,v.length(),r,n);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m
}
function pipe(g,c,pts,r,n=16){
 return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),n,r,8,false),paint(c))
}
function texture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function print(map,opts={}){return new T.MeshBasicMaterial({map,...opts})}
function panel(g,mat,x,y,z,w,h){return mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z)}
// Bake repeating scenery and each rigid part into a single draw per finish.
const distanceMesh=new WeakMap()
// Rims and ellipsoids share each second vertex at a distance. Only the
// index buffers change, keeping outlines, normals and all paint continuous.
function sparseGrid(geo,base,indices){
 const p=geo.parameters
 const ball=geo===unitBall||geo===buttonBall
 const tire=geo.type==='TorusGeometry'&&p.tubularSegments%2===0&&p.radialSegments===8
 if(!ball&&!tire)return false
 const w=ball?p.widthSegments:p.tubularSegments,h=ball?p.heightSegments:p.radialSegments
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
  const a=base+(w+1)*y+x,b=a+2,c=a+(w+1)*2,d=c+2
  if(ball){
   if(y<h-2)indices.push(a,c,d)
   if(y)indices.push(b,a,d)
  }else indices.push(c,a,d,a,b,d)
 }
 return true
}
function bake(g,levels=false){
 g.updateWorldMatrix(true,true)
 const inverse=g.matrixWorld.clone().invert(),batches=new Map()
 g.traverse(o=>{
  if(!o.isMesh)return
  const mat=o.material,k=mat.userData.finish||mat.uuid
  if(!batches.has(k))batches.set(k,{mat,p:[],n:[],uv:[],c:[],idx:[],far:[]})
  const {p,n,uv,c,idx,far}=batches.get(k),base=p.length/3,geo=o.geometry,att=geo.attributes
  const m=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(m),a=V(),b=V()
  for(let i=0;i<att.position.count;i++){
   a.fromBufferAttribute(att.position,i).applyMatrix4(m);p.push(a.x,a.y,a.z)
   b.fromBufferAttribute(att.normal,i).applyNormalMatrix(nm);n.push(b.x,b.y,b.z)
   if(mat.map)uv.push(att.uv.getX(i),att.uv.getY(i))
   if(mat.userData.finish)c.push(mat.color.r,mat.color.g,mat.color.b)
  }
  const copy=levels&&!sparseGrid(geo,base,far)
  for(let i=0;i<(geo.index?.count||att.position.count);i++){
   const k=base+(geo.index?geo.index.getX(i):i)
   idx.push(k);if(copy)far.push(k)
  }
 })
 g.clear()
 for(const {mat,p,n,uv,c,idx,far} of batches.values()){
  const geo=new T.BufferGeometry(),attr=(key,a,l)=>geo.setAttribute(key,new T.Float32BufferAttribute(a,l))
  attr('position',p,3);attr('normal',n,3);if(uv.length)attr('uv',uv,2);geo.setIndex(idx)
  let m=mat
  if(c.length){attr('color',c,3);m=mat.clone();m.userData={};m.vertexColors=true;m.color.set(0xffffff)}
  if(levels&&far.length<idx.length){
   const low=new T.BufferGeometry()
   for(const [name,attr] of Object.entries(geo.attributes))low.setAttribute(name,attr)
   low.setIndex(far)
   distanceMesh.set(geo,low)
  }
  mesh(g,geo,m)
 }
 return g
}
function gradientShadow(){
 const map=texture(128,128,c=>{
  const grd=c.createRadialGradient(64,64,0,64,64,64)
  grd.addColorStop(0,'#100828fb');grd.addColorStop(.58,'#100828c0');grd.addColorStop(1,'#10082800');c.fillStyle=grd;c.fillRect(0,0,128,128)
 })
 return print(map,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
const shadowInk=gradientShadow()
function shadow(g,x,y,z,w,h){const s=panel(g,shadowInk,x,y,z,w,h);s.rotation.x=-PI/2;return s}
