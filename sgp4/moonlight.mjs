// Assemble a topocentric Moon avoidance test inside the brightness scan.
import {add,sub,mul,div,gt,not,neg,sel} from '../tracking/compiler.mjs';
import {Q,PI,TAU,fx,atan2} from '../tracking/math.mjs';
import {root} from './program.mjs';
import {moon} from './moon.mjs';
import {magnitude,extendMagnitude} from './magnitude.mjs';

const params=[['litThreshold',1000],['moonClearance',180000]];
const columns=['bestMoonX','bestMoonY','bestMoonZ','bestMoonAz','bestMoonEl','bestLit',
 'riseSep','bestSep','setSep'];
const keys=[...params.map(([name])=>name),...columns];
function read(c,character){
 magnitude.read(c,character);
 for(const [name] of params)c.input('raw_'+name);
}
function convert(c){
 magnitude.convert(c);
 for(const [name,limit] of params){
  const raw='raw_'+name,ok=mul(not(gt(0,raw)),not(gt(raw,limit)));
  c.set('valid',mul('valid',ok));c.set(name,mul(ok,raw));
 }
}
const sq=x=>mul(x,x),deg=x=>div(mul(x,180000),PI);
function adjust(c){
 moon(c,'sunDate','sunClock');
 const set=(k,v)=>c.set(k,v);
 const norm=(name,x,y,z)=>root(c,name,add(sq(x),sq(y),sq(z)));
 // Station meridian coordinates, metres. Remove the observer before normalizing.
 set('moonA',sub(add(fx('meridianc','moonX'),fx('meridians','moonY')),div('equator',10)));
 set('moonE',sub(fx('meridianc','moonY'),fx('meridians','moonX')));
 set('moonPole',sub('moonZ',div('polar',10)));
 norm('moonRange','moonA','moonE','moonPole');
 for(const [i,k] of ['moonA','moonE','moonPole'].entries()){
  set('lunar'+i,div(mul(k,Q),'moonRange'));
  // Moon-to-Sun in units of geocentric solar range.
  set('ray'+i,sub(['sunA','sunE','sunZ'][i],div(mul(k,Q),mul('sunKm',1000))));
 }
 norm('rayLength','ray0','ray1','ray2');
 const dot=k=>add(...[0,1,2].map(i=>mul('lunar'+i,k+i)));
 // cos(phase) uses Moon-to-observer, the negative lunar line of sight.
 set('litQ',div(sub(Q,div(dot('ray'),'rayLength')),2));
 set('litQ',sel(gt('litQ',Q),Q,mul('litQ',not(gt(0,'litQ')))));
 set('lunarNorth',sub(fx('geodeticc','lunar2'),fx('geodetics','lunar0')));
 set('lunarUp',add(fx('geodeticc','lunar0'),fx('geodetics','lunar2')));
 root(c,'lunarHorizontal',add(sq('lunar1'),sq('lunarNorth')));
 atan2(c,'lunarAlt','lunarUp','lunarHorizontal');
 atan2(c,'lunarAz','lunar1','lunarNorth');
 set('moonBearing',sel(gt('lunarHorizontal',0),deg(add('lunarAz',mul(TAU,gt(0,'lunarAz')))),-1));
 // The brightness code's observer vector points from satellite to site.
 const cross=(i,j)=>div(sub(mul('lunar'+i,'observer'+j),mul('lunar'+j,'observer'+i)),Q);
 norm('sepSin',cross(0,1),cross(1,2),cross(2,0));
 atan2(c,'separation','sepSin',neg(div(dot('observer'),Q)));
 set('moonUp',not(gt(0,'lunarUp')));
 // Keep the uncertain side of a phase crossing excluded. The integer
 // sight lines and solar series can shift the fraction by several Q8 units.
 set('litEnough',not(gt(mul('litThreshold',100000),add('litQ',20))));
 set('tooClose',gt(mul('moonClearance',PI),mul('separation',180000)));
 set('blocked',add('blocked',mul(16,['above','moonUp','litEnough','tooClose'].reduce(mul))));
 set('above',not('blocked'));
}
function record(c,update,phase){
 for(const [i,v] of ['moonX','moonY','moonZ','moonBearing',deg('lunarAlt'),
  div(add('litQ',50000),100000)].entries())update(columns[i],'improves',v);
 update('riseSep',add('firstHit',mul(phase(1),'above')),deg('separation'));
 update('bestSep','improves',deg('separation'));
 update('setSep',add('hit',mul(phase(2),'above')),deg('separation'));
}
export const moonlight={...magnitude,fields:[...magnitude.fields,...keys],read,convert,
 begin:(c,mode)=>extendMagnitude(c,mode,{keys,columns,adjust,record})};
