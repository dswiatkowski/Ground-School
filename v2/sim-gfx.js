/* Ground School flight simulator: graphics effects (Three.js r128).
   Shader patches used by sim-world.js and sim-airports.js: aerial-perspective haze, procedural terrain detail,
   seasonal snow, and a cheap Fresnel water surface. Everything is driven by shared uniforms (FGFX.uniforms())
   so a quality level only changes numbers; Low sets them all to zero and the scene renders as it always did. */
(function(){
"use strict";
const G={};window.FGFX=G;
let U=null,fogDone=false;
G.uniforms=function(){if(U)return U;const T=window.THREE;
  U={uFx:{value:1},uSnow:{value:0},uSnowLine:{value:2400},uSunD:{value:new T.Vector3(0.35,0.7,0.55).normalize()},uTime:{value:0}};return U;};

/* Haze. Replaces the linear fog formula when fog.near is negative: then -fog.near is the extinction per meter and
   fog.far is the camera height above ground. The optical depth is integrated along the view ray through a layer whose
   density falls off exponentially with height (scale height 2,400 m), so haze thickens with distance, and looking
   down through the low layer from altitude is hazier than looking level at the same range. Positive fog.near gives
   the original smoothstep fog, which is what Low and the inside-a-cloud case use. */
G.patchFog=function(){if(fogDone)return;fogDone=true;const T=window.THREE,C=T.ShaderChunk;
  C.fog_pars_vertex=C.fog_pars_vertex.replace("varying float fogDepth;","varying float fogDepth;\n\tvarying float fogDY;");
  C.fog_vertex=C.fog_vertex.replace("fogDepth = - mvPosition.z;","fogDepth = - mvPosition.z;\n\tfogDY = dot( viewMatrix[1].xyz, mvPosition.xyz );");
  C.fog_pars_fragment=C.fog_pars_fragment.replace("varying float fogDepth;","varying float fogDepth;\n\tvarying float fogDY;");
  C.fog_fragment=C.fog_fragment.replace("float fogFactor = smoothstep( fogNear, fogFar, fogDepth );",
    "float fogFactor;\n\t\tif ( fogNear < 0.0 ) {\n\t\t\tfloat hH = 2400.0, h0 = max( fogFar, 0.0 ), h1 = max( h0 + fogDY, 0.0 ), dh = h1 - h0;\n\t\t\tfloat avg = abs( dh ) < 2.0 ? exp( - h0 / hH ) : ( exp( - h0 / hH ) - exp( - h1 / hH ) ) * hH / dh;\n\t\t\tfogFactor = 1.0 - exp( fogNear * fogDepth * avg );\n\t\t} else fogFactor = smoothstep( fogNear, fogFar, fogDepth );");};

/* Haze extinction per meter from the reported visibility in statute miles. 10 SM or better (a METAR '10SM' means at least 10) is the clear-day case:
   Colorado air is often good for 60 km or more, so a 24 km skyline keeps about 80 percent of its contrast and mountains at 70 km soften to about 45 percent haze.
   Below 10 SM it blends to the old rule (3.2 / visibility) by 6 SM, so reduced-visibility weather is as hazy as before. */
G.hazeBeta=function(visSM){const old=3.2/Math.min(visSM*1609,110000),clear=1.3e-5;if(visSM>=10)return clear;if(visSM<=6)return old;const k=(visSM-6)/4;return old*(1-k)+clear*k;};
const COMMON=`uniform float uFx,uSnow,uSnowLine;uniform vec3 uSunD;varying vec3 vGW;varying float vGNy;
float gH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y);}`;
const TERRAIN_FRAG=`{
 vec2 gp=vGW.xz;float gd=length(vGW-cameraPosition);vec3 c=diffuseColor.rgb;
 float n2=gN(gp*0.013),n3=gN(gp*0.0016),n1=gN(gp*0.11);
 float mx=max(max(c.r,c.g),c.b),sat=mx-min(min(c.r,c.g),c.b);
 if(uFx>0.5){
  float nearK=1.0-smoothstep(400.0,3500.0,gd);
  float v=1.0+(n2-0.5)*0.16+(n3-0.5)*0.14+(n1-0.5)*0.22*nearK;
  c*=mix(vec3(1.06,1.02,0.90),vec3(0.91,1.0,0.86),n2*0.6+n3*0.4)*v;
  float steep=(1.0-smoothstep(0.66,0.93,vGNy))*clamp(0.35+n1*1.1,0.0,1.0);
  c=mix(c,vec3(0.50,0.47,0.44)*(0.85+0.3*n1),steep*0.6*smoothstep(0.02,0.07,sat+steep*0.1));
  float e=0.15;float dx=gN(gp*0.11+vec2(e,0.0))-n1,dz=gN(gp*0.11+vec2(0.0,e))-n1;
  c*=1.0+clamp((dx*uSunD.x+dz*uSunD.z)*4.0,-0.5,0.5)*0.22*nearK;}
 if(uSnow>0.01){
  float y=vGW.y+(n2-0.5)*500.0;
  float cov=0.4+0.6*smoothstep(uSnowLine-1200.0,uSnowLine+300.0,y);
  float flatK=smoothstep(0.7,0.93,vGNy);
  float k=clamp(uSnow*cov*flatK*(0.9+0.25*(n2-0.5)+0.2*(n1-0.5)),0.0,1.0)*mix(0.45,1.0,smoothstep(0.03,0.09,sat));
  c=min(c,vec3(0.52,0.54,0.57));
  c=mix(c,vec3(0.52,0.54,0.58)*(0.97+0.06*n1)*mix(0.72,1.0,smoothstep(0.6,0.95,vGNy)),k);}
 diffuseColor.rgb=c;}`;
const PHOTO_FRAG=`{
 vec3 c=diffuseColor.rgb;
 if(uSnow>0.01){
  float mx=max(max(c.r,c.g),c.b),mn=min(min(c.r,c.g),c.b),sat=mx-mn,lum=dot(c,vec3(0.333));
  float paved=(1.0-smoothstep(0.05,0.13,sat))*(1.0-smoothstep(0.50,0.72,lum));
  float tree=smoothstep(0.0,0.05,c.g-c.r)*(1.0-smoothstep(0.25,0.40,lum));
  float n2=gN(vGW.xz*0.013);
  float flatK=smoothstep(0.55,0.9,vGNy);
  float cov=0.4+0.6*smoothstep(uSnowLine-1200.0,uSnowLine+300.0,vGW.y);
  float k=clamp(uSnow*cov*0.95*flatK*(0.9+0.2*n2),0.0,0.9)*(1.0-paved)*(1.0-0.55*tree);
  c=mix(c,vec3(0.55,0.57,0.61),k);}
 diffuseColor.rgb=c;}`;
function patch(mat,u,frag){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uFx:u.uFx,uSnow:u.uSnow,uSnowLine:u.uSnowLine,uSunD:u.uSunD});
  sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vGW;varying float vGNy;")
    .replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nvGNy=normalize(objectNormal).y;")
    .replace("#include <begin_vertex>","#include <begin_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+COMMON).replace("#include <emissivemap_fragment>",frag+"\n#include <emissivemap_fragment>");if(window.FSUN)FSUN.shadePatch(sh,"vGW",null);};
  mat.customProgramCacheKey=()=>"fgfx"+(frag===TERRAIN_FRAG?"T":"P");return mat;}
G.patchTerrain=(mat,u)=>patch(mat,u||G.uniforms(),TERRAIN_FRAG);
G.patchPhoto=(mat,u)=>patch(mat,u||G.uniforms(),PHOTO_FRAG);

/* Water: Fresnel blend between a deep water color and the sky reflection, two scrolling ripple waves, a sun glint,
   and ice in winter. One flat polygon per lake, one cheap fragment shader. */
G.waterMaterial=function(skyU,u){const T=window.THREE;u=u||G.uniforms();
  const uni=T.UniformsUtils.merge([T.UniformsLib.fog,{}]);
  Object.assign(uni,{uTime:u.uTime,uFreeze:u.uSnow,uTop:skyU.top,uHor:skyU.hor,uSunDir:skyU.sunDir,uSunAmt:skyU.sunAmt,uDim:{value:1}});
  const m=new T.ShaderMaterial({uniforms:uni,fog:true,
    vertexShader:`varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main(){vec4 wp=modelMatrix*vec4(position,1.0);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
#include <logdepthbuf_vertex>
#include <fog_vertex>
}`,
    fragmentShader:`uniform float uTime,uFreeze,uSunAmt,uDim;uniform vec3 uTop,uHor,uSunDir;varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;vec2 p=vW.xz;float t=uTime;
 float amp=(1.0-uFreeze)*(1.0-smoothstep(1200.0,8000.0,dist));
 float a=sin(p.x*0.35+t*0.9+sin(p.y*0.12+t*0.3)*2.0),b=sin(p.y*0.5-t*0.7+p.x*0.2),c=sin((p.x+p.y)*0.9+t*1.3);
 vec3 N=normalize(vec3((a*0.5+c*0.3)*0.07*amp,1.0,(b*0.5+c*0.3)*0.07*amp));
 float fr=0.02+0.98*pow(1.0-clamp(dot(N,V),0.0,1.0),5.0);
 vec3 R=reflect(-V,N);vec3 sky=mix(uHor,uTop,pow(clamp(R.y,0.0,1.0),0.5));
 vec3 deep=mix(vec3(0.17,0.34,0.48),vec3(0.24,0.42,0.54),1.0-clamp(dot(N,V),0.0,1.0))*uDim;
 vec3 col=mix(deep,sky,clamp(fr,0.0,1.0));
 col+=vec3(1.0,0.95,0.85)*pow(max(dot(R,normalize(uSunDir)),0.0),300.0)*uSunAmt*1.4*(1.0-uFreeze);
 col=mix(col,vec3(0.80,0.86,0.91)*(0.35+0.65*uDim),uFreeze*0.9);
 gl_FragColor=vec4(col,1.0);
#include <fog_fragment>
}`});return m;};
})();
