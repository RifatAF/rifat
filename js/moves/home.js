// Движения для упражнений отчета и домашнего задания (data/exercises.json): связка в js/exmove.js.
// Договор тот же, что в exercises.js. Односторонние позы нарисованы на одну сторону, вторая показывается зеркально (base в js/exmove.js).
import {EX,S2,sg,lay,layArch,flatArms,feet,prone,forearms,toe,com} from './exercises.js';
const T=(d,to,n,s='')=>({n,s,d,to}),HOLD='держите, дышите спокойно',I=(p,n='Общий',near)=>({n,d:p,...(near?{near}:{})});
/* движение и возврат: туда, удержание, назад, пауза */
const rep=(a,as,h,hs,b,bs,q=[1.8,1.6,2.2])=>[T(q[0],1,a,as),T(q[1],1,h,hs),T(q[2],0,b,bs),T(.5,0,'Пауза')];
const at=(k,p)=>({at:c=>typeof p=='function'?p(c):p,r:k});
/* ---------- стоя ---------- */
const hang=(c,s,z=.25,o=.75)=>{const h=c.X('upperarm01',s);c.arm(s,{w:[h.x+sg(s)*o,h.y-5,h.z+z],e:[sg(s)*.6,0,-1],hd:[0,-1,.08],pn:[-sg(s),0,-.1]})};
const hips=(c,s)=>{const g=c.V(sg(s)*1.72,.75,.25).applyQuaternion(c.WQ[0]).add(c.WP[0]);c.arm(s,{w:[g.x+sg(s)*.25,g.y+.25,g.z-.15],e:[sg(s),.1,-.7],hd:[-sg(s)*.25,-.55,.8],pn:[-sg(s),-.2,-.1]})};
const stand=(c,o={},f={})=>{c.body({q:c.E(0,0,0),at:[0,9.2,0],lum:[-1,0,0],tho:[-1,0,0],...o});S2.forEach(s=>{const p=f[s]||{};c.leg(s,{a:[sg(s)*(p.x??1.15),c.soleH,p.z??0],k:[sg(s)*.05,0,1],ff:[sg(s)*.1,0,1]})})};
/* ---------- сидя на стуле ---------- */
const SEAT=[0,4.6,-.1];
const sit=(c,o={},skip)=>{c.body({q:c.E(-2,0,0),at:[0,5.5,0],lum:[3,0,0],...o});c.move(0,4.6-.22-c.low('pelvis'),0);S2.forEach(s=>s!==skip&&c.leg(s,{a:[sg(s)*1.3,c.soleH,4.3],k:[sg(s)*.12,1,.6],ff:[sg(s)*.12,0,1]}))};
const lap=(c,s)=>{const k=c.KN[s];c.arm(s,{w:[k.x-sg(s)*.05,k.y+.88,k.z-1.4],e:[sg(s),-.6,-.2],hd:[-sg(s)*.1,-.25,1],pn:[0,-1,0]})};
/* точка в осях кости: ладонь на груди, животе */
const loc=(c,b,x,y,z)=>c.V(x,y,z).applyQuaternion(c.WQ[c.B[b]]).add(c.X(b));
/* ---------- на полу ---------- */
/* сидя на полу с опорой руками сзади */
const floorSit=(c,l=-16)=>{c.body({q:c.E(l,0,0),at:[0,1,0],lum:[8,0,0],tho:[6,0,0],neck:[4,0,0]});c.move(0,-c.low('pelvis')-.3,0);const z=c.X('upperleg01','L').z;S2.forEach(s=>{const h=c.X('upperarm01',s);c.arm(s,{w:[h.x+sg(s)*.55,.5,h.z-1.6],e:[sg(s)*.4,.1,-1],hd:[sg(s)*.35,-.05,-1],pn:[0,-1,0],scap:0})});return z};
const flatLeg=(c,s,o=0)=>{const h=c.X('upperleg01',s),L=c.LT+c.LS-.02,dy=.62-h.y;c.leg(s,{a:[h.x+sg(s)*(.35+o),.62,h.z+Math.sqrt(L*L-dy*dy-.2)],k:[0,1,.1],ff:[sg(s)*.25,1,.25],fu:[0,.25,-1]})};
/* лёжа на левом боку, ноги согнуты, голова на руке */
const side=(c,o={},legs=true,up=0)=>{c.body({q:c.AX(0,0,1,0).multiply(c.SIDE),at:[0,2,0],lum:[6,9,0],tho:[4,7,0],neck:[8,4,0],cl:{L:[4,24]},...o});c.move(0,-c.low('torso')-.16+up,0);
 if(legs){const h=c.X('upperleg01','L'),f=[h.x+1,h.z+5.2];c.leg('L',{a:[f[0]-.35,.4,f[1]],k:[1,.14,.1],ff:[.8,-.02,.6],fu:[.6,0,-.8]});c.leg('R',{a:[f[0]-.3,1.5,f[1]-.05],k:[1,.02,.1],ff:[.8,-.02,.6],fu:[.6,0,-.8]})}};
const pillow=c=>{const s=c.X('upperarm01','L'),hd=c.X('head');c.arm('L',{w:[hd.x+.1,.36,hd.z-1],e:[1,-.1,-.6],hd:[-.5,-.05,-1],pn:[0,1,0],scap:.7})};
/* лёжа на животе ровно: лоб на кистях */
const proneFlat=(c,o={})=>{const f=(p,n)=>{prone(c,{y:1.02,pit:p,lum:o.lum??-6,tho:o.tho??-3,neck:n});c.move(0,-c.low('torso')-.02,0)};let a=-12,b=12;for(let k=0;k<7;k++){const m=(a+b)/2;f(m,0);c.low('pelvis')>c.low('upper')+.16?b=m:a=m}const P=(a+b)/2;let lo=-50,hi=40;for(let k=0;k<9;k++){const m=(lo+hi)/2;f(P,m);c.low('head')>.42?lo=m:hi=m}f(P,lo)};
/* ---------- наклоны вбок: общая основа ---------- */
const bend=(c,x,e,cross)=>{const k=x*(1-e*.25);stand(c,{q:c.E(e*x*9,-3*k,0),at:[k*(cross?.55:.3),cross?9.0:9.17,0],lum:[-1+e*x*16,15*k,e*x*-10],tho:[-1+e*x*10,13*k,0],neck:[0,8*k,0]},cross?{L:{x:-1.75,z:-1.7},R:{x:.15,z:.55}}:{});
 const h=c.X('upperarm01','L'),a=(4+44*k)*c.D;c.arm('L',{w:[h.x-Math.sin(a)*4.95,h.y+Math.cos(a)*4.95,h.z+.2+e*x*1.6],e:[1,.2,-.25],hd:[-Math.sin(a+.25),Math.cos(a+.25),0],pn:[-Math.cos(a),-Math.sin(a),0]});
 const g=c.X('upperarm01','R');c.arm('R',{w:[Math.min(g.x-.35,-2.1),Math.max(g.y-5,8.6-2.0*k),.45],e:[-.6,0,-1],hd:[.03,-1,.1],pn:[1,0,-.1]});return{level:.15+.85*x}};
const FLANK=[{p:[1.35,2.5,-.1,1.15],k:-1},{p:[1.45,4.1,-.3,1.15],k:-1}],LAT=[1.4,3.7,-.45,1.35];
/* ---------- тяги резинки ---------- */
const POST=8.2;
const row=(c,x,e,{w0,w1,el,A,pn,tw=0,one,cl=6})=>{stand(c,{q:c.E(3-e*x*13,0,tw*x),at:[0,9.08,0],lum:[-2-e*x*8,0,0],tho:[-3-x*2,0,tw*x*.8],neck:[-1,0,-tw*x*1.4],cl:S2.reduce((o,s)=>(o[s]=[e*x*14,one&&s=='R'?0:cl-x*cl*2.6],o),{})},{L:{z:-.55},R:{z:.65}});const P=[];
 S2.forEach(s=>{if(one&&s=='R')return hips(c,s);const h=c.X('upperarm01',s),W=[0,1,2].map(i=>c.mix(w0[i],w1[i],x)),w=[sg(s)*W[0],W[1],W[2]];w[2]=c.mix(h.z+w0[2],h.z+w1[2],x);const n=c.V(0,A-W[1],POST-w[2]).normalize();c.arm(s,{w,e:[sg(s)*el[0],el[1],el[2]],hd:[n.x-sg(s)*.05,n.y*.6,1],pn:pn(s),scap:.4});const q=c.X('wrist',s);P.push([q.x+n.x*.8,q.y+n.y*.6,q.z+.85])});
 return{level:.1+.9*x,band:one?[P[0],[0,A,POST-.4]]:[P[0],[0,A,POST-.4],P[1]]}};
/* ---------- у стены лицом ---------- */
const palms=(c,z,y=12.7,x=1.85)=>S2.forEach(s=>c.arm(s,{w:[sg(s)*x,y,z],e:[sg(s)*.8,-1,-.2],hd:[0,1,.03],pn:[0,0,1],scap:.3}));
/* плавная кривая через опорные точки (монотонная, без перелётов) */
const keys=(x,X,Y)=>{const n=X.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));for(let i=0;i<n;i++)m.push(i==0?0:i==n-1?0:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));let i=0;while(i<n-2&&x>X[i+1])i++;const h=X[i+1]-X[i],t=(x-X[i])/h,q=t*t,k=q*t;return(2*k-3*q+1)*Y[i]+(k-2*q+t)*h*m[i]+(3*q-2*k)*Y[i+1]+(k-q)*h*m[i+1]};
/* гантель: половина длины до торца, радиус торца */
const DH=1.25,DR=.37;
const NEAR_FOOT=at(3,c=>[c.X('foot','L').x,1.3,c.X('foot','L').z+.7]);

const HOME={
open_book:{contact:['таз'],seq:rep('Откройте руку','выдох, взгляд за рукой','Удержание','2 секунды','Верните руку','вдох',[2.4,2,2.4]),mat:1,matX:.05,side:-1,stretch:{pec:1},
 cam:{main:I([.75,.75,.35]),top:I([.2,1,.05],'Сверху'),back:I([-1,.5,.3],'Сзади')},
 pose(c,x,e){const rl=e*x*34;side(c,{q:c.AX(0,0,1,rl).multiply(c.SIDE),lum:[6,4,-13*x*(1-e*.7)],tho:[2-6*x,3,-50*x*(1-e*.45)],neck:[4,2,-26*x],cl:{L:[4,20]}},!(e>.02));
  if(e>.02){const h=c.X('upperleg01','L'),f=[h.x+1,h.z+5.2],u=rl*c.D;c.leg('L',{a:[f[0]-.35,.4,f[1]],k:[1,.14,.1],ff:[.8,-.02,.6],fu:[.6,0,-.8]});c.leg('R',{a:[f[0]-.3-x*e*.6,1.5+x*e*.3,f[1]-.05],k:[Math.cos(u),.02+Math.sin(u),.1],ff:[.8,.1,.6],fu:[.6,0,-.8]})}
  const s=c.X('upperarm01','L');c.arm('L',{w:[s.x+4.7,.42,s.z-.3],e:[0,.2,1],hd:[1,0,0],pn:[0,1,0],scap:.3});
  const g=c.X('upperarm01','R'),a=c.mix(-24,152,x)*c.D,L=4.95;c.arm('R',{w:[g.x+Math.cos(a)*L,Math.max(.5,g.y+Math.sin(a)*L),g.z-.25-x*.5],e:[0,-.1,1],hd:[Math.cos(a),Math.sin(a),0],pn:[Math.sin(a),-Math.cos(a),0],scap:.2});return{level:.1+.9*x}}},
neck_rotation:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Поворот','медленно, до натяжения','Удержание','плечи на месте','В центр','',[2.2,1.4,2]),seat:SEAT,side:-1,stretch:{uptrap:.6},spots:[{p:[.55,6.75,.35,.75],k:-1}],
 cam:{main:I([.25,.1,1],'Спереди'),near:I([.1,.12,1],'Шея ближе',at(3.6,c=>c.X('neck02').toArray())),top:I([.2,1,.5],'Сверху')},
 pose(c,x,e){sit(c,{tho:[0,-e*x*8,0],neck:[e*x*12,e*x*-14,66*x*(1-e*.25)],cl:{L:[e*x*16,0],R:[e*x*16,0]}});S2.forEach(s=>lap(c,s));return{level:.1+.9*x}}},
side_bend:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Тянитесь вверх и вбок','как будто растёте в длину','Удержание',HOLD,'Назад','медленно',[2.4,3,2.2]),side:1,spots:FLANK,
 cam:{main:I([.95,.12,.75],'Сбоку'),front:I([.1,.1,1],'Спереди'),back:I([.4,.15,-1],'Сзади')},pose:(c,x,e)=>bend(c,x,e,false)},
ql_cross:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Тянитесь по дуге','нога сзади накрест','Удержание',HOLD,'Назад','медленно',[2.4,3,2.2]),side:1,spots:FLANK,
 cam:{main:I([.95,.12,.75],'Сбоку'),front:I([.1,.1,1],'Спереди'),back:I([.4,.15,-1],'Сзади')},pose:(c,x,e)=>bend(c,x,e,true)},
side_plank:{contact:['предплечьеL','голеньL'],seq:rep('Таз вверх','выдох','Удержание','плечо, таз и колени на линии','Вниз','медленно',[1.8,3,1.8]),mat:1,matX:-.1,side:1,work:{gmed:1},workErr:{gmed:.3},spots:[{p:[1.35,2.6,.1,1.15],k:1}],
 cam:{main:I([1,.3,.25]),back:I([-1,.35,.3],'Сзади'),feet:I([.4,.3,1],'От стоп')},
 pose(c,x,e){const u=x*(1-e*.6),hy=c.mix(.98,1.95,u),put=th=>{c.body({q:c.AX(1,0,0,th).multiply(c.SIDE),at:[0,2,0],lum:[2+e*x*10,c.mix(13,1,u),e*x*8],tho:[0,c.mix(12,0,u),e*x*8],neck:[2,c.mix(-12,0,u),0],cl:{L:[6,0]}});const q=c.X('upperarm01','L');c.move(-q.x,2.95-q.y,-q.z)};let a=-25,b=35;for(let k=0;k<11;k++){const m=(a+b)/2;put(m);c.X('upperleg01','L').y>hy?a=m:b=m}put((a+b)/2);
  const h=c.X('upperleg01','L'),ty=c.clamp((.62-h.y)/c.LT,-.9,.9),t=[.04,ty,Math.sqrt(1-ty*ty)];S2.forEach(s=>c.legDir(s,{t:s=='L'?t:[t[0],t[1]-.02,t[2]],sh:[-1,s=='L'?-.03:-.05,.12],front:[.1,0,1],ff:[-.6,0,.8],fu:[.8,0,.6]}));
  const s=c.X('upperarm01','L');c.arm('L',{w:[s.x+2.6,.35,s.z-.1],e:[-.25,-1,0],hd:[1,0,0],pn:[0,-1,0],scap:0});const g=c.X('upperleg01','R'),r=c.X('upperarm01','R');c.arm('R',{w:[g.x+.5,g.y+1.12,g.z-1.5],e:[-.3,1,-.2],hd:[-.1,-.35,1],pn:[0,-1,-.2],scap:0});return{level:.15+.85*x}}},
knee_wall:{contact:['стопаL','стопаR'],plant:['L'],seq:rep('Колено к стене','пятка прижата к полу','Коснитесь','','Назад','медленно',[1.8,.9,1.8]),wall:{p:[0,0,5.15],ry:0},side:1,stretch:{calf:1},key:[2,3,-1.6],
 cam:{main:I([1,.14,-.3]),side:I([1,.05,0],'Сбоку'),near:I([1,.15,-.15],'Стопа ближе',at(3.4,()=>[1,2.4,3.4]))},
 pose(c,x,e){const F=2.05,put=y=>{c.body({q:c.E(c.mix(3,6,x),0,0),at:[0,y,c.mix(.5,2.1,x)],lum:[-1,0,0],tho:[0,0,0],neck:[-4,0,0]});c.leg('L',{...toe(c,[1.15-e*x*.1,F+1.5],e*x*24,0),k:[.03-e*x*.5,0,1]})};let a=6.8,b=9.1;for(let k=0;k<11;k++){const m=(a+b)/2;put(m);c.KN.L.z<c.mix(2.9,4.5,x)?b=m:a=m}put((a+b)/2);
  c.leg('R',{...toe(c,[-1.2,-.55],14+16*x,-3),k:[-.05,0,1]});palms(c,4.35,12.4);return{level:.12+.88*x}}},
scalene:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Наклон головы','подбородок чуть вверх','Удержание',HOLD,'Назад','медленно',[2.2,3.2,1.8]),seat:SEAT,side:1,spots:[{p:[.55,6.7,.4,.85],k:-1}],
 cam:{main:I([.35,.12,1],'Спереди'),near:I([.45,.12,1],'Шея ближе',at(3.4,c=>c.X('neck02').toArray()))},
 pose(c,x,e){sit(c,{neck:[-(13+e*26)*x,24*x,8*x],cl:{L:[-6*x+e*x*16,0]}});lap(c,'L');const w=loc(c,'spine01',-.1,.85,1.75);c.arm('R',{w:w.toArray(),e:[-1,-.7,-.1],hd:[1,.45,-.1],pn:[0,-.1,-1],scap:0});return{level:.15+.85*x}}},
doorway_pec:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Шаг вперёд','лопатки вниз','Удержание',HOLD,'Назад','медленно',[2.2,3,2]),posts:[[5.1,.95,1.2,.6],[-5.1,.95,1.2,.6]],stretch:{pec:1},key:[1.4,3,2.6],
 cam:{main:I([.42,.14,1],'Спереди'),side:I([1,.12,.55],'Сбоку'),back:I([.5,.25,-1],'Сзади')},
 pose(c,x,e){stand(c,{q:c.E(4+x*3-e*x*8,0,0),at:[0,8.85,c.mix(-.35,1.05,x)],lum:[-2-e*x*20,0,0],tho:[-3,0,0],neck:[-3,0,0],cl:{L:[e*x*12,-6*x],R:[e*x*12,-6*x]}},{L:{z:2.1},R:{z:-1.7}});
  S2.forEach(s=>c.arm(s,{w:[sg(s)*4.72,16.0,.42],e:[sg(s)*.9,-1,-.15],hd:[0,1,.03],pn:[0,0,1],scap:.35}));return{level:.1+.9*x}}},
ham_strap:{contact:['таз','спина','голова'],seq:rep('Нога вверх','колено прямое','Удержание',HOLD,'Вниз','медленно',[2.4,3,2.4]),mat:1,side:1,stretch:{ham:1,calf:.35},
 cam:{main:I([1,.3,.3]),side:I([1,.06,0],'Сбоку'),back:I([-1,.4,.4],'С другой стороны')},
 pose(c,x,e){lay(c,{q:c.pit(3+e*x*9),lum:[3+e*x*8,0,0],tho:[2,0,0]});flatLeg(c,'R');const a=c.mix(46,82,x)*c.D,kb=e*x*42*c.D,t=[.05,Math.sin(a+kb*.4),Math.cos(a+kb*.4)],b=a-kb*.8,d=[.03,Math.sin(b),Math.cos(b)],n=[0,Math.cos(b),-Math.sin(b)];c.legDir('L',{t,sh:d,front:n,ff:[0,n[1]+d[1]*.1,n[2]+d[2]*.1],fu:[0,-d[1],-d[2]]});
  const f=c.X('foot','L'),so=[f.x,f.y+d[1]*.75+n[1]*.7,f.z+d[2]*.75+n[2]*.7];const P=[];S2.forEach(s=>{const h=c.X('upperarm01',s),v=c.V(...so).sub(h).normalize(),w=h.clone().addScaledVector(v,4.1);w.x=f.x*.6+sg(s)*.55;c.arm(s,{w:w.toArray(),e:[sg(s),-.7,0],hd:v.toArray(),pn:[-sg(s),0,0],scap:.2});const q=c.X('wrist',s);P.push([q.x,q.y+v.y*.8,q.z+v.z*.8])});
  return{level:.15+.85*x,band:[P[0],[so[0]+.42,so[1],so[2]],[so[0]-.42,so[1],so[2]],P[1]],bandC:'#f3b58f',bandW:.13}}},
cat_cow:{contact:['голеньL','голеньR','кистьL','кистьR'],seq:[T(2.6,1,'Прогнитесь','вдох, взгляд вперёд'),T(4.2,-1,'Округлите спину','выдох, подбородок к груди'),T(1.8,0,'В центр')],mat:1,stretch:{erector:1},
 cam:{main:I([1,.3,-.25]),side:I([1,.06,0],'Сбоку'),top:I([.4,1,0],'Сверху')},
 pose(c,x,e){const u=Math.max(0,x),d=Math.max(0,-x);c.body({q:c.PRO.clone().multiply(c.E(-4+x*13,0,0)),at:[0,4.95,0],lum:[-22*u+26*d,0,0],tho:[-12*u+24*d,0,0],neck:[-8-24*u*(1+e*1.2)+34*d,0,0]});
  c.move(0,5.15-(c.X('upperarm01','L').y+c.X('upperleg01','L').y)/2+.05,0);S2.forEach(s=>{const h=c.X('upperleg01',s);c.leg(s,{a:[-sg(s)*1.15,.55,.1+4.25],k:[0,-1,-.6],ff:[-sg(s)*.03,-.45,1],fu:[0,-1,-.45]});const g=c.X('upperarm01',s);c.arm(s,{w:[-sg(s)*1.95,.62,-4.75],e:[-sg(s)*.2,0,1],hd:[0,-.3,-1],pn:[0,-1,.2],scap:0})});return{level:.12+.88*d}}},
side_abduction:{contact:['таз','плечоL'],seq:rep('Нога вверх','чуть назад, носок вперёд','Удержание','таз неподвижен','Вниз','медленно',[1.7,1.3,2.2]),mat:1,matX:.12,side:-1,work:{gmed:1,glute:.4},workErr:{gmed:.35,quad:.8},
 cam:{main:I([1,.4,.5]),back:I([-1,.4,.45],'Сзади'),feet:I([.4,.25,1],'От стоп')},
 pose(c,x,e){side(c,{lum:[3,8,0],tho:[3,6,0]});pillow(c);const a=c.mix(-9,29,x)*c.D,f=-.08-.1*x+e*x*.45,k=e*x*70*c.D;c.legDir('R',{t:[f,Math.sin(a),Math.cos(a)],sh:[f,Math.sin(a),Math.cos(a)],front:[Math.cos(k),Math.sin(k),0],ff:[Math.cos(k),Math.sin(k),.15],fu:[.15,0,-1]});
  const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+2.2,.7,g.z+1.6],e:[-.1,.7,.9],hd:[.8,.2,.1],pn:[0,-1,0]});return{level:.12+.88*x}}},
wall_slide:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Руки вверх','предплечья у стены','Верх','лопатки тяните вниз','Вниз','до буквы W',[2.4,.9,2.4]),wall:{p:[0,0,-1.72],ry:0},work:{midback:1},workErr:{midback:.35,uptrap:1,erector:.7},key:[1.8,3,2.2],
 cam:{main:I([.35,.12,1],'Спереди'),side:I([1,.12,.55],'Сбоку')},
 pose(c,x,e){c.body({q:c.E(0,0,0),at:[0,9.1,0],lum:[2-e*x*20,0,0],tho:[-3-e*x*6,0,0],neck:[-7,0,0],nod:7,cl:{L:[e*x*16,-8],R:[e*x*16,-8]}});c.move(0,0,-1.42-.1-c.low('torso',c.V(0,0,1)));S2.forEach(s=>{c.leg(s,{a:[sg(s)*1.15,c.soleH,.75],k:[sg(s)*.05,0,1],ff:[sg(s)*.1,0,1]});const h=c.X('upperarm01',s);
   c.arm(s,{w:[sg(s)*c.mix(3.9,3.6,x),h.y+c.mix(1.75,4.35,x),-1.05+e*x*.8],e:[sg(s),-1.1,-.12],hd:[sg(s)*.08,1,0],pn:[0,0,1],scap:.8})});return{level:.35+.65*x}}},
lat_pull:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Локти вниз к рёбрам','плечи от ушей, выдох','Удержание','3 секунды','Вверх','медленно',[1.9,2.4,2.3]),seat:SEAT,work:{midback:.6},workErr:{midback:.2,uptrap:1},spots:[{p:LAT,k:1}],
 cam:{main:I([.55,.22,-1],'Сзади'),front:I([.45,.12,1],'Спереди')},
 pose(c,x,e){sit(c,{lum:[1-e*x*14,0,0],tho:[-3,0,0],cl:{L:[e*x*20,0],R:[e*x*20,0]}});const P=[];S2.forEach(s=>{const h=c.X('upperarm01',s);c.arm(s,{w:[sg(s)*c.mix(2.7,3.1,x),h.y+c.mix(4.75,.45+e*.9,x),h.z+c.mix(.5,.8,x)],e:[sg(s)*.7,-1,-.1],hd:[0,1,.1],pn:[0,0,1],scap:.8});const q=c.X('wrist',s);P.push([q.x-sg(s)*.1,q.y+.85,q.z+.25])});return{level:.12+.88*x,band:P,bandC:'#f3b58f',bandW:.16}}},
thoracic_ext:{contact:['таз','стопаL','стопаR'],plant:['L','R'],seq:rep('Прогнитесь в груди','выдох','Удержание','дышите спокойно','Вернитесь','вдох',[2.2,1.4,2.2]),mat:1,stretch:{pec:.8,abs:.4},
 cam:{main:I([1,.3,.3]),side:I([1,.06,0],'Сбоку')},
 pose(c,x,e){const r=.62,ex=c.mix(-2,38,x),put=p=>c.body({q:c.pit(p),at:[0,1,0],lum:[8-e*x*26,0,0],tho:[-ex*(1-e*.5),0,0],neck:[14-6*x,0,0]});let a=-30,b=12;for(let k=0;k<10;k++){const m=(a+b)/2;put(m);c.move(0,-c.low('pelvis')-.2,0);c.X('spine01').y>2*r+.95?a=m:b=m}put((a+b)/2);c.move(0,-c.low('pelvis')-.2,-c.X('spine01').z);feet(c,8.2);
  const hd=c.X('head'),Q=c.WQ[c.B.head];S2.forEach(s=>{const w=c.V(sg(s)*1.05,.55,-.95).applyQuaternion(Q).add(hd),h=c.V(-sg(s),.35,-.25).applyQuaternion(Q),p=c.V(0,0,1).applyQuaternion(Q);c.arm(s,{w:w.toArray(),e:[sg(s),.05,-.1],hd:h.toArray(),pn:p.toArray(),scap:.5})});
  const z=c.X('spine01');return{level:.12+.88*x,rollr:{p:[0,r,z.z-.1+e*x*2.2],ax:[1,0,0],r,l:4.4}}}},
pelvic_tilt:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:rep('Прижмите поясницу','выдох','Удержание','5 секунд','Расслабьтесь','вдох',[1.8,3,1.8]),mat:1,work:{abs:1,glute:.35},workErr:{abs:.3,quad:.7,glute:.8},
 cam:{main:I([1,.28,.35]),side:I([1,.04,0],'Сбоку'),near:I([1,.12,.1],'Поясница ближе',at(3.4,c=>c.X('spine05').toArray()))},
 pose(c,x,e){if(e*x>.03)lay(c,{q:c.pit(8+e*x*18),lum:[9,0,0],tho:[3+e*x*6,0,0]});else layArch(c,8,9,3,(1-x)*24);feet(c,8);flatArms(c);return{level:.08+.92*x}}},
glute_set:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:rep('Сожмите ягодицы','таз на полу','Удержание','5 секунд, дышите','Отпустите','',[1.2,3.4,1.2]),mat:1,work:{glute:1},workErr:{erector:1,glute:.4},
 cam:{main:I([.95,.12,.55]),side:I([1,.04,0],'Сбоку'),feet:I([.35,.25,1],'От стоп')},
 pose(c,x,e){layArch(c,4+x*2,4+x*2,2,e*x*30);feet(c,8);flatArms(c);return{level:.05+.95*x}}},
prone_hip_lift:{contact:['таз'],seq:rep('Бедро вверх','2–3 см, сожмите ягодицу','Удержание','3 секунды','Вниз','медленно',[1.5,2.4,1.7]),mat:1,side:1,work:{glute:1,ham:.35},workErr:{glute:.4,erector:1},
 cam:{main:I([-1,.5,.45]),side:I([-1,.08,.1],'Сбоку'),top:I([-.4,1,.2],'Сверху')},
 pose(c,x,e){proneFlat(c,{lum:-6-e*x*20,tho:-3-e*x*8});const hd=c.X('head');S2.forEach(s=>{const k=-sg(s);c.arm(s,{w:[hd.x+k*1.15,.35,hd.z-.55],e:[k,-.1,.3],hd:[-k,-.02,-.25],pn:[0,-1,0],scap:.4})});
  const h=c.X('upperleg01','R');c.leg('R',{a:[1.25,.62,h.z+8.55],k:[.1,-1,0],ff:[.1,-.62,1],fu:[0,-1,-.62]});const a=c.mix(-3,9+e*14,x)*c.D;c.legDir('L',{t:[-.03,Math.sin(a),Math.cos(a)],sh:[0,1,-.06],front:[0,-.2,1],ff:[0,.1,1],fu:[0,-1,.1]});return{level:.1+.9*x}}},
gmed_wall:{contact:['стопаL'],plant:['L'],seq:rep('Давите бедром в стену','таз ровно','Удержание','10 секунд, дышите','Отпустите','',[1.4,3.4,1.4]),wall:{p:[-2.9,0,0],ry:90},side:1,work:{gmed:1,glute:.35},workErr:{gmed:.3},key:[2.4,3,1.6],
 cam:{main:I([.75,.12,1],'Спереди'),back:I([.8,.2,-1],'Сзади')},
 pose(c,x,e){c.body({q:c.E(0,e*x*9,0),at:[.05+e*x*.35,9.17,0],lum:[0,-e*x*9,0],tho:[0,-e*x*4,0]});c.leg('L',{a:[.95,c.soleH,0],k:[.05,0,1],ff:[.08,0,1]});c.legDir('R',{t:[-.13-.05*x,.0,1],sh:[-.02,-1,-.08],front:[0,.1,1],ff:[-.03,-.12,1],fu:[0,1,.12]});hips(c,'L');lap(c,'R');return{level:.12+.88*x}}},
neck_nod_lying:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:rep('Кивок «да»','затылок скользит','Удержание','10 секунд, легко','Отпустите','',[1.7,3.2,1.6]),mat:1,work:{neckflex:1},workErr:{uptrap:1,neckflex:.3},
 cam:{main:I([1,.4,-.3]),near:I([1,.1,-.25],'Голова ближе',at(3,c=>c.X('neck03').toArray()))},
 pose(c,x,e){lay(c,{q:c.pit(2),lum:[2,0,0],tho:[2,0,0],headY:.26+e*x*1.5});const b=c.WQ[c.B.head];b.multiply(c.E(c.mix(-6,11,x),0,0));feet(c,8);flatArms(c);const h=c.X('head');return{level:.12+.88*x,towel:[0,.13,h.z-.7]}}},
wall_push:{contact:['стопаL','стопаR'],seq:rep('Грудь к стене','локти вдоль тела','Внизу','тело прямое','Выпрямите руки','выдох',[2,.8,2]),wall:{p:[0,0,5.15],ry:0},work:{pec:.45},spots:[{p:[2.75,4.45,-.05,1.15],k:1}],workErr:{pec:.8,uptrap:.7},key:[2,3,-1.4],
 cam:{main:I([1,.14,-.4]),side:I([1,.05,0],'Сбоку'),back:I([.55,.3,-1],'Сзади')},
 pose(c,x,e){const th=c.mix(9.5,20.5,x)*c.D,H=8.6,az=-2.35;c.body({q:c.E(th/c.D,0,0),at:[0,9,0],lum:[-1-e*x*14,0,0],tho:[0,0,0],neck:[-3+e*x*22,0,0]});const h=c.X('upperleg01','L');c.move(0,c.soleH+H*Math.cos(th)-h.y,az+H*Math.sin(th)-h.z);S2.forEach(s=>{c.leg(s,{a:[sg(s)*1.15,c.soleH,az],k:[0,0,1],ff:[sg(s)*.05,0,1]});c.arm(s,{w:[sg(s)*1.75,12.35,4.3],e:[sg(s)*(.12+e*1.6),-1+e*.6,-.35],hd:[0,1,.03],pn:[0,0,1],scap:.2})});return{level:.35+.65*x}}},
calf_one:{contact:['стопаL'],seq:rep('На носок','как можно выше','Верх','2 секунды','Вниз','3 секунды',[1.5,2,3]),wall:{p:[0,0,4.6],ry:0},side:1,work:{calf:1},key:[2,3,-1.6],
 cam:{main:I([1,.14,-.55]),near:I([1,.15,-.45],'Стопа ближе',NEAR_FOOT),back:I([.35,.2,-1],'Сзади')},
 pose(c,x,e){const u=x*(1-e*.55),F=toe(c,[.75,1.5],u*36,3),l=F.a[1]-c.soleH;c.body({q:c.E(2+e*x*7,0,0),at:[.1,9.17+l*.98-e*x*.35,.05+u*1.0],lum:[-1,0,0],tho:[-1,0,0]});c.leg('L',{...F,k:[.03,0,1]});c.legDir('R',{t:[-.05,-1,.05],sh:[0,-.18,-1],front:[0,.1,1],ff:[0,-1,.15],fu:[0,.15,1]});
  S2.forEach(s=>{const h=c.X('upperarm01',s);c.arm(s,{w:[sg(s)*1.7,h.y-.7,3.72],e:[sg(s)*.5,-1,-.2],hd:[0,1,.25],pn:[0,0,1],scap:.1})});return{level:.12+.88*x}}},
calf_both:{contact:['стопаL','стопаR'],seq:rep('На носки','вес над большим и вторым пальцем','Верх','пятки ровно','Вниз','медленно',[1.6,1.5,2.4]),wall:{p:[0,0,4.6],ry:0},work:{calf:1},key:[2,3,-1.6],
 cam:{main:I([.8,.14,-.9],'Сзади'),near:I([.3,.15,-1],'Стопы ближе',at(3.2,()=>[0,1.2,.6])),side:I([1,.08,0],'Сбоку')},
 pose(c,x,e){let l=0;const F=S2.map(s=>{const f=toe(c,[sg(s)*(1.15+e*x*.1),1.5],x*36,sg(s)*(3-e*x*26));l=f.a[1]-c.soleH;return f});c.body({q:c.E(2,0,0),at:[0,9.17+l*.98,.05+x*1],lum:[-1,0,0],tho:[-1,0,0]});S2.forEach((s,i)=>{c.leg(s,{...F[i],k:[sg(s)*.04,0,1]});const h=c.X('upperarm01',s);c.arm(s,{w:[sg(s)*1.7,h.y-.7,3.72],e:[sg(s)*.5,-1,-.2],hd:[0,1,.25],pn:[0,0,1],scap:.1})});return{level:.12+.88*x}}},
piriformis:{contact:['спина','голова'],seq:rep('Подтяните бедро','выдох','Удержание',HOLD,'Чуть отпустите','',[2.2,3.2,1.8]),mat:1,side:1,stretch:{glute:1},
 cam:{main:I([1,.32,.55]),feet:I([.4,.3,1],'От стоп'),back:I([-1,.35,.4],'С другой стороны')},
 pose(c,x,e){const P=c.mix(-1,5,x);lay(c,{q:c.pit(P),lum:[P*.7,0,0],tho:[2,0,0],...(e>.02?{neckFix:c.mix(4,46,e*x)}:{})});const a=c.mix(98,116,x)*c.D;c.legDir('R',{t:[-.1,Math.sin(a),Math.cos(a)],sh:[0,-.08,1],ff:[0,.95,.3],fu:[0,.3,-.95]});
  const k=c.KN.R,hl=c.X('upperleg01','L');c.leg('L',{a:[k.x+.35,k.y+.35,k.z-1.15],k:[1,.35,.75],ff:[-.35,.8,-.4],fu:[.8,.35,.2]});const h=c.X('upperleg01','R');S2.forEach(s=>{const q=h.clone().lerp(k,.62);c.arm(s,{w:[q.x+sg(s)*.95,q.y-.15,q.z+.35],e:[sg(s),-.8,0],hd:[-sg(s),.15,.35],pn:[-sg(s)*.2,0,-1],scap:.2})});return{level:.2+.8*x}}},
soleus:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Согните оба колена','пятка на полу','Удержание',HOLD,'Вверх','медленно',[2.2,3.2,2]),wall:{p:[0,0,5.15],ry:0},side:1,stretch:{calf:1},key:[2,3,-1.6],
 cam:{main:I([1,.14,-.42]),side:I([1,.05,0],'Сбоку'),near:I([1,.2,-.4],'Стопа ближе',at(3,c=>[1,1.9,c.X('foot','L').z+.8]))},
 pose(c,x,e){const y=c.mix(8.6,7.35,x*(1-e*.8));c.body({q:c.E(c.mix(3,6,x),0,0),at:[0,y,c.mix(.3,.75,x)],lum:[-1,0,0],tho:[-1,0,0],neck:[-3,0,0]});c.leg('R',{a:[-1.15,c.soleH,1.75],k:[-.05,0,1],ff:[-.04,0,1]});c.leg('L',{...toe(c,[1.15,.1],e*x*22,1),k:[.04,0,1]});palms(c,4.3,12.1);return{level:.12+.88*x}}},
scaption:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Рука вверх','до уровня плеча, палец вверх','Верх','плечо вниз','Вниз','3 секунды',[2,.9,3]),side:1,spots:[{p:[1.95,5.75,.15,1],k:1}],workErr:{uptrap:1},
 cam:{main:I([1,.14,-.2],'Сбоку'),front:I([.1,.12,1],'Спереди'),back:I([.7,.2,-1],'Сзади')},
 pose(c,x,e){stand(c,{tho:[-1,-e*x*7,0],neck:[0,e*x*8,0],cl:{L:[e*x*24,0]}});hang(c,'R');const h=c.X('upperarm01','L'),a=c.mix(7,88+e*8,x)*c.D,d=[.55,.835];c.arm('L',{w:[h.x+Math.sin(a)*d[0]*5.05+.25*(1-x),h.y-Math.cos(a)*5.05,h.z+Math.sin(a)*d[1]*5.05],e:[.6,-.3,-.8],hd:[Math.sin(a)*d[0],-Math.cos(a),Math.sin(a)*d[1]],pn:[-d[1],0,d[0]],scap:.25});return{level:.1+.9*x}}},
band_bridge:{...EX.glute_bridge,seq:rep('Таз вверх','колени врозь, выдох','Удержание','сожмите ягодицы, 2 секунды','Вниз','колени не сводите',[2,2,2.5]),work:{glute:1,gmed:1,ham:.35},workErr:{glute:.45,erector:1},cam:{main:I([1,.36,.62]),side:I([1,.08,0],'Сбоку'),feet:I([.4,.3,1],'От стоп')},
 pose(c,x,e){this.trunk(c,x,e);S2.forEach(s=>c.leg(s,{a:[sg(s)*1.45,c.soleH,c._z],k:[sg(s)*(.32-e*.62),1,0],ff:[sg(s)*.1,0,1]}));flatArms(c);const R=[];for(const[s,o]of[['L',[[0,1],[1,.15],[0,-1]]],['R',[[0,-1],[-1,.15],[0,1]]]]){const h=c.X('upperleg01',s),k=c.KN[s],p=k.clone().lerp(h,.2),d=k.clone().sub(h).normalize(),u=c.V(0,1,0).addScaledVector(d,-d.y).normalize();for(const[a,b]of o)R.push([p.x+a*.74,p.y+u.y*b*.74,p.z+u.z*b*.74])}return{level:.12+.88*x,band:[...R,R[0]],bandW:.13}}},
tva_breath:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:[T(1.8,1,'Вдох','спокойно, носом'),T(2.4,0,'Втяните пупок','выдох'),T(3.6,0,'Удержание','живот втянут, дышите')],mat:1,work:{abs:1},workErr:{erector:.9},
 cam:{main:I([1,.45,.35]),side:I([1,.08,0],'Сбоку'),top:I([.4,1,0],'Сверху')},
 pose(c,x,e){layArch(c,4,4,2,e*24);feet(c,8);S2.forEach(s=>{const k=sg(s),w=loc(c,'spine05',k*1.2,1.3,1.5+x*.12);c.arm(s,{w:[w.x,w.y,w.z],e:[k,-.6,-.1],hd:[-k,.05,.55],pn:[0,-1,0],scap:.1})});return{level:1-.85*x,breath:x*.9+e}}},
plank:{contact:['предплечьеL','предплечьеR'],seq:[T(1.6,1,'Выровняйте тело','ягодицы сжаты'),T(4.4,1,'Удержание','поясница не провисает, дышите'),T(1.4,0,'Опуститесь')],mat:1,work:{abs:1,glute:.55},workErr:{erector:1,abs:.25},
 cam:{main:I([1,.28,-.35]),side:I([1,.05,0],'Сбоку'),top:I([.4,1,0],'Сверху')},
 pose(c,x,e){const hy=c.mix(1.35,2.5,x)*(1-e)+c.mix(1.35,1.5,x)*e,lu=c.mix(-20,1,x)*(1-e)-26*e,put=p=>{c.body({q:c.PRO.clone().multiply(c.E(p,0,0)),at:[0,2,0],lum:[lu,0,0],tho:[c.mix(-8,2,x),0,0],neck:[-6,0,0]});const u=c.X('upperarm01','L');c.move(0,3.0-u.y,-u.z)};let a=-30,b=30;put(a);const y0=c.X('upperleg01','L').y;put(b);const up=c.X('upperleg01','L').y>y0;for(let k=0;k<11;k++){const m=(a+b)/2;put(m);(c.X('upperleg01','L').y<hy)==up?a=m:b=m}put((a+b)/2);
  S2.forEach(s=>{const h=c.X('upperleg01',s);c.leg(s,{a:[-sg(s)*1.1,1.72,h.z+8.5],k:[0,-1,0],ff:[0,-1,-.12],fu:[0,.12,-1]})});forearms(c,c.X('upperarm01','L').z);return{level:.15+.85*x}}},
knee_raise:{contact:['стопаL','стопаR'],seq:[T(1.6,1,'Левое колено вверх','выше таза'),T(1.2,1,'Удержание','2 секунды'),T(2.6,-1,'Правое колено вверх','корпус прямо'),T(1.2,-1,'Удержание','2 секунды'),T(1.4,0,'Вниз')],work:{quad:.6,abs:.6},workErr:{erector:1,quad:.5},spots:[{p:[.8,1.45,.55,.8],k:1}],
 cam:{main:I([.8,.12,1],'Общий'),side:I([1,.06,0],'Сбоку')},
 pose(c,x,e){const a=Math.abs(x);c.body({q:c.E(-e*a*15,0,0),at:[x*-.12,9.17,0],lum:[-1-e*a*6,0,0],tho:[-1,0,0]});S2.forEach(s=>{const v=Math.max(0,x*sg(s)),t=c.mix(-90,12-e*12,v)*c.D;if(v<.02)return c.leg(s,{a:[sg(s)*1.1,c.soleH,0],k:[sg(s)*.05,0,1],ff:[sg(s)*.08,0,1]});c.legDir(s,{t:[sg(s)*.05,Math.sin(t),Math.cos(t)],sh:[0,-1,-.02-.1*v],front:[0,.2,1],ff:[0,-.1,1],fu:[0,1,.1]})});S2.forEach(s=>hips(c,s));return{level:.15+.85*a}}},
band_row_one:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Локоть назад','лопатка вниз','Удержание','1 секунда','Верните руку','медленно',[1.6,1.2,2.3]),posts:[[0,POST,.5,.5]],ext:[[0,17,POST]],side:1,work:{midback:1},workErr:{midback:.4,uptrap:1},spots:[{p:LAT,k:.8}],key:[2,3,-1.4],
 cam:{main:I([1,.2,-.62]),side:I([1,.08,.05],'Сбоку'),back:I([.45,.25,-1],'Сзади')},pose:(c,x,e)=>row(c,x,e,{one:1,A:12.6,w0:[1.5,12.6,4.85],w1:[2.15,11.6,1.15],el:[.35,-.5,-1],pn:s=>[-sg(s),0,0],tw:e*24})},
face_pull:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Тяните к лицу','локти в стороны','Удержание','лопатки вместе','Верните','медленно',[1.7,1.3,2.3]),posts:[[0,POST,.5,.5]],ext:[[0,17,POST]],work:{midback:1},workErr:{midback:.4,uptrap:1},spots:[{p:[1.85,5.75,-.4,.85],k:.8}],key:[2,3,-1.4],
 cam:{main:I([1,.2,-.62]),side:I([1,.08,.05],'Сбоку'),back:I([.45,.25,-1],'Сзади')},pose:(c,x,e)=>row(c,x,e,{A:15.2,w0:[.75,14.9,4.8],w1:[2.1,15.6,1.45],el:[1,-.05,-.6],pn:s=>[-sg(s)*.4,-1,0]})},
band_row_low:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Локти назад','лопатки вниз и вместе','Удержание','1 секунда','Верните','медленно',[1.6,1.3,2.3]),posts:[[0,POST,.5,.5]],ext:[[0,17,POST]],work:{midback:1},workErr:{midback:.4,uptrap:1},spots:[{p:LAT,k:.8}],key:[2,3,-1.4],
 cam:{main:I([1,.2,-.62]),side:I([1,.08,.05],'Сбоку'),back:I([.45,.25,-1],'Сзади')},pose:(c,x,e)=>row(c,x,e,{A:10.6,w0:[1.2,11.2,4.5],w1:[1.95,10.75,1.2],el:[.3,-.3,-1],pn:s=>[-sg(s),0,0]})},
sleeper:{contact:['таз','плечоL'],seq:rep('Предплечье вниз','мягко второй рукой','Удержание',HOLD,'Вверх','медленно',[2.4,3.2,2]),mat:1,matX:.12,side:1,spots:[{p:[1.75,5.55,-.45,1],k:-1}],
 cam:{main:I([1,.4,.35]),top:I([.4,1,.1],'Сверху'),near:I([1,.45,.1],'Плечо ближе',at(4.2,c=>c.X('upperarm01','L').toArray()))},
 pose(c,x,e){side(c,{cl:{L:[0,14+e*x*20],R:[0,e*x*16]},tho:[4+e*x*6,7,e*x*12],lum:[6,9,0],neck:[8,-6,0]});const s=c.X('upperarm01','L'),a=c.mix(22,66+e*14,x)*c.D,E0=[s.x+2.5,.5,s.z-.15],w=[E0[0]+.05,E0[1]+Math.cos(a)*2.6,E0[2]+Math.sin(a)*2.6],m=[(s.x+w[0])/2,(s.y+w[1])/2,(s.z+w[2])/2];
  c.arm('L',{w,e:[E0[0]-m[0],E0[1]-m[1],E0[2]-m[2]],hd:[0,Math.cos(a),Math.sin(a)],pn:[-.1,-Math.sin(a),Math.cos(a)],scap:0});const q=c.X('wrist','L');c.arm('R',{w:[q.x-.7,q.y+.62,q.z-.35],e:[0,.5,1],hd:[1,-.3,.25],pn:[0,-1,.5],scap:0});return{level:.15+.85*x}}},
lat_roll:{contact:['стопаR'],seq:[T(2.8,1,'К середине спины','медленно'),T(1.4,1,'Замрите','плотное место, дышите'),T(2.8,0,'К подмышке','')],mat:1,matX:.05,side:1,spots:[{p:LAT,k:-1}],
 cam:{main:I([1,.35,.2]),back:I([-1,.4,.3],'Сзади'),top:I([.4,1,.1],'Сверху')},
 pose(c,x,e){const r=.7,z=-x*1.5;c.body({q:c.AX(1,0,0,7).multiply(c.SIDE),at:[0,2,0],lum:[4,8,0],tho:[2,4,0],neck:[4,12,0],cl:{L:[10,0]}});c.move(-c.X('spine01').x,r*2+1.38-c.X('spine01').y,z-c.X('spine01').z);const h=c.X('upperleg01','L');c.leg('L',{a:[h.x+.5,.5,h.z+8.3],k:[1,0,0],ff:[1,.05,.15],fu:[.15,0,-1]});c.leg('R',{a:[h.x+3,c.soleH,h.z+3.4],k:[.5,1,.1],ff:[.45,0,1]});
  const s=c.X('upperarm01','L');c.arm('L',{w:[s.x+.5,s.y+.2,s.z-4.8],e:[.3,-1,0],hd:[0,0,-1],pn:[1,.2,0],scap:.8});const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+2.7,.55,g.z+.6],e:[-.2,.7,.6],hd:[.8,-.1,-.35],pn:[0,-1,0],scap:0});return{rollr:{p:[.05,r,-.15+z*.5+e*2.6],ax:[1,0,0],r,l:4.2}}}},
band_ext_rot:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Предплечье наружу','локоть у рёбер','Удержание','','Верните','медленно',[1.6,1,2.2]),posts:[[-6.4,1.1,.5,.5]],ext:[[-6.4,17,1.1]],side:1,spots:[{p:[1.3,5.15,-.75,1],k:1}],workErr:{uptrap:.8},
 cam:{main:I([.35,.2,1],'Спереди'),back:I([.6,.3,-1],'Сзади'),top:I([.25,1,.6],'Сверху')},
 pose(c,x,e){stand(c,{cl:{L:[e*x*10,-6*x]}});hips(c,'R');const h=c.X('upperarm01','L'),f=c.mix(-48,34,x)*c.D,E0=[h.x+.3+e*x*1.5,h.y-2.45+e*x*.55,h.z+.05],w=[E0[0]+Math.sin(f)*2.6,E0[1]+.05,E0[2]+Math.cos(f)*2.6],m=[(h.x+w[0])/2,(h.y+w[1])/2,(h.z+w[2])/2];c.arm('L',{w,e:[E0[0]-m[0],E0[1]-m[1],E0[2]-m[2]],hd:[Math.sin(f),0,Math.cos(f)],pn:[-Math.cos(f),0,Math.sin(f)],scap:0});const q=c.X('wrist','L');
  return{level:.1+.9*x,band:[[q.x+Math.sin(f)*.85,q.y,q.z+Math.cos(f)*.85],[-6.2,E0[1],1.1]]}}},
wall_er_iso:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Давите кистью в стену','локоть у рёбер','Удержание','10 секунд, без движения','Отпустите','',[1.2,3.8,1.2]),wall:{p:[3.32,0,0],ry:90},side:1,spots:[{p:[1.3,5.15,-.75,1],k:1}],workErr:{uptrap:1},key:[-2,3,1.8],
 cam:{main:I([-.75,.2,1],'Спереди'),back:I([-.7,.3,-1],'Сзади'),near:I([-.6,.35,1],'Рука ближе',at(4.4,()=>[1.8,11.6,1]))},
 pose(c,x,e){stand(c,{cl:{L:[e*x*24,-4*x]},tho:[-1,-e*x*7,0]});hang(c,'R');const h=c.X('upperarm01','L'),f=(1+x*3)*c.D,E0=[h.x+.3,h.y-2.45,h.z+.05],w=[E0[0]+.42,E0[1]+.05,E0[2]+2.6],m=[(h.x+w[0])/2,(h.y+w[1])/2,(h.z+w[2])/2];c.arm('L',{w,e:[E0[0]-m[0],E0[1]-m[1],E0[2]-m[2]],hd:[.02,0,1],pn:[-1,0,0],scap:0});return{level:.1+.9*x}}},
it_roll:{contact:['предплечьеL','стопаR'],seq:[T(2.8,1,'К колену','не доходя до него'),T(1.4,1,'Замрите','плотное место, дышите'),T(2.8,0,'К тазу','медленно')],mat:1,matX:.05,side:1,spots:[{p:[1.75,-.9,.1,1.5],k:-1},{p:[1.65,-2.2,.15,1.2],k:-1}],
 cam:{main:I([1,.32,.35]),back:I([-1,.35,.35],'Сзади'),near:I([1,.2,.5],'Бедро ближе',at(4,c=>c.KN.L.toArray()))},
 pose(c,x,e){const r=.7,z=-x*1.6;c.body({q:c.AX(1,0,0,2).multiply(c.SIDE),at:[0,2.75,z],lum:[2,2,0],tho:[0,4,0],neck:[2,2,0],cl:{L:[6,0]}});const h=c.X('upperleg01','L').clone();c.legDir('L',{t:[.02,-.02,1],sh:[.02,-.02,1],front:[1,0,0],ff:[1,.05,.1],fu:[.1,0,-1]});c.leg('R',{a:[h.x+2.6,c.soleH,h.z+3.4],k:[.6,1,.2],ff:[.45,0,1]});
  const s=c.X('upperarm01','L');c.arm('L',{w:[s.x+2.5,.35,s.z-.4+x*.5],e:[-.2,-1,0],hd:[1,0,0],pn:[0,-1,0],scap:0});const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+2.6,.55,g.z+.4],e:[-.2,.7,.6],hd:[.8,-.1,-.3],pn:[0,-1,0],scap:0});return{rollr:{p:[.05,r-.02,h.z+1.4+x*1.6*.5+z*0+e*(x*2.2)],ax:[1,0,0],r,l:4.2}}}},
quad_set:{contact:['таз'],seq:rep('Прижмите колено','напрягите бедро, пятка вверх','Удержание','5 секунд','Расслабьте','медленно',[1.5,3,1.6]),mat:1,side:1,work:{quad:1},workErr:{quad:.35},
 cam:{main:I([1,.32,.4]),near:I([1,.3,.2],'Колено ближе',at(3.6,c=>c.KN.L.toArray())),side:I([1,.06,0],'Сбоку')},
 pose(c,x,e){const z=floorSit(c),u=x*(1-e);c.leg('R',{a:[-1.25,c.soleH,z+4],k:[-.1,1,0],ff:[-.1,0,1]});const h=c.X('upperleg01','L'),ky=c.mix(1.62,1.42,u)+e*x*.9,ty=(ky-h.y)/c.LT,ay=c.mix(.62,1.25,u),sy=(ay-ky)/c.LS;c.legDir('L',{t:[.06,ty,Math.sqrt(1-ty*ty)],sh:[.03,sy,Math.sqrt(1-sy*sy)],front:[0,1,0],ff:[.08,1,.25-.35*u],fu:[0,.25-.35*u,-1]});const k=c.KN.L;return{level:.1+.9*x,rollr:{p:[k.x,.5,k.z],ax:[1,0,0],r:.5,l:2.6,c:'#f3b58f'}}}},
adductor_squeeze:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:rep('Сожмите мяч','выдох','Удержание','5 секунд, дышите','Расслабьте','медленно',[1.3,3,1.5]),mat:1,work:{add:1},workErr:{add:.6,uptrap:.8},
 cam:{main:I([.8,.45,.9]),feet:I([.25,.35,1],'От стоп'),side:I([1,.12,0],'Сбоку')},
 pose(c,x,e){lay(c,{q:c.pit(4+e*x*12),lum:[5,0,0],tho:[2,0,0]});const g=c.mix(.05,.02,x);S2.forEach(s=>c.leg(s,{a:[sg(s)*1.3,c.soleH,8],k:[sg(s)*g,1,0],ff:[sg(s)*.05,0,1]}));flatArms(c);const a=c.KN.L,b=c.KN.R,r=(a.x-b.x)/2-.52;return{level:.12+.88*x,soft:[(a.x+b.x)/2,a.y-.35,a.z-.25,Math.max(.55,r)]}}},
shin_roll:{contact:['таз'],seq:[T(2.6,1,'К лодыжке','медленно'),T(1.4,1,'Замрите','плотное место, дышите'),T(2.6,0,'К колену','')],mat:1,side:1,stretch:{calf:1},
 cam:{main:I([1,.32,.4]),near:I([1,.2,.3],'Голень ближе',at(3.6,c=>c.KN.L.clone().lerp(c.X('foot','L'),.5).toArray())),side:I([1,.06,0],'Сбоку')},
 pose(c,x,e){const r=.62,z=floorSit(c)-x*.0;c.leg('R',{a:[-1.25,c.soleH,z+4],k:[-.1,1,0],ff:[-.1,0,1]});const h=c.X('upperleg01','L'),v=[.07,(1.62-h.y)/c.LT,1];c.legDir('L',{t:v,sh:[.04,.035,1],front:[0,1,0],ff:[.1,1,.25],fu:[0,.25,-1]});const q=c.KN.L.clone().lerp(c.X('foot','L'),c.mix(.22,.78,x));return{rollr:{p:[q.x,r,q.z],ax:[1,0,0],r,l:3.4}}}},
short_foot:{contact:['стопаL','стопаR'],plant:['L','R'],seq:rep('Поднимите свод','пальцы не поджимайте','Удержание','5 секунд','Отпустите','медленно',[1.6,3,1.6]),side:1,spots:[{p:[1.35,-7.75,.75,.85],k:1}],
 cam:{main:I([-.75,.28,1],'Стопа ближе',at(3.3,()=>[.9,1.3,.8])),front:I([.1,.2,1],'Спереди',at(3.4,()=>[.2,1.5,.8])),all:I([.6,.12,1],'Общий')},
 pose(c,x,e){stand(c);const u=x*(1-e*1.9);c.leg('L',{a:[1.15+u*.1,c.soleH,0],k:[.02+u*.22,0,1],ff:[.1,0,1],fu:[u*.14-.05,1,0]});S2.forEach(s=>hang(c,s));return{level:.1+.9*x}}},
hip_9090:{contact:['спина','голова'],plant:['L','R'],seq:rep('Пятки тянут вниз','копчик от пола на 1–2 см','Удержание','5 вдохов и выдохов','Опуститесь','',[2,3.6,1.8]),wall:{p:[0,0,9.35],ry:0},mat:1,work:{ham:1,abs:.6,glute:.4},workErr:{ham:.4,erector:1},
 cam:{main:I([1,.28,-.2]),side:I([1,.05,0],'Сбоку')},
 pose(c,x,e){lay(c,{q:c.pit(4+x*8+e*x*18),lum:[5+x*4-e*x*24,0,0],tho:[2+e*x*8,0,0]});S2.forEach(s=>c.leg(s,{a:[sg(s)*1.1,5.3-.12*x,9.05-c.soleH-.05],k:[0,1,-.35],ff:[0,1,.0],fu:[0,0,-1]}));flatArms(c);return{level:.12+.88*x}}},
lateral_breath:{contact:['таз'],seq:[T(2.6,1,'Вдох в верхний бок','рёбра расходятся'),T(.6,1,'Полный вдох',''),T(3.4,0,'Длинный выдох','ртом, рёбра опускаются')],mat:1,matX:.05,side:-1,spots:[{p:[1.4,3.9,.05,1.3],k:-1},{p:[1.35,2.5,.05,1.1],k:-1}],
 cam:{main:I([1,.4,.25]),back:I([-1,.4,.25],'Сзади'),top:I([.35,1,.1],'Сверху')},
 pose(c,x,e){side(c,{lum:[4,-3-3*x,0],tho:[2,-6-5*x,0],neck:[6,12,0],cl:{L:[4,20],R:[e*x*26,0]}},true,.1);pillow(c);const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+.7,g.y+.35-x*.1,g.z-4.75],e:[.4,.8,0],hd:[.05,-.25,-1],pn:[.3,-1,0],scap:.9});const w=c.X('spine03');return{level:.2+.8*x,breath:x*(e?1.6:.4),rollr:{p:[w.x+.05,.42,w.z+.35],ax:[1,0,0],r:.42,l:3,c:'#f3b58f'}}}},
plantar_ball:{contact:['стопаR'],plant:['R'],seq:[T(2.4,1,'К пальцам','медленно по своду'),T(1.4,1,'Замрите','плотное место'),T(2.4,0,'К пятке','')],seat:SEAT,side:1,spots:[{p:[1.8,-7.95,.8,1.1],k:-1}],
 cam:{main:I([1,.18,.5],'Стопа ближе',at(3.6,()=>[1,1.6,4.9])),all:I([1,.18,.6]),side:I([1,.05,0],'Сбоку')},
 pose(c,x,e){sit(c,{q:c.E(4+e*8,0,0)},'L');const z=c.mix(4.95,4.05,x);c.leg('L',{a:[1.3,c.soleH+.62,z],k:[.12,1,.6],ff:[.05,-.03,1]});S2.forEach(s=>lap(c,s));return{ball:[1.33,.33,4.95+x*.2],roll:[0,0,0]}}},
/* румынская тяга на одной ноге с опорой рукой: опора на левую, гантель в правой. x: 0 колено наверху, .38 гантель встала на колено (корпус уже ровный), 1 нижняя точка.
   Вверх от .38 до 0 гантель стоит на бедре у колена и едет вместе с ним: толкает колено, а не рука. Вниз тем же путём */
rdl_knee:{contact:['стопаL','кистьL'],plant:['L'],seq:[{...T(.9,.38,'Опустите колено','гантель едет на колене'),e:'in'},{...T(1.9,1,'Таз назад, корпус вниз','спина ровная, вдох'),e:'out'},T(.6,1,'Внизу','гантель чуть ниже колена'),{...T(1.4,.38,'Встаньте ровно, колено вперёд','гантель ставится на колено'),e:'in'},{...T(.9,0,'Толкайте гантель коленом вверх','корпус крепкий, выдох'),e:'out'},T(1,0,'Удержание','гантель стоит на колене')],pole:[6.9,1.7],side:1,absBoth:1,work:{glute:1,ham:1,gmed:.45,erector:.25,abs:.75},workErr:{glute:.35,ham:.45,erector:1,abs:.2},key:[2,3.2,1.2],
 cam:{main:I([-.8,.14,1]),back:I([1,.16,-.75],'Сзади'),side:I([-1,.05,.05],'Сбоку'),near:I([-.9,.2,.75],'Гантель ближе',at(4.6,()=>[-.8,10.6,2.4]))},
 pose(c,x,e){const X4=[0,.38,.7,1],F=[.9,c.soleH,0],P=c.ex.pole,GY=11,ss=u=>u*u*(3-2*u),up=ss(c.clamp(1-x/.38)),b=e*up,FC=62,
   fd=keys(x,X4,[98,FC,6,-34]),th=keys(x,X4,[1,6,40,81-e*20])-b*9,kf=keys(x,X4,[6,8,18,31])*c.D,fi=fd*c.D,sh=fi-keys(x,X4,[92,92,90,84])*c.D,r=c.LT**2+c.LS**2+2*c.LT*c.LS*Math.cos(kf),
   /* угол бедра под гантелью: до касания бедро поднимается к ней снизу, дальше ведёт её */
   fk=(FC+.5*((fd-FC)+Math.sqrt((fd-FC)**2+4)))*c.D,v=ss(c.clamp((.86-x)/.48)),wk=[-1.2,9.6,2.6];
  const put=(hx,hz)=>{c.body({q:c.E(th,0,0).multiply(c.E(0,0,e*x*14)),at:[hx,8.5,hz],lum:[-1+e*x*24-b*17,0,0],tho:[-1+e*x*16-b*6,0,0],neck:[c.mix(0,-12,x)+e*x*20+b*12,0,0]});
   const h=c.X('upperleg01','L');c.move(0,F[1]+Math.sqrt(Math.max(1,r-(h.x-F[0])**2-(h.z-F[2])**2))-h.y,0);c.leg('L',{a:F,k:[.04,0,1],ff:[.06,0,1]});
   c.legDir('R',{t:[-.02,-Math.cos(fi),Math.sin(fi)],sh:[0,-Math.cos(sh),Math.sin(sh)],ff:[-.02,Math.sin(sh)+.24*(1-x),Math.cos(sh)+.12],fu:[0,Math.cos(sh),-Math.sin(sh)-.24*(1-x)]});
   const g=c.X('upperarm01','R').clone(),dx=F[0]-1.35,dz=c.mix(g.z+1.1,2.3,x),dn=[dx,g.y-Math.sqrt(4.82**2-(dx-g.x)**2-(dz-g.z)**2),dz],hk=[.02,c.mix(-.12,-.45,x/.38),1],ek=[-.4,-1,-.35];
   if(v>0){/* торец гантели на бедре у колена */const H=c.X('upperleg01','R'),t=c.V(-.02,-Math.cos(fk),Math.sin(fk)),n=c.V(0,Math.sin(fk),Math.cos(fk)),S=H.clone().addScaledVector(t,c.LT*.8).addScaledVector(n,c.mix(.69,.6,ss(c.clamp((fk/c.D-FC-5)/21))));
    for(let k=0;k<6;k++){c.arm('R',{w:wk,e:ek,hd:hk,pn:[1,0,0],scap:0});const q=c.grip('R'),a=q.ax.y<0?q.ax.negate():q.ax,k1=a.dot(n),p=S.clone().addScaledVector(n,DR*Math.sqrt(Math.max(0,1-k1*k1))).addScaledVector(a,DH);/* центр торца над точкой опоры */wk[0]+=p.x-q.p.x;wk[1]+=p.y-q.p.y;wk[2]+=p.z-q.p.z}}
   c.arm('R',{w:dn.map((a,i)=>c.mix(a,wk[i],v)+(i==2?Math.sin(v*Math.PI)*.5:0)),e:[-.35,-1,c.mix(-1.5,-.35,v)],hd:[c.mix(.05,hk[0],v),c.mix(-1,hk[1],v),c.mix(.12,hk[2],v)],pn:[1,0,0],scap:0});
   /* опорная рука: кулак всё время на одном месте стойки */
   const w=[P[0]-.84,GY,P[1]-.4],H=[1,0,.15];for(let k=0;k<12;k++){const o=c.arm('L',{w,e:[.1,-1,c.mix(-.2,.1,x)],hd:H,pn:[-H[2],0,H[0]],scap:0}),q=c.grip('L').p,f=o.A.clone().sub(o.J),l=Math.hypot(f.x,f.z);if(k<8){const a=f.x/l+H[0],b=f.z/l+H[2],n=Math.hypot(a,b);H[0]=a/n;H[2]=b/n}w[0]+=P[0]-q.x;w[1]+=GY-q.y;w[2]+=P[1]-q.z}};
  let hx=.25,hz=-.5;for(let k=0;k<7;k++){put(hx,hz);const m=com(c);hx+=F[0]-.25-m.x;hz+=F[2]+.55-m.z}c.miss.length=0;put(hx,hz);return{level:.3+.7*x,lv:{abs:.25+.75*up},grip:{L:.9,R:1},dumb:'R'}}},
};
Object.assign(EX,HOME);
export {EX};
