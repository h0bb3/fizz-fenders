import PadLink from '../../pad/padlink-host.js'
import {skin} from '../../pad/config.js'
const $ = s => document.querySelector(s)
const ms = n => Number.isFinite(n) ? n.toFixed(1)+' ms' : '–'
const cards = Array.from({length:4},(_,slot) => {
  const card = $('template').content.firstElementChild.cloneNode(true)
  card.style.setProperty('--color',skin.colors[slot])
  card.querySelector('b').textContent = slot+1
  $('#slots').append(card)
  return card
})
function draw(card, pad, slot) {
  const live = !!pad?.connected
  card.classList.toggle('live',live)
  card.querySelector('h3').textContent = pad?.name || 'Open slot'
  card.querySelector('.top span').textContent = pad ? pad.transport?.toUpperCase() || 'Pairing' : ''
  const [rtt,age] = card.querySelectorAll('output')
  rtt.textContent = ms(pad?.rtt)
  age.textContent = ms(pad?.age)
  card.querySelector('i').style.left = (50+50*(pad?.input.steer || 0))+'%'
  const keys = card.querySelector('.keys')
  const labels = pad?.input && ['up','down','left','right','ok','back'].some(k=>pad.input[k])
    ? ['up','down','left','right','ok','back'] : ['gas','brake','drift','item']
  if (keys.childElementCount !== labels.length) keys.replaceChildren(...labels.map(k=>{
    const span = document.createElement('span')
    span.textContent = k
    return span
  }))
  labels.forEach((key,i)=>keys.children[i].classList.toggle('on',!!pad?.input[key]))
  card.querySelector('footer span').textContent = pad?.ready ? 'Ready' : ''
  const button = card.querySelector('button')
  button.disabled = !live
  button.onclick = () => pad.send({rumble:160,message:'Player '+(slot+1)+' · Rumble'})
}
cards.forEach(card=>draw(card))
try {
  const link = window.link = await PadLink.host()
  $('#code').textContent = link.code
  $('#qr').href = link.joinUrl
  $('#qr').append(link.qr(420))
  if (['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    $('#note').textContent = 'Local test only. For phones, open the Wi-Fi address printed by the server on this screen.'
  const update = pad => {
    $('#count').textContent = link.pads.filter(p=>p?.connected).length + ' / 4 connected'
    if (pad) draw(cards[pad.slot],link.pads[pad.slot],pad.slot)
  }
  update()
  for (const type of ['join','change','leave']) link.on(type,update)
  const timer = setInterval(()=>{
    link.pads.forEach((pad,i)=>{
      if (pad) cards[i].querySelectorAll('output')[1].textContent = ms(pad.age)
    })
  },100)
  link.on('close',()=>{
    clearInterval(timer)
    $('#count').textContent = 'Room closed · Reload to restart'
    $('#qr').remove()
    $('#code').textContent = ''
  })
} catch (error) { $('#count').textContent = error.message }
