// Assembly only. Sun, shadow geometry and contact search execute in Piet.
import {Compiler,add,sub,mul,div,mod,gt,not,sel,neg} from '../tracking/compiler.mjs';
import {Q,PI,fx,sine,sincos,atan2} from '../tracking/math.mjs';
import {root} from './program.mjs';
import {station} from './station.mjs';
import {restoreFrame} from './pass.mjs';

const day=86400000,eq=(a,b)=>not(sub(a,b)),and=(...xs)=>xs.reduce(mul);
const min=(a,b)=>sel(gt(a,b),b,a),square=x=>mul(x,x);
const keys=['solarDay','solarMs','goal','lastSame','upperTime','previousLight','eclipseRows',
 'emitLight','moreLight','eventMs','shadow','lightPermille','solarElevation','satElevation',
 'candidate','solarX','solarY','solarZ'];
function read(c,character){
 station.read(c,character);c.input('durationInput');c.input('stepInput');
}
function convert(c){
 station.convert(c);
 for(const [key,input,lo,hi] of [['span','durationInput',0,86400],['stride','stepInput',1,600]]){
  const ok=and(gt(input,lo-1),gt(hi+1,input));
  c.set('valid',and('valid',ok));c.set(key,mul(1000,mul(ok,input)));
 }
 c.set('solarDay','obsDay');c.set('solarMs','obsMs');
 // The TLE pivot already limits the lower bound to 1956.
 c.set('valid',and('valid',not(gt('span',mul(8640,'stride'))),
  gt(18628,add('solarDay',div(add('solarMs','span'),day)))));
}
function sun(c){
 const set=(k,v)=>c.set(k,v);
 // Algorithm 29. Microdegrees with separate day and subday products.
 const t=add('solarMs','cursor');
 set('sunDate',add('solarDay',div(t,day)));
 set('sunClock',sub(mod(t,day),43200000));
 const angle=(base,rate)=>add(base,div(mul(rate,'sunDate'),36525),
  div(mul(rate,'sunClock'),3155760000000n));
 const rad=x=>div(mul(mod(x,360000000),PI),180000000);
 set('solarM',rad(angle(357528000,35999050957n)));
 const [sm,cm]=sincos(c,'solarMean','solarM');
 const [sd,cd]=sincos(c,'solarDouble',mul(2,'solarM'));
 const longitude=rad(add(angle(280460000,36000771285n),fx(1915000,sm),fx(20000,sd)));
 const [sl,cl]=sincos(c,'solarLon',longitude);
 const [se,ce]=sincos(c,'solarObl',rad(angle(23439291,-13004)));
 set('sunAU9',sub(sub(1000140612,fx(16708617,cm)),fx(139589,cd)));
 set('sunKm',div(mul('sunAU9',1495978707),10000000000n));
 set('dirX',cl);set('dirY',fx(ce,sl));set('dirZ',fx(se,sl));
 for(const a of ['X','Y','Z'])set('solar'+a,fx('sunKm','dir'+a));
}
function classify(c){
 const set=(k,v)=>c.set(k,v);
 // Algorithm 34. Anti-solar projection and transverse cross product in dm.
 const p=a=>mul('pos'+a,10),u=a=>'dir'+a.toUpperCase();
 set('behindSun',neg(div(add(...['x','y','z'].map(a=>mul(p(a),u(a)))),Q)));
 const cross=(a,b)=>div(sub(mul(p(a),u(b)),mul(p(b),u(a))),Q);
 root(c,'offAxis',add(square(cross('x','y')),square(cross('y','z')),square(cross('z','x'))));
 // Fixed cone intercepts Re*sqrt(1+slope^2), slopes (Rs +/- Re)/AU.
 set('umbDm',sub(63782041,div(mul(46098374,'behindSun'),10000000000n)));
 set('penDm',add(63782066,div(mul(46951078,'behindSun'),10000000000n)));
 const inside=radius=>and(gt('behindSun',0),not(gt('offAxis',radius)));
 set('shadow',add(inside('penDm'),inside('umbDm')));
 // Straight-limb circular segment estimate within the penumbra only.
 // Limit the projection before a roll, including on the dayside.
 const partial=eq('shadow',1);
 const width=sel(partial,sub('penDm','umbDm'),1);
 set('discX',div(mul(Q,mul(partial,sub(sub(mul(2,'offAxis'),'umbDm'),'penDm'))),width));
 root(c,'discY',sub(square(Q),square('discX')));
 atan2(c,'discAngle','discX','discY');
 const exposed=add(500,div(mul(1000,add('discAngle',fx('discX','discY'))),PI));
 set('lightPermille',sel(partial,exposed,mul(1000,not('shadow'))));
}
function localSky(c){
 const set=(k,v)=>c.set(k,v);
 // Topocentric solar elevation, including the finite site offset.
 const site=x=>div(mul(x,Q),mul('sunKm',10000));
 set('sunA',sub(add(fx('meridianc','dirX'),fx('meridians','dirY')),site('equator')));
 set('sunE',sub(fx('meridianc','dirY'),fx('meridians','dirX')));
 set('sunZ',sub('dirZ',site('polar')));
 set('sunN',sub(fx('geodeticc','sunZ'),fx('geodetics','sunA')));
 set('sunU',add(fx('geodeticc','sunA'),fx('geodetics','sunZ')));
 root(c,'sunH',add(square('sunE'),square('sunN')));
 atan2(c,'sunEl','sunU','sunH');
 set('solarElevation',div(mul('sunEl',180000),PI));set('satElevation','elevation');
 set('candidate',and(not('shadow'),not(gt(0,'Usite')),not(gt(mul('sunEl',30),neg(PI)))));
}
export function solarGeometry(c){
 sun(c);classify(c);localSky(c);
}
function sample(c,mode){
 solarGeometry(c);
 const set=(k,v)=>c.set(k,v);
 set('count',add('count',1));
 set('base_valid',and('valid',gt(300000,'count')));
 set('eventMs','cursor');
 set('changed',and(gt('count',1),not(eq('previousLight','shadow'))));
 set('resolved',and('changed',not(gt(sub('cursor','lastSame'),125))));
 set('emitLight',and('base_valid',add(eq('count',1),'resolved')));
 set('eclipseRows',add('eclipseRows','emitLight'));
 set('previousLight',sel('emitLight','shadow','previousLight'));
 // Refine the earliest change from the known left state. After emitting
 // a contact revisit the original grid endpoint to catch a second edge.
 set('settled',add(not('changed'),'resolved'));
 set('advanceGrid',and('settled',eq('cursor','goal')));
 set('moreLight',and('base_valid',not(and('advanceGrid',eq('cursor','span')))));
 // Clamp the coarse step using distance to the nearer cone surface.
 // At negative axial distance, crossing the terminator is required first.
 // A 12 km/s budget is 120 dm/ms. Use a 1 s floor near a contact.
 const abs=x=>sel(gt(x,0),x,neg(x));
 const gap=min(abs(sub('offAxis','penDm')),abs(sub('offAxis','umbDm')));
 set('coneGap',sel(gt('behindSun',0),gap,neg('behindSun')));
 // 1000 + floor((gap - min(gap,120000))/120) implements the floor.
 set('safeStep',min('stride',add(1000,div(sub('coneGap',min(120000,'coneGap')),120))));
 set('goal',sel('advanceGrid',min('span',add('goal','safeStep')),'goal'));
 set('lastSame',sel('settled','cursor','lastSame'));
 set('upperTime',sel('changed','cursor','upperTime'));
 const next=sel(gt(sub('upperTime','lastSame'),125),div(add('lastSame','upperTime'),2),'upperTime');
 set('cursor',sel(add('advanceGrid',and('resolved',not('advanceGrid'))),'goal',next));
 while(c.regs.length>c.frame){c.regs.pop();c.emit('pop');}
 c.expr(mul(3,'moreLight'));c.read('emitLight');
 const row=new Compiler();row.regs=c.regs.slice();row.depth=c.frame+1;
 for(const x of ['eclipseRows','eventMs','shadow','lightPermille','solarElevation','satElevation',
  'candidate','solarX','solarY','solarZ'])row.output(x,x==='solarZ');
 c.ops.record=row.ops;
 const out=new Compiler();out.regs=c.regs.slice();out.depth=c.frame;
 out.output(0);out.output(not('base_valid'));
 for(const x of [mode,'eclipseRows','shadow','count','span'])out.output(mul('base_valid',x),x==='span');
 c.ops.finish=out.ops;
}
const persistent=['span','stride','cursor','count',...keys];
export const eclipse={...station,fields:[...station.fields,...persistent],
 read,convert,begin(c,mode){restoreFrame(c,mode,persistent);c.sample=sample;}};
