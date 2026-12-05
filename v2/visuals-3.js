/* Unit 2 full-depth diagrams: engine and systems */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const gauge=(x,y,r,frac,label,val,col)=>{const a=rad(-120+240*clamp(frac,0,1));return Ci(x,y,r,PANEL,col||INK,3)+L(x,y,x+(r-8)*Math.sin(a),y-(r-8)*Math.cos(a),col||INK,3)+Ci(x,y,4,INK)+T(x,y+r+16,label,{s:11,w:600})+T(x,y+r+30,val,{s:11,c:col||INK2});};

const IG={off:["OFF","Both magnetos are GROUNDED through the switch, so neither can fire. Note the logic: the switch does not send power to the magnetos, it shorts them out.",[0,0],"0"],
  r:["R","Left magneto grounded. Engine runs on the right magneto and one plug per cylinder. Expect a small RPM drop (the limit is in the POH).",[0,1],"about 1,625"],
  l:["L","Right magneto grounded. Engine runs on the left magneto alone. The drop should be about the same as on R, and the two readings should be close to each other.",[1,0],"about 1,640"],
  both:["BOTH","Both magnetos firing both plugs in every cylinder: complete combustion and full power. This is the position for all normal operation.",[1,1],"1,700"],
  bad:["OFF with a broken ground wire","The switch says OFF but the broken wire cannot ground that magneto. It is LIVE. Turning the propeller by hand can fire the engine. During the runup this fault shows as NO RPM drop on that magneto. On shutdown the engine would keep running with the switch OFF: stop it with the mixture.",[1,0],"switch OFF, magneto live"]};
V.ignition={title:"Ignition switch and magnetos",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"both",opts:Object.keys(IG).map(k=>[k,IG[k][0]])}],
  render:v=>{const g=IG[v.s],on=g[2],mag=(x,i,name)=>Rc(x,40,90,46,on[i]?"var(--ok-soft)":"var(--panel2)",on[i]?OK:INK2,6)+T(x+45,60,name,{s:12,w:600})+T(x+45,76,on[i]?"firing":"grounded",{s:11,c:on[i]?OK:INK2})+L(x+45,86,x+45,128,on[i]?OK:LINE,on[i]?3:1.5)+(on[i]?T(x+45,146,"✹",{s:20,c:BAD}):"");
    let s=mag(120,0,"Left magneto")+mag(290,1,"Right magneto")+Rc(140,128,220,70,PANEL,INK,8)+T(250,186,"cylinder: two spark plugs",{s:11,c:INK2})+T(250,24,"each magneto is turned by the engine and makes its own electricity",{s:11,c:INK2});
    if(v.s==="bad")s+=T(165,112,"✕ broken ground wire",{s:11,c:BAD,w:600,a:"start"});
    return {svg:svg(500,205,s,"Two magnetos feeding two spark plugs"),read:"Switch: "+g[0]+"   RPM in a 1,700 RPM runup: "+g[3]+"\n"+g[1]}; }})};

const CB={ok:["Normal","Air speeds up through the venturi and its pressure drops, which draws fuel from the discharge nozzle. Fuel evaporating and the pressure drop together cool the air by as much as 60 to 70 °F.",0,"steady"],
  ice:["Ice forming","Moisture freezes on the throttle valve and venturi walls and chokes the airflow. Fixed pitch propeller: RPM slowly falls, then the engine runs rough. Constant speed propeller: manifold pressure falls with no change in RPM.",1,"falling"],
  heat:["Carb heat ON, ice present","Hot, unfiltered air from around the exhaust goes to the carburetor. RPM DROPS FURTHER at first (hot air is thin and the mixture goes rich), the engine may run rough as melted ice passes through, then RPM RISES as the ice clears.",.4,"drops, then rises"],
  noice:["Carb heat ON, no ice","RPM drops and STAYS at the lower value. Hot air is less dense, so power falls by up to 15 percent and the mixture is richer. That steady drop is how you confirm there was no ice.",0,"drops and stays"]};
V.carb={title:"Carburetor, ice and carburetor heat",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"ice",opts:Object.keys(CB).map(k=>[k,CB[k][0]])}],
  render:v=>{const c=CB[v.s],hot=v.s==="heat"||v.s==="noice";
    let s=P("M150 20 L150 80 Q175 110 150 140 L150 215","none",INK,3)+P("M250 20 L250 80 Q225 110 250 140 L250 215","none",INK,3)+L(160,170,240,188,INK,5)+Ci(200,179,4,INK)+T(262,184,"throttle valve",{a:"start",s:11})
      +L(176,110,60,110,BL,3)+Rc(30,96,40,40,"var(--blue-soft)",BL,4)+T(50,150,"float bowl",{s:10})+T(262,112,"venturi (narrow throat)",{a:"start",s:11})+T(108,104,"fuel",{s:10,c:BL})
      +A(200,6,200,60,hot?BAD:INK2,3)+T(214,16,hot?"heated air":"air in",{a:"start",s:11,c:hot?BAD:INK2})+A(200,196,200,226,INK2,3)+T(214,224,"to cylinders",{a:"start",s:11,c:INK2});
    if(c[2]>0)s+=P(`M162 150 Q${170+c[2]*20} ${165} 168 192Z`,"var(--blue-soft)",BL,1.5)+P(`M238 160 Q${228-c[2]*18} 178 234 200Z`,"var(--blue-soft)",BL,1.5)+Ci(176,122,5+c[2]*5,"var(--blue-soft)",BL)+Ci(224,122,5+c[2]*5,"var(--blue-soft)",BL)+T(140,172,"ice",{a:"end",s:11,c:BL,w:600});
    s+=gauge(420,110,44,v.s==="ok"?.7:v.s==="ice"?.5:v.s==="heat"?.55:.6,"tachometer",c[3],v.s==="ok"?INK:WARN);
    return {svg:svg(500,236,s,"Float carburetor cross section with tachometer"),read:c[0]+"\n"+c[1]};}})};

V.mixture={title:"Mixture and altitude",draw:h=>mk(h,{controls:[{type:"range",k:"a",label:"Altitude",min:0,max:12000,step:500,val:8000,fmt:x=>" "+x.toLocaleString()+" ft"},{type:"seg",k:"m",val:"rich",opts:[["rich","Mixture full rich"],["lean","Leaned correctly"]]}],
  render:v=>{const air=1-v.a*.00003,fuel=v.m==="rich"?1:air,ratio=fuel/air,st=ratio>1.12?"TOO RICH":ratio<.97?"TOO LEAN":"correct";
    const s=Rc(100,200-air*150,70,air*150,BL)+T(135,218,"air (by weight)",{s:11})+Rc(210,200-fuel*150,70,fuel*150,MG)+T(245,218,"fuel metered",{s:11})+L(80,50,300,50,INK2,1,"4 4")+T(306,54,"sea level amount",{a:"start",s:10,c:INK2})
      +T(400,100,st,{w:700,s:20,c:st==="correct"?OK:BAD})+T(400,124,"fuel is "+Math.round((ratio-1)*100)+"% over",{s:12,c:INK2});
    return {svg:svg(500,226,s,"Bars comparing air and fuel"),read:(ratio>1.12?"The air has thinned by about "+Math.round((1-air)*100)+"% but the carburetor, calibrated for sea level, is still metering nearly the same fuel. Result: rough running, lost power, carbon fouled spark plugs, wasted fuel. Lean the mixture.":v.m==="lean"?"Fuel flow has been reduced to match the thinner air. If you now descend without enriching, the mixture becomes too LEAN: rough running, overheating, possible detonation.":"At low altitude full rich is the correct setting for takeoff and climb in most airplanes.")+"\n(Air density here falls about 3% per 1,000 ft: a rule of thumb for illustration.)"};}})};

V.fuelsys={title:"Fuel systems: gravity feed and pump feed",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"hi",opts:[["hi","High wing: gravity feed"],["lo","Low wing: fuel pumps"]]}],
  render:v=>{const hi=v.t==="hi",box=(x,y,w,t,c)=>Rc(x,y,w,26,c||PANEL,INK,5)+T(x+w/2,y+17,t,{s:11});
    const ty=hi?24:196,tank=(x,t)=>Rc(x,ty,90,30,"var(--blue-soft)",BL,5)+T(x+45,ty+19,t,{s:11});
    const chain=hi?[["selector valve",78],["strainer / sump",122],["carburetor",176]]:[["selector valve",152],["strainer / sump",116],["electric boost pump",80],["engine driven pump",44],["carburetor",8]];
    let s=tank(40,"left tank")+tank(370,"right tank")+T(85,hi?ty-6:ty+44,"vented",{s:10,c:INK2})+P(`M130 ${ty+15} H370 M250 ${ty+15} V${hi?78:178}`,"none",BL,3);
    chain.forEach((c,i)=>{s+=box(185,c[1],130,c[0],c[0]==="carburetor"?"var(--panel2)":c[0].indexOf("boost")>=0?"var(--warn-soft)":c[0].indexOf("engine")>=0?"var(--ok-soft)":PANEL);if(i)s+=L(250,hi?chain[i-1][1]+26:chain[i-1][1],250,hi?c[1]:c[1]+26,BL,3);});
    s+=box(350,hi?150:44,120,"primer (starting)");
    return {svg:svg(500,236,s,"Fuel system schematic"),read:hi?"High wing: the tanks sit above the engine, so gravity delivers the fuel. No pump is needed.\nPath: vented tanks, selector valve (LEFT, RIGHT, BOTH, OFF), strainer with its sump drain, carburetor. The primer squirts fuel straight into the cylinders for starting, and must be locked after use.":"Low wing: the tanks are below the engine, so fuel must be pumped up. The engine driven pump does the work. The electric auxiliary (boost) pump is used for starting and as a backup, typically for takeoff and landing as the POH directs. A fuel pressure gauge shows the pumps are delivering."};}})};

V.csprop={title:"Constant speed propeller: throttle and propeller control",draw:h=>mk(h,{controls:[{type:"range",k:"mp",label:"Throttle (manifold pressure)",min:15,max:29,val:24,unit:' in Hg'},{type:"range",k:"rpm",label:"Propeller control (RPM)",min:1900,max:2700,step:50,val:2400,unit:" RPM"}],
  render:v=>{const bad=v.mp>=26&&v.rpm<=2150,ang=10+(2700-v.rpm)/800*16+(v.mp-15)/14*6;
    const s=gauge(110,90,50,(v.mp-10)/22,"manifold pressure",v.mp+" in",bad?BAD:INK)+gauge(260,90,50,(v.rpm-1500)/1400,"tachometer",v.rpm+"",bad?BAD:INK)
      +`<g transform="translate(410 90) rotate(${-ang})">`+P("M-50 0 C-30 -12 20 -10 50 0 C20 5 -30 6 -50 0Z",BL,INK)+"</g>"+L(360,90,460,90,INK2,1,"3 3")+T(410,150,"blade angle "+Math.round(ang)+"°",{s:11,w:600})+T(410,166,v.rpm>=2500?"low pitch: takeoff and climb":v.rpm<=2200?"high pitch: cruise":"",{s:10,c:INK2});
    return {svg:svg(500,180,s,"Manifold pressure gauge, tachometer and blade angle"),read:(bad?"HIGH manifold pressure with LOW RPM. This combination puts high stress on the engine and can lead to detonation. Stay within the power settings in the POH.\n":"")+"Throttle sets POWER, read on the manifold pressure gauge. The propeller control sets RPM, read on the tachometer. A governor changes blade angle to hold the RPM you chose.\nTo INCREASE power: RPM first, then manifold pressure. To REDUCE power: manifold pressure first, then RPM. That order keeps you away from high manifold pressure at low RPM."};}})};

const AM={norm:["Normal flight",.04,"Needle just on the plus side of zero. The alternator is carrying the electrical load and trickle charging the battery.",OK],
  start:["Just after starting",.55,"A clear plus reading. The battery was drained by the starter and the alternator is recharging it. The needle should settle back toward zero within a few minutes.",OK],
  fail:["Alternator failed",-.7,"A steady MINUS reading: more current is leaving the battery than is being replaced. A full scale minus means the alternator has stopped charging. Everything is running on the battery. Shed every load you do not need and land as soon as practical. The engine keeps running: the magnetos are independent.",BAD],
  reg:["Voltage regulator fault",.95,"A full scale PLUS reading that does not come down: the regulator is letting the alternator overcharge. The battery can overheat and equipment can be damaged. Follow the POH, which normally has you take the alternator offline.",WARN]};
V.ammeter={title:"Reading the ammeter",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"fail",opts:Object.keys(AM).map(k=>[k,AM[k][0]])}],
  render:v=>{const m=AM[v.s],cx=250,cy=150,a=rad(m[1]*55);
    const s=P(`M${cx-120} ${cy-40} A150 150 0 0 1 ${cx+120} ${cy-40}`,"none",INK,3)+T(cx-130,cy-22,"−",{s:22,w:700,c:BAD})+T(cx+130,cy-22,"+",{s:22,w:700,c:OK})+T(cx,cy-104,"0",{s:14,w:600})+L(cx,cy-96,cx,cy-84,INK,2)
      +L(cx,cy,cx+120*Math.sin(a),cy-120*Math.cos(a),m[3],4)+Ci(cx,cy,7,INK)+T(cx-100,cy+24,"discharge",{s:11,c:INK2})+T(cx+100,cy+24,"charge",{s:11,c:INK2})+T(cx,cy+34,"AMPERES",{s:11,w:600});
    return {svg:svg(500,196,s,"Zero center ammeter"),read:m[0]+"\n"+m[2]+"\n(A loadmeter is different: its scale starts at zero and shows how much of the alternator's capacity is in use. A loadmeter reading zero means the alternator is offline.)"};}})};

const OG={norm:["Normal",.5,.5,"Both needles in the green. Oil pressure should come up into the green shortly after start.",INK],
  low:["High temperature, low pressure",.92,.15,"The classic sign of LOW OIL QUANTITY or a failing oil system. There is too little oil to carry the heat away. Reduce power, and land as soon as possible: the engine may not last.",BAD],
  nop:["No oil pressure after start",.2,.02,"If oil pressure does not rise within the time given in your POH (commonly about 30 seconds, longer in very cold weather), SHUT DOWN. Running without oil pressure destroys an engine in moments.",BAD],
  hot:["High temperature in a long climb",.88,.45,"Pressure is normal but the engine is running hot. Too much power for too little cooling airflow. Lower the nose to increase airspeed, enrich the mixture, reduce power, open cowl flaps if fitted. Other causes the handbook lists for high oil temperature: a plugged oil line, a blocked oil cooler, low oil quantity, a faulty gauge.",WARN]};
V.oilgauges={title:"Oil temperature and pressure: what the pair is telling you",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"low",opts:Object.keys(OG).map(k=>[k,OG[k][0]])}],
  render:v=>{const o=OG[v.s],arc=(x)=>P(`M${x-34} 122 A48 48 0 0 1 ${x+34} 122`,"none","none");
    const g2=(x,frac,label)=>{const bad=frac>.85||frac<.2;return Ci(x,100,54,PANEL,bad?o[4]:INK,3)+P(`M${x-27} ${100-38} A46 46 0 0 1 ${x+27} ${100-38}`,"none",OK,7)+P(`M${x+38} ${100-26} A46 46 0 0 1 ${x+45} ${100+8}`,"none",BAD,7)+L(x,100,x+40*Math.sin(rad(-120+240*frac)),100-40*Math.cos(rad(-120+240*frac)),bad?o[4]:INK,3.5)+Ci(x,100,5,INK)+T(x,176,label,{s:12,w:600});};
    return {svg:svg(500,190,g2(160,o[1],"oil temperature")+g2(340,o[2],"oil pressure"),"Oil temperature and oil pressure gauges"),read:o[0]+"\n"+o[3]};}})};
})();
