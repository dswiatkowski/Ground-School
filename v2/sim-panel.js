/* Ground School flight simulator: instrument panel, drawn on a 2D canvas each frame.
   Six pack in the standard T, then tachometer, VOR indicator with OBS, flap and trim, levers. */
(function(){
"use strict";
const P={};window.FPANEL=P;
const D2R=Math.PI/180,TAU=Math.PI*2;
let cv,g,W=0,H=0,dpr=1;
P.mount=function(canvas){cv=canvas;g=cv.getContext("2d");};
P.resize=function(w,h){dpr=Math.min(window.devicePixelRatio||1,2);W=w;H=h;cv.width=w*dpr;cv.height=h*dpr;cv.style.width=w+"px";cv.style.height=h+"px";};
let curR=0;
/* instrument case: a square mounting plate with four screws, a machined bezel ring and a dark dial; done() adds the glass */
function face(x,y,r){g.save();g.translate(x,y);curR=r;const q=r*1.2;
  const pl=g.createLinearGradient(0,-q,0,q);pl.addColorStop(0,"#2c3036");pl.addColorStop(1,"#17191d");g.fillStyle=pl;g.beginPath();if(g.roundRect)g.roundRect(-q,-q,q*2,q*2,r*0.16);else g.rect(-q,-q,q*2,q*2);g.fill();
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const cx=sx*q*0.82,cy=sy*q*0.82,sr=r*0.06;const sg=g.createRadialGradient(cx-sr*0.3,cy-sr*0.3,0,cx,cy,sr);sg.addColorStop(0,"#9aa1a8");sg.addColorStop(1,"#3a3f45");g.fillStyle=sg;g.beginPath();g.arc(cx,cy,sr,0,TAU);g.fill();
    g.strokeStyle="#1c1f23";g.lineWidth=Math.max(1,r*0.015);g.beginPath();g.moveTo(cx-sr*0.7,cy+sr*0.2);g.lineTo(cx+sr*0.7,cy-sr*0.2);g.stroke();}
  const bz=g.createLinearGradient(-r,-r,r,r);bz.addColorStop(0,"#5b6168");bz.addColorStop(0.5,"#24282d");bz.addColorStop(1,"#4a5057");g.fillStyle=bz;g.beginPath();g.arc(0,0,r*1.1,0,TAU);g.fill();
  g.fillStyle="#0a0c0f";g.beginPath();g.arc(0,0,r*1.03,0,TAU);g.fill();
  const gr=g.createRadialGradient(0,-r*.3,r*.1,0,0,r);gr.addColorStop(0,"#23272d");gr.addColorStop(1,"#121418");g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();}
function done(){if(curR){const r=curR;const gl=g.createLinearGradient(-r*0.6,-r,r*0.4,r*0.2);gl.addColorStop(0,"rgba(255,255,255,0.10)");gl.addColorStop(0.45,"rgba(255,255,255,0.03)");gl.addColorStop(0.46,"rgba(255,255,255,0)");g.fillStyle=gl;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();
    const ish=g.createRadialGradient(0,0,r*0.82,0,0,r);ish.addColorStop(0,"rgba(0,0,0,0)");ish.addColorStop(1,"rgba(0,0,0,0.45)");g.fillStyle=ish;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();curR=0;}
  g.restore();}
function ticks(r,a0,a1,n,len,w,col){g.strokeStyle=col||"#e8e8e8";g.lineWidth=w;for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;g.beginPath();g.moveTo(Math.sin(a)*r,-Math.cos(a)*r);g.lineTo(Math.sin(a)*(r-len),-Math.cos(a)*(r-len));g.stroke();}}
function arc(r,a0,a1,col,w){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(0,0,r,a0-Math.PI/2,a1-Math.PI/2);g.stroke();}
function needle(a,len,w,col,tail){g.save();g.rotate(a);g.fillStyle=col||"#fff";g.beginPath();g.moveTo(-w,tail||len*0.15);g.lineTo(0,-len);g.lineTo(w,tail||len*0.15);g.closePath();g.fill();g.restore();}
function label(t,x,y,sz,col,font){g.fillStyle=col||"#e8e8e8";g.font=(font||"600 ")+sz+"px 'B612 Mono',ui-monospace,monospace";g.textAlign="center";g.textBaseline="middle";g.fillText(t,x,y);}
function hub(r){g.fillStyle="#333";g.beginPath();g.arc(0,0,r*0.08,0,TAU);g.fill();}

/* airspeed: 0 to 200 knots, the low end compressed as on a real dial */
function asiAng(k){k=Math.max(0,Math.min(200,k));return (k<40?k/40*28:28+(k-40)/160*302)*D2R;}
function asi(x,y,r,s,ac){face(x,y,r);const ias=s.ias;const vfe=ac.vfeFull||ac.vfe;
  arc(r*0.86,asiAng(ac.vs0),asiAng(vfe),"#f2f2f2",r*0.07);arc(r*0.92,asiAng(ac.vs1),asiAng(ac.vno),"#20b04b",r*0.07);arc(r*0.92,asiAng(ac.vno),asiAng(ac.vne),"#f2c21b",r*0.07);
  if(ac.vmc){const m=asiAng(ac.vmc),b=asiAng(ac.vyse);g.lineWidth=r*0.05;g.strokeStyle="#e5302a";g.beginPath();g.moveTo(Math.sin(m)*r*0.98,-Math.cos(m)*r*0.98);g.lineTo(Math.sin(m)*r*0.78,-Math.cos(m)*r*0.78);g.stroke();g.strokeStyle="#2f7be0";g.beginPath();g.moveTo(Math.sin(b)*r*0.98,-Math.cos(b)*r*0.98);g.lineTo(Math.sin(b)*r*0.78,-Math.cos(b)*r*0.78);g.stroke();}
  g.strokeStyle="#e5302a";g.lineWidth=r*0.05;const a=asiAng(ac.vne);g.beginPath();g.moveTo(Math.sin(a)*r*0.98,-Math.cos(a)*r*0.98);g.lineTo(Math.sin(a)*r*0.78,-Math.cos(a)*r*0.78);g.stroke();
  for(let k=40;k<=200;k+=10){const a=asiAng(k);g.strokeStyle="#e8e8e8";g.lineWidth=k%20?1:2;g.beginPath();g.moveTo(Math.sin(a)*r*0.95,-Math.cos(a)*r*0.95);g.lineTo(Math.sin(a)*r*(k%20?0.86:0.8),-Math.cos(a)*r*(k%20?0.86:0.8));g.stroke();
    if(k%20===0&&k<=180)label(k,Math.sin(a)*r*0.64,-Math.cos(a)*r*0.64,r*0.17);}
  label("KNOTS",0,r*0.32,r*0.12,"#aaa");needle(asiAng(ias),r*0.88,r*0.06);hub(r);done();}
function ai(x,y,r,s){face(x,y,r);g.restore();curR=0;g.save();g.translate(x,y);g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
  g.rotate(-s.aiBank*D2R);const py=s.aiPitch*r*0.045;g.fillStyle="#2d7ad1";g.fillRect(-r*2,-r*3+py,r*4,r*3);g.fillStyle="#8a5a2b";g.fillRect(-r*2,py,r*4,r*3);
  g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.moveTo(-r*2,py);g.lineTo(r*2,py);g.stroke();
  g.lineWidth=1.3;for(let p=-20;p<=20;p+=5){if(!p)continue;const yy=py-p*r*0.045,w=p%10?r*0.12:r*0.26;g.beginPath();g.moveTo(-w,yy);g.lineTo(w,yy);g.stroke();if(p%10===0){label(Math.abs(p),w+r*0.12,yy,r*0.11);}}
  /* bank scale */
  g.lineWidth=2;[-60,-45,-30,-20,-10,0,10,20,30,45,60].forEach(b=>{const a=b*D2R,l=b%30===0?r*0.14:r*0.08;g.beginPath();g.moveTo(Math.sin(a)*r*0.92,-Math.cos(a)*r*0.92);g.lineTo(Math.sin(a)*(r*0.92-l),-Math.cos(a)*(r*0.92-l));g.stroke();});
  g.restore();g.save();g.translate(x,y);
  g.strokeStyle="#f5a21b";g.lineWidth=r*0.07;g.beginPath();g.moveTo(-r*0.55,0);g.lineTo(-r*0.18,0);g.lineTo(-r*0.08,r*0.1);g.moveTo(r*0.55,0);g.lineTo(r*0.18,0);g.lineTo(r*0.08,r*0.1);g.stroke();
  g.fillStyle="#f5a21b";g.beginPath();g.arc(0,0,r*0.04,0,TAU);g.fill();g.beginPath();g.moveTo(0,-r*0.9);g.lineTo(-r*0.06,-r*0.76);g.lineTo(r*0.06,-r*0.76);g.fill();
  g.strokeStyle="#0c0f13";g.lineWidth=r*0.06;g.beginPath();g.arc(0,0,r*1.0,0,TAU);g.stroke();curR=r;done();}
function alt(x,y,r,s){face(x,y,r);ticks(r*0.95,0,TAU,50,r*0.07,1);ticks(r*0.95,0,TAU,10,r*0.15,2);
  for(let i=0;i<10;i++){const a=i/10*TAU;label(i,Math.sin(a)*r*0.68,-Math.cos(a)*r*0.68,r*0.2);}
  const a=s.alt;g.fillStyle="#000";g.fillRect(r*0.22,-r*0.11,r*0.58,r*0.22);label(s.baro.toFixed(2),r*0.51,0,r*0.13,"#ddd");
  needle((a/10000)%1*TAU,r*0.88,r*0.025,"#fff",0);needle((a/10000)%1*TAU,r*0.88,r*0.04,"rgba(255,255,255,0)",0);
  needle((a%10000)/10000*TAU,r*0.5,r*0.07);needle((a%1000)/1000*TAU,r*0.85,r*0.05);
  label("ALT",0,r*0.36,r*0.12,"#aaa");hub(r);done();}
function tc(x,y,r,s){face(x,y,r);const rate=Math.max(-6,Math.min(6,s.turnRate));
  g.strokeStyle="#fff";g.lineWidth=2.5;[[-1,0],[1,0]].forEach(()=>{});const std=20*D2R;
  [-std,std].forEach(a=>{g.beginPath();g.moveTo(-Math.cos(a)*r*0.9,Math.sin(a)*r*0.9);g.lineTo(-Math.cos(a)*r*0.72,Math.sin(a)*r*0.72);g.stroke();g.beginPath();g.moveTo(Math.cos(a)*r*0.9,Math.sin(a)*r*0.9);g.lineTo(Math.cos(a)*r*0.72,Math.sin(a)*r*0.72);g.stroke();});
  g.beginPath();g.moveTo(-r*0.9,0);g.lineTo(-r*0.72,0);g.moveTo(r*0.9,0);g.lineTo(r*0.72,0);g.stroke();
  label("L",-r*0.62,r*0.38,r*0.15);label("R",r*0.62,r*0.38,r*0.15);label("2 MIN",0,r*0.62,r*0.1,"#aaa");
  g.save();g.rotate(rate/3*std);g.strokeStyle="#fff";g.lineWidth=r*0.07;g.beginPath();g.moveTo(-r*0.62,0);g.lineTo(r*0.62,0);g.stroke();g.lineWidth=r*0.06;g.beginPath();g.moveTo(0,0);g.lineTo(0,-r*0.18);g.stroke();
  g.beginPath();g.arc(0,0,r*0.1,0,TAU);g.fillStyle="#fff";g.fill();g.restore();
  /* the inclinometer: tube and ball */
  const ty=r*0.4;g.fillStyle="#e9e6c9";g.beginPath();g.ellipse(0,ty,r*0.5,r*0.1,0,0,TAU);g.fill();g.strokeStyle="#222";g.lineWidth=1.5;g.beginPath();g.moveTo(-r*0.1,ty-r*0.1);g.lineTo(-r*0.1,ty+r*0.1);g.moveTo(r*0.1,ty-r*0.1);g.lineTo(r*0.1,ty+r*0.1);g.stroke();
  g.fillStyle="#111";g.beginPath();g.arc(Math.max(-0.4,Math.min(0.4,s.ball*3.2))*r,ty,r*0.085,0,TAU);g.fill();done();}
function hi(x,y,r,s){face(x,y,r);g.save();g.rotate(-s.hiHdg*D2R);for(let d=0;d<360;d+=5){const a=d*D2R,l=d%30===0?r*0.16:d%10===0?r*0.1:r*0.06;g.strokeStyle="#e8e8e8";g.lineWidth=d%10?1:1.8;
    g.beginPath();g.moveTo(Math.sin(a)*r*0.95,-Math.cos(a)*r*0.95);g.lineTo(Math.sin(a)*(r*0.95-l),-Math.cos(a)*(r*0.95-l));g.stroke();
    if(d%30===0){g.save();g.rotate(a);label(({0:"N",90:"E",180:"S",270:"W"})[d]||String(d/10),0,-r*0.64,r*0.17,d%90?"#e8e8e8":"#fff");g.restore();}}g.restore();
  g.fillStyle="#f5a21b";g.beginPath();g.moveTo(0,-r*0.97);g.lineTo(-r*0.06,-r*0.84);g.lineTo(r*0.06,-r*0.84);g.fill();
  g.strokeStyle="#f5a21b";g.lineWidth=r*0.05;g.beginPath();g.moveTo(0,-r*0.42);g.lineTo(0,r*0.4);g.moveTo(-r*0.32,-r*0.05);g.lineTo(r*0.32,-r*0.05);g.moveTo(-r*0.12,r*0.32);g.lineTo(r*0.12,r*0.32);g.stroke();
  done();}
function vsiAng(f){f=Math.max(-2000,Math.min(2000,f));return -Math.PI/2+f/2000*170*D2R;}
function vsi(x,y,r,s){face(x,y,r);for(let f=-2000;f<=2000;f+=500){const a=vsiAng(f)+Math.PI/2;g.strokeStyle="#e8e8e8";g.lineWidth=f%1000?1:2;g.beginPath();g.moveTo(Math.sin(a)*r*0.95,-Math.cos(a)*r*0.95);g.lineTo(Math.sin(a)*r*0.8,-Math.cos(a)*r*0.8);g.stroke();
    if(f%1000===0)label(Math.abs(f/100),Math.sin(a)*r*0.62,-Math.cos(a)*r*0.62,r*0.18);}
  label("UP",r*0.2,-r*0.3,r*0.11,"#aaa");label("DN",r*0.2,r*0.3,r*0.11,"#aaa");label("FPM x100",-r*0.2,0,r*0.09,"#aaa");needle(vsiAng(s.vsi)+Math.PI/2,r*0.88,r*0.06);hub(r);done();}
function tach(x,y,r,s){face(x,y,r);const A=k=>(-135+k/3500*270)*D2R;arc(r*0.9,A(2100),A(2700),"#20b04b",r*0.08);g.strokeStyle="#e5302a";g.lineWidth=r*0.05;const a=A(2700);g.beginPath();g.moveTo(Math.sin(a)*r,-Math.cos(a)*r);g.lineTo(Math.sin(a)*r*0.78,-Math.cos(a)*r*0.78);g.stroke();
  for(let k=0;k<=3500;k+=500){const a=A(k);ticks(r*0.97,a,a,0,r*0.15,2);label(k/100,Math.sin(a)*r*0.62,-Math.cos(a)*r*0.62,r*0.18);}
  label("RPM",0,r*0.35,r*0.12,"#aaa");label(Math.round(s.rpm/10)*10,0,r*0.6,r*0.14,"#fff");needle(A(s.rpm+(s.rough?(Math.random()-0.5)*80:0)),r*0.85,r*0.06);hub(r);done();}
function cdi(x,y,r,s){face(x,y,r);g.save();g.rotate(-s.obs*D2R);for(let d=0;d<360;d+=10){const a=d*D2R;g.strokeStyle="#ddd";g.lineWidth=d%30?1:2;g.beginPath();g.moveTo(Math.sin(a)*r*0.95,-Math.cos(a)*r*0.95);g.lineTo(Math.sin(a)*r*(d%30?0.88:0.82),-Math.cos(a)*r*(d%30?0.88:0.82));g.stroke();
    if(d%30===0){g.save();g.rotate(a);label(({0:"N",90:"E",180:"S",270:"W"})[d]||String(d/10),0,-r*0.7,r*0.14);g.restore();}}g.restore();
  g.fillStyle="#f5a21b";g.beginPath();g.moveTo(0,-r*0.98);g.lineTo(-r*0.07,-r*0.84);g.lineTo(r*0.07,-r*0.84);g.fill();
  g.fillStyle="#fff";for(let i=-5;i<=5;i++){if(!i)continue;g.beginPath();g.arc(i*r*0.11,0,r*0.025,0,TAU);g.fill();}
  g.strokeStyle="#fff";g.lineWidth=1.5;g.beginPath();g.arc(0,0,r*0.06,0,TAU);g.stroke();
  const dx=(s.flag==="OFF"?0:s.dots)*r*0.11;g.strokeStyle="#fff";g.lineWidth=r*0.04;g.beginPath();g.moveTo(dx,-r*0.6);g.lineTo(dx,r*0.6);g.stroke();
  const fl=s.flag;g.fillStyle=fl==="OFF"?"#d23d2c":"#fff";g.fillRect(r*0.3,-r*0.5,r*0.42,r*0.2);label(fl,r*0.51,-r*0.4,r*0.12,fl==="OFF"?"#fff":"#000");
  label("OBS "+String(Math.round(s.obs)%360).padStart(3,"0"),0,r*0.45,r*0.12,"#f5a21b");label(s.nav||"",0,r*0.72,r*0.11,"#aaa");done();}
function bar(x,y,w,h,v,lbl,col,txt){g.fillStyle="#0c0f13";g.fillRect(x,y,w,h);g.fillStyle=col;const fh=h*Math.max(0,Math.min(1,v));g.fillRect(x+2,y+h-fh,w-4,fh);
  label(lbl,x+w/2,y+h+10,10,"#aaa");if(txt)label(txt,x+w/2,y-9,10,"#ddd");}


/* small engine gauge: 240 degree scale, one needle per engine (numbered on twins), colored arcs */
function eg(x,y,r,lbl,min,max,vals,arcs,step,fmt,unit){face(x,y,r);const A=v=>(-120+Math.max(min,Math.min(max*1.04,v))/1*0+(-0)+(Math.max(min,Math.min(max*1.04,v))-min)/(max-min)*240)*D2R;
  (arcs||[]).forEach(([a,b,c])=>arc(r*0.86,A(a),A(b),c,r*0.11));
  for(let v=min;v<=max+1e-6;v+=step){const a=A(v);g.strokeStyle="#e8e8e8";g.lineWidth=1.4;g.beginPath();g.moveTo(Math.sin(a)*r*0.95,-Math.cos(a)*r*0.95);g.lineTo(Math.sin(a)*r*0.78,-Math.cos(a)*r*0.78);g.stroke();
    label(fmt?fmt(v):String(v),Math.sin(a)*r*0.58,-Math.cos(a)*r*0.58,r*0.2);}
  label(lbl,0,r*0.36,r*0.17,"#aaa");if(unit)label(unit,0,r*0.58,r*0.15,"#888");
  vals.forEach((v,i)=>{if(v==null)return;needle(A(v),r*0.84,r*0.07,i?"#9fd3ff":"#fff");if(vals.length>1){const a=A(v);label(String(i+1),Math.sin(a)*r*0.32,-Math.cos(a)*r*0.32,r*0.16,i?"#9fd3ff":"#fff");}});hub(r);done();}
function engCluster(sim,o,x,y,r){const t=sim.ac,E=o.engs||[],k=t.engines[0].kind,s=r*0.5,dx=r*0.58,dy=r*0.58;
  if(k==="tp"){eg(x-dx,y-dy,s,"TORQUE",0,60,E.map(e=>e.torque),[[10,50,"#20b04b"],[50,52,"#f2c21b"]],10,null,"PSI");
    eg(x+dx,y-dy,s,"ITT",200,900,E.map(e=>e.itt),[[400,725,"#20b04b"],[725,740,"#f2c21b"],[740,900,"#e5302a"]],100,v=>v/100,"x100 °C");
    eg(x-dx,y+dy,s,"PROP",0,24,E.map(e=>e.rpm/100),[[16,22,"#20b04b"]],4,null,"x100 RPM");
    eg(x+dx,y+dy,s,"Ng",0,110,E.map(e=>e.ng),[[52,101.5,"#20b04b"]],20,null,"%");}
  else{const e0=t.engines[0];eg(x-dx,y-dy,s,"MAN PRESS",10,35,E.map(e=>e.mp),[[15,e0.ratedMP,"#20b04b"]],5,null,"IN HG");
    eg(x+dx,y-dy,s,"RPM",0,30,E.map(e=>e.rpm/100),[[e0.minGov/100,e0.maxRPM/100,"#20b04b"]],5,null,"x100");
    eg(x-dx,y+dy,s,"CHT",100,500,E.map(e=>e.cht),[[200,460,"#20b04b"],[460,500,"#e5302a"]],100,v=>v/100,"x100 °F");
    eg(x+dx,y+dy,s,"FUEL FLOW",0,t.engines.length>1?24:20,E.map(e=>e.ff),[[0,t.engines.length>1?20:17,"#20b04b"]],4,null,"GPH");}}
function multiLevers(sim,o,lx,by,bh){const t=sim.ac,c=sim.ctl,n=t.engines.length,tp=t.engines[0].kind==="tp",bw=13;let x=lx;
  const grp=(arr,col,lbl,fmtv)=>{arr.forEach((v,i)=>{const sel=c.sel===i;g.fillStyle="#0c0f13";g.fillRect(x,by,bw,bh);g.fillStyle=col;const vv=Math.max(0,v);g.fillRect(x+2,by+bh*(1-vv),bw-4,bh*vv);
      if(tp&&lbl==="PWR"&&v<0){g.fillStyle="#e5302a";g.fillRect(x+2,by+bh,bw-4,Math.min(28,-v*80));}
      if(sel){g.strokeStyle="#f2c21b";g.lineWidth=2;g.strokeRect(x-1,by-1,bw+2,bh+2);}x+=bw+3;});
    label(lbl,x-(bw+3)*arr.length/2-1,by+bh+10,9,"#aaa");if(fmtv)label(fmtv,x-(bw+3)*arr.length/2-1,by-9,9,"#ddd");x+=6;};
  grp(c.thrE,"#d9d9d9",tp?"PWR":"THR",tp&&Math.min(...c.thrE)<0?"BETA":Math.round(c.thr*100)+"%");
  grp(c.propE,"#3a7bd5","PROP",Math.min(...c.propE)<0.04&&n>1?"FEATH":null);
  grp(c.mixE,"#d23d2c",tp?"COND":"MIX",tp?(c.mix<0.05?"CUT":c.mix<0.5?"LOW":"HIGH"):(c.mix>=0.995?"RICH":Math.round(c.mix*100)+"%"));
  /* flaps */const fm=t.flapMax,fd=t.flapDetents;g.fillStyle="#0c0f13";g.fillRect(x,by,20,bh);fd.forEach((d,i)=>label(d,x+30,by+bh*d/fm+4,9,"#aaa"));g.fillStyle="#fff";g.fillRect(x+2,by+bh*(o.flaps/fm)-2,16,4);g.fillStyle="#f5a21b";g.fillRect(x+2,by+bh*(o.flapSet/fm)-1,16,2);label("FLAPS",x+10,by+bh+10,9,"#aaa");x+=42;
  /* trim */g.fillStyle="#0c0f13";g.fillRect(x+3,by,10,bh);g.fillStyle="#fff";g.fillRect(x,by+bh/2-c.trim*bh/2-2,16,4);label("TRIM",x+8,by+bh+10,9,"#aaa");x+=24;
  /* gear */if(t.gear==="retract"){const gp=o.gearPos;g.fillStyle="#0c0f13";g.fillRect(x,by,30,bh*0.55);
    g.fillStyle="#cfd3d8";const ky=c.gearDown?by+bh*0.55-18:by+4;g.beginPath();g.arc(x+15,ky+7,8,0,TAU);g.fill();label(c.gearDown?"DN":"UP",x+15,ky+7,8,"#000");
    const lights=gp>0.99?"#25d65b":gp>0.01?"#e5302a":null;for(let i=0;i<3;i++){g.fillStyle=lights||"#22262b";g.beginPath();g.arc(x+6+i*9,by+bh*0.55+12,3.6,0,TAU);g.fill();}
    label("GEAR",x+15,by+bh*0.55+26,9,"#aaa");if(o.horn&&Math.floor(performance.now()/250)%2){g.fillStyle="#e5302a";g.fillRect(x-4,by+bh*0.55+34,38,14);label("HORN",x+15,by+bh*0.55+41,9,"#fff");}x+=40;}
  if(t.cowl){label("COWL",x+12,by+bh+10,9,"#aaa");g.fillStyle="#0c0f13";g.fillRect(x+4,by+bh*0.6,16,bh*0.4);g.fillStyle="#9aa1a8";g.fillRect(x+6,by+bh-bh*0.4*c.cowl,12,bh*0.4*c.cowl);label(c.cowl>0.75?"OPEN":c.cowl>0.25?"HALF":"CL",x+12,by+bh*0.6-9,8,"#ddd");x+=28;}
  label("FUEL "+sim.fuel.toFixed(0)+" gal  "+sim.gph.toFixed(1)+" gph",lx+80,by+bh+28,10,sim.fuel<15?"#ff9d8f":"#ddd");
  if(n>1)label("Levers: "+(c.sel<0?"both":c.sel===0?"left":"right")+" (T)",lx+80,by+bh+42,9,"#aaa");
  if(sim.ctl.brake>0.05&&o.wow){g.fillStyle="#d23d2c";g.fillRect(lx,by+bh+50,96,14);label("BRAKES",lx+48,by+bh+57,9,"#fff");}}
/* gauge state shared with the 3D cockpit panel (sim-cockpit3d.js) */
P.state=function(sim,ext){const o=sim.out,I=sim.inst;ext=ext||P._ext||{obs:0,vor:{dots:0,flag:"OFF"},navLabel:""};
  return {ias:I.ias,aiPitch:I.ai.p,aiBank:I.ai.b,alt:I.alt,baro:sim.qnh/3386.39,turnRate:o.turnRate,ball:o.ball,hiHdg:I.hdg,vsi:I.vsi,rpm:o.rpm,rough:sim.eng.rough,obs:ext.obs,dots:ext.vor.dots,flag:ext.vor.flag,nav:ext.navLabel,vacFail:!!sim.fail.vacuum};};
/* draw any gauge into another 2D context: P.withCtx(ctx,G=>G.asi(x,y,r,S,ac)) */
P.G={face,done,label,needle,arc,ticks,hub,asi,ai,alt,tc,hi,vsi,tach,cdi,eg};
P.withCtx=function(ctx,fn){const g0=g;g=ctx;try{fn(P.G);}finally{g=g0;}};
P.draw=function(sim,ext){if(!g)return;const o=sim.out,ac=sim.ac||window.FSIM.AC,I=sim.inst;g.setTransform(dpr,0,0,dpr,0,0);
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,"#2b3038");gr.addColorStop(1,"#1d2128");g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle="rgba(255,255,255,.05)";g.fillRect(0,0,W,2);
  const narrow=W<760;const rows=narrow?2:2;
  const r=Math.min(H/(rows*2)*0.86,(W*(narrow?0.62:0.58))/(3*2)*0.88);
  const gx=r*1.15,colW=r*2.3,x0=narrow?gx+6:Math.max(gx+10,W*0.5-colW*2.15),y1=H*0.27,y2=H*0.73;
  const S=P.state(sim,ext);P._ext=ext;
  asi(x0,y1,r,S,ac);ai(x0+colW,y1,r,S);alt(x0+colW*2,y1,r,S);tc(x0,y2,r,S);hi(x0+colW,y2,r,S);vsi(x0+colW*2,y2,r,S);
  const xr=x0+colW*3;if(xr+r<W){if(sim.multi)engCluster(sim,o,xr,y1,r);else tach(xr,y1,r*0.9,S);cdi(xr,y2,r*0.9,S);}
  if(sim.multi){const lx=xr+r*1.25;if(lx+150<W)multiLevers(sim,o,lx,H*0.16,H*0.48);}
  else{const lx=xr+r*1.25;if(lx+170<W||narrow&&lx+150<W){const bw=22,bh=H*0.5,by=H*0.2;
    bar(lx,by,bw,bh,sim.ctl.thr,"THR","#d9d9d9",Math.round(sim.ctl.thr*100)+"%");
    bar(lx+34,by,bw,bh,sim.ctl.mix,"MIX","#d23d2c",sim.ctl.mix>=0.995?"RICH":Math.round(sim.ctl.mix*100)+"%");
    if(o.mixOpt&&sim.ctl.mix<0.99){g.fillStyle="#20b04b";g.fillRect(lx+32,by+bh*(1-o.mixOpt)-1,bw+4,2);}
    /* flaps */g.fillStyle="#0c0f13";g.fillRect(lx+70,by,26,bh);[0,10,20,30].forEach((d,i)=>label(d,lx+108,by+bh*i/3+4,10,"#aaa"));g.fillStyle="#fff";g.fillRect(lx+72,by+bh*(o.flaps/30)-2,22,4);g.fillStyle="#f5a21b";g.fillRect(lx+72,by+bh*(o.flapSet/30)-1,22,2);label("FLAPS",lx+83,by+bh+10,10,"#aaa");
    /* trim */g.fillStyle="#0c0f13";g.fillRect(lx+128,by,14,bh);g.fillStyle="#fff";const tr=sim.ctl.trim;g.fillRect(lx+124,by+bh/2-tr*bh/2-2,22,4);label("TRIM",lx+135,by+bh+10,10,"#aaa");label("UP",lx+135,by-9,9,"#888");
    label("FUEL "+sim.fuel.toFixed(1)+" gal  "+sim.gph.toFixed(1)+" gph",lx+48,by+bh+64,10,sim.fuel<10?"#ff9d8f":"#ddd");
    if(sim.ctl.carbHeat){g.fillStyle="#f2c21b";g.fillRect(lx,by+bh+22,96,16);label("CARB HEAT ON",lx+48,by+bh+30,10,"#000");}
    if(sim.ctl.brake>0.05&&o.wow){g.fillStyle="#d23d2c";g.fillRect(lx,by+bh+40,96,16);label("BRAKES",lx+48,by+bh+48,10,"#fff");}}}
  /* stall warning light */
  if(o.stallWarn){g.fillStyle="#e5302a";g.fillRect(8,6,74,18);label("STALL",45,15,11,"#fff");}
  if(!o.running){g.fillStyle="#f2c21b";g.fillRect(8,28,74,18);label(sim.multi&&sim.engs.length>1?(o.engs.map((e,i)=>e.running?"":i?"R ENG":"L ENG").filter(Boolean).join(" ")||"ENGINE"):"ENGINE",45,37,11,"#000");}
  if(window.FELEC&&FELEC.drawStrip)FELEC.drawStrip(g,sim,W,H);
};
})();
