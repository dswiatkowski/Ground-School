/* Unit 3 full-depth diagrams: flight instruments */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const YEL="#e3b505";

/* ---------- Airspeed indicator face with arcs and a speed slider ---------- */
const AS={vs0:40,vfe:85,vs1:48,vno:129,vne:163,max:180};
const ang=s=>rad(-150+300*s/AS.max);
const pt=(cx,cy,r,s)=>[cx+r*Math.sin(ang(s)),cy-r*Math.cos(ang(s))];
const arc=(cx,cy,r,s1,s2,col,w)=>{const a=pt(cx,cy,r,s1),b=pt(cx,cy,r,s2),big=(s2-s1)*300/AS.max>180?1:0;return P(`M${R(a[0])} ${R(a[1])} A${r} ${r} 0 ${big} 1 ${R(b[0])} ${R(b[1])}`,"none",col,w);};
V.asiface={title:"Airspeed indicator: arcs and speed limits",draw:h=>mk(h,{controls:[{type:"range",k:"s",label:"Indicated airspeed",min:0,max:180,step:1,val:95,unit:" kt"}],
  render:v=>{const cx=165,cy=135,r=112,s=v.s;let g=Ci(cx,cy,r+4,PANEL,INK,3);
    g+=arc(cx,cy,r-22,AS.vs0,AS.vfe,INK,9)+arc(cx,cy,r-22,AS.vs0,AS.vfe,"#ffffff",5);
    g+=arc(cx,cy,r-9,AS.vs1,AS.vno,OK,7)+arc(cx,cy,r-9,AS.vno,AS.vne,YEL,7);
    const a=pt(cx,cy,r-14,AS.vne),b=pt(cx,cy,r+2,AS.vne);g+=L(a[0],a[1],b[0],b[1],BAD,4);
    for(let k=0;k<=180;k+=20){const p=pt(cx,cy,r-42,k);g+=T(p[0],p[1]+4,k,{s:11,c:INK2});}
    const n=pt(cx,cy,r-26,clamp(s,0,AS.max));g+=L(cx,cy,n[0],n[1],INK,3.5)+Ci(cx,cy,6,INK)+T(cx,cy+46,"KNOTS",{s:11,c:INK2})+T(cx,cy+62,s+" kt",{s:14,w:700});
    const zone=s<AS.vs0?"below Vs0: the airplane is below its stall speed in every configuration":s<AS.vs1?(s<=AS.vfe?"white arc only: flaps allowed, and below the clean stall speed (Vs1)":"stall range"):s<=AS.vfe?"overlap of white and green: flaps allowed, normal operation":s<=AS.vno?"green arc: normal operating range, no flaps":s<=AS.vne?"yellow arc: caution, smooth air only":"beyond the red line: Vne exceeded";
    const key=[[INK,"#ffffff","White arc","Vs0 to Vfe"],[OK,OK,"Green arc","Vs1 to Vno"],[YEL,YEL,"Yellow arc","Vno to Vne"],[BAD,BAD,"Red line","Vne"]];
    let lg=T(325,40,"Sample airplane",{a:"start",s:12,w:600})+T(325,56,"practice values only",{a:"start",s:11,c:INK2});
    key.forEach((k,i)=>{const y=86+i*38;lg+=Rc(325,y-10,22,12,k[1],k[0],2)+T(354,y,k[2],{a:"start",s:12,w:600})+T(354,y+15,k[3],{a:"start",s:11,c:INK2});});
    lg+=T(325,246,"Vs0 "+AS.vs0+"  Vs1 "+AS.vs1+"  Vfe "+AS.vfe,{a:"start",s:11,c:INK2})+T(325,262,"Vno "+AS.vno+"  Vne "+AS.vne,{a:"start",s:11,c:INK2});
    return {svg:svg(540,280,g+lg,"Airspeed indicator face with white, green and yellow arcs and a red line"),read:s+" kt: "+zone+".\nThe bottom of the white arc is Vs0 (stall, landing configuration). The bottom of the green arc is Vs1 (stall, clean). The top of the white arc is Vfe. The top of the green arc is Vno. Vne is the red line. These numbers belong to a made up airplane. Your airplane's numbers are in your POH."};}})};

/* ---------- Compass turning error: where to roll out ---------- */
V.compassturn={title:"Compass turning error: when to roll out",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"n",opts:[["n","Turning to north (360)"],["s","Turning to south (180)"]]},{type:"seg",k:"d",val:"r",opts:[["r","Right turn"],["l","Left turn"]]},{type:"range",k:"lat",label:"Latitude",min:20,max:60,step:1,val:40,unit:"°"}],
  render:v=>{const cx=170,cy=130,r=100,lead=Math.round(15+v.lat/2),tgt=v.t==="n"?0:180,right=v.d==="r";
    /* north: stop short of the heading. south: go past it. */
    const sign=v.t==="n"?(right?-1:1):(right?1:-1);const roll=(tgt+sign*lead+360)%360;
    const pa=a=>[cx+r*Math.sin(rad(a)),cy-r*Math.cos(rad(a))];
    let g=Ci(cx,cy,r+8,PANEL,INK,3);
    [["N",0],["E",90],["S",180],["W",270]].forEach(c=>{const p=[cx+(r-14)*Math.sin(rad(c[1])),cy-(r-14)*Math.cos(rad(c[1]))];g+=T(p[0],p[1]+5,c[0],{s:15,w:700});});
    for(let a=0;a<360;a+=30){const p=pa(a),q=[cx+(r-6)*Math.sin(rad(a)),cy-(r-6)*Math.cos(rad(a))];g+=L(p[0],p[1],q[0],q[1],INK2,1.5);}
    const t=pa(tgt),ro=pa(roll);
    g+=L(cx,cy,t[0],t[1],OK,3)+Ci(t[0],t[1],5,OK)+L(cx,cy,ro[0],ro[1],MG,3,"6 4")+Ci(ro[0],ro[1],6,MG)+Ci(cx,cy,5,INK);
    let lg=T(300,50,"Target heading "+(tgt===0?"360":"180"),{a:"start",s:13,w:700,c:OK})+T(300,74,"Start rolling out when the",{a:"start",s:12,c:INK2})+T(300,90,"compass reads "+String(roll===0?360:roll).padStart(3,"0")+"°",{a:"start",s:15,w:700,c:MG})
      +T(300,128,"15 + half the latitude",{a:"start",s:12,c:INK2})+T(300,144,"= 15 + "+Math.round(v.lat/2)+" = "+lead+"°",{a:"start",s:13,w:600})
      +T(300,182,v.t==="n"?"North: UNdershoot":"South: Overshoot",{a:"start",s:13,w:700})+T(300,198,v.t==="n"?"stop the turn early":"turn past it",{a:"start",s:12,c:INK2});
    return {svg:svg(500,250,g+lg+T(cx,246,"green: target   magenta: roll out here",{s:11,c:INK2}),"Compass rose showing the target heading and the compass reading at which to start the roll out"),
      read:(v.t==="n"?"Turning toward north the compass lags, so the turn is closer to done than it looks. Start the roll out about "+lead+"° BEFORE north, at "+String(roll===0?360:roll).padStart(3,"0")+"°.":"Turning toward south the compass leads, so the turn is not as far along as it looks. Keep turning until the compass has passed south by about "+lead+"°, then roll out at "+String(roll).padStart(3,"0")+"°.")+"\nRule of thumb from the FAA handbook: 15° plus half the latitude. The error is zero on east and west headings and grows toward the poles. In practice, use the heading indicator in the turn and then check it against the compass in steady flight."};}})};

/* ---------- Turn coordinator ---------- */
V.turncoord={title:"Turn coordinator and the ball",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"left",opts:[["lvl","Wings level"],["left","Left, standard rate"],["right","Right, standard rate"],["fast","Right, faster than standard"]]},{type:"seg",k:"b",val:"ok",opts:[["ok","Ball centered"],["in","Ball inside the turn"],["out","Ball outside the turn"]]}],
  render:v=>{const cx=150,cy=125,r=100,tilt={lvl:0,left:-20,right:20,fast:34}[v.t];
    let g=Ci(cx,cy,r,PANEL,INK,3);
    /* marks: horizontal level marks and standard rate marks, drawn as tick lines on both sides */
    g+=L(cx-r+6,cy,cx-r+26,cy,INK,3)+L(cx+r-6,cy,cx+r-26,cy,INK,3)+L(cx-74*Math.cos(rad(20)),cy+74*Math.sin(rad(20)),cx-94*Math.cos(rad(20)),cy+94*Math.sin(rad(20)),INK,3)+L(cx+74*Math.cos(rad(20)),cy+74*Math.sin(rad(20)),cx+94*Math.cos(rad(20)),cy+94*Math.sin(rad(20)),INK,3);
    g+=T(cx-r+16,cy-8,"L",{s:12,w:700})+T(cx+r-16,cy-8,"R",{s:12,w:700})+T(cx,cy-r+28,"2 MIN",{s:11,c:INK2})+T(cx,cy-r+44,"turn coordinator",{s:11,c:INK2});
    g+=`<g transform="translate(${cx} ${cy}) rotate(${tilt})"><path d="M-62 0 H-10 L-4 -6 H4 L10 0 H62" style="fill:none;stroke:${INK};stroke-width:5;stroke-linecap:round"/><path d="M-12 0 L0 -26 L12 0Z" style="fill:${INK}"/></g>`;
    /* inclinometer */
    const bx={ok:0,in:(tilt<0||v.t==="lvl"?-1:1)*30,out:(tilt<0||v.t==="lvl"?1:-1)*30}[v.b];
    g+=Rc(cx-50,cy+62,100,26,PANEL,INK,13)+L(cx-9,cy+62,cx-9,cy+88,INK,2)+L(cx+9,cy+62,cx+9,cy+88,INK,2)+Ci(cx+bx*1.0,cy+76,9,v.b==="ok"?OK:BAD,INK,2);
    const rate={lvl:"No turn",left:"Left turn at 3° per second",right:"Right turn at 3° per second",fast:"Right turn faster than 3° per second"}[v.t];
    const coord=v.b==="ok"?"Coordinated.":(v.t==="lvl"?"Ball off center in straight flight: the airplane is slipping or skidding with a wing low or rudder out of trim.":(v.b==="in"?"Slip: ball on the inside of the turn. Not enough rate for the bank. Step on the ball: more rudder on the low wing side, or ease the bank.":"Skid: ball on the outside of the turn. Too much rate for the bank. Step on the ball: less rudder on that side, or add bank."));
    const lg=T(310,60,rate,{a:"start",s:13,w:700})+T(310,84,v.t==="lvl"?"":v.t==="fast"?"360° in under 2 minutes":"360° in 2 minutes",{a:"start",s:12,c:INK2})+T(310,130,"The little airplane shows",{a:"start",s:12,c:INK2})+T(310,146,"RATE of turn, not bank angle.",{a:"start",s:12,c:INK2})+T(310,190,"Ball: "+(v.b==="ok"?"centered":v.b==="in"?"inside":"outside"),{a:"start",s:13,w:700,c:v.b==="ok"?OK:BAD});
    return {svg:svg(500,250,g+lg,"Turn coordinator face with miniature airplane and inclinometer ball"),read:rate+". "+coord+"\nThe turn coordinator senses roll first and then settles on rate of turn. The lower mark on each side is a standard rate turn, 3° per second, a full circle in 2 minutes. Direction of the turn comes from the miniature airplane. Quality of the turn comes from the ball."};}})};
})();
