/* Detailed airport buildings, control tower and ramp for selected fields (FBLDG). Centennial (KAPA) was the first field; the others are
   listed in FBLDG.fields with their sources in notes/FIELDS.md.
   Building footprints, types, levels, aprons, windsock, fuel points and storage tanks: OpenStreetMap contributors (ODbL),
   processed into terrain/airports/detail-KAPA.json. Roof colors are sampled from the USGS photo, as before.
   Tower: Centennial ATCT, opened 1985, about 150 ft tall (NATCA facility spotlight, 2013); rotating beacon on the tower
   ("TWR/BCN" on the FAA airport diagram AL-5715). The cab shape, shaft, base building and colors are not sourced: they are
   plausible simulator choices (see notes/SIM.md).
   Quality: High (fx 2) full facades, details, parked airplanes and lights; Medium (fx 1) textured facades and roof forms only;
   Low (fx 0) the original extruded boxes from sim-airports.js.
   To add a field: put a data file next to features.json and an entry in FBLDG.fields with its tower table.
   Only the nearest one or two listed fields within B.LOAD of the airplane get the detailed build; farther fields keep the simple boxes
   (sim-airports.js) until the airplane comes close. Data files are fetched when a field is first needed. */
(function(){
"use strict";
const B={};window.FBLDG=B;
const BASE="terrain/airports/";
/* one entry per field: data file plus the tables the builder needs. Heights in meters. */
B.fields={
  KAPA:{data:"detail-KAPA.json",
    tower:{h:45.7,/* 150 ft, NATCA 2013. 123atc.com lists about 175 ft; the NATCA figure is used */
      facets:8,shaftR:3.5,subR:5.4,cabRb:5.7,cabRt:6.5,cabH:4.4,roofH:0.9,subH:3.0,face:-Math.PI/2,/* a facet faces west, toward the runways */
      conc:0xd6cdbd,trim:0x7b6a58,roof:0x33383d,
      base:{w:24,d:14,h:7.4,off:[12,6]},beacon:true},
    parked:20,ramps:["GA Ramp","Alpha Ramp","Delta Ramp","Customs Ramp"],name:"CENTENNIAL AIRPORT"}
};
/* a plausible generic tower for a towered field without sourced dimensions (SIM values; only the height may be sourced) */
B.genericTower=h=>({h,facets:8,shaftR:2.6,subR:4.2,cabRb:4.4,cabRt:5.0,cabH:3.8,roofH:0.8,subH:2.6,face:0,conc:0xcfc8bb,trim:0x6f6658,roof:0x34393e,
  base:{w:16,d:11,h:4.2,off:[10,4]},beacon:false,generic:true});
B.LOAD=18000;B.UNLOAD=24000;
/* other fields (notes/FIELDS.md). Tower heights: KCOS from the OSM height tag (50 m); the others have no sourced height and use a plausible
   generic tower (SIM). parked: number of parked airplanes on High; segCircle: the 5010 record lists a segmented circle. */
Object.assign(B.fields,{
  KBJC:{data:"detail-KBJC.json",tower:B.genericTower(32)/* SIM height; opened 2012, about 50 ft taller than the 1966 tower (CBS Denver, 8 Feb 2012) */,parked:14,segCircle:true,name:"ROCKY MOUNTAIN METROPOLITAN AIRPORT"},
  KEIK:{data:"detail-KEIK.json",parked:8,segCircle:true},
  KCOS:{data:"detail-KCOS.json",tower:Object.assign(B.genericTower(50),{cabRb:5.4,cabRt:6.2,cabH:4.4,shaftR:3.4,subR:5.0})/* 50 m: OSM height tag; shape SIM */,parked:10,name:"COLORADO SPRINGS AIRPORT",airliners:true},
  KLXV:{data:"detail-KLXV.json",parked:4,segCircle:true},
  KFNL:{data:"detail-KFNL.json",parked:10,segCircle:true},
  KBDU:{data:"detail-KBDU.json",parked:12,segCircle:true},
  KFTG:{data:"detail-KFTG.json",tower:B.genericTower(28)/* SIM height */,parked:8},
  KASE:{data:"detail-KASE.json",tower:B.genericTower(26)/* SIM height */,parked:10,segCircle:true,name:"ASPEN-PITKIN COUNTY AIRPORT"},
  KSBS:{data:"detail-KSBS.json",parked:10,segCircle:true,name:"STEAMBOAT SPRINGS"},
  KHDN:{data:"detail-KHDN.json",parked:6,segCircle:true,name:"YAMPA VALLEY AIRPORT"},
  KEGE:{data:"detail-KEGE.json",tower:B.genericTower(25)/* SIM height */,parked:10,segCircle:true,name:"EAGLE COUNTY REGIONAL AIRPORT"},
  KGUC:{data:"detail-KGUC.json",parked:6,segCircle:true,name:"GUNNISON-CRESTED BUTTE REGIONAL AIRPORT"},
  KMTJ:{data:"detail-KMTJ.json",parked:8,segCircle:true,name:"MONTROSE REGIONAL AIRPORT"},
  KRIL:{data:"detail-KRIL.json",parked:8,segCircle:true},
  KANK:{data:"detail-KANK.json",parked:6,segCircle:true},
  KGWS:{data:"detail-KGWS.json",parked:6},
  KAEJ:{data:"detail-KAEJ.json",parked:6,segCircle:true},
  KLMO:{data:"detail-KLMO.json",parked:12,segCircle:true},
  KGNB:{data:"detail-KGNB.json",parked:6,segCircle:true}
});
const data={};
function load(id){const f=B.fields[id];if(!f||data[id]!==undefined)return;data[id]=null;
  fetch(BASE+f.data).then(r=>r.ok?r.json():false).then(d=>{data[id]=d||false;}).catch(()=>{data[id]=false;});}
load("KAPA");/* the home field is fetched at start; the others when the airplane first comes near */
B.handles=id=>!!B.fields[id]&&!B.fields[id].off;
B.stats={};

let T=null,W=null,A=null;
const rnd=(x,z,k)=>{const s=Math.sin(x*12.9898+z*78.233+(k||0)*37.719)*43758.5453;return s-Math.floor(s);};
const lvl=()=>{const R=W&&W.R;return R&&R.q?R.q.fx:1;};
/* which listed fields may have the detailed build now: the nearest one or two within B.LOAD (kept until B.UNLOAD) */
const near={};let nearT=-1;
function nearCheck(t){if(t-nearT<1)return;nearT=t;const R=W&&W.R,s=window.GS&&GS.sim&&GS.sim._sim?GS.sim._sim():null;const p=s&&s.pos?[s.pos[0],s.pos[2]]:R&&R.cam?[R.cam.position.x,R.cam.position.z]:null;if(!p||!B.cur)return;
  const N=lvl()<1?1:2;const L=Object.values(B.cur).map(f=>({f,d:Math.hypot(f.ap.x-p[0],f.ap.z-p[1])})).sort((a,b)=>a.d-b.d);
  L.forEach((o,i)=>{const id=o.f.ap.id;near[id]=i<N&&(o.d<B.LOAD||(near[id]&&o.d<B.UNLOAD));});}
B.isNear=id=>!!near[id];

/* ---------- shared facade textures (canvas, generated once) ---------- */
const TX={};
function cnv(w,h,f){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");f(g,w,h);return c;}
function texOf(c){const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.minFilter=T.LinearMipmapLinearFilter;return t;}
/* a grid of windows: cols x rows cells of cw x ch meters, window rectangle (fractions, from the floor up) */
function grid(o){const W0=512,H0=512;const map=cnv(W0,H0,(g,w,h)=>{g.fillStyle=o.wall;g.fillRect(0,0,w,h);if(o.under)o.under(g,w,h);
    const cw=w/o.cols,ch=h/o.rows;for(let r=0;r<o.rows;r++)for(let c=0;c<o.cols;c++){const x0=c*cw,yb=h-r*ch;/* canvas y is down; v=0 at the floor */
      const x=x0+o.win[0]*cw,wd=(o.win[1]-o.win[0])*cw,y=yb-o.win[3]*ch,hd=(o.win[3]-o.win[2])*ch;
      const gr=g.createLinearGradient(0,y,0,y+hd);gr.addColorStop(0,o.glass[0]);gr.addColorStop(1,o.glass[1]);g.fillStyle=gr;g.fillRect(x,y,wd,hd);
      if(o.trim){g.strokeStyle=o.trim;g.lineWidth=3;g.strokeRect(x,y,wd,hd);}
      if(o.mull){g.fillStyle=o.mull;for(let k=1;k<o.mullN;k++)g.fillRect(x+wd*k/o.mullN-1.5,y,3,hd);if(o.transom)g.fillRect(x,y+hd*o.transom,wd,2);}
      if(o.cell)o.cell(g,x0,yb-ch,cw,ch,r,c);}
    if(o.over)o.over(g,w,h);});
  const emi=cnv(256,256,(g,w,h)=>{g.fillStyle="#000";g.fillRect(0,0,w,h);const cw=w/o.cols,ch=h/o.rows;let s=o.seed||1;const R=()=>{s=(s*16807)%2147483647;return s/2147483647;};
    for(let r=0;r<o.rows;r++)for(let c=0;c<o.cols;c++){const on=R()<o.lit;if(!on)continue;const x=c*cw+o.win[0]*cw,wd=(o.win[1]-o.win[0])*cw,y=h-r*ch-o.win[3]*ch,hd=(o.win[3]-o.win[2])*ch;
      const k=0.55+0.45*R();g.fillStyle=`rgb(${Math.round(255*k)},${Math.round(214*k)},${Math.round(150*k)})`;g.fillRect(x,y,wd,hd);}});
  return {map:texOf(map),emi:texOf(emi),w:o.cols*o.cw,h:o.rows*o.ch};}
function ribs(g,w,h,step,dark,light){for(let x=0;x<w;x+=step){g.fillStyle=dark;g.fillRect(x,0,2,h);g.fillStyle=light;g.fillRect(x+2,0,2,h);}}
function makeTextures(){if(TX.office)return TX;
  TX.office=grid({cols:4,rows:4,cw:3,ch:3.8,wall:"#cfc7b9",win:[0.04,0.96,0.3,0.92],glass:["#5d7488","#2b3e50"],mull:"#2a3036",mullN:2,lit:0.42,seed:7});
  TX.glass=grid({cols:6,rows:2,cw:1.6,ch:4,wall:"#3a4047",win:[0.04,0.96,0.03,0.97],glass:["#7fa3ae","#3b6271"],mull:"#3a4047",mullN:1,transom:0.72,lit:0.85,seed:11});
  TX.apt=grid({cols:4,rows:4,cw:3.5,ch:3.1,wall:"#d2c4ac",win:[0.28,0.72,0.3,0.82],glass:["#5a6b7a","#2e3b47"],trim:"#efe9df",mull:"#efe9df",mullN:2,lit:0.38,seed:5,
    cell:(g,x,y,cw,ch,r,c)=>{if((r+c)%2===0){g.fillStyle="rgba(70,62,52,.55)";g.fillRect(x+cw*0.2,y+ch*0.78,cw*0.6,ch*0.06);}}});
  TX.house=grid({cols:2,rows:2,cw:4,ch:2.9,wall:"#d3c6b0",win:[0.32,0.68,0.32,0.82],glass:["#56636e","#2a333b"],trim:"#f4f1ea",mull:"#f4f1ea",mullN:2,lit:0.4,seed:3,
    under:(g,w,h)=>{g.fillStyle="rgba(0,0,0,.08)";for(let y=0;y<h;y+=9)g.fillRect(0,y,w,2);}});
  TX.gen=grid({cols:2,rows:2,cw:4.5,ch:4,wall:"#cbc5b9",win:[0,1,0.42,0.78],glass:["#566b7c","#2d3c49"],mull:"#3b4148",mullN:3,lit:0.35,seed:9,
    under:(g,w,h)=>{g.fillStyle="rgba(0,0,0,.07)";for(let x=0;x<w;x+=128)g.fillRect(x,0,3,h);}});
  TX.retail=grid({cols:2,rows:1,cw:4.5,ch:5.5,wall:"#d8cbb5",win:[0.02,0.98,0.02,0.6],glass:["#6f8796","#33434f"],mull:"#2e3338",mullN:3,transom:0.75,lit:0.9,seed:13,
    over:(g,w,h)=>{g.fillStyle="#7a6a58";g.fillRect(0,h*0.12,w,h*0.1);}});
  TX.park=grid({cols:2,rows:2,cw:6,ch:3.2,wall:"#bdb8ae",win:[0,1,0.35,0.95],glass:["#2b2c2e","#1d1e20"],lit:0.6,seed:17,
    cell:(g,x,y,cw,ch)=>{g.fillStyle="#bdb8ae";g.fillRect(x,y,cw*0.06,ch);}});
  /* warehouse: tilt-up concrete panels with a dock door in every 15 m */
  {const c=cnv(512,512,(g,w,h)=>{g.fillStyle="#d3ccbf";g.fillRect(0,0,w,h);g.fillStyle="rgba(0,0,0,.12)";for(let x=0;x<w;x+=w/4)g.fillRect(x,0,3,h);g.fillRect(0,h*0.06,w,3);
      const dx=w*0.08,dw=w*0.24,dh=h*0.4;g.fillStyle="#8e9399";g.fillRect(dx,h-dh,dw,dh);g.fillStyle="rgba(0,0,0,.18)";for(let y=h-dh;y<h;y+=10)g.fillRect(dx,y,dw,2);
      g.fillStyle="#3b3f44";g.fillRect(dx-6,h-dh-8,dw+12,8);g.fillStyle="#6d6f72";g.fillRect(w*0.6,h-h*0.3,w*0.07,h*0.3);});
    const e=cnv(128,128,(g,w,h)=>{g.fillStyle="#000";g.fillRect(0,0,w,h);g.fillStyle="#ffe2a8";g.fillRect(w*0.17,h*0.55,w*0.06,h*0.03);});
    TX.whse={map:texOf(c),emi:texOf(e),w:15,h:10};}
  /* metal siding: ribbed panels, 4 m tile */
  {const c=cnv(256,256,(g,w,h)=>{g.fillStyle="#d7dadb";g.fillRect(0,0,w,h);ribs(g,w,h,20,"rgba(0,0,0,.13)","rgba(255,255,255,.18)");g.fillStyle="rgba(0,0,0,.18)";g.fillRect(0,h-6,w,6);});TX.siding={map:texOf(c),w:4,h:4};}
  /* sliding hangar door: one 5 m panel, full door height (v 0..1) */
  {const c=cnv(256,512,(g,w,h)=>{g.fillStyle="#e2e4e4";g.fillRect(0,0,w,h);ribs(g,w,h,16,"rgba(0,0,0,.10)","rgba(255,255,255,.15)");
      g.fillStyle="rgba(0,0,0,.45)";g.fillRect(0,0,5,h);g.fillRect(w-3,0,3,h);g.fillStyle="rgba(0,0,0,.2)";g.fillRect(0,h*0.5,w,4);g.fillStyle="#3d4146";g.fillRect(0,h-10,w,10);g.fillRect(0,0,w,6);});TX.door={map:texOf(c),w:5,h:1};}
  /* T-hangar door bay: 13 m bay with a bifold door, v 0..1 over the wall height */
  {const c=cnv(512,256,(g,w,h)=>{g.fillStyle="#d9dcdc";g.fillRect(0,0,w,h);const p=w*0.035;g.fillStyle="#9ea3a8";g.fillRect(0,0,p,h);g.fillRect(0,0,w,h*0.12);
      g.fillStyle="#e6e8e8";g.fillRect(p,h*0.12,w-p,h*0.88);g.fillStyle="rgba(0,0,0,.09)";for(let y=h*0.12;y<h;y+=9)g.fillRect(p,y,w-p,2);
      g.fillStyle="rgba(0,0,0,.32)";g.fillRect(p,h*0.55,w-p,3);for(let k=1;k<6;k++)g.fillRect(p+(w-p)*k/6,h*0.12,2,h*0.88);g.fillStyle="#44484c";g.fillRect(0,h-6,w,6);});TX.thang={map:texOf(c),w:13,h:1};}
  return TX;}
const MAT={};
function mats(){if(MAT.office)return MAT;makeTextures();
  const m=(k,emi)=>{const t=TX[k];MAT[k]=new T.MeshLambertMaterial({map:t.map,vertexColors:true,emissiveMap:emi&&t.emi?t.emi:null,emissive:0x000000});MAT[k].userData={emi:!!(emi&&t.emi)};};
  ["office","glass","apt","house","gen","retail","park","whse"].forEach(k=>m(k,true));["siding","door","thang"].forEach(k=>m(k,false));
  MAT.flat=new T.MeshLambertMaterial({vertexColors:true});MAT.flat2=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  return MAT;}

/* ---------- small geometry helpers: non-indexed triangle soups with uv and color ---------- */
function geo(){return {p:[],u:[],c:[]};}
function tri(g,a,b,c,ua,ub,uc,col,ref){if(ref){const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(n[0]*ref[0]+n[1]*ref[1]+n[2]*ref[2]<0){const t=b;b=c;c=t;const tu=ub;ub=uc;uc=tu;}}
  g.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);g.u.push(ua?ua[0]:0,ua?ua[1]:0,ub?ub[0]:0,ub?ub[1]:0,uc?uc[0]:0,uc?uc[1]:0);g.c.push(col[0],col[1],col[2],col[0],col[1],col[2],col[0],col[1],col[2]);}
function quad(g,a,b,c,d,ua,ub,uc,ud,col,ref){tri(g,a,b,c,ua,ub,uc,col,ref);tri(g,a,c,d,ua,uc,ud,col,ref);}
function toMesh(g,mat,shadow){if(!g.p.length)return null;const bg=new T.BufferGeometry();bg.setAttribute("position",new T.Float32BufferAttribute(g.p,3));bg.setAttribute("uv",new T.Float32BufferAttribute(g.u,2));
  bg.setAttribute("color",new T.Float32BufferAttribute(g.c,3));bg.computeVertexNormals();bg.computeBoundingSphere();const m=new T.Mesh(bg,mat);if(shadow){m.castShadow=true;m.receiveShadow=true;}return m;}
function box(g,cx,y0,cz,sx,sy,sz,ry,col){const c=Math.cos(ry),s=Math.sin(ry),P=(x,y,z)=>[cx+x*c+z*s,y0+y,cz-x*s+z*c];const hx=sx/2,hz=sz/2;
  const v=[P(-hx,0,-hz),P(hx,0,-hz),P(hx,0,hz),P(-hx,0,hz),P(-hx,sy,-hz),P(hx,sy,-hz),P(hx,sy,hz),P(-hx,sy,hz)];const ctr=[cx,y0+sy/2,cz];
  const F=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7],[0,3,2,1]];F.forEach(f=>{const a=v[f[0]],b=v[f[1]],cc=v[f[2]],d=v[f[3]];const ref=[(a[0]+cc[0])/2-ctr[0],(a[1]+cc[1])/2-ctr[1],(a[2]+cc[2])/2-ctr[2]];quad(g,a,b,cc,d,null,null,null,null,col,ref);});}
function cyl(g,cx,y0,cz,r,h,seg,col,cap){for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2;const p0=[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],p1=[cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r];
    const q0=[p0[0],y0+h,p0[2]],q1=[p1[0],y0+h,p1[2]];const ref=[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)];quad(g,p0,p1,q1,q0,null,null,null,null,col,ref);
    if(cap!==false)tri(g,[cx,y0+h,cz],q0,q1,null,null,null,cap||col,[0,1,0]);}}
const C=(hex,k)=>{k=k||1;return [((hex>>16)&255)/255*k,((hex>>8)&255)/255*k,(hex&255)/255*k];};
const C3=(c,k)=>[Math.min(1,c[0]/255*k),Math.min(1,c[1]/255*k),Math.min(1,c[2]/255*k)];

/* merge the meshes of a group into one mesh per material (fewer draw calls) */
function mergeGroup(g){g.updateMatrixWorld(true);const inv=new T.Matrix4().copy(g.matrixWorld).invert();const by=new Map();
  g.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh){const l=by.get(m.material)||[];l.push(m);by.set(m.material,l);}});
  by.forEach((list,mat)=>{if(list.length<2)return;const names=["position","normal","uv","color"].filter(n=>list.every(m=>m.geometry.attributes[n]||(n==="normal")));const arr={};names.forEach(n=>arr[n]=[]);
    list.forEach(m=>{let ge=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();ge.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));if(!ge.attributes.normal)ge.computeVertexNormals();
      names.forEach(n=>{const a=ge.attributes[n];for(let i=0;i<a.array.length;i++)arr[n].push(a.array[i]);});ge.dispose();m.parent.remove(m);m.geometry.dispose();});
    const bg=new T.BufferGeometry();names.forEach(n=>bg.setAttribute(n,new T.Float32BufferAttribute(arr[n],n==="uv"?2:3)));bg.computeBoundingSphere();const me=new T.Mesh(bg,mat);me.castShadow=mat.transparent?false:true;g.add(me);});}
/* ---------- 2D helpers ---------- */
function sarea(P){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;}
function inside(P,x,z){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1]+1e-12)+a[0])c=!c;}return c;}
function segD(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;let t=L?((px-a[0])*dx+(pz-a[1])*dz)/L:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t);}
function edgeD(P,x,z){let d=1e9;for(let i=0;i<P.length;i++)d=Math.min(d,segD(x,z,P[i],P[(i+1)%P.length]));return d;}
/* minimum-area bounding rectangle: center, long axis u, half lengths a (along u) >= b, fill ratio */
function obb(P){let best=null;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<0.5)continue;const ux=(q[0]-p[0])/L,uz=(q[1]-p[1])/L;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;P.forEach(r=>{const u=r[0]*ux+r[1]*uz,v=-r[0]*uz+r[1]*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);});
    const ar=(u1-u0)*(v1-v0);if(!best||ar<best.ar){const um=(u0+u1)/2,vm=(v0+v1)/2;best={ar,c:[um*ux-vm*uz,um*uz+vm*ux],u:[ux,uz],a:(u1-u0)/2,b:(v1-v0)/2};}}
  if(!best)return null;if(best.b>best.a){best={ar:best.ar,c:best.c,u:[-best.u[1],best.u[0]],a:best.b,b:best.a};}best.fill=Math.abs(sarea(P))/best.ar;return best;}

/* ---------- the field builder ---------- */
function Field(ap,F,o,ctx,cfg){this.ap=ap;this.F=F;this.o=o;this.ctx=ctx;this.cfg=cfg;this.root=new T.Group();o.group.add(this.root);this.level=-1;this.want=-1;this.wantT=0;this.night=false;this.dyn=[];this.sock=null;}
Field.prototype.clear=function(){const r=this.root;while(r.children.length){const c=r.children.pop();c.traverse(k=>{if(k.geometry)k.geometry.dispose();if(k.isInstancedMesh&&k.dispose)k.dispose();});}this.dyn=[];this.towerGlass=null;this.lights=[];this.doorN=[];this.fallbackGlass=null;};
Field.prototype.build=function(level){load(this.ap.id);const D=data[this.ap.id];this.clear();this.level=level;this.hasData=!!D;const t0=performance.now();
  const ctlT=(this.F.towers||[]).find(t=>t.k==="ctl");
  if(level<=0||!D){/* Low, or the data file is missing: today's boxes and generic tower */
    this.ctx.buildBuildings(this.ap,this.F,this.root);if(ctlT){const g=this.ctx.buildTower(ctlT,this.root);this.fallbackGlass=g.userData.glass;}
    this.genericSock(true);if(this.beaconMoved)this.moveBeacon(false);this.applyNight();B.stats[this.ap.id]={level,ms:Math.round(performance.now()-t0),meshes:this.count()};return;}
  mats();this.D=D;this.prep();this.buildings(level);this.tower(ctlT);this.windsock();this.genericSock(true);if(this.cfg.segCircle)this.segCircle();this.tanks(level);
  if(level>=2){this.ramp();this.airliners();this.vehicles();}
  this.lamps(level);this.genericSock(!(D.sock&&D.sock.length));this.applyNight();
  B.stats[this.ap.id]={level,ms:Math.round(performance.now()-t0),meshes:this.count()};};
Field.prototype.count=function(){let n=0;this.root.traverse(k=>{if(k.isMesh||k.isPoints)n++;});return n;};
Field.prototype.prep=function(){const D=this.D;this.aprons=D.aprons.map(a=>{const P=a.p;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;P.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return {P,r:a.r,bb:[x0,z0,x1,z1]};});
  this.taxi=[];(this.F.taxi||[]).forEach(tw=>{for(let i=0;i<tw.p.length-1;i++)this.taxi.push([tw.p[i],tw.p[i+1]]);});
  this.rws=W.rws.filter(R=>R.ap===this.ap);};
Field.prototype.apronD=function(x,z){let d=1e9;for(const a of this.aprons){const bb=a.bb;if(x<bb[0]-80||x>bb[2]+80||z<bb[1]-80||z>bb[3]+80)continue;if(inside(a.P,x,z))return 0;d=Math.min(d,edgeD(a.P,x,z));}return d;};
Field.prototype.taxiD=function(x,z){let d=1e9;for(const s of this.taxi){if(Math.abs(s[0][0]-x)>400&&Math.abs(s[1][0]-x)>400)continue;d=Math.min(d,segD(x,z,s[0],s[1]));}return d;};
Field.prototype.rwyDir=function(x,z){/* unit vector toward the nearest runway centerline */let best=null,bd=1e9;
  this.rws.forEach(R=>{const a=[R.lx,R.lz],b=[R.lx+R.ux*R.len,R.lz+R.uz*R.len];const d=segD(x,z,a,b);if(d<bd){bd=d;const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;let t=((x-a[0])*dx+(z-a[1])*dz)/L;t=Math.max(0,Math.min(1,t));best=[a[0]+dx*t-x,a[1]+dz*t-z];}});
  if(!best)return [0,0];const L=Math.hypot(best[0],best[1])||1;return [best[0]/L,best[1]/L];};

/* typical heights by type where OpenStreetMap has none (simulator values, see notes) */
function heights(b,k,ob,area){const lv=b.lv;let h=b.h;if(h&&lv&&h/lv>6)h=null;/* e.g. a height tagged in feet without units */
  switch(k){case "th":return {e:h||4.6};
    case "hg":{const s=ob.b*2;return {e:h||(s>=45?12:s>=30?10:s>=20?7.5:6)};}
    case "term":return {e:h||(lv?lv*4+1:8.5)};
    case "fbo":return {e:h||(lv?lv*4+1:area>900?9:7)};
    case "office":return {e:h||(lv?lv*3.8+0.8:area<600?8:12)};
    case "apt":return {e:h?h*0.8:(lv?lv*3.1:9.3)};
    case "house":return {e:h?h*0.7:(lv?lv*2.9:area<120?3:5.4)};
    case "shed":return {e:h||(area>250?4.5:2.7)};
    case "retail":return {e:h||(lv?lv*4.5:6.5)};
    case "whse":return {e:h||9};
    case "park":return {e:h||(lv?lv*3.2:10)};
    default:return {e:h||(area<400?6:8)};}}
const PAL={office:[0xffffff,0xf1e6d4,0xe0e3e6,0xd9c7b0],apt:[0xffffff,0xe8d9c0,0xd8d2c6,0xc9b49a],house:[0xffffff,0xeee2cc,0xdcd6c8,0xc8b79c,0xb9c2c6],gen:[0xffffff,0xeae0cf,0xdedede],
  retail:[0xffffff,0xf0e0c4,0xe2d6c4],whse:[0xffffff,0xece6da,0xdcdcd6],park:[0xffffff],glass:[0xffffff,0xe6f0f2],siding:[0xffffff,0xf2ede0,0xdfe6ea,0xe8e4d8]};
const FAC={office:"office",apt:"apt",house:"house",shed:"house",gen:"gen",retail:"retail",whse:"whse",park:"park",fbo:"glass",term:"glass",hg:"siding",th:"siding"};

Field.prototype.buildings=function(level){const D=this.D,M=MAT,G={};for(const k in TX)G[k]=geo();const roof=geo(),det=geo();this.G=G;this.det=det;this.roof=roof;
  const hi=level>=2;let n=0;
  for(const b of D.buildings){let P=b.p.slice();if(P.length<3)continue;if(sarea(P)>0)P.reverse();const area=Math.abs(sarea(P));const ob=obb(P);if(!ob)continue;
    let gmin=1e9;P.forEach(q=>{gmin=Math.min(gmin,W.ground(q[0],q[1]).h);});
    let cx=0,cz=0;P.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=P.length;cz/=P.length;
    let k=b.k;if(k==="hangar")k=(ob.b*2<=22&&ob.a/ob.b>=3)?"th":"hg";
    else if((k==="office"||k==="gen"||k==="retail")&&area>120&&area<6000&&this.apronD(cx,cz)<45)k="fbo";
    const H=heights(b,k,ob,area),fac=FAC[k]||"gen",tx=TX[fac];
    let rc=A.sample(cx,cz)||[150,150,150];const lum=(rc[0]+rc[1]+rc[2])/3;if(lum<60)rc=[rc[0]*1.5,rc[1]*1.5,rc[2]*1.5];const rcol=C3(rc,1);
    const pal=PAL[fac]||[0xffffff];const tint=C(pal[Math.floor(rnd(cx,cz,1)*pal.length)]);
    const y0=gmin-0.4,eave=gmin+H.e;
    const pitched=(k==="house"||k==="apt"||k==="shed")&&ob.fill>0.78&&ob.b<22;
    if(k==="hg"||k==="th"){this.hangar(P,ob,k,gmin,y0,H.e,rcol,tint,hi,cx,cz);n++;continue;}
    if(pitched){const R=this.rect(ob);this.walls(R,y0,eave,gmin,G[fac],tx,tint);const rise=Math.min(k==="apt"?0.18:0.24,0.3)*ob.b*2*(k==="shed"?0.5:1);
      this.gable(ob,eave,rise,false,rcol,roof,G[fac],tx,tint,gmin,0.45);n++;continue;}
    this.walls(P,y0,eave,gmin,G[fac],tx,tint);this.flatRoof(P,eave,rcol,roof);
    if(k==="term"||k==="fbo"){/* parapet cap and an entrance canopy on the landside */this.parapet(P,eave,det);if(hi||k==="term")this.canopy(P,gmin,cx,cz,det,k==="term");if(k==="term")this.termSign(P,gmin,eave,cx,cz);}
    if(hi&&(k==="office"||k==="whse"||k==="fbo"||k==="gen"||k==="retail")&&area>500)this.hvac(P,ob,eave,det,cx,cz);
    n++;}
  const add=(g,m,sh)=>{const me=toMesh(g,m,sh);if(me)this.root.add(me);return me;};
  for(const k in G)add(G[k],M[k],true);add(roof,M.flat,true);this.detMesh=det;this.nb=n;};
Field.prototype.rect=function(ob){const c=ob.c,u=ob.u,v=[-u[1],u[0]],a=ob.a,b=ob.b;const R=[[c[0]-u[0]*a-v[0]*b,c[1]-u[1]*a-v[1]*b],[c[0]+u[0]*a-v[0]*b,c[1]+u[1]*a-v[1]*b],[c[0]+u[0]*a+v[0]*b,c[1]+u[1]*a+v[1]*b],[c[0]-u[0]*a+v[0]*b,c[1]-u[1]*a+v[1]*b]];if(sarea(R)>0)R.reverse();return R;};
/* walls of a polygon (clockwise in x,z so the quads face out), facade uv in meters per tile, v=0 at the ground */
Field.prototype.walls=function(P,y0,y1,gb,g,tx,col){for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<0.2)continue;
    const u1=L/tx.w,v0=(y0-gb)/tx.h,v1=(y1-gb)/tx.h;const nrm=[-(c[1]-a[1]),0,c[0]-a[0]];
    quad(g,[a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]],[0,v0],[u1,v0],[u1,v1],[0,v1],col,nrm);}};
Field.prototype.flatRoof=function(P,y,col,g){let tris;try{tris=T.ShapeUtils.triangulateShape(P.map(q=>new T.Vector2(q[0],q[1])),[]);}catch(e){tris=[];}
  tris.forEach(t=>tri(g,[P[t[0]][0],y,P[t[0]][1]],[P[t[1]][0],y,P[t[1]][1]],[P[t[2]][0],y,P[t[2]][1]],null,null,null,col,[0,1,0]));};
Field.prototype.parapet=function(P,y,g){const col=C(0x6b6f73);for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<1)continue;
    box(g,(a[0]+c[0])/2,y,(a[1]+c[1])/2,L+0.3,0.7,0.35,-Math.atan2(c[1]-a[1],c[0]-a[0]),col);}};
/* gable or arched roof over the bounding rectangle, ridge along the long axis; end walls go into the facade geometry */
Field.prototype.gable=function(ob,e,rise,arched,rcol,roof,wg,tx,tint,gb,ovh){const c=ob.c,u=ob.u,v=[-u[1],u[0]],a=ob.a+ovh*0.6,b=ob.b,N=arched?8:2;
  const prof=[];for(let i=0;i<=N;i++){const s=-1+2*i/N;const y=arched?e+rise*(1-s*s):e+rise*(1-Math.abs(s));prof.push([s*(b+ovh),y-(Math.abs(s)>0.999?ovh*rise/b:0)]);}
  if(!arched){prof[0][1]=e-ovh*rise/b;prof[N][1]=e-ovh*rise/b;}
  const at=(al,ac,y)=>[c[0]+u[0]*al+v[0]*ac,y,c[1]+u[1]*al+v[1]*ac];
  for(let i=0;i<N;i++){const p=prof[i],q=prof[i+1];const mid=(p[0]+q[0])/2;const ref=[v[0]*mid*0.3,1,v[1]*mid*0.3];
    quad(roof,at(-a,p[0],p[1]),at(a,p[0],p[1]),at(a,q[0],q[1]),at(-a,q[0],q[1]),null,null,null,null,rcol,ref);
    /* underside so the overhang reads from below */
    if(ovh>0.2)quad(roof,at(-a,p[0],p[1]-0.12),at(a,p[0],p[1]-0.12),at(a,q[0],q[1]-0.12),at(-a,q[0],q[1]-0.12),null,null,null,null,C(0x5a5a58),[0,-1,0]);}
  /* end walls (gables) */
  [-1,1].forEach(sg=>{const al=sg*ob.a;const ref=[u[0]*sg,0,u[1]*sg];for(let i=0;i<N;i++){const p=prof[i],q=prof[i+1];const pb=Math.max(-b,Math.min(b,p[0])),qb=Math.max(-b,Math.min(b,q[0]));
      const yp=arched?e+rise*(1-(pb/b)**2):e+rise*(1-Math.abs(pb/b)),yq=arched?e+rise*(1-(qb/b)**2):e+rise*(1-Math.abs(qb/b));
      const uv=(s,y)=>[(s+b)/tx.w,(y-gb)/tx.h];tri(wg,at(al,pb,e),at(al,qb,e),at(al,qb,yq),uv(pb,e),uv(qb,e),uv(qb,yq),tint,ref);tri(wg,at(al,pb,e),at(al,qb,yq),at(al,pb,yp),uv(pb,e),uv(qb,yq),uv(pb,yp),tint,ref);}});};
/* hangars: rectangle forms with a gabled or shallow arched metal roof and big doors toward the apron; T-hangar rows get door bays on both long sides */
Field.prototype.hangar=function(P,ob,k,gmin,y0,e,rcol,tint,hi,cx,cz){const G=this.G,u=ob.u,v=[-u[1],u[0]];const useRect=ob.fill>0.86||k==="th";
  const side=s=>{/* 0:+v long side 1:-v long side 2:+u end 3:-u end */const n=s===0?v:s===1?[-v[0],-v[1]]:s===2?u:[-u[0],-u[1]];const half=s<2?ob.a:ob.b,dist=s<2?ob.b:ob.a;const t=[n[1],-n[0]];
    return {n,t,L:half*2,c:[ob.c[0]+n[0]*dist,ob.c[1]+n[1]*dist]};};
  const eave=gmin+e;
  if(k==="th"){const R=this.rect(ob);/* end walls siding, long walls door bays */
    for(let s=0;s<4;s++){const S=side(s),p0=[S.c[0]-S.t[0]*S.L/2,S.c[1]-S.t[1]*S.L/2],p1=[S.c[0]+S.t[0]*S.L/2,S.c[1]+S.t[1]*S.L/2];
      const g=s<2?G.thang:G.siding,tx=s<2?TX.thang:TX.siding,nrm=[S.n[0],0,S.n[1]];const u1=S.L/tx.w,v0=s<2?(y0-gmin)/e:(y0-gmin)/tx.h,v1=s<2?1:e/tx.h;
      quad(g,[p0[0],y0,p0[1]],[p1[0],y0,p1[1]],[p1[0],eave,p1[1]],[p0[0],eave,p0[1]],[0,v0],[u1,v0],[u1,v1],[0,v1],tint,nrm);}
    this.gable(ob,eave,0.7,false,rcol,this.roof,G.siding,TX.siding,tint,gmin,0.3);return;}
  /* pick the door wall: the side whose outside is apron or taxiway; otherwise the side facing the runway */
  let best=-1,bs=-1e9;const rd=this.rwyDir(cx,cz);
  for(let s=0;s<4;s++){const S=side(s);if(S.L<9)continue;let sc=0;[0.25,0.5,0.75].forEach(f=>[10,28].forEach(d=>{const x=S.c[0]+S.t[0]*S.L*(f-0.5)+S.n[0]*d,z=S.c[1]+S.t[1]*S.L*(f-0.5)+S.n[1]*d;if(this.apronD(x,z)<2)sc+=2;else if(this.taxiD(x,z)<25)sc+=1;}));
    sc+=0.8*(S.n[0]*rd[0]+S.n[1]*rd[1])+(s<2?0.3:0);if(sc>bs){bs=sc;best=s;}}
  const arched=ob.b*2>=28&&rnd(cx,cz,3)<0.35;const rise=arched?Math.min(5,ob.b*2*0.1):Math.min(3.5,ob.b*2*0.08);
  if(useRect){const R=this.rect(ob);this.walls(R,y0,eave,gmin,G.siding,TX.siding,tint);this.gable(ob,eave,rise,arched,rcol,this.roof,G.siding,TX.siding,tint,gmin,0.35);}
  else{this.walls(P,y0,eave,gmin,G.siding,TX.siding,tint);this.flatRoof(P,eave+0.05,rcol,this.roof);}
  if(best<0)return;const S=side(best);
  /* the door: most of the wall, about 85 percent of the eave height; lighter or darker than the walls */
  const dw=S.L>20?S.L*0.84:S.L-2.4,dh=Math.max(3.2,Math.min(e*0.86,e-1.1));const o=0.12;const nr=[S.n[0],0,S.n[1]];
  const p0=[S.c[0]-S.t[0]*dw/2+S.n[0]*o,S.c[1]-S.t[1]*dw/2+S.n[1]*o],p1=[S.c[0]+S.t[0]*dw/2+S.n[0]*o,S.c[1]+S.t[1]*dw/2+S.n[1]*o];
  const r=rnd(cx,cz,5);const dc=r<0.4?C(0xffffff):r<0.7?C(0xc9cfd5):r<0.85?C(0xa9b6c4):C(0xe2dccb);/* lighter or darker than the walls */const ng=Math.max(1,Math.round(dw/TX.door.w));
  quad(G.door,[p0[0],y0,p0[1]],[p1[0],y0,p1[1]],[p1[0],gmin+dh,p1[1]],[p0[0],gmin+dh,p0[1]],[0,0],[ng,0],[ng,1],[0,1],dc,nr);
  if(hi){/* header beam over the door and a personnel door beside it */const det=this.det,ry=-Math.atan2(S.t[1],S.t[0]);
    box(det,S.c[0]+S.n[0]*0.25,gmin+dh,S.c[1]+S.n[1]*0.25,dw+0.6,0.6,0.5,ry,C(0x4a4f55));
    const pd=dw/2+1.2;if(S.L/2-pd>1){box(det,S.c[0]+S.t[0]*pd+S.n[0]*0.08,gmin,S.c[1]+S.t[1]*pd+S.n[1]*0.08,1.0,2.2,0.12,ry,C(0x5d646b));}
    /* apron flood lights on the door header */
    this.lights=this.lights||[];this.lights.push(S.c[0]+S.n[0]*1.2,gmin+dh+1.2,S.c[1]+S.n[1]*1.2);(this.doorN=this.doorN||[]).push(S.n[0],S.n[1]);}};
Field.prototype.canopy=function(P,gmin,cx,cz,det,big){/* the edge facing away from the apron gets the entrance canopy */let best=null,bs=-1e9;
  for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<8)continue;const n=[(c[1]-a[1])/L,-(c[0]-a[0])/L];/* outward for clockwise polygons */
    const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;const sc=Math.min(60,this.apronD(mx+n[0]*25,mz+n[1]*25))+L*0.1;if(sc>bs){bs=sc;best={a,c,L,n,mx,mz};}}
  if(!best)return;const w=big?Math.min(22,best.L*0.5):Math.min(10,best.L*0.4),d=big?6:4.5,h=big?4.2:3.6,ry=-Math.atan2(best.c[1]-best.a[1],best.c[0]-best.a[0]);
  const ccx=best.mx+best.n[0]*d/2,ccz=best.mz+best.n[1]*d/2;box(det,ccx,gmin+h,ccz,w,0.45,d,ry,C(0xe8e6e0));
  const tx=[best.c[0]-best.a[0],best.c[1]-best.a[1]],L=best.L;[-1,1].forEach(s=>box(det,best.mx+best.n[0]*(d-0.4)+tx[0]/L*s*(w/2-0.4),gmin,best.mz+best.n[1]*(d-0.4)+tx[1]/L*s*(w/2-0.4),0.35,h,0.35,ry,C(0x50555b)));
  this.canopyAt=this.canopyAt||[];this.canopyAt.push(ccx,gmin+h-0.3,ccz);this.landside=best;};
Field.prototype.termSign=function(P,gmin,eave,cx,cz){const s=this.landside;if(!s||!this.cfg.name)return;/* the airport's name on the fascia above the entrance (the airport's own name, no company names) */
  const c=cnv(512,64,(g,w,h)=>{g.fillStyle="#2a3a4c";g.fillRect(0,0,w,h);g.fillStyle="#f2efe6";g.font="bold 40px Arial";g.textAlign="center";g.textBaseline="middle";g.fillText(this.cfg.name||"",w/2,h/2+2);});
  const t=new T.CanvasTexture(c);const m=new T.Mesh(new T.PlaneGeometry(Math.min(18,s.L*0.6),2.2),new T.MeshLambertMaterial({map:t,emissive:0x000000,emissiveMap:t}));
  m.position.set(s.mx+s.n[0]*0.3,eave-1.6,s.mz+s.n[1]*0.3);m.rotation.y=Math.atan2(s.n[0],s.n[1]);this.root.add(m);this.sign=m;};
Field.prototype.hvac=function(P,ob,eave,det,cx,cz){const n=1+Math.floor(rnd(cx,cz,7)*3);for(let i=0;i<n;i++){const al=(rnd(cx,cz,10+i)-0.5)*ob.a*1.2,ac=(rnd(cx,cz,20+i)-0.5)*ob.b*1.2;
    const x=ob.c[0]+ob.u[0]*al-ob.u[1]*ac,z=ob.c[1]+ob.u[1]*al+ob.u[0]*ac;if(!inside(P,x,z))continue;box(det,x,eave,z,3.2,1.5,2.2,-Math.atan2(ob.u[1],ob.u[0]),C(0xa3a6a8));}};

/* ---------- control tower from the field table ---------- */
Field.prototype.tower=function(ctlT){const D=this.D,tw=this.cfg.tower;if(!tw)return;const c=D.tower?D.tower.c:ctlT?[ctlT.x,ctlT.z]:this.cfg.towerAt;if(!c)return;const gh=W.ground(c[0],c[1]).h;const H=tw.h;
  if(ctlT){ctlT.h=H-tw.roofH-tw.cabH/2;}/* the light gun (sim-atc) aims from the cab */
  const g=new T.Group();g.position.set(c[0],gh,c[1]);this.root.add(g);const N=tw.facets;
  const conc=new T.MeshLambertMaterial({color:tw.conc}),trim=new T.MeshLambertMaterial({color:tw.trim}),dark=new T.MeshLambertMaterial({color:tw.roof}),metal=new T.MeshLambertMaterial({color:0x9ea3a8});
  const glass=new T.MeshPhongMaterial({color:0x37586a,specular:0xb8c8d4,shininess:90,emissive:0x000000,transparent:true,opacity:0.88,side:T.DoubleSide});this.towerGlass=glass;
  const add=(geo,mat,y,ry)=>{const m=new T.Mesh(geo,mat);m.position.y=y;if(ry!=null)m.rotation.y=ry;m.castShadow=true;g.add(m);return m;};const rot=tw.face+Math.PI/N;
  const cabTop=H-tw.roofH,cabBot=cabTop-tw.cabH,subTop=cabBot-0.35,subBot=subTop-tw.subH,shaftTop=subBot;
  /* base building: two stories with a window band (plausible, not sourced) */
  {const b=tw.base;const bg=geo();const R=[[b.off[0]-b.w/2,b.off[1]-b.d/2],[b.off[0]+b.w/2,b.off[1]-b.d/2],[b.off[0]+b.w/2,b.off[1]+b.d/2],[b.off[0]-b.w/2,b.off[1]+b.d/2]];if(sarea(R)>0)R.reverse();
    this.walls(R,-0.4,b.h,0,bg,TX.gen,C(0xf2e8d8));const m=toMesh(bg,MAT.gen,true);g.add(m);const rf=geo();this.flatRoof(R,b.h,C(0x8a8780),rf);this.parapet(R,b.h,rf);g.add(toMesh(rf,MAT.flat,true));}
  /* shaft: chamfered square, with a vertical stair window strip on the east face */
  add(new T.CylinderGeometry(tw.shaftR,tw.shaftR*1.06,shaftTop,N),conc,shaftTop/2,rot);
  {const st=new T.Mesh(new T.BoxGeometry(0.15,shaftTop-9,1.1),dark);st.position.set(tw.shaftR*Math.cos(Math.PI/N)+0.02,9+(shaftTop-9)/2,0);g.add(st);
}
  /* junction level below the cab (equipment floor) with a band of small windows */
  add(new T.CylinderGeometry(tw.subR,tw.shaftR*1.05,tw.subH,N),conc,subBot+tw.subH/2,rot);
  add(new T.CylinderGeometry(tw.subR+0.03,tw.subR*0.93,0.8,N,1,true),dark,subBot+tw.subH*0.62,rot);
  /* cab floor slab and catwalk with a rail */
  add(new T.CylinderGeometry(tw.cabRb+1.0,tw.cabRb+1.0,0.35,N),trim,subTop+0.17,rot);
  add(new T.CylinderGeometry(tw.cabRb+0.95,tw.cabRb+0.95,1.0,N,1,true),metal,subTop+0.85,rot).material=new T.MeshLambertMaterial({color:0xb7bcc0,side:T.DoubleSide,transparent:true,opacity:0.55});
  /* the cab: sloped glass (wider at the top) with mullions at each facet corner; a sill band */
  add(new T.CylinderGeometry(tw.cabRb+0.05,tw.cabRb+0.05,0.7,N),trim,cabBot+0.35,rot);
  const cab=add(new T.CylinderGeometry(tw.cabRt,tw.cabRb,tw.cabH-0.7,N,1,true),glass,cabBot+0.7+(tw.cabH-0.7)/2,rot);cab.castShadow=false;
  /* cab interior: consoles and a ceiling, seen through the glass; glows at night */
  const inner=new T.MeshLambertMaterial({color:0x2c2f33,emissive:0x000000});this.towerInner=inner;
  add(new T.CylinderGeometry(tw.cabRb-0.8,tw.cabRb-0.8,1.0,N),inner,cabBot+1.2,rot);add(new T.CylinderGeometry(tw.cabRt-0.2,tw.cabRt-0.2,0.1,N),inner,cabTop-0.1,rot);
  for(let i=0;i<N;i++){/* corners of the CylinderGeometry sit at sin/cos of i/N turns, plus the group rotation */
    const m=new T.Mesh(new T.BoxGeometry(0.16,tw.cabH-0.6,0.16),dark);const rm=(tw.cabRb+tw.cabRt)/2,th=i/N*Math.PI*2+rot;
    m.position.set(Math.sin(th)*rm,cabBot+0.7+(tw.cabH-0.7)/2,Math.cos(th)*rm);m.rotation.order="YXZ";m.rotation.set(-Math.atan2(tw.cabRt-tw.cabRb,tw.cabH-0.7),th,0);g.add(m);}
  /* roof: overhanging cap with a fascia */
  add(new T.CylinderGeometry(tw.cabRt+0.45,tw.cabRt+0.3,tw.roofH,N),dark,cabTop+tw.roofH/2,rot);
  add(new T.CylinderGeometry(tw.cabRt+0.47,tw.cabRt+0.47,0.32,N,1,true),trim,cabTop+0.2,rot);
  /* rooftop: equipment, antennas, the rotating beacon and the obstruction light */
  const top=H;add(new T.BoxGeometry(2.2,1.0,1.6),metal,top+0.5,0);
  const mast=(x,z,h,r)=>{const m=new T.Mesh(new T.CylinderGeometry(r*0.6,r,h,6),metal);m.position.set(x,top+h/2,z);g.add(m);return top+h;};
  const hA=mast(2.6,1.4,6.0,0.09);mast(-2.4,2.0,3.6,0.06);mast(1.0,-2.8,2.4,0.05);
  {const d=new T.Mesh(new T.CylinderGeometry(0.55,0.55,0.12,12),metal);d.rotation.z=Math.PI/2;d.position.set(-2.8,top+1.6,-1.6);g.add(d);const p=new T.Mesh(new T.CylinderGeometry(0.06,0.06,1.6,5),metal);p.position.set(-2.8,top+0.8,-1.6);g.add(p);}
  let bcnY=top+2.2;if(tw.beacon){const ped=new T.Mesh(new T.CylinderGeometry(0.25,0.3,1.6,8),metal);ped.position.set(-0.6,top+0.8,1.2);g.add(ped);
    const lamp=new T.Mesh(new T.CylinderGeometry(0.45,0.45,0.6,12),new T.MeshLambertMaterial({color:0x3f6b45,emissive:0x000000}));lamp.position.set(-0.6,top+1.9,1.2);g.add(lamp);this.bcnLamp=lamp;
    this.moveBeacon([c[0]-0.6,gh+top+1.9,c[1]+1.2]);}
  /* steady red obstruction light at the top of the tallest antenna */
  const red=this.pts([c[0]+2.6,gh+hA+0.15,c[1]+1.4],0xff2a1e,7,true);red.userData.night=false;this.redLight=red;
  mergeGroup(g);this.towerTop=[c[0],gh+H,c[1]];g.traverse(k=>{if(k.isMesh)k.castShadow=k.material!==glass;});};
Field.prototype.moveBeacon=function(p){const R=W.R;if(!R||!R.beacons)return;const i=W.airports.indexOf(this.ap);const b=R.beacons[i];if(!b)return;const pos=b.geometry.attributes.position;
  if(!this.beaconOrig)this.beaconOrig=[pos.getX(0),pos.getY(0),pos.getZ(0)];const q=p||this.beaconOrig;pos.setXYZ(0,q[0],q[1],q[2]);pos.needsUpdate=true;b.geometry.computeBoundingSphere();this.beaconMoved=!!p;};
let dotTex=null;function dot(){if(dotTex)return dotTex;const c=cnv(32,32,(g)=>{const gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.4,"rgba(255,255,255,.8)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,32,32);});dotTex=new T.CanvasTexture(c);return dotTex;}
Field.prototype.pts=function(arr,color,size,always){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(arr,3));const m=new T.PointsMaterial({color,size,sizeAttenuation:false,map:dot(),transparent:true,depthWrite:false,fog:false});
  const p=new T.Points(g,m);p.frustumCulled=false;p.userData.night=!always;this.root.add(p);return p;};

/* ---------- windsock at its OpenStreetMap position, animated with the sim wind; the generic one is hidden ---------- */
Field.prototype.genericSock=function(show){if(!this.sockObjs){/* sim-world puts one beside the longest runway: find it by position */
    const R=W.rws.filter(r=>r.ap===this.ap).sort((p,q)=>q.len-p.len)[0];this.sockObjs=[];if(!R)return;const mx=R.lx+R.ux*R.len*0.35-R.uz*(R.hw+45),mz=R.lz+R.uz*R.len*0.35+R.ux*(R.hw+45);
    const sc=this.o.group.parent;if(sc)sc.children.forEach(ch=>{if(Math.abs(ch.position.x-mx)<0.01&&Math.abs(ch.position.z-mz)<0.01&&ch!==this.o.group)this.sockObjs.push(ch);});}
  this.sockObjs.forEach(s=>s.visible=show);};
Field.prototype.windsock=function(){const D=this.D;if(!D.sock||!D.sock.length)return;D.sock.forEach(p=>{const gh=W.ground(p[0],p[1]).h;
  const pole=new T.Mesh(new T.CylinderGeometry(0.07,0.1,6.5,6),new T.MeshLambertMaterial({color:0xd8d8d8}));pole.position.set(p[0],gh+3.25,p[1]);this.root.add(pole);
  const ring=new T.Mesh(new T.TorusGeometry(0.46,0.04,4,12),new T.MeshLambertMaterial({color:0x9a9a9a}));
  const s=new T.Group();s.position.set(p[0],gh+6.5,p[1]);this.root.add(s);
  const tc=cnv(64,64,(g,w,h)=>{for(let i=0;i<5;i++){g.fillStyle=i%2?"#f4f1ea":"#ff6a13";g.fillRect(0,h*i/5,w,h/5+1);}});const tex=new T.CanvasTexture(tc);
  const sm=new T.Mesh(new T.CylinderGeometry(0.45,0.2,3.7,10,1,true),new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,emissive:0x000000}));sm.rotation.x=Math.PI/2;sm.position.z=-1.85;s.add(sm);ring.position.z=0;s.add(ring);
  /* a lit windsock: a lamp above it, on at night */
  this.pts([p[0],gh+7.4,p[1]],0xfff2d0,6);this.socks=(this.socks||[]).concat([s]);});
  };
/* segmented circle around the windsock nearest the airport reference point (the 5010 record lists one; its position and the ring size,
   16 raised white panels on a 15 m radius, are simulator values) */
Field.prototype.segCircle=function(){const D=this.D;let best=null,bd=1e9;(D.sock||[]).forEach(p=>{const d=Math.hypot(p[0]-this.ap.x,p[1]-this.ap.z);if(d<bd){bd=d;best=p;}});
  if(!best&&this.sockObjs&&this.sockObjs[0]){const q=this.sockObjs[0].position;best=[q.x,q.z];}/* no OSM windsock: the generic one */
  const c=this.cfg.segCircle.length===2?this.cfg.segCircle:best;if(!c)return;const g=geo(),col=C(0xf4f2ec),N=16,r=15;
  for(let i=0;i<N;i++){const a=(i+0.5)/N*Math.PI*2,x=c[0]+Math.cos(a)*r,z=c[1]+Math.sin(a)*r;box(g,x,W.ground(x,z).h-0.1,z,1.3,0.45,(2*Math.PI*r/N)*0.6,-a,col);}
  const m=toMesh(g,MAT.flat,false);if(m){m.receiveShadow=true;this.root.add(m);}this.segAt=c;};
Field.prototype.tanks=function(level){const D=this.D,det=this.det;(D.tanks||[]).forEach(t=>{const gh=W.ground(t.x,t.z).h;const r=Math.max(0.8,t.r);
    const h=t.h||(t.c==="water"?Math.min(14,r*0.9):t.c==="fuel"?Math.max(3,Math.min(7,r*1.6)):t.c==="sewage"||r>12?4:r<4?2*r+1:Math.min(12,r*1.1));/* simulator values */const col=t.c==="fuel"?C(0xeeeeea):C(0xdedcd6);
    cyl(det,t.x,gh-0.3,t.z,r,h+0.3,level>=2?16:10,col,C(0xc8c8c4));if(t.c==="fuel"&&level>=2){/* containment wall */cyl(det,t.x,gh-0.2,t.z,r+1.1,0.9,16,C(0xb9b4aa),false);}});};
/* ---------- ramp: parked airplanes on the aprons (High), instanced per livery ---------- */
const MODEL={};
function flatModel(key,opt){if(MODEL[key])return MODEL[key];if(!window.FPLANE)return null;let o;try{o=(opt.jet&&window.FJETS)?FJETS.build(T,opt):FPLANE.build(T,opt);}catch(e){return null;}
  if(o.cockpit)o.cockpit.visible=false;const grp=o.group;grp.updateMatrixWorld(true);const parts={};
  grp.traverse(m=>{if(!m.isMesh)return;for(let p=m;p;p=p.parent)if(p.visible===false)return;const mt=Array.isArray(m.material)?m.material[0]:m.material;if(!mt||mt.transparent||mt.opacity<1||mt.isMeshBasicMaterial)return;
    let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);if(!g.attributes.normal)g.computeVertexNormals();
    const key2=mt.map?"t"+mt.map.uuid:"c";const P=parts[key2]||(parts[key2]={p:[],n:[],u:[],c:[],map:mt.map||null});const n=g.attributes.position.count;
    const pa=g.attributes.position,na=g.attributes.normal,ua=g.attributes.uv;const col=mt.color.clone();if(mt.emissive)col.add(mt.emissive.clone().multiplyScalar(0.5));
    for(let i=0;i<n;i++){P.p.push(pa.getX(i),pa.getY(i),pa.getZ(i));P.n.push(na.getX(i),na.getY(i),na.getZ(i));P.u.push(ua?ua.getX(i):0,ua?ua.getY(i):0);P.c.push(col.r,col.g,col.b);}g.dispose();});
  let minY=1e9;const out=[];for(const k in parts){const P=parts[k];for(let i=1;i<P.p.length;i+=3)minY=Math.min(minY,P.p[i]);
    const bg=new T.BufferGeometry();bg.setAttribute("position",new T.Float32BufferAttribute(P.p,3));bg.setAttribute("normal",new T.Float32BufferAttribute(P.n,3));bg.setAttribute("uv",new T.Float32BufferAttribute(P.u,2));bg.setAttribute("color",new T.Float32BufferAttribute(P.c,3));
    out.push({geo:bg,mat:new T.MeshLambertMaterial({map:P.map,vertexColors:true,side:T.DoubleSide})});}
  grp.traverse(m=>{if(m.isMesh&&m.geometry)m.geometry.dispose();});return MODEL[key]={parts:out,minY};}
const VARIANTS=[{k:"c172a",o:{type:"c172",reg:" "},span:11,w:5},{k:"c172b",o:{type:"c172",stripe:"#2f6b3a",pin:"#c9a23a",reg:" "},span:11,w:4},{k:"c172c",o:{type:"c172",stripe:"#7a1f24",pin:"#24324a",reg:" "},span:11,w:3},
  {k:"c182",o:{type:"c182",reg:" "},span:11,w:2},{k:"c310",o:{type:"c310",reg:" "},span:11.3,w:2},{k:"dhc6",o:{type:"dhc6",reg:" "},span:19.8,w:1}];
/* business jets and a turboprop (sim-jets.js, original generic models), parked among the others when FJETS is loaded */
function addJets(){if(window.FJETS&&!VARIANTS.some(v=>v.k==="jetmid"))VARIANTS.push({k:"jetmid",o:{jet:"jetmid",accent:"#1f5d8a"},span:17.4,w:2},{k:"jetmid2",o:{jet:"jetmid",accent:"#7a1f24"},span:17.4,w:1},{k:"jetlt",o:{jet:"jetlt",accent:"#2f6b3a"},span:13.6,w:2},{k:"tprop",o:{jet:"tprop",accent:"#c9831c"},span:12.2,w:1});;}
Field.prototype.ramp=function(){const D=this.D,n=this.cfg.parked||0;if(!n)return;addJets();const pref=this.cfg.ramps||[];const cand=[];
  this.aprons.forEach((a,ai)=>{const ob=obb(a.P);if(!ob||ob.b<10)return;const u=ob.u,v=[-u[1],u[0]],sp=15;const w=pref.indexOf(a.r)>=0?3:1;
    for(let al=-ob.a+9;al<=ob.a-9;al+=sp)for(let ac=-ob.b+9;ac<=ob.b-9;ac+=sp){const x=ob.c[0]+u[0]*al+v[0]*ac,z=ob.c[1]+u[1]*al+v[1]*ac;if(!inside(a.P,x,z))continue;if(edgeD(a.P,x,z)<8)continue;
      if(this.taxiD(x,z)<32)continue;cand.push({x,z,w,ai,u,ob});}});
  /* not inside or beside buildings */const bl=D.buildings.filter(b=>b.k==="hangar"||b.k==="term"||b.k==="office"||b.k==="gen").map(b=>({P:b.p,c:b.p.reduce((s,q)=>[s[0]+q[0]/b.p.length,s[1]+q[1]/b.p.length],[0,0])}));
  const ok=c=>!bl.some(b=>Math.abs(b.c[0]-c.x)<160&&Math.abs(b.c[1]-c.z)<160&&(inside(b.P,c.x,c.z)||edgeD(b.P,c.x,c.z)<10));
  const fuel=D.fuel||[];const pool=cand.filter(c=>ok(c)&&!fuel.some(f=>Math.hypot(f[0]-c.x,f[1]-c.z)<25)).sort((p,q)=>(q.w+rnd(q.x,q.z,31))-(p.w+rnd(p.x,p.z,31)));
  const chosen=[];const seq=[];VARIANTS.forEach((v,i)=>{for(let k=0;k<v.w;k++)seq.push(i);});for(let i=seq.length-1;i>0;i--){const j=Math.floor(rnd(i,7,43)*(i+1));const t=seq[i];seq[i]=seq[j];seq[j]=t;}let si=0;
  for(const c of pool){if(chosen.length>=n)break;const V=VARIANTS[seq[si%seq.length]];
    const clr=V.span>15?24:14.5;if(chosen.some(q=>Math.hypot(q.x-c.x,q.z-c.z)<Math.max(clr,q.clr)))continue;if(V.span>15&&edgeD(this.aprons[c.ai].P,c.x,c.z)<13)continue;
    /* nose toward the nearest taxi lane, rounded to the apron's grid */const td=this.nearTaxiDir(c.x,c.z);let h=Math.atan2(td[0],-td[1]);const g0=Math.atan2(c.u[0],-c.u[1]);h=g0+Math.round((h-g0)/(Math.PI/2))*(Math.PI/2);
    chosen.push({x:c.x,z:c.z,h,V,clr});si++;}
  let mx=0,mz=0;chosen.forEach(c=>{mx+=c.x/chosen.length;mz+=c.z/chosen.length;});let rad=0;chosen.forEach(c=>{rad=Math.max(rad,Math.hypot(c.x-mx,c.z-mz)+12);});this.parkC=[mx,mz,rad];this.parked=[];
  const by={};chosen.forEach(c=>{(by[c.V.k]=by[c.V.k]||[]).push(c);});const mtx=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(1,1,1),p=new T.Vector3(),up=new T.Vector3(0,1,0);let cnt=0;
  for(const k in by){const V=VARIANTS.find(v=>v.k===k);const M=flatModel(k,V.o);if(!M)continue;const L=by[k];
    M.parts.forEach(pt=>{const im=new T.InstancedMesh(pt.geo,pt.mat,L.length);L.forEach((c,i)=>{p.set(c.x,W.ground(c.x,c.z).h-M.minY+0.02,c.z);q.setFromAxisAngle(up,-c.h);mtx.compose(p,q,s);im.setMatrixAt(i,mtx);});
      im.instanceMatrix.needsUpdate=true;im.castShadow=true;/* the shared geometry's bounds cover every instance, so culling works (one field at a time) */
      pt.geo.boundingSphere=new T.Sphere(new T.Vector3(mx,W.ground(mx,mz).h,mz),rad);this.root.add(im);this.parked.push(im);});cnt+=L.length;}
  this.parkedN=cnt;this.parkedAt=chosen.map(c=>[Math.round(c.x),Math.round(c.z),c.V.k]);};
Field.prototype.nearTaxiDir=function(x,z){let bd=1e9,b=null;for(const s of this.taxi){const d=segD(x,z,s[0],s[1]);if(d<bd){bd=d;const dx=s[1][0]-s[0][0],dz=s[1][1]-s[0][1],L=dx*dx+dz*dz;let t=L?((x-s[0][0])*dx+(z-s[0][1])*dz)/L:0;t=Math.max(0,Math.min(1,t));b=[s[0][0]+dx*t-x,s[0][1]+dz*t-z];}}
  if(!b)return [0,-1];const L=Math.hypot(b[0],b[1])||1;return [b[0]/L,b[1]/L];};
/* airliners at the terminal stands (cfg.airliners, High only): simple generic narrow-body shapes, no airline colors, merged into one mesh.
   Stands are OSM aeroway=parking_position within 90 m of the terminal; the airplane points its nose at the terminal.
   All dimensions are simulator values (about a 36 m narrow-body). */
Field.prototype.airliners=function(){const D=this.D;if(!this.cfg.airliners||!D.stands||!D.stands.length)return;const terms=D.buildings.filter(b=>b.k==="term");if(!terms.length)return;
  const g=geo(),body=C(0xf1f2f0),belly=C(0xb9bec4),wing=C(0xc9cdd1),eng=C(0x9aa0a6),tail=C(0xdfe3e6);const placed=[];
  D.stands.forEach(st=>{let bd=1e9,bp=null;terms.forEach(b=>{const P=b.p;for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],dx=c[0]-a[0],dz=c[1]-a[1],L=dx*dx+dz*dz;let t=L?((st[0]-a[0])*dx+(st[1]-a[1])*dz)/L:0;t=Math.max(0,Math.min(1,t));
      const x=a[0]+dx*t,z=a[1]+dz*t,d=Math.hypot(st[0]-x,st[1]-z);if(d<bd){bd=d;bp=[x,z];}}});
    if(!bp||bd>90||bd<14)return;if(placed.some(q=>Math.hypot(q[0]-st[0],q[1]-st[1])<38))return;placed.push(st);
    const ux=(bp[0]-st[0])/bd,uz=(bp[1]-st[1])/bd;/* nose toward the terminal, nose gear about 10 m from the wall */const cx=bp[0]-ux*(bd>40?bd:28),cz=bp[1]-uz*(bd>40?bd:28);
    const gh=W.ground(cx,cz).h,ry=-Math.atan2(uz,ux),at=(o,l)=>[cx+ux*o-uz*l,cz+uz*o+ux*l];
    let q=at(0,0);box(g,q[0],gh+1.9,q[1],30,3.6,3.8,ry,body);box(g,q[0],gh+1.5,q[1],28,0.5,3.2,ry,belly);
    q=at(16.5,0);box(g,q[0],gh+2.3,q[1],3.2,2.6,3.0,ry,body);q=at(18.4,0);box(g,q[0],gh+2.7,q[1],1.2,1.6,1.8,ry,C(0x3b4148));/* nose and windshield */
    q=at(-17,0);box(g,q[0],gh+2.6,q[1],4.5,2.6,2.6,ry,body);
    q=at(1,0);box(g,q[0],gh+2.0,q[1],5.0,0.45,34,ry,wing);[-5.6,5.6].forEach(l=>{const e=at(2.6,l);box(g,e[0],gh+0.9,e[1],4.2,1.9,1.9,ry,eng);});
    q=at(-17.5,0);box(g,q[0],gh+3.4,q[1],3.0,0.35,12,ry,wing);q=at(-17.2,0);box(g,q[0],gh+3.6,q[1],4.2,6.4,0.45,ry,tail);
    [[12,0],[-1,-2.6],[-1,2.6]].forEach(([o,l])=>{const w=at(o,l);box(g,w[0],gh,w[1],1.1,1.6,0.7,ry,C(0x2a2c2e));});});
  const m=toMesh(g,MAT.flat,true);if(m)this.root.add(m);this.airlinersN=placed.length;};
/* fuel trucks and a tug beside the fuel points (simple shapes, merged) */
Field.prototype.vehicles=function(){const D=this.D,det=this.det;(D.fuel||[]).forEach((f,i)=>{const td=this.nearTaxiDir(f[0],f[1]);const ry=Math.atan2(td[0],td[1])+Math.PI/2;const gh=W.ground(f[0],f[1]).h;
    const ox=f[0]+td[1]*6,oz=f[1]-td[0]*6;const c=Math.cos(ry),s=Math.sin(ry),P=(x,z)=>[ox+x*c+z*s,oz-x*s+z*c];
    const body=i%2?C(0xd9d9d4):C(0xc23b2a);const a=P(0,-3.1);box(det,a[0],gh+0.55,a[1],2.4,2.1,2.0,ry,body);/* cab */
    const t=P(0,0.9);box(det,t[0],gh+0.55,t[1],2.4,0.25,6.0,ry,C(0x3a3d40));
    const tk=P(0,1.0);box(det,tk[0],gh+0.8,tk[1],2.2,1.8,5.4,ry,C(0xe9e9e6));[-2.6,0.2,2.9].forEach(z=>[-1,1].forEach(sd=>{const w=P(sd*1.15,z);box(det,w[0],gh,w[1],0.35,0.95,0.95,ry,C(0x1d1e20));}));});
  const m=toMesh(det,MAT.flat,true);if(m)this.root.add(m);this.det=null;};
/* ---------- street and parking lot lights at night (one Points object each) ---------- */
Field.prototype.lamps=function(level){if(this.det){const m=toMesh(this.det,MAT.flat,true);if(m)this.root.add(m);this.det=null;}const D=this.D;
  const mk=(arr,h)=>{const out=[];for(let i=0;i<arr.length;i+=2){const x=arr[i],z=arr[i+1];out.push(x,W.ground(x,z).h+h,z);}return out;};
  if(this.lights&&this.lights.length)this.pts(this.lights,0xffe6b8,9);if(this.canopyAt)this.pts(this.canopyAt,0xfff4dc,7);
  if(level>=1){if(D.lampR&&D.lampR.length)this.pts(mk(D.lampR,9),0xffb35c,3.5);if(D.lampP&&D.lampP.length)this.pts(mk(D.lampP,8),0xfff0d8,3);}};

Field.prototype.applyNight=function(){const on=this.night;this.root.traverse(k=>{if(k.userData&&k.userData.night)k.visible=on;});
  for(const k in MAT){const m=MAT[k];if(m.userData&&m.userData.emi)m.emissive.setHex(on?0xd8d0c0:0x000000);}
  if(this.towerGlass)this.towerGlass.emissive.setHex(on?0x3a4a3a:0x000000);if(this.towerInner)this.towerInner.emissive.setHex(on?0x9a8256:0x000000);
  if(this.fallbackGlass)this.fallbackGlass.emissive.setHex(on?0x3a3320:0x000000);if(this.sign)this.sign.material.emissive.setHex(on?0xaaaaaa:0x000000);
  if(this.redLight)this.redLight.material.size=on?8:4;};
Field.prototype.tick=function(t){nearCheck(t);const L=near[this.ap.id]?lvl():0;if(L>0&&!this.hasData&&data[this.ap.id]&&this.level===L)this.build(L);
  if(this.parked&&this.parked.length&&W.R&&W.R.cam){const cp=W.R.cam.position,pc=this.parkC;const vis=Math.hypot(cp.x-pc[0],cp.z-pc[1])<pc[2]+2600;this.parked.forEach(m=>m.visible=vis);}if(L!==this.level){if(L!==this.want){this.want=L;this.wantT=t;}else if(t-this.wantT>2.5)this.build(L);}else this.want=L;
  if(this.socks&&this.socks.length&&window.GS&&GS.sim&&GS.sim._sim){const s=GS.sim._sim();if(s&&s.windAt){const wv=s.windAt(5),ws=Math.hypot(wv[0],wv[2]);
    this.socks.forEach(k=>{k.rotation.y=Math.atan2(-wv[0],-wv[2])+Math.PI;k.rotation.x=-(Math.PI/2)*(1-Math.min(1,ws/7.7))*0.9+Math.sin(t*2.3)*0.03*Math.min(1,ws/3);});}}};
Field.prototype.dispose=function(){this.clear();this.genericSock(true);if(this.beaconMoved)this.moveBeacon(false);};

/* called by sim-airports.js build() for a listed field */
B.build=function(ap,F,o,ctx){T=ctx.T;W=ctx.W;A=ctx.A;load(ap.id);const f=new Field(ap,F,o,ctx,B.fields[ap.id]);B.cur=B.cur||{};B.cur[ap.id]=f;
  nearT=-1;nearCheck(performance.now()/1000);f.build(near[ap.id]?lvl():0);o.anim.push(t=>f.tick(t));o.onNight=on=>{f.night=on;f.applyNight();};o.dispose=()=>{f.dispose();if(B.cur[ap.id]===f)delete B.cur[ap.id];};
  if(window.FRAMP&&FRAMP.attach)FRAMP.attach(ap,f,o,ctx);/* ramp vehicles and floodlights (sim-ramp.js) */
  return f;};
})();
