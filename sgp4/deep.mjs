// Compile a single straight-line Piet program. No runtime inputs are read here.
import {Compiler,add,sub,mul,div,mod,neg,gt,not,sel} from '../tracking/compiler.mjs';
import {Q,PI,fx,sincos} from '../tracking/math.mjs';
import {root,cartesian} from './program.mjs';
import {gravityRates} from './secular.mjs';
import {wideRegisters} from './wide-registers.mjs';
import {propagate} from './dspace.mjs';
import {applyPeriodics} from './dpper.mjs';

const fq=(a,b)=>div(mul(a,Q),b);
const scale=(x,y,q)=>add(mul(div(x,q),y),div(mul(mod(x,q),y),q));
const turn=x=>div(mod(add(mul(x,1000),62831853071800n),628318530718n),1000);
function inclination(c){
 sincos(c,'i','inc');
 c.set('ci2',fx('ic','ic'));c.set('con41',sub(mul(3,'ci2'),Q));
 c.set('x1mth2',sub(Q,'ci2'));c.set('x7thm1',sub(mul(7,'ci2'),Q));
}
// a^3 = (xke/n)^2. Q14 motion, Q8 axis. Compare both sides at Q15
// to keep even the largest bit trial below the signed 64-bit limit.
function axis(c,n){
 c.set('axisRatio',scale(7436691613317341n,100000,n));
 c.set('am',0);
 for(let b=2**29;b>=1;b/=2){
  c.set('trialA',add('am',b));
  const cube=mul(div(mul('trialA','trialA'),1e9),'trialA');
  c.set('am',sel(gt(cube,div(mul('axisRatio','axisRatio'),10)),'am','trialA'));
 }
}
function recover(c){
 const set=(n,x)=>c.set(n,x);
 set('e','ecc');inclination(c);
 set('omeosq',sub(Q,fx('e','e')));root(c,'rteosq',mul('omeosq',Q));
 axis(c,mul('kozai',10000));
 set('unK',fq(div(mul(3,fx(1082616000,'con41')),4),fx('rteosq','omeosq')));
 const delta=a=>fq('unK',fx(a,a));
 set('delK',delta('am'));
 const square=div(mul('delK','delK'),1e12);
 set('adjusted',sub('am',scale(add(square,div('delK',3),div(mul(134,div(mul('delK',square),1e12)),81)),'am',1e12)));
 set('delK',delta('adjusted'));
 set('n14',sub(mul('kozai',10000),scale(mul('kozai','delK'),10000,add(1e12,'delK'))));
 set('motion',div(add('n14',5000),10000));
 axis(c,'n14');
 // Reject low perigee before using atmospheric denominators.
 set('valid',mul('valid',not(gt(200000,fx(sub(fx('am',sub(Q,'e')),Q),6378135)))));
 set('am',sel('valid','am',4*Q));set('e',sel('valid','e',0));
 set('omeosq',sub(Q,fx('e','e')));
 set('nmH','motion');gravityRates(c,true);
 // Keep the sub-Q10 residual in the angular drift even for resonant orbits.
 set('meanOffset',add('meanRateP',div(sub('n14',mul('motion',10000)),10)));
 set('nodeRate','nodeRateP');set('argRate','argRateP');
}

// Deep-space sgp4init always selects isimp. Only cc1, cc4, nodecf and
// t2cof contribute. Fold B* and signed elapsed time into the Q16 coefficient.
function drag(c){
 const set=(n,x)=>c.set(n,x);
 set('D',sub('am',101222928));set('eta',fq(fx('am','e'),'D'));
 set('eta2',fx('eta','eta'));set('ee',fx('e','eta'));set('psi',sub(Q,'eta2'));
 root(c,'psiRoot',mul('psi',Q));
 set('qRatio',div(65849970249924n,fx('D','psiRoot')));
 set('q2',div(mul('qRatio','qRatio'),10000));
 set('coef16',fq(fx('q2','q2'),fx('psi','psiRoot')));
 const ticks=c.ticks??1;
 const coef=scale(scale('coef16','motion',1e10),'bstar',1e9);
 set('coefT',ticks===1?div(mul(coef,'seconds'),60):scale(coef,'seconds',60*ticks));
 set('jTerm',fq(108262,fx('D','psi')));
 const first=fx('am',add(Q,div(mul(3,'eta2'),2),fx('ee',add(4*Q,'eta2'))));
 const second=div(mul(3,fx(fx('jTerm','con41'),add(8*Q,mul(3,fx('eta2',add(8*Q,'eta2')))))),8);
 set('cc1T',scale('coefT',add(first,second),Q));
 const [,cos]=sincos(c,'twiceArg',mul(2,'arg'));
 const a=mul(-3,fx('con41',add(sub(Q,mul(2,'ee')),fx('eta2',div(sub(3*Q,'ee'),2)))));
 const b=div(mul(3,fx(fx('x1mth2',sub(mul(2,'eta2'),fx('ee',add(Q,'eta2')))),cos)),4);
 const shape=sub(add(fx('eta',add(2*Q,div('eta2',2))),fx('e',add(Q/2,mul(2,'eta2')))),fx(fq('jTerm','am'),add(a,b)));
 set('dragE',div(scale('coefT',mul(2,fx(fx('am','omeosq'),shape)),Q),Q));
 set('elapsedN',div(mul('motion','seconds'),6000*ticks));
 // Q16 to Q10 before multiplying by elapsed angle. A Q14 product overflows.
 set('dragM',div(mul(div('cc1T',1000000),mul(3,'elapsedN')),20000000000n));
 const nodeDrift=neg(div(mul(fx('s1P','ic'),'seconds'),6000000*ticks));
 set('dragO',div(mul(div('cc1T',1000000),mul(7,fx('omeosq',nodeDrift))),20000000000n));
}
export function program(){
 const c=new Compiler(),set=(n,x)=>c.set(n,x);
 set('valid',1);
 for(const [name,lo,hi] of [['days',-36525,36525],['millis',0,86399999],['ecc',0,80000000],
  ['arg',0,628318530],['inc',0,300000000],['node',0,628318530],['kozai',30000000,278000000],
  ['mean',0,628318530],['bstar',-20000000,20000000],['seconds',-172800,172800]]){
  c.input(name);set('ok',mul(not(gt(lo,name)),not(gt(name,hi))));
  set('valid',mul('valid','ok'));set(name,sel('ok',name,name==='kozai'?43750000:0));
 }
 return deepState(c);
}
export function deepState(c,mode=0){
 const set=(n,x)=>c.set(n,x);
 wideRegisters(c,['axisRatio','unK','delK','n14','coef16','coefT','cc1T','elapsedN','finalN'],'deep');
 recover(c);drag(c);propagate(c);
 set('finalN',add('n14','dndt'));
 axis(c,'finalN');
 set('tempa',sub(Q,div('cc1T',Q)));
 set('am',fx('am',fx('tempa','tempa')));
 set('nm',fq(div('finalN',1e6),fx('tempa',fx('tempa','tempa'))));
 set('meanE',sub('em','dragE'));
 set('valid',mul('valid',not(gt(-100000,'meanE'))));
 set('meanE',sel(gt(100,'meanE'),100,'meanE'));
 set('meanI','inclm');set('meanA',turn('argpm'));set('meanO',turn(add('nodem','dragO')));
 // Resonant reconstruction subtracts the already drag-adjusted node.
 set('meanM',turn(sub(add('mm','dragM'),mul('irez','dragO'))));
 applyPeriodics(c);
 set('valid',mul('valid',mul(not(gt(0,'ep')),gt(90000000,'ep'))));
 set('e',sel('valid','ep',0));
 set('flip',gt(0,'inclp'));set('inc',sel('flip',neg('inclp'),'inclp'));
 set('argAngle',sub('argpp',mul('flip',PI)));set('nodeAngle',add('nodep',mul('flip',PI)));
 set('meanAngle','mp');inclination(c);
 return cartesian(c,true,true,mode);
}
