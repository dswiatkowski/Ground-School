/* Private Pilot Ground School: course engine.
   Content lives in content-*.js (GS.units), diagrams in visuals.js (GS.vis). */
(function(){
"use strict";
const AREAS={1:"Regulations: privileges, limitations, flight operations",2:"NTSB accident reporting",3:"AIM and advisory circulars",4:"VFR charts, pilotage, dead reckoning, navigation systems",5:"Radio communication procedures",6:"Weather recognition, wind shear, reports and forecasts",7:"Safe operation, collision avoidance, wake turbulence",8:"Density altitude and performance",9:"Weight and balance",10:"Aerodynamics, powerplants, aircraft systems",11:"Stall awareness, spin entry, spins, recovery",12:"Aeronautical decision making and judgment",13:"Preflight action and planning"};
const DAY=864e5, GAP=[0,1,3,7,16,35];
const EXAM={n:60,min:120,pass:70};

/* ---------- index the curriculum ---------- */
GS.units.sort((a,b)=>a.n-b.n);
const C={}, ORDER=[], LESSONS=[];
GS.units.forEach(u=>u.lessons.forEach(l=>{LESSONS.push(Object.assign(l,{unit:u}));l.c.forEach(c=>{c.unit=u;c.lesson=l;C[c.id]=c;ORDER.push(c.id);});}));

/* ---------- tiny DOM helpers ---------- */
const $=(s,r)=>(r||document).querySelector(s);
function el(tag,attrs,...kids){const n=document.createElement(tag);if(attrs)for(const k in attrs){const v=attrs[k];if(v==null||v===false)continue;
  if(k==="class")n.className=v;else if(k==="text")n.textContent=v;else if(k==="html")n.innerHTML=v;else if(k.slice(0,2)==="on")n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?"":v);}
  kids.flat().forEach(k=>{if(k!=null&&k!==false)n.append(k.nodeType?k:document.createTextNode(k));});return n;}
const plain=h=>{const d=document.createElement("div");d.innerHTML=h||"";return d.textContent.replace(/\s+/g," ").trim();};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const pct=x=>Math.round(x*100);
const main=$("#main");

/* ---------- memory: local copy plus the viewer's private cloud record ---------- */
const LS="ppl-ground-school.v1";
function blank(){return {v:1,updated:0,c:{},lessons:{},exams:[],chats:{},flights:{},testDate:"",pos:""};}
function normalize(s){const b=blank();s=Object.assign(b,s||{});["c","lessons","chats"].forEach(k=>{if(!s[k]||typeof s[k]!=="object")s[k]={};});if(!Array.isArray(s.exams))s.exams=[];return s;}
let state=blank();
try{state=normalize(JSON.parse(localStorage.getItem(LS)||"null"));}catch(e){}
let cloudRef=null, cloudBusy=false, cloudDirty=false, cloudTimer=0, inSession=false;
function setSync(mode){const s=$("#sync");s.textContent="";s.append(el("b",{text:"Progress"}),
  mode==="cloud"?"Progress saved to your Claude account":mode==="wait"?"Checking where to save…":"Progress saved in this browser only");}
function save(){state.updated=Date.now();try{localStorage.setItem(LS,JSON.stringify(state));}catch(e){}
  if(cloudRef){cloudDirty=true;clearTimeout(cloudTimer);cloudTimer=setTimeout(push,1500);} badge();}
async function push(){if(!cloudRef||cloudBusy||!cloudDirty)return;cloudBusy=true;cloudDirty=false;
  try{await cloudRef.set(JSON.parse(JSON.stringify(state)));}
  catch(e){if(e&&(e.code==="invalid_argument"||e.code==="revoked"||e.code==="not_granted")){cloudRef=null;setSync("local");}else cloudDirty=true;}
  cloudBusy=false;if(cloudDirty&&cloudRef){clearTimeout(cloudTimer);cloudTimer=setTimeout(push,4000);}}
async function initCloud(){
  if(!window.claude||!claude.use){setSync("local");return;}
  setSync("wait");
  try{
    const [user,db]=await Promise.all([claude.use("user"),claude.use("db")]);
    const uid=user?await user.id():null;
    if(!db||!uid){setSync("local");return;}
    const ref=db.doc("data/users/"+uid+"/progress");
    const snap=await Promise.race([ref.get(),new Promise((_,rej)=>setTimeout(()=>rej({code:"timeout"}),10000))]);
    cloudRef=ref;
    if(snap.exists){const remote=snap.data()||{};
      if((remote.updated||0)>(state.updated||0)){state=normalize(JSON.parse(JSON.stringify(remote)));try{localStorage.setItem(LS,JSON.stringify(state));}catch(e){}
        badge();if(!inSession)route();}
      else if((state.updated||0)>(remote.updated||0)){cloudDirty=true;push();}
    }else if(state.updated){cloudDirty=true;push();}
    setSync("cloud");
  }catch(e){setSync("local");}
}

/* ---------- mastery model ---------- */
const st=id=>state.c[id]||(state.c[id]={b:0,due:0,r:0,w:0,cf:0,seen:0,gaps:[],miss:null,ex:0});
const seen=id=>!!(state.c[id]&&state.c[id].seen);
function grade(id,result,miss){const s=st(id),now=Date.now();s.seen=now;
  if(result==="first"){s.r++;s.b=Math.min(5,s.b+1);s.miss=null;}
  else if(result==="second"){s.r++;s.b=Math.max(1,Math.min(s.b,1));}
  else{s.w++;s.b=s.b>=3?s.b-2:0;if(miss)s.miss=miss;}
  s.due=now+(s.b===0?10*6e4:GAP[s.b]*DAY);save();}
function confidence(id,cf){const s=st(id);s.cf=cf;if(cf===1){s.b=0;s.due=Date.now();}else if(cf===2){s.b=Math.min(s.b,1);s.due=Date.now()+DAY/2;}save();}
const mastery=id=>seen(id)?Math.min(1,state.c[id].b/4):0;
function isWeak(id){const s=state.c[id];return !!(s&&s.seen&&(s.b<=1||(s.cf&&s.cf<3)||(s.gaps&&s.gaps.length)));}
function isDue(id){const s=state.c[id];return !!(s&&s.seen&&s.due<=Date.now());}
function reteachQueue(){return ORDER.filter(id=>isDue(id)||isWeak(id)).sort((a,b)=>(state.c[a].b-state.c[b].b)||(state.c[a].due-state.c[b].due));}
function whyWeak(id){const s=state.c[id];if(!s)return "";
  if(s.gaps&&s.gaps.length)return "Gap: "+s.gaps[0];
  if(s.cf===1)return "You marked this as lost";
  if(s.w>=2&&s.b===0)return "Missed "+s.w+" times";
  if(s.cf===2)return "You marked this as shaky";
  if(s.b===0)return "Missed last time";
  if(s.b===1)return "Only answered right once so far";
  return "Due for a spaced check";}
function overall(){return ORDER.reduce((a,id)=>a+mastery(id),0)/ORDER.length;}
function areaScore(a){const ids=ORDER.filter(id=>C[id].a.includes(a));return ids.length?ids.reduce((s,id)=>s+mastery(id),0)/ids.length:0;}
function lessonScore(l){return l.c.reduce((s,c)=>s+mastery(c.id),0)/l.c.length;}
function unitScore(u){const ids=[].concat(...u.lessons.map(l=>l.c.map(c=>c.id)));return ids.reduce((s,id)=>s+mastery(id),0)/ids.length;}
function nextLesson(){return LESSONS.find(l=>!state.lessons[l.id])||null;}
function badge(){const n=reteachQueue().length,b=$("#dueBadge");b.hidden=!n;b.textContent=n+" due";}

/* ---------- the AI instructor ---------- */
let sampleFn;
async function getSample(){if(sampleFn!==undefined)return sampleFn;try{sampleFn=(window.claude&&claude.use)?await claude.use("sample"):null;}catch(e){sampleFn=null;}return sampleFn;}
const AI_ERR={not_granted:"The instructor is off for this page because Claude access was not allowed.",sampling_disabled:"Claude is not available on this account.",rate_limited:"You have hit a usage limit. Try again in a little while.",session_expired:"Please sign in to Claude again, then retry.",refused:"The instructor declined that request. Rephrase it and try again."};
const aiErr=e=>AI_ERR[e&&e.code]||"The instructor could not be reached. Try again.";
const RULES="You are a patient FAA certificated flight instructor teaching private pilot (airplane) ground school to one adult student, classroom style. Your job is to get the student to actually understand, then pass the FAA Private Pilot Airplane knowledge test. Rules: plain text only, no markdown symbols, no dashes used as punctuation. Be concrete and conversational. Prefer a fresh analogy, a worked example with numbers, or a step by step walk through over repeating a definition. Stay consistent with current 14 CFR, the AIM and the FAA handbooks. Never invent a regulation number, a limit, or an aircraft specific figure: if you are not sure of a number, say so and tell the student to verify it in the FAR/AIM or the airplane's POH. Keep answers under 180 words unless asked for more.";
function studentBrief(){const q=reteachQueue().slice(0,10);if(!q.length)return "Student record: no weak topics recorded yet. Overall mastery "+pct(overall())+" percent.";
  return "Student record. Overall mastery "+pct(overall())+" percent. Topics this student is not yet clear on:\n"+q.map(id=>"- "+C[id].t+" ("+whyWeak(id)+")"+((state.c[id].gaps||[]).slice(1).map(g=>"; also: "+g).join(""))).join("\n");}
function conceptRef(c){const s=state.c[c.id]||{};let t="TOPIC: "+c.t+"\nREFERENCE LESSON: "+(c.s?c.s.map(x=>x.h+": "+plain(x.x)).join(" ").slice(0,3500)+" KEY POINTS: "+(c.key||[]).map(plain).join("; "):plain(c.x))+"\nALTERNATE EXPLANATION: "+plain(c.x2)+"\nMEMORY HOOK: "+(c.m||"none");
  if(s.miss)t+="\nTHE STUDENT'S LAST MISTAKE: asked \""+s.miss.q+"\" the student chose \""+s.miss.chose+"\" but the correct answer is \""+s.miss.right+"\".";
  if(s.gaps&&s.gaps.length)t+="\nGAPS NOTED EARLIER: "+s.gaps.join(" | ");return t;}
function aiBox(host,title){const out=el("div",{class:"out",text:"Thinking…"});const stop=el("button",{class:"btn quiet sm",text:"Stop"});
  const box=el("div",{class:"ai"},el("div",{class:"row",style:"justify-content:space-between"},el("div",{class:"eyebrow",text:title}),stop),out,
    el("div",{class:"note",text:"Written by an AI instructor. Verify numbers against the FAR/AIM and your airplane's POH."}));
  host.append(box);box.scrollIntoView({block:"nearest",behavior:"smooth"});return {box,out,stop};}
async function aiRun(host,title,input,opts){const s=await getSample();
  if(!s){host.append(el("div",{class:"ai"},el("p",{class:"muted",style:"margin:0",text:"The live instructor works when this page is open inside Claude. The lesson's two written explanations and the re-teach queue work everywhere."})));return null;}
  const ui=aiBox(host,title),ctl=new AbortController();ui.stop.onclick=()=>ctl.abort();
  try{const r=await s(input,Object.assign({cache:false,signal:ctl.signal,onText:({text})=>{ui.out.textContent=text;}},opts||{}));ui.out.textContent=r.text;ui.stop.remove();return r.text;}
  catch(e){ui.stop.remove();if(e&&e.code==="cancelled"){ui.out.textContent=(e.text||"")+"\n(Stopped.)";return e.text||null;}ui.out.textContent=aiErr(e);return null;}}
function aiExplain(c,host){const s=st(c.id);s.ex=(s.ex||0)+1;save();
  const styles=["a concrete everyday analogy","a worked example with real numbers","a step by step cause and effect chain","a what would go wrong if you got this backwards story"];
  return aiRun(host,"Instructor: a different explanation",RULES+"\n\n"+conceptRef(c)+"\n\nThe student has read both reference explanations and still does not have it. Teach this topic again in a clearly different way, using "+styles[s.ex%styles.length]+". Aim directly at the student's mistake or gaps if any are listed. Finish with one short question the student should be able to answer if they now understand (do not answer it).");}
async function teachBack(c,host){
  const ta=el("textarea",{id:"tb-"+c.id,placeholder:"In your own words, explain "+c.t.toLowerCase()+" as if you were teaching a passenger."});
  const go=el("button",{class:"btn sm",text:"Check my explanation"});const res=el("div");
  const wrap=el("div",{class:"ai"},el("div",{class:"eyebrow",text:"Teach it back"}),el("p",{class:"small muted",text:"Explaining it yourself is the fastest way to find the exact part that is fuzzy. The instructor will name what is right, what is missing, and remember the gaps."}),ta,el("div",{class:"actions",style:"margin-top:10px"},go),res);
  host.append(wrap);ta.focus();
  go.onclick=async()=>{const text=ta.value.trim();if(text.length<15){res.textContent="Write a sentence or two first.";return;}
    const s=await getSample();if(!s){res.textContent="The live instructor works when this page is open inside Claude.";return;}
    go.disabled=true;res.textContent="Reading your explanation…";
    try{const v=await s.json(RULES+"\n\n"+conceptRef(c)+"\n\nThe student explained the topic in their own words:\n\"\"\"\n"+text.slice(0,2000)+"\n\"\"\"\n\nGrade it against the reference. Reply with only JSON: {\"verdict\":\"solid\"|\"partial\"|\"off\",\"right\":[up to 3 short strings naming what they got right],\"gaps\":[up to 3 short strings, each naming one specific thing that is missing or wrong, max 14 words each],\"fix\":\"under 90 words that corrects the most important gap in a new way, plain text\"}",{cache:false});
      const gaps=(Array.isArray(v.gaps)?v.gaps:[]).map(g=>String(g).slice(0,140)).slice(0,3),right=(Array.isArray(v.right)?v.right:[]).map(String).slice(0,3);
      const cs=st(c.id);cs.seen=cs.seen||Date.now();
      if(v.verdict==="solid"){cs.gaps=[];if(cs.cf&&cs.cf<3)cs.cf=3;}else{cs.gaps=gaps;if(v.verdict==="off"){cs.b=0;cs.due=Date.now();}}
      save();res.textContent="";
      res.append(el("p",{style:"margin-top:12px"},el("span",{class:"pill "+(v.verdict==="solid"?"ok":v.verdict==="partial"?"warn":"bad"),text:v.verdict==="solid"?"Solid":v.verdict==="partial"?"Partly there":"Not yet"})));
      if(right.length)res.append(el("p",{class:"small"},el("b",{text:"You have: "}),right.join("; ")));
      gaps.forEach(g=>res.append(el("div",{class:"gap",text:g})));
      if(v.fix)res.append(el("p",{style:"margin-top:10px;max-width:68ch",text:String(v.fix)}));
      res.append(el("div",{class:"note",text:gaps.length?"These gaps are saved. This topic stays on your re-teach list until they close.":"Nothing left open on this topic."}));
    }catch(e){res.textContent=e&&e.code==="invalid_json"?"The instructor's reply was garbled. Try again.":aiErr(e);}
    go.disabled=false;};
}
function chatPanel(host,key,c){
  const turns=(state.chats[key]||[]).slice();const log=el("div",{class:"chat"});
  const draw=()=>{log.textContent="";turns.forEach(t=>log.append(el("div",{class:"msg "+(t.role==="user"?"me":"it"),text:t.content})));};draw();
  const ta=el("textarea",{id:"chat-"+key,placeholder:c?"Ask anything about "+c.t.toLowerCase()+"…":"Ask a question, or say what is confusing you…"});
  const send=el("button",{class:"btn sm",text:"Ask"});const note=el("div",{class:"note"});
  host.append(el("div",{class:"ai"},el("div",{class:"eyebrow",text:c?"Ask the instructor about this topic":"Office hours"}),log,ta,el("div",{class:"actions",style:"margin-top:10px"},send),note));
  const ask=async()=>{const text=ta.value.trim();if(!text)return;const s=await getSample();
    if(!s){note.textContent="The live instructor works when this page is open inside Claude.";return;}
    ta.value="";send.disabled=true;turns.push({role:"user",content:text});draw();
    const bubble=el("div",{class:"msg it",text:"Thinking…"});log.append(bubble);
    if(c){const cs=st(c.id);cs.asks=(cs.asks||0)+1;}
    try{const lead=RULES+"\n\n"+studentBrief()+(c?"\n\nThe student is in the lesson on this topic:\n"+conceptRef(c):"\n\nThis is open office hours. Use the student record to connect answers to topics they are weak on when relevant. If they ask what to study, point them to their weakest topics.")+"\n\nAnswer the student's messages that follow.";
      const r=await s([{role:"user",content:lead}].concat(turns.slice(-10)),{cache:false,onText:({text})=>{bubble.textContent=text;}});
      turns.push({role:"assistant",content:r.text});
      state.chats[key]=turns.slice(c?-4:-12).map(t=>({role:t.role,content:t.content.slice(0,c?900:1600)}));
      const keys=Object.keys(state.chats).filter(k=>k!=="office");if(keys.length>20)delete state.chats[keys[0]];
      save();draw();
    }catch(e){turns.pop();bubble.textContent=aiErr(e);ta.value=text;}
    send.disabled=false;};
  send.onclick=ask;ta.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey))ask();});
}

/* ---------- one concept at the board ---------- */
function acsOf(id){return (GS.acs&&GS.acs[id])||[];}
const FIGT=GS.figTitles||{};
function figView(nums,tall,mem){mem=mem||{};const wrap=el("div",{class:"figs"});let cur=mem.cur!=null?mem.cur:nums[0],z=mem.z||0;const img=el("img",{alt:""}),box=el("div",{class:"figbox"+(tall?" tall":"")},img),cap=el("div",{class:"cap"});
  box.addEventListener("scroll",()=>{mem.x=box.scrollLeft;mem.y=box.scrollTop;});img.addEventListener("load",()=>{box.scrollLeft=mem.x||0;box.scrollTop=mem.y||0;});
  const show=()=>{img.src="figs/"+(cur===0?"legend-1":"fig-"+cur)+".jpg";img.alt=cur===0?"Sectional chart legend":"FAA Figure "+cur;img.style.width=z===0?"100%":(z*100+100)+"%";mem.cur=cur;mem.z=z;cap.textContent=(cur===0?"Legend 1. Sectional Aeronautical Chart":"Figure "+cur+". "+(FIGT[cur]||""))+" (FAA-CT-8080-2H). Zoom in and scroll to read small print.";};
  const bar=el("div",{class:"row",style:"gap:6px;margin:0 0 6px;flex-wrap:wrap"});
  if(nums.length>1)nums.forEach(n=>bar.append(el("button",{class:"btn quiet sm",text:n===0?"Legend":"Figure "+n,onclick:()=>{cur=n;z=0;mem.x=mem.y=0;show();}})));
  bar.append(el("button",{class:"btn quiet sm",text:"Fit",onclick:()=>{z=0;show();}}),el("button",{class:"btn quiet sm",text:"Zoom in",onclick:()=>{z=Math.min(4,z+1);show();}}),el("button",{class:"btn quiet sm",text:"Zoom out",onclick:()=>{z=Math.max(0,z-1);show();}}));
  wrap.append(bar,box,cap);show();return wrap;}
function visual(c){if(!c.v||!GS.vis||!GS.vis[c.v])return null;const d=el("div",{class:"vis"});try{GS.vis[c.v].draw(d);}catch(e){return null;}return d;}
function qUI(q,onPick){const opts=shuffle([{t:q[1],ok:true},{t:q[2]},{t:q[3]}]);
  const box=el("div",{class:"q"},el("div",{class:"stem",text:q[0]}));const list=el("div",{class:"opts"});
  opts.forEach((o,i)=>{const b=el("button",{class:"opt"},el("span",{class:"k",text:"ABC"[i]}),el("span",{text:o.t}));
    b.onclick=()=>{[...list.children].forEach((x,j)=>{x.disabled=true;if(opts[j].ok)x.classList.add("right");});if(!o.ok)b.classList.add("wrong");
      box.append(el("div",{class:"fb "+(o.ok?"ok":"bad")},el("b",{text:o.ok?"Correct. ":"Not quite. "}),q[4]));
      onPick(!!o.ok,{q:q[0],chose:o.t,right:q[1]});};list.append(b);});
  box.append(list);return box;}
const keyHtml=c=>c.key?"<ul>"+c.key.map(k=>"<li>"+k+"</li>").join("")+"</ul>":"";
const ytSearch=t=>"https://www.youtube.com/results?search_query="+encodeURIComponent(t);
function resources(c){const box=el("div",{class:"res"});
  const fl=GS.sim&&GS.sim.forTopic?GS.sim.forTopic(c.id):[];if(fl.length){box.append(el("h3",{text:"Fly it"}));const ul=el("ul");fl.forEach(l=>ul.append(el("li",null,el("a",{href:"#sim",text:l.title,onclick:e=>{e.preventDefault();GS.sim.fly(l);}}),el("span",{class:"muted small",text:"  "+l.where}))));box.append(ul);}
  if(window.FDEMO){const b=FDEMO.topicBlock(c.id);if(b)box.append(...b.childNodes);}
  if(GS.radioLab&&GS.radioLab.forTopic(c.id)){box.append(el("h3",{text:"Practice out loud"}),el("p",null,el("a",{href:"#radio",text:"Radio Lab"}),el("span",{class:"muted small",text:"  phonetics, readbacks, building calls and copying the ATIS, with your voice"})));}
  if(c.vid&&c.vid.length){box.append(el("h3",{text:"Watch"}));const ul=el("ul");c.vid.forEach(v=>ul.append(el("li",null,el("a",{href:v[1],target:"_blank",rel:"noopener",text:v[0]}),v[2]?el("span",{class:"muted small",text:"  "+v[2]}):null)));box.append(ul);}
  if(c.find)box.append(el("p",{class:"small"},el("a",{href:ytSearch(c.find),target:"_blank",rel:"noopener",text:"Search YouTube for more: "+c.find})));
  if(c.src&&c.src.length){box.append(el("h3",{text:"Read the source"}));const ul=el("ul");c.src.forEach(v=>ul.append(el("li",null,v[1]?el("a",{href:v[1],target:"_blank",rel:"noopener",text:v[0]}):v[0])));box.append(ul);}
  if(box.children.length)box.append(el("p",{class:"small muted",text:"Videos are from independent channels and open on YouTube. They are listed as extra viewing and have not been checked line by line against this lesson. Where a video and the FAA handbook disagree, the handbook wins."}));
  return box.children.length?box:null;}
function runConcept(c,mode,host,done){
  const s=st(c.id),deep=!!c.s;host.textContent="";
  const head=el("div",null,el("div",{class:"thead"},el("div",{class:"eyebrow",style:"margin:0",text:"Unit "+c.unit.n+", "+c.lesson.title})),el("h2",{class:"topic",text:c.t}),acsOf(c.id).length?el("details",{class:"acs"},el("summary",{text:"ACS "+acsOf(c.id).join("  ")}),el("ul",null,acsOf(c.id).map(k=>el("li",null,el("b",{class:"mono",text:k})," ",(GS.acsText||{})[k]||"")))):null);
  const body=el("div"),tools=el("div");host.append(head,body,tools);
  const k0=(s.r+s.w)%c.q.length,k1=(k0+1)%c.q.length,mainHtml=c.x||keyHtml(c);
  const top=()=>{window.scrollTo({top:0});};
  const markSeen=()=>{if(!s.seen){s.seen=Date.now();s.due=Date.now();save();}};
  const noteGap=g=>{s.gaps=[g].concat((s.gaps||[]).filter(x=>x!==g)).slice(0,3);save();};
  const toolRow=()=>el("div",{class:"tools"},el("div",{class:"lbl",text:"Not landing? Ask the instructor"}),el("div",{class:"actions"},
    el("button",{class:"btn quiet sm",text:"Instructor: explain it differently",onclick:e=>{e.target.disabled=true;aiExplain(c,tools).then(()=>e.target.disabled=false);}}),
    el("button",{class:"btn quiet sm",text:"Teach it back",onclick:e=>{e.target.disabled=true;teachBack(c,tools);}}),
    el("button",{class:"btn quiet sm",text:"Ask a question",onclick:e=>{e.target.disabled=true;chatPanel(tools,c.id,c);}})));
  const second=html=>el("div",{class:"again"},el("h3",{text:"Another way to see it"}),el("div",{class:"teach",html:html}));
  /* ----- full depth lesson: paged sections, worked examples, mistakes, summary ----- */
  const pages=[];
  if(deep){
    c.s.forEach(sec=>pages.push({t:sec.h,render:(box,next)=>{box.append(el("div",{class:"teach",html:sec.x}));
      if(sec.v&&GS.vis[sec.v]){const d=el("div",{class:"vis"});try{GS.vis[sec.v].draw(d);box.append(d);}catch(e){}}
      if(sec.x3)box.append(el("div",{class:"teach",html:sec.x3}));
      if(sec.ck){next.disabled=true;box.append(el("div",{class:"quick"},el("div",{class:"eyebrow",text:"Quick check before you move on"}),qUI(sec.ck,ok=>{next.disabled=false;if(!ok)noteGap("Missed the quick check on: "+sec.h);})));}}}));
    if(c.ex&&c.ex.length)pages.push({t:"Worked examples",render:box=>{c.ex.forEach((x,i)=>{const sol=el("div",{hidden:true},el("ol",null,x.steps.map(t=>el("li",{html:t}))),el("p",null,el("b",{text:"Answer: "}),el("span",{html:x.a})));
      const btn=el("button",{class:"btn quiet sm",text:"Show the working",onclick:()=>{sol.hidden=false;btn.remove();}});
      box.append(el("div",{class:"ex"},el("div",{class:"eyebrow",text:"Example "+(i+1)}),el("div",{class:"teach",html:x.p}),el("p",{class:"small muted",text:"Work it on paper first, then compare."}),btn,sol));});}});
    if(c.mis&&c.mis.length)pages.push({t:"Common mistakes",render:box=>{c.mis.forEach(m=>box.append(el("div",{class:"myth"},el("p",null,el("span",{class:"pill bad",text:"Mistake"})," ",m[0]),el("p",{style:"margin:0"},el("span",{class:"pill ok",text:"Correct"})," ",m[1]))));}});
    pages.push({t:"Summary and resources",render:box=>{box.append(el("h3",{text:"Key points"}),el("div",{class:"teach",html:keyHtml(c)}),c.m?el("div",{class:"hook",text:c.m}):null,resources(c));}});
  }
  const tell=i=>{if(host._parts)host._parts(pages.map(p=>p.t),i,page);};
  function page(i){body.textContent="";tools.textContent="";markSeen();const P=pages[i];tell(i);
    body.append(el("h3",{class:"part",text:P.t}));
    const box=el("div"),next=el("button",{class:"btn",text:i<pages.length-1?"Next: "+pages[i+1].t:"Check my understanding"});
    next.onclick=()=>{i<pages.length-1?page(i+1):quiz(Math.min(3,c.q.length));};
    P.render(box,next);
    body.append(box,toolRow(),el("div",{class:"pager"},el("div",{class:"steps","aria-hidden":"true"},pages.map((_,k)=>el("i",{class:k<i?"d":k===i?"c":""}))),el("span",{class:"pg",text:"Part "+(i+1)+" of "+pages.length}),
      el("div",{class:"row"},i>0?el("button",{class:"btn quiet",text:"Back",onclick:()=>page(i-1)}):null,next,el("kbd",{text:"Enter"}))));top();}
  function quiz(n){body.textContent="";tools.textContent="";let j=0,misses=0,lastMiss=null;if(deep)tell(pages.length);
    const one=()=>{body.textContent="";body.append(el("div",{class:"partbar",text:"Check your understanding, question "+(j+1)+" of "+n}));
      body.append(qUI(c.q[(k0+j)%c.q.length],(ok,miss)=>{if(!ok){misses++;lastMiss=miss;}j++;
        body.append(el("div",{class:"actions"},el("button",{class:"btn",text:j<n?"Next question":"See how I did",onclick:()=>{j<n?one():finish();}})));}));top();};
    const finish=()=>{body.textContent="";
      if(misses===0){grade(c.id,"first");s.gaps=(s.gaps||[]).filter(g=>g.indexOf("Missed the quick check")!==0);save();
        body.append(el("div",{class:"fb ok"},el("b",{text:n+" of "+n+". "}),"Clean."),el("p",{style:"margin:16px 0 0;font-weight:600",text:"How solid does this feel?"}),el("div",{class:"conf"},
          el("button",{class:"btn",text:"Got it",onclick:()=>{confidence(c.id,3);done("done");}}),
          el("button",{class:"btn quiet",text:"Still shaky",onclick:()=>{confidence(c.id,2);after("shaky");}}),
          el("button",{class:"btn quiet",text:"Honestly lost",onclick:()=>{confidence(c.id,1);after("lost");}})));}
      else{if(misses===1&&n>=3)grade(c.id,"second");else grade(c.id,"wrong",lastMiss);if(lastMiss){s.miss=lastMiss;save();}
        body.append(el("div",{class:"fb bad"},el("b",{text:(n-misses)+" of "+n+". "}),"Not there yet."));after("missed");}};
    one();}
  function teach(){if(deep)return page(0);body.textContent="";const v=visual(c);
    body.append(el("div",{class:"teach",html:c.x}),v,c.m?el("div",{class:"hook",text:c.m}):null);
    const alt=el("button",{class:"btn quiet",text:"Explain it another way",onclick:()=>{alt.remove();row.before(second(c.x2));}});
    const row=el("div",{class:"actions"},el("button",{class:"btn",text:"Check my understanding",onclick:()=>ask(k0,false)}),alt);
    body.append(row,toolRow());markSeen();}
  function ask(k,isSecond){body.textContent="";tools.textContent="";
    body.append(qUI(c.q[k],(ok,miss)=>{
      if(ok){grade(c.id,isSecond?"second":"first");
        body.append(el("p",{style:"margin:16px 0 0;font-weight:600",text:"How solid does this feel?"}),el("div",{class:"conf"},
          el("button",{class:"btn",text:"Got it",onclick:()=>{confidence(c.id,3);done(isSecond?"back":"done");}}),
          el("button",{class:"btn quiet",text:"Still shaky",onclick:()=>{confidence(c.id,2);after("shaky");}}),
          el("button",{class:"btn quiet",text:"Honestly lost",onclick:()=>{confidence(c.id,1);after("lost");}})));
      }else{grade(c.id,"wrong",miss);
        if(!isSecond&&c.q.length>1){body.append(second(c.x2),visual(c),c.m?el("div",{class:"hook",text:c.m}):null,
          el("div",{class:"actions"},el("button",{class:"btn",text:"Try a second question",onclick:()=>ask(k1,true)})),toolRow());}
        else after("missed");}
    }));}
  function after(kind){body.append(el("div",{class:"again"},el("h3",{text:kind==="shaky"?"Noted. This comes back tomorrow.":"This goes on your re-teach list."}),
      el("div",{class:"teach",html:(kind==="missed"&&!deep?mainHtml:c.x2)}),deep?el("div",{class:"teach",html:"<p><b>Key points</b></p>"+keyHtml(c)}):null,c.m?el("p",{style:"margin:8px 0 0"},el("b",{text:"Remember: "}),c.m):null,
      el("p",{class:"small",style:"margin:10px 0 0",text:"You will see it again until you answer it cold. If the written explanations are not landing, have the instructor try a new angle or teach it back below."})),
      toolRow(),el("div",{class:"actions"},deep?el("button",{class:"btn quiet",text:"Reopen the full lesson",onclick:()=>page(0)}):null,el("button",{class:"btn",text:"Move on",onclick:()=>done("back")})));}
  if(mode==="review"){if(deep)quiz(Math.min(2,c.q.length));else ask(k0,false);body.prepend(el("p",{class:"muted small",text:whyWeak(c.id)+". Answer from memory first. The explanation follows if you need it."}));}
  else teach();
}

/* ---------- sessions (a lesson, or a re-teach run) ---------- */
function session(cfg){inSession=true;let i=cfg.start||0;const res={};main.textContent="";main.classList.add("wide");
  const dots=el("div",{class:"dots","aria-hidden":"true"}),board=el("div",{class:"board"}),outline=el("aside",{class:"outline","aria-label":"Lesson outline"});let parts=null;
  const stOf=(id,j)=>j<i?((res[id]||(mastery(id)>0?"done":"back"))==="done"?"d":"b"):j===i?"c":"";
  const drawOutline=()=>{outline.textContent="";
    cfg.ids.forEach((id,j)=>{outline.append(el("div",{class:"ot "+stOf(id,j),text:C[id].t}));
      if(j===i&&parts){parts.t.forEach((t,k)=>outline.append(el("button",{class:"op"+(k===parts.i?" c":""),text:t,onclick:()=>parts.go(k)})));
        outline.append(el("div",{class:"op"+(parts.i>=parts.t.length?" c":""),text:"Check your understanding"}));}});
    const cur=outline.querySelector(".ot.c");if(cur&&cur.offsetTop>outline.clientHeight-80)outline.scrollTop=cur.offsetTop-60;};
  board._parts=(t,k,go)=>{parts={t,i:k,go};drawOutline();};
  main.append(el("div",{class:"shead"},el("div",null,el("div",{class:"eyebrow",style:"margin:0 0 2px",text:cfg.eyebrow.replace(" · ",", ")}),el("h1",{text:cfg.title})),
    el("button",{class:"btn quiet sm",text:"Leave session",onclick:()=>{inSession=false;location.hash=cfg.back;route();}})),dots,el("div",{class:"lessonwrap"},outline,board));
  const step=()=>{dots.textContent="";cfg.ids.forEach((id,j)=>dots.append(el("i",{class:{d:"done",b:"back",c:"now","":""}[stOf(id,j)]})));parts=null;drawOutline();
    if(i>=cfg.ids.length)return finish();
    runConcept(C[cfg.ids[i]],cfg.mode,board,r=>{res[cfg.ids[i]]=r;i++;step();window.scrollTo({top:0});main.focus({preventScroll:true});});};
  const finish=()=>{inSession=false;if(cfg.lesson){state.lessons[cfg.lesson.id]=Date.now();state.pos=cfg.lesson.id;save();}
    const solid=cfg.ids.filter(id=>res[id]==="done"||(!res[id]&&!isWeak(id))),back=cfg.ids.filter(id=>!solid.includes(id));board.textContent="";board._parts=null;
    board.append(el("h2",{text:back.length?"Session done. "+back.length+" topic"+(back.length>1?"s":"")+" coming back.":"Session done. Clean run."}),
      el("p",{class:"muted",text:solid.length+" solid, "+back.length+" queued for re-teaching."}));
    if(back.length){const w=el("div",{class:"weak"});back.forEach(id=>w.append(el("button",{onclick:()=>session({eyebrow:"Re-teach",title:C[id].t,ids:[id],mode:"review",back:"#home"})},el("span",null,C[id].t,el("span",{class:"why",text:whyWeak(id)})),el("span",{class:"pill mag",text:"Re-teach now"}))));board.append(w);}
    const nl=nextLesson();board.append(el("div",{class:"actions"},
      back.length?el("button",{class:"btn mag",text:"Re-teach these now",onclick:()=>session({eyebrow:"Re-teach",title:"Closing the gaps",ids:back,mode:"review",back:"#home"})}):null,
      nl?el("button",{class:"btn"+(back.length?" ghost":""),text:"Next lesson: "+nl.title,onclick:()=>startLesson(nl)}):null,
      el("button",{class:"btn quiet",text:"Back to flight plan",onclick:()=>{location.hash="#home";route();}})));};
  step();window.scrollTo({top:0});}
function startLesson(l){const first=l.c.findIndex(c=>!seen(c.id));session({start:first>0?first:0,eyebrow:"Unit "+l.unit.n+" · "+l.unit.title,title:l.title,ids:l.c.map(c=>c.id),mode:"learn",lesson:l,back:"#course"});}
function startReteach(n){const ids=reteachQueue().slice(0,n||8);if(ids.length)session({eyebrow:"Re-teach",title:"Closing the gaps",ids,mode:"review",back:"#home"});}

/* ---------- pages ---------- */
let openUnit=null;
function unitDone(u){return u.lessons.every(l=>state.lessons[l.id]);}
function pageHome(){const q=reteachQueue(),nl=nextLesson(),seenN=ORDER.filter(seen).length,solid=ORDER.filter(id=>mastery(id)>=1).length,last=state.exams[state.exams.length-1];
  const days=state.testDate?Math.ceil((new Date(state.testDate+"T12:00:00")-Date.now())/DAY):null,doneU=GS.units.filter(unitDone).length,N=GS.units.length;
  main.append(el("h1",{text:!nl?"All "+N+" legs flown":seenN?"Leg "+nl.unit.n+" of "+N+": "+nl.unit.title:"Your flight plan: "+N+" legs to the knowledge test"}),
    el("p",{class:"lede",text:seenN?"You have finished "+doneU+" unit"+(doneU===1?"":"s")+" and own "+solid+" of "+ORDER.length+" topics."+(q.length?" "+q.length+" topic"+(q.length>1?"s are":" is")+" due for re-teaching.":"")+(days!=null&&days>=0?" "+days+" days to your test.":""):"Each leg is a unit, taught one topic at a time. Anything you miss comes back until you can answer it cold."}));
  const stack=el("div",{class:"stack"});main.append(stack);
  if(nl){const li=nl.unit.lessons.indexOf(nl)+1;stack.append(el("div",{class:"go"},el("div",null,el("b",{text:(seenN?"Continue: ":"Start here: ")+nl.title}),el("span",{class:"d",text:"Unit "+nl.unit.n+", lesson "+li+" of "+nl.unit.lessons.length+". "+nl.c.length+" topics, starting with "+nl.c[0].t.toLowerCase()+"."})),
    el("div",{class:"row"},q.length?el("button",{class:"btn onink",text:"Re-teach "+Math.min(8,q.length)+" first",onclick:()=>startReteach(8)}):null,el("button",{class:"btn mag",text:seenN?"Continue the course":"Start lesson 1",onclick:()=>startLesson(nl)}))));}
  else stack.append(el("div",{class:"go"},el("div",null,el("b",{text:"Every lesson is complete."}),el("span",{class:"d",text:"Keep the re-teach queue empty and take full practice tests until you score in the high 80s consistently."})),
    el("div",{class:"row"},q.length?el("button",{class:"btn onink",text:"Re-teach "+Math.min(8,q.length),onclick:()=>startReteach(8)}):null,el("a",{class:"btn mag",href:"#exam",text:"Take a practice test"}))));
  const log=el("div",{class:"log"},el("div",{class:"hd"},el("span"),el("span",{text:"Checkpoint"}),el("span",{text:"Topics"}),el("span",{text:"Questions"}),el("span",{text:"Mastery"})));
  GS.units.forEach(u=>{const ids=[].concat(...u.lessons.map(l=>l.c.map(c=>c.id))),sn=ids.filter(seen).length,v=unitScore(u),now=nl&&nl.unit===u,cls=now?"now":unitDone(u)?"done":sn?"part todo":"todo";
    log.append(el("button",{class:"leg "+cls,onclick:()=>{openUnit=u.id;location.hash="#course";},"aria-label":"Unit "+u.n+", "+u.title},el("span",{class:"wp"},el("i")),el("span",null,el("b",{text:u.title})),
      el("span",{class:"num",text:sn+" / "+ids.length}),el("span",{class:"num",text:ids.reduce((a,id)=>a+C[id].q.length,0)}),
      el("span",{class:"st"},sn?el("span",{class:"bar"+(now?" mag":unitDone(u)?" ok":"")},el("i",{style:"width:"+pct(v)+"%"})):null,now?"You are here":sn?pct(v)+"%":"Not started")));});
  stack.append(log);
  stack.append(el("div",{class:"strip"},el("div",null,el("b",{text:pct(overall())+"%"}),el("span",{text:"course mastery"})),el("div",null,el("b",{text:solid+" / "+ORDER.length}),el("span",{text:"topics you own"})),
    el("div",null,el("b",{text:last?last.pct+"%":"none"}),el("span",{text:last?"last practice test, 70 passes":"practice tests taken"})),days!=null?el("div",null,el("b",{text:days>=0?days:"past"}),el("span",{text:"days to your test"})):null));
  if(q.length){const w=el("div",{class:"weak"});q.slice(0,8).forEach(id=>w.append(el("button",{onclick:()=>session({eyebrow:"Re-teach",title:C[id].t,ids:[id],mode:"review",back:"#home"})},
      el("span",null,C[id].t,el("span",{class:"why",text:whyWeak(id)})),el("span",{class:"pill mag",text:"Unit "+C[id].unit.n}))));
    stack.append(el("div",{class:"card"},el("h3",{text:"What you are not clear on yet",style:"margin-bottom:6px"}),w,q.length>8?el("p",{class:"small muted",style:"margin:8px 0 0",text:"Plus "+(q.length-8)+" more in the queue."}):null));}
  const cov=el("div",null,el("p",{class:"small muted",style:"margin:0 0 10px",text:"The 13 aeronautical knowledge areas required for a private pilot by 14 CFR 61.105(b). Bars show how much of each you have mastered."}));
  Object.keys(AREAS).forEach(a=>{const v=areaScore(+a);cov.append(el("div",{class:"area"},el("span",null,el("span",{class:"mono muted",text:"("+a+") "}),AREAS[a]),el("div",{class:"bar"+(v>=.8?" ok":"")},el("i",{style:"width:"+pct(v)+"%"})),el("span",{class:"num",text:pct(v)+"%"})));});
  stack.append(el("details",{class:"fold"},el("summary",{text:"Coverage of the FAA knowledge areas"}),cov));
  const date=el("input",{type:"date",id:"testDate",value:state.testDate||"",style:"max-width:200px"});date.onchange=()=>{state.testDate=date.value;save();route();};
  const reset=el("button",{class:"btn quiet sm",text:"Reset all progress"});reset.onclick=()=>{if(reset.dataset.arm){state=blank();save();route();}else{reset.dataset.arm=1;reset.textContent="Click again to erase everything";}};
  stack.append(el("details",{class:"fold",open:!state.testDate&&!seenN?null:null},el("summary",{text:"Test date and settings"}),el("div",null,el("div",{class:"row"},el("label",{for:"testDate",text:"Knowledge test date"}),date,reset),
    el("p",{class:"small muted",style:"margin:12px 0 0",text:"This course teaches the knowledge. To sit for the test you still need an endorsement from an authorized instructor or a completion certificate from a home study course (14 CFR 61.35 and 61.105)."}))));
}
function pageCourse(){main.append(el("h1",{text:"Course"}),el("p",{class:"lede",text:GS.units.length+" units, "+LESSONS.length+" lessons, "+ORDER.length+" topics. Open any lesson; it resumes at the first topic you have not seen."}));
  const stack=el("div",{class:"stack"});main.append(stack);const cur=nextLesson();
  GS.units.forEach(u=>{const v=unitScore(u);const d=el("details",{class:"unit",open:openUnit?openUnit===u.id:(cur&&cur.unit===u)},
    el("summary",null,el("span",{class:"un",text:String(u.n).padStart(2,"0")}),el("span",null,el("h3",{text:u.title}),el("span",{class:"small muted",text:u.blurb})),el("div",{class:"bar"+(v>=.8?" ok":"")},el("i",{style:"width:"+pct(v)+"%"}))));
    u.lessons.forEach(l=>{const weak=l.c.filter(c=>isWeak(c.id)).length,doneL=state.lessons[l.id];
      d.append(el("button",{class:"lesson",onclick:()=>startLesson(l)},el("span",null,el("b",{text:l.title,style:"font-weight:600"}),el("span",{class:"small muted",style:"display:block",text:l.c.length+" topics: "+l.c.map(c=>c.t).join(", ")})),
        el("span",{class:"row",style:"gap:6px"},weak?el("span",{class:"pill mag",text:weak+" to re-teach"}):null,el("span",{class:"pill "+(doneL?(lessonScore(l)>=.75?"ok":"blue"):"plain"),text:doneL?pct(lessonScore(l))+"%":l===cur?"Up next":"Not started"}))));});
    stack.append(d);});
  if(openUnit){const o=stack.querySelector("details[open]");openUnit=null;if(o)setTimeout(()=>o.scrollIntoView({block:"start"}),0);}}
function pageReteach(){const q=reteachQueue();main.append(el("h1",{text:"Re-teach"}),el("p",{class:"lede",text:"Topics you missed, marked shaky, or that are due on the review schedule. Weakest first."}));
  if(!q.length){main.append(el("div",{class:"card"},el("h2",{text:"Nothing in the queue."}),el("p",{class:"muted",style:"margin-top:6px",text:ORDER.some(seen)?"Topics return here on a schedule (1, 3, 7, 16, then 35 days) and whenever you miss a question, mark something shaky, or leave a gap in a teach back.":"Start the course. Anything you miss or mark as shaky lands here and stays until you can answer it cold."})));return;}
  main.append(el("div",{class:"go",style:"margin-bottom:16px"},el("div",null,el("b",{text:q.length+" topic"+(q.length>1?"s need":" needs")+" another pass"}),el("span",{class:"d",text:"Each one opens with a question from memory. Miss it and you get a different explanation, then another try."})),el("div",{class:"row"},el("button",{class:"btn mag",text:"Start (up to 8)",onclick:()=>startReteach(8)}),q.length>8?el("button",{class:"btn onink",text:"Do all "+q.length,onclick:()=>startReteach(q.length)}):null)));
  const w=el("div",{class:"weak"});q.forEach(id=>w.append(el("button",{onclick:()=>session({eyebrow:"Re-teach",title:C[id].t,ids:[id],mode:"review",back:"#reteach"})},el("span",null,C[id].t,el("span",{class:"why",text:whyWeak(id)})),el("span",{class:"pill "+(state.c[id].b===0?"bad":"warn"),text:"Unit "+C[id].unit.n}))));
  main.append(el("div",{class:"card"},w));}
function pageInstructor(){main.append(el("h1",{text:"Instructor"}),el("p",{class:"lede",text:"Ask anything about the course. The instructor sees your weak topics and answers with them in mind."}));
  const q=reteachQueue().slice(0,10);const mem=el("div",{class:"card",style:"margin-bottom:16px"},el("h3",{text:"What the instructor remembers about you",style:"margin-bottom:8px"}));
  if(!q.length)mem.append(el("p",{class:"muted",style:"margin:0",text:"No weak topics on record yet. As you work through lessons, every miss, shaky rating, and teach back gap is kept here and used in every answer."}));
  q.forEach(id=>{mem.append(el("div",{class:"gap"},el("b",{text:C[id].t+": ",style:"font-weight:600"}),whyWeak(id)));});
  const host=el("div");main.append(mem,host);chatPanel(host,"office",null);}
function pageReference(){main.append(el("h1",{text:"Figures and visual aids"}),el("p",{class:"lede",text:"The FAA test figures and every interactive diagram in the course, in one place."}));
  const stack=el("div",{class:"stack"});main.append(stack);
  Object.keys(GS.vis||{}).forEach(k=>{const d=el("div",{class:"vis",style:"margin:10px 0 0"});const card=el("div",{class:"card"},el("h3",{text:GS.vis[k].title}),d);try{GS.vis[k].draw(d);stack.append(card);}catch(e){}});
  if(GS.figTitles){const nums=Object.keys(GS.figTitles).map(Number).sort((a,b)=>a-b),host=el("div"),sel=el("select",{class:"sel","aria-label":"Choose a figure"},el("option",{value:"",text:"Choose a figure"}),el("option",{value:"0",text:"Legend 1. Sectional Aeronautical Chart"}),nums.map(n=>el("option",{value:String(n),text:"Figure "+n+". "+GS.figTitles[n]})));
    sel.onchange=()=>{host.textContent="";if(sel.value!=="")host.append(figView([+sel.value]));};
    stack.prepend(el("div",{class:"card"},el("h3",{text:"FAA testing supplement figures",style:"margin-bottom:6px"}),el("p",{class:"small muted",style:"margin:0 0 10px",text:"The airplane figures from FAA-CT-8080-2H, the figure book handed out at the knowledge test. Learn your way around them before test day."}),sel,host));}
  stack.append(el("div",{class:"card"},el("h3",{text:"Test day facts",style:"margin-bottom:8px"}),el("div",{class:"teach",html:"<ul><li>Private Pilot Airplane test code: <b>PAR</b>. "+EXAM.n+" scored multiple choice questions, three choices each, "+(EXAM.min/60)+" hours, "+EXAM.pass+"% to pass.</li><li>You need an FAA Tracking Number (FTN) from IACRA, government photo ID, and your instructor endorsement or home study completion certificate.</li><li>The testing center supplies the figure book (Airman Knowledge Testing Supplement). You may bring an E6B or electronic flight computer, a plotter, and a basic calculator.</li><li>Your test report lists an ACS code for every question you miss. Your instructor must review those with you before the practical test.</li><li>A passing result is good for 24 calendar months (14 CFR 61.39).</li></ul>"})));}

/* ---------- practice test ---------- */
let exam=null;const FIGN=12;
function buildExam(n,weakFirst){const per=GS.units.map(u=>shuffle([].concat(...u.lessons.map(l=>[].concat(...l.c.map(c=>c.q.map((q,qi)=>({cid:c.id,qi}))))))));
  const total=per.reduce((a,p)=>a+p.length,0);let picks=[];
  if(weakFirst){const weak=shuffle(ORDER.filter(isWeak)).map(cid=>({cid,qi:Math.floor(Math.random()*C[cid].q.length)}));picks=weak.slice(0,n);}
  per.forEach(p=>{const k=Math.round(n*p.length/total);picks=picks.concat(p.filter(x=>!picks.some(y=>y.cid===x.cid&&y.qi===x.qi)).slice(0,weakFirst?0:k));});
  let rest=shuffle([].concat(...per)).filter(x=>!picks.some(y=>y.cid===x.cid&&y.qi===x.qi));while(picks.length<n&&rest.length)picks.push(rest.pop());
  picks=shuffle(picks).slice(0,n);
  return picks.map(p=>{const q=C[p.cid].q[p.qi];return {cid:p.cid,stem:q[0],why:q[4],opts:shuffle([{t:q[1],ok:true},{t:q[2]},{t:q[3]}]),pick:-1,flag:false};});}
function figQ(f){return {cid:f.c,figs:f.f,stem:f.q,why:f.why,opts:shuffle([{t:f.a,ok:true},{t:f.x[0]},{t:f.x[1]}]),pick:-1,flag:false};}
function figPool(){return (GS.figq||[]).filter(f=>C[f.c]);}
function buildFig(n){return shuffle(figPool()).slice(0,n).map(figQ);}
function buildFaa(){return shuffle(GS.faa||[]).map(f=>({cid:f[2],acs:f[1],n:f[0],stem:f[3],why:f[7],opts:shuffle([{t:f[4],ok:true},{t:f[5]},{t:f[6]}]),pick:-1,flag:false}));}
function pageExam(){if(exam&&!exam.done)return drawExam();
  main.append(el("h1",{text:"Practice test"}),el("p",{class:"lede",text:"Four ways to test yourself. Every miss goes on your re-teach list with the ACS code behind it."}));
  const total=ORDER.reduce((a,id)=>a+C[id].q.length,0),nfp=figPool().length,nf=Math.min(FIGN,nfp);
  const trow=(t,d,meta,btns)=>el("div",{class:"trow"},el("div",null,el("h2",{text:t}),el("p",{text:d}),el("div",{class:"meta",text:meta})),el("div",{class:"row"},btns));
  main.append(el("div",{class:"tests"},
    trow("Full practice test","The same format as the FAA Private Pilot Airplane (PAR) test"+(nf?", including "+nf+" questions that use the FAA figure book.":"."),EXAM.n+" questions, "+EXAM.min+" minutes, "+EXAM.pass+"% to pass, drawn from "+(total+nfp)+" questions",
      el("button",{class:"btn mag",text:"Start the clock",onclick:()=>{exam={qs:shuffle(buildExam(EXAM.n-nf).concat(buildFig(nf))),i:0,end:Date.now()+EXAM.min*6e4,full:true};route();}})),
    trow("10 question drill","Pulls from your weak topics first, then fills in from everything else.","10 questions, untimed",
      el("button",{class:"btn",text:"Start a drill",onclick:()=>{exam={qs:buildExam(10,true),i:0,end:0,full:false};route();}})),
    nfp?trow("Figure questions","Charts, tables and graphs from the FAA testing supplement (FAA-CT-8080-2H), the figure book you get at the test. The figure stays beside each question.",nfp+" questions, untimed",
      [el("button",{class:"btn",text:"20 figure questions",onclick:()=>{exam={qs:buildFig(20),i:0,end:0,full:false,kind:"fig"};route();}}),el("button",{class:"btn quiet",text:"All "+nfp,onclick:()=>{exam={qs:buildFig(999),i:0,end:0,full:false,kind:"fig"};route();}})]):null,
    (GS.faa&&GS.faa.length)?trow("FAA sample exam","Modeled on the FAA's own published sample exam, each question tagged with its ACS code. The sample's figure questions are covered by the Figure questions set instead.",GS.faa.length+" questions, untimed",
      el("button",{class:"btn",text:"Start the FAA sample set",onclick:()=>{exam={qs:buildFaa(),i:0,end:0,full:false,kind:"faa"};route();}})):null));
  if(state.exams.length){const t=el("table",{class:"t"},el("tr",null,el("th",{text:"Date"}),el("th",{text:"Type"}),el("th",{text:"Score"}),el("th",{text:"Result"})));
    state.exams.slice().reverse().forEach(x=>t.append(el("tr",null,el("td",{text:new Date(x.ts).toLocaleDateString()}),el("td",{text:x.full?"Full test":x.kind==="faa"?"FAA sample":x.kind==="fig"?"Figures":"Drill"}),el("td",{class:"mono",text:x.right+"/"+x.n+" ("+x.pct+"%)"}),el("td",null,el("span",{class:"pill "+(x.pct>=EXAM.pass?"ok":"bad"),text:x.pct>=EXAM.pass?"Pass":"Below 70"})))));
    main.append(el("div",{class:"card scroll",style:"margin-top:16px"},el("h3",{text:"History",style:"margin-bottom:8px"}),t));}
  main.append(el("p",{class:"small muted",style:"margin-top:16px;max-width:68ch",text:"These questions are written for this course and modeled on the FAA's published sample questions. The live FAA test bank is not public, so treat a score here as a guide. The figure questions use the FAA's own supplement figures; their answers were worked from the figures for this course and are not an FAA answer key."}));}
let examTick=0;
function drawExam(){clearInterval(examTick);main.textContent="";const X=exam,q=X.qs[X.i];
  const timer=el("span",{class:"timer"});const tick=()=>{if(!X.end){timer.textContent="Untimed";timer.classList.add("un");return;}const left=Math.max(0,X.end-Date.now()),m=Math.floor(left/6e4),s=Math.floor(left%6e4/1e3);timer.textContent=m+":"+String(s).padStart(2,"0");if(left<=0){clearInterval(examTick);finishExam();}};
  tick();if(X.end)examTick=setInterval(()=>{if(!document.body.contains(timer)){clearInterval(examTick);return;}tick();},1000);
  const submit=el("button",{class:"btn sm",text:"Submit test"});const left=X.qs.filter(x=>x.pick<0).length;
  submit.onclick=()=>{if(submit.dataset.arm||!left)finishExam();else{submit.dataset.arm=1;submit.textContent=left+" unanswered. Submit anyway?";}};
  main.classList.toggle("wide",!!q.figs);
  main.append(el("div",{class:"examhead"},el("div",null,el("div",{class:"eyebrow",style:"margin:0"},(X.full?"Full practice test":X.kind==="faa"?"FAA sample exam":X.kind==="fig"?"Figure questions":"Drill")+", question "+(X.i+1)+" of "+X.qs.length,q.acs?el("span",{text:", ACS "+q.acs}):null),timer),submit));
  const list=el("div",{class:"opts"});q.opts.forEach((o,i)=>{const b=el("button",{class:"opt"+(q.pick===i?" sel":"")},el("span",{class:"k",text:"ABC"[i]}),el("span",{text:o.t}));b.onclick=()=>{q.pick=i;drawExam();};list.append(b);});
  const grid=el("div",{class:"qgrid"});X.qs.forEach((x,i)=>grid.append(el("button",{class:(x.pick>=0?"ans ":"")+(x.flag?"flag ":"")+(i===X.i?"cur":""),text:i+1,"aria-label":"Question "+(i+1),onclick:()=>{X.i=i;drawExam();}})));
  const board=el("div",{class:"board"+(q.figs?"":" solo")},el("div",{class:"q"},el("div",{class:"stem",text:q.stem}),list),
    el("div",{class:"actions"},el("button",{class:"btn quiet",text:"Previous",disabled:X.i===0,onclick:()=>{X.i--;drawExam();}}),
      el("button",{class:"btn",text:X.i===X.qs.length-1?"Review answers":"Next",onclick:()=>{X.i=Math.min(X.qs.length-1,X.i+1);drawExam();}}),
      el("button",{class:"btn quiet",text:q.flag?"Unflag":"Flag for review",onclick:()=>{q.flag=!q.flag;drawExam();}})),grid);
  if(q.figs)main.append(el("div",{class:"split"},el("div",{class:"splitfig"},figView(q.figs,true,q.mem||(q.mem={}))),board));else main.append(board);}
function finishExam(){clearInterval(examTick);const X=exam;X.done=true;const right=X.qs.filter(q=>q.pick>=0&&q.opts[q.pick].ok).length,p=Math.round(right/X.qs.length*100);
  X.qs.forEach(q=>{const ok=q.pick>=0&&q.opts[q.pick].ok,s=st(q.cid);s.seen=s.seen||Date.now();
    if(ok)s.r++;else{s.w++;s.b=s.b>=3?s.b-2:0;s.due=Date.now();s.miss={q:q.stem,chose:q.pick>=0?q.opts[q.pick].t:"(left blank)",right:q.opts.find(o=>o.ok).t};}});
  state.exams.push({ts:Date.now(),n:X.qs.length,right,pct:p,full:!!X.full,kind:X.kind||""});state.exams=state.exams.slice(-15);save();
  main.textContent="";main.classList.remove("wide");main.append(el("div",{class:"eyebrow",text:X.full?"Full practice test":X.kind==="faa"?"FAA sample exam":X.kind==="fig"?"Figure questions":"Drill"}),el("h1",{text:right+" of "+X.qs.length+", "+p+"%",style:"margin-bottom:8px"}),
    el("p",null,el("span",{class:"pill "+(p>=EXAM.pass?"ok":"bad"),text:p>=EXAM.pass?"Passing score":"Below the 70% pass mark"})," ",el("span",{class:"muted",text:p>=85?"Strong. Keep the re-teach queue empty.":p>=EXAM.pass?"You would pass, with little margin. Aim for the high 80s before test day.":"Every miss is now on your re-teach list."})));
  const t=el("table",{class:"t"},el("tr",null,el("th",{text:"Unit"}),el("th",{text:"Right"}),el("th",{text:"Score"})));
  GS.units.forEach(u=>{const qs=X.qs.filter(q=>C[q.cid].unit===u);if(!qs.length)return;const r=qs.filter(q=>q.pick>=0&&q.opts[q.pick].ok).length;t.append(el("tr",null,el("td",{text:u.n+". "+u.title}),el("td",{class:"mono",text:r+"/"+qs.length}),el("td",null,el("span",{class:"pill "+(r/qs.length>=.7?"ok":"bad"),text:Math.round(r/qs.length*100)+"%"}))));});
  main.append(el("div",{class:"card scroll",style:"margin:14px 0"},t));
  const missed=X.qs.filter(q=>!(q.pick>=0&&q.opts[q.pick].ok));
  if(missed.length){const card=el("div",{class:"card"},el("div",{class:"row",style:"justify-content:space-between"},el("h3",{text:"What you missed"}),el("button",{class:"btn mag sm",text:"Re-teach these topics",onclick:()=>{exam=null;session({eyebrow:"Re-teach",title:"From your practice test",ids:[...new Set(missed.map(q=>q.cid))].slice(0,12),mode:"review",back:"#exam"});}})));
    {const codes=[...new Set([].concat(...missed.map(q=>q.acs?[q.acs]:acsOf(q.cid).slice(0,1))))];if(codes.length)card.append(el("p",{class:"small",style:"margin:10px 0 0"},el("b",{text:"ACS codes to review: "}),el("span",{class:"mono",text:codes.join("  ")})));}
    missed.forEach(q=>card.append(el("div",{class:"missed"},el("div",{class:"small muted",text:C[q.cid].t+((q.acs||acsOf(q.cid)[0])?", ACS "+(q.acs||acsOf(q.cid)[0]):"")}),el("div",{style:"font-weight:600;margin:2px 0 6px",text:q.stem}),
      el("div",{class:"small"},el("span",{class:"pill bad",text:"You"})," ",q.pick>=0?q.opts[q.pick].t:"Left blank"),el("div",{class:"small",style:"margin-top:4px"},el("span",{class:"pill ok",text:"Answer"})," ",q.opts.find(o=>o.ok).t),el("div",{class:"small muted",style:"margin-top:6px",text:q.why}))));
    main.append(card);}
  main.append(el("div",{class:"actions"},el("button",{class:"btn quiet",text:"Back to practice tests",onclick:()=>{exam=null;route();}})));window.scrollTo({top:0});}

/* ---------- bridge for the flight simulator ---------- */
GS.api={state:()=>state,save,grade,C,acs:acsOf,route:()=>{location.hash="#sim";route();},
  review:id=>{if(C[id])session({eyebrow:"From the flight simulator",title:C[id].t,ids:[id],mode:seen(id)?"review":"learn",back:"#sim"});},
  ai:(host,title,input)=>aiRun(host,"Instructor: "+title,RULES+"\n\n"+studentBrief()+"\n\n"+input)};
function pageSim(){if(GS.sim&&GS.sim.page)GS.sim.page(main);else main.append(el("p",{text:"The flight simulator did not load."}));}
/* ---------- router ---------- */
function pageRadio(){if(GS.radioLab&&GS.radioLab.page)GS.radioLab.page(main);else main.append(el("p",{text:"The Radio Lab did not load."}));}
const PAGES={home:pageHome,course:pageCourse,reteach:pageReteach,exam:pageExam,instructor:pageInstructor,reference:pageReference,sim:pageSim,radio:pageRadio};
function route(){clearInterval(examTick);inSession=false;const r=(location.hash||"#home").slice(1),name=PAGES[r]?r:"home";main.textContent="";main.classList.remove("wide");
  document.querySelectorAll("nav.rail a").forEach(a=>{if(a.dataset.r===name)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  PAGES[name]();badge();}
window.addEventListener("hashchange",route);
document.querySelectorAll("nav.rail a").forEach(a=>a.addEventListener("click",()=>{if(location.hash===a.getAttribute("href"))route();}));
document.addEventListener("keydown",e=>{if(document.querySelector(".fsim"))return;if(e.metaKey||e.ctrlKey||e.altKey||e.key.length>5)return;const t=e.target,tag=t&&t.tagName;if(/^(INPUT|TEXTAREA|SELECT)$/.test(tag||""))return;
  const k=e.key.toLowerCase(),vis=x=>!x.disabled&&x.offsetParent;
  const idx=k.length===1?("123".indexOf(k)>=0?"123".indexOf(k):"abc".indexOf(k)):-1;
  if(idx>=0){const l=[...main.querySelectorAll(".opts")].filter(l=>[...l.children].some(vis)).pop();if(l&&l.children[idx]&&vis(l.children[idx])){e.preventDefault();l.children[idx].click();}return;}
  if(k==="enter"&&tag!=="BUTTON"&&tag!=="A"&&tag!=="SUMMARY"){const b=[...main.querySelectorAll(".pager .btn:not(.quiet),.board .actions .btn:not(.quiet):not(.sm),.conf .btn:not(.quiet)")].filter(vis).pop();if(b){e.preventDefault();b.click();}}});
route();initCloud();
})();
