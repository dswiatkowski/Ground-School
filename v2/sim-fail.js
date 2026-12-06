/* Failure registry and scheduler (window.FFAIL).
   Each failure reuses the mechanism the simulator already has: engine flags in sim-core.js and sim-multi.js
   (running, why, partial, iceRate), the instrument failure flags (sim.fail.pitot, static, vacuum), the ATC radio
   failed flag (FATC.state().radio.failed) and the retractable gear position. No physics is duplicated here.

   FFAIL.register(id,{label,group,apply(sim,a),clear(sim,a),check?(sim,a),tick?(sim,dt,a),avail?(sim),hint?})
     Safe at any time. Code that may load before this file can queue registrations:
       (window.FFAIL_Q=window.FFAIL_Q||[]).push(["alternator",{label:...,apply:...,clear:...}]);
     The queue is drained on load and again on every register, list, schedule and update call.
   FFAIL.schedule({pool,count,window:[tMin,tMax],seed}) plans random failures, timed from the next update.
   FFAIL.update(sim,dt,owner) runs the plan (called by the flight screen every frame; owner is the lesson run).
   Pass owner:Ls to schedule so the plan belongs to that run.
   FFAIL.fire(id,sim), FFAIL.active(), FFAIL.events(), FFAIL.clearAll(sim), FFAIL.reset(). */
(function(){
"use strict";
const prev=window.FFAIL;
const F={reg:{},order:[],plan:[],act:[],log:[],clock:0,sim:null};

/* seeded random numbers (mulberry32), so a scenario seed gives the same failures every time */
F.rng=function(seed){let a=(seed>>>0)||0x9e3779b9;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};

function drain(){const q=window.FFAIL_Q;if(Array.isArray(q)&&q.length){const items=q.splice(0,q.length);items.forEach(x=>{try{if(Array.isArray(x))reg(x[0],x[1]);else if(x&&x.id)reg(x.id,x);}catch(e){console.warn("FFAIL register",e);}});}}
function reg(id,def){if(!id||!def||typeof def.apply!=="function")return false;const d=Object.assign({id,label:id,group:"other"},def);if(!F.reg[id])F.order.push(id);F.reg[id]=d;return true;}
F.register=function(id,def){drain();return reg(id,def);};
F.get=id=>{drain();return F.reg[id]||null;};
F.list=function(group){drain();return F.order.map(k=>F.reg[k]).filter(d=>!group||d.group===group);};
F.available=function(sim,pool){drain();const ids=pool&&pool.length?pool:F.order;return ids.filter(k=>{const d=F.reg[k];if(!d)return false;try{return !d.avail||d.avail(sim||F.sim);}catch(e){return false;}});};

/* fire one failure now */
F.fire=function(id,sim,info){drain();sim=sim||F.sim;const d=F.reg[id];if(!d||!sim)return null;if(F.act.some(a=>a.id===id))return null;
  const a={id,label:d.label,group:d.group,t:F.clock,simT:sim.t,ctl0:Object.assign({},sim.ctl),info:info||{},recognized:null};
  try{d.apply(sim,a);}catch(e){console.warn("FFAIL apply "+id,e);return null;}
  F.act.push(a);F.log.push({id,label:d.label,t:F.clock,simT:sim.t});if(F.onFire)try{F.onFire(a);}catch(e){}return a;};
F.clear=function(id,sim){sim=sim||F.sim;const i=F.act.findIndex(a=>a.id===id);if(i<0)return false;const a=F.act[i],d=F.reg[id];F.act.splice(i,1);try{if(d&&d.clear&&sim)d.clear(sim,a);}catch(e){}return true;};
F.clearAll=function(sim){sim=sim||F.sim;F.act.slice().forEach(a=>F.clear(a.id,sim));F.plan=[];};
F.reset=function(){F.act=[];F.plan=[];F.log=[];F.clock=0;F.sim=null;F.owner=null;};
F.active=()=>F.act.slice();
F.events=()=>F.log.slice();
F.planned=()=>F.plan.map(p=>({id:p.id,at:p.at,fired:p.fired}));

/* plan count failures from pool at random times in [tMin,tMax] seconds after the next update */
F.schedule=function(o){o=o||{};drain();const r=F.rng(o.seed!=null?o.seed:Math.floor(Math.random()*1e9));
  const pool=F.available(o.sim||F.sim,o.pool).slice();const w=o.window||[30,300];const n=Math.min(o.count==null?1:o.count,pool.length);const out=[];
  for(let i=0;i<n;i++){const k=Math.floor(r()*pool.length);const id=pool.splice(k,1)[0];out.push({id,at:w[0]+r()*(w[1]-w[0]),fired:false});}
  out.sort((a,b)=>a.at-b.at);F.act=[];F.plan=out;F.clock=0;F.log=[];F.owner=o.owner||null;return F.planned();};

/* owner is the lesson run; a new run drops the old plan and failures (sim.reset already restored the airplane) */
F.update=function(sim,dt,owner){if(!sim)return;F.sim=sim;if(owner!==undefined&&owner!==F.owner){F.act=[];F.plan=[];F.log=[];F.clock=0;F.owner=owner;}drain();F.clock+=dt||0;
  for(const p of F.plan){if(!p.fired&&F.clock>=p.at){p.fired=true;const d=F.reg[p.id];if(d&&(!d.avail||d.avail(sim)))F.fire(p.id,sim);}}
  for(const a of F.act){const d=F.reg[a.id];if(!d)continue;if(d.tick)try{d.tick(sim,dt,a);}catch(e){}
    if(a.recognized==null&&d.check){let ok=false;try{ok=d.check(sim,a);}catch(e){}if(ok)a.recognized={t:F.clock,by:typeof ok==="string"?ok:"action"};}}};
/* the pilot says what failed (scenario "Report a problem" button); returns true if that failure is active */
F.report=function(id){const a=F.act.find(x=>x.id===id);if(a&&!a.recognized)a.recognized={t:F.clock,by:"report"};F.log.push({id:"report:"+id,label:"Pilot reported "+id,t:F.clock});return !!a;};

/* ---------- the failures this simulator already supports ---------- */
const engs=s=>s.engs&&s.engs.length?s.engs:[s.eng];
const pickEng=(s,a)=>{const E=engs(s);const i=a&&a.info&&a.info.engine!=null?a.info.engine:0;return E[Math.min(i,E.length-1)];};
const moved=(s,a,k,d)=>Math.abs((s.ctl[k]||0)-(a.ctl0[k]||0))>(d||0.08);
const fixAction=(s,a)=>s.ctl.carbHeat&&!a.ctl0.carbHeat?"carb heat on":moved(s,a,"mix",0.1)?"mixture adjusted":null;
/* engine failure, as in the lessons that stop the engine (failAt, failEng) */
reg("engine",{label:"Engine failure",group:"engine",hint:"The engine stops: RPM to windmilling, no thrust.",
  apply:(s,a)=>{const e=pickEng(s,a);a.eng=e;e.running=false;e.why="engine failure";e.failAt=null;},
  clear:(s,a)=>{const e=a.eng||pickEng(s,a);e.running=true;e.why=null;},
  /* recognized when the pilot works the restart checklist (carb heat, mixture, throttle) or pitches for best glide */
  check:(s,a)=>{const f=fixAction(s,a);if(f)return f;if(moved(s,a,"thr",0.15))return "throttle moved";const vg=(s.ac&&s.ac.vg)||68;
    a.gt=(Math.abs(s.inst.ias-vg)<=8&&!s.wow)?(a.gt||0)+1:0;return a.gt>150?"best glide held":null;}});
/* rough running engine and partial power, as in the diversion lesson */
reg("rough",{label:"Rough running engine (partial power)",group:"engine",hint:"Roughness and an RPM drop.",
  apply:(s,a)=>{const e=pickEng(s,a);a.eng=e;e.partial=0.62;e.rough=0.6;},
  clear:(s,a)=>{const e=a.eng||pickEng(s,a);e.partial=null;e.rough=0;},
  check:(s,a)=>fixAction(s,a)});
/* carburetor ice, as in the carb ice lesson (172 carbureted engine only) */
reg("carbice",{label:"Carburetor ice",group:"engine",hint:"A slow RPM loss at a fixed throttle.",avail:s=>!s.multi,
  apply:(s,a)=>{s.eng.iceRate=0.0035;},
  clear:(s,a)=>{s.eng.iceRate=0;s.eng.ice=0;if(!s.eng.running&&s.eng.why==="carburetor ice"){s.eng.running=true;s.eng.why=null;}},
  check:(s,a)=>s.ctl.carbHeat&&!a.ctl0.carbHeat?"carb heat on":null});
/* instrument failures, as in the pitot and vacuum lessons */
reg("vacuum",{label:"Vacuum pump failure",group:"instruments",hint:"Attitude and heading indicators slowly tumble.",apply:s=>{s.fail.vacuum=true;},clear:s=>{s.fail.vacuum=false;}});
reg("pitot",{label:"Pitot tube blocked (ram and drain)",group:"instruments",hint:"Airspeed acts like an altimeter.",apply:s=>{s.fail.pitot=true;},clear:s=>{s.fail.pitot=false;}});
reg("static",{label:"Static port blocked",group:"instruments",hint:"Altimeter and VSI freeze; airspeed reads wrong as altitude changes.",apply:s=>{s.fail.static=true;},clear:s=>{s.fail.static=false;}});
/* radio failure, using the lost-comms flag in sim-atc.js; recognized by squawking 7600 */
const RS=()=>window.FATC&&FATC.state&&FATC.state();
reg("radio",{label:"Radio failure (lost communications)",group:"comms",hint:"Nobody answers; transmissions go nowhere.",avail:()=>!!RS(),
  apply:()=>{const st=RS();if(st)st.radio.failed=true;},clear:()=>{const st=RS();if(st)st.radio.failed=false;},
  check:()=>{const st=RS();return st&&st.radio.xpdr&&st.radio.xpdr.code==="7600"?"squawk 7600":null;}});
/* gear motor failure on retractable types: the gear stays where it is (sim-multi.js gearPos) */
reg("gear",{label:"Landing gear stuck",group:"gear",hint:"The gear stops moving; no three green.",avail:s=>!!(s.multi&&s.ac&&s.ac.gear==="retract"),
  apply:(s,a)=>{a.pos=s.gearPos;},tick:(s,dt,a)=>{s.gearPos=a.pos;},clear:()=>{}});

/* keep anything registered against an earlier stub of FFAIL */
if(prev&&prev.reg&&prev!==F)Object.keys(prev.reg).forEach(k=>reg(k,prev.reg[k]));
window.FFAIL=F;drain();
try{window.dispatchEvent(new Event("ffail-ready"));}catch(e){}
})();
