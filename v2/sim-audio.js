/* Flight simulator sound, all synthesized with Web Audio (no recorded or licensed audio).
   Engines: a piston firing pulse train plus exhaust roar and propeller blade-pass buzz, one voice per engine, panned left and right on twins
   (slightly different RPMs beat against each other, as real unsynchronized props do). Turboprops: turbine whine tracking Ng, a broadband
   roar tracking power, prop blade pass, and extra roar in beta and reverse.
   Also: wind, ground rumble, tire chirp and thump on touchdown, stall horn, gear warning horn, gear pump and down-lock clunk, flap motor,
   radio squelch and hiss, and a muffled cabin filter in the cockpit view. */
(function(){
const FA={};let A=null,M=null,cab=null,outside=null,muted=false,vol=0.55;
let noiseBuf=null;const V={};
function noise(){if(noiseBuf)return noiseBuf;const n=A.sampleRate*2;noiseBuf=A.createBuffer(1,n,A.sampleRate);const d=noiseBuf.getChannelData(0);let b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b=0.97*b+0.03*w;d[i]=w*0.6+b*3;}return noiseBuf;}
function nsrc(){const s=A.createBufferSource();s.buffer=noise();s.loop=true;s.loopStart=Math.random();s.start(0,Math.random()*1.5);return s;}
function gain(v,to){const g=A.createGain();g.gain.value=v||0;if(to)g.connect(to);return g;}
function filt(type,f,q,to){const b=A.createBiquadFilter();b.type=type;b.frequency.value=f;if(q!=null)b.Q.value=q;if(to)b.connect(to);return b;}
function pulseWave(harm){/* a firing pulse: strong low harmonics, falling off */const re=new Float32Array(harm+1),im=new Float32Array(harm+1);for(let k=1;k<=harm;k++){im[k]=(1/Math.pow(k,0.85))*(k%2?1:0.55);}return A.createPeriodicWave(re,im);}
const set=(p,v,tc)=>p.setTargetAtTime(v,A.currentTime,tc||0.06);
function engineVoice(pan){const o={};o.pan=A.createStereoPanner?A.createStereoPanner():gain(1);if(o.pan.pan)o.pan.pan.value=pan;o.pan.connect(cab);o.out=gain(0,o.pan);
  /* piston: firing pulses */o.fire=A.createOscillator();o.fire.setPeriodicWave(pulseWave(24));o.fireG=gain(0,o.out);o.fireLP=filt("lowpass",900,0.7,o.fireG);o.fire.connect(o.fireLP);o.fire.start();
  /* sub harmonic: uneven cylinders give the lumpy idle */o.sub=A.createOscillator();o.sub.type="triangle";o.subG=gain(0,o.out);o.sub.connect(o.subG);o.sub.start();
  /* exhaust roar */o.ex=nsrc();o.exBP=filt("bandpass",180,0.9);o.exG=gain(0,o.out);o.ex.connect(o.exBP);o.exBP.connect(o.exG);
  /* exhaust roughness: the roar is amplitude-modulated at the firing rate */o.am=A.createOscillator();o.am.type="sine";o.amG=gain(0);o.am.connect(o.amG);o.amG.connect(o.exG.gain);o.am.start();
  /* propeller blade pass */o.prop=A.createOscillator();o.prop.type="sawtooth";o.propBP=filt("bandpass",120,2.2);o.propG=gain(0,o.out);o.prop.connect(o.propBP);o.propBP.connect(o.propG);o.prop.start();
  /* turbine whine (turboprops) */o.tw=A.createOscillator();o.tw.type="sine";o.tw2=A.createOscillator();o.tw2.type="sine";o.twG=gain(0,o.out);o.tw.connect(o.twG);o.tw2.connect(o.twG);o.tw.start();o.tw2.start();
  o.tr=nsrc();o.trBP=filt("bandpass",1400,0.6);o.trG=gain(0,o.out);o.tr.connect(o.trBP);o.trBP.connect(o.trG);
  o.jitter=Math.random()*6-3;return o;}
FA.start=function(){if(A)return true;try{A=new (window.AudioContext||window.webkitAudioContext)();}catch(e){A=null;return false;}
  M=gain(muted?0:vol,A.destination);
  const comp=A.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(M);
  /* the cabin: everything outside the airplane passes through this muffling filter in the cockpit view */
  cab=filt("lowpass",2400,0.5,comp);outside=gain(1,comp);
  V.eng=[engineVoice(-0.35),engineVoice(0.35)];
  V.wind=nsrc();V.windBP=filt("bandpass",600,0.5);V.windG=gain(0,cab);V.wind.connect(V.windBP);V.windBP.connect(V.windG);
  V.whis=nsrc();V.whisHP=filt("highpass",3000,0.7);V.whisG=gain(0,cab);V.whis.connect(V.whisHP);V.whisHP.connect(V.whisG);
  V.rum=nsrc();V.rumLP=filt("lowpass",120,1.2);V.rumG=gain(0,comp);V.rum.connect(V.rumLP);V.rumLP.connect(V.rumG);
  V.horn=A.createOscillator();V.horn.type="triangle";V.horn.frequency.value=560;V.hornG=gain(0,comp);V.horn.connect(V.hornG);V.horn.start();
  V.gh=A.createOscillator();V.gh.type="square";V.gh.frequency.value=280;V.ghLP=filt("lowpass",1200,0.7);V.ghG=gain(0,comp);V.gh.connect(V.ghLP);V.ghLP.connect(V.ghG);V.gh.start();
  V.pump=A.createOscillator();V.pump.type="sawtooth";V.pump.frequency.value=190;V.pumpLP=filt("lowpass",700,1);V.pumpG=gain(0,comp);V.pump.connect(V.pumpLP);V.pumpLP.connect(V.pumpG);V.pump.start();
  V.flap=A.createOscillator();V.flap.type="sawtooth";V.flap.frequency.value=330;V.flapLP=filt("bandpass",900,3);V.flapG=gain(0,comp);V.flap.connect(V.flapLP);V.flapLP.connect(V.flapG);V.flap.start();
  V.hum=A.createOscillator();V.hum.type="sine";V.hum.frequency.value=400;V.humG=gain(0,comp);V.hum.connect(V.humG);V.hum.start();
  /* distant jet: turbine hiss and low roar, outside the cabin filter's mid range, loudness set by FJETS.sound */V.jet=nsrc();V.jetBP=filt("bandpass",1500,0.5);V.jetG=gain(0,cab);V.jet.connect(V.jetBP);V.jetBP.connect(V.jetG);V.jet2=nsrc();V.jet2LP=filt("lowpass",260,0.8);V.jet2G=gain(0,cab);V.jet2.connect(V.jet2LP);V.jet2LP.connect(V.jet2G);
  V.radio=nsrc();V.radioBP=filt("bandpass",2200,0.8);V.radioG=gain(0,comp);V.radio.connect(V.radioBP);V.radioBP.connect(V.radioG);
  st={wow:true,gear:null,vs:0,flaps:null,t:0,bump:0};return true;};
let st=null;
function burst(freq,q,dur,peak,type,sweep){if(!A)return;const s=A.createBufferSource();s.buffer=noise();const b=filt(type||"bandpass",freq,q);const g=gain(0);s.connect(b);b.connect(g);g.connect(cab);const t=A.currentTime;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+0.008);g.gain.exponentialRampToValueAtTime(0.0005,t+dur);if(sweep)b.frequency.exponentialRampToValueAtTime(sweep,t+dur);s.start(t,Math.random());s.stop(t+dur+0.05);}
function thump(f,dur,peak){if(!A)return;const o=A.createOscillator();o.type="sine";const g=gain(0,cab);o.connect(g);const t=A.currentTime;o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+dur*0.5);g.gain.setValueAtTime(peak,t);g.gain.exponentialRampToValueAtTime(0.0005,t+dur);o.start(t);o.stop(t+dur+0.05);}
FA.squelch=function(){burst(2400,0.7,0.12,0.18,"bandpass");};
/* distant jet engines: level 0 to 1 from the nearest jet (FJETS.sound); speed raises the hiss a little */
FA.jet=function(level,spd){if(!A||!V.jet)return;const l=Math.max(0,Math.min(1,level));set(V.jetG.gain,l*0.07,0.4);set(V.jet2G.gain,l*0.10,0.4);set(V.jetBP.frequency,1000+Math.min(1,(spd||0)/90)*900,0.5);};
FA.radio=function(on){if(!A)return;set(V.radioG.gain,on?0.035:0,0.03);};
FA.setMuted=function(m){muted=m;if(M)M.gain.value=m?0:vol;};
FA.stop=function(){if(A){try{A.close();}catch(e){}}A=null;st=null;};
FA.active=()=>!!A;
/* test hook: loudness at the master bus */
let an=null;FA._rms=function(){if(!A)return -1;if(!an){an=A.createAnalyser();an.fftSize=2048;M.connect(an);}const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);let s=0;for(const v of b)s+=v*v;return Math.sqrt(s/b.length);};
FA._spec=function(){if(!an)FA._rms();const b=new Float32Array(an.frequencyBinCount);an.getFloatFrequencyData(b);let mx=-1e9,mi=0;for(let i=2;i<b.length;i++)if(b[i]>mx){mx=b[i];mi=i;}return {peakHz:Math.round(mi*A.sampleRate/an.fftSize),db:Math.round(mx)};};
/* per-frame update */
FA.update=function(sim,dt,view,paused){if(!A||!sim||!st)return;const o=sim.out||{},ac=sim.ac||{},inCab=view!=="chase";
  set(cab.frequency,inCab?2200:9000,0.15);
  const quiet=paused?0:1;
  /* engines */const defs=ac.engines||[{kind:"fixed",blades:2,cyl:4}],n=sim.multi?sim.engs.length:1;
  for(let i=0;i<2;i++){const v=V.eng[i];if(i>=n){set(v.out.gain,0);continue;}
    const e=sim.multi?sim.engs[i]:sim.eng,d=defs[i]||defs[0],kind=d.kind||"fixed",rpm=Math.max(0,(e.rpm||0)+(n>1?v.jitter:0)),pw=sim.multi?(e.power||0):(sim.power||0),run=!!e.running;
    const live=rpm>40?1:0;set(v.out.gain,quiet*live*(n>1?0.8:1),0.1);
    if(kind!=="tp"){const cyl=d.cyl||(d.hp&&d.hp>200?6:4),ff=rpm/60*cyl/2,bp=rpm/60*(d.blades||2);
      set(v.fire.frequency,Math.max(8,ff),0.04);set(v.sub.frequency,Math.max(4,ff/cyl*2),0.04);set(v.am.frequency,Math.max(4,ff),0.04);
      const g=run?0.10+0.22*pw:rpm>200?0.05:0;set(v.fireG.gain,g,0.08);set(v.fireLP.frequency,300+rpm*0.32+pw*500,0.1);set(v.subG.gain,run?0.05*(1-pw*0.6):0.02,0.1);
      set(v.exG.gain,run?0.06+0.2*pw:0,0.1);set(v.amG.gain,run?0.05+0.08*pw:0,0.1);set(v.exBP.frequency,140+rpm*0.06,0.1);
      set(v.prop.frequency,Math.max(5,bp),0.04);set(v.propBP.frequency,Math.max(40,bp*2),0.06);set(v.propG.gain,e.feathered?0:Math.min(0.12,(rpm/2700)**2*0.13)*(0.5+pw),0.1);
      set(v.twG.gain,0);set(v.trG.gain,0);}
    else{const ng=e.ng||0,bp=rpm/60*(d.blades||3),rev=sim.ctl&&sim.ctl.thrE&&sim.ctl.thrE[i]<0?-sim.ctl.thrE[i]:0;
      set(v.fireG.gain,0);set(v.subG.gain,0);set(v.exG.gain,0);set(v.amG.gain,0);
      set(v.tw.frequency,Math.max(30,ng*58),0.2);set(v.tw2.frequency,Math.max(30,ng*58*1.51),0.2);set(v.twG.gain,ng>10?0.035+0.03*(ng/100):0,0.2);
      set(v.trG.gain,ng>10?0.05+0.22*pw+0.25*rev:0,0.15);set(v.trBP.frequency,900+ng*12,0.2);
      set(v.prop.frequency,Math.max(5,bp),0.05);set(v.propBP.frequency,Math.max(40,bp*2),0.06);set(v.propG.gain,e.feathered?0:Math.min(0.14,(rpm/2200)**2*0.12)*(0.6+pw+rev*1.5),0.1);}}
  /* wind and airflow */const tas=o.tas||0;set(V.windG.gain,quiet*Math.min(0.32,(tas/140)**2*0.24)*(inCab?1:1.4),0.1);set(V.windBP.frequency,250+tas*5,0.2);
  set(V.whisG.gain,quiet*Math.min(0.06,(tas/160)**2*0.05),0.2);
  /* ground rumble and bumps */const gs=o.gs||0;set(V.rumG.gain,quiet*(o.wow?Math.min(0.5,gs/40*0.5):0),0.05);set(V.rumLP.frequency,70+gs*2.2,0.1);
  st.t+=dt;if(o.wow&&gs>8&&!paused){st.bump-=dt;if(st.bump<0){st.bump=0.25+Math.random()*1.2*40/Math.max(gs,10);thump(55+Math.random()*25,0.12,Math.min(0.25,gs/80));}}
  /* touchdown: chirp and thump scaled by sink rate */
  if(o.wow&&!st.wow&&!paused&&gs>15){const sink=Math.max(0,-st.vs);burst(1500,4,0.22+Math.min(0.25,sink/1500),Math.min(0.5,0.12+sink/900),"bandpass",700);if(sink>200)thump(48,0.3,Math.min(0.7,sink/700));}
  st.wow=!!o.wow;st.vs=o.vs||0;
  /* stall horn (reed horn on the Cessnas; the electric types get a tone too) */set(V.hornG.gain,!paused&&o.stallWarn?0.11:0,0.02);
  /* gear warning horn: warbles */if(o.horn&&!paused){V.gh.frequency.setValueAtTime(Math.floor(st.t*4)%2?250:330,A.currentTime);set(V.ghG.gain,0.07,0.01);}else set(V.ghG.gain,0,0.02);
  /* gear pump while the gear travels, a clunk when it locks */const gp=o.gearPos;if(gp!=null){if(st.gear!=null){const moving=Math.abs(gp-st.gear)>1e-5&&gp>0.002&&gp<0.998;set(V.pumpG.gain,moving&&!paused?0.06:0,0.08);
      if((gp>=0.999&&st.gear<0.999)||(gp<=0.001&&st.gear>0.001)){thump(70,0.25,0.4);burst(400,1,0.12,0.15);}}st.gear=gp;}
  /* flap motor */if(st.flaps!=null){const mv=Math.abs((o.flaps||0)-st.flaps)>1e-4;set(V.flapG.gain,mv&&!paused?0.035:0,0.05);}st.flaps=o.flaps||0;
  /* avionics and gyro hum, faint, only with power on */set(V.humG.gain,inCab&&!paused?0.004:0,0.3);
  if(M)M.gain.value=muted?0:vol;};
window.FAUDIO=FA;
})();
