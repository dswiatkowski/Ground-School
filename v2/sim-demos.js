/* Ground School flight simulator: the "See it in the sim" demonstrations (data and hooks for FDEMO, sim-demo.js).
   Sixteen cause-and-effect demos for the aerodynamics, performance, systems and instruments topics.
   Every number the instructor quotes or the card shows is measured from this simulator's flight model during the run.
   Rules of thumb shown beside them are labeled: the square-root-of-load-factor rule (PHAK ch. 5), a 1/sigma squared
   density scaling of ground roll (a textbook approximation for a normally aspirated airplane, not a POH figure), and
   the wind notes printed under the Cessna 172R POH Section 5 takeoff tables (a similar airplane, not this simulator's).
   Handbook references: Pilot's Handbook of Aeronautical Knowledge FAA-H-8083-25C (PHAK) and Airplane Flying Handbook
   FAA-H-8083-3C (AFH), chapter numbers as listed on faa.gov. The check questions are written in this course's words. */
(function(){
"use strict";
const D=window.FDEMO;if(!D||!window.FLESSONS)return;
const FT=0.3048,KT=0.514444,NM=1852,D2R=Math.PI/180,R2D=180/Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hd=(a,b)=>((a-b+540)%360)-180,P=D.P,fmt=D.fmt,r0=Math.round;
const H=()=>FLESSONS.helpers;
const PR=(alt,hdg,extra)=>H().PRACTICE(alt,hdg,extra);
const until=(say,fn,extra)=>Object.assign({say,until:fn},extra||{});
const hold=(say,secs,track,extra)=>Object.assign({say,secs,track},extra||{});
const act=fn=>({act:fn});
const T_=(task,name,tol,est,extra)=>({task,name,tol,est,extra});
const PHAK="PHAK (FAA-H-8083-25C)",AFH="AFH (FAA-H-8083-3C)";
const sig=daFt=>Math.pow(1-6.8756e-6*daFt,4.2559);   /* standard-atmosphere density ratio for a density altitude */
const hAbove=(s,X)=>(s.pos[1]-s.gz-(X.elev0||s.fieldElev))/FT;

/* ---------- shared pieces ---------- */
/* a takeoff and Vy climb, measured the same way in every performance demo */
function toFly(s,X,dt,o){const k=X.k;if(!k.lean){k.lean=1;if(s.out.da>3000&&s.mixOpt!=null)s.ctl.mix=Math.min(1,s.mixOpt+0.02);}
  if(X.ph==="start")X.go("roll");const top=(o&&o.top)||500;
  if(X.ph==="roll"){P.takeoff(s,X,k,55,74,!(o&&o.feet));if(o&&o.feet&&!s.wow)s.ctl.rud=0;
    if(o&&o.hold&&!s.wow){const rh=(X.h0-s.magVar+360)%360;P.hdg(s,rh,10);if(o.feet)s.ctl.rud=0;}
    if(!s.wow&&hAbove(s,X)>top){X.done=true;}}}
function toTick(s,X,dt){const m=X.m,k=X.k;if(m.da==null)m.da=s.out.da;
  if(s.wow&&s.inst.ias>20){k.rs=(k.rs||0)+s.ctl.rud*dt;k.rt=(k.rt||0)+dt;m.rudRoll=k.rs/k.rt*100;}
  if(!s.wow&&m.grA==null&&X.t>2){m.grA=X.along(s);m.gr=m.grA/FT;m.liftIas=s.inst.ias;m.gsLift=s.out.gs;k.tl=X.t;
    const w=s.aero&&s.aero.wind;if(w){m.head=-(w[0]*X.ux+w[2]*X.uz)/KT;m.xw=-(w[0]*-X.uz+w[2]*X.ux)/KT;}   /* wind toward the airplane along the runway: headwind positive; crosswind from the right positive */
    if(X.live)D.event3D(X,"liftoff "+fmt(m.gr)+" ft",m.grA,"live");}
  const h=hAbove(s,X);if(m.grA!=null&&m.d50==null&&h>50)m.d50=X.along(s)/FT;
  if(m.grA!=null&&h>100){k.c1=k.c1||{t:X.t,h};if(h<(X.d.top||500)+20){m.roc=(h-k.c1.h)/Math.max(1,X.t-k.c1.t)*60;}}
  m.drift=X.cross(s)/FT;}
const toMetrics=[{k:"da",label:"Density altitude at the start",u:"ft",f:v=>fmt(Math.round(v/100)*100)+" ft"},{k:"gr",label:"Ground roll",u:"ft"},{k:"liftIas",label:"Airspeed at liftoff",u:"kt"},{k:"d50",label:"Distance to 50 ft",u:"ft"},{k:"roc",label:"Climb rate at Vy",u:"fpm",f:v=>fmt(Math.round(v/10)*10)+" fpm"}];
const toChart=[{label:"Ground speed",u:" kt",lo:0,hi:90,get:s=>s.out.gs},{label:"Height above the field",u:" ft",lo:0,hi:600,get:(s,X)=>Math.max(0,hAbove(s,X))},{label:"Climb rate",u:" fpm",lo:-200,hi:1100,get:s=>s.wow?0:s.out.vs}];
const toNarr=(s,X,extra)=>{if(X.t>1)X.say("roll","Full power, mixture set, right rudder for the centerline. Watch the ground speed build on the chart and the distance markers go by.");
  if(X.m.gr!=null)X.say("lift","Liftoff after "+fmt(X.m.gr)+" feet of runway at "+r0(X.m.liftIas)+" knots indicated.","The yellow markers are every 500 ft from where we started rolling.");
  if(X.m.roc!=null&&hAbove(s,X)>300)X.say("climb","Climbing at Vy: about "+fmt(Math.round(X.m.roc/10)*10)+" feet per minute here."+(extra||""));};
/* level flight: altitude and heading hold */
const cruise=(s,k,alt,hdg,base)=>{P.alt(s,k,alt,base==null?1.5:base);P.hdg(s,hdg,20);P.ball(s);};
/* stall recovery by the instructor: reduce the angle of attack, wings level, full power, climb at Vy */
function recover(s,X,dt){const k=X.k,o=s.out;const flying=o.stalled<0.05&&o.alpha<12;P.ball(s,0.08);
  if(X.pt<1.2){s.ctl.elev=-0.35;P.bank(s,0);k.pi=0;return false;}
  if(!flying){P.pitch(s,k,-2);P.bank(s,0);return false;}   /* angle of attack first; power once the wing is flying again */
  s.ctl.thr=1;P.bank(s,0);P.spd(s,k,74,7);return X.pt>9;}
const stallMetrics=[{k:"ias",label:"Indicated airspeed at the stall",u:"kt"},{k:"cas",label:"Real airspeed at the stall (no instrument error)",u:"kt"},{k:"aoa",label:"Angle of attack at the stall",u:"°",d:1},{k:"g",label:"Load factor at the stall",u:"g",d:2},{k:"lost",label:"Altitude lost in the recovery",u:"ft"}];
function stallWatch(s,X,o){const m=X.m;if(X.ph==="slow"&&o.stalled>0.3&&m.ias==null){m.ias=s.inst.ias;m.cas=D.cas(s);m.aoa=o.alpha;m.g=o.g;m.alt0=s.inst.alt;m.bank0=o.bank;X.go("break");return true;}
  if(m.alt0!=null){m.minAlt=Math.min(m.minAlt==null?1e9:m.minAlt,s.inst.alt);m.lost=m.alt0-m.minAlt;}return false;}

/* =================================================================== AERODYNAMICS */
D.add({id:"aoa",area:"aero",title:"Angle of attack, not airspeed, stalls the wing",q:"Does the wing stall at a speed or at an angle?",
  topics:["stall","lift","airfoil"],acs:["PA.I.F.K3","PA.VII.B.K1","PA.VII.B.K2"],task:"PA.VII.B",refs:PHAK+" ch. 4 and 5; "+AFH+" ch. 5",vary:"weight and bank",maxT:110,
  opts:[{id:"g",label:"2,550 lb, wings level",w:2550,bank:0},{id:"l",label:"1,900 lb, wings level",w:1900,bank:0},{id:"b45",label:"2,550 lb, 45° bank",w:2550,bank:45}],
  setup:o=>PR(8500,90,{kias:90,thr:0.3,trim:0.1,weight:o.w}),
  brief:"<p>The instructor slows the airplane at idle while holding altitude. To keep making the same lift as the speed drops, the nose has to come up, so the angle of attack grows. Watch the angle of attack trace: the wing stalls when it reaches its critical angle, whatever the airspeed indicator says. Compare then repeats it lighter, or in a 45 degree bank: the airspeed at the stall changes, the angle does not.</p>",
  fly(s,X){const o=X.o,k=X.k;P.ball(s);
    if(X.ph==="start"){s.ctl.thr=0.3;P.alt(s,k,8500,2);P.bank(s,o.bank*Math.min(1,X.pt/6));if(X.pt>8){X.go("slow");}}
    else if(X.ph==="slow"){s.ctl.thr=0;P.bank(s,o.bank);P.alt(s,k,8500,o.bank?5:3);}
    else if(X.ph==="break"){if(recover(s,X))X.done=true;}},
  tick(s,X){const o=s.out;if(X.ph==="slow"){X.say("a","Power to idle. I'm holding altitude, so as we slow down I raise the nose to keep the lift. Watch the angle of attack climb on the chart.","Lift depends on the angle of attack and the airspeed: less speed needs more angle.");
      if(s.inst.ias<62)X.say("b","Stall horn. The airspeed is still dropping, but the angle is what counts: past its critical angle, about "+r0(o.crit)+" degrees in this model, the wing stops making more lift.");}
    if(stallWatch(s,X,o))X.say("c","There's the break: "+r0(X.m.ias)+" knots indicated, "+fmt(X.m.aoa,1)+" degrees angle of attack"+(X.m.g>1.15?", at "+fmt(X.m.g,1)+" g":"")+". Forward pressure first to lower the angle, then full power.","Recovery: reduce the angle of attack, level the wings, add power.");
    if(X.ph==="break"&&X.pt>4)X.say("d","Flying again. Same wing, same critical angle every time. In Compare, change the weight or the bank: the airspeed at the break moves, the angle doesn't.");},
  chart:[{label:"Angle of attack",u:"°",lo:-2,hi:20,d:1,get:s=>s.out.alpha,refs:[{v:16,t:"critical angle (model)"}]},{label:"Indicated airspeed",u:" kt",lo:40,hi:100,get:s=>s.inst.ias},{label:"Load factor",u:" g",lo:0,hi:2.5,d:2,get:s=>s.out.g}],
  metrics:stallMetrics,
  est(X,base){const b=base||(X.o.id==="g"?X:null);if(!b||b.m.cas==null||X.m.cas==null)return [];const v=b.m.cas*Math.sqrt(X.o.w/2550)*Math.sqrt(Math.max(0.5,X.m.g)/Math.max(0.5,b.m.g||1));
    return [{label:"Rule of thumb from the 2,550 lb run: Vs × √(W/2,550) × √n (real airspeed)",val:fmt(v)+" kt"}];},
  tryIt:{brief:"<p>Your turn: idle, hold 8,500 ft and heading 090, and keep raising the nose as the airplane slows, until it stalls. Watch the angle of attack strip as you go. Then recover: forward pressure first, wings level, full power, and climb.</p>",
    setup:()=>PR(8500,90,{kias:85,thr:0.3,trim:0.1}),acs:"ACS: heading ±10° in straight flight; recover promptly after a full stall.",
    steps:()=>[until("Throttle to idle, hold 8,500 ft and heading 090, raise the nose as the speed decays until the stall.",s=>s.out.stalled>0.3,{max:90,acs:T_("PA.VII.B","Power-Off Stalls",{hdg:[90,10]},s=>s.inst.ias<75)}),
      until("STALL. Release back pressure, wings level, full power.",(s,c)=>s.out.stalled<0.05&&s.aero.alpha<0.16&&s.ctl.thr>0.9,{max:6,grade:true,score:c=>c.done&&c.time<3?1:c.done?0.6:0}),
      until("Climb at Vy, 74 knots.",s=>s.out.vs>200&&s.inst.ias>62,{max:45})]},
  check:[["In this demonstration the airplane stalled at different airspeeds. What was the same every time?","The angle of attack at the break","The indicated airspeed at the break","The pitch attitude at the break","The angle of attack is the angle between the wing's chord line and the relative wind. A wing stalls when it exceeds its critical angle of attack, which stays the same for a given wing and flap setting. Weight, load factor and power change the airspeed at which that angle is reached (PHAK ch. 4 and 5)."],
    ["Why does a lighter airplane stall at a lower indicated airspeed?","It needs less lift, so it reaches the critical angle at a lower speed","Its critical angle of attack is higher","The airspeed indicator reads high when light","Less weight means less lift is needed. The same lift can be made at a lower speed for the same angle, so the critical angle is reached later as the airplane slows. Stall speed goes down roughly with the square root of the weight."],
    ["The stall warning horn on most trainers senses what?","Angle of attack, through a vane or reed on the wing's leading edge","Indicated airspeed","Pitch attitude","Stall warning devices respond to the airflow at the leading edge, which shifts as the angle of attack increases. That is why they work at any airspeed or bank angle (PHAK ch. 5 and ch. 8)."]]});

D.add({id:"leftturn",area:"aero",title:"Left-turning tendencies on the takeoff roll and climb",q:"Why does the airplane need right rudder at full power and low airspeed?",
  topics:["leftturn","takeoff","climbs"],acs:["PA.IV.C.K6","PA.I.F.K3"],task:"PA.IV.A",refs:PHAK+" ch. 5 (left-turning tendencies); "+AFH+" ch. 6",vary:"what your feet do in the climb",maxT:120,marks:{kind:"runway",len:2000,step:500},
  opts:[{id:"co",label:"Coordinated: right rudder as needed",feet:false},{id:"off",label:"Feet off the pedals in the climb",feet:true}],
  setup:o=>H().onRunway("KAPA","35L",{tempC:10,weight:2400}),
  brief:"<p>Full power on the takeoff roll and in the climb at Vy is where torque, the spiraling slipstream hitting the left side of the tail, and P-factor (the descending right propeller blade taking a bigger bite at a high angle of attack) all pull the nose left. The instructor keeps the centerline and the ball centered with right rudder: watch the rudder trace. In Compare the instructor takes their feet off in the climb and keeps the wings level with ailerons only.</p>",
  fly(s,X){const o=X.o;toFly(s,X,0,{feet:o.feet,top:700});if(!s.wow&&o.feet){s.ctl.rud=0;}},
  tick(s,X,dt){toTick(s,X,dt);const m=X.m,k=X.k;if(m.grA!=null){const ta=X.t-k.tl;if(ta>5&&ta<25){k.cn=(k.cn||0)+1;k.cr=(k.cr||0)+s.ctl.rud;k.cb=(k.cb||0)+D.ballW(s.out.ball);k.cs=(k.cs||0)+s.out.beta;m.rudClimb=k.cr/k.cn*100;m.ball=k.cb/k.cn;m.beta=k.cs/k.cn;}
      if(ta>=20&&m.hdg20==null)m.hdg20=hd(s.out.hdgT,X.h0);}
    if(X.t>1)X.say("roll","Full power. As we speed up, watch the rudder trace: I'm adding right rudder to stay on the centerline.");
    if(m.grA!=null&&X.t-k.tl>3)X.say("climb",X.o.feet?"Now my feet are off the pedals. I'm keeping the wings level with the ailerons only. Watch the heading drift left and the ball slide.":"Climbing at Vy: slow, high power, nose high. That is when P-factor, the slipstream and torque are strongest, so I'm holding right rudder to keep the ball centered.","Ball right: step on the right rudder.");
    if(m.hdg20!=null)X.say("res",X.o.feet?"Twenty seconds without rudder: the nose wandered "+r0(Math.abs(m.hdg20))+" degrees left of the runway heading.":"Heading held within "+r0(Math.abs(m.hdg20))+" degrees, with about "+r0(m.rudClimb)+" percent right rudder.");},
  chart:[{label:"Rudder (right +)",u:"%",lo:-30,hi:30,get:s=>s.ctl.rud*100,refs:[{v:0,c:"rgba(255,255,255,.35)"}]},{label:"Heading off the runway",u:"°",lo:-40,hi:15,get:(s,X)=>hd(s.out.hdgT,X.h0)},{label:"Ball (right +)",u:" widths",lo:-1.5,hi:1.5,d:1,get:s=>D.ballW(s.out.ball)}],
  metrics:[{k:"rudRoll",label:"Right rudder on the roll (average)",u:"%"},{k:"gr",label:"Ground roll",u:"ft"},{k:"rudClimb",label:"Right rudder in the Vy climb",u:"%"},{k:"ball",label:"Ball in the climb (right +)",u:"widths",d:1},{k:"beta",label:"Sideslip in the climb",u:"°",d:1},{k:"hdg20",label:"Heading change 20 s after liftoff",u:"°"}],
  ghostSide:0,cardNote:"Rudder in percent of full travel. Simulator values.",
  baseEvents:b=>b.m.grA!=null?[{key:"liftoff",along:b.m.grA}]:[],
  tryIt:{brief:"<p>Take off from Centennial 35L: full power, keep the centerline with your feet (<kbd>Z</kbd> and <kbd>X</kbd> or the pedals), rotate at 55 knots, then climb at Vy, 74 knots, with the ball centered. Expect to hold right rudder the whole climb.</p>",
    setup:()=>H().onRunway("KAPA","35L",{tempC:10,weight:2400}),acs:"ACS: climb at Vy +10/−5 kt; course target: ball centered.",
    steps:()=>[act((s,c,Ls)=>{if(s.out.da>3000)s.ctl.mix=Math.min(1,s.mixOpt+0.02);Ls.note("Your instructor leaned the mixture for best power during the run-up.");}),
      until("Full power. Stay on the centerline with rudder; rotate at 55 knots.",s=>!s.wow&&s.out.agl>50,{max:90,track:{cl:[0,8]},grade:true}),
      until("Climb at 74 knots with the ball centered: hold right rudder. Climb to 400 ft above the field.",s=>s.out.agl>400,{max:120,track:{ball:[0,0.05],hdgRw:[0,10]},grade:true}),
      until("Keep climbing at Vy to 800 ft above the field.",s=>s.out.agl>800,{max:150,acs:T_("PA.IV.A","Normal Takeoff and Climb",{ias:[74,10,5]},s=>s.out.agl>420)})]},
  check:[["In a full-power climb at Vy, which way does the nose want to go, and what do you do?","Left; add right rudder to keep the ball centered","Right; add left rudder","Left; add left aileron","Torque, the spiraling slipstream on the tail and P-factor all yaw a clockwise-turning propeller (seen from the cockpit) airplane to the left, most at high power and low airspeed. Right rudder keeps it coordinated (PHAK ch. 5)."],
    ["Why is P-factor strongest in a slow, nose-high climb?","At a high angle of attack the descending blade on the right meets the air at a bigger angle and makes more thrust than the ascending blade","Because the engine makes more torque at low RPM","Because the slipstream stops hitting the tail","P-factor (asymmetric loading) comes from the propeller disk meeting the relative wind at an angle. The descending right blade has the higher angle of attack, so thrust is centered right of the hub and the nose yaws left."],
    ["At cruise the airplane flies straight without rudder pressure. Why do you need right rudder on takeoff then?","The airplane is rigged to cancel the left-turning tendencies at cruise power and speed, not at full power and low speed","The rudder works only on the ground","The ball is unreliable at cruise","Manufacturers offset the fin or trim the rudder so the forces balance at cruise. Away from cruise (high power, low speed) the balance is gone and the pilot supplies the difference (PHAK ch. 5)."]]});

D.add({id:"advyaw",area:"aero",title:"Adverse yaw",q:"Why does the nose swing the wrong way when you roll with aileron alone?",
  topics:["turncoord","turns","axes"],acs:["PA.I.F.K3","PA.I.G.K1a"],task:"PA.I.F",refs:PHAK+" ch. 6 (ailerons, adverse yaw); "+AFH+" ch. 3",vary:"rudder and airspeed",maxT:60,span:45,
  opts:[{id:"ail",label:"Aileron only, feet flat",kias:95,rud:false},{id:"co",label:"Aileron with coordinated rudder",kias:95,rud:true},{id:"slow",label:"Aileron only at 65 kt, flaps 10",kias:65,rud:false}],
  setup:o=>o.kias>80?PR(8500,90,{kias:95,thr:0.72,trim:-0.02}):PR(8500,90,{kias:65,thr:0.66,trim:0.3,flapIdx:1}),
  brief:"<p>Rolling right, the left aileron goes down and the right one up. The down aileron makes more lift and more induced drag, so the rising left wing is dragged back: the nose yaws left, the wrong way, for a moment. The instructor rolls into 30 degree banks right and left with aileron only and feet flat. Watch the yaw rate dip the wrong way and the ball swing out. Compare adds coordinated rudder, or does it slow, where the effect is bigger.</p>",
  fly(s,X){const o=X.o,k=X.k;P.alt(s,k,8500,o.kias>80?1.5:6);
    const rud=()=>{if(o.rud){k.r=clamp((k.r||0)+s.out.ball*0.05,-0.5,0.5);s.ctl.rud=clamp(0.35*s.ctl.ail+k.r,-1,1);}else s.ctl.rud=0;};
    if(X.ph==="start"){P.bank(s,0);if(o.rud)P.ball(s);else s.ctl.rud=0;if(X.pt>5){X.go("right");k.h=s.out.hdg;}}
    else if(X.ph==="right"){if(s.out.bank<27&&X.pt<4)s.ctl.ail=0.5;else P.bank(s,30);rud();if(X.pt>10){X.go("left");k.h=s.out.hdg;}}
    else if(X.ph==="left"){if(s.out.bank>-27&&X.pt<6)s.ctl.ail=-0.5;else P.bank(s,-30);rud();if(X.pt>13){X.go("level");}}
    else{P.bank(s,0);rud();if(X.pt>8)X.done=true;}},
  tick(s,X){const m=X.m,k=X.k,o=s.out;if((X.ph==="right"||X.ph==="left")&&X.pt<3&&k.h!=null){const sg=X.ph==="right"?-1:1;const wrong=hd(o.hdg,k.h)*sg;m.wrong=Math.max(m.wrong||0,wrong);}
    if(X.ph!=="start"){m.ball=Math.max(m.ball||0,Math.abs(D.ballW(o.ball)));m.beta=Math.max(m.beta||0,Math.abs(o.beta));m.rud=Math.max(m.rud||0,Math.abs(s.ctl.rud)*100);}
    if(X.ph==="right")X.say("r",X.o.rud?"Rolling right with aileron and right rudder together. The nose starts right away toward the turn and the ball stays centered.":"Rolling right with aileron only, feet flat. Watch the nose: it swings left first. That's adverse yaw.","The down aileron on the rising wing makes more lift and more induced drag.");
    if(X.ph==="right"&&X.pt>3)X.say("r2",X.o.rud?"Coordinated: the ball stays within "+fmt(m.ball,1)+" widths of center.":"The nose went about "+fmt(m.wrong,1)+" degrees the wrong way and the ball swung "+fmt(m.ball,1)+" widths. Rudder in the direction of the roll fixes it.");
    if(X.ph==="left")X.say("l","Now rolling left: same thing mirrored.");},
  chart:[{label:"Yaw rate (right +)",u:"°/s",lo:-8,hi:8,d:1,get:s=>s.w[2]*R2D,refs:[{v:0,c:"rgba(255,255,255,.35)"}]},{label:"Ball (right +)",u:" widths",lo:-2.4,hi:2.4,d:1,get:s=>D.ballW(s.out.ball)},{label:"Aileron (right +) and rudder",u:"%",lo:-60,hi:60,get:s=>s.ctl.ail*100,get2:s=>s.ctl.rud*100}],
  metrics:[{k:"wrong",label:"Nose swing the wrong way at roll-in",u:"°",d:1},{k:"ball",label:"Ball, largest",u:"widths",d:1},{k:"beta",label:"Sideslip, largest",u:"°",d:1},{k:"rud",label:"Rudder used, largest",u:"%"}],
  cardNote:"Chart row 3: aileron solid, rudder dashed. Simulator values.",
  tryIt:{brief:"<p>Roll into a 30 degree bank to the right and then to the left, keeping the ball centered with rudder in the direction of the roll (<kbd>X</kbd> right, <kbd>Z</kbd> left). Hold each bank for 10 seconds.</p>",setup:()=>PR(8500,90,{kias:95,thr:0.72,trim:-0.02}),
    steps:()=>[until("Roll right to a 30 degree bank, adding right rudder as you roll. Ball centered.",s=>s.out.bank>25,{max:30,track:{ball:[0,0.05]},grade:true}),
      hold("Hold 30 degrees right, ball centered, altitude 8,500.",10,{ball:[0,0.05],bank:[30,7],alt:[8500,100]}),
      until("Roll left to a 30 degree bank, left rudder with the aileron.",s=>s.out.bank<-25,{max:30,track:{ball:[0,0.05]},grade:true}),
      hold("Hold 30 degrees left, ball centered.",10,{ball:[0,0.05],bank:[-30,7],alt:[8500,100]}),
      until("Roll wings level with coordinated aileron and rudder.",s=>Math.abs(s.out.bank)<5,{max:30,track:{ball:[0,0.05]},grade:true})]},
  check:[["You roll right with aileron alone. Which way does the nose yaw at first, and why?","Left, because the down aileron on the left wing makes more lift and more induced drag","Right, because the airplane is banking right","It doesn't yaw; the rudder isn't moving","Adverse yaw: the rising wing's lowered aileron increases its lift and its induced drag, pulling that wing back. The nose yaws away from the turn until rudder is applied (PHAK ch. 6)."],
    ["How do you cancel adverse yaw?","Rudder in the same direction as the aileron, enough to keep the ball centered","Opposite rudder","More aileron","Coordinated rudder with the aileron yaws the nose into the turn. Many airplanes also have differential or Frise ailerons that reduce adverse yaw, but the pilot still coordinates with rudder."],
    ["Why is adverse yaw more noticeable in slow flight?","Larger aileron deflections are needed at low speed, and the airplane flies at a higher angle of attack, so the drag difference is bigger","The rudder is more powerful at low speed","The propeller stops turning","At low speed the controls need more deflection for the same roll, and induced drag is a larger share of the drag, so the yaw the wrong way is stronger."]]});

D.add({id:"cg",area:"aero",title:"Stability and CG: forward versus aft",q:"How does the center of gravity change the way the airplane flies?",
  topics:["stability","wbeffects","wbshift"],acs:["PA.I.F.K2e","PA.I.F.K3"],task:"PA.I.F",refs:PHAK+" ch. 5 (stability) and ch. 10 (weight and balance)",vary:"center of gravity",maxT:120,span:90,
  opts:[{id:"fwd",label:"Forward CG (37.5 in)",cg:0.2},{id:"aft",label:"Aft CG limit (47.3 in)",cg:1},{id:"mid",label:"Mid CG (42.4 in)",cg:0.6}],
  setup:o=>PR(8500,90,{kias:95,thr:0.7,cg:o.cg,trim:o.cg<0.3?0.05:o.cg>0.7?-0.18:-0.08}),
  brief:"<p>The CG sits ahead of the center of lift, so the tail pushes down to balance it. Move the CG forward and the airplane is more stable: it resists pitch changes, needs more nose-up trim and more pull on the yoke, and the bigger tail-down force makes it stall at a higher speed. Move it aft and everything gets lighter: less stable, lighter control forces, a lower stall speed, and an airplane that is easier to over-control. The instructor trims for cruise, gives the yoke one short, identical pull and lets go, then slows to the stall.</p>",
  fly(s,X){const k=X.k;
    if(X.ph==="start"){s.ctl.thr=0.7;P.alt(s,k,8500,1.5);P.bank(s,0);P.ball(s);P.trim(s);if(X.pt>14){X.go("free");k.p0=s.out.pitch;k.trim=s.ctl.trim;}}
    else if(X.ph==="free"){s.ctl.elev=X.pt<1.5?0:X.pt<3?0.25:0;P.bank(s,0);P.ball(s);if(X.pt>16){X.go("slow");k.alt=s.inst.alt;k.pi=s.ctl.elev;k.ai=0;}}
    else if(X.ph==="slow"){s.ctl.thr=0;P.alt(s,k,k.alt,4);P.bank(s,0);P.ball(s);}
    else if(X.ph==="break"){if(recover(s,X))X.done=true;}},
  tick(s,X){const m=X.m,k=X.k,o=s.out;if(X.ph==="free"){if(m.trim==null)m.trim=(k.trim||s.ctl.trim)*100;if(X.pt>1.5)m.pulse=Math.max(m.pulse||0,o.pitch-k.p0);if(X.pt>11&&X.pt<11.1)m.after=o.pitch-k.p0;}
    if(X.ph==="slow"){m.elevMax=Math.max(m.elevMax||0,s.ctl.elev*100);if(m.e65==null&&s.inst.ias<65)m.e65=s.ctl.elev*100;m.vmin=Math.min(m.vmin||999,s.inst.ias);if(X.pt>45&&!X.done&&m.ias==null){X.done=true;X.say("x","Yoke full back and it won't stall: at this CG the elevator runs out of authority first, at "+r0(m.vmin)+" knots. That is why the forward limit exists too.");}}
    if(stallWatch(s,X,o)){X.say("st","Stalled at "+r0(m.ias)+" knots. At 65 knots it took "+r0(m.e65||0)+" percent of the yoke's nose-up travel to hold altitude. Recovering.");}
    if(X.ph==="start"&&X.pt>2)X.say("a","Trimming for cruise: "+(X.o.cg<0.3?"forward CG, so it takes a lot of nose-up trim.":X.o.cg>0.7?"aft CG, so it takes very little nose-up trim.":"mid CG."),"Forward CG needs more tail-down force to balance it.");
    if(X.ph==="free"&&X.pt>1.6)X.say("b","Same short pull on the yoke as every run, then hands off. Watch the pitch trace: how far the nose goes up and how quickly it settles.");
    if(X.ph==="slow")X.say("c","Power idle, holding altitude to the stall. Watch how much yoke it takes.");},
  chart:[{label:"Yoke (nose up +)",u:"%",lo:-40,hi:100,get:s=>s.ctl.elev*100},{label:"Pitch",u:"°",lo:-10,hi:20,d:1,get:s=>s.out.pitch},{label:"Indicated airspeed",u:" kt",lo:40,hi:110,get:s=>s.inst.ias}],
  metrics:[{k:"trim",label:"Nose-up trim for 95 kt",u:"%"},{k:"pulse",label:"Nose rise after the same short pull",u:"°",d:1},{k:"after",label:"Pitch 8 s after letting go (from trimmed)",u:"°",d:1},{k:"e65",label:"Yoke to hold altitude at 65 kt",u:"%"},{k:"ias",label:"Stall speed (indicated)",u:"kt"},{k:"vmin",label:"Slowest airspeed reached",u:"kt"}],
  cardNote:"CG in inches aft of the datum, this simulator's envelope (35 to 47.3 in), not your POH. No control forces here; yoke travel and trim stand in for them. Simulator values.",
  tryIt:{opt:null,brief:"<p>The CG is at the aft limit. Trim for level flight so you can let go, then slow to the stall at idle and recover. Notice how little pull it takes and how easily the nose overshoots: gentle inputs.</p>",setup:()=>PR(8500,90,{kias:95,thr:0.7,cg:1,trim:-0.18}),
    steps:()=>[until("Trim until you can let go and the altitude holds: elevator under 5% for 10 seconds within 100 ft of 8,500.",(s,c)=>{c.t=(Math.abs(s.ctl.elev)<0.05&&Math.abs(s.inst.alt-8500)<100)?(c.t||0)+c.dt:0;return c.t>10;},{max:120,grade:true,score:c=>c.done?1:0}),
      until("Idle, hold altitude and heading 090, and raise the nose gently until the stall.",s=>s.out.stalled>0.3,{max:90,track:{hdg:[90,10]},grade:true}),
      until("Recover: forward pressure, wings level, full power.",(s,c)=>s.out.stalled<0.05&&s.aero.alpha<0.16&&s.ctl.thr>0.9,{max:6,grade:true,score:c=>c.done&&c.time<3?1:c.done?0.6:0})]},
  check:[["Compared with an aft CG, a forward CG makes the airplane:","More stable, heavier on the controls, and stall at a higher speed","Less stable and stall at a lower speed","Faster in cruise and easier to rotate","With the CG forward the tail has to push down harder. The airplane resists pitch changes more, needs more elevator, and the extra tail-down load acts like extra weight, so the stall speed goes up (PHAK ch. 5 and 10)."],
    ["Why is a CG behind the aft limit dangerous?","Stability drops to the point where the airplane can be hard or impossible to recover from a stall or spin","The airplane can't take off","Fuel won't reach the engine","Aft of the limit there may not be enough elevator authority or stability to lower the nose and recover, especially from a stall or spin."],
    ["You let go of the yoke after a short pull. What tells you the airplane is statically stable in pitch?","The nose starts back toward where it was trimmed","The nose keeps rising","The airspeed stays exactly the same","Positive static stability is the initial tendency to return toward equilibrium after a disturbance. How the motion then dies out over time is dynamic stability (PHAK ch. 5)."]]});

D.add({id:"loadfactor",area:"aero",title:"Load factor and stall speed in turns",q:"Why does the stall speed go up in a steep turn?",
  topics:["loadfactor","turns","stall","va"],acs:["PA.V.A.K2d","PA.I.F.K3","PA.VII.B.K1"],task:"PA.V.A",refs:PHAK+" ch. 5 (load factor); "+AFH+" ch. 10 (steep turns) and ch. 5",vary:"bank angle",maxT:120,
  opts:[{id:"45",label:"45° bank",bank:45},{id:"0",label:"Wings level",bank:0},{id:"30",label:"30° bank",bank:30},{id:"60",label:"60° bank",bank:60}],
  setup:o=>PR(8500,90,{kias:100,thr:0.75,trim:-0.02}),
  brief:"<p>In a level turn the lift has to hold the airplane up and pull it around the turn, so the wing works harder: 1.15 g at 30 degrees, 1.41 g at 45, 2 g at 60. More lift at the same airspeed means a higher angle of attack, so the critical angle comes at a higher speed: the stall speed goes up with the square root of the load factor. The instructor rolls into the bank, holds altitude, then slows at idle until the accelerated stall.</p>",
  fly(s,X){const o=X.o,k=X.k;P.ball(s);
    if(X.ph==="start"){s.ctl.thr=0.75;P.bank(s,o.bank*Math.min(1,X.pt/5));P.alt(s,k,8500,2+o.bank/12);if(X.pt>12)X.go("slow");}
    else if(X.ph==="slow"){s.ctl.thr=0;P.bank(s,o.bank);P.alt(s,k,8500,3+o.bank/10);}
    else if(X.ph==="break"){if(recover(s,X))X.done=true;}},
  tick(s,X){const m=X.m,o=s.out;if(X.ph==="start"&&X.pt>8){m.gLevel=o.g;}
    if(X.ph==="start"&&X.pt>8.5)X.say("a",X.o.bank?"Level turn at "+X.o.bank+" degrees: the g meter on the chart reads "+fmt(o.g,2)+". The wing is carrying that many times the airplane's weight.":"Wings level, one g.","Load factor in a level turn is 1 divided by the cosine of the bank angle.");
    if(X.ph==="slow"&&X.pt>2)X.say("b","Power to idle, holding the bank and the altitude. As we slow, the angle of attack rises toward the critical angle.");
    if(stallWatch(s,X,o))X.say("c","Stall at "+r0(m.ias)+" knots indicated and "+fmt(m.g,2)+" g. Unload, roll wings level, power.","An accelerated stall: the critical angle reached at a higher airspeed because of the load factor.");},
  chart:[{label:"Load factor",u:" g",lo:0,hi:2.5,d:2,get:s=>s.out.g},{label:"Indicated airspeed",u:" kt",lo:40,hi:110,get:s=>s.inst.ias},{label:"Angle of attack",u:"°",lo:-2,hi:20,d:1,get:s=>s.out.alpha,refs:[{v:16,t:"critical"}]}],
  metrics:[{k:"gLevel",label:"Load factor in the level turn",u:"g",d:2}].concat(stallMetrics),
  est(X,base){const r=D.cached(this,this.opts[1]);if(!r||r.m.cas==null||X.m.g==null)return [{label:"Theory: 1 ÷ cos(bank)",val:X.o.bank?fmt(1/Math.cos(X.o.bank*D2R),2)+" g":"1.00 g"}];
    return [{label:"Theory: 1 ÷ cos(bank)",val:fmt(1/Math.cos(X.o.bank*D2R),2)+" g"},{label:"Rule: wings-level stall ("+r0(r.m.cas)+" kt real) × √n",val:fmt(r.m.cas*Math.sqrt(X.m.g/Math.max(0.5,r.m.g||1)))+" kt"}];},
  tryIt:{brief:"<p>A steep turn to the left: 45 degrees of bank, hold 8,500 ft and about 100 knots, add power as you roll in and some back pressure, all the way around to heading 090. Watch the g meter on the chart.</p>",setup:()=>PR(8500,90,{kias:100,thr:0.8,trim:-0.02}),acs:"ACS: 45° bank ±5°, altitude ±100 ft, airspeed ±10 kt, roll out within ±10° of entry heading.",
    steps:()=>[until("Roll left to a 45 degree bank, add a little power and back pressure.",s=>s.out.bank<-38,{max:25}),
      until("Hold 45 degrees, 8,500 ft, through 360 degrees of turn.",(s,c)=>{c.h=c.h==null?s.out.hdg:c.h;c.turn=(c.turn||0)+Math.abs(hd(s.out.hdg,c.h));c.h=s.out.hdg;return c.turn>330;},{max:120,acs:T_("PA.V.A","Steep Turns",{alt:[8500,100],bankAbs:[45,5],ias:[100,10,10]},s=>Math.abs(s.out.bank)>38)}),
      until("Roll out on heading 090.",s=>Math.abs(s.out.bank)<5,{max:20,track:{hdg:[90,10]},grade:true})]},
  check:[["What is the load factor in a level 60 degree bank turn?","2 g","1.41 g","3 g","Load factor in a level coordinated turn is 1 / cos(bank): 1.15 at 30 degrees, 1.41 at 45, 2.0 at 60 (PHAK ch. 5)."],
    ["The airplane stalls at 50 knots wings level. About what is the stall speed in a level 60 degree bank?","About 71 knots","50 knots","100 knots","Stall speed rises with the square root of the load factor: 50 × √2 ≈ 71 knots."],
    ["What is an accelerated stall?","A stall at a higher than normal airspeed because the load factor is above 1 g, as in a steep turn or an abrupt pull","A stall entered with full power","A stall that happens while accelerating on the runway","Any time the wing is loaded above 1 g, it reaches the critical angle of attack at a higher airspeed. Abrupt or steep maneuvers can stall the wing at speeds well above the published stall speed (AFH ch. 5)."]]});

D.add({id:"skidstall",area:"aero",title:"The skidding base-to-final stall",q:"Why is a skidding turn at low speed the classic stall-spin trap?",
  topics:["spin","stall","leftturn"],acs:["PA.VII.D.K1","PA.VII.D.K2","PA.VII.D.K3"],task:"PA.VII.D",refs:PHAK+" ch. 5 (spins); "+AFH+" ch. 5 (stalls and spins)",vary:"how the turn is flown",maxT:70,span:40,optIn:true,
  optInText:"This entry rolls the airplane over the top into an incipient spin. Fly it here only if you want to; in a real airplane, practice spin entries only with a qualified instructor, in an approved airplane, at a safe altitude.",
  opts:[{id:"skid",label:"Skidding: too much left rudder, opposite aileron",mode:"skid"},{id:"coord",label:"Coordinated, too slow",mode:"coord"},{id:"slip",label:"Slipping: right rudder, left aileron",mode:"slip"}],
  setup:o=>PR(10500,90,{kias:72,thr:0,flapIdx:1,trim:0.5}),
  brief:"<p>About 4,000 ft above the ground, the instructor sets up what happens on a base-to-final turn that overshoots: power back, a shallow left bank, too much left rudder to hurry the nose around, right aileron to stop the bank from steepening, and back pressure to keep the nose up. The inside (left) wing flies at a higher angle of attack and slower, so it stalls first and the airplane rolls over the top to the left: an incipient spin. Then the recovery: power idle, ailerons neutral, opposite rudder, forward elevator. Compare the same slowdown coordinated, or slipping.</p>",
  fly(s,X){const o=X.o,k=X.k;s.ctl.thr=X.ph==="climb"?1:0;
    if(X.ph==="start"){P.bank(s,-20*Math.min(1,X.pt/4));P.ball(s);P.alt(s,k,10500,3);if(X.pt>6){X.go("turn");k.pt=s.out.pitch;}}
    else if(X.ph==="turn"){if(o.mode==="skid"){s.ctl.rud=clamp(-X.pt*0.2,-0.7,0);P.bank(s,-20);}else if(o.mode==="slip"){s.ctl.rud=clamp(X.pt*0.15,0,0.5);P.bank(s,-20);}else{P.bank(s,-20);P.ball(s);}
      k.pt+=0.4/30;P.pitch(s,k,Math.min(k.pt,22));}
    else if(X.ph==="break"){if(k.hold==null)k.hold={a:s.ctl.ail,r:s.ctl.rud};s.ctl.ail=k.hold.a;s.ctl.rud=k.hold.r;s.ctl.elev=1;if(X.pt>1.5)X.go("pare");}   /* the pilot freezes on the controls for a moment */
    else if(X.ph==="pare"){s.ctl.ail=0;const r=s.w[2]*R2D;s.ctl.rud=Math.abs(r)>6?(r<0?1:-1):0;s.ctl.elev=-0.4;if(s.out.alpha<11&&Math.abs(r)<8&&X.pt>1){X.go("level");k.pi=0;s.__dr=0;}}
    else if(X.ph==="level"){const ob=s.out;s.ctl.rud=0;P.ball(s,0.08);P.bank(s,0);if(ob.stalled>0.05||ob.alpha>12){s.ctl.elev=-0.3;k.pi=0;}else P.pitch(s,k,Math.abs(ob.bank)>30?ob.pitch:clamp(ob.pitch+4,-40,2));if(Math.abs(ob.bank)<10&&ob.pitch>-3)X.go("climb");}
    else if(X.ph==="climb"){P.bank(s,0);P.ball(s);P.spd(s,k,74,7);if(X.pt>8)X.done=true;}},
  tick(s,X){const m=X.m,o=s.out;if(X.ph==="turn"&&o.stalled>0.3&&m.bank0==null){m.bank0=o.bank;m.ias=s.inst.ias;m.beta=o.beta;m.alt0=s.inst.alt;X.go("break");
      X.say("st",X.o.mode==="skid"?"There it goes: the left wing stalls first and we roll over the top. This is how a skidding turn becomes a spin.":X.o.mode==="slip"?"Stalled in the slip: the airplane tends to roll back toward wings level instead.":"Coordinated stall: the nose drops, the wings stay close to where they were.");}
    if(m.alt0!=null){m.minAlt=Math.min(m.minAlt==null?1e9:m.minAlt,s.inst.alt);m.lost=m.alt0-m.minAlt;m.maxBank=Math.min(m.maxBank==null?0:m.maxBank,o.bank);m.roll=Math.abs(m.maxBank)-Math.abs(m.bank0);m.yaw=Math.max(m.yaw||0,Math.abs(s.w[2]*R2D));m.pmin=Math.min(m.pmin==null?0:m.pmin,o.pitch);}
    if(X.ph==="turn"&&X.pt>1)X.say("a",X.o.mode==="skid"?"Overshooting final, so I'm pushing left rudder to hurry the turn and holding right aileron so the bank doesn't steepen. Look at the ball: it's out to the right. That's a skid.":X.o.mode==="slip"?"Same turn, but this time right rudder and left aileron: a slip. The ball is out to the left.":"Same turn, coordinated, ball centered, slowing down.","Crossed controls with the inside wing slower and at a higher angle of attack.");
    if(X.ph==="pare")X.say("p","Recovery: power idle, ailerons neutral, full opposite rudder against the yaw, then forward elevator to break the stall.","PARE: Power, Ailerons, Rudder, Elevator.");
    if(X.ph==="climb")X.say("c","Recovered. We lost "+fmt(Math.round(m.lost/10)*10)+" feet. On base to final you'd be 400 to 600 feet above the ground.");},
  chart:[{label:"Bank (left −)",u:"°",lo:-140,hi:30,get:s=>s.out.bank},{label:"Yaw rate (right +)",u:"°/s",lo:-40,hi:20,get:s=>s.w[2]*R2D},{label:"Ball (right +)",u:" widths",lo:-2.4,hi:2.4,d:1,get:s=>D.ballW(s.out.ball)}],
  metrics:[{k:"ias",label:"Airspeed at the stall",u:"kt"},{k:"beta",label:"Sideslip at the stall (skid +)",u:"°",d:1},{k:"bank0",label:"Bank at the stall",u:"°"},{k:"roll",label:"Further roll after the break",u:"°"},{k:"pmin",label:"Lowest pitch",u:"°"},{k:"lost",label:"Altitude lost",u:"ft",f:v=>fmt(Math.round(v/10)*10)+" ft"}],
  cardNote:"Spin behavior in this simulator is an approximation. Use it for awareness, not technique.",
  tryIt:{brief:"<p>Fly the trap yourself at a safe altitude: left turn, 20 degrees of bank, idle, left rudder with right aileron, and keep raising the nose. At the break: power idle, ailerons neutral, opposite rudder, forward elevator, then roll level and climb.</p>",setup:()=>PR(10500,90,{kias:72,thr:0,flapIdx:1,trim:0.5}),
    steps:()=>[until("Left bank 20 degrees at idle. Add left rudder, hold the bank with right aileron, keep raising the nose.",s=>s.out.stalled>0.3,{max:60}),
      until("Recover: power idle, ailerons neutral, opposite rudder, forward elevator.",(s,c)=>s.out.alpha<11&&Math.abs(s.w[2])<0.15&&c.time>1,{max:15,grade:true,score:c=>c.done&&c.time<6?1:c.done?0.7:0}),
      until("Roll wings level, ease out of the dive, full power, climb at Vy.",s=>Math.abs(s.out.bank)<10&&s.out.vs>0,{max:30,grade:true,score:c=>c.done?1:0.3})]},
  check:[["In a skidding turn to the left at low speed, which wing stalls first?","The inside (left) wing, so the airplane rolls further left, over the top","The outside (right) wing, so it rolls back to level","Both at once"," In a skid the inside wing is slower and at a higher angle of attack, and the opposite aileron raises its angle further. It stalls first and the airplane rolls into the turn: the start of a spin (AFH ch. 5)."],
    ["What is the general spin recovery sequence for most light trainers?","Power idle, ailerons neutral, full opposite rudder, then elevator forward to break the stall","Full power, full back elevator","Aileron against the roll","PARE: Power to idle, Ailerons neutral, Rudder opposite the rotation, Elevator forward. Always follow the airplane's POH (AFH ch. 5)."],
    ["How do you avoid the base-to-final stall-spin?","Plan the pattern so the turn needs only a normal bank, keep it coordinated, and go around rather than tighten the turn with rudder","Use rudder to tighten the turn","Slow down to tighten the turn","Overshooting final tempts pilots to tighten the turn with rudder while holding the bank back with aileron. Low and slow, that skid can stall and spin with no altitude to recover. Go around instead."]]});

D.add({id:"groundeffect",area:"aero",title:"Ground effect: the float and the early liftoff",q:"Why does a fast airplane float down the runway, and why can it lift off before it can climb?",
  topics:["groundeffect","landperf","takeoff"],acs:["PA.IV.C.K4","PA.I.F.K3"],task:"PA.IV.B",refs:PHAK+" ch. 5 (ground effect); "+AFH+" ch. 6 and ch. 9",vary:"approach speed, or an early liftoff",maxT:110,frame:"threshold",marks:{kind:"runway",len:2500,step:500},
  opts:[{id:"65",label:"Flare at 65 kt (on speed)",v:65},{id:"75",label:"Flare at 75 kt (10 fast)",v:75},{id:"to",label:"Takeoff: lifted off too early",to:true}],
  setup:o=>o.to?H().onRunway("KAPA","35L",{tempC:10,weight:2400,flapIdx:1}):H().onFinal("KAPA","35L",0.6,{kias:o.v,flapIdx:3,thr:0.3,tempC:10,weight:2400}),
  brief:"<p>Within about one wingspan of the ground, the ground squeezes the wingtip vortices and the downwash: the wing makes more lift and much less induced drag at the same angle of attack. On landing that means an airplane that arrives fast floats a long way before it settles. On takeoff it means an airplane can lift off at a speed too low to climb once it leaves ground effect. Watch the ground effect trace on the chart and the markers every 500 ft from the threshold.</p>",
  fly(s,X){const o=X.o,k=X.k,ob=s.out;
    if(o.to){s.ctl.thr=1;s.ctl.flapIdx=1;if(s.wow&&!k.air){P.ground(s,X);if(s.inst.ias>=41)k.rot=1;if(k.rot)P.pitch(s,k,13);else s.ctl.elev=0;return;}
      k.air=1;if(X.ph==="start")X.go("ge");P.bank(s,0);P.ball(s);
      if(X.ph==="ge"){P.pitch(s,k,clamp(13-X.pt*0.4,9,13));if(X.pt>6)X.go("accel");}
      else if(X.ph==="accel"){P.pitch(s,k,ob.agl<8?3:2);if(s.inst.ias>66)X.go("climb");}
      else{P.spd(s,k,74,8);if(ob.agl>200)X.done=true;}return;}
    const along=X.along(s),aim=305;
    if(!s.wow&&!k.td){if(ob.agl>18){const want=X.rw.e+Math.tan(3*D2R)*Math.max(0,aim-along)+s.gz;const err=(s.pos[1]-want)/FT;P.bank(s,clamp(-X.cross(s)*0.03-s.vel[0]*0,-12,12));P.ball(s);P.spd(s,k,o.v,0);s.ctl.thr=clamp(0.3-err*0.004-ob.vs*0.0001,0,1);}
      else{s.ctl.thr=0;const vsT=ob.agl>3?-(ob.agl*5+50):-(ob.agl-1)*40;k.fp=k.fp==null?ob.pitch:k.fp+clamp((ob.vs-vsT)*-0.003,-0.3,0.3);k.fp=clamp(k.fp,-2,10);P.pitch(s,k,k.fp);P.bank(s,clamp(-X.cross(s)*0.05,-5,5));s.ctl.rud=clamp(hd(X.h0,ob.hdgT)*0.12,-1,1);}}
    else{k.td=1;s.ctl.thr=0;s.ctl.brake=ob.gs<50?0.6:0;s.ctl.elev=0.2;P.ground(s,X);if(ob.gs<12)X.done=true;}},
  tick(s,X){const m=X.m,k=X.k,o=s.out;const ge=D.ge(s);
    if(X.o.to){if(!s.wow&&m.liftIas==null&&X.t>2){m.liftIas=s.inst.ias;m.liftA=X.along(s);m.gr=m.liftA/FT;k.tl=X.t;if(X.live)D.event3D(X,"liftoff",m.liftA,"live");X.say("l","Off the ground at "+r0(m.liftIas)+" knots: far too slow. It's flying only because ground effect is helping.");}
      if(m.liftIas!=null){const ta=X.t-k.tl;if(ta<6){m.h6=Math.max(m.h6||0,o.agl);m.minIas=Math.min(m.minIas||999,s.inst.ias);}if(ta>4)X.say("g","Try to climb and it won't: above about a wingspan the extra lift fades and the drag comes back. I'll lower the nose and accelerate in ground effect first.","The right technique: let it accelerate to Vx or Vy in ground effect, then climb.");
        if(m.d50==null&&o.agl>50){m.d50=X.along(s)/FT;}}
      if(X.t>1)X.say("r","Full power and I'm pulling the nose up early, at about 40 knots.");return;}
    if(!s.wow&&o.agl<10&&k.f10==null){k.f10={a:X.along(s),t:X.t};X.say("f","Ten feet: ground effect is adding about "+r0((ge.cl-1)*100)+" percent lift and cutting the induced drag. Power is idle; I'm holding it off.");}
    if(s.wow&&k.f10&&m.float==null&&X.t>3){const a=X.along(s);m.float=(a-k.f10.a)/FT;m.ftime=X.t-k.f10.t;m.td=a/FT;m.tdIas=s.inst.ias;if(X.live)D.event3D(X,"touchdown",a,"live");
      X.say("t","Touchdown "+fmt(m.td)+" feet past the threshold after floating "+fmt(m.float)+" feet in ground effect.",X.o.v>68?"Every extra knot has to be bled off before it will land.":"On speed: a short float.");}
    if(X.t>2)X.say("a","On final at "+X.o.v+" knots, aiming for the 1,000 ft markers.");},
  chart:[{label:"Height above the runway",u:" ft",lo:0,hi:60,get:s=>Math.max(0,s.out.agl)},{label:"Indicated airspeed",u:" kt",lo:30,hi:90,get:s=>s.inst.ias},{label:"Ground effect: extra lift",u:"%",lo:0,hi:22,get:s=>(D.ge(s).cl-1)*100}],
  metrics:[{k:"float",label:"Float from 10 ft to touchdown",u:"ft",show:(X,b)=>!X.o.to||(b&&!b.o.to)},{k:"ftime",label:"Time floating",u:"s",d:1,show:(X,b)=>!X.o.to||(b&&!b.o.to)},{k:"td",label:"Touchdown past the threshold",u:"ft",show:(X,b)=>!X.o.to||(b&&!b.o.to)},{k:"tdIas",label:"Airspeed at touchdown",u:"kt",show:(X,b)=>!X.o.to||(b&&!b.o.to)},
    {k:"liftIas",label:"Liftoff airspeed",u:"kt",show:X=>X.o.to},{k:"h6",label:"Highest in the first 6 s",u:"ft",show:X=>X.o.to},{k:"minIas",label:"Lowest airspeed after liftoff",u:"kt",show:X=>X.o.to},{k:"d50",label:"Distance to 50 ft",u:"ft",show:X=>X.o.to}],
  live(X){const s=GS.sim._sim();if(!s)return "";const g=D.ge(s);return "Ground effect now: lift +"+r0((g.cl-1)*100)+"%, induced drag −"+r0((1-g.cd)*100)+"% (JSBSim c172p tables).";},
  baseEvents:b=>b.m.td!=null?[{key:"touchdown",along:b.m.td*FT}]:b.m.liftA!=null?[{key:"liftoff",along:b.m.liftA}]:[],
  tryIt:{brief:"<p>Land on Centennial 35L from a short final at 65 knots, flaps 30. Power to idle over the threshold, then hold it off a foot or two above the runway and let it settle. ACS: touch down within 400 ft beyond the aim point.</p>",setup:()=>H().onFinal("KAPA","35L",1,{kias:68,flapIdx:3,thr:0.3,tempC:10,weight:2400}),acs:"ACS: touch down within 400 ft beyond the aim point, aligned, no drift.",
    steps:()=>[until("Fly the glidepath at 65 knots. Idle over the threshold, then flare and hold it off.",s=>s.wow&&s.out.gs<25,{max:150,landing:true,track:{ias:[65,10,5]},grade:true})]},
  check:[["What does ground effect do to the wing?","It reduces induced drag and increases lift at a given angle of attack, within about a wingspan of the ground","It increases induced drag near the ground","It makes the airplane stall at a higher speed","The ground interrupts the wingtip vortices and the downwash, so the wing makes the same lift at a lower angle of attack with less induced drag (PHAK ch. 5)."],
    ["Arriving 10 knots fast over the threshold usually means:","A long float in ground effect and a touchdown well past the aim point","A shorter landing","No change if the power is at idle","With the induced drag reduced, the extra speed bleeds off slowly. The airplane floats until it slows to touchdown speed, using up runway (AFH ch. 9)."],
    ["Your airplane lifts off early in ground effect and won't climb. What should you do?","Lower the nose slightly and accelerate in ground effect to Vx or Vy, then climb","Pull back harder to climb out of ground effect","Raise the flaps right away","Climbing out of ground effect too slow can make the airplane settle back. Accelerating in ground effect first is the technique (AFH ch. 6)."]]});

/* =================================================================== PERFORMANCE */
D.add({id:"densalt",area:"perf",title:"Density altitude: Centennial versus Leadville on a hot day",q:"How much runway and climb do you lose when the air is thin?",
  topics:["da","takeoff","climbperf","perfatmos"],acs:["PA.I.F.K2a","PA.I.F.K1"],task:"PA.I.F",refs:PHAK+" ch. 4 and ch. 11 (density altitude, takeoff performance)",vary:"field and temperature",maxT:220,marks:{kind:"runway",len:3500,step:500},ghostSide:18,top:500,
  opts:[{id:"apa",label:"Centennial 35L, standard day (3°C)",ap:"KAPA",rw:"35L",t:3},{id:"apahot",label:"Centennial 35L, 35°C",ap:"KAPA",rw:"35L",t:35},{id:"lxv",label:"Leadville 16, 25°C",ap:"KLXV",rw:"16",t:25}],
  setup:o=>H().onRunway(o.ap,o.rw,{tempC:o.t,weight:2400,altimeter:29.92}),
  brief:"<p>Thin air hurts three ways at once: the engine makes less power, the propeller bites less air, and the wing needs a higher true airspeed for the same indicated airspeed, so the ground speed at liftoff is higher. The instructor leans for best power and takes off from Centennial on a standard day at 2,400 lb. Compare repeats it at Centennial on a hot day and at Leadville (9,927 ft) at 25°C, with the first run flying beside you as a ghost.</p>",
  fly(s,X){toFly(s,X);},tick(s,X,dt){toTick(s,X,dt);toNarr(s,X,X.o.ap==="KLXV"?" That's what 13,000 ft of density altitude does.":"");},
  chart:toChart,metrics:toMetrics,
  est(X,base){if(!base||base.m.gr==null||X.m.da==null||base.m.da==null)return [];const k=Math.pow(sig(base.m.da)/sig(X.m.da),2);return [{label:"Estimate: first ground roll × (σ first ÷ σ now)², a textbook approximation",val:fmt(base.m.gr*k)+" ft"}];},
  baseEvents:b=>b.m.grA!=null?[{key:"liftoff "+fmt(b.m.gr)+" ft",along:b.m.grA}]:[],
  tryIt:{brief:"<p>Leadville runway 16 at 25°C, 2,400 lb. Lean for best power before takeoff (<kbd>N</kbd> leaner, <kbd>M</kbd> richer: lean until the RPM peaks at full throttle, brakes on), then take off and climb at Vy, 74 knots. It will be slow.</p>",setup:()=>H().onRunway("KLXV","16",{tempC:25,weight:2400}),acs:"ACS: climb at Vy +10/−5 kt.",
    steps:()=>[until("Brakes on, full throttle, lean the mixture to peak RPM.",(s,c)=>{s.ctl.brake=1;return Math.abs(s.ctl.mix-s.mixOpt)<0.07&&s.ctl.thr>0.95;},{max:90,grade:true,score:c=>c.done?1:0.4}),
      until("Release the brakes and take off. Rotate at 55 knots.",(s,c)=>{if(c.time<0.2)s.ctl.brake=0;return !s.wow&&s.out.agl>50;},{max:120,track:{cl:[0,8]},grade:true}),
      until("Climb at Vy, 74 knots, to 400 ft above the field.",s=>s.out.agl>400,{max:240,acs:T_("PA.IV.A","Normal Takeoff and Climb",{ias:[74,10,5]},s=>s.out.agl>80)})]},
  check:[["Which day gives the longest takeoff roll at the same airport?","Hot, high pressure altitude (low altimeter setting), humid","Cold, high pressure","Cool and dry","High temperature, low pressure and humidity all lower the air density, raising the density altitude. Performance follows density altitude (PHAK ch. 4 and 11)."],
    ["At a high density altitude, the indicated airspeed at liftoff is the same as at sea level. What is different?","The true airspeed and ground speed at liftoff are higher, so the roll is longer","The indicated rotation speed must be increased","Nothing; the runway needed is the same","The wing responds to indicated (dynamic pressure) airspeed. In thin air that means a higher true airspeed, reached with less power: a longer roll and a flatter climb."],
    ["Why lean the mixture for takeoff at a high-altitude airport (where the POH allows)?","Full rich is too rich in thin air and costs power; leaning to best power restores it","Leaning cools the engine","It reduces the stall speed","The carburetor meters fuel by volume of air. In thin air full rich sends too much fuel for the air mass, so power drops. Many POHs call for leaning for best power above about 3,000 ft density altitude (PHAK ch. 7 and 11)."]]});

D.add({id:"weight",area:"perf",title:"Weight: light versus gross",q:"What does weight do to the takeoff, the climb and the stall speed?",
  topics:["wbeffects","takeoff","climbperf","stall"],acs:["PA.I.F.K2e","PA.I.F.K1"],task:"PA.I.F",refs:PHAK+" ch. 10 and 11",vary:"weight",maxT:200,marks:{kind:"runway",len:2500,step:500},ghostSide:18,top:500,
  opts:[{id:"2550",label:"2,550 lb (maximum gross)",w:2550},{id:"1900",label:"1,900 lb (pilot only, little fuel)",w:1900},{id:"2200",label:"2,200 lb",w:2200}],
  setup:o=>H().onRunway("KAPA","35L",{tempC:3,weight:o.w}),
  brief:"<p>A heavier airplane needs more lift, so it needs more speed to fly and more distance to reach it, with the same engine. It climbs slower because more of the power goes into just staying up, and it stalls at a higher speed. The instructor takes off from Centennial at maximum gross weight; Compare repeats it light. The stall speed comes from a separate run at altitude.</p>",
  fly(s,X){toFly(s,X);},tick(s,X,dt){toTick(s,X,dt);toNarr(s,X);if(X.done&&X.m.vs==null){const a=D.byId("aoa");if(a){const r=D.cached(a,{id:"w"+X.o.w,w:X.o.w,bank:0});X.m.vs=r.m.ias;}}},
  chart:toChart,metrics:toMetrics.slice(1).concat([{k:"vs",label:"Stall speed, wings level (separate run)",u:"kt"}]),
  est(X,base){if(!base||base.m.gr==null)return [];const r=X.o.w/base.o.w;return [{label:"Estimate, same rotation speed (55 kt) both runs: first roll × (W now ÷ W first)",val:fmt(base.m.gr*r)+" ft"},{label:"Estimate if liftoff speed also scaled with √W: × (W ratio)²",val:fmt(base.m.gr*r*r)+" ft"}];},
  baseEvents:b=>b.m.grA!=null?[{key:"liftoff "+fmt(b.m.gr)+" ft",along:b.m.grA}]:[],
  tryIt:{brief:"<p>Take off from Centennial 35L at maximum gross weight and climb at Vy. Notice how long it takes to get off and how flat the climb is.</p>",setup:()=>H().onRunway("KAPA","35L",{tempC:3,weight:2550}),acs:"ACS: climb at Vy +10/−5 kt.",
    steps:()=>[act((s,c,Ls)=>{if(s.out.da>3000)s.ctl.mix=Math.min(1,s.mixOpt+0.02);Ls.note("Your instructor leaned the mixture for best power during the run-up.");}),
      until("Full power, centerline, rotate at 55 knots.",s=>!s.wow&&s.out.agl>50,{max:90,track:{cl:[0,8]},grade:true}),
      until("Climb at Vy, 74 knots, to 500 ft above the field.",s=>s.out.agl>500,{max:200,acs:T_("PA.IV.A","Normal Takeoff and Climb",{ias:[74,10,5]},s=>s.out.agl>80)})]},
  check:[["Compared with a light airplane, the same airplane at maximum gross weight has:","A longer takeoff roll, a lower climb rate and a higher stall speed","A shorter takeoff roll","A lower stall speed","More weight needs more lift: a higher speed to lift off (reached later), less excess power to climb, and a higher stall speed (PHAK ch. 10 and 11)."],
    ["Takeoff distance grows faster than weight itself. Roughly how?","About with the square of the weight ratio, as a rule of thumb","Not at all","Exactly in proportion","The liftoff speed goes up with the square root of weight, so the kinetic energy needed grows with weight, while the acceleration falls. Together that is roughly the square. Use the POH charts for real numbers."],
    ["Why is flying over maximum gross weight dangerous even if the airplane gets off the ground?","Performance and structural margins are reduced: slower climb, higher stall speed, and a structure loaded beyond what it was certified for","It's only a paperwork issue","It makes the airplane faster","An overweight airplane climbs poorly, stalls faster, and every load factor puts more stress on the structure than it was designed and tested for."]]});

D.add({id:"wind",area:"perf",title:"Wind: headwind, tailwind and crosswind drift",q:"How does the wind change the takeoff, and where does an uncorrected crosswind take you?",
  topics:["xwind","takeoff","wind"],acs:["PA.I.F.K1","PA.IV.A.R2a"],task:"PA.IV.C",refs:PHAK+" ch. 11; "+AFH+" ch. 6 and ch. 7",vary:"wind",maxT:200,marks:{kind:"runway",len:2500,step:500},ghostSide:18,top:500,
  opts:[{id:"calm",label:"Calm",rel:0,wk:0},{id:"hw",label:"Headwind, 15 kt reported",rel:0,wk:15},{id:"tw",label:"Tailwind, 15 kt reported",rel:180,wk:15},{id:"xw",label:"Crosswind from the right, 15 kt, no correction",rel:90,wk:15}],
  setup:o=>{const s0=H().onRunway("KAPA","35L",{tempC:3,weight:2400});return Object.assign(s0,{windFrom:(s0.hdgT+o.rel+360)%360,windKt:o.wk,gustKt:0});},
  brief:"<p>The airplane lifts off at the same indicated airspeed whatever the wind. A headwind gives you part of that speed for free: lower ground speed at liftoff, shorter roll. A tailwind takes it away. In a crosswind with no correction, the airplane drifts with the air once it lifts off. The instructor flies calm first; Compare adds the wind. The wind in this sim weakens near the ground, so the card shows the component the airplane actually had at liftoff.</p>",
  fly(s,X){toFly(s,X,0,{hold:true});},
  tick(s,X,dt){toTick(s,X,dt);toNarr(s,X);const m=X.m;if(X.o.rel===90&&m.grA!=null&&hAbove(s,X)>300)X.say("x","No crab: the nose points straight down the runway heading, and we're sliding off the extended centerline to the left, "+fmt(Math.abs(Math.round(m.drift/10)*10))+" feet so far.","Correct with a crab into the wind once airborne.");},
  chart:[{label:"Ground speed",u:" kt",lo:0,hi:90,get:s=>s.out.gs},{label:"Indicated airspeed",u:" kt",lo:0,hi:90,get:s=>s.inst.ias},{label:"Off the centerline (right +)",u:" ft",lo:-600,hi:200,get:(s,X)=>X.cross(s)/FT}],
  metrics:[{k:"head",label:"Headwind at liftoff (tailwind −)",u:"kt",d:1},{k:"xw",label:"Crosswind at liftoff (from right +)",u:"kt",d:1},{k:"gr",label:"Ground roll",u:"ft"},{k:"gsLift",label:"Ground speed at liftoff",u:"kt"},{k:"d50",label:"Distance to 50 ft",u:"ft"},{k:"drift",label:"Off the centerline at 500 ft",u:"ft",f:v=>fmt(Math.round(v/10)*10)+" ft"}],
  est(X,base){if(!base||base.m.gr==null||X.m.head==null)return [];const h=X.m.head;const f=h>=0?1-0.1*h/9:1+0.1*(-h)/2;
    return [{label:"172R POH note: −10% per 9 kt headwind, +10% per 2 kt tailwind (a similar airplane)",val:fmt(base.m.gr*f)+" ft"}];},
  cardNote:"Reported wind is the wind aloft; this simulator's wind weakens to about half at the surface.",
  baseEvents:b=>b.m.grA!=null?[{key:"liftoff "+fmt(b.m.gr)+" ft",along:b.m.grA}]:[],
  tryIt:{brief:"<p>Crosswind takeoff from Centennial 35L, wind from the right at 15 knots. Aileron into the wind on the roll, then once airborne crab into the wind to climb out on the extended centerline.</p>",setup:()=>{const s0=H().onRunway("KAPA","35L",{tempC:3,weight:2400});return Object.assign(s0,{windFrom:(s0.hdgT+90)%360,windKt:15});},acs:"Course target: stay within 120 ft of the extended centerline.",
    steps:()=>[act((s,c,Ls)=>{if(s.out.da>3000)s.ctl.mix=Math.min(1,s.mixOpt+0.02);}),
      until("Full power, aileron into the wind (right), centerline with rudder, rotate at 55 knots.",s=>!s.wow&&s.out.agl>50,{max:90,track:{cl:[0,8]},grade:true}),
      until("Climb at Vy with a crab into the wind: stay on the extended centerline to 600 ft.",s=>s.out.agl>600,{max:150,track:{cl:[0,37],ias:[74,10,5]},grade:true})]},
  check:[["The POH ground roll is 1,000 ft in calm wind. With a 9 knot headwind it will be about:","900 ft","1,000 ft","1,100 ft","Many 172 POHs note: decrease distances 10% for each 9 knots of headwind. A headwind lowers the ground speed needed to reach liftoff airspeed (PHAK ch. 11)."],
    ["Why does a small tailwind lengthen the takeoff so much?","The airplane must reach liftoff airspeed plus the tailwind in ground speed, and the distance grows with the square of that speed","Tailwinds reduce engine power","The airspeed indicator reads low in a tailwind","Distance to accelerate grows with the square of the ground speed reached. A 172 POH note adds 10% for every 2 knots of tailwind (PHAK ch. 11)."],
    ["After liftoff in a crosswind, what keeps you on the extended centerline?","A crab: turn the nose into the wind enough to stop the drift","Holding runway heading","Keeping the ailerons into the wind with wings level","Once airborne the airplane moves with the air mass. Heading into the wind by the wind correction angle cancels the drift (AFH ch. 6 and 7)."]]});

D.add({id:"glide",area:"perf",title:"Best glide speed",q:"Why does flying faster or slower than best glide cost you distance?",
  topics:["glideperf","glide","drag","engfailcruise"],acs:["PA.IX.B.K2a","PA.IX.B.K2c","PA.I.F.K3"],task:"PA.IX.B",refs:AFH+" ch. 18 (emergency procedures); "+PHAK+" ch. 5",vary:"airspeed",maxT:160,marks:{kind:"rings"},span:90,
  opts:[{id:"68",label:"68 kt, the 172 book best glide",v:68},{id:"90",label:"90 kt, too fast",v:90},{id:"55",label:"55 kt, too slow",v:55}],
  setup:o=>PR(9000,90,{kias:o.v,thr:0,trim:0.1,engineOut:true}),
  init(s){s.eng.running=false;s.eng.why="engine failure";s.ctl.thr=0;},
  brief:"<p>With the engine out, the airplane trades height for distance. At best glide speed the drag is lowest (the lift-to-drag ratio is highest), so each foot of altitude buys the most distance. Faster, parasite drag grows; slower, induced drag grows. The instructor glides at 68 knots, the book best glide for the 172, measures the glide ratio over 1,000 ft, and draws the ring on the ground you could reach from where the glide started (flat ground, still air). Compare it too fast and too slow.</p>",
  fly(s,X){const k=X.k;if(!s.eng.running)s.ctl.thr=0;P.spd(s,k,X.o.v,X.o.v>80?-6:X.o.v<60?3:-1);P.bank(s,0);P.ball(s);},
  tick(s,X){const m=X.m,k=X.k;if(X.t>12&&!k.p0){k.p0={x:s.pos[0],z:s.pos[2],y:s.pos[1],t:X.t,agl:s.out.agl};X.say("a","Gliding at "+X.o.v+" knots, trimmed. Now I measure: distance over the ground for every foot we lose.");}
    if(k.p0){const lost=(k.p0.y-s.pos[1])/FT,dist=Math.hypot(s.pos[0]-k.p0.x,s.pos[2]-k.p0.z)/FT;if(lost>150){m.ratio=dist/lost;m.sink=lost/((X.t-k.p0.t)/60);m.nm1000=m.ratio*1000/6076;m.reach=m.ratio*k.p0.agl/6076;m.ias=s.inst.ias;
        if(X.live){D.ring3D("now",k.p0.x,k.p0.z,m.ratio*k.p0.agl*FT,0x3fd2ff);if(X.base&&X.base.m.ratio)D.ring3D("base",k.p0.x,k.p0.z,X.base.m.ratio*k.p0.agl*FT,0xf2c21b);}}
      if(lost>=1000&&!X.done){X.done=true;X.say("b","Measured: "+fmt(m.ratio,1)+" to 1, about "+fmt(m.nm1000,2)+" nautical miles per thousand feet. The ring shows where that glide would end from "+fmt(Math.round(k.p0.agl/100)*100)+" ft above the ground.");if(X.live){s.eng.running=true;s.eng.why=null;s.ctl.thr=0.7;}}}},
  chart:[{label:"Indicated airspeed",u:" kt",lo:40,hi:100,get:s=>s.inst.ias},{label:"Sink rate",u:" fpm",lo:0,hi:1500,get:s=>-s.out.vs},{label:"Glide ratio so far",u:":1",lo:5,hi:11,d:1,get:(s,X)=>X.m.ratio}],
  metrics:[{k:"ias",label:"Airspeed flown",u:"kt"},{k:"ratio",label:"Glide ratio",f:v=>fmt(v,1)+" : 1"},{k:"sink",label:"Sink rate",u:"fpm",f:v=>fmt(Math.round(v/10)*10)+" fpm"},{k:"nm1000",label:"Distance per 1,000 ft",u:"NM",d:2},{k:"reach",label:"Reach from the start height (flat, still air)",u:"NM",d:1}],
  cardNote:"In this simulator's drag model the best ratio is near 68 to 70 kt and the curve is flatter on the fast side than in many POHs. Rings: blue this run, yellow the first run.",
  tryIt:{brief:"<p>The engine has failed at 9,000 ft. Pitch for best glide, 68 knots, trim, and hold it for a minute. ACS: best glide speed ±10 knots.</p>",setup:()=>PR(9000,90,{kias:95,thr:0,trim:-0.02,engineOut:true}),acs:"ACS: best glide airspeed ±10 kt.",
    steps:()=>[act(s=>{s.eng.running=false;s.eng.why="engine failure";s.ctl.thr=0;}),
      until("Engine failure. Pitch for 68 knots and trim.",s=>Math.abs(s.inst.ias-68)<6,{max:40}),
      until("Hold best glide for 60 seconds.",(s,c)=>c.time>60,{max:70,acs:T_("PA.IX.B","Emergency Approach and Landing (Simulated)",{ias:[68,10,10]})}),
      act((s,c,Ls)=>{s.eng.running=true;s.eng.why=null;Ls.note("Your instructor restored the engine after the glide.");})]},
  check:[["Best glide speed gives:","The greatest distance for the altitude lost, because the lift-to-drag ratio is highest","The lowest sink rate","The shortest time to the ground","At best glide the total drag is lowest relative to lift, so the airplane goes farthest per foot. Minimum sink speed, a little slower, keeps you up longest but covers less ground (AFH ch. 18)."],
    ["Pulling the nose up to stretch a glide below best glide speed will:","Shorten the glide, because induced drag rises faster than the speed falls","Always lengthen it","Have no effect","Below best glide the airplane's lift-to-drag ratio falls, so it comes down steeper. Pulling up to stretch it is a classic way to land short or stall."],
    ["The book best glide is for maximum gross weight. At a lower weight, best glide speed is:","A little lower","A little higher","Unchanged","Best glide speed scales roughly with the square root of the weight. The glide ratio itself is about the same; only the speed that gives it changes (PHAK ch. 5)."]]});

/* =================================================================== ENGINE AND SYSTEMS */
D.add({id:"carbice",area:"sys",title:"Carburetor ice and carb heat",q:"What does carb ice look like on the tachometer, and why does carb heat make it worse before it gets better?",
  topics:["carbice","enginetrouble"],acs:["PA.I.G.K1c","PA.IX.C.K1"],task:"PA.IX.C",refs:PHAK+" ch. 7 (carburetor icing, carburetor heat)",vary:"when carb heat goes on",maxT:200,span:150,
  opts:[{id:"early",label:"Carb heat at a 100 RPM drop",drop:100},{id:"late",label:"Carb heat at a 300 RPM drop",drop:300}],
  setup:o=>PR(8500,360,{kias:105,thr:0.75,carbIce:0.004,tempC:5,trim:-0.03}),
  brief:"<p>Fuel evaporating in the carburetor venturi chills the air, and in humid air ice forms in the throat, choking the engine. In a fixed-pitch propeller airplane the first sign is a slow, unexplained drop in RPM. Carb heat routes heated air in: the RPM drops a bit more at first (hot air is less dense, and melted ice goes through the engine, which may run rough), then rises as the ice clears. Ice and melt rates here are simulator values.</p>",
  fly(s,X){const k=X.k,o=X.o;cruise(s,k,8500,360);if(X.ph==="start"){s.ctl.thr=0.75;s.ctl.carbHeat=false;if(X.pt>6){X.go("ice");X.m.r0=s.out.rpm;X.m.ias0=s.inst.ias;}}
    else if(X.ph==="ice"){if(s.out.rpm<X.m.r0-o.drop){s.ctl.carbHeat=true;X.go("heat");}}
    else if(X.ph==="heat"){s.ctl.carbHeat=true;if(s.eng.ice<0.005&&X.pt>5){X.go("clear");}}
    else if(X.ph==="clear"){s.ctl.carbHeat=true;if(X.pt>10){X.go("off");s.ctl.carbHeat=false;}}
    else if(X.ph==="off"){s.ctl.carbHeat=false;if(X.pt>10)X.done=true;}},
  tick(s,X){const m=X.m,o=s.out;if(X.ph==="ice"&&X.pt>5)X.say("a","Cruise power, holding altitude. Watch the tachometer trace: the RPM is creeping down by itself. Nothing changed but the ice in the carburetor.","The first sign of carb ice in a fixed-pitch prop airplane is a drop in RPM.");
    if(X.ph==="heat"){if(m.rHeat==null){m.rHeat=o.rpm;m.drop=m.r0-o.rpm;m.tHeat=X.t;X.say("b","That's "+r0(m.drop)+" RPM gone. Carb heat on, and leave it on.");}m.dip=Math.min(m.dip||1e9,o.rpm);m.dipBy=m.rHeat-m.dip;m.iasMin=Math.min(m.iasMin||999,s.inst.ias);
      if(X.pt>3)X.say("c","See it drop further and run rough? Warm air is less dense and the melted ice is going through the engine. Hang on, don't turn it off.");}
    if(X.ph==="clear"){if(m.tClear==null)m.tClear=X.t-m.tHeat;if(X.pt>8){m.rOn=o.rpm;}X.say("d","Ice gone after about "+r0(m.tClear)+" seconds. The RPM is back up, still a little low because carb heat itself costs some power.");}
    if(X.ph==="off"&&X.pt>8){m.rOff=o.rpm;X.say("e","Carb heat off: back to "+fmt(Math.round(o.rpm/10)*10)+" RPM. In real life, if the conditions are still there, the ice will come back. Check again soon.");}},
  chart:[{label:"RPM",lo:1500,hi:2500,get:s=>s.out.rpm,refs:[{v:X=>X.m.r0,t:"start",c:"rgba(255,255,255,.5)"}]},{label:"Carburetor ice (simulator value)",u:"%",lo:0,hi:40,get:s=>s.eng.ice*100},{label:"Indicated airspeed",u:" kt",lo:60,hi:120,get:s=>s.inst.ias}],
  metrics:[{k:"r0",label:"RPM at the start",u:"rpm",f:v=>fmt(Math.round(v/10)*10)},{k:"drop",label:"RPM lost before carb heat",u:"rpm"},{k:"dipBy",label:"Further drop after carb heat on",u:"rpm"},{k:"tClear",label:"Time for the ice to clear",u:"s"},{k:"rOn",label:"RPM with carb heat on, ice clear",f:v=>fmt(Math.round(v/10)*10)},{k:"rOff",label:"RPM with carb heat off again",f:v=>fmt(Math.round(v/10)*10)},{k:"iasMin",label:"Lowest airspeed",u:"kt"}],
  tryIt:{brief:"<p>Cruise at 8,500 ft heading 360, cool and humid. Watch the tachometer. When the RPM drops for no reason, apply carb heat (<kbd>H</kbd>) and leave it on until the RPM recovers, then turn it off.</p>",setup:()=>PR(8500,360,{kias:105,thr:0.75,carbIce:0.004,tempC:5,trim:-0.03}),
    steps:()=>[hold("Cruise at 8,500 ft heading 360. Watch the tachometer.",400,{alt:[8500,150]},{stopIf:(s)=>(s.ctl.carbHeat&&s.eng.ice>0.06)||!s.eng.running,grade:false}),
      act((s,c,Ls)=>{Ls.iceAt=Math.round(s.eng.ice*100);Ls.note(s.eng.running?(s.ctl.carbHeat?"Carb heat applied with ice at "+Ls.iceAt+" percent (simulator value).":"Never applied carb heat."):"The engine quit from carburetor ice.",!s.eng.running);}),
      until("Leave carb heat on until the RPM recovers fully, then turn it off.",s=>s.eng.ice<0.02&&!s.ctl.carbHeat,{max:150,grade:true,score:c=>c.done?1:0.3})],
    grade:Ls=>Ls.iceAt!=null&&Ls.iceAt>=6&&Ls.iceAt<40},
  check:[["In an airplane with a fixed-pitch propeller, the first sign of carburetor ice is usually:","A gradual loss of RPM","An increase in oil temperature","A rise in RPM","Ice restricts the airflow through the carburetor, so power and RPM fall slowly. With a constant-speed propeller you'd see a drop in manifold pressure instead (PHAK ch. 7)."],
    ["You apply carb heat and the RPM drops further and the engine runs rough. What does that most likely mean, and what do you do?","There was ice and it's melting; leave the carb heat on until the RPM recovers","The carb heat is broken; turn it off","There's no ice; turn it off right away","Heated air is less dense, and the water from the melting ice runs through the engine. Both lower power for a while. Keep the heat on; the RPM rises as the ice clears (PHAK ch. 7)."],
    ["Carb ice can form:","With outside air temperatures well above freezing, in humid air, especially at low power","Only below freezing","Only in clouds","Fuel vaporizing and the pressure drop in the venturi can cool the air by as much as 60°F. Carb ice is most likely between about 20°F and 70°F in humid air, and possible at even warmer temperatures (PHAK ch. 7)."]]});

D.add({id:"mixture",area:"sys",title:"Mixture: leaning at altitude",q:"What happens to RPM and exhaust temperature as you lean, and where should you stop?",
  topics:["mixture","da","fourstroke"],acs:["PA.I.G.K1c"],task:"PA.I.G",refs:PHAK+" ch. 7 (mixture control, exhaust gas temperature)",vary:"mixture setting",maxT:130,span:110,
  watchOpt:{id:"sweep",label:"Leaning from full rich",sweep:true},
  opts:[{id:"rich",label:"Full rich",m:1},{id:"bp",label:"Best power (peak RPM)",m:"bp"},{id:"peak",label:"Peak EGT",m:"peak"},{id:"lean",label:"Too lean (rough)",m:"lean"}],
  setup:o=>PR(8500,90,{kias:105,thr:0.75,mix:1,trim:-0.03}),
  brief:"<p>At 8,500 ft the air is about a quarter thinner than at sea level, but the carburetor still meters fuel for sea level when the mixture is full rich. The instructor leans slowly from full rich. The RPM rises as the mixture approaches the best power ratio, peaks, then falls; the exhaust gas temperature (EGT) peaks a little leaner than that. Much leaner, the engine runs rough and loses power. Then back to peak RPM. The EGT here is a simulator curve with a realistic shape, not engine data.</p>",
  fly(s,X){const k=X.k,o=X.o;cruise(s,k,8500,90);s.ctl.thr=0.75;const mo=s.mixOpt||1;
    if(!o.sweep){const t=o.m==="bp"?mo:o.m==="peak"?mo-0.07:o.m==="lean"?mo-0.22:1;s.ctl.mix+=clamp(t-s.ctl.mix,-0.02,0.02);if(X.t>45)X.done=true;return;}
    if(X.ph==="start"){s.ctl.mix=1;if(X.pt>8){X.go("lean");}}
    else if(X.ph==="lean"){s.ctl.mix=Math.max(0.3,s.ctl.mix-0.012/30);if(s.ctl.mix<mo-0.21)X.go("rough");}
    else if(X.ph==="rough"){if(X.pt>3)X.go("rich");}
    else if(X.ph==="rich"){s.ctl.mix=Math.min(1,s.ctl.mix+0.02/30);if(s.ctl.mix>=mo){X.go("hold");}}
    else if(X.ph==="hold"){s.ctl.mix=mo;if(X.pt>10)X.done=true;}},
  tick(s,X){const m=X.m,o=s.out,egt=D.egt(s);X.egt=egt;
    if(!X.o.sweep){if(X.t>20){const k=X.k;k.n=(k.n||0)+1;const a=(v,key)=>{k[key]=(k[key]||0)+v;return k[key]/k.n;};m.rpm=a(o.rpm,"r");m.egt=a(egt||0,"e");m.tas=a(o.tas,"t");m.gph=a(s.gph,"g");m.rough=s.eng.rough>0?"rough":"smooth";}return;}
    if(X.ph==="start"&&X.pt>7){m.rRich=o.rpm;m.eRich=egt;m.gRich=s.gph;m.tRich=o.tas;}
    if(X.ph==="lean"){if(o.rpm>(m.rPeak||0)){m.rPeak=o.rpm;m.mPeak=s.ctl.mix;m.eAtPeakRpm=egt;}if(egt>(m.ePeak||0)){m.ePeak=egt;}m.gain=m.rPeak-m.rRich;
      if(X.pt>3)X.say("a","Leaning slowly. The RPM is coming up: at full rich up here there was more fuel than the air could burn.","Too rich wastes fuel and power at altitude.");
      if(o.rpm<m.rPeak-25&&X.pt>10)X.say("b","Past the peak: the RPM is falling again. EGT kept rising a little after the RPM peaked.");}
    if(X.ph==="rough")X.say("c","Too lean: rough running and power loss. Further and the engine would quit.","Lean too far and the mixture won't burn properly.");
    if(X.ph==="hold"){m.rBp=o.rpm;m.eBp=egt;m.gBp=s.gph;m.tBp=o.tas;m.below=m.ePeak-egt;X.say("d","Back to peak RPM: best power. That's "+r0(m.gain)+" RPM more than full rich, about "+fmt(m.gRich-m.gBp,1)+" gallons an hour less fuel, and the EGT sits about "+r0(m.below)+" degrees below its peak.");}},
  chart:[{label:"RPM",lo:1900,hi:2300,get:s=>s.out.rpm},{label:"EGT (simulator curve)",u:"°F",lo:1100,hi:1600,get:(s,X)=>D.egt(s)},{label:"Mixture lever",u:"%",lo:30,hi:100,get:s=>s.ctl.mix*100}],
  metrics:[{k:"rRich",label:"RPM full rich",f:v=>fmt(v)},{k:"rPeak",label:"Peak RPM while leaning",f:v=>fmt(v)},{k:"gain",label:"RPM gained by leaning"},{k:"ePeak",label:"Peak EGT (simulator curve)",u:"°F"},{k:"below",label:"EGT at best power below peak",u:"°F"},{k:"gRich",label:"Fuel flow full rich",u:"gph",d:1},{k:"gBp",label:"Fuel flow at best power",u:"gph",d:1},
    {k:"rpm",label:"RPM",f:v=>fmt(v)},{k:"egt",label:"EGT (simulator curve)",u:"°F"},{k:"tas",label:"True airspeed",u:"kt"},{k:"gph",label:"Fuel flow",u:"gph",d:1},{k:"rough",label:"Engine",f:v=>v}].map((r,i)=>Object.assign(r,{show:i<7?X=>!!X.o.sweep:X=>!X.o.sweep})),
  cardNote:"Fuel flow and EGT are simulator values.",
  tryIt:{brief:"<p>Cruise at 8,500 ft, full rich. Lean the mixture (<kbd>N</kbd> leaner, <kbd>M</kbd> richer) slowly until the RPM peaks, go a little past to be sure, then come back to the peak and hold it there.</p>",setup:()=>PR(8500,90,{kias:105,thr:0.75,mix:1,trim:-0.03}),
    steps:()=>[until("Lean slowly for peak RPM, then hold best power for 10 seconds.",(s,c)=>{c.t=(Math.abs(s.ctl.mix-s.mixOpt)<0.06&&s.eng.rough===0)?(c.t||0)+c.dt:0;return c.t>10;},{max:180,track:{alt:[8500,150]},grade:true,score:c=>c.done?1:0.3})]},
  check:[["At 8,500 ft with the mixture full rich, the engine is:","Running too rich: more fuel than the thinner air can burn, so it loses some power and wastes fuel","Running too lean","Running at best power","Full rich is set for sea level. As density drops, the same fuel flow means a richer mixture, so lean as you climb (PHAK ch. 7)."],
    ["Leaning a fixed-pitch propeller engine at cruise, you watch for:","The RPM to rise to a peak; best power is at or just rich of that peak","The oil pressure to rise","The airspeed to drop","With a fixed-pitch propeller, RPM shows power. Leaning raises it to a peak; leaner than that it falls. Many POHs say lean to peak RPM, then enrich slightly (PHAK ch. 7)."],
    ["Why is leaning past peak EGT at high power risky in many engines?","It can raise cylinder head temperatures and risk detonation; follow the POH's leaning limits","It always stops the engine immediately","It makes the airplane slower but has no other effect","Engine temperatures and detonation margins depend on mixture and power. Follow the POH or engine manual for where and how far to lean."]]});

/* =================================================================== INSTRUMENTS */
D.add({id:"pitotstatic",area:"inst",title:"Pitot and static blockage",q:"Which instruments lie when the pitot tube or the static port is blocked, and how?",
  topics:["pitotblock","pitot","asi","altimeter","vsi"],acs:["PA.IX.C.K2c","PA.I.G.K1h"],task:"PA.IX.C",refs:PHAK+" ch. 8 (pitot-static system, blockages, alternate static source)",vary:"what is blocked",maxT:110,span:100,
  opts:[{id:"pitot",label:"Pitot tube and drain hole blocked",f:"pitot"},{id:"static",label:"Static port blocked",f:"static"},{id:"alt",label:"Static blocked, then alternate static",f:"alt"}],
  setup:o=>PR(7500,90,{kias:76,thr:1,trim:0.25,pitch:7}),
  brief:"<p>The airspeed indicator compares ram pressure from the pitot tube with static pressure; the altimeter and the vertical speed indicator use static pressure alone. Block the pitot tube and its drain, and the trapped pressure stays fixed while static pressure falls in a climb: the airspeed indicator acts like an altimeter. Block the static port and the altimeter freezes, the VSI goes to zero, and the airspeed reads wrong in climbs and descents. The alternate static source inside the cabin fixes it, with small errors. The instructor climbs at Vy by attitude and power, then descends. Watch indicated (solid) against real (white dashed).</p>",
  fly(s,X){const k=X.k,o=X.o;P.bank(s,0);P.ball(s);const real=D.cas(s);
    if(X.ph==="start"){s.ctl.thr=1;P.spd(s,k,74,8,real);if(X.pt>8){X.go("climb");if(o.f==="pitot")s.fail.pitot=true;else s.fail.static=true;}}
    else if(X.ph==="climb"){s.ctl.thr=1;P.spd(s,k,74,8,real);if(X.pt>45)X.go("desc");}
    else if(X.ph==="desc"){if(o.f==="alt"&&!k.alt){k.alt=1;s.fail.static=false;s.altStatic=0.06;}s.ctl.thr=0.3;P.spd(s,k,100,0,real);if(X.pt>40)X.done=true;}},
  tick(s,X){const m=X.m,I=s.inst,real=D.cas(s),altT=altTrue(s),f=X.o.f;const ie=I.ias-real,ae=I.alt-altT;
    if(X.ph==="climb"&&X.pt>40){m.iasC=ie;m.altC=ae;m.vsiC=I.vsi;}
    if(X.ph==="desc"&&X.pt>35){m.iasD=ie;m.altD=ae;m.vsiD=I.vsi;}
    if(X.ph==="climb"&&X.pt>8)X.say("a",f==="pitot"?"The pitot tube and its drain are blocked. I'm holding the same attitude and power, so the real airspeed is steady. Watch the indicated airspeed climb as we climb: it's acting like an altimeter.":"The static port is blocked. Look at the altimeter: frozen. The vertical speed indicator: zero. And the airspeed reads low in the climb.","Fly attitude and power, and cross-check.");
    if(X.ph==="desc"&&X.pt>4)X.say("b",f==="pitot"?"Now descending: the indicated airspeed falls even as the real airspeed rises. A pilot believing it might pull up and stall, or push over into the red line.":f==="alt"?"Alternate static open: the altimeter and VSI come alive again. They read a little high because the cabin pressure is slightly lower than outside.":"Descending: the altimeter still shows the old altitude and the airspeed now reads high.");},
  chart:[{label:"Airspeed: indicated / real",u:" kt",lo:30,hi:150,get:s=>s.inst.ias,get2:s=>D.cas(s)},{label:"Altitude: indicated / real",u:" ft",lo:7000,hi:10500,get:s=>s.inst.alt,get2:s=>altTrue(s)},{label:"Vertical speed indicator",u:" fpm",lo:-1200,hi:1200,get:s=>s.inst.vsi}],
  metrics:[{k:"iasC",label:"Airspeed error, end of the climb",u:"kt",f:v=>(v>0?"+":"")+fmt(v)+" kt"},{k:"altC",label:"Altimeter error, end of the climb",u:"ft",f:v=>(v>0?"+":"")+fmt(v)+" ft"},{k:"vsiC",label:"VSI in the climb",u:"fpm",f:v=>fmt(Math.round(v/10)*10)+" fpm"},
    {k:"iasD",label:"Airspeed error, descending",f:v=>(v>0?"+":"")+fmt(v)+" kt"},{k:"altD",label:"Altimeter error, descending",f:v=>(v>0?"+":"")+fmt(v)+" ft"},{k:"vsiD",label:"VSI descending",f:v=>fmt(Math.round(v/10)*10)+" fpm"}],
  cardNote:"Error = indicated minus real. The alternate static error is a simulator value; your POH has the real correction table.",
  tryIt:{brief:"<p>The pitot tube is blocked as you climb. The airspeed indicator will lie. Climb to 9,500 ft at Vy using attitude and power: full power, pitch about 8 degrees, as you would hold a 74 knot climb. You're graded on the real airspeed.</p>",setup:()=>PR(7500,90,{kias:76,thr:1,trim:0.25,pitch:7}),
    steps:()=>[act((s,c,Ls)=>{s.fail.pitot=true;Ls.note("The pitot tube and drain were blocked at the start.");}),
      until("Climb to 9,500 ft at Vy by attitude and power. Cross-check the altimeter and VSI.",s=>s.out.altMSL>9450,{max:300,grade:true,tick:(s,c)=>{c.n2=(c.n2||0)+1;if(Math.abs(D.cas(s)-74)<=10)c.in2=(c.in2||0)+1;},score:c=>(c.in2||0)/(c.n2||1)})]},
  check:[["The pitot tube and its drain hole ice over in a climb. The airspeed indicator will:","Read higher and higher as you climb, like an altimeter","Read zero","Freeze at the last reading whatever you do","The trapped pitot pressure stays the same while static pressure falls with altitude, so the difference (what the ASI reads) grows in the climb and shrinks in a descent (PHAK ch. 8)."],
    ["With the static port blocked, which instruments are affected?","Altimeter (frozen), VSI (zero) and airspeed (wrong in climbs and descents)","Only the airspeed indicator","Only the attitude indicator","All three pitot-static instruments use static pressure. The gyro instruments are not affected (PHAK ch. 8)."],
    ["After you select the alternate static source in many light airplanes, the altimeter and airspeed indicator typically read:","Slightly high, because cabin pressure is a little lower than outside","Slightly low","Exactly right","Air flowing past the cabin lowers its pressure a little. Lower static pressure makes the altimeter and airspeed read a little high and the VSI shows a brief climb. The POH gives the corrections (PHAK ch. 8)."]]});
function altTrue(s){const A=FSIM.atmo(s.pos[1],s.dT,s.qnh);return (1-Math.pow(A.p/s.qnh,0.190263))/2.25577e-5/FT;}

D.add({id:"vacuum",area:"inst",title:"Vacuum failure: drifting gyros",q:"What happens if you keep believing the attitude indicator after the vacuum pump fails?",
  topics:["vacuumsys","attindicator","headingind","gyros"],acs:["PA.IX.C.K2b","PA.I.G.K1h","PA.VIII.A.K1b"],task:"PA.IX.C",refs:PHAK+" ch. 8 (gyroscopic instruments, vacuum system)",vary:"what the pilot follows",maxT:95,span:90,
  opts:[{id:"pp",label:"Partial panel: turn coordinator, altimeter, airspeed",follow:false},{id:"ai",label:"Following the failing attitude indicator",follow:true}],
  setup:o=>PR(8500,90,{kias:100,thr:0.75,trim:-0.03}),
  brief:"<p>In most trainers the attitude and heading indicators are spun by air from an engine-driven vacuum pump. When it fails the gyros slowly spin down and the indications drift, smoothly and believably. The turn coordinator is electric, so it keeps working. The instructor flies on through the failure using the turn coordinator, altimeter and airspeed (partial panel). Compare shows what happens to a pilot who keeps flying by the attitude indicator. The drift rate here is a simulator value; real gyros can take a few minutes to wind down.</p>",
  fly(s,X){const k=X.k,o=X.o,I=s.inst;s.ctl.thr=0.75;P.ball(s);
    if(X.ph==="start"){cruise(s,k,8500,90);if(X.pt>6){X.go("fail");s.fail.vacuum=true;k.ai0=I.ai.p;}return;}
    if(o.follow){P.bank(s,0,I.ai.b);k.pp=clamp((k.pp||0)+((k.ai0||1)-I.ai.p)*0.0012,-0.6,0.9);s.ctl.elev=clamp(k.pp+((k.ai0||1)-I.ai.p)*0.07-s.w[1]*1.3,-1,1);}
    else{const tc=s.out.turnRate+0.35*s.out.rollRate;s.ctl.ail=clamp(-tc*0.05-s.w[0]*0.2,-1,1);P.alt(s,k,8500,1.5);}   /* partial panel: the turn coordinator (turn rate plus some roll rate) and the altimeter */
    if(X.pt>75)X.done=true;},
  tick(s,X){const m=X.m,o=s.out,I=s.inst;if(X.ph==="fail"){if(m.h0==null){m.h0=o.hdg;m.a0=I.alt;X.k.lh=o.hdg;m.hdg=0;}m.hdg+=hd(o.hdg,X.k.lh);X.k.lh=o.hdg;m.alt=I.alt-m.a0;m.bank=Math.max(m.bank||0,Math.abs(o.bank));m.aiErr=I.ai.b-o.bank;m.hiErr=hd(I.hdg,o.hdg);
      X.say("a","Vacuum pump failure. The gyros are spinning down. The attitude indicator will start to lean, smoothly enough to believe.","No warning flag in many older airplanes: a low vacuum gauge reading may be the only clue.");
      if(X.pt>25)X.say("b",X.o.follow?"I'm keeping the attitude indicator's wings level. But the real bank is now "+r0(Math.abs(o.bank))+" degrees and the heading is wandering. The turn coordinator shows a turn; the compass is moving.":"I've covered the attitude and heading indicators mentally. Wings level on the turn coordinator, altitude on the altimeter. The attitude indicator now shows "+r0(Math.abs(m.aiErr))+" degrees of bank that isn't there.");
      if(X.pt>60&&X.o.follow)X.say("c","Following it, we're in a descending turn: "+r0(Math.abs(m.hdg))+" degrees turned and "+fmt(Math.abs(Math.round(m.alt/10)*10))+" feet lost. In cloud this is how a graveyard spiral starts.");}},
  chart:[{label:"Bank: attitude indicator / real",u:"°",lo:-60,hi:60,get:s=>s.inst.ai.b,get2:s=>s.out.bank},{label:"Heading: indicator / real",u:"°",lo:0,hi:360,get:s=>s.inst.hdg,get2:s=>s.out.hdg},{label:"Altimeter",u:" ft",lo:7000,hi:9000,get:s=>s.inst.alt}],
  metrics:[{k:"hdg",label:"Real heading change (total turned)",u:"°"},{k:"alt",label:"Altitude change",u:"ft",f:v=>fmt(Math.round(v/10)*10)+" ft"},{k:"bank",label:"Largest real bank",u:"°"},{k:"aiErr",label:"Attitude indicator bank error",u:"°"},{k:"hiErr",label:"Heading indicator error",u:"°"}],
  tryIt:{brief:"<p>Straight and level at 8,500 ft, heading 090, 100 knots. The vacuum pump will fail. Fly partial panel: wings level with the turn coordinator, altitude with the altimeter, airspeed with power and pitch. The heading indicator will drift too; use the magnetic compass (shown on the card) for heading.</p>",setup:()=>PR(8500,90,{kias:100,thr:0.75,trim:-0.03}),acs:"ACS (basic attitude instrument flying): altitude ±200 ft, airspeed ±10 kt.",
    steps:()=>[hold("Straight and level, 8,500 ft, heading 090.",8,{alt:[8500,100]},{grade:false}),act((s,c,Ls)=>{s.fail.vacuum=true;}),
      hold("Vacuum failure. Partial panel: hold 8,500 ft and wings level for 60 seconds.",60,null,{acs:T_("PA.VIII.A","Straight-and-Level Flight",{alt:[8500,200],ias:[100,10,10]})})]},
  check:[["After a vacuum pump failure in a typical trainer, which instruments become unreliable?","The attitude indicator and the heading indicator","The airspeed indicator and altimeter","The turn coordinator","The vacuum-driven gyros spin down. The electric turn coordinator and the pitot-static instruments keep working (PHAK ch. 8)."],
    ["Why is a vacuum failure hard to notice?","The gyros wind down slowly, so the indications drift gradually and look believable","A loud alarm sounds","The instruments go blank at once","A spinning-down gyro precesses slowly. Cross-checking the attitude indicator against the turn coordinator, altimeter and VSI catches the disagreement."],
    ["Partial panel, how do you keep the wings level?","With the turn coordinator, by stopping any turn indication","With the heading indicator","With the vertical speed indicator","With the attitude indicator out, the turn coordinator shows rate of roll and turn. Zero turn means wings level in coordinated flight."]]});

D.add({id:"compass",area:"inst",title:"Compass turning and acceleration errors",q:"Why does the magnetic compass lag, lead and swing?",
  topics:["compass","compassvar"],acs:["PA.VI.A.K2","PA.I.G.K1h"],task:"PA.VI.A",refs:PHAK+" ch. 8 (magnetic compass errors)",vary:"heading and maneuver",maxT:120,span:110,
  watchOpt:{id:"all",label:"Turn through north, then accelerate and slow on east",m:"all"},
  opts:[{id:"n",label:"Right turn through north",m:"n"},{id:"s",label:"Right turn through south",m:"s"},{id:"acc",label:"Accelerate on east",m:"acc"},{id:"dec",label:"Slow down on east",m:"dec"}],
  setup:o=>o.m==="s"?PR(8500,90,{kias:100,thr:0.75,trim:-0.03}):o.m==="acc"?PR(8500,90,{kias:75,thr:0.45,trim:0.15}):o.m==="dec"?PR(8500,90,{kias:115,thr:0.95,trim:-0.1}):PR(8500,270,{kias:100,thr:0.75,trim:-0.03}),
  brief:"<p>The compass magnet points along the Earth's field, which here dips about 66 degrees down into the ground (WMM2025 at Centennial). Level and steady, the dip doesn't matter. Bank the airplane and the card tilts with it, so the downward part of the field pulls the north end around: turning through north the compass lags, turning through south it leads. Speed up or slow down on an east or west heading and the card tilts fore and aft: accelerate and it shows a turn toward north, slow down and it shows a turn toward south. The chart shows compass minus real heading.</p>",
  init(s,X){X.k.cs={};},
  fly(s,X){const k=X.k,m=X.o.m;P.ball(s);
    const turnTo=(h,next)=>{P.alt(s,k,8500,3);if(Math.abs(hd(h,s.out.hdg))>12&&!k.ro){P.bank(s,16);}else{k.ro=1;P.hdg(s,h,16);if(X.pt>4&&Math.abs(s.out.bank)<3)next();}};
    if(m==="all"){if(X.ph==="start"){cruise(s,k,8500,270);if(X.pt>6)X.go("turn");}else if(X.ph==="turn")turnTo(90,()=>{X.go("steady");});
      else if(X.ph==="steady"){cruise(s,k,8500,90);s.ctl.thr=0.45;if(X.pt>14){X.go("acc");}}else if(X.ph==="acc"){s.ctl.thr=1;P.pitch(s,k,-3);P.bank(s,0);if(X.pt>14){X.go("dec");k.alt=s.inst.alt;}}
      else if(X.ph==="dec"){s.ctl.thr=0.1;P.alt(s,k,k.alt,2);P.bank(s,0);if(X.pt>14)X.done=true;}return;}
    if(m==="n"||m==="s"){if(X.ph==="start"){cruise(s,k,8500,m==="n"?270:90);if(X.pt>6)X.go("turn");}else if(X.ph==="turn")turnTo(m==="n"?90:270,()=>X.go("steady"));else{cruise(s,k,8500,m==="n"?90:270);if(X.pt>6)X.done=true;}return;}
    if(X.ph==="start"){cruise(s,k,8500,90);if(X.pt>6){X.go(m);k.alt=s.inst.alt;}}else if(X.ph==="acc"){s.ctl.thr=1;P.pitch(s,k,-3);P.bank(s,0);if(X.pt>14)X.done=true;}else{s.ctl.thr=0.1;P.alt(s,k,k.alt,2);P.bank(s,0);if(X.pt>14)X.done=true;}},
  tick(s,X,dt){const m=X.m,o=s.out;const cp=D.compass(s,X.k.cs,dt);X.cp=cp;const e=hd(cp,o.hdg);
    if(X.ph==="turn"){const k=X.k;if(k.lh!=null){if(hd(o.hdg,0)>=0&&hd(k.lh,0)<0&&Math.abs(hd(o.hdg,0))<20){m.north=e;X.say("n","Passing north for real, and the compass reads "+r0((cp+360)%360)+": it lags by "+r0(Math.abs(e))+" degrees. Roll out early when turning to north.","Turning through north the compass lags; through south it leads (in the northern hemisphere).");}
        if(hd(o.hdg,180)>=0&&hd(k.lh,180)<0&&Math.abs(hd(o.hdg,180))<20){m.south=e;X.say("s","Passing south, and the compass reads "+r0(cp)+": it's ahead of the turn by "+r0(Math.abs(e))+" degrees. Roll out late when turning to south.");}}k.lh=o.hdg;
      if(X.pt>2)X.say("t","Standard-rate turn to the right. Watch the compass line on the chart against the real heading.");}
    if(X.ph==="acc"){m.acc=Math.abs(e)>Math.abs(m.acc||0)?e:m.acc;if(X.pt>5)X.say("a","Heading east, full power and nose down to accelerate. The compass swings toward north, "+r0(Math.abs(m.acc))+" degrees, though we're flying straight.","ANDS: Accelerate North, Decelerate South.");}
    if(X.ph==="dec"){m.dec=Math.abs(e)>Math.abs(m.dec||0)?e:m.dec;if(X.pt>6)X.say("d","Power off, slowing down: now it swings toward south. Straight and steady, it settles back.");}},
  chart:[{label:"Compass minus real heading",u:"°",lo:-45,hi:45,get:(s,X)=>X.cp!=null?hd(X.cp,s.out.hdg):null,refs:[{v:0,c:"rgba(255,255,255,.35)"}]},{label:"Heading: compass / real",u:"°",lo:0,hi:360,get:(s,X)=>X.cp,get2:s=>s.out.hdg},{label:"Bank",u:"°",lo:-30,hi:30,get:s=>s.out.bank}],
  metrics:[{k:"north",label:"Error passing north (lag −)",u:"°"},{k:"south",label:"Error passing south (lead +)",u:"°"},{k:"acc",label:"Largest swing while accelerating on east",u:"°"},{k:"dec",label:"Largest swing while slowing on east",u:"°"}],
  live(X){const s=GS.sim._sim();if(!s||X.cp==null)return "";return "Magnetic compass "+String(r0(X.cp)%360).padStart(3,"0")+"°   real heading "+String(r0(s.out.hdg)%360).padStart(3,"0")+"°";},
  cardNote:"Compass physics from the Earth's field and the airplane's own accelerations; card damping is a simulator value.",
  tryIt:{brief:"<p>The vacuum pump has failed, so the heading indicator is drifting. Turn right from 270 to north using only the magnetic compass (its reading is on the card at the right): standard rate, and roll out before the compass reaches north, by about the lag you saw.</p>",setup:()=>PR(8500,270,{kias:100,thr:0.75,trim:-0.03}),
    steps:()=>[act((s)=>{s.fail.vacuum=true;}),
      until("Turn right toward north at standard rate. Roll out early, then hold wings level.",(s,c)=>{c.turned=c.turned||Math.abs(s.out.bank)>10;return c.turned&&Math.abs(s.out.bank)<3&&Math.abs(hd(s.out.hdg,270))>40;},{max:90}),
      until("Hold it straight for 10 seconds.",(s,c)=>c.time>10,{max:12,grade:true,tick:(s,c)=>{c.n2=(c.n2||0)+1;if(Math.abs(hd(s.out.hdg,360))<=10)c.in2=(c.in2||0)+1;},score:c=>(c.in2||0)/(c.n2||1)})]},
  check:[["Turning right from west to north in the northern hemisphere, the compass:","Lags behind the turn, so you roll out before it reads north","Leads the turn, so you roll out after it reads north","Shows the turn accurately","Northerly turning error: the dip of the Earth's field pulls the tilted card. Turning to or through north the compass lags; to or through south it leads (PHAK ch. 8)."],
    ["Heading east, you accelerate. The compass shows:","A turn toward north","A turn toward south","No change","Acceleration error, remembered as ANDS: Accelerate North, Decelerate South. It is largest on east and west headings (PHAK ch. 8)."],
    ["When does the magnetic compass read correctly?","In straight, level, unaccelerated flight, once the card has settled","In any turn","Only on north and south headings","Turning and acceleration errors come from the card tilting. Read it, and set the heading indicator by it, only when straight, level and steady."]]});

D.sources="Handbook chapters as listed at faa.gov (PHAK FAA-H-8083-25C, AFH FAA-H-8083-3C). 172R POH Section 5 wind notes via manualslib. Magnetic dip from WMM2025.";
})();
