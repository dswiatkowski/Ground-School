/* Unit 12 diagrams: engine failure priorities, glide reach with wind, fuel stack */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;

const EF={
 ground:["Engine fails on the runway during the takeoff roll","The airplane is still on the ground. Stopping is the plan. A stop on the runway or overrun beats any takeoff on a failing engine.",
  ["Throttle to idle","Keep straight with rudder, then brake","Stop on the runway or the overrun","If fire is a risk, fuel and master off, then get out"]],
 low:["Engine fails just after liftoff, at low altitude","The AFH: lower the nose and establish a glide. Landing straight ahead or with a slight turn is the lowest risk option. A turn back to the runway presents many challenges and is for the certain, trained pilot only.",
  ["Lower the nose to a glide attitude","Hold best glide speed","Land ahead, turning only slightly","Fuel, mixture and ignition off just before touchdown","Touch down at the lowest controllable speed"]],
 mid:["Engine fails with some altitude, field choice limited","You have a little time. Control first, then a field. The AFH says not to change the plan more than once.",
  ["Pitch for best glide speed and trim","Pick a field in range, into the wind if possible","One restart attempt from the POH checklist","Mayday on this frequency or 121.5, squawk 7700","Harnesses tight, passengers briefed","Engine and fuel off before touchdown"]],
 high:["Engine fails in cruise, plenty of altitude","Altitude is time. Use it to plan a pattern that lets you adjust, and to work the checklist and the radio calmly.",
  ["Best glide speed and trim, turn toward a field","Plan a pattern you can adjust with flaps or turns","Restart checklist from the POH, once","Mayday, 121.5 or the frequency in use, squawk 7700","Brief passengers and secure the cabin","Shut down and land at the lowest controllable speed"]]
};
V.efdecision={title:"Engine failure: the priorities change with the phase of flight",draw:h=>mk(h,{controls:[{type:"seg",k:"p",val:"low",opts:[["ground","On the runway"],["low","Just after liftoff"],["mid","Some altitude"],["high","Cruise"]]}],
 render:v=>{const e=EF[v.p],n=e[2].length,H=64+n*34;
  let s=Rc(0,0,500,H,PANEL,LINE,8)+T(250,24,e[0],{s:13,w:700});
  e[2].forEach((st,i)=>{const y=40+i*34,first=i===0;
   s+=Rc(16,y,468,28,first?"var(--ok-soft)":"var(--panel2)",first?OK:LINE,6)+Ci(36,y+14,10,first?OK:INK2)+T(36,y+18,String(i+1),{s:11,w:700,c:"#fff"})+T(56,y+18,st,{a:"start",s:12,w:first?700:400});});
  return {svg:svg(500,H,s,"Ordered steps for an engine failure in the chosen phase of flight"),read:e[0]+"\n"+e[1]+"\nThe first box is the first action. Your POH checklist governs the details."};}})};

V.glidering={title:"Glide reach and the effect of wind (example numbers)",draw:h=>mk(h,{controls:[
 {type:"range",k:"h",label:"Height above ground",min:1000,max:10000,step:500,val:5000,fmt:x=>" "+x.toLocaleString()+" ft"},
 {type:"seg",k:"r",val:9,opts:[[7,"7 to 1"],[9,"9 to 1"],[11,"11 to 1"]]},
 {type:"seg",k:"w",val:0,opts:[[0,"Calm"],[10,"10 kt from the west"],[20,"20 kt from the west"]]}],
 render:v=>{const tas=68,sc=6,cx=250,cy=135,d=v.h*v.r/6076,drift=v.w*(d/tas),rx=cx+drift*sc,rr=d*sc;
  const F=[["A",8,-5],["B",-6,5],["C",16,7],["D",-3,-9]];
  let s=Rc(0,0,500,270,"var(--panel2)",LINE,8)+Ci(cx,cy,rr,"rgba(0,0,0,0)",INK2,1.5)+Ci(rx,cy,rr,"var(--ok-soft)",OK,2)+Ci(cx,cy,5,INK)+T(cx,cy+18,"engine fails here",{s:10,c:INK2});
  let txt=[];
  F.forEach(f=>{const px=cx+f[1]*sc,py=cy+f[2]*sc,dist=Math.hypot(px-rx,py-cy)/sc,ok=dist<=d,real=Math.hypot(f[1],f[2]);
   s+=Rc(px-10,py-7,20,14,ok?OK:BAD,"none",2)+T(px,py+4,f[0],{s:10,w:700,c:"#fff"});txt.push("Field "+f[0]+": "+real.toFixed(1)+" NM away, "+(ok?"inside":"outside")+" the ring");});
  s+=L(16,250,16+5*sc,250,INK,2)+T(16+5*sc+6,254,"5 NM",{a:"start",s:10,c:INK2});
  if(v.w>0)s+=A(20,24,70,24,INK2,2)+T(78,28,"wind",{a:"start",s:11,c:INK2});
  s+=T(250,262,"still air range "+d.toFixed(1)+" NM"+(v.w>0?", ring moved "+drift.toFixed(1)+" NM downwind":""),{s:11,w:600});
  return {svg:svg(500,270,s,"Top view of the area an airplane can reach in a glide"),read:txt.join("\n")+"\nThe green ring is the most you can reach in still air from this height, shifted downwind by the wind. A ratio of "+v.r+" to 1 is an example. Use your POH figure, and leave margin for turns, sink and errors."};}})};

V.fuelbar={title:"The fuel stack against what the tanks can hold (example numbers)",draw:h=>mk(h,{controls:[
 {type:"range",k:"t",label:"Trip time",min:1,max:5,step:.25,val:2.5,fmt:x=>" "+x+" h"},
 {type:"range",k:"b",label:"Burn rate",min:6,max:14,step:1,val:9,fmt:x=>" "+x+" gal/h"},
 {type:"range",k:"u",label:"Usable fuel",min:20,max:60,step:2,val:40,fmt:x=>" "+x+" gal"},
 {type:"seg",k:"r",val:.5,opts:[[.5,"Day reserve 30 min"],[.75,"Night reserve 45 min"]]}],
 render:v=>{const allow=3,trip=v.t*v.b,res=v.r*v.b,req=allow+trip+res,extra=v.u-req,mx=Math.max(v.u,req)*1.04,W=440,x0=30,sx=g=>g/mx*W;
  const seg=(a,b,c,lab)=>{const w=sx(b-a);return Rc(x0+sx(a),60,w,40,c,"none",0)+(w>56?T(x0+sx(a)+w/2,84,lab,{s:11,w:600,c:"#fff"}):"");};
  let s=Rc(0,0,500,190,PANEL,LINE,8)+T(250,24,"Fuel required against usable fuel",{s:13,w:700});
  s+=seg(0,allow,WARN,"")+seg(allow,allow+trip,BL,"trip")+seg(allow+trip,req,MG,"reserve");
  if(extra>0)s+=seg(req,v.u,OK,"extra");
  s+=L(x0+sx(v.u),50,x0+sx(v.u),112,BAD,3)+T(x0+sx(v.u),126,"usable "+v.u+" gal",{s:11,w:600,c:BAD});
  s+=T(x0,150,"orange: start, taxi, climb (3 gal)   blue: trip   purple: reserve   green: extra",{a:"start",s:10,c:INK2});
  s+=T(250,176,extra>=0?"Required "+req.toFixed(1)+" gal. Extra "+extra.toFixed(1)+" gal.":"SHORT by "+(-extra).toFixed(1)+" gal. Shorten the trip or add a stop.",{s:13,w:700,c:extra>=0?OK:BAD});
  return {svg:svg(500,190,s,"Stacked bar of start and climb fuel, trip fuel, reserve and extra against usable fuel"),read:"Start, taxi and climb "+allow+" gal (example). Trip "+trip.toFixed(1)+" gal. Reserve "+res.toFixed(1)+" gal ("+(v.r*60)+" minutes). Required "+req.toFixed(1)+" gal against "+v.u+" gal usable."+(extra>=0?" Margin "+extra.toFixed(1)+" gal, about "+Math.round(extra/v.b*60)+" minutes of extra flying.":" The plan does not fit. Fuel on the ground is the cheapest fuel there is.")};}})};
})();
