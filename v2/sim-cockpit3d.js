/* Ground School flight simulator: a working 3D instrument panel and clickable cockpit controls.
   The gauges are drawn with the same 2D code as the instrument strip (sim-panel.js, FPANEL.withCtx) into one
   1024 px atlas canvas, used as a CanvasTexture on the cockpit panel and refreshed about 15 times a second
   while the cockpit view is shown, so the needles always match the strip. 172 and 182 family: six-pack,
   VOR, tachometer (or MP, RPM, CHT, fuel flow), fuel, oil pressure and oil temperature, a radio display,
   and clickable switches, knobs, key, flap lever, fuel selector and parking brake. 310 and Twin Otter: the
   painted panel is redrawn live with the six-pack and per-engine gauges (no clickable controls yet).
   Hooked from sim-world.js: FCOCK3D.frame(sim,dt,own,cockpitView,R) after own.animate. */
(function(){
"use strict";
const C={hz:15};window.FCOCK3D=C;
const CELL=256,GR=104;            /* atlas cell size and gauge radius in pixels */
let B=null,simRef=null,Rref=null,tip=null,hover=null,down=null,ray=null;
C.redraws=0;C.last={};
const PANEL_BG="#2f3237";
function T(){return window.THREE;}
function acOf(sim){return sim.ac||window.FSIM.AC;}
function typeOf(sim){return (sim.ac&&sim.ac.id)||"c172";}

/* ---------- gauge atlas for the 172 and 182 family ---------- */
/* each gauge: atlas cell, center on the panel (model x,y), size in metres, and a draw function */
function gaugeList(sim){const multi=sim.multi,cs=multi&&sim.ac.engines[0].kind!=="tp";
  const six=[["asi",-0.405,0.355],["ai",-0.305,0.355],["alt",-0.205,0.355],["tc",-0.405,0.255],["hi",-0.305,0.255],["vsi",-0.205,0.255]].map(a=>({id:a[0],x:a[1],y:a[2],sz:0.095}));
  const L=six.concat([{id:"cdi",x:-0.105,y:0.355,sz:0.085},{id:"fuel",x:-0.495,y:0.30,sz:0.06},{id:"oilp",x:-0.495,y:0.235,sz:0.06},{id:"oilt",x:-0.495,y:0.17,sz:0.06}]);
  if(cs)L.push({id:"mp",x:-0.105,y:0.255,sz:0.085},{id:"rpm",x:-0.105,y:0.155,sz:0.075},{id:"cht",x:-0.205,y:0.155,sz:0.07},{id:"ff",x:-0.405,y:0.155,sz:0.07});
  else L.push({id:"tach",x:-0.105,y:0.255,sz:0.085});
  L.forEach((g,i)=>{g.col=i%4;g.row=Math.floor(i/4);});return L;}
function drawGauge(G,id,x,y,r,sim,S){const ac=acOf(sim),o=sim.out,E=o.engs||[],pw=window.FSWITCH?FSWITCH.powered(sim):true;
  switch(id){case"asi":G.asi(x,y,r,S,ac);break;case"ai":G.ai(x,y,r,S);break;case"alt":G.alt(x,y,r,S);break;case"tc":G.tc(x,y,r,S);break;
    case"hi":G.hi(x,y,r,S);break;case"vsi":G.vsi(x,y,r,S);break;case"tach":G.tach(x,y,r,S);break;case"cdi":G.cdi(x,y,r,S);break;
    case"fuel":G.eg(x,y,r,"FUEL",0,60,[pw?sim.fuel:0],[[0,5,"#e5302a"]],10,null,"GAL");break;
    case"oilp":G.eg(x,y,r,"OIL PRESS",0,115,[sim.oilP||0],[[0,20,"#e5302a"],[50,90,"#20b04b"],[100,115,"#e5302a"]],25,null,"PSI");break;
    case"oilt":G.eg(x,y,r,"OIL TEMP",50,250,[sim.oilT||0],[[100,245,"#20b04b"],[245,250,"#e5302a"]],50,null,"°F");break;
    case"mp":{const e0=sim.ac.engines[0];G.eg(x,y,r,"MAN PRESS",10,35,E.map(e=>e.mp),[[15,e0.ratedMP,"#20b04b"]],5,null,"IN HG");break;}
    case"rpm":{const e0=sim.ac.engines[0];G.eg(x,y,r,"RPM",0,30,E.map(e=>e.rpm/100),[[e0.minGov/100,e0.maxRPM/100,"#20b04b"]],5,null,"x100");break;}
    case"cht":G.eg(x,y,r,"CHT",100,500,E.map(e=>e.cht),[[200,460,"#20b04b"],[460,500,"#e5302a"]],100,v=>v/100,"x100 °F");break;
    case"ff":G.eg(x,y,r,"FUEL FLOW",0,sim.ac.engines.length>1?24:20,E.map(e=>e.ff),[[0,17,"#20b04b"]],4,null,"GPH");break;}}
function redrawAtlas(sim){const g=B.ctx,S=window.FPANEL.state(sim);g.setTransform(1,0,0,1,0,0);
  window.FPANEL.withCtx(g,G=>{B.gauges.forEach(q=>{const x0=q.col*CELL,y0=q.row*CELL;g.save();g.beginPath();g.rect(x0,y0,CELL,CELL);g.clip();g.fillStyle=PANEL_BG;g.fillRect(x0,y0,CELL,CELL);
    drawGauge(G,q.id,x0+CELL/2,y0+CELL/2,GR,sim,S);g.restore();});});
  B.tex.needsUpdate=true;C.redraws++;C.last={ias:sim.inst.ias,alt:sim.inst.alt,rpm:sim.out.rpm,oilP:sim.oilP,t:performance.now()};}
function drawRadio(sim){const g=B.rctx,w=B.rcv.width,h=B.rcv.height;g.setTransform(1,0,0,1,0,0);g.fillStyle="#111214";g.fillRect(0,0,w,h);
  const on=window.FSWITCH?FSWITCH.avionicsOn(sim):true,st=window.FATC&&FATC.state&&FATC.state();
  g.strokeStyle="#3b3f45";g.lineWidth=4;g.strokeRect(2,2,w-4,h-4);g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
  if(!on){g.fillStyle="#2a2c30";g.font="600 22px ui-monospace,monospace";g.textAlign="center";g.textBaseline="middle";g.fillText("AVIONICS OFF",w/2,h/2);B.rtex.needsUpdate=true;return;}
  const r=st&&st.radio,f=v=>v==null?"---.--":Number(v).toFixed(2);g.font="700 34px ui-monospace,monospace";g.textBaseline="middle";
  [[1,h*0.25],[2,h*0.75]].forEach(([n,y])=>{const c=r?r["com"+n]:{a:null,s:null};g.textAlign="left";g.fillStyle="#7d8590";g.font="600 18px ui-monospace,monospace";g.fillText("COM"+n,14,y);
    g.font="700 34px ui-monospace,monospace";g.fillStyle="#38e07b";g.fillText(f(c.a),80,y);g.fillStyle="#2a9e5a";g.fillText(f(c.s),250,y);});
  g.textAlign="right";g.font="600 18px ui-monospace,monospace";g.fillStyle="#7d8590";g.fillText("XPDR",w-110,h*0.25);g.fillStyle="#f2c21b";g.font="700 30px ui-monospace,monospace";g.fillText(r?r.xpdr.code:"1200",w-14,h*0.25);
  g.font="600 16px ui-monospace,monospace";g.fillStyle="#7d8590";g.fillText("CLICK FOR ATIS",w-14,h*0.75);B.rtex.needsUpdate=true;}

/* ---------- hotspots: switches, knobs and levers you can click ---------- */
function mkMat(col){return new (T().MeshLambertMaterial)({color:col,emissive:0x000000});}
function addHot(def,parent){const t=T(),grp=new t.Group();grp.position.set(def.p[0],def.p[1],def.p[2]);if(def.rot)grp.rotation.set(def.rot[0],def.rot[1],def.rot[2]);(parent||B.root).add(grp);if(!def.anim)def.anim=()=>{};
  const hit=new t.Mesh(new t.BoxGeometry(def.hit[0],def.hit[1],def.hit[2]),new t.MeshBasicMaterial({visible:false}));grp.add(hit);
  const hs=Object.assign({},def,{grp,hitMesh:hit,mats:[]});hit.userData.hs=hs;if(def.build)def.build(hs,grp,t);B.hot.push(hs);return hs;}
function part(hs,geo,col,pos,par){const t=T(),m=new t.Mesh(geo,mkMat(col));if(pos)m.position.set(pos[0],pos[1],pos[2]);(par||hs.grp).add(m);hs.mats.push(m.material);return m;}
const ZP=-0.97;
function buildHot(sim){const multi=sim.multi,cs=multi&&sim.ac.engines[0].kind!=="tp",SW=window.FSWITCH,t=T();
  const toggle=(name,label,x,y,col,big)=>addHot({name,p:[x,y,ZP+0.012],hit:[big?0.04:0.03,0.05,0.05],label:s=>label+": "+(s.sw&&s.sw[name]?"ON":"OFF")+" (click)",
    build:(hs,g)=>{part(hs,new t.BoxGeometry(big?0.032:0.018,big?0.04:0.012,0.01),0x15171a,[0,0,-0.005]);hs.lever=part(hs,new t.BoxGeometry(big?0.026:0.008,big?0.034:0.03,big?0.016:0.008),col,[0,0,0.006]);},
    click:s=>SW.set(s,name,!s.sw[name]),anim:(hs,s)=>{const on=!!(s.sw&&s.sw[name]);hs.lever.rotation.x=on?-0.45:0.45;}});
  toggle("master","Master switch (battery and alternator)",-0.49,-0.11,0xc0392b,true);
  toggle("avionics","Avionics master",-0.44,-0.11,0x2f5f9e,true);
  [["beacon","Beacon"],["land","Landing light"],["taxi","Taxi light"],["nav","Nav lights"],["strobe","Strobes"]].forEach(([n,l],i)=>toggle(n,l,-0.38+i*0.04,-0.11,0xd8d8d8));
  /* magnetos and starter key */
  const MA={OFF:-1.0,R:-0.5,L:0,BOTH:0.5,START:1.0};
  addHot({name:"mags",p:[-0.49,-0.03,ZP+0.006],hit:[0.05,0.05,0.04],label:s=>"Magnetos / starter: "+s.sw.mags+" (click to turn right, Shift+click left)"+(s.sw.mags==="START"&&s.sw.why?" ["+s.sw.why+"]":""),
    build:(hs,g)=>{const d=part(hs,new t.CylinderGeometry(0.02,0.02,0.008,20),0x8a9097);d.rotation.x=Math.PI/2;hs.key=new t.Group();g.add(hs.key);part(hs,new t.BoxGeometry(0.006,0.028,0.012),0xd4b65a,[0,0,0.01],hs.key);part(hs,new t.BoxGeometry(0.02,0.012,0.004),0xd4b65a,[0,0.016,0.012],hs.key);},
    click:(s,e)=>{SW.cycle(s,"mags",e&&e.shiftKey?-1:1);},anim:(hs,s)=>{hs.key.rotation.z=-(MA[s.sw.mags]||0);}});
  if(!multi)addHot({name:"primer",p:[-0.41,-0.03,ZP+0.01],hit:[0.035,0.04,0.05],label:s=>"Primer: "+s.sw.primes+" stroke"+(s.sw.primes===1?"":"s")+" (click to prime)",
    build:(hs,g)=>{hs.knob=part(hs,new t.CylinderGeometry(0.009,0.009,0.03,12),0x9aa1a8,[0,0,0.01]);hs.knob.rotation.x=Math.PI/2;part(hs,new t.CylinderGeometry(0.014,0.014,0.008,14),0x2a2d31,[0,0,0.028],hs.knob).rotation.x=0;},
    click:s=>{SW.prime(s);hs_push(s);},anim:(hs,s)=>{const k=Math.max(0,(s._primeAnim||0)-performance.now())/400;hs.knob.position.z=0.01+0.025*Math.sin(Math.min(1,k)*Math.PI);}});
  function hs_push(s){s._primeAnim=performance.now()+400;}
  /* push-pull engine controls below the radios */
  const knob=(name,label,x,col,shape,get,set,stateTxt,wheelK)=>addHot({name,p:[x,-0.15,ZP],hit:[0.04,0.045,0.12],label:s=>label+": "+stateTxt(s)+" (click, Shift+click or mouse wheel)",
    build:(hs,g)=>{hs.sh=new t.Group();g.add(hs.sh);const rod=part(hs,new t.CylinderGeometry(0.005,0.005,0.09,8),0xb8bec5,[0,0,0.0],hs.sh);rod.rotation.x=Math.PI/2;
      const k=part(hs,shape==="thr"?new t.CylinderGeometry(0.017,0.017,0.02,16):shape==="mix"?new t.CylinderGeometry(0.014,0.014,0.016,16):new t.BoxGeometry(0.03,0.016,0.012),col,[0,0,0.045],hs.sh);if(shape!=="box")k.rotation.x=Math.PI/2;},
    click:(s,e)=>set(s,e),wheel:(s,d)=>set(s,null,d*wheelK),anim:(hs,s)=>{hs.sh.position.z=0.02+(1-get(s))*0.06;}});
  const thrSet=(s,e,d)=>{const c=s.ctl;if(d!=null)c.thr=Math.max(0,Math.min(1,c.thr+d));else if(e&&e.shiftKey)c.thr=1;else c.thr=c.thr<0.05?0.1:0;};
  const mixSet=(s,e,d)=>{const c=s.ctl;let v=c.mix;if(d!=null)v=Math.max(0,Math.min(1,v+d));else v=v<0.5?1:0;if(s.multi&&s.lever)s.lever("mix",v-c.mix);else c.mix=v;};
  const pct=v=>Math.round(v*100)+"%";
  const xs=cs?{carb:-0.1,thr:-0.04,prop:0.02,mix:0.08}:{carb:-0.07,thr:0,mix:0.07};
  if(!multi)knob("carbheat","Carb heat",xs.carb,0x15171a,"box",s=>s.ctl.carbHeat?0:1,s=>{s.ctl.carbHeat=!s.ctl.carbHeat;},s=>s.ctl.carbHeat?"HOT (pulled)":"COLD (in)",0);
  knob("throttle","Throttle",xs.thr,0x1b1c1f,"thr",s=>s.ctl.thr,(s,e,d)=>thrSet(s,e,d),s=>s.ctl.thr<0.02?"closed":s.ctl.thr<0.2?"cracked open ("+pct(s.ctl.thr)+")":pct(s.ctl.thr),0.02);
  knob("mixture","Mixture",xs.mix,0xc0392b,"mix",s=>s.ctl.mix,(s,e,d)=>mixSet(s,e,d),s=>s.ctl.mix<0.05?"IDLE CUTOFF":s.ctl.mix>=0.995?"RICH":pct(s.ctl.mix),0.02);
  if(cs)knob("prop","Propeller",xs.prop,0x2f5f9e,"mix",s=>s.ctl.prop,(s,e,d)=>{const c=s.ctl;const v=d!=null?Math.max(0,Math.min(1,c.prop+d)):(c.prop<0.5?1:0.3);if(s.lever)s.lever("prop",v-c.prop);else c.prop=v;},s=>pct(s.ctl.prop),0.02);
  if(multi&&window.FTWINCTL)FTWINCTL.buildSingle(api(),sim);/* 182 family: boost pump, cowl flaps, gear handle (sim-twinctl.js) */
  /* flap lever: positions down the slot */
  addHot({name:"flaps",p:[0.2,-0.11,ZP+0.006],hit:[0.05,0.14,0.05],label:s=>"Flaps: "+((s.ac.flapDetents||[0,10,20,30])[s.ctl.flapIdx])+"° (click down, Shift+click up, or wheel)",
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.012,0.11,0.004),0x0c0d0f);hs.h=part(hs,new t.BoxGeometry(0.03,0.014,0.03),0xe8e8e8,[0,0,0.016]);},
    click:(s,e)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;s.ctl.flapIdx=Math.max(0,Math.min(n,s.ctl.flapIdx+(e&&e.shiftKey?-1:1)));},
    wheel:(s,d)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;s.ctl.flapIdx=Math.max(0,Math.min(n,s.ctl.flapIdx+(d>0?-1:1)));},
    anim:(hs,s)=>{const n=(s.ac.flapDetents||[0,10,20,30]).length-1;hs.h.position.y=0.045-0.09*s.ctl.flapIdx/n;}});
  addHot({name:"park",p:[-0.27,-0.21,ZP+0.01],hit:[0.06,0.04,0.08],label:s=>"Parking brake: "+(s.sw.park?"SET":"OFF")+" (click)",
    build:(hs,g)=>{hs.sh=new t.Group();g.add(hs.sh);part(hs,new t.BoxGeometry(0.045,0.012,0.01),0x2a2d31,[0,0,0.02],hs.sh);part(hs,new t.CylinderGeometry(0.004,0.004,0.03,6),0xb8bec5,[0,0,0.005],hs.sh).rotation.x=Math.PI/2;},
    click:s=>SW.set(s,"park",!s.sw.park),anim:(hs,s)=>{hs.sh.position.z=s.sw.park?0.04:0.0;}});
  /* fuel selector on the floor pedestal between the seats */
  const FA={LEFT:-Math.PI/2,BOTH:0,RIGHT:Math.PI/2,OFF:Math.PI};
  addHot({name:"fuel",p:[0,-0.31,-0.86],rot:[-0.9,0,0],hit:[0.12,0.12,0.04],label:s=>"Fuel selector: "+s.sw.fuel+" (click to turn, Shift+click back)",
    build:(hs,g)=>{const d=part(hs,new t.CylinderGeometry(0.055,0.055,0.01,24),0x3a3d42);d.rotation.x=Math.PI/2;hs.ptr=new t.Group();g.add(hs.ptr);part(hs,new t.BoxGeometry(0.016,0.09,0.014),0xc0392b,[0,0,0.012],hs.ptr);part(hs,new t.BoxGeometry(0.03,0.016,0.016),0xe8e8e8,[0,0.035,0.02],hs.ptr);},
    click:(s,e)=>SW.cycle(s,"fuel",e&&e.shiftKey?-1:1),anim:(hs,s)=>{hs.ptr.rotation.z=-(FA[s.sw.fuel]||0);}});
  /* the pilot's side window: open it and call "Clear prop" before starting */
  addHot({name:"clear",p:[-0.47,0.5,-0.6],hit:[0.05,0.08,0.12],label:s=>"Side window: call \"CLEAR PROP\" (click)"+(s.sw.cleared?" - called":""),
    build:(hs,g)=>{part(hs,new t.BoxGeometry(0.012,0.05,0.016),0x9aa1a8);part(hs,new t.BoxGeometry(0.02,0.012,0.03),0x2a2d31,[0.008,0.02,0]);},
    click:s=>{SW.set(s,"cleared",true);toast("\"CLEAR PROP!\" Nobody near the propeller.");},anim:()=>{}});
  /* radio display: click to listen to the ATIS */
  addHot({name:"radio",p:[0.1,0.37,ZP+0.004],hit:[0.2,0.066,0.02],label:s=>(SW.avionicsOn(s)?"Radios: click to listen to the ATIS on COM2":"Radios: no power (avionics master off)"),
    click:s=>{if(!SW.avionicsOn(s)){toast("The radios are dark: avionics master off.");return;}if(window.FATC&&FATC.state()){FATC.call("atis");}},anim:()=>{}});}

/* what sim-twinctl.js needs to make hotspots */
function api(){return {t:T(),B,addHot,part,mkMat,toast:(m)=>toast(m),hotList:()=>B.hot};}
C.api=api;
/* ---------- build per airplane ---------- */
function build(own,sim){const t=T();if(B&&B.root){if(B.root.parent)B.root.parent.remove(B.root);B.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});}hover=null;down=null;
  B={own,type:typeOf(sim),multi:sim.multi,hot:[],last:0,lastR:0};
  const ty=B.type;B.twin=ty==="c310"||ty==="dhc6";
  if(B.twin){/* redraw the painted panel canvas with live gauges */
    const m=own.cockpit.children.find(c=>c.material&&c.material.map&&c.material.map.image&&c.material.map.image.getContext&&c.geometry&&c.geometry.type==="PlaneGeometry");
    if(m){const cv=m.material.map.image,bg=document.createElement("canvas");bg.width=cv.width;bg.height=cv.height;bg.getContext("2d").drawImage(cv,0,0);B.tw={cv,ctx:cv.getContext("2d"),bg,tex:m.material.map,ot:ty==="dhc6"};}
    B.root=new t.Group();own.cockpit.add(B.root);if(window.FTWINCTL)FTWINCTL.build(api(),sim,own);/* clickable twin controls (sim-twinctl.js) */
    return;}
  /* lower the 172 yokes a little so the bottom row of the six-pack shows over the hub */
  if(own.yk)own.yk.forEach(o=>{o.y.position.y=0.17;});
  B.root=new t.Group();own.cockpit.add(B.root);
  B.gauges=gaugeList(sim);B.cv=document.createElement("canvas");B.cv.width=CELL*4;B.cv.height=CELL*4;B.ctx=B.cv.getContext("2d");B.ctx.fillStyle=PANEL_BG;B.ctx.fillRect(0,0,B.cv.width,B.cv.height);
  B.tex=new t.CanvasTexture(B.cv);B.tex.anisotropy=4;
  const pos=[],uv=[],idx=[];B.gauges.forEach((q,i)=>{const h=q.sz/2,u0=q.col/4,u1=(q.col+1)/4,v1=1-q.row/4,v0=1-(q.row+1)/4;
    pos.push(q.x-h,q.y-h,0,q.x+h,q.y-h,0,q.x+h,q.y+h,0,q.x-h,q.y+h,0);uv.push(u0,v0,u1,v0,u1,v1,u0,v1);const b=i*4;idx.push(b,b+1,b+2,b,b+2,b+3);});
  const geo=new t.BufferGeometry();geo.setAttribute("position",new t.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new t.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  B.mat=new t.MeshBasicMaterial({map:B.tex,color:0xd8d8d8});const mesh=new t.Mesh(geo,B.mat);mesh.position.z=-0.966;B.root.add(mesh);B.mesh=mesh;
  /* radio display */
  B.rcv=document.createElement("canvas");B.rcv.width=512;B.rcv.height=168;B.rctx=B.rcv.getContext("2d");B.rtex=new t.CanvasTexture(B.rcv);
  const rm=new t.Mesh(new t.PlaneGeometry(0.2,0.066),new t.MeshBasicMaterial({map:B.rtex,color:0xd8d8d8}));rm.position.set(0.1,0.37,-0.966);B.root.add(rm);
  buildHot(sim);}

/* twins: per-engine gauges in the painted panel's dial positions */
function redrawTwin(sim){const W=B.tw,g=W.ctx,cv=W.cv,S=window.FPANEL.state(sim),ac=acOf(sim),E=sim.out.engs||[],r=cv.height*0.12,tp=sim.ac.engines[0].kind==="tp",e0=sim.ac.engines[0];
  g.setTransform(1,0,0,1,0,0);g.drawImage(W.bg,0,0);
  window.FPANEL.withCtx(g,G=>{const six=["asi","ai","alt","tc","hi","vsi"];for(let row=0;row<2;row++)for(let k=0;k<3;k++){const id=six[row*3+k],x=110+k*r*2.4,y=r*1.4+row*r*2.5;g.save();g.fillStyle=W.ot?"#3a3f44":"#2c2f34";g.fillRect(x-r*1.2,y-r*1.2,r*2.4,r*2.4);
      if(id==="asi")G.asi(x,y,r,S,ac);else G[id](x,y,r,S);g.restore();}
    const n=W.ot?6:4,rr=r*0.6,fu=(sim.ac.fuelGal||100);
    const top=tp?[["TORQUE",0,60,E.map(e=>e.torque),[[10,50,"#20b04b"]],10,null,"PSI"],["ITT",200,900,E.map(e=>e.itt),[[400,725,"#20b04b"],[740,900,"#e5302a"]],100,v=>v/100,"x100"],["PROP",0,24,E.map(e=>e.rpm/100),[[16,22,"#20b04b"]],4,null,"x100"],["Ng",0,110,E.map(e=>e.ng),[[52,101.5,"#20b04b"]],20,null,"%"],["FUEL FLOW",0,80,E.map(e=>e.ff),null,20,null,"GPH"],["FUEL",0,Math.ceil(fu/100)*100,[sim.fuel],null,Math.ceil(fu/100)*25,null,"GAL"]]
      :[["MAN PRESS",10,35,E.map(e=>e.mp),[[15,e0.ratedMP,"#20b04b"]],5,null,"IN HG"],["RPM",0,30,E.map(e=>e.rpm/100),[[e0.minGov/100,e0.maxRPM/100,"#20b04b"]],5,null,"x100"],["CHT",100,500,E.map(e=>e.cht),[[200,460,"#20b04b"],[460,500,"#e5302a"]],100,v=>v/100,"x100"],["FUEL FLOW",0,24,E.map(e=>e.ff),[[0,20,"#20b04b"]],4,null,"GPH"]];
    const bot=[["FUEL",0,Math.ceil(fu/20)*20,[sim.fuel],null,Math.ceil(fu/20)*5,null,"GAL"],["OIL PRESS",0,115,[sim.oilP||0],[[50,90,"#20b04b"]],25,null,"PSI"],["OIL TEMP",50,250,[sim.oilT||0],[[100,245,"#20b04b"]],50,null,"°F"]];
    for(let k=0;k<n;k++){const a=top[k];if(a){const x=cv.width*0.55+k*r*1.5,y=r*1.1;g.save();G.eg(x,y,rr,a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7]);g.restore();}
      const b=bot[k];if(b){const x=cv.width*0.55+k*r*1.5,y=r*2.5;g.save();G.eg(x,y,rr,b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7]);g.restore();}}});
  W.tex.needsUpdate=true;C.redraws++;C.last={ias:sim.inst.ias,alt:sim.inst.alt,rpm:sim.out.rpm,t:performance.now()};}

/* ---------- pointer handling: hover, click, wheel; a drag still looks around ---------- */
function canvasEl(){return Rref&&Rref.renderer&&Rref.renderer.domElement;}
function pick(cx,cy){if(!B||!B.hot.length||!Rref||Rref.view!=="cockpit")return null;const cv=canvasEl(),rc=cv.getBoundingClientRect(),t=T();
  ray=ray||new t.Raycaster();const v=new t.Vector2(((cx-rc.left)/rc.width)*2-1,-((cy-rc.top)/rc.height)*2+1);ray.setFromCamera(v,Rref.cam);ray.near=0;ray.far=3;
  const hits=ray.intersectObjects(B.hot.map(h=>h.hitMesh),false);return hits.length?hits[0].object.userData.hs:null;}
function setHover(hs,cx,cy){if(hover&&hover!==hs)hover.mats.forEach(m=>m.emissive.setHex(0x000000));hover=hs;const cv=canvasEl();
  if(hs){hs.mats.forEach(m=>m.emissive.setHex(0x3a5d8f));cv.style.cursor="pointer";showTip(hs.label(simRef),cx,cy);}else{cv.style.cursor="";hideTip();}}
function ensureTip(){const cv=canvasEl();if(!cv)return null;const par=cv.parentElement;if(tip&&tip.parentElement===par)return tip;
  tip=document.createElement("div");tip.className="fs-ck-tip";tip.style.cssText="position:absolute;z-index:6;pointer-events:none;background:rgba(10,16,28,.88);color:#e8eef6;font:600 13px system-ui,sans-serif;padding:5px 9px;border-radius:5px;border:1px solid rgba(255,255,255,.18);display:none;white-space:nowrap;max-width:70vw";par.appendChild(tip);return tip;}
function showTip(text,cx,cy){const el=ensureTip();if(!el)return;const rc=el.parentElement.getBoundingClientRect();el.textContent=text;el.style.display="block";
  el.style.left=Math.min(rc.width-20,Math.max(4,cx-rc.left+14))+"px";el.style.top=Math.max(4,cy-rc.top-34)+"px";el._x=cx;el._y=cy;}
function hideTip(){if(tip&&!tip._toast)tip.style.display="none";}
function toast(msg){const el=ensureTip();if(!el)return;el.textContent=msg;el.style.display="block";el.style.left="50%";el.style.top="40%";el._toast=true;clearTimeout(el._tt);el._tt=setTimeout(()=>{el._toast=false;el.style.display="none";},1800);C.lastToast=msg;}
C.toast=toast;
function attach(R){const cv=R.renderer.domElement;if(cv.__ck3d)return;cv.__ck3d=true;
  cv.addEventListener("pointerdown",e=>{const hs=pick(e.clientX,e.clientY);if(!hs)return;e.stopPropagation();down={x:e.clientX,y:e.clientY,id:e.pointerId,hs,moved:false};try{cv.setPointerCapture(e.pointerId);}catch(_){}});
  cv.addEventListener("pointermove",e=>{if(down&&e.pointerId===down.id){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(!down.moved&&Math.abs(dx)+Math.abs(dy)>5)down.moved=true;
      if(down.moved&&Rref){const k=0.0045*(Rref.zoom||1);Rref.lookYaw=Math.max(-3.0,Math.min(3.0,Rref.lookYaw-dx*k));Rref.lookPitch=Math.max(-1.2,Math.min(1.0,Rref.lookPitch-dy*k));if(window.FINPUT)FINPUT.look.held=true;down.x=e.clientX;down.y=e.clientY;}return;}
    if(e.buttons)return;setHover(pick(e.clientX,e.clientY),e.clientX,e.clientY);});
  const up=e=>{if(!down||e.pointerId!==down.id)return;const d=down;down=null;if(e.type==="pointerup"&&!d.moved&&simRef){try{d.hs.click(simRef,e);}catch(err){console.warn(err);}C.lastClick=d.hs.name;if(hover===d.hs)showTip(d.hs.label(simRef),e.clientX,e.clientY);}};
  cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
  cv.addEventListener("pointerleave",()=>{if(!down)setHover(null);});
  cv.addEventListener("wheel",e=>{if(!hover||!hover.wheel||!simRef)return;e.preventDefault();e.stopPropagation();hover.wheel(simRef,e.deltaY<0?1:-1);showTip(hover.label(simRef),e.clientX,e.clientY);},{passive:false});}

/* ---------- per frame, from sim-world.js ---------- */
C.frame=function(sim,dt,own,cockpitView,R){if(!own||!own.cockpit||!window.THREE||!window.FPANEL||!FPANEL.withCtx)return;simRef=sim;Rref=R;
  try{if(!B||B.own!==own||B.multi!==sim.multi)build(own,sim);attach(R);}catch(e){console.warn(e);return;}
  if(!cockpitView){if(hover)setHover(null);return;}
  B.hot.forEach(h=>{try{h.anim(h,sim);}catch(e){}});
  if(hover&&tip&&!tip._toast&&tip.style.display!=="none")tip.textContent=hover.label(sim);
  const now=performance.now();if(now-B.last>=1000/C.hz){B.last=now;if(B.twin){if(B.tw)redrawTwin(sim);}else redrawAtlas(sim);}
  if(!B.twin&&now-B.lastR>=500){B.lastR=now;drawRadio(sim);}};
/* hide the exterior beacon and strobes when their switches are off (called after the model animates) */
C.lights=function(sim,own){const w=sim.sw;if(!w||!own)return;if(own.beacon&&!w.beacon)own.beacon.visible=false;if(own.strobes&&!w.strobe)own.strobes.forEach(m=>m.visible=false);};

/* ---------- test hooks ---------- */
C._atlas=()=>B&&(B.cv||(B.tw&&B.tw.cv));
C._cell=id=>{if(!B||!B.gauges)return null;const q=B.gauges.find(g=>g.id===id);return q?{x:q.col*CELL,y:q.row*CELL,w:CELL,h:CELL}:null;};
C._pick=(x,y)=>{const h=pick(x,y);return h?h.name:null;};
C._hot=()=>B?B.hot.map(h=>h.name):[];
C._screen=function(name){if(!B||!Rref)return null;const h=B.hot.find(x=>x.name===name);if(!h)return null;const t=T(),v=new t.Vector3();h.hitMesh.updateMatrixWorld(true);h.hitMesh.getWorldPosition(v);v.project(Rref.cam);
  const rc=canvasEl().getBoundingClientRect();return {x:rc.left+(v.x+1)/2*rc.width,y:rc.top+(1-v.y)/2*rc.height,onScreen:Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1};};
C._state=()=>B?{type:B.type,twin:B.twin,gauges:B.gauges?B.gauges.map(g=>g.id):null,redraws:C.redraws}:null;
})();
