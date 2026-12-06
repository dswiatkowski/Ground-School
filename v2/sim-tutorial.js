/* Ground School flight simulator: "Fly with an instructor" lessons (listed first).
   Each one has the live instructor (sim-coach.js) on Coach me and the ghost airplane (sim-ghost.js) flying the ideal
   flight ahead of you; the takeoff and landing lessons offer "Show me first", where the instructor flies it and
   narrates, then hands it to you from the same start. Graded with the normal step and ACS machinery.
   Speeds, power settings and RPM figures are this simulator's values for its 172-class trainer, not POH figures. */
(function(){
"use strict";
const L=window.FLESSONS;if(!L||!L.helpers)return;
const H=L.helpers,FT=0.3048;const hd=(a,b)=>Math.abs(((a-b+540)%360)-180);
const until=(say,fn,extra)=>Object.assign({say,until:fn},extra||{});
const act=fn=>({act:fn});
const T_=(task,name,tol,est,extra)=>({task,name,tol,est,extra});
const lean={act:(s,c,Ls)=>{if(!s.multi&&s.mixOpt!=null&&s.out.da>3000){s.ctl.mix=Math.min(1,s.mixOpt+0.02);Ls.note("Your instructor leaned the mixture for best power during the run-up, as many 172 checklists call for at Denver-area elevations.");}}};
const R=()=>GS.sim._dbg().R;
const KEYS="<table class='small'><tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Pitch: nose down and nose up (like pushing and pulling the yoke)</td></tr><tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Roll: bank left and right (ailerons)</td></tr><tr><td><kbd>Z</kbd> <kbd>X</kbd></td><td>Rudder left and right; on the ground they steer the nosewheel</td></tr><tr><td><kbd>=</kbd> <kbd>-</kbd></td><td>Throttle up and down</td></tr><tr><td><kbd>F</kbd> <kbd>R</kbd></td><td>Flaps down one notch, flaps up one notch</td></tr><tr><td><kbd>[</kbd> <kbd>]</kbd></td><td>Trim nose down, nose up</td></tr><tr><td><kbd>Space</kbd></td><td>Brakes</td></tr><tr><td><kbd>C</kbd></td><td>Cockpit or outside view; drag the view to look around, double-click to recenter</td></tr><tr><td><kbd>W</kbd> / <kbd>A</kbd></td><td>Ghost airplane on or off / instructor's coaching level</td></tr><tr><td><kbd>D</kbd></td><td>Kneeboard: your tablet with the map, notes, to-do list, airport and radio (Shift+D moves it)</td></tr><tr><td><kbd>P</kbd></td><td>Pause</td></tr></table>";
L.groups.unshift({id:"tutor",title:"Fly with an instructor",blurb:"Start here. An instructor rides along: it talks you through each step, points out what to fix and why, can fly it first to show you, and a see-through ghost airplane flies the ideal path ahead of you to copy. The debrief lists what to do differently, with replay of each moment."});
const add=o=>{L.list.push(Object.assign({group:"tutor",tutorial:true},o));};

add({id:"tut1",title:"Controls and first look",where:"Centennial runway 35L, engine idling, brakes on",topics:["axes","flightcontrols"],ghost:false,demo:false,noTakeover:true,noCompress:true,
  setup:()=>H.onRunway("KAPA","35L",{tempC:10}),
  brief:"<p>Before the first flight, a tour. You're sitting on runway 35L at Centennial with the engine idling. Nothing here is graded hard: each step waits until you've tried the control.</p>"
    +"<p><b>The controls.</b> The yoke tilts the wings (ailerons, for banking) and raises or lowers the nose (elevator). The rudder pedals yaw the nose and steer on the ground. The throttle sets engine power, the flaps add lift and drag for slow flight and landing, and trim takes the pressure off the yoke so the airplane holds an attitude on its own.</p>"
    +KEYS+"<p><b>Other ways to fly.</b> A game controller works out of the box (left stick for the yoke, triggers or right stick for the rudder, right stick up and down for the throttle). A yoke, throttle quadrant or pedals can be bound once in Controls. On an iPad, use the on-screen yoke pad and buttons.</p>"
    +"<p><b>The instruments,</b> the six-pack: airspeed (top left), attitude (top center, the artificial horizon), altimeter (top right), turn coordinator with the ball (bottom left), heading indicator (bottom center) and vertical speed (bottom right). The tachometer shows engine RPM. Look outside first; the panel confirms.</p>",
  steps:[
    until("Look around: drag the outside view with the mouse (or a finger) to look left and right, then double-click to recenter. Or press C for the outside view.",(s,c)=>{const r=R();return r&&(Math.abs(r.lookYaw)>0.5||r.view==="chase");},{max:120,optional:true}),
    act(()=>{const r=R();if(r){r.view="cockpit";r.lookYaw=0;r.lookPitch=0;}}),
    until("The yoke, roll: press the left and right arrows. Watch the ailerons on the wingtips move, and the yoke turn.",(s,c)=>{c.l=c.l||s.ctl.ail<-0.3;c.r=c.r||s.ctl.ail>0.3;return c.l&&c.r;},{max:120,set:s=>{s.ctl.brake=1;}}),
    until("The yoke, pitch: press up (nose down) and down (nose up). The elevator on the tail moves.",(s,c)=>{c.u=c.u||s.ctl.elev<-0.3;c.d=c.d||s.ctl.elev>0.3;return c.u&&c.d;},{max:120}),
    until("Rudder: press Z and X. The rudder on the tail swings left and right; on the ground it steers the nosewheel.",(s,c)=>{c.l=c.l||s.ctl.rud<-0.3;c.r=c.r||s.ctl.rud>0.3;return c.l&&c.r;},{max:120}),
    until("Flaps: press F to lower one notch (10 degrees), then R to raise them again. Lowered flaps let you fly slower and descend steeper for landing.",(s,c)=>{c.d=c.d||s.ctl.flapIdx>=1;return c.d&&s.ctl.flapIdx===0;},{max:120}),
    until("Trim: press ] a few times. Trim holds the nose where you want it without pressure on the yoke. Press [ to bring it back.",(s,c)=>{c.t0=c.t0??s.ctl.trim;c.m=Math.max(c.m||0,Math.abs(s.ctl.trim-c.t0));return c.m>0.08;},{max:120}),
    {quiz:{label:"The instruments",q:"Which instrument tells you your speed through the air, the number you'll use for rotation, climb and approach?",a:["The airspeed indicator, top left of the six-pack","The tachometer, which shows engine RPM","The vertical speed indicator, bottom right"],why:"Airspeed is read on the airspeed indicator, in knots. The tachometer is engine RPM; the VSI is how fast you're climbing or descending."}},
    until("Throttle: hold = to bring the power up to about 1,500 RPM (the tachometer), with the brakes held. Then - to idle.",(s,c)=>{c.up=c.up||s.ctl.thr>0.3;return c.up&&s.ctl.thr<0.08;},{max:120,set:s=>{s.ctl.brake=1;}}),
    until("Last one: press W to see the ghost airplane, the ideal flight you'll follow in the next lessons, then W again to hide it. Press D to hear the instructor's coaching levels.",(s,c)=>{const G=window.FGHOST;c.on=c.on||(G&&G.on);return c.on&&G&&!G.on;},{max:120,optional:true,set:(s,c,Ls)=>{if(window.FGHOST&&!FGHOST.path)FGHOST.set(FGHOST.build(s,Ls.rw,"takeoff"),"tour");}})],
  grade:()=>true});

add({id:"tut2",title:"Your first takeoff",where:"Centennial runway 35L, 5,885 ft, cool day",topics:["takeoff","climbs","leftturn"],ghostKind:"takeoff",acs:"ACS: climb at Vy +10/−5 kt, stay on the centerline. The ghost flies the ideal takeoff ahead of you.",
  setup:()=>H.onRunway("KAPA","35L",{tempC:10}),
  brief:"<p>Your instructor will fly it first if you like (<b>Show me first</b>), then it's yours from the same spot. The see-through ghost airplane flies the ideal takeoff a few seconds ahead of you: keep it straight ahead and copy its attitude.</p><p>The plan: full power smoothly, feet on the centerline (more right rudder as you speed up), rotate at 55 knots to about 10 degrees nose up, climb at Vy, 74 knots, straight out to 6,900 ft, 1,000 ft above the field. Expect 350 to 600 fpm up here: it's a 5,900 ft airport.</p><p>Throttle <kbd>=</kbd>, rudder <kbd>Z</kbd> <kbd>X</kbd>, pitch <kbd>↑</kbd> <kbd>↓</kbd>. <kbd>W</kbd> hides the ghost, <kbd>A</kbd> changes how much the instructor talks.</p>",
  steps:[lean,
    until("Full throttle. Track the centerline with rudder. Rotate at 55 knots to about 10 degrees nose up.",s=>!s.wow&&s.out.agl>10,{max:90,track:{cl:[0,4]},grade:true}),
    until("Climb at Vy, 74 knots, straight out to 6,900 ft. Keep the ball centered with right rudder.",s=>s.inst.alt>=6880,{max:360,track:{ias:[74,10,5],hdgRw:[0,10]},grade:true,acs:T_("PA.IV.A","Normal takeoff and climb",{ias:[74,10,5]},s=>s.out.agl>150)})]});

add({id:"tut3",title:"Pattern and landing at Centennial 35L",where:"Centennial runway 35L, left traffic, 6,900 ft pattern",topics:["pattern","landperf","markings"],ghostKind:"pattern",acs:"ACS: approach at 65 kt +10/−5; touch down within 400 ft beyond the aim point, no drift, aligned with the runway.",
  setup:()=>H.onRunway("KAPA","35L",{tempC:10}),
  brief:"<p>A whole circuit: takeoff, crosswind, downwind, base, final and a full-stop landing on 35L. Watch the instructor fly it first, then fly it yourself with the ghost ahead and the instructor talking you through each leg.</p><p><b>The pattern:</b> climb at Vy straight out; past the end of the runway and at about 6,600 ft (700 ft above the field) turn left crosswind; level at 6,900 ft and turn left downwind about 0.8 NM from the runway, 90 knots. Abeam the numbers: carb heat on, power back to about 1,500 RPM, flaps 10 below 85 knots, start down at 75. When the threshold is 45 degrees behind the wing, turn base: flaps 20, 70 knots. Turn final lined up with the centerline: flaps 30, 65 knots, aim at the 1,000 ft markers. Power for the glidepath, pitch for airspeed. Over the threshold, power idle, eyes to the far end, round out at 10 to 20 ft and hold it off.</p><p>Centennial is towered; in real life the tower assigns the runway and pattern. The pattern here is the course's training pattern, not the airport's published procedure.</p>",
  steps:[lean,
    until("Takeoff: full power, centerline, rotate at 55 knots.",s=>!s.wow&&s.out.agl>10,{max:90,track:{cl:[0,4]},grade:true}),
    until("Climb at Vy straight out. Past the runway end and through 6,600 ft, turn left crosswind.",(s,c,Ls)=>s.out.agl>450&&hd(s.out.hdgT,Ls.rw.hdgT)>60,{max:300,track:{ias:[74,10,5]},grade:true}),
    until("Crosswind: climb to 6,900 ft, then turn left downwind about 0.8 NM from the runway.",(s,c,Ls)=>hd(s.out.hdgT,Ls.rw.hdgT)>150,{max:240}),
    until("Downwind: 6,900 ft and 90 knots. Abeam the numbers: carb heat, power back, flaps 10, 75 knots.",(s,c,Ls)=>Ls.distFromThr(s)<0&&Math.abs(Ls.lat(s))>400,{max:240,track:{alt:[6900,100]},grade:true}),
    until("Turn base when the threshold is 45 degrees behind you: flaps 20, 70 knots, keep descending.",(s,c,Ls)=>Ls.onFinalLine(s),{max:200}),
    until("Final: flaps 30, 65 knots, aim at the 1,000 ft markers.",s=>s.out.agl<20,{max:200,track:{ias:[65,10,5],cl:[0,25]},grade:true,acs:T_("PA.IV.B","Normal approach",{ias:[65,10,5]},s=>s.out.agl<500)}),
    until("Flare: power idle, eyes to the far end, hold it off. Touch down on the mains.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Centerline, gentle brakes, flaps up. Stop.",s=>s.out.gs<3,{max:80,landing:true})]});

add({id:"tut4",title:"Landing practice: 2 NM final",where:"Centennial runway 35L, 2 NM final, 6,500 ft",topics:["landperf","markings"],ghostKind:"final",acs:"ACS: approach at 65 kt +10/−5; touch down within 400 ft beyond the aim point, no drift, aligned with the runway.",
  setup:()=>H.onFinal("KAPA","35L",2,{tempC:10,kias:68}),
  brief:"<p>Just the last two miles, so you can fly lots of landings quickly. Press <b>Fly it again</b> in the debrief to go straight back. The ghost is on to start; press <kbd>W</kbd> to hide it once you've got the picture, and <kbd>A</kbd> to switch the instructor to Corrections only.</p><p>Flaps 30, 65 knots. Pitch holds the airspeed; power holds the glidepath. Pick the 1,000 ft markers as your aim point: if they move up the windshield you're getting low, down and you're high. Over the threshold: power idle, eyes to the far end, round out at 10 to 20 ft and keep easing back so the mains touch first. The ghost shows the attitude to copy in the flare.</p>",
  steps:[until("Final: flaps 30, 65 knots, aim at the 1,000 ft markers.",s=>s.out.agl<20,{max:180,track:{ias:[65,10,5],cl:[0,20]},grade:true,set:s=>{s.ctl.flapIdx=3;},acs:T_("PA.IV.B","Normal approach",{ias:[65,10,5]},s=>s.out.agl<500)}),
    until("Flare and touch down on the mains.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Centerline, brakes, stop.",s=>s.out.gs<3,{max:80,landing:true})]});

add({id:"tut5",title:"Crosswind landing with the instructor: Rocky Mountain Metro 30R",where:"KBJC, 3 NM final, wind 240 at 13 gusting 18",topics:["xwind","taxi"],ghostKind:"final",acs:"ACS: touch down without drift, longitudinal axis aligned with the runway.",
  setup:()=>H.onFinal("KBJC","30R",3,{windFrom:240+9.4,windKt:13,gustKt:5,tempC:5}),
  brief:"<p>Rocky Mountain Metro, with the wind from 240 at 13 gusting 18: about 11 knots of crosswind from the left. Watch the ghost: on final it flies with its nose pointed a few degrees left into the wind (a crab) so it tracks straight down the centerline. In the flare it changes to a slip: left wing low, right rudder to line the nose up with the runway, and it touches down on the left main first.</p><p>Approach speed 68 knots: 65 plus half the 5 knot gust factor. After touchdown, keep adding left aileron into the wind as you slow. Watch the instructor fly it first if you like.</p>",
  steps:[until("Track the extended centerline with a crab. 68 knots, flaps 30.",s=>s.out.agl<30,{max:180,track:{ias:[68,10,5],cl:[0,20]},grade:true,set:s=>{s.ctl.flapIdx=3;}}),
    until("Sideslip: left wing down, right rudder, nose aligned with the runway. Touch down on the left main.",s=>s.wow&&s.lastTouch,{max:40}),
    until("Full left aileron into the wind as you slow. Stop on the centerline.",s=>s.out.gs<3,{max:80,landing:true})]});

/* the ghost and Show me are also offered in the existing takeoff and landing lessons, off by default */
["to","pattern","xwind","lxvto","lxvland"].forEach(id=>{const l=L.byId(id);if(l)l.offerDemo=true;});
{const l=L.byId("lxvto");if(l){l.ghostKind="takeoff";l.ghostOpts={vy:72};l.vy=72;}const p=L.byId("pattern");if(p)p.ghostKind="downwind";}
})();
