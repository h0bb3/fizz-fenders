// For every course, the stretches outside its dive where an edge of the road lies under the water: node tools/wet.mjs
// A few metres beside a dive are the road coming up through the surface. Anything longer drowns a kart on that lane.
// An argument names a folder with an earlier version of the game to compare with.
import {readFileSync} from 'node:fs'
import {runInThisContext} from 'node:vm'
globalThis.window=globalThis
const root=process.argv[2]||'.'
runInThisContext(readFileSync(root+'/three.min.js','utf8'))
const api=new Function([readFileSync(root+'/art.js','utf8').split('function group(')[0],readFileSync(root+'/tracks.js','utf8'),readFileSync(root+'/bay.js','utf8').split('let zone=0')[0],'return {circuits,plotCircuit}'].join('\n'))()
for(const [z,c] of api.circuits.entries()){
 const t=api.plotCircuit(c),F=t.frames,n=F.length,L=t.lengthM,out=[]
 let run=null
 for(let i=0;i<n;i++){
  const f=F[i],s=i*L/n,low=Math.min(f.p.y+f.r.y*9.6,f.p.y-f.r.y*9.6),dry=!(f.p.y<-4)
  if(dry&&low<-4){run??={from:s,deep:0,at:s,side:0};run.to=s;if(-4-low>run.deep){run.deep=-4-low;run.at=s;run.side=f.r.y>0?-1:1;run.bank=f.angle*57.3;run.y=f.p.y}}
  else if(run){out.push(run);run=null}
 }
 if(run)out.push(run)
 console.log(z,c.name,'lap',L.toFixed(0),'dive',t.diveIn,t.diveOut,'bank x',c.bank||1)
 for(const r of out)console.log('   edge under water',r.from.toFixed(0),'to',r.to.toFixed(0),'m ('+(r.to-r.from).toFixed(0)+' m), deepest',r.deep.toFixed(1),'m under at',r.at.toFixed(0),'m on the',r.side>0?'right':'left','edge, centre y',r.y.toFixed(1),'bank',r.bank.toFixed(0))
}
