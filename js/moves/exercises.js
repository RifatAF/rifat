// Позы упражнений BodyPassport. id совпадают с карточками data/pairs.json.
// pose(c, x, e, p): x: фаза движения (0..1 или -1..1), e: 0 правильно, 1 частая ошибка, p: доля цикла. Единица 10 см, y вверх, лёжа голова к -z.
export const S2=['L','R'],sg=s=>s=='L'?1:-1;
/* лёжа на спине: лопатки и затылок на коврике */
export function lay(c,o){const go=n=>{c.body({...o,neck:[n,...(o.neck||[0,0]).slice(-2)]});c.move(-c.X('spine01').x,-c.low('upper')+(o.lift??-.1),-c.X('spine01').z)};
 if(o.neckFix!==undefined){go(o.neckFix);return}let lo=-60,hi=60;for(let k=0;k<10;k++){const a=(lo+hi)/2;go(a);c.low('head')>(o.headY??-.06)?hi=a:lo=a}}
export const flatArms=(c,ab=.75)=>S2.forEach(s=>{const h=c.X('upperarm01',s),n=4.88/Math.hypot(ab*1.9,4.9);c.arm(s,{w:[h.x+sg(s)*ab*1.9*n,.42,h.z+4.9*n],e:[sg(s),-.35,0],hd:[sg(s)*.05,.12,1],pn:[0,-1,0],scap:0})});
export const feet=(c,z,x=1.2)=>S2.forEach(s=>c.leg(s,{a:[sg(s)*x,c.soleH,z],ff:[sg(s)*.06,0,1]}));
/* лёжа на спине с прогибом ar (частая ошибка): наклон таза подбираем так, чтобы таз остался на коврике */
export function layArch(c,pit,lum,tho,ar){const P=p=>lay(c,{q:c.pit(p),lum:[lum-ar*1.05,0,0],tho:[tho-ar*.25,0,0]});P(pit);if(ar>.3){let lo=-40,hi=12;for(let k=0;k<7;k++){const m=(lo+hi)/2;P(m);c.low('pelvis')>-.2?hi=m:lo=m}}}
/* лёжа на животе с опорой на предплечья */
export function prone(c,{pit=0,lum=-30,tho=-18,y=1.3,z=0,x=0,neck=-18,sh=0}){const go=f=>c.body({q:c.PRO.clone().multiply(c.E(pit,0,0)),lum:[lum*f,0,0],tho:[tho*f,0,0],neck:[neck,0,0],at:[x,y,z]});go(1);
 if(sh){let a=0,b=1.4;for(let k=0;k<9;k++){const m=(a+b)/2;go(m);c.X('upperarm01','L').y<sh?a=m:b=m}}}
export const forearms=(c,z,x=0)=>S2.forEach(s=>{const k=-sg(s);c.arm(s,{w:[x+k*1.45,.25,z-2.35],e:[k*.15,-1,.25],hd:[-k*.12,.22,-1],pn:[0,-1,0],scap:.2})});
const hold='держите, дышите спокойно';
/* центр масс (доли сегментов по Де Леве): позу приседа ведём так, чтобы он стоял над стопой */
const MS=[['root','spine04',.142],['spine04','spine02',.139],['spine02','spine01',.216],['neck02','head',.081]],LM=[['upperarm01','lowerarm01',.028,.436],['lowerarm01','wrist',.028,.7],['upperleg01','lowerleg01',.1,.433],['lowerleg01','foot',.0755,.67]];
const comZ=c=>{let z=0;for(const[a,b,m]of MS)z+=(c.X(a).z+c.X(b).z)/2*m;for(const s of S2)for(const[a,b,m,f]of LM)z+=(c.X(a,s).z*(1-f)+c.X(b,s).z*f)*m;return z};
/** Центр масс целиком, точка. */
export const com=c=>{const m=c.V();for(const[a,b,k]of MS)m.addScaledVector(c.X(a),k/2).addScaledVector(c.X(b),k/2);for(const s of S2)for(const[a,b,k,f]of LM)m.addScaledVector(c.X(a,s),k*(1-f)).addScaledVector(c.X(b,s),k*f);return m};
/** Стопа с опорой на носок: h: подъём пятки в градусах, B: место носка. Возвращает лодыжку и направления стопы. */
export const toe=(c,B,h,out)=>{const a=h*c.D,d=[Math.sin(out*c.D),Math.cos(out*c.D)],L=1.5,k=L*Math.cos(a)-c.soleH*Math.sin(a);return{a:[B[0]-d[0]*k,L*Math.sin(a)+c.soleH*Math.cos(a),B[1]-d[1]*k],ff:[d[0]*Math.cos(a),-Math.sin(a),d[1]*Math.cos(a)],fu:[d[0]*Math.sin(a),Math.cos(a),d[1]*Math.sin(a)]}};
export const EX={
ball_pec:{contact:['стопаL','стопаR'],plant:['L','R'],seq:[{n:'Рука вверх по стене',s:'мяч прижат грудью',d:2.6,to:1},{n:'Рука вниз',s:'дышите медленно',d:2.6,to:0}],wall:{p:[0,0,2.35],ry:0},key:[2,3,-1.7],side:1,stretch:{pec:.55},
 cam:{main:{n:'Сбоку',d:[1,.16,-.22]},near:{n:'Мяч ближе',d:[1,.25,-.1],near:{at:()=>[1,14.3,1],r:4.2}},back:{n:'Сзади',d:[.55,.22,-1]}},
 pose(c,x,e){c.body({q:c.E(5,0,0),at:[0,9.06,0],lum:[-2,0,0],tho:[-3,0,0],neck:[0,0,-28],cl:{L:[0,-6]}});c.move(0,0,.3+Math.sin(x*3.1)*.04);
  S2.forEach(s=>c.leg(s,{a:[sg(s)*1.15,c.soleH,s=='L'?-1.1:-.3],k:[sg(s)*.05,0,1],ff:[sg(s)*.1,0,1]}));
  const h=c.X('upperarm01','L'),a=(118+x*42)*c.D,L=4.9;c.arm('L',{w:[h.x+.55,h.y-Math.cos(a)*L*.95,1.4],e:[1,-.5,-.6],hd:[.05,1,0],pn:[0,0,1]});
  const g=c.X('upperarm01','R');c.arm('R',{w:[g.x-.9,g.y+1.6,1.42],e:[-.6,-1,-.1],hd:[.15,1,0],pn:[0,0,1]});
  return{ball:[1.12-e*.98,14.05+x*.18+e*.35,1.72],roll:[x*.4,0,0]}}},
pec_wall_stretch:{contact:['стопаL','стопаR'],plant:['L','R'],base:c=>S2.flatMap(s=>[c.X('foot',s),c.X('foot',s).clone().add(c.V(0,0,1.9)),c.X('foot',s).clone().add(c.V(0,0,-.5))]),seq:[{n:'Шаг и разворот',s:'грудь раскрывается',d:2.4,to:1},{n:'Удержание',s:hold,d:3,to:1},{n:'Назад',s:'медленно',d:2,to:0}],wall:{p:[4.35,0,0],ry:90},side:1,stretch:{pec:1},key:[-1.6,3,2],
 cam:{main:{n:'Спереди',d:[-.62,.14,1]},side:{n:'Сверху',d:[-.5,.9,.9]},near:{n:'Грудь ближе',d:[-.45,.15,1],near:{at:()=>[1,14.3,1],r:5}}},
 pose(c,x,e){const yaw=-12*x,EL=[3.55,14.0+e*.7,-.05];c.body({q:c.AX(0,1,0,yaw).multiply(c.E(2,0,0)),at:[0,9.0-x*.03,x*.6],lum:[0,0,-4*x],tho:[-3*x,0,-5*x],neck:[0,0,-8*x],cl:{L:[e*22,-8*x]}});
  let w=[3.5,EL[1]+2.35,0];for(let k=0;k<2;k++){const h=c.X('upperarm01','L'),dz=EL[2]-h.z,dy=EL[1]-h.y;c.move(EL[0]-Math.sqrt(c.LU*c.LU-dz*dz-dy*dy)-h.x-.12,0,0)}
  c.leg('L',{a:[.35,c.soleH,-1.3],k:[.1,0,1],ff:[0,0,1]});c.leg('R',{a:[-1.9,c.soleH,1.7],k:[-.15,0,1],ff:[-.2,0,1]});
  c.arm('L',{w,e:[.25,-1,-.1],hd:[0,1,.03],pn:[1,0,0],scap:.6});
  const g=c.X('upperarm01','R');c.arm('R',{w:[g.x-.9,g.y-4.75,g.z+.5],e:[-.5,0,-1],hd:[0,-1,.1],pn:[1,0,-.2]});return{level:.25+.75*x}}},
y_prone:{contact:['бедроL','бедроR','спина','стопаL','стопаR'],seq:[{n:'Подъём рук',s:'лопатки вниз, выдох',d:1.6,to:1},{n:'Удержание',s:'3 секунды',d:3,to:1},{n:'Опускание',s:'вдох',d:1.8,to:0},{n:'Пауза',s:'лоб на полотенце',d:.6,to:0}],mat:1,work:{midback:1,erector:.2},workErr:{midback:.5,uptrap:.9,erector:.45},
 cam:{main:{n:'Общий',d:[1,.55,-.55]},side:{n:'Сбоку',d:[1,.12,0]},top:{n:'Сверху',d:[.35,1,0]}},
 pose(c,x,e){const f=(p,n)=>{prone(c,{y:1.02,pit:p,lum:-6,tho:-2-3*x-e*x*10,neck:n});c.move(0,-c.low('torso')-.02,0)};
  let a=-12,b=12;for(let k=0;k<7;k++){const m=(a+b)/2;f(m,0);c.low('pelvis')>c.low('upper')+.16?b=m:a=m}const P=(a+b)/2;let lo=-50,hi=40;for(let k=0;k<9;k++){const m=(lo+hi)/2;f(P,m);c.low('head')>.24?lo=m:hi=m}f(P,lo-e*x*42);
  S2.forEach(s=>{const k=-sg(s);c.leg(s,{a:[k*1.25,.62,8.5],k:[k*.1,-1,0],ff:[k*.1,-.62,1],fu:[0,-1,-.62]});const h=c.X('upperarm01',s);
   c.arm(s,{w:[h.x+k*2.2,.5+x*1.45,h.z-4.25],e:[k,-.25,.6],hd:[k*.45,x*.18,-1],pn:[-k,0,-.45]})});
  return{level:.15+.85*x,towel:[0,.12,c.X('head').z-.95]}}},
ball_skull:{contact:['таз','спина','стопаL','стопаR','кистьL','кистьR'],plant:['L','R'],seq:[{n:'Кивок «да»',s:'маленькая амплитуда',d:1.8,to:1},{n:'Назад',s:'шея расслаблена',d:1.8,to:0}],mat:1,stretch:{subocc:.6},
 cam:{main:{n:'Общий',d:[1,.42,-.35]},near:{n:'Мяч ближе',d:[1,.12,-.5],near:{at:c=>c.X('head').toArray(),r:3}}},
 pose(c,x,e){lay(c,{q:c.pit(-1),lum:[0,0,0],tho:[0,0,0],headY:.5-e*.02});const h=c.X('head').clone();
  const o={q:c.pit(-1)};let n=0;c._n=0;feet(c,8.0);flatArms(c);nodHead(c,x*9);return{ball:[.42*(1-e),.33,h.z-.3]}}},
upper_trap_stretch:{contact:['стопаL','стопаR'],plant:['L','R'],seq:[{n:'Наклон',s:'ухо к плечу, плечо вниз',d:2.2,to:1},{n:'Удержание',s:'нос чуть вниз',d:3.2,to:1},{n:'Назад',s:'медленно',d:1.8,to:0}],seat:[0,4.6,-.1],side:1,stretch:{uptrap:1},
 cam:{main:{n:'Спереди',d:[.18,.1,1]},near:{n:'Шея ближе',d:[.2,.12,1],near:{at:c=>c.X('neck02').toArray(),r:3.6}},back:{n:'Сзади',d:[.45,.25,-1]}},
 pose(c,x,e){c.body({q:c.E(-2,0,0),at:[0,5.5,0],lum:[3,0,0],tho:[0,-2*x*(1-e)-e*x*9,0],neck:[8*x,-(30+e*15)*x,18*x],cl:{L:[-7*x+e*x*12,0]}});c.move(0,4.6-.22-c.low('pelvis'),0);
  S2.forEach(s=>c.leg(s,{a:[sg(s)*1.3,c.soleH,4.3],k:[sg(s)*.12,1,.6],ff:[sg(s)*.12,0,1]}));
  const h=c.X('upperarm01','L');c.arm('L',{w:[1.85,4.95,-1.15],e:[.5,0,-1],hd:[-.1,-1,.05],pn:[-1,0,.3],scap:0});
  const g=c.X('upperarm01','R'),k=c.KN.R,a=[k.x+.1,k.y+.88,k.z-1.4],hd=c.X('head'),H=v=>c.V(...v).applyQuaternion(c.WQ[c.B.head]),b=H([-.5,2.0,.05]).add(hd).toArray(),hh=H([1,-.28,0]),hp=H([-.25,-1,0]),q=e;
  c.arm('R',{w:a.map((v,i)=>v+(b[i]-v)*q+(i==2?Math.sin(q*3.14)*1.6:0)-(i==0?Math.sin(q*3.14)*1:0)),e:[-1,-.6+q*.5,-.2],hd:[.1*(1-q)+hh.x*q,-.25*(1-q)+hh.y*q,(1-q)+hh.z*q],pn:[hp.x*q,-(1-q)+hp.y*q,hp.z*q]});return{level:.15+.85*x}}},
chin_nod_wall:{contact:['стопаL','стопаR'],plant:['L','R'],seq:[{n:'Кивок',s:'затылок скользит вверх',d:1.6,to:1},{n:'Удержание',s:'мягко, без усилия',d:3.2,to:1},{n:'Отпустите',s:'затылок у стены',d:1.4,to:0}],wall:{p:[0,0,-1.72],ry:0},work:{neckflex:1},workErr:{subocc:.9,uptrap:.4},key:[1.8,3,2.2],
 cam:{main:{n:'Общий',d:[1,.1,.55]},near:{n:'Голова ближе',d:[1,.03,.3],near:{at:c=>c.X('neck03').toArray(),r:3}},front:{n:'Спереди',d:[.15,.08,1]}},
 pose(c,x,e){c.body({q:c.E(0,0,0),at:[0,8.95,0],lum:[2,0,0],tho:[-3,0,0],neck:[c.mix(-9-5*x,-14-16*x,e),0,0],nod:c.mix(7+13*x,2-12*x,e)});
  c.move(0,0,-1.42-.1-c.low('torso',c.V(0,0,1)));S2.forEach(s=>{c.leg(s,{a:[sg(s)*1.15,c.soleH,.75],k:[sg(s)*.05,0,1],ff:[sg(s)*.1,0,1]});const h=c.X('upperarm01',s);c.arm(s,{w:[h.x+sg(s)*.75,h.y-5.0,h.z+.25],e:[sg(s)*.6,0,-1],hd:[0,-1,.08],pn:[-sg(s),0,-.1]})});return{level:.1+.9*x}}},
ball_quad:{contact:['предплечьеL','предплечьеR','стопаL'],seq:[{n:'К паху',s:'медленно, дышите',d:2.8,to:1},{n:'Замрите',s:'тугая точка',d:1.4,to:1},{n:'К колену',s:'не доезжая до колена',d:2.8,to:0}],mat:1,side:-1,stretch:{quad:.55},
 cam:{main:{n:'Общий',d:[1,.26,-.12]},near:{n:'Мяч ближе',d:[1,.08,.2],near:{at:()=>[1.1,.6,2.2],r:3.8}},top:{n:'Сверху',d:[.4,1,0]}},
 pose(c,x,e){const z=x*1.9;prone(c,{y:1.8,z,pit:-4,lum:-30,tho:-18,neck:-14,sh:2.75});const hy=c.X('upperleg01','R').y;
  c.leg('R',{a:[1.35,1.0,z+8.5],k:[.05,-1,0],ff:[.05,-.55,1],fu:[0,-1,-.55]});c.leg('L',{a:[-2.0,.55,z+8.35],k:[-.25,-1,0],ff:[-.12,-.62,1],fu:[0,-1,-.62]});forearms(c,c.X('upperarm01','L').z-z+.95);
  return{ball:[1.22,.33,2.55+x*.95+e*1.75],roll:[x*.95,0,0]}}},
hip_flexor_stretch:{contact:['стопаR','стопаL'],plant:['L','R'],base:c=>[c.X('foot','R').clone().add(c.V(-.4,0,1.9)),c.X('foot','R').clone().add(c.V(.4,0,0)),c.KN.L.clone().add(c.V(.4,0,0)),c.X('foot','L')],seq:[{n:'Подкрутите таз',s:'сожмите ягодицу',d:1.6,to:.4},{n:'Чуть вперёд',s:'корпус ровный',d:1.8,to:1},{n:'Удержание',s:hold,d:3,to:1},{n:'Назад',s:'медленно',d:2,to:0}],mat:1,side:1,stretch:{quad:1},work:{},
 cam:{main:{n:'Общий',d:[1,.14,.5]},side:{n:'Сбоку',d:[1,.06,0]}},
 pose(c,x,e){const f=c.clamp((x-.3)/.7),tk=c.clamp(x/.4);c.body({q:c.E(c.mix(-9*tk,24*x,e),0,0),at:[0,4.95-f*.35,f*1.35],lum:[c.mix(7*tk,-29*x,e),0,0],tho:[c.mix(1,-6*x,e),0,0],neck:[c.mix(0,10*x,e),0,0]});
  c.leg('L',{a:[1.1,.55,-4.15],k:[0,-1,.6],ff:[0,-.75,-1],fu:[0,-1,.75]});c.leg('R',{a:[-1.15,c.soleH,4.2],k:[-.05,1,.6],ff:[-.05,0,1]});
  const k=c.KN.R;c.arm('R',{w:[k.x-.05,k.y+.68,k.z-1.45],e:[-1,-.5,-.6],hd:[.1,-.25,1],pn:[0,-1,-.2]});c.arm('L',{w:[k.x+.75,k.y+.62,k.z-1.75],e:[1,-.6,-.4],hd:[-.75,-.2,.7],pn:[-.1,-1,-.2]});
  return{level:.2+.8*x,towel:[1.1,.16,c.KN.L.z]}}},
/* особые случаи (data/pairs.json, own): выдох лёжа, изометрия «ладонь в колено», мостик с упором в одну пятку. Поза на левую сторону, правая отражается (mirror) */
exhale_long:{contact:['таз','спина','голова','стопаL','стопаR'],plant:['L','R'],seq:[{n:'Короткий вдох',s:'тихо, носом',d:1.8,to:1},{n:'Длинный выдох',s:'ртом, рёбра идут вниз',d:6,to:0}],mat:1,work:{abs:.75},workErr:{erector:.8},
 cam:{main:{n:'Общий',d:[1,.42,.35]},side:{n:'Сбоку',d:[1,.1,0]},top:{n:'Сверху',d:[.4,1,0]}},
 pose(c,x,e){const a=e*(.35+.65*x);layArch(c,4,4,2-x*2.5,a*30);feet(c,8.0);
  S2.forEach(s=>{const k=sg(s),g=c.X('spine02'),f=c.V(k*.86,.35,1.42+x*.12+a*.1).applyQuaternion(c.WQ[c.B.spine02]);c.arm(s,{w:[g.x+f.x+k*.55,g.y+f.y,g.z+f.z],e:[k,-.75,.1],hd:[-k,.12,.18],pn:[0,-1,0],scap:.1})});
  return{level:1-.85*x,breath:x*(1.3+e*1.6)}}},
ab_press:{contact:['таз','спина','голова','стопаR'],plant:['R'],seq:[{n:'Давите ладонью в колено',s:'длинный выдох, колено навстречу',d:1.2,to:1},{n:'Удержание',s:'8 секунд, дышите',d:4,to:1},{n:'Отпустите',s:'короткий вдох',d:1.6,to:0}],mat:1,side:1,work:{abs:1,quad:.25},workErr:{abs:.3,erector:.9},
 cam:{main:{n:'Общий',d:[-.8,.85,.3]},side:{n:'Сбоку',d:[1,.12,0]},top:{n:'Сверху',d:[-.4,1,0]}},
 pose(c,x,e){const a=e*(.4+.6*x);layArch(c,6,7,3,a*30);
  c.legDir('L',{t:[.0,Math.sin(108*c.D),Math.cos(108*c.D)],sh:[0,-.05,1],ff:[0,.9,.45],fu:[0,.45,-.9]});c.leg('R',{a:[-1.2,c.soleH,8.0],ff:[-.06,0,1]});
  const n=c.KN.L,h=c.X('upperarm01','R');c.arm('R',{w:[n.x-.42,n.y+.13-.06*x,n.z-1.22],e:[-1,-.35,.1],hd:[.42,.5,.75],pn:[.1,-.62,.78],scap:.25});
  const g=c.X('upperarm01','L');c.arm('L',{w:[g.x+1.45,.42,g.z+4.65],e:[1,-.35,0],hd:[.05,.12,1],pn:[0,-1,0],scap:0});return{level:.12+.88*x}}},
heel_bridge:{contact:['спина','голова','стопаL','стопаR','кистьL','кистьR'],plant:['L','R'],seq:[{n:'Подъём',s:'выдох, давите пяткой',d:2.2,to:1},{n:'Удержание',s:'рёбра внизу, 2 секунды',d:2,to:1},{n:'Опускание',s:'вдох, медленно',d:3,to:0},{n:'Касание',s:'',d:.6,to:0}],mat:1,side:1,work:{glute:1,ham:1,gmed:.4},workErr:{glute:.4,ham:.4,erector:1},
 cam:{main:{n:'Общий',d:[1,.36,.62]},side:{n:'Сбоку',d:[1,.08,0]},feet:{n:'Стопы ближе',d:[.8,.3,1],near:{at:c=>c.X('foot','L').toArray(),r:3.4}}},
 trunk(c,x,e){EX.glute_bridge.trunk(c,x,e)},ft(c){const t=22*c.D;c.leg('L',{a:[1.2,c.soleH+.04,c._z],ff:[.06,Math.sin(t),Math.cos(t)],fu:[0,Math.cos(t),-Math.sin(t)]});c.leg('R',{a:[-1.2,c.soleH,c._z+.9],ff:[-.06,0,1]})},
 setup(c){EX.glute_bridge.setup.call(this,c)},pose(c,x,e){this.trunk(c,x,e);this.ft(c);flatArms(c);return{level:.08+.92*x}}},
glute_bridge:{contact:['спина','голова','стопаL','стопаR','кистьL','кистьR'],plant:['L','R'],seq:[{n:'Подъём',s:'выдох',d:2,to:1},{n:'Удержание',s:'сожмите ягодицы, 2 секунды',d:2,to:1},{n:'Опускание',s:'вдох, плавно',d:2.6,to:0},{n:'Касание',s:'не расслабляйтесь полностью',d:.7,to:0}],mat:1,work:{glute:1,ham:.45,abs:.3,gmed:.4},workErr:{glute:.5,ham:.45,erector:1,quad:.3},
 cam:{main:{n:'Общий',d:[1,.36,.62]},side:{n:'Сбоку',d:[1,.08,0]},feet:{n:'От стоп',d:[.4,.3,1]}},
 trunk(c,x,e){const th=c.cal.top?c.mix(c.cal.b,c.cal.top,x):c._th,tu=5*Math.sin(Math.PI*Math.min(1,x*1.1))*(1-e),a=e*x;
  lay(c,{q:c.pit(th+tu-a*27),lum:[tu*1-a*32+th*.05,0,0],tho:[th*.33+a*7,0,0]})},
 setup(c){c._z=9;for(let i=0;i<8;i++){let lo=5,hi=55;for(let k=0;k<10;k++){c._th=(lo+hi)/2;this.trunk(c,1,0);feet(c,c._z);const s=c.X('upperarm01','L'),h=c.X('upperleg01','L'),n=c.KN.L;Math.atan2(n.y-h.y,n.z-h.z)>Math.atan2(h.y-s.y,h.z-s.z)?lo=c._th:hi=c._th}c._z+=(c.KN.L.z-c._z)*.8}
  const top=c._th;let lo=-8,hi=10;for(let k=0;k<9;k++){c._th=(lo+hi)/2;this.trunk(c,0,0);c.low('pelvis')>-.28?hi=c._th:lo=c._th}c.cal={top,b:c._th}},
 pose(c,x,e){this.trunk(c,x,e);feet(c,c._z);flatArms(c);return{level:.08+.92*x}}},
ball_adductor:{contact:['предплечьеL','предплечьеR','стопаL','стопаR'],seq:[{n:'К паху',s:'не доезжая до паха',d:2.8,to:1},{n:'Замрите',s:'дышите',d:1.2,to:1},{n:'К колену',s:'медленно',d:2.8,to:0}],mat:1,matX:.12,side:-1,stretch:{add:.6},
 cam:{main:{n:'Общий',d:[.8,.6,.5]},near:{n:'Мяч ближе',d:[.5,.3,1],near:{at:()=>[2.4,.6,1],r:3.8}},top:{n:'Сверху',d:[.35,1,.1]}},
 pose(c,x,e){const dx=x*1.1;prone(c,{x:dx-.5,y:1.74,z:0,pit:-4,lum:-30,tho:-18,neck:-14,sh:2.75});
  c.legDir('R',{t:[.94,-.1,-.32],sh:[.42,-.17,1],front:[.3,-.25,-1],ff:[.95,-.12,.4],fu:[.35,.15,-.9]});
  c.leg('L',{a:[-1.6+dx*.5,.55,8.4],k:[-.1,-1,0],ff:[-.1,-.62,1],fu:[0,-1,-.62]});forearms(c,c.X('upperarm01','L').z,dx*.35);
  return{ball:[2.55+dx*.5-e*1.05,.33,-.55+e*.35],roll:[0,0,-dx*.5]}}},
butterfly:{contact:['таз','стопаL','стопаR'],plant:['L','R'],seq:[{n:'Колени вниз',s:'мягко, руками',d:2.4,to:1},{n:'Удержание',s:'спина прижата к стене',d:3.2,to:1},{n:'Отпустите',s:'медленно',d:2,to:0}],wall:{p:[0,0,-1.75],ry:0},stretch:{add:1},key:[1.4,3,2.6],
 cam:{main:{n:'Спереди',d:[.38,.3,1]},side:{n:'Сбоку',d:[1,.12,.35]},top:{n:'Сверху',d:[.2,1,.75]}},
 pose(c,x,e){const y=.98;c.body({q:c.E(-7-e*18,0,0),at:[0,y,0],lum:[9+e*30,0,0],tho:[e*26,0,0],neck:[e*-22,0,0]});c.move(0,-c.low('pelvis')-.42-e*.14,0);{const m=Math.min(c.low('torso',c.V(0,0,1)));c.move(0,0,-1.45-.1-m)}
  const up=c.mix(1,.76,x*(1-e*.35)),z0=c.X('upperleg01','L').z;S2.forEach(s=>{c.leg(s,{a:[sg(s)*.52,.62,z0+3.75],k:[sg(s),up,.12],ff:[sg(s)*.25,-.05,1],fu:[sg(s),.3,-.2]});
   const k=c.KN[s];c.arm(s,{w:[k.x-sg(s)*.85,k.y+.7,k.z-.05+e*.75],e:[sg(s),.1,-.12],hd:[sg(s)*.8,-.3,.6],pn:[0,-1,0]})});return{level:.3+.7*x*(1-e*.3)}}},
clamshell:{contact:['таз','бедроL','голеньL','стопаL','плечоL'],plant:['L'],seq:[{n:'Колено вверх',s:'стопы вместе, выдох',d:1.5,to:1},{n:'Удержание',s:'таз неподвижен',d:1.2,to:1},{n:'Вниз',s:'вдох, медленно',d:1.9,to:0},{n:'Пауза',s:'',d:.4,to:0}],mat:1,matX:.12,side:-1,work:{gmed:1,glute:.55},workErr:{gmed:.35,glute:.3,erector:.4},
 cam:{main:{n:'Спереди',d:[1,.5,.42]},back:{n:'Сзади',d:[-1,.4,.5]},feet:{n:'От стоп',d:[.45,.3,1]}},
 pose(c,x,e){const rl=e*x*14;c.body({q:c.AX(0,0,1,rl).multiply(c.SIDE),at:[0,2,0],lum:[6,9,0],tho:[4,7-e*x*3,-e*x*4],neck:[8,4,0],cl:{L:[4,24]}});c.move(0,-c.low('torso')-.18-e*x*0,0);
  if(!c.cal.h)c.cal.h=c.X('upperleg01','L').clone();const h=c.cal.h,f=[h.x+1.0,.6,h.z+5.2];c.leg('L',{a:[f[0]-.35,0.4,f[2]],k:[1,0.14,.1],ff:[.8,-.02,.6],fu:[.6,0,-.8]});
  const a=c.V(f[0]-.35,1.45+.05*x,f[2]-.02),H=c.X('upperleg01','R'),up=(c.mix(3,48,x)+rl*.35)*c.D;c.leg('R',{a:a.toArray(),k:[Math.cos(up),Math.sin(up),.1],ff:[.8,.02+.2*x,.6],fu:[.6,.25*x,-.8]});
  const s=c.X('upperarm01','L'),hd=c.X('head');c.arm('L',{w:[hd.x+.1,.36,hd.z-1.0],e:[1,-.1,-.6],hd:[-.5,-.05,-1],pn:[0,1,0],scap:.7});
  const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+2.1+e*x*.5,.7,g.z+1.9],e:[-.1,.7,.9],hd:[.8,.2,.1],pn:[0,-1,0]});return{level:.12+.88*x}}},
ball_low_back:{contact:['спина','голова','стопаL','стопаR','кистьL','кистьR'],plant:['L','R'],seq:[{n:'Колени влево',s:'медленно',d:1.8,to:1},{n:'Колени вправо',s:'дышите животом',d:3.2,to:-1},{n:'В центр',s:'',d:1.6,to:0}],mat:1,stretch:{erector:.5},
 cam:{main:{n:'Общий',d:[1,.4,.4]},near:{n:'Мяч ближе',d:[1,.3,-.1],near:{at:c=>c.X('spine04').toArray(),r:3.6}},feet:{n:'От стоп',d:[.4,.3,1]}},
 pose(c,x,e){lay(c,{q:c.AX(0,0,1,-x*7).multiply(c.pit(4)),lum:[4,0,x*4],tho:[4,0,x*3]});const w=c.X('spine04');
  S2.forEach(s=>c.leg(s,{a:[sg(s)*1.05,c.soleH+.02,w.z+6.4],k:[x*.42,1,0],ff:[sg(s)*.05,0,1]}));flatArms(c,1.7);return{ball:[.62*(1-e),.33,w.z+.05]}}},
knees_to_chest:{contact:['спина'],seq:[{n:'Колени к груди',s:'выдох',d:2.2,to:1},{n:'Удержание',s:'дышите животом',d:3,to:1},{n:'Чуть отпустите',s:'вдох',d:2,to:0}],mat:1,stretch:{erector:1,glute:.35},
 cam:{main:{n:'Общий',d:[1,.38,.35]},side:{n:'Сбоку',d:[1,.08,0]},top:{n:'Сверху',d:[.4,1,0]}},
 pose(c,x,e){const P=c.mix(2,16,x);lay(c,{q:c.pit(P),lum:[P*.8,0,0],tho:[P*.25,0,0],...(e>.02?{neckFix:c.mix(6,48,e*(.4+.6*x))}:{})});
  S2.forEach(s=>{const k=sg(s),a=c.mix(113,127,x)*c.D;c.legDir(s,{t:[k*.16,Math.sin(a),Math.cos(a)],sh:[-k*.03,-.3-.12*x,1],ff:[k*.08,.8,.6],fu:[0,.6,-.8]})});
  S2.forEach(s=>{const k=sg(s),n=c.KN[s],f=c.X('foot',s),m=n.clone().lerp(f,.07);c.arm(s,{w:[m.x+k*.74,m.y+.7,m.z-.5],e:[k*2,-1.1,0],hd:[-k,.05,.28],pn:[-k*.1,-1,-.12],scap:.3})});return{level:.35+.65*x}}},
dead_bug:{contact:['таз','спина','голова'],seq:[{n:'Правая рука, левая нога',s:'выдох, поясница прижата',d:2.2,to:1},{n:'В центр',s:'вдох',d:1.8,to:0},{n:'Левая рука, правая нога',s:'выдох, поясница прижата',d:2.2,to:-1},{n:'В центр',s:'вдох',d:1.8,to:0}],mat:1,work:{abs:1,quad:.35},workErr:{abs:.35,erector:.9,quad:.4},
 cam:{main:{n:'Общий',d:[1,.38,.45]},side:{n:'Сбоку',d:[1,.08,0]},top:{n:'Сверху',d:[.4,1,0]}},
 pose(c,x,e){const a=Math.abs(x),ar=e*a*30;const P=p=>lay(c,{q:c.pit(p),lum:[6-ar*1.05,0,0],tho:[2-ar*.25,0,0]});P(5);if(ar>.3){let lo=-40,hi=12;for(let k=0;k<7;k++){const m=(lo+hi)/2;P(m);c.low('pelvis')>-.2?hi=m:lo=m}}
  S2.forEach(s=>{const k=sg(s),v=Math.max(0,x*k),tA=c.mix(90,12,v)*c.D,sA=c.mix(0,9,v)*c.D;
   c.legDir(s,{t:[k*.04,Math.sin(tA),Math.cos(tA)],sh:[0,c.mix(-.02,Math.sin(sA),v),1],front:v>.02||1?undefined:0,ff:[0,.9-v*.2,.45],fu:[0,.45,-.9]});
   const w=Math.max(0,-x*k),h=c.X('upperarm01',s),t=c.mix(90,166,w)*c.D;c.arm(s,{w:[h.x+k*.12*(1+w*3),h.y+Math.sin(t)*5.2,h.z+Math.cos(t)*5.2],e:[k,0,.5],hd:[0,Math.sin(t),Math.cos(t)],pn:[-k,0,0]})});return{level:.55+.45*a}}},
squat_heels:{lim:{ankle:[-60,40]},contact:['стопаL','стопаR'],base:c=>S2.flatMap(s=>[1.9,-.5].map(d=>c.V(0,0,d).applyQuaternion(c.WQ[c.B['foot.'+s]]).add(c.X('foot',s)))),seq:[{n:'Опускайтесь',s:'пятки прижаты к полу',d:2.8,to:1},{n:'Удержание',s:hold,d:3.4,to:1},{n:'Вставайте',s:'давите пятками в пол',d:2.4,to:0},{n:'Пауза',s:'',d:.6,to:0}],stretch:{erector:.8,glute:.5,add:.7,calf:.6},workErr:{quad:.8},key:[2,3,-1.2],
 cam:{main:{n:'Общий',d:[.95,.18,-.75]},front:{n:'Спереди',d:[.8,.16,.8]},feet:{n:'Стопы ближе',d:[1,.12,.12],near:{at:()=>[1.5,.6,.6],r:2.6}},side:{n:'Сбоку',d:[1,.05,0]}},
 pose(c,x,e){const out=27,h=e*c.clamp((x-.3)/.6)*34,F=S2.map(s=>toe(c,[sg(s)*(1.72+1.5*Math.sin(out*c.D)),1.5*Math.cos(out*c.D)],h,sg(s)*out));
  const tr=c.mix(0,1,x),put=z=>{c.body({q:c.E(c.mix(0,20-e*4,Math.sin(Math.min(1,x*1.15)*1.5708))+Math.sin(x*Math.PI)*15,0,0),at:[0,c.mix(9.0,2.75+e*.6,x),z],lum:[c.mix(-2,14+e*14,tr),0,0],tho:[c.mix(-2,8+e*10,tr),0,0],neck:[c.mix(0,-26-e*10,tr),0,0]});
   S2.forEach((s,i)=>c.leg(s,{...F[i],k:[sg(s)*.8,.35,1]}));
   S2.forEach(s=>{const g=c.X('spine01'),f=c.V(0,c.mix(-.35,-.1,x),c.mix(2.55,3.35,Math.min(1,x*2))).applyQuaternion(c.WQ[c.B.spine01]);c.arm(s,{w:[sg(s)*.17,g.y+f.y,g.z+f.z],e:[sg(s)*1,-1,-.15],hd:[-sg(s)*.05,1,.45],pn:[-sg(s),0,0],scap:.3})})};
  let a=-5,b=4;const goalZ=.3+e*x*.8;for(let k=0;k<11;k++){const m=(a+b)/2;put(m);comZ(c)<goalZ?a=m:b=m}c.miss.length=0;put((a+b)/2);return{level:.1+.9*x}}},
calf_wall_stretch:{contact:['стопаL','стопаR'],plant:['R'],seq:[{n:'Колено вперёд',s:'задняя пятка на полу',d:2.2,to:1},{n:'Удержание',s:hold,d:3.4,to:1},{n:'Назад',s:'медленно',d:1.9,to:0}],wall:{p:[0,0,5.15],ry:0},side:1,stretch:{calf:1},key:[2,3,-1.6],
 cam:{main:{n:'Общий',d:[1,.14,-.42]},side:{n:'Сбоку',d:[1,.05,0]},near:{n:'Стопа ближе',d:[1,.2,-.5],near:{at:c=>[1,1.9,c.X('foot','L').z+.6],r:3}}},
 pose(c,x,e){c.body({q:c.E(c.mix(8,15,x)-e*x*6,0,0),at:[0,8.5,0],lum:[c.mix(-1,-3,x)-e*x*12,0,0],tho:[-2,0,0],neck:[c.mix(-6,-9,x),0,0]});
  {const df=c.mix(15,27,x)*c.D,L=c.LT+c.LS-.014,H=c.X('upperleg01','L');c.move(0,c.soleH+L*Math.cos(df)-H.y,-3.05+L*Math.sin(df)-H.z)}
  c.leg('R',{a:[-1.15,c.soleH,1.45],k:[-.06,0,1],ff:[-.03,0,1]});c.leg('L',{...toe(c,[1.2,-1.55],e*c.clamp(x*1.6)*30,e*16),k:[.03,0,1]});
  S2.forEach(s=>c.arm(s,{w:[sg(s)*1.85,12.7,4.28],e:[sg(s)*.8,-1,-.2],hd:[0,1,.03],pn:[0,0,1],scap:.3}));return{level:.12+.88*x}}},
knee_extension:{contact:['стопаR'],plant:['R'],seq:[{n:'Выпрямите колено',s:'носок на себя, выдох',d:1.9,to:1},{n:'Удержание',s:'напрягите бедро, 3 секунды',d:3,to:1},{n:'Вниз',s:'вдох, медленно',d:2.3,to:0},{n:'Пауза',s:'',d:.4,to:0}],seat:[0,4.6,-.1],side:1,work:{quad:1},workErr:{quad:.45,erector:.4},
 cam:{main:{n:'Общий',d:[1,.16,.55]},side:{n:'Сбоку',d:[1,.05,0]},near:{n:'Бедро ближе',d:[.9,.45,.6],near:{at:()=>[1.1,5.4,2.6],r:3.4}}},
 pose(c,x,e){const b=e*x*24;c.body({q:c.E(-1-b,0,0),at:[0,5.5,0],lum:[2+e*x*18,0,0],tho:[-1+e*x*12,0,0],neck:[e*x*8,0,0]});c.move(0,4.6-.22-c.low('pelvis'),0);
  c.leg('R',{a:[-1.3,c.soleH,4.3],k:[-.12,1,.6],ff:[-.12,0,1]});
  const a=c.mix(-84,c.mix(-2,-30,e),x)*c.D,up=c.mix(0,.09+e*.12,x);c.legDir('L',{t:[.06,up-.02,1],sh:[.03,Math.sin(a),Math.cos(a)],front:[0,1,.02+.5*(1-x)],ff:[.05,Math.cos(a)*.99,-Math.sin(a)+.12*x],fu:[0,-Math.sin(a),-Math.cos(a)]});
  S2.forEach(s=>{const h=c.X('upperarm01',s);c.arm(s,{w:[sg(s)*2.12,4.98+e*x*.05,h.z-.5-e*x*.3],e:[sg(s)*.5,0,-1],hd:[sg(s)*.1,-1,.15],pn:[-sg(s),0,.2],scap:0})});return{level:.12+.88*x}}},
adductor_lift:{contact:['таз','плечоL','стопаR'],plant:['R'],seq:[{n:'Нижняя нога вверх',s:'колено прямое, выдох',d:1.7,to:1},{n:'Удержание',s:'2 секунды',d:2,to:1},{n:'Вниз',s:'вдох, медленно',d:2,to:0},{n:'Пауза',s:'',d:.4,to:0}],mat:1,matX:.12,side:1,work:{add:1},workErr:{add:.4,quad:.5},
 cam:{main:{n:'Общий',d:[1,.42,.55]},feet:{n:'От стоп',d:[.5,.3,1]},top:{n:'Сверху',d:[.5,1,.1]}},
 pose(c,x,e){const rl=e*x*20;c.body({q:c.AX(0,0,1,rl).multiply(c.SIDE),at:[0,2,0],lum:[2,8,0],tho:[3,7-e*x*3,-e*x*5],neck:[6,4,0],cl:{L:[4,24]}});c.move(0,-c.low('torso')-.1,0);
  if(!c.cal.h)c.cal.h=c.X('upperleg01','L').clone();const h=c.cal.h;
  const a=c.mix(Math.asin((.72-h.y)/(c.LT+c.LS))/c.D,14-e*4,x)*c.D,kn=e*x*38*c.D,t=[.05+Math.sin(kn)*.55,Math.sin(a),Math.cos(a)];c.legDir('L',{t,sh:[.05-Math.sin(kn)*.5,Math.sin(a),Math.cos(a)],front:[1,.05,0],ff:[1,.02,.12],fu:[.12,0,-1]});
  c.leg('R',{a:[h.x+2.35,c.soleH,h.z+3.5],k:[.55,1,.1],ff:[.35,0,1]});
  const hd=c.X('head');c.arm('L',{w:[hd.x+.1,.36,hd.z-1.0],e:[1,-.1,-.6],hd:[-.5,-.05,-1],pn:[0,1,0],scap:.7});
  const g=c.X('upperarm01','R');c.arm('R',{w:[g.x+2.3,.7,g.z+1.7],e:[-.1,.7,.9],hd:[.8,.2,.1],pn:[0,-1,0]});return{level:.12+.88*x}}}
};
/* кивок на мяче: голова поворачивается вокруг точки опоры */
function nodHead(c,a){const b=c.B.head,q=c.WQ[b];q.multiply(c.E(a-4,0,0))}
