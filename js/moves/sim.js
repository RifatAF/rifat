// 3D-движок упражнений BodyPassport: одна анатомичная модель, позы задаются в exercises.js.
// createSim(canvas,{base}) → {load(id), setError(v), setMuscles(v), view(k), tick(dt), renderAt(t), ...}. Работает на three 0.160 (приложение) и 0.180 (рендер роликов).
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EX} from './home.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),D=Math.PI/180;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*t*(t*(t*6-15)+10);
export async function createSim(canvas,opt={}){
const base=opt.base||'';
/* ---------- сцена ---------- */
const R=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:!!opt.capture});
R.setPixelRatio(opt.dpr||Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.02;
const S=new THREE.Scene(),BG=new THREE.Color('#4273c0');S.background=BG;S.fog=new THREE.Fog(BG,3,7.5);
const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(R),.04).texture;S.environmentIntensity=.42;
const cam=new THREE.PerspectiveCamera(30,1,.1,40),ctl=new OrbitControls(cam,R.domElement);
Object.assign(ctl,{enableDamping:true,enablePan:false,minDistance:1.2,maxDistance:8,maxPolarAngle:88*D});
const key=new THREE.DirectionalLight('#fff0df',2.9);key.position.set(1.6,3.2,1.2);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-1.35,right:1.35,top:1.35,bottom:-1.35,near:.5,far:8});key.shadow.radius=6;key.shadow.bias=-.0004;key.shadow.normalBias=.012;
const rim=new THREE.DirectionalLight('#dbe6ff',1.15);rim.position.set(-2.5,1.8,-1.8);
const fill=new THREE.DirectionalLight('#ffe2cf',.5);fill.position.set(2.5,.7,2);
S.add(key,rim,fill,new THREE.HemisphereLight('#dfe9ff','#5b6f9b',.55));
/* тени контакта: капсулы тела затеняют пол */
const CAP=11,capA=Array.from({length:CAP},()=>new THREE.Vector4()),capB=Array.from({length:CAP},()=>V());
const occl=m=>{m.onBeforeCompile=s=>{s.uniforms.cA={value:capA};s.uniforms.cB={value:capB};
 s.vertexShader='varying vec3 wP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=`varying vec3 wP;uniform vec4 cA[${CAP}];uniform vec3 cB[${CAP}];
 float occ(){float o=1.;for(int i=0;i<${CAP};i++){vec3 a=cA[i].xyz,d=cB[i]-a;float t=clamp(dot(wP-a,d)/dot(d,d),0.,1.);vec3 v=a+d*t-wP;float l=length(v),r=cA[i].w;o*=1.-.8*clamp(v.y/l,0.,1.)*min(1.,r*r/(l*l));}return o;}
 `+s.fragmentShader.replace('#include <aomap_fragment>','float oc=occ();reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.45);')};return m};
const floor=new THREE.Mesh(new THREE.CircleGeometry(14,64).rotateX(-Math.PI/2),occl(new THREE.MeshStandardMaterial({color:'#2f5da8',roughness:.9})));floor.position.y=-.016;floor.receiveShadow=true;S.add(floor);
const tex=(w,h,f,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
const bump=tex(64,64,(g,w,h)=>{g.fillStyle='#999';g.fillRect(0,0,w,h);for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8){g.fillStyle=(i+j)/8&1?'#777':'#bbb';g.beginPath();g.arc(i+4,j+4,3,0,7);g.fill()}},9,26);
const rr=new THREE.Shape(),mw=.36,ml=1.02,c=.035;rr.moveTo(-mw+c,-ml);rr.lineTo(mw-c,-ml);rr.quadraticCurveTo(mw,-ml,mw,-ml+c);rr.lineTo(mw,ml-c);rr.quadraticCurveTo(mw,ml,mw-c,ml);rr.lineTo(-mw+c,ml);rr.quadraticCurveTo(-mw,ml,-mw,ml-c);rr.lineTo(-mw,-ml+c);rr.quadraticCurveTo(-mw,-ml,-mw+c,-ml);
const mg=new THREE.ExtrudeGeometry(rr,{depth:.012,bevelSize:.003,bevelThickness:.002,bevelSegments:3,curveSegments:10}).rotateX(-Math.PI/2);mg.translate(0,-.014,0);
const mat=new THREE.Mesh(mg,occl(new THREE.MeshStandardMaterial({fog:false,color:'#e3e6ea',roughness:.92,bumpMap:bump,bumpScale:.6})));mat.receiveShadow=mat.castShadow=true;S.add(mat);bump.repeat.set(16,16);

/* ---------- шейдеры ---------- */
const U={act0:{value:new THREE.Vector4()},act1:{value:new THREE.Vector4()},act2:{value:new THREE.Vector4()},str0:{value:new THREE.Vector4()},str1:{value:new THREE.Vector4()},str2:{value:new THREE.Vector4()},calf:{value:new THREE.Vector2()},sp:{value:[0,1,2].map(()=>new THREE.Vector4(0,-99,0,1))},spK:{value:new THREE.Vector3()},side:{value:0},absB:{value:0},hipK:{value:0},ball:{value:new THREE.Vector4(0,-99,0,.33)},gnd:{value:0},mus:{value:1},breath:{value:0}};
const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
function patch(m,kind){m.fog=false;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);const mm=kind!='plain';
 s.vertexShader=(mm?'attribute vec4 m0;attribute vec4 m1;attribute vec4 m2;attribute float cut;varying vec4 vM;varying vec4 vN;varying vec4 vO;varying float vC;varying vec3 vR;varying vec3 vW;\n':'')+(kind=='shorts'?'attribute vec4 fx;attribute vec3 fn;uniform float hipK;\n':'')+'uniform vec4 act0;uniform float breath;uniform vec4 ball;uniform float gnd;\n'+s.vertexShader
 .replace('#include <defaultnormal_vertex>',(kind=='shorts'?'objectNormal=normalize(mix(objectNormal,fn,fx.w*hipK));\n':'')+'#include <defaultnormal_vertex>')
 .replace('#include <skinning_vertex>',`${mm?`vM=m0;vN=m1;vO=m2;vC=cut;vR=position;
 ${kind=='body'?'transformed-=normal*smoothstep(.12,.9,cut)*.17;':''}
 transformed+=normal*(m0.x*act0.x*.13+m0.y*act0.y*.05);
 transformed+=vec3(position.x*.018,0.,.09)*breath*smoothstep(2.4,4.2,position.y)*(1.-smoothstep(5.6,7.,position.y))*step(-.4,position.z);`:''}
 #include <skinning_vertex>
 ${kind=='shorts'?'transformed=mix(transformed,fx.xyz,fx.w*hipK);':''}
 {vec3 bd=transformed-ball.xyz;float bl=length(bd);if(bl<ball.w+.02)transformed=ball.xyz+bd/max(bl,1e-3)*(ball.w+.02);}${mm?'vW=transformed;':''}
 transformed.y=gnd+.5*(transformed.y-gnd+sqrt((transformed.y-gnd)*(transformed.y-gnd)+.006))${kind=='tee'?'+.03':kind=='shorts'?'+.015':''};`);
 if(!mm)return;
 s.fragmentShader=`varying vec4 vM;varying vec4 vN;varying vec4 vO;varying float vC;varying vec3 vR;varying vec3 vW;uniform vec4 act0,act1,act2,str0,str1,str2,ball;uniform vec2 calf;uniform vec4 sp[3];uniform vec3 spK;uniform float mus,side,absB;
 ${NOISE}
 float hgt(vec3 p){${kind=='body'?'float fw=length(fwidth(vR));return ns(p*30.)*.0028*(1.-smoothstep(.02,.06,fw))+ns(p*7.)*.004;':`float w=${kind=='tee'?'smoothstep(5.2,1.6,p.y)*.9+.25':'smoothstep(-1.4,1.2,p.y)*.5+.12'};
  vec3 q=p+vec3(0.,ns(p*1.1)*.9,0.);float f=ns(vec3(q.x*.7,q.y*2.6,q.z*.7));f=1.-abs(f*2.-1.);float e=smoothstep(.0,.05,vC)*(1.-smoothstep(.18,.2,vC));f=smoothstep(.0,1.,f);return f*f*.045*w+ns(p*34.)*.0025-e*.0+smoothstep(.17,.2,vC)*-.006;`}}
 `+s.fragmentShader
 .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\n${kind=='body'?'if(vC>.3&&vR.y<3.)discard;/* кожа под шортами в глубоких позах просвечивала */':'if(vC<-.02)discard;'}`)
 .replace('#include <color_fragment>',`#include <color_fragment>
 ${kind=='body'?`float scalp=smoothstep(8.55,8.9,vR.y+max(0.,-vR.z)*.75);diffuseColor.rgb*=mix(vec3(1.05,1.08,1.1),vec3(.94,.88,.85),smoothstep(-.5,2.5,vR.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1)))*vec3(1.12,.98,.88),.22);`:`float st=smoothstep(.012,.0,abs(vC-.17))*step(.35,fract((vR.x+vR.z+vR.y*.3)*7.));diffuseColor.rgb*=1.-.28*st;diffuseColor.rgb*=.94+.1*ns(vR*40.);diffuseColor.a=clamp(vC/max(fwidth(vC),1e-4)+.5,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.31,.34),mus*step(diffuseColor.g,.1)*.35);`}
 float sd=side==0.?1.:smoothstep(-.05,.12,vR.x*side);sd*=1.-step(4.2,abs(vR.x));/* кончики пальцев не красим */
 vec4 M=smoothstep(0.08,.8,vM)*sd;M.w=mix(M.w,smoothstep(.08,.8,vM.w),absB);vec4 N1=smoothstep(.06,.6,vN)*sd,O=smoothstep(.05,.5,vO)*sd;float ax=abs(vR.x);
 float wob=ns(vR*vec3(3.,1.2,3.))*1.2;
 #define FB(q) (.55+.45*smoothstep(-.9,.7,sin(q)+.5*sin((q)*2.7+1.)))
 float seg=smoothstep(.0,.07,abs(fract((vR.y-1.7)/1.05)-.5))*smoothstep(.02,.1,ax);
 float f1=FB((ax*.57+vR.y*.82)*17.+wob*2.),f2=FB(vR.x*21.+wob*2.),f3=FB(vR.x*19.+wob),f5=FB(ax*8.+vR.z*12.),f7=FB((vR.x+vR.z)*17.+wob*2.),f8=FB((vR.y*1.-ax*.35)*17.+wob),f9=FB((vR.y-ax*.5)*15.+wob);
 vec4 k0=M*vec4(f1,f2,f3,f3*seg),k1=N1*vec4(f5,f2,f7,f8),k2=O*vec4(f9,FB((ax*.5+vR.y)*14.+wob),f3,FB(vR.x*30.+wob));
 #define MX(a,b,c) max(max(max(a.x,a.y),max(a.z,a.w)),max(max(max(b.x,b.y),max(b.z,b.w)),max(max(c.x,c.y),max(c.z,c.w))))
 vec4 a0=k0*act0,a1=k1*act1,a2=k2*act2,s0=k0*str0,s1=k1*str1,s2=k2*str2;
 /* икроножная: задняя половина голени, без отдельной метки в модели */
 float ck=smoothstep(-6.5,-5.,vR.y)*(1.-smoothstep(-3.75,-3.2,vR.y))*smoothstep(.22,-.2,vR.z)*sd*FB((ax*.6+vR.y*.5)*17.+wob);
 /* пятна для мышц без метки в модели (дельта, трицепс, широчайшая, бок шеи): шар в позе покоя, + работа, - растяжение */
 float pw=0.,ps=0.;for(int i=0;i<3;i++){float d=length(vec3(ax,vR.yz)-sp[i].xyz)/sp[i].w,g=(1.-smoothstep(.35,1.,d))*sd*FB((ax*.6+vR.y*.8)*17.+wob*2.);float k=i==0?spK.x:i==1?spK.y:spK.z;pw=max(pw,g*k);ps=max(ps,-g*k);}
 float hw=clamp(max(max(MX(a0,a1,a2),pw),ck*calf.x),0.,1.)*mus,hs=clamp(max(max(MX(s0,s1,s2),ps),ck*calf.y),0.,1.)*mus;
 float hm=(1.-smoothstep(.25,1.05,length(vW-ball.xyz)-ball.w*.6))*mus;
 float hot=max(hw,max(hs,hm));
 vec3 hc=mix(vec3(.75,.16,.07),vec3(.72,.012,.01),smoothstep(.15,.75,hw));
 hc=mix(hc,vec3(.0,.42,.4),step(hw,hs));hc=mix(hc,vec3(.95,.42,.02),smoothstep(-.05,.1,hm-max(hw,hs)));
 diffuseColor.rgb=mix(diffuseColor.rgb,hc,smoothstep(.03,.55,hot)*.9);`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {float h=hgt(vR);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);
 vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*.1;normal=normalize(abs(dt)*normal-gr);}`)
 .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=hc*hot*.16;')
 .replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\n\tvec3 irradiance','vec3 wr=vec3('+(kind=='body'?'.34,.13,.07':'.12')+');vec3 dotNL=saturate((dot(geometryNormal,directLight.direction)+wr)/(1.+wr));\n\n\tvec3 irradiance'));
 };m.customProgramCacheKey=()=>kind;return m}

/* ---------- данные ---------- */
async function getJSON(u){const r=await fetch(u),rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;opt.onProgress&&opt.onProgress(n)}return JSON.parse(await new Blob(ch).text())}
const un=(s,T)=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new T(a.buffer)};
function geo(m,sub){
 const n=m.n,qp=un(m.p,Uint16Array),nr=un(m.nr,Int8Array),uv=un(m.uv,Uint16Array),si=un(m.si,Uint8Array),sw=un(m.sw,Uint8Array),ix=un(m.ix,Uint16Array);
 const A={p:[],n:[],u:[],i:[],w:[],a:[],b:[],c:[],d:[]};const m0=m.m0&&un(m.m0,Uint8Array),m1=m.m1&&un(m.m1,Uint8Array),m2=m.m2&&un(m.m2,Uint8Array),cu=m.cut&&un(m.cut,Int16Array);
 for(let i=0;i<n;i++){for(let k=0;k<3;k++){A.p.push(qp[i*3+k]*m.sc+m.lo[k]);A.n.push(nr[i*3+k]/127)}A.u.push(uv[i*2]/65535,uv[i*2+1]/65535);
  for(let k=0;k<4;k++){A.i.push(si[i*4+k]);A.w.push(sw[i*4+k]/255);if(m0){A.a.push(m0[i*4+k]/255);A.b.push(m1[i*4+k]/255);A.d.push(m2[i*4+k]/255)}}if(cu)A.c.push(cu[i]/16000)}
  if(m===M.meshes.body)for(let i=0;i<n;i++)for(const s in HD){const h=HD[s],q=[0,1,2,3].find(k=>A.i[i*4+k]==h.i&&A.w[i*4+k]>.4);if(q===undefined)continue;
   const d=V(...A.p.slice(i*3,i*3+3)).sub(h.o),a=d.dot(h.f),c=d.dot(h.w),sm=(x,l,r)=>{x=clamp((x-l)/(r-l));return x*x*(3-2*x)},w=A.w[i*4+q],th=sm(c,.36,.52)*(1-sm(a,1.12,1.22)),fa=(1-th)*sm(a,.86,1.06),fb=sm(a,1.28,1.48),
    put=[[h.b,w*fa*(1-fb)],[h.b+1,w*fa*fb],[h.b+2,w*th*sm(a,.3,.55)]].filter(x=>x[1]>.01);let used=0;for(const[b,v]of put){const k=[0,1,2,3].find(k=>k!=q&&!A.w[i*4+k]);if(k===undefined)break;A.i[i*4+k]=b;A.w[i*4+k]=v;used+=v}A.w[i*4+q]=w-used}
 let I=Array.from(ix);
 if(sub){const E=new Map(),J=[];let c=n;
  const mid=(a,b)=>{const k=a<b?a*70000+b:b*70000+a;let r=E.get(k);if(r!==undefined)return r;r=c++;E.set(k,r);
   const pa=[0,1,2].map(q=>A.p[a*3+q]),pb=[0,1,2].map(q=>A.p[b*3+q]),na=[0,1,2].map(q=>A.n[a*3+q]),nb=[0,1,2].map(q=>A.n[b*3+q]);
   const d=pb.map((v,q)=>v-pa[q]),ha=d[0]*na[0]+d[1]*na[1]+d[2]*na[2],hb=-(d[0]*nb[0]+d[1]*nb[1]+d[2]*nb[2]);
   for(let q=0;q<3;q++)A.p.push((pa[q]+pb[q])/2-(ha*na[q]+hb*nb[q])*.125);
   const nn=na.map((v,q)=>v+nb[q]),l=Math.hypot(...nn)||1;A.n.push(nn[0]/l,nn[1]/l,nn[2]/l);A.u.push((A.u[a*2]+A.u[b*2])/2,(A.u[a*2+1]+A.u[b*2+1])/2);
   const w={};for(const v of[a,b])for(let q=0;q<4;q++)w[A.i[v*4+q]]=(w[A.i[v*4+q]]||0)+A.w[v*4+q]/2;const o=Object.entries(w).sort((x,y)=>y[1]-x[1]).slice(0,4),t=o.reduce((s,x)=>s+x[1],0);
   for(let q=0;q<4;q++){A.i.push(o[q]?+o[q][0]:0);A.w.push(o[q]?o[q][1]/t:0)}
   if(m0)for(let q=0;q<4;q++){A.a.push((A.a[a*4+q]+A.a[b*4+q])/2);A.b.push((A.b[a*4+q]+A.b[b*4+q])/2);A.d.push((A.d[a*4+q]+A.d[b*4+q])/2)}if(cu)A.c.push((A.c[a]+A.c[b])/2);return r};
  for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],d=I[i+2],x=mid(a,b),y=mid(b,d),z=mid(d,a);J.push(a,x,z,x,b,y,z,y,d,x,y,z)}I=J}
 const g=new THREE.BufferGeometry(),f=(k,a,s)=>a.length&&g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));
 f('position',A.p,3);f('normal',A.n,3);f('uv',A.u,2);f('skinWeight',A.w,4);f('m0',A.a,4);f('m1',A.b,4);f('m2',A.d,4);f('cut',A.c,1);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(A.i,4));g.setIndex(I);return g}
const TL=new THREE.TextureLoader(),T=u=>TL.loadAsync(base+u).then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t});
const [M,tS,tH,tB,tE,tL]=await Promise.all([getJSON(base+'model.json'),T('skin.jpg'),T('hair.png'),T('brow.png'),T('eye.png'),T('lash.png')]);
/* Хват: в модели кисть одним куском, поэтому пальцам добавлены свои кости (две на четыре пальца и одна на большой).
   HD: оси кисти в позе покоя: f к пальцам, p из ладони, w к большому пальцу. Разжатая кисть остаётся прежней. */
const NB=M.bones.length,HD={};for(const s of['L','R']){const i=M.bones.indexOf('wrist.'+s),o=V(...M.heads[i]),e=M.ends[s],f=V(...e.tip).sub(o).normalize(),p=V(...e.i).sub(V(...e.p)).cross(f).multiplyScalar(s=='L'?-1:1).normalize(),w=p.clone().cross(f).multiplyScalar(s=='L'?1:-1);
 HD[s]={i,o,f,p,w,b:M.bones.length};const at=(a,b,c)=>o.clone().addScaledVector(f,a).addScaledVector(p,b).addScaledVector(w,c).toArray();
 M.bones.push('fingA.'+s,'fingB.'+s,'thumb.'+s);M.parent.push(i,M.bones.length-3,i);M.heads.push(at(.96,.04,0),at(1.38,.16,0),at(.5,.2,.4))}

/* Ткань между ног. Обычный скиннинг в глубоком приседе собирает ее внизу комком, поэтому этот участок
   каждый кадр натягивается между бедрами, как мембрана с закрепленным краем (тем сильнее, чем больше согнут таз). */
function seat(mesh){const g=mesh.geometry,P=g.attributes.position,n=P.count,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
 const key=new Map(),id=new Int32Array(n),rep=[];for(let i=0;i<n;i++){const k=[0,1,2].map(q=>Math.round(P.array[i*3+q]*200)).join();let v=key.get(k);if(v===undefined){v=rep.length;key.set(k,v);rep.push(i)}id[i]=v}
 const m=rep.length,B1=new Float32Array(m),RT=new Float32Array(m),B2=new Float32Array(m),W=new Float32Array(m),nb=Array.from({length:m},()=>new Set()),I=g.index.array,F=[];
 for(let j=0;j<m;j++){const i=rep[j],x=Math.abs(P.getX(i)),y=P.getY(i);W[j]=(1-ss(.6,1.4,x))*ss(-1.15,-.35,y)*(1-ss(.8,1.5,y))*ss(-.75,-.35,P.getZ(i));
  /* ягодицы: B1 разглаживает залом между тазом и бедром, B2 возвращает объём большой ягодичной, который скиннинг съедает при сгибании */
  const z=P.getZ(i),bk=1-ss(-.1,.5,z),sb=1-ss(.5,1.3,z);RT[j]=.6*(1-ss(-.9,.9,z))*ss(-1,.4,y)*(1-ss(.8,1.7,x)*.7)*(1-ss(1.3,2,y));B1[j]=ss(-1.25,-.35,y)*(1-ss(1.25,1.9,y))*sb*(.22+.78*ss(.05,.3,x));B2[j]=Math.exp(-((x-.68)**2)/.4-((y-.3)**2)/.6)*bk*ss(.05,.35,x)*(1-ss(.9,1.4,y))}
 for(let i=0;i<I.length;i+=3){const a=id[I[i]],b=id[I[i+1]],c=id[I[i+2]];if(a==b||b==c||a==c)continue;if(W[a]+W[b]+W[c]+B1[a]+B1[b]+B1[c]+B2[a]+B2[b]+B2[c]>0)F.push(a,b,c);nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b)}
 const act=[],need=new Set();for(let j=0;j<m;j++)if(W[j]>.001||B1[j]>.001||B2[j]>.01||RT[j]>.01){act.push(j);need.add(j);nb[j].forEach(k=>need.add(k))}for(const j of F)need.add(j);
 const nl=act.map(j=>[...nb[j]]),X3=new Float32Array(m*3),N3=new Float32Array(m*3),fx=new Float32Array(n*4),fn=new Float32Array(n*3),vs=[];
 for(let i=0;i<n;i++){const w=Math.max(W[id[i]],B1[id[i]],B2[id[i]],RT[id[i]]);if(w>.001){vs.push(i);fx[i*4+3]=ss(0,.12,w)}}
 g.setAttribute('fx',new THREE.BufferAttribute(fx,4));g.setAttribute('fn',new THREE.BufferAttribute(fn,3));
 const SI=g.attributes.skinIndex.array,SW=g.attributes.skinWeight.array;
 return glut=>{skel.update();const BM=skel.boneMatrices;for(const j of need){const i=rep[j],x=P.getX(i),y=P.getY(i),z=P.getZ(i);let a=0,b=0,c=0;for(let q=0;q<4;q++){const w=SW[i*4+q];if(!w)continue;const o=SI[i*4+q]*16;a+=w*(BM[o]*x+BM[o+4]*y+BM[o+8]*z+BM[o+12]);b+=w*(BM[o+1]*x+BM[o+5]*y+BM[o+9]*z+BM[o+13]);c+=w*(BM[o+2]*x+BM[o+6]*y+BM[o+10]*z+BM[o+14])}const t=RT[j]*glut;if(t>.002){a+=(BM[0]*x+BM[4]*y+BM[8]*z+BM[12]-a)*t;b+=(BM[1]*x+BM[5]*y+BM[9]*z+BM[13]-b)*t;c+=(BM[2]*x+BM[6]*y+BM[10]*z+BM[14]-c)*t}X3[j*3]=a;X3[j*3+1]=b;X3[j*3+2]=c}
  for(let it=0;it<26;it++)for(let q=0;q<act.length;q++){const j=act[q],w=B1[j]*.6;if(w<.01)continue;const L=nl[q],l=L.length;let x=0,y=0,z=0;for(const k of L){x+=X3[k*3];y+=X3[k*3+1];z+=X3[k*3+2]}X3[j*3]+=(x/l-X3[j*3])*w;X3[j*3+1]+=(y/l-X3[j*3+1])*w;X3[j*3+2]+=(z/l-X3[j*3+2])*w}
  for(let it=0;it<22;it++)for(let q=0;q<act.length;q++){const j=act[q],L=nl[q],w=W[j]*(1+.72*W[j]*(it<18));let x=0,y=0,z=0;for(const k of L){x+=X3[k*3];y+=X3[k*3+1];z+=X3[k*3+2]}const l=L.length;X3[j*3]+=(x/l-X3[j*3])*w;X3[j*3+1]+=(y/l-X3[j*3+1])*w;X3[j*3+2]+=(z/l-X3[j*3+2])*w}
  const nrm=()=>{N3.fill(0);for(let i=0;i<F.length;i+=3){const a=F[i]*3,b=F[i+1]*3,c=F[i+2]*3,ux=X3[b]-X3[a],uy=X3[b+1]-X3[a+1],uz=X3[b+2]-X3[a+2],wx=X3[c]-X3[a],wy=X3[c+1]-X3[a+1],wz=X3[c+2]-X3[a+2],x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx;for(const k of[a,b,c]){N3[k]+=x;N3[k+1]+=y;N3[k+2]+=z}}};nrm();
  for(const j of act){const k=B2[j]*.3*glut;if(k<.002)continue;const l=Math.hypot(N3[j*3],N3[j*3+1],N3[j*3+2])||1;for(let q=0;q<3;q++)X3[j*3+q]+=N3[j*3+q]/l*k}nrm();
  for(const i of vs){const j=id[i]*3,l=Math.hypot(N3[j],N3[j+1],N3[j+2])||1;for(let q=0;q<3;q++){fx[i*4+q]=X3[j+q];fn[i*3+q]=N3[j+q]/l}}
  g.attributes.fx.needsUpdate=g.attributes.fn.needsUpdate=true}}

/* ---------- скелет ---------- */
const B=Object.fromEntries(M.bones.map((b,i)=>[b,i])),rest=M.heads.map(h=>V(...h)),par=M.parent;
const bones=M.bones.map(n=>{const b=new THREE.Bone();b.name=n;return b});
bones.forEach((b,i)=>{b.position.copy(rest[i]);if(par[i]>=0){b.position.sub(rest[par[i]]);bones[par[i]].add(b)}});
const G=new THREE.Group();G.scale.setScalar(.1);S.add(G);G.add(bones[0]);G.updateMatrixWorld(true);
const skel=new THREE.Skeleton(bones,rest.map(r=>new THREE.Matrix4().makeTranslation(-r.x,-r.y,-r.z)));
const P=(o,k)=>patch(new THREE.MeshPhysicalMaterial(o),k),mats={
 body:P({map:tS,roughness:.56,specularIntensity:.55,sheen:.25,sheenRoughness:.5,sheenColor:'#ffb9a0'},'body'),
 tee:P({color:'#aeb4bd',roughness:.9,side:2,alphaToCoverage:true,sheen:.4,sheenRoughness:.6,sheenColor:'#fff'},'tee'),
 shorts:P({color:'#23272f',roughness:.72,side:2,alphaToCoverage:true,sheen:.5,sheenRoughness:.5,sheenColor:'#8792a8'},'shorts'),
 hair:P({map:tH,alphaTest:.06,alphaToCoverage:true,side:2,roughness:.62,color:'#8a7060'},'plain'),brow:P({map:tB,transparent:true,depthWrite:false,roughness:.9,color:'#4b382c',polygonOffset:true,polygonOffsetFactor:-2},'plain'),
 eye:P({map:tE,roughness:.12},'plain'),lash:P({map:tL,transparent:true,depthWrite:false,side:2,color:'#221a16'},'plain')};
let shortsMesh,seatK='';const geos={};for(const k in mats){const g=geos[k]=geo(M.meshes[k],k=='body'||k=='tee'||k=='shorts'||k=='hair'),m=new THREE.SkinnedMesh(g,mats[k]);if(k=='shorts')shortsMesh=m;
 m.bind(skel,new THREE.Matrix4());m.bindMode='detached';m.frustumCulled=false;m.castShadow=k=='body'||k=='hair';m.receiveShadow=k!='brow'&&k!='lash';G.add(m)}
const seatFix=seat(shortsMesh);
/* с detached-привязкой матрицы костей берём в системе группы */
const inv=new THREE.Matrix4();skel.update=function(){inv.copy(G.matrixWorld).invert();const o=new THREE.Matrix4();for(let i=0;i<bones.length;i++){o.multiplyMatrices(inv,bones[i].matrixWorld).multiply(this.boneInverses[i]);o.toArray(this.boneMatrices,i*16)}if(this.boneTexture)this.boneTexture.needsUpdate=true};

const WQ=bones.map(Q),WP=bones.map(()=>V());
const pit=a=>new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2-a*D);
const frame=(d,n)=>{const z=d.clone().normalize(),x=n.clone().addScaledVector(z,-n.dot(z)).normalize(),y=z.clone().cross(x);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const F2=(d0,n0,d1,n1)=>frame(d1,n1).multiply(frame(d0,n0).invert());
const pos=i=>par[i]<0?WP[i]:WP[i].copy(rest[i]).sub(rest[par[i]]).applyQuaternion(WQ[par[i]]).add(WP[par[i]]);

/* ---------- поза: мир y вверх, единица 10 см. Локальные оси тела: x влево, y к голове, z вперёд ---------- */
const E=(fx=0,sd=0,tw=0)=>Q().setFromEuler(new THREE.Euler(fx*D,tw*D,sd*D,'YXZ')),AX=(x,y,z,a)=>Q().setFromAxisAngle(V(x,y,z).normalize(),a*D);
const SUP=AX(1,0,0,-90),PRO=AX(0,1,0,180).multiply(AX(1,0,0,90)),SIDE=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,-1,0),V(0,0,-1),V(1,0,0)));
const r=(n,s)=>rest[B[s?n+'.'+s:n]],X=(n,s)=>WP[B[s?n+'.'+s:n]],TR=['spine05','spine04','spine03','spine02','spine01'],NK=['neck01','neck02','neck03','head'];
const gp=geos.body.attributes,NV=M.meshes.body.n,smp=(want,step)=>{const o=[],w=want.map(b=>B[b]);for(let v=0;v<NV;v+=step)if(w.includes(gp.skinIndex.getX(v)))o.push(v);return o};
const SM={torso:smp(['root',...TR,'clavicle.L','clavicle.R','shoulder01.L','shoulder01.R'],4),upper:smp(['spine01','spine02','shoulder01.L','shoulder01.R'],3),pelvis:smp(['root'],3),head:smp(['head'],5)};
const tv=V(),tw=V();
const vpos=v=>{tw.set(0,0,0);for(let k=0;k<4;k++){const w=gp.skinWeight.getComponent(v,k);if(!w)continue;const b=gp.skinIndex.getComponent(v,k);tv.fromBufferAttribute(gp.position,v).sub(rest[b]).applyQuaternion(WQ[b]).add(WP[b]);tw.addScaledVector(tv,w)}return tw};
/** Самая дальняя точка части тела против направления d (контакт с полом, стеной, сиденьем). */
const low=(set,d=V(0,1,0))=>{let m=1e9;for(const v of SM[set])m=Math.min(m,vpos(v).dot(d));return m};
let sole=1e9;for(let v=0;v<NV;v++)sole=Math.min(sole,gp.position.getY(v));
const soleH=r('foot','L').y-sole,LT=r('upperleg01','L').distanceTo(r('lowerleg01','L')),LS=r('lowerleg01','L').distanceTo(r('foot','L')),LU=r('upperarm01','L').distanceTo(r('lowerarm01','L')),LF=r('lowerarm01','L').distanceTo(r('wrist','L'));
const TRB=['root',...TR,...NK,...['L','R'].flatMap(s=>['clavicle.'+s,'shoulder01.'+s,'upperarm01.'+s,'upperarm02.'+s,'lowerarm01.'+s,'lowerarm02.'+s,'wrist.'+s,'upperleg01.'+s,'upperleg02.'+s,'lowerleg01.'+s])].map(b=>B[b]);
/** Туловище. q: поворот таза, lum/tho/neck: [сгибание вперёд, наклон, поворот] в градусах всего, cl: {L,R}: [подъём, сведение вперёд]. */
function body({q,at=[0,9,0],lum=[0,0,0],tho=[0,0,0],neck=[0,0,0],nod=0,cl={}}){
 WQ[0].copy(q);WP[0].set(...at);
 const ch=(n,p,a,w)=>{const b=B[n];WQ[b].copy(WQ[p]).multiply(E(a[0]*w,a[1]*w,a[2]*w));pos(b);return b};
 let p=0;for(const n of['spine05','spine04','spine03'])p=ch(n,p,lum,1/3);for(const n of['spine02','spine01'])p=ch(n,p,tho,.5);const top=p;
 for(const[n,w]of[['neck01',.3],['neck02',.25],['neck03',.2]])p=ch(n,p,neck,w);{const b=B.head;WQ[b].copy(WQ[p]).multiply(E(neck[0]*.25+nod,neck[1]*.25,neck[2]*.25));pos(b)}
 for(const s of['L','R']){const sg=s=='L'?1:-1,[up,fw]=cl[s]||[0,0];let b=B['clavicle.'+s];WQ[b].copy(WQ[top]).multiply(E(0,sg*up*.7,-sg*fw*.7));pos(b);b=B['shoulder01.'+s];WQ[b].copy(WQ[top]).multiply(E(0,sg*up*.4,-sg*fw));pos(b);for(const n of['upperarm01','upperarm02','lowerarm01','lowerarm02','wrist'])setB(n,s,WQ[b]);for(const n of['upperleg01','upperleg02','lowerleg01'])setB(n,s,WQ[0])}
}
const move=(x,y,z)=>{for(const b of TRB)WP[b].add(tv.set(x,y,z))};
const setB=(n,s,q)=>{const b=B[n+'.'+s];WQ[b].copy(q);return pos(b)};
const perp=(p,u)=>p.clone().addScaledVector(u,-p.dot(u)).normalize();
const ik=(H,A,a,b,pole)=>{const d=A.clone().sub(H),L=clamp(d.length(),Math.abs(a-b)+.1,a+b-.015),u=d.normalize(),k=(a*a-b*b+L*L)/(2*L),h=Math.sqrt(Math.max(0,a*a-k*k)),p=perp(pole,u);return{J:H.clone().addScaledVector(u,k).addScaledVector(p,h),A:H.clone().addScaledVector(u,L),p}};
const KN={};
/** Нога: a: лодыжка, k: куда смотрит колено, ff: куда носок, fu: куда тыл стопы. */
function leg(s,{a,k=[0,1,0],ff=[0,0,1],fu=[0,1,0]}){const H=X('upperleg01',s).clone(),o=ik(H,V(...a),LT,LS,V(...k));
 ctx.miss.push([ 'foot.'+s,o.A.distanceTo(V(...a))]);const dT=o.J.clone().sub(H),dS=o.A.clone().sub(o.J),qt=F2(r('lowerleg01',s).clone().sub(r('upperleg01',s)),V(0,0,1),dT,o.p),qs=F2(r('foot',s).clone().sub(r('lowerleg01',s)),V(0,0,1),dS,o.p);
 setB('upperleg01',s,qt.clone().slerp(WQ[0].clone().multiply(E(0,0,0)),0));setB('upperleg02',s,qt);setB('lowerleg01',s,qs);setB('lowerleg02',s,qs);
 setB('foot',s,F2(V(0,0,1),V(0,1,0),V(...ff),V(...fu)));KN[s]=o.J.clone();return o}
/** Нога по направлениям: t: бедро, sh: голень. */
function legDir(s,{t,sh,front,ff,fu}){const H=X('upperleg01',s).clone(),dT=V(...t).normalize(),dS=V(...sh).normalize();let f=front?V(...front):dT.clone().sub(dS);
 const J=H.clone().addScaledVector(dT,LT),qt=F2(r('lowerleg01',s).clone().sub(r('upperleg01',s)),V(0,0,1),dT,f),qs=F2(r('foot',s).clone().sub(r('lowerleg01',s)),V(0,0,1),dS,front?V(...front):dT);
 setB('upperleg01',s,qt);setB('upperleg02',s,qt);setB('lowerleg01',s,qs);setB('lowerleg02',s,qs);
 setB('foot',s,ff?F2(V(0,0,1),V(0,1,0),V(...ff),V(...fu)):qs);KN[s]=J.clone()}
/** Пределы запястья и предплечья: пронация 5..170°, сгибание до 72°, отведение до 28°. */
function wristLim(s,u,f,el,h,pn){const sg=s=='L'?1:-1,a=perp(el.clone().negate(),f),med=f.clone().cross(a).multiplyScalar(sg);
 const wr=perp(h.lengthSq()&&Math.abs(h.dot(pn))<.999?pn.clone().addScaledVector(h,-pn.dot(h)):pn,f);let ph=Math.atan2(wr.dot(med),wr.dot(a));if(ph<-Math.PI/2)ph+=2*Math.PI;ph=clamp(ph,5*D,170*D);
 const p0=a.clone().multiplyScalar(Math.cos(ph)).addScaledVector(med,Math.sin(ph)),sd=p0.clone().cross(f).normalize(),fx=clamp(Math.atan2(h.dot(p0),Math.max(.05,h.dot(f))),-72*D,72*D),dv=clamp(Math.asin(clamp(h.dot(sd),-1,1)),-28*D,28*D);
 const h1=f.clone().multiplyScalar(Math.cos(fx)).addScaledVector(p0,Math.sin(fx)),p1=p0.clone().multiplyScalar(Math.cos(fx)).addScaledVector(f,-Math.sin(fx));
 return{h:h1.multiplyScalar(Math.cos(dv)).addScaledVector(sd,Math.sin(dv)),p:p1,p0}}
/** Рука: w: запястье, e: куда смотрит локоть, hd: направление кисти, pn: куда смотрит ладонь. Лопатка идёт за рукой сама. */
function arm(s,{w,e=[0,-1,0],hd,pn,scap=1}){const sg=s=='L'?1:-1,W=V(...w),en=M.ends[s],top=WQ[B.spine01],SH0=X('upperarm01',s);
 const dl=W.clone().sub(SH0).normalize().applyQuaternion(top.clone().invert()),el=Math.acos(clamp(-dl.y,-1,1))/D,k=Math.max(0,el-50)*scap;
 for(const[n,f]of[['clavicle',.13],['shoulder01',.3]]){const b=B[n+'.'+s];WQ[b].multiply(E(0,sg*k*f,0));pos(b)}
 const SH=pos(B['upperarm01.'+s]).clone(),o=ik(SH,W,LU,LF,V(...e)),dU=o.J.clone().sub(SH),dF=o.A.clone().sub(o.J),_m=ctx.miss.push(['wrist.'+s,o.A.distanceTo(W)]),hdV=hd?V(...hd):dF.clone();
 const rh=V(...en.tip).sub(r('wrist',s)),rp=V(...en.i).sub(V(...en.p)).cross(rh).multiplyScalar(-sg).normalize(),PN=V(...pn);
 const qu=F2(r('lowerarm01',s).clone().sub(r('upperarm01',s)),V(0,0,-1),dU,o.p),q1=F2(r('wrist',s).clone().sub(r('lowerarm01',s)),V(0,0,-1),dF,o.p),lim=wristLim(s,dU.clone().normalize(),dF.clone().normalize(),o.p,hdV.normalize(),PN.normalize()),qw=F2(rh,rp,lim.h,lim.p),q2=F2(r('wrist',s).clone().sub(r('lowerarm01',s)),rp,dF,lim.p0);
 setB('upperarm01',s,qu);setB('upperarm02',s,qu);setB('lowerarm01',s,q1.clone().slerp(q2,.35));setB('lowerarm02',s,q1.clone().slerp(q2,.8));setB('wrist',s,qw);return o}

/** Пальцы идут за кистью: k 0 разжаты, 1 кулак на рукоятке. */
function fingers(s,k){const h=HD[s],sg=s=='L'?1:-1,R=(a,g)=>Q().setFromAxisAngle(a,g*D*k),q=WQ[h.i],ax=h.w.clone().multiplyScalar(-sg);let b=h.b;WQ[b].copy(q).multiply(R(ax,72));pos(b);WQ[b+1].copy(q).multiply(R(ax,168));pos(b+1);b+=2;WQ[b].copy(q).multiply(R(h.f.clone().multiplyScalar(sg),62)).multiply(R(ax,18));pos(b)}
/** Середина рукоятки в кулаке и её ось. */
const GR=[.84,.33];
const grip=s=>{const h=HD[s],q=WQ[h.i];return{p:h.f.clone().multiplyScalar(GR[0]).addScaledVector(h.p,GR[1]).applyQuaternion(q).add(WP[h.i]),ax:h.w.clone().applyQuaternion(q)}};

/* ---------- реквизит ---------- */
const mk=(g,o)=>{const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({fog:false,...o}));m.castShadow=m.receiveShadow=true;m.visible=false;S.add(m);return m};
const felt=tex(256,128,(g,w,h)=>{g.fillStyle='#d6e24a';g.fillRect(0,0,w,h);for(let i=0;i<5000;i++){g.fillStyle=Math.random()<.5?'#c6d13c':'#e4ee6a';g.fillRect(Math.random()*w,Math.random()*h,2,1)}g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();for(let x=0;x<=w;x++)g.lineTo(x,h/2+Math.sin(x/w*4*Math.PI)*h*.27);g.stroke()},1,1);felt.colorSpace=THREE.SRGBColorSpace;
const pr={ball:mk(new THREE.SphereGeometry(.033,40,28),{map:felt,roughness:1}),wall:mk(new THREE.BoxGeometry(2.6,2.3,.06),{color:'#dfe4ec',roughness:.95}),towel:mk(new THREE.BoxGeometry(.3,.024,.2,1,1,1),{color:'#f3b58f',roughness:1}),seat:mk(new THREE.CylinderGeometry(.2,.19,.05,48),{color:'#e9ecf1',roughness:.7}),
 roll:mk(new THREE.CylinderGeometry(1,1,1,40),{color:'#f08a4b',roughness:.85}),soft:mk(new THREE.SphereGeometry(1,40,28),{color:'#f3b53f',roughness:.55})};
const steel={color:'#c9ced6',roughness:.32,metalness:.75},iron={color:'#2b3038',roughness:.55},cyl=(r,l,o,n=32)=>{const m=mk(new THREE.CylinderGeometry(r,r,l,n),o);m.visible=true;return m};
/* гантель: рукоятка вдоль y; стойка: труба с основанием */
const dumb=new THREE.Group(),pole=new THREE.Group();dumb.add(cyl(.0135,.15,steel));for(const k of[-1,1]){for(const[r,l,y]of[[.044,.05,.088],[.037,.012,.119],[.037,.008,.059]]){const m=cyl(r,l,iron,40);m.position.y=k*y;dumb.add(m)}}
{const t=cyl(.017,2.05,steel),b=cyl(.17,.022,iron,48);t.position.y=1.025;b.position.y=.011;pole.add(t,b)}dumb.visible=pole.visible=false;S.add(dumb,pole);
const YU=V(0,1,0),band=Array.from({length:8},()=>mk(new THREE.CylinderGeometry(1,1,1,12),{color:'#f5c542',roughness:.6})),post=[0,1].map(()=>mk(new THREE.BoxGeometry(1,2.3,1),{color:'#dfe4ec',roughness:.95}));
const ghost=new THREE.Mesh(pr.ball.geometry,new THREE.MeshBasicMaterial({map:felt,transparent:true,opacity:.42,depthTest:false,depthWrite:false,fog:false}));ghost.renderOrder=9;pr.ball.add(ghost);
const legsG=new THREE.Group();for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,m=mk(new THREE.CylinderGeometry(.013,.011,.45,14),{color:'#c79a68',roughness:.6});m.visible=true;m.position.set(Math.cos(a)*.15,-.24,Math.sin(a)*.15);legsG.add(m)}pr.seat.add(legsG);

/* ---------- сцена упражнения ---------- */
const ctx={V,E,AX,SUP,PRO,SIDE,X,WP,WQ,B,KN,body,move,low,leg,legDir,arm,grip,soleH,LT,LS,LU,LF,mix,clamp,D,rest:r,cal:{},pit,vpos,gp,NV,ends:M.ends,miss:[],bones:M.bones,get wall(){return ex.wall},get seat(){return ex.seat},get ex(){return ex},frameQ:F2};
const CH=['glute','ham','erector','abs','gmed','quad','add','pec','midback','uptrap','subocc','neckflex'],ACT=[U.act0,U.act1,U.act2],STR=[U.str0,U.str1,U.str2];
let ex=null,id='',err=0,errT=0,mus=1,t=0,total=1,play=true,spd=1,cur={x:0,label:'',sub:''};
const iq=Q(),cb=[];
function applyPose(x,p,e){const o=ex.pose(ctx,x,e,p)||{};for(const s in HD)fingers(s,o.grip&&o.grip[s]||0);
 bones[0].position.copy(WP[0]);bones.forEach((b,i)=>{b.quaternion.copy(WQ[i]);if(par[i]>=0)b.quaternion.premultiply(iq.copy(WQ[par[i]]).invert())});
 const bl=o.ball;pr.ball.visible=!!bl;U.ball.value.set(bl?bl[0]:0,bl?bl[1]:-99,bl?bl[2]:0,.33);if(bl){pr.ball.position.set(bl[0]*.1,bl[1]*.1,bl[2]*.1);const rl=o.roll||[0,0,0];pr.ball.rotation.set(rl[0]/.33,0,rl[2]/.33)}
 const rl3=o.rollr;pr.roll.visible=!!rl3;if(rl3){pr.roll.position.set(...rl3.p.map(v=>v*.1));pr.roll.scale.set(rl3.r*.1,rl3.l*.1,rl3.r*.1);pr.roll.quaternion.setFromUnitVectors(YU,V(...rl3.ax).normalize());pr.roll.material.color.set(rl3.c||'#f08a4b')}
 pr.soft.visible=!!o.soft;if(o.soft){const[a,b,d,w]=o.soft;pr.soft.position.set(a*.1,b*.1,d*.1);pr.soft.scale.setScalar(w*.1);U.ball.value.set(a,b,d,w)}
 band.forEach((m,i)=>{const P=o.band,on=P&&i<P.length-1;m.visible=!!on;if(on){const a=V(...P[i]),b=V(...P[i+1]),l=a.distanceTo(b);m.position.copy(a).add(b).multiplyScalar(.05);const w=o.bandW||.09;m.scale.set(w*.1,l*.1,w*.1);m.quaternion.setFromUnitVectors(YU,b.sub(a).normalize());m.material.color.set(o.bandC||'#f5c542')}});
 dumb.visible=!!o.dumb;if(o.dumb){const g=grip(o.dumb);dumb.position.copy(g.p).multiplyScalar(.1);dumb.quaternion.setFromUnitVectors(YU,g.ax)}
 pr.towel.visible=!!o.towel;if(o.towel){pr.towel.position.set(o.towel[0]*.1,o.towel[1]*.1,o.towel[2]*.1)}
 G.updateMatrixWorld(true);
 const w=(i,a,b,rd)=>{capA[i].set(a.x*.1,a.y*.1,a.z*.1,rd);capB[i].set(b.x*.1,b.y*.1+1e-3,b.z*.1)};
 w(0,WP[0],X('spine02'),.13);w(1,X('spine02'),X('spine01'),.14);w(2,X('head'),X('neck01'),.08);let i=3;
 for(const s of['L','R']){w(i++,X('upperleg01',s),X('lowerleg01',s),.075);w(i++,X('lowerleg01',s),X('foot',s),.05);w(i++,X('foot',s),X('foot',s).clone().add(V(0,-.4,1.6).applyQuaternion(WQ[B['foot.'+s]])),.04);w(i++,X('upperarm01',s),X('wrist',s),.045)}
 return o}
/* s.e: 'in' разгон без остановки в конце, 'out' торможение: две фазы подряд идут одним движением */
const EZ={in:t=>t*t,out:t=>t*(2-t)};
function seqAt(tt){let a=ex.seq[ex.seq.length-1].to,q=tt;for(const s of ex.seq){if(q<=s.d)return{x:mix(a,s.to,(EZ[s.e]||ease)(clamp(q/s.d))),label:s.n,sub:s.s||''};q-=s.d;a=s.to}const l=ex.seq[ex.seq.length-1];return{x:l.to,label:l.n,sub:l.s||''}}
const FP=['head','wrist','lowerarm01','lowerleg01','foot'];
function bounds(e){const P=[],q=V();const N=10;for(let k=0;k<N;k++){const s=seqAt(total*k/N);applyPose(s.x,k/N,e);for(let b=0;b<NB;b++)P.push(WP[b].clone());for(const sd of['L','R']){P.push(V(0,-.9,2).applyQuaternion(WQ[B['foot.'+sd]]).add(X('foot',sd)));P.push(V(...M.ends[sd].tip).sub(r('wrist',sd)).multiplyScalar(1.7).applyQuaternion(WQ[B['wrist.'+sd]]).add(X('wrist',sd)))}P.push(V(0,1.9,.4).applyQuaternion(WQ[B.head]).add(X('head')));P.push(V(0,.3,1.5).applyQuaternion(WQ[B.head]).add(X('head')))}return P}
let pts=[],vk='main',goal=null,gT=null;
/** Камера сама встаёт так, чтобы всё движение было в кадре. */
function frame3(k,now){vk=k;const c=ex.cam[k]||ex.cam.main,d=V(...c.d).normalize(),R1=V(0,1,0).cross(d).normalize(),U1=d.clone().cross(R1),th=Math.tan(cam.fov*D/2),pad=opt.pad||{x:.86,y:.8},P=c.near?pts.filter(p=>p.distanceTo(V(...c.near.at(ctx)))<c.near.r):pts;
 let tg=V();const bb=new THREE.Box3().setFromPoints(P);bb.getCenter(tg);let L=20;for(let it=0;it<6;it++){let l=1e9,rr=-1e9,u=-1e9,dn=1e9,need=0;for(const p of P){const v=p.clone().sub(tg),x=v.dot(R1),y=v.dot(U1),z=v.dot(d),q=L/(L-z);l=Math.min(l,x*q);rr=Math.max(rr,x*q);u=Math.max(u,y*q);dn=Math.min(dn,y*q)}tg.addScaledVector(R1,(l+rr)/2).addScaledVector(U1,(u+dn)/2);L=Math.max((rr-l)/2/(th*cam.aspect*pad.x),(u-dn)/2/(th*pad.y),6)}
 tg.multiplyScalar(.1);tg.y=Math.max(tg.y,.1);const cp=tg.clone().addScaledVector(d,L*.1);if(cp.y<.06)cp.y=.06;if(now){ctl.target.copy(tg);cam.position.copy(cp);goal=null}else{goal=cp;gT=tg}}
function load(n){id=n;ex=EX[n];t=0;err=errT=0;total=ex.seq.reduce((a,s)=>a+s.d,0);ctx.cal={};ex.setup&&ex.setup(ctx);
 mat.visible=!!ex.mat;floor.position.y=ex.mat?-.016:-.003;U.gnd.value=0;const w=ex.wall;pr.wall.visible=!!w;if(w){pr.wall.rotation.set(0,w.ry*D,0);pr.wall.position.set(w.p[0]*.1,1.13,w.p[2]*.1)}
 pr.seat.visible=!!ex.seat;if(ex.seat)pr.seat.position.set(ex.seat[0]*.1,ex.seat[1]*.1-.025,ex.seat[2]*.1);
 post.forEach((m,i)=>{const p=ex.posts&&ex.posts[i];m.visible=!!p;if(p){m.position.set(p[0]*.1,1.13,p[1]*.1);m.scale.set(p[2]*.1,1,p[3]*.1)}});
 pole.visible=!!ex.pole;if(ex.pole)pole.position.set(ex.pole[0]*.1,floor.position.y,ex.pole[1]*.1);
 pts=bounds(0);if(ex.ext)pts.push(...ex.ext.map(p=>V(...p)));if(ex.mat){const b=new THREE.Box3().setFromPoints(pts);mat.position.z=(b.min.z+b.max.z)*.05;mat.position.x=ex.matX||0}
 key.position.set(...(ex.key||[1.6,3.2,1.2]));frame3('main',true);render(0)}
function render(dt){cur=seqAt(t);const k=dt?1-Math.exp(-dt*5):1;err=mix(err,errT,k);U.mus.value=mix(U.mus.value,mus,k);
 const o=applyPose(cur.x,t/total,err);U.side.value=ex.side||0;U.absB.value=ex.absBoth?1:0;
 const f0=o.level??1,f=f0;CH.forEach((c,i)=>{const f=o.lv&&o.lv[c]!==undefined?o.lv[c]:f0,w=(ex.work&&ex.work[c]||0)*f,wE=(ex.workErr?(ex.workErr[c]||0):(ex.work&&ex.work[c]||0)*.6)*f,s=(ex.stretch&&ex.stretch[c]||0)*f*(1-err*.45);ACT[i>>2].value.setComponent(i%4,mix(w,wE,err));STR[i>>2].value.setComponent(i%4,s)});
 for(let i=0;i<3;i++){const s=ex.spots&&ex.spots[i];if(s){U.sp.value[i].set(...s.p);U.spK.value.setComponent(i,s.k*f*(1-err*.5))}else U.spK.value.setComponent(i,0)}
 U.calf.value.set((ex.work&&ex.work.calf||0)*f*(1-err*.4),(ex.stretch&&ex.stretch.calf||0)*f*(1-err*.75));
 {const h=s=>{const v=X('lowerleg01',s).clone().sub(X('upperleg01',s)).applyQuaternion(WQ[0].clone().invert());return Math.atan2(v.z,-v.y)/D};U.hipK.value=clamp((Math.min(h('L'),h('R'))-30)/40);const sk=[WP[0],...[0,B['upperleg01.L'],B['upperleg02.L'],B['upperleg01.R'],B['upperleg02.R'],B['spine05']].map(i=>WQ[i])].map(v=>v.toArray().map(c=>c.toFixed(4))).join();/* поза та же: ткань не пересчитываем */if(U.hipK.value>0&&sk!==seatK){seatK=sk;S.updateMatrixWorld();seatFix(clamp((Math.min(h('L'),h('R'))-40)/65))}}
 U.breath.value=o.breath??.5+.5*Math.sin(t/total*Math.PI*4);
 if(goal){const a=dt?1-Math.exp(-dt*6):1;cam.position.lerp(goal,a);ctl.target.lerp(gT,a);if(cam.position.distanceTo(goal)<.004)goal=null}
 ctl.update();const d=cam.position.distanceTo(ctl.target);S.fog.near=d;S.fog.far=d+5;R.render(S,cam)}
if(!('environmentIntensity' in new THREE.Scene()))S.traverse(o=>{if(o.material&&'envMapIntensity' in o.material)o.material.envMapIntensity=.42}); // three до r163
ctl.enableDamping=!opt.capture;ctl.addEventListener('start',()=>{goal=null;vk=null;opt.onOrbit&&opt.onOrbit()});
const size=(w,h)=>{R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(ex&&vk)frame3(vk,true)};
return{dispose(){ctl.dispose();S.traverse(o=>{o.geometry&&o.geometry.dispose();for(const m of [].concat(o.material||[])){for(const v of Object.values(m))v&&v.isTexture&&v.dispose();m.dispose()}});S.environment&&S.environment.dispose();pm.dispose();R.dispose();R.forceContextLoss()},load,size,render,seqAt,ctx,cam,ctl,view:k=>frame3(k,false),viewNow:k=>frame3(k,true),
 tick(dt){if(play)t=(t+dt*spd)%total;render(dt);return cur},
 seek(v){t=clamp(v)*total*.9999;render(0);return cur},set err(v){errT=v},setErrNow(v){err=errT=v},set muscles(v){mus=v},poseOnly(v){t=clamp(v)*total*.9999;cur=seqAt(t);return applyPose(cur.x,v,err)},musNow(v){mus=U.mus.value=v},set play(v){play=v},get play(){return play},set speed(v){spd=v},get time(){return t/total},get total(){return total},get cur(){return cur},get views(){return Object.fromEntries(Object.entries(ex.cam).map(([k,v])=>[k,v.n]))}};
}
export{EX};
