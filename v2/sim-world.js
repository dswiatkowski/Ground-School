/* Ground School flight simulator: the 3D world (Three.js r128).
   Real Colorado terrain from public elevation tiles (about 240 m grid region wide, 60 m within 14 km of each
   airport), real airport and runway positions, elevations and dimensions from OurAirports data.
   World frame: meters, x east, y up (MSL), z south, origin at Centennial (KAPA) airport reference point. */
(function(){
"use strict";
const W={};window.FWORLD=W;
const FT=0.3048;
/* ---------- data: elevation grid and airports ---------- */
W.load=async function(base,onProgress){
  const [meta,img,feat]=await Promise.all([fetch(base+"terrain/colorado.json").then(r=>r.json()),new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=base+"terrain/elev.png";}),fetch(base+"terrain/features.json").then(r=>r.json()).catch(()=>null)]);W.feat=feat;
  await W.mergeExt(meta,base);
  const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0);
  const px=g.getImageData(0,0,img.width,img.height).data,N=img.width*img.height,E=new Float32Array(N);
  for(let i=0,j=0;i<N;i++,j+=4)E[i]=(px[j]*256+px[j+1])*meta.terrain.scale;
  W.E=E;W.EW=img.width;W.meta=meta;W.T=meta.terrain;W.airports=meta.airports;W.vors=meta.vors.map(v=>Object.assign(v,{var:parseFloat(v.var)||0,elevM:(parseFloat(v.elev)||0)*FT,mhz:(v.khz/1000).toFixed(2)}));
  W.prepRunways();if(window.FAIRPORT)await FAIRPORT.load(base+"terrain/airports/");if(window.FSKY)await FSKY.load(base+"terrain/skyline.json");return W;};
/* terrain/colorado-ext.json: extensions kept out of colorado.json (Telluride: longer base grid, KTEX patch, KTEX airport) */
W.mergeExt=async function(meta,base){const x=await fetch(base+"terrain/colorado-ext.json").then(r=>r.ok?r.json():null).catch(()=>null);if(!x)return;const t=x.terrain||{},T=meta.terrain;
  if(t.baseH)T.base.h=t.baseH;if(t.patchY)T.patch.y=t.patchY;(t.patchAdd||[]).forEach(p=>{if(!T.patch.list.some(q=>q.id===p.id))T.patch.list.push(p);});if(t.source)T.source+="; "+t.source;
  (x.airports||[]).forEach(a=>{if(!meta.airports.some(b=>b.id===a.id))meta.airports.push(a);});(x.vors||[]).forEach(v=>{if(!meta.vors.some(b=>b.id===v.id))meta.vors.push(v);});};
function eAt(u,v){const w=W.EW;return W.E[v*w+u];}
function baseH(x,z){const b=W.T.base,u=(x-b.x0)/b.step,v=(z-b.z0)/b.step;const u0=Math.max(0,Math.min(b.w-2,Math.floor(u))),v0=Math.max(0,Math.min(b.h-2,Math.floor(v))),fu=Math.min(1,Math.max(0,u-u0)),fv=Math.min(1,Math.max(0,v-v0));
  return eAt(u0,v0)*(1-fu)*(1-fv)+eAt(u0+1,v0)*fu*(1-fv)+eAt(u0,v0+1)*(1-fu)*fv+eAt(u0+1,v0+1)*fu*fv;}
function patchH(x,z){const P=W.T.patch,n=P.n,st=P.step;for(const p of P.list){const u=(x-p.x0)/st,v=(z-p.z0)/st;if(u<1||v<1||u>n-2||v>n-2)continue;
    const u0=Math.floor(u),v0=Math.floor(v),fu=u-u0,fv=v-v0,ox=p.col*n,oy=P.y+p.row*n;
    const h=eAt(ox+u0,oy+v0)*(1-fu)*(1-fv)+eAt(ox+u0+1,oy+v0)*fu*(1-fv)+eAt(ox+u0,oy+v0+1)*(1-fu)*fv+eAt(ox+u0+1,oy+v0+1)*fu*fv;
    const edge=Math.min(u,v,n-1-u,n-1-v);if(edge<20){const k=edge/20;return h*k+baseH(x,z)*(1-k);}return h;}return null;}
function rawH(x,z){const p=patchH(x,z);return p!=null?p:baseH(x,z);}
/* runways: flat, sloped end to end at the published end elevations; terrain blends into them */
W.prepRunways=function(){W.rws=[];W.airports.forEach(a=>a.rw.forEach(r=>{const dx=r.hx-r.lx,dz=r.hz-r.lz,len=Math.hypot(dx,dz);if(len<200)return;
  const paved=!/TURF|GRS|GRASS|DIRT|GVL|GRAV/i.test(r.surf)||/ASP|CON/i.test(r.surf);
  W.rws.push({ap:a,r,ux:dx/len,uz:dz/len,len,hw:Math.max(8,r.wid*FT/2),e0:r.lel*FT,e1:r.hel*FT,paved,hdgT:(Math.atan2(dx,-dz)*180/Math.PI+360)%360,lx:r.lx,lz:r.lz});}));};
W.ground=function(x,z){let h=rawH(x,z),rw=false,id=null,bestK=0,rh=0;
  for(const R of W.rws){const ax=R.ap.x,az=R.ap.z;if(Math.abs(x-ax)>6000||Math.abs(z-az)>6000)continue;
    const px=x-R.lx,pz=z-R.lz,t=px*R.ux+pz*R.uz,s=Math.abs(-px*R.uz+pz*R.ux);
    const ext=150,shoulder=70;if(t<-ext||t>R.len+ext||s>R.hw+shoulder)continue;
    const tc=Math.max(0,Math.min(R.len,t)),e=R.e0+(R.e1-R.e0)*tc/R.len;
    const ks=s<=R.hw+4?1:1-(s-R.hw-4)/(shoulder-4),kt=t<0?1+t/ext:t>R.len?1-(t-R.len)/ext:1,k=Math.max(0,Math.min(ks,kt));
    if(k>bestK){bestK=k;rh=e;}if(s<=R.hw+3&&t>=-3&&t<=R.len+3){rw=R.paved;id=R;}}
  if(bestK>0){const k=bestK*bestK*(3-2*bestK);h=h*(1-k)+rh*k;}
  return {h,rw,id};};
/* the slope, smoothed over a few hundred meters, for the mountain wind model */
W.slope=function(x,z){const d=300;return {gx:(baseH(x+d,z)-baseH(x-d,z))/(2*d),gz:(baseH(x,z+d)-baseH(x,z-d))/(2*d)};};
W.groundFn=function(x,z){const g=W.ground(x,z),s=W.slope(x,z);g.gx=s.gx;g.gz=s.gz;return g;};
W.llToXZ=function(lat,lon){const m=W.T;return [(lon-m.lon0)*111320*Math.cos(lat*Math.PI/180),-(lat-m.lat0)*110574];};
/* real airspace (FAA Class Airspace data): which volumes contain a point, by polygon and floor/ceiling */
W.airspaceAt=function(x,z,altFt){const A=W.feat&&W.feat.airspace;if(!A)return [];const out=[];
  for(const a of A){if(!a.bb){let x0=1e12,x1=-1e12,z0=1e12,z1=-1e12;a.rings.forEach(r=>r.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}));a.bb=[x0,x1,z0,z1];}
    if(x<a.bb[0]||x>a.bb[1]||z<a.bb[2]||z>a.bb[3])continue;let inside=false;for(const r of a.rings)if(inPoly(r,x,z))inside=!inside;if(!inside)continue;
    const lo=a.loSfc?-1e9:(a.loFt||0),hi=a.hiFt||18000;if(altFt==null||(altFt>=lo&&altFt<=hi))out.push(a);}return out;};
W.ap=id=>W.airports.find(a=>a.id===id);
W.vor=id=>W.vors.find(v=>v.id===id);
/* place an airplane on a runway end, or on final, downwind, or at a point */
W.rwEnd=function(apId,ident){const a=W.ap(apId);for(const R of W.rws){if(R.ap!==a)continue;if(R.r.le===ident)return {x:R.lx,z:R.lz,ux:R.ux,uz:R.uz,hdgT:R.hdgT,e:R.e0,R,dt:R.r.ldt*FT,len:R.len,vg:R.r.lvg||null,tp:R.r.ltp||"L"};
  if(R.r.he===ident)return {x:R.r.hx,z:R.r.hz,ux:-R.ux,uz:-R.uz,hdgT:(R.hdgT+180)%360,e:R.e1,R,dt:R.r.hdt*FT,len:R.len,vg:R.r.hvg||null,tp:R.r.htp||"L"};}return null;};
/* magnetic variation from the World Magnetic Model (WMM2025, evaluated for 2027.0), bilinear over a 0.25 degree grid */
W.magVarAt=function(x,z){const g=W.feat&&W.feat.magvar;if(!g){let best=null,bd=1e12;for(const v of W.vors){const d=(v.x-x)**2+(v.z-z)**2;if(d<bd){bd=d;best=v;}}return best?best.var:9.3;}
  const lat=W.T.lat0-z/110574,lon=W.T.lon0+x/(111320*Math.cos(lat*Math.PI/180));const fi=(lat-g.lat0)/g.step,fj=(lon-g.lon0)/g.step,G=g.grid;
  const i=Math.max(0,Math.min(G.length-2,Math.floor(fi))),j=Math.max(0,Math.min(G[0].length-2,Math.floor(fj))),a=Math.min(1,Math.max(0,fi-i)),b=Math.min(1,Math.max(0,fj-j));
  return (G[i][j]*(1-a)+G[i+1][j]*a)*(1-b)+(G[i][j+1]*(1-a)+G[i+1][j+1]*a)*b;};

/* ---------- rendering ---------- */
function canvas(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);return c;}
function rnd(seed){let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
let CITIES=null;
function inPoly(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(((a[1]>z)!==(b[1]>z))&&(x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]))c=!c;}return c;}
function hash(i,j){let h=(i*374761393+j*668265263)>>>0;h=(h^(h>>>13))*1274126177>>>0;return (h&0xffff)/65535;}
function colorFor(h,slope,x,z,season,out){const ft=h/FT,n=(Math.sin(x*0.0021)*Math.cos(z*0.0017)+Math.sin(x*0.011+z*0.009)*0.5)*0.5;
  let r,g,b;
  if(!CITIES){CITIES=(W.feat?W.feat.urban:[]).map(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return {p,x0,x1,z0,z1};});}
  if(ft<6400){r=0.66;g=0.6;b=0.42;if(season==="summer"){r=0.55;g=0.6;b=0.36;}                    /* plains: winter grass */
    if(x>-20000){const ci=Math.floor(x/805),cj=Math.floor(z/805),f=hash(ci,cj);                     /* farm sections on the eastern plains */
      if(f<0.3){r=0.58;g=0.5;b=0.36;}else if(f<0.45){r=0.72;g=0.66;b=0.46;}else if(f<0.55&&season==="summer"){r=0.42;g=0.55;b=0.3;}
      const fx=x-ci*805-402,fz=z-cj*805-402;if(f>0.85&&fx*fx+fz*fz<380*380){r=0.62;g=0.6;b=0.44;}}  /* center pivot circles */
    for(const c of CITIES){if(x<c.x0||x>c.x1||z<c.z0||z>c.z1)continue;if(inPoly(c.p,x,z)){const v=0.5+0.08*hash(Math.floor(x/120),Math.floor(z/120));r=v;g=v;b=v*0.97;break;}}}
  else if(ft<7600){const k=(ft-6400)/1200;r=0.6-0.25*k;g=0.57-0.15*k;b=0.4-0.16*k;}             /* foothills, scrub oak */
  else if(ft<11300){r=0.24;g=0.33;b=0.22;}                                                      /* conifer forest */
  else if(ft<12600){r=0.52;g=0.5;b=0.4;}                                                        /* alpine tundra */
  else{r=0.55;g=0.53;b=0.52;}
  if(slope>0.75){const k=Math.min(1,(slope-0.75)/0.5);r=r*(1-k)+0.5*k;g=g*(1-k)+0.48*k;b=b*(1-k)+0.46*k;}  /* rock */
  const snowLine=season==="summer"?13400:(9600+n*900);
  if(ft>snowLine&&slope<1.1){const k=Math.min(1,(ft-snowLine)/700)*(slope<0.6?1:0.6);r=r*(1-k)+0.95*k;g=g*(1-k)+0.96*k;b=b*(1-k)+0.98*k;}
  const v=(1+n*0.07)*1.12;out[0]=r*v;out[1]=g*v;out[2]=b*v;}
W.build=function(host,opts){
  const T=window.THREE;opts=opts||{};let season=opts.season==="summer"?"summer":"winter";const G=window.FGFX,GU=G?(G.patchFog(),G.uniforms()):null;
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance",logarithmicDepthBuffer:true});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));host.appendChild(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(0x8fb8e2);scene.fog=new T.Fog(0xb4cde6,8000,90000);
  const cam=new T.PerspectiveCamera(68,1,0.4,250000);
  const hemi=new T.HemisphereLight(0xe2efff,0x6b6150,0.75);scene.add(hemi);const sun=new T.DirectionalLight(0xfff1d8,0.95),sunDir=new T.Vector3(0.35,0.7,0.55);sun.position.copy(sunDir);scene.add(sun,sun.target);
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.3;sun.shadow.camera.near=5;sun.shadow.camera.far=1200;
  /* sky: a gradient dome that follows the camera, with a sun disc; colors follow time of day and weather */
  const skyU={top:{value:new T.Color(0x3f78c4)},hor:{value:new T.Color(0xb4cde6)},sunDir:{value:new T.Vector3(0.35,0.7,0.55).normalize()},sunCol:{value:new T.Color(0xfff1d8)},sunAmt:{value:1}};
  const sky=new T.Mesh(new T.SphereGeometry(200000,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:"varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w*0.99999;}",
    fragmentShader:"uniform vec3 top,hor,sunCol;uniform vec3 sunDir;uniform float sunAmt;varying vec3 vD;void main(){float h=max(vD.y,0.0);vec3 c=mix(hor,top,pow(h,0.55));if(vD.y<0.0)c=hor;float s=max(dot(normalize(vD),sunDir),0.0);c+=sunCol*(pow(s,600.0)*1.6+pow(s,24.0)*0.18)*sunAmt;gl_FragColor=vec4(c,1.0);}"}));
  sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

  const detail=new T.CanvasTexture(canvas(512,512,(g,w,h)=>{const r=rnd(5);g.fillStyle="#d8d8d8";g.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){const v=180+r()*75|0;g.fillStyle=`rgba(${v},${v},${v},0.5)`;const s=1+r()*3;g.fillRect(r()*w,r()*h,s,s);}
    for(let i=0;i<60;i++){const v=200+r()*55|0;g.fillStyle=`rgba(${v},${v},${v},0.35)`;g.beginPath();g.arc(r()*w,r()*h,8+r()*40,0,7);g.fill();}}));
  detail.wrapS=detail.wrapT=T.RepeatWrapping;detail.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const terrMat=new T.MeshLambertMaterial({vertexColors:true,map:detail});
  const farMat=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:4,polygonOffsetUnits:40});
  const farC=new T.Vector2(0,0);
  if(G){G.patchTerrain(terrMat,GU);G.patchTerrain(farMat,GU);
    /* the coarse far mesh can poke above the fine chunks on hillsides (log depth ignores polygonOffset): sink it 150 m more under the area the chunks cover */
    {const fo=farMat.onBeforeCompile;farMat.onBeforeCompile=sh=>{fo.call(farMat,sh);sh.uniforms.uFarC={value:farC};sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform vec2 uFarC;").replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed.y-=150.0*(1.0-smoothstep(7000.0,18000.0,length(transformed.xz-uFarC)));");};farMat.customProgramCacheKey=()=>"fgfxTfar";}if(window.FAIRPORT)FAIRPORT.matHook=m=>G.patchPhoto(m,GU);}
  /* far terrain: one coarse mesh of the whole region */
  let paintFar=()=>{};
  {const b=W.T.base,step=4,nx=Math.floor((b.w-1)/step),nz=Math.floor((b.h-1)/step);const geo=new T.PlaneGeometry(1,1,nx,nz);const pos=geo.attributes.position,col=new Float32Array(pos.count*3),c=[0,0,0];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,x=b.x0+i*step*b.step,z=b.z0+j*step*b.step,h=baseH(x,z)-25;pos.setXYZ(k,x,h,z);}
    paintFar=()=>{for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,x=b.x0+i*step*b.step,z=b.z0+j*step*b.step,h=pos.getY(k);
      const sl=Math.hypot(baseH(x+240,z)-baseH(x-240,z),baseH(x,z+240)-baseH(x,z-240))/480;colorFor(h+25,sl,x,z,season,c);col[k*3]=c[0];col[k*3+1]=c[1];col[k*3+2]=c[2];}geo.attributes.color.needsUpdate=true;};
    geo.setAttribute("color",new T.BufferAttribute(col,3));paintFar();geo.computeVertexNormals();const m=new T.Mesh(geo,farMat);m.frustumCulled=false;scene.add(m);}
  /* near terrain: 4 km chunks, finer close to the airplane */
  const CH=4000,chunks=new Map();let buildQueue=[];
  /* conifers: instanced trees in the forest band on the nearest terrain chunks, density thinned by quality */
  const treeGeo=(()=>{const c=new T.ConeGeometry(3.2,11,6);c.translate(0,7,0);return c;})(),treeMat=new T.MeshLambertMaterial({color:0x2a3d26}),aspenMat=new T.MeshLambertMaterial({color:season==="summer"?0x5c7a3a:0x8a8478});
  /* round-crowned broadleaf trees for the plains and towns (below about 7,000 ft) */
  const leafGeo=(()=>{const c=new T.SphereGeometry(3.4,7,5);c.scale(1,0.85,1);c.translate(0,6.2,0);return c;})(),leafMat=new T.MeshLambertMaterial({color:0x3f5a2c});
  function makeTrees(ci,cj){const RQ=W.R&&W.R.q;if(!RQ||!RQ.trees)return null;const FA=window.FAIRPORT;const photo=FA&&(FA.boxAt(ci*CH+CH/2,cj*CH+CH/2)||FA.boxAt(ci*CH,cj*CH)||FA.boxAt(ci*CH+CH,cj*CH+CH)||FA.boxAt(ci*CH+CH,cj*CH)||FA.boxAt(ci*CH,cj*CH+CH));
    const r=rnd(ci*7919+cj*104729),N=Math.round((photo?9000:2600)*RQ.trees),M=new T.Matrix4(),Q=new T.Quaternion(),S=new T.Vector3(),P3=new T.Vector3(),con=[],leaf=[];
    for(let i=0;i<N;i++){const x=ci*CH+r()*CH,z=cj*CH+r()*CH,h=W.ground(x,z),ft=h.h/FT;if(h.rw)continue;const pt=FA?FA.treeAt(x,z):undefined;
      if(pt===false)continue;
      if(pt===undefined){if(i>=2600*RQ.trees)continue;if(ft<7300||ft>11300)continue;const n=Math.sin(x*0.0021)*Math.cos(z*0.0017)+Math.sin(x*0.011+z*0.009)*0.5;if(n<-0.35&&r()<0.8)continue;
        const sl=Math.hypot(rawH(x+30,z)-rawH(x-30,z),rawH(x,z+30)-rawH(x,z-30))/60;if(sl>0.85)continue;}
      (ft<7000?leaf:con).push([x,h.h,z,0.7+r()*0.9]);}
    if(!con.length&&!leaf.length)return null;const grp=new T.Group();
    [[con,treeGeo,treeMat],[leaf,leafGeo,leafMat]].forEach(([pts,geo,mat])=>{if(!pts.length)return;const im=new T.InstancedMesh(geo,mat,pts.length);pts.forEach((p,i)=>{P3.set(p[0],p[1]-0.5,p[2]);S.set(p[3],p[3]*(0.9+0.3*((i*37)%10)/10),p[3]);M.compose(P3,Q,S);im.setMatrixAt(i,M);});im.instanceMatrix.needsUpdate=true;grp.add(im);});
    scene.add(grp);grp.dispose=()=>grp.children.forEach(c=>c.dispose());return grp;}
  function makeChunk(ci,cj,seg){const geo=new T.PlaneGeometry(1,1,seg,seg);const pos=geo.attributes.position,col=new Float32Array(pos.count*3),c=[0,0,0];const d=CH/seg;
    for(let j=0;j<=seg;j++)for(let i=0;i<=seg;i++){const k=j*(seg+1)+i,x=ci*CH+i*d,z=cj*CH+j*d,h=W.ground(x,z).h;pos.setXYZ(k,x,h,z);
      const sl=Math.hypot(rawH(x+d,z)-rawH(x-d,z),rawH(x,z+d)-rawH(x,z-d))/(2*d);colorFor(h,sl,x,z,season,c);col[k*3]=c[0];col[k*3+1]=c[1];col[k*3+2]=c[2];}
    const uv=geo.attributes.uv;for(let k=0;k<pos.count;k++)uv.setXY(k,pos.getX(k)/220,pos.getZ(k)/220);uv.needsUpdate=true;
    geo.setAttribute("color",new T.BufferAttribute(col,3));geo.computeVertexNormals();geo.computeBoundingSphere();const m=new T.Mesh(geo,terrMat);m.receiveShadow=true;scene.add(m);if(seg===64)m.userData.trees=makeTrees(ci,cj);m.userData.ov=window.FAIRPORT?FAIRPORT.chunkOverlay(m,ci*CH,cj*CH,(ci+1)*CH,(cj+1)*CH):[];return m;}
  function dropChunk(key,m){scene.remove(m);(m.userData.ov||[]).forEach(o=>scene.remove(o));m.geometry.dispose();if(m.userData.trees){scene.remove(m.userData.trees);m.userData.trees.dispose();}chunks.delete(key);}
  function updateChunks(cx,cz,alt){const R=(alt>4500?5:4)-(W.R&&W.R.q?W.R.q.radDrop:0),ci0=Math.floor(cx/CH),cj0=Math.floor(cz/CH);const want=new Set();
    for(let dj=-R;dj<=R;dj++)for(let di=-R;di<=R;di++){const d=Math.max(Math.abs(di),Math.abs(dj));const seg=d<=1?64:d<=2?32:16;const key=(ci0+di)+","+(cj0+dj)+","+seg;want.add(key);
      if(!chunks.has(key)&&!buildQueue.includes(key))buildQueue.push(key);}
    buildQueue=buildQueue.filter(k=>want.has(k));buildQueue.sort((a,b)=>{const pa=a.split(",").map(Number),pb=b.split(",").map(Number);return (Math.abs(pa[0]-ci0)+Math.abs(pa[1]-cj0))-(Math.abs(pb[0]-ci0)+Math.abs(pb[1]-cj0));});
    let n=0;while(buildQueue.length&&n<2){const key=buildQueue.shift();const [i,j,s]=key.split(",").map(Number);chunks.set(key,makeChunk(i,j,s));n++;}
    /* drop a chunk only when a replacement covering the same cell exists, so no holes appear */
    for(const [key,m] of chunks){if(want.has(key))continue;const [i,j]=key.split(",");const rep=[...want].some(k=>k.startsWith(i+","+j+",")&&chunks.has(k));const far=Math.max(Math.abs(+i-ci0),Math.abs(+j-cj0))>R;
      if(rep||far)dropChunk(key,m);}
    return buildQueue.length;}
  /* runways, with markings drawn per runway */
  W.rws.forEach(R=>{if(R.skip3d)return;/* drawn by sim-kapa-field.js */const L=R.len,Wd=R.hw*2;const tex=new T.CanvasTexture(canvas(128,1024,(g,w,h)=>{const pm=h/L,pw=w/Wd;g.fillStyle=R.paved?"#45474a":"#6f7a4d";g.fillRect(0,0,w,h);if(!R.paved)return;
      g.fillStyle="#eceee8";g.fillRect(0.9*pw,0,0.9*pw,h);g.fillRect(w-1.8*pw,0,0.9*pw,h);
      const M=(z,len,x,wd)=>g.fillRect(x*pw,z*pm,wd*pw,Math.max(2,len*pm));
      for(let end=0;end<2;end++){/* canvas top is the he end, bottom the le end */const dt=(end?R.r.ldt:R.r.hdt)*FT;const f=(d,len)=>end?L-d-len-dt:d+dt;
        for(let i=0;i<4;i++){M(f(6,45),45,2+i*1.6*Wd/30,1.1*Wd/30);M(f(6,45),45,Wd-3.1*Wd/30-i*1.6*Wd/30,1.1*Wd/30);}
        if(L>1200){M(f(306,45),45,Wd*0.2,Wd*0.1);M(f(306,45),45,Wd*0.7,Wd*0.1);}
        const id=end?R.r.le:R.r.he;g.save();g.translate(w/2,(end?L-dt-75:dt+75)*pm);if(!end)g.rotate(Math.PI);g.font="bold "+Math.round(w*0.36)+"px Arial";g.textAlign="center";g.textBaseline="middle";g.scale(1,pm/pw*2.4);g.fillText(id,0,0);g.restore();
        if(dt>0){g.fillStyle="#eceee8";for(let k=0;k<dt-10;k+=30){const z=end?L-k-15:k+5;M(z,12,Wd/2-0.5,1);}}}
      for(let z=130;z<L-130;z+=60)M(z,36,Wd/2-0.45,0.9);}));
    tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
    const geo=new T.PlaneGeometry(Wd,L,1,8);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const t=(L/2-p.getZ(i))/L;p.setY(i,R.e0+(R.e1-R.e0)*t+0.15);/* le end at local +z, he end at local -z */}
    const m=new T.Mesh(geo,new T.MeshLambertMaterial({map:tex,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
    /* geometry: local -z points to the "he" end after rotation by heading; place center */
    m.receiveShadow=true;m.position.set((R.lx+R.r.hx)/2,0,(R.lz+R.r.hz)/2);m.rotation.y=-(R.hdgT)*Math.PI/180;scene.add(m);if(window.FSUN&&R.paved)FSUN.genRunway(m,R,scene,Wd,L);});
  /* visual glide slope indicators from the airport data (AirNav / FAA 5010): PAPI lights or VASI bars, colored each frame by the eye's angle */
  const vgsi=[];W.rws.forEach(R=>["le","he"].forEach(end=>{const e=W.rwEnd(R.ap.id,R.r[end]);if(!e||!e.vg)return;const v=e.vg;
    const along=(e.dt||0)+(v.t==="PAPI"?300:210),sd=v.side==="L"?1:-1;
    const nx=e.uz*sd,nz=-e.ux*sd;/* points to the pilot's left (or right) of the landing direction (ux,uz), x east, z south */
    const bx=e.x+e.ux*along,bz=e.z+e.uz*along,y=W.ground(bx,bz).h+0.9;
    const lights=[];if(v.t==="PAPI"){const off=[0.5,0.17,-0.17,-0.5];for(let i=0;i<v.n;i++){const th=v.n===4?off[i]:(i===0?0.25:-0.25);/* light nearest the runway switches highest */lights.push({x:bx+nx*(R.hw+15+i*9),z:bz+nz*(R.hw+15+i*9),y,th:v.ang+th});}}
    else{[[0,-0.25],[150,0.25]].forEach(([d,th])=>{for(let i=0;i<2;i++){const lx=bx+e.ux*d+nx*(R.hw+15+i*8),lz=bz+e.uz*d+nz*(R.hw+15+i*8);lights.push({x:lx,z:lz,y:W.ground(lx,lz).h+0.9,th:v.ang+th});}});}
    vgsi.push({ux:e.ux,uz:e.uz,lights});}));
  const vgPts=[];vgsi.forEach(u=>u.lights.forEach(l=>vgPts.push(l)));
  let vgObj=null;if(vgPts.length){const dot2=new T.CanvasTexture(canvas(32,32,(g,w,h)=>{const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.45,"rgba(255,255,255,.85)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,w,h);}));
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(vgPts.flatMap(l=>[l.x,l.y,l.z])),3));g.setAttribute("color",new T.BufferAttribute(new Float32Array(vgPts.length*3),3));
    vgObj=new T.Points(g,new T.PointsMaterial({size:7,sizeAttenuation:false,map:dot2,vertexColors:true,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));vgObj.frustumCulled=false;scene.add(vgObj);
    const hb=new T.BoxGeometry(1.2,0.7,0.8),hm=new T.MeshLambertMaterial({color:0x3a3d40});vgPts.forEach(l=>{const m=new T.Mesh(hb,hm);m.position.set(l.x,l.y-0.35,l.z);scene.add(m);});}
  const vgsiUpdate=function(cp){if(!vgObj)return;const col=vgObj.geometry.attributes.color;let k=0;vgsi.forEach(u=>{const l0=u.lights[0],dx=cp.x-l0.x,dz=cp.z-l0.z,ahead=-(dx*u.ux+dz*u.uz),lat=Math.abs(-dx*u.uz+dz*u.ux);
      const show=ahead>50&&ahead<9500&&lat<ahead*0.18+200;u.lights.forEach(l=>{let r=0,g=0,b=0;if(show){const d=Math.max(1,-((cp.x-l.x)*u.ux+(cp.z-l.z)*u.uz));const ang=Math.atan2(cp.y-l.y,d)*180/Math.PI;if(ang>l.th){r=1;g=1;b=0.95;}else{r=1;g=0.12;b=0.1;}}col.setXYZ(k++,r,g,b);});});
    col.needsUpdate=true;vgObj.material.size=R.tod==="night"?6:8;};
  /* windsock at each airport, beside the longest runway; airport name labels */
  const socks=[],labels=[];
  W.airports.forEach(a=>{const R=W.rws.filter(r=>r.ap===a).sort((p,q)=>q.len-p.len)[0];if(!R)return;const mx=R.lx+R.ux*R.len*0.35-R.uz*(R.hw+45),mz=R.lz+R.uz*R.len*0.35+R.ux*(R.hw+45);const gh=W.ground(mx,mz).h;
    const pole=new T.Mesh(new T.BoxGeometry(0.25,7,0.25),new T.MeshLambertMaterial({color:0xdddddd}));pole.position.set(mx,gh+3.5,mz);scene.add(pole);
    const s=new T.Group();s.position.set(mx,gh+7,mz);const sm=new T.Mesh(new T.CylinderGeometry(0.45,0.2,4,10,1,true),new T.MeshLambertMaterial({color:0xff6a13,side:T.DoubleSide}));sm.rotation.x=Math.PI/2;sm.position.z=-2;s.add(sm);scene.add(s);socks.push(s);
    const lt=new T.CanvasTexture(canvas(256,64,(g,w,h)=>{g.fillStyle="rgba(22,35,58,.82)";g.fillRect(0,0,w,h);g.fillStyle="#fff";g.font="bold 30px Arial";g.textAlign="center";g.textBaseline="middle";g.fillText(a.id,w/2,h/2-8);g.font="15px Arial";g.fillText(Math.round(a.elev)+" ft",w/2,h/2+18);}));
    const sp=new T.Sprite(new T.SpriteMaterial({map:lt,depthTest:false,transparent:true,sizeAttenuation:false}));sp.scale.set(0.11,0.0275,1);sp.position.set(a.x,a.elev*FT+180,a.z);sp.renderOrder=10;scene.add(sp);labels.push(sp);});
  let waterFx=null,waterLam=null;const lakeMeshes=[];
  /* Natural Earth highways and rivers, draped on the terrain; lakes as flat water; town labels */
  if(W.feat){const roadMat=new T.MeshBasicMaterial({color:0x5b5a56,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6}),iMat=new T.MeshBasicMaterial({color:0x6e6c66,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6}),riverMat=new T.MeshBasicMaterial({color:0x4f7fa6,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6});
    const ribbon=(pts,wid,mat)=>{const P=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/120));for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}P.push(pts[pts.length-1]);if(P.length<2)return;
      const pos=new Float32Array(P.length*6),idx=[];for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*wid/2,nz=dx/L*wid/2;
        const h1=W.ground(P[i][0]+nx,P[i][1]+nz).h+1.2,h2=W.ground(P[i][0]-nx,P[i][1]-nz).h+1.2;pos.set([P[i][0]+nx,h1,P[i][1]+nz,P[i][0]-nx,h2,P[i][1]-nz],i*6);if(i<P.length-1){const q=i*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}}
      const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setIndex(idx);scene.add(new T.Mesh(g,mat));};
    W.feat.roads.forEach(r=>{(window.FLAND&&FLAND.clipRoad?FLAND.clipRoad(r.p,true):[r.p]).forEach(p=>ribbon(p,r.t==="I"?22:14,r.t==="I"?iMat:roadMat));});W.feat.rivers.forEach(r=>ribbon(r.p,30,riverMat));
    const water=waterLam=new T.MeshLambertMaterial({color:0x3f6f99});waterFx=G?G.waterMaterial(skyU,GU):null;W.feat.lakes.forEach(l=>{if(l.p.length<4)return;const sh=new T.Shape(l.p.map(q=>new T.Vector2(q[0],-q[1])));const g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);
      let lo=1e9;l.p.forEach(q=>{lo=Math.min(lo,W.ground(q[0],q[1]).h);});const m=new T.Mesh(g,water);m.position.y=lo+0.5;scene.add(m);lakeMeshes.push(m);});
    W.feat.towns.forEach(t=>{const big=t.pop>50000;const tt=new T.CanvasTexture(canvas(256,48,(g,w,h)=>{g.font=(big?"bold 26px":"bold 22px")+" Arial";g.textAlign="center";g.textBaseline="middle";g.lineWidth=5;g.strokeStyle="rgba(255,255,255,.85)";g.strokeText(t.n,w/2,h/2);g.fillStyle="#16233a";g.fillText(t.n,w/2,h/2);}));
      const sp=new T.Sprite(new T.SpriteMaterial({map:tt,depthTest:false,transparent:true,sizeAttenuation:false}));sp.scale.set(big?0.1:0.075,big?0.019:0.014,1);sp.position.set(t.x,W.ground(t.x,t.z).h+60,t.z);sp.renderOrder=9;sp.userData.town=1;scene.add(sp);labels.push(sp);});}
  /* VOR stations */
  W.vors.forEach(v=>{const h=W.ground(v.x,v.z).h;const m=new T.Mesh(new T.ConeGeometry(5,6,12),new T.MeshLambertMaterial({color:0xf4f4f4}));m.position.set(v.x,h+5,v.z);scene.add(m);
    const ring=new T.Mesh(new T.CylinderGeometry(9,9,3,16),new T.MeshLambertMaterial({color:0xf4f4f4}));ring.position.set(v.x,h+1.5,v.z);scene.add(ring);});
  /* clouds: a field of soft sprites that follows the airplane */
  const puff=new T.CanvasTexture(canvas(128,128,(g,w,h)=>{const gr=g.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,"rgba(255,255,255,.95)");gr.addColorStop(0.55,"rgba(248,250,253,.55)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,w,h);}));
  const clouds=new T.Group();scene.add(clouds);const pmat=new T.SpriteMaterial({map:puff,depthWrite:false,fog:true});let cloudCfg=null,cloudC=[1e9,1e9];
  /* cloud layers (from the weather: few, scattered, broken, overcast, cumulonimbus). Sprites give texture; broken and overcast layers also get a solid deck */
  const deckMatB=new T.MeshBasicMaterial({color:0x9aa3ad,fog:true,side:T.DoubleSide,transparent:true,opacity:0.97,depthWrite:false}),deckMatT=new T.MeshBasicMaterial({color:0xf2f5f8,fog:true,side:T.DoubleSide,transparent:true,opacity:0.97,depthWrite:false});
  const cbMat=new T.SpriteMaterial({map:puff,depthWrite:false,fog:true,color:0xb9c0c8});const decks=[];
  function buildClouds(cx,cz){while(clouds.children.length)clouds.remove(clouds.children[0]);decks.length=0;cloudC=[cx,cz];if(window.FSUN&&FSUN.buildClouds(clouds,cloudCfg,cx,cz,decks))return;if(!cloudCfg||!cloudCfg.length)return;
    cloudCfg.forEach((ly,li)=>{if(!ly||!ly.cover)return;const base=ly.baseFt*FT,top=(ly.tops||ly.baseFt+1500)*FT,rc=rnd(Math.floor(cx/20000)*7+Math.floor(cz/20000)*13+3+li*101);
      if(ly.cb){/* towering cumulonimbus: a few tall stacks */const nc=Math.max(2,Math.round(6*ly.cover));for(let c=0;c<nc;c++){const x0=cx+(rc()-0.5)*70000,z0=cz+(rc()-0.5)*70000;const hgt=Math.min(top-base,11000);
          for(let k=0;k<40;k++){const u=k/40,sp=new T.Sprite(k<6?cbMat:pmat);const sz=1800+rc()*1600+(u>0.85?2500:0);sp.scale.set(sz*1.5,sz,1);sp.position.set(x0+(rc()-0.5)*2600*(1+u*1.6*(u>0.85?2:0.4)),base+u*hgt,z0+(rc()-0.5)*2600*(1+u*0.6));clouds.add(sp);}}return;}
      const thick=Math.min(top-base,1500),n=Math.round(240*ly.cover);for(let c=0;c<n;c++){const x0=cx+(rc()-0.5)*60000,z0=cz+(rc()-0.5)*60000;for(let k=0;k<8;k++){const sp=new T.Sprite(pmat);const sz=600+rc()*900;sp.scale.set(sz*1.6,sz,1);sp.position.set(x0+(rc()-0.5)*1800,base+rc()*thick*0.6+sz*0.25,z0+(rc()-0.5)*1800);clouds.add(sp);}}
      if(ly.cover>=0.7){const g=new T.PlaneGeometry(90000,90000);g.rotateX(-Math.PI/2);const b=new T.Mesh(g,deckMatB),t2=new T.Mesh(g,deckMatT);b.position.y=base+60;t2.position.y=Math.min(top,base+2500)-60;b.renderOrder=-1;clouds.add(b,t2);decks.push({b,t:t2,cover:ly.cover});}});}
  /* rain and snow around the camera */
  const PN=2600,pGeo=new T.BufferGeometry(),pPos=new Float32Array(PN*3);for(let i=0;i<PN;i++){pPos[i*3]=(Math.random()-0.5)*240;pPos[i*3+1]=(Math.random()-0.5)*160;pPos[i*3+2]=(Math.random()-0.5)*240;}pGeo.setAttribute("position",new T.BufferAttribute(pPos,3));
  const pMat=new T.PointsMaterial({color:0xdfe6ee,size:0.6,transparent:true,opacity:0.6,depthWrite:false,fog:false});const precipPts=new T.Points(pGeo,pMat);precipPts.visible=false;precipPts.frustumCulled=false;scene.add(precipPts);let precip=null;
  function precipStep(dt,camPos,vel){if(!precip||!precipPts.visible)return;const fall=precip.kind==="snow"?1.6:9,a=pGeo.attributes.position.array;const vx=vel?vel[0]:0,vy=vel?vel[1]:0,vz=vel?vel[2]:0;
    for(let i=0;i<PN;i++){let x=a[i*3]-vx*dt,y=a[i*3+1]-(fall+vy)*dt,z=a[i*3+2]-vz*dt;if(precip.kind==="snow"){x+=Math.sin(i+performance.now()*0.001)*0.02;}if(y<-80)y+=160;if(y>80)y-=160;if(x<-120)x+=240;if(x>120)x-=240;if(z<-120)z+=240;if(z>120)z-=240;a[i*3]=x;a[i*3+1]=y;a[i*3+2]=z;}
    pGeo.attributes.position.needsUpdate=true;precipPts.position.copy(camPos);}
  /* the airplane: an original Cessna 172 style model (sim-plane.js), with a cockpit for the inside view */
  const markCast=g=>g.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  let own=FPLANE.build(T,{type:"c172"}),plane=own.group,ownType="c172";scene.add(plane);markCast(plane);
  /* the cockpit is drawn in a second pass with a near clip plane of 2 cm, so the cabin is never clipped and distant terrain keeps its depth precision */
  const cockScene=new T.Scene(),cHemi=hemi.clone(),cSun=sun.clone();cockScene.add(cHemi,cSun,own.cockpit);
  /* other traffic: the same model in a different paint scheme */
  const trafficMeshes=[];const regs=["N738RT","N52189","N4419K"];function trafficMesh(){const o=FPLANE.build(T,{stripe:"#9c2b25",pin:"#1f3c6e",reg:regs[trafficMeshes.length%3]});o.cockpit.visible=false;scene.add(o.group);o.group.userData.p=o;return o.group;}
  const TRF={eng:{rpm:2300},surf:{ail:0,elev:0,rud:0},ctl:{flap:0}};
  const fog=scene.fog,eye=new T.Vector3(),look=new T.Vector3();
  if(window.FAIRPORT){FAIRPORT.init(T,W,scene);FAIRPORT.onLoad=()=>{if(typeof retree==='function')retree();};}
  const R={renderer,scene,cam,view:"cockpit",lookYaw:0,lookPitch:0,chaseYaw:0,chaseDist:16,labels:true,pending:0};W.R=R;
  /* swap the airplane model when the aircraft type changes */
  /* the tower's light gun (lost communications): a bright beam pointed at you from the tower cab */
  const lgTex=(()=>{const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.25,"rgba(255,255,255,0.8)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);})();
  const lgSprite=new T.Sprite(new T.SpriteMaterial({map:lgTex,color:0x2bff6a,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,fog:false}));lgSprite.visible=false;lgSprite.renderOrder=10;scene.add(lgSprite);let lgState=null;
  R.lightGun=function(o){lgState=o;if(!o){lgSprite.visible=false;return;}lgSprite.material.color.setHex(o.color);lgSprite.position.set(o.tower[0],o.tower[1],o.tower[2]);};
  R.lightGunTick=function(camPos){if(!lgState){lgSprite.visible=false;return;}const on=!lgState.flash||(performance.now()%1000)<500;lgSprite.visible=on;const d=camPos.distanceTo(lgSprite.position);const sz=Math.max(18,d*0.018);lgSprite.scale.set(sz,sz,1);};
  R.setAircraft=function(ac){const id=(ac&&ac.id)||"c172";if(id===ownType)return;ownType=id;scene.remove(plane);cockScene.remove(own.cockpit);
    own=FPLANE.build(T,{type:id});plane=own.group;scene.add(plane);markCast(plane);cockScene.add(own.cockpit);R.chaseDist=own.chase||16;if(shadow)shadow.scale.set(own.shadow[0],own.shadow[1],1);};
  /* adaptive quality: pixel ratio first, then trees, then terrain radius; the frame rate is measured every two seconds */
  const maxPR=Math.min(window.devicePixelRatio||1,1.75);R.q={pr:maxPR,trees:1,radDrop:0,auto:true,fx:1};R.stats={fps:0,ms:0,n:0,t:0,good:0};
  function setPR(v){R.q.pr=v;renderer.setPixelRatio(v);const sz=renderer.getSize(new T.Vector2());renderer.setSize(sz.x,sz.y,false);}
  function retree(){for(const [k,m] of chunks){if(m.userData.trees){scene.remove(m.userData.trees);m.userData.trees.dispose();m.userData.trees=null;}if(k.endsWith(",64")&&R.q.trees){const [i,j]=k.split(",").map(Number);m.userData.trees=makeTrees(i,j);}}}
  /* effects level fx: 0 = Low (looks as it always did), 1 = Medium (haze, terrain detail, water, warm city glow), 2 = High (adds the real airplane and building shadow) */
  function setFx(n){n=G?Math.max(0,Math.min(2,n)):0;R.q.fx=n;if(window.FSKY)FSKY.setFx(n);if(window.FSUN&&R._sky)FSUN.setFx(n);if(!GU)return;GU.uFx.value=n>=1?1:0;sun.castShadow=n>=2;
    lakeMeshes.forEach(m=>{const w=n>=1&&waterFx?waterFx:waterLam;if(m.material!==w)m.material=w;});if(R.glow)R.glow.visible=n>=1;if(R.townPts)R.townPts.material.color.setHex(n>=1?0xffc880:0xffd9a0);
    if(n<2){sun.position.copy(sunDir);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();}}
  R.setFx=setFx;
  R.setQuality=function(level){/* "high" | "medium" | "low" | "auto" */R.q.auto=level==="auto";if(level==="high"){setPR(maxPR);R.q.trees=1;R.q.radDrop=0;setFx(2);}else if(level==="medium"){setPR(Math.min(1,maxPR));R.q.trees=0.5;R.q.radDrop=0;setFx(1);}else if(level==="low"){setPR(0.75);R.q.trees=0;R.q.radDrop=1;setFx(0);}else setFx(1);retree();};
  function adapt(realDt){const st=R.stats;st.t+=realDt;st.n++;if(st.t<2)return;st.fps=st.n/st.t;st.ms=st.t/st.n*1000;st.n=0;st.t=0;if(!R.q.auto||R.pending>0)return;
    if(st.fps<28){st.good=0;if(R.q.fx>0)setFx(R.q.fx-1);else if(R.q.pr>0.76)setPR(Math.max(0.75,R.q.pr-0.25));else if(R.q.trees>0){R.q.trees=R.q.trees>0.5?0.5:0;retree();}else if(R.q.radDrop<1)R.q.radDrop=1;}
    else if(st.fps>55){st.good++;if(st.good>=3){st.good=0;if(R.q.radDrop)R.q.radDrop=0;else if(R.q.trees<1){R.q.trees=R.q.trees?1:0.5;retree();}else if(R.q.pr<maxPR)setPR(Math.min(maxPR,R.q.pr+0.25));else if(R.q.fx<2)setFx(R.q.fx+1);}}else st.good=0;}
  /* a soft contact shadow under the airplane, fading with height */
  const shTex=new T.CanvasTexture(canvas(64,64,(g,w,h)=>{const gr=g.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,"rgba(0,0,0,.55)");gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.fillRect(0,0,w,h);}));
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(11,8.5,1);scene.add(shadow);
  let lastReal=performance.now();
  R.resize=function(w,h){renderer.setSize(w,h,false);renderer.domElement.style.width=w+"px";renderer.domElement.style.height=h+"px";cam.aspect=w/h;cam.updateProjectionMatrix();};
  R.setWeather=function(o){o=o||{};const m=(o.visSM||40)*1609;fog.near=Math.min(9000,m*0.12);fog.far=Math.max(300,m);
    cloudCfg=(o.layers&&o.layers.length)?o.layers:(o.cloud?[o.cloud]:[]);buildClouds(cloudC[0]<1e8?cloudC[0]:0,cloudC[1]<1e8?cloudC[1]:0);cloudC=[1e9,1e9];
    const ovc=cloudCfg.filter(l=>l.cover>=0.7&&!l.cb).sort((a,b)=>a.baseFt-b.baseFt);const lowest=ovc[0];
    const dim=lowest&&lowest.cover>0.85?0.72:lowest?0.78:o.ts?0.85:1;R.ovc=dim<0.8;sun.intensity=0.95*dim;
    const hz=o.haze;scene.background.setHex(dim<1?0xa9b6c4:hz?0xb9b4a6:0x8fb8e2);fog.color.setHex(dim<1?0xbcc6d0:hz?0xc4bba6:0xb4cde6);
    /* the instrument conditions bands: inside any broken or overcast layer */R.imcBands=ovc.map(l=>[l.baseFt*FT,(l.tops||l.baseFt+3000)*FT]);R.imcBase=R.imcBands.length?R.imcBands[0][0]:null;R.imcTop=R.imcBands.length?R.imcBands[0][1]:null;
    precip=o.precip||null;precipPts.visible=!!precip;if(precip){pMat.size=precip.kind==="snow"?0.9:0.35;pMat.opacity=precip.kind==="snow"?0.85:0.45*(0.5+precip.heavy);pMat.color.setHex(precip.kind==="snow"?0xffffff:0xc8d2dc);}
    R.hazeBeta=G&&G.hazeBeta?G.hazeBeta(o.visSM||40):3.2/Math.min(m,110000);R.baseFog=[fog.near,fog.far];R.baseBg=scene.background.getHex();if(R.tod&&R.tod!=="day")R.setTime(R.tod);R.skyColors();};
  /* night: runway edge lights, airport beacons, town lights */
  const nightGroup=new T.Group();nightGroup.visible=false;scene.add(nightGroup);
  {const dot=new T.CanvasTexture(canvas(32,32,(g,w,h)=>{const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.35,"rgba(255,255,255,.8)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,w,h);}));
    const pts=(arr,color,size)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(arr),3));const m=new T.PointsMaterial({color,size,sizeAttenuation:false,map:dot,transparent:true,depthWrite:false,fog:false});const p=new T.Points(g,m);nightGroup.add(p);return p;};
    const edge=[],thr=[];W.rws.forEach(R=>{if(!R.paved||R.skip3d)return;const n=Math.max(2,Math.round(R.len/60));for(let i=0;i<=n;i++){const t=i/n,x=R.lx+R.ux*R.len*t,z=R.lz+R.uz*R.len*t,y=R.e0+(R.e1-R.e0)*t+0.6;[-1,1].forEach(sd=>edge.push(x-R.uz*(R.hw+1.5)*sd,y,z+R.ux*(R.hw+1.5)*sd));}
      for(let k=-3;k<=3;k++){thr.push(R.lx-R.uz*k*R.hw/3,R.e0+0.6,R.lz+R.ux*k*R.hw/3,R.r.hx-R.uz*k*R.hw/3,R.e1+0.6,R.r.hz+R.ux*k*R.hw/3);}});
    {const pe=pts(edge,0xfff2c0,5),pt=pts(thr,0x6dff7a,5);if(window.FSUN){FSUN.reflPts(pe,0.9);FSUN.reflPts(pt,0.9);}}
    const town=[],r2=rnd(17);(W.feat?W.feat.urban:[]).forEach(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
      const area=(x1-x0)*(z1-z0),n=Math.min(9000,Math.round(area/90000));for(let i=0;i<n;i++){const x=x0+r2()*(x1-x0),z=z0+r2()*(z1-z0);if(inPoly(p,x,z))town.push(x,W.ground(x,z).h+8,z);}});
    (W.feat?W.feat.towns:[]).forEach(t=>{for(let i=0;i<25;i++){const x=t.x+(r2()-0.5)*1500,z=t.z+(r2()-0.5)*1500;town.push(x,W.ground(x,z).h+6,z);}});
    R.townPts=pts(town,0xffd9a0,2.5);
    {const gl=[];for(let i=0;i<town.length;i+=30)gl.push(town[i],town[i+1]-4,town[i+2]);const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(gl),3));
      R.glow=new T.Points(g,new T.PointsMaterial({color:0xff9a3c,size:22,sizeAttenuation:false,map:dot,transparent:true,opacity:0.2,depthWrite:false,blending:T.AdditiveBlending,fog:false}));R.glow.frustumCulled=false;R.glow.visible=false;nightGroup.add(R.glow);}
    R.beacons=W.airports.map(a=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array([a.x+300,a.elev*FT+20,a.z+300]),3));const m=new T.PointsMaterial({color:0xffffff,size:9,sizeAttenuation:false,map:dot,transparent:true,depthWrite:false,fog:false});const p=new T.Points(g,m);nightGroup.add(p);return p;});}

  R.setTime=function(tod){R.tod=tod||"day";const night=tod==="night",dusk=tod==="dusk";nightGroup.visible=night||dusk;if(window.FAIRPORT){FAIRPORT.setDim(night?0.35:dusk?0.75:1);FAIRPORT.setNight(night||dusk);}
    sun.intensity=night?0.05:dusk?0.45:0.95;hemi.intensity=night?0.12:dusk?0.45:0.75;sun.color.setHex(dusk?0xffb27a:0xfff1d8);
    scene.background.setHex(night?0x0a1020:dusk?0x6f7fa8:0x8fb8e2);fog.color.setHex(night?0x0a1020:dusk?0x9a8fa0:0xb4cde6);
    terrMat.color.setScalar(night?0.35:1);farMat.color.setScalar(night?0.35:1);if(waterFx)waterFx.uniforms.uDim.value=night?0.3:dusk?0.7:1;R.baseBg=scene.background.getHex();R.skyColors();if(window.FSKY)FSKY.setTime(R.tod);};
  R.skyColors=function(){const night=R.tod==="night",dusk=R.tod==="dusk",ovc=R.ovc;skyU.hor.value.copy(fog.color);skyU.top.value.setHex(night?0x02050d:dusk?0x34497e:ovc?0x8d98a6:0x2f6cc0);skyU.sunAmt.value=night||ovc?0:dusk?0.7:1;skyU.sunCol.value.setHex(dusk?0xffa060:0xfff1d8);
    if(dusk){skyU.sunDir.value.set(0.9,0.06,0.42).normalize();}else skyU.sunDir.value.copy(sunDir).normalize();treeMat.color.setHex(night?0x0e140d:0x2a3d26);leafMat.color.setHex(night?0x111a0d:0x3f5a2c);};
  /* season: "summer", "winter" or "auto". Winter lays snow over the terrain and photo patches in the shader (snow line, plains, frozen lakes);
     summer repaints the baked terrain colors. "auto" is the original look (late-season grass, snow only on the high peaks). */
  R.setSeason=function(sv){sv=sv==="summer"||sv==="winter"?sv:"auto";R.season=sv;if(GU){GU.uSnow.value=sv==="winter"?1:0;GU.uSnowLine.value=2400;}
    const bake=sv==="summer"?"summer":"winter";if(bake!==season){season=bake;paintFar();buildQueue=[];for(const [k,m] of [...chunks])dropChunk(k,m);}};
  /* pick a season from the lesson: an explicit season, a date, snow in the weather or a freezing field */
  R.seasonFor=function(lesson,o){if(lesson&&(lesson.season==="summer"||lesson.season==="winter"))return lesson.season;
    const d=lesson&&lesson.date?new Date(lesson.date):null;if(d&&!isNaN(d)){const mo=d.getMonth()+1;return mo>=11||mo<=3?"winter":mo>=5&&mo<=9?"summer":"auto";}
    const w=o&&o.weather;if(w&&w.precip&&w.precip.kind==="snow")return "winter";if(o&&o.tempC!=null&&o.tempC<=-2&&(o.mslFt==null||o.mslFt<9000))return "winter";if(o&&o.tempC!=null&&o.tempC>=10)return "summer";return "auto";};
  R.prime=function(x,z,alt){farC.set(x,z);for(let k=0;k<60;k++){if(!updateChunks(x,z,alt))break;}};
  R.frame=function(sim,dt){const p=sim.pos;{const now=performance.now();adapt(Math.min(1,(now-lastReal)/1000));lastReal=now;}
    GU&&(GU.uTime.value=performance.now()/1000%3600);
    {const gh=W.ground(p[0],p[2]).h,hh=p[1]-gh;const real=R.q.fx>=2&&sun.intensity>0.3;shadow.visible=hh<120&&R.view!=="cockpit"&&!real;
      if(real){const dn=sunDir.clone().normalize(),k=Math.min(hh,600)/dn.y,cx=p[0]-dn.x*k*0.5,cy=p[1]-dn.y*k*0.5,cz=p[2]-dn.z*k*0.5,half=Math.min(300,28+0.55*k);
        sun.target.position.set(cx,cy,cz);sun.target.updateMatrixWorld();sun.position.set(cx+dn.x*500,cy+dn.y*500,cz+dn.z*500);const sc=sun.shadow.camera;sc.left=sc.bottom=-half;sc.right=sc.top=half;sc.updateProjectionMatrix();}if(shadow.visible){shadow.position.set(p[0],gh+0.2,p[2]);shadow.rotation.z=-sim.out.hdgT*Math.PI/180;shadow.material.opacity=Math.max(0,1-hh/120);}}
    plane.position.set(p[0],p[1]-0.12,p[2]);plane.quaternion.set(sim.q[1],sim.q[2],sim.q[3],sim.q[0]);
    const cockpitView=R.view==="cockpit";own.animate(sim,dt,cockpitView);if(window.FCOCK3D){FCOCK3D.lights(sim,own);FCOCK3D.frame(sim,dt,own,cockpitView,R);}
    if(cockpitView){eye.set(own.eye[0],own.eye[1],own.eye[2]).applyQuaternion(plane.quaternion).add(plane.position);cam.position.copy(eye);cam.quaternion.copy(plane.quaternion);cam.rotateY(R.lookYaw);cam.rotateX(-0.07+R.lookPitch);
      const st=sim.out.stalled>0.05||(sim.aero&&sim.aero.alpha>sim.aero.crit-0.03&&!sim.wow);if(st){const k=0.004*(1+sim.out.stalled*3);cam.rotateX((Math.random()-0.5)*k);cam.rotateZ((Math.random()-0.5)*k);}
      const tq=(sim.wind.turb||0)+(sim.lee||0)*2;if(tq)cam.rotateZ((Math.random()-0.5)*0.0015*tq);cam.fov=68*(R.zoom||1);}
    else{const sp=Math.hypot(sim.vel[0],sim.vel[2]);const hdg=sp>3?Math.atan2(sim.vel[0],-sim.vel[2]):sim.out.hdgT*Math.PI/180;
      const a=hdg+Math.PI+R.chaseYaw+R.lookYaw,d=R.chaseDist;cam.position.set(plane.position.x+Math.sin(a)*d,plane.position.y+3.5+R.lookPitch*-20,plane.position.z-Math.cos(a)*d);
      const gh=W.ground(cam.position.x,cam.position.z).h+1.5;if(cam.position.y<gh)cam.position.y=gh;cam.up.set(0,1,0);look.copy(plane.position);cam.lookAt(look);cam.fov=55*(R.zoom||1);}
    cam.updateProjectionMatrix();
    farC.set(p[0],p[2]);R.pending=updateChunks(p[0],p[2],p[1]-sim.fieldElev);if(window.FAIRPORT)FAIRPORT.update(p[0],p[2]);
    if(Math.hypot(p[0]-cloudC[0],p[2]-cloudC[1])>18000&&cloudCfg)buildClouds(p[0],p[2]);
    /* inside a cloud layer the world disappears */
    decks.forEach(d=>{d.b.position.x=d.t.position.x=cam.position.x;d.b.position.z=d.t.position.z=cam.position.z;});
    if(precipPts.visible){const below=R.imcBase==null||cam.position.y<R.imcBase+300;precipPts.visible=true;pMat.visible=below;precipStep(dt,cam.position,sim.vel);}
    if(R.imcBands&&R.imcBands.length&&R.baseFog){const y=cam.position.y,inCloud=R.imcBands.some(b=>y>b[0]&&y<b[1]);fog.near=inCloud?1:R.baseFog[0];fog.far=inCloud?60:R.baseFog[1];scene.background.setHex(inCloud?(R.cloudBg?R.cloudBg():R.tod==="night"?0x1a1f28:0xc3c8cd):(R.baseBg||0xa9b6c4));}
    R.inCloud=!!(R.imcBands&&R.imcBands.some(b=>cam.position.y>b[0]&&cam.position.y<b[1]));
    if(!R.inCloud&&R.baseFog){if(R.q.fx>=1&&R.hazeBeta){fog.near=-R.hazeBeta;fog.far=Math.max(0,cam.position.y-W.ground(cam.position.x,cam.position.z).h);}else{fog.near=R.baseFog[0];fog.far=R.baseFog[1];}}const wv=sim.windAt(5);const ws=Math.hypot(wv[0],wv[2]);socks.forEach(s=>{s.rotation.y=Math.atan2(-wv[0],-wv[2])+Math.PI;s.rotation.x=-(Math.PI/2)*(1-Math.min(1,ws/7.7))*0.9;});
    const tl=(window.FATC&&FATC.trafficList())||[];while(trafficMeshes.length<tl.length)trafficMeshes.push(trafficMesh());
    trafficMeshes.forEach((m0,i)=>{const t=tl[i];let m=m0;if(t&&window.FJETS)m=FJETS.fit(trafficMeshes,i,t,scene,trafficMesh,T);m.visible=!!t;if(t){m.position.set(t.x,t.y+1.05,t.z);m.rotation.order="YXZ";m.rotation.set(t.pitch||0,-t.hdg,-(t.bank||0));m.userData.p.animate(TRF,dt,false);}});
    if(R.beacons&&nightGroup.visible){const ph=(performance.now()/1000)%2;R.beacons.forEach(b=>{b.material.color.setHex(ph<0.9?0xffffff:ph<1.1?0x000000:0x2bff6a);b.material.opacity=ph>0.9&&ph<1.1?0:1;});}
    R.lightGunTick(cam.position);    vgsiUpdate(cam.position);sky.position.copy(cam.position);sky.visible=!(R.imcBase!=null&&R.inCloud);
    labels.forEach(l=>{const d=l.position.distanceTo(cam.position);l.visible=R.labels&&d<(l.userData.town?22000:45000)&&d>1500;});
    if(window.FSKY)FSKY.frame(cam.position);
    if(window.FSUN)FSUN.frame(sim,dt);
    renderer.render(scene,cam);
    if(cockpitView){own.cockpit.position.copy(plane.position);own.cockpit.quaternion.copy(plane.quaternion);cHemi.intensity=hemi.intensity;cHemi.color.copy(hemi.color);cHemi.groundColor.copy(hemi.groundColor);cSun.intensity=sun.intensity;own.cabinLight(Math.min(1,hemi.intensity/0.75));cSun.color.copy(sun.color);cSun.position.copy(sunDir);
      const n=cam.near;cam.near=0.02;cam.updateProjectionMatrix();renderer.autoClear=false;renderer.clearDepth();renderer.render(cockScene,cam);renderer.autoClear=true;cam.near=n;cam.updateProjectionMatrix();}};
  if(window.FSKY){FSKY.init(T,W,scene,R);FSKY.setFx(R.q.fx);FSKY.setTime(R.tod||"day");}
  /* sim-sky.js (FSUN) takes over sun, sky, lighting, clouds, wet and snow; it needs these closure objects */
  R._sky={sky,skyU,sun,sunDir,hemi,fog,scene,terrMat,farMat,get waterFx(){return waterFx;},nightGroup,treeMat,leafMat,cam,get plane(){return plane;},invalidateClouds:()=>{cloudC=[1e9,1e9];}};if(window.FSUN)FSUN.init(R);
  return R;
};
})();
