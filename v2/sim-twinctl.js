/* Ground School flight simulator: clickable cockpit controls for the Cessna 310 and the Twin Otter, plus the
   boost pump, cowl flap and gear handle for the 182 family. Built on the hotspot machinery in sim-cockpit3d.js
   (FCOCK3D): hover highlights the part and shows its name, click acts, Shift+click goes the other way, the mouse
   wheel moves levers. Everything moves the same sim controls the keyboard does (sim.lever per engine, sim.ctl.flapIdx,
   sim.ctl.gearDown with the squat switch, sim.ctl.cowl) and goes through FSWITCH (sim-start.js, sim-start2.js) and
   FELEC (master, alternators or generators, avionics, lights). Engine levers are the existing lever meshes from
   sim-plane.js (the 310 quadrant, the Twin Otter overhead console) with hit boxes that ride on them; the switches
   are small meshes on a tilted sub panel built here. Switch labels are printed on the panel. */
(function(){
"use strict";
const K={};window.FTWINCTL=K;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SWI=()=>window.FSWITCH,EL=()=>window.FELEC;
const BV=(bx,by,bz)=>({x:by,y:-bz+0.12,z:-bx});             /* body axes to model space, as sim-plane.js */
const SIDE=["Left","Right"];
const pct=v=>Math.round(v*100)+"%";
/* ---------- lever behavior ---------- */
function nextDetent(list,v,dir){if(dir>0){for(const d of list)if(d>v+0.02)return d;return list[list.length-1];}for(let i=list.length-1;i>=0;i--)if(list[i]<v-0.02)return list[i];return list[0];}
const DET={thr:[0,0.1,0.25,0.5,0.75,1],thrTP:[-0.35,-0.1,0,0.1,0.25,0.5,0.75,1],prop:[0,0.3,0.65,1],mixTP:[0,0.3,1]};
function levSpec(k,tp){
  if(k==="thr")return {name:tp?"Power lever":"Throttle",det:tp?DET.thrTP:DET.thr,step:0.03,txt:v=>tp?(v<-0.02?"REVERSE/BETA "+pct(-v):v<0.02?"IDLE":pct(v)):(v<0.02?"closed":v<0.2?"cracked open ("+pct(v)+")":pct(v))};
  if(k==="prop")return {name:"Propeller lever",det:DET.prop,step:0.04,txt:v=>v<0.04?"FEATHER":v>=0.995?"MAX RPM":pct(v)};
  if(tp)return {name:"Condition lever",det:DET.mixTP,step:0.05,txt:v=>v<0.05?"CUTOFF":v<0.5?"LOW IDLE":"HIGH IDLE (run)"};
  return {name:"Mixture",det:null,step:0.03,txt:v=>v<0.05?"IDLE CUTOFF":v>=0.995?"RICH":pct(v)};}
function leverClick(sim,k,i,e,tp){const sp=levSpec(k,tp),cur=sim.ctl[k+"E"][i],sh=e&&e.shiftKey;let v;
  if(sp.det)v=nextDetent(sp.det,cur,sh?-1:1);else v=sh?clamp(cur-0.1,0,1):(cur<0.5?1:0);/* mixture: click toggles cutoff and rich, Shift+click leans a little */
  SWI().leverE(sim,k,i,v);}
function leverWheel(sim,k,i,d,tp){const sp=levSpec(k,tp),cur=sim.ctl[k+"E"][i];SWI().leverE(sim,k,i,clamp(cur+d*sp.step,tp&&k==="thr"?-0.35:0,1));}

/* ---------- printed labels ---------- */
function labelTexture(t,w,h,items,bg){const cv=document.createElement("canvas");cv.width=Math.round(w*1000);cv.height=Math.round(h*1000);const g=cv.getContext("2d");
  g.fillStyle=bg||"#25282c";g.fillRect(0,0,cv.width,cv.height);g.strokeStyle="#3d4147";g.lineWidth=3;g.strokeRect(2,2,cv.width-4,cv.height-4);
  g.textAlign="center";g.textBaseline="middle";g.font="700 18px system-ui,sans-serif";
  items.forEach(it=>{const px=cv.width/2+it.x*1000,py=cv.height/2-it.y*1000;g.fillStyle=it.col||"#cdd2d8";g.fillText(it.lbl,px,py+(it.dy!=null?it.dy:30));});
  const tex=new t.CanvasTexture(cv);tex.anisotropy=4;return tex;}

/* ---------- builders for the switch parts ---------- */
function mk(api){const t=api.t,part=api.part;
  const o={};
  o.toggle=(name,label,x,y,col,get,set,sp,big)=>({name,p:[x,y,0.014],hit:[big?0.045:0.04,0.05,0.05],label:s=>label+": "+(get(s)?"ON":"OFF")+" (click)",
    build:(hs,g)=>{part(hs,new t.BoxGeometry(big?0.03:0.02,big?0.036:0.014,0.01),0x111315,[0,0,-0.004]);hs.lever=part(hs,new t.BoxGeometry(big?0.024:0.009,big?0.03:0.032,big?0.016:0.009),col,[0,0,0.007]);},
    click:(s,e)=>set(s,!get(s),e),anim:(hs,s)=>{hs.lever.rotation.x=get(s)?-0.5:0.5;}});
  const MA={OFF:-1.0,R:-0.5,L:0,BOTH:0.5,START:1.0};
  o.key=(name,label,x,y,i)=>({name,p:[x,y,0.014],hit:[0.06,0.06,0.05],label:s=>{const SW=SWI(),v=SW.getE(s,"mE",i);return label+": "+v+" (click to turn right, Shift+click left)"+(v==="START"&&s.sw.whyE&&s.sw.whyE[i]?" ["+s.sw.whyE[i]+"]":"");},
    build:(hs,g)=>{const d=part(hs,new t.CylinderGeometry(0.024,0.024,0.008,20),0x8a9097);d.rotation.x=Math.PI/2;hs.key=new t.Group();g.add(hs.key);part(hs,new t.BoxGeometry(0.006,0.03,0.012),0xd4b65a,[0,0,0.01],hs.key);part(hs,new t.BoxGeometry(0.02,0.012,0.004),0xd4b65a,[0,0.018,0.012],hs.key);},
    click:(s,e)=>{SWI().cycleE(s,"mE",i,e&&e.shiftKey?-1:1);},anim:(hs,s)=>{hs.key.rotation.z=-(MA[SWI().getE(s,"mE",i)]||0);}});
  o.rotary=(name,label,x,y,i,list,angs)=>({name,p:[x,y,0.014],hit:[0.07,0.07,0.05],label:s=>label+": "+SWI().getE(s,"fuelE",i)+" (click to turn, Shift+click back)",
    build:(hs,g)=>{const d=part(hs,new t.CylinderGeometry(0.03,0.03,0.01,22),0x3a3d42);d.rotation.x=Math.PI/2;hs.ptr=new t.Group();g.add(hs.ptr);part(hs,new t.BoxGeometry(0.01,0.05,0.012),0xc0392b,[0,0.012,0.01],hs.ptr);},
    click:(s,e)=>SWI().cycleE(s,"fuelE",i,e&&e.shiftKey?-1:1),anim:(hs,s)=>{hs.ptr.rotation.z=-(angs[SWI().getE(s,"fuelE",i)]||0);}});
  return o;}

/* ---------- the twin cockpit ---------- */
K.build=function(api,sim,own){const t=api.t,part=api.part,B=api.B,SW=SWI(),ty=sim.ac.id,ot=ty==="dhc6",tp=sim.ac.engines[0].kind==="tp",tw=own.tw;if(!tw||!SW)return;
  const hot=api.hotList(),add=(def,par)=>api.addHot(def,par),M=mk(api);
  /* 1. engine levers: hit boxes ride on the existing lever meshes */
  (own.lev||[]).forEach(L=>{const i=L.e,k=L.k,sp=levSpec(k,tp),hit=new t.Mesh(new t.BoxGeometry(0.042,0.045,0.045),new t.MeshBasicMaterial({visible:false}));
    hit.position.set(0,L.knob.position.y,0);L.pv.add(hit);
    const hs={name:k+i,hitMesh:hit,grp:L.pv,mats:[L.knob.material],anim:()=>{},
      label:s=>SIDE[i]+" "+sp.name.toLowerCase()+": "+sp.txt(s.ctl[k+"E"][i])+" (click, Shift+click or mouse wheel)",
      click:(s,e)=>leverClick(s,k,i,e,tp),wheel:(s,d)=>leverWheel(s,k,i,d,tp)};hit.userData.hs=hs;hot.push(hs);});
  /* 2. the sub panel, tilted toward the pilot, below the instrument panel */
  /* the 310 quadrant box would hide a panel tucked under the instruments, so its panel sits farther aft and tips up toward the eye */
  const c=ot?BV(tw.PX-0.12,0,tw.PB+0.14):BV(tw.PX-0.24,0,tw.PB+0.17),W=ot?1.22:1.1,H=0.23,sp=new t.Group();sp.position.set(c.x,c.y,c.z);sp.rotation.x=ot?-0.6:-0.8;api.B.root.add(sp);
  const spBack=new t.Mesh(new t.BoxGeometry(W,H,0.03),new t.MeshLambertMaterial({color:0x23262a}));spBack.position.z=-0.016;sp.add(spBack);
  const R1=0.058,R2=-0.052;
  /* layout, in the panel's own x (right) and y (up) */
  const L1=ot?[["master","BATT",-0.27],["gen0","GEN L",-0.21],["gen1","GEN R",-0.15],["avionics","AVNX",-0.09],["beacon","BCN",-0.03],["strobe","STRB",0.03],["nav","NAV",0.09],["land","LAND",0.15],["taxi","TAXI",0.21],["pitot","PITOT",0.27]]
    :[["master","BATT",-0.50],["alt0","ALT L",-0.44],["alt1","ALT R",-0.38],["avionics","AVNX",-0.32],["beacon","BCN",-0.24],["strobe","STRB",-0.18],["nav","NAV",-0.12],["land","LAND",-0.06],["taxi","TAXI",0],["pitot","PITOT",0.06],["boost0","PUMP L",0.17],["boost1","PUMP R",0.23]];
  const labels=L1.map(a=>({lbl:a[1],x:a[2],y:R1,dy:30}));
  const swHot=(id,lbl,x,y)=>{const E=EL();let d;
    if(id==="pitot"){d=M.toggle("pitot","Pitot heat",x,y,0xd8d8d8,s=>!!(E&&E.state(s).sw.pitot),(s,v)=>{if(E)E.setSwitch(s,"pitot",v);});}
    else if(id==="master"){d=M.toggle("master","Battery master",x,y,0xc0392b,s=>!!s.sw.master,(s,v)=>SW.set(s,"master",v),null,true);}
    else if(id==="avionics"){d=M.toggle("avionics","Avionics master",x,y,0x2f5f9e,s=>!!s.sw.avionics,(s,v)=>SW.set(s,"avionics",v),null,true);}
    else if(/^(alt|gen)(\d)$/.test(id)){const i=+id.slice(-1),nm=(ot?"Generator ":"Alternator ")+SIDE[i].toLowerCase();d=M.toggle(id,nm,x,y,0xe8b923,s=>SW.getE(s,"alt",i),(s,v)=>SW.setE(s,"alt",i,v),null,true);}
    else if(/^boost(\d)$/.test(id)){const i=+id.slice(-1);d=M.toggle(id,"Fuel boost pump, "+SIDE[i].toLowerCase(),x,y,0x2f9e5f,s=>SW.getE(s,"boost",i),(s,v)=>SW.setE(s,"boost",i,v),null,true);}
    else d=M.toggle(id,{beacon:"Beacon",strobe:"Strobes",nav:"Nav lights",land:"Landing light",taxi:"Taxi light"}[id],x,y,0xd8d8d8,s=>!!s.sw[id],(s,v)=>SW.set(s,id,v));
    add(d,sp);};
  L1.forEach(a=>swHot(a[0],a[1],a[2],R1));
  /* row 2 */
  const MAGI=[-0.46,-0.30];
  if(!ot){
    add(M.key("mag0","Left magneto and starter",MAGI[0],R2,0),sp);add(M.key("mag1","Right magneto and starter",MAGI[1],R2,1),sp);
    labels.push({lbl:"L START",x:MAGI[0],y:R2,dy:38},{lbl:"R START",x:MAGI[1],y:R2,dy:38});
    const FA={OFF:Math.PI,ON:0,XFEED:Math.PI/2};
    add(M.rotary("fuel0","Left fuel selector",-0.12,R2,0,null,FA),sp);add(M.rotary("fuel1","Right fuel selector",0.04,R2,1,null,FA),sp);
    labels.push({lbl:"FUEL L",x:-0.12,y:R2,dy:42},{lbl:"FUEL R",x:0.04,y:R2,dy:42});
    labels.push({lbl:"COWL",x:0.20,y:R2,dy:42},{lbl:"GEAR",x:0.32,y:R2,dy:42},{lbl:"FLAPS",x:0.46,y:R2,dy:42},{lbl:"PARK",x:0.36,y:R1});
    /* cowl flap lever (both), gear handle, flap lever */
    add({name:"cowl",p:[0.20,R2,0.014],hit:[0.05,0.1,0.05],label:s=>"Cowl flaps: "+(s.ctl.cowl>0.75?"OPEN":s.ctl.cowl>0.25?"HALF":"CLOSED")+" (click, Shift+click the other way)",
      build:(hs,g)=>{part(hs,new t.BoxGeometry(0.01,0.08,0.004),0x0c0d0f);hs.h=part(hs,new t.BoxGeometry(0.026,0.014,0.024),0xe8e8e8,[0,0,0.014]);},
      click:(s,e)=>{const c=s.ctl;c.cowl=e&&e.shiftKey?(c.cowl>0.75?0.5:c.cowl>0.25?0:1):(c.cowl>0.75?0:c.cowl>0.25?1:0.5);},anim:(hs,s)=>{hs.h.position.y=-0.03+0.06*s.ctl.cowl;}},sp);
    add(gearHot(api,0.32,R2),sp);
    add(flapHot(api,0.46,R2+0.01),sp);
  }else{
    const R2x=[["boost0","PUMP L",-0.27],["ign0","IGN L",-0.21],["starter0","START L",-0.15],["starter1","START R",0.15],["ign1","IGN R",0.21],["boost1","PUMP R",0.27]];
    R2x.forEach(([id,lbl,x])=>{const i=+id.slice(-1),kind=id.replace(/\d$/,"");const T=kind==="boost"?["Fuel boost pump",0x2f9e5f]:kind==="ign"?["Ignition",0xe8b923]:["Starter",0xc0392b];
      add(M.toggle(id,T[0]+", "+SIDE[i].toLowerCase(),x,R2,T[1],s=>SW.getE(s,kind,i),(s,v)=>SW.setE(s,kind,i,v),null,true),sp);labels.push({lbl:lbl,x,y:R2,dy:30});});
    labels.push({lbl:"PARK",x:-0.52,y:R2,dy:42},{lbl:"FLAPS",x:0.50,y:R2,dy:42});
    add(flapHot(api,0.50,R2+0.01),sp);
  }
  /* parking brake: a pull handle, on the left of the sub panel */
  add({name:"park",p:[ot?-0.52:0.36,ot?R2:R1,0.014],hit:[0.06,0.045,0.07],label:s=>"Parking brake: "+(s.sw.park?"SET":"OFF")+" (click)",
    build:(hs,g)=>{hs.sh=new t.Group();g.add(hs.sh);part(hs,new t.BoxGeometry(0.045,0.014,0.012),0x2a2d31,[0,0,0.02],hs.sh);part(hs,new t.CylinderGeometry(0.004,0.004,0.03,6),0xb8bec5,[0,0,0.005],hs.sh).rotation.x=Math.PI/2;},
    click:s=>SW.set(s,"park",!s.sw.park),anim:(hs,s)=>{hs.sh.position.z=s.sw.park?0.03:0.0;}},sp);
  /* printed labels */
  const lt=new t.Mesh(new t.PlaneGeometry(W-0.02,H-0.02),new t.MeshBasicMaterial({map:labelTexture(t,W-0.02,H-0.02,labels),color:0xdddddd}));lt.position.z=0.0005;sp.add(lt);
  /* clear prop: the pilot's side window */
  const e=tw.EYE,wp=BV(e[0]+(ot?0.2:0.12),-(ot?0.62:0.56),e[2]+0.05);
  add({name:"clear",p:[wp.x,wp.y,wp.z],hit:[0.1,0.1,0.05],label:s=>"Side window: call \"CLEAR PROP\" (click)"+(s.sw.cleared?" - called":""),
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.012,0.05,0.016),0x9aa1a8);part(hs,new t.BoxGeometry(0.02,0.012,0.03),0x2a2d31,[0.008,0.02,0]);hs.grp.rotation.y=Math.PI/2;},
    click:s=>{SW.set(s,"cleared",true);api.toast("\"CLEAR PROP!\" Nobody near the propellers.");}},api.B.root);
  /* 3. flaps: the same detents the F and R keys use */
};
function flapHot(api,x,y){const t=api.t,part=api.part;
  return {name:"flaps",p:[x,y,0.014],hit:[0.05,0.14,0.05],label:s=>"Flaps: "+((s.ac.flapDetents||[0,10,20,30])[s.ctl.flapIdx])+"° (click down, Shift+click up, or wheel)",
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.01,0.1,0.004),0x0c0d0f);hs.h=part(hs,new t.BoxGeometry(0.03,0.014,0.024),0xe8e8e8,[0,0,0.014]);},
    click:(s,e)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;s.ctl.flapIdx=clamp(s.ctl.flapIdx+(e&&e.shiftKey?-1:1),0,n);},
    wheel:(s,d)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;s.ctl.flapIdx=clamp(s.ctl.flapIdx+(d>0?-1:1),0,n);},
    anim:(hs,s)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;hs.h.position.y=0.04-0.08*s.ctl.flapIdx/n;}};}
function gearHot(api,x,y){const t=api.t,part=api.part;
  return {name:"gear",p:[x,y,0.014],hit:[0.06,0.1,0.06],label:s=>"Gear handle: "+(s.ctl.gearDown?"DOWN":"UP")+(s.wow?" (squat switch: stays down on the ground)":" (click)"),
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.012,0.09,0.004),0x0c0d0f);hs.h=part(hs,new t.CylinderGeometry(0.018,0.018,0.012,16),0xe8e8e8,[0,0,0.014]);hs.h.rotation.x=Math.PI/2;},
    click:s=>{if(s.ac.gear!=="retract"){api.toast("Fixed gear.");return;}if(s.wow&&s.ctl.gearDown){api.toast("Gear stays down on the ground (squat switch).");return;}s.ctl.gearDown=!s.ctl.gearDown;api.toast(s.ctl.gearDown?"Gear DOWN":"Gear UP");},
    anim:(hs,s)=>{hs.h.position.y=s.ctl.gearDown?-0.03:0.03;}};}

/* ---------- 182 family additions (single engine, same panel as the 172) ---------- */
K.buildSingle=function(api,sim){const t=api.t,part=api.part,SW=SWI(),M=mk(api);if(!SW)return;const ZP=-0.97;
  /* the fuel boost pump takes the primer's place */
  const d=M.toggle("boost","Fuel boost pump",-0.41,-0.03,0x2f9e5f,s=>!!(s.sw.boost&&s.sw.boost[0]),(s,v)=>SW.setE(s,"boost",0,v),null,true);d.p=[-0.41,-0.03,ZP+0.012];api.addHot(d);
  if(sim.ac.cowl)api.addHot({name:"cowl",p:[0.29,-0.11,ZP+0.006],hit:[0.045,0.1,0.05],label:s=>"Cowl flaps: "+(s.ctl.cowl>0.75?"OPEN":s.ctl.cowl>0.25?"HALF":"CLOSED")+" (click, Shift+click the other way)",
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.01,0.08,0.004),0x0c0d0f);hs.h=part(hs,new t.BoxGeometry(0.026,0.014,0.024),0xe8e8e8,[0,0,0.014]);},
    click:(s,e)=>{const c=s.ctl;c.cowl=e&&e.shiftKey?(c.cowl>0.75?0.5:c.cowl>0.25?0:1):(c.cowl>0.75?0:c.cowl>0.25?1:0.5);},anim:(hs,s)=>{hs.h.position.y=-0.03+0.06*s.ctl.cowl;}});
  if(sim.ac.gear==="retract"){const g=gearHot(api,0.37,-0.1);g.p=[0.37,-0.1,ZP+0.006];api.addHot(g);}};
})();
