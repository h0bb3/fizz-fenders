#!/bin/bash
# Keep the real 120 Hz collision, input, sound and HUD paths. Stage two seats
# with known gaps so each can be caught, countered, dodged and passed on.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env HZ=24 node tools/drive.mjs Digit2:.13 Enter:.13 ArrowUp+KeyW:3.3 \
 '=const victim=cars[1];function serve(id,gap=17){
 reset();countdown=0;botReady=Infinity
 for(const p of cars){p.s=40-p.i*15;p.x=p.vx=0;p.v=44;p.safe=p.i>1?10:0}
 player.s=72;victim.s=72+gap;player.item=id
 return true
 };serve(1)' ArrowUp+KeyW+KeyX:.35 \
 'assert=victim.threat.id===1&&!victim.spin&&player.pulse&&!player.item' \
 ArrowUp+KeyW:.7 'assert=victim.spin&&player.hitCount===1' \
 '=serve(3);victim.item=7;true' ArrowUp+KeyW+KeyX:.25 ArrowUp+KeyW+KeyE:.16 \
 'assert=victim.blocked===1&&!victim.threat&&victim.deflect&&player.drag&&!victim.item' \
 'assert=$("incoming").innerText.includes("P2 SLOWED YOU")&&huds[1]("incoming").innerText.includes("P1 SLOWED")&&$("incoming").innerText.includes("FLIP TOP")' \
 '=serve(4);victim.item=1;true' ArrowUp+KeyW+KeyX:.29 ArrowUp+KeyW+KeyE:.22 \
 'assert=victim.blocked===1&&!victim.threat&&!victim.item&&victim.pulse>0' \
 '=serve(3)' ArrowUp+KeyW+KeyX:.13 ArrowUp+KeyW:1.32 \
 'assert=victim.hic&&victim.hiccups&&victim.fx.foam.visible' \
 '=player.s=victim.s;player.x=victim.x;true' ArrowUp+KeyW:.12 \
 'assert=player.hic&&!victim.hic&&victim.passes===1&&$("incoming").innerText.includes("BUMP")' \
 '=serve(4)' ArrowUp+KeyW+KeyX:1.17 \
 '=const before=victim.s,history=victim.history.map(o=>o.s);true' ArrowUp+KeyW:.16 \
 'assert=victim.rewind&&before>victim.s+4&&history.includes(victim.s)&&victim.highest>before' \
 ArrowUp+KeyW:.42 'assert=!victim.rewind&&victim.s>before' \
 '=serve(4,-25)' ArrowUp+KeyW+KeyX:.2 'assert=!player.item&&player.guard&&player.boost&&!victim.threat' \
 '=serve(5)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.29 \
 'assert=player.fx.straw.tube.visible&&player.straw===victim&&victim.threat.id===5' \
 ArrowUp+KeyW:.91 'assert=victim.drag&&player.boost&&player.strawTime>0' \
 '=serve(5,-16)' ArrowUp+KeyW+KeyX:.16 'assert=player.strawTime&&!player.straw&&player.guard&&player.boost' \
 '=serve(2)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.87 'assert=player.jet&&victim.drag&&player.hitCount===1' \
 '=serve(2)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX+KeyD:.87 'assert=player.jet&&!victim.drag&&!player.hitCount' \
 '=serve(2,-16)' ArrowUp+KeyW:.13 ArrowUp+KeyW+KeyX:.22 'assert=!!player.aim&&player.jet' \
 '=player.x=player.aim.x;true' ArrowUp+KeyW:.55 'assert=!player.aim&&player.jet>.55' \
 '=serve(6);victim.item=3;for(const p of cars)p.safe=0;true' ArrowUp+KeyW+KeyX:1.21 \
 'assert=victim.stuck&&huds[1]("hud").dataset.effect==="still"&&victim.kart.still.value&&!player.kart.still.value&&huds[1]("pop").textContent==="FROZEN!"&&!player.stuck' \
 '=const stop=victim.s;true' ArrowUp+KeyW:.14 'assert=victim.s===stop' ArrowUp+KeyW+KeyE:.14 \
 'assert=!victim.stuck&&!victim.kart.still.value&&victim.s>stop&&victim.item===3&&victim.served===0' \
 '=player.item=6;true' ArrowUp+KeyW+KeyX:.13 'assert=player.bubble&&!player.item&&!victim.threat' \
 '=serve(6);victim.stuck=.04;true' ArrowUp+KeyW:.17 '=victim.item=3;true' ArrowUp+KeyW+KeyE:.1 \
 'assert=!victim.stuck&&victim.item===3&&!victim.served&&victim.thaw>0' ArrowUp+KeyW:.24 ArrowUp+KeyW+KeyE:.1 \
 'assert=!victim.item&&victim.served===1' \
 '=serve(1);const rack=drinks.find(d=>d.item===6);true' \
 'assert=flavor(victim,rack)===7&&flavor(cars[5],rack)===6&&flavor(player,rack)!==6' \
 '=const brush=v=>{const car={...player,vx:v,x:limit,v:50};hitWall(car);return car.v};true' \
 'assert=brush(.4)>49&&brush(7)<43'
