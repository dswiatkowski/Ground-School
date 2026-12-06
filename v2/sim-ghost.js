/* Ground School flight simulator: the ghost airplane (window.FGHOST).
   An ideal reference flight for takeoff, the traffic pattern and landing, built from the runway geometry and the
   airplane's own numbers (Vr, Vy, approach speed, flap detents) and drawn as a see-through 172 flying ahead of you.
   The path is 4D: position, heading, pitch, bank, indicated airspeed, flap and power targets at each moment.
   Speeds, power settings and the ground acceleration are simulator values, not POH figures. The climb rate is measured
   from this simulator's own flight model at the day's conditions, so the ghost climbs the way your airplane can.
   Geometry (this course's training pattern): crosswind turn past the departure end and within 300 ft of pattern
   altitude, downwind about 0.8 NM out at 1,000 ft above the field, base turn when the threshold is 45 degrees behind,
   a glidepath at the runway's published PAPI or VASI angle (3 degrees where none) to the 1,000 ft aim point, a flare
   from about 15 ft, touchdown just past the aim point. In a crosswind the ghost crabs, then slips in the flare. */
(function(){
"use strict";
const FT=0.3048,KT=0.514444,NM=1852,D2R=Math.PI/180,R2D=180/Math.PI,G=9.80665,DT=0.25;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;const hd=(a,b)=>((a-b+540)%360)-180;
const W=()=>window.FWORLD;
const GH={on:false,mode:"wait",lead:4,gates:true,ribbon:false,path:null,tg:0,clock:null,proj:null,offT:0,label:""};window.FGHOST=GH;
try{const s=JSON.parse(localStorage.getItem("gs-ghost")||"null");if(s){GH.mode=s.mode==="lead"?"lead":"wait";GH.lead=clamp(+s.lead||4,2,10);GH.gates=s.gates!==false;GH.ribbon=!!s.ribbon;}}catch(e){}
GH.save=()=>{try{localStorage.setItem("gs-ghost",JSON.stringify({mode:GH.mode,lead:GH.lead,gates:GH.gates,ribbon:GH.ribbon}));}catch(e){}};

/* ---------- aerodynamics for the attitude: the same JSBSim c172p lift table the flight model uses ---------- */
const CLpre=[[-0.09,-0.22],[0,0.25],[0.09,0.73],[0.10,0.83],[0.12,0.92],[0.14,1.02],[0.16,1.08],[0.17,1.13],[0.19,1.19],[0.21,1.25],[0.24,1.35],[0.26,1.44],[0.28,1.47]];
const CLDf=[[0,0],[10,0.2],[20,0.3],[30,0.35]],kCLge=[[0,1.203],[0.1,1.127],[0.15,1.09],[0.2,1.073],[0.3,1.046],[0.4,1.055],[0.5,1.019],[0.6,1.013],[0.7,1.008],[0.8,1.006],[0.9,1.003],[1.1,1]];
function i1(t,x){if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return t[t.length-1][1];}
function alphaFor(cl){/* inverse of the pre-stall lift curve, radians */if(cl<=CLpre[0][1])return CLpre[0][0];for(let i=1;i<CLpre.length;i++)if(cl<=CLpre[i][1]){const a=CLpre[i-1],b=CLpre[i];return a[0]+(b[0]-a[0])*(cl-a[1])/(b[1]-a[1]);}return CLpre[CLpre.length-1][0];}
function pitchFor(sim,ias,flapDeg,gammaRad,bankDeg,hWing){const S=(sim.ac&&sim.ac.S)||16.17,b=(sim.ac&&sim.ac.b)||10.91,Wn=sim.weight*4.44822;
  const q=0.5*1.225*Math.pow(Math.max(20,ias)*KT,2);let cl=Wn/(q*S)/Math.max(0.5,Math.cos(bankDeg*D2R));const kge=i1(kCLge,Math.max(0,hWing)/b);
  const clw=cl/kge-i1(CLDf,flapDeg);return clamp(alphaFor(clw)*R2D+gammaRad*R2D,-10,16);}

/* climb rate at Vy, full power and best-power mixture, measured with a scratch copy of the flight model (simulator value) */
const rocCache={};
GH.measureROC=function(sim,vy,elevM){const key=[sim.ac&&sim.ac.id,Math.round(elevM/50),Math.round(sim.dT),Math.round(sim.weight/25),vy].join("|");if(rocCache[key]!=null)return rocCache[key];
  let roc=null;try{const s=new FSIM.Sim();s.__scratch=true;const fe=elevM;const tC=sim.dT+15-0.0065*fe;
    s.reset({type:sim.ac&&sim.ac.id!=="c172"?sim.ac.id:undefined,x:0,z:0,mslFt:(fe+150)/FT,hdgT:0,kias:vy,thr:1,flapIdx:0,trim:0,tempC:tC,altimeter:sim.qnh/3386.39,weight:sim.weight,groundFn:()=>({h:fe-3000,rw:false,gx:0,gz:0}),magVar:0});
    let pi=0;const dt=1/60;let a0=null,t0=0;
    for(let t=0;t<34;t+=dt){if(s.mixOpt!=null&&!s.multi)s.ctl.mix=Math.min(1,s.mixOpt+0.02);s.ctl.thr=1;
      const want=clamp(7+(s.inst.ias-vy)*0.7,-6,16);pi=clamp(pi+(want-s.out.pitch)*0.0012,-0.6,0.9);s.ctl.elev=clamp(pi+(want-s.out.pitch)*0.07-s.w[1]*1.3,-1,1);
      s.ctl.ail=clamp(-s.out.bank*0.045-s.w[0]*0.35,-1,1);s.ctl.rud=clamp((s.ctl.rud||0)+s.out.ball*0.03,-1,1);s.step(dt);
      if(t>=14&&a0==null){a0=s.pos[1];t0=t;}}
    roc=(s.pos[1]-a0)/FT/(34-t0)*60;}catch(e){console.warn("ghost roc",e);}
  if(!(roc>30&&roc<2500)){const da=sim.out&&sim.out.da||5000;roc=Math.max(80,730*(1-da/14500));}
  return rocCache[key]=roc;};

/* ---------- the path generator ---------- */
/* kind: "takeoff" (straight out to 1,000 ft above the field), "pattern" (takeoff, closed pattern, landing to a stop),
   "downwind" (from where you are on downwind), "final" (from where you are on final). e: FWORLD.rwEnd of the runway. */
GH.build=function(sim,e,kind,o){o=o||{};const ac=sim.ac||{},fe=e.e,gz=sim.gz||1.17;
  const vr=o.vr||ac.vr||55,vy=o.vy||ac.vy||74,gustAdd=Math.round((sim.wind&&sim.wind.gust||0)/2),vapp=(o.vapp||ac.vapp||65)+gustAdd;
  const vdw=o.vdw||Math.round(vy+16),vab=o.vab||vapp+10,vbase=o.vbase||vapp+5,vtd=o.vtd||Math.round((ac.vs0||41)*1.25);
  const det=ac.flapDetents||[0,10,20,30],full=det.length-1,fDeg=i=>det[clamp(i,0,full)]||0;
  const side=o.side||(e.tp==="R"?"R":"L"),turnSgn=side==="R"?1:-1;const nx=side==="R"?-e.uz:e.uz,nz=side==="R"?e.ux:-e.ux;
  const patAgl=(o.patAgl||1000)*FT,toAgl=(o.toAgl||1000)*FT;
  const gpAng=o.gpAng||(e.vg&&e.vg.ang)||3,aim=(e.dt||0)+(e.vg?(e.vg.t==="PAPI"?300:285):305),tg=Math.tan(gpAng*D2R);
  const wkt=(sim.wind&&sim.wind.kt)||0,wf=((sim.wind&&sim.wind.from)||0)*D2R,wx=-Math.sin(wf)*wkt*KT,wz=Math.cos(wf)*wkt*KT;
  const sig=hm=>FSIM.atmo(hm,sim.dT,sim.qnh).sigma;
  const roc=o.roc||GH.measureROC(sim,vy,fe+patAgl*0.4);
  const ag=o.ag||1.84*Math.pow(sig(fe),2);/* ground acceleration to rotation, simulator approximation */
  const along=(x,z)=>(x-e.x)*e.ux+(z-e.z)*e.uz,latP=(x,z)=>(x-e.x)*nx+(z-e.z)*nz;
  /* turtle: ground geometry, a point every 3 m */
  const pts=[];let tx=sim.pos[0],tz=sim.pos[2],crs=e.hdgT,seg="rw",S=0;
  const push=()=>{pts.push({x:tx,z:tz,crs:(crs+360)%360,s:S,seg});};
  const fwd=d=>{const n=Math.max(1,Math.round(d/3)),st=d/n;for(let i=0;i<n;i++){tx+=Math.sin(crs*D2R)*st;tz-=Math.cos(crs*D2R)*st;S+=st;push();}};
  const turn=(deg,r)=>{const len=Math.abs(deg)*D2R*r,n=Math.max(2,Math.round(len/3)),st=len/n,dc=deg/n;for(let i=0;i<n;i++){crs+=dc/2;tx+=Math.sin(crs*D2R)*st;tz-=Math.cos(crs*D2R)*st;crs+=dc/2;S+=st;push();}};
  const rad=(ias,bank,hm)=>{const v=ias*KT/Math.sqrt(sig(hm));return v*v/(G*Math.tan(bank*D2R));};
  push();
  let off=o.offset||1500;
  if(kind==="takeoff"){seg="rw";fwd(Math.max(10,e.len-along(tx,tz)));seg="up";fwd(14000);}
  else if(kind==="pattern"){/* where the climb reaches 700 ft above the field */
    const vrT=vr*KT/Math.sqrt(sig(fe)),roll=vrT*vrT/(2*ag),vyT=vy*KT/Math.sqrt(sig(fe+150)),hw=-(wx*e.ux+wz*e.uz);
    const dClimb=(700/roc*60)*Math.max(15,vyT-hw);const a0=along(tx,tz),aXw=Math.max(e.len+60,a0+roll+120+dClimb);
    seg="rw";fwd(Math.max(10,e.len-a0));seg="up";fwd(Math.max(10,aXw-along(tx,tz)));
    const rc=rad(vy,18,fe+700*FT),rd=rad(vdw,20,fe+patAgl);seg="xwt";turn(90*turnSgn,rc);seg="xw";fwd(Math.max(30,off-rd-latP(tx,tz)));seg="dwt";turn(90*turnSgn,rd);}
  else if(kind==="downwind"){off=clamp(Math.abs(latP(tx,tz)),900,2600);crs=(e.hdgT+180)%360;}
  else if(kind==="final"){crs=e.hdgT;}
  if(kind!=="takeoff"){
    const rb=rad(vab,22,fe+patAgl*0.7),rf=rad(vbase,22,fe+patAgl*0.45);
    if(kind!=="final"){seg="dw";/* base turn when the threshold is 45 degrees behind: as far past it as you are out from it */
      const aBase=-off;fwd(Math.max(10,along(tx,tz)-aBase));seg="bt";turn(90*turnSgn,rb);seg="base";fwd(Math.max(20,latP(tx,tz)-rf));seg="ft";turn(90*turnSgn,rf);}
    seg="final";/* blend onto the extended centerline, then down the runway to a stop */
    const l0=-(tx-e.x)*e.uz+(tz-e.z)*e.ux;/* signed, right of the runway heading positive */const a0=along(tx,tz),dBlend=Math.max(600,Math.min(-a0*0.5,2500));
    const n=Math.max(2,Math.round((-a0+e.len)/3));crs=e.hdgT;
    for(let i=1;i<=n;i++){const a=a0+i*3;const k=clamp((a-a0)/dBlend,0,1),l=l0*(1-(k*k*(3-2*k)));tx=e.x+e.ux*a-e.uz*l;tz=e.z+e.uz*a+e.ux*l;
      const p=pts[pts.length-1];S+=Math.hypot(tx-p.x,tz-p.z);crs=(Math.atan2(tx-p.x,-(tz-p.z))*R2D+360)%360;seg=a>(e.dt||0)?"rw2":"final";pts.push({x:tx,z:tz,crs,s:S,seg});}}
  /* curvature for the bank, and marks */
  for(let i=1;i<pts.length-1;i++){const d=hd(pts[i+1].crs,pts[i-1].crs)*D2R,ds=pts[i+1].s-pts[i-1].s;pts[i].k=ds>0?d/ds:0;}pts[0].k=0;pts[pts.length-1].k=0;
  const find=f=>{for(let i=0;i<pts.length;i++)if(f(pts[i],i))return i;return -1;};
  const iAbeam=find(p=>p.seg==="dw"&&along(p.x,p.z)<=0),iFinal=find(p=>p.seg==="final"),iBase=find(p=>p.seg==="bt");
  const sAbeam=iAbeam>=0?pts[iAbeam].s:(kind==="downwind"?0:null),sFinal=iFinal>=0?pts[iFinal].s:null;
  const gpH=(x,z)=>Math.max(0,(aim-along(x,z))*tg);/* glidepath wheel height above the threshold */
  const geo=s=>{let lo=0,hi=pts.length-1;if(s<=0)return pts[0];if(s>=pts[hi].s)return pts[hi];while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m].s<=s)lo=m;else hi=m;}
    const a=pts[lo],b=pts[hi],f=(s-a.s)/Math.max(1e-6,b.s-a.s);return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,crs:(a.crs+hd(b.crs,a.crs)*f+360)%360,k:(a.k||0)*(1-f)+(b.k||0)*f,seg:a.seg,i:lo};};
  /* time integration along the geometry */
  const out=[],marks={};let gpOff=0,s=0,t=0,ph,gs=0,ias,tas,hW,vs=0,pitch=0,bank=0,flap=0,thr=0,phT=0,tdPitch=0,levelT=0,descS0=null,descH0=null,descS1=null,descH1=null;
  const onGround=sim.wow&&(kind==="takeoff"||kind==="pattern");
  const g0=geo(0);
  if(onGround){ph="roll";gs=0;ias=0;tas=0;hW=W().ground(g0.x,g0.z).h-fe;}
  else{ph=kind==="final"?"final":"dw";hW=sim.pos[1]-gz-fe;ias=sim.inst.ias;tas=ias*KT/Math.sqrt(sig(fe+hW));flap=sim.ctl.flapIdx||0;vs=sim.vel[1]||0;
    if(kind==="downwind"){descH0=hW;}}
  if(kind==="final"){/* glide down from where you are to the glidepath over the first 40% of the distance */descS0=0;descH0=hW;const a0=along(g0.x,g0.z);descS1=Math.max(600,Math.min(-a0*0.6,3000));gpOff=hW-gpH(g0.x,g0.z);}
  const mark=(k)=>{if(!marks[k])marks[k]={t,s,i:out.length,h:hW/FT};};
  const setPh=p=>{if(ph!==p){ph=p;phT=0;mark(p);}};
  mark(ph);
  for(let step=0;step<40000;step++){const g=geo(s),a=along(g.x,g.z),seg=g.seg,dt=0.05;const hm=fe+Math.max(0,hW),sg=Math.sqrt(sig(hm));
    const c0=Math.sin(g.crs*D2R),c1=-Math.cos(g.crs*D2R),wc=wx*c0+wz*c1,wr=wx*(-c1)+wz*c0;/* tailwind and right-crosswind components */
    let iasT=ias,vsT=0,flT=flap,thrT=thr,ground=false;
    if(ph==="roll"||ph==="rotate"){ground=true;gs+=ag*dt;tas=Math.max(0,gs-wc);ias=tas/KT*sg;thrT=1;flT=0;
      if(ph==="roll"&&ias>=vr)setPh("rotate");if(ph==="rotate"&&(ias>=vr+3||phT>2.2)){setPh("climb");mark("liftoff");hW=0.05;}}
    else if(ph==="climb"){iasT=vy;thrT=1;flT=0;vsT=roc*FT/60*clamp(phT/3,0.3,1);const tgtH=kind==="takeoff"?toAgl:patAgl;if(hW>=tgtH-8){setPh(kind==="takeoff"?"level":"dw");descH0=tgtH;}}
    else if(ph==="level"){iasT=vdw;thrT=0.6;vsT=clamp((toAgl-hW)*0.25,-2,2);levelT+=dt;if(levelT>15)break;}
    else if(ph==="dw"){iasT=vdw;thrT=0.58;flT=0;const tgt=descH0!=null?descH0:patAgl;vsT=clamp((tgt-hW)*0.25,-3,2);
      if(seg==="dw"&&sAbeam!=null&&s>=sAbeam){setPh("abeam");mark("abeamPt");}}
    else if(ph==="abeam"){iasT=vab;thrT=0.3;flT=phT>2?1:0;const tgt=descH0!=null?descH0:patAgl;vsT=clamp((tgt-hW)*0.25,-3,2);
      if(phT>7||ias<vab+3){setPh("descend");descS0=s;descH0=hW;descS1=sFinal!=null?sFinal:s+2000;const gp=geo(descS1);descH1=gpH(gp.x,gp.z);}}
    else if(ph==="descend"||ph==="base"){if(seg==="bt"||seg==="base"||seg==="ft"){if(ph!=="base")setPh("base");iasT=vbase;flT=Math.max(flap,2);}else{iasT=vab;flT=Math.max(flap,1);}thrT=0.3;
      const f=clamp((s-descS0)/Math.max(1,descS1-descS0),0,1),hT=descH0+(descH1-descH0)*f;const ds=Math.max(1,gs*1.0),f2=clamp((s+ds-descS0)/Math.max(1,descS1-descS0),0,1);vsT=(descH0+(descH1-descH0)*f2-hW)/1.0;vsT=clamp(vsT,-6,1);
      if(seg==="final"||seg==="rw2"){setPh("final");}}
    else if(ph==="final"){iasT=hW<50*FT?Math.max(vapp-4,vtd+6):vapp;flT=full;thrT=hW<50*FT?0.1:0.36;
      
      const gn=geo(s+Math.max(1,gs));let hN=gpH(gn.x,gn.z);if(descS1!=null&&kind==="final"&&s+gs<descS1){/* the offset from the glidepath where you started fades out smoothly */const f=clamp((s+gs-descS0)/Math.max(1,descS1-descS0),0,1);hN+=gpOff*(1-f*f*(3-2*f));}
      vsT=clamp(hN-hW,-7,2);if(a>(e.dt||0)-5&&!marks.threshold){mark("threshold");}
      if(hW<=15*FT&&a>(e.dt||0)-200)setPh("flare");}
    else if(ph==="flare"){iasT=vtd;thrT=0;flT=full;vsT=-hW/1.5-0.03;if(hW<=0.06){hW=0;setPh("rollout");mark("touchdown");tdPitch=pitch;gs=tas+wc;}}
    else if(ph==="rollout"){ground=true;thrT=0;gs=Math.max(0,gs-1.3*dt);tas=Math.max(0,gs-wc);ias=tas/KT*sg;if(phT>3)flT=0;if(gs<2){mark("stop");break;}}
    /* speed: accelerate or slow toward the target */
    if(!ground){const rate=(ph==="flare"?2.6:ph==="abeam"?2.0:1.4)*dt;ias+=clamp(iasT-ias,-rate,rate);tas=ias*KT/sg;}
    vs+=clamp(vsT-vs,-1.5*dt*4,1.5*dt*4);if(ph==="flare")vs=vsT;
    if(!ground){hW=Math.max(0,hW+vs*dt);}
    /* heading: crab into the wind; in the flare and on the runway, nose on the runway with a slip */
    let wca=0;if(!ground&&tas>5){wca=Math.asin(clamp(-wr/tas,-0.5,0.5))*R2D;}
    const slipK=ph==="flare"?1:(ph==="final"&&hW<40*FT)?clamp((40*FT-hW)/(25*FT),0,1):0;
    const hdgT=(g.crs+wca*(1-slipK)+360)%360;
    if(!ground)gs=tas*Math.cos(wca*D2R*(1-slipK))+wc;
    /* bank: from the turn, plus the slip into the wind in the flare */
    let bT=Math.atan(gs*gs*(g.k||0)/G)*R2D;bT=clamp(bT,-30,30);const slipB=-clamp(wr/KT*0.55,-8,8)*slipK;bank+=clamp(bT+slipB-bank,-12*dt,12*dt);if(ground)bank*=0.8;
    /* pitch from the lift needed */
    let pT;if(ph==="roll")pT=0;else if(ph==="rotate")pT=Math.min(9,phT*4.5);else if(ph==="rollout")pT=tdPitch*Math.max(0,1-phT/2.5);
    else pT=Math.min(ph==='flare'?10:16,pitchFor(sim,ias,fDeg(flap),Math.asin(clamp(vs/Math.max(10,tas),-0.3,0.3)),bank,hW+2.4));
    pitch+=clamp(pT-pitch,-6*dt,6*dt);flap=flT;thr+=clamp(thrT-thr,-0.5*dt,0.5*dt);
    if(step%5===0){const y=ground?W().ground(g.x,g.z).h+gz:fe+hW+gz;
      out.push({t,s,x:g.x,y,z:g.z,h:hdgT,p:pitch,b:bank,ias,fl:flap,thr:thrT,ph,seg,a,agl:Math.max(0,ground?0:hW/FT),vs:vs/FT*60,wca});}
    s+=Math.max(0.02,gs)*dt;t+=dt;phT+=dt;if(s>=pts[pts.length-1].s-1)break;}
  if(out.length<2)return null;
  for(const k in marks){const m=marks[k];m.i=Math.min(out.length-1,Math.round(m.t/DT));}
  return {kind,e,side,pts:out,geo:pts,marks,dur:out[out.length-1].t,aim,gpAng,off,roc,ag,v:{vr,vy,vdw,vab,vbase,vapp,vtd},fe,gz,turnSgn,along,lat:latP};};

/* ---------- following the path ---------- */
GH.at=function(t){const P=GH.path;if(!P)return null;const p=P.pts;const f=clamp(t/DT,0,p.length-1),i=Math.floor(f),k=f-i,a=p[i],b=p[Math.min(p.length-1,i+1)];if(!b||k<1e-4)return a;
  const L=(x,y)=>x+(y-x)*k;return {t,s:L(a.s,b.s),x:L(a.x,b.x),y:L(a.y,b.y),z:L(a.z,b.z),h:(a.h+hd(b.h,a.h)*k+360)%360,p:L(a.p,b.p),b:L(a.b,b.b),ias:L(a.ias,b.ias),fl:k<0.5?a.fl:b.fl,thr:L(a.thr,b.thr),ph:a.ph,seg:a.seg,a:L(a.a,b.a),agl:L(a.agl,b.agl),vs:L(a.vs,b.vs)};};
/* where you are along the path: nearest point in a window around the last match (the path crosses the runway twice) */
GH.project=function(sim){const P=GH.path;if(!P)return null;const p=P.pts,x=sim.pos[0],z=sim.pos[2];const i0=GH.proj?GH.proj.i:0;
  let best=-1,bd=1e18;const lo=Math.max(0,i0-20),hi=Math.min(p.length-1,i0+(GH.proj?600:p.length));for(let i=lo;i<=hi;i++){const d=(p[i].x-x)**2+(p[i].z-z)**2;if(d<bd){bd=d;best=i;}}
  /* refine between neighbours */let i=best,t=p[i].t;const nb=p[Math.min(p.length-1,i+1)];if(nb&&nb!==p[i]){const vx=nb.x-p[i].x,vz=nb.z-p[i].z,L2=vx*vx+vz*vz;if(L2>0.01){const f=clamp(((x-p[i].x)*vx+(z-p[i].z)*vz)/L2,0,1);t=p[i].t+f*DT;}}
  const q=GH.at(t);const c=Math.sin(q.h*D2R),d=-Math.cos(q.h*D2R);const xt=(x-q.x)*(-d)+(z-q.z)*c;/* right of the path positive (approximate, uses heading) */
  GH.proj={i:best,t,dist:Math.sqrt(bd),xt,dy:(sim.pos[1]-q.y)/FT,q};return GH.proj;};
GH.set=function(path,why){GH.path=path;GH.proj=null;GH.tg=0;GH.clock=null;GH.offT=0;GH.label=why||"";if(GH.onChange)try{GH.onChange();}catch(e){}return path;};
/* pick a path for the lesson from where the airplane is */
GH.auto=function(sim,Ls,pref){if(!Ls||!Ls.rw)return null;const e=Ls.rw;const a=Ls.distFromThr(sim),lat=Ls.lat(sim),rel=Math.abs(hd(sim.out.hdgT,e.hdgT));let kind=pref||null;
  if(!kind){if(sim.wow)kind=Ls.lesson&&Ls.lesson.ghostKind||"takeoff";else if(rel<35&&a<0&&Math.abs(lat)<Math.max(200,-a*0.2))kind="final";else if(rel>140&&Math.abs(lat)>600&&Math.abs(lat)<3000)kind="downwind";}
  if(!kind)return null;if((kind==="takeoff"||kind==="pattern")&&!sim.wow)return null;
  const side=Ls.lesson&&Ls.lesson.ghostSide||(kind==="downwind"?(lat>0?"R":"L"):null);
  try{return GH.build(sim,e,kind,Object.assign({side},Ls.lesson&&Ls.lesson.ghostOpts||{}));}catch(err){console.warn("ghost build",err);return null;}};
/* called every frame (from FCOACH.update): progress and the ghost's own time */
GH.update=function(sim,dt){const P=GH.path;if(!P)return;const pr=GH.project(sim);
  if(GH.clock==null){if(sim.out.gs>3||!sim.wow||sim.ctl.thr>0.5)GH.clock=pr.t;}else GH.clock+=dt;
  const want=GH.mode==="lead"?(GH.clock==null?pr.t:GH.clock)+GH.lead:pr.t+GH.lead;GH.tg=GH.mode==="lead"?want:Math.max(GH.tg-dt*0.5,want);
  GH.offT=pr.dist>700||Math.abs(pr.dy)>900?GH.offT+dt:0;};
GH.target=()=>GH.path?GH.at(GH.tg):null;      /* where the ghost is drawn */
GH.ideal=()=>GH.proj?GH.proj.q:null;           /* the ideal state at your own progress */
GH.done=()=>!!(GH.path&&GH.proj&&GH.proj.t>=GH.path.dur-0.5);

/* ---------- rendering ---------- */
let gObj=null,gScene=null,lastType=null,gatesObj=null,ribbonObj=null,gatesFor=null;
function mergeModel(T,src){/* one geometry for the body: every opaque mesh of the model, in model space */
  src.updateMatrixWorld(true);const inv=new T.Matrix4().copy(src.matrixWorld).invert?new T.Matrix4().copy(src.matrixWorld).invert():new T.Matrix4().getInverse(src.matrixWorld);
  const pos=[],nor=[];src.traverse(m=>{if(!m.isMesh||!m.geometry||!m.visible)return;const mt=Array.isArray(m.material)?m.material[0]:m.material;if(mt&&mt.transparent&&mt.opacity<0.6)return;
    let g=m.geometry;if(!g.attributes||!g.attributes.position)return;if(!g.boundingSphere)g.computeBoundingSphere();if(g.boundingSphere&&g.boundingSphere.radius<0.09)return;/* skip screws, lights and small antennas */g=g.index?g.toNonIndexed():g.clone();if(!g.attributes.normal)g.computeVertexNormals();
    const M=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);g.applyMatrix4(M);const p=g.attributes.position.array,n=g.attributes.normal.array;for(let i=0;i<p.length;i++){pos.push(p[i]);nor.push(n[i]);}g.dispose();});
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("normal",new T.Float32BufferAttribute(nor,3));geo.computeBoundingSphere();return geo;}
function makeGhost(T,scene,type){const src=FPLANE.build(T,{type:type||"c172"});const geo=mergeModel(T,src.group);
  const body=new T.Mesh(geo,new T.MeshLambertMaterial({color:0xb8f0ff,emissive:0x3a93c4,transparent:true,opacity:0.6,depthWrite:false,fog:false}));
  /* soft dark outline (the same shape pushed out along its normals, back faces only): the dark edge shows against the sky, the light body against the ground */
  const og=geo.clone(),p=og.attributes.position.array,n=og.attributes.normal.array;for(let i=0;i<p.length;i++)p[i]+=n[i]*0.1;og.attributes.position.needsUpdate=true;
  const line=new T.Mesh(og,new T.MeshBasicMaterial({color:0x0d2c4d,side:T.BackSide,transparent:true,opacity:0.55,depthWrite:false,fog:false}));
  const rc=document.createElement("canvas");rc.width=rc.height=64;{const g=rc.getContext("2d");g.strokeStyle="rgba(143,227,255,0.95)";g.lineWidth=5;g.beginPath();g.arc(32,32,26,0,Math.PI*2);g.stroke();g.strokeStyle="rgba(13,44,77,0.8)";g.lineWidth=2;g.beginPath();g.arc(32,32,29.5,0,Math.PI*2);g.stroke();}
  const ring=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(rc),transparent:true,depthWrite:false,depthTest:false,sizeAttenuation:false,fog:false}));ring.scale.set(0.07,0.07,1);ring.renderOrder=7;
  body.renderOrder=5;line.renderOrder=4;const grp=new T.Group();grp.add(line,body,ring);grp.visible=false;scene.add(grp);
  try{src.group.traverse(m=>{if(m.geometry)m.geometry.dispose();});}catch(e){}return grp;}
function buildGates(T,scene,P){if(gatesObj){scene.remove(gatesObj);gatesObj.geometry.dispose();gatesObj=null;}if(ribbonObj){scene.remove(ribbonObj);ribbonObj.geometry.dispose();ribbonObj=null;}if(!P)return;
  /* gates on final: a frame every 400 m from the rollout to the threshold, 36 m wide, 18 m tall, centered on the path */
  const v=[],fin=P.pts.filter(q=>q.ph==="final"&&q.agl>20);if(fin.length){const s0=fin[0].s,s1=fin[fin.length-1].s;for(let s=s1;s>=s0;s-=400){const q=fin.reduce((b,c)=>Math.abs(c.s-s)<Math.abs(b.s-s)?c:b,fin[0]);
      const hx=Math.cos(q.h*D2R)*18,hz=Math.sin(q.h*D2R)*18,y0=q.y-9,y1=q.y+9;const A=[q.x-hx,y0,q.z-hz],B=[q.x+hx,y0,q.z+hz],C=[q.x+hx,y1,q.z+hz],D=[q.x-hx,y1,q.z-hz];[[A,B],[B,C],[C,D],[D,A]].forEach(([u,w])=>v.push(...u,...w));}}
  if(v.length){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));gatesObj=new T.LineSegments(g,new T.LineBasicMaterial({color:0xf05fbf,transparent:true,opacity:0.85,depthWrite:false,fog:false}));gatesObj.renderOrder=6;gatesObj.frustumCulled=false;scene.add(gatesObj);}
  const r=[];for(let i=0;i<P.pts.length;i+=2){const q=P.pts[i];r.push(q.x,q.y-1,q.z);}const g2=new T.BufferGeometry();g2.setAttribute("position",new T.Float32BufferAttribute(r,3));
  ribbonObj=new T.Line(g2,new T.LineBasicMaterial({color:0x8fe3ff,transparent:true,opacity:0.7,depthWrite:false,fog:false}));ribbonObj.frustumCulled=false;ribbonObj.renderOrder=6;scene.add(ribbonObj);}
GH.draw=function(sim,R){if(!R||!R.scene||!window.THREE)return;const T=window.THREE;
  if(gScene!==R.scene||lastType!==((sim.ac&&sim.ac.id)||"c172")){if(gObj&&gScene)gScene.remove(gObj);gScene=R.scene;lastType=(sim.ac&&sim.ac.id)||"c172";gObj=makeGhost(T,gScene,lastType);gatesFor=null;}
  if(gatesFor!==GH.path){gatesFor=GH.path;buildGates(T,gScene,GH.path);}
  const rp=GS.sim&&GS.sim._replayState&&GS.sim._replayState();
  const show=GH.on&&!!GH.path&&!rp&&GH.offT<8;gObj.visible=show;if(gatesObj)gatesObj.visible=show&&GH.gates;if(ribbonObj)ribbonObj.visible=show&&GH.ribbon;
  if(!show)return;const q=GH.target();if(!q){gObj.visible=false;return;}
  const Q=hpbQuat(q.h,q.p,q.b);gObj.position.set(q.x,q.y-0.12,q.z);gObj.quaternion.set(Q[1],Q[2],Q[3],Q[0]);
  /* fade it out when it sits on top of you (a ghost inside the cockpit is no help) */
  const d=Math.hypot(q.x-sim.pos[0],q.y-sim.pos[1],q.z-sim.pos[2]);const op=clamp((d-12)/30,0,1);gObj.children[1].material.opacity=0.6*op;gObj.children[0].material.opacity=0.6*op;gObj.visible=op>0.02;const ring=gObj.children[2];if(ring){ring.visible=d>90;ring.material.opacity=clamp((d-90)/80,0,0.85);}GH._obj=gObj;};
function hpbQuat(h,p,b){/* same convention as FSIM fromHPB: heading true, pitch up, bank right */const qm=(a,c)=>[a[0]*c[0]-a[1]*c[1]-a[2]*c[2]-a[3]*c[3],a[0]*c[1]+a[1]*c[0]+a[2]*c[3]-a[3]*c[2],a[0]*c[2]-a[1]*c[3]+a[2]*c[0]+a[3]*c[1],a[0]*c[3]+a[1]*c[2]-a[2]*c[1]+a[3]*c[0]];
  const ax=(v,an)=>{const s=Math.sin(an/2);return [Math.cos(an/2),v[0]*s,v[1]*s,v[2]*s];};let q=ax([0,1,0],-h*D2R);q=qm(q,ax([1,0,0],p*D2R));q=qm(q,ax([0,0,1],-b*D2R));const n=Math.hypot(...q);return q.map(v=>v/n);}
/* hook the renderer: wrap R.frame once a world is built */
function hook(R){if(!R||R.__ghostHooked)return;R.__ghostHooked=true;const f=R.frame;R.frame=function(sim,dt){try{GH.draw(sim,R);}catch(e){if(!GH._err){GH._err=1;console.warn("ghost draw",e);}}return f.apply(this,arguments);};}
if(window.FWORLD){const b=FWORLD.build;FWORLD.build=function(){const R=b.apply(this,arguments);hook(R);return R;};if(FWORLD.R)hook(FWORLD.R);}
/* plain-language targets for the banner */
GH.powerWord=thr=>thr>0.9?"full power":thr>0.5?"pattern power":thr>0.2?"power back (about 1,500 RPM)":thr>0.05?"power coming back":"idle";
GH.describe=function(q){if(!q)return "";const det=["up","10","20","30"];return Math.round(q.ias)+" kt, flaps "+(det[q.fl]||q.fl)+", "+GH.powerWord(q.thr)+", pitch "+(q.p>=0?"+":"")+q.p.toFixed(0)+"°";};
})();
