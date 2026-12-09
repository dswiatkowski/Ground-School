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

add({id:"altfail",group:"emer",title:"Alternator failure: load shedding",where:"Practice area southeast of Centennial, 7,500 ft, Centennial about 21 NM northwest",topics:["adm","enginetrouble"],landAnywhere:true,
  setup:()=>PRACTICE(7500,308,{kias:100,thr:0.8}),
  brief:"<p>The alternator quits. The engine keeps running (the magnetos are independent), but the bus is now fed by the battery alone, and the battery will not last forever. Watch for the <b>LOW VOLTS</b> light and the ammeter reading a discharge. The checklist idea: confirm it (voltmeter and ammeter), try the alternator switch and the field breaker once, and if power does not come back, <b>shed load</b>, then <b>land as soon as practical</b>.</p><p>Shed what you don't need to fly: landing light (<kbd>;</kbd> opens the switch panel), strobe, beacon, pitot heat if you are not in visible moisture, and nav lights by day. Keep COM1 for Centennial. Press <kbd>Y</kbd> for pitot heat, <kbd>J</kbd> for the GPS to fly direct to Centennial.</p><p>The battery here starts partly depleted so the lesson fits in a few minutes. All electrical figures are simulator values, not any POH's numbers. With everything on, the radios will drop out before Centennial; with load shed they will not.</p>",
  steps:[
    act(s=>{if(!window.FELEC)return;FELEC.setLoads(s,{landing:1,pitot:1,strobe:1,nav:1,beacon:1});FELEC.setSoc(s,0.3);}),
    hold("Cruise toward Centennial, heading 308.",12,{alt:[7500,200]}),
    act((s,c,Ls)=>{if(window.FELEC){FELEC.failure(s,"alt",0);Ls.note("The alternator failed. Battery only.",false);}}),
    until("ALTERNATOR FAILURE. LOW VOLTS and a discharging ammeter. Shed load: landing light, strobe, beacon and pitot heat off (; opens the switch panel, Y is pitot heat).",s=>window.FELEC?FELEC.nonEssentialAmps(s)<0.5:true,{max:120,grade:true,score:c=>c.done&&c.time<45?1:c.done?0.6:0}),
    act((s,c,Ls)=>{Ls.shed=true;}),
    until("Land as soon as practical. Centennial is northwest. Keep COM1 for the tower and watch the voltmeter.",s=>s.wow&&s.out.gs<3,{max:1200,landing:true}),
    act((s,c,Ls)=>{Ls.radiosAtEnd=window.FELEC?FELEC.avionicsPowered(s):true;Ls.note(Ls.radiosAtEnd?"The radios were still alive when you landed.":"The bus went dead before you landed: radios and GPS lost.",!Ls.radiosAtEnd);})],
  grade:(Ls)=>!!Ls.shed&&!!Ls.radiosAtEnd});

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
    until("Partial panel: use the turn coordinator for bank and the magnetic compass for heading. Turn to 180 at standard rate.",s=>hd(s.out.hdg,180)<15,{max:120,track:{alt:[8500,200],ias:[90,10,10]},grade:true}),
    hold("Hold 180 and 8,500 ft.",30,{alt:[8500,200],hdg:[180,20],ias:[90,10,10]},{grade:true})]});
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
    until("Standard rate turn left to 180, holding altitude.",s=>hd(s.out.hdg,180)<15,{max:120,track:{alt:[8000,200],ias:[90,10,10],bankAbs:[15,10]},grade:true}),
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

add({id:"gpsdivert",group:"xc",title:"Diversion with GPS: nearest suitable airport",where:"North of Longmont, 6,800 ft, engine trouble",topics:["lost","precaution","adm"],atc:{traffic:0},landAnywhere:true,
  setup:()=>nearAp("KAPA",-5,-40,6800-5885,360,{kias:95,thr:0.8}),
  brief:"<p>You are northbound at 6,800 ft over open country when the engine starts to run rough and loses power. Fly the airplane first. Then use the GPS (<kbd>J</kbd> opens it): the list shows the nearest airports with bearing, distance and longest runway, and a star marks one whose runway meets this simulator's rough minimum for your airplane. <kbd>Shift</kbd>+<kbd>J</kbd> goes direct-to the nearest suitable one, or tap an airport in the list. Turn to the bearing, keep the CDI centered, and announce on the CTAF.</p><p>The GPS is an aid, not a decision maker: the closest dot is not always the best field. Check wind and runway length. The GPS in this sim is a simple training unit and needs power; with the bus dead it goes dark.</p>",
  steps:[
    hold("Cruise north at 6,800 ft.",12,{alt:[6800,250]}),
    act((s,c,Ls)=>{s.eng.partial=0.62;s.eng.rough=0.6;Ls.failT=s.t;const n=window.FGPS&&FGPS.nearest?FGPS.nearest(s,12).filter(a=>a.suit).slice(0,2).map(a=>a.id):[];Ls.nearIds=n;Ls.note("Engine trouble. Nearest suitable airports at the failure: "+n.join(", "),false);}),
    until("The engine is rough and losing power. Open the GPS (J), pick the nearest suitable airport (Shift+J) and turn toward it.",(s,c,Ls)=>{const id=window.FGPS&&FGPS.dtoId();if(!id)return false;const a=W().ap(id)||W().vor(id);if(!a)return false;const tb=(Math.atan2(a.x-s.pos[0],-(a.z-s.pos[2]))*180/Math.PI+360)%360;Ls.dtoId=id;return Math.abs(((s.out.hdgT-tb+540)%360)-180)<30;},{max:90,grade:true,score:c=>c.done&&c.time<30?1:c.done?0.6:0.2}),
    until("Fly to the airport and land. Announce on the CTAF.",s=>s.wow&&s.out.gs<3,{max:900,landing:true}),
    act((s,c,Ls)=>{const g=s.ground(s.pos[0],s.pos[2]);const ap=g.id?g.id.ap.id:null;Ls.divertTo=ap;const ok=!!ap&&(Ls.nearIds||[]).includes(ap);Ls.note(ok?"Landed at "+ap+", one of the two nearest suitable airports. Good use of the GPS.":ap?"Landed at "+ap+". It was not one of the two nearest suitable airports ("+(Ls.nearIds||[]).join(", ")+").":"Landed off airport.",!ok);})],
  grade:(Ls)=>!!Ls.dtoId&&!!Ls.divertTo&&(Ls.nearIds||[]).includes(Ls.divertTo)});
/* Find Centennial by pilotage: checkpoints and their sources live in terrain/vfr-checkpoints.json (FLAND, sim-landmarks.js) */
const LM=()=>window.FLAND,cpd=(s,id)=>{const c=LM()&&LM().cp(id);return c?LM().distNM(s,c):99;};
function findRoute(){const a=W().ap("KAPA"),f=LM().cp("FRANKTOWN"),p=LM().cp("PARKER");const st=Math.PI*120/180,x=a.x+Math.sin(st)*12*NM,z=a.z-Math.cos(st)*12*NM;
  return [{n:"Start",x,z},{n:"FRANKTOWN",x:f.x,z:f.z,note:"CO 83 meets CO 86 in the pine hills"},{n:"PARKER",x:p.x,z:p.z,note:"Town on Parker Road and Cherry Creek. Call Tower here"},{n:"KAPA",x:a.x,z:a.z,note:"Right downwind 35R, pattern 6,900 ft"}];}
function cpStep(id,say){return until(say,(s,c)=>{const d=cpd(s,id);c.min=Math.min(c.min==null?99:c.min,d);return d<1.0;},{max:900,grade:true,track:{alt:[7500,200]},score:c=>{const pa=c.n?(c.samples.alt||0)/c.n:1;return (c.done?1:Math.max(0,(2-(c.min||9))/2)*0.7)*(0.7+0.3*pa);}});}
function dwCheck(s,c){const e=W().rwEnd("KAPA","35R"),dx=s.pos[0]-e.x,dz=s.pos[2]-e.z,al=dx*e.ux+dz*e.uz,lat=dx*-e.uz+dz*e.ux;
  const tpa=5885+1000,dh=Math.abs(((s.out.hdgT-(e.hdgT+180))%360+540)%360-180);if(dh>35||al<-0.6*NM||al>e.len+NM)return false;
  const L_=Math.abs(lat);if(L_<0.35*NM||L_>1.8*NM)return false;c.side=lat>0?"right":"left";c.dAlt=s.inst.alt-tpa;return true;}
add({id:"findapa",group:"xc",title:"Find Centennial: pilotage by VFR checkpoints",where:"12 NM east-southeast of Centennial, 7,500 ft › Franktown › Parker › KAPA",topics:["pilotage","towered","pattern"],
  atc:{ap:"KAPA",rw:"35R",side:"right",traffic:1},cruise:{ias:100,alt:7500,thr:0.65},
  setup:function(){this.route=findRoute();const R=this.route,dx=R[1].x-R[0].x,dz=R[1].z-R[0].z;const brgT=(Math.atan2(dx,-dz)*180/Math.PI+360)%360,mv=W().magVarAt(R[0].x,R[0].z);if(LM())LM().resetReports();
    return Object.assign({x:R[0].x,z:R[0].z,mslFt:7500,hdg:(brgT-mv+360)%360,kias:100,thr:0.65,trim:-0.04,magVar:mv},{windFrom:350,windKt:8,gustKt:0});},
  brief:"<p>Student pilots coming home to Centennial often can't see the airport until they're almost over it: the runways blend into the suburbs. The fix is pilotage, flying from one landmark you can't miss to the next. The FAA's Denver VFR Terminal Area Chart marks VFR checkpoints with small magenta flags; Tower knows them, so \"over Parker\" is a complete position report.</p><p>You start 12 NM east-southeast of the field at 7,500 ft, below the Class B shelf (8,000 to 9,000 ft here). Fly to <b>Franktown</b> (where Parker Road, CO 83, meets CO 86), then north along Parker Road to <b>Parker</b>. Over Parker, call Centennial Tower with the checkpoint as your position, then find the field and join the pattern Tower gives you (expect right downwind for 35R at 6,900 ft). Land.</p><p>Open the Kneeboard (<kbd>D</kbd>), Map tab: checkpoints are drawn as magenta flags; tap one for what to look for. The readout shows the nearest checkpoint with bearing and distance. Try it with your eyes first. <b>Nav log</b> has headings for this wind.</p><p class=\"small\">Checkpoint names and positions come from the FAA Denver TAC and other sources listed on each Kneeboard card. Verify against the current chart for real flight.</p>",
  steps:[
    cpStep("FRANKTOWN","Fly to Franktown by pilotage. Hold 7,500 ft. Look for the crossroads town in the pine hills to the southwest."),
    cpStep("PARKER","Turn north to Parker: follow Parker Road (CO 83) north to the town on Cherry Creek. Hold 7,500 ft."),
    until("Over Parker, call Centennial Tower with your position (\"over Parker\"), altitude, intentions and the ATIS letter.",()=>{const S=window.FATC&&FATC.state();return !!(S&&S.contact&&S.contact.inbound);},{max:300,grade:true,score:c=>{if(!c.done)return 0;const r=LM()&&LM().reports.slice(-1)[0];return r&&r.ok?1:0.7;}}),
    until("Find the field and join the pattern: right downwind for 35R at 6,900 ft. Descend outside the pattern.",(s,c)=>dwCheck(s,c),{max:900,grade:true,score:c=>!c.done?0:(c.side==="right"?1:0.4)*(Math.abs(c.dAlt||0)<=200?1:Math.abs(c.dAlt)<=400?0.75:0.5)}),
    until("Fly the pattern and land on 35R.",s=>s.wow&&s.lastTouch,{max:900}),
    until("Stop on the runway.",s=>s.out.gs<3,{max:100,landing:true}),
    act((s,c,Ls)=>{const r=LM()?LM().reports:[];if(r.length)Ls.note(r.map(x=>"Reported "+x.name+(x.ok?" ("+x.d.toFixed(1)+" NM from it: accepted)":" while "+x.d.toFixed(1)+" NM away")).join(". ")+".",r.some(x=>!x.ok));})]});

/* =========================================================== */
/* The aircraft ladder: each lesson sets its own type. Speeds and power settings are this simulator's numbers; the real airplane's POH governs. */
G("ladder","Step up: bigger airplanes","After the 172: a high-performance 182, a complex R182, a turbocharged T182, a Cessna 310 twin and a Twin Otter turboprop. Each lesson is the checkout item that type is known for.");
const E0=s=>(s.out.engs&&s.out.engs[0])||{};
const failEng=(i,why)=>act(s=>{const e=s.engs[i];if(e){e.running=false;e.why=why||"engine failure";}});
const KEYS_CS="<p>Keys for these airplanes: <kbd>=</kbd>/<kbd>-</kbd> throttle, <kbd>.</kbd>/<kbd>,</kbd> propeller RPM, <kbd>M</kbd>/<kbd>N</kbd> mixture, <kbd>K</kbd> cowl flaps, <kbd>G</kbd> gear, <kbd>T</kbd> select left, right or both engines' levers.</p>";
add({id:"hp182",group:"ladder",type:"c182",title:"182: constant-speed prop and cowl flaps",where:"Centennial runway 35R",topics:["prop","engine"],
  setup:()=>onRunway("KAPA","35R",{cowl:1}),
  brief:"<p>The 182's 230 hp engine makes this a high-performance airplane (14 CFR 61.31(f)). Two new controls: the blue <b>propeller</b> lever sets RPM and a governor holds it, so the throttle now sets <b>manifold pressure</b>. Rule of thumb: to add power, mixture, then prop, then throttle; to reduce, throttle, then prop. Cowl flaps open for takeoff and climb, closed in cruise and descent, watching cylinder head temperature (CHT).</p>"+KEYS_CS+"<p>The panel's engine cluster shows manifold pressure, RPM, CHT and fuel flow.</p>",
  steps:[
    until("Mixture leaned for takeoff at this elevation, prop full forward, cowl flaps open. Full throttle, rotate about 55 knots, climb at 80.",s=>s.out.agl>600,{max:120,track:{ias:[80,10,8]},grade:true}),
    until("Climb power: throttle back to about 25 inches, then prop to about 2,400 RPM. Keep the cowl flaps open.",s=>E0(s).mp<26&&E0(s).rpm<2450&&E0(s).rpm>2300,{max:90,track:{ias:[85,12,10]}}),
    until("Climb to 8,500 ft at 85 to 90 knots and level off.",s=>s.inst.alt>=8450,{max:420,track:{ias:[88,10,10]}}),
    until("Cruise: let speed build, throttle to about 23 inches, prop to about 2,300 RPM, close the cowl flaps (K).",s=>E0(s).mp<24&&E0(s).rpm<2350&&s.ctl.cowl<0.3,{max:120,track:{alt:[8500,150]}}),
    hold("Hold 8,500 ft and watch the CHT settle in the green.",30,{alt:[8500,100]},{grade:true})]});
add({id:"lxv182",group:"ladder",type:"c182",title:"182 at Leadville: a 9,927 ft field",where:"Leadville (KLXV) runway 16, warm day",topics:["densityalt","performance"],
  setup:()=>onRunway("KLXV","16",{tempC:22,cowl:1,mix:0.75}),
  brief:"<p>Leadville is the highest public airport in North America. On a warm day the density altitude is well above 12,000 ft, so the engine makes much less power and the wing needs more true airspeed. Lean the mixture for best power before takeoff: at full throttle, lean until RPM or fuel flow peaks, then slightly rich. Expect a long roll and a shallow climb; hold Vy, not a pitch attitude, and don't force it off.</p>"+KEYS_CS,
  steps:[
    until("Full throttle, prop full forward. Lean for best power (N leans, M richens), then go. Rotate about 55 knots.",s=>s.out.agl>50,{max:150}),
    until("Climb at Vy, 80 knots, straight ahead down the valley. Note how slowly the altimeter moves.",s=>s.out.agl>800,{max:300,track:{ias:[80,8,6]},grade:true}),
    hold("Keep climbing at Vy. Turns at this density altitude cost climb you may need to clear terrain.",30,{ias:[80,8,6]},{grade:true})]});
add({id:"rg182",group:"ladder",type:"c182rg",title:"R182: gear, GUMPS and the gear horn",where:"Downwind for Centennial 35R, gear up",topics:["landing","pattern"],
  setup:()=>downwind("KAPA","35R","right",{kias:110,thr:0.55,trim:-0.15,gearDown:false}),
  brief:"<p>Retractable gear, flaps and a constant-speed prop make this a complex airplane (14 CFR 61.31(e)). The danger is the landing you make with the gear still up. Say GUMPS on downwind and again on final: <b>G</b>as on the fullest tank, <b>U</b>ndercarriage down with three green, <b>M</b>ixture rich, <b>P</b>rop forward, <b>S</b>eat belts and switches.</p><p>The gear horn sounds if you pull the power back or run the flaps down with the gear up. Gear comes down with <kbd>G</kbd>, about 6 seconds of travel, red light while it moves, three green when locked. Keep below 140 knots (Vle) with it down.</p>"+KEYS_CS,
  steps:[
    until("GUMPS on downwind: gear down (G) and confirm three green. Mixture rich, prop forward.",s=>s.gearPos>0.99&&s.ctl.mix>0.9,{max:60,track:{alt:[6885,150]}}),
    until("Base and final. Flaps as needed, 70 knots on final, GUMPS again. Land.",s=>s.wow&&s.out.gs<30,{max:420,landing:true,track:{ias:[70,10,5]},grade:true}),
    until("Clear of the runway in your head: flaps up, cowl flaps open. Don't touch the gear switch on the ground. Stop.",s=>s.out.gs<3,{max:90})]});
add({id:"t182",group:"ladder",type:"t182",title:"T182: over the Divide at 15,500 ft",where:"Over Broomfield at 11,500 ft, climbing west toward the Continental Divide",topics:["densityalt","hypoxia","mountain"],
  setup:()=>nearAp("KBJC",0,0,11500-5673,270,{kias:95,thr:0.9,trim:-0.05,cowl:1}),
  brief:"<p>A turbocharger compresses the intake air, so this engine holds its rated manifold pressure far higher than a normal engine; in this simulator to about 17,000 ft. You manage manifold pressure with the throttle and don't exceed the red line on the gauge. Over the Divide you'll cross 12,500 ft, so oxygen rules apply: crew must use oxygen above 12,500 ft after 30 minutes and above 14,000 ft at all times (14 CFR 91.211). Watch CHT in the long climb and keep the cowl flaps open.</p><p>Use Time 2x or 4x to speed up the climb.</p>"+KEYS_CS,
  steps:[
    until("Climb at about 90 knots to 15,500 ft. Keep manifold pressure at or below 30 inches and RPM at 2,400. Cowl flaps open.",(s,c)=>{if(E0(s).mp>32.5)c.over=(c.over||0)+c.dt;return s.inst.alt>=15400;},{max:1200,track:{ias:[90,10,10]},grade:true}),
    until("Level at 15,500 ft: cruise at about 28 inches and 2,300 RPM, lean the mixture, cowl flaps closed.",s=>E0(s).mp<29&&E0(s).rpm<2350&&s.ctl.cowl<0.3,{max:150,track:{alt:[15500,200]}}),
    hold("Hold 15,500 ft westbound. Below you, the Divide runs north to south.",40,{alt:[15500,150],hdg:[270,15]},{grade:true})]});
add({id:"vmc310",group:"ladder",type:"c310",title:"310: Vmc demonstration",where:"Practice area southeast of Centennial, 9,500 ft",topics:["multi"],
  setup:()=>PRACTICE(9500,90,{kias:120,thr:0.75,trim:-0.35,gearDown:false}),
  brief:"<p>Vmc is the slowest speed at which you can keep directional control with the critical engine failed and the other at full power. It's the red radial line on the airspeed indicator (81 knots, the figure in the 310R handbook). On the 310 the left engine is critical: with both props turning clockwise from behind, the right engine's thrust line is farther from the centerline, so losing the left one yaws you hardest.</p><p>The demo: left engine at idle, right at full power, slow about 1 knot per second while holding heading with rudder and up to 5 degrees of bank toward the good engine. Recover at the first of: full rudder and the heading still going, a stall warning, or buffet. Recovery is power reduction on the good engine and lowering the nose at the same time, then climb at Vyse, the blue line (106 knots here).</p>"+KEYS_CS,
  steps:[
    failEng(0,"left engine at idle for the demonstration"),
    until("Left engine is out. Full power on the right (T selects levers), rudder toward the good engine, 5 degrees of bank into it. Hold heading 090 and slow down about 1 knot per second.",(s,c)=>s.inst.ias<84||hd(s.out.hdg,90)>20,{max:120,track:{hdg:[90,10],bank:[5,5]},grade:true}),
    until("Recover: reduce power on the right engine and lower the nose together. Accelerate to Vyse, 107 knots.",s=>s.inst.ias>=104,{max:60}),
    hold("Hold Vyse and heading with the good engine. Blue line, wings almost level, ball half out toward the good engine.",25,{ias:[107,6,6],hdg:[90,15]},{grade:true}),
    act(s=>{const e=s.engs[0];e.running=true;e.why=null;})]});
add({id:"eft310",group:"ladder",type:"c310",title:"310: engine failure after takeoff",where:"Centennial runway 35R",topics:["multi","emergency"],
  setup:()=>onRunway("KAPA","35R",{cowl:1}),
  brief:"<p>An engine failure just after liftoff is the twin's most dangerous moment. Memorize the flow: <b>maintain control</b> (pitch for Vyse, rudder and up to 5 degrees of bank toward the good engine), <b>power up</b> (mixtures, props, throttles forward), <b>clean up</b> (gear and flaps up), <b>identify</b> (dead foot, dead engine), <b>verify</b> (close the throttle on the suspected engine; nothing changes), <b>feather</b> it.</p><p>Here at 5,885 ft, at gross weight, the 310's single-engine climb is close to zero. That's realistic: high-elevation airports cut single-engine performance hard. Holding Vyse and heading is the pass.</p>"+KEYS_CS,
  steps:[
    until("Full power on both, rotate at 90 knots, positive rate, gear up (G). Climb at Vy, 105 knots.",s=>s.out.agl>300,{max:120}),
    failEng(0,"left engine failure"),
    until("Left engine failure! Pitch for Vyse 107, rudder against the yaw. Then identify, verify, feather: select the left levers (T) and pull the left prop to feather (,).",s=>s.out.engs[0].feathered,{max:60,track:{ias:[107,8,6]},grade:true}),
    hold("Feathered. Levers back to both (T). Hold Vyse, heading 350, half a ball toward the good engine.",40,{ias:[107,6,6],hdg:[350,15]},{grade:true})]});
add({id:"se310",group:"ladder",type:"c310",title:"310: single-engine approach and landing",where:"4 NM final, Centennial 35R, left engine feathered",topics:["multi","landing"],
  setup:()=>Object.assign(onFinal("KAPA","35R",4,{kias:110,thr:0.75,trim:0.1,flapIdx:0,gearDown:true}),{engineOut:[true,false],prop:1}),
  brief:"<p>With one engine feathered, fly a normal approach but hold off on flaps and the gear until landing is assured, because a single-engine go-around may not be possible at this elevation. Keep at least Vyse until you're committed, use rudder trim for the yaw, and reduce power on the good engine slowly in the flare: the yaw goes away with the thrust.</p>"+KEYS_CS,
  steps:[
    act(s=>{s.ctl.propE[0]=0;s.ctl.sel=-1;}),
    until("Fly the final at 100 to 110 knots on the glidepath. Gear is down. Flaps only when the runway is made.",s=>s.out.agl<200,{max:240,track:{ias:[105,10,8]},grade:true}),
    until("Flaps as needed, slow to 95 over the fence, power off slowly, land on the centerline.",s=>s.wow&&s.out.gs<30,{max:180,landing:true}),
    until("Stop on the runway.",s=>s.out.gs<3,{max:90})]});
add({id:"ase6",group:"ladder",type:"dhc6",title:"Twin Otter: short field at Aspen with reverse",where:"3 NM final, Aspen (KASE) runway 15",topics:["mountain","landing"],
  setup:()=>onFinal("KASE","15",3,{kias:74,thr:0.1,trim:0.2,flapIdx:3}),
  brief:"<p>The Twin Otter's PT6A turboprops give you <b>beta</b> and <b>reverse</b>: pull the power levers back past idle (keep holding <kbd>-</kbd>) and the props flatten and then push air forward. That, not the brakes, is how it stops short. Turbine limits replace manifold pressure: watch <b>torque</b>, <b>ITT</b> (turbine temperature) and <b>Ng</b> (gas generator speed). The red lever is the condition lever; leave it high.</p><p>Aspen sits at 7,820 ft in a narrow valley. Fly a steady full-flap approach at 74 knots (the Series 300 landing reference speed with flaps at 37.5 degrees), touch down near the numbers, then reverse. Full flaps add a lot of drag, so you'll carry some power all the way down.</p>"+KEYS_CS,
  steps:[
    until("Stabilize at 74 knots on the glidepath with full flaps, 37.5 degrees.",s=>s.out.agl<150,{max:240,track:{ias:[74,7,5]},grade:true}),
    until("Flare, power to idle, touch down.",s=>s.wow&&s.out.gs<50,{max:120,landing:true}),
    until("Power levers back into beta and reverse (hold -), brakes as needed. Stop.",s=>s.out.gs<3,{max:90,grade:true,score:c=>c.done?1:0})]});

/* =========================================================== */
/* Mock private pilot practical test. Tasks and tolerances from the Private Pilot Airplane ACS (FAA-S-ACS-6C).
   The pass rule for a task is this course's reading of the ACS: brief excursions promptly corrected are fine; sustained ones, or ones past
   one and a half times the tolerance, are unsatisfactory. Weather is a random Colorado scenario; the airplane is repositioned twice to save time. */
G("checkride","Mock checkride","One continuous flight from Centennial graded to the Private Pilot ACS, with random weather and an examiner's debrief. Each task's result goes into your readiness record.");
const CR={wx:null};
const crWx=()=>{const ids=["calm","gusty","hot","haze"];const pick=ids[Math.floor(Math.random()*ids.length)];const sc=window.FWX.scenarios.find(x=>x.id===pick);const w=window.FWX.parse(window.FWX.scenarioMetar(sc,"KAPA"));CR.sc=sc;CR.w=w;CR.wx=window.FWX.toSim(w,W().ap("KAPA"));return CR.wx;};
const crOpts=extra=>{const o=Object.assign({},CR.wx||{});delete o.weather;return Object.assign(o,extra||{});};
const T_=(task,name,tol,est,extra)=>({task,name,tol,est,extra});
const stallStep=(say,task,name,estFn)=>until(say,(s,c)=>{if(s.out.stalled>0.3||s.out.stallWarn&&s.out.alpha>s.out.crit-1){if(!c.st){c.st=true;c.alt0=s.inst.alt;}}if(c.st){c.minAlt=Math.min(c.minAlt||1e9,s.inst.alt);if(s.out.stalled>0.3&&c.rec)c.second=true;if(!s.out.stalled&&s.out.vs>-100&&s.inst.ias>62)return true;if(s.out.stalled<0.1&&!s.out.stallWarn)c.rec=true;}return false;},
  {max:150,grade:true,acs:T_(task,name,{hdg:[90,10]},estFn,(s,c)=>{if(!c.st)return {bad:true,m:"The stall was never reached."};const lost=Math.round((c.alt0||0)-(c.minAlt||c.alt0||0));return {bad:!!c.second||lost>400,m:"Altitude lost in the recovery: "+lost+" ft"+(c.second?"; a secondary stall happened, which is unsatisfactory":lost>400?" (this course's target is under 400 ft)":"")+"."};}),track:{hdg:[90,10]}});
add({id:"checkride",group:"checkride",title:"Private pilot checkride (mock)",where:"Centennial runway 35R and the practice area southeast of the field",topics:["acs","stalls","turns","landing"],atc:{traffic:1},
  acs:"Graded to the Private Pilot Airplane ACS (FAA-S-ACS-6C). A task passes if you stay inside the ACS tolerance at least 85% of the time once established and never go past one and a half times the tolerance. That pass rule is this course's reading of the ACS, not the FAA's wording. Ground reference maneuvers, soft and short field, navigation and the oral exam are not covered here.",
  setup:()=>onRunway("KAPA","35R",crWx()),
  brief:"<p>This is a mock practical test, flown the way an examiner runs one: a weather decision on the ground, a normal takeoff, the airwork, a simulated engine failure, a go-around and a landing. The weather is a random Colorado scenario, so read the METAR. To save time you'll be repositioned twice: to the practice area after takeoff, and to the downwind after the engine failure.</p><p>Each task is graded to the ACS. The examiner watches how you fly once you're established, so a quick correction is fine; a sustained deviation, or a big one, isn't. Your results go into the readiness record on the lessons page.</p><p>ACS tolerances used: takeoff and go-around at Vy (74 knots here) +10/−5; steep turns at 90 knots: 45° ±5°, altitude ±100 ft, airspeed ±10 knots, rollout ±10°; slow flight altitude ±100 ft, heading ±10°, airspeed +10/−0; stalls heading ±10°; engine failure best glide (68 knots) ±10; approach 65 knots +10/−5; touchdown within 400 ft beyond the 1,000 ft markers.</p>",
  steps:[
    act((s,c,Ls)=>{const w=CR.w,raw=w.raw,o=CR.wx,i=Ls.lesson.steps.findIndex(x=>x.quiz);const dir=String(w.windFrom).padStart(3,"0"),g=w.gustKt?" gusting "+(w.windKt+w.gustKt):"";
      const other=w.cat==="VFR"?"MVFR":"VFR",right="Wind from "+dir+"° true at "+w.windKt+" knots"+g+"; "+w.cat+" conditions.";
      Ls.lesson.steps[i].quiz={label:"PA.I.C Weather information: read the METAR",q:"Before you start, the examiner hands you this METAR for Centennial and asks you to read it: "+raw+". Which reading is correct?",
        a:[right,"Wind from "+dir+"° magnetic at "+w.windKt+" knots"+g+"; "+w.cat+" conditions.",w.gustKt?"Wind from "+dir+"° true at "+w.windKt+" knots with gusts of "+w.gustKt+" knots on top of that, "+(w.windKt+2*w.gustKt)+" total; "+w.cat+" conditions.":"Wind from "+dir+"° true at "+w.windKt+" knots gusting "+(w.windKt+10)+"; "+w.cat+" conditions.","Wind from "+dir+"° true at "+w.windKt+" knots"+g+"; "+other+" conditions."],
        why:"METAR wind is from true north (the ATIS and tower give magnetic). A gust group like G29 means the peak is 29 knots. "+w.decoded.slice(1).join(" ")+(CR.sc?" Scenario: "+CR.sc.blurb:"")};
      Ls.setWeather(o.weather);}),
    {quiz:{q:"",a:["","","",""],why:""}},
    until("Normal takeoff: full power, rotate about 55 knots, climb at Vy 74 knots, runway heading.",s=>s.out.agl>800,{max:180,track:{ias:[74,10,5]},acs:T_("PA.IV.A","Normal takeoff and climb",{ias:[74,10,5]},s=>s.out.agl>100)}),
    act((s,c,Ls)=>{s.reset(Object.assign(PRACTICE(8500,90,crOpts({kias:90,thr:0.8,trim:0})),{groundFn:W().groundFn,type:"c172"}));Ls.note("Repositioned to the practice area at 8,500 ft to save time.");}),
    hold("Practice area, 8,500 ft heading 090. Make clearing turns in your head, then set up for steep turns at 90 knots.",15,null),
    until("Steep turn left: 45 degrees, a full 360 back to 090. Add power and back pressure.",(s,c)=>{c.turned=(c.turned||0)+Math.abs(s.out.turnRate)*c.dt;return c.turned>330&&hd(s.out.hdg,90)<15;},{max:160,enter:(s,c)=>{c.turned=0;},track:{alt:[8500,100],bankAbs:[45,5],ias:[90,10,10]},acs:T_("PA.V.A","Steep turns, left",{alt:[8500,100],bankAbs:[45,5],ias:[90,10,10]},s=>Math.abs(s.out.bank)>40)}),
    hold("Roll out on 090.",6,{hdg:[90,10],alt:[8500,100]},{acs:T_("PA.V.A","Steep turns, left rollout",{hdg:[90,10],alt:[8500,100]},s=>Math.abs(s.out.bank)<15)}),
    until("Steep turn right: 45 degrees, a full 360 back to 090.",(s,c)=>{c.turned=(c.turned||0)+Math.abs(s.out.turnRate)*c.dt;return c.turned>330&&hd(s.out.hdg,90)<15;},{max:160,enter:(s,c)=>{c.turned=0;},track:{alt:[8500,100],bankAbs:[45,5],ias:[90,10,10]},acs:T_("PA.V.A","Steep turns, right",{alt:[8500,100],bankAbs:[45,5],ias:[90,10,10]},s=>Math.abs(s.out.bank)>40)}),
    hold("Roll out on 090.",6,{hdg:[90,10],alt:[8500,100]},{acs:T_("PA.V.A","Steep turns, right rollout",{hdg:[90,10],alt:[8500,100]},s=>Math.abs(s.out.bank)<15)}),
    until("Slow flight: flaps full, slow to 55 knots, hold 8,500 ft and heading 090 for 30 seconds.",(s,c)=>{if(c.est)c.held=(c.held||0)+c.dt;return c.held>30;},{max:180,track:{alt:[8500,100],hdg:[90,10],ias:[55,10,0]},acs:T_("PA.VII.A","Slow flight",{alt:[8500,100],hdg:[90,10],ias:[55,10,0]},s=>s.inst.ias<62&&s.out.flaps>=25)}),
    stallStep("Power-off stall: stay in the landing configuration, throttle to idle, hold heading 090 and raise the nose until the stall. Recover: nose down, full power, level.","PA.VII.B","Power-off stall",s=>s.ctl.thr<0.2),
    until("Clean up: flaps up in stages, climb back to 8,500 ft at Vy.",s=>s.inst.alt>8350&&s.out.flaps<5,{max:180}),
    stallStep("Power-on stall: flaps up, slow to 60 knots, then full power and raise the nose until the stall. Hold heading 090. Recover.","PA.VII.C","Power-on stall",s=>s.ctl.thr>0.8&&s.out.flaps<5),
    until("Climb back to 8,500 ft.",s=>s.inst.alt>8350,{max:180}),
    until("The examiner pulls your power: \"Engine failure.\" Throttle to idle, pitch for best glide, 68 knots. Pick a field and run the checklist.",(s,c)=>c.time>45,{track:{ias:[68,10,10]},acs:T_("PA.IX.B","Emergency approach (simulated engine failure), best glide",{ias:[68,10,10]},(s,c)=>s.ctl.thr<0.12&&c.time>8,(s,c)=>s.ctl.thr>0.15?{bad:true,m:"Power wasn't at idle at the end of the glide."}:null)}),
    act((s,c,Ls)=>{s.reset(Object.assign(downwind("KAPA","35R","right",crOpts({kias:90,thr:0.55})),{groundFn:W().groundFn,type:"c172"}));Ls.note("Repositioned to the right downwind for 35R at pattern altitude.");}),
    until("Right downwind for 35R at pattern altitude. Fly the pattern; 65 knots on final.",(s,c,Ls)=>Ls.onFinalLine(s)&&s.out.agl<350,{max:420}),
    until("\"Go around!\" Full power, pitch for Vy 74 knots, flaps up in stages, climb straight ahead.",(s,c)=>s.out.agl>900,{max:150,track:{ias:[74,10,5]},acs:T_("PA.IV.N","Go-around",{ias:[74,10,5]},(s,c)=>c.time>5,(s,c)=>s.out.flaps>12?{bad:true,m:"Flaps weren't retracted during the climb."}:null)}),
    until("Closed traffic: fly the pattern and set up a stabilized final at 65 knots.",(s,c,Ls)=>c.est&&(s.out.agl<100||s.wow),{max:600,track:{ias:[65,10,5]},acs:T_("PA.IV.B","Normal approach",{ias:[65,10,5]},(s,c,Ls)=>Ls.onFinalLine(s)&&s.out.agl<500)}),
    until("Land on the centerline, aim at the 1,000 ft markers.",s=>s.wow&&s.out.gs<35,{max:120,landing:true}),
    until("Stop on the runway.",s=>s.out.gs<3,{max:90})]});

/* =========================================================== */
/* Radio work: you talk (hold ` or the Talk button) or type; controllers answer in their own voices and expect readbacks.
   Graded as ACS task PA.III.A (Communications, light signals and runway lighting systems). */
G("radio","Radio work","Talk to Ground, Tower and Denver Approach yourself: tune the radios, copy the ATIS, read back clearances, listen for your call sign, handle lost communications and a Mayday. Graded to ACS task PA.III.A.");
const RS=()=>window.FATC&&FATC.state();
const RADIO_BRIEF="<p><b>How to talk:</b> hold the <kbd>`</kbd> key (or the Hold to talk button) and say your call, then let go. In Safari or on the iPad, type the call and press Enter. <b>Tune</b> by typing a frequency into a standby box and pressing Enter (or the ⇄ button). TX picks the radio you transmit on; MON lets you listen to COM2 at the same time. The transponder box takes a four digit code.</p><p>A good first call has four parts: who you're calling, who you are, where you are, what you want, plus the ATIS letter. Read back runway assignments, hold short instructions, line up and wait, and takeoff and landing clearances, and end with your call sign. Your call sign is <b>Skyhawk One Seven Two Golf Sierra</b>, shortened to <b>Skyhawk Two Golf Sierra</b> once the controller does. There's another Skyhawk on frequency, <b>Two Golf Foxtrot</b>; don't answer for it. Hints shows suggested calls if you're stuck, but using more than two counts against you.</p>";
const apaWind={windFrom:350,windKt:8,gustKt:0};
add({id:"radioapa",group:"radio",title:"Centennial ramp to ramp on the radio",where:"Centennial, parallel taxiway for runway 35R",topics:["radio","towered","atis"],
  atc:{radio:"full",ap:"KAPA",rw:"35R",side:"right",traffic:2,closed:true,tune:{com1:"121.8",com1s:"118.9",com2:"132.75",com2s:"120.3"}},
  setup:()=>Object.assign(FATC.taxiStart("KAPA","35R")||onRunway("KAPA","35R"),apaWind),
  brief:"<p>A complete local flight at Centennial with every radio call: ATIS, Ground for taxi, Tower for takeoff and closed traffic, the landing, the exit and Ground to parking. You start on the parallel taxiway, short of the hold point for runway 35R. COM1 is on Ground (121.8) with Tower (118.9) in standby; COM2 has the ATIS (120.3) in standby.</p>"+RADIO_BRIEF,
  steps:[
    until("Flip COM2 to the ATIS (120.3) and copy it on the ATIS card: letter, wind, altimeter, runway.",()=>RS()&&RS().heardAtis,{max:150}),
    until("Call Centennial Ground on COM1 for taxi: who, who, where (on Alpha near the ramp), what (VFR closed traffic), and the ATIS letter. Read back the clearance.",()=>RS()&&RS().taxiOK&&!RS().rb,{max:180}),
    until("Taxi as cleared and stop at the hold short line. Don't cross onto the runway.",s=>{const S=RS();if(!S)return false;const h=S.holdPt;return s.out.gs<1.5&&(h?Math.hypot(s.pos[0]-h.x,s.pos[2]-h.z)<70:FATC.state().sim.wow);},{max:400}),
    until("Flip COM1 to Tower (118.9). Call ready for departure, closed traffic. Read back what Tower says, and wait for your takeoff clearance.",()=>RS()&&RS().cleared.to&&!RS().rb,{max:240}),
    until("Take off and fly right closed traffic. Report midfield downwind when asked, read back your landing clearance, and land.",()=>RS()&&RS().landed,{max:900}),
    until("Exit the runway. Read back the frequency change, switch to Ground and ask to taxi to parking.",()=>RS()&&RS().parkOK,{max:240})]});
add({id:"radioff",group:"radio",title:"Flight following with Denver Approach",where:"14 miles east of Centennial, 7,500 ft, westbound",topics:["radio","radarsvc","atcservices"],
  atc:{radio:"full",ap:"KAPA",rw:"35R",side:"right",traffic:1,tune:{com1:"122.75",com1s:"132.75",com2:"118.9",com2s:"120.3"}},
  setup:()=>nearAp("KAPA",14,0,7500-5885,270,Object.assign({kias:105,thr:0.75},apaWind)),
  brief:"<p>Flight following is how you get radar traffic advisories as a VFR pilot. The first call can be short (\"Denver Approach, Skyhawk One Seven Two Golf Sierra, request\") or complete: who you are, where, altitude and what you want. Read back and set the squawk code, answer traffic calls with \"looking\" or \"traffic in sight\", and when the controller terminates radar service, squawk 1200 and change to Tower.</p>"+RADIO_BRIEF,
  steps:[
    until("Put Denver Approach (132.75) on COM1 and request flight following.",()=>RS()&&RS().ff.code,{max:180}),
    until("Read back the squawk code and set it in the transponder.",()=>RS()&&RS().ff.radar,{max:120}),
    until("Answer the traffic call when it comes.",()=>RS()&&RS().ff.traffic&&RS().ff.traffic.acked,{max:150}),
    until("Tell Approach you're landing at Centennial. Get the ATIS on COM2 while you wait to be released.",()=>RS()&&RS().ff.terminated,{max:300}),
    until("Squawk VFR (1200), switch COM1 to Centennial Tower (118.9) and call inbound with the ATIS letter.",()=>RS()&&RS().contact.inbound,{max:180}),
    until("Follow Tower's instructions and land.",()=>RS()&&RS().landed,{max:900})]});
add({id:"radiobusy",group:"radio",title:"A busy pattern: listen for your call sign",where:"8 miles southeast of Centennial, inbound",topics:["radio","pattern","towered"],
  atc:{radio:"full",ap:"KAPA",rw:"35R",side:"right",traffic:3,busy:true,goAround:true,noStraight:true,tune:{com1:"118.9",com1s:"121.8",com2:"120.3",com2s:"132.75"}},
  setup:()=>nearAp("KAPA",6,6,7400-5885,315,Object.assign({kias:100,thr:0.65},apaWind)),
  brief:"<p>Saturday morning at Centennial. The frequency is busy, there's another Skyhawk with a call sign close to yours, and Tower will use the tools controllers use to fit you in: extend downwind, a 360 for spacing, \"number two, follow the Cessna\", and a go-around. Listen before you key the mic; if you transmit over someone, nobody hears you.</p>"+RADIO_BRIEF,
  steps:[
    until("Get the ATIS (it plays on COM2 when you tune it), then call Centennial Tower inbound.",()=>RS()&&RS().contact.inbound,{max:240}),
    until("Fly the entry Tower gave you and report as asked. Comply with every instruction and read back.",()=>RS()&&(RS().gaOrdered||RS().landed),{max:900}),
    until("If Tower sent you around, go around, read it back, re-enter downwind and land when cleared.",()=>RS()&&RS().landed,{max:900})]});
add({id:"radioeik",group:"radio",title:"Erie: self-announce on the CTAF",where:"8 miles southwest of Erie, inbound",topics:["radio","nontowered","pattern"],
  atc:{radio:"full",ap:"KEIK",traffic:1,tune:{com1:"121.5",com1s:"123.0",com2:"133.825",com2s:"132.75"}},
  setup:()=>nearAp("KEIK",-6,6,6800-5130,45,{kias:100,thr:0.65,windFrom:150,windKt:6}),
  brief:"<p>Erie has no tower. You talk to the other pilots on the CTAF (123.0): start with \"Erie traffic\", say who you are, where you are, what you're doing and the runway, and end with \"Erie\" again so pilots on the same frequency at other fields know which airport you mean. Announce about 10 miles out, then on downwind, base, final and clear of the runway. The AWOS is on 133.825.</p>"+RADIO_BRIEF,
  steps:[
    until("Tune the CTAF (123.0) and make your inbound call.",()=>RS()&&Object.keys(RS().announced).length>=1,{max:240}),
    until("Announce downwind, base and final, and land.",()=>RS()&&RS().landed,{max:900}),
    until("Announce clear of the runway.",()=>RS()&&Object.keys(RS().announced).length>=4,{max:120})]});
add({id:"radiolost",group:"radio",title:"Lost communications into Centennial",where:"7 miles southeast of Centennial, radio failed",topics:["lostcomm","radio","towered"],
  atc:{radio:"full",ap:"KAPA",rw:"35R",side:"right",lostComms:true,chatter:false},
  setup:()=>nearAp("KAPA",5,5,7400-5885,315,Object.assign({kias:100,thr:0.65},apaWind)),
  brief:"<p>Your radio just died. Squawk 7600 so the controllers know, stay outside the Class D until you see the traffic, then enter the pattern and watch the tower for light gun signals: steady red means give way and keep circling, flashing green means return for landing, steady green means cleared to land. Acknowledge each signal by rocking your wings. On the ground, flashing green means cleared to taxi.</p>",
  steps:[
    until("Squawk 7600 now.",s=>RS()&&RS().radio.xpdr.code==="7600",{max:60,grade:true,score:c=>c.done?1:0}),
    until("Enter right downwind for 35R. Watch the tower cab for the light, and rock your wings to acknowledge each signal.",()=>RS()&&RS().landed,{max:900}),
    until("Exit the runway and stop.",s=>s.out.gs<2,{max:120})]});
add({id:"radiomayday",group:"radio",title:"Mayday: an engine failure on flight following",where:"10 miles east of Centennial, 7,500 ft, talking to Denver Approach",topics:["emercomms","radio","emergency"],
  atc:{radio:"full",ap:"KAPA",rw:"35R",side:"right",ffPreset:true,squawk:"4613",expectMayday:true,chatter:true,tune:{com2:"120.3",com2s:"118.9"}},
  setup:()=>nearAp("KAPA",10,1,7500-5885,270,Object.assign({kias:105,thr:0.75,failAt:20},apaWind)),
  brief:"<p>You're on flight following with Denver Approach, squawking 4613. When something goes badly wrong, the first jobs are aviate and navigate: pitch for best glide (68 knots) and pick a place to land. Then communicate, on the frequency you're already on: \"Mayday, Mayday, Mayday\", who you are, where you are, what's wrong, what you'll do, your altitude, and people and fuel on board. Then squawk 7700 if you have time.</p>"+RADIO_BRIEF,
  steps:[
    until("Cruise west toward Centennial.",s=>!s.out.running,{max:120}),
    until("Engine failure! Best glide 68 knots, pick a field. Then make the Mayday call to Denver Approach and squawk 7700.",s=>RS()&&RS().mayday&&RS().radio.xpdr.code==="7700",{max:150,track:{ias:[68,10,10]}}),
    until("Glide to Centennial if you can make it, or to the best field, and land.",s=>s.wow&&s.out.gs<5,{max:600})]});

/* =========================================================== */
/* Before start and engine start: the 172 begins cold and dark (sim-start.js) and you work the cockpit with the mouse (sim-cockpit3d.js).
   The flow follows the general carbureted Skyhawk normal procedures, written in this course's own words. */
{const CK=[["preflight","Preflight reviewed"],["master","Master switch on"],["beacon","Beacon on"],["fuel","Fuel selector BOTH"],["mixture","Mixture rich"],["carb","Carb heat cold"],["prime","Primed"],["throttle","Throttle cracked"],["clear","\"Clear prop\" called"],["start","Engine started"],["oil","Oil pressure checked"],["avionics","Avionics on"],["atis","ATIS copied"]];
  const mark=(Ls,k,s)=>{Ls.ck=Ls.ck||{};if(Ls.ck[k]==null)Ls.ck[k]=s.t;};
  const SWF=()=>window.FSWITCH;
  const watch=(s,Ls)=>{const w=s.sw;if(!w)return;
    if(w.master)mark(Ls,"master",s);if(w.beacon)mark(Ls,"beacon",s);if(w.fuel==="BOTH")mark(Ls,"fuel",s);if(s.ctl.mix>0.95)mark(Ls,"mixture",s);if(!s.ctl.carbHeat)mark(Ls,"carb",s);
    if(w.primes>0)mark(Ls,"prime",s);if(!s.eng.running&&s.ctl.thr>0.02&&s.ctl.thr<0.3)mark(Ls,"throttle",s);if(w.cleared)mark(Ls,"clear",s);
    if(s.eng.running&&(!Ls.ck||Ls.ck.start==null)){mark(Ls,"start",s);if(s.ctl.thr>0.4)Ls.note("Too much throttle at start: the engine surged to high RPM. Crack it open about a quarter inch.",true);}
    if(Ls.ck&&Ls.ck.start!=null&&s.oilP>25)mark(Ls,"oil",s);if(w.avionics&&SWF().powered(s))mark(Ls,"avionics",s);
    if(window.FATC&&FATC.state()&&FATC.state().heardAtis&&SWF().avionicsOn(s))mark(Ls,"atis",s);
    if(w.cranking&&!Ls.crk){Ls.crk=true;Ls.cranks=(Ls.cranks||0)+1;
      if(!w.cleared)Ls.note("You engaged the starter before calling \"Clear prop\". Always look and call first.",true);
      if(w.avionics)Ls.note("The avionics master was on during the start. Keep it off until the engine is running, to protect the radios from voltage spikes.",true);
      if(!w.beacon)Ls.note("The beacon was off when you engaged the starter. It warns people on the ramp that the engine is about to start.");}
    if(!w.cranking)Ls.crk=false;};
  const gradeCk=(s,c,Ls)=>{const ck=Ls.ck||{},have=CK.filter(k=>ck[k[0]]!=null),n=have.length;
    let pairs=0,ok=0;const late=[];for(let i=0;i<CK.length;i++)for(let j=i+1;j<CK.length;j++){const a=ck[CK[i][0]],b=ck[CK[j][0]];if(a==null||b==null)continue;pairs++;if(a<=b+0.05)ok++;else if(!late.includes(CK[j][1]))late.push(CK[j][1]+" came before "+CK[i][1].toLowerCase());}
    const ord=pairs?ok/pairs:0,comp=n/CK.length;
    Ls.results.push({say:"Checklist completeness",score:comp,grade:true,detail:n+" of "+CK.length+" items done"+(n<CK.length?": missing "+CK.filter(k=>ck[k[0]]==null).map(k=>k[1].toLowerCase()).join(", "):"")+"."});
    Ls.results.push({say:"Checklist order",score:ord>=0.95?1:ord,grade:true,detail:Math.round(ord*100)+"% of item pairs in order"+(late.length?". Out of order: "+late.slice(0,4).join("; "):"")+"."});
    if(Ls.cranks>1)Ls.note("It took "+Ls.cranks+" tries to start. Check the flow: fuel on, mixture rich, primed, throttle cracked.");
    Ls.ckOrder=ord;Ls.ckComp=comp;};
  const ls={id:"startup",group:"pattern",title:"Before start and engine start",where:"Centennial, parallel taxiway near the ramp, cold and dark",topics:["engine","ignition","checklists"],
    atc:{ap:"KAPA",rw:"35R"},noCompress:true,watch,
    setup:()=>Object.assign(FATC.taxiStart("KAPA","35R")||onRunway("KAPA","35R"),{coldStart:true,windFrom:350,windKt:6,tempC:4}),
    brief:"<p>The airplane is cold and dark: engine off, master off, mixture at idle cutoff, carb heat on, fuel selector on LEFT and the parking brake set. Start it the way you would on a real morning, working the controls with the mouse: drag the view down to the panel, point at a switch or knob to see its name, and click it. Shift+click turns a knob or lever the other way, and the mouse wheel moves the throttle, mixture and flaps in small steps.</p>"
      +"<p><b>Preflight, summarized:</b> paperwork and documents on board, control lock out, master on to check fuel gauges and lights then off; walk around for the control surfaces, hinges and cables; fuel quantity seen in both tanks, sumps drained and checked for water, sediment and the right color; oil level; propeller and spinner free of nicks; air intake, pitot tube and static port clear; tires and brakes; tie-downs and chocks removed.</p>"
      +"<p><b>Start flow:</b> master on, beacon on, fuel selector BOTH, mixture rich, carb heat cold, prime two or three strokes, throttle cracked about a quarter inch, open the window and call \"Clear prop\", key to START and let go when it fires, oil pressure into the green within 30 seconds (set about 1,000 RPM), then avionics on and copy the ATIS.</p>"
      +"<p>Order matters for a few items: the avionics stay off during the start to protect the radios, and nobody touches the key until you've looked and called clear. This sim's Skyhawk has a carburetor like the 172N and 172P. The fuel-injected 172S uses an electric auxiliary fuel pump instead of the primer and has no carb heat, so follow your own airplane's POH. Oil pressure and temperature here are simulator values.</p>",
    steps:[
      {quiz:{label:"Preflight: fuel check",q:"Preflight inspection, summarized in the brief. Before the first flight of the day, how do you check the fuel?",
        a:["Look in both tanks for quantity, then drain each sump until the sample is clean, with no water or sediment, and check the color for the grade","Read the fuel gauges with the master on; if both show full, no sump check is needed","Drain one sump only, since both tanks share the same fuel"],
        why:"Fuel gauges in light airplanes are only required to be accurate when empty, so you look in the tanks. Water is heavier than fuel and settles at the sumps, so you drain every one until the sample is clean. 100LL is blue."}},
      act((s,c,Ls)=>{mark(Ls,"preflight",s);}),
      until("Master switch ON: the red rocker at the lower left of the panel.",s=>s.sw&&s.sw.master,{max:180}),
      until("Beacon ON: first of the light switches next to the master.",s=>s.sw&&s.sw.beacon,{max:120}),
      until("Fuel selector BOTH: the red pointer on the floor between the seats.",s=>s.sw&&s.sw.fuel==="BOTH",{max:120}),
      until("Mixture RICH: push the red knob all the way in.",s=>s.ctl.mix>0.95,{max:120}),
      until("Carb heat COLD: push the carb heat control in.",s=>!s.ctl.carbHeat,{max:120}),
      until("Prime two or three strokes: the primer knob next to the key.",s=>s.sw&&s.sw.primes>=2,{max:120}),
      until("Throttle cracked open about a quarter inch: click the throttle once (about 10%).",s=>s.ctl.thr>0.02&&s.ctl.thr<0.3,{max:120}),
      until("Look outside, open the side window and call \"Clear prop\": click the window latch on your left.",s=>s.sw&&s.sw.cleared,{max:120}),
      until("Key to START (click the key until it reaches START). It springs back to BOTH when the engine fires.",s=>s.eng.running,{max:150}),
      until("Check oil pressure: it should rise into the green within 30 seconds. Set about 1,000 RPM.",s=>s.oilP>25,{max:60,grade:true,score:(c,s,Ls)=>{const k=Ls.ck||{};return k.oil!=null&&k.start!=null&&k.oil-k.start<=30?1:0.3;}}),
      until("Avionics master ON: the blue rocker next to the master.",s=>s.sw&&s.sw.avionics,{max:120}),
      until("Listen to the ATIS: click the radio display (COM2 has the ATIS), or pick ATIS in the radio menu.",s=>window.FATC&&FATC.state()&&FATC.state().heardAtis&&SWF().avionicsOn(s),{max:150}),
      act(gradeCk)],
    grade:Ls=>(Ls.ckComp||0)>=1&&(Ls.ckOrder||0)>=0.8};
  const at=L.list.findIndex(x=>x.group==="pattern");L.list.splice(at<0?L.list.length:at,0,ls);}

/* =========================================================== */
/* Engine start lessons for the 182, the 310 and the Twin Otter (sim-start2.js, sim-twinctl.js). Written in the course's own words
   from general procedures; every number is a simulator value and the real airplane's POH governs. */
{const SWF=()=>window.FSWITCH;
  const mark=(Ls,k,s)=>{Ls.ck=Ls.ck||{};if(Ls.ck[k]==null)Ls.ck[k]=s.t;};
  const altOn=(s,i)=>!!(window.FELEC&&FELEC.state(s)&&FELEC.state(s).altSw[i]);
  const gradeStart=(CK,pairs)=>(s,c,Ls)=>{const ck=Ls.ck||{},n=CK.filter(k=>ck[k[0]]!=null).length;const nm=Object.fromEntries(CK);let tot=0,ok=0;const bad=[];
    pairs.forEach(([a,b])=>{if(ck[a]==null||ck[b]==null)return;tot++;if(ck[a]<=ck[b]+0.05)ok++;else bad.push(nm[b]+" came before "+nm[a].toLowerCase());});
    const ord=tot?ok/tot:0,comp=n/CK.length;
    Ls.results.push({say:"Checklist completeness",score:comp,grade:true,detail:n+" of "+CK.length+" items done"+(n<CK.length?": missing "+CK.filter(k=>ck[k[0]]==null).map(k=>k[1].toLowerCase()).join(", "):"")+"."});
    Ls.results.push({say:"Checklist order",score:ord>=0.95?1:ord,grade:true,detail:Math.round(ord*100)+"% of the order checks passed"+(bad.length?". Out of order: "+bad.slice(0,4).join("; "):"")+"."});
    const w=s.sw;if(w&&w.kind==="tp"){const hs=w.hotStarts||0;Ls.results.push({say:"Turbine start: ITT",score:hs?0:1,grade:true,detail:hs?hs+" hot start"+(hs>1?"s":"")+": ITT went over the start limit (simulator value "+SWF().TP.ittLimit+" C). Fuel before about "+SWF().TP.ngLight+" percent Ng, or letting go of the starter too soon, causes it. Abort with the condition lever to CUTOFF.":"No hot start. Highest ITT "+Math.round(Math.max(...w.tp.map(t=>t.maxITT)))+" C against the simulator start limit "+SWF().TP.ittLimit+" C."});}
    Ls.ckOrder=ord;Ls.ckComp=comp;};
  const common=(s,Ls,eng)=>{const w=s.sw;if(!w)return;
    if(w.master)mark(Ls,"master",s);if(w.beacon)mark(Ls,"beacon",s);if(w.cleared)mark(Ls,"clear",s);
    if(w.avionics&&SWF().powered(s))mark(Ls,"avionics",s);
    if(w.cranking&&!Ls.crk){Ls.crk=true;Ls.cranks=(Ls.cranks||0)+1;
      if(!w.cleared)Ls.note("You engaged the starter before calling \"Clear prop\". Look and call first.",true);
      if(w.avionics)Ls.note("The avionics master was on during the start. Keep it off until the engines run, to protect the radios from voltage spikes.",true);
      if(!w.beacon)Ls.note("The beacon was off when you engaged the starter. It warns people on the ramp.");}
    if(!w.cranking)Ls.crk=false;
    (w.events||[]).forEach(ev=>{if(!Ls["ev"+ev.t]){Ls["ev"+ev.t]=1;Ls.note(ev.msg,true);if(ev.k==="hot")Ls.hot=true;}});
    if(w.why&&/two starters/.test(w.why))Ls.note("Two starters at once: the battery can't turn both. Start one engine at a time.",true);};
  const startFinish=Ls=>(Ls.ckComp||0)>=1&&(Ls.ckOrder||0)>=0.8&&!Ls.hot&&!(Ls.notes||[]).some(n=>n.bad&&/before .Clear prop|avionics master was on|Two starters/.test(n.m));
  const KEYS="Work the controls with the mouse: drag the view down to the panel, point at a switch, knob or lever to see its name, click it. Shift+click goes the other way and the mouse wheel moves a lever in small steps.";
  /* ---------- 182, fuel injected start ---------- */
  {const CK=[["preflight","Preflight reviewed"],["master","Master switch on"],["beacon","Beacon on"],["fuel","Fuel selector BOTH"],["prop","Propeller forward"],["mixture","Mixture rich"],["throttle","Throttle cracked"],["boost","Boost pump on (prime)"],["clear","\"Clear prop\" called"],["start","Engine started"],["boostoff","Boost pump off"],["oil","Oil pressure checked"],["avionics","Avionics on"]];
    const pairs=[["master","boost"],["master","start"],["beacon","start"],["fuel","start"],["prop","start"],["mixture","start"],["throttle","start"],["boost","start"],["clear","start"],["start","boostoff"],["start","oil"],["start","avionics"]];
    const watch=(s,Ls)=>{const w=s.sw;if(!w||!w.multi)return;common(s,Ls);const e=s.engs[0];
      if(w.fuel==="BOTH")mark(Ls,"fuel",s);if(s.ctl.propE[0]>0.9)mark(Ls,"prop",s);if(s.ctl.mixE[0]>0.95)mark(Ls,"mixture",s);if(!e.running&&s.ctl.thrE[0]>0.02&&s.ctl.thrE[0]<0.3)mark(Ls,"throttle",s);
      if(w.boost[0])mark(Ls,"boost",s);
      if(e.running&&(!Ls.ck||Ls.ck.start==null)){mark(Ls,"start",s);if(s.ctl.thrE[0]>0.4)Ls.note("Too much throttle at start: the engine surged. Crack it open about a quarter inch.",true);}
      if(Ls.ck&&Ls.ck.start!=null&&!w.boost[0])mark(Ls,"boostoff",s);
      if(Ls.ck&&Ls.ck.start!=null&&s.oilP>25)mark(Ls,"oil",s);};
    const ls={id:"start182",group:"pattern",type:"c182",title:"182: fuel injected engine start",where:"Centennial, parallel taxiway near the ramp, cold and dark",topics:["engine","ignition","checklists"],
      atc:{ap:"KAPA",rw:"35R"},noCompress:true,watch,
      setup:()=>Object.assign(FATC.taxiStart("KAPA","35R")||onRunway("KAPA","35R"),{coldStart:true,windFrom:350,windKt:6,tempC:4}),
      brief:"<p>The 182 is cold and dark: engine off, master off, mixture at idle cutoff, prop lever back, fuel selector on LEFT and the parking brake set. "+KEYS+"</p>"
        +"<p><b>Start flow, fuel injected engine:</b> master on, beacon on, fuel selector BOTH, propeller forward (high RPM), mixture rich, throttle cracked about a quarter inch, boost pump ON for about three seconds to prime, open the window and call \"Clear prop\", key to START and let go when it fires, boost pump OFF, oil pressure into the green within 30 seconds, then avionics on.</p>"
        +"<p>There is no primer and no carb heat on an injected engine: the electric boost pump pressurizes the fuel lines and primes it. A warm engine needs less priming; this simulator asks for it only when the engine is cold. This is a simplified, general flow in the course's own words. The 182 POH has its own start technique and numbers, so follow it in the airplane. The avionics stay off during the start, and nobody touches the key until you've looked and called clear.</p>",
      steps:[
        {quiz:{label:"Why the boost pump",q:"On a fuel injected engine with a cold start ahead, what is the electric boost pump for?",
          a:["It pressurizes the fuel lines and primes the cold engine so it fires promptly","It charges the battery before the start","It cools the injectors while the engine is stopped"],
          why:"An injected engine has no primer. The boost pump pushes fuel to the engine so the first turns of the propeller fire. You run it briefly, rather than flooding the engine, and turn it off once the engine runs on its own pump."}},
        act((s,c,Ls)=>{mark(Ls,"preflight",s);}),
        until("Master switch ON.",s=>s.sw&&s.sw.master,{max:180}),
        until("Beacon ON.",s=>s.sw&&s.sw.beacon,{max:120}),
        until("Fuel selector BOTH: the pointer on the floor between the seats.",s=>s.sw&&s.sw.fuel==="BOTH",{max:120}),
        until("Propeller lever full forward (high RPM): the blue knob.",s=>s.ctl.propE[0]>0.9,{max:120}),
        until("Mixture RICH: push the red knob all the way in.",s=>s.ctl.mixE[0]>0.95,{max:120}),
        until("Throttle cracked open about a quarter inch: click the throttle once (about 10%).",s=>s.ctl.thrE[0]>0.02&&s.ctl.thrE[0]<0.3,{max:120}),
        until("Boost pump ON for about three seconds to prime: the switch next to the key.",s=>s.sw&&s.sw.boost&&s.sw.boost[0]&&s.sw.primeT[0]>=3,{max:120}),
        until("Look outside, open the side window and call \"Clear prop\": click the window latch on your left.",s=>s.sw&&s.sw.cleared,{max:120}),
        until("Key to START (click the key until it reaches START). It springs back to BOTH when the engine fires.",s=>s.engs[0].running,{max:150}),
        until("Boost pump OFF.",s=>s.sw&&s.sw.boost&&!s.sw.boost[0],{max:90}),
        until("Check oil pressure: it should rise into the green within 30 seconds.",s=>s.oilP>25,{max:60,grade:true,score:(c,s,Ls)=>{const k=Ls.ck||{};return k.oil!=null&&k.start!=null&&k.oil-k.start<=30?1:0.3;}}),
        until("Avionics master ON.",s=>s.sw&&s.sw.avionics,{max:120}),
        act(gradeStart(CK,pairs))],
      grade:startFinish};
    var ls182=ls;L.list.splice(L.list.findIndex(x=>x.id==="startup")+1,0,ls);}
  /* ---------- 310, both engines ---------- */
  {const CK=[["preflight","Preflight reviewed"],["master","Master switch on"],["beacon","Beacon on"],["fuel","Fuel selectors ON"],["prop","Propellers forward"],["mixture","Mixtures rich"],["throttle","Throttles cracked"],["prime1","First engine primed"],["clear","\"Clear prop\" called"],["start1","First engine started"],["oil","Oil pressure checked"],["prime2","Second engine primed"],["start2","Second engine started"],["boostoff","Boost pumps off"],["alts","Both alternators on"],["avionics","Avionics on"]];
    const pairs=[["master","prime1"],["master","start1"],["beacon","start1"],["fuel","start1"],["prop","start1"],["mixture","start1"],["throttle","start1"],["prime1","start1"],["clear","start1"],["start1","start2"],["prime2","start2"],["start1","oil"],["start2","boostoff"],["start1","alts"],["start2","avionics"]];
    const watch=(s,Ls)=>{const w=s.sw;if(!w||!w.twin||w.kind!=="cs")return;common(s,Ls);const E=s.engs,c=s.ctl;
      if(w.fuelE.every(v=>v!=="OFF"))mark(Ls,"fuel",s);if(c.propE.every(v=>v>0.9))mark(Ls,"prop",s);if(c.mixE.every(v=>v>0.95))mark(Ls,"mixture",s);
      if(E.every((e,i)=>e.running||c.thrE[i]>0.02&&c.thrE[i]<0.3))mark(Ls,"throttle",s);
      const run=E.filter(e=>e.running).length;
      if(w.primeT.some(v=>v>=3))mark(Ls,"prime1",s);
      if(run>=1&&(Ls.ck||{}).start1==null){mark(Ls,"start1",s);if(c.thrE.some((v,i)=>E[i].running&&v>0.4))Ls.note("Too much throttle at start: the engine surged. Crack it open about a quarter inch.",true);}
      if(Ls.ck&&Ls.ck.start1!=null&&s.oilP>25)mark(Ls,"oil",s);
      if(Ls.ck&&Ls.ck.start1!=null&&w.primeT.every(v=>v>=3))mark(Ls,"prime2",s);
      if(run>=2)mark(Ls,"start2",s);
      if(run>=2&&w.boost.every(b=>!b))mark(Ls,"boostoff",s);
      if(altOn(s,0)&&altOn(s,1)&&run>=1)mark(Ls,"alts",s);};
    const ls={id:"start310",group:"pattern",type:"c310",title:"310: starting both engines",where:"Centennial, parallel taxiway near the ramp, cold and dark",topics:["engine","ignition","checklists","multi"],
      atc:{ap:"KAPA",rw:"35R"},noCompress:true,watch,
      setup:()=>Object.assign(FATC.taxiStart("KAPA","35R")||onRunway("KAPA","35R"),{coldStart:true,windFrom:350,windKt:6,tempC:4}),
      brief:"<p>The 310 is cold and dark: both engines off, master off, mixtures at idle cutoff, props back, fuel selectors OFF, alternators off and the parking brake set. "+KEYS+" Each engine has its own key switch, boost pump, fuel selector, throttle, prop lever and mixture, so click the one you mean: the label tells you which. Press T to move a lever for one engine only.</p>"
        +"<p><b>Flow:</b> master on, beacon on, both fuel selectors ON, props forward, mixtures rich, throttles cracked about a quarter inch. Then one engine at a time, left first by custom (either works): boost pump ON about three seconds to prime, call \"Clear prop\", key to START, let go when it fires, check oil pressure. Then the second engine the same way. Boost pumps OFF, both alternators ON, then avionics.</p>"
        +"<p>The two starters together would ask too much of the battery, so this sim won't turn both at once. Alternators put out little at idle: watch the ammeter, and don't rev the engines just to charge. This is a simplified flow in the course's own words and the numbers are simulator values: the 310 POH governs.</p>",
      steps:[
        {quiz:{label:"One engine at a time",q:"Why start a twin's engines one at a time?",
          a:["One starter at a time is a lighter load on the battery, and you can check oil pressure and alternator output on the first engine before starting the second","The two engines share one starter motor","The propellers must not turn at the same time"],
          why:"Each starter pulls a heavy current from the battery, so starting one engine at a time keeps the load down. It also lets you confirm oil pressure and charging on the first engine before committing to the second, and keeps the area around both propellers under your eye."}},
        act((s,c,Ls)=>{mark(Ls,"preflight",s);}),
        until("Master switch ON.",s=>s.sw&&s.sw.master,{max:180}),
        until("Beacon ON.",s=>s.sw&&s.sw.beacon,{max:120}),
        until("Both fuel selectors ON.",s=>s.sw&&s.sw.fuelE.every(v=>v!=="OFF"),{max:120}),
        until("Both propeller levers full forward (high RPM).",s=>s.ctl.propE.every(v=>v>0.9),{max:120}),
        until("Both mixtures RICH.",s=>s.ctl.mixE.every(v=>v>0.95),{max:120}),
        until("Both throttles cracked open about a quarter inch.",s=>s.ctl.thrE.every(v=>v>0.02&&v<0.3),{max:120}),
        until("First engine, left by custom: boost pump ON for about three seconds to prime.",s=>s.sw.primeT.some(v=>v>=3),{max:120}),
        until("Look outside, open the side window and call \"Clear prop\".",s=>s.sw&&s.sw.cleared,{max:120}),
        until("Key to START on that engine. It springs back to BOTH when the engine fires.",s=>s.engs.some(e=>e.running),{max:150}),
        until("Check oil pressure on the running engine: into the green within 30 seconds.",s=>s.oilP>25,{max:60,grade:true,score:(c,s,Ls)=>{const k=Ls.ck||{};return k.oil!=null&&k.start1!=null&&k.oil-k.start1<=30?1:0.3;}}),
        until("Second engine: boost pump ON for about three seconds.",s=>s.sw.primeT.every(v=>v>=3),{max:120}),
        until("Key to START on the second engine.",s=>s.engs.every(e=>e.running),{max:150}),
        until("Both boost pumps OFF.",s=>s.sw.boost.every(b=>!b),{max:90}),
        until("Both alternators ON: the two switches next to the master.",s=>altOn(s,0)&&altOn(s,1),{max:120}),
        until("Avionics master ON.",s=>s.sw&&s.sw.avionics,{max:120}),
        act(gradeStart(CK,pairs))],
      grade:startFinish};
    L.list.splice(L.list.findIndex(x=>x.id==="start182")+1,0,ls);}
  /* ---------- Twin Otter, turbine start with ITT watch ---------- */
  {const N=["left","right"];
    const CK=[["preflight","Preflight reviewed"],["master","Battery on"],["beacon","Beacon on"],["clear","Propeller area clear"]]
      .concat([0,1].flatMap(i=>[["boost"+i,"Boost pump on, "+N[i]],["ign"+i,"Ignition on, "+N[i]],["starter"+i,"Starter on, "+N[i]],["fuel"+i,"Condition lever to idle, "+N[i]],["run"+i,"Engine running, "+N[i]],["gen"+i,"Generator on, "+N[i]]]))
      .concat([["avionics","Avionics on"]]);
    const pairs=[["master","starter0"],["master","starter1"],["beacon","starter0"],["beacon","starter1"],["clear","starter0"],["clear","starter1"],["run0","avionics"],["run1","avionics"]]
      .concat([0,1].flatMap(i=>[["boost"+i,"fuel"+i],["ign"+i,"fuel"+i],["starter"+i,"fuel"+i],["fuel"+i,"run"+i],["run"+i,"gen"+i]]));
    const watch=(s,Ls)=>{const w=s.sw;if(!w||!w.tp)return;common(s,Ls);const c=s.ctl;
      for(let i=0;i<2;i++){const e=s.engs[i],t=w.tp[i];
        if(w.boost[i])mark(Ls,"boost"+i,s);if(w.ign[i])mark(Ls,"ign"+i,s);if(w.starter[i]||t.lit||e.running)mark(Ls,"starter"+i,s);
        if(c.mixE[i]>=0.1)mark(Ls,"fuel"+i,s);if(e.running)mark(Ls,"run"+i,s);if(e.running&&altOn(s,i))mark(Ls,"gen"+i,s);
        if(!e.running&&c.thrE[i]>0.25&&(w.starter[i]||t.lit))Ls.note("Power lever not at idle during the start of the "+N[i]+" engine. Start with the power levers at idle.",true);}
    };
    const ls={id:"startdhc6",group:"pattern",type:"dhc6",title:"Twin Otter: turbine start with ITT watch",where:"Centennial, parallel taxiway near the ramp, cold and dark",topics:["engine","turbine","checklists","multi"],
      atc:{ap:"KAPA",rw:"35R"},noCompress:true,watch,
      setup:()=>Object.assign(FATC.taxiStart("KAPA","35R")||onRunway("KAPA","35R"),{coldStart:true,windFrom:350,windKt:6,tempC:4}),
      brief:"<p>The Twin Otter is cold and dark: battery off, both condition levers at CUTOFF, power levers at idle, generators off and the parking brake set. "+KEYS+" The power, prop and condition levers hang from the overhead console. Left engine first by custom; the right is the same.</p>"
        +"<p><b>Turbine start, one engine at a time:</b> battery on, beacon on, clear the propeller area. Boost pump ON, ignition ON, starter ON. Ng starts to climb; the starter spins the gas generator. When Ng passes about 12 percent, move the condition lever from CUTOFF to LOW IDLE. Fuel lights off, ITT jumps and peaks, then Ng accelerates. Watch ITT the whole way. At about 50 percent Ng the starter cuts out by itself and the engine runs on its own. Let it stabilize at idle, then generator ON. Do the second engine the same way, then avionics.</p>"
        +"<p><b>What goes wrong:</b> fuel before enough air is flowing through the engine, or letting go of the starter before the engine can sustain itself, gives a hot start: ITT over its start limit. If ITT is climbing past the limit, abort: condition lever to CUTOFF and keep motoring with the starter. The 12 percent Ng, the 50 percent cutout, the ITT start limit of 850 C and the timings are simulator values for practice. The Twin Otter POH gives the real limits and procedure; use it in the airplane.</p>",
      steps:[
        {quiz:{label:"Fuel and Ng",q:"During a turbine start, why do you wait for Ng to pass the checklist figure (this simulator uses about 12 percent) before moving the condition lever out of CUTOFF?",
          a:["Enough air is flowing through the engine by then; fuel too early lights off in too little air and ITT overshoots (a hot start)","The fuel pump doesn't work below that speed","The generator needs that much Ng to charge the battery"],
          why:"The starter spins the compressor to bring in air. Light-off with too little air means a rich, hot burn: ITT shoots past its limit and can damage the turbine. So the checklist gives a minimum Ng for fuel, and a pilot watches ITT and aborts if it runs away."}},
        act((s,c,Ls)=>{mark(Ls,"preflight",s);}),
        until("Battery ON: the master switch on the overhead panel.",s=>s.sw&&s.sw.master,{max:180}),
        until("Beacon ON.",s=>s.sw&&s.sw.beacon,{max:120}),
        until("Look outside, open the side window and call \"Clear\" for the propeller.",s=>s.sw&&s.sw.cleared,{max:120}),
        until("Left engine: boost pump ON and ignition ON.",s=>s.sw.boost[0]&&s.sw.ign[0],{max:150}),
        until("Left starter ON. Watch Ng climb on the panel.",s=>s.sw.starter[0]||s.sw.tp[0].lit||s.engs[0].running,{max:120}),
        until("Ng past about 12 percent: left condition lever to LOW IDLE. Then watch ITT.",s=>s.ctl.mixE[0]>=0.1,{max:120}),
        until("Let it accelerate: the starter cuts out by itself near 50 percent Ng and the engine runs. Keep ITT under the limit.",s=>s.engs[0].running,{max:120}),
        until("Stabilize at idle, then the left generator ON.",s=>altOn(s,0)&&s.engs[0].running&&s.engs[0].ng>=50,{max:150}),
        until("Right engine: boost pump ON and ignition ON.",s=>s.sw.boost[1]&&s.sw.ign[1],{max:150}),
        until("Right starter ON.",s=>s.sw.starter[1]||s.sw.tp[1].lit||s.engs[1].running,{max:120}),
        until("Ng past about 12 percent: right condition lever to LOW IDLE. Watch ITT.",s=>s.ctl.mixE[1]>=0.1,{max:120}),
        until("Let it accelerate to the starter cutout and run.",s=>s.engs[1].running,{max:120}),
        until("Stabilize at idle, then the right generator ON.",s=>altOn(s,1)&&s.engs[1].running&&s.engs[1].ng>=50,{max:150,grade:true,score:(c,s,Ls)=>s.sw.hotStarts?0.2:1}),
        until("Avionics master ON.",s=>s.sw&&s.sw.avionics,{max:120}),
        act(gradeStart(CK,pairs))],
      grade:startFinish};
    L.list.splice(L.list.findIndex(x=>x.id==="start310")+1,0,ls);}
}

L.byId=id=>L.list.find(x=>x.id===id);
})();
