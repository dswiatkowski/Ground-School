/* Unit 10 full-depth diagrams: navigation */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const p3=n=>String(((Math.round(n)%360)+360)%360||360).padStart(3,"0");

/* True course to compass heading stepper */
V.hdgstep={title:"True course to compass heading",draw:h=>mk(h,{controls:[
  {type:"range",k:"tc",label:"True course",min:0,max:355,step:5,val:90,fmt:x=>" "+p3(x)+"°"},
  {type:"range",k:"wca",label:"Wind correction (+ right, - left)",min:-20,max:20,step:1,val:-5,fmt:x=>" "+(x>0?"+":"")+x+"°"},
  {type:"range",k:"var",label:"Variation (+ east, - west)",min:-15,max:15,step:1,val:8,fmt:x=>" "+Math.abs(x)+"° "+(x>0?"E":x<0?"W":"")},
  {type:"range",k:"dev",label:"Deviation from the card",min:-5,max:5,step:1,val:2,fmt:x=>" "+(x>0?"+":"")+x+"°"}],
  render:v=>{const th=v.tc+v.wca,mh=th-v.var,ch=mh+v.dev;
    const rows=[["TC","True course",v.tc,"from the chart","start"],["TH","True heading",th,(v.wca>=0?"plus ":"minus ")+Math.abs(v.wca)+"° wind correction",""],["MH","Magnetic heading",mh,(v.var>=0?"minus ":"plus ")+Math.abs(v.var)+"° "+(v.var>=0?"east":"west")+" variation",""],["CH","Compass heading",ch,(v.dev>=0?"plus ":"minus ")+Math.abs(v.dev)+"° deviation",""]];
    let s="";rows.forEach((r,i)=>{const y=14+i*52,cur=p3(r[2]);
      s+=Rc(10,y,540,42,i===3?"var(--ok-soft)":PANEL,i===3?OK:LINE,6)+T(30,y+26,r[0],{s:15,w:700,a:"start",c:i===3?OK:BL})+T(70,y+26,r[1],{s:12,a:"start",c:INK2})+T(330,y+27,cur+"°",{s:20,w:700})+T(540,y+26,r[3],{s:11,a:"end",c:INK2});
});
    s+=T(280,236,"Order: True, Variation, Magnetic, Deviation, Compass. East is least, west is best.",{s:11,c:INK2});
    return {svg:svg(560,248,s,"Four steps from true course to compass heading with running totals"),read:"TC "+p3(v.tc)+"  to  TH "+p3(th)+"  to  MH "+p3(mh)+"  to  CH "+p3(ch)+"\nWind correction is applied first, in true degrees. Variation turns true into magnetic: subtract east, add west. Deviation, from the compass correction card, turns magnetic into what the compass should read."};}})};

/* Time zone converter */
const ZN={E:["Eastern",5],C:["Central",6],M:["Mountain",7],P:["Pacific",8]};
const hhmm=m=>{m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+String(m%60).padStart(2,"0");};
V.tzconv={title:"Local time and UTC",draw:h=>mk(h,{controls:[
  {type:"seg",k:"z",val:"M",opts:Object.keys(ZN).map(k=>[k,ZN[k][0]])},
  {type:"seg",k:"d",val:0,opts:[[0,"Standard time"],[1,"Daylight time"]]},
  {type:"range",k:"t",label:"Local time",min:0,max:1410,step:30,val:570,fmt:x=>" "+hhmm(x)}],
  render:v=>{const off=ZN[v.z][1]-v.d,utc=v.t+off*60,day=utc>=1440?"next day":"same day";
    const rows=[["UTC",utc]].concat(Object.keys(ZN).map(k=>[ZN[k][0],utc-(ZN[k][1]-v.d)*60]));
    let s=T(280,20,"You are on "+ZN[v.z][0]+" "+(v.d?"daylight":"standard")+" time, UTC minus "+off+" hours",{s:12,c:INK2});
    rows.forEach((r,i)=>{const x=20+i*108,hl=i===0;s+=Rc(x,36,98,70,hl?"var(--ok-soft)":PANEL,hl?OK:LINE,8)+T(x+49,58,r[0],{s:12,w:600,c:hl?OK:INK2})+T(x+49,90,hhmm(r[1])+(hl?"Z":""),{s:22,w:700});});
    s+=T(280,134,"UTC = local + "+off+" hours.   Local = UTC - "+off+" hours.",{s:12});
    s+=T(280,156,utc>=1440?"The UTC time is on the next calendar day.":(utc<0?"The UTC time is on the previous calendar day.":"UTC and local are on the same calendar day."),{s:11,c:INK2});
    return {svg:svg(560,172,s,"Local times converted to UTC and the four US zones"),read:ZN[v.z][0]+" "+(v.d?"daylight":"standard")+" "+hhmm(v.t)+" is "+hhmm(utc)+"Z ("+day+").\nDaylight time moves the offset one hour closer to UTC: Mountain is 7 hours behind UTC in winter and 6 hours behind in summer."};}})};

/* VOR orientation: OBS, needle, flag -> radial */
const quad=r=>{r=((r%360)+360)%360;return ["north","northeast","east","southeast","south","southwest","west","northwest"][Math.round(r/45)%8];};
V.vorfix={title:"Where am I? OBS, needle and flag",draw:h=>mk(h,{controls:[
  {type:"range",k:"o",label:"OBS course",min:0,max:355,step:5,val:90,fmt:x=>" "+p3(x)},
  {type:"seg",k:"f",val:"FROM",opts:[["FROM","FROM flag"],["TO","TO flag"]]},
  {type:"range",k:"d",label:"Needle (dots, + right, - left)",min:-5,max:5,step:1,val:0,fmt:x=>" "+(x>0?"+":"")+x+" dots"}],
  render:v=>{const dev=2*v.d,rad0=v.f==="FROM"?v.o-dev:v.o+180+dev,r=((rad0%360)+360)%360,cx=140,cy=120,rr=86;
    const ax=cx+rr*.78*Math.sin(rad(r)),ay=cy-rr*.78*Math.cos(rad(r)),ox=Math.sin(rad(v.o)),oy=-Math.cos(rad(v.o));
    let s=Ci(cx,cy,rr,PANEL,LINE);["N","E","S","W"].forEach((c,i)=>s+=T(cx+(rr+12)*Math.sin(i*Math.PI/2),cy-(rr+12)*Math.cos(i*Math.PI/2)+4,c,{s:11,c:INK2}));
    s+=L(cx,cy,cx+rr*Math.sin(rad(r)),cy-rr*Math.cos(rad(r)),BL,1.5,"4 3")+Rc(cx-5,cy-5,10,10,MG,MG,1)+T(cx,cy+22,"station",{s:10,c:MG})+Ci(ax,ay,7,OK,INK,1.5)+T(ax,ay-12,"you",{s:10,c:OK,w:600});
    const ix=400,iy=120;s+=Ci(ix,iy,78,PANEL,LINE,2)+T(ix,iy-52,"OBS "+p3(v.o),{s:13,w:700})+L(ix-50,iy,ix+50,iy,LINE,1);
    for(let i=-5;i<=5;i++)if(i)s+=Ci(ix+i*12,iy,3,"none",INK2,1.5);
    s+=Ci(ix,iy,4,"none",INK2,1.5)+L(ix+clamp(v.d,-5,5)*12,iy-34,ix+clamp(v.d,-5,5)*12,iy+34,INK,3)+T(ix,iy+58,v.f,{s:13,w:700,c:v.f==="FROM"?WARN:OK})+T(ix,iy+100,"2° per dot, 5 dots each side = full scale",{s:10,c:INK2});
    return {svg:svg(560,238,s,"Compass with station and aircraft, and a VOR indicator"),read:"You are on the "+p3(r)+" radial, "+quad(r)+" of the station"+(Math.abs(v.d)>=5?" (needle full scale: at least 10° from the OBS course, so this is the nearest it could be)":"")+".\nRule: with FROM, the radial is the OBS course, minus 2° per dot of right needle, plus 2° per dot of left needle. With TO, start from the reciprocal of the OBS course and reverse that. Heading does not matter."};}})};

/* Airport data block decoder */
const BLK=[["SAMPLE FLD","The airport name. Blue ink here means a control tower. Magenta means no tower. All the data in the block takes the same color."],["CT 118.9 ★","CT is control tower, followed by the tower frequency. The star means part time: the tower is not staffed around the clock. The Chart Supplement lists the hours."],["ATIS 120.3","The ATIS frequency, when the airport has one. Tune it before you call the tower."],["5885","Field elevation in feet above mean sea level."],["L","Lighting. L means lighting is available sunset to sunrise. A star in front, as in *L, means limited lighting (for example part time or pilot controlled). A dash means none."],["100","Longest runway, in hundreds of feet. 100 means 10,000 ft. A reading of 72 would mean 7,200 ft. The last two digits are dropped, using 70 as the rounding point (5,870 ft shows as 59, 5,869 ft shows as 58)."],["122.95","A UNICOM or other advisory frequency. The same frequency with a C in a circle marks the CTAF, the frequency to use for traffic advisories when the tower is closed."],["RP 18","Runway patterns that are not left traffic. RP 18 means right traffic on runway 18. It appears at the bottom of the block."]];
V.aptblock={title:"Decoding an airport data block",draw:h=>{let sel=1;const row=document.createElement("div"),read=document.createElement("div");row.className="ctl";row.style.gap="6px";read.className="read";
  const upd=()=>{[...row.children].forEach((b,i)=>b.setAttribute("aria-pressed",i===sel));read.textContent=BLK[sel][0]+"\n"+BLK[sel][1];};
  BLK.forEach((m,i)=>{const b=document.createElement("button");b.type="button";b.className="btn quiet sm mono";b.textContent=m[0];b.onclick=()=>{sel=i;upd();};row.append(b);});
  const st=document.createElement("style");st.textContent='.vis .ctl button.mono[aria-pressed="true"]{background:var(--blue);color:#fff;border-color:var(--blue)}';
  const cap=document.createElement("div");cap.className="small muted";cap.textContent="A made up example, not a real airport. Tap each piece.";cap.style.marginBottom="8px";h.append(st,cap,row,read);upd();}};
})();
