/* Original 3D model of a Cessna 172 style trainer, built in code from published overall dimensions
   (span 11.0 m, length about 8.2 m, height 2.72 m, wing area about 16.2 m^2, NACA 2412 wing, 1.7 deg dihedral).
   No third party model, texture or livery is used. Local axes: x right, y up, z aft; nose points to -z.
   Ground sits at y = -1.05 in this frame (the sim draws the model 0.12 m below the body origin). */
(function(){
"use strict";
const FT2M=0.3048;

/* fuselage stations: z, top y, bottom y, half width, superellipse exponent (higher is boxier) */
const ST0=[
  [-2.12,0.36,-0.08,0.30,2.2],[-2.00,0.43,-0.25,0.42,2.4],[-1.80,0.455,-0.36,0.50,2.6],[-1.55,0.465,-0.43,0.54,2.8],
  [-1.30,0.47,-0.47,0.56,3.0],[-1.10,0.62,-0.49,0.57,3.2],[-0.90,0.80,-0.50,0.58,3.4],[-0.75,0.86,-0.50,0.58,3.5],
  [-0.30,0.88,-0.50,0.58,3.5],[0.30,0.88,-0.48,0.58,3.5],[0.70,0.88,-0.44,0.57,3.3],[0.85,0.87,-0.41,0.55,3.0],
  [1.20,0.76,-0.34,0.50,2.8],[1.60,0.64,-0.25,0.43,2.6],[2.20,0.53,-0.12,0.33,2.4],[2.80,0.47,-0.01,0.25,2.3],
  [3.40,0.43,0.08,0.18,2.2],[3.90,0.41,0.15,0.12,2.2],[4.25,0.39,0.21,0.07,2.0],[4.35,0.35,0.27,0.02,2.0]];
/* the tail cone is stretched so the overall length matches the real airplane */
const ST=ST0.map(s=>[s[0]>0.85?0.85+(s[0]-0.85)*1.18:s[0],s[1],s[2],s[3],s[4]]);
const Z0=ST[0][0],Z1=ST[ST.length-1][0];
function station(z){/* Catmull-Rom between stations, so the outline has no kinks */
  z=Math.max(Z0,Math.min(Z1,z));let i=0;while(i<ST.length-2&&ST[i+1][0]<z)i++;
  const p0=ST[Math.max(0,i-1)],p1=ST[i],p2=ST[i+1],p3=ST[Math.min(ST.length-1,i+2)],t=(z-p1[0])/(p2[0]-p1[0]);
  const cr=k=>{const a=p0[k],b=p1[k],c=p2[k],d=p3[k];return 0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);};
  return {top:cr(1),bot:cr(2),hw:Math.max(0.004,cr(3)),n:p1[4]+(p2[4]-p1[4])*t};}
const YMIN=-0.56,YMAX=0.95;

/* window and livery shapes in the side view (z, y). The same shapes cut the openings in the cabin lining. */
const WIN={
  shield:[[-1.31,0.455],[-1.29,0.98],[-0.845,0.98],[-0.845,0.575]],
  door:[[-0.79,0.585],[-0.79,0.815],[0.11,0.815],[0.11,0.31],[-0.60,0.31]],
  rear:[[0.20,0.31],[0.20,0.815],[0.92,0.79],[1.16,0.62],[1.16,0.33]]};
function rearTop(){const pts=[];for(let z=0.98;z<=1.78;z+=0.04)pts.push([z,station(z).top-0.10-(z-0.98)*0.02]);for(let z=1.78;z>=0.98;z-=0.04)pts.push([z,YMAX+0.03]);return pts;}

function paintSide(T,opt){/* exterior livery and glass, mapped by z (u) and y (v) */
  const W=2048,H=512,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  const X=z=>(z-Z0)/(Z1-Z0)*W,Y=y=>(1-(y-YMIN)/(YMAX-YMIN))*H;
  const poly=(pts,round)=>{g.beginPath();pts.forEach((p,i)=>{const x=X(p[0]),y=Y(p[1]);i?g.lineTo(x,y):g.moveTo(x,y);});g.closePath();};
  g.fillStyle="#f3f4f1";g.fillRect(0,0,W,H);
  /* main stripe and pinstripe, sweeping up toward the tail */
  const band=(off,h,col)=>{g.fillStyle=col;g.beginPath();const ys=z=>z<1.6?0.02+off:0.02+off+(z-1.6)*0.075;
    for(let z=Z0;z<=Z1+0.01;z+=0.05)g.lineTo(X(z),Y(ys(z)+h));for(let z=Z1;z>=Z0-0.01;z-=0.05)g.lineTo(X(z),Y(ys(z)));g.closePath();g.fill();};
  band(0,0.13,opt.stripe);band(0.165,0.028,opt.pin);
  /* cowl seams, door outline and handle */
  g.strokeStyle="rgba(90,96,104,.55)";g.lineWidth=2;
  g.beginPath();g.moveTo(X(-1.32),Y(-0.5));g.lineTo(X(-1.32),Y(0.48));g.stroke();
  g.beginPath();g.moveTo(X(-2.1),Y(0.12));g.lineTo(X(-1.32),Y(0.12));g.stroke();
  g.beginPath();g.moveTo(X(-0.84),Y(0.58));g.lineTo(X(-0.84),Y(-0.36));g.lineTo(X(0.16),Y(-0.36));g.lineTo(X(0.16),Y(0.86));g.stroke();
  g.fillStyle="#5d636b";g.fillRect(X(0.02),Y(0.17),X(0.1)-X(0.02),5);
  /* glass: dark tint with a soft sky reflection */
  const glass=pts=>{poly(pts);const gr=g.createLinearGradient(0,Y(0.95),0,Y(0.3));gr.addColorStop(0,"#5f7a96");gr.addColorStop(0.45,"#2b3d50");gr.addColorStop(1,"#1a2633");g.fillStyle=gr;g.fill();
    g.save();g.clip();g.fillStyle="rgba(255,255,255,.10)";g.beginPath();const zc=pts.reduce((a,p)=>a+p[0],0)/pts.length;g.moveTo(X(zc-0.25),Y(0.95));g.lineTo(X(zc-0.05),Y(0.95));g.lineTo(X(zc+0.25),Y(0.25));g.lineTo(X(zc+0.05),Y(0.25));g.fill();g.restore();
    g.strokeStyle="#c4c9cf";g.lineWidth=2;g.stroke();};
  glass(WIN.shield);glass(WIN.door);glass(WIN.rear);glass(rearTop());
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;}

function paintLining(T){/* the cabin lining seen from inside: openings where the windows are */
  const W=2048,H=512,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  const X=z=>(z-Z0)/(Z1-Z0)*W,Y=y=>(1-(y-YMIN)/(YMAX-YMIN))*H;
  const gr=g.createLinearGradient(0,Y(0.95),0,Y(-0.5));gr.addColorStop(0,"#bdb6a8");gr.addColorStop(0.2,"#a9a397");gr.addColorStop(0.42,"#5a5e64");gr.addColorStop(1,"#34373c");g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle="#2a2d31";g.fillRect(0,Y(0.31),W,Y(0.27)-Y(0.31));/* armrest line */
  const cut=pts=>{g.beginPath();pts.forEach((p,i)=>{i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1]));});g.closePath();g.strokeStyle="#2a2c30";g.lineWidth=9;g.stroke();g.save();g.globalCompositeOperation="destination-out";g.fill();g.restore();};
  cut(WIN.shield);cut(WIN.door);cut(WIN.rear);cut(rearTop());
  const t=new T.CanvasTexture(c);return t;}

function loft(T,zA,zB,inset,step,seg){/* fuselage surface; uv = side-view position */
  const pos=[],uv=[],idx=[];let rings=0;
  for(let z=zA;z<=zB+1e-6;z+=step){const s=station(z),hw=Math.max(0.003,s.hw-inset),top=s.top-inset,bot=s.bot+inset,cy=(top+bot)/2,hh=Math.max(0.003,(top-bot)/2),e=2/s.n;
    for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);const x=hw*Math.sign(ca)*Math.pow(Math.abs(ca),e),y=cy+hh*Math.sign(sa)*Math.pow(Math.abs(sa),e);
      pos.push(x,y,z);uv.push((z-Z0)/(Z1-Z0),(y-YMIN)/(YMAX-YMIN));}rings++;}
  for(let r=0;r<rings-1;r++)for(let k=0;k<seg;k++){const a=r*(seg+1)+k,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo;}

/* NACA 4-digit section, unit chord, points from the trailing edge over the top to the leading edge and back under */
function naca(m,p,t,n,from,to){const top=[],bot=[];for(let i=0;i<=n;i++){const b=i/n*Math.PI,x=(1-Math.cos(b))/2;if(x<from-1e-9||x>to+1e-9)continue;
    const yt=5*t*(0.2969*Math.sqrt(x)-0.126*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x);const yc=x<p?m/(p*p)*(2*p*x-x*x):m/((1-p)*(1-p))*((1-2*p)+2*p*x-x*x);top.push([x,yc+yt]);bot.push([x,yc-yt]);}
  return top.reverse().concat(bot.slice(1));}
/* a wing panel lofted between two sections; each section: [spanX, yChordLine, zLE, chord]; the profile covers chord fraction from..to */
function wingPanel(T,secs,prof,closeEnds){const pos=[],idx=[],n=prof.length;
  secs.forEach(s=>prof.forEach(q=>pos.push(s[0],s[1]+q[1]*s[3],s[2]+q[0]*s[3])));
  for(let i=0;i<secs.length-1;i++)for(let k=0;k<n-1;k++){const a=i*n+k,b=a+n;idx.push(a,a+1,b,a+1,b+1,b);}
  /* close the open edge of a partial profile (the spar face) */
  for(let i=0;i<secs.length-1;i++){const a=i*n+n-1,b=i*n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c);}
  if(closeEnds){[0,secs.length-1].forEach((si,j)=>{const base=si*n;const cpos=pos.length/3;const s=secs[si];
    const cx=s[0],cy=s[1]+0.01*s[3],cz=s[2]+(prof.reduce((a,q)=>a+q[0],0)/n)*s[3];pos.push(cx,cy,cz);
    for(let k=0;k<n;k++){const a=base+k,b=base+(k+1)%n;j?idx.push(a,b,cpos):idx.push(b,a,cpos);}});}
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();return geo;}
function mirrorX(T,geo){const g=geo.clone();const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,-p.getX(i));const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t;}g.index.needsUpdate=true;g.computeVertexNormals();return g;}

/* wing planform: constant chord to 2.5 m, then tapering on the leading edge to the tip */
const DIH=1.7*Math.PI/180,ROOTY=0.97,LE0=-0.80,C0=1.63,CT=1.13,SPAN=5.5;
function wsec(x){const sweep=x>2.5?(x-2.5)/(SPAN-2.5)*(C0-CT):0;return [x,ROOTY+x*Math.tan(DIH),LE0+sweep,C0-sweep];}
const HINGE=0.72;

const LIVERY={c172:["#1f3c6e","#b8282e","N172GS"],c182:["#6b1f2a","#c9a23a","N182GS"],c182rg:["#1d5a3f","#c9a23a","N182RG"],t182:["#24272b","#c9a23a","N182TT"],c310:["#1c3f73","#c9a23a","N310GS"],dhc6:["#b8282e","#1f3c6e","N306GS"]};
function build1(T,opt){opt=opt||{};const atype=opt.type||"c172",lv=LIVERY[atype]||LIVERY.c172;const stripe=opt.stripe||lv[0],pin=opt.pin||lv[1];const nBl=opt.blades||2,rg=atype==="c182rg";
  const G=new T.Group(),ext=new T.Group();G.add(ext);
  const white=new T.MeshPhongMaterial({color:0xf3f4f1,specular:0x222222,shininess:40});
  const navy=new T.MeshPhongMaterial({color:new T.Color(stripe),specular:0x222222,shininess:40});
  const black=new T.MeshPhongMaterial({color:0x1b1d20,specular:0x111111,shininess:20});
  const metal=new T.MeshPhongMaterial({color:0x9aa0a6,specular:0x666666,shininess:60});
  const tire=new T.MeshLambertMaterial({color:0x202224});
  const add=(geo,mat,parent,x,y,z,rx,ry,rz)=>{const m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);m.rotation.set(rx||0,ry||0,rz||0);(parent||ext).add(m);return m;};

  /* fuselage */
  const skin=new T.MeshPhongMaterial({map:paintSide(T,{stripe,pin}),specular:0x262626,shininess:45});
  add(loft(T,Z0,Z1,0,0.05,48),skin);
  /* spinner and propeller */
  const spin=new T.LatheGeometry([[0,0.36],[0.06,0.33],[0.12,0.26],[0.17,0.16],[0.2,0.05],[0.205,0]].map(p=>new T.Vector2(p[0],p[1])),20);
  add(spin,white,ext,0,0.15,-2.13,-Math.PI/2);
  const propG=new T.Group();propG.position.set(0,0.15,-2.2);ext.add(propG);
  const bladeShape=new T.Shape();bladeShape.moveTo(0.1,-0.06);bladeShape.lineTo(0.55,-0.065);bladeShape.quadraticCurveTo(0.93,-0.05,0.95,0);bladeShape.quadraticCurveTo(0.93,0.04,0.55,0.05);bladeShape.lineTo(0.1,0.05);bladeShape.closePath();
  const bladeGeo=new T.ExtrudeGeometry(bladeShape,{depth:0.018,bevelEnabled:true,bevelThickness:0.006,bevelSize:0.006,bevelSegments:1});bladeGeo.translate(0,0,-0.009);
  const blades=new T.Group();propG.add(blades);
  Array.from({length:nBl},(_,i)=>i*2*Math.PI/nBl).forEach(r=>{const bg=new T.Group();bg.rotation.z=r;blades.add(bg);const b=new T.Mesh(bladeGeo,black);b.rotation.x=0.35;bg.add(b);
    const tip=new T.Mesh(new T.BoxGeometry(0.07,0.11,0.03),new T.MeshLambertMaterial({color:0xe8e8e8}));tip.position.set(0.91,0,0);tip.rotation.x=0.35;bg.add(tip);});
  const disc=new T.Mesh(new T.RingGeometry(0.2,0.95,40),new T.MeshBasicMaterial({color:0x1a1a1a,transparent:true,opacity:0.16,side:T.DoubleSide,depthWrite:false}));propG.add(disc);
  const tipRing=new T.Mesh(new T.RingGeometry(0.86,0.95,40),new T.MeshBasicMaterial({color:0xdddddd,transparent:true,opacity:0.22,side:T.DoubleSide,depthWrite:false}));propG.add(tipRing);
  /* cowl inlets beside the spinner, exhaust, nose bowl outlet */
  {const bowl=add(new T.CircleGeometry(1,32),new T.MeshLambertMaterial({color:0x26282c,side:T.DoubleSide}),ext,0,0.14,-2.119,0,Math.PI);bowl.scale.set(0.31,0.23,1);}
  add(new T.CylinderGeometry(0.03,0.03,0.22,8),metal,ext,0.18,-0.31,-1.6,0.35);
  /* wing: front box to the hinge line, flaps and ailerons behind it */
  const secs=[0.55,1.2,2.0,2.5,3.2,4.0,4.8,SPAN].map(wsec);
  const front=naca(0.02,0.4,0.12,40,0,HINGE),rear=naca(0.02,0.4,0.12,40,HINGE,1);
  const wingR=wingPanel(T,secs,front,true),wingL=mirrorX(T,wingR);
  const wmat=white.clone();wmat.side=T.DoubleSide;wmat.emissive=new T.Color(0x2c2c2c);const nmat=navy.clone();nmat.side=T.DoubleSide;
  const wing=new T.Group();ext.add(wing);wing.add(new T.Mesh(wingR,wmat),new T.Mesh(wingL,wmat));
  /* wing center section over the cabin */
  wing.add(new T.Mesh(wingPanel(T,[[-0.56,ROOTY,LE0,C0],[0.56,ROOTY,LE0,C0]],naca(0.02,0.4,0.12,40,0,1),false),wmat));
  /* navy wingtips */
  const tipGeo=wingPanel(T,[wsec(5.2),wsec(SPAN)],naca(0.02,0.4,0.12,40,0,1),true);[tipGeo,mirrorX(T,tipGeo)].forEach(g=>{const m=new T.Mesh(g,nmat);m.scale.set(1.002,1.02,1.002);wing.add(m);});
  /* movable surfaces: each pivots about its hinge line (local x axis along the span) */
  function surface(x0,x1,mat){const s0=wsec(x0),s1=wsec(x1);const hz0=s0[2]+HINGE*s0[3],hz1=s1[2]+HINGE*s1[3];
    const piv=new T.Group();piv.position.set(x0,s0[1],hz0);const dir=new T.Vector3(x1-x0,s1[1]-s0[1],hz1-hz0).normalize();piv.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir);
    const geo=wingPanel(T,[s0,s1].map(s=>[s[0]-x0,s[1]-s0[1],s[2]-hz0,s[3]]),rear,true);const inv=piv.quaternion.clone().invert();geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(inv));
    const m=new T.Mesh(geo,mat);piv.add(m);return piv;}
  const flapR=surface(0.6,2.95,wmat),ailR=surface(2.98,5.15,wmat);
  const flapLg=new T.Group(),ailLg=new T.Group();flapLg.scale.x=-1;ailLg.scale.x=-1;
  const flapL=surface(0.6,2.95,wmat),ailL=surface(2.98,5.15,wmat);flapLg.add(flapL);ailLg.add(ailL);
  wing.add(flapR,ailR,flapLg,ailLg);
  /* lift struts: faired tubes from the lower fuselage to about 40 percent span */
  const strutGeo=new T.CylinderGeometry(0.045,0.045,1,10);strutGeo.scale(1,1,2.1);
  [-1,1].forEach(sd=>{const a=new T.Vector3(sd*0.56,-0.36,-0.42),w=wsec(2.55),b=new T.Vector3(sd*2.55,w[1]-0.08,w[2]+0.35*w[3]);
    const m=new T.Mesh(strutGeo,white);m.position.copy(a).add(b).multiplyScalar(0.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());ext.add(m);});
  /* horizontal tail with elevators */
  const zs=ST[ST.length-2][0]-0.35;/* stabilizer leading edge at the root */
  const stab=new T.Shape();stab.moveTo(0,0);stab.lineTo(1.72,0.2);stab.quadraticCurveTo(1.76,0.55,1.7,0.78);stab.lineTo(0,0.78);stab.closePath();
  const ext2={depth:0.045,bevelEnabled:true,bevelThickness:0.015,bevelSize:0.015,bevelSegments:2};
  const stabGeo=new T.ExtrudeGeometry(stab,ext2);
  const elevShape=new T.Shape();elevShape.moveTo(0.04,0);elevShape.lineTo(1.7,0);elevShape.quadraticCurveTo(1.68,0.32,1.45,0.42);elevShape.lineTo(0.04,0.46);elevShape.closePath();
  const elevGeo=new T.ExtrudeGeometry(elevShape,{depth:0.035,bevelEnabled:true,bevelThickness:0.012,bevelSize:0.01,bevelSegments:1});
  const ty=0.36;const elevs=[];
  [-1,1].forEach(sd=>{const g=new T.Group();g.position.set(0,ty,zs);g.scale.x=sd;ext.add(g);const m=new T.Mesh(stabGeo,white);m.rotation.x=Math.PI/2;m.position.y=0.04;g.add(m);
    const piv=new T.Group();piv.position.set(0,0.0,0.79);g.add(piv);const e=new T.Mesh(elevGeo,white);e.rotation.x=Math.PI/2;e.position.y=0.024;piv.add(e);elevs.push(piv);});
  /* vertical fin with dorsal fairing, rudder on a swept hinge */
  const zf=zs-1.05;const fin=new T.Shape();fin.moveTo(0,0);fin.quadraticCurveTo(0.65,0.08,0.95,0.3);fin.lineTo(1.55,1.22);fin.quadraticCurveTo(1.66,1.3,1.86,1.3);fin.lineTo(1.98,1.3);fin.lineTo(1.84,0);fin.closePath();
  const finGeo=new T.ExtrudeGeometry(fin,{depth:0.06,bevelEnabled:true,bevelThickness:0.025,bevelSize:0.02,bevelSegments:2});finGeo.translate(0,0,-0.03);
  const finM=new T.Mesh(finGeo,white);finM.rotation.y=-Math.PI/2;finM.position.set(0,0.40,zf);ext.add(finM);
  const finBand=new T.Mesh(new T.BoxGeometry(0.125,0.13,0.56),navy);finBand.position.set(0,1.38,zf+1.67);ext.add(finBand);
  const h0=new T.Vector3(0,0.40,zf+1.86),h1=new T.Vector3(0,1.70,zf+2.0);
  const rudPiv=new T.Group();rudPiv.position.copy(h0);rudPiv.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),h1.clone().sub(h0).normalize());ext.add(rudPiv);
  const rud=new T.Shape();const L=h0.distanceTo(h1);rud.moveTo(0,-0.05);rud.lineTo(0.5,0.0);rud.lineTo(0.52,L*0.55);rud.quadraticCurveTo(0.42,L*0.95,0.0,L+0.03);rud.closePath();
  const rudGeo=new T.ExtrudeGeometry(rud,{depth:0.04,bevelEnabled:true,bevelThickness:0.015,bevelSize:0.012,bevelSegments:1});rudGeo.translate(0,0,-0.02);
  const rudM=new T.Mesh(rudGeo,white);rudM.rotation.set(0,-Math.PI/2,0);rudPiv.add(rudM);
  const rudBand=new T.Mesh(new T.BoxGeometry(0.075,0.13,0.5),navy);rudBand.position.set(0,0.98,0.25);rudPiv.add(rudBand);
  /* landing gear: spring steel mains with wheel fairings, nose oleo */
  const wheelGeo=new T.CylinderGeometry(0.21,0.21,0.14,18);wheelGeo.rotateZ(Math.PI/2);
  const pantGeo=new T.SphereGeometry(1,18,12);
  const gearY=-0.84;
  const gearG=[];
  [-1,1].forEach(sd=>{const gg=new T.Group();const pv=new T.Vector3(sd*0.42,-0.42,0.18);gg.position.copy(pv);ext.add(gg);gearG.push({g:gg,sd,main:1});
    const a=new T.Vector3(0,0,0),b=new T.Vector3(sd*0.73,gearY+0.05+0.42,0.07);
    const leg=new T.Mesh(rg?new T.CylinderGeometry(0.035,0.04,1,8):new T.BoxGeometry(0.09,1,0.04),metal);leg.position.copy(a).add(b).multiplyScalar(0.5);leg.scale.y=a.distanceTo(b);leg.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());gg.add(leg);
    add(wheelGeo,tire,gg,sd*0.78,gearY+0.42,0.07);if(!rg){const p=add(pantGeo,white,gg,sd*0.78,gearY+0.48,0.04);p.scale.set(0.13,0.22,0.52);}
    if(!rg)add(new T.BoxGeometry(0.16,0.02,0.12),metal,ext,sd*0.72,-0.6,0.2);});
  {const gg=new T.Group();gg.position.set(0,-0.2,-1.43);ext.add(gg);gearG.push({g:gg,sd:0});
    add(wheelGeo,tire,gg,0,gearY+0.2,0.03);if(!rg){const np=add(pantGeo,white,gg,0,gearY+0.27,0);np.scale.set(0.11,0.2,0.42);}
    add(new T.CylinderGeometry(0.04,0.045,0.62,10),metal,gg,0,-0.28,0.01);add(new T.CylinderGeometry(0.055,0.05,0.18,10),metal,gg,0,0,0);}
  if(rg){/* gear doors in the belly, open while the gear is in transit */}
  if(atype==="t182"){add(new T.BoxGeometry(0.12,0.09,0.32),new T.MeshLambertMaterial({color:0x2a2c30}),ext,0.24,-0.22,-1.75);add(new T.CylinderGeometry(0.035,0.035,0.25,8),metal,ext,-0.2,-0.42,-1.45,0.3);}
  if(atype!=="c172"){/* the 182 family: a bigger cowl lip and a step on the nose */add(new T.TorusGeometry(0.29,0.025,8,24),white,ext,0,0.14,-2.1,0,0,0).scale.set(1.06,0.8,1);}
  /* antennas, pitot, lights */
  [[0,0.3],[0,-0.15]].forEach(([x,z])=>add(new T.CylinderGeometry(0.008,0.004,0.55,6),black,ext,x,1.05+0.2,z+0.25,0.5));
  add(new T.CylinderGeometry(0.006,0.006,0.5,5),black,ext,0.18,1.73,zf+1.75,0,0,1.1);add(new T.CylinderGeometry(0.006,0.006,0.5,5),black,ext,-0.18,1.73,zf+1.75,0,0,-1.1);
  {const w=wsec(3.6);add(new T.CylinderGeometry(0.012,0.012,0.4,6),metal,ext,-3.6,w[1]-0.12,w[2]+0.05,Math.PI/2);}
  const lightGeo=new T.SphereGeometry(0.045,8,6);
  const navR=new T.MeshBasicMaterial({color:0xff2a1e}),navG=new T.MeshBasicMaterial({color:0x2dff6a}),strobeM=new T.MeshBasicMaterial({color:0xffffff}),beaconM=new T.MeshBasicMaterial({color:0xff3322});
  const tipL=wsec(SPAN);add(lightGeo,navR,ext,-SPAN-0.02,tipL[1],tipL[2]+0.15);add(lightGeo,navG,ext,SPAN+0.02,tipL[1],tipL[2]+0.15);
  const strobes=[add(lightGeo,strobeM,ext,-SPAN-0.02,tipL[1],tipL[2]+0.32),add(lightGeo,strobeM,ext,SPAN+0.02,tipL[1],tipL[2]+0.32)];
  const beacon=add(new T.SphereGeometry(0.05,8,6),beaconM,ext,0,1.73,zf+1.88);
  add(new T.CircleGeometry(0.07,12),new T.MeshBasicMaterial({color:0xfff6dc}),ext,-1.4,wsec(1.4)[1],LE0-0.003,0,Math.PI);
  /* a registration on the tail cone, both sides */
  const reg=opt.reg||lv[2];{const c=document.createElement("canvas");c.width=512;c.height=96;const g=c.getContext("2d");g.font="bold 78px Arial";g.fillStyle=stripe;g.textAlign="center";g.textBaseline="middle";g.fillText(reg,256,52);
    const tx=new T.CanvasTexture(c);const mat=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const zc=2.3,s=station(zc),s2=station(zc+0.2),yaw=Math.atan2(s.hw-s2.hw,0.2);
    [-1,1].forEach(sd=>{const m=new T.Mesh(new T.PlaneGeometry(0.95,0.178),mat);m.position.set(sd*(s.hw+0.006),0.37,zc);m.rotation.y=sd>0?Math.PI/2-yaw:-Math.PI/2+yaw;ext.add(m);});}

  /* the cockpit, only drawn from the pilot's seat */
  const cockpit=new T.Group();G.add(cockpit);
  const linTex=paintLining(T);const lining=new T.MeshLambertMaterial({map:linTex,emissive:0x8a8a8a,emissiveMap:linTex,side:T.BackSide,alphaTest:0.5});
  cockpit.add(new T.Mesh(loft(T,-1.32,2.05,0.03,0.05,40),lining));
  const dark=new T.MeshLambertMaterial({color:0x1d1f23}),panelM=new T.MeshLambertMaterial({color:0x2f3237,emissive:0x15171a}),greyM=new T.MeshLambertMaterial({color:0x7d838a});
  {/* rear bulkhead */const s=station(2.05);const b=new T.Mesh(new T.PlaneGeometry(s.hw*2,s.top-s.bot),new T.MeshLambertMaterial({color:0x4a4e54}));b.position.set(0,(s.top+s.bot)/2,2.04);b.rotation.y=Math.PI;cockpit.add(b);}
  /* instrument panel and glareshield */
  const pw=1.08;const panel=new T.Shape();panel.moveTo(-pw/2,-0.3);panel.lineTo(pw/2,-0.3);panel.lineTo(pw/2,0.37);panel.quadraticCurveTo(pw/2,0.44,pw/2-0.08,0.44);panel.lineTo(-pw/2+0.08,0.44);panel.quadraticCurveTo(-pw/2,0.44,-pw/2,0.37);panel.closePath();
  const pm=new T.Mesh(new T.ShapeGeometry(panel),panelM);pm.position.set(0,0,-0.97);cockpit.add(pm);
  const gs=new T.Mesh(new T.BoxGeometry(pw+0.04,0.035,0.36),dark);gs.position.set(0,0.452,-1.14);cockpit.add(gs);
  const lip=new T.Mesh(new T.CylinderGeometry(0.03,0.03,pw-0.04,12),dark);lip.rotation.z=Math.PI/2;lip.position.set(0,0.445,-0.965);cockpit.add(lip);
  /* windshield center strip with the magnetic compass, fresh air vents */
  const strip=new T.Mesh(new T.BoxGeometry(0.035,0.25,0.012),dark);strip.position.set(0,0.735,-0.925);strip.rotation.x=0.91;cockpit.add(strip);
  const comp=new T.Mesh(new T.BoxGeometry(0.1,0.075,0.08),dark);comp.position.set(0,0.80,-0.86);cockpit.add(comp);
  const cf=new T.Mesh(new T.PlaneGeometry(0.075,0.045),new T.MeshBasicMaterial({color:0xe9e6c9}));cf.position.set(0,0.80,-0.819);cockpit.add(cf);
  /* the yokes: column slides with pitch input, the horns turn with roll input */
  function yokeAt(x){const y=new T.Group();y.position.set(x,0.33,-0.80);cockpit.add(y);
    const shaft=new T.Mesh(new T.CylinderGeometry(0.018,0.018,0.2,8),greyM);shaft.rotation.x=Math.PI/2;shaft.position.z=-0.1;y.add(shaft);
    const horn=new T.Group();y.add(horn);const hub=new T.Mesh(new T.BoxGeometry(0.09,0.04,0.03),new T.MeshLambertMaterial({color:0x34373c}));horn.add(hub);
    [-1,1].forEach(sd=>{const curve=new T.CatmullRomCurve3([new T.Vector3(sd*0.045,0,0),new T.Vector3(sd*0.12,-0.005,0.01),new T.Vector3(sd*0.165,0.03,0.025),new T.Vector3(sd*0.175,0.085,0.035),new T.Vector3(sd*0.165,0.115,0.035)]);
      horn.add(new T.Mesh(new T.TubeGeometry(curve,16,0.013,8,false),new T.MeshLambertMaterial({color:0x2a2d32})));
      const grip=new T.Mesh(new T.CylinderGeometry(0.017,0.016,0.075,10),new T.MeshLambertMaterial({color:0x17181a}));grip.position.set(sd*0.172,0.07,0.032);grip.rotation.z=-sd*0.12;horn.add(grip);});
    return {y,horn};}
  const yk=[yokeAt(-0.3),yokeAt(0.3)];

  /* animation of the moving parts and lights */
  let tLight=0;const rudBase=rudPiv.quaternion.clone(),rq=new T.Quaternion(),Yax=new T.Vector3(0,1,0);
  function animate(sim,dt,isCockpit){const s=sim.surf||{ail:0,elev:0,rud:0},ctl=sim.ctl||{flap:0};
    if(rg){const gp=sim.gearPos==null?1:sim.gearPos,u=1-gp;gearG.forEach(o=>{if(o.main){o.g.rotation.set(-u*1.35,0,o.sd*u*0.5);}else o.g.rotation.x=u*1.6;o.g.visible=gp>0.02;});}
    const rpm=sim.eng?sim.eng.rpm:0;blades.rotation.z+=rpm/60*Math.PI*2*dt;const spinning=rpm>500;blades.visible=!spinning;disc.visible=tipRing.visible=spinning;
    const fl=(ctl.flap||0)*((sim.ac&&sim.ac.flapMax)||30)*Math.PI/180;flapR.rotation.x=fl;flapL.rotation.x=fl;
    const ai=(s.ail||0);ailR.rotation.x=-ai*0.3;ailL.rotation.x=ai*0.3;
    const el=(s.elev||0);elevs.forEach(e=>e.rotation.x=-el*(el>0?0.49:0.40));
    rudPiv.quaternion.copy(rudBase).multiply(rq.setFromAxisAngle(Yax,(s.rud||0)*0.28));
    yk.forEach(o=>{o.y.position.z=-0.80+el*0.07;o.horn.rotation.z=-ai*0.6;});
    tLight+=dt;const st=(tLight%1.2)<0.06;strobes.forEach(m=>m.visible=st);beacon.visible=(tLight%1.0)<0.12;
    cockpit.visible=isCockpit;}
  function cabinLight(k){lining.emissive.setScalar(0.54*k);}
  return {group:G,ext,cockpit,animate,cabinLight,eye:[-0.3,0.62,-0.35],shadow:[11,8.5],chase:16,yk,beacon,strobes};}

/* ===== twins: the Cessna 310 and the DHC-6 Twin Otter, built in body axes (x forward, y right, z down, metres from the CG) ===== */
const BV=(T,bx,by,bz)=>new T.Vector3(by,-bz+0.12,-bx);
function crs(tab,x){/* Catmull-Rom through stations sorted by descending x */let i=0;while(i<tab.length-2&&tab[i+1][0]>x)i++;const p0=tab[Math.max(0,i-1)],p1=tab[i],p2=tab[i+1],p3=tab[Math.min(tab.length-1,i+2)],t=(p1[0]-x)/(p1[0]-p2[0]);
  const cr=k=>{const a=p0[k],b=p1[k],c=p2[k],d=p3[k];return 0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);};return {zt:cr(1),zb:cr(2),hw:Math.max(0.004,cr(3)),n:cr(4)};}
function fuseGeo(T,tab,seg,inset){inset=inset||0;const x0=tab[0][0],x1=tab[tab.length-1][0],zmin=Math.min(...tab.map(r=>r[1])),zmax=Math.max(...tab.map(r=>r[2]));const pos=[],uv=[],idx=[];let rings=0;const N=Math.round((x0-x1)/0.06);
  for(let r=0;r<=N;r++){const x=x0-(x0-x1)*r/N,s=crs(tab,x),hw=Math.max(0.003,s.hw-inset),cz=(s.zt+s.zb)/2,hh=Math.max(0.003,(s.zb-s.zt)/2-inset),e=2/s.n;
    for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);const y=hw*Math.sign(ca)*Math.pow(Math.abs(ca),e),z=cz-hh*Math.sign(sa)*Math.pow(Math.abs(sa),e);const v=BV(T,x,y,z);pos.push(v.x,v.y,v.z);uv.push((x0-x)/(x0-x1),1-(z-zmin)/(zmax-zmin));}rings++;}
  for(let r=0;r<rings-1;r++)for(let k=0;k<seg;k++){const a=r*(seg+1)+k,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return {geo,x0,x1,zmin,zmax};}
function paintFuse(T,f,o){const W=2048,H=512,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");const X=x=>(f.x0-x)/(f.x0-f.x1)*W,Y=z=>(z-f.zmin)/(f.zmax-f.zmin)*H;
  g.fillStyle="#f3f4f1";g.fillRect(0,0,W,H);
  if(o.belly){g.fillStyle=o.belly;g.fillRect(0,Y(o.bellyZ),W,H);}
  const band=(z0,h,col,rise)=>{g.fillStyle=col;g.beginPath();for(let x=f.x0;x>=f.x1-0.01;x-=0.05){const zz=z0-(x<o.riseX?(o.riseX-x)*rise:0);g.lineTo(X(x),Y(zz-h));}for(let x=f.x1;x<=f.x0+0.01;x+=0.05){const zz=z0-(x<o.riseX?(o.riseX-x)*rise:0);g.lineTo(X(x),Y(zz));}g.closePath();g.fill();};
  band(o.stripeZ,o.stripeH,o.stripe,o.rise||0.05);band(o.stripeZ-o.stripeH-0.04,0.035,o.pin,o.rise||0.05);
  const glass=pts=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.closePath();const gr=g.createLinearGradient(0,Y(Math.min(...pts.map(p=>p[1]))),0,Y(Math.max(...pts.map(p=>p[1]))));gr.addColorStop(0,"#5f7a96");gr.addColorStop(0.5,"#2b3d50");gr.addColorStop(1,"#1a2633");g.fillStyle=gr;g.fill();g.strokeStyle="#c4c9cf";g.lineWidth=2;g.stroke();};
  (o.windows||[]).forEach(glass);
  (o.ovals||[]).forEach(([x,z,w,h])=>{g.beginPath();g.ellipse(X(x),Y(z),w/2/(f.x0-f.x1)*W,h/2/(f.zmax-f.zmin)*H,0,0,Math.PI*2);g.fillStyle="#22303e";g.fill();g.strokeStyle="#c4c9cf";g.lineWidth=2;g.stroke();});
  g.strokeStyle="rgba(90,96,104,.5)";g.lineWidth=2;(o.seams||[]).forEach(([x,za,zb])=>{g.beginPath();g.moveTo(X(x),Y(za));g.lineTo(X(x),Y(zb));g.stroke();});
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;}
function lathe(T,prof,seg){/* prof: [[r, along]] along +y */return new T.LatheGeometry(prof.map(p=>new T.Vector2(p[0],p[1])),seg||20);}

function buildTwin(T,opt){const ty=opt.type,lv=LIVERY[ty];const stripe=opt.stripe||lv[0],pin=opt.pin||lv[1];const ot=ty==="dhc6";
  const G=new T.Group(),ext=new T.Group();G.add(ext);
  /* the pilot's eye in body axes: left seat, a little behind the panel, above the glareshield */
  const EYE=ot?[2.92,-0.36,-0.04]:[1.42,-0.3,-0.72];const eyeM=BV(T,EYE[0],EYE[1],EYE[2]);
  const white=new T.MeshPhongMaterial({color:0xf3f4f1,specular:0x222222,shininess:40}),wmat=white.clone();wmat.side=T.DoubleSide;wmat.emissive=new T.Color(0x2c2c2c);
  const navy=new T.MeshPhongMaterial({color:new T.Color(stripe),specular:0x222222,shininess:40}),nmat=navy.clone();nmat.side=T.DoubleSide;
  const black=new T.MeshPhongMaterial({color:0x1b1d20,specular:0x111111,shininess:20}),metal=new T.MeshPhongMaterial({color:0x9aa0a6,specular:0x666666,shininess:60}),tire=new T.MeshLambertMaterial({color:0x202224}),darkM=new T.MeshLambertMaterial({color:0x2a2c30});
  const add=(geo,mat,parent,v,rx,ry,rz)=>{const m=new T.Mesh(geo,mat);if(v)m.position.copy(v);m.rotation.set(rx||0,ry||0,rz||0);(parent||ext).add(m);return m;};
  const B=(x,y,z)=>BV(T,x,y,z);
  const rod=(a,b,r,mat,parent)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,1,8),mat);m.position.copy(a).add(b).multiplyScalar(0.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());(parent||ext).add(m);return m;};
  let P;/* the airplane's geometry: body-axis numbers in metres */
  if(!ot)P={fuse:[[3.95,-0.13,0.07,0.04,2],[3.8,-0.27,0.26,0.25,2.2],[3.4,-0.40,0.38,0.42,2.4],[2.8,-0.48,0.44,0.52,2.6],[2.2,-0.6,0.46,0.58,2.8],[1.85,-0.88,0.47,0.6,3],[1.35,-1.0,0.47,0.62,3.2],[0.5,-1.02,0.47,0.62,3.2],[-0.5,-0.98,0.45,0.6,3],[-1.3,-0.85,0.38,0.52,2.8],[-2.3,-0.65,0.25,0.38,2.5],[-3.4,-0.5,0.12,0.24,2.3],[-4.5,-0.42,0.02,0.13,2.2],[-5.4,-0.38,-0.1,0.06,2],[-5.75,-0.33,-0.2,0.02,2]],
      paint:{stripeZ:0.08,stripeH:0.16,riseX:-1.2,rise:0.06,windows:[[[2.25,-0.6],[1.85,-0.97],[1.45,-0.99],[1.75,-0.62]],[[1.62,-0.62],[1.36,-0.96],[0.8,-0.96],[0.8,-0.6]],[[0.62,-0.6],[0.62,-0.94],[-0.15,-0.92],[-0.15,-0.6]],[[-0.3,-0.6],[-0.3,-0.9],[-0.85,-0.82],[-0.85,-0.6]]],seams:[[3.1,-0.4,0.4]]},
      wing:{y0:0.55,y1:5.25,zr:0.30,dih:5,le0:1.05,c0:2.05,c1:1.25,leTip:0.55,t:0.15,flap:[0.7,2.9],ail:[3.0,5.0],hinge:0.72},
      tank:{y:5.42,x0:1.75,x1:-0.75,r:0.25,z:-0.1},
      nac:{y:1.78,z:-0.12,x0:1.92,x1:-1.6,r:0.41,spin:[2.25,1.92],prop:1.95,pr:1.065,nb:2},
      ht:{x:-4.35,z:-0.28,c0:1.25,c1:0.8,sweep:0.25,y1:2.75,dih:0},
      vt:{x0:-3.55,z0:-0.42,x1:-5.15,z1:-2.2,c0:2.15,c1:0.95},
      gear:{nose:{x:2.7,z:0.9,r:0.19,top:0.38},main:{x:-0.12,y:1.8,z:1.01,r:0.27,top:0.2},retract:true},
      shadow:[12,10],chase:18};
  else P={fuse:[[5.05,0.95,1.25,0.05,2],[4.9,0.6,1.55,0.32,2.4],[4.4,0.32,1.72,0.56,3],[3.8,0.08,1.75,0.68,3.4],[3.25,-0.32,1.75,0.78,4],[2.65,-0.55,1.75,0.8,4.5],[0.5,-0.56,1.75,0.81,4.6],[-3.5,-0.56,1.72,0.81,4.6],[-5.0,-0.52,1.45,0.73,4],[-6.8,-0.46,0.9,0.5,3.2],[-8.8,-0.42,0.3,0.28,2.6],[-10.4,-0.4,-0.1,0.1,2.2],[-10.8,-0.36,-0.2,0.02,2]],
      paint:{stripeZ:0.95,stripeH:0.22,riseX:-4.8,rise:0.12,belly:"#d8dbd8",bellyZ:1.35,windows:[[[3.85,0.08],[3.3,-0.3],[2.75,-0.33],[2.75,0.3],[3.6,0.35]],[[2.55,0.0],[2.55,0.5],[1.9,0.5],[1.9,0.0]]],ovals:[[1.1,0.25,0.42,0.48],[0.2,0.25,0.42,0.48],[-0.7,0.25,0.42,0.48],[-1.6,0.25,0.42,0.48],[-2.5,0.25,0.42,0.48],[-3.4,0.25,0.42,0.48]],seams:[[-3.9,-0.4,1.6],[-4.7,-0.4,1.4]]},
      wing:{y0:0.6,y1:9.9,zr:-0.74,dih:0,le0:0.62,c0:1.98,c1:1.98,leTip:0.62,t:0.16,flap:[0.75,5.6],ail:[5.7,9.4],hinge:0.7},
      nac:{y:2.78,z:-0.33,x0:1.85,x1:-1.7,r:0.4,spin:[2.2,1.85],prop:1.88,pr:1.19,nb:3},
      ht:{x:-9.0,z:-0.32,c0:1.55,c1:1.2,sweep:0.12,y1:3.15,dih:0},
      vt:{x0:-7.5,z0:-0.45,x1:-9.65,z1:-3.3,c0:3.25,c1:1.3},
      strut:{a:[-0.2,0.8,1.25],b:[-0.0,4.3,-0.72]},
      gear:{nose:{x:3.46,z:2.62,r:0.33,top:1.7},main:{x:-0.87,y:1.96,z:2.61,r:0.42,top:1.55},retract:false},
      shadow:[21,16],chase:28};
  /* fuselage */
  const f=fuseGeo(T,P.fuse,48);const skin=new T.MeshPhongMaterial({map:paintFuse(T,f,Object.assign({stripe,pin},P.paint)),specular:0x262626,shininess:45});add(f.geo,skin);
  /* wing */
  const Wg=P.wing,dih=Wg.dih*Math.PI/180;const wsc=y=>{const k=(y-Wg.y0)/(Wg.y1-Wg.y0),le=Wg.le0+(Wg.leTip-Wg.le0)*Math.max(0,k),c=Wg.c0+(Wg.c1-Wg.c0)*Math.max(0,k),z=Wg.zr-(y-Wg.y0)*Math.tan(dih);const v=B(le,y,z);return [v.x,v.y,v.z,c];};
  const ys=[Wg.y0,Wg.flap[0],Wg.flap[1],Wg.ail[0],(Wg.ail[0]+Wg.ail[1])/2,Wg.ail[1],Wg.y1];
  const fr=naca(0.02,0.3,Wg.t,40,0,Wg.hinge),rr=naca(0.02,0.3,Wg.t,40,Wg.hinge,1),fullP=naca(0.02,0.3,Wg.t,40,0,1);
  const wR=wingPanel(T,ys.map(wsc),fr,true);const wing=new T.Group();ext.add(wing);wing.add(new T.Mesh(wR,wmat),new T.Mesh(mirrorX(T,wR),wmat));
  wing.add(new T.Mesh(wingPanel(T,[wsc(Wg.y0),wsc(Wg.y0)].map((s,i)=>[i?s[0]:-s[0],s[1],s[2],s[3]]),fullP,false),wmat));
  /* the trailing edge between the movable surfaces is a fixed strip */
  [[Wg.y0,Wg.flap[0]],[Wg.flap[1],Wg.ail[0]],[Wg.ail[1],Wg.y1]].forEach(([a,b])=>{if(b-a<0.02)return;const g=wingPanel(T,[wsc(a),wsc(b)],rr,true);wing.add(new T.Mesh(g,wmat),new T.Mesh(mirrorX(T,g),wmat));});
  function surf(y0,y1,mat,mir){const s0=wsc(y0),s1=wsc(y1),hz0=s0[2]+Wg.hinge*s0[3],hz1=s1[2]+Wg.hinge*s1[3];const piv=new T.Group();piv.position.set(s0[0],s0[1],hz0);const dir=new T.Vector3(s1[0]-s0[0],s1[1]-s0[1],hz1-hz0).normalize();piv.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir);
    const geo=wingPanel(T,[s0,s1].map(s=>[s[0]-s0[0],s[1]-s0[1],s[2]-hz0,s[3]]),rr,true);geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(piv.quaternion.clone().invert()));piv.add(new T.Mesh(geo,mat));
    if(mir){const g=new T.Group();g.scale.x=-1;g.add(piv);wing.add(g);}else wing.add(piv);return piv;}
  const flaps=[surf(Wg.flap[0],Wg.flap[1],wmat),surf(Wg.flap[0],Wg.flap[1],wmat,1)],ailR=surf(Wg.ail[0],Wg.ail[1],wmat),ailL=surf(Wg.ail[0],Wg.ail[1],wmat,1);
  if(!ot){const tip=wingPanel(T,[wsc(Wg.y1-0.35),wsc(Wg.y1)],fullP,true);[tip,mirrorX(T,tip)].forEach(g=>{const m=new T.Mesh(g,nmat);m.scale.set(1.002,1.02,1.002);wing.add(m);});}
  else{const tip=wingPanel(T,[wsc(Wg.y1-0.3),wsc(Wg.y1)],fullP,true);[tip,mirrorX(T,tip)].forEach(g=>wing.add(new T.Mesh(g,wmat)));}
  /* tip tanks (310) */
  if(P.tank){const tk=P.tank,L=tk.x0-tk.x1;const prof=[];for(let i=0;i<=16;i++){const u=i/16,x=u*L,r=tk.r*Math.pow(Math.sin(Math.PI*Math.min(1,u<0.35?u/0.7:0.5+(u-0.35)/1.3)),0.6);prof.push([Math.max(0.001,r),x]);}
    [-1,1].forEach(sd=>{const g=lathe(T,prof,20);const m=add(g,white,ext,B(tk.x0,sd*tk.y,tk.z),Math.PI/2);const band=add(new T.CylinderGeometry(tk.r*1.01,tk.r*1.01,0.32,20),navy,ext,B(tk.x0-0.75,sd*tk.y,tk.z),Math.PI/2);});}
  /* nacelles, spinners, propellers */
  const N=P.nac,props=[];
  [-1,1].forEach((sd,i)=>{const L=N.x0-N.x1;const prof=[];for(let k=0;k<=18;k++){const u=k/18;const r=N.r*(u<0.12?0.72+2.3*u:u<0.55?1:1-Math.pow((u-0.55)/0.45,1.6)*0.92);prof.push([Math.max(0.01,r),u*L]);}
    const m=add(lathe(T,prof,22),white,ext,B(N.x0,sd*N.y,N.z),Math.PI/2);m.scale.set(ot?0.85:0.92,1,ot?1.15:1);
    add(new T.CircleGeometry(N.r*0.68,18),darkM,ext,B(N.x0+0.003,sd*N.y,N.z),0,Math.PI);
    if(ot){[-1,1].forEach(e=>add(new T.CylinderGeometry(0.07,0.09,0.3,10),darkM,ext,B(N.x0-0.55,sd*N.y+e*0.36,N.z+0.05),0,0,Math.PI/2));add(new T.BoxGeometry(0.24,0.16,0.45),darkM,ext,B(N.x0-0.25,sd*N.y,N.z+0.36));}
    else add(new T.CylinderGeometry(0.04,0.04,0.25,8),metal,ext,B(N.x1+0.6,sd*N.y-0.2*sd,N.z+0.33),Math.PI/2);
    const sp=add(lathe(T,[[0,0.42],[0.07,0.38],[0.14,0.3],[0.19,0.18],[0.22,0.06],[0.225,0]].map(p=>[p[0]*(ot?1.05:0.95),p[1]*(N.spin[0]-N.spin[1])/0.42]),20),white,ext,B(N.spin[1],sd*N.y,N.z),-Math.PI/2);
    const pg=new T.Group();pg.position.copy(B(N.prop,sd*N.y,N.z));ext.add(pg);const bl=new T.Group();pg.add(bl);const R0=N.pr;
    const sh=new T.Shape();sh.moveTo(0.1,-0.07);sh.lineTo(R0*0.6,-0.075);sh.quadraticCurveTo(R0*0.98,-0.05,R0,0);sh.quadraticCurveTo(R0*0.98,0.045,R0*0.6,0.055);sh.lineTo(0.1,0.055);sh.closePath();
    const bg=new T.ExtrudeGeometry(sh,{depth:0.02,bevelEnabled:true,bevelThickness:0.006,bevelSize:0.006,bevelSegments:1});bg.translate(0,0,-0.01);
    const pitchG=[];for(let k=0;k<N.nb;k++){const g=new T.Group();g.rotation.z=k*2*Math.PI/N.nb;bl.add(g);const pz=new T.Group();g.add(pz);pz.rotation.x=0.35;pz.add(new T.Mesh(bg,black));const tp=new T.Mesh(new T.BoxGeometry(0.08,0.12,0.03),new T.MeshLambertMaterial({color:0xe8e8e8}));tp.position.x=R0-0.04;pz.add(tp);pitchG.push(pz);}
    const disc=new T.Mesh(new T.RingGeometry(0.22,R0,40),new T.MeshBasicMaterial({color:0x1a1a1a,transparent:true,opacity:0.16,side:T.DoubleSide,depthWrite:false}));pg.add(disc);
    const ring=new T.Mesh(new T.RingGeometry(R0*0.9,R0,40),new T.MeshBasicMaterial({color:0xdddddd,transparent:true,opacity:0.22,side:T.DoubleSide,depthWrite:false}));pg.add(ring);
    props.push({bl,disc,ring,pitchG,dir:sd});});
  /* horizontal tail with elevators */
  const H=P.ht;const hsec=y=>{const k=y/H.y1,c=H.c0+(H.c1-H.c0)*k,le=H.x-k*H.sweep*H.y1;const v=B(le,y,H.z);return [v.x,v.y,v.z,c];};
  const hp=naca(0,0.3,0.1,30,0,0.62),hr=naca(0,0.3,0.1,30,0.62,1),hf=naca(0,0.3,0.1,30,0,1);
  const hsR=wingPanel(T,[0,H.y1*0.5,H.y1].map(hsec),hp,true);ext.add(new T.Mesh(hsR,wmat),new T.Mesh(mirrorX(T,hsR),wmat));
  const elevs=[];[1,-1].forEach(sd=>{const s0=hsec(0),s1=hsec(H.y1),hz0=s0[2]+0.62*s0[3],hz1=s1[2]+0.62*s1[3];const piv=new T.Group();piv.position.set(0,s0[1],hz0);piv.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(s1[0],0,hz1-hz0).normalize());
    const geo=wingPanel(T,[s0,s1].map(s=>[s[0],0,s[2]-hz0,s[3]]),hr,true);geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(piv.quaternion.clone().invert()));piv.add(new T.Mesh(geo,wmat));const g=new T.Group();g.scale.x=sd;g.add(piv);ext.add(g);elevs.push(piv);});
  /* vertical fin and rudder: a side-view outline extruded thin */
  const V=P.vt;const fin=new T.Shape();const pt=(x,z)=>[-x,-z];/* shape plane: u = aft (model z), v = up */
  const finPts=[[V.x0,V.z0],[V.x1,V.z1],[V.x1-V.c1*0.62,V.z1],[V.x0-V.c0*0.66,V.z0]];finPts.forEach((p,i)=>i?fin.lineTo(-p[0],-p[1]+0.12):fin.moveTo(-p[0],-p[1]+0.12));fin.closePath();
  const finGeo=new T.ExtrudeGeometry(fin,{depth:ot?0.12:0.09,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.03,bevelSegments:2});finGeo.translate(0,0,ot?-0.06:-0.045);
  const finM=new T.Mesh(finGeo,white);finM.rotation.y=-Math.PI/2;ext.add(finM);
  const hA=B(V.x0-V.c0*0.66,0,V.z0),hB=B(V.x1-V.c1*0.62,0,V.z1);const rudPiv=new T.Group();rudPiv.position.copy(hA);rudPiv.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),hB.clone().sub(hA).normalize());ext.add(rudPiv);
  const rl=hA.distanceTo(hB),rs=new T.Shape();rs.moveTo(0,0);rs.lineTo(V.c0*0.34,0);rs.lineTo(V.c1*0.38,rl);rs.lineTo(0,rl);rs.closePath();const rg=new T.ExtrudeGeometry(rs,{depth:ot?0.08:0.06,bevelEnabled:true,bevelThickness:0.02,bevelSize:0.015,bevelSegments:1});rg.translate(0,0,ot?-0.04:-0.03);
  const rm=new T.Mesh(rg,white);rm.rotation.y=-Math.PI/2;/* align the extrude's x with aft along the tilted hinge */{const q=rudPiv.quaternion.clone().invert();const fwd=new T.Vector3(0,0,1).applyQuaternion(q);rm.rotation.y=Math.atan2(fwd.x,fwd.z)-Math.PI/2+Math.PI/2;rm.rotation.y=-Math.PI/2;}rudPiv.add(rm);
  {const band=new T.Mesh(new T.BoxGeometry(ot?0.16:0.12,ot?0.35:0.2,(V.c1+V.c0)*0.32),navy);band.position.copy(B((V.x1+V.x0)/2-(V.c0+V.c1)*0.3,0,V.z1*0.72+V.z0*0.28));ext.add(band);}
  /* wing strut (Twin Otter) */
  if(P.strut){[-1,1].forEach(sd=>{const a=B(P.strut.a[0],sd*P.strut.a[1],P.strut.a[2]),b=B(P.strut.b[0],sd*P.strut.b[1],P.strut.b[2]);const m=rod(a,b,0.05,white);m.scale.x=1.5;});}
  /* landing gear */
  const gear=[];const G2=P.gear;
  {const n=G2.nose,g=new T.Group();g.position.copy(B(n.x,0,n.top));ext.add(g);const wh=new T.CylinderGeometry(n.r,n.r,ot?0.2:0.13,18);wh.rotateZ(Math.PI/2);
    const c=B(n.x,0,n.z-n.r).sub(g.position);add(wh,tire,g,c);rod(new T.Vector3(),c.clone().add(new T.Vector3(0,0.02,0)),ot?0.06:0.04,metal,g);if(ot){const fk=add(new T.BoxGeometry(0.32,0.12,0.5),white,g,c.clone().add(new T.Vector3(0,n.r*0.75,0)));}gear.push({g,nose:1});}
  [-1,1].forEach(sd=>{const m=G2.main,g=new T.Group();g.position.copy(B(m.x,sd*(ot?0.82:m.y),m.top));ext.add(g);const wh=new T.CylinderGeometry(m.r,m.r,ot?0.32:0.17,20);wh.rotateZ(Math.PI/2);
    const c=B(m.x,sd*m.y,m.z-m.r).sub(g.position);add(wh,tire,g,c);rod(new T.Vector3(),c,ot?0.08:0.05,metal,g);
    if(ot){/* the Twin Otter's spring legs out to a fairing over each wheel */const fk=add(new T.SphereGeometry(1,14,10),white,g,c.clone().add(new T.Vector3(0,m.r*0.55,-0.05)));fk.scale.set(0.2,m.r*0.7,m.r*1.3);
      const st=add(new T.BoxGeometry(0.5,0.22,1.3),white,ext,B(m.x,sd*0.95,m.top+0.05));}
    gear.push({g,sd});});
  /* antennas, lights */
  const lightGeo=new T.SphereGeometry(0.05,8,6);const navR=new T.MeshBasicMaterial({color:0xff2a1e}),navG=new T.MeshBasicMaterial({color:0x2dff6a}),strobeM=new T.MeshBasicMaterial({color:0xffffff}),beaconM=new T.MeshBasicMaterial({color:0xff3322});
  const tipY=P.tank?P.tank.y:Wg.y1+0.02,tz=P.tank?P.tank.z:Wg.zr-(Wg.y1-Wg.y0)*Math.tan(dih),tx=P.tank?(P.tank.x0+P.tank.x1)/2:Wg.leTip-0.3;
  add(lightGeo,navR,ext,B(tx+0.1,-tipY-(P.tank?P.tank.r:0.02),tz));add(lightGeo,navG,ext,B(tx+0.1,tipY+(P.tank?P.tank.r:0.02),tz));
  const strobes=[add(lightGeo,strobeM,ext,B(tx-0.4,-tipY-(P.tank?P.tank.r:0.02),tz)),add(lightGeo,strobeM,ext,B(tx-0.4,tipY+(P.tank?P.tank.r:0.02),tz))];
  const beacon=add(new T.SphereGeometry(0.06,8,6),beaconM,ext,B(V.x1-V.c1*0.3,0,V.z1-0.06));
  add(new T.CylinderGeometry(0.008,0.004,0.5,6),black,ext,B(ot?1.5:0.6,0,ot?-0.8:-1.25),-0.5);add(new T.CylinderGeometry(0.008,0.004,0.5,6),black,ext,B(ot?-2:-1.0,0,ot?-0.8:-1.05),-0.5);
  /* registration on the aft fuselage */
  {const reg=opt.reg||lv[2];const c=document.createElement("canvas");c.width=512;c.height=96;const g=c.getContext("2d");g.font="bold 78px Arial";g.fillStyle=stripe;g.textAlign="center";g.textBaseline="middle";g.fillText(reg,256,52);
    const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});const xr=ot?-6.6:-2.6,s=crs(P.fuse,xr),zc=(s.zt+s.zb)/2-(ot?0.25:0.05);
    [-1,1].forEach(sd=>{const m=new T.Mesh(new T.PlaneGeometry(ot?1.6:1.05,ot?0.3:0.2),mat);m.position.copy(B(xr,sd*(s.hw+0.01),zc));m.rotation.y=sd>0?Math.PI/2:-Math.PI/2;ext.add(m);});}
  /* ===== the cockpit and cabin, seen from the left seat ===== */
  const cockpit=new T.Group();G.add(cockpit);
  const linTex=(()=>{const W=2048,H=512,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");const X=x=>(f.x0-x)/(f.x0-f.x1)*W,Y=z=>(z-f.zmin)/(f.zmax-f.zmin)*H;
    const gr=g.createLinearGradient(0,0,0,H);if(ot){gr.addColorStop(0,"#c9c6bd");gr.addColorStop(0.35,"#b7b3a8");gr.addColorStop(0.62,"#6d6f72");gr.addColorStop(1,"#3b3d40");}else{gr.addColorStop(0,"#c2b9a7");gr.addColorStop(0.3,"#ada390");gr.addColorStop(0.58,"#5b5650");gr.addColorStop(1,"#34312e");}
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    /* quilted headliner seams, armrest line, a floor */
    g.strokeStyle="rgba(0,0,0,.08)";g.lineWidth=2;for(let x=f.x0;x>f.x1;x-=0.25){g.beginPath();g.moveTo(X(x),0);g.lineTo(X(x),Y(ot?-0.2:-0.75));g.stroke();}
    g.fillStyle="rgba(30,30,32,.8)";g.fillRect(0,Y(ot?0.85:0.05),W,6);g.fillStyle="#2b2c2e";g.fillRect(0,Y(ot?1.45:0.32),W,H);
    const cut=pts=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.closePath();g.strokeStyle="#26282b";g.lineWidth=10;g.stroke();g.save();g.globalCompositeOperation="destination-out";g.fill();g.restore();};
    (P.paint.windows||[]).forEach(cut);
    (P.paint.ovals||[]).forEach(([x,z,w,h])=>{g.beginPath();g.ellipse(X(x),Y(z),w/2/(f.x0-f.x1)*W,h/2/(f.zmax-f.zmin)*H,0,0,Math.PI*2);g.strokeStyle="#9a978f";g.lineWidth=14;g.stroke();g.save();g.globalCompositeOperation="destination-out";g.fill();g.restore();});
    return new T.CanvasTexture(c);})();
  const lining=new T.MeshLambertMaterial({map:linTex,emissive:0x8a8a8a,emissiveMap:linTex,side:T.BackSide,alphaTest:0.5});
  {const lf=fuseGeo(T,P.fuse,48,0.035);/* same side-view mapping as the skin, so the cut-outs line up with the windows */cockpit.add(new T.Mesh(lf.geo,lining));}
  const C=(x,y,z)=>BV(T,x,y,z);
  const cdark=new T.MeshLambertMaterial({color:0x1d1f23}),cpanel=new T.MeshLambertMaterial({color:ot?0x3a3f44:0x2c2f34,emissive:0x15171a}),cgrey=new T.MeshLambertMaterial({color:0x7d838a}),cseat=new T.MeshLambertMaterial({color:ot?0x37414d:0x4a3b32}),cblack=new T.MeshLambertMaterial({color:0x131416});
  const cadd=(geo,mat,v,rx,ry,rz,par)=>{const m=new T.Mesh(geo,mat);m.position.copy(v);m.rotation.set(rx||0,ry||0,rz||0);(par||cockpit).add(m);return m;};
  /* panel, glareshield and windshield posts */
  const PX=ot?3.42:1.98,PT=ot?0.27:-0.585,PB=ot?0.95:-0.08,PW=ot?1.5:1.18;
  {const sh=new T.Shape();sh.moveTo(-PW/2,0);sh.lineTo(PW/2,0);sh.lineTo(PW/2,PT-PB-0.06>0?0:-(PT-PB)-0.06);sh.lineTo(PW/2-0.08,-(PT-PB));sh.lineTo(-PW/2+0.08,-(PT-PB));sh.lineTo(-PW/2,-(PT-PB)-0.06);sh.closePath();
    const m=new T.Mesh(new T.ShapeGeometry(sh),cpanel);m.position.copy(C(PX,0,PB));cockpit.add(m);/* a shape faces +z, which is aft */}
  cadd(new T.BoxGeometry(PW+0.06,0.04,ot?0.42:0.34),cdark,C(PX+(ot?0.2:0.16),0,PT-0.02));
  {const lip=cadd(new T.CylinderGeometry(0.032,0.032,PW-0.02,12),cdark,C(PX-0.005,0,PT-0.005),0,0,Math.PI/2);}
  /* gauges drawn on the panel face so it reads as a panel when you look down */
  {const cv=document.createElement("canvas");cv.width=1024;cv.height=Math.round(1024*(PB-PT)/PW);const g=cv.getContext("2d");g.fillStyle=ot?"#3a3f44":"#2c2f34";g.fillRect(0,0,cv.width,cv.height);
    const r=cv.height*0.12;const dial=(x,y,rr)=>{g.fillStyle="#0d0e10";g.beginPath();g.arc(x,y,rr,0,7);g.fill();g.strokeStyle="#7d838a";g.lineWidth=3;g.stroke();g.strokeStyle="#ddd";g.lineWidth=2;for(let k=0;k<12;k++){const a=k/12*6.283;g.beginPath();g.moveTo(x+Math.sin(a)*rr*0.8,y-Math.cos(a)*rr*0.8);g.lineTo(x+Math.sin(a)*rr*0.93,y-Math.cos(a)*rr*0.93);g.stroke();}};
    for(let row=0;row<2;row++)for(let k=0;k<3;k++)dial(110+k*r*2.4,r*1.4+row*r*2.5,r);
    for(let k=0;k<(ot?6:4);k++)dial(cv.width*0.55+k*r*1.5,r*1.1,r*0.6);for(let k=0;k<(ot?6:4);k++)dial(cv.width*0.55+k*r*1.5,r*2.5,r*0.6);
    for(let row=0;row<2;row++)for(let k=0;k<3;k++)dial(cv.width-110-k*r*2.0,r*1.4+row*r*2.5,r*0.8);
    g.fillStyle="#1a1b1d";g.fillRect(cv.width*0.42,cv.height*0.62,cv.width*0.16,cv.height*0.3);for(let k=0;k<4;k++){g.fillStyle="#2f6f3a";g.fillRect(cv.width*0.43,cv.height*(0.64+k*0.07),cv.width*0.14,cv.height*0.05);}
    const tx=new T.CanvasTexture(cv);const m=new T.Mesh(new T.PlaneGeometry(PW-0.04,PB-PT-0.04),new T.MeshBasicMaterial({map:tx,color:0xbbbbbb}));m.position.copy(C(PX-0.004,0,(PT+PB)/2));cockpit.add(m);}
  /* center windshield post and the compass */
  if(!ot){const a=C(2.22,0,-0.6),b=C(1.86,0,-0.98);const m=new T.Mesh(new T.BoxGeometry(0.04,1,0.03),cdark);m.position.copy(a).add(b).multiplyScalar(0.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());cockpit.add(m);
    cadd(new T.BoxGeometry(0.1,0.075,0.08),cdark,C(1.9,0,-0.93));}
  else{[0,-0.42,0.42].forEach(y=>{const a=C(3.82,y*0.55,0.1),b=C(3.32,y,-0.31);const m=new T.Mesh(new T.BoxGeometry(0.05,1,0.04),cdark);m.position.copy(a).add(b).multiplyScalar(0.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());cockpit.add(m);});
    cadd(new T.BoxGeometry(0.1,0.08,0.09),cdark,C(3.3,0,-0.26));}
  /* control columns and wheels */
  const yokes=[];[-1,1].forEach(sd=>{const yy=sd*Math.abs(EYE[1]),yg=new T.Group();yg.position.copy(C(PX-0.02,yy,ot?0.42:-0.33));cockpit.add(yg);
    if(ot){/* the Twin Otter's columns come up from the floor; a W-shaped wheel */const col=new T.Mesh(new T.CylinderGeometry(0.025,0.03,0.95,10),cgrey);col.position.set(0,-0.45,0.02);col.rotation.x=0.22;yg.add(col);
      const hg=new T.Group();hg.position.set(0,0,0.12);yg.add(hg);const bar=new T.Mesh(new T.BoxGeometry(0.34,0.035,0.03),cblack);hg.add(bar);[-1,1].forEach(e=>{const h=new T.Mesh(new T.CylinderGeometry(0.02,0.02,0.13,8),cblack);h.position.set(e*0.17,0.05,0);hg.add(h);});yokes.push({yg,hg,z0:yg.position.z});}
    else{const sh=new T.Mesh(new T.CylinderGeometry(0.018,0.018,0.24,8),cgrey);sh.rotation.x=Math.PI/2;sh.position.z=0.08;yg.add(sh);
      const hg=new T.Group();hg.position.z=0.2;yg.add(hg);hg.add(new T.Mesh(new T.BoxGeometry(0.1,0.045,0.03),cblack));[-1,1].forEach(e=>{const cu=new T.CatmullRomCurve3([new T.Vector3(e*0.05,0,0),new T.Vector3(e*0.13,-0.01,0.01),new T.Vector3(e*0.17,0.04,0.02),new T.Vector3(e*0.17,0.11,0.03)]);hg.add(new T.Mesh(new T.TubeGeometry(cu,14,0.014,8,false),cblack));});yokes.push({yg,hg,z0:yg.position.z});}});
  /* engine controls: on the 310 a quadrant below the panel center, on the Twin Otter hanging from the overhead console */
  const levers=[];{const cols=[["thr",0xd9d9d9],["prop",0x3a7bd5],["mix",ot?0xd23d2c:0xd23d2c]];
    const base=ot?C(3.32,0,-0.36):C(1.9,0,-0.2);const box=cadd(new T.BoxGeometry(0.34,ot?0.08:0.1,ot?0.32:0.22),cdark,base);
    cols.forEach(([k,col],ci)=>[0,1].forEach(e=>{const lx=(ci-1)*0.11+(e?0.025:-0.025);const pv=new T.Group();pv.position.copy(base).add(new T.Vector3(lx,ot?-0.04:0.04,ot?0:0));cockpit.add(pv);
      const L=ot?0.2:0.14;const arm=new T.Mesh(new T.BoxGeometry(0.012,L,0.012),cgrey);arm.position.y=ot?-L/2:L/2;pv.add(arm);
      const knob=new T.Mesh(k==="thr"?new T.BoxGeometry(0.045,0.03,0.03):k==="prop"?new T.CylinderGeometry(0.018,0.018,0.035,10):new T.SphereGeometry(0.02,10,8),new T.MeshLambertMaterial({color:col}));knob.position.y=ot?-L:L;if(k==="prop")knob.rotation.z=Math.PI/2;pv.add(knob);levers.push({pv,k,e,knob,L});}));}
  /* seats: the right seat is in view when you look across */
  [-1,1].forEach(sd=>{const y=sd*Math.abs(EYE[1]);cadd(new T.BoxGeometry(0.44,0.09,0.46),cseat,C(EYE[0]-0.05,y,EYE[2]+0.68));
    /* seat back: top at shoulder height, so it doesn't block the side windows */cadd(new T.BoxGeometry(0.42,0.5,0.08),cseat,C(EYE[0]-0.38,y,EYE[2]+0.43),-0.2);
    cadd(new T.BoxGeometry(0.22,0.16,0.07),cseat,C(EYE[0]-0.42,y,EYE[2]+0.08),-0.2);});
  /* rear bulkhead behind the cabin */
  const cabinLight=k=>{lining.emissive.setScalar(0.54*k);};
  let tl=0;const rudBase=rudPiv.quaternion.clone(),rq=new T.Quaternion(),Yax=new T.Vector3(0,1,0);
  function animate(sim,dt,isCockpit){cockpit.visible=isCockpit;{const s=sim.surf||{},c=sim.ctl||{};const el=s.elev||0,ai=s.ail||0;yokes.forEach(o=>{o.yg.position.z=o.z0+el*0.07;o.hg.rotation.z=-ai*0.6;});
      levers.forEach(o=>{const arr=c[o.k+"E"];const v=arr?arr[o.e]:(c[o.k]||0);o.pv.rotation.x=ot?(-0.5+v*0.9):(0.4-v*0.9);});}const s=sim.surf||{ail:0,elev:0,rud:0},ctl=sim.ctl||{flap:0},o=sim.out||{};
    const fl=(ctl.flap||0)*((sim.ac&&sim.ac.flapMax)||30)*Math.PI/180;flaps.forEach(m=>m.rotation.x=fl);
    const ai=s.ail||0;ailR.rotation.x=-ai*0.3;ailL.rotation.x=ai*0.3;elevs.forEach(e=>e.rotation.x=-(s.elev||0)*0.4);rudPiv.quaternion.copy(rudBase).multiply(rq.setFromAxisAngle(Yax,(s.rud||0)*0.4));
    const E=sim.engs||[];props.forEach((p,i)=>{const e=E[i]||{},rpm=e.rpm||0,fe=!!e.feathered;p.bl.rotation.z+=p.dir*rpm/60*Math.PI*2*dt;const spin=rpm>400;p.bl.visible=!spin;p.disc.visible=p.ring.visible=spin;p.pitchG.forEach(b=>b.rotation.x=fe?1.45:(e.beta?0.05:0.35));});
    if(G2.retract){const gp=sim.gearPos==null?1:sim.gearPos,u=1-gp;gear.forEach(o=>{if(o.nose)o.g.rotation.x=-u*1.65;else o.g.rotation.z=-o.sd*u*1.55;o.g.visible=gp>0.03;});}
    tl+=dt;const st=(tl%1.2)<0.06;strobes.forEach(m=>m.visible=st);beacon.visible=(tl%1.0)<0.12;}
  return {group:G,ext,cockpit,animate,cabinLight,eye:[eyeM.x,eyeM.y,eyeM.z],shadow:P.shadow,chase:P.chase,beacon,strobes,lev:levers,tw:{PX,PT,PB,PW,EYE,ot}};}

function build(T,opt){opt=opt||{};const ty=opt.type||"c172";if(ty==="c310"||ty==="dhc6")return buildTwin(T,opt);return build1(T,Object.assign({blades:(ty==="c182"||ty==="t182")?3:2},opt));}
window.FPLANE={build,station,dims:{span:2*SPAN,length:Z1+0.75-(Z0-0.35)}};
})();
