/* Ground School flight simulator: landmarks for pilotage around Centennial (global FLAND).
   - VFR checkpoints (terrain/vfr-checkpoints.json, every entry sourced) on the Kneeboard map, in the radio and in 3D (labels optional).
   - Highways as road ribbons with lane markings, streetlights and moving car head and tail lights at night
     (terrain/landmarks.json from OpenStreetMap via osm_to_landmarks.py; Natural Earth roads elsewhere).
   - Extra reservoirs from the OSM data with the shared water look, and simple models of the structures behind checkpoints.
   Wraps FWORLD.load and FWORLD.build (no edits to sim-world.js). Quality: Low keeps the old look; Medium and High add the detail.
   Road widths, marking dimensions, light spacing, traffic density and default structure heights are simulator values unless a
   source is named in notes/SIM.md. */
(function(){
"use strict";
const FT=0.3048,NM=1852,R2D=180/Math.PI;
const L=window.FLAND={data:null,cps:[],reports:[],stats:{},showMarkers:false};
const BB=[{s:39.35,w:-105.25,n:40.05,e:-104.55},/* Summit County, south to Leadville */{s:39.15,w:-106.45,n:39.75,e:-105.80},/* Steamboat Springs */{s:40.25,w:-107.00,n:40.60,e:-106.55},/* Telluride */{s:37.78,w:-108.05,n:38.05,e:-107.70}];
/* ---------- road model (simulator values; see notes) ---------- */
const LANE=3.66;/* 12 ft */
const DASH=3.05,GAP=9.14;/* 10 ft line, 30 ft gap */
function roadDims(r){const one=!!r.oneway;let lanes=r.lanes||(r.t==="motorway"?(one?2:4):r.t==="trunk"?(one?2:4):r.t==="link"?1:2);
  lanes=Math.max(1,Math.min(8,lanes));let shL=0.6,shR=0.6;
  if(r.t==="motorway"){shL=one?1.2:1.2;shR=3.0;}else if(r.t==="trunk"){shL=one?1.0:0.8;shR=2.0;}else if(r.t==="link"){shL=0.9;shR=2.0;}
  const med=r.div?4:0;return {lanes,one,shL,shR,med,w:lanes*LANE+shL+shR+med};}
/* ---------- loading ---------- */
L.load=async function(base){
  const [cp,lm]=await Promise.all([fetch(base+"terrain/vfr-checkpoints.json").then(r=>r.ok?r.json():null).catch(()=>null),fetch(base+"terrain/landmarks.json").then(r=>r.ok?r.json():null).catch(()=>null)]);
  L.data=lm;L.cpData=cp;const W=window.FWORLD;
  L.cps=(cp&&cp.checkpoints||[]).map(c=>{const [x,z]=W.llToXZ(c.lat,c.lon);return Object.assign({},c,{x,z});});
  L.sayIndex=null;return L;};
L.cp=id=>L.cps.find(c=>c.id===id)||null;
L.distNM=(s,c)=>Math.hypot(s.pos[0]-c.x,s.pos[2]-c.z)/NM;
L.brgMag=(s,c)=>{const t=Math.atan2(c.x-s.pos[0],-(c.z-s.pos[2]))*R2D;return ((t-(s.magVar||0))%360+360)%360;};
L.nearest=function(s,kinds){let b=null,bd=1e18;L.cps.forEach(c=>{if(kinds&&!kinds.includes(c.kind))return;const d=Math.hypot(s.pos[0]-c.x,s.pos[2]-c.z);if(d<bd){bd=d;b=c;}});return b?{cp:b,d:bd/NM,brg:L.brgMag(s,b)}:null;};
function wrapWorld(){const W=window.FWORLD;if(!W||W._landWrap)return;W._landWrap=1;
  const ol=W.load;W.load=async function(base){const r=await ol.apply(this,arguments);try{await L.load(base);}catch(e){console.warn("Landmarks: "+e);}return r;};
  const ob=W.build;W.build=function(){const R=ob.apply(this,arguments);try{attach(R);}catch(e){console.error("Landmarks: "+(e&&e.stack||e));}return R;};}
/* ---------- road exclusion zones ----------
   Roads never draw across runways, taxiways or airfield areas: every road is clipped against a buffered rectangle around each runway
   (50 m beyond the edges, 80 m beyond the ends) and against the OSM aerodrome boundary (FKFIELD data). The coarse Natural Earth highway
   lines (a mile or more off the real road) are also dropped inside the aerial photo patches, because the photo already shows the real roads. */
let ZONES=null;
function buildZones(){const W=window.FWORLD,K=window.FKFIELD;const Z=[];const bb=p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return [x0,z0,x1,z1];};
  (W.rws||[]).forEach(R=>{const hw=R.hw+50,e=80,x0=R.lx-R.ux*e,z0=R.lz-R.uz*e,len=R.len+2*e,nx=-R.uz,nz=R.ux;
    const c=[[x0+nx*hw,z0+nz*hw],[x0-nx*hw,z0-nz*hw],[x0+R.ux*len-nx*hw,z0+R.uz*len-nz*hw],[x0+R.ux*len+nx*hw,z0+R.uz*len+nz*hw]];Z.push({p:c,b:bb(c)});});
  const D=K&&K.data||{};Object.keys(D).forEach(id=>{const a=D[id]&&D[id].aero;if(a&&a.length>2)Z.push({p:a,b:bb(a)});});
  ZONES=Z;}
function inZone(x,z){for(const o of ZONES){const b=o.b;if(x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inPoly(o.p,x,z))return true;}return false;}
L.clipRoad=function(p,ne){if(!p||p.length<2)return [];if(!ZONES)buildZones();const A=window.FAIRPORT;const P=resample(p,25);const keep=P.map(q=>!(inZone(q[0],q[1])||(ne&&A&&A.boxAt&&A.boxAt(q[0],q[1]))));
  if(keep.every(Boolean))return [p];const out=[];let cur=[];P.forEach((q,i)=>{if(keep[i])cur.push(q);else{if(cur.length>1)out.push(cur);cur=[];}});if(cur.length>1)out.push(cur);return out;};
L.resetZones=()=>{ZONES=null;};
/* ---------- helpers ---------- */
function inPoly(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function rnd(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
function resample(P,step){const out=[P[0]];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/step));for(let k=1;k<=n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}return out;}
function focusXZ(W){return BB.map(b=>{const [x0,z0]=W.llToXZ(b.n,b.w),[x1,z1]=W.llToXZ(b.s,b.e);return [x0,z0,x1,z1];});}
const inAny=(Fs,x,z)=>Fs.some(b=>inBox(b,x,z));
const inBox=(b,x,z)=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];
/* ---------- shaders ---------- */
function roadMaterial(T){const uni=T.UniformsUtils.merge([T.UniformsLib.fog,{}]);Object.assign(uni,{uDim:{value:1},uQ:{value:1},uTime:{value:0}});
  return new T.ShaderMaterial({uniforms:uni,fog:true,side:T.DoubleSide,extensions:{derivatives:true},polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,
    vertexShader:`attribute vec4 aRd;attribute vec4 aLn;varying vec4 vRd;varying vec4 vLn;varying float vDist;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main(){vRd=aRd;vLn=aLn;vec4 mvPosition=modelViewMatrix*vec4(position,1.0);float d=length(mvPosition.xyz);vDist=d;
 mvPosition.xyz*=1.0-min(0.5,0.7/max(d,1.0)+0.0016);gl_Position=projectionMatrix*mvPosition;
#include <logdepthbuf_vertex>
#include <fog_vertex>
}`,
    fragmentShader:`uniform float uDim,uQ;varying vec4 vRd;varying vec4 vLn;varying float vDist;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
float stripe(float u,float c,float hw,float aa){return 1.0-smoothstep(hw-aa,hw+aa,abs(u-c));}
void main(){
#include <logdepthbuf_fragment>
 float u=vRd.x,v=vRd.y,W=vRd.z,shL=vLn.y,shR=vLn.z,lanes=vLn.x,kind=vLn.w;/* kind: 0 one-way, 1 two-way */
 float aa=max(fwidth(u)*0.75,0.02);
 float n=fract(sin(dot(floor(vec2(u*2.0,v*0.5)),vec2(12.9898,78.233)))*43758.5453);
 vec3 asph=mix(vec3(0.30,0.30,0.30),vec3(0.36,0.355,0.345),n*0.5);
 float edgeFade=smoothstep(0.0,0.6,u)*smoothstep(0.0,0.6,W-u);
 vec3 col=mix(vec3(0.42,0.41,0.38),asph,edgeFade);
 float vis=(1.0-smoothstep(900.0,2600.0,vDist))*uQ;float thin=1.0-smoothstep(0.25,0.6,fwidth(u));vis*=thin;
 vec3 white=vec3(0.86,0.86,0.82),yellow=vec3(0.86,0.70,0.18);
 float m=0.0;vec3 mc=white;
 if(kind<0.5){float yl=stripe(u,shL-0.08,0.075,aa);m=max(m,yl);if(yl>0.01)mc=yellow;
   float wr=stripe(u,W-shR+0.08,0.075,aa);if(wr>m){m=wr;mc=white;}
   float dash=step(fract(v/(${(DASH+GAP).toFixed(2)})),${(DASH/(DASH+GAP)).toFixed(3)});
   for(int i=1;i<8;i++){if(float(i)>=lanes)break;float s=stripe(u,shL+float(i)*${LANE.toFixed(2)},0.06,aa)*dash;if(s>m){m=s;mc=white;}}}
 else{float c=W*0.5;float md=kind>1.5?2.0:0.0;if(abs(u-c)<md){col=mix(col,vec3(0.40,0.42,0.33),edgeFade);}float y2=max(stripe(u,c-0.15-md,0.06,aa),stripe(u,c+0.15+md,0.06,aa));if(y2>m){m=y2;mc=yellow;}
   float wl=max(stripe(u,shL-0.08,0.075,aa),stripe(u,W-shR+0.08,0.075,aa));if(wl>m){m=wl;mc=white;}
   float hl=floor(lanes*0.5+0.01);float dash=step(fract(v/(${(DASH+GAP).toFixed(2)})),${(DASH/(DASH+GAP)).toFixed(3)});
   for(int i=1;i<4;i++){if(float(i)>=hl)break;float s=max(stripe(u,c-0.25-md-float(i)*${LANE.toFixed(2)},0.06,aa),stripe(u,c+0.25+md+float(i)*${LANE.toFixed(2)},0.06,aa))*dash;if(s>m){m=s;mc=white;}}}
 col=mix(col,mc,m*vis);
 float avg=0.05*(1.0-vis);col=mix(col,col+vec3(avg),0.5);
 gl_FragColor=vec4(col*uDim,1.0);
#include <fog_fragment>
}`});}
function pointsMaterial(T,cars){const uni=T.UniformsUtils.merge([T.UniformsLib.fog,{}]);Object.assign(uni,{uTime:{value:0},uDim:{value:1},uSize:{value:1}});
  return new T.ShaderMaterial({uniforms:uni,fog:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`${cars?"attribute vec3 aB;attribute vec4 aP;":"attribute vec3 color;"}uniform float uTime,uSize;varying vec3 vC;varying float vA;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main(){vec3 p=position;${cars?`vec3 d=aB-position;float len=max(aP.z,0.1);float s=mod(aP.x+uTime*aP.y,len);p=position+d*(s/len);p.y+=1.4;
 vec3 dir=normalize(vec3(d.x,0.0,d.z));vec3 vd=normalize(cameraPosition-p);float tow=dot(dir,vd);
 vC=tow>0.0?vec3(1.0,0.96,0.86):vec3(1.0,0.12,0.06);vA=tow>0.0?1.0:0.8;`:`vC=color;vA=1.0;p.y+=7.0;`}
 vec4 mvPosition=modelViewMatrix*vec4(p,1.0);float dd=length(mvPosition.xyz);mvPosition.xyz*=1.0-min(0.5,1.0/max(dd,1.0)+0.0016);
 gl_Position=projectionMatrix*mvPosition;float px=uSize*${cars?"2200.0":"3800.0"}/max(dd,1.0);gl_PointSize=clamp(px,${cars?"2.6":"2.2"},${cars?"7.0":"9.0"});vA*=clamp(px/1.6,0.5,1.0)*exp(-dd/30000.0)*${cars?"1.6":"1.0"};
#include <logdepthbuf_vertex>
#include <fog_vertex>
}`,
    fragmentShader:`varying vec3 vC;varying float vA;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 vec2 q=gl_PointCoord-0.5;float r=dot(q,q)*4.0;float a=min(1.0,exp(-r*2.2)*vA);if(a<0.02)discard;gl_FragColor=vec4(vC*a,a);
#include <fog_fragment>
}`});}
/* ---------- build ---------- */
let ctx=null;
function attach(R){const T=window.THREE,W=window.FWORLD,scene=R.scene;if(!scene)return;
  const t0=performance.now();const F=focusXZ(W);const D=L.data||{roads:[],water:[],structs:[],cover:[]};const cover=D.cover||[];
  /* the Natural Earth road meshes drawn by sim-world.js: found by their materials */
  const ne=[];scene.children.forEach(o=>{if(o.isMesh&&o.material&&o.material.isMeshBasicMaterial&&o.material.polygonOffsetUnits===-6){const h=o.material.color.getHex();if(h===0x5b5a56||h===0x6e6c66)ne.push(o);}});
  /* road list: OSM roads plus Natural Earth roads outside the OSM coverage */
  const roads=[];(D.roads||[]).forEach(r=>{if(r.p&&r.p.length>1)L.clipRoad(r.p,false).forEach(pp=>roads.push(pp===r.p?r:Object.assign({},r,{p:pp})));});
  const plain=[];
  ((W.feat&&W.feat.roads)||[]).forEach(r0=>L.clipRoad(r0.p,true).forEach(pp=>{const r=Object.assign({},r0,{p:pp});const P=resample(r.p,400);let cur=[],cls=null;
    const flush=()=>{if(cur.length>1){if(cls==="F")roads.push({t:r.t==="I"?"motorway":"primary",ref:(r.t==="I"?"I ":"US ")+r.n,lanes:r.t==="I"?4:2,oneway:0,div:r.t==="I"?1:0,p:cur,ne:1});else if(cls==="O")plain.push({p:cur,t:r.t});}cur=[];};
    for(const q of P){const c=cover.some(b=>inBox(b,q[0],q[1]))?"C":inAny(F,q[0],q[1])?"F":"O";
      if(c!==cls){const last=cur.length?cur[cur.length-1]:null;flush();cls=c;if(c!=="C"&&last)cur.push(last);}
      if(c!=="C")cur.push(q);}
    flush();}));
  /* road ribbons with lane markings */
  const pos=[],aRd=[],aLn=[],idx=[];let vN=0;const pieces=[];const lampPts=[];
  const urban=(W.feat&&W.feat.urban)||[];const ubox=urban.map(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return [x0,z0,x1,z1];});
  const isUrban=(x,z)=>urban.some((p,i)=>inBox(ubox[i],x,z)&&inPoly(p,x,z));
  const lr=rnd(4242);
  roads.forEach(r=>{const d=roadDims(r);const P=resample(r.p,r.ne?40:30);if(P.length<2)return;let v=0;const base=vN;
    for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],Lx=Math.hypot(dx,dz)||1,nx=-dz/Lx,nz=dx/Lx;
      if(i>0)v+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
      /* left edge (u=0) is to the left of the direction of travel */
      const lx=P[i][0]-nx*d.w/2,lz=P[i][1]-nz*d.w/2,rx=P[i][0]+nx*d.w/2,rz=P[i][1]+nz*d.w/2;
      pos.push(lx,W.ground(lx,lz).h+0.35,lz,rx,W.ground(rx,rz).h+0.35,rz);
      aRd.push(0,v,d.w,0,d.w,v,d.w,0);const kd=d.one?0:d.med?2:1;aLn.push(d.lanes,d.shL,d.shR,kd,d.lanes,d.shL,d.shR,kd);
      if(i<P.length-1){const q=vN;idx.push(q,q+2,q+1,q+1,q+2,q+3);}vN+=2;}
    /* traffic pieces and lamp posts, inside the Denver area only */
    const mid=P[P.length>>1];if(!inAny(F,mid[0],mid[1]))return;
    const big=r.t==="motorway"||r.t==="trunk";const lit=r.lit||big||r.t==="link";
    let acc=0;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],sl=Math.hypot(b[0]-a[0],b[1]-a[1]);if(sl<1)continue;const ux=(b[0]-a[0])/sl,uz=(b[1]-a[1])/sl,nx=-uz,nz=ux;
      pieces.push({a,b,len:sl,r,d,nx,nz});
      acc+=sl;const spacing=r.t==="link"?40:big?55:50;while(acc>=spacing){acc-=spacing;const f=1-acc/sl;const px=a[0]+(b[0]-a[0])*f,pz=a[1]+(b[1]-a[1])*f;
        if(!(r.lit||(big||r.t==="link"?isUrban(px,pz)&&lr()<0.9:isUrban(px,pz))))continue;const side=(d.one||lr()<0.5)?1:-1;const ox=px+nx*side*(d.w/2+1.5),oz=pz+nz*side*(d.w/2+1.5);
        const warm=lr()<0.68;lampPts.push(ox,W.ground(ox,oz).h,oz,warm?1.0:0.95,warm?0.66:0.93,warm?0.30:0.86);}}});
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("aRd",new T.Float32BufferAttribute(aRd,4));g.setAttribute("aLn",new T.Float32BufferAttribute(aLn,4));
  g.setIndex(vN>65535?new T.Uint32BufferAttribute(idx,1):new T.Uint16BufferAttribute(idx,1));g.computeBoundingSphere();
  const rmat=roadMaterial(T);const roadMesh=new T.Mesh(g,rmat);roadMesh.frustumCulled=false;roadMesh.renderOrder=1;scene.add(roadMesh);
  /* Natural Earth roads outside the Denver area: one plain mesh with the old colors */
  const pp=[],pc=[],pi=[];let pn=0;plain.forEach(r=>{const wid=r.t==="I"?22:14,c=r.t==="I"?[0.431,0.424,0.4]:[0.357,0.353,0.337];const P=resample(r.p,120);
    for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],Lx=Math.hypot(dx,dz)||1,nx=-dz/Lx*wid/2,nz=dx/Lx*wid/2;
      pp.push(P[i][0]+nx,W.ground(P[i][0]+nx,P[i][1]+nz).h+1.2,P[i][1]+nz,P[i][0]-nx,W.ground(P[i][0]-nx,P[i][1]-nz).h+1.2,P[i][1]-nz);pc.push(...c,...c);if(i<P.length-1){const q=pn;pi.push(q,q+1,q+2,q+1,q+3,q+2);}pn+=2;}});
  let plainMesh=null;if(pn){const pg=new T.BufferGeometry();pg.setAttribute("position",new T.Float32BufferAttribute(pp,3));pg.setAttribute("color",new T.Float32BufferAttribute(pc,3));pg.setIndex(pn>65535?new T.Uint32BufferAttribute(pi,1):new T.Uint16BufferAttribute(pi,1));
    plainMesh=new T.Mesh(pg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6}));plainMesh.frustumCulled=false;scene.add(plainMesh);}
  /* moving cars: one point per car, animated on the GPU */
  const cr=rnd(99);const cA=[],cB=[],cP=[];
  pieces.forEach(pc=>{const {a,b,len,r,d,nx,nz}=pc;const per=r.t==="motorway"?40:r.t==="trunk"?55:r.t==="link"?120:r.t==="minor"?160:75;/* meters per car per lane, simulator values */
    const dirs=d.one?[1]:[1,-1];dirs.forEach(sg=>{const lanesDir=d.one?d.lanes:Math.max(1,Math.floor(d.lanes/2));const n=len*lanesDir/per;let k=Math.floor(n)+(cr()<n%1?1:0);
      const speed=(r.t==="motorway"?29:r.t==="trunk"?24:r.t==="link"?16:r.t==="minor"?12:19)*(0.85+cr()*0.3);
      while(k-->0){const lane=Math.floor(cr()*lanesDir);let off;if(d.one)off=-d.w/2+d.shL+LANE*(lane+0.5);else off=sg*(0.3+d.med/2+LANE*(lane+0.5));
        const A=sg>0?a:b,B=sg>0?b:a;const ax=A[0]+nx*off,az=A[1]+nz*off,bx=B[0]+nx*off,bz=B[1]+nz*off;
        cA.push(ax,W.ground(ax,az).h+0.35,az);cB.push(bx,W.ground(bx,bz).h+0.35,bz);cP.push(cr()*len,speed,len,cr());}});});
  /* shuffle the cars so that the first half (Medium draws half) is a fair sample of every road, not only the first roads in the file */
  {const nC=cP.length/4,perm=new Uint32Array(nC);for(let i=0;i<nC;i++)perm[i]=i;const sr=rnd(5151);for(let i=nC-1;i>0;i--){const j=Math.floor(sr()*(i+1)),t=perm[i];perm[i]=perm[j];perm[j]=t;}
    const A2=new Array(cA.length),B2=new Array(cB.length),P2=new Array(cP.length);for(let i=0;i<nC;i++){const k=perm[i];for(let c=0;c<3;c++){A2[i*3+c]=cA[k*3+c];B2[i*3+c]=cB[k*3+c];}for(let c=0;c<4;c++)P2[i*4+c]=cP[k*4+c];}
    for(let i=0;i<cA.length;i++){cA[i]=A2[i];cB[i]=B2[i];}for(let i=0;i<cP.length;i++)cP[i]=P2[i];}
  let cars=null;if(cA.length){const cg=new T.BufferGeometry();cg.setAttribute("position",new T.Float32BufferAttribute(cA,3));cg.setAttribute("aB",new T.Float32BufferAttribute(cB,3));cg.setAttribute("aP",new T.Float32BufferAttribute(cP,4));
    /* shuffle-free halving for Medium: every second car was generated in random order, so the first half is a fair sample */
    cars=new T.Points(cg,pointsMaterial(T,true));cars.frustumCulled=false;cars.visible=false;cars.renderOrder=5;scene.add(cars);cars.userData.n=cA.length/3;}
  let lamps=null;if(lampPts.length){const n=lampPts.length/6,lp=new Float32Array(n*3),lc=new Float32Array(n*3);for(let i=0;i<n;i++){lp.set(lampPts.slice(i*6,i*6+3),i*3);lc.set(lampPts.slice(i*6+3,i*6+6),i*3);}
    const lg=new T.BufferGeometry();lg.setAttribute("position",new T.BufferAttribute(lp,3));lg.setAttribute("color",new T.BufferAttribute(lc,3));lamps=new T.Points(lg,pointsMaterial(T,false));lamps.frustumCulled=false;lamps.visible=false;lamps.renderOrder=5;scene.add(lamps);lamps.userData.n=n;}
  /* water level for the existing lakes: sim-world.js puts each lake at its lowest shoreline sample, which buries big reservoirs whose shore
     samples dip into the valley below the dam (Lake Dillon sat 13 m under the terrain). Raise to the 60th percentile of the terrain inside the polygon. */
  {const lakeMeshes=scene.children.filter(o=>o.isMesh&&o.geometry&&o.geometry.type==="ShapeGeometry");const lakes=((W.feat&&W.feat.lakes)||[]).filter(l=>l.p.length>=4);let raised=0;
    if(lakeMeshes.length===lakes.length)lakes.forEach((l,i)=>{const m=lakeMeshes[i];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;l.p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
      const r=rnd(i+7),hs=[];for(let k=0;k<160&&hs.length<50;k++){const x=x0+r()*(x1-x0),z=z0+r()*(z1-z0);if(inPoly(l.p,x,z))hs.push(W.ground(x,z).h);}
      if(hs.length<8)return;hs.sort((a,b)=>a-b);const lv=hs[Math.floor(hs.length*0.6)]+1.0;if(lv>m.position.y+0.5&&lv-m.position.y<60){m.position.y=lv;raised++;}});
    L.stats.lakesRaised=raised;}
  /* extra reservoirs from the OSM data (those not already in features.json) */
  const known=((W.feat&&W.feat.lakes)||[]).map(l=>{let x=0,z=0;l.p.forEach(q=>{x+=q[0];z+=q[1];});return [x/l.p.length,z/l.p.length,l.n];});
  let lakeRef=null;scene.children.forEach(o=>{if(!lakeRef&&o.isMesh&&o.geometry&&o.geometry.type==="ShapeGeometry")lakeRef=o;});
  const waters=[];(D.water||[]).forEach(w=>{let x=0,z=0;w.p.forEach(q=>{x+=q[0];z+=q[1];});x/=w.p.length;z/=w.p.length;
    if(known.some(k=>Math.hypot(k[0]-x,k[1]-z)<500||(w.n&&k[2]===w.n)))return;
    const sh=new T.Shape(w.p.map(q=>new T.Vector2(q[0],-q[1])));const wg=new T.ShapeGeometry(sh);wg.rotateX(-Math.PI/2);let lo=1e9;w.p.forEach(q=>{lo=Math.min(lo,W.ground(q[0],q[1]).h);});
    const m=new T.Mesh(wg,lakeRef?lakeRef.material:new T.MeshLambertMaterial({color:0x3f6f99}));m.position.y=lo+0.5;scene.add(m);waters.push(m);});
  /* structures */
  const S=buildStructs(T,W,D);if(S)scene.add(S);
  /* checkpoint labels (off unless the pilot turns them on) */
  const marks=new T.Group(),passMarks=new T.Group();marks.visible=L.showMarkers;L.cps.forEach(c=>{const tx=labelTex(T,c);const sp=new T.Sprite(new T.SpriteMaterial({map:tx,depthTest:false,transparent:true,sizeAttenuation:false}));
    sp.scale.set(0.2,0.0333,1);sp.frustumCulled=false;sp.position.set(c.x,W.ground(c.x,c.z).h+(c.kind==="pass"?90:120),c.z);sp.renderOrder=9;(c.kind==="pass"?passMarks:marks).add(sp);});scene.add(marks);scene.add(passMarks);
  /* ski areas: OSM downhill pistes when the data has them, else modeled trail cuts */
  const ski=buildSki(T,W,D);if(ski)scene.add(ski);
  L.clearGrid=buildClear(D);
  ctx={R,roadMesh,rmat,plainMesh,ne,cars,lamps,waters,lakeRef,S,marks,passMarks,ski,t:0};
  L.stats={roads:roads.length,roadVerts:vN,neHidden:ne.length,plain:plain.length,cars:cars?cars.userData.n:0,lamps:lamps?lamps.userData.n:0,water:waters.length,structs:S?S.userData.n:0,skiTrails:ski?ski.userData.n:0,skiSource:ski?ski.userData.src:'',clearCells:L.clearGrid?L.clearGrid.n:0,ms:Math.round(performance.now()-t0),source:D.meta?D.meta.source:"none"};
  const of=R.frame;R.frame=function(sim,dt){try{frame(sim,dt);}catch(e){L._err=String(e);}return of.apply(this,arguments);};L._ctx=()=>ctx;}
const KCOL={"tac":"#b0237d","vfr-waypoint":"#8a2a9e","pass":"#6b3d0c","ski":"#1d5fa8","mtn":"#16627a"};
function labelTex(T,c){const cv=document.createElement("canvas");cv.width=384;cv.height=64;const g=cv.getContext("2d");const col=KCOL[c.kind]||"#16627a";
  const nm=c.name.replace(/ \(.*\)$/,"").toUpperCase();const t=c.kind==="pass"?"\u25B2 "+nm+" "+c.elevFt.toLocaleString("en-US")+" FT":(c.kind==="tac"?"\u25B2 ":"\u25C6 ")+nm;
  g.font="bold "+(t.length>24?22:26)+"px Arial";g.textAlign="center";g.textBaseline="middle";g.lineWidth=6;g.strokeStyle="rgba(255,255,255,.9)";g.strokeText(t,192,32);g.fillStyle=col;g.fillText(t,192,32);
  return new T.CanvasTexture(cv);}
/* trail cuts: steepest-descent lines from high on the mountain to the base elevation (modeled, not the real trail map), or OSM pistes */
function buildSki(T,W,D){const pos=[],idx=[];let n=0,vn=0;const src=[];
  const rib=(P,wid)=>{if(P.length<2)return;for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*wid/2,nz=dx/l*wid/2;
      pos.push(P[i][0]+nx,W.ground(P[i][0]+nx,P[i][1]+nz).h+0.8,P[i][1]+nz,P[i][0]-nx,W.ground(P[i][0]-nx,P[i][1]-nz).h+0.8,P[i][1]-nz);if(i<P.length-1)idx.push(vn,vn+1,vn+2,vn+1,vn+3,vn+2);vn+=2;}n++;};
  const inP=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
  /* closed OSM pistes (area=yes) are filled on a 12 m grid draped on the terrain; open ones are ribbons along the run line */
  const fill=P=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;P.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});const st=12;
    for(let x=x0;x<x1;x+=st)for(let z=z0;z<z1;z+=st){if(!inP(P,x+st/2,z+st/2))continue;const c=[[x,z],[x+st,z],[x+st,z+st],[x,z+st]];c.forEach(q=>pos.push(q[0],W.ground(q[0],q[1]).h+0.8,q[1]));idx.push(vn,vn+1,vn+2,vn,vn+2,vn+3);vn+=4;}n++;};
  const pistes=(D.structs||[]).filter(s=>s.k==="piste"&&s.f&&s.f.length>1);pistes.forEach(s=>{if(s.a&&s.f.length>3)fill(s.f);else rib(resample(s.f,25),s.d==="expert"||s.d==="advanced"?26:30);});if(pistes.length)src.push("OSM pistes");
  L.cps.filter(c=>c.kind==="ski").forEach(c=>{if(pistes.some(s=>Math.hypot(s.c[0]-c.x,s.c[1]-c.z)<5000))return;const r=rnd(c.id.length*977+13),top=c.topFt*FT,base=c.baseFt*FT,R=(c.rKm||2.5)*1000;
    const gh=(x,z)=>W.ground(x,z).h;let made=0;src.push("modeled "+c.id);
    for(let k=0;k<400&&made<34;k++){const a=r()*Math.PI*2,d=Math.sqrt(r())*R;let x=c.x+Math.cos(a)*d,z=c.z+Math.sin(a)*d;const h0=gh(x,z);if(h0<base+(top-base)*0.6||h0>top+60)continue;
      const P=[[x,z]];let h=h0,ok=0;for(let i=0;i<220;i++){const e=20,gx=(gh(x+e,z)-gh(x-e,z))/(2*e),gz=(gh(x,z+e)-gh(x,z-e))/(2*e),g=Math.hypot(gx,gz);if(g<0.06)break;
        const w=(r()-0.5)*0.5,ux=-gx/g,uz=-gz/g,cs=Math.cos(w),sn=Math.sin(w);x+=(ux*cs-uz*sn)*25;z+=(ux*sn+uz*cs)*25;h=gh(x,z);P.push([x,z]);if(h<=base+15){ok=1;break;}}
      if(P.length>12&&(ok||h<base+(top-base)*0.35)){rib(P,22+r()*22);made++;}}});
  /* lifts: a thin cable about 8 m above the ground and a pole every 70 m (OSM aerialway lines; cable height and pole size are simulator values) */
  const lp=[],li=[];let lv=0;const lifts=(D.structs||[]).filter(s=>s.k==="lift"&&s.f&&s.f.length>1);
  lifts.forEach(s=>{const P=resample(s.f,20);for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*0.6,nz=dx/l*0.6,y=W.ground(P[i][0],P[i][1]).h+8;
      lp.push(P[i][0]+nx,y,P[i][1]+nz,P[i][0]-nx,y,P[i][1]-nz);if(i<P.length-1)li.push(lv,lv+1,lv+2,lv+1,lv+3,lv+2);lv+=2;}
    const Q=resample(s.f,70);for(let i=1;i<Q.length-1;i++){const x=Q[i][0],z=Q[i][1],y0=W.ground(x,z).h,w=0.5;[[w,0],[0,w]].forEach(o=>{lp.push(x-o[0],y0,z-o[1],x+o[0],y0,z+o[1],x-o[0],y0+10,z-o[1],x+o[0],y0+10,z+o[1]);li.push(lv,lv+1,lv+2,lv+1,lv+3,lv+2);lv+=4;});}});
  let lm=null;if(lifts.length){const lg=new T.BufferGeometry();lg.setAttribute("position",new T.Float32BufferAttribute(lp,3));lg.setIndex(lv>65535?new T.Uint32BufferAttribute(li,1):new T.Uint16BufferAttribute(li,1));lg.computeBoundingSphere();
    lm=new T.Mesh(lg,new T.MeshBasicMaterial({color:0x33353a,side:T.DoubleSide}));lm.frustumCulled=false;lm.userData.n=lifts.length;L._lifts=lm;}
  if(!n)return null;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(vn>65535?new T.Uint32BufferAttribute(idx,1):new T.Uint16BufferAttribute(idx,1));g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xa7b98a,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4,transparent:true,opacity:0.85,depthWrite:false}));m.frustumCulled=false;m.userData.n=n;m.userData.src=src.join(", ");m.userData.lifts=lm;if(lm)m.add(lm);return m;}
/* tree clearing: no trees on OSM downhill runs (ribbon half-width 15 m, closed runs filled) or under lifts (8 m). A set of 10 m cells keyed by integer; FAIRPORT.treeAt consults it. */
function buildClear(D){const G=new Set(),C=10,key=(i,j)=>(i+30000)*100000+(j+30000);const mark=(x,z,r)=>{const i0=Math.floor((x-r)/C),i1=Math.floor((x+r)/C),j0=Math.floor((z-r)/C),j1=Math.floor((z+r)/C);for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)G.add(key(i,j));};
  (D.structs||[]).forEach(s=>{if(!s.f||s.f.length<2)return;if(s.k==="piste"){if(s.a&&s.f.length>3){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;s.f.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
        for(let x=x0;x<x1;x+=C)for(let z=z0;z<z1;z+=C)if(inPoly(s.f,x+C/2,z+C/2))G.add(key(Math.floor(x/C),Math.floor(z/C)));}
      else resample(s.f,8).forEach(q=>mark(q[0],q[1],13));}
    else if(s.k==="lift")resample(s.f,8).forEach(q=>mark(q[0],q[1],8));});
  return {G,C,key,n:G.size};}
function wrapTrees(){const A=window.FAIRPORT;if(!A||A._lmTree)return;A._lmTree=1;const ta=A.treeAt;A.treeAt=function(x,z){const g=L.clearGrid;if(g&&g.G.has(g.key(Math.floor(x/g.C),Math.floor(z/g.C))))return false;return ta.apply(this,arguments);};}
wrapTrees();
/* simple shapes, merged into one mesh with vertex colors */
function buildStructs(T,W,D){const P=[],C=[];let n=0;
  const tri=(a,b,c,col)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)C.push(col[0],col[1],col[2]);};
  const quad=(a,b,c,d,col)=>{tri(a,b,c,col);tri(a,c,d,col);};
  const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  function cyl(x,z,r,y0,h,col,seg,top){seg=seg||16;for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2;const p0=[x+Math.cos(a0)*r,y0,z+Math.sin(a0)*r],p1=[x+Math.cos(a1)*r,y0,z+Math.sin(a1)*r];
      const k=0.75+0.25*Math.cos((a0+a1)/2-0.8);quad(p0,[p0[0],y0+h,p0[2]],[p1[0],y0+h,p1[2]],p1,shade(col,k));if(top!==false)tri([x,y0+h,z],[p1[0],y0+h,p1[2]],[p0[0],y0+h,p0[2]],shade(col,1.05));}}
  function ellip(x,z,r,ry,yc,col,seg){seg=seg||14;const rows=7;for(let j=0;j<rows;j++){const t0=-Math.PI/2+j/rows*Math.PI,t1=-Math.PI/2+(j+1)/rows*Math.PI;for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2;
      const p=(t,a)=>[x+Math.cos(t)*Math.cos(a)*r,yc+Math.sin(t)*ry,z+Math.cos(t)*Math.sin(a)*r];const k=0.72+0.3*Math.max(0,Math.sin((t0+t1)/2)*0.6+Math.cos((a0+a1)/2-0.8)*0.4);quad(p(t0,a0),p(t1,a0),p(t1,a1),p(t0,a1),shade(col,k));}}}
  function prism(F,y0,h,col){const m=F.length;for(let i=0;i<m;i++){const a=F[i],b=F[(i+1)%m];const k=0.7+0.3*Math.abs(Math.cos(Math.atan2(b[1]-a[1],b[0]-a[0])-0.6));quad([a[0],y0,a[1]],[a[0],y0+h,a[1]],[b[0],y0+h,b[1]],[b[0],y0,b[1]],shade(col,k));}
    const sh=new T.Shape(F.map(q=>new T.Vector2(q[0],q[1])));const tris=T.ShapeUtils.triangulateShape(sh.getPoints(),[]);const pts=sh.getPoints();tris.forEach(t=>tri([pts[t[0]].x,y0+h,pts[t[0]].y],[pts[t[2]].x,y0+h,pts[t[2]].y],[pts[t[1]].x,y0+h,pts[t[1]].y],shade(col,1.08)));}
  function box(x,z,w,d,rot,y0,h,col){const c=Math.cos(rot),s=Math.sin(rot);const F=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(q=>[x+q[0]*c-q[1]*s,z+q[0]*s+q[1]*c]);prism(F,y0,h,col);}
  const gy=(x,z)=>W.ground(x,z).h;
  const WHITE=[0.92,0.92,0.9],ORANGE=[0.93,0.45,0.12],CONC=[0.72,0.7,0.66],TAN=[0.7,0.64,0.52],RIP=[0.7,0.69,0.66];
  /* BJC water tanks (FAA: two large and one small, white and orange); footprints from OSM, heights are simulator values */
  const tk=L.cp("BJCTANKS");if(tk&&tk.tanks)tk.tanks.forEach(t=>{const [x,z]=W.llToXZ(t.lat,t.lon);const r=Math.max(4,t.r);const h=Math.min(14,r*0.75+3),y=gy(x,z)-0.5;cyl(x,z,r,y,h*0.62,WHITE,20,false);cyl(x,z,r,y+h*0.62,h*0.38,ORANGE,20);n++;});
  /* Cherry Creek Dam: an embankment band along the west and north shore of the reservoir (shape modeled from the OSM shoreline; the dam is 14,300 ft long) */
  const osmDam=(D.structs||[]).filter(s=>s.k==="dam"&&s.f&&/cherry creek/i.test(s.n||""));
  const lake=((W.feat&&W.feat.lakes)||[]).find(l=>l.n==="Cherry Creek Reservoir");
  let damLine=null;if(osmDam.length)damLine=osmDam[0].f;else if(lake){let cx=0,cz=0;lake.p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=lake.p.length;cz/=lake.p.length;
    const brg=q=>(Math.atan2(q[0]-cx,-(q[1]-cz))*R2D+360)%360;const inArc=q=>{const b=brg(q);return b>=250||b<=25;};
    const N=lake.p.length;let best=null;for(let s0=0;s0<N;s0++){if(!inArc(lake.p[s0])||inArc(lake.p[(s0-1+N)%N]))continue;let k=0,len=0;while(k<N&&inArc(lake.p[(s0+k)%N])){if(k)len+=Math.hypot(lake.p[(s0+k)%N][0]-lake.p[(s0+k-1)%N][0],lake.p[(s0+k)%N][1]-lake.p[(s0+k-1)%N][1]);k++;}if(!best||len>best.len)best={s0,k,len};}
    if(best){damLine=[];for(let k=0;k<best.k;k++){const q=lake.p[(best.s0+k)%N],dx=q[0]-cx,dz=q[1]-cz,l=Math.hypot(dx,dz)||1;damLine.push([q[0]+dx/l*35,q[1]+dz/l*35]);}L.stats.damLen=Math.round(best.len);}}
  if(damLine&&damLine.length>2){const Pd=resample(damLine,60);for(let i=0;i<Pd.length-1;i++){const a=Pd[i],b=Pd[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;if(l>400)continue;const nx=-dz/l,nz=dx/l;
      const band=(o0,o1,col)=>{const p=(q,o)=>[q[0]+nx*o,gy(q[0]+nx*o,q[1]+nz*o)+0.8,q[1]+nz*o];quad(p(a,o0),p(a,o1),p(b,o1),p(b,o0),col);};
      band(-42,-14,RIP);band(-14,-5,TAN);band(-5,5,[0.40,0.40,0.38]);band(5,60,[0.6,0.6,0.45]);}n++;}
  /* the Martin Plant: a white industrial campus (positions approximate, buildings modeled, not real footprints) unless OSM footprints exist */
  const mp=L.cp("MARTIN");const lm=(D.structs||[]).filter(s=>(s.k==="plant"||/lockheed/i.test(s.n||""))&&s.f&&s.f.length>2);
  if(lm.length)lm.forEach(s=>{const h=s.h||14;prism(s.f.map(q=>[q[0],q[1]]),gy(s.c[0],s.c[1])-1,h,WHITE);n++;});
  else if(mp){const r=rnd(7);for(let i=0;i<9;i++){const a=r()*Math.PI*2,d=r()*420;const x=mp.x+Math.cos(a)*d,z=mp.z+Math.sin(a)*d;box(x,z,60+r()*120,40+r()*80,0.35,gy(x,z)-1,10+r()*12,i%4?WHITE:CONC);n++;}}
  /* OSM structures: water towers, stadiums, tracks, power plants, chimneys, named towers */
  (D.structs||[]).forEach(s=>{const [x,z]=s.c;const y=gy(x,z)-0.5;
    if(s.k==="water_tower"){const h=s.h||38;cyl(x,z,1.8,y,h*0.7,CONC,10,false);ellip(x,z,9,6,y+h*0.78,[0.88,0.9,0.92]);n++;}
    else if(s.k==="stadium"&&s.f&&s.f.length>3){prism(s.f,y,s.h||24,[0.78,0.77,0.74]);n++;}
    else if((s.k==="racetrack"||s.k==="raceway")&&s.f&&s.f.length>3){const Pf=resample(s.f,15);for(let i=0;i<Pf.length-1;i++){const a=Pf[i],b=Pf[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*7,nz=dx/l*7;
        quad([a[0]-nx,gy(a[0]-nx,a[1]-nz)+0.5,a[1]-nz],[a[0]+nx,gy(a[0]+nx,a[1]+nz)+0.5,a[1]+nz],[b[0]+nx,gy(b[0]+nx,b[1]+nz)+0.5,b[1]+nz],[b[0]-nx,gy(b[0]-nx,b[1]-nz)+0.5,b[1]-nz],[0.38,0.33,0.28]);}n++;}
    else if(s.k==="power_plant"&&s.f&&s.f.length>3&&!/solar|wind/i.test(s.src||"")){prism(s.f,y,s.h||18,[0.6,0.6,0.62]);n++;}
    else if(s.k==="chimney"){cyl(x,z,3,y,s.h||60,[0.75,0.72,0.68],10);n++;}
    else if(s.k==="tower"&&s.h&&!/control tower/i.test(s.n||"")){cyl(x,z,1.2,y,s.h,[0.85,0.3,0.25],6);n++;}});
  if(!P.length)return null;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setAttribute("color",new T.Float32BufferAttribute(C,3));g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.userData.n=n;m.castShadow=false;m.receiveShadow=false;return m;}
/* ---------- per frame ---------- */
function frame(sim,dt){const c=ctx;if(!c)return;const R=c.R,q=R.q?R.q.fx:1,tod=R.tod||"day",night=tod==="night",dusk=tod==="dusk";c.t+=dt||0;
  const detail=q>=1;c.roadMesh.visible=detail;if(c.plainMesh)c.plainMesh.visible=detail;c.ne.forEach(m=>{m.visible=!detail;});
  c.rmat.uniforms.uDim.value=night?0.3:dusk?0.75:1;c.rmat.uniforms.uQ.value=q>=1?1:0;
  if(c.cars){c.cars.visible=detail&&(night||dusk);if(c.cars.visible){c.cars.material.uniforms.uTime.value=c.t;c.cars.geometry.setDrawRange(0,q>=2?c.cars.userData.n:Math.floor(c.cars.userData.n/2));}}
  if(c.lamps){c.lamps.visible=detail&&(night||dusk);c.lamps.material.uniforms.uDim.value=night?1:0.6;}
  if(c.lakeRef)c.waters.forEach(m=>{if(m.material!==c.lakeRef.material)m.material=c.lakeRef.material;});
  c.marks.visible=!!L.showMarkers;const cp=R.cam?R.cam.position:null;
  if(cp){const lab=R.labels!==false;c.passMarks.children.forEach(sp=>{const d=sp.position.distanceTo(cp);sp.visible=lab&&d<60000&&d>700;});if(c.marks.visible)c.marks.children.forEach(sp=>{const d=sp.position.distanceTo(cp);sp.visible=d<60000&&d>700;});}
  if(c.ski){c.ski.visible=detail;const win=R.season==="winter";c.ski.material.color.setHex(win?0xf4f6f8:R.season==="summer"?0xa7b98a:0xd4dcc6);c.ski.material.color.multiplyScalar(night?0.3:dusk?0.7:1);const lf=c.ski.userData.lifts;if(lf){lf.material.color.setHex(0x33353a).multiplyScalar(night?0.4:dusk?0.7:1);}}}
L.setMarkers=v=>{L.showMarkers=!!v;if(ctx)ctx.marks.visible=L.showMarkers;try{localStorage.setItem("gs.landMarks",L.showMarkers?"1":"0");}catch(e){}};
try{L.showMarkers=localStorage.getItem("gs.landMarks")==="1";}catch(e){}
/* ---------- Kneeboard map ---------- */
let hits=[];
L.mapDraw=function(g,P,inV,k,big,S){hits=[];if(!big||!L.cps.length)return;g.save();
  L.cps.forEach(c=>{const [x,y]=P(c.x,c.z);if(!inV(x,y,30))return;hits.push({x,y,c});
    if(c.kind==="tac"){g.strokeStyle="#b0237d";g.fillStyle="#b0237d";g.lineWidth=2*k;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-16*k);g.stroke();g.beginPath();g.moveTo(x,y-16*k);g.lineTo(x+11*k,y-12*k);g.lineTo(x,y-8*k);g.closePath();g.fill();}
    else if(c.kind==="vfr-waypoint"){g.strokeStyle="#8a2a9e";g.lineWidth=2*k;g.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2;g.moveTo(x,y);g.lineTo(x+Math.cos(a)*8*k,y+Math.sin(a)*8*k);}g.stroke();g.beginPath();g.arc(x,y,4*k,0,7);g.stroke();}
    else if(c.kind==="pass"){g.strokeStyle=KCOL.pass;g.lineWidth=2.4*k;g.beginPath();g.arc(x-9*k,y,7*k,-0.9,0.9);g.stroke();g.beginPath();g.arc(x+9*k,y,7*k,Math.PI-0.9,Math.PI+0.9);g.stroke();}
    else if(c.kind==="ski"){g.strokeStyle=KCOL.ski;g.lineWidth=2*k;g.beginPath();g.moveTo(x-6*k,y-6*k);g.lineTo(x+6*k,y+6*k);g.moveTo(x+6*k,y-6*k);g.lineTo(x-6*k,y+6*k);g.stroke();}
    else{g.fillStyle=c.kind==="event-point"?"#6b7280":"#16627a";g.beginPath();g.moveTo(x,y-6*k);g.lineTo(x+6*k,y);g.lineTo(x,y+6*k);g.lineTo(x-6*k,y);g.closePath();g.fill();}
    const nm=c.name.replace(/ \(.*\)$/,"");const bold=c.kind==="tac"||c.kind==="pass";g.font=(bold?"bold ":"italic ")+(11*k)+"px sans-serif";g.textAlign="left";g.lineWidth=3*k;g.strokeStyle="rgba(255,255,255,.85)";
    const tx=c.kind==="tac"?nm.toUpperCase():c.kind==="pass"?nm.toUpperCase()+" "+c.elevFt.toLocaleString("en-US"):nm;g.strokeText(tx,x+9*k,y+4*k);g.fillStyle=c.kind==="tac"?"#b0237d":c.kind==="vfr-waypoint"?"#8a2a9e":c.kind==="pass"?KCOL.pass:c.kind==="ski"?KCOL.ski:"#16404f";g.fillText(tx,x+9*k,y+4*k);});
  g.restore();};
L.mapTap=function(x,y,dpr){let b=null;hits.forEach(h=>{const d=Math.hypot(h.x-x,h.y-y+6*dpr);if(d<22*dpr&&(!b||d<b.d))b={d,c:h.c};});return b?b.c:null;};
const KIND={"tac":"VFR checkpoint (Denver TAC)","vfr-waypoint":"VFR waypoint (FAA)","pilot-info":"Landmark from FAA or airport pilot information","event-point":"Former FAA event reporting point","pass":"Mountain pass","ski":"Ski area","mtn":"Mountain landmark"};
L.card=function(el,c,S){el.textContent="";el.hidden=false;const h=(t,a,...k)=>{const e=document.createElement(t);if(a)for(const n in a){if(n==="text")e.textContent=a[n];else if(n==="onclick")e.onclick=a[n];else e.setAttribute(n,a[n]);}k.forEach(x=>x&&e.append(x));return e;};
  const rel=S?(L.distNM(S,c).toFixed(1)+" NM, bearing "+String(Math.round(L.brgMag(S,c))%360||360).padStart(3,"0")+"° magnetic"):"";
  const b=(t,fn)=>h("button",{class:"tb2",text:t,onclick:e=>{e.stopPropagation();fn();}});const msg=h("span",{class:"ft-note"});
  const src=h("div",{class:"sub"});src.append("Sources: ");(c.sources||[]).forEach((s,i)=>{if(i)src.append("; ");if(s.url){const a=h("a",{href:s.url,target:"_blank",rel:"noopener",text:s.title.split(/[:(]/)[0].split(",")[0].trim()});src.append(a);}else src.append(s.title.split(/[:(]/)[0].trim());});
  el.append(h("h4",{text:c.name}),h("div",{class:"sub",text:KIND[c.kind]+(c.elevFt?" · "+c.elevFt.toLocaleString("en-US")+" ft":"")+(rel?" · "+rel:"")}),h("p",{text:"Look for: "+c.cue}),h("p",{class:"small",text:c.desc}),h("div",{class:"sub",text:"Position: "+c.coordSource+" ("+c.coordConfidence+")."}),src,
    h("div",{class:"ft-row"},window.FGPS&&S?b("Direct to",()=>{if(FGPS.powered&&!FGPS.powered(S)){msg.textContent="GPS has no power.";return;}FGPS.directTo(S,{id:c.id,name:c.name,kind:"VRP",x:c.x,z:c.z});msg.textContent="Direct to "+c.name+" set on the GPS.";}):null,
      b(L.showMarkers?"Hide 3D labels":"Show 3D labels",()=>{L.setMarkers(!L.showMarkers);msg.textContent=L.showMarkers?"Checkpoint labels shown in the 3D view.":"Labels hidden.";}),b("Close",()=>{el.hidden=true;}),msg));};
L.nearestText=function(S){if(!S||!L.cps.length)return "";const n=L.nearest(S);if(!n||n.d>40)return "";return " · CP "+n.cp.name.replace(/ \(.*\)$/,"")+" "+String(Math.round(n.brg)%360||360).padStart(3,"0")+"° "+n.d.toFixed(1)+" NM";};
/* ---------- radio: checkpoint names as positions ---------- */
function sayIndex(){if(L.sayIndex)return L.sayIndex;const RF=window.FRADIO;L.sayIndex=[];L.cps.forEach(c=>(c.say||[]).forEach(w=>{const n=RF&&RF.norm?RF.norm(w):w.toLowerCase();L.sayIndex.push({n,c});}));L.sayIndex.sort((a,b)=>b.n.length-a.n.length);return L.sayIndex;}
L.findIn=function(n){const s=" "+n+" ";const hit=sayIndex().find(o=>s.includes(" "+o.n+" "));return hit?hit.c:null;};
function wrapRadio(){const RF=window.FRADIO;if(RF&&!RF._landWrap&&RF.parse){RF._landWrap=1;const op=RF.parse;RF.parse=function(text,ctx){const o=op.apply(this,arguments);try{const c=L.findIn(o.n);if(c){o.checkpoint=c.id;o.where=true;}}catch(e){}return o;};}
  const A=window.FATC;if(A&&!A._landWrap&&A.transmit){A._landWrap=1;const ot=A.transmit;A.transmit=function(text,src){const st=A.state&&A.state();const n0=st&&st.pending?st.pending.length:0;let c=null;
      try{if(st&&window.FRADIO){const n=FRADIO.norm(text);c=L.findIn(n);}}catch(e){}
      const r=ot.apply(this,arguments);
      try{if(c&&st&&st.sim&&!(st.radio&&st.radio.failed)){const s=st.sim,d=L.distNM(s,c),ok=d<=2.5;const rep={id:c.id,name:c.name,t:s.t,d,ok,text};L.reports.push(rep);
          const nw=st.pending.slice(n0).find(p=>p.fac==="tower");if(nw&&ok)nw.text=nw.text.replace(/(Tower, )/,"$1roger, over "+c.name.replace(/ \(.*\)$/,"")+", ");
          if(!ok){const t="You reported "+c.name.replace(/ \(.*\)$/,"")+", but you were "+d.toFixed(1)+" NM from it. Report a checkpoint only when you're over it or name the distance and direction.";st.notes.push({text:t,serious:false,kind:"cpfar",t:s.t});if(st.Ls&&st.full)st.Ls.note(t,false);}}}catch(e){}
      return r;};
    const oo=A.options;A.options=function(){const o=oo.apply(this,arguments);try{const st=A.state();if(st&&st.sim&&!st.sim.wow){const n=L.nearest(st.sim);const i=o.findIndex(x=>x.k==="inbound");
        if(n&&n.d<2&&i>=0){const c=n.cp,nm=c.name.replace(/ \(.*\)$/,"");o.splice(i+1,0,{k:"inbound_cp",label:"Inbound over "+nm,text:o[i].text.replace(/, \d+ miles [a-z]+,/,", over "+nm+",")});}}}catch(e){}return o;};
    const oc=A.call;A.call=function(k){if(k==="inbound_cp"){const opt=A.options().find(o=>o.k===k);if(opt){const st=A.state();if(st&&!st.full){const f=st.f;if(f&&f.twr){st.radio.com1.a=f.twr;st.radio.tx=1;}}st.hintsUsed=(st.hintsUsed||0)+1;A.transmit(opt.text,"hint");}return;}return oc.apply(this,arguments);};}}
L.resetReports=()=>{L.reports=[];};
/* ---------- lesson support ---------- */
L.over=(s,id,nm)=>{const c=L.cp(id);return !!c&&L.distNM(s,c)<=(nm||0.75);};
wrapWorld();wrapRadio();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{wrapWorld();wrapRadio();});else setTimeout(()=>{wrapWorld();wrapRadio();},0);
})();
