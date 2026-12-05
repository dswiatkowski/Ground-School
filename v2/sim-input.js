/* Ground School flight simulator: controls.
   Keyboard, any game controller, flight yokes and rudder pedals (they appear to the browser as game controllers;
   bind their axes once in Controls), and touch on an iPad. */
(function(){
"use strict";
const I={};window.FINPUT=I;
const keys=new Set(),edge=new Set();let bindings=null;
try{bindings=JSON.parse(localStorage.getItem("gs-sim-bind")||"null");}catch(e){}
I.bindings=()=>bindings||{};
I.saveBindings=b=>{bindings=b;try{localStorage.setItem("gs-sim-bind",JSON.stringify(b));}catch(e){}};
const k={ail:0,elev:0,rud:0};
I.state={yoke:{x:0,y:0},touch:null,lastPad:null};
/* mouse or finger head-look: drag the view to look around, it stays where you leave it; double-click (or double-tap) recenters */
I.look={held:false};
I.onKey=function(e,down){const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return false;
  const c=e.code;const handled=/^(Arrow|Key|Digit|Space|Equal|Minus|BracketLeft|BracketRight|PageUp|PageDown|Period|Comma|Slash|Escape|Backquote|NumpadAdd|NumpadSubtract)/.test(c);
  if(down){if(!keys.has(c))edge.add(c);keys.add(c);}else keys.delete(c);
  return handled;};
I.pressed=c=>{if(edge.has(c)){edge.delete(c);return true;}return false;};
const dz=(v,d)=>Math.abs(v)<d?0:(v-Math.sign(v)*d)/(1-d);
const expo=(v,e)=>Math.sign(v)*(Math.abs(v)*(1-e)+Math.pow(Math.abs(v),3)*e);
/* learning an axis: find the axis that moved most from where it rested */
let learn=null;
I.learnAxis=function(fn,cb){const pads=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);learn={fn,cb,base:pads.map(p=>({id:p.id,index:p.index,axes:[...p.axes]})),t:performance.now()};};
I.cancelLearn=()=>{learn=null;};
function pollLearn(pads){if(!learn)return;let best=null;
  for(const p of pads){const b=learn.base.find(x=>x.index===p.index);if(!b)continue;p.axes.forEach((v,i)=>{const d=Math.abs(v-(b.axes[i]||0));if(d>0.5&&(!best||d>best.d))best={pad:p.id,index:p.index,axis:i,d,dir:Math.sign(v-(b.axes[i]||0))};});}
  if(best){const fn=learn.fn,b=Object.assign({},bindings||{});b[fn]={pad:best.pad,axis:best.axis,inv:false};const cb=learn.cb;learn=null;I.saveBindings(b);cb&&cb(b[fn]);}
  else if(performance.now()-learn.t>10000){const cb=learn.cb;learn=null;cb&&cb(null);}}
I.padsInfo=function(){return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean).map(p=>({id:p.id,mapping:p.mapping,axes:p.axes.length,buttons:p.buttons.length}));};
const prevBtn={};
function btn(p,i){const b=p.buttons[i];return b&&(b.pressed||b.value>0.5);}
function btnEdge(p,i){const key=p.index+":"+i,now=btn(p,i),was=prevBtn[key];prevBtn[key]=now;return now&&!was;}
/* called every frame; writes into sim.ctl and returns one-shot actions */
I.apply=function(sim,dt,ui){const ctl=sim.ctl,act={};const shift=keys.has("ShiftLeft")||keys.has("ShiftRight");
  const lim=shift?1:0.65,rate=dt*(shift?3.2:2.0),ret=dt*3;
  const drive=(name,neg,pos)=>{const want=(keys.has(pos)?1:0)-(keys.has(neg)?1:0);if(want)k[name]=Math.max(-lim,Math.min(lim,k[name]+want*rate));else k[name]-=Math.sign(k[name])*Math.min(Math.abs(k[name]),ret);};
  drive("ail","ArrowLeft","ArrowRight");drive("elev","ArrowUp","ArrowDown");drive("rud","KeyZ","KeyX");
  let ail=k.ail,elev=k.elev,rud=k.rud,thrAbs=null,brakes=keys.has("Space")?1:0;
  const tr=dt*0.45,up=keys.has("Equal")||keys.has("NumpadAdd")||keys.has("PageUp"),dn=keys.has("Minus")||keys.has("NumpadSubtract")||keys.has("PageDown");
  if(sim.multi){if(up)sim.lever("thr",tr);if(dn)sim.lever("thr",-tr);if(keys.has("Period"))sim.lever("prop",dt*0.35);if(keys.has("Comma"))sim.lever("prop",-dt*0.35);
    if(keys.has("KeyM"))sim.lever("mix",dt*0.12);if(keys.has("KeyN"))sim.lever("mix",-dt*0.12);
    if(I.pressed("KeyG"))act.gear=1;if(I.pressed("KeyK"))act.cowl=1;if(I.pressed("KeyT"))act.sel=1;}
  else{if(up)ctl.thr=Math.min(1,ctl.thr+tr);if(dn)ctl.thr=Math.max(0,ctl.thr-tr);}
  if(keys.has("BracketRight"))ctl.trim=Math.min(1,ctl.trim+dt*0.25);if(keys.has("BracketLeft"))ctl.trim=Math.max(-1,ctl.trim-dt*0.25);
  if(!sim.multi){if(keys.has("KeyM"))ctl.mix=Math.min(1,ctl.mix+dt*0.12);if(keys.has("KeyN"))ctl.mix=Math.max(0,ctl.mix-dt*0.12);}
  if(I.pressed("KeyF"))act.flapDown=1;if(I.pressed("KeyR"))act.flapUp=1;if(I.pressed("KeyH"))act.carb=1;if(I.pressed("KeyC"))act.view=1;if(I.pressed("KeyP")||I.pressed("Escape"))act.pause=1;
  for(let d=1;d<=6;d++)if(I.pressed("Digit"+d))act.radio=d-1;
  if(I.pressed("KeyO"))act.obs=shift?-5:5;if(I.pressed("KeyI"))act.obs=shift?-1:1;if(I.pressed("KeyL"))act.labels=1;if(I.pressed("KeyS"))act.start=1;if(I.pressed("KeyV"))act.nav=1;
  if(keys.has("KeyQ")){I.look.held=false;ui.lookYaw=Math.min(2.6,ui.lookYaw+dt*2.2);}else if(keys.has("KeyE")){I.look.held=false;ui.lookYaw=Math.max(-2.6,ui.lookYaw-dt*2.2);}else if(!I.look.held){ui.lookYaw*=Math.max(0,1-dt*4);ui.lookPitch*=Math.max(0,1-dt*4);}
  /* game controllers, yokes, pedals */
  const pads=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);pollLearn(pads);
  const B=bindings||{};const axisOf=fn=>{const b=B[fn];if(!b)return null;const p=pads.find(x=>x.id===b.pad);if(!p)return null;const v=p.axes[b.axis];return v==null?null:(b.inv?-v:v);};
  const by={ail:axisOf("ail"),elev:axisOf("elev"),rud:axisOf("rud"),thr:axisOf("thr"),bl:axisOf("brakeL"),br:axisOf("brakeR")};
  for(const p of pads){I.state.lastPad=p.id;const std=p.mapping==="standard";
    if(std&&by.ail==null){const x=dz(p.axes[0]||0,0.08),y=dz(p.axes[1]||0,0.08);if(x||y){ail=expo(x,0.35);elev=expo(y,0.35);}}
    if(std&&by.rud==null){const lt=p.buttons[6]?p.buttons[6].value:0,rt=p.buttons[7]?p.buttons[7].value:0;if(lt>0.05||rt>0.05)rud=rt-lt;const rx=dz(p.axes[2]||0,0.12);if(rx)rud=rx;}
    if(std&&by.thr==null){const ry=dz(p.axes[3]||0,0.15);if(ry)ctl.thr=Math.max(0,Math.min(1,ctl.thr-ry*dt*0.6));}
    if(std){if(btnEdge(p,0))act.flapDown=1;if(btnEdge(p,1))act.flapUp=1;if(btn(p,2))brakes=1;if(btnEdge(p,3))act.view=1;if(btn(p,5))ctl.trim=Math.min(1,ctl.trim+dt*0.25);if(btn(p,4))ctl.trim=Math.max(-1,ctl.trim-dt*0.25);
      if(btnEdge(p,9))act.pause=1;if(btnEdge(p,8))act.carb=1;if(btn(p,12))ctl.thr=Math.min(1,ctl.thr+dt*0.45);if(btn(p,13))ctl.thr=Math.max(0,ctl.thr-dt*0.45);
      if(btn(p,14))ui.lookYaw=Math.min(2.6,ui.lookYaw+dt*2.2);if(btn(p,15))ui.lookYaw=Math.max(-2.6,ui.lookYaw-dt*2.2);}}
  if(by.ail!=null)ail=expo(dz(by.ail,0.03),0.15);if(by.elev!=null)elev=expo(dz(by.elev,0.03),0.15);if(by.rud!=null)rud=expo(dz(by.rud,0.04),0.1);
  if(by.thr!=null)ctl.thr=Math.max(0,Math.min(1,(by.thr+1)/2));
  if(by.bl!=null||by.br!=null)brakes=Math.max(brakes,((by.bl||-1)+1)/2,((by.br||-1)+1)/2);
  /* touch: drag the yoke pad */
  const t=I.state.touch;if(t){ail=t.x;elev=t.y;}if(I.state.rudO!=null)rud=I.state.rudO;
  ctl.ail=Math.max(-1,Math.min(1,ail));ctl.elev=Math.max(-1,Math.min(1,elev));ctl.rud=Math.max(-1,Math.min(1,rud));ctl.steer=ctl.rud;ctl.brake=brakes;
  edge.clear();return act;};
})();
