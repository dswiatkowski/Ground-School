/* Interactive diagrams. Each entry: {title, draw(host)}. All drawings are original. */
(function(){
"use strict";
const V=GS.vis={};let uid=0;
const INK="var(--ink)",INK2="var(--ink2)",BL="var(--blue)",MG="var(--mag)",OK="var(--ok)",BAD="var(--bad)",WARN="var(--warn)",LINE="var(--line)",PANEL="var(--panel)",SKY="var(--sky)",GND="var(--ground)";
const rad=d=>d*Math.PI/180,R=n=>Math.round(n*10)/10,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const svg=(w,h,inner,label)=>`<svg viewBox="0 0 ${w} ${h}" width="${w}" role="img" aria-label="${label||"diagram"}" font-family="IBM Plex Sans,sans-serif" font-size="13">${inner}</svg>`;
const T=(x,y,s,o)=>{o=o||{};return `<text x="${R(x)}" y="${R(y)}" text-anchor="${o.a||"middle"}" style="fill:${o.c||INK};font-weight:${o.w||400};font-size:${o.s||13}px"${o.rot?` transform="rotate(${o.rot} ${R(x)} ${R(y)})"`:""}>${s}</text>`;};
const L=(x1,y1,x2,y2,c,w,dash)=>`<line x1="${R(x1)}" y1="${R(y1)}" x2="${R(x2)}" y2="${R(y2)}" style="stroke:${c||INK};stroke-width:${w||1.5}"${dash?` stroke-dasharray="${dash}"`:""} stroke-linecap="round"/>`;
const A=(x1,y1,x2,y2,c,w)=>{const a=Math.atan2(y2-y1,x2-x1),h=9;return L(x1,y1,x2,y2,c,w||3)+`<polygon points="${R(x2)},${R(y2)} ${R(x2-h*Math.cos(a-.4))},${R(y2-h*Math.sin(a-.4))} ${R(x2-h*Math.cos(a+.4))},${R(y2-h*Math.sin(a+.4))}" style="fill:${c||INK}"/>`;};
const Rc=(x,y,w,h,f,s,rx)=>`<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(h)}" rx="${rx||0}" style="fill:${f||"none"};stroke:${s||"none"};stroke-width:1.5"/>`;
const Ci=(x,y,r,f,s,w)=>`<circle cx="${R(x)}" cy="${R(y)}" r="${r}" style="fill:${f||"none"};stroke:${s||"none"};stroke-width:${w||1.5}"/>`;
const P=(d,f,s,w,dash)=>`<path d="${d}" style="fill:${f||"none"};stroke:${s||"none"};stroke-width:${w||1.5}"${dash?` stroke-dasharray="${dash}"`:""}/>`;
/* build a diagram with controls; spec.render(values) returns {svg, read} */
function mk(host,spec){const v={},pic=document.createElement("div"),ctl=document.createElement("div"),read=document.createElement("div");ctl.className="ctl";read.className="read";
  const upd=()=>{const r=spec.render(v);pic.innerHTML=r.svg;if(r.read){read.textContent=r.read;read.hidden=false;}else read.hidden=true;};
  (spec.controls||[]).forEach(c=>{v[c.k]=c.val;const id="v"+(++uid);
    if(c.type==="seg"){const g=document.createElement("div");g.className="seg";g.setAttribute("role","group");g.setAttribute("aria-label",c.label||"Options");
      c.opts.forEach(o=>{const b=document.createElement("button");b.type="button";b.textContent=o[1];b.setAttribute("aria-pressed",o[0]===c.val);b.onclick=()=>{v[c.k]=o[0];[...g.children].forEach(x=>x.setAttribute("aria-pressed",x===b));upd();};g.append(b);});ctl.append(g);}
    else{const lab=document.createElement("label");lab.htmlFor=id;const inp=document.createElement("input");inp.id=id;inp.type=c.type;inp.min=c.min;inp.max=c.max;inp.step=c.step||1;inp.value=c.val;
      const out=document.createElement("span");out.className="mono";const show=()=>{out.textContent=c.type==="range"?(c.fmt?c.fmt(v[c.k]):v[c.k]+(c.unit||"")):"";};
      inp.oninput=()=>{const n=parseFloat(inp.value);if(!isNaN(n)){v[c.k]=n;show();upd();}};lab.append(c.label+" ",inp,out);show();ctl.append(lab);}});
  host.append(pic,ctl,read);if(!(spec.controls||[]).length)ctl.hidden=true;upd();}
const plane=(x,y,rot)=>`<g transform="translate(${x} ${y}) rotate(${rot||0})"><ellipse rx="52" ry="9" style="fill:${INK}"/><path d="M-50 0 L-66 -22 L-54 -22 L-38 -4Z" style="fill:${INK}"/><rect x="-12" y="-3" width="34" height="6" rx="3" style="fill:${PANEL};stroke:${INK}"/><circle cx="52" cy="0" r="3" style="fill:${INK2}"/></g>`;

V.forces={title:"The four forces",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"cruise",opts:[["cruise","Steady cruise"],["accel","Adding power"],["slow","Reducing power"],["climb","Steady climb"]]}],
  render:v=>{const m={cruise:[70,70,80,80,0,"Steady, unaccelerated flight: lift equals weight and thrust equals drag. Nothing is left over, so nothing changes."],
      accel:[70,70,110,80,0,"Thrust exceeds drag, so the airplane accelerates. As speed builds, drag grows until it equals thrust again at a new, faster speed."],
      slow:[70,70,50,80,0,"Drag exceeds thrust, so the airplane slows. Slower air means less drag, until the two match again."],
      climb:[66,70,100,80,-12,"A steady climb is still balanced. The airplane climbs on excess thrust, not extra lift. Lift is actually a little less than weight because thrust carries part of the load."]}[v.s];
    const rot=m[4],cx=250,cy=120,a=rad(rot);
    return {svg:svg(500,240,Rc(0,0,500,240,SKY)+plane(cx,cy,rot)
      +A(cx,cy-12,cx+m[0]*Math.sin(a),cy-12-m[0]*Math.cos(a),BL)+T(cx+m[0]*Math.sin(a)-30,cy-16-m[0]*Math.cos(a),"LIFT",{c:BL,w:600})
      +A(cx,cy+12,cx,cy+12+m[1],INK)+T(cx,cy+30+m[1],"WEIGHT",{w:600})
      +A(cx+60*Math.cos(a),cy+60*Math.sin(a),cx+(60+m[2])*Math.cos(a),cy+(60+m[2])*Math.sin(a),OK)+T(cx+(74+m[2])*Math.cos(a)+26,cy+(74+m[2])*Math.sin(a)+4,"THRUST",{c:OK,w:600})
      +A(cx-70*Math.cos(a),cy-70*Math.sin(a),cx-(70+m[3])*Math.cos(a),cy-(70+m[3])*Math.sin(a),MG)+T(cx-(84+m[3])*Math.cos(a)-18,cy-(84+m[3])*Math.sin(a)+4,"DRAG",{c:MG,w:600}),"Four forces acting on an airplane"),read:m[5]};}})};

V.aoa={title:"Angle of attack and the stall",draw:h=>mk(h,{controls:[{type:"range",k:"a",label:"Angle of attack",min:0,max:22,val:6,unit:"°"}],
  render:v=>{const a=v.a,stall=a>16,cl=a<=16?a/16:Math.max(.45,1-(a-16)*.09);let curve="M330 190";for(let i=0;i<=22;i++){const c=i<=16?i/16:Math.max(.45,1-(i-16)*.09);curve+=` L${330+i*7} ${190-c*130}`;}
    let flow="";for(let i=0;i<4;i++){const y=70+i*26;flow+=stall&&i<2?P(`M20 ${y} H110 q30 -${26-i*10} 60 -${30-i*8} q20 10 30 -6 q14 -16 26 4 q10 14 24 -4`,"none",BAD,1.5):P(`M20 ${y} H100 q50 ${-(a*1.2)} 100 ${-(a*.8)+ (i-1.5)*4} T290 ${y+a*1.6}`,"none",INK2,1.2);}
    return {svg:svg(500,230,flow+`<g transform="translate(160 118) rotate(${-a})">`+P("M-80 0 C-60 -30 20 -26 85 0 C20 8 -60 10 -80 0Z",stall?BAD:BL,INK)+L(-95,0,100,0,INK,1,"4 4")+"</g>"
      +A(20,205,90,205,INK2,2)+T(56,222,"relative wind",{c:INK2,s:11})
      +L(330,190,490,190,INK,1)+L(330,190,330,40,INK,1)+P(curve,"none",BL,2.5)+L(442,190,442,48,BAD,1,"3 3")+T(442,38,"critical AoA",{c:BAD,s:11})
      +Ci(330+a*7,190-cl*130,6,stall?BAD:OK,PANEL)+T(410,208,"angle of attack",{s:11,c:INK2})+T(318,110,"lift",{s:11,c:INK2,rot:-90}),"Airfoil and lift curve"),
      read:stall?"STALLED at "+a+"°. Past the critical angle the airflow separates from the top of the wing and lift drops. This happens at the same angle at any airspeed, weight or attitude. Recovery: reduce angle of attack.":"Angle of attack "+a+"°: lift keeps rising as the angle increases, right up to the critical angle (about 16° on this wing)."};}})};

V.loadfactor={title:"Bank angle, load factor and stall speed",draw:h=>mk(h,{controls:[{type:"range",k:"b",label:"Bank angle",min:0,max:75,step:5,val:30,unit:"°"}],
  render:v=>{const b=v.b,n=1/Math.cos(rad(b)),k=Math.sqrt(n),len=Math.min(165,70*n),cx=250,cy=175;
    return {svg:svg(500,250,`<g transform="translate(${cx} ${cy}) rotate(${-b})">`+L(-90,0,90,0,INK,6)+Ci(0,0,12,INK)+L(0,-12,0,-30,INK,4)+"</g>"
      +A(cx,cy,cx-len*Math.sin(rad(b)),cy-len*Math.cos(rad(b)),BL)+T(cx-len*Math.sin(rad(b))-28,cy-len*Math.cos(rad(b))+2,"total lift",{c:BL,w:600})
      +L(cx,cy,cx,cy-70,OK,2,"5 4")+T(cx+52,cy-64,"vertical part",{c:OK,s:11})+T(cx+52,cy-50,"= weight",{c:OK,s:11})
      +A(cx,cy,cx,cy+60,INK)+T(cx,cy+74,"weight",{w:600}),"Airplane banked, seen from behind"),
      read:"Bank "+b+"°  |  load factor "+n.toFixed(2)+" G  |  stall speed up "+Math.round((k-1)*100)+"%\nIn a level turn the wing must make "+n.toFixed(2)+" times the airplane's weight in lift. Stall speed rises with the square root of load factor. At 60° the load factor is 2 G and stall speed is about 41% higher."};}})};

const SPACE={A:["Class A","18,000 ft MSL up to and including FL600. IFR only: instrument rating, IFR flight plan and clearance. Altimeter set to 29.92.","No VFR flight."],
  B:["Class B","Around the busiest airports, shaped like an upside down wedding cake, usually to 10,000 MSL. Needs an ATC clearance ('cleared into the Class Bravo'), two way radio, Mode C transponder and ADS-B Out. Private certificate, or a student pilot with the specific endorsement.","VFR: 3 SM, clear of clouds."],
  C:["Class C","Usually a 5 NM core from the surface and a 10 NM shelf from 1,200 AGL, both to 4,000 AGL. Establish two way radio contact before entering (ATC must say your callsign). Mode C transponder and ADS-B Out.","VFR: 3 SM, and 500 below, 1,000 above, 2,000 horizontal from clouds."],
  D:["Class D","Around a towered airport, normally surface to 2,500 AGL. Establish two way radio contact before entering. No transponder required by Class D itself.","VFR: 3 SM, and 500 below, 1,000 above, 2,000 horizontal."],
  E:["Class E","Controlled airspace that is not A, B, C or D. Starts at the surface, 700 AGL or 1,200 AGL depending on the chart, and runs up to 17,999 MSL. No entry requirement for VFR.","Below 10,000 MSL: 3 SM, 500 below, 1,000 above, 2,000 horizontal. At and above 10,000 MSL: 5 SM, 1,000 below, 1,000 above, 1 SM horizontal."],
  G:["Class G","Uncontrolled airspace, from the surface up to the floor of Class E. ATC has no authority here.","At or below 1,200 AGL by day: 1 SM, clear of clouds. At night: 3 SM, 500 below, 1,000 above, 2,000 horizontal. Above 1,200 AGL but below 10,000 MSL by day: 1 SM with 500/1,000/2,000."]};
V.airspace={title:"Airspace classes and VFR weather minimums",draw:h=>mk(h,{controls:[{type:"seg",k:"c",val:"C",label:"Airspace class",opts:Object.keys(SPACE).map(k=>[k,k])}],
  render:v=>{const on=(c,f)=>v.c===c?f:"none",sw=c=>v.c===c?3.5:1.5;
    return {svg:svg(560,270,Rc(0,0,560,270,SKY)+Rc(0,238,560,32,GND)
      +Rc(0,10,560,32,on("A",BL),INK)+T(280,31,"CLASS A   18,000 MSL to FL600",{w:600,c:v.c==="A"?"#fff":INK})
      +Rc(0,42,560,196,on("E",MG),"none")+T(505,62,"E",{w:700,s:18,c:v.c==="E"?"#fff":MG})
      +P("M60 238 V180 H40 V130 H20 V60 H180 V130 H160 V180 H140 V238Z",on("B",BL),BL,sw("B"))+T(100,82,"B",{w:700,s:18,c:v.c==="B"?"#fff":BL})
      +P("M250 238 V190 H225 V120 H335 V190 H310 V238Z",on("C",MG),MG,sw("C"))+T(280,142,"C",{w:700,s:18,c:v.c==="C"?"#fff":MG})
      +P("M400 238 V170 H450 V238Z",on("D",BL),BL,sw("D"),v.c==="D"?"":"6 4")+T(425,192,"D",{w:700,s:18,c:v.c==="D"?"#fff":BL})
      +Rc(180,214,45,24,on("G",OK),OK)+Rc(335,214,65,24,on("G",OK),OK)+Rc(450,214,110,24,on("G",OK),OK)+T(505,231,"G",{w:700,s:15,c:v.c==="G"?"#fff":OK})
      +L(450,214,560,214,MG,1,"3 3")+T(506,208,"E floor 700 or 1,200 AGL",{s:10,c:INK2})+T(100,256,"busiest airports",{s:10})+T(280,256,"radar approach, tower",{s:10})+T(425,256,"tower",{s:10}),"Cross section of airspace classes"),
      read:SPACE[v.c][0]+"\n"+SPACE[v.c][1]+"\n"+SPACE[v.c][2]};}})};

V.pattern={title:"The traffic pattern",draw:h=>mk(h,{controls:[{type:"seg",k:"d",val:"L",opts:[["L","Left traffic (standard)"],["R","Right traffic"]]}],
  render:v=>{const m=v.d==="L"?1:-1,cx=250,y1=70,y2=210,rx=cx+m*-0,dx=cx-m*130;
    return {svg:svg(500,280,Rc(cx-10,y1,20,140,INK2)+T(cx,y2-8,"36",{c:"#fff",s:11,w:600})+T(cx,y1+16,"18",{c:"#fff",s:11,w:600,rot:180})
      +A(cx,y1,cx,30,BL,2.5)+T(cx+m*44,40,"departure leg",{s:11})
      +A(cx,30,dx,30,BL,2.5)+T((cx+dx)/2,22,"crosswind",{s:11})
      +A(dx,30,dx,250,BL,2.5)+T(dx-m*40,140,"downwind",{s:11})
      +A(dx,250,cx,250,BL,2.5)+T((cx+dx)/2,268,"base",{s:11})
      +A(cx,250,cx,y2+4,BL,2.5)+T(cx+m*26,238,"final",{s:11})
      +A(dx-m*80,60,dx-m*4,128,MG,2.5)+T(dx-m*70,48,"45° entry",{c:MG,s:11,w:600})
      +A(cx+m*120,120,cx+m*120,170,INK2,2)+T(cx+m*120,112,"wind",{c:INK2,s:11}),"Rectangular traffic pattern around a runway"),
      read:(v.d==="L"?"Standard pattern: all turns to the left unless the chart, Chart Supplement or airport markings say otherwise.":"Right traffic is shown as 'RP' on the sectional and by the traffic pattern indicators around the segmented circle.")+"\nEnter on a 45° to the midpoint of downwind at pattern altitude. You land into the wind, so downwind is flown with the wind behind you."};}})};

const RWY={thr:["Threshold","The row of white stripes marks the start of the runway available for landing."],disp:["Displaced threshold","White arrows lead to a threshold bar set in from the pavement end. You may taxi, take off and roll out on the arrow section, but you may not touch down there."],
  chev:["Blast pad or stopway","Yellow chevrons. Not usable for taxi, takeoff or landing. A stopway only supports an airplane during an aborted takeoff."],aim:["Aiming point","Two wide white blocks about 1,000 ft from the threshold. A visual aiming point for the approach."],
  hold:["Runway holding position","Four yellow lines across the taxiway: two solid, two dashed. Stop on the solid side unless cleared. Crossing from the dashed side (leaving the runway) needs no clearance, and you are not clear of the runway until the whole airplane is past the lines."]};
V.runway={title:"Runway markings",draw:h=>mk(h,{controls:[{type:"seg",k:"m",val:"disp",opts:Object.keys(RWY).map(k=>[k,RWY[k][0]])}],
  render:v=>{const hi=k=>v.m===k?MG:"none";let s=Rc(60,70,470,90,"#3d4654")+Rc(20,70,40,90,"#565f6c");
    for(let i=0;i<3;i++)s+=P(`M${26+i*11} 80 l10 35 l-10 35`,"none","#e3b93c",3);
    for(let i=0;i<3;i++)s+=L(70+i*34,115,92+i*34,115,"#fff",3)+P(`M${92+i*34} 108 l10 7 l-10 7Z`,"#fff");
    s+=Rc(172,74,6,82,"#fff");for(let i=0;i<8;i++)s+=Rc(186,76+i*10.2,34,5,"#fff");
    s+=T(246,122,"27",{c:"#fff",s:22,w:700,rot:90});for(let i=0;i<5;i++)s+=Rc(280+i*50,113,26,4,"#fff");
    s+=Rc(360,82,44,14,"#fff")+Rc(360,134,44,14,"#fff");
    s+=Rc(430,160,40,70,"#565f6c")+L(432,176,468,176,"#e3b93c",2.5,"6 4")+L(432,182,468,182,"#e3b93c",2.5,"6 4")+L(432,188,468,188,"#e3b93c",2.5)+L(432,194,468,194,"#e3b93c",2.5)+T(495,214,"taxiway",{s:11,a:"start"})+T(476,180,"hold here",{s:10,a:"start",c:INK2});
    s+=Rc(18,66,44,98,"none",hi("chev"),4)+Rc(62,66,116,98,"none",hi("disp"),4)+Rc(182,66,42,98,"none",hi("thr"),4)+Rc(354,66,56,98,"none",hi("aim"),4)+Rc(426,168,48,32,"none",hi("hold"),4);
    s+=A(20,40,90,40,INK2,2)+T(130,44,"landing direction",{s:11,c:INK2});
    return {svg:svg(560,240,s,"Runway seen from above with markings"),read:RWY[v.m][0]+": "+RWY[v.m][1]};}})};

V.papi={title:"PAPI and VASI glidepath lights",draw:h=>mk(h,{controls:[{type:"range",k:"p",label:"Your approach path",min:0,max:4,val:2,fmt:x=>["  well below","  slightly low","  on path","  slightly high","  too high"][x]}],
  render:v=>{const w=v.p,RED="#d43b30",WH="#f4f4ee";let s=Rc(0,0,500,170,"#1c2533")+T(120,24,"PAPI (one row of four)",{c:"#cfd8e3",s:12})+T(380,24,"VASI (two bars)",{c:"#cfd8e3",s:12});
    for(let i=0;i<4;i++)s+=Ci(60+i*40,70,13,i<w?WH:RED,"#000");
    const far=w<=1?RED:w>=3?WH:RED,near=w<=1?RED:WH;
    s+=Ci(360,52,12,far,"#000")+Ci(400,52,12,far,"#000")+T(450,57,"far",{c:"#cfd8e3",s:11})+Ci(360,96,12,near,"#000")+Ci(400,96,12,near,"#000")+T(450,101,"near",{c:"#cfd8e3",s:11});
    s+=T(250,150,["Four red: well below the glidepath","Three red, one white: slightly low","Two white, two red: on the glidepath","Three white, one red: slightly high","Four white: too high"][w],{c:"#fff",w:600});
    return {svg:svg(500,170,s,"Approach light indications"),read:"PAPI: more red means lower. VASI: red over white, you're all right. Red over red, you're dead (too low). White over white, you're out of sight (too high).\nIn Class B, C or D airspace you must stay at or above the glidepath until a lower altitude is needed for a safe landing."};}})};

V.vor={title:"VOR: radials, OBS and the CDI",draw:h=>mk(h,{controls:[{type:"range",k:"r",label:"You are on radial",min:0,max:355,step:5,val:30,fmt:x=>" "+String(x||360).padStart(3,"0")},{type:"range",k:"o",label:"OBS course",min:0,max:355,step:5,val:0,fmt:x=>" "+String(x||360).padStart(3,"0")}],
  render:v=>{const norm=d=>((d+540)%360)-180,d=norm(v.r-v.o),from=Math.abs(d)<85,to=Math.abs(d)>95,dev=from?-d:to?norm(v.r-v.o-180):0,nd=clamp(dev,-10,10),cx=140,cy=130,rr=96;
    const px=cx+rr*.8*Math.sin(rad(v.r)),py=cy-rr*.8*Math.cos(rad(v.r)),ox=Math.sin(rad(v.o)),oy=-Math.cos(rad(v.o));
    let s=Ci(cx,cy,rr,PANEL,LINE);["N","E","S","W"].forEach((c,i)=>s+=T(cx+(rr+12)*Math.sin(i*Math.PI/2),cy-(rr+12)*Math.cos(i*Math.PI/2)+4,c,{s:11,c:INK2}));
    s+=L(cx-ox*rr,cy-oy*rr,cx+ox*rr,cy+oy*rr,MG,2)+A(cx+ox*(rr-30),cy+oy*(rr-30),cx+ox*rr,cy+oy*rr,MG,2)+L(cx,cy,px,py,BL,1.5,"4 3")
      +P(`M${cx} ${cy-8} l7 4 v8 l-7 4 l-7 -4 v-8Z`,INK)+Ci(px,py,7,BL,PANEL,2)+T(px,py-12,"you",{s:11,c:BL,w:600});
    const ix=390,iy=130;s+=Ci(ix,iy,88,PANEL,INK,3);for(let i=-5;i<=5;i++)if(i)s+=Ci(ix+i*13,iy,2.5,INK2);s+=Ci(ix,iy,6,"none",INK2);
    s+=L(ix+nd*6.5,iy-60,ix+nd*6.5,iy+60,from||to?INK:INK2,4)+T(ix,iy-66,String(v.o||360).padStart(3,"0"),{w:700,s:15})+Rc(ix+30,iy+22,44,22,INK,"none",3)+T(ix+52,iy+38,from?"FROM":to?"TO":"OFF",{c:"#fff",s:12,w:600});
    const side=dev>0.5?"right":dev<-0.5?"left":"centered";
    return {svg:svg(500,260,s,"VOR station map and course deviation indicator"),
      read:"You are on the "+String(v.r||360).padStart(3,"0")+" radial (radials are magnetic courses FROM the station).\n"+(from||to?"OBS "+String(v.o||360).padStart(3,"0")+": flag shows "+(from?"FROM":"TO")+", needle "+side+(side==="centered"?".":" ("+Math.min(10,Math.abs(Math.round(dev)))+"° or more off; full scale is 10°). Flying heading "+String(v.o||360).padStart(3,"0")+", the course is to your "+side+"."):"You are roughly abeam the station for this course, so the flag is OFF and the needle is unreliable.")+"\nThe indication depends only on where you are and what is set on the OBS, never on your heading."};}})};

const PS={ok:["Normal","Works","Works","Works","Pitot (ram) pressure feeds only the airspeed indicator. Static pressure feeds all three."],
  pit:["Pitot inlet blocked, drain hole open","Drops to zero","Works","Works","Ram pressure bleeds out through the drain, so pitot and static pressure are equal and airspeed reads zero. Classic icing sign."],
  both:["Pitot inlet and drain both blocked","Acts like an altimeter","Works","Works","Pressure is trapped in the pitot line. Airspeed reads higher as you climb and lower as you descend, even at a constant speed."],
  stat:["Static port blocked","Reads wrong","Freezes","Reads zero","Static pressure is trapped, so airspeed reads too low above the altitude where it blocked and too high below it. Use the alternate static source. Cabin pressure is slightly lower, so the altimeter and airspeed read a little high."]};
V.pitot={title:"Pitot static system and blockages",draw:h=>mk(h,{controls:[{type:"seg",k:"f",val:"ok",opts:[["ok","Normal"],["pit","Pitot blocked"],["both","Pitot + drain blocked"],["stat","Static blocked"]]}],
  render:v=>{const f=PS[v.f],bad=[v.f==="pit"||v.f==="both"||v.f==="stat",v.f==="stat",v.f==="stat"],xs=[140,290,440];
    let s=T(30,34,"pitot tube",{a:"start",s:11,c:INK2})+L(30,46,110,46,BL,5)+P("M110 46 H140 V100","none",BL,3)+T(30,204,"static port",{a:"start",s:11,c:INK2})+Ci(40,180,7,PANEL,MG,3)+P("M47 180 H440 M140 180 V160 M290 180 V160 M440 180 V160","none",MG,3);
    if(v.f==="pit"||v.f==="both")s+=T(22,52,"✕",{c:BAD,s:20,w:700});if(v.f==="stat")s+=T(40,187,"✕",{c:BAD,s:20,w:700});
    ["Airspeed","Altimeter","Vertical speed"].forEach((n,i)=>{s+=Ci(xs[i],130,32,bad[i]?"var(--bad-soft)":PANEL,bad[i]?BAD:INK,3)+L(xs[i],130,xs[i]+16,116,INK,2.5)+T(xs[i],88,n,{w:600,s:12})+T(xs[i],226,f[i+1],{s:11,c:bad[i]?BAD:OK});});
    return {svg:svg(540,240,s,"Pitot static plumbing to three instruments"),read:f[0]+": "+f[4]};}})};

V.altimeter={title:"Reading the three pointer altimeter",draw:h=>mk(h,{controls:[{type:"range",k:"a",label:"Altitude",min:0,max:14900,step:20,val:5880,fmt:x=>" "+x.toLocaleString()+" ft"}],
  render:v=>{const cx=150,cy=130,r=100,hand=(val,len,w,c)=>{const a=rad(val*36);return L(cx,cy,cx+len*Math.sin(a),cy-len*Math.cos(a),c,w);};let s=Ci(cx,cy,r,PANEL,INK,3);
    for(let i=0;i<10;i++){const a=rad(i*36);s+=T(cx+(r-18)*Math.sin(a),cy-(r-18)*Math.cos(a)+5,i,{w:600,s:15});}
    for(let i=0;i<50;i++){const a=rad(i*7.2);s+=L(cx+(r-4)*Math.sin(a),cy-(r-4)*Math.cos(a),cx+r*Math.sin(a),cy-r*Math.cos(a),INK2,1);}
    s+=hand(v.a/10000,r-8,1.5,MG)+Ci(cx+(r-8)*Math.sin(rad(v.a/10000*36)),cy-(r-8)*Math.cos(rad(v.a/10000*36)),4,MG)+hand(v.a/1000,52,7,INK)+hand((v.a%1000)/100,84,3.5,BL)+Ci(cx,cy,6,INK);
    s+=T(290,70,"Thin pointer: ten thousands",{a:"start",c:MG})+T(290,100,"Short fat hand: thousands",{a:"start"})+T(290,130,"Long hand: hundreds",{a:"start",c:BL})
      +T(290,180,Math.floor(v.a/10000)+" × 10,000",{a:"start",c:MG,w:600})+T(290,200,"+ "+Math.floor(v.a%10000/1000)+" × 1,000",{a:"start",w:600})+T(290,220,"+ "+(v.a%1000)+" ft  =  "+v.a.toLocaleString()+" ft",{a:"start",c:BL,w:600});
    return {svg:svg(520,250,s,"Altimeter face"),read:"Read the smallest unit last: ten thousands, then thousands, then hundreds. The most common test error is misreading by 1,000 or 10,000 ft."};}})};

V.wb={title:"Weight and balance worksheet",draw:h=>mk(h,{controls:[{type:"range",k:"f",label:"Front seats",min:0,max:420,step:10,val:340,unit:" lb"},{type:"range",k:"r",label:"Rear seats",min:0,max:400,step:10,val:0,unit:" lb"},{type:"range",k:"b",label:"Baggage",min:0,max:120,step:5,val:20,unit:" lb"},{type:"range",k:"g",label:"Fuel",min:0,max:53,val:40,unit:" gal"}],
  render:v=>{const items=[["Empty airplane",1500,38],["Front seats",v.f,37],["Rear seats",v.r,73],["Baggage",v.b,95],["Fuel at 6 lb/gal",v.g*6,48]];const W=items.reduce((a,i)=>a+i[1],0),M=items.reduce((a,i)=>a+i[1]*i[2],0),cg=M/W;
    const fwd=W<=1950?35:35+(W-1950)/500*4.5,okW=W<=2450,okC=cg>=fwd&&cg<=47.3,X=c=>60+(c-33)*26,Y=w=>230-(w-1400)/1200*200;
    let s=L(60,230,470,230,INK,1)+L(60,230,60,20,INK,1)+P(`M${X(35)} ${Y(1500)} L${X(35)} ${Y(1950)} L${X(39.5)} ${Y(2450)} L${X(47.3)} ${Y(2450)} L${X(47.3)} ${Y(1500)}Z`,"var(--ok-soft)",OK,2);
    [34,38,42,46].forEach(c=>s+=T(X(c),246,c,{s:11,c:INK2}));[1600,2000,2400].forEach(w=>s+=T(54,Y(w)+4,w,{s:11,c:INK2,a:"end"}));
    s+=T(265,262,"center of gravity, inches aft of datum",{s:11,c:INK2})+T(X(41),Y(1750),"CG envelope",{c:OK,s:12})+Ci(clamp(X(cg),60,470),clamp(Y(W),20,230),7,okW&&okC?OK:BAD,PANEL,2);
    return {svg:svg(500,270,s,"Center of gravity envelope with the loaded airplane plotted"),
      read:items.map(i=>i[0].padEnd(18)+String(i[1]).padStart(5)+" lb × "+String(i[2]).padStart(2)+" in = "+String(Math.round(i[1]*i[2])).padStart(7)).join("\n")+"\nTotal             "+String(W).padStart(5)+" lb             "+String(Math.round(M)).padStart(7)+" lb-in\nCG = moment ÷ weight = "+cg.toFixed(1)+" in.  "+(okW?"":"OVER max gross of 2,450 lb. ")+(okC?"":cg<fwd?"CG is FORWARD of the limit. ":"CG is AFT of the limit. ")+(okW&&okC?"Within limits.":"Do not fly.")+"\nSample airplane for practice only. Always use the numbers in your own airplane's weight and balance records."};}})};

V.da={title:"Pressure altitude and density altitude",draw:h=>mk(h,{controls:[{type:"number",k:"e",label:"Field elevation (ft)",min:0,max:14000,step:1,val:5885},{type:"number",k:"s",label:"Altimeter setting",min:28,max:31,step:.01,val:29.92},{type:"range",k:"t",label:"Temperature",min:-20,max:40,val:30,unit:" °C"}],
  render:v=>{const pa=v.e+(29.92-v.s)*1000,isa=15-2*pa/1000,da=pa+120*(v.t-isa),Y=a=>215-clamp(a,0,14000)/14000*190;
    let s=Rc(0,0,500,230,SKY)+P("M0 230 L0 215 L500 215 L500 230Z",GND);[0,4000,8000,12000].forEach(a=>s+=L(40,Y(a),500,Y(a),LINE,1)+T(36,Y(a)+4,a/1000+"k",{s:10,a:"end",c:INK2}));
    s+=Rc(90,Y(v.e),90,215-Y(v.e),INK2)+T(135,Y(v.e)-8,"field elevation",{s:11})+Rc(210,Y(pa),90,215-Y(pa),BL)+T(255,Y(pa)-8,"pressure alt",{s:11,c:BL})+Rc(330,Y(da),90,215-Y(da),MG)+T(375,Y(da)-8,"density alt",{s:11,c:MG,w:600});
    return {svg:svg(500,230,s,"Bars comparing field elevation, pressure altitude and density altitude"),
      read:"Pressure altitude = elevation + (29.92 - altimeter) × 1,000 = "+Math.round(pa).toLocaleString()+" ft\nStandard temperature there = 15 - 2 per 1,000 ft = "+isa.toFixed(1)+" °C\nDensity altitude ≈ pressure altitude + 120 × (OAT - standard) = "+(Math.round(da/10)*10).toLocaleString()+" ft\nThe airplane performs as if it were at "+(Math.round(da/100)*100).toLocaleString()+" ft: longer takeoff roll, weaker climb. Rule of thumb only. Use the POH charts for real planning."};}})};

V.xwind={title:"Headwind and crosswind components",draw:h=>mk(h,{controls:[{type:"range",k:"r",label:"Runway",min:1,max:36,val:17,fmt:x=>" "+String(x).padStart(2,"0")},{type:"range",k:"d",label:"Wind from",min:10,max:360,step:10,val:210,fmt:x=>" "+String(x).padStart(3,"0")+"°"},{type:"range",k:"s",label:"Speed",min:0,max:40,val:15,unit:" kt"}],
  render:v=>{const ang=((v.d-v.r*10+540)%360)-180,hw=v.s*Math.cos(rad(ang)),xw=v.s*Math.sin(rad(ang)),cx=130,cy=130,wx=cx+95*Math.sin(rad(ang)),wy=cy-95*Math.cos(rad(ang));
    let s=Rc(cx-14,30,28,200,INK2)+T(cx,222,String(v.r).padStart(2,"0"),{c:"#fff",w:600,s:12})+A(wx,wy,cx+18*Math.sin(rad(ang)),cy-18*Math.cos(rad(ang)),MG,3)+T(wx+(xw>=0?26:-26),wy-4,"wind",{c:MG,w:600});
    s+=T(300,80,(hw>=0?"Headwind ":"TAILWIND ")+Math.abs(Math.round(hw))+" kt",{a:"start",s:17,w:600,c:hw>=0?INK:BAD})+T(300,112,"Crosswind "+Math.abs(Math.round(xw))+" kt"+(Math.abs(xw)<.5?"":xw>0?" from the right":" from the left"),{a:"start",s:17,w:600,c:BL})
      +T(300,150,"Angle between wind and runway: "+Math.abs(Math.round(ang))+"°",{a:"start",s:12,c:INK2})+T(300,172,"30° ≈ half the wind speed",{a:"start",s:12,c:INK2})+T(300,190,"45° ≈ 0.7   60° ≈ 0.9   90° = all of it",{a:"start",s:12,c:INK2});
    return {svg:svg(540,250,s,"Runway with wind arrow"),read:"Crosswind = wind speed × sine of the angle. Headwind = wind speed × cosine of the angle. Compare the crosswind with your airplane's maximum demonstrated crosswind and with your own personal limit."};}})};

V.fronts={title:"Cold front and warm front",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"cold",opts:[["cold","Cold front"],["warm","Warm front"]]}],
  render:v=>{const cold=v.t==="cold",cloud=(x,y,w,hh)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${hh}" style="fill:${PANEL};stroke:${INK2}"/>`;let s=Rc(0,0,520,220,SKY)+Rc(0,200,520,20,GND);
    if(cold){s+=P("M0 200 H300 Q290 120 180 60 L0 60Z","var(--blue-soft)",BL,2)+T(110,150,"COLD AIR",{c:BL,w:600})+T(110,168,"moving in fast",{c:BL,s:11})+T(420,150,"WARM AIR",{c:BAD,w:600})+A(200,188,280,188,BL,3)
      +cloud(330,150,34,22)+cloud(335,110,30,30)+cloud(338,66,44,24)+T(338,40,"cumulonimbus",{s:11})+A(318,170,318,120,BAD,2)+L(320,176,314,196,BL,2)+L(336,176,330,196,BL,2)+L(352,176,346,196,BL,2);}
    else{s+=P("M520 200 H140 Q330 150 520 60Z","var(--blue-soft)",BL,2)+T(430,170,"COOL AIR",{c:BL,w:600})+T(110,120,"WARM AIR",{c:BAD,w:600})+T(110,138,"sliding up and over",{c:BAD,s:11})+A(150,188,230,188,BAD,3)
      +cloud(270,150,60,12)+cloud(350,112,60,10)+cloud(430,74,50,8)+cloud(490,42,30,5)+T(270,128,"nimbostratus",{s:11})+T(360,92,"altostratus",{s:11})+T(455,30,"cirrus, far ahead",{s:11})
      +L(240,164,236,196,BL,1.5)+L(262,164,258,196,BL,1.5)+L(284,164,280,196,BL,1.5)+L(306,164,302,196,BL,1.5);}
    return {svg:svg(520,220,s,"Cross section of a front"),read:cold?"Cold front: a steep wedge of cold air shoves warm air up quickly. Expect a narrow band of cumulus and thunderstorms, gusty shifting wind and turbulence, then fast clearing with good visibility.":"Warm front: warm air rides up a long shallow slope. Expect layered clouds hundreds of miles ahead, lowering ceilings, steady rain or drizzle and poor visibility over a wide area.\nEither way, a wind shift always accompanies frontal passage."};}})};

V.tstorm={title:"Life cycle of a thunderstorm",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:1,opts:[[0,"Cumulus stage"],[1,"Mature stage"],[2,"Dissipating stage"]]}],
  render:v=>{const st=v.s;let s=Rc(0,0,500,230,SKY)+Rc(0,212,500,18,GND);const top=[110,40,48][st];
    s+=P(`M190 190 Q150 ${top+60} 200 ${top+20} Q250 ${top-18} 300 ${top+20} Q350 ${top+60} 310 190Z`,PANEL,INK2,2);if(st>0)s+=P(`M150 ${top+16} Q250 ${top-26} ${st===2?400:360} ${top+16} Q250 ${top+34} 150 ${top+16}Z`,PANEL,INK2,2)+T(380,top+2,"anvil",{s:11,a:"start"});
    if(st<2){s+=A(228,180,228,top+50,BAD,3)+A(250,180,250,top+40,BAD,3);}if(st>0){s+=A(278,top+50,278,198,BL,3);if(st===2)s+=A(232,top+50,232,198,BL,3)+A(255,top+50,255,198,BL,3);for(let i=0;i<5;i++)s+=L(262+i*9,192,258+i*9,210,BL,1.5);}
    s+=T(70,60,"updrafts",{c:BAD,w:600})+T(70,80,"downdrafts",{c:BL,w:600});
    return {svg:svg(500,230,s,"Thunderstorm cell"),read:["Cumulus stage: continuous updrafts build the cell. No rain reaches the ground yet.","Mature stage: begins when precipitation starts to fall from the cloud base. Updrafts and downdrafts side by side. This is the most violent stage: lightning, hail, severe turbulence, wind shear.","Dissipating stage: downdrafts take over and the storm rains itself out."][st]+"\nA thunderstorm needs three things: moisture, unstable air and a lifting force."};}})};

V.wake={title:"Avoiding wake turbulence",draw:h=>mk(h,{controls:[{type:"seg",k:"m",val:"land",opts:[["land","Landing behind a large airplane"],["to","Taking off behind one"]]}],
  render:v=>{const land=v.m==="land";let s=Rc(0,0,540,200,SKY)+Rc(0,170,540,30,GND)+Rc(60,166,420,8,INK2);
    if(land){s+=P("M40 60 L300 166","none",INK,2.5)+T(120,80,"large airplane's path",{s:11,rot:22})+Ci(300,166,5,INK)+T(300,190,"its touchdown point",{s:11});
      for(let i=0;i<4;i++)s+=Ci(90+i*55,96+i*24,10,"none",BAD,1.5)+Ci(90+i*55,96+i*24,5,"none",BAD,1.5);
      s+=P("M40 28 L380 166","none",OK,3,"8 5")+Ci(380,166,5,OK)+T(400,150,"you: stay above its path, land beyond",{c:OK,s:11,w:600,a:"start"});}
    else{s+=P("M60 166 H220 L500 60","none",INK,2.5)+Ci(220,166,5,INK)+T(220,190,"its rotation point",{s:11});for(let i=0;i<4;i++)s+=Ci(270+i*55,160-i*22,10,"none",BAD,1.5)+Ci(270+i*55,160-i*22,5,"none",BAD,1.5);
      s+=P("M60 162 H150 L420 30","none",OK,3,"8 5")+Ci(150,162,5,OK)+T(60,120,"you: lift off earlier,",{c:OK,s:11,w:600,a:"start"})+T(60,136,"climb above its path",{c:OK,s:11,w:600,a:"start"});}
    return {svg:svg(540,200,s,"Side view of wake avoidance"),read:"Wingtip vortices exist only while the wing is making lift: from rotation to touchdown. They are strongest behind an airplane that is heavy, clean and slow. They sink at several hundred feet per minute and drift with the wind. The worst case on the ground is a light quartering tailwind, which can hold the upwind vortex over the runway."};}})};

const LG={sg:["Steady green","#28a745","Cleared for takeoff","Cleared to land"],fg:["Flashing green","#28a745","Cleared to taxi","Return for landing (followed by steady green)"],sr:["Steady red","#d43b30","Stop","Give way to other aircraft and continue circling"],
  fr:["Flashing red","#d43b30","Taxi clear of the runway in use","Airport unsafe, do not land"],fw:["Flashing white","#f4f4ee","Return to starting point on the airport","Not used"],rg:["Alternating red and green","#d43b30","Exercise extreme caution","Exercise extreme caution"]};
V.lightgun={title:"Tower light gun signals",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"sg",opts:Object.keys(LG).map(k=>[k,LG[k][0]])}],
  render:v=>{const g=LG[v.s],fl=v.s[0]==="f",alt=v.s==="rg";
    let s=Rc(0,0,520,190,"#1c2533")+Rc(40,70,26,110,"#566173")+Rc(22,40,62,34,"#7d8a9c")+`<circle cx="100" cy="57" r="16" style="fill:${g[1]}">${fl?'<animate attributeName="opacity" values="1;0.1;1" dur="1s" repeatCount="indefinite"/>':""}${alt?'<animate attributeName="fill" values="#d43b30;#28a745;#d43b30" dur="1.4s" repeatCount="indefinite"/>':""}</circle>`
      +T(160,50,"On the ground",{a:"start",c:"#9fb0c8",s:11})+T(160,74,g[2],{a:"start",c:"#fff",s:16,w:600})+T(160,116,"In flight",{a:"start",c:"#9fb0c8",s:11})+T(160,140,g[3],{a:"start",c:"#fff",s:16,w:600});
    return {svg:svg(520,190,s,"Control tower showing a light signal"),read:"Used when your radio fails at a towered airport. Squawk 7600. Acknowledge by day by rocking your wings (in flight) or moving the ailerons or rudder (on the ground); at night by flashing the landing or navigation lights."};}})};

V.windtri={title:"Wind triangle: heading and groundspeed",draw:h=>mk(h,{controls:[{type:"range",k:"tc",label:"True course",min:0,max:355,step:5,val:90,fmt:x=>" "+String(x||360).padStart(3,"0")+"°"},{type:"range",k:"tas",label:"True airspeed",min:70,max:160,step:5,val:110,unit:" kt"},{type:"range",k:"wd",label:"Wind from",min:0,max:350,step:10,val:30,fmt:x=>" "+String(x||360).padStart(3,"0")+"°"},{type:"range",k:"ws",label:"Wind speed",min:0,max:50,step:5,val:20,unit:" kt"}],
  render:v=>{const rel=rad(v.wd-v.tc),wca=Math.asin(clamp(v.ws*Math.sin(rel)/v.tas,-1,1)),gs=v.tas*Math.cos(wca)-v.ws*Math.cos(rel),th=(v.tc+wca*180/Math.PI+360)%360,k=1.25,ox=250,oy=215;
    const hx=ox+k*v.tas*Math.sin(rad(th)),hy=oy-k*v.tas*Math.cos(rad(th)),gx=ox+k*gs*Math.sin(rad(v.tc)),gy=oy-k*gs*Math.cos(rad(v.tc));
    const s=`<g transform="translate(0 ${v.tc>90&&v.tc<270?-150:0})">`+A(ox,oy,hx,hy,BL,2.5)+A(hx,hy,gx,gy,MG,2.5)+A(ox,oy,gx,gy,OK,3)+Ci(ox,oy,4,INK)+"</g>"+T(12,20,"heading and airspeed",{a:"start",c:BL,w:600,s:12})+T(12,38,"wind",{a:"start",c:MG,w:600,s:12})+T(12,56,"course and groundspeed",{a:"start",c:OK,w:600,s:12})+T(480,20,"N ↑",{s:12,c:INK2});
    const d=Math.round(wca*180/Math.PI);
    return {svg:svg(500,260,s,"Wind triangle vectors"),read:"Wind correction angle: "+Math.abs(d)+"° "+(d>0?"right":d<0?"left":"")+"   True heading: "+String(Math.round(th)||360).padStart(3,"0")+"°   Groundspeed: "+Math.round(gs)+" kt\nYou always turn into the wind to hold a course. Then apply variation to get magnetic heading, and deviation to get compass heading."};}})};

V.chart={title:"Sectional chart symbols",draw:h=>mk(h,{render:()=>{const cell=(i,draw,l1,l2)=>{const x=20+(i%4)*135,y=14+Math.floor(i/4)*118;return `<g transform="translate(${x} ${y})">`+Rc(0,0,122,104,PANEL,LINE,6)+draw+T(61,82,l1,{s:11,w:600})+T(61,96,l2,{s:10,c:INK2})+"</g>";};
    const apt=c=>Ci(61,36,15,c)+L(51,44,71,28,"#fff",4)+L(61,17,61,21,c,3)+L(61,51,61,55,c,3)+L(42,36,46,36,c,3)+L(76,36,80,36,c,3);
    let s=cell(0,apt(BL),"Blue airport","control tower")+cell(1,apt(MG),"Magenta airport","no control tower")
      +cell(2,Ci(61,36,24,"none",BL,3),"Solid blue line","Class B")+cell(3,Ci(61,36,24,"none",MG,3),"Solid magenta line","Class C")
      +cell(4,`<circle cx="61" cy="36" r="24" style="fill:none;stroke:${BL};stroke-width:2.5" stroke-dasharray="7 5"/>`+Rc(50,28,22,16,"none",BL,0)+T(61,40,"79",{s:11,c:BL,w:600}),"Dashed blue","Class D, top 7,900 MSL")
      +cell(5,`<circle cx="61" cy="36" r="24" style="fill:none;stroke:${MG};stroke-width:2.5" stroke-dasharray="7 5"/>`,"Dashed magenta","Class E to the surface")
      +cell(6,`<circle cx="61" cy="36" r="24" style="fill:none;stroke:${MG};stroke-width:9;opacity:.35"/>`,"Fuzzy magenta band","Class E starts 700 AGL")
      +cell(7,P("M61 12 L67 52 H55Z",BL)+Ci(61,54,3,BL)+T(92,30,"2049",{s:11,c:BL,w:600})+T(92,44,"(1149)",{s:10,c:BL}),"Obstruction","top MSL, (height AGL)");
    return {svg:svg(560,250,s,"Eight common sectional chart symbols")};}})};

const METAR=[["METAR","Report type. A routine hourly observation. SPECI means an unscheduled special report."],["KAPA","Station: Centennial Airport. The K prefix is the contiguous United States."],["281853Z","Day 28 of the month, 1853 Zulu (UTC)."],["17012G20KT","Wind from 170° true at 12 knots, gusting 20. Written winds are true; winds spoken by a tower or ATIS are magnetic."],["10SM","Visibility 10 statute miles (or more)."],["FEW080","Few clouds at 8,000 ft AGL. FEW and SCT are never a ceiling."],["BKN120","Broken layer at 12,000 ft AGL. The lowest BKN or OVC layer is the ceiling."],["06/M08","Temperature 6 °C, dewpoint minus 8 °C. A wide spread means dry air."],["A3012","Altimeter setting 30.12 inches of mercury."],["RMK AO2","Remarks follow. AO2: automated station with a precipitation sensor."]];
V.metar={title:"Decoding a METAR",draw:h=>{let sel=3;const row=document.createElement("div"),read=document.createElement("div");row.className="ctl";row.style.gap="6px";read.className="read";
  const upd=()=>{[...row.children].forEach((b,i)=>b.setAttribute("aria-pressed",i===sel));read.textContent=METAR[sel][0]+"\n"+METAR[sel][1];};
  METAR.forEach((m,i)=>{const b=document.createElement("button");b.type="button";b.className="btn quiet sm mono";b.textContent=m[0];b.onclick=()=>{sel=i;upd();};row.append(b);});
  const st=document.createElement("style");st.textContent='.vis .ctl button.mono[aria-pressed="true"]{background:var(--blue);color:#fff;border-color:var(--blue)}';
  const cap=document.createElement("div");cap.className="small muted";cap.textContent="A made up example. Tap each group.";cap.style.marginBottom="8px";h.append(st,cap,row,read);upd();}};

V.cruise={title:"VFR cruising altitudes",draw:h=>mk(h,{controls:[{type:"range",k:"c",label:"Magnetic course",min:0,max:355,step:5,val:270,fmt:x=>" "+String(x||360).padStart(3,"0")+"°"}],
  render:v=>{const east=v.c<180,cx=130,cy=120,r=90;let s=P(`M${cx} ${cy-r} A${r} ${r} 0 0 1 ${cx} ${cy+r}Z`,east?"var(--blue-soft)":PANEL,BL,2)+P(`M${cx} ${cy-r} A${r} ${r} 0 0 0 ${cx} ${cy+r}Z`,east?PANEL:"var(--mag-soft)",MG,2)
      +T(cx+44,cy-6,"000 to 179",{c:BL,w:600,s:12})+T(cx+44,cy+12,"ODD + 500",{c:BL,s:12})+T(cx-44,cy-6,"180 to 359",{c:MG,w:600,s:12})+T(cx-44,cy+12,"EVEN + 500",{c:MG,s:12})
      +A(cx,cy,cx+(r-8)*Math.sin(rad(v.c)),cy-(r-8)*Math.cos(rad(v.c)),INK,3)+T(cx,cy-r-8,"N",{s:11,c:INK2});
    (east?[3500,5500,7500,9500,11500]:[4500,6500,8500,10500,12500]).forEach((a,i)=>s+=T(300,60+i*28,a.toLocaleString()+" ft MSL",{a:"start",w:600,c:east?BL:MG,s:15}));
    return {svg:svg(500,240,s,"Compass split into east and west halves"),read:"Applies in level cruise more than 3,000 ft above the ground, and it is based on magnetic course (your track), not heading. East is odd, West is even, plus 500 for VFR."};}})};

V.lights={title:"Reading another aircraft's lights at night",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"r",opts:[["rg","Red and green"],["r","Red only"],["g","Green only"],["w","White only"]]}],
  render:v=>{const m={rg:["It is pointed at you, head on. Both of you alter course to the right.",-90],r:["You see its left wing: it is crossing from your right to your left. It is on your right, so it has the right of way. Give way.",180],g:["You see its right wing: it is crossing from your left to your right. You have the right of way, but stay alert.",0],w:["You see its tail light: it is flying away from you, or you are overtaking it. Pass well clear on the right.",90]}[v.s];
    let s=Rc(0,0,500,200,"#101826")+`<g transform="translate(250 90) rotate(${m[1]+90})">`+P("M0 -46 L8 -8 L60 6 L60 14 L8 10 L5 36 L18 44 L18 50 L0 46 L-18 50 L-18 44 L-5 36 L-8 10 L-60 14 L-60 6 L-8 -8Z","#3a4a61")+Ci(-60,10,6,"#d43b30")+Ci(60,10,6,"#28a745")+Ci(0,50,5,"#f4f4ee")+"</g>"+Ci(250,185,6,"#cfd8e3")+T(250,176,"you are here, looking up the page",{c:"#9fb0c8",s:11});
    return {svg:svg(500,200,s,"Aircraft position lights seen from above"),read:"Red is on the left wingtip, green on the right, white on the tail.\n"+m[0]};}})};

V.engine={title:"The four stroke cycle",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:0,opts:[[0,"Intake"],[1,"Compression"],[2,"Power"],[3,"Exhaust"]]}],
  render:v=>{const st=v.s,py=[150,82,150,82][st],c=[BL,WARN,BAD,INK2][st];
    let s=Rc(190,40,120,170,PANEL,INK)+Rc(192,42,116,py-42,st===2?"var(--bad-soft)":st===0?"var(--blue-soft)":st===1?"var(--warn-soft)":"var(--panel2)")+Rc(194,py,112,26,INK2,INK,3)+L(250,py+26,250,225,INK,5)
      +L(215,40,215,st===0?58:44,st===0?BL:INK,5)+T(215,30,"intake valve",{s:10})+L(285,40,285,st===3?58:44,st===3?BAD:INK,5)+T(292,30,"exhaust valve",{s:10})+P("M246 42 l4 12 l4 -12","none",st===2?BAD:INK2,2)
      +A(340,st%2?150:90,340,st%2?90:150,c,3)+T(380,124,st%2?"piston up":"piston down",{a:"start",s:11,c:c});
    if(st===0)s+=A(150,20,208,46,BL,2.5);if(st===3)s+=A(292,46,350,20,INK2,2.5);if(st===2)s+=T(250,90,"✹",{s:30,c:BAD});
    return {svg:svg(500,235,s,"Cylinder cross section"),read:["Intake: piston moves down, intake valve open, fuel and air mixture is drawn in.","Compression: both valves closed, piston moves up and squeezes the mixture.","Power: the spark plugs fire just before the top, the burning mixture expands and drives the piston down. The only stroke that produces power.","Exhaust: exhaust valve open, piston moves up and pushes the burned gas out."][st]+"\nSuck, squeeze, bang, blow. Two magnetos fire two plugs per cylinder, independent of the airplane's electrical system."};}})};

V.illusion={title:"Runway illusions on approach",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"nar",opts:[["nar","Narrow runway"],["wide","Wide runway"],["up","Upsloping runway"],["down","Downsloping runway"]]}],
  render:v=>{const m={nar:[14,46,150,"You feel HIGHER than you are, so you tend to fly the approach too LOW."],wide:[60,150,150,"You feel LOWER than you are, so you tend to flare HIGH and land hard or overshoot."],up:[30,80,185,"You feel HIGHER than you are, so you tend to fly the approach too LOW."],down:[30,92,105,"You feel LOWER than you are, so you tend to fly the approach too HIGH."]}[v.s];
    const norm=`M${250-18} 60 L${250+18} 60 L${250+62} 200 L${250-62} 200Z`,t=m[0],b=m[1],len=m[2];
    const s=Rc(0,0,500,220,GND)+Rc(0,0,500,58,SKY)+P(norm,"none",INK2,1.5,"5 4")+P(`M${250-t/2} ${200-len+10} L${250+t/2} ${200-len+10} L${250+b/2} 200 L${250-b/2} 200Z`,"#3d4654",INK)+T(400,90,"dashed: the runway",{s:11,a:"start",c:INK2})+T(400,104,"you are used to",{s:11,a:"start",c:INK2});
    return {svg:svg(500,220,s,"Runway as seen on final approach"),read:m[3]+"\nYour brain compares the picture with the runway it knows. Fix: use the VASI or PAPI and cross check the altimeter, especially at unfamiliar airports and at night."};}})};
GS.vk={svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,plane,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND};
})();
