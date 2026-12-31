#!/bin/bash
set -eu
set -o pipefail
cd "$(dirname "$0")/.."
# What happened in a slow frame: ZONE=5 VIEWS=4 nice -n 19 bash tools/stall.sh
# Drives the opening of tools/profile.sh in real time and prints, for every frame whose interval exceeds SLOW ms
# (default 40), the race time, the leader's distance, the interval, the script time, any long task of the main
# thread that overlaps it, the change in programs, geometries and textures, the cues sent and the meshes drawn for
# the first time in that frame and in the two before it. A stall with a long task is the main thread (script,
# decoding, garbage). The browser reports a long task only from 50 ms, so a slow frame under that with none proves
# nothing; a longer one with none and little script time points to the graphics side, and the first draws and cues
# name the suspect.
# FROM=3.8 TO=5.2 also prints every eventful frame between those race seconds, slow or not, so a machine that
# does not stall can still say what happens there. HASH passes a fragment, e.g. HASH='#seed=5&sound=synth'.
export REAL=1
n=${VIEWS:-4}
case "$n" in
 1) base=ArrowUp ;;
 2) base=ArrowUp+KeyW ;;
 3) base=ArrowUp+KeyW+KeyI ;;
 4) base=ArrowUp+KeyW+KeyI+Numpad8 ;;
 *) echo "Choose one to four views" >&2; exit 2 ;;
esac
course=()
if [[ ${ZONE:-0} != 0 ]];then
 [[ $ZONE =~ ^[1-9][0-9]*$ ]] || exit 2
 course+=("=if(circuits[$ZONE].arena)selectMode(2);selected=$ZONE;reset();true" :.3)
fi
nice -n 19 node tools/drive.mjs "Digit$n:.15" "${course[@]}" \
"assert=seats===$n&&zone===${ZONE:-0}" \
'=window.stall={rows:[],tasks:[]}
const main=frame,sent=cue,first=[],cues=[]
let previous=0,counts=""
new PerformanceObserver(list=>{for(const e of list.getEntries())stall.tasks.push([e.startTime,e.duration])}).observe({entryTypes:["longtask"]})
cue=function(name,p,x){cues.push(name+(p?"@"+p.i:"")+(typeof x==="number"&&x?":"+x:""));return sent(name,p,x)}
// Every drawn object passes here unless it has a hook of its own.
T.Object3D.prototype.onBeforeRender=function(){
 if(this.userData.drawn)return
 this.userData.drawn=true
 if(state!=="playing"||countdown>0||!this.geometry)return
 const g=this.geometry,m=this.material
 if(!g.boundingSphere)g.computeBoundingSphere()
 const at=g.boundingSphere.center.clone().applyMatrix4(this.matrixWorld).toArray().map(Math.round)
 first.push("v"+(g.attributes.position?.count||0)+(this.isInstancedMesh?"x"+this.count:"")+" "+(m.type||"").replace("Material","")+
  (m.color?" #"+m.color.getHexString():"")+(m.map?" map":"")+(m.transparent?" clear":"")+" r"+Math.round(g.boundingSphere.radius)+" at "+at)
}
renderer.setAnimationLoop(t=>{
 const before=performance.now()
 main(t)
 const info=renderer.info,now=[info.programs.length,info.memory.geometries,info.memory.textures].join("/")
 if(state==="playing"&&countdown===0)stall.rows.push({time,s:Math.round(player.s),gap:t-previous,js:performance.now()-before,at:before,
  counts:now===counts?"":counts+" > "+now,cues:cues.splice(0),first:first.splice(0)})
 else{cues.length=0;first.length=0}
 counts=now;previous=t
})
true' Enter:.14 "${base}:4.0" "${base}+Space+ArrowRight:1.55" "${base}+KeyX:1" \
"${base}+ArrowRight+Space:1.49" "${base}:1" "${base}+ArrowLeft+Space:1.44" "${base}+KeyX:1" \
"=const slow=${SLOW:-40},from=${FROM:-1e9},to=${TO:-0},rows=stall.rows,out=[]
const line=(r,i)=>{
 const task=stall.tasks.filter(([start,length])=>start<r.at+r.js&&start+length>r.at-r.gap).reduce((a,b)=>a+b[1],0)
 const near=rows.slice(Math.max(0,i-2),i+1)
 return r.time.toFixed(2)+' s, at '+r.s+' m: interval '+r.gap.toFixed(0)+' ms, script '+r.js.toFixed(0)+' ms, long task '+task.toFixed(0)+' ms'+
  (r.counts?', programs/geometries/textures '+r.counts:'')+
  '\n   cues: '+(near.flatMap(a=>a.cues).join(' ')||'none')+
  '\n   first drawn: '+(near.flatMap(a=>a.first).slice(0,12).join(' | ')||'nothing')
}
rows.forEach((r,i)=>{
 if(i&&r.gap>slow)out.push('SLOW '+line(r,i))
 else if(r.time>=from&&r.time<=to&&(r.cues.length||r.first.length||r.counts))out.push('     '+line(r,i))
})
circuits[zone].name+', '+views+' views, '+rows.length+' frames, '+rows.filter((r,i)=>i&&r.gap>slow).length+' over '+slow+' ms, longest '+
 Math.max(...rows.slice(1).map(r=>r.gap)).toFixed(0)+' ms, long tasks '+stall.tasks.length+'\n'+out.join('\n')" 2>&1 | grep -av "^Passed\|Network filter\|^true$"
