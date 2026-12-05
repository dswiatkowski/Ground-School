/* Unit 8 diagrams: weather reports and forecasts. All examples are invented. */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const CC={VFR:OK,MVFR:BL,IFR:BAD,LIFR:MG};
const worse=(a,b)=>["VFR","MVFR","IFR","LIFR"][Math.max(["VFR","MVFR","IFR","LIFR"].indexOf(a),["VFR","MVFR","IFR","LIFR"].indexOf(b))];
const catC=c=>c>3000?"VFR":c>=1000?"MVFR":c>=500?"IFR":"LIFR";
const catV=v=>v>5?"VFR":v>=3?"MVFR":v>=1?"IFR":"LIFR";
const z2=n=>String(((n%24)+24)%24).padStart(2,"0")+"Z";

/* ---------- flight category chart ---------- */
V.wxcat={title:"Flight category: ceiling and visibility",draw:h=>mk(h,{controls:[
 {type:"range",k:"c",label:"Ceiling",min:0,max:4500,step:100,val:1500,fmt:x=>x>=4500?" no ceiling or above 4,000 ft":" "+x.toLocaleString()+" ft AGL"},
 {type:"range",k:"v",label:"Visibility",min:0,max:7,step:0.25,val:4,fmt:x=>" "+(x>=7?"7 or more":x)+" SM"}],
 render:v=>{const X0=70,Y0=14,W=380,H=180,xs=x=>X0+W*clamp(x,0,7)/7,ys=y=>Y0+H-H*clamp(y,0,4500)/4500;
  const vb=[0,1,3,5,7],cb=[0,500,1000,3000,4500],vm=[.5,2,4,6],cm=[250,750,2000,3750];
  let s="";
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const c=worse(catV(vm[i]),catC(cm[j]));
    s+=`<rect x="${R(xs(vb[i]))}" y="${R(ys(cb[j+1]))}" width="${R(xs(vb[i+1])-xs(vb[i]))}" height="${R(ys(cb[j])-ys(cb[j+1]))}" style="fill:${CC[c]};opacity:.55;stroke:${PANEL};stroke-width:1.5"/>`;}
  [0,1,3,5,7].forEach(x=>{s+=T(xs(x),Y0+H+16,x===7?"7+":String(x),{s:11,c:INK2});});
  [0,500,1000,3000].forEach(y=>{s+=T(X0-6,ys(y)+4,y.toLocaleString(),{a:"end",s:11,c:INK2});});
  s+=T(X0+W/2,Y0+H+34,"visibility (statute miles)",{s:11,c:INK2})+T(14,Y0+H/2,"ceiling (ft AGL)",{s:11,c:INK2,rot:-90});
  s+=T(xs(.5),ys(4300),"LIFR",{s:11,w:700})+T(xs(2),ys(4300),"IFR",{s:11,w:700})+T(xs(4),ys(4300),"MVFR",{s:11,w:700})+T(xs(6),ys(4300),"VFR",{s:11,w:700});
  const cv=catC(v.c>=4500?9999:v.c),vv=catV(v.v),res=worse(cv,vv);
  s+=Ci(xs(v.v),ys(v.c),8,"#fff",INK,3)+Ci(xs(v.v),ys(v.c),3,INK);
  return {svg:svg(500,236,s,"Grid of ceiling against visibility coloured by flight category"),
   read:"Ceiling alone: "+cv+". Visibility alone: "+vv+". Flight category: "+res+" (the worse of the two).\nBoundaries: ceiling LIFR below 500, IFR 500 to below 1,000, MVFR 1,000 to 3,000, VFR above 3,000. Visibility LIFR below 1, IFR 1 to below 3, MVFR 3 to 5, VFR above 5. Exactly 3,000 ft or exactly 5 SM is still MVFR."};}})};

/* ---------- TAF timeline ---------- */
const TAFS={
 a:{raw:"TAF KEXA 281120Z 2812/2912 18010KT P6SM SCT060 FM281800 20015G25KT P6SM BKN080 TEMPO 2820/2823 3SM -TSRA BKN030CB FM290300 VRB04KT P6SM FEW100",z:12,len:24,
  base:[[0,6,"VFR","start","Prevailing at the start: wind 180 at 10, visibility more than 6 SM, scattered clouds at 6,000 ft."],[6,15,"VFR","FM1800","FM281800: from 1800Z wind 200 at 15 gusting 25, more than 6 SM, broken at 8,000 ft (the ceiling)."],[15,24,"VFR","FM0300","FM290300: from 0300Z wind variable at 4, more than 6 SM, few clouds at 10,000 ft."]],
  over:[[8,11,"TEMPO","MVFR","TEMPO 2820/2823","Between 2000Z and 2300Z, brief spells (each under an hour) of 3 SM in light rain with thunderstorm, broken cumulonimbus at 3,000 ft. Wind stays as the FM group."]]},
 b:{raw:"TAF AMD KEXB 051530Z 0515/0612 36010KT 2SM -SN BR OVC008 FM051900 33012G20KT 4SM BR BKN015 FM060300 30008KT P6SM SCT040 PROB30 0603/0606 2SM -SN BKN012",z:15,len:21,
  base:[[0,4,"IFR","start","Amended forecast. Prevailing: wind 360 at 10, 2 SM in light snow and mist, overcast at 800 ft."],[4,12,"MVFR","FM1900","FM051900: from 1900Z wind 330 at 12 gusting 20, 4 SM in mist, broken at 1,500 ft."],[12,21,"VFR","FM0300","FM060300: from 0300Z wind 300 at 8, more than 6 SM, scattered at 4,000 ft."]],
  over:[[12,15,"PROB30","IFR","PROB30 0603/0606","A 30 percent chance, between 0300Z and 0600Z, of 2 SM in light snow with a broken ceiling at 1,200 ft."]]},
 c:{raw:"TAF KEXC 150530Z 1506/1606 VRB03KT 1/2SM FG VV002 BECMG 1514/1516 24006KT 5SM BR BKN010 FM151800 25010KT P6SM SCT030",z:6,len:24,
  base:[[0,8,"LIFR","start","Prevailing: wind variable at 3, visibility 1/2 SM in fog, vertical visibility 200 ft."],[8,10,"BECMG","LIFR>MVFR","BECMG 1514/1516","Between 1400Z and 1600Z conditions change gradually to wind 240 at 6, 5 SM in mist, broken at 1,000 ft. (BECMG is in international TAFs and on older tests.)"],[10,12,"MVFR","after BECMG","After 1600Z the new conditions hold: 5 SM in mist, ceiling 1,000 ft."],[12,24,"VFR","FM1800","FM151800: from 1800Z wind 250 at 10, more than 6 SM, scattered at 3,000 ft."]],
  over:[]}};
V.wxtaf={title:"A TAF as a timeline",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"a",opts:[["a","Example A"],["b","Example B"],["c","Example C"]]},{type:"range",k:"e",label:"Your ETA",min:0,max:23,step:1,val:9,fmt:x=>" hour "+x+" of the forecast"}],
 render:v=>{const t=TAFS[v.t],X0=20,W=470,xs=hr=>X0+W*hr/t.len,rowA=60,rowB=112;let s="";
  s+=`<defs><linearGradient id="wxbg"><stop offset="0" style="stop-color:${MG}"/><stop offset="1" style="stop-color:${BL}"/></linearGradient></defs>`;
  s+=T(X0,16,"prevailing (base and FM groups)",{a:"start",s:11,c:INK2})+T(X0,98,"TEMPO, PROB and BECMG on top",{a:"start",s:11,c:INK2});
  t.base.forEach(b=>{const fill=b[2]==="BECMG"?"url(#wxbg)":CC[b[2]];s+=Rc(xs(b[0]),rowA-26,xs(b[1])-xs(b[0]),44,fill,PANEL,3)+T((xs(b[0])+xs(b[1]))/2,rowA-8,b[2]==="BECMG"?"BECMG":b[2],{s:12,w:700,c:"#fff"})+T((xs(b[0])+xs(b[1]))/2,rowA+8,b[3],{s:10,c:"#fff"});});
  t.over.forEach(o=>{s+=Rc(xs(o[0]),rowB-14,xs(o[1])-xs(o[0]),34,CC[o[3]],INK,3).replace('style="','style="stroke-dasharray:5 3;')+T((xs(o[0])+xs(o[1]))/2,rowB+2,o[2],{s:11,w:700,c:"#fff"})+T((xs(o[0])+xs(o[1]))/2,rowB+15,o[3],{s:10,c:"#fff"});});
  for(let hr=0;hr<=t.len;hr+=3)s+=L(xs(hr),138,xs(hr),144,INK2,1)+T(xs(hr),158,z2(t.z+hr),{s:10,c:INK2});
  s+=T(X0+W/2,178,"UTC hours. Bars are coloured by flight category (green VFR, blue MVFR, red IFR, magenta LIFR).",{s:10,c:INK2});
  s+=L(xs(v.e),22,xs(v.e),146,INK,2.5,"3 3")+T(xs(v.e),184+10,"your ETA",{s:11,w:700});
  const hit=t.base.find(b=>v.e>=b[0]&&v.e<b[1]),ov=t.over.filter(o=>v.e>=o[0]&&v.e<o[1]);
  const txt="Raw: "+t.raw+"\nAt "+z2(t.z+v.e)+" ("+v.e+" hours into the forecast): "+(hit?hit[4]:"")+(ov.length?"\nAlso in effect: "+ov.map(o=>o[5]).join(" "):"\nNo TEMPO, PROB or BECMG group covers this time.");
  return {svg:svg(500,206,s,"Timeline of a terminal aerodrome forecast"),read:txt};}})};

/* ---------- winds aloft decoder ---------- */
V.wxwinds={title:"Winds aloft decoder",draw:h=>{
 const box=document.createElement("div"),row=document.createElement("div"),pic=document.createElement("div"),read=document.createElement("div");
 row.className="ctl";row.style.gap="10px";read.className="read";
 const inp=document.createElement("input");inp.type="text";inp.value="7642";inp.setAttribute("aria-label","Winds aloft group");inp.maxLength=7;inp.style.cssText="font-family:monospace;width:7em;padding:4px 6px";
 const sel=document.createElement("select");sel.setAttribute("aria-label","Altitude of the group");[3000,6000,9000,12000,18000,24000,30000,34000,39000].forEach(a=>{const o=document.createElement("option");o.value=a;o.textContent=a.toLocaleString()+" ft";if(a===30000)o.selected=true;sel.append(o);});
 const l1=document.createElement("label");l1.append("Group ",inp);const l2=document.createElement("label");l2.append("Altitude ",sel);row.append(l1,l2);
 const cap=document.createElement("div");cap.className="small muted";cap.textContent="Type a group such as 2715-08, 9900, 7545 or 764252. Examples are invented.";cap.style.marginBottom="8px";
 const upd=()=>{
  const code=inp.value.trim().replace(/\s+/g,""),alt=+sel.value;let out,dir=null,spd=null,lv=false;
  const m=code.match(/^(\d{2})(\d{2})([+-]\d{2}|\d{2})?$/);
  if(!m){out="That is not a winds aloft group. The pattern is four digits for wind, then an optional temperature: 2715-08.";}
  else{const dd=+m[1],ff=+m[2];let lines=[];
   if(dd===99&&ff===0){lv=true;lines.push("9900: light and variable, under 5 knots.");}
   else if(dd>=51&&dd<=86){dir=(dd-50)*10;spd=ff+100;if(ff===99){lines.push("Direction digits "+m[1]+" are more than 36, so subtract 50 from them and add 100 to the speed: "+String(dir).padStart(3,"0")+" degrees true. A speed digit pair of 99 means 199 knots or more.");spd=199;}
    else lines.push("Direction digits "+m[1]+" are more than 36, so the speed is 100 knots or more. Subtract 50: "+(dd-50)+", so "+String(dir).padStart(3,"0")+" degrees true. Add 100 to "+m[2]+": "+spd+" knots.");}
   else if(dd>=1&&dd<=36){dir=dd*10;spd=ff;lines.push("Direction "+m[1]+" tens of degrees: "+String(dir).padStart(3,"0")+" degrees true. Speed "+ff+" knots.");}
   else lines.push("Direction digits "+m[1]+" are not valid (valid: 01 to 36 and 51 to 86, plus 9900).");
   if(m[3]){let sg=m[3];if(/^[+-]/.test(sg)){lines.push("Temperature "+(+sg)+" C (the sign is printed up to 24,000 ft).");if(alt>24000)lines.push("Note: above 24,000 ft the sign is omitted, so a printed sign is unusual here.");}
    else if(alt>24000)lines.push("Temperature: no sign printed, and above 24,000 ft it is always negative, so minus "+(+sg)+" C.");
    else lines.push("A temperature with no sign is not expected at or below 24,000 ft: check the group.");}
   else if(!lv)lines.push(alt<=9000?"No temperature in this group. Low levels show none: no temperature is forecast within 2,500 ft of the station elevation.":"No temperature in this group.");
   if(alt===3000&&m[3])lines.push("A temperature at 3,000 ft is not normally given in these tables.");
   out=lines.join("\n");}
  let s="";if(dir!==null&&spd!==null){const cx=120,cy=100,r=72;s+=Ci(cx,cy,r,PANEL,LINE,1.5)+T(cx,cy-r-6,"N",{s:11,c:INK2})+T(cx+r+10,cy+4,"E",{s:11,c:INK2})+T(cx,cy+r+16,"S",{s:11,c:INK2})+T(cx-r-10,cy+4,"W",{s:11,c:INK2});
   const a=rad(dir),sx=cx+r*Math.sin(a),sy=cy-r*Math.cos(a);s+=A(sx,sy,cx,cy,BL,4)+T(cx+r+40,cy-30,"wind blows from",{a:"start",s:11,c:INK2})+T(cx+r+40,cy-12,String(dir).padStart(3,"0")+" true",{a:"start",s:15,w:700})+T(cx+r+40,cy+12,spd+(spd>=199?"+":"")+" knots",{a:"start",s:15,w:700,c:spd>=100?BAD:INK});}
  else if(lv){s+=Ci(120,100,72,PANEL,LINE,1.5)+T(120,104,"light and variable",{s:13,w:600});}
  else s+=T(120,100,"no wind to draw",{s:12,c:INK2});
  pic.innerHTML=svg(360,200,s,"Wind arrow from the decoded winds aloft group");read.textContent=out;};
 inp.oninput=upd;sel.onchange=upd;box.append(cap,row,pic,read);h.append(box);upd();}};
})();
