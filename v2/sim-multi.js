/* The airplanes past the 172: JSBSim aerodynamic tables evaluated each step, constant-speed piston engines
   (with an optional turbocharger), PT6A turboprops, retractable gear, cowl flaps and twin-engine asymmetry.
   The engine, propeller and systems models are this course's own approximations. */
(function(){
"use strict";
const F=window.FSIM,Sim=F.Sim,{atmo,Q,V,b2l,l2b,KT,FT,D2R,R2D,clamp,interp1,interp2}=F,G=9.80665;
const LBF=4.44822,LBFFT=1.35582,PSF=0.0208854,IN=0.0254;
const FPS=1/0.3048;
/* ---------- JSBSim expression trees ---------- */
function t1(t,x){const X=t.x,Vv=t.v;if(x<=X[0])return Vv[0];for(let i=1;i<X.length;i++)if(x<=X[i])return Vv[i-1]+(Vv[i]-Vv[i-1])*(x-X[i-1])/(X[i]-X[i-1]);return Vv[Vv.length-1];}
function t2(t,r,c){const X=t.x,Y=t.y;let i=0;while(i<X.length-2&&r>X[i+1])i++;let j=0;while(j<Y.length-2&&c>Y[j+1])j++;
  const fr=X.length>1?clamp((r-X[i])/(X[i+1]-X[i]),0,1):0,fc=Y.length>1?clamp((c-Y[j])/(Y[j+1]-Y[j]),0,1):0;
  const a=t.v[i][j],b=t.v[i][Math.min(j+1,Y.length-1)],cc=t.v[Math.min(i+1,X.length-1)][j],d=t.v[Math.min(i+1,X.length-1)][Math.min(j+1,Y.length-1)];
  return a*(1-fr)*(1-fc)+b*(1-fr)*fc+cc*fr*(1-fc)+d*fr*fc;}
function ev(n,P,J){if(typeof n==="number")return n;if(typeof n==="string"){if(n in P)return P[n];if(J.fn[n]){const v=ev(J.fn[n],P,J);P[n]=v;return v;}return 0;}
  if(n.t1)return t1(n,ev(n.t1,P,J));if(n.t2)return t2(n,ev(n.t2[0],P,J),ev(n.t2[1],P,J));
  const a=n.a.map(c=>ev(c,P,J));switch(n.op){case"product":return a.reduce((x,y)=>x*y,1);case"sum":return a.reduce((x,y)=>x+y,0);case"difference":return a.slice(1).reduce((x,y)=>x-y,a[0]);
    case"quotient":return a[1]?a[0]/a[1]:0;case"min":return Math.min(...a);case"max":return Math.max(...a);case"abs":return Math.abs(a[0]);case"pow":return Math.pow(a[0],a[1]);}return 0;}
const sumAxis=(J,ax,P)=>(J.axes[ax]||[]).reduce((t,[nm,n])=>t+ev(n,P,J),0);
/* where the lift curve peaks: the critical angle of attack */
function critAlpha(J){let best=0.27,cl=-9;(J.axes.LIFT||[]).filter(([nm])=>/^CL(alpha|wbh|a)$/i.test(nm)).forEach(([nm,n])=>{const find=x=>{if(x&&x.t1==="aero/alpha-rad"){x.x.forEach((a,i)=>{if(x.v[i]>cl&&a>0.05&&a<0.45){cl=x.v[i];best=a;}});}if(x&&x.a)x.a.forEach(find);};find(n);});return best;}

Sim.prototype.initType=function(o){const s=this,ac=s.ac;let J=window.FJSB[ac.jsb];
  if(ac.override&&!ac._J){const J2=JSON.parse(JSON.stringify(J));for(const ax of Object.keys(J2.axes))J2.axes[ax]=J2.axes[ax].map(([nm,n])=>ac.override[nm]?[nm,{op:"product",a:["aero/qbar-psf","metrics/Sw-sqft",ax==="ROLL"||ax==="YAW"?"metrics/bw-ft":ax==="PITCH"?"metrics/cbarw-ft":1].concat(ac.override[nm])}]:[nm,n]);ac._J=J2;}
  if(ac._J)J=ac._J;s.J=J;
  if(!ac.acrit)ac.acrit=critAlpha(J);
  s.rAero=[-(J.aerorp[0]-J.cg[0])*IN,0,-(J.aerorp[2]-J.cg[2])*IN];
  /* gear: retractable points and belly contacts */
  let pts=ac.gearPts.map(g=>Object.assign({},g));
  if(ac.gear==="retract"&&!pts.some(g=>g.retract)){pts.forEach(g=>{if(g.nose||g.main)g.retract=1;});const bz=ac.belly||0.55;pts.push({b:[0.6,-0.35,bz],k:90000,c:9000,belly:1,name:"belly"},{b:[0.6,0.35,bz],k:90000,c:9000,belly:1,name:"belly"},{b:[-1.2,0,bz-0.05],k:90000,c:9000,belly:1,name:"belly"});}
  s.gearPts=pts;
  const onGround=!!o.onGround;s.gearPos=ac.gear==="retract"?(onGround||o.gearDown?1:(o.gearUp===false?1:0)):1;
  const c=s.ctl;c.gearDown=s.gearPos>0.5;c.prop=o.prop!=null?o.prop:1;c.cowl=o.cowl!=null?o.cowl:(onGround?1:0);c.sel=-1;
  const n=ac.engines.length;c.thrE=Array(n).fill(c.thr);c.mixE=Array(n).fill(c.mix);c.propE=Array(n).fill(c.prop);c._m={thr:c.thr,mix:c.mix,prop:c.prop};
  const amb=atmo(s.pos[1],s.dT,s.qnh).p/3386.39;
  s.engs=ac.engines.map((d,i)=>({d,i,running:!(o.engineOut===true||(Array.isArray(o.engineOut)&&o.engineOut[i])),rpm:onGround?(d.kind==="tp"?1100:900):2300,mp:amb,ice:0,iceRate:0,
    failAt:Array.isArray(o.failAt)?o.failAt[i]:(i===(o.failEngine||0)?o.failAt||null:null),rough:0,feathered:false,cht:onGround?200:340,ng:onGround?52:85,itt:onGround?480:600,shp:0,torque:0,T:0,power:0,ff:0,why:null}));
  s.eng=s.engs[0];s.hornT=0;
  if(c.thr==null)c.thr=0;};

/* control levers: per-engine values follow the master lever unless one engine was selected and moved alone */
function syncLevers(s){const c=s.ctl,m=c._m;["thr","mix","prop"].forEach(k=>{if(c[k]!==m[k]){const arr=c[k+"E"];for(let i=0;i<arr.length;i++){if(k==="prop"&&arr[i]<0.04&&s.engs[i]&&!s.engs[i].running&&arr.length>1)continue;/* a feathered, stopped engine stays feathered */arr[i]=c[k];}m[k]=c[k];}});}
Sim.prototype.lever=function(kind,delta){const c=this.ctl,arr=c[kind+"E"],lo=kind==="thr"&&this.ac.engines[0].kind==="tp"?-0.35:0;
  if(c.sel<0||!arr){c[kind]=clamp(c[kind]+delta,lo,1);if(arr){syncLevers(this);}}else{arr[c.sel]=clamp(arr[c.sel]+delta,lo,1);c[kind]=arr.reduce((a,b)=>a+b,0)/arr.length;c._m[kind]=c[kind];}};

Sim.prototype.systemsStep=function(dt){const s=this,ac=s.ac,c=s.ctl;syncLevers(s);
  if(ac.gear==="retract"){const tgt=c.gearDown?1:0;if(s.wow&&tgt===0)c.gearDown=true;/* squat switch: no retraction on the ground */const gdt=s.noGearPwr?(c.gearDown?dt*0.3:0):dt;/* no electric power: gear can only free-fall down, slowly (sim-elec.js) */s.gearPos+=clamp((c.gearDown?1:0)-s.gearPos,-gdt/ac.gearTime,gdt/ac.gearTime);}
};

Sim.prototype.forcesJSB=function(){const s=this,ac=s.ac,J=s.J,q=s.q,qc=Q.conj(q);
  const gU=s.ground(s.pos[0],s.pos[2]);s.fieldElev=gU.h;s.gU=gU;const agl=s.pos[1]-gU.h-s.gz;
  const A=atmo(s.pos[1],s.dT,s.qnh),rho=A.rho,wind=s.windAt(agl,gU);
  const vaW=V.sub(s.vel,wind),vaB=l2b(Q.rot(qc,vaW));const Vt=Math.max(V.len(vaB),0.5),u=vaB[0],v=vaB[1],w=vaB[2];
  const alpha=Vt<3?0:Math.atan2(w,Math.max(Math.abs(u),0.1)*Math.sign(u||1)),beta=Math.asin(clamp(v/Vt,-1,1));
  const qbar=0.5*rho*Vt*Vt,cs=s.surf,c=s.ctl,SU=ac.surf;
  s.adot=s.adot==null?0:s.adot;const adotRaw=s.alphaPrev!=null&&s._dt?(alpha-s.alphaPrev)/s._dt:0;s.adot+=(clamp(adotRaw,-3,3)-s.adot)*0.2;s.alphaPrev=alpha;
  if(alpha>ac.acrit+0.01)s.hyst=1;else if(alpha<ac.acrit-0.1)s.hyst=0;
  const ec=clamp(-(cs.elev+c.trim*0.55+(ac.flapTrim||0)*c.flap+(ac.flapTrim2||0)*Math.max(0,c.flap-0.55)),-1,1),deRad=(ec<0?ec*SU.eUp:ec*SU.eDn)*D2R;const ac0=clamp(cs.ail,-1,1),daRad=(ac0<0?ac0*SU.aUp:ac0*SU.aDn)*D2R,drRad=-cs.rud*SU.rud*D2R;
  const flapDeg=c.flap*ac.flapMax,VtF=Vt*FPS;
  const hb=Math.max(0,agl+(-s.rAero[2]+s.gz))/(ac.b);
  /* engines first: twins need the thrust coefficient for the DHC-6 slipstream terms */
  const eng=s.enginesForces(A,Vt,u,alpha,qbar);
  const P={"aero/qbar-psf":qbar*PSF,"metrics/Sw-sqft":J.S,"metrics/bw-ft":J.b,"metrics/cbarw-ft":J.c,"aero/alpha-rad":alpha,"aero/beta-rad":beta,"aero/mag-beta-rad":Math.abs(beta),
    "aero/bi2vel":J.b/(2*Math.max(VtF,20)),"aero/ci2vel":J.c/(2*Math.max(VtF,20)),"velocities/p-aero-rad_sec":s.w[0],"velocities/q-aero-rad_sec":s.w[1],"velocities/r-aero-rad_sec":s.w[2],
    "aero/alphadot-rad_sec":s.adot,"fcs/elevator-pos-rad":deRad,"fcs/mag-elevator-pos-rad":Math.abs(deRad),"fcs/left-aileron-pos-rad":daRad,"fcs/rudder-pos-rad":drRad,
    "fcs/flap-pos-deg":flapDeg,"fcs/flap-pos-norm":c.flap,"gear/gear-pos-norm":s.gearPos,"aero/h_b-mac-ft":hb,"fcs/speedbrake-pos-norm":0,"velocities/mach":Vt/A.a||Vt/330,
    "systems/propulsion/thrust-coefficient":clamp(eng.T/LBF/Math.max(qbar*PSF*J.S,1),0,4)};
  let L=sumAxis(J,"LIFT",P)*LBF;if(ac.stallBreak)L*=1-ac.stallBreak*clamp((alpha-ac.acrit)/0.06,0,1);
  /* maximum lift trim (POH check 2026-12-05): the JSBSim tables stall these airplanes several knots above the published stall speeds, so lift is raised only near the stall angle (ac.clmax = [clean factor, full flap factor]) */
  if(ac.clmax){const K=ac.clmax[0]+(ac.clmax[1]-ac.clmax[0])*c.flap,w=clamp((alpha-0.10)/(ac.acrit-0.10),0,1)*(1-clamp((alpha-ac.acrit)/0.10,0,1));L*=1+(K-1)*w;}const CL=L/Math.max(qbar*ac.S,1);P["aero/cl-squared"]=CL*CL;
  let D=sumAxis(J,"DRAG",P)*LBF;const Y=sumAxis(J,"SIDE",P)*LBF;
  /* extra drag the tables don't carry: gear on the RG, cowl flaps, a type tweak, deep stall */
  D+=qbar*ac.S*((ac.cdGear||0)*s.gearPos+(ac.cowl?0.003*c.cowl:0)+(ac.cdExtra||0)+(ac.cdK||0)*Math.min(CL*CL,0.72)+(Math.abs(alpha)>0.35?1.1*Math.sin(Math.abs(alpha))-0.38:0));
  const stalled=clamp((alpha-ac.acrit)/0.035,0,1);
  const vh=[u/Vt,v/Vt,w/Vt];
  const Fb=[L*Math.sin(alpha)-D*vh[0],Y-D*vh[1],-L*Math.cos(alpha)-D*vh[2]];
  let Mb=[sumAxis(J,"ROLL",P)*LBFFT,sumAxis(J,"PITCH",P)*LBFFT,sumAxis(J,"YAW",P)*LBFFT];
  /* aero forces act at the aerodynamic reference point; the CG moves with loading */
  const cgShift=(s.cg-0.5)*0.16,r=[s.rAero[0]+cgShift,0,s.rAero[2]];const m2=V.cross(r,Fb);Mb=[Mb[0]+m2[0],Mb[1]+m2[1],Mb[2]+m2[2]];
  /* stall: a wing drops, more so with yaw */
  if(stalled){Mb[0]+=qbar*ac.S*ac.b*stalled*(-0.006-0.15*beta+0.5*s.w[2]*ac.b/(2*Vt));}
  /* single engine: slipstream over the tail, P-factor and torque */
  Fb[0]+=eng.T;Mb[0]+=eng.M[0];Mb[1]+=eng.M[1];Mb[2]+=eng.M[2];
  if(eng.qInd){Mb[1]+=(eng.qInd-qbar)*ac.S*ac.c*(-0.55)*deRad;Mb[2]+=(eng.qInd-qbar)*ac.S*ac.b*(-0.035)*drRad;}
  const tq=(s.wind.turb||0)+(s.lee||0)*3*Math.min(1,s.wind.kt/25);if(tq){const kq=1089/Math.max(s.mass,500);Mb[0]+=s.turbW[0]*qbar*2*tq/kq;Mb[1]+=s.turbW[1]*qbar*1.2*tq/kq;Mb[2]+=s.turbW[2]*qbar*tq/kq;Fb[2]+=s.turbW[1]*qbar*30*tq*(ac.S/16.2);}
  s.aero={alpha,beta,Vt,qbar,CL,stalled,crit:ac.acrit-0.01*c.flap,agl,rho,A,T:eng.T,wind,hyst:s.hyst,D,L};
  s.power=eng.pfrac;
  return {F:Fb,M:Mb};};

/* ---------- engines and propellers ---------- */
Sim.prototype.enginesForces=function(A,Vt,u,alpha,qbar){const s=this,c=s.ctl,rho=A.rho,amb=A.p/3386.39,Tk=A.T,out={T:0,M:[0,0,0],qInd:0,pfrac:0};
  const single=s.engs.length===1;
  s.engs.forEach(e=>{const d=e.d,i=e.i,area=Math.PI*Math.pow(d.propD/2,2);let T=0,P=0;
    const thr=c.thrE[i],mix=c.mixE[i],prop=c.propE[i];
    e.feathered=s.engs.length>1&&prop<0.04;
    if(d.kind==="cs"){/* manifold pressure: what the throttle lets in; a turbocharger holds rated pressure to its critical altitude */
      const critP=d.turbo?atmo(d.turbo.critFt*FT,0,101325).p/3386.39:0;const avail=d.turbo?Math.min(d.ratedMP,amb*(d.ratedMP/critP)):amb-0.6;
      const mpIdle=Math.min(avail,amb*0.36+1.2);const mpT=e.running?mpIdle+(avail-mpIdle)*Math.pow(clamp(thr,0,1),0.85):amb;e.mp+=(mpT-e.mp)*0.08;
      const indDens=d.turbo?(e.mp/29.92)*(288.15/Tk):A.sigma;const mopt=clamp(indDens-0.05,0.3,1);
      let mf=mix>=mopt?1-1.6*Math.pow(mix-mopt,2):1-7*Math.pow(mopt-mix,2);if(mix<mopt-0.32)mf=0;
      if(e.running&&mf<=0){e.running=false;e.why="mixture too lean";}
      e.mixOpt=mopt;e.mf=mf;
      if(e.running)P=d.hp*745.7*clamp((e.mp-4.5)/(d.ratedMP-4.5),0,1.15)*clamp(e.rpm/d.maxRPM,0,1.05)*Math.max(0,mf)*Math.sqrt(288.15/Tk)*(e.partial!=null?e.partial:1);
      e.power=P/(d.hp*745.7);}
    else if(d.kind==="tp"){/* PT6A: flat rated; the power lever schedules gas generator speed (Ng), beta and reverse below flight idle */
      const shpAvail=Math.min(d.shp,760*Math.pow(A.sigma,0.78));const ngT=!e.running?0:mix<0.05?0:(mix<0.5?52:58)+Math.max(0,thr)*(100-(mix<0.5?52:58))+(thr<0?-thr*60:0);
      e.ng+=(ngT-e.ng)*0.012;if(mix<0.05&&e.running){e.running=false;e.why="condition lever at cutoff";}
      e.shp=e.running?Math.max(0,shpAvail*Math.pow(clamp((e.ng-52)/48,0,1),1.25)+35):0;P=e.shp*745.7*(e.partial!=null?e.partial:1);e.power=e.shp/d.shp;
      e.itt+=((e.running?420+330*(e.shp/d.shp)+(1-A.sigma)*160:20)-e.itt)*0.02;}
    const ws=d.kind==="tp"?d.shp*745.7:d.hp*745.7;
    /* governor: holds the RPM the prop lever asks for once there is enough power; below that the blades sit on the fine stop */
    if(e.feathered){e.rpm+=(0-e.rpm)*0.01;}
    else{const gov=d.minGov+clamp(prop,0.04,1)*(d.maxRPM-d.minGov);const fine=(d.kind==="tp"?900:(e.running?d.idleRPM:0))+(P/ws)*(d.maxRPM*1.15)+(Vt/KT)*(e.running?6.5:14);
      e.rpm+=(Math.min(gov,fine)-e.rpm)*(d.kind==="tp"?0.01:0.02);}
    /* thrust: momentum theory at low speed, propeller efficiency at speed */
    if(P>0&&!e.feathered){const T0=Math.pow(2*rho*area,1/3)*Math.pow((d.fm||0.52)*P,2/3),eta=d.eta||0.86,Tv=eta*P/Math.max(Vt,1);T=T0/Math.pow(1+Math.pow(T0/Tv,2.5),0.4)*clamp(e.rpm/(d.minGov*0.8),0.2,1);
      if(d.kind==="tp"&&c.thrE[i]<0)T=-T0*clamp(-c.thrE[i]/0.35,0,1)*0.45;}
    else{T=-0.5*rho*Vt*Vt*area*(e.feathered?0.012:(d.kind==="tp"?0.16:0.11));if(Vt<8)T=0;}/* windmilling drag yaws toward the dead engine; feathering removes most of it */
    e.T=T;out.T+=T;out.pfrac+=e.power/s.engs.length;
    /* yaw from each engine's thrust line; P-factor moves it right on clockwise props, which makes the left engine critical */
    const yEff=(d.y||0)+(T>0?0.25*d.propD/2*clamp(alpha/0.2,0,1)*(d.dir||1):0);
    out.M[1]+=(d.z!=null?d.z:0.08)*T;out.M[2]+=-yEff*T;
    if(single&&T>0){out.M[2]-=T*(0.05+0.33*clamp(alpha,0,0.3)*clamp((Vt-8)/12,0,1));out.M[0]-=P/Math.max(50,e.rpm*0.1047)*0.2*clamp(1.6-Vt/40,0.2,1);
      const vi=0.5*(-Math.max(u,0)+Math.sqrt(Math.max(u,0)**2+2*T/(rho*area)));out.qInd=0.5*rho*Math.pow(Math.max(u,0)+2*vi,2);}});
  return out;};

Sim.prototype.enginesStep=function(dt){const s=this,c=s.ctl,ac=s.ac,Vkt=(s.aero?s.aero.Vt:0)/KT;let gph=0;
  s.engs.forEach(e=>{const d=e.d;
    if(e.failAt!=null&&s.t>=e.failAt&&e.running){e.running=false;e.why="engine failure";e.failAt=null;}
    if(d.kind==="cs"){const pf=e.running?e.power:0,lean=clamp(1-(c.mixE[e.i]-(e.mixOpt||1))*4,0,1);
      e.cht+=((e.running?175+300*pf*(0.85+0.3*lean)-(35+55*c.cowl)*clamp(Vkt/90,0.25,1.5):60+(e.cht-60)*0.9)-e.cht)*dt/45;
      e.ff=e.running?Math.max(1.2,pf*d.hp*((d.bsfc||0.45)+0.12*clamp((c.mixE[e.i]-(e.mixOpt||1))*3,0,1))/6):0;gph+=e.ff;
      e.rough=e.partial!=null?0.7:(e.mf!=null&&e.mf<0.75&&e.running?0.6:0);}
    else{e.ff=e.running?(e.shp*0.62+40)/6.7:0;gph+=e.ff;e.rough=0;}
    if(!e.running&&e.why!=="engine failure"&&e.why!=="fuel exhaustion"&&!e.feathered&&e.d.kind==="cs"&&Vkt<20)e.rpm*=1-dt*0.5;});
  const burn=gph*dt/3600;s.gph=gph;s.fuel=Math.max(0,s.fuel-burn);s.weight-=burn*ac.fuelLbGal;s.mass=s.weight*0.45359;
  if(s.fuel<=0)s.engs.forEach(e=>{if(e.running){e.running=false;e.why="fuel exhaustion";}});
  /* gear warning horn: gear not down with the throttle back or the flaps well down */
  s.horn=ac.gear==="retract"&&s.gearPos<0.99&&!s.wow&&(Math.min(...s.engs.map(e=>e.d.kind==="cs"?e.mp:99))<13||c.flap*ac.flapMax>=20);};

Sim.prototype.restartMulti=function(){let ok=false;this.engs.forEach(e=>{if(e.running||e.why==="engine failure"||e.why==="fuel exhaustion")return;if(e.why==="mixture too lean"&&this.ctl.mixE[e.i]<(e.mixOpt||1)-0.25)return;if(e.why==="condition lever at cutoff"&&this.ctl.mixE[e.i]<0.3)return;e.running=true;e.why=null;ok=true;});return ok;};

Sim.prototype.outMulti=function(o){const s=this,e0=s.engs[0];o.running=s.engs.every(e=>e.running);o.anyRunning=s.engs.some(e=>e.running);o.rpm=e0.rpm;o.engs=s.engs.map(e=>({rpm:e.rpm,mp:e.mp,cht:e.cht,ff:e.ff,running:e.running,feathered:e.feathered,ng:e.ng,itt:e.itt,shp:e.shp,torque:e.d.kind==="tp"?e.shp/Math.max(e.rpm,600)*(2200*50/620):0,T:e.T,why:e.why}));
  o.gearPos=s.gearPos;o.horn=!!s.horn;o.mixOpt=e0.mixOpt;o.mixFactor=e0.mf;o.ice=0;o.type=s.ac.id;};
})();
