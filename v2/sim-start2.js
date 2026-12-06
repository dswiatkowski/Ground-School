/* Ground School flight simulator: cold-and-dark starts for the 182 family, the Cessna 310 and the Twin Otter.
   Extends FSWITCH (sim-start.js). Loaded after it. Every existing lesson still starts with the engines running;
   a lesson setup with coldStart:true starts the airplane with engines off.
   Piston types (182, R182, T182, 310): bus power, fuel selector on, mixture over 60%, propeller forward, throttle
   cracked (2 to 60%), and when the engine is cold the fuel boost pump on with mixture rich for about 3 s (this is the
   fuel injected prime), then the magneto key to START. The 310 has a key and a boost pump per engine and starts one
   engine at a time (two starters together do not turn over on the battery). The key springs back to BOTH when the engine fires.
   Twin Otter (PT6A turbine start): battery on, boost pump on, ignition on, starter on, Ng rises, and when Ng passes
   about 12 percent the fuel/condition lever goes to LOW IDLE; light-off, ITT peaks, Ng accelerates to the starter cutout
   (about 50 percent) and the engine runs; then the generator goes on. Fuel too early (below about 12 percent Ng), or
   releasing the starter before it is self-sustaining (a hung start), gives an ITT over the start limit and is flagged
   as a hot start (sim.sw.hotStarts, sim.sw.events). Abort by taking the condition lever to CUTOFF.
   ALL NUMBERS (Ng limits, ITT peaks, crank speeds, times) ARE SIMULATOR VALUES, not from a POH. */
(function(){
"use strict";
const SW=window.FSWITCH;if(!SW)return;const FS=window.FSIM,Sim=FS.Sim;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TPK={ngLight:12,ngMinLight:5.5,ngStarterMax:24,ngCut:50,ngSelf:48,ittLimit:850,ittPeakNormal:640,ittPerPctEarly:70,crankRate:1.7,accelStarter:1.6,accelSelf:1.1,hungRate:-0.5};
SW.TP=TPK;SW.FUELE=["OFF","ON","XFEED"];
const say=m=>{try{if(window.FELEC&&FELEC.say)FELEC.say(m);}catch(e){}};
const E=()=>window.FELEC;
/* ---------- state ---------- */
function extra(s,cold,o){const n=s.engs.length,kind=s.ac.engines[0].kind,w=s.sw;
  Object.assign(w,{multi:true,kind,n,twin:n>1,cold:!!cold,altManual:!!(cold&&n>1),
    mE:Array(n).fill(cold?"OFF":"BOTH"),fuelE:Array(n).fill(cold?"OFF":"ON"),boost:Array(n).fill(false),primeT:Array(n).fill(0),crankE:Array(n).fill(0),
    ign:Array(n).fill(false),starter:Array(n).fill(false),why:null,whyE:Array(n).fill(null),hotStarts:0,failedStarts:0,events:[],startsDone:0,
    tp:s.engs.map(e=>({phase:cold?"off":"run",ng:cold?0:e.ng,itt:cold?15:e.itt,lit:!cold,tl:0,fuelAt:null,hot:false,hung:false,maxITT:0,lightNg:null,starts:0,aborts:0,earlyFuel:null}))});
  if(cold){const oat=(o&&o.tempC!=null?o.tempC:15);
    ["master","avionics","beacon","strobe","nav","land","taxi"].forEach(k=>SW.set(s,k,false));
    Object.assign(w,{mags:"OFF",fuel:n>1?"BOTH":"LEFT",park:true,cleared:false,primes:0});
    const c=s.ctl;c.thr=0;c.mix=0;c.carbHeat=false;c.thrE.fill(0);c.mixE.fill(0);const pr=s.ac.engines[0].kind==="cs"?0.3:1;/* piston types start with the prop lever back: pushing it forward is part of the flow */
    c.propE.fill(pr);c.prop=pr;c._m={thr:0,mix:0,prop:pr};c.sel=-1;
    s.engs.forEach(e=>{e.running=false;e.why="shut down";e.rpm=0;e.ng=0;e.itt=oat;e.cht=oat;e.shp=0;e.T=0;e.power=0;e.ff=0;e.feathered=false;});
    s.oilT=oat*1.8+32;s.oilP=0;
    const st=window.FELEC&&FELEC.state(s);if(st){st.altSw=st.altSw.map(()=>false);}
    w.log=[];s.step(0);}}
const r1=Sim.prototype.reset;
Sim.prototype.reset=function(o){this.elec=null;/* FELEC state is per airplane type: drop it before any switch call (FELEC's own reset hook is installed only after its first update) */r1.call(this,o);const s=this;if(!s.multi||!s.engs||!s.sw)return;extra(s,!!(o&&o.coldStart),o);};
/* ---------- switch API for per-engine controls ---------- */
const magOf=(w,i)=>w.n===1?w.mags:w.mE[i],fuelSelOf=(w,i)=>w.n===1?w.fuel:w.fuelE[i];
SW.mag=(sim,i)=>magOf(sim.sw,i||0);
SW.fuelSel=(sim,i)=>fuelSelOf(sim.sw,i||0);
SW.setE=function(sim,name,i,val){const w=sim.sw;if(!w||!w.multi)return;
  if(name==="mags"&&w.n===1){SW.set(sim,"mags",val);return;}
  if(name==="fuelE"&&w.n===1){SW.set(sim,"fuel",val);return;}
  if(name==="alt"){const st=window.FELEC&&FELEC.state(sim);if(st&&i<st.altSw.length){if(st.altSw[i]===!!val)return;st.altSw[i]=!!val;w.log.push({k:"alt"+i,v:!!val,t:sim.t});}return;}
  const arr=w[name];if(!arr||arr[i]===val)return;arr[i]=val;w.log.push({k:name+i,v:val,t:sim.t});
  if(name==="mE"){w.log.push({k:"mags"+i,v:val,t:sim.t});if(val==="START")w.crankE[i]=0;}
  if(name==="starter"&&val){w.tp[i].starterT=0;}};
SW.getE=function(sim,name,i){const w=sim.sw;if(!w)return undefined;if(name==="alt"){const st=window.FELEC&&FELEC.state(sim);return st?!!st.altSw[i]:true;}
  if(name==="mE")return magOf(w,i);if(name==="fuelE")return fuelSelOf(w,i);return w[name]?w[name][i]:undefined;};
SW.cycleE=function(sim,name,i,dir){const w=sim.sw,list=name==="mE"?SW.MAGS:SW.FUELE;const cur=SW.getE(sim,name,i);let k=list.indexOf(cur);
  k=name==="mE"?clamp(k+(dir||1),0,list.length-1):(k+(dir||1)+list.length)%list.length;SW.setE(sim,name==="mE"?"mE":"fuelE",i,list[k]);return list[k];};
SW.toggleE=(sim,name,i)=>SW.setE(sim,name,i,!SW.getE(sim,name,i));
/* a per-engine lever (thr, mix, prop) set to an absolute value, for one engine, the way the T key and lever keys do */
SW.leverE=function(sim,kind,i,v){const c=sim.ctl,arr=c[kind+"E"];if(!arr)return;const was=c.sel;c.sel=i;try{sim.lever(kind,v-arr[i]);}finally{c.sel=was;}};
/* ---------- wrap the set to keep per-engine alternators separate in a cold start ---------- */
const set0=SW.set;
SW.set=function(sim,name,val){const st=window.FELEC&&sim&&sim.multi&&sim.sw&&sim.sw.altManual&&FELEC.state(sim),keep=st?st.altSw.slice():null;
  const r=set0.apply(this,arguments);if(st&&name==="master"&&keep)st.altSw=keep;
  if(name==="mags"&&sim.multi&&sim.sw&&sim.sw.mE&&sim.sw.n===1)sim.sw.mE[0]=val;return r;};
/* ---------- the step ---------- */
const e1=Sim.prototype.engineStep;
Sim.prototype.engineStep=function(dt){e1.call(this,dt);const s=this,w=s.sw;if(!w||!w.multi||!s.engs)return;
  if(w.kind==="cs")csStep(s,w,dt);else tpStep(s,w,dt);};
function csStep(s,w,dt){const n=s.engs.length,pw=SW.powered(s),cold=s.oilT<100,c=s.ctl;let cranking=false;
  const crankers=[];for(let i=0;i<n;i++){const e=s.engs[i];if(!e.running&&magOf(w,i)==="START"&&pw)crankers.push(i);}
  for(let i=0;i<n;i++){const e=s.engs[i],m=magOf(w,i),fs=fuelSelOf(w,i),fuelOn=fs!=="OFF"&&s.fuel>0,d=e.d;
    if(e.running){w.crankE[i]=0;
      if(m==="OFF"){e.running=false;e.why="shut down";w.log.push({k:"stop"+i,v:"mags",t:s.t});}
      else if(fs==="OFF"){w.starve=(w.starve||0)+dt;if(w.starve>12){e.running=false;e.why="fuel selector off";}}else w.starve=0;
      if(m==="START"){if(n===1)w.mags="BOTH";else w.mE[i]="BOTH";w.log.push({k:"mags"+i,v:"BOTH",t:s.t});}
      continue;}
    if(n===1)w.starve=0;
    /* the boost pump primes a cold injected engine: pump on, mixture rich, fuel selector on */
    if(w.boost[i]&&pw&&fuelOn&&c.mixE[i]>0.5)w.primeT[i]+=dt;
    if(m==="START"&&pw){const both=crankers.length>1;w.crankE[i]+=dt;cranking=true;e.rpm+=(200-e.rpm)*Math.min(1,dt*30);
      const thr=c.thrE[i],mix=c.mixE[i];
      const why=both?"two starters together: the battery cannot turn both, start one engine at a time":!fuelOn?"no fuel (selector off)":mix<=0.6?"mixture lean or cutoff":c.propE[i]<0.5?"propeller lever not forward":thr<=0.02?"throttle closed":thr>=0.6?"throttle too far open":cold&&w.primeT[i]<3?"not primed (boost pump on, mixture rich, about 3 s)":null;
      w.whyE[i]=why;if(i===0||n===1)w.why=why;
      if(!why&&w.crankE[i]>1.2){e.running=true;e.why=null;e.rpm=Math.max(e.rpm,(d.idleRPM||700)+200);w.startsDone++;w.startT=s.t;if(n===1)w.mags="BOTH";else w.mE[i]="BOTH";w.log.push({k:"start"+i,v:true,t:s.t},{k:"mags"+i,v:"BOTH",t:s.t});
        if(n===1)w.mE[0]="BOTH";}
      else if(w.crankE[i]>6){if(n===1)w.mags="BOTH";else w.mE[i]="BOTH";w.log.push({k:"mags"+i,v:"BOTH",t:s.t});w.failedStarts++;w.crankE[i]=0;}}
    else w.crankE[i]=0;}
  w.cranking=cranking;if(!cranking)w.why=null;}
const base=ng=>330+2.1*ng;
function tpStep(s,w,dt){const pw=SW.powered(s),c=s.ctl,oat=(s.out&&s.out.oat!=null?s.out.oat:15);let cranking=false;
  for(let i=0;i<w.n;i++){const e=s.engs[i],t=w.tp[i],thr=c.thrE[i],mix=c.mixE[i],fuelOk=mix>=0.1&&w.boost[i]&&pw&&s.fuel>0;
    if(e.running){if(t.phase!=="run"){t.phase="run";}t.ng=e.ng;t.itt=e.itt;t.lit=true;if(w.starter[i]&&e.ng>=TPK.ngCut){w.starter[i]=false;w.log.push({k:"starter"+i,v:false,t:s.t});}continue;}
    if(t.phase==="run"){t.phase="off";t.ng=e.ng;t.itt=e.itt;t.lit=false;t.fuelAt=null;}
    if(!s.wow&&!t.lit&&!w.starter[i]&&!w.cold){t.ng=e.ng;t.itt=e.itt;continue;}/* in flight a stopped engine keeps the core model */
    const so=w.starter[i]&&pw;
    if(so){cranking=true;t.starterT=(t.starterT||0)+dt;}
    if(!t.lit){
      if(so)t.ng+=Math.min(Math.max(0,TPK.ngStarterMax-t.ng),TPK.crankRate*dt);else t.ng-=t.ng*dt/12;
      if(mix<0.05)t.fuelAt=null;else if(fuelOk&&t.fuelAt==null){t.fuelAt=t.ng;if(t.ng<TPK.ngLight)t.earlyFuel=t.ng;}
      if(fuelOk&&w.ign[i]&&t.ng>=TPK.ngMinLight){/* light-off */
        t.lit=true;t.tl=0;t.phase="light";t.lightNg=t.ng;t.hung=false;t.hot=false;t.maxITT=0;
        const eff=Math.min(t.fuelAt!=null?t.fuelAt:t.ng,t.ng);t.peak=Math.min(1150,TPK.ittPeakNormal+TPK.ittPerPctEarly*Math.max(0,TPK.ngLight+1-eff)+300*Math.max(0,thr-0.15));
        w.log.push({k:"lightoff"+i,v:+t.ng.toFixed(1),t:s.t});}
      t.itt+=((t.ng>3?oat+t.ng*0.5:oat)-t.itt)*Math.min(1,dt/8);}
    else{t.tl+=dt;
      if(mix<0.05||!w.boost[i]&&t.ng<TPK.ngSelf||s.fuel<=0){/* flameout or abort: fuel cut */t.lit=false;t.phase="off";t.fuelAt=null;t.aborts++;w.log.push({k:"abort"+i,v:true,t:s.t});}
      else{
        let rate;if(so){rate=TPK.accelStarter;t.hung=false;}else if(t.ng>=TPK.ngSelf)rate=TPK.accelSelf;else{rate=TPK.hungRate;if(!t.hung){t.hung=true;w.log.push({k:"hung"+i,v:true,t:s.t});}}
        t.ng=Math.max(0,t.ng+rate*dt);
        const sp=(t.tl/3)*Math.exp(1-t.tl/3);let tgt=base(t.ng)+sp*Math.max(0,t.peak-base(TPK.ngLight));
        if(t.hung)tgt=Math.max(tgt,880+Math.min(120,t.tl*6));
        t.itt+=(tgt-t.itt)*Math.min(1,dt/0.9);}}
    if(t.lit){t.maxITT=Math.max(t.maxITT,t.itt);
      if(t.itt>TPK.ittLimit&&!t.hot){t.hot=true;w.hotStarts++;const why=t.hung?"released the starter too early (hung start)":t.earlyFuel!=null&&t.fuelAt!=null&&t.fuelAt<TPK.ngLight?"fuel came in at "+Math.round(t.fuelAt)+" percent Ng":"temperature overshoot";
        w.events.push({t:s.t,k:"hot",i,msg:"HOT START, engine "+(i+1)+": ITT over the start limit, "+why+". Abort: condition lever to CUTOFF."});say("HOT START: ITT over limit. Condition lever to CUTOFF.");}
      if(t.ng>=TPK.ngSelf&&!t.hung){/* self-sustaining: hand the engine to the running model */
        e.running=true;e.why=null;t.phase="run";t.starts++;w.startsDone++;w.startT=s.t;w.log.push({k:"start"+i,v:true,t:s.t});
        if(t.ng>=TPK.ngCut-2&&w.starter[i]){w.starter[i]=false;w.log.push({k:"starter"+i,v:false,t:s.t});}}}
    if(!e.running){/* the model owns Ng, ITT and the propeller while the engine is not running */
      e.ng=t.ng;e.itt=t.itt;if(!e.feathered)e.rpm=1100*clamp(t.ng/52,0,1.05);}
    else if(w.starter[i]&&e.ng>=TPK.ngCut){w.starter[i]=false;}}
  w.cranking=cranking;}
/* when the airplane is on the ground and cold, the S-key airstart is refused: use the real start */
const t1=Sim.prototype.tryRestart;
Sim.prototype.tryRestart=function(){const w=this.sw;if(w&&this.multi&&w.multi&&this.engs){
    if(w.cold&&this.wow)return false;
    const blocked=[];this.engs.forEach((e,i)=>{if(!e.running&&e.why!=="engine failure"&&(w.kind==="cs"&&(magOf(w,i)==="OFF"||fuelSelOf(w,i)==="OFF")||e.why==="shut down")){blocked.push([e,e.why]);e.why="engine failure";}});
    const r=t1.call(this);blocked.forEach(([e,why])=>{if(!e.running)e.why=why;});return r;}
  return t1.call(this);};
SW.hotStartInfo=sim=>{const w=sim.sw;return w&&w.tp?{hotStarts:w.hotStarts,events:w.events,tp:w.tp.map(t=>({maxITT:Math.round(t.maxITT),lightNg:t.lightNg,hot:t.hot,hung:t.hung,starts:t.starts,aborts:t.aborts}))}:null;};
})();
