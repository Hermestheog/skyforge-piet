// Assembly only. Diffuse-sphere photometry, extinction and log10 run in Piet.
import {add,sub,mul,div,gt,not,neg,sel} from '../tracking/compiler.mjs';
import {Q,PI,fx,atan2} from '../tracking/math.mjs';
import {root} from './program.mjs';
import {optical,extendOptical} from './optical.mjs';

const min=(x,y)=>sel(gt(x,y),y,x),max=(x,y)=>sel(gt(x,y),x,y);
const square=x=>mul(x,x);
const parameters=[['fullMag',-10000,20000],['extinction',0,1000],['limitMag',-10000,30000]];
const columns=['riseMag','peakMag','setMag','peakPhase','peakLoss'];
const keys=[...parameters.map(p=>p[0]),...columns,'bestFluxScore'];
function read(c,character){
 optical.read(c,character);
 for(const [name] of parameters)c.input('raw_'+name);
}
function convert(c){
 optical.convert(c);
 for(const [name,lo,hi] of parameters){
  const raw='raw_'+name,ok=mul(not(gt(lo,raw)),not(gt(raw,hi)));
  c.set('valid',mul('valid',ok));c.set(name,mul(ok,raw));
 }
}
// Input and output scaled by 1e8. Normalize positive x to [1,2).
// log10(m) = (2/ln(10)) (z + z^3/3 + ...), z=(m-1)/(m+1) <= 1/3.
function log10(c,name,x){
 c.scope(name,(s,v)=>{
  s('m',max(1,x));s('e',0);
  for(const k of [4,2,1]){
   const f=2**k;s('take',not(gt(f*Q,v('m'))));
   s('m',div(v('m'),sel(v('take'),f,1)));s('e',add(v('e'),mul(k,v('take'))));
  }
  for(const k of [16,8,4,2,1]){
   const f=2**k;s('take',gt(2*Q,mul(f,v('m'))));
   s('m',mul(v('m'),sel(v('take'),f,1)));s('e',sub(v('e'),mul(k,v('take'))));
  }
  s('z',div(mul(Q,sub(v('m'),Q)),add(v('m'),Q)));
  s('zz',fx(v('z'),v('z')));s('term',v('z'));s('sum',v('z'));
  for(let k=3;k<=17;k+=2){
   s('term',fx(v('term'),v('zz')));s('sum',add(v('sum'),div(v('term'),k)));
  }
  c.set(name,add(mul(v('e'),30103000),fx(86858896,v('sum'))));
 });
}
function adjust(c){
 const set=(k,v)=>c.set(k,v);
 // Satellite-to-station and satellite-to-Sun vectors, both expressed
 // in the station meridian frame. The solar vector includes parallax.
 for(const [i,line,sun] of [[0,'radial','sunA'],[1,'Esite','sunE'],[2,'Zsite','sunZ']]){
  set('observer'+i,neg(div(mul(line,Q),add('rho',not('rho')))));
  set('source'+i,sub(sun,div(mul(line,Q),mul('sunKm',10000))));
 }
 const dot=(a,b)=>div(add(...[0,1,2].map(i=>mul(a+i,b+i))),Q);
 const cross=(i,j)=>div(sub(mul('observer'+i,'source'+j),mul('observer'+j,'source'+i)),Q);
 set('phaseDot',dot('observer','source'));
 root(c,'phaseCross',add(square(cross(0,1)),square(cross(1,2)),square(cross(2,0))));
 root(c,'sourceNorm',add(square('source0'),square('source1'),square('source2')));
 atan2(c,'phaseRad','phaseCross','phaseDot');
 set('phaseRad',min(PI,max(0,'phaseRad')));
 const numerator=add('phaseCross',fx(sub(PI,'phaseRad'),'phaseDot'));
 set('lambert',min(Q,div(mul(Q,numerator),fx(PI,'sourceNorm'))));
 // Range is in decimetres. log10(rho / 1e7) = log10(rho / 1e8) + 1.
 log10(c,'rangeLog','rho');
 log10(c,'phaseLog','lambert');
 log10(c,'sunLog',div(mul(fx('sunKm','sourceNorm'),1000000000),1495978707));
 // Young 1994 air mass for true zenith distance. Horner coefficients
 // scaled by 1e9. Below the horizon use the horizon value for arithmetic.
 set('cosZenith',min(Q,max(0,div(mul('Usite',Q),add('rho',not('rho'))))));
 const poly=(...a)=>a.reduce((x,y)=>add(fx(x,'cosZenith'),y));
 set('airNum',poly(1002432000,148386000,9646700));
 set('airDen',poly(1000000000,149864000,10296300,303978));
 set('airMass',div(mul('airNum',1000000),'airDen'));
 set('lossMicro',div(mul('airMass','extinction'),1000));
 // Signed micromagnitudes. Smaller magnitudes are brighter.
 set('magMicro',add(mul('fullMag',1000),div(sub(mul(2,add('rangeLog',Q,'sunLog')),'phaseLog'),40),'lossMicro'));
 set('fluxScore',neg('magMicro'));
 set('faint',not(mul(gt('lambert',0),not(gt('magMicro',mul('limitMag',1000))))));
 // Scan at the requested fine step during geometric optical access.
 // Outside it the established geometry controls the next sample.
 set('deltaMs',sel('above','floorMs','deltaMs'));
 set('blocked',add('blocked',mul(8,mul('above','faint'))));
 set('above',not('blocked'));
}
function record(c,update,phase){
 const mag=div(add('magMicro',sel(gt(0,'magMicro'),-500,500)),1000);
 update('riseMag',add('firstHit',mul(phase(1),'above')),mag);
 update('setMag',add('hit',mul(phase(2),'above')),mag);
 update('bestFluxScore','improves','fluxScore');
 update('peakMag','improves',mag);
 update('peakPhase','improves',div(mul('phaseRad',180000),PI));
 update('peakLoss','improves',div(add('lossMicro',500),1000));
}
export function extendMagnitude(c,mode,sky){
 extendOptical(c,mode,{keys:[...keys,...sky.keys],columns:[...columns,...sky.columns],
  score:'fluxScore',best:'bestFluxScore',
  adjust(b){adjust(b);sky.adjust(b);},
  record(b,update,phase){record(b,update,phase);sky.record(b,update,phase);}
 });
}
export const magnitude={...optical,fields:[...optical.fields,...keys],read,convert,
 begin:(c,mode)=>extendOptical(c,mode,{keys,columns,score:'fluxScore',best:'bestFluxScore',adjust,record})};
