// HOLD THAT POSE! A Still Soda is a photographer's trick, and this is what the photographer sees:
// viewfinder corners on everyone in the picture, then a snapshot of each one who was caught.
const snapWait=1.7,albums=[],prints=[]
// One sepia print of each driver, made during the countdown: a filter at the click costs a frame.
function developPrint(id){
 const pose=new DOMParser().parseFromString(portraits[id],'text/html').querySelector('img')
 const print=prints[id]=document.createElement('canvas'),image=new Image()
 print.width=print.height=128
 image.onload=()=>{
  const pen=print.getContext('2d',{willReadFrequently:true}),side=min(image.width,image.height)
  pen.fillStyle='#e8c88e';pen.fillRect(0,0,128,128)
  pen.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,128,128)
  const sheet=pen.getImageData(0,0,128,128),d=sheet.data
  for(let i=0;i<d.length;i+=4){
   const grey=(d[i]*.35+d[i+1]*.5+d[i+2]*.15)/255
   d[i]=30+grey*226;d[i+1]=16+grey*212;d[i+2]=22+grey*140
  }
  pen.putImageData(sheet,0,0)
 }
 image.src=pose.src
}
// Called for each player's view, after its camera has moved. p is the player who looks. A look back
// hides the corners, since the rivals are out of sight, but the snapshots go on.
function snapshots(p,racing,ahead){
 const album=albums[p.i]??={aim:new Map(),caught:new Map()}
 if(album.box?.isConnected===false||album.time>time||!racing)clearAlbum(album)
 album.time=time
 if(!racing)return
 const blank=cars.find(o=>!prints[o.id])
 if(blank)developPrint(blank.id)
 for(const o of cars){
  const aimed=o.threat?.from===p&&o.threat.id===6,seen=album.aim.get(o.i)
  if(aimed&&!seen){
   const corners=document.createElement('div')
   corners.className='finder'
   page(album,p).append(corners);album.aim.set(o.i,corners)
  }
  if(!aimed&&seen&&!album.caught.has(o.i)){
   if(o.stuck){
    // Click. The corners stay on the rival for as long as he does.
    seen.classList.add('click')
    const photo=document.createElement('figure'),face=document.createElement('canvas'),name=document.createElement('figcaption')
    face.width=face.height=128;face.getContext('2d').drawImage(prints[o.id],0,0)
    name.textContent=roster[o.id].name;photo.append(face,name)
    photo.style.setProperty('--tilt',[-5,4,-2,6,-4][album.caught.size%5]+'deg')
    album.roll.append(photo);album.caught.set(o.i,{photo,until:time+snapWait})
   }else{seen.remove();album.aim.delete(o.i)}
  }
  if(album.aim.has(o.i))focus(album.aim.get(o.i),o,p,ahead&&(aimed||o.stuck>0))
 }
 for(const [i,{photo,until}] of album.caught)if(time>until){
  photo.remove();album.aim.get(i)?.remove()
  album.caught.delete(i);album.aim.delete(i)
 }
}
function page(album,p){
 if(!album.box){
  album.box=document.createElement('div');album.box.className='snaps'
  album.roll=document.createElement('div');album.roll.className='roll'
  album.box.append(album.roll);huds[p.i]('hud').append(album.box)
 }
 return album.box
}
function clearAlbum(album){
 album.box?.remove();album.box=undefined
 album.aim.clear();album.caught.clear()
}
// The corners follow head and kart, and never get too small to see.
function focus(corners,o,p,on){
 const lens=cams[p.i],up=1.9+(o.kart.pilot.toon?.tall||0)*.4,at=y=>o.obj.localToWorld(V(0,y+o.kart.rig.position.y,0)).project(lens)
 const middle=at(up),top=at(up*2)
 const show=on&&o.obj.visible&&middle.z<1&&abs(middle.x)<1.1&&abs(middle.y)<1.1
 corners.hidden=!show
 if(!show)return
 corners.style.left=((middle.x+1)*50).toFixed(2)+'%';corners.style.top=((1-middle.y)*50).toFixed(2)+'%'
 corners.style.height=clamp(abs(top.y-middle.y)*105,11,64).toFixed(2)+'%'
}
