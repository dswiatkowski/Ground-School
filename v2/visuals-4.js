/* Unit 4 full-depth diagrams: regulations */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const ac=(x,y,deg,fill)=>`<g transform="translate(${R(x)} ${R(y)}) rotate(${deg})"><path d="M0 -14 L9 10 L0 5 L-9 10Z" style="fill:${fill||BL};stroke:${INK};stroke-width:1.2"/></g>`;
const fmt=n=>n.toLocaleString("en-US");

/* Oxygen altitude staircase, 14 CFR 91.211 */
V.oxystair={title:"Supplemental oxygen staircase (91.211)",draw:h=>mk(h,{controls:[
  {type:"range",k:"a",label:"Cabin pressure altitude",min:8000,max:18000,step:500,val:13000,fmt:x=>" "+fmt(x)+" ft"},
  {type:"range",k:"m",label:"Minutes at that altitude",min:0,max:90,step:5,val:45,fmt:x=>" "+x+" min"}],
  render:v=>{const y=a=>220-(a-8000)*0.02,bands=[[8000,12500,"rgba(60,160,90,.22)","No oxygen requirement"],[12500,14000,"rgba(230,170,40,.30)","Crew: oxygen after 30 min"],[14000,15000,"rgba(230,120,40,.35)","Crew: oxygen all the time"],[15000,18000,"rgba(210,60,60,.30)","Crew all the time, every occupant provided"]];
    let s="";bands.forEach(b=>{s+=Rc(60,y(b[1]),60,y(b[0])-y(b[1]),b[2],INK2,0)+T(170,(y(b[0])+y(b[1]))/2+4,b[3],{a:"start",s:11});});
    [12500,14000,15000].forEach(a=>{s+=T(54,y(a)+4,fmt(a),{a:"end",s:10,c:INK2});});
    s+=A(14,y(v.a),58,y(v.a),BL,3)+T(8,y(v.a)-8,fmt(v.a)+" ft",{a:"start",s:11,w:600,c:BL});
    let msg,crew;
    if(v.a<=12500){msg="No requirement";crew="none";}
    else if(v.a<=14000){const x=Math.max(0,v.m-30);msg=x>0?"Crew must use oxygen":"Crew may go without, for now";crew=x>0?x+" min of oxygen required (the time beyond 30)":"no oxygen required yet, "+(30-v.m)+" min of allowance left";}
    else if(v.a<=15000){msg="Crew must use oxygen";crew=v.m+" min, the entire time at this altitude";}
    else{msg="Oxygen for crew and every occupant";crew=v.m+" min for the crew, and every occupant must be provided with oxygen";}
    s+=T(330,50,msg,{w:700,s:13,a:"middle",c:v.a<=12500||(v.a<=14000&&v.m<=30)?OK:BAD});
    return {svg:svg(500,236,s,"Staircase of cabin altitude bands and oxygen requirements"),read:"At "+fmt(v.a)+" ft for "+v.m+" minutes: "+crew+".\n91.211: above 12,500 up to 14,000 the crew uses oxygen for time beyond 30 minutes. Above 14,000 the crew uses it the entire time. Above 15,000 every occupant must be provided with oxygen. Legal minimums only: hypoxia affects you well below these altitudes."};}})};

/* Minimum safe altitudes, 14 CFR 91.119 */
V.minalt={title:"Minimum safe altitudes (91.119)",draw:h=>mk(h,{controls:[
  {type:"seg",k:"z",val:"city",label:"Where you are",opts:[["city","Congested area"],["rural","Other than congested"],["sparse","Open water or sparse"]]},
  {type:"range",k:"o",label:"Tallest obstacle within 2,000 ft",min:0,max:1500,step:100,val:600,fmt:x=>" "+fmt(x)+" ft"}],
  render:v=>{const g=210,k=0.07,y=f=>g-f*k;let s=Rc(0,g,500,26,GND,"none",0)+L(0,g,500,g,INK2,2);
    if(v.z==="city"){const bx=250,hh=v.o*k,min=v.o+1000;
      s+=Rc(bx-14,g-hh,28,Math.max(hh,2),PANEL,INK,0)+L(bx-140,y(0)+14,bx+140,y(0)+14,INK2,1.5)+T(bx,g+26,"2,000 ft radius each side",{s:10,c:INK2})
        +L(bx-140,g+8,bx-140,g+20,INK2,1.5)+L(bx+140,g+8,bx+140,g+20,INK2,1.5)
        +L(bx-60,y(v.o),bx+60,y(v.o),INK2,1,"4 4")+L(bx-60,y(min),bx+60,y(min),BAD,2)+A(bx+70,y(v.o),bx+70,y(min)+2,INK2,2)+T(bx+78,(y(v.o)+y(min))/2+4,"1,000 ft",{a:"start",s:11})
        +ac(bx,y(min)-14,90,BL)+T(bx,Math.max(y(min)-34,12),"minimum "+fmt(min)+" ft above the ground here",{s:11,w:600});
      return {svg:svg(500,240,s,"Aircraft 1,000 feet above the tallest obstacle in a 2,000 foot radius"),read:"Congested area or open air assembly: at least 1,000 ft above the highest obstacle within a horizontal radius of 2,000 ft. With an obstacle "+fmt(v.o)+" ft tall, that is "+fmt(min)+" ft above the ground at its base. 91.119(a) still applies: you must be able to land without undue hazard to people or property if the engine fails."};}
    if(v.z==="rural"){s+=Rc(236,g-14,28,14,PANEL,INK,0)+L(150,y(500),350,y(500),BAD,2)+A(130,g,130,y(500)+2,INK2,2)+T(138,y(250),"500 ft above the surface",{a:"start",s:11})+ac(250,y(500)-14,90,BL);
      return {svg:svg(500,240,s,"Aircraft 500 feet above the surface"),read:"Other than congested areas: at least 500 ft above the surface (91.119(c)). Surface means the terrain under you. In mountains the ground can rise faster than you expect, so plan well above the minimum."};}
    const bx=200,r=500*k;s+=Rc(bx-14,g-18,28,18,PANEL,INK,0)+Ci(bx,g-9,r,"none",BAD,2)+T(bx,g-9-r-8,"500 ft from any person, vessel, vehicle or structure",{s:11})+ac(bx+r+40,y(120)-14,90,BL)+T(bx+r+40,y(120)+8,"lower than 500 ft AGL, but clear of the circle",{a:"start",s:10,c:INK2});
    return {svg:svg(500,240,s,"Aircraft staying outside a 500 foot circle around a structure"),read:"Over open water or sparsely populated areas the aircraft may be lower than 500 ft above the surface, but not closer than 500 ft to any person, vessel, vehicle or structure (91.119(c)). The distance is measured in any direction."};}})};

/* Right of way chooser, 14 CFR 91.113 */
const ROW={
 head:["Head on","Both pilots alter course to the right.","You and the other aircraft both turn right.",()=>ac(130,120,90)+ac(370,120,-90,WARN)+A(160,120,230,120,INK2,2)+A(340,120,270,120,INK2,2)+P("M200 120 Q235 150 190 168","none",BAD,2.5)+A(190,168,170,172,BAD,2.5)+T(250,40,"each turns right",{w:600,s:12})],
 right:["Converging, other on your right","The aircraft on the right has the right of way. You give way and must not pass over, under or ahead of it unless well clear.","You give way.",()=>ac(250,200,0)+ac(390,100,-90,WARN)+A(250,160,250,120,INK2,2)+A(350,100,290,100,INK2,2)+T(250,222,"you",{s:11,c:BL,w:600})+T(390,78,"other (on your right)",{s:11,c:WARN,w:600})],
 left:["Converging, other on your left","You are the aircraft on the right, so you have the right of way. Keep watching: the other pilot may not see you.","You have the right of way.",()=>ac(250,200,0)+ac(110,100,90,WARN)+A(250,160,250,120,INK2,2)+A(150,100,210,100,INK2,2)+T(250,222,"you",{s:11,c:BL,w:600})+T(110,78,"other (on your left)",{s:11,c:WARN,w:600})],
 over:["Overtaking","The aircraft being overtaken has the right of way. You alter course to the right and pass well clear.","You are overtaking, so you give way and pass on the right.",()=>ac(120,120,90)+ac(290,120,90,WARN)+A(150,120,200,120,INK2,2)+A(318,120,380,120,INK2,1.5)+P("M130 135 Q215 190 330 150","none",BAD,2.5)+T(120,98,"you (faster)",{s:11,c:BL,w:600})+T(290,98,"slower",{s:11,c:WARN,w:600})],
 land:["Landing","Aircraft on final or landing have the right of way over aircraft in flight or on the ground. When several approach to land, the lower one has the right of way, but it may not cut in front of or overtake an aircraft on final.","You are higher, so the lower aircraft has the right of way.",()=>Rc(0,196,500,24,GND,"none",0)+Rc(320,190,160,8,INK2,"none",0)+L(60,40,320,190,INK2,1.5,"5 5")+ac(130,86,115,BL)+ac(240,147,115,WARN)+T(130,62,"you (higher)",{s:11,c:BL,w:600})+T(240,123,"lower: right of way",{s:11,c:WARN,w:600})],
 glider:["Glider and airplane","A glider has the right of way over powered aircraft, whichever side it is on.","You give way to the glider.",()=>ac(250,200,0)+ac(110,100,90,MG)+A(250,160,250,120,INK2,2)+A(150,100,210,100,INK2,2)+T(250,222,"you (airplane)",{s:11,c:BL,w:600})+T(110,78,"glider (left)",{s:11,c:MG,w:600})],
 dist:["Aircraft in distress","An aircraft in distress has the right of way over all other air traffic.","Everyone gives way to the aircraft in distress.",()=>ac(160,150,0)+ac(350,100,-60,BAD)+T(350,70,"MAYDAY",{s:13,c:BAD,w:700})+T(160,178,"you",{s:11,c:BL,w:600})]};
V.rowchooser={title:"Right of way chooser (91.113)",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"right",label:"Situation",opts:Object.keys(ROW).map(k=>[k,ROW[k][0]])}],
  render:v=>{const r=ROW[v.s];return {svg:svg(500,236,Rc(0,0,500,236,SKY,"none",0)+r[3](),"Top view of two aircraft: "+r[0]),read:r[0]+"\n"+r[1]+"\nYour action: "+r[2]};}})};

/* Medical expiration calculator, 14 CFR 61.23(d) */
const MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
V.medexp={title:"Medical certificate expiration (private privileges)",draw:h=>mk(h,{controls:[
  {type:"range",k:"g",label:"Age on the exam date",min:18,max:80,step:1,val:36,fmt:x=>" "+x},
  {type:"range",k:"m",label:"Month of exam, 2026",min:1,max:12,step:1,val:8,fmt:x=>" "+MON[x-1]}],
  render:v=>{const mo=v.g<40?60:24,idx=v.m-1+mo,yr=2026+Math.floor(idx/12),mi=idx%12,last=new Date(yr,mi+1,0).getDate(),w=mo*6.4,x0=60;
    let s=L(x0,80,x0+w,80,BL,6);for(let i=0;i<=mo;i+=12){s+=L(x0+i*6.4,70,x0+i*6.4,90,INK2,1.5)+T(x0+i*6.4,108,i===0?"exam":(i/12)+" yr",{s:10,c:INK2});}
    s+=Ci(x0,80,6,BL,INK,2)+Ci(x0+w,80,7,BAD,INK,2)+T(x0,50,MON[v.m-1]+" 2026",{s:12,w:600})+T(x0+w+8,50,"expires "+last+" "+MON[mi]+" "+yr,{s:12,w:700,c:BAD,a:"end"})
      +T(250,150,"age "+v.g+(v.g<40?" is under 40: 60 calendar months":" is 40 or older: 24 calendar months"),{s:12,c:INK2});
    return {svg:svg(500,170,s,"Timeline from exam month to expiration"),read:"Third class medical, private pilot privileges. Exam in "+MON[v.m-1]+" 2026 at age "+v.g+": "+mo+" calendar months. It expires at the end of the last day of "+MON[mi]+" "+yr+" ("+last+" "+MON[mi]+" "+yr+").\nOnly your age on the exam date matters. The day of the month does not."};}})};

/* 100 hour inspection with the 10 hour overflight, 14 CFR 91.409(b) */
V.hundred={title:"100 hour inspection and the 10 hour overflight (91.409)",draw:h=>mk(h,{controls:[
  {type:"seg",k:"u",val:"hire",label:"Use",opts:[["hire","Carrying persons for hire or instruction for hire"],["own","Private use only"]]},
  {type:"range",k:"t",label:"Tachometer reading",min:12596,max:13796,step:5,val:13400,fmt:x=>" "+(x/10).toFixed(1)}],
  render:v=>{const t=v.t/10,base=1259.6,used=t-base,x=h=>50+h*3.5;let s=Rc(x(0),70,350,24,"rgba(60,160,90,.30)",INK2,0)+Rc(x(100),70,35,24,"rgba(230,170,40,.45)",INK2,0)+Rc(x(110),70,x(120)-x(110),24,"rgba(210,60,60,.30)",INK2,0)
      +T(x(50),86,"within the 100 hours",{s:11})+T(x(105),64,"10 h",{s:10,c:INK2})+T(x(115),86,"over",{s:10});
    [[0,"1259.6"],[100,"1359.6"],[110,"1369.6"]].forEach(a=>{s+=L(x(a[0]),94,x(a[0]),106,INK2,1.5)+T(x(a[0]),120,a[1],{s:10,c:INK2});});
    s+=A(x(clamp(used,0,120)),48,x(clamp(used,0,120)),68,BL,3)+T(x(clamp(used,0,120)),42,t.toFixed(1),{s:11,w:700,c:BL});
    let msg,col;
    if(v.u==="own"){msg="The 100 hour rule does not apply. The annual still does.";col=OK;}
    else if(used<=100){msg=(100-used).toFixed(1)+" hours left before the next 100 hour inspection";col=OK;}
    else if(used<=110){msg="Over 100 h: fly only to reach the inspection";col=WARN;}
    else{msg="More than 10 hours over: not legal to operate";col=BAD;}
    s+=T(250,160,msg,{w:700,s:12,c:col});
    return {svg:svg(500,180,s,"Bar showing 100 hours, a 10 hour overflight band and the current tachometer reading"),read:"Last inspection at 1259.6. Next due at 1359.6. Under 91.409(b) the limit may be exceeded by not more than 10 hours (to 1369.6) only while en route to reach a place where the inspection can be done, and the excess counts toward the next 100 hours.\nThe rule applies to aircraft carrying persons for hire and to flight instruction for hire in an aircraft the instructor provides. An annual inspection also satisfies it."};}})};
})();
