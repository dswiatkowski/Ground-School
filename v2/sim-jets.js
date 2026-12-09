/* Ground School flight simulator: business jets and a turboprop single (FJETS), their wake turbulence and a distant engine sound.
   The three models are original generic designs built in code, with no manufacturer branding, no registrations and no real paint scheme:
   jetmid (midsize business jet: twin rear fuselage engines, T-tail, 27 degree swept low wing, winglets, about 19.4 m long, 17.4 m span),
   jetlt (light jet, the same design at 0.74 scale) and tprop (single turboprop: nose engine and four blade propeller, straight low wing,
   conventional tail, about 10.3 m long, 12.2 m span). The sizes are class-typical simulator values, not any one airplane.
   Model frame (same as sim-plane.js): nose toward -Z, up +Y, right wing +X, wheels touch the ground 1.05 m below the origin
   (sim-world draws traffic at ground height plus 1.05 m).
   Use: FJETS.build(THREE,{jet:"jetmid"|"jetlt"|"tprop",accent:"#hex"}) returns {group,animate,cockpit:null}. sim-traffic.js flies them as AI
   (FTRAF), sim-world.js asks FJETS.fit() for the right mesh per traffic entry, sim-kapa-bldg.js parks them on the ramps.
   Wake turbulence: from the moment a jet rotates until it touches down, a trail of samples is kept (one every 0.5 s, 150 s). Each sample is a
   counter rotating vortex pair (Lamb-Oseen cores, circulation from the standard relation gamma = W / (rho V b'), b' = pi/4 b) spaced a bit less
   than a wingspan apart (AIM 7-4-4), sinking about 2 m/s (several hundred feet per minute, AIM 7-4-4; the rate and the 150 m floor are simulator
   values), drifting with the wind and fading over the 150 s. The player's roll rate is pushed by the difference in vertical air speed across the
   wing, and the airplane is dropped or lifted by the mean. The circulation is multiplied by 2.5 so a light airplane feels it (simulator value).
   An encounter writes a serious note into the debrief (the AIM 7-4-6 advice: stay at or above the larger airplane's flight path and land beyond
   its touchdown point; after a takeoff ahead of you wait).
   Sound: FJETS.update gives FAUDIO.jet the loudness of the nearest jet (distance, thrust) when FAUDIO is running. */
(function(){
"use strict";
const J={};window.FJETS=J;
const FT=0.3048,NM=1852,D2R=Math.PI/180;
/* simulator performance values for the AI (speeds in m/s, rates in m/s) and wake inputs */
J.kinds={
  jetmid:{label:"business jet",full:"midsize business jet",span:17.4,len:19.4,mass:8500,vref:63,vr:68,vclimb:80,vsClimb:14,vsGA:12,acc:2.4,dec:2.4,exit:60,taxi:8,eng:2,spl:1},
  jetlt:{label:"light jet",full:"light jet",span:12.9,len:14.4,mass:5000,vref:56,vr:60,vclimb:74,vsClimb:13,vsGA:11,acc:2.6,dec:2.3,exit:55,taxi:8,eng:2,spl:0.74},
  tprop:{label:"turboprop",full:"single turboprop",span:12.2,len:10.3,mass:3300,vref:45,vr:40,vclimb:58,vsClimb:9,vsGA:8,acc:2.2,dec:2.1,exit:44,taxi:7,eng:1,spl:1}};
J.isJet=k=>k==="jetmid"||k==="jetlt";
/* original, invented call signs (not real operators): spoken form, short form and the type word Tower uses */
J.names=[
  {kind:"jetmid",full:"Lantern Four One",short:"Lantern Four One",accent:"#1f5d8a"},
  {kind:"jetlt",full:"Granite Seven Two",short:"Granite Seven Two",accent:"#7a1f24"},
  {kind:"jetmid",full:"Cobalt One Five",short:"Cobalt One Five",accent:"#2f6b3a"},
  {kind:"tprop",full:"Mesa Three Niner",short:"Mesa Three Niner",accent:"#c9831c"},
  {kind:"jetlt",full:"Summit Eight Four",short:"Summit Eight Four",accent:"#4a3a8a"}];
let T=null;
const mats={};
function M(T3,c,o){const k=c+(o?JSON.stringify(o):"");return mats[k]||(mats[k]=new T3.MeshLambertMaterial(Object.assign({color:c,side:T3.DoubleSide},o||{})));}
/* a tapered, swept wing panel (right side, +X). root chord at x0, tip at x0+half. Triangles only, flat shaded. */
function panel(T3,half,cr,ct,sweepDeg,thR,thT,dih){const sw=Math.tan(sweepDeg*D2R)*half,dy=Math.tan((dih||0)*D2R)*half;
  const v=[[0,thR/2,0],[0,thR/2,cr],[0,-thR/2,0],[0,-thR/2,cr],[half,dy+thT/2,sw],[half,dy+thT/2,sw+ct],[half,dy-thT/2,sw],[half,dy-thT/2,sw+ct]];
  const f=[[0,4,1],[1,4,5],[2,3,6],[3,7,6],[0,2,4],[2,6,4],[1,5,3],[3,5,7],[0,1,2],[1,3,2],[4,6,5],[5,6,7]];
  const p=[];f.forEach(t=>t.forEach(i=>p.push(v[i][0],v[i][1],v[i][2])));
  const g=new T3.BufferGeometry();g.setAttribute("position",new T3.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;}
function mirrorX(T3,g){const c=g.clone();const a=c.attributes.position;for(let i=0;i<a.count;i++)a.setX(i,-a.getX(i));
  /* flip winding */const n=a.count;for(let i=0;i<n;i+=3){const x=a.getX(i+1),y=a.getY(i+1),z=a.getZ(i+1);a.setXYZ(i+1,a.getX(i+2),a.getY(i+2),a.getZ(i+2));a.setXYZ(i+2,x,y,z);}c.computeVertexNormals();return c;}
function lathe(T3,prof,L,seg,phi0,phiLen,dr){/* prof: [s,r] from the nose; axis along Z (nose toward -Z) */
  const pts=prof.map(q=>new T3.Vector2(q[1]+(dr||0),L/2-q[0]));const g=new T3.LatheGeometry(pts,seg||22,phi0==null?0:phi0,phiLen==null?Math.PI*2:phiLen);g.rotateX(-Math.PI/2);return g;}
const radAt=(prof,s)=>{for(let i=1;i<prof.length;i++){if(s<=prof[i][0]){const a=prof[i-1],b=prof[i],t=(s-a[0])/Math.max(1e-6,b[0]-a[0]);return a[1]+(b[1]-a[1])*t;}}return prof[prof.length-1][1];};
function add(grp,geo,mat,x,y,z,rx,ry,rz){const m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);grp.add(m);return m;}
const cache={};
function geo(key,mk){return cache[key]||(cache[key]=mk());}
/* ---------- the business jet (mid size; the light jet scales it) ---------- */
function buildJet(T3,opt,light){T=T3;const root=new T3.Group(),G=new T3.Group();root.add(G);
  const WH=0xf1f1ec,GR=0xb7bcc2,DK=0x23272b,AC=new T3.Color(opt.accent||"#1f5d8a").getHex();
  const L=19.4,Z0=-9.0,Y0=0.7;/* nose at z=-9, fuselage axis 0.7 m above the origin */
  const prof=[[0,0.02],[0.25,0.30],[0.7,0.60],[1.4,0.84],[2.4,1.00],[3.6,1.08],[5,1.10],[12.2,1.10],[14,0.98],[15.8,0.74],[17.6,0.46],[18.8,0.28],[19.4,0.16]];
  add(G,geo("jf",()=>lathe(T3,prof,L,24)),M(T3,WH),0,Y0,Z0+L/2);
  /* gray belly, and the cheat line in the accent color along both sides (partial revolutions slightly proud of the skin) */
  add(G,geo("jb",()=>lathe(T3,prof.filter(q=>q[0]>=1.6&&q[0]<=17.6),L,24,Math.PI*0.62,Math.PI*0.76,0.012)),M(T3,GR),0,Y0,Z0+L/2);
  [[70,9],[-79,9]].forEach((a,i)=>add(G,geo("jc"+i,()=>{const pp=[];for(let s=1.3;s<=17.9;s+=0.8)pp.push([s,radAt(prof,s)]);return lathe(T3,pp,L,3,a[0]*D2R,a[1]*D2R,0.016);}),M(T3,AC),0,Y0,Z0+L/2));
  /* windshield and cabin windows */
  add(G,geo("jw",()=>new T3.BoxGeometry(0.95,0.26,0.9)),M(T3,DK),0,Y0+0.76,Z0+2.55,0.38,0,0);
  for(let i=0;i<6;i++)[-1,1].forEach(sd=>add(G,geo("jwin",()=>new T3.BoxGeometry(0.05,0.30,0.21)),M(T3,DK),sd*1.062,Y0+0.28,Z0+5.2+i*1.05));
  /* wing: low, swept 27 degrees, 2 degrees dihedral; winglets */
  const wr=geo("jwR",()=>panel(T3,7.7,3.0,1.15,27,0.40,0.13,2)),wl=geo("jwL",()=>mirrorX(T3,wr));
  add(G,wr,M(T3,WH),1.0,Y0-0.55,Z0+8.4);add(G,wl,M(T3,WH),-1.0,Y0-0.55,Z0+8.4);
  const tipY=Y0-0.55+Math.tan(2*D2R)*7.7,tipZ=Z0+8.4+Math.tan(27*D2R)*7.7;
  [-1,1].forEach(sd=>{const g=geo("jwg",()=>{const q=panel(T3,0.95,0.78,0.38,38,0.07,0.04,0);q.rotateZ(Math.PI/2);return q;});const m=add(G,g,M(T3,AC),sd*8.7,tipY+0.02,tipZ+0.15);m.rotation.z=sd*-0.15;if(sd<0)m.scale.x=1;});
  /* T-tail: swept fin on the tail cone with the stabilizer on top */
  const fin=geo("jfin",()=>{const q=panel(T3,3.3,3.0,1.25,40,0.22,0.1,0);q.rotateZ(Math.PI/2);return q;});add(G,fin,M(T3,AC),0,Y0+0.38,Z0+16.0);
  const stR=geo("jstR",()=>panel(T3,3.0,1.8,0.95,29,0.16,0.08,0)),stL=geo("jstL",()=>mirrorX(T3,stR));
  const sy=Y0+0.38+3.18,sz=Z0+16.0+Math.tan(40*D2R)*3.18+0.55;add(G,stR,M(T3,WH),0.05,sy,sz);add(G,stL,M(T3,WH),-0.05,sy,sz);
  /* rear fuselage engines on short pylons: nacelle, dark inlet, dark exhaust */
  [-1,1].forEach(sd=>{const ex=sd*1.42,ey=Y0+0.34,ez=Z0+14.9;
    add(G,geo("jnac",()=>{const q=new T3.CylinderGeometry(0.40,0.46,3.0,16);q.rotateX(Math.PI/2);return q;}),M(T3,WH),ex,ey,ez);
    add(G,geo("jnos",()=>{const q=new T3.CylinderGeometry(0.46,0.46,0.5,16,1,false);q.rotateX(Math.PI/2);return q;}),M(T3,GR),ex,ey,ez-1.5);
    add(G,geo("jinl",()=>new T3.CircleGeometry(0.38,16)),M(T3,DK),ex,ey,ez-1.78,0,Math.PI,0);
    add(G,geo("jexh",()=>{const q=new T3.CylinderGeometry(0.17,0.32,0.6,12);q.rotateX(Math.PI/2);return q;}),M(T3,DK),ex,ey,ez+1.75);
    add(G,geo("jpyl",()=>new T3.BoxGeometry(0.55,0.12,1.9)),M(T3,WH),sd*1.1,ey-0.05,ez+0.1);});
  /* landing gear: nose and two mains, wheels touch 1.05 m below the origin */
  const wheel=geo("jtire",()=>{const q=new T3.CylinderGeometry(0.36,0.36,0.26,14);q.rotateZ(Math.PI/2);return q;});
  const strut=geo("jstrut",()=>new T3.CylinderGeometry(0.06,0.06,1,6));
  [-1,1].forEach(sd=>{add(G,wheel,M(T3,0x1c1d1f),sd*1.35,-0.68,Z0+9.2);const s=add(G,strut,M(T3,0x8d9298),sd*1.35,-0.05,Z0+9.2);s.scale.y=1.0;add(G,wheel,M(T3,0x1c1d1f),sd*1.35,-0.68,Z0+9.2);});
  add(G,geo("jnt",()=>{const q=new T3.CylinderGeometry(0.28,0.28,0.2,12);q.rotateZ(Math.PI/2);return q;}),M(T3,0x1c1d1f),0,-0.77,Z0+3.6);add(G,strut,M(T3,0x8d9298),0,-0.12,Z0+3.6).scale.y=0.9;
  /* navigation lights and strobes (basic material: not baked into parked airplanes) */
  const nav=[],bm=c=>new T3.MeshBasicMaterial({color:c}),sph=geo("jlight",()=>new T3.SphereGeometry(0.11,6,5));
  const lw=[add(G,sph,bm(0xff2a1a),-8.7,tipY+0.6,tipZ+0.5),add(G,sph,bm(0x22ff55),8.7,tipY+0.6,tipZ+0.5)];const tl=add(G,sph,bm(0xffffff),0,Y0+0.38+3.4,Z0+19.0);
  const st=[add(G,sph,bm(0xffffff),-8.7,tipY+0.6,tipZ+0.9),add(G,sph,bm(0xffffff),8.7,tipY+0.6,tipZ+0.9),tl];st.forEach(m=>m.scale.setScalar(1.4));
  if(light){G.scale.setScalar(0.74);G.position.y=-1.05+1.05*0.74;}
  root.userData.model=null;
  return {group:root,cockpit:null,animate(sim,dt){const t=(typeof performance!=="undefined"?performance.now():0)/1000,ph=(t*0.83)%1;st[0].visible=ph<0.07||(ph>0.14&&ph<0.21);st[1].visible=ph>0.5&&(ph<0.57||(ph>0.64&&ph<0.71));st[2].visible=ph<0.07||(ph>0.5&&ph<0.57);}};}
/* ---------- the single turboprop ---------- */
function buildTP(T3,opt){T=T3;const root=new T3.Group(),G=new T3.Group();root.add(G);
  const WH=0xf3f2ee,GR=0xb3b8bd,DK=0x23272b,AC=new T3.Color(opt.accent||"#c9831c").getHex();
  const L=10.3,Z0=-4.6,Y0=0.55;
  const prof=[[0,0.30],[0.25,0.50],[0.9,0.56],[1.8,0.60],[2.2,0.74],[3.4,0.80],[6.2,0.78],[7.6,0.62],[9,0.36],[10.0,0.20],[10.3,0.14]];
  add(G,geo("tf",()=>lathe(T3,prof,L,20)),M(T3,WH),0,Y0,Z0+L/2);
  add(G,geo("tcheat",()=>{const pp=[];for(let s=1.0;s<=9.4;s+=0.6)pp.push([s,radAt(prof,s)]);return lathe(T3,pp,L,3,70*D2R,9*D2R,0.014);}),M(T3,AC),0,Y0,Z0+L/2);
  add(G,geo("tcheat2",()=>{const pp=[];for(let s=1.0;s<=9.4;s+=0.6)pp.push([s,radAt(prof,s)]);return lathe(T3,pp,L,3,-79*D2R,9*D2R,0.014);}),M(T3,AC),0,Y0,Z0+L/2);
  add(G,geo("tw",()=>new T3.BoxGeometry(0.9,0.22,0.8)),M(T3,DK),0,Y0+0.62,Z0+2.45,0.3,0,0);
  for(let i=0;i<4;i++)[-1,1].forEach(sd=>add(G,geo("twin",()=>new T3.BoxGeometry(0.05,0.28,0.26)),M(T3,DK),sd*0.79,Y0+0.26,Z0+3.0+i*0.85));
  const wr=geo("twR",()=>panel(T3,5.5,2.0,1.1,3,0.30,0.14,3)),wl=geo("twL",()=>mirrorX(T3,wr));
  add(G,wr,M(T3,WH),0.7,Y0-0.38,Z0+3.6);add(G,wl,M(T3,WH),-0.7,Y0-0.38,Z0+3.6);
  const fin=geo("tfin",()=>{const q=panel(T3,2.2,1.9,1.0,32,0.16,0.08,0);q.rotateZ(Math.PI/2);return q;});add(G,fin,M(T3,AC),0,Y0+0.3,Z0+8.1);
  const stR=geo("tstR",()=>panel(T3,1.9,1.2,0.7,12,0.12,0.07,0)),stL=geo("tstL",()=>mirrorX(T3,stR));add(G,stR,M(T3,WH),0.1,Y0+0.1,Z0+8.6);add(G,stL,M(T3,WH),-0.1,Y0+0.1,Z0+8.6);
  /* nose engine: cowl, exhaust stubs, spinner, four blades */
  add(G,geo("tcowl",()=>{const q=new T3.CylinderGeometry(0.50,0.56,1.1,16);q.rotateX(Math.PI/2);return q;}),M(T3,GR),0,Y0,Z0+0.4);
  [-1,1].forEach(sd=>add(G,geo("tstub",()=>{const q=new T3.CylinderGeometry(0.08,0.1,0.5,8);q.rotateZ(Math.PI/2);return q;}),M(T3,0x4a4d50),sd*0.6,Y0-0.02,Z0+0.9));
  add(G,geo("tspin",()=>{const q=new T3.ConeGeometry(0.30,0.6,14);q.rotateX(-Math.PI/2);return q;}),M(T3,AC),0,Y0,Z0-0.45);
  const prop=new T3.Group();prop.position.set(0,Y0,Z0-0.25);G.add(prop);
  for(let i=0;i<4;i++){const b=new T3.Mesh(geo("tbl",()=>new T3.BoxGeometry(0.17,1.0,0.03)),M(T3,0x1d1e20));b.position.y=0.75;const a=new T3.Group();a.rotation.z=i*Math.PI/2+0.4;a.add(b);prop.add(a);}
  /* fixed looking gear */
  const wheel=geo("tt",()=>{const q=new T3.CylinderGeometry(0.30,0.30,0.18,12);q.rotateZ(Math.PI/2);return q;}),strut=geo("jstrut",()=>new T3.CylinderGeometry(0.06,0.06,1,6));
  [-1,1].forEach(sd=>{add(G,wheel,M(T3,0x1c1d1f),sd*1.1,-0.75,Z0+3.7);add(G,strut,M(T3,0x8d9298),sd*1.05,-0.25,Z0+3.7).scale.y=0.9;});
  add(G,wheel,M(T3,0x1c1d1f),0,-0.75,Z0+0.9);add(G,strut,M(T3,0x8d9298),0,-0.2,Z0+0.9).scale.y=0.9;
  const bm=c=>new T3.MeshBasicMaterial({color:c}),sph=geo("jlight",()=>new T3.SphereGeometry(0.11,6,5));
  add(G,sph,bm(0xff2a1a),-6.1,Y0-0.38+0.3,Z0+3.9);add(G,sph,bm(0x22ff55),6.1,Y0-0.38+0.3,Z0+3.9);const sl=add(G,sph,bm(0xffffff),0,Y0+2.6,Z0+9.4);sl.scale.setScalar(1.4);
  return {group:root,cockpit:null,animate(sim,dt){const t=(typeof performance!=="undefined"?performance.now():0)/1000;prop.rotation.z=t*38;sl.visible=((t*0.83)%1)<0.08;}};}
J.build=function(T3,opt){opt=opt||{};const k=opt.jet||"jetmid";if(k==="tprop")return buildTP(T3,opt);return buildJet(T3,opt,k==="jetlt");};
/* sim-world.js: keep traffic mesh i matched to the model of traffic entry t (t.model is undefined for the ordinary 172) */
J.fit=function(arr,i,t,scene,mk,T3){let m=arr[i];if(!t)return m;const want=t.model||"";if((m.userData.fjModel||"")===want)return m;
  scene.remove(m);let n;if(want&&T3){const o=J.build(T3,{jet:want,accent:t.accent});n=o.group;n.userData.p=o;scene.add(n);}else n=mk();n.userData.fjModel=want;arr[i]=n;return n;};
/* ---------- wake turbulence ---------- */
const TR=new Map(),STEP=0.5,LIFE=150,SINK=2.0,SINKMAX=150,GAIN=2.5;
let wclk=0,wacc=0,hitT=-99,hitN=0;J.stats={samples:0,encounters:0,maxRoll:0,minCore:1e9};J.events=[];
J.trails=()=>TR;
J.reset=function(){TR.clear();wclk=0;wacc=0;hitT=-99;J.events.length=0;J.stats.encounters=0;J.stats.maxRoll=0;J.stats.minCore=1e9;J.last=null;};
/* a vortex core's world position for sample s at the given sample time, and the drift of the pair with the wind */
function coreAt(s,age,sd,wx,wz){const x=s.x-s.nz*0.39*s.span*sd+wx*age,z=s.z+s.nx*0.39*s.span*sd+wz*age;let y=s.y-Math.min(SINKMAX,SINK*age);
  /* the vortices stop sinking about 6 m above the ground (they spread out there, simulator choice) */const W=window.FWORLD;if(W&&W.ground){const g=W.ground(x,z).h+6;if(y<g)y=g;}return [x,y,z];}
/* feed from the AI: list of jets, the wind vector, the clock; sim is the player's sim object */
J.update=function(dt,jets,wx,wz,sim,note){wclk+=dt;
  jets.forEach(a=>{const k=J.kinds[a.model];if(!k)return;let tr=TR.get(a);if(!tr){tr={a,s:[],t:-9};TR.set(a,tr);}
    const gen=!a.hidden&&a.agl>1.5&&a.spd>30&&a.leg!=="roll"&&a.leg!=="taxi";
    if(gen&&wclk-tr.t>=STEP){tr.t=wclk;const hd=a.hdg,nx=Math.sin(hd),nz=-Math.cos(hd);tr.s.push({x:a.x,y:a.y,z:a.z,nx,nz,t:wclk,span:k.span,g:k.mass*9.81/Math.max(40,a.spd)/(k.span*Math.PI/4),breaker:0});J.stats.samples++;}
    else if(!gen&&tr.s.length&&tr.s[tr.s.length-1].breaker===0&&wclk-tr.t>=STEP){tr.s[tr.s.length-1].breaker=1;}
    while(tr.s.length&&wclk-tr.s[0].t>LIFE)tr.s.shift();});
  for(const [a,tr] of TR)if(!jets.includes(a)&&!tr.s.length)TR.delete(a);
  wacc+=dt;if(wacc<1/15)return;const h=wacc;wacc=0;
  if(!sim||sim.crashed||!sim.pos)return;const px=sim.pos[0],py=sim.pos[1],pz=sim.pos[2];
  /* player axes: heading from the forward vector, wing half span 5.5 m */
  const fwd=sim.out&&sim.out.hdgT!=null?sim.out.hdgT*D2R:0,fx=Math.sin(fwd),fz=-Math.cos(fwd),rx=-fz,rz=fx;
  let roll=0,vz=0,best=1e9,bestTr=null;
  for(const [a,tr] of TR){const S=tr.s;for(let i=0;i+1<S.length;i++){const s0=S[i],s1=S[i+1];if(s0.breaker)continue;const age0=wclk-s0.t;if(age0<2.5)continue;
      const age1=wclk-s1.t;const mx=(s0.x+s1.x)/2+wx*age0,mz=(s0.z+s1.z)/2+wz*age0;if(Math.abs(mx-px)>70||Math.abs(mz-pz)>70)continue;
      /* nearest point along the segment, by projection in plan */
      const dx=s1.x-s0.x,dz=s1.z-s0.z,L2=dx*dx+dz*dz||1;
      for(let u=0;u<=1.0001;u+=0.5){const age=age0+(age1-age0)*u,fade=Math.max(0,1-age/LIFE)*Math.min(1,(age-2)/6);if(fade<=0)continue;
        const bx=s0.x+dx*u,bz=s0.z+dz*u,by=s0.y+(s1.y-s0.y)*u,span=s0.span,g=s0.g*GAIN*fade;
        const sm={x:bx,y:by,z:bz,nx:s0.nx,nz:s0.nz,span};const cL=coreAt(sm,age,-1,wx,wz),cR=coreAt(sm,age,1,wx,wz);
        const w=(qx,qy,qz)=>{/* vertical induced speed at a point from the two cores (opposite circulation); Lamb-Oseen with a 2 m core */
          let sum=0;[[cL,-1],[cR,1]].forEach(([c,sg])=>{const ddx=qx-c[0],ddz=qz-c[2],ddy=qy-c[1];
            /* the core axis is the jet track: work in the plane normal to it */
            const lx=ddx*(-s0.nz)+ddz*s0.nx,ly=ddy,r2=lx*lx+ly*ly,rc2=4.0;sum+=sg*g/(2*Math.PI)*(lx/(r2+rc2))*(1-Math.exp(-r2/rc2));});return sum;};
        const wl=w(px-rx*5.5,py,pz-rz*5.5),wr=w(px+rx*5.5,py,pz+rz*5.5),wc=w(px,py,pz);
        const dc=Math.min(Math.hypot(px-cL[0],py-cL[1],pz-cL[2]),Math.hypot(px-cR[0],py-cR[1],pz-cR[2]));
        if(dc<best){best=dc;bestTr=tr;}
        roll+=(wr-wl)/11;vz+=wc;}}}
  if(best<J.stats.minCore)J.stats.minCore=best;
  if(Math.abs(roll)>1e-4||Math.abs(vz)>1e-3){roll=Math.max(-3.5,Math.min(3.5,roll));
    /* roll acceleration (rad/s2) gain: calibrated so a pass within about 15 m of a core rolls a 172 past 30 degrees if not corrected */
    sim.w[0]+=roll*1.6*h;if(sim.vel&&!sim.wow)sim.vel[1]+=Math.max(-6,Math.min(6,vz))*0.2*h;
    const rate=Math.abs(sim.w[0])/D2R;if(rate>J.stats.maxRoll)J.stats.maxRoll=rate;
    if(Math.abs(roll)>0.12&&best<45&&wclk-hitT>25){hitT=wclk;hitN++;J.stats.encounters++;const a=bestTr&&bestTr.a;const who=a?(J.kinds[a.model].label+" ("+a.full+")"):"a jet";
      const msg="Wake turbulence: you flew through the wake of the "+who+" and the airplane rolled. Vortices sink several hundred feet per minute behind the jet and stay for a couple of minutes. Stay at or above its flight path, land beyond its touchdown point and, after a jet departs, wait before you take off (AIM 7-4-6).";
      J.events.push({t:wclk,who:a&&a.full,core:best});J.last={t:wclk,msg};if(note)note(msg);}}};
/* time since the last jet rotation (s), for the Tower's wake hold: 120 s (a simulator value; AIM 7-4-9 gives two minutes behind heavy aircraft) */
J.depT=-1e9;J.depWho=null;J.clk=()=>wclk;
J.wakeHold=function(){const r=120-(wclk-J.depT);return r>0?Math.ceil(r):0;};
J.noteDeparture=function(a){J.depT=wclk;J.depWho=a;};
/* ---------- sound ---------- */
J.sound=function(jets,cam){if(!window.FAUDIO||!FAUDIO.jet)return;let lv=0,sp=0;const q=cam;if(!q)return;
  jets.forEach(a=>{if(a.hidden||a.leg==="ramp"||!a.model||!J.isJet(a.model))return;const d=Math.hypot(a.x-q[0],a.y-q[1],a.z-q[2]);if(d>9000)return;
    const thr=a.agl>3?(a.leg==="upwind"?1:0.55):a.leg==="roll"?(a.mode==="to"?1:0.4):0.12;const l=thr/(1+Math.pow(d/700,2));if(l>lv){lv=l;sp=a.spd;}});
  FAUDIO.jet(Math.min(1,lv),sp);};
})();
