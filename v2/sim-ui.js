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
let timeMult=1,radioOn=true,radioEl=null,worldReady=null,R=null,sim=null,raf=0,last=0,paused=false,Ls=null,ov=null,audio=null,muted=false,assist=true,mapOn=false,mapScale=1;
/* ---------- loading three.js and the terrain, once ---------- */
function loadScript(src){return new Promise((res,rej)=>{if(document.querySelector('script[src="'+src+'"]'))return res();const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("Could not load "+src));document.head.appendChild(s);});}
S.ensure=function(){if(!worldReady)worldReady=(async()=>{await loadScript("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js");await FWORLD.load("");buildRelief();return true;})();return worldReady;};
/* shaded relief for the moving map, drawn once from the base grid */
let relief=null,chart=null,mapStyle="chart";
function buildRelief(){const b=FWORLD.T.base,c=document.createElement("canvas");c.width=b.w;c.height=b.h;const g=c.getContext("2d"),img=g.createImageData(b.w,b.h),E=FWORLD.E,w=FWORLD.EW;
  for(let v=0;v<b.h;v++)for(let u=0;u<b.w;u++){const h=E[v*w+u],hx=E[v*w+Math.min(b.w-1,u+1)]-E[v*w+Math.max(0,u-1)],hz=E[Math.min(b.h-1,v+1)*w+u]-E[Math.max(0,v-1)*w+u];
    const shade=Math.max(0.35,Math.min(1.25,1-(hx*0.7+hz*-0.7)/700)),ft=h/FT;let r,gg,bb;
    if(ft<6000){r=214;gg=206;bb=168;}else if(ft<8000){r=190;gg=196;bb=150;}else if(ft<10000){r=150;gg=176;bb=128;}else if(ft<12000){r=168;gg=160;bb=130;}else{r=232;gg=232;bb=236;}
    const i=(v*b.w+u)*4;img.data[i]=r*shade;img.data[i+1]=gg*shade;img.data[i+2]=bb*shade;img.data[i+3]=255;}
  g.putImageData(img,0,0);relief=c;
  /* a VFR chart look: elevation tints by thousand feet, shaded, with highways, water, towns and airports drawn on */
  const c2=document.createElement("canvas");c2.width=b.w;c2.height=b.h;const g2=c2.getContext("2d"),im2=g2.createImageData(b.w,b.h);
  const tint=[[5000,[196,214,172]],[6000,[214,222,170]],[7000,[228,224,170]],[8000,[234,214,160]],[9000,[230,198,146]],[10000,[220,182,132]],[11000,[208,166,120]],[12000,[194,150,110]],[13000,[180,136,102]],[99999,[166,124,96]]];
  for(let v=0;v<b.h;v++)for(let u=0;u<b.w;u++){const h=E[v*w+u],ft=h/FT,hx=E[v*w+Math.min(b.w-1,u+1)]-E[v*w+Math.max(0,u-1)],hz=E[Math.min(b.h-1,v+1)*w+u]-E[Math.max(0,v-1)*w+u];
    const sh=Math.max(0.6,Math.min(1.15,1-(hx*0.6-hz*0.6)/900));let col=tint[tint.length-1][1];for(const t of tint)if(ft<t[0]){col=t[1];break;}const i=(v*b.w+u)*4;im2.data[i]=col[0]*sh;im2.data[i+1]=col[1]*sh;im2.data[i+2]=col[2]*sh;im2.data[i+3]=255;}
  g2.putImageData(im2,0,0);const P=(x,z)=>[(x-b.x0)/b.step,(z-b.z0)/b.step];const F=FWORLD.feat;
  if(F){g2.fillStyle="rgba(255,226,120,.75)";F.urban.forEach(p=>{g2.beginPath();p.forEach((q,i)=>{const [x,y]=P(q[0],q[1]);i?g2.lineTo(x,y):g2.moveTo(x,y);});g2.closePath();g2.fill();});
    g2.strokeStyle="#4a7fb5";g2.lineWidth=1.2;F.rivers.forEach(r=>{g2.beginPath();r.p.forEach((q,i)=>{const [x,y]=P(q[0],q[1]);i?g2.lineTo(x,y):g2.moveTo(x,y);});g2.stroke();});
    g2.fillStyle="#7fb0dc";F.lakes.forEach(l=>{g2.beginPath();l.p.forEach((q,i)=>{const [x,y]=P(q[0],q[1]);i?g2.lineTo(x,y):g2.moveTo(x,y);});g2.closePath();g2.fill();});
    g2.strokeStyle="#5a2a2a";F.roads.forEach(r=>{g2.lineWidth=r.t==="I"?1.6:0.9;g2.beginPath();r.p.forEach((q,i)=>{const [x,y]=P(q[0],q[1]);i?g2.lineTo(x,y):g2.moveTo(x,y);});g2.stroke();});
    /* airspace, drawn the way a sectional does: B solid blue, C solid magenta, D dashed blue, E2 dashed magenta, ceiling over floor in hundreds of feet */
    if(F.airspace){const st={B:["#1d5fbf",2.4,[]],C:["#b0227d",2.2,[]],D:["#1d5fbf",1.6,[6,4]],E2:["#b0227d",1.3,[5,4]]};
      F.airspace.slice().sort((a,b)=>"E2DCB".indexOf(a.c)-"E2DCB".indexOf(b.c)).forEach(a=>{const S=st[a.c];if(!S)return;g2.strokeStyle=S[0];g2.lineWidth=S[1];g2.setLineDash(S[2]);
        a.rings.forEach(r=>{g2.beginPath();r.forEach((q,i)=>{const [x,y]=P(q[0],q[1]);i?g2.lineTo(x,y):g2.moveTo(x,y);});g2.closePath();g2.stroke();});
        if(a.c!=="E2"){const r=a.rings[0];let cx=0,cy=0;r.forEach(q=>{cx+=q[0];cy+=q[1];});cx/=r.length;cy/=r.length;
          if(a.c==="B"){/* label the shelf at a point inside it, away from the inner rings */let bx=null;for(let k=0;k<r.length&&bx==null;k+=Math.max(1,Math.floor(r.length/24))){const q=r[k],tx=q[0]+(cx-q[0])*0.12,tz=q[1]+(cy-q[1])*0.12;if(FWORLD.airspaceAt(tx,tz).filter(o=>o.c==="B").length===1&&FWORLD.airspaceAt(tx,tz)[0]===a){bx=[tx,tz];}}if(bx){cx=bx[0];cy=bx[1];}}
          const [x,y]=P(cx,cy),hi=a.hiFt?Math.round(a.hiFt/100):"",lo=a.loSfc?"SFC":Math.round((a.loFt||0)/100);g2.setLineDash([]);g2.font="bold 11px Arial";g2.textAlign="center";g2.fillStyle=S[0];
          if(a.c==="D"){g2.fillText("["+hi+"]",x,y-14);}else{g2.fillText(String(hi),x,y-2);g2.fillRect(x-9,y+1,18,1.2);g2.fillText(String(lo),x,y+12);}}});
      g2.setLineDash([]);}
    g2.fillStyle="#333";F.towns.forEach(t=>{const [x,y]=P(t.x,t.z);g2.beginPath();g2.arc(x,y,t.pop>50000?2.5:1.3,0,7);g2.fill();});}
  chart=c2;}
/* ---------- audio: synthesized in sim-audio.js ---------- */
function startAudio(){if(window.FAUDIO&&FAUDIO.start()){audio=true;FAUDIO.setMuted(muted);}}
function updAudio(dt){if(audio&&window.FAUDIO)FAUDIO.update(sim,dt||0.016,R?R.view:"cockpit",paused);}
/* ---------- the flight screen ---------- */
const CSS=`
.fsim{position:fixed;inset:0;z-index:50;background:#0b0f14;color:#e9eef5;font:14px/1.4 var(--body,system-ui);display:grid;grid-template-rows:minmax(0,1fr) auto;user-select:none;-webkit-user-select:none;touch-action:none}
.fsim .view{position:relative;overflow:hidden}.fsim .view canvas{display:block}
.fsim .pnl{position:relative;height:clamp(150px,27vh,250px);border-top:1px solid #000}
.fsim .fs-coach{position:absolute;left:12px;top:12px;max-width:min(430px,62vw);background:rgba(13,20,30,.82);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:10px 12px;backdrop-filter:blur(6px)}
.fsim .fs-coach h4{margin:0 0 2px;font:700 12px var(--mono,monospace);color:#9fb2c8;letter-spacing:0}
.fsim .fs-coach .fs-say{font-size:15px;line-height:1.35;margin:2px 0 6px}
.fsim .fs-coach .fs-trk{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font:12px var(--mono,monospace)}
.fsim .fs-coach .ok{color:#7ee2a4}.fsim .fs-coach .bad{color:#ff9d8f}
.fsim .fs-flash{position:absolute;left:50%;top:14%;transform:translateX(-50%);background:rgba(176,35,125,.92);color:#fff;padding:8px 16px;border-radius:6px;font:700 15px var(--display,system-ui);pointer-events:none;opacity:0;transition:opacity .25s}
.fsim .fs-flash.on{opacity:1}
.fsim .fs-tools{position:absolute;right:10px;top:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:52vw}
.fsim .fs-tools button,.fsim .dlg button,.fsim .tb{font:600 12px var(--display,system-ui);background:rgba(13,20,30,.82);color:#e9eef5;border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:8px 10px;min-height:36px;cursor:pointer}
.fsim .fs-tools button.on{background:#2459a6;border-color:#2459a6}
.fsim .fs-strip{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;gap:4px;font:12px var(--mono,monospace)}
.fsim .fs-strip div{background:rgba(13,20,30,.8);padding:4px 8px;border-radius:4px;white-space:nowrap}.fsim .fs-strip b{color:#9fb2c8;font-weight:400;margin-right:4px}
.fsim .fs-aoa{position:absolute;right:14px;top:50%;transform:translateY(-50%);width:14px;height:140px;background:rgba(13,20,30,.7);border-radius:7px;overflow:hidden}
.fsim .fs-aoa i{position:absolute;left:0;right:0;bottom:0;background:#7ee2a4}
.fsim .fs-gp{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:26px;height:150px;background:rgba(13,20,30,.72);border-radius:6px}
.fsim .fs-gp i{position:absolute;left:3px;width:20px;height:10px;background:#f05fbf;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.fsim .fs-gp b{position:absolute;left:0;right:0;top:74px;height:2px;background:#fff}
.fsim .fs-gp span{position:absolute;top:-16px;left:-8px;font:10px var(--mono,monospace);color:#9fb2c8;white-space:nowrap}
.fsim .fs-map{position:absolute;right:10px;top:58px;width:220px;height:220px;border-radius:8px;border:1px solid rgba(255,255,255,.2);overflow:hidden;background:#222}
.fsim .fs-warn{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font:700 26px var(--display,system-ui);color:#ff5c4d;text-shadow:0 2px 8px #000;pointer-events:none}
.fsim .fs-brief h3{margin:14px 0 6px;font-size:15px}.fsim .fs-thumbs{display:flex;flex-wrap:wrap;gap:10px}.fsim .fs-thumb{display:flex;flex-direction:column;align-items:center;gap:4px;text-decoration:none;color:inherit;font-size:12px}.fsim .fs-thumb img{width:150px;height:190px;object-fit:cover;object-position:top;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:#fff}.fsim .fs-cs{white-space:pre-wrap;font:12px/1.45 ui-monospace,monospace;max-height:320px;overflow:auto;background:rgba(0,0,0,.25);padding:10px;border-radius:6px}.fsim .fs-links li{margin:3px 0}.fsim .fs-sel{padding:6px;border-radius:6px;max-width:320px}
.fsim .fs-fps{position:absolute;right:8px;bottom:6px;font:11px ui-monospace,monospace;color:#cfd8e3;background:rgba(10,16,28,.55);padding:2px 6px;border-radius:4px;pointer-events:none}
.fsim .fs-warn.fs-amber{top:64px;font-size:15px;color:#ffc94d;background:rgba(10,16,28,.7);padding:4px 10px;border-radius:6px;text-shadow:none}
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
.fsim .fs-yokepad{position:absolute;left:14px;bottom:12px;width:150px;height:150px;border-radius:50%;background:rgba(13,20,30,.45);border:1px solid rgba(255,255,255,.25)}
.fsim .fs-yokepad i{position:absolute;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.75);left:53px;top:53px}
.fsim .fs-thrpad{position:absolute;right:14px;bottom:12px;display:flex;gap:6px;align-items:flex-end}
.fsim .fs-thrpad input{writing-mode:vertical-lr;direction:rtl;height:150px;width:40px}
.fsim .fs-thrpad .col{display:flex;flex-direction:column;gap:6px}
.fsim .fs-radio{position:absolute;left:12px;bottom:10px;width:min(460px,calc(100vw - 24px));background:rgba(13,20,30,.88);border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:8px 10px;font-size:13px}
.fsim .fs-radio .fs-hdr{display:flex;justify-content:space-between;align-items:center;gap:8px;font:600 12px var(--mono,monospace);color:#9fb2c8}
.fsim .fs-radio .fs-log{max-height:120px;overflow:auto;margin:6px 0;display:flex;flex-direction:column;gap:3px}
.fsim .fs-radio .fs-log div{line-height:1.3}.fsim .fs-radio .fs-log .you{color:#cfe1f3}.fsim .fs-radio .fs-log .tower{color:#7ee2a4}.fsim .fs-radio .fs-log .atis{color:#f2c21b}
.fsim .fs-radio .fs-opts{display:flex;flex-direction:column;gap:4px}.fsim .fs-radio .fs-opts button{text-align:left;font:500 13px var(--body,system-ui);background:rgba(255,255,255,.07);color:#e9eef5;border:1px solid rgba(255,255,255,.15);border-radius:5px;padding:7px 8px;min-height:36px;cursor:pointer}
.fsim .rp{width:min(560px,calc(100vw - 24px))}.fsim .rp .rp-top{display:flex;flex-wrap:wrap;gap:4px 10px;font:600 12px var(--mono,monospace);color:#9fb2c8}
.fsim .rp .rp-com{display:flex;align-items:center;gap:4px}.fsim .rp .rp-lbl{color:#8aa0b8;font:600 11px var(--mono,monospace)}.fsim .rp .rp-act{color:#7ee2a4;font:700 14px var(--mono,monospace);min-width:58px}
.fsim .rp .rp-stby{background:#0b1118;color:#f2c21b;border:1px solid #33465c;border-radius:4px;font:600 13px var(--mono,monospace);padding:2px 4px;width:auto}
.fsim .rp .tb.rp-tx,.fsim .rp .tb.rp-flip{min-height:24px;padding:2px 6px;font-size:11px}.fsim .rp .rp-row{display:flex;gap:6px;margin-top:6px}
.fsim .rp .rp-ptt{flex:0 0 auto;min-height:36px;padding:6px 12px;border-radius:6px;border:1px solid #2f6db0;background:#1b3d66;color:#fff;font:600 13px var(--body,system-ui);touch-action:none}
.fsim .rp .rp-ptt.on{background:#c0392b;border-color:#e5302a}.fsim .rp .rp-inp{flex:1;min-width:0;background:#0b1118;color:#e8eef5;border:1px solid #33465c;border-radius:6px;padding:6px 8px;font:13px var(--body,system-ui)}
.fsim .rp .rp-live{min-height:0;color:#f2c21b;font:13px var(--body,system-ui)}.fsim .rp .rp-card{display:flex;gap:4px;align-items:center;margin-top:6px;flex-wrap:wrap}
.fsim .rp .fs-log .sys{color:#f2b36b}.fsim .rp .fs-log .other{color:#9aa7b4}.fsim .rp .fs-log .ground{color:#8fd3ff}.fsim .rp .fs-log .approach{color:#c9a3ff}
.fsim .fs-radio .fs-opts kbd{font:11px var(--mono,monospace);background:#2459a6;color:#fff;border-radius:3px;padding:1px 5px;margin-right:6px}
.fsim .fs-load{position:absolute;inset:0;display:grid;place-items:center;font:600 16px var(--display,system-ui);color:#cfe1f3}
@media (max-width:700px){.fsim .fs-gp{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:26px;height:150px;background:rgba(13,20,30,.72);border-radius:6px}
.fsim .fs-gp i{position:absolute;left:3px;width:20px;height:10px;background:#f05fbf;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.fsim .fs-gp b{position:absolute;left:0;right:0;top:74px;height:2px;background:#fff}
.fsim .fs-gp span{position:absolute;top:-16px;left:-8px;font:10px var(--mono,monospace);color:#9fb2c8;white-space:nowrap}
.fsim .fs-map{width:150px;height:150px}.fsim .fs-coach{max-width:calc(100vw - 24px);top:auto;bottom:8px}.fsim .fs-strip{display:none}}
`;
function ensureCss(){if(!$("#fsim-css")){const s=el("style",{id:"fsim-css"});s.textContent=CSS;document.head.appendChild(s);}}
let ui={};
let quality=(()=>{try{return localStorage.getItem("gs-sim-q")||"auto";}catch(e){return "auto";}})();
const qName=()=>quality[0].toUpperCase()+quality.slice(1);
function buildScreen(){ensureCss();if(ov)ov.remove();
  ov=el("div",{class:"fsim",role:"application","aria-label":"Flight simulator"});
  const view=el("div",{class:"view"}),pnl=el("div",{class:"pnl"}),pc=el("canvas");pnl.append(pc);ov.append(view,pnl);document.body.append(ov);
  ui={view,pnl,pc,coach:el("div",{class:"fs-coach"}),flash:el("div",{class:"fs-flash"}),tools:el("div",{class:"fs-tools"}),strip:el("div",{class:"fs-strip"}),aoa:el("div",{class:"fs-aoa",title:"Angle of attack"},el("i")),
    map:el("canvas",{class:"fs-map",width:440,height:440}),gp:el("div",{class:"fs-gp",title:"Glidepath guide built from the runway's published PAPI or VASI angle (3 degrees to the 1,000 ft markers where none is published). Cross-check against the real lights out the window."},el("span",{text:"3° GP"}),el("b"),el("i")),warn:el("div",{class:"fs-warn"}),fps:el("div",{class:"fs-fps"}),load:el("div",{class:"fs-load",text:"Loading Colorado terrain…"})};
  view.append(ui.load);FPANEL.mount(pc);
  const tb=(t,fn,cls)=>{const b=el("button",{text:t,onclick:e=>{e.stopPropagation();fn(b);}});if(cls)b.className=cls;return b;};
  ui.tools.append(tb("Pause",b=>togglePause()),tb("View",b=>{R.view=R.view==="cockpit"?"chase":"cockpit";}),tb("Map",b=>{mapOn=!mapOn;b.classList.toggle("on",mapOn);}),tb("Chart",b=>{mapStyle=mapStyle==="chart"?"relief":"chart";b.textContent=mapStyle==="chart"?"Chart":"Relief";}),
    tb("Assist",b=>{assist=!assist;b.classList.toggle("on",assist);},"on"),tb("Graphics: "+qName(),b=>{const L=["auto","high","medium","low"];quality=L[(L.indexOf(quality)+1)%4];try{localStorage.setItem("gs-sim-q",quality);}catch(e){}if(R)R.setQuality(quality);b.textContent="Graphics: "+qName();}),tb("Sound",b=>{muted=!muted;b.classList.toggle("on",!muted);if(window.FAUDIO)FAUDIO.setMuted(muted);},"on"),tb("Time 1x",b=>{timeMult=timeMult===1?2:timeMult===2?4:1;b.textContent="Time "+timeMult+"x";b.classList.toggle("on",timeMult>1);}),tb("Airport",()=>apDlg()),tb("Nav log",()=>navDlg()),tb("Radio",b=>{radioOn=!radioOn;b.classList.toggle("on",radioOn);drawRadio(true);},"on"),tb("Controls",()=>controlsDlg()),tb("Exit",()=>{if(Ls&&Ls.lesson.id==="free"&&Ls.rec&&Ls.rec.length>50&&!Ls.finished)finish(false);else exitFlight();}));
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
<tr><td>Radio</td><td><kbd>1</kbd> to <kbd>6</kbd> pick a call from the radio panel. The tower answers out loud (Voice on/off in the panel).</td></tr>
<tr><td>View</td><td><kbd>C</kbd> cockpit or outside. Drag the view with the mouse or a finger to look around; it stays where you leave it. Scroll to zoom. Double-click to look straight ahead again. <kbd>Q</kbd>/<kbd>E</kbd> also look left or right. <kbd>L</kbd> airport labels. <kbd>P</kbd> pause.</td></tr>
<tr><td>Electrical and GPS</td><td><kbd>B</kbd> master (battery and alternator), <kbd>Shift</kbd>+<kbd>B</kbd> alternator only, <kbd>U</kbd> avionics master, <kbd>Y</kbd> pitot heat, <kbd>Shift</kbd>+<kbd>Y</kbd> reset alternator field breaker, <kbd>;</kbd> electrical switch panel. <kbd>J</kbd> GPS window, <kbd>Shift</kbd>+<kbd>J</kbd> direct-to nearest suitable airport. The panel strip also has MSTR and AVN buttons you can click.</td></tr>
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
      r.results.push({say:q.label||"Recognize the failure",score:o.ok?1:0,grade:true,detail:o.ok?"Correct":"Missed: "+q.a[0]});card.querySelectorAll(".row button").forEach(b=>b.disabled=true);
      fb.append(el("p",{class:o.ok?"pass":"fail",text:o.ok?"Correct.":"Not quite."}),el("p",{text:q.why}),el("div",{class:"row"},el("button",{class:"btn mag",text:"Continue flying",onclick:()=>{closeDlg();paused=false;nextStep(r);}})));}}))),fb);
    dialog(card);return;}
  if(st.enter)try{st.enter(sim,r.c,r);}catch(e){}
  if(st.set)try{st.set(sim,r.c,r);}catch(e){}
  flash(st.say.split(".")[0]+".",2200);}
function tickRunner(r,dt){const L=r.lesson,st=L.steps[r.stepIdx];if(!st)return;const c=r.c;c.time+=dt;c.dt=dt;
  if(st.tick)st.tick(sim,c,r);if(L.watch)try{L.watch(sim,r);}catch(e){}
  if(st.track){c.acc=(c.acc||0)+dt;if(c.acc>=0.1){c.acc=0;c.n++;for(const k in st.track){const v=paramVal(k,sim,r);if(!c.samples[k])c.samples[k]=0;if(inTol(k,st.track[k],v))c.samples[k]++;}}}
  /* ACS grading: sample only once the maneuver is established; record time within tolerance and the worst excursion */
  if(st.acs){if(!c.est&&(!st.acs.est||st.acs.est(sim,c,r)))c.est=true;c.acc2=(c.acc2||0)+dt;if(c.est&&c.acc2>=0.1){c.acc2=0;c.an=(c.an||0)+1;c.as=c.as||{};
    for(const k in st.acs.tol){const spec=st.acs.tol[k],v=paramVal(k,sim,r),q=c.as[k]||(c.as[k]={in:0,worst:0,sign:0});if(inTol(k,spec,v))q.in++;const ex=acsExcess(k,spec,v);if(ex.e>q.worst){q.worst=ex.e;q.sign=ex.s;}}}}
  let done=false,timeout=false;
  if(st.secs!=null){done=c.time>=st.secs;if(st.stopIf&&st.stopIf(sim,c,r))done=true;}
  else if(st.until){done=!!st.until(sim,c,r);if(!done&&st.max&&c.time>st.max){done=true;timeout=true;}}
  if(done){c.done=!timeout;let score=null;
    if(st.score)score=st.score(c,sim,r);else if(st.track&&c.n&&Object.keys(st.track).length){score=Math.min(...Object.keys(st.track).map(k=>(c.samples[k]||0)/c.n));}
    if(timeout)score=Math.min(score==null?0:score,0.3);
    const graded=timeout&&!st.optional?true:st.grade!=null?!!st.grade:!!st.track&&st.secs!=null&&st.grade!==false;
    const det=st.track&&c.n&&Object.keys(st.track).length?Object.keys(st.track).map(k=>PNAME[k]+" "+Math.round((c.samples[k]||0)/c.n*100)+"% within "+tolText(k,st.track[k])).join("; "):timeout?"Ran out of time":"";
    if(st.acs){const ar=acsResult(st,c);if(timeout){ar.sat=false;ar.lines.push("Not completed in time.");}if(st.acs.extra){const ex=st.acs.extra(sim,c,r);if(ex){if(ex.bad)ar.sat=false;ar.lines.push(ex.m);}}r.results.push({say:st.acs.task+" "+st.acs.name+". ",score:ar.sat?1:0.5,grade:true,detail:(ar.sat?"Satisfactory. ":"Unsatisfactory. ")+ar.lines.join(" "),acs:ar});r.acsTasks=(r.acsTasks||[]).concat([ar]);if(st.landing)assessLanding(r);nextStep(r);return;}
    r.results.push({say:st.say,score,grade:graded&&score!=null,detail:det+(timeout?" (timed out)":"")});
    if(st.landing)assessLanding(r);
    nextStep(r);}}
/* how far beyond the tolerance a value is (0 inside), and which side */
function acsExcess(k,spec,v){const t=spec[0];switch(k){case"alt":case"bank":case"bankAbs":case"vsi":{const d=v-t;return {e:Math.max(0,Math.abs(d)-spec[1]),s:Math.sign(d)};}
  case"hdg":{const d=((v-t+540)%360)-180;return {e:Math.max(0,Math.abs(d)-spec[1]),s:Math.sign(d)};}
  case"ias":return v>t+spec[1]?{e:v-t-spec[1],s:1}:v<t-spec[2]?{e:t-spec[2]-v,s:-1}:{e:0,s:0};}return {e:inTol(k,spec,v)?0:1,s:0};}
/* this course's reading of the ACS: a brief excursion that is promptly corrected is acceptable; a sustained one, or one past one and a half times the tolerance, is not */
function acsResult(st,c){const A=st.acs,out={task:A.task,name:A.name,sat:true,lines:[]};if(!c.an){out.sat=false;out.lines.push("Never established: the maneuver wasn't flown long enough to evaluate.");return out;}
  const U={alt:" ft",hdg:"°",ias:" kt",bank:"°",bankAbs:"°",vsi:" fpm"},side={alt:["high","low"],ias:["fast","slow"],hdg:["right","left"],bank:["steep","shallow"],bankAbs:["steep","shallow"]};
  for(const k in A.tol){const q=c.as&&c.as[k]||{in:0,worst:0,sign:0},pct=q.in/c.an,tol=A.tol[k],lim=k==="ias"?Math.max(tol[1],tol[2]):tol[1];const bad=pct<0.85||q.worst>0.5*lim;if(bad)out.sat=false;
    const sd=side[k]?(q.sign>0?side[k][0]:side[k][1]):"";out.lines.push(PNAME[k]+": "+Math.round(pct*100)+"% within "+tolText(k,tol)+(q.worst>0.5?", worst "+Math.round(q.worst)+U[k]+" beyond"+(sd?" ("+sd+")":""):", never outside")+".");}
  return out;}
function assessLanding(r){const t=sim.lastTouch;if(!t){return;}const e=r.rw;let msgs=[],ok=true;
  msgs.push("Touchdown at "+Math.round(t.vs)+" fpm"+(t.vs>600?": hard.":t.vs>350?": firm.":": smooth."));if(t.vs>600)ok=false;
  if(e&&t.rwId&&t.rwId.r===e.R.r){const along=((t.x-e.x)*e.ux+(t.z-e.z)*e.uz-(e.dt||0))/FT,lat=(-(t.x-e.x)*e.uz+(t.z-e.z)*e.ux)/FT;const beyond=Math.round(along-1000);
    msgs.push("Touched down "+Math.round(along)+" ft past the threshold, "+(beyond>=0?beyond+" ft beyond":Math.abs(beyond)+" ft short of")+" the 1,000 ft aim point, "+Math.round(Math.abs(lat))+" ft "+(lat>0?"right":"left")+" of centerline.");
    if(beyond<-200||beyond>400){ok=false;msgs.push("ACS normal landing: within 400 ft beyond the aim point.");}
    const drift=hd(t.track,t.hdg);msgs.push("Drift at touchdown "+Math.round(drift)+"°"+(drift>5?": the airplane was moving sideways. Use more sideslip.":"."));if(drift>5)ok=false;}
  else if(e&&!r.lesson.landAnywhere){ok=false;msgs.push(t.rw?"Landed on the wrong runway.":"Landed off the runway.");}
  else if(t.rw){msgs.push("Landed on a runway.");}else{msgs.push("Landed off airport.");}
  r.landing={ok,msgs};r.results.push({say:"Landing",score:ok?1:0.4,grade:!!e,detail:msgs.join(" ")});}
function finish(crashed){if(!Ls||Ls.finished)return;Ls.finished=true;paused=true;const L=Ls.lesson;if(Ls.graded){debrief(crashed,Ls.lastPass,Ls.lastPct);return;}Ls.graded=true;
  if(window.FSCEN)try{FSCEN.onFinish(Ls,crashed);}catch(e){console.warn(e);}
  if(window.FATC&&FATC.state()&&FATC.state().full){const cr=FATC.commsResult();if(cr){if(FATC.state().atisCard===false)cr.lines.push("ATIS card had errors.");Ls.results.push({say:cr.task+" "+cr.name+". ",score:cr.sat?1:0.5,grade:true,detail:(cr.sat?"Satisfactory. ":"Unsatisfactory. ")+cr.lines.join(" "),acs:cr});Ls.acsTasks=(Ls.acsTasks||[]).concat([cr]);}}
  else if(window.FATC&&FATC.state()&&L.atc&&L.atc.required){const sc=FATC.score();const ok=sc.contact||sc.announced.length>=2;Ls.results.push({say:"Radio work",score:ok?1:0,grade:true,detail:(sc.heardAtis?"Listened to ATIS. ":"Didn't check ATIS. ")+sc.calls+" calls made."});}
  const graded=Ls.results.filter(x=>x.grade);const avg=graded.length?graded.reduce((a,x)=>a+x.score,0)/graded.length:(crashed?0:1);
  let pass=!crashed&&graded.every(x=>x.score>=0.8)&&(!L.grade||L.grade(Ls))&&!Ls.notes.some(n=>n.bad);
  if(L.id==="free")pass=!crashed;
  const pct=Math.round(avg*100);
  /* save and grade the topics */
  const api=GS.api;if(api&&L.id!=="free"){const st=api.state();st.flights=st.flights||{};const f=st.flights[L.id]||{n:0,best:0};f.n++;f.last=pct;f.best=Math.max(f.best,pass?pct:Math.min(pct,f.best||0));f.passed=f.passed||pass;f.at=Date.now();st.flights[L.id]=f;
    (L.topics||[]).forEach(id=>{if(!api.C[id])return;if(pass)api.grade(id,"first");else api.grade(id,"miss","Flight lesson \""+L.title+"\": "+(crashed||Ls.results.filter(x=>x.grade&&x.score<0.8).map(x=>x.say.split(".")[0]).slice(0,2).join("; ")||"see the debrief"));});api.save();}
  if(api&&Ls.acsTasks&&Ls.acsTasks.length){const st=api.state();st.acs=st.acs||{};Ls.acsTasks.forEach(t=>{const e=st.acs[t.task]||{name:t.name,n:0,sat:0};e.n++;if(t.sat)e.sat++;e.last=t.sat;e.at=Date.now();e.note=t.lines.join(" ");st.acs[t.task]=e;});api.save();}
  if(window.FWEAK)try{FWEAK.fromLesson(Ls,pass,pct,crashed);}catch(e){console.warn(e);}
  Ls.lastPass=pass;Ls.lastPct=pct;debrief(crashed,pass,pct);}
function debrief(crashed,pass,pct){const L=Ls.lesson,api=GS.api;Ls.crashMsg=crashed;
  const tbl=el("table",null,Ls.results.filter(x=>x.grade||x.detail).map(x=>el("tr",null,el("td",{text:x.acs?x.acs.task+" "+x.acs.name:x.say.split(".")[0]}),el("td",{style:"white-space:nowrap",class:x.grade?(x.score>=0.8?"pass":"fail"):"",text:x.acs?(x.acs.sat?"Sat":"Unsat"):x.grade?Math.round(x.score*100)+"%":""}),el("td",{class:"small",text:(x.acs?x.detail.replace(/^(Uns|S)atisfactory\. /,""):x.detail)||""}))));
  /* the examiner's summary on a mock checkride */
  let exam=null;if(Ls.acsTasks&&Ls.acsTasks.length){const bad=Ls.acsTasks.filter(t=>!t.sat),land=Ls.landing;const items=bad.map(t=>t.task+" "+t.name).concat(land&&!land.ok?["the landing"]:[]);
    exam=el("p",{style:"margin:8px 0;padding:10px 12px;background:#f3f6fa;border-radius:8px",text:crashed?"The flight ended before the test was complete.":items.length?"Examiner: \"I can't sign you off today. Let's look at "+items.slice(0,3).join(", ")+(items.length>3?" and "+(items.length-3)+" more":"")+". Everything else was to standard. Practice those and we'll fly again.\"":"Examiner: \"Congratulations. Every task was to ACS standards.\""});}
  const prof=el("canvas",{width:700,height:180,style:"width:100%;height:auto;border:1px solid #cdd4cb;border-radius:6px;background:#fff;margin-top:10px"});
  const ask=el("div");
  const card=el("div",{class:"card"},el("h2",{text:crashed?"Flight ended: "+crashed:L.id==="free"?"Flight complete":Ls.acsTasks&&Ls.acsTasks.length?(pass?"Mock checkride: satisfactory":"Mock checkride: not yet"):pass?"Lesson passed":"Not yet"}),el("p",{class:"where",text:L.title+(L.id==="free"?"":" · "+pct+"%")}),
    L.acs?el("div",{class:"acs",text:L.acs}):null,exam,
    Ls.notes.length?el("ul",null,Ls.notes.map(n=>el("li",{class:n.bad?"note-bad":"",text:n.m}))):null,tbl,
    el("p",{class:"small",style:"margin-top:10px;color:#55627a",text:"Profile: your altitude (blue) over the terrain below you (brown), for the whole flight."}),prof,
    L.topics&&L.topics.length&&api?el("p",{class:"small",style:"margin-top:10px"},"Course topics: ",L.topics.filter(id=>api.C[id]).map((id,i)=>[i?", ":"",el("a",{href:"#",text:api.C[id].t,onclick:e=>{e.preventDefault();exitFlight();api.review(id);}})]).flat()," ",pass?"(marked as practiced)":"(added to Re-teach)"):null,
    ask,
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Fly it again",onclick:()=>{closeDlg();restart();}}),
      api&&api.ai?el("button",{class:"btn",text:"Ask the instructor about this flight",onclick:()=>api.ai(ask,"Flight debrief","Debrief my simulator flight. Lesson: "+L.title+" at "+(L.where||"")+". Result: "+(crashed||(pass?"passed":"not passed"))+" "+pct+"%. Step results: "+Ls.results.map(x=>x.say.split(".")[0]+" "+(x.score!=null?Math.round(x.score*100)+"%":"")+" "+(x.detail||"")).join(" | ")+". Notes: "+Ls.notes.map(n=>n.m).join(" ")+". "+(window.FREVIEW?FREVIEW.aiText(Ls):"")+" Explain what most likely went wrong in my technique, the aerodynamics behind it, and one thing to do differently next time. Keep it short.")}):null,
      Ls.rec&&Ls.rec.length>10?el("button",{class:"btn",text:"Watch the replay",onclick:()=>startReplay()}):null,
      el("button",{class:"btn",text:"Back to lessons",onclick:()=>exitFlight()})));
  dialog(card);drawProfile(prof);if(window.FREVIEW)try{FREVIEW.debrief(card,prof,Ls,{crashed,pass,pct});}catch(e){console.warn(e);}}
function drawProfile(cv){const g=cv.getContext("2d"),lg=Ls.log;if(lg.length<2)return;const W=cv.width,H=cv.height;let dist=[0];for(let i=1;i<lg.length;i++)dist.push(dist[i-1]+Math.hypot(lg[i].x-lg[i-1].x,lg[i].z-lg[i-1].z));
  const D=dist[dist.length-1]||1,hs=lg.map(p=>p.a).concat(lg.map(p=>p.g));const lo=Math.min(...hs)-200,hi=Math.max(...hs)+200;const X=d=>40+d/D*(W-50),Y=h=>H-20-(h-lo)/(hi-lo)*(H-30);
  g.fillStyle="#b59a6e";g.beginPath();g.moveTo(X(0),H-20);lg.forEach((p,i)=>g.lineTo(X(dist[i]),Y(p.g)));g.lineTo(X(D),H-20);g.fill();
  g.strokeStyle="#2459a6";g.lineWidth=2.5;g.beginPath();lg.forEach((p,i)=>i?g.lineTo(X(dist[i]),Y(p.a)):g.moveTo(X(0),Y(p.a)));g.stroke();
  g.fillStyle="#55627a";g.font="11px monospace";[lo+200,(lo+hi)/2,hi-200].forEach(h=>{g.fillText(Math.round(h/100)*100+"",2,Y(h)+4);});g.fillText((D/NM).toFixed(1)+" NM",W-50,H-5);}
/* ---------- the loop ---------- */
function frame(ts){raf=requestAnimationFrame(frame);let dt=Math.min(0.2,(ts-last)/1000||0);last=ts;if(!sim||!R)return;
  const act=FINPUT.apply(sim,dt,R);
  if(act.pause)togglePause();if(act.view)R.view=R.view==="cockpit"?"chase":"cockpit";if(act.labels)R.labels=!R.labels;
  if(sim.multi){if(act.gear){if(sim.ac.gear!=="retract")flash("This airplane has fixed gear",1200);else if(sim.wow&&sim.ctl.gearDown)flash("Gear stays down on the ground (squat switch)",1500);else{sim.ctl.gearDown=!sim.ctl.gearDown;flash(sim.ctl.gearDown?"Gear DOWN":"Gear UP",1200);}}
    if(act.cowl){if(!sim.ac.cowl)flash("No cowl flaps on this airplane",1200);else{sim.ctl.cowl=sim.ctl.cowl>0.75?0:sim.ctl.cowl>0.25?1:0.5;flash("Cowl flaps "+(sim.ctl.cowl>0.75?"OPEN":sim.ctl.cowl>0.25?"HALF":"CLOSED"),1200);}}
    if(act.sel){const n=sim.engs.length;if(n<2)flash("Single engine: levers move together",1200);else{sim.ctl.sel=sim.ctl.sel>=n-1?-1:sim.ctl.sel+1;flash("Levers: "+(sim.ctl.sel<0?"BOTH engines":sim.ctl.sel===0?"LEFT engine":"RIGHT engine"),1400);}}}
  if(act.flapDown)sim.ctl.flapIdx=Math.min(3,sim.ctl.flapIdx+1);if(act.flapUp)sim.ctl.flapIdx=Math.max(0,sim.ctl.flapIdx-1);if(act.carb){sim.ctl.carbHeat=!sim.ctl.carbHeat;flash(sim.ctl.carbHeat?"Carb heat ON":"Carb heat OFF",1200);}
  if(act.radio!=null&&window.FATC&&FATC.state()){const o=FATC.options()[act.radio];if(o){FATC.call(o.k);drawRadio(true);}}
  if(act.obs&&Ls){Ls.obs=(Ls.obs+act.obs+360)%360;}if(act.nav&&Ls){const vs=nearVors();const i=vs.findIndex(v=>v.id===Ls.navId);Ls.navId=vs[(i+1)%vs.length].id;flash("NAV: "+navLabel(),1400);}
  if(replay){stepReplay(dt);R.frame(sim,dt);FPANEL.draw(sim,{obs:Ls?Ls.obs:0,vor:{dots:0,flag:"OFF"},navLabel:""});return;}
  if(!paused){const mdt=dt*(Ls&&Ls.lesson.id!=="free"&&!Ls.lesson.route&&Ls.lesson.noCompress?1:timeMult);sim.step(mdt);dt=mdt;if((sim.multi?!sim.out.running:!sim.eng.running)&&sim.ctl.thr>0.5&&sim.eng.why!=="engine failure"&&Math.random()<dt*0.5&&sim.tryRestart())flash("Engine restarted",1500);
    if(window.FATC&&FATC.state())FATC.update(dt);if(window.FELEC)FELEC.update(sim,dt);
    if(Ls){record(dt);Ls.vor=sim.vor(FWORLD.vor(Ls.navId),Ls.obs);trackNav(Ls,sim);tickRunner(Ls,dt);Ls.logT=(Ls.logT||0)+dt;if(Ls.logT>1){Ls.logT=0;Ls.log.push({x:sim.pos[0],z:sim.pos[2],a:sim.pos[1]/FT,g:sim.fieldElev/FT});}
      globalWatch(dt);}
    if(sim.crashed&&Ls&&!Ls.finished){flash(sim.crashed,3000);setTimeout(()=>finish(sim.crashed),1200);}}
  R.frame(sim,paused?0:dt);
  FPANEL.draw(sim,{obs:Ls?Ls.obs:0,vor:Ls&&Ls.vor?Ls.vor:{dots:0,flag:"OFF"},navLabel:navLabel()});
  hud(dt);updAudio(dt);drawRadio(false);if(window.FTAB)FTAB.frame(dt);
  if(R.pending>0&&ui.load.isConnected&&Ls&&Ls.loading){}}
function nearVors(){return FWORLD.vors.slice().sort((a,b)=>Math.hypot(a.x-sim.pos[0],a.z-sim.pos[2])-Math.hypot(b.x-sim.pos[0],b.z-sim.pos[2])).slice(0,6);}
function navLabel(){if(!Ls||!Ls.navId)return "NAV –";const v=FWORLD.vor(Ls.navId);return v?v.id+" "+v.mhz:"";}
function globalWatch(dt){const o=sim.out,L=Ls.lesson;
  if(window.FFAIL)try{FFAIL.update(sim,dt,Ls);}catch(e){}
  if(window.FCOACH)try{FCOACH.update(sim,dt,Ls);}catch(e){console.warn(e);}
  if(window.FDEMO)try{FDEMO.update(sim,dt,Ls);}catch(e){console.warn(e);}
  if(o.flapSet>10&&sim.inst.ias>87&&o.flaps>10)Ls.note("Flaps beyond 10° above 85 knots (Vfe). That can damage the flaps.",true);
  if(sim.inst.ias>163)Ls.note("Exceeded Vne, the never exceed speed (163 knots).",true);
  if(o.g>3.8&&!o.wow&&o.agl>15)Ls.note("Load factor reached "+o.g.toFixed(1)+" g, above the 3.8 g normal category limit.",true);
  if(L.noStall&&o.stalled>0.3)Ls.note("Unintended stall.",true);
  /* coaching nudges */
  const cz=Ls.cz=Ls.cz||{};const nudge=(k,cond,msg)=>{if(cond){cz[k]=(cz[k]||0)+dt;if(cz[k]>2.5&&!(cz[k+"t"]>0)){flash(msg);cz[k+"t"]=8;}}else cz[k]=0;if(cz[k+"t"]>0)cz[k+"t"]-=dt;};
  nudge("ball",o.ball>0.07&&!o.wow,"Step on the ball: right rudder");nudge("ballL",o.ball<-0.07&&!o.wow,"Step on the ball: left rudder");
  nudge("slow",!o.wow&&sim.inst.ias<1.15*48&&o.flapSet<20&&!o.stalled,"Airspeed is getting low");
  nudge("terr",!o.wow&&o.agl<400&&o.vs<-400&&!(Ls.rw&&Math.abs(Ls.lat(sim))<300),"Terrain. Pull up");
  /* real airspace: Class B needs a clearance (this sim never issues one), Class C needs two-way contact with approach */
  if(!o.wow){Ls.asT=(Ls.asT||0)+dt;if(Ls.asT>0.5){Ls.asT=0;const alt=sim.pos[1]/FT,here=FWORLD.airspaceAt(sim.pos[0],sim.pos[2],alt);Ls.inB=here.find(a=>a.c==="B")||null;Ls.inC=here.find(a=>a.c==="C")||null;
    const near=!Ls.inB&&FWORLD.airspaceAt(sim.pos[0],sim.pos[2],alt+500).find(a=>a.c==="B");Ls.nearB=near||null;
    if(Ls.inB&&!Ls.flagB){Ls.flagB=true;Ls.note("Entered the Denver Class B airspace ("+Ls.inB.loFt.toLocaleString()+" to "+Ls.inB.hiFt.toLocaleString()+" ft MSL here) without a clearance. Real pilots need \"cleared into the Class B\" from Denver Approach first. Descend below the shelf or turn away.",true);}
    if(Ls.inC&&!Ls.flagC){Ls.flagC=true;Ls.note("Entered the Colorado Springs Class C. Two-way radio contact with approach is required first.",false);}}}
  else{Ls.inB=null;Ls.nearB=null;}}
function hud(dt){const o=sim.out,I=sim.inst;ui.hudT=(ui.hudT||0)+dt;if(ui.hudT<0.1&&dt)return;ui.hudT=0;
  const st=Ls&&Ls.lesson.steps[Ls.stepIdx];
  if(Ls&&st&&st.say){ui.coach.hidden=false;ui.coach.textContent="";ui.coach.append(el("h4",{text:Ls.lesson.title+"  ·  step "+(Ls.stepIdx+1)+" of "+Ls.lesson.steps.length}),el("div",{class:"fs-say",text:st.say}));
    if(st.track&&assist){const t=el("div",{class:"fs-trk"});for(const k in st.track){const v=paramVal(k,sim,Ls),ok=inTol(k,st.track[k],v);
        const vs=k==="hdg"?String(Math.round(v)).padStart(3,"0")+"°":k==="ball"?(Math.abs(v)<0.04?"centered":v>0?"right":"left"):k==="cl"?Math.round(v)+" m":k==="cdi"?v.toFixed(1):fmt(v);
        t.append(el("span",{text:PNAME[k]}),el("span",{class:ok?"ok":"bad",text:vs+"   target "+tolText(k,st.track[k])}));}ui.coach.append(t);}
    if(st.secs)ui.coach.append(el("div",{class:"small",style:"margin-top:4px;color:#9fb2c8",text:Math.max(0,Math.ceil(st.secs-Ls.c.time))+" s"}));}
  else if(Ls&&Ls.lesson.id==="free"){ui.coach.hidden=false;ui.coach.textContent="";ui.coach.append(el("h4",{text:"Free flight"}),el("div",{class:"fs-say",text:Ls.lesson.where}));}
  else ui.coach.hidden=true;
  ui.strip.textContent="";ui.strip.hidden=!assist;if(assist){const w=sim.wind,wv=Math.round(w.kt);[["IAS",fmt(I.ias)+" kt"],["GS",fmt(o.gs)+" kt"],["ALT",fmt(I.alt)],["AGL",fmt(Math.max(0,o.agl))],["VS",fmt(o.vs)],["HDG",String(Math.round(o.hdg)).padStart(3,"0")],["DA",fmt(Math.round(o.da/100)*100)],["WIND",wv?String(Math.round((w.from-sim.magVar+360)%360)).padStart(3,"0")+"/"+wv:"calm"],["OAT",Math.round(o.oat)+"°C"]].concat(Ls&&Ls.lesson.route&&Ls.lesson.route[Ls.wp||1]?(()=>{const b=Ls.lesson.route[Ls.wp||1],d=Math.hypot(b.x-sim.pos[0],b.z-sim.pos[2])/NM,brg=(Math.atan2(b.x-sim.pos[0],-(b.z-sim.pos[2]))*180/Math.PI-sim.magVar+360)%360;return [["NEXT",b.n+" "+String(Math.round(brg)).padStart(3,"0")+"° "+d.toFixed(1)+" NM"+(o.gs>30?" "+fmtT(d/o.gs*60):"")]];})():[]).forEach(([k,v])=>ui.strip.append(el("div",null,el("b",{text:k}),v)));}
  ui.aoa.hidden=!assist;const ratio=Math.max(0,Math.min(1,(sim.aero.alpha-(-0.05))/(sim.aero.crit+0.05)));ui.aoa.firstChild.style.height=(ratio*100)+"%";ui.aoa.firstChild.style.background=ratio>0.9?"#ff5c4d":ratio>0.75?"#f2c21b":"#7ee2a4";
  ui.warn.textContent=o.stalled>0.3?"STALL":Ls&&Ls.inB?"CLASS B: NO CLEARANCE":Ls&&Ls.nearB?"CLASS B SHELF "+Ls.nearB.loFt.toLocaleString():"";ui.warn.classList.toggle("fs-amber",!(o.stalled>0.3)&&!!(Ls&&(Ls.inB||Ls.nearB)));
  {const e=approachRw();ui.gp.hidden=!assist||!e;if(e){const dev=e.angle-e.target;const lab=(e.vg?e.vg.t+" ":"GP ")+e.target.toFixed(1)+"°";if(ui.gp.firstChild.textContent!==lab)ui.gp.firstChild.textContent=lab;ui.gp.lastChild.style.top=(70+Math.max(-7,Math.min(7,-dev/0.15))*9.5)+"px";}}
  if(R&&R.stats&&R.stats.fps){const q=R.q;ui.fps.textContent=Math.round(R.stats.fps)+" fps, "+q.pr.toFixed(2)+"x"+(q.trees?"":", no trees")+(q.radDrop?", short terrain range":"")+(q.auto?", auto":"");}
  ui.map.hidden=!mapOn;if(mapOn)drawMap();}
function drawMap(){const c=ui.map,g=c.getContext("2d"),W=c.width,H=c.height,b=FWORLD.T.base;const span=[60000,30000,120000][mapScale]||60000,px=W/span;
  g.fillStyle="#333";g.fillRect(0,0,W,H);g.save();g.translate(W/2,H/2);
  const base=mapStyle==="chart"&&chart?chart:relief;if(base){const sx=(sim.pos[0]-b.x0)/b.step-span/2/b.step,sz=(sim.pos[2]-b.z0)/b.step-span/2/b.step;g.imageSmoothingEnabled=true;g.drawImage(base,sx,sz,span/b.step,span/b.step,-W/2,-H/2,W,H);}
  const P=(x,z)=>[(x-sim.pos[0])*px,(z-sim.pos[2])*px];
  g.lineCap="round";FWORLD.rws.forEach(R=>{const [a,b2]=P(R.lx,R.lz),[c2,d]=P(R.r.hx,R.r.hz);if(Math.abs(a)>W||Math.abs(b2)>H)return;g.strokeStyle="#16233a";g.lineWidth=Math.max(3,R.hw*2*px);g.beginPath();g.moveTo(a,b2);g.lineTo(c2,d);g.stroke();});
  g.font="bold 20px sans-serif";g.textAlign="left";FWORLD.airports.forEach(a=>{const [x,z]=P(a.x,a.z);if(Math.abs(x)>W/2||Math.abs(z)>H/2)return;const tw=window.FATC&&FATC.towered(a);const col=tw?"#2459a6":"#b0237d";
    g.strokeStyle=col;g.lineWidth=4;g.beginPath();g.arc(x,z,13,0,7);g.stroke();g.fillStyle=col;g.fillText(a.id,x+16,z-8);g.font="15px sans-serif";g.fillText(Math.round(a.elev)+(tw?" CT":""),x+16,z+10);g.font="bold 20px sans-serif";});
  g.font="bold 16px sans-serif";FWORLD.vors.forEach(v=>{const [x,z]=P(v.x,v.z);if(Math.abs(x)>W/2||Math.abs(z)>H/2)return;g.strokeStyle="#2459a6";g.lineWidth=2;g.beginPath();g.arc(x,z,9,0,7);g.stroke();g.fillStyle="#2459a6";g.fillText(v.id,x+11,z+16);});
  if(Ls&&Ls.lesson.route){g.strokeStyle="#b0237d";g.lineWidth=4;g.beginPath();Ls.lesson.route.forEach((w,i)=>{const [x,z]=P(w.x,w.z);i?g.lineTo(x,z):g.moveTo(x,z);});g.stroke();
    g.font="bold 16px sans-serif";Ls.lesson.route.forEach((w,i)=>{const [x,z]=P(w.x,w.z);g.fillStyle=i===(Ls.wp||1)?"#b0237d":"#fff";g.strokeStyle="#b0237d";g.lineWidth=3;g.beginPath();g.arc(x,z,7,0,7);g.fill();g.stroke();g.fillStyle="#16233a";g.fillText(w.n,x+10,z+18);});}
  g.rotate(sim.out.hdgT*Math.PI/180);g.fillStyle="#fff";g.strokeStyle="#000";g.lineWidth=2;g.beginPath();g.moveTo(0,-16);g.lineTo(10,12);g.lineTo(0,6);g.lineTo(-10,12);g.closePath();g.fill();g.stroke();g.restore();
  g.fillStyle="rgba(0,0,0,.6)";g.fillRect(0,H-30,W,30);g.fillStyle="#fff";g.font="16px monospace";const nr=nearestAps(1)[0];g.fillText("N↑ "+Math.round(span/NM)+" NM  ·  nearest "+(nr?nr.a.id+" "+String(Math.round(nr.brg)).padStart(3,"0")+"° "+nr.d.toFixed(1)+" NM":""),8,H-10);}
/* the runway end you're lined up on, if any, and your angle above its 1,000 ft aim point */
function approachRw(){if(!sim||sim.wow)return null;let best=null;for(const R of FWORLD.rws){if(!R.paved)continue;for(const end of ["le","he"]){const e=FWORLD.rwEnd(R.ap.id,R.r[end]);if(!e)continue;
  const aim=(e.dt||0)+(e.vg?(e.vg.t==="PAPI"?300:285):305);const ax=e.x+e.ux*aim,az=e.z+e.uz*aim;const dx=sim.pos[0]-ax,dz=sim.pos[2]-az;const along=-(dx*e.ux+dz*e.uz),lat=Math.abs(-dx*e.uz+dz*e.ux);
  if(along<300||along>11000||lat>along*0.2+150)continue;if(Math.abs(((sim.out.hdgT-e.hdgT+540)%360)-180)>40)continue;const ang=Math.atan2(sim.pos[1]-e.e,along)*180/Math.PI;if(!best||along<best.along)best={angle:ang,along,target:e.vg?e.vg.ang:3,vg:e.vg};}}return best;}
function nearestAps(n){return FWORLD.airports.map(a=>{const d=Math.hypot(a.x-sim.pos[0],a.z-sim.pos[2])/NM,brg=(Math.atan2(a.x-sim.pos[0],-(a.z-sim.pos[2]))*180/Math.PI-sim.magVar+360)%360;return {a,d,brg};}).sort((p,q)=>p.d-q.d).slice(0,n);}
/* ---------- flight recorder and replay ---------- */
function record(dt){if(!Ls||replay)return;Ls.recT=(Ls.recT||0)+dt;if(Ls.recT<0.1)return;Ls.recT=0;Ls.rec=Ls.rec||[];if(Ls.rec.length>36000)return;
  const c=sim.ctl,I=sim.inst;Ls.rec.push({t:sim.t,p:sim.pos.slice(),q:sim.q.slice(),v:sim.vel.slice(),w:sim.w.slice(),c:[c.ail,c.elev,c.rud,c.thr,c.flap,c.flapIdx,c.trim,c.mix,c.brake],su:[sim.surf.ail,sim.surf.elev,sim.surf.rud],rpm:sim.eng.rpm,i:[I.ias,I.alt,I.vsi,I.hdg,I.ai.p,I.ai.b],wow:sim.wow,f:sim.fuel});}
let replay=null;
function startReplay(){if(!Ls||!Ls.rec||Ls.rec.length<5)return;closeDlg();const rec=Ls.rec;replay={i:0,t:rec[0].t,speed:1,play:true};R.view="chase";
  const bar=el("div",{class:"fs-radio",style:"left:50%;transform:translateX(-50%);bottom:12px;width:min(640px,calc(100vw - 24px));display:flex;gap:8px;align-items:center;flex-wrap:wrap"});
  const slider=el("input",{type:"range",min:0,max:rec.length-1,value:0,style:"flex:1;min-width:160px","aria-label":"Replay position"});slider.oninput=()=>{replay.i=+slider.value;replay.t=rec[replay.i].t;};
  const play=el("button",{class:"tb",text:"Pause",onclick:()=>{replay.play=!replay.play;play.textContent=replay.play?"Pause":"Play";}});
  const sp=el("button",{class:"tb",text:"1x",onclick:()=>{replay.speed=replay.speed===1?4:replay.speed===4?10:1;sp.textContent=replay.speed+"x";}});
  const vw=el("button",{class:"tb",text:"View",onclick:()=>{R.view=R.view==="cockpit"?"chase":"cockpit";}});
  const tm=el("span",{class:"mono",style:"color:#9fb2c8;min-width:56px"});
  const done=el("button",{class:"tb",text:"Back to debrief",onclick:()=>{bar.remove();replay=null;Ls.finished=false;finish(Ls.crashMsg||false);}});
  bar.append(el("b",{text:"Replay",style:"color:#f05fbf"}),play,sp,vw,slider,tm,done);ui.view.append(bar);replay.bar=bar;replay.slider=slider;replay.tm=tm;}
function stepReplay(dt){const rec=Ls.rec;if(replay.play){replay.t+=dt*replay.speed;while(replay.i<rec.length-2&&rec[replay.i+1].t<=replay.t)replay.i++;if(replay.i>=rec.length-2)replay.play=false;}
  const r=rec[replay.i];sim.pos=r.p.slice();sim.q=r.q.slice();sim.vel=r.v.slice();sim.w=r.w.slice();const c=sim.ctl;[c.ail,c.elev,c.rud,c.thr,c.flap,c.flapIdx,c.trim,c.mix,c.brake]=r.c;[sim.surf.ail,sim.surf.elev,sim.surf.rud]=r.su;
  sim.eng.rpm=r.rpm;sim.wow=r.wow;sim.fuel=r.f;sim.fieldElev=FWORLD.ground(sim.pos[0],sim.pos[2]).h;sim.update(0);const I=sim.inst;[I.ias,I.alt,I.vsi,I.hdg]=r.i;I.ai={p:r.i[4],b:r.i[5]};
  replay.slider.value=replay.i;replay.tm.textContent=fmtT((r.t-rec[0].t)/60);}
/* ---------- navigation log ---------- */
function planLog(L,s){if(!L.route)return null;const W=FWORLD,FTm=0.3048;const cr=L.cruise||{ias:100,alt:12500,thr:0.86};
  const A=FSIM.atmo(cr.alt*FTm,s.dT,s.qnh),tas=cr.ias/Math.sqrt(A.sigma);const wf=s.wind.from,wk=s.wind.kt;
  const dens=A.sigma,hp=180*Math.max(0,dens-(1-dens)/7.55)*(0.06+0.94*cr.thr)*0.97,gph=Math.max(1,hp*0.45/6);
  const legs=[];let tot=0,totF=0;for(let i=1;i<L.route.length;i++){const a=L.route[i-1],b=L.route[i];const dist=Math.hypot(b.x-a.x,b.z-a.z)/NM;
    const tc=(Math.atan2(b.x-a.x,-(b.z-a.z))*180/Math.PI+360)%360;const wa=(wf-tc)*Math.PI/180;const wca=Math.asin(Math.max(-1,Math.min(1,wk*Math.sin(wa)/tas)))*180/Math.PI;
    const th=(tc+wca+360)%360,mv=W.magVarAt(b.x,b.z),mh=(th-mv+360)%360,gs=tas*Math.cos(wca*Math.PI/180)-wk*Math.cos(wa);const ete=dist/Math.max(30,gs)*60,fuel=gph*ete/60;tot+=ete;totF+=fuel;
    legs.push({from:a.n,to:b.n,tc,wca,th,mv,mh,dist,gs,ete,fuel,note:b.note||"",alt:b.alt||cr.alt});}
  return {tas,gph,legs,tot,totF,cr};}
function fmtT(min){const m=Math.floor(min),s=Math.round((min-m)*60);return m+":"+String(s).padStart(2,"0");}
function trackNav(L,s){const R=L.lesson.route;if(!R)return;L.wp=L.wp||1;L.ata=L.ata||{};const b=R[L.wp];if(!b)return;const d=Math.hypot(b.x-s.pos[0],b.z-s.pos[2])/NM;
  /* passing a checkpoint: within 1.5 NM, or abeam it and moving away */
  L.wpMin=Math.min(L.wpMin==null?1e9:L.wpMin,d);if(d<1.5||(L.wpMin<4&&d>L.wpMin+0.6)){L.ata[L.wp]={t:s.t,fuel:s.fuel,miss:L.wpMin};if(L.wpMin>3)L.note("Passed "+b.n+" "+L.wpMin.toFixed(1)+" NM off course.",true);L.wp++;L.wpMin=null;}}
function navDlg(){if(!Ls||!Ls.lesson.route){flash("This lesson has no route. The cross-country lessons do.",2000);return;}paused=true;const P=Ls.plan;
  const rows=P.legs.map((g,i)=>{const a=Ls.ata&&Ls.ata[i+1];return el("tr",null,el("td",{text:g.from+" → "+g.to}),el("td",{text:String(Math.round(g.tc)).padStart(3,"0")}),el("td",{text:(g.wca>=0?"+":"")+Math.round(g.wca)}),el("td",{text:g.mv.toFixed(1)+"E"}),
    el("td",{style:"font-weight:700",text:String(Math.round(g.mh)).padStart(3,"0")}),el("td",{text:g.dist.toFixed(1)}),el("td",{text:Math.round(g.gs)}),el("td",{text:fmtT(g.ete)}),el("td",{text:g.fuel.toFixed(1)}),el("td",{text:a?fmtT((a.t-(Ls.t0||0))/60):""}),el("td",{class:"small",text:g.note}));});
  dialog(el("div",{class:"card",style:"max-width:980px"},el("h2",{text:"Navigation log"}),el("p",{class:"where",text:Ls.lesson.title}),
    el("p",{class:"small",text:"Planned at "+P.cr.ias+" KIAS, "+P.cr.alt.toLocaleString()+" ft ("+Math.round(P.tas)+" KTAS), wind "+(sim.wind.kt?String(Math.round((sim.wind.from-sim.magVar+360)%360)).padStart(3,"0")+" at "+sim.wind.kt:"calm")+" (magnetic). Fuel flow "+P.gph.toFixed(1)+" gph from the engine model. Variation from WMM2025. Total "+fmtT(P.tot)+", "+P.totF.toFixed(1)+" gal, plus a 30 minute day VFR reserve (14 CFR 91.151) of "+(P.gph/2).toFixed(1)+" gal."}),
    el("div",{class:"scroll"},el("table",null,el("tr",null,["Leg","TC","WCA","Var","MH","NM","GS","ETE","Fuel","ATA","Notes"].map(h=>el("td",{style:"font-weight:700",text:h}))),rows)),
    el("p",{class:"small",style:"margin-top:8px",text:"Fuel on board now: "+sim.fuel.toFixed(1)+" gal. ATA is minutes after departure."}),
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Back to flying",onclick:()=>{closeDlg();paused=!!(Ls.stepIdx<0||Ls.finished);}}))));}
/* ---------- airport briefing: FAA Chart Supplement, airport diagram, lighting, local procedures ---------- */
let BRIEF=null;
async function apDlg(id,host){if(!BRIEF){try{BRIEF=await (await fetch("terrain/airports/briefing.json")).json();}catch(e){flash("Airport briefings didn't load.",2000);return;}}
  const wasPaused=paused;if(!host)paused=true;if(!id){const n=nearestAps(1)[0];id=n&&n.a?n.a.id:"KAPA";}
  const a=FWORLD.ap(id),B=BRIEF.ap[id]||(FWORLD.extBrief||{})[id]||{cs:"",lights:{},img:[],links:[]};
  const sel=el("select",{class:"fs-sel",onchange:e=>apDlg(e.target.value,host)},FWORLD.airports.map(x=>{const o=el("option",{value:x.id,text:x.id+"  "+x.name});if(x.id===id)o.selected=true;return o;}));
  const name={MALSR:"MALSR approach lights (1,400 ft with sequenced flashers)",MALSF:"MALSF approach lights (1,400 ft with 3 flashers)",ALSF1:"ALSF-1 approach lights (2,400 ft)",ALSF2:"ALSF-2 approach lights",ODALS:"ODALS (omnidirectional flashers)",REIL:"REIL (flashing threshold strobes)",SSALR:"SSALR approach lights"};
  const rwRows=[];FWORLD.rws.filter(R=>R.ap===a).forEach(R=>["le","he"].forEach(end=>{const ident=R.r[end],L=B.lights[ident]||B.lights[ident.padStart(2,"0")]||{},vg=R.r[end==="le"?"lvg":"hvg"],tp=R.r[end==="le"?"ltp":"htp"];
    const bits=[];(L.app||[]).forEach(x=>bits.push(name[x]||x));if(vg)bits.push(vg.n+"-light "+vg.t+" on the "+(vg.side==="L"?"left":"right")+", "+vg.ang.toFixed(2)+"°");if(L.tdzl)bits.push("touchdown zone lights");if(L.cl)bits.push("centerline lights");
    rwRows.push(el("tr",null,el("td",{style:"font-weight:700",text:"RWY "+ident}),el("td",{text:(L.edge||"no edge lights listed")}),el("td",{text:(tp==="R"?"Right":"Left")+" traffic"}),el("td",{text:bits.join("; ")||"none listed"})));}));
  const imgs=B.img.map(([k,f])=>{const src="terrain/airports/brief/"+f;return el("a",{href:src,target:"_blank",class:"fs-thumb",title:"Open full size"},el("img",{src,alt:k}),el("span",{text:k==="diagram"?"FAA airport diagram":k==="notice"?"Chart Supplement notice":"Chart Supplement page"}));});
  const links=B.links.concat(BRIEF.common).map(([t,u])=>el("li",null,el("a",{href:u,target:"_blank",rel:"noopener",text:t})));
  (host?(c=>{host.textContent="";host.append(c);return c;}):dialog)(el("div",{class:host?"ftab-brief fs-brief":"card fs-brief",style:host?"":"max-width:1040px"},
    el("div",{class:"row",style:"justify-content:space-between;align-items:center"},el("h2",{text:"Airport briefing: "+a.name+" ("+id+")"}),sel),
    el("p",{class:"where",text:"Field elevation "+Math.round(a.elev).toLocaleString()+" ft. Pattern altitude "+(a.tpaAgl?a.tpaAgl.toLocaleString():"1,000")+" ft AGL ("+Math.round(a.elev+(a.tpaAgl||1000)).toLocaleString()+" ft MSL)."}),
    B.notes&&B.notes.length?el("h3",{text:"Field notes"}):null,B.notes&&B.notes.length?el("ul",{class:"fs-links"},B.notes.map(t=>el("li",{text:t}))):null,
    el("h3",{text:"Runways and lighting"}),el("div",{class:"scroll"},el("table",null,el("tr",null,["Runway","Edge lights","Pattern","Approach and visual aids"].map(h=>el("td",{style:"font-weight:700",text:h}))),rwRows)),
    el("p",{class:"small",text:"In the sim these lights are on at dusk and night: approach light bars, sequenced flashers running toward the runway, REIL strobes, PAPI or VASI, and blue taxiway edge lights."}),
    imgs.length?el("h3",{text:"Diagram and Chart Supplement"}):null,imgs.length?el("div",{class:"fs-thumbs"},imgs):null,
    el("details",null,el("summary",{text:"Chart Supplement entry (text)"}),el("pre",{class:"fs-cs",text:B.cs||"Not available."})),
    el("h3",{text:"Learn the field before you fly it"}),el("ul",{class:"fs-links"},links),
    el("p",{class:"small",text:BRIEF.meta+" Use the current FAA editions for real flight."}),
    host?null:el("div",{class:"row"},el("button",{class:"btn mag",text:"Back to flying",onclick:()=>{closeDlg();paused=wasPaused;}}))));}
S.airportBrief=apDlg;
/* ---------- radio panel ---------- */
let radioSig="";
/* ---------- the radio panel: COM1 and COM2 (active, standby, flip), transponder, push to talk, typed calls, log, suggestions, ATIS card ---------- */
let RP=null;
function drawRadio(force){if(!ov||!window.FATC||!FATC.state())return;const st=FATC.state();
  if(!radioEl||!RP||RP.st!==st){if(radioEl)radioEl.remove();radioEl=el("div",{class:"fs-radio rp"});ui.view.append(radioEl);RP=buildRadio(st);if(window.FTAB&&FTAB.radio)FTAB.radio(radioEl,RP);}
  radioEl.hidden=!radioOn;if(!radioOn)return;const r=st.radio;
  const sig=st.log.length+"|"+FATC.options().map(o=>o.k).join(",")+"|"+r.com1.a+r.com1.s+r.com2.a+r.com2.s+r.tx+r.mon2+r.xpdr.code+(r.xpdr.ident>sim.t)+(st.ap&&st.ap.id)+RP.hints+(st.airBusy?1:0)+RP.talking;
  if(!force&&sig===radioSig)return;radioSig=sig;RP.refresh();}
function buildRadio(st){const r=st.radio,P={st,hints:st.hints,talking:false};const fr=v=>v?(+v).toFixed(3).replace(/0$/,""):"---.--";
  const comBox=n=>{const c=r["com"+n];const act=el("b",{class:"rp-act"}),stby=el("input",{class:"rp-stby",inputmode:"decimal","aria-label":"COM"+n+" standby frequency",size:7});
    stby.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){if(FATC.tune(n,"s",stby.value)){FATC.flip(n);stby.blur();}else stby.style.outline="2px solid #e5302a";drawRadio(true);}});
    stby.addEventListener("change",()=>{FATC.tune(n,"s",stby.value);drawRadio(true);});stby.addEventListener("focus",()=>stby.select());
    const flip=el("button",{class:"tb rp-flip",title:"Flip active and standby",text:"⇄",onclick:e=>{e.stopPropagation();FATC.tune(n,"s",stby.value)||0;FATC.flip(n);drawRadio(true);}});
    const tx=el("button",{class:"tb rp-tx",title:"Transmit on COM"+n,text:"TX",onclick:e=>{e.stopPropagation();FATC.setTx(n);drawRadio(true);}});
    const mon=n===2?el("button",{class:"tb rp-tx",title:"Listen to COM2",text:"MON",onclick:e=>{e.stopPropagation();FATC.setMon2(!r.mon2);drawRadio(true);}}):null;
    const box=el("div",{class:"rp-com"},el("span",{class:"rp-lbl",text:"COM"+n}),act,flip,stby,tx,mon);return {box,act,stby,tx,mon,n};};
  const c1=comBox(1),c2=comBox(2);
  const xp=el("input",{class:"rp-stby",size:4,maxlength:4,inputmode:"numeric","aria-label":"Transponder code"});xp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){if(!FATC.squawk(xp.value))xp.style.outline="2px solid #e5302a";else{xp.style.outline="";xp.blur();}drawRadio(true);}});
  xp.addEventListener("change",()=>{FATC.squawk(xp.value);drawRadio(true);});
  const idt=el("button",{class:"tb rp-tx",text:"IDENT",onclick:e=>{e.stopPropagation();FATC.ident();drawRadio(true);}});
  const voice=el("button",{class:"tb rp-tx",text:"Voice",onclick:e=>{e.stopPropagation();st.voice=!st.voice;if(!st.voice&&window.FRADIO)FRADIO.stop();drawRadio(true);}});
  const hintB=el("button",{class:"tb rp-tx",text:"Hints",onclick:e=>{e.stopPropagation();P.hints=!P.hints;drawRadio(true);}});
  const top=el("div",{class:"rp-top"},c1.box,c2.box,el("div",{class:"rp-com"},el("span",{class:"rp-lbl",text:"XPDR"}),xp,idt,voice,hintB));
  const log=el("div",{class:"fs-log"});
  const ptt=el("button",{class:"rp-ptt",title:"Hold to talk (or hold the ` key)",text:"Hold to talk"});
  const live=el("div",{class:"rp-live"});
  const inp=el("input",{class:"rp-inp",placeholder:"Type your call and press Enter",autocomplete:"off","aria-label":"Type a radio call"});
  inp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){const t=inp.value.trim();inp.value="";if(t){checkCard();FATC.transmit(t,"typed");drawRadio(true);}inp.blur();}if(e.key==="Escape")inp.blur();});
  const down=e=>{e.preventDefault();e.stopPropagation();talkStart();};const up=e=>{e.preventDefault();talkEnd();};
  ptt.addEventListener("pointerdown",down);ptt.addEventListener("pointerup",up);ptt.addEventListener("pointerleave",e=>{if(P.talking)talkEnd();});
  const row=el("div",{class:"rp-row"},ptt,inp);
  const opts=el("div",{class:"fs-opts"});
  /* ATIS card: what you copied, checked when you first call Ground or Tower */
  let card=null;if(st.full&&st.f&&st.f.atis){const fld=(id,ph,w)=>el("input",{class:"rp-stby",placeholder:ph,size:w,"data-k":id,onkeydown:e=>e.stopPropagation()});
    card=el("div",{class:"rp-card"},el("span",{class:"rp-lbl",text:"ATIS card"}),fld("letter","Letter",6),fld("wind","Wind",8),fld("alt","Altimeter",9),fld("rw","Runway",7));P.card=card;}
  radioEl.append(top,log,live,row);if(card)radioEl.append(card);radioEl.append(opts);
  radioEl.addEventListener("pointerdown",e=>e.stopPropagation());radioEl.addEventListener("wheel",e=>e.stopPropagation());
  P.input=inp;P.live=live;P.ptt=ptt;
  P.refresh=()=>{[c1,c2].forEach(c=>{const R2=r["com"+c.n];c.act.textContent=fr(R2.a);if(document.activeElement!==c.stby)c.stby.value=R2.s?fr(R2.s):"";c.tx.classList.toggle("on",r.tx===c.n);if(c.mon)c.mon.classList.toggle("on",r.mon2);});
    if(document.activeElement!==xp)xp.value=r.xpdr.code;idt.classList.toggle("on",r.xpdr.ident>sim.t);voice.classList.toggle("on",st.voice);hintB.classList.toggle("on",P.hints);
    ptt.classList.toggle("on",P.talking);ptt.textContent=P.talking?"Talking: release to send":(window.FRADIO&&FRADIO.canDictate()?"Hold to talk (`)":"Talk: type below");
    const LBL={you:"You",tower:"Tower",ground:"Ground",approach:"Approach",atis:"ATIS",clearance:"Clearance",guard:"Guard",other:"",sys:""};
    log.textContent="";st.log.slice(-7).forEach(m=>{const d=el("div",{class:m.who+(m.kind?" k-"+m.kind:""),text:(LBL[m.who]?LBL[m.who]+": ":m.who==="sys"?"• ":"")+m.text});log.append(d);});log.scrollTop=log.scrollHeight;
    opts.textContent="";opts.hidden=!P.hints;if(P.hints)FATC.options().slice(0,6).forEach((o,i)=>opts.append(el("button",{onclick:e=>{e.stopPropagation();FATC.call(o.k);drawRadio(true);}},el("kbd",{text:String(i+1)}),o.label+(o.text?": ":""),el("span",{class:"small",style:"opacity:.75",text:o.text||""}))));};
  return P;}
function talkStart(){if(!RP)return;if(window.FRADIO&&FRADIO.canDictate()&&!RP.talking){const ok=FRADIO.pttDown(t=>{RP.live.textContent=t;},(state,reason)=>{if(state==="idle"&&RP.talking&&reason&&reason!=="stopped"&&reason!=="viewer_stopped"){RP.talking=false;drawRadio(true);}});if(ok){RP.talking=true;RP.live.textContent="Listening…";if(window.FAUDIO)FAUDIO.squelch();drawRadio(true);return;}}
  RP.input.focus();}
async function talkEnd(){if(!RP||!RP.talking)return;RP.talking=false;drawRadio(true);const t=await FRADIO.pttUp();RP.live.textContent="";if(t){checkCard();FATC.transmit(t,"voice");}else RP.live.textContent="(nothing heard)";drawRadio(true);}
function checkCard(){const st=FATC.state();if(!RP||!RP.card||RP.cardChecked||!st)return;RP.cardChecked=true;const v=k=>(RP.card.querySelector('[data-k="'+k+'"]').value||"").trim().toUpperCase();const sim2=st.sim;
  const wd=String(Math.round(((sim2.wind.from-sim2.magVar+360)%360)/10)*10||360).padStart(3,"0"),alt=(sim2.qnh/3386.39).toFixed(2);const errs=[];
  if(v("letter")&&v("letter")[0]!==st.atisLetter[0])errs.push("letter");if(!v("letter"))errs.push("letter (blank)");if(v("alt").replace(/\D/g,"")!==alt.replace(".",""))errs.push("altimeter "+alt);if(v("rw")&&v("rw")!==st.rw.id)errs.push("runway "+st.rw.id);if(!v("wind").includes(wd.slice(0,2)))errs.push("wind "+wd);
  const msg=errs.length?"ATIS card check: fix "+errs.join(", ")+".":"ATIS card check: all correct.";st.notes.push({text:msg,serious:false,kind:"atiscard",t:sim2.t});st.atisCard=errs.length===0;if(Ls)Ls.note(msg,false);}
/* ---------- start / stop ---------- */
let current=null;
S.fly=async function(lesson){current=lesson;buildScreen();paused=true;
  ui.view.addEventListener("pointerdown",()=>{startAudio();});
  /* push to talk: hold the backquote key. dictation must start straight from the key press */
  if(!window.__gsPtt){window.__gsPtt=true;window.addEventListener("keydown",e=>{if(!ov||!RP)return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
      if(e.code==="Backquote"&&!e.repeat){e.preventDefault();talkStart();}else if(e.code==="Enter"&&!e.repeat){e.preventDefault();RP.input.focus();}},true);
    window.addEventListener("keyup",e=>{if(e.code==="Backquote"&&RP&&RP.talking){e.preventDefault();talkEnd();}},true);}
  /* head-look: drag anywhere on the outside view; wheel or pinch zooms; double-click recenters */
  {let drag=null,lastTap=0;const v=ui.view;const isBg=e=>e.target===v||e.target.tagName==="CANVAS";
    v.addEventListener("pointerdown",e=>{if(!isBg(e)||!R)return;const now=performance.now();if(now-lastTap<320){R.lookYaw=0;R.lookPitch=0;R.zoom=1;FINPUT.look.held=false;lastTap=0;return;}lastTap=now;drag={x:e.clientX,y:e.clientY,id:e.pointerId};try{v.setPointerCapture(e.pointerId);}catch(_){}});
    v.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id||!R)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.abs(dx)+Math.abs(dy)<1)return;FINPUT.look.held=true;
      const k=0.0045*(R.zoom||1);R.lookYaw=Math.max(-3.0,Math.min(3.0,R.lookYaw-dx*k));R.lookPitch=Math.max(-1.2,Math.min(1.0,R.lookPitch-dy*k));});
    const end=e=>{if(drag&&e.pointerId===drag.id)drag=null;};v.addEventListener("pointerup",end);v.addEventListener("pointercancel",end);
    v.addEventListener("wheel",e=>{if(!R)return;e.preventDefault();if(R.view==="chase")R.chaseDist=Math.max(6,Math.min(120,R.chaseDist*(e.deltaY>0?1.1:0.91)));else R.zoom=Math.max(0.45,Math.min(1.5,(R.zoom||1)*(e.deltaY>0?1.06:0.94)));},{passive:false});}
  window.addEventListener("resize",sizeAll);
  try{await S.ensure();}catch(e){ui.load.textContent="Could not load the simulator: "+e.message;return;}
  ui.load.remove();
  if(!R){R=FWORLD.build(ui.view,{season:lesson.season});if(quality!=="auto")R.setQuality(quality);}else ui.view.prepend(R.renderer.domElement);
  ui.view.append(ui.coach,ui.flash,ui.tools,ui.strip,ui.aoa,ui.map,ui.gp,ui.warn,ui.fps);
  ui.map.addEventListener("click",()=>{mapScale=(mapScale+1)%3;});if(window.FTAB)FTAB.mount(ov,ui);
  setupTouch();sizeAll();restart(true);
  cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);};
function restart(first){const lesson=current;const o=lesson.setup();sim=sim||new FSIM.Sim();
  o.groundFn=FWORLD.groundFn;if(lesson.type&&!o.type)o.type=lesson.type;sim.reset(o);if(R&&R.setAircraft)R.setAircraft(sim.ac);Ls=newRunner(lesson,o);R.view="cockpit";R.lookYaw=0;R.lookPitch=0;R.zoom=1;FINPUT.look.held=false;
  if(R.setSeason)R.setSeason(R.seasonFor(lesson,o));R.setWeather(o.weather||{visSM:o.visSM||50,cloud:o.cloud||null});
  if(window.FATC){FATC.stop();const a=FATC.start(sim,Ls,Object.assign({},lesson.atc||{}));a.cloud=(o.weather&&o.weather.cloud)||o.cloud||null;a.vis=(o.weather&&o.weather.visSM)||o.visSM||10;FATC.onMessage=()=>drawRadio(true);if(radioEl){radioEl.remove();radioEl=null;}drawRadio(true);}R.prime(sim.pos[0],sim.pos[2],sim.out.agl*FT);
  Ls.plan=planLog(lesson,sim);Ls.t0=0;Ls.weather=o.weather||{visSM:o.visSM||10,cloud:o.cloud||null};R.setTime(o.tod||"day",o);
  paused=true;const ap=o._rw?FWORLD.ap(o._rw[0]):null;
  const facts=el("p",{class:"small",style:"color:#55627a"},"Field and weather: ",(ap?ap.id+" "+ap.name+", elevation "+fmt(ap.elev)+" ft. ":""),"Temperature "+Math.round(sim.out.oat)+"°C, density altitude at the start "+fmt(Math.round(sim.out.da/100)*100)+" ft. ",
    "Wind "+(sim.wind.kt?String(Math.round((sim.wind.from-sim.magVar+360)%360)).padStart(3,"0")+" at "+sim.wind.kt+(sim.wind.gust?" gusting "+(sim.wind.kt+sim.wind.gust):"")+" knots":"calm")+". Weight "+fmt(sim.weight)+" lb.",
    ap&&ap.freq&&ap.freq.length?" Frequencies: "+ap.freq.slice(0,5).map(f=>f.t+" "+f.mhz).join(", ")+".":"");
  const met=(()=>{const a=ap||FWORLD.airports.slice().sort((p,q)=>Math.hypot(p.x-sim.pos[0],p.z-sim.pos[2])-Math.hypot(q.x-sim.pos[0],q.z-sim.pos[2]))[0];return el("p",{class:"mono small",style:"background:#16233a;color:#e9eef5;padding:6px 8px;border-radius:4px",text:metar(a)});})();
  const card=el("div",{class:"card"},el("h2",{text:lesson.title}),el("p",{class:"where",text:lesson.where||""}),lesson.acs?el("div",{class:"acs",text:lesson.acs}):null,el("div",{html:lesson.brief||""}),met,facts,
    Ls.plan?el("p",{class:"small"},el("b",{text:"Planned: "}),Ls.plan.legs.map(g=>g.to+" "+String(Math.round(g.mh)).padStart(3,"0")+"° "+g.dist.toFixed(0)+" NM").join(" · ")+". Open Nav log in flight for the full log."):null,
    el("details",null,el("summary",{text:"Controls"}),keyHelp()),
    el("div",{class:"row"},el("button",{class:"btn mag",text:"Start flying",onclick:()=>{startAudio();closeDlg();paused=false;if(Ls.stepIdx<0)nextStep(Ls);}}),el("button",{class:"btn",text:"Back to lessons",onclick:()=>exitFlight()})),
    el("p",{class:"small",style:"color:#55627a;margin-top:12px",text:"Terrain: public elevation data (Mapzen/AWS Terrain Tiles). Airports, runways and frequencies: OurAirports. The airplane is a 172-class trainer tuned to book numbers within a few percent. Practice, not a substitute for a CFI or the current Chart Supplement."}));
  dialog(card);if(window.FCOACH)try{FCOACH.onStart(sim,Ls,ui);}catch(e){console.warn(e);}
  if(window.FDEMO)try{FDEMO.onStart(sim,Ls,ui);}catch(e){console.warn(e);}}
function metar(ap){if(!ap)return "";if(Ls&&Ls.weather&&Ls.weather.metar&&Ls.weather.metar.indexOf(ap.id)===0)return Ls.weather.metar;const o=sim.out,w=sim.wind;const d=new Date();const dd=String(d.getUTCDate()).padStart(2,"0")+String(d.getUTCHours()).padStart(2,"0")+"55Z";
  const wd=String(Math.round(((w.from-sim.magVar+360)%360)/10)*10||360).padStart(3,"0");const wind=w.kt<3?"00000KT":wd+String(w.kt).padStart(2,"0")+(w.gust?"G"+String(w.kt+w.gust).padStart(2,"0"):"")+"KT";
  /* the METAR reports wind true; this simplified one gives the magnetic direction the tower would also use */
  const cl=Ls&&Ls.weather&&Ls.weather.cloud;const sky=cl&&cl.cover>0?(cl.cover>0.85?"OVC":cl.cover>0.55?"BKN":cl.cover>0.25?"SCT":"FEW")+String(Math.round((cl.baseFt-ap.elev)/100)).padStart(3,"0"):"CLR";
  const vis=Math.min(10,Math.round((Ls&&Ls.weather&&Ls.weather.visSM)||10));const T=Math.round(o.oat);const t=(T<0?"M":"")+String(Math.abs(T)).padStart(2,"0");
  return ap.id+" "+dd+" AUTO "+wind+" "+vis+"SM "+sky+" "+t+"/ A"+Math.round(sim.qnh/3386.39*100)+" RMK SIMULATED";}
function exitFlight(){cancelAnimationFrame(raf);if(window.FATC)FATC.stop();if(radioEl)radioEl.remove();radioEl=null;RP=null;paused=true;if(audio&&window.FAUDIO){FAUDIO.stop();}audio=null;if(ov){if(R&&R.renderer.domElement.parentNode)R.renderer.domElement.remove();ov.remove();ov=null;}window.removeEventListener("resize",sizeAll);Ls=null;
  if(GS.api)GS.api.route();}
window.addEventListener("keydown",e=>{if(!ov)return;if(FINPUT.onKey(e,true))e.preventDefault();},true);
window.addEventListener("keyup",e=>{if(!ov)return;FINPUT.onKey(e,false);},true);
window.addEventListener("blur",()=>{if(ov&&!paused&&Ls&&!Ls.finished)togglePause(true);});
/* touch controls on tablets */
function setupTouch(){if(!matchMedia("(pointer:coarse)").matches)return;const pad=el("div",{class:"fs-yokepad"},el("i")),knob=pad.firstChild;
  const mv=e=>{const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;const cx=Math.max(-1,Math.min(1,x)),cy=Math.max(-1,Math.min(1,y));FINPUT.state.touch={x:cx,y:cy};knob.style.left=(53+cx*53)+"px";knob.style.top=(53+cy*53)+"px";};
  pad.addEventListener("pointerdown",e=>{pad.setPointerCapture(e.pointerId);mv(e);});pad.addEventListener("pointermove",e=>{if(FINPUT.state.touch)mv(e);});
  const up=()=>{FINPUT.state.touch=null;knob.style.left="53px";knob.style.top="53px";};pad.addEventListener("pointerup",up);pad.addEventListener("pointercancel",up);
  const thr=el("input",{type:"range",min:0,max:100,value:0,"aria-label":"Throttle"});thr.addEventListener("input",()=>{sim.ctl.thr=thr.value/100;});
  const b=(t,fn)=>el("button",{class:"tb",text:t,onpointerdown:e=>{e.preventDefault();fn(true);},onpointerup:()=>fn(false)});
  const col=el("div",{class:"col"},b("Flaps ↓",d=>{if(d)sim.ctl.flapIdx=Math.min(3,sim.ctl.flapIdx+1);}),b("Flaps ↑",d=>{if(d)sim.ctl.flapIdx=Math.max(0,sim.ctl.flapIdx-1);}),b("Trim ↑",d=>{if(d)sim.ctl.trim=Math.min(1,sim.ctl.trim+0.08);}),b("Trim ↓",d=>{if(d)sim.ctl.trim=Math.max(-1,sim.ctl.trim-0.08);}),b("Brakes",d=>{sim.ctl.brake=d?1:0;}),
    b("◀ Rudder",d=>{sim.ctl.rud=d?-0.7:0;}),b("Rudder ▶",d=>{sim.ctl.rud=d?0.7:0;}));
  setInterval(()=>{if(sim&&document.activeElement!==thr)thr.value=Math.round(sim.ctl.thr*100);},500);
  ui.view.append(pad,el("div",{class:"fs-thrpad"},col,thr));}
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
  if(window.FWEAK)try{FWEAK.panel(wrap);}catch(e){console.warn(e);}
  /* checkride readiness: every ACS task the mock checkride has graded, latest result first */
  {const st=GS.api&&GS.api.state();const A=st&&st.acs||{};const keys=Object.keys(A).sort();const sec=el("section",{style:"margin-top:22px;padding:14px 16px;border:1px solid #d6dce6;border-radius:10px"},el("h2",{text:"Checkride readiness"}));
    if(!keys.length)sec.append(el("p",{class:"muted",text:"Fly the mock checkride to start your record. Each ACS task it grades shows up here with your latest result."}));
    else{const sat=keys.filter(k=>A[k].last).length;sec.append(el("p",{class:"muted",style:"margin:4px 0 8px",text:sat+" of "+keys.length+" graded tasks satisfactory on the latest attempt."}),
      el("table",null,keys.map(k=>el("tr",null,el("td",{style:"white-space:nowrap",text:k}),el("td",{text:A[k].name}),el("td",{class:A[k].last?"pass":"fail",style:"white-space:nowrap",text:A[k].last?"Satisfactory":"Needs work"}),el("td",{class:"small",text:A[k].sat+" of "+A[k].n+" attempts satisfactory"})))));}
    wrap.append(sec);}
  FLESSONS.groups.forEach(gp=>{const sec=el("section",{style:"margin-top:26px"},el("h2",{text:gp.title}),el("p",{class:"muted",style:"margin:4px 0 10px",text:gp.blurb}));
    const list=el("div",{class:"weak"});
    FLESSONS.list.filter(l=>l.group===gp.id).forEach(l=>{const f=fl[l.id];const codes=api?[...new Set([].concat(...(l.topics||[]).map(id=>api.acs(id))))].slice(0,3):[];
      list.append(el("button",{onclick:()=>S.fly(l)},el("span",null,l.title,el("span",{class:"why",text:l.where+(codes.length?"  ·  "+codes.join(" "):"")})),
        el("span",{class:"pill "+(f?(f.passed?"ok":"warn"):"mag"),text:f?(f.passed?"Passed "+f.best+"%":"Last "+f.last+"%"):"Fly"})));});
    sec.append(list);wrap.append(sec);});
  wrap.append(el("p",{class:"small muted",style:"margin-top:24px",text:"Data: terrain from Mapzen/AWS Terrain Tiles (public sources including USGS), sampled at about 240 m across the region and 60 m within 14 km of each airport, so peaks read a little low. Airports, runways, frequencies and VORs from OurAirports, which can lag FAA changes. Magnetic variation uses each area's published VOR variation. Always use the current FAA Chart Supplement and sectional for real flights."}));};
const A0=id=>window.FATC&&FATC.towered(FWORLD.ap(id));
function freeDlg(main){const aps=()=>FWORLD.airports||[];
  const go=async()=>{await S.ensure();};
  const card=el("div",{class:"card"});
  const sel=(id,opts,val)=>{const s=el("select",{id});opts.forEach(o=>s.append(el("option",{value:o[0],text:o[1]})));if(val!=null)s.value=val;return s;};
  const host=el("div",{class:"dlgwrap"});
  (async()=>{await S.ensure();const A=aps();const rwOpts=[];A.forEach(a=>a.rw.forEach(r=>{[r.le,r.he].forEach(id=>rwOpts.push([a.id+"|"+id,a.id+" "+a.name.replace(/ Airport.*$/,"")+" · runway "+id+" · "+Math.round(r.len).toLocaleString()+" ft"]));}));
    const TY=window.FTYPES;const f={type:sel("ff-type",TY.order.map(k=>[k,TY[k].step+". "+TY[k].name+" ("+TY[k].cls+")"]),(()=>{try{return localStorage.getItem("gs-sim-type")||"c172";}catch(e){return "c172";}})()),start:sel("ff-start",rwOpts,"KAPA|35L"),mode:sel("ff-mode",[["rw","On the runway"],["final","3 NM final"],["air","In the air, 2,500 ft above the field"]],"rw"),
      temp:el("input",{type:"number",value:10,id:"ff-t"}),wdir:el("input",{type:"number",value:0,id:"ff-wd"}),wkt:el("input",{type:"number",value:0,id:"ff-wk"}),gust:el("input",{type:"number",value:0,id:"ff-g"}),
      vis:el("input",{type:"number",value:30,id:"ff-v"}),cb:el("input",{type:"number",value:0,id:"ff-cb",placeholder:"none"}),cov:sel("ff-cov",[["0","Clear"],["0.18","Few"],["0.42","Scattered"],["0.72","Broken"],["1","Overcast"]],"0"),wsrc:sel("ff-wsrc",[["manual","Set it yourself below"]].concat(window.FWX?FWX.scenarios.map(x=>[x.id,x.name]):[]).concat([["random","Surprise me"],["metar","Paste a real METAR"]]),"manual"),metar:el("textarea",{id:"ff-metar",rows:2,placeholder:"e.g. KAPA 051753Z 34010G18KT 10SM FEW080 05/M07 A3005",style:"width:100%;font:13px ui-monospace,monospace;display:none"}),
      front:el("input",{type:"number",value:190,id:"ff-fr"}),rear:el("input",{type:"number",value:0,id:"ff-re"}),bag:el("input",{type:"number",value:20,id:"ff-bg"}),fuel:el("input",{type:"number",value:40,id:"ff-fu",min:5,max:53}),
      tod:sel("ff-tod",[["clock","Date and time (set below)"],["day","Day"],["dusk","Dusk"],["night","Night"]],"clock"),clock:window.FSUN?FSUN.clockInput(el):el("input",{type:"datetime-local",id:"ff-clock"}),season:sel("ff-season",[["auto","Automatic (from the weather)"],["summer","Summer"],["winter","Winter, snow cover"]],"auto"),turb:sel("ff-tb",[["0","None"],["1","Light"],["2.5","Moderate"]],"0")};
    /* weight and balance with the station arms from the JSBSim c172p model (inches aft of its datum) */
    const wbBox=el("div",{class:"small",style:"margin-top:10px;padding:8px 10px;border:1px solid #cdd4cb;border-radius:6px"});
    const tyBox=el("div",{class:"small",style:"margin-top:6px;color:#55627a"});
    /* weather: a scenario, a pasted METAR, or your own settings. A scenario or METAR fills in the fields below and adds cloud layers and precipitation */
    let wxSim=null;const wxDec=el("div",{class:"small",style:"margin-top:6px;color:#33415a;line-height:1.45"}),wxLink=el("a",{target:"_blank",rel:"noopener",class:"small",text:"Open today's real METAR and TAF on aviationweather.gov"});
    const wxBox=el("div",{style:"margin-top:14px;padding:10px 12px;border:1px solid #d6dce6;border-radius:8px"},el("label",{for:"ff-wsrc",text:"Weather"}),f.wsrc,f.metar,wxDec,el("div",{style:"margin-top:4px"},wxLink));
    const applyWx=()=>{const [apId]=f.start.value.split("|");const ap=FWORLD.ap(apId);wxLink.href=FWX.linkFor(apId);const src=f.wsrc.value;f.metar.style.display=src==="metar"?"block":"none";
      if(src==="manual"){wxSim=null;wxDec.textContent="Use the fields below.";return;}
      let raw;if(src==="metar")raw=f.metar.value;else if(src==="random")raw=FWX.random(apId);else raw=FWX.scenarioMetar(FWX.scenarios.find(x=>x.id===src),apId);
      const w=FWX.parse(raw);if(!w||!w.ok){wxSim=null;wxDec.textContent=src==="metar"?"Paste a METAR that starts with the station identifier, for example KAPA.":"";return;}
      if(w.station&&w.station!==apId&&src==="metar")wxDec.dataset.other=w.station;
      wxSim=FWX.toSim(w,ap);const mv=FWORLD.magVarAt(ap.x,ap.z);const sc=FWX.scenarios.find(x=>x.id===src);
      f.wdir.value=Math.round(((wxSim.windFrom-mv)+360)%360);f.wkt.value=wxSim.windKt;f.gust.value=wxSim.gustKt;if(wxSim.tempC!=null)f.temp.value=wxSim.tempC;f.vis.value=Math.round(wxSim.weather.visSM*10)/10;
      const c=wxSim.weather.cloud;f.cov.value=c?(c.cover>=1?"1":c.cover>=0.7?"0.72":c.cover>=0.4?"0.42":"0.18"):"0";f.cb.value=c?Math.round(c.baseFt):0;f.turb.value=wxSim.turb>=1.8?"2.5":wxSim.turb>=0.6?"1":"0";
      wxDec.textContent="";wxDec.append(el("div",{style:"font:12px ui-monospace,monospace;color:#16233a;margin-bottom:4px",text:w.raw}));if(sc)wxDec.append(el("div",{style:"margin-bottom:4px",text:sc.blurb}));
      w.decoded.slice(1).forEach(t=>wxDec.append(el("div",{text:t})));if(src==="metar"&&w.station&&w.station!==apId)wxDec.append(el("div",{style:"color:#b0382f",text:"This METAR is for "+w.station+"; it's applied at "+apId+"."}));};
    f.wsrc.addEventListener("change",applyWx);f.metar.addEventListener("input",applyWx);f.start.addEventListener("change",()=>{if(f.wsrc.value!=="manual"&&f.wsrc.value!=="metar")applyWx();else wxLink.href=FWX.linkFor(f.start.value.split("|")[0]);});
    [ "wdir","wkt","gust","vis","cov","cb","turb","temp"].forEach(k=>f[k].addEventListener("input",()=>{if(wxSim){wxSim=null;f.wsrc.value="manual";f.metar.style.display="none";wxDec.textContent="Your own settings (changed from the scenario).";}}));
    setTimeout(applyWx,0);
    const wb=()=>{const t=TY.get(f.type.value);tyBox.textContent=t.blurb+(t.endorse?" Real-world requirement: "+t.endorse:"");f.fuel.max=t.fuelGal;
      if(t.id!=="c172"){const fr=+f.front.value||0,re=+f.rear.value||0,bg=+f.bag.value||0,fu=Math.max(0,Math.min(t.fuelGal,+f.fuel.value||0)),W=t.empty+fr+re+bg+fu*t.fuelLbGal,over=W>t.gross;
        wbBox.textContent="";wbBox.append(el("b",{text:"Weight: "}),Math.round(W).toLocaleString()+" lb of "+t.gross.toLocaleString()+" lb gross. ",el("span",{style:"color:"+(over?"#b0382f":"#1f6f43"),text:over?"Over gross weight.":"Within gross weight."}),
          el("div",{style:"color:#55627a;margin-top:4px",text:"Simulator weights are approximate (empty "+t.empty.toLocaleString()+" lb, "+t.fuelLbGal+" lb per gallon of "+(t.engines[0].kind==="tp"?"Jet A":"avgas")+"). The CG is held mid range for this type. Use the airplane's own POH for real flights."}));return {W,cg:41,fu};}
      const fr=+f.front.value||0,re=+f.rear.value||0,bg=+f.bag.value||0,fu=Math.max(0,Math.min(53,+f.fuel.value||0)),fw=fu*6;
      const items=[["Empty airplane",1500,41],["Front seats",fr,36],["Rear seats",re,70],["Baggage",bg,95],["Fuel "+fu+" gal",fw,56]];const W=items.reduce((a,x)=>a+x[1],0),M=items.reduce((a,x)=>a+x[1]*x[2],0),cg=M/W;
      const over=W>2550,cgBad=cg<35||cg>47.3;wbBox.textContent="";wbBox.append(el("b",{text:"Weight and balance: "}),Math.round(W).toLocaleString()+" lb, CG "+cg.toFixed(1)+" in. ",
        el("span",{style:"color:"+(over||cgBad?"#b0382f":"#1f6f43"),text:over?"Over the 2,550 lb gross weight.":cgBad?"CG outside the approximate 35 to 47.3 in range.":"Within limits."}),
        el("div",{style:"color:#55627a;margin-top:4px",text:"Arms from the JSBSim c172p model, empty weight 1,500 lb at 41 in. Your airplane's POH arms, empty weight and envelope are different; use them for real flights."}));return {W,cg,fu};};
    [f.front,f.rear,f.bag,f.fuel].forEach(i=>i.addEventListener("input",wb));f.type.addEventListener("change",()=>{const t=TY.get(f.type.value);f.fuel.value=Math.round(t.fuelGal*(t.id==="dhc6"?0.5:0.75));try{localStorage.setItem("gs-sim-type",t.id);}catch(e){}wb();});wb();
    card.append(el("h2",{text:"Free flight"}),el("label",{for:"ff-type",text:"Aircraft"}),f.type,tyBox,el("div",{class:"grid2",style:"margin-top:10px"},
      el("div",null,el("label",{for:"ff-start",text:"Airport and runway"}),f.start),el("div",null,el("label",{for:"ff-mode",text:"Start"}),f.mode),
      el("div",null,el("label",{for:"ff-t",text:"Temperature at the field, °C"}),f.temp),el("div",null,el("label",{for:"ff-tod",text:"Time of day"}),f.tod),el("div",null,el("label",{for:"ff-clock",text:"Date and time at the field (Denver time)"}),f.clock),el("div",null,el("label",{for:"ff-season",text:"Season (scenery)"}),f.season),
      el("div",null,el("label",{for:"ff-fr",text:"Front seats, lb"}),f.front),el("div",null,el("label",{for:"ff-re",text:"Rear seats, lb"}),f.rear),
      el("div",null,el("label",{for:"ff-bg",text:"Baggage, lb"}),f.bag),el("div",null,el("label",{for:"ff-fu",text:"Fuel, gallons"}),f.fuel),
      el("div",null,el("label",{for:"ff-wd",text:"Wind from, degrees magnetic"}),f.wdir),el("div",null,el("label",{for:"ff-wk",text:"Wind speed, knots"}),f.wkt),
      el("div",null,el("label",{for:"ff-g",text:"Gusts, extra knots"}),f.gust),el("div",null,el("label",{for:"ff-tb",text:"Turbulence"}),f.turb),
      el("div",null,el("label",{for:"ff-v",text:"Visibility, statute miles"}),f.vis),el("div",null,el("label",{for:"ff-cov",text:"Clouds"}),f.cov),
      el("div",null,el("label",{for:"ff-cb",text:"Cloud base, ft MSL"}),f.cb)),wbBox,
      wxBox,
      el("p",{class:"small",style:"margin-top:10px;color:#55627a",text:"Mountain wind is on: wind blowing over ridges makes lift on the windward side and sink and turbulence on the lee side."}),
      el("div",{class:"row"},el("button",{class:"btn mag",text:"Fly",onclick:()=>{const [ap,rw]=f.start.value.split("|");const H=FLESSONS.helpers;const mv=FWORLD.magVarAt(FWORLD.ap(ap).x,FWORLD.ap(ap).z);
        const wx={windFrom:(+f.wdir.value||0)+mv,windKt:+f.wkt.value||0,gustKt:+f.gust.value||0,tempC:+f.temp.value,type:f.type.value,weight:f.type.value==="c172"?Math.max(1600,Math.min(2900,wb().W)):Math.min(TY.get(f.type.value).gross*1.08,wb().W),cg:f.type.value==="c172"?Math.max(0,Math.min(1.2,(wb().cg-35)/12.3)):0.5,fuelGal:wb().fu,tod:f.tod.value,clock:f.tod.value==="clock"&&f.clock.value?f.clock.value:undefined,turb:+f.turb.value,
          weather:{visSM:+f.vis.value||30,cloud:+f.cov.value>0?{baseFt:+f.cb.value||(FWORLD.ap(ap).elev+4000),cover:+f.cov.value,tops:(+f.cb.value||(FWORLD.ap(ap).elev+4000))+3000}:null}};
        if(wxSim){if(wxSim.altimeter!=null)wx.altimeter=wxSim.altimeter;wx.weather=wxSim.weather;wx.turb=wxSim.turb;}
        const e=FWORLD.rwEnd(ap,rw);const lesson={id:"free",season:f.season.value,date:f.tod.value==="clock"&&f.clock.value?f.clock.value:undefined,type:f.type.value,atc:{traffic:A0(ap)?2:1},title:"Free flight: "+TY.get(f.type.value).short+" at "+ap+" runway "+rw,where:FWORLD.ap(ap).name,steps:[],brief:"<p>Fly anywhere. Press <kbd>P</kbd> to pause, then exit when you're done.</p>",
          setup:()=>f.mode.value==="rw"?H.onRunway(ap,rw,wx):f.mode.value==="final"?H.onFinal(ap,rw,3,wx):Object.assign(H.nearAp(ap,-e.ux*3,-e.uz*3,2500,(e.hdgT-mv+360)%360,wx),{_rw:[ap,rw]})};
        closeX();S.fly(lesson);}}),el("button",{class:"btn",text:"Cancel",onclick:()=>closeX()})));})();
  const back=el("div",{style:"position:fixed;inset:0;background:rgba(6,10,15,.6);display:grid;place-items:center;z-index:40;padding:16px;overflow:auto"},el("div",{style:"background:var(--panel,#fff);color:var(--ink,#16233a);border-radius:10px;max-width:720px;width:100%;padding:20px 22px"},card));
  card.append(el("p",{class:"muted",text:"Loading airports…"}));
  function closeX(){back.remove();}
  document.body.append(back);
  const obs=new MutationObserver(()=>{const m=card.querySelector("p.muted");if(card.children.length>1&&m&&m.textContent==="Loading airports…")m.remove();});obs.observe(card,{childList:true});}
/* the 'Fly this' links from course topics */
S._dbg=()=>({sim,Ls,R});
/* for the kneeboard (sim-tablet.js): the moving-map base raster, the small map inset switch, nearest airports */
S.mapBase=()=>mapStyle==="chart"&&chart?chart:relief;S.mapInset=v=>{if(v!=null&&ui.tools){mapOn=!!v;const b=[...ui.tools.children].find(x=>x.textContent==="Map");if(b)b.classList.toggle("on",mapOn);}return mapOn;};S.paused=()=>paused;
/* test hook: run the lesson faster than real time, optionally with a scripted pilot */
S._advance=function(secs,pilot){const dt=1/30;for(let t=0;t<secs;t+=dt){if(!Ls||Ls.finished||paused&&!Ls.quizOpen)break;if(pilot)pilot(sim,Ls);sim.step(dt);record(dt);if(window.FATC&&FATC.state())FATC.update(dt);if(window.FELEC)FELEC.update(sim,dt);Ls.vor=sim.vor(FWORLD.vor(Ls.navId),Ls.obs);trackNav(Ls,sim);tickRunner(Ls,dt);globalWatch(dt);
  Ls.logT=(Ls.logT||0)+dt;if(Ls.logT>1){Ls.logT=0;Ls.log.push({x:sim.pos[0],z:sim.pos[2],a:sim.pos[1]/FT,g:sim.fieldElev/FT});}
  if(sim.crashed&&!Ls.finished){finish(sim.crashed);break;}}return {step:Ls?Ls.stepIdx:-1,finished:Ls?!!Ls.finished:true,crashed:sim.crashed,paused};};
S._sim=()=>sim;S._restart=()=>{if(replay&&replay.bar)replay.bar.remove();replay=null;closeDlg();restart();};S._replayState=()=>replay;
S._replayAt=function(t){if(!Ls||!Ls.rec||Ls.rec.length<5)return null;if(!replay)startReplay();const rec=Ls.rec;let i=rec.findIndex(r=>r.t>=t);if(i<0)i=rec.length-1;replay.i=Math.max(0,i);replay.t=rec[replay.i].t;replay.play=true;return replay;};S._begin=()=>{closeDlg();paused=false;if(Ls.stepIdx<0)nextStep(Ls);};
S.forTopic=id=>FLESSONS.list.filter(l=>l.group!=="demos"&&(l.topics||[]).includes(id));
})();
