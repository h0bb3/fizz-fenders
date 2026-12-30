#!/bin/bash
# Keep the racing camera running until all seats are done, then share the film.
set -eu
cd "$(dirname "$0")/.."
browser(){ nice -n 19 env HZ=12 node tools/drive.mjs "$@"; }
line='=for(const p of cars){p.s=finishLine-53-p.i*3.7;p.next=99;p.boost=p.surf=0;p.v=48;p.x=-5.4+p.i*2.15;p.vx=0};botReady=Infinity;true'
browser Enter:.15 ArrowUp:3.6 "$line" ArrowUp:1.75 \
 'assert=player.finish&&lineFilm.close&&!$("finishCall").hidden&&$("finishCall").innerText.includes(ordinal(rankOf(player)))&&!raised' .work/finishSolo \
 :.9 'assert=!$("finishCall").hidden' :.8 'assert=$("finishCall").hidden&&raised' KeyC:.25 'assert=!$("review").hidden' \
 :.2 Enter:.15 'assert=lineFilm.frames.length===0&&$("finishCall").hidden' \
 ArrowUp:3.6 "$line" '=cars[1].s=player.s+8.8;cars[1].x=0;true' ArrowUp:2.55 \
 'assert=rankOf(player)===2&&lineFilm.close&&lineFilm.stop<lineFilm.end&&cars[1].obj.visible&&player.obj.visible' \
 'assert=$("finishCall").innerText.includes("2ND")'
browser Digit4:.1 KeyP:.1 Enter:.15 ArrowUp:3.6 "$line" ArrowUp+KeyW+KeyI+Numpad8:1.85 \
 'assert=cup&&!$("finishCall").hidden&&$("finishCall").querySelectorAll("footer div").length===4&&cars.slice(0,4).every(p=>p.finish)' .work/finishFour \
 :2 'assert=raised&&$("finishCall").hidden' Enter:.16 'assert=heat===1&&state==="playing"'
browser KeyT:.1 Enter:.15 ArrowUp:3.6 '=player.s=lengthM-35;true' ArrowUp:1.41 \
 'assert=trial&&!player.item&&!drinks.some(d=>d.base.visible)&&!$("finishCall").hidden&&$("finishCall").innerText.includes("TIME TRIAL")' .work/finishTrial \
 :1.6 'assert=raised' KeyQ:.1 KeyT:.1 KeyG:.1 Digit4:.1 Enter:.15 ArrowUp:4.3 \
 '=time=chaseLength-.75;true' ArrowUp+KeyW+KeyI+Numpad8:1.32 \
 'assert=chase&&!$("finishCall").hidden&&$("finishCall").innerText.includes("CAP CHASE")&&!tape.stamp' .work/finishChase \
 :2 'assert=raised'
