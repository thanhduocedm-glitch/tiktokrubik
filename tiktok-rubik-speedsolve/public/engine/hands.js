'use strict';
// Coordinate unit is one half-edge of the puzzle. Each finger follows its own
// MCP, PIP, DIP and fingertip guides. The cross sections share vertices.
const GripStudio=(()=>{
const {sin,cos,PI,max,min,abs,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
const {unit,ease}=Cut
function inkMap(){
 const c=document.createElement('canvas');c.width=1024;c.height=152
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t
}
function loadSkinTex(url){
 const c=document.createElement('canvas');c.width=c.height=4
 const g=c.getContext('2d');g.fillStyle='#e8c4b0';g.fillRect(0,0,4,4)
 const tex=new THREE.CanvasTexture(c)
 tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping
 tex.minFilter=THREE.LinearMipmapLinearFilter
 tex.magFilter=THREE.LinearFilter
 tex.anisotropy=8
 const img=new Image()
 img.crossOrigin='anonymous'
 img.onload=()=>{tex.image=img;tex.needsUpdate=true}
 img.src=url
 return tex
}
const skinDorsumTex=loadSkinTex('/assets/textures/hand-dorsum-nb3.jpg')
const skinFingerTex=loadSkinTex('/assets/textures/finger-dorsal-nb3.jpg')

const dress={
 sweater:{value:new THREE.Color()},
 sweater2:{value:new THREE.Color()},
 lacquer:{value:new THREE.Color()},
 dorsumMap:{value:skinDorsumTex},
 fingerMap:{value:skinFingerTex},
 slim:{value:0},
 polish:{value:0},
 slender:{value:1},
 skinTone:{value:0},
 nailLen:{value:1},
 sleeveMode:{value:0},
 glove:{value:0},
 fingerSize:{value:1}
}
const dressAcc={rings:'',watch:0}
let previousCoat=''
function applyDress(person){
 const key=[person.coat,person.coat2,person.nail,person.slim,person.polish,person.slender,person.skinTone,person.nailLen,person.sleeveMode,person.rings,person.watch,person.glove,person.fingerSize].join('|')
 if(previousCoat===key)return
 previousCoat=key
 dress.sweater.value.set(person.coat||'#1d2233').convertLinearToSRGB()
 dress.sweater2.value.set(person.coat2||person.coat||'#c0c8d0').convertLinearToSRGB()
 dress.lacquer.value.set(person.nail||'#e8b4a8').convertLinearToSRGB()
 dress.slim.value=person.slim?1:0
 dress.polish.value=person.polish??(person.nail?.42:0)
 dress.slender.value=person.slender??.75
 dress.skinTone.value=person.skinTone??0
 dress.nailLen.value=person.nailLen??1
 dress.sleeveMode.value=person.sleeveMode??0
 dress.glove.value=person.glove?1:0
 dress.fingerSize.value=person.fingerSize??1
 dressAcc.rings=person.rings||''
 dressAcc.watch=person.watch||0
}
const skinVS='varying vec3 N,P;varying vec2 F; void main(){vec4 p=modelViewMatrix*vec4(position,1.);P=-p.xyz;N=normalMatrix*normal;F=uv;gl_Position=projectionMatrix*p;}'
const skinFS=`
varying vec3 N,P;varying vec2 F;
uniform sampler2D brand,dorsumMap,fingerMap;
uniform float kind,side,grip,shade,slim,slender,skinTone,sleeveMode;
uniform vec3 sweater,sweater2;
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}
vec3 perturbNormal(vec3 pEye,vec3 nrm,float h,float scale){
 vec3 dPosX=dFdx(pEye),dPosY=dFdy(pEye);
 vec3 r1=cross(dPosY,nrm),r2=cross(nrm,dPosX);
 float det=dot(dPosX,r1);
 vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)/max(abs(det),1e-5);
 float gl=length(g);if(gl>2.0)g*=2.0/gl;
 return normalize(mix(nrm,nrm-g*scale,step(1e-5,abs(det))));
}
vec3 toneAdjust(vec3 col,float tone,float s){
 // Natural living human skin white-balance tint on top of Nano Banana 3 photo albedo
 vec3 t0=mix(vec3(1.00,.97,.95),vec3(1.03,1.01,1.00),s);
 vec3 t1=vec3(1.03,1.00,.98);
 vec3 t2=vec3(1.05,1.02,1.02);
 vec3 t3=vec3(.99,.96,.91);
 vec3 m=mix(t0,t1,smoothstep(.5,1.,tone));
 m=mix(m,t2,smoothstep(1.5,2.,tone));
 m=mix(m,t3,smoothstep(2.5,3.,tone));
 return clamp(col*m,0.,1.);
}
void main(){
 vec3 n=normalize(N),v=normalize(P);
 if(dot(n,v)<0.)n=-n;
 vec3 sun=normalize(vec3(-.34,.84,.72)),topL=normalize(vec3(.12,.92,.36)),fillL=normalize(vec3(.38,-.52,.74)),edge=normalize(vec3(.78,.62,-.52));
 float u=F.x,a=(F.y-.5)*6.2831853;
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
 vec3 rgb=vec3(0.);
 if(kind>2.5){
  if(sleeveMode>.5&&sleeveMode<1.5){
   // MODE 1: BARE PHOTOREALISTIC HUMAN FOREARM SKIN (clean mirrored pore tile from NB3, zero streaking!)
   float uWrap=.04+.17*(.5-.5*cos(u*14.0));
   float aWrap=.26+.48*(.5+.5*sin(a));
   vec3 photoSkin=texture2D(fingerMap,vec2(aWrap,uWrap)).rgb;
   // Subtle organic forearm tonal warmth & faint soft vein variation
   float vein1=sin(a*2.1+u*3.2+.4);
   float veinM=exp(-28.*vein1*vein1)*smoothstep(.15,.85,u)*smoothstep(.1,.7,cos(a))*.55;
   photoSkin+=vec3(-.024,.004,.014)*veinM;
   float photoL=dot(photoSkin,vec3(.299,.587,.114));
   vec3 Np=perturbNormal(-P,n,photoL,.22);
   float nds=dot(Np,sun),ndt=dot(Np,topL),ndf=max(0.,dot(Np,fillL)),ndr=max(0.,dot(Np,edge)),ndv=clamp(dot(Np,v),0.,1.);
   vec3 wrapSkin=vec3(.52,.34,.23);
   vec3 diffKey=clamp((vec3(nds)+wrapSkin)/(vec3(1.)+wrapSkin),0.,1.);
   vec3 diffTop=clamp((vec3(ndt)+vec3(.38,.30,.24))/vec3(1.38,1.30,1.24),0.,1.);
   vec3 sssTerm=vec3(.105,.026,.012)*exp(-8.5*pow(nds+.06,2.));
   vec3 sssBack=vec3(.072,.022,.011)*pow(1.-ndv,2.4)*(.55+.45*ndr);
   vec3 baseSkin=toneAdjust(photoSkin,skinTone,slim);
   vec3 amb=baseSkin*vec3(.34,.29,.27);
   rgb=amb+baseSkin*(vec3(1.01,.96,.91)*diffKey*.68+vec3(.35,.36,.39)*diffTop*.26)+baseSkin*vec3(.22,.16,.14)*ndf+baseSkin*sssTerm+sssBack;
   vec3 Hkey=normalize(sun+v),Htop=normalize(topL+v);
   float Fskin=.028+.30*pow(1.-ndv,4.2);
   float spec=(pow(max(0.,dot(Np,Hkey)),60.)*.15+pow(max(0.,dot(Np,Htop)),32.)*.08+pow(max(0.,dot(Np,Hkey)),14.)*.04)*(.55+1.2*Fskin);
   rgb+=vec3(1.,.96,.92)*spec+vec3(.30,.36,.42)*pow(1.-ndv,3.2)*ndr*.20+.004*grain;
  }else if(sleeveMode>1.5&&sleeveMode<2.5){
   // MODE 2: PLEATED CREAM-BEIGE CHIFFON RUFFLE CUFF (Image 4!)
   float pleats=sin(a*24.+sin(u*14.)*.35)*.5+.5;
   float microPleat=sin(a*72.)*.5+.5;
   float waveEdge=.855+.026*sin(a*8.);
   float piping=exp(-1800.*pow(u-waveEdge,2.));
   float fold=sin(u*20.+a*2.)*.15;
   float h=pleats*.38+microPleat*.08+fold+piping*.42;
   vec3 Np=perturbNormal(-P,n,h,.42);
   float lit=clamp((dot(Np,sun)+.44)/1.44,0.,1.),topLit=clamp((dot(Np,topL)+.35)/1.35,0.,1.),ndv=clamp(dot(Np,v),0.,1.);
   vec3 cloth=mix(sweater,vec3(.98,.94,.89),.22+.18*pleats);
   cloth=mix(cloth,vec3(1.,.99,.97),piping*.85);
   float pleatAO=1.-.16*(1.-pleats);
   float sheerRim=pow(1.-ndv,2.1);
   rgb=(cloth*vec3(.38,.35,.34)+cloth*(vec3(.96,.93,.90)*lit*.62+vec3(.38,.38,.40)*topLit*.28))*pleatAO;
   rgb+=vec3(1.,.97,.94)*sheerRim*.26+.008*grain;
  }else if(sleeveMode>2.5&&sleeveMode<3.5){
   // MODE 3: 2-LAYER CUFF — SUIT/JACKET OUTER + CRISP INNER CUFF (OR 2-LAYER RIBBED KNIT)
   float isSuit=step(0.82,dot(sweater2,vec3(0.333)))*(1.-step(0.28,dot(sweater,vec3(0.333))));
   float splitU=mix(.52,.78,isSuit);
   float inner=smoothstep(splitU-.025,splitU+.025,u);
   float ribFreq=mix(30.,54.,inner);
   float wale=sin(a*ribFreq)*.5+.5;
   float deepRib=mix(pow(wale,1.35),.92+.08*wale,isSuit);
   float course=sin(u*230.)*.5+.5;
   float fiber=vnoise(vec2(a*30.,u*160.))-.5;
   float layerStep=exp(-950.*pow(u-splitU,2.));
   float topStitch=exp(-2800.*pow(u-.84,2.))*.35;
   float h=deepRib*mix(.34,.28,inner)*(1.-isSuit*.75)+course*.06+fiber*.06-layerStep*.55-topStitch*.22;
   vec3 Np=perturbNormal(-P,n,h,mix(.46,.22,isSuit));
   float lit=clamp((dot(Np,sun)+.36)/1.36,0.,1.),topLit=clamp((dot(Np,topL)+.28)/1.28,0.,1.),ndv=clamp(dot(Np,v),0.,1.);
   vec3 baseC=mix(sweater,sweater2,inner);
   vec3 cloth=baseC*(mix(.84,.94,isSuit)+mix(.16,.06,isSuit)*deepRib+.04*course+.05*fiber);
   float layerShadow=1.-.34*exp(-180.*pow(u-(splitU+.035),2.))*inner;
   float knitAO=(1.-mix(.22,.05,isSuit)*(1.-deepRib))*(1.-.20*topStitch)*layerShadow;
   float hemAO=1.-.26*smoothstep(.86,.98,u);
   rgb=(cloth*vec3(.36,.35,.37)+cloth*(vec3(.96,.94,.92)*lit*.68+vec3(.36,.38,.42)*topLit*.30))*knitAO*hemAO;
   rgb+=mix(cloth,vec3(.96,.96,.98),.45)*pow(1.-ndv,2.5)*.16+.010*grain;
  }else if(sleeveMode>3.5){
   // MODE 4: CRISP CLEAN WHITE SOFT COTTON / FLEECE SLEEVE (Image 5!)
   float weave=vnoise(vec2(a*42.,u*190.))-.5;
   float fold=sin(u*18.+cos(a*3.)*1.2)*.24+sin(u*36.-a*2.)*.10;
   float cuffFold=exp(-1200.*pow(u-.73,2.))*.42;
   float h=weave*.08+fold*.22-cuffFold;
   vec3 Np=perturbNormal(-P,n,h,.34);
   float lit=clamp((dot(Np,sun)+.40)/1.40,0.,1.),topLit=clamp((dot(Np,topL)+.32)/1.32,0.,1.),ndv=clamp(dot(Np,v),0.,1.);
   vec3 cloth=sweater*(.94+.06*weave);
   float seamAO=(1.-.18*cuffFold)*(1.-.22*smoothstep(.82,.98,u));
   rgb=(cloth*vec3(.38,.39,.42)+cloth*(vec3(.97,.97,.98)*lit*.64+vec3(.36,.38,.42)*topLit*.28))*seamAO;
   rgb+=vec3(.96,.98,1.)*pow(1.-ndv,2.5)*.16+.008*grain;
  }else{
   // MODE 0: PLUSH MATTE DARK NAVY SWEATSHIRT + THICK RIBBED KNIT WRIST CUFF (@anhguotzan LIVE)
   float cuffZone=smoothstep(.68,.74,u);
   float ribFreq=mix(14.,42.,cuffZone);
   float wale=sin(a*ribFreq)*.5+.5;
   float deepRib=pow(wale,mix(1.,1.55,cuffZone));
   float course=sin(u*200.)*.5+.5;
   float fiber=vnoise(vec2(a*24.,u*130.))-.5;
   // Soft natural sweatshirt sleeve drape folds along forearm
   float fold=sin(u*14.+cos(a*2.5)*1.3)*.34+sin(u*27.-a*1.8)*.14;
   float cuffSeam=exp(-1200.*pow(u-.715,2.))*.65+exp(-2200.*pow(u-.92,2.))*.28;
   float h=deepRib*mix(.06,.48,cuffZone)+course*.05+fiber*.06+fold*(1.-cuffZone*.75)*.22-cuffSeam;
   vec3 Np=perturbNormal(-P,n,h,.42);
   float ndl=dot(Np,sun),ndt=dot(Np,topL);
   float lit=clamp((ndl+.38)/1.38,0.,1.);
   float topLit=clamp((ndt+.28)/1.28,0.,1.);
   float ndv=clamp(dot(Np,v),0.,1.);
   float fuzz=pow(1.-ndv,2.8);
   vec3 cloth=sweater*(.86+.14*deepRib*cuffZone+.04*course+.05*fiber);
   float knitAO=(1.-.34*(1.-deepRib)*cuffZone)*(1.-.32*cuffSeam);
   float hemAO=1.-.32*smoothstep(.88,.99,u);
   vec3 ambient=cloth*vec3(.34,.36,.44);
   vec3 direct=cloth*(vec3(.92,.90,.88)*lit*.66+vec3(.36,.42,.52)*topLit*.32);
   vec3 bounce=cloth*vec3(.18,.18,.22)*max(0.,dot(Np,normalize(vec3(.35,-.5,.7))));
   rgb=(ambient+direct+bounce)*knitAO*hemAO;
   rgb+=mix(cloth,vec3(.78,.84,.94),.34)*fuzz*(.11+.14*max(0.,dot(Np,edge)))+.009*grain;
  }
 }else{
  float lam=dot(n,sun),light=clamp((lam+.44)/1.44,0.,1.);
  float rim=pow(1.-abs(dot(n,v)),2.6);
  float fil=pow(max(0.,dot(n,normalize(sun+v))),32.);
  vec3 shadow=vec3(.34,.17,.13),sunny=vec3(.91,.71,.58);
  rgb=mix(shadow,sunny,pow(light,.72))+vec3(.045,.028,.022)*fil+rim*vec3(.18,.22,.24)*max(0.,dot(n,edge))+.01*grain;
  rgb*=shade;
 }
 rgb=rgb/(vec3(1.)+max(vec3(0.),rgb-.90)*.52);
 gl_FragColor=vec4(rgb,1.);
}`
// Catmull-Rom through anatomical guides, with a held frame on near-vertical tangents.
function cubic(a,b,c,d,x){return b+.5*x*((c-a)+x*(2*a-5*b+4*c-d+x*(3*(b-c)+d-a)))}
function segment(parent,ink,kind,side,nodes,bands=20,sub=4){
 const T=THREE,grid=new T.BufferGeometry(),L=(nodes-1)*sub+1,R=bands+1
 const pos=new T.BufferAttribute(new Float32Array(L*R*3),3),uv=new T.BufferAttribute(new Float32Array(L*R*2),2),idx=[]
 pos.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<L;i++)for(let j=0;j<R;j++){
  let k=i*R+j;uv.setXY(k,i/(L-1),j/bands)
  if(i&&j)idx.push(k-R-1,k-R,k,k-R-1,k,k-1)
 }
 grid.setAttribute('position',pos);grid.setAttribute('uv',uv);grid.setIndex(idx)
 const uniforms={...dress,kind:{value:kind},side:{value:side},brand:{value:ink},grip:{value:0},shade:{value:1}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader:skinVS,fragmentShader:skinFS,side:T.DoubleSide,extensions:{derivatives:true}})
 const mesh=new T.Mesh(grid,mat);mesh.frustumCulled=false;parent.add(mesh)
 const line=Array.from({length:L},()=>new Float32Array(5))
 const si=[],co=[]
 for(let j=0;j<R;j++){let a=(j/bands-.5)*2*PI;si.push(sin(a));co.push(cos(a))}
 const tPrev=new T.Vector3(),tCurr=new T.Vector3(),uX=new T.Vector3(),uY=new T.Vector3(),rotQ=new T.Quaternion()
 const fn=(pts,grip,shade=1,endFrame=null)=>{
  uniforms.grip.value=grip;uniforms.shade.value=shade
  for(let i=0;i<L;i++){
   let k=min(nodes-2,Math.floor(i/sub)),t=i/sub-k
   const a=pts[max(0,k-1)],b=pts[k],c=pts[k+1],d=pts[min(nodes-1,k+2)]
   for(let h=0;h<5;h++)line[i][h]=cubic(a[h],b[h],c[h],d[h],t)
  }
  if(endFrame){
   // Torsion-free parallel transport BACKWARD from the exact sculpted 3D wrist frame!
   for(let i=L-1;i>=0;i--){
    const c=line[i],b=line[max(0,i-1)],d=line[min(L-1,i+1)]
    tCurr.set(d[0]-b[0],d[1]-b[1],d[2]-b[2])
    if(tCurr.lengthSq()<1e-8)tCurr.set(0,0,1);else tCurr.normalize()
    if(i===L-1){
     uY.copy(endFrame.y);uY.addScaledVector(tCurr,-uY.dot(tCurr))
     if(uY.lengthSq()<1e-6)uY.copy(endFrame.x)
     uY.normalize();uX.crossVectors(uY,tCurr).normalize();uY.crossVectors(tCurr,uX).normalize()
    }else{
     rotQ.setFromUnitVectors(tPrev,tCurr)
     uX.applyQuaternion(rotQ);uY.applyQuaternion(rotQ)
     uY.addScaledVector(tCurr,-uY.dot(tCurr)).normalize()
     uX.crossVectors(uY,tCurr).normalize();uY.crossVectors(tCurr,uX).normalize()
    }
    tPrev.copy(tCurr)
    for(let j=0;j<R;j++){
     const a=si[j]*c[3],v=co[j]*c[4]
     pos.setXYZ(i*R+j,c[0]+a*uX.x+v*uY.x,c[1]+a*uX.y+v*uY.y,c[2]+a*uX.z+v*uY.z)
    }
   }
  }else{
   let bx=0,by=1
   for(let i=0;i<L;i++){
    const c=line[i],b=line[max(0,i-1)],d=line[min(L-1,i+1)]
    const x=d[0]-b[0],y=d[1]-b[1],z=d[2]-b[2],l=sqrt(x*x+y*y)||.0001,len=sqrt(x*x+y*y+z*z)||.0001
    if(l>.00001){let sign=(y*bx-x*by)<0&&i?-1:1;bx=sign*y/l;by=-sign*x/l}
    const tx=-x*z/(l*len),ty=-y*z/(l*len),tz=l/len
    for(let j=0;j<R;j++){
     let a=si[j]*c[3],v=co[j]*c[4]
     pos.setXYZ(i*R+j,c[0]+a*bx+v*tx,c[1]+a*by+v*ty,c[2]+v*tz)
    }
   }
  }
  pos.needsUpdate=true;grid.computeVertexNormals()
 }
 fn.mesh=mesh
 return fn
}

// Subdivide a connected control cage, including the thumb web, instead of 
// overlapping finger cylinders. Linear stencils can be built once per mesh.
function subdivision(faces,count){
 const links=new Map(),V=Array.from({length:count},()=>({f:[],e:[]}))
 const edge=(a,b)=>min(a,b)*1000000+max(a,b)
 for(let i=0;i<faces.length;i++){
  let face=faces[i]
  for(let k=0;k<face.length;k++){
   const a=face[k],b=face[(k+1)%face.length],key=edge(a,b)
   V[a].f.push(i)
   if(!links.has(key)){
    let item={a,b,f:[],id:count+faces.length+links.size}
    links.set(key,item);V[a].e.push(b);V[b].e.push(a)
   }
   links.get(key).f.push(i)
  }
 }
 const size=count+faces.length+links.size,quads=[],weights=Array.from({length:size},()=>new Map())
 function add(i,j,w){const q=weights[i];q.set(j,(q.get(j)||0)+w)}
 function faceAverage(ind,fi,w){const a=faces[fi];for(let j of a)add(ind,j,w/a.length)}
 for(let i=0;i<count;i++){
  const {f,e}=V[i],n=e.length
  if(!n){add(i,i,1);continue}
  const ends=e.filter(j=>links.get(edge(i,j)).f.length===1)
  if(ends.length){add(i,i,.75);for(let j of ends)add(i,j,.25/ends.length)}
  else{
   add(i,i,(n-2)/n)
   for(let j of e)add(i,j,1/(n*n))
   for(let j of f)faceAverage(i,j,1/(n*n))
  }
 }
 for(const {a,b,f,id} of links.values()){
  if(f.length===2){add(id,a,.25);add(id,b,.25);for(let i of f)faceAverage(id,i,.25)}
  else{add(id,a,.5);add(id,b,.5)}
 }
 faces.forEach((face,i)=>{
  const l=face.length
  faceAverage(count+i,i,1)
  for(let k=0;k<l;k++){
   const a=face[k],b=face[(k+1)%l],c=face[(k+l-1)%l]
   quads.push([a,links.get(edge(a,b)).id,count+i,links.get(edge(c,a)).id])
  }
 })
 let ids=[],coef=[],st=[0]
 for(const row of weights){for(let [k,v] of row){ids.push(k);coef.push(v)}st.push(ids.length)}
 const begin=new Uint32Array(st),indices=new Uint32Array(ids),scales=new Float32Array(coef)
 function run(source,target,dim){
  for(let i=0;i<size;i++){
   let x=0,y=0,z=0,w=0
   for(let k=begin[i];k<begin[i+1];k++){
    const v=indices[k]*dim,s=scales[k]
    x+=source[v]*s;y+=source[v+1]*s;z+=source[v+2]*s
    if(dim===4)w+=source[v+3]*s
   }
   const offset=i*dim;target[offset]=x;target[offset+1]=y;target[offset+2]=z
   if(dim===4)target[offset+3]=w
  }
 }
 return {faces:quads,size,run}
}
const handVS=`
 attribute vec4 detail;
 varying vec3 N,P;
 varying vec4 uvh;
 void main(){
  vec4 q=modelViewMatrix*vec4(position,1.);
  P=-q.xyz;N=normalMatrix*normal;uvh=detail;gl_Position=projectionMatrix*q;
 }`
const handFS=`
 varying vec3 N,P;
 varying vec4 uvh;
 uniform sampler2D brand,dorsumMap,fingerMap;
 uniform float side,grip,slim,polish,slender,skinTone,nailLen,sleeveMode;uniform vec3 lacquer;

 float hash21(vec2 p){
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
 }
 float vnoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  float a=hash21(i),b=hash21(i+vec2(1.,0.));
  float c=hash21(i+vec2(0.,1.)),d=hash21(i+vec2(1.,1.));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
 }
 vec3 perturbNormal(vec3 pEye,vec3 nrm,float h,float scale){
  vec3 dPosX=dFdx(pEye),dPosY=dFdy(pEye);
  vec3 r1=cross(dPosY,nrm),r2=cross(nrm,dPosX);
  float det=dot(dPosX,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)/max(abs(det),1e-5);
  float gl=length(g);
  if(gl>2.0)g*=2.0/gl;
  return normalize(mix(nrm,nrm-g*scale,step(1e-5,abs(det))));
 }
 float sq(vec2 p,vec2 r,float c){vec2 q=abs(p)-r+c;return length(max(q,0.))+min(max(q.x,q.y),0.)-c;}
 float aa(float d){float w=max(.0005,fwidth(d)*.7);return 1.-smoothstep(-w,w,d);}
 float ridgeLine(float x,float w){return exp(-pow(x/w,2.));}

 vec3 toneAdjust(vec3 col,float tone,float s){
  vec3 t0=mix(vec3(1.00,.97,.95),vec3(1.03,1.01,1.00),s);
  vec3 t1=vec3(1.03,1.00,.98);
  vec3 t2=vec3(1.05,1.02,1.02);
  vec3 t3=vec3(.99,.96,.91);
  vec3 m=mix(t0,t1,smoothstep(.5,1.,tone));
  m=mix(m,t2,smoothstep(1.5,2.,tone));
  m=mix(m,t3,smoothstep(2.5,3.,tone));
  return clamp(col*m,0.,1.);
 }

 void main(){
  vec3 n0=normalize(N),v=normalize(P);
  if(dot(n0,v)<0.)n0=-n0;

  // Anatomical coordinates locked to skin mesh (zero texture swimming)
  float a=uvh.x,b=uvh.y,c=uvh.z,kind=uvh.w;
  bool isFinger=kind>.82;
  bool isThumb=kind>1.55;
  float fingerMask=smoothstep(.65,.90,kind);
  float dorsumMask=(1.-smoothstep(.04,.30,kind))*smoothstep(.05,.62,c);
  float dorsalFace=smoothstep(-.05,.52,c);
  float palmFace=smoothstep(-.12,-.68,c);

  // --- 1. SAMPLE REAL NANO BANANA 3 PHOTOGRAPHIC MACRO SKIN & FINGER/NAIL MAPS ---
  // Clean interior crop of dorsum photo (wrist v=0.06 -> MCP knuckles v=0.88, no grey corners)
  vec2 dUV=vec2(clamp(.49+b*.39,.09,.89),clamp(.07+a*.81,.07,.88));
  vec3 dorsumPhoto=texture2D(dorsumMap,dUV).rgb;
  // Clean pure-skin pore swatch from bottom of finger photo for palm & lateral walls
  vec2 sideUV=vec2(clamp(.5+b*.24,.24,.76),clamp(.04+fract(a*2.2)*.18,.04,.22));
  vec3 pureSkinPhoto=texture2D(fingerMap,sideUV).rgb;

  // Dorsal finger photo map: cleanly maps real PIP/DIP knuckle folds + real Nano Banana 3 fingernail!
  float nScale=max(.85,nailLen);
  float vFin=clamp(a,0.,1.);
  // Gently shift nail band if nailLen > 1 (longer natural almond nails)
  if(vFin>.66)vFin=clamp(.66+(vFin-.66)/mix(1.,nScale,.55),.66,.98);
  if(isThumb)vFin=clamp(vFin*1.02-.01,0.,.98);
  vec2 fUV=vec2(clamp(.5+b*(isThumb?.285:.275),.20,.80),clamp(vFin,.02,.98));
  vec3 fingerPhoto=texture2D(fingerMap,fUV).rgb;

  // Smoothly blend dorsal finger photo onto top of finger, and pure skin photo around sides/underside
  float fingerDorsalW=smoothstep(.05,.48,c)*(1.-smoothstep(.68,.98,abs(b)));
  vec3 fingerAlbedo=mix(pureSkinPhoto,fingerPhoto,fingerDorsalW);
  // Smoothly blend dorsum macro photo onto back of hand, pure skin photo on palm
  vec3 palmAlbedo=mix(pureSkinPhoto,dorsumPhoto,smoothstep(-.05,.42,c));
  vec3 photoAlbedo=mix(palmAlbedo,fingerAlbedo,fingerMask);

  // --- 2. NAIL MASK (ALIGNED WITH NANO BANANA 3 PHOTOGRAPHED FINGERNAIL) ---
  float nailMask=0.;
  vec2 np=vec2(0.);
  if(isFinger&&c>.12&&kind>.90){
   float nCenter=(isThumb?.818:.822)+.014*(nScale-1.);
   np=vec2((a-nCenter)/((isThumb?.112:.106)*nScale),b/(isThumb?.68:.64));
   np.x+=.10*np.y*np.y;
   np.y*=1.08-.06*np.x;
   float d=sq(np,vec2(.98,.98),.68-.12*np.x);
   nailMask=aa(d)*smoothstep(.20,.56,c);
  }

  // --- 3. PHOTOGRAPHIC MICRO-BUMP HEIGHT FROM REAL NANO BANANA 3 PIXEL LUMINANCE ---
  float photoL=dot(photoAlbedo,vec3(.299,.587,.114));
  // Subtle geometric crease reinforcement for palmar flexion & cuticle depth
  float creaseAO=0.;
  float extraH=0.;
  if(isFinger){
   float pf=palmFace*(1.-smoothstep(.55,.95,abs(b)))*smoothstep(.85,.98,kind);
   float palmCrease=ridgeLine(a-.365+.015*b*b,.006)+ridgeLine(a-.635+.012*b*b,.0055)*.8;
   extraH-=palmCrease*.10*pf;
   creaseAO+=palmCrease*.14*pf;
  }
  // Perturb normal directly from real Nano Banana 3 photo luminance -> authentic pores, creases & nail striations!
  float bumpH=photoL*1.05+extraH;
  vec3 Np=perturbNormal(-P,n0,bumpH,mix(.34,.15,nailMask));
  float ndv=clamp(dot(Np,v),0.,1.);

  // --- 4. WARM LIVING STUDIO LIGHTING + SUBSURFACE SCATTERING (ZERO GREY RUBBER!) ---
  vec3 sun=normalize(vec3(-.34,.84,.72));
  vec3 topL=normalize(vec3(.12,.92,.36));
  vec3 fillL=normalize(vec3(.38,-.52,.74));
  vec3 rimL=normalize(vec3(.78,.62,-.52));

  float nds=dot(Np,sun);
  float ndt=dot(Np,topL);
  float ndf=max(0.,dot(Np,fillL));
  float ndr=max(0.,dot(Np,rimL));

  // Pre-integrated RGB subsurface wrap (living warm crimson-peach blood scatter in shadows)
  vec3 wrapSkin=vec3(.52,.34,.23);
  vec3 diffKey=clamp((vec3(nds)+wrapSkin)/(vec3(1.)+wrapSkin),0.,1.);
  vec3 diffTop=clamp((vec3(ndt)+vec3(.38,.30,.24))/vec3(1.38,1.30,1.24),0.,1.);
  float termBand=exp(-8.5*pow(nds+.06,2.));
  vec3 sssTerm=vec3(.105,.026,.012)*termBand;
  float fresnelEdge=pow(1.-ndv,2.4);
  vec3 sssBack=vec3(.078,.024,.012)*fresnelEdge*(.45+.55*fingerMask)*(.55+.45*ndr);

  // Base photographic albedo with subtle tone preset & delicate capillary warmth at fingertips
  vec3 baseSkin=toneAdjust(photoAlbedo,skinTone,slim);
  float tipFlush=fingerMask*smoothstep(.72,.98,a)*(1.-nailMask);
  baseSkin=mix(baseSkin,baseSkin*vec3(1.03,.92,.91),tipFlush*.35);

  // Soft warm cavity AO (zero cuff shadow when bare forearm!)
  float isBare=step(.5,sleeveMode)*step(sleeveMode,1.5);
  float webAO=.090*smoothstep(.10,.52,kind)*(1.-smoothstep(.52,.94,kind));
  float gripAO=.105*grip*(1.-smoothstep(-.55,.65,c));
  float wristAO=.14*(1.-smoothstep(0.,.15,a))*(1.-fingerMask)*(1.-isBare);
  float totalAO=clamp(1.-creaseAO-webAO-gripAO-wristAO,.62,1.);

  vec3 amb=baseSkin*vec3(.34,.29,.27);
  vec3 skinLit=amb
   +baseSkin*(vec3(1.01,.96,.91)*diffKey*.68+vec3(.35,.36,.39)*diffTop*.26)
   +baseSkin*vec3(.22,.16,.14)*ndf
   +baseSkin*sssTerm+sssBack;
  skinLit*=mix(vec3(.82,.64,.58),vec3(1.),totalAO);

  // Natural dual-lobe skin specular (fine micro-bumped sebum sheen)
  vec3 Hkey=normalize(sun+v),Htop=normalize(topL+v),Hrim=normalize(rimL+v);
  float Fskin=.028+.30*pow(1.-ndv,4.2);
  float specOil=pow(max(0.,dot(Np,Hkey)),64.)*.16+pow(max(0.,dot(Np,Htop)),34.)*.09;
  float specBroad=pow(max(0.,dot(Np,Hkey)),14.)*.045;
  vec3 skinSpec=vec3(1.,.96,.92)*(specOil+specBroad)*(.55+1.25*Fskin);
  vec3 rimSpec=vec3(.30,.36,.42)*pow(1.-ndv,3.2)*ndr*.22;
  vec3 rgb=skinLit+skinSpec+rimSpec;

  // --- 5. FINGERNAIL CLEARCOAT & OPTIONAL SALON GEL POLISH OVER NANO BANANA 3 NAIL ---
  if(nailMask>.001){
   vec3 nailBase=baseSkin;
   if(polish>.01){
    float gelEdge=smoothstep(-.88,-.70,np.x);
    float gelDepth=.86+.14*(1.-np.y*np.y);
    nailBase=mix(nailBase,lacquer*gelDepth,clamp(polish,0.,1.)*gelEdge);
   }
   vec3 nDiff=clamp((vec3(nds)+vec3(.30,.24,.21))/vec3(1.30,1.24,1.21),0.,1.);
   vec3 nTop=clamp((vec3(ndt)+vec3(.26,.24,.22))/vec3(1.26,1.24,1.22),0.,1.);
   vec3 nailRgb=nailBase*(vec3(.34,.30,.29)+vec3(1.0,.96,.92)*nDiff*.66+vec3(.35,.37,.40)*nTop*.25+vec3(.18,.14,.14)*ndf);
   float Fnail=.048+.52*pow(1.-ndv,4.2);
   float gloss=mix(.65,1.18,clamp(polish,0.,1.));
   float nSpec1=pow(max(0.,dot(Np,Hkey)),mix(120.,185.,polish))*.58;
   float nSpec2=pow(max(0.,dot(Np,Htop)),mix(60.,98.,polish))*.28;
   float nSpec3=pow(max(0.,dot(Np,Hrim)),48.)*.16*ndr;
   nailRgb+=vec3(1.,.98,.96)*(nSpec1+nSpec2+nSpec3)*gloss*(.65+1.15*Fnail);
   rgb=mix(rgb,nailRgb,nailMask*.95);
  }

  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  rgb+=.004*grain;
  rgb=rgb/(vec3(1.)+max(vec3(0.),rgb-.90)*.52);
  gl_FragColor=vec4(rgb,1.);
 }`
const round8=[[-.79,-.74],[-1.05,-.04],[-.75,.79],[0,1.03],[.75,.79],[1.05,-.04],[.79,-.74],[0,-1.05]]
function hand(parent,ink,side){
 const T=THREE,group=new T.Group();group.scale.x=side;parent.add(group)
 const sleeve=segment(group,ink,3,side,9,26,3)
 const faces=[],D=[]
 function vertex(...a){const id=D.length/4;D.push(...a);return id}
 function connect(a,b,skip){for(let i=0;i<a.length;i++){if(skip&&skip(i))continue;let j=(i+1)%a.length;faces.push([a[i],a[j],b[j],b[i]])}}
 const palmR=[]
 const palmRad=[]
 // Across the dorsal surface, pinkie edge, palm and index edge.
 for(let i=0;i<9;i++)palmRad.push([(i-4)/4,i===0||i===8?.64:1])
 palmRad.push([1.024,0])
 for(let i=8;i>=0;i--)palmRad.push([(i-4)/4,i===0||i===8?-.64:-1])
 palmRad.push([-1.024,0])
 for(let r=0;r<7;r++){
  let loop=palmRad.map(([b,d])=>vertex(r/6,b,d,0))
  if(r)connect(palmR[r-1],loop,(i)=>(r===3||r===4)&&(i===18||i===19))
  palmR.push(loop)
 }
 const last=palmR[6],base=[last[19],0,0,0,last[9]]
 for(let i=1;i<=3;i++)base[i]=vertex(1,i/2-1,0,0)
 const digits=[]
 for(let k=0;k<=4;k++){
  const a=k*2
  let loop=k===4?[palmR[2][18],palmR[2][19],palmR[2][0],palmR[3][0],palmR[4][0],palmR[4][19],palmR[4][18],palmR[3][18]]:
   [last[18-a],base[k],last[a],last[a+1],last[a+2],base[k+1],last[16-a],last[17-a]]
  const rings=[]
  for(let u of [.16,.268,.391,.48,.591,.64,.714,.825,.907,.953,.986]){
   const next=round8.map(([x,y])=>vertex(u,x,y,k===4?2:1))
   // The thumb joins along the opposite edge of the control cage.
   connect(loop,next)
   rings.push(next);loop=next
  }
  faces.push(loop)
  digits.push(rings)
 }
 const level1=subdivision(faces,D.length/4),level2=subdivision(level1.faces,level1.size)
 const pos=new Float32Array(3*D.length/4),buf=new Float32Array(3*level1.size),detail=new Float32Array(4*level2.size)
 const tmpD=new Float32Array(level1.size*4)
 level1.run(D,tmpD,4);level2.run(tmpD,detail,4)
 const grid=new T.BufferGeometry(),index=[]
 for(let [a,b,c,d] of level2.faces)index.push(a,b,c,a,c,d)
 const positions=new T.BufferAttribute(new Float32Array(level2.size*3),3)
 positions.setUsage(T.DynamicDrawUsage)
 grid.setAttribute('position',positions);grid.setAttribute('detail',new T.BufferAttribute(detail,4));grid.setIndex(index)
 const uniforms={...dress,brand:{value:ink},grip:{value:0},side:{value:side}}
 const geo=new T.Mesh(grid,new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:handVS,fragmentShader:handFS,extensions:{derivatives:true}}))
 geo.frustumCulled=false;group.add(geo)
 const realHand=typeof RealHand!=='undefined'?RealHand.create(group,side,uniforms):null

 // --- 3D JEWELRY & WRIST ACCESSORIES (RINGS, WATCH, BEAD BRACELET, SILICONE BAND) ---
 const accGroup=new T.Group();group.add(accGroup)
 const matSilver=new T.MeshStandardMaterial({color:0xedf2f8,metalness:.92,roughness:.14,side:T.DoubleSide})
 const matGold=new T.MeshStandardMaterial({color:0xf4c85a,metalness:.94,roughness:.16,side:T.DoubleSide})
 const matRoseGold=new T.MeshStandardMaterial({color:0xe8b59c,metalness:.90,roughness:.18,side:T.DoubleSide})
 const matObsidian=new T.MeshStandardMaterial({color:0x13161e,metalness:.45,roughness:.14,side:T.DoubleSide})
 const matDiamond=new T.MeshStandardMaterial({color:0xffffff,emissive:0xcde4ff,emissiveIntensity:.38,metalness:.25,roughness:.05,side:T.DoubleSide})
 const matRuby=new T.MeshStandardMaterial({color:0xf46086,emissive:0xd92858,emissiveIntensity:.32,metalness:.2,roughness:.08,side:T.DoubleSide})
 const matLeather=new T.MeshStandardMaterial({color:0x17191f,metalness:.08,roughness:.58,side:T.DoubleSide})
 const matSilicone=new T.MeshStandardMaterial({color:0x15171d,metalness:.04,roughness:.52,side:T.DoubleSide})
 const matBlueBead=new T.MeshStandardMaterial({color:0x1d46c4,metalness:.14,roughness:.20,side:T.DoubleSide})
 const matRedBead=new T.MeshStandardMaterial({color:0xcf2525,metalness:.12,roughness:.22,side:T.DoubleSide})

 // Crisp white dress watch dial texture (Image 1)
 const dialTex=(()=>{
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')
  const bg=g.createRadialGradient(128,118,16,128,128,124)
  bg.addColorStop(0,'#fffdf8');bg.addColorStop(.86,'#f2eee4');bg.addColorStop(1,'#d8d2c6')
  g.fillStyle=bg;g.beginPath();g.arc(128,128,124,0,PI*2);g.fill()
  g.strokeStyle='#9ea5b0';g.lineWidth=4;g.stroke()
  g.save();g.translate(128,128)
  for(let i=0;i<12;i++){
   const ang=i*PI/6;g.save();g.rotate(ang)
   g.fillStyle=i%3===0?'#5a6270':'#8b929e'
   g.fillRect(i%3===0?-2.5:-1.5,-108,i%3===0?5:3,i%3===0?18:11)
   g.restore()
  }
  // Small seconds sub-dial at 6 o'clock
  g.strokeStyle='#b8bcc4';g.lineWidth=1.5;g.beginPath();g.arc(0,42,24,0,PI*2);g.stroke()
  // Tiny emblem at 12
  g.fillStyle='#6c7482';g.beginPath();g.moveTo(-10,-72);g.lineTo(10,-72);g.lineTo(0,-62);g.closePath();g.fill()
  // Silver hour & minute hands
  g.strokeStyle='#4e5664';g.lineCap='round'
  g.lineWidth=5;g.beginPath();g.moveTo(0,8);g.lineTo(-34,-36);g.stroke()
  g.lineWidth=3.5;g.beginPath();g.moveTo(0,12);g.lineTo(54,-46);g.stroke()
  g.fillStyle='#5c6472';g.beginPath();g.arc(0,0,6,0,PI*2);g.fill()
  g.restore()
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx
 })()
 const matDial=new T.MeshStandardMaterial({map:dialTex,roughness:.18,metalness:.06,side:T.DoubleSide})

 // Ring builder helpers (unit radius in XY, finger axis along Z, dorsal top at +Y)
 function makeRingMesh(kind){
  const g=new T.Group();g.visible=false;accGroup.add(g)
  const addM=(geo,mat,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{
   const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.frustumCulled=false;g.add(m);return m
  }
  if(kind==='diamond'){
   addM(new T.TorusGeometry(1.03,.105,12,28),matSilver,0,0,-.06,1,1,.9)
   addM(new T.TorusGeometry(1.03,.085,10,28),matSilver,0,0,.07,1,1,.85)
   addM(new T.CylinderGeometry(.24,.15,.22,8),matSilver,0,1.12,0)
   addM(new T.OctahedronGeometry(.34,1),matDiamond,0,1.26,0,1.08,.78,1.08)
  }else if(kind==='rosegold_dbl'){
   addM(new T.TorusGeometry(1.03,.095,12,28),matRoseGold,0,0,-.18)
   addM(new T.TorusGeometry(1.03,.082,12,28),matRoseGold,0,0,.16)
   for(let j=-3;j<=3;j++){
    const ang=PI*.5+j*.22
    addM(new T.OctahedronGeometry(.095,0),matDiamond,cos(ang)*1.10,sin(ang)*1.10,-.18)
    addM(new T.OctahedronGeometry(.075,0),matDiamond,cos(ang)*1.09,sin(ang)*1.09,.16)
   }
  }else if(kind==='rosegold_band'){
   addM(new T.TorusGeometry(1.03,.13,12,28),matRoseGold,0,0,0,1,1,1.35)
   for(let j=-2;j<=2;j++){
    const ang=PI*.5+j*.20
    addM(new T.OctahedronGeometry(.08,0),matDiamond,cos(ang)*1.12,sin(ang)*1.12,0)
   }
  }else if(kind==='daisy'){
   addM(new T.TorusGeometry(1.03,.082,12,28),matSilver)
   addM(new T.OctahedronGeometry(.15,1),matDiamond,0,1.17,0)
   for(let j=0;j<6;j++){
    const ang=j*PI/3
    addM(new T.OctahedronGeometry(.11,0),matDiamond,cos(ang)*.18,1.15,sin(ang)*.18)
   }
  }else if(kind==='silver_thin'){
   addM(new T.TorusGeometry(1.03,.085,12,28),matSilver)
  }else if(kind==='ruby'){
   addM(new T.TorusGeometry(1.03,.076,12,28),matSilver)
   addM(new T.OctahedronGeometry(.17,1),matRuby,0,1.16,0,1.0,.75,1.0)
   addM(new T.OctahedronGeometry(.07,0),matDiamond,-.20,1.13,0)
   addM(new T.OctahedronGeometry(.07,0),matDiamond,.20,1.13,0)
  }else if(kind==='obsidian'){
   addM(new T.TorusGeometry(1.04,.13,12,28),matSilver,0,0,0,1,1,1.35)
   addM(new T.BoxGeometry(.42,.22,.48),matObsidian,0,1.16,0)
  }else if(kind==='gold_band'){
   addM(new T.TorusGeometry(1.04,.12,12,28),matGold,0,0,0,1,1,1.25)
  }
  return g
 }
 const ringMeshes={
  diamond:makeRingMesh('diamond'),
  rgDouble:makeRingMesh('rosegold_dbl'),
  rgBand:makeRingMesh('rosegold_band'),
  daisy:makeRingMesh('daisy'),
  thumbSilver:makeRingMesh('silver_thin'),
  midSilver:makeRingMesh('silver_thin'),
  ruby:makeRingMesh('ruby'),
  obsidian:makeRingMesh('obsidian'),
  goldBand:makeRingMesh('gold_band')
 }

 // Wrist accessories: Watch (1=Silver+Beads+Band, 2=Gold Luxury Watch, 3=Silver Chain Bracelet, 4=Sport Band)
 const watchSet=new T.Group();watchSet.visible=false;accGroup.add(watchSet)
 const watchUnit=new T.Group();watchSet.add(watchUnit)
 const goldWatchUnit=new T.Group();watchSet.add(goldWatchUnit)
 const chainUnit=new T.Group();watchSet.add(chainUnit)
 const beadUnit=new T.Group();watchSet.add(beadUnit)
 const bandUnit=new T.Group();watchSet.add(bandUnit)
 {
  // Dress watch: sleek slim black leather strap + slender silver bezel + crisp white dial + crown
  const strap=new T.Mesh(new T.TorusGeometry(1.02,.10,10,30),matLeather)
  strap.scale.set(1,1,2.2);strap.frustumCulled=false;watchUnit.add(strap)
  const wCase=new T.Mesh(new T.CylinderGeometry(.74,.78,.20,32),matSilver)
  wCase.position.set(0,1.02,0);wCase.frustumCulled=false;watchUnit.add(wCase)
  const bezel=new T.Mesh(new T.TorusGeometry(.73,.05,10,32),matSilver)
  bezel.rotation.x=PI*.5;bezel.position.set(0,1.12,0);bezel.frustumCulled=false;watchUnit.add(bezel)
  const dial=new T.Mesh(new T.CircleGeometry(.69,32),matDial)
  dial.rotation.x=-PI*.5;dial.position.set(0,1.135,0);dial.scale.x=side;dial.frustumCulled=false;watchUnit.add(dial)
  const crown=new T.Mesh(new T.CylinderGeometry(.07,.07,.12,12),matSilver)
  crown.rotation.x=PI*.5;crown.position.set(0,1.02,.78);crown.frustumCulled=false;watchUnit.add(crown)

  // Luxury Gold Watch (watch === 2): dark matte dial + gleaming gold case/bezel + dark leather strap
  const gStrap=new T.Mesh(new T.TorusGeometry(1.02,.10,10,30),matLeather)
  gStrap.scale.set(1,1,2.3);gStrap.frustumCulled=false;goldWatchUnit.add(gStrap)
  const gCase=new T.Mesh(new T.CylinderGeometry(.76,.80,.22,32),matGold)
  gCase.position.set(0,1.02,0);gCase.frustumCulled=false;goldWatchUnit.add(gCase)
  const gBezel=new T.Mesh(new T.TorusGeometry(.75,.055,10,32),matGold)
  gBezel.rotation.x=PI*.5;gBezel.position.set(0,1.13,0);gBezel.frustumCulled=false;goldWatchUnit.add(gBezel)
  const gDialTex=(()=>{
   const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')
   g.fillStyle='#141722';g.beginPath();g.arc(128,128,124,0,PI*2);g.fill()
   g.strokeStyle='#f2c65a';g.lineWidth=6;g.stroke()
   g.save();g.translate(128,128)
   for(let i=0;i<12;i++){g.save();g.rotate(i*PI/6);g.fillStyle='#f4cc66';g.fillRect(i%3===0?-3:-1.5,-106,i%3===0?6:3,i%3===0?20:11);g.restore()}
   g.strokeStyle='#f7d87c';g.lineCap='round'
   g.lineWidth=5;g.beginPath();g.moveTo(0,8);g.lineTo(-32,-42);g.stroke()
   g.lineWidth=3.5;g.beginPath();g.moveTo(0,12);g.lineTo(54,-38);g.stroke()
   g.restore()
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx
  })()
  const gDial=new T.Mesh(new T.CircleGeometry(.70,32),new T.MeshStandardMaterial({map:gDialTex,roughness:.18,metalness:.25,side:T.DoubleSide}))
  gDial.rotation.x=-PI*.5;gDial.position.set(0,1.145,0);gDial.scale.x=side;gDial.frustumCulled=false;goldWatchUnit.add(gDial)
  const gCrown=new T.Mesh(new T.CylinderGeometry(.075,.075,.14,12),matGold)
  gCrown.rotation.x=PI*.5;gCrown.position.set(0,1.02,.80);gCrown.frustumCulled=false;goldWatchUnit.add(gCrown)

  // Silver Cuban Link Chain Bracelet (watch === 3)
  const linkGeo=new T.TorusGeometry(.16,.055,8,16)
  for(let i=0;i<16;i++){
   const ang=(i/16)*PI*2
   const lk=new T.Mesh(linkGeo,matSilver)
   lk.position.set(cos(ang)*1.04,sin(ang)*1.04,0)
   lk.rotation.z=ang+PI*.5;lk.rotation.x=(i%2?.45:-.45)
   lk.scale.set(1.25,.85,1.0);lk.frustumCulled=false;chainUnit.add(lk)
  }

  // Cobalt-blue lapis bead bracelet with crimson-red top accent bead + silver spacers
  const numBeads=18
  const beadGeo=new T.SphereGeometry(.135,12,10)
  for(let i=0;i<numBeads;i++){
   const ang=PI*.5+(i/numBeads)*PI*2
   const isRed=(i===0)
   const bead=new T.Mesh(beadGeo,isRed?matRedBead:matBlueBead)
   bead.position.set(cos(ang)*1.05,sin(ang)*1.05,0)
   if(isRed)bead.scale.setScalar(1.14)
   bead.frustumCulled=false;beadUnit.add(bead)
  }
  for(const s of [-1,1]){
   const ang=PI*.5+s*(PI/numBeads)
   const sp=new T.Mesh(new T.TorusGeometry(.09,.035,8,14),matSilver)
   sp.position.set(cos(ang)*1.05,sin(ang)*1.05,0);sp.rotation.z=ang
   sp.frustumCulled=false;beadUnit.add(sp)
  }

  // Matte black sporty silicone wristband ("Boarding Race" white print on dorsal top)
  const bandTex=(()=>{
   const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d')
   g.fillStyle='#15171d';g.fillRect(0,0,512,64)
   g.fillStyle='#f1f4f9';g.font='900 32px "Segoe UI",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle'
   g.fillText('Boarding Race',256,34)
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx
  })()
  const matBand=new T.MeshStandardMaterial({map:bandTex,roughness:.58,metalness:.04,side:T.DoubleSide})
  const bRing=new T.Mesh(new T.CylinderGeometry(1.03,1.03,.38,32,1,true),matBand)
  bRing.rotation.x=PI*.5;bRing.rotation.y=PI*.5;bRing.scale.x=side;bRing.frustumCulled=false;bandUnit.add(bRing)
  const bCore=new T.Mesh(new T.TorusGeometry(1.01,.09,10,30),matSilicone)
  bCore.scale.set(1,1,1.9);bCore.frustumCulled=false;bandUnit.add(bCore)
 }

 const accM=new T.Matrix4(),accA=new T.Vector3(),accB=new T.Vector3(),accC=new T.Vector3(),accX=new T.Vector3(),accY=new T.Vector3(),accZ=new T.Vector3()
 function placeRingOnFinger(mesh,k,ringIdx=0,blendT=.36){
  const l0=digits[k][ringIdx],l1=digits[k][min(10,ringIdx+1)]
  accA.set(0,0,0);accB.set(0,0,0)
  for(const id of l0){accA.x+=pos[id*3];accA.y+=pos[id*3+1];accA.z+=pos[id*3+2]}
  for(const id of l1){accB.x+=pos[id*3];accB.y+=pos[id*3+1];accB.z+=pos[id*3+2]}
  accA.multiplyScalar(1/l0.length);accB.multiplyScalar(1/l1.length)
  mesh.position.copy(accA).lerp(accB,blendT)
  accZ.copy(accB).sub(accA).normalize()
  // Dorsal top is round8 index 3, palmar bottom is index 7; lateral are 5 and 1
  const v3a=l0[3]*3,v7a=l0[7]*3,v5a=l0[5]*3,v1a=l0[1]*3
  const v3b=l1[3]*3,v7b=l1[7]*3,v5b=l1[5]*3,v1b=l1[1]*3
  accY.set(mix(pos[v3a]-pos[v7a],pos[v3b]-pos[v7b],blendT),mix(pos[v3a+1]-pos[v7a+1],pos[v3b+1]-pos[v7b+1],blendT),mix(pos[v3a+2]-pos[v7a+2],pos[v3b+2]-pos[v7b+2],blendT))
  const ry=accY.length()*.455
  accY.addScaledVector(accZ,-accY.dot(accZ)).normalize()
  accC.set(mix(pos[v5a]-pos[v1a],pos[v5b]-pos[v1b],blendT),mix(pos[v5a+1]-pos[v1a+1],pos[v5b+1]-pos[v1b+1],blendT),mix(pos[v5a+2]-pos[v1a+2],pos[v5b+2]-pos[v1b+2],blendT))
  const rx=accC.length()*.455
  accX.crossVectors(accY,accZ).normalize()
  accY.crossVectors(accZ,accX).normalize()
  mesh.quaternion.setFromRotationMatrix(accM.makeBasis(accX,accY,accZ))
  mesh.scale.set(rx,ry,(rx+ry)*.5)
  mesh.visible=true
 }
 function updateAccessories(sleevePts,wfNow){
  for(const k in ringMeshes)ringMeshes[k].visible=false
  const rg=dressAcc.rings
  const putR=(mesh,k,segIdx,t,oldIdx,oldT)=>{
   if(realHand&&realHand.isReady())realHand.placeRing(mesh,k,segIdx,t)
   else placeRingOnFinger(mesh,k,oldIdx,oldT)
  }
  if(rg==='diamond_mid'){
   if(side<0)putR(ringMeshes.diamond,1,0,.44,0,.38)
  }else if(rg==='rosegold_dbl'){
   if(side<0){putR(ringMeshes.rgDouble,0,0,.42,0,.35);putR(ringMeshes.rgBand,2,0,.44,0,.35)}
   else putR(ringMeshes.rgBand,2,0,.44,0,.35)
  }else if(rg==='daisy_thumb'){
   if(side<0){putR(ringMeshes.daisy,0,0,.44,0,.38);putR(ringMeshes.thumbSilver,4,1,.46,1,.45)}
   else putR(ringMeshes.thumbSilver,4,1,.46,1,.45)
  }else if(rg==='silver_mid'){
   putR(ringMeshes.midSilver,1,0,.44,0,.38)
  }else if(rg==='ruby_mid'){
   if(side<0)putR(ringMeshes.ruby,1,0,.44,0,.38)
   else putR(ringMeshes.midSilver,1,0,.44,0,.38)
  }else if(rg==='obsidian_idx'){
   if(side<0)putR(ringMeshes.obsidian,0,0,.42,0,.36)
   else putR(ringMeshes.obsidian,2,0,.44,0,.38)
  }else if(rg==='gold_ring'){
   putR(ringMeshes.goldBand,2,0,.44,0,.38)
  }

  // Wrist accessories: 1=Silver Watch+Beads+Band, 2=Gold Watch, 3=Silver Chain, 4=Sport Band
  const wm=dressAcc.watch|0
  if(wm>0&&(side<0||wm===4)){
   watchSet.visible=true
   watchUnit.visible=(wm===1)
   beadUnit.visible=(wm===1)
   goldWatchUnit.visible=(wm===2)
   chainUnit.visible=(wm===3)
   bandUnit.visible=(wm===1||wm===4)
   if(wfNow){
    accZ.copy(wfNow.z).negate().normalize() // +Z = distal (toward hand)
    accY.copy(wfNow.y).normalize()          // +Y = dorsal (watch dial faces upward!)
    accX.crossVectors(accY,accZ).normalize()
    accY.crossVectors(accZ,accX).normalize()
    const wq=new T.Quaternion().setFromRotationMatrix(accM.makeBasis(accX,accY,accZ))
    const placeOnWrist=(obj,distBack,rMul)=>{
     obj.position.copy(wfNow.pos).addScaledVector(wfNow.z,distBack)
     obj.quaternion.copy(wq)
     const rx=wfNow.rx*rMul,ry=wfNow.ry*rMul
     obj.scale.set(rx,ry,(rx+ry)*.5)
    }
    placeOnWrist(bandUnit,      .22, .96)
    placeOnWrist(beadUnit,      .54, .98)
    placeOnWrist(watchUnit,     .90, 1.00)
    placeOnWrist(goldWatchUnit, .52, 1.02)
    placeOnWrist(chainUnit,     .34, 1.01)
   }else{
    const s5=sleevePts[5],s6=sleevePts[6],s7=sleevePts[7],s8=sleevePts[8]
    accA.set(s5[0],s5[1],s5[2]);accB.set(s7[0],s7[1],s7[2])
    accZ.copy(accB).sub(accA).normalize()
    const d4=palmR[0][4]*3,d14=palmR[0][14]*3
    accY.set(pos[d4]-pos[d14],pos[d4+1]-pos[d14+1],pos[d4+2]-pos[d14+2])
    accY.addScaledVector(accZ,-accY.dot(accZ)).normalize()
    accX.crossVectors(accY,accZ).normalize()
    accY.crossVectors(accZ,accX).normalize()
    const wq=new T.Quaternion().setFromRotationMatrix(accM.makeBasis(accX,accY,accZ))
    const placeW=(obj,ptA,ptB,t)=>{
     obj.position.set(mix(ptA[0],ptB[0],t),mix(ptA[1],ptB[1],t),mix(ptA[2],ptB[2],t))
     obj.quaternion.copy(wq)
     const rx=mix(ptA[3],ptB[3],t),ry=mix(ptA[4],ptB[4],t)
     obj.scale.set(rx,ry,(rx+ry)*.5)
    }
    placeW(watchUnit,s6,s7,.10)
    placeW(goldWatchUnit,s6,s7,.45)
    placeW(chainUnit,s7,s8,.35)
    placeW(beadUnit,s7,s8,.06)
    placeW(bandUnit,s7,s8,.58)
   }
  }else{
   watchSet.visible=false
  }
 }
 
 const pad=[
  [3.16,-4.38,.125,.49,.36],[2.94,-4.04,.133,.545,.346],
  [2.72,-3.71,.151,.622,.342],[2.53,-3.345,.159,.709,.334],
  [2.35,-2.95,.154,.782,.301],[2.19,-2.54,.141,.825,.275],
  [2.055,-2.21,.122,.808,.214]]
 const relaxSleeve=[[5.8,-7,.1,.65,.49],[4.78,-5.79,.12,.69,.55],[4.09,-5.12,.168,.71,.57],[3.68,-4.89,.218,.69,.56],[3.1,-4.22,.26,.659,.54],[2.98,-4.13,.26,.61,.516],[2.85,-3.96,.24,.599,.51],[2.731,-3.78,.219,.644,.51],[2.642,-3.69,.23,.425,.315]]

 const src=new T.Matrix4(),dst=new T.Matrix4(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),q1=new T.Quaternion(),q2=new T.Quaternion()
 function axes(a,b,c,d,e,f,matrix,quat){
  v1.set(a,b,c).normalize();v2.set(d,e,f);v3.crossVectors(v1,v2).normalize();v2.crossVectors(v3,v1).normalize()
  matrix.makeBasis(v1,v2,v3);quat.setFromRotationMatrix(matrix)
 }
 function frame(a,b,q){
  axes(...a,src,q1);axes(...b,dst,q2)
  q1.slerp(q2,q);src.makeRotationFromQuaternion(q1);return src.elements
 }
 function ring(loop,cen,m,br,dr,shape,flat=0){
  for(let i=0;i<loop.length;i++){
   const p=loop[i]*3,[dx,dz]=shape[i],x=dx*br,z=dz*dr*(dz>0?1-flat:1)
   pos[p]=cen[0]+x*m[0]+z*m[4];pos[p+1]=cen[1]+x*m[1]+z*m[5];pos[p+2]=cen[2]+x*m[2]+z*m[6]
  }
 }
 function blend(a,b,q){return a.map((x,k)=>mix(x,b[k],q))}
 const U=[.16,.268,.391,.48,.591,.64,.714,.825,.907,.953,.986]
 function guide(curve,s){
  const x=unit(s)*(curve.length-1),k=min(curve.length-2,Math.floor(x)),v=x-k
  return curve[k].map((a,j)=>cubic(curve[max(0,k-1)][j],a,curve[k+1][j],curve[min(curve.length-1,k+2)][j],v))
 }
// The wrist is oval and flattens into four knuckles. Smooth across the
 // thumb socket on the same connected mesh, before local twist is applied.
 const contour=palmR.map((_,r)=>palmRad.map(([b,d],j)=>{
  const a=PI*.1*(j+1),f=ease(1,6,r)
  return [mix(-cos(a),b,f),mix(sin(a),d,f)]
 }))
 const near=Array.from({length:pos.length/3},()=>new Set())
 for(const face of faces)for(let i=0;i<face.length;i++){
  let a=face[i],b=face[(i+1)%face.length]
  near[a].add(b);near[b].add(a)
 }
 const kernel=[]
 function bind(i,weight){if(!near[i].size)return;kernel.push([i*3,weight,Array.from(near[i],n=>3*n)])}
 for(let r=1;r<7;r++)palmR[r].forEach((v,j)=>bind(v,(j<=3||j>=16?[0,.35,.68,.76,.71,.62,.45]:[0,.19,.26,.22,.25,.23,.215])[r]))
 for(let k=0;k<5;k++)for(let i=0;i<3;i++)digits[k][i].forEach(v=>bind(v,(k===4?[.66,.26,.071]:[.39,.147,.049])[i]))
 const scratch=new Float32Array(pos.length)
 function soften(q){
  for(let pass=0;pass<4;pass++){
   scratch.set(pos)
   for(const [i,w,n] of kernel)for(let d=0;d<3;d++){
    let sum=0
    for(let a of n)sum+=scratch[a+d]
    pos[i+d]+=w*(.57+.43*q)*(sum/n.length-scratch[i+d])
   }
  }
 }
return function pose({t,q,large,swing,step,n,progress,ready,action,a,spin,drive,release,start,pivot,pv,during,recover,pivotPhase,transfer}){
  // Arc clear of the corner, the nearer hand settling a little earlier.
  const carry=transfer.carry,lead=transfer.dir
  q=unit(q+side*(carry?-.038*lead:.042)*sin(PI*q))
  const part=(carry?transfer.spread*(1+side*lead*.067):0)+1.241*(1-ease(.03,.77,q))
  group.position.set(side*part,-part*.09,part*.137)
  const approach=(.435+.601*ease(.295,.66,q))*sin(q*PI)*(carry?.79:1)
  uniforms.grip.value=q
  const active=action?.hand===side
  const sideTurn=active&&action.axis===0,frontTurn=active&&action.axis===2
  const indexTurn=active&&action.axis===1
  const dir=action?.dir||1
  // Start with the whole wrist wound slightly against the turn. The
  // fingertips move to the starting squares before rotation is applied.
  // One hand remains closed until the other has finished regripping.
  if(pv?.axis===0 && pivotPhase!==undefined){
   recover=active?ease(.56,.78,pivotPhase):ease(.78,1,pivotPhase)
   during=ease(0,.15,pivotPhase)-recover
  }
  const tiltLoad=(sideTurn?dir*drive:0)+(pv?.axis===0?pv.dir*during:0)
  const lifted=carry?0:ease(.08,.9,transfer.rise||0)
  const show=lifted*transfer.present
  const supportLoad=(!active&&action?drive:0)*lifted
  const setDown=sin(q*PI)
  // A counterclockwise turn starts with an opposed grip beneath the layer.
  const preAngle=(v,id)=>!v||v.axis!==0||v.hand!==side?0:v.dir<0?1:(id%3===0&&id>0?-1:0)
  const prime=preAngle(action,step?.order)
  const readyNext=step?.upcoming&&!step.upcoming.flip?preAngle(step.upcoming.view,step.order+1):0
  const preWeight=step?.flip?ease(.74,1,pivotPhase):
    step?.order===0?ease(.8,1,transfer.rise):ease(0,1,(swing+.344)/.552)
  const wind=step?.flip?mix(preWeight,1,start):preWeight
  const nextWeight=ease(0,1,(swing-.608)/.629)
  const reverse=prime!==0
  const curlAngle=PI*.5*((reverse?prime*wind*(1-spin):sideTurn?dir*spin*(1-release):0)+readyNext*nextWeight)
  const rollAngle=pv?.axis===0?pv.dir*pivot*(1-recover)*PI*.5:0
  const rot=rollAngle+curlAngle
  const backOut=Math.min(1,(sideTurn?sin(PI*(reverse?wind:release)):0)+(readyNext?sin(PI*nextWeight):0)+(pv?.axis===0?sin(PI*recover):0))
  const yaw=pv?.axis===1?pv.dir*side:0
  const sweep=yaw?(yaw>0?pivot*(1-recover):(1-pivot)*during):0
  const gripShift=backOut*.14+.032*abs(tiltLoad)+(frontTurn?drive*.048:0)+abs(sweep)*.21
  const under=0
  const tension=sin(PI*spin)*drive
  const spreadPalm=lifted*(1-.14*abs(sweep))
  const unwind=Math.min(1,abs(rot)*2/PI)
  const cup=.065*supportLoad-.095*backOut+.032*sin(4*t+side)*lifted
  const relax=sin(t*2.6+side)*.012
  const grip=[[4.29,-1.29,.304,.557,.48],[3.68,-.993,.318,.667,.56],[3.202,-.674,.352,.802,.663],[2.795,-.437,.284,.934,.747],[2.429,-.216,.135,1.005,.689],[2.134,-.05,-.154,.948,.497],[1.872,.018,-.439,.891,.323]]
  const holdSleeve=[[6.73,-5.8,.1,.79,.63],[5.86,-4.25,.13,.754,.61],[5.55,-2.85,.24,.735,.6],[5.03,-1.96,.277,.694,.569],[4.686,-1.56,.302,.663,.527],[4.55,-1.42,.321,.63,.5],[4.39,-1.255,.327,.637,.51],[4.12,-1.074,.333,.682,.559],[3.97,-.986,.33,.474,.335]]
  // Carry the base of each finger on the metacarpal arch. The wrist leads
  // the regrip and rolls with the fingers while the free hand braces.
  const palm=[
    [4.93,-.91,.50,.767,.595],[4.45,-.75,.438,.83,.645],
    [4.045,-.507,.32,.988,.703],[3.665,-.291,.177,1.124,.741],
    [3.33,-.092,.02,1.173,.679],[3.035,.036,-.23,1.112,.509],
    [2.739,.106,-.477,1.055,.364]]
  for(let i=0;i<7;i++){
    const distal=i/6,rollFlex=unwind*(1-distal)
    palm[i][0]+=.084*rollFlex-.075*cup-.15*show-[.093,.145,.21,.268,.315,.302,.257][i]
    // Balanced human metacarpal width & lean dorsal thickness (eliminates bloated frog-paddle palm!)
    palm[i][3]*=.93+.02*sin(PI*distal)
    palm[i][4]*=.86+.025*sin(PI*distal)
    palm[i][1]-=.257*(1-distal)+.102*sin(PI*distal)
    palm[i][1]+=.105*supportLoad+.12*rollFlex+.095*side*(1-distal)-.13*show
    palm[i][2]+=.21*cup-.208*show
    grip[i]=blend(grip[i],palm[i],spreadPalm)
  }
  for(let i=0;i<holdSleeve.length;i++){
    const w=lifted*ease(0,5,i)
    holdSleeve[i][0]+=.616*w;holdSleeve[i][1]+=(.128+.09*side)*w
    holdSleeve[i][2]+=.22*w;holdSleeve[i][3]*=1+.15*w;holdSleeve[i][4]*=1+.16*w
  }
  const low=carry?0:1-ease(.09,.89,transfer.rise||0)
  if(low>0){
   const wrist=[[3.64,.365,1.946,.585,.492],[3.30,.30,1.545,.65,.538],[2.97,.215,1.072,.765,.601],[2.656,.118,.616,.861,.659],[2.378,.046,.196,.973,.632],[2.124,.008,-.125,.936,.482]]
   const arm=[[6.35,.64,7.32],[5.64,.56,5.87],[5.125,.487,4.34],[4.615,.451,3.51],[4.248,.393,2.93],[3.98,.373,2.52],[3.778,.36,2.187],[3.52,.324,1.82],[3.36,.3,1.62]]
   wrist.forEach((v,i)=>grip[i]=blend(grip[i],v,low))
   arm.forEach((v,i)=>{for(let c=0;c<3;c++)holdSleeve[i][c]=mix(holdSleeve[i][c],v[c],low)})
  }
  // Keep elbows below the frame and lift the forearm clear of the solid desk.
  if(carry){
    const turn=q*(.55+.45*transfer.reach)
    // Gently relax wrist pitch toward the forearm without causing a sharp sideways kink.
    for(let i=0;i<6;i++){
      const w=turn*(1-ease(0,5.5,i))
      grip[i][0]-=.14*w;grip[i][1]-=.78*w;grip[i][2]+=.52*w
    }
    for(let i=0;i<holdSleeve.length;i++){
      holdSleeve[i][0]-=.14*turn;holdSleeve[i][1]-=.78*turn;holdSleeve[i][2]+=.52*turn
    }
  }
  const world=parent.matrix,inv=world.clone().invert()
  function point(a){return new T.Vector3(side*a[0],a[1],a[2]).add(group.position).applyMatrix4(world)}
  function local(a,v){v.applyMatrix4(inv).sub(group.position);a[0]=side*v.x;a[1]=v.y;a[2]=v.z;return a}

  const elbow=new T.Vector3(side*355,96+88*transfer.reach,885)
  const sl=dress.slender.value
  // 1. Compute all 7 palm/wrist centers FIRST so the forearm sleeve anchors seamlessly to the true wrist!
  const palmCenters=[],palmWorlds=[]
  for(let i=0;i<7;i++){
   const center=blend(pad[i],grip[i],q),r=i/6
   center[4]*=1+.13*sin(r*PI)
   center[1]+=.09*q*sin(r*PI)
   center[2]+=.056*q*sin(r*PI)
   center[3]*=1+.048*(1-q)*sin(r*PI)
   const wpos=point(center)
   wpos.y=Math.max(wpos.y,46*(1-ease(0,5,i))+14*ease(0,5,i))
   palmWorlds.push(wpos)
   palmCenters.push(center)
  }
  // During carry, pull proximal wrist rings (0..2) gently onto the natural hand-to-elbow line so wrist never kinks!
  if(carry&&q>.01){
   const palmMidW=palmWorlds[3].clone()
   const toElbowDir=elbow.clone().sub(palmMidW).normalize()
   const backSpan=palmWorlds[0].distanceTo(palmWorlds[3])
   for(let i=0;i<3;i++){
    const w=q*[.52,.28,.10][i]
    const ideal=palmMidW.clone().addScaledVector(toElbowDir,backSpan*(1-i/3))
    ideal.y=Math.max(ideal.y,52)
    palmWorlds[i].lerp(ideal,w)
   }
  }
  for(let i=0;i<7;i++){
   local(palmCenters[i],palmWorlds[i].clone())
   if(i===0){palmCenters[i][3]*=.74*(1-.08*sl);palmCenters[i][4]*=.75*(1-.10*sl)}
  }

  // 2. Build the forearm sleeve — during carry use a C1-continuous cubic Bezier directly from elbow into the wrist!
  const wristW=palmWorlds[0],palm1W=palmWorlds[1]
  const wristBack=wristW.clone().sub(palm1W).normalize()
  // Build forearm points (will be finalized & welded right onto realHand's exact wrist rim after realHand.update!)
  const sMode=dress.sleeveMode.value
  const isBareArm=(sMode>.5&&sMode<1.5)
  const isRuffle=(sMode>1.5&&sMode<2.5)
  const bareW=[1.54,1.52,1.46,1.35,1.22,1.10,1.03,1.00,.98]
  const bareD=[1.52,1.50,1.44,1.34,1.20,1.09,1.03,1.00,.98]
  const sleevePts=relaxSleeve.map((v,i)=>{
   const a=blend(v,holdSleeve[i],q)
   a[0]+=approach*ease(0,5,i)
   a[1]+=.24*approach*ease(0,6,i);a[2]+=.32*approach*ease(0,6,i)
   const b=point(a),k=[1,.67,.39,.158,.026,0,0,0,0][i]
   b.lerp(elbow,k);b.y=Math.max(46,b.y)+(23+transfer.reach*87)*Math.sin(k*PI)
   const cuff=isBareArm?0:(isRuffle?.22*ease(4,7,i):.175*ease(3,6,i))
   a[3]*=(1+(isBareArm?.34:.46)*k+cuff)*(1-.08*sl);a[4]*=(1+(isBareArm?.38:.52)*k+cuff)*(1-.10*sl)
   if(carry&&q>.01){
    const dist=elbow.distanceTo(wristW)
    const toElb=elbow.clone().sub(wristW).normalize()
    const cuffDir=wristBack.clone().lerp(toElb,.42).normalize()
    const p0=elbow.clone()
    const p3=wristW.clone().addScaledVector(wristBack,isBareArm?-4:-6)
    const p2=p3.clone().addScaledVector(cuffDir,dist*.24)
    const p1=p0.clone().lerp(p3,.44);p1.y=Math.max(p1.y,58+24*transfer.reach)
    const u=[0,.20,.39,.56,.71,.82,.90,.96,1][i],om=1-u
    const bz=new T.Vector3(
     om*om*om*p0.x+3*om*om*u*p1.x+3*om*u*u*p2.x+u*u*u*p3.x,
     om*om*om*p0.y+3*om*om*u*p1.y+3*om*u*u*p2.y+u*u*u*p3.y,
     om*om*om*p0.z+3*om*om*u*p1.z+3*om*u*u*p2.z+u*u*u*p3.z
    )
    b.lerp(bz,ease(.05,.45,q))
   }
   if(i===0){
    const extension=ease(.10,.44,Math.abs(transfer.env?.diagonal||0))
    b.z+=extension*905
    b.y-=extension*370
    b.x+=side*extension*275
   }
   return local(a,b)
  })

  // 3. Build sculpted lean palm & dorsal extensor tendon 3D geometry
  for(let i=0;i<7;i++){
   const center=palmCenters[i],r=i/6
   const closed=[-.38+.525*r,-.43-.57*r,-.86+.695*ease(.44,1,r),.835,.27,-.64+.388*r]
   const nearTable=[.081+.064*r,-1,-.095-.07*r,.77+.065*r,.14+.13*r,-.68+.428*r]
   const spreadFrame=[-.29+.435*r,-.86-.14*r,-.475+.35*r,.49+.41*r,.12+.15*r,-.92+.64*r]
   const matrix=frame([1,.46-r*.39,-.05,.03,.018,1],blend(blend(closed,spreadFrame,spreadPalm),nearTable,low),q)
   const off=[2.8,3.1,3.3,3.27,2.94,1.5,0][i]*q*(1-.129*lifted)
   const contourAt=contour[i],shifted=contourAt.map((_,j)=>{
    const z=(20+j-off)%20,a=Math.floor(z),b=(a+1)%20
    return blend(contourAt[a],contourAt[b],z-a)
   })
   // Slender, flat, graceful back-of-hand proportions (Image 1 aesthetic)
   const slimW=1-.07*dress.slim.value*(1-r)-.06*sl*(1-.3*r)
   const slimD=(.91-.13*sl)*(1-.05*dress.slim.value)
   ring(palmR[i],center,matrix,center[3]*slimW,center[4]*slimD,shifted)
   // Subtle anatomical dorsal contour — Nano Banana 3 photo texture handles realistic tendons & veins cleanly
   const tdEnv=sin(r*PI)*(.35+.35*sl)
   const mcpEnv=ease(3.8,6,i)*(.40+.35*sl)
   const rest=1-ease(.025,.96,q)
   for(let j=0;j<20;j++){
    const [b,d]=palmRad[j],id=palmR[i][j]*3
    if(j<9){
     const ridge=(j%2===1)?(.011*tdEnv+.022*mcpEnv):(-.007*tdEnv-.006*mcpEnv)
     pos[id]+=matrix[4]*ridge;pos[id+1]+=matrix[5]*ridge;pos[id+2]+=matrix[6]*ridge
    }
    if(rest>0){
     const mcp=ease(3,6,i)*rest
     pos[id+1]+=mcp*(.068-.14*b*b-.05*b)
     pos[id+2]+=rest*ease(1,5,i)*(.018-.052*b*b-.018*b)
     if(j<9)pos[id+2]+=mcp*(j%2?.028:-.009)
    }
   }
  }
  for(let i=1;i<4;i++){
   const a=last[i*2]*3,b=last[18-i*2]*3
   for(let k=0;k<3;k++)pos[base[i]*3+k]=(pos[a+k]+pos[b+k])*.5
  }
  const h=frontTurn?drive:0,arc=frontTurn?a*side:0
  const u=frontTurn?dir*side:1
  const safe=action?.axis===2&&!active?drive:0
  const anchor=.627-.063*lifted+.032*side+.042*transfer.present+.058*(active?1:-1)*drive*(1-h)+.079*large+(sideTurn?drive*Math.max(0,.19-.7/n):0)
  const frontX=(anchor)*cos(arc)+.447*u*h*sin(arc),frontY=(anchor)*sin(arc)-.447*u*h*cos(arc)
  const r=PI*.5*sweep
  const tipX=frontX*cos(r)+1.168*sin(r)+safe*.143
  const tipY=frontY+.075*lifted+(.155*transfer.present-.073+.038*side+.091*side*drive)*(1-h)+large*.087+(.304-.23*lifted)*tiltLoad+.061*supportLoad
  const tipZ=1.168*cos(r)-frontX*sin(r)+safe*.292
  const topClear=action?.axis===1?drive:0
  const shoulder=abs(sweep)*.121
  const big=[
   [3.108,-.51,.79,.51,.42],[2.481,-.365+.05*h,1.076,.479,.419],
   [2.026+.195*(tipX-.617),-.271+.26*tipY,1.159+.292*(tipZ-1.18)+shoulder,.364,.326],
   [1.693+.398*(tipX-.617),-.162+.496*tipY,1.155+.624*(tipZ-1.18)+shoulder,.275,.26],
   [1.291+.632*(tipX-.617),-.016+.71*tipY,1.198+.854*(tipZ-1.18)+shoulder*.36,.24,.243],
   [tipX+.282,tipY-.01,tipZ+.026,.232,.209],[tipX,tipY,tipZ,.195,.176]]
  if(lifted>0){
   const knuckle=[
    [3.89,-.365,.805,.592,.474],[3.366,-.254,1.023,.494,.427],
    [2.812+.17*(tipX-.57),-.226+.19*tipY,1.18+.14*(tipZ-1.16),.4,.343],
    [2.187+.34*(tipX-.57),-.174+.45*tipY,1.23+.37*(tipZ-1.16),.302,.274],
    [1.588+.64*(tipX-.57),-.082+.74*tipY,1.242+.73*(tipZ-1.16),.252,.244],
    [tipX+.441,tipY-.023,tipZ+.044,.236,.218],
    [tipX,tipY,tipZ,.192,.168]]
   for(let i=0;i<7;i++){
    const w=ease(5,0,i)
    knuckle[i][0]-=[.44,.44,.38,.27,.18,.04,0][i]
    knuckle[i][1]+=[-.04,-.01,.02,.04,.04,0,0][i]
    knuckle[i][2]+=[-.26,-.18,-.15,-.07,-.02,0,0][i]
    // Natural slender human thumb-base proportions (eliminates bloated webbed paddle!)
    knuckle[i][3]*=[.88,.87,.89,.93,.96,.97,.98][i]
    knuckle[i][4]*=[.86,.86,.89,.92,.95,.96,.98][i]
    knuckle[i][1]+=w*(.071*supportLoad-.15*show)
    knuckle[i][0]-=w*.15*show
    big[i]=blend(big[i],knuckle[i],spreadPalm)
   }
  }
  if(low>0){
   // Wrap the thumb around the front edge without folding the first joint.
   const pickup=[[2.896,-.196,1.22,.477,.386],[2.439,-.185,1.29,.422,.357],
    [2.04,-.154,1.323,.352,.29],[1.675,-.133,1.279,.285,.253],[1.3,-.104,1.225,.246,.225]]
   for(let i=0;i<pickup.length;i++)big[i]=blend(big[i],pickup[i],low)
  }
  // Oppose the thumb beneath a descending slice before applying the layer rotation.
  const angleC=under*PI*.5
  const R=1.171/Math.max(.71,cos(angleC),sin(angleC))
  const lowerY=-R*sin(angleC)+tipY*(1-under),lowerZ=R*cos(angleC)
  if(under>0)for(let i=1;i<7;i++){
    const w=ease(-.55,4.6,i)
    big[i][1]+=w*(lowerY-tipY)
    big[i][2]+=w*(lowerZ-tipZ)
    big[i][0]+=.18*under*sin(i*PI/6)
  }
  // Keep the trapeziometacarpal base outside the palm. Give the web a
  // continuous tangent into the proximal phalanx instead of crossing the dorsum.
  const thumbPad=[
   [1.763,-3.57,.097,.365,.289],[1.493,-3.394,.096,.357,.268],
   [1.293,-3.181,.09,.285,.215],[1.155,-2.983,.089,.249,.208],
   [1.071,-2.791,.075,.232,.193],[1.055,-2.611,.018,.21,.177],
   [1.099,-2.426,-.051,.172,.146]]
  for(let k=0;k<=4;k++){
   let open,hold
   if(k===4){open=thumbPad;hold=big}
   else{
    const h=[.631,.192,-.224,-.609][k],r=[.203,.204,.188,.163][k]
    const len=[1.596,1.855,1.701,1.316][k]
    const sx=1.45+k*.407,ex=[1.231,1.793,2.386,2.984][k]
    const sy=[-2.19,-2.114,-2.135,-2.31][k]
    const hover=.006*sin(t*2+side+.62*k)+.012*side*(k-1.5)
    const flex=sin(q*PI)*(.085+.073*k)*(carry?1.09:1)
    if(k===0){
     const angle=indexTurn?PI*.5*spin:0
     const press=indexTurn?drive:0,lift=indexTurn?sin(PI*release)*.39+sin(PI*start)*.135:topClear*.139
     const X=mix(.408+.043*side,.587*cos(angle)+.516*sin(angle),press)
     const Z=mix(-.287+.089*side-.254*tiltLoad,.587*sin(angle)-.516*cos(angle),press)
     const Y=1.113+lift
     hold=[
      [1.90,.684,-.312,.237,.238],[1.632,.871,-.25+.21*Z,.229,.228],
      [1.401+.125*press,1.055+.53*lift,-.284+.425*(Z+.287),.211,.209],
      [1.164+.63*(X-.54),1.155+lift*.82,-.277+.647*(Z+.287),.198,.198],
      [X+.372,Y+.039,Z-.019,.185,.187],[X+.177,Y+.017,Z+.012,.175,.165],[X,Y,Z,.152,.151]
     ]
    }else{
     const bend=k===1?.193:k===2?.096:.025
     const dy=(k===1&&indexTurn?-.095:0)*drive
     const d=h+bend+dy-.211*tiltLoad
     const short=[0,0,.134,.339][k]
     const spread=(sideTurn?.022*drive:0)+.017*(k-1)*sin(t*5+1.4*k+side)
     const change=abs(sweep)*(.319+.025*k)+backOut*(k===1?.101:.058)
     const crimp=(k-2)*.046*abs(sin(rot))+.032*cos(4*t+k*.694+side)
     hold=[
      [1.844+.057*k,h,-.482,r*1.1,r*1.1],[1.672+.076*k+.096*change,h+.052-.046*tiltLoad,-.723,r*1.089,r*1.06],
      [1.495+.063*k+.192*change,h+.089-.09*tiltLoad,-.988,r*1.03,r*1.05],[1.23+.078*k+.352*change,h+.108-.144*tiltLoad,-1.18,r*.982,r*.962],
      [.983+short*.555+spread*.632+.556*change,d+crimp*.58,-1.238-.11*change,r*.972,r*.958],
      [.714+short*.84+spread+.773*change,d+.046+crimp*.84,-1.203-.30*change,r*.91,r*.872],
      [.493+short+spread+change,d+.067+crimp,-1.156-.377*change,r*.843,r*.825]
     ]
    }
    if(lifted>0){
     const aim=hold[6],motion=k===0&&indexTurn?drive:0
     const top=k===0?hold[6][1]:0
     const palmJ=[.889,.349,-.245,-.761][k]
     const rootX=[2.486,2.423,2.441,2.53][k]-.15*show-.08*cup
     const rootY=palmJ+.085*supportLoad-.123*show
     let joints
     if(k===0){
      const x=aim[0],z=aim[2],y=top
      // Relaxed natural human index finger arch hugging the cube corner (no high frog-claw gap!)
      joints=[
       [rootX-.06,rootY-.05,-.324,.248,.232],
       [2.06+.18*motion,.985+.36*(y-1.12),-.235+.16*z,.226,.210],
       [1.76+.28*motion,1.065+.7*(y-1.12),-.135+.38*z,.212,.202],
       [x+.60*(1.94-x),y+.042,-.065+.63*z,.198,.189],
       [x+.61,y+.028,z-.022,.184,.178],
       [x+.285,y+.014,z+.01,.173,.164],[x,y,z,.152,.150]]
     }else{
      const anchorY=[0,.528,-.038,-.578][k]
      const targetY=anchorY+.088*supportLoad-.07*tiltLoad-.105*show-.034*(k-1)*backOut
      const bend=[0,.172,.064,-.038][k]-.125*show
      const flexion=sin(PI*release)*.14*(active?1:.31)*k/3
      const tip=aim[0]+.061*(k-1)+flexion
      const mid=1.702+.053*(k-1)+.098*backOut
      joints=[
       [rootX,rootY,-.463,r*1.19,r*1.15],
       [rootX-.334,rootY+bend*.5,-.764,r*1.087,r*1.046],
       [mid+.236,rootY+bend,-1.011,r*1.04,r*1.03],
       [mid-.121,targetY+.066,-1.201-flexion*.66,r,r*.965],
       [mix(tip,mid,.37),targetY+.049,-1.239-.135*backOut,r*.948,r*.936],
       [mix(tip,mid,.167),targetY+.027,-1.204-.216*backOut,r*.887,r*.853],
       [tip,targetY,-1.149-.235*backOut,r*.822,r*.79]]
     }
     for(let i=0;i<7;i++){
      joints[i][3]*=[1.18,1.19,1.16,1.16,1.105,1.11,1.08][i]
      joints[i][4]*=1.137
      hold[i]=blend(hold[i],joints[i],spreadPalm)
     }
    }
    open=[0,.183,.342,.5,.67,.84,1].map((v,index)=>{
     const rr=r*[1.15,1.00,.97,.92,.90,.86,.75][index]
     const z=[.112,.111,.103,.082,.041,.004,-.032][index]-.009*k
     const longScale=1+.09*sl
     return [mix(sx,ex,v)-.022*sin(v*PI),sy+len*longScale*v-flex*v*v,z+hover*v-flex*v*v,rr,rr*.90]
    })
   }
   // Interpolate the phalanges as oriented segments with lengths, instead
   // of interpolating their endpoints. Retain the fan of the knuckles.
   if(carry&&k===4){
    // Start the release by rolling off the thumb pads. The longer fingers
    // are still wrapped round the back edge until the wrist clears it.
    for(let i=2;i<hold.length;i++){
     const w=transfer.peel*ease(1,6,i)
     hold[i][1]+=.14*w;hold[i][2]+=.235*w
    }
   }
   const delay=[.034,.091,.064,-.017,-.096][k]+side*.009
   const clampQ=unit(q+delay*sin(PI*q)**2)
   const reach=sin(PI*clampQ),curve=[blend(open[0],hold[0],clampQ)]
   if(k<4){
    const root=curve[0]
    for(let j=0;j<3;j++)root[j]=mix(root[j],.5*(pos[base[k]*3+j]+pos[base[k+1]*3+j]),reach)
   }
   for(let j=1;j<open.length;j++){
    const A=open[j],B=hold[j],curr=blend(A,B,clampQ)
    v1.set(A[0]-open[j-1][0],A[1]-open[j-1][1],A[2]-open[j-1][2])
    v2.set(B[0]-hold[j-1][0],B[1]-hold[j-1][1],B[2]-hold[j-1][2])
    const len=mix(v1.length(),v2.length(),clampQ)
    v1.normalize();v2.normalize()
    v1.lerp(v2,clampQ)
    v1.x+=reach*(k===4?.046:.162+.016*k-.021*j)
    v1.z+=reach*(k===4?.147:.297-.104*j)
    v1.normalize().multiplyScalar(len)
    curr[0]=curve[j-1][0]+v1.x;curr[1]=curve[j-1][1]+v1.y;curr[2]=curve[j-1][2]+v1.z
    curve.push(curr)
   }
   if(k<4){
    const prepare=ease(.53,.8,q)*(1-ease(.88,1,q))
    for(let i=1;i<curve.length;i++){
     const weight=ease(0,6,i)
     if(k===0)curve[i][1]+=.168*weight*prepare
     else curve[i][2]-=.239*weight*prepare
    }
   }
   // Parallel transport a single nail frame down each finger. Independent
   // rotations of adjacent rings could otherwise twist by half a revolution.
   const across=new T.Vector3(),tangent=new T.Vector3()
   for(let i=0;i<U.length;i++){
    const v=U[i],center=guide(curve,v)
    const end=ease(.51,.93,v)
    const a=guide(curve,v-.056),d=guide(curve,v+.056)
    v3.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]).normalize()
    if(!i){
     if(k===4)across.set(.72*(1-q),.72+.28*q,.59-.644*q)
     else if(k===0)across.set(1-q,.29*(1-q)-.238*q,-q-.34*reach)
     else across.set(1-q,(.31-.095*k)*(1-q)-q,-.83*reach-.04*q)
     across.addScaledVector(v3,-across.dot(v3)).normalize()
    }else{
     q1.setFromUnitVectors(tangent,v3)
     across.applyQuaternion(q1)
    }
    tangent.copy(v3)
    v2.crossVectors(across,v3).normalize()
    v1.crossVectors(v3,v2).normalize()
    const m=src.makeBasis(v1,v2,v3).elements
    // Smooth natural human finger taper (eliminates lumpy frog-toe joint knobs!)
    let r=[1.01,.992,1.012,.984,.974,.992,.962,.936,.882,.712,.380][i]
    r=mix([1.01,.995,1.008,.988,.980,.995,.968,.944,.896,.742,.435][i],r,q)
    r*=1-.04*dress.slim.value*ease(0,.46,v)
    const finW=.99-.045*sl,finD=.95-.045*sl
    ring(digits[k][i],center,m,r*center[3]*finW,r*center[4]*finD,round8,.19*end)
   }
  }
  soften(q)
// Constrain the centre of the fingertip's distal ring. The finger pad
  // follows the driven face in its own frame, even while the carpus moves.
  // Distribute the correction from the proximal joint to the distal joint.
  function contactTarget(k,x,y,z){
   const ring=digits[k][9]
   let dx=x-gripShift,dy=y,dz=z
   for(let id of ring){
    dx-=pos[3*id]/8;dy-=pos[3*id+1]/8;dz-=pos[3*id+2]/8
   }
   for(let i=0;i<11;i++){
    const w=ease(.14,.89,U[i])*ease(.88,1,q)
    for(const id of digits[k][i]){
     pos[id*3]+=dx*w;pos[id*3+1]+=dy*w;pos[id*3+2]+=dz*w
    }
   }
  }
  if(q>.88){
   const cx=(anchor+.065)*cos(arc)+.447*u*h*sin(arc)
   const cy=tipY+.065*sin(arc)
   const reach=1.165+safe*.292+transfer.peel*.235
   if(under>0)contactTarget(4,cx+backOut*.14,lowerY,lowerZ)
   else contactTarget(4,cx*cos(r)+reach*sin(r)+safe*.143+backOut*.14,cy,reach*cos(r)-cx*sin(r))
   const angle=indexTurn?PI*.5*spin:0
   const press=indexTurn?drive:0
   const notch=indexTurn?sin(PI*release)*.39+sin(PI*start)*.135:topClear*.139
   contactTarget(0,mix(.477+.043*side,.657*cos(angle)+.516*sin(angle),press)+gripShift,1.146+notch,
                 mix(-.3+.089*side-.254*tiltLoad,.657*sin(angle)-.516*cos(angle),press))
  }

// During a quarter turn, keep contact points locked to the moving layer.
  // Only the carpus absorbs the roll, with the forearm held near the table.
  // On return, clear the corner before the fingers close again.
  if(q>.001&&(abs(rot)>.00001||abs(tiltLoad)>.00001||gripShift>.00001)){
   const wrist=[.29,.57,.78,.911,.986,.998,1]
   const angles=wrist.map((w,i)=>q*(rot*w-tiltLoad*[.028,.107,.145,.144,.122,.079,0][i]))
   const cy=angles.map(cos),sy=angles.map(sin)
   for(let i=0;i<pos.length;i+=3){
    const id=i/3,band=id<140?Math.floor(id/20):6,weight=wrist[band]
    const x=pos[i],y=pos[i+1],z=pos[i+2],length=1+weight*.102*backOut
    pos[i]=x+gripShift*weight*q
    pos[i+1]=(y*cy[band]-z*sy[band])*length
    pos[i+2]=(y*sy[band]+z*cy[band])*length
   }
  }
  if(abs(rot)>.001&&lifted>0){
   // Bend entire cross sections together. Taper the change at the web.
   function placeFinger(k,track,w){
    const center=new T.Vector3(),shift=new T.Vector3()
    for(let i=0;i<U.length;i++){
     const ring=digits[k][i],v=U[i],goal=guide(track,v)
     center.set(0,0,0)
     for(const id of ring)center.add(shift.fromArray(pos,id*3))
     center.multiplyScalar(1/ring.length)
     shift.set(goal[0]+.18*backOut,goal[1],goal[2]).sub(center)
     shift.multiplyScalar(w*ease(.014,.342,v))
     for(const id of ring){
      pos[id*3]+=shift.x;pos[id*3+1]+=shift.y;pos[id*3+2]+=shift.z
     }
    }
   }
   if(rot>0){
    const turn=ease(.04,1.5,rot)*lifted
    const lift=.118*sin(PI*turn)
    // The pad slides along the top, the proximal joint follows later.
    const track=[[2.46,.31,.923],[2.16,.675,.917],[1.872,.983,.968],
     [1.493,1.181,.93],[1.11,1.219+lift,.86],[.746,1.19+lift,.819],[.387,1.167+lift,.8]]
    const a=sin(rot),c=cos(rot)
    for(let i=1;i<track.length;i++){
     let w=ease(0,3,i)
     const y=track[i][1],z=track[i][2]
     track[i][1]=mix(y,y*a+z*c,w*.32)
     track[i][2]=mix(z,z*a-y*c,w*.32)
    }
    placeFinger(0,track,ease(.015,.95,rot)*lifted)
    // Reduce the separation between middle and index as they curl over the edge.
    placeFinger(1,[[2.43,.475,.377],[2.195,.854,.316],[1.83,1.076,.271],
     [1.54,1.21,.258],[1.19,1.218,.25],[.848,1.19,.249],[.479,1.173,.255]],turn)
   }else{
    const sup=ease(.04,1.54,-rot)*lifted
    for(let i=0;i<7;i++){
     const r=i/6,dx=.076*sin(r*PI),angle=.55*sup*ease(.03,.93,r)
     for(const id of palmR[i]){
      const x=pos[id*3]-grip[i][0],z=pos[id*3+2]-(grip[i][2]*cos(rot)+grip[i][1]*sin(rot))
      pos[id*3]+=x*(cos(angle)-1)+z*sin(angle)+sup*dx
      pos[id*3+2]+=z*(cos(angle)-1)-x*sin(angle)+.17*sup
      pos[id*3+1]+=.19*sup*(1-r)
     }
    }
    for(let k=1;k<4;k++){
     const z=[0,-.54,.04,.599][k],x=2.35+.049*k
     placeFinger(k,[[x,-.69,z],[x-.257,-.875,z+.055],[1.805,-1.041,z+.092],
      [1.493,-1.15,z+.093],[1.167,-1.205,z+.085],[.842+.048*k,-1.19,z+.08],
      [.396+.122*k,-1.148,z+.056]],sup)
    }
   }
  }
  if(approach>.0001)for(let i=0;i<pos.length;i+=3){
   pos[i]+=approach;pos[i+1]+=.24*approach;pos[i+2]+=.32*approach
  }
// Resolve digit sections against the rotating slice and the two remaining slabs.
  if(transfer.shell && q>.001){
    const v=new T.Vector3(),before=new T.Vector3(),dif=new T.Vector3(),rotated=new T.Vector3()
    const {slabs,from,to}=transfer.shell
    for(let k=0;k<5;k++)for(let i=1;i<11;i++){
      const loop=digits[k][i]
      before.set(0,0,0)
      for(const id of loop){before.x+=side*pos[id*3];before.y+=pos[id*3+1];before.z+=pos[id*3+2]}
      before.multiplyScalar(1/loop.length).add(group.position).applyMatrix4(world)
      v.copy(before).applyMatrix4(to)
      const pad=(k===4?.186:k===3?.13:.154)*[1,1,1,1,1,1,1,1,.98,.84,.56][i]
      for(let pass=0;pass<2;pass++)for(const slab of slabs){
        rotated.copy(v).applyQuaternion(slab.inv)
        let axis=slab.axis
        const along=rotated.getComponent(axis)
        if(along<slab.lo-pad||along>slab.hi+pad)continue
        const d=Math.max(Math.abs(rotated.x),Math.abs(rotated.y),Math.abs(rotated.z))
        const edge=Math.max(0,slab.lo-along,along-slab.hi)
        const bound=1+Math.sqrt(Math.max(0,pad*pad-edge*edge))
        if(d<bound&&d>.2)v.multiplyScalar(1+(bound/d-1)*(1-ease(0,pad,edge)))
      }
      v.applyMatrix4(from)
      v.y=Math.max(v.y,2+pad*transfer.radius)
      dif.copy(v).applyMatrix4(inv).sub(before.applyMatrix4(inv)).multiplyScalar(ease(0,3,i)*ease(.05,.47,q))
      for(const id of loop){pos[id*3]+=side*dif.x;pos[id*3+1]+=dif.y;pos[id*3+2]+=dif.z}
    }
  }

  const usedReal=realHand&&realHand.update({pos,palmR,digits,sleevePts,slim:dress.slim.value,slender:dress.slender.value,transfer,world,q,carry,rot,gripShift,backOut})
  geo.visible=!usedReal
  const wfNow=usedReal?realHand.getWristFrame():null
  if(usedReal&&isBareArm){
   // Bare-arm presets: use human-hand-arm.glb's own 32k-tri seamless sculpted forearm (100% ZERO wrist seam!)
   sleeve.mesh.visible=false
  }else{
   sleeve.mesh.visible=true
   if(wfNow){
    // Clothed presets: wrap knitted/chiffon/cotton sleeve cuff cleanly OVER the real sculpted 3D forearm
    // starting slightly behind the wrist joint so the real bare wrist emerges naturally from the cuff!
    const cuffDist=isRuffle?.30:.18
    const cuffOpen=isRuffle?1.36:1.22
    const cuffMid=isRuffle?1.44:1.38
    const wp8=wfNow.pos.clone().addScaledVector(wfNow.z,cuffDist)
    const wp7=wfNow.pos.clone().addScaledVector(wfNow.z,cuffDist+.65)
    const wp6=wfNow.pos.clone().addScaledVector(wfNow.z,cuffDist+1.45)
    const wp5=wfNow.pos.clone().addScaledVector(wfNow.z,cuffDist+2.35)
    const blendPt=(pt,tgt,w)=>{pt[0]=mix(pt[0],tgt.x,w);pt[1]=mix(pt[1],tgt.y,w);pt[2]=mix(pt[2],tgt.z,w)}
    blendPt(sleevePts[8],wp8,1)
    blendPt(sleevePts[7],wp7,.96)
    blendPt(sleevePts[6],wp6,.85)
    blendPt(sleevePts[5],wp5,.65)
    // Extend proximal sleeve end (0..4) well past the extended forearm bone so zero bare skin peeks even during deep carry!
    for(let i=0;i<=4;i++){
     const backD=cuffDist+3.4+(4-i)*3.1
     const ptBack=wfNow.pos.clone().addScaledVector(wfNow.z,backD)
     blendPt(sleevePts[i],ptBack,.96)
    }
    // Extend distal-to-proximal sleeve radii smoothly wider than the underlying sculpted forearm
    for(let i=0;i<9;i++){
     const baseRx=wfNow.rx*(2.12-.62*(i/8))
     const baseRy=wfNow.ry*(2.12-.62*(i/8))
     const mul=i===8?cuffOpen:(i>=6?cuffMid:1.48)
     sleevePts[i][3]=max(sleevePts[i][3],baseRx*mul)
     sleevePts[i][4]=max(sleevePts[i][4],baseRy*mul)
    }
   }
   sleeve(sleevePts,q,1,wfNow)
  }
  updateAccessories(sleevePts,wfNow)
  if(!usedReal){
   level1.run(pos,buf,3);level2.run(buf,positions.array,3)
  }
// Compress the last fraction of the pads against the actual solid, including
  // the corners exposed by a slice turn. Work on the subdivided surface.
  if(transfer.shell && q>.001){
   const {to,slabs}=transfer.shell
   group.updateMatrix()
   const map=to.clone().multiply(world).multiply(group.matrix)
   const back=map.clone().invert(),p=new T.Vector3(),s=new T.Vector3()
   const skin=positions.array
   for(let i=0;i<skin.length;i+=3){
    p.fromArray(skin,i).applyMatrix4(map)
    if(p.lengthSq()>3.022)continue
    let changed=false
    // Outward radial projection visits each of the contiguous slices at most once.
    for(let pass=0;pass<slabs.length;pass++){
     let scale=1
     for(const box of slabs){
      const u=p.getComponent(box.axis)
      if(u<box.lo-.0002||u>box.hi+.0002)continue
      s.copy(p).applyQuaternion(box.inv)
      const d=max(abs(s.x),abs(s.y),abs(s.z))
      if(d<1.0008&&d>.15)scale=max(scale,1.00085/d)
     }
     if(scale===1)break
     p.multiplyScalar(scale);changed=true
    }
    if(changed)p.applyMatrix4(back).toArray(skin,i)
   }
  }

  if(q<.68){
   const skin=positions.array,wp=new T.Vector3()
   for(let id=0;id<skin.length;id+=3){
    wp.set(side*skin[id],skin[id+1],skin[id+2]).add(group.position).applyMatrix4(world)
    if(wp.y>44.15)continue
    const dx=abs(wp.x)-151,dz=wp.z-242
    const radius=sqrt(dx*dx+dz*dz)
    if(radius>51)continue
    const rim=radius-46
    const surface=40.42+2.13*Math.exp(-.111*rim*rim)-4*ease(49,51,radius)
    const penetration=surface-wp.y
    if(penetration<-.85)continue
    wp.y+=penetration>.85?penetration:(penetration+.85)**2/3.4
    wp.applyMatrix4(inv).sub(group.position)
    skin[id]=side*wp.x;skin[id+1]=wp.y;skin[id+2]=wp.z
   }
  }
  if(window.probe19){
   // Check the rendered, twice-subdivided skin in world coordinates.
   let cube=1e5,bezel=1e5,pad=1e5,mat=1e5,nearPad=0,deepest=0,skin=positions.array
   const vProbe=new T.Vector3(),corner=new T.Vector3(),ct=Math.cos(1.25),st=Math.sin(1.25)
   for(let id=0;id<skin.length;id+=3){
     corner.set(side*skin[id],skin[id+1],skin[id+2]).add(group.position).applyMatrix4(world)
     let x=abs(corner.x),y=corner.y,z=corner.z
     if(!Number.isFinite(x+y+z))throw Error('invalid mesh point')
     mat=Math.min(mat,y-2)
     const u=(y-41.1)*ct-(z-242)*st,v=(y-41.1)*st+(z-242)*ct
     bezel=Math.min(bezel,Math.max(x-94,abs(u)-44,abs(v)-11.5),Math.max(x-85.5,abs(u)-37,abs(v-14)-2.5))
     const r=Math.hypot(x-151,z-242)
     if(r<49){
      const surface=Math.max(40.4,40.1+Math.sqrt(Math.max(0,2.35**2-(r-46)**2)))
      pad=Math.min(pad,y-surface)
      if(y-surface<1.8)nearPad++
      if(y<surface-.2)deepest++
     }
     if(transfer.shell){
      corner.applyMatrix4(transfer.shell.to)
      if(corner.lengthSq()<3.75)for(const box of transfer.shell.slabs){
       vProbe.copy(corner).applyQuaternion(box.inv)
       const n=vProbe.getComponent(box.axis)
       vProbe.setComponent(box.axis,0)
       cube=min(cube,max(abs(vProbe.x)-1,abs(vProbe.y)-1,abs(vProbe.z)-1,box.lo-n,n-box.hi))
      }
     }
   }
   window.skinProbe ||= {}
   window.skinProbe[side]={cube,bezel,pad,mat,nearPad,deepest}
  }

  positions.needsUpdate=true;grid.computeVertexNormals()
  const points=[]
  function sample(loop){
   let x=0,y=0,z=0
   for(let i of loop){x+=pos[i*3];y+=pos[i*3+1];z+=pos[i*3+2]}
   points.push([side*x/loop.length,y/loop.length,z/loop.length])
  }
  sample(palmR[0]);sample(palmR[5])
  for(let k=0;k<5;k++)for(const idx of [0,2,5,7,9])sample(digits[k][idx])
  if(part)for(const point of points){
   point[0]+=side*part;point[1]-=part*.09;point[2]+=part*.137
  }
  return points
 }
}

// A packed texture maps every visible sticker (all six faces, orientation included)
// to its source fragment. Three solid slabs are sufficient even for a 150x150.
const cubeVS=`
uniform vec3 halfSize,offset;
varying vec3 obj,norm,lightN,eye;
void main(){
 obj=position*halfSize*2.+offset;norm=normal;lightN=normalMatrix*normal;
 vec4 p=modelViewMatrix*vec4(obj,1.);eye=-p.xyz;
 gl_Position=projectionMatrix*p;
}`
const cubeFS=`
uniform float inHand;
uniform sampler2D mapIndex,portrait;
uniform vec3 contacts[4];
uniform float sizeInWorld;
uniform vec3 colorA,colorB;
uniform float n,flash,phase,glint,fx,impact,turnLight,sparkAge,glory,victoryRadius,stored,overdrive;
uniform vec3 halfSize,offset;
varying vec3 obj,norm,lightN,eye;
void main(){
 vec3 N=normalize(lightN),V=normalize(eye);
 float d=dot(obj,norm);
 vec3 key=normalize(vec3(-.4,.75,1.));
 float keyL=max(0.,dot(N,key)),shine=pow(max(0.,dot(normalize(key+V),N)),26.);
 if(d<.9999){
  // Internal rotating slice gap: dark semi-gloss core with translucent neon pink/accent edge rim (@anhguotzan!)
  vec3 neonIn=fx>.5?colorA:vec3(.95,.22,.66);
  float rimIn=smoothstep(.65,.99,max(abs(obj.x),max(abs(obj.y),abs(obj.z))));
  gl_FragColor=vec4(vec3(.028,.024,.045)+.065*keyL+neonIn*(.11+.34*rimIn),1.);return;
 }
 vec2 p; float face;
 if(norm.z>.5){p=vec2(obj.x,-obj.y);face=0.;}
 else if(norm.x>.5){p=vec2(-obj.z,-obj.y);face=1.;}
 else if(norm.y>.5){p=vec2(obj.x,obj.z);face=2.;}
 else if(norm.z<-.5){p=vec2(-obj.x,-obj.y);face=3.;}
 else if(norm.x<-.5){p=vec2(obj.z,-obj.y);face=4.;}
 else {p=vec2(obj.x,-obj.z);face=5.;}
 vec2 unit=clamp((p+1.)*.5,0.,.999999),grid=unit*n,ij=floor(grid),f=fract(grid);
 vec4 ix=texture2D(mapIndex,(ij+vec2(.5,.5+face*n))/vec2(n,6.*n));
 vec3 source=floor(ix.rgb*255.+.5);
 vec2 rot=f;
 if(source.z==1.)rot=vec2(f.y,1.-f.x);
 if(source.z==2.)rot=1.-f;
 if(source.z==3.)rot=vec2(1.-f.y,f.x);
 vec2 tex=(source.xy+clamp(rot,.001,.999))/n;
 vec3 photo=texture2D(portrait,vec2(tex.x,1.-tex.y)).rgb;
 // @anhguotzan crystal glossy tiles + translucent neon magenta/violet bevel frames!
 float rad=mix(.084,.042,smoothstep(5.,28.,n)),gap=mix(.038,.018,smoothstep(4.,20.,n));
 vec2 delta=abs(f-.5)-.5+rad;
 float edge=length(max(delta,0.))+min(max(delta.x,delta.y),0.)-rad;
 float aw=max(.002,.55*fwidth(edge));
 float frame=smoothstep(-gap-aw,-gap+aw,edge);
 float seam=smoothstep(-gap*.28-aw,-gap*.28+aw,edge);
 float innerBevel=1.-smoothstep(-.008,.024,abs(edge+gap*1.12));
 vec3 baseNeon=mix(vec3(.96,.20,.66),vec3(.78,.32,.98),.45+.45*sin(phase*.7+obj.x*1.6+obj.y*2.1));
 vec3 paint=fx>.5?mix(colorA,colorB,.5+.49*sin(phase*.84+obj.y*3.+obj.x*1.28+obj.z)):baseNeon;
 // Luminous translucent acrylic bevel frame (bright outer edge + glowing translucent pink/magenta groove)
 vec3 rim=mix(paint*1.18+vec3(.12,.06,.10),paint*.52+vec3(.04,.02,.06),seam);
 float ndv=clamp(dot(N,V),0.,1.);
 float glassSpec=pow(max(0.,dot(normalize(key+V),N)),52.)*.24+pow(1.-ndv,3.2)*.14;
 float a=clamp(.74+.30*keyL+.12*ndv,.54,1.12);
 float stripe=pow(max(0.,1.-abs(obj.x+.41*obj.y+1.65-3.3*glint)),5.);
 vec3 lit=photo*a+glassSpec+shine*.055+(.04+.18*flash)*stripe+.015;
 float detailFade=1.-smoothstep(.43,1.4,fwidth(grid.x));
 lit=mix(lit,rim,frame*detailFade);
 // Crisp glossy translucent inner-bevel highlight around every tile
 lit+=innerBevel*detailFade*(paint*.32+vec3(.24,.18,.22)*max(0.,.35+.4*(f.x-f.y)))*(1.-smoothstep(14.,45.,n));
 lit+=.045*max(0.,1.-abs(obj.y-.85)*2.2);
 float shade=1.;
 for(int i=0;i<4;i++){
  vec3 d=(contacts[i]+eye)/sizeInWorld;
  float a=length(d);
  float projected=length(d-key*max(0.,dot(d,key)));
  shade*=1.-.33*(1.-smoothstep(.138,.465,a))-.23*(1.-smoothstep(.137,.38,projected))*(1.-smoothstep(.2,1.3,a));
 }
 if(fx>0.){
  // Shade the photo only at the physical bevels. A moving hot spot follows
  // the turned slab and leaves the central stickers readable.
  float lip=1.-max(abs(p.x),abs(p.y));
  float w=clamp(fwidth(lip),.003,.036);
  float u=dot(obj,vec3(1.27,1.,.87));
  float hot=pow(.5+.5*cos(phase*5.09-u*3.958),8.);
  vec3 metal=mix(colorA,colorB,.50+.44*sin(phase*2.44+u*3.16));
  if(fx==2.)metal=.57+.43*cos(vec3(0.,4.19,2.09)+u*2.1-phase*2.37);
  float width=fx==6.?.016+.017*step(.65,fract(u*2.2+phase*1.25)):.023;
  if(fx==5.)width+=.008*sin(phase*6.2+u*12.);
  float border=1.-smoothstep(width-w,width+w,lip);
  float outer=1.-smoothstep(.005,.108,lip);
  lit=mix(lit,metal*(.85+.15*flash),.94*border);
  lit+=outer*metal*(.19+.16*hot+.099*impact);
  lit+=hot*(1.-smoothstep(.008,.034,lip))*.40;
  lit+=metal*(.046+.085*impact+.19*stored)*seam*(1.-smoothstep(11.,25.,n));
  lit+=metal*(.235*stored+overdrive*.64)*outer;
  lit+=overdrive*(mix(colorB,vec3(1.),.72)*(.085+.74*seam));
 }
// Inlaid metal, cut stones and segmented grips on the corner caps.
 if(fx>=3.5){
  vec2 e=1.-abs(p);float r=min(e.x,e.y),l=max(e.x,e.y);
  float u=e.x+e.y;
  float g=abs(e.x-e.y);
  float px=clamp(fwidth(u),.004,.021);
  float bevel=smoothstep(.021,.052,r)*(1.-smoothstep(.065,.078,r));
  float shine=.5+.5*sin((p.x+p.y)*11.+phase*3.);
  float fleck=pow(shine,7.);
  vec3 gold=mix(vec3(.60,.25,.07),vec3(1.,.79,.34),.32+.64*abs(cos(48.*r+u*8.)));
  gold+=vec3(.37,.46,.68)*(fleck*.88+.44*(1.-smoothstep(.003,.016,abs(r-.037))));
  if(fx==7.||fx>=9.){
   float cap=max(1.-smoothstep(.267-px,.267+px,u), (1.-smoothstep(.439,.47,l))*bevel);
   cap=max(cap,(1.-smoothstep(.32,.35,u))*(1.-smoothstep(.011,.026,abs(e.x-e.y))));
   float inset=(abs(e.x-.101)+abs(e.y-.101))*.78;
   vec3 metal=mix(gold,vec3(.16,.037,.27),1.-smoothstep(.079-px,.079+px,inset));
   vec3 gem=mix(vec3(.34,.07,.75),vec3(.39,.98,1.),smoothstep(.05,.13,e.x-.41*e.y+.039))+fleck*.5;
   metal=mix(metal,gem,1.-smoothstep(.04,.064,inset));
   metal+=.95*(1.-smoothstep(.0,.031,inset));
   lit=mix(lit,metal,clamp(cap,0.,1.));
   float chain=abs(r-.019);
   lit=mix(lit,gold,.81*(1.-smoothstep(.005,.013,chain)));
  }else if(fx==6.){
   float stopAt=.246+.115*step(r,.072)+.11*step(r,.038);
   float cap=(1.-smoothstep(stopAt-px,stopAt+px,u));
   float slot=abs(r-.055);
   float live=1.-smoothstep(.006,.018,slot);
   float t=step(.5,fract((l-r)*21.));
   vec3 steel=mix(vec3(.014,.058,.131),vec3(.31,.49,.56),smoothstep(.145,.20,u)*.9+.18*t);
   steel+=colorA*(live+step(.03,r)*step(r,.1)*t*step(.13,l)*.36);
   lit=mix(lit,steel,cap);
   float panel=step(.37,l)*step(l,.86)*(1.-smoothstep(.036,.053,r));
   lit=mix(lit,vec3(.01,.06,.11)+colorA*step(.26,fract(l*11.+phase*.8))*(1.-smoothstep(.005,.015,abs(r-.017))),panel);
   lit+=colorA*(1.-smoothstep(.004,.018,abs(r-.012)))*.44;
  }else if(fx==5.){
   float stopAt=.219+.087*sin(39.*g+phase*2.)*smoothstep(.07,.18,g)+.099*(1.-smoothstep(.0,.046,g));
   float k=u-stopAt;
   float magma=1.-smoothstep(.002,.041,abs(k));
   vec3 lava=mix(vec3(.22,.035,.015),vec3(1.,.45,.024),.49+.46*cos(g*62.+u*19.+phase*4.));
   lava+=vec3(1.,.69,.17)*magma;
   lit=mix(lit,lava,1.-smoothstep(-px,px,k));
   lit+=vec3(.93,.35,.04)*magma*.84;
  }else if(fx==4.){
   vec3 ice=mix(vec3(.27,.31,.92),vec3(.39,.98,1.),step(e.x,e.y));
   ice=mix(ice,vec3(.86,1.,1.),.57*step(.078,r)+.37*fleck);
   lit=mix(lit,ice,1.-smoothstep(.172-px,.172+px,u));
  }
 }
 // Localized lock. Launch a wave from the newly seated sticker to its
 // perimeter, then chain it into neighbours in order of actual distance.
 if(ix.a>0.&&sparkAge<.54){
  float delay=(ix.a*255.-1.)*.00065;
  float time=sparkAge-delay;
  float k=smoothstep(-.003,.035,time)*(1.-smoothstep(.098,.334,time));
  float z=length(f-.5);
  float wave=exp(-8.*abs(z-time*4.56));
  float seamLight=exp(17.*edge);
  float stroke=1.-smoothstep(.025,.078,abs(edge+.017));
  float f1=clamp((fx>=4.?.95:.70)+.19*glory,0.,1.);
  vec3 tint=mix(colorB,colorA,.20+.68*smoothstep(.1,.54,z));
  if(fx==7.)tint=mix(vec3(.38,.93,1.),vec3(.64,.32,1.),smoothstep(.06,.22,time));
  if(fx==5.)tint=vec3(1.,.56,.07);
  if(fx==0.)tint=vec3(.35,1.,.83);
  lit+=k*f1*(tint*(.028+.27*wave+.35*seamLight)+vec3(.96,.99,1.)*(.055*wave+stroke*.13));
  lit=mix(lit,mix(tint,vec3(1.,.998,.89),.60),stroke*k*f1*.85);
 }
 if(glory>0.){
  float wave=1.-smoothstep(.028,.198,abs(length(p)-victoryRadius));
  lit+=wave*glory*(.135+seam*.94)*mix(colorB,vec3(1.),.39);
 }


 lit*=shade*vec3(.94,.922,.909);
 gl_FragColor=vec4(lit,1.)*inHand;
}`
// Twelve edge strips per moving slab. Construct the light falloff in
// camera space, but depth-test against both the solid puzzle and hands.
const ribbonVS=` 
 attribute vec3 edgeAxis;
 attribute float wing;
 uniform vec3 halfSize,offset;
 uniform float turnLight;
 varying float crossfade,weight;
 varying vec3 coord;
 void main(){
  vec3 p=position*halfSize+offset;
  vec3 ax=abs(edgeAxis);
  vec3 v=p*(1.-ax);
  float outside=step(1.995,dot(v,v));
  weight=mix(.44*turnLight,1.,outside);
  coord=p; crossfade=wing;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec3 a=mat3(modelViewMatrix)*edgeAxis;
  vec2 d=a.xy+eye.xy*a.z/max(-eye.z,1.);
  vec2 right=vec2(-d.y,d.x)/max(.0001,length(d));
  eye.xy+=right*length(a)*wing*.155;
  eye.z+=.008*length(a);
  gl_Position=projectionMatrix*eye;
 }`
const ribbonFS=`
uniform float inHand;
 uniform vec3 colorA,colorB;
 uniform float phase,fx,flash,impact,stored,overdrive;
 varying float crossfade,weight;
 varying vec3 coord;
 void main(){
  float x=abs(crossfade);
  float u=dot(coord,vec3(1.27,1.0,.87));
  float phaseEdge=phase*.81-u*.63;
  float pulse=pow(.5+.5*cos(phaseEdge*6.283),6.);
  float core=1.-smoothstep(.025,.144,x);
  float glow=pow(max(0.,1.-x),3.7);
  vec3 c=mix(colorA,colorB,.46+.44*sin(phase*2.44+u*3.16));
  if(fx==2.) c=.575+.42*cos(vec3(0.,4.19,2.09)+u*2.1-phase*2.37);
  if(fx==6.)pulse=max(pulse,step(.80,fract(u*2.2+phase*1.25)));
  if(fx==5.)pulse*=.61+.39*sin(phase*6.2+u*12.);

  float intensity=weight*(.62+.41*stored+.11*flash+.20*impact+.75*overdrive);
  vec3 light=mix(c,vec3(1.),core*(.20+.54*pulse));
  gl_FragColor=vec4(light,inHand*clamp((glow*.68+core*.57)*intensity,0.,1.));
 }`
function wires(T){
 const geo=new T.BufferGeometry(),v=[],dir=[],wing=[],faces=[]
 for(let axis=0;axis<3;axis++)for(let i of [-1,1])for(let j of [-1,1]){
  const p=v.length/3
  for(let k of [-1,1])for(let side of [-1,1]){
   const a=[0,0,0],b=[0,0,0]
   a[axis]=k;a[(axis+1)%3]=i;a[(axis+2)%3]=j;b[axis]=1
   v.push(...a);dir.push(...b);wing.push(side)
  }
  faces.push(p,p+1,p+2,p+1,p+3,p+2)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('edgeAxis',new T.Float32BufferAttribute(dir,3))
 geo.setAttribute('wing',new T.Float32BufferAttribute(wing,1))
 geo.setIndex(faces)
 return geo
}

const sparkVS=`attribute vec2 corner;
attribute vec3 pulseInfo;
uniform float sparkAge,glory,shower,fx;
varying vec2 uvRay;
varying float energy,age,seed;
void main(){
 vec4 eye=modelViewMatrix*vec4(position,1.);
 vec3 N=normalize(normalMatrix*normal);
 float facing=dot(normalize(-eye.xyz),N);
 age=sparkAge-pulseInfo.x;
 seed=pulseInfo.z;
 float size=length(modelViewMatrix[0].xyz);
 float v=clamp(age*4.5,0.,1.);
 float amp=pulseInfo.y;
 float w=(.21+.86*(1.-pow(1.-v,3.)))*amp;
 w*=mix(.71,1.08,step(3.5,fx))+.38*glory;
 energy=smoothstep(.43,.91,facing)*smoothstep(-.003,.038,age)*(1.-smoothstep(.053,.295,age))*shower*amp;
 uvRay=corner;
 eye.xy+=corner*size*w;
 eye.z+=size*.037;
 gl_Position=projectionMatrix*eye;
}

`
const sparkFS=`uniform vec3 colorA,colorB;
uniform float fx;
varying vec2 uvRay;
varying float energy,age,seed;
void main(){
 vec2 p=uvRay;
 float r=length(p);
 if(r>=1.||energy<.005)discard;
 float a=atan(p.y,p.x+.00001)+seed;
 float tail=1.-smoothstep(.12,.99,r);
 float lens=max(0.,1.-abs(p.y)*46.)*exp(-3.8*abs(p.x));
 float ray=pow(.5+.5*cos(a*9.+sin(a*4.)*2.7),7.)*.83+pow(.5+.5*cos(a*15.+sin(a*7.)*1.54),25.)*.79;
 float hot=exp(-13.*r);
 float flare=pow(max(0.,1.-abs(p.x)*37.),3.)*exp(-6.*abs(p.y));
 float trail=ray*tail*(1.-smoothstep(.0,.52,r)*.37);
 float glint=.69*exp(-5.6*r)+1.23*hot+1.76*lens+1.72*flare+trail;
 vec3 c=mix(colorA,colorB,.5+.44*cos(a*5.));
 if(fx==5.)c=mix(vec3(1.,.23,.025),vec3(1.,.93,.22),smoothstep(.0,.62,glint));
 if(fx==7.)c=mix(vec3(.64,.36,1.),vec3(.25,.98,1.),.5+.5*cos(3.*a));
 gl_FragColor=vec4(mix(c,vec3(1.,1.,.93),clamp(hot*2.+glint*.52,0.,1.)),clamp(energy*glint,0.,1.));
}

`
// A turn finishes when the physical slab reaches pi/2. The remaining
// part of its schedule is finger recovery. Keep all timing seekable.
function lockTime(r){return r.begin+(r.until-r.begin)*(r.pivot+(1-r.pivot)*.608)}
function lockClock(n,m){
 const index=m.grid.cuts+(m.swing>=.608?1:0)
 const row=Cut.schedule(n)[index]
 return {index,age:index?Math.max(0,m.cut+m.show-(m.cut-.428)*lockTime(row)):20}
}
// Only a newly restored sticker, including its native face and rotation,
// emits. The same photograph is repeated six times; UV equality is insufficient.
function resolveLocks(cube,index,data,centres){
 const n=cube.n,N=n*n,faces=Array.from({length:6},()=>[])
 cube.seek(Math.max(0,index-1))
 const prev=cube.state.slice()
 cube.seek(index)
 const state=cube.state
 for(let i=0;i<state.length;i++){
  const a=state[i],tile=a>>>2,u=i*4
  data[u]=tile%n;data[u+1]=Math.floor(tile/n)%n;data[u+2]=a&3;data[u+3]=0
  if(a===u&&prev[i]!==a)faces[Math.floor(i/N)].push(i)
 }
 centres.length=0
 for(let face=0;face<6;face++){
  const ids=faces[face]
  if(!ids.length)continue
  const x=i=>((i%n)+.5)/n*2-1,y=i=>((Math.floor(i/n)%n)+.5)/n*2-1
  const d=(i,k)=>(x(i)-x(k))**2+(y(i)-y(k))**2
  const mid=i=>x(i)**2+y(i)**2
  let origin=ids.reduce((a,b)=>mid(a)<mid(b)?a:b)
  for(const i of ids){
   const distance=Math.sqrt(d(i,origin))
   data[i*4+3]=1+Math.round(Math.min(1,distance*.58)*254)
  }
  const picks=[origin]
  const strength=Math.min(1,Math.sqrt(ids.length/n))
  if(ids.length>=3)for(let i=1;i<3;i++){
   const dist=k=>Math.min(...picks.map(w=>d(k,w)))
   const far=ids.reduce((a,b)=>dist(a)>dist(b)?a:b)
   if(dist(far)<.29)break
   picks.push(far)
  }
  for(const i of picks)centres.push({face,u:x(i),v:y(i),delay:(data[i*4+3]-1)*.00065,power:(i===origin?1:.59)*(.62+.38*strength),index:i})
 }
}
// A single depth-tested batch for the streaks and starbursts. A real
// fingertip in front of a sticker occludes that sticker's light.
// The capacity of a turn is the number of distinct sticker slots that
// actually return home at least once. Only touched slots need checking.
// The cube restores its previous state. All queries below are pure seeks.
function makeTrack(cube){
 const n=cube.n,plan=cube.steps,rows=Cut.schedule(n),start=cube.index
 const seen=new Uint8Array(cube.state.length),events=[]
 let total=0
 cube.seek(0)
 for(let i=0;i<plan.length;i++){
  const step=plan[i],map=cube.mapping(step),slots=[]
  // For a positive width turn even the central sticker changes orientation.
  for(let k=0;k<map.length;k+=3){
   const from=map[k],to=map[k+1],a=cube.state[from]
   if(!seen[to]&&cube.state[to]!==4*to&&(a>>>2)===to&&((a+map[k+2])&3)===0){
    seen[to]=1;slots.push(to)
   }
  }
  cube.seek(i+1)
  const points=launchSites(n,step,slots)
  const before=total
  total+=slots.length
  events.push({cut:i+1,at:lockTime(rows[i+1]),gain:slots.length,before,total,points})
 }
 const complete=cube.state.every((tile,i)=>tile===4*i)
 cube.seek(start)
 return {events,total,complete}
}
function launchSites(n,step,slots){
 if(!slots.length)return []
 const X=n*n,front=[],side=[],R=step.basis
 for(const slot of slots){
  const [U,V,N]=Puzzle.faces[Math.floor(slot/X)]
  const u=(slot%n+.5)/n*2-1,v=(Math.floor(slot/n)%n+.5)/n*2-1
  const a=N.map((x,i)=>x+U[i]*u+V[i]*v)
  const pos=[0,1,2].map(k=>a[0]*R[0][k]+a[1]*R[1][k]+a[2]*R[2][k])
  const fz=N[0]*R[0][2]+N[1]*R[1][2]+N[2]*R[2][2]
  const fy=N[0]*R[0][1]+N[1]*R[1][1]+N[2]*R[2][1]
  if(fz===1)front.push(pos)
  else if(fy===1)side.push(pos)
 }
 const coords=front.length?front:side
 const points=[]
 if(coords.length){
  const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
  const mid=[0,0,0]
  let first=coords.reduce((a,b)=>dist(a,mid)<dist(b,mid)?a:b)
  points.push(first)
  const count=Math.min(4,1+Math.floor(Math.sqrt(coords.length)/2))
  for(let k=1;k<count;k++){
   let far=-1,p
   for(const c of coords){
    let nearest=Infinity
    for(const v of points)nearest=min(nearest,dist(c,v))
    if(nearest>far){far=nearest;p=c}
   }
   if(far>.08)points.push(p);else break
  }
 }
 // Hidden-face energy first becomes visible as it clears the silhouette.
 if(!points.length)return [[-1.06,.39,0,true],[1.06,.39,0,true]]
 const size=n>=6?105:96
 return points.map(pos=>{
  let v=pos
  for(const [axis,angle] of [[2,step.view.axis===2?.052*step.view.dir:0],[0,.186],[1,step.view.axis===0?.105*step.view.hand:0]]){
   if(angle)v=Puzzle.rotate(v,axis,cos(angle),sin(angle))
  }
  const f=1380/(1380-v[2]*size)
  return [v[0]*f,v[1]*f+(18/size)*(f-1),v[2]]
 })
}
function chargeAt(track,m){
 const elapsed=m.cut+m.show,travel=m.cut-.428
 const live=[]
 let received=0,earned=0,pulse=0,latest=0
 for(const q of track.events){
  const age=elapsed-q.at*travel
  if(age<-.0000001)break
  if(!q.gain)continue
  earned=q.total
  received+=q.gain*ease(.248,.424,age)
  if(age<.65){
   live.push({q,age})
   const a=ease(.235,.339,age)*(1-ease(.34,.625,age))
   if(a>pulse){pulse=a;latest=q.gain}
  }
 }
 const solved=track.complete&&m.grid.cuts===track.events.length
 const level=track.total?min(solved?1:.997,received/track.total):0
 const full=solved&&level>=1-1e-8
 return {level,earned,received,total:track.total,full,live,latest,pulse,percent:full?100:Math.min(99,Math.floor(100*level+1e-7))}
}
let currentPlan
function prepare(j){
 const seed=j.seed||j.seq
 if(!currentPlan||currentPlan.seq!==j.seq||currentPlan.n!==j.n||currentPlan.seed!==seed){
  const cube=new Puzzle.Cube(j.n,seed)
  currentPlan={seq:j.seq,n:j.n,seed,cube}
 }
 return currentPlan
}
function energy(j,m){
 const q=prepare(j)
 if(!q.track)q.track=makeTrack(q.cube)
 return chargeAt(q.track,m)
}

function lockLights(T,parent,uniforms){
 const geom=new T.BufferGeometry(),indices=[],coords=[]
 const n=18
 for(let i=0;i<n;i++){
  let k=i*4;indices.push(k,k+1,k+2,k+2,k+1,k+3);coords.push(-1,-1,1,-1,-1,1,1,1)
 }
 geom.setIndex(indices)
 geom.setAttribute('corner',new T.Float32BufferAttribute(coords,2))
 for(const key of ['position','normal','pulseInfo'])geom.setAttribute(key,new T.BufferAttribute(new Float32Array(12*n),3))
 const sparks=new T.Mesh(geom,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,
   vertexShader:sparkVS,fragmentShader:sparkFS}))
 sparks.renderOrder=3;sparks.frustumCulled=false;parent.add(sparks)
 const {position,normal,pulseInfo}=geom.attributes
 function reset(centres){
  for(let i=0;i<centres.length;i++){
   const {face,u,v,delay,power,index}=centres[i]
   const [U,V,N]=Puzzle.faces[face],p=N.map((v0,k)=>v0*1.012+U[k]*u+V[k]*v)
   for(let k=i*4;k<i*4+4;k++){
    position.setXYZ(k,...p);normal.setXYZ(k,...N);pulseInfo.setXYZ(k,delay,power,(index%71)*.34)
   }
  }
  position.needsUpdate=normal.needsUpdate=pulseInfo.needsUpdate=true
  geom.setDrawRange(0,centres.length*6)
 }
 return {reset,sparks}
}

function puzzle(parent,contact){
 const T=THREE,geom=new T.BoxGeometry(),U=v=>({value:v}),atlas=document.createElement('canvas')
 atlas.width=atlas.height=768
 const c=atlas.getContext('2d',{alpha:false})
 const photo=new T.CanvasTexture(atlas);photo.minFilter=T.LinearFilter;photo.generateMipmaps=false
 const wireGeo=wires(T)
 const uniforms={inHand:U(1),stored:U(0),overdrive:U(0),sparkAge:U(20),glory:U(0),victoryRadius:U(0),shower:U(1),fx:U(0),impact:U(0),turnLight:U(0),contacts:U(contact),sizeInWorld:U(95),portrait:U(photo),mapIndex:U(null),n:U(3),phase:U(0),flash:U(0),glint:U(0),colorA:U(new T.Vector3()),colorB:U(new T.Vector3())}
 const centres=[],jets=lockLights(T,parent,uniforms)
 const slabs=Array.from({length:3},()=>{
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,halfSize:U(new T.Vector3()),offset:U(new T.Vector3())},vertexShader:cubeVS,fragmentShader:cubeFS})
  const mesh=new T.Mesh(geom,mat);mesh.frustumCulled=false;parent.add(mesh)
  const light=new T.Mesh(wireGeo,new T.ShaderMaterial({
   uniforms:mat.uniforms,vertexShader:ribbonVS,fragmentShader:ribbonFS,transparent:true,
   depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.NormalBlending
  }))
  light.material.forceSinglePass=true
  light.frustumCulled=false;mesh.add(light)
  return mesh
 })
 let cube,seq=-1,texture,lastIndex=-1,im,n
 function change(j,img,e){
  if(seq!==j.seq||n!==j.n||cube?.seed!==(j.seed||j.seq)){
   seq=j.seq;n=j.n;cube=prepare(j).cube
   if(texture)texture.dispose()
   texture=new T.DataTexture(new Uint8Array(n*n*24),n,n*6,T.RGBAFormat)
   uniforms.mapIndex.value=texture;uniforms.n.value=n;lastIndex=-1;im=null
  }
  if(im!==img||!im){
   im=img;const a=768
   c.fillStyle=e.mid;c.fillRect(0,0,a,a)
   if(img){const d=min(img.width,img.height);c.drawImage(img,(img.width-d)*.5,(img.height-d)*.5,d,d,0,0,a,a)}
   else {c.font='900 370px Arial';c.textAlign='center';c.fillStyle=e.light;c.fillText((j.nick||'•')[0],384,513)}
   photo.needsUpdate=true
  }
  for(const [out,col] of [[uniforms.colorA,e.accent],[uniforms.colorB,e.second||e.light]]){
   const i=parseInt(col.slice(1),16);out.value.set((i>>16)/255,((i>>8)&255)/255,(i&255)/255)
  }
 }
 return function draw(j,m,t,effects,charge,alpha){
  uniforms.inHand.value=alpha
  const style=Themes.get(j,'tool')
  change(j,Tray.face(j),style)
  uniforms.fx.value=j.kind==='gift'?style.i:0
  const {index,age}=lockClock(n,m),last=index===cube.steps.length
  uniforms.stored.value=charge?.level||0
  uniforms.overdrive.value=effects&&charge?.full?ease(.23,.36,m.show)*(1-ease(.385,.755,m.show)):0
  uniforms.sparkAge.value=age
  uniforms.glory.value=last?1:0
  uniforms.victoryRadius.value=(age-.14)*2.07
  uniforms.shower.value=(!effects||n>32)?0:(m.swing<.608?1-ease(.138,.35,m.swing):1)
  uniforms.impact.value=1-ease(0,.255,age)
  uniforms.turnLight.value=sin(PI*ease(.208,.608,m.swing))
  const idx=m.grid.cuts
  if(index!==lastIndex){
   resolveLocks(cube,index,texture.image.data,centres)
   jets.reset(centres)
   lastIndex=index;texture.needsUpdate=true
  }
  jets.sparks.visible=age<.462&&centres.length>0&&uniforms.shower.value>.001
  uniforms.sizeInWorld.value=parent.scale.x;uniforms.phase.value=t;uniforms.flash.value=ease(0,.24,m.show)
  uniforms.glint.value=m.show<0?.5+.36*sin(t*3.3):ease(.31,1.34,m.show)
  const step=cube.steps[idx],axis=step?.axis??0
  const a=step?2*step.layer/n-1:-1,b=step?2*(step.layer+step.width)/n-1:1
  const angle=index!==idx?0:(step?.dir||0)*PI*.5*ease(.208,.608,m.swing)
  function place(mesh,lo,hi,r){
   mesh.children[0].visible=uniforms.fx.value>0
   mesh.visible=hi-lo>.00001
   if(!mesh.visible)return
   let {halfSize,offset}=mesh.material.uniforms
   halfSize.value.set(1,1,1).setComponent(axis,(hi-lo)*.5)
   offset.value.set(0,0,0).setComponent(axis,(lo+hi)*.5)
   mesh.rotation.set(axis===0?r:0,axis===1?r:0,axis===2?r:0)
  }
  place(slabs[0],-1,a,0);place(slabs[1],a,b,angle);place(slabs[2],b,1,0)
  if(!step)return step
  return {...step,upcoming:cube.steps[idx+1],order:idx}
 }
}
function create(el){
 const T=THREE,renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance',preserveDrawingBuffer:false})
 renderer.setClearColor(0,0)
 const scene=new T.Scene(),view=new T.PerspectiveCamera(49,9/16,10,5000)
 const studioEnv=typeof RealHand!=='undefined'&&RealHand.buildStudioEnv?RealHand.buildStudioEnv(renderer):null
 if(studioEnv)scene.environment=studioEnv
 const f=1080;const loft=buildLoft(scene,view,renderer);view.far=5200;view.near=6
 const prop=new T.Group(),gloves=new T.Group(),support=new T.Group()
 scene.add(prop,gloves,support)
 const contact=Array.from({length:4},()=>new T.Vector3()),paint=puzzle(prop,contact),ink=inkMap(),left=hand(support,ink,-1),right=hand(gloves,ink,1)

 for(const node of [gloves,support])node.traverse(m=>{if(m.isMesh)m.castShadow=true})
 const proxy=new T.Mesh(new T.BoxGeometry(1.97,1.97,1.97),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
 proxy.castShadow=true;prop.add(proxy)
 let priorW=0,priorH=0
 return function draw(canvas,width,height,j,m,t,o){
  const W=canvas.width,H=canvas.height
  if(W!==priorW||H!==priorH){
   priorW=W;priorH=H
   const offset=0,crop=H
   renderer.setSize(W,crop,false)
   el.style.top=100*offset/H+'%';el.style.height=100*crop/H+'%';el.style.bottom='auto'
   view.aspect=W/H;view.fov=360/PI*Math.atan(height/(2*f))
   view.setViewOffset(W,H,0,offset,W,crop);view.updateProjectionMatrix()
  }
  applyDress(o.dress)
  view.projectionMatrix.copy(o.camera.projectionMatrix)
  const vp=o.vp||{zoom:1,dx:0,dy:0}
  const proj=view.projectionMatrix.elements
  const screenX=vp.dx+360*vp.zoom-360,screenY=vp.dy+640*vp.zoom-640
  proj[0]*=720*vp.zoom/width
  proj[5]*=1280*vp.zoom/height
  proj[8]=-2*screenX/width
  proj[9]=2*(screenY+o.cy*vp.zoom)/height
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
  o.cy=proj[9]*height/2;o.focal*=vp.zoom;o.vwidth=width;o.vheight=height
  view.position.copy(o.camera.position);view.quaternion.copy(o.camera.quaternion);view.updateMatrixWorld(true)
  loft(o,canvas,t)
  let step
  prop.visible=!!j&&o.alpha>.001
  if(prop.visible)step=paint(j,m,t,o.effects,o.charge,o.alpha)
  const {q,large,rx,ry,rz,x,y,size,slide,ready}=o
  const pivot=step?.flip?ease(.15,step.flip.axis===0?.56:.646,m.pivot):0
  const spin=ease(.208,.608,m?.swing||0),start=ease(.0,.208,m?.swing||0),release=ease(.608,1,m?.swing||0)
  const drive=start-release
  const during=step?.flip?ease(.0,.15,m.pivot)-ease(.646,1,m.pivot):0
  const pv=step?.flip
  const viewStep=step?.view
  const a=step?spin*(1-release)*viewStep.dir*PI*.5:0
  const prelude=m?.enter||0
  const check=ease(.53,.776,prelude)-ease(.776,1,prelude)
  const tilt=step?-.071*(viewStep.axis===1?1:.32)*sin(PI*spin)*drive:0
  const inspect=step?.flip?sin(PI*pivot):0
  const rock=(step?.flip?.dir||0)*inspect
  const baseRot=new T.Quaternion().setFromEuler(new T.Euler(rx+tilt+.12*check+.046*inspect,ry-.209*check+(viewStep?.axis===0?.105*viewStep.hand*drive:0),rz-.071*check-.078*rock+(viewStep?.axis===2?.052*viewStep.dir*drive:0),'YXZ'))
  prop.position.copy(o.loc)
  prop.quaternion.copy(baseRot);prop.scale.setScalar(o.radius)
  if(step){
   const init=step.before,axes=init.map(v=>new T.Vector3(...v))
   const basis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(...axes))
   if(pv){
    const ax=new T.Vector3().setComponent(pv.axis,1)
    prop.quaternion.multiply(new T.Quaternion().setFromAxisAngle(ax,pv.dir*PI*.5*pivot))
   }
   prop.quaternion.multiply(basis)
  }
  const homeQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-PI/2)
  const base=new T.Vector3(0,41.45,131)
  const hold=o.carry?o.take*(1-o.leave):q
  gloves.position.copy(base).lerp(o.loc,hold)
  const hover=sin(PI*hold)
  gloves.position.y+=hover*(o.carry?170:96)
  gloves.position.z+=hover*27
  gloves.scale.setScalar(mix(48,o.radius,hold))
  gloves.quaternion.copy(homeQ).slerp(baseRot,hold)
  gloves.updateMatrix()
  if(o.reach>0)o.inverse=new T.Matrix4().copy(gloves.matrix).invert()
  prop.updateMatrix()
  const axis=step?.axis??0,lo=step?2*step.layer/j.n-1:-1,hi=step?2*(step.layer+step.width)/j.n-1:1
  const slabs=[[-1,lo,0],[lo,hi,step?spin*step.dir*PI*.5:0],[hi,1,0]].filter(([l,h])=>h-l>.0001).map(([lo,hi,angle])=>({lo,hi,axis,inv:new T.Quaternion().setFromAxisAngle(new T.Vector3().setComponent(axis,1),-angle)}))
  o.shell=prop.visible?{from:prop.matrix,to:prop.matrix.clone().invert(),slabs}:null
  const pose={t,q,large,step,transfer:o,swing:m?.swing||0,n:j?.n||3,progress:m?.progress||0,ready,
    action:viewStep,a,spin,drive,release,start,pivot,pv,during,pivotPhase:m?.pivot,recover:pv?ease(.646,1,m.pivot):0}
  // Keep the free hand on the near edge of the mat while the right hand carries.
  support.position.copy(gloves.position);support.scale.copy(gloves.scale);support.quaternion.copy(gloves.quaternion)
  let free=pose
  if(o.carry){
   // Retract left hand smoothly off-screen during carry so the glowing red hand-icon pad shows clearly like @anhguotzan!
   const withdraw=sin(PI*ease(.005,.96,o.stage))**.75
   support.position.set(-145*withdraw,41.45-42*withdraw,131+340*withdraw)
   support.scale.setScalar(48);support.quaternion.copy(homeQ);support.rotateZ(-.09*withdraw)
   free={...pose,q:0,step:null,action:null,pv:null,transfer:{...o,carry:false,spread:0,reach:0,peel:0}}
   const curl=(.92-.22*o.reach)*hold
   gloves.rotateZ(curl);gloves.updateMatrix()
   if(o.reach>0)o.inverse.copy(gloves.matrix).invert()
  }
  support.updateMatrix()
  const pts=left(free).concat(right(pose))
  const data=gloves.matrix
  gloves.updateMatrix()
  const xform=new T.Vector3()
  for(let idx=0;idx<pts.length;idx++){
   const p=pts[idx]
   xform.set(p[0],p[1],p[2]).applyMatrix4(idx<27?support.matrix:data)
   p[0]=xform.x;p[1]=xform.y;p[2]=xform.z
  }
  // Soft contact shadows. Bone guide points are projected onto the table
  // using one light direction for both hands and the central object.
  for(let j=0;j<4;j++){
   const v=pts[[5,25,32,52][j]]
   contact[j].set(v[0],v[1],v[2]).applyMatrix4(view.matrixWorldInverse)
  }
  if(window.probe19&&!o.shell)window.probe19(null)
  if(window.probe19&&o.shell){
    const invQ=baseRot.clone().invert()
    const local=pts.map(p=>new T.Vector3(...p).sub(o.loc).applyQuaternion(invQ).divideScalar(o.radius).toArray())
    const clear=pts.map(p=>{
      const orig=new T.Vector3(...p).applyMatrix4(o.shell.to)
      return Math.min(...slabs.map(s=>{
        const v=orig.clone().applyQuaternion(s.inv),d=v.getComponent(s.axis);v.setComponent(s.axis,0)
        return Math.max(Math.abs(v.x)-1,Math.abs(v.y)-1,Math.abs(v.z)-1,s.lo-d,d-s.hi)
      }))
    })
    window.probe19({mesh:window.skinProbe,clear,q,loc:o.loc.toArray(),pts,local,carry:o.carry,axis:viewStep?.axis,dir:viewStep?.dir,hand:viewStep?.hand,drive,angle:a,stage:o.stage})
  }
  renderer.render(scene,view)

 }
}
return {create,energy}
})()



// Atelier • coordinates are millimetres, Y is up. All decks, screens and specimens are solids.
function buildLoft(scene,view,renderer){
 const T=THREE,pi=Math.PI,sin=Math.sin,cos=Math.cos,group=parent=>{const o=new T.Group();parent.add(o);return o}
 const room=group(scene),V=T.Vector3
 const matte=(c,r=.53,m=.18)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m})
 const lit=c=>new T.MeshBasicMaterial({color:c})
 const alloy=matte(0x394759,.32,.55),navy=matte(0x14232e),black=matte(0x090e19),rubber=matte(0x101219,.89,.04)
 const trim=matte(0xb28858,.33,.56),ice=lit(0x65e6ff),gold=lit(0xffbe61),white=lit(0xfff4d2)
 const mesh=(par,geo,mat,x=0,y=0,z=0,casts=false)=>{
  const a=new T.Mesh(geo,mat);a.position.set(x,y,z);a.castShadow=casts;a.receiveShadow=!mat.isMeshBasicMaterial;par.add(a);return a
 }
 const box=(par,w,h,d,mat,x,y,z,shadow=false)=>mesh(par,new T.BoxGeometry(w,h,d),mat,x,y,z,shadow)
 function rounded(par,w,h,d,r,material,x,y,z,floor=false){
  const u=w/2,v=h/2,s=new T.Shape()
  s.moveTo(-u+r,-v);s.lineTo(u-r,-v);s.quadraticCurveTo(u,-v,u,-v+r);s.lineTo(u,v-r);s.quadraticCurveTo(u,v,u-r,v);s.lineTo(-u+r,v);s.quadraticCurveTo(-u,v,-u,v-r);s.lineTo(-u,-v+r);s.quadraticCurveTo(-u,-v,-u+r,-v)
  const q=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:2,bevelSize:Math.min(d*.24,2),bevelThickness:Math.min(d*.24,2),curveSegments:5});q.translate(0,0,-d/2)
  const a=mesh(par,q,material,x,y,z,true);if(floor)a.rotation.x=-pi/2;return a
 }
 const cylinder=(par,r,h,m,x,y,z)=>mesh(par,new T.CylinderGeometry(r,r,h,48),m,x,y,z,true)
 function texture(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return {tex,g:c.getContext('2d'),c}
 }
 function screen(par,w,h,x,y,z,W,H,tilt=0){
  const a=texture(W,H);a.item=mesh(par,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:a.tex,transparent:true}),x,y,z)
  a.item.rotation.x=tilt
  a.write=(id,draw)=>{if(id===a.id)return;a.id=id;a.g.clearRect(0,0,W,H);draw(a.g,W,H);a.tex.needsUpdate=true}
  return a
 }
 function label(g,s,x,y,px,w,c='#faf7eb',weight=750){
  g.fillStyle=c;g.font=weight+' '+px+'px "Segoe UI",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,w)
 }
 let seed=741;const rnd=()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
 // @anhguotzan Dark Neon Speedcubing Studio Backdrop (deep moody navy + warm amber & cyan bokeh orbs!)
 scene.background=new T.Color(0x060b14)
 scene.fog=new T.FogExp2(0x09111f,.00018)
 const hemi=new T.HemisphereLight(0xfff4ea,0x3a485e,1.28);scene.add(hemi)
 const sun=new T.DirectionalLight(0xffd8b4,1.92);sun.position.set(-480,1080,460);sun.target.position.set(0,0,-80);scene.add(sun,sun.target)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024)
 Object.assign(sun.shadow.camera,{near:20,far:2400,left:-800,right:800,top:780,bottom:-780});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00045;sun.shadow.normalBias=1.1;sun.shadow.radius=3
 const rim=new T.DirectionalLight(0x4ee6ff,.92);rim.position.set(360,540,-840);scene.add(rim)
 const classic=group(room)
 const glass=screen(classic,5400,2400,0,220,-2400,1536,768)
 glass.write(0,(g,w,h)=>{
  const a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,'#040b18');a.addColorStop(.38,'#0a1a2e');a.addColorStop(.68,'#162234');a.addColorStop(1,'#090d16')
  g.fillStyle=a;g.fillRect(0,0,w,h)
  // Soft studio top spotlight beams
  for(const [bx,col] of [[w*.28,'#1ed8ff24'],[w*.74,'#ff9b421f'],[w*.50,'#24a8ff18']]){
   const rg=g.createRadialGradient(bx,h*.18,20,bx,h*.28,w*.32)
   rg.addColorStop(0,col);rg.addColorStop(1,'#00000000')
   g.fillStyle=rg;g.fillRect(0,0,w,h)
  }
 })
 const halo=texture(128,128),g=halo.g,rad=g.createRadialGradient(64,64,0,64,64,64)
 rad.addColorStop(0,'#ffffffff');rad.addColorStop(.45,'#ffffffc8');rad.addColorStop(.78,'#ffffff28');rad.addColorStop(1,'#ffffff00');g.fillStyle=rad;g.fillRect(0,0,128,128)
 function bloom(x,y,z,c,s,alpha){
  const b=new T.Sprite(new T.SpriteMaterial({map:halo.tex,color:c,opacity:alpha,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  b.position.set(x,y,z);b.scale.set(s,s,1);classic.add(b);return b
 }
 // Large soft cinematic out-of-focus bokeh orbs (warm amber + cool cyan/teal, matching @anhguotzan!)
 for(let i=0;i<68;i++){
   const x=(rnd()-.5)*2150,y=70+rnd()*780,z=-1180-rnd()*320
   const c=[0xff9c40,0xffc978,0x2ce8ff,0x38b6ff,0xffa652,0x20d6c8][i%6]
   const r=72+165*rnd()
   bloom(x,y,z,c,r*1.8,.16);bloom(x,y,z,c,r,.42)
  }
 box(classic,3200,70,3100,navy,0,-800,-448)
 // Bookmatched dark walnut studio table + @anhguotzan matte-black speedcubing mat with glowing cyan dashed perimeter!
 const wood=texture(1536,1024)
 for(let i=0;i<1024;i++){
  const g=wood.g,x=i%137
  g.fillStyle=x<2?'#2c1911':('hsl('+(20+rnd()*5)+',38%,'+(20+rnd()*6+2.5*sin(i*.018))+'%)');g.fillRect(0,i,1536,1)
  for(let n=0;n<3;n++){g.fillStyle=rnd()<.5?'#e8a86a1f':'#1a070232';g.fillRect(rnd()*1500,i,rnd()*470,.8)}
 }
 const timber=matte(0xffffff,.49,.04);timber.map=wood.tex
 box(room,1680,61,1870,timber,0,-36,222,true)
 for(const x of [-535,535])for(const z of [-515,508])box(room,72,729,85,alloy,x,-423,z,true)
 const mat=texture(1280,1536)
 {
 const g=mat.g;g.fillStyle='#0f1218';g.fillRect(0,0,1280,1536)
 for(let i=0;i<75000;i++){g.fillStyle=rnd()<.5?'#ffffff06':'#00000018';g.fillRect(rnd()*1280,rnd()*1536,2,2)}
 // Crisp glowing cyan-teal dashed stitched border (@anhguotzan signature speedcubing mat!)
 g.save()
 g.shadowColor='#2cf8e8';g.shadowBlur=12
 g.strokeStyle='#42ffef';g.setLineDash([16,12]);g.lineWidth=4.5
 g.beginPath();g.roundRect(18,18,1244,1500,34);g.stroke()
 g.restore()
 g.setLineDash([]);g.lineWidth=3;g.strokeStyle='#15242d'
 g.beginPath();g.roundRect(30,30,1220,1476,28);g.stroke()
 }
 rounded(room,727,1000,5,24,rubber,0,-2,66,true)
 const textile=matte(0xdde8f2,.94,.01);textile.map=mat.tex
 const carpet=mesh(room,new T.PlaneGeometry(726,999),textile,0,1.85,66);carpet.rotation.x=-pi/2
 const brand=screen(room,180,34,0,2.3,86,768,110,-pi/2)
 const sideLight=new T.PointLight(0x3ad8ff,1.55,680);sideLight.position.set(350,251,160);scene.add(sideLight)
 // Wide dark glass scoreboard with luminous cyan outer rim + gold-bordered challenger nameplate (@anhguotzan!)
 const gate=group(room);gate.position.set(0,351,-530)
 for(const side of [-1,1]){
  box(gate,14,342,16,black,side*236,-181,0,true)
  rounded(gate,66,94,12,12,black,side*236,-350,0,true)
 }
 rounded(gate,628,148,28,28,black,0,0,0)
 rounded(gate,622,142,4,26,ice,0,0,17)
 rounded(gate,612,132,4,22,black,0,0,21)
 const scoreboard=screen(gate,596,122,0,0,25.2,1192,244)
 rounded(gate,356,52,10,9,gold,0,-108,2)
 rounded(gate,348,44,10,7,black,0,-108,5)
 const nameplate=screen(gate,342,40,0,-108,13.4,768,96)
 const console3=group(room);console3.position.set(0,2.1,242)
 rounded(console3,446,128,14,48,black,0,9,0,true)
 rounded(console3,440,122,7,45,alloy,0,20,0,true)
 rounded(console3,430,114,5,43,rubber,0,26,0,true)
 const pads=[],padIcons=[]
 for(const side of [-1,1]){
  const x=side*151
  cylinder(console3,54,8,black,x,30,0)
  cylinder(console3,49,5,rubber,x,35,0)
  const led=lit(0xff3848);pads.push(led)
  const ring=mesh(console3,new T.TorusGeometry(46,2.4,8,64),led,x,38,0);ring.rotation.x=-pi/2
  const ring2=mesh(console3,new T.TorusGeometry(39,1.3,8,64),led,x,38.1,0);ring2.rotation.x=-pi/2
  const pad=screen(console3,60,64,x,38.4,0,144,152,-pi/2)
  pad.write(side,g=>{
   g.translate(72,72);g.scale(side,1);g.strokeStyle='#f2f6fa';g.lineWidth=4.5;g.lineJoin='round'
   for(let j=0;j<4;j++){const h=[58,69,62,48][j];g.beginPath();g.roundRect(-30+j*17,10-h,12,h,6);g.stroke()}
   g.beginPath();g.roundRect(-32,0,66,52,16);g.stroke();g.rotate(-.58);g.beginPath();g.roundRect(-52,-36,15,54,7);g.stroke()
  })
  padIcons.push(pad)
 }
 const bezel=group(console3);bezel.position.set(0,39,0);bezel.rotation.x=-1.25
 rounded(bezel,192,88,22,11,black,0,0,0)
 rounded(bezel,176,74,5,6,alloy,0,0,14)
 const lcd=screen(bezel,156,62,0,0,18,612,248)
 // Authentic Stackmat glowing Red (top) + Green (bottom) status LEDs on left of LCD (@anhguotzan!)
 const ledRed=lit(0xff3038),ledGreen=lit(0x28ff6a)
 mesh(bezel,new T.SphereGeometry(4.6,12,10),ledRed,-82,13,17)
 mesh(bezel,new T.SphereGeometry(4.6,12,10),ledGreen,-82,-13,17)


const stands=[],cubes=[]
 function specimen(parent,width){
  const a=texture(384,384),shell=group(parent)
  const ink=new T.MeshStandardMaterial({map:a.tex,roughness:.24,metalness:.06,emissive:0xffffff,emissiveMap:a.tex,emissiveIntensity:.36})
  box(shell,width,width,width,ink,0,0,0,true)
  return {shell,show(j,clr){
   shell.visible=!!j
   if(!j)return
   const im=Tray.face(j)
   if(this.im===im&&this.n===j.n&&this.clr===clr)return
   this.im=im;this.n=j.n;this.clr=clr
   const g=a.g;g.fillStyle='#10101c';g.fillRect(0,0,384,384)
   if(im)g.drawImage(im,0,0,384,384)
   const n=Math.min(j.n,20)
   for(let k=0;k<=n;k++){
    const p=k*384/n
    g.fillStyle='#080612';g.fillRect(p-3.5,0,7,384);g.fillRect(0,p-3.5,384,7)
    g.fillStyle=clr||'#ff4cb4';g.fillRect(p-1.2,0,2.4,384);g.fillRect(0,p-1.2,384,2.4)
   }
   a.tex.needsUpdate=true
  }}
 }
 for(let i=0;i<4;i++){
  const root=group(room),deck=group(root),led=lit([0xf2c44d,0x9d5cff,0xe845ff,0x2eefff][i])
  const high=i<2,h=high?134:63
  rounded(deck,135,147,h-14,13,black,0,h/2-4,0,true)
  rounded(deck,140,151,5,14,alloy,0,5,0,true)
  rounded(deck,142,154,5,13,led,0,h-10,0,true)
  rounded(deck,139,151,7,13,navy,0,h-3,0,true)
  cylinder(deck,62,4,alloy,0,h+3,0)
  const hoop=mesh(deck,new T.TorusGeometry(60,2.0,6,48),led,0,h+5,0);hoop.rotation.x=pi/2
  const tile=specimen(root,90);tile.shell.position.y=h+50
  const sign=screen(deck,128,high?66:37,0,high?80:27,77,384,high?198:111)
  stands.push({root,led,tile,h,sign,deck})
 }
 // Centre gallery pyramid, each solved cube with glowing neon-pink tile seams!
 for(let i=0;i<6;i++){
  const cube=specimen(room,75)
  cube.shell.position.set([-77,0,77,-38.5,38.5,0][i],39.5+75.2*[0,0,0,1,1,2][i],-244)
  cubes.push(cube)
 }
 const pulse=new T.PointLight(0xff4cb4,0,460);scene.add(pulse)
 const contact=mesh(room,new T.PlaneGeometry(180,164),new T.MeshBasicMaterial({color:0x000000,map:halo.tex,transparent:true,opacity:.84,depthWrite:false}),0,2.5,0)
 contact.rotation.x=-pi/2
function cloth22(g,r){
 const i=r.i,a=r.accent,b=r.light,d=r.deep,f=r.felt
 const w=1280,h=1536
 g.save();g.clearRect(0,0,w,h)
 const rect=(x,y,W,H,c)=>{g.fillStyle=c;g.fillRect(x,y,W,H)}
 const stroke=(p,c,l=4)=>{g.beginPath();for(let j=0;j<p.length;j+=2)g.lineTo(p[j],p[j+1]);g.strokeStyle=c;g.lineWidth=l;g.stroke()}
 const disk=(x,y,R,c,ry=R,angle=0)=>{g.beginPath();g.ellipse(x,y,R,ry,angle,0,pi*2);g.fillStyle=c;g.fill()}
 const arc=(x,y,R,c,l=5,min=0,max=pi*2)=>{g.strokeStyle=c;g.lineWidth=l;g.beginPath();g.arc(x,y,R,min,max);g.stroke()}
 function star(x,y,R,n,c,inner=.5){
  g.beginPath();for(let j=0;j<n*2;j++){const a=pi*j/n-pi/2;g.lineTo(x+cos(a)*R*(j%2?inner:1),y+sin(a)*R*(j%2?inner:1))}
  g.closePath();g.fillStyle=c;g.fill()
 }
 function flower(x,y,R){
  for(let k=0;k<5;k++){const t=k*pi*.4;disk(x+R*.6*cos(t),y+R*.6*sin(t),R*.48,'#fff6eb')}
  disk(x,y,R*.39,'#ffb049')
 }
 function bunny(x,y,R){
  g.save();g.translate(x,y);g.scale(R/50,R/50)
  for(let k of [-1,1]){
   disk(k*24,-38,14,'#fff9f1',40,k*.23);disk(k*24,-38,8,'#ffb4cb',30,k*.23)
  }
  disk(0,0,51,'#fff9f1',40)
  for(let k of [-1,1]){
   disk(k*18,-3,4.6,'#713249',6.5);disk(k*30,8,7,'#ff9eb5',4.5);arc(k*5,8,5,'#713249',2,0,pi)
  }
  disk(0,4,4,'#9c455e',2.6);flower(30,-32,13);g.restore()
 }
 rect(0,0,w,h,f)
 if(i===0||i===7){
  const spacing=i?44:80
  for(let j=0;j<1600;j+=spacing*2){
   rect(j,0,spacing,h,'#fff7e934');rect(0,j,w,spacing,'#fff7e934')
   if(i){rect(j,0,6,h,'#af1c38a1');rect(0,j,w,6,'#af1c38a1')}
  }
 }
 if([1,2,6,9].includes(i))for(let y=0;y<h+80;y+=36)for(let x=-(y%72?45:0);x<w+60;x+=90){
  for(let r of [23,33,43])arc(x,y,r,b+'4a',3,pi,2*pi)
 }
 if(i===3||i===8){
  for(let n=0;n<13;n++){g.save();g.translate(640,760);g.rotate(n*.22);g.scale(1,.55);arc(0,0,460+n*8,b+'5d',3);g.restore()}
  for(let j=0;j<170;j++)star(rnd()*w,rnd()*h,3+rnd()*15,4,b+'af',.26)
 }
 if(i===5){
  for(let j=0;j<31;j++){stroke([40*j,0,40*j,1536],j%4?b+'3c':b+'76',2);stroke([0,50*j,w,50*j],a+'54',2)}
  for(let k of [-1,1])for(let j=0;j<3;j++){const x=640+k*(460-j*24);stroke([x,1536,x,1110,x-k*123,987,x-k*123,727,x,604,x,0],j===1?a:b,5)}
 }
 if(i===11){
  for(let k of [-1,1]){for(let n=0;n<45;n++)for(let j=0;j<3;j++)if((n+j)%2===0)rect(623+k*(423+j*34),n*34,34,34,'#f3ebdfd5')
   rect(640+k*394,0,19,h,a);rect(640+k*354,0,6,h,b)}
  for(let y=0;y<h;y+=178)stroke([572,y,640,y-60,708,y],a+'5f',17)
 }
 for(let k of [-1,1])for(let n=0;n<8;n++){
  const x=640+k*(482+41*sin(n*2.5)),y=n*199+83
  if(i===0){if(n%2)bunny(x,y,74);else flower(x,y,38);flower(x-k*143,y+75,22)}
  if(i===1){arc(x,y,44,b,7);arc(x,y,31,b,4);for(let h=0;h<8;h++)stroke([x+36*cos(pi*h/4),y+36*sin(pi*h/4),x+58*cos(pi*h/4),y+58*sin(pi*h/4)],b,9)}
  if(i===2)star(x,y,70,9,n%2?'#ffa038':'#ffd7a4',.35)
  if(i===4){
   g.save();g.translate(x,y);g.rotate(k*(n%2?-.7:.7))
   for(let h=0;h<7;h++)for(let e of [-1,1])disk(31*e,h*24-88,48-h*2,n%2?a+'ac':'#e1d55faf',11,e*.51)
   stroke([0,-105,0,112],b,3);g.restore()
  }
  if(i===6){star(x,y,62,5,b,.57);for(let f=0;f<5;f++)arc(x+85*cos(f*2.2),y+62*sin(f*2.2),6+f*2,a,3)}
  if(i===7){for(let j=0;j<6;j++){g.save();g.translate(x,y);g.rotate(pi*j/3);stroke([0,0,0,76],a,7);stroke([-21,59,0,38,21,59],a,6);g.restore()}}
  if(i===8){star(x,y,80,8,b,.34);disk(x,y,31,f);star(x,y,24,4,b)}
  if(i===9){disk(x,y,39,'#d64630',56);for(let R of [8,19,31]){g.beginPath();g.ellipse(x,y,R,56,0,0,2*pi);g.strokeStyle=a;g.lineWidth=3;g.stroke()}rect(x-19,y+52,38,8,a);rect(x-2,y+60,5,37,a)}
 }
 if(i===10)for(let n=0;n<110;n++){const x=rnd()*1280,y=rnd()*1536;star(x,y,21+rnd()*30,5,[a,b,'#ff89bd','#fff2fe'][n%4],.61)}
 // The bigger foreground motif is outside the play area.
 if(i===0){bunny(640,1327,149);flower(399,1327,45);flower(879,1327,45)}
 g.lineWidth=2;for(let j=0;j<1536;j+=5)stroke([0,j,1280,j],j%2?'#ffffff10':'#00000010',2)
 for(let j=0;j<23000;j++)rect(rnd()*w,rnd()*h,2,3,j%2?'#ffffff21':'#00000018')
 for(let j of [0,1,2]){
  g.beginPath();g.roundRect(10+13*j,10+13*j,1260-26*j,1516-26*j,42)
  g.lineWidth=j===0?12:j===1?4:2;g.strokeStyle=j===0?d:b;g.setLineDash(j===1?[12,7]:[]);g.stroke()
 }
 g.restore()
}

const fine=texture(1280,1536),land=screen(room,1880,1240,0,319,-1490,1024,680)
 const backing=lit('#102137')
 const backingWall=box(room,6600,4200,20,backing,0,0,-1510)
 const oak=texture(1024,768)
 const inkMaterials=[alloy,navy,black,rubber,trim,hemi,sun,sideLight,timber,textile]
 const original=inkMaterials.map(m=>m.color.clone())
 const spare=[]
 for(const st of stands)for(const item of st.deck.children)if(item!==st.sign.item)spare.push(item)
 let prevStyle=-1,decor=null,motion=[],extras=[]
 function refreshWorld(r,t){
  const i=r.i,modern=i!=null
  const changed=r.id!==prevStyle
  if(changed){
   prevStyle=r.id;classic.visible=!modern;land.item.visible=backingWall.visible=modern
   if(decor){
    for(const e of [decor,...extras]){
     e.traverse(c=>{c.geometry?.dispose();if(c.material&&!c.material._shared)c.material.dispose()})
     e.removeFromParent()
    }
    decor=null;motion=[];extras=[]
   }
   for(const item of spare)item.visible=!modern
   for(const c of inkMaterials)c._shared=true
   for(const st of stands)st.led._shared=true
   if(!modern){
    inkMaterials.forEach((m,j)=>m.color.copy(original[j]))
    timber.map=wood.tex;textile.map=mat.tex
    scene.background.set(0x081323);scene.fog.color.set(0x102137)
    gate.scale.setScalar(1)
   }else{
    decor=group(room)
    const acc=matte(r.accent,.44,.07),cedar=matte(r.wood,.51,.08),rail=matte(r.rail,.38,.12)
    const tone=matte(r.deep,.6,.06),soft=matte(r.light,.4,.1),foil=matte('#eeb255',.32,.46)
    const glow=lit(r.light),neon=lit(r.accent),chalk=matte('#fff4e7',.6,.02)
    const playful=i===0||i===10,night=[3,5,7,9,11].includes(i)
    backing.color.set(r.deep);scene.background.set(r.deep);scene.fog.color.set(r.deep)
    inkMaterials.forEach((m,j)=>m.color.set([r.rail,r.felt,playful?r.rail:r.deep,r.deep,r.rail,night?'#ebeaff':'#fffaff',night?'#ffdbda':'#fff2e4',r.accent,'#ffffff','#ffffff'][j]))
    seed=774+i*1987
    cloth22(fine.g,r);fine.tex.needsUpdate=true;textile.map=fine.tex
    const g=oak.g;g.fillStyle=r.wood;g.fillRect(0,0,1024,768)
    for(let j=0;j<8700;j++){
     g.fillStyle=j%2?'#fff9df0d':'#0800230e';g.fillRect(rnd()*1050-130,rnd()*768,20+rnd()*180,1.3)
    }
    for(let j=0;j<768;j+=99){g.fillStyle='#25142643';g.fillRect(0,j,1024,1.5)}
    oak.tex.needsUpdate=true;timber.map=oak.tex
    gate.scale.setScalar(i===5||i===11?1.09:i===0||i===10?.965:1)
    const sphere=(parent,x,y,z,rx,ry,rz,m,rot=0)=>{
     const b=mesh(parent,new T.SphereGeometry(1,18,12),m,x,y,z);b.scale.set(rx,ry,rz);b.rotation.z=rot;return b
    }
    const beam=(p,A,B,w,m)=>{
     let a=new V(...A),b=new V(...B),v=b.clone().sub(a),c=a.add(b).multiplyScalar(.5)
     const obj=box(p,w,v.length(),w,m,c.x,c.y,c.z);obj.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return obj
    }
    const star=(par,x,y,z,r,m,n=5)=>{
     const s=new T.Shape()
     for(let k=0;k<2*n;k++){const a=pi*k/n+pi*.5,w=r*(k%2?.57:1);s[k?'lineTo':'moveTo'](w*cos(a),w*sin(a))}
     s.closePath()
     return mesh(par,new T.ExtrudeGeometry(s,{bevelSize:r*.056,bevelThickness:2,bevelSegments:2,depth:5}),m,x,y,z)
    }
    const haloRing=(par,x,y,z,r,w,m)=>mesh(par,new T.TorusGeometry(r,w,8,64),m,x,y,z)
    const extra=parent=>{const a=group(parent);extras.push(a);return a}
    const top=extra(gate)
    const left=-640,right=640
    // Deep jambs, sill and side walls at different depths from the outside view.
    for(const k of [-1,1]){
     box(decor,1160,1860,95,rail,1197*k,350,-1060)
     box(decor,70,1920,3860,cedar,954*k,420,-158)
     box(decor,65,1490,119,cedar,631*k,411,-1010)
     box(decor,12,1350,23,neon,604*k,411,-945)
     for(let n=0;n<8;n++)box(decor,19,1620,20,n%2?tone:cedar,k*(680+33*n),387,-996)
     for(let n=0;n<3;n++){
      box(decor,211,21,920,rail,k*907,32+297*n,-160)
      box(decor,9,6,906,glow,k*801,24+297*n,-160)
      for(let h=0;h<5;h++){
       const y=108+297*n,z=-532+h*174
       if(playful){
        const x=k*875
        sphere(decor,x,y,z,61,59,68,h%2?acc:chalk)
        for(let l of [-1,1]){
         sphere(decor,x,y+59,z+l*33,24,43,22,h%2?acc:chalk)
         sphere(decor,x-k*57,y+4,z+l*19,6,8,6,tone)
         sphere(decor,x-k*53,y-13,z+l*32,7,5,10,acc)
        }
        sphere(decor,x-k*61,y-6,z,4,5,5,tone)
       }else{
        const b=mesh(decor,new T.IcosahedronGeometry(37+25*rnd()),h%2?foil:acc,k*866,y,z)
        b.rotation.set(rnd(),rnd(),rnd())
       }
      }
     }
    }
    box(decor,1680,308,65,tone,0,-126,-1060)
    box(decor,1610,48,181,rail,0,24,-1002)
    box(decor,1570,6,10,glow,0,42,-909)
    if(i===0||i===10){
     // Pleated curtains gathered with ribbon. A scalloped fabric pelmet and molded clock.
     for(let k of [-1,1]){
      for(let n=0;n<7;n++){
       const curtain=n%2?acc:rail,x=k*(488+n*32)
       sphere(decor,x,622,-930-15*cos(n),41,484,42,curtain,k*.29)
       sphere(decor,x+k*12,188,-932-15*cos(n),39,172,42,curtain,-k*.47)
      }
      sphere(decor,k*624,299,-879,108,29,62,soft)
      for(let u of [-1,1])sphere(decor,k*578+40*u,299,-807,48,36,28,acc,.43*u)
      sphere(decor,k*578,299,-780,25,25,25,soft)
      if(i===0){
       for(let d of [-1,1]){
        sphere(top,k*206+d*30,102,1,27,64,18,chalk,-d*.19)
        sphere(top,k*206+d*30,104,16,14,48,7,acc,-d*.19)
       }
       for(let d of [-1,1])sphere(top,k*308+28*d,43,22,32,24,14,acc,d*.48)
       sphere(top,k*308,43,35,15,15,10,soft)
      }else{
       for(let j=0;j<2;j++){
        const x=k*(235+j*57),y=91+j*21
        box(top,8,88,8,chalk,x,y-35,0)
        sphere(top,x,y,3,38,38,14,j?soft:rail)
        for(let q=0;q<8;q++)sphere(top,x+20*sin(q*.79),y+20*cos(q*.79),14,6,14,4,acc,-q*.79+.5)
       }
      }
     }
     for(let j=-7;j<=7;j++){
      const y=825+45*cos(j*.67)
      sphere(decor,j*96,y,-951,68,144,66,j%2?acc:rail)
      sphere(decor,j*96,y-146,-951,15,15,15,chalk)
     }
     for(let j=-4;j<4;j++){
      const x=j*132+65,y=734-78*cos(x*.007)
      cylinder(decor,2,914-y,soft,x,(y+914)/2,-866)
      const charm=star(decor,x,y,-865,18+6*cos(j),glow)
      motion.push(time=>charm.rotation.y=.65*sin(time*1.5+j))
     }
     for(let j=-7;j<=7;j++)sphere(top,j*41,-67,1,25,17,12,acc)
     rounded(top,642,160,12,41,acc,0,0,-20)
     for(let j=-6;j<=6;j++)if(Math.abs(j)<4)star(top,j*40,78+9*cos(j*.92),6,11,soft)
    }
    if(i===1||i===4||i===7){
     const lines=i===1?[-414,414]:i===7?[-393,0,393]:[-465,-246,246,465]
     for(let x of lines)box(decor,i===4?17:30,1260,36,rail,x,484,-1112)
     for(let y of (i===1?[594]:i===7?[410,766]:[685]))box(decor,1440,23,44,rail,0,y,-1111)
     if(i===4)for(let k=-3;k<4;k++)beam(decor,[0,650,-1088],[k*218,968,-984],14,rail)
     for(let k of [-1,1]){
      if(i===1){
       haloRing(top,k*315,0,0,48,11,chalk)
       for(let j=0;j<8;j++)box(top,10,22,20,j%2?acc:foil,k*315+49*sin(j*pi/4),49*cos(j*pi/4),0).rotation.z=-j*pi/4
       beam(decor,[k*530,940,-921],[k*660,304,-919],36,chalk)
       const hull=mesh(decor,new T.ConeGeometry(90,240,3),chalk,k*520,194,-937);hull.rotation.z=-.085*k
       sphere(decor,k*520,86,-929,109,28,52,acc)
      }else if(i===4){
       for(let j=0;j<6;j++){
        const x=k*(363+j*48)
        const n=6+Math.floor(rnd()*14)
        beam(decor,[x,920,-930],[x,920-n*31,-930],6,rail)
        for(let u=0;u<n;u++)sphere(decor,x+21*(u%2?1:-1),918-u*31,-922+rnd()*12,11+rnd()*7,21+rnd()*26,8,[rail,acc,cedar,rail][u%4],(u%2?-1:1)*(.34+.74*rnd()))
       }
       for(let j=0;j<8;j++)sphere(top,k*(266+11*j),63+29*sin(j*.64),2,19,32,8,j%2?acc:rail,-k*(j*.41))
      }else{
       for(let n=0;n<9;n++)sphere(top,k*34*n,75,0,35,12+6*sin(n),20,chalk)
       star(top,k*318,5,10,49,glow,7)
       for(let n=0;n<4;n++)mesh(decor,new T.ConeGeometry(92-n*14,210,22),n%2?chalk:rail,k*529,149+n*54,-909)
      }
     }
    }
    if(i===2||i===9){
     for(let k of [-1,1]){
      for(let j=0;j<5;j++)box(decor,12,1300,24,cedar,k*(441+j*41),560,-948)
      for(let j=0;j<14;j++)box(decor,207,10,28,cedar,k*534,81+j*66,-945)
      for(let j=0;j<(i===9?3:1);j++){
       const x=k*(386+j*117),y=i===2?637:564+109*sin(j*1.4+k),z=-794-j*55
       const lantern=group(decor);lantern.position.set(x,y+298,z)
       cylinder(lantern,3,494,cedar,0,-51,0)
       sphere(lantern,0,-298,0,65,101,65,j===1?glow:rail)
       for(let n=-3;n<=3;n++)cylinder(lantern,4+63*Math.sqrt(1-(n*.27)**2),4,foil,0,-298+n*27,0)
       cylinder(lantern,32,16,foil,0,-393,0);cylinder(lantern,11,78,acc,0,-439,0)
       motion.push(time=>lantern.rotation.z=.042*sin(time*1.32+x))
      }
      if(i===2){
       beam(top,[0,130,0],[k*313,86,0],21,tone)
       beam(top,[k*299,85,0],[k*361,115,0],19,tone)
       beam(top,[0,117,0],[k*308,74,0],7,glow)
       for(let j=0;j<8;j++)box(top,21,20+j*5,16,rail,k*(300-j*38),70+j*2,0)
      }else{
       for(let n=0;n<3;n++)box(top,713-n*60,9,34,n%2?foil:rail,0,75+n*9,0)
       for(let n=0;n<5;n++)box(top,12,27,22,foil,k*(240+n*19),70,4)
      }
     }
    }
    if(i===3||i===6){
     for(let j=0;j<4;j++){
      const a=haloRing(decor,0,400,-986,645+36*j,j%2?6:34,[rail,neon,tone,glow][j])
      a.scale.y=i===6?.72:.89
     }
     for(let n=0;n<26;n++){const phi=n*2*pi/26;sphere(decor,645*cos(phi),400+465*sin(phi),-951,10,10,10,glow)}
     for(let k of [-1,1]){
      if(i===3){
       const planet=group(top);planet.position.set(k*293,71,18)
       sphere(planet,0,0,0,39,39,39,acc)
       const belt=haloRing(planet,0,0,0,55,6,glow);belt.rotation.set(1.09,k*.4,.21)
       for(let j=0;j<3;j++)star(top,k*(146+j*37),97+15*sin(j*3.4),0,15-j*3,neon,4)
      }else{
       star(top,k*307,48,14,48,soft)
       for(let j=0;j<4;j++)sphere(top,k*(178+24*j),83+17*sin(j*1.9),-2,10,10,10,chalk)
      }
     }
    }
    if(i===8){
     for(let k of [-1,1]){
      for(let j of [0,1]){
       const x=k*(459+151*j)
       cylinder(decor,53,1040,chalk,x,419,-1053)
       for(let h of [74,117,681,705,746])cylinder(decor,h===705?85:67,28,foil,x,h,-1053)
      }
      for(let n=0;n<6;n++)sphere(top,k*(315+n*9),-28+n*17,4,34+n*4,11,12,n%2?soft:foil,.13*k*n)
     }
     for(let n=-2;n<=2;n++){const h=39+12*(2-Math.abs(n));star(top,n*35,88,0,h,rail,4);sphere(top,n*35,88+h,0,9,9,9,glow)}
     box(top,166,21,17,foil,0,76,0)
    }
    if(i===5||i===11){
     for(let k of [-1,1]){
      for(let n=0;n<3;n++){
       beam(decor,[k*(330+63*n),964,-904],[k*(630+63*n),440,-904],n===1?16:35,n===1?glow:tone)
       beam(decor,[k*656,440,-904],[k*495,0,-904],n===1?16:35,n===1?neon:tone)
      }
      for(let j=0;j<3;j++)box(top,18,84,20,j%2?glow:neon,k*(331+j*26),3,0).rotation.z=-.48*k
     }
     if(i===11)for(let j=-2;j<=2;j++){
      sphere(top,j*48,93,0,24,24,23,tone)
      sphere(top,j*48,93,13,17,17,16,neon)
     }
     else for(let k of [-1,1])box(top,510,5,18,k===1?neon:glow,0,k*77,0)
    }
    // Geometry changes on the podium keep the exact original landing surface.
    for(const {deck,led,h} of stands){
     const body=extra(deck)
     if(r.deck===0){
      cylinder(body,65,h-17,rail,0,h/2-2,0)
      cylinder(body,72,10,acc,0,6,0)
      for(let n=0;n<12;n++)sphere(body,63*cos(n*pi/6),h-12,63*sin(n*pi/6),12,12,12,n%2?soft:acc)
      cylinder(body,74,9,acc,0,h-5,0)
      rounded(body,134,h>90?70:40,9,16,acc,0,h>90?80:27,69)
     }else if(r.deck===1){
      cylinder(body,57,h-10,rail,0,h/2,0)
      for(let n=0;n<9;n++)cylinder(body,6,h-15,soft,55*cos(n*.698),h/2,55*sin(n*.698))
      for(let y of [5,14,h-12,h-4])cylinder(body,65,8,y>h-8?rail:cedar,0,y,0)
      rounded(body,135,h>90?70:42,16,9,rail,0,h>90?80:27,63)
     }else{
      const sharp=r.deck===3
      rounded(body,128,136,h-16,sharp?4:9,tone,0,h/2,0,true)
      for(let n of [4,h-5])rounded(body,144,152,9,sharp?4:9,rail,0,n,0,true)
      for(let k of [-1,1]){
       box(body,6,h-12,126,sharp?neon:cedar,65*k,h/2,0)
       box(body,5,h-12,6,sharp?glow:rail,66*k,h/2,68)
      }
      rounded(body,133,h>90?72:41,4,4,rail,0,h>90?80:27,72)
     }
     cylinder(body,64,4,rail,0,h+3,0)
     haloRing(body,0,h+5,0,61,2,led).rotation.x=pi/2
    }
    // Motes live between window panes and timer. Reuse one dynamic buffer.
    const parts=64,arr=new Float32Array(parts*3),geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.BufferAttribute(arr,3))
    const puff=new T.Points(geom,new T.PointsMaterial({map:halo.tex,opacity:.8,depthWrite:false,transparent:true,size:i===7?21:i===6?39:29,color:i===0?'#ff69a6':r.light,blending:night?T.AdditiveBlending:T.NormalBlending}))
    puff.frustumCulled=false;decor.add(puff)
    motion.push(sec=>{
     for(let n=0;n<parts;n++){
      arr[n*3]=sin(n*194.87)*640+32*sin(n+sec*.55)
      arr[n*3+1]=96+((n*243.37+(i===7||i===0?-1:1)*sec*(14+n%8*5))%760+760)%760
      arr[n*3+2]=-961+(n*57)%213
     }
     geom.attributes.position.needsUpdate=true
    })
   }
  }
  if(modern){
   const photo=Tray.picture('vista'+(1+Math.floor(i/6))+'.webp')
   land.write((photo?'ok':'wait')+i,(g,w,h)=>{
    g.fillStyle=r.deep;g.fillRect(0,0,w,h)
    if(photo){
     const a=photo.width/2,b=photo.height/3
     g.drawImage(photo,(i%2)*a+4,(Math.floor(i/2)%3)*b+4,a-8,b-8,0,0,w,h)
    }
   })
   for(const f of motion)f(t)
  }
 }

 let plane,overlay,overlayW=0,overlayH=0
 return function update(o,canvas,t){
  const {clock,owner,job,items,shelf,record,nums,studio,diagonal}=o.env
  refreshWorld(studio,t)
  const str=clock
  rim.color.set(studio.light);ice.color.set(studio.accent)
  gate.visible=true
  scoreboard.write([str,job?.n,record,studio.id,o.done,o.env.vi].join('|'),(g,w,h)=>{
   const classicDark=studio.i==null
   g.fillStyle=classicDark?'#04080f':studio.deep;g.fillRect(0,0,w,h)
   if(classicDark){
    // @anhguotzan wide dark glass scoreboard: bold cyan 3x3 left, huge white 7-seg center, amber BEST right!
    label(g,nums,142,124,92,235,'#72f2ff',900)
    label(g,'BEST',1010,56,42,220,'#ffbe3b',900)
    if(record)Arena.digits(g,record,1010,136,78,'#ffcf64','#1c1712',225,8)
    else label(g,'–.––',1010,136,68,204,'#ffcf85')
    Arena.digits(g,str,592,122,178,o.done?'#ffffff':'#f8fcff','#101822',540,14)
   }else{
    g.fillStyle=studio.accent+'77';g.fillRect(261,26,3,176);g.fillRect(842,26,3,176)
    label(g,o.env.vi?'CỠ KHỐI':'SIZE',127,55,36,218,studio.accent)
    label(g,nums,127,136,79,227,studio.light,850)
    label(g,o.env.vi?'KỶ LỤC':'BEST',986,55,36,222,studio.light)
    if(record)Arena.digits(g,record,983,137,64,'#ffcd72','#231c1a',214,6)
    else label(g,'–.––',986,134,64,204,'#ffcf85')
    Arena.digits(g,str,551,112,156,o.done?'#87ffda':'#fffbdf','#111e24',504,11)
   }
  })
  const avPic=job?Tray.face(job):null
  nameplate.write(owner+studio.id+(avPic?'1':'0'),(g,w,h)=>{
   const classicDark=studio.i==null
   g.fillStyle=classicDark?'#0b0e15':studio.deep;g.fillRect(0,0,w,h)
   if(classicDark&&avPic){
    g.save();g.beginPath();g.arc(62,h/2,34,0,pi*2);g.clip();g.drawImage(avPic,28,h/2-34,68,68);g.restore()
    g.strokeStyle='#f0c45c';g.lineWidth=4;g.beginPath();g.arc(62,h/2,34,0,pi*2);g.stroke()
    label(g,owner,w/2+26,h/2+2,56,w-140,'#fff6dc',850)
   }else{
    label(g,owner,w/2,h/2,64,w-44,studio.light)
   }
  })
  lcd.write(str,g=>{g.fillStyle='#a8c6ac';g.fillRect(0,0,612,248);Arena.digits(g,str,302,124,176,'#0f2424','#92b296',552,0)})
  brand.write(studio.id+o.env.host,g=>label(g,o.env.host,384,52,78,745,studio.i===0||studio.i===10?studio.deep:studio.light,760))
  // Stackmat LED & dual-ring feedback: cyan when hands rest/stop on timer, crimson-red when hands lift/uncover!
  const padsCovered=o.q<.38
  for(let i=0;i<2;i++)pads[i].color.set(padsCovered?0x2ceeff:0xff3546)
  ledRed.color.set(o.q>.52&&!o.done?0x45181b:0xff3038)
  ledGreen.color.set(o.q>.52||o.done?0x28ff6a:0x143d22)
  const classicDark=studio.i==null
  const classicColors=['#f2c44d','#9d5cff','#e845ff','#2eefff']
  const classicLabels=['7×7','9×9','03','04']
  for(let i=0;i<4;i++){
   const {root,tile,sign,led,h}=stands[i],slot=o.docks[i],j=items[i]
   root.position.set(slot.x,2,slot.z);root.rotation.y=slot.yaw
   const color=classicDark?classicColors[i]:(j?Themes.get(j,'rack').accent:'#7097a4')
   led.color.set(color)
   const a=o.carry&&o.index===i
   const retiring=a&&!o.seated?o.retire:0
   tile.show(j,classicDark?'#ff4cb4':color)
   tile.shell.scale.setScalar(Math.max(.001,1-retiring))
   tile.shell.position.y=h+50-45*retiring
   // Slowly spin the flanking front display pedestal cubes like @anhguotzan!
   if(i>=2&&tile.shell.visible)tile.shell.rotation.y=t*.45*(i===2?1:-1)
   if(a&&(o.seated&&o.alpha>.035||!o.seated&&retiring>.99))tile.shell.visible=false
   const n=j?'@'+j.nick:(classicDark?classicLabels[i]:'0'+(i+1))
   sign.write(studio.id+'_'+n+color+j?.n,(g,w,h)=>{
    g.fillStyle=classicDark?'#090d14':studio.deep;g.beginPath();g.roundRect(0,0,w,h,studio.deck===0?36:13);g.fill()
    label(g,n,w/2,h>120?62:51,55,w-22,classicDark&&!j?'#8e9db0':'#e6f5ff')
    if(h>120&&j)label(g,j.n+'×'+j.n,w/2,143,48,w-16,color)
   })
  }
  cubes.forEach((cube,i)=>cube.show(shelf[i],classicDark?'#ff4cb4':(shelf[i]?Themes.get(shelf[i],'rack').accent:'#97acc9')))
  const loc=o.loc
  pulse.color.set(o.tint);pulse.position.set(loc.x,loc.y+45,loc.z+54)
  pulse.intensity=o.env.job&&o.charge?o.charge.level*1.1+o.charge.pulse*1.5:0
  contact.position.set(loc.x+7,2.6,loc.z-7)
  contact.material.opacity=job?.n?.96*(1-o.rise)*(1-o.move):0
  // A transparent effect sheet is positioned behind the handheld object, in view space.
  // WebGL 2 keeps immutable texture dimensions. Replace the GPU image on a
  // mini/full transition or resolution change, reusing the mesh and material.
  if(!overlay||overlayW!==canvas.width||overlayH!==canvas.height){
   const tex=new T.CanvasTexture(canvas);tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
   if(overlay){
    overlay.material.map.dispose()
    overlay.material.map=tex
   }else{
    overlay=mesh(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),0,0,0)
    overlay.frustumCulled=false;overlay.renderOrder=-3
   }
   overlayW=canvas.width;overlayH=canvas.height
  }
  overlay.visible=!!job&&!o.carry&&Math.abs(diagonal)<.18
  if(overlay.visible){
   const z=Math.max(265,o.eyeDepth+92)
   overlay.material.map.needsUpdate=true
   overlay.quaternion.copy(view.quaternion)
   overlay.position.set(0,o.cy*z/o.focal,-z).applyQuaternion(view.quaternion).add(view.position)
   overlay.scale.set(o.vwidth*z/o.focal,o.vheight*z/o.focal,1)
   overlay.material.opacity=.77
  }
 }
}
const LoftCamera=(()=>{
 const T=THREE,pi=Math.PI,ref=new T.PerspectiveCamera(360/pi*Math.atan(640/1080),9/16,6,5200)
 const ease=Cut.ease,lerp=(a,b,q)=>a+(b-a)*q
 return function stage(o,j,m,t,p,s,positions){
  const u=m?.enter||0,h=m?.show??-1
  const rise=o.rise= ease(.51,.971,u)*(1-(j&&!j.slip?ease(.735,1.065,h):ease(0,.36,m?.putDown||0)))
  const show=o.present*ease(.01,.9,rise)
  const angle=Number(document.getElementById('cameraAngle')?.value||0)*pi/180
  // Dramatic @anhguotzan close-up zoom-in showcase safely in front of the camera lens (eyeDepth >= 245, ZERO near-plane clipping!)
  const side=angle,dist=1130+Math.abs(side)*570-18*rise-52*show
  const eye=new T.Vector3(Math.sin(side)*dist,675+Math.abs(side)*265-16*rise-14*show,Math.cos(side)*dist-70)
  ref.position.copy(eye)
  ref.lookAt(0,0+20*rise+68*show,-65+25*show)
  const f=o.layout
  const center=640*f.zoom+f.dy-640-10*rise-16*show
  ref.zoom=f.zoom
  ref.updateProjectionMatrix()
  ref.projectionMatrix.elements[9]=center/640
  ref.projectionMatrixInverse.copy(ref.projectionMatrix).invert()
  o.cy=center;o.focal=1080*f.zoom
  ref.updateMatrixWorld(true)
  o.camera=ref
  // Platform top elevations include the platter and the mat, plus half a cube.
  const slots=o.docks=positions.map(([x,y],i)=>{
   const sign=i%2?1:-1
   return {x:sign*((i<2?226:320)+(Math.abs(x-360)-(i<2?177:288))*.22),z:(i<2?-385:-127)+(y-(i<2?376:462))*.62,y:i<2?186:115,yaw:-sign*(i<2?.18:.235)}
  })
  const dest=slots[o.index],k=o.move,b=o.stage
  const offset=o.x-360,hold=rise*(1-show)
  o.radius=40+5*(rise+(1-rise)*k)+4*show
  const z=lerp(5+552*rise+248*show,dest.z,k)+38*o.height
  const y=lerp(2+o.radius+358*rise+142*show,dest.y,ease(.231,.595,b))+120*o.height+32*Math.sin(Math.PI*k)
  const x=lerp(offset*hold,dest.x,k)+Math.sin(pi*k)*o.dir*14
  o.loc=new T.Vector3(x,y,z)
  const world=o.loc.clone().project(ref)
  o.x=360*(1+world.x);o.y=640*(1-world.y);o.eyeDepth=Math.max(120,-o.loc.clone().applyMatrix4(ref.matrixWorldInverse).z);o.size=o.radius*o.focal/o.eyeDepth
  o.rx=(-.357*rise-.185*show)
  o.ry=lerp(-.04*(1-rise)+.021*o.lean,dest.yaw,k)
  o.rz*=o.carry?1:rise
  return side
 }
})()

