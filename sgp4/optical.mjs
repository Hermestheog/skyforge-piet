// Assemble the intersection of the elevation, twilight and full-Sun intervals.
import {add,sub,mul,div,gt,not,sel,neg} from '../tracking/compiler.mjs';
import {PI} from '../tracking/math.mjs';
import {schedule,extendSchedule} from './schedule.mjs';
import {solarGeometry} from './eclipse.mjs';

const min=(x,y)=>sel(gt(x,y),y,x),max=(x,y)=>sel(gt(x,y),x,y);
const abs=x=>max(x,neg(x)),and=(...xs)=>xs.reduce(mul);
const columns=['riseSun','bestSun','setSun','startReason','endReason'];
const keys=['solarDay','solarMs','twilight','priorBlock',...columns];
function read(c,character){
 schedule.read(c,character);c.input('rawTwilight');
}
function convert(c){
 schedule.convert(c);
 const ok=and(not(gt('rawTwilight',0)),not(gt(-18000,'rawTwilight')));
 c.set('twilight',mul(ok,'rawTwilight'));
 c.set('solarDay','obsDay');c.set('solarMs','obsMs');
 c.set('valid',and('valid',ok,gt(18628,add('solarDay',div(add('solarMs','span'),86400000)))));
}
function adjust(c){
 solarGeometry(c);
 const set=(name,expr)=>c.set(name,expr);
 // Save all failed constraints as bits. Avoid rounding for the boundary tests.
 set('tooLow',not('above'));
 set('tooBright',gt(mul('sunEl',180000),mul('twilight',PI)));
 set('occulted',gt('shadow',0));
 set('blocked',add('tooLow',mul(2,'tooBright'),mul(4,'occulted')));
 set('above',not('blocked'));
 // Q8 radians / 8 gives ms at a solar elevation rate of 8e-5 rad/s.
 set('toDark',div(abs(sub('sunEl',div(mul('twilight',PI),180000))),8));
 // The outer penumbra edge is the only relevant cone. On the dayside
 // the satellite must at least reach the terminator before entering it.
 set('toLight',div(sel(gt('behindSun',0),abs(sub('offAxis','penDm')),neg('behindSun')),120));
 // Inside, stop for the first possible exit. Outside, all failed tests
 // must clear, so the largest of their time estimates controls the step.
 set('nextExit',min('deltaMs',min('toDark','toLight')));
 set('nextEntry',max(mul('tooLow','deltaMs'),max(mul('tooBright','toDark'),mul('occulted','toLight'))));
 set('deltaMs',min('stride',max('floorMs',sel('above','nextExit','nextEntry'))));
}
function record(c,update,phase){
 // Keep the nearest excluded sample for each edge, even if the final
 // refinement probe is inside. Zero means the supplied window clipped it.
 update('startReason','firstHit','priorBlock');
 update('priorBlock',and(phase(0),not('above')),'blocked');
 update('startReason',and(phase(1),not('above')),'blocked');
 update('endReason','hit',0);
 update('endReason',add('fall',and(phase(2),not('above'))),'blocked');
 update('riseSun',add('firstHit',and(phase(1),'above')),'solarElevation');
 update('bestSun','improves','solarElevation');
 update('setSun',add('hit',and(phase(2),'above')),'solarElevation');
}
export function extendOptical(c,mode,photometry){
 extendSchedule(c,mode,{keys:[...keys,...photometry.keys],columns:[...columns,...photometry.columns],
  score:photometry.score,best:photometry.best,
  adjust(b){adjust(b);photometry.adjust(b);},
  record(b,update,phase){record(b,update,phase);photometry.record(b,update,phase);}
 });
}
export const optical={...schedule,fields:[...schedule.fields,...keys],read,convert,
 begin:(c,mode)=>extendSchedule(c,mode,{keys,adjust,record,columns})};
