/* Radio core, shared by the flight simulator and the Radio Lab.
   - Speech in: the page's dictation capability (Chromium browsers and the Claude desktop app), with typing as the fallback.
   - Speech out: Claude voices through the tts capability, one voice per facility, with the browser's speech voice as the fallback.
   - Phraseology: turns a spoken or typed transmission into normalized tokens (phonetic letters and spoken numbers become characters)
     and checks it for the parts of a call (who you're calling, who you are, where you are, what you want) and for readback items.
   Phraseology follows AIM chapter 4 in simplified form. */
(function(){
"use strict";
const R={};window.FRADIO=R;
const PH="alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu".split(" ");
const PHALT={alfa:"a",juliett:"j","x-ray":"x",xray:"x",whisky:"w"};
const NUM={zero:0,oh:0,one:1,won:1,two:2,to:null,too:null,three:3,tree:3,four:4,for:null,fower:4,five:5,fife:5,six:6,seven:7,eight:8,ait:8,nine:9,niner:9};
const TENS={ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
R.PH=PH;
/* ---------- text to speech form ---------- */
const DIG=["zero","one","two","three","four","five","six","seven","eight","niner"];
R.sayDigits=n=>String(n).split("").map(c=>c==="."?"point":/\d/.test(c)?DIG[+c]:c).join(" ");
R.sayLetters=s=>String(s).toUpperCase().split("").map(c=>/[A-Z]/.test(c)?PH[c.charCodeAt(0)-65].replace(/^./,x=>x.toUpperCase()):/\d/.test(c)?DIG[+c]:c).join(" ");
R.sayRw=id=>String(id).replace(/^0/,"").split("").map(c=>c==="L"?"left":c==="R"?"right":c==="C"?"center":DIG[+c]).join(" ");
R.sayFreq=f=>{const s=(+f).toFixed(3).replace(/0+$/,"").replace(/\.$/,"");return R.sayDigits(s);};
R.sayAlt=ft=>{ft=Math.round(ft/100)*100;const th=Math.floor(ft/1000),h=(ft%1000)/100;return (th?R.sayDigits(th)+" thousand":"")+(h?(th?" ":"")+R.sayDigits(h)+" hundred":"");};
R.sayAltim=a=>R.sayDigits((+a).toFixed(2).replace(".",""));
R.saySquawk=c=>R.sayDigits(c);
/* ---------- normalize what was said or typed ---------- */
R.norm=function(text){let t=String(text||"").toLowerCase().replace(/[’']/g,"").replace(/[,;:!?"]/g," ").replace(/(\d)\.(\d)/g,"$1 point $2").replace(/\./g," ").replace(/-/g," ");
  let w=t.split(/\s+/).filter(Boolean),out=[];
  for(let i=0;i<w.length;i++){let x=w[i];
    if(PHALT[x])x=PHALT[x];else{const k=PH.indexOf(x);if(k>=0)x=String.fromCharCode(97+k);}
    if(NUM[x]!=null){x=String(NUM[x]);}
    else if(TENS[x]!=null){let v=TENS[x];if(v>=20&&NUM[w[i+1]]!=null&&NUM[w[i+1]]>0){v+=NUM[w[i+1]];i++;}x=String(v);}
    else if(x==="hundred"&&out.length&&/^\d+$/.test(out[out.length-1])){out[out.length-1]=String(+out[out.length-1]*100);continue;}
    else if(x==="thousand"&&out.length&&/^\d+$/.test(out[out.length-1])){let v=+out[out.length-1]*1000;if(/^\d+$/.test(NUM[w[i+1]]!=null?String(NUM[w[i+1]]):"")&&w[i+2]==="hundred"){v+=NUM[w[i+1]]*100;i+=2;}out[out.length-1]=String(v);continue;}
    else if(x==="decimal")x="point";
    out.push(x);}
  /* join runs of single characters and digits into one token: "one seven two g s" -> "172gs"; "one one eight point nine" -> "118.9" */
  const j=[],code=[];for(const x of out){const L=j.length-1,prev=L>=0?j[L]:null,single=/^[a-z0-9]$/.test(x);
    if(x==="point"&&prev&&/^\d+$/.test(prev)){j[L]=prev+".";continue;}
    if(prev&&/\.$/.test(prev)&&/^\d+$/.test(x)){j[L]=prev+x;continue;}
    if(single&&prev&&code[L]&&!(/^\d$/.test(x)&&/^\d{4,}$/.test(prev))&&!(/^\d$/.test(x)&&/[a-z]$/.test(prev)&&prev.length>=3)){j[L]=prev+x;continue;}
    j.push(x);code.push(single||/^\d+$/.test(x));}
  let r=j.join(" ").replace(/\b(\d{1,2}) (left|right|center)\b/g,(m,a,b)=>a+b[0]);
  return r.replace(/\s+/g," ").trim();};
/* a looser version for matching: tokens and a run-together string */
R.toks=t=>R.norm(t).split(" ");
const has=(n,re)=>re.test(" "+n+" ");
R.hasCallsign=function(n,cs){/* cs: {tail:"172gs", short:"2gs", type:"skyhawk"} */const s=" "+n+" ";return s.includes(cs.tail)||s.includes(" "+cs.short+" ")||s.includes(cs.short+" ")||s.includes("n"+cs.tail);};
R.wrongCallsign=function(n,cs,others){return (others||[]).find(o=>(" "+n+" ").includes(o.short)&&!(" "+n+" ").includes(cs.short));};
/* ---------- the parts of a transmission ---------- */
R.parse=function(text,ctx){ctx=ctx||{};const n=R.norm(text),o={raw:text,n};
  o.callsign=ctx.cs?R.hasCallsign(n,ctx.cs):false;
  o.facility=has(n,/ (tower) /)?"tower":has(n,/ (ground) /)?"ground":has(n,/ (clearance|delivery) /)?"clearance":has(n,/ (approach|departure|center) /)?"approach":has(n,/ (traffic) /)?"traffic":has(n,/ (radio) /)?"radio":null;
  o.place=ctx.apName?n.includes(ctx.apName.toLowerCase()):false;
  const rw=n.match(/\b(\d{1,2}[lrc]?)\b(?= |$)/g);o.runways=[];(n.match(/(?:runway|rwy) (\d{1,2}[lrc]?)/g)||[]).forEach(m=>o.runways.push(m.split(" ")[1]));
  const sq=n.match(/(?:squawk|squawking|code) (\d{4})/);o.squawk=sq?sq[1]:null;
  const al=n.match(/(?:altimeter|altimeter setting) ([23]\d\.?\d\d)/);o.altimeter=al?al[1].replace(".",""):null;
  const fr=n.match(/\b(1[1-3]\d\.\d{1,3})\b/);o.freq=fr?fr[1]:null;
  const atis=n.match(/(?:information|with|have|got) ([a-z])\b(?! \d)/);o.atis=atis?atis[1]:null;
  o.holdShort=has(n,/ hold(ing)? short /);o.holdingShort=has(n,/ holding short /);
  o.luaw=has(n,/ line up (and )?wait /);
  o.clearedTo=has(n,/ cleared (for )?(the )?(take ?off|takeoff) /);o.clearedLand=has(n,/ cleared (to|for) land /)||has(n,/ cleared (for )?(the )?option /);
  o.ready=has(n,/ ready /);o.taxiReq=has(n,/ (taxi|ready to taxi) /)&&!has(n,/ taxi via /);
  o.taxiVia=has(n,/ taxi via /)||has(n,/ via [a-z] /);
  o.inbound=has(n,/ (inbound|landing|full stop|to land|touch and go) /)&&!has(n,/ cleared (to|for) land/);
  o.miles=(n.match(/(\d+) (mile|miles)/)||[])[1]||null;o.direction=(n.match(/ (north|south|east|west|northeast|northwest|southeast|southwest)( of)? /)||[])[1]||null;
  o.altitude=(n.match(/\b(\d{4,5})\b/)||[])[1]||null;
  o.leg=(n.match(/ (downwind|base|final|crosswind|upwind|midfield)/)||[])[1]||null;
  o.request=has(n,/ (request|requesting) /);o.ff=has(n,/ (flight following|vfr (advisories|traffic advisories)|traffic advisories|advisories) /);
  o.goAround=has(n,/ go(ing)? around /);o.clearOf=has(n,/ clear of /);o.sayAgain=has(n,/ say again /);o.unable=has(n,/ unable /);
  o.wilco=has(n,/ (wilco|roger|copy) /);o.looking=has(n,/ (looking|negative contact|no joy) /);o.inSight=has(n,/ (in sight|have (the )?traffic|tally) /);
  o.mayday=(n.match(/mayday/g)||[]).length;o.panpan=has(n,/ pan pan /);
  o.soulsOrFuel=has(n,/ (souls|people|persons|on board|pob|fuel|hours) /);o.nature=has(n,/ (engine|fire|failure|lost|power|smoke|rough|oil) /);o.intent=has(n,/ (land|landing|field|road|returning|divert|diverting|forced|off airport) /);
  o.extend=has(n,/ extend /);o.number=(n.match(/number (\d)/)||[])[1]||null;o.follow=has(n,/ follow /);o.three60=has(n,/ 360 /)||has(n,/ three sixty /);o.shortApp=has(n,/ short approach /);o.straightIn=has(n,/ straight in /);
  o.vfr=has(n,/ vfr /);o.radarContact=has(n,/ radar contact /);
  return o;};
/* check a readback against what was required. items: [{k, v, label}] */
R.checkReadback=function(p,items){const miss=[];items.forEach(it=>{let ok=true;const n=" "+p.n+" ";
    switch(it.k){case"rw":ok=p.runways.includes(it.v.toLowerCase())||n.includes(" "+it.v.toLowerCase()+" ");break;
      case"hs":ok=p.holdShort;break;case"luaw":ok=p.luaw;break;case"to":ok=p.clearedTo;break;case"land":ok=p.clearedLand;break;
      case"sq":ok=p.squawk===it.v||n.includes(" "+it.v+" ");break;case"alt":ok=p.altimeter===it.v||n.includes(" "+it.v+" ")||n.includes(it.v.slice(0,2)+"."+it.v.slice(2));break;
      case"freq":ok=!!p.freq&&Math.abs(+p.freq-+it.v)<0.01;break;case"via":ok=n.includes(" "+it.v.toLowerCase()+" ")||n.includes(" via "+it.v.toLowerCase());break;
      case"word":ok=new RegExp(" "+it.v+" ").test(n);break;}
    if(!ok)miss.push(it);});return miss;};
/* ---------- speech out ---------- */
let tts=null,ttsTried=false,ttsReady=null;const VOICE={tower:"glassy",ground:"rounded",approach:"airy",atis:"rounded",ctaf:"buttery",pilot:"buttery",other:"buttery",clearance:"rounded",lab:"glassy",coach:"airy"};
R.ttsInit=function(){if(ttsTried)return ttsReady;ttsTried=true;ttsReady=(async()=>{try{if(window.claude&&claude.use){tts=await claude.use("tts");}}catch(e){tts=null;}return tts;})();return ttsReady;};
let q=Promise.resolve(),speaking=false;R.rate=1.05;R.useClaude=true;R.muted=false;
R.speak=function(text,who,opts){opts=opts||{};if(R.muted)return Promise.resolve();
  const job=async()=>{speaking=true;try{if(opts.before)opts.before();
    if(R.useClaude&&tts){try{await tts.speak(text,{voice:VOICE[who]||"buttery",rate:opts.rate||R.rate,language:"en"});return;}catch(e){if(e&&e.code==="not_granted")tts=null;}}
    await new Promise(res=>{try{const u=new SpeechSynthesisUtterance(text);u.rate=(opts.rate||R.rate)*1.08;u.pitch=who==="tower"?1.05:who==="ground"?0.85:who==="approach"?0.95:who==="atis"?0.8:who==="other"?1.2:who==="coach"?0.9:1;u.onend=u.onerror=()=>res();speechSynthesis.speak(u);setTimeout(res,Math.max(4000,text.length*110));}catch(e){res();}});}
    finally{speaking=false;if(opts.after)opts.after();}};
  q=q.then(job,job);return q;};
R.busy=()=>speaking;
R.listening=()=>!!live;
R.stop=function(){q=Promise.resolve();try{tts&&tts.stop();}catch(e){}try{speechSynthesis.cancel();}catch(e){}speaking=false;};
R.hasClaudeVoice=()=>!!tts;
/* ---------- speech in: push to talk ---------- */
let dict=null,dictTried=false,dictReady=null,live=null;
R.dictInit=function(){if(dictTried)return dictReady;dictTried=true;dictReady=(async()=>{try{if(window.claude&&claude.use){dict=await claude.use("dictation");}}catch(e){dict=null;}
  if(dict){dict.onPartial(({text})=>{if(live){live.partial=text;live.onPartial&&live.onPartial(live.text+" "+text);}});dict.onFinal(({text})=>{if(live){live.text=(live.text+" "+text).trim();live.partial="";live.onPartial&&live.onPartial(live.text);}});
    dict.onState(({state,reason})=>{if(live&&live.onState)live.onState(state,reason);});}return dict;})();return dictReady;};
R.canDictate=()=>!!dict&&!R.dictDenied;
/* call straight from the key or pointer handler: nothing awaited before start() */
R.pttDown=function(onPartial,onState){if(!dict||R.dictDenied)return false;live={text:"",partial:"",onPartial,onState};try{dict.start().catch(e=>{if(e&&e.code==="not_granted"){R.dictDenied=true;}if(live&&live.onState)live.onState("idle",e&&e.code||"error");live=null;});}catch(e){live=null;return false;}return true;};
R.pttUp=async function(){if(!dict||!live)return "";const L=live;try{await dict.stop();}catch(e){}live=null;return (L.text+" "+(L.partial||"")).trim();};
R.init=function(){R.ttsInit();R.dictInit();};
})();
