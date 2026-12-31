#!/bin/bash
# Attach a silent sound provider in a real browser. Test event boundaries
# with the simulation ticking ten times per render, including CPU recipients.
set -eu
cd "$(dirname "$0")/.."
nice -n 19 env HZ=12 HASH="#seed=5&sound=synth" node tools/drive.mjs \
 'assert=synth&&onCue===null&&musicState().scene==="menu"' \
 '=const heard=[],scenes=[]
 onCue=(name,p,x)=>heard.push([name,p?.i,x])
 window.soundFrame=(dt,s)=>scenes.push(s.scene)
 synth=false
 function countCue(name,i,x){return heard.filter(([a,b,c])=>a===name&&(i==null||i===b)&&(x==null||x===c)).length}
 true' KeyV:.17 Enter:.17 ArrowUp:3.85 ArrowUp+ArrowRight+Space:1.55 ArrowUp:.35 \
 'assert=countCue("select")===1&&countCue("start")===1&&countCue("tick")===2&&countCue("go")===1' \
 'assert=scenes.includes("menu")&&scenes.includes("countdown")&&scenes.includes("race")' \
 'assert=countCue("drift",0)&&countCue("tell",0,1)&&countCue("pop",0)&&countCue("pickup",0)&&countCue("place")' \
 '=function cueStage(){
 reset();countdown=0;botReady=Infinity;time=10
 for(const p of cars){p.s=55+p.i*15;p.v=45;p.x=0;p.safe=p.i>1?10:0}
 heard.length=0;return true
 }
 const other=cars[1]
 function cueLaunch(id){
 cueStage();for(let i=0;i<35;i++)rememberLane(other)
 player.item=id;fire(player);strike(other);return true
 }
 function drinksHeard(id){
 cueLaunch(id)
 for(let i=0;i<430;i++)tickCar(other,STEP)
 return countCue("use",0,id)===1&&["warn","hit","off"].every(n=>countCue(n,1,id)===1)&&!other.activeHits
 }
 true' \
 'assert=[1,2,3,4,5,6].every(drinksHeard)' \
 '=cueLaunch(3);other.passLock=0;passHiccup(other,player);true' \
 'assert=countCue("pass",1,3)===1&&countCue("off",1,3)===1&&countCue("hit",0,3)===1' \
 '=cueStage();other.item=1;fire(other);player.item=7;fire(player);true' ArrowUp:.58 \
 'assert=countCue("block",0,1)===1&&!countCue("hit",0)&&countCue("hit",1,7)===1&&countCue("off",1,7)===1' \
 '=cueLaunch(6);true' ArrowUp:.16 'assert=countCue("hit",1,6)===1' \
 '=function crossMark(s){player.s=s-.1;player.v=50;player.x=0;return true}
 cueStage();crossMark(diveIn)' ArrowUp:.2 \
 '=crossMark((diveIn+diveOut)/2)' ArrowUp:.2 'assert=scenes.includes("underwater")' \
 '=crossMark(diveOut)' ArrowUp:.2 \
 'assert=countCue("splash",0)===1&&countCue("surface",0)===1' \
 '=crossMark(jumpS);player.highest=0;true' ArrowUp:1.35 \
 'assert=countCue("jump",0)===1&&countCue("land",0)===1' \
 '=crossMark(lengthM)' ArrowUp:.2 \
 'assert=countCue("lap",0,2)===1&&!countCue("lastLap",0)&&musicState().scene==="race"&&!finishTimer&&!lineFilm.end&&!tape.stamp' \
 '=crossMark(lengthM)' ArrowUp:.2 'assert=countCue("lap",0)===1' \
 '=crossMark(lengthM*2)' ArrowUp:.2 'assert=player.lap===3&&!countCue("lastLap",0)&&$("lap").innerText==="LAP 3 / 4"' \
 '=crossMark(finishLine-lengthM)' ArrowUp:.2 \
 'assert=countCue("lap",0)===laps-1&&countCue("lastLap",0,laps)===1&&musicState().scene==="last-lap"&&!finishTimer' \
 '=crossMark(finishLine-lengthM)' ArrowUp:.2 'assert=countCue("lastLap",0)===1&&countCue("lap",0)===laps-1' \
 '=crossMark(finishLine);other.s=finishLine-.04;other.x=5;true' ArrowUp:.25 \
 'assert=countCue("finish",0,2)===1&&countCue("finish",1,1)===1&&scenes.includes("results")' \
 '=const endCount=heard.length;true' KeyC:.34 'assert=heard.length===endCount' \
 KeyQ:.16 KeyG:.16 Enter:.16 \
 '=cueStage();takeCap(player);tag(other,player,true);true' \
 'assert=holder===player&&countCue("cap",0)===1&&!countCue("caplost")' \
 '=lock=1;tag(other,player,true);other.stuck=.35;chaseStep(STEP);true' \
 'assert=holder===other&&countCue("caplost",0)===1&&countCue("cap",1)===1&&!other.kept' \
 '=other.stuck=0;other.rewind=12;chaseStep(STEP);lock=0;player.stuck=.2;tag(player,other);true' \
 'assert=holder===other&&!other.kept' \
 '=player.stuck=0;player.rewind=3;tag(player,other);true' 'assert=holder===other' \
 '=other.rewind=player.rewind=0;time=chaseLength;chaseStep(STEP);true' \
 'assert=other.kept===STEP&&countCue("finish")===cars.length&&countCue("finish",1,1)===1'
