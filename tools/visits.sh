#!/bin/bash
# Real network blocked by drive.mjs. A stand-in tests event contents and failure.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env HZ=12 node tools/drive.mjs \
 'assert=!window.goatcounter&&document.querySelector("script[data-goatcounter]")' \
 '=window.sent=[];window.goatcounter={count:e=>sent.push(e)};true' \
 Digit4:.1 Enter:.1 Escape:.1 :.1 Escape:.1 \
 'assert=sent.map(e=>e.path).join()==="play,mode-race,pads-0"' \
 KeyR:.12 Escape:.1 KeyQ:.1 KeyP:.1 Enter:.1 \
 'assert=sent.map(e=>e.path).join()==="play,mode-race,pads-0,again,mode-race,pads-0,mode-grand-prix,pads-0"' \
 'assert=sent.every(e=>e.title&&e.event===true&&Object.keys(e).length===3)' \
 Escape:.1 KeyQ:.1 KeyG:.1 Enter:.1 Escape:.1 KeyQ:.1 KeyT:.1 Enter:.1 \
 'assert=sent.slice(-4).map(e=>e.path).join()==="mode-cap-chase,pads-0,mode-time-trial,pads-0"' \
 '=window.goatcounter.count=()=>{throw Error("unavailable")};true' \
 KeyR:.1 ArrowUp:4 ArrowUp+ArrowRight+Space:.47 'assert=trial&&player.pressure>0&&player.v>40&&state==="playing"'

# Stamp the real key presses with the test clock. Count both the host's starts
# and the rounds the phones see, including a restart from pause.
nice -n 19 env HZ=40 node tools/drive.mjs \
 '=window.starts=[];window.goatcounter={count:e=>starts.push(e.path)}
 addEventListener("keydown",e=>Object.defineProperty(e,"timeStamp",{value:performance.now()}),true)
 true' Enter:.2 Escape:.1 KeyR:.025 :.025 KeyR:.025 :.025 KeyR:.025 \
 'assert=state==="playing"&&phoneRound===2&&starts.filter(s=>s==="mode-race").length===2' \
 :.025 KeyR:.025 'assert=phoneRound===3&&starts.filter(s=>s==="mode-race").length===3'
