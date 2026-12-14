// Assembly only. All runtime inputs, including resonance selection, stay in Piet.
import {add,sub,mul,div,mod,neg,sel,gt} from '../tracking/compiler.mjs';
import {fx,Q} from '../tracking/math.mjs';
import {wideRegisters} from './wide-registers.mjs';
import {preciseNode} from './dsinit-node.mjs';
import {commonCoefficients} from './dscom.mjs';

const rates=['dedt','didt','dmdt','dnodt','domdt'];
const harmonics='del1 del2 del3 d2201 d2211 d3210 d3222 d4410 d4422 d5220 d5232 d5421 d5433'.split(' ');
// Split before multiplication. npiet division and remainder truncate toward zero.
const scaled=(x,y,q)=>add(mul(div(x,q),y),div(mul(mod(x,q),y),q));
const ratio=(x,a,b)=>div(mul(x,a),b);

export function initialize(c){
 commonCoefficients(c);
 const set=(name,e)=>c.set(name,e),si='common_inc_s',ci='common_inc_c';
 const wide=[...rates,...harmonics,'xfact','poly','base','factor','shape','gain','solarH','lunarH','sh','sgh','f220'];
 wideRegisters(c,wide,'init_wide');
 set('sync',mul(gt('motion',34906585),gt(52359877,'motion')));
 set('half',mul(mul(gt('motion',82599999),gt(92400001,'motion')),gt('ecc',49999999)));
 set('irez',add('sync',mul(2,'half')));
 set('active',add('sync','half'));
 set('useNode',mul(gt('inc',5235987),gt(308923278,'inc')));
 // dscom s1..4 use 1e10, geometry 1e8. Rates use 1e14 per minute.
 function term(solar,k,geom){
  const s=(solar?'ss':'s')+k;
  return ratio(scaled(geom,s,Q),solar?1194590:15835218,10000000);
 }
 function both(k,fn){
  return add(...[true,false].map(solar=>term(solar,k,fn(i=>(solar?'sz':'z')+i,solar))));
 }
 set('dedt',both(1,(_,solar)=>solar?'ss5':'s5'));
 set('didt',both(2,z=>add(z(11),z(13))));
 set('dmdt',neg(both(3,z=>sub(add(z(1),z(3)),add(14*Q,mul(6,'emsq'))))));
 set('sgh',both(4,z=>sub(add(z(31),z(33)),6*Q)));
 preciseNode(c);
 // WGS-72 inverse semimajor axis (n/xke)^(2/3), Q9 bitwise cube root.
 // Clamp the inactive calculation to a benign synchronous motion.
 set('n',sel('active','motion',43750000));
 set('ratio',ratio('n',1000000000,743669161));
 set('aonv',0);
 for(let b=2**27;b>=1;b/=2){
  set('trial',add('aonv',b));
  const cube=mul(div(mul('trial','trial'),1000000000),'trial');
  set('aonv',sel(gt(cube,mul('ratio','ratio')),'aonv','trial'));
 }
 // 3 n² a^-k at scale 1e14. Apply inverse-axis factors in sequence.
 set('base',div(mul(3,mul('n','n')),1000000));
 const step=()=>set('base',scaled('base','aonv',1000000000));
 step();step();
 const C=ci,S=si,E='emsq',C2=set('cos2',fx(C,C)),S2=set('sin2',fx(S,S));
 const plus=add(Q,C),twice=mul(2,C);
 set('f220',ratio(fx(plus,plus),3,4));
 // Inclination functions in Q8, eccentricity functions in Q6.
 // Roots use scale 1e15, rounded for the two smallest constants.
 function emit(name,flag,root,f,g){
  set('shape',div(f,100));
  set('gain',g);
  set('factor',div(mul('base',root),100000000)); // Q21
  const amp=scaled('factor','shape',1000000);
  set(name,mul(flag,scaled(amp,'gain',1000000000))); // Q18
 }
 const q6=x=>div(x,100);
 emit('del2','sync',3578335800,'f220',q6(add(Q,fx(E,add(-250000000,ratio(E,13,16))))));
 emit('d2201','half',1789167900,'f220',q6(sub(-30600000,ratio(sub('ecc',64000000),44,100))));
 // Evaluate Horner polynomials with exact fixed decimal coefficients.
 function poly(lo,hi,threshold=65000000){
  const useHi=gt('ecc',threshold);
  const coef=i=>sel(useHi,Math.round((hi[i]??0)*1e6),Math.round((lo[i]??0)*1e6));
  set('poly',coef(3));
  for(let i=2;i>=0;i--)set('poly',add(coef(i),scaled('poly','ecc',Q)));
  return 'poly';
 }
 emit('d2211','half',1789167900,ratio(S2,3,2),
  poly([3.616,-13.247,16.29],[-72.099,331.819,-508.738,266.724]));
 step();
 emit('del1','sync',2146074800,sub(ratio(fx(S2,add(Q,mul(3,C))),15,16),ratio(plus,3,4)),q6(add(Q,mul(2,E))));
 emit('del3','sync',663690450,ratio(fx(fx(plus,plus),plus),15,8),q6(add(Q,fx(E,add(-6*Q,ratio(E,660937,100000))))));
 emit('d3210','half',373937920,ratio(fx(S,sub(sub(Q,twice),mul(3,C2))),15,8),
  poly([-19.302,117.39,-228.419,156.591],[-346.844,1582.851,-2415.925,1246.113]));
 const h=sub(add(Q,twice),mul(3,C2));
 emit('d3222','half',373937920,ratio(fx(S,h),-15,8),
  poly([-18.9068,109.7927,-214.6334,146.5816],[-342.585,1554.908,-2366.899,1215.972]));
 step();
 emit('d4410','half',14727391,mul(35,fx(S2,'f220')),
  poly([-41.122,242.694,-471.094,313.953],[-1052.797,4758.686,-7193.992,3651.957]));
 emit('d4422','half',14727391,ratio(fx(S2,S2),315,8),
  poly([-146.407,841.88,-1629.014,1083.435],[-3581.69,16178.11,-24462.77,12422.52]));
 step();
 const f522=ratio(fx(S,add(fx(S2,sub(sub(Q,twice),mul(5,C2))),
  fx(33333333,add(-2*Q,mul(4,C),mul(6,C2))))),315,32);
 const g520=poly([-532.114,3017.977,-5740.032,3708.276],[1464.74,-4664.75,3763.64]);
 set('gain',g520);
 const high520=poly([],[-5149.66,29936.92,-54087.36,31324.56],71500000);
 emit('d5220','half',114286390,f522,sel(gt('ecc',71500000),high520,'gain'));
 const f523=fx(S,add(fx(492187512,fx(S2,add(-2*Q,mul(-4,C),mul(10,C2)))),fx(656250012,h)));
 emit('d5232','half',114286390,f523,
  poly([-853.666,4690.25,-8624.77,5341.4],[-40023.88,170470.89,-242699.48,115605.82],69999999));
 const f54=sign=>ratio(fx(S,add(sign*2*Q,mul(-8,C),fx(C2,add(-sign*12*Q,mul(8,C),mul(sign*10,C2))))),945,32);
 emit('d5421','half',4353161,f54(1),
  poly([-822.71072,4568.6173,-8491.4146,5337.524],[-51752.104,218913.95,-309468.16,146349.42],69999999));
 emit('d5433','half',4353161,f54(-1),
  poly([-919.2277,4988.61,-9064.77,5542.21],[-37995.78,161616.52,-229838.20,109377.94],69999999));
 const delta=sub('node','gsto'),tau=628318530718n;
 const phase=add('mean',delta,sel('sync','arg',delta));
 set('xlamo',mul('active',div(mod(add(mul(phase,1000),mul(2,tau)),tau),1000)));
 const nodeRate=sub(add(mul('nodeRate',10),'dnodt'),437526908801n);
 set('xfact',mul('active',add(mul('meanOffset',10),'dmdt',nodeRate,
  sel('sync',add(mul('argRate',10),'domdt'),nodeRate))));
 set('xni',mul('active','motion'));
 // Epoch initialization: integrator time and resonance change in n start at zero.
 return ['irez',...rates,...harmonics,'xlamo','xfact','xlamo','xni',0,0,'motion'];
}
