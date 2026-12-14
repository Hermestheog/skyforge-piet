// Assemble the adaptive scan and streaming output around the pass refiner.
import {Compiler,add,sub,mul,div,gt,not,sel} from '../tracking/compiler.mjs';
import {PI,fx,sine} from '../tracking/math.mjs';
import {pass,begin} from './pass.mjs';

const eq=(a,b)=>not(sub(a,b)),and=(...xs)=>xs.reduce(mul);
const min=(a,b)=>sel(gt(a,b),b,a),max=(a,b)=>sel(gt(a,b),a,b);
const keys=['floorMs','passes','scans','shortSteps','resumeAt','lastBelow','printRow'];
function read(c,character){
 pass.read(c,character);c.input('rawFloor');
}
function convert(c){
 pass.convert(c);
 const ok=and(gt('rawFloor',0),not(gt('rawFloor',600)));
 c.set('floorMs',mul(1000,mul(ok,'rawFloor')));
 c.set('valid',and('valid',ok,not(gt('floorMs','stride')),not(gt('span',mul('floorMs',8640)))));
}
function step(c,adjust){
 const set=(k,v)=>c.set(k,v),scan=eq('stage',0);
 // Distance to the mask cone in decimetres. Cap at pi/2 when
 // the cone apex is closer than a perpendicular to the cone.
 set('margin',sub('el',div(mul('mask',PI),180000)));
 set('arc',min(157079632,max('margin',sub(0,'margin'))));
 sine(c,'sinArc','arc');
 set('clearance',fx('rho',max(0,'sinArc')));
 // Allow 12 km/s of inertial relative motion plus a conservative
 // rotating-basis term at twice the current range. Time is in ms.
 set('speedBudget',add(12001,div(mul('rho',146),10000000)));
 set('deltaMs',min('stride',max('floorMs',div(mul('clearance',100),'speedBudget'))));
 if(adjust)adjust(c);
 set('scans',add('scans',scan));
 // Count only steps whose actual length changed before the window end.
 set('shortSteps',add('shortSteps',and(scan,gt('stride','deltaMs'),gt('span',add('cursor','deltaMs')))));
 set('resumeAt',sel(scan,min('span',add('cursor','deltaMs')),'resumeAt'));
 set('lastBelow',sel(and(scan,not('above')),'cursor','lastBelow'));
}
function finish(c,mode,extra=[]){
 const set=(k,v)=>c.set(k,v);
 // Every complete pass has at least one scan point. Each edge needs
 // <=12 bisections and the peak <=42 probes. Guard runaway loops.
 set('base_valid',and('valid',not(gt('scans',8641)),not(gt('count',mul('scans',70)))));
 set('printRow',and('base_valid',eq('stage',5),'seen'));
 set('passes',add('passes','printRow'));
 const restart=set('restart',and('printRow',gt(2,'clips'),gt('span','lastBelow')));
 set('riseLo',sel(restart,'lastBelow','riseLo'));
 set('cursor',sel(restart,'resumeAt','cursor'));
 set('seen',mul('seen',not(restart)));
 set('stage',mul('stage',not(restart)));
 // Keep the finished event intact until the output detour consumes it.
 // The first hit in the next pass overwrites every event field.
 while(c.regs.length>c.frame){c.regs.pop();c.emit('pop');}
 c.expr(mul(3,and('base_valid',gt(5,'stage'))));
 c.read('printRow');
 const row=new Compiler();row.regs=c.regs.slice();row.depth=c.frame+1;
 const columns=['passes','clips','riseHi','bestTime','setLo',div(mul('bestEl',180000),PI),
  'riseAz','bestAz','setAz','bestRange','bestShift',...extra];
 columns.forEach((x,i)=>row.output(x,i===columns.length-1));
 c.ops.record=row.ops;
 const out=new Compiler();out.regs=c.regs.slice();out.depth=c.frame;
 out.output(0);out.output(sel('base_valid',mul(2,not('passes')),1));
 for(const x of [mode,'passes','scans','shortSteps','count'])out.output(mul('base_valid',x),x==='count');
 c.ops.finish=out.ops;
}
export function extendSchedule(c,mode,extension){
 begin(c,mode,{keys:[...keys,...extension.keys],step:b=>step(b,extension.adjust),
  score:extension.score,best:extension.best,record:extension.record,finish:(b,m)=>finish(b,m,extension.columns)});
}
export const schedule={...pass,fields:[...pass.fields,...keys],read,convert,
 begin:(c,mode)=>begin(c,mode,{keys,step,finish})};
