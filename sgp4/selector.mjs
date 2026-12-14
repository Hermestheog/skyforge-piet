// WGS-72 initl at the 225-minute boundary. These expressions emit Piet.
// Q8 geometry can change the method by one encoded mean-motion increment.
import {add,sub,mul,div,mod,sel,gt} from '../tracking/compiler.mjs';
import {wideRegisters} from './wide-registers.mjs';
const Q=1000000000000n,B=1000000;
const hi=x=>div(x,B),lo=x=>mod(x,B);
// Split products at sqrt(Q). Each partial product fits a signed 64-bit stack slot.
const product=(x,y)=>add(mul(hi(x),hi(y)),
 div(add(mul(hi(x),lo(y)),mul(lo(x),hi(y))),B),div(mul(lo(x),lo(y)),Q));
// Two base-1e6 quotient digits. Numerators are bounded by 7.4 in Q12.
const quotient=(x,y)=>add(mul(div(mul(x,B),y),B),div(mul(mod(mul(x,B),y),B),y));
export function selectNear(c){
 const set=(name,x)=>c.set(name,x);
 wideRegisters(c,'angle xx term cosine beta2 beta shape ratio target axis square delta delta2 adjusted norm'.split(' '),'selector');
 // cos²(i) is symmetric about 90 degrees.
 set('angle',div(mul(sel(gt('incl',900000),sub(1800000,'incl'),'incl'),3141592653590n),1800000));
 set('xx',product('angle','angle'));set('term',Q);set('cosine',Q);
 for(let k=1;k<=11;k++){
  set('term',div(product('term','xx'),-2*k*(2*k-1)));
  set('cosine',add('cosine','term'));
 }
 set('beta2',sub(Q,div(mul('ecc','ecc'),100)));set('beta',Q);
 for(let k=0;k<6;k++)set('beta',div(add('beta',quotient('beta2','beta')),2));
 // Halve the numerator so shape stays below 4.64 even at e=0.8.
 set('shape',quotient(div(sub(mul(3,product('cosine','cosine')),Q),2),product('beta2','beta')));
 // Within the accepted eccentricity range the correction cannot move
 // a motion outside 6.3..6.5 rev/day across 6.4. Clamp only the trial axis.
 set('probe',sel(gt(630000000,'motion'),630000000,sel(gt('motion',650000000),650000000,'motion')));
 // xke * 225 / (2*pi) at Q12, scaled by 6.4 / trial motion.
 const center=2663069018646n;
 set('ratio',add(mul(div(center,'probe'),640000000),div(mul(mod(center,'probe'),640000000),'probe')));
 set('target',product('ratio','ratio'));set('axis',2n*Q);
 for(let k=0;k<5;k++){
  set('square',product('axis','axis'));
  set('axis',div(add(mul(2,'axis'),quotient('target','square')),3));
 }
 // Keep 0.75*J2 outside the quotient to retain the small final correction.
 set('square',product('axis','axis'));
 set('delta',div(mul(quotient('shape','square'),1623924),1000000000));
 set('delta2',product('delta','delta'));
 set('adjusted',product('axis',sub(sub(Q,'delta2'),product('delta',add(Q/3n,div(mul(134,'delta2'),81))))));
 set('square',product('adjusted','adjusted'));
 set('norm',div(mul(quotient('shape','square'),1623924),1000000)); // Q15
 // Strict comparison assigns a 225-minute period to deep space.
 c.expr(gt(mul(sub('motion',640000000),1562500),'norm'));
}
