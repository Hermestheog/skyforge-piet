// Assembly only. The four bounded integration stages execute inside the PNG.
import {add,sub,mul,div,mod,sel,gt,neg} from '../tracking/compiler.mjs';
import {Q,sincos} from '../tracking/math.mjs';
import {wideRegisters} from './wide-registers.mjs';
import {initialize} from './dsinit.mjs';

// [amplitude, longitude multiplier, perigee multiplier, phase offset in Q8]
const terms=[
 ['del1',1,0,13130908],['del2',2,0,576863960],['del3',3,0,112344261],
 ['d2201',1,2,576863960],['d2211',1,0,576863960],
 ['d3210',1,1,95240898],['d3222',1,-1,95240898],
 ['d4410',2,2,180149980],['d4422',2,0,180149980],
 ['d5220',1,1,105083300],['d5232',1,-1,105083300],
 ['d5421',2,1,441088980],['d5433',2,-1,441088980]
];
const scaled=(x,y,q)=>add(mul(div(x,q),y),div(mul(mod(x,q),y),q));
export function propagate(c){
 initialize(c);
 const ticks=c.ticks??1;
 // Split a signed time product to keep Q14 rates within int64.
 function timed(rate,time,den){
  if(ticks===1)return div(mul(rate,time),den);
  const whole=mul(rate,div(time,ticks));
  return add(div(whole,den),div(add(mul(mod(whole,den),ticks),mul(rate,mod(time,ticks))),den*ticks));
 }
 const drift=rate=>timed(rate,'seconds',60000000);
 const set=(n,x)=>c.set(n,x);
 wideRegisters(c,['gst11','mean0','ni','ldot','ndot','slope','nddot','nextN','mm','nm','dndt'],'space');
 set('em',add('ecc',drift('dedt')));
 set('inclm',add('inc',drift('didt')));
 set('argpm',add('arg',drift(add(mul('argRate',10),'domdt'))));
 set('nodem',add('node',drift(add(mul('nodeRate',10),'dnodt'))));
 set('mean0',add('mean',drift(add(mul('motion',10000),mul('meanOffset',10),'dmdt'))));
 // Recover Q11 sidereal time from the epoch emitter's microseconds.
 // Delay Q8 truncation until after both positive phase reductions.
 const tau=628318530718n;
 set('gst11',add(div(mul(div('clock_seconds',1000000),tau),86400),
  div(mul(mod('clock_seconds',1000000),tau),86400000000n)));
 const reduce=x=>div(mod(add(x,mul(3,tau)),tau),1000);
 set('theta',reduce(add('gst11',timed(437526908801n,'seconds',60000))));
 const delta0=sub(mul('node',1000),'gst11');
 set('li',mul('active',reduce(add(mul('mean',1000),delta0,sel('sync',mul('arg',1000),delta0)))));
 set('ni',mul('xni',10000));
 set('atime',0);set('left',mul('active','seconds'));
 set('direction',sel(gt('seconds',0),1,-1));
 for(let stage=0;stage<4;stage++){
  set('fullStep',gt(mul('left','direction'),43200*ticks-1));
  set('dt',sel('fullStep',mul(43200*ticks,'direction'),'left'));
  set('omega',add('arg',div(mul('argRate','atime'),100000)));
  set('ldot',add('ni','xfact'));
  // The inactive family was zeroed by dsinit. Evaluate all thirteen terms.
  const rates=[],slopes=[];
  for(const [name,k,j,offset] of terms){
   const phase=sub(add(mul(k,'li'),mul(j,'omega')),offset);
   const [sn,cs]=sincos(c,'space_'+name,phase);
   rates.push(scaled(name,sn,Q));slopes.push(mul(k,scaled(name,cs,Q)));
  }
  set('ndot',add(...rates));set('slope',add(...slopes));
  set('nddot',scaled('slope',div('ldot',10000),10000000000n));
  // dt is signed ticks. Evaluate the quadratic in two products to avoid
  // multiplying the unscaled Q18 acceleration by dt squared.
  const quadratic=(v,q)=>div(mul(div(mul(v,'dt'),1000*ticks),'dt'),BigInt(q)*BigInt(ticks));
  set('nextL',add('li',timed('ldot','dt',60000000),quadratic('ndot',72000000000n)));
  set('nextN',add('ni',timed('ndot','dt',600000),quadratic('nddot',72000)));
  // A partial step contributes only to the output. Keep its derivatives
  // available for the terminal evaluation by retaining the residual time.
  set('li',sel('fullStep','nextL','li'));
  set('ni',sel('fullStep','nextN','ni'));
  set('atime',add('atime',div(mul('fullStep','dt'),60*ticks)));
  set('left',sub('left',mul('fullStep','dt')));
 }
 set('nm',sel('active','nextN',mul('motion',10000)));
 set('dndt',sub('nm',mul('motion',10000)));
 const delta=sub('theta','nodem');
 set('mm',sel('active',add('nextL',delta,sel('half',delta,neg('argpm'))),'mean0'));
 return ['irez','em','inclm','argpm','nodem','mm','nm','dndt','atime','li','ni'];
}
