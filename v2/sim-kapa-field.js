/* Detailed airfield surfaces: runways, blast pads, markings, taxiways, aprons, holding positions, signs, grass and lights,
   for every field listed in FKFIELD.fields. Centennial (KAPA) was the first; the others use the same code with their own table entry
   and data file. Sources per field are in notes/FIELDS.md; the KAPA sources are in notes/SIM.md ("Centennial airfield surface").
   - Runway ends and elevations: FAA 5010 airport master record via AirNav.com (replace the OurAirports ends).
   - Lengths, widths, lighting, displaced thresholds, approach aids: FAA Chart Supplement SW, Oct 29 to Dec 24 2026.
   - Marking category per end (precision, nonprecision, basic): FAA 5010 via AirNav.
   - Marking dimensions: FAA AC 150/5340-1M, Standards for Airport Markings (2019, Change 1 2020).
   - Blast pads, aprons, taxiways (with refs), holding positions, aerodrome boundary: OpenStreetMap contributors (ODbL).
   Simulator values (no source) are marked SIM in the comments.
   Cost: the runways and runway lights of every listed field are built when the world is built (one mesh per runway and one point cloud
   per field, replacing the generic runway meshes). The rest (taxiways, aprons, markings, signs, taxiway lights, grass) is built only for
   the nearest one or two fields within K.LOAD of the airplane and removed beyond K.UNLOAD. */
(function(){
"use strict";
const K={};window.FKFIELD=K;
const FT=0.3048,W=window.FWORLD;
K.LOAD=18000;K.UNLOAD=24000;K.CORE=80000;
/* Field table. end: FAA 5010 runway end coordinates (degrees, minutes) and elevations (ft), via AirNav. mk: marking category per end
   from the 5010 record (P precision, N nonprecision, B basic; default N). instr: ends with a straight-in instrument approach (caution zone
   edge lights). dt: displaced threshold override in ft (Chart Supplement). cl, tdz: centerline and touchdown zone lights (Chart Supplement).
   ils: ILS critical area holds {p:[x,z], dir: taxi direction the hold faces}. autoHold: distance in ft from the runway centerline at which a
   runway holding position is drawn on a taxiway that OSM gives no hold for (SIM: a typical design value, see notes/FIELDS.md). */
K.fields={
  KAPA:{data:"kapa-field.json",
    end:{"17L":[39,35.048662,104,51.088380,5793.0],"35R":[39,33.402900,104,51.012350,5884.9],"17R":[39,34.739158,104,51.223140,5803.7],
      "35L":[39,33.587100,104,51.169833,5868.7],"10":[39,34.373745,104,50.892795,5824.1],"28":[39,34.090992,104,49.939033,5793.8]},
    mk:{"17L":"P","35R":"P"},instr:{"17L":1,"35R":1,"28":1},capRange:60,snap:false,
    ils:[{p:[4.7,1133.1],dir:[0,1]}]/* OSM untagged holding_position node on taxiway A, matches "ILS HOLD" on the FAA diagram; faces aircraft taxiing south */}
};
/* Other fields (sources and simulator values per field in notes/FIELDS.md). end: FAA 5010 via AirNav, retrieved 2026-12-09, unless noted. */
Object.assign(K.fields,{
  KBJC:{data:"field-KBJC.json",
    end:{"12L":[39,54.917572,105,7.704788,5660.5],"30R":[39,54.082433,105,6.115085,5565.9],"12R":[39,54.851695,105,7.892430,5673.3],
      "30L":[39,54.202043,105,6.655562,5595.4],"03":[39,54.352708,105,7.084615,5616.0],"21":[39,54.842223,105,6.650683,5600.0]},
    mk:{"12L":"P","30R":"P","12R":"N","30L":"N","03":"B","21":"B"},instr:{"12L":1,"30R":1,"30L":1},autoHold:200},
  KEIK:{data:"field-KEIK.json",
    end:{"16":[40,0.991808,105,2.995075,5075.5],"34":[40,0.236715,105,2.774113,5119.4]},
    mk:{"16":"N","34":"N"},instr:{},autoHold:125},
  KCOS:{data:"field-KCOS.json",
    end:{"17L":[38,48.965213,104,41.144022,6187.0],"35R":[38,46.741855,104,41.147860,6102.7],"17R":[38,49.444520,104,42.953680,6176.4],
      "35L":[38,47.629468,104,42.956047,6045.0],"13":[38,49.389345,104,42.921280,6173.1],"31":[38,48.424907,104,41.692190,6137.1]},
    mk:{"17L":"P","35R":"P","17R":"P","35L":"P","13":"N","31":"N"},instr:{"17L":1,"35R":1,"17R":1,"35L":1,"31":1},dt:{"31":356},
    cl:{"17L":1,"35R":1},tdz:{"17L":1,"35R":1},autoHold:250},
  KLXV:{data:"field-KLXV.json",
    end:{"16":[39,13.687340,106,19.098880,9930.7],"34":[39,12.648465,106,18.872035,9924.6]},
    mk:{"16":"N","34":"N"},instr:{"16":1},autoHold:200},
  KFNL:{data:"field-KFNL.json",
    end:{"15":[40,27.736600,105,1.044227,4977.2],"33":[40,26.417790,105,0.430858,5020.3],"06":[40,27.172468,105,0.676873,4993.4],"24":[40,27.291937,105,0.231773,4991.3]},
    mk:{"15":"P","33":"P","06":"B","24":"B"},instr:{"15":1,"33":1},noEdge:{"06/24":1},autoHold:200},
  KBDU:{data:"field-KBDU.json",
    end:{"08":[40,2.345333,105,14.008000,5288.0],"26":[40,2.345667,105,13.129167,5278.8]},
    mk:{"08":"B","26":"B"},instr:{},dt:{"08":200},tdz:{"08":1,"26":1},autoHold:125},
  KFTG:{data:"field-KFTG.json",end:null/* AirNav page not reachable from this session: OurAirports ends kept */,
    mk:{"17":"P","26":"P","35":"P","08":"N"}/* precision on the three ILS ends (Chart Supplement), 5010 marking type not retrieved */,instr:{"17":1,"26":1,"35":1},autoHold:200},
  KASE:{data:"field-KASE.json",
    end:{"15":[39,13.930547,106,52.388892,7680.3],"33":[39,12.694827,106,51.799207,7837.9]},
    mk:{"15":"N","33":"N"},instr:{"15":1},dt:{"33":1000},autoHold:200},
  KSBS:{data:"field-KSBS.json",end:{"14":[40,31.301848,106,52.196993,6874.7],"32":[40,30.649435,106,51.759230,6882.1]},mk:{"14":"B","32":"N"},instr:{"32":1},dt:{"32":600},autoHold:125},
  KHDN:{data:"field-KHDN.json",end:{"10":[40,29.202095,107,14.046920,6580.4],"28":[40,28.539568,107,12.073045,6606.2]},mk:{"10":"P","28":"P"},instr:{"10":1,"28":1},dt:{"10":510},autoHold:250},
  KEGE:{data:"field-KEGE.json",end:{"07":[39,38.461668,106,55.905333,6460.9],"25":[39,38.669667,106,54.007373,6547.4]},mk:{"07":"N","25":"P"},instr:{"25":1},dt:{"25":1000},autoHold:250},
  KGUC:{data:"field-KGUC.json",end:{"7":[38,31.946395,106,56.705175,7658.0],"25":[38,32.384462,106,54.814778,7679.5]},mk:{"7":"P","25":"N"},instr:{"7":1,"25":1},autoHold:250},
  KMTJ:{data:"field-KMTJ.json",end:{"17":[38,31.789898,107,53.564392,5693.7],"35":[38,30.142865,107,53.557750,5734.1],"13":[38,30.553458,107,54.291427,5698.5],"31":[38,29.614005,107,53.267497,5758.5]},mk:{"17":"P","35":"P","13":"N","31":"N"},instr:{"17":1,"35":1,"13":1},autoHold:250},
  KRIL:{data:"field-KRIL.json",end:{"08":[39,31.580792,107,44.423213,5470.2],"26":[39,31.611938,107,42.935230,5536.8]},mk:{"08":"N","26":"P"},instr:{"08":1,"26":1},autoHold:200},
  KANK:{data:"field-KANK.json",end:{"06":[38,32.096618,106,3.644348,7523.0],"24":[38,32.497645,106,2.190287,7384.7]},mk:{"06":"B","24":"B"},instr:{},autoHold:125},
  KGWS:{data:"field-KGWS.json",end:{"15":[39,30.602295,107,18.702283,5921.0],"33":[39,30.113142,107,18.391772,5909.0]},mk:{"15":"B","33":"B"},instr:{},noEdge:{"15/33":1},autoHold:125},
  KAEJ:{data:"field-KAEJ.json",end:{"15":[38,49.497460,106,7.524145,7950.4],"33":[38,48.205988,106,6.950310,7904.0]},mk:{"15":"N","33":"N"},instr:{"33":1},autoHold:125},
  KLMO:{data:"field-KLMO.json",end:{"11":[40,10.076522,105,10.251705,5055.3],"29":[40,9.650267,105,9.384468,5031.1]},mk:{"11":"B","29":"N"},instr:{"29":1},autoHold:125},
  KGNB:{data:"field-KGNB.json",end:{"09":[40,5.489635,105,55.523063,8160.1],"27":[40,5.316728,105,54.475103,8207.1]},mk:{"09":"N","27":"N"},instr:{},autoHold:125}
});
const fieldIds=()=>Object.keys(K.fields).filter(id=>!K.fields[id].off);
const CATN={B:0,N:1,P:2};
let CFG=null,PREC={},CAT=()=>1;/* set per field while building */
const sgnName=id=>id.replace(/^0+(?=\d)/,"");/* "03" is painted and signed as "3" */
const DATA={};K.data=DATA;K.ownsTaxiLights=id=>!!K.fields[id]&&!K.fields[id].off;K.stats={};K.state={};K.holds=[];

/* ---------- data: correct the runway ends before the world flattens the ground under them ---------- */
function fixRunways(){fieldIds().forEach(id=>{const ap=(W.airports||[]).find(a=>a.id===id);const cfg=K.fields[id];if(!ap||!W.T)return;
  const ll=e=>W.llToXZ(e[0]+e[1]/60,-(e[2]+e[3]/60));
  ap.rw.forEach(r=>{if(cfg.dt){if(cfg.dt[r.le]!=null)r.ldt=cfg.dt[r.le];if(cfg.dt[r.he]!=null)r.hdt=cfg.dt[r.he];}const a=cfg.end&&cfg.end[r.le],b=cfg.end&&cfg.end[r.he];if(!a||!b)return;const p=ll(a),q=ll(b);r.lx=p[0];r.lz=p[1];r.hx=q[0];r.hz=q[1];r.lel=a[4];r.hel=b[4];
    if(cfg.dt){if(cfg.dt[r.le]!=null)r.ldt=cfg.dt[r.le];if(cfg.dt[r.he]!=null)r.hdt=cfg.dt[r.he];}if(cfg.wid&&cfg.wid[r.le+"/"+r.he])r.wid=cfg.wid[r.le+"/"+r.he];});});}
if(W){
  const ol=W.load;W.load=async function(base){K.base=base||"";await Promise.all(fieldIds().map(async id=>{try{DATA[id]=await (await fetch((base||"")+"terrain/airports/"+K.fields[id].data)).json();}catch(e){DATA[id]=null;}}));return ol.apply(this,arguments);};
  const op=W.prepRunways;W.prepRunways=function(){fixRunways();const r=op.apply(this,arguments);const ids=fieldIds();VC.clear();
    K.rws=(W.rws||[]).filter(R=>{if(!R.ap||ids.indexOf(R.ap.id)<0)return false;const e=K.fields[R.ap.id].end;return e?!!(e[R.r.le]&&e[R.r.he]):R.paved;});K.rws.forEach(R=>{R.skip3d=true;R.kcap=K.fields[R.ap.id].capRange||300;R.ksnap=K.fields[R.ap.id].snap!==false;const m=R.hw+75+80+R.kcap;
      R.kbb=[Math.min(R.lx,R.lx+R.ux*R.len)-m,Math.max(R.lx,R.lx+R.ux*R.len)+m,Math.min(R.lz,R.lz+R.uz*R.len)-m,Math.max(R.lz,R.lz+R.uz*R.len)+m];});return r;};
  /* The terrain mesh near a field has 62.5 m triangles. Where the ground beside a runway is higher than the runway, a triangle that spans the
     runway edge would rise through the flat pavement. So within 75 m of a detailed runway the ground is kept no higher than the runway, rising
     back to the natural ground at 12 percent beyond that (SIM shaping). KAPA keeps its original 60 m limit (capRange); the other fields use
     300 m so that hilly ground beside a runway (KLXV, KASE) ramps back up instead of stepping, which kept the drawn triangles above the sim ground. */
  const og=W.ground;
  const capH=(x,z,g)=>{let h=g.h;for(const R of K.rws){const b=R.kbb;if(x<b[0]||x>b[1]||z<b[2]||z>b[3])continue;const px=x-R.lx,pz=z-R.lz,t=px*R.ux+pz*R.uz,s=Math.abs(-px*R.uz+pz*R.ux),pad=80,band=R.hw+75;
      const over=Math.max(0,-t-pad,t-R.len-pad),lat=Math.max(0,s-band),dd=Math.hypot(over,lat);if(dd>R.kcap)continue;
      const tc=Math.max(0,Math.min(R.len,t)),e=R.e0+(R.e1-R.e0)*tc/R.len,cap=e+dd*0.12;if(h>cap)h=cap;}return h;};
  /* near a detailed field (other than KAPA) the sim ground follows the drawn 62.5 m terrain triangles where they are higher, so the airplane
     sits on the surface that is drawn (on curved ground the triangles can be a meter above the smooth height) */
  const VC=new Map(),GD=62.5;const vH=(i,j)=>{const k=i+","+j;let v=VC.get(k);if(v===undefined){const x=i*GD,z=j*GD;v=capH(x,z,og.call(W,x,z));if(VC.size>200000)VC.clear();VC.set(k,v);}return v;};
  W.ground=function(x,z){const g=og.call(W,x,z);const L=K.rws;if(!L||!L.length)return g;
    let snap=false;for(const R of L){const b=R.kbb;if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]){if(R.ksnap){snap=true;break;}}}
    if(snap){const i=Math.floor(x/GD),j=Math.floor(z/GD),fx=x/GD-i,fz=z/GD-j;const h00=vH(i,j),h10=vH(i+1,j),h01=vH(i,j+1);
      const tri=fx+fz<=1?h00+fx*(h10-h00)+fz*(h01-h00):(()=>{const h11=vH(i+1,j+1);return h11+(1-fx)*(h01-h11)+(1-fz)*(h10-h11);})();g.h=Math.max(capH(x,z,g),tri);return g;}
    for(const R of L){const b=R.kbb;if(x<b[0]||x>b[1]||z<b[2]||z>b[3])continue;const px=x-R.lx,pz=z-R.lz,t=px*R.ux+pz*R.uz,s=Math.abs(-px*R.uz+pz*R.ux),pad=80,band=R.hw+75;
      const over=Math.max(0,-t-pad,t-R.len-pad),lat=Math.max(0,s-band),dd=Math.hypot(over,lat);if(dd>R.kcap)continue;
      const tc=Math.max(0,Math.min(R.len,t)),e=R.e0+(R.e1-R.e0)*tc/R.len,cap=e+dd*0.12;if(g.h>cap)g.h=cap;}
    return g;};
  const ob=W.build;W.build=function(){const R=ob.apply(this,arguments);try{attach(R);}catch(e){console.error("Airfield detail: "+(e&&e.stack||e));}return R;};}

/* ---------- stroke font: original clean vector strokes approximating the FAA runway numeral and sign shapes (no font files) ---------- */
const GL={"0":[[[0,1],[0,5],[1,6],[3,6],[4,5],[4,1],[3,0],[1,0],[0,1]]],"1":[[[1.1,1.1],[2.4,0],[2.4,6]]],
  "2":[[[0,1.2],[0.9,0],[3.1,0],[4,1],[4,2.2],[0,6],[4,6]]],"3":[[[0,0],[4,0],[1.7,2.6],[3,2.6],[4,3.6],[4,5],[3,6],[1,6],[0,5.1]]],
  "4":[[[3,6],[3,0],[0,4.2],[4,4.2]]],"5":[[[3.9,0],[0.3,0],[0,2.8],[2.9,2.6],[4,3.6],[4,5],[3,6],[1,6],[0,5.1]]],
  "6":[[[3.6,0],[1.6,0],[0,2],[0,5],[1,6],[3,6],[4,5],[4,3.7],[3,2.8],[1,2.8],[0,3.7]]],"7":[[[0,0],[4,0],[1.2,6]]],
  "8":[[[1,0],[3,0],[3.8,0.8],[3.8,2],[3,2.8],[1,2.8],[0.2,2],[0.2,0.8],[1,0]],[[1,2.8],[3,2.8],[4,3.8],[4,5],[3,6],[1,6],[0,5],[0,3.8],[1,2.8]]],
  "9":[[[0.4,6],[2.4,6],[4,4],[4,1],[3,0],[1,0],[0,1],[0,2.3],[1,3.2],[3,3.2],[4,2.3]]],
  "L":[[[0,0],[0,6],[4,6]]],"R":[[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]],[[2,3],[4,6]]],"C":[[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5]]],
  "A":[[[0,6],[2,0],[4,6]],[[0.7,4],[3.3,4]]],"B":[[[0,3],[3,3],[4,4],[4,5],[3,6],[0,6],[0,0],[2.8,0],[3.7,0.8],[3.7,2.2],[2.9,3]]],
  "D":[[[0,0],[0,6],[2.4,6],[4,4.4],[4,1.6],[2.4,0],[0,0]]],"S":[[[4,0.8],[3.2,0],[0.8,0],[0,0.8],[0,2.2],[0.8,3],[3.2,3],[4,3.8],[4,5.2],[3.2,6],[0.8,6],[0,5.2]]],
  "W":[[[0,0],[1,6],[2,2.4],[3,6],[4,0]]],"I":[[[2,0],[2,6]]],"H":[[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]],"-":[[[0.6,3],[3.4,3]]]};
function strokeGlyph(g,ch,x,y,w,h,lw){const P=GL[ch];if(!P)return;const r=lw/2,sx=(w-2*r)/4,sy=(h-2*r)/6;
  g.beginPath();P.forEach(line=>line.forEach((p,i)=>{const X=x+r+p[0]*sx,Y=y+r+p[1]*sy;i?g.lineTo(X,Y):g.moveTo(X,Y);}));g.stroke();}

/* ---------- shared shader pieces ---------- */
const NOISE=`float kH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(kH(i),kH(i+vec2(1,0)),f.x),mix(kH(i+vec2(0,1)),kH(i+vec2(1,1)),f.x),f.y);}
#if __VERSION__ >= 300
#define KFW(x) fwidth(x)
#else
#define KFW(x) (x*0.0+kAA)
#endif
float kBox(vec2 p,vec2 lo,vec2 hi,vec2 aa){vec2 a=smoothstep(lo-aa,lo+aa,p)*(1.0-smoothstep(hi-aa,hi+aa,p));return a.x*a.y;}
`;
/* a ground overlay is pulled toward the camera a little in eye space, so it always wins over the terrain mesh under it
   (works with the logarithmic depth buffer, where polygonOffset does not) */
const BIAS=`{float kd=length(mvPosition.xyz);float kb=(0.06+kd*0.0012)*uKBias;mvPosition.xyz*=max(0.0,1.0-kb/max(kd,0.01));gl_Position=projectionMatrix*mvPosition;}`;
function lam(opts,key,o){const m=new T.MeshLambertMaterial(opts);
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,o.uni||{});
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform float uKBias;varying vec3 vKW;"+(o.vsDecl||""))
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvKW=(modelMatrix*vec4(transformed,1.0)).xyz;"+(o.vs||""))
      .replace("#include <project_vertex>","#include <project_vertex>\n"+BIAS);
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform float uKq,uKDay,uKSeason;varying vec3 vKW;"+(o.fsDecl||"")+"\n"+NOISE)
      .replace("#include <map_fragment>","float kAA=length(vKW-cameraPosition)*0.0011+0.01;\n"+o.frag);
    if(window.FSUN&&FSUN.kfield)FSUN.kfield(sh,key);};
  m.customProgramCacheKey=()=>"kfield-"+key;return m;}

/* ---------- geometry helpers ---------- */
/* the height of the near terrain mesh (62.5 m grid, PlaneGeometry triangle split) at a point, so overlays sit on what is drawn */
const HC=new Map(),GD=62.5;const hAt=(i,j)=>{const k=i+","+j;let v=HC.get(k);if(v===undefined){v=W.ground(i*GD,j*GD).h;HC.set(k,v);}return v;};
const g0=(x,z)=>{const i=Math.floor(x/GD),j=Math.floor(z/GD),fx=x/GD-i,fz=z/GD-j;const h00=hAt(i,j),h10=hAt(i+1,j),h01=hAt(i,j+1);
  const tri=fx+fz<=1?h00+fx*(h10-h00)+fz*(h01-h00):(()=>{const h11=hAt(i+1,j+1);return h11+(1-fx)*(h01-h11)+(1-fz)*(h10-h11);})();return Math.max(tri,W.ground(x,z).h-0.05);};
function geo(pos,attrs,idx){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  for(const k in attrs)g.setAttribute(k,new T.Float32BufferAttribute(attrs[k].a,attrs[k].n));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;}
function inPoly(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(((a[1]>z)!==(b[1]>z))&&(x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]))c=!c;}return c;}
function segDist(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;let t=((px-a[0])*dx+(pz-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));const x=a[0]+dx*t,z=a[1]+dz*t;return {d:Math.hypot(px-x,pz-z),t,x,z};}
function densify(P,step){const out=[P[0]];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/step));for(let k=1;k<=n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}return out;}

function fixUp(g){/* make every triangle face up */const p=g.attributes.position.array,ix=g.index.array;for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
    const ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2];if(uz*vx-ux*vz<0){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}}g.computeVertexNormals();}

/* ---------- per field: runway frame helpers ---------- */
function prep(S){const ap=S.ap,D=S.D;const rws=K.rws.filter(r=>r.ap===ap);S.rws=rws;
  rws.forEach(Rw=>{Rw.kpad=[0,0];((D&&D.stop)||[]).forEach(s=>{if(s.r!==Rw.r.le+"/"+Rw.r.he&&s.r!==sgnName(Rw.r.le)+"/"+sgnName(Rw.r.he))return;s.p.forEach(q=>{const a=(q[0]-Rw.lx)*Rw.ux+(q[1]-Rw.lz)*Rw.uz;if(a<0)Rw.kpad[0]=Math.max(Rw.kpad[0],-a);if(a>Rw.len)Rw.kpad[1]=Math.max(Rw.kpad[1],a-Rw.len);});});});
  /* runway frame helpers: a = meters along from the le end, l = meters right of the le-to-he direction */
  S.P=(Rw,a,l)=>[Rw.lx+Rw.ux*a-Rw.uz*l,Rw.lz+Rw.uz*a+Rw.ux*l];
  S.local=(Rw,x,z)=>{const px=x-Rw.lx,pz=z-Rw.lz;return [px*Rw.ux+pz*Rw.uz,-px*Rw.uz+pz*Rw.ux];};
  S.onRunway=(x,z,m)=>rws.some(Rw=>{const [a,l]=S.local(Rw,x,z);return Math.abs(l)<Rw.hw+m&&a>-Rw.kpad[0]-m&&a<Rw.len+Rw.kpad[1]+m;});
  S.elevAt=(Rw,a)=>{const t=Math.max(0,Math.min(1,a/Rw.len));return Rw.e0+(Rw.e1-Rw.e0)*t;};}
function useCfg(S){CFG=S.cfg;PREC={};const mk=S.cfg.mk||{};Object.keys(mk).forEach(k=>{if(mk[k]==="P")PREC[k]=1;});CAT=id=>{const c=mk[id];return c==null?1:CATN[c];};}

/* a light buffer: one point cloud, color per direction */
function lightBuf(){const L={p:[],c1:[],c2:[],d:[],s:[]};
  L.light=(x,z,y,c1,c2,dir,mode,size)=>{L.p.push(x,y,z);L.c1.push(...c1);L.c2.push(...c2);L.d.push(dir?dir[0]:0,dir?dir[1]:0,mode);L.s.push(size||1);};
  L.mesh=()=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(L.p,3));g.setAttribute("c1",new T.Float32BufferAttribute(L.c1,3));g.setAttribute("c2",new T.Float32BufferAttribute(L.c2,3));
    g.setAttribute("ld",new T.Float32BufferAttribute(L.d,3));g.setAttribute("ls",new T.Float32BufferAttribute(L.s,1));const p=new T.Points(g,lightMat);p.frustumCulled=false;p.renderOrder=8;return p;};return L;}
const WH=[1,0.95,0.82],YE=[1,0.78,0.25],RE=[1,0.12,0.08],GR=[0.25,1,0.45],BL=[0.25,0.45,1],NO=[0,0,0];
let T=null,U=null,glyphTex=null,lightMat=null,SC=null;

/* ===== core: runways, blast pads, markings and runway lights (built for every listed field when the world is built) ===== */
function buildCore(S,R){useCfg(S);const cfg=S.cfg,ap=S.ap,rws=S.rws,P=S.P,elevAt=S.elevAt;const group=new T.Group();group.name="field-core-"+S.id;SC.add(group);S.core=group;
  let dc=0;const add=(m)=>{group.add(m);dc++;return m;};
  glyphTex=glyphTex||(()=>{const c=document.createElement("canvas");c.width=2048;c.height=512;const g=c.getContext("2d");g.fillStyle="#000";g.fillRect(0,0,2048,512);
    if("filter" in g)g.filter="blur(5px)";g.strokeStyle="#fff";g.lineWidth=32;g.lineJoin="miter";g.lineCap="butt";
    "0123456789LRC".split("").forEach((ch,i)=>strokeGlyph(g,ch,i*128+6,64,116,384,32));
    const t=new T.CanvasTexture(c);t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;return t;})();
  const slot=ch=>"0123456789LRC".indexOf(ch);

  const RWFRAG=`
 vec2 r=vRw;bool he=r.x>uRA.x*0.5;vec4 E=he?uHe:uLe;vec4 G=he?uGHe:uGLe;
 float hw=uRA.y,Wd=hw*2.0,L=uRA.x;
 float d=he?(L-r.x)-E.x:r.x-E.x;float lat=he?-r.y:r.y;float al=abs(lat);
 vec2 aa=max(KFW(vec2(lat,d))*0.7,vec2(0.02));
 float wm=0.0,ym=0.0;
 bool pad=r.x<0.0||r.x>L;
 if(!pad){
  if(d>=0.0){
   float nps=Wd>=149.0?6.0:Wd>=99.0?4.0:Wd>=74.0?3.0:2.0;
   if(d<175.0&&E.w>0.5){float k=floor((al-5.75)/11.5);if(k>=0.0&&k<nps){float x0=5.75+k*11.5;wm=max(wm,kBox(vec2(al,d),vec2(x0,20.0),vec2(x0+5.75,170.0),aa));}}
   float d0=E.w>0.5?190.0:20.0;
   if(G.z>=0.0){vec2 uv=vec2((lat+10.0)/20.0,(d-d0)/60.0);if(uv.x>0.0&&uv.x<1.0&&uv.y>0.0&&uv.y<1.0){float gg=texture2D(uKGlyph,vec2((G.z+uv.x)/16.0,(64.0+uv.y*384.0)/512.0)).r;float w=max(KFW(gg)*0.8,0.03);wm=max(wm,smoothstep(0.5-w,0.5+w,gg));}d0+=80.0;}
   if(d>d0&&d<d0+60.0){float x0=lat<0.0?-27.5:7.5;float s=lat<0.0?G.x:G.y;if(G.w<1.5){x0=-10.0;s=G.x;}vec2 uv=vec2((lat-x0)/20.0,(d-d0)/60.0);
    if(uv.x>0.0&&uv.x<1.0){float gg=texture2D(uKGlyph,vec2((s+uv.x)/16.0,(64.0+uv.y*384.0)/512.0)).r;float w=max(KFW(gg)*0.8,0.03);wm=max(wm,smoothstep(0.5-w,0.5+w,gg));}}
   float ai=Wd>=149.0?36.0:Wd>=99.0?24.0:Wd>=74.0?18.0:14.4,aw=Wd>=149.0?30.0:Wd>=99.0?20.0:Wd>=74.0?15.0:12.0,alen=L-uLe.x-uHe.x>=4200.0?150.0:100.0;
   if(E.w>0.5)wm=max(wm,kBox(vec2(al,d),vec2(ai,1020.0),vec2(ai+aw,1020.0+alen),aa));
   if(E.z>0.5){float f=Wd/150.0,bw=6.0*f,bs=5.0*f,bi=36.0*f;
    for(int i=0;i<5;i++){float D=i==0?500.0:i==1?1500.0:i==2?2000.0:i==3?2500.0:3000.0;float nb=i==0?3.0:i<3?2.0:1.0;
     if(abs(D+37.5-(L-uLe.x-uHe.x)*0.5)<900.0+37.5)continue;
     if(d>D-2.0&&d<D+77.0){float k=floor((al-bi)/(bw+bs));if(k>=0.0&&k<nb){float x0=bi+k*(bw+bs);wm=max(wm,kBox(vec2(al,d),vec2(x0,D),vec2(x0+bw,D+75.0),aa));}}}}
   if(d<10.0)wm=max(wm,E.x>0.0?kBox(vec2(al,d),vec2(-1.0,0.0),vec2(hw,10.0),aa):0.0);
  }else{
   /* displaced threshold area (approximation of AC 150/5340-1M Fig. A-7): arrows on the centerline and a row of arrowheads */
   float q=-d;
   float m1=0.0;float k=floor((q-60.0)/200.0);float tip=60.0+k*200.0;
   if(k>=0.0&&tip+150.0<E.x){float u=q-tip;if(u>0.0&&u<30.0){m1=1.0-smoothstep(4.0-aa.y*3.0,4.0+aa.y*3.0,abs(u-al*4.0));m1*=step(al,7.5);}
     if(u>=26.0&&u<150.0)m1=max(m1,1.0-smoothstep(0.75-aa.x,0.75+aa.x,al));}
   float ah=q-15.0;if(ah>0.0&&ah<30.0&&E.x>60.0){float c1=0.17*Wd,c2=0.39*Wd;float lx=min(abs(al-c1),abs(al-c2));m1=max(m1,(1.0-smoothstep(4.0-aa.y*3.0,4.0+aa.y*3.0,abs(ah-lx*4.0)))*step(lx,7.5));}
   wm=max(wm,m1);}
  float cw=E.z>0.5||(he?uLe.z:uHe.z)>0.5?3.0:max(E.w,he?uLe.w:uHe.w)<0.5?1.0:1.5;
  float s0=uRB.x,s1=L-uRB.y;
  if(r.x>s0&&r.x<s1&&mod(r.x-s0,200.0)<120.0)wm=max(wm,kBox(vec2(lat,mod(r.x-s0,200.0)),vec2(-cw*0.5,0.0),vec2(cw*0.5,120.0),vec2(aa.x,0.001)));
  if(uRB.z>0.5)wm=max(wm,kBox(vec2(al,0.5),vec2(hw-3.0,0.0),vec2(hw,1.0),vec2(aa.x,0.001)));
 }else{
  float q=r.x<0.0?-r.x:r.x-L;float s=mod(q-al-6.0,50.0);
  ym=(1.0-smoothstep(4.24-aa.y,4.24+aa.y,s))*step(al,hw-1.5)*step(2.0,q);}
 vec2 p=vec2(lat,d);vec3 c=uKCol;
 float n1=kN(r*0.031),n2=kN(r*0.17+3.0),n3=kN(r*2.7);
 c*=0.93+0.10*n1+0.06*n2;
 float fine=1.0-smoothstep(0.08,0.35,aa.y);
 float seam=0.0;
 if(uKq>0.5){c*=1.0+(n3-0.5)*0.16*fine;
  seam=(1.0-smoothstep(0.12,0.12+aa.x*1.5,abs(mod(r.y+6.25,12.5)-6.25)))*0.05;c*=1.0-seam;
  float cr=abs(fract(r.x/47.0+kN(vec2(r.y*0.08,r.x*0.02))*0.6)-0.5);c*=1.0-0.18*(1.0-smoothstep(0.004,0.004+aa.y/47.0*1.5,cr))*step(0.55,kN(vec2(r.x*0.02,r.y*0.15)))*fine;}
 if(pad)c*=0.86;
 vec3 paint=mix(vec3(0.92,0.92,0.89),vec3(0.95,0.74,0.20),step(0.5,ym));float pm=max(wm,ym)*(0.82+0.18*kN(r*0.7));
 c=mix(c,paint,pm);
 if(uKq>0.5&&!pad&&d>0.0){float rb=smoothstep(150.0,600.0,d)*(1.0-smoothstep(1600.0,3600.0,d))*(1.0-smoothstep(Wd*0.10,Wd*0.25,al));
  rb*=0.45+0.9*kN(vec2(lat*0.9,d*0.004))*kN(vec2(lat*0.25,d*0.02));c*=1.0-0.62*clamp(rb,0.0,1.0);}
 float pv=1.0-smoothstep(hw-aa.x,hw+aa.x,abs(r.y));
 float sh=0.32*(1.0-smoothstep(hw,hw+11.0,abs(r.y)));
 diffuseColor.rgb=mix(vec3(0.42,0.39,0.33),c,pv);diffuseColor.a=max(pv,sh);
`;
  const rwMats=[];
  rws.forEach(Rw=>{const L=Rw.len,hw=Rw.hw,sh=3.5,p0=-Rw.kpad[0],p1=L+Rw.kpad[1];const cuts=[p0];for(let a=Math.max(0,p0);a<p1;a+=30){if(a>p0)cuts.push(a);}if(Rw.kpad[0]>0)cuts.push(0);cuts.push(L);cuts.push(p1);
    const A=[...new Set(cuts.map(v=>+v.toFixed(2)))].sort((a,b)=>a-b),lats=[-hw-sh,-hw,0,hw,hw+sh];
    const pos=[],rw=[],idx=[];A.forEach((a,i)=>{const e=elevAt(Rw,a);lats.forEach((l,j)=>{const [x,z]=P(Rw,a,l);const y=Math.abs(l)>hw?Math.max(g0(x,z),e-0.25)+0.12:e+0.12;pos.push(x,y,z);rw.push(a/FT,l/FT);
      if(i>0&&j>0){const k=i*5+j;idx.push(k-6,k-5,k-1,k-5,k,k-1);}});});
    /* triangle winding: the strip normals must point up */
    const g=geo(pos,{aRw:{a:rw,n:2}},idx);fixUp(g);
    const le=Rw.r.le,hi=Rw.r.he,gs=id=>{const n=id.replace(/[LRC]$/,"").replace(/^0+(?=\d)/,""),l=id.slice(id.replace(/[LRC]$/,"").length);return new T.Vector4(slot(n[0]),slot(n[1]||n[0]),l?slot(l):-1,n.length);};
    const desig=id=>CAT(id)>0?(/[LRC]$/.test(id)?330:250):(/[LRC]$/.test(id)?160:80);
    const uni={uRA:{value:new T.Vector2(L/FT,hw/FT)},uLe:{value:new T.Vector4(Rw.r.ldt||0,Rw.kpad[0]/FT,PREC[le]?1:0,CAT(le))},uHe:{value:new T.Vector4(Rw.r.hdt||0,Rw.kpad[1]/FT,PREC[hi]?1:0,CAT(hi))},
      uGLe:{value:gs(le)},uGHe:{value:gs(hi)},uRB:{value:new T.Vector3((Rw.r.ldt||0)+desig(le)+40,(Rw.r.hdt||0)+desig(hi)+40,PREC[le]||PREC[hi]?1:0)},
      uKCol:{value:new T.Color(0.40,0.40,0.40)},uKGlyph:{value:glyphTex}};
    const m=lam({transparent:true,depthWrite:true},"rw",{uni,vsDecl:"attribute vec2 aRw;varying vec2 vRw;",vs:"vRw=aRw;",fsDecl:"varying vec2 vRw;uniform vec2 uRA;uniform vec4 uLe,uHe,uGLe,uGHe;uniform vec3 uRB,uKCol;uniform sampler2D uKGlyph;",frag:RWFRAG});
    m.userData.uni=uni;rwMats.push({m,Rw});const mesh=new T.Mesh(g,m);mesh.renderOrder=3;mesh.receiveShadow=true;add(mesh);});
  S.rwMats=rwMats;


  lightMat=lightMat||new T.ShaderMaterial({uniforms:{uInt:{value:1},uSz:{value:1},uPix:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,
    vertexShader:`attribute vec3 c1,c2,ld;attribute float ls;uniform float uInt,uSz,uPix;varying vec3 vC;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
 vec3 tc=cameraPosition-position;float dist=length(tc);vec2 h=normalize(tc.xz+vec2(1e-4));vec3 col=c1;
 if(ld.z>0.5){float f=dot(h,ld.xy);float up=clamp(tc.y/dist,0.0,1.0);float beam=1.0-smoothstep(0.25,0.6,up);
  col=f>=0.0?c1*smoothstep(-0.05,0.3,f):c2*smoothstep(-0.05,0.3,-f);col*=beam;}
 float b=clamp(600.0/dist,0.5,1.0);vC=col*uInt*(0.55+0.45*b);
 gl_PointSize=max(1.5,ls*uSz*uPix*clamp(9.0*sqrt(150.0/max(dist,1.0)),3.0,12.0));
 if(dot(col,col)<0.0004)gl_PointSize=0.0;}`,
    fragmentShader:`varying vec3 vC;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float r=length(gl_PointCoord-0.5);float a=1.0-smoothstep(0.12,0.5,r);gl_FragColor=vec4(vC*a*1.4,a);}`});

  /* ===== 6. lights: one point cloud with direction-dependent color ===== */
  const L=lightBuf(),light=L.light;
  rws.forEach(Rw=>{const Lft=Rw.len/FT,ldt=(Rw.r.ldt||0),hdt=(Rw.r.hdt||0),le=Rw.r.le,hi=Rw.r.he;
    if(cfg.noEdge&&cfg.noEdge[le+"/"+hi])return;/* no runway lights (Chart Supplement: edge reflectors) */
    /* edge lights (MIRL or HIRL per the Chart Supplement) at equal spacing of no more than 200 ft, 2 ft outside the edge */
    const n=Math.ceil(Lft/200);const cz=(a,instr)=>instr&&a>Lft-Math.min(2000,Lft/2);
    for(let i=0;i<=n;i++){const a=i*Lft/n;
      const leC=a<ldt-1?RE:(cz(a,(cfg.instr||{})[le])?YE:WH),heA=Lft-a,heC=heA<hdt-1?RE:(cz(heA,(cfg.instr||{})[hi])?YE:WH);
      [-1,1].forEach(sd=>{const [x,z]=P(Rw,a*FT,sd*(Rw.hw+0.6));light(x,z,elevAt(Rw,a*FT)+0.36,leC,heC,[-Rw.ux,-Rw.uz],1,1);});}
    /* threshold (green) and runway end (red) lights; precision runway across the width at 10 ft, others in groups of four each side (SIM count) */
    [["le",0,ldt,-1],["he",Rw.len,hdt,1]].forEach(([end,aEnd,dt,out])=>{const prec=PREC[Rw.r[end]],fx=Rw.ux*out,fz=Rw.uz*out;/* (fx,fz) points outward, toward the approach */
      const lats=[];if(prec){for(let o=-Rw.hw;o<=Rw.hw+0.01;o+=3.05)lats.push(o);}else{for(let k=0;k<4;k++){lats.push(-Rw.hw+k*3.05,Rw.hw-k*3.05);}}
      const ap_=aEnd+out*0.6,y=elevAt(Rw,aEnd)+0.3;
      if(!dt){lats.forEach(o=>{const [x,z]=P(Rw,ap_,o);light(x,z,y,GR,RE,[fx,fz],1,1.1);});}
      else{lats.forEach(o=>{const [x,z]=P(Rw,ap_,o);light(x,z,y,RE,NO,[-fx,-fz],2,1.1);});
        const at=aEnd-out*dt*FT;for(let k=0;k<5;k++)[-1,1].forEach(sd=>{const [x,z]=P(Rw,at,sd*(Rw.hw+1+k*3.05));light(x,z,elevAt(Rw,at)+0.3,GR,NO,[fx,fz],2,1.1);});}});
    /* runway centerline lights (Chart Supplement "CL"): every 50 ft, white; for the last 3,000 ft alternating red and white, last 1,000 ft red (AC 150/5340-30) */
    if(cfg.cl&&(cfg.cl[le]||cfg.cl[hi])){const n2=Math.floor(Lft/50);for(let i=1;i<n2;i++){const a=i*50,ra=Lft-a;/* remaining distance for a pilot landing on le is Lft-a */
      const col=rem=>rem<1000?RE:rem<3000?(i%2?RE:WH):WH;const [x,z]=P(Rw,a*FT,0.25);light(x,z,elevAt(Rw,a*FT)+0.08,col(ra),col(a),[-Rw.ux,-Rw.uz],1,0.85);}}
    /* touchdown zone lights (Chart Supplement "TDZL"): rows of three white lights each side of the centerline, every 100 ft to 3,000 ft (layout from AC 150/5340-30, simplified) */
    [["le",0,1],["he",Rw.len,-1]].forEach(([end,aEnd,dir])=>{if(!(cfg.tdz&&cfg.tdz[Rw.r[end]]))return;const dt=(end==="le"?ldt:hdt)*FT;
      for(let a=100;a<=Math.min(3000,Lft/2);a+=100){const al=aEnd+dir*(dt+a*FT);[-1,1].forEach(sd=>{for(let k=0;k<3;k++){const [x,z]=P(Rw,al,sd*(11+k*1.5));light(x,z,elevAt(Rw,al)+0.08,WH,NO,[-Rw.ux*dir,-Rw.uz*dir],2,0.8);}});}});});

  if(L.p.length){add(L.mesh());if(window.FSUN&&FSUN.kreflect)FSUN.kreflect(group,L,g0);}
  K.stats[S.id]={coreDrawCalls:dc,runwayLights:L.p.length/3};}

/* holds from OSM: named "A15@17L/35R" or unnamed (runway and taxiway found here) */
function holdsFor(S){const D=S.D,F=S.F;return ((D&&D.hold)||(F&&F.hold)||[]).filter(h=>h.k!=="intermediate");}

/* ===== detail: taxiways, aprons, holds, signs, taxiway lights, grass (nearest fields only) ===== */
function buildDetail(S,R){useCfg(S);const t0=performance.now();const cfg=S.cfg,ap=S.ap,D=S.D,F=S.F,rws=S.rws,P=S.P,local=S.local,onRunway=S.onRunway,elevAt=S.elevAt;
  const group=new T.Group();group.name="field-detail-"+S.id;SC.add(group);S.group=group;S.disp=[];S.gone=false;
  const taxi=(D&&D.taxi)||(F&&F.taxi)||[],aprons=(D&&D.apron)||[];
  let dc=0;const add=(m)=>{group.add(m);dc++;return m;};
  /* an unnamed OSM hold (or one made by autoHold) gets its runway from the geometry and its name from the OSM taxiway ref, if any */
  const resolveHold=h=>{if(h.n&&h.n.indexOf("@")>0&&h.n.split("@")[1])return h;let best=null,bd=1e9;rws.forEach(Rw=>{const [a,l]=local(Rw,h.x,h.z);if(a<-60||a>Rw.len+60)return;if(Math.abs(l)<bd){bd=Math.abs(l);best=Rw;}});
    if(!best||bd>140)return null;let tn="",td=1e9;taxi.forEach(tw=>{for(let i=0;i<tw.p.length-1;i++){const s=segDist(h.x,h.z,tw.p[i],tw.p[i+1]);if(s.d<td){td=s.d;tn=tw.r||"";}}});
    return {n:(td<12?tn:"")+"@"+best.r.le+"/"+best.r.he,x:h.x,z:h.z};};
  const holds=holdsFor(S).slice();
  /* autoHold: a holding position on every taxiway that crosses onto a runway where OSM has none within 60 m (SIM distance from the table) */
  if(cfg.autoHold){const dist=cfg.autoHold*FT;taxi.forEach(tw=>{const Pd=densify(tw.p,1.0);rws.forEach(Rw=>{const lim=Rw.hw+dist;
      for(let i=1;i<Pd.length;i++){const [a0,l0]=local(Rw,Pd[i-1][0],Pd[i-1][1]),[a1,l1]=local(Rw,Pd[i][0],Pd[i][1]);if(a1<-Rw.kpad[0]-30||a1>Rw.len+Rw.kpad[1]+30)continue;
        if((Math.abs(l0)-dist)*(Math.abs(l1)-dist)>0)continue;const dx=Pd[i][0]-Pd[i-1][0],dz=Pd[i][1]-Pd[i-1][1],L=Math.hypot(dx,dz)||1;if(Math.abs((dx*Rw.ux+dz*Rw.uz)/L)>0.87)continue;/* not along a parallel taxiway */
        const q=Pd[i];if(holds.some(h=>Math.hypot(h.x-q[0],h.z-q[1])<60))continue;holds.push({n:(tw.r||"")+"@"+Rw.r.le+"/"+Rw.r.he,x:q[0],z:q[1],auto:1});}});});}
  /* ===== 3. taxiways and aprons ===== */
  const apPolys=aprons.map(a=>a.p);const onApron=(x,z)=>apPolys.some(p=>inPoly(p,x,z));
  const tx={pos:[],t:[],c:[],idx:[]},mk={pos:[],m:[],h:[],c:[],idx:[]};
  const YEL=[0.93,0.72,0.16],WHT=[0.93,0.93,0.9],BLK=[0.06,0.06,0.06];
  /* a painted rectangle: center, unit direction (along), half length, half width; covered with a margin so the shader can anti-alias it */
  function stripe(cx,cz,ux,uz,hl,hwid,col,lift){const m=0.25,n=mk.pos.length/3;const L2=hl+m,W2=hwid+m;
    [[-W2,-L2],[W2,-L2],[W2,L2],[-W2,L2]].forEach(([l,a])=>{const x=cx+ux*a-uz*l,z=cz+uz*a+ux*l;mk.pos.push(x,g0(x,z)+(lift||0.2),z);mk.m.push(l,a);mk.h.push(hwid,hl);mk.c.push(col[0],col[1],col[2]);});
    mk.idx.push(n,n+2,n+1,n,n+3,n+2);}
  const runs=[];
  taxi.forEach((tw,wi)=>{const Pd=densify(tw.p,2.5),hw=(tw.w||15)/2;let cur=null;
    Pd.forEach((q,i)=>{const bad=onRunway(q[0],q[1],0);if(bad){if(cur&&cur.p.length>1)runs.push(cur);cur=null;return;}if(!cur)cur={p:[],hw,wi,r:tw.r,apron:true};cur.p.push(q);});
    if(cur&&cur.p.length>1)runs.push(cur);});
  runs.forEach(run=>{const mid=run.p[Math.floor(run.p.length/2)];run.apron=onApron(mid[0],mid[1]);});
  runs.forEach(run=>{const Q=run.p,hw=run.hw,n=Q.length;
    /* yellow centerline, 6 in wide (AC 150/5340-1M 4.2) */
    for(let i=0;i<n-1;i++){const a=Q[i],b=Q[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<0.2)continue;stripe((a[0]+b[0])/2,(a[1]+b[1])/2,dx/L,dz/L,L/2+0.05,0.0762,YEL,0.22);}
    if(run.apron)return;
    const ext=hw+2.6;run.v0=tx.pos.length/3;
    /* independent quads per segment plus a fan at each joint: no fold-over on tight fillets */
    const V=(x,z,o,al)=>{tx.pos.push(x,g0(x,z)+0.16,z);tx.t.push(o,al);tx.c.push(0.42,0.42,0.42);return tx.pos.length/3-1;};
    let prevN=null;
    for(let i=0;i<n-1;i++){const a=Q[i],b=Q[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<0.05)continue;const nx=-dz/L,nz=dx/L;
      const v0=V(a[0]-nx*ext,a[1]-nz*ext,-ext,i*2.5),v1=V(a[0]+nx*ext,a[1]+nz*ext,ext,i*2.5),v2=V(b[0]-nx*ext,b[1]-nz*ext,-ext,i*2.5+L),v3=V(b[0]+nx*ext,b[1]+nz*ext,ext,i*2.5+L);
      tx.idx.push(v0,v1,v3,v0,v3,v2);
      if(prevN){const c=V(a[0],a[1],0,i*2.5);[-1,1].forEach(sd=>{const p1=V(a[0]+prevN[0]*ext*sd,a[1]+prevN[1]*ext*sd,ext*sd,i*2.5),p2=V(a[0]+nx*ext*sd,a[1]+nz*ext*sd,ext*sd,i*2.5);tx.idx.push(c,p1,p2);});}
      prevN=[nx,nz];}
    run.v1=tx.pos.length/3;});
  const TXFRAG=`
 float tl=abs(vTx.x),hw=uTxW;vec2 aa=max(KFW(vec2(tl,vTx.y))*0.7,vec2(0.01));
 vec3 c=diffuseColor.rgb*(0.92+0.10*kN(vKW.xz*0.09)+0.06*kN(vKW.xz*0.5));
 if(uKq>0.5)c*=1.0+(kN(vKW.xz*9.0)-0.5)*0.14*(1.0-smoothstep(0.03,0.12,aa.x));
 diffuseColor.rgb=c;diffuseColor.a=1.0-smoothstep(hw-0.35,hw+0.35,tl);`;
  let txMesh=null;const txUni={uKTx:{value:new T.Color(0.30,0.30,0.30)},uTxW:{value:7.5}};
  const txMat=lam({transparent:true,depthWrite:false,vertexColors:true},"tx",{uni:txUni,vsDecl:"attribute vec2 aTx;varying vec2 vTx;",vs:"vTx=aTx;",fsDecl:"varying vec2 vTx;uniform vec3 uKTx;uniform float uTxW;",frag:TXFRAG});
  if(tx.idx.length){const g=geo(tx.pos,{aTx:{a:tx.t,n:2},color:{a:tx.c,n:3}},tx.idx);fixUp(g);const m=new T.Mesh(g,txMat);txMesh=m;m.renderOrder=2;m.receiveShadow=true;add(m);}
  function fixUp(g){/* make every triangle face up */const p=g.attributes.position.array,ix=g.index.array;for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
      const ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2];if(uz*vx-ux*vz<0){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}}g.computeVertexNormals();}

  /* aprons: OSM polygons triangulated and split into small triangles that follow the ground; concrete gets 20 ft joints (SIM spacing) */
  const apr={pos:[],c:[],k:[],idx:[]};const apronInfo=[];
  aprons.forEach((a,ai)=>{let tris;try{tris=T.ShapeUtils.triangulateShape(a.p.map(q=>new T.Vector2(q[0],q[1])),[]);}catch(e){tris=[];}
    const conc=a.s==="concrete"?1:0;apronInfo.push({p:a.p,conc,col:null,v0:apr.pos.length/3});
    const out=[];const split=(A,B,C,dep)=>{const l1=Math.hypot(A[0]-B[0],A[1]-B[1]),l2=Math.hypot(B[0]-C[0],B[1]-C[1]),l3=Math.hypot(C[0]-A[0],C[1]-A[1]),mx=Math.max(l1,l2,l3);
      if(mx<22||dep>12){out.push([A,B,C]);return;}if(mx===l1){const M=[(A[0]+B[0])/2,(A[1]+B[1])/2];split(A,M,C,dep+1);split(M,B,C,dep+1);}
      else if(mx===l2){const M=[(B[0]+C[0])/2,(B[1]+C[1])/2];split(A,B,M,dep+1);split(A,M,C,dep+1);}else{const M=[(C[0]+A[0])/2,(C[1]+A[1])/2];split(A,B,M,dep+1);split(M,B,C,dep+1);}};
    tris.forEach(t=>split(a.p[t[0]],a.p[t[1]],a.p[t[2]],0));
    out.forEach(t=>{const n=apr.pos.length/3;t.forEach(q=>{apr.pos.push(q[0],g0(q[0],q[1])+0.13,q[1]);apr.c.push(0.5,0.5,0.5);apr.k.push(conc);});apr.idx.push(n,n+1,n+2);});
    apronInfo[ai].v1=apr.pos.length/3;});
  let apronMesh=null;
  if(apr.idx.length){const g=geo(apr.pos,{color:{a:apr.c,n:3},aConc:{a:apr.k,n:1}},apr.idx);fixUp(g);
    const m=lam({vertexColors:true},"ap",{vsDecl:"attribute float aConc;varying float vConc;",vs:"vConc=aConc;",fsDecl:"varying float vConc;",frag:`
 vec3 c=diffuseColor.rgb*(0.94+0.08*kN(vKW.xz*0.07)+0.05*kN(vKW.xz*0.6));
 if(uKq>1.5&&vConc>0.5){vec2 q=vKW.xz/6.096;vec2 f=abs(fract(q)-0.5);vec2 w=max(KFW(q),vec2(0.002));float j=max(1.0-smoothstep(0.0,w.x*1.5+0.006,0.5-f.x),1.0-smoothstep(0.0,w.y*1.5+0.006,0.5-f.y));c*=1.0-0.22*j*(1.0-smoothstep(0.05,0.2,w.x));}
 if(uKq>0.5)c*=1.0+(kN(vKW.xz*8.0)-0.5)*0.10*(1.0-smoothstep(0.03,0.12,KFW(vKW.x)));
 diffuseColor.rgb=c;`});
    apronMesh=new T.Mesh(g,m);apronMesh.receiveShadow=true;apronMesh.renderOrder=1;add(apronMesh);}
  S.apronMesh=apronMesh;

  /* ===== holding position markings, enhanced centerlines, ILS critical area, surface painted holding signs ===== */
  const nearestTaxi=(x,z)=>{let best=null;taxi.forEach((tw,wi)=>{for(let i=0;i<tw.p.length-1;i++){const s=segDist(x,z,tw.p[i],tw.p[i+1]);if(!best||s.d<best.d)best={d:s.d,wi,i,x:s.x,z:s.z,t:s.t};}});return best;};
  /* walk along a taxiway polyline from (segment i, param t) by dist meters in direction sgn (+1 toward later points) */
  function walk(wi,i,t,sgn,dist){const Pp=taxi[wi].p;let x=Pp[i][0]+(Pp[i+1][0]-Pp[i][0])*t,z=Pp[i][1]+(Pp[i+1][1]-Pp[i][1])*t,j=sgn>0?i+1:i,left=dist,ux=0,uz=0;
    while(true){if(j<0||j>=Pp.length)return {x,z,ux,uz,done:true};const tx_=Pp[j][0],tz_=Pp[j][1],L=Math.hypot(tx_-x,tz_-z);
      if(L>1e-6){ux=(tx_-x)/L;uz=(tz_-z)/L;}if(L>=left&&L>1e-6){const f=left/L;return {x:x+(tx_-x)*f,z:z+(tz_-z)*f,ux,uz,done:false};}left-=L;x=tx_;z=tz_;j+=sgn;}}
  const rwByName=n=>rws.find(Rw=>Rw.r.le+"/"+Rw.r.he===n);
  const seen=[];const holdList=[];
  holds.forEach(h0=>{const h=resolveHold(h0);if(!h)return;const [tname,rname]=h.n.split("@");const Rw=rwByName(rname);if(!Rw)return;if(seen.some(s=>s.n===h.n&&Math.hypot(s.x-h.x,s.z-h.z)<30))return;seen.push(h);
    const nt=nearestTaxi(h.x,h.z);if(!nt||nt.d>12)return;const tw=taxi[nt.wi],a=tw.p[nt.i],b=tw.p[nt.i+1];let ux=b[0]-a[0],uz=b[1]-a[1];const L=Math.hypot(ux,uz)||1;ux/=L;uz/=L;
    const [ra,rl]=local(Rw,nt.x,nt.z);const toward=-Math.sign(rl);/* lateral direction toward the runway centerline, in runway-right units */
    const vx=-Rw.uz*toward,vz=Rw.ux*toward;let sgn=1;if(ux*vx+uz*vz<0){ux=-ux;uz=-uz;sgn=-1;}
    holdList.push({name:tname,rname,Rw,x:nt.x,z:nt.z,ux,uz,hw:(tw.w||15)/2,wi:nt.wi,i:nt.i,t:nt.t,sgn});});
  holdList.forEach(H=>{const {x,z,ux,uz,hw}=H,nx=-uz,nz=ux;
    /* runway holding position marking, Pattern A: two solid and two dashed yellow lines, 12 in wide with 12 in spaces; dashes 3 ft, gaps 3 ft (AC 150/5340-1M) */
    [-3,-1,1,3].forEach((o,k)=>{const cx=x+ux*o*FT,cz=z+uz*o*FT;if(k<2)stripe(cx,cz,nx,nz,hw,0.1524,YEL,0.24);
      else for(let s=-hw+0.45;s<hw;s+=1.83){const sx=cx+nx*s,sz=cz+nz*s;stripe(sx,sz,nx,nz,0.4572,0.1524,YEL,0.24);}});
    /* enhanced taxiway centerline: 150 ft on the holding side, dashes 9 ft with 3 ft gaps, either side of the centerline */
    for(let s=1.2;s<150*FT;s+=12*FT){const p1=walk(H.wi,H.i,H.t,-H.sgn,s+4.5*FT);if(p1.done&&s>10)break;[-1,1].forEach(sd=>{const off=0.3048*sd;stripe(p1.x-p1.uz*off,p1.z+p1.ux*off,p1.ux,p1.uz,4.5*FT,0.0762,YEL,0.24);});}
    H.inscr=holdText(H);});
  function holdText(H){const Rw=H.Rw,[la,ll]=local(Rw,H.x,H.z);/* viewer faces (ux,uz) toward the runway; left vector: */const lx=H.uz,lz=-H.ux;
    const leX=Rw.lx,leZ=Rw.lz;const leftIsLe=(leX-H.x)*lx+(leZ-H.z)*lz>0,a=sgnName(Rw.r.le),b=sgnName(Rw.r.he);return leftIsLe?a+"-"+b:b+"-"+a;}
  /* ILS critical area marking at an ILS hold from the field table (Pattern B: two 2 ft lines 4 ft apart joined by 1 ft rungs in pairs, repeating every 10 ft) */
  const ilsList=[];(cfg.ils||[]).forEach(IH=>{const nt=nearestTaxi(IH.p[0],IH.p[1]);if(nt&&nt.d<12){const tw=taxi[nt.wi],a=tw.p[nt.i],b=tw.p[nt.i+1];let ux=b[0]-a[0],uz=b[1]-a[1];const L=Math.hypot(ux,uz)||1;ux/=L;uz/=L;
    /* the hold faces aircraft taxiing in the table's direction (toward the critical area) */
    if(ux*IH.dir[0]+uz*IH.dir[1]<0){ux=-ux;uz=-uz;}const hw=(tw.w||15)/2,nx=-uz,nz=ux;const x=nt.x,z=nt.z;
    [-3,3].forEach(o=>stripe(x+ux*o*FT,z+uz*o*FT,nx,nz,hw,0.3048,YEL,0.24));
    for(let s=-hw+0.5;s<hw-0.3;s+=10*FT){[-1,1].forEach(k=>{const sx=x+nx*(s+k*0.3048),sz=z+nz*(s+k*0.3048);stripe(sx,sz,ux,uz,2*FT,0.1524,YEL,0.24);});}
    ilsList.push({x,z,ux,uz,hw,name:"ILS"});}});
  const mkMat=lam({vertexColors:true,transparent:true,depthWrite:false},"mk",{vsDecl:"attribute vec2 aM,aMH;varying vec2 vM,vMH;",vs:"vM=aM;vMH=aMH;",fsDecl:"varying vec2 vM,vMH;",frag:`
 vec2 w=max(KFW(vM),vec2(0.002));vec2 cv=clamp((vMH-abs(vM))/w+0.5,0.0,1.0);float a=cv.x*cv.y;
 float wear=0.85+0.15*kN(vKW.xz*1.3);diffuseColor.rgb*=wear;diffuseColor.a=a*min(1.0,0.4+0.6*min(vMH.x/w.x,1.0));`});
  if(mk.idx.length){const g=geo(mk.pos,{aM:{a:mk.m,n:2},aMH:{a:mk.h,n:2},color:{a:mk.c,n:3}},mk.idx);fixUp(g);const m=new T.Mesh(g,mkMat);m.renderOrder=4;add(m);}

  /* ===== 4. signs: one texture atlas, merged geometry ===== */
  const AT=document.createElement("canvas");AT.width=2048;AT.height=1024;const ag=AT.getContext("2d");ag.fillStyle="#000";ag.fillRect(0,0,2048,1024);
  let ax=0,ay=0;const regions={};
  /* sign legend layout: panel height 2x legend (size 2 sign: 15 in legend, about 30 in face; SIM proportions) */
  function signRegion(kind,parts){const key=kind+"|"+JSON.stringify(parts);if(regions[key])return regions[key];const H=128,lh=56,cw=lh*0.62,sp=lh*0.24,pad=lh*0.5;
    let w=pad*2;parts.forEach((p,i)=>{if(i)w+=sp*1.6;if(p.arrow!=null)w+=lh*0.9;else w+=p.t.length*cw+(p.t.length-1)*sp;});w=Math.ceil(w);
    if(ax+w>2048){ax=0;ay+=H+4;}if(ay+H>1024)return null;const x0=ax,y0=ay;ax+=w+4;
    const bg=kind==="M"||kind==="P"?"#c4161c":kind==="L"?"#111":"#f2c21b",fg=kind==="M"||kind==="P"?"#fff":kind==="L"?"#f2c21b":"#111";
    ag.fillStyle=bg;ag.fillRect(x0,y0,w,H);if(kind==="L"){ag.strokeStyle=fg;ag.lineWidth=6;ag.strokeRect(x0+10,y0+10,w-20,H-20);}
    let cx=x0+pad;const ty=y0+(H-lh)/2;
    parts.forEach((p,i)=>{if(i)cx+=sp*1.6;
      const draw=(col,lw)=>{ag.strokeStyle=col;ag.lineWidth=lw;ag.lineJoin="round";ag.lineCap="square";let xx=cx;
        if(p.arrow!=null){ag.save();ag.translate(xx+lh*0.45,ty+lh/2);ag.rotate(p.arrow);ag.beginPath();ag.moveTo(-lh*0.38,0);ag.lineTo(lh*0.38,0);ag.moveTo(lh*0.08,-lh*0.3);ag.lineTo(lh*0.4,0);ag.lineTo(lh*0.08,lh*0.3);ag.stroke();ag.restore();}
        else p.t.split("").forEach(ch=>{strokeGlyph(ag,ch,xx,ty,cw,lh,lw);xx+=cw+sp;});};
      if(kind==="M")draw("#000",lh*0.16+6);draw(fg,lh*0.16);
      cx+=p.arrow!=null?lh*0.9:p.t.length*cw+(p.t.length-1)*sp;});
    return regions[key]={u0:x0/2048,v0:1-(y0+H)/1024,u1:(x0+w)/2048,v1:1-y0/1024,w:w/H};}
  const sg={pos:[],uv:[],idx:[]},fr={pos:[],idx:[]},pg={pos:[],uv:[],idx:[]},dirt=[];
  const PANEL_H=0.76,PANEL_Y=0.35;
  function box(cx,cy,cz,ux,uz,hw,hh,hd){/* frame box: ux,uz = panel facing normal */const nx=-uz,nz=ux;const n=fr.pos.length/3;
    for(const s of [-1,1])for(const t of [-1,1])for(const f of [-1,1])fr.pos.push(cx+nx*hw*s+ux*hd*f,cy+hh*t,cz+nz*hw*s+uz*hd*f);
    [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]].forEach(q=>fr.idx.push(n+q[0],n+q[1],n+q[2],n+q[0],n+q[2],n+q[3]));}
  function face(cx,cy,cz,fx,fz,w,h,rg){/* textured quad facing (fx,fz); the viewer's right is (fz,-fx) */const rx=fz,rz=-fx;
    const n=sg.pos.length/3,fo=0.13+Math.hypot(cx,cz)*2.5e-7;/* far from the world origin float precision needs a larger gap to the frame */[[-1,-1,rg.u0,rg.v0],[1,-1,rg.u1,rg.v0],[1,1,rg.u1,rg.v1],[-1,1,rg.u0,rg.v1]].forEach(([s,t,u,v])=>{sg.pos.push(cx+rx*w/2*s+fx*fo,cy+h/2*t,cz+rz*w/2*s+fz*fo);sg.uv.push(u,v);});
    sg.idx.push(n,n+1,n+2,n,n+2,n+3);}
  /* a sign array: panels laid left to right as seen by a pilot facing (fx,fz), placed with its center at (x,z) */
  function signArray(x,z,fx,fz,panels){const regs=panels.map(p=>signRegion(p.kind,p.parts)).filter(Boolean);if(!regs.length)return;
    const widths=regs.map(r=>r.w*PANEL_H),total=widths.reduce((a,b)=>a+b,0);const rx=-fz,rz=fx;/* viewer's right when facing (fx,fz) is (-fz,fx) */
    const gy=g0(x,z),cy=gy+PANEL_Y+PANEL_H/2;let s=-total/2;
    regs.forEach((rg,i)=>{const w=widths[i],c=s+w/2;const px=x+rx*c,pz=z+rz*c;face(px,cy,pz,-fx,-fz,w,PANEL_H,rg);s+=w;});
    box(x,cy,z,-fx,-fz,total/2+0.04,PANEL_H/2+0.04,0.12);[-1,1].forEach(k=>box(x+rx*(total/2-0.3)*k,gy+PANEL_Y/2,z+rz*(total/2-0.3)*k,-fx,-fz,0.05,PANEL_Y/2,0.05));
    dirt.push([x,z,total/2+0.8]);}
  let nSigns=0;
  holdList.forEach(H=>{/* mandatory holding position sign on the left, location sign outboard of it */const lx=H.uz,lz=-H.ux;const off=H.hw+4.6;
    const m={kind:"M",parts:[{t:H.inscr}]},l={kind:"L",parts:[{t:H.name}]};const named=!!H.name&&/^[A-Z0-9]+$/.test(H.name);/* no location sign without a sourced taxiway name */
    const rgM=signRegion("M",m.parts),rgL=named?signRegion("L",l.parts):{w:0};if(!rgM||!rgL)return;const wM=rgM.w*PANEL_H,wL=rgL.w*PANEL_H;
    /* the array center sits so the holding sign's inboard edge is at off */
    const c=off+(wM+wL)/2;signArray(H.x+lx*c,H.z+lz*c,H.ux,H.uz,named?[l,m]:[m]);nSigns++;
    /* surface painted holding position signs, 2 to 4 ft before the marking, one each side of the centerline: 12 ft inscription, 15 in background margin */
    const rg=signRegion("P",[{t:H.inscr}]);if(!rg)return;const len=12*FT+2*15/12*FT,wid=Math.min(H.hw-1.2,len*rg.w*0.55),back=(3+4)*FT+len/2;
    [-1,1].forEach(sd=>{const cxp=H.x-H.ux*back+(-H.uz)*sd*(wid/2+0.5),czp=H.z-H.uz*back+H.ux*sd*(wid/2+0.5);paintQuad(cxp,czp,H.ux,H.uz,len/2,wid/2,rg);});});
  ilsList.forEach(ilsH=>{const rg=signRegion("M",[{t:"ILS"}]);if(rg){const lx=ilsH.uz,lz=-ilsH.ux,c=ilsH.hw+4.6+rg.w*PANEL_H/2;signArray(ilsH.x+lx*c,ilsH.z+lz*c,ilsH.ux,ilsH.uz,[{kind:"M",parts:[{t:"ILS"}]}]);nSigns++;}});
  function paintQuad(cx,cz,ux,uz,hl,hwid,rg){const n=pg.pos.length/3;const rx=-uz,rz=ux;
    [[-1,-1,rg.u0,rg.v0],[1,-1,rg.u1,rg.v0],[1,1,rg.u1,rg.v1],[-1,1,rg.u0,rg.v1]].forEach(([s,t,u,v])=>{const x=cx+rx*hwid*s+ux*hl*t,z=cz+rz*hwid*s+uz*hl*t;pg.pos.push(x,g0(x,z)+0.23,z);pg.uv.push(u,v);});
    pg.idx.push(n,n+1,n+2,n,n+2,n+3);}
  /* direction signs at taxiway intersections, from OSM taxiway refs: [left turns][location][right turns], on the left before the junction */
  {const key=q=>Math.round(q[0]*2)+","+Math.round(q[1]*2);const J=new Map();
    taxi.forEach((tw,wi)=>{if(!tw.r)return;tw.p.forEach((q,vi)=>{const k=key(q);if(!J.has(k))J.set(k,[]);J.get(k).push({wi,vi});});});
    const ang=(fx,fz,bx,bz)=>Math.atan2(bx*(-fz)+bz*fx,bx*fx+bz*fz);/* positive = turn right */
    const along=(wi,vi,sgn,dist)=>{const Pp=taxi[wi].p;let x=Pp[vi][0],z=Pp[vi][1],left=dist,j=vi;while(true){const k=j+sgn;if(k<0||k>=Pp.length)return {x,z,end:true};const L=Math.hypot(Pp[k][0]-x,Pp[k][1]-z);if(L>=left){const f=left/L;return {x:x+(Pp[k][0]-x)*f,z:z+(Pp[k][1]-z)*f};}left-=L;x=Pp[k][0];z=Pp[k][1];j=k;}};
    let nd=0;
    J.forEach(list=>{const refs=[...new Set(list.map(e=>taxi[e.wi].r))];if(refs.length<2)return;const q=taxi[list[0].wi].p[list[0].vi];
      if(onRunway(q[0],q[1],60))return;
      /* each way leaving the junction is a branch */
      const br=[];list.forEach(e=>{[-1,1].forEach(sgn=>{const p=along(e.wi,e.vi,sgn,18);if(p.end&&Math.hypot(p.x-q[0],p.z-q[1])<6)return;const L=Math.hypot(p.x-q[0],p.z-q[1])||1;br.push({r:taxi[e.wi].r,bx:(p.x-q[0])/L,bz:(p.z-q[1])/L,e,sgn});});});
      br.forEach(inb=>{/* a pilot arriving along this branch, facing the junction */const fx=-inb.bx,fz=-inb.bz;const others=br.filter(b=>b!==inb&&!(b.r===inb.r&&Math.abs(ang(fx,fz,b.bx,b.bz))<0.5));
        const lefts=[],rights=[];others.forEach(b=>{if(b.r===inb.r)return;const a=ang(fx,fz,b.bx,b.bz);if(Math.abs(a)<0.35)rights.push({a,b});else if(a<0)lefts.push({a,b});else rights.push({a,b});});
        if(!lefts.length&&!rights.length)return;const uniq=arr=>arr.filter((o,i)=>arr.findIndex(p=>p.b.r===o.b.r)===i);
        const Lf=uniq(lefts).sort((p,q)=>p.a-q.a),Rt=uniq(rights).sort((p,q)=>p.a-q.a);
        const pos=along(inb.e.wi,inb.e.vi,inb.sgn,28);if(pos.end)return;const hw=(taxi[inb.e.wi].w||15)/2;const lx=fz,lz=-fx;
        const arrowRot=a=>Math.round(a/(Math.PI/4))*Math.PI/4-Math.PI/2;
        const panels=[...Lf.map(o=>({kind:"D",parts:[{arrow:arrowRot(o.a)},{t:o.b.r}]})),{kind:"L",parts:[{t:inb.r}]},...Rt.map(o=>({kind:"D",parts:[{t:o.b.r},{arrow:arrowRot(o.a)}]}))];
        const regs=panels.map(p=>signRegion(p.kind,p.parts));if(regs.some(r=>!r))return;const total=regs.reduce((s,r)=>s+r.w*PANEL_H,0),c=hw+4.6+total/2;
        const sx=pos.x+lx*c,sz=pos.z+lz*c,rx=-fz,rz=fx;
        const pts=[-0.5,0,0.5].map(k=>[sx+rx*total*k*1.1,sz+rz*total*k*1.1]);
        if(pts.some(q=>onRunway(q[0],q[1],10)||onApron(q[0],q[1])||taxi.some(tw=>tw.p.some((p,i)=>i<tw.p.length-1&&segDist(q[0],q[1],p,tw.p[i+1]).d<(tw.w||15)/2+3))))return;
        signArray(sx,sz,fx,fz,panels);nd++;});});
    K.stats[S.id].directionSigns=nd;}
  K.stats[S.id].holdSigns=nSigns;
  const atlasTex=new T.CanvasTexture(AT);atlasTex.anisotropy=8;atlasTex.minFilter=T.LinearMipmapLinearFilter;
  const signMat=new T.MeshBasicMaterial({map:atlasTex,side:T.DoubleSide});S.signMat=signMat;S.disp.push(atlasTex);const frameMat=new T.MeshLambertMaterial({color:0x202224,side:T.DoubleSide});
  if(sg.idx.length){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(sg.pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(sg.uv,2));g.setIndex(sg.idx);g.computeBoundingSphere();add(new T.Mesh(g,signMat));}
  if(fr.idx.length){const g=geo(fr.pos,{},fr.idx);const m=new T.Mesh(g,frameMat);m.castShadow=true;add(m);}
  let paintMesh=null;if(pg.idx.length){const g=geo(pg.pos,{uv:{a:pg.uv,n:2}},pg.idx);fixUp(g);
    paintMesh=new T.Mesh(g,lam({map:atlasTex,transparent:true,depthWrite:false},"pg",{frag:"#include <map_fragment>\n diffuseColor.rgb*=0.88+0.12*kN(vKW.xz*1.1);"}));paintMesh.renderOrder=5;add(paintMesh);}
  /* worn dirt patches at the sign bases (SIM) */
  let dirtMesh=null;if(dirt.length){const pos=[],uv=[],idx=[];dirt.forEach(([x,z,r])=>{const n=pos.length/3;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([s,t])=>{const px=x+s*r,pz=z+t*r*0.6;pos.push(px,g0(px,pz)+0.1,pz);uv.push(s,t);});idx.push(n,n+2,n+1,n,n+3,n+2);});
    const g=geo(pos,{dv:{a:uv,n:2}},idx);fixUp(g);dirtMesh=new T.Mesh(g,lam({transparent:true,depthWrite:false,color:0x7a6a52},"dirt",{vsDecl:"attribute vec2 dv;varying vec2 vDv;",vs:"vDv=dv;",fsDecl:"varying vec2 vDv;",
      frag:"float rr=length(vDv);float nn=kN(vKW.xz*1.7);diffuseColor.a=(1.0-smoothstep(0.45,1.0,rr+nn*0.35))*0.75;diffuseColor.rgb*=0.85+0.3*nn;"}));dirtMesh.renderOrder=2;add(dirtMesh);}
  S.dirtMesh=dirtMesh;


  const L=lightBuf(),light=L.light;
  /* blue taxiway edge lights along the pavement edges: at most 200 ft apart on straight runs, 50 ft on curves (spacing from AC 150/5340-30, approximated) */
  runs.forEach(run=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;run.p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});run.bb=[x0-run.hw-2,x1+run.hw+2,z0-run.hw-2,z1+run.hw+2];});
  runs.forEach(run=>{if(run.apron)return;const Q=run.p,hw=run.hw+0.6;let acc=1e9,prevDir=null;
    for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1],dx=b[0]-a[0],dz=b[1]-a[1],Lg=Math.hypot(dx,dz);if(Lg<0.1)continue;const ux=dx/Lg,uz=dz/Lg;let turn=0;if(prevDir)turn=Math.abs(Math.atan2(prevDir[0]*uz-prevDir[1]*ux,prevDir[0]*ux+prevDir[1]*uz));prevDir=[ux,uz];
      const sp=turn>0.03?15:60;acc+=Lg;if(acc<sp)continue;acc=0;
      [-1,1].forEach(sd=>{const x=a[0]-uz*hw*sd,z=a[1]+ux*hw*sd;if(onRunway(x,z,2)||onApron(x,z))return;
        if(runs.some(o=>o!==run&&!o.apron&&x>o.bb[0]&&x<o.bb[1]&&z>o.bb[2]&&z<o.bb[3]&&o.p.some((p,k)=>k<o.p.length-1&&segDist(x,z,p,o.p[k+1]).d<o.hw-0.3)))return;light(x,z,g0(x,z)+0.35,BL,BL,null,0,0.8);});}});
  K.stats[S.id].lights=L.p.length/3;
  if(L.p.length){add(L.mesh());if(window.FSUN&&FSUN.kreflect)FSUN.kreflect(group,L,g0);}

  /* ===== 5. grass: the photo material gets a mown-grass detail and a season tint inside the airfield (mask from OSM boundary minus pavement) ===== */
  const mask=(()=>{if(!D||!D.aero||!D.aero.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;D.aero.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
    x0-=20;z0-=20;x1+=20;z1+=20;const S=3,w=Math.ceil((x1-x0)/S),h=Math.ceil((z1-z0)/S);const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");
    const X=x=>(x-x0)/S,Z=z=>(z-z0)/S;g.fillStyle="#000";g.fillRect(0,0,w,h);g.fillStyle="#fff";g.beginPath();D.aero.forEach((q,i)=>i?g.lineTo(X(q[0]),Z(q[1])):g.moveTo(X(q[0]),Z(q[1])));g.closePath();g.fill();
    g.fillStyle="#000";g.strokeStyle="#000";g.lineCap="round";g.lineJoin="round";
    rws.forEach(Rw=>{const c4=[P(Rw,-Rw.kpad[0]-3,-Rw.hw-3),P(Rw,Rw.len+Rw.kpad[1]+3,-Rw.hw-3),P(Rw,Rw.len+Rw.kpad[1]+3,Rw.hw+3),P(Rw,-Rw.kpad[0]-3,Rw.hw+3)];g.beginPath();c4.forEach((q,i)=>i?g.lineTo(X(q[0]),Z(q[1])):g.moveTo(X(q[0]),Z(q[1])));g.fill();});
    taxi.forEach(tw=>{g.lineWidth=((tw.w||15)+3)/S;g.beginPath();tw.p.forEach((q,i)=>i?g.lineTo(X(q[0]),Z(q[1])):g.moveTo(X(q[0]),Z(q[1])));g.stroke();});
    const poly=p=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(X(q[0]),Z(q[1])):g.moveTo(X(q[0]),Z(q[1])));g.closePath();g.fill();};
    aprons.forEach(a=>poly(a.p));((F&&F.buildings)||[]).forEach(b=>{g.lineWidth=4/S;poly(b.p);g.stroke();});
    const t=new T.CanvasTexture(c);t.minFilter=T.LinearFilter;t.generateMipmaps=false;return {tex:t,b:new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0))};})();
  if(mask){const u=maskU(S.id);u.uKMask.value=mask.tex;u.uKMB.value.copy(mask.b);S.disp.push(mask.tex);}

  /* pavement colors from the USGS photo (it shows the real surface, and is lit the same way as the photo overlay). The module loads its own
     half-resolution copy (about 3.6 m per pixel), sharp enough to tell the black new asphalt of taxiway B from the light concrete of A. */
  const paved=c=>c&&Math.max(c[0],c[1],c[2])-Math.min(c[0],c[1],c[2])<34;/* gray: pavement, not grass or soil */
  const med=arr=>{if(!arr.length)return null;const k=i=>arr.map(c=>c[i]).sort((a,b)=>a-b)[arr.length>>1]/255;return [k(0),k(1),k(2)];};
  const albedo=(c,target,cap)=>{const l=(c[0]+c[1]+c[2])/3,k=Math.min(cap,target/Math.max(l,0.05));return [(c[0]*0.85+l*0.15)*k,(c[1]*0.85+l*0.15)*k,(c[2]*0.85+l*0.15)*k];};
  const applyColors=sample=>{
    S.rwMats.forEach(({m,Rw})=>{const S=[];for(let a=Rw.len*0.2;a<Rw.len*0.8;a+=25)[-0.28,0.28].forEach(f=>{const [x,z]=P(Rw,a,f*Rw.hw*2);const c=sample(x,z);if(paved(c))S.push(c);});const c=med(S);if(c){const a=albedo(c,0.40,0.9);m.userData.uni.uKCol.value.setRGB(a[0],a[1],a[2]);}});
    const all=[];if(txMesh){const col=txMesh.geometry.attributes.color;runs.forEach(run=>{if(run.apron)return;const S=[];run.p.forEach((q,i)=>{if(i%2)return;const a=run.p[Math.max(0,i-1)],b=run.p[Math.min(run.p.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;
        [-3,0,3].forEach(o=>{const c=sample(q[0]-dz/L*o,q[1]+dx/L*o);if(paved(c)){S.push(c);all.push(c);}});});run.col=S.length>=6?med(S):null;});
      const g=med(all)||[0.4,0.4,0.4];runs.forEach(run=>{if(run.apron||run.v0==null)return;const a=albedo(run.col||g,0.42,0.95);for(let v=run.v0;v<run.v1;v++)col.setXYZ(v,a[0],a[1],a[2]);});col.needsUpdate=true;}
    if(apronMesh){const col=apronMesh.geometry.attributes.color;apronInfo.forEach(ai=>{const Sx=[];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;ai.p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
      const st=Math.max(4,Math.sqrt((x1-x0)*(z1-z0))/14);for(let x=x0;x<=x1;x+=st)for(let z=z0;z<=z1;z+=st)if(inPoly(ai.p,x,z)){const c=sample(x,z);if(paved(c))Sx.push(c);}
      const a=albedo(med(Sx)||[0.5,0.5,0.5],0.48,0.95);for(let v=ai.v0;v<ai.v1;v++)col.setXYZ(v,a[0],a[1],a[2]);});col.needsUpdate=true;}
    S.colorsReady=true;};
  (async()=>{try{const meta=(await (await fetch(K.base+"terrain/airports/imagery.json")).json()).ap[S.id];if(!meta)return;/* no photo for this field (KTEX) */const im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=rej;im.src=K.base+"terrain/airports/"+S.id+".jpg";});if(S.gone)return;
    const w=Math.round(im.width/2),h=Math.round(im.height/2),c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.drawImage(im,0,0,w,h);const data=g.getImageData(0,0,w,h).data;
    const merc=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360)),ms=merc(meta.s),mn=merc(meta.n);
    if(!S.gone)applyColors((x,z)=>{const la=W.T.lat0-z/110574,lo=W.T.lon0+x/(111320*Math.cos(la*Math.PI/180));const u=(lo-meta.w)/(meta.e-meta.w),v=(merc(la)-ms)/(mn-ms);if(u<0||u>1||v<0||v>1)return null;
      const px=Math.min(w-1,Math.floor(u*w)),py=Math.min(h-1,Math.floor((1-v)*h)),k=(py*w+px)*4;return [data[k],data[k+1],data[k+2]];});}catch(e){S.colorsReady=false;}})();


  S.holds=holdList;S.runs=runs;K.stats[S.id].drawCalls=dc;K.stats[S.id].tris=group.children.reduce((n,m)=>n+(m.geometry&&m.geometry.index?m.geometry.index.count/3:0),0);K.stats[S.id].markQuads=mk.idx.length/6;K.stats[S.id].holds=holdList.length;
  K.stats[S.id].buildMs=Math.round(performance.now()-t0);holdList.forEach(h=>{h.id=S.id;});K.holds=[].concat(...Object.values(K.state).map(s=>s.holds||[]));}
function disposeDetail(S){if(!S.group)return;S.gone=true;SC.remove(S.group);S.group.traverse(c=>{if(c.geometry)c.geometry.dispose();if(c.material&&c.material!==lightMat)c.material.dispose();});
  (S.disp||[]).forEach(t=>t.dispose());const u=maskU(S.id);u.uKMask.value=blankTex();u.uKMB.value.set(0,0,0,0);S.group=null;S.holds=null;S.runs=null;S.apronMesh=null;S.dirtMesh=null;S.signMat=null;
  K.holds=[].concat(...Object.values(K.state).map(s=>s.holds||[]));}

/* ---------- grass: the photo material gets a mown-grass detail and a season tint inside each detailed airfield ---------- */
const MASKU={};let blank=null;
function blankTex(){if(!blank){const c=document.createElement("canvas");c.width=c.height=1;blank=new T.CanvasTexture(c);}return blank;}
function maskU(id){if(!MASKU[id])MASKU[id]={uKMask:{value:blankTex()},uKMB:{value:new T.Vector4(0,0,0,0)}};return MASKU[id];}
const GRASS=`
{vec2 mu=(vKGW.xz-uKMB.xy)*uKMB.zw;float gm=0.0;if(mu.x>0.0&&mu.x<1.0&&mu.y>0.0&&mu.y<1.0)gm=texture2D(uKMask,vec2(mu.x,1.0-mu.y)).r;
 if(gm>0.01&&uKq>0.5){vec3 c=diffuseColor.rgb;float lum=dot(c,vec3(0.299,0.587,0.114));vec2 p=vKGW.xz;float dist=length(vKGW-cameraPosition);
  if(uKSeason>0.5){vec3 t=uKSeason>1.5?vec3(0.68,0.60,0.45):vec3(0.44,0.52,0.30);t/=dot(t,vec3(0.299,0.587,0.114));c=mix(c,t*lum*(uKSeason>1.5?1.0:0.84),gm*(uKSeason>1.5?0.7:0.6));}
  float near=1.0-smoothstep(40.0,700.0,dist);
  float cl=kN(p*0.8)*0.6+kN(p*2.9)*0.4,bl=kN(p*vec2(9.0,6.0))*0.5+kN(p*vec2(31.0,23.0))*0.5;
  float mow=sin(dot(p,vec2(0.9993,-0.0358))*0.785)*(1.0-smoothstep(250.0,3000.0,dist));
  float hi=step(1.5,uKq),bk=(1.0-smoothstep(8.0,90.0,dist))*hi;
  c*=1.0+gm*((cl-0.5)*0.30*near+(bl-0.5)*0.55*bk+mow*0.05*hi);
  c=mix(c,c*vec3(0.78,0.84,0.70),gm*bk*smoothstep(0.55,0.8,bl)*0.6);
  float dp=smoothstep(0.74,0.82,kN(p*0.05+3.1))*hi;c=mix(c,vec3(0.50,0.43,0.33)*(0.9+0.2*bl),dp*0.45*gm);
  diffuseColor.rgb=c;}}`;
let hooked=false;
function hookPhotos(){const FA=window.FAIRPORT;if(hooked||!FA)return;hooked=true;
  const prevHook=FA.matHook;FA.matHook=(m,id)=>{if(prevHook)prevHook(m,id);if(!id||!K.fields[id]||K.fields[id].off)return;const f=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.onBeforeCompile=(sh,r)=>{if(f)f(sh,r);Object.assign(sh.uniforms,U,maskU(id));
      sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vKGW;").replace("#include <begin_vertex>","#include <begin_vertex>\nvKGW=(modelMatrix*vec4(transformed,1.0)).xyz;");
      sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform float uKq,uKSeason;uniform sampler2D uKMask;uniform vec4 uKMB;varying vec3 vKGW;\n"+NOISE.replace(/#if[\s\S]*?#endif\n/,""))
        .replace("#include <map_fragment>","#include <map_fragment>\n"+GRASS);};
    m.customProgramCacheKey=()=>(key?key.call(m):"")+"-kgrass";};}

/* ---------- attach to a newly built world ---------- */
function attach(R){T=window.THREE;if(!T||!W.rws)return;SC=R.scene;glyphTex=null;lightMat=null;blank=null;Object.keys(MASKU).forEach(k=>delete MASKU[k]);
  U={uKq:{value:R.q?R.q.fx:1},uKDay:{value:1},uKSeason:{value:0},uKBias:{value:1}};K.U=U;K.state={};K.holds=[];K.stats={};
  hookPhotos();const FA=window.FAIRPORT;
  fieldIds().forEach(id=>{const ap=W.ap(id);if(!ap)return;const S={id,ap,cfg:K.fields[id],D:DATA[id]||null,F:FA&&FA.info?FA.info(id):null};prep(S);if(!S.rws.length)return;K.state[id]=S;
    try{buildCore(S,R);}catch(e){console.error("Airfield core "+id+": "+(e&&e.stack||e));}});
  K.g0=g0;
  /* ===== per frame: which fields get detail, quality, day and night, season ===== */
  const of=R.frame;R.frame=function(sim,dt){const p=sim.pos;try{manage(R,p[0],p[2]);}catch(e){console.error("Airfield detail: "+(e&&e.stack||e));}return of.apply(this,arguments);};
  K.attached=true;}
K.maxDetail=()=>{const R=W.R;return R&&R.q&&R.q.fx<1?1:2;};/* Low quality keeps only the nearest field detailed */
function manage(R,px,pz){const list=Object.values(K.state).map(S=>({S,d:Math.hypot(px-S.ap.x,pz-S.ap.z)}));const N=K.maxDetail();
  list.forEach(o=>{if(o.S.core)o.S.core.visible=o.d<K.CORE;});
  list.forEach(o=>{if(o.S.group&&o.d>K.UNLOAD)disposeDetail(o.S);});
  const want=list.filter(o=>o.d<K.LOAD).sort((a,b)=>a.d-b.d).slice(0,N);
  let built=list.filter(o=>o.S.group).sort((a,b)=>b.d-a.d);
  for(const o of built){if(built.length<=N)break;if(want.indexOf(o)<0){disposeDetail(o.S);built=built.filter(q=>q!==o);}}
  if(built.length<N){const o=want.find(o=>!o.S.group);if(o){try{buildDetail(o.S,R);}catch(e){console.error("Airfield detail "+o.S.id+": "+(e&&e.stack||e));o.S.failed=true;}}}
  const q=R.q?R.q.fx:1;U.uKq.value=q;const tod=R.tod||"day",lk=R.lightK,hasLK=lk!=null;U.uKDay.value=hasLK?R.dayK:tod==="night"?0:tod==="dusk"?0.5:1;U.uKSeason.value=R.season==="summer"?1:R.season==="winter"?2:0;
  if(lightMat){const u=lightMat.uniforms;u.uInt.value=hasLK?0.18+0.82*lk:tod==="night"?1:tod==="dusk"?0.85:0.18;u.uSz.value=hasLK?0.45+0.55*lk:tod==="day"?0.45:1;u.uPix.value=R.renderer.getPixelRatio();}
  list.forEach(o=>{const S=o.S;if(!S.group)return;if(S.apronMesh)S.apronMesh.visible=q>=1;if(S.dirtMesh)S.dirtMesh.visible=q>=1;if(S.signMat)S.signMat.color.setScalar(hasLK?0.8+0.1*lk:tod==="night"?0.9:tod==="dusk"?0.85:0.8);});}
K.build=id=>{const S=K.state[id];if(S&&!S.group&&W.R)buildDetail(S,W.R);return S;};
})();
