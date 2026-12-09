/* Ground School flight simulator: Telluride (global FTEX).
   - Telluride Regional (KTEX): the airport itself is merged from terrain/colorado-ext.json by sim-world.js (FAA 5010 data via AirNav);
     this file adds its detailed surface (FKFIELD) and buildings (FBLDG) from terrain/airports/field-KTEX.json and detail-KTEX.json,
     both traced from the FAA airport diagram AL-6920 (schematic), and its runway lighting (REIL, HIRL) for the approach light builder.
   - Landmarks around Telluride (terrain/telluride.json, every entry sourced) on the Kneeboard map and in the radio, town labels,
     and the San Miguel River ribbon traced along the valley floor of the elevation data.
   - Airport briefing notes for KTEX (sim-ui.js reads FWORLD.extBrief when briefing.json has no entry).
   - Lesson "Into Telluride from Placerville" in the mountain group.
   Elevation for the area: Mapzen/AWS Terrain Tiles (terrarium), zoom 9 base and a zoom 11 patch around KTEX, in terrain/elev.png. */
(function(){
"use strict";
const FT=0.3048,NM=1852,R2D=180/Math.PI;
const X=window.FTEX={data:null};
const W=window.FWORLD;
function inPoly(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(((a[1]>z)!==(b[1]>z))&&(x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]))c=!c;}return c;}
/* ---------- field tables: register before the world loads ---------- */
if(window.FKFIELD&&FKFIELD.fields&&!FKFIELD.fields.KTEX)FKFIELD.fields.KTEX={data:"field-KTEX.json",
  /* FAA 5010 runway ends via AirNav (effective 26 Nov 2026). Markings nonprecision both ends (5010). Instrument end 9 (RNAV and LOC RWY 09).
     Displaced thresholds 200 ft each end (5010). autoHold: no hold lines on the FAA diagram; 200 ft is a simulator value. */
  end:{"09":[37,57.379355,107,55.239125,9038.1],"27":[37,57.078012,107,53.809867,9069.7]},
  mk:{"09":"N","27":"N"},instr:{"09":1},dt:{"09":200,"27":200},autoHold:200};
if(window.FBLDG&&FBLDG.fields&&!FBLDG.fields.KTEX)FBLDG.fields.KTEX={data:"detail-KTEX.json",parked:4,segCircle:true/* 5010: segmented circle, lighted wind indicator */,name:"TELLURIDE REGIONAL AIRPORT"};
/* ---------- data ---------- */
X.load=async function(base){const d=await fetch((base||"")+"terrain/telluride.json").then(r=>r.ok?r.json():null).catch(()=>null);X.data=d;if(!d)return;
  const F=W.feat;if(F){(d.towns||[]).forEach(t=>{if(F.towns.some(o=>o.n===t.n))return;const [x,z]=W.llToXZ(t.lat,t.lon);F.towns.push({n:t.n,pop:t.pop,x,z});});
    (d.rivers||[]).forEach(r=>{if(!F.rivers.some(o=>o.n===r.n&&o.tex))F.rivers.push({n:r.n,p:r.p,tex:1});});}
  W.extBrief=Object.assign(W.extBrief||{},d.brief||{});
  /* the cleared area around the field (runway, taxiways and apron plus 90 m, from field-KTEX.json): no trees there */
  try{const f=await (await fetch((base||"")+"terrain/airports/field-KTEX.json")).json();const P=f.aero||[];if(P.length>2){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;P.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});X.clear={P,bb:[x0,x1,z0,z1]};}}catch(e){}
  addCheckpoints();};
function addCheckpoints(){const L=window.FLAND,d=X.data;if(!L||!d||!L.cps)return;(d.checkpoints||[]).forEach(c=>{if(L.cps.some(o=>o.id===c.id))return;const [x,z]=W.llToXZ(c.lat,c.lon);L.cps.push(Object.assign({},c,{x,z}));});L.sayIndex=null;}
if(W&&!W._texWrap){W._texWrap=1;const ol=W.load;W.load=async function(base){const r=await ol.apply(this,arguments);try{await X.load(base);}catch(e){console.warn("Telluride: "+e);}return r;};}
/* the landmarks module reloads its checkpoint list on each world load: add ours again after it */
if(window.FLAND&&!FLAND._texWrap){FLAND._texWrap=1;const ll=FLAND.load;FLAND.load=async function(){const r=await ll.apply(this,arguments);addCheckpoints();return r;};
  /* kinds this branch does not know yet get a plain label on the card */
  const oc=FLAND.card;if(oc)FLAND.card=function(el,c){const r=oc.apply(this,arguments);try{const s=el.querySelector(".sub");if(s&&/^undefined/.test(s.textContent))s.textContent=s.textContent.replace(/^undefined/,c.kind==="pass"?"Mountain pass":c.kind==="ski"?"Ski area":"Landmark");}catch(e){}return r;};}
/* runway lighting for the approach light builder (sim-airports.js reads FAIRPORT.lighting) */
if(window.FAIRPORT&&!FAIRPORT._texWrap){FAIRPORT._texWrap=1;const lg=FAIRPORT.lighting;FAIRPORT.lighting=function(id){if(id==="KTEX"&&X.data&&X.data.light)return X.data.light.KTEX;return lg?lg.apply(this,arguments):null;};
  /* KTEX has no entry in airports/features.json (no OSM data); an empty one lets the detailed building builder (FBLDG) run there */
  const ta=FAIRPORT.treeAt;if(ta)FAIRPORT.treeAt=function(x,z){const C=X.clear;if(C&&x>=C.bb[0]&&x<=C.bb[1]&&z>=C.bb[2]&&z<=C.bb[3]&&inPoly(C.P,x,z))return false;return ta.apply(this,arguments);};
  const inf=FAIRPORT.info,EMPTY={buildings:[],towers:[],taxi:[],hold:[]};if(inf){FAIRPORT.info=function(id){const r=inf.apply(this,arguments);return r||(id==="KTEX"?EMPTY:r);};FAIRPORT.featuresFor=FAIRPORT.info;}}

/* ---------- lesson: Into Telluride from Placerville ---------- */
const L=window.FLESSONS;
if(L&&L.helpers&&!L.byId("tex")){
  const H=L.helpers,until=(say,fn,extra)=>Object.assign({say,until:fn},extra||{}),act=fn=>({act:fn});
  const PLV=[38.0166587,-108.0534031];/* Placerville, USGS GNIS 204743 */
  const GPA=3.55;/* runway 9 PAPI glide path angle, FAA 5010 */
  const gate=500;/* course target: stabilized by 500 ft above the runway */
  /* height above the runway 9 threshold (ft), glide path error from the PAPI angle (deg), distance to the threshold (NM) */
  const geo=(s,Ls)=>{const e=Ls.rw;if(!e)return null;const a=Ls.distFromThr(s),h=s.pos[1]-(s.gz||0)-e.e,dx=300-a;return {hat:h/FT,gp:dx>150?Math.atan2(h,dx)*R2D-GPA:null,nm:-a/NM,lat:Ls.lat(s)};};
  const lesson={id:"tex",group:"mtn",title:"Into Telluride: up the San Miguel valley to runway 9",where:"Over Placerville, 10,500 ft, 25°C; KTEX 9,070 ft on a mesa",topics:["da","landperf","illusions"],
    acs:"ACS: stabilized approach at the recommended speed +10/−5 kt; touch down within 400 ft beyond the aim point.",vapp:65,
    setup:()=>{const w=W,e=w.rwEnd("KTEX","09"),[px,pz]=w.llToXZ(PLV[0],PLV[1]);const fx=e.x-e.ux*5.5*NM,fz=e.z-e.uz*5.5*NM;/* aim for a point 5.5 NM out on the extended centerline */
      const brgT=(Math.atan2(fx-px,-(fz-pz))*R2D+360)%360,mv=w.magVarAt(px,pz);
      return H.at(PLV[0],PLV[1],10500,(brgT-mv+360)%360,{kias:85,thr:0.66,trim:-0.02,tempC:25,weight:2300,windFrom:90+9,windKt:6,_rw:["KTEX","09"]});},
    brief:"<p>Telluride Regional sits on a mesa at 9,070 ft, about 1,000 ft above the San Miguel River, with rising terrain in every direction. There's no tower: you self-announce on CTAF 123.0. Most pilots land on runway 9 and take off on runway 27 when the wind allows, so arrivals come up the valley from the west and departures leave the same way, away from the high ground east of the field.</p>"
      +"<p>You start over Placerville at 10,500 ft, where the river bends. Follow the valley east and southeast, line up with runway 9 by about 4 NM, and fly the PAPI down. It's set at 3.55 degrees, steeper than the 3 degrees you're used to.</p>"
      +"<p><b>Density altitude.</b> Standard temperature at 9,070 ft is about −3°C. Today it's 25°C, 28 degrees above standard, so the density altitude is about 12,400 ft (rule of thumb: 120 ft for each degree above standard). The airplane flies the same <b>indicated</b> airspeeds, but your true airspeed on final will be about 25 percent higher than the 65 knots on the dial, so the ground comes at you fast and the landing roll is long. A go-around climbs poorly. Lean the mixture before you descend.</p>"
      +"<p><b>The mesa.</b> On short final the ground drops away under you, which can make you feel high and tempt you to dive. Expect sink and turbulence at the mesa edge (FAA remark). Keep 65 knots until you're over the runway.</p>"
      +"<p>Graded: altitude and airspeed in the valley, a stabilized approach by 500 ft above the runway (on speed +10/−5 kt, within 1 degree of the PAPI path, lined up, sink under 1,000 fpm), and the landing.</p>",
    steps:[
      until("Fly up the valley at 10,500 ft and 85 knots. The river and CO 145 are below you. Turn to line up with runway 9 (096° magnetic) by about 4 NM out.",(s,c,Ls)=>{const g=geo(s,Ls);return g&&g.nm<4.2&&Math.abs(g.lat)<600;},
        {max:420,track:{alt:[10500,200],ias:[85,10,10]},grade:true,set:s=>{s.ctl.mix=Math.max(0.62,(s.mixOpt||0.7)+0.03);}}),
      until("Final: power back, flaps 30, 65 knots. Two white and two red on the PAPI. Announce on CTAF.",(s,c,Ls)=>{const g=geo(s,Ls);return !g||g.hat<gate||s.wow;},
        {max:300,track:{ias:[65,10,5],cl:[0,60]},grade:true,set:s=>{s.ctl.flapIdx=3;}}),
      act((s,c,Ls)=>{const g=geo(s,Ls),bad=[];if(!g)return;const ias=s.inst.ias,vs=s.inst.vsi;
        if(ias>75)bad.push("fast ("+Math.round(ias)+" kt)");if(ias<60)bad.push("slow ("+Math.round(ias)+" kt)");if(g.gp!=null&&Math.abs(g.gp)>1)bad.push(g.gp>0?"high":"low");
        if(Math.abs(g.lat)>30)bad.push("off centerline");if(vs<-1000)bad.push("sinking "+Math.round(-vs)+" fpm");
        Ls.texGate=!bad.length;Ls.note(bad.length?"Not stabilized at "+gate+" ft above the runway: "+bad.join(", ")+". At a mesa airport that is a go-around.":"Stabilized at "+gate+" ft above the runway: on speed, on the PAPI path and lined up.",!!bad.length);}),
      until("Keep it stable over the mesa edge. Expect a bump or some sink, hold 65 knots.",s=>s.out.agl<20||s.wow,{max:120,track:{ias:[65,10,5],cl:[0,20]},grade:true}),
      until("Flare and touch down.",s=>s.wow&&s.lastTouch,{max:40}),
      until("Stop. Note how long the roll is at this density altitude.",s=>s.out.gs<3,{max:90,landing:true})],
    grade:Ls=>Ls.texGate!==false,noStall:true};
  const i=L.list.findIndex(x=>x.id==="eagle");if(i>=0)L.list.splice(i+1,0,lesson);else L.list.push(lesson);}
})();
