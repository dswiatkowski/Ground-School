/* Ground School flight simulator: the Kneeboard (window.FTAB).
   An original pilot tablet for the sim: a moving map, a scratchpad for notes and clearances, checklists and a to-do
   list, the airport briefing and the GPS, in one window the pilot can dock left or right (the 3D view shrinks so
   nothing is covered), float and drag like a menu, or drop into the lap at the bottom. Key D shows or hides it.
   Everything the pilot sets or writes is saved in GS.api.state().tablet (local and cloud, like the rest of progress).
   Checklists are written in this course's own words from general normal procedures; they are not a POH. */
(function(){
"use strict";
const T={};window.FTAB=T;
const KEY="KeyD",NM=1852,FT=0.3048,COLW=40,COLH=40,PHONE=700;
const R2D=180/Math.PI;
/* ---------- saved state ---------- */
const DEF=()=>({v:1,open:false,mode:null,dockW:380,fl:null,lapH:300,col:false,tab:"map",alpha:1,theme:"auto",
  map:{north:true,span:40000},notes:{page:0,pages:[{tpl:null,text:"",strokes:[]}]},todo:[],checks:{},phase:{}});
let local=null;
function store(){const a=window.GS&&GS.api;let s;
  if(a&&a.state){const S=a.state();if(!S.tablet||typeof S.tablet!=="object")S.tablet=DEF();s=S.tablet;}
  else{if(!local){try{local=JSON.parse(localStorage.getItem("gs-tablet")||"null");}catch(e){}local=local||DEF();}s=local;}
  const d=DEF();for(const k in d)if(s[k]==null)s[k]=d[k];
  if(!s.map||typeof s.map!=="object")s.map=d.map;if(!s.notes||!Array.isArray(s.notes.pages)||!s.notes.pages.length)s.notes=d.notes;
  if(!Array.isArray(s.todo))s.todo=[];return s;}
let saveT=0;
function save(now){clearTimeout(saveT);const go=()=>{const a=window.GS&&GS.api;if(a&&a.save)a.save();else try{localStorage.setItem("gs-tablet",JSON.stringify(local));}catch(e){}};if(now)go();else saveT=setTimeout(go,400);}
T.state=store;
/* ---------- small helpers ---------- */
function h(tag,a,...kids){const e=document.createElement(tag);if(a)for(const k in a){const v=a[k];if(v==null)continue;if(k==="text")e.textContent=v;else if(k==="html")e.innerHTML=v;else if(k.slice(0,2)==="on")e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);}
  kids.flat().forEach(c=>{if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));});return e;}
const svg=p=>{const s=h("span",{class:"ft-ico","aria-hidden":"true"});s.innerHTML='<svg viewBox="0 0 20 16" width="20" height="16">'+p+"</svg>";return s;};
const FR='<rect x="1.5" y="1.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/>';
const ICON={left:FR+'<rect x="3" y="3" width="5" height="10" fill="currentColor"/>',right:FR+'<rect x="12" y="3" width="5" height="10" fill="currentColor"/>',
  float:FR+'<rect x="6" y="5" width="9" height="6" rx="1" fill="currentColor"/>',lap:FR+'<rect x="3" y="10" width="14" height="3" fill="currentColor"/>',
  theme:'<circle cx="10" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 2a6 6 0 0 1 0 12z" fill="currentColor"/>'};
const pad3=n=>String(Math.round((n%360+360)%360)).padStart(3,"0");
const fmt=n=>Math.round(n).toLocaleString("en-US");
const sim=()=>window.GS&&GS.sim&&GS.sim._sim&&GS.sim._sim();
const dbg=()=>window.GS&&GS.sim&&GS.sim._dbg?GS.sim._dbg():{};
const isPhone=()=>window.innerWidth<PHONE;
function effMode(){const s=store();if(isPhone())return "sheet";return s.mode||(window.innerWidth>=1000?"right":"lap");}
function isDark(){const s=store();if(s.theme==="dark")return true;if(s.theme==="light")return false;const t=document.documentElement.getAttribute("data-theme");if(t)return t==="dark";return !!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);}
/* ---------- CSS ---------- */
const CSS=`
.fsim{grid-template-columns:minmax(0,1fr)}
.fsim .view canvas[hidden]{display:none}
.fsim.ftab-dock .fs-tools{max-width:55%}.fsim.ftab-dock .fs-coach{max-width:min(430px,42%)}
.fsim .ftab{position:absolute;z-index:4;display:flex;flex-direction:column;box-sizing:border-box;padding:6px;background:#0c0f12;border:1px solid #2a3037;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.45);
  --t-bg:#121a24;--t-ink:#e6edf5;--t-sub:#93a4b8;--t-line:#2a3646;--t-acc:#6fb0ff;--t-chip:#1c2735;--t-paper:#0f1620;--t-mag:#f07cc6;--t-ok:#74d39a;font:13px/1.35 var(--body,system-ui);color:var(--t-ink);touch-action:none}
.fsim .ftab.light{--t-bg:#f6f7f3;--t-ink:#16233a;--t-sub:#56637a;--t-line:#d3d9cf;--t-acc:#2459a6;--t-chip:#e6eae2;--t-paper:#fffdf6;--t-mag:#b0237d;--t-ok:#1f6f43}
.fsim .ftab[hidden]{display:none}
.fsim .ftab.mode-left,.fsim .ftab.mode-right{border-radius:0;border-top:0;border-bottom:0;box-shadow:none}
.fsim .ftab.mode-lap{border-radius:16px 16px 0 0;border-bottom:0}.fsim .ftab.mode-sheet{border-radius:16px 16px 0 0;border-bottom:0;z-index:6}
.fsim .ft-bar{display:flex;align-items:center;gap:3px;height:32px;flex:0 0 32px;padding:0 4px 4px;cursor:grab;color:#c9d4e1;touch-action:none}
.fsim .ft-bar:active{cursor:grabbing}
.fsim .ft-grip{width:14px;height:14px;flex:0 0 14px;background:radial-gradient(circle,#6b7785 1.2px,transparent 1.6px) 0 0/5px 5px;opacity:.9}
.fsim .ft-title{font:700 13px var(--display,system-ui);letter-spacing:.04em;flex:1 1 auto;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.fsim .ft-bar button{flex:0 0 auto;width:30px;height:28px;display:grid;place-items:center;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:#c9d4e1;cursor:pointer;font:700 15px system-ui}
.fsim .ft-bar button:hover{background:#1e252d}.fsim .ft-bar button.on{background:#244a7a;border-color:#3a6aa6;color:#fff}
.fsim .ft-alpha{width:64px;flex:0 1 64px;min-width:40px;accent-color:#6fb0ff;display:none}.fsim .ftab.mode-float .ft-alpha{display:block}
.fsim .ftab.mode-sheet .ft-bar .ft-m{display:none}
.fsim .ft-scr{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;background:var(--t-bg);border-radius:10px;overflow:hidden;border:1px solid #000}
.fsim .ft-tabs{display:flex;gap:2px;padding:4px 4px 0;border-bottom:1px solid var(--t-line);overflow-x:auto;flex:0 0 auto;touch-action:pan-x}
.fsim .ft-tabs button{flex:1 0 auto;background:transparent;border:0;border-bottom:3px solid transparent;color:var(--t-sub);font:600 13px var(--display,system-ui);padding:7px 8px 6px;min-height:34px;cursor:pointer}
.fsim .ft-tabs button.on{color:var(--t-ink);border-bottom-color:var(--t-acc)}
.fsim .ft-body{flex:1 1 auto;min-height:0;position:relative}
.fsim .ft-pane{position:absolute;inset:0;display:flex;flex-direction:column}.fsim .ft-pane[hidden]{display:none}
.fsim .ft-scroll{overflow:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:10px 12px;user-select:text;-webkit-user-select:text}
.fsim .ftab button.tb2{font:600 12px var(--display,system-ui);background:var(--t-chip);color:var(--t-ink);border:1px solid var(--t-line);border-radius:6px;padding:5px 9px;min-height:32px;cursor:pointer}
.fsim .ftab button.tb2.on{background:var(--t-acc);color:#fff;border-color:var(--t-acc)}
.fsim .ftab button.tb2:disabled{opacity:.45;cursor:default}
.fsim .ft-map{flex:1 1 auto;width:100%;min-height:0;display:block;touch-action:none;cursor:grab}
.fsim .ft-mapbtns{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:5px}
.fsim .ft-mapbtns button{min-width:40px}
.fsim .ft-read{flex:0 0 auto;font:12px var(--mono,monospace);padding:5px 8px;border-top:1px solid var(--t-line);color:var(--t-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fsim .ft-apcard{position:absolute;left:8px;right:8px;bottom:36px;max-height:60%;overflow:auto;touch-action:pan-y;background:var(--t-bg);border:1px solid var(--t-line);border-radius:10px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.35);user-select:text;-webkit-user-select:text}
.fsim .ft-apcard h4{margin:0 0 4px;font:700 15px var(--display,system-ui)}.fsim .ft-apcard .sub{color:var(--t-sub);font-size:12px;margin-bottom:6px}
.fsim .ft-apcard table{border-collapse:collapse;font-size:12px;margin:4px 0}.fsim .ft-apcard td{padding:2px 8px 2px 0;vertical-align:top}
.fsim .ft-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.fsim .ft-ntools{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:6px 8px;border-bottom:1px solid var(--t-line);flex:0 0 auto}
.fsim .ft-ntools .sep{width:1px;height:22px;background:var(--t-line);margin:0 2px}
.fsim .ft-ntools .pg{font:600 12px var(--mono,monospace);color:var(--t-sub);min-width:44px;text-align:center}
.fsim .ft-sw{width:24px;height:24px;border-radius:50%;border:2px solid var(--t-line);cursor:pointer;padding:0}.fsim .ft-sw.on{outline:2px solid var(--t-acc);outline-offset:1px}
.fsim .ft-pad{flex:1 1 60%;min-height:80px;position:relative;background:var(--t-paper)}
.fsim .ft-ink{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}
.fsim .ft-text{flex:0 0 auto;height:28%;min-height:60px;resize:none;border:0;border-top:1px solid var(--t-line);background:var(--t-bg);color:var(--t-ink);font:14px/1.45 var(--mono,monospace);padding:8px 10px;user-select:text;-webkit-user-select:text;touch-action:pan-y;outline:none}
.fsim .ft-text:focus{box-shadow:inset 0 0 0 2px var(--t-acc)}
.fsim .ft-h{font:700 12px var(--display,system-ui);text-transform:uppercase;letter-spacing:.06em;color:var(--t-sub);margin:12px 0 6px}
.fsim .ft-h:first-child{margin-top:0}
.fsim .ft-chips{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px}
.fsim .ft-list{list-style:none;margin:0;padding:0}
.fsim .ft-list li{display:flex;align-items:flex-start;gap:8px;padding:6px 2px;border-bottom:1px solid var(--t-line);margin:0}
.fsim .ft-list li.done span.t{color:var(--t-sub);text-decoration:line-through}
.fsim .ft-list li.cur{background:color-mix(in srgb,var(--t-acc) 16%,transparent)}
.fsim .ft-list input[type=checkbox]{width:20px;height:20px;flex:0 0 20px;margin:0;accent-color:var(--t-acc)}
.fsim .ft-list span.t{flex:1 1 auto;min-width:0}
.fsim .ft-list button{min-height:28px;padding:2px 7px}
.fsim .ft-add{display:flex;gap:6px;margin:6px 0}
.fsim .ft-add input,.fsim .ft-gps input{flex:1;min-width:0;background:var(--t-paper);color:var(--t-ink);border:1px solid var(--t-line);border-radius:6px;padding:6px 8px;font:14px var(--body,system-ui);user-select:text;-webkit-user-select:text}
.fsim .ft-note{color:var(--t-sub);font-size:12px}
.fsim .ft-gps .big{font:700 18px var(--mono,monospace)}.fsim .ft-gps .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0}
.fsim .ft-gps .grid div{background:var(--t-chip);border-radius:6px;padding:4px 6px}.fsim .ft-gps .grid b{display:block;font:600 10px var(--display,system-ui);color:var(--t-sub)}
.fsim .ft-gps .cdi{height:14px;background:var(--t-chip);border-radius:7px;position:relative;margin:4px 0 10px}.fsim .ft-gps .cdi i{position:absolute;top:0;bottom:0;width:5px;border-radius:3px;background:var(--t-mag);transform:translateX(-50%)}
.fsim .ft-gps .cdi u{position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--t-ink)}
.fsim .ftab-brief{color:var(--t-ink)}.fsim .ftab-brief h2{font-size:16px;margin:0}.fsim .ftab-brief h3{font-size:14px;margin:12px 0 4px}.fsim .ftab-brief .where{color:var(--t-sub);font-size:13px;margin:6px 0}
.fsim .ftab-brief table{font-size:12px;border-collapse:collapse}.fsim .ftab-brief td{padding:3px 6px;border-bottom:1px solid var(--t-line);vertical-align:top}
.fsim .ftab-brief .scroll{overflow-x:auto}.fsim .ftab-brief a{color:var(--t-acc)}.fsim .ftab-brief .fs-thumbs{display:flex;flex-wrap:wrap;gap:6px}
.fsim .ftab-brief .fs-thumb{width:46%}.fsim .ftab-brief .fs-thumb img{width:100%}.fsim .ftab-brief pre{white-space:pre-wrap;font-size:11px}
.fsim .ftab-brief .row{flex-wrap:wrap;gap:6px}
.fsim .ft-edge{position:absolute;z-index:2;touch-action:none}
.fsim .ftab.mode-right .ft-edge{left:-6px;top:0;bottom:0;width:12px;cursor:ew-resize}.fsim .ftab.mode-left .ft-edge{right:-6px;top:0;bottom:0;width:12px;cursor:ew-resize}
.fsim .ftab.mode-lap .ft-edge{top:-6px;left:0;right:0;height:12px;cursor:ns-resize}
.fsim .ftab.mode-float .ft-edge,.fsim .ftab.mode-sheet .ft-edge,.fsim .ftab.col .ft-edge{display:none}
.fsim .ft-edge::after{content:"";position:absolute;background:#5a6675;border-radius:3px;opacity:.7}
.fsim .ftab.mode-right .ft-edge::after,.fsim .ftab.mode-left .ft-edge::after{left:4px;top:50%;width:4px;height:44px;margin-top:-22px}
.fsim .ftab.mode-lap .ft-edge::after{top:4px;left:50%;height:4px;width:44px;margin-left:-22px}
.fsim .ft-corner{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;touch-action:none;display:none;background:linear-gradient(135deg,transparent 50%,#5a6675 50%,#5a6675 58%,transparent 58%,transparent 70%,#5a6675 70%,#5a6675 78%,transparent 78%);border-bottom-right-radius:14px}
.fsim .ftab.mode-float:not(.col) .ft-corner{display:block}
.fsim .ftab.col .ft-scr{display:none}
.fsim .ftab.col.mode-left .ft-bar,.fsim .ftab.col.mode-right .ft-bar{flex-direction:column;height:auto;flex:1 1 auto;padding:4px 0;gap:8px}
.fsim .ftab.col.mode-left .ft-title,.fsim .ftab.col.mode-right .ft-title{writing-mode:vertical-rl;flex:0 0 auto;overflow:visible}
.fsim .ftab.col.mode-left .ft-bar button:not(.ft-colb),.fsim .ftab.col.mode-right .ft-bar button:not(.ft-colb),.fsim .ftab.col .ft-alpha{display:none}
.fsim .ft-snap{position:absolute;z-index:3;background:rgba(111,176,255,.18);border:2px dashed #6fb0ff;border-radius:12px;pointer-events:none}
.fsim .fs-tools button.ft-open{border-color:#6fb0ff}
.fsim .fs-radio .rp-bar{display:flex;align-items:center;gap:6px;margin:-2px 0 4px;cursor:grab;touch-action:none;color:#9fb2c8;font:700 11px var(--display,system-ui);letter-spacing:.05em;text-transform:uppercase}
.fsim .fs-radio .rp-bar b{flex:1 1 auto}.fsim .fs-radio .rp-bar .tb{min-height:24px;padding:2px 7px;font-size:11px;text-transform:none;letter-spacing:0}
.fsim .fs-radio[hidden]{display:none}
.fsim .fs-radio.rp-compact{bottom:44px;width:auto;max-width:calc(100% - 24px);display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:5px 8px}
.fsim .fs-radio.rp-compact .rp-bar{margin:0;flex:0 0 auto}.fsim .fs-radio.rp-compact .rp-bar b{flex:0 0 auto}
.fsim .rp-compact .fs-log,.fsim .rp-compact .rp-card,.fsim .rp-compact .fs-opts,.fsim .rp-compact .rp-inp,.fsim .rp-compact .rp-flip,.fsim .rp-compact .rp-live:empty,
.fsim .rp-compact .rp-com .rp-stby:not([aria-label="Transponder code"]),.fsim .rp-compact .rp-tx:not([title^="Transmit"]),.fsim .rp-compact .rp-totab{display:none}
.fsim .rp-compact .rp-row{margin-top:0}.fsim .rp-compact .rp-ptt{min-height:30px;padding:4px 10px}
.fsim .ft-rpane{background:#0d141d;color:#e9eef5;padding:0}
.fsim .ft-rpane .fs-radio.rp-intab{position:static;width:auto;max-width:none;background:transparent;border:0;border-radius:0;padding:10px 12px}
.fsim .ft-rpane .rp-intab .rp-bar{display:none}.fsim .ft-rpane .ft-note{color:#9fb2c8;padding:0 12px 12px}
`;
function ensureCss(){if(!document.getElementById("ftab-css")){const s=h("style",{id:"ftab-css"});s.textContent=CSS;document.head.appendChild(s);}}
/* ---------- checklists, in this course's words (general normal procedures, not a POH) ---------- */
function vs(id){const t=(window.FTYPES&&FTYPES[id])||(window.FTYPES&&FTYPES.c172)||{};return t;}
function checklists(id){const t=vs(id),v=k=>t[k]?t[k]+" KIAS":"the book speed";
  if(id==="c310"||id==="dhc6"){const tw=id==="c310";return [
    ["Before start",["Documents aboard, weight and balance done","Seats, belts and doors secured","Circuit breakers in, avionics off","Fuel selectors on the mains, quantity checked","Gear handle down"+(tw?"":" (fixed gear: skip)"),"Brakes set"]],
    ["Start",tw?["Mixtures rich, props forward, throttles cracked","Master and beacon on","Prop area clear, call it","Start one engine at a time, oil pressure up","Alternators on, ammeters checked","Avionics on, ATIS copied"]:["Fuel boost pumps on","Master and beacon on","Prop area clear","Start each engine: starter, fuel on at the book Ng, watch ITT","Generators on","Avionics on, ATIS copied"]],
    ["Before takeoff",["Controls free and correct","Instruments and altimeter set","Trims set for takeoff","Engine run-up per the POH"+(tw?" (mags, props cycled, feather check)":""),"Flaps set for takeoff","Engine-out briefing: Vmc, blue line, what you will do"]],
    ["Takeoff and climb",["Lights and transponder on","Power up smoothly, gauges in the green","Rotate at "+v("vr"),"Gear up when no runway is left"+(tw?"":" (fixed)"),"Climb at "+v("vy")]],
    ["Cruise",["Power set, mixtures or condition levers set","Cowl flaps as needed"+(id==="dhc6"?" (none on this type)":""),"Fuel balance and quantity checked"]],
    ["Before landing",["Fuel selectors on the mains","Mixtures rich, props forward","Gear down, three green"+(tw?"":" (fixed)"),"Flaps as needed below "+v("vfe"),"Final at about "+v("vapp")]],
    ["After landing and shutdown",["Flaps up, lights and transponder as needed","Engines cooled, avionics off","Mixtures idle cutoff or fuel off","Mags or ignition off, master off","Control lock in, tie down"]]];}
  const rg=id==="c182rg",cs=id!=="c172",turbo=id==="t182";
  if(id!=="c172")return [
    ["Before start",["Documents aboard, preflight done","Seats, belts and doors secured","Brakes tested and set","Circuit breakers in, avionics off","Fuel selector BOTH"]],
    ["Start",["Mixture rich, prop full forward","Throttle cracked, prime as needed","Master and beacon on","Prop area clear, call it","Start, oil pressure up within the book time","Avionics on, ATIS copied"]],
    ["Before takeoff",["Controls free and correct","Instruments and altimeter set","Trim set for takeoff","Run-up per the POH: mags, prop cycled, gauges","Cowl flaps open","Flaps set for takeoff","Departure and emergency briefing"]],
    ["Takeoff and climb",["Lights and transponder on","Full power"+(turbo?", watch manifold pressure":"")+", gauges in the green","Rotate at "+v("vr"),rg?"Gear up when no runway is left":"Positive rate, flaps up as briefed","Climb at "+v("vy")+", reduce to climb power"]],
    ["Cruise",["Power set: manifold pressure then RPM","Mixture leaned per the POH","Cowl flaps closed","Fuel quantity and time checked"]],
    ["Before landing",["Fuel selector BOTH, mixture rich","Prop forward"+(cs?" when the power is back":""),rg?"Gear down, green light, check it again on final":"Cowl flaps as needed","Flaps as needed below "+v("vfe"),"Final at about "+v("vapp")]],
    ["After landing and shutdown",["Clear of the runway: flaps up, cowl flaps open","Avionics off, mixture idle cutoff","Mags off, master off, key out","Control lock in, tie down"]]];
  return [
    ["Preflight",["Documents aboard: airworthiness, registration, POH, weight and balance","Control lock off, mags off, key out","Master on: fuel gauges, flaps down, lights, then master off","Fuel sumps drained and checked, fuel caps tight","Oil level checked","Walkaround: surfaces free, hinges secure, tires and brakes","Pitot cover off, static port and vents clear","Chocks and tie-downs removed"]],
    ["Before start",["Passenger briefing done","Seats, belts and doors secured","Brakes tested and set","Circuit breakers in","Avionics and electrical loads off","Fuel selector BOTH"]],
    ["Engine start",["Mixture rich, carb heat cold","Prime as needed","Throttle cracked open","Master and beacon on","Prop area clear, call \"Clear prop\"","Key to START, release when it fires","Oil pressure up within 30 seconds","Avionics on, ATIS copied"]],
    ["Before takeoff",["Parking brake set, doors and windows locked","Controls free and correct","Instruments set: altimeter, heading indicator","Fuel selector BOTH, mixture as briefed for the field","Trim set for takeoff","Run-up per the POH: mags, carb heat, suction, gauges","Idle checked, friction set","Flaps set, lights and transponder on","Departure and emergency briefing"]],
    ["Takeoff and climb",["Carb heat cold, full throttle, check RPM and gauges","Rotate at "+v("vr"),"Climb at "+v("vy"),"Flaps up as briefed","Level off: cruise power, trim"]],
    ["Cruise",["Power set, trim","Mixture leaned","Fuel quantity and time checked","Carb heat if you see signs of ice"]],
    ["Descent and before landing",["ATIS copied, altimeter set","Fuel selector BOTH, mixture rich","Carb heat on before reducing power","Landing light on","Flaps as needed below "+v("vfe"),"Final at about "+v("vapp")]],
    ["After landing and shutdown",["Clear of the runway: flaps up, carb heat cold","Transponder and strobes as required","Avionics off","Mixture idle cutoff, mags off, master off, key out","Control lock in, tie down"]]];}
/* ---------- note templates ---------- */
const TPL={
  craft:{name:"CRAFT",rows:[["C","Clearance limit"],["R","Route"],["A","Altitude"],["F","Frequency"],["T","Transponder"]],text:"C  Clearance limit: \nR  Route: \nA  Altitude: \nF  Frequency: \nT  Transponder: \n"},
  atis:{name:"ATIS",rows:[["Info","Letter"],["Wind",""],["Vis",""],["Sky",""],["T/Td","Temp / dew"],["Alt","Altimeter"],["Rwy","Runway"]],text:"ATIS letter: \nWind: \nVisibility: \nSky: \nTemp/Dew: \nAltimeter: \nRunway: \n"},
  taxi:{name:"Taxi",rows:[["To","Taxi to"],["Via","Taxiways"],["Hold","Hold short of"],["Cross","Cleared to cross"],["Note",""]],text:"Taxi to: \nVia: \nHold short of: \nCross: \n"},
  grid:{name:"Grid",grid:true,text:""}};
/* ---------- runtime ---------- */
let ov=null,sui=null,root=null,E={},lastPad="",resizing=false,openBtn=null,insetWas=null,rafL=0;
const mv={cx:0,cz:0,follow:true,px:1,rot:0,ay:0,hits:[],t:0,ptrs:new Map(),pinch:null,drag:null};
let apSel=null,apShown=null,gpsT=0,readT=0,stepSig="",tabT=0;
T.mount=function(ovEl,uiObj){ov=ovEl;sui=uiObj;rEl=null;rP=null;ensureCss();lastPad="";build();const s=store();
  if(s.open){insetWas=GS.sim.mapInset?GS.sim.mapInset():null;if(GS.sim.mapInset)GS.sim.mapInset(false);}layout();};
T.isOpen=()=>!!(root&&root.isConnected&&store().open);
T.el=()=>root;
T.open=function(v){const s=store();v=v==null?!s.open:!!v;if(v===s.open&&root&&!root.hidden===v)return v;s.open=v;
  if(GS.sim.mapInset){if(v){insetWas=GS.sim.mapInset();GS.sim.mapInset(false);}else if(insetWas!=null)GS.sim.mapInset(insetWas);}
  layout();save();if(v)refreshTab(true);return v;};
T.setMode=function(m){const s=store();s.mode=m;s.col=false;if(!s.open)s.open=true;layout();save();refreshTab(true);};
T.setTab=function(t){const s=store();s.tab=t;showTab();save();};
T.collapse=function(v){const s=store();s.col=v==null?!s.col:!!v;layout();save();if(!s.col)refreshTab(true);};
/* ---------- build ---------- */
function build(){if(root&&root.isConnected)root.remove();
  const mb=(m,title)=>{const b=h("button",{class:"ft-m","data-m":m,title,"aria-label":title,onclick:e=>{e.stopPropagation();T.setMode(m);}});b.append(svg(ICON[m]));return b;};
  const alpha=h("input",{type:"range",class:"ft-alpha",min:"35",max:"100",value:String(Math.round(store().alpha*100)),title:"Transparency","aria-label":"Tablet transparency"});
  alpha.addEventListener("input",()=>{store().alpha=alpha.value/100;root.style.opacity=store().alpha;save();});
  const themeB=h("button",{class:"ft-th",title:"Theme: auto, light, dark","aria-label":"Theme",onclick:e=>{e.stopPropagation();const s=store();s.theme=s.theme==="auto"?"light":s.theme==="light"?"dark":"auto";themeB.title="Theme: "+s.theme;applyTheme();save();drawInk();}});themeB.append(svg(ICON.theme));
  const colB=h("button",{class:"ft-colb",title:"Collapse or expand","aria-label":"Collapse or expand",text:"−",onclick:e=>{e.stopPropagation();T.collapse();}});
  const xB=h("button",{class:"ft-x",title:"Hide (D)","aria-label":"Hide the kneeboard",text:"×",onclick:e=>{e.stopPropagation();T.open(false);}});
  const bar=h("div",{class:"ft-bar"},h("span",{class:"ft-grip"}),h("b",{class:"ft-title",text:"Kneeboard"}),alpha,mb("left","Dock left"),mb("float","Float"),mb("right","Dock right"),mb("lap","Lap"),themeB,colB,xB);
  const tabs=h("div",{class:"ft-tabs",role:"tablist"});
  const TABS=[["map","Map"],["notes","Notes"],["todo","To-do"],["airport","Airport"]].concat(window.FATC?[["radio","Radio"]]:[],window.FGPS?[["gps","GPS"]]:[]);
  const body=h("div",{class:"ft-body"});
  TABS.forEach(([k,t])=>{tabs.append(h("button",{"data-t":k,role:"tab",text:t,onclick:e=>{e.stopPropagation();T.setTab(k);}}));});
  root=h("div",{class:"ftab",role:"dialog","aria-label":"Kneeboard"},bar,h("div",{class:"ft-scr"},tabs,body),h("div",{class:"ft-edge"}),h("div",{class:"ft-corner"}));
  E={bar,tabs,body,alpha,colB,panes:{}};
  E.panes.map=buildMap();E.panes.notes=buildNotes();E.panes.todo=h("div",{class:"ft-pane ft-scroll"});E.panes.airport=h("div",{class:"ft-pane"});
  if(window.FGPS)E.panes.gps=h("div",{class:"ft-pane ft-scroll ft-gps"});
  if(window.FATC)E.panes.radio=h("div",{class:"ft-pane ft-scroll ft-rpane"},h("p",{class:"ft-note",text:"The radio lives here while this tab is open. Hold ` (or the Talk button) to talk, Enter to type a call. The Radio button in the flight tools hides or shows it."}));
  for(const k in E.panes)body.append(E.panes[k]);
  ov.append(root);
  /* keep every pointer and wheel event inside the tablet: no head-look, no cockpit clicks */
  ["pointerdown","wheel","dblclick","click","contextmenu"].forEach(t=>root.addEventListener(t,e=>{e.stopPropagation();if(t==="contextmenu")e.preventDefault();},false));
  wireBar(bar);wireEdge(root.querySelector(".ft-edge"));wireCorner(root.querySelector(".ft-corner"));
  /* the tools button in the flight screen, before Exit */
  if(sui&&sui.tools){openBtn=h("button",{text:"Kneeboard",title:"Kneeboard: map, notes, checklists (D)",onclick:e=>{e.stopPropagation();T.open();}});const ex=sui.tools.lastElementChild;sui.tools.insertBefore(openBtn,ex);}
  applyTheme();showTab();}
function applyTheme(){if(root)root.classList.toggle("light",!isDark());}
/* ---------- layout ---------- */
function clampW(w){const W=window.innerWidth;return Math.max(260,Math.min(Math.max(260,W*0.6),w||380));}
function clampLap(v){const H=window.innerHeight;return Math.max(140,Math.min(H*0.65,v||300));}
function clampF(f){const W=window.innerWidth,H=window.innerHeight;f=Object.assign({},f||{});
  f.w=Math.max(260,Math.min(W-8,f.w||380));f.h=Math.max(220,Math.min(H-8,f.h||Math.min(560,H-120)));
  if(f.x==null)f.x=W-f.w-12;if(f.y==null)f.y=58;f.x=Math.max(0,Math.min(W-f.w,f.x));f.y=Math.max(0,Math.min(H-f.h,f.y));return f;}
function layout(){if(!root||!ov)return;const s=store(),m=effMode(),W=window.innerWidth,H=window.innerHeight;
  root.className="ftab mode-"+m+(s.col?" col":"")+(isDark()?"":" light");root.hidden=!s.open;
  const st=root.style;st.left=st.right=st.top=st.bottom=st.width=st.height="";st.opacity="";
  let pl=0,pr=0,pb=0;
  if(s.open){
    if(m==="left"||m==="right"){const w=s.col?COLW:clampW(s.dockW);if(m==="left")pl=w;else pr=w;st.top="0";st.bottom="0";st.width=w+"px";st[m]="0";}
    else if(m==="lap"){const hh=s.col?COLH:clampLap(s.lapH),mw=Math.min(W,1000);pb=hh;st.left=Math.round((W-mw)/2)+"px";st.width=mw+"px";st.bottom="0";st.height=hh+"px";}
    else if(m==="sheet"){const hh=s.col?COLH:Math.round(H*0.62);st.left="0";st.right="0";st.bottom="0";st.height=hh+"px";}
    else{const f=clampF(s.fl);s.fl=f;st.left=f.x+"px";st.top=f.y+"px";st.width=f.w+"px";st.height=(s.col?COLH+12:f.h)+"px";st.opacity=String(s.alpha||1);}}
  E.colB.textContent=s.col?"+":"−";
  E.bar.querySelectorAll(".ft-m").forEach(b=>b.classList.toggle("on",b.dataset.m===m));
  if(openBtn){openBtn.classList.toggle("on",!!s.open);}
  const sig=[pl,pr,pb].join(",");
  ov.classList.toggle("ftab-dock",pl+pr>0);
  if(sig!==lastPad){lastPad=sig;ov.style.paddingLeft=pl?pl+"px":"";ov.style.paddingRight=pr?pr+"px":"";ov.style.paddingBottom=pb?pb+"px":"";
    resizing=true;try{window.dispatchEvent(new Event("resize"));}finally{resizing=false;}}
  sizeCanvases();placeRadio();}
function reqLayout(){if(rafL)return;rafL=requestAnimationFrame(()=>{rafL=0;layout();});}
T.layout=layout;
window.addEventListener("resize",()=>{if(resizing||!root||!root.isConnected)return;reqLayout();});
/* ---------- moving the window: grab bar, inner edge, corner ---------- */
function snapAt(x,y){const W=window.innerWidth,H=window.innerHeight;if(isPhone())return null;if(x<28)return "left";if(x>W-28)return "right";if(y>H-24)return "lap";return null;}
let snapEl=null;
function showSnap(m){if(!m){if(snapEl){snapEl.remove();snapEl=null;}return;}if(!snapEl){snapEl=h("div",{class:"ft-snap"});ov.append(snapEl);}
  const W=window.innerWidth,H=window.innerHeight,w=clampW(store().dockW),lh=clampLap(store().lapH),st=snapEl.style;
  st.left=(m==="right"?W-w:0)+"px";st.top=(m==="lap"?H-lh:0)+"px";st.width=(m==="lap"?W:w)+"px";st.height=(m==="lap"?lh:H)+"px";}
function wireBar(bar){let d=null;
  bar.addEventListener("pointerdown",e=>{if(e.target.closest("button,input"))return;if(e.button>0)return;const r=root.getBoundingClientRect();
    d={id:e.pointerId,x:e.clientX,y:e.clientY,r,moved:false,snap:null};try{bar.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
  bar.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const s=store();const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moved){if(Math.abs(dx)+Math.abs(dy)<6)return;d.moved=true;if(isPhone())return;
      if(effMode()!=="float"){/* pull it off the dock: float under the finger, same spot along the bar */
        const w=Math.min(clampW(s.dockW),440),hh=Math.min(window.innerHeight-80,560),fx=(d.x-d.r.left)/Math.max(1,d.r.width);
        s.fl={x:d.x-fx*w,y:d.y-16,w,h:s.fl&&s.fl.h?s.fl.h:hh};s.mode="float";s.col=false;layout();refreshTab(true);}
      d.fx=s.fl.x;d.fy=s.fl.y;}
    if(isPhone())return;
    s.fl.x=d.fx+dx;s.fl.y=d.fy+dy;const f=clampF(s.fl);root.style.left=f.x+"px";root.style.top=f.y+"px";s.fl.x=f.x;s.fl.y=f.y;
    d.snap=snapAt(e.clientX,e.clientY);showSnap(d.snap);});
  const end=e=>{if(!d||e.pointerId!==d.id)return;const dd=d;d=null;showSnap(null);if(!dd.moved)return;const s=store();if(dd.snap){s.mode=dd.snap;s.col=false;}layout();save();refreshTab(true);};
  bar.addEventListener("pointerup",end);bar.addEventListener("pointercancel",end);
  bar.addEventListener("dblclick",e=>{if(e.target.closest("button,input"))return;T.collapse();});}
function wireEdge(edge){let d=null;
  edge.addEventListener("pointerdown",e=>{const s=store();d={id:e.pointerId,x:e.clientX,y:e.clientY,w:clampW(s.dockW),hh:clampLap(s.lapH),m:effMode()};try{edge.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();e.stopPropagation();});
  edge.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const s=store(),dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(d.m==="right")s.dockW=clampW(d.w-dx);else if(d.m==="left")s.dockW=clampW(d.w+dx);else if(d.m==="lap")s.lapH=clampLap(d.hh-dy);reqLayout();});
  const end=e=>{if(!d||e.pointerId!==d.id)return;d=null;layout();save();};edge.addEventListener("pointerup",end);edge.addEventListener("pointercancel",end);}
function wireCorner(c){let d=null;
  c.addEventListener("pointerdown",e=>{const s=store();s.fl=clampF(s.fl);d={id:e.pointerId,x:e.clientX,y:e.clientY,w:s.fl.w,hh:s.fl.h};try{c.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();e.stopPropagation();});
  c.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const s=store();s.fl.w=d.w+(e.clientX-d.x);s.fl.h=d.hh+(e.clientY-d.y);s.fl=clampF(s.fl);reqLayout();});
  const end=e=>{if(!d||e.pointerId!==d.id)return;d=null;layout();save();};c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
/* ---------- tabs ---------- */
function showTab(){const s=store();if(!E.panes[s.tab])s.tab="map";for(const k in E.panes)E.panes[k].hidden=k!==s.tab;
  E.tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.t===s.tab));sizeCanvases();placeRadio();refreshTab(true);}
function refreshTab(force){const s=store();if(!root||!s.open||s.col)return;
  if(s.tab==="map")drawMap();else if(s.tab==="notes"){sizeCanvases();drawNotesUI();}else if(s.tab==="todo")drawTodo(force);else if(s.tab==="airport")drawAirport(force);else if(s.tab==="gps")drawGps();}
function sizeCanvases(){const dpr=Math.min(window.devicePixelRatio||1,2);
  [E.mapCv,E.ink].forEach(c=>{if(!c||!c.isConnected)return;const w=Math.round(c.clientWidth*dpr),hh=Math.round(c.clientHeight*dpr);if(w>0&&hh>0&&(c.width!==w||c.height!==hh)){c.width=w;c.height=hh;if(c===E.ink)drawInk();}});}
/* called from the flight loop every frame (sim-ui.js); the sim is never paused by the tablet */
T.frame=function(dt){radioTick();if(!root||!root.isConnected)return;const s=store();if(!s.open||s.col)return;const now=performance.now();
  if(s.tab==="map"&&now-mv.t>120){mv.t=now;sizeCanvases();drawMap();}
  else if(s.tab==="todo"){const L=dbg().Ls;const sig=L?L.lesson.id+":"+L.stepIdx:"";if(sig!==stepSig)drawTodo(true);}
  else if(s.tab==="gps"&&now-gpsT>500){gpsT=now;drawGps();}
  else if(s.tab==="airport"&&now-tabT>2000){tabT=now;drawAirport(false);}};
/* ---------- Map ---------- */
function buildMap(){const cv=h("canvas",{class:"ft-map","aria-label":"Moving map. Drag to pan, pinch or wheel to zoom, tap an airport."});E.mapCv=cv;
  const b=(t,title,fn)=>h("button",{class:"tb2",text:t,title,"aria-label":title,onclick:e=>{e.stopPropagation();fn(e.currentTarget);}});
  const north=b(store().map.north?"N up":"Trk up","North up or track up",x=>{const s=store();s.map.north=!s.map.north;x.textContent=s.map.north?"N up":"Trk up";save();drawMap();});
  const ctr=b("Center","Center on the airplane",()=>{mv.follow=true;drawMap();});E.ctr=ctr;
  const btns=h("div",{class:"ft-mapbtns"},b("+","Zoom in",()=>zoom(0.7)),b("−","Zoom out",()=>zoom(1/0.7)),north,ctr);
  E.read=h("div",{class:"ft-read",text:" "});E.apcard=h("div",{class:"ft-apcard",hidden:""});
  const pane=h("div",{class:"ft-pane"},cv,btns,E.apcard,E.read);
  cv.addEventListener("pointerdown",e=>{try{cv.setPointerCapture(e.pointerId);}catch(_){}mv.ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});
    if(mv.ptrs.size===2){const [a,c]=[...mv.ptrs.values()];mv.pinch={d:Math.hypot(a.x-c.x,a.y-c.y),span:store().map.span};}});
  cv.addEventListener("pointermove",e=>{const p=mv.ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(mv.ptrs.size>=2&&mv.pinch){const [a,c]=[...mv.ptrs.values()];const d=Math.hypot(a.x-c.x,a.y-c.y);if(d>10){store().map.span=clampSpan(mv.pinch.span*mv.pinch.d/d);drawMap();}return;}
    if(Math.abs(p.x-p.x0)+Math.abs(p.y-p.y0)<6&&!p.moved)return;p.moved=true;pan(dx,dy);});
  const up=e=>{const p=mv.ptrs.get(e.pointerId);mv.ptrs.delete(e.pointerId);if(mv.ptrs.size<2)mv.pinch=null;if(e.type==="pointerup"&&p&&!p.moved&&mv.ptrs.size===0)tapMap(e);if(p&&p.moved)save();};
  cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
  cv.addEventListener("wheel",e=>{e.preventDefault();zoom(e.deltaY>0?1.15:1/1.15);},{passive:false});
  return pane;}
const clampSpan=v=>Math.max(4000,Math.min(260000,v));
function zoom(f){const s=store();s.map.span=clampSpan(s.map.span*f);save();drawMap();}
function pan(dx,dy){const dpr=E.mapCv.width/Math.max(1,E.mapCv.clientWidth);const sx=dx*dpr,sy=dy*dpr,cs=Math.cos(mv.rot),sn=Math.sin(mv.rot);
  if(mv.follow){const S=sim();if(S){mv.cx=S.pos[0];mv.cz=S.pos[2];}mv.follow=false;}
  mv.cx-=(sx*cs-sy*sn)/mv.px;mv.cz-=(sx*sn+sy*cs)/mv.px;drawMap();}
function tapMap(e){const r=E.mapCv.getBoundingClientRect(),dpr=E.mapCv.width/Math.max(1,r.width),x=(e.clientX-r.left)*dpr,y=(e.clientY-r.top)*dpr;
  let best=null;mv.hits.forEach(hh=>{const d=Math.hypot(hh.x-x,hh.y-y);if(d<26*dpr&&(!best||d<best.d))best={d,a:hh.a};});
  if(!best&&window.FLAND&&FLAND.mapTap){const c=FLAND.mapTap(x,y,dpr);if(c){FLAND.card(E.apcard,c,sim());return;}}
  if(best)apCard(best.a);else E.apcard.hidden=true;}
function apCard(a){const S=sim(),c=E.apcard;c.textContent="";c.hidden=false;
  let rel="";if(S){const dx=a.x-S.pos[0],dz=a.z-S.pos[2];rel=(Math.hypot(dx,dz)/NM).toFixed(1)+" NM, bearing "+pad3(Math.atan2(dx,-dz)*R2D-(S.magVar||0))+"°";}
  const tw=window.FATC&&FATC.towered&&FATC.towered(a);
  const rws=(a.rw||[]).map(r=>h("tr",null,h("td",{text:r.le+"/"+r.he}),h("td",{text:fmt(r.len)+" x "+fmt(r.wid)+" ft"}),h("td",{text:r.surf||""}),h("td",{text:(r.ltp==="R"?"RP "+r.le:"")+(r.htp==="R"?(r.ltp==="R"?", ":"")+"RP "+r.he:"")})));
  const fq=(a.freq||[]).map(f=>h("tr",null,h("td",{text:f.d||f.t}),h("td",{text:f.mhz})));
  const b=(t,fn)=>h("button",{class:"tb2",text:t,onclick:e=>{e.stopPropagation();fn();}});
  const dto=window.FGPS&&S?b("Direct to "+a.id,()=>{if(FGPS.powered&&!FGPS.powered(S)){msg.textContent="GPS has no power.";return;}FGPS.directTo(S,a.id);msg.textContent="Direct to "+a.id+" set on the GPS.";drawMap();}):null;
  const msg=h("span",{class:"ft-note"});
  c.append(h("h4",{text:a.id+"  "+a.name}),h("div",{class:"sub",text:"Field elevation "+fmt(a.elev)+" ft · pattern "+fmt(a.elev+(a.tpaAgl||1000))+" ft MSL"+(tw?" · towered":" · non-towered")+(rel?" · "+rel:"")}),
    h("table",null,rws),fq.length?h("table",null,fq):null,
    h("div",{class:"ft-row"},dto,b("Briefing",()=>{apSel=a.id;apShown=null;T.setTab("airport");}),b("Close",()=>{c.hidden=true;}),msg));}
T.apCard=id=>{const a=window.FWORLD&&FWORLD.ap(id);if(a)apCard(a);};
function niceNM(nm){const c=[0.5,1,2,5,10,20,50];let b=c[0];for(const v of c)if(v<=nm)b=v;return b;}
function drawMap(){const c=E.mapCv,S=sim(),W=c&&c.width,H=c&&c.height;if(!c||!S||!W||!H||!window.FWORLD||!FWORLD.T)return;
  const g=c.getContext("2d"),s=store(),dpr=W/Math.max(1,c.clientWidth),px=W/s.map.span,b=FWORLD.T.base;
  if(mv.follow){mv.cx=S.pos[0];mv.cz=S.pos[2];}E.ctr.classList.toggle("on",mv.follow);
  const rot=s.map.north?0:(S.out.hdgT||0)/R2D,cs=Math.cos(rot),sn=Math.sin(rot),ay=(!s.map.north&&mv.follow)?H*0.64:H/2;mv.px=px;mv.rot=rot;mv.ay=ay;
  const P=(x,z)=>{const dx=(x-mv.cx)*px,dz=(z-mv.cz)*px;return [W/2+dx*cs+dz*sn,ay-dx*sn+dz*cs];};
  g.setTransform(1,0,0,1,0,0);g.fillStyle="#3a3f45";g.fillRect(0,0,W,H);
  const base=GS.sim.mapBase&&GS.sim.mapBase();
  if(base){const a=px*cs,bb=-px*sn,cc=px*sn,d=px*cs;g.setTransform(a,bb,cc,d,W/2-(a*mv.cx+cc*mv.cz),ay-(bb*mv.cx+d*mv.cz));g.imageSmoothingEnabled=true;g.drawImage(base,b.x0,b.z0,b.w*b.step,b.h*b.step);g.setTransform(1,0,0,1,0,0);}
  const inV=(x,y,m)=>x>-m&&y>-m&&x<W+m&&y<H+m;const k=dpr;
  g.lineCap="round";FWORLD.rws.forEach(R=>{const [x1,y1]=P(R.lx,R.lz),[x2,y2]=P(R.r.hx,R.r.hz);if(!inV(x1,y1,50))return;g.strokeStyle="#16233a";g.lineWidth=Math.max(2.5*k,R.hw*2*px);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();});
  mv.hits=[];const big=s.map.span<150000;
  FWORLD.airports.forEach(a=>{const [x,y]=P(a.x,a.z);if(!inV(x,y,20))return;const tw=window.FATC&&FATC.towered&&FATC.towered(a),col=tw?"#2459a6":"#b0237d";mv.hits.push({x,y,a});
    g.strokeStyle=col;g.lineWidth=3*k;g.beginPath();g.arc(x,y,9*k,0,7);g.stroke();if(big){g.font="bold "+(13*k)+"px sans-serif";g.fillStyle=col;g.textAlign="left";g.fillText(a.id,x+12*k,y-4*k);g.font=(11*k)+"px sans-serif";g.fillText(Math.round(a.elev)+(tw?" CT":""),x+12*k,y+9*k);}});
  if(big){g.font="bold "+(11*k)+"px sans-serif";FWORLD.vors.forEach(v=>{const [x,y]=P(v.x,v.z);if(!inV(x,y,20))return;g.strokeStyle="#2459a6";g.lineWidth=1.6*k;g.beginPath();g.arc(x,y,7*k,0,7);g.stroke();g.fillStyle="#2459a6";g.fillText(v.id,x+9*k,y+12*k);});}
  if(window.FLAND&&FLAND.mapDraw)FLAND.mapDraw(g,P,inV,k,big,S);
  const L=dbg().Ls;
  if(L&&L.lesson&&L.lesson.route){const rt=L.lesson.route;g.strokeStyle="#b0237d";g.lineWidth=3*k;g.beginPath();rt.forEach((w,i)=>{const [x,y]=P(w.x,w.z);i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();
    g.font="bold "+(11*k)+"px sans-serif";rt.forEach((w,i)=>{const [x,y]=P(w.x,w.z);g.fillStyle=i===(L.wp||1)?"#b0237d":"#fff";g.strokeStyle="#b0237d";g.lineWidth=2*k;g.beginPath();g.arc(x,y,5*k,0,7);g.fill();g.stroke();g.fillStyle="#16233a";g.fillText(w.n,x+8*k,y+13*k);});}
  if(window.FGPS&&FGPS.state){const d=FGPS.state().dto;if(d){const [x1,y1]=P(S.pos[0],S.pos[2]),[x2,y2]=P(d.x,d.z);g.strokeStyle="#d633b5";g.lineWidth=3*k;g.setLineDash([10*k,6*k]);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.setLineDash([]);}}
  if(window.FTRAF&&FTRAF.list){FTRAF.list().forEach(ac=>{if(!ac||ac.hidden||ac.active===false)return;const [x,y]=P(ac.x,ac.z);if(!inV(x,y,10))return;
    const rel=Math.round(((ac.y||0)-S.pos[1])/FT/100),close=Math.abs(rel)<=10&&Math.hypot(ac.x-S.pos[0],ac.z-S.pos[2])<2*NM;
    g.fillStyle=close?"#f0b41c":"#16c0d6";g.strokeStyle="#000";g.lineWidth=1.2*k;g.beginPath();g.moveTo(x,y-7*k);g.lineTo(x+7*k,y);g.lineTo(x,y+7*k);g.lineTo(x-7*k,y);g.closePath();g.fill();g.stroke();
    g.font="bold "+(10*k)+"px sans-serif";g.fillStyle="#0b1118";g.textAlign="center";g.fillText((rel>=0?"+":"−")+String(Math.abs(rel)).padStart(2,"0")+(ac.vs>150?"↑":ac.vs<-150?"↓":""),x,y-10*k);g.textAlign="left";});}
  {const [x,y]=P(S.pos[0],S.pos[2]);g.save();g.translate(x,y);g.rotate((S.out.hdgT||0)/R2D-rot);g.fillStyle="#fff";g.strokeStyle="#000";g.lineWidth=2*k;g.beginPath();g.moveTo(0,-14*k);g.lineTo(9*k,10*k);g.lineTo(0,5*k);g.lineTo(-9*k,10*k);g.closePath();g.fill();g.stroke();g.restore();}
  /* north pointer and scale bar */
  g.save();g.translate(W-24*k,H-26*k);g.rotate(-rot);g.fillStyle="rgba(11,17,24,.75)";g.beginPath();g.arc(0,0,14*k,0,7);g.fill();g.fillStyle="#fff";g.beginPath();g.moveTo(0,-11*k);g.lineTo(5*k,3*k);g.lineTo(-5*k,3*k);g.closePath();g.fill();
  g.rotate(rot);g.font="bold "+(9*k)+"px sans-serif";g.textAlign="center";g.fillText("N",Math.sin(rot)*0,9*k);g.restore();
  {const nm=niceNM(s.map.span/NM/4),len=nm*NM*px;g.fillStyle="rgba(11,17,24,.75)";g.fillRect(8*k,H-26*k,len+16*k,20*k);g.strokeStyle="#fff";g.lineWidth=2*k;g.beginPath();g.moveTo(16*k,H-12*k);g.lineTo(16*k+len,H-12*k);g.stroke();
    g.fillStyle="#fff";g.font=(10*k)+"px sans-serif";g.textAlign="left";g.fillText(nm+" NM",18*k,H-15*k);}
  const now=performance.now();if(now-readT>400){readT=now;const o=S.out,I=S.inst||{};const nr=window.FGPS?FGPS.nearest(S,1)[0]:null;
    E.read.textContent="GS "+Math.round(o.gs||0)+" kt · TRK "+pad3(o.track!=null?o.track:o.hdg||0)+"° · ALT "+fmt(I.alt||0)+(nr?" · nearest "+nr.id+" "+pad3(nr.brg)+"° "+nr.d.toFixed(1)+" NM":"")+(window.FLAND&&FLAND.nearestText?FLAND.nearestText(S):"");}}
T.drawMap=drawMap;T.mapView=()=>({cx:mv.cx,cz:mv.cz,follow:mv.follow,span:store().map.span,north:store().map.north});
/* ---------- Notes: freehand ink plus typed text, pages and templates ---------- */
const INK=[null,"#2f6fd6","#d0342c"];
let pen=0,penSeen=false,undo=[],cur=null;
function page(){const n=store().notes;n.page=Math.max(0,Math.min(n.pages.length-1,n.page|0));return n.pages[n.page];}
function buildNotes(){const ink=h("canvas",{class:"ft-ink","aria-label":"Scratchpad: draw with a finger, pen or mouse"});E.ink=ink;
  const txt=h("textarea",{class:"ft-text",placeholder:"Typed notes for this page. Flight keys are off while you type; Esc to return.","aria-label":"Typed notes",spellcheck:"false"});E.txt=txt;
  txt.addEventListener("input",()=>{page().text=txt.value;save();});
  txt.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape"){txt.blur();e.preventDefault();}});
  txt.addEventListener("keyup",e=>e.stopPropagation());
  const b=(t,title,fn,cls)=>h("button",{class:"tb2"+(cls?" "+cls:""),text:t,title,"aria-label":title,onclick:e=>{e.stopPropagation();fn(e.currentTarget);}});
  E.pg=h("span",{class:"pg"});
  E.sw=INK.map((c,i)=>h("button",{class:"ft-sw","aria-label":["Ink","Blue","Red"][i],title:["Ink","Blue","Red"][i],style:"background:"+(c||"var(--t-ink)"),onclick:e=>{e.stopPropagation();pen=i;drawNotesUI();}}));
  E.delPg=b("Delete page","Delete this page",()=>{const n=store().notes;if(n.pages.length<2)return;n.pages.splice(n.page,1);n.page=Math.max(0,n.page-1);undo=[];save();drawNotesUI();drawInk();});
  const tools=h("div",{class:"ft-ntools"},b("‹","Previous page",()=>gotoPage(-1)),E.pg,b("›","Next page",()=>gotoPage(1)),b("+ Page","New page",()=>newPage(null)),h("span",{class:"sep"}),
    E.sw,h("span",{class:"sep"}),b("Undo","Undo",()=>doUndo()),b("Clear","Clear the drawing on this page",()=>{const p=page();if(!p.strokes.length)return;undo.push({k:"c",s:p.strokes});p.strokes=[];save();drawInk();}),
    h("span",{class:"sep"}),...Object.keys(TPL).map(k=>b(TPL[k].name,"Template: "+TPL[k].name,()=>applyTpl(k))),E.delPg);
  const padEl=h("div",{class:"ft-pad"},ink);
  wireInk(ink);
  return h("div",{class:"ft-pane"},tools,padEl,txt);}
function gotoPage(d){const n=store().notes;n.page=Math.max(0,Math.min(n.pages.length-1,n.page+d));undo=[];save();drawNotesUI();drawInk();}
function newPage(tpl){const n=store().notes;if(n.pages.length>=20)return;n.pages.splice(n.page+1,0,{tpl,text:tpl?TPL[tpl].text:"",strokes:[]});n.page++;undo=[];save();drawNotesUI();drawInk();}
function applyTpl(k){const p=page();if(!p.strokes.length&&!p.tpl&&!(p.text||"").trim()){p.tpl=k;p.text=TPL[k].text;save();drawNotesUI();drawInk();}else newPage(k);}
function doUndo(){const p=page(),u=undo.pop();if(u&&u.k==="c"){p.strokes=u.s;}else if(p.strokes.length)p.strokes.pop();save();drawInk();}
function drawNotesUI(){if(!E.pg)return;const n=store().notes,p=page();E.pg.textContent=(n.page+1)+" / "+n.pages.length;E.sw.forEach((b,i)=>b.classList.toggle("on",i===pen));E.delPg.disabled=n.pages.length<2;
  if(document.activeElement!==E.txt&&E.txt.value!==(p.text||""))E.txt.value=p.text||"";}
function inkColor(i){return INK[i]||(isDark()?"#e9eef5":"#16233a");}
function drawTplBg(g,tpl,k,Hu){const t=TPL[tpl];if(!t)return;const dark=isDark();g.save();g.scale(k,k);
  if(t.grid){g.strokeStyle=dark?"rgba(255,255,255,.10)":"rgba(22,35,58,.12)";g.lineWidth=1/k*1.2;for(let x=50;x<1000;x+=50){g.beginPath();g.moveTo(x,0);g.lineTo(x,Hu);g.stroke();}for(let y=50;y<Hu;y+=50){g.beginPath();g.moveTo(0,y);g.lineTo(1000,y);g.stroke();}g.restore();return;}
  const rows=t.rows,rh=Math.min(150,(Hu-40)/rows.length),y0=26;g.font="bold 30px sans-serif";g.fillStyle=dark?"#6fb0ff":"#2459a6";g.fillText(t.name,24,y0);
  rows.forEach((r,i)=>{const y=y0+14+i*rh;g.strokeStyle=dark?"rgba(255,255,255,.22)":"rgba(22,35,58,.25)";g.lineWidth=2;g.strokeRect(20,y,960,rh-8);
    g.fillStyle=dark?"#6fb0ff":"#2459a6";g.font="bold 34px sans-serif";g.fillText(r[0],32,y+40);g.fillStyle=dark?"rgba(233,238,245,.55)":"rgba(22,35,58,.5)";g.font="22px sans-serif";if(r[1])g.fillText(r[1],32,y+68);
    g.beginPath();g.moveTo(190,y);g.lineTo(190,y+rh-8);g.stroke();});g.restore();}
function drawStroke(g,st,k,from){const p=st.p,col=inkColor(st.c),bw=st.w||3;g.strokeStyle=col;g.fillStyle=col;g.lineCap="round";g.lineJoin="round";
  if(p.length===3){g.beginPath();g.arc(p[0]*k,p[1]*k,bw*k*0.6,0,7);g.fill();return;}
  for(let i=Math.max(3,(from||0)*3);i<p.length;i+=3){const pr=(p[i+2]+p[i-1])/200;g.lineWidth=Math.max(0.8,bw*k*(0.35+pr*1.3));g.beginPath();g.moveTo(p[i-3]*k,p[i-2]*k);g.lineTo(p[i]*k,p[i+1]*k);g.stroke();}}
function drawInk(){const c=E.ink;if(!c||!c.width)return;const g=c.getContext("2d"),k=c.width/1000,p=page();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
  if(p.tpl)drawTplBg(g,p.tpl,k,c.height/k);(p.strokes||[]).forEach(st=>drawStroke(g,st,k));if(cur)drawStroke(g,cur,k);}
function wireInk(c){let id=null;
  const pt=e=>{const r=c.getBoundingClientRect(),u=1000/Math.max(1,r.width);const pr=e.pointerType==="pen"?(e.pressure||0.5):0.5;return [Math.round((e.clientX-r.left)*u),Math.round((e.clientY-r.top)*u),Math.round(Math.max(0.05,Math.min(1,pr))*99)];};
  c.addEventListener("pointerdown",e=>{if(e.pointerType==="pen")penSeen=true;else if(e.pointerType==="touch"&&penSeen)return;/* palm rejection once a pen is in use */
    if(e.button>0)return;id=e.pointerId;try{c.setPointerCapture(id);}catch(_){}cur={c:pen,w:4,p:pt(e)};drawInk();e.preventDefault();});
  c.addEventListener("pointermove",e=>{if(e.pointerId!==id||!cur)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];const g=c.getContext("2d"),k=c.width/1000;
    for(const ev of (evs.length?evs:[e])){const q=pt(ev),n=cur.p.length;if(Math.abs(q[0]-cur.p[n-3])+Math.abs(q[1]-cur.p[n-2])<2)continue;cur.p.push(q[0],q[1],q[2]);drawStroke(g,cur,k,cur.p.length/3-1);}});
  const end=e=>{if(e.pointerId!==id)return;id=null;if(cur){const p=page();if(p.strokes.length<800){p.strokes.push(cur);undo.push({k:"s"});}cur=null;save();drawInk();}};
  c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
/* ---------- To-do: lesson steps, type checklists, the pilot's own list ---------- */
function typeId(){const S=sim();return (S&&S.ac&&S.ac.id)||"c172";}
function drawTodo(){const pane=E.panes.todo;if(!pane)return;const s=store(),L=dbg().Ls,tid=typeId(),keep=pane.scrollTop;stepSig=L?L.lesson.id+":"+L.stepIdx:"";
  const ae=document.activeElement,hadFocus=ae&&ae.classList&&ae.classList.contains("ft-todoin")?ae.value:null;
  pane.textContent="";
  if(L&&L.lesson&&L.lesson.steps&&L.lesson.steps.length&&L.lesson.id!=="free"){pane.append(h("div",{class:"ft-h",text:"Lesson: "+L.lesson.title}));
    const ul=h("ul",{class:"ft-list"});L.lesson.steps.forEach((st,i)=>{const done=i<L.stepIdx,curS=i===L.stepIdx;const cb=h("input",{type:"checkbox","aria-label":"Step "+(i+1)});cb.checked=done;cb.disabled=true;
      ul.append(h("li",{class:(done?"done":"")+(curS?" cur":"")},cb,h("span",{class:"t",text:(i+1)+". "+(st.say||st.q||"")})));});pane.append(ul);}
  const lists=checklists(tid),tname=(window.FTYPES&&FTYPES[tid]&&FTYPES[tid].name)||"Cessna 172S Skyhawk";
  const ph=Math.max(0,Math.min(lists.length-1,s.phase[tid]|0));s.checks[tid]=s.checks[tid]||{};
  pane.append(h("div",{class:"ft-h",text:"Checklist: "+tname}));
  const chips=h("div",{class:"ft-chips"});lists.forEach(([n],i)=>chips.append(h("button",{class:"tb2"+(i===ph?" on":""),text:n,onclick:e=>{e.stopPropagation();s.phase[tid]=i;save();drawTodo();}})));pane.append(chips);
  const done=s.checks[tid][ph]||[];const ul=h("ul",{class:"ft-list ft-chk"});
  lists[ph][1].forEach((t,i)=>{const on=done.includes(i);const cb=h("input",{type:"checkbox","aria-label":t});cb.checked=on;
    cb.addEventListener("change",()=>{const a=s.checks[tid][ph]=(s.checks[tid][ph]||[]).filter(x=>x!==i);if(cb.checked)a.push(i);save();drawTodo();});
    ul.append(h("li",{class:on?"done":""},cb,h("span",{class:"t",text:t})));});
  pane.append(ul,h("div",{class:"ft-row",style:"margin-top:6px"},h("button",{class:"tb2",text:"Reset this list",onclick:e=>{e.stopPropagation();s.checks[tid][ph]=[];save();drawTodo();}}),
    ph<lists.length-1?h("button",{class:"tb2",text:"Next: "+lists[ph+1][0],onclick:e=>{e.stopPropagation();s.phase[tid]=ph+1;save();drawTodo();}}):null),
    h("p",{class:"ft-note",text:"Written for this course from general normal procedures. Speeds shown are the sim's V-speed markings. Use your airplane's POH and checklist for real flight."}));
  pane.append(h("div",{class:"ft-h",text:"My to-do"}));
  const inp=h("input",{class:"ft-todoin",type:"text",placeholder:"Add an item, then Enter","aria-label":"New to-do item",maxlength:"200"});if(hadFocus!=null)inp.value=hadFocus;
  const add=()=>{const t=inp.value.trim();if(!t)return;s.todo.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t,done:false});inp.value="";save();drawTodo();const n=pane.querySelector(".ft-todoin");if(n)n.focus();};
  inp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();add();}else if(e.key==="Escape"){inp.blur();}});inp.addEventListener("keyup",e=>e.stopPropagation());
  pane.append(h("div",{class:"ft-add"},inp,h("button",{class:"tb2",text:"Add",onclick:e=>{e.stopPropagation();add();}})));
  const tl=h("ul",{class:"ft-list ft-todo"});
  s.todo.forEach((it,i)=>{const cb=h("input",{type:"checkbox","aria-label":it.t});cb.checked=!!it.done;cb.addEventListener("change",()=>{it.done=cb.checked;save();drawTodo();});
    const mvB=(t,d,lab)=>h("button",{class:"tb2",text:t,title:lab,"aria-label":lab+": "+it.t,disabled:(i+d<0||i+d>=s.todo.length)?"":null,onclick:e=>{e.stopPropagation();const j=i+d;if(j<0||j>=s.todo.length)return;const a=s.todo;[a[i],a[j]]=[a[j],a[i]];save();drawTodo();}});
    tl.append(h("li",{class:it.done?"done":"","data-id":it.id},cb,h("span",{class:"t",text:it.t}),mvB("▲",-1,"Move up"),mvB("▼",1,"Move down"),
      h("button",{class:"tb2",text:"✕",title:"Delete","aria-label":"Delete: "+it.t,onclick:e=>{e.stopPropagation();s.todo.splice(i,1);save();drawTodo();}})));});
  pane.append(tl);if(!s.todo.length)pane.append(h("p",{class:"ft-note",text:"Nothing yet. Add things to do or remember on this flight: call the FBO, practice the go-around, ask the CFI about the crosswind."}));
  else if(s.todo.some(x=>x.done))pane.append(h("button",{class:"tb2",style:"margin-top:6px",text:"Remove checked items",onclick:e=>{e.stopPropagation();s.todo=s.todo.filter(x=>!x.done);save();drawTodo();}}));
  pane.scrollTop=keep;if(hadFocus!=null){const n=pane.querySelector(".ft-todoin");if(n){n.focus();}}}
T.drawTodo=drawTodo;T.checklists=checklists;
/* ---------- Airport: the flight screen's airport briefing, drawn inside the tablet ---------- */
function drawAirport(force){const pane=E.panes.airport;if(!pane||!window.FWORLD||!FWORLD.airports)return;const S=sim();
  let id=apSel;if(!id&&S){const n=FWORLD.airports.map(a=>({a,d:Math.hypot(a.x-S.pos[0],a.z-S.pos[2])})).sort((p,q)=>p.d-q.d)[0];id=n&&n.a.id;}
  if(!force&&id===apShown)return;if(!force&&apSel==null&&id===apShown)return;apShown=id;
  if(!E.apHost||!E.apHost.isConnected){pane.textContent="";E.apBar=h("div",{class:"ft-ntools"});E.apHost=h("div",{class:"ft-scroll",style:"flex:1 1 auto;min-height:0"});pane.append(E.apBar,E.apHost);}
  E.apBar.textContent="";E.apBar.append(h("button",{class:"tb2"+(apSel==null?" on":""),text:"Nearest",title:"Follow the nearest airport",onclick:e=>{e.stopPropagation();apSel=null;apShown=null;drawAirport(true);}}),
    h("span",{class:"ft-note",text:apSel==null?"Showing the nearest airport. Pick another below.":"Showing "+id+"."}));
  if(GS.sim.airportBrief){const host=E.apHost;const p=GS.sim.airportBrief(id,host);
    /* the briefing's own airport picker: remember the choice */
    Promise.resolve(p).then(()=>{const sel=host.querySelector("select");if(sel)sel.addEventListener("change",()=>{apSel=sel.value;apShown=sel.value;drawAirport(false);});});}}
/* ---------- GPS ---------- */
function drawGps(){const pane=E.panes.gps,S=sim();if(!pane||!S||!window.FGPS)return;const G=FGPS;
  const ae=document.activeElement,keepIn=ae&&ae.classList&&ae.classList.contains("ft-gpsin")?ae.value:null;
  pane.textContent="";if(G.powered&&!G.powered(S)){pane.append(h("p",{class:"big",text:"GPS: no power"}),h("p",{class:"ft-note",text:"Avionics master off or the bus is dead."}));return;}
  const c=G.compute(S),b=(t,fn)=>h("button",{class:"tb2",text:t,onclick:e=>{e.stopPropagation();fn();}});
  if(c){const ete=c.ete!=null?Math.floor(c.ete/60)+":"+String(Math.round(c.ete%60)).padStart(2,"0"):"--";
    pane.append(h("div",{class:"big",text:"Direct "+c.id}),h("div",{class:"grid"},[["DIS",c.dist.toFixed(1)+" NM"],["BRG",pad3(c.brg)+"°"],["DTK",pad3(c.dtk)+"°"],["TRK",pad3(c.trk)+"°"],["GS",Math.round(c.gs)+" kt"],["ETE",ete]].map(([k,v])=>h("div",null,h("b",{text:k}),v))));
    const cdi=h("div",{class:"cdi",title:"Course deviation, full scale 2 NM (simulator value)"},h("u"),h("i",{style:"left:"+(50-c.dots*10)+"%"}));pane.append(cdi,b("Cancel direct-to",()=>{G.cancel();drawGps();}));}
  else pane.append(h("p",{class:"ft-note",text:"No direct-to. Tap an airport below, enter an ident, or tap an airport on the map."}));
  const inp=h("input",{class:"ft-gpsin",type:"text",placeholder:"Ident, e.g. KBJC or BJC or a VOR","aria-label":"Direct-to ident",maxlength:"6"});if(keepIn!=null)inp.value=keepIn;
  const go=()=>{if(G.directTo(S,inp.value))inp.value="";else inp.style.borderColor="#d0342c";drawGps();};
  inp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();go();}else if(e.key==="Escape")inp.blur();});inp.addEventListener("keyup",e=>e.stopPropagation());
  pane.append(h("div",{class:"ft-add",style:"margin-top:10px"},inp,b("Direct",go)),h("div",{class:"ft-h",text:"Nearest"}));
  const ul=h("ul",{class:"ft-list"});G.nearest(S,5).forEach(n=>ul.append(h("li",null,h("span",{class:"t",text:(n.suit?"* ":"")+n.id+"  "+pad3(n.brg)+"°  "+n.d.toFixed(1)+" NM  "+fmt(n.len)+" ft"}),b("Direct",()=>{G.directTo(S,n.id);drawGps();}))));
  pane.append(ul,h("p",{class:"ft-note",text:"* longest runway meets this airplane's rough simulator minimum, not a performance calculation."}));
  if(keepIn!=null){const n=pane.querySelector(".ft-gpsin");if(n)n.focus();}}
/* ---------- the radio panel (built by sim-ui.js): compact strip, draggable, or hosted on the Radio tab ----------
   The same DOM node moves; sim-ui keeps all radio behavior. Compact: active frequencies, TX, XPDR, Talk.
   It opens for 8 s when someone else transmits or new hint cards appear, while you hover, type or talk, then folds back unless pinned open. */
let rEl=null,rP=null,rTemp=0,rLogN=-1,rOptSig=null,rHover=false,rPin=null;
const RTEMP=8000;
function rstore(){const s=store();if(!s.radio||typeof s.radio!=="object")s.radio={col:true,pos:null};return s.radio;}
T.radio=function(elx,P){rEl=elx;rP=P;rLogN=-1;rOptSig=null;rTemp=0;
  rPin=h("button",{class:"tb rp-pin",onclick:e=>{e.stopPropagation();const r=rstore();r.col=!r.col;rTemp=0;save();applyRadio();}});
  const toTab=h("button",{class:"tb rp-totab",text:"To Kneeboard",title:"Put the radio on the Kneeboard (Radio tab)",onclick:e=>{e.stopPropagation();T.open(true);if(store().col)T.collapse(false);T.setTab("radio");}});
  const bar=h("div",{class:"rp-bar",title:"Drag to move the radio"},h("span",{class:"ft-grip"}),h("b",{text:"Radio"}),toTab,rPin);elx.prepend(bar);wireRadioDrag(bar);
  /* the Talk button needs the full panel when there is no dictation (it focuses the typed field) */
  elx.addEventListener("pointerdown",e=>{if(e.target.closest(".rp-ptt"))expandRadio();},true);
  elx.addEventListener("pointerenter",()=>{rHover=true;});elx.addEventListener("pointerleave",()=>{rHover=false;});
  placeRadio();};
function expandRadio(ms){rTemp=Math.max(rTemp,performance.now()+(ms||RTEMP));applyRadio();}
function radioCompact(){const r=rstore();if(!r.col||rEl.classList.contains("rp-intab"))return false;if(performance.now()<rTemp||rHover)return false;
  const a=document.activeElement;if(a&&a!==document.body&&rEl.contains(a))return false;if(rP&&rP.talking)return false;return true;}
function applyRadio(){if(!rEl)return;const c=radioCompact();if(rEl.classList.contains("rp-compact")!==c)rEl.classList.toggle("rp-compact",c);
  if(rPin){const t=rstore().col?"Keep open":"Fold";if(rPin.textContent!==t){rPin.textContent=t;rPin.title=rstore().col?"Keep the full radio panel open":"Fold to the compact strip";}}}
function placeRadio(){if(!rEl||!rEl.isConnected)return;const s=store(),inTab=!!(root&&root.isConnected&&s.open&&!s.col&&s.tab==="radio"&&E.panes&&E.panes.radio);
  if(inTab){if(rEl.parentNode!==E.panes.radio)E.panes.radio.prepend(rEl);rEl.classList.add("rp-intab");rEl.style.left=rEl.style.bottom=rEl.style.top="";}
  else{const v=sui&&sui.view;if(v&&rEl.parentNode!==v)v.append(rEl);rEl.classList.remove("rp-intab");posRadio();}
  applyRadio();}
function posRadio(){const r=rstore(),v=sui&&sui.view;if(!rEl||!v||!r.pos){if(rEl){rEl.style.left="";rEl.style.bottom="";}return;}
  const vw=v.clientWidth,vh=v.clientHeight,w=rEl.offsetWidth||200,hh=rEl.offsetHeight||40;
  rEl.style.left=Math.max(0,Math.min(vw-Math.min(w,vw),r.pos.l))+"px";rEl.style.bottom=Math.max(0,Math.min(vh-Math.min(hh,vh),r.pos.b))+"px";rEl.style.top="auto";}
function wireRadioDrag(bar){let d=null;
  bar.addEventListener("pointerdown",e=>{if(e.target.closest("button,input")||rEl.classList.contains("rp-intab"))return;const v=sui.view;
    d={id:e.pointerId,x:e.clientX,y:e.clientY,l:rEl.offsetLeft,b:v.clientHeight-rEl.offsetTop-rEl.offsetHeight};try{bar.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();e.stopPropagation();});
  bar.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const r=rstore();r.pos={l:d.l+(e.clientX-d.x),b:d.b-(e.clientY-d.y)};posRadio();});
  const end=e=>{if(!d||e.pointerId!==d.id)return;d=null;const r=rstore();if(r.pos){r.pos.l=parseFloat(rEl.style.left)||0;r.pos.b=parseFloat(rEl.style.bottom)||0;}save();};
  bar.addEventListener("pointerup",end);bar.addEventListener("pointercancel",end);
  bar.addEventListener("dblclick",e=>{if(e.target.closest("button"))return;rstore().pos=null;save();posRadio();});}
function radioTick(){if(!rEl||!rEl.isConnected||!window.FATC)return;const st=FATC.state();if(!st)return;const now=performance.now();
  const n=st.log.length;if(rLogN<0)rLogN=n;else if(n>rLogN){if(st.log.slice(rLogN).some(m=>m.who!=="you"))rTemp=Math.max(rTemp,now+RTEMP);rLogN=n;}
  if(rP&&rP.hints){const sig=FATC.options().map(o=>o.k).join(",");if(sig!==rOptSig){if(sig)rTemp=Math.max(rTemp,now+RTEMP);rOptSig=sig;}}
  applyRadio();}
T.radioEl=()=>rEl;T.radioCompact=()=>!!(rEl&&rEl.classList.contains("rp-compact"));
/* Enter and the push-to-talk key unfold the strip first, so the typed field can take focus */
window.addEventListener("keydown",e=>{if(!rEl||!rEl.isConnected||!rEl.classList.contains("rp-compact"))return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
  if(e.code==="Backquote"||e.code==="Enter"){rEl.classList.remove("rp-compact");rTemp=Math.max(rTemp,performance.now()+RTEMP);}},true);
window.addEventListener("resize",()=>{if(rEl&&rEl.isConnected&&!rEl.classList.contains("rp-intab"))requestAnimationFrame(posRadio);});
/* ---------- key: D shows or hides; Shift+D cycles the position ---------- */
window.addEventListener("keydown",e=>{if(e.code!==KEY||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
  if(!root||!root.isConnected||!document.querySelector(".fsim .view"))return;e.preventDefault();
  if(e.shiftKey){const L=["right","float","lap","left"],m=effMode();T.setMode(L[(L.indexOf(m)+1)%L.length]);}else T.open();});
})();
