// Invitations contain a room code only. Never accept a server URL from a phone.
export const onPages = location.origin === 'https://h0bb3.github.io'
export const signalUrl = onPages
  ? 'wss://kart.vibedit.app:8443/ws'
  : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'
export const skin = {
  title:'Fizz Fenders', item:'★',
  colors:['#41ffda','#ffc718','#ff7991','#bfacff']
}
