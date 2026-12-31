// The seven drinks as big pictures, one object each and what it does to somebody. The same objects
// are in the driver's hand (toon.js). #drinks=0 shows the printed seals and the can of pressure instead.
const bigDrinks=launchParam('drinks')!=='0'
// 420 units square, drawn in ink and flat paint like the drivers, with a cream edge so that it reads
// on any ground. Nothing here may look like another game's item: no box, no question mark, no star.
function drinkCard(id,size=320){
 const sheet=()=>{const e=document.createElement('canvas');e.width=e.height=size;const c=e.getContext('2d');c.scale(size/420,size/420);c.translate(210,210);c.lineCap=c.lineJoin='round';return [e,c]}
 const [art,c]=sheet(),ink='#191432',cream='#fff6d8',paper='#e9d3a4'
 const P=d=>new Path2D(d),line=(p,w=9,col=ink)=>{c.lineWidth=w;c.strokeStyle=col;c.stroke(p)}
 // Paint, a crescent of shade at the lower right, a line round it.
 const shape=(p,col,dark,w=9,dx=-11,dy=-9)=>{
  c.save();c.clip(p);c.fillStyle=dark||col;c.fill(p);if(dark){c.translate(dx,dy);c.fillStyle=col;c.fill(p)}c.restore();if(w)line(p,w)}
 const oval=(x,y,a,b=a,turn=0)=>{const p=new Path2D();p.ellipse(x,y,a,b,turn,0,TAU);return p}
 const at=(x,y,turn,f)=>{c.save();c.translate(x,y);c.rotate(turn);f();c.restore()}
 const poly=pts=>{const p=new Path2D();pts.forEach(q=>p.lineTo(...q));p.closePath();return p}
 // A tube along points, in stripes when it gets two colours. Its ends are open like a straw's.
 const tube=(pts,w,col,col2,step=26)=>{
  const walk=[];let left=0
  for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[x,y]=pts[i],l=Math.hypot(x-a,y-b);for(let k=0;k<l;k+=2)walk.push([a+(x-a)*k/l,b+(y-b)*k/l])}
  walk.push(pts.at(-1));const all=poly2(walk);c.lineCap='butt';line(all,w+18);line(all,w,col)
  if(col2)for(let i=0;i*2<walk.length*2;i+=step){const s=walk.slice(i,i+step/2+1);if(s.length>1)line(poly2(s),w,col2)}
  c.lineCap='round';line(all,w*.13,'#ffffff66')}
 const poly2=pts=>{const p=new Path2D();pts.forEach(q=>p.lineTo(...q));return p}
 const bez=(a,b,d,e,n=40)=>Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return [0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*d[k]+t*t*t*e[k])})
 const tyre=(x,y,r,turn)=>at(x,y,turn,()=>{shape(oval(0,0,r,r*.92),'#3a3458',ink,8);shape(oval(0,0,r*.5,r*.46),cream,paper,6);line(P(`M${-r*.18} 0H${r*.18}M0 ${-r*.17}V${r*.17}`),5)})
 const bubble=(x,y,r,col=cream)=>{shape(oval(x,y,r),col,null,7);line(P(`M${x-r*.45} ${y-r*.2}Q${x-r*.35} ${y-r*.5} ${x-r*.05} ${y-r*.52}`),4,'#fff')}
 const dash=(...d)=>{for(const s of d)line(P(s),9)}
 switch(id){
 case 1:{ // Cap Quake: a crown cap lands on its edge, the road cracks and somebody's wheel flies off
  shape(P('M-166 92Q-150 60 -86 66L78 62Q150 60 168 92Q150 140 46 146L-60 148Q-156 138 -166 92Z'),'#cbb7d8','#8f7aa8',10,0,-14)
  for(const d of ['M-44 96L-76 88L-92 108L-132 104','M-20 112L-36 126L-30 144','M34 106L52 122L42 142','M58 92L88 98L104 84L136 96'])line(P(d),10)
  at(-14,-22,-.32,()=>{
   // The flared skirt with its 21 flutes, and the smooth lid on it, a little to one side.
   const rim=[],n=21;for(let i=0;i<n*4;i++){const a=i/n/4*TAU,r=[117,129,133,129][i%4];rim.push([Math.cos(a)*r*.93+5,Math.sin(a)*r+7])}
   shape(poly(rim),'#ff375f','#b01343',10,-13,-11)
   for(let i=0;i<n;i++){const a=i/n*TAU;line(P(`M${Math.cos(a)*92*.93+2} ${Math.sin(a)*92+3}L${Math.cos(a)*112*.93+5} ${Math.sin(a)*112+7}`),6)}
   shape(oval(-3,-4,86,93),'#ff6f89','#e02350',9,-8,-8)
   shape(oval(0,0,45,49),cream,paper,8,-6,-6);shape(oval(0,0,17,19),'#ff375f','#b01343',8,-4,-4)
   line(P('M-66 -44Q-54 -64 -34 -74'),9,'#fff')})
  tyre(136,-104,36,.4);dash('M98 -78L112 -88','M112 -48L126 -64')
  dash('M-160 -8Q-176 24 -166 52','M144 -8Q158 14 152 42')
  break}
 case 2:{ // Straw Jets: two straws strapped together, fizz out of the back
  at(12,-10,.76,()=>{
   for(const [x,y,r] of [[-30,168,20],[34,172,22],[2,186,17],[-60,148,24],[62,150,25],[0,150,30],[-34,120,29],[34,120,29]])shape(oval(x,y,r),cream,'#a9e2ff',9,-5,-6)
   for(const x of [-27,27]){
    tube([[x,86],[x,-168]],34,'#18a8ff',cream,40)
    shape(oval(x,-168,26,10),'#d9f2ff',null,8)}
   shape(P('M-60 -22H60V10H-60Z'),'#ffce35','#d89410',9,0,-9);shape(P('M-13 -30H13V18H-13Z'),cream,paper,8)
   line(P('M-40 112Q-34 100 -22 104M-8 142Q0 130 12 136M46 142Q56 134 64 142'),6,'#58c1ff')})
  dash('M-116 -72L-48 -138','M-152 -82L-106 -127','M58 128L112 76','M104 144L146 104')
  break}
 case 3:{ // Hic-Hop: a hiccup hops from one to the next
  shape(P('M-118 34Q-150 -30 -112 -86Q-66 -142 18 -132Q104 -122 112 -52Q116 20 40 38Q4 47 -30 45L-104 104L-82 40Q-104 44 -118 34Z'),'#a4ee1f','#5fae0b',10,-9,-13)
  const say=(d,w)=>{line(P(d),w+17);line(P(d),w,cream)}
  say('M-88 -78L-82 6M-46 -84L-40 4M-86 -34L-44 -40M-10 -86L-6 2M62 -72Q28 -98 24 -44Q24 14 66 -10',15)
  say('M91 -88L89 -36M88 -8L88 -7',14)
  line(P('M-94 -98Q-60 -122 -14 -120'),8,'#fff')
  shape(P('M58 108Q50 78 82 70Q132 62 140 94Q144 128 104 130L76 146L80 128Q62 124 58 108Z'),cream,'#d8efae',9,-5,-6)
  line(P('M80 92V112M80 102H93M94 92V112M107 101V112M107 91V91M126 101Q114 98 115 106Q116 114 127 111'),6)
  for(const [x,y,r] of [[-60,130,5],[-46,112,6],[-26,99,7],[-3,94,8],[21,98,9]]){c.fillStyle=ink;c.fill(oval(x,y,r))}
  break}
 case 4:{ // Rewind Root: a root that has turned round, and takes somebody back the way they came
  const pts=[];for(let a=-2.8;a>-7.6;a-=.05){const k=(-2.8-a)/4.8,r=112+7*Math.sin(a*5)*(1-k*.4);pts.push([Math.cos(a)*r+6,Math.sin(a)*r+4,14+13*k])}
  const root=(grow,col)=>{for(let i=1;i<pts.length;i++){const [x,y,r]=pts[i-1],[X,Y]=pts[i];c.lineWidth=(r+grow)*2;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}}
  const twig=d=>{line(P(d),30);line(P(d),13,'#b45cff')}
  twig('M-98 -28Q-132 -34 -156 -14');twig('M-98 -36Q-124 -66 -160 -66');twig('M-92 -40Q-104 -84 -138 -106');twig('M-88 74Q-112 104 -146 106');twig('M72 96Q88 128 118 138')
  root(9,ink);root(0,'#7d2bd0');c.save();c.translate(-4,-5);root(-5,'#b45cff');c.restore()
  for(const i of [14,26,40,53,66,78]){const [x,y,r]=pts[i],[X,Y]=pts[i+2],nx=-(Y-y),ny=X-x,l=Math.hypot(nx,ny);line(P(`M${x+nx/l*r*.8} ${y+ny/l*r*.8}Q${x} ${y} ${x-nx/l*r*.1+(X-x)} ${y-ny/l*r*.1+(Y-y)}`),6)}
  const [ex,ey]=pts.at(-1),[fx,fy]=pts.at(-9);at(ex,ey,Math.atan2(ey-fy,ex-fx),()=>shape(P('M-22 -54L78 0L-22 54Q0 0 -22 -54Z'),'#ffce35','#dd9612',11,-5,-9))
  tyre(6,6,50,.2)
  break}
 case 5:{ // Bendy Straw: a crook that has caught somebody's wheel
  tyre(74,64,50,.2)
  const stem=bez([-92,146],[-88,70],[-84,20],[-78,-40]),bend=bez([-78,-40],[-68,-128],[56,-150],[74,-56],60),tip=bez([74,-56],[80,-20],[82,10],[74,36])
  tube([...stem,...bend.slice(1),...tip.slice(1)],40,'#ff8215',cream,40)
  for(let i=6;i<56;i+=8){const [x,y]=bend[i],[X,Y]=bend[i+1],l=Math.hypot(X-x,Y-y),nx=-(Y-y)/l,ny=(X-x)/l;line(P(`M${x+nx*31} ${y+ny*31}L${x-nx*31} ${y-ny*31}`),19);line(P(`M${x+nx*29} ${y+ny*29}L${x-nx*29} ${y-ny*29}`),9,'#ffa345')}
  c.save();c.beginPath();c.rect(0,34,160,60);c.clip();c.restore()
  shape(oval(73,38,27,11,-.15),'#a83e00',null,8)
  dash('M4 104L-28 116','M-2 74L-38 80','M14 132L-12 146')
  break}
 case 6:{ // Still Soda: gone flat, and everybody stands still. The straws make a pause sign.
  for(const x of [-34,34])shape(P(`M${x-21} -178H${x+21}V-20H${x-21}Z`),cream,paper,10,-10,0)
  const glass=P('M-108 -92L-76 142Q0 170 76 142L108 -92Q0 -66 -108 -92Z')
  shape(glass,'#e8f6ff','#a9cbe4',11,-12,0)
  c.save();c.clip(glass);shape(P('M-140 -46H140V190H-140Z'),'#ffc61e','#d98a00',0,-28,0);line(P('M-140 -46H140'),10);c.restore();line(glass,11)
  for(const x of [-34,34])shape(P(`M${x-22} -18H${x+22}V108H${x-22}Z`),ink,null,5)
  line(P('M-80 -62L-62 92'),10,'#ffffffcc')
  dash('M-176 156H-100','M100 156H176')
  break}
 case 7:{ // Flip Top: the stopper flips, and what was thrown bounces off the foam
  shape(P('M-34 -30Q-74 -92 -14 -122Q2 -172 58 -152Q112 -172 124 -112Q166 -82 138 -34Q156 20 104 30Q62 62 24 34Q-28 36 -34 -30Z'),cream,'#a8e8df',11,-10,-11)
  line(P('M10 -84Q28 -112 54 -98M66 -40Q92 -40 96 -68M22 -26Q34 -10 52 -18'),8,'#6fcabb')
  at(-46,14,0,()=>{
   shape(P('M-72 152V82Q-72 42 -36 20L-28 -40H28L36 20Q72 42 72 82V152Z'),'#13cdb0','#067f72',11,-15,0)
   shape(P('M-40 -60H40V-32H-40Z'),'#0c9c8b','#066a60',10,0,-7)
   shape(oval(0,94,44,36),cream,paper,9,-5,-6);shape(oval(-8,102,13),'#8fe9dc',null,6);shape(oval(12,82,9),'#8fe9dc',null,6)
   line(P('M-52 74Q-50 58 -34 46'),9,'#fff')
   line(P('M-36 -20Q-92 -34 -102 -92'),19);line(P('M-36 -20Q-92 -34 -102 -92'),7,'#d7dcea')
   at(-104,-116,-.45,()=>{shape(P('M-38 14Q-40 -36 0 -38Q40 -36 38 14Z'),cream,paper,10);shape(P('M-28 14H28V34H-28Z'),'#ff5c4a','#b82a22',9)})})
  const back='M160 28L100 70L150 124',head='M104 128L154 128L158 80';for(const d of [back,head])line(P(d),36);for(const d of [back,head])line(P(d),17,'#ff375f')
  break}
 }
 // The edge: the whole outline once more in cream and once more in ink, behind the drawing.
 const [out,o]=sheet(),mask=(col,r)=>{
  const [m,k]=sheet();k.setTransform(1,0,0,1,0,0);for(const f of [1,.55])for(let a=0;a<TAU;a+=PI/18)k.drawImage(art,Math.cos(a)*r*f*size/420,Math.sin(a)*r*f*size/420)
  k.globalCompositeOperation='source-in';k.fillStyle=col;k.fillRect(0,0,size,size);o.drawImage(m,0,0)}
 o.setTransform(1,0,0,1,0,0)
 mask(ink,20);mask(cream,14);o.drawImage(art,0,0)
 return out
}
