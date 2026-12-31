export async function blockAnalytics(page) {
  await page.route(/^https?:\/\/(?:gc\.zgo\.at|(?:[\w-]+\.)*goatcounter\.com)(?::\d+)?\//i, route => route.abort())
}

// ---- A simulated phone on the pad page ----
// Beta and gamma, as the W3C event reports them, for a phone held sideways:
// `wheel` degrees clockwise, its screen leaning `back` degrees from upright,
// its top edge to the left (`side` 1, screen angle 90) or right (−1, 270).
export function pose(wheel,back=35,side=1){
  const rad=Math.PI/180
  const right=-Math.sin(wheel*rad)*Math.cos(back*rad), top=Math.cos(wheel*rad)*Math.cos(back*rad), out=Math.sin(back*rad)
  const [x,y]=side>0?[top,-right]:[-top,right]
  const b=Math.asin(y)/rad
  // Past upright the screen faces down and the Euler angles flip, as on a real phone.
  return out>=0?{beta:b,gamma:Math.atan2(-x,out)/rad}:{beta:(b>=0?180:-180)-b,gamma:Math.atan2(x,-out)/rad}
}
// A motion sensor the test moves. In the page: `hold(beta,gamma)` repeats a
// pose at 60 Hz, like a phone at rest, `steady(on)` sends only the raw motion
// event, and `screenAngle` is what the screen reports (90: top edge left).
export async function fakeSensor(page){
  await page.addInitScript(()=>{
    // A phone: upright at angle 0, sideways at 90.
    window.screenAngle=innerWidth>innerHeight?90:0
    if(screen.orientation)Object.defineProperty(screen.orientation,'angle',{get:()=>screenAngle})
    // `screenType` plays a system that has turned its screen and not yet its page, or the other way round.
    if(screen.orientation){
      const type=Object.getOwnPropertyDescriptor(ScreenOrientation.prototype,'type').get
      Object.defineProperty(screen.orientation,'type',{get(){ return window.screenType||type.call(this) }})
    }
    window.hold=(beta,gamma)=>{
      clearInterval(window.sensor)
      const fire=()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta,gamma}))
      window.sensor=setInterval(fire,1000/60)
      window.tiltAt=performance.timeOrigin+performance.now()
      fire()
    }
    // Chromium reports an orientation only when it changes, so a steady
    // hand is silent there while the raw motion event keeps coming.
    window.steady=on=>{
      clearInterval(window.sensor)
      clearInterval(window.pulse)
      const reading=on==='empty'?{}:{accelerationIncludingGravity:{x:0,y:0,z:9.81}}
      if(on)window.pulse=setInterval(()=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',reading)),1000/60)
    }
  })
}
// The start card: one tap, and it asks nothing. A page without a touch
// screen clicks.
export async function enter(page,touch=true){
  const button=page.locator('#go')
  await (touch?button.tap():button.click())
  await page.locator('#gate').waitFor({state:'hidden'})
}
// Press the stick in its middle and push it: x and y are parts of its reach,
// y up for gas. The mouse holds it, so taps elsewhere on the same phone leave
// it alone (a touch sent by the test would lift every other finger). Returns
// a function that pushes it somewhere else without letting go.
export async function stick(page,x=0,y=1){
  await page.mouse.up()
  await page.locator('#stick').waitFor()
  const box=await page.locator('#stick').boundingBox()
  const cx=box.x+box.width/2, cy=box.y+box.height/2
  await page.mouse.move(cx,cy)
  await page.mouse.down()
  const reach=await page.evaluate(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--reach')))
  const push=(x,y)=>page.mouse.move(cx+x*reach*1.1,cy-y*reach*1.1)
  await push(x,y)
  return push
}
