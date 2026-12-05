/* Unit 11 diagrams: the pilot */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;

const HC={hx:["Hypoxic","Not enough oxygen reaches the lungs.","Altitude: lower pressure of the air you breathe. Also a failed oxygen system.",0],
  he:["Hypemic","The blood cannot carry enough oxygen.","Carbon monoxide, anemia, recent blood donation or blood loss.",1],
  st:["Stagnant","Oxygen rich blood is not circulating well.","Positive G, shock, a restricted artery, extreme cold.",2],
  hi:["Histotoxic","The cells cannot use the oxygen they receive.","Alcohol, narcotics and some drugs, poisons.",3]};
V.hypoxiachain={title:"Four links, four types of hypoxia",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"hx",opts:Object.keys(HC).map(k=>[k,HC[k][0]])}],
  render:v=>{const c=HC[v.s],names=["Air","Lungs and blood","Circulation","Cells"],subs=["oxygen in the air","oxygen pickup","pumped to tissues","oxygen used"];
    let s=T(250,22,"Oxygen has to pass four links. A break at any one is hypoxia.",{s:12,c:INK2});
    for(let i=0;i<4;i++){const x=20+i*122,bad=c[3]===i;s+=Rc(x,40,100,64,bad?"var(--bad-soft)":"var(--ok-soft)",bad?BAD:OK,8)+T(x+50,66,names[i],{s:12,w:600,c:bad?BAD:INK})+T(x+50,84,subs[i],{s:10,c:INK2});if(i<3)s+=A(x+102,72,x+120,72,INK2,2);}
    s+=T(250,134,c[0]+": "+c[1],{s:13,w:600,c:BAD})+T(250,156,c[2],{s:11,c:INK2});
    return {svg:svg(500,176,s,"Four links in the oxygen chain"),read:c[0]+" hypoxia. "+c[1]+" Typical causes: "+c[2]+"\nThe fix for the altitude kind is oxygen or descent. For the others, remove the cause, use oxygen if available, and land."};}})};

const AT={a:["\"Don't tell me what to do. Those rules are for beginners.\"","Anti-authority","Follow the rules. They are usually right."],
  i:["\"No time to check the fuel, let's just go.\"","Impulsivity","Not so fast. Think first."],
  v:["\"I have never had a problem, it won't happen to me.\"","Invulnerability","It could happen to me."],
  m:["\"Watch this. I can make that gap in the clouds.\"","Macho","Taking chances is foolish."],
  r:["\"The weather will do what it does. What's the use?\"","Resignation","I'm not helpless. I can make a difference."]};
V.attmatch={title:"Hazardous attitude matcher",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"a",opts:[["a","Statement 1"],["i","Statement 2"],["v","Statement 3"],["m","Statement 4"],["r","Statement 5"]]}],
  render:v=>{const c=AT[v.s];
    let s=T(250,22,"What the pilot says",{s:11,c:INK2})+Rc(20,30,460,44,PANEL,INK2,10)+T(250,58,c[0],{s:12,w:600})
      +A(250,80,250,102,INK2,2)+T(250,120,"The attitude: "+c[1],{s:15,w:700,c:BAD})+T(250,146,"The antidote to say to yourself:",{s:11,c:INK2})+Rc(60,154,380,32,"var(--ok-soft)",OK,8)+T(250,175,c[2],{s:13,w:600,c:OK});
    return {svg:svg(500,200,s,"Hazardous attitude and antidote"),read:c[1]+". Antidote: "+c[2]+"\nStep one is recognizing the thought. Step two is stating the antidote."};}})};

const PV=[["Pilot",["Rested, current, healthy","Tired or a little rusty","Ill, medicated, or no recent night or mountain flying"]],
 ["Aircraft",["Right airplane, all equipment working","Marginal fit for the trip, minor open item","Not capable for the load, runway, altitude or fuel"]],
 ["enVironment",["Clear, light wind, good visibility","Gusty, haze, or terrain with limited outs","Lowering ceilings, thunderstorms, or night over mountains"]],
 ["External pressures",["None","A passenger or schedule is waiting","Must be there tonight, passengers are pushing"]]];
V.pavescore={title:"PAVE: score a sample flight",draw:h=>mk(h,{controls:PV.map((p,i)=>({type:"seg",k:"p"+i,val:0,opts:[[0,p[0]+": low"],[1,p[0]+": medium"],[2,p[0]+": high"]]})),
  render:v=>{const sc=PV.map((p,i)=>v["p"+i]|0),tot=sc.reduce((a,b)=>a+b,0),verdict=tot<=1?["Go, with normal care",OK]:tot<=4?["Mitigate first: wait, change the route, add a CFI or reduce the load",WARN]:["No go as planned: delay, cancel, or drive",BAD];
    let s=T(250,20,"Sample teaching score, not an FAA number: 0 low, 1 medium, 2 high per letter",{s:11,c:INK2});
    PV.forEach((p,i)=>{const y=34+i*34;s+=T(20,y+16,p[0],{a:"start",s:12,w:600})+Rc(150,y,300,22,"var(--panel2)",LINE,5)+Rc(150,y,sc[i]*150,22,sc[i]===0?"var(--ok-soft)":sc[i]===1?"var(--warn-soft)":"var(--bad-soft)",sc[i]===0?OK:sc[i]===1?WARN:BAD,5)+T(300,y+15,p[1][sc[i]].length>46?p[1][sc[i]].slice(0,44)+"...":p[1][sc[i]],{s:10,c:INK2});});
    s+=T(250,190,"Total "+tot+" of 8: "+verdict[0].split(":")[0],{s:13,w:700,c:verdict[1]});
    return {svg:svg(500,206,s,"PAVE risk scoring bars"),read:"Pilot: "+PV[0][1][sc[0]]+"\nAircraft: "+PV[1][1][sc[1]]+"\nEnvironment: "+PV[2][1][sc[2]]+"\nExternal pressures: "+PV[3][1][sc[3]]+"\nResult: "+verdict[0]+". Risks add up. Several medium items together can be as bad as one high item. Pressure from outside is the one that overrides the other three."};}})};

const VS={leans:["The leans","Slow bank entered, then corrected quickly","Feels banked the other way after leveling","Rolls back into the real bank",0],
  spiral:["Graveyard spiral","Long, steady coordinated turn","Feels like straight and level, but speed builds","Pulls back, tightening the spiral",1],
  spin:["Graveyard spin","Recovery from a spin","Feels like spinning the opposite way","Re-enters the original spin",2],
  cor:["Coriolis","Head tilted during a long steady turn","Feels like tumbling in several axes at once","Pushes into a dangerous attitude",3],
  accel:["Somatogravic: speeding up","Rapid acceleration, such as a takeoff","Feels nose up","Pushes nose low into a dive",4],
  decel:["Somatogravic: slowing","Rapid deceleration, power reduced","Feels nose down","Pulls nose up toward a stall",5],
  inv:["Inversion","Abrupt change from climb to level","Feels like tumbling backward","Pushes the nose abruptly down",6],
  elev:["Elevator","Sudden updraft or downdraft","Updraft feels like climbing, downdraft like descending","Pushes down in an updraft, pulls up in a downdraft",7]};
V.vestib={title:"Vestibular illusions: what is real, what you feel, what goes wrong",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"leans",opts:Object.keys(VS).map(k=>[k,VS[k][0]])}],
  render:v=>{const c=VS[v.s];
    let s=T(250,22,c[0],{s:15,w:700})+Rc(20,36,460,38,"var(--ok-soft)",OK,8)+T(30,52,"What is happening",{a:"start",s:10,c:OK,w:600})+T(30,67,c[1],{a:"start",s:12})
      +Rc(20,84,460,38,"var(--warn-soft)",WARN,8)+T(30,100,"What your inner ear tells you",{a:"start",s:10,c:WARN,w:600})+T(30,115,c[2].length>66?c[2].slice(0,64)+"...":c[2],{a:"start",s:12})
      +Rc(20,132,460,38,"var(--bad-soft)",BAD,8)+T(30,148,"The dangerous reaction",{a:"start",s:10,c:BAD,w:600})+T(30,163,c[3].length>66?c[3].slice(0,64)+"...":c[3],{a:"start",s:12})
      +T(250,192,"The cure for all of them: believe the flight instruments.",{s:12,w:600,c:INK2});
    return {svg:svg(500,206,s,"Vestibular illusion cause, sensation and error"),read:c[0]+": "+c[1]+". You feel: "+c[2]+". The error: "+c[3]+"."};}})};
})();
