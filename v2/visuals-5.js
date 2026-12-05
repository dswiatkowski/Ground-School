/* Unit 5 full-depth diagrams: VFR weather minimums lookup and Class B/C shelf reader */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;

/* ---------- VFR weather minimums lookup (14 CFR 91.155, airplanes) ---------- */
const STD={vis:3,below:500,above:1000,horiz:"2,000 ft",hpx:70,clear:false};
const HI={vis:5,below:1000,above:1000,horiz:"1 SM",hpx:120,clear:false};
const CLR=v=>({vis:v,below:0,above:0,horiz:"",hpx:44,clear:true});
const CLSN={B:"Class B",C:"Class C",D:"Class D",E:"Class E",G:"Class G"};
function mins(c,b,n){
  if(c==="B")return Object.assign(CLR(3),{why:"Class B is the one place basic VFR asks only for 3 SM and clear of clouds. Everyone inside is cleared and separated by ATC. The altitude band and the time of day do not change it."});
  if(c==="C"||c==="D")return Object.assign({},STD,{why:CLSN[c]+" uses the standard numbers, 3 SM and 500 below, 1,000 above, 2,000 horizontal. The altitude band and time of day do not change it. (These classes never reach 10,000 MSL in practice.)"});
  if(c==="E"){
    if(b==="2")return Object.assign({},HI,{why:"Class E at or above 10,000 ft MSL: traffic is fast and you need more room, so 5 SM and a full mile sideways."});
    return Object.assign({},STD,{why:"Class E below 10,000 ft MSL: the standard 3 SM, 500, 1,000, 2,000. Day or night makes no difference in Class E."});
  }
  if(b==="2")return Object.assign({},HI,{why:"Class G more than 1,200 ft AGL and at or above 10,000 ft MSL: the high altitude numbers, day or night."});
  if(b==="1")return n==="n"?Object.assign({},STD,{why:"Class G above 1,200 ft AGL at night: back to 3 SM and the standard cloud distances, because you cannot see clouds coming in the dark."}):Object.assign({},STD,{vis:1,why:"Class G above 1,200 ft AGL by day: only the visibility drops, to 1 SM. Cloud distances stay at 500, 1,000, 2,000."});
  return n==="n"?Object.assign({},STD,{why:"Class G at 1,200 ft AGL or less at night: 3 SM and the standard cloud distances. Exception (b)(2): from 1 SM up to but not including 3 SM you may stay clear of clouds while in the traffic pattern within 1/2 mile of the runway."}):Object.assign(CLR(1),{why:"Class G at 1,200 ft AGL or less by day: 1 SM and clear of clouds. This is the lowest minimum anywhere in the table."});
}
const cloud=(x,y,k)=>{k=k||1;return Ci(x-12*k,y+3*k,9*k,PANEL,INK2,1.5)+Ci(x+12*k,y+3*k,9*k,PANEL,INK2,1.5)+Ci(x,y-4*k,12*k,PANEL,INK2,1.5);};
V.wxmin={title:"VFR weather minimums lookup (airplanes)",draw:h=>mk(h,{controls:[
  {type:"seg",k:"c",val:"E",label:"Airspace class",opts:[["B","Class B"],["C","Class C"],["D","Class D"],["E","Class E"],["G","Class G"]]},
  {type:"seg",k:"b",val:"0",label:"Altitude band",opts:[["0","1,200 ft AGL or less"],["1","Above 1,200 AGL, below 10,000 MSL"],["2","At or above 10,000 MSL"]]},
  {type:"seg",k:"n",val:"d",label:"Day or night",opts:[["d","Day"],["n","Night"]]}],
  render:v=>{
    const m=mins(v.c,v.b,v.n),cx=280,cy=95,ab=m.clear?26:m.above*0.06,bl=m.clear?26:m.below*0.06,hx=m.hpx;
    let s=Rc(0,0,560,262,SKY);
    s+=P(`M${cx-hx} ${cy-ab} H${cx+hx} V${cy+bl} H${cx-hx}Z`,"none",MG,2,"6 4");
    s+=cloud(cx,cy-ab-14,1.1)+cloud(cx,cy+bl+16,1.1)+cloud(cx-hx-30,cy,0.95)+cloud(cx+hx+30,cy,0.95);
    s+=P(`M${cx-26} ${cy} Q${cx} ${cy-9} ${cx+26} ${cy} Q${cx} ${cy+9} ${cx-26} ${cy}Z`,INK)+P(`M${cx-26} ${cy} l-9 -13 l10 0Z`,INK)+L(cx-4,cy+2,cx+10,cy+11,INK,4);
    if(m.clear){
      s+=T(cx,cy+bl-6,"clear of clouds",{s:11,c:MG,w:600});
    }else{
      s+=T(cx,cy-ab+13,m.above.toLocaleString()+" ft above",{s:11,c:MG,w:600})+T(cx,cy+bl-6,m.below.toLocaleString()+" ft below",{s:11,c:MG,w:600})+T(cx+hx-6,cy-8,m.horiz,{s:11,c:MG,w:600,a:"end"})+T(cx-hx+6,cy-8,m.horiz,{s:11,c:MG,w:600,a:"start"});
    }
    /* visibility bar: 60 px per statute mile */
    const bx=40,by=226;
    s+=L(bx,by,bx+m.vis*60,by,BL,5);
    for(let i=0;i<=m.vis;i++)s+=L(bx+i*60,by-7,bx+i*60,by+7,BL,2)+T(bx+i*60,by+22,String(i),{s:10,c:INK2});
    s+=T(bx,by-14,"flight visibility: "+m.vis+" SM",{s:12,w:600,a:"start",c:BL});
    s+=T(540,252,"not to scale",{s:10,c:INK2,a:"end"});
    const cl=m.clear?"clear of clouds":(m.below.toLocaleString()+" ft below, "+m.above.toLocaleString()+" ft above, "+m.horiz+" horizontal");
    return {svg:svg(560,262,s,"Airplane inside the required cloud clearance box with a flight visibility bar"),
      read:CLSN[v.c]+(v.c==="G"?(v.b==="0"?", 1,200 ft AGL or less":v.b==="1"?", above 1,200 ft AGL, below 10,000 ft MSL":", above 1,200 ft AGL, at or above 10,000 ft MSL")+(v.b==="2"?"":(v.n==="n"?", night":", day")):(v.c==="E"?(v.b==="2"?", at or above 10,000 ft MSL":", below 10,000 ft MSL"):""))+"\nFlight visibility "+m.vis+" SM. Cloud distance: "+cl+".\n"+m.why};
  }})};

/* ---------- Class B and C shelf reader ---------- */
const EL=5000,X0=40,PXNM=15,YT=40,YB=230;
const yOf=a=>YB-(a-EL)*(YB-YT)/7000;
const SH={
 C:{name:"Class C",ring:[[0,5,EL,9000,"90 / SFC"],[5,10,6200,9000,"90 / 62"]],maxr:10,tag:"Example Class C: 5 NM core 90 over SFC, 10 NM shelf 90 over 62. Field elevation 5,000 ft MSL."},
 B:{name:"Class B",ring:[[0,4,EL,10000,"100 / SFC"],[4,8,7000,10000,"100 / 70"],[8,12,9000,10000,"100 / 90"]],maxr:12,tag:"Example Class B, three tiers. Real ones are individually shaped. Field elevation 5,000 ft MSL."}};
function where(t,d,a){
  const S=SH[t];let hit=null;
  for(const r of S.ring){if(d>=r[0]&&d<r[1]&&a>=r[2]&&a<=r[3])hit=r;}
  if(d===S.maxr&&!hit){const r=S.ring[S.ring.length-1];if(a>=r[2]&&a<=r[3])hit=r;}
  const agl=a-EL;
  if(hit){
    if(t==="B")return ["INSIDE Class B ("+hit[4]+")","You need an ATC clearance before you enter, a two way radio, a transponder with Mode C and ADS-B Out. Private pilot certificate, or a student with the 61.95 endorsements. Weather: 3 SM, clear of clouds. Altitude "+a.toLocaleString()+" MSL is "+agl.toLocaleString()+" ft above this field."];
    return ["INSIDE Class C ("+hit[4]+")","Establish two way radio contact before entering (the controller must use your callsign), keep it while inside. Transponder with Mode C and ADS-B Out. Weather: 3 SM, 500 below, 1,000 above, 2,000 horizontal. At or below 2,500 ft AGL within 4 NM of the field: 200 knots maximum."];
  }
  const top=S.ring[0][3];
  if(d<S.maxr+0.01&&a>top&&a<=10000)return ["ABOVE the "+S.name+" ceiling, inside its lateral limits","Not in "+S.name+", so no clearance or radio contact is required by the class. But a transponder with Mode C and ADS-B Out are still required from the ceiling up to 10,000 ft MSL (91.215(b)(4), 91.225(d)(3))."];
  if(a>10000&&agl>2500)return ["At or above 10,000 ft MSL (and above 2,500 ft AGL)","Transponder with Mode C and ADS-B Out are required here by the 10,000 ft rule, whatever the class below you."];
  if(d<S.maxr+0.01){
    const note=t==="B"?" Under a Class B shelf the airspeed limit is 200 knots (91.117(c)).":"";
    return ["UNDER the shelf, outside "+S.name,"You are below the floor, so the class entry rules do not apply."+note+(t==="B"?" You may still be inside the 30 NM Mode C veil, which needs a transponder and ADS-B Out from the surface to 10,000 ft MSL.":" Check the chart for the class of airspace you are actually in.")];
  }
  if(t==="B"&&d<=30&&a<=10000)return ["Outside Class B, inside the 30 NM Mode C veil","No clearance is needed, but a transponder with Mode C and ADS-B Out are required from the surface to 10,000 ft MSL within 30 NM of the Class B primary airport (91.215(b)(2), 91.225(d)(2))."];
  return ["Outside "+S.name+" lateral limits","The "+S.name+" entry rules do not apply here. Look at the chart for the airspace you are in."+(t==="B"?" Beyond 30 NM and below 10,000 ft MSL the veil no longer applies either.":"")];
}
V.shelf={title:"Reading ceiling over floor: Class B and C shelves",draw:h=>mk(h,{controls:[
  {type:"seg",k:"t",val:"C",label:"Airspace",opts:[["C","Class C example"],["B","Class B example"]]},
  {type:"range",k:"d",label:"Distance from airport",min:0,max:32,step:1,val:7,fmt:x=>"  "+x+" NM"},
  {type:"range",k:"a",label:"Your altitude",min:5000,max:12000,step:500,val:7500,fmt:x=>"  "+x.toLocaleString()+" ft MSL"}],
  render:v=>{
    const S=SH[v.t],d=+v.d,a=+v.a,w=where(v.t,d,a);
    let s=Rc(0,0,560,268,SKY)+Rc(0,YB,560,24,GND);
    S.ring.forEach(r=>{const x1=X0+r[0]*PXNM,x2=X0+r[1]*PXNM,yt=yOf(r[3]),yb=r[2]===EL?YB:yOf(r[2]);
      s+=P(`M${x1} ${yt} H${x2} V${yb} H${x1}Z`,"none",v.t==="B"?BL:MG,2.5)+T((x1+x2)/2,yt+16,r[4],{s:11,w:600,c:v.t==="B"?BL:MG});});
    if(v.t==="B")s+=L(X0+30*PXNM,yOf(10000),X0+30*PXNM,YB,WARN,1.5,"5 4")+T(X0+30*PXNM-4,YB-8,"30 NM veil edge",{s:10,c:WARN,a:"end"});
    s+=L(X0,yOf(10000),550,yOf(10000),INK2,1,"2 4")+T(550,yOf(10000)-5,"10,000 ft MSL",{s:10,c:INK2,a:"end"});
    s+=T(X0,YB+17,"airport",{s:10,c:INK2,a:"start"});
    for(let n=5;n<=30;n+=5)s+=L(X0+n*PXNM,YB,X0+n*PXNM,YB+5,INK2,1)+T(X0+n*PXNM,YB+17,String(n),{s:10,c:INK2});
    s+=T(550,YB+17,"NM",{s:10,c:INK2,a:"end"});
    const px=X0+d*PXNM,py=yOf(a),inside=w[0].indexOf("INSIDE")===0;
    s+=Ci(px,py,7,inside?BAD:OK,INK,2);
    s+=T(280,18,S.tag,{s:11,c:INK2});
    return {svg:svg(560,268,s,"Side view of a Class "+v.t+" example with your position"),read:w[0]+"\nPosition: "+d+" NM out, "+a.toLocaleString()+" ft MSL.\n"+w[1]+"\nHow to read a chart label: the top number is the ceiling, the bottom number is the floor, both in hundreds of feet MSL with the last two digits dropped. SFC means the surface."};
  }})};
})();
