// Assemble one bounded, re-entrant SGP4 loop per method. No host search.
import {Compiler,add,sub,mul,div,mod,gt,not,sel} from '../tracking/compiler.mjs';
import {PI} from '../tracking/math.mjs';
import {station} from './station.mjs';
import {epochAngles} from './deep-time.mjs';

const eq=(x,y)=>not(sub(x,y)),and=(...xs)=>xs.reduce(mul);
const min=(x,y)=>sel(gt(x,y),y,x),max=(x,y)=>sel(gt(x,y),x,y);
const fields=['span','stride','mask','cursor','stage','seen','count','riseLo','riseHi',
 'setLo','setHi','peakLo','peakHi','leftEl','bestEl','bestTime','bestAz','bestRange',
 'bestShift','riseAz','setAz','clips'];
function read(c,character){
 station.read(c,character);
 for(const key of ['span','stride','mask'])c.input('raw_'+key);
}
function convert(c){
 station.convert(c);
 for(const [key,lo,hi,scale] of [['span',1,86400,1000],['stride',1,600,1000],['mask',0,89000,1]]){
  const v='raw_'+key,ok=and(gt(v,lo-1),gt(hi+1,v));
  c.set('valid',mul('valid',ok));c.set(key,mul(mul(v,ok),scale));
 }
 c.set('valid',and('valid',not(gt('span',mul(1440,'stride')))));
}
export function begin(c,mode,adaptive=null){
 restoreFrame(c,mode,adaptive?[...fields,...adaptive.keys]:fields);
 c.sample=adaptive?(b,m)=>sample(b,m,adaptive):sample;
}
// Save the selector stack under a disposable copy. Each loop iteration
// rebuilds the working registers, including deep-space initialization.
export function restoreFrame(c,mode,persistent){
 const keys=c.regs.slice();c.frame=keys.length;
 c.regs=keys.map(k=>persistent.includes(k)?k:'base_'+k);
 for(const key of keys)if(!persistent.includes(key))c.set(key,'base_'+key);
 const end=add('seconds','span');
 c.set('valid',and('valid',not(gt(end,mode*86400000))));
 c.set('seconds',mul('valid',add('seconds','cursor')));
 // Recompute sidereal time at this sample, including midnight rollover.
 const clock=new Compiler();
 clock.regs=c.regs.slice();clock.depth=c.depth;
 clock.set('offset',add('millis','seconds',172800000));
 clock.set('date',add('days',div('offset',86400000),-2));
 clock.set('tod',mod('offset',86400000));
 epochAngles(clock,'date','tod');clock.set('obsGST','gsto');
 while(clock.depth>c.depth)clock.emit('pop');
 for(const op of clock.ops)c.ops.push(op);
}
function sample(c,mode,adaptive){
 const set=(k,v)=>c.set(k,v),update=(k,test,v)=>set(k,sel(test,v,k));
 const phase=i=>eq('stage',i);
 set('count',add('count',1));
 set('above',not(gt(mul('mask',PI),mul('el',180000))));
 if(adaptive)adaptive.step(c);
 set('hit',and(phase(0),'above'));
 set('firstHit',and('hit',not('seen')));
 set('fall',and(phase(0),'seen',not('above')));
 set('atEnd',eq('cursor','span'));
 update('clips','firstHit',eq('cursor',0));
 update('clips',and('hit','atEnd'),add('clips',2));
 update('riseHi',add('firstHit',and(phase(1),'above')),'cursor');
 update('riseAz',add('firstHit',and(phase(1),'above')),'azimuth');
 update('riseLo',and(phase(0),not('seen'),not('above')),'cursor');
 update('riseLo',and(phase(1),not('above')),'cursor');
 update('setLo',add('hit',and(phase(2),'above')),'cursor');
 update('setAz',add('hit',and(phase(2),'above')),'azimuth');
 update('setHi',add('hit','fall',and(phase(2),not('above'))),'cursor');
 const score=adaptive?.score??'el',best=adaptive?.best??'bestEl';
 set('improves',and('above',add(not('seen'),and('seen',gt(score,best)))));
 for(const [k,v] of [['bestEl','el'],['bestTime','cursor'],['bestAz','azimuth'],
  ['bestRange',div(add('rho',5),10)],['bestShift','shift']])update(k,'improves',v);
 adaptive?.record?.(c,update,phase);
 set('seen',add('seen','firstHit'));
 // The first sampled pass ends on a downward crossing or at the window edge.
 set('bracket',and(phase(0),not(and(not('fall'),not('atEnd')))));
 // Refine the local maximum around the best coarse sample by ternary search.
 update('leftEl',phase(3),score);
 set('third',div(sub('peakHi','peakLo'),3));
 update('peakLo',and(phase(4),gt(score,'leftEl')),add('peakLo','third'));
 update('peakHi',and(phase(4),not(gt(score,'leftEl'))),'cursor');
 // Once both crossings are refined, include the intervals between the
 // original sample and the refined crossing in the peak search.
 set('nextStage',sel(phase(0),'bracket',sel(phase(3),4,sel(phase(4),3,'stage'))));
 const advance=(i,lo,hi)=>update('nextStage',and(eq('nextStage',i),not(gt(sub(hi,lo),250))),i+1);
 advance(1,'riseLo','riseHi');advance(2,'setLo','setHi');
 set('startPeak',and(eq('nextStage',3),gt(3,'stage')));
 update('peakLo','startPeak',max('riseHi',sub('bestTime','stride')));
 update('peakHi','startPeak',min('setLo',add('bestTime','stride')));
 update('nextStage',and(eq('nextStage',3),not(gt(sub('peakHi','peakLo'),250))),5);
 update('nextStage',and('bracket',not('seen')),5);
 set('stage','nextStage');
 update('cursor',phase(0),min('span',add('cursor',adaptive?'deltaMs':'stride')));
 update('cursor',phase(1),div(add('riseLo','riseHi'),2));
 update('cursor',phase(2),div(add('setLo','setHi'),2));
 update('cursor',phase(3),add('peakLo',div(sub('peakHi','peakLo'),3)));
 update('cursor',phase(4),sub('peakHi','third'));
 if(adaptive)return adaptive.finish(c,mode);
 set('base_valid',and('valid',gt(1600,'count')));
 while(c.regs.length>c.frame){c.regs.pop();c.emit('pop');}
 c.expr(mul(3,and('base_valid',gt(5,'stage'))));
 const out=new Compiler();out.regs=c.regs.slice();out.depth=c.frame;
 const found=and('base_valid','seen');
 out.output(sel('base_valid',mul(2,not('seen')),1));
 out.output(mul(mode,'base_valid'));
 for(const x of ['clips','riseHi','bestTime','setLo',div(mul('bestEl',180000),PI),
  'riseAz','bestAz','setAz','bestRange','bestShift'])out.output(mul(found,x));
 out.output(mul('base_valid','count'),true);
 c.ops.finish=out.ops;
}
export const pass={...station,fields:[...station.fields,...fields],read,convert,begin};
