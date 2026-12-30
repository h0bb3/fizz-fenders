#!/bin/bash
# Real touch events in four independent tabs. Only one Chromium process tree.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env RELAY=1 HZ=12 node tools/drive.mjs wait=300 pads=4 \
 pad=1 'touch=[[293,220]]' 'touch=[]' pad=2 'touch=[[381,220]]' 'touch=[]' \
 pad=3 'touch=[[465,220]]' 'touch=[]' pad=4 'touch=[[551,220]]' 'touch=[]' \
 pad=0 :.20 wait=300 'assert=seats===4&&phone.every(x=>x===1)' \
 pad=2 'touch=[[215,145]]' 'touch=[]' pad=4 'touch=[[615,150]]' 'touch=[]' 'touch=[[220,305]]' 'touch=[]' \
 pad=0 :.16 'assert=crew.join("")==="0213"&&!cars[3].fat&&zone===0' \
 '=window.sent=[];window.goatcounter={count:e=>sent.push(e.path)};true' \
 pad=1 'touch=[[630,306]]' 'touch=[]' wait=320 'touch=[[801,32]]' 'touch=[]' \
 pad=0 :4.18 wait=420 'assert=cup&&views===4&&cars.every(p=>p.v>30)' 'assert=sent.join()==="play,mode-grand-prix,pads-4"' \
 pad=1 'touch=[[310,300],[600,300]]' pad=2 'touch=[[112,300],[640,310]]' \
 pad=3 'touch=[[310,300],[540,280]]' pad=4 'touch=[[110,295],[593,292]]' \
 pad=0 :1.4 wait=350 'assert=phone.join(",")==="25,21,25,21"&&player.pressure===1' \
 pad=1 'touch=[]' pad=2 'touch=[]' pad=3 'touch=[]' pad=4 'touch=[]' \
 pad=0 :.3 wait=250 'assert=phone.every(x=>x===1)&&player.boost>.8' \
 pad=1 'touch=[[800,32]]' 'touch=[]' pad=0 :.15 wait=300 'assert=state==="paused"' \
 pad=1 'touch=[[630,230]]' 'touch=[]' pad=0 :.25 'assert=state==="playing"' :27 wait=500 \
 'assert=state==="won"&&cars.every(c=>c.finish)' \
 pad=4 'assert=!$("rear").hidden&&$("rear").textContent.includes("Finish cam")' 'touch=[[763,32]]' \
 pad=0 :4.3 'assert=filmTime===1.65&&!$("review").hidden' pad=4 'touch=[]' \
 pad=0 :.16 'assert=$("review").hidden&&state==="won"' \
 pad=1 'assert=$("next").textContent==="Next heat"' 'touch=[[630,230]]' 'touch=[]' \
 pad=0 :.4 'assert=heat===1&&zone===1&&state==="playing"' wait=400 \
 pad=1 'touch=[[800,32]]' 'touch=[]' wait=350 'touch=[[215,220]]' 'touch=[]' \
 pad=0 :.25 wait=390 'assert=state==="title"&&zone===0'
