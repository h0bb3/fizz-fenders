// Trusted LAN transport. All gameplay and seat selection live in party.js.
const padsParam=new URLSearchParams(location.search).get('party')
function connectPads(){
 if(!padsParam)return
 const stream=new EventSource('events?party='+encodeURIComponent(padsParam))
 const last=[0,0,0,0]
 shareGauges(()=>connectedPads.size>0)
 stream.onmessage=event=>{
  const msg=JSON.parse(event.data),{seat,bits}=msg
  if(msg.url){
   $('join').hidden=false
   $('joinURL').textContent=msg.url
   if(msg.qr){$('qr').src='join.png?party='+encodeURIComponent(padsParam);$('qr').hidden=false}
   return
  }
  if(seat<0||seat>3)return
  last[seat]=performance.now()
  setPad(seat,bits)
 }
 setInterval(()=>{
  for(let i=0;i<4;i++)if(performance.now()-last[i]>660){
   dropPad(i)
  }
 },160)
}

// Reply to each pad's regular check-in with its own drink and drift gauge.
// Send only changed readings while someone is connected. Inputs use SSE
// independently, so a delayed reading cannot hold up the next steering event.
function shareGauges(active){
 let posted='',busy=false
 setInterval(async()=>{
  if(!active()||busy)return
  const body=JSON.stringify(padGauges())
  if(body===posted)return
  busy=true
  try{
   const res=await fetch('gauges?party='+encodeURIComponent(padsParam),{
    method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(900)
   })
   if(res.ok)posted=body
  }catch{}
  busy=false
 },67)
}
