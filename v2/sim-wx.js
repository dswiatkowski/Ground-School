/* Weather for the simulator: a METAR decoder (paste a real one from aviationweather.gov or 1800wxbrief), Colorado weather scenarios,
   and the conversion to the simulator's wind, temperature, altimeter, visibility, cloud layers and precipitation.
   Wind in a METAR is reported from TRUE north; the ATIS and tower give it magnetic. */
(function(){
const W={};
const COV={SKC:0,CLR:0,NCD:0,NSC:0,FEW:0.18,SCT:0.42,BKN:0.72,OVC:1,VV:1};
const COVN={FEW:"few",SCT:"scattered",BKN:"broken",OVC:"overcast",VV:"sky obscured, vertical visibility"};
const PRECIP={RA:"rain",SN:"snow",DZ:"drizzle",GR:"hail",GS:"small hail",PL:"ice pellets",SG:"snow grains",UP:"unknown precipitation"};
const OBSC={BR:"mist",FG:"fog",HZ:"haze",FU:"smoke",DU:"dust",SA:"sand",BLSN:"blowing snow"};
const fmt=n=>n.toLocaleString("en-US");
/* decode one METAR. Returns null if it doesn't look like one */
W.parse=function(raw){const s=String(raw||"").toUpperCase().replace(/\s+/g," ").trim();if(!s)return null;
  const t=s.split(" ");const w={raw:s,station:null,layers:[],wx:[],decoded:[],ok:true,warn:[]};let i=0;
  if(t[i]==="METAR"||t[i]==="SPECI")i++;
  if(/^[A-Z][A-Z0-9]{3}$/.test(t[i]||"")){w.station=t[i];i++;}else{w.ok=false;return w;}
  if(/^\d{6}Z$/.test(t[i]||"")){w.time=t[i];i++;}
  if(t[i]==="AUTO"||t[i]==="COR"){w.auto=t[i]==="AUTO";i++;}
  let m;
  if((m=/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/.exec(t[i]||""))){w.windFrom=m[1]==="VRB"?null:+m[1];w.windKt=+m[2];w.gustKt=m[3]?+m[3]-+m[2]:0;w.vrb=m[1]==="VRB";i++;
    if(/^\d{3}V\d{3}$/.test(t[i]||"")){w.varies=t[i];i++;}}
  else w.warn.push("No wind group found, so calm is assumed.");
  /* visibility: 10SM, 1/2SM, 1 1/2SM, M1/4SM, P6SM */
  if(/^\d$/.test(t[i]||"")&&/^\d\/\dSM$/.test(t[i+1]||"")){const f=t[i+1].replace("SM","").split("/");w.visSM=+t[i]+f[0]/f[1];i+=2;}
  else if((m=/^([MP])?(\d+)(?:\/(\d+))?SM$/.exec(t[i]||""))){w.visSM=m[3]?+m[2]/+m[3]:+m[2];if(m[1]==="P")w.visSM=Math.max(w.visSM,10);i++;}
  else if(/^\d{4}$/.test(t[i]||"")){w.visSM=Math.round(+t[i]/1609*10)/10;i++;}
  while(/^R\d{2}[LRC]?\//.test(t[i]||""))i++;/* runway visual range: skipped */
  /* present weather */
  while(i<t.length&&/^(\+|-|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((DZ|RA|SN|SG|IC|PL|GR|GS|UP)+|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)?$/.test(t[i])&&t[i].length>=2&&!/^(SKC|CLR|FEW|SCT|BKN|OVC|NSC|NCD|VV)/.test(t[i])){w.wx.push(t[i]);i++;}
  /* sky */
  while(i<t.length&&(m=/^(SKC|CLR|NSC|NCD|FEW|SCT|BKN|OVC|VV)(\d{3})?(CB|TCU)?$/.exec(t[i]))){if(m[2])w.layers.push({c:m[1],cover:COV[m[1]],agl:+m[2]*100,cb:m[3]||null});i++;}
  if((m=/^(M?\d{2})\/(M?\d{2})?$/.exec(t[i]||""))){const v=x=>x?(x[0]==="M"?-+x.slice(1):+x):null;w.tempC=v(m[1]);w.dewC=v(m[2]);i++;}
  if((m=/^A(\d{4})$/.exec(t[i]||""))){w.altimeter=+m[1]/100;i++;}else if((m=/^Q(\d{4})$/.exec(t[i]||""))){w.altimeter=Math.round(+m[1]/33.8639*100)/100;i++;}
  /* plain English, for practice decoding */
  const d=w.decoded;d.push((w.station||"")+(w.time?", observed day "+w.time.slice(0,2)+" at "+w.time.slice(2,4)+":"+w.time.slice(4,6)+" Zulu":"")+(w.auto?", automated station":""));
  d.push(w.windKt==null?"Wind not reported.":w.windKt===0?"Wind calm.":"Wind "+(w.vrb?"variable":"from "+String(w.windFrom).padStart(3,"0")+"° true")+" at "+w.windKt+" knots"+(w.gustKt?", gusting "+(w.windKt+w.gustKt):"")+(w.varies?", varying "+w.varies.replace("V"," to ")+"°":"")+".");
  if(w.visSM!=null)d.push("Visibility "+(w.visSM>=10?"10 or more":w.visSM)+" statute miles.");
  w.wx.forEach(x=>{let txt="",y=x;const inten=y[0]==="-"?"light ":y[0]==="+"?"heavy ":"";y=y.replace(/^[-+]/,"");const vc=y.startsWith("VC");y=y.replace(/^VC/,"");
    const ts=y.includes("TS"),sh=y.includes("SH"),fz=y.includes("FZ"),bl=y.includes("BL");y=y.replace(/TS|SH|FZ|BL|MI|PR|BC|DR/g,"");
    const parts=[];for(let k=0;k<y.length;k+=2){const c=y.slice(k,k+2);parts.push(PRECIP[c]||OBSC[c]||c);}
    txt=(vc?"In the vicinity: ":"")+inten+(fz?"freezing ":"")+(bl?"blowing ":"")+parts.join(" and ")+(sh?(parts.length?" showers":"showers"):"")+(ts?(parts.length?" with ":"")+"thunderstorm":"");d.push(txt.charAt(0).toUpperCase()+txt.slice(1)+".");});
  if(!w.layers.length)d.push("Sky clear below 12,000 ft"+(w.auto?" (automated stations only report to 12,000 ft)":"")+".");
  w.layers.forEach(L=>d.push(((COVN[L.c]||L.c).charAt(0).toUpperCase()+(COVN[L.c]||L.c).slice(1))+" at "+fmt(L.agl)+" ft above the field"+(L.cb==="CB"?", cumulonimbus":L.cb==="TCU"?", towering cumulus":"")+"."));
  const ceil=w.layers.find(L=>L.cover>=0.7);w.ceilingAgl=ceil?ceil.agl:null;
  if(w.tempC!=null)d.push("Temperature "+w.tempC+"°C"+(w.dewC!=null?", dew point "+w.dewC+"°C (spread "+(w.tempC-w.dewC)+"°)":"")+".");
  if(w.altimeter!=null)d.push("Altimeter "+w.altimeter.toFixed(2)+" inches of mercury.");
  /* flight category, as the FAA defines it */const v=w.visSM==null?10:w.visSM,c=w.ceilingAgl==null?99999:w.ceilingAgl;
  w.cat=v<1||c<500?"LIFR":v<3||c<1000?"IFR":v<=5||c<=3000?"MVFR":"VFR";
  d.push("Flight category: "+w.cat+(w.cat==="VFR"?"":w.cat==="MVFR"?" (marginal VFR: ceiling 1,000 to 3,000 ft or visibility 3 to 5 miles).":" (below basic VFR: ceiling under 1,000 ft or visibility under 3 miles)."));
  return w;};
/* convert to simulator settings. ap is the airport the METAR is for (elevation, magnetic variation) */
W.toSim=function(w,ap){const elev=ap?ap.elev:5885;const o={};
  o.windFrom=w.windFrom==null?(w.vrb?Math.round(Math.random()*36)*10:0):w.windFrom;o.windKt=w.windKt||0;o.gustKt=w.gustKt||0;
  const ts=w.wx.some(x=>x.includes("TS"))||w.layers.some(L=>L.cb==="CB");
  o.turb=Math.round(Math.min(2.5,(w.gustKt||0)/8+(w.windKt||0)/25+(ts?1.2:0))*10)/10;/* the simulator scale: 1 light, 2.5 moderate */
  if(w.tempC!=null)o.tempC=w.tempC;if(w.altimeter!=null)o.altimeter=w.altimeter;
  const layers=w.layers.map(L=>{const base=elev+L.agl,thick=L.cb==="CB"?28000:L.cover>=1?3000:L.cover>=0.7?2200:L.cover>=0.4?1600:1000;return {cover:L.cover,baseFt:base,tops:base+thick,cb:L.cb};});
  let precip=null;w.wx.forEach(x=>{if(/SN|SG|PL/.test(x))precip={kind:"snow",heavy:x[0]==="+"?1:x[0]==="-"?0.35:0.65};else if(/RA|DZ|GR|GS/.test(x)&&!(precip&&precip.kind==="snow"))precip={kind:"rain",heavy:x[0]==="+"?1:x[0]==="-"?0.35:0.65};});
  const haze=w.wx.some(x=>/HZ|FU|BR/.test(x));
  const ceil=layers.filter(L=>L.cover>=0.7).sort((a,b)=>a.baseFt-b.baseFt)[0]||layers[0]||null;
  o.weather={visSM:w.visSM==null?30:Math.max(0.15,w.visSM>=10?(haze?12:40):w.visSM),layers,precip,haze,ts,cloud:ceil?{baseFt:ceil.baseFt,cover:ceil.cover,tops:ceil.tops}:null,metar:w.raw,cat:w.cat};
  return o;};
/* Colorado scenarios, written as METARs so the same decoder and the same practice apply. {ID} and {T} are filled in. */
const zt=()=>{const d=new Date();return String(d.getUTCDate()).padStart(2,"0")+String(d.getUTCHours()).padStart(2,"0")+"53Z";};
W.scenarios=[
  {id:"calm",name:"Calm morning",blurb:"Clear, light wind, cool. A good day to learn.",m:"{ID} {Z} 17004KT 10SM CLR 08/M04 A3012"},
  {id:"gusty",name:"Gusty Front Range afternoon",blurb:"Strong west wind off the mountains: crosswind, gusts and mechanical turbulence near the foothills.",m:"{ID} {Z} 28018G29KT 10SM FEW110 SCT200 14/M08 A2988"},
  {id:"wave",name:"Mountain wave day",blurb:"High west wind aloft with lenticular clouds; smooth then violent near the lee of the peaks.",m:"{ID} {Z} 29012G22KT 10SM FEW140 SCT220 11/M10 A2975 RMK ACSL W"},
  {id:"mvfr",name:"Low ceiling, light snow",blurb:"Marginal VFR upslope day: broken clouds 1,500 ft above the field and light snow. A go or no-go decision.",m:"{ID} {Z} 03009KT 4SM -SN BR BKN015 OVC030 M03/M05 A3021"},
  {id:"ifr",name:"Upslope fog, IFR",blurb:"Fog and an overcast at 600 ft. Below VFR minimums: practice recognizing a no-go.",m:"{ID} {Z} 06006KT 1 1/2SM BR OVC006 M01/M02 A3027"},
  {id:"tstorm",name:"Summer thunderstorms",blurb:"Afternoon cumulonimbus over the foothills, gusty outflow, rain showers. Avoid the cells by 20 miles.",m:"{ID} {Z} 31012G24KT 10SM VCTS SCT080CB BKN120 27/09 A3008"},
  {id:"hot",name:"Hot and high",blurb:"34°C in July: density altitude over 9,000 ft at Centennial. Long rolls, poor climb.",m:"{ID} {Z} 15008KT 10SM FEW120 34/06 A3018"},
  {id:"haze",name:"Wildfire smoke",blurb:"Smoke and haze cut slant visibility; the mountains disappear. Pilotage gets hard.",m:"{ID} {Z} 20006KT 5SM HZ FU SCT150 26/02 A3002"}];
W.scenarioMetar=function(sc,apId){return sc.m.replace("{ID}",apId).replace("{Z}",zt());};
W.random=function(apId){return W.scenarioMetar(W.scenarios[Math.floor(Math.random()*W.scenarios.length)],apId);};
W.linkFor=apId=>"https://aviationweather.gov/data/metar/?id="+apId+"&hours=0&decoded=yes&taf=yes";
window.FWX=W;
})();
