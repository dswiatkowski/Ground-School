/* Ground School flight simulator: flight review with pointers (window.FREVIEW).
   After the flight, the instructor's log (every callout, silent or spoken, with the flight state, from sim-coach.js)
   becomes a "What to do differently" section in the debrief: the three to five moments that mattered most, each with
   what happened (the numbers), what to do instead and why, and a Watch button that jumps the replay to that moment
   with the instructor's comment on screen. Scenario flights get decision pointers: when the failure happened, the
   options at that moment (nearest suitable airports, glide reach, checklist items), what you did, and what to consider.
   The same notes go into the "Ask the instructor about this flight" AI prompt, and the moments are marked on the
   debrief's altitude profile. */
(function(){
"use strict";
const FT=0.3048,NM=1852,R2D=180/Math.PI;const r0=Math.round,r50=x=>Math.round(x/50)*50;
const V={};window.FREVIEW=V;
const fmtT=s=>{s=Math.max(0,s);const m=Math.floor(s/60),x=Math.round(s-m*60);return m+":"+String(x).padStart(2,"0");};
const PH={roll:"takeoff roll",climb:"climb",upwind:"upwind",crosswind:"crosswind",downwind:"downwind",base:"base",final:"final",flare:"flare",rollout:"rollout",turn:"turn",air:"in flight",ready:"on the runway",stopped:"stopped",ground:"on the ground"};
function el(t,a,...k){const n=document.createElement(t);if(a)for(const x in a){const v=a[x];if(v==null||v===false)continue;if(x==="text")n.textContent=v;else if(x.startsWith("on"))n.addEventListener(x.slice(2),v);else n.setAttribute(x,v);}k.flat().forEach(c=>{if(c!=null)n.append(c.nodeType?c:document.createTextNode(c));});return n;}
const t0=Ls=>Ls&&Ls.rec&&Ls.rec.length?Ls.rec[0].t:0;
/* the flight state in words */
function situation(ev){const s=ev.s||{},bits=[];if(s.agl!=null&&ev.ph!=="roll"&&ev.ph!=="rollout"&&ev.ph!=="ready")bits.push(r0(s.agl)+" ft above the ground");bits.push(r0(s.ias)+" kt");
  if(s.gp!=null&&(ev.ph==="final")&&Math.abs(s.gp)>0.2)bits.push(Math.abs(s.gp).toFixed(1)+"° "+(s.gp>0?"above":"below")+" the glidepath");
  if(s.lat!=null&&Math.abs(s.lat)>20&&(ev.ph==="final"||ev.ph==="roll"||ev.ph==="rollout"||ev.ph==="flare"))bits.push(r0(Math.abs(s.lat))+" ft "+(s.lat>0?"right":"left")+" of the centerline");
  if(Math.abs(s.bank||0)>20)bits.push("bank "+r0(Math.abs(s.bank))+"°");if(s.vs!=null&&Math.abs(s.vs)>200&&ev.ph!=="roll")bits.push((s.vs>0?"climbing ":"sinking ")+r50(Math.abs(s.vs))+" fpm");
  return (PH[ev.ph]||ev.ph||"")+": "+bits.join(", ");}
/* pick the moments: worst instance of each issue, weighted by severity and size, top five, shown in time order */
V.moments=function(Ls){const ev=(Ls&&Ls.coachEv)||[];const by={};
  for(const e of ev){if(e.positive||!e.sev||e.kind==="prompt"||!e.instead)continue;const k=e.rule;const sc=e.sev*(1+Math.min(1,(e.mag||0)/15)*0.5);
    if(!by[k])by[k]={ev:e,score:sc,n:0};by[k].n++;if(sc>by[k].score){by[k].ev=e;by[k].score=sc;}}
  /* a takeover outranks everything; an unstabilized gate followed by a landing (no go-around) gets extra weight */
  const ga=ev.some(e=>e.rule==="goaround");if(by.gate&&!ga)by.gate.score+=3;
  const list=Object.values(by).sort((a,b)=>b.score-a.score).slice(0,5).sort((a,b)=>a.ev.t-b.ev.t);
  return list.map(x=>Object.assign({},x.ev,{n:x.n}));};
V.positives=function(Ls){return ((Ls&&Ls.coachEv)||[]).filter(e=>e.positive&&e.kind!=="prompt").slice(0,4);};
/* scenario decision pointers */
const CHECK={engine:"Pitch for best glide (about 68 to 72 kt in this simulator), pick a landing spot, then try a restart: carb heat on, fuel selector BOTH, mixture rich, magnetos BOTH (or START if the propeller has stopped), primer in and locked. Mayday on the frequency you're on or 121.5, squawk 7700.",
  rough:"Carb heat on, mixture adjusted for smoothest running, fuel selector BOTH, magnetos checked on LEFT and RIGHT, then land as soon as practical at the nearest suitable airport.",
  carbice:"Full carb heat and leave it on. Expect it to run rougher for a moment while the ice melts. Then lean slightly for smoothness.",
  vacuum:"Cover the attitude and heading indicators and fly partial panel: turn coordinator, airspeed, altimeter and the compass. Get out of any clouds and land.",
  pitot:"Pitot heat on. Fly a known pitch attitude and power setting instead of trusting the airspeed indicator.",
  static:"Use the alternate static source (expect slightly higher readings), or break the VSI glass in a real emergency. Fly pitch and power.",
  radio:"Check the volume, frequency, headset jack and the other radio. Squawk 7600. At a towered field watch for light gun signals and rock your wings to acknowledge.",
  gear:"Use the emergency gear extension and check the gear-down light before landing.",
  "elec-alt":"Reset the alternator once; if it won't hold, shed electrical load (lights, extra radios, pitot heat) and land before the battery runs down.",
  "elec-field":"Reset the alternator field breaker once. If it pops again, shed load and land.",
  "elec-batt":"Expect electrical items to drop out. Land at the nearest suitable airport."};
V.decision=function(Ls){const sc=Ls&&Ls.scen;if(!sc||!sc.failAt)return null;const f=sc.failAt,sim=GS.sim._sim();const act=(window.FFAIL?FFAIL.active():[]).find(a=>a.id===f.id)||{};
  const evs=window.FFAIL?FFAIL.events().filter(e=>e.id===f.id):[];const simT=evs.length&&evs[0].simT!=null?evs[0].simT:act.simT;
  const sus=(f.near||[]).filter(n=>n.ok),best=sus[0];const glide=f.agl*8.4/6076;const urgent=/^(engine|rough|carbice)$/.test(f.id);
  const opts=sus.slice(0,3).map(n=>n.id+" "+n.d.toFixed(1)+" NM"+(urgent&&f.id==="engine"?(n.d<=glide?" (inside glide range)":" (beyond glide range)"):""));
  /* what you did: recognition, the first turn toward a suitable airport, where you ended up */
  const rec=act.recognized,recT=rec&&act.t!=null?rec.t-act.t:null;let turnT=null;
  if(best&&Ls.rec&&simT!=null){const A=FWORLD.ap(best.id);for(let i=1;i<Ls.rec.length;i++){const r=Ls.rec[i],p=Ls.rec[i-1];if(r.t<simT)continue;if(r.t-simT>600)break;const trk=Math.atan2(r.p[0]-p.p[0],-(r.p[2]-p.p[2]))*R2D;const brg=Math.atan2(A.x-r.p[0],-(A.z-r.p[2]))*R2D;
      if(Math.abs(((trk-brg+540)%360)-180)<30){turnT=r.t-simT;break;}}}
  const t=sim.lastTouch;let landed=null;if(sim.wow&&t&&window.FSCEN){const n=FSCEN.nearest(t.x,t.z,1)[0];landed=n&&n.d<1.5?n:null;}
  const did=[];did.push(rec?"Recognized it "+r0(recT)+" s later ("+(rec.by==="report"?"you reported it":rec.by)+").":"No report or matching action was recorded.");
  if(best)did.push(turnT!=null?"Turned toward "+best.id+" "+r0(turnT)+" s after the failure.":"Never pointed toward "+best.id+" within 10 minutes.");
  did.push(sim.crashed?"The flight ended in a crash.":landed?"Landed at "+landed.id+(landed.ok?" (suitable).":" (not suitable by this course's 3,500 ft paved rule)."):sim.wow?"Landed away from an airport.":"Still in the air when the flight ended.");
  const next=[];if(!rec||recT>60)next.push("Say what failed out loud within a minute (Report a problem). Naming it starts the right checklist.");
  if(best&&(turnT==null||turnT>45))next.push("Turn toward "+best.id+" first, then troubleshoot on the way: altitude and distance are what buy you options.");
  if(f.id==="engine"&&best&&best.d>glide)next.push("With the nearest runway beyond gliding range, pick a field early, into the wind, and commit to it.");
  if(landed&&best&&landed.id!==best.id&&urgent)next.push("A closer suitable airport ("+best.id+") was available when the problem started.");
  if(!next.length)next.push("Good decisions. Keep briefing yourself on the nearest suitable airport as you fly, so the answer is ready.");
  return {label:f.label,id:f.id,at:simT,atTxt:fmtT((simT||0)-t0(Ls)),agl:f.agl,opts,glide:urgent&&f.id!=="carbice"?glide:null,check:CHECK[f.id]||"Fly the airplane first, identify the problem, run the checklist, and land at a suitable airport if in doubt.",did,next};};
/* ---------- Watch: the replay jumps to a moment with the comment on screen ---------- */
let capEl=null,capTimer=null;
V.watch=function(t,title,body){const r=GS.sim._replayAt&&GS.sim._replayAt(Math.max(0,t-5));if(!r)return false;const view=document.querySelector(".fsim .view");if(!view)return false;
  if(!document.getElementById("fs-review-css")){const s=document.createElement("style");s.id="fs-review-css";s.textContent=".fsim .fs-rvcap{position:absolute;left:50%;top:104px;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));background:rgba(13,20,30,.9);border:1px solid rgba(242,194,27,.45);border-left:4px solid #f2c21b;border-radius:8px;padding:8px 12px;color:#e9eef5;font:13px/1.4 var(--body,system-ui);z-index:4;pointer-events:none}.fsim .fs-rvcap b{display:block;font:700 11px var(--mono,monospace);color:#f2c21b;margin-bottom:2px}";document.head.append(s);}
  if(capEl)capEl.remove();capEl=el("div",{class:"fs-rvcap"},el("b",{text:title}),el("div",{text:body}));view.append(capEl);clearInterval(capTimer);
  capTimer=setInterval(()=>{if(!GS.sim._replayState||!GS.sim._replayState()){capEl&&capEl.remove();capEl=null;clearInterval(capTimer);}},400);return true;};
/* ---------- the debrief section ---------- */
V.debrief=function(card,prof,Ls,res){if(!card||!Ls)return;if(capEl){capEl.remove();capEl=null;}const old=card.querySelector(".fs-review");if(old)old.remove();
  const M=V.moments(Ls),pos=V.positives(Ls),D=V.decision(Ls);const T0=t0(Ls);if(!M.length&&!D&&!(Ls.coachEv&&Ls.coachEv.length))return;
  const sec=el("section",{class:"fs-review",style:"margin:12px 0;padding:12px 14px;border:1px solid #d6dce6;border-radius:10px;background:#fbfcfe"},el("h3",{text:"What to do differently",style:"margin:0 0 6px"}));
  const canWatch=Ls.rec&&Ls.rec.length>10;
  if(!M.length)sec.append(el("p",{class:"small",text:"Nothing major to change on this flight."+(pos.length?" Good moments: "+pos.map(p=>p.text.replace(/\.$/,"")).join("; ")+".":"")}));
  M.forEach((m,i)=>{const title=(i+1)+". "+(PH[m.ph]?PH[m.ph][0].toUpperCase()+PH[m.ph].slice(1):"Moment")+" at "+fmtT(m.t-T0);
    const first=(m.text.match(/^.*?[.!](?=\s|$)/)||[m.text])[0];const what=(m.rule==="gate"?m.text.replace(/ Go around:.*$/,""):first)+(m.n>1?" (came up "+m.n+" times)":"");
    const box=el("div",{class:"fs-moment",style:"margin:8px 0;padding:8px 10px;border-left:4px solid "+(m.sev>=7?"#e5302a":m.sev>=5?"#f2a51b":"#2459a6")+";background:#fff;border-radius:6px"},
      el("div",{style:"display:flex;justify-content:space-between;gap:8px;align-items:center"},el("b",{text:title}),canWatch?el("button",{class:"btn",style:"padding:4px 10px;min-height:28px",text:"Watch",onclick:()=>V.watch(m.t,title+": what happened",what+" "+(m.instead?"Instead: "+m.instead:""))}):null),
      el("p",{class:"small",style:"margin:4px 0 2px"},el("b",{text:"What happened: "}),what+" ("+situation(m)+")."),
      m.instead?el("p",{class:"small",style:"margin:2px 0"},el("b",{text:"Instead: "}),m.instead):null,
      m.whyR?el("p",{class:"small",style:"margin:2px 0;color:#55627a"},el("b",{text:"Why: "}),m.whyR):null);sec.append(box);});
  if(M.length&&pos.length)sec.append(el("p",{class:"small",style:"color:#2d7a4b;margin-top:6px",text:"What went well: "+pos.map(p=>p.text.replace(/\.$/,"")).join("; ")+"."}));
  if(D){const box=el("div",{class:"fs-decision",style:"margin:10px 0 4px;padding:8px 10px;border-left:4px solid #b0237d;background:#fff;border-radius:6px"},
      el("div",{style:"display:flex;justify-content:space-between;gap:8px;align-items:center"},el("b",{text:"Decision pointers: "+D.label}),canWatch&&D.at!=null?el("button",{class:"btn",style:"padding:4px 10px;min-height:28px",text:"Watch",onclick:()=>V.watch(D.at,"The failure: "+D.label,"Options right now: "+(D.opts.join(", ")||"no suitable airport nearby")+". "+D.check)}):null),
      el("p",{class:"small",style:"margin:4px 0 2px"},el("b",{text:"When: "}),D.label+" at "+D.atTxt+" into the flight, "+r0(D.agl)+" ft above the ground."),
      el("p",{class:"small",style:"margin:2px 0"},el("b",{text:"Good options then: "}),(D.opts.length?"nearest suitable airports "+D.opts.join(", "):"no suitable airport in the list")+"."+(D.glide!=null?" Glide reach about "+D.glide.toFixed(1)+" NM (this simulator's best glide is about 8.4 to 1, no wind).":"")),
      el("p",{class:"small",style:"margin:2px 0"},el("b",{text:"Checklist items: "}),D.check+" (general flow; use your POH.)"),
      el("p",{class:"small",style:"margin:2px 0"},el("b",{text:"What you did: "}),D.did.join(" ")),
      el("p",{class:"small",style:"margin:2px 0;color:#55627a"},el("b",{text:"Next time: "}),D.next.join(" ")));sec.append(box);}
  sec.append(el("p",{class:"small",style:"color:#7a8597;margin:6px 0 0",text:"From the instructor's notes on this flight (coaching level: "+((window.FCOACH&&FCOACH.LV[FCOACH.level])||"")+"). Numbers on the profile below match the moments."}));
  /* place it after the results table */
  const tbl=card.querySelector("table");if(tbl&&tbl.parentNode===card)tbl.after(sec);else card.insertBefore(sec,prof||null);
  if(prof)V.mark(prof,Ls,M,D);};
/* numbered markers on the altitude profile, same scaling as sim-ui's drawProfile */
V.mark=function(cv,Ls,M,D){const lg=Ls.log;if(!lg||lg.length<2)return;const g=cv.getContext("2d"),W=cv.width,H=cv.height;let dist=[0];for(let i=1;i<lg.length;i++)dist.push(dist[i-1]+Math.hypot(lg[i].x-lg[i-1].x,lg[i].z-lg[i-1].z));
  const Dd=dist[dist.length-1]||1,hs=lg.map(p=>p.a).concat(lg.map(p=>p.g));const lo=Math.min(...hs)-200,hi=Math.max(...hs)+200;const X=d=>40+d/Dd*(W-50),Y=h=>H-20-(h-lo)/(hi-lo)*(H-30);
  const dot=(li,label,col)=>{const i=Math.max(0,Math.min(lg.length-1,li));const x=X(dist[i]),y=Y(lg[i].a);g.fillStyle=col;g.beginPath();g.arc(x,y,8,0,Math.PI*2);g.fill();g.fillStyle="#fff";g.font="bold 10px sans-serif";g.textAlign="center";g.fillText(label,x,y+3.5);g.textAlign="left";};
  M.forEach((m,i)=>dot(m.li,String(i+1),m.sev>=7?"#e5302a":m.sev>=5?"#d98a06":"#2459a6"));
  if(D){const f=(Ls.coachEv||[]).find(e=>e.rule==="failure");if(f)dot(f.li,"F","#b0237d");}};
/* the notes for the AI debrief */
V.aiText=function(Ls){const ev=((Ls&&Ls.coachEv)||[]).filter(e=>e.kind!=="prompt"&&(e.sev||e.positive));if(!ev.length&&!(Ls&&Ls.scen))return "";const T0=t0(Ls);
  const pick=ev.filter(e=>e.sev>=3||e.kind==="moment"||e.kind==="gate").slice(0,14);let s="Instructor's notes from the flight (time, phase, what happened, flight state): "+pick.map(e=>fmtT(e.t-T0)+" "+(PH[e.ph]||e.ph)+": "+e.text+" ["+situation(e)+"]").join(" | ")+".";
  const M=V.moments(Ls);if(M.length)s+=" The moments the debrief lists as most important: "+M.map(m=>m.rule+" at "+fmtT(m.t-T0)).join(", ")+".";
  const D=V.decision(Ls);if(D)s+=" Scenario: "+D.label+" at "+D.atTxt+", "+r0(D.agl)+" ft AGL; nearest suitable then: "+(D.opts.join(", ")||"none")+". "+D.did.join(" ");
  return s+" Refer to these specific moments.";};
})();
