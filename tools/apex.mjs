// List every bend of every course: node tools/apex.mjs
// A bend is a run of |k| above .006 of one sign, k smoothed over 6 m each way. Each line gives its span in metres from
// the start, the inside (x>0 is the right-hand side) and the stations where |k| peaks, with a second peak where a long
// bend tightens again after easing below 85 %.
import {readFileSync} from 'node:fs'
import {runInThisContext} from 'node:vm'
globalThis.window=globalThis
runInThisContext(readFileSync('three.min.js','utf8'))
const api=new Function([readFileSync('art.js','utf8').split('function group(')[0],readFileSync('tracks.js','utf8'),readFileSync('bay.js','utf8').split('let zone=0')[0],'return {circuits,plotCircuit}'].join('\n'))()
for(const [zi,c] of api.circuits.entries()){
 const t=api.plotCircuit(c),F=t.frames,n=F.length,L=t.lengthM,ds=L/n,w=Math.round(6/ds)
 const k=F.map((_,i)=>{let a=0;for(let j=-w;j<=w;j++)a+=F[(i+j+n)%n].k;return a/(2*w+1)})
 // start the scan on a straight
 let i0=0;while(Math.abs(k[i0])>.004&&i0<n)i0++
 const bends=[];let cur=null
 for(let q=0;q<=n;q++){const i=(i0+q)%n,v=k[i],on=Math.abs(v)>.006
  if(on&&cur&&Math.sign(v)!==cur.sign){bends.push(cur);cur=null}
  if(on){if(!cur)cur={sign:Math.sign(v),from:i,idx:[]};cur.idx.push(i)}else if(cur){bends.push(cur);cur=null}}
 console.log(`#${zi} ${c.name}, ${L.toFixed(0)} m, jump lip ${t.jumpS.toFixed(0)}${isFinite(t.diveIn)?', dive '+Math.round(t.diveIn)+'-'+Math.round(t.diveOut):''}`)
 for(const b of bends){
  const len=b.idx.length*ds;if(len<25)continue
  const a=b.idx.map(i=>Math.abs(k[i])),top=Math.max(...a)
  // peaks: local maxima at least 60% of the top, separated by a dip below 85% of the lower peak
  const peaks=[];for(let j=1;j<a.length-1;j++)if(a[j]>=a[j-1]&&a[j]>a[j+1]&&a[j]>.6*top)peaks.push(j)
  const kept=[];for(const p of peaks){const last=kept[kept.length-1];if(last===undefined){kept.push(p);continue}
   const dip=Math.min(...a.slice(last,p+1));if(dip<.85*Math.min(a[last],a[p])&&(p-last)*ds>30)kept.push(p);else if(a[p]>a[last])kept[kept.length-1]=p}
  const S=i=>Math.round(i*ds)
  console.log(`  ${b.sign>0?'RIGHT':'LEFT '} s ${S(b.idx[0])}-${S(b.idx[b.idx.length-1])} (${Math.round(len)} m), inside x${b.sign>0?'>0':'<0'}: `+kept.map(p=>`peak s ${S(b.idx[p])} R ${Math.round(1/a[p])} m`).join('; ')+(kept.length>1?'  <- tightens again':''))
 }
}
