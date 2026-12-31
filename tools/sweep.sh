#!/bin/bash
# Sweep a course for scenery that stands in the road: ZONE=3 bash tools/sweep.sh
# Rays run along the whole lap, across the road's width plus a metre beyond the rail, from 1.2 to 6 m up (to 11 m
# through the glide), and every solid they meet is listed: what it is, its paint, the stations, the lateral lanes, the
# heights and the first place. Expect pickups, the glide tab and its ring, and the sea surface.
# The start arch, dive gates and roadside boards belong in the +-10.6 lanes only.
# Anything else in the lanes from -8.5 to 8.5 stands where a kart or its camera goes.
# TOP=6.5 adds a row of rays at that height along the whole lap, for the rule that nothing hangs lower over a road.
set -eu
cd "$(dirname "$0")/.."
z=${ZONE:-0}; step=${STEP:-3}
setup="=(()=>{window.S={hits:[],s:0,step:$step,ids:new Map()};
 const skip=new Set();for(const p of cars)p.obj.traverse(o=>skip.add(o));
 S.targets=[];scene.traverse(o=>{if((o.isMesh||o.isInstancedMesh)&&!skip.has(o)&&o!==sky&&o.visible)S.targets.push(o)});
 scene.updateMatrixWorld(true);
 S.name=o=>{if(S.ids.has(o))return S.ids.get(o);let path=[],n=o;while(n&&n!==scene){path.unshift(n.parent?n.parent.children.indexOf(n):-1);n=n.parent}
  const m=o.material,id=(o.isInstancedMesh?'inst':'mesh')+' '+o.geometry.type.replace('Geometry','')+' v'+o.geometry.attributes.position.count+' '+m.type.replace('Material','')+' #'+(m.color?m.color.getHexString():'')+(m.map?' map':'')+(m.transparent?' transparent':'')+' path '+path.join('.');
  S.ids.set(o,id);return id};
 S.run=n=>{const ray=new T.Raycaster(),end=Math.min(lengthM,S.s+n*S.step);
  for(;S.s<end;S.s+=S.step)for(const x of [-10.6,-8.5,-6.4,-4.25,-2.1,0,2.1,4.25,6.4,8.5,10.6])for(const h of [1.2,3.5,6,8.5,11${TOP:+,$TOP}]){
   if(Math.abs(x)>9&&h<3)continue
   if((h===8.5||h===11)&&!(S.s>jumpS-10&&S.s<jumpS+glideSeconds()*66+15))continue
   const a=track(S.s,x,h).p,b=track(S.s+S.step,x,h).p,d=b.clone().sub(a),len=d.length();ray.set(a,d.normalize());ray.far=len;
   for(const hit of ray.intersectObjects(S.targets,false)){
    let col='';const g=hit.object.geometry.attributes.color;if(g&&hit.face)col=' paint '+new T.Color(g.getX(hit.face.a),g.getY(hit.face.a),g.getZ(hit.face.a)).getHexString();
    S.hits.push([S.name(hit.object)+col,Math.round(S.s),x,h,Math.round(hit.point.x),Math.round(hit.point.y),Math.round(hit.point.z)])}}
  return S.s>=lengthM};
 return S.targets.length+' meshes, lap '+Math.round(lengthM)})()"
calls=()
for i in $(seq 1 60); do calls+=("=S.run(8)"); done
report='=(()=>{const by=new Map();for(const [id,s,x,h,px,py,pz] of S.hits){let e=by.get(id);if(!e)by.set(id,e={n:0,s:new Set(),x:new Set(),h:new Set(),at:[px,py,pz]});e.n++;e.s.add(s);e.x.add(x);e.h.add(h)}
 return "done to "+Math.round(S.s)+"\n"+[...by].map(([id,e])=>{const ss=[...e.s].sort((a,b)=>a-b),runs=[];let a=ss[0],b=a;for(const v of ss.slice(1)){if(v-b>S.step*2){runs.push(a===b?a:a+"-"+b);a=v}b=v}runs.push(a===b?a:a+"-"+b);
  return e.n+"x "+id+" | s "+runs.slice(0,14).join(",")+(runs.length>14?",… ("+runs.length+" stretches)":"")+" | x "+[...e.x].sort((a,b)=>a-b).join(" ")+" | h "+[...e.h].sort().join(",")+" | first at "+e.at.join(",")}).join("\n")})()'
nice -n 19 node tools/drive.mjs "=selected=$z;reset();true" Enter:.1 ArrowUp:1 "$setup" "${calls[@]}" "$report" 2>&1 | grep -v "^Passed\|^1$\|^true$\|^false$\|UNMASKED\|Network filter" || true
