/* Radio Lab: drills for the hardest part of learning to fly, talking on the radio.
   Phonetics and numbers, listening and reading back, building a call, copying the ATIS, and a complete Centennial script to chair-fly.
   Uses the same speech in (dictation, or typing) and speech out (Claude voices, or the browser voice) as the simulator, and the same
   phraseology checks. Progress is saved with the rest of the course. */
(function(){
"use strict";
const GS=window.GS=window.GS||{};const LAB={};GS.radioLab=LAB;
const R=()=>window.FRADIO;
function el(t,a,...k){const e=document.createElement(t);if(a)for(const x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else if(x.startsWith("on")&&typeof a[x]==="function")e.addEventListener(x.slice(2),a[x]);else if(a[x]!=null&&a[x]!==false)e.setAttribute(x,a[x]);}k.flat().forEach(c=>{if(c==null||c===false)return;e.append(c.nodeType?c:document.createTextNode(String(c)));});return e;}
const pick=a=>a[Math.floor(Math.random()*a.length)];const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const st=()=>{const s=GS.api&&GS.api.state();if(!s)return {};s.radioLab=s.radioLab||{};return s.radioLab;};
const save=()=>{try{GS.api&&GS.api.save&&GS.api.save();}catch(e){}};
const record=(k,score,n)=>{const S=st();const r=S[k]||(S[k]={runs:0,best:0,last:0});r.runs++;r.last=Math.round(score*100);r.best=Math.max(r.best,r.last);r.at=Date.now();save();};
LAB.forTopic=id=>["radio","phrase","towered","nontowered","atcservices","lostcomm","emercomms","radarsvc","incursion"].includes(id);
const CSS=`.rlab{max-width:900px}.rlab .tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}.rlab .tabs button{padding:8px 12px;border-radius:8px;border:1px solid #c9d2df;background:#fff;font:600 14px var(--body,system-ui);cursor:pointer}
.rlab .tabs button.on{background:#16233a;color:#fff;border-color:#16233a}.rlab .card{border:1px solid #d6dce6;border-radius:12px;padding:16px 18px;background:#fff}
.rlab .prompt{font:600 22px var(--mono,ui-monospace,monospace);margin:10px 0;color:#16233a}.rlab .talk{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap}.rlab .talk input{flex:1;min-width:220px;padding:10px;border:1px solid #c9d2df;border-radius:8px;font:15px var(--body,system-ui)}
.rlab .ptt{padding:10px 14px;border-radius:8px;border:1px solid #2f6db0;background:#1b3d66;color:#fff;font:600 14px var(--body,system-ui);touch-action:none;cursor:pointer}.rlab .ptt.on{background:#c0392b;border-color:#e5302a}
.rlab .fb{margin-top:10px;padding:10px 12px;border-radius:8px;background:#f3f6fa;line-height:1.5}.rlab .fb.ok{background:#e8f6ee}.rlab .fb.bad{background:#fdecea}.rlab .muted{color:#55627a}.rlab .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.rlab .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.rlab .grid label{font:600 12px var(--body,system-ui);color:#55627a;display:flex;flex-direction:column;gap:3px}.rlab .grid input{padding:7px;border:1px solid #c9d2df;border-radius:6px;font:14px var(--mono,monospace)}
.rlab table.script{border-collapse:collapse;width:100%;font:14px var(--body,system-ui)}.rlab table.script td{border-top:1px solid #e3e8ef;padding:7px 6px;vertical-align:top}.rlab table.script td:first-child{white-space:nowrap;font-weight:600;color:#55627a;width:90px}
.rlab table.script tr.you td:nth-child(2){color:#16233a}.rlab table.script tr.atc td:nth-child(2){color:#1f6f43}.rlab .prog{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}.rlab .prog span{background:#f3f6fa;border-radius:6px;padding:4px 8px;font:13px var(--body,system-ui)}
@media print{body *{visibility:hidden}.rlab .printme,.rlab .printme *{visibility:visible}.rlab .printme{position:absolute;left:0;top:0;width:100%}.rlab .noprint{display:none}}`;
/* ---------- shared: talk or type ---------- */
function talkBox(onSend,ph){const inp=el("input",{placeholder:ph||"Say it (hold Talk) or type it here, then Enter",autocomplete:"off"});const live=el("div",{class:"muted"});let talking=false;
  const ptt=el("button",{class:"ptt",type:"button",text:R()&&R().canDictate()?"Hold to talk":"Talk: type below"});
  const start=e=>{if(e)e.preventDefault();if(R()&&R().canDictate()&&!talking){if(R().pttDown(t=>{live.textContent=t;},()=>{})){talking=true;ptt.classList.add("on");ptt.textContent="Release to send";live.textContent="Listening…";return;}}inp.focus();};
  const end=async e=>{if(!talking)return;talking=false;ptt.classList.remove("on");ptt.textContent="Hold to talk";const t=await R().pttUp();live.textContent="";if(t){onSend(t,"voice");}else live.textContent="Nothing heard. Try again, or type it.";};
  ptt.addEventListener("pointerdown",start);ptt.addEventListener("pointerup",end);ptt.addEventListener("pointerleave",()=>{if(talking)end();});
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&inp.value.trim()){const t=inp.value.trim();inp.value="";onSend(t,"typed");}});
  setTimeout(()=>{if(R()&&R().canDictate())ptt.textContent="Hold to talk";},1500);
  return {box:el("div",null,el("div",{class:"talk"},ptt,inp),live),focus:()=>inp.focus(),start,end,get talking(){return talking;}};}
let keyTalk=null;
/* ---------- 1. phonetics and numbers ---------- */
function genPhon(){const L="ABCDEFGHJKLMNPQRSTUVWXYZ";const t=pick(["tail","freq","alt","hdg","sq","rw","altim","tail","freq"]);
  switch(t){case"tail":{const n="N"+ri(1,9)+ri(0,9)+ri(0,9)+(Math.random()<0.5?ri(0,9):"")+L[ri(0,L.length-1)]+(Math.random()<0.6?L[ri(0,L.length-1)]:"");return {kind:"Tail number",show:n,say:"November "+R().sayLetters(n.slice(1)).replace(/\b9\b/g,"niner")};}
    case"freq":{let f=(Math.round((118+Math.random()*18)*40)/40).toFixed(3).replace(/0+$/,"");if(f.endsWith("."))f+="0";return {kind:"Frequency",show:f,say:R().sayFreq(f)};}
    case"alt":{const a=ri(3,12)*1000+pick([0,500,500,0,300]);return {kind:"Altitude (ft)",show:a.toLocaleString(),say:R().sayAlt(a)};}
    case"hdg":{const h=ri(1,36)*10;return {kind:"Heading",show:String(h).padStart(3,"0"),say:"heading "+R().sayDigits(String(h).padStart(3,"0"))};}
    case"sq":{const c=String(ri(0,7))+ri(0,7)+ri(0,7)+ri(0,7);return {kind:"Squawk code",show:c,say:"squawk "+R().sayDigits(c)};}
    case"rw":{const n=ri(1,36),s=pick(["","L","R",""]);const id=String(n).padStart(2,"0")+s;return {kind:"Runway",show:id,say:"runway "+R().sayRw(id)};}
    case"altim":{const a=(29.5+Math.random()*1.0).toFixed(2);return {kind:"Altimeter",show:a,say:"altimeter "+R().sayAltim(a)};}}}
function drillPhon(box){let i=0,ok=0,cur=null;const N=10;const prompt=el("div",{class:"prompt"}),kind=el("div",{class:"muted"}),fb=el("div"),cnt=el("div",{class:"muted"});
  const next=()=>{if(i>=N){fb.className="fb "+(ok>=8?"ok":"bad");fb.textContent="Done: "+ok+" of "+N+". "+(ok>=8?"Clean. Do it again faster.":"Run it again; say each item out loud even when you type.");record("phon",ok/N);prompt.textContent="";kind.textContent="";cnt.textContent="";again.hidden=false;return;}cur=genPhon();prompt.textContent=cur.show;kind.textContent=cur.kind+": say it the way you would on the radio.";cnt.textContent=(i+1)+" of "+N;fb.textContent="";fb.className="";};
  const tb=talkBox((t,src)=>{if(!cur)return;const a=R().norm(t),b=R().norm(cur.say);const digits=src==="typed"&&/\d/.test(t);const good=a.replace(/^(heading|squawk|runway|altimeter) /,"")===b.replace(/^(heading|squawk|runway|altimeter) /,"")&&!digits;if(good)ok++;
    const tips=[];if(/\bnine\b/i.test(t))tips.push("say \"niner\" for 9");if(/decimal/i.test(t))tips.push("\"point\" is the US word; \"decimal\" is fine too");if(digits)tips.push("spell it out in words, the way you'll say it");if(cur.kind==="Altitude (ft)"&&/seventy|sixty|eighty|ninety|fifty|forty|thirty|twenty|eleven|twelve/i.test(t))tips.push("say altitudes digit by digit: \"seven thousand five hundred\"");
    fb.className="fb "+(good?"ok":"bad");fb.textContent=(good?"Good. ":"Not quite. ")+"Standard: \""+cur.say+"\"."+(tips.length?" Tip: "+tips.join("; ")+".":"");i++;setTimeout(next,good?900:2600);});
  const again=el("button",{class:"btn",hidden:true,text:"Again",onclick:()=>{i=0;ok=0;again.hidden=true;next();}});
  box.append(el("p",{class:"muted",text:"Ten items: tail numbers, frequencies, altitudes, headings, squawk codes, runways and altimeter settings. Say each one in standard phraseology (\"niner\", \"point\", altitudes digit by digit)."}),cnt,kind,prompt,tb.box,fb,again);next();keyTalk=tb;}
/* ---------- 2. listen and read back ---------- */
const RW=["35R","17L","28","10","35L","17R"];
function genRB(){const rw=pick(RW),t=pick(["taxi","luaw","to","land","entry","squawk","freq","holdc","traffic","land2"]);const cs="Skyhawk Two Golf Sierra";const tw=pick(["A","B","C"]),hp=tw+ri(2,18);
  const sq=String(ri(1,6))+ri(0,7)+ri(0,7)+ri(0,7),alt=(29.6+Math.random()*0.8).toFixed(2),fr=pick(["118.9","121.8","132.75","126.1","120.3","124.6"]);
  switch(t){case"taxi":return {who:"ground",text:cs+", Centennial Ground, runway "+rw+", taxi via "+tw+", hold short runway "+rw+" at "+hp+".",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"hs",label:"hold short",req:1},{k:"via",v:tw,label:"the taxi route"}],model:"Runway "+rw+", taxi via "+tw+", hold short runway "+rw+" at "+hp+", Two Golf Sierra."};
    case"luaw":return {who:"tower",text:cs+", runway "+rw+", line up and wait.",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"luaw",label:"line up and wait",req:1}],model:"Runway "+rw+", line up and wait, Two Golf Sierra."};
    case"to":return {who:"tower",text:cs+", wind 340 at 8, runway "+rw+", cleared for takeoff, make right closed traffic.",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"to",label:"cleared for takeoff",req:1},{k:"word",v:"(right closed|closed traffic)",label:"closed traffic"}],model:"Runway "+rw+", cleared for takeoff, right closed traffic, Two Golf Sierra."};
    case"land":return {who:"tower",text:cs+", runway "+rw+", cleared to land.",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"land",label:"cleared to land",req:1}],model:"Runway "+rw+", cleared to land, Two Golf Sierra."};
    case"land2":return {who:"tower",text:cs+", number two, follow the Cessna on base, runway "+rw+", cleared to land.",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"land",label:"cleared to land",req:1},{k:"word",v:"(number 2|follow)",label:"your sequence"}],model:"Number two, follow the Cessna, runway "+rw+", cleared to land, Two Golf Sierra."};
    case"entry":return {who:"tower",text:cs+", enter right downwind runway "+rw+", report midfield, altimeter "+alt+".",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"word",v:"(right downwind|downwind)",label:"the entry"},{k:"alt",v:alt.replace(".",""),label:"the altimeter"}],model:"Right downwind runway "+rw+", report midfield, "+alt+", Two Golf Sierra."};
    case"squawk":return {who:"approach",text:"Skyhawk One Seven Two Golf Sierra, Denver Approach, squawk "+sq+".",items:[{k:"sq",v:sq,label:"the squawk code",req:1}],model:"Squawk "+sq+", Two Golf Sierra."};
    case"freq":return {who:"tower",text:cs+", contact Denver Departure "+fr+".",items:[{k:"freq",v:fr,label:"the frequency",req:1}],model:fr+", Two Golf Sierra."};
    case"holdc":return {who:"tower",text:cs+", hold short runway "+rw+", traffic on final.",items:[{k:"rw",v:rw,label:"the runway",req:1},{k:"hs",label:"hold short",req:1}],model:"Hold short runway "+rw+", Two Golf Sierra."};
    case"traffic":return {who:"approach",text:cs+", traffic two o'clock, five miles, westbound, a Cherokee, altitude indicates eight thousand five hundred.",items:[{k:"word",v:"(looking|in sight|negative contact)",label:"looking or traffic in sight",req:1}],model:"Looking, Two Golf Sierra."};}}
function drillRB(box){let cur=null,n=0,ok=0;const N=8;const showTxt=el("input",{type:"checkbox"});const speed=el("select",null,el("option",{value:"0.85",text:"Slow"}),el("option",{value:"1.05",text:"Normal",selected:true}),el("option",{value:"1.25",text:"Fast (busy day)"}));
  const txt=el("div",{class:"prompt",style:"font-size:16px"}),fb=el("div"),cnt=el("div",{class:"muted"});
  const play=()=>{if(!cur)return;R().stop();R().speak(spoken(cur.text),cur.who,{rate:+speed.value});};
  const next=()=>{if(n>=N){fb.className="fb "+(ok>=7?"ok":"bad");fb.textContent="Done: "+ok+" of "+N+" readbacks complete.";record("rb",ok/N);again.hidden=false;txt.textContent="";cur=null;return;}cur=genRB();cnt.textContent=(n+1)+" of "+N;txt.textContent=showTxt.checked?cur.text:"(listen)";fb.textContent="";fb.className="";play();};
  const tb=talkBox(t=>{if(!cur)return;const p=R().parse(t,{cs:{tail:"172gs",short:"2gs"}});const miss=R().checkReadback(p,cur.items);const missReq=miss.filter(i=>i.req);const good=!missReq.length&&p.callsign;if(good)ok++;
    fb.className="fb "+(good?"ok":"bad");fb.textContent="";fb.append(el("div",{text:(good?"Good readback.":"Missing: "+[...missReq.map(i=>i.label),...(p.callsign?[]:["your call sign at the end"])].join(", ")+".")+(miss.filter(i=>!i.req).length?" Also worth reading back: "+miss.filter(i=>!i.req).map(i=>i.label).join(", ")+".":"")}),el("div",{class:"muted",text:"Controller: "+cur.text}),el("div",{class:"muted",text:"A good readback: "+cur.model}));
    n++;setTimeout(next,good?2200:5200);});
  const again=el("button",{class:"btn",hidden:true,text:"Again",onclick:()=>{n=0;ok=0;again.hidden=true;next();}});
  box.append(el("p",{class:"muted",text:"A controller gives you an instruction; you read it back. Required: runway assignments, hold short, line up and wait, takeoff and landing clearances, and your call sign at the end. Your call sign is Skyhawk Two Golf Sierra."}),
    el("div",{class:"row"},el("button",{class:"btn",text:"Play again",onclick:play}),el("label",{class:"row"},showTxt,"Show the words"),el("label",{class:"row"},"Speed ",speed),R()&&R().hasClaudeVoice()?null:el("span",{class:"muted",text:"(browser voice)"})),cnt,txt,tb.box,fb,again);
  showTxt.addEventListener("change",()=>{if(cur)txt.textContent=showTxt.checked?cur.text:"(listen)";});setTimeout(next,300);keyTalk=tb;}
function spoken(t){return t.replace(/\b(\d{3})\.(\d{1,3})\b/g,m=>R().sayFreq(m)).replace(/runway (\d{1,2}[LRC]?)\b/g,(m,a)=>"runway "+R().sayRw(a)).replace(/squawk (\d{4})/g,(m,a)=>"squawk "+R().sayDigits(a)).replace(/altimeter (\d\d)\.(\d\d)/g,(m,a,b)=>"altimeter "+R().sayDigits(a+b)).replace(/\bat ([A-C])(\d+)/g,(m,a,b)=>"at "+R().sayLetters(a)+" "+R().sayDigits(b)).replace(/via ([A-C])\b/g,(m,a)=>"via "+R().sayLetters(a)).replace(/wind (\d{3}) at (\d+)/,(m,a,b)=>"wind "+R().sayDigits(a)+" at "+R().sayDigits(b));}
/* ---------- 3. build the call ---------- */
const SCEN=[
  {s:"You're parked at the west ramp at Centennial. ATIS is Kilo. You want to depart VFR to the southeast.",fac:"ground",need:["fac","cs","where","what","atis"],model:"Centennial Ground, Skyhawk One Seven Two Golf Sierra, at the west ramp, ready to taxi, VFR southeast departure, with information Kilo."},
  {s:"You're holding short of runway 35R at Alpha One Eight, ready to go, staying in the pattern. ATIS is Kilo.",fac:"tower",need:["fac","cs","where","what","atis"],model:"Centennial Tower, Skyhawk One Seven Two Golf Sierra, holding short runway three five right at Alpha One Eight, ready for departure, closed traffic, with information Kilo."},
  {s:"You're 10 miles southeast of Centennial at 7,500 ft, landing, with ATIS Lima.",fac:"tower",need:["fac","cs","where","what","atis"],model:"Centennial Tower, Skyhawk One Seven Two Golf Sierra, one zero miles southeast, seven thousand five hundred, inbound for landing with information Lima."},
  {s:"You're 15 miles east of Centennial at 7,500 ft, westbound, and want flight following to Grand Junction. Start with a short call.",fac:"approach",need:["fac","cs","what"],model:"Denver Approach, Skyhawk One Seven Two Golf Sierra, request."},
  {s:"Denver Approach said \"go ahead.\" You're 15 miles east of Centennial, 7,500 ft, VFR to Grand Junction, requesting flight following.",fac:"approach",need:["cs","where","alt","what"],model:"Skyhawk One Seven Two Golf Sierra, one five miles east of Centennial, seven thousand five hundred, request flight following to Grand Junction."},
  {s:"You're 10 miles southwest of Erie (no tower), 6,800 ft, landing on runway 16.",fac:"ctaf",need:["ctafstart","cs","where","what","rw","ctafend"],model:"Erie traffic, Skyhawk One Seven Two Golf Sierra, one zero miles southwest, six thousand eight hundred, inbound for landing runway one six, Erie."},
  {s:"You just landed on 35R at Centennial and are clear of the runway at Alpha Four. Tower told you to contact Ground.",fac:"ground",need:["fac","cs","where","what"],model:"Centennial Ground, Skyhawk Two Golf Sierra, clear of runway three five right at Alpha Four, taxi to parking."},
  {s:"Your engine just quit 8 miles east of Centennial at 7,000 ft, talking to Denver Approach. You'll land in a field. Two people aboard, three hours of fuel.",fac:"approach",need:["mayday","cs","where","alt","nature","intent","souls"],model:"Mayday, Mayday, Mayday, Denver Approach, Skyhawk One Seven Two Golf Sierra, engine failure, eight miles east of Centennial, seven thousand, landing in a field, two souls on board, three hours of fuel."}];
const NEED={fac:["who you're calling",(p,s)=>!!p.facility||p.place],cs:["your call sign",p=>p.callsign],where:["where you are",p=>!!(p.miles||p.leg||p.holdingShort||/ (at|ramp|clear of|over|abeam) /.test(" "+p.n+" "))],alt:["your altitude",p=>!!p.altitude],
  what:["what you want",p=>!!(p.ready||p.taxiReq||p.inbound||p.request||p.ff||p.clearOf||/ (parking|depart|departure|closed traffic|landing|touch and go) /.test(" "+p.n+" "))],atis:["the ATIS letter",p=>!!p.atis],rw:["the runway",p=>p.runways.length>0],
  ctafstart:["start with \"Erie traffic\"",p=>/^erie traffic/.test(p.n)],ctafend:["end with \"Erie\"",p=>/erie$/.test(p.n)],mayday:["Mayday three times",p=>p.mayday>=3],nature:["what's wrong",p=>p.nature],intent:["what you'll do",p=>p.intent],souls:["people or fuel on board",p=>p.soulsOrFuel]};
function drillCall(box){let order=SCEN.map((_,i)=>i).sort(()=>Math.random()-0.5),i=0,ok=0;const sc=el("div",{class:"prompt",style:"font-size:17px;font-family:var(--body,system-ui)"}),fb=el("div"),cnt=el("div",{class:"muted"});
  const next=()=>{if(i>=order.length){fb.className="fb "+(ok>=6?"ok":"bad");fb.textContent="Done: "+ok+" of "+order.length+" calls complete.";record("call",ok/order.length);again.hidden=false;sc.textContent="";return;}const s=SCEN[order[i]];sc.textContent=s.s;cnt.textContent=(i+1)+" of "+order.length;fb.textContent="";fb.className="";};
  const tb=talkBox(t=>{const s=SCEN[order[i]];if(!s)return;const p=R().parse(t,{cs:{tail:"172gs",short:"2gs"},apName:s.fac==="ctaf"?"Erie":"Centennial"});const miss=s.need.filter(k=>!NEED[k][1](p));const good=!miss.length;if(good)ok++;
    fb.className="fb "+(good?"ok":"bad");fb.textContent="";fb.append(el("div",{text:good?"All the parts are there.":"Missing: "+miss.map(k=>NEED[k][0]).join(", ")+"."}),el("div",{class:"muted",text:"One good way to say it: "+s.model}));i++;setTimeout(next,good?3000:6500);});
  const again=el("button",{class:"btn",hidden:true,text:"Again",onclick:()=>{order.sort(()=>Math.random()-0.5);i=0;ok=0;again.hidden=true;next();}});
  box.append(el("p",{class:"muted",text:"Read the situation and make the call. A first call has four parts: who you're calling, who you are, where you are, what you want; add the ATIS letter where there is one."}),cnt,sc,tb.box,fb,again);next();keyTalk=tb;}
/* ---------- 4. copy the ATIS ---------- */
function drillATIS(box){const fb=el("div");let truth=null;const L="ABCDEFGHIJKLMNOPQRSTUVWXYZ",PH=R().PH;
  const f=k=>el("input",{"data-k":k,autocomplete:"off"});const fields={letter:f(),wind:f(),vis:f(),sky:f(),temp:f(),alt:f(),rw:f()};
  const make=()=>{const sc=pick(window.FWX.scenarios.filter(x=>x.id!=="ifr"));const w=window.FWX.parse(window.FWX.scenarioMetar(sc,"KAPA"));const letter=L[ri(0,25)];const mv=7;const wmag=w.windKt?String(Math.round(((w.windFrom-mv+360)%360)/10)*10||360).padStart(3,"0"):"calm";
    const rw=w.windKt&&w.windFrom>90&&w.windFrom<270?"17L":"35R";const sky=w.layers.length?w.layers.map(l=>({FEW:"few",SCT:"scattered",BKN:"broken",OVC:"overcast"}[l.c]||l.c)+" "+l.agl).join(", "):"sky clear";
    const vis=w.visSM>=10?"10":String(w.visSM);truth={letter,wind:wmag,windKt:w.windKt,gust:w.gustKt,vis,sky,layers:w.layers,temp:w.tempC,alt:w.altimeter.toFixed(2),rw};
    const text="Centennial information "+PH[letter.charCodeAt(0)-65]+". Wind "+(w.windKt?R().sayDigits(wmag)+" at "+R().sayDigits(w.windKt)+(w.gustKt?" gust "+R().sayDigits(w.windKt+w.gustKt):""):"calm")+". Visibility "+R().sayDigits(vis)+". "+(w.layers.length?w.layers.map(l=>({FEW:"few",SCT:"scattered",BKN:"broken",OVC:"overcast"}[l.c])+" "+R().sayAlt(l.agl)).join(", "):"sky clear")+". Temperature "+(w.tempC<0?"minus ":"")+R().sayDigits(Math.abs(w.tempC))+". Altimeter "+R().sayAltim(w.altimeter)+". Landing and departing runway "+R().sayRw(rw)+". Advise on initial contact you have information "+PH[letter.charCodeAt(0)-65]+".";
    truth.text=text;Object.values(fields).forEach(i=>i.value="");fb.textContent="";fb.className="";R().stop();R().speak(text,"atis",{rate:1.0});};
  const check=()=>{if(!truth)return;const v=k=>fields[k].value.trim().toUpperCase();const errs=[];
    if(v("letter")[0]!==truth.letter)errs.push("letter: "+truth.letter);
    const wn=v("wind").replace(/\s/g,"");if(truth.wind==="calm"?!/CALM|000/.test(wn):!(wn.startsWith(truth.wind)&&wn.includes(String(truth.windKt))))errs.push("wind: "+(truth.wind==="calm"?"calm":truth.wind+" at "+truth.windKt+(truth.gust?" gust "+(truth.windKt+truth.gust):"")));
    if(v("vis").replace(/\D.*$/,"")!==truth.vis.replace(/\D.*$/,""))errs.push("visibility: "+truth.vis);
    if(truth.layers.length?!truth.layers.every(l=>v("sky").replace(/,/g,"").includes(String(l.agl))||v("sky").includes(String(l.agl/100))):!/CLR|CLEAR|SKC/.test(v("sky")))errs.push("sky: "+truth.sky);
    if(v("temp").replace(/[^\d-M]/g,"").replace("M","-")!==String(truth.temp))errs.push("temperature: "+truth.temp);
    if(v("alt").replace(/\D/g,"")!==truth.alt.replace(".",""))errs.push("altimeter: "+truth.alt);if(v("rw").replace(/\s/g,"")!==truth.rw)errs.push("runway: "+truth.rw);
    const score=(7-errs.length)/7;record("atis",score);fb.className="fb "+(errs.length?"bad":"ok");fb.textContent="";fb.append(el("div",{text:errs.length?"Fix: "+errs.join("; ")+".":"All seven items correct."}),el("div",{class:"muted",text:"Broadcast: "+truth.text}));};
  box.append(el("p",{class:"muted",text:"Listen to a Centennial ATIS and copy it the way you would on your kneeboard. Wind is magnetic; cloud bases are above the field."}),
    el("div",{class:"row"},el("button",{class:"btn",text:"New ATIS",onclick:make}),el("button",{class:"btn quiet",text:"Play again",onclick:()=>{if(truth){R().stop();R().speak(truth.text,"atis",{rate:1.0});}}}),el("button",{class:"btn mag",text:"Check my card",onclick:check})),
    el("div",{class:"grid",style:"margin-top:10px"},...Object.entries({letter:"Letter",wind:"Wind (e.g. 280 18G29)",vis:"Visibility",sky:"Sky (e.g. BKN 1500)",temp:"Temperature",alt:"Altimeter",rw:"Runway"}).map(([k,l])=>el("label",null,l,fields[k]))),fb);setTimeout(make,300);}
/* ---------- 5. the Centennial script ---------- */
function centennialScript(box){let W=null;try{W=window.FWORLD&&FWORLD.airports&&FWORLD.ap("KAPA");}catch(e){W=null;}const f={};((W&&W.freq)||[]).forEach(x=>{f[x.t]=x.mhz;});const atis=f.ATIS||"120.3",gnd=f.GND||"121.8",twr=f.TWR||"118.9",cd=f.CLD||"128.6",app=f["A/D"]||"132.75";
  const rows=[["Prep","note","Frequencies from the course's airport data: ATIS "+atis+", Clearance "+cd+", Ground "+gnd+", Tower "+twr+", Denver Approach "+app+". Confirm them in the current Chart Supplement before you fly."],
    ["ATIS","atc","Centennial information Kilo, 1653 Zulu. Wind 340 at 8. Visibility 10. Sky clear. Temperature 5, dew point minus 3. Altimeter 30.12. Landing and departing runway 35R. Advise on initial contact you have information Kilo."],
    ["Ground "+gnd,"you","Centennial Ground, Skyhawk One Seven Two Golf Sierra, at the west ramp, ready to taxi, VFR closed traffic, with information Kilo."],
    ["","atc","Skyhawk Two Golf Sierra, Centennial Ground, runway 35R, taxi via Alpha, hold short runway 35R at Alpha One Eight."],
    ["","you","Runway 35R, taxi via Alpha, hold short runway 35R at Alpha One Eight, Two Golf Sierra."],
    ["Tower "+twr,"you","Centennial Tower, Skyhawk One Seven Two Golf Sierra, holding short runway 35R at Alpha One Eight, ready for departure, closed traffic, with Kilo."],
    ["","atc","Skyhawk Two Golf Sierra, Centennial Tower, runway 35R, line up and wait."],["","you","Runway 35R, line up and wait, Two Golf Sierra."],
    ["","atc","Skyhawk Two Golf Sierra, wind 340 at 8, runway 35R, cleared for takeoff, make right closed traffic."],["","you","Runway 35R, cleared for takeoff, right closed traffic, Two Golf Sierra."],
    ["Downwind","you","Centennial Tower, Skyhawk Two Golf Sierra, midfield right downwind runway 35R."],["","atc","Skyhawk Two Golf Sierra, number two, follow the Cessna on base, runway 35R, cleared to land."],["","you","Number two, follow the Cessna, runway 35R, cleared to land, Two Golf Sierra."],
    ["Rollout","atc","Skyhawk Two Golf Sierra, turn right at the next taxiway, contact Ground point eight when clear."],["","you","Right at the next taxiway, Ground point eight, Two Golf Sierra."],
    ["Ground "+gnd,"you","Centennial Ground, Skyhawk Two Golf Sierra, clear of runway 35R at Alpha Four, taxi to parking."],["","atc","Skyhawk Two Golf Sierra, taxi to parking via Alpha."],["","you","Via Alpha, Two Golf Sierra."],
    ["Flight following","you","Denver Approach, Skyhawk One Seven Two Golf Sierra, request."],["","atc","Skyhawk One Seven Two Golf Sierra, Denver Approach, go ahead."],
    ["","you","Skyhawk One Seven Two Golf Sierra, one zero miles southeast of Centennial, seven thousand five hundred, request flight following to Pueblo."],["","atc","Skyhawk One Seven Two Golf Sierra, squawk four six one three."],["","you","Squawk four six one three, Two Golf Sierra."],
    ["","atc","Skyhawk Two Golf Sierra, radar contact, one two miles southeast of Centennial, seven thousand five hundred. Centennial altimeter three zero one two."],["","you","Three zero one two, Two Golf Sierra."]];
  const tbl=el("table",{class:"script"},rows.map(([a,k,t])=>el("tr",{class:k},el("td",{text:a}),el("td",{text:(k==="you"?"You: ":k==="atc"?"ATC: ":"")+t}))));
  const sc=el("div",{class:"printme"},el("h3",{text:"Centennial (KAPA) radio script: ramp to ramp, plus flight following"}),tbl);
  box.append(el("p",{class:"muted",text:"Chair-fly it: read the ATC lines out loud (or have someone read them) and answer from memory. Then listen to the real thing. LiveATC streams Centennial's Tower, Ground, Clearance, ATIS and Denver Approach feeds."}),
    el("div",{class:"row noprint"},el("button",{class:"btn",text:"Print this script",onclick:()=>window.print()}),el("button",{class:"btn quiet",text:"Read the ATC lines to me",onclick:()=>{R().stop();rows.filter(r=>r[1]==="atc").forEach(r=>R().speak(spoken(r[2]),"tower",{rate:1}));}}),
      el("a",{class:"btn quiet",href:"https://www.liveatc.net/search/?icao=KAPA",target:"_blank",rel:"noopener",text:"Listen live on LiveATC (KAPA)"})),sc);}
/* ---------- the page ---------- */
const TABS=[["phon","Phonetics and numbers",drillPhon],["rb","Listen and read back",drillRB],["call","Build the call",drillCall],["atis","Copy the ATIS",drillATIS],["script","Centennial script",centennialScript]];
LAB.page=function(main){if(R())R().init();if(!document.getElementById("rlab-css"))document.head.append(el("style",{id:"rlab-css"},CSS));const S=st();
  const wrap=el("div",{class:"rlab"});main.append(wrap);
  const prog=el("div",{class:"prog"},...["phon","rb","call","atis"].map(k=>el("span",{text:TABS.find(t=>t[0]===k)[1]+": "+(S[k]?S[k].last+"% last, "+S[k].best+"% best":"not tried")})));
  wrap.append(el("h1",{text:"Radio Lab"}),el("p",{class:"muted",text:"Radio is a skill you build by saying things out loud. Hold Talk and speak (Chrome or the Claude desktop app), or type. Then put it together in the simulator's Radio work lessons, where Ground, Tower and Denver Approach answer you."}),prog);
  const tabs=el("div",{class:"tabs"}),card=el("div",{class:"card"});wrap.append(tabs,card);
  const show=k=>{R()&&R().stop();keyTalk=null;tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.k===k));card.textContent="";const t=TABS.find(t=>t[0]===k);card.append(el("h2",{text:t[1]}));t[2](card);};
  TABS.forEach(([k,l])=>tabs.append(el("button",{"data-k":k,text:l,onclick:()=>show(k)})));
  wrap.append(el("p",{class:"muted",style:"margin-top:14px"},"Then fly it: ",el("a",{href:"#sim",text:"Flight simulator, Radio work lessons"}),"."));show("phon");};
/* hold ` anywhere on the Radio Lab page to talk */
window.addEventListener("keydown",e=>{if(e.code!=="Backquote"||e.repeat||!keyTalk||!document.querySelector(".rlab"))return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;e.preventDefault();keyTalk.start();},true);
window.addEventListener("keyup",e=>{if(e.code==="Backquote"&&keyTalk&&keyTalk.talking&&document.querySelector(".rlab")){e.preventDefault();keyTalk.end();}},true);
})();
