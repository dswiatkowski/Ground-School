/* Ground School flight simulator: flight model.
   A 172-class high wing trainer. Rigid body, six degrees of freedom, aero coefficients tuned so the
   handbook numbers come out close: stall about 48 to 51 KIAS clean at gross, about 41 with full flaps,
   Vy climb about 700 fpm at sea level, best glide in the high 60s, cruise about 110 KTAS at 75 percent.
   These are approximations for training feel, not a POH. No rendering here, so it runs in node for tests.
   Axes: world x east, y up, z south (north is -z). Body aero axes: x forward, y right, z down. */
(function(root){
"use strict";
const G=9.80665, KT=0.514444, FT=0.3048, R2D=180/Math.PI, D2R=Math.PI/180;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
/* --- tiny vector and quaternion math (world frame vectors are [x,y,z]) --- */
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],sc:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2])};
const Q={mul:(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]],
  norm:q=>{const n=Math.hypot(q[0],q[1],q[2],q[3]);return [q[0]/n,q[1]/n,q[2]/n,q[3]/n];},
  axis:(ax,ang)=>{const s=Math.sin(ang/2);return [Math.cos(ang/2),ax[0]*s,ax[1]*s,ax[2]*s];},
  rot:(q,v)=>{const w=q[0],x=q[1],y=q[2],z=q[3],ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];
    return [ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x];},
  conj:q=>[q[0],-q[1],-q[2],-q[3]]};
/* Body aero vector <-> local model frame (local: x right, y up, z back). */
const b2l=b=>[b[1],-b[2],-b[0]], l2b=l=>[-l[2],l[0],-l[1]];
/* Build an orientation from heading, pitch, bank in degrees. */
function fromHPB(h,p,b){let q=Q.axis([0,1,0],-h*D2R);q=Q.mul(q,Q.axis([1,0,0],p*D2R));q=Q.mul(q,Q.axis([0,0,1],-b*D2R));return Q.norm(q);}

/* JSBSim c172p tables (aircraft/c172p/c172p.xml, JSBSim-Team, GNU LGPL 2.1) */
const JSB={
 CLpre:[[-0.09,-0.22],[0,0.25],[0.09,0.73],[0.10,0.83],[0.12,0.92],[0.14,1.02],[0.16,1.08],[0.17,1.13],[0.19,1.19],[0.21,1.25],[0.24,1.35],[0.26,1.44],[0.28,1.47],[0.30,1.43],[0.32,1.38],[0.34,1.30],[0.36,1.15]],
 CLpost:[[-0.09,-0.22],[0,0.25],[0.09,0.73],[0.10,0.78],[0.12,0.79],[0.14,0.81],[0.16,0.82],[0.17,0.83],[0.19,0.85],[0.21,0.86],[0.24,0.88],[0.26,0.90],[0.28,0.92],[0.30,0.95],[0.32,0.99],[0.34,1.05],[0.36,1.15]],
 CLDf:[[0,0],[10,0.2],[20,0.3],[30,0.35]],CDDf:[[0,0],[10,0.007],[20,0.012],[30,0.018]],
 CDwbh:{x:[-0.0873,-0.0698,-0.0524,-0.0349,-0.0175,0,0.0175,0.0349,0.0524,0.0698,0.0873,0.1047,0.1222,0.1396,0.1571,0.1745,0.1920,0.2094,0.2269,0.2443,0.2618,0.2793,0.2967,0.3142,0.3316,0.3491],y:[0,10,20,30],
  v:[[0.0041,0,0.0005,0.0014],[0.0013,0.0004,0.0025,0.0041],[0.0001,0.0023,0.0059,0.0084],[0.0003,0.0057,0.0108,0.0141],[0.0020,0.0105,0.0172,0.0212],[0.0052,0.0168,0.0251,0.0299],[0.0099,0.0248,0.0346,0.0402],[0.0162,0.0342,0.0457,0.0521],[0.0240,0.0452,0.0583,0.0655],[0.0334,0.0577,0.0724,0.0804],[0.0442,0.0718,0.0881,0.0968],[0.0566,0.0874,0.1053,0.1148],[0.0706,0.1045,0.1240,0.1343],[0.0860,0.1232,0.1442,0.1554],[0.0962,0.1353,0.1573,0.1690],[0.1069,0.1479,0.1708,0.1830],[0.1180,0.1610,0.1849,0.1975],[0.1298,0.1746,0.1995,0.2126],[0.1424,0.1892,0.2151,0.2286],[0.1565,0.2054,0.2323,0.2464],[0.1727,0.2240,0.2521,0.2667],[0.1782,0.2302,0.2587,0.2735],[0.1716,0.2227,0.2507,0.2653],[0.1618,0.2115,0.2388,0.2531],[0.1475,0.1951,0.2214,0.2351],[0.1097,0.1512,0.1744,0.1866]]},
 CYp:{x:[0,0.094],y:[0,30],v:[[-0.075,-0.161],[-0.145,-0.231]]},CYr:{x:[0,0.094],y:[0,30],v:[[0.214,0.162],[0.267,0.215]]},
 Clb:[[-0.349,0.0322],[0,0],[0.349,-0.0322]],Clr:{x:[0,0.094],y:[0,30],v:[[0.0798,0.1246],[0.1869,0.2317]]},
 Cmdf:[[0,0],[10,-0.0654],[20,-0.0981],[30,-0.114]],Cnb:[[-0.349,-0.0205],[0,0],[0.349,0.0205]],
 kCDge:[[0,0.48],[0.1,0.515],[0.15,0.629],[0.2,0.709],[0.3,0.815],[0.4,0.882],[0.5,0.928],[0.6,0.962],[0.7,0.988],[0.8,1]],
 kCLge:[[0,1.203],[0.1,1.127],[0.15,1.09],[0.2,1.073],[0.3,1.046],[0.4,1.055],[0.5,1.019],[0.6,1.013],[0.7,1.008],[0.8,1.006],[0.9,1.003],[1.1,1]]};
const lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1);
function interp1(t,x){if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return t[t.length-1][1];}
function interp2(T,x,y){const X=T.x,Y=T.y;let i=0;while(i<X.length-2&&x>X[i+1])i++;let j=0;while(j<Y.length-2&&y>Y[j+1])j++;
  const tx=clamp((x-X[i])/(X[i+1]-X[i]),0,1),ty=clamp((y-Y[j])/(Y[j+1]-Y[j]),0,1),v=T.v;
  return (v[i][j]*(1-tx)+v[i+1][j]*tx)*(1-ty)+(v[i][j+1]*(1-tx)+v[i+1][j+1]*tx)*ty;}
/* surface travel from the c172p flight controls: elevator 28 up / 23 down, aileron 20 up / 15 down.
   Our inputs are positive for pull and right roll; JSBSim deflections are positive trailing edge down. */
function elevRad(e,trim){const c=clamp(-(e+trim*0.55),-1,1);return (c<0?c*28:c*23)*D2R;}
function ailRad(a){const c=clamp(a,-1,1);return (c<0?c*20:c*15)*D2R;}
/* --- standard atmosphere with a temperature offset --- */
function atmo(hm,dT,qnhPa){const T0=288.15,L=0.0065,p0=qnhPa||101325;const Tstd=T0-L*hm,T=Tstd+(dT||0);
  const p=p0*Math.pow(1-2.25577e-5*hm,5.25588);const rho=p/(287.05*T);
  const pa=(1-Math.pow(p/101325,0.190263))/2.25577e-5;                       /* pressure altitude, m */
  const da=(1-Math.pow((rho/1.225),0.234969))/2.25577e-5;                    /* density altitude, m */
  return {T,p,rho,pa,da,sigma:rho/1.225};}

/* --- the airplane --- */
const AC={id:"c172",flapMax:30,flapTime:7,name:"High wing trainer (172 class)",S:16.17,b:10.91,c:1.494,AR:7.47,hp:180,empty:1680,gross:2550,
  vs0:41,vs1:48,vr:55,vx:62,vy:74,vg:68,va:105,vfe:85,vno:129,vne:163,vapp:65,
  flapDetents:[0,10,20,30],
  /* aero */ CL0:0.30,CLa:4.9,acrit:0.279,CD0:0.040,k:0.042,flapCL:[0,0.33,0.55,0.75],flapCD:[0,0.008,0.028,0.055],
  Cm0:0.02,Cma:-0.60,Cme:0.22,Cmq:-12,Cmflap:0.025,
  Clb:-0.08,Cla:0.035,Clp:-0.45,Clr:0.10,
  Cnb:0.07,Cnr:-0.12,Cnp:-0.03,Cndr:0.045,Cnadv:-0.008,CYb:-0.5,
  thrustArm:0.25, V0:36, eta:0.86};

function Sim(){this.reset({});}
Sim.prototype.reset=function(o){
  const s=this;s.o=o;
  const ac=s.ac=(root.FTYPES&&o.type&&o.type!=="c172")?root.FTYPES.get(o.type):AC;s.multi=ac!==AC;
  s.gz=s.multi?Math.max(...ac.gearPts.filter(g=>g.main).map(g=>g.b[2])):1.17;   /* height of the body origin above the wheels' contact points */
  s.groundFn=o.groundFn||(()=>({h:(o.elevFt||0)*FT,rw:true,gx:0,gz:0}));    /* terrain: ground height (m MSL) and slope at x,z */
  const g0=s.groundFn(o.x||0,o.z||0);s.fieldElev=g0.h;
  s.dT=o.tempC!=null?(o.tempC-(15-0.0065*s.fieldElev)):0;/* temperature offset from ISA */
  s.qnh=(o.altimeter||29.92)*3386.39;s.magVar=o.magVar!=null?o.magVar:0;
  s.weight=o.weight||(s.multi?Math.min(ac.gross,ac.empty+340+(o.fuelGal!=null?o.fuelGal:ac.fuelGal*0.75)*ac.fuelLbGal):2400); s.mass=s.weight*0.45359;
  s.cg=o.cg!=null?o.cg:0.5;                              /* 0 forward limit, 1 aft limit */
  const ms=s.mass/1089;s.I=s.multi?ac.I.map(v=>v*s.mass/(ac.Imass*0.45359)):[1285*ms,2667*ms,1825*ms];    /* body x roll, z yaw, y pitch: stored as [Ixx,Izz,Iyy] */
  s.wind={from:o.windFrom||0,kt:o.windKt||0,gust:o.gustKt||0,turb:o.turb||0};
  const onGround=!!o.onGround;
  const alt=onGround?s.fieldElev+s.gz:(o.mslFt!=null?o.mslFt*FT:s.fieldElev+(o.aglFt!=null?o.aglFt:3000)*FT);
  s.pos=[o.x||0,alt,o.z||0];
  s.q=fromHPB(o.hdgT!=null?o.hdgT:(o.hdg||0)+(o.magVar||0),o.pitch!=null?o.pitch:(onGround?0:2),o.bank||0);
  const spd=onGround?0:(o.kias||100)*KT/Math.sqrt(atmo(alt,s.dT,s.qnh).sigma);
  s.gust=[0,0,0];const w0=onGround?[0,0,0]:s.windAt((alt-s.fieldElev)/1,g0);s.vel=V.add(Q.rot(s.q,b2l([spd,0,0])),onGround?[0,0,0]:[w0[0],0,w0[2]]);   /* airspeed through the air, plus the wind */
  s.w=[0,0,0];                                           /* body rates p,q,r rad/s */
  s.ctl={ail:0,elev:0,rud:0,thr:o.thr!=null?o.thr:(onGround?0:0.62),flapIdx:o.flapIdx||0,flap:(ac.flapDetents[o.flapIdx||0]||0)/(ac.flapMax||30),trim:o.trim!=null?o.trim:-0.06,mix:o.mix!=null?o.mix:1,carbHeat:false,brake:0,steer:0};
  s.surf={ail:0,elev:0,rud:0};
  s.fuel=o.fuelGal!=null?o.fuelGal:(s.multi?Math.round(ac.fuelGal*0.75):40);s.fuelUsable=ac.fuelGal||53;s.gph=0;             /* gallons; 172S usable fuel is about 53 gal */
  s.eng={running:o.engineOut?false:true,rpm:onGround?(o.thr?2000:700):2300,ice:0,iceRate:o.carbIce||0,failAt:o.failAt||null,rough:0};
  s.fail={pitot:false,static:false,vacuum:false,...(o.fail||{})};
  s.t=0;s.crashed=null;s.offRunway=false;s.lee=0;s.hyst=0;s.adot=0;s.alphaPrev=null;s.gnd=onGround;s.wow=onGround;s.touch=null;s.lastTouch=null;
  s.gust=[0,0,0];s.turbW=[0,0,0];
  s.inst={ias:onGround?0:o.kias||100,alt:0,vsi:0,hdg:o.hdg||0,ai:{p:0,b:0},drift:0,frozenP:null,frozenPt:null};
  s.ind={};s.vacuumTilt=[0,0];
  s.gearPts=null;if(s.multi&&s.initType)s.initType(o);
  s.out={};s.forces();s.engineStep(1.5);s.eng.ice=0;s.step(0);   /* settle the RPM to the starting power */
};
Sim.prototype.windAt=function(agl,g){const w=this.wind,f=clamp(0.55+0.45*Math.pow(Math.max(agl,0)/150,0.5),0.55,1);
  const sp=(w.kt*f)*KT,a=w.from*D2R,wx=-Math.sin(a)*sp,wz=Math.cos(a)*sp;
  /* mountain wind: air forced up a windward slope rises, air spilling down a lee slope sinks. Strongest near the
     terrain, fading over roughly 1,500 m. Lee sides also get rotor turbulence. */
  let wy=0;if(g&&w.mtn!==false){const up=wx*(g.gx||0)+wz*(g.gz||0);wy=clamp(up*1.6,-9,7)*Math.exp(-Math.max(agl,0)/1500);this.lee=up<0?clamp(-up*0.4,0,1)*Math.exp(-Math.max(agl,0)/900):0;}
  return [wx+this.gust[0],wy+this.gust[1],wz+this.gust[2]];};
Sim.prototype.ground=function(x,z){return this.groundFn(x,z);};

Sim.prototype.forces=function(){
  const s=this,ac=AC,q=s.q,qc=Q.conj(q);
  if(s.multi)return s.forcesJSB();
  const gU=s.ground(s.pos[0],s.pos[2]);s.fieldElev=gU.h;s.gU=gU;
  const agl=s.pos[1]-gU.h-1.17;
  const A=atmo(s.pos[1],s.dT,s.qnh),rho=A.rho;
  const wind=s.windAt(agl,gU);
  const vaW=V.sub(s.vel,wind),vaB=l2b(Q.rot(qc,vaW));
  const Vt=Math.max(V.len(vaB),0.5),u=vaB[0],v=vaB[1],w=vaB[2];
  const alpha=Vt<3?0:Math.atan2(w,Math.max(Math.abs(u),0.1)*Math.sign(u||1)),beta=Math.asin(clamp(v/Vt,-1,1));
  const qbar=0.5*rho*Vt*Vt,cs=s.surf,ctl=s.ctl;
  /* Aerodynamics from the JSBSim c172p model (JSBSim-Team, LGPL 2.1): lift, drag, side force and moment
     coefficients, tables interpolated in angle of attack and flap angle, ground effect tables, stall hysteresis. */
  const J=JSB,flapDeg=ctl.flap*30;
  const hb=Math.max(0,agl+1.9)/ac.b/1;                                  /* height of the aero reference point over span */
  const kCLge=interp1(J.kCLge,hb),kCDge=interp1(J.kCDge,hb);
  if(alpha>0.29)s.hyst=1;else if(alpha<0.17)s.hyst=0;                    /* stall hysteresis: the wing re-attaches only well below the stall */
  const CLw=interp1(s.hyst?J.CLpost:J.CLpre,alpha);
  const deRad=(cs.elev+ctl.trim<0?1:1)*elevRad(cs.elev,ctl.trim),daRad=ailRad(cs.ail),drRad=-cs.rud*16*D2R;
  const ci=ac.c/(2*Math.max(Vt,6)),bi=ac.b/(2*Math.max(Vt,6));
  s.adot=s.adot==null?0:s.adot;const adotRaw=s.alphaPrev!=null&&s._dt?(alpha-s.alphaPrev)/s._dt:0;s.adot+=(clamp(adotRaw,-3,3)-s.adot)*0.2;s.alphaPrev=alpha;
  const p=s.w[0],qr=s.w[1],r=s.w[2];
  let CL=(CLw+interp1(J.CLDf,flapDeg))*kCLge+0.43*deRad+3.9*qr*ci+1.7*s.adot*ci;
  const CD=0.027+(interp2(J.CDwbh,alpha,flapDeg)*(1-0.22*clamp((alpha-0.05)/0.07,0,1))+interp1(J.CDDf,flapDeg))*kCDge   /* calibration: JSBSim alpha drag eased up to 22% above 3 deg so glide (about 9:1 at 68 KIAS) and Vy climb match 172S book figures */+0.06*Math.abs(deRad)+0.17*Math.abs(beta)+(Math.abs(alpha)>0.35?1.2*Math.sin(Math.abs(alpha))-0.4:0);
  const CY=lerp(-0.3925,-0.3037,flapDeg/30)*beta+0.187*drRad+interp2(J.CYp,alpha,flapDeg)*p*bi+interp2(J.CYr,alpha,flapDeg)*r*bi;
  const stalled=s.hyst?clamp((alpha-0.17)/0.05,0,1):clamp((alpha-0.275)/0.02,0,1);   /* the wing is stalled above the critical angle; after a stall it needs a lower angle to re-attach */
  const crit=0.28-0.01*ctl.flap;
  const lift=qbar*ac.S*CL,drag=qbar*ac.S*CD,side=qbar*ac.S*CY;
  const vh=[u/Vt,v/Vt,w/Vt];
  let F=[lift*Math.sin(alpha)-drag*vh[0],side-drag*vh[1],-lift*Math.cos(alpha)-drag*vh[2]];
  /* engine and propeller */
  const e=s.eng,dens=A.sigma,Pmax=ac.hp*745.7*Math.max(0,dens-(1-dens)/7.55);
  const mopt=clamp(dens-0.05,0.3,1),mx=ctl.mix+(ctl.carbHeat?0.06:0);   /* carb heat: warmer, thinner air for the same fuel, so a richer mixture (sign fixed Dec 2026) */
  let mf=mx>=mopt?1-1.6*Math.pow(mx-mopt,2):1-7*Math.pow(mopt-mx,2);
  if(mx<mopt-0.32)mf=0;                                         /* too lean: engine quits */
  const thrEff=0.06+0.94*ctl.thr;
  let P=0;if(e.running){P=Pmax*thrEff*Math.max(0,mf)*(1-e.ice)*(ctl.carbHeat?0.9*(e.ice>0.03?1-0.5*Math.min(0.25,e.ice):1):1)/* melting ice: water through the engine runs it rough for a while */*(e.partial!=null?e.partial:1);if(mf<=0||e.ice>0.92){e.running=false;e.why=mf<=0?"mixture too lean":"carburetor ice";}}
  const Vkt=Vt/KT;const eta=0.58+0.32*clamp(Vt/40,0,1);                          /* fixed pitch prop: less efficient at low speed */
  let T=e.running?eta*P/Math.sqrt(Vt*Vt+33*33):-(0.07*Vt*Vt);
  if(!e.running&&Vt<12)T=0;
  F[0]+=T;
  s.power=Pmax>0?P/(ac.hp*745.7):0;s.mixOpt=mopt;s.mixFactor=mf;
  /* moments (JSBSim c172p derivatives). The elevator and rudder see the propeller slipstream. */
  const A2=Math.PI*Math.pow(1.905/2,2),vi=T>0?0.5*(-Math.max(u,0)+Math.sqrt(Math.max(u,0)**2+2*T/(rho*A2))):0;
  const qInd=0.5*rho*Math.pow(Math.max(u,0)+2*vi,2);
  const xcg=35+12.3*s.cg,dx=(43.2-xcg)/58.8;                           /* CG range in inches aft of datum; aero reference point at 43.2 in */
  const Cm=0.1-1.8*alpha-12.4*qr*ci-7.27*s.adot*ci+interp1(J.Cmdf,flapDeg)-CL*dx;
  const Cl=interp1(J.Clb,beta)-0.484*p*bi+interp2(J.Clr,alpha,flapDeg)*r*bi+0.229*daRad*(1-0.6*stalled)+0.0147*drRad+(stalled?stalled*(-0.006-0.45*beta+1.2*r*bi):0)+(s.hyst?0.4*p*bi:0);
  const Cn=interp1(J.Cnb,beta)-0.0278*p*bi-0.0937*r*bi-0.0053*daRad;
  let M=[qbar*ac.S*ac.b*Cl,qbar*ac.S*ac.c*Cm+qInd*ac.S*ac.c*(-1.122*deRad),qbar*ac.S*ac.b*Cn+qInd*ac.S*ac.b*(-0.043*drRad)];
  M[1]+=T>0?T*0.08:0;                                                   /* thrust line slightly below the CG */
  M[2]-=T>0?T*(0.05+0.15*clamp(1-Vt/35,0,1)+11*clamp(alpha-0.075,0,0.02)*clamp((Vt-8)/12,0,1)):0; /* P-factor, slipstream, torque: left yaw. Dec 2026: the slipstream part grows at low speed (takeoff roll) and the P-factor part above about 4 degrees angle of attack (Vy climb about 16% right rudder, slow flight more), so normal cruise and approach stay as rigged; simulator values */
  M[2]+=qbar*ac.S*ac.b*0.00025;                                        /* small fixed rudder trim tab (simulator value): cruise and approach need under about 1% rudder, so a trimmed airplane flies nearly straight hands-off */
  M[0]-=e.running?P/Math.max(50,s.eng.rpm*0.1047)*0.2*clamp(1.6-Vt/40,0.2,1):0;   /* torque roll, mostly rigged out at cruise */                                /* engine torque rolls left */
  /* turbulence */
  const tq=(s.wind.turb||0)+(s.lee||0)*3*Math.min(1,s.wind.kt/25);if(tq){M[0]+=s.turbW[0]*qbar*2*tq;M[1]+=s.turbW[1]*qbar*1.2*tq;M[2]+=s.turbW[2]*qbar*tq;F[2]+=s.turbW[1]*qbar*30*tq;}
  s.aero={alpha,beta,Vt,qbar,CL,stalled,crit,agl,rho,A,T,wind,hyst:s.hyst};
  return {F,M};
};

Sim.prototype.gear=function(Fw,Tw){
  const s=this,pts=s.gearPts||(s.gearPts=[
    {b:[1.40,0,1.17],k:42000,c:4200,nose:1,name:"nose"},{b:[-0.25,-1.2,1.17],k:52000,c:6000,main:1,name:"left main"},{b:[-0.25,1.2,1.17],k:52000,c:6000,main:1,name:"right main"},
    {b:[-4.6,0,0.25],k:60000,c:6000,tail:1,name:"tail"},{b:[0.2,-5.5,-0.95],k:60000,c:6000,tip:1,name:"left wingtip"},{b:[0.2,5.5,-0.95],k:60000,c:6000,tip:1,name:"right wingtip"},{b:[2.0,0,0.62],k:60000,c:6000,prop:1,name:"propeller"}]);
  const q=s.q,wW=Q.rot(q,b2l(s.w)),fwd=Q.rot(q,[0,0,-1]);let fh=[fwd[0],0,fwd[2]];const fl=Math.hypot(fh[0],fh[2])||1;fh=[fh[0]/fl,0,fh[2]/fl];
  let wow=false,maxComp=0,contact=[];
  for(const g of pts){if(g.retract&&(s.gearPos!=null&&s.gearPos<0.95))continue;if(g.belly&&!(s.gearPos!=null&&s.gearPos<0.95))continue;const rW=Q.rot(q,b2l(g.b)),P=V.add(s.pos,rW);if(P[1]-s.fieldElev>3)continue;const gp=s.ground(P[0],P[2]),h=P[1]-gp.h;if(h>=0)continue;
    const vp=V.add(s.vel,V.cross(wW,rW)),comp=-h;
    if(g.belly&&!s.crashed&&Math.hypot(s.vel[0],s.vel[2])>3)s.crashed="Gear-up landing: the belly hit the runway";
    if(g.tip||g.prop||g.tail&&vp[1]<-1.5||g.tail&&comp>0.25){if(!s.crashed&&(g.tip||g.prop||comp>0.3))s.crashed=(g.prop?"Propeller strike":g.tip?"Wingtip struck the ground":"Tail strike")+"";}
    let N=Math.max(0,g.k*comp-g.c*vp[1]);
    if(g.nose||g.main||g.belly){wow=true;if(g.nose)maxComp=Math.max(maxComp,comp);}
    const rough=gp.rw?1:4;if(!gp.rw&&!s.offRunway)s.offRunway=true;
    let dir=fh;if(g.nose){const a=s.ctl.steer*10*D2R*clamp(1-Math.hypot(s.vel[0],s.vel[2])/35,0.25,1),c=Math.cos(a),sn=Math.sin(a);dir=[fh[0]*c-fh[2]*sn,0,fh[0]*sn+fh[2]*c];}
    const sideD=[-dir[2],0,dir[0]];
    const vl=V.dot(vp,dir),vs=V.dot(vp,sideD);
    let mu=0.02*rough+(g.main?s.ctl.brake*0.55:0);if(g.tail||g.tip||g.prop||g.belly)mu=0.5;
    const Fl=-clamp(vl*4000,-mu*N,mu*N),Fs=-clamp(vs*9000,-0.8*N,0.8*N);
    const Fp=[dir[0]*Fl+sideD[0]*Fs,N,dir[2]*Fl+sideD[2]*Fs];
    for(let i=0;i<3;i++)Fw[i]+=Fp[i];const t=V.cross(rW,Fp);for(let i=0;i<3;i++)Tw[i]+=t[i];
    contact.push({name:g.name,vy:vp[1]});}
  if(!s.crashed&&!wow&&s.pos[1]-s.fieldElev<0.6)s.crashed="Flew into terrain";
  if(maxComp>0.45&&!s.crashed)s.crashed="Nose gear collapsed: landed nose first";
  return {wow,contact};
};

Sim.prototype.integrate=function(dt){
  const s=this,ac=s.ac;
  /* control surfaces follow the inputs at a realistic rate */
  for(const k of ["ail","elev","rud"]){const d=s.ctl[k]-s.surf[k];s.surf[k]+=clamp(d,-4*dt,4*dt);}
  const ft=(ac.flapDetents[s.ctl.flapIdx]||0)/(ac.flapMax||30),fd=ft-s.ctl.flap,fdt=s.noFlapPwr?0:dt;s.ctl.flap+=clamp(fd,-fdt/(ac.flapTime||7),fdt/(ac.flapTime||7));/* noFlapPwr: electric flap motor dead (sim-elec.js) */ /* flaps take about 7 s full travel */
  if(s.multi&&s.systemsStep)s.systemsStep(dt);
  s._dt=dt;const {F,M}=s.forces(),q=s.q;
  let Fw=Q.rot(q,b2l(F));const Tw=[0,0,0];
  const gr=s.gear(Fw,Tw);
  /* gear torque world -> body */
  const Tb=l2b(Q.rot(Q.conj(q),Tw));
  const Mb=[M[0]+Tb[0],M[1]+Tb[1],M[2]+Tb[2]];
  const nonGrav=Fw.slice();
  Fw[1]-=s.mass*G;
  const acc=V.sc(Fw,1/s.mass);
  s.vel=V.add(s.vel,V.sc(acc,dt));s.pos=V.add(s.pos,V.sc(s.vel,dt));
  /* rotational dynamics, diagonal inertia: I=[Ixx,Izz,Iyy] */
  const Ix=s.I[0],Iz=s.I[1],Iy=s.I[2],[p,qq,r]=s.w;
  const pd=(Mb[0]-(Iz-Iy)*qq*r)/Ix,qd=(Mb[1]-(Ix-Iz)*p*r)/Iy,rd=(Mb[2]-(Iy-Ix)*p*qq)/Iz;
  s.w=[p+pd*dt,qq+qd*dt,r+rd*dt];
  if(gr.wow){const sp=Math.hypot(s.vel[0],s.vel[2]);if(sp<0.3&&s.ctl.thr<0.15){s.vel[0]*=0.9;s.vel[2]*=0.9;s.w=s.w.map(x=>x*0.9);}}
  const wl=b2l(s.w),ang=V.len(wl);
  if(ang>1e-9)s.q=Q.norm(Q.mul(s.q,Q.axis(V.sc(wl,1/ang),ang*dt)));
  /* touchdown capture */
  if(gr.wow&&!s.wow){s.lastTouch={t:s.t,vs:-Math.min(...gr.contact.map(c=>c.vy))/FT*60,x:s.pos[0],z:s.pos[2],first:gr.contact.map(c=>c.name),
      ias:s.inst.ias,hdg:s.out.hdg,track:s.out.track,beta:s.aero.beta*R2D,pitch:s.out.pitch,bank:s.out.bank};
    const gt=s.ground(s.pos[0],s.pos[2]);s.lastTouch.rw=gt.rw;s.lastTouch.rwId=gt.id||null;
    if(s.lastTouch.vs>800&&!s.crashed)s.crashed="Hard landing at "+Math.round(s.lastTouch.vs)+" fpm";}
  s.wow=gr.wow;s.nonGravB=l2b(Q.rot(Q.conj(q),nonGrav));
};

Sim.prototype.step=function(dt){
  const s=this;
  if(s.crashed){s.update(0);return;}
  /* gusts and turbulence: smoothed random walks */
  if(dt>0){const g=s.wind.gust*KT,k=Math.min(1,dt*0.6);for(let i=0;i<3;i+=2)s.gust[i]+=((Math.random()*2-1)*g-s.gust[i])*k*(Math.random()<0.5?1:0.3);
    const tb=0.0006;for(let i=0;i<3;i++)s.turbW[i]+=((Math.random()*2-1)*tb-s.turbW[i])*Math.min(1,dt*2);}
  const n=Math.ceil(dt/(1/240));const h=n?dt/n:0;
  for(let i=0;i<n;i++){s.integrate(h);s.engineStep(h);s.t+=h;if(s.crashed)break;}
  s.update(dt);
};

Sim.prototype.engineStep=function(dt){
  if(this.multi)return this.enginesStep(dt);
  const s=this,e=s.eng,ctl=s.ctl;
  /* fuel flow: about 0.45 lb per horsepower per hour at best power, more when rich of best power (an approximation) */
  if(e.running){const hp=(s.power||0)*AC.hp,rich=1+0.9*Math.max(0,ctl.mix-(s.mixOpt||1));s.gph=Math.max(0.8,hp*0.45/6*rich);const burn=s.gph*dt/3600;s.fuel=Math.max(0,s.fuel-burn);s.weight-=burn*6;s.mass=s.weight*0.45359;
    if(s.fuel<=0){e.running=false;e.why="fuel exhaustion";}}else s.gph=0;
  if(e.partial!=null&&e.running)s.power*=1;
  if(e.failAt!=null&&s.t>=e.failAt&&e.running){e.running=false;e.why="engine failure";e.failAt=null;}
  if(e.iceRate&&e.running){if(ctl.carbHeat)e.ice=Math.max(0,e.ice-0.01*dt);else if(ctl.thr<0.95)e.ice=Math.min(1,e.ice+e.iceRate*dt);}
  else if(ctl.carbHeat)e.ice=Math.max(0,e.ice-0.01*dt);
  e.rough=e.partial!=null?0.7:ctl.carbHeat&&e.ice>0.05?0.5:(s.mixFactor<0.75?0.6:0);
  const Vkt=(s.aero?s.aero.Vt:0)/KT;
  const target=e.running?Math.min(2750,650+s.power*1700+Vkt*5.2):(e.restart?0:Math.min(2000,Vkt*12));
  e.rpm+=(target-e.rpm)*Math.min(1,dt*1.4);
};
Sim.prototype.tryRestart=function(){if(this.multi&&this.restartMulti)return this.restartMulti();const e=this.eng;if(e.running)return false;
  if(e.why==="engine failure"||e.why==="fuel exhaustion")return false;
  if(e.why==="carburetor ice"&&e.ice>0.3)return false;
  if(e.why==="mixture too lean"&&this.ctl.mix<this.mixOpt-0.25)return false;
  e.running=true;e.why=null;return true;};

/* instrument readings, including failures and the real lags of each gauge */
Sim.prototype.update=function(dt){
  const s=this,a=s.aero||{},q=s.q,fwd=Q.rot(q,[0,0,-1]),right=Q.rot(q,[1,0,0]),up=Q.rot(q,[0,1,0]);
  const hdgT=(Math.atan2(fwd[0],-fwd[2])*R2D+360)%360,hdg=(hdgT-s.magVar+360)%360,pitch=Math.asin(clamp(fwd[1],-1,1))*R2D,bank=Math.atan2(-right[1],up[1])*R2D;
  const gs=Math.hypot(s.vel[0],s.vel[2]),track=gs>1?(Math.atan2(s.vel[0],-s.vel[2])*R2D-s.magVar+720)%360:hdg;
  const A=atmo(s.pos[1],s.dT,s.qnh),Ash=atmo(s.pos[1],s.dT,101325);
  const Pq=0.5*A.rho*(a.Vt||0)**2, P=A.p-(s.altStatic||0)*Pq;   /* altStatic: alternate static source inside the cabin, where the pressure is a little lower (a fraction of the dynamic pressure, simulator value) */
  const I=s.inst,f=s.fail;
  /* static pressure seen by the instruments */
  if(f.static){if(I.frozenP==null)I.frozenP=P;}else I.frozenP=null;
  const Ps=I.frozenP!=null?I.frozenP:P;
  /* pitot: blocked ram and drain traps total pressure, so the ASI acts like an altimeter */
  if(f.pitot){if(I.frozenPt==null)I.frozenPt=A.p+Pq;}else I.frozenPt=null;
  const Pt=I.frozenPt!=null?I.frozenPt:A.p+Pq;
  const iasTrue=Math.sqrt(Math.max(0,2*(Pt-Ps)/1.225))/KT;
  const pa_=s.ac&&s.ac.pe,pe=(pa_?pa_[0]+(pa_[1]-pa_[0])*s.ctl.flap:5.5-2.5*s.ctl.flap)*clamp(((a.alpha||0)-0.06)/0.17,0,1);          /* approximate position error near the stall */
  const iasC=Math.max(0,iasTrue-pe);I.ias=iasC<20?Math.max(0,iasC*(iasC/20)):iasC;
  const altInd=(1-Math.pow(Ps/s.qnh,0.190263))/2.25577e-5/FT;
  const prevAlt=I.alt;I.alt=altInd;
  const vsiRaw=dt>0?(altInd-prevAlt)/dt*60:0;if(dt>0)I.vsi+=(vsiRaw-I.vsi)*Math.min(1,dt/2.2);   /* VSI trend lag */
  /* vacuum gyros: after a failure they spin down and wander */
  if(f.vacuum){I.drift+=dt*(0.8+Math.sin(s.t*0.13)*0.6);s.vacuumTilt[0]+=dt*0.9;s.vacuumTilt[1]+=dt*0.5;
    /* a spinning-down gyro still follows the airplane but with a growing error, so the drift looks believable (Dec 2026; was a frozen indication) */
    const E=I.aiE||(I.aiE={p:0,b:0,h:0});E.p+=Math.sin(s.t*0.3)*0.9*dt;E.b+=0.6*dt;E.h+=dt*(1.2+Math.sin(s.t*0.07));I.ai={p:pitch+E.p,b:bank+E.b};I.hdg=(hdg+E.h+720)%360;}
  else{I.aiE=null;I.ai={p:pitch,b:bank};I.hdg=hdg;}
  const nb=s.nonGravB||[0,0,-s.mass*G];
  s.out={hdg,hdgT,pitch,bank,track,gs:gs/KT,tas:(a.Vt||0)/KT,ias:I.ias,iasTrue,altInd,altMSL:s.pos[1]/FT,agl:(s.pos[1]-s.fieldElev-s.gz)/FT,elevGnd:s.fieldElev/FT,lee:s.lee||0,updraft:s.aero&&s.aero.wind?s.aero.wind[1]/FT*60:0,
    vs:s.vel[1]/FT*60,vsi:I.vsi,alpha:(a.alpha||0)*R2D,beta:(a.beta||0)*R2D,crit:(a.crit||s.ac.acrit||AC.acrit)*R2D,stalled:a.stalled||0,
    g:-nb[2]/(s.mass*G),ball:clamp(-nb[1]/(Math.max(1,-nb[2])),-0.25,0.25),turnRate:(s.w[2]*Math.cos(bank*D2R)+s.w[1]*Math.sin(bank*D2R))*R2D,
    rollRate:s.w[0]*R2D,rpm:s.eng.rpm,running:s.eng.running,power:s.power,flaps:s.ctl.flap*(s.ac.flapMax||30),flapSet:s.ac.flapDetents[s.ctl.flapIdx],
    stallWarn:(a.alpha||0)>(a.crit||1)-0.075&&!s.wow&&(a.Vt||0)>10,da:A.da/FT,pa:Ash.pa/FT,rho:A.rho,oat:A.T-273.15,
    wow:s.wow,fuel:s.fuel,gph:s.gph,x:s.pos[0],z:s.pos[2],ice:s.eng.ice,mixOpt:s.mixOpt,mixFactor:s.mixFactor};
  if(s.multi&&s.outMulti)s.outMulti(s.out);
};
/* VOR receiver: radial (station's own magnetic variation), CDI in dots of 2 degrees, TO/FROM, a simple
   line-of-sight check against terrain, and DME. */
Sim.prototype.vor=function(st,obs){if(!st)return {flag:"OFF",dots:0,dist:0,radial:0};
  const dx=this.pos[0]-st.x,dz=this.pos[2]-st.z,dist=Math.hypot(dx,dz)/1852;
  const radial=((Math.atan2(dx,-dz)*R2D-(st.var||0))+720)%360;let d=((radial-obs+540)%360)-180,from=true;
  if(Math.abs(d)>90){from=false;d=((radial-(obs+180)+540)%360)-180;}
  let los=true;if(this.groundFn&&dist<120){const n=24,h0=this.pos[1],h1=(st.elevM||0)+15;for(let i=1;i<n;i++){const f=i/n,x=st.x+dx*f,z=st.z+dz*f,hh=h1+(h0-h1)*f;if(this.groundFn(x,z).h>hh){los=false;break;}}}
  const range=Math.max(0,(this.pos[1]-(st.elevM||0)))/FT;const radioH=1.23*Math.sqrt(range);
  const ok=los&&dist<Math.min(130,radioH+10);
  return {radial,dist,flag:ok?(from?"FROM":"TO"):"OFF",dots:ok?clamp(from?-d/2:d/2,-5,5):0,los};};

root.FSIM={Sim,AC,atmo,fromHPB,Q,V,b2l,l2b,KT,FT,D2R,R2D,clamp,interp1,interp2,elevRad,ailRad};
})(typeof window!=="undefined"?window:globalThis);
