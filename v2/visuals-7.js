/* Unit 7 full-depth diagrams: weather theory */
(function(){
"use strict";
const {svg,T,L,A,Rc,Ci,P,mk,rad,R,clamp,INK,INK2,BL,MG,OK,BAD,WARN,LINE,PANEL,SKY,GND}=GS.vk,V=GS.vis;

/* Cloud base estimator */
V.cloudbase={title:"Cumulus cloud base estimator",draw:h=>mk(h,{controls:[
  {type:"range",k:"t",label:"Temperature",min:-5,max:40,val:27,fmt:x=>" "+x+" °C ("+Math.round(x*9/5+32)+" °F)"},
  {type:"range",k:"d",label:"Dewpoint",min:-10,max:30,val:12,fmt:x=>" "+x+" °C ("+Math.round(x*9/5+32)+" °F)"},
  {type:"range",k:"e",label:"Field elevation",min:0,max:7000,step:500,val:5500,fmt:x=>" "+x.toLocaleString()+" ft MSL"}],
  render:v=>{const d=Math.min(v.d,v.t),spread=v.t-d,agl=spread/2.5*1000,msl=agl+v.e,top=12000,gy=214,y=a=>gy-Math.min(a,top)*180/top;
    let s=Rc(0,0,520,gy,SKY)+Rc(0,gy,520,26,GND);
    for(let a=0;a<=12000;a+=3000){s+=L(60,y(a),92,y(a),INK2,1)+T(54,y(a)+4,(a/1000)+"k",{a:"end",s:10,c:INK2});}
    s+=T(30,14,"ft AGL",{s:10,c:INK2});
    s+=A(150,gy-4,150,Math.max(y(agl)+10,24),BAD,3)+T(150,gy+16,"rising thermal",{s:11,c:BAD});
    if(agl<=top){const cy=y(agl);s+=L(100,cy,420,cy,INK2,1.5,"5 4")+P(`M230 ${cy} Q220 ${cy-26} 255 ${cy-24} Q270 ${cy-46} 305 ${cy-30} Q345 ${cy-34} 350 ${cy-8} Q372 ${cy-2} 345 ${cy+2} H240 Q215 ${cy+4} 230 ${cy}Z`,PANEL,INK2,2)+T(360,cy+16,"cloud base",{a:"start",s:11,w:600});}
    else s+=T(300,40,"base above the 12,000 ft scale",{s:12,c:INK2});
    s+=T(430,gy-6,"ground",{s:10,c:INK2});
    return {svg:svg(520,240,s,"Cloud base height from temperature and dewpoint spread"),
      read:"Spread: "+spread+" °C ("+Math.round(spread*9/5)+" °F).\nCelsius: "+spread+" ÷ 2.5 × 1,000 = about "+Math.round(agl).toLocaleString()+" ft AGL.\nFahrenheit: "+Math.round(spread*9/5)+" ÷ 4.4 × 1,000 = about "+Math.round(spread*9/5/4.4*1000).toLocaleString()+" ft AGL.\nAdd field elevation: about "+Math.round(msl).toLocaleString()+" ft MSL. Cloud heights on the formula are above ground (AGL). Convert to MSL before comparing with your altitude."+(spread===0?"\nZero spread means the air is saturated at the surface: fog.":"")+"\nThe method is for cumulus type clouds formed by heating. It is an estimate."};}})};

/* Stable versus unstable */
V.stablecmp={title:"Stable or unstable? Parcel versus surroundings",draw:h=>mk(h,{controls:[
  {type:"range",k:"r",label:"Actual lapse rate of the air",min:-2,max:6,step:.5,val:1,fmt:x=>" "+(x<0?"inversion ":"")+x+" °C per 1,000 ft"}],
  render:v=>{const t0=20,x=t=>60+(t+20)*5,gy=200,y=a=>gy-a*26/1000,parcelT=a=>t0-3*a/1000,ambT=a=>t0-v.r*a/1000;
    const pa=3000,diff=parcelT(pa)-ambT(pa),st=diff>0?"UNSTABLE":diff<0?"STABLE":"NEUTRAL";
    let s=Rc(0,0,520,226,SKY)+Rc(60,y(6000),270,gy-y(6000),PANEL,LINE,0);
    for(let t=-20;t<=30;t+=10){s+=L(x(t),y(6000),x(t),gy,LINE,1)+T(x(t),gy+14,t+"°",{s:10,c:INK2});}
    for(let a=0;a<=6000;a+=2000){s+=L(60,y(a),330,y(a),LINE,1)+T(52,y(a)+4,(a/1000)+"k",{a:"end",s:10,c:INK2});}
    s+=L(x(parcelT(0)),y(0),x(parcelT(6000)),y(6000),BAD,3,"6 4")+L(x(ambT(0)),y(0),x(ambT(6000)),y(6000),BL,3);
    s+=Ci(x(parcelT(pa)),y(pa),6,BAD)+Ci(x(ambT(pa)),y(pa),6,BL);
    s+=T(345,60,"dashed red: a lifted parcel",{a:"start",s:11,c:BAD,w:600})+T(345,78,"cools 3 °C per 1,000 ft",{a:"start",s:11,c:BAD})+T(345,106,"blue: the air around it",{a:"start",s:11,c:BL,w:600})+T(345,124,"at the lapse rate you set",{a:"start",s:11,c:BL});
    s+=T(430,172,st,{s:18,w:700,c:diff>0?BAD:OK})+T(430,190,diff>0?"parcel warmer, keeps rising":diff<0?"parcel colder, sinks back":"parcel stays where lifted",{s:10,c:INK2});
    s+=T(195,222,"temperature",{s:10,c:INK2});
    return {svg:svg(520,232,s,"Temperature profile of a lifted air parcel against the surrounding air"),
      read:"Lift a parcel of surface air 3,000 ft. It cools at the dry rate, 3 °C per 1,000 ft, to "+Math.round(parcelT(pa))+" °C. The surrounding air at that height is "+Math.round(ambT(pa)*10)/10+" °C.\n"+(diff>0?"The parcel is warmer, so it is lighter than its surroundings and keeps rising: unstable air. Expect cumuliform cloud, bumpy air, showers, good visibility outside them.":diff<0?(v.r<0?"This is an inversion, temperature increasing with height: a very stable layer. Expect smooth air with haze, smoke or fog trapped below.":"The parcel is colder and denser than its surroundings, so it sinks back: stable air. Expect layered cloud, smooth air, steady precipitation, poorer visibility."):"The parcel matches its surroundings: neutral.")+"\nTrue stability also depends on moisture: saturated air cools more slowly when lifted (about 1.1 to 2.8 °C per 1,000 ft), which makes moist air less stable."};}})};

/* Microburst along an approach */
V.microburst={title:"Microburst along an approach path",draw:h=>mk(h,{controls:[
  {type:"range",k:"p",label:"Position on the approach",min:0,max:100,val:25,fmt:x=>" "+x+"%"}],
  render:v=>{const xs=(v.p/100)*2-1,hw=-45*Math.sin(Math.PI*xs)*(Math.abs(xs)<=1?1:0),dd=6000*Math.pow(Math.cos(Math.PI*xs/2),2),
      ax=30+v.p/100*390,ay=88+(ax-30)*0.32,base=235;
    let s=Rc(0,0,520,base,SKY)+Rc(0,base,520,22,GND);
    s+=P("M170 62 Q190 36 235 40 Q250 20 285 36 Q335 32 350 58 Q330 72 300 70 H215 Q185 72 170 62Z",PANEL,INK2,2)+T(260,56,"convective cloud",{s:11});
    s+=A(260,74,260,base-8,BL,6)+T(274,150,"downdraft",{a:"start",s:11,c:BL,w:600})+T(274,164,"up to 6,000 fpm",{a:"start",s:10,c:BL});
    for(let i=0;i<3;i++){s+=A(250-i*45,base-12-i*8,212-i*45,base-12-i*8,MG,3)+A(270+i*45,base-12-i*8,308+i*45,base-12-i*8,MG,3);}
    s+=T(120,base-52,"outflow toward you",{s:10,c:MG})+T(120,base-40,"= headwind",{s:10,c:MG})+T(400,base-52,"outflow with you",{s:10,c:MG})+T(400,base-40,"= tailwind",{s:10,c:MG});
    s+=L(30,88,420,88+390*.32,INK2,1.5,"6 5")+Ci(420,88+390*.32,4,INK)+T(436,88+390*.32+14,"runway",{s:10,c:INK2});
    s+=`<g transform="translate(${R(ax)} ${R(ay)}) rotate(${R(Math.atan(.32)*180/Math.PI)})"><ellipse rx="20" ry="4.5" style="fill:${INK}"/><path d="M-4 0 L-12 -11 L-7 -11 L4 0Z" style="fill:${INK}"/></g>`;
    const col=hw>8?OK:hw<-8?BAD:WARN;
    s+=Rc(20,6,150,40,PANEL,LINE,6)+T(95,22,"headwind change",{s:10,c:INK2})+T(95,40,(hw>=0?"+":"")+Math.round(hw)+" kt",{s:15,w:700,c:col});
    return {svg:svg(520,262,s,"Microburst cross section with an airplane on approach"),
      read:(hw>8?"Entering the outflow: headwind increasing. Airspeed and lift go UP. The airplane balloons above the glidepath. The trap is to pull the power back here.":hw<-8?"On the far side: the headwind has become a tailwind. Airspeed and lift drop sharply while the airplane is also in the downdraft. Full power now, and do not pitch up to chase the glidepath.":"Near the center: the horizontal wind is light but the downdraft is at its strongest, about "+Math.round(dd).toLocaleString()+" fpm in this picture. The airplane sinks below the glidepath.")+"\nA 45 kt headwind turning into a 45 kt tailwind is a 90 kt change in a few miles. Figures follow the AIM: downdrafts up to 6,000 fpm, outflow about 2½ miles across, a microburst seldom lasts over 15 minutes. The shape here is a teaching sketch, not a measured profile."};}})};

/* Mountain wave cross section */
V.mtnwavex={title:"Mountain wave, lenticular and rotor clouds",draw:h=>mk(h,{controls:[
  {type:"range",k:"w",label:"Wind across the ridge",min:5,max:60,step:5,val:40,fmt:x=>" "+x+" kt"},
  {type:"seg",k:"m",val:"moist",opts:[["moist","Moist air"],["dry","Dry air"]]}],
  render:v=>{const gy=232,amp=clamp((v.w-5)/45,0,1)*30,ys=[28,56,84,112];let s=Rc(0,0,540,gy,SKY)+Rc(0,gy,540,18,GND);
    const off=x=>x<170?-amp*.5*clamp((x-60)/110,0,1):amp*Math.sin(2*Math.PI*(x-170)/170)*Math.exp(-(x-170)/330);
    ys.forEach(y0=>{let d="";for(let x=20;x<=530;x+=10)d+=(x===20?"M":"L")+x+" "+R(y0+off(x)*(1-(y0-28)/200));s+=P(d,"none",INK2,1.5);});
    s+=P("M70 "+gy+" L170 134 L270 "+gy+"Z",GND,INK2,2);
    s+=A(20,150,70,150,INK,3)+T(24,140,v.w+" kt",{a:"start",s:11,w:600});
    if(v.m==="moist"&&v.w>=20){[297,467].forEach((cx,i)=>{const cy=84+off(cx)*.6-8;s+=P(`M${cx-42} ${cy} Q${cx} ${cy-14} ${cx+42} ${cy} Q${cx} ${cy+9} ${cx-42} ${cy}Z`,PANEL,INK2,2);});
      s+=T(297,52,"lenticular",{s:11,w:600})+T(467,52,"lenticular",{s:11,w:600});
      const rx=297,ry=gy-26;s+=P(`M${rx-24} ${ry+8} Q${rx-20} ${ry-12} ${rx} ${ry-12} Q${rx+22} ${ry-12} ${rx+24} ${ry+8} Q${rx+16} ${ry+16} ${rx} ${ry+16} Q${rx-12} ${ry+16} ${rx-24} ${ry+8}Z`,PANEL,BAD,2,"4 3")+T(rx,gy-2-0,"rotor cloud",{s:10,c:BAD,w:600});}
    if(v.w>=20){s+=T(238,162,"strong downdraft",{a:"start",s:11,c:BAD,w:600})+A(224,146,224,170,BAD,3);s+=T(105,140,"smooth lift",{s:10,c:OK});}
    return {svg:svg(540,254,s,"Mountain wave streamlines with lenticular clouds and a rotor"),
      read:v.w<20?"Wind of "+v.w+" kt across the ridge is below the 20 kt that FAA mountain flying guidance treats as strong. Waves are weak. Smaller scale turbulence is still possible near the terrain.":"Stable air blowing across the ridge sets up a wave downwind. Smooth lift on the upwind side, a strong downdraft just past the crest, then alternating lift and sink in waves that can run far downwind. Lenticular clouds sit at the wave crests"+(v.m==="dry"?", but in DRY air they may not form at all: the wave is invisible and just as dangerous":", and a rotor under the crest, near or below ridge level, is the most violent part. Rotor clouds can look like harmless cumulus")+".\nThe classic knowledge test answer is wind of 40 kt or more across the ridge with stable air. FAA mountain guidance calls 20 kt at ridge level strong. Stronger wind makes deeper waves."};}})};

/* High and low pressure circulation */
V.highlow={title:"Circulation around highs and lows",draw:h=>mk(h,{controls:[
  {type:"seg",k:"s",val:"low",opts:[["low","Low pressure"],["high","High pressure"]]},
  {type:"seg",k:"l",val:"sfc",opts:[["sfc","Near the surface"],["alt","Aloft"]]}],
  render:v=>{const low=v.s==="low",cx=165,cy=125;let s=Rc(0,0,540,250,SKY);
    [35,65,95].forEach(r=>{s+=Ci(cx,cy,r,"none",INK2,1.5);});
    s+=T(cx,cy+8,low?"L":"H",{s:30,w:700,c:low?BAD:BL});
    for(let k=0;k<8;k++){const th=k*Math.PI/4+.4,r=80,px=cx+r*Math.cos(th),py=cy-r*Math.sin(th),
      tx=low?-Math.sin(th):Math.sin(th),ty=low?-Math.cos(th):Math.cos(th),rx=Math.cos(th)*(low?-1:1),ry=-Math.sin(th)*(low?-1:1),c=v.l==="sfc"?.55:0,
      vx=tx*.85+rx*c,vy=ty*.85+ry*c;s+=A(px-vx*14,py-vy*14,px+vx*14,py+vy*14,low?BAD:BL,3);}
    s+=L(300,30,300,215,LINE,1)+T(420,48,low?"air converges and RISES":"air sinks and spreads OUT",{s:12,w:600});
    s+=low?A(420,200,420,70,BAD,5):A(420,70,420,200,BL,5);
    s+=T(420,222,low?"cooling air: cloud, precipitation":"warming air: clear, dry",{s:11,c:INK2});
    s+=T(cx,244,"Northern Hemisphere, viewed from above",{s:10,c:INK2});
    return {svg:svg(540,252,s,"Wind circulation around a high and a low pressure area"),
      read:(low?"Low: wind circulates COUNTERCLOCKWISE":"High: wind circulates CLOCKWISE")+(v.l==="sfc"?" and angles "+(low?"INTO":"OUT of")+" the center, because friction slows the wind, weakens Coriolis, and lets the pressure gradient pull it across the isobars (about 10° over water, up to 45° over rugged terrain).":" and flows PARALLEL to the isobars. Above the friction layer only the pressure gradient and Coriolis act, and they balance. This is the geostrophic wind.")+"\n"+(low?"Rising air cools, so a low brings cloud and precipitation.":"Sinking air warms and dries, so a high brings clear skies and good weather.")+"\nCloser isobars mean a steeper pressure gradient and stronger wind."};}})};
})();
