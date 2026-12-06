/* Ground School flight simulator: electrical system (window.FELEC).
   A simplified DC model per airplane type: alternator(s) or starter-generators, one battery, one bus.
   It tracks load, battery state of charge, bus voltage, and the ammeter (battery charge or discharge).
   When the bus dies: radios and transponder go dead (FATC radio failed state), electric flaps and gear motors stop,
   the GPS goes dark (sim-gps.js) and the panel goes dark at night.
   ALL FIGURES BELOW ARE SIMULATOR VALUES for training, not from any POH or wiring diagram.
   Simplifications: one bus, no circuit breaker panel except the alternator field breaker, no essential-bus feeds. */
(function(){
"use strict";
const E={};window.FELEC=E;
E.drainScale=1;               /* test hook: multiply battery drain */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* ---------- per-type profiles (simulator values) ---------- */
const BASE={volt:28,nAlt:1,altA:60,batAh:25,gen:false,base:5,radios:3.5,xpdr:1.5,gps:1.2,landing:8,nav:2.5,strobe:3,beacon:1.5,pitot:6,panel:2,flapA:7,gearA:0,altName:"ALT"};
const PROF={
  c172:{label:"172S: one 60 A alternator, one battery (simulator values)"},
  c182:{label:"182: one 60 A alternator, one battery (simulator values)"},
  c182rg:{gearA:15,label:"R182: one 60 A alternator, one battery, electric gear pump (simulator values)"},
  t182:{label:"T182: one 60 A alternator, one battery (simulator values)"},
  c310:{nAlt:2,altA:50,base:8,landing:9,pitot:8,flapA:10,gearA:20,label:"310: two 50 A alternators, one battery (simulator values)"},
  dhc6:{nAlt:2,altA:200,gen:true,batAh:40,base:15,radios:5,landing:10,pitot:9,flapA:12,altName:"GEN",label:"Twin Otter: two 200 A starter-generators, one battery (simplified, simulator values)"}
};
const prof=sim=>Object.assign({},BASE,PROF[(sim&&sim.ac&&sim.ac.id)||"c172"]||PROF.c172);
E.profile=prof;
/* battery open-circuit voltage by state of charge (simulator curve for a 24 V lead-acid pack) */
const OCV=[[0,16],[0.05,19],[0.1,21.5],[0.2,23.2],[0.5,24.3],[0.8,24.9],[1,25.3]];
function ocv(s){s=clamp(s,0,1);for(let i=1;i<OCV.length;i++)if(s<=OCV[i][0]){const a=OCV[i-1],b=OCV[i];return a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0]);}return OCV[OCV.length-1][1];}
const R_INT=0.03;             /* battery internal resistance, ohms (sim value) */
const LOW_V=24.5,AVI_DROP=18,AVI_PICK=20,MOTOR_MIN=16,BUS_DEAD=14; /* sim values */
const isNight=()=>{const R=window.FWORLD&&FWORLD.R;return R&&R.tod==="night"?1:R&&R.tod==="dusk"?0.5:0;};
/* ---------- state ---------- */
function init(sim){const P=prof(sim);const n=isNight();
  const st={sim,P,t:0,batt:true,altSw:Array(P.nAlt).fill(true),avi:true,
    sw:{pitot:false,landing:false,nav:n>0,strobe:false,beacon:true,panel:true},
    fail:{alt:Array(P.nAlt).fill(false),field:Array(P.nAlt).fill(false),batt:false},
    soc:0.95,V:0,ammeter:0,load:0,cap:0,altOut:[],busOn:true,aviPwr:true,motors:true,low:false,lastFlap:null,lastGear:null,toastT:0};
  return st;}
E.state=function(sim){sim=sim||E.cur;if(!sim)return null;if(!sim.elec||sim.elec.sim!==sim)sim.elec=init(sim);return sim.elec;};
/* ---------- load and engine helpers ---------- */
function engineFrac(sim,P,i){/* how hard engine i can drive its alternator, 0 to 1 */
  if(sim.multi&&sim.out&&sim.out.engs){const e=sim.out.engs[i];if(!e||!e.running)return 0;if(P.gen)return clamp(((e.ng||0)-45)/10,0,1);return clamp((e.rpm-900)/500,0,1);}
  if(!sim.eng||!sim.eng.running)return 0;return clamp((sim.eng.rpm-900)/500,0,1);}
function loads(st,sim){const P=st.P,s=st.sw,n=isNight(),L={};
  L.base=P.base;if(st.aviPwr&&st.avi){L.radios=P.radios;L.xpdr=P.xpdr;L.gps=P.gps;}
  if(s.landing)L.landing=P.landing;if(s.nav)L.nav=P.nav;if(s.strobe)L.strobe=P.strobe;if(s.beacon)L.beacon=P.beacon;if(s.pitot)L.pitot=P.pitot;if(s.panel&&n>0)L.panel=P.panel*n;
  if(st.flapMoving)L.flaps=P.flapA;if(st.gearMoving&&P.gearA)L.gear=P.gearA;
  return L;}
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
/* ---------- the update, once per sim step in the UI ---------- */
E.update=function(sim,dt){if(!sim||!(dt>0))return;E.cur=sim;
  /* the UI reuses one sim object across lessons and retries: clear electrical state whenever it is reset */
  if(!sim._elecHook){const rs=sim.reset;sim._elecHook=true;sim.reset=function(o){this.elec=null;this.noFlapPwr=false;this.noGearPwr=false;if(window.FGPS&&FGPS.cancel)FGPS.cancel();return rs.apply(this,arguments);};}
const st=E.state(sim),P=st.P;dt=Math.min(dt,2);st.t+=dt;
  const c=sim.ctl||{};
  st.flapMoving=st.lastFlap!=null&&Math.abs((c.flap||0)-st.lastFlap)>1e-5;st.lastFlap=c.flap||0;
  st.gearMoving=st.lastGear!=null&&Math.abs((sim.gearPos==null?1:sim.gearPos)-st.lastGear)>1e-5;st.lastGear=sim.gearPos==null?1:sim.gearPos;
  const L=loads(st,sim);let load=sum(L);
  /* alternators */
  let cap=0;st.altOut=[];
  for(let i=0;i<P.nAlt;i++){const ok=st.batt&&st.altSw[i]&&!st.fail.alt[i]&&!st.fail.field[i];const a=ok?P.altA*engineFrac(sim,P,i):0;st.altOut.push(a);cap+=a;}
  st.cap=cap;let V=0,battA=0;/* battA: positive charges the battery */
  if(!st.batt){V=0;load=0;st.altOut=st.altOut.map(()=>0);st.cap=0;}
  else if(st.fail.batt){/* battery gone: the bus is whatever the alternators can hold */
    st.soc=0;V=cap>=load?P.volt-0.1:(load>0?P.volt*cap/load*0.8:0);battA=0;}
  else{
    if(cap>=load){const sur=cap-load;const chg=Math.min(sur,15*Math.min(1,(1-st.soc)/0.15));battA=chg;V=P.volt-0.1-0.004*load;}
    else{const dis=load-cap;battA=-dis;V=ocv(st.soc)-R_INT*dis;}
    st.soc=clamp(st.soc+battA*(battA<0?E.drainScale:0.9)*dt/3600/P.batAh,0,1);
    if(st.soc<=0.001&&battA<0)V=Math.min(V,8);}
  /* what actually pulls current: nothing if the bus is dead */
  const aviWas=st.aviPwr;
  st.aviPwr=aviWas?V>=AVI_DROP:V>=AVI_PICK;
  st.motors=V>=MOTOR_MIN;st.busOn=V>=BUS_DEAD;
  st.V=V;st.ammeter=battA;st.load=load;st.low=st.busOn&&V<LOW_V;
  /* effects */
  sim.noFlapPwr=!st.motors;sim.noGearPwr=!st.motors;
  radioEffect(st);
  if(window.FGPS&&FGPS.update)FGPS.update(sim,dt);
  ui(st,dt);};
function radioEffect(st){const A=window.FATC,S=A&&A.state&&A.state();if(!S||!S.radio)return;const r=S.radio,pw=st.aviPwr&&st.avi&&st.busOn;
  if(!pw){if(!r.elecDead){r.elecDead=true;r._xm=r.xpdr.mode;r.xpdr.mode="OFF";r.failed=true;toast(st,"Radios and transponder are dead: no electrical power");}}
  else if(r.elecDead){r.elecDead=false;r.xpdr.mode=r._xm||"ALT";r.failed=!!(S.opts&&S.opts.lostComms);toast(st,"Radios have power again");}}
/* ---------- public helpers ---------- */
E.busVolts=sim=>{const s=E.state(sim);return s?s.V:0;};
E.avionicsPowered=sim=>{const s=E.state(sim);return !!(s&&s.avi&&s.aviPwr&&s.busOn);};
E.busPowered=sim=>{const s=E.state(sim);return !!(s&&s.busOn);};
E.loadAmps=sim=>{const s=E.state(sim);return s?s.load:0;};
E.lowVolts=sim=>{const s=E.state(sim);return !!(s&&s.low);};
/* amps of loads a pilot could shed in flight: landing light, pitot heat (when not needed), strobe, beacon, and nav lights by day */
E.nonEssentialAmps=function(sim){const s=E.state(sim),P=s.P,w=s.sw,n=isNight();return (w.landing?P.landing:0)+(w.pitot?P.pitot:0)+(w.strobe?P.strobe:0)+(w.beacon?P.beacon:0)+(w.nav&&!n?P.nav:0);};
/* minutes of battery left at the current net discharge until the radios would drop out (simulator estimate) */
E.endurance=function(sim){const s=E.state(sim),P=s.P;if(s.fail.batt||!s.batt)return 0;const dis=Math.max(0,s.load-s.cap);if(dis<0.5)return Infinity;
  let soc=s.soc,t=0;const step=10;for(let i=0;i<1000;i++){const v=ocv(soc)-R_INT*dis;if(v<AVI_DROP)break;soc-=dis*step/3600/P.batAh;t+=step;if(soc<=0)break;}return t/60;};
E.setSwitch=function(sim,k,v){const s=E.state(sim);if(k==="batt")s.batt=!!v;else if(k==="avi")s.avi=!!v;else if(k==="alt")s.altSw=s.altSw.map(()=>!!v);else if(k in s.sw)s.sw[k]=!!v;};
E.setLoads=function(sim,o){const s=E.state(sim);Object.keys(o).forEach(k=>{if(k in s.sw)s.sw[k]=!!o[k];});};
E.setSoc=(sim,v)=>{const s=E.state(sim);s.soc=clamp(v,0,1);};
E.master=function(sim,on){const s=E.state(sim);const v=on==null?!s.batt:!!on;s.batt=v;s.altSw=s.altSw.map(()=>v);return v;};
E.failure=function(sim,kind,idx){const s=E.state(sim);if(kind==="batt")s.fail.batt=true;else{const i=idx==null?0:idx;if(i<s.P.nAlt)(kind==="field"?s.fail.field:s.fail.alt)[i]=true;}};
E.clearFailure=function(sim,kind,idx){const s=E.state(sim);if(kind==="batt")s.fail.batt=false;else{const A=kind==="field"?s.fail.field:s.fail.alt;if(idx==null)A.fill(false);else A[idx]=false;}};
E.resetField=function(sim){const s=E.state(sim);let any=false;s.fail.field=s.fail.field.map(f=>{if(f)any=true;return false;});return any;};
E.anyFailure=sim=>{const s=E.state(sim);return s.fail.batt||s.fail.alt.some(Boolean)||s.fail.field.some(Boolean);};
/* ---------- FFAIL registration (built on another branch; queue if it isn't loaded yet) ---------- */
const defs={
  "elec-alt":{label:"Alternator failure",group:"electrical",apply(sim){E.failure(sim,"alt",0);},clear(sim){E.clearFailure(sim,"alt");}},
  "elec-field":{label:"Alternator field breaker trip",group:"electrical",apply(sim){E.failure(sim,"field",0);},clear(sim){E.clearFailure(sim,"field");}},
  "elec-batt":{label:"Battery failure",group:"electrical",apply(sim){E.failure(sim,"batt");},clear(sim){E.clearFailure(sim,"batt");}}};
Object.keys(defs).forEach(id=>{const def=defs[id];(window.FFAIL&&FFAIL.register?FFAIL.register(id,def):(window.FFAIL_Q=window.FFAIL_Q||[]).push([id,def]));});
/* ---------- UI: toast, keys, switch window, panel strip ---------- */
function toast(st,msg){const f=document.querySelector(".fsim .fs-flash");if(!f)return;f.textContent=msg;f.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>f.classList.remove("on"),2200);}
E.say=msg=>toast(E.state(),msg);
let win=null,winOpen=false,wrefs=null,uiT=0;
const CSS=`.fsim .fs-elec{position:absolute;right:286px;bottom:10px;width:236px;background:rgba(13,20,30,.9);border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:8px 10px;font:12px var(--mono,monospace);color:#cfe1f3;z-index:6}
.fsim .fs-elec .eh{display:flex;justify-content:space-between;color:#9fb2c8;font-weight:600;margin-bottom:6px}
.fsim .fs-elec .eg{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:6px 0}
.fsim .fs-elec button{font:600 11px var(--mono,monospace);background:rgba(255,255,255,.07);color:#e9eef5;border:1px solid rgba(255,255,255,.18);border-radius:4px;padding:5px 4px;cursor:pointer}
.fsim .fs-elec button.on{background:#1f7a46;border-color:#2fbf70}
.fsim .fs-elec button.bad{background:#a32a22;border-color:#e5302a}
.fsim .fs-elec .er{display:flex;justify-content:space-between;gap:8px;line-height:1.5;white-space:nowrap}
.fsim .fs-elec .low{color:#ffb4a8;font-weight:700}
.fsim .fs-elec small{color:#8ea0b5;display:block;margin-top:4px;line-height:1.3}`;
function mount(){const view=document.querySelector(".fsim .view");if(!view)return null;
  if(win&&win.isConnected)return win;
  if(!document.getElementById("felec-css")){const s=document.createElement("style");s.id="felec-css";s.textContent=CSS;document.head.append(s);}
  win=document.createElement("div");win.className="fs-elec";win.hidden=!winOpen;wrefs={btn:{}};
  const mk=(t,a,b)=>{const e=document.createElement(t);if(a)e.className=a;if(b!=null)e.textContent=b;return e;};
  const hdr=mk("div","eh");hdr.append(mk("span",null,"ELECTRICAL"),mk("span",null,"; to hide"));win.append(hdr);
  wrefs.rows={};[["V","Bus"],["A","Battery"],["L","Load"],["S","Charge"],["E","Endurance"]].forEach(([k,t])=>{const r=mk("div","er");r.append(mk("span",null,t));const v=mk("span",null,"");r.append(v);wrefs.rows[k]=v;win.append(r);});
  const grid=mk("div","eg");win.append(grid);wrefs.grid=grid;
  const sw=(id,label,fn)=>{const b=mk("button",null,label);b.addEventListener("click",e=>{e.stopPropagation();fn();refresh();});wrefs.btn[id]=b;grid.append(b);};
  sw("batt","BATTERY",()=>{const s=E.state();s.batt=!s.batt;});
  sw("alt","ALT / GEN",()=>{const s=E.state();const v=!s.altSw[0];s.altSw=s.altSw.map(()=>v);});
  sw("avi","AVIONICS",()=>{const s=E.state();s.avi=!s.avi;});
  sw("pitot","PITOT HEAT",()=>{const s=E.state();s.sw.pitot=!s.sw.pitot;});
  sw("landing","LANDING",()=>{const s=E.state();s.sw.landing=!s.sw.landing;});
  sw("nav","NAV LIGHTS",()=>{const s=E.state();s.sw.nav=!s.sw.nav;});
  sw("strobe","STROBE",()=>{const s=E.state();s.sw.strobe=!s.sw.strobe;});
  sw("beacon","BEACON",()=>{const s=E.state();s.sw.beacon=!s.sw.beacon;});
  sw("panel","PANEL LIGHTS",()=>{const s=E.state();s.sw.panel=!s.sw.panel;});
  sw("cb","ALT FIELD CB",()=>{const s=E.state();if(E.resetField(E.cur))toast(s,"Alternator field breaker reset");else toast(s,"Breaker is in, nothing to reset");});
  const note=mk("small",null,"Simulator values, not from a POH. Keys: B master, Shift+B alternator only, U avionics, Y pitot heat, Shift+Y reset field breaker.");win.append(note);
  win.addEventListener("pointerdown",e=>e.stopPropagation());win.addEventListener("wheel",e=>e.stopPropagation());
  view.append(win);return win;}
function refresh(){const sim=E.cur;if(!sim||!win||!win.isConnected||win.hidden)return;const s=E.state(sim),P=s.P;
  wrefs.rows.V.textContent=s.V.toFixed(1)+" V";wrefs.rows.V.className=s.low?"low":"";
  wrefs.rows.A.textContent=(s.ammeter>=0?"+":"")+s.ammeter.toFixed(1)+" A";wrefs.rows.A.className=s.ammeter<-1?"low":"";
  wrefs.rows.L.textContent=s.load.toFixed(1)+" A of "+(s.cap>0?s.cap.toFixed(0):"0")+" A avail";
  wrefs.rows.S.textContent=Math.round(s.soc*100)+" %"+(s.fail.batt?" (FAILED)":"");
  const en=E.endurance(sim);wrefs.rows.E.textContent=!s.batt?"battery off":s.fail.batt?"none":en===Infinity?"alternator carrying load":"about "+Math.round(en)+" min";
  const b=wrefs.btn,on=(k,v)=>b[k].classList.toggle("on",!!v);
  on("batt",s.batt);on("alt",s.altSw[0]&&!s.fail.alt[0]);b.alt.classList.toggle("bad",s.fail.alt.some(Boolean));on("avi",s.avi);on("pitot",s.sw.pitot);on("landing",s.sw.landing);on("nav",s.sw.nav);on("strobe",s.sw.strobe);on("beacon",s.sw.beacon);on("panel",s.sw.panel);
  b.cb.classList.toggle("bad",s.fail.field.some(Boolean));b.alt.textContent=P.altName+(P.nAlt>1?"S":"");}
function ui(st,dt){uiT-=dt;if(uiT>0)return;uiT=0.25;if(!win||!win.isConnected)mount();refresh();}
window.addEventListener("keydown",e=>{const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!E.cur||!document.querySelector(".fsim .view"))return;const sim=E.cur,s=E.state(sim);let did=false;
  if(e.code==="KeyB"){if(e.shiftKey){const v=!s.altSw[0];s.altSw=s.altSw.map(()=>v);toast(s,P_name(s)+(v?" switch ON":" switch OFF"));}else{const v=E.master(sim);toast(s,v?"Master ON (battery and alternator)":"Master OFF");}did=true;}
  else if(e.code==="KeyU"){s.avi=!s.avi;toast(s,s.avi?"Avionics master ON":"Avionics master OFF");did=true;}
  else if(e.code==="KeyY"){if(e.shiftKey){toast(s,E.resetField(sim)?"Alternator field breaker reset":"Breaker is in, nothing to reset");}else{s.sw.pitot=!s.sw.pitot;toast(s,s.sw.pitot?"Pitot heat ON":"Pitot heat OFF");}did=true;}
  else if(e.code==="Semicolon"){mount();winOpen=!winOpen;if(win){win.hidden=!winOpen;}did=true;}
  if(did){e.preventDefault();uiT=0;refresh();}});
function P_name(s){return s.P.altName==="GEN"?"Generator":"Alternator";}
/* panel strip: voltmeter, ammeter, MSTR and AVN buttons, LOW VOLTS light; darkness at night with no panel lights. Called from sim-panel.js */
let hit=null,hookedCv=null;
E.drawStrip=function(g,sim,W,H){if(!sim)return;E.cur=E.cur||sim;const st=E.state(sim),n=isNight();
  const lit=st.busOn&&st.sw.panel;
  if(n>0&&!lit){g.fillStyle="rgba(0,0,10,"+(0.78*n).toFixed(2)+")";g.fillRect(0,0,W,H);}
  const x=8,y=50,w=74;
  g.save();g.font="600 11px 'B612 Mono',ui-monospace,monospace";g.textAlign="center";g.textBaseline="middle";
  g.fillStyle="#0c0f13";g.fillRect(x,y,w,36);g.strokeStyle="#3a4048";g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,35);
  g.fillStyle=st.low?"#ffb4a8":"#d7e6f5";g.fillText(st.busOn?st.V.toFixed(1)+" V":"-- V",x+w/2,y+11);
  const a=st.busOn?st.ammeter:0;g.fillStyle=a<-1?"#ffb4a8":"#9fe0b4";g.fillText((a>=0?"+":"")+a.toFixed(0)+" A",x+w/2,y+26);
  const bt=(bx,lbl,on)=>{g.fillStyle=on?"#1f7a46":"#3b1f1d";g.fillRect(bx,y+40,35,16);g.fillStyle="#fff";g.font="600 10px 'B612 Mono',ui-monospace,monospace";g.fillText(lbl,bx+17.5,y+48.5);};
  bt(x,"MSTR",st.batt);bt(x+39,"AVN",st.avi);
  const low=st.low;g.fillStyle=low?"#e5302a":"#2a1614";g.fillRect(x,y+60,w,18);g.fillStyle=low?"#fff":"#6a4a46";g.font="700 10px 'B612 Mono',ui-monospace,monospace";g.fillText("LOW VOLTS",x+w/2,y+69.5);
  g.restore();
  hit={mstr:[x,y+40,35,16],avn:[x+39,y+40,35,16],vm:[x,y,w,36]};
  const cv=g.canvas;if(cv&&hookedCv!==cv){hookedCv=cv;cv.addEventListener("pointerdown",ev=>{if(!hit||!E.cur)return;const r=cv.getBoundingClientRect(),px=ev.clientX-r.left,py=ev.clientY-r.top,s=E.state(E.cur);
    const inb=b=>px>=b[0]&&px<=b[0]+b[2]&&py>=b[1]&&py<=b[1]+b[3];
    if(inb(hit.mstr)){const v=E.master(E.cur);toast(s,v?"Master ON":"Master OFF");}else if(inb(hit.avn)){s.avi=!s.avi;toast(s,s.avi?"Avionics master ON":"Avionics master OFF");}else if(inb(hit.vm)){mount();winOpen=!winOpen;if(win)win.hidden=!winOpen;uiT=0;refresh();}});}
};
})();
