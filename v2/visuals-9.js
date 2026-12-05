/* Unit 9 full-depth diagrams: performance, weight and balance. All numbers are illustrative sample data. */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const fmt=n=>Math.round(n).toLocaleString("en-US");

/* Takeoff distance factor demonstrator */
V.tofactors={title:"What stretches the takeoff roll (illustrative)",draw:h=>mk(h,{controls:[
  {type:"range",k:"w",label:"Weight, percent of maximum",min:70,max:100,step:1,val:100,unit:" %"},
  {type:"range",k:"d",label:"Density altitude",min:0,max:12000,step:500,val:0,fmt:x=>" "+fmt(x)+" ft"},
  {type:"range",k:"v",label:"Wind along runway",min:-10,max:20,step:1,val:0,fmt:x=>x>=0?" headwind "+x+" kt":" TAILWIND "+(-x)+" kt"},
  {type:"range",k:"s",label:"Runway slope",min:-2,max:3,step:.5,val:0,fmt:x=>x>0?" upslope "+x+" %":x<0?" downslope "+(-x)+" %":" level"},
  {type:"seg",k:"f",val:"paved",opts:[["paved","Dry paved"],["dry","Dry grass"],["soft","Soft grass"]]}],
  render:v=>{const base=800,f={w:Math.pow(v.w/100,2),d:1+.10*v.d/1000,wind:Math.pow((55-v.v)/55,2),s:clamp(1+.08*v.s,.7,2),f:{paved:1,dry:1.15,soft:1.3}[v.f]};
    const rows=[["Weight",f.w],["Density altitude",f.d],["Wind",f.wind],["Slope",f.s],["Surface",f.f]],tot=rows.reduce((a,r)=>a*r[1],1),sc=45,x0=150;
    let s=T(10,16,"Each bar is a multiplier on the ground roll (1.0 is the baseline)",{a:"start",s:11,c:INK2});
    rows.forEach((r,i)=>{const y=30+i*30,w=clamp(r[1]*sc,2,240),c=r[1]>1.005?BAD:r[1]<.995?OK:INK2;s+=T(10,y+16,r[0],{a:"start",s:12})+Rc(x0,y+3,w,18,c,null,3)+T(x0+w+6,y+17,"×"+r[1].toFixed(2),{a:"start",s:12,c});});
    s+=L(x0+sc,26,x0+sc,184,LINE,1,"3 3")+T(10,206,"Result",{a:"start",s:13,w:600})+Rc(x0,190,clamp(tot*sc,2,240),22,tot>1.005?BAD:OK,null,3)+T(x0+clamp(tot*sc,2,240)+6,206,"×"+tot.toFixed(2)+"  =  "+fmt(base*tot)+" ft",{a:"start",s:13,w:600});
    return {svg:svg(560,226,s,"Bars showing how weight, density altitude, wind, slope and surface multiply the takeoff ground roll"),
      read:"Illustrative model, not any airplane. Baseline: 800 ft ground roll at maximum weight, sea level, standard temperature, no wind, level dry pavement.\nWeight: distance rises with about the square of weight (10 percent more weight gives about 21 percent more distance).\nDensity altitude: about 10 percent per 1,000 ft.\nWind: distance varies with the square of the groundspeed needed, using a 55 kt liftoff speed (a 10 percent headwind cuts about 19 percent, a 10 percent tailwind adds about 21 percent).\nSlope: about 8 percent per 1 percent of gradient. Grass: +15 percent dry, +30 percent soft.\nFor a real flight, use your POH chart and its notes."};}})};

/* Weight shift calculator */
V.wbshift={title:"Weight shift calculator (sample airplane)",draw:h=>mk(h,{controls:[
  {type:"range",k:"w",label:"Total weight",min:1500,max:2600,step:50,val:2200,unit:" lb"},
  {type:"range",k:"c",label:"CG before",min:36,max:48,step:.1,val:44,fmt:x=>" "+x.toFixed(1)+" in"},
  {type:"range",k:"m",label:"Weight moved",min:0,max:150,step:5,val:80,unit:" lb"},
  {type:"range",k:"a",label:"Moved from station",min:30,max:125,step:1,val:95,unit:" in"},
  {type:"range",k:"b",label:"Moved to station",min:30,max:125,step:1,val:73,unit:" in"}],
  render:v=>{const d=v.m*(v.b-v.a)/v.w,n=v.c+d,fw=37,af=47,X=c=>40+(c-34)*(440/16),ok=n>=fw&&n<=af;
    let s=Rc(X(fw),50,X(af)-X(fw),40,"var(--ok-soft)",OK,4)+L(40,110,480,110,INK,1.5);[34,38,42,46,50].forEach(c=>s+=L(X(c),106,X(c),114,INK,1.5)+T(X(c),130,c,{s:11,c:INK2}));
    s+=T(X(fw),44,"forward limit "+fw,{s:11,c:OK})+T(X(af),44,"aft limit "+af,{s:11,c:OK})+T(260,152,"center of gravity, inches aft of datum",{s:11,c:INK2});
    s+=Ci(X(v.c),100,7,"none",INK2,2.5)+T(X(v.c),84,"before",{s:11,c:INK2});
    if(Math.abs(X(n)-X(v.c))>14)s+=A(X(v.c),74,X(n),74,d>0?BAD:BL,2.5);
    s+=Ci(X(n),100,7,ok?OK:BAD,PANEL,2)+T(X(n),66,"after "+n.toFixed(2),{s:12,w:600,c:ok?OK:BAD});
    return {svg:svg(520,170,s,"Center of gravity scale with the position before and after the weight is moved"),
      read:"Weight moved ÷ total weight = change in CG ÷ distance moved\nChange in CG = "+v.m+" × ("+v.b+" - "+v.a+") ÷ "+v.w+" = "+d.toFixed(2)+" in "+(d>0.005?"(aft)":d<-0.005?"(forward)":"(no change)")+"\nNew CG = "+v.c.toFixed(1)+" + ("+d.toFixed(2)+") = "+n.toFixed(2)+" in. "+(ok?"Inside the sample limits of 37 to 47 in.":n<fw?"FORWARD of the sample limit.":"AFT of the sample limit.")+"\nTotal weight does not change when weight is only moved. Sample numbers for practice only."};}})};

/* Interpolation helper */
V.interp={title:"Interpolating between two table rows",draw:h=>mk(h,{controls:[
  {type:"range",k:"p",label:"Value in the 2,000 ft row",min:500,max:3000,step:5,val:1105,unit:" ft"},
  {type:"range",k:"q",label:"Value in the 4,000 ft row",min:500,max:3000,step:5,val:1430,unit:" ft"},
  {type:"range",k:"x",label:"Your pressure altitude",min:2000,max:4000,step:100,val:3000,unit:" ft"}],
  render:v=>{const t=(v.x-2000)/2000,y=v.p+t*(v.q-v.p),X=a=>70+(a-2000)/2000*400,Y=d=>190-(d-500)/2500*160;
    let s=L(70,190,490,190,INK,1.2)+L(70,190,70,24,INK,1.2)+L(X(2000),Y(v.p),X(4000),Y(v.q),INK2,2)+L(X(v.x),190,X(v.x),Y(y),MG,1.5,"4 4")+L(70,Y(y),X(v.x),Y(y),MG,1.5,"4 4");
    s+=Ci(X(2000),Y(v.p),6,BL)+Ci(X(4000),Y(v.q),6,BL)+Ci(X(v.x),Y(y),7,MG,PANEL,2)+T(X(2000),206,"2,000 ft",{s:11,c:INK2})+T(X(4000),206,"4,000 ft",{s:11,c:INK2})+T(X(v.x),222,"your altitude "+fmt(v.x),{s:11,c:MG})
      +T(X(2000)+8,Y(v.p)-10,fmt(v.p),{s:11,c:BL,a:"start"})+T(X(4000)-8,Y(v.q)-10,fmt(v.q),{s:11,c:BL,a:"end"})+T(X(v.x),Y(y)-12,fmt(y),{s:13,w:600,c:MG});
    return {svg:svg(520,232,s,"Straight line between two table values with the interpolated point marked"),
      read:"Fraction of the way = ("+fmt(v.x)+" - 2,000) ÷ (4,000 - 2,000) = "+t.toFixed(2)+"\nAnswer = "+fmt(v.p)+" + "+t.toFixed(2)+" × ("+fmt(v.q)+" - "+fmt(v.p)+") = "+fmt(y)+" ft\nSame method for temperature. For both at once, interpolate twice: first along one variable in two rows, then between those two results. Sample numbers only."};}})};
})();
