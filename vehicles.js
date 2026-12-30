// Handling values are in metres and seconds. Heavy selects the wide chassis.
// driftRate is the steerable part of a slide. A pop adds kick immediately,
// then climbs to peak under thrust. Keep the pressure and guard clocks shared.
const vehicles=[
 {name:'Pop Rocket',tag:'AGILE',trait:'Balanced',heavy:false,speed:46.3,accel:23,response:17,grip:13,turnRate:11.5,scrub:1,bump:11,
  driftRate:4.68,driftGrip:6.7,kick:10,thrust:57,peak:65,falloff:19},
 {name:'Chunk GT',tag:'POWER',trait:'Top speed',heavy:true,speed:48.2,accel:18,response:12,grip:9,turnRate:10.3,scrub:.79,bump:6,
  driftRate:4.08,driftGrip:4.6,kick:4,thrust:24,peak:70,falloff:29},
 {name:'Seltzer Dart',tag:'QUICK',trait:'Fast launch',heavy:false,dart:true,speed:44.9,accel:28.4,response:25,grip:17,turnRate:13.9,scrub:1.07,bump:12.4,
  driftRate:5.12,driftGrip:10,kick:18,thrust:77,peak:63,falloff:12}
]
