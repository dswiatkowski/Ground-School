/* Ground School flight simulator: a simple panel GPS, "Kestrel" (window.FGPS).
   An original training design, not a copy of any certified unit. It shows the nearest airports, a direct-to
   to an airport or VOR, distance, bearing, track, ground speed, ETE and a CDI-style course deviation bar.
   It needs power: it goes dark when the avionics master is off or the bus is dead (sim-elec.js).
   Data: FWORLD airports and VORs. Distances are straight-line (great-circle on a flat local grid, fine at these ranges).
   Simulator values: CDI full scale is 2 NM; the "suitable" runway minimums below are rough simulator numbers,
   not a performance calculation. Always use real charts and the POH. */
(function(){
"use strict";
const G={};window.FGPS=G;
const NM=1852,R2D=180/Math.PI;
const MINRWY={c172:2000,c182:2200,c182rg:2400,t182:2400,c310:3500,dhc6:1500};/* feet, simulator values */
const st={sim:null,dto:null,open:false,t:0};
const W=()=>window.FWORLD;
const norm=a=>((a%360)+360)%360;
G.state=()=>st;
const minRwy=sim=>MINRWY[(sim&&sim.ac&&sim.ac.id)||"c172"]||2000;
const longest=a=>(a.rw||[]).reduce((m,r)=>Math.max(m,r.len||0),0);
const hardSurf=a=>(a.rw||[]).some(r=>/^(ASP|CON|ASPH|PEM)/i.test(r.surf||"")&&(r.len||0)>=1);
function geom(sim,x,z){const dx=x-sim.pos[0],dz=z-sim.pos[2];const d=Math.hypot(dx,dz)/NM;const tb=norm(Math.atan2(dx,-dz)*R2D);return {d,brgT:tb,brg:norm(tb-(sim.magVar||0))};}
/* nearest airports, with distance, magnetic bearing, longest runway, and whether the runway meets the simulator minimum */
G.nearest=function(sim,n){const w=W();if(!w||!w.airports)return [];const need=minRwy(sim);
  return w.airports.map(a=>{const g=geom(sim,a.x,a.z),L=longest(a);return {id:a.id,name:a.name,x:a.x,z:a.z,elev:a.elev,d:g.d,brg:g.brg,len:L,suit:L>=need,a};}).sort((p,q)=>p.d-q.d).slice(0,n||5);};
G.nearestSuitable=function(sim){const w=W();if(!w||!w.airports)return null;const need=minRwy(sim);let best=null;
  w.airports.forEach(a=>{if(longest(a)<need)return;const g=geom(sim,a.x,a.z);if(!best||g.d<best.d)best={id:a.id,name:a.name,x:a.x,z:a.z,elev:a.elev,d:g.d,brg:g.brg,len:longest(a),suit:true,a};});return best;};
/* find a waypoint by ident: airport (with or without K) or VOR */
G.find=function(txt){const w=W();if(!w||!txt)return null;const t=String(txt).trim().toUpperCase();if(!t)return null;
  let a=(w.airports||[]).find(p=>p.id===t||p.id===("K"+t)||p.id.replace(/^K/,"")===t);if(a)return {id:a.id,name:a.name,kind:"APT",x:a.x,z:a.z,elev:a.elev};
  const v=(w.vors||[]).find(p=>p.id===t);if(v)return {id:v.id,name:v.name,kind:"VOR",x:v.x,z:v.z,elev:parseFloat(v.elev)||0};return null;};
G.directTo=function(sim,wp){sim=sim||st.sim;if(!sim)return false;if(typeof wp==="string")wp=G.find(wp);if(!wp)return false;
  st.dto={id:wp.id,name:wp.name,kind:wp.kind||"APT",x:wp.x,z:wp.z,ox:sim.pos[0],oz:sim.pos[2],at:sim.t||0};return true;};
G.directNearest=function(sim){sim=sim||st.sim;const n=G.nearestSuitable(sim);if(!n)return false;return G.directTo(sim,{id:n.id,name:n.name,kind:"APT",x:n.x,z:n.z});};
G.cancel=()=>{st.dto=null;};
G.dtoId=()=>st.dto?st.dto.id:null;
G.powered=sim=>!(window.FELEC&&FELEC.avionicsPowered)||FELEC.avionicsPowered(sim);
/* navigation data for the active direct-to, or null */
G.compute=function(sim){sim=sim||st.sim;if(!sim||!st.dto)return null;const d=st.dto;const g=geom(sim,d.x,d.z);const o=sim.out||{};
  const gs=o.gs||0,trk=o.track!=null?o.track:o.hdg||0;
  /* desired track on the leg from where direct-to was pressed to the waypoint */
  const lx=d.x-d.ox,lz=d.z-d.oz,llen=Math.hypot(lx,lz)||1;const dtkT=norm(Math.atan2(lx,-lz)*R2D);
  const px=sim.pos[0]-d.ox,pz=sim.pos[2]-d.oz;/* cross-track, positive when the airplane is right of course: right-hand vector of heading h is (cos h, sin h) in (x east, z south) */
  const h=dtkT/R2D;const xtk=(px*Math.cos(h)+pz*Math.sin(h))/NM;
  return {id:d.id,kind:d.kind,name:d.name,dist:g.d,brg:g.brg,dtk:norm(dtkT-(sim.magVar||0)),trk,gs,ete:gs>5?g.d/gs*3600:null,xtk,dots:Math.max(-5,Math.min(5,xtk/(2/5))),arrived:g.d<0.3,legLen:llen/NM};};
/* ---------- window ---------- */
const CSS=`.fsim .fs-gps{position:absolute;right:12px;bottom:10px;width:262px;background:#05080b;border:2px solid #2d353e;border-radius:10px;padding:8px 10px;font:12px var(--mono,monospace);color:#bff3d0;z-index:6;box-shadow:0 6px 18px rgba(0,0,0,.5)}
.fsim .fs-gps.off{color:#222}
.fsim .fs-gps .gh{display:flex;justify-content:space-between;color:#7fa890;font-weight:700;margin-bottom:6px}
.fsim .fs-gps .gd{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 6px;margin:4px 0}
.fsim .fs-gps .gd div{background:#0c1217;border-radius:4px;padding:3px 5px;text-align:center}
.fsim .fs-gps .gd b{display:block;font-size:15px;color:#e9fff1}.fsim .fs-gps .gd i{font-style:normal;font-size:9px;color:#6f9482}
.fsim .fs-gps .cdi{position:relative;height:18px;background:#0c1217;border-radius:4px;margin:6px 0 2px}
.fsim .fs-gps .cdi span{position:absolute;top:8px;width:3px;height:3px;border-radius:50%;background:#51636c;transform:translateX(-50%)}
.fsim .fs-gps .cdi em{position:absolute;top:0;bottom:0;width:4px;background:#ff6bd6;transform:translateX(-50%)}
.fsim .fs-gps .cdi u{position:absolute;left:50%;top:0;bottom:0;width:1px;background:#3a4a52}
.fsim .fs-gps .gl{margin-top:6px;display:flex;flex-direction:column;gap:2px}
.fsim .fs-gps .gl button{display:flex;justify-content:space-between;text-align:left;font:600 11px var(--mono,monospace);background:rgba(255,255,255,.05);color:#bff3d0;border:1px solid rgba(255,255,255,.12);border-radius:4px;padding:4px 6px;cursor:pointer}
.fsim .fs-gps .gl button.act{border-color:#ff6bd6}
.fsim .fs-gps .gi{display:flex;gap:4px;margin-top:6px}
.fsim .fs-gps .gi input{flex:1;min-width:0;background:#0c1217;color:#e9fff1;border:1px solid #2d353e;border-radius:4px;padding:4px;font:600 12px var(--mono,monospace);text-transform:uppercase}
.fsim .fs-gps .gi button,.fsim .fs-gps .gb{font:700 11px var(--mono,monospace);background:#14323a;color:#bff3d0;border:1px solid #2f6c7a;border-radius:4px;padding:4px 7px;cursor:pointer}
.fsim .fs-gps small{display:block;color:#5d7a6b;margin-top:5px;line-height:1.3}`;
let el=null,R=null;
function mount(){const view=document.querySelector(".fsim .view");if(!view)return null;if(el&&el.isConnected)return el;
  if(!document.getElementById("fgps-css")){const s=document.createElement("style");s.id="fgps-css";s.textContent=CSS;document.head.append(s);}
  el=document.createElement("div");el.className="fs-gps";el.hidden=!st.open;R={};
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
  const hd=mk("div","gh");hd.append(mk("span",null,"KESTREL GPS"),R.status=mk("span",null,"J to hide"));el.append(hd);
  R.body=mk("div");el.append(R.body);
  R.wp=mk("div",null,"");R.wp.style.cssText="font:700 15px var(--mono,monospace);color:#ff9be6";R.body.append(R.wp);
  const gd=mk("div","gd");R.body.append(gd);
  [["dist","DIST NM"],["brg","BRG M"],["trk","TRK M"],["gs","GS KT"],["ete","ETE"],["dtk","DTK M"]].forEach(([k,l])=>{const d=mk("div");R[k]=mk("b",null,"---");d.append(R[k],mk("i",null,l));gd.append(d);});
  const cdi=mk("div","cdi");for(let i=-5;i<=5;i++){if(!i)continue;const s=mk("span");s.style.left=(50+i*9)+"%";cdi.append(s);}cdi.append(mk("u"));R.needle=mk("em");cdi.append(R.needle);R.body.append(cdi);
  R.xtk=mk("div",null,"");R.xtk.style.cssText="text-align:center;font-size:11px;color:#8fb7a0";R.body.append(R.xtk);
  R.list=mk("div","gl");R.body.append(R.list);
  const gi=mk("div","gi");R.inp=mk("input");R.inp.placeholder="Direct-to ident (KAPA, BJC)";R.inp.maxLength=5;R.inp.setAttribute("aria-label","Direct-to ident");
  R.inp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){go();}});
  const gb=mk("button",null,"D→");gb.title="Direct-to the ident";gb.addEventListener("click",e=>{e.stopPropagation();go();});
  const nb=mk("button",null,"NRST");nb.title="Direct-to the nearest suitable airport";nb.addEventListener("click",e=>{e.stopPropagation();near();});
  const cb=mk("button",null,"CLR");cb.title="Cancel direct-to";cb.addEventListener("click",e=>{e.stopPropagation();G.cancel();redraw(true);});
  gi.append(R.inp,gb,nb,cb);R.body.append(gi);
  R.body.append(mk("small",null,"Training GPS, simulator values: CDI full scale 2 NM; * marks a runway at least "+"as long as this simulator's rough minimum for the airplane. Not a performance calculation."));
  el.addEventListener("pointerdown",e=>e.stopPropagation());el.addEventListener("wheel",e=>e.stopPropagation());
  view.append(el);return el;}
function say(m){if(window.FELEC&&FELEC.say)FELEC.say(m);}
function go(){const sim=st.sim;if(!sim)return;const v=R.inp.value;if(G.directTo(sim,v)){say("Direct to "+G.dtoId());R.inp.value="";R.inp.blur();}else say("Ident not found: "+v.toUpperCase());redraw(true);}
function near(){const sim=st.sim;if(G.directNearest(sim))say("Direct to nearest suitable airport: "+G.dtoId());redraw(true);}
const pad=(n,l)=>String(Math.round(n)%360).padStart(l,"0");
const fmtEte=s=>{if(s==null||!isFinite(s))return "--:--";s=Math.round(s);const m=Math.floor(s/60);return m>=100?Math.floor(m/60)+"h"+String(m%60).padStart(2,"0"):m+":"+String(s%60).padStart(2,"0");};
function redraw(){const sim=st.sim;if(!el||!el.isConnected||el.hidden||!sim)return;const pw=G.powered(sim);el.classList.toggle("off",!pw);
  R.body.style.visibility=pw?"visible":"hidden";R.status.textContent=pw?"J to hide":"NO POWER";R.status.style.color=pw?"":"#444";if(!pw)return;
  const c=G.compute(sim);
  if(c){R.wp.textContent="DIRECT TO "+c.id+(c.arrived?"  ARRIVED":"");R.dist.textContent=c.dist.toFixed(1);R.brg.textContent=pad(c.brg,3);R.trk.textContent=pad(c.trk,3);R.gs.textContent=Math.round(c.gs);R.ete.textContent=fmtEte(c.ete);R.dtk.textContent=pad(c.dtk,3);
    R.needle.style.left=(50-c.dots*9)+"%";R.xtk.textContent="XTK "+Math.abs(c.xtk).toFixed(1)+" NM "+(c.xtk>0.05?"R":c.xtk<-0.05?"L":"")+"  (fly "+(c.xtk>0.05?"left":c.xtk<-0.05?"right":"on course")+")";}
  else{R.wp.textContent="NO ACTIVE WAYPOINT";R.dist.textContent=R.brg.textContent=R.dtk.textContent="---";R.trk.textContent=pad((sim.out&&sim.out.track)||0,3);R.gs.textContent=Math.round((sim.out&&sim.out.gs)||0);R.ete.textContent="--:--";R.needle.style.left="50%";R.xtk.textContent="";}
  R.list.textContent="";G.nearest(sim,5).forEach(n=>{const b=document.createElement("button");if(st.dto&&st.dto.id===n.id)b.className="act";
    const l=document.createElement("span");l.textContent=(n.suit?"*":" ")+n.id+" "+pad(n.brg,3)+"°";const r=document.createElement("span");r.textContent=n.d.toFixed(1)+" NM  "+Math.round(n.len)+" ft";b.append(l,r);
    b.addEventListener("click",e=>{e.stopPropagation();G.directTo(sim,{id:n.id,name:n.name,kind:"APT",x:n.x,z:n.z});say("Direct to "+n.id);redraw(true);});R.list.append(b);});}
/* called each sim step from FELEC.update */
G.update=function(sim,dt){if(st.sim!==sim){st.sim=sim;st.dto=null;}st.t-=dt;if(st.t>0)return;st.t=0.25;if(!el||!el.isConnected)mount();redraw();};
window.addEventListener("keydown",e=>{const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code!=="KeyJ"||!st.sim||!document.querySelector(".fsim .view"))return;e.preventDefault();
  if(e.shiftKey){if(G.powered(st.sim)){if(G.directNearest(st.sim))say("Direct to nearest suitable airport: "+G.dtoId());}else say("GPS has no power");}
  else{mount();st.open=!st.open;if(el)el.hidden=!st.open;}st.t=0;redraw();});
})();
