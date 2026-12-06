/* Scenario training (window.FSCEN) and the weak-spot tracker (window.FWEAK).
   Scenarios are lessons in the "Scenarios" group: a briefing, seeded random failures from FFAIL (sim-fail.js) and
   weather changes through FWX-style weather, then a debrief that grades the decision. Grading is deliberately simple
   and every debrief says what was measured.
   FWEAK keeps every graded attempt per ACS task in GS.api.state().weak and shows "Practice next" on the lessons page. */
(function(){
"use strict";
const NM=1852,FT=0.3048;
const W=()=>window.FWORLD,H=()=>window.FLESSONS&&FLESSONS.helpers;
const hd=(a,b)=>Math.abs(((a-b+540)%360)-180);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmtT=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};
const S={};

/* ---------- airports: nearest and suitable ---------- */
/* suitable here means: one of the simulator's 20 airports with a paved runway of at least 3,500 ft (this course's threshold, not a regulation) */
const MIN_RW=3500;
function longestPaved(a){let m=0;(a.rw||[]).forEach(r=>{if(!/TURF|GRS|GRASS|DIRT|GVL|GRAV/i.test(r.surf||"")||/ASP|CON/i.test(r.surf||""))m=Math.max(m,r.len||0);});return m;}
S.suitable=a=>longestPaved(a)>=MIN_RW;
S.nearest=function(x,z,n){return (W().airports||[]).map(a=>({id:a.id,name:a.name,elev:a.elev,d:Math.hypot(a.x-x,a.z-z)/NM,ok:S.suitable(a),rwLen:longestPaved(a)})).sort((p,q)=>p.d-q.d).slice(0,n||5);};
/* airport at a touchdown point: within about 1.5 km of the field reference point */
function airportAt(x,z){const n=S.nearest(x,z,1)[0];return n&&n.d<0.8?n:null;}

/* ---------- weather changes in flight ---------- */
function layersOf(Ls){const w=Ls.weather||{};return w.layers||(w.cloud?[w.cloud]:[]);}
S.setWeather=function(sim,Ls,o){if(o.windFrom!=null)sim.wind.from=o.windFrom;if(o.windKt!=null)sim.wind.kt=o.windKt;if(o.gustKt!=null)sim.wind.gust=o.gustKt;if(o.turb!=null)sim.wind.turb=o.turb;
  if(o.weather){const w=Object.assign({},o.weather);const ceil=(w.layers||[]).filter(L=>L.cover>=0.7).sort((a,b)=>a.baseFt-b.baseFt)[0]||null;w.cloud=ceil?{baseFt:ceil.baseFt,cover:ceil.cover,tops:ceil.tops}:null;Ls.weather=w;
    try{Ls.setWeather(w);}catch(e){}const st=window.FATC&&FATC.state&&FATC.state();if(st){st.cloud=w.cloud;st.vis=w.visSM;}}};
/* inside a broken or overcast layer counts as in cloud */
function inCloud(Ls,altFt){return layersOf(Ls).some(L=>L.cover>=0.7&&altFt>=L.baseFt&&altFt<=(L.tops||L.baseFt+2000));}
function cloudBelowGap(Ls,altFt){let g=1e9;layersOf(Ls).forEach(L=>{if(L.cover>=0.7&&altFt<L.baseFt)g=Math.min(g,L.baseFt-altFt);});return g;}

/* ---------- seeds ---------- */
S.forceSeed=null;
function newSeed(){if(S.forceSeed!=null)return S.forceSeed;return Math.floor(Math.random()*1e9);}

/* ---------- the scenarios ---------- */
const ll=(lat,lon)=>W().llToXZ(lat,lon);
const DEFS=[];
function def(o){DEFS.push(o);}
/* 1. Centennial local flight with one random failure */
def({id:"scapa",title:"Scenario: Centennial local flight, something fails",where:"Practice area southeast of Centennial, 8,500 ft, back to KAPA",topics:["enginetrouble","precaution","adm"],
  tasks:{fail:"PA.IX.C",engine:"PA.IX.B"},pool:["engine","rough","carbice","vacuum","pitot","static","radio"],window:[25,150],count:1,dest:"KAPA",
  atc:{ap:"KAPA",traffic:1},
  setup:sd=>H().PRACTICE(8500,315,{kias:100,thr:0.75,trim:-0.04}),
  brief:()=>"<p>You've finished airwork in the practice area and are heading back to Centennial at 8,500 ft. Sometime in the next few minutes one thing will go wrong. It might be the engine, an instrument or the radio.</p><p>Fly the airplane first. Work out what failed from what you see and hear, then use <b>Report a problem</b> (top right) to say what it is, the way you'd tell a passenger or ATC. Then decide: continue to Centennial, or land at the nearest suitable airport, or pick a field if the engine quits and nothing is in reach.</p>"});
/* 2. Cross-country KAPA to KCOS with a weather change */
def({id:"sccos",title:"Scenario: Centennial to Colorado Springs, the weather changes",where:"South of Centennial over Castle Rock and the Palmer Divide to KCOS, about 45 NM",topics:["xcplan","adm","weathersvc","pilotage"],
  tasks:{wx:"PA.VI.C",fail:"PA.IX.C"},dest:"KCOS",atc:{ap:"KCOS",traffic:1},cruise:{ias:100,alt:8500,thr:0.75},
  variants:["lower","wind"],
  route:()=>{const a=W().ap("KAPA"),c=W().ap("KCOS");const [rx,rz]=ll(39.372,-104.856),[mx,mz]=ll(39.105,-104.871);
    return [{n:"KAPA",x:a.x,z:a.z},{n:"Castle Rock",x:rx,z:rz,note:"I-25 and the butte"},{n:"Monument Hill",x:mx,z:mz,note:"Palmer Divide, ground about 7,300 ft"},{n:"KCOS",x:c.x,z:c.z,note:"Colorado Springs, Class C"}];},
  setup:sd=>{const a=W().ap("KAPA"),c=W().ap("KCOS");const x=a.x+(c.x-a.x)*0.12,z=a.z+(c.z-a.z)*0.12;const hT=(Math.atan2(c.x-x,-(c.z-z))*180/Math.PI+360)%360;const mv=W().magVarAt(x,z);
    return {x,z,mslFt:8500,hdg:(hT-mv+360)%360,kias:100,thr:0.75,trim:-0.04,magVar:mv,tempC:4,windFrom:340+mv,windKt:8,
      weather:{visSM:30,layers:[{cover:0.42,baseFt:11500,tops:12500}],cloud:null}};},
  brief:sd=>"<p>A trip south along I-25 to Colorado Springs at 8,500 ft. The forecast was VFR with scattered clouds around 11,500 ft. The Palmer Divide near Monument rises to about 7,300 ft, and it's known for upslope weather that forms faster than forecast.</p><p>Watch the sky and the wind as you go. If conditions change, make a decision: continue, descend, or turn back to an airport that's still VFR. Stay out of the clouds and keep at least 500 ft above the ground away from airports. If anything else goes wrong, use <b>Report a problem</b>.</p>"});
/* 3. Mountain flight: density altitude and a possible diversion */
def({id:"scmtn",title:"Scenario: Buena Vista to Leadville on a hot afternoon",where:"North of Buena Vista up the Arkansas valley to KLXV, 11,000 ft",topics:["densityalt","mtnflying","precaution","mixture"],
  tasks:{fail:"PA.VI.C",perf:"PA.I.F"},pool:["rough","carbice"],chance:0.65,window:[50,200],count:1,dest:"KLXV",atc:{traffic:0},
  setup:sd=>{const b=W().ap("KAEJ"),l=W().ap("KLXV");const x=b.x+(l.x-b.x)*0.12,z=b.z+(l.z-b.z)*0.12;const hT=(Math.atan2(l.x-x,-(l.z-z))*180/Math.PI+360)%360;const mv=W().magVarAt(x,z);
    return {x,z,mslFt:11000,hdg:(hT-mv+360)%360,kias:90,thr:0.95,mix:1,trim:-0.02,magVar:mv,tempC:26,windFrom:260+mv,windKt:16,turb:0.8,fuelGal:30,weight:2450};},
  brief:sd=>"<p>It's a hot July afternoon in the Arkansas valley. You're a few miles north of Buena Vista (7,946 ft) at 11,000 ft, headed for Leadville (9,927 ft), the highest public airport in North America. Density altitude is far above the field elevations, so climb and power are poor. The mixture starts full rich: lean it for best power, or you'll have even less.</p><p>West wind is spilling over the Sawatch Range on your left, so expect sink and bumps near the ridges. The engine may or may not stay healthy. If it doesn't, choose the airport you can reach and land at with the power you have. Use <b>Report a problem</b> to say what's wrong.</p>"});
/* 4. Night flight with a failure */
def({id:"scnight",title:"Scenario: Night return to Centennial, something fails",where:"12 miles east of Centennial, 7,500 ft, at night",topics:["night","nightillusions","precaution","lostcomm"],tod:"night",
  tasks:{fail:"PA.IX.C",radio:"PA.III.A"},pool:["vacuum","static","radio","rough","pitot"],window:[20,120],count:1,dest:"KAPA",atc:{ap:"KAPA",traffic:1},
  setup:sd=>H().nearAp("KAPA",12,2,7500-5885,270,{kias:100,thr:0.72,trim:-0.04,tempC:2,tod:"night"}),
  brief:sd=>"<p>It's dark, and you're 12 miles east of Centennial at 7,500 ft, under the Denver Class B shelf, coming home. At night you see less: the horizon is hard to find over the dark plains, and you lean on the instruments more than by day.</p><p>Something will fail before you land. At night the instruments, the radio or the engine all matter more. Identify it, use <b>Report a problem</b>, and handle it: partial panel by cross-checking, squawk 7600 and watch for the tower's light gun if the radio quits, the nearest lit runway if the engine sounds wrong.</p>"});

/* build the lessons */
function buildLesson(d){const L={id:d.id,group:"scen",title:d.title,where:d.where,topics:d.topics,atc:d.atc,tod:d.tod,cruise:d.cruise,landAnywhere:true,scenDef:d,
  acs:"Graded on the decision, not on maneuver tolerances. The debrief lists exactly what was measured.",
  setup:function(){const seed=newSeed();this._seed=seed;const r=FFAIL.rng(seed);this._variant=d.variants?d.variants[Math.floor(r()*d.variants.length)]:null;
    if(d.route)this.route=d.route();const o=d.setup(seed);if(d.tod)o.tod=d.tod;this.brief=d.brief(seed)+"<p class='small' style='color:#55627a'>Scenario seed "+seed+". The same seed gives the same failure and timing.</p>";return o;},
  steps:[{act:(s,c,Ls)=>S.start(s,Ls)},
    {say:"Fly the scenario. Handle what comes up and land at a suitable airport. Use Report a problem to say what failed.",until:(s,c)=>s.wow&&s.out.gs<3&&c.time>5,max:1800,landing:true},
    {act:(s,c,Ls)=>{}}],
  watch:(s,Ls)=>S.watch(s,Ls)};return L;}
S.defs=DEFS;
S.lessons=DEFS.map(buildLesson);
if(window.FLESSONS){if(!FLESSONS.groups.some(g=>g.id==="scen"))FLESSONS.groups.push({id:"scen",title:"Scenarios",blurb:"Whole flights with surprises: a random failure or a weather change, chosen by a seed. You make the decisions; the debrief grades recognition, the diversion decision and staying inside safe airspeed, altitude and cloud limits."});
  S.lessons.forEach(l=>{if(!FLESSONS.byId(l.id))FLESSONS.list.push(l);});}

/* ---------- running a scenario ---------- */
S.start=function(sim,Ls){const L=Ls.lesson,d=L.scenDef;if(!d)return;const seed=L._seed!=null?L._seed:newSeed();const r=FFAIL.rng(seed^0x5bd1e995);
  Ls.da0=sim.out.da;const sc=Ls.scen={id:d.id,seed,variant:L._variant,t:0,n:0,iasN:0,iasOk:0,aglN:0,aglOk:0,mixN:0,mixOk:0,imcT:0,closeT:0,stalls:0,stallOn:false,minAgl:1e9,reports:[],wx:[],failAt:null,near:null,done:false,start:{x:sim.pos[0],z:sim.pos[2]}};
  let pool=d.pool||[];if(d.variants&&L._variant==="wind")pool=["pitot","static","vacuum"];
  const go=pool.length&&(d.chance==null||r()<d.chance);
  sc.plan=go?FFAIL.schedule({pool,count:d.count||1,window:d.window||[40,160],seed,sim,owner:Ls}):FFAIL.schedule({pool:[],count:0,seed,sim,owner:Ls});
  /* weather events for the cross-country */
  if(d.id==="sccos"){const t1=60+r()*60;if(L._variant==="lower")sc.wx=[{at:t1,done:false,say:"The clouds ahead are lowering over the Palmer Divide.",o:{windFrom:30+sim.magVar,windKt:12,gustKt:6,turb:0.8,weather:{visSM:6,layers:[{cover:0.72,baseFt:9200,tops:11000}],precip:null}}},
      {at:t1+80,done:false,say:"Light snow and a broken ceiling around 8,000 ft. Visibility 3 miles.",o:{windFrom:30+sim.magVar,windKt:14,gustKt:8,turb:1,weather:{visSM:3,layers:[{cover:0.75,baseFt:8000,tops:10500},{cover:1,baseFt:10500,tops:12500}],precip:{kind:"snow",heavy:0.35}}}}];
    else sc.wx=[{at:t1,done:false,say:"The wind is picking up and gusting from the northwest.",o:{windFrom:320+sim.magVar,windKt:18,gustKt:10,turb:1.6}}];}
  addReportButton(sim,Ls);};
function flash(msg){const f=document.querySelector(".fsim .fs-flash");if(!f)return;f.textContent=msg;f.classList.add("on");clearTimeout(flash.t);flash.t=setTimeout(()=>f.classList.remove("on"),3200);}
S.report=function(id,Ls){Ls=Ls||(GS.sim._dbg&&GS.sim._dbg().Ls);if(!Ls||!Ls.scen)return false;const ok=FFAIL.report(id);const d=FFAIL.get(id);Ls.scen.reports.push({id,t:FFAIL.clock,ok});flash(ok?"Reported: "+(d?d.label:id):"Reported: "+(d?d.label:id)+" (noted)");return ok;};
function addReportButton(sim,Ls){const tools=document.querySelector(".fsim .fs-tools");if(!tools||tools.querySelector(".scen-rep"))return;
  const b=document.createElement("button");b.className="scen-rep";b.textContent="Report a problem";b.style.background="rgba(176,35,125,.9)";
  const menu=document.createElement("div");menu.className="scen-menu";menu.style.cssText="position:absolute;right:10px;top:56px;background:rgba(13,20,30,.94);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:8px;display:none;flex-direction:column;gap:4px;z-index:5;max-width:300px";
  const ids=FFAIL.available(sim);ids.forEach(id=>{const d=FFAIL.get(id);const x=document.createElement("button");x.className="tb";x.style.textAlign="left";x.textContent=d.label;x.onclick=e=>{e.stopPropagation();menu.style.display="none";S.report(id,Ls);};menu.append(x);});
  const no=document.createElement("button");no.className="tb";no.textContent="Close";no.onclick=e=>{e.stopPropagation();menu.style.display="none";};menu.append(no);
  b.onclick=e=>{e.stopPropagation();menu.style.display=menu.style.display==="none"?"flex":"none";};
  tools.prepend(b);tools.parentNode.append(menu);}

S.watch=function(sim,Ls){const sc=Ls.scen;if(!sc||sc.done)return;const dt=(Ls.c&&Ls.c.dt)||1/30;sc.t+=dt;
  /* weather events */
  for(const e of sc.wx){if(!e.done&&sc.t>=e.at){e.done=true;S.setWeather(sim,Ls,e.o);flash(e.say);try{Ls.note("Weather change at "+fmtT(sc.t)+": "+e.say);}catch(_){}}}
  /* the first failure: remember where the nearest suitable airports were */
  const act=FFAIL.active();if(act.length&&!sc.failAt){sc.failAt={t:sc.t,id:act[0].id,label:act[0].label,x:sim.pos[0],z:sim.pos[2],agl:sim.out.agl,near:S.nearest(sim.pos[0],sim.pos[2],6)};}
  sc.acc=(sc.acc||0)+dt;if(sc.acc<0.25)return;const st=sc.acc;sc.acc=0;
  const o=sim.out,air=!sim.wow;if(!air)return;sc.n++;
  const near=S.nearest(sim.pos[0],sim.pos[2],1)[0],nearAp=near&&near.d<3;const engineOut=!!(sc.failAt&&(sc.failAt.id==="engine"))||!o.running;
  /* airspeed: from 5 kt above the clean stall speed to Vno, away from airports (where slow approach speeds are normal). Uses the airplane's actual airspeed, not a gauge that may have failed */
  const ac=sim.ac||{},vs1=ac.vs1||48,vno=ac.vno||129;
  if(!nearAp&&o.agl>300){sc.iasN++;const ias=sim.out.iasTrue!=null?sim.out.iasTrue:sim.inst.ias;if(ias>=vs1+5&&ias<=vno)sc.iasOk++;}
  /* terrain clearance: 500 ft above the ground more than 3 NM from an airport, until an engine failure forces a landing */
  if(!nearAp&&!engineOut){sc.aglN++;if(o.agl>=500)sc.aglOk++;sc.minAgl=Math.min(sc.minAgl,o.agl);}
  if(o.stalled>0.3){if(!sc.stallOn){sc.stalls++;sc.stallOn=true;}}else if(o.stalled<0.1)sc.stallOn=false;
  /* cloud: time inside a broken or overcast layer, and time within 500 ft below one */
  const alt=sim.pos[1]/FT;if(inCloud(Ls,alt))sc.imcT+=st;else if(cloudBelowGap(Ls,alt)<500)sc.closeT+=st;
  /* mixture: leaned within about 5% of best power while above 5,000 ft density altitude with cruise or climb power (172 carbureted model) */
  if(!sim.multi&&sim.mixFactor!=null&&o.da>5000&&sim.ctl.thr>0.5&&o.running){sc.mixN++;if(sim.mixFactor>=0.95)sc.mixOk++;}};

/* ---------- debrief: what was measured and how it scored ---------- */
S.onFinish=function(Ls,crashed){const sc=Ls&&Ls.scen;if(!sc||sc.done)return;sc.done=true;const d=Ls.lesson.scenDef,sim=GS.sim._sim();const res=[],tasks=[];
  const push=(say,score,detail,task,name)=>{res.push({say,score,grade:score!=null,detail});if(task&&score!=null)tasks.push({task,name,pass:score>=0.8,margin:Math.round(score*100-80),src:Ls.lesson.title});};
  const ev=FFAIL.events().filter(e=>!/^report:/.test(e.id)),act=FFAIL.active(),f=sc.failAt;
  /* where did the flight end? */
  const t=sim.lastTouch,landX=t?t.x:sim.pos[0],landZ=t?t.z:sim.pos[2];const ap=sim.wow&&!crashed?airportAt(landX,landZ):null;const onRw=sim.wow&&!crashed&&sim.gU&&sim.gU.rw;
  const ended=crashed?"The flight ended in a crash ("+crashed+").":!sim.wow?"The flight ended in the air.":ap?"Landed at "+ap.id+" ("+ap.name+")"+(onRw?" on a runway.":", off the runway."):"Landed away from any airport.";
  /* 1. recognition */
  if(f){const a=act.find(x=>x.id===f.id)||{};const rec=a.recognized;const wrong=sc.reports.filter(r=>!r.ok).map(r=>{const q=FFAIL.get(r.id);return q?q.label:r.id;});
    const lat=rec?rec.t-(a.t!=null?a.t:0):null;const score=rec?(lat<=60?1:lat<=180?0.7:0.5):0;
    push("Recognize the failure",score,f.label+" at "+fmtT(f.t)+" into the scenario. "+(rec?"Recognized "+Math.round(lat)+" s later ("+(rec.by==="report"?"you reported it":rec.by)+").":"Not recognized: no matching report"+(FFAIL.get(f.id)&&FFAIL.get(f.id).check?" and none of the expected actions":"")+".")+(wrong.length?" Other reports: "+wrong.join(", ")+".":"")+" Scoring: within 60 s full marks, within 3 minutes 70%, later 50%.",f.id==="engine"&&d.tasks.engine?d.tasks.engine:d.tasks.fail,K.taskName(f.id==="engine"&&d.tasks.engine?d.tasks.engine:d.tasks.fail));
    if(f.id==="radio"&&d.tasks.radio){const sq=act.find(x=>x.id==="radio");const ok=sq&&sq.recognized&&sq.recognized.by==="squawk 7600";const st=window.FATC&&FATC.state&&FATC.state();const code=st&&st.radio&&st.radio.xpdr?st.radio.xpdr.code:"?";
      push("Lost communications procedure",(st&&st.radio.xpdr.code==="7600")?1:0,"Transponder at the end: "+code+". Squawk 7600 is the lost-comms code; at a towered field, watch the tower for light gun signals.",d.tasks.radio,"Communications, Light Signals, and Runway Lighting Systems");}}
  else if(ev.length===0&&FFAIL.planned().length)Ls.note("The planned failure hadn't happened yet when the flight ended, so recognition wasn't graded.");
  else if(!FFAIL.planned().length&&d.pool)Ls.note("No failure this time (the seed decided the engine stays healthy). Recognition wasn't graded.");
  /* 2. decision */
  {let score,why;const decT=d.tasks.wx||(f?(f.id==="engine"&&d.tasks.engine?d.tasks.engine:d.tasks.fail):null);const urgent=f&&/^(engine|rough|carbice)$/.test(f.id);
    if(crashed){score=0;why=ended;}
    else if(!sim.wow){score=null;why=ended;}
    else if(urgent){const sus=f.near.filter(n=>n.ok);const best=sus[0];const glide=(f.agl*8.4)/6076;/* simulator best glide ratio, about 8.4:1 */
      if(ap&&ap.ok){const A=W().ap(ap.id),dist=Math.hypot(A.x-f.x,A.z-f.z)/NM;const good=!best||ap.id===best.id||dist<=best.d*1.5+2;score=good?1:0.6;
        why=ended+" When the problem started, the nearest suitable airport was "+(best?best.id+" at "+best.d.toFixed(1)+" NM":"not in reach")+"; "+ap.id+" was "+dist.toFixed(1)+" NM away."+(good?" A sound choice.":" A closer suitable airport was available.");}
      else if(f.id==="engine"&&!(best&&best.d<=glide)){score=0.9;why=ended+" With the engine out at "+Math.round(f.agl)+" ft AGL, the glide range was about "+glide.toFixed(1)+" NM and the nearest suitable airport was "+(best?best.d.toFixed(1)+" NM away":"out of range")+", so an off-airport landing was the right call.";}
      else{score=0.5;why=ended+" A suitable airport ("+(best?best.id+", "+best.d.toFixed(1)+" NM":"")+") was within reach when the problem started.";}}
    else if(d.id==="sccos"&&sc.variant==="lower"){const back=ap&&ap.id!=="KCOS";score=ap&&ap.ok&&sc.imcT<1?1:ap&&ap.ok?0.4:0.3;
      why=ended+(back?" You turned back or diverted when the ceiling came down.":ap&&ap.id==="KCOS"?" You pressed on to Colorado Springs.":"")+" Time in cloud: "+Math.round(sc.imcT)+" s. Scoring: landing at a suitable airport without entering cloud gets full marks.";}
    else{score=ap&&ap.ok?1:ap?0.6:0.4;why=ended+(ap&&ap.ok?" Suitable: "+ap.rwLen.toLocaleString()+" ft paved runway.":"");}
    push("Decision: where you landed",score,why+" Suitable means one of the simulator's airports with a paved runway of at least "+MIN_RW.toLocaleString()+" ft (this course's threshold).",decT,decT?K.taskName(decT):null);}
  /* 3. safe envelope */
  {const pi=sc.iasN?sc.iasOk/sc.iasN:1,pa=sc.aglN?sc.aglOk/sc.aglN:1;const score=sc.n<8?null:Math.min(pi,pa)*(sc.stalls?0.7:1);
    push("Airspeed and altitude inside safe limits",score,"Actual airspeed (not the possibly failed gauge) between "+((sim.ac&&sim.ac.vs1||48)+5)+" kt and Vno "+(sim.ac&&sim.ac.vno||129)+" kt: "+Math.round(pi*100)+"% of the time more than 3 NM from an airport. Terrain clearance of 500 ft or more: "+Math.round(pa*100)+"% (lowest "+(sc.minAgl<1e8?Math.round(sc.minAgl)+" ft":"n/a")+"), not counted near airports or after an engine failure. Stalls: "+sc.stalls+(sc.stalls?" (score reduced 30%)":"")+".",null,null);}
  /* 4. clouds, for scenarios with weather */
  if(d.id==="sccos"){const score=sc.imcT<1?1:sc.imcT<10?0.5:0;push("Stay out of the clouds",score,"Time inside a broken or overcast layer: "+Math.round(sc.imcT)+" s. Time within 500 ft below one: "+Math.round(sc.closeT)+" s (shown, not scored). Any time in cloud is a VFR pilot's most dangerous mistake.",d.tasks.wx,"Diversion");}
  /* 5. mixture on the hot, high day */
  if(d.id==="scmtn"){const score=sc.mixN<8?null:sc.mixOk/sc.mixN;push("Lean for best power at high density altitude",score,score==null?"Not enough time at cruise or climb power to measure.":"Mixture within about 5% of best power: "+Math.round(score*100)+"% of the time above 5,000 ft density altitude with more than half throttle. Density altitude at the start was about "+Math.round((Ls.da0||0)/100)*100+" ft.",d.tasks.perf,"Performance and Limitations");}
  Ls.note("What was measured: failure recognition (your Report a problem choice, or the matching action such as carb heat or squawk 7600), where you landed compared with the nearest suitable airports when the problem began, airspeed and terrain clearance away from airports, and, where they apply, time in cloud and mixture leaning. Not measured: radio calls in easy mode, checklist order, and anything you said out loud.");
  res.forEach(r=>Ls.results.push(r));sc.tasks=tasks;};


window.FSCEN=S;

/* =================================================================== */
/* Weak-spot tracker: every graded attempt per ACS task, across sessions */
const K={};
const TASKS={"PA.I.C":"Weather Information","PA.I.F":"Performance and Limitations","PA.III.A":"Communications, Light Signals, and Runway Lighting Systems","PA.IV.A":"Normal Takeoff and Climb","PA.IV.B":"Normal Approach and Landing","PA.IV.N":"Go-Around/Rejected Landing",
  "PA.V.A":"Steep Turns","PA.VI.A":"Pilotage and Dead Reckoning","PA.VI.B":"Navigation Systems and Radar Services","PA.VI.C":"Diversion","PA.VI.D":"Lost Procedures","PA.VII.A":"Maneuvering During Slow Flight","PA.VII.B":"Power-Off Stalls","PA.VII.C":"Power-On Stalls","PA.VII.D":"Spin Awareness",
  "PA.VIII.D":"Turns to Headings","PA.IX.B":"Emergency Approach and Landing (Simulated)","PA.IX.C":"Systems and Equipment Malfunctions"};
/* lessons graded on flying, by the ACS task they practice */
const LESSON_TASK={steep:"PA.V.A",slowfl:"PA.VII.A",pwroff:"PA.VII.B",pwron:"PA.VII.C",spin:"PA.VII.D",to:"PA.IV.A",lxvto:"PA.IV.A",pattern:"PA.IV.B",xwind:"PA.IV.B",lxvland:"PA.IV.B",aspen:"PA.IV.B",eagle:"PA.IV.B",
  twrpattern:"PA.IV.B",bjcarrive:"PA.IV.B",ctaf:"PA.IV.B",engcruise:"PA.IX.B",engto:"PA.IX.B",carbice:"PA.IX.C",pitot:"PA.IX.C",vacuum:"PA.IX.C",imc:"PA.VIII.D",vor:"PA.VI.B",xc:"PA.VI.A",divert:"PA.VI.C"};
/* the lesson to fly for each task */
const PRACTICE={"PA.I.C":"checkride","PA.I.F":"lxvto","PA.III.A":"radioapa","PA.IV.A":"to","PA.IV.B":"pattern","PA.IV.N":"checkride","PA.V.A":"steep","PA.VI.A":"xc","PA.VI.B":"vor","PA.VI.C":"divert","PA.VII.A":"slowfl","PA.VII.B":"pwroff","PA.VII.C":"pwron","PA.VII.D":"spin","PA.VIII.D":"imc","PA.IX.B":"engcruise","PA.IX.C":"scapa"};
K.taskName=(code,fallback)=>{if(TASKS[code])return TASKS[code];const st=store();return (st.tasks[code]&&st.tasks[code].name)||fallback||("ACS task "+code);};
function api(){return window.GS&&GS.api;}
function store(){const a=api();const s=a?a.state():{};if(!s.weak||typeof s.weak!=="object")s.weak={tasks:{},synced:{}};const w=s.weak;w.tasks=w.tasks||{};w.synced=w.synced||{};
  /* once: import the checkride readiness record so earlier results count */
  if(!w.imported){w.imported=true;const A=s.acs||{};Object.keys(A).forEach(code=>{const e=A[code];const T=w.tasks[code]||(w.tasks[code]={name:e.name||TASKS[code]||code,att:[]});
    for(let i=0;i<(e.n||0);i++){const isLast=i===(e.n-1);const pass=isLast?!!e.last:i<(e.sat-(e.last?1:0));T.att.push({at:e.at||Date.now(),pass,margin:null,src:"Checkride readiness record (imported)"});}});}
  return w;}
K.record=function(code,name,pass,margin,src,lesson){if(!code)return;const w=store();const T=w.tasks[code]||(w.tasks[code]={name:TASKS[code]||name||code,att:[]});
  T.att.push({at:Date.now(),pass:!!pass,margin:margin==null||!isFinite(margin)?null:Math.round(margin),src:src||"",lesson:lesson||null});if(T.att.length>40)T.att.splice(0,T.att.length-40);};
/* margin of an ACS-graded maneuver: points above (+) or below (-) the 85% time-within-tolerance standard, worst parameter */
function acsMargin(t){let m=null;(t.lines||[]).forEach(l=>{const x=/(\d+)% within/.exec(l);if(x){const v=+x[1]-85;m=m==null?v:Math.min(m,v);}});return m;}
/* one attempt per ACS task per flight: a task graded more than once in a flight (both steep turns, or recognition and decision) passes only if every part passed, with the worst margin */
K.fromLesson=function(Ls,pass,pct,crashed){const L=Ls&&Ls.lesson;if(!L||L.id==="free"||L.id==="keys"||!api())return;const by={},order=[];
  const add=(code,name,p,m,src)=>{if(!code)return;const e=by[code]||(order.push(code),by[code]={name,pass:true,margin:null,src});e.pass=e.pass&&!!p;if(m!=null&&isFinite(m))e.margin=e.margin==null?m:Math.min(e.margin,m);};
  (Ls.acsTasks||[]).forEach(t=>add(t.task,t.name,crashed?false:t.sat,acsMargin(t),L.title));
  ((Ls.scen&&Ls.scen.tasks)||[]).forEach(t=>add(t.task,t.name,crashed?false:t.pass,t.margin,t.src));
  if(!order.length&&LESSON_TASK[L.id]){const code=LESSON_TASK[L.id];add(code,TASKS[code],pass,crashed?-80:pct-80,L.title);}
  order.forEach(code=>{const e=by[code];K.record(code,e.name,e.pass,e.margin,e.src,L.id);});
  if(order.length)try{api().save();}catch(e){}};
/* the Radio Lab saves its latest score per drill; each new run since the last look counts as a PA.III.A attempt */
K.syncRadioLab=function(){const a=api();if(!a)return;const s=a.state(),R=s.radioLab||{},w=store();let n=0;
  Object.keys(R).forEach(k=>{const r=R[k];if(!r||typeof r!=="object"||!r.at||r.last==null)return;if((w.synced[k]||0)>=r.at)return;w.synced[k]=r.at;K.record("PA.III.A",TASKS["PA.III.A"],r.last>=80,r.last-80,"Radio Lab: "+k,"radioapa");n++;});
  if(n)try{a.save();}catch(e){}};
/* weakness: share of failures in the last five attempts, more if the latest failed, adjusted by the average margin */
K.weakest=function(n){K.syncRadioLab();const w=store();return Object.keys(w.tasks).map(code=>{const T=w.tasks[code],att=T.att||[];if(!att.length)return null;const rec=att.slice(-5);const fails=rec.filter(x=>!x.pass).length;
    const ms=rec.map(x=>x.margin).filter(x=>x!=null);const mAvg=ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:0;const last=att[att.length-1];
    const score=fails/rec.length+(last.pass?0:0.25)-clamp(mAvg,-40,40)/200;return {code,name:K.taskName(code,T.name),n:att.length,recent:rec.length,passed:rec.length-fails,last,mAvg:ms.length?Math.round(mAvg):null,score,lesson:K.lessonFor(code)};})
  .filter(Boolean).sort((a,b)=>b.score-a.score).slice(0,n||3);};
K.lessonFor=function(code){const L=window.FLESSONS;if(!L)return null;if(PRACTICE[code]&&L.byId(PRACTICE[code]))return PRACTICE[code];
  const byLesson=Object.keys(LESSON_TASK).find(id=>LESSON_TASK[id]===code&&L.byId(id));if(byLesson)return byLesson;
  const a=api();if(a){const hit=L.list.find(l=>(l.topics||[]).some(t=>(a.acs(t)||[]).some(c=>c.indexOf(code+".")===0)));if(hit)return hit.id;}return null;};
function el(t,a,...kids){const e=document.createElement(t);if(a)for(const k in a){if(k==="text")e.textContent=a[k];else if(k==="class")e.className=a[k];else if(k==="style")e.style.cssText=a[k];else if(k.startsWith("on"))e[k]=a[k];else e.setAttribute(k,a[k]);}kids.flat().forEach(c=>{if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));});return e;}
K.panel=function(host){const list=K.weakest(3);const sec=el("section",{class:"practice-next",style:"margin-top:22px;padding:14px 16px;border:1px solid #d6dce6;border-radius:10px"},el("h2",{text:"Practice next"}));
  if(!list.length){sec.append(el("p",{class:"muted",text:"Fly a graded lesson, a scenario or the mock checkride, or use the Radio Lab. Each ACS task you're graded on is tracked here across sessions, and your three weakest show up with the lesson to fly."}));host.append(sec);return sec;}
  sec.append(el("p",{class:"muted small",style:"margin:4px 0 10px",text:"Your three weakest ACS tasks, from every graded attempt saved so far: the share of the last five that missed, whether the latest missed, and the average margin (points above or below the pass line)."}));
  list.forEach(x=>{const L=x.lesson&&FLESSONS.byId(x.lesson);const d=new Date(x.last.at);
    sec.append(el("div",{class:"pn-row",style:"display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-top:1px solid #e6eaf0"},
      el("div",null,el("b",{class:"mono",text:x.code+" "}),el("span",{text:x.name}),
        el("div",{class:"small muted",text:x.passed+" of "+x.recent+" recent attempts passed · latest "+(x.last.pass?"passed":"missed")+" on "+d.toLocaleDateString()+(x.mAvg!=null?" · average margin "+(x.mAvg>0?"+":"")+x.mAvg:"")+(x.last.src?" · "+x.last.src:"")})),
      L?el("button",{class:"btn mag",text:"Fly: "+L.title.replace(/^Scenario: /,""),onclick:()=>GS.sim.fly(L)}):el("span",{class:"small muted",text:"No matching flight lesson"})));});
  host.append(sec);return sec;};
K.data=()=>store();
window.FWEAK=K;
})();
