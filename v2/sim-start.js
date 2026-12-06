/* Ground School flight simulator: cockpit switches and a starter model for the 172.
   sim.sw holds the switch state (master, avionics, lights, magnetos, fuel selector, primer, parking brake).
   Every existing lesson starts with the engine running and everything on, as before. A lesson setup with
   coldStart:true starts the 172 cold and dark: engine off, mixture at idle cutoff, carb heat on, switches off.
   The engine then starts only with the key held at START, bus power, fuel on, mixture rich enough, the throttle
   cracked and (when cold) a prime. Oil pressure and temperature are simulator values, not POH figures.
   If window.FELEC (the electrical system, built on another branch) exists, switch changes are passed to it
   and bus power is read from it; otherwise the master switch alone powers the starter and radios. */
(function(){
"use strict";
const FS=window.FSIM;if(!FS)return;const Sim=FS.Sim;
const SW={};window.FSWITCH=SW;
const MAGS=["OFF","R","L","BOTH","START"],FUEL=["LEFT","BOTH","RIGHT","OFF"];
SW.MAGS=MAGS;SW.FUEL=FUEL;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function hot(){return {master:true,avionics:true,beacon:true,strobe:true,nav:true,land:true,taxi:false,mags:"BOTH",fuel:"BOTH",primes:0,park:false,cleared:false,log:[],crankT:0,startT:null};}
function cold(){return {master:false,avionics:false,beacon:false,strobe:false,nav:false,land:false,taxi:false,mags:"OFF",fuel:"LEFT",primes:0,park:true,cleared:false,log:[],crankT:0,startT:null};}
/* FELEC adapter: call whatever setter the electrical system offers, read its bus power if it has one */
function felec(sim,name,val){const E=window.FELEC;if(!E||!sim)return;try{
  const map={avionics:"avi",land:"landing",beacon:"beacon",strobe:"strobe",nav:"nav",taxi:"taxi"};
  if(name==="master"&&typeof E.master==="function")E.master(sim,!!val);
  else if(map[name]&&typeof E.setSwitch==="function")E.setSwitch(sim,map[name],!!val);}catch(e){console.warn(e);}}
SW.powered=function(sim){const E=window.FELEC;if(E){try{if(typeof E.state==="function"){const st=E.state(sim);if(st&&st.V!=null&&st.busOn!=null)return !!st.busOn&&st.V>20;}if(typeof E.powered==="function")return !!E.powered(sim);if(typeof E.busPowered==="function")return !!E.busPowered(sim);if(E.bus&&E.bus.volts!=null)return E.bus.volts>20;}catch(e){}}
  return !!(sim.sw&&sim.sw.master);};
SW.avionicsOn=function(sim){return SW.powered(sim)&&!!(sim.sw&&sim.sw.avionics);};
SW.running=function(sim){return sim.multi?!!(sim.out&&sim.out.running):!!(sim.eng&&sim.eng.running);};
/* set a switch; logs the first time each state is reached so lessons can grade the order */
SW.set=function(sim,name,val){const s=sim.sw;if(!s)return;if(s[name]===val&&name!=="primes")return;s[name]=val;s.log.push({k:name,v:val,t:sim.t});felec(sim,name,val);
  if(name==="mags"&&val==="START")s.crankT=0;};
SW.get=(sim,name)=>sim.sw?sim.sw[name]:undefined;
SW.cycle=function(sim,name,dir){const list=name==="mags"?MAGS:FUEL,i=list.indexOf(sim.sw[name]);let j=clamp(i+(dir||1),0,list.length-1);
  if(name==="fuel")j=(i+(dir||1)+list.length)%list.length;SW.set(sim,name,list[j]);return list[j];};
SW.prime=function(sim){const s=sim.sw;if(!s)return;s.primes++;s.log.push({k:"primes",v:s.primes,t:sim.t});};

const r0=Sim.prototype.reset;
Sim.prototype.reset=function(o){this.sw=null;r0.call(this,o);const s=this;
  s.sw=hot();s.oilP=0;s.oilT=180;
  if(o&&o.coldStart&&!s.multi){s.sw=cold();const e=s.eng;e.running=false;e.why="shut down";e.rpm=0;s.ctl.thr=0;s.ctl.mix=0;s.ctl.carbHeat=true;
    s.oilT=(o.tempC!=null?o.tempC:15)*1.8+32;s.step(0);}
  else{s.oilP=oilTarget(s);}
  if(window.FELEC)["master","avionics","beacon","strobe","nav","land","taxi","mags","fuel"].forEach(k=>felec(s,k,s.sw[k]));};
function oilTarget(s){if(s.multi&&s.engs){const run=s.engs.filter(e=>e.running);if(!run.length)return 0;if(s.ac.engines[0].kind==="tp"){const ng=Math.max(...run.map(e=>e.ng));return clamp(30+ng*0.9,0,100)*(1+clamp((160-s.oilT)/120,0,0.4));}}
  if(!SW.running(s)&&!s.multi)return 0;const rpm=s.multi?Math.max(...s.engs.filter(e=>e.running).map(e=>e.rpm)):s.eng.rpm;const thick=clamp((160-s.oilT)/120,0,0.4);return clamp((18+rpm*0.026)*(1+thick),0,100);}
const e0=Sim.prototype.engineStep;
Sim.prototype.engineStep=function(dt){e0.call(this,dt);const s=this,w=s.sw;if(!w)return;
  if(w.park)s.ctl.brake=Math.max(s.ctl.brake||0,1);
  if(!s.multi){const e=s.eng;
    if(e.running){if(w.mags==="OFF"){e.running=false;e.why="shut down";}
      else if(w.fuel==="OFF"){w.starve=(w.starve||0)+dt;if(w.starve>12){e.running=false;e.why="fuel selector off";}}else w.starve=0;}
    if(w.mags==="START"){const pw=SW.powered(s);if(pw&&!e.running){w.crankT+=dt;e.rpm+=(260-e.rpm)*Math.min(1,dt*3);w.cranking=true;
        const fuelOk=w.fuel!=="OFF"&&s.fuel>0,mixOk=s.ctl.mix>0.6,thrOk=s.ctl.thr>0.02&&s.ctl.thr<0.6,primed=w.primes>0||s.oilT>100;
        w.why=!fuelOk?"no fuel":!mixOk?"mixture lean or cutoff":!thrOk?(s.ctl.thr<=0.02?"throttle closed":"throttle too far open"):!primed?"not primed":null;
        if(!w.why&&w.crankT>1.2){e.running=true;e.why=null;e.rpm=Math.max(e.rpm,900);w.startT=s.t;w.cranking=false;w.mags="BOTH";w.log.push({k:"mags",v:"BOTH",t:s.t});felec(s,"mags","BOTH");}
        else if(w.crankT>6){w.cranking=false;w.mags="BOTH";w.log.push({k:"mags",v:"BOTH",t:s.t});felec(s,"mags","BOTH");w.failedStarts=(w.failedStarts||0)+1;}}
      else{w.cranking=false;if(e.running){w.mags="BOTH";}}}
    else w.cranking=false;}
  const tgt=oilTarget(s);s.oilP+=(tgt-s.oilP)*Math.min(1,dt/(tgt>s.oilP?4:2));
  const oatF=(s.out&&s.out.oat!=null?s.out.oat:15)*1.8+32,run=SW.running(s);s.oilT+=((run?150+70*(s.power||0.3):oatF)-s.oilT)*dt/240;};
const t0=Sim.prototype.tryRestart;
Sim.prototype.tryRestart=function(){const w=this.sw;if(w&&!this.multi){const e=this.eng;if(e.why==="shut down"||e.why==="fuel selector off"&&w.fuel==="OFF"||w.mags==="OFF"||w.fuel==="OFF")return false;}return t0.call(this);};
})();
