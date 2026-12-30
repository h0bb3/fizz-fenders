// ID zero is an empty pocket. Use the same names on the host and phone.
const items=[
 null,
 {name:'Cap Quake',color:0xff275a,use:capQuake},
 {name:'Straw Jets',color:0x00c5f9,use:strawJets}
]
// Wide first rack, then pairs staggered with the triple racks. The middle of
// the road stays open at the pairs so you have to choose a flavor.
const drinkRacks=[
 [[-5.35,0,5.35],[2,1,2]],
 [[-2.8,2.8],[1,2]],
 [[-4.8,0,4.8],[2,1,2]],
 [[-2.8,2.8],[2,1]],
 [[-3.4,1.1,5.6],[1,2,1]],
 [[-2.8,2.8],[1,2]]
]
function stockDrinks(place){
 for(const [j,[xs,ids]] of drinkRacks.entries())xs.forEach((x,i)=>place(circuits[zone].drinks[j],x,ids[i]))
}

function inRange(p,o){
 return !trial&&!o.finish&&o!==p&&abs(o.s-p.s)<=59&&o.spin<=.01
}
function fire(p){
 if(!p.item)return
 items[p.item].use(p)
 p.item=0
}
function capQuake(p){
  p.pulse=.94
  let hits=0,countered=false
  for(let o of cars){
   if(!inRange(p,o))continue
   if(o.guard>0){
    o.blocked++;o.deflect=.5;burst(o,ice,23)
    alertHUD(o,'POP BLOCK!',1);sound(886,.33,'sine',1354)
    continue
   }
   if(chase)tag(p,o,true)
   if(o===shaker){
    shaker=null;warning=0;countered=true;p.blocked++;burst(o,gold,14)
   }
   hits++;o.spin=.68;o.v*=.53;o.vx=(o.x>p.x?1:-1)*10;o.boost=o.surf=o.jet=0;o.pressure=o.drift=0
   burst(o,0xff3d79,24)
   if(o.human&&!chase)alertHUD(o,'CAP HIT!',.76)
  }
  p.hitCount+=hits;popBoost(p,.57)
  if(p===shaker){sound(172,.54,'sawtooth',31,.14);noise(.48,.27,970)}
  if(p.human){alertHUD(p,countered?'COUNTER!':hits?(holder===p?'CAPPED!  ×':'QUAKE!  ×')+hits:'CAP QUAKE!',.86);noise(.63,.39,840);sound(270,.5,'sawtooth',31,.14);shake=.22}
}
function strawJets(p){
 p.jet=1.77;popBoost(p,1.77)
 if(p.human)alertHUD(p,'STRAW JETS!',1.25)
}

function collectDrink(p){
 if(p.human&&!p.item){
  for(let d of drinks)if(!d.reset&&abs(mod(p.s,lengthM)-d.s)<1.9&&abs(p.x-d.x)<(d.s===37?2.16:1.88)){
   p.item=d.item;d.reset=3;burst(p,d.item===1?punch:ice,22);sound(636,.34,'triangle',1480);break
  }
 }
 // Rivals can take a blue jet when trailing. Each can remains available
 // for the human players, which keeps the back row in the game.
 if(!p.human&&!p.jet&&!p.boost&&player.s-p.s>12){
  for(const d of drinks)if(!d.reset&&d.item===2&&abs(mod(p.s,lengthM)-d.s)<1.9&&abs(p.x-d.x)<2.13){
    p.item=2;fire(p);break
  }
 }
}
// One rival can wind up a Cap Quake per lap, from a real pickup.
// A fresh drift boost protects you. Quaking the rival first cancels it.
function rivalDrink(dt){
 if(chase||trial||laps<2||seats!==1)return
 if(shaker){
  warning-=dt
  if(shaker.spin||shaker.finish||player.finish||abs(shaker.s-player.s)>59){shaker=null;warning=0;return}
  if(warning<=0){
   if(inRange(shaker,player)){shaker.item=1;fire(shaker)}
   shaker=null;warning=0
  }
  return
 }
 if(armedLap>=player.lap||mod(player.s,lengthM)<225||player.s>=finishLine-245||rankOf(player)>2)return
 for(let o of cars){
  if(o.human||o.spin||o.finish||o.s>player.s+9||o.s<player.s-49)continue
  if(!drinks.some(d=>d.item===1&&!d.reset&&abs(d.s-mod(o.s,lengthM))<1.6&&abs(o.x-d.x)<2.06))continue
  shaker=o;player.warned++;armedLap=player.lap;warning=fuse
  sound(563,.36,'sawtooth',206,.07)
  break
 }
}
