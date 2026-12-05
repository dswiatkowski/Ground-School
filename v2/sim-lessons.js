/* Ground School flight simulator: flight lessons.
   Each lesson places the airplane at a real Colorado location, briefs it, coaches it step by step, and grades it.
   Tolerances marked ACS come from the Private Pilot Airplane ACS (FAA-S-ACS-6C). Tolerances marked "course"
   are this course's training targets, not FAA standards. */
(function(){
"use strict";
const FT=0.3048,NM=1852;
const L=window.FLESSONS={groups:[],list:[]};
const W=()=>window.FWORLD;
/* ---------- placement helpers ---------- */
function mv(){return W().magVarAt(0,0);}
function onRunway(ap,rw,extra){const e=W().rwEnd(ap,rw);const d=8+(e.dt||0);const x=e.x+e.ux*d,z=e.z+e.uz*d;
  return Object.assign({onGround:true,x,z,hdgT:e.hdgT,thr:0,flapIdx:0,trim:0,magVar:W().magVarAt(x,z),_rw:[ap,rw]},extra||{});}
function onFinal(ap,rw,nm,extra){const e=W().rwEnd(ap,rw),d=nm*NM;const aim=(e.dt||0)+300;const x=e.x-e.ux*d,z=e.z-e.uz*d;
  const msl=(e.e+Math.tan(3*Math.PI/180)*(d+aim)+12)/FT;return Object.assign({x,z,hdgT:e.hdgT,mslFt:msl,kias:72,thr:0.38,flapIdx:2,trim:0.15,pitch:-1,magVar:W().magVarAt(x,z),_rw:[ap,rw]},extra||{});}
function downwind(ap,rw,side,extra){const e=W().rwEnd(ap,rw),s=side==="right"?1:-1;const off=1500;/* about 0.8 NM abeam */
  const px=-e.uz*s,pz=e.ux*s;const x=e.x+e.ux*e.len*0.75+px*off,z=e.z+e.uz*e.len*0.75+pz*off;
  return Object.assign({x,z,hdgT:(e.hdgT+180)%360,mslFt:e.e/FT+1000,kias:90,thr:0.55,flapIdx:0,trim:0,magVar:W().magVarAt(x,z),_rw:[ap,rw]},extra||{});}
function at(lat,lon,mslFt,hdg,extra){const [x,z]=W().llToXZ(lat,lon);return Object.assign({x,z,mslFt,hdg,kias:100,thr:0.65,trim:-0.04,magVar:W().magVarAt(x,z)},extra||{});}
function nearAp(ap,dx,dz,aglFt,hdg,extra){const a=W().ap(ap);const x=a.x+dx*NM,z=a.z+dz*NM;return Object.assign({x,z,mslFt:a.elev+aglFt,hdg,kias:100,thr:0.65,trim:-0.04,magVar:W().magVarAt(x,z)},extra||{});}
/* practice area: the open plains east of Centennial */
/* practice area: the plains about 20 NM southeast of Centennial, outside the Denver Class B (checked against FAA airspace data) */
const PRACTICE=(alt,hdg,extra)=>nearAp("KAPA",15,15,alt-5885,hdg,Object.assign({thr:0.86},extra||{}));
L.helpers={onRunway,onFinal,downwind,at,nearAp,PRACTICE};
/* ---------- step builders ---------- */
const hold=(say,secs,track,extra)=>Object.assign({say,secs,track},extra||{});
const until=(say,fn,extra)=>Object.assign({say,until:fn},extra||{});
const act=fn=>({act:fn});
const hd=(a,b)=>Math.abs(((a-b+540)%360)-180);
const addH=(h,d)=>(h+d+720)%360;
function G(id,title,blurb){L.groups.push({id,title,blurb});}
function add(o){L.list.push(o);}

/* =========================================================== */
G("basics","The four fundamentals","Straight and level, climbs, descents and turns, over the plains southeast of Centennial, outside the Denver Class B.");
add({id:"sl",group:"basics",title:"Straight and level, climbs and descents",where:"Practice area southeast of Centennial, 8,500 ft, clear of Denver Class B",topics:["forces","axes","climbs"],
  setup:()=>PRACTICE(8500,90,{kias:98,thr:0.86,trim:-0.03}),
  brief:"<p>Level flight is a balance: lift equals weight, thrust equals drag. Pitch sets airspeed and power sets whether you climb or descend. In the real airplane you look outside first and the panel second. Put the top of the cowling on the horizon and hold it there.</p><p>The plains out here sit around 6,300 to 6,800 ft, so 8,500 ft MSL is roughly 2,000 ft above the ground. You're southeast of the Denver Class B; closer in, its floor is 8,000 ft or lower, and you'd need a clearance to climb into it.</p>",
  steps:[
    hold("Hold 8,500 ft and heading 090 for 30 seconds. Small corrections, then trim.",30,{alt:[8500,100],hdg:[90,10]}),
    until("Climb at Vy, 74 knots: full power, pitch up about 8 to 10 degrees, right rudder to center the ball. Climb to 9,000 ft.",s=>s.inst.alt>=8950,{max:120,track:{ias:[74,10,5],hdg:[90,10]},grade:true,set:s=>{}}),
    until("Level off at 9,000: lower the nose, let speed build, then reduce power to about 2,200 RPM.",s=>Math.abs(s.inst.vsi)<150&&s.inst.ias>82,{max:60}),
    hold("Hold 9,000 ft and heading 090.",25,{alt:[9000,100],hdg:[90,10]}),
    until("Descend at 500 ft per minute to 8,500 ft: reduce power to about 1,800 RPM and keep 90 to 100 knots.",s=>s.inst.alt<=8560,{max:120,track:{vsi:[-500,250],hdg:[90,10]},grade:true}),
    hold("Level off and hold 8,500 ft.",20,{alt:[8500,100],hdg:[90,10]})]});
add({id:"trim",group:"basics",title:"Trim and stability",where:"Practice area southeast of Centennial, 8,500 ft",topics:["stability","axes"],
  setup:()=>PRACTICE(8500,180,{kias:100,thr:0.86,trim:-0.35}),
  brief:"<p>The airplane starts badly out of trim, so you'll be holding pressure on the yoke. Trim relieves that pressure so the airplane holds the attitude on its own. A stable airplane returns toward its trimmed speed when disturbed. You'll see that as a slow pitch oscillation called the phugoid.</p><p>Keys: <kbd>]</kbd> trim nose up, <kbd>[</kbd> trim nose down. On a controller, the bumpers.</p>",
  steps:[
    until("Trim until you can let go and the altitude holds. You pass when your elevator input stays under 5% for 15 seconds within 100 ft.",(s,c)=>{c.t=(Math.abs(s.ctl.elev)<0.05&&Math.abs(s.inst.alt-c.alt0)<100)?(c.t||0)+c.dt:0;return c.t>15;},{max:120,enter:(s,c)=>{c.alt0=8500;},grade:true,score:c=>c.done?1:0}),
    act((s,c)=>{s.ctl.trim=Math.max(-1,s.ctl.trim+0.25);}),
    hold("Someone bumped the trim nose up. Watch, hands off, for 30 seconds: the nose rises, speed bleeds off, then the nose drops and speed returns. That's stability at work.",30,null),
    until("Now re-trim for level flight at 8,500 ft.",(s,c)=>{c.t=(Math.abs(s.ctl.elev)<0.06&&Math.abs(s.inst.alt-8500)<150)?(c.t||0)+c.dt:0;return c.t>10;},{max:120})]});
add({id:"turns",group:"basics",title:"Turns and coordination",where:"Practice area southeast of Centennial, 8,500 ft",topics:["turns","leftturn","turncoord"],
  setup:()=>PRACTICE(8500,360,{kias:98,thr:0.86,trim:-0.03}),
  brief:"<p>Bank tilts the lift, and the horizontal part of it turns the airplane. Rolling into a turn, the down going aileron on the rising wing makes more drag and swings the nose the wrong way. That's adverse yaw, and you correct it with rudder in the direction of the turn. Keep the ball centered: <i>step on the ball</i>.</p><p>Rudder: <kbd>Z</kbd> left, <kbd>X</kbd> right, or the triggers on a controller.</p>",
  steps:[
    until("Roll into a 30 degree bank to the left with left rudder as you roll. Turn to heading 270.",s=>hd(s.out.hdg,270)<12,{max:60,track:{alt:[8500,100],bank:[-30,8],ball:[0,0.06]},grade:true}),
    hold("Roll out on 270 and hold it.",10,{hdg:[270,10],alt:[8500,100]}),
    until("Now a 30 degree bank to the right, back around to 360.",s=>hd(s.out.hdg,360)<12,{max:60,track:{alt:[8500,100],bank:[30,8],ball:[0,0.06]},grade:true}),
    hold("Roll out on 360.",10,{hdg:[360,10],alt:[8500,100]}),
    until("Standard rate turn left, 15 degrees of bank: the turn coordinator's wing on the L mark, about 3 degrees per second, to 180.",s=>hd(s.out.hdg,180)<10,{max:90,track:{alt:[8500,100],bank:[-15,5]},grade:true})]});
add({id:"steep",group:"basics",title:"Steep turns",where:"Practice area southeast of Centennial, 8,500 ft",topics:["loadfactor","va","turns"],acs:"ACS: 45° bank ±5°, altitude ±100 ft, airspeed ±10 kt, roll out within ±10° of entry heading.",
  setup:()=>PRACTICE(8500,360,{kias:90,thr:0.82,trim:0}),
  brief:"<p>At 45 degrees of bank the wing has to carry about 1.4 g, so stall speed rises about 19 percent. Add about 100 RPM as you roll in, and add back pressure to hold altitude. Lead the rollout by about half your bank angle: start rolling out about 20 degrees before your entry heading.</p><p>Enter at 90 knots, below maneuvering speed. Up here even full power barely holds speed at 45 degrees of bank, so lean for best power before you start (<kbd>N</kbd> until the RPM peaks), add full power as you roll in, and expect to work for it. The ACS asks for at least 1,500 ft above the ground; the plains here are about 6,500 ft, so 8,500 ft gives you about 2,000 ft.  Va here is about 105 knots at gross weight and lower when you're lighter.</p>",
  steps:[
    until("Steep turn left: roll to 45 degrees, add power and back pressure, a full 360 back to 360.",(s,c)=>{c.turned=(c.turned||0)+Math.abs(s.out.turnRate)*c.dt;return c.turned>330&&hd(s.out.hdg,360)<10;},{max:150,track:{alt:[8500,100],bank:[-45,5],ias:[90,10,10]},grade:true,enter:(s,c)=>{c.turned=0;}}),
    hold("Roll out on 360, wings level.",6,{hdg:[360,10],alt:[8500,100]},{grade:true}),
    until("Steep turn right, 45 degrees, full 360.",(s,c)=>{c.turned=(c.turned||0)+Math.abs(s.out.turnRate)*c.dt;return c.turned>330&&hd(s.out.hdg,360)<10;},{max:150,track:{alt:[8500,100],bank:[45,5],ias:[90,10,10]},grade:true,enter:(s,c)=>{c.turned=0;}}),
    hold("Roll out on 360.",6,{hdg:[360,10],alt:[8500,100]},{grade:true})]});

/* =========================================================== */
G("slow","Slow flight and stalls","Learn what the wing feels like near the critical angle of attack, and how to give it back flying speed.");
add({id:"slowfl",group:"slow",title:"Slow flight",where:"Practice area southeast of Centennial, 8,500 ft",topics:["slowflight","flaps","stall"],acs:"ACS: altitude ±100 ft, heading ±10°, airspeed +10/−0 kt, specified bank ±10°.",
  setup:()=>PRACTICE(8500,90,{kias:90,thr:0.55,trim:0}),
  brief:"<p>Slow flight is flying at an airspeed where any more angle of attack or load factor would cause a stall warning. Behind the power curve, pitch controls airspeed and power controls altitude. The controls go soft and you need lots of right rudder.</p><p>Target 55 knots with full flaps. That's just above where the horn sounds in this airplane. Use <kbd>F</kbd> for flaps down, one notch per press, and stay under 85 knots (Vfe) before you go past 10 degrees.</p>",
  steps:[
    until("Reduce power to about 1,500 RPM, hold altitude as you slow, and lower flaps in stages to 30.",s=>s.out.flapSet>=30&&s.inst.ias<60,{max:120,track:{alt:[8500,150]}}),
    hold("Stabilize at 55 knots with full flaps: add power to hold altitude. Hold heading 090.",30,{alt:[8500,100],hdg:[90,10],ias:[55,10,0]},{grade:true}),
    until("Gentle turn left to 360, 15 degrees of bank, still 55 knots.",s=>hd(s.out.hdg,360)<10,{max:90,track:{alt:[8500,100],ias:[55,10,0],bank:[-15,10]},grade:true}),
    until("Recover: full power, retract flaps to 20 right away, then in stages as you accelerate past 60 knots. Hold altitude.",s=>s.out.flapSet===0&&s.inst.ias>75,{max:150,track:{alt:[8500,150]}})],noStall:true});
add({id:"pwroff",group:"slow",title:"Power-off stall (approach to landing)",where:"Practice area southeast of Centennial, 8,500 ft",topics:["stall","flaps"],acs:"ACS: heading ±10° in straight flight; recover promptly after a full stall.",
  setup:()=>PRACTICE(8500,90,{kias:70,thr:0.3,flapIdx:2,trim:0.2}),
  brief:"<p>This is the stall you'd hit by getting slow on final. Set up in the landing configuration, go to idle, and raise the nose to hold altitude until the wing quits. Expect the horn, buffet, soft controls, then a nose drop.</p><p>Recover: <b>reduce the angle of attack first</b> (forward pressure), level the wings, then add full power and climb. Don't pull again until you're flying, or you'll get a secondary stall.</p>",
  steps:[
    until("Throttle to idle, flaps 20, and keep raising the nose to hold altitude. Hold heading 090 with rudder.",s=>s.out.stalled>0.3,{max:60,track:{hdg:[90,10]},grade:true}),
    until("STALL. Release back pressure now, wings level, full power.",(s,c)=>s.out.stalled<0.05&&s.aero.alpha<0.16&&s.ctl.thr>0.9,{max:6,grade:true,score:c=>c.done&&c.time<3?1:c.done?0.6:0}),
    until("Climb at Vx then Vy, retract flaps to 10, then up.",s=>s.out.vs>150&&s.inst.ias>60,{max:60,enter:(s,c)=>{c.lowAlt=s.inst.alt;},track:{}}),
    act((s,c,Ls)=>{Ls.note("Altitude lost in the recovery: "+Math.max(0,Math.round(Ls.stallAlt-Ls.minAlt))+" ft.");})],
  watch:(s,Ls)=>{if(s.out.stalled>0.3&&Ls.stallAlt==null)Ls.stallAlt=s.inst.alt;if(Ls.stallAlt!=null)Ls.minAlt=Math.min(Ls.minAlt==null?1e9:Ls.minAlt,s.inst.alt);
    if(Ls.stepIdx>=2&&s.out.stalled<0.05)Ls.clean=1;if(Ls.clean&&s.out.stalled>0.3&&!Ls.sec){Ls.sec=1;Ls.note("Secondary stall: you pulled before the wing had flying speed again.",true);}}});
add({id:"pwron",group:"slow",title:"Power-on stall (departure)",where:"Practice area southeast of Centennial, 8,500 ft",topics:["stall","leftturn"],acs:"ACS: heading ±10° in straight flight; recover promptly after a full stall.",
  setup:()=>PRACTICE(8500,90,{kias:62,thr:0.75,trim:0.25}),
  brief:"<p>This is the stall you'd hit on takeoff or a go-around: high power, nose high. At high power and low airspeed the left turning tendencies are strongest, so you need lots of right rudder. If you let the ball slip, one wing stalls first and drops. That's how spins start.</p>",
  steps:[
    until("Full power, raise the nose to about 15 to 20 degrees and hold it. Right rudder, ball centered.",s=>s.out.stalled>0.3,{max:60,track:{hdg:[90,10],ball:[0,0.08]},grade:true,enter:(s)=>{}}),
    until("STALL. Lower the nose, wings level with coordinated aileron and rudder, keep full power.",(s,c)=>s.out.stalled<0.05&&s.aero.alpha<0.16&&Math.abs(s.out.bank)<20,{max:6,grade:true,score:c=>c.done&&c.time<3?1:c.done?0.6:0}),
    until("Return to a Vy climb, 74 knots.",s=>s.out.vs>250&&Math.abs(s.inst.ias-74)<8,{max:45})]});
add({id:"spin",group:"slow",title:"Spin awareness: a cross-controlled stall",where:"Practice area southeast of Centennial, 10,500 ft",topics:["spin","stall","leftturn"],
  setup:()=>PRACTICE(10500,90,{kias:65,thr:0,trim:0.2}),
  brief:"<p>A spin needs two things: a stalled wing and yaw. The classic accident is the skidding base to final turn. The pilot overshoots, adds rudder to tighten the turn, holds the bank back with opposite aileron, pulls, and one wing stalls.</p><p>Spin recovery (PARE): <b>P</b>ower idle, <b>A</b>ilerons neutral, <b>R</b>udder full opposite the rotation, <b>E</b>levator briskly forward. Once rotation stops, level the wings and pull out gently. This is a demonstration. Your flight school's airplane may not be approved for spins.</p>",
  steps:[
    until("Idle. Hold the nose up to slow down, then add full LEFT rudder and pull. Let it go.",s=>s.out.stalled>0.5&&Math.abs(s.w[2])>0.5,{max:60}),
    until("Spinning. PARE: idle, ailerons neutral, full RIGHT rudder, elevator forward.",s=>Math.abs(s.w[2])<0.15&&s.out.stalled<0.1,{max:20,grade:true,score:c=>c.done?Math.max(0.4,1-c.time/12):0,enter:(s,c)=>{c.alt0=s.inst.alt;}}),
    until("Rotation stopped. Rudder neutral, level the wings, ease out of the dive without exceeding the yellow arc.",s=>s.out.vs>-200&&s.out.pitch>-5,{max:40})]});

/* =========================================================== */
G("pattern","Takeoffs, patterns and landings","Your home fields: Centennial and Rocky Mountain Metro.");
add({id:"to",group:"pattern",title:"Normal takeoff and climb, Centennial runway 35L",where:"KAPA, 5,885 ft field elevation",topics:["takeoff","climbs","leftturn"],acs:"ACS: climb at Vy +10/−5 kt; stay on the centerline.",
  setup:()=>onRunway("KAPA","35L",{tempC:10}),
  brief:"<p>Centennial sits at about 5,900 ft. Even on a cool day the density altitude is well above sea level, so expect a longer roll and a slower climb than the book's sea level numbers.</p><p>Full power, smoothly. Keep the centerline with your feet: more and more right rudder as you speed up. Rotate at 55 knots to about 10 degrees nose up, pitch for Vy at 74, and climb to 1,000 ft above the field (6,900 ft) straight out.</p><p>Many 172 checklists call for leaning to best power before takeoff at Denver-area elevations. Try it once full rich, then once leaned (<kbd>N</kbd> until the RPM peaks), and compare the ground roll in the debrief.</p><p>Throttle: <kbd>=</kbd> and <kbd>-</kbd>. Hold <kbd>Shift</kbd> for bigger control inputs.</p>",
  steps:[
    until("Full throttle. Track the centerline with rudder. Rotate at 55 knots to about 10 degrees nose up.",s=>!s.wow&&s.out.agl>10,{max:60,track:{cl:[0,4]},grade:true,enter:(s,c,Ls)=>{Ls.rollStart=[s.pos[0],s.pos[2]];Ls.liftPt=null;},tick:(s,c,Ls)=>{if(!s.wow&&!Ls.liftPt&&s.out.ias>30)Ls.liftPt=[s.pos[0],s.pos[2]];}}),
    act((s,c,Ls)=>{const lp=Ls.liftPt||[s.pos[0],s.pos[2]];const d=Math.hypot(lp[0]-Ls.rollStart[0],lp[1]-Ls.rollStart[1])/FT;Ls.note("Ground roll: about "+Math.round(d/10)*10+" ft at density altitude "+Math.round(s.out.da/100)*100+" ft.");}),
    until("Climb at Vy, 74 knots, runway heading, to 6,900 ft. Expect only 350 to 450 fpm up here.",s=>s.inst.alt>=6880,{max:360,track:{ias:[74,10,5],hdgRw:[0,10]},grade:true})]});
add({id:"pattern",group:"pattern",title:"Traffic pattern and landing, Centennial 35L",where:"KAPA left downwind, 6,900 ft",topics:["pattern","landperf","markings"],acs:"ACS: stabilized approach at the recommended speed +10/−5 kt; touch down within 400 ft beyond the aim point, no drift, aligned with the runway.",
  setup:()=>downwind("KAPA","35L","left",{tempC:10}),
  brief:"<p>You're on a left downwind for 35L at 1,000 ft above the field. Centennial is towered, so in real life the tower assigns your runway and pattern direction. Check the Chart Supplement for the published pattern altitude.</p><p>Abeam the numbers: power to about 1,500 RPM, flaps 10, slow to 75. Turn base when the runway threshold is about 45 degrees behind you, flaps 20, 70 knots. On final, flaps 30, 65 knots. Aim at the 1,000 ft markers. Flare a few feet above the runway, hold the nose off and let the mains touch first.</p>",
  steps:[
    until("Downwind: abeam the threshold, reduce power, flaps 10, 75 knots.",(s,c,Ls)=>Ls.distFromThr(s)<0,{max:120,track:{alt:[6900,100]},grade:true}),
    until("Turn base: descend, flaps 20, 70 knots.",(s,c,Ls)=>Ls.onFinalLine(s),{max:150}),
    until("Final: flaps 30, 65 knots, aim for the 1,000 ft markers.",s=>s.out.agl<20,{max:180,track:{ias:[65,10,5],cl:[0,25]},grade:true}),
    until("Flare and touch down on the mains.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Brakes, hold the centerline, stop.",s=>s.out.gs<3,{max:60,landing:true})]});
add({id:"xwind",group:"pattern",title:"Crosswind landing, Rocky Mountain Metro 30R",where:"KBJC, 3 NM final, wind 240 at 13 gusting 18",topics:["xwind","taxi"],acs:"ACS: touch down without drift, longitudinal axis aligned with the runway.",
  setup:()=>onFinal("KBJC","30R",3,{windFrom:240+9.4,windKt:13,gustKt:5,tempC:5}),
  brief:"<p>Rocky Mountain Metro is known for gusty winds off the foothills. With wind from 240 and a runway heading about 300 (magnetic), the crosswind component is about 11 knots: 13 × sin 60°.</p><p>Crab on final to track the centerline. In the flare, switch to a sideslip: lower the upwind (left) wing and use opposite rudder to line the nose up with the runway. Touch down on the upwind main first. Add half the gust factor to your approach speed: 65 + 3 = 68 knots.</p>",
  steps:[
    until("Track the extended centerline with a crab. 68 knots, flaps 30.",s=>s.out.agl<30,{max:180,track:{ias:[68,10,5],cl:[0,20]},grade:true,set:s=>{s.ctl.flapIdx=3;}}),
    until("Sideslip: left wing down, right rudder, nose aligned with the runway. Touch down.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Full left aileron into the wind as you slow. Stop on the centerline.",s=>s.out.gs<3,{max:60,landing:true})]});

/* =========================================================== */
G("mtn","Mountain flying","High density altitude, mountain airports, passes and wind, on real Colorado terrain.");
add({id:"lxvto",group:"mtn",title:"High density altitude takeoff: Leadville runway 16",where:"KLXV, 9,927 ft, 25°C, gross weight",topics:["da","takeoff","mixture"],
  setup:()=>onRunway("KLXV","16",{tempC:25,weight:2550,mix:1}),
  brief:"<p>Leadville is the highest public airport in North America. At 25°C the density altitude is around 13,000 ft, close to a 172's service ceiling. The engine makes roughly 60 percent of its sea level power and the wing needs a much higher true airspeed for the same indicated airspeed.</p><p>Full rich at this altitude is far too rich and costs power. Before takeoff, lean for best power: run the engine up, then lean slowly with <kbd>N</kbd> until the RPM peaks (the green mark on the mixture gauge shows best power). Use <kbd>M</kbd> to richen. The runway is 6,400 ft long. If you're not at 45 knots by the halfway point, abort.</p><p>Many instructors wouldn't take a 172 out of Leadville at gross weight on a hot day. Fly it once and you'll see why.</p>",
  steps:[
    until("Hold the brakes (Space), full throttle, and lean for best power.",(s,c)=>s.ctl.thr>0.95&&c.held>3,{max:90,enter:(s,c)=>{c.held=0;},tick:(s,c)=>{if(s.ctl.thr>0.95)c.held+=c.dt;}}),
    act((s,c,Ls)=>{const m=s.ctl.mix,o=s.mixOpt;Ls.leaned=Math.abs(m-o)<0.08;Ls.note(Ls.leaned?"Leaned for best power before takeoff.":"Not leaned for best power: mixture "+Math.round(m*100)+"%, best power about "+Math.round(o*100)+"%. That cost real runway.",!Ls.leaned);Ls.rollStart=[s.pos[0],s.pos[2]];}),
    until("Release the brakes. Rotate at 55 knots indicated to about 10 degrees nose up. Watch how fast the ground goes by.",s=>!s.wow&&s.out.agl>5,{max:120,grade:true,tick:(s,c,Ls)=>{if(!s.wow&&!Ls.liftPt&&s.out.ias>30)Ls.liftPt=[s.pos[0],s.pos[2]];},score:(c,s,Ls)=>{const lp=Ls.liftPt||[s.pos[0],s.pos[2]];const d=Math.hypot(lp[0]-Ls.rollStart[0],lp[1]-Ls.rollStart[1])/FT;Ls.roll=d;return d<4000?1:d<5500?0.6:0.2;},track:{cl:[0,6]}}),
    act((s,c,Ls)=>{Ls.note("Ground roll: about "+Math.round(Ls.roll/10)*10+" ft. Density altitude "+Math.round(s.out.da/100)*100+" ft. Groundspeed at liftoff "+Math.round(s.out.gs)+" knots, indicated "+Math.round(s.inst.ias)+".");}),
    until("Climb at Vy. Don't pull for more climb: this close to the airplane's ceiling, 100 to 200 fpm is all there is. Climb 300 ft, to about 10,230 ft.",s=>s.inst.alt>10230,{max:420,track:{ias:[72,10,5]},grade:true})],noStall:true});
add({id:"lxvland",group:"mtn",title:"Landing at Leadville, runway 16",where:"KLXV, 3 NM final, 20°C",topics:["da","landperf","airspeedtypes"],acs:"ACS: approach speed +10/−5 kt; touch down within 400 ft beyond the aim point.",
  setup:()=>onFinal("KLXV","16",3,{tempC:20,weight:2300,windFrom:180+10,windKt:6}),
  brief:"<p>Fly the same <b>indicated</b> airspeed you use at home: 65 knots on final. Your true airspeed and groundspeed will be about 20 percent higher, so the runway comes at you faster and the landing roll is longer. The urge to slow down because it <i>looks</i> fast is how pilots stall on short final in the mountains.</p><p>Lean the mixture for the approach at this altitude, or a go-around will be weak.</p>",
  steps:[
    until("Final: 65 knots indicated, flaps 30, aim for the 1,000 ft markers.",s=>s.out.agl<20,{max:180,track:{ias:[65,10,5],cl:[0,20]},grade:true,set:s=>{s.ctl.flapIdx=3;s.ctl.mix=Math.max(0.6,s.mixOpt+0.03);}}),
    until("Flare and touch down.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Stop. Note how much longer the roll is.",s=>s.out.gs<3,{max:80,landing:true})],noStall:true});
add({id:"kenosha",group:"mtn",title:"Crossing Kenosha Pass westbound",where:"US 285 corridor, pass about 10,000 ft, wind 270 at 20",topics:["da","minimums","pave"],
  setup:()=>{const [px,pz]=W().llToXZ(39.413,-105.757),b=30*Math.PI/180,d=6*NM;const x=px+Math.sin(b)*d,z=pz-Math.cos(b)*d;const mvv=W().magVarAt(x,z);
    return {x,z,mslFt:11500,hdg:(210-mvv+360)%360,kias:85,thr:1,mix:0.82,windFrom:270+mvv,windKt:20,tempC:-5,magVar:mvv};},
  brief:"<p>Kenosha Pass, about 10,000 ft, is a common way from the Denver area into South Park and on to Leadville. Mountain flying guidance is to cross a pass at least 1,000 ft above it, and 2,000 ft when it's windy, and to approach at a 45 degree angle so you can turn away toward lower terrain if a downdraft hits. Approaching a pass into a west wind puts you on the downwind side, where the air spills down the slope.</p><p>You start 6 NM northeast of the pass at 11,500 ft, over the US 285 valley, with the pass straight ahead. Climb to 12,000 or more before you get there. If you can't make 1,000 ft above the pass a mile out, turn away and climb.</p>",
  steps:[
    until("Climb at Vy toward the pass. Watch the VSI for sink as you near the ridge.",(s,c,Ls)=>Ls.passDist(s)<0.4,{max:600,track:{ias:[74,10,10]},grade:true,enter:(s,c,Ls)=>{const [x,z]=W().llToXZ(39.413,-105.757);Ls.pass={x,z,elev:10000};Ls.passDist=s=>Math.hypot(s.pos[0]-x,s.pos[2]-z)/NM;}}),
    act((s,c,Ls)=>{const above=s.inst.alt-10000;Ls.note("Crossed the pass "+Math.round(above)+" ft above it. "+(above>=2000?"That meets the 2,000 ft windy-day guidance.":above>=1000?"That meets 1,000 ft but not the 2,000 ft windy-day guidance.":"Too low. With 20 knots of wind over the ridge, that's a real downdraft risk."),above<1000);Ls.crossAbove=above;}),
    hold("South Park opens up ahead. Ease the power back and level off.",30,null)],
  grade:(Ls)=>Ls.crossAbove>=1000});
add({id:"aspen",group:"mtn",title:"Into Aspen: runway 15 down the valley",where:"KASE, 3.5 NM final, 7,820 ft",topics:["landperf","illusions","da"],
  setup:()=>onFinal("KASE","15",3.5,{tempC:0,windFrom:150+10,windKt:5}),
  brief:"<p>Aspen sits in the Roaring Fork Valley with high terrain on both sides and rising terrain past the far end. Arrivals are typically to runway 15 down the valley and departures on 33, because there's no room to climb out straight ahead to the south. Check the Chart Supplement and local procedures before you go for real.</p><p>You start 3.5 NM out. Look at the map: farther out, a straight line down the runway centerline runs into a ridge at about 9,200 ft, which is why real arrivals follow the valley in rather than flying a long straight-in.</p><p>Watch for the narrow valley illusion. A slope that rises toward the runway makes you feel high, so you descend too low.</p>",
  steps:[
    until("Fly the 3 degree path: 65 knots, flaps 30. Terrain will fill the windows. Trust the runway picture.",s=>s.out.agl<20,{max:300,track:{ias:[65,10,5],cl:[0,25]},grade:true,set:s=>{s.ctl.flapIdx=3;s.ctl.mix=Math.max(0.65,s.mixOpt+0.03);}}),
    until("Flare and touch down.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Stop.",s=>s.out.gs<3,{max:80,landing:true})],noStall:true});
add({id:"eagle",group:"mtn",title:"Eagle County: valley approach to runway 25",where:"KEGE, 6 NM final, 6,548 ft",topics:["landperf","da","xwind"],
  setup:()=>onFinal("KEGE","25",6,{tempC:2,windFrom:250+10,windKt:10,gustKt:6}),
  brief:"<p>Eagle sits in the Eagle River valley along I-70, with ridges on both sides. Valley winds can be gusty and change direction near the ground. Fly a stable approach and be ready for a go-around.</p>",
  steps:[
    until("Final: 67 knots, flaps 30, track the centerline.",s=>s.out.agl<20,{max:600,track:{ias:[67,10,5],cl:[0,25]},grade:true,set:s=>{s.ctl.flapIdx=3;}}),
    until("Flare and touch down.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Stop.",s=>s.out.gs<3,{max:80,landing:true})],noStall:true});
add({id:"wave",group:"mtn",title:"Downdrafts: crossing the Divide in a west wind",where:"West of Boulder, 13,500 ft, wind 280 at 35",topics:["minimums","vfrimc","adm"],
  setup:()=>at(40.0,-105.8,13500,90,{kias:95,thr:0.95,mix:0.75,windFrom:280+10,windKt:35,tempC:-12}),
  brief:"<p>With strong west wind over the Continental Divide, air pours down the east slopes. Downdrafts can exceed what a 172 can climb, and the turbulence on the lee side can be severe. Many local instructors set personal minimums: no mountain crossings when winds at ridge level are above about 25 knots.</p><p>You start just west of the Divide heading east, toward Boulder. Watch the VSI and the terrain clearance as you cross onto the lee side. Your job: keep 1,500 ft or more above the terrain and keep the airspeed out of the yellow arc in the turbulence.</p>",
  steps:[
    hold("Hold heading 090 and full climb power across the Divide. Slow to 95 knots or less in turbulence.",120,{agl:[1500,null],ias:[95,25,25]},{grade:true})],
  watch:(s,Ls)=>{if(s.out.updraft<-800&&!Ls.sinkNoted){Ls.sinkNoted=1;Ls.note("Sink of "+Math.round(-s.out.updraft)+" fpm on the lee side.");}}});

/* =========================================================== */
G("emer","Emergencies","Engine failures and carburetor ice near home.");
add({id:"engcruise",landAnywhere:true,group:"emer",title:"Engine failure in cruise",where:"Southeast of Centennial, 7,500 ft, under the Class B shelf",topics:["engfailcruise","glideperf","precaution"],acs:"ACS: best glide speed ±10 kt.",
  setup:()=>nearAp("KAPA",5,4,7500-5885,360,{kias:98,thr:0.86,failAt:12}),
  brief:"<p>A few seconds in, the engine will quit. The sequence: <b>Airspeed</b> (best glide, 68 knots), <b>Best place</b> (Centennial is a few miles north-northwest, or a field), <b>Checklist</b> (fuel selector, mixture rich, carb heat on, try a restart). Glide ratio is about 9 to 1: from about 1,600 ft above the ground that's roughly 2.5 NM in still air, so decide fast.</p>",
  steps:[
    until("Cruise, heading 360, under the Class B shelf.",s=>!s.eng.running,{max:20,optional:true}),
    until("ENGINE FAILURE. Pitch for 68 knots now.",s=>Math.abs(s.inst.ias-68)<8,{max:10,grade:true,score:c=>c.done&&c.time<6?1:c.done?0.6:0}),
    until("Turn toward Centennial and hold best glide. Carb heat on (H).",s=>s.out.agl<400,{max:400,track:{ias:[68,10,10]},grade:true}),
    until("Land on a runway if you can make one, otherwise a field into the wind.",s=>s.wow&&s.out.gs<3,{max:120,landing:true})]});
add({id:"engto",landAnywhere:true,group:"emer",title:"Engine failure after takeoff",where:"Centennial 35L, engine quits at about 400 ft",topics:["engfailtakeoff","glideperf"],
  setup:()=>onRunway("KAPA","35L",{tempC:15}),
  brief:"<p>The most dangerous engine failure is low, just after takeoff. Below about 1,000 ft above the ground the rule is land <b>straight ahead</b>, within about 30 degrees either side. The turn back to the runway (the impossible turn) kills pilots: it takes far more altitude than people expect, at a bank angle where stall speed is rising.</p><p>Take off normally. The engine will quit around 400 ft above the field.</p>",
  steps:[
    until("Normal takeoff, Vy climb.",s=>s.out.agl>400,{max:120,act2:1}),
    act(s=>{s.eng.running=false;s.eng.why="engine failure";}),
    until("ENGINE FAILURE. Nose down immediately, 68 knots.",s=>s.inst.ias>58&&s.out.pitch<4,{max:6,grade:true,score:c=>c.done&&c.time<3?1:c.done?0.5:0}),
    until("Land ahead. Small heading changes only, keep the bank under 30 degrees.",s=>s.wow&&s.out.gs<3,{max:120,track:{bankAbs:[0,30],ias:[68,10,10]},grade:true,landing:true})]});
add({id:"carbice",group:"emer",title:"Carburetor ice",where:"Practice area southeast of Centennial, 8,500 ft, humid and cool",topics:["carbice","enginetrouble"],
  setup:()=>PRACTICE(8500,360,{kias:100,thr:0.62,carbIce:0.0035,tempC:5}),
  brief:"<p>Carb ice can form with outside air from about 20°F to 70°F in humid air, even on clear days, and most easily at low power. The first sign in a fixed pitch propeller airplane is a slow, unexplained drop in RPM. Carb heat (<kbd>H</kbd>) melts it. When you pull carb heat with ice present, the RPM drops further at first, maybe with roughness, as the water goes through the engine, then rises as the ice clears.</p>",
  steps:[
    hold("Cruise at 8,500 ft heading 360. Keep an eye on the tachometer.",400,{alt:[8500,150]},{stopIf:(s,c,Ls)=>(s.ctl.carbHeat&&s.eng.ice>0.06)||!s.eng.running,grade:false,tick:(s,c,Ls)=>{if(s.ctl.carbHeat&&s.eng.ice<0.03&&!Ls.early){Ls.early=1;Ls.note("You pulled carb heat before any symptom. Good habit at low power, but here the job is to spot the RPM drop, so turn it back off and watch the tach.");}}}),
    act((s,c,Ls)=>{const drop=Math.round(s.eng.ice*100);Ls.note(s.eng.running?(s.ctl.carbHeat?"Carb heat applied with ice at "+drop+" percent.":"Never applied carb heat."):"The engine quit from carburetor ice.",!s.eng.running);Ls.iceAt=drop;}),
    until("Leave the carb heat on until the RPM recovers fully, then turn it off.",s=>s.eng.ice<0.02,{max:120})],
  grade:(Ls)=>Ls.iceAt!=null&&Ls.iceAt>=6&&Ls.iceAt<40});

/* =========================================================== */
G("inst","Instruments and navigation","Failures you have to recognize, VOR navigation, and the 180 degree turn out of cloud.");
add({id:"pitot",group:"inst",title:"Pitot blockage in the climb",where:"Southeast of Centennial, climbing through 8,000 ft",topics:["pitotblock","pitot"],
  setup:()=>PRACTICE(8000,90,{kias:76,thr:1,trim:0.1}),
  brief:"<p>Climb as normal. Something will go wrong with one instrument. Work out what failed from how the instruments disagree, then answer the question.</p>",
  steps:[
    hold("Vy climb, 74 knots, heading 090.",20,{ias:[74,10,5]}),
    act(s=>{s.fail.pitot=true;}),
    hold("Keep climbing at the same pitch attitude and power. Watch the airspeed indicator.",40,null),
    {quiz:{q:"The airspeed reading has been climbing steadily even though your pitch and power haven't changed. What failed?",a:["The pitot tube and its drain hole are both blocked, so the airspeed indicator now acts like an altimeter","The static port is blocked","The vacuum pump failed"],why:"With the ram air inlet and drain both blocked, the pressure trapped in the pitot line stays fixed while outside static pressure drops as you climb. The difference grows, so the airspeed reads higher and higher."}},
    hold("Fly by pitch and power: 8 to 10 degrees nose up and full power gives a Vy climb. Level at 9,500 and set cruise power.",60,{altMax:[9700]})]});
add({id:"vacuum",group:"inst",title:"Vacuum failure: partial panel",where:"Southeast of Centennial, 8,500 ft",topics:["vacuumsys","attindicator","headingind"],acs:"ACS (basic attitude instrument flying): altitude ±200 ft, heading ±20°, airspeed ±10 kt.",
  setup:()=>PRACTICE(8500,90,{kias:98,thr:0.86,trim:-0.03}),
  brief:"<p>The attitude indicator and heading indicator run on the vacuum pump. The turn coordinator is electric. If the vacuum fails, the two gyros slowly spin down and drift with no flag. Pilots who keep believing them lose control. Cross-check: if the attitude indicator shows a bank but the turn coordinator is level and the heading isn't changing, the attitude indicator is wrong.</p>",
  steps:[
    hold("Hold 8,500 ft and heading 090.",20,{alt:[8500,100]}),
    act(s=>{s.fail.vacuum=true;}),
    hold("Keep flying by your panel.",45,null),
    {quiz:{q:"Your attitude indicator shows a growing bank, but the turn coordinator is level and the altimeter steady. Which instruments can you trust?",a:["The turn coordinator, airspeed, altimeter and VSI. The vacuum gyros have failed","The attitude and heading indicators. The turn coordinator is wrong","None of them"],why:"The attitude and heading indicators are vacuum driven in this airplane and the turn coordinator is electric. When the vacuum gyros disagree with everything else, they're the ones that failed. Cover them and fly partial panel."}},
    until("Partial panel: use the turn coordinator for bank and the magnetic compass for heading. Turn to 180 at standard rate.",s=>hd(s.out.hdg,180)<15,{max:120,track:{alt:[8500,200],ias:[95,10,10]},grade:true}),
    hold("Hold 180 and 8,500 ft.",30,{alt:[8500,200],hdg:[180,20],ias:[95,10,10]},{grade:true})]});
add({id:"vor",group:"inst",title:"VOR: intercept and track to Falcon",where:"East of Denver, tracking to Falcon VOR (FQF)",topics:["voruse","vortrack","vor"],acs:"ACS (navigation): altitude ±200 ft, heading ±15°.",
  setup:()=>{const v=W().vor("FQF");const x=v.x+16*NM,z=v.z+4*NM;return {x,z,mslFt:8500,hdg:270,kias:98,thr:0.86,trim:-0.03,magVar:W().magVarAt(x,z),nav:"FQF",obs:270};},
  brief:"<p>The NAV radio is tuned to Falcon VOR (FQF). To fly <b>to</b> the station on the 090 radial, set the OBS to 270, the reciprocal of 090. The flag should read TO. If the needle is right, the course is to your right. Turn toward the needle: intercept at 30 degrees, then turn onto 270 as the needle centers.</p><p>OBS: <kbd>O</kbd> turns it 5 degrees, <kbd>I</kbd> 1 degree, add <kbd>Shift</kbd> to turn it the other way. Station data comes from OurAirports, so check that FQF is still in service before you rely on it.</p>",
  steps:[
    until("Set the OBS to 270, read the needle and flag, and turn 30 degrees toward the needle to intercept.",(s,c,Ls)=>Math.abs(Ls.vor.dots)<1&&Ls.obs===270&&Ls.vor.flag==="TO",{max:400,track:{alt:[8500,200]},grade:true}),
    until("Track inbound: needle centered, wind correction as needed, until the flag flips at station passage.",(s,c,Ls)=>Ls.vor.flag==="FROM",{max:900,track:{alt:[8500,200],cdi:[0,2.5]},grade:true})]});
add({id:"imc",group:"inst",title:"Into the clouds: the 180 degree turn",where:"North of Erie, 8,000 ft, ceiling lowering",topics:["disorient","vfrimc","vestib"],acs:"ACS (basic attitude instrument flying): altitude ±200 ft, heading ±20°, airspeed ±10 kt.",
  setup:()=>nearAp("KEIK",0,-6,8000-5130,360,{kias:98,thr:0.85,trim:-0.03,weather:{visSM:6,cloud:{baseFt:8700,tops:11000,cover:0.7}}}),
  brief:"<p>VFR into instrument conditions is one of the deadliest accident types in general aviation. Your inner ear can't sense a slow bank, so in cloud you can roll into a descending spiral while feeling level.</p><p>The way out: eyes on the attitude indicator, wings level, and make a standard rate turn of 180 degrees back to where it was clear, holding altitude. Then tell someone. In real life, ask ATC for help.</p>",
  steps:[
    until("Continue north. The clouds are lowering ahead.",(s,c)=>c.time>12,{max:20}),
    act((s,c,Ls)=>{Ls.setWeather({visSM:3,cloud:{baseFt:7700,tops:11000,cover:1}});}),
    hold("You're in cloud. Eyes inside: wings level, hold altitude for 10 seconds.",10,{alt:[8000,200],bankAbs:[0,10]},{grade:true}),
    until("Standard rate turn left to 180, holding altitude.",s=>hd(s.out.hdg,180)<15,{max:120,track:{alt:[8000,200],ias:[95,10,10],bankAbs:[15,10]},grade:true}),
    hold("Roll out on 180 and hold it until you're back in the clear.",30,{alt:[8000,200],hdg:[180,20]},{grade:true})]});

/* =========================================================== */
G("radio","Radio and towered airports","Talk to Centennial and Rocky Mountain Metro towers, and self-announce at a non-towered field. Other traffic is flying the pattern.");
const ATC=()=>window.FATC&&FATC.state();
add({id:"twrpattern",group:"radio",title:"Towered departure and closed traffic, Centennial",where:"KAPA runway 35R, tower 118.9, two other airplanes in the pattern",topics:["towered","radio","phrase","pattern"],atc:{enforce:true,traffic:2,required:true,ap:"KAPA"},
  setup:()=>onRunway("KAPA","35R",{tempC:8,windFrom:350+W().magVarAt(0,0),windKt:6}),
  brief:"<p>Centennial is one of the busiest general aviation airports in the country. This lesson simulates its tower with two other airplanes in the pattern. You're at the end of runway 35R, ready to go.</p><p>Listen to the ATIS first and note the letter. Call the tower, ready for departure, closed traffic. <b>Don't roll until you hear \"cleared for takeoff\"</b>: starting a takeoff without it is a runway incursion. Fly the pattern the tower assigns, report midfield downwind, and don't land without \"cleared to land\". If the tower says follow traffic, find it before you turn base.</p><p>The radio panel is at the bottom left. Press <kbd>1</kbd> to <kbd>6</kbd> to pick a call. The tower answers out loud.</p><p class=\"small\">Simplified simulation: no ground control or taxi, and the tower's wording is generic AIM phraseology, not Centennial's actual procedures.</p>",
  steps:[
    until("Listen to the ATIS, then call the tower: ready for departure, closed traffic.",()=>ATC()&&ATC().cleared.to,{max:180,grade:true,score:c=>c.done?1:0}),
    until("Cleared for takeoff. Full power, centerline, rotate at 55, climb at Vy.",s=>!s.wow&&s.out.agl>300,{max:90}),
    until("Fly the right closed traffic at about 6,800 ft. Report midfield downwind when the radio offers it.",()=>ATC()&&ATC().cleared.land,{max:420,track:{alt:[6800,150]},grade:true}),
    until("Cleared to land. Follow any traffic you were given, then base and final, flaps 30, 65 knots.",s=>s.wow&&s.lastTouch,{max:420}),
    until("Slow down and stop on the runway.",s=>s.out.gs<3,{max:80,landing:true}),
    until("Tell the tower you're clear of the runway.",()=>ATC()&&ATC().clear,{max:60,grade:true,score:c=>c.done?1:0})]});
add({id:"bjcarrive",group:"radio",title:"Arrival at Rocky Mountain Metro with the tower",where:"12 NM southeast of KBJC, 7,500 ft under the Class B shelf, tower 118.6",topics:["towered","atcservices","radio"],atc:{enforce:true,traffic:1,required:true,ap:"KBJC"},
  setup:()=>{const a=W().ap("KBJC");const mv=W().magVarAt(a.x,a.z);const x=a.x+8*NM,z=a.z+9*NM;return {x,z,mslFt:7500,hdg:(315-mv+360)%360,kias:98,thr:0.85,trim:-0.03,windFrom:300+mv,windKt:9,tempC:6,magVar:mv,_rw:["KBJC","30R"]};},
  brief:"<p>You're southeast of Rocky Mountain Metro heading in to land. Class D airspace requires two-way radio contact before you enter it: the tower must answer with your callsign. The Class D here is the real one from FAA data: surface to 8,000 ft MSL, drawn as a dashed blue line on the chart (press Map). Right above you the Denver Class B starts at 8,000 ft, so stay at 7,500 or below until you're on the ground.</p><p>Get the ATIS, then call the tower well before 4 NM out with your position, altitude and the ATIS letter. Enter the pattern as instructed, report midfield, land with a clearance, then report clear of the runway.</p>",
  steps:[
    until("Listen to the ATIS and note the letter.",()=>ATC()&&ATC().heardAtis,{max:120,grade:true,score:c=>c.done?1:0}),
    until("Call the tower, inbound for landing, before you reach the dashed blue Class D boundary on the chart.",()=>ATC()&&ATC().contact.tower,{max:240,grade:true,score:c=>c.done?1:0}),
    until("Enter downwind as instructed and report midfield.",()=>ATC()&&ATC().cleared.land,{max:600}),
    until("Cleared to land. Base, final, flaps 30, 65 knots.",s=>s.wow&&s.lastTouch,{max:400}),
    until("Stop on the runway.",s=>s.out.gs<3,{max:80,landing:true}),
    until("Report clear of the runway.",()=>ATC()&&ATC().clear,{max:60})]});
add({id:"ctaf",group:"radio",title:"Non-towered pattern at Erie: self-announce",where:"6 NM northeast of KEIK, 6,800 ft, CTAF from the airport data",topics:["nontowered","radio","pattern"],atc:{traffic:1,required:true,ap:"KEIK"},
  setup:()=>{const a=W().ap("KEIK");const mv=W().magVarAt(a.x,a.z);const x=a.x+5*NM,z=a.z-4*NM;return {x,z,mslFt:6800,hdg:(215-mv+360)%360,kias:95,thr:0.8,trim:-0.03,windFrom:340+mv,windKt:6,tempC:6,magVar:mv,_rw:["KEIK","34"]};},
  brief:"<p>No tower here. Everyone shares one frequency, the CTAF, and announces where they are and what they're doing, ending the call with the airport name. Check the AWOS for wind and altimeter. Announce 10 or so miles out, then downwind, base, final, and clear of the runway. Runway 34 uses left traffic, so the downwind is east of the field: you're coming in from the northeast for a 45 degree entry. Coming from the south would take you through the Rocky Mountain Metro Class D, which needs a call to that tower first. Look for the other airplane in the pattern.</p><p>Erie's frequencies here come from the OurAirports data, and the runway details were checked against AirNav. Confirm the current CTAF in the Chart Supplement.</p>",
  steps:[
    until("Listen to the AWOS, then announce your position and intentions.",()=>ATC()&&ATC().announced.ctaf_in,{max:240,grade:true,score:c=>c.done?1:0}),
    until("Enter the downwind for runway 34 and announce it.",()=>ATC()&&ATC().announced.ctaf_downwind,{max:400,grade:true,score:c=>c.done?1:0}),
    until("Announce base, then final, and land.",s=>s.wow&&s.lastTouch,{max:400}),
    until("Stop, then announce clear of the runway.",()=>ATC()&&ATC().announced.ctaf_clear,{max:120,landing:true})]});

/* =========================================================== */
G("xc","Cross-country","A real mountain trip from Centennial to Leadville with a navigation log, fuel planning, radio calls and a diversion.");
function town(n){const t=(W().feat&&W().feat.towns||[]).find(t=>t.n===n);return t?{x:t.x,z:t.z}:null;}
function xcRoute(){const a=W().ap("KAPA"),b=W().ap("KAEJ"),l=W().ap("KLXV");const [kx,kz]=W().llToXZ(39.413,-105.757),[tx,tz]=W().llToXZ(38.912,-105.975);
  const T=(n,note)=>Object.assign({n},town(n),{note});
  return [{n:"KAPA",x:a.x,z:a.z},T("Bailey","US 285 enters the foothills"),T("Grant","Follow the US 285 valley: a direct line to the pass crosses an 11,500 ft ridge"),
    {n:"Kenosha Pass",x:kx,z:kz,note:"About 10,000 ft. Cross 2,000 ft above in wind"},T("Fairplay","South Park, ground about 9,900 ft"),{n:"Trout Creek Pass",x:tx,z:tz,note:"About 9,500 ft, US 24/285"},
    {n:"KAEJ",x:b.x,z:b.z,note:"Buena Vista, 7,946 ft, the best alternate on this route"},{n:"KLXV",x:l.x,z:l.z,note:"Leadville, 9,927 ft. Lean for the approach"}];}
const wpIs=(Ls,name)=>{const R=Ls.lesson.route;const i=R.findIndex(w=>w.n===name);return (Ls.wp||1)>i;};
add({id:"xc",group:"xc",title:"Cross-country: Centennial to Leadville through the passes",where:"KAPA › Bailey › Grant › Kenosha Pass › Fairplay › Trout Creek Pass › Buena Vista › KLXV, about 125 NM",topics:["xcplan","navlog","deadreck","fuelplan","pilotage"],
  atc:{enforce:true,ap:"KAPA",depDir:"southwest",traffic:1},cruise:{ias:100,alt:12500,thr:0.9},
  setup:function(){this.route=xcRoute();return onRunway("KAPA","35R",{tempC:5,windFrom:250+W().magVarAt(0,0),windKt:15,fuelGal:40,weight:2400});},
  brief:"<p>A trip many Denver pilots make: southwest up the US 285 corridor, over Kenosha Pass into South Park, south over Trout Creek Pass into the Arkansas valley at Buena Vista, then north up the valley to Leadville. It avoids crossing the Mosquito Range, the highest terrain, by flying around it.</p><p>The navigation log is worked out from this flight's wind, with magnetic headings from the World Magnetic Model. Open <b>Nav log</b> any time. The data strip shows your next checkpoint with its bearing, distance and time. Cruise at 12,500 ft, the legal VFR altitude for westbound courses and the highest you can fly for more than 30 minutes without supplemental oxygen for the crew (14 CFR 91.211). Lean as you climb. Watch the fuel against the plan, and keep a 30 minute reserve.</p><p>Use <b>Time</b> to fly at 2x or 4x on the long legs.</p><p class=\"small\">Checkpoint towns come from public map data, and the two pass positions were checked against the terrain. This is practice for the decisions, not a substitute for a sectional and a mountain checkout.</p>",
  steps:[
    until("Get the ATIS, then call Centennial Tower ready for departure, southwest departure.",()=>window.FATC&&FATC.state()&&FATC.state().cleared.to,{max:240,grade:true,score:c=>c.done?1:0}),
    until("Take off and turn toward Bailey. Stay below the Denver Class B shelf shown on the chart (blue lines, floor in hundreds of feet) until you're clear of it, then climb to 12,500 ft. Lean as you climb.",(s,c,Ls)=>s.inst.alt>12300||wpIs(Ls,"Bailey"),{max:1500}),
    until("Bailey, then Grant, then Kenosha Pass. Hold 12,500 ft. Follow US 285 past Grant.",(s,c,Ls)=>wpIs(Ls,"Kenosha Pass"),{max:2400,track:{alt:[12500,200]},grade:true}),
    until("Across South Park to Fairplay, then Trout Creek Pass.",(s,c,Ls)=>wpIs(Ls,"Trout Creek Pass"),{max:2400,track:{alt:[12500,200]},grade:true}),
    until("Down to Buena Vista. Check the fuel against the log. Then turn north up the valley to Leadville.",(s,c,Ls)=>wpIs(Ls,"KAEJ"),{max:1500}),
    until("Leadville: announce on the CTAF, lean for the approach, enter the pattern and land.",s=>s.wow&&s.lastTouch,{max:2400}),
    until("Stop on the runway.",s=>s.out.gs<3,{max:100,landing:true}),
    act((s,c,Ls)=>{const P=Ls.plan,res=P.gph/2;Ls.note("Fuel at shutdown "+s.fuel.toFixed(1)+" gal. The plan called for "+P.totF.toFixed(1)+" gal en route; a 30 minute reserve here is about "+res.toFixed(1)+" gal.",s.fuel<res);})]});
add({id:"divert",group:"xc",title:"Diversion: rough engine in the Arkansas valley",where:"Trout Creek Pass › Buena Vista › Leadville, engine trouble north of Buena Vista",topics:["lost","precaution","enginetrouble","adm"],
  atc:{traffic:0},cruise:{ias:95,alt:11500,thr:0.85},
  setup:function(){const R=xcRoute();this.route=R.slice(5);const t=R[5],b=R[6];const mv=W().magVarAt(t.x,t.z);const hT=(Math.atan2(b.x-t.x,-(b.z-t.z))*180/Math.PI+360)%360;
    return {x:t.x,z:t.z,mslFt:11500,hdg:(hT-mv+360)%360,kias:95,thr:0.85,mix:0.85,tempC:0,windFrom:200+mv,windKt:10,fuelGal:24,weight:2350,magVar:mv};},
  brief:"<p>You're over Trout Creek Pass at 11,500 ft headed for Buena Vista, then north up the valley to Leadville. A few minutes past Buena Vista, the engine will start running rough and lose power.</p><p>The decision is yours: where's the nearest <i>suitable</i> airport? Not just the closest dot, but the one you can reach with the power you have, at a density altitude where you can still land and stop. The map shows the nearest airport with its bearing and distance. Announce on that airport's CTAF and land.</p>",
  steps:[
    until("Fly to Buena Vista (KAEJ), then turn north toward Leadville.",(s,c,Ls)=>wpIs(Ls,"KAEJ"),{max:900}),
    until("Continue north up the valley.",(s,c,Ls)=>{const b=W().ap("KAEJ");return Math.hypot(s.pos[0]-b.x,s.pos[2]-b.z)/NM>6;},{max:600}),
    act((s,c,Ls)=>{s.eng.partial=0.62;s.eng.rough=0.6;Ls.failT=s.t;}),
    until("The engine is running rough and losing power. Fly the airplane, pick the nearest suitable airport, and turn now.",(s,c,Ls)=>{const b=W().ap("KAEJ"),l=W().ap("KLXV");const tb=(Math.atan2(b.x-s.pos[0],-(b.z-s.pos[2]))*180/Math.PI+360)%360;return Math.abs(((s.out.hdgT-tb+540)%360)-180)<30||s.t-Ls.failT>60;},{max:70,grade:true,score:(c,s,Ls)=>c.time<30?1:c.time<60?0.6:0.3}),
    until("Get it on the ground at the airport you chose. Announce on the CTAF.",s=>s.wow&&s.out.gs<3,{max:900,landing:true}),
    act((s,c,Ls)=>{const g=s.ground(s.pos[0],s.pos[2]);const ap=g.id?g.id.ap.id:null;Ls.divertTo=ap;Ls.note(ap==="KAEJ"?"Diverted to Buena Vista: closer, about 2,000 ft lower and with a longer runway than Leadville. The right call.":ap==="KLXV"?"Diverted to Leadville. You made it, but Buena Vista was behind you, closer and 2,000 ft lower, which matters with a sick engine.":"Landed off airport.",ap!=="KAEJ"&&ap!=="KLXV");})],
  landAnywhere:true,grade:(Ls)=>Ls.divertTo==="KAEJ"||Ls.divertTo==="KLXV"});
L.byId=id=>L.list.find(x=>x.id===id);
})();
