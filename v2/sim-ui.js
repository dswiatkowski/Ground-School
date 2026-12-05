/* Ground School flight simulator: the flight screen, lesson runner, debrief, lesson list and free flight.
   Ties into the course engine through GS.api (mastery grading, the AI instructor, saved progress). */
(function(){
"use strict";
const FT=0.3048,NM=1852;
const S={};window.GS=window.GS||{};GS.sim=S;
const $=(s,r)=>(r||document).querySelector(s);
function el(tag,attrs,...kids){const n=document.createElement(tag);if(attrs)for(const k in attrs){const v=attrs[k];if(v==null||v===false)continue;
  if(k==="text")n.textContent=v;else if(k==="html")n.innerHTML=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?"":v);}
  for(const c of kids.flat()){if(c==null||c===false)continue;n.append(c.nodeType?c:document.createTextNode(String(c)));}return n;}
const hd=(a,b)=>Math.abs(((a-b+540)%360)-180);
const fmt=(n,d)=>n==null||isNaN(n)?"–":Number(n).toLocaleString("en-US",{maximumFractionDigits:d||0,minimumFractionDigits:d||0});
let worldReady=null,R=null,sim=null,raf=0,last=0,paused=false,Ls=null,ov=null,audio=null,muted=false,assist=true,mapOn=true,mapScale=1;
/* ---------- loading three.js and the terrain, once ---------- */
function loadScript(src){return new Promise((res,rej)=>{if(document.querySelector('script[src="'+src+'"]'))return res();const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("Could not load "+src));document.head.appendChild(s);});}
S.ensure=function(){if(!worldReady)worldReady=(async()=>{await loadScript("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js");await FWORLD.load("");buildRelief();return true;})();return worldReady;};
/* shaded relief for the moving map, drawn once from the base grid */
let relief=null;
function buildRelief(){const b=FWORLD.T.base,c=document.createElement("canvas");c.width=b.w;c.height=b.h;const g=c.getContext("2d"),img=g.createImageData(b.w,b.h),E=FWORLD.E,w=FWORLD.EW;
  for(let v=0;v<b.h;v++)for(let u=0;u<b.w;u++){const h=E[v*w+u],hx=E[v*w+Math.min(b.w-1,u+1)]-E[v*w+Math.max(0,u-1)],hz=E[Math.min(b.h-1,v+1)*w+u]-E[Math.max(0,v-1)*w+u];
    const shade=Math.max(0.35,Math.min(1.25,1-(hx*0.7+hz*-0.7)/700)),ft=h/FT;let r,gg,bb;
    if(ft<6000){r=214;gg=206;bb=168;}else if(ft<8000){r=190;gg=196;bb=150;}else if(ft<10000){r=150;gg=176;bb=128;}else if(ft<12000){r=168;gg=160;bb=130;}else{r=232;gg=232;bb=236;}
    const i=(v*b.w+u)*4;img.data[i]=r*shade;img.data[i+1]=gg*shade;img.data[i+2]=bb*shade;img.data[i+3]=255;}
  g.putImageData(img,0,0);relief=c;}
/* ---------- audio: engine, wind, stall horn ---------- */
function startAudio(){if(audio)return;try{const A=new (window.AudioContext||window.webkitAudioContext)();const master=A.createGain();master.gain.value=muted?0:0.5;master.connect(A.destination);
  const lp=A.createBiquadFilter();lp.type="lowpass";lp.frequency.value=600;lp.connect(master);
  const e1=A.createOscillator();e1.type="sawtooth";const e2=A.createOscillator();e2.type="square";const eg=A.createGain();eg.gain.value=0;e1.connect(eg);e2.connect(eg);eg.connect(lp);e1.start();e2.start();
  const nb=A.createBuffer(1,A.sampleRate*2,A.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const ns=A.createBufferSource();ns.buffer=nb;ns.loop=true;
  const bp=A.createBiquadFilter();bp.type="bandpass";bp.frequency.value=700;bp.Q.value=0.6;const wg=A.createGain();wg.gain.value=0;ns.connect(bp);bp.connect(wg);wg.connect(master);ns.start();
  const h=A.createOscillator();h.type="triangle";h.frequency.value=560;const hg=A.createGain();hg.gain.value=0;h.connect(hg);hg.connect(master);h.start();
  audio={A,master,e1,e2,eg,wg,hg,lp};}catch(e){audio=null;}}
function updAudio(){if(!audio||!sim)return;const t=audio.A.currentTime,o=sim.out,f=o.rpm/60*2;audio.e1.frequency.setTargetAtTime(Math.max(20,f),t,0.05);audio.e2.frequency.setTargetAtTime(Math.max(10,f/2),t,0.05);
  audio.eg.gain.setTargetAtTime(paused?0:(o.running?0.10+0.16*sim.power:o.rpm>300?0.04:0),t,0.08);audio.lp.frequency.setTargetAtTime(300+o.rpm*0.35,t,0.1);
  audio.wg.gain.setTargetAtTime(paused?0:Math.min(0.25,(o.tas/140)**2*0.25),t,0.1);audio.hg.gain.setTargetAtTime(!paused&&o.stallWarn?0.12:0,t,0.02);audio.master.gain.value=muted?0:0.5;}
/* ---------- the flight screen ---------- */
const CSS=`
.fsim{position:fixed;inset:0;z-index:50;background:#0b0f14;color:#e9eef5;font:14px/1.4 var(--body,system-ui);display:grid;grid-template-rows:minmax(0,1fr) auto;user-select:none;-webkit-user-select:none;touch-action:none}
.fsim .view{position:relative;overflow:hidden}.fsim .view canvas{display:block}
.fsim .pnl{position:relative;height:clamp(150px,27vh,250px);border-top:1px solid #000}
.fsim .coach{position:absolute;left:12px;top:12px;max-width:min(430px,62vw);background:rgba(13,20,30,.82);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:10px 12px;backdrop-filter:blur(6px)}
.fsim .coach h4{margin:0 0 2px;font:700 12px var(--mono,monospace);color:#9fb2c8;letter-spacing:0}
.fsim .coach .say{font-size:15px;line-height:1.35;margin:2px 0 6px}
.fsim .coach .trk{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font:12px var(--mono,monospace)}
.fsim .coach .ok{color:#7ee2a4}.fsim .coach .bad{color:#ff9d8f}
.fsim .flash{position:absolute;left:50%;top:14%;transform:translateX(-50%);background:rgba(176,35,125,.92);color:#fff;padding:8px 16px;border-radius:6px;font:700 15px var(--display,system-ui);pointer-events:none;opacity:0;transition:opacity .25s}
.fsim .flash.on{opacity:1}
.fsim .tools{position:absolute;right:10px;top:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:52vw}
.fsim .tools button,.fsim .dlg button,.fsim .tb{font:600 12px var(--display,system-ui);background:rgba(13,20,30,.82);color:#e9eef5;border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:8px 10px;min-height:36px;cursor:pointer}
.fsim .tools button.on{background:#2459a6;border-color:#2459a6}
.fsim .strip{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;gap:4px;font:12px var(--mono,monospace)}
.fsim .strip div{background:rgba(13,20,30,.8);padding:4px 8px;border-radius:4px;white-space:nowrap}.fsim .strip b{color:#9fb2c8;font-weight:400;margin-right:4px}
.fsim .aoa{position:absolute;right:14px;top:50%;transform:translateY(-50%);width:14px;height:140px;background:rgba(13,20,30,.7);border-radius:7px;overflow:hidden}
.fsim .aoa i{position:absolute;left:0;right:0;bottom:0;background:#7ee2a4}
.fsim .map{position:absolute;right:10px;top:58px;width:220px;height:220px;border-radius:8px;border:1px solid rgba(255,255,255,.2);overflow:hidden;background:#222}
.fsim .warn{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font:700 26px var(--display,system-ui);color:#ff5c4d;text-shadow:0 2px 8px #000;pointer-events:none}
.fsim .dlg{position:absolute;inset:0;background:rgba(6,10,15,.72);display:grid;place-items:center;z-index:5;overflow:auto;padding:16px}
.fsim .card{background:#f3f5f1;color:#16233a;border-radius:10px;max-width:760px;width:100%;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,.5);max-height:calc(100vh - 32px);overflow:auto}
.fsim .card h2{font:700 24px var(--display,system-ui);margin:0 0 4px}.fsim .card .where{color:#55627a;margin:0 0 12px}
.fsim .card p{margin:0 0 .7em}.fsim .card kbd{font:12px var(--mono,monospace);border:1px solid #cdd4cb;border-radius:3px;padding:1px 5px;background:#fff}
.fsim .card .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.fsim .card .btn{font:600 14px var(--display,system-ui);padding:10px 16px;border-radius:6px;border:1px solid #16233a;background:#fff;color:#16233a;cursor:pointer;min-height:44px}
.fsim .card .btn.mag{background:#b0237d;border-color:#b0237d;color:#fff}.fsim .card .btn.ink{background:#16233a;color:#fff}
.fsim .card table{width:100%;border-collapse:collapse;font-size:14px}.fsim .card td{border-bottom:1px solid #cdd4cb;padding:6px 4px;vertical-align:top}
.fsim .card .pass{color:#1f6f43;font-weight:700}.fsim .card .fail{color:#b0382f;font-weight:700}
.fsim .card .acs{font:12px var(--mono,monospace);color:#55627a;margin:8px 0}
.fsim .card .note-bad{color:#b0382f}
.fsim .card label{display:block;font-size:13px;color:#55627a;margin:8px 0 2px}.fsim .card select,.fsim .card input{font:16px var(--body,system-ui);padding:7px 8px;border:1px solid #cdd4cb;border-radius:5px;width:100%;background:#fff;color:#16233a}
.fsim .card .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:4px 14px}
.fsim .touch{position:absolute;inset:auto 0 0 0;height:0}
.fsim .yokepad{position:absolute;left:14px;bottom:12px;width:150px;height:150px;border-radius:50%;background:rgba(13,20,30,.45);border:1px solid rgba(255,255,255,.25)}
.fsim .yokepad i{position:absolute;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.75);left:53px;top:53px}
.fsim .thrpad{position:absolute;right:14px;bottom:12px;display:flex;gap:6px;align-items:flex-end}
.fsim .thrpad input{writing-mode:vertical-lr;direction:rtl;height:150px;width:40px}
.fsim .thrpad .col{display:flex;flex-direction:column;gap:6px}
.fsim .load{position:absolute;inset:0;display:grid;place-items:center;font:600 16px var(--display,system-ui);color:#cfe1f3}
@media (max-width:700px){.fsim .map{width:150px;height:150px}.fsim .coach{max-width:calc(100vw - 24px);top:auto;bottom:8px}.fsim .strip{display:none}}
`;
function ensureCss(){if(!$("#fsim-css")){const s=el("style",{id:"fsim-css"});s.textContent=CSS;document.head.appendChild(s);}}
let ui={};
function buildScreen(){ensureCss();if(ov)ov.remove();
  ov=el("div",{class:"fsim",role:"application","aria-label":"Flight simulator"});
  const view=el("div",{class:"view"}),pnl=el("div",{class:"pnl"}),pc=el("canvas");pnl.append(pc);ov.append(view,pnl);document.body.append(ov);
  ui={view,pnl,pc,coach:el("div",{class:"coach"}),flash:el("div",{class:"flash"}),tools:el("div",{class:"tools"}),strip:el("div",{class:"strip"}),aoa:el("div",{class:"aoa",title:"Angle of attack"},el("i")),
    map:el("canvas",{class:"map",width:440,height:440}),warn:el("div",{class:"warn"}),load:el("div",{class:"load",text:"Loading Colorado terrain…"})};
  view.append(ui.load);FPANEL.mount(pc);
  const tb=(t,fn,cls)=>{const b=el("button",{text:t,onclick:e=>{e.stopPropagation();fn(b);}});if(cls)b.className=cls;return b;};
  ui.tools.append(tb("Pause",b=>togglePause()),tb("View",b=>{R.view=R.view==="cockpit"?"chase":"cockpit";}),tb("Map",b=>{mapOn=!mapOn;b.classList.toggle("on",mapOn);},"on"),
    tb("Assist",b=>{assist=!assist;b.classList.toggle("on",assist);},"on"),tb("Sound",b=>{muted=!muted;b.classList.toggle("on",!muted);},"on"),tb("Controls",()=>controlsDlg()),tb("Exit",()=>exitFlight()));
  return ui;}
function sizeAll(){if(!ov)return;const w=ui.view.clientWidth,h=ui.view.clientHeight;if(R)R.resize(w,h);FPANEL.resize(ui.pnl.clientWidth,ui.pnl.clientHeight);}
function flash(msg,ms){ui.flash.textContent=msg;ui.flash.classList.add("on");clearTimeout(flash.t);flash.t=setTimeout(()=>ui.flash.classList.remove("on"),ms||2600);}
function togglePause(force){paused=force!=null?force:!paused;if(paused&&!$(".dlg",ov))dialog(el("div",{class:"card"},el("h2",{text:"Paused"}),keyHelp(),el("div",{class:"row"},el("button",{class:"btn mag",text:"Resume",onclick:()=>{closeDlg();paused=false;}}),el("button",{class:"btn",text:"Restart lesson",onclick:()=>{closeDlg();restart();}}),el("button",{class:"btn",text:"Exit",onclick:()=>exitFlight()}))));else if(!paused)closeDlg();}
function dialog(card){closeDlg();const d=el("div",{class:"dlg"},card);ov.append(d);return d;}
function closeDlg(){const d=$(".dlg",ov);if(d)d.remove();}
function keyHelp(){return el("div",{class:"small",html:`<table>
<tr><td>Yoke</td><td><kbd>←</kbd><kbd>→</kbd> roll, <kbd>↑</kbd> nose down, <kbd>↓</kbd> nose up. Hold <kbd>Shift</kbd> for full deflection.</td></tr>
<tr><td>Rudder</td><td><kbd>Z</kbd> left, <kbd>X</kbd> right. Also steers the nosewheel.</td></tr>
<tr><td>Throttle</td><td><kbd>=</kbd> more, <kbd>-</kbd> less. Mixture <kbd>M</kbd> richer, <kbd>N</kbd> leaner. Carb heat <kbd>H</kbd>.</td></tr>
<tr><td>Flaps and trim</td><td><kbd>F</kbd> flaps down a notch, <kbd>R</kbd> up a notch. Trim <kbd>]</kbd> nose up, <kbd>[</kbd> nose down.</td></tr>
<tr><td>Brakes</td><td><kbd>Space</kbd> (hold).</td></tr>
<tr><td>Navigation</td><td><kbd>O</kbd> OBS +5°, <kbd>I</kbd> +1° (add <kbd>Shift</kbd> to turn it the other way). <kbd>V</kbd> next VOR.</td></tr>
<tr><td>View</td><td><kbd>C</kbd> cockpit or outside. <kbd>Q</kbd>/<kbd>E</kbd> look left or right. <kbd>L</kbd> airport labels. <kbd>P</kbd> pause.</td></tr>
<tr><td>Game controller</td><td>Left stick yoke, triggers rudder, right stick throttle, A/B flaps, X brakes, bumpers trim, Y view, Start pause.</td></tr>
<tr><td>Yoke and pedals</td><td>Plug them in, then Controls › Bind each axis.</td></tr></table>`});}
/* ---------- lesson runner ---------- */
function newRunner(lesson,setup){const r={lesson,stepIdx:-1,c:null,notes:[],results:[],log:[],vor:{dots:0,flag:"OFF",dist:0,radial:0},obs:setup.obs||0,navId:setup.nav||null,start:performance.now(),
  note:(m,bad)=>{if(!r.notes.some(n=>n.m===m))r.notes.push({m,bad:!!bad});},setWeather:o=>R.setWeather(o)};
  if(setup._rw){const e=FWORLD.rwEnd(setup._rw[0],setup._rw[1]);r.rw=e;r.rwName=setup._rw[0]+" runway "+setup._rw[1];r.rwHdgM=(e.hdgT-FWORLD.magVarAt(e.x,e.z)+360)%360;}
  r.distFromThr=s=>{const e=r.rw;if(!e)return 0;return (s.pos[0]-e.x)*e.ux+(s.pos[2]-e.z)*e.uz-(e.dt||0);};
  r.lat=s=>{const e=r.rw;if(!e)return 0;return -(s.pos[0]-e.x)*e.uz+(s.pos[2]-e.z)*e.ux;};
  r.onFinalLine=s=>{const e=r.rw;if(!e)return false;return Math.abs(r.lat(s))<350&&r.distFromThr(s)<-300&&hd(s.out.hdgT,e.hdgT)<35;};
  return r;}
function paramVal(k,s,r){const o=s.out,I=s.inst;switch(k){case"alt":return I.alt;case"hdg":return I.hdg;case"hdgRw":return hd(o.hdg,r.rwHdgM||o.hdg);case"ias":return I.ias;case"bank":return o.bank;case"bankAbs":return Math.abs(o.bank);
  case"ball":return o.ball;case"vsi":return I.vsi;case"cl":return r.lat(s);case"cdi":return r.vor?r.vor.dots:0;case"agl":return o.agl;case"altMax":return I.alt;}return 0;}
function inTol(k,spec,v){const t=spec[0];if(k==="agl")return v>=t;if(k==="altMax")return v<=t;if(k==="hdg")return hd(v,t)<=spec[1];if(k==="hdgRw")return v<=spec[1];
  if(k==="ias")return v<=t+spec[1]&&v>=t-spec[2];return Math.abs(v-t)<=spec[1];}
function tolText(k,spec){const u={alt:" ft",hdg:"°",ias:" kt",bank:"°",bankAbs:"°",vsi:" fpm",cl:" m",cdi:" dots",agl:" ft AGL",hdgRw:"°"}[k]||"";
  if(k==="ias")return spec[0]+" +"+spec[1]+"/−"+spec[2]+u;if(k==="agl")return "≥ "+spec[0]+u;if(k==="altMax")return "≤ "+spec[0]+" ft";if(k==="hdgRw")return "runway ±"+spec[1]+"°";if(k==="cl")return "centerline ±"+spec[1]+u;if(k==="ball")return "centered";
  return (k==="hdg"?String(spec[0]).padStart(3,"0"):spec[0])+" ±"+spec[1]+u;}
const PNAME={alt:"Altitude",hdg:"Heading",hdgRw:"Heading",ias:"Airspeed",bank:"Bank",bankAbs:"Bank",ball:"Ball",vsi:"Vertical speed",cl:"Centerline",cdi:"Needle",agl:"Terrain clearance",altMax:"Altitude"};
function nextStep(r){const L=r.lesson;r.stepIdx++;r.c={time:0,dt:0,samples:{},n:0};const st=L.steps[r.stepIdx];if(!st){if(L.steps.length)finish(false);return;}
  if(st.act){try{st.act(sim,r.c,r);}catch(e){console.warn(e);}return nextStep(r);}
  if(st.quiz){paused=true;const q=st.quiz;const opts=q.a.map((t,i)=>({t,ok:i===0})).sort(()=>Math.random()-0.5);const fb=el("div");
    const card=el("div",{class:"card"},el("h2",{text:"What do you see?"}),el("p",{text:q.q}),el("div",{class:"row",style:"flex-direction:column;align-items:stretch"},opts.map(o=>el("button",{class:"btn",style:"text-align:left",text:o.t,onclick:()=>{
      r.results.push({say:"Recognize the failure",score:o.ok?1:0,grade:true,detail:o.ok?"Correct":"Missed: "+q.a[0]});card.querySelectorAll(".row button").forEach(b=>b.disabled=true);
      fb.append(el("p",{class:o.ok?"pass":"fail",text:o.ok?"Correct.":"Not quite."}),el("p",{text:q.why}),el("div",{class:"row"},el("button",{class:"btn mag",text:"Continue flying",onclick:()=>{closeDlg();paused=false;nextStep(r);}})));}}))),fb);
    dialog(card);return;}
  if(st.enter)try{st.enter(sim,r.c,r);}catch(e){}
  if(st.set)try{st.set(sim,r.c,r);}catch(e){}
  flash(st.say.split(".")[0]+".",2200);}
function tickRunner(r,dt){const L=r.lesson,st=L.steps[r.stepIdx];if(!st)return;const c=r.c;c.time+=dt;c.dt=dt;
  if(st.tick)st.tick(sim,c,r);if(L.watch)try{L.watch(sim,r);}catch(e){}
  if(st.track){c.acc=(c.acc||0)+dt;if(c.acc>=0.1){c.acc=0;c.n++;for(const k in st.track){const v=paramVal(k,sim,r);if(!c.samples[k])c.samples[k]=0;if(inTol(k,st.track[k],v))c.samples[k]++;}}}
  let done=false,timeout=false;
  if(st.secs!=null){done=c.time>=st.secs;if(st.stopIf&&st.stopIf(sim,c,r))done=true;}
  else if(st.until){done=!!st.until(sim,c,r);if(!done&&st.max&&c.time>st.max){done=true;timeout=true;}}
  if(done){c.done=!timeout;let score=null;
    if(st.score)score=st.score(c,sim,r);else if(st.track&&c.n&&Object.keys(st.track).length){score=Math.min(...Object.keys(st.track).map(k=>(c.samples[k]||0)/c.n));}
    if(timeout)score=Math.min(score==null?0:score,0.3);
    const graded=timeout&&!st.optional?true:st.grade!=null?!!st.grade:!!st.track&&st.secs!=null&&st.grade!==false;
    const det=st.track&&c.n&&Object.keys(st.track).length?Object.keys(st.track).map(k=>PNAME[k]+" "+Math.round((c.samples[k]||0)/c.n*100)+"% within "+tolText(k,st.track[k])).join("; "):timeout?"Ran out of time":"";
    r.results.push({say:st.say,score,grade:graded&&score!=null,detail:det+(timeout?" (timed out)":"")});
    if(st.landing)assessLanding(r);
    nextStep(r);}}
function assessLanding(r){const t=sim.lastTouch;if(!t){return;}const e=r.rw;let msgs=[],ok=true;
  msgs.push("Touchdown at "+Math.round(t.vs)+" fpm"+(t.vs>600?": hard.":t.vs>350?": firm.":": smooth."));if(t.vs>600)ok=false;
  if(e&&t.rwId&&t.rwId.r===e.R.r){const along=((t.x-e.x)*e.ux+(t.z-e.z)*e.uz-(e.dt||0))/FT,lat=(-(t.x-e.x)*e.uz+(t.z-e.z)*e.ux)/FT;const beyond=Math.round(along-1000);
    msgs.push("Touched down "+Math.round(along)+" ft past the threshold, "+(beyond>=0?beyond+" ft beyond":Math.abs(beyond)+" ft short of")+" the 1,000 ft aim point, "+Math.round(Math.abs(lat))+" ft "+(lat>0?"right":"left")+" of centerline.");
    if(beyond<-200||beyond>400){ok=false;msgs.push("ACS normal landing: within 400 ft beyond the aim point.");}
    const drift=hd(t.track,t.hdg);msgs.push("Drift at touchdown "+Math.round(drift)+"°"+(drift>5?": the airplane was moving sideways. Use more sideslip.":"."));if(drift>5)ok=false;}
  else if(e&&!r.lesson.landAnywhere){ok=false;msgs.push(t.rw?"Landed on the wrong runway.":"Landed off the runway.");}
  else if(t.rw){msgs.push("Landed on a runway.");}else{msgs.push("Landed off airport.");}
  r.landing={ok,msgs};r.results.push({say:"Landing",score:ok?1:0.4,grade:!!e,detail:msgs.join(" ")});}
function finish(crashed){if(!Ls||Ls.finished)return;Ls.finished=true;paused=true;const L=Ls.lesson;
  const graded=Ls.results.filter(x=>x.grade);const avg=graded.length?graded.reduce((a,x)=>a+x.score,0)/graded.length:(crashed?0:1);
  let pass=!crashed&&graded.every(x=>x.score>=0.8)&&(!L.grade||L.grade(Ls))&&!Ls.notes.some(n=>n.bad);
  if(L.id==="free")pass=!crashed;
  const pct=Math.round(avg*100);
  /* save and grade the topics */
  const api=GS.api;if(api&&L.id!=="free"){const st=api.state();st.flights=st.flights||{};const f=st.flights[L.id]||{n:0,best:0};f.n++;f.last=pct;f.best=Math.max(f.best,pass?pct:Math.min(pct,f.best||0));f.passed=f.passed||pass;f.at=Date.now();st.flights[L.id]=f;
    (L.topics||[]).forEach(id=>{if(!api.C[id])return;if(pass)api.grade(id,"first");else api.grade(id,"miss","Flight lesson \""+L.title+"\": "+(crashed||Ls.results.filter(x=>x.grade&&x.score<0.8).map(x=>x.say.split(".")[0]).slice(0,2).join("; ")||"see the debrief"));});api.save();}
  debrief(crashed,pass,pct);}
function debrief(crashed,pass,pct){const L=Ls.lesson,api=GS.api;
  const tbl=el("table",null,Ls.results.filter(x=>x.grade||x.detail).map(x=>el("tr",null,el("td",{text:x.say.split(".")[0]}),el("td",{style:"white-space:nowrap",class:x.grade?(x.score>=0.8?"pass":"fail"):"",text:x.grade?Math.round(x.score*100)+"%":""}),el("td",{class:"small",text:x.detail||""}))));
  const prof=el("canvas",{width:700,height:180,style:"width:100%;height:auto;border:1px solid #cdd4cb;border-radius:6px;background:#fff;margin-top:10px"});
  const ask=el("div");
  const card=el("div",{class:"card"},el("h2",{text:crashed?"Flight ended: "+crashed:pass?"Lesson passed":"Not yet"}),el("p",{class:"where",text:L.title+(L.id==="free"?"":" · "+pct+"%")}),
    L.acs?el("div",{class:"acs",text:L.acs}):null,
    Ls.notes.length?el("ul",null,Ls.notes.map(n=>el("li",{class:n.bad?"note-bad":"",text:n.m}))):null,tbl,
    el("p",{class:"small",style:"margin-top:10px;color:#55627a",text:"Profile: your altitude (blue) over the terrain below you (brown), for the whole flight."}),prof,
    L.topics&&L.topics.length&&api?el("p",{class:"small",style:"margin-top:10px"},"Course topics: ",L.topics.filter(id=>api.C[id]).map((id,i)=>[i?", ":"",el("a",{href:"#",text:api.C[id].t,onclick:e=>{e.preventDefault();exitFlight();api.review(id);}})]).flat()," ",pass?"(marked as practiced)":"(added to Re-teach)"):null,
    ask,
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Fly it again",onclick:()=>{closeDlg();restart();}}),
      api&&api.ai?el("button",{class:"btn",text:"Ask the instructor about this flight",onclick:()=>api.ai(ask,"Flight debrief","Debrief my simulator flight. Lesson: "+L.title+" at "+(L.where||"")+". Result: "+(crashed||(pass?"passed":"not passed"))+" "+pct+"%. Step results: "+Ls.results.map(x=>x.say.split(".")[0]+" "+(x.score!=null?Math.round(x.score*100)+"%":"")+" "+(x.detail||"")).join(" | ")+". Notes: "+Ls.notes.map(n=>n.m).join(" ")+". Explain what most likely went wrong in my technique, the aerodynamics behind it, and one thing to do differently next time. Keep it short.")}):null,
      el("button",{class:"btn",text:"Back to lessons",onclick:()=>exitFlight()})));
  dialog(card);drawProfile(prof);}
function drawProfile(cv){const g=cv.getContext("2d"),lg=Ls.log;if(lg.length<2)return;const W=cv.width,H=cv.height;let dist=[0];for(let i=1;i<lg.length;i++)dist.push(dist[i-1]+Math.hypot(lg[i].x-lg[i-1].x,lg[i].z-lg[i-1].z));
  const D=dist[dist.length-1]||1,hs=lg.map(p=>p.a).concat(lg.map(p=>p.g));const lo=Math.min(...hs)-200,hi=Math.max(...hs)+200;const X=d=>40+d/D*(W-50),Y=h=>H-20-(h-lo)/(hi-lo)*(H-30);
  g.fillStyle="#b59a6e";g.beginPath();g.moveTo(X(0),H-20);lg.forEach((p,i)=>g.lineTo(X(dist[i]),Y(p.g)));g.lineTo(X(D),H-20);g.fill();
  g.strokeStyle="#2459a6";g.lineWidth=2.5;g.beginPath();lg.forEach((p,i)=>i?g.lineTo(X(dist[i]),Y(p.a)):g.moveTo(X(0),Y(p.a)));g.stroke();
  g.fillStyle="#55627a";g.font="11px monospace";[lo+200,(lo+hi)/2,hi-200].forEach(h=>{g.fillText(Math.round(h/100)*100+"",2,Y(h)+4);});g.fillText((D/NM).toFixed(1)+" NM",W-50,H-5);}
/* ---------- the loop ---------- */
function frame(ts){raf=requestAnimationFrame(frame);let dt=Math.min(0.2,(ts-last)/1000||0);last=ts;if(!sim||!R)return;
  const act=FINPUT.apply(sim,dt,R);
  if(act.pause)togglePause();if(act.view)R.view=R.view==="cockpit"?"chase":"cockpit";if(act.labels)R.labels=!R.labels;
  if(act.flapDown)sim.ctl.flapIdx=Math.min(3,sim.ctl.flapIdx+1);if(act.flapUp)sim.ctl.flapIdx=Math.max(0,sim.ctl.flapIdx-1);if(act.carb){sim.ctl.carbHeat=!sim.ctl.carbHeat;flash(sim.ctl.carbHeat?"Carb heat ON":"Carb heat OFF",1200);}
  if(act.obs&&Ls){Ls.obs=(Ls.obs+act.obs+360)%360;}if(act.nav&&Ls){const vs=nearVors();const i=vs.findIndex(v=>v.id===Ls.navId);Ls.navId=vs[(i+1)%vs.length].id;flash("NAV: "+navLabel(),1400);}
  if(!paused){sim.step(dt);if(!sim.eng.running&&sim.ctl.thr>0.5&&sim.eng.why!=="engine failure"&&Math.random()<dt*0.5&&sim.tryRestart())flash("Engine restarted",1500);
    if(Ls){Ls.vor=sim.vor(FWORLD.vor(Ls.navId),Ls.obs);tickRunner(Ls,dt);Ls.logT=(Ls.logT||0)+dt;if(Ls.logT>1){Ls.logT=0;Ls.log.push({x:sim.pos[0],z:sim.pos[2],a:sim.pos[1]/FT,g:sim.fieldElev/FT});}
      globalWatch(dt);}
    if(sim.crashed&&Ls&&!Ls.finished){flash(sim.crashed,3000);setTimeout(()=>finish(sim.crashed),1200);}}
  R.frame(sim,paused?0:dt);
  FPANEL.draw(sim,{obs:Ls?Ls.obs:0,vor:Ls&&Ls.vor?Ls.vor:{dots:0,flag:"OFF"},navLabel:navLabel()});
  hud(dt);updAudio();
  if(R.pending>0&&ui.load.isConnected&&Ls&&Ls.loading){}}
function nearVors(){return FWORLD.vors.slice().sort((a,b)=>Math.hypot(a.x-sim.pos[0],a.z-sim.pos[2])-Math.hypot(b.x-sim.pos[0],b.z-sim.pos[2])).slice(0,6);}
function navLabel(){if(!Ls||!Ls.navId)return "NAV –";const v=FWORLD.vor(Ls.navId);return v?v.id+" "+v.mhz:"";}
function globalWatch(dt){const o=sim.out,L=Ls.lesson;
  if(o.flapSet>10&&sim.inst.ias>87&&o.flaps>10)Ls.note("Flaps beyond 10° above 85 knots (Vfe). That can damage the flaps.",true);
  if(sim.inst.ias>163)Ls.note("Exceeded Vne, the never exceed speed (163 knots).",true);
  if(o.g>3.8&&!o.wow&&o.agl>15)Ls.note("Load factor reached "+o.g.toFixed(1)+" g, above the 3.8 g normal category limit.",true);
  if(L.noStall&&o.stalled>0.3)Ls.note("Unintended stall.",true);
  /* coaching nudges */
  const cz=Ls.cz=Ls.cz||{};const nudge=(k,cond,msg)=>{if(cond){cz[k]=(cz[k]||0)+dt;if(cz[k]>2.5&&!(cz[k+"t"]>0)){flash(msg);cz[k+"t"]=8;}}else cz[k]=0;if(cz[k+"t"]>0)cz[k+"t"]-=dt;};
  nudge("ball",o.ball>0.07&&!o.wow,"Step on the ball: right rudder");nudge("ballL",o.ball<-0.07&&!o.wow,"Step on the ball: left rudder");
  nudge("slow",!o.wow&&sim.inst.ias<1.15*48&&o.flapSet<20&&!o.stalled,"Airspeed is getting low");
  nudge("terr",!o.wow&&o.agl<400&&o.vs<-400&&!(Ls.rw&&Math.abs(Ls.lat(sim))<300),"Terrain. Pull up");}
function hud(dt){const o=sim.out,I=sim.inst;ui.hudT=(ui.hudT||0)+dt;if(ui.hudT<0.1&&dt)return;ui.hudT=0;
  const st=Ls&&Ls.lesson.steps[Ls.stepIdx];
  if(Ls&&st&&st.say){ui.coach.hidden=false;ui.coach.textContent="";ui.coach.append(el("h4",{text:Ls.lesson.title+"  ·  step "+(Ls.stepIdx+1)+" of "+Ls.lesson.steps.length}),el("div",{class:"say",text:st.say}));
    if(st.track&&assist){const t=el("div",{class:"trk"});for(const k in st.track){const v=paramVal(k,sim,Ls),ok=inTol(k,st.track[k],v);
        const vs=k==="hdg"?String(Math.round(v)).padStart(3,"0")+"°":k==="ball"?(Math.abs(v)<0.04?"centered":v>0?"right":"left"):k==="cl"?Math.round(v)+" m":k==="cdi"?v.toFixed(1):fmt(v);
        t.append(el("span",{text:PNAME[k]}),el("span",{class:ok?"ok":"bad",text:vs+"   target "+tolText(k,st.track[k])}));}ui.coach.append(t);}
    if(st.secs)ui.coach.append(el("div",{class:"small",style:"margin-top:4px;color:#9fb2c8",text:Math.max(0,Math.ceil(st.secs-Ls.c.time))+" s"}));}
  else if(Ls&&Ls.lesson.id==="free"){ui.coach.hidden=false;ui.coach.textContent="";ui.coach.append(el("h4",{text:"Free flight"}),el("div",{class:"say",text:Ls.lesson.where}));}
  else ui.coach.hidden=true;
  ui.strip.textContent="";ui.strip.hidden=!assist;if(assist){const w=sim.wind,wv=Math.round(w.kt);[["IAS",fmt(I.ias)+" kt"],["GS",fmt(o.gs)+" kt"],["ALT",fmt(I.alt)],["AGL",fmt(Math.max(0,o.agl))],["VS",fmt(o.vs)],["HDG",String(Math.round(o.hdg)).padStart(3,"0")],["DA",fmt(Math.round(o.da/100)*100)],["WIND",wv?String(Math.round((w.from-sim.magVar+360)%360)).padStart(3,"0")+"/"+wv:"calm"],["OAT",Math.round(o.oat)+"°C"]].forEach(([k,v])=>ui.strip.append(el("div",null,el("b",{text:k}),v)));}
  ui.aoa.hidden=!assist;const ratio=Math.max(0,Math.min(1,(sim.aero.alpha-(-0.05))/(sim.aero.crit+0.05)));ui.aoa.firstChild.style.height=(ratio*100)+"%";ui.aoa.firstChild.style.background=ratio>0.9?"#ff5c4d":ratio>0.75?"#f2c21b":"#7ee2a4";
  ui.warn.textContent=o.stalled>0.3?"STALL":"";
  ui.map.hidden=!mapOn;if(mapOn)drawMap();}
function drawMap(){const c=ui.map,g=c.getContext("2d"),W=c.width,H=c.height,b=FWORLD.T.base;const span=[60000,30000,120000][mapScale]||60000,px=W/span;
  g.fillStyle="#333";g.fillRect(0,0,W,H);g.save();g.translate(W/2,H/2);
  if(relief){const sx=(sim.pos[0]-b.x0)/b.step-span/2/b.step,sz=(sim.pos[2]-b.z0)/b.step-span/2/b.step;g.drawImage(relief,sx,sz,span/b.step,span/b.step,-W/2,-H/2,W,H);}
  const P=(x,z)=>[(x-sim.pos[0])*px,(z-sim.pos[2])*px];
  g.lineCap="round";FWORLD.rws.forEach(R=>{const [a,b2]=P(R.lx,R.lz),[c2,d]=P(R.r.hx,R.r.hz);if(Math.abs(a)>W||Math.abs(b2)>H)return;g.strokeStyle="#16233a";g.lineWidth=Math.max(3,R.hw*2*px);g.beginPath();g.moveTo(a,b2);g.lineTo(c2,d);g.stroke();});
  g.font="bold 20px sans-serif";g.textAlign="left";FWORLD.airports.forEach(a=>{const [x,z]=P(a.x,a.z);if(Math.abs(x)>W/2||Math.abs(z)>H/2)return;g.fillStyle="#b0237d";g.beginPath();g.arc(x,z,6,0,7);g.fill();g.fillStyle="#16233a";g.fillText(a.id,x+9,z-6);});
  g.font="bold 16px sans-serif";FWORLD.vors.forEach(v=>{const [x,z]=P(v.x,v.z);if(Math.abs(x)>W/2||Math.abs(z)>H/2)return;g.strokeStyle="#2459a6";g.lineWidth=2;g.beginPath();g.arc(x,z,9,0,7);g.stroke();g.fillStyle="#2459a6";g.fillText(v.id,x+11,z+16);});
  g.rotate(sim.out.hdgT*Math.PI/180);g.fillStyle="#fff";g.strokeStyle="#000";g.lineWidth=2;g.beginPath();g.moveTo(0,-16);g.lineTo(10,12);g.lineTo(0,6);g.lineTo(-10,12);g.closePath();g.fill();g.stroke();g.restore();
  g.fillStyle="rgba(0,0,0,.6)";g.fillRect(0,H-30,W,30);g.fillStyle="#fff";g.font="16px monospace";g.fillText("N↑  "+Math.round(span/NM)+" NM across  (tap to zoom)",8,H-10);}
/* ---------- start / stop ---------- */
let current=null;
S.fly=async function(lesson){current=lesson;buildScreen();paused=true;
  ui.view.addEventListener("pointerdown",()=>{startAudio();});
  window.addEventListener("resize",sizeAll);
  try{await S.ensure();}catch(e){ui.load.textContent="Could not load the simulator: "+e.message;return;}
  ui.load.remove();
  if(!R){R=FWORLD.build(ui.view,{season:lesson.season});}else ui.view.prepend(R.renderer.domElement);
  ui.view.append(ui.coach,ui.flash,ui.tools,ui.strip,ui.aoa,ui.map,ui.warn);
  ui.map.addEventListener("click",()=>{mapScale=(mapScale+1)%3;});
  setupTouch();sizeAll();restart(true);
  cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);};
function restart(first){const lesson=current;const o=lesson.setup();sim=sim||new FSIM.Sim();
  o.groundFn=FWORLD.groundFn;sim.reset(o);Ls=newRunner(lesson,o);R.view="cockpit";R.lookYaw=0;
  R.setWeather(o.weather||{visSM:o.visSM||50,cloud:o.cloud||null});R.prime(sim.pos[0],sim.pos[2],sim.out.agl*FT);
  paused=true;const ap=o._rw?FWORLD.ap(o._rw[0]):null;
  const facts=el("p",{class:"small",style:"color:#55627a"},"Field and weather: ",(ap?ap.id+" "+ap.name+", elevation "+fmt(ap.elev)+" ft. ":""),"Temperature "+Math.round(sim.out.oat)+"°C, density altitude at the start "+fmt(Math.round(sim.out.da/100)*100)+" ft. ",
    "Wind "+(sim.wind.kt?String(Math.round((sim.wind.from-sim.magVar+360)%360)).padStart(3,"0")+" at "+sim.wind.kt+(sim.wind.gust?" gusting "+(sim.wind.kt+sim.wind.gust):"")+" knots":"calm")+". Weight "+fmt(sim.weight)+" lb.",
    ap&&ap.freq&&ap.freq.length?" Frequencies: "+ap.freq.slice(0,5).map(f=>f.t+" "+f.mhz).join(", ")+".":"");
  const card=el("div",{class:"card"},el("h2",{text:lesson.title}),el("p",{class:"where",text:lesson.where||""}),lesson.acs?el("div",{class:"acs",text:lesson.acs}):null,el("div",{html:lesson.brief||""}),facts,
    el("details",null,el("summary",{text:"Controls"}),keyHelp()),
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Start flying",onclick:()=>{startAudio();closeDlg();paused=false;if(Ls.stepIdx<0)nextStep(Ls);}}),el("button",{class:"btn",text:"Back to lessons",onclick:()=>exitFlight()})),
    el("p",{class:"small",style:"color:#55627a;margin-top:12px",text:"Terrain: public elevation data (Mapzen/AWS Terrain Tiles). Airports, runways and frequencies: OurAirports. The airplane is a 172-class trainer tuned to book numbers within a few percent. Practice, not a substitute for a CFI or the current Chart Supplement."}));
  dialog(card);}
function exitFlight(){cancelAnimationFrame(raf);paused=true;if(audio){try{audio.A.close();}catch(e){}audio=null;}if(ov){if(R&&R.renderer.domElement.parentNode)R.renderer.domElement.remove();ov.remove();ov=null;}window.removeEventListener("resize",sizeAll);Ls=null;
  if(GS.api)GS.api.route();}
window.addEventListener("keydown",e=>{if(!ov)return;if(FINPUT.onKey(e,true))e.preventDefault();},true);
window.addEventListener("keyup",e=>{if(!ov)return;FINPUT.onKey(e,false);},true);
window.addEventListener("blur",()=>{if(ov&&!paused&&Ls&&!Ls.finished)togglePause(true);});
/* touch controls on tablets */
function setupTouch(){if(!matchMedia("(pointer:coarse)").matches)return;const pad=el("div",{class:"yokepad"},el("i")),knob=pad.firstChild;
  const mv=e=>{const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;const cx=Math.max(-1,Math.min(1,x)),cy=Math.max(-1,Math.min(1,y));FINPUT.state.touch={x:cx,y:cy};knob.style.left=(53+cx*53)+"px";knob.style.top=(53+cy*53)+"px";};
  pad.addEventListener("pointerdown",e=>{pad.setPointerCapture(e.pointerId);mv(e);});pad.addEventListener("pointermove",e=>{if(FINPUT.state.touch)mv(e);});
  const up=()=>{FINPUT.state.touch=null;knob.style.left="53px";knob.style.top="53px";};pad.addEventListener("pointerup",up);pad.addEventListener("pointercancel",up);
  const thr=el("input",{type:"range",min:0,max:100,value:0,"aria-label":"Throttle"});thr.addEventListener("input",()=>{sim.ctl.thr=thr.value/100;});
  const b=(t,fn)=>el("button",{class:"tb",text:t,onpointerdown:e=>{e.preventDefault();fn(true);},onpointerup:()=>fn(false)});
  const col=el("div",{class:"col"},b("Flaps ↓",d=>{if(d)sim.ctl.flapIdx=Math.min(3,sim.ctl.flapIdx+1);}),b("Flaps ↑",d=>{if(d)sim.ctl.flapIdx=Math.max(0,sim.ctl.flapIdx-1);}),b("Trim ↑",d=>{if(d)sim.ctl.trim=Math.min(1,sim.ctl.trim+0.08);}),b("Trim ↓",d=>{if(d)sim.ctl.trim=Math.max(-1,sim.ctl.trim-0.08);}),b("Brakes",d=>{sim.ctl.brake=d?1:0;}),
    b("◀ Rudder",d=>{sim.ctl.rud=d?-0.7:0;}),b("Rudder ▶",d=>{sim.ctl.rud=d?0.7:0;}));
  setInterval(()=>{if(sim&&document.activeElement!==thr)thr.value=Math.round(sim.ctl.thr*100);},500);
  ui.view.append(pad,el("div",{class:"thrpad"},col,thr));}
/* controls and binding dialog */
function controlsDlg(){paused=true;const info=FINPUT.padsInfo();const B=FINPUT.bindings();const status=el("p",{class:"small"});
  const row=(fn,label)=>{const cur=B[fn];const inv=el("input",{type:"checkbox",style:"width:auto"});inv.checked=!!(cur&&cur.inv);inv.onchange=()=>{const b=FINPUT.bindings();if(b[fn]){b[fn].inv=inv.checked;FINPUT.saveBindings(b);}};
    return el("tr",null,el("td",{text:label}),el("td",{class:"small",text:cur?(cur.pad.slice(0,28)+" axis "+cur.axis):"not bound"}),el("td",null,el("label",{style:"display:flex;gap:4px;align-items:center;margin:0"},inv,"invert")),
      el("td",null,el("button",{class:"btn",text:"Bind",onclick:()=>{status.textContent="Move the "+label.toLowerCase()+" control fully, then back.";FINPUT.learnAxis(fn,b=>{status.textContent=b?"Bound.":"Nothing moved. Try again.";setTimeout(controlsDlg,600);});}})),
      el("td",null,cur?el("button",{class:"btn",text:"Clear",onclick:()=>{const b=FINPUT.bindings();delete b[fn];FINPUT.saveBindings(b);controlsDlg();}}):null));};
  dialog(el("div",{class:"card"},el("h2",{text:"Controls"}),
    el("p",{text:info.length?"Connected: "+info.map(p=>p.id.slice(0,40)+(p.mapping==="standard"?" (standard game controller)":"")).join("; "):"No controller detected yet. Plug it in and press any button on it."}),
    el("p",{class:"small",text:"Game controllers work with no setup. A yoke, throttle quadrant or rudder pedals each show up as a controller of their own: bind each axis once and it's remembered in this browser."}),
    el("table",null,row("ail","Aileron (yoke left and right)"),row("elev","Elevator (yoke in and out)"),row("rud","Rudder pedals"),row("thr","Throttle lever"),row("brakeL","Left toe brake"),row("brakeR","Right toe brake")),status,
    el("h3",{text:"Keyboard",style:"margin-top:14px"}),keyHelp(),
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Done",onclick:()=>{FINPUT.cancelLearn();closeDlg();paused=!!(Ls&&(Ls.stepIdx<0||Ls.finished));}}))));}

/* ---------- the lesson list page inside the course ---------- */
S.page=function(main){const api=GS.api;const st=api?api.state():{};const fl=st.flights||{};
  const wrap=el("div");main.append(el("h1",{text:"Flight simulator"}),el("p",{class:"lede",text:"Fly what you study, over real Colorado terrain from your home fields at Centennial and Rocky Mountain Metro out to the mountain airports. Each lesson briefs you, coaches you step by step, grades you, and feeds the result back into your course record."}),wrap);
  const done=FLESSONS.list.filter(l=>fl[l.id]&&fl[l.id].passed).length;
  wrap.append(el("div",{class:"card",style:"display:flex;gap:16px;align-items:center;flex-wrap:wrap;justify-content:space-between"},
    el("div",null,el("h3",{text:done+" of "+FLESSONS.list.length+" flight lessons passed"}),el("p",{class:"muted small",style:"margin:4px 0 0",text:"Keyboard, game controller, yoke and pedals, or touch. Works in Chrome or Safari on a Mac, PC or iPad."})),
    el("div",{class:"row",style:"gap:8px;display:flex;flex-wrap:wrap"},el("button",{class:"btn mag",text:"Free flight",onclick:()=>freeDlg(main)}),el("button",{class:"btn quiet",text:"Controls and keys",onclick:()=>{S.fly({id:"keys",title:"Controls",setup:()=>FLESSONS.helpers.onRunway("KAPA","35L"),steps:[],brief:"<p>Sitting on the runway at Centennial with the engine idling. Open Controls to bind a yoke or pedals, or look over the keys, then exit.</p>"});}}))));
  FLESSONS.groups.forEach(gp=>{const sec=el("section",{style:"margin-top:26px"},el("h2",{text:gp.title}),el("p",{class:"muted",style:"margin:4px 0 10px",text:gp.blurb}));
    const list=el("div",{class:"weak"});
    FLESSONS.list.filter(l=>l.group===gp.id).forEach(l=>{const f=fl[l.id];const codes=api?[...new Set([].concat(...(l.topics||[]).map(id=>api.acs(id))))].slice(0,3):[];
      list.append(el("button",{onclick:()=>S.fly(l)},el("span",null,l.title,el("span",{class:"why",text:l.where+(codes.length?"  ·  "+codes.join(" "):"")})),
        el("span",{class:"pill "+(f?(f.passed?"ok":"warn"):"mag"),text:f?(f.passed?"Passed "+f.best+"%":"Last "+f.last+"%"):"Fly"})));});
    sec.append(list);wrap.append(sec);});
  wrap.append(el("p",{class:"small muted",style:"margin-top:24px",text:"Data: terrain from Mapzen/AWS Terrain Tiles (public sources including USGS), sampled at about 240 m across the region and 60 m within 14 km of each airport, so peaks read a little low. Airports, runways, frequencies and VORs from OurAirports, which can lag FAA changes. Magnetic variation uses each area's published VOR variation. Always use the current FAA Chart Supplement and sectional for real flights."}));};
function freeDlg(main){const aps=()=>FWORLD.airports||[];
  const go=async()=>{await S.ensure();};
  const card=el("div",{class:"card"});
  const sel=(id,opts,val)=>{const s=el("select",{id});opts.forEach(o=>s.append(el("option",{value:o[0],text:o[1]})));if(val!=null)s.value=val;return s;};
  const host=el("div",{class:"dlgwrap"});
  (async()=>{await S.ensure();const A=aps();const rwOpts=[];A.forEach(a=>a.rw.forEach(r=>{[r.le,r.he].forEach(id=>rwOpts.push([a.id+"|"+id,a.id+" "+a.name.replace(/ Airport.*$/,"")+" · runway "+id+" · "+Math.round(r.len).toLocaleString()+" ft"]));}));
    const f={start:sel("ff-start",rwOpts,"KAPA|35L"),mode:sel("ff-mode",[["rw","On the runway"],["final","3 NM final"],["air","In the air, 2,500 ft above the field"]],"rw"),
      temp:el("input",{type:"number",value:10,id:"ff-t"}),wdir:el("input",{type:"number",value:0,id:"ff-wd"}),wkt:el("input",{type:"number",value:0,id:"ff-wk"}),gust:el("input",{type:"number",value:0,id:"ff-g"}),
      vis:el("input",{type:"number",value:30,id:"ff-v"}),cb:el("input",{type:"number",value:0,id:"ff-cb",placeholder:"none"}),cov:sel("ff-cov",[["0","Clear"],["0.3","Scattered"],["0.6","Broken"],["1","Overcast"]],"0"),
      wt:el("input",{type:"number",value:2300,id:"ff-w",min:1800,max:2550}),cg:sel("ff-cg",[["0.2","Forward"],["0.5","Middle"],["0.9","Aft"]],"0.5"),turb:sel("ff-tb",[["0","None"],["1","Light"],["2.5","Moderate"]],"0")};
    card.append(el("h2",{text:"Free flight"}),el("div",{class:"grid2"},
      el("div",null,el("label",{for:"ff-start",text:"Airport and runway"}),f.start),el("div",null,el("label",{for:"ff-mode",text:"Start"}),f.mode),
      el("div",null,el("label",{for:"ff-t",text:"Temperature at the field, °C"}),f.temp),el("div",null,el("label",{for:"ff-w",text:"Weight, lb (gross 2,550)"}),f.wt),
      el("div",null,el("label",{for:"ff-wd",text:"Wind from, degrees magnetic"}),f.wdir),el("div",null,el("label",{for:"ff-wk",text:"Wind speed, knots"}),f.wkt),
      el("div",null,el("label",{for:"ff-g",text:"Gusts, extra knots"}),f.gust),el("div",null,el("label",{for:"ff-tb",text:"Turbulence"}),f.turb),
      el("div",null,el("label",{for:"ff-v",text:"Visibility, statute miles"}),f.vis),el("div",null,el("label",{for:"ff-cov",text:"Clouds"}),f.cov),
      el("div",null,el("label",{for:"ff-cb",text:"Cloud base, ft MSL"}),f.cb),el("div",null,el("label",{for:"ff-cg",text:"Center of gravity"}),f.cg)),
      el("p",{class:"small",style:"margin-top:10px;color:#55627a",text:"Mountain wind is on: wind blowing over ridges makes lift on the windward side and sink and turbulence on the lee side."}),
      el("div",{class:"row"},el("button",{class:"btn mag",text:"Fly",onclick:()=>{const [ap,rw]=f.start.value.split("|");const H=FLESSONS.helpers;const mv=FWORLD.magVarAt(FWORLD.ap(ap).x,FWORLD.ap(ap).z);
        const wx={windFrom:(+f.wdir.value||0)+mv,windKt:+f.wkt.value||0,gustKt:+f.gust.value||0,tempC:+f.temp.value,weight:Math.max(1700,Math.min(2550,+f.wt.value||2300)),cg:+f.cg.value,turb:+f.turb.value,
          weather:{visSM:+f.vis.value||30,cloud:+f.cov.value>0?{baseFt:+f.cb.value||(FWORLD.ap(ap).elev+4000),cover:+f.cov.value,tops:(+f.cb.value||(FWORLD.ap(ap).elev+4000))+3000}:null}};
        const e=FWORLD.rwEnd(ap,rw);const lesson={id:"free",title:"Free flight: "+ap+" runway "+rw,where:FWORLD.ap(ap).name,steps:[],brief:"<p>Fly anywhere. Press <kbd>P</kbd> to pause, then exit when you're done.</p>",
          setup:()=>f.mode.value==="rw"?H.onRunway(ap,rw,wx):f.mode.value==="final"?H.onFinal(ap,rw,3,wx):Object.assign(H.nearAp(ap,-e.ux*3,-e.uz*3,2500,(e.hdgT-mv+360)%360,wx),{_rw:[ap,rw]})};
        closeX();S.fly(lesson);}}),el("button",{class:"btn",text:"Cancel",onclick:()=>closeX()})));})();
  const back=el("div",{style:"position:fixed;inset:0;background:rgba(6,10,15,.6);display:grid;place-items:center;z-index:40;padding:16px;overflow:auto"},el("div",{style:"background:var(--panel,#fff);color:var(--ink,#16233a);border-radius:10px;max-width:720px;width:100%;padding:20px 22px"},card));
  card.append(el("p",{class:"muted",text:"Loading airports…"}));
  function closeX(){back.remove();}
  document.body.append(back);
  const obs=new MutationObserver(()=>{const m=card.querySelector("p.muted");if(card.children.length>1&&m&&m.textContent==="Loading airports…")m.remove();});obs.observe(card,{childList:true});}
/* the 'Fly this' links from course topics */
S._dbg=()=>({sim,Ls,R});
/* test hook: run the lesson faster than real time, optionally with a scripted pilot */
S._advance=function(secs,pilot){const dt=1/30;for(let t=0;t<secs;t+=dt){if(!Ls||Ls.finished||paused&&!Ls.quizOpen)break;if(pilot)pilot(sim,Ls);sim.step(dt);Ls.vor=sim.vor(FWORLD.vor(Ls.navId),Ls.obs);tickRunner(Ls,dt);globalWatch(dt);
  Ls.logT=(Ls.logT||0)+dt;if(Ls.logT>1){Ls.logT=0;Ls.log.push({x:sim.pos[0],z:sim.pos[2],a:sim.pos[1]/FT,g:sim.fieldElev/FT});}
  if(sim.crashed&&!Ls.finished){finish(sim.crashed);break;}}return {step:Ls?Ls.stepIdx:-1,finished:Ls?!!Ls.finished:true,crashed:sim.crashed,paused};};
S._begin=()=>{closeDlg();paused=false;if(Ls.stepIdx<0)nextStep(Ls);};
S.forTopic=id=>FLESSONS.list.filter(l=>(l.topics||[]).includes(id));
})();
