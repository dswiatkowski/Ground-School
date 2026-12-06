/* Aircraft in the Ground School simulator, in the order a pilot usually moves up.
   Flight dynamics: the 172 uses the calibrated JSBSim c172p model in sim-core.js; the others evaluate the JSBSim
   c182, c310 and DHC6 aerodynamic tables (sim-jsb.js, LGPL 2.1). Engines, propellers, gear and systems are this
   course's own models. V-speed markings for the 182 family, 310 and DHC-6 follow published figures where a source exists (see notes/POH-CHECK.md); values without a source URL are simulator values, not from a specific POH. */
(function(){
"use strict";
const IN=0.0254,LB=0.45359,SLUGFT2=1.35582;
/* JSBSim structural frame (x aft, y right, z up, inches) to body (x forward, y right, z down, meters) about a CG */
const jb=(cg,p)=>[-(p[0]-cg[0])*IN,p[1]*IN,-(p[2]-cg[2])*IN];
const T={};window.FTYPES=T;

T.c172={id:"c172",name:"Cessna 172S Skyhawk",short:"C172",step:1,cls:"Single-engine trainer",
  blurb:"Where everyone starts: fixed-pitch prop, fixed gear, forgiving. 180 hp, about 120 KTAS.",
  endorse:null,builtIn:true,model:"c172",engines:[{kind:"fixed",hp:180,y:0}],fuelGal:53,fuelLbGal:6,
  empty:1680,gross:2550,flapDetents:[0,10,20,30],gear:"fixed",cowl:false,
  vs0:41,vs1:48,vr:55,vx:62,vy:74,vg:68,va:105,vfe:85,vno:129,vne:163,vapp:65,cruise:{alt:8500,ias:105}};

const c182gear=[{b:[1.40,0,1.17],k:52000,c:5200,nose:1,name:"nose"},{b:[-0.25,-1.2,1.17],k:62000,c:7000,main:1,name:"left main"},{b:[-0.25,1.2,1.17],k:62000,c:7000,main:1,name:"right main"},
  {b:[-4.6,0,0.25],k:60000,c:6000,tail:1,name:"tail"},{b:[0.2,-5.5,-0.95],k:60000,c:6000,tip:1,name:"left wingtip"},{b:[0.2,5.5,-0.95],k:60000,c:6000,tip:1,name:"right wingtip"},{b:[2.0,0,0.73],k:60000,c:6000,prop:1,name:"propeller"}];
const c182base={jsb:"c182",S:174*0.0929,b:35.8*0.3048,c:4.9*0.3048,I:[948,1967,1346].map(v=>v*SLUGFT2),Imass:2400,
  surf:{eUp:28,eDn:23,aUp:20,aDn:15,rud:16},flapDetents:[0,10,20,30],flapMax:30,flapTime:7,gearPts:c182gear,fuelLbGal:6,
  aerorpX:(43.2-41)*IN*-1,cgRange:[0.15,0.62],pe:[3,8],clmax:[1.27,1.26]};
T.c182=Object.assign({},c182base,{id:"c182",name:"Cessna 182T Skylane",short:"C182",step:2,cls:"High performance",
  blurb:"More than 200 hp, so it needs a high-performance endorsement. Constant-speed prop, manifold pressure, cowl flaps, a heavier nose. About 145 KTAS.",
  endorse:"High-performance endorsement (14 CFR 61.31(f)): an airplane with an engine of more than 200 horsepower.",
  model:"c182",engines:[{kind:"cs",hp:230,maxRPM:2400,minGov:1700,idleRPM:700,ratedMP:28.5,propD:2.01,blades:3,y:0,fm:0.47}],
  fuelGal:87,empty:1970,gross:3100,gear:"fixed",cowl:true,
  vs0:41,vs1:51,vr:50,vx:65,vy:80,vg:76,va:110,vfe:100,vno:140,vne:175,vapp:65,cruise:{alt:9500,ias:120,mp:23,rpm:2300},
  cdExtra:-0.0044,cdK:-0.0335});
T.c182rg=Object.assign({},c182base,{id:"c182rg",name:"Cessna R182 Skylane RG",short:"R182",step:3,cls:"Complex",
  blurb:"Retractable gear, constant-speed prop and flaps: a complex airplane. Gear warning horn, three green lights, and the gear-up landing you never want.",
  endorse:"Complex endorsement (14 CFR 61.31(e)): retractable gear, flaps and a controllable-pitch propeller. Also high performance at 235 hp.",
  model:"c182rg",engines:[{kind:"cs",hp:235,maxRPM:2400,minGov:1700,idleRPM:700,ratedMP:28.5,propD:2.08,blades:2,y:0,fm:0.45}],
  fuelGal:88,empty:1780,gross:3100,gear:"retract",gearTime:6,cdGear:0.026,cowl:true,belly:0.55,
  vs0:42,vs1:51,vr:55,vx:64,vy:88,vg:80,va:112,vfe:95,vfeFull:95,vle:140,vlo:140,vloUp:140,vno:143,vne:182,vapp:70,cruise:{alt:9500,ias:135,mp:23,rpm:2300},
  cdExtra:-0.0088,cdK:-0.0550});
T.t182=Object.assign({},c182base,{id:"t182",name:"Cessna T182T Turbo Skylane",short:"T182",step:4,cls:"Turbocharged",
  blurb:"The 182 with a turbocharger: it keeps sea-level power to the high teens, which matters over the Continental Divide. Manifold pressure limit, turbine heat, slower descents.",
  endorse:"No new endorsement, but you need high-altitude awareness: oxygen above 12,500 ft after 30 minutes and above 14,000 ft always (14 CFR 91.211).",
  model:"t182",engines:[{kind:"cs",hp:235,maxRPM:2400,minGov:1700,idleRPM:700,ratedMP:32,turbo:{critFt:17000},propD:2.01,blades:3,y:0,fm:0.47}],
  fuelGal:87,empty:2070,gross:3100,gear:"fixed",cowl:true,
  vs0:41,vs1:51,vr:50,vx:63,vy:80,vg:76,va:110,vfe:100,vno:140,vne:175,vapp:65,cruise:{alt:15500,ias:115,mp:28,rpm:2300},
  cdExtra:-0.0022,cdK:-0.0429});

const c310cg=[46,0,8.6];
T.c310={id:"c310",name:"Cessna 310",short:"C310",step:5,cls:"Multi-engine",jsb:"c310",
  blurb:"Two engines, two of everything. Vmc, the blue line, feathering a dead engine and flying on one: the multi-engine rating's core skills.",
  endorse:"Multi-engine class rating (14 CFR 61.63): training and a practical test for airplane multiengine land.",
  model:"c310",S:175*0.0929,b:36.5*0.3048,c:4.9*0.3048,I:[8884,11001,1939*3.2].map(v=>v*SLUGFT2),Imass:4200,
  surf:{eUp:14,eDn:4,aUp:18,aDn:14,rud:17},/* rudder throw calibrated so full rudder is needed near the published Vmc of 81 KIAS (310R manual, measured sea level 2026-12-05) */flapDetents:[0,15,25,45],flapMax:45,flapTime:9,fuelLbGal:6,
  engines:[{kind:"cs",hp:260,maxRPM:2625,minGov:1800,idleRPM:600,ratedMP:28.5,propD:2.13,blades:2,y:-70*IN,x:73.5*IN,z:-0.175,dir:1},
           {kind:"cs",hp:260,maxRPM:2625,minGov:1800,idleRPM:600,ratedMP:28.5,propD:2.13,blades:2,y:70*IN,x:73.5*IN,z:-0.175,dir:1}],
  gearPts:[{b:jb(c310cg,[-60.2,0,-27]),k:60000,c:6000,nose:1,name:"nose",retract:1},{b:jb(c310cg,[50.7,-70.8,-31]),k:90000,c:9000,main:1,name:"left main",retract:1},{b:jb(c310cg,[50.7,70.8,-31]),k:90000,c:9000,main:1,name:"right main",retract:1},
    {b:jb(c310cg,[221.8,0,0]),k:90000,c:9000,tail:1,name:"tail"},{b:jb(c310cg,[0,-25,-10]),k:90000,c:9000,belly:1,name:"belly"},{b:jb(c310cg,[0,25,-10]),k:90000,c:9000,belly:1,name:"belly"},
    {b:jb(c310cg,[-80,0,-6]),k:90000,c:9000,belly:1,name:"belly"},{b:jb(c310cg,[48.1,-222,18.9]),k:60000,c:6000,tip:1,name:"left wingtip"},{b:jb(c310cg,[48.1,222,18.9]),k:60000,c:6000,tip:1,name:"right wingtip"},
    {b:[1.87,-1.778,-0.175+1.0],k:60000,c:6000,prop:1,name:"left propeller"},{b:[1.87,1.778,-0.175+1.0],k:60000,c:6000,prop:1,name:"right propeller"}],
  fuelGal:102,empty:3100,gross:4830,gear:"retract",gearTime:7,cowl:true,cgRange:[0.2,0.6],aerorpX:0,clmax:[1,0.85],cdExtra:-0.0029,cdK:-0.0609,
  vs0:64,vs1:73,vr:90,vx:85,vy:105,vxse:93,vyse:107,vmc:81,vsse:92,vg:98,va:150,vfe:140,vfeFull:120,vle:140,vlo:140,vloUp:140,vno:183,vne:215,vapp:95,cruise:{alt:9500,ias:155,mp:23,rpm:2300}};

const d6cg=[211.8,0,-14.9];
T.dhc6={id:"dhc6",acrit:0.29,stallBreak:0.3,flapTrim:-0.35,/* flap to tailplane interconnect: the real airplane retrims the stabilizer as the flaps run */ 
  /* the JSBSim DHC6 dihedral and weathercock tables are not usable as given; replaced with typical light-twin values */
  override:{Clb:["aero/beta-rad",-0.09],Cnb:["aero/beta-rad",0.12],
    /* the JSBSim flap tables give 1.6 of added lift and almost no drag at full flap, so the airplane balloons. Rescaled so stall drops from about 74 to about 58 knots and full flap adds real drag */
    dCLflap:[{t1:"fcs/flap-pos-deg",x:[0,10,20,30,40],v:[0,0.36,0.58,0.73,0.82]}],CDflap:["fcs/flap-pos-norm",0.095]},name:"de Havilland Canada DHC-6 Twin Otter",short:"DHC-6",step:6,cls:"Turboprop twin",jsb:"dhc6",
  blurb:"Two Pratt & Whitney PT6A turbines, reversing props, fixed gear and big flaps: the mountain and short-field workhorse. Torque, ITT, Ng and beta range replace manifold pressure and mixture.",
  endorse:"Multi-engine rating plus a type-specific checkout; a high-performance endorsement also applies. Turbines bring their own limits: ITT, torque and Ng.",
  model:"dhc6",S:422.5*0.0929,b:65*0.3048,c:6.5*0.3048,I:[19317,35344,24679].map(v=>v*SLUGFT2),Imass:10500,
  surf:{eUp:24,eDn:20,aUp:17,aDn:17,rud:20},flapDetents:[0,10,20,37.5],flapMax:37.5,flapTime:10,fuelLbGal:6.7,
  engines:[{kind:"tp",shp:620,maxRPM:2200,minGov:1600,propD:94*IN,blades:3,y:-109.3*IN,x:69.4*IN,z:-0.305,dir:1},
           {kind:"tp",shp:620,maxRPM:2200,minGov:1600,propD:94*IN,blades:3,y:109.3*IN,x:69.4*IN,z:-0.305,dir:1}],
  gearPts:[{b:jb(d6cg,[75.5,0,-118.2]),k:120000,c:14000,nose:1,name:"nose"},{b:jb(d6cg,[245.9,-77.3,-117.5]),k:220000,c:24000,main:1,name:"left main"},{b:jb(d6cg,[245.9,77.3,-117.5]),k:220000,c:24000,main:1,name:"right main"},
    {b:[-7.3,0,-0.1],k:120000,c:12000,tail:1,name:"tail"},{b:[-0.4,-9.9,-1.9],k:90000,c:9000,tip:1,name:"left wingtip"},{b:[-0.4,9.9,-1.9],k:90000,c:9000,tip:1,name:"right wingtip"},
    {b:[1.763,-2.776,-0.305+1.19],k:90000,c:9000,prop:1,name:"left propeller"},{b:[1.763,2.776,-0.305+1.19],k:90000,c:9000,prop:1,name:"right propeller"}],
  fuelGal:378,empty:7100,gross:12500,gear:"fixed",cowl:false,cgRange:[0.2,0.6],aerorpX:0,clmax:[1.33,1.32],cdExtra:-0.006,
  vs0:56,vs1:73,vr:75,vx:87,vy:100,vxse:85,vyse:80,vmc:64,vg:95,va:132,vfe:103,vfeFull:93,vno:160,vne:166,vapp:80,cruise:{alt:10500,ias:140}};

T.order=["c172","c182","c182rg","t182","c310","dhc6"];
T.get=id=>T[id]||T.c172;
})();
