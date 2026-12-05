/* Ground School flight simulator: radio and ATC.
   A simulated tower at towered fields (frequencies from OurAirports), ATIS built from the sim's own weather,
   CTAF self-announce at non-towered fields, other airplanes flying the pattern, and grading for takeoffs,
   landings and Class D entries made without the right clearance or contact. Phraseology follows AIM chapter 4
   in a simplified form. Class D, Class C and Class B checks use the real FAA airspace polygons, floors and ceilings; real airspace
   shapes differ, so check the sectional. */
(function(){
"use strict";
const A={};window.FATC=A;
const FT=0.3048,NM=1852,R2D=180/Math.PI;
const CS={full:"Skyhawk One Seven Two Golf Sierra",short:"Skyhawk Two Golf Sierra",text:"N172GS"};
const PHON="Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliet Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey Xray Yankee Zulu".split(" ");
const DIG=["zero","one","two","three","four","five","six","seven","eight","niner"];
const say=n=>String(n).split("").map(c=>DIG[+c]||c).join(" ");
const sayRw=id=>id.replace(/^0/,"").split("").map(c=>c==="L"?" left":c==="R"?" right":c==="C"?" center":DIG[+c]).join(" ").replace(/  +/g," ");
let st=null;
function nameOf(ap){return ap.name.replace(/ (Regional |Municipal |County |Metropolitan )?Airport.*$/,"").replace(/ \(.*\)/,"").replace(/^Rocky Mountain$/,"Rocky Mountain Metro");}
function freqs(ap){const f={};(ap.freq||[]).forEach(x=>{const t=x.t.toUpperCase();if(/TWR/.test(t))f.twr=x.mhz;else if(/ATIS/.test(t))f.atis=x.mhz;else if(/GND/.test(t))f.gnd=x.mhz;else if(/CTAF/.test(t))f.ctaf=f.ctaf||x.mhz;else if(/UNIC/.test(t))f.unicom=x.mhz;else if(/AWOS|ASOS/.test(t))f.awos=x.mhz;});
  if(!f.twr&&!f.ctaf)f.ctaf=f.unicom||"122.9";return f;}
/* pick the runway most into the wind; parallels get left or right traffic by side */
function activeRunway(ap,sim){const W=window.FWORLD;let best=null,bs=-1e9;const wf=(sim.wind.from)*Math.PI/180;
  W.rws.filter(R=>R.ap===ap&&R.paved).forEach(R=>{[["le",R.hdgT],["he",(R.hdgT+180)%360]].forEach(([end,h])=>{const id=R.r[end];const hw=sim.wind.kt*Math.cos(wf-h*Math.PI/180)+R.len/2000;if(hw>bs){bs=hw;best={id,R,hdgT:h};}});});
  if(best){best.side=/R$/.test(best.id)?"right":"left";best.e=W.rwEnd(ap.id,best.id);}return best;}
A.start=function(sim,Ls,opts){opts=opts||{};const W=window.FWORLD;
  st={sim,Ls,log:[],com:null,atisLetter:PHON[(new Date().getHours()+3)%26],ap:null,contact:{},cleared:{to:false,land:false},seq:1,traffic:[],voice:opts.voice!==false,
    pending:null,lastCall:null,classD:{},announced:{},opts,tLast:0,exp:{}};
  const near=opts.ap?window.FWORLD.ap(opts.ap):nearestAp(sim);if(near)setAp(near);st.lock=!!opts.ap;
  if(opts.traffic&&st.ap&&st.rw)spawnTraffic(opts.traffic);
  return st;};
function setAp(ap){st.ap=ap;st.f=freqs(ap);st.rw=activeRunway(ap,st.sim);
  const g=st.sim.wow&&st.sim.gU&&st.sim.gU.id;if(g&&g.ap===ap){const W=window.FWORLD;const h=st.sim.out.hdgT,R=g;const end=Math.abs(((h-R.hdgT+540)%360)-180)<90?"le":"he";const id=R.r[end];st.rw={id,R,hdgT:end==="le"?R.hdgT:(R.hdgT+180)%360,side:/R$/.test(id)?"right":"left",e:W.rwEnd(ap.id,id)};}st.com=st.f.twr||st.f.ctaf;st.contact={};st.cleared={to:false,land:false};st.exp={};st.announced={};st.heardAtis=false;st.landed=false;st.clear=false;st.wasAirborne=!st.sim.wow;}
A.stop=function(){if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}st=null;};
A.state=()=>st;
function nearestAp(sim){const W=window.FWORLD;let b=null,bd=1e12;W.airports.forEach(a=>{const d=Math.hypot(a.x-sim.pos[0],a.z-sim.pos[2]);if(d<bd){bd=d;b=a;}});return bd<30*NM?b:null;}
A.towered=ap=>!!freqs(ap).twr;
const W2=()=>window.FWORLD;
function dTop(ap){const A=W2().feat&&W2().feat.airspace;const a=A&&A.find(a=>a.c==="D"&&"K"+a.id===ap.id);return a&&a.hiFt?a.hiFt.toLocaleString()+" ft MSL":null;}
/* ---------- messages ---------- */
function push(who,text,spoken){st.log.push({who,text,t:st.sim.t});if(st.log.length>40)st.log.shift();
  if(who!=="you"&&window.FAUDIO){FAUDIO.squelch();}if(who!=="you"&&st.voice&&window.speechSynthesis)try{const u=new SpeechSynthesisUtterance(spoken||text);u.rate=1.12;u.pitch=who==="atis"?0.9:1.0;u.onstart=()=>{if(window.FAUDIO)FAUDIO.radio(true);};u.onend=u.onerror=()=>{if(window.FAUDIO){FAUDIO.radio(false);FAUDIO.squelch();}};speechSynthesis.speak(u);}catch(e){}
  if(A.onMessage)A.onMessage(who,text);}
A.atisText=function(){const s=st.sim,ap=st.ap,rw=st.rw;const wd=Math.round(((s.wind.from-s.magVar+360)%360)/10)*10||360,wk=s.wind.kt;
  const T=Math.round(s.out.oat),alt=(s.qnh/3386.39).toFixed(2);const cl=st.cloud;const vis=st.vis||10;
  const sky=cl&&cl.cover>0?(cl.cover>0.85?"overcast":cl.cover>0.55?"broken":cl.cover>0.25?"scattered":"few")+" "+fmtThousands(Math.round((cl.baseFt-ap.elev)/100)*100):"sky clear";
  const wind=wk<3?"wind calm":"wind "+String(wd).padStart(3,"0")+" at "+wk+(s.wind.gust?" gust "+(wk+s.wind.gust):"");
  const name=nameOf(ap);
  const txt=name+" information "+st.atisLetter+". "+wind+". Visibility "+Math.min(10,Math.round(vis))+". "+sky+". Temperature "+T+". Altimeter "+alt+". "+(rw?"Landing and departing runway "+rw.id+". ":"")+(A.towered(ap)?"Advise on initial contact you have information "+st.atisLetter+".":"");
  const spoken=txt.replace(/(\d)/g," $1 ").replace(/\s+/g," ");return {txt,spoken};};
function fmtThousands(ft){return ft>=1000?Math.floor(ft/1000)+" thousand"+(ft%1000?" "+(ft%1000)/100+" hundred":""):(ft/100)+" hundred";}
/* ---------- what you can say right now ---------- */
A.options=function(){if(!st||!st.ap)return [];const s=st.sim,ap=st.ap,rw=st.rw,tw=A.towered(ap),name=nameOf(ap),o=[];if(!rw)return o;
  const dist=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM,agl=(s.pos[1]-ap.elev*FT)/FT,onRw=s.wow&&s.gU&&s.gU.id&&s.gU.id.ap===ap;
  const dir=dirFrom(ap,s);
  if(st.f.atis||st.f.awos)o.push({k:"atis",label:"Listen to "+(st.f.atis?"ATIS":"AWOS")+" ("+(st.f.atis||st.f.awos)+")"});
  if(tw){const tower=name+" Tower";
    if(s.wow&&s.out.gs<5&&!st.cleared.to)o.push({k:"ready",label:"Ready for departure, runway "+rw.id+", closed traffic",text:tower+", "+CS.full+", holding short runway "+rw.id+", ready for departure, closed traffic, with "+st.atisLetter+"."},
      {k:"readyDep",label:"Ready for departure, runway "+rw.id+", departing the area",text:tower+", "+CS.full+", holding short runway "+rw.id+", ready for departure, "+depDir(ap)+" departure, with "+st.atisLetter+"."});
    if(!s.wow&&!st.contact.tower&&dist<15)o.push({k:"inbound",label:"Inbound, "+Math.round(dist)+" miles "+dir+", landing",text:tower+", "+CS.full+", "+Math.round(dist)+" miles "+dir+", "+say(Math.round(s.inst.alt/100)*100).replace(/ zero zero$/," hundred")+", inbound for landing with information "+st.atisLetter+"."});
    if(!s.wow&&st.contact.tower&&!st.cleared.land&&st.exp.report)o.push({k:"report",label:st.exp.report.label,text:tower+", "+CS.short+", "+st.exp.report.say+"."});
    if(!s.wow&&st.contact.tower&&st.cleared.land&&!st.goAround)o.push({k:"goaround",label:"Going around",text:tower+", "+CS.short+", going around."});
    if(s.wow&&st.landed&&!st.clear)o.push({k:"clear",label:"Clear of the runway",text:tower+", "+CS.short+", clear of runway "+rw.id+"."});}
  else{const cta=name+" traffic";
    if(s.wow&&s.out.gs<5)o.push({k:"ctaf_dep",label:"Departing runway "+rw.id,text:cta+", "+CS.full+", departing runway "+rw.id+", "+name+"."});
    if(!s.wow&&dist<12&&dist>4)o.push({k:"ctaf_in",label:Math.round(dist)+" miles "+dir+", inbound",text:cta+", "+CS.full+", "+Math.round(dist)+" miles "+dir+", "+say(Math.round(s.inst.alt/100)*100).replace(/ zero zero$/," hundred")+", inbound for landing runway "+rw.id+", "+name+"."});
    if(!s.wow&&dist<=4){["downwind","base","final"].forEach(leg=>o.push({k:"ctaf_"+leg,label:(leg==="final"?"Final":rw.side+" "+leg)+", runway "+rw.id,text:cta+", "+CS.short+", "+(leg==="final"?"final":rw.side+" "+leg)+" runway "+rw.id+", "+name+"."}));}
    if(s.wow&&st.landed)o.push({k:"ctaf_clear",label:"Clear of the runway",text:cta+", "+CS.short+", clear of runway "+rw.id+", "+name+"."});}
  return o;};
function dirFrom(ap,s){const b=(Math.atan2(s.pos[0]-ap.x,-(s.pos[2]-ap.z))*R2D+360)%360;return ["north","northeast","east","southeast","south","southwest","west","northwest"][Math.round(b/45)%8];}
function depDir(ap){return st.opts.depDir||"southwest";}
/* ---------- you talk, the tower answers ---------- */
A.call=function(k){if(!st)return;const opt=A.options().find(o=>o.k===k);if(!opt)return;const s=st.sim,ap=st.ap,rw=st.rw,name=nameOf(ap),tw=A.towered(ap);
  if(k==="atis"){const a=A.atisText();push("atis",a.txt,a.spoken);st.heardAtis=true;return;}
  push("you",opt.text);st.calls=(st.calls||0)+1;
  if(!tw){st.announced[k]=true;return;}
  const reply=(txt,delay)=>{st.pending={at:s.t+(delay||2.5),txt};};
  const tr=st.traffic.filter(t=>t.active);
  if(k==="ready"||k==="readyDep"){st.contact.tower=true;st.closed=k==="ready";
    const onFinal=tr.find(t=>t.leg==="final"&&t.dist<1.5);
    if(onFinal){reply(CS.short+", "+name+" Tower, hold short runway "+sayRw(rw.id)+", traffic on short final.");st.holdUntil=s.t+25;}
    else reply(CS.short+", "+name+" Tower, wind "+windSay()+", runway "+sayRw(rw.id)+", cleared for takeoff"+(st.closed?", make "+rw.side+" closed traffic":", "+depDir(ap)+" departure approved")+".");
    if(!onFinal)st.cleared.to=true;}
  else if(k==="inbound"){st.contact.tower=true;const n=tr.filter(t=>t.leg!=="gone").length;st.seq=n+1;
    reply(CS.short+", "+name+" Tower, enter "+rw.side+" downwind runway "+sayRw(rw.id)+", report midfield"+(st.heardAtis?"":", altimeter "+(s.qnh/3386.39).toFixed(2))+".");st.exp.report={label:"Midfield "+rw.side+" downwind",say:"midfield "+rw.side+" downwind runway "+rw.id};}
  else if(k==="report"){const ahead=tr.filter(t=>t.leg==="base"||t.leg==="final");st.exp.report=null;
    if(ahead.length){reply(CS.short+", number "+(ahead.length+1)+", follow the Cessna on "+ahead[0].leg+", runway "+sayRw(rw.id)+", cleared to land.");}
    else reply(CS.short+", runway "+sayRw(rw.id)+", cleared to land.");st.cleared.land=true;}
  else if(k==="goaround"){st.goAround=true;st.cleared.land=false;reply(CS.short+", roger, fly runway heading, re-enter "+rw.side+" downwind, report midfield.");st.exp.report={label:"Midfield "+rw.side+" downwind",say:"midfield "+rw.side+" downwind runway "+rw.id};st.goAround=false;}
  else if(k==="clear"){st.clear=true;reply(CS.short+", taxi to parking, contact ground "+(st.f.gnd||"")+".");}};
function windSay(){const s=st.sim;if(s.wind.kt<3)return "calm";return String(Math.round(((s.wind.from-s.magVar+360)%360)/10)*10||360).padStart(3,"0")+" at "+s.wind.kt;}
/* ---------- other traffic: kinematic airplanes flying the pattern ---------- */
function patternPath(){const e=st.rw.e,s=st.rw.side==="right"?1:-1,len=e.len,off=1300,up=e.e+1000*FT;const px=-e.uz*s,pz=e.ux*s;
  const P=(along,lat,h)=>[e.x+e.ux*along+px*lat,h,e.z+e.uz*along+pz*lat];
  return [{p:P(-2600,0,e.e+300*FT),leg:"final"},{p:P(0,0,e.e+20),leg:"final"},{p:P(len,0,e.e+300*FT),leg:"upwind"},{p:P(len+700,off,up),leg:"crosswind"},{p:P(len*0.5,off,up),leg:"downwind"},{p:P(-900,off,up),leg:"downwind"},{p:P(-2200,off*0.7,e.e+600*FT),leg:"base"}];}
function spawnTraffic(n){const path=patternPath();for(let i=0;i<n;i++)st.traffic.push({path,u:(i+0.5)/n*path.length,speed:40,active:true,leg:"downwind",dist:9,id:i});}
A.update=function(dt){if(!st)return;const s=st.sim;
  st.reT=(st.reT||0)+dt;if(st.reT>5&&!st.lock){st.reT=0;const n=nearestAp(s);if(n&&n!==st.ap&&!st.contact.tower){setAp(n);if(A.onMessage)A.onMessage('sys','');}}
  const ap=st.ap;
  if(st.pending&&s.t>=st.pending.at){push("tower",st.pending.txt);st.pending=null;}
  if(st.holdUntil&&s.t>st.holdUntil){st.holdUntil=null;st.cleared.to=true;push("tower",CS.short+", runway "+sayRw(st.rw.id)+", cleared for takeoff"+(st.closed?", make "+st.rw.side+" closed traffic":"")+".");}
  st.traffic.forEach(t=>{const P=t.path,n=P.length;let i=Math.floor(t.u)%n,j=(i+1)%n;const a=P[i].p,b=P[j].p,seg=Math.hypot(b[0]-a[0],b[2]-a[2])||1;t.u+=t.speed*dt/seg;if(t.u>=n)t.u-=n;i=Math.floor(t.u)%n;j=(i+1)%n;
    const f=t.u-Math.floor(t.u),A2=P[i].p,B2=P[j].p;t.x=A2[0]+(B2[0]-A2[0])*f;t.y=A2[1]+(B2[1]-A2[1])*f;t.z=A2[2]+(B2[2]-A2[2])*f;t.hdg=Math.atan2(B2[0]-A2[0],-(B2[2]-A2[2]));t.leg=P[i].leg;
    t.dist=Math.hypot(t.x-st.rw.e.x,t.z-st.rw.e.z)/NM;
    const sep=Math.hypot(t.x-s.pos[0],t.z-s.pos[2]),vs=Math.abs(t.y-s.pos[1]);if(sep<500&&vs<120&&!s.wow&&st.Ls&&!t.warned){t.warned=true;st.Ls.note("Came within "+Math.round(sep/FT/100)*100+" ft of other traffic. Look outside and listen to who is in the pattern.",true);}});
  if(!ap||!st.Ls)return;
  /* rule checks at towered fields, in lessons that ask for radio work */
  if(A.towered(ap)&&!st.opts.enforce){if(!s.wow&&s.out.agl>50)st.wasAirborne=true;if(s.wow&&st.wasAirborne&&s.out.gs<30)st.landed=true;}
  else if(A.towered(ap)&&st.opts.enforce){const onRw=s.gU&&s.gU.id&&s.gU.id.ap===ap;
    if(onRw&&s.wow&&s.out.ias>35&&!st.cleared.to&&!st.flagTo&&!st.landed){st.flagTo=true;st.Ls.note("Started the takeoff roll without a takeoff clearance. At a towered airport that's a runway incursion.",true);}
    const d=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2])/NM,agl=(s.pos[1]-ap.elev*FT)/FT;
    const altFt=s.pos[1]/FT,inD=W2().airspaceAt?W2().airspaceAt(s.pos[0],s.pos[2],altFt).some(a=>a.c==="D"&&"K"+a.id===ap.id):(d<4.3&&agl<2500);
    if(!s.wow&&inD&&!st.contact.tower&&!st.flagD&&!st.departing){st.flagD=true;st.Ls.note("Entered "+nameOf(ap)+" Class D airspace (surface to "+(dTop(ap)||"its ceiling")+") before establishing two-way radio contact with the tower.",true);}
    if(s.wow&&!st.prevWow&&!st.cleared.land&&st.wasAirborne&&!st.flagLand&&s.gU&&s.gU.id&&s.gU.id.ap===ap){st.flagLand=true;st.Ls.note("Landed without a landing clearance.",true);}
    if(!s.wow&&s.out.agl>50){st.wasAirborne=true;if(st.cleared.to&&!st.closed){st.departing=true;const dd=Math.hypot(ap.x-s.pos[0],ap.z-s.pos[2]);if(dd>6*NM&&!st.handoff){st.handoff=true;push("tower",CS.short+", frequency change approved.");}if(dd>10*NM){st.lock=false;st.contact={};}}if(st.cleared.to&&st.closed&&!st.exp.report&&!st.cleared.land&&!st.patternMsg){st.patternMsg=true;st.exp.report={label:"Midfield "+st.rw.side+" downwind",say:"midfield "+st.rw.side+" downwind runway "+st.rw.id};}}
    if(s.wow&&st.wasAirborne&&!st.landed&&s.out.gs<30)st.landed=true;}
  else{if(!s.wow&&s.out.agl>50)st.wasAirborne=true;if(s.wow&&st.wasAirborne&&s.out.gs<30)st.landed=true;}
  st.prevWow=s.wow;};
A.trafficList=()=>st?st.traffic:[];
A.score=function(){if(!st)return null;const n=st.calls||0;return {calls:n,heardAtis:!!st.heardAtis,contact:!!st.contact.tower,announced:Object.keys(st.announced)};};
})();
