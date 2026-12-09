/* Ground School flight simulator: sky, sun, moon, stars, clouds, wet and snowy runways (FSUN, Three.js r128).
   Loaded after sim-world.js and sim-gfx.js. sim-world.js calls FSUN.init(R) once the renderer exists and exposes its closure
   objects in R._sky. Everything here is driven by one state: the simulated date and time, and where the airplane is.

   Sources (all formulas are published; no tables are copied):
   - Sun: NOAA Global Monitoring Laboratory, "General Solar Position Calculations" (the spreadsheet method behind the NOAA Solar Calculator):
     fractional year, equation of time, solar declination, true solar time, hour angle, zenith and azimuth; Meeus, Astronomical Algorithms 2nd ed.,
     chapters 25 and 28 for the same series. Atmospheric refraction uses the NOAA piecewise approximation. Accuracy is about 0.05 degree.
   - Moon: low precision series of Meeus ch. 47 (main longitude, latitude and distance terms, accuracy about 0.3 degree), parallax from the distance,
     phase from the sun direction, so the lit side always faces the sun.
   - Stars: a procedural star field (about 4,000 stars from a hash of the celestial coordinates) rotated by local sidereal time. Real constellations are NOT drawn.
   - Time zone: America/Denver, US rule (second Sunday of March to first Sunday of November), written out here so it needs no time zone database.
   Simulator values (no source) are marked SIM. */
(function(){
"use strict";
const S={};window.FSUN=S;
const RAD=Math.PI/180,DEG=180/Math.PI,FT=0.3048;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;

/* ================= astronomy ================= */
S.julian=ms=>ms/86400000+2440587.5;
/* sun: lat and lon in degrees (east positive). Returns elevation (apparent, with refraction), geometric elevation, azimuth from north clockwise, declination, equation of time (min). */
S.sunPos=function(ms,lat,lon){const jd=S.julian(ms),jc=(jd-2451545)/36525;
  const L0=((280.46646+jc*(36000.76983+jc*0.0003032))%360+360)%360,M=357.52911+jc*(35999.05029-0.0001537*jc),e=0.016708634-jc*(0.000042037+0.0000001267*jc);
  const Mr=M*RAD,C=Math.sin(Mr)*(1.914602-jc*(0.004817+0.000014*jc))+Math.sin(2*Mr)*(0.019993-0.000101*jc)+Math.sin(3*Mr)*0.000289;
  const tl=L0+C,om=125.04-1934.136*jc,lam=tl-0.00569-0.00478*Math.sin(om*RAD);
  const eps0=23+(26+(21.448-jc*(46.815+jc*(0.00059-jc*0.001813)))/60)/60,eps=eps0+0.00256*Math.cos(om*RAD);
  const dec=Math.asin(Math.sin(eps*RAD)*Math.sin(lam*RAD))*DEG;
  const y=Math.tan(eps*RAD/2)**2,L0r=L0*RAD,eqt=4*DEG*(y*Math.sin(2*L0r)-2*e*Math.sin(Mr)+4*e*y*Math.sin(Mr)*Math.cos(2*L0r)-0.5*y*y*Math.sin(4*L0r)-1.25*e*e*Math.sin(2*Mr));
  const utcMin=((ms/60000)%1440+1440)%1440,tst=((utcMin+eqt+4*lon)%1440+1440)%1440;let ha=tst/4-180;if(ha<-180)ha+=360;
  const la=lat*RAD,dr=dec*RAD,cz=clamp(Math.sin(la)*Math.sin(dr)+Math.cos(la)*Math.cos(dr)*Math.cos(ha*RAD),-1,1),zen=Math.acos(cz)*DEG,elG=90-zen;
  let az=0;const den=Math.cos(la)*Math.sin(zen*RAD);if(Math.abs(den)>1e-6){const c=clamp((Math.sin(la)*cz-Math.sin(dr))/den,-1,1);az=ha>0?(Math.acos(c)*DEG+180)%360:(540-Math.acos(c)*DEG)%360;}else az=lat>0?180:0;
  let ref=0;const te=Math.tan(elG*RAD);
  if(elG<=85){ref=elG>5?58.1/te-0.07/te**3+0.000086/te**5:elG>-0.575?1735+elG*(-518.2+elG*(103.4+elG*(-12.79+elG*0.711))):-20.772/te;ref/=3600;}
  return {el:elG+ref,elGeo:elG,az,dec,eqt,ha};};
/* moon (Meeus ch. 47, short series): returns apparent elevation (parallax applied), azimuth, illuminated fraction, phase angle info */
S.moonPos=function(ms,lat,lon){const jd=S.julian(ms),T=(jd-2451545)/36525;
  const Lp=218.3164477+481267.88123421*T,D=(297.8501921+445267.1114034*T)*RAD,Ms=(357.5291092+35999.0502909*T)*RAD,Mp=(134.9633964+477198.8675055*T)*RAD,F=(93.2720950+483202.0175233*T)*RAD;
  const lm=Lp+6.288774*Math.sin(Mp)+1.274027*Math.sin(2*D-Mp)+0.658314*Math.sin(2*D)+0.213618*Math.sin(2*Mp)-0.185116*Math.sin(Ms)-0.114332*Math.sin(2*F)+0.058793*Math.sin(2*D-2*Mp)+0.057066*Math.sin(2*D-Ms-Mp)+0.053322*Math.sin(2*D+Mp)+0.045758*Math.sin(2*D-Ms);
  const bm=5.128122*Math.sin(F)+0.280602*Math.sin(Mp+F)+0.277693*Math.sin(Mp-F)+0.173237*Math.sin(2*D-F)+0.055413*Math.sin(2*D-Mp+F)+0.046271*Math.sin(2*D-Mp-F)+0.032573*Math.sin(2*D+F);
  const dist=385000.56-20905.355*Math.cos(Mp)-3699.111*Math.cos(2*D-Mp)-2955.968*Math.cos(2*D)-569.925*Math.cos(2*Mp);
  const eps=(23.439291-0.0130042*T)*RAD,l=lm*RAD,b=bm*RAD;
  const ra=Math.atan2(Math.sin(l)*Math.cos(eps)-Math.tan(b)*Math.sin(eps),Math.cos(l)),dec=Math.asin(Math.sin(b)*Math.cos(eps)+Math.cos(b)*Math.sin(eps)*Math.sin(l));
  const gmst=((280.46061837+360.98564736629*(jd-2451545)+0.000387933*T*T)%360+360)%360,lst=(gmst+lon)*RAD,H=lst-ra,la=lat*RAD;
  const sinEl=Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H);let el=Math.asin(clamp(sinEl,-1,1));
  const az=Math.atan2(-Math.sin(H)*Math.cos(dec),Math.sin(dec)*Math.cos(la)-Math.cos(dec)*Math.sin(la)*Math.cos(H));
  const par=Math.asin(6378.14/dist);el-=par*Math.cos(el);
  /* illuminated fraction from the elongation to the sun (geocentric) */
  const sp=S.sunLonLat(ms),elong=Math.acos(clamp(Math.cos(b)*Math.cos(l-sp*RAD),-1,1)),illum=(1-Math.cos(elong))/2;
  return {el:el*DEG,az:((az*DEG)+360)%360,illum,ra,dec,lst,distKm:dist,elongDeg:elong*DEG,lonEcl:((lm%360)+360)%360};};
S.sunLonLat=function(ms){const jc=(S.julian(ms)-2451545)/36525,L0=280.46646+jc*(36000.76983+jc*0.0003032),M=(357.52911+jc*(35999.05029-0.0001537*jc))*RAD;
  const C=Math.sin(M)*(1.914602-jc*(0.004817+0.000014*jc))+Math.sin(2*M)*(0.019993-0.000101*jc)+Math.sin(3*M)*0.000289;return ((L0+C-0.00569-0.00478*Math.sin((125.04-1934.136*jc)*RAD))%360+360)%360;};
/* unit vector in the world frame (x east, y up, z south) from elevation and azimuth in degrees */
const dirOf=(el,az,out)=>{const e=el*RAD,a=az*RAD;out[0]=Math.sin(a)*Math.cos(e);out[1]=Math.sin(e);out[2]=-Math.cos(a)*Math.cos(e);return out;};

/* ================= Denver clock ================= */
function nthSunday(y,mo,n){const d=new Date(Date.UTC(y,mo,1)),first=(7-d.getUTCDay())%7;return 1+first+7*(n-1);}
S.denverOffsetH=function(ms){const y=new Date(ms).getUTCFullYear(),start=Date.UTC(y,2,nthSunday(y,2,2),9),end=Date.UTC(y,10,nthSunday(y,10,1),8);return ms>=start&&ms<end?-6:-7;};
S.denverToMs=function(y,mo,d,h,mi){const g=Date.UTC(y,mo-1,d,h,mi||0);let off=S.denverOffsetH(g+7*3600000);let ms=g-off*3600000;off=S.denverOffsetH(ms);return g-off*3600000;};
S.msToDenver=function(ms){const o=S.denverOffsetH(ms),d=new Date(ms+o*3600000);return {y:d.getUTCFullYear(),mo:d.getUTCMonth()+1,d:d.getUTCDate(),h:d.getUTCHours(),mi:d.getUTCMinutes(),offH:o};};
S.parseLocal=function(str){const m=/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(str||"");if(!m)return null;return {y:+m[1],mo:+m[2],d:+m[3],h:m[4]!=null?+m[4]:null,mi:m[5]!=null?+m[5]:0};};
S.localString=function(ms){const p=S.msToDenver(ms),z=n=>String(n).padStart(2,"0");return p.y+"-"+z(p.mo)+"-"+z(p.d)+"T"+z(p.h)+":"+z(p.mi);};
/* the first time after local solar noon when the sun is at elevation target (degrees), found by search and bisection */
S.eveningTime=function(y,mo,d,target,lat,lon){let a=S.denverToMs(y,mo,d,12,0),step=600000,b=a,n=0;while(n++<150&&S.sunPos(b,lat,lon).el>target)b+=step;if(n>=150)return a+14*3600000;a=b-step;
  for(let i=0;i<30;i++){const m=(a+b)/2;if(S.sunPos(m,lat,lon).el>target)a=m;else b=m;}return b;};
S.morningTime=function(y,mo,d,target,lat,lon){let b=S.denverToMs(y,mo,d,12,0),a=b-600000,n=0;while(n++<150&&S.sunPos(a,lat,lon).el>target)a-=600000;if(n>=150)return b-14*3600000;b=a+600000;
  for(let i=0;i<30;i++){const m=(a+b)/2;if(S.sunPos(m,lat,lon).el>target)b=m;else a=m;}return a;};
const DEFAULT_DATE="2026-09-22";  /* SIM: lessons without a date use the September equinox; 11:00 local gives a sun about 43 degrees high from the southeast, like the old fixed sun */
S.defaultDate=DEFAULT_DATE;

/* ================= state ================= */
const st=S.st={ms0:0,simT0:null,ms:0,lat:39.57,lon:-104.85,sun:null,moon:null,dim:1,haze:false,ovc:false,wet:0,rain:0,tod:"day",fixed:false,clock:null,last:0,derived:"day",lightK:0,dayK:1,cumuli:[],csAmt:0,
  lessonDate:null,applyT:-1,quality:1};
let R=null,K=null,U=null,CU=null,T=null,G=null;

S.latLon=function(x,z){const W=window.FWORLD,m=W&&W.T;if(!m)return [39.57,-104.85];const lat=m.lat0-z/110574,lon=m.lon0+x/(111320*Math.cos(lat*RAD));return [lat,lon];};

/* ================= colors ================= */
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
const SKY=[[-20,0x02050d,0x0a1020],[-12,0x0a1128,0x1b2540],[-8,0x141d45,0x383d66],[-5,0x233468,0x7a6490],[-2,0x35508c,0xd08a80],[0,0x4668a8,0xf0a878],[3,0x4f78b8,0xe8c8a8],[8,0x3f78c0,0xcad4e0],[20,0x2f6cc0,0xb4cde6]];
function skyAt(el,which){const c=which;if(el<=SKY[0][0])return hex(SKY[0][c]);for(let i=1;i<SKY.length;i++)if(el<=SKY[i][0]){const t=(el-SKY[i-1][0])/(SKY[i][0]-SKY[i-1][0]),a=hex(SKY[i-1][c]),b=hex(SKY[i][c]);return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];}return hex(SKY[SKY.length-1][c]);}
/* color of direct sunlight by elevation (reddening with air mass) SIM */
function sunColor(el){const k=sm(1,28,el),k2=sm(-2,6,el);return [1,mix(mix(0.42,0.66,k2),0.96,k),mix(mix(0.2,0.4,k2),0.88,k)];}
const lum=c=>c[0]*0.299+c[1]*0.587+c[2]*0.114;

/* ================= shared uniforms ================= */
S.uniforms=function(){if(U)return U;T=T||window.THREE;
  U={uWet:{value:0},uDayK:{value:1},uLightK:{value:0},uSkyHor:{value:new T.Color(0xb4cde6)},uSkyTop:{value:new T.Color(0x2f6cc0)},uSunL:{value:new T.Vector3(0.35,0.7,0.55).normalize()},uSunT:{value:new T.Vector3(0.35,0.7,0.55).normalize()},uSunC:{value:new T.Vector3(1,0.95,0.85)},
    uCS:{value:Array.from({length:16},()=>new T.Vector3(0,0,1))},uCSAmt:{value:0},uSnowOn:{value:0},uTimeF:{value:0}};return U;};
/* GLSL shared by the ground shaders: cloud shadows on the ground, wet-pavement reflection, snow helper */
S.GLSL=`uniform float uWet,uDayK,uLightK,uCSAmt,uSnowOn,uTimeF;uniform vec3 uSkyHor,uSkyTop,uSunL,uSunT,uSunC;uniform vec3 uCS[16];
float fsH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fsN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(fsH(i),fsH(i+vec2(1.0,0.0)),f.x),mix(fsH(i+vec2(0.0,1.0)),fsH(i+vec2(1.0,1.0)),f.x),f.y);}
float fsCS(vec2 p){float s=0.0;for(int i=0;i<16;i++){vec3 c=uCS[i];float d=length(p-c.xy)/c.z;s+=1.0-smoothstep(0.5,1.0,d);}return clamp(s,0.0,1.0)*uCSAmt;}
vec3 fsWet(vec3 wp,float gloss){if(uWet<0.01)return vec3(0.0);vec3 V=cameraPosition-wp;float dd=length(V);V/=max(dd,0.001);float ndv=clamp(V.y,0.0,1.0);
  float pud=0.55+0.45*smoothstep(0.35,0.7,fsN(wp.xz*0.07)+0.25*fsN(wp.xz*0.9));
  float F=0.04+0.96*pow(1.0-ndv,4.0);vec3 R=vec3(-V.x,V.y,-V.z);vec3 sky=mix(uSkyHor,uSkyTop,pow(clamp(R.y,0.0,1.0),0.5));
  float g=pow(max(dot(R,uSunT),0.0),60.0)*uDayK;
  return (sky*0.8+uSunC*g*1.6)*F*uWet*gloss*pud;}`;
/* patch any shader of a ground material: cloud shadows on the albedo, optional wet reflection added to the final color.
   posVar is the name of the world-position varying in that shader */
S.shadePatch=function(sh,posVar,wetGloss){const u=S.uniforms();Object.assign(sh.uniforms,{uWet:u.uWet,uDayK:u.uDayK,uLightK:u.uLightK,uSkyHor:u.uSkyHor,uSkyTop:u.uSkyTop,uSunL:u.uSunL,uSunT:u.uSunT,uSunC:u.uSunC,uCS:u.uCS,uCSAmt:u.uCSAmt,uSnowOn:u.uSnowOn,uTimeF:u.uTimeF});
  if(sh.fragmentShader.indexOf("fsCS(")<0)sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+S.GLSL);
  sh.fragmentShader=sh.fragmentShader.replace("#include <emissivemap_fragment>","diffuseColor.rgb*=(1.0-0.42*fsCS("+posVar+".xz))"+(wetGloss==null?"*(1.0-0.13*uWet)":"")+";\n#include <emissivemap_fragment>");
  if(wetGloss!=null)sh.fragmentShader=sh.fragmentShader.replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );","gl_FragColor = vec4( outgoingLight+fsWet("+posVar+","+wetGloss.toFixed(2)+"), diffuseColor.a );");};

/* ================= sky dome shader ================= */
const SKYFS=`uniform vec3 top,hor,sunCol,uGlow,sunDir,uMoon;uniform float sunAmt,uGlowAmt,uStars,uMoonA,uNightK;uniform mat3 uStarM;varying vec3 vD;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 d=normalize(vD);float h=d.y,hp=max(h,0.0);vec3 c=mix(hor,top,pow(hp,0.55));if(h<0.0)c=hor;
 vec2 sd=normalize(sunDir.xz+vec2(1e-5)),dd=normalize(d.xz+vec2(1e-5));float az=dot(sd,dd),gv=exp(-hp*5.0);
 c+=uGlow*(pow(max(az,0.0),2.2)+0.10)*gv*uGlowAmt;c+=uGlow*vec3(0.5,0.35,0.6)*pow(max(-az,0.0),2.0)*exp(-hp*7.0)*uGlowAmt*0.18;
 float s=max(dot(d,sunDir),0.0),vis=smoothstep(-0.03,0.0,h);
 c+=sunCol*(pow(s,600.0)*1.6+pow(s,24.0)*0.18+pow(s,5.0)*0.04*(0.3+uGlowAmt))*sunAmt*vis;
 if(uStars>0.01&&h>-0.05){vec3 e=uStarM*d;float ra=atan(e.y,e.x),dec=asin(clamp(e.z,-1.0,1.0));float cd=0.0122,row=floor(dec/cd);float nra=max(floor(6.2832*cos((row+0.5)*cd)/cd),1.0),cr=6.2832/nra,col=floor((ra+3.14159)/cr);vec2 id=vec2(row,col);
  float r1=h21(id);if(r1>0.955){float r2=h21(id+17.3),r3=h21(id+41.7),mg=pow(h21(id+7.1),3.0);vec2 pp=vec2((col+0.25+0.5*r2)*cr-3.14159,(row+0.25+0.5*r3)*cd);vec2 dv=vec2((ra-pp.x)*cos(dec),dec-pp.y);float dist=length(dv);
   float br=smoothstep(0.0017*(0.7+mg*1.3),0.0,dist)*(0.28+mg*1.4);vec3 tint=mix(vec3(1.0,0.86,0.72),vec3(0.74,0.86,1.0),h21(id+3.3));
   c+=tint*br*uStars*smoothstep(0.0,0.12,h)*(1.0-smoothstep(0.0,0.9,pow(max(dot(d,uMoon),0.0),40.0))*0.8);}}
 if(uMoonA>0.01){float m=dot(d,uMoon);if(m>0.9){vec3 u=normalize(cross(vec3(0.0,1.0,0.0),uMoon)),v=cross(uMoon,u);float r=0.0085;vec2 q=vec2(dot(d,u),dot(d,v))/r;float rr=dot(q,q);
   float halo=pow(max(m,0.0),900.0)*0.20;c+=vec3(0.75,0.82,1.0)*halo*uMoonA*uNightK;
   if(rr<1.0&&h>-0.01){vec3 n=u*q.x+v*q.y-uMoon*sqrt(1.0-rr);float lit=smoothstep(-0.06,0.12,dot(n,sunDir));float mar=0.78+0.22*sin(q.x*5.0+1.0)*sin(q.y*4.0+0.5)+0.1*sin(q.x*13.0)*sin(q.y*11.0);
    vec3 mc=vec3(0.93,0.92,0.86)*mar*(lit+0.07);float edge=1.0-smoothstep(0.92,1.0,rr);c=mix(c,mc*mix(0.75,1.25,uNightK),edge*uMoonA*mix(0.55,1.0,uNightK));}}}
 gl_FragColor=vec4(c,1.0);}`;

/* ================= init ================= */
S.init=function(Rr){R=Rr;T=window.THREE;G=window.FGFX;K=R._sky;S.uniforms();
  const sky=K.sky,su=K.skyU;Object.assign(su,{uGlow:{value:new T.Color(1,0.5,0.2)},uGlowAmt:{value:0},uStars:{value:0},uMoon:{value:new T.Vector3(0,-1,0)},uMoonA:{value:0},uNightK:{value:0},uStarM:{value:new T.Matrix3()}});
  sky.material.fragmentShader=SKYFS;sky.material.needsUpdate=true;
  const oSet=R.setTime;R.setTime=function(tod,o){if(o!==undefined||!st.ms0)resolve(tod,o);const d=derive();oSet.call(R,d);apply(true);};
  const oCol=R.skyColors;R.skyColors=function(){oCol.apply(R,arguments);if(st.sun)apply(true);};
  const oWx=R.setWeather;R.setWeather=function(o){const r=oWx.apply(R,arguments);o=o||{};{const cl=(o.layers&&o.layers.length)?o.layers:(o.cloud?[o.cloud]:[]),ov=cl.filter(l=>l&&l.cover>=0.7&&!l.cb).sort((a,b)=>a.baseFt-b.baseFt)[0];st.dim=ov&&ov.cover>0.85?0.72:ov?0.78:o.ts?0.85:1;}st.ovc=st.dim<0.8;R.ovc=st.ovc;{const cl=(o.layers&&o.layers.length)?o.layers:(o.cloud?[o.cloud]:[]),mc=cl.reduce((m,l)=>Math.max(m,l&&l.cover||0),0),pr=o.precip?0:1,vk=sm(3,6,o.visSM==null?40:o.visSM);st.skyVis=(mc>=0.7?0:1-Math.min(1,mc*1.4))*pr*vk;}st.haze=!!o.haze;
    const pr=o.precip;st.rain=pr&&pr.kind==="rain"?(0.6+0.4*Math.min(1,pr.heavy||0)):0;st.wet=o.wet!=null?+o.wet:st.rain;st.snowing=!!(pr&&pr.kind==="snow");if(st.sun)apply(true);return r;};
  const oSea=R.setSeason;R.setSeason=function(sv){const r=oSea.apply(R,arguments);if(U)U.uSnowOn.value=R.season==="winter"?1:0;return r;};
  S.setFx(R.q.fx);
  /* start from the default time so a lesson that never calls setTime still works */
  resolve("day",undefined);apply(true);};
S.setFx=function(n){if(n!==st.quality&&R&&R._sky&&R._sky.invalidateClouds)R._sky.invalidateClouds();st.quality=n;if(U)apply(true);};

/* ================= time ================= */
function derive(){const el=st.sun?st.sun.el:30;return el>=3?"day":el>=-8?"dusk":"night";}
/* decide the simulated time from the lesson (tod, optional date), a free flight clock string, or "now" */
function resolve(tod,o){let lessonDate=(o&&o.date)||null;if(!lessonDate)try{const g=window.GS&&GS.sim&&GS.sim._dbg&&GS.sim._dbg();lessonDate=g&&g.Ls&&g.Ls.lesson&&g.Ls.lesson.date||null;}catch(e){}
  let sim=null;try{sim=GS.sim._dbg().sim;}catch(e){}sim=sim||S._simRef;const pos=sim&&sim.pos,ll=pos?S.latLon(pos[0],pos[2]):S.latLon(0,0);let lat=ll[0],lon=ll[1],ms;
  const clock=(o&&o.clock)||(tod==="clock"?lessonDate:null);
  if(tod==="now"||(tod==="clock"&&!clock)){ms=Date.now();}
  else if(clock){const p=S.parseLocal(clock);ms=p?S.denverToMs(p.y,p.mo,p.d,p.h==null?12:p.h,p.mi):Date.now();}
  else{const dp=S.parseLocal(lessonDate)||S.parseLocal(DEFAULT_DATE);
    if(dp.h!=null)ms=S.denverToMs(dp.y,dp.mo,dp.d,dp.h,dp.mi);
    else if(tod==="dusk")ms=S.eveningTime(dp.y,dp.mo,dp.d,-1.5,lat,lon);
    else if(tod==="night")ms=Math.max(S.eveningTime(dp.y,dp.mo,dp.d,-20,lat,lon),S.denverToMs(dp.y,dp.mo,dp.d,21,0));
    else if(tod==="dawn")ms=S.morningTime(dp.y,dp.mo,dp.d,-1.5,lat,lon);
    else ms=S.denverToMs(dp.y,dp.mo,dp.d,11,0);}
  st.ms0=ms;st.ms=ms;st.simT0=null;st.tod=tod;st.lat=lat;st.lon=lon;st.lessonDate=lessonDate;compute();}
function compute(){st.sun=S.sunPos(st.ms,st.lat,st.lon);st.moon=S.moonPos(st.ms,st.lat,st.lon);}
S.setClock=function(iso){const p=S.parseLocal(iso);if(!p)return false;st.ms0=st.ms=S.denverToMs(p.y,p.mo,p.d,p.h==null?12:p.h,p.mi);st.simT0=null;compute();if(R){R.setTime(derive_for_set(),undefined);}return true;};
function derive_for_set(){return derive();}
/* the free flight date and time picker: a datetime-local input, default now in Denver time */
S.clockInput=function(el){const i=el("input",{type:"datetime-local",id:"ff-clock"});i.value=S.localString(Date.now());i.step=60;return i;};
S.state=()=>({ms:st.ms,local:S.localString(st.ms),lat:st.lat,lon:st.lon,sun:st.sun,moon:st.moon,derived:derive(),lightK:st.lightK,dayK:st.dayK,wet:st.wet,tod:st.tod});

/* ================= apply: lights, sky colors, night switch ================= */
const tmp3=[0,0,0],tmpM=[0,0,0];
function apply(force){if(!R||!K||!st.sun)return;const sun=st.sun,moon=st.moon,el=sun.el,dim=st.above?1:st.dim,ovc=st.ovc&&!st.above;
  const lvl=sm(-10,6,el),sunW=sm(-2.5,6,el),sunK=sm(2,30,el);
  const lightK=sm(5,-7,el);st.lightK=lightK;st.dayK=lvl;R.lightK=lightK;R.dayK=lvl;
  /* direct light: sun by day, moon at night */
  const Isun=0.95*dim*sunW*(0.62+0.38*sunK),Imoon=0.12*moon.illum*sm(0,12,moon.el)*(1-sm(-6,2,el))*(ovc?0.5:1);
  const sc=sunColor(el);dirOf(el,sun.az,tmp3);K.skyU.sunDir.value.set(tmp3[0],tmp3[1],tmp3[2]);U.uSunT.value.set(tmp3[0],tmp3[1],tmp3[2]);
  let useMoon=Imoon>Isun&&moon.el>0;dirOf(useMoon?moon.el:Math.max(el,1.5),useMoon?moon.az:sun.az,tmpM);
  K.sunDir.set(tmpM[0],tmpM[1],tmpM[2]);K.sun.intensity=useMoon?Imoon:Isun;if(useMoon)K.sun.color.setRGB(0.72,0.8,1);else K.sun.color.setRGB(sc[0],sc[1],sc[2]);
  U.uSunL.value.copy(K.sunDir);U.uSunC.value.set(sc[0],sc[1],sc[2]).multiplyScalar(sunW);
  if(G&&G.uniforms)G.uniforms().uSunD.value.copy(K.sunDir).normalize();
  /* ambient */
  const top=skyAt(el,1),hor=skyAt(el,2);let tc=top.slice(),hc=hor.slice();
  if(ovc){const lt=lum(tc)*1.05,lh=lum(hc)*1.0;tc=[mix(tc[0],lt*0.98,0.78),mix(tc[1],lt*1.02,0.78),mix(tc[2],lt*1.08,0.78)];hc=[mix(hc[0],lh*0.98,0.7)*1.02,mix(hc[1],lh*1.01,0.7)*1.03,mix(hc[2],lh*1.05,0.7)*1.03];}
  else if(st.haze){const l=lum(hc);hc=[mix(hc[0],l*1.07,0.4),mix(hc[1],l*1.0,0.4),mix(hc[2],l*0.9,0.4)];}
  K.hemi.intensity=0.12+0.63*lvl+0.04*moon.illum*(1-lvl)*(moon.el>0?1:0);
  K.hemi.color.setRGB(mix(0.5,0.886,lvl),mix(0.56,0.937,lvl),mix(0.8,1.0,lvl));
  /* hemisphere sky color follows the sky: warm near sunrise, blue-gray at dusk */
  {const w=sm(8,-1,el)*sm(-10,-1,el)*0.55;K.hemi.color.r=mix(K.hemi.color.r,1,w*0.5);K.hemi.color.g=mix(K.hemi.color.g,0.78,w*0.4);K.hemi.color.b=mix(K.hemi.color.b,0.7,w*0.4);}
  K.hemi.groundColor.setRGB(mix(0.2,0.42,lvl),mix(0.2,0.38,lvl),mix(0.22,0.31,lvl));
  K.skyU.top.value.setRGB(tc[0],tc[1],tc[2]);K.skyU.hor.value.setRGB(hc[0],hc[1],hc[2]);K.fog.color.setRGB(hc[0],hc[1],hc[2]);
  K.scene.background.setRGB(hc[0]*0.92,hc[1]*0.92,hc[2]*0.95);R.baseBg=K.scene.background.getHex();
  U.uSkyHor.value.setRGB(hc[0],hc[1],hc[2]);U.uSkyTop.value.setRGB(tc[0],tc[1],tc[2]);
  K.skyU.sunCol.value.setRGB(sc[0],sc[1]*1.0,sc[2]*1.0);K.skyU.sunAmt.value=ovc?0:1;
  /* twilight glow */
  const gAmt=Math.exp(-Math.pow((el-0.5)/4.6,2))*(ovc?0.25:1)*(el<-1?sm(-10,-3,el)*0.9+0.1:1);const gc=el>-1?[1,0.52,0.22]:el>-4?[mix(0.95,1,(el+4)/3),mix(0.38,0.52,(el+4)/3),mix(0.45,0.22,(el+4)/3)]:[mix(0.35,0.95,sm(-10,-4,el)),mix(0.38,0.38,0),mix(0.7,0.45,sm(-10,-4,el))];
  K.skyU.uGlow.value.setRGB(gc[0],gc[1],gc[2]);K.skyU.uGlowAmt.value=gAmt*0.75;st.twi=gAmt;
  const sv=st.above?1:(st.skyVis==null?1:st.skyVis);K.skyU.uStars.value=sv*sm(-5,-13,el)*(1-0.55*moon.illum*(moon.el>0?1:0));
  dirOf(moon.el,moon.az,tmpM);K.skyU.uMoon.value.set(tmpM[0],tmpM[1],tmpM[2]);K.skyU.uMoonA.value=moon.el>-3?sv:0;K.skyU.uNightK.value=sm(0,-8,el);
  starMatrix(moon.lst);
  /* terrain and airport dimming, lights */
  const tdim=0.35+0.65*sm(-14,-1,el),fdim=0.35+0.65*sm(-12,0,el);K.terrMat.color.setScalar(tdim);K.farMat.color.setScalar(tdim);if(K.waterFx)K.waterFx.uniforms.uDim.value=0.3+0.7*sm(-12,2,el);
  if(window.FAIRPORT){if(force||Math.abs(fdim-(st._fd||0))>0.01){FAIRPORT.setDim(fdim);st._fd=fdim;}const on=lightK>0.12;if(force||on!==st._an){FAIRPORT.setNight(on);st._an=on;}}
  K.nightGroup.visible=lightK>0.03;K.nightGroup.children.forEach(c=>{const m=c.material;if(!m||!m.transparent||(R.beacons&&R.beacons.indexOf(c)>=0))return;if(m._bo===undefined)m._bo=m.opacity;m.opacity=m._bo*clamp(lightK*1.3,0,1);});
  K.treeMat.color.setRGB(mix(0.055,0.165,tdim)*0.7+0.0,mix(0.08,0.24,tdim)*0.75,mix(0.05,0.15,tdim)*0.7);K.leafMat.color.setRGB(mix(0.07,0.25,tdim),mix(0.1,0.35,tdim),mix(0.05,0.17,tdim));
  if(window.FSKY&&FSKY.setTime&&st.lastTod!==derive()){FSKY.setTime(derive());st.lastTod=derive();}
  /* clouds */
  const cu=S.cloudUniforms();cu.uSunC.value.set(sc[0],sc[1],sc[2]).multiplyScalar(Isun>0.001?(0.3+0.6*Math.min(1,Isun/0.95)):0);
  const ambDay=[0.82,0.88,0.98],ambN=[0.030,0.038,0.075];const al=sm(-14,4,el);cu.uAmb.value.set(mix(ambN[0],ambDay[0],al),mix(ambN[1],ambDay[1],al),mix(ambN[2],ambDay[2],al)).multiplyScalar(ovc?0.9:1);
  if(moon.el>0&&el<-4)cu.uAmb.value.addScalar(0.05*moon.illum);cu.uSunL.value.copy(K.sunDir);cu.uGlow.value.set(gc[0],gc[1],gc[2]);cu.uTwi.value=gAmt;cu.uDay.value=al;cu.uHor.value.set(hc[0],hc[1],hc[2]);
  /* the in-cloud look */
  R.cloudBg=function(){const l=Math.max(0.05,lvl*0.95+0.06);return ((Math.round(0xc3*l)&255)<<16)|((Math.round(0xc8*l)&255)<<8)|(Math.round(0xcd*l*0.98+8*(1-l))&255);};
  U.uDayK.value=lvl;U.uLightK.value=lightK;U.uWet.value=st.wet;U.uSnowOn.value=R.season==="winter"?1:0;
  st.csAmt=ovc?0:sm(5,16,el)*(Isun>0.05?1:0);U.uCSAmt.value=st.csAmt*0.9;
  /* the old code reads R.tod */
  R.tod=derive();}
function starMatrix(lstRad){const m=K.skyU.uStarM.value,la=st.lat*RAD,c=Math.cos(lstRad),s=Math.sin(lstRad),cl=Math.cos(la),sl=Math.sin(la);
  /* world = A * equatorial ; the shader needs equatorial = A^T * world, and three's Matrix3.set takes row-major values.
     rows of A: world x = -s X + c Y ; world y = cl (c X + s Y) + sl Z ; world z = sl (c X + s Y) - cl Z */
  const A=[-s,c,0, cl*c,cl*s,sl, sl*c,sl*s,-cl];m.set(A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]);}

/* ================= per frame ================= */
S.frame=function(sim,dt){if(!R||!K)return;S._simRef=sim;const p=sim.pos;
  if(st.simT0==null){st.simT0=sim.t||0;st.rt=performance.now();}
  const ms=st.ms0+((sim.t||0)-st.simT0)*1000,now=performance.now();
  if(now-(st.fT||0)>500){st.fT=now;const ll=S.latLon(p[0],p[2]);st.lat=ll[0];st.lon=ll[1];st.ms=ms;const prevEl=st.sun?st.sun.el:99;compute();
    if(Math.abs(st.sun.el-prevEl)>0.02||!st.fApplied){apply(false);st.fApplied=true;}
    {/* above the top of the lowest overcast or broken deck the sky is clear and the sun is full strength */const bands=R.imcBands,cy=K.cam?K.cam.position.y:p[1],ab=!!(bands&&bands.length&&cy>bands[0][1]+30);if(ab!==!!st.above){st.above=ab;apply(true);}}
    cloudShadows(p);S.extrasVisible();}
  const t=now/1000%3600;U.uTimeF.value=t;frameClouds(sim,p);spray(sim,dt);};
S.tick=function(secs){/* test hook: jump the clock forward */st.ms0+=secs*1000;st.ms+=secs*1000;compute();apply(true);};

/* ================= clouds ================= */
let CUN=null;
S.cloudUniforms=function(){if(CUN)return CUN;T=T||window.THREE;CUN={uSunC:{value:new T.Vector3(1,1,1)},uAmb:{value:new T.Vector3(0.6,0.7,0.85)},uSunL:{value:new T.Vector3(0.3,0.7,0.5)},uGlow:{value:new T.Color(1,0.5,0.2)},uTwi:{value:0},uDay:{value:1},uHor:{value:new T.Color(0xb4cde6)},uTime:{value:0}};return CUN;};
const FOGV=`#include <fog_pars_vertex>\n#include <logdepthbuf_pars_vertex>`,FOGF=`#include <fog_pars_fragment>\n#include <logdepthbuf_pars_fragment>`;
let puffTex=null;
function makePuffAtlas(){if(puffTex)return puffTex;const c=document.createElement("canvas");c.width=c.height=256;const g=c.getContext("2d");let sd=12345;const rn=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296;};
  for(let v=0;v<4;v++){const ox=(v%2)*128,oy=(v>>1)*128;g.save();g.beginPath();g.rect(ox,oy,128,128);g.clip();
    for(let i=0;i<46;i++){const a=rn()*6.283,r=Math.pow(rn(),0.7)*36,x=ox+64+Math.cos(a)*r,y=oy+64+Math.sin(a)*r*0.82+4,rad=10+rn()*(26-r*0.2),gr=g.createRadialGradient(x,y,0,x,y,rad);
      const sh=Math.round(190+rn()*65);gr.addColorStop(0,"rgba("+sh+","+sh+","+sh+",0.55)");gr.addColorStop(0.6,"rgba("+sh+","+sh+","+sh+",0.28)");gr.addColorStop(1,"rgba("+sh+","+sh+","+sh+",0)");g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);}
    g.restore();}
  puffTex=new T.CanvasTexture(c);puffTex.minFilter=T.LinearMipmapLinearFilter;puffTex.anisotropy=2;return puffTex;}
function cumulusMaterial(){const cu=S.cloudUniforms(),uni=T.UniformsUtils.merge([T.UniformsLib.fog,{}]);Object.assign(uni,cu,{uTex:{value:makePuffAtlas()},uOpa:{value:1}});
  return new T.ShaderMaterial({uniforms:uni,fog:true,transparent:true,depthWrite:false,
    vertexShader:`attribute vec2 corner;attribute float sz;attribute vec4 nt;attribute vec2 vt;varying vec2 vUV,vAt;varying vec3 vR,vU,vT,vN;varying float vTH,vDist;
#include <common>\n${FOGV}
void main(){vec3 toCam=cameraPosition-position;float dist=length(toCam);vec3 Tc=toCam/dist;vec3 up=abs(Tc.y)>0.97?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);vec3 Rr=normalize(cross(up,Tc));vec3 Uu=cross(Tc,Rr);
 vec3 wp=position+(Rr*corner.x+Uu*corner.y)*sz;vec4 mvPosition=viewMatrix*vec4(wp,1.0);gl_Position=projectionMatrix*mvPosition;
 vUV=corner;vR=Rr;vU=Uu;vT=Tc;vN=nt.xyz;vTH=nt.w;vAt=vt;vDist=dist/sz;
#include <logdepthbuf_vertex>
#include <fog_vertex>
}`,
    fragmentShader:`uniform sampler2D uTex;uniform vec3 uSunC,uAmb,uSunL,uGlow,uHor;uniform float uTwi,uDay,uOpa;varying vec2 vUV,vAt;varying vec3 vR,vU,vT,vN;varying float vTH,vDist;
#include <common>\n${FOGF}
void main(){
#include <logdepthbuf_fragment>
 float r2=dot(vUV,vUV);if(r2>1.0)discard;float vi=floor(vAt.x+0.5);vec2 tuv=vec2(mod(vi,2.0),floor(vi*0.5))*0.5+(vUV*0.5+0.5)*0.5;vec4 tx=texture2D(uTex,tuv);float a=tx.a;if(a<0.01)discard;
 float above=smoothstep(0.05,0.55,vT.y);vec3 N=normalize(vR*vUV.x+vU*vUV.y+vT*sqrt(max(1.0-r2,0.0))+vN*0.9+vec3(0.0,above*1.1,0.0));float dif=dot(N,uSunL);float lit=smoothstep(-0.45,0.75,dif);
 float bot=mix(mix(0.66,1.0,smoothstep(0.0,0.32,vTH)),1.0,above);
 vec3 col=uAmb*(0.7+0.3*lit)*bot+uSunC*lit*0.98*mix(0.55,1.0,smoothstep(0.0,0.5,vTH));
 col*=0.9+0.2*tx.r*vAt.y;col=min(col,vec3(1.18));
 float side=smoothstep(-0.3,0.9,dot(normalize(vec3(uSunL.x,0.0,uSunL.z)+vec3(1e-4)),normalize(vec3(vT.x,0.0,vT.z)+vec3(1e-4))));
 col+=uGlow*uTwi*(1.0-smoothstep(0.0,0.45,vTH))*(0.2+0.5*side)*0.9;
 float fade=smoothstep(0.25,1.1,vDist);gl_FragColor=vec4(col,a*uOpa*fade);
#include <fog_fragment>
}`});}
const DECKV=`varying vec3 vW;\n#include <common>\n${FOGV}\nvoid main(){vec4 wp=modelMatrix*vec4(position,1.0);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <logdepthbuf_vertex>\n#include <fog_vertex>\n}`;
const DECKF=`uniform vec3 uSunC,uAmb,uSunL,uGlow,uHor;uniform float uTwi,uDay,uCover,uTopSide,uOct,uTime;varying vec3 vW;
#include <common>\n${FOGF}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hs(i),hs(i+vec2(1.0,0.0)),f.x),mix(hs(i+vec2(0.0,1.0)),hs(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p,float dist){float a=0.5,s=0.0,w=1.0;for(int i=0;i<5;i++){if(float(i)>=uOct)break;float fadeD=1.0-smoothstep(2500.0*pow(2.0,float(i)),14000.0*pow(2.0,float(i)),dist);s+=a*vn(p)*(i<2?1.0:fadeD)+(i<2?0.0:a*0.5*(1.0-fadeD));p=p*2.03+vec2(17.1,9.2);a*=0.5;}return s;}
void main(){
#include <logdepthbuf_fragment>
 vec3 V=vW-cameraPosition;float dist=length(V);V/=dist;vec2 p=(vW.xz+uTime*vec2(2.0,0.8))/5200.0;float f=fbm(p,dist);
 float thr=uCover>=0.98?-1.0:0.56-0.55*(uCover-0.5);float al=uCover>=0.98?1.0:smoothstep(thr,thr+0.10,f);if(al<0.01)discard;
 vec3 col;
 if(uTopSide>0.5){float e=0.006;float fx=fbm(p+vec2(e,0.0),dist)-f,fz=fbm(p+vec2(0.0,e),dist)-f;float d2=fbm(p*5.0+vec2(3.1,7.7),dist*3.0)-0.5;
  vec3 n=normalize(vec3(-fx/e*0.35-d2*0.35,1.0,-fz/e*0.35+d2*0.3));float dif=dot(n,uSunL);
  float lit=smoothstep(-0.25,0.85,dif);col=uAmb*0.30+uSunC*(0.18+0.55*lit)*(0.84+0.28*f);col=mix(col,vec3(dot(col,vec3(0.333))),0.10);
  col*=0.80+0.30*smoothstep(0.30,0.80,f+d2*0.4);col+=uGlow*uTwi*0.35;col=min(col,vec3(1.0));}
 else{float thick=smoothstep(0.35,0.85,f);vec3 dark=uAmb*(0.74-0.26*thick)+uSunC*0.10*(1.0-thick*0.7);col=dark*(0.92+0.16*vn(p*9.0));
  float rim=1.0-smoothstep(0.0,0.6,al);col+=uAmb*0.35*rim;
  vec2 hd=normalize(V.xz+vec2(1e-4)),sd=normalize(uSunL.xz+vec2(1e-4));col+=uGlow*uTwi*(0.25+0.9*max(dot(hd,sd),0.0))*(0.6+0.4*(1.0-thick));
  col=mix(col,uHor*0.7,0.12);}
 gl_FragColor=vec4(col,al*(uTopSide>0.5?0.98:0.97));
#include <fog_fragment>
}`;
function deckMaterial(cover,top){const cu=S.cloudUniforms(),uni=T.UniformsUtils.merge([T.UniformsLib.fog,{}]);Object.assign(uni,cu,{uCover:{value:cover},uTopSide:{value:top?1:0},uOct:{value:st.quality>=1?5:3}});
  return new T.ShaderMaterial({uniforms:uni,fog:true,transparent:true,depthWrite:false,side:top?T.FrontSide:T.BackSide,vertexShader:DECKV,fragmentShader:DECKF});}
function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
let cumMesh=null,cumQuads=[],cumCam=[1e9,1e9,1e9],cumIdx=null;
/* the cloud builder called from sim-world.js buildClouds. layers: [{baseFt,tops,cover,cb}] in feet MSL; (cx,cz) the field center. Returns true when it handled everything. */
S.buildClouds=function(group,cfg,cx,cz,decks){
  while(group.children.length){const o=group.children[0];group.remove(o);if(o.geometry)o.geometry.dispose();}
  decks.length=0;st.cumuli=[];cumMesh=null;cumQuads=[];if(!cfg||!cfg.length)return true;
  const pos=[],cor=[],szs=[],nt=[],vt=[];let nq=0;const MAXQ=14000,fxq=st.quality>=1?1:0.6;
  const addPuff=(x,y,z,s,nx,ny,nz,th,v,tone)=>{if(nq>=MAXQ)return;for(let k=0;k<4;k++){pos.push(x,y,z);cor.push(k===0||k===3?-1:1,k<2?-1:1);szs.push(s);nt.push(nx,ny,nz,th);vt.push(v,tone);}nq++;};
  cfg.forEach((ly,li)=>{if(!ly||!ly.cover)return;const base=ly.baseFt*FT,top=(ly.tops||ly.baseFt+1500)*FT,rc=rng(Math.floor(cx/20000)*7919+Math.floor(cz/20000)*104729+li*1013+17);
    if(ly.cb){const nc=Math.max(2,Math.round(6*ly.cover));for(let c=0;c<nc;c++){const x0=cx+(rc()-0.5)*70000,z0=cz+(rc()-0.5)*70000,hgt=Math.min(top-base,11000);
      for(let k=0;k<70*fxq+30;k++){const t=Math.pow(k/(70*fxq+30),0.9),y=base+t*hgt,rr=(900*(1-0.35*t)+(t>0.82?3800*(t-0.82)/0.18:0))*(0.4+rc()*0.7),a=rc()*6.283,r=Math.sqrt(rc())*rr,s=1100+rc()*1300+(t>0.8?1400:0)*rc();
        const px=x0+Math.cos(a)*r,pz=z0+Math.sin(a)*r;let nx=px-x0,nz=pz-z0,ny=(t-0.35)*hgt*0.6;const nl=Math.hypot(nx,ny,nz)||1;addPuff(px,y+s*0.3,pz,s,nx/nl,ny/nl,nz/nl,Math.min(1,t*1.1),Math.floor(rc()*4),0.75+rc()*0.5);}}return;}
    if(ly.cover>=0.7){/* a deck, seen from above and below, plus a few ragged puffs under the base */
      const g=new T.PlaneGeometry(120000,120000);g.rotateX(-Math.PI/2);const b=new T.Mesh(g,deckMaterial(ly.cover,false)),t2=new T.Mesh(g,deckMaterial(ly.cover,true));
      b.position.y=base+60;t2.position.y=Math.min(top,base+2500)-60;b.renderOrder=-1;t2.renderOrder=-1;b.frustumCulled=false;t2.frustumCulled=false;group.add(b,t2);decks.push({b,t:t2,cover:ly.cover});
      const nsc=Math.round((ly.cover>0.9?30:60)*fxq);for(let c=0;c<nsc;c++){const x0=cx+(rc()-0.5)*40000,z0=cz+(rc()-0.5)*40000,s=500+rc()*700;addPuff(x0,base-s*0.15,z0,s,0,-0.3,0,0.25,Math.floor(rc()*4),0.85+rc()*0.25);}return;}
    /* few, scattered and light broken cover: individual cumulus with flat bases, lit tops and dark undersides */
    const thick=Math.max(300,Math.min(top-base,2600)),area=50000,nCl=Math.min(560,Math.round(ly.cover*area*area/1e6/2.6*fxq)),metas=[];for(let m=0;m<16;m++)metas.push([cx+(rc()-0.5)*area,cz+(rc()-0.5)*area]);
    for(let c=0;c<nCl;c++){let x0,z0;if(rc()<0.65){const m=metas[Math.floor(rc()*metas.length)];x0=m[0]+(rc()+rc()+rc()-1.5)*7000;z0=m[1]+(rc()+rc()+rc()-1.5)*7000;}else{x0=cx+(rc()-0.5)*area;z0=cz+(rc()-0.5)*area;}
      const H=thick*(0.35+0.65*rc()),Wd=H*(1.0+1.6*rc())+250,np=Math.round(9+Wd/160*0.6+rc()*4),y0=base;
      st.cumuli.push({x:x0,y:y0+H*0.5,z:z0,r:Wd*0.55});
      for(let k=0;k<np;k++){const t=Math.pow(rc(),1.25),a=rc()*6.283,rr=Math.sqrt(rc())*(Wd/2)*(1-t*0.72),s=Wd*0.2*(1-0.45*t)*(0.75+0.5*rc())+90;
        const px=x0+Math.cos(a)*rr,pz=z0+Math.sin(a)*rr,py=y0+t*H+s*0.42;let nx=px-x0,nz=pz-z0,ny=(t*H-H*0.3)*1.1+s*0.2;const nl=Math.hypot(nx,ny,nz)||1;addPuff(px,py,pz,s,nx/nl,ny/nl,nz/nl,t,Math.floor(rc()*4),0.85+rc()*0.3);}}});
  if(!nq){return true;}
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("corner",new T.Float32BufferAttribute(cor,2));geo.setAttribute("sz",new T.Float32BufferAttribute(szs,1));geo.setAttribute("nt",new T.Float32BufferAttribute(nt,4));geo.setAttribute("vt",new T.Float32BufferAttribute(vt,2));
  const ix=new Uint32Array(nq*6);for(let q=0;q<nq;q++){const v=q*4;ix.set([v,v+1,v+2,v,v+2,v+3],q*6);}cumIdx=new T.BufferAttribute(ix,1);cumIdx.setUsage(T.DynamicDrawUsage);geo.setIndex(cumIdx);
  cumQuads=new Array(nq);for(let q=0;q<nq;q++)cumQuads[q]=q;geo.boundingSphere=new T.Sphere(new T.Vector3(cx,3000,cz),120000);
  cumMesh=new T.Mesh(geo,cumulusMaterial());cumMesh.frustumCulled=false;cumMesh.renderOrder=0;cumMesh.userData.pos=pos;group.add(cumMesh);cumCam=[1e9,1e9,1e9];st.nQuads=nq;st.nCumuli=st.cumuli.length;
  return true;};
/* back to front order for the puffs, redone when the camera has moved */
function frameClouds(sim,p){CUN&&(CUN.uTime.value=performance.now()/1000%100000);const cam=K&&K.cam;if(!cumMesh||!cam)return;const c=cam.position;
  if(Math.hypot(c.x-cumCam[0],c.y-cumCam[1],c.z-cumCam[2])<120)return;cumCam=[c.x,c.y,c.z];const pos=cumMesh.userData.pos,n=cumQuads.length,key=new Float32Array(n);
  for(let q=0;q<n;q++){const i=q*12,dx=pos[i]-c.x,dy=pos[i+1]-c.y,dz=pos[i+2]-c.z;key[q]=dx*dx+dy*dy+dz*dz;}
  cumQuads.sort((a,b)=>key[b]-key[a]);const ix=cumIdx.array;for(let k=0;k<n;k++){const v=cumQuads[k]*4;ix[k*6]=v;ix[k*6+1]=v+1;ix[k*6+2]=v+2;ix[k*6+3]=v;ix[k*6+4]=v+2;ix[k*6+5]=v+3;}cumIdx.needsUpdate=true;}
/* ground shadows of scattered cumulus: the 16 nearest cloud centers projected along the sun ray to the ground */
function cloudShadows(p){const u=U.uCS.value;let used=0;if(st.csAmt>0.02&&st.cumuli.length&&st.quality>=1){const W=window.FWORLD,sd=K.sunDir,sy=Math.max(sd.y,0.12),cam=K.cam,cp=cam?cam.position:{x:p[0],z:p[2]};
    const near=[];for(const c of st.cumuli){const gh=W?W.ground(c.x,c.z).h:0,k=(c.y-gh)/sy,sx=c.x-sd.x*k,sz=c.z-sd.z*k,d=Math.hypot(sx-cp.x,sz-cp.z);if(d<22000)near.push([d,sx,sz,c.r*(0.9+0.3*(1-sy))]);}
    near.sort((a,b)=>a[0]-b[0]);for(let i=0;i<16&&i<near.length;i++){u[i].set(near[i][1],near[i][2],near[i][3]);used++;}}
  for(let i=used;i<16;i++)u[i].set(1e9,1e9,1);}

/* ================= wet pavement, snow, light streaks, spray ================= */
/* the generic runway mesh (all airports except KAPA): wet darkening and sky reflection, plowed look, and snow banks beside it */
S.genRunway=function(mesh,Rw,scene,Wd,L){T=window.THREE;const m=mesh.material,hw=Wd/2,u=S.uniforms();
  m.onBeforeCompile=sh=>{S.shadePatch(sh,"vFW",0.9);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vFW;varying vec2 vFU;").replace("#include <begin_vertex>","#include <begin_vertex>\nvFW=(modelMatrix*vec4(transformed,1.0)).xyz;vFU=uv;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 vFU;varying vec3 vFW;").replace("#include <map_fragment>","#include <map_fragment>\n"+
`{float lat=abs(vFU.x-0.5)*${Wd.toFixed(2)},al=vFU.y*${L.toFixed(1)};vec3 c=diffuseColor.rgb;float paintK=smoothstep(0.55,0.75,dot(c,vec3(0.333)));
 c*=mix(1.0,mix(0.62,0.9,paintK),uWet);
 if(uSnowOn>0.5){float nz=fsN(vec2(al*0.05,lat*0.4))*0.6+fsN(vec2(al*0.4,lat*1.7))*0.4;float edge=smoothstep(${(hw-5).toFixed(2)},${(hw-0.6).toFixed(2)},lat);float rem=clamp(edge*(0.5+0.9*nz)-0.12,0.0,1.0);
  c=mix(c*mix(1.0,0.82,1.0-paintK),vec3(0.82,0.84,0.88),rem*0.85);c=mix(c,vec3(0.78,0.8,0.84),smoothstep(0.86,0.96,nz)*0.35*(1.0-paintK));}
 diffuseColor.rgb=c;}`);};
  m.customProgramCacheKey=()=>"fsun-gen";m.needsUpdate=true;
  /* snow banks along both edges, winter only */
  const g=new T.PlaneGeometry(Wd+22,L,1,1);g.rotateX(-Math.PI/2);const p=g.attributes.position;const e0=Rw.e0,e1=Rw.e1;for(let i=0;i<p.count;i++){const t=(L/2-p.getZ(i))/L;p.setY(i,e0+(e1-e0)*t+0.2);}
  const bm=new T.MeshLambertMaterial({color:0xdfe5ee,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  bm.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vBW;varying vec2 vBU;").replace("#include <begin_vertex>","#include <begin_vertex>\nvBW=(modelMatrix*vec4(transformed,1.0)).xyz;vBU=uv;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 vBU;varying vec3 vBW;"+S.GLSL).replace("#include <map_fragment>",`#include <map_fragment>
{float lat=abs(vBU.x-0.5)*${(Wd+22).toFixed(2)},al=vBU.y*${L.toFixed(1)};float nz=fsN(vec2(al*0.07,lat*0.5))*0.65+fsN(vec2(al*0.5,lat*2.0))*0.35;
 float w=${(hw+1.2).toFixed(2)}+2.0+5.5*nz;float a=(1.0-smoothstep(w-2.0,w+1.0,lat))*smoothstep(${(hw-0.3).toFixed(2)},${(hw+0.6).toFixed(2)},lat);
 diffuseColor.rgb*=0.9+0.12*nz;diffuseColor.a=a;}`);
    sh.fragmentShader=sh.fragmentShader.replace("#include <emissivemap_fragment>","diffuseColor.rgb*=1.0-0.42*fsCS(vBW.xz);\n#include <emissivemap_fragment>");Object.assign(sh.uniforms,{uCS:u.uCS,uCSAmt:u.uCSAmt,uWet:u.uWet,uDayK:u.uDayK,uLightK:u.uLightK,uSkyHor:u.uSkyHor,uSkyTop:u.uSkyTop,uSunL:u.uSunL,uSunT:u.uSunT,uSunC:u.uSunC,uSnowOn:u.uSnowOn,uTimeF:u.uTimeF});};
  bm.customProgramCacheKey=()=>"fsun-bank";const bank=new T.Mesh(g,bm);bank.renderOrder=3;bank.visible=false;bank.receiveShadow=true;mesh.add(bank);S._banks=S._banks||[];S._banks.push(bank);};

/* The Centennial field shader (sim-kapa-field.js, FKFIELD). Called from its lam() for every ground overlay material; key is the material:
   rw runway, tx taxiway, ap apron, mk painted lines, pg painted legends, dirt. Adds cloud shadows, wet darkening and reflections, plowed snow. */
S.kfield=function(sh,key){const gl={rw:0.95,tx:0.8,ap:0.7,mk:0.35,pg:0.3}[key];S.shadePatch(sh,"vKW",gl===undefined?null:gl);
  const rp=(a,b)=>{if(sh.fragmentShader.indexOf(a)>=0)sh.fragmentShader=sh.fragmentShader.replace(a,b);};
  if(key==="rw")rp("diffuseColor.rgb=mix(vec3(0.42,0.39,0.33),c,pv);diffuseColor.a=max(pv,sh);",`{
 float lp=abs(r.y);float paintK=clamp(pm*1.2,0.0,1.0);vec3 cc=c;cc*=mix(1.0,0.56,uWet*(1.0-paintK*0.8));
 float snowIn=0.0,snowOut=0.0;vec3 snowC=vec3(0.86,0.88,0.93)*(0.9+0.1*kN(r*0.35));
 if(uSnowOn>0.5){float nz=fsN(vec2(r.x*0.02,lp*0.3))*0.6+fsN(vec2(r.x*0.2,lp*1.1))*0.4;
  float edge0=hw-16.0-12.0*nz;snowIn=smoothstep(edge0,hw-1.0,lp)*0.92;
  float dust=smoothstep(0.64,0.86,fsN(vec2(r.x*0.04,r.y*0.1)+5.0))*0.30;float tr=1.0-smoothstep(0.0,hw*0.45,lp);
  cc*=1.0-0.18*tr;cc=mix(cc,vec3(0.78,0.8,0.84),dust*(1.0-paintK*0.6)*(1.0-tr*0.4));snowOut=smoothstep(hw-2.0,hw+0.3,lp)*(1.0-smoothstep(hw+6.0,hw+11.0,lp));}
 cc=mix(cc,snowC,snowIn);vec3 base=mix(mix(vec3(0.42,0.39,0.33),c,pv),snowC,snowOut);
 diffuseColor.rgb=mix(base,cc,pv);diffuseColor.a=max(max(pv,sh),snowOut);}`);
  else if(key==="tx")rp("diffuseColor.rgb=c;diffuseColor.a=1.0-smoothstep(hw-0.35,hw+0.35,tl);",`{
 vec3 cc=c*mix(1.0,0.6,uWet);float a=1.0-smoothstep(hw-0.35,hw+0.35,tl);
 if(uSnowOn>0.5){float nz=fsN(vec2(vTx.y*0.07,tl*0.5))*0.6+fsN(vec2(vTx.y*0.5,tl*1.8))*0.4;vec3 sc=vec3(0.86,0.88,0.93)*(0.9+0.1*nz);
  float bank=smoothstep(hw-1.2-1.6*nz,hw-0.1,tl);cc=mix(cc*0.93,sc,bank*0.95);
  float sb=smoothstep(hw-0.3,hw+0.2,tl)*(1.0-smoothstep(hw+0.8,hw+2.3,tl))*(0.45+0.55*nz);a=max(a,sb*0.92);cc=mix(cc,sc,sb);}
 diffuseColor.rgb=cc;diffuseColor.a=a;}`);
  else if(key==="ap")rp("diffuseColor.rgb=c;",`{vec3 cc=c*mix(1.0,0.62,uWet);if(uSnowOn>0.5){float nz=fsN(vKW.xz*0.06)*0.6+fsN(vKW.xz*0.4)*0.4;cc=mix(cc*0.9,vec3(0.84,0.86,0.9)*(0.92+0.08*nz),smoothstep(0.52,0.78,nz)*0.8);}diffuseColor.rgb=cc;}`);
  else if(key==="mk"){rp("diffuseColor.rgb*=wear;","diffuseColor.rgb*=wear*(1.0-0.15*uWet);");rp("diffuseColor.a=a*min(","diffuseColor.a=a*(1.0-0.55*uSnowOn*smoothstep(0.5,0.78,fsN(vKW.xz*0.3)))*min(");}};
/* light streaks for the Centennial lights: src is the FKFIELD light list {p,c1,c2,d}; g0 its ground function */
S.kreflect=function(parent,L,g0){return S.streaks(parent,{pos:L.p,c1:L.c1,c2:L.c2,d:L.d},{groundY:(x,z,y)=>{const g=g0(x,z);return y-g<1.0?y-0.12:g+0.06;}});};

/* wet reflection streaks of point lights on the pavement: a flat glow quad lying on the ground at the foot of each light, stretched toward the viewer,
   drawn only when it is wet and dark. src: {pos:[x,y,z...], col:[r,g,b...] optional, dir:[dx,dz,mode...] optional (same logic as the KAPA light shader)}. */
S.streaks=function(parent,src,opts){T=window.THREE;opts=opts||{};const n=src.pos.length/3;if(!n)return null;const W=window.FWORLD;
  const P=[],C=[],Cn=[],D=[],corn=[],ix=[];
  for(let i=0;i<n;i++){const x=src.pos[i*3],y=src.pos[i*3+1],z=src.pos[i*3+2],gy=opts.groundY?opts.groundY(x,z,y):(W?W.ground(x,z).h:y-0.3);const c1=src.c1?[src.c1[i*3],src.c1[i*3+1],src.c1[i*3+2]]:(opts.color||[1,0.9,0.7]);const c2=src.c2?[src.c2[i*3],src.c2[i*3+1],src.c2[i*3+2]]:c1;
    const dd=src.d?[src.d[i*3],src.d[i*3+1],src.d[i*3+2]]:[0,0,0];const v=P.length/3;
    for(let k=0;k<4;k++){P.push(x,gy+0.22,z);C.push(...c1);Cn.push(...c2);D.push(...dd);corn.push(k<2?0:1,k%2?1:0);}
    ix.push(v,v+1,v+2,v+1,v+3,v+2);}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setAttribute("c1",new T.Float32BufferAttribute(C,3));g.setAttribute("c2",new T.Float32BufferAttribute(Cn,3));g.setAttribute("ld",new T.Float32BufferAttribute(D,3));g.setAttribute("cn",new T.Float32BufferAttribute(corn,2));g.setIndex(ix);
  const u=S.uniforms(),mat=new T.ShaderMaterial({uniforms:{uWet:u.uWet,uLightK:u.uLightK,uAmt:{value:opts.amt||1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,
    vertexShader:`attribute vec3 c1,c2,ld;attribute vec2 cn;uniform float uWet,uLightK,uAmt;varying vec3 vC;varying vec2 vQ;
#include <common>\n#include <logdepthbuf_pars_vertex>
void main(){vec3 tc=cameraPosition-position;float dist=length(tc);vec2 h=normalize(tc.xz+vec2(1e-4));vec3 col=c1;
 if(ld.z>0.5){float f=dot(h,ld.xy);float up=clamp(tc.y/dist,0.0,1.0);float beam=1.0-smoothstep(0.25,0.6,up);col=f>=0.0?c1*smoothstep(-0.05,0.3,f):c2*smoothstep(-0.05,0.3,-f);col*=beam;}
 float hh=max(tc.y,0.3);float hd=max(length(tc.xz),1.0);float elev=clamp(tc.y/dist,0.0,1.0);float fres=0.12+0.88*pow(1.0-elev,2.5);
 float ang=hh/hd,dl=0.04;float len=clamp(hd-hh/(ang+dl),2.5,hd*0.9);float w0=0.2+hd*0.0008,w1=w0+len*0.007;
 vec2 side=vec2(-h.y,h.x);float wid=mix(w0,w1,cn.x);vec3 wp=position+vec3(h.x,0.0,h.y)*(cn.x*len)+vec3(side.x,0.0,side.y)*((cn.y-0.5)*2.0*wid);
 vC=col*uWet*uLightK*fres*uAmt*(0.55+0.45*clamp(400.0/dist,0.0,1.0));vQ=vec2(cn.x,(cn.y-0.5)*2.0);
 if(uWet<0.05||uLightK<0.05||dot(col,col)<0.0004||dist>9000.0)wp=position;
 vec4 mv=viewMatrix*vec4(wp,1.0);float kd=length(mv.xyz);mv.xyz*=max(0.0,1.0-(0.06+kd*0.0012)/max(kd,0.01));gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`,
    fragmentShader:`varying vec3 vC;varying vec2 vQ;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\n float a=pow(1.0-vQ.x,1.6)*(1.0-smoothstep(0.0,1.0,abs(vQ.y)));gl_FragColor=vec4(vC*2.2,a*0.8);}`});
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=7;mesh.visible=false;parent.add(mesh);(S._streaks=S._streaks||[]).push(mesh);return mesh;};
/* streaks for a THREE.Points object made of plain point lights */
S.reflPts=function(pts,amt){const a=pts&&pts.geometry&&pts.geometry.attributes.position;if(!a)return null;const col=pts.material.color;const m=S.streaks(pts,{pos:Array.from(a.array)},{color:[col.r,col.g,col.b],amt:amt||1});return m;};

/* spray behind the main wheels on a wet runway (cheap point cloud, only while rolling fast on the ground in rain) */
let sprayPts=null;const SPN=140;let spI=0;
function spray(sim,dt){if(!R||!K)return;const on=st.wet>0.3&&sim.wow&&R.q.fx>=1&&Math.hypot(sim.vel[0],sim.vel[2])>8;
  if(!sprayPts){if(!on)return;const g=new T.BufferGeometry(),a=new Float32Array(SPN*3);for(let i=0;i<SPN;i++)a[i*3+1]=-1e5;g.setAttribute("position",new T.BufferAttribute(a,3));
    sprayPts=new T.Points(g,new T.PointsMaterial({color:0xe4ecf4,size:4.0,sizeAttenuation:true,transparent:true,opacity:0.45,depthWrite:false,fog:true}));sprayPts.frustumCulled=false;sprayPts.userData.v=new Float32Array(SPN*3);sprayPts.userData.age=new Float32Array(SPN);K.scene.add(sprayPts);}
  const a=sprayPts.geometry.attributes.position.array,v=sprayPts.userData.v,age=sprayPts.userData.age;
  if(on){const q=sim.q,pl=K.plane;const sp=Math.hypot(sim.vel[0],sim.vel[2]),n=Math.min(6,Math.ceil(sp*dt*0.9));
    for(let k=0;k<n;k++){for(const side of [-1.2,1.2]){const i=spI++%SPN;const loc=new T.Vector3(-0.2,-1.15,side*1.0);if(pl)loc.applyQuaternion(pl.quaternion).add(pl.position);
      a[i*3]=loc.x;a[i*3+1]=loc.y;a[i*3+2]=loc.z;v[i*3]=-sim.vel[0]*0.15+(Math.random()-0.5)*2.5;v[i*3+1]=1.2+Math.random()*2.2*Math.min(1,sp/30);v[i*3+2]=-sim.vel[2]*0.15+(Math.random()-0.5)*2.5;age[i]=0;}}}
  for(let i=0;i<SPN;i++){if(a[i*3+1]<-9e4)continue;age[i]+=dt;if(age[i]>0.9){a[i*3+1]=-1e5;continue;}v[i*3+1]-=6*dt;a[i*3]+=v[i*3]*dt;a[i*3+1]+=v[i*3+1]*dt;a[i*3+2]+=v[i*3+2]*dt;}
  sprayPts.geometry.attributes.position.needsUpdate=true;sprayPts.material.opacity=0.5*Math.min(1,st.wet);}

/* visibility of the quality-dependent extras, called every half second from frame through apply and here */
S.extrasVisible=function(){const q=R?R.q.fx:0,win=R&&R.season==="winter";(S._banks||[]).forEach(b=>{b.visible=win&&q>=1;});(S._streaks||[]).forEach(m=>{m.visible=st.wet>0.05&&st.lightK>0.05&&q>=1;});};
})();
