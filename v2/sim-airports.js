/* Airport surroundings: aerial imagery draped on the terrain near each field, buildings, control towers,
   taxiway and approach lighting.
   Imagery: USGS The National Map orthoimagery (public domain), about 1.8 m per pixel.
   Buildings, towers, taxiways: OpenStreetMap contributors (ODbL).
   Approach and runway lighting: FAA Chart Supplement, edition Oct 29 to Dec 24 2026. */
(function(){
"use strict";
const A={};window.FAIRPORT=A;
let T=null,W=null,scene=null,meta=null,feat=null,base="terrain/airports/";
const mats={},imgs={},pending=[];let alphaTex=null;let dim=1;
A.load=async function(b){if(b)base=b;if(!W)W=window.FWORLD;/* boxAt works before init (road clipping at build) */try{meta=await (await fetch(base+"imagery.json")).json();}catch(e){meta=null;}
  try{feat=await (await fetch(base+"features.json")).json();}catch(e){feat=null;}return !!meta;};
A.info=id=>feat&&feat.ap&&feat.ap[id];A.featuresFor=A.info;
A.lighting=id=>feat&&feat.light&&feat.light[id];
function lat(z){return W.T.lat0-z/110574;}
function lon(x,z){return W.T.lon0+x/(111320*Math.cos(lat(z)*Math.PI/180));}
const merc=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360));
/* which imagery boxes touch a rectangle in world x,z */
function boxesFor(x0,z0,x1,z1){if(!meta)return [];const out=[];const la0=lat(z1),la1=lat(z0),lo0=lon(x0,(z0+z1)/2),lo1=lon(x1,(z0+z1)/2);
  for(const [id,m] of Object.entries(meta.ap)){if(m.s>la1||m.n<la0||m.w>lo1||m.e<lo0)continue;out.push(id);}return out;}
A.boxAt=function(x,z){if(!meta)return null;const la=lat(z),lo=lon(x,z);for(const [id,m] of Object.entries(meta.ap))if(la<=m.n&&la>=m.s&&lo>=m.w&&lo<=m.e)return id;return null;};
function alpha(){if(alphaTex)return alphaTex;const c=document.createElement("canvas");c.width=c.height=128;const g=c.getContext("2d");g.fillStyle="#000";g.fillRect(0,0,128,128);
  /* feathered edge so the photo blends into the painted terrain */
  for(let i=0;i<14;i++){const v=Math.round(255*(i+1)/14);g.fillStyle=`rgb(${v},${v},${v})`;const r=6+i*1.2;g.beginPath();if(g.roundRect)g.roundRect(r,r,128-2*r,128-2*r,18);else g.rect(r,r,128-2*r,128-2*r);g.fill();}
  alphaTex=new T.CanvasTexture(c);alphaTex.wrapS=alphaTex.wrapT=T.ClampToEdgeWrapping;return alphaTex;}
function matFor(id){if(mats[id])return mats[id];const m=new T.MeshLambertMaterial({transparent:true,alphaMap:alpha(),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,depthWrite:false});
  m.visible=false;m.color.setScalar(dim);mats[id]=m;if(A.matHook)A.matHook(m,id);
  const im=new Image();im.onload=()=>{const t=new T.Texture(im);t.anisotropy=8;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;m.map=t;m.visible=true;m.needsUpdate=true;
    /* a small copy for sampling roof colors and forests */
    const c=document.createElement("canvas"),k=Math.min(1,768/Math.max(im.width,im.height));c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext("2d");g.drawImage(im,0,0,c.width,c.height);
    let data=null;try{data=g.getImageData(0,0,c.width,c.height).data;}catch(e){}imgs[id]={w:c.width,h:c.height,data};
    pending.splice(0).forEach(f=>f());if(A.onLoad)A.onLoad(id);};
  im.src=base+id+".jpg";return m;}
/* the photo texture coordinate for a world point */
function uvOf(id,x,z){const m=meta.ap[id],la=lat(z),lo=lon(x,z);return [(lo-m.w)/(m.e-m.w),(merc(la)-merc(m.s))/(merc(m.n)-merc(m.s))];}
/* sample the photo: returns [r,g,b] 0-255 or null */
A.sample=function(x,z){const id=A.boxAt(x,z);if(!id||!imgs[id]||!imgs[id].data)return null;const I=imgs[id],[u,v]=uvOf(id,x,z);const px=Math.min(I.w-1,Math.max(0,Math.floor(u*I.w))),py=Math.min(I.h-1,Math.max(0,Math.floor((1-v)*I.h)));const k=(py*I.w+px)*4;return [I.data[k],I.data[k+1],I.data[k+2]];};
/* inside a photo: trees only where the photo shows trees; outside: undefined (the default rule applies) */
A.treeAt=function(x,z){const id=A.boxAt(x,z);if(!id)return undefined;const c=A.sample(x,z);if(!c)return false;const [r,g,b]=c,l=(r+g+b)/765;return l<0.33&&g>r*1.06&&g>=b*0.95;};

/* an overlay that shares the terrain chunk's surface exactly, so it can never float or sink */
A.chunkOverlay=function(chunk,x0,z0,x1,z1){const ids=boxesFor(x0,z0,x1,z1);if(!ids.length)return [];const src=chunk.geometry,pos=src.attributes.position,out=[];
  for(const id of ids){const g=new T.BufferGeometry();g.setAttribute("position",pos);g.setAttribute("normal",src.attributes.normal);g.setIndex(src.index);
    const uv=new Float32Array(pos.count*2);for(let k=0;k<pos.count;k++){const [u,v]=uvOf(id,pos.getX(k),pos.getZ(k));uv[k*2]=u;uv[k*2+1]=v;}g.setAttribute("uv",new T.BufferAttribute(uv,2));g.boundingSphere=src.boundingSphere;
    const m=new T.Mesh(g,matFor(id));m.renderOrder=1;m.receiveShadow=true;scene.add(m);out.push(m);}
  return out;};
A.setDim=function(k){dim=k;Object.values(mats).forEach(m=>m.color.setScalar(k));};

/* ---------- buildings, towers and lights, built when the airplane is near a field ---------- */
const built={};let litDot=null;
function dot(){if(litDot)return litDot;const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d");const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.4,"rgba(255,255,255,.8)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,32,32);litDot=new T.CanvasTexture(c);return litDot;}
function pts(arr,color,size,group){const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(arr),3));const m=new T.PointsMaterial({color,size,sizeAttenuation:false,map:dot(),transparent:true,depthWrite:false,fog:false});const p=new T.Points(g,m);p.frustumCulled=false;group.add(p);return p;}
function shade(c,k){return [Math.min(255,c[0]*k),Math.min(255,c[1]*k),Math.min(255,c[2]*k)];}
function buildBuildings(ap,F,group){const pos=[],col=[],idx=[];let n=0;const push=(x,y,z,c)=>{pos.push(x,y,z);col.push(c[0]/255,c[1]/255,c[2]/255);return n++;};
  for(const b of F.buildings){const P=b.p;if(P.length<3)continue;let gmin=1e9;P.forEach(q=>{gmin=Math.min(gmin,W.ground(q[0],q[1]).h);});const h=b.h,y0=gmin-0.3,y1=gmin+h;
    let cx=0,cz=0;P.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=P.length;cz/=P.length;
    let roof=A.sample(cx,cz)||[150,150,150];const lum=(roof[0]+roof[1]+roof[2])/3;if(lum<60)roof=shade(roof,1.5);
    const wall=b.k==="hangar"?[206,210,214]:b.k==="house"?[196,180,160]:[188,186,180];
    /* walls */
    for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length];const nx=c[1]-a[1],nz=-(c[0]-a[0]);const lit=0.78+0.22*Math.max(-1,Math.min(1,(nx*0.35+nz*0.55)/Math.hypot(nx,nz)));const wc=shade(wall,0.92+0*lit);
      const i0=push(a[0],y0,a[1],wc),i1=push(c[0],y0,c[1],wc),i2=push(c[0],y1,c[1],wc),i3=push(a[0],y1,a[1],wc);idx.push(i0,i1,i2,i0,i2,i3,i0,i2,i1,i0,i3,i2);}
    /* roof */
    let tris;try{tris=T.ShapeUtils.triangulateShape(P.map(q=>new T.Vector2(q[0],q[1])),[]);}catch(e){tris=[];}
    const base=n;P.forEach(q=>push(q[0],y1,q[1],roof));tris.forEach(t=>idx.push(base+t[0],base+t[2],base+t[1],base+t[0],base+t[1],base+t[2]));}
  if(!n)return;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("color",new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));m.castShadow=m.receiveShadow=true;group.add(m);}
function buildTower(t,group){/* control tower: shaft, glass cab, roof and antenna. Height from OpenStreetMap when tagged, otherwise about 25 m. */
  const gh=W.ground(t.x,t.z).h,H=t.h||25,g=new T.Group();g.position.set(t.x,gh,t.z);group.add(g);
  const conc=new T.MeshLambertMaterial({color:0xcfc9bd}),dark=new T.MeshLambertMaterial({color:0x3a3f45});
  const sh=new T.Mesh(new T.CylinderGeometry(2.6,3.2,H-5,10),conc);sh.position.y=(H-5)/2;g.add(sh);
  const deck=new T.Mesh(new T.CylinderGeometry(5.6,4.2,1.2,8),conc);deck.position.y=H-5;g.add(deck);
  const glass=new T.MeshPhongMaterial({color:0x2c4d66,specular:0x99aabb,shininess:80,emissive:0x000000});
  const cab=new T.Mesh(new T.CylinderGeometry(5.6,5.0,3.4,8,1,true),glass);cab.position.y=H-2.7;g.add(cab);
  const roof=new T.Mesh(new T.CylinderGeometry(6.0,5.8,0.8,8),dark);roof.position.y=H-0.6;g.add(roof);
  const ant=new T.Mesh(new T.CylinderGeometry(0.08,0.08,5,6),dark);ant.position.set(1.5,H+2.3,0);g.add(ant);
  const base=new T.Mesh(new T.BoxGeometry(12,4.5,9),conc);base.position.y=2.2;g.add(base);
  g.userData.glass=glass;g.traverse(c=>{if(c.isMesh)c.castShadow=true;});return g;}
function buildMast(t,group){const gh=W.ground(t.x,t.z).h,H=t.h||20;const m=new T.Mesh(t.k==="water"?new T.CylinderGeometry(6,6,8,14):new T.CylinderGeometry(0.4,0.6,H,6),new T.MeshLambertMaterial({color:t.k==="water"?0xd8d8d0:0x9a9ea3}));
  if(t.k==="water"){m.position.set(t.x,gh+H-4,t.z);const leg=new T.Mesh(new T.CylinderGeometry(1.2,1.6,H-8,8),new T.MeshLambertMaterial({color:0xd8d8d0}));leg.position.set(t.x,gh+(H-8)/2,t.z);group.add(leg);}else m.position.set(t.x,gh+H/2,t.z);group.add(m);}
/* approach lighting from the Chart Supplement, laid out along the extended centerline */
function approachLights(ap,group,anim){const L=A.lighting(ap.id);if(!L)return;const steady=[],green=[],reil=[],seq=[];
  W.rws.filter(R=>R.ap===ap).forEach(R=>["le","he"].forEach(end=>{const ident=R.r[end],key=ident.replace(/^0/,""),info=L[ident]||L[key]||L[ident.padStart(2,"0")]||L[ident.padStart(ident.length+1,"0")];if(!info)return;
    const sgn=end==="le"?1:-1,ux=R.ux*sgn,uz=R.uz*sgn,tx=end==="le"?R.lx:R.lx+R.ux*R.len,tz=end==="le"?R.lz:R.lz+R.uz*R.len,ty=end==="le"?R.e0:R.e1,dt=(end==="le"?R.r.ldt:R.r.hdt)*0.3048;
    const thx=tx+ux*dt,thz=tz+uz*dt;/* landing threshold */
    const at=(d,o)=>{const x=thx-ux*d-uz*o,z=thz-uz*d+ux*o;return [x,Math.max(W.ground(x,z).h,ty-2)+1.2,z];};
    const bar=(d,half,step,arr)=>{for(let o=-half;o<=half+0.01;o+=step)arr.push(...at(d,o));};
    if(info.app.includes("REIL")){[-1,1].forEach(sd=>reil.push(...at(0,sd*(R.hw+12))));}
    if(info.app.some(a=>/^(MALSR|MALSF|MALS|SSALR|SSALF|SSALS)$/.test(a))){/* 1,400 ft: 5-light bars every 200 ft, a crossbar at 1,000 ft */
      for(let d=61;d<=427;d+=61)bar(d,2.1,1.05,steady);bar(305,10,1.05,steady);
      if(/R$/.test(info.app.find(a=>/^(MALSR|SSALR)$/.test(a))||""))for(let k=0;k<5;k++)seq.push([at(488+k*61,0)]);/* runway alignment flashers, 1,600 to 2,400 ft */
      else if(info.app.some(a=>/^(MALSF|SSALF)$/.test(a)))for(let k=0;k<3;k++)seq.push([at(427-k*61,0)]);}
    if(info.app.some(a=>/^ALSF[12]$/.test(a))){for(let d=30;d<=732;d+=30)bar(d,2.1,1.05,steady);bar(305,15,1.05,steady);[-1,1].forEach(sd=>{for(let o=0;o<6;o++)green.push(...at(-0.5,sd*(R.hw+3+o*3)));});for(let k=0;k<15;k++)seq.push([at(762-k*30,0)]);}
    if(info.app.includes("ODALS")){for(let k=0;k<5;k++)seq.push([at(457-k*91,0)]);[-1,1].forEach(sd=>seq.push([at(0,sd*(R.hw+12))]));}
    if(info.tdzl){/* touchdown zone lights: barrettes either side of the centerline, first 3,000 ft */for(let d=-30;d>=-900;d-=30)[-1,1].forEach(sd=>{for(let o=0;o<3;o++)steady.push(...at(d,sd*(11+o*1.5)));});}
  }));
  const grp=new T.Group();grp.userData.night=true;group.add(grp);
  if(steady.length)pts(steady,0xfff3d6,5,grp);if(green.length)pts(green,0x5dff8a,5,grp);
  const reilP=reil.length?pts(reil,0xffffff,9,grp):null;
  const seqP=seq.map(s=>pts(s.flat(),0xffffff,9,grp));
  anim.push(t=>{if(reilP)reilP.visible=(t%1.0)<0.08;const k=Math.floor((t*2)%1*Math.max(1,seqP.length));seqP.forEach((p,i)=>p.visible=i===k);});}
function taxiLights(F,group){if(!F.taxi||!F.taxi.length)return;const arr=[];
  F.taxi.forEach(tw=>{const P=tw.p,hw=(tw.w||15)/2+1;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;const ux=dx/L,uz=dz/L,n=Math.max(1,Math.round(L/45));
    for(let k=0;k<n;k++){const x=a[0]+dx*k/n,z=a[1]+dz*k/n,y=W.ground(x,z).h+0.5;[-1,1].forEach(sd=>arr.push(x-uz*hw*sd,y,z+ux*hw*sd));}}});
  const grp=new T.Group();grp.userData.night=true;group.add(grp);pts(arr,0x3f7bff,4,grp);}
function build(ap){const F=A.info(ap.id);const group=new T.Group();scene.add(group);const anim=[];const o={group,anim,towers:[]};
  const DB=window.FBLDG&&FBLDG.handles(ap.id);/* detailed buildings and tower (sim-kapa-bldg.js) */
  if(F){if(!DB)buildBuildings(ap,F,group);const flood=[];(F.towers||[]).forEach(t=>{if(t.k==="ctl"){if(!DB)o.towers.push(buildTower(t,group));}else if(t.k==="pole"){const gh=W.ground(t.x,t.z).h,H=t.h||15;const m=new T.Mesh(new T.CylinderGeometry(0.18,0.28,H,6),new T.MeshLambertMaterial({color:0x8d9196}));m.position.set(t.x,gh+H/2,t.z);group.add(m);const hd=new T.Mesh(new T.BoxGeometry(1.6,0.5,0.8),new T.MeshLambertMaterial({color:0x5d6166}));hd.position.set(t.x,gh+H,t.z);group.add(hd);flood.push(t.x,gh+H-0.3,t.z);}else buildMast(t,group);});
    if(flood.length){const fg=new T.Group();fg.userData.night=true;group.add(fg);pts(flood,0xffd9a0,14,fg);}if(!(window.FKFIELD&&FKFIELD.ownsTaxiLights(ap.id)))taxiLights(F,group);}
  approachLights(ap,group,anim);if(F&&DB)FBLDG.build(ap,F,o,{T,W,A,buildBuildings,buildTower});built[ap.id]=o;applyNight(o);return o;}
let night=false;
function applyNight(o){o.group.traverse(c=>{if(c.userData.night)c.visible=night;});o.towers.forEach(t=>t.userData.glass.emissive.setHex(night?0x3a3320:0x000000));
  o.group.traverse(c=>{if(c.userData.basic&&c.material)c.material.color.setScalar(night?0.3:1);});if(o.onNight)o.onNight(night);}
A.setNight=function(on){night=on;Object.values(built).forEach(applyNight);};
A.init=function(t,w,sc){T=t;W=w;scene=sc;Object.keys(built).forEach(k=>{delete built[k];});Object.keys(mats).forEach(k=>delete mats[k]);};
A.update=function(x,z){if(!W||!W.airports)return;const t=performance.now()/1000;
  for(const ap of W.airports){const d=Math.hypot(ap.x-x,ap.z-z);if(d<22000&&!built[ap.id]){if(meta&&meta.ap[ap.id]&&!imgs[ap.id]){matFor(ap.id);continue;}build(ap);}
    else if(d>32000&&built[ap.id]){const o=built[ap.id];if(o.dispose)o.dispose();scene.remove(o.group);o.group.traverse(c=>{if(c.geometry)c.geometry.dispose();});delete built[ap.id];}}
  Object.values(built).forEach(o=>o.anim.forEach(f=>f(t)));};
})();
