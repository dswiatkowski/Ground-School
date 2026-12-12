/* Ground School flight simulator: the live instructor (window.FCOACH).
   A rule-based instructor in the right seat. It works out the phase of flight (takeoff roll, climb, the pattern legs,
   final, flare, rollout), compares what you're doing with what a CFI would want, and gives short, prioritized callouts
   with the reason behind them, in a small banner and out loud (its own voice, queued so it never talks over ATC or
   your readback). It's rate limited and praises a fix. Three levels: Coach me, Corrections only, Quiet.
   It can take the airplane on a low-altitude stall or an imminent crash ("My airplane"), recover, and hand it back,
   and it can fly the maneuver for you first ("Show me"), narrating what it does and why.
   Every callout, silent or spoken, is logged with the flight state for the debrief (sim-review.js).
   Teaching follows common US primary-training practice (Cessna-style: pitch for airspeed, power for the glidepath
   on approach). Numbers it quotes come from the airplane data in the simulator, which are simulator values. */
(function(){
"use strict";
const FT=0.3048,KT=0.514444,NM=1852,D2R=Math.PI/180,R2D=180/Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hd=(a,b)=>((a-b+540)%360)-180,r0=x=>Math.round(x),r10=x=>Math.round(x/10)*10,r50=x=>Math.round(x/50)*50;
const C={level:"coach",takeover:true,events:[],demo:false,ctl:null,msg:null};window.FCOACH=C;
const LV={coach:"Coach me",corr:"Corrections only",quiet:"Quiet"};C.LV=LV;
/* C.pref is the level you chose; the tutorial lessons use it, other lessons start Quiet (notes for the debrief only) unless you pick a level in flight, and the mock checkride stays Quiet */
C.pref="coach";try{const s=JSON.parse(localStorage.getItem("gs-coach")||"null");if(s){if(LV[s.level])C.pref=s.level;C.takeover=s.takeover!==false;}}catch(e){}C.level=C.pref;
C.save=()=>{try{localStorage.setItem("gs-coach",JSON.stringify({level:C.pref,takeover:C.takeover}));}catch(e){}};
const GH=()=>window.FGHOST;
let sim=null,Ls=null,ui=null,st=null;

/* ---------- small autopilot (the instructor's hands), in the style of the test pilot ---------- */
const AP={k:{h:16,vsK:8,vs0:140,g:0.012,ptd:6.5,pk:0.01,idle:60,idleA:70}};C.AP=AP;let ap={};
AP.reset=()=>{ap={pi:0,ai:0,ti:0,xi:0,fp:null};};AP.reset();
AP.pitch=(s,p)=>{ap.pi=clamp(ap.pi+(p-s.out.pitch)*0.0012,-0.6,0.9);s.ctl.elev=clamp(ap.pi+(p-s.out.pitch)*0.07-s.w[1]*1.3,-1,1);};
AP.bank=(s,b)=>{s.ctl.ail=clamp((b-s.out.bank)*0.045-s.w[0]*0.35,-1,1);};
AP.ball=s=>{if(!s.wow)s.ctl.rud=clamp(s.ctl.rud+s.out.ball*0.03,-1,1);};
AP.spd=(s,v,base)=>AP.pitch(s,clamp((base??6)+(s.inst.ias-v)*0.7,-8,16));
AP.ground=(s,L)=>{const e=L.rw;const he=e?hd(e.hdgT,s.out.hdgT):0,lat=e?L.lat(s):0;s.ctl.rud=clamp(he*0.12-lat*0.05+s.w[2]*-1.5,-1,1);s.ctl.steer=s.ctl.rud;AP.bank(s,0);};
const trkT=s=>(s.out.track+s.magVar+360)%360;
/* follow the ghost path: pure pursuit laterally, the path's phase decides pitch and power */
AP.follow=function(s,L,dt){const G=GH();if(!G||!G.path)return;const pr=G.proj||G.project(s);const q=pr.q,P=G.path,v=P.v,e=P.e,o=s.out;
  const lat=L.rw?L.lat(s):0;
  const toPh=q.ph==="roll"||q.ph==="rotate"||q.ph==="climb"&&o.agl<30;
  if(s.wow&&toPh||!s.wow&&o.agl<3&&(q.ph==="roll"||q.ph==="rotate")){/* takeoff roll */s.ctl.thr=1;s.ctl.brake=0;s.ctl.flapIdx=0;AP.ground(s,L);if(s.inst.ias>=v.vr-1)ap.rot=1;if(ap.rot)AP.pitch(s,9);else s.ctl.elev=0;return;}
  if(s.wow){/* rollout */s.ctl.thr=0;s.ctl.brake=o.gs<55?1:0;s.ctl.elev=0.3;AP.ground(s,L);if(o.gs<45)s.ctl.flapIdx=0;return;}
  ap.rot=0;const look=G.at(Math.min(P.dur,pr.t+Math.max(4,6)));let brg=(Math.atan2(look.x-s.pos[0],-(look.z-s.pos[2]))*R2D+360)%360;
  const low=(q.ph==="final"||q.ph==="flare")&&o.agl<300;
  if(low&&L.rw){ap.xi=clamp(ap.xi+lat*0.0004*dt*30,-15,15);brg=(e.hdgT+clamp(-lat*0.08-ap.xi,-25,25)+360)%360;}
  if(q.ph==="flare"||((q.ph==="final"||q.ph==="rollout")&&o.agl<AP.k.h)){/* flare: idle, nose up to slow the sink; rudder lines up the nose, aileron stops the drift */
    s.ctl.thr=0;const K=AP.k;if(ap.fp==null){ap.fp=o.pitch;ap.fh=Math.max(5,o.agl);}const f=clamp(1-o.agl/ap.fh,0,1),vsT=-(Math.max(0,o.agl)*K.vsK+K.vs0);AP.pitch(s,clamp(ap.fp+(K.ptd-ap.fp)*f+clamp((vsT-o.vs)*K.g,-2,4),-1,11));
    const he=hd(e.hdgT,o.hdgT);s.ctl.rud=clamp(he*0.15,-1,1);const lv=-s.vel[0]*e.uz+s.vel[2]*e.ux;AP.bank(s,clamp(-lat*0.5-lv*3,-10,10));s.ctl.flapIdx=q.fl;return;}
  ap.fp=null;AP.bank(s,clamp(hd(brg,trkT(s))*2.0,low?-15:-25,low?15:25));AP.ball(s);
  if(Math.abs(s.ctl.flapIdx-q.fl)>0&&!(q.fl>s.ctl.flapIdx&&s.inst.ias>(s.ac.vfe||85)+3))s.ctl.flapIdx=q.fl;
  const dy=pr.dy;/* ft above the path at your progress */
  if(q.ph==="climb"){s.ctl.thr=1;AP.spd(s,q.ias,8);}
  else if(q.ph==="dw"||q.ph==="level"||q.ph==="abeam"){if(Math.abs(dy)<120)ap.ai=clamp(ap.ai-dy*0.00004*dt*30,-4,6);AP.pitch(s,clamp(2-dy*0.025-o.vs*0.004+ap.ai,-8,14));ap.ti=clamp(ap.ti+(q.ias-s.inst.ias)*0.0004*dt*30,-0.3,0.3);s.ctl.thr=clamp(q.thr+(q.ias-s.inst.ias)*0.03+ap.ti-(dy<-60&&q.ph==="dw"?0:0),0.05,dy>40?0.6:1);}
  else{/* descending: pitch for airspeed, power for the path */AP.spd(s,q.ias,q.ph==="final"?0:1);ap.ti=clamp(ap.ti-dy*0.00002*dt*30,-0.25,0.35);const kp=o.agl<300?AP.k.pk:0.005;s.ctl.thr=clamp((q.ph==="final"&&q.agl<50?0.15:0.3)-dy*kp-(o.vs-q.vs)*0.0002+ap.ti,0,1);const hw=L.rw?((-Math.sin(s.wind.from*D2R)*s.wind.kt)*-L.rw.ux+(Math.cos(s.wind.from*D2R)*s.wind.kt)*-L.rw.uz):0,idleH=clamp(AP.k.idle-3*hw,20,AP.k.idle);
  if(q.ph==="final"&&o.agl<idleH&&(L.distFromThr(s)>-AP.k.idleA||o.agl<25)){/* power coming off over the threshold: hold the path with the attitude, let the speed bleed */s.ctl.thr=Math.min(s.ctl.thr,Math.max(0,(o.agl-idleH*0.5)/(idleH*0.5))*0.25);AP.pitch(s,clamp(q.p+(q.vs-o.vs)*0.008-dy*0.08,-3,6));}}};
/* recovery after a takeover: unload to break the stall, full power, wings level, then climb at Vy */
AP.recover=function(s,L,dt){const o=s.out,v=s.ac||{},T=C.tk;T.t+=dt;s.ctl.thr=1;s.ctl.carbHeat=false;AP.ball(s);AP.bank(s,0);
  const stalled=o.stalled>0.05||o.alpha>o.crit-3;if(T.ph==="unload"){AP.pitch(s,o.agl<120?3:0);if(s.ctl.flapIdx>2)s.ctl.flapIdx=2;if(!stalled&&s.inst.ias>(v.vs1||48)+6){T.ph="climb";T.t2=0;}}
  else{AP.spd(s,v.vy||74,7);if(s.inst.ias>(v.vx||62)&&o.vs>100&&s.ctl.flapIdx>0){T.ft=(T.ft||0)+dt;if(T.ft>3){s.ctl.flapIdx--;T.ft=0;}}
    const ok=o.vs>100&&s.inst.ias>(v.vy||74)-10&&Math.abs(o.bank)<10&&!stalled;T.ok=ok?(T.ok||0)+dt:0;if((T.ok>3&&(o.agl>T.agl0+150||o.agl>450))||T.t>45)C.handBack();}};
/* the controller runs inside the physics step so it has the last word over the keyboard and the test pilot */
if(window.FSIM&&FSIM.Sim&&!FSIM.Sim.prototype.__coachWrapped){const step0=FSIM.Sim.prototype.step;FSIM.Sim.prototype.__coachWrapped=true;
  FSIM.Sim.prototype.step=function(dt){if(C.ctl&&this===sim&&!this.__scratch&&dt>0){try{C.ctl(this,Ls,dt);}catch(e){if(!C._apErr){C._apErr=1;console.warn("coach ap",e);}}}return step0.call(this,dt);};}

/* ---------- speech: own voice, polite with the radio ---------- */
let sayQ=[];
function canSpeak(){const R=window.FRADIO;if(!R||R.muted)return false;if(R.busy&&R.busy())return false;if(R.listening&&R.listening())return false;
  const A=window.FATC&&FATC.state&&FATC.state();if(A){if(A.rb||A.airBusy)return false;if(A.pending&&A.pending.some(p=>p.at-A.sim.t<2.5))return false;}return true;}
function pumpSpeech(){if(!sayQ.length)return;const now=sim?sim.t:0;sayQ=sayQ.filter(m=>now-m.t<(m.urgent?3:6));if(!sayQ.length||!canSpeak())return;
  const m=sayQ.shift();sayQ=sayQ.filter(x=>x.urgent);try{FRADIO.speak(m.text,"coach",{rate:1.0});}catch(e){}}
function speak(text,urgent){if(C.level==="quiet"&&!C.demo&&!urgent)return;if(!window.FRADIO)return;if(urgent)sayQ=sayQ.filter(m=>m.urgent);sayQ.push({text,t:sim?sim.t:0,urgent:!!urgent});if(sayQ.length>3)sayQ.splice(0,sayQ.length-3);}

/* ---------- banner ---------- */
const CSS=`.fsim .fs-cb{position:absolute;right:12px;bottom:44px;width:min(360px,44vw);background:rgba(13,20,30,.86);border:1px solid rgba(126,226,164,.35);border-left:4px solid #7ee2a4;border-radius:8px;padding:8px 10px;color:#e9eef5;font:14px/1.35 var(--body,system-ui);pointer-events:none;transition:opacity .3s;z-index:3}
.fsim .fs-cb.idle{opacity:.0}.fsim .fs-cb.show{opacity:1}.fsim .fs-cb.warn{border-left-color:#ff5c4d;border-color:rgba(255,92,77,.5)}.fsim .fs-cb.good{border-left-color:#7ee2a4}.fsim .fs-cb.demo{border-left-color:#f2c21b}
.fsim .fs-cb h5{margin:0 0 2px;font:700 11px var(--mono,monospace);color:#9fb2c8;letter-spacing:.02em;text-transform:uppercase}
.fsim .fs-cb .t{font-weight:650}.fsim .fs-cb .w{font-size:12px;color:#b8c6d6;margin-top:3px}.fsim .fs-cb .g{font:11px var(--mono,monospace);color:#8fe3ff;margin-top:4px}
.fsim .fs-cb .b{pointer-events:auto;margin-top:6px;display:flex;gap:6px}
.fsim .fs-ipop{position:absolute;right:10px;top:56px;width:min(330px,90vw);background:rgba(13,20,30,.95);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:10px 12px;color:#e9eef5;font-size:13px;z-index:6}
.fsim .fs-ipop label{display:flex;gap:8px;align-items:center;margin:5px 0}.fsim .fs-ipop select,.fsim .fs-ipop input[type=range]{flex:1}
.fsim .fs-ipop h4{margin:0 0 6px;font:700 13px var(--display,system-ui)}.fsim .fs-ipop .small{color:#9fb2c8;font-size:11px}`;
function el(t,a,...k){const n=document.createElement(t);if(a)for(const x in a){const v=a[x];if(v==null||v===false)continue;if(x==="text")n.textContent=v;else if(x.startsWith("on"))n.addEventListener(x.slice(2),v);else n.setAttribute(x,v);}k.flat().forEach(c=>{if(c!=null)n.append(c.nodeType?c:document.createTextNode(c));});return n;}
let cb=null,cbT=0;
function mountUI(){if(!ui||!ui.view)return;if(!document.getElementById("fs-coach-css")){const s=document.createElement("style");s.id="fs-coach-css";s.textContent=CSS;document.head.append(s);}
  cb=ui.view.querySelector(".fs-cb");if(!cb){cb=el("div",{class:"fs-cb idle","aria-live":"polite"});ui.view.append(cb);}
  if(ui.tools&&!ui.tools.querySelector(".fs-ghostbtn")){const b1=el("button",{class:"fs-ghostbtn",title:"Ghost airplane: an ideal flight to follow (W). Shift+W switches Lead and Wait for me.",text:"Ghost",onclick:e=>{e.stopPropagation();C.toggleGhost();}});
    const b2=el("button",{class:"fs-instbtn",title:"Instructor: coaching level, Show me, ghost options (A cycles the level)",text:"Instructor: "+LV[C.level],onclick:e=>{e.stopPropagation();C.options();}});
    const ex=[...ui.tools.children].find(b=>b.textContent==="Exit");ui.tools.insertBefore(b1,ex||null);ui.tools.insertBefore(b2,ex||null);}
  syncButtons();}
function syncButtons(){if(!ui||!ui.tools)return;const b1=ui.tools.querySelector(".fs-ghostbtn"),b2=ui.tools.querySelector(".fs-instbtn");const G=GH();
  if(b1){b1.classList.toggle("on",!!(G&&G.on));b1.textContent=G&&G.on?(G.mode==="lead"?"Ghost: lead "+G.lead+" s":"Ghost: wait "+G.lead+" s"):"Ghost";}
  if(b2)b2.textContent=C.demo?"Instructor: flying":C.tk?"Instructor: has control":"Instructor: "+LV[C.level];}
function show(text,why,kind,extra){C.msg={text,why,kind,t:sim?sim.t:0};if(!cb)return;cb.className="fs-cb show "+(kind||"");cb.textContent="";
  cb.append(el("h5",{text:C.demo?"Instructor flying":C.tk?"Instructor has the controls":"Instructor"}),el("div",{class:"t",text}));if(why)cb.append(el("div",{class:"w",text:why}));if(extra)cb.append(extra);cbT=why?9:6;}
C.banner=show;
C.narrate=(text,urgent)=>{if(!window.FRADIO)return;sayQ.push({text,t:sim?sim.t:0,urgent:!!urgent});if(sayQ.length>3)sayQ.splice(0,sayQ.length-3);};   /* spoken in the instructor's voice at any level (sim-demo.js narration) */
function tickBanner(dt){if(!cb)return;if(cbT>0){cbT-=dt;if(cbT<=0&&!C.demoOffer)cb.className="fs-cb idle";}
  const G=GH();let gl=cb.querySelector(".g");if(G&&G.on&&G.path&&cbT>0){const q=G.ideal();const txt=q?"Ghost here: "+G.describe(q):"";if(!gl){gl=el("div",{class:"g"});cb.append(gl);}gl.textContent=txt;}else if(gl)gl.remove();}

/* ---------- the flight picture ---------- */
function ctx(){const o=sim.out,I=sim.inst,e=Ls&&Ls.rw,ac=sim.ac||{},c={o,I,e,ias:I.ias,agl:o.agl,vs:o.vs,bank:o.bank,ball:o.ball,pitch:o.pitch,wow:sim.wow,t:sim.t};
  c.vr=ac.vr||55;c.vy=(Ls&&Ls.lesson.vy)||ac.vy||74;c.vapp=((Ls&&Ls.lesson.vapp)||ac.vapp||65)+Math.round((sim.wind.gust||0)/2);c.vs0=ac.vs0||41;c.vs1=ac.vs1||48;c.vfe=ac.vfe||85;c.full=(ac.flapDetents||[0,10,20,30]).length-1;
  const G=GH();c.q=G&&G.path?G.ideal():null;
  if(e){c.a=Ls.distFromThr(sim);c.lat=Ls.lat(sim);c.rel=hd(o.hdgT,e.hdgT);c.fe=e.e/FT;c.patAlt=c.fe+1000;
    const aim=(e.dt||0)+(e.vg?(e.vg.t==="PAPI"?300:285):305);c.aim=aim;c.gpT=(e.vg&&e.vg.ang)||3;const dx=aim-c.a;
    c.gp=dx>150?Math.atan2(sim.pos[1]-sim.gz-e.e,dx)*R2D-c.gpT:null;c.papi=!!(e.vg&&e.vg.t==="PAPI");c.vg=e.vg?e.vg.t:null;
    c.latV=-sim.vel[0]*e.uz+sim.vel[2]*e.ux;
    const w=sim.wind,wf=w.from*D2R,wx=-Math.sin(wf)*w.kt,wz=Math.cos(wf)*w.kt;c.xw=-(wx*e.uz)+wz*e.ux;/* wind toward the right of the runway, kt */c.hw=-(wx*e.ux+wz*e.uz);}
  c.da=o.da;c.drift=hd(o.track,o.hdg);return c;}
function phaseOf(c){const e=c.e,P=st.ph;if(!e)return c.wow?"ground":"air";
  if(c.wow){if(st.airborneOnce)return c.o.gs<3?"stopped":"rollout";return (sim.ctl.thr>0.5||c.o.gs>6)?"roll":"ready";}
  const absRel=Math.abs(c.rel),onRwLine=Math.abs(c.lat)<90&&c.a>-500&&c.a<e.len+50&&absRel<30;
  if(st.depart&&(c.agl>700||absRel>40))st.depart=false;
  if(st.depart)return "climb";
  if(onRwLine&&c.agl<35&&c.vs<400&&(P==="final"||P==="flare"))return "flare";
  if(absRel<35&&c.a<0&&Math.abs(c.lat)<Math.max(250,-c.a*0.25))return "final";
  if(absRel<35&&c.a>=0)return c.agl<60&&(P==="flare"||P==="final"||P==="rollout"||(st.lastTouchAt!=null&&sim.t-st.lastTouchAt<6))?"flare":"upwind";
  if(absRel>145)return "downwind";
  if(absRel>55&&absRel<125)return c.a>e.len*0.5?"crosswind":"base";
  return P==="downwind"||P==="base"?P:"turn";}

/* ---------- the rules ---------- */
/* each: id, grp (opposites share a group), ph (phases), kind corr|prompt|urgent, sev (1..10, for the review), hold (s), cd (s), test(c) -> null or {text,why,mag,data};
   good: the praise when a called correction is fixed; instead and whyR: what the review says to do and why */
const R=[];const rule=o=>{R.push(Object.assign({hold:1.5,cd:20,max:3,sev:3,kind:"corr"},o));};
const sgnWord=(v,a,b)=>v>0?a:b;
/* takeoff roll */
rule({id:"to-start",kind:"prompt",ph:["roll"],hold:0.3,once:true,test:c=>sim.ctl.thr>0.6?{text:"Full power, smoothly. Eyes outside, feet on the centerline.",why:"Smooth power keeps the nose straight. As speed builds the propeller's left-turning tendencies grow, so you'll need more right rudder."}:null});
rule({id:"to-da",kind:"prompt",ph:["roll","ready"],hold:0.3,once:true,test:c=>c.da>6500?{text:"Density altitude about "+r50(c.da/100)*100+" feet. Expect a long roll and a slow climb.",why:"Thin air means less power, less thrust and a higher true airspeed for the same indicated speed. Don't try to force it off early."}:null});
rule({id:"to-mix",ph:["roll","ready"],hold:2,sev:5,once:true,test:c=>!sim.multi&&c.da>5000&&sim.mixFactor!=null&&sim.mixFactor<0.9&&sim.ctl.thr>0.8?{text:"Mixture is too rich for this density altitude. Lean for best power (N) until the RPM peaks.",why:"At high density altitude a full rich mixture wastes power you need for the takeoff.",mag:1-sim.mixFactor}:null,
  instead:"Lean for best power before the takeoff roll at high density altitude.",whyR:"A full rich mixture above about 5,000 ft density altitude costs takeoff power and lengthens the roll."});
rule({id:"to-cl",grp:"cl",ph:["roll"],hold:0.8,cd:8,sev:4,test:c=>Math.abs(c.lat)>4&&c.o.gs>8?{text:"Drifting "+sgnWord(c.lat,"right","left")+" of the centerline. "+sgnWord(c.lat,"A little left rudder.","Right rudder, small and early."),why:"On the runway your feet steer. Small, early pedal corrections keep you straight; big late ones make you weave.",mag:Math.abs(c.lat)/FT,data:{lat:c.lat/FT}}:null,
  good:"Nice, back on the centerline.",instead:"Keep the nosewheel on the centerline with small, early rudder inputs, adding right rudder as speed builds.",whyR:"Torque, P-factor and the propeller slipstream pull the nose left more and more as you accelerate."});
rule({id:"to-vr",kind:"prompt",ph:["roll"],hold:0,once:true,test:c=>c.ias>=c.vr-2?{text:"Airspeed "+r0(c.ias)+". Rotate: gentle back pressure to about 10 degrees nose up.",why:"Rotate at "+c.vr+" knots and let the airplane fly off. Pulling hard can scrape the tail or lift off too slow."}:null});
rule({id:"to-late",ph:["roll"],hold:2,sev:4,once:true,test:c=>c.ias>c.vr+12?{text:"You're well past rotation speed. Ease back now.",why:"Staying on the runway too long wastes runway and puts a lot of load on the nosewheel.",mag:c.ias-c.vr}:null,
  instead:"Rotate at "+55+" knots with smooth back pressure.",whyR:"A late rotation uses up runway and the nosewheel carries the load at high speed."});
rule({id:"to-abort",ph:["roll"],hold:1,sev:5,once:true,test:c=>c.e&&c.a>c.e.len*0.5&&c.ias<c.vr*0.7&&c.o.gs>10?{text:"Past halfway and only "+r0(c.ias)+" knots. That's an abort: power idle, brakes.",why:"A common rule of thumb: if you don't have about 70 percent of rotation speed by the runway midpoint, stop while you still can.",mag:5}:null,
  instead:"Use an abort point: if you don't have about 70 percent of rotation speed by the midpoint, stop.",whyR:"Deciding before the roll that you'll abort keeps you from flying off the end of the runway."});
/* climb */
rule({id:"cl-early",ph:["climb"],hold:0,sev:5,once:true,test:c=>st.liftIas!=null&&st.liftIas<c.vr-6&&c.agl<50?{text:"You lifted off at "+r0(st.liftIas)+" knots, below rotation speed. Lower the nose a touch and let it accelerate in ground effect.",why:"Lifting off early puts you close to the stall with little control margin.",mag:c.vr-st.liftIas}:null,
  instead:"Let the airplane accelerate to "+55+" knots before rotating, then hold about 10 degrees nose up.",whyR:"An early liftoff happens close to the stall, where a gust or a little extra back pressure can stall the wing."});
rule({id:"cl-pos",kind:"prompt",ph:["climb"],hold:0,once:true,test:c=>c.agl>200?{text:"Positive climb. Pitch for Vy, "+c.vy+" knots. Glance at the engine gauges: oil pressure and temperature in the green.",why:"Vy gives the most altitude in the least time. A quick gauge check catches a problem while the runway is still behind you."}:null});
rule({id:"cl-slow",grp:"spd",ph:["climb","upwind"],hold:2,cd:15,sev:5,test:c=>c.ias<c.vy-6&&c.agl>40&&sim.ctl.thr>0.7&&c.vs>0?{text:"Airspeed "+r0(c.ias)+", below Vy. Lower the nose a little.",why:"In the climb, pitch controls airspeed. Too slow costs climb rate and eats into your stall margin.",mag:c.vy-c.ias,data:{ias:c.ias}}:null,
  good:"That's it, right on Vy.",instead:"Hold the climb attitude that gives Vy ("+74+" knots) and trim for it.",whyR:"Below Vy the airplane climbs worse, not better, and the stall margin shrinks."});
rule({id:"cl-fast",grp:"spd",ph:["climb","upwind"],hold:3,cd:20,sev:3,test:c=>c.ias>c.vy+10&&c.agl>100&&sim.ctl.thr>0.7&&c.vs>0?{text:"Airspeed "+r0(c.ias)+", above Vy. Raise the nose slightly.",why:"Extra speed in the climb trades away climb rate. Find the attitude that gives Vy and trim.",mag:c.ias-c.vy,data:{ias:c.ias}}:null,
  good:"Good, speed's on Vy.",instead:"Raise the nose to the Vy attitude and trim.",whyR:"Every knot above Vy is climb rate you don't get, which matters at high density altitude."});
rule({id:"cl-pwr",ph:["climb"],hold:2,sev:4,cd:30,test:c=>sim.ctl.thr<0.85&&c.agl<900?{text:"Keep full power in the climb.",why:"You need all of it to climb, especially at this elevation.",mag:1-sim.ctl.thr}:null,instead:"Leave full power in until you level off.",whyR:"Reducing power early in the climb costs altitude when you're closest to the ground."});
rule({id:"cl-hdg",grp:"hdg",ph:["climb","upwind"],hold:3,cd:20,sev:3,test:c=>Math.abs(c.drift+c.rel)>9&&Math.abs(c.lat)>30?{text:"Drifting off the runway line. Wings level, pick a point straight ahead, and keep the ball centered.",why:"Climb straight out on the extended centerline: other traffic expects you there.",mag:Math.abs(c.lat)/FT}:null,
  good:"Nice and straight.",instead:"Climb straight out on the extended centerline, correcting for wind drift.",whyR:"Departing traffic is expected on the runway's extended centerline until the crosswind turn."});
rule({id:"ball-r",grp:"ball",ph:["climb","upwind","crosswind","downwind","base","final","turn","air"],hold:3,cd:25,sev:2,test:c=>c.ball>0.08&&!c.wow?{text:"Ball's out to the right. Step on it: more right rudder.",why:"At high power and low speed the propeller yaws the nose left. Uncoordinated flight costs performance and, near a stall, invites a spin.",mag:c.ball*100}:null,
  good:"Ball's centered. Good.",instead:"Keep the ball centered with right rudder whenever you're slow at high power.",whyR:"Uncoordinated flight near the stall is how spins start."});
rule({id:"ball-l",grp:"ball",ph:["climb","upwind","crosswind","downwind","base","final","turn","air"],hold:3,cd:25,sev:2,test:c=>c.ball<-0.08&&!c.wow?{text:"Ball's out to the left. Ease off the right rudder, a touch of left.",why:"Step on the ball: the rudder pedal on the side the ball is on.",mag:-c.ball*100}:null,good:"Ball's centered. Good.",instead:"Step on the ball.",whyR:"Coordinated flight is efficient and keeps you out of a cross-controlled stall."});
/* pattern */
rule({id:"pt-alt",grp:"alt",ph:["downwind"],hold:3,cd:20,sev:3,test:c=>c.patAlt&&Math.abs(c.I.alt-c.patAlt)>100&&(!c.q||c.q.ph==="dw"||c.q.ph==="abeam")?{text:"You're "+r10(Math.abs(c.I.alt-c.patAlt))+" feet "+sgnWord(c.I.alt-c.patAlt,"high","low")+" on downwind. Small pitch change, then trim.",why:"Pattern altitude keeps you where other pilots look for you, and it sets up the same descent every time.",mag:Math.abs(c.I.alt-c.patAlt),data:{dev:c.I.alt-c.patAlt}}:null,
  good:"Good, back at pattern altitude.",instead:"Hold pattern altitude within 100 ft on downwind, trimmed.",whyR:"Same altitude, same spot, same power every time makes the approach repeatable."});
rule({id:"pt-spd",grp:"spd",ph:["downwind"],hold:4,cd:25,sev:2,test:c=>{if(!c.q||c.q.ph!=="dw")return null;const d=c.ias-c.q.ias;return Math.abs(d)>12?{text:"Speed "+r0(c.ias)+" on downwind. Aim for about "+r0(c.q.ias)+": "+(d>0?"a little less power.":"a little more power."),why:"In level flight, power sets the speed once the altitude is held.",mag:Math.abs(d)}:null;},good:"Speed's good."});
rule({id:"pt-abeam",kind:"prompt",ph:["downwind"],hold:0,once:true,test:c=>c.a!=null&&c.a<0&&c.a>-400&&Math.abs(c.lat)>400?{text:"Abeam the numbers. Carb heat on, power back to about 1,500 RPM, hold altitude, flaps 10 below 85 knots, then start down at 75.",why:"Starting the descent from the same point every lap gives you the same picture every lap."}:null});
rule({id:"pt-base",kind:"prompt",ph:["downwind"],hold:0,once:true,test:c=>c.a!=null&&c.a<-Math.abs(c.lat)*0.95&&Math.abs(c.lat)>400?{text:"The threshold is 45 degrees behind the wing. Turn base. Flaps 20, 70 knots.",why:"Turning base at 45 degrees gives a final long enough to get stabilized, without dragging it in from miles out."}:null});
rule({id:"pt-ext",ph:["downwind"],hold:2,sev:3,once:true,test:c=>c.a!=null&&c.a<-Math.abs(c.lat)*1.7-300&&Math.abs(c.lat)>400&&!(window.FATC&&FATC.state()&&FATC.state().extend)?{text:"You're extending the downwind. Turn base soon so the final doesn't get long and low.",why:"A long final usually means dragging it in low with power. Turn when the threshold is about 45 degrees behind you.",mag:-c.a/FT}:null,
  instead:"Turn base when the threshold is about 45 degrees behind your wing.",whyR:"A late base turn makes a long, flat final close to the ground."});
rule({id:"pt-bank",grp:"bank",ph:["base","turn","final","crosswind"],hold:1.2,cd:15,sev:6,test:c=>Math.abs(c.bank)>32&&c.agl<1200&&!c.wow?{text:"Bank is "+r0(Math.abs(c.bank))+" degrees. Keep pattern turns to 30 or less, and don't use rudder to tighten the turn.",why:"Stall speed rises with bank. A steep, skidded base-to-final turn is the classic stall-spin accident.",mag:Math.abs(c.bank),data:{bank:c.bank}}:null,
  good:"Better, shallower.",instead:"Keep pattern turns at 30 degrees of bank or less; if you overshoot final, accept it or go around.",whyR:"Steep, uncoordinated turns close to the ground raise the stall speed exactly when there's no altitude to recover."});
rule({id:"pt-over",ph:["final"],hold:1,sev:5,cd:30,test:c=>c.a<-500&&Math.abs(c.lat)>70&&Math.abs(c.rel)<40&&c.agl>200&&st.lastLeg==="base"&&Math.sign(c.lat)===-st.patSide?{text:"Overshot the centerline. Correct with a normal bank. If it won't line up by 300 feet, go around.",why:"Don't fix an overshoot with steep bank or rudder. A go-around is always an option.",mag:Math.abs(c.lat)/FT}:null,
  instead:"Start the base-to-final turn a little earlier, especially with a tailwind on base; never steepen past 30 degrees to fix an overshoot.",whyR:"Wind on base pushes you through the centerline, and steepening the turn is a stall-spin trap."});
rule({id:"pt-flaps-vfe",ph:["downwind","base","turn","final"],hold:0.5,sev:5,cd:30,test:c=>c.o.flapSet>10&&c.ias>c.vfe+2?{text:"Too fast for that much flap: "+r0(c.ias)+" knots. Slow down below "+c.vfe+" first.",why:"Flaps beyond 10 degrees have a lower speed limit (the white arc).",mag:c.ias-c.vfe}:null,instead:"Slow into the white arc before adding flaps beyond 10 degrees.",whyR:"Flap extension speeds protect the flaps and their tracks."});
/* final approach */
rule({id:"ap-high",grp:"gp",ph:["final"],hold:2,cd:14,sev:4,test:c=>c.gp!=null&&c.gp>0.7&&c.agl>60?{text:"A little high"+(c.papi?": more white on the PAPI":"")+". Reduce power a bit and keep the nose where it gives "+c.vapp+" knots.",why:"On a Cessna-style approach, power controls the glidepath and pitch controls the airspeed. The aim point drifting down the windshield means high.",mag:c.gp,data:{gp:c.gp,agl:c.agl}}:null,
  good:"Back on the glidepath.",instead:"Take out some power early and hold approach speed with pitch until the aim point stops moving in the windshield.",whyR:"High on final turns into a steep, fast approach and a float down the runway."});
rule({id:"ap-low",grp:"gp",ph:["final"],hold:1.5,cd:12,sev:6,test:c=>c.gp!=null&&c.gp<-0.6&&c.agl>40?{text:"Getting low"+(c.papi?": red on the PAPI":"")+". Add some power and hold the attitude.",why:"Low on final puts you close to wires, trees and terrain. The aim point moving up the windshield means you're sinking below the path.",mag:-c.gp,data:{gp:c.gp,agl:c.agl}}:null,
  good:"That's better, on the glidepath.",instead:"Add power as soon as the aim point starts to move up the windshield, and hold approach speed with pitch.",whyR:"Low and slow on final is the most dangerous corner of the approach: obstacles below and little energy to fix it."});
rule({id:"ap-fast",grp:"spd",ph:["final"],hold:2,cd:14,sev:4,test:c=>c.ias>c.vapp+8&&c.agl>40?{text:"Fast: "+r0(c.ias)+" knots. Raise the nose slightly and take out a little power to stay on the path.",why:"Extra speed on final shows up as float in the flare and a long landing.",mag:c.ias-c.vapp,data:{ias:c.ias}}:null,
  good:"Speed's right on "+"target.",instead:"Fly final at "+65+" knots: set the attitude for the speed, then adjust power for the glidepath.",whyR:"Excess speed carries you past the touchdown zone in a long float."});
rule({id:"ap-slow",grp:"spd",ph:["final"],hold:1.5,cd:12,sev:6,test:c=>c.ias<c.vapp-5&&c.agl>30?{text:"Slow: "+r0(c.ias)+" knots. Lower the nose and add power.",why:"Below approach speed the stall margin shrinks fast, especially in a gust or a turn.",mag:c.vapp-c.ias,data:{ias:c.ias}}:null,
  good:"Speed's back on target.",instead:"Hold approach speed with pitch; add power if that makes you low.",whyR:"Slow on final leaves little margin above the stall."});
rule({id:"ap-cl",grp:"cl",ph:["final"],hold:2,cd:14,sev:3,test:c=>Math.abs(c.lat)>18&&c.agl>40&&Math.sign(c.latV)===Math.sign(c.lat)?{text:"Drifting "+sgnWord(c.lat,"right","left")+" of centerline. "+(Math.abs(c.xw||0)>4?"Crab into the wind: turn a few degrees "+sgnWord(c.lat,"left","right")+" and hold it.":"Small bank back toward the centerline."),why:"Track the extended centerline. In a crosswind the nose points a little into the wind so the airplane goes straight.",mag:Math.abs(c.lat)/FT,data:{lat:c.lat/FT}}:null,
  good:"Nice, lined up.",instead:"Use a crab angle into the wind to track the extended centerline.",whyR:"Wind drift on final carries you off the runway line unless the nose points a little into the wind."});
rule({id:"ap-flaps",kind:"prompt",ph:["final"],hold:2,once:true,test:c=>c.o.flapSet<(sim.ac.flapDetents||[0,10,20,30])[c.full]&&c.agl<700&&c.agl>300&&!(Ls.lesson.flapsAs)?{text:"Landing flaps: flaps 30 when you're sure of the runway.",why:"Full flaps let you fly a slower, steeper approach and land shorter."}:null});
rule({id:"ap-aim",kind:"prompt",ph:["final"],hold:2,once:true,test:c=>c.a<-1200&&c.agl>250?{text:"Pick your aim point, the 1,000 foot markers. If it moves up the windshield you're getting low; down, you're high.",why:"The aim point that stays still in the windshield is where you're headed."}:null});
rule({id:"ap-xw",kind:"prompt",ph:["final"],hold:1,once:true,test:c=>Math.abs(c.xw||0)>5?{text:"Crosswind from the "+sgnWord(c.xw,"left","right")+". Crab to stay on the centerline. In the flare, switch to a slip: "+sgnWord(c.xw,"left","right")+" wing down, opposite rudder to line up the nose.",why:"Touching down with the airplane moving sideways loads the gear sideways. The slip removes the drift."}:null});
rule({id:"ap-mtn",kind:"prompt",ph:["final"],hold:1,once:true,test:c=>c.da>8000?{text:"Same indicated airspeed as at home. The groundspeed will look fast; don't slow down because of it.",why:"Thin air means a higher true airspeed for the same indicated airspeed. Slowing down to match the picture is how pilots stall on short final in the mountains."}:null});
/* the stabilized approach gate */
rule({id:"gate",kind:"gate",ph:["final"],hold:0,once:true,test:c=>{const G=st.gateFt||300;if(!(c.agl<G&&c.agl>G-120))return null;const bad=[];
    if(c.ias>c.vapp+10)bad.push("fast ("+r0(c.ias)+" kt)");if(c.ias<c.vapp-5)bad.push("slow ("+r0(c.ias)+" kt)");if(c.gp!=null&&Math.abs(c.gp)>1)bad.push(c.gp>0?"high":"low");if(Math.abs(c.lat)>30)bad.push("off centerline");if(c.vs<-1000)bad.push("sinking "+r50(-c.vs)+" fpm");if(Math.abs(c.bank)>15)bad.push("still turning");
    st.gate={ok:!bad.length,bad,ft:G,t:sim.t};return bad.length?{text:"Not stabilized at "+G+" feet: "+bad.join(", ")+". Go around: full power, carb heat off, pitch for Vy, flaps up in stages.",why:"A stabilized approach is on speed, on the glidepath, lined up and in a normal descent by the gate. If it isn't, the go-around is the safe choice, not a failure.",mag:bad.length*3,urgentSay:true}
      :{text:"Stabilized at "+G+": on speed, on the glidepath, lined up. Nice.",why:null,positive:true};},sev:7,
  instead:"Be on speed, on the glidepath and lined up by "+300+" ft above the runway, or go around.",whyR:"Most landing accidents start with an unstabilized approach that the pilot kept flying."});
/* flare and touchdown */
rule({id:"fl-eyes",kind:"prompt",ph:["final","flare"],hold:0,once:true,test:c=>c.agl<40&&c.a>-400?{text:"Power to idle over the threshold. Eyes to the far end of the runway.",why:"Looking far ahead lets you judge height and sink with your peripheral vision."}:null});
rule({id:"fl-hold",kind:"prompt",ph:["flare"],hold:0,once:true,test:c=>c.agl<14?{text:"Round out... hold it off, hold it off.",why:"Keep easing back so the airplane settles onto the mains as it runs out of speed."}:null});
rule({id:"fl-high",ph:["flare"],hold:1.2,sev:5,once:true,test:c=>c.agl>12&&c.agl<35&&c.vs>-150&&c.ias<c.vapp-6?{text:"You've leveled off too high. Hold this attitude and let it settle; a touch of power if it starts to drop.",why:"Flaring high runs you out of speed above the runway, then it drops in hard.",mag:c.agl,data:{agl:c.agl}}:null,
  instead:"Start the round-out lower, about 10 to 20 ft, and keep easing back as it sinks.",whyR:"A flare that's too high runs out of airspeed above the runway and the airplane drops in."});
rule({id:"fl-balloon",ph:["flare","final"],hold:0.4,sev:6,once:true,test:c=>st.flareSeen&&c.vs>150&&c.agl<40&&c.agl>3?{text:"Ballooned. Hold the pitch, don't shove it forward. If it's big or you're slow, power and go around.",why:"Pulling too fast in the flare makes the airplane climb. Pushing over from there causes a hard nose-first landing.",mag:c.vs/50,data:{vs:c.vs,agl:c.agl}}:null,
  instead:"Make the round-out a smooth, continuous pull matched to the sink rate, not a yank.",whyR:"An abrupt flare converts speed into a climb, leaving you high and slow over the runway."});
rule({id:"fl-float",ph:["flare"],hold:0.5,sev:5,once:true,test:c=>c.a>c.aim+122&&c.agl>2&&st.flareT>4?{text:"Floating long, past the touchdown zone. If you're past the halfway point, go around.",why:"Floating usually comes from extra speed on final. Don't force it onto the runway.",mag:(c.a-c.aim)/FT,data:{beyond:(c.a-c.aim)/FT}}:null,
  instead:"Cross the threshold on speed, not fast, with the power at idle, and it won't float.",whyR:"Extra speed bleeds off slowly in ground effect, so the airplane floats past the touchdown zone."});
rule({id:"fl-sink",kind:"urgent",ph:["flare","final"],hold:0.2,sev:6,once:true,test:c=>c.agl<8&&c.agl>1&&c.vs<-520&&c.a>-300?{text:"Sinking fast. Flare now: back pressure!",why:"Arrest the sink with back pressure; add power if the speed is low.",mag:-c.vs/100,data:{vs:c.vs}}:null,
  instead:"Begin the round-out at about 10 to 20 ft and keep easing back as the runway comes up.",whyR:"A late or missing flare lands the airplane at full descent rate."});
rule({id:"stall",grp:"stall",kind:"urgent",ph:["climb","upwind","crosswind","downwind","base","turn","final","air"],hold:0.3,cd:6,sev:8,test:c=>c.o.stallWarn&&!c.wow&&c.agl>20?{text:"Stall warning! Lower the nose, full power, wings level.",why:"The horn means you're close to the critical angle of attack. Reduce the angle of attack first; power second.",mag:10,data:{ias:c.ias,agl:c.agl}}:null,
  good:"Good recovery.",instead:"Watch airspeed and the angle of attack; lower the nose at the first sign of the stall warning.",whyR:"A stall close to the ground leaves no room to recover."});
/* rollout */
rule({id:"ro-cl",grp:"cl",ph:["rollout"],hold:0.8,cd:8,sev:3,test:c=>Math.abs(c.lat)>4&&c.o.gs>10?{text:"Keep it on the centerline with rudder.",why:"You're still flying the airplane until it's stopped. As the rudder loses authority, steer with the nosewheel and brakes.",mag:Math.abs(c.lat)/FT}:null,good:"Nice, centered.",instead:"Keep flying the airplane on the rollout: rudder for the centerline.",whyR:"Loss of directional control on the rollout is a common accident."});
rule({id:"ro-tips",kind:"prompt",ph:["rollout"],hold:0.5,once:true,test:c=>c.o.gs<50?{text:"Hold the centerline. Gentle braking, and flaps up once you've slowed."+(Math.abs(c.xw||0)>5?" Aileron into the wind as you slow.":""),why:"Flaps up puts the weight on the wheels so the brakes work better. Aileron into the wind keeps the upwind wing down."}:null});

/* ---------- the engine ---------- */
function newState(){return {ph:null,phT:0,lap:0,once:{},rs:{},last:{t:-99,urgent:-99,pos:-99},airborneOnce:false,depart:false,liftIas:null,flareSeen:false,flareT:0,lastLeg:null,patSide:-1,gateFt:300,touches:0,bounced:false,goArounds:0,crashLogged:false,demoLast:null};}
function record(r,res,c,said){const ev={t:sim.t,rule:r.id,kind:r.kind,sev:r.sev,text:res.text,why:res.why||"",instead:r.instead||"",whyR:r.whyR||res.why||"",mag:res.mag||0,ph:st.ph,said:!!said,positive:!!res.positive,
    s:{ias:r0(c.ias),agl:r0(c.agl),alt:r0(c.I.alt),vs:r0(c.vs),bank:r0(c.bank),pitch:+c.pitch.toFixed(1),lat:c.lat!=null?r0(c.lat/FT):null,gp:c.gp!=null?+c.gp.toFixed(2):null,a:c.a!=null?r0(c.a/FT):null},data:res.data||null,li:Ls.log?Ls.log.length:0};
  (Ls.coachEv=Ls.coachEv||[]).push(ev);return ev;}
C.event=function(o){if(!Ls||!sim)return null;const c=ctx();const ev=record({id:o.rule||"event",kind:o.kind||"event",sev:o.sev||5,instead:o.instead,whyR:o.whyR},{text:o.text,why:o.why,mag:o.mag,data:o.data,positive:o.positive},c,false);if(o.t!=null)ev.t=o.t;return ev;};
function fire(r,res,c,dry){const lv=C.level;const urgent=r.kind==="urgent"||res.urgentSay;const prompt=r.kind==="prompt";const pos=res.positive;
  let say=!C.demo&&!C.tk&&lv!=="quiet";if(lv==="corr"&&(prompt||pos))say=false;
  const rs=st.rs[r.id]||(st.rs[r.id]={n:0,said:0,lastT:-99,on:0,calledAt:null,fixT:0});if(say&&rs.said>=r.max)say=false;
  /* the instructor would speak but has just spoken: wait for a gap instead of dropping it (the condition must still hold) */
  const gap=sim.t-st.last.t;if(say&&!urgent&&gap<(prompt?4:6))return "wait";if(say&&urgent&&sim.t-st.last.urgent<2)return "wait";if(dry)return say?"say":"log";
  record(r,res,c,say);rs.n++;rs.lastT=sim.t;
  if(say){rs.said++;rs.calledAt=sim.t;st.last.t=sim.t;if(urgent)st.last.urgent=sim.t;show(res.text,res.why,urgent?"warn":pos?"good":"",null);speak(res.text,urgent);
    if(r.grp)for(const o of R)if(o.grp===r.grp&&o!==r){const q=st.rs[o.id]||(st.rs[o.id]={n:0,said:0,lastT:-99,on:0,calledAt:null,fixT:0});q.block=sim.t+8;}}
  return say?"said":"logged";}
function runRules(c,dt){const ready=[];
  for(const r of R){if(!r.ph.includes(st.ph))continue;const key=r.id+":"+st.lap;if(r.once&&st.once[key])continue;
    const rs=st.rs[r.id]||(st.rs[r.id]={n:0,said:0,lastT:-99,on:0,calledAt:null,fixT:0});let res=null;try{res=r.test(c);}catch(e){res=null;}
    if(res){rs.on+=dt;rs.fixT=0;if(rs.on>=r.hold&&sim.t-rs.lastT>=r.cd&&!(rs.block>sim.t))ready.push({r,res,key});}
    else{rs.on=0;/* praise a fix: the call was spoken, the condition has been clear for 2 s, within 25 s of the call */
      if(r.good&&rs.calledAt!=null){rs.fixT+=dt;if(rs.fixT>2){const ok=sim.t-rs.calledAt<25&&sim.t-st.last.pos>15&&C.level==="coach"&&!C.demo&&!C.tk&&sim.t-st.last.t>3;
          if(ok){st.last.pos=sim.t;st.last.t=sim.t;show(r.good,null,"good");speak(r.good,false);record(r,{text:r.good,positive:true},c,true);}rs.calledAt=null;}}}}
  /* most important first: urgent, then severity; a blocked group partner can't speak in the same tick */
  ready.sort((a,b)=>((b.r.kind==="urgent")-(a.r.kind==="urgent"))||(b.r.sev-a.r.sev));
  for(const x of ready){const rs=st.rs[x.r.id];if(rs.block>sim.t)continue;const out=fire(x.r,x.res,c);if(out==="wait")continue;if(x.r.once)st.once[x.key]=true;}}
/* touchdown, bounce, go-around and crash bookkeeping */
function moments(c,dt){const s=sim;
  if(!c.wow&&c.agl>15&&st.ph!=="ready"&&!st.airborneOnce&&st.wasRolling){st.airborneOnce=true;st.depart=true;C.event({rule:"liftoff",kind:"moment",sev:0,text:"Liftoff at "+r0(c.ias)+" kt"});}
  if(st.ph==="roll")st.wasRolling=true;if(!c.wow&&st.wasRolling&&st.liftIas==null)st.liftIas=c.ias;
  if(st.ph==="flare"){st.flareSeen=true;st.flareT+=dt;}
  if(!c.wow&&c.agl>3)st.airSpell=(st.airSpell||0)+dt;
  if(s.lastTouch&&s.lastTouch!==st.lastTouch&&st.touches>0&&!(st.airSpell>1.2)){st.lastTouch=s.lastTouch;st.lastTouchAt=s.t;}
  if(s.lastTouch&&s.lastTouch!==st.lastTouch){st.lastTouch=s.lastTouch;st.touches++;st.airSpell=0;const t=s.lastTouch,e=Ls.rw;
    if(st.airborneOnce||st.startAir){let along=null,lat=null;if(e&&t.rwId&&t.rwId.r===e.R.r){along=((t.x-e.x)*e.ux+(t.z-e.z)*e.uz-(e.dt||0))/FT;lat=(-(t.x-e.x)*e.uz+(t.z-e.z)*e.ux)/FT;}
      const nose=(t.first||[]).some(n=>/nose/i.test(n));const drift=Math.abs(hd(t.track,t.hdg));const aimFt=c.aim?(c.aim-(e.dt||0))/FT:1000;const beyond=along!=null?along-aimFt:null;
      st.td={vs:t.vs,along,lat,beyond,nose,drift,t:s.t};const good=t.vs<300&&!nose&&(beyond==null||(beyond>-200&&beyond<400))&&drift<5;
      const parts=["Touchdown at "+r0(t.vs)+" fpm"+(beyond!=null?", "+r50(Math.abs(beyond))+" ft "+(beyond>=0?"past":"short of")+" the aim point":"")+(drift>=5?", drifting "+r0(drift)+"°":"")+(nose?", nosewheel first":"")+"."];
      const ev=C.event({rule:"touchdown",kind:"moment",sev:good?0:(t.vs>500?7:nose?6:beyond!=null&&beyond>400?5:beyond!=null&&beyond<-200?6:drift>=5?5:3),text:parts[0],positive:good,
        instead:t.vs>500?"Keep easing back in the flare so the airplane settles at a low sink rate.":nose?"Hold the nose off: the mains touch first, nosewheel last.":beyond!=null&&beyond>400?"Cross the threshold on speed with power at idle so the airplane doesn't float.":beyond!=null&&beyond<-200?"Keep the aim point fixed in the windshield; add power if it moves up.":drift>=5?"Use a sideslip in the flare: upwind wing down, opposite rudder to line up.":"",
        whyR:t.vs>500?"A hard landing can damage the gear and usually comes from a high or late flare.":nose?"Landing on the nosewheel can cause wheelbarrowing or a porpoise.":beyond!=null&&beyond>400?"A long float eats the runway you need to stop.":beyond!=null&&beyond<-200?"Landing short puts you in the undershoot area, where obstacles are.":drift>=5?"Touching down while drifting puts side loads on the gear and can cause a loss of control.":"",mag:t.vs/100,data:st.td});
      if(!C.demo&&!C.tk&&C.level!=="quiet"){const txt=good?"Nice landing: on the mains, near the aim point.":t.vs>500?"That was firm. Next time keep easing back as it sinks.":nose?"Landed on the nosewheel. Hold the nose off longer.":beyond!=null&&beyond>400?"Landed long. Watch the speed over the threshold.":drift>=5?"Touched down drifting. Use the slip in the flare.":"Down. Keep it straight.";
        if(C.level==="coach"||!good){show(txt,null,good?"good":"");speak(txt,false);st.last.t=sim.t;}}}
    st.lastTouchAt=s.t;}
  if(st.lastTouchAt!=null&&!c.wow&&s.t-st.lastTouchAt<2.5&&c.agl>3&&!st.bounced&&st.touches>0&&sim.ctl.thr<0.6){st.bounced=true;const ev=C.event({rule:"bounce",kind:"moment",sev:7,text:"Bounced to about "+r0(c.agl)+" ft after touchdown.",instead:"Hold the landing attitude; for a big bounce, full power and go around.",whyR:"Pushing forward after a bounce leads to a nose-first impact. A small bounce settles if you hold the attitude.",mag:c.agl});
    if(!C.demo&&C.level!=="quiet"&&!C.tk){const t="Bounce! Hold the attitude. If it's big, full power and go around.";show(t,"Don't push forward after a bounce.","warn");speak(t,true);st.last.t=st.last.urgent=sim.t;}}
  if(c.wow)st.lastWow=s.t;
  /* go-around: full power and climbing from low on final */
  if((st.ph==="final"||st.ph==="flare"||st.ph==="upwind")&&sim.ctl.thr>0.9&&c.vs>200&&c.agl<500&&!st.ga&&st.flown){st.ga=true;st.goArounds++;
    C.event({rule:"goaround",kind:"moment",sev:0,positive:true,text:"Go-around from "+r0(c.agl)+" ft."});if(!C.demo&&!C.tk&&C.level!=="quiet"){const t="Good decision. Pitch for Vy, flaps 20 then up in stages, climb straight out.";show(t,"A go-around is a normal maneuver. Power first, then pitch, then clean up.","good");speak(t,false);st.last.t=sim.t;}}
  if(st.ph==="final")st.flown=true;if(st.ga&&(c.agl>700||st.ph==="downwind"||st.ph==="crosswind")){st.ga=false;}
  if(s.crashed&&!st.crashLogged){st.crashLogged=true;C.event({rule:"crash",kind:"moment",sev:10,text:"The flight ended: "+s.crashed+".",instead:"",whyR:""});}}

/* ---------- safety takeover ---------- */
function checkTakeover(c){if(!C.takeover||C.level!=="coach"||C.demo||C.tk||c.wow||!Ls||Ls.lesson.noTakeover)return;if(sim.t<3)return;
  const nearRw=c.e&&Math.abs(c.lat)<90&&c.a>-400&&c.a<c.e.len&&Math.abs(c.rel)<30;
  const stallDev=(c.o.stalled>0.15||(c.o.stallWarn&&c.ias<c.vs1+2&&c.vs<-200))&&c.agl<500&&!(nearRw&&c.agl<25&&c.vs>-700);
  const ground=c.agl<250&&c.vs<-1500||c.agl<400&&Math.abs(c.bank)>55||(c.agl<120&&c.vs<-900&&!nearRw);
  if(stallDev||ground)C.takeOver(stallDev?"stall":"crash",c);}
C.takeOver=function(why,c){c=c||ctx();C.tk={why,t:0,ph:"unload",agl0:c.agl,t0:sim.t};AP.reset();C.ctl=AP.recover;
  const txt="My airplane.";show(txt,why==="stall"?"A stall was developing "+r0(c.agl)+" feet above the ground. I'm lowering the nose and adding full power.":"We were about to hit the ground. I'm leveling the wings and climbing.","warn");sayQ=[];speak(txt+(why==="stall"?" Nose down, full power.":" Wings level, climbing."),true);st.last.t=st.last.urgent=sim.t;
  const ev=C.event({rule:"takeover",kind:"moment",sev:10,text:"Instructor took the controls at "+r0(c.agl)+" ft AGL: "+(why==="stall"?"a stall was developing (airspeed "+r0(c.ias)+" kt, sinking "+r50(-c.vs)+" fpm).":"impact was imminent (sinking "+r50(-c.vs)+" fpm, bank "+r0(c.bank)+"°)."),
    instead:why==="stall"?"Close to the ground, keep the airspeed up and the bank shallow; at the first stall warning lower the nose and add power.":"Keep the bank shallow and the descent rate normal close to the ground; go around early.",whyR:"Low altitude leaves no room to recover from a stall or a steep descent.",mag:10});
  C.tk.ev=ev;if(Ls)Ls.note("Your instructor took the airplane at "+r0(c.agl)+" ft above the ground ("+(why==="stall"?"stall developing":"ground contact imminent")+") and handed it back after the recovery.",true);syncButtons();};
C.handBack=function(){if(!C.tk)return;const T=C.tk;C.tk=null;C.ctl=null;sim.ctl.elev=0;const txt="Your airplane.";show(txt,"Climbing at Vy, wings level. Take it from here: pitch for "+((sim.ac&&sim.ac.vy)||74)+" knots.","good");speak(txt,true);
  if(T.ev)T.ev.handBack=sim.t;C.event({rule:"handback",kind:"moment",sev:0,text:"Instructor handed the controls back after "+r0(sim.t-T.t0)+" s."});syncButtons();};

/* ---------- Show me: the instructor flies it ---------- */
const DEMO={roll:"I'm adding full power smoothly and keeping us on the centerline with my feet. More right rudder as we speed up.",
  rotate:"There's rotation speed. Gentle back pressure, nose up about ten degrees, and we let it fly off.",
  climb:"Positive climb. I'm holding the Vy attitude, about 74 knots, and keeping the ball centered. Engine gauges green.",
  level:"Leveling off: nose down to the cruise attitude, let it speed up, then reduce the power.",
  dw:"On downwind at pattern altitude, parallel to the runway. I'm holding altitude and about 90 knots.",
  abeam:"Abeam the numbers: carb heat on, power back to about 1,500 RPM. I hold altitude while it slows, flaps 10 below 85.",
  descend:"Now a gentle descent at 75 knots. Pitch for airspeed; power for the descent rate.",
  base:"The threshold is 45 degrees behind us, so I turn base. Flaps 20, 70 knots, and I keep descending.",
  final:"Turning final, lined up with the centerline. Flaps 30, 65 knots. Pitch holds the speed, power holds the glidepath. The aim point stays still in the windshield.",
  flare:"Power idle over the threshold, eyes to the far end. Rounding out, and I hold it off while it slows.",
  rollout:"Mains first, then the nose. Keep it on the centerline with the rudder, gentle brakes, flaps up."};
C.startDemo=function(){if(!sim||!Ls||!Ls.rw)return false;const G=GH();if(!G)return false;
  const P=G.auto(sim,Ls,Ls.lesson.ghostKind);if(!P){show("I can't demonstrate this one from here.",null,"");return false;}G.set(P,"demo");G.on=true;
  C.demo=true;Ls.demo=true;Ls.lesson=Object.assign({},Ls.lesson,{steps:[],_demoOf:Ls.lesson});AP.reset();C.ctl=AP.follow;st.demoLast=null;
  if(!sim.multi&&sim.mixOpt!=null&&sim.out.da>3000)sim.ctl.mix=Math.min(1,sim.mixOpt+0.02);
  show("Watch me fly it first. I'll talk you through it.","Follow along on the instruments and out the window. Press Your turn when you're ready.","demo");speak("My airplane. Watch me fly it first, and I'll talk you through it.",false);syncButtons();return true;};
function demoTick(dt){const G=GH();if(!G||!G.path)return;const q=G.ideal();if(!q)return;const ph=sim.wow&&!st.airborneOnce?(q.ph==="rotate"?"rotate":"roll"):q.ph;
  if(ph!==st.demoLast&&DEMO[ph]&&!(ph==="descend"&&st.demoLast==="base")){st.demoLast=ph;show(DEMO[ph],null,"demo");speak(DEMO[ph],false);}
  const done=(sim.wow&&st.airborneOnce&&sim.out.gs<3)||(G.path.kind==="takeoff"&&G.done())||G.done()&&!sim.wow;if(done&&!C.demoOffer)offerTurn();}
function offerTurn(){C.demoOffer=true;const b=el("div",{class:"b"},el("button",{class:"tb",text:"Your turn",onclick:e=>{e.stopPropagation();C.yourTurn();}}),el("button",{class:"tb",text:"Watch again",onclick:e=>{e.stopPropagation();C.pendingDemo=true;C.demoOffer=false;GS.sim._restart&&GS.sim._restart();}}));
  show("That's how it's done. Your turn: same start, the ghost will fly it ahead of you.",null,"demo",b);speak("That's how it's done. Your turn.",false);cbT=1e9;}
C.yourTurn=function(){C.demoOffer=false;C.demo=false;C.ctl=null;C.pendingTurn=true;if(GS.sim._restart)GS.sim._restart();};

/* ---------- options panel ---------- */
C.options=function(){if(!ui)return;let p=ui.view.querySelector(".fs-ipop");if(p){p.remove();return;}const G=GH();
  const lvl=el("select",{onchange:e=>{C.setLevel(e.target.value);}},Object.keys(LV).map(k=>{const o=el("option",{value:k,text:LV[k]});if(k===C.level)o.selected=true;return o;}));
  const mode=el("select",{onchange:e=>{G.mode=e.target.value;G.save();syncButtons();}},[["wait","Wait for me (keyed to your progress)"],["lead","Lead (flies on its own clock)"]].map(([k,t])=>{const o=el("option",{value:k,text:t});if(G.mode===k)o.selected=true;return o;}));
  const lv=el("span",{class:"mono",text:G.lead+" s"});const lead=el("input",{type:"range",min:2,max:10,step:1,value:G.lead,oninput:e=>{G.lead=+e.target.value;lv.textContent=G.lead+" s";G.save();syncButtons();}});
  const cbx=(lab,val,fn)=>{const i=el("input",{type:"checkbox",style:"width:auto"});i.checked=!!val;i.onchange=()=>fn(i.checked);return el("label",null,i,lab);};
  p=el("div",{class:"fs-ipop",onpointerdown:e=>e.stopPropagation()},el("h4",{text:"Instructor"}),
    el("label",null,"Coaching ",lvl),
    cbx("Take the controls on a low stall or if a crash is imminent",C.takeover,v=>{C.takeover=v;C.save();}),
    el("div",{style:"display:flex;gap:6px;margin:8px 0"},el("button",{class:"tb",text:"Show me",onclick:()=>{p.remove();C.showMe();}}),el("button",{class:"tb",text:G.on?"Hide ghost":"Show ghost",onclick:()=>{C.toggleGhost();p.remove();}})),
    el("h4",{text:"Ghost airplane",style:"margin-top:8px"}),el("label",null,"Mode ",mode),el("label",null,"Ahead ",lead,lv),
    cbx("Gates on final",G.gates,v=>{G.gates=v;G.save();}),cbx("Path ribbon",G.ribbon,v=>{G.ribbon=v;G.save();}),
    el("p",{class:"small",text:"Keys: W ghost on or off, Shift+W Lead or Wait, D coaching level. The ghost flies this course's training pattern with simulator speeds; follow your instructor and POH in the real airplane."}),
    el("button",{class:"tb",text:"Close",onclick:()=>p.remove()}));ui.view.append(p);};
C.setLevel=function(l,auto){if(!LV[l])return;C.level=l;if(!auto){C.pref=l;C._userLevel=true;C.save();}syncButtons();if(sim)show("Coaching: "+LV[l]+".",l==="quiet"?"I'll stay quiet and save my notes for the debrief.":l==="corr"?"I'll only speak up when something needs fixing.":"I'll talk you through it and point out what to fix.","");};
C.toggleGhost=function(force){const G=GH();if(!G)return;const on=force!=null?force:!G.on;if(on&&!G.path&&sim&&Ls){const P=G.auto(sim,Ls,Ls.lesson.ghostKind);if(!P){show("No ghost from here. It flies takeoffs, the pattern and landings: start on the runway, the downwind or final.",null,"");G.on=false;syncButtons();return;}G.set(P,"manual");}
  G.on=on;syncButtons();};
C.showMe=function(){C.pendingDemo=true;if(GS.sim._restart)GS.sim._restart();};
window.addEventListener("keydown",e=>{if(!document.querySelector(".fsim .view")||!sim)return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==="KeyW"){e.preventDefault();if(e.shiftKey){const G=GH();G.mode=G.mode==="lead"?"wait":"lead";G.save();syncButtons();show("Ghost: "+(G.mode==="lead"?"Lead, "+G.lead+" s ahead on its own clock.":"Wait for me, "+G.lead+" s ahead of your progress."),null,"");}else C.toggleGhost();}
  else if(e.code==="KeyA"&&!e.shiftKey){e.preventDefault();const k=Object.keys(LV);C.setLevel(k[(k.indexOf(C.level)+1)%k.length]);}},true);

/* ---------- lifecycle, called from sim-ui ---------- */
C.onStart=function(s,L,u){sim=s;Ls=L;ui=u;st=newState();C.ctl=null;C.tk=null;C.demo=false;C.demoOffer=false;sayQ=[];Ls.coachEv=[];const G=GH();
  st.startAir=!s.wow;if(!s.wow){st.airborneOnce=true;}st.patSide=Ls.rw&&Ls.rw.tp==="R"?1:-1;st.gateFt=Ls.lesson.gateFt||300;
  if(G){G.set(null);const tut=!!Ls.lesson.tutorial;G.on=tut?Ls.lesson.ghost!==false:false;if(G.on||C.pendingDemo){const P=G.auto(s,L,L.lesson.ghostKind);if(P)G.set(P,"lesson");else G.on=false;}}
  C.level=Ls.lesson.group==="checkride"?"quiet":(Ls.lesson.tutorial||C._userLevel)?C.pref:"quiet";
  mountUI();if(cb){cb.className="fs-cb idle";}
  /* offer Show me in the brief of the tutorial lessons, and start a pending demo or turn */
  const dlg=ui&&ui.view&&ui.view.parentNode&&ui.view.parentNode.querySelector(".dlg .card");const start=dlg&&[...dlg.querySelectorAll("button")].find(b=>b.textContent==="Start flying");
  if(C.pendingDemo&&start){C.pendingDemo=false;setTimeout(()=>{start.click();C.startDemo();},0);return;}
  if(C.pendingTurn){C.pendingTurn=false;if(G&&!G.on){const P=G.auto(s,L,L.lesson.ghostKind);if(P){G.set(P,"turn");G.on=true;}}if(C.level==="quiet")C.level=C.pref==="quiet"?"coach":C.pref;if(start)setTimeout(()=>{start.click();show("Your airplane. Follow the ghost and I'll coach you.",null,"good");speak("Your airplane. Follow the ghost, and I'll coach you.",false);},0);syncButtons();return;}
  if(start&&Ls.lesson.demo!==false&&Ls.rw&&(Ls.lesson.tutorial||Ls.lesson.offerDemo)){const b=el("button",{class:"btn",text:"Show me first",onclick:()=>{start.click();C.startDemo();}});start.after(b);}};
C.update=function(s,dt,L){if(!L||L!==Ls||!st||!s)return;const G=GH();if(G&&G.path)G.update(s,dt);
  if(G&&G.path&&G.offT>10&&!C.demo){/* off the path for a while: rebuild from where you are when it makes sense */const P=G.auto(s,L);if(P&&P.kind!==G.path.kind||P&&G.offT>20){G.set(P,"rebuild");}}
  if(G&&!G.path&&G.on&&!C.demo){st.rbT=(st.rbT||0)+dt;if(st.rbT>2){st.rbT=0;const P=G.auto(s,L);if(P)G.set(P,"auto");}}
  if(G&&G.path&&G.done()&&s.wow&&s.out.gs<3&&!C.demo&&G.path.kind!=="takeoff"){st.doneT=(st.doneT||0)+dt;if(st.doneT>3){st.doneT=0;G.set(null);}}
  pumpSpeech();tickBanner(dt);
  st.acc=(st.acc||0)+dt;if(st.acc<0.2)return;const step=st.acc;st.acc=0;
  const c=ctx();const ph=phaseOf(c);if(ph!==st.ph){if(["downwind","base","crosswind","final","upwind"].includes(st.ph))st.lastLeg=st.ph;
    if((ph==="roll"&&st.ph!=="roll")||(ph==="downwind"&&st.lastLeg!=="downwind"&&st.ph!=="downwind"&&st.lap>=0&&(st.ph==="crosswind"||st.ph==="turn"||st.ph==="upwind"))){st.lap++;}
    if(ph==="flare"){st.flareT=0;}st.ph=ph;st.phT=0;}else st.phT+=step;
  if(st.ph==="roll"||st.ph==="ready"){if(st.lastTouch&&s.out.gs<3){/* a new takeoff after a full stop */st.airborneOnce=false;st.wasRolling=false;st.liftIas=null;st.flareSeen=false;st.bounced=false;st.touches=0;st.flown=false;}}
  moments(c,step);
  if(C.demo){demoTick(step);syncButtons();return;}
  if(C.tk){syncButtons();return;}
  checkTakeover(c);if(C.tk)return;
  runRules(c,step);};
C.state=()=>({sim,Ls,st,level:C.level,demo:C.demo,tk:C.tk,msg:C.msg});
C.rules=R;
})();
