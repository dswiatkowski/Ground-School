/* Ground School flight simulator: AI traffic that flies real traffic patterns and talks on the radio (FTRAF).
   Each AI airplane is a small state machine: hold short, line up, takeoff roll, upwind, crosswind, downwind, base, final, touch and go
   or full stop, and arrivals that enter at 45 degrees to the midfield downwind from outside the pattern. Paths are flown, not
   interpolated: heading follows a bank-limited turn model (about 22 degrees of bank), speed and climb rate ramp, so there is no snapping.
   Geometry is the real runway from FWORLD.rwEnd (threshold, heading, length, displaced threshold). Pattern side comes from the runway
   data where known (FATC passes it through st.rw.side), left otherwise. Pattern altitude is 1,000 ft AGL (piston single), about 90 kt
   downwind, 80 kt base, 70 kt final. They fly in the sim wind (crab, wind-planned turns, wing low and a slip on short final in a crosswind),
   use the runway the wind favors (FATC.activeRunway) and taxi visibly on the OSM taxiways. All speeds and altitudes are simulator values.
   Radio: at towered fields the AI call Tower and get answers in the Tower voice (sequence numbers, follow the Skyhawk on base, extend
   downwind, go-around). At non-towered fields they make position calls on the CTAF. Calls go through FATC, so the player only hears
   them on a tuned frequency (radio full mode) or on the field frequency (easy mode), exactly like other radio traffic.
   The player is part of the sequence: AI slow down, extend the downwind or go around when the player is ahead or in the way.
   See and avoid: TCAS-style traffic advisory (on screen, log and optional voice) and a near miss check (under 500 ft slant range)
   that writes a serious note into the debrief.
   Business jets and a turboprop (sim-jets.js, FJETS; spawn option jets:n, default one jet at KAPA when two or more airplanes are asked for):
   a jet is an AI with a profile ac.P (simulator speeds). It arrives straight in on the active runway from about 6 NM, lands full stop, taxis to a
   ramp, waits, taxis to the hold line and departs on runway heading with a steeper climb, leaves the area, then comes back as a new arrival
   (a go-around also sends it away and back). Sequencing uses an equivalent distance (distance to go scaled to piston speed), so Tower can put a
   jet ahead of or behind a piston. Tower adds CAUTION WAKE TURBULENCE (AIM 7-4-6) to the airplane that follows a jet, holds departures for 120 s
   behind a jet takeoff (simulator value), and the wake itself is in FJETS. */
(function(){
"use strict";
const T={};window.FTRAF=T;
const FT=0.3048,NM=1852,KT=0.514444,G=9.81,D2R=Math.PI/180,R2D=180/Math.PI,TAU=Math.PI*2;
const PAT=1000*FT;            /* pattern altitude AGL, piston single */
const OFF=1250;               /* downwind offset from the runway centerline, m (about 0.7 NM) */
const BMAX=0.38;              /* bank limit, rad (about 22 degrees) */
const NEAR=500*FT;            /* near miss slant range, m */
const V={upwind:38,crosswind:41,downwind:46.3,base:41.2,final:36,entry:50};
const VMIN={upwind:34,crosswind:36,downwind:36,base:33.5,final:31.5,entry:40};
const GAPD={upwind:1500,crosswind:1500,downwind:1700,base:1300,final:1100,entry:1700};
const NAMES=[
  {type:"Skyhawk",full:"Skyhawk Two Golf Foxtrot",short:"Two Golf Foxtrot"},
  {type:"Cessna",full:"Cessna Four Five Lima Mike",short:"Four Five Lima Mike"},
  {type:"Cherokee",full:"Cherokee Eight Tango Echo",short:"Eight Tango Echo"},
  {type:"Skyhawk",full:"Skyhawk Four One Tango",short:"Four One Tango"},
  {type:"Bonanza",full:"Bonanza Niner Kilo Romeo",short:"Niner Kilo Romeo",f:1.07}];
const DIRS=["north","northeast","east","southeast","south","southwest","west","northwest"];
let st=null,C=null,CM=null,list=[],Q=[],clk=0,nextSay=0,seed=1,WX=0,WZ=0,wInit=false,rwRef=null,rwNext=0;
const stats={calls:0,goArounds:0,extends:0,touchdowns:0,minAI:1e9,minPlayer:1e9,nearMisses:0,advisories:0};
const W=()=>window.FWORLD,A=()=>window.FATC;
const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
const wrap=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gnd=(x,z)=>W().ground(x,z).h;
const VPIS=36;                /* piston reference speed for equivalent distances, m/s */
const eq=o=>(o.P&&o.dgo!=null)?o.dgo*VPIS/o.P.vref:o.dgo;      /* distance to go in piston-speed terms (time to go times a fixed speed) */
const jetSay=(o,dgo)=>o.P&&o.leg==='final'&&dgo>3000?'a '+Math.round(dgo/NM)+' mile final':null;
const JL=()=>list.filter(a=>a.model);
const rTurn=v=>v*v/(G*Math.tan(BMAX));
/* ---------- wind: the sim wind, low-passed so gusts do not make the AI jitter (steady part plus half the gust) ---------- */
function windStep(h){const w=st&&st.sim&&st.sim.wind;let tx=0,tz=0;if(w&&w.kt>0){const v=(w.kt+(w.gust||0)*0.5)*KT,f=w.from*D2R;tx=-Math.sin(f)*v;tz=Math.cos(f)*v;}
  if(!wInit){WX=tx;WZ=tz;wInit=true;}const k=Math.min(1,h/15);WX+=(tx-WX)*k;WZ+=(tz-WZ)*k;}
/* heading that makes good a ground track trk at true airspeed spd: crab into the wind */
const hdgFor=(trk,spd)=>trk+Math.asin(clamp(-(WX*Math.cos(trk)+WZ*Math.sin(trk))/Math.max(spd,15),-0.8,0.8));
/* ---------- the runway frame: a along the landing direction from the threshold, l toward the pattern side ---------- */
function build(rw){rw=rw||st.rw;const e=rw.e,s=rw.side==="right"?1:-1;
  const hw=(e.R&&e.R.hw)||25,dt=e.dt||0,len=e.len;
  const c={ap:st.ap,rw,e,s,px:-e.uz*s,pz:e.ux*s,len,dt,hw,off:OFF,aTD:dt+300,aB:-(OFF+800),aP0:len+900,Ja:len*0.5,side:rw.side};
  c.finalLen=c.aTD-c.aB;c.dJ=(c.Ja-c.aB)+c.off+c.finalLen;c.dTot=(c.aP0-c.aB)+c.off+c.finalLen;c.hold=[60,-(hw+55)];
  try{const tp=A().taxiPlan(st.ap.id,rw.id);if(tp&&tp.hold){const dx=tp.hold.x-e.x,dz=tp.hold.z-e.z,a=dx*e.ux+dz*e.uz,l=dx*c.px+dz*c.pz;if(Math.abs(l)>=hw+10&&Math.abs(l)<260&&a>-200&&a<500){c.hold=[a,l];c.holdW=[tp.hold.x,tp.hold.z];}}}catch(e2){}
  return c;}
const toF=(x,z)=>{const dx=x-C.e.x,dz=z-C.e.z;return [dx*C.e.ux+dz*C.e.uz,dx*C.px+dz*C.pz];};
const toW=(a,l)=>[C.e.x+C.e.ux*a+C.px*l,C.e.z+C.e.uz*a+C.pz*l];
const dirW=(da,dl)=>[C.e.ux*da+C.px*dl,C.e.uz*da+C.pz*dl];
/* heading command to capture and track a line through world point (x0,z0) with unit direction (dx,dz) */
function lineCmd(ac,x0,z0,dx,dz,span){const vx=ac.x-x0,vz=ac.z-z0,off=-vx*dz+vz*dx,hd=Math.atan2(dx,-dz);return hdgFor(hd-clamp(Math.atan(off/(Math.max(ac.gs||ac.spd,20)*(span||7))),-0.9,0.9),ac.spd);}
/* ---------- the radio: a queue so the AI never talk over each other ---------- */
const apName=()=>A()._ai.name();
const ctaf=()=>{const f=st.f;return f.ctaf||f.unicom||"122.9";};
const towered=()=>A().towered(st.ap);
const rwid=()=>C.rw.id;
function enqueue(group){Q.push(group);}
function sayNow(it){const f=it.f||(towered()?st.f.twr:ctaf());const txt=typeof it.text==="function"?it.text():it.text;if(it.then)it.then();if(!txt)return 0;stats.calls++;A()._ai.say(it.who==="tower"?"tower":it.who==="ground"?"ground":"other",txt,f);return txt.length;}
function drain(){if(!Q.length||clk<nextSay)return;const R=window.FRADIO;if(st.airBusy||(R&&R.busy&&R.busy())||st.pending.some(p=>p.at<st.sim.t+1.5))return;
  const g=Q[0];const it=g.shift();const n=sayNow(it);if(!g.length)Q.shift();nextSay=clk+Math.max(2.2,n*0.07)+0.6;}
const callTo=(ac,body,tail)=>towered()?apName()+" Tower, "+ac.full+", "+body+"."  :apName()+" traffic, "+ac.full+", "+body+", "+apName()+".";
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
const planWord=ac=>ac.plan==="stop"?"full stop":"touch and go";
const fmtAlt=m=>{const f=Math.round(m/FT/100)*100;return (f>=1000?Math.floor(f/1000)+","+String(f%1000).padStart(3,"0"):String(f));};
function lastOther(ac){if(!st.sim)return;st.lastOther={t:st.sim.t,who:ac.name,check:p=>!!(p.extend||p.clearedLand||/ (base|downwind|follow|number|hold|cleared|runway) /.test(" "+p.n+" "))};}
/* ---------- sequencing: where everything is along the circuit, player included ---------- */
function acDgo(ac){const a=ac.a,l=ac.l;switch(ac.leg){
  case"final":return C.aTD-a;
  case"base":return clamp(l,0,C.off)+C.finalLen;
  case"downwind":return Math.max(0,a-C.aB)+C.off+C.finalLen;
  case"entry":return C.dJ+Math.hypot(a-C.Ja,l-C.off);
  case"crosswind":return C.dTot+Math.hypot(a-C.aP0,l-C.off);
  case"upwind":return C.dTot+C.off+Math.max(0,C.aP0-a);}
  return null;}
const inSeq=leg=>leg==="entry"||leg==="downwind"||leg==="base"||leg==="final";
function playerNode(){const s=st.sim;if(!s||s.crashed)return null;const [a,l]=toF(s.pos[0],s.pos[2]);const agl=s.out.agl;
  const n={x:s.pos[0],y:s.pos[1],z:s.pos[2],a,l,agl,player:true,wow:!!s.wow,leg:"x",dgo:null,onRw:false,name:"Skyhawk",type:"Skyhawk"};
  if(s.wow||agl<8){if(a>-40&&a<C.len+60&&Math.abs(l)<C.hw+15){n.onRw=true;n.leg="rollout";}return n;}
  if(Math.abs(a)>9000||Math.abs(l)>7000)return n;
  const h=s.out.hdgT*D2R,hx=Math.sin(h),hz=-Math.cos(h),ha=hx*C.e.ux+hz*C.e.uz,hl=hx*C.px+hz*C.pz;
  if(ha>0.6&&Math.abs(l)<500){if(a<C.aTD){n.leg="final";n.dgo=C.aTD-a;}else{n.leg="upwind";n.dgo=C.dTot+C.off+Math.max(0,C.aP0-a);}}
  else if(ha<-0.6){if(a>=C.aB){n.leg=Math.abs(l)>1.9*C.off?"entry":"downwind";n.dgo=Math.max(0,a-C.aB)+C.off+C.finalLen;}else{n.leg="base";n.dgo=clamp(l,0,C.off)+C.finalLen;}}
  else if(hl<0){n.leg="base";n.dgo=clamp(l,0,C.off)+C.finalLen;}
  else{n.leg="crosswind";n.dgo=C.dTot+Math.hypot(a-C.aP0,l-C.off);}
  return n;}
function nodes(){const out=list.filter(a=>(a.C||CM)===C&&!a.hidden&&a.dgo!=null&&a.dgo>-1e8);const p=playerNode();C.player=p;if(p&&p.dgo!=null)out.push(p);return out;}
/* aircraft ahead of the player in the landing sequence, nearest first (for Tower's "number two, follow the Cessna on base") */
T.ahead=function(){if(!st||!C||!list.length)return null;const p=C.player||playerNode();if(!p||p.dgo==null)return null;
  const r=list.filter(a=>(a.C||CM)===C&&!a.hidden&&inSeq(a.leg)&&a.dgo!=null&&eq(a)<p.dgo&&p.dgo-eq(a)<9000).sort((x,y)=>eq(y)-eq(x));
  return r.length?r.map(a=>({leg:a.leg,type:a.type,name:a.name,jet:!!a.P,say:jetSay(a,a.dgo)||(a.leg==="final"?"final":a.leg==="base"?"base":a.leg==="entry"?"the 45 for downwind":"downwind"),dgo:a.dgo})):null;};
/* anything on the runway (or rolling out, or leaving it by the exit path) in the current frame; positions are recomputed because aircraft may belong to another frame */
function runwayOccupied(except,myA){let hit=false;list.forEach(o=>{if(hit||o===except||o.hidden||o.leg==="hold"||o.leg==="ramp")return;const [oa,ol]=toF(o.x,o.z);
    if(o.leg==="roll"&&o.spd>=22&&myA!=null&&myA<C.aTD-350)return;
    const low=o.agl!=null&&o.agl<12&&oa>-40&&oa<C.len+50&&Math.abs(ol)<C.hw+15;
    if(low&&(o.leg==="lineup"||o.leg==="roll"||o.leg==="rollout"||o.leg==="upwind"||o.leg==="final"))hit=true;
    else if(o.leg==="taxi"&&o.tx&&o.tx.kind==="exit"&&oa>-40&&oa<C.len+50&&Math.abs(ol)<C.hw+8)hit=true;});
  const p=C.player;if(p&&p.onRw)hit=true;return hit;}
function finalBusy(ac,eta){const ns=nodes();if(ac.P)eta=3000;return ns.some(o=>o!==ac&&(o.leg==="final"||o.leg==="base")&&o.dgo!=null&&eq(o)<eta);}
/* ---------- the taxiway graph, from the OpenStreetMap taxiways in features.json ---------- */
const GR={};
const fw=(c,a,l)=>[c.e.x+c.e.ux*a+c.px*l,c.e.z+c.e.uz*a+c.pz*l];
function zoneIn(z,x,zz,padL,padA){const dx=x-z.x,dz=zz-z.z,al=dx*z.ux+dz*z.uz,la=-dx*z.uz+dz*z.ux;return al>-(padA==null?25:padA)&&al<z.len+(padA==null?25:padA)&&Math.abs(la)<z.hw+(padL==null?15:padL);}
function graphFor(ap){if(GR[ap.id]!==undefined)return GR[ap.id];GR[ap.id]=null;
  const F=window.FAIRPORT&&FAIRPORT.featuresFor&&FAIRPORT.featuresFor(ap.id);if(!F||!F.taxi||F.taxi.length<6)return null;
  const Wd=W();const zones=[];(Wd.rws||[]).filter(R=>R.ap===ap&&R.paved).forEach(R=>{const e=Wd.rwEnd(ap.id,R.r.le);if(e&&e.len)zones.push({id:R.r.le+"/"+R.r.he,x:e.x,z:e.z,ux:e.ux,uz:e.uz,len:e.len,hw:(e.R&&e.R.hw)||25});});
  const polys=F.taxi.map(t=>({p:t.p.map(q=>[q[0],q[1]]),r:t.r||""})),SNAP=4;
  polys.forEach((pl,i)=>{[pl.p[0],pl.p[pl.p.length-1]].forEach(E=>{let best=null;polys.forEach((o,j)=>{if(j===i)return;for(let k=0;k<o.p.length-1;k++){const A0=o.p[k],B=o.p[k+1],dx=B[0]-A0[0],dz=B[1]-A0[1],L2=dx*dx+dz*dz;if(L2<1)continue;const t=((E[0]-A0[0])*dx+(E[1]-A0[1])*dz)/L2;if(t<=0.02||t>=0.98)continue;const px=A0[0]+dx*t,pz=A0[1]+dz*t,d=Math.hypot(E[0]-px,E[1]-pz);if(d<SNAP&&(!best||d<best.d))best={d,j,k,t,x:px,z:pz};}});
    if(best)(polys[best.j].ins=polys[best.j].ins||[]).push({k:best.k,t:best.t,x:best.x,z:best.z});});});
  polys.forEach(pl=>{if(pl.ins)pl.ins.sort((a,b)=>b.k-a.k||b.t-a.t).forEach(n=>pl.p.splice(n.k+1,0,[n.x,n.z]));});
  const nodes=[],grid=new Map(),CELL=6,TOL=5;
  const nodeAt=(x,z)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL);for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const c=grid.get((i+di)+","+(j+dj));if(c)for(const n of c)if(Math.hypot(nodes[n].x-x,nodes[n].z-z)<TOL)return n;}
    const n=nodes.length;nodes.push({x,z,e:[],refs:{},blk:false});const k=i+","+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(n);return n;};
  const inAny=(x,z,pl,pa)=>zones.some(zz=>zoneIn(zz,x,z,pl,pa));
  polys.forEach(pl=>{for(let k=0;k<pl.p.length-1;k++){const a=pl.p[k],b=pl.p[k+1],u=nodeAt(a[0],a[1]),v=nodeAt(b[0],b[1]);if(u===v)continue;const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(len>30){let bad=false;for(let d=8;d<len-4;d+=8){const t=d/len;if(inAny(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,6,0)){bad=true;break;}}if(bad&&!inAny(a[0],a[1],15,25)&&!inAny(b[0],b[1],15,25)){continue;}}
      if(!nodes[u].e.some(e=>e.to===v)){nodes[u].e.push({to:v,len,ref:pl.r});nodes[v].e.push({to:u,len,ref:pl.r});}
      if(pl.r){nodes[u].refs[pl.r]=1;nodes[v].refs[pl.r]=1;}}});
  nodes.forEach(n=>{n.blk=inAny(n.x,n.z,15,25);});
  /* connected pieces of the graph once runway zones are cut out: the AI never cross a runway, so an exit must lead to a piece that reaches the hold line */
  const comp=new Int32Array(nodes.length).fill(-1);let kc=0;nodes.forEach((n,i)=>{if(comp[i]>=0||n.blk)return;const stk=[i];comp[i]=kc;while(stk.length){const u=stk.pop();nodes[u].e.forEach(e=>{if(comp[e.to]<0&&!nodes[e.to].blk){comp[e.to]=kc;stk.push(e.to);}});}kc++;});
  return GR[ap.id]={nodes,zones,comp};}
T.graph=graphFor;
T._i={nearestNode:(...a)=>nearestNode(...a),dijkstra:(...a)=>dijkstra(...a),exitCands:(...a)=>exitCands(...a),zoneIn:(...a)=>zoneIn(...a),CM:()=>CM};
function nearestNode(g,x,z,maxd,free){let b=-1,bd=maxd;g.nodes.forEach((n,i)=>{if(free&&n.blk)return;const d=Math.hypot(n.x-x,n.z-z);if(d<bd){bd=d;b=i;}});return b;}
/* shortest paths from a node, never through a node inside a runway zone */
function dijkstra(g,from){const N=g.nodes.length,dist=new Float64Array(N).fill(1e12),prev=new Int32Array(N).fill(-1),done=new Uint8Array(N);dist[from]=0;
  for(;;){let u=-1,b=1e12;for(let i=0;i<N;i++)if(!done[i]&&dist[i]<b){b=dist[i];u=i;}if(u<0)break;done[u]=1;
    for(const e of g.nodes[u].e){if(g.nodes[e.to].blk)continue;const nd=b+e.len;if(nd<dist[e.to]){dist[e.to]=nd;prev[e.to]=u;}}}
  return {dist,prev};}
function pathOf(prev,to){const p=[];for(let i=to;i>=0;i=prev[i])p.push(i);return p.reverse();}
const NATO={A:"Alpha",B:"Bravo",C:"Charlie",D:"Delta",E:"Echo",F:"Foxtrot",G:"Golf",H:"Hotel",J:"Juliet",K:"Kilo",L:"Lima",M:"Mike",N:"November",P:"Papa",R:"Romeo",S:"Sierra",T:"Tango",W:"Whiskey",Y:"Yankee"};
const tname=r=>{const m=/^([A-Z]+)(\d*)$/.exec(r);if(!m)return r;return m[1].split("").map(c=>NATO[c]||c).join(" ")+(m[2]?" "+m[2]:"");};
function routeNames(g,path){const all=[];for(let i=0;i<path.length-1;i++){const e=g.nodes[path[i]].e.find(x=>x.to===path[i+1]);if(e&&e.ref&&all.indexOf(e.ref)<0)all.push(e.ref);}
  /* name the taxiways (letters only); connectors such as A15 are named only when no lettered taxiway is on the route */
  const tw=all.filter(r=>/^[A-Z]+$/.test(r));return (tw.length?tw:all.slice(-2)).map(tname);}
function nodeRef(g,n){const k=Object.keys(g.nodes[n].refs);k.sort((a,b)=>b.length-a.length);return k[0]||"";}
/* where an airplane rolling out can leave the runway: unblocked nodes joined to a node inside this runway's zone, nearest the threshold first */
function exitCands(g,c){const z={x:c.e.x,z:c.e.z,ux:c.e.ux,uz:c.e.uz,len:c.len,hw:c.hw},out=[],seen={};
  g.nodes.forEach((b,bi)=>{if(!zoneIn(z,b.x,b.z,15,25))return;b.e.forEach(e=>{const n=g.nodes[e.to];if(n.blk||seen[e.to])return;const aB=(b.x-z.x)*z.ux+(b.z-z.z)*z.uz;if(aB<c.dt+250||aB>c.len+10)return;seen[e.to]=1;out.push({n:e.to,b:bi,aB,aStart:aB-95});});});
  return out.sort((p,q)=>p.aB-q.aB);}
function pickRamp(g,n0,ac){const D=dijkstra(g,n0),cand=[];
  g.nodes.forEach((n,i)=>{if(n.blk||i===n0||D.dist[i]<150||D.dist[i]>1900)return;if(Object.keys(n.refs).length)return;if(list.some(o=>o!==ac&&(o.leg==="ramp"||o.leg==="hold")&&Math.hypot(o.x-n.x,o.z-n.z)<35))return;cand.push({i,d:D.dist[i],dead:n.e.length===1});});
  let pool=cand.filter(c=>c.dead);if(!pool.length)pool=cand;if(!pool.length){g.nodes.forEach((n,i)=>{if(!n.blk&&D.dist[i]>=150&&D.dist[i]<1900)pool.push({i,d:D.dist[i]});});}
  if(!pool.length)return null;const pick=pool[Math.floor(rnd()*pool.length)];return {node:pick.i,path:pathOf(D.prev,pick.i)};}
/* a smooth ground path: straight runs with a circular-ish fillet at each corner (about 16 m radius), sampled with arc length */
function fillet(P,R){if(P.length<3)return P.map(q=>q.slice());const out=[P[0].slice()];
  for(let i=1;i<P.length-1;i++){const A0=P[i-1],B=P[i],C2=P[i+1];let ux=B[0]-A0[0],uz=B[1]-A0[1],l1=Math.hypot(ux,uz),vx=C2[0]-B[0],vz=C2[1]-B[1],l2=Math.hypot(vx,vz);if(l1<0.5||l2<0.5)continue;ux/=l1;uz/=l1;vx/=l2;vz/=l2;
    const th=Math.acos(clamp(ux*vx+uz*vz,-1,1));if(th<0.07){out.push(B.slice());continue;}
    const d=Math.min(R*Math.tan(th/2),l1*0.45,l2*0.45),pa=[B[0]-ux*d,B[1]-uz*d],pb=[B[0]+vx*d,B[1]+vz*d],n=Math.max(4,Math.ceil(th*5));
    for(let k=0;k<=n;k++){const t=k/n,u=1-t;out.push([u*u*pa[0]+2*u*t*B[0]+t*t*pb[0],u*u*pa[1]+2*u*t*B[1]+t*t*pb[1]]);}}
  out.push(P[P.length-1].slice());return out;}
function thin(P,d){const out=[P[0]];for(let i=1;i<P.length-1;i++){const q=P[i],l=out[out.length-1];if(Math.hypot(q[0]-l[0],q[1]-l[1])>=d&&Math.hypot(q[0]-P[P.length-1][0],q[1]-P[P.length-1][1])>=d*0.6)out.push(q);}out.push(P[P.length-1]);return out;}
function makePath(P,kind,vc){const pts=fillet(thin(P,16),16),cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const total=cum[cum.length-1],tx={pts,cum,total,s:0,i:0,kind,vc:vc||(6.4+rnd()*1.2),blk:0};
  const at=s=>{let i=0,lo=0,hi=cum.length-1;while(lo<hi-1){const m=(lo+hi)>>1;if(cum[m]<=s)lo=m;else hi=m;}i=lo;const f=cum[i+1]>cum[i]?(s-cum[i])/(cum[i+1]-cum[i]):0;return [pts[i][0]+(pts[i+1][0]-pts[i][0])*f,pts[i][1]+(pts[i+1][1]-pts[i][1])*f];};
  tx.at=s=>at(clamp(s,0,total));
  /* corner speed limit per point from the heading change over about 8 m each side (lateral acceleration 1.4 m/s2, yaw rate about 17 deg/s, floor 3 m/s) */
  tx.vlim=pts.map((q,i)=>{const s=cum[i],a=at(clamp(s-8,0,total)),b=q,c=at(clamp(s+8,0,total));const h1=Math.atan2(b[0]-a[0],-(b[1]-a[1])),h2=Math.atan2(c[0]-b[0],-(c[1]-b[1]));const k=Math.abs(wrap(h2-h1))/16;return k>0.002?clamp(Math.min(Math.sqrt(1.4/k),0.3/k),3,20):20;});
  tx.vlim[tx.vlim.length-1]=0;return tx;}
function taxiTarget(tx){let v=tx.vc;for(let j=tx.i;j<tx.pts.length;j++){const d=tx.cum[j]-tx.s;if(d>45)break;v=Math.min(v,Math.sqrt(tx.vlim[j]*tx.vlim[j]+2*1.1*Math.max(d,0)));}return v;}
/* ---------- spawning ---------- */
function mk(i,leg,a,l,hdgW){const n=NAMES[i%NAMES.length];const [x,z]=toW(a,l);const g=gnd(x,z);
  const ac={ai:true,id:i,name:n.full,full:n.full,short:n.short,type:n.type,spdF:(n.f||1)*(0.97+0.06*rnd()),x,z,y:g,hdg:hdgW,ah:hdgW,tb:0,slip:0,wl:0,gs:0,pitch:0,bank:0,spd:0,vs:0,leg,active:true,hidden:false,dist:9,a,l,agl:0,C,
    plan:rnd()<0.62?"tgo":"stop",ev:{},avo:0,avoT:0,circuits:0,tdCount:0,cwA:null,t:0,legs:{},trace:[],go:false};
  return ac;}
function place(ac,leg,a,l,hdgW,spd,agl){const [x,z]=toW(a,l);ac.leg=leg;ac.x=x;ac.z=z;ac.y=gnd(x,z)+(agl||0);ac.hdg=hdgW;ac.ah=hdgW;ac.tb=0;ac.slip=0;ac.wl=0;ac.spd=spd||0;ac.gs=spd||0;ac.a=a;ac.l=l;ac.agl=agl||0;ac.vs=0;ac.bank=0;ac.C=C;}
const hdgOfDir=d=>Math.atan2(d[0],-d[1]);
T.spawn=function(n,opts){opts=opts||{};st=A().state();if(!st||!st.ap||!st.rw)return [];CM=C=build();T.clear();wInit=false;rwRef=null;seed=opts.seed||7;
  const s=st.sim,pOnGround=!!s.wow&&Math.hypot(s.pos[0]-st.ap.x,s.pos[2]-st.ap.z)<2500;
  const kinds=opts.kinds||(pOnGround?["downwind","entry","downwind","base","entry"]:["downwind","entry","hold","upwind","base"]);
  let dwK=0;const dwDir=dirW(-1,0),rwDir=dirW(1,0);
  const pl=playerNode(),farFrom=(x,z)=>{if(pl&&!pl.wow&&Math.hypot(x-pl.x,z-pl.z)<3000)return false;if(pl&&pl.wow&&Math.hypot(x-pl.x,z-pl.z)<400)return false;return list.every(o=>Math.hypot(x-o.x,z-o.z)>1500);};
  for(let i=0;i<n;i++){let k=kinds[i%kinds.length];const ac=mk(i,k,0,0,0);let done=false;
    if(k==="downwind"){for(let tr=0;tr<3&&!done;tr++){const a=C.aP0-500-(dwK+tr)*1900;if(a<C.aB+900)break;const [x,z]=toW(a,C.off);if(!farFrom(x,z))continue;place(ac,"downwind",a,C.off,hdgOfDir(dwDir),V.downwind*ac.spdF,PAT);dwK+=tr+1;done=true;}if(!done)k="base";}
    if(k==="base"&&!done){const l=C.off*0.55,[x,z]=toW(C.aB,l);if(farFrom(x,z)){place(ac,"base",C.aB,l,hdgOfDir(dirW(0,-1)),V.base*ac.spdF,150);done=true;}else k="entry";}
    if(k==="entry"&&!done){let D=3600+800*i;for(let tr=0;tr<8;tr++,D+=1100){const [x,z]=toW(C.Ja+D,C.off+D);if(farFrom(x,z))break;}place(ac,"entry",C.Ja+D,C.off+D,hdgOfDir(dirW(-1,-1)),V.entry*ac.spdF,PAT+150);ac.ev.arrive=clk+3+i*2;done=true;}
    if(k==="upwind"&&!done){place(ac,"upwind",len2(0.55),0,hdgOfDir(rwDir),38,150);ac.cwA=C.len+300;done=true;}
    if(k==="hold"&&!done){holdSpot(ac);done=true;}
    list.push(ac);st.traffic.push(ac);}
  const nj=opts.jets!=null?opts.jets:((st.ap.id==="KAPA"&&n>=2&&window.FJETS)?1:0);
  for(let j=0;j<nj&&window.FJETS;j++){const ac=mkJet(j);if(j%2===0){ac.leg="away";ac.hidden=true;ac.awayT=clk+3+j*15;}else jetRamp(ac);list.push(ac);st.traffic.push(ac);}
  list.forEach(ac=>sync(ac));return list;};
function len2(f){return C.len*f;}
/* ---------- business jets (sim-jets.js): profile in ac.P, model in ac.model ---------- */
function mkJet(j){const n=FJETS.names[j%FJETS.names.length],k=FJETS.kinds[n.kind];const ac=mk(0,"away",0,0,0);
  ac.name=ac.full=n.full;ac.short=n.short;ac.type=k.label;ac.model=n.kind;ac.accent=n.accent;ac.P=k;ac.spdF=0.98+0.04*rnd();ac.plan="stop";ac.jetId=j;ac.C=CM;return ac;}
function jetRamp(ac){const g=graphFor(st.ap);let rp=null,hn=-1;if(g){const hw=CM.holdW||fw(CM,CM.hold[0],CM.hold[1]);hn=nearestNode(g,hw[0],hw[1],90,true);if(hn>=0)rp=pickRamp(g,hn,ac);}
  if(!rp){ac.leg="away";ac.hidden=true;ac.awayT=clk+8;return;}
  const q=g.nodes[rp.node],pv=g.nodes[rp.path[Math.max(0,rp.path.length-2)]];ac.x=q.x;ac.z=q.z;ac.y=gnd(q.x,q.z);ac.hdg=Math.atan2(pv.x-q.x,-(pv.z-q.z));ac.ah=ac.hdg;ac.leg="ramp";ac.rampT=clk+10+rnd()*12;ac.ev={};ac.hidden=false;ac.C=CM;}
function jetLaunch(ac){C=CM;ac.C=CM;const D=11000+rnd()*1500,a=C.aTD-D,[x,z]=toW(a,0),pl=playerNode();
  if(pl&&!pl.wow&&Math.hypot(x-pl.x,z-pl.z)<2500){ac.awayT=clk+10;return;}
  place(ac,"final",a,0,hdgOfDir(dirW(1,0)),ac.P.vref*ac.spdF+14,glideAgl(a)+10);ac.hidden=false;ac.go=false;ac.nm=false;ac.flare=false;ac.ev={arrive:clk+1.5};ac.plan="stop";ac.seq=null;}
function jetGone(ac,secs){ac.hidden=true;ac.leg="away";ac.awayT=clk+secs*(0.8+0.5*rnd());ac.ev={};ac.go=false;ac.tx=null;ac.spd=0;ac.gs=0;ac.circuits=(ac.circuits||0)+1;ac.agl=0;ac.dgo=null;ac.seq=null;}
function jetUp(ac,a){if(!ac.go&&!ac.ev.dep&&ac.agl>150){ac.ev.dep=1;if(towered())enqueue([{who:"tower",text:()=>ac.short+", contact Departure, good day.",then:()=>lastOther(ac)},{who:"other",text:()=>"Departure, "+ac.short+"."}]);}}
function jetFinal(ac,a){if(!ac.ev.clr&&C.aTD-a<7400){ac.ev.clr=1;jetClearCall(ac);}}
function jetArrivalCall(ac){const tw=towered(),n=rwid();const d=Math.hypot(ac.x-st.ap.x,ac.z-st.ap.z)/NM;const b=(Math.atan2(ac.x-st.ap.x,-(ac.z-st.ap.z))*R2D+360)%360;const dir=DIRS[Math.round(b/45)%8];const miles=Math.max(1,Math.round(d));
  if(tw)enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound for landing, straight in runway "+n+(st.f.atis?", with information "+st.atisLetter:"")+"."},
      {who:"tower",text:()=>ac.short+", "+apName()+" Tower, make straight-in runway "+n+", report four mile final.",then:()=>lastOther(ac)},{who:"other",text:()=>"Straight-in runway "+n+", report four mile final, "+ac.short+"."}]);
  else enqueue([{who:"other",text:()=>apName()+" traffic, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound, straight in runway "+n+", "+apName()+"."}]);}
function jetClearCall(ac){const tw=towered(),n=rwid();
  if(tw)enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.short+", four mile final runway "+n+"."},
      {who:"tower",text:()=>{const ah=T.aheadOf(ac),seq=ah.length?"number "+(ah.length+1)+", follow the "+ah[0].type+" on "+ah[0].say+", ":"";return ac.short+", wind "+(A()._ai.wind())+", "+seq+"runway "+n+", cleared to land.";},then:()=>{ac.cleared=true;lastOther(ac);}},
      {who:"other",text:()=>"Cleared to land "+n+", "+ac.short+"."}]);
  else enqueue([{who:"other",text:()=>callTo(ac,"four mile final runway "+n+", full stop")}]);}
function holdSpot(ac){let [a,l]=C.hold;const p=playerNode();if(p&&p.wow&&Math.hypot(...[toW(a,l)[0]-p.x,toW(a,l)[1]-p.z])<120)a+=300;
  const to=dirW(0,-Math.sign(l)),h=hdgOfDir(to);place(ac,"hold",a,l,h,0,0);ac.holdT=clk+6+rnd()*12;ac.ev={};}
function wakeNote(msg){(T.events=T.events||[]).push({t:clk,wake:true});stats.wakes=(stats.wakes||0)+1;if(st&&st.Ls&&st.Ls.note)st.Ls.note(msg,true);try{A()._ai.sys("Wake turbulence: you flew through the wake of a jet.");}catch(e){}}
T.clear=function(){if(st)st.traffic=st.traffic.filter(t=>!t.ai);list=[];Q=[];if(window.FJETS)FJETS.reset();};
T.stop=function(){T.clear();hideTA();st=null;C=null;CM=null;};
T.list=()=>list;T.state=()=>({C:CM,Q,stats,clk,wind:[WX,WZ]});T.stats=stats;
T.active=()=>!!(st&&list.length);
function sync(ac){ac.dist=Math.hypot(ac.x-C.e.x,ac.z-C.e.z)/NM;}
/* ---------- the airplane ---------- */
/* ah is the heading the airplane's air path points (the crab); hdg and bank are what is drawn (hdg differs from ah in the low slip on short final) */
function turnTo(ac,cmd,h){const err=wrap(cmd-ac.ah),bc=clamp(err*1.5,-BMAX,BMAX),rr=12*D2R;ac.tb+=clamp(bc-ac.tb,-rr*h,rr*h);ac.ah=wrap(ac.ah+G*Math.tan(ac.tb)/Math.max(ac.spd,15)*h);}
function setSpeed(ac,tgt,h,acc){ac.spd+=clamp(tgt-ac.spd,-(acc||1.2)*h,(acc||1.2)*h);}
function flyVert(ac,vsT,h){ac.vs+=clamp(vsT-ac.vs,-1.0*h,1.0*h);ac.y+=ac.vs*h;const pt=Math.atan2(ac.vs,Math.max(ac.gs||ac.spd,15))+(ac.flare?0.06:0)+(ac.P?(ac.leg==="upwind"?0.075:0.04):0);ac.pitch+=(pt-ac.pitch)*Math.min(1,2*h);}
function move(ac,h){const vx=Math.sin(ac.ah)*ac.spd+WX,vz=-Math.cos(ac.ah)*ac.spd+WZ;ac.x+=vx*h;ac.z+=vz*h;ac.gs=Math.hypot(vx,vz);ac.trk=Math.atan2(vx,-vz);}
function moveG(ac,h){ac.x+=Math.sin(ac.hdg)*ac.spd*h;ac.z-=Math.cos(ac.hdg)*ac.spd*h;ac.gs=ac.spd;ac.ah=ac.hdg;}
function glideAgl(a){return Math.max(0,(C.aTD-a)*Math.tan(3*D2R));}
function toLeg(ac,leg){if(ac.leg===leg)return;ac.leg=leg;ac.legs[leg]=(ac.legs[leg]||0)+1;legEvents(ac,leg);}
/* where a turn started now (bank-limited, flown with the wind) ends up: the displacement in the world, so turns can be started early enough for the wind */
function turnLead(ac,newTrk){let ah=ac.ah,tb=ac.tb,x=0,z=0;const sp=Math.max(ac.spd,25),hT=hdgFor(newTrk,sp),dt=0.25,rr=12*D2R;
  for(let i=0;i<200;i++){const err=wrap(hT-ah),bc=clamp(err*1.5,-BMAX,BMAX);tb+=clamp(bc-tb,-rr*dt,rr*dt);ah=wrap(ah+G*Math.tan(tb)/sp*dt);x+=(Math.sin(ah)*sp+WX)*dt;z+=(-Math.cos(ah)*sp+WZ)*dt;if(Math.abs(wrap(hT-ah))<0.04&&Math.abs(tb)<0.05)break;}
  return [x,z];}
/* an airplane left over from the old runway after a wind shift joins the new pattern from the 45 */
function rejoin(ac){ac.C=CM;C=CM;ac.leg="entry";ac.rj=true;ac.ext=false;ac.go=false;ac.ev.rj=1;ac.seq=null;}
function visuals(ac,h){let slipT=0,wlT=0;
  if(ac.leg==="final"&&ac.agl<60&&(WX||WZ)){const rwh=hdgOfDir(dirW(1,0)),wr=WX*Math.cos(rwh)+WZ*Math.sin(rwh);if(Math.abs(wr)>2.5)wlT=clamp(-wr*0.012,-0.1,0.1);if(ac.agl<14)slipT=clamp(wrap(rwh-ac.ah),-0.4,0.4);}
  ac.slip+=clamp(slipT-ac.slip,-0.12*h,0.12*h);ac.wl+=clamp(wlT-ac.wl,-0.04*h,0.04*h);ac.hdg=wrap(ac.ah+ac.slip);ac.bank=ac.tb+ac.wl;}
function liftoff(ac,hwc){if(ac.P&&window.FJETS)FJETS.noteDeparture(ac);ac.spd=ac.spd+hwc;ac.ah=ac.hdg;ac.tb=0;ac.slip=0;ac.leg="upwind";ac.cwA=null;ac.legs.upwind=(ac.legs.upwind||0)+1;ac.vs=0.2;ac.ev={};legEvents(ac,"upwind");}
/* ---------- on the ground: exit, taxi to the ramp, wait, taxi to the hold short line ---------- */
function planExit(ac){const g=graphFor(st.ap);if(!g)return null;let cands=exitCands(g,C);
  const hw=CM.holdW||fw(CM,CM.hold[0],CM.hold[1]),hn=nearestNode(g,hw[0],hw[1],90,true);if(hn>=0){const ok=cands.filter(c=>g.comp[c.n]===g.comp[hn]);if(ok.length)cands=ok;}
  if(!cands.length)return null;
  const need=ac.a+Math.max(0,(ac.spd*ac.spd-64)/(2*1.8))+40;let pick=cands.find(c=>c.aStart>=need);
  if(!pick){const last=cands[cands.length-1];if(last.aStart>ac.a+25)pick=last;}
  if(!pick)return null;const rp=pickRamp(g,pick.n,ac);if(!rp)return null;
  return {aStart:pick.aStart,vExit:ac.P?14:8,b:pick.b,n:pick.n,ramp:rp.node,route:rp.path,exitRef:nodeRef(g,pick.n),names:routeNames(g,rp.path)};}
function groundCalls(ac,kind){if(!towered()||!st.full||!st.f.gnd)return false;const f=st.f.gnd,n=rwid();
  if(kind==="exit"){const ep=ac.exitInfo;enqueue([{who:"other",f,text:()=>apName()+" Ground, "+ac.full+", clear of runway "+n+(ep.exitRef?" at "+tname(ep.exitRef):"")+", taxi to the ramp."},
      {who:"ground",f,text:()=>ac.short+", "+apName()+" Ground, taxi to the ramp"+(ep.names.length?" via "+ep.names.join(", "):"")+"."},
      {who:"other",f,text:()=>"Taxi to the ramp"+(ep.names.length?" via "+ep.names.join(", "):"")+", "+ac.short+"."}]);return true;}
  const nm=ac.rt.names,id=CM.rw.id;
  enqueue([{who:"other",f,text:()=>apName()+" Ground, "+ac.full+", at the ramp, ready to taxi, "+(ac.P?"straight out departure":CM.side+" closed traffic")+"."},
    {who:"ground",f,text:()=>ac.short+", "+apName()+" Ground, runway "+id+", taxi via "+(nm.length?nm.join(", "):"the taxiways")+", hold short runway "+id+".",then:()=>{ac.taxiGo=true;}},
    {who:"other",f,text:()=>"Taxi to runway "+id+" via "+(nm.length?nm.join(", "):"the taxiways")+", hold short, "+ac.short+"."}]);return true;}
function startExit(ac){const ep=ac.exitPlan,g=graphFor(st.ap);ac.exitInfo=ep;const full=[[ac.x,ac.z],[g.nodes[ep.b].x,g.nodes[ep.b].z]];ep.route.forEach(i=>full.push([g.nodes[i].x,g.nodes[i].z]));
  ac.tx=makePath(full,"exit");ac.leg="taxi";ac.hidden=false;ac.exitPlan=undefined;
  /* the ground exit call goes after the tower's "contact Ground" */
  if(!groundCalls(ac,"exit")&&!towered())enqueue([{who:"other",text:()=>callTo(ac,"clear of runway "+rwid()+", taxiing to the ramp")}]);}
function routeToHold(ac){const g=graphFor(st.ap);if(!g)return null;const from=nearestNode(g,ac.x,ac.z,80,true);if(from<0)return null;const hw=CM.holdW||fw(CM,CM.hold[0],CM.hold[1]);const to=nearestNode(g,hw[0],hw[1],90,true);if(to<0)return null;
  const D=dijkstra(g,from);if(D.dist[to]>=1e11)return null;const path=pathOf(D.prev,to);return {path,names:routeNames(g,path),from,to};}
function startTaxiOut(ac){const g=graphFor(st.ap),P=[[ac.x,ac.z]];ac.rt.path.forEach((i,k)=>{const q=g.nodes[i];if(k===0&&Math.hypot(q.x-ac.x,q.z-ac.z)<2)return;P.push([q.x,q.z]);});
  if(P.length<2)P.push([P[0][0]+0.1,P[0][1]]);ac.tx=makePath(P,"toHold");ac.leg="taxi";ac.taxiGo=false;ac.ev.gr=0;}
function taxiBlocked(ac){const hx=Math.sin(ac.hdg),hz=-Math.cos(ac.hdg),reach=22+5*ac.spd;const chk=(x,z)=>{const dx=x-ac.x,dz=z-ac.z,f=dx*hx+dz*hz,la=Math.abs(-dx*hz+dz*hx);return f>2&&f<reach&&la<11;};
  if(list.some(o=>o!==ac&&!o.hidden&&(o.leg==="taxi"||o.leg==="hold"||o.leg==="ramp"||o.leg==="lineup")&&chk(o.x,o.z)))return true;
  if(window.FRAMP&&FRAMP.hit&&FRAMP.hit(chk))return true;/* a ramp vehicle in the way (sim-ramp.js) */
  const s=st.sim;if(s&&s.wow&&s.out.gs<30&&Math.hypot(s.pos[0]-ac.x,s.pos[2]-ac.z)<reach+30&&chk(s.pos[0],s.pos[2]))return true;return false;}
function taxiLogic(ac,h){const tx=ac.tx,gh=gnd(ac.x,ac.z);ac.y=gh;ac.pitch*=0.9;ac.bank=0;ac.tb=0;ac.slip=0;ac.wl=0;
  if(!tx){/* no ground path here: out of sight until the next departure, as before */
    if(clk>=ac.taxiT&&!(CM.player&&CM.player.wow&&Math.hypot(CM.player.x-fw(CM,...CM.hold)[0],CM.player.z-fw(CM,...CM.hold)[1])<120)){ac.C=CM;C=CM;ac.hidden=false;ac.plan=rnd()<0.62?"tgo":"stop";holdSpot(ac);}return;}
  let vT=taxiTarget(tx);if(taxiBlocked(ac)){vT=0;tx.blk+=h;}else tx.blk=0;
  setSpeed(ac,vT,h,1.3);tx.s=Math.min(tx.total,tx.s+ac.spd*h);while(tx.i<tx.pts.length-2&&tx.cum[tx.i+1]<=tx.s)tx.i++;
  const p0=tx.at(tx.s),p1=tx.at(tx.s+4);ac.x=p0[0];ac.z=p0[1];ac.y=gnd(ac.x,ac.z);
  if(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])>0.3){const trk=Math.atan2(p1[0]-p0[0],-(p1[1]-p0[1]));ac.hdg=wrap(ac.hdg+clamp(wrap(trk-ac.hdg)*Math.min(1,2.5*h),-0.5*h,0.5*h));}
  ac.ah=ac.hdg;ac.gs=ac.spd;
  if(tx.s>=tx.total-0.4&&ac.spd<0.8)finishTaxi(ac);}
function finishTaxi(ac){const k=ac.tx.kind;ac.tx=null;ac.spd=0;ac.gs=0;
  if(k==="exit"){ac.leg="ramp";ac.rampT=clk+18+rnd()*35;ac.ev={};ac.taxiGo=false;ac.circuits=ac.circuits||0;return;}
  ac.C=CM;C=CM;ac.leg="hold";ac.holdT=clk+3+rnd()*6;ac.ev={};ac.plan=rnd()<0.62?"tgo":"stop";const [a,l]=toF(ac.x,ac.z);ac.a=a;ac.l=l;}
function rampLogic(ac,h){ac.spd=0;ac.gs=0;ac.y=gnd(ac.x,ac.z);if(!ac.rampT||clk<ac.rampT)return;
  if(!ac.ev.gr){ac.ev.gr=1;const rt=routeToHold(ac);if(!rt){ac.hidden=true;ac.leg="taxi";ac.tx=null;ac.taxiT=clk+8+rnd()*15;ac.plan=rnd()<0.62?"tgo":"stop";return;}
    ac.rt=rt;if(!groundCalls(ac,"out")){ac.taxiGo=true;if(!towered())enqueue([{who:"other",text:()=>callTo(ac,"taxiing to runway "+CM.rw.id)}]);}}
  if((ac.taxiGo||clk>ac.rampT+100)&&ac.rt){const s=st.sim;if(s&&s.wow&&s.out.gs<3&&Math.hypot(s.pos[0]-ac.x,s.pos[2]-ac.z)<40)return;startTaxiOut(ac);}}
function step(ac,h){let [a,l]=toF(ac.x,ac.z);const gh=gnd(ac.x,ac.z);ac.a=a;ac.l=l;ac.agl=Math.max(0,ac.y-gh);const leg=ac.leg;ac.t+=h;
  if(leg==="away"){ac.hidden=true;if(clk>=ac.awayT)jetLaunch(ac);return;}
  if(ac.P&&ac.C!==CM&&(leg==="upwind"||leg==="final")){jetGone(ac,30);return;}
  if(ac.C!==CM&&(leg==="upwind"||leg==="crosswind"||leg==="downwind"||leg==="entry")){rejoin(ac);return step(ac,h);}
  if(leg==="hold"){ac.spd=0;ac.gs=0;ac.y=gh;const face=hdgOfDir(dirW(0,-Math.sign(l||1)));ac.hdg=wrap(ac.hdg+clamp(wrap(face-ac.hdg),-0.5*h,0.5*h));ac.ah=ac.hdg;return holdLogic(ac);}
  if(leg==="lineup"){const k=clamp((clk-ac.luT)/14,0,1),sm=k*k*(3-2*k);const [x0,z0]=toW(ac.luA[0],ac.luA[1]),[x1,z1]=toW(60,0);
    ac.x=x0+(x1-x0)*sm;ac.z=z0+(z1-z0)*sm;ac.y=gnd(ac.x,ac.z);const hw=hdgOfDir(dirW(1,0)),h0=ac.luH;ac.hdg=wrap(h0+wrap(hw-h0)*clamp((k-0.15)/0.7,0,1));ac.ah=ac.hdg;ac.spd=3.5*Math.sin(Math.PI*k)+0.3;ac.gs=ac.spd;
    if(k>=1){ac.leg="roll";ac.mode="to";ac.rollT=0;ac.hdg=hw;ac.ah=hw;ac.spd=0;ac.waitT=clk+3;}return;}
  if(leg==="roll"){const hw=hdgOfDir(dirW(1,0));ac.y=gh;ac.pitch*=0.9;ac.bank=0;ac.tb=0;ac.slip=0;ac.wl=0;const hwc=-(WX*C.e.ux+WZ*C.e.uz);
    const lc=rollSteer(ac);ac.hdg=wrap(ac.hdg+clamp(wrap(lc-ac.hdg),-0.25*h,0.25*h));
    if(ac.mode==="to"){if(clk<ac.waitT){ac.spd=0;ac.gs=0;return;}const Pj=ac.P;setSpeed(ac,Math.max(0,(Pj?Pj.vr+5:32)-hwc),h,Pj?Pj.acc:1.6);if(ac.spd+hwc>=(Pj?Pj.vr:30.5)){liftoff(ac,hwc);}}
    else if(ac.mode==="tg"){ac.rollT+=h;if(ac.rollT<4){setSpeed(ac,Math.max(0,24-hwc),h,2.2);}else{setSpeed(ac,Math.max(0,32-hwc),h,1.5);if(ac.spd+hwc>=30.5){liftoff(ac,hwc);}}}
    else{/* full stop: roll out to the planned exit */
      if(ac.exitPlan===undefined)ac.exitPlan=planExit(ac)||null;const ep=ac.exitPlan;
      if(ep){const dist=ep.aStart-a;if(dist<=2){startExit(ac);return;}setSpeed(ac,Math.min(ac.P?75:40,Math.sqrt(ep.vExit*ep.vExit+2*(ac.P?ac.P.dec*0.8:1.7)*dist)),h,ac.P?ac.P.dec:2.0);}
      else{setSpeed(ac,0,h,ac.P?ac.P.dec:2.0);if(ac.spd<10){ac.hidden=true;ac.leg="taxi";ac.tx=null;ac.taxiT=clk+40+rnd()*50;ac.circuits++;return;}}}
    if(ac.leg==="roll")moveG(ac,h);else move(ac,h);return;}
  if(leg==="taxi")return taxiLogic(ac,h);
  if(leg==="ramp")return rampLogic(ac,h);
  /* airborne legs */
  let tv=V[leg]*ac.spdF,hc=ac.ah,vsT=0,tgtAgl=PAT;const P=ac.P;
  const sq=ac.seq;if(sq&&sq.gap!=null&&sq.gap<GAPD[leg]){tv=Math.max(P?P.vref*0.9:VMIN[leg],tv*(1-0.4*clamp((GAPD[leg]-sq.gap)/GAPD[leg],0,1)));}
  if(leg==="upwind"&&P){hc=lineCmd(ac,...toW(0,0),...dirW(1,0),9);tgtAgl=null;tv=(ac.go?P.vclimb*0.92:P.vclimb)*ac.spdF;vsT=ac.agl<45?P.vsClimb*0.5:(ac.go?P.vsGA:P.vsClimb);jetUp(ac,a);if(a>C.len+(ac.go?6500:9000)){jetGone(ac,ac.go?35:70);return;}}
  else if(leg==="upwind"){hc=lineCmd(ac,...toW(0,0),...dirW(1,0));tgtAgl=null;vsT=ac.agl<250?3.4:2.4;
    if(ac.agl>=0.9*(PAT-300*FT)&&a>=C.len+150){if(ac.cwA==null)ac.cwA=a;toLeg(ac,"crosswind");}}
  else if(leg==="crosswind"){const ca=ac.cwA!=null?ac.cwA:a;hc=lineCmd(ac,...toW(ca,0),...dirW(0,1));tgtAgl=PAT;
    vsT=clamp((PAT-ac.agl)*0.25,-1,3.0);if(l>C.off-1000){const d=turnLead(ac,hdgOfDir(dirW(-1,0)));if(l+d[0]*C.px+d[1]*C.pz>=C.off)toLeg(ac,"downwind");}}
  else if(leg==="entry"){const [jx,jz]=toW(C.Ja,C.off),d=dirW(-1,-1),m=Math.hypot(d[0],d[1]);hc=lineCmd(ac,jx,jz,d[0]/m,d[1]/m);
    const dj=Math.hypot(a-C.Ja,l-C.off);vsT=clamp((PAT-ac.agl)*0.25,-2.5,2.5);
    if(dj<rTurn(ac.spd)*0.45||l<=C.off+80)toLeg(ac,"downwind");}
  else if(leg==="downwind"){hc=lineCmd(ac,...toW(0,C.off),...dirW(-1,0));
    if(a<C.aTD+100){const floor=Math.max(glideAgl(C.aB+rTurn(V.base))+20,150);vsT=ac.agl>floor?-2.5:clamp((floor-ac.agl)*0.25,-1,1);}else vsT=clamp((PAT-ac.agl)*0.3,-2.5,2.5);
    let goB=false;if(a<=C.aB+1100&&(a>C.aB-1500||ac.rj||ac.ext)){const d=turnLead(ac,hdgOfDir(dirW(0,-1)));goB=a+d[0]*C.e.ux+d[1]*C.e.uz<=C.aB;}
    if(goB){const sq2=ac.seq;const tight=sq2&&sq2.gap!=null&&sq2.ahead&&((sq2.gap<1500&&sq2.ahead.dgo<=C.finalLen+C.off)||(sq2.ahead.P&&sq2.gap<3300&&sq2.ahead.dgo<=C.finalLen+C.off+3000));
      if(tight&&(clk-(ac.extStart||clk))<150){if(!ac.ext){ac.ext=true;ac.extStart=clk;stats.extends++;extendCall(ac);}}
      else{if(ac.ext){ac.ext=false;turnBaseCall(ac);}toLeg(ac,"base");}}}
  else if(leg==="base"){hc=lineCmd(ac,...toW(C.aB,0),...dirW(0,-1));const floor=glideAgl(C.aB+rTurn(V.final))+12;vsT=ac.agl>floor?-2.5:clamp((floor-ac.agl)*0.25,-1.5,1.5);
    if(l<=900){const d=turnLead(ac,hdgOfDir(dirW(1,0)));if(l+d[0]*C.px+d[1]*C.pz<=0)toLeg(ac,"final");}}
  else if(leg==="final"){hc=lineCmd(ac,...toW(0,0),...dirW(1,0),6);const gt=glideAgl(a+100),tspd=clamp(31.5+(36-31.5)*clamp((C.aTD-a)/1500,0,1),31.5,36);if(P){tv=P.vref*ac.spdF+14*clamp((C.aTD-a)/4500,0,1);jetFinal(ac,a);}else{tv=Math.min(tv,tspd*ac.spdF*0.99+0.5*(1-ac.spdF));tv=Math.max(tv,30);}
    if(sq&&sq.gap!=null&&sq.gap<GAPD.final)tv=Math.max(P?P.vref*0.9:VMIN.final,tv*(1-0.25*clamp((GAPD.final-sq.gap)/GAPD.final,0,1)));
    vsT=-(ac.gs||ac.spd)*Math.tan(3*D2R)+0.35*(gt-ac.agl);vsT=clamp(vsT,P?-6.5:-4,2.2);if(ac.agl<9){vsT=-(0.4+0.22*ac.agl);ac.flare=true;}else ac.flare=false;
    goAroundCheck(ac);}
  /* avoidance: move off the altitude of anything close ahead */
  ac.avoTurn=0;if(leg!=="final"&&avoidance(ac))ac.avoT=clk+8;if(clk<ac.avoT&&leg!=="final"){vsT=ac.avoDir*4.2;ac.avoCnt=(ac.avoCnt||0)+h;}if(ac.avoTurn){hc=ac.ah+0.5;ac.avoTurnT=clk+4;}else if(clk<(ac.avoTurnT||0)){hc=ac.ah+0.15;}
  if(ac.go&&!P){tv=Math.max(tv,V.upwind);}
  setSpeed(ac,tv,h,P?P.acc*0.8:1.2);turnTo(ac,hc,h);flyVert(ac,vsT,h);move(ac,h);visuals(ac,h);
  if(ac.y<=gnd(ac.x,ac.z)+0.2&&ac.vs<=0.05){if(leg==="final"||leg==="base"){touchdown(ac);}else ac.y=gnd(ac.x,ac.z)+0.3;}}
/* steering on the runway: hold the centerline with the runway heading (no crab on the ground) */
function rollSteer(ac){const vx=ac.x-C.e.x,vz=ac.z-C.e.z,o=-vx*C.e.uz+vz*C.e.ux,hd=Math.atan2(C.e.ux,-C.e.uz);return hd-clamp(Math.atan(o/(Math.max(ac.spd,20)*4)),-0.4,0.4);}
function touchdown(ac){ac.y=gnd(ac.x,ac.z);ac.vs=0;ac.pitch=0;ac.bank=0;ac.tb=0;ac.wl=0;ac.slip=0;ac.hdg=hdgOfDir(dirW(1,0));ac.ah=ac.hdg;ac.spd=Math.max(8,ac.gs||ac.spd);ac.go=false;ac.legs.rollout=(ac.legs.rollout||0)+1;ac.tdCount++;ac.circuits++;stats.touchdowns++;ac.rollT=0;
  if(ac.C!==CM||ac.P)ac.plan="stop";ac.mode=ac.plan==="stop"?"stop":"tg";ac.leg="roll";ac.ev={};ac.ext=false;ac.exitPlan=undefined;ac.rj=false;
  if(ac.mode==="stop")legEvents(ac,"rollout");}
/* see and avoid: anything close at nearly our altitude makes us climb or descend away, and head-on traffic makes us turn right too */
function avoidance(ac){const p=C.player;let hit=0;const chk=(o,pl)=>{if(!o||o===ac||o.hidden||o.wow||(o.agl!=null&&o.agl<15)||ac.agl<10)return;const dx=o.x-ac.x,dz=o.z-ac.z,dh=Math.hypot(dx,dz),dy=o.y-ac.y;
    const R=pl?2000:700,Vv=pl?135:70;if(dh<R&&Math.abs(dy)<Vv){hit=1;ac.avoDir=dy>0?-1:1;if(ac.agl<200&&ac.avoDir<0)ac.avoDir=1;
      if(dh<1300){const oh=o.hdg!=null?o.hdg:(pl&&st.sim?st.sim.out.hdgT*D2R:0),rel=Math.abs(wrap(oh-ac.hdg));const brg=Math.atan2(dx,-dz),ahead=Math.abs(wrap(brg-ac.hdg))<1.0;if(rel>2.2&&ahead)ac.avoTurn=1;}}};
  if(p&&!p.wow)chk(p,true);list.forEach(o=>{if(o!==ac&&o.dgo!=null&&ac.dgo!=null&&o.dgo<ac.dgo)chk(o,false);});return hit;}
function goAroundCheck(ac){if(ac.go||ac.agl>140||ac.a<C.aTD-1100||ac.a>C.aTD-60)return;const p=C.player;let why=null;
  if(runwayOccupied(ac,ac.a))why="runway";
  else{const sq=ac.seq;if(sq&&sq.ahead&&sq.gap!=null&&sq.gap<380&&ac.a>C.aTD-900)why="traffic";}
  if(p&&!p.wow&&p.agl>=8&&Math.hypot(p.x-ac.x,p.z-ac.z)<260&&Math.abs(p.y-ac.y)<60)why=why||"player";
  if(why){ac.go=true;ac.goWhy=why;stats.goArounds++;ac.leg="upwind";ac.cwA=null;ac.plan=rnd()<0.62?"tgo":"stop";ac.legs.upwind=(ac.legs.upwind||0)+1;ac.ev={ga:1};goAroundCall(ac);}}
/* ---------- the pilots' calls ---------- */
function legEvents(ac,leg){if(!st)return;const tw=towered(),n=rwid(),sd=C.side;
  if(leg==="downwind"&&!ac.ev.dw){ac.ev.dw=1;ac.plan=ac.plan||"tgo";}
  if(leg==="base"&&!tw&&!ac.ev.base){ac.ev.base=1;enqueue([{who:"other",text:()=>callTo(ac,sd+" base runway "+n)}]);}
  if(leg==="final"&&!tw&&!ac.ev.final){ac.ev.final=1;enqueue([{who:"other",text:()=>callTo(ac,"final runway "+n+", "+planWord(ac))}]);}
  if(leg==="rollout"&&!ac.ev.clr){ac.ev.clr=1;enqueue(tw?[{who:"other",text:()=>apName()+" Tower, "+ac.short+", clear of runway "+n+"."},{who:"tower",text:()=>ac.short+", contact Ground "+st.f.gnd+".",then:()=>lastOther(ac)}]:[{who:"other",text:()=>callTo(ac,"clear of runway "+n)}]);}}
function arrivalCall(ac){if(ac.P)return jetArrivalCall(ac);const tw=towered(),n=rwid(),sd=C.side;const d=Math.hypot(ac.x-st.ap.x,ac.z-st.ap.z)/NM;const b=(Math.atan2(ac.x-st.ap.x,-(ac.z-st.ap.z))*R2D+360)%360;const dir=DIRS[Math.round(b/45)%8];const miles=Math.max(1,Math.round(d));
  if(tw){enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound for landing"+(st.f.atis?", with information "+st.atisLetter:"")+"."},
      {who:"tower",text:()=>ac.short+", "+apName()+" Tower, enter "+sd+" downwind runway "+n+", report midfield.",then:()=>lastOther(ac)},{who:"other",text:()=>"Enter "+sd+" downwind "+n+", "+ac.short+"."}]);}
  else enqueue([{who:"other",text:()=>apName()+" traffic, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound for landing, will enter the 45 for "+sd+" downwind runway "+n+", "+apName()+"."}]);}
function midfieldCall(ac){const tw=towered(),n=rwid(),sd=C.side;
  if(!tw){enqueue([{who:"other",text:()=>callTo(ac,sd+" downwind runway "+n+", "+planWord(ac))}]);return;}
  const grp=[{who:"other",text:()=>apName()+" Tower, "+ac.short+", midfield "+sd+" downwind runway "+n+", "+planWord(ac)+"."},
    {who:"tower",text:()=>{const ah=T.aheadOf(ac),clr=ac.plan==="stop"?"cleared to land":"cleared touch and go";
      const seq=ah.length?"number "+(ah.length+1)+", follow the "+ah[0].type+" on "+ah[0].say+", "+(ah[0].jet?"caution wake turbulence, ":""):"";
      ac.rb2=(ah.length?"number "+(ah.length+1)+", following the "+ah[0].type+", ":"")+"runway "+n+", "+clr;
      return ac.short+", "+seq+"runway "+n+", "+clr+".";},then:()=>{ac.cleared=true;lastOther(ac);}},
    {who:"other",text:()=>cap(ac.rb2||"")+", "+ac.short+"."}];
  enqueue(grp);}
/* aircraft ahead of an AI in the sequence, nearest first (player included) */
T.aheadOf=function(ac){const out=[];const Cs=C;C=ac.C||CM;const ns=nodes();C=Cs;ns.forEach(o=>{if(o===ac||o.dgo==null||!inSeq(o.leg))return;if(eq(o)<eq(ac)&&eq(ac)-eq(o)<9000)out.push({type:o.type||"Skyhawk",jet:!!o.P,say:jetSay(o,o.dgo)||(o.leg==="final"?"final":o.leg==="base"?"base":o.leg==="entry"?"the 45 for downwind":"downwind"),dgo:o.dgo,eqd:eq(o),player:!!o.player});});
  return out.sort((x,y)=>y.eqd-x.eqd);};
function extendCall(ac){const tw=towered(),n=rwid();
  if(tw)enqueue([{who:"tower",text:()=>{const j=ac.seq&&ac.seq.ahead&&ac.seq.ahead.P?ac.seq.ahead:null;return ac.short+", extend downwind, "+(j?"number two behind the "+j.type+" on a "+Math.max(1,Math.round(j.dgo/NM))+" mile final, caution wake turbulence, ":"")+"I'll call your base.";},then:()=>lastOther(ac)},{who:"other",text:()=>"Extend downwind, "+ac.short+"."}]);
  else enqueue([{who:"other",text:()=>callTo(ac,"extending downwind runway "+n)}]);}
function turnBaseCall(ac){if(!towered())return;const rid=rwid();enqueue([{who:"tower",text:()=>ac.short+", turn base now, "+(ac.seq&&ac.seq.ahead&&ac.seq.ahead.P?"caution wake turbulence, ":"")+"runway "+rid+", cleared "+(ac.plan==="stop"?"to land":"touch and go")+".",then:()=>lastOther(ac)},{who:"other",text:()=>"Base now, cleared "+(ac.plan==="stop"?"to land":"touch and go")+", "+ac.short+"."}]);}
function goAroundCall(ac){const n=rwid(),sd=C.side;
  if(towered())enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.short+", going around."},{who:"tower",text:()=>ac.short+", roger, fly runway heading, make "+sd+" closed traffic.",then:()=>lastOther(ac)}]);
  else enqueue([{who:"other",text:()=>callTo(ac,"going around runway "+n)}]);}
/* at the hold: ready for departure (towered) or departing (CTAF), only when the runway and the final are clear */
function clearToGo(ac){T.why=null;if(!ac.P&&window.FJETS&&FJETS.wakeHold()>0){T.why="wake";return false;}if(runwayOccupied(ac))return false;
  /* a jet does not depart under a slower airplane climbing out ahead of it (own AI or the player) */
  if(ac.P){const pl=C.player;if(list.some(o=>o!==ac&&!o.hidden&&o.leg==="upwind"&&(o.C||CM)===C&&o.a>-200&&o.a<C.len+5200&&o.agl<700)||(pl&&!pl.wow&&pl.leg==="upwind"&&pl.a<C.len+5200&&pl.agl<700))return false;}
  if(list.some(o=>(o.C||CM)!==C&&!o.hidden&&(o.leg==="final"||o.leg==="base"||o.leg==="roll"||o.leg==="rollout"||o.leg==="lineup")))return false;if(list.some(o=>o!==ac&&(o.leg==="lineup"||o.leg==="roll")))return false;if(finalBusy(ac,2400))return false;
  const s=st.sim;if(s&&s.wow&&(st.cleared&&(st.cleared.to||st.cleared.luaw))&&Math.hypot(s.pos[0]-st.ap.x,s.pos[2]-st.ap.z)<2500)return false;return true;}
function holdLogic(ac){if(clk<ac.holdT)return;const n=rwid(),sd=C.side;
  if(!ac.ev.ready){if(!clearToGo(ac)){ac.holdT=clk+5;return;}ac.ev.ready=1;
    if(towered()){enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.full+", holding short runway "+n+", ready for departure, "+(ac.P?"straight out":sd+" closed traffic")+"."},
      {who:"tower",text:()=>{if(clearToGo(ac)){return ac.short+", wind "+(A()._ai.wind())+", runway "+n+", cleared for takeoff, "+(ac.P?"fly runway heading":sd+" closed traffic")+".";}ac.ev.ready=0;const wk=T.why==="wake"?FJETS.wakeHold():0;ac.holdT=clk+(wk||14);return ac.short+", hold short runway "+n+", "+(wk?"wake turbulence from the departing "+(FJETS.depWho?FJETS.depWho.type:"jet")+", I'll call you.":"traffic on final.");},then:()=>{ac.clrSaid=0;if(clearToGo(ac)){ac.clrAt=clk;ac.clrSaid=1;}lastOther(ac);}},
      {who:"other",text:()=>ac.clrSaid?"Cleared for takeoff "+n+", "+(ac.P?"runway heading":sd+" closed traffic")+", "+ac.short+".":"Hold short "+n+", "+ac.short+"."}]);}
    else{enqueue([{who:"other",text:()=>callTo(ac,"departing runway "+n+", "+sd+" closed traffic"),then:()=>{ac.clrAt=clk;}}]);}
    return;}
  if(ac.clrAt!=null&&clk>=ac.clrAt+2){if(!clearToGo(ac)){ac.clrAt=null;ac.ev.ready=0;ac.holdT=clk+8;return;}
    ac.clrAt=null;ac.leg="lineup";ac.luT=clk;ac.luA=[ac.a,ac.l];ac.luH=ac.hdg;ac.ev={};}}
/* ---------- see and avoid: traffic advisory and near miss ---------- */
let taEl=null,taAt=0;
function hideTA(){if(taEl){taEl.remove();taEl=null;}T.ta=null;}
function showTA(ta){if(!taEl){const host=document.querySelector(".fsim");if(!host)return;taEl=document.createElement("div");taEl.className="ftraf-ta";
  taEl.style.cssText="position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:60;padding:6px 14px;border-radius:6px;background:#f0b41c;color:#16233a;font:700 15px/1.2 sans-serif;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.4)";host.append(taEl);}
  taEl.textContent="TRAFFIC "+ta.text;}
function monitor(dt){C=CM;const p=C.player;if(!p||p.wow||p.agl<8){if(T.ta)hideTA();return;}
  let best=null,bs=1e9;list.forEach(ac=>{if(ac.hidden||ac.leg==="hold"||ac.leg==="lineup"||ac.leg==="taxi"||ac.leg==="ramp"||ac.agl<8)return;const dx=ac.x-p.x,dz=ac.z-p.z,dy=ac.y-p.y,hd=Math.hypot(dx,dz),sl=Math.hypot(hd,dy);
    if(sl<stats.minPlayer)stats.minPlayer=sl;
    if(sl<NEAR){if(!ac.nm){ac.nm=true;stats.nearMisses++;const ft=Math.floor(sl/FT/10)*10;const msg="Near miss: passed within "+ft+" ft of the "+ac.type+" ("+ac.full+") in the "+C.ap.id+" pattern. Under 500 ft is a near miss. Scan for traffic, listen to the calls and give way.";
        if(st.Ls&&st.Ls.note)st.Ls.note(msg,true);(T.events=T.events||[]).push({t:clk,sep:sl,who:ac.full});}}
    else if(sl>NEAR*3)ac.nm=false;
    if(hd<2.0*NM&&Math.abs(dy)<1200*FT&&sl<bs){bs=sl;best={ac,dx,dz,dy,hd};}});
  if(best){const h=st.sim.out.hdgT;const brg=(Math.atan2(best.dx,-best.dz)*R2D+360)%360,rel=((brg-h+720)%360),clock=Math.round(rel/30)||12;const dyf=Math.round(best.dy/FT/100)*100;
    const miles=best.hd/NM,dist=miles<0.95?"less than 1 mile":miles.toFixed(0)+" miles";const alt=Math.abs(dyf)<=100?"same altitude":Math.abs(dyf)+" feet "+(dyf>0?"above":"below");
    const text=clock+" o'clock, "+(miles<0.95?"less than 1 mile":Math.max(1,Math.round(miles))+" mile"+(Math.round(miles)>1?"s":""))+", "+alt;T.ta={text,clock,miles,dy:best.dy,who:best.ac.full};
    showTA(T.ta);const ac=best.ac;if(clk-(ac.taT||-99)>45){ac.taT=clk;stats.advisories++;A()._ai.sys("Traffic advisory: "+text+".");
      if(st.voice&&window.FRADIO&&FRADIO.speak){try{FRADIO.speak("Traffic, traffic.","approach",{});}catch(e){}}}}
  else{T.taWho=null;if(T.ta)hideTA();}}
/* ---------- runway change: the AI use the runway the wind favors (A.activeRunway, the same pick Tower and ATIS use) ---------- */
function rwWatch(){if(clk<rwNext)return;rwNext=clk+4;const w=st.sim.wind;if(!rwRef)rwRef={f:w.from,k:w.kt};
  if(Math.abs(wrap((w.from-rwRef.f)*D2R))*R2D<25&&Math.abs(w.kt-rwRef.k)<6)return;
  const best=A().activeRunway&&A().activeRunway(st.ap,st.sim);
  if(!best||best.id===CM.rw.id){rwRef={f:w.from,k:w.kt};return;}
  const hc=r=>w.kt*Math.cos((w.from-r.hdgT)*D2R);
  if(w.kt<5||hc(best)-hc(CM.rw)<4){rwRef={f:w.from,k:w.kt};return;}
  /* wait while the player holds a clearance on the old runway or is established on its final */
  const pl=playerNode();if(st.cleared&&(st.cleared.land||st.cleared.to))return;if(pl&&pl.leg==="final"&&pl.dgo<4500)return;
  rwRef={f:w.from,k:w.kt};switchRunway(best);}
function switchRunway(best){const old=CM;st.rw=best;try{st.taxi=A().taxiPlan(st.ap.id,best.id);}catch(e){}CM=C=build(best);stats.rwChanges=(stats.rwChanges||0)+1;(T.events=T.events||[]).push({t:clk,rwChange:best.id,from:old.rw.id});
  const id=best.id,wd=A()._ai.wind;
  if(towered())enqueue([{who:"tower",text:()=>"All aircraft, wind shift, wind "+wd()+", runway "+id+" is now the active runway for landing and departure."}]);
  else{const ac=list.find(o=>!o.hidden);if(ac)enqueue([{who:"other",text:()=>apName()+" traffic, "+ac.full+", wind now "+wd()+", we'll be using runway "+id+", "+apName()+"."}]);}
  /* airplanes waiting to depart taxi to the new hold short line; the others are dealt with as they come around (rejoin) or land (full stop) */
  list.forEach(ac=>{if(ac.leg==="hold"&&(ac.C||old)===old){C=CM;const rt=routeToHold(ac);if(rt){ac.rt=rt;ac.ev={};ac.clrAt=null;startTaxiOut(ac);}else{ac.hidden=true;ac.leg="taxi";ac.tx=null;ac.taxiT=clk+8+rnd()*10;ac.ev={};ac.clrAt=null;}}});
  C=CM;}
/* ---------- the clock ---------- */
const NOPOS=l=>l==="hold"||l==="lineup"||l==="roll"||l==="taxi"||l==="ramp"||l==="away";
T.update=function(dt){const s0=A()&&A().state();if(!s0)return;if(st!==s0){st=s0;}if(!CM||!list.length){return;}
  if(CM.ap!==st.ap||CM.rw.id!==st.rw.id){T.clear();return;}
  const steps=Math.max(1,Math.ceil(dt/0.1)),h=dt/steps;
  for(let k=0;k<steps;k++){clk+=h;windStep(h);rwWatch();
    const frames=[];list.forEach(ac=>{const f=ac.C||CM;if(frames.indexOf(f)<0)frames.push(f);C=f;const [a,l]=toF(ac.x,ac.z);ac.a=a;ac.l=l;ac.dgo=NOPOS(ac.leg)?null:acDgo(ac);});
    frames.forEach(f=>{C=f;const ns=nodes();list.forEach(ac=>{if((ac.C||CM)!==f)return;ac.seq=null;if(ac.dgo==null)return;let ah=null,gap=null;const ea=eq(ac),vf=ac.P?ac.P.vref/VPIS:1;ns.forEach(o=>{if(o===ac||o.dgo==null||eq(o)>=ea)return;const g=(ea-eq(o))*vf;if(gap==null||g<gap){gap=g;ah=o;}});if(ah&&gap<4500)ac.seq={gap,ahead:ah};});});
    list.forEach(ac=>{C=ac.C||CM;if(ac.ev.arrive!=null&&clk>=ac.ev.arrive){ac.ev.arrive=null;arrivalCall(ac);}
      step(ac,h);C=ac.C||CM;sync(ac);if(ac.leg==="downwind"&&!ac.ev.mid&&ac.a<C.len*0.6&&ac.a>C.aTD){ac.ev.mid=1;midfieldCall(ac);}
      });
    C=CM;
    /* separation between the AI themselves */
    for(let i=0;i<list.length;i++){const p=list[i];if(p.hidden||p.agl<8||NOPOS(p.leg))continue;for(let j=i+1;j<list.length;j++){const q=list[j];if(q.hidden||q.agl<8||NOPOS(q.leg))continue;
      const d=Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y);if(d<stats.minAI)stats.minAI=d;}}
    monitor(h);drain();
    if(window.FJETS){const jl=JL();if(jl.length||FJETS.trails().size)FJETS.update(h,jl,WX,WZ,st.sim,wakeNote);}}
  C=CM;if(window.FJETS&&st.sim)FJETS.sound(JL(),st.sim.pos);
  list.forEach(ac=>{if(ac.trace&&clk-(ac.trT||0)>=2){ac.trT=clk;ac.trace.push([Math.round(clk),Math.round(ac.a),Math.round(ac.l),Math.round(ac.agl/FT),ac.leg,Math.round(ac.gs/KT),Math.round(wrap(ac.hdg-(ac.trk!=null?ac.trk:ac.hdg))*R2D)]);if(ac.trace.length>600)ac.trace.shift();}});};
})();
