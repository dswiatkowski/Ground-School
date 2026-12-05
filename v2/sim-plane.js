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

function build(T,opt){opt=opt||{};const stripe=opt.stripe||"#1f3c6e",pin=opt.pin||"#b8282e";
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
  [0,Math.PI].forEach(r=>{const bg=new T.Group();bg.rotation.z=r;blades.add(bg);const b=new T.Mesh(bladeGeo,black);b.rotation.x=0.35;bg.add(b);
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
  [-1,1].forEach(sd=>{const a=new T.Vector3(sd*0.42,-0.42,0.18),b=new T.Vector3(sd*1.15,gearY+0.05,0.25);
    const leg=new T.Mesh(new T.BoxGeometry(0.09,1,0.04),metal);leg.position.copy(a).add(b).multiplyScalar(0.5);leg.scale.y=a.distanceTo(b);leg.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());ext.add(leg);
    add(wheelGeo,tire,ext,sd*1.2,gearY,0.25);const p=add(pantGeo,white,ext,sd*1.2,gearY+0.06,0.22);p.scale.set(0.13,0.22,0.52);
    const stp=add(new T.BoxGeometry(0.16,0.02,0.12),metal,ext,sd*0.72,-0.6,0.2);});
  add(wheelGeo,tire,ext,0,gearY,-1.40);
  const np=add(pantGeo,white,ext,0,gearY+0.07,-1.43);np.scale.set(0.11,0.2,0.42);
  add(new T.CylinderGeometry(0.04,0.045,0.62,10),metal,ext,0,-0.48,-1.42);
  add(new T.CylinderGeometry(0.055,0.05,0.18,10),metal,ext,0,-0.2,-1.43);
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
  const reg=opt.reg||"N172GS";{const c=document.createElement("canvas");c.width=512;c.height=96;const g=c.getContext("2d");g.font="bold 78px Arial";g.fillStyle=stripe;g.textAlign="center";g.textBaseline="middle";g.fillText(reg,256,52);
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
    const rpm=sim.eng?sim.eng.rpm:0;blades.rotation.z+=rpm/60*Math.PI*2*dt;const spinning=rpm>500;blades.visible=!spinning;disc.visible=tipRing.visible=spinning;
    const fl=(ctl.flap||0)*30*Math.PI/180;flapR.rotation.x=fl;flapL.rotation.x=fl;
    const ai=(s.ail||0);ailR.rotation.x=-ai*0.3;ailL.rotation.x=ai*0.3;
    const el=(s.elev||0);elevs.forEach(e=>e.rotation.x=-el*(el>0?0.49:0.40));
    rudPiv.quaternion.copy(rudBase).multiply(rq.setFromAxisAngle(Yax,(s.rud||0)*0.28));
    yk.forEach(o=>{o.y.position.z=-0.80+el*0.07;o.horn.rotation.z=-ai*0.6;});
    tLight+=dt;const st=(tLight%1.2)<0.06;strobes.forEach(m=>m.visible=st);beacon.visible=(tLight%1.0)<0.12;
    cockpit.visible=isCockpit;}
  function cabinLight(k){lining.emissive.setScalar(0.54*k);}
  return {group:G,ext,cockpit,animate,cabinLight};}

window.FPLANE={build,station,dims:{span:2*SPAN,length:Z1+0.75-(Z0-0.35)}};
})();
