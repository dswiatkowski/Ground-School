/* Unit 6 full-depth diagrams: airport signs, taxi wind control positions */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;

const SG={
 mand:["Mandatory instruction sign","White on red. It marks an entrance to a runway or critical area, or an area you may not enter. Examples: a runway holding position sign ('15-33'), 'APCH' or 'DEP' for a runway approach or departure area, 'ILS', and NO ENTRY. Do not pass it without ATC clearance (or, at a non towered airport, until you have confirmed it is clear).","#c8202f","#ffffff",null,"15-33"],
 loc:["Location sign","Yellow on black, with a yellow border. It tells you where you are: the taxiway or runway you are on. 'Black square, you are there.'","#111111","#f5c518","#f5c518","B"],
 dir:["Direction sign","Black on yellow, with arrows. It shows the taxiways ahead and which way to turn for each, usually placed on the left before the intersection and arranged clockwise as seen from the pilot's left. A runway exit sign is also a direction sign.","#f5c518","#111111",null,"← A   C →"],
 dest:["Destination sign","Black on yellow. It shows the way to a place on the airport: a runway number for outbound traffic, or names like APRON, CARGO, FUEL and TERM for inbound traffic, with an arrow for the turn.","#f5c518","#111111",null,"9-27 →"],
 info:["Information sign","Black on yellow. It gives information such as an area that cannot be seen from the tower, radio frequencies to use, or noise abatement procedures.","#f5c518","#111111",null,"NO TWR VIEW"],
 dist:["Runway distance remaining sign","White numerals on black. It shows the landing distance remaining in thousands of feet. The '1' sign is at least 950 ft from the runway end. A '4' means 4,000 ft left.","#111111","#ffffff",null,"3"]
};
V.signs={title:"Airport signs: the six types and their colors",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"mand",opts:Object.keys(SG).map(k=>[k,SG[k][0].replace(" sign","")])}],
  render:v=>{const g=SG[v.s];
    const body=Rc(150,50,200,80,g[2],g[4]||"#000000",6)+(g[4]?Rc(156,56,188,68,"none",g[4],4):"")+T(250,102,g[5],{s:g[5].length>6?24:36,w:700,c:g[3]});
    const s=T(250,24,g[0],{s:14,w:600})+body+T(250,160,"background: "+({"#c8202f":"red","#111111":"black","#f5c518":"yellow"})[g[2]]+"   text: "+({"#ffffff":"white","#f5c518":"yellow","#111111":"black"})[g[3]],{s:12,c:INK2});
    return {svg:svg(500,180,s,"An airport sign drawn in its colors"),read:g[0]+"\n"+g[1]};}})};

const TW=n=>((n%360)+360)%360;
V.taxiwind={title:"Taxiing in wind: where to hold the controls",draw:h=>mk(h,{controls:[{type:"range",k:"w",label:"Wind comes from",min:0,max:355,step:5,val:45,fmt:x=>"  "+(x===0?"dead ahead":x===180?"dead astern":x<180?x+"° right of the nose":(360-x)+"° left of the nose")}],
  render:v=>{const w=TW(v.w),sn=Math.sin(rad(w)),cs=Math.cos(rad(w)),cx=150,cy=125;
    const cross=Math.abs(Math.abs(sn)-1)<0.26&&Math.abs(cs)<0.27;
    const head=cs>0,tailw=cs<0;
    // upwind wing: right if wind from right (sn>0)
    const upR=sn>=0;
    let ailUp,elev,note;
    if(cross){ailUp=null;elev="neutral";note="Nosewheel airplane in a direct crosswind: the Airplane Flying Handbook says rudder pressure is normally all that is needed. Keep ailerons and elevator neutral.";}
    else if(head){ailUp=upR?"R":"L";elev="neutral";note="Quartering headwind: hold the UPWIND aileron UP (turn the yoke into the wind). In a nosewheel airplane keep the elevator neutral. The wind is trying to get under the upwind wing from the front, and this holds it down.";}
    else{ailUp=upR?"L":"R";elev="down";note="Quartering tailwind: hold the UPWIND aileron DOWN (turn the yoke away from the wind) and the ELEVATOR DOWN (yoke forward). The wind coming from behind can lift the tail and the upwind wing. This is the most critical case.";}
    const surf=(side)=>{if(ailUp===null)return "neutral";return ailUp===side?"UP":"DOWN";};
    const col=t=>t==="UP"?BL:t==="DOWN"?BAD:INK2;
    const rS=surf("R"),lS=surf("L");
    let s=Rc(0,0,500,250,"var(--panel2)","none");
    // airplane, nose up
    s+=P(`M${cx-4} ${cy-52} Q${cx} ${cy-62} ${cx+4} ${cy-52} L${cx+5} ${cy+42} L${cx+14} ${cy+54} L${cx-14} ${cy+54} L${cx-5} ${cy+42}Z`,INK,INK)+Rc(cx-62,cy-16,124,22,INK,INK,3)+Rc(cx-22,cy+40,44,10,INK,INK,2);
    s+=T(cx,cy-68,"nose",{s:10,c:INK2});
    s+=Rc(cx+36,cy-4,26,8,rS==="UP"?BL:rS==="DOWN"?BAD:LINE,"none")+Rc(cx-62,cy-4,26,8,lS==="UP"?BL:lS==="DOWN"?BAD:LINE,"none");
    s+=T(cx+72,cy+4,"R ail. "+rS,{s:11,w:600,c:col(rS),a:"start"})+T(cx-72,cy+4,"L ail. "+lS,{s:11,w:600,c:col(lS),a:"end"});
    s+=T(cx,cy+84,"elevator "+elev,{s:11,w:600,c:elev==="down"?BAD:INK2});
    // wind arrow from source toward center
    const r1=112,r2=62,x1=cx+r1*sn,y1=cy-r1*cs,x2=cx+r2*sn,y2=cy-r2*cs;
    s+=A(x1,y1,x2,y2,MG,4)+T(clamp(x1+(sn>=0?6:-6),24,276),clamp(y1+(cs>0?-6:14),14,236),"wind",{s:12,w:600,c:MG,a:sn>=0?"start":"end"});
    // yoke panel
    const yx=390,yy=110,tilt=ailUp===null?0:(ailUp==="R"?30:-30);
    s+=`<g transform="rotate(${tilt} ${yx} ${yy})">`+Ci(yx,yy,40,"none",INK,3)+L(yx-40,yy,yx+40,yy,INK,3)+L(yx,yy,yx,yy+40,INK,3)+`</g>`;
    s+=T(yx,yy-52,"yoke",{s:12,w:600})+T(yx,yy+66,(ailUp===null?"level":ailUp==="R"?"turned right":"turned left")+(elev==="down"?", pushed forward":", neutral fore and aft"),{s:11,c:INK2});
    return {svg:svg(500,250,s,"Top view of an airplane with the wind direction and control positions"),read:note};}})};
})();
