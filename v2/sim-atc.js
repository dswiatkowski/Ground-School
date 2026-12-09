/* Ground School flight simulator: radio and ATC, version 2.
   You talk (push to talk with the page's dictation, or type) and the controllers answer in their own voices. A radio stack with COM1 and
   COM2 (active and standby, flip), a transponder, and frequencies from the airport data: nobody answers on the wrong frequency.
   Facilities: ATIS (plays when you tune it), Ground (taxi via the real parallel taxiway from OpenStreetMap, hold short at the real hold
   point), Tower (takeoff clearances, line up and wait, hold short, pattern entries, extend downwind, number two, 360s, go-arounds, exits),
   Denver Approach (flight following: squawk, radar contact, traffic, termination), and CTAF self-announce at non-towered fields.
   Readbacks: runway assignments, hold short, line up and wait and takeoff and landing clearances must be read back; a missing hold short
   readback gets "read back hold short instructions" (AIM 4-3-18 and JO 7110.65). Other airplanes talk on frequency, including ones with
   call signs close to yours. Lost communications with light gun signals, and Mayday. Graded as ACS task PA.III.A in radio lessons.
   Class D, C and B checks use the real FAA airspace polygons. Phraseology follows AIM chapter 4 in simplified form. */
(function(){
"use strict";
const A={};window.FATC=A;
const FT=0.3048,NM=1852,R2D=180/Math.PI;
const CS={full:"Skyhawk One Seven Two Golf Sierra",short:"Skyhawk Two Golf Sierra",text:"N172GS",tail:"172gs",shortN:"2gs"};
const CSM={tail:"172gs",short:"2gs"};
const PHON="Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliet Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey Xray Yankee Zulu".split(" ");
const RF=()=>window.FRADIO;
const sayRw=id=>RF()?RF().sayRw(id):id;
/* taxiway names the way they're spoken: A18 -> Alpha 18 */
const phon=t=>String(t).replace(/^([A-Z]+)/,m=>m.split("").map(c=>PHON[c.charCodeAt(0)-65]).join(" ")).replace(/([a-z])(\d)/,"$1 $2");
let st=null;
function nameOf(ap){return ap.name.replace(/ (Regional |Municipal |County |Metropolitan )?Airport.*$/,"").replace(/ \(.*\)/,"").replace(/^Rocky Mountain$/,"Rocky Mountain Metro").replace(/^Aspen-Pitkin County$/,"Aspen");}
function freqs(ap){const f={};(ap.freq||[]).forEach(x=>{const t=x.t.toUpperCase();if(/TWR/.test(t))f.twr=x.mhz;else if(/ATIS/.test(t))f.atis=x.mhz;else if(/GND/.test(t))f.gnd=x.mhz;else if(/CLD/.test(t))f.cd=x.mhz;else if(/^A\/D|^APP|CNTR/.test(t))f.app=f.app||x.mhz;else if(/^DEP/.test(t))f.dep=x.mhz;else if(/CTAF/.test(t))f.ctaf=f.ctaf||x.mhz;else if(/UNIC/.test(t))f.unicom=x.mhz;else if(/AWOS|ASOS/.test(t))f.awos=x.mhz;});
  if(!f.twr&&!f.ctaf)f.ctaf=f.unicom||"122.9";if(f.twr&&f.ctaf===f.twr)delete f.ctaf;return f;}
const fq=v=>v==null?null:(+v).toFixed(3);
const same=(a,b)=>a!=null&&b!=null&&Math.abs(+a-+b)<0.004;
function appName(ap){const n=(ap.freq||[]).find(x=>/A\/D|APP|CNTR/.test(x.t.toUpperCase()));if(!n)return "Approach";const d=n.d.toUpperCase();return /DENVER/.test(d)?"Denver Approach":/SPRINGS/.test(d)?"Springs Approach":/ASPEN|APP\/DEP/.test(d)&&ap.id==="KASE"?"Aspen Approach":"Approach";}
/* pick the runway most into the wind; parallels get left or right traffic by side */
function activeRunway(ap,sim){const W=window.FWORLD;let best=null,bs=-1e9;const wf=(sim.wind.from)*Math.PI/180;
  W.rws.filter(R=>R.ap===ap&&R.paved).forEach(R=>{[["le",R.hdgT],["he",(R.hdgT+180)%360]].forEach(([end,h])=>{const id=R.r[end];const hw=sim.wind.kt*Math.cos(wf-h*Math.PI/180)+R.len/2000;if(hw>bs){bs=hw;best={id,R,hdgT:h};}});});
  if(best){best.e=W.rwEnd(ap.id,best.id);best.side=best.e&&best.e.tp==="R"?"right":best.e&&best.e.tp==="L"?"left":/R$/.test(best.id)?"right":"left";}return best;}
A.activeRunway=activeRunway;
/* the parallel taxiway and the hold point at the departure end, from OpenStreetMap */
function taxiPlan(ap,rw){const F=window.FAIRPORT&&FAIRPORT.featuresFor?FAIRPORT.featuresFor(ap.id):null;if(!F||!rw)return null;const e=rw.e;const len=e.len||2500;
  const along=(x,z)=>(x-e.x)*e.ux+(z-e.z)*e.uz,lat=(x,z)=>-(x-e.x)*e.uz+(z-e.z)*e.ux;const score={};
  (F.taxi||[]).forEach(t=>{if(!t.r)return;const L=(t.r.match(/^[A-Z]+/)||[""])[0];if(!L)return;const P=t.p;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],sl=Math.hypot(dx,dz);if(sl<1)continue;
      const par=Math.abs((dx*e.ux+dz*e.uz)/sl),mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,al=along(mx,mz),la=Math.abs(lat(mx,mz));if(par>0.95&&la>60&&la<320&&al>-100&&al<len+100&&t.r===L)score[L]=(score[L]||0)+sl;}});
  let via=null,bs=0;for(const k in score)if(score[k]>bs){bs=score[k];via=k;}
  const pair=rw.R?(rw.R.r.le+"/"+rw.R.r.he):rw.id;let hold=null,hd=1e9;
  (F.hold||[]).forEach(h=>{const [tw,rws]=h.n.split("@");if(!rws||!rws.split("/").includes(rw.id))return;const al=along(h.x,h.z);if(al<-200||al>500)return;const d=Math.abs(al)+Math.abs(lat(h.x,h.z))*0.2;if(d<hd){hd=d;hold={tw,x:h.x,z:h.z,lat:lat(h.x,h.z)};}});
  if(!via&&hold)via=(hold.tw.match(/^[A-Z]+/)||[""])[0]||null;
  return via||hold?{via,hold}:null;}
A.taxiPlan=(apId,rwId)=>{const ap=window.FWORLD.ap(apId);if(!ap)return null;const W=window.FWORLD;const e=W.rwEnd(apId,rwId);const R=W.rws.find(r=>r.ap===ap&&(r.r.le===rwId||r.r.he===rwId));return taxiPlan(ap,{id:rwId,e,R});};
/* a start on the parallel taxiway, short of the hold point, pointing toward it */
A.taxiStart=function(apId,rwId,back){const p=A.taxiPlan(apId,rwId);const W=window.FWORLD;const e=W.rwEnd(apId,rwId);if(!p||!p.hold)return null;const s=Math.sign(p.hold.lat)||1;
  const F=FAIRPORT.featuresFor(apId);let best=null,bd=1e9;const tx=e.x-e.uz*p.hold.lat*1,tz=e.z+e.ux*p.hold.lat*1;const want=back||380;
  (F.taxi||[]).forEach(t=>{if(t.r!==p.via)return;t.p.forEach(q=>{const al=(q[0]-e.x)*e.ux+(q[1]-e.z)*e.uz;const d=Math.abs(al-want);if(d<bd){bd=d;best=q;}});});
  if(!best)best=[e.x+e.ux*want-e.uz*p.hold.lat,e.z+e.uz*want+e.ux*p.hold.lat];
  const hdgT=(e.hdgT+180)%360;return {onGround:true,x:best[0],z:best[1],hdgT,thr:0,flapIdx:0,trim:0,magVar:W.magVarAt(best[0],best[1]),_rw:[apId,rwId]};};
/* ---------- start / stop ---------- */
A.start=function(sim,Ls,opts){opts=opts||{};const W=window.FWORLD;
  st={sim,Ls,log:[],ap:null,contact:{},cleared:{to:false,land:false},traffic:[],voice:opts.voice!==false,pending:[],opts,
    atisLetter:PHON[(new Date().getHours()+3)%26],exp:{},announced:{},full:opts.radio==="full",calls:[],notes:[],rbStats:{req:0,ok:0,prompted:0},
    radio:{com1:{a:null,s:null},com2:{a:null,s:null},tx:1,mon2:true,xpdr:{code:opts.squawk||"1200",mode:"ALT",ident:0},failed:!!opts.lostComms},
    chatT:8+Math.random()*10,ff:{},lg:null,mayday:null,hints:opts.hints!==false&&!opts.radio};
  const near=opts.ap?W.ap(opts.ap):nearestAp(sim);if(near)setAp(near,true);st.lock=!!opts.ap;
  if(opts.traffic&&st.ap&&st.rw)spawnTraffic(opts.traffic);
  if(opts.ffPreset&&st.ap&&st.f.app){st.ff={freq:fq(st.f.app),name:appName(st.ap),code:opts.squawk||"4613",radar:0.001,codeAt:0,traffic:{acked:1,active:false},noFactor:true};st.contact.approach=true;st.radio.xpdr.code=st.ff.code;st.radio.com1.a=fq(st.f.app);}
  if(RF())RF().init();
  return st;};
function setAp(ap,initial){st.ap=ap;st.f=freqs(ap);st.rw=activeRunway(ap,st.sim);
  const g=st.sim.wow&&st.sim.gU&&st.sim.gU.id;if(g&&g.ap===ap){const W=window.FWORLD;const h=st.sim.out.hdgT,R=g;const end=Math.abs(((h-R.hdgT+540)%360)-180)<90?"le":"he";const id=R.r[end];st.rw={id,R,hdgT:end==="le"?R.hdgT:(R.hdgT+180)%360,side:/R$/.test(id)?"right":"left",e:W.rwEnd(ap.id,id)};}
  if(st.opts.rw&&ap.id===st.opts.ap){const W=window.FWORLD;const id=st.opts.rw;const R=W.rws.find(r=>r.ap===ap&&(r.r.le===id||r.r.he===id));if(R)st.rw={id,R,hdgT:R.r.le===id?R.hdgT:(R.hdgT+180)%360,side:st.opts.side||(/R$/.test(id)?"right":"left"),e:W.rwEnd(ap.id,id)};}
  st.taxi=taxiPlan(ap,st.rw);st.contact={};st.cleared={to:false,land:false,luaw:false};st.exp={};st.announced={};st.heardAtis=false;st.landed=false;st.clear=false;st.wasAirborne=!st.sim.wow;
  const r=st.radio,f=st.f;
  if(!st.full){r.com1.a=f.twr||f.ctaf;r.com1.s=f.gnd||f.unicom||null;r.com2.a=f.atis||f.awos||null;r.com2.s=f.app||null;}
  else if(initial){const tune=st.opts.tune||{};r.com1.a=tune.com1||(st.sim.wow?(f.cd&&st.opts.cd?f.cd:f.gnd||f.ctaf):(f.app||f.twr||f.ctaf));r.com1.s=tune.com1s||(st.sim.wow?(f.twr||f.ctaf):(f.twr||f.ctaf));r.com2.a=tune.com2||f.atis||f.awos||null;r.com2.s=tune.com2s||f.app||null;}
  r.com1.a=fq(r.com1.a);r.com1.s=fq(r.com1.s);r.com2.a=fq(r.com2.a);r.com2.s=fq(r.com2.s);st.atisPlayedFor=null;}
A.stop=function(){if(window.FTRAF)FTRAF.stop();if(RF())RF().stop();if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}st=null;};
A.state=()=>st;
function nearestAp(sim){const W=window.FWORLD;let b=null,bd=1e12;W.airports.forEach(a=>{const d=Math.hypot(a.x-sim.pos[0],a.z-sim.pos[2]);if(d<bd){bd=d;b=a;}});return bd<30*NM?b:null;}
A.towered=ap=>!!freqs(ap).twr;
const W2=()=>window.FWORLD;
function dTop(ap){const A=W2().feat&&W2().feat.airspace;const a=A&&A.find(a=>a.c==="D"&&"K"+a.id===ap.id);return a&&a.hiFt?a.hiFt.toLocaleString()+" ft MSL":null;}
/* ---------- the radio stack ---------- */
A.radio=()=>st&&st.radio;
A.tune=function(com,which,mhz){if(!st)return;const v=parseFloat(mhz);if(!(v>=108&&v<137))return false;st.radio["com"+com][which]=fq(v);if(which==="a")onTuned();return true;};
A.flip=function(com){if(!st)return;const c=st.radio["com"+com];const t=c.a;c.a=c.s;c.s=t;onTuned();};
A.setTx=n=>{if(st){st.radio.tx=n;}};
A.setMon2=v=>{if(st)st.radio.mon2=v;};
A.squawk=function(code){if(!st||!/^[0-7]{4}$/.test(code))return false;st.radio.xpdr.code=code;st.radio.xpdr.setAt=st.sim.t;return true;};
A.ident=()=>{if(st)st.radio.xpdr.ident=st.sim.t+18;};
A.setXpdrMode=m=>{if(st)st.radio.xpdr.mode=m;};
function tuned(f){const r=st.radio;return same(r.com1.a,f)||(r.mon2&&same(r.com2.a,f));}
function txFreq(){const r=st.radio;return r["com"+r.tx].a;}
/* which facility owns a frequency at the current airport */
function facAt(f){if(!f||!st.ap)return null;const F=st.f;if(same(F.twr,f))return "tower";if(same(F.gnd,f))return "ground";if(same(F.cd,f))return "clearance";if(same(F.app,f)||same(F.dep,f))return "approach";if(same(F.ctaf,f)||same(F.unicom,f))return "ctaf";if(same(F.atis,f)||same(F.awos,f))return "atis";if(same(f,121.5))return "guard";
  /* approach is reachable from any field it serves */if(st.ff.freq&&same(st.ff.freq,f))return "approach";return null;}
function onTuned(){if(!st)return;const f=st.f||{},af=f.atis||f.awos;if(af&&tuned(af)&&st.atisPlayedFor!==st.atisLetter+af){st.atisPlayedFor=st.atisLetter+af;const a=A.atisText();say("atis",a.txt,a.spoken,{freq:af});st.heardAtis=true;}}
/* ---------- messages and voices ---------- */
const LBL={you:"You",tower:"Tower",ground:"Ground",approach:"Approach",atis:"ATIS",clearance:"Clearance",other:"",ctaf:"",sys:"",guard:"Guard"};
function push(who,text,meta){st.log.push(Object.assign({who,text,t:st.sim.t},meta||{}));if(st.log.length>60)st.log.shift();if(A.onMessage)A.onMessage(who,text);}
function say(who,text,spoken,o){o=o||{};const f=o.freq;if(st.radio.failed&&who!=="sys")return;if(f&&!tuned(f)){return;}
  push(who,text,{freq:f,label:o.label});if(!st.voice)return;
  const R=RF();const words=(spoken||speakable(text));if(R){R.speak(words,o.voice||who,{before:()=>{if(window.FAUDIO){FAUDIO.squelch();FAUDIO.radio(true);}if(st)st.airBusy=true;},after:()=>{if(window.FAUDIO){FAUDIO.radio(false);FAUDIO.squelch();}if(st)st.airBusy=false;}});}
  else if(window.speechSynthesis)try{const u=new SpeechSynthesisUtterance(words);u.rate=1.12;speechSynthesis.speak(u);}catch(e){}}
/* digits and frequencies read the way controllers say them */
function speakable(t){return t.replace(/\b(\d{3})\.(\d{1,3})\b/g,(m)=>RF()?RF().sayFreq(m):m).replace(/\brunway (\d{1,2}[LRC]?)\b/gi,(m,a)=>"runway "+sayRw(a.toUpperCase())).replace(/\bsquawk (\d{4})\b/gi,(m,a)=>"squawk "+RF().sayDigits(a)).replace(/\baltimeter (\d\d)\.(\d\d)\b/gi,(m,a,b)=>"altimeter "+RF().sayDigits(a+b)).replace(/\b(\d{1,2}),?(\d)00\b/g,(m,a,b)=>RF()?RF().sayAlt(+(a+b+"00")):m);}
const ctl=(fac,text,o)=>{o=o||{};const f=fac==="tower"?st.f.twr:fac==="ground"?st.f.gnd:fac==="approach"?(st.ff.freq||st.f.app||st.f.dep):fac==="clearance"?st.f.cd:fac==="guard"?"121.5":null;
  st.pending.push({at:st.sim.t+(o.delay!=null?o.delay:2+Math.random()*1.5),fac,text,freq:f,rb:o.rb||null,then:o.then||null});};
function issueNow(p){say(p.fac,p.text,null,{freq:p.freq});if(p.rb){st.rb={fac:p.fac,items:p.rb,t:st.sim.t,text:p.text,prompted:false};p.rb.forEach(i=>{if(i.req)st.rbStats.req++;});}if(p.then)p.then();}
function windSay(){const s=st.sim;if(s.wind.kt<3)return "calm";return String(Math.round(((s.wind.from-s.magVar+360)%360)/10)*10||360).padStart(3,"0")+" at "+s.wind.kt+(s.wind.gust?" gust "+(s.wind.kt+s.wind.gust):"");}
const altim=()=>(st.sim.qnh/3386.39).toFixed(2);
const cs=()=>CS.short;
A.atisText=function(){const s=st.sim,ap=st.ap,rw=st.rw;const T=Math.round(s.out.oat),dp=Math.round(s.out.oat-8);const cl=st.cloud;const vis=st.vis||10;
  const sky=cl&&cl.cover>0?(cl.cover>0.85?"overcast":cl.cover>0.55?"broken":cl.cover>0.25?"scattered":"few")+" "+Math.round((cl.baseFt-ap.elev)/100)*100:"sky clear";
  const name=nameOf(ap);const z=new Date();const tm=String(z.getUTCHours()).padStart(2,"0")+"53";
  const awos=!st.f.atis;const txt=(awos?name+" automated weather observation, ":name+" information "+st.atisLetter+", ")+tm+" Zulu. Wind "+windSay()+". Visibility "+Math.min(10,Math.round(vis))+". "+(sky==="sky clear"?"Sky clear":sky.replace(/^./,c=>c.toUpperCase()))+". Temperature "+T+", dew point "+dp+". Altimeter "+altim()+". "+(rw?"Landing and departing runway "+rw.id+". ":"")+(A.towered(ap)?"Advise on initial contact you have information "+st.atisLetter+".":"");
  const R=RF();const spoken=R?txt.replace(/(\d{4}) Zulu/,(m,a)=>R.sayDigits(a)+" zulu").replace(/Altimeter (\d\d)\.(\d\d)/,(m,a,b)=>"altimeter "+R.sayDigits(a+b)).replace(/runway (\d{1,2}[LRC]?)/g,(m,a)=>"runway "+R.sayRw(a)).replace(/Wind (\d{3}) at (\d+)/,(m,a,b)=>"wind "+R.sayDigits(a)+" at "+R.sayDigits(b)):txt;
  return {txt,spoken};};
/* ---------- you talk ---------- */
A.transmit=function(text,src){if(!st||!text||!text.trim())return;const s=st.sim,r=st.radio,f=txFreq();
  if(r.failed){push("you",text,{dead:true});note(r.elecDead?"Your radios have no electrical power: nobody heard that. Check the master, avionics master and bus voltage, and squawk 7600 if you cannot restore them.":"Your radio is dead: nobody heard that. Squawk 7600 and watch the tower for light signals.",false,"lostcomm");return;}
  const blocked=st.airBusy||(RF()&&RF().busy());push("you",text,{freq:f,src});st.callsN=(st.callsN||0)+1;
  if(window.FAUDIO){FAUDIO.squelch();}
  if(blocked){st.blocked=(st.blocked||0)+1;note("You keyed the mic while someone else was talking, so your call was blocked. Listen first, then talk.",false,"blocked");return;}
  const fac=facAt(f);const p=RF().parse(text,{cs:CSM,apName:st.ap?nameOf(st.ap):""});p.fac=fac;
  if(!fac){if(st.full)note("Nobody answered: nothing is on "+f+". Check the frequency in the Chart Supplement or on the sectional.",false,"freq");else push("sys","No answer on "+f+".");return;}
  /* answering a call that was meant for someone else */
  if(st.lastOther&&s.t-st.lastOther.t<12&&!p.callsign&&!p.ready&&!p.inbound&&!p.request&&st.lastOther.check(p)){note("That instruction was for "+st.lastOther.who+", not you. Listen for your own call sign before you answer.",true,"wrongcs");st.lastOther=null;return;}
  if(p.n.includes("2gf")||p.n.includes("172gf")){note("You said "+"Two Golf Foxtrot"+": that's the other Skyhawk. Your call sign is Two Golf Sierra.",true,"wrongcs");return;}
  if(fac==="atis")return;
  if(p.mayday||p.panpan){return mayday(p,fac);}
  /* a readback for the last instruction */
  if(st.rb&&st.rb.fac===fac&&s.t-st.rb.t<40){const miss=RF().checkReadback(p,st.rb.items);const looksRb=miss.length<st.rb.items.length||p.wilco||!p.facility;
    if(looksRb&&!(p.ready&&!st.rb.items.some(i=>i.k==="hs"))&&!p.inbound&&!(p.clearOf&&fac==="tower")){const req=st.rb.items.filter(i=>i.req),missReq=miss.filter(i=>i.req);
      st.rb.got=st.rb.got||new Set();req.forEach(i=>{if(!missReq.includes(i)&&!st.rb.got.has(i)){st.rb.got.add(i);if(!st.rb.prompted||i.k!=="hs")st.rbStats.ok++;}});
      if(!p.callsign)note("End every readback with your call sign (Two Golf Sierra).",false,"rbcs");
      if(missReq.some(i=>i.k==="hs")){if(!st.rb.prompted){st.rb.prompted=true;st.rbStats.prompted++;ctl(fac,cs()+", read back hold short instructions.",{rb:null});st.rb.t=s.t;note("You didn't read back the hold short instruction. That readback is required.",false,"rbhs");return;}}
      else if(missReq.length){note("Readback was missing: "+missReq.map(i=>i.label).join(", ")+".",false,"rbmiss");}
      const opt=miss.filter(i=>!i.req);if(opt.length&&st.full)note("Good practice: also read back "+opt.map(i=>i.label).join(", ")+".",false,"rbopt");
      st.rb=null;if(st.afterRb){const fn=st.afterRb;st.afterRb=null;fn(p);}return;}}
  /* initial or new calls: check the parts */
  const first=!st.contact[fac];gradeCall(p,fac,first);
  if(!p.callsign&&(fac!=="ctaf")){ctl(fac,"Aircraft calling "+facName(fac)+", say again your call sign.");return;}
  if(p.sayAgain){if(st.lastCtl)ctl(fac,st.lastCtl.text,{rb:st.lastCtl.rb});return;}
  if(fac==="ctaf"){st.announced[p.leg||(p.inbound?"inbound":s.wow?"depart":"call")]=true;return;}
  if(fac==="clearance"){ctl(fac,cs()+", "+nameOf(st.ap)+" Clearance, for VFR departures contact Ground "+st.f.gnd+".");return;}
  if(fac==="guard"){ctl("guard",cs()+", this is guard. Say your position and the frequency you're trying to reach.");return;}
  if(fac==="ground")return ground(p,first);
  if(fac==="tower")return tower(p,first);
  if(fac==="approach")return approach(p,first);};
function facName(fac){const n=st.ap?nameOf(st.ap):"";return fac==="tower"?n+" Tower":fac==="ground"?n+" Ground":fac==="approach"?(st.ff.name||appName(st.ap)):fac==="clearance"?n+" Clearance":n+" traffic";}
function note(text,serious,kind){st.notes.push({text,serious:!!serious,kind,t:st.sim.t});push("sys",text,{kind});if(st.Ls&&(serious||st.full))st.Ls.note(text,!!serious);}
/* who, who, where, what (and the ATIS letter on first contact where there is one) */
function gradeCall(p,fac,first){if(!first&&fac!=="ctaf")return;const s=st.sim,miss=[];const n=" "+p.n+" ";
  if(fac==="ctaf"){const nm=nameOf(st.ap).toLowerCase().split(" ")[0];const start=p.n.indexOf(nm),end=p.n.lastIndexOf(nm);if(start!==0&&!p.n.startsWith(nm))miss.push("start with \""+nameOf(st.ap)+" traffic\"");if(!(end>start&&end>p.n.length-nm.length-12))miss.push("end with the airport name");if(!p.callsign)miss.push("your call sign");if(!p.leg&&!p.miles&&!s.wow&&!p.inbound)miss.push("where you are");if(!p.runways.length&&!n.includes(" runway "))miss.push("the runway");}
  else{if(!p.facility&&!p.place)miss.push("who you're calling ("+facName(fac)+")");if(!p.callsign)miss.push("your call sign");
    const where=p.where||p.holdingShort||p.miles||p.leg||/ (at|ramp|parking|fbo|hangar|run ?up|abeam|over|holding|clear of) /.test(n)||p.altitude;if(!where&&fac!=="approach")miss.push("where you are");
    const what=p.ready||p.taxiReq||p.inbound||p.request||p.ff||p.goAround||p.clearOf||/ (closed traffic|depart|departure|touch and go|full stop|parking|transition|through) /.test(n);if(!what)miss.push("what you want");
    if((fac==="ground"||fac==="tower")&&(st.f.atis)&&first&&!p.atis&&!p.clearOf&&!(fac==="tower"&&st.contact.ground))miss.push("the ATIS letter (\"with information "+st.atisLetter+"\")");
    if(p.atis&&st.f.atis&&p.atis!==st.atisLetter[0].toLowerCase())note("The current ATIS is "+st.atisLetter+", not "+p.atis.toUpperCase()+". Listen to the ATIS again.",false,"atiswrong");}
  st.calls.push({fac,text:p.raw,miss,t:s.t});if(miss.length&&st.full)note((fac==="ctaf"?"Self-announce":"Initial call to "+facName(fac))+" was missing "+miss.join(", ")+".",false,"call");}
/* ---------- Ground ---------- */
function ground(p,first){const s=st.sim,rw=st.rw;st.contact.ground=true;
  if(st.landed||st.clear){const v=st.taxi&&st.taxi.via?phon(st.taxi.via):"the parallel taxiway";ctl("ground",cs()+", "+nameOf(st.ap)+" Ground, taxi to parking via "+v+".",{rb:[{k:"via",v:v,label:"the taxi route",req:false}],then:()=>{st.parkOK=true;}});return;}
  if(!s.wow){ctl("ground",cs()+", you're airborne. Contact "+nameOf(st.ap)+" Tower "+st.f.twr+".");return;}
  if(st.taxiOK){ctl("ground",cs()+", "+nameOf(st.ap)+" Ground, you're cleared to runway "+rw.id+". Contact Tower "+st.f.twr+" when ready.");return;}
  if(p.taxiReq||p.ready||p.request||/ (vfr|depart|closed traffic|pattern|practice area|east|west|north|south)/.test(" "+p.n)){
    const T=st.taxi||{},v=T.via,h=T.hold;const viaTxt=v?", taxi via "+phon(v):", taxi via the parallel taxiway";const holdTxt=", hold short runway "+rw.id+(h&&h.tw&&h.tw!==v?" at "+phon(h.tw):"");
    const items=[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"hs",label:"hold short runway "+rw.id,req:true}];if(v)items.push({k:"via",v:v,label:"taxi via "+v,req:false});
    if(!p.atis&&st.f.atis)items.push({k:"alt",v:altim().replace(".",""),label:"altimeter "+altim(),req:false});
    ctl("ground",cs()+", "+nameOf(st.ap)+" Ground, runway "+rw.id+viaTxt+holdTxt+"."+(!p.atis&&st.f.atis?" Altimeter "+altim()+".":""),{rb:items,then:()=>{st.taxiOK=true;st.holdPt=h||null;}});return;}
  ctl("ground",cs()+", "+nameOf(st.ap)+" Ground, say request.");}
/* ---------- Tower ---------- */
function trafficOnFinal(){return st.traffic.find(t=>t.active&&!t.hidden&&t.leg==="final"&&t.dist<(t.model?4.2:1.6));}
function tower(p,first){const s=st.sim,ap=st.ap,rw=st.rw,name=nameOf(ap);st.contact.tower=true;const tr=st.traffic.filter(t=>t.active);
  if(s.wow&&!st.landed&&(p.ready||/ (depart|takeoff|take off|closed traffic)/.test(" "+p.n))){
    st.closed=/closed traffic|pattern|touch and go|stay in the pattern/.test(p.n)||!!st.opts.closed;const dep=st.closed?", make "+rw.side+" closed traffic":", "+(st.opts.depDir||"on course")+" departure approved";
    if(st.full&&st.holdPt&&!nearHold()&&!onRunwayNow()){ctl("tower",cs()+", "+name+" Tower, taxi to and hold short of runway "+rw.id+", report ready.");return;}
    const onF=trafficOnFinal(),roll=Math.random(),mode=st.opts.towerMode||(onF?"hold":roll<0.35?"luaw":"go");
    const wk=window.FJETS&&FJETS.wakeHold?FJETS.wakeHold():0;/* wake turbulence behind a departing jet: hold, then clear (simulator interval 120 s, AIM 7-4-6 and 7-4-9) */
    if(wk>0){ctl("tower",cs()+", "+name+" Tower, hold short runway "+rw.id+", wake turbulence from the departing "+(FJETS.depWho?FJETS.depWho.type:"jet")+", I'll call you.",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"hs",label:"hold short",req:true}]});st.holdUntil=s.t+wk;st.afterHold=()=>clearTO(dep);return;}
    if(mode==="hold"){ctl("tower",cs()+", "+name+" Tower, hold short runway "+rw.id+", traffic on final.",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"hs",label:"hold short",req:true}]});
      st.holdUntil=s.t+22;st.afterHold=()=>clearTO(dep);return;}
    if(mode==="luaw"){ctl("tower",cs()+", "+name+" Tower, runway "+rw.id+", line up and wait.",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"luaw",label:"line up and wait",req:true}],then:()=>{st.cleared.luaw=true;}});
      st.holdUntil=s.t+20+Math.random()*8;st.afterHold=()=>clearTO(dep);return;}
    clearTO(dep,true);return;}
  if(!s.wow&&!st.contact.inbound&&(p.inbound||p.miles||first)&&!p.leg&&!p.goAround){st.contact.inbound=true;const d=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM;const e=rw.e;
    const al=((s.pos[0]-e.x)*e.ux+(s.pos[2]-e.z)*e.uz),lat=Math.abs(-(s.pos[0]-e.x)*e.uz+(s.pos[2]-e.z)*e.ux);const straight=al<-3*NM&&lat<0.25*Math.abs(al);
    if(straight&&!st.opts.noStraight){ctl("tower",cs()+", "+name+" Tower, make straight in runway "+rw.id+", report three mile final"+(st.heardAtis?".":", altimeter "+altim()+"."),{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true}]});st.exp.report={label:"Three mile final",say:"three mile final runway "+rw.id,leg:"final"};}
    else{ctl("tower",cs()+", "+name+" Tower, enter "+rw.side+" downwind runway "+rw.id+", report midfield"+(st.heardAtis?".":", altimeter "+altim()+"."),{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true}]});st.exp.report={label:"Midfield "+rw.side+" downwind",say:"midfield "+rw.side+" downwind runway "+rw.id,leg:"midfield"};}
    return;}
  if(!s.wow&&(p.leg||/ complete /.test(" "+p.n+" "))&&!p.goAround){st.exp.report=null;
    if(st.spacing==="360"&&/ complete /.test(" "+p.n+" ")){st.spacing=null;clearLand();return;}
    const ahead=(window.FTRAF&&FTRAF.active()&&FTRAF.ahead())||tr.filter(t=>t.leg==="base"||t.leg==="final");const busy=st.opts.busy;const roll=Math.random();
    if(busy&&!st.spacingDone&&roll<0.5){st.spacingDone=true;st.spacing="ext";ctl("tower",cs()+", extend downwind, I'll call your base.",{rb:[{k:"word",v:"extend",label:"extend downwind",req:false}]});st.callBaseAt=s.t+25+Math.random()*15;return;}
    if(busy&&!st.spacingDone){st.spacingDone=true;st.spacing="360";ctl("tower",cs()+", make "+rw.side+" three sixty for spacing, report complete.",{rb:[{k:"word",v:"360",label:"three sixty",req:false}]});return;}
    if(ahead.length){ctl("tower",cs()+", number "+(ahead.length+1)+", follow the "+(ahead[0].type||"Cessna")+" on "+(ahead[0].say||ahead[0].leg)+", "+(ahead[0].jet?"caution wake turbulence, ":"")+"runway "+rw.id+", cleared to land.",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"land",label:"cleared to land",req:true},{k:"word",v:"follow",label:"follow the Cessna",req:false}],then:()=>{st.cleared.land=true;}});return;}
    clearLand();return;}
  if(!s.wow&&p.goAround){st.cleared.land=false;ctl("tower",cs()+", roger, fly runway heading, re-enter "+rw.side+" downwind, report midfield.");st.exp.report={label:"Midfield "+rw.side+" downwind",say:"midfield "+rw.side+" downwind runway "+rw.id,leg:"midfield"};return;}
  if(s.wow&&st.exitCalled&&!p.clearOf){return;}
  if(s.wow&&(p.clearOf||st.landed)){st.clear=true;ctl("tower",cs()+", contact Ground "+st.f.gnd+".",{rb:[{k:"freq",v:st.f.gnd,label:"Ground "+st.f.gnd,req:false}]});return;}
  ctl("tower",cs()+", "+name+" Tower, say request.");}
function clearTO(dep,direct){const rw=st.rw;ctl("tower",cs()+", "+(direct?nameOf(st.ap)+" Tower, ":"")+"wind "+windSay()+", runway "+rw.id+", cleared for takeoff"+dep+".",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"to",label:"cleared for takeoff",req:true}],then:()=>{st.cleared.to=true;}});}
function clearLand(){const rw=st.rw;ctl("tower",cs()+", wind "+windSay()+", runway "+rw.id+", cleared to land.",{rb:[{k:"rw",v:rw.id,label:"runway "+rw.id,req:true},{k:"land",label:"cleared to land",req:true}],then:()=>{st.cleared.land=true;}});}
function nearHold(){const h=st.holdPt;if(!h)return true;const s=st.sim;return Math.hypot(s.pos[0]-h.x,s.pos[2]-h.z)<90;}
function onRunwayNow(){const s=st.sim;return s.wow&&s.gU&&s.gU.id&&s.gU.id.ap===st.ap;}
/* ---------- Approach: flight following ---------- */
function approach(p,first){const s=st.sim,F=st.ff;F.freq=F.freq||txFreq();F.name=F.name||appName(st.ap);const nm=F.name;st.contact.approach=true;
  const where=p.miles||p.direction||p.altitude;
  if(F.terminated&&!p.ff){ctl("approach",cs()+", "+nm+", radar service was terminated. Squawk VFR, frequency change approved.");return;}
  if(!F.code&&(p.ff||(p.request&&where)||where)){F.code=String(4000+Math.floor(Math.random()*3000)).replace(/[89]/g,"7");F.full=true;ctl("approach",CS.full+", "+nm+", squawk "+F.code+".",{rb:[{k:"sq",v:F.code,label:"squawk "+F.code,req:false}],then:()=>{F.codeAt=s.t;}});return;}
  if(!F.code&&p.request){ctl("approach",CS.full+", "+nm+", go ahead.");return;}
  if(F.radar&&(p.inSight||p.looking)){if(F.traffic){F.traffic.acked=s.t;if(p.inSight)F.traffic.seen=true;}ctl("approach",cs()+", roger.");return;}
  if(F.radar&&(p.inbound||/ landing| centennial| tower/.test(" "+p.n))){F.wantsLand=true;ctl("approach",cs()+", roger, advise when you have the weather at "+nameOf(st.ap)+".");return;}
  ctl("approach",cs()+", "+nm+", say again.");}
function approachTick(dt){const s=st.sim,F=st.ff,ap=st.ap;if(!F.code)return;const x=st.radio.xpdr;
  if(!F.radar&&F.codeAt&&x.code===F.code&&x.mode!=="SBY"&&s.t-F.codeAt>4){F.radar=s.t;const d=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM;const b=dirOf(ap,s);
    ctl("approach",cs()+", radar contact, "+Math.round(d)+" miles "+b+" of "+nameOf(ap)+", "+(Math.round(s.inst.alt/100)*100).toLocaleString()+". "+nameOf(ap)+" altimeter "+altim()+". Maintain VFR.",{rb:[{k:"alt",v:altim().replace(".",""),label:"the altimeter",req:false}]});}
  if(!F.radar&&F.codeAt&&!F.verify&&s.t-F.codeAt>40&&x.code!==F.code){F.verify=true;ctl("approach",cs()+", verify squawk "+F.code+".");note("Set the transponder to the code ATC gave you right after you read it back.",false,"squawk");}
  if(F.radar&&!F.traffic&&s.t-F.radar>25){const brg=(s.out.hdgT+60+Math.random()*60)%360,dist=4+Math.random()*2;const r=dist*NM;const tx=s.pos[0]+Math.sin(brg/R2D)*r,tz=s.pos[2]-Math.cos(brg/R2D)*r;const th=(brg+180+(Math.random()-0.5)*60+360)%360;const ty=s.pos[1]+(Math.random()<0.5?1:-1)*500*FT;
    const t={x:tx,y:ty,z:tz,hdg:th/R2D,active:true,leg:"ff",dist:9,ff:true,speed:55};st.traffic.push(t);F.traffic=t;const clock=Math.round((((brg-s.out.hdgT)+360)%360)/30)||12;
    const dirW=["northbound","northeastbound","eastbound","southeastbound","southbound","southwestbound","westbound","northwestbound"][Math.round(th/45)%8];
    ctl("approach",cs()+", traffic "+clock+" o'clock, "+Math.round(dist)+" miles, "+dirW+", a Cherokee, altitude indicates "+(Math.round(ty/FT/100)*100).toLocaleString()+".");F.trafficAt=s.t;}
  if(F.traffic&&!F.traffic.acked&&F.trafficAt&&s.t-F.trafficAt>15&&!F.tnag){F.tnag=true;note("Answer traffic calls: \"looking\" or \"traffic in sight\", with your call sign.",false,"traffic");}
  if(F.traffic&&F.traffic.active&&F.trafficAt&&s.t-F.trafficAt>70){F.traffic.active=false;if(!F.noFactor){F.noFactor=true;ctl("approach",cs()+", traffic no factor.");}}
  if(F.radar&&!F.terminated){const d=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM;const tw=A.towered(ap);if((F.wantsLand||st.opts.terminate)&&d<9&&tw){F.terminated=s.t;const clock=Math.round(((dirTo(ap,s)-s.out.hdgT+720)%360)/30)||12;
      ctl("approach",cs()+", "+nameOf(ap)+" Tower is "+clock+" o'clock, "+Math.round(d)+" miles. Radar service terminated, squawk VFR, frequency change approved.",{rb:[{k:"word",v:"(vfr|1200)",label:"squawk VFR",req:true}],then:()=>{F.vfrAt=s.t;}});}}
  if(F.vfrAt&&!F.vfrChecked&&s.t-F.vfrAt>40){F.vfrChecked=true;if(x.code!=="1200")note("After radar service ends, set the transponder back to 1200.",false,"squawk");}}
function dirOf(ap,s){const b=(Math.atan2(s.pos[0]-ap.x,-(s.pos[2]-ap.z))*R2D+360)%360;return ["north","northeast","east","southeast","south","southwest","west","northwest"][Math.round(b/45)%8];}
function dirTo(ap,s){return (Math.atan2(ap.x-s.pos[0],-(ap.z-s.pos[2]))*R2D+360)%360;}
/* ---------- Mayday ---------- */
function mayday(p,fac){const s=st.sim;const parts=[["Mayday said three times",p.mayday>=3],["your call sign",p.callsign],["the problem",p.nature],["where you are",!!(p.miles||p.direction||/ over | near /.test(" "+p.n+" "))],["your altitude",!!p.altitude],["your intentions",p.intent],["people or fuel on board",p.soulsOrFuel]];
  const miss=parts.filter(x=>!x[1]).map(x=>x[0]);st.mayday={t:s.t,miss,text:p.raw};
  if(miss.length)note("Mayday call was missing "+miss.join(", ")+". The order is: Mayday three times, who you are, where, what's wrong, what you'll do, altitude, people and fuel on board.",false,"mayday");
  const ap=st.ap;const d=ap?Math.round(Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM):null;
  ctl(fac==="ctaf"?"guard":fac,cs()+", roger Mayday. "+(ap?nameOf(ap)+" is "+(Math.round(((dirTo(ap,s)-s.out.hdgT+720)%360)/30)||12)+" o'clock, "+d+" miles. ":"")+"Squawk 7700 if able. Say intentions.");}
/* ---------- other traffic: kinematic airplanes flying the pattern ---------- */
function patternPath(){const e=st.rw.e,s=st.rw.side==="right"?1:-1,len=e.len,off=1300,up=e.e+1000*FT;const px=-e.uz*s,pz=e.ux*s;
  const P=(along,lat,h)=>[e.x+e.ux*along+px*lat,h,e.z+e.uz*along+pz*lat];
  return [{p:P(-2600,0,e.e+300*FT),leg:"final"},{p:P(0,0,e.e+20),leg:"final"},{p:P(len,0,e.e+300*FT),leg:"upwind"},{p:P(len+700,off,up),leg:"crosswind"},{p:P(len*0.5,off,up),leg:"downwind"},{p:P(-900,off,up),leg:"downwind"},{p:P(-2200,off*0.7,e.e+600*FT),leg:"base"}];}
function spawnTraffic(n){if(window.FTRAF){FTRAF.spawn(n);return;}const path=patternPath();const names=["Cessna Four Five Lima Mike","Cherokee Eight Tango Echo","Skyhawk Two Golf Foxtrot","Bonanza Niner Kilo Romeo"];
  for(let i=0;i<n;i++)st.traffic.push({path,u:(i+0.5)/n*path.length,speed:40,active:true,leg:"downwind",dist:9,id:i,name:names[i%names.length]});}
/* ---------- party line: other stations talking ---------- */
function chatter(dt){const s=st.sim;st.chatT-=dt;if(st.chatT>0||st.airBusy||(RF()&&RF().busy())||st.pending.length)return;
  const busy=st.opts.busy;st.chatT=(busy?9:20)+Math.random()*(busy?10:25);if(st.opts.chatter===false||!st.ap)return;
  const name=nameOf(st.ap),rw=st.rw;if(!rw)return;const tw=A.towered(st.ap);
  const pool=[];const T=(fac,lines)=>pool.push({fac,lines});
  if(tw){const r2=rw.R?(rw.R.r.le===rw.id?rw.R.r.he:rw.R.r.le):rw.id;const par=st.ap.id==="KAPA"?(rw.id.endsWith("R")?rw.id.replace("R","L"):rw.id.replace("L","R")):rw.id;
    T("tower",[["other",name+" Tower, Cherokee Eight Tango Echo, midfield left downwind runway "+par+"."],["tower","Cherokee Eight Tango Echo, number two, follow the Skyhawk on base, runway "+par+", cleared to land."],["other","Cleared to land "+par+", number two, Eight Tango Echo."]]);
    T("tower",[["tower","Skyhawk Two Golf Foxtrot, extend downwind, I'll call your base."],["other","Extend downwind, Two Golf Foxtrot."]]);
    T("tower",[["other",name+" Tower, Bonanza Niner Kilo Romeo, holding short runway "+par+" at Bravo, ready for departure."],["tower","Bonanza Niner Kilo Romeo, runway "+par+", line up and wait."],["other","Runway "+par+", line up and wait, Niner Kilo Romeo."]]);
    T("tower",[["tower","Cessna Four Five Lima Mike, runway "+par+", cleared for takeoff, right turn approved."],["other","Cleared for takeoff "+par+", right turn, Four Five Lima Mike."]]);
    T("tower",[["tower","Skyhawk Two Golf Foxtrot, turn base now, runway "+rw.id+", cleared to land."],["other","Base now, cleared to land "+rw.id+", Two Golf Foxtrot."]]);
    T("ground",[["other",name+" Ground, Cirrus Three Four Seven Papa, at the west ramp, taxi for departure with "+st.atisLetter+"."],["ground","Cirrus Seven Papa, runway "+rw.id+", taxi via "+phon(st.taxi&&st.taxi.via||"A")+", hold short runway "+rw.id+"."],["other","Runway "+rw.id+", taxi via "+phon(st.taxi&&st.taxi.via||"A")+", hold short "+rw.id+", Seven Papa."]]);
    T("ground",[["other",name+" Ground, Citation Five Five Two Charlie Mike, request taxi to Signature."],["ground","Citation Two Charlie Mike, taxi to Signature via Bravo, cross runway "+(rw.R?rw.R.r.le:rw.id)+" at Bravo Eight."],["other","Taxi to Signature via Bravo, cross at Bravo Eight, Two Charlie Mike."]]);
    T("ground",[["other",name+" Ground, Skyhawk Two Golf Foxtrot, clear of "+rw.id+" at Alpha Six, taxi to the flight school."],["ground","Skyhawk Two Golf Foxtrot, taxi to the flight school via Alpha."],["other","Via Alpha, Two Golf Foxtrot."]]);
    T("approach",[["approach","Southwest Twenty Eight Seventy, descend and maintain one one thousand."],["other","Down to one one thousand, Southwest Twenty Eight Seventy."]]);
    T("approach",[["other",appName(st.ap)+", Cessna Six Six Echo, level eight thousand five hundred."],["approach","Cessna Six Six Echo, roger."]]);}
  else{const L=name;T("ctaf",[["other",L+" traffic, Cessna Four Five Lima Mike, left downwind runway "+rw.id+", touch and go, "+L+"."]]);T("ctaf",[["other",L+" traffic, Piper Two Two Juliet, ten miles south, inbound, will enter the forty-five for left downwind runway "+rw.id+", "+L+"."]]);}
  const fac=facAt(txFreq())||facAt(st.radio.com1.a);if(window.FTRAF&&FTRAF.active()&&(fac==="tower"||fac==="ctaf"||fac==="ground"))return;st.chatUsed=st.chatUsed||{};let cand=pool.filter(c=>c.fac===fac&&!st.chatUsed[c.lines[0][1]]);if(!cand.length){st.chatUsed={};cand=pool.filter(c=>c.fac===fac);}if(!cand.length)return;const c=cand[Math.floor(Math.random()*cand.length)];st.chatUsed[c.lines[0][1]]=1;
  const f=fac==="tower"?st.f.twr:fac==="ground"?st.f.gnd:fac==="approach"?(st.ff.freq||st.f.app):st.f.ctaf;let t=0.5;
  c.lines.forEach(([who,text])=>{st.pending.push({at:s.t+t,fac:who==="other"?"other":who,text,freq:f,chat:true,who:text});t+=Math.max(2.5,text.length*0.06);});
  /* instructions to the other Skyhawk: answering them is a classic mistake */
  if(c.lines[0][1].startsWith("Skyhawk Two Golf Foxtrot")){const txt=c.lines[0][1].toLowerCase();setTimeout(()=>{if(st)st.lastOther={t:st.sim.t,who:"Skyhawk Two Golf Foxtrot",check:p=>(txt.includes("extend")&&p.extend)||(txt.includes("base")&&/ base /.test(" "+p.n+" "))||(txt.includes("cleared to land")&&p.clearedLand)};},10);}}
/* ---------- light gun signals (lost communications) ---------- */
function lightGun(dt){const s=st.sim,ap=st.ap;if(!st.radio.failed||!ap||!A.towered(ap)){if(window.FWORLD&&FWORLD.R&&FWORLD.R.lightGun)FWORLD.R.lightGun(null);return;}
  const L=st.lg||(st.lg={phase:"none",t:0,acks:{},squawkAt:null});L.t+=dt;if(st.radio.xpdr.code==="7600"&&!L.squawkAt)L.squawkAt=s.t;
  const d=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM,e=st.rw.e,al=(s.pos[0]-e.x)*e.ux+(s.pos[2]-e.z)*e.uz,lat=-(s.pos[0]-e.x)*e.uz+(s.pos[2]-e.z)*e.ux,agl=(s.pos[1]-ap.elev*FT)/FT;
  let want=L.phase;if(s.wow)want=st.landedLG?"flashGreen":"none";
  else if(d<4){const onFinal=al<0&&al>-3*NM&&Math.abs(lat)<0.12*Math.abs(al)+60&&agl<900;if(onFinal&&L.okToLand)want="steadyGreen";else if(!L.redDone){want="steadyRed";}else want="flashGreen";}
  if(want==="steadyRed"&&L.phase==="steadyRed"&&L.t>25){L.redDone=true;want="flashGreen";}
  if(want==="flashGreen"&&L.phase==="flashGreen"&&L.t>20&&!s.wow)L.okToLand=true;
  if(want!==L.phase){L.phase=want;L.t=0;L.rock=[];if(want!=="none")push("sys","Light from the tower: "+{steadyRed:"steady red (give way to other aircraft and continue circling)",flashGreen:s.wow?"flashing green (cleared to taxi)":"flashing green (return for landing)",steadyGreen:"steady green (cleared to land)"}[want]+".",{kind:"light"});}
  /* acknowledge in the air by rocking the wings */if(!s.wow&&L.phase!=="none"){L.rock=L.rock||[];const b=s.out.bank;const sg=b>8?1:b<-8?-1:0;if(sg&&L.rock[L.rock.length-1]!==sg)L.rock.push(sg);if(L.rock.length>=3)L.acks[L.phase]=true;}
  if(s.wow&&st.wasAirborne&&!L.landedChecked){L.landedChecked=true;st.landedLG=true;if(!L.okToLand||L.phase!=="steadyGreen"&&!L.landOnGreen)note("Landed without a steady green light from the tower.",true,"lightgun");}
  if(L.phase==="steadyGreen")L.landOnGreen=true;
  if(window.FWORLD&&FWORLD.R&&FWORLD.R.lightGun)FWORLD.R.lightGun(L.phase==="none"?null:{color:L.phase==="steadyRed"?0xff2a1e:0x2bff6a,flash:L.phase==="flashGreen",tower:towerPos(ap)});}
function towerPos(ap){const F=window.FAIRPORT&&FAIRPORT.featuresFor?FAIRPORT.featuresFor(ap.id):null;const t=F&&F.towers&&F.towers.find(t=>t.k==="ctl");return t?[t.x,(ap.elev*FT)+(t.h||25),t.z]:[ap.x+300,ap.elev*FT+25,ap.z];}
/* ---------- the suggested calls (hints) ---------- */
A.options=function(){if(!st||!st.ap)return [];const s=st.sim,ap=st.ap,rw=st.rw,tw=A.towered(ap),name=nameOf(ap),o=[];if(!rw)return o;const fac=facAt(txFreq());
  const dist=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM,dir=dirOf(ap,s),al=(Math.round(s.inst.alt/100)*100).toLocaleString();const L=st.atisLetter?PHON[st.atisLetter.charCodeAt(0)-65]:"";
  const add=(k,label,text)=>o.push({k,label,text});
  if(st.f.atis||st.f.awos)add("atis","Listen to the "+(st.f.atis?"ATIS":"AWOS")+" ("+(st.f.atis||st.f.awos)+")","");
  if(st.rb){add("rb","Read back",readbackText(st.rb));}
  if(tw){const tower=name+" Tower",ground=name+" Ground";
    if(s.wow&&!st.taxiOK&&!st.landed&&st.f.gnd&&st.full)add("taxi","Call Ground for taxi",ground+", "+CS.full+", at the ramp, ready to taxi, VFR "+(st.opts.closed?"closed traffic":"departure")+", with information "+L+".");
    if(s.wow&&!st.cleared.to&&!st.landed&&(!st.full||st.taxiOK))add("ready","Ready for departure, runway "+rw.id,tower+", "+CS.full+", holding short runway "+rw.id+", ready for departure, "+(st.closed||st.opts.closed?"closed traffic":(st.opts.depDir||"on course")+" departure")+", with information "+L+".");
    if(!s.wow&&!st.contact.tower&&dist<15&&!st.contact.approach)add("inbound","Inbound, "+Math.round(dist)+" miles "+dir,tower+", "+CS.full+", "+Math.round(dist)+" miles "+dir+", "+al+", inbound for landing with information "+L+".");
    if(!s.wow&&st.contact.tower&&!st.cleared.land&&st.exp.report)add("report",st.exp.report.label,tower+", "+CS.short+", "+st.exp.report.say+".");
    if(!s.wow&&st.spacing==="360")add("complete","Three sixty complete",tower+", "+CS.short+", three sixty complete.");
    if(!s.wow&&st.contact.tower)add("goaround","Going around",tower+", "+CS.short+", going around.");
    if(s.wow&&st.landed&&!st.clear)add("clear","Clear of the runway",tower+", "+CS.short+", clear of runway "+rw.id+".");
    if(s.wow&&st.clear&&!st.parkOK)add("park","Ground: taxi to parking",ground+", "+CS.short+", clear of runway "+rw.id+", taxi to parking.");
    if(!s.wow&&st.f.app&&!st.ff.code)add("ff","Request flight following",appName(ap)+", "+CS.full+", "+Math.round(dist)+" miles "+dir+" of "+name+", "+al+", request flight following.");}
  else{const cta=name+" traffic";
    if(s.wow&&s.out.gs<5)add("ctaf_dep","Departing runway "+rw.id,cta+", "+CS.full+", departing runway "+rw.id+", "+name+".");
    if(!s.wow&&dist<12&&dist>4)add("ctaf_in",Math.round(dist)+" miles "+dir+", inbound",cta+", "+CS.full+", "+Math.round(dist)+" miles "+dir+", "+al+", inbound for landing runway "+rw.id+", "+name+".");
    if(!s.wow&&dist<=4){["downwind","base","final"].forEach(leg=>add("ctaf_"+leg,(leg==="final"?"Final":rw.side+" "+leg)+", runway "+rw.id,cta+", "+CS.short+", "+(leg==="final"?"final":rw.side+" "+leg)+" runway "+rw.id+", "+name+"."));}
    if(s.wow&&st.landed)add("ctaf_clear","Clear of the runway",cta+", "+CS.short+", clear of runway "+rw.id+", "+name+".");}
  if(st.radio.failed)return [];
  return o;};
function readbackText(rb){const t=rb.text.replace(/^Skyhawk Two Golf Sierra, /,"").replace(/^[A-Z][a-z]+( [A-Z][a-z]+)* (Tower|Ground|Approach), /,"");return t.replace(/\.$/,"")+", "+CS.short+".";}
/* the old menu path: picking a suggestion transmits its words */
A.call=function(k){if(!st)return;const opt=A.options().find(o=>o.k===k);if(!opt)return;if(k!=="atis")st.hintsUsed=(st.hintsUsed||0)+1;
  if(!st.full){const r=st.radio,f=st.f;const want=k==="ff"?f.app:(k==="taxi"||k==="park")?f.gnd:(f.twr||f.ctaf);if(want){r.com1.a=fq(want);r.tx=1;}}
  if(k==="atis"){st.atisPlayedFor=null;const af=st.f.atis||st.f.awos;if(!tuned(af)){st.radio.com2.a=fq(af);st.radio.mon2=true;}onTuned();return;}A.transmit(opt.text,"hint");};
/* ---------- the clock ---------- */
A.update=function(dt){if(!st)return;const s=st.sim;
  st.reT=(st.reT||0)+dt;if(st.reT>5&&!st.lock){st.reT=0;const n=nearestAp(s);if(n&&n!==st.ap&&!st.contact.tower&&!st.contact.ground){setAp(n);if(A.onMessage)A.onMessage('sys','');}}
  const ap=st.ap;
  for(let i=0;i<st.pending.length;i++){const p=st.pending[i];if(s.t>=p.at&&!(RF()&&RF().busy()&&!p.chat&&false)){st.pending.splice(i,1);i--;
      if(p.chat){say(p.fac==="other"?"other":p.fac,p.text,null,{freq:p.freq,label:p.fac==="other"?"":undefined});}else{issueNow(p);st.lastCtl={text:p.text,rb:p.rb};}}}
  if(st.holdUntil&&s.t>st.holdUntil&&!st.rb){st.holdUntil=null;const fn=st.afterHold;st.afterHold=null;if(fn)fn();}
  if(st.callBaseAt&&s.t>st.callBaseAt){st.callBaseAt=null;st.spacing=null;ctl("tower",cs()+", turn base now, runway "+st.rw.id+", cleared to land.",{rb:[{k:"rw",v:st.rw.id,label:"runway "+st.rw.id,req:true},{k:"land",label:"cleared to land",req:true}],then:()=>{st.cleared.land=true;}});}
  /* no readback at all */
  if(st.rb&&s.t-st.rb.t>14&&!st.rb.nag){st.rb.nag=true;const req=st.rb.items.some(i=>i.req);if(st.full&&req){if(st.rb.items.some(i=>i.k==="hs")){st.rbStats.prompted++;ctl(st.rb.fac,cs()+", read back hold short instructions.");note("No readback for a hold short instruction. That readback is required.",false,"rbhs");st.rb.t=s.t;st.rb.nag=false;st.rb.prompted=true;}else{note("No readback for: "+st.rb.items.filter(i=>i.req).map(i=>i.label).join(", ")+".",false,"rbnone");st.rb=null;}}else if(!st.full)st.rb=null;}
  if(st.rb&&st.rb.prompted&&s.t-st.rb.t>20)st.rb=null;
  st.traffic.forEach(t=>{if(t.ai)return;if(t.ff){t.x+=Math.sin(t.hdg)*t.speed*dt;t.z-=Math.cos(t.hdg)*t.speed*dt;return;}const P=t.path,n=P.length;let i=Math.floor(t.u)%n,j=(i+1)%n;const a=P[i].p,b=P[j].p,seg=Math.hypot(b[0]-a[0],b[2]-a[2])||1;t.u+=t.speed*dt/seg;if(t.u>=n)t.u-=n;i=Math.floor(t.u)%n;j=(i+1)%n;
    const f=t.u-Math.floor(t.u),A2=P[i].p,B2=P[j].p;t.x=A2[0]+(B2[0]-A2[0])*f;t.y=A2[1]+(B2[1]-A2[1])*f;t.z=A2[2]+(B2[2]-A2[2])*f;t.hdg=Math.atan2(B2[0]-A2[0],-(B2[2]-A2[2]));t.leg=P[i].leg;
    t.dist=Math.hypot(t.x-st.rw.e.x,t.z-st.rw.e.z)/NM;
    const sep=Math.hypot(t.x-s.pos[0],t.z-s.pos[2]),vs=Math.abs(t.y-s.pos[1]);if(sep<500&&vs<120&&!s.wow&&st.Ls&&!t.warned){t.warned=true;st.Ls.note("Came within "+Math.round(sep/FT/100)*100+" ft of other traffic. Look outside and listen to who is in the pattern.",true);}});
  st.traffic=st.traffic.filter(t=>t.active!==false||!t.ff);
  if(window.FTRAF)FTRAF.update(dt);if(!st.radio.failed)chatter(dt);approachTick(dt);lightGun(dt);
  if(!ap||!st.Ls){st.prevWow=s.wow;return;}
  /* rule checks at towered fields */
  const enforce=st.opts.enforce||st.full;
  if(A.towered(ap)&&enforce&&!st.radio.failed){const onRw=s.gU&&s.gU.id&&s.gU.id.ap===ap;
    if(st.full&&s.wow&&!st.wasAirborne&&s.out.gs>4&&!st.taxiOK&&!st.flagTaxi&&!onRw){st.flagTaxi=true;note("Started taxiing without a taxi clearance from Ground.",true,"taxi");}
    if(st.full&&onRw&&s.wow&&!st.wasAirborne&&!st.cleared.to&&!st.cleared.luaw&&!st.flagInc&&!st.opts.startOnRunway){st.flagInc=true;note("Entered runway "+st.rw.id+" without a clearance: that's a runway incursion. Hold short until Tower clears you to line up or take off.",true,"incursion");}
    if(onRw&&s.wow&&s.out.ias>35&&!st.cleared.to&&!st.flagTo&&!st.landed&&!st.wasAirborne){st.flagTo=true;note("Started the takeoff roll without a takeoff clearance. At a towered airport that's a runway incursion.",true,"takeoff");}
    const altFt=s.pos[1]/FT,inD=W2().airspaceAt?W2().airspaceAt(s.pos[0],s.pos[2],altFt).some(a=>a.c==="D"&&"K"+a.id===ap.id):(Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM<4.3);
    if(!s.wow&&inD&&!st.contact.tower&&!st.flagD&&!st.departing){st.flagD=true;note("Entered "+nameOf(ap)+" Class D airspace (surface to "+(dTop(ap)||"its ceiling")+") before establishing two-way radio contact with the tower.",true,"classd");}
    if(s.wow&&!st.prevWow&&!st.cleared.land&&st.wasAirborne&&!st.flagLand&&s.gU&&s.gU.id&&s.gU.id.ap===ap){st.flagLand=true;note("Landed without a landing clearance.",true,"landing");}
    if(!s.wow&&s.out.agl>50){st.wasAirborne=true;if(st.cleared.to&&!st.closed){st.departing=true;const dd=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2]);
        if(dd>4*NM&&!st.handoff){st.handoff=true;if(st.opts.ff&&st.f.app){ctl("tower",cs()+", contact "+appName(ap).replace(" Approach"," Departure")+" "+st.f.app+".",{rb:[{k:"freq",v:st.f.app,label:"the frequency",req:false}]});st.ff.freq=st.f.app;}else ctl("tower",cs()+", frequency change approved.");}
        if(dd>10*NM){st.lock=false;st.contact={};}}
      if(st.cleared.to&&st.closed&&!st.exp.report&&!st.cleared.land&&!st.patternMsg){st.patternMsg=true;st.exp.report={label:"Midfield "+st.rw.side+" downwind",say:"midfield "+st.rw.side+" downwind runway "+st.rw.id,leg:"midfield"};}}
    if(s.wow&&st.wasAirborne&&!st.landed&&s.out.gs<30){st.landed=true;st.cleared.to=false;if(st.full&&!st.exitCalled){st.exitCalled=true;ctl("tower",cs()+", turn "+(st.rw.side==="right"?"right":"left")+" at the next taxiway, contact Ground "+st.f.gnd+" when clear.",{delay:3,rb:[{k:"freq",v:st.f.gnd,label:"Ground "+st.f.gnd,req:false}],then:()=>{st.clear=true;}});}}
    /* go around ordered by tower (busy lessons) */
    if(st.opts.goAround&&st.cleared.land&&!s.wow&&!st.gaOrdered){const e=st.rw.e,al=(s.pos[0]-e.x)*e.ux+(s.pos[2]-e.z)*e.uz,agl=s.out.agl;if(al<0&&al>-1600&&agl<450){st.gaOrdered=s.t;st.cleared.land=false;ctl("tower",cs()+", go around, traffic on the runway.",{delay:0.5,rb:[{k:"word",v:"go(ing)? around",label:"going around",req:true}]});}}
    if(st.gaOrdered&&!st.gaChecked&&s.t-st.gaOrdered>12){st.gaChecked=true;if(s.out.vs<0&&s.out.agl<300)note("Tower said go around and you kept descending. A go-around instruction is mandatory.",true,"goaround");else{st.exp.report={label:"Midfield "+st.rw.side+" downwind",say:"midfield "+st.rw.side+" downwind runway "+st.rw.id,leg:"midfield"};ctl("tower",cs()+", re-enter "+st.rw.side+" downwind, report midfield.");}}}
  else{if(!s.wow&&s.out.agl>50)st.wasAirborne=true;if(s.wow&&st.wasAirborne&&s.out.gs<30)st.landed=true;}
  if(st.mayday===null&&st.opts.expectMayday&&s.engs?false:false){}
  st.prevWow=s.wow;};
A.trafficList=()=>st?st.traffic.filter(t=>t.active!==false&&!t.hidden):[];
/* hooks for FTRAF (sim-traffic.js): the AI speak through the same radio, on a tuned frequency */
A._ai={name:()=>st?nameOf(st.ap):"",say:(who,text,f)=>{if(st)say(who,text,null,{freq:f});},sys:t=>{if(st)push("sys",t,{kind:"traffic"});},wind:()=>st?windSay():"calm"};
A.score=function(){if(!st)return null;const n=st.callsN||0;return {calls:n,heardAtis:!!st.heardAtis,contact:!!(st.contact.tower||st.contact.ground),announced:Object.keys(st.announced)};};
/* ACS PA.III.A, for lessons that grade radio work */
A.commsResult=function(){if(!st)return null;const lines=[],R=st.rbStats;let sat=true;const serious=st.notes.filter(n=>n.serious);
  const calls=st.calls.filter(c=>c.fac!=="ctaf"||true),good=calls.filter(c=>!c.miss.length).length;
  if(calls.length){const pct=good/calls.length;lines.push("Initial calls complete: "+good+" of "+calls.length+".");if(pct<0.75)sat=false;}else if(st.opts.radio==="full"){lines.push("No calls were made.");sat=false;}
  if(R.req){const pct=R.ok/R.req;lines.push("Required readbacks: "+R.ok+" of "+R.req+(R.prompted?" ("+R.prompted+" prompted by the controller)":"")+".");if(pct<0.85||R.prompted>1)sat=false;}
  if(serious.length){sat=false;serious.forEach(n=>lines.push(n.text));}
  if(st.blocked)lines.push("Blocked transmissions: "+st.blocked+".");if(st.blocked>2)sat=false;
  if(st.hintsUsed)lines.push("Suggested calls used: "+st.hintsUsed+" (talk or type them yourself next time).");if(st.full&&st.hintsUsed>2)sat=false;
  if(st.ff.code){lines.push(st.ff.radar?"Squawked the assigned code; radar contact.":"Never squawked the assigned code.");if(!st.ff.radar)sat=false;}
  if(st.radio.failed&&st.lg){lines.push(st.lg.squawkAt?"Squawked 7600.":"Never squawked 7600.");if(!st.lg.squawkAt)sat=false;const ak=Object.keys(st.lg.acks);lines.push("Light signals acknowledged by rocking the wings: "+(ak.length?ak.join(", "):"none")+".");}
  if(st.mayday){lines.push(st.mayday.miss.length?"Mayday call missing: "+st.mayday.miss.join(", ")+".":"Mayday call complete.");if(st.mayday.miss.length>2)sat=false;}
  if(st.opts.expectMayday&&!st.mayday){lines.push("No Mayday call was made.");sat=false;}
  return {task:"PA.III.A",name:"Communications, light signals and runway lighting",sat,lines};};
A.mustMayday=()=>st&&st.mayday;
})();
