/* Desktop app: the Claude desktop app can install this artifact as an app with its own window and icon.
   In the app's window this sets the icon, a sensible window size and a menu; elsewhere it offers an install button. */
(function(){
"use strict";
function drawIcon(){const c=document.createElement("canvas");c.width=c.height=256;const g=c.getContext("2d");
  /* rounded tile: night sky to dusk, a mountain ridge, and a high-wing trainer seen from above */
  g.beginPath();if(g.roundRect)g.roundRect(8,8,240,240,52);else g.rect(8,8,240,240);g.closePath();
  const sky=g.createLinearGradient(0,8,0,248);sky.addColorStop(0,"#0f2747");sky.addColorStop(0.62,"#2f5e91");sky.addColorStop(1,"#e9a35b");g.fillStyle=sky;g.fill();
  g.save();g.clip();
  g.fillStyle="#1b2f45";g.beginPath();g.moveTo(8,206);g.lineTo(58,150);g.lineTo(86,176);g.lineTo(128,124);g.lineTo(160,162);g.lineTo(190,138);g.lineTo(248,198);g.lineTo(248,248);g.lineTo(8,248);g.closePath();g.fill();
  g.fillStyle="#f1f4f7";g.beginPath();g.moveTo(128,124);g.lineTo(140,138);g.lineTo(134,136);g.lineTo(128,130);g.lineTo(121,137);g.lineTo(116,138);g.closePath();g.fill();
  /* airplane */
  g.translate(128,112);g.rotate(-0.42);g.fillStyle="#ffffff";
  g.beginPath();if(g.roundRect)g.roundRect(-82,-22,164,26,8);else g.rect(-82,-22,164,26);g.fill();/* wing */
  g.fillStyle="#1f3c6e";g.fillRect(-82,-22,16,26);g.fillRect(66,-22,16,26);g.fillStyle="#ffffff";
  g.beginPath();g.ellipse(0,0,15,58,0,0,Math.PI*2);g.fill();/* fuselage */
  g.beginPath();g.moveTo(-34,56);g.lineTo(34,56);g.lineTo(30,70);g.lineTo(-30,70);g.closePath();g.fill();/* tail */
  g.fillStyle="#1f3c6e";g.beginPath();g.ellipse(0,-14,8,13,0,0,Math.PI*2);g.fill();/* windshield */
  g.fillStyle="#ffffff";g.fillRect(-24,-64,48,4);/* prop */
  g.restore();
  g.strokeStyle="rgba(255,255,255,.18)";g.lineWidth=3;g.beginPath();if(g.roundRect)g.roundRect(9.5,9.5,237,237,51);g.stroke();
  return c.toDataURL("image/png");}
async function start(){if(!window.claude||!claude.use)return;let desktop=null;try{desktop=await claude.use("desktop");}catch(e){return;}
  const btn=document.getElementById("installApp");
  if(desktop&&desktop.window&&desktop.app){/* running as the installed app */
    if(btn)btn.hidden=true;
    desktop.app.dock.setIcon(drawIcon()).catch(()=>{});
    desktop.window.setOptions({width:1440,height:900,minWidth:1024,minHeight:680,backgroundColor:"#f4f1ea"}).catch(()=>{});
    const go=h=>()=>{location.hash=h;};
    desktop.Menu.setApplicationMenu([{role:"editMenu"},{label:"Go",submenu:[
      {label:"Flight plan",accelerator:"CmdOrCtrl+1",click:go("#home")},{label:"Course",accelerator:"CmdOrCtrl+2",click:go("#course")},
      {label:"Re-teach",accelerator:"CmdOrCtrl+3",click:go("#reteach")},{label:"Flight simulator",accelerator:"CmdOrCtrl+4",click:go("#sim")},
      {label:"Practice test",accelerator:"CmdOrCtrl+5",click:go("#exam")},{label:"Instructor",accelerator:"CmdOrCtrl+6",click:go("#instructor")},
      {label:"Figures and visual aids",accelerator:"CmdOrCtrl+7",click:go("#reference")},{label:"Radio Lab",accelerator:"CmdOrCtrl+8",click:go("#radio")}]},
      {label:"View",submenu:[{role:"togglefullscreen"},{role:"zoomIn"},{role:"zoomOut"},{role:"resetZoom"}]},{role:"windowMenu"}]).catch(()=>{});
    return;}
  if(!btn||!desktop||!desktop.install)return;
  let st="unavailable";try{st=await desktop.install.state();}catch(e){}
  if(st!=="available")return;
  btn.hidden=false;
  btn.onclick=async()=>{btn.disabled=true;let r="failed";try{r=await desktop.install.request();}catch(e){}
    if(r==="installed"){btn.textContent="Installed";}else{btn.disabled=false;if(r==="failed")btn.textContent="Install didn't finish. Try again";}};}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
