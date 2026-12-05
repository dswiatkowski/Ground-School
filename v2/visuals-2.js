/* Unit 1 full-depth diagrams */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,plane,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;
const foil=(x,y,rot,fill,scale)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale||1})">`+P("M-80 0 C-60 -30 20 -26 85 0 C20 8 -60 10 -80 0Z",fill||BL,INK)+"</g>";

V.aoapitch={title:"Pitch attitude, flight path and angle of attack",draw:h=>mk(h,{controls:[{type:"range",k:"p",label:"Pitch attitude (nose vs horizon)",min:-15,max:25,val:8,unit:"°"},{type:"range",k:"f",label:"Flight path (where it is going)",min:-15,max:15,val:0,unit:"°"}],
  render:v=>{const a=v.p-v.f,st=a>16,cx=250,cy=125,fp=rad(-v.f);
    const s=Rc(0,0,500,250,SKY)+L(0,cy,500,cy,INK2,1,"6 5")+T(470,cy-6,"horizon",{s:11,c:INK2})
      +A(cx,cy,cx+150*Math.cos(fp),cy+150*Math.sin(fp),OK,3)+T(cx+165*Math.cos(fp),cy+165*Math.sin(fp)+4,"flight path",{c:OK,s:11,w:600,a:"start"})
      +A(cx-190*Math.cos(fp),cy-190*Math.sin(fp),cx-100*Math.cos(fp),cy-100*Math.sin(fp),MG,2.5)+T(cx-200*Math.cos(fp),cy-200*Math.sin(fp)-8,"relative wind",{c:MG,s:11,w:600,a:"start"})
      +plane(cx,cy,-v.p)+L(cx,cy,cx+120*Math.cos(rad(-v.p)),cy+120*Math.sin(rad(-v.p)),st?BAD:BL,2,"3 3")+T(cx+130*Math.cos(rad(-v.p)),cy+130*Math.sin(rad(-v.p))-6,"where the nose points",{c:st?BAD:BL,s:11,a:"start"});
    return {svg:svg(500,250,s,"Airplane with pitch, flight path and relative wind"),
      read:"Pitch "+v.p+"°  minus  flight path "+v.f+"°  =  angle of attack "+a+"°"+(st?"   STALLED":a<0?"   (negative: the wing is pushing down)":"")+"\n"+(st?"The nose can be level or even below the horizon and the wing is still stalled, because the airplane is sinking. Angle of attack is measured against the relative wind, never against the horizon.":v.p>12&&a<10?"Nose high and climbing: the angle of attack is modest because the airplane is actually going where it points.":"Try pitch 5 with flight path minus 13: a nearly level nose, a steep sink, and a stalled wing.")+"\n(Simplified: wing incidence is ignored, and 16° is used as the critical angle.)"};}})};

V.liftlab={title:"Lift laboratory: airspeed and angle of attack",draw:h=>mk(h,{controls:[{type:"range",k:"v",label:"Airspeed",min:40,max:140,step:2,val:100,unit:" kt"},{type:"range",k:"a",label:"Angle of attack",min:0,max:20,val:4,unit:"°"}],
  render:v=>{const cl=a=>a<=16?(a+2)/18:Math.max(.5,1-(a-16)*.1),ratio=cl(v.a)/cl(4)*Math.pow(v.v/100,2),st=v.a>16,need=Math.round(100*Math.sqrt(cl(4)/cl(Math.min(v.a,16)))),hgt=clamp(ratio*90,2,190);
    const s=foil(150,120,-v.a,st?BAD:BL)+A(20,200,100,200,INK2,2)+T(60,218,v.v+" kt",{s:12})
      +Rc(330,210-90,50,90,INK2)+T(355,228,"weight",{s:11})+Rc(400,210-hgt,50,hgt,ratio>1.03?OK:ratio<.97?BAD:BL)+T(425,228,"lift",{s:11})+L(310,120,470,120,INK,1,"4 4")
      +T(390,24,Math.round(ratio*100)+"% of weight",{w:600,s:15,c:ratio>1.03?OK:ratio<.97?BAD:BL});
    return {svg:svg(500,236,s,"Airfoil with lift and weight bars"),
      read:(st?"Past the critical angle: the wing is stalled and lift has collapsed, whatever the airspeed.":ratio>1.03?"Lift exceeds weight: the flight path curves upward.":ratio<.97?"Lift is less than weight: the airplane sinks until you add angle of attack or airspeed.":"Lift equals weight: level flight.")
      +"\nAt "+Math.min(v.a,16)+"° this wing needs about "+need+" kt to hold level flight. At the critical angle (16°) it needs about "+Math.round(100*Math.sqrt(cl(4)/cl(16)))+" kt: that is the stall speed for this weight.\nLift grows with the SQUARE of airspeed: double the speed, four times the lift at the same angle. (Illustrative model, not a real airplane.)"};}})};

V.dragcurve={title:"The drag curve",draw:h=>mk(h,{controls:[{type:"range",k:"v",label:"Airspeed",min:45,max:140,val:75,unit:" kt"}],
  render:v=>{const X=s=>50+(s-40)*4.2,Y=d=>220-d*.95,dp=s=>50*Math.pow(s/75,2),di=s=>50*Math.pow(75/s,2);let p="",i="",t="";
    for(let s=45;s<=140;s+=2.5){p+=(p?" L":"M")+X(s)+" "+Y(dp(s));i+=(i?" L":"M")+X(s)+" "+Y(di(s));t+=(t?" L":"M")+X(s)+" "+Y(Math.min(215,dp(s)+di(s)));}
    const s=L(50,220,480,220,INK,1)+L(50,220,50,20,INK,1)+P(p,"none",MG,2)+P(i,"none",BL,2)+P(t,"none",INK,3)
      +T(455,Y(dp(132))+2,"parasite",{c:MG,s:11})+T(108,Y(di(50))+14,"induced",{c:BL,s:11})+T(300,40,"total drag",{w:600,s:12})
      +L(X(75),220,X(75),Y(100),OK,1,"4 3")+T(X(75),Y(100)-8,"L/D max: best glide",{c:OK,s:11,w:600})
      +L(X(v.v),220,X(v.v),Y(Math.min(215,dp(v.v)+di(v.v))),INK2,1)+Ci(X(v.v),Y(Math.min(215,dp(v.v)+di(v.v))),6,INK,PANEL,2)+Ci(X(v.v),Y(dp(v.v)),4,MG)+Ci(X(v.v),Y(di(v.v)),4,BL)
      +T(265,238,"airspeed",{s:11,c:INK2})+T(36,120,"drag",{s:11,c:INK2,rot:-90});
    const tot=Math.round(dp(v.v)+di(v.v));
    return {svg:svg(500,244,s,"Parasite, induced and total drag against airspeed"),
      read:"At "+v.v+" kt: parasite "+Math.round(dp(v.v))+", induced "+Math.round(di(v.v))+", total "+tot+" (relative units)\n"+(v.v<70?"Slower than best glide: induced drag dominates, so total drag rises as you slow. A little slower still, below the minimum power speed, holding altitude takes MORE power the slower you fly. That is the region of reversed command, or the back side of the power curve.":v.v>82?"Faster than best glide: parasite drag dominates and rises with the square of speed.":"Near minimum total drag. Here the wing gives the most lift for the least drag, so an engine out glide covers the most distance.")};}})};

V.glide={title:"Glide distance",draw:h=>mk(h,{controls:[{type:"range",k:"h",label:"Height above ground",min:500,max:10000,step:500,val:4000,fmt:x=>" "+x.toLocaleString()+" ft"},{type:"seg",k:"w",val:0,opts:[[-20,"20 kt headwind"],[0,"Calm"],[20,"20 kt tailwind"]]}],
  render:v=>{const ratio=9,tas=68,still=v.h*ratio/6076,d=still*(tas+v.w)/tas,x2=60+clamp(d*26,10,410),y1=200-v.h/10000*170;
    const s=Rc(0,0,500,230,SKY)+Rc(0,200,500,30,GND)+L(60,y1,x2,200,BL,3)+plane(60,y1,12)+L(60,y1,60,200,INK2,1,"4 3")+T(54,(y1+200)/2,v.h.toLocaleString()+" ft",{s:11,a:"end",rot:0})
      +L(60,214,x2,214,INK,1.5)+T((60+x2)/2,226,d.toFixed(1)+" NM over the ground",{s:12,w:600});
    return {svg:svg(500,230,s,"Glide from altitude to the ground"),
      read:"Assumed glide ratio 9 to 1 at 68 kt (illustrative; use the best glide speed and chart in your POH).\nStill air: "+v.h.toLocaleString()+" ft × 9 ÷ 6,076 = "+still.toFixed(1)+" NM. With this wind: "+d.toFixed(1)+" NM.\nRule of thumb for a typical trainer: about 1.5 NM per 1,000 ft. Weight does not change the glide ratio, only the speed at which you get it. Wind changes distance over the ground, which is why you look for a field downwind first."};}})};

V.axes={title:"The three axes and the controls",draw:h=>mk(h,{controls:[{type:"seg",k:"a",val:"pitch",opts:[["pitch","Pitch"],["roll","Roll"],["yaw","Yaw"]]}],
  render:v=>{const m={pitch:["Lateral axis (wingtip to wingtip)","Elevator, moved by pushing or pulling the yoke","Longitudinal stability: resistance to pitching. Set by CG position and the horizontal tail."],
      roll:["Longitudinal axis (nose to tail)","Ailerons, moved by turning the yoke. They move in opposite directions.","Lateral stability: resistance to rolling. Helped by dihedral (wings angled upward) and, in high wing airplanes, the weight hanging below the wing."],
      yaw:["Vertical axis (straight down through the CG)","Rudder, moved by the pedals","Directional stability: the vertical tail works like the feathers of an arrow."]}[v.a],cx=250,cy=110,on=k=>v.a===k?MG:LINE,w=k=>v.a===k?3.5:1.5;
    const s=P(`M${cx} ${cy-80} L${cx+9} ${cy-20} L${cx+110} ${cy+5} L${cx+110} ${cy+18} L${cx+9} ${cy+10} L${cx+6} ${cy+62} L${cx+34} ${cy+78} L${cx+34} ${cy+86} L${cx} ${cy+80} L${cx-34} ${cy+86} L${cx-34} ${cy+78} L${cx-6} ${cy+62} L${cx-9} ${cy+10} L${cx-110} ${cy+18} L${cx-110} ${cy+5} L${cx-9} ${cy-20}Z`,PANEL,INK,2)
      +L(cx-150,cy+4,cx+150,cy+4,on("pitch"),w("pitch"),"8 5")+T(cx+158,cy+8,"lateral",{a:"start",s:11,c:v.a==="pitch"?MG:INK2})
      +L(cx,cy-105,cx,cy+105,on("roll"),w("roll"),"8 5")+T(cx,cy-110,"longitudinal",{s:11,c:v.a==="roll"?MG:INK2})
      +Ci(cx,cy+4,v.a==="yaw"?9:5,v.a==="yaw"?MG:INK)+T(cx+14,cy+26,"vertical (out of the page)",{a:"start",s:11,c:v.a==="yaw"?MG:INK2})
      +Rc(cx-108,cy+12,40,7,v.a==="roll"?BL:"none",INK)+Rc(cx+68,cy+12,40,7,v.a==="roll"?BL:"none",INK)+Rc(cx-33,cy+80,66,6,v.a==="pitch"?BL:"none",INK)+Rc(cx-2,cy+62,4,22,v.a==="yaw"?BL:"none",INK);
    return {svg:svg(500,230,s,"Airplane from above with three axes"),read:"Axis: "+m[0]+"\nControl: "+m[1]+"\n"+m[2]+"\nAll three axes pass through the center of gravity."};}})};

V.cgstab={title:"Center of gravity and pitch stability",draw:h=>mk(h,{controls:[{type:"range",k:"c",label:"Center of gravity",min:-10,max:10,val:-5,fmt:x=>x<0?"  "+(-x)+" forward":x>0?"  "+x+" aft":"  at the center of lift"}],
  render:v=>{const cl=250,cg=cl+v.c*7,y=120,arm=cl-cg,tf=arm*1.1,bad=v.c>=3,warn=v.c<=-8;
    let s=Rc(0,0,500,220,SKY)+P(`M90 ${y} Q110 ${y-18} 240 ${y-16} L420 ${y-6} L450 ${y-40} L462 ${y-40} L452 ${y+4} L240 ${y+14} Q110 ${y+16} 90 ${y}Z`,PANEL,INK,2)+Rc(205,y-4,90,7,INK,"none",3)
      +A(cl,y-6,cl,y-80,BL,3.5)+T(cl,y-88,"lift (center of lift)",{c:BL,s:11,w:600})+A(cg,y+6,cg,y+76,INK,3.5)+T(cg,y+92,"weight (CG)",{s:11,w:600})+Ci(cg,y+2,6,bad?BAD:OK,PANEL,2);
    if(Math.abs(tf)>1)s+=A(440,y,440,y+(tf>0?1:-1)*Math.min(70,Math.abs(tf)*1.6+10),tf>0?MG:BAD,3)+T(440,tf>0?y+Math.min(70,Math.abs(tf)*1.6+10)+16:y-Math.min(70,Math.abs(tf)*1.6+10)-8,tf>0?"tail pushes DOWN":"tail must push UP",{c:tf>0?MG:BAD,s:11,w:600});
    return {svg:svg(500,220,s,"Side view showing lift, weight and tail force"),
      read:bad?"CG at or behind the center of lift. There is no nose down tendency left. A disturbance grows instead of correcting itself, control forces are feather light, and recovery from a stall or spin may be impossible.":
        warn?"Very far forward. Very stable, but the tail needs a large down force. The wing must lift the weight PLUS that down force, so stall speed is higher, cruise is slower, and you may run out of elevator in the landing flare.":
        "CG ahead of the center of lift: the airplane is nose heavy, and the tail balances it with a down force. If the nose is bumped up, speed drops, the tail force weakens, and the nose comes back down by itself. That is positive stability.\nThe farther forward the CG, the larger the tail down force: more stable, but more load for the wing to carry."};}})};

const LT={torque:["Torque reaction","The engine turns the propeller clockwise (seen from the cockpit), so the airplane tries to roll counterclockwise, to the LEFT. On the takeoff roll that puts more weight on the left main wheel, more friction there, and a turn to the left."],
  pfactor:["P-factor (asymmetric thrust)","At a high angle of attack the propeller disc is tilted back. The DESCENDING blade on the right meets the air at a higher angle of attack than the ascending blade on the left, so the right half of the disc pulls harder. The nose yaws LEFT."],
  slip:["Spiraling slipstream","The propeller wash corkscrews back around the fuselage and strikes the LEFT side of the vertical tail, pushing the tail right and the nose LEFT. Strongest at high power and low airspeed, when the corkscrew is tight."],
  gyro:["Gyroscopic precession","The propeller is a gyroscope. A force applied to it acts 90 degrees later in the direction of rotation. In a tailwheel airplane, raising the tail on takeoff pushes forward on the top of the disc, which acts as a push on the right side: yaw LEFT."]};
V.leftturn={title:"The four left turning tendencies",draw:h=>mk(h,{controls:[{type:"seg",k:"t",val:"pfactor",opts:Object.keys(LT).map(k=>[k,LT[k][0].split(" (")[0]])}],
  render:v=>{let s=Rc(0,0,500,220,SKY);const cx=250,cy=110;
    if(v.t==="pfactor"){s+=plane(cx-40,cy+10,-16)+`<g transform="translate(${cx+12} ${cy-5}) rotate(-16)">`+L(0,-60,0,60,INK,5)+"</g>"+A(cx+40,cy+38,cx+150,cy+8,OK,5)+T(cx+160,cy+2,"descending blade (right side):",{a:"start",s:11,c:OK,w:600})+T(cx+160,cy+16,"bigger bite",{a:"start",s:11,c:OK,w:600})+A(cx+6,cy-58,cx+62,cy-74,OK,2)+T(cx+70,cy-74,"ascending blade: smaller bite",{a:"start",s:11,c:INK2})+A(40,200,120,178,MG,2)+T(40,215,"relative wind",{a:"start",s:11,c:MG});}
    else if(v.t==="torque"){s+=Ci(cx,cy,26,PANEL,INK,2)+L(cx-120,cy+8,cx+120,cy-8,INK,7)+L(cx,cy-26,cx,cy-60,INK,5)+P(`M${cx+50} ${cy-50} A70 70 0 0 1 ${cx+50} ${cy+50}`,"none",OK,3)+A(cx+52,cy+46,cx+44,cy+54,OK,3)+T(cx+130,cy-56,"propeller turns clockwise",{c:OK,s:11,w:600})+P(`M${cx-150} ${cy+50} A160 160 0 0 1 ${cx-150} ${cy-50}`,"none",MG,3)+A(cx-148,cy+46,cx-152,cy+54,MG,3)+T(cx-150,cy+78,"airframe rolls left",{c:MG,s:11,w:600})+T(cx,206,"view from the cockpit, looking forward",{s:11,c:INK2});}
    else if(v.t==="slip"){s+=P(`M${cx-150} ${cy} L${cx-120} ${cy-10} L${cx+150} ${cy-4} L${cx+150} ${cy+4} L${cx-120} ${cy+10}Z`,PANEL,INK,2)+L(cx-60,cy-90,cx-60,cy+90,INK,7)+L(cx+140,cy-34,cx+140,cy+34,INK,5)+Rc(cx+128,cy-3,40,6,INK)
      +P(`M${cx-140} ${cy-30} C${cx-80} ${cy+70} ${cx-20} ${cy-70} ${cx+40} ${cy+40} S${cx+110} ${cy-30} ${cx+146} ${cy-10}`,"none",OK,2.5)+A(cx+140,cy-14,cx+150,cy-6,OK,2.5)+T(cx,cy-76,"wash spirals around the fuselage",{c:OK,s:11,w:600})+T(cx+150,cy+58,"hits left side of the fin",{c:MG,s:11,w:600})+T(cx,206,"top view, nose to the left of the page",{s:11,c:INK2});}
    else{s+=Ci(cx,cy,70,"none",INK,3)+L(cx-70,cy,cx+70,cy,INK,5)+Ci(cx,cy,8,INK)+P(`M${cx+60} ${cy-62} A86 86 0 0 1 ${cx+86} ${cy}`,"none",OK,2.5)+A(cx+85,cy-6,cx+86,cy+4,OK,2.5)+A(cx,cy-120,cx,cy-76,BL,4)+T(cx,cy-126,"tail comes up: push at the TOP",{c:BL,s:11,w:600})+A(cx+140,cy,cx+78,cy,MG,4)+T(cx+146,cy+4,"felt 90° later:",{a:"start",c:MG,s:11,w:600})+T(cx+146,cy+18,"push on the right",{a:"start",c:MG,s:11,w:600})+T(cx,206,"propeller disc seen from the cockpit",{s:11,c:INK2});}
    return {svg:svg(500,220,s,"Diagram of a left turning tendency"),read:LT[v.t][0]+"\n"+LT[v.t][1]+"\nAll four are strongest at HIGH power and LOW airspeed. The cure for each is right rudder."};}})};

V.ball={title:"Slip, skid and the ball",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"skid",opts:[["ok","Coordinated"],["slip","Slipping turn"],["skid","Skidding turn"]]}],
  render:v=>{const m={ok:[0,"Ball centered. The tail follows the nose around the turn. Bank and rate of turn match."],slip:[-34,"Left turn, ball to the LEFT (inside the turn). Too much bank for the rate of turn, or too little rudder: the airplane is sliding toward the inside of the turn. Fix: more left rudder, or less bank. Step on the ball."],skid:[34,"Left turn, ball to the RIGHT (outside the turn). Too much rudder for the bank: the tail is being pushed around faster than the wings are turning the airplane. Fix: less left rudder, or more bank. This is the dangerous one near the ground: a stall from a skid snaps toward the inside wing and into a spin."]}[v.s];
    const cx=250,s=Rc(0,0,500,170,PANEL)+P(`M${cx-110} 70 Q${cx} 130 ${cx+110} 70`,"none",INK,26)+P(`M${cx-110} 70 Q${cx} 130 ${cx+110} 70`,"none",PANEL,20)+L(cx-14,84,cx-14,116,INK,2)+L(cx+14,84,cx+14,116,INK,2)+Ci(cx+m[0]*1.9,100-Math.abs(m[0])*.24,11,v.s==="ok"?OK:v.s==="skid"?BAD:WARN,INK,2)
      +T(cx,30,"left turn",{s:12,c:INK2})+A(cx+30,34,cx-30,34,INK2,2)+T(cx-150,104,"inside",{s:11,c:INK2})+T(cx+150,104,"outside",{s:11,c:INK2});
    return {svg:svg(500,170,s,"Inclinometer ball"),read:m[1]};}})};

V.vxvy={title:"Vx and Vy: best angle and best rate",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"vx",opts:[["vx","Vx: best angle"],["vy","Vy: best rate"]]}],
  render:v=>{const s=Rc(0,0,520,230,SKY)+Rc(0,200,520,30,GND)+Rc(20,196,160,6,INK2)+Rc(300,110,14,90,"#5d6b4f")+T(307,102,"obstacle",{s:11})
      +L(150,196,330,56,v.s==="vx"?MG:LINE,v.s==="vx"?4:2)+T(338,52,"Vx",{c:MG,w:700,s:15,a:"start"})+L(150,196,470,76,v.s==="vy"?BL:LINE,v.s==="vy"?4:2)+T(478,74,"Vy",{c:BL,w:700,s:15,a:"start"})
      +L(307,200,307,74,INK2,1,"3 3")+T(40,30,"after the same 60 seconds:",{a:"start",s:11,c:INK2})+T(40,48,"Vy is higher, Vx has gone less far",{a:"start",s:11,c:INK2});
    return {svg:svg(520,230,s,"Two climb paths over an obstacle"),read:v.s==="vx"?"Vx, best ANGLE of climb: the most altitude for the DISTANCE covered. A slower airspeed and a steeper path. Use it only until the obstacle is cleared: the engine runs hot and you have less margin above the stall. It comes from maximum excess THRUST.":"Vy, best RATE of climb: the most altitude for the TIME spent. A faster airspeed, a shallower angle, but higher on the altimeter after each minute. The normal climb speed. It comes from maximum excess POWER.\nVx is always slower than Vy. As altitude increases Vx goes up and Vy comes down, and they meet at the absolute ceiling."};}})};

V.stallcalc={title:"Stall speed calculator: weight and bank",draw:h=>mk(h,{controls:[{type:"range",k:"vs",label:"Published stall speed at max weight",min:35,max:70,val:48,unit:" kt"},{type:"range",k:"w",label:"Actual weight",min:60,max:100,step:5,val:100,unit:"% of max"},{type:"range",k:"b",label:"Bank in a level turn",min:0,max:75,step:5,val:45,unit:"°"}],
  render:v=>{const n=1/Math.cos(rad(v.b)),vw=v.vs*Math.sqrt(v.w/100),vn=vw*Math.sqrt(n),bar=(y,val,c,lab)=>Rc(150,y,val*3.6,22,c)+T(144,y+16,lab,{a:"end",s:12})+T(156+val*3.6,y+16,val.toFixed(0)+" kt",{a:"start",s:12,w:600});
    const s=bar(30,v.vs,INK2,"book, max weight")+bar(70,vw,BL,"at your weight")+bar(110,vn,vn>v.vs*1.3?BAD:MG,"in this turn");
    return {svg:svg(520,150,s,"Stall speed bars"),read:"Weight: "+v.vs+" × √("+(v.w/100).toFixed(2)+") = "+vw.toFixed(1)+" kt\nLoad factor at "+v.b+"°: 1 ÷ cos("+v.b+"°) = "+n.toFixed(2)+" G\nIn the turn: "+vw.toFixed(1)+" × √"+n.toFixed(2)+" = "+vn.toFixed(1)+" kt\nStall speed scales with the square root of the load the wing carries. The critical angle of attack never moves."};}})};

V.vg={title:"The V-g diagram: the flight envelope",draw:h=>mk(h,{render:()=>{const X=v=>60+v*2.5,Y=g=>130-g*26;let top="M"+X(0)+" "+Y(0),bot="M"+X(0)+" "+Y(0);for(let v=0;v<=96;v+=4)top+=" L"+X(v)+" "+Y(Math.pow(v/49.2,2));for(let v=0;v<=64;v+=4)bot+=" L"+X(v)+" "+Y(-Math.pow(v/52,2));
    let poly="";for(let x=0;x<=96;x+=4)poly+=(poly?" L":"M")+X(x)+" "+Y(Math.pow(x/49.2,2));poly+=` L${X(96)} ${Y(3.8)} L${X(160)} ${Y(3.8)} L${X(160)} ${Y(-1.52)} L${X(64)} ${Y(-1.52)}`;for(let x=64;x>=0;x-=4)poly+=" L"+X(x)+" "+Y(-Math.pow(x/52,2));
    const s=P(poly+"Z","var(--ok-soft)","none")
      +P(top,"none",INK,2.5)+P(bot,"none",INK,2.5)+L(X(96),Y(3.8),X(160),Y(3.8),BAD,2.5)+L(X(64),Y(-1.52),X(160),Y(-1.52),BAD,2.5)+L(X(160),Y(3.8),X(160),Y(-1.52),BAD,3)+L(60,Y(0),480,Y(0),INK2,1)+L(60,20,60,200,INK2,1)
      +L(X(128),Y(3.8),X(128),Y(-1.52),WARN,1.5,"5 4")+L(X(96),Y(3.8),X(96),Y(0),BL,1.5,"5 4")+L(X(49.2),Y(1),X(49.2),Y(0),INK2,1,"3 3")
      +T(X(49.2),Y(0)+14,"Vs",{s:11})+T(X(96),Y(0)+14,"Va",{s:11,c:BL,w:600})+T(X(128),Y(0)+14,"Vno",{s:11,c:WARN,w:600})+T(X(160),Y(0)+14,"Vne",{s:11,c:BAD,w:600})
      +T(X(128),Y(3.8)-6,"+3.8 G limit (normal category)",{s:11,c:BAD})+T(X(118),Y(-1.52)+16,"minus 1.52 G limit",{s:11,c:BAD})+T(X(40),Y(2.6),"stall",{s:11,rot:-58})+T(X(110),Y(1.9),"normal operating",{s:11,c:OK})+T(X(144),Y(1.9),"caution",{s:11,c:WARN})
      +T(52,Y(3.8)+4,"3.8",{s:10,a:"end"})+T(52,Y(1)+4,"1",{s:10,a:"end"})+T(52,Y(0)+4,"0",{s:10,a:"end"})+T(270,216,"indicated airspeed",{s:11,c:INK2})+T(30,110,"load factor (G)",{s:11,c:INK2,rot:-90});
    return {svg:svg(500,222,s,"Load factor against airspeed envelope"),read:"Left edge: the stall line. Below Va, pulling hard stalls the wing before it reaches the limit load, so the structure is protected.\nVa is the corner where the stall line meets the limit load. Above it, a full control input or a strong gust can exceed the limit before the wing stalls.\nBetween Vno and Vne: smooth air only. Beyond Vne: flutter and structural failure. (Shape is illustrative. Your airplane's speeds are in the POH.)"};}})};

V.spinentry={title:"Which wing stalls first: slip versus skid",draw:h=>mk(h,{controls:[{type:"seg",k:"s",val:"skid",opts:[["ok","Coordinated"],["slip","Slipping turn"],["skid","Skidding turn"]]}],
  render:v=>{const cx=250,cy=110,m={ok:[null,"Coordinated stall in a turn: both wings reach the critical angle together. The nose drops, no sharp roll. Recover by reducing angle of attack."],
      slip:["hi","Stall from a SLIP: the high (outside) wing tends to stall first. The airplane rolls toward wings level, the gentler direction, which buys time."],
      skid:["lo","Stall from a SKID: the low (inside) wing stalls first. The airplane rolls further INTO the turn and under, straight into a spin entry. At pattern altitude there is no room to recover. This is the base to final accident."]}[v.s];
    let s=Rc(0,0,500,220,SKY)+`<g transform="translate(${cx} ${cy}) rotate(-30)">`+L(-130,0,0,0,m[0]==="lo"?BAD:INK,8)+L(0,0,130,0,m[0]==="hi"?BAD:INK,8)+Ci(0,0,15,INK)+L(0,-15,0,-40,INK,5)+"</g>"+T(cx-128,cy+98,"low wing (inside)",{s:11,c:m[0]==="lo"?BAD:INK2,w:m[0]==="lo"?600:400})+T(cx+128,cy-76,"high wing (outside)",{s:11,c:m[0]==="hi"?BAD:INK2,w:m[0]==="hi"?600:400})+T(cx,206,"left turn, seen from behind",{s:11,c:INK2});
    if(m[0]==="lo")s+=P(`M${cx-150} ${cy+20} A150 150 0 0 0 ${cx-110} ${cy+110}`,"none",BAD,3)+A(cx-114,cy+104,cx-108,cy+112,BAD,3)+T(cx-178,cy+40,"rolls under",{c:BAD,s:11,w:600});
    if(m[0]==="hi")s+=P(`M${cx+150} ${cy-20} A150 150 0 0 1 ${cx+178} ${cy+50}`,"none",WARN,3)+A(cx+177,cy+44,cx+178,cy+54,WARN,3)+T(cx+190,cy-4,"rolls toward level",{c:WARN,s:11,w:600});
    return {svg:svg(500,220,s,"Banked airplane showing which wing stalls"),read:m[1]};}})};

V.flaps={title:"Flap types",draw:h=>mk(h,{render:()=>{const cell=(i,flap,l1,l2)=>{const x=14+(i%2)*250,y=10+Math.floor(i/2)*112;return `<g transform="translate(${x} ${y})">`+Rc(0,0,236,100,PANEL,LINE,6)+P("M20 40 C36 16 110 18 150 34 L150 44 C110 48 36 48 20 40Z",BL,INK)+flap+T(118,78,l1,{s:12,w:600})+T(118,93,l2,{s:10,c:INK2})+"</g>";};
    const s=cell(0,P("M150 34 L206 62 L150 44Z",MG,INK),"Plain flap","hinged rear section: more camber, lift and drag")
      +cell(1,P("M150 34 L205 40 L150 44Z",BL,INK)+P("M150 44 L204 64 L152 46Z",MG,INK),"Split flap","lower surface only: a lot of drag")
      +cell(2,P("M158 36 L212 62 L158 46Z",MG,INK)+A(140,56,170,36,OK,1.5),"Slotted flap","gap feeds fast air over the flap, delaying separation")
      +cell(3,P("M176 42 L232 66 L176 52Z",MG,INK)+A(152,40,172,46,INK2,1.5),"Fowler flap","slides back and down: more wing AREA and camber");
    return {svg:svg(516,232,s,"Four flap types")};}})};

V.ge={title:"Ground effect",draw:h=>mk(h,{controls:[{type:"range",k:"h",label:"Wing height",min:.1,max:1.5,step:.05,val:.25,fmt:x=>" "+x.toFixed(2)+" wingspans"}],
  render:v=>{const pts=[[.1,47.6],[.25,23.5],[1,1.4],[1.5,.3]];let red=0;for(let i=0;i<pts.length-1;i++){if(v.h>=pts[i][0]&&v.h<=pts[i+1][0]){const t=(Math.log(v.h)-Math.log(pts[i][0]))/(Math.log(pts[i+1][0])-Math.log(pts[i][0]));red=pts[i][1]+t*(pts[i+1][1]-pts[i][1]);}}
    const gy=205,wy=gy-v.h*110,r=clamp(v.h*60,8,34),cx=250;
    const vort=(x,dir)=>Ci(x,wy+ (wy+r>gy-2?-(wy+r-gy+2):0),r,"none",v.h<.4?WARN:BAD,2)+A(x+dir*r,wy,x+dir*r,wy+dir*6,v.h<.4?WARN:BAD,2);
    const s=Rc(0,0,500,235,SKY)+Rc(0,gy,500,30,GND)+L(cx-120,wy,cx+120,wy,INK,7)+Ci(cx,wy,13,INK)+L(cx,wy-13,cx,wy-34,INK,4)+vort(cx-120,-1)+vort(cx+120,1)+L(cx+170,wy,cx+170,gy,INK2,1,"3 3")+T(cx+178,(wy+gy)/2+4,v.h.toFixed(2)+" span",{a:"start",s:11})
      +T(20,24,"induced drag reduced about "+red.toFixed(0)+"%",{a:"start",w:600,s:14,c:red>10?OK:INK2});
    return {svg:svg(500,235,s,"Wing near the ground with wingtip vortices"),read:"The ground blocks the downwash and squashes the wingtip vortices, so the wing makes the same lift at a lower angle of attack with less induced drag.\nFAA handbook figures: about 1.4% less induced drag at a height of one wingspan, 23.5% at one quarter span, 47.6% at one tenth span. The effect is only meaningful within about one wingspan of the surface."};}})};
})();
