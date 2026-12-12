/* Ground School flight simulator: "See it in the sim" demonstrations (window.FDEMO).
   Short cause-and-effect demos tied to the ground school topics. Each demo has four phases:
   Watch: the instructor flies it (a scripted pilot in the style of the test pilot) and narrates with the instructor's
     banner and voice (sim-coach.js), with a live strip chart of the variable that matters and markers on the runway
     or rings on the ground where distances matter.
   Compare: the same maneuver with one thing changed (weight, CG, density altitude, wind, flaps, bank, mixture...).
     The first run is replayed as a ghost airplane (sim-ghost.js drawing) beside the live run, its strip chart trace
     stays on the chart, and a numbers card shows both runs side by side.
   Try it: the student flies it with the instructor on Coach me, graded with the normal step and ACS machinery.
   Check: two or three multiple-choice questions on the cause and effect; results saved and fed to the
     Practice next tracker (FWEAK).
   A demo is data plus a few hooks (see sim-demos.js): id, title, q (the question in one line), topics (deep-*.js ids),
   acs (ACS element codes from acs-map.js), task (ACS task for the tracker), refs (FAA handbook chapters), opts (the
   variable and its presets), setup(opt), fly(s,X,dt) (the instructor's hands), tick(s,X,dt) (measurement and
   narration), chart (series), metrics (rows of the numbers card), est (labeled estimates), marks (runway markers or
   glide rings), tryIt and check.
   Every run is measured the same way live and headless: the hands and the measurement run inside the physics step in
   1/30 s pieces, so a run computed in the background (for the ghost and the numbers card) matches a run you watch.
   Numbers shown are measured from this simulator's flight model. Where a rule of thumb or estimate is shown beside
   them it is labeled as such. */
(function(){
"use strict";
const FT=0.3048,KT=0.514444,NM=1852,D2R=Math.PI/180,R2D=180/Math.PI,DT=0.25;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hd=(a,b)=>((a-b+540)%360)-180;
const D={list:[],areas:[["aero","Aerodynamics"],["perf","Performance"],["sys","Engine and systems"],["inst","Instruments"]],cur:null,hands:null,auto:false};
window.FDEMO=D;
D.byId=id=>D.list.find(d=>d.id===id);
const fmt=(n,d)=>n==null||isNaN(n)?"–":Number(n).toLocaleString("en-US",{maximumFractionDigits:d||0,minimumFractionDigits:d||0});
D.fmt=fmt;

/* ---------- the instructor's hands: the same style of controller as the test pilot and FCOACH's autopilot ---------- */
const P={
  pitch(s,k,p){k.pi=clamp((k.pi||0)+(p-s.out.pitch)*0.0012,-0.6,0.9);s.ctl.elev=clamp(k.pi+(p-s.out.pitch)*0.07-s.w[1]*1.3,-1,1);},
  bank(s,b,cur){const v=cur==null?s.out.bank:cur;s.ctl.ail=clamp((b-v)*0.045-s.w[0]*0.35,-1,1);},
  /* the rudder integrator lives on the airplane object, not in s.ctl.rud, because the keyboard handler resets the controls every frame */
  ball(s,g){if(s.wow)return;s.__dr=clamp((s.__dr==null?s.ctl.rud:s.__dr)+s.out.ball*(g||0.03),-1,1);s.ctl.rud=s.__dr;},
  spd(s,k,v,base,cur){const i=cur==null?s.inst.ias:cur;P.pitch(s,k,clamp((base==null?6:base)+(i-v)*0.7,-8,16));},
  alt(s,k,a,base,cur){const h=cur==null?s.inst.alt:cur;k.ai=clamp((k.ai||0)+(a-h)*0.00004,-4,6);P.pitch(s,k,clamp((base==null?2:base)+(a-h)*0.025-s.out.vs*0.004+k.ai,-8,14));},
  hdg(s,h,max,cur){const v=cur==null?s.out.hdg:cur;P.bank(s,clamp(hd(h,v)*1.6,-(max||25),max||25));},
  /* takeoff roll: rudder and nosewheel keep the start line, wings level */
  ground(s,X){s.__dr=null;const he=hd(X.h0,s.out.hdgT),lat=X.cross(s);s.ctl.rud=clamp(he*0.12-lat*0.05-s.w[2]*1.5,-1,1);s.ctl.steer=s.ctl.rud;P.bank(s,0);},
  takeoff(s,X,k,vr,vy,coord){s.ctl.thr=1;s.ctl.brake=0;if(s.wow){P.ground(s,X);if(s.inst.ias>=(vr||55))k.rot=1;if(k.rot)P.pitch(s,k,10);else s.ctl.elev=0;return true;}
    P.spd(s,k,vy||74,8);P.bank(s,0);if(coord!==false)P.ball(s);return false;},
  /* level-flight trim: run the trim wheel until the elevator is unloaded (the instructor trims as a pilot would) */
  trim(s){s.ctl.trim=clamp(s.ctl.trim+s.ctl.elev*0.01,-1,1);}
};
D.P=P;

/* ---------- a run: frame, phase machine, measurement, recording ---------- */
function mkX(demo,opt,o,live,s){if(s)s.__dr=null;
  const h0=o.hdgT!=null?o.hdgT:(o.hdg||0)+(o.magVar||0);
  const X={d:demo,o:opt,setup:o,t:0,k:{},m:{},rec:[],said:{},ev:[],live:!!live,ph:"start",pt:0,next:0,done:false,
    x0:o.x||0,z0:o.z||0,h0,ux:Math.sin(h0*D2R),uz:-Math.cos(h0*D2R),elev0:null};
  X.along=s=>(s.pos[0]-X.x0)*X.ux+(s.pos[2]-X.z0)*X.uz;
  X.cross=s=>-(s.pos[0]-X.x0)*X.uz+(s.pos[2]-X.z0)*X.ux;   /* right of the start line positive */
  X.go=ph=>{if(X.ph!==ph){X.ph=ph;X.pt=0;}};
  X.say=(id,text,why)=>{if(X.said[id])return;X.said[id]=1;X.ev.push({t:X.t,id,text});if(X.live&&X.fly)narrate(text,why);};
  X.mark=(k,v)=>{if(X.m[k]==null)X.m[k]=v;};
  if(o._rw&&window.FWORLD&&FWORLD.rwEnd){X.rw=FWORLD.rwEnd(o._rw[0],o._rw[1]);
    if(demo.frame==="threshold"&&X.rw){const e=X.rw;X.h0=e.hdgT;X.ux=e.ux;X.uz=e.uz;X.x0=e.x+e.ux*(e.dt||0);X.z0=e.z+e.uz*(e.dt||0);}}
  return X;}
D.mkX=mkX;
function sample(s,X){const ch=X.d.chart||[];const v=ch.map(c=>{try{const a=c.get(s,X);return c.get2?[a,c.get2(s,X)]:a;}catch(e){return null;}});
  X.rec.push({t:X.t,a:X.along(s),c:X.cross(s),dy:s.pos[1]-X.elev0,h:hd(s.out.hdgT,X.h0),p:s.out.pitch,b:s.out.bank,w:s.wow,v});}
/* one 1/30 s piece of a run: hands (Watch and Compare only), physics, measurement */
function piece(s,X,h,step0){if(X.elev0==null)X.elev0=s.fieldElev;
  if(X.fly&&!X.done)try{X.d.fly(s,X,h);}catch(e){if(!X.err){X.err=1;console.warn("demo fly",e);}}
  else if(X.fly&&X.done&&X.live)holdAfter(s,X);
  step0.call(s,h);X.t+=h;X.pt+=h;
  if(X.done&&X.fly)return;   /* the demonstration is over: stop measuring so the numbers stay as they were */
  try{if(X.d.tick)X.d.tick(s,X,h);}catch(e){if(!X.err2){X.err2=1;console.warn("demo tick",e);}}
  if(X.t>=X.next-1e-6){sample(s,X);X.next+=DT;}
  if(!X.done&&X.t>(X.d.maxT||240))X.done=true;}
/* after the demonstration the instructor keeps the airplane steady until you pick the next phase */
function holdAfter(s,X){const k=X.k;if(s.wow){s.ctl.thr=0;s.ctl.brake=1;s.ctl.elev=0;return;}if(k.hAlt==null){k.hAlt=s.out.altMSL;k.pi=0;k.ai=0;}if(s.eng.running)s.ctl.thr=Math.max(s.ctl.thr,0.65);s.ctl.carbHeat=false;P.alt(s,k,k.hAlt,2,s.out.altMSL);P.bank(s,0);P.ball(s);}
/* the physics step is wrapped once: while a demo is live, the hands and the measurement run inside it */
let step0=null;
function wrapStep(){if(!window.FSIM||FSIM.Sim.prototype.__demoWrapped)return;FSIM.Sim.prototype.__demoWrapped=true;step0=FSIM.Sim.prototype.step;
  FSIM.Sim.prototype.step=function(dt){const H=D.hands;if(H&&H.sim===this&&!this.__scratch&&dt>0){let left=dt;while(left>1e-6){const h=Math.min(1/30,left);piece(this,H.X,h,step0);left-=h;}return;}return step0.call(this,dt);};}
wrapStep();

/* headless run with a scratch airplane: same hands, same measurement */
D.simulate=function(demo,opt,maxT){wrapStep();const o=demo.setup(opt);o.groundFn=window.FWORLD&&FWORLD.groundFn||o.groundFn;if(demo.type)o.type=demo.type;
  const s=new FSIM.Sim();s.__scratch=true;s.reset(o);const X=mkX(demo,opt,o,false,s);X.fly=true;if(demo.init)demo.init(s,X);
  const lim=maxT||demo.maxT||240;while(!X.done&&X.t<lim){piece(s,X,1/30,step0);if(s.crashed){X.m.crashed=s.crashed;break;}}return X;};
const cache={};D.cached=function(demo,opt){const key=demo.id+":"+opt.id;if(!cache[key])cache[key]=D.simulate(demo,opt);return cache[key];};
D.clearCache=()=>{for(const k in cache)delete cache[k];};

/* ---------- voice and banner: the instructor's (sim-coach.js) ---------- */
function narrate(text,why){const C=window.FCOACH;if(!C)return;try{if(C.banner)C.banner(text,why||null,"demo");if(C.narrate)C.narrate(text);}catch(e){}}
D.narrate=narrate;

/* ---------- lessons: one per demo in the "See it in the sim" group ---------- */
const area=id=>(D.areas.find(a=>a[0]===id)||["",""])[1];
D.add=function(demo){demo.opts=demo.opts||[{id:"a",label:"Standard"}];D.list.push(demo);
  const L={id:"demo-"+demo.id,group:"demos",demo:demo.id,title:"See it: "+demo.title,where:area(demo.area)+": "+demo.q,topics:demo.topics||[],noTakeover:true,steps:[],ghost:false,atc:{traffic:0,chatter:false},noCompress:false,
    setup:()=>{const c=D.cur&&D.cur.demo===demo?D.cur:{phase:"watch",oi:0};const ph=c.phase;let o;
      if(ph==="try"&&demo.tryIt&&demo.tryIt.setup)o=demo.tryIt.setup();else o=demo.setup(ph==="compare"?demo.opts[c.oi]:(demo.watchOpt||demo.opts[0]));D.lastSetup=o;return o;},
    brief:""};
  demo.lesson=L;if(window.FLESSONS)FLESSONS.list.push(L);return demo;};
if(window.FLESSONS&&!FLESSONS.groups.some(g=>g.id==="demos"))FLESSONS.groups.push({id:"demos",title:"See it in the sim",blurb:"Short cause-and-effect demonstrations for the ground school topics. Watch the instructor fly it with a live chart of the variable that matters, change one thing and compare against a ghost of the first run, then fly it yourself and answer a few questions. Grouped by topic area: aerodynamics, performance, engine and systems, instruments."});

/* ---------- phases ---------- */
const PH=[["watch","Watch"],["compare","Compare"],["try","Try it"],["check","Check"]];
D.go=function(id,phase,oi,auto){const demo=typeof id==="string"?D.byId(id):id;if(!demo)return;phase=phase||"watch";
  if(phase==="try"&&demo.optIn&&!(D.cur&&D.cur.optIn===demo.id)){/* ask first (spin entry) */D.cur=Object.assign({},D.cur||{},{demo,phase:"try-ask",oi:oi||0});}
  else D.cur={demo,phase,oi:oi!=null?oi:(D.cur&&D.cur.demo===demo?D.cur.oi:Math.min(1,demo.opts.length-1)),optIn:D.cur&&D.cur.optIn};
  if(D.cur.phase==="compare"&&D.cur.oi===0&&demo.opts.length>1)D.cur.oi=1;
  const L=demo.lesson;L.steps=D.cur.phase==="try"&&demo.tryIt?demo.tryIt.steps():[];L.brief=briefFor(demo,D.cur.phase);
  L.acs=D.cur.phase==="try"&&demo.tryIt?demo.tryIt.acs||null:null;L.grade=D.cur.phase==="try"&&demo.tryIt&&demo.tryIt.grade||null;L.landAnywhere=!!(demo.tryIt&&demo.tryIt.landAnywhere);
  L.noTakeover=D.cur.phase!=="try";L.noStall=false;
  D.auto=!!auto;const S=GS.sim,dbg=S&&S._dbg&&S._dbg();
  if(dbg&&dbg.Ls&&dbg.Ls.lesson&&dbg.Ls.lesson.id===L.id&&document.querySelector(".fsim")){S._restart();}else S.fly(L);};
function briefFor(demo,ph){const q="<p><b>The question:</b> "+demo.q+"</p>";
  const ref="<p class='small' style='color:#55627a'>Read more: "+(demo.refs||"")+". Numbers in this demonstration are measured from this simulator's flight model (a 172-class trainer), not from a POH. Estimates are labeled.</p>";
  if(ph==="watch")return q+(demo.brief||"")+"<p><b>Watch.</b> Your instructor flies it and explains what to look at. The chart at the top left shows the variable that matters and the card on the right the numbers. Then <b>Compare</b> changes one thing, <b>Try it</b> hands you the controls, and <b>Check</b> asks a few questions.</p>"+ref;
  if(ph==="compare")return q+"<p><b>Compare.</b> Same maneuver, one thing changed: <b>"+(demo.vary||"the variable")+"</b>. Pick a setting in the bar at the top. The first run (the instructor's Watch run) flies beside you as a ghost airplane, its trace stays on the chart, and the card shows both runs side by side.</p>"+ref;
  if(ph==="try")return q+((demo.tryIt&&demo.tryIt.brief)||"")+"<p>Your instructor is on <b>Coach me</b> and the flight is graded like the other lessons.</p>"+ref;
  if(ph==="try-ask")return q+"<p><b>Try it is optional for this one.</b> "+(demo.optInText||"")+"</p>"+ref;
  return q+ref;}

/* ---------- UI inside the flight screen ---------- */
const CSS=`.fsim .fd-bar{position:absolute;left:12px;top:12px;max-width:min(470px,46vw);background:rgba(13,20,30,.86);border:1px solid rgba(242,194,27,.35);border-left:4px solid #f2c21b;border-radius:8px;padding:8px 10px;color:#e9eef5;font:13px/1.35 var(--body,system-ui);z-index:3}
.fsim .fd-bar h4{margin:0;font:700 13px var(--display,system-ui)}.fsim .fd-bar .q{color:#c9d6e5;font-size:12px;margin:2px 0 6px}
.fsim .fd-bar .tabs{display:flex;gap:4px;flex-wrap:wrap}.fsim .fd-bar .tabs button{font:600 12px var(--display,system-ui);padding:4px 9px;border-radius:5px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);color:#e9eef5;cursor:pointer}
.fsim .fd-bar .tabs button.on{background:#f2c21b;color:#1b2330;border-color:#f2c21b}.fsim .fd-bar select{margin-top:6px;max-width:100%;font:12px var(--body,system-ui)}
.fsim .fd-bar .v{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;color:#c9d6e5}
.fsim .fd-chart{position:absolute;left:12px;width:min(330px,44vw);height:150px;background:rgba(13,20,30,.8);border:1px solid rgba(255,255,255,.14);border-radius:8px;z-index:2;pointer-events:none}
.fsim .fd-card{position:absolute;right:30px;top:104px;width:min(290px,40vw);background:rgba(13,20,30,.86);border:1px solid rgba(255,255,255,.16);border-radius:8px;padding:8px 10px;color:#e9eef5;font:12px/1.35 var(--body,system-ui);z-index:2;pointer-events:none}
.fsim .fd-card h5{margin:0 0 4px;font:700 11px var(--mono,monospace);color:#f2c21b;text-transform:uppercase;letter-spacing:.03em}
.fsim .fd-card table{width:100%;border-collapse:collapse}.fsim .fd-card td{padding:2px 3px;border-top:1px solid rgba(255,255,255,.08);vertical-align:top}.fsim .fd-card td.n{text-align:right;font-family:var(--mono,monospace);white-space:nowrap}
.fsim .fd-card th{font:600 11px var(--body,system-ui);color:#9fb2c8;text-align:right;padding:2px 3px}.fsim .fd-card th:first-child{text-align:left}.fsim .fd-card .est td{color:#b8c6d6;font-style:italic}
.fsim .fd-card .a{color:#f2c21b}.fsim .fd-card .b{color:#8fe3ff}
.fsim .fd-quiz .opt{display:block;width:100%;text-align:left;margin:4px 0}.fsim .fd-quiz .ok{color:#1a7f37}.fsim .fd-quiz .bad{color:#b3261e}
/* the radio panel is not part of a demonstration */.fsim.fd-on .fs-radio{display:none!important}
@media (max-width:700px){.fsim .fd-chart{display:none}.fsim .fd-card{top:auto;bottom:120px;right:8px}}`;
function el(t,a,...k){const n=document.createElement(t);if(a)for(const x in a){const v=a[x];if(v==null||v===false)continue;if(x==="text")n.textContent=v;else if(x==="html")n.innerHTML=v;else if(x.startsWith("on"))n.addEventListener(x.slice(2),v);else n.setAttribute(x,v);}k.flat().forEach(c=>{if(c!=null)n.append(c.nodeType?c:document.createTextNode(c));});return n;}
D.el=el;
let ui=null,UI=null,simL=null,LsL=null;
function css(){if(!document.getElementById("fd-css")){const s=document.createElement("style");s.id="fd-css";s.textContent=CSS;document.head.append(s);}}
function clearUI(){if(UI){[UI.bar,UI.chart,UI.card].forEach(n=>n&&n.remove());UI=null;}if(ui&&ui.coach)ui.coach.style.top="";if(ui&&ui.view&&ui.view.parentNode)ui.view.parentNode.classList.remove("fd-on");}
function mountUI(demo,ph){css();clearUI();const c=D.cur;UI={};if(ui.view.parentNode)ui.view.parentNode.classList.add("fd-on");
  const tabs=el("div",{class:"tabs"},PH.map(([k,t])=>el("button",{class:ph===k||(k==="try"&&ph==="try-ask")?"on":"",text:t,onclick:e=>{e.stopPropagation();D.go(demo,k,c.oi,k!=="check");}})),
    el("button",{text:"Restart",title:"Run this phase again",onclick:e=>{e.stopPropagation();D.go(demo,ph==="try-ask"?"try":ph,c.oi,true);}}));
  const bar=el("div",{class:"fd-bar",onpointerdown:e=>e.stopPropagation()},el("h4",{text:"See it in the sim: "+demo.title}),el("div",{class:"q",text:demo.q}),tabs);
  if(ph==="compare"&&demo.opts.length>1){const sel=el("select",{"aria-label":demo.vary||"Variable",onchange:e=>{D.go(demo,"compare",+e.target.value,true);}},demo.opts.map((o,i)=>{const x=el("option",{value:i,text:(i===0?"First run: ":"")+o.label});if(i===c.oi)x.selected=true;return x;}).slice(1));
    bar.append(el("div",{class:"v"},el("span",{class:"a",text:"Ghost: "+demo.opts[0].label}),el("span",{text:"·  Now:"}),sel));}
  UI.bar=bar;ui.view.append(bar);
  if(ph==="watch"||ph==="compare"||ph==="try"){const cv=el("canvas",{class:"fd-chart",width:660,height:300});UI.chart=cv;ui.view.append(cv);UI.card=el("div",{class:"fd-card"});ui.view.append(UI.card);}
  requestAnimationFrame(()=>{if(!UI||!UI.bar)return;const h=UI.bar.getBoundingClientRect().height;if(UI.chart)UI.chart.style.top=(12+h+8)+"px";if(ph==="try"&&ui.coach)ui.coach.style.top=(12+h+8+(UI.chart?158:0))+"px";});}

/* ---------- strip chart ---------- */
function drawChart(X,base){const cv=UI&&UI.chart;if(!cv)return;const g=cv.getContext("2d"),W=cv.width,H=cv.height,ch=X.d.chart||[];g.clearRect(0,0,W,H);
  const span=X.d.span||60,t1=Math.max(span,X.t),t0=t1-span;const n=ch.length;const rowH=(H-16)/Math.max(1,n);
  const cols=["#7ee2a4","#8fe3ff","#ffb35c"];g.font="22px monospace";
  ch.forEach((c,i)=>{const y0=8+i*rowH,y1=y0+rowH-6;const Y=v=>y1-(clamp(v,c.lo,c.hi)-c.lo)/(c.hi-c.lo)*(y1-y0);const Xp=t=>(t-t0)/span*(W-8)+4;
    g.strokeStyle="rgba(255,255,255,.12)";g.lineWidth=1;g.strokeRect(4,y0,W-8,y1-y0);
    (c.refs||[]).forEach(r=>{const v=typeof r.v==="function"?r.v(X):r.v;if(v==null)return;g.strokeStyle=r.c||"rgba(255,92,77,.8)";g.setLineDash([8,6]);g.lineWidth=2;g.beginPath();g.moveTo(4,Y(v));g.lineTo(W-4,Y(v));g.stroke();g.setLineDash([]);
      if(r.t){g.fillStyle=r.c||"rgba(255,92,77,.9)";g.fillText(r.t,W-g.measureText(r.t).width-10,Math.min(y1-4,Y(v)+22));}});
    const pick=(p,j)=>{const x=p.v[i];return Array.isArray(x)?x[j]:j?null:x;};
    const line=(rec,col,w,dash,j)=>{g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash||[]);g.beginPath();let on=false;for(const p of rec){const q=pick(p,j||0);if(p.t<t0-DT||q==null){on=false;continue;}const x=Xp(p.t),y=Y(q);if(!on){g.moveTo(x,y);on=true;}else g.lineTo(x,y);}g.stroke();g.setLineDash([]);};
    if(base)line(base.rec,"rgba(242,194,27,.85)",3,[10,6]);
    if(c.get2)line(X.rec,"rgba(255,255,255,.9)",3,[4,5],1);
    line(X.rec,cols[i%3],4);
    const last=X.rec[X.rec.length-1];const val=last?pick(last,0):null,val2=last&&c.get2?pick(last,1):null;
    g.fillStyle="#e9eef5";g.fillText(c.label+(val!=null?"  "+fmt(val,c.d||0)+(c.u||""):"")+(val2!=null?" / "+fmt(val2,c.d||0)+(c.u||""):""),10,y0+22);});
  if(base){g.fillStyle="rgba(242,194,27,.95)";g.fillText("dashed: first run",W-210,H-6);}}

/* ---------- numbers card ---------- */
function drawCard(X,base,ph){const c=UI&&UI.card;if(!c)return;const d=X.d,rows=d.metrics||[];c.textContent="";
  c.append(el("h5",{text:ph==="compare"?"Numbers: first run vs this run":ph==="try"?"Your run":"Measured in this run"}));
  const t=el("table");if(ph==="compare")t.append(el("tr",null,el("th",{text:""}),el("th",{class:"a",text:"First"}),el("th",{class:"b",text:"Now"})));
  if(ph==="try"){(d.chart||[]).forEach(ch=>{const last=X.rec[X.rec.length-1];const v=last&&last.v[(d.chart||[]).indexOf(ch)];const a=Array.isArray(v)?v[0]:v;if(a!=null)t.append(el("tr",null,el("td",{text:ch.label}),el("td",{class:"n",text:fmt(a,ch.d||0)+(ch.u||"")})));});}
  rows.forEach(r=>{if(r.show&&!r.show(X,base))return;if(ph==="try"&&X.m[r.k]==null)return;const v=X.m[r.k],u=r.u?" "+r.u:"";const f=x=>x==null?"–":(r.f?r.f(x):fmt(x,r.d||0)+u);
    t.append(ph==="compare"?el("tr",null,el("td",{text:r.label}),el("td",{class:"n a",text:f(base?base.m[r.k]:null)}),el("td",{class:"n b",text:f(v)})):el("tr",null,el("td",{text:r.label}),el("td",{class:"n",text:f(v)})));});
  if(d.est){let ex=[];try{ex=d.est(X,base,ph)||[];}catch(e){}ex.forEach(r=>t.append(el("tr",{class:"est"},el("td",{text:r.label,colspan:ph==="compare"?2:1}),el("td",{class:"n",text:r.val}))));}
  c.append(t);if(X.d.live){try{const l=X.d.live(X);if(l)c.append(el("div",{style:"margin-top:4px;color:#9fb2c8",text:l}));}catch(e){}}
  if(d.cardNote)c.append(el("div",{style:"margin-top:4px;color:#9fb2c8;font-size:11px",text:d.cardNote}));}

/* ---------- 3D: runway distance markers and glide rings ---------- */
let G3=null;
function clear3D(){if(G3&&G3.grp&&G3.grp.parent){G3.grp.parent.remove(G3.grp);G3.grp.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material){if(m.material.map)m.material.map.dispose();m.material.dispose();}});}G3=null;}
function label(T,text,col){const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d");g.fillStyle="rgba(13,20,30,.75)";g.fillRect(0,8,256,48);g.fillStyle=col||"#fff";g.font="bold 34px sans-serif";g.textAlign="center";g.fillText(text,128,45);
  const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthTest:false,transparent:true,fog:false}));sp.scale.set(36,9,1);sp.renderOrder=8;return sp;}
function quadBar(T,X,along,col,width,len){/* a painted bar across the start line at a distance along it, as one mesh */const s=GS.sim._sim();const W=FWORLD;const pts=[];const half=width/2;
  const px=-X.uz,pz=X.ux;const cx=X.x0+X.ux*along,cz=X.z0+X.uz*along;const a=[cx-px*half,cz-pz*half],b=[cx+px*half,cz+pz*half];const l2=len/2;
  const y=(x,z)=>W.ground(x,z).h+0.25;const P=[[a[0]-X.ux*l2,a[1]-X.uz*l2],[b[0]-X.ux*l2,b[1]-X.uz*l2],[b[0]+X.ux*l2,b[1]+X.uz*l2],[a[0]+X.ux*l2,a[1]+X.uz*l2]];
  const v=[];[[0,1,2],[0,2,3]].forEach(tr=>tr.forEach(i=>{v.push(P[i][0],y(P[i][0],P[i][1]),P[i][1]);}));return v;}
D.marks3D=function(X,base){const R=GS.sim._dbg().R;if(!R||!R.scene||!window.THREE)return;clear3D();const T=THREE;const grp=new T.Group();G3={grp,X};R.scene.add(grp);
  const lo=!R.q||!R.q.fx;const mk=X.d.marks;if(!mk)return;
  if(mk.kind==="runway"){const step=mk.step||500,n=Math.floor((mk.len||3000)/step);const v=[];for(let i=1;i<=n;i++){v.push(...quadBar(T,X,i*step*FT,0xffffff,mk.width||30,i%2?1.2:2));}
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xf2c21b,transparent:true,opacity:0.85,depthWrite:false,side:T.DoubleSide,fog:false}));m.renderOrder=3;grp.add(m);
    if(!lo)for(let i=2;i<=n;i+=2){const sp=label(T,fmt(i*step)+" ft","#f2c21b");const al=i*step*FT;const x=X.x0+X.ux*al-X.uz*((mk.width||30)/2+16),z=X.z0+X.uz*al+X.ux*((mk.width||30)/2+16);sp.position.set(x,FWORLD.ground(x,z).h+6,z);grp.add(sp);}
    G3.events={};}
  if(mk.kind==="rings")G3.rings={};};
/* a colored bar where something happened (liftoff, touchdown) */
D.event3D=function(X,key,along,which){if(!G3||!window.THREE||G3.X!==X&&which!=="base")return;G3.events=G3.events||{};const k=key+which;if(G3.events[k])return;G3.events[k]=1;const T=THREE;
  const v=quadBar(T,G3.X,along,0,(X.d.marks&&X.d.marks.width||30)+14,3);const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:which==="base"?0xf2c21b:0x3fd2ff,transparent:true,opacity:0.95,depthWrite:false,side:T.DoubleSide,fog:false}));m.renderOrder=4;G3.grp.add(m);
  const R=GS.sim._dbg().R;if(R&&R.q&&R.q.fx){const sp=label(T,(which==="base"?"First: ":"Now: ")+key,which==="base"?"#f2c21b":"#8fe3ff");const W=(X.d.marks&&X.d.marks.width||30)/2+40;const sd=which==="base"?-1:1;
    const x=G3.X.x0+G3.X.ux*along-G3.X.uz*W*sd,z=G3.X.z0+G3.X.uz*along+G3.X.ux*W*sd;sp.position.set(x,FWORLD.ground(x,z).h+10,z);G3.grp.add(sp);}};
/* a ring on the ground around a point: where the glide would end (flat-ground estimate) */
D.ring3D=function(key,cx,cz,r,color){if(!G3||!window.THREE||!(r>0))return;G3.rings=G3.rings||{};const old=G3.rings[key];if(old&&Math.abs(old.r-r)<r*0.01)return;
  if(old){G3.grp.remove(old.obj);old.obj.geometry.dispose();old.obj.material.dispose();}const T=THREE;const v=[];const n=120;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=cx+Math.sin(a)*r,z=cz-Math.cos(a)*r;v.push(x,FWORLD.ground(x,z).h+12,z);}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));const o=new T.LineLoop(g,new T.LineBasicMaterial({color,transparent:true,opacity:0.95,depthWrite:false,fog:false}));o.renderOrder=6;o.frustumCulled=false;G3.grp.add(o);G3.rings[key]={r,obj:o};};

/* ---------- ghost: the first run replayed beside you, drawn by sim-ghost.js ---------- */
let ghostOn=null,ribbon0=null;
function ghostHooks(){const GH=window.FGHOST;if(!GH||GH.__demoHooked)return;GH.__demoHooked=true;const t0=GH.target,u0=GH.update;
  GH.target=function(){if(ghostOn)return GH.at(Math.min(ghostOn.X.t,GH.path?GH.path.dur:0));return t0.apply(this,arguments);};
  GH.update=function(s,dt){if(ghostOn){GH.offT=0;return;}return u0.apply(this,arguments);};}
function ghostPath(base,X,s){const pts=[],side=X.d.ghostSide||0;const ux=X.ux,uz=X.uz,px=-uz,pz=ux;
  for(const r of base.rec){const a=r.a,c=r.c+side;const x=X.x0+ux*a+px*c,z=X.z0+uz*a+pz*c;let y;if(r.w)y=FWORLD.ground(x,z).h+s.gz;else y=X.elev0+r.dy+(side?0:0);
    pts.push({t:r.t,s:a,x,y,z,h:(X.h0+r.h+360)%360,p:r.p,b:r.b,ias:0,fl:0,thr:0,ph:"demo",seg:0,a:0,agl:0,vs:0});}
  return {kind:"demo",pts,dur:pts.length?pts[pts.length-1].t:0,e:null,v:{},marks:{}};}
function ghostStart(base,X,s){const GH=window.FGHOST;if(!GH||!base||!base.rec.length)return;ghostHooks();X.elev0=s.fieldElev;const P=ghostPath(base,X,s);GH.set(P,"demo-compare");GH.on=true;ghostOn={X};
  if(ribbon0==null){ribbon0=GH.ribbon;GH.ribbon=true;}}
function ghostStop(){const GH=window.FGHOST;if(!ghostOn&&ribbon0==null)return;ghostOn=null;if(GH){if(ribbon0!=null){GH.ribbon=ribbon0;ribbon0=null;}if(GH.path&&GH.path.kind==="demo"){GH.set(null);GH.on=false;}}}

/* ---------- lifecycle: sim-ui calls onStart after every (re)start and update every frame ---------- */
D.onStart=function(s,Ls,u){ui=u;simL=s;LsL=Ls;const L=Ls&&Ls.lesson;const demo=L&&L.demo&&D.byId(L.demo);
  D.hands=null;ghostStop();clear3D();if(s)s.altStatic=0;
  if(!demo){clearUI();return;}
  if(!D.cur||D.cur.demo!==demo)D.cur={demo,phase:"watch",oi:Math.min(1,demo.opts.length-1)};
  const ph=D.cur.phase,C=window.FCOACH;mountUI(demo,ph);
  const card=u.view.parentNode&&u.view.parentNode.querySelector(".dlg .card");const start=card&&[...card.querySelectorAll("button")].find(b=>b.textContent==="Start flying");
  if(ph==="check"){showCheck(demo,card);return;}
  if(ph==="try-ask"){if(start){start.textContent="Yes, let me try it";start.onclick=null;start.addEventListener("click",e=>{e.stopImmediatePropagation();D.cur.optIn=demo.id;D.go(demo,"try",D.cur.oi,true);},true);}return;}
  const opt=ph==="compare"?demo.opts[D.cur.oi]:ph==="try"?(demo.tryIt&&demo.tryIt.opt||demo.opts[0]):(demo.watchOpt||demo.opts[0]);
  const X=mkX(demo,opt,D.lastSetup||setupOf(s,Ls,demo),true,s);X.fly=ph!=="try";X.phase=ph;if(demo.init)demo.init(s,X);
  let base=null;if(ph==="compare"){base=D.lastWatch&&D.lastWatch.d===demo&&D.lastWatch.o===demo.opts[0]&&D.lastWatch.done?D.lastWatch:D.cached(demo,demo.opts[0]);}
  X.base=base;D.hands={sim:s,X,base,ph,demo};
  if(C){if(ph==="try"){C.setLevel&&C.setLevel(C.pref==="quiet"?"coach":C.pref,true);}else{C.level="quiet";}}
  if(demo.marks)D.marks3D(X,base);
  if(base){X.elev0=s.fieldElev;ghostStart(base,X,s);if(demo.marks&&demo.marks.kind==="runway"&&demo.baseEvents)demo.baseEvents(base).forEach(e=>D.event3D(X,e.key,e.along,"base"));}
  if(start){start.textContent=ph==="watch"?"Watch the instructor fly it":ph==="compare"?"Fly the comparison":"Start flying";
    if(D.auto)setTimeout(()=>{if(start.isConnected)start.click();},0);}
  D.auto=false;drawCard(X,base,ph);drawChart(X,base);};
function setupOf(s,Ls,demo){return {x:s.pos[0],z:s.pos[2],hdgT:s.out.hdgT,_rw:null};}
D.update=function(s,dt,Ls){const H=D.hands;if(!H||H.sim!==s||!UI)return;const X=H.X;H.acc=(H.acc||0)+dt;
  if(X.done&&!H.saved){H.saved=true;onDone(H);}
  if(Ls&&Ls.finished&&!H.graded&&H.ph==="try"){H.graded=true;onTry(H,Ls);}
  if(H.acc<0.12)return;H.acc=0;drawChart(X,H.base);drawCard(X,H.base,H.ph);};
function onDone(H){const X=H.X,d=X.d;if(H.ph==="watch"&&X.o===d.opts[0])D.lastWatch=X;
  save(d.id,st=>{if(H.ph==="watch"){st.watch={n:((st.watch&&st.watch.n)||0)+1,at:Date.now(),m:X.m};}else if(H.ph==="compare"){st.cmp=st.cmp||{};st.cmp[X.o.id]={at:Date.now(),m:X.m};}});
  const msg=H.ph==="watch"?(d.doneWatch||"That's the demonstration. Next: Compare changes one thing, then Try it."):H.ph==="compare"?"Compare done. Pick another setting at the top, or go to Try it.":null;
  if(msg&&window.FCOACH&&FCOACH.banner){const b=el("div",{class:"b"},H.ph==="watch"?el("button",{class:"tb",text:"Compare",onclick:e=>{e.stopPropagation();D.go(d,"compare",D.cur.oi,true);}}):null,
      el("button",{class:"tb",text:"Try it",onclick:e=>{e.stopPropagation();D.go(d,"try",D.cur.oi,true);}}),el("button",{class:"tb",text:"Check",onclick:e=>{e.stopPropagation();D.go(d,"check");}}));
    FCOACH.banner(msg,null,"demo",b);}}
D.onDone=onDone;
function onTry(H,Ls){const d=H.demo;const pass=!!Ls.lastPass,pct=Ls.lastPct;save(d.id,st=>{st.tryit={n:((st.tryit&&st.tryit.n)||0)+1,at:Date.now(),pass:(st.tryit&&st.tryit.pass)||pass,last:pct,lastPass:pass};});
  /* the tracker: graded ACS maneuvers already went in through FWEAK.fromLesson; otherwise record the demo's task */
  if(window.FWEAK&&d.task&&!(Ls.acsTasks&&Ls.acsTasks.some(t=>t.task===d.task))){try{FWEAK.record(d.task,null,pass,pct-80,"See it in the sim, Try it: "+d.title,d.lesson.id);GS.api.save();}catch(e){}}}
function save(id,fn){const api=window.GS&&GS.api;if(!api)return;const st=api.state();st.demos=st.demos||{};const e=st.demos[id]||(st.demos[id]={});fn(e);try{api.save();}catch(e){}}
D.state=id=>{const api=window.GS&&GS.api;const st=api?api.state():{};return (st.demos||{})[id]||null;};

/* ---------- Check: questions on the cause and effect ---------- */
function shuffle(a){const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function showCheck(demo,card){if(!card)return;card.textContent="";card.classList.add("fd-quiz");const qs=demo.check||[];let right=0,answered=0;const res=[];
  card.append(el("h2",{text:"Check: "+demo.title}),el("p",{class:"where",text:demo.q}));
  qs.forEach((q,qi)=>{const box=el("div",{style:"margin:10px 0"},el("p",{style:"font-weight:600;margin:0 0 4px",text:(qi+1)+". "+q[0]}));const opts=shuffle([{t:q[1],ok:true},{t:q[2]},{t:q[3]}]);const fb=el("div");
    opts.forEach(o=>{const b=el("button",{class:"btn opt",text:o.t,onclick:()=>{box.querySelectorAll("button").forEach(x=>x.disabled=true);answered++;if(o.ok)right++;res.push({q:q[0],ok:!!o.ok});
      fb.append(el("p",{class:o.ok?"ok":"bad",style:"margin:4px 0"},el("b",{text:o.ok?"Correct. ":"Not quite. "}),q[4]));if(answered===qs.length)finishCheck();}});box.append(b);});box.append(fb);card.append(box);});
  const tail=el("div");card.append(tail,el("p",{class:"small",style:"color:#55627a",text:"Source: "+(demo.refs||"")+". Written in this course's own words."}));
  const nav=el("div",{class:"row"},el("button",{class:"btn",text:"Watch again",onclick:()=>D.go(demo,"watch",null,true)}),el("button",{class:"btn",text:"Compare",onclick:()=>D.go(demo,"compare",null,true)}),el("button",{class:"btn",text:"Try it",onclick:()=>D.go(demo,"try",null,true)}),
    el("button",{class:"btn",text:"Back to lessons",onclick:()=>{const b=[...document.querySelectorAll(".fsim .fs-tools button")].find(x=>x.textContent==="Exit");if(b)b.click();}}));card.append(nav);
  function finishCheck(){const pct=Math.round(right/qs.length*100);tail.append(el("p",{class:pct>=67?"pass":"fail",style:"font-weight:700",text:right+" of "+qs.length+" correct."}));
    save(demo.id,st=>{const c=st.check||{n:0,best:0};c.n++;c.last=pct;c.best=Math.max(c.best||0,pct);c.at=Date.now();st.check=c;});
    if(window.FWEAK&&demo.task){try{FWEAK.record(demo.task,null,pct>=67,pct-80,"See it in the sim, Check: "+demo.title,demo.lesson.id);}catch(e){}}
    const api=window.GS&&GS.api;if(api&&api.C){(demo.topics||[]).forEach(id=>{if(api.C[id]){try{if(pct>=67)api.grade(id,"first");else api.grade(id,"miss","See it in the sim check: "+demo.title);}catch(e){}}});try{api.save();}catch(e){}}}}
D._check=showCheck;

/* ---------- the course: topic pages and Practice next ---------- */
D.forTopic=id=>D.list.filter(d=>(d.topics||[]).includes(id));
D.topicBlock=function(id){const list=D.forTopic(id);if(!list.length)return null;const box=el("div",{class:"fd-topic"});box.append(el("h3",{text:"See it in the sim"}));
  const ul=el("ul");list.forEach(d=>{const st=D.state(d.id);const done=st?[st.watch?"watched":null,st.check?"check "+st.check.best+"%":null,st.tryit?(st.tryit.pass?"flown, passed":"flown"):null].filter(Boolean).join(", "):"";
    ul.append(el("li",null,el("a",{href:"#sim",text:d.title,onclick:e=>{e.preventDefault();D.go(d,"watch");}}),el("span",{class:"muted small",text:"  "+d.q+(done?"  ("+done+")":"")}),"  ",
      el("button",{class:"btn quiet sm",text:"Fly",onclick:e=>{e.preventDefault();D.go(d,"watch");}})));});box.append(ul);
  box.append(el("p",{class:"small muted",text:"Watch the instructor fly it with a live chart, change one thing and compare, then fly it yourself."}));return box;};
D.forTask=code=>D.list.filter(d=>d.task===code||(d.acs||[]).some(c=>c.indexOf(code+".")===0));
function hookWeak(){const K=window.FWEAK;if(!K||K.__demoHooked)return;K.__demoHooked=true;const p0=K.panel;
  K.panel=function(host){const sec=p0.apply(this,arguments);try{const list=K.weakest(3);const rows=sec?[...sec.querySelectorAll(".pn-row")]:[];
    list.forEach((x,i)=>{const ds=D.forTask(x.code).slice(0,2);if(!ds.length||!rows[i])return;const box=el("div",{class:"small",style:"flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center"},el("span",{class:"muted",text:"See it in the sim:"}),
      ds.map(d=>el("button",{class:"btn quiet sm",text:d.title,onclick:()=>D.go(d,"watch")})));rows[i].append(box);});
    const st=window.GS&&GS.api&&GS.api.state().demos||{};const n=Object.keys(st).length;if(sec&&n)sec.append(el("p",{class:"small muted",style:"margin:8px 0 0",text:"See it in the sim: "+n+" of "+D.list.length+" demonstrations started. Their Try it and Check results count toward the tasks above."}));}catch(e){console.warn(e);}return sec;};}
hookWeak();
/* a Try it flight that ends (including a crash) goes through FWEAK.fromLesson in sim-ui's finish: record it there too */
(function(){const K=window.FWEAK;if(!K||K.__demoTry)return;K.__demoTry=true;const f0=K.fromLesson;K.fromLesson=function(Ls){const r=f0.apply(this,arguments);try{const H=D.hands;if(H&&H.ph==="try"&&!H.graded&&Ls&&Ls.lesson&&H.demo.lesson.id===Ls.lesson.id){H.graded=true;setTimeout(()=>onTry(H,Ls),0);}}catch(e){}return r;};})();

/* ---------- shared models used by several demos (simulator values) ---------- */
/* exhaust gas temperature: a simulator curve shaped like a typical EGT versus mixture curve, peaking a little lean of
   best power (best power runs roughly 100 F rich of peak), lower when very rich or too lean. Not engine data. */
D.egt=function(s){if(!s.eng.running)return null;const mopt=s.mixOpt||1,mx=s.ctl.mix+(s.ctl.carbHeat?0.06:0),pk=mopt-0.07,peak=1250+330*(s.power||0);
  if(mx>=pk)return peak-260*(1-Math.exp(-(mx-pk)/0.12));return peak-900*Math.pow(pk-mx,1.25);};
/* magnetic compass: a magnet on a card that hangs level with the apparent vertical (the specific force), so in a bank
   or under acceleration the vertical part of the Earth's field pulls it around. Dip 65.7 degrees at Centennial
   (WMM2025 evaluated for 2027.0). Card damping and swing are simulator values. */
D.DIP=65.7;
D.compass=function(s,st,dt){const F=FSIM,Q=F.Q,V=F.V;const nb=s.nonGravB||[0,0,-1];let n=Q.rot(s.q,F.b2l(nb));const L0=V.len(n)||1;n=V.sc(n,1/L0);
  st.n=st.n?V.add(st.n,V.sc(V.sub(n,st.n),Math.min(1,dt*2.5))):n;n=V.sc(st.n,1/(V.len(st.n)||1));
  const v=(s.magVar||0)*D2R,dip=D.DIP*D2R;const B=V.add(V.sc([Math.sin(v),0,-Math.cos(v)],Math.cos(dip)),[0,-Math.sin(dip),0]);
  const Bp=V.sub(B,V.sc(n,V.dot(B,n))),fwd=Q.rot(s.q,[0,0,-1]),fp=V.sub(fwd,V.sc(n,V.dot(fwd,n)));
  const h=(-Math.atan2(V.dot(V.cross(Bp,fp),n),V.dot(Bp,fp))*R2D+360)%360;st.h=st.h==null?h:(st.h+hd(h,st.h)*Math.min(1,dt*1.6)+360)%360;return st.h;};
/* ground effect, from the JSBSim c172p tables the flight model uses: lift factor and induced drag factor by height of
   the wing over the span */
const kCLge=[[0,1.203],[0.1,1.127],[0.15,1.09],[0.2,1.073],[0.3,1.046],[0.4,1.055],[0.5,1.019],[0.6,1.013],[0.7,1.008],[0.8,1.006],[0.9,1.003],[1.1,1]],kCDge=[[0,0.48],[0.1,0.515],[0.15,0.629],[0.2,0.709],[0.3,0.815],[0.4,0.882],[0.5,0.928],[0.6,0.962],[0.7,0.988],[0.8,1]];
D.ge=function(s){const agl=Math.max(0,(s.out.agl||0)*FT);const hb=(agl+1.9)/10.91;const i1=FSIM.interp1;return {cl:i1(kCLge,hb),cd:i1(kCDge,hb)};};
D.ballW=b=>Math.min(2.4,Math.abs(b)*18.8)*(b<0?-1:1);   /* the panel draws the ball at 3.2 x radius per unit, diameter 0.17 radius */
D.cas=s=>(s.aero?s.aero.Vt:0)/KT*Math.sqrt((s.aero&&s.aero.rho||1.225)/1.225);   /* the airspeed the airplane really has (equivalent airspeed, close to calibrated here) */
})();
