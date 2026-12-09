/* Ground School flight simulator: the Denver skyline (Three.js r128).
   Real tall buildings from terrain/skyline.json (name, height, position, source per building), modeled as merged
   geometry on the real terrain, plus procedural low and mid-rise filler on the downtown street grid, the Denver
   Tech Center corridor and Cherry Creek North. One lit-window texture is shared by everything; each district is
   one merged mesh in two levels of detail (simple boxes, and boxes with setbacks, crowns and spires).
   Quality follows the sim's effects level (R.q.fx): 0 Low = simple boxes, shorter range; 1 Medium = detailed tops;
   2 High = detailed tops, longer range, blinking obstruction lights. Haze comes from the shared fog patch in sim-gfx.js.
   Everything here is hooked from sim-world.js: FSKY.load, FSKY.init, FSKY.setFx, FSKY.setTime, FSKY.frame. */
(function(){
"use strict";
const S={};window.FSKY=S;
const FT=0.3048,BAY=3.2,TB=8,TF=16,CELL=32;
let T=null,W=null,scene=null,R=null,data=null,root=null,districts=[],lights=null,blink=null,mat=null,dayTex=null,nightTex=null;
let q=1,tod="day",lastBuilt=null;
S.q=function(){return q;};
S.load=async function(url){try{const r=await fetch(url);data=r.ok?await r.json():null;}catch(e){data=null;}return data;};
function rng(seed){let a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function hstr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const TINT={"granite":[0.80,0.68,0.62],"brown-concrete":[0.62,0.50,0.42],"blue-green":[0.62,0.78,0.83],"bronze":[0.78,0.66,0.54],"gray":[0.74,0.77,0.80],"tan":[0.82,0.76,0.66]};
const FILLC=[[0.76,0.58,0.50],[0.82,0.78,0.70],[0.72,0.76,0.80],[0.66,0.78,0.83],[0.84,0.83,0.80],[0.76,0.70,0.62]];
/* ---------- textures: 8 bays by 16 floors, 32 px per cell. The spandrel strip at the bottom of every cell doubles as a solid swatch for roofs. ---------- */
function mkCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
function textures(){
  const r=rng(99),day=mkCanvas(CELL*TB,CELL*TF),nt=mkCanvas(CELL*TB,CELL*TF),g=day.getContext("2d"),n=nt.getContext("2d");
  g.fillStyle="#f0f0ee";g.fillRect(0,0,day.width,day.height);n.fillStyle="#000";n.fillRect(0,0,nt.width,nt.height);
  for(let rw=0;rw<TF;rw++){const rowP=0.12+0.62*r()*r()+(rw%5===0?0.18:0);
    for(let c=0;c<TB;c++){const x0=c*CELL,y0=rw*CELL,v=118+Math.floor(r()*52);
      g.fillStyle="rgb("+v+","+(v+5)+","+(v+11)+")";g.fillRect(x0,y0,CELL,23);
      g.fillStyle="#e8e8e6";g.fillRect(x0,y0,2,23);if(c===0){g.fillStyle="#fff";g.fillRect(x0,y0,4,23);}
      if(r()<rowP){const w=r(),cr=w<0.62?[255,226,160]:w<0.85?[255,244,214]:[200,222,255],k=0.65+0.35*r();n.fillStyle="rgb("+Math.round(cr[0]*k)+","+Math.round(cr[1]*k)+","+Math.round(cr[2]*k)+")";n.fillRect(x0+3,y0+2,CELL-5,19);}}}
  const a=Math.min(8,R&&R.renderer?R.renderer.capabilities.getMaxAnisotropy():1);
  [day,nt].forEach((cv,i)=>{const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=a;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;if(i)nightTex=t;else dayTex=t;});}
const ROOF_UV=[0.04,0.012];
/* ---------- geometry builder ---------- */
function newG(){return {p:[],n:[],u:[],c:[],i:[]};}
function tri(g,P,UV,N,col){/* P: three [x,y,z]; N: outward normal hint; winding fixed to match N */
  let a=P[0],b=P[1],c=P[2],ua=UV[0],ub=UV[1],uc=UV[2];
  const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  let nx=e1[1]*e2[2]-e1[2]*e2[1],ny=e1[2]*e2[0]-e1[0]*e2[2],nz=e1[0]*e2[1]-e1[1]*e2[0];
  if(nx*N[0]+ny*N[1]+nz*N[2]<0){[b,c]=[c,b];[ub,uc]=[uc,ub];}
  const L=Math.hypot(N[0],N[1],N[2])||1,k=g.p.length/3;
  const pc=col[0].length?[col[P.indexOf(a)],col[P.indexOf(b)],col[P.indexOf(c)]]:[col,col,col];
  [[a,ua],[b,ub],[c,uc]].forEach(([p,u],q)=>{const cc=pc[q];g.p.push(p[0],p[1],p[2]);g.n.push(N[0]/L,N[1]/L,N[2]/L);g.u.push(u[0],u[1]);g.c.push(cc[0],cc[1],cc[2]);});
  g.i.push(k,k+1,k+2);}
function quad(g,P,UV,N,col){const c=col[0].length?col:[col,col,col,col];tri(g,[P[0],P[1],P[2]],[UV[0],UV[1],UV[2]],N,[c[0],c[1],c[2]]);tri(g,[P[0],P[2],P[3]],[UV[0],UV[2],UV[3]],N,[c[0],c[2],c[3]]);}
/* an oriented box. frame: {cx,cz,ex:[x,z],ez:[x,z]}; w along ex, d along ez. opts: win (windowed walls), top (roof face), uo,vo window offsets */
function box(g,F,y0,y1,w,d,col,fh,baseY,o){o=o||{};if(y1<=y0)return;
  const hw=w/2,hd=d/2,L=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]];
  const W2=L.map(l=>[F.cx+l[0]*F.ex[0]+l[1]*F.ez[0],F.cz+l[0]*F.ex[1]+l[1]*F.ez[1]]);
  const roofCol=o.roofCol||[0.40,0.40,0.42];
  for(let k=0;k<4;k++){const A=W2[k],B=W2[(k+1)%4],len=Math.hypot(B[0]-A[0],B[1]-A[1]);
    const nx=(B[1]-A[1])/len,nz=-(B[0]-A[0])/len,N=[nx,0,nz];
    let uA,uB,vA,vB;
    if(o.win===false){uA=uB=ROOF_UV[0];vA=vB=ROOF_UV[1];}
    else{const uo=o.uo!=null?o.uo:((hstr("u"+k+F.cx)>>>0)%100)/100;uA=uo+(k%2?0:0);uB=uA+len/(BAY*TB);vA=(y0-baseY)/fh/TF;vB=(y1-baseY)/fh/TF;}
    const UV=o.win===false?[[uA,vA],[uB,vA],[uB,vA],[uA,vA]]:[[uA,vA],[uB,vA],[uB,vB],[uA,vB]];
    const lit=Math.max(-1,Math.min(1,nx*0.536+nz*0.844)),sh=o.win===false?1:1+0.24*lit,gb=o.win===false?1:0.78,gt=o.win===false?1:1.1;
    const cb=[col[0]*sh*gb,col[1]*sh*gb,col[2]*sh*gb],ct=[col[0]*sh*gt,col[1]*sh*gt,col[2]*sh*gt];
    quad(g,[[A[0],y0,A[1]],[B[0],y0,B[1]],[B[0],y1,B[1]],[A[0],y1,A[1]]],UV,N,[cb,cb,ct,ct]);}
  if(o.top!==false)quad(g,W2.map(p=>[p[0],y1,p[1]]),[ROOF_UV,ROOF_UV,ROOF_UV,ROOF_UV],[0,1,0],roofCol);}
/* a four-sided tapered prism (crown, pyramid, mast) */
function frustum(g,F,y0,y1,w0,d0,w1,d1,col,fh,baseY,win){
  const mk=(w,d,y)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(l=>[F.cx+l[0]*F.ex[0]+l[1]*F.ez[0],y,F.cz+l[0]*F.ex[1]+l[1]*F.ez[1]]);
  const B=mk(w0,d0,y0),Tp=mk(w1,d1,y1);
  for(let k=0;k<4;k++){const a=B[k],b=B[(k+1)%4],c=Tp[(k+1)%4],e=Tp[k];const mx=(a[0]+b[0]+c[0]+e[0])/4-(B[0][0]+B[2][0])/2,mz=(a[2]+b[2]+c[2]+e[2])/4-(B[0][2]+B[2][2])/2;
    const uv=win?[[0,(y0-baseY)/fh/TF],[w0/(BAY*TB),(y0-baseY)/fh/TF],[w1/(BAY*TB),(y1-baseY)/fh/TF],[0,(y1-baseY)/fh/TF]]:[ROOF_UV,ROOF_UV,ROOF_UV,ROOF_UV];
    quad(g,[a,b,c,e],uv,[mx,0.3,mz],col);}
  if(w1>0.05)quad(g,Tp,[ROOF_UV,ROOF_UV,ROOF_UV,ROOF_UV],[0,1,0],[0.4,0.4,0.42]);}
/* a half-elliptic vault over the box footprint, axis along ez: the Wells Fargo Center crown */
function vault(g,F,y0,hc,w,d,col,fh,baseY,seg){
  const pts=[];for(let i=0;i<=seg;i++){const t=Math.PI*i/seg;pts.push([Math.cos(t)*w/2,Math.sin(t)*hc]);}
  const world=(lx,lz,y)=>[F.cx+lx*F.ex[0]+lz*F.ez[0],y,F.cz+lx*F.ex[1]+lz*F.ez[1]];
  const dir=(nx,ny)=>{const wx=nx*F.ex[0],wz=nx*F.ex[1];return [wx,ny,wz];};
  for(let i=0;i<seg;i++){const a=pts[i],b=pts[i+1],t=Math.PI*(i+0.5)/seg,n=[Math.cos(t)/(w/2),Math.sin(t)/hc],N=dir(n[0],n[1]);
    const va=(y0+a[1]-baseY)/fh/TF,vb=(y0+b[1]-baseY)/fh/TF,ul=d/(BAY*TB);
    quad(g,[world(a[0],-d/2,y0+a[1]),world(b[0],-d/2,y0+b[1]),world(b[0],d/2,y0+b[1]),world(a[0],d/2,y0+a[1])],[[0,va],[0,vb],[ul,vb],[ul,va]],N,col);}
  for(const sd of[-1,1]){const N=[F.ez[0]*sd,0,F.ez[1]*sd],c0=world(0,sd*d/2,y0);
    for(let i=0;i<seg;i++){const a=pts[i],b=pts[i+1];tri(g,[c0,world(a[0],sd*d/2,y0+a[1]),world(b[0],sd*d/2,y0+b[1])],[[0.5,0],[0.5+a[0]/(BAY*TB),a[1]/fh/TF],[0.5+b[0]/(BAY*TB),b[1]/fh/TF]],N,col);}}}
function toGeo(g){const geo=new T.BufferGeometry();geo.setAttribute("position",new T.BufferAttribute(new Float32Array(g.p),3));geo.setAttribute("normal",new T.BufferAttribute(new Float32Array(g.n),3));
  geo.setAttribute("uv",new T.BufferAttribute(new Float32Array(g.u),2));geo.setAttribute("color",new T.BufferAttribute(new Float32Array(g.c),3));
  geo.setIndex(new T.BufferAttribute(g.p.length/3>65535?new Uint32Array(g.i):new Uint16Array(g.i),1));geo.computeBoundingSphere();return geo;}
function frameOf(cx,cz,azDeg){const A=azDeg*Math.PI/180;return {cx,cz,ex:[Math.sin(A),-Math.cos(A)],ez:[Math.cos(A),Math.sin(A)]};}
function groundMin(F,w,d){let m=1e9;[[0,0],[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{const lx=a*w/2,lz=b*d/2,x=F.cx+lx*F.ex[0]+lz*F.ez[0],z=F.cz+lx*F.ex[1]+lz*F.ez[1];m=Math.min(m,W.ground(x,z).h);});return m;}
/* ---------- one sourced tower ---------- */
function tower(gD,gS,lt,b){
  const [cx,cz]=W.llToXZ(b.lat,b.lon),F=frameOf(cx,cz,b.rotDeg||0),w=b.footprintM[0],d=b.footprintM[1],baseY=groundMin(F,w,d);
  const H=(b.roofFt||b.heightFt)*FT,fh=Math.max(3,H/Math.max(1,b.floors)),tn=TINT[b.glass]||TINT.gray,r=rng(hstr(b.id)),j=0.94+0.1*r();
  const col=[tn[0]*j,tn[1]*j,tn[2]*j],style=(b.roof&&b.roof.style)||"flat",top=baseY+H;
  const skirt=g=>box(g,F,baseY-38,baseY+0.3,w,d,[0.36,0.36,0.36],fh,baseY,{win:false,top:false});
  skirt(gD);skirt(gS);
  /* simple level: one windowed box to the roof */
  box(gS,F,baseY,top,w,d,col,fh,baseY,{uo:0});
  let mastTop=top;
  const g=gD;const BX=(g,F,a,b,ww,dd,c,f,by,o)=>box(g,F,a,b,ww,dd,c,f,by,Object.assign({uo:0},o));
  if(style==="cap"){const hc=Math.min(H*0.17,34),yb=top-hc;BX(g,F,baseY,yb,w,d,col,fh,baseY,{top:false});vault(g,F,yb,hc,w,d,col,fh,baseY,14);}
  else if(style==="step4"){const tiers=[[1,0.82],[0.9,0.88],[0.78,0.93],[0.64,0.97],[0.48,1]];let y=baseY;tiers.forEach(([s,k],i)=>{const y1=baseY+H*k;BX(g,F,y,y1,w*s,d*s,col,fh,baseY,{top:i===tiers.length-1||true});y=y1;});}
  else if(style==="step"){const t=[[1,0.9],[0.72,0.97],[0.4,1]];let y=baseY;t.forEach(([s,k])=>{const y1=baseY+H*k;BX(g,F,y,y1,w*s,d*s,col,fh,baseY,{});y=y1;});}
  else if(style==="pyramid"){const y1=baseY+H*0.8;BX(g,F,baseY,y1,w,d,col,fh,baseY,{top:false});frustum(g,F,y1,top,w,d,w*0.08,d*0.08,col,fh,baseY,true);}
  else{BX(g,F,baseY,top,w,d,col,fh,baseY,{});const ph=Math.min(9,3+H*0.012);BX(g,F,top,top+ph,w*0.5,d*0.5,[0.5,0.5,0.52],fh,baseY,{win:false});}
  if(b.spireFt){const sp=b.spireFt*FT,y1=baseY+sp,y0=style==="flat"||style==="spire"?top+Math.min(9,3+H*0.012):top;frustum(g,F,y0,y1,2.4,2.4,0.3,0.3,[0.55,0.55,0.58],fh,baseY,false);mastTop=y1;}
  else if(style==="flat"||style==="spire")mastTop=top+Math.min(9,3+H*0.012);
  if(b.heightFt>=200)lt.push({x:cx,y:mastTop+0.5,z:cz,h:b.heightFt,tall:b.heightFt>=450});}
/* ---------- filler: seeded blocks on a street grid ---------- */
function filler(gD,gS,spec,gridAz,sourced){
  const [cx,cz]=W.llToXZ(spec.center[0],spec.center[1]),az=spec.rotDeg!=null?spec.rotDeg:gridAz,F0=frameOf(cx,cz,az),r=rng(spec.seed),P=spec.pitchM,nu=Math.floor(spec.halfM[0]*1.3/P),nv=Math.floor(spec.halfM[1]*1.3/P),dens=spec.density||0.95;
  for(let i=-nu;i<=nu;i++)for(let k=-nv;k<=nv;k++){const tt=Math.hypot(i*P/spec.halfM[0],k*P/spec.halfM[1]);if(tt>1.3||r()>dens*Math.min(1,Math.max(0.12,(1.3-tt)/0.55)))continue;
    const lx=i*P+(r()-0.5)*8,lz=k*P+(r()-0.5)*8,x=cx+lx*F0.ex[0]+lz*F0.ez[0],z=cz+lx*F0.ex[1]+lz*F0.ez[1];
    const t=Math.min(1,tt),w=P*(0.62+0.26*r()),d=P*(0.62+0.26*r());
    let hit=false;for(const s of sourced){if(Math.hypot(s.x-x,s.z-z)<s.r+Math.hypot(w,d)/2+8){hit=true;break;}}if(hit)continue;
    const ft=spec.minFt+(spec.maxFt-spec.minFt)*Math.min(1,(1-0.5*t)*(0.22+0.78*Math.pow(r(),0.85)))*Math.min(1,(1.3-tt)/0.5+0.45);
    const H=ft*FT,fh=Math.max(3.2,Math.min(4.2,H/Math.max(2,Math.round(H/3.9))));
    const F=frameOf(x,z,az),baseY=groundMin(F,w,d),tn=FILLC[Math.floor(r()*FILLC.length)],j=0.92+0.14*r(),col=[tn[0]*j,tn[1]*j,tn[2]*j],uo=r();
    [gD,gS].forEach(g=>box(g,F,baseY-38,baseY+0.3,w,d,[0.36,0.36,0.36],fh,baseY,{win:false,top:false}));
    [gD,gS].forEach(g=>box(g,F,baseY,baseY+H,w,d,col,fh,baseY,{uo}));
    if(r()<0.35&&H>25)box(gD,F,baseY+H,baseY+H+3.5,w*0.35,d*0.35,[0.5,0.5,0.52],fh,baseY,{win:false});}}
/* ---------- build ---------- */
function disposeAll(){if(root&&root.parent)root.parent.remove(root);if(root)root.traverse(o=>{if(o.geometry)o.geometry.dispose();});root=null;districts=[];lights=null;blink=null;}
S.init=function(T_,W_,scene_,R_){T=T_;W=W_;scene=scene_;R=R_;disposeAll();if(!data||!data.buildings||!W.llToXZ)return;
  if(!dayTex||lastBuilt!==T){textures();mat=null;lastBuilt=T;}
  mat=new T.MeshLambertMaterial({map:dayTex,vertexColors:true,emissive:0xffffff,emissiveMap:nightTex,emissiveIntensity:0});
  root=new T.Group();root.name="skyline";scene.add(root);
  const DKEY={downtown:"downtown",dtc:"dtc",cherrycreek:"cherrycreek",glendale:"cherrycreek",lonetree:"lonetree"},ds={};
  const get=k=>ds[k]||(ds[k]={gD:newG(),gS:newG(),lt:[]});
  const gridAz=data.meta.gridAzimuthDeg||138,sourced={};
  data.buildings.forEach(b=>{const k=DKEY[b.district]||"cherrycreek",D=get(k);try{tower(D.gD,D.gS,D.lt,b);}catch(e){}
    const [x,z]=W.llToXZ(b.lat,b.lon);(sourced[k]||(sourced[k]=[])).push({x,z,r:Math.hypot(b.footprintM[0],b.footprintM[1])/2});});
  (data.meta.fill||[]).forEach(f=>{const k=DKEY[f.id]||f.id,D=get(k);filler(D.gD,D.gS,f,gridAz,sourced[k]||[]);});
  Object.keys(ds).forEach(k=>{const D=ds[k],mk=g=>{const m=new T.Mesh(toGeo(g),mat);m.frustumCulled=true;m.castShadow=false;m.receiveShadow=false;m.visible=false;root.add(m);return m;};
    const dist={key:k,detail:mk(D.gD),simple:mk(D.gS),lights:D.lt};dist.center=dist.simple.geometry.boundingSphere.center.clone();dist.radius=dist.simple.geometry.boundingSphere.radius;districts.push(dist);});
  /* red obstruction lights: steady on towers of 200 ft and up, slow flash on the 450 ft and taller */
  const st=[],fl=[];districts.forEach(d=>d.lights.forEach(l=>(l.tall?fl:st).push(l.x,l.y,l.z)));
  const dot=(()=>{const c=mkCanvas(32,32),g=c.getContext("2d"),gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.4,"rgba(255,255,255,.85)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,32,32);return new T.CanvasTexture(c);})();
  const pts=(arr,size)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(arr),3));const p=new T.Points(g,new T.PointsMaterial({color:0xff2a1c,size,sizeAttenuation:false,map:dot,transparent:true,depthWrite:false,fog:false}));p.frustumCulled=false;p.visible=false;root.add(p);return p;};
  lights=pts(st,4.5);blink=pts(fl,6);
  S.setFx(q);S.setTime(tod);};
S.setFx=function(n){q=Math.max(0,Math.min(2,n|0));};
S.setTime=function(t){tod=t||"day";if(!mat)return;const night=tod==="night",dusk=tod==="dusk";
  mat.emissiveIntensity=night?1:dusk?0.5:0;mat.color.setScalar(night?0.35:dusk?0.75:1);if(lights){lights.visible=night||dusk;blink.visible=night||dusk;}};
S.frame=function(cp){if(!root)return;const range=q===0?32000:q===1?60000:85000,detailR=q===0?0:q===1?20000:32000;let nvis=0;
  for(const d of districts){const dd=Math.hypot(cp.x-d.center.x,cp.z-d.center.z)-d.radius,vis=dd<range,det=vis&&q>0&&dd<detailR;d.detail.visible=det;d.simple.visible=vis&&!det;if(vis)nvis++;}
  if(blink&&blink.visible){const on=q<2||((performance.now()/1000)%1.6)<0.9;blink.material.opacity=on?1:0.12;}
  S.visibleDistricts=nvis;};
/* ---------- helpers for tests and checks ---------- */
S.data=()=>data;
S.bearingFrom=function(x,z,name){const b=data&&data.buildings.find(t=>t.name===name);if(!b)return null;const [bx,bz]=W.llToXZ(b.lat,b.lon),dx=bx-x,dz=bz-z;return {trueBearing:(Math.atan2(dx,-dz)*180/Math.PI+360)%360,distM:Math.hypot(dx,dz),distNM:Math.hypot(dx,dz)/1852,x:bx,z:bz,groundM:W.ground(bx,bz).h};};
S.stats=function(){let tris=0,verts=0;districts.forEach(d=>{tris+=d.detail.geometry.index.count/3;verts+=d.detail.geometry.attributes.position.count;});return {districts:districts.map(d=>({k:d.key,r:Math.round(d.radius),detail:d.detail.visible,simple:d.simple.visible,tri:d.detail.geometry.index.count/3|0,triSimple:d.simple.geometry.index.count/3|0,towers:d.lights.length})),detailTris:tris|0,q,tod};};
})();
