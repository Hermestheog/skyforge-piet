// Assembly only. Periodic terms use Q10 until the final conversion to Q8.
import {add,sub,mul,div,mod,gt,neg,sel} from '../tracking/compiler.mjs';
import {Q,fx,sine,sincos,atan2} from '../tracking/math.mjs';
import {commonCoefficients} from './dscom.mjs';
const abs=x=>sel(gt(0,x),neg(x),x);
export function periodics(c){
 commonCoefficients(c);
 return applyPeriodics(c);
}
export function applyPeriodics(c){
 const set=(n,e)=>c.set(n,e);
 for(const [prefix,phase,rate,twiceE,groups] of [
  ['sun','zmos',1194590,3350000,['se2 se3','si2 si3','sl2 sl3 sl4','sgh2 sgh3 sgh4','sh2 sh3']],
  ['moon','zmol',15835218,10980000,['ee2 e3','xi2 xi3','xl2 xl3 xl4','xgh2 xgh3 xgh4','xh2 xh3']]
 ]){
  set('zm',add(phase,div(mul('seconds',rate),60000*(c.ticks??1))));
  sine(c,'sinzm','zm');
  const [sn,cs]=sincos(c,prefix,add('zm',fx(twiceE,'sinzm')));
  set('f2',sub(div(fx(sn,sn),2),Q/4));
  set('f3',neg(div(fx(sn,cs),2)));
  groups.forEach((group,j)=>set(prefix+j,add(...group.split(' ').map((v,k)=>fx(v,['f2','f3',sn][k])))));
 }
 const terms=['pe','pinc','pl','pgh','ph'];
 terms.forEach((v,j)=>set(v,add('sun'+j,'moon'+j)));
 set('ep',add('meanE',div('pe',100)));
 set('inclp',add('meanI',div('pinc',100)));
 set('mp',add('meanM',div('pl',100)));
 set('low',gt(mul(sub(20000000,'meanI'),100),'pinc'));
 const [sin,cos]=sincos(c,'perturbed','inclp');
 // Evaluate both paths with safe operands. Reject unresolved singularities.
 set('den',sel('low',Q,sin));
 set('safe',gt(abs('den'),1000000));
 set('directDelta',div(mul('ph',1000000),sel('safe','den',Q)));
 set('directArg',sub(add('meanA',div('pgh',100)),fx(cos,'directDelta')));
 // Lyddane vector in the original node's frame. Its angle is the signed
 // nearest-node increment. Retain Q10 small-angle accuracy near the equator.
 set('small',gt(1000000,abs('inclp')));
 set('tinyI',sel('small',add(mul('meanI',100),'pinc'),0));
 set('tinySin',sub('tinyI',div(mul(div(mul('tinyI','tinyI'),10000000000n),'tinyI'),60000000000n)));
 set('axis',sel('low',div(add(sel('small','tinySin',mul(sin,100)),fx('pinc',cos)),2),Q));
 set('cross',sel('low',div('ph',2),0));
 const norm=()=>add(abs('axis'),abs('cross'));
 set('resolved',gt(norm(),49999));
 // Scale both coordinates together before CORDIC to retain precision.
 for(let k=0;k<6;k++){
  set('shrink',add(1,gt(norm(),Q)));
  for(const v of ['axis','cross'])set(v,div(v,'shrink'));
 }
 for(let k=0;k<10;k++){
  set('grow',add(1,gt(Q/2,norm())));
  for(const v of ['axis','cross'])set(v,mul(v,'grow'));
 }
 atan2(c,'delta','cross','axis');
 set('lowNode',add('meanO','delta'));
 // Preserve Q10 corrections through the longitude wrap. An early Q8
 // truncation can select the wrong side of the seam by a full revolution.
 const longitude=add(mul(add('meanM','meanA'),100),div(mul(cos,'meanO'),1000000),
  'pl','pgh',neg(fx(fx('pinc','meanO'),sin)));
 set('longitude',div(mod(add(mul(longitude,10),628318530718n),628318530718n),1000));
 set('lowArg',sub(sub('longitude','mp'),fx(cos,'lowNode')));
 set('nodep',sel('low','lowNode',add('meanO','directDelta')));
 set('argpp',sel('low','lowArg','directArg'));
 set('valid',mul('valid',mul('safe','resolved')));
 return ['low','ep','inclp','nodep','argpp','mp'];
}
