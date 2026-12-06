/* Ground School flight simulator: AI traffic that flies real traffic patterns and talks on the radio (FTRAF).
   Each AI airplane is a small state machine: hold short, line up, takeoff roll, upwind, crosswind, downwind, base, final, touch and go
   or full stop, and arrivals that enter at 45 degrees to the midfield downwind from outside the pattern. Paths are flown, not
   interpolated: heading follows a bank-limited turn model (about 22 degrees of bank), speed and climb rate ramp, so there is no snapping.
   Geometry is the real runway from FWORLD.rwEnd (threshold, heading, length, displaced threshold). Pattern side comes from the runway
   data where known (FATC passes it through st.rw.side), left otherwise. Pattern altitude is 1,000 ft AGL (piston single), about 90 kt
   downwind, 80 kt base, 70 kt final. Wind is ignored (the AI fly ground-referenced paths). All speeds and altitudes are simulator values.
   Radio: at towered fields the AI call Tower and get answers in the Tower voice (sequence numbers, follow the Skyhawk on base, extend
   downwind, go-around). At non-towered fields they make position calls on the CTAF. Calls go through FATC, so the player only hears
   them on a tuned frequency (radio full mode) or on the field frequency (easy mode), exactly like other radio traffic.
   The player is part of the sequence: AI slow down, extend the downwind or go around when the player is ahead or in the way.
   See and avoid: TCAS-style traffic advisory (on screen, log and optional voice) and a near miss check (under 500 ft slant range)
   that writes a serious note into the debrief. */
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
let st=null,C=null,list=[],Q=[],clk=0,nextSay=0,seed=1;
const stats={calls:0,goArounds:0,extends:0,touchdowns:0,minAI:1e9,minPlayer:1e9,nearMisses:0,advisories:0};
const W=()=>window.FWORLD,A=()=>window.FATC;
const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
const wrap=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gnd=(x,z)=>W().ground(x,z).h;
const rTurn=v=>v*v/(G*Math.tan(BMAX));
/* ---------- the runway frame: a along the landing direction from the threshold, l toward the pattern side ---------- */
function build(){const rw=st.rw,e=rw.e,s=rw.side==="right"?1:-1;
  const hw=(e.R&&e.R.hw)||25,dt=e.dt||0,len=e.len;
  const c={ap:st.ap,rw,e,s,px:-e.uz*s,pz:e.ux*s,len,dt,hw,off:OFF,aTD:dt+300,aB:-(OFF+800),aP0:len+900,Ja:len*0.5,side:rw.side};
  c.finalLen=c.aTD-c.aB;c.dJ=(c.Ja-c.aB)+c.off+c.finalLen;c.dTot=(c.aP0-c.aB)+c.off+c.finalLen;c.hold=[60,-(hw+55)];return c;}
const toF=(x,z)=>{const dx=x-C.e.x,dz=z-C.e.z;return [dx*C.e.ux+dz*C.e.uz,dx*C.px+dz*C.pz];};
const toW=(a,l)=>[C.e.x+C.e.ux*a+C.px*l,C.e.z+C.e.uz*a+C.pz*l];
const dirW=(da,dl)=>[C.e.ux*da+C.px*dl,C.e.uz*da+C.pz*dl];
/* heading command to capture and track a line through world point (x0,z0) with unit direction (dx,dz) */
function lineCmd(ac,x0,z0,dx,dz,span){const vx=ac.x-x0,vz=ac.z-z0,off=-vx*dz+vz*dx,hd=Math.atan2(dx,-dz);return hd-clamp(Math.atan(off/(Math.max(ac.spd,20)*(span||7))),-0.9,0.9);}
/* ---------- the radio: a queue so the AI never talk over each other ---------- */
const apName=()=>A()._ai.name();
const ctaf=()=>{const f=st.f;return f.ctaf||f.unicom||"122.9";};
const towered=()=>A().towered(st.ap);
const rwid=()=>C.rw.id;
function enqueue(group){Q.push(group);}
function sayNow(it){const f=towered()?st.f.twr:ctaf();const txt=typeof it.text==="function"?it.text():it.text;if(it.then)it.then();if(!txt)return 0;stats.calls++;A()._ai.say(it.who==="tower"?"tower":"other",txt,f);return txt.length;}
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
function nodes(){const out=list.filter(a=>!a.hidden&&a.dgo!=null&&a.dgo>-1e8).map(a=>a);const p=playerNode();C.player=p;if(p&&p.dgo!=null)out.push(p);return out;}
/* aircraft ahead of the player in the landing sequence, nearest first (for Tower's "number two, follow the Cessna on base") */
T.ahead=function(){if(!st||!C||!list.length)return null;const p=C.player||playerNode();if(!p||p.dgo==null)return null;
  const r=list.filter(a=>!a.hidden&&inSeq(a.leg)&&a.dgo!=null&&a.dgo<p.dgo&&p.dgo-a.dgo<9000).sort((x,y)=>y.dgo-x.dgo);
  return r.length?r.map(a=>({leg:a.leg,type:a.type,name:a.name,say:a.leg==="final"?"final":a.leg==="base"?"base":a.leg==="entry"?"the 45 for downwind":"downwind",dgo:a.dgo})):null;};
function runwayOccupied(except,myA){const ps=[];list.forEach(o=>{if(o===except||o.hidden)return;if(o.leg==="hold")return;if(o.leg==="roll"&&o.spd>=22&&myA!=null&&myA<C.aTD-350)return;if(o.agl!=null&&o.agl<12&&o.a>-40&&o.a<C.len+50&&Math.abs(o.l)<C.hw+15&&(o.leg==="lineup"||o.leg==="roll"||o.leg==="rollout"||o.agl<12&&(o.leg==="upwind"||o.leg==="final")))ps.push(o);});
  const p=C.player;if(p&&p.onRw)ps.push(p);return ps.length>0;}
function finalBusy(ac,eta){const ns=nodes();return ns.some(o=>o!==ac&&(o.leg==="final"||o.leg==="base")&&o.dgo!=null&&o.dgo<eta);}
/* ---------- spawning ---------- */
function mk(i,leg,a,l,hdgW){const n=NAMES[i%NAMES.length];const [x,z]=toW(a,l);const g=gnd(x,z);
  const ac={ai:true,id:i,name:n.full,full:n.full,short:n.short,type:n.type,spdF:(n.f||1)*(0.97+0.06*rnd()),x,z,y:g,hdg:hdgW,pitch:0,bank:0,spd:0,vs:0,leg,active:true,hidden:false,dist:9,a,l,agl:0,
    plan:rnd()<0.62?"tgo":"stop",ev:{},avo:0,avoT:0,circuits:0,tdCount:0,cwA:null,t:0,legs:{},trace:[],go:false};
  return ac;}
function place(ac,leg,a,l,hdgW,spd,agl){const [x,z]=toW(a,l);ac.leg=leg;ac.x=x;ac.z=z;ac.y=gnd(x,z)+(agl||0);ac.hdg=hdgW;ac.spd=spd||0;ac.a=a;ac.l=l;ac.agl=agl||0;ac.vs=0;ac.bank=0;}
const hdgOfDir=d=>Math.atan2(d[0],-d[1]);
T.spawn=function(n,opts){opts=opts||{};st=A().state();if(!st||!st.ap||!st.rw)return [];C=build();T.clear();seed=opts.seed||7;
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
  list.forEach(ac=>sync(ac));return list;};
function len2(f){return C.len*f;}
function holdSpot(ac){let [a,l]=C.hold;const p=playerNode();if(p&&p.wow&&Math.hypot(...[toW(a,l)[0]-p.x,toW(a,l)[1]-p.z])<120)a+=300;
  const to=dirW(0,-Math.sign(l)),h=hdgOfDir(to);place(ac,"hold",a,l,h,0,0);ac.holdT=clk+6+rnd()*12;ac.ev={};}
T.clear=function(){if(st)st.traffic=st.traffic.filter(t=>!t.ai);list=[];Q=[];};
T.stop=function(){T.clear();hideTA();st=null;C=null;};
T.list=()=>list;T.state=()=>({C,Q,stats,clk});T.stats=stats;
T.active=()=>!!(st&&list.length);
function sync(ac){ac.dist=Math.hypot(ac.x-C.e.x,ac.z-C.e.z)/NM;}
/* ---------- the airplane ---------- */
function turnTo(ac,cmd,h){const err=wrap(cmd-ac.hdg),bc=clamp(err*1.5,-BMAX,BMAX),rr=12*D2R;ac.bank+=clamp(bc-ac.bank,-rr*h,rr*h);ac.hdg=wrap(ac.hdg+G*Math.tan(ac.bank)/Math.max(ac.spd,15)*h);}
function setSpeed(ac,tgt,h,acc){ac.spd+=clamp(tgt-ac.spd,-(acc||1.2)*h,(acc||1.2)*h);}
function flyVert(ac,vsT,h){ac.vs+=clamp(vsT-ac.vs,-1.0*h,1.0*h);ac.y+=ac.vs*h;const pt=Math.atan2(ac.vs,Math.max(ac.spd,15))+(ac.flare?0.06:0);ac.pitch+=(pt-ac.pitch)*Math.min(1,2*h);}
function move(ac,h){ac.x+=Math.sin(ac.hdg)*ac.spd*h;ac.z-=Math.cos(ac.hdg)*ac.spd*h;}
function glideAgl(a){return Math.max(0,(C.aTD-a)*Math.tan(3*D2R));}
function toLeg(ac,leg){if(ac.leg===leg)return;ac.leg=leg;ac.legs[leg]=(ac.legs[leg]||0)+1;legEvents(ac,leg);}
function step(ac,h){const [a,l]=toF(ac.x,ac.z),gh=gnd(ac.x,ac.z);ac.a=a;ac.l=l;ac.agl=Math.max(0,ac.y-gh);const leg=ac.leg;ac.t+=h;
  if(leg==="hold"){ac.spd=0;ac.y=gh;return holdLogic(ac);}
  if(leg==="lineup"){const k=clamp((clk-ac.luT)/14,0,1),sm=k*k*(3-2*k);const [x0,z0]=toW(ac.luA[0],ac.luA[1]),[x1,z1]=toW(60,0);
    ac.x=x0+(x1-x0)*sm;ac.z=z0+(z1-z0)*sm;ac.y=gnd(ac.x,ac.z);const hw=hdgOfDir(dirW(1,0)),h0=ac.luH;ac.hdg=wrap(h0+wrap(hw-h0)*clamp((k-0.15)/0.7,0,1));ac.spd=3.5*Math.sin(Math.PI*k)+0.3;
    if(k>=1){ac.leg="roll";ac.mode="to";ac.rollT=0;ac.hdg=hw;ac.spd=0;ac.waitT=clk+3;}return;}
  if(leg==="roll"){const hw=hdgOfDir(dirW(1,0));ac.y=gh;ac.pitch*=0.9;ac.bank=0;
    const cx=lineCmd(ac,...toW(0,0),...dirW(1,0),4);ac.hdg=wrap(ac.hdg+clamp(wrap(cx-ac.hdg),-0.25*h,0.25*h));
    if(ac.mode==="to"){if(clk<ac.waitT){ac.spd=0;return;}setSpeed(ac,32,h,1.6);if(ac.spd>=30.5){ac.leg="upwind";ac.cwA=null;ac.legs.upwind=(ac.legs.upwind||0)+1;ac.vs=0.2;ac.ev={};legEvents(ac,"upwind");}}
    else if(ac.mode==="tg"){ac.rollT+=h;if(ac.rollT<4){setSpeed(ac,24,h,2.2);}else{setSpeed(ac,32,h,1.5);if(ac.spd>=30.5){ac.leg="upwind";ac.cwA=null;ac.legs.upwind=(ac.legs.upwind||0)+1;ac.vs=0.2;ac.ev={};legEvents(ac,"upwind");}}}
    else{setSpeed(ac,0,h,2.0);if(ac.spd<10){ac.hidden=true;ac.leg="taxi";ac.taxiT=clk+40+rnd()*50;ac.circuits++;return;}}
    move(ac,h);return;}
  if(leg==="taxi"){if(clk>=ac.taxiT&&!(C.player&&C.player.wow&&Math.hypot(C.player.x-toW(...C.hold)[0],C.player.z-toW(...C.hold)[1])<120)){ac.hidden=false;ac.plan=rnd()<0.62?"tgo":"stop";holdSpot(ac);}return;}
  /* airborne legs */
  let tv=V[leg]*ac.spdF,hc=ac.hdg,vsT=0,tgtAgl=PAT;
  const sq=ac.seq;if(sq&&sq.gap!=null&&sq.gap<GAPD[leg]){tv=Math.max(VMIN[leg],tv*(1-0.4*clamp((GAPD[leg]-sq.gap)/GAPD[leg],0,1)));}
  if(leg==="upwind"){hc=lineCmd(ac,...toW(0,0),...dirW(1,0));tgtAgl=null;vsT=ac.agl<250?3.4:2.4;
    if(ac.agl>=0.9*(PAT-300*FT)&&a>=C.len+150){if(ac.cwA==null)ac.cwA=a;toLeg(ac,"crosswind");}}
  else if(leg==="crosswind"){const ca=ac.cwA!=null?ac.cwA:a;hc=lineCmd(ac,...toW(ca,0),...dirW(0,1));tgtAgl=PAT;
    vsT=clamp((PAT-ac.agl)*0.25,-1,3.0);if(l>=C.off-rTurn(ac.spd)*0.95)toLeg(ac,"downwind");}
  else if(leg==="entry"){const [jx,jz]=toW(C.Ja,C.off),d=dirW(-1,-1),m=Math.hypot(d[0],d[1]);hc=lineCmd(ac,jx,jz,d[0]/m,d[1]/m);
    const dj=Math.hypot(a-C.Ja,l-C.off);vsT=clamp((PAT-ac.agl)*0.25,-2.5,2.5);
    if(dj<rTurn(ac.spd)*0.45||l<=C.off+80)toLeg(ac,"downwind");}
  else if(leg==="downwind"){hc=lineCmd(ac,...toW(0,C.off),...dirW(-1,0));
    if(a<C.aTD+100){const floor=Math.max(glideAgl(C.aB+rTurn(V.base))+20,150);vsT=ac.agl>floor?-2.5:clamp((floor-ac.agl)*0.25,-1,1);}else vsT=clamp((PAT-ac.agl)*0.3,-2.5,2.5);
    const turnA=C.aB+rTurn(Math.max(ac.spd,V.base))*1.0+(ac.ext?0:0);
    if(a<=turnA&&a>C.aB-1500){const sq2=ac.seq;const tight=sq2&&sq2.gap!=null&&sq2.gap<1500&&sq2.ahead&&sq2.ahead.dgo<=C.finalLen+C.off;
      if(tight&&(clk-(ac.extStart||clk))<150){if(!ac.ext){ac.ext=true;ac.extStart=clk;stats.extends++;extendCall(ac);}}
      else{if(ac.ext){ac.ext=false;turnBaseCall(ac);}toLeg(ac,"base");}}}
  else if(leg==="base"){hc=lineCmd(ac,...toW(C.aB,0),...dirW(0,-1));const floor=glideAgl(C.aB+rTurn(V.final))+12;vsT=ac.agl>floor?-2.5:clamp((floor-ac.agl)*0.25,-1.5,1.5);
    if(l<=rTurn(ac.spd)*1.0)toLeg(ac,"final");}
  else if(leg==="final"){hc=lineCmd(ac,...toW(0,0),...dirW(1,0),6);const gt=glideAgl(a+100),tspd=clamp(31.5+(36-31.5)*clamp((C.aTD-a)/1500,0,1),31.5,36);tv=Math.min(tv,tspd*ac.spdF*0.99+0.5*(1-ac.spdF));tv=Math.max(tv,30);
    if(sq&&sq.gap!=null&&sq.gap<GAPD.final)tv=Math.max(VMIN.final,tv*(1-0.25*clamp((GAPD.final-sq.gap)/GAPD.final,0,1)));
    vsT=-ac.spd*Math.tan(3*D2R)+0.35*(gt-ac.agl);vsT=clamp(vsT,-4,2.2);if(ac.agl<9){vsT=-(0.4+0.22*ac.agl);ac.flare=true;}else ac.flare=false;
    goAroundCheck(ac);}
  /* avoidance: move off the altitude of anything close ahead */
  ac.avoTurn=0;if(leg!=="final"&&avoidance(ac))ac.avoT=clk+8;if(clk<ac.avoT&&leg!=="final"){vsT=ac.avoDir*4.2;ac.avoCnt=(ac.avoCnt||0)+h;}if(ac.avoTurn){hc=ac.hdg+0.5;ac.avoTurnT=clk+4;}else if(clk<(ac.avoTurnT||0)){hc=ac.hdg+0.15;}
  if(ac.go){tv=Math.max(tv,V.upwind);}
  setSpeed(ac,tv,h,1.2);turnTo(ac,hc,h);flyVert(ac,vsT,h);move(ac,h);
  if(ac.y<=gnd(ac.x,ac.z)+0.2&&ac.vs<=0.05){if(leg==="final"||leg==="base"){touchdown(ac);}else ac.y=gnd(ac.x,ac.z)+0.3;}}
function touchdown(ac){ac.y=gnd(ac.x,ac.z);ac.vs=0;ac.pitch=0;ac.bank=0;ac.go=false;ac.legs.rollout=(ac.legs.rollout||0)+1;ac.tdCount++;ac.circuits++;stats.touchdowns++;ac.rollT=0;ac.mode=ac.plan==="stop"?"stop":"tg";ac.leg="roll";ac.ev={};ac.ext=false;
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
function arrivalCall(ac){const tw=towered(),n=rwid(),sd=C.side;const d=Math.hypot(ac.x-st.ap.x,ac.z-st.ap.z)/NM;const b=(Math.atan2(ac.x-st.ap.x,-(ac.z-st.ap.z))*R2D+360)%360;const dir=DIRS[Math.round(b/45)%8];const miles=Math.max(1,Math.round(d));
  if(tw){enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound for landing"+(st.f.atis?", with information "+st.atisLetter:"")+"."},
      {who:"tower",text:()=>ac.short+", "+apName()+" Tower, enter "+sd+" downwind runway "+n+", report midfield.",then:()=>lastOther(ac)},{who:"other",text:()=>"Enter "+sd+" downwind "+n+", "+ac.short+"."}]);}
  else enqueue([{who:"other",text:()=>apName()+" traffic, "+ac.full+", "+miles+" miles "+dir+", "+fmtAlt(ac.y)+", inbound for landing, will enter the 45 for "+sd+" downwind runway "+n+", "+apName()+"."}]);}
function midfieldCall(ac){const tw=towered(),n=rwid(),sd=C.side;
  if(!tw){enqueue([{who:"other",text:()=>callTo(ac,sd+" downwind runway "+n+", "+planWord(ac))}]);return;}
  const grp=[{who:"other",text:()=>apName()+" Tower, "+ac.short+", midfield "+sd+" downwind runway "+n+", "+planWord(ac)+"."},
    {who:"tower",text:()=>{const ah=T.aheadOf(ac),clr=ac.plan==="stop"?"cleared to land":"cleared touch and go";
      const seq=ah.length?"number "+(ah.length+1)+", follow the "+ah[0].type+" on "+ah[0].say+", ":"";
      ac.rb2=(ah.length?"number "+(ah.length+1)+", following the "+ah[0].type+", ":"")+"runway "+n+", "+clr;
      return ac.short+", "+seq+"runway "+n+", "+clr+".";},then:()=>{ac.cleared=true;lastOther(ac);}},
    {who:"other",text:()=>cap(ac.rb2||"")+", "+ac.short+"."}];
  enqueue(grp);}
/* aircraft ahead of an AI in the sequence, nearest first (player included) */
T.aheadOf=function(ac){const out=[];const ns=nodes();ns.forEach(o=>{if(o===ac||o.dgo==null||!inSeq(o.leg))return;if(o.dgo<ac.dgo&&ac.dgo-o.dgo<9000)out.push({type:o.type||"Skyhawk",say:o.leg==="final"?"final":o.leg==="base"?"base":o.leg==="entry"?"the 45 for downwind":"downwind",dgo:o.dgo,player:!!o.player});});
  return out.sort((x,y)=>y.dgo-x.dgo);};
function extendCall(ac){const tw=towered(),n=rwid();
  if(tw)enqueue([{who:"tower",text:()=>ac.short+", extend downwind, I'll call your base.",then:()=>lastOther(ac)},{who:"other",text:()=>"Extend downwind, "+ac.short+"."}]);
  else enqueue([{who:"other",text:()=>callTo(ac,"extending downwind runway "+n)}]);}
function turnBaseCall(ac){if(!towered())return;enqueue([{who:"tower",text:()=>ac.short+", turn base now, runway "+rwid()+", cleared "+(ac.plan==="stop"?"to land":"touch and go")+".",then:()=>lastOther(ac)},{who:"other",text:()=>"Base now, cleared "+(ac.plan==="stop"?"to land":"touch and go")+", "+ac.short+"."}]);}
function goAroundCall(ac){const n=rwid(),sd=C.side;
  if(towered())enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.short+", going around."},{who:"tower",text:()=>ac.short+", roger, fly runway heading, make "+sd+" closed traffic.",then:()=>lastOther(ac)}]);
  else enqueue([{who:"other",text:()=>callTo(ac,"going around runway "+n)}]);}
/* at the hold: ready for departure (towered) or departing (CTAF), only when the runway and the final are clear */
function clearToGo(ac){if(runwayOccupied(ac))return false;if(list.some(o=>o!==ac&&(o.leg==="lineup"||o.leg==="roll")))return false;if(finalBusy(ac,2400))return false;
  const s=st.sim;if(s&&s.wow&&(st.cleared&&(st.cleared.to||st.cleared.luaw))&&Math.hypot(s.pos[0]-st.ap.x,s.pos[2]-st.ap.z)<2500)return false;return true;}
function holdLogic(ac){if(clk<ac.holdT)return;const n=rwid(),sd=C.side;
  if(!ac.ev.ready){if(!clearToGo(ac)){ac.holdT=clk+5;return;}ac.ev.ready=1;
    if(towered()){enqueue([{who:"other",text:()=>apName()+" Tower, "+ac.full+", holding short runway "+n+", ready for departure, "+sd+" closed traffic."},
      {who:"tower",text:()=>{if(clearToGo(ac)){return ac.short+", wind "+(A()._ai.wind())+", runway "+n+", cleared for takeoff, "+sd+" closed traffic.";}ac.ev.ready=0;ac.holdT=clk+14;return ac.short+", hold short runway "+n+", traffic on final.";},then:()=>{if(clearToGo(ac)){ac.clrAt=clk;}lastOther(ac);}},
      {who:"other",text:()=>ac.clrAt?"Cleared for takeoff "+n+", "+sd+" closed traffic, "+ac.short+".":"Hold short "+n+", "+ac.short+"."}]);}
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
function monitor(dt){const p=C.player;if(!p||p.wow||p.agl<8){if(T.ta)hideTA();return;}
  let best=null,bs=1e9;list.forEach(ac=>{if(ac.hidden||ac.leg==="hold"||ac.leg==="lineup"||ac.leg==="taxi"||ac.agl<8)return;const dx=ac.x-p.x,dz=ac.z-p.z,dy=ac.y-p.y,hd=Math.hypot(dx,dz),sl=Math.hypot(hd,dy);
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
/* ---------- the clock ---------- */
T.update=function(dt){const s0=A()&&A().state();if(!s0)return;if(st!==s0){st=s0;}if(!C||!list.length){return;}
  if(C.ap!==st.ap||C.rw.id!==st.rw.id){T.clear();return;}
  const steps=Math.max(1,Math.ceil(dt/0.1)),h=dt/steps;
  for(let k=0;k<steps;k++){clk+=h;
    list.forEach(ac=>{const [a,l]=toF(ac.x,ac.z);ac.a=a;ac.l=l;ac.dgo=(ac.leg==="hold"||ac.leg==="lineup"||ac.leg==="roll"||ac.leg==="taxi")?null:acDgo(ac);});
    const ns=nodes();
    list.forEach(ac=>{ac.seq=null;if(ac.dgo==null)return;let ah=null,gap=null;ns.forEach(o=>{if(o===ac||o.dgo==null||o.dgo>=ac.dgo)return;const g=ac.dgo-o.dgo;if(gap==null||g<gap){gap=g;ah=o;}});if(ah&&gap<4500)ac.seq={gap,ahead:ah};});
    list.forEach(ac=>{if(ac.ev.arrive!=null&&clk>=ac.ev.arrive){ac.ev.arrive=null;arrivalCall(ac);}
      step(ac,h);sync(ac);if(ac.leg==="downwind"&&!ac.ev.mid&&ac.a<C.len*0.6&&ac.a>C.aTD){ac.ev.mid=1;midfieldCall(ac);}
      });
    /* separation between the AI themselves */
    for(let i=0;i<list.length;i++){const p=list[i];if(p.hidden||p.agl<8||p.leg==="hold"||p.leg==="lineup"||p.leg==="roll"||p.leg==="taxi")continue;for(let j=i+1;j<list.length;j++){const q=list[j];if(q.hidden||q.agl<8||q.leg==="hold"||q.leg==="lineup"||q.leg==="roll"||q.leg==="taxi")continue;
      const d=Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y);if(d<stats.minAI)stats.minAI=d;}}
    monitor(h);drain();}
  list.forEach(ac=>{if(ac.trace&&clk-(ac.trT||0)>=2){ac.trT=clk;ac.trace.push([Math.round(clk),Math.round(ac.a),Math.round(ac.l),Math.round(ac.agl/FT),ac.leg]);if(ac.trace.length>600)ac.trace.shift();}});};
})();
