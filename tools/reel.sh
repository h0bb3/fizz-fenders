#!/bin/bash
# The iris, the title card and the film weave. The other suites run without them.
set -eu
cd "$(dirname "$0")/.."
export REEL=1 HZ=30
browser() { nice -n 19 node tools/drive.mjs "$@"; }
# Left alone: shut, card with the race standing still, open, race. Nothing of it stays in the race.
browser 'assert=!$("grain").hidden&&$("reel").hidden' Enter:.1 'assert=reel.act==="shut"&&state==="title"' \
 :1 'assert=reel.act==="card"&&state==="playing"&&time===0&&countdown===1.86&&$("grain").hidden' .work/card \
 :2.4 'assert=reel.act==="open"&&countdown<1.86' :.7 'assert=!reel.act&&$("reel").hidden' ArrowUp:3 'assert=player.v>25' \
 KeyR:.1 'assert=!reel.act&&time===0&&countdown>1.5' ArrowUp:4 Escape:.1 'assert=state==="paused"&&!$("grain").hidden' \
 KeyQ:.1 'assert=state==="title"' KeyP:.1 Enter:.1 KeyM:.1 'assert=state==="playing"&&reel.act==="open"' \
 '=show("over");true' :.1 Enter:1.1 'assert=reel.act==="card"&&heat===1&&cardLine()==="HEAT 2 OF "+circuits.length' \
 '=show("paused");true' :.1 'assert=state==="paused"&&reel.act==="open"' Escape:.1 ArrowUp:3 'assert=player.v>20' \
 Escape:.1 KeyR:.1 'assert=state==="playing"&&heat===1&&!reel.act'
# A rematch gets the iris without the card, and a second start during it only hurries it on.
browser Enter:.1 KeyM:.1 ArrowUp:2 '=show("over");true' :.1 Enter:.1 'assert=reel.act==="shut"&&!reel.card' \
 :1 'assert=reel.act==="open"&&state==="playing"' :1 '=show("over");true' :.1 Enter:.1 '=startRound();true' :.1 \
 'assert=state==="playing"&&countdown>1.5'
# Four players share a card. Each switch works alone.
browser Digit4:.1 Enter:1.2 'assert=reel.act==="card"&&reel.faces.length===4' .work/card4
HASH='#seed=5&iris=0' browser Enter:.1 'assert=reel.act==="card"&&state==="playing"' :2.5 'assert=!reel.act&&countdown<1.86'
HASH='#seed=5&cards=0' browser Enter:1.1 'assert=reel.act==="open"&&countdown<1.86'
HASH='#seed=5&weave=0' browser :.2 'assert=$("grain").hidden&&!renderer.domElement.style.translate'
