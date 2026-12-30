// The counter is optional. Only retain early starts while its script loads.
const recordStart=(()=>{
 let starts=0,pending=[]
 function send(path,title){
  try{
   if(pending&&!window.goatcounter?.count){
    if(pending.length<24)pending.push([path,title])
    return
   }
   window.goatcounter.count({path, title, event: true})
  }catch{}
 }
 function settled(event){
  if(!event.target.hasAttribute?.('data-goatcounter'))return
  const queue=pending
  pending=null
  document.removeEventListener('load',settled,true)
  document.removeEventListener('error',settled,true)
  if(event.type==='load')for(const args of queue)send(...args)
 }
 document.addEventListener('load',settled,true)
 document.addEventListener('error',settled,true)
 return function(mode,pads){
  starts++
  if(starts===1)send('play','First start')
  if(starts===2)send('again','Second start')
  send('mode-'+mode.slug,mode.name)
  send('pads-'+pads,'Connected phones · '+pads)
 }
})()
