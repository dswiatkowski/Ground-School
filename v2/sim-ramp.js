/* Centennial (KAPA) ramp life: moving ground vehicles and night floodlights (FRAMP).
   Attached by sim-kapa-bldg.js (FBLDG.build calls FRAMP.attach), so it lives and dies with the detailed field.
   Data: terrain/airports/kapa-ramp.json (service roads highway=service near the aprons and the OSM man_made=mast tower:type=lighting nodes, from the
   raw OpenStreetMap extract, ODbL; built by a one-off script), the OSM aprons and hangar footprints that sim-kapa-bldg.js already holds, and the
   hangar door flood lights it places.
   Vehicles (simple merged shapes, one draw call each): fuel trucks, a tug and airport operations pickups. They drive OSM service roads and loops
   along the inside edge of the aprons (inset 14 m, kept 17 m off taxiway centerlines, off buildings, off parked airplanes and out of the runway
   zones), dwell for a while at times, carry a flashing amber beacon, and at night headlights with a light pool ahead. They stop for any taxiing
   airplane (AI or the player) within 45 m, and the AI airplanes stop for them (FTRAF.taxiBlocked asks FRAMP.hit). Speeds 3.5 to 8 m/s are simulator values.
   Floodlights at night: a pole and a glowing head at each OSM lighting mast (the OSM mast has no height tag, 15 m is a simulator value) and a soft
   additive light pool on the ground (24 m radius); smaller pools in front of each hangar door flood (High only). One draw call for the pools, one
   for the poles, one for the glow points.
   Quality (R.q.fx): High everything (6 vehicles, headlight pools, hangar door pools); Medium 3 vehicles and the pole pools; Low nothing (as before).
   Rebuilds when the quality level changes. API: FRAMP.stats, FRAMP.vehicles(), FRAMP.hit(testFn), FRAMP.state(). */
(function(){
"use strict";
const R={};window.FRAMP=R;
const BASE="terrain/airports/";
R.stats={};let data=null,loading=false,S=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
function load(){if(data!==null||loading)return;loading=true;fetch(BASE+"kapa-ramp.json").then(r=>r.ok?r.json():false).then(d=>{data=d||false;loading=false;}).catch(()=>{data=false;loading=false;});}
load();
/* small geometry helpers */
function inPoly(P,x,z){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function segD(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;let t=L?((x-a[0])*dx+(z-a[1])*dz)/L:0;t=clamp(t,0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
function edgeD(P,x,z){let d=1e9;for(let i=0;i<P.length;i++)d=Math.min(d,segD(x,z,P[i],P[(i+1)%P.length]));return d;}
function area(P){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;}
function perim(P){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return s;}
function inset(P,d){const A=area(P),sg=A>0?1:-1,n=P.length,out=[];
  for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n];let e1=[b[0]-a[0],b[1]-a[1]],e2=[c[0]-b[0],c[1]-b[1]];const l1=Math.hypot(...e1)||1,l2=Math.hypot(...e2)||1;e1=[e1[0]/l1,e1[1]/l1];e2=[e2[0]/l2,e2[1]/l2];
    /* inward normals: for a polygon with positive signed area in (x,z), the interior is on the left of the edge, normal (-dz,dx) */
    const n1=[-e1[1]*sg,e1[0]*sg],n2=[-e2[1]*sg,e2[0]*sg];let bx=n1[0]+n2[0],bz=n1[1]+n2[1];const bl=Math.hypot(bx,bz)||1;bx/=bl;bz/=bl;const k=d/Math.max(0.5,(bx*n1[0]+bz*n1[1]));out.push([b[0]+bx*Math.min(k,d*2.5),b[1]+bz*Math.min(k,d*2.5)]);}
  return out;}
function resample(P,closed,step){const out=[];const m=closed?P.length:P.length-1;for(let i=0;i<m;i++){const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.ceil(L/step));for(let j=0;j<k;j++)out.push([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k]);}
  if(!closed)out.push(P[P.length-1].slice());return out;}
/* ---------- the attach point ---------- */
R.attach=function(ap,f,o,ctx){if(ap.id!=="KAPA")return;const T=ctx.T,W=ctx.W;const grp=new T.Group();o.group.add(grp);
  S={ap,f,o,T,W,grp,level:-9,want:-9,wantT:0,night:false,veh:[],last:null,t:0,clk:0,built:null,pools:[],ready:false};
  const prevNight=o.onNight;o.onNight=on=>{if(prevNight)prevNight(on);S.night=on;applyNight();};
  const prevDisp=o.dispose;o.dispose=()=>{if(prevDisp)prevDisp();teardown();o.group.remove(grp);S=null;};
  o.anim.push(t=>tick(t));};
function teardown(){if(!S)return;const g=S.grp;while(g.children.length){const c=g.children.pop();c.traverse(k=>{if(k.geometry)k.geometry.dispose();if(k.material&&k.material.map&&k.material.userData.own)k.material.map.dispose();});}S.veh=[];S.built=null;}
const lvl=()=>{const r=S&&S.W&&S.W.R;return r&&r.q?r.q.fx:1;};
function applyNight(){if(!S)return;S.grp.traverse(k=>{if(k.userData&&k.userData.night)k.visible=S.night;});}
/* ground decals are pulled toward the camera in eye space so they win over the terrain under them (polygonOffset does nothing with the logarithmic
   depth buffer; the same trick as sim-kapa-field.js) */
function lift(m){m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace("#include <project_vertex>","#include <project_vertex>\n{float kd=length(mvPosition.xyz);float kb=0.12+kd*0.0016;mvPosition.xyz*=max(0.0,1.0-kb/max(kd,0.01));gl_Position=projectionMatrix*mvPosition;}");};m.customProgramCacheKey=()=>"framp-lift";return m;}
const gdraw=(W,x,z)=>(window.FKFIELD&&FKFIELD.g0)?FKFIELD.g0(x,z):W.ground(x,z).h;
/* ---------- textures ---------- */
let poolTex=null,dotTex=null,beamTex=null;
function cnv(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);return c;}
function textures(T){if(poolTex)return;
  poolTex=new T.CanvasTexture(cnv(128,128,(g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);r.addColorStop(0,"rgba(255,255,255,1)");r.addColorStop(0.35,"rgba(255,255,255,0.55)");r.addColorStop(0.7,"rgba(255,255,255,0.16)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,w,h);}));
  dotTex=new T.CanvasTexture(cnv(32,32,(g,w,h)=>{const r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,"rgba(255,255,255,1)");r.addColorStop(0.3,"rgba(255,255,255,0.7)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,32,32);}));
  beamTex=new T.CanvasTexture(cnv(64,128,(g,w,h)=>{const r=g.createRadialGradient(w/2,h*0.12,2,w/2,h*0.12,h*0.9);r.addColorStop(0,"rgba(255,255,255,0.95)");r.addColorStop(0.4,"rgba(255,255,255,0.35)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,w,h);}));}
/* ---------- merged geometry builder (positions, normals, colors) ---------- */
function Merge(T){this.T=T;this.p=[];this.n=[];this.c=[];}
Merge.prototype.add=function(g,x,y,z,ry,color){const T=this.T;const col=new T.Color(color);let q=g.index?g.toNonIndexed():g.clone();if(ry){q.rotateY(ry);}q.translate(x,y,z);if(!q.attributes.normal)q.computeVertexNormals();
  const pa=q.attributes.position,na=q.attributes.normal;for(let i=0;i<pa.count;i++){this.p.push(pa.getX(i),pa.getY(i),pa.getZ(i));this.n.push(na.getX(i),na.getY(i),na.getZ(i));this.c.push(col.r,col.g,col.b);}q.dispose();};
Merge.prototype.geo=function(){const T=this.T,g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));g.setAttribute("normal",new T.Float32BufferAttribute(this.n,3));g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));return g;};
/* ---------- vehicles (nose toward -Z) ---------- */
const VT={
  fuel:{name:"fuel truck",vmax:5.2,len:8.4,build(T,m){const B=(w,h,l)=>new T.BoxGeometry(w,h,l),C=(r,l,s)=>{const g=new T.CylinderGeometry(r,r,l,s||14);g.rotateX(Math.PI/2);return g;},W=(r,w)=>{const g=new T.CylinderGeometry(r,r,w,10);g.rotateZ(Math.PI/2);return g;};
    m.add(B(2.4,0.5,7.8),0,0.75,0.3,0,0x3a3d40);m.add(B(2.35,1.9,2.3),0,1.75,-3.1,0,0xe7e7e2);m.add(B(2.1,0.7,0.1),0,2.2,-4.27,0,0x23272b);
    m.add(C(1.08,5.0,18),0,2.15,1.2,0,0xeeeeea);m.add(C(1.1,0.5,18),0,2.15,3.2,0,0xc23b2a);m.add(C(1.1,0.5,18),0,2.15,-0.9,0,0xc23b2a);m.add(B(0.9,0.12,0.9),0,3.3,1.2,0,0x6d7378);
    [[-3.3],[ -0.6],[2.4],[3.6]].forEach(z=>[-1,1].forEach(sd=>m.add(W(0.55,0.4),sd*1.15,0.55,z[0]+0.0,0,0x1d1e20)));m.beacon=[0,3.35,-3.3];m.head=[[-0.8,0.95,-4.3],[0.8,0.95,-4.3]];}},
  pickup:{name:"airport operations pickup",vmax:8,len:5.6,build(T,m){const B=(w,h,l)=>new T.BoxGeometry(w,h,l),W=(r,w)=>{const g=new T.CylinderGeometry(r,r,w,10);g.rotateZ(Math.PI/2);return g;};
    m.add(B(2.0,0.8,5.4),0,0.85,0,0,0xf1f1ee);m.add(B(1.95,0.85,2.1),0,1.62,-0.9,0,0xf1f1ee);m.add(B(1.97,0.45,1.9),0,1.7,-0.9,0,0x23272b);m.add(B(2.0,0.25,5.4),0,0.78,0,0,0xe0b020);
    [-1.7,1.6].forEach(z=>[-1,1].forEach(sd=>m.add(W(0.42,0.3),sd*0.95,0.42,z,0,0x1d1e20)));m.add(B(1.0,0.1,0.28),0,2.2,-0.9,0,0x3a3d40);m.beacon=[0,2.35,-0.9];m.head=[[-0.7,0.95,-2.72],[0.7,0.95,-2.72]];}},
  tug:{name:"tug",vmax:3.6,len:3.8,build(T,m){const B=(w,h,l)=>new T.BoxGeometry(w,h,l),W=(r,w)=>{const g=new T.CylinderGeometry(r,r,w,10);g.rotateZ(Math.PI/2);return g;};
    m.add(B(1.9,0.75,3.4),0,0.7,0,0,0x9a2a24);m.add(B(1.6,0.95,1.4),0,1.5,-0.45,0,0xb8352c);m.add(B(1.62,0.45,1.2),0,1.62,-0.45,0,0x23272b);m.add(B(1.7,0.2,1.2),0,0.4,1.7,0,0x3a3d40);
    [-1.1,1.1].forEach(z=>[-1,1].forEach(sd=>m.add(W(0.38,0.3),sd*0.85,0.38,z,0,0x1d1e20)));m.beacon=[0,2.15,-0.45];m.head=[[-0.6,0.9,-1.72],[0.6,0.9,-1.72]];}}};
function makeVeh(kind,route,hi){const T=S.T,m=new Merge(T);VT[kind].build(T,m);const g=m.geo(),mesh=new T.Mesh(g,vehMat(T));mesh.frustumCulled=false;mesh.userData.kind=kind;S.grp.add(mesh);
  const v={kind,mesh,route,s:Math.random()*route.total,dir:1,spd:0,vmax:VT[kind].vmax*(0.9+0.2*Math.random()),x:0,z:0,hdg:0,dwell:0,nextDwell:8+Math.random()*30,beacon:m.beacon,head:m.head,len:VT[kind].len,stopped:false,blockT:0,ph:Math.random()*6};
  place(v);return v;}
let vMat=null;function vehMat(T){return vMat||(vMat=new T.MeshLambertMaterial({vertexColors:true}));}
function routeAt(r,s){const c=r.cum;let lo=0,hi=c.length-1;while(lo<hi-1){const mid=(lo+hi)>>1;if(c[mid]<=s)lo=mid;else hi=mid;}const f=c[lo+1]>c[lo]?(s-c[lo])/(c[lo+1]-c[lo]):0;const a=r.pts[lo],b=r.pts[(lo+1)%r.pts.length];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];}
function place(v){const r=v.route,p=routeAt(r,v.s),q=routeAt(r,r.closed?(v.s+3)%r.total:clamp(v.s+3,0,r.total));v.x=p[0];v.z=p[1];if(Math.hypot(q[0]-p[0],q[1]-p[1])>0.05)v.hdg=Math.atan2(q[0]-p[0],-(q[1]-p[1]));}
function mkRoute(P,closed){const pts=P,cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));let total=cum[cum.length-1];
  if(closed){total+=Math.hypot(pts[0][0]-pts[pts.length-1][0],pts[0][1]-pts[pts.length-1][1]);cum.push(total);}return {pts:closed?pts.concat([pts[0]]):pts,cum,total,closed};}
/* routes: service roads and apron inset loops, cut where they would hit a runway zone, a building, a parked airplane or a taxiway */
function buildRoutes(){const f=S.f,W=S.W,D=f.D,ap=S.ap,routes=[];
  const zones=[];(W.rws||[]).filter(r=>r.ap===ap&&r.paved).forEach(r=>{const e=W.rwEnd(ap.id,r.r.le);if(e&&e.len)zones.push({x:e.x,z:e.z,ux:e.ux,uz:e.uz,len:e.len,hw:(e.R&&e.R.hw)||25});});
  const inZone=(x,z,pad)=>zones.some(zn=>{const dx=x-zn.x,dz=z-zn.z,al=dx*zn.ux+dz*zn.uz,la=-dx*zn.uz+dz*zn.ux;return al>-pad&&al<zn.len+pad&&Math.abs(la)<zn.hw+pad;});
  const B=(D.buildings||[]).filter(b=>b.p&&b.p.length>2).map(b=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;b.p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return {P:b.p,bb:[x0,z0,x1,z1]};});
  const nearBld=(x,z,m)=>{for(const b of B){if(x<b.bb[0]-m||x>b.bb[2]+m||z<b.bb[1]-m||z>b.bb[3]+m)continue;if(inPoly(b.P,x,z)||edgeD(b.P,x,z)<m)return true;}return false;};
  const parked=(f.parkedAt||[]).map(p=>({x:p[0],z:p[1],r:/jet|dhc6/.test(p[2])?24:16}));
  const parkHit=(x,z)=>parked.some(p=>Math.hypot(p.x-x,p.z-z)<p.r);
  const runs=(pts,closed,ok,minLen)=>{const out=[];let cur=[];const flush=()=>{if(cur.length>1){let L=0;for(let i=1;i<cur.length;i++)L+=Math.hypot(cur[i][0]-cur[i-1][0],cur[i][1]-cur[i-1][1]);if(L>=minLen)out.push(cur);}cur=[];};
    let allOk=true;pts.forEach(p=>{if(ok(p[0],p[1]))cur.push(p);else{allOk=false;flush();}});if(allOk&&closed&&pts.length>8){out.length=0;out.push({loop:pts});}else flush();return out;};
  /* OSM service roads */
  const nearApron=(x,z)=>f.aprons.some(a=>x>a.bb[0]-70&&x<a.bb[2]+70&&z>a.bb[1]-70&&z<a.bb[3]+70&&(inPoly(a.P,x,z)||edgeD(a.P,x,z)<70));
  ((data&&data.svc)||[]).forEach(w=>{const pts=resample(w,false,8);if(!pts.some(p=>nearApron(p[0],p[1])))return;runs(pts,false,(x,z)=>!inZone(x,z,34)&&!nearBld(x,z,2.5)&&!parkHit(x,z),50).forEach(r=>routes.push({kind:"svc",P:r}));});
  /* apron inset loops */
  f.aprons.forEach(a=>{const P=a.P;if(!P||P.length<4)return;const A=Math.abs(area(P));if(A<3500||perim(P)<150)return;const ins=inset(P,14);if(ins.length<4)return;const pts=resample(ins,true,7);
    const ok=(x,z)=>inPoly(P,x,z)&&edgeD(P,x,z)>8&&f.taxiD(x,z)>17&&!inZone(x,z,40)&&!nearBld(x,z,7)&&!parkHit(x,z);
    runs(pts,true,ok,70).forEach(r=>routes.push(r.loop?{kind:"apron",P:r.loop,closed:true}:{kind:"apron",P:r}));});
  return routes.map(r=>{const mr=mkRoute(r.P,!!r.closed);mr.kind=r.kind;return mr;}).filter(r=>r.total>=50).sort((a,b)=>b.total-a.total);}
/* ---------- the build ---------- */
function build(L){teardown();S.level=L;if(L<=0||!data||!S.f.D)return;const T=S.T,W=S.W,f=S.f;textures(T);const t0=performance.now();
  /* 1. floodlight poles at the OSM lighting masts: poles, heads, pools */
  const poles=data.poles||[],mp=new Merge(T),pools=[],glow=[];
  poles.forEach(q=>{const x=q[0],z=q[1],h=q[2]||15,gh=W.ground(x,z).h;const cyl=new T.CylinderGeometry(0.11,0.17,h,6);mp.add(cyl,x,gh+h/2,z,0,0x8d9298);mp.add(new T.BoxGeometry(0.9,0.22,2.4),x,gh+h+0.1,z,0,0x4a4f55);
    glow.push([x,gh+h-0.1,z,1,0.88,0.62,15]);pools.push({x,z,r:24,a:0.62,seg:4});});
  /* 2. hangar door floods (High) */
  if(L>=2&&f.lights&&f.doorN&&f.doorN.length*1.5===f.lights.length){for(let i=0;i<f.doorN.length/2;i++){const lx=f.lights[i*3],lz=f.lights[i*3+2],nx=f.doorN[i*2],nz=f.doorN[i*2+1];pools.push({x:lx+nx*5.5,z:lz+nz*5.5,r:10.5,a:0.46,seg:2});}}
  if(pools.length){S.poolMesh=poolMesh(T,W,pools);S.grp.add(S.poolMesh);S.pools=pools;}
  const pm=new T.Mesh(mp.geo(),vehMat(T));pm.frustumCulled=false;S.grp.add(pm);
  /* 3. vehicles */
  const routes=buildRoutes();S.routes=routes;const kinds=L>=2?["fuel","pickup","fuel","tug","pickup","fuel"]:["fuel","pickup","tug"];
  const used=new Set(),pick=pref=>{const r=routes.find(r=>!used.has(r)&&r.kind===pref&&r.total>=120)||routes.find(r=>!used.has(r));if(r)used.add(r);return r;};
  kinds.forEach(k=>{const r=pick(k==="pickup"?"svc":"apron");if(!r)return;const v=makeVeh(k,r,L>=2);v.id=S.veh.length;S.veh.push(v);});
  /* beacon and headlight glow points (one object), headlight pools (one mesh) */
  const nP=S.veh.length*3+glow.length;const pos=new Float32Array(nP*3),col=new Float32Array(nP*3);
  glow.forEach((g,i)=>{const o=(S.veh.length*3+i)*3;pos[o]=g[0];pos[o+1]=g[1];pos[o+2]=g[2];col[o]=g[3];col[o+1]=g[4];col[o+2]=g[5];});
  const gg=new T.BufferGeometry();gg.setAttribute("position",new T.BufferAttribute(pos,3));gg.setAttribute("color",new T.BufferAttribute(col,3));
  const gm=new T.PointsMaterial({size:13,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});gm.userData.own=false;
  S.glow=new T.Points(gg,gm);S.glow.frustumCulled=false;S.glowN=glow.length;S.grp.add(S.glow);
  /* the pole glow is on at night only; the vehicle beacons day and night, headlights at night */
  if(L>=2&&S.veh.length){const g2=new T.BufferGeometry();g2.setAttribute("position",new T.BufferAttribute(new Float32Array(S.veh.length*12),3));const uv=[];S.veh.forEach(()=>uv.push(0,0,1,0,1,1,0,1));g2.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    const idx=[];S.veh.forEach((_,i)=>idx.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3));g2.setIndex(idx);
    const bm=lift(new T.MeshBasicMaterial({map:beamTex,color:0xfff0c8,transparent:true,opacity:0.5,depthWrite:false,blending:T.AdditiveBlending}));
    S.beams=new T.Mesh(g2,bm);S.beams.frustumCulled=false;S.beams.userData.night=true;S.grp.add(S.beams);}
  if(S.poolMesh)S.poolMesh.userData.night=true;
  applyNight();
  R.stats={level:L,vehicles:S.veh.length,poles:poles.length,pools:pools.length,routes:routes.length,routeLens:routes.slice(0,8).map(r=>Math.round(r.total)),ms:Math.round(performance.now()-t0),drawCalls:S.grp.children.length};}
function poolMesh(T,W,pools){const p=[],uv=[],idx=[];let n=0;
  pools.forEach(q=>{const sg=q.seg,r=q.r;for(let j=0;j<=sg;j++)for(let i=0;i<=sg;i++){const x=q.x+(i/sg*2-1)*r,z=q.z+(j/sg*2-1)*r;p.push(x,gdraw(W,x,z)+0.1,z);uv.push(i/sg,j/sg);}
    for(let j=0;j<sg;j++)for(let i=0;i<sg;i++){const a=n+j*(sg+1)+i;idx.push(a,a+1,a+sg+1,a+1,a+sg+2,a+sg+1);}n+=(sg+1)*(sg+1);});
  /* per pool strength goes into vertex color (additive, so a darker pool is a dimmer one) */
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  const col=[];pools.forEach(q=>{const sg=q.seg,m=(sg+1)*(sg+1);for(let i=0;i<m;i++)col.push(q.a,q.a*0.86,q.a*0.62);});g.setAttribute("color",new T.Float32BufferAttribute(col,3));g.setIndex(idx);
  const mat=lift(new T.MeshBasicMaterial({map:poolTex,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const m=new T.Mesh(g,mat);m.frustumCulled=false;return m;}
/* ---------- the per frame update ---------- */
function movers(){/* moving airplanes on the ground: AI on taxiways and the runway, and the player */
  const out=[];if(window.FTRAF&&FTRAF.list)FTRAF.list().forEach(a=>{if(a.hidden||a.leg==="away"||a.agl>3)return;if(a.spd>0.6)out.push([a.x,a.z]);});
  try{const s=window.GS&&GS.sim&&GS.sim._sim&&GS.sim._sim();if(s&&s.wow&&s.pos&&(s.out.gs||0)>0.8)out.push([s.pos[0],s.pos[2]]);}catch(e){}return out;}
function tick(t){if(!S)return;const f=S.f,W=S.W;if(!S.ready){if(!data||!f.D)return;S.ready=true;}
  const L=lvl();
  if(f.level<1||!f.D){if(S.level>0){teardown();S.level=-9;}return;}
  if(L!==S.level){if(L!==S.want){S.want=L;S.wantT=t;}else if(t-S.wantT>2.5)build(L);}else S.want=L;
  if(S.level<=0||!S.grp)return;
  const cam=W.R&&W.R.cam?W.R.cam.position:null;const c0=S.ap;const near=cam?Math.hypot(cam.x-c0.x,cam.z-c0.z)<7000:true;S.grp.visible=near;
  let dt=S.last==null?0:t-S.last;S.last=t;if(!(dt>0))dt=0;if(dt>0.3)dt=0.05;if(dt<=0||!near)return;S.clk+=dt;
  const mv=movers(),vis=S.glow.geometry.attributes,pos=vis.position.array,col=vis.color.array;
  S.veh.forEach((v,i)=>{
    /* yield to a moving airplane within 45 m (resume past 52 m) */
    let blocked=false;for(const m of mv){const d=Math.hypot(m[0]-v.x,m[1]-v.z);if(d<(v.stopped?52:45)){blocked=true;break;}}v.stopped=blocked;
    v.dwell>0&&(v.dwell-=dt);if(!blocked&&v.dwell<=0){v.nextDwell-=dt;if(v.nextDwell<=0){v.dwell=10+Math.random()*28;v.nextDwell=25+Math.random()*50;}}
    const tgt=(blocked||v.dwell>0)?0:v.vmax*(v.route.closed?1:1);v.spd+=clamp(tgt-v.spd,-2.6*dt,1.3*dt);
    const r=v.route;v.s+=v.spd*dt*v.dir;if(r.closed){v.s=((v.s%r.total)+r.total)%r.total;}else{if(v.s>=r.total){v.s=r.total;v.dir=-1;}else if(v.s<=0){v.s=0;v.dir=1;}}
    /* heading follows the travel direction, smoothly */
    const p=routeAt(r,v.s),ahead=v.dir>0||r.closed?3:-3,q=routeAt(r,r.closed?(v.s+3)%r.total:clamp(v.s+ahead,0,r.total));const tx=q[0]-p[0],tz=q[1]-p[1];
    v.x=p[0];v.z=p[1];if(Math.hypot(tx,tz)>0.05){const want=Math.atan2(tx,-tz);v.hdg=wrap(v.hdg+clamp(wrap(want-v.hdg),-1.5*dt,1.5*dt));}
    const gy=gdraw(W,v.x,v.z);v.y=gy;const m=v.mesh;m.position.set(v.x,gy+0.02,v.z);m.rotation.y=-v.hdg;
    const W2=(lx,lz)=>{const a=-v.hdg,ca=Math.cos(a),sa=Math.sin(a);return [v.x+lx*ca+lz*sa,v.z-lx*sa+lz*ca];};
    const b=W2(v.beacon[0],v.beacon[2]);const flash=Math.sin((S.clk+v.ph)*2*Math.PI*1.4)>-0.15?1:0;const bo=i*9;
    pos[bo]=b[0];pos[bo+1]=gy+v.beacon[1];pos[bo+2]=b[1];col[bo]=1*flash;col[bo+1]=0.62*flash;col[bo+2]=0.08*flash;
    const hl=S.night?1:0;[0,1].forEach(k=>{const h=v.head[k],w=W2(h[0],h[2]),o=bo+3+k*3;pos[o]=w[0];pos[o+1]=gy+h[1];pos[o+2]=w[1];col[o]=0.95*hl;col[o+1]=0.9*hl;col[o+2]=0.7*hl;});
    if(S.beams){const ba=S.beams.geometry.attributes.position.array,len=v.kind==="fuel"?22:v.kind==="pickup"?18:11,wd=v.kind==="fuel"?11:9,off=v.len/2;
      /* a quad ahead of the vehicle, texture v running away from the headlights */
      [[-wd/2,-off],[wd/2,-off],[wd*0.9,-off-len],[-wd*0.9,-off-len]].forEach((c,k)=>{const w=W2(c[0],c[1]);const o=i*12+k*3;ba[o]=w[0];ba[o+1]=gdraw(W,w[0],w[1])+0.1;ba[o+2]=w[1];});}});
  vis.position.needsUpdate=true;vis.color.needsUpdate=true;if(S.beams){S.beams.geometry.attributes.position.needsUpdate=true;}
  /* the pole heads glow only at night: dim their colors by day */
  const k0=S.veh.length*3;for(let i=0;i<S.glowN;i++){const o=(k0+i)*3,on=S.night?1:0;col[o]=1*on;col[o+1]=0.88*on;col[o+2]=0.62*on;}
  /* the glow points get a distance cull through the group */}
/* AI airplanes ask whether a vehicle is in their way: test(x,z) is FTRAF's own forward box test */
R.hit=function(test){if(!S||!S.veh)return false;for(const v of S.veh)if(S.grp.visible&&test(v.x,v.z))return true;return false;};
R.vehicles=()=>S?S.veh.map(v=>({kind:v.kind,x:v.x,z:v.z,hdg:v.hdg,spd:v.spd,stopped:v.stopped,s:v.s,route:Math.round(v.route.total)})):[];
R.state=()=>S;
})();
