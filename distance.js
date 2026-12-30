// Merge a parked copy of the chassis, rolling stock and mascot for other
// cameras. Keep the two reflection shaders and collapse sub-pixel details.
// Grouping by material preserves paint boundaries and keeps this independent
// of the shapes an artist uses for the driver.
const packPaint=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x55556f})
function compactKart(parts){
 const result=group(),batches=new Map()
 for(const root of parts){
  root.updateWorldMatrix(true,true)
  root.traverseVisible(node=>{
   if(!node.isMesh||node.material.map||node.material===pen)return
   const m=node.material
   const key=m.uniforms?.metal?.value??2
   if(!batches.has(key))batches.set(key,{mat:key===2?packPaint:m,xyz:[],rgb:[],normal:[],index:[]})
   const batch=batches.get(key)
   const geometry=distanceMesh.get(node.geometry)??node.geometry
   const {position,normal,color}=geometry.attributes
   const lookup=new Map(),vertices=new Int32Array(position.count)
   const matrix=node.matrixWorld,transform=new T.Matrix3().getNormalMatrix(matrix)
   const v=V(),n=V(),c=C()
   function vertex(i){
    if(vertices[i])return vertices[i]-1
    v.fromBufferAttribute(position,i).applyMatrix4(matrix)
    if(color)c.fromBufferAttribute(color,i)
    else c.copy(m.color??C(0xffffff))
    const cell=(Math.round(v.x*12)+48)*16384+(Math.round(v.y*12)+32)*128+Math.round(v.z*12)+48
    const code=cell*0x1000000+((c.r*254|0)*65536+(c.g*254|0)*256+(c.b*254|0))
    let dst=lookup.get(code)
    if(dst===undefined){
     dst=batch.xyz.length/3
     lookup.set(code,dst)
     n.fromBufferAttribute(normal,i).applyNormalMatrix(transform)
     batch.xyz.push(v.x,v.y,v.z)
     batch.normal.push(n.x,n.y,n.z)
     batch.rgb.push(c.r,c.g,c.b)
    }
    vertices[i]=dst+1
    return dst
   }
   const index=geometry.index?.array
   for(let i=0;i<(index?.length??position.count);i+=3){
    const a=vertex(index?index[i]:i),b=vertex(index?index[i+1]:i+1),c=vertex(index?index[i+2]:i+2)
    if(a!==b&&a!==c&&b!==c)batch.index.push(a,b,c)
   }
  })
 }
 for(const {mat,xyz,rgb,normal,index} of batches.values()){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(index)
  mesh(result,geo,mat)
 }
 return result
}
