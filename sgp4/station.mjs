// Assembly only. The observation is read and processed on the Piet stack.
import {add,sub,mul,div,mod,neg,sel,not,gt} from '../tracking/compiler.mjs';
import {Q,PI,TAU,fx,sincos,atan2} from '../tracking/math.mjs';
import {epochAngles} from './deep-time.mjs';

const eq=(x,y)=>not(sub(x,y));
const inside=(x,lo,hi)=>mul(not(gt(lo,x)),not(gt(x,hi)));
const fields=[['siteLatitude',-90000000,90000000],['siteLongitude',-180000000,180000000],
 ['siteHeight',-500,10000],['siteCarrier',0,10000000]];
const day=86400000;
function read(c,character){
 // Either YYYY-MM-DDTHH:MM:SSZ or YYYY-MM-DDTHH:MM:SS.sssZ.
 for(let j=0;j<20;j++)character(c,'utc'+j,false);
 c.set('fraction',eq('utc19',46));
 // Reuse the renderer's conditional pop/in(char) detour. Without a
 // decimal point these four placeholders remain the literal 000Z.
 for(let j=20;j<=23;j++){
  c.label='utc'+j;c.constant(0);c.constant(j===23?90:48);
  c.read('fraction');c.emit('skip_cr');
  c.emit('duplicate');c.emit('not');c.emit('guard_input');
  c.roll(2,1);c.emit('pop');c.regs.push('utc'+j);
 }
 character(c,'utcEnd',true);
 for(const [name] of fields)c.input('raw_'+name);
}
function convert(c){
 const set=(n,x)=>c.set(n,x),check=x=>set('valid',mul('valid',x));
 for(const [name,lo,hi] of fields){
  const raw='raw_'+name,ok=inside(raw,lo,hi);
  check(ok);set(name,mul(ok,raw));
 }
 for(const [j,code] of [[4,45],[7,45],[10,84],[13,58],[16,58],[23,90]])
  check(eq('utc'+j,code));
 check(add('fraction',eq('utc19',90)));check(eq('utcEnd',10));
 function number(name,start,n,lo,hi){
  let x=0;
  for(let j=start;j<start+n;j++){
   const ch='utc'+j;check(inside(ch,48,57));x=add(mul(x,10),sub(ch,48));
  }
  set(name,x);check(inside(name,lo,hi));
 }
 // TLE year pivot plus two days on each side. 2000 is the sole century.
 number('Y',0,4,1956,2057);number('M',5,2,1,12);number('D',8,2,1,31);
 number('hours',11,2,0,23);number('minutes',14,2,0,59);
 number('ss',17,2,0,59);number('ms',20,3,0,999);
 const months=[31,28,31,30,31,30,31,31,30,31,30,31];
 set('leap',eq(mod('Y',4),0));set('ordinal','D');
 months.forEach((length,j)=>{
  const days=j===1?add(length,'leap'):length;
  check(not(mul(eq('M',j+1),gt('D',days))));
  set('ordinal',add('ordinal',mul(gt('M',j+1),days)));
 });
 set('obsDay',add(mul(sub('Y',2000),365),div(sub('Y',1),4),'ordinal',-500));
 set('obsMs',add(mul('hours',3600000),mul('minutes',60000),mul('ss',1000),'ms'));
 // Reject distant dates before storing an elapsed value in a roll register.
 const dt=add(mul(sub('obsDay','days'),day),sub('obsMs','millis'));
 check(inside(dt,-2*day,2*day));
 set('seconds',mul('valid',dt)); // 1000 ticks/s in this build only
 set('obsDay',mul('valid','obsDay'));set('obsMs',mul('valid','obsMs'));
 epochAngles(c,'obsDay','obsMs');set('obsGST','gsto');
}

function output(c,mode,root){
 const set=(n,x)=>c.set(n,x);
 const angle=x=>div(mul(x,PI),180000000);
 // Rotate TEME into the observer's meridian in one step. UT1 = UTC.
 const [s,h]=sincos(c,'meridian',add('obsGST',angle('siteLongitude')));
 const [sl,cl]=sincos(c,'geodetic',angle('siteLatitude'));
 // WGS-84 prime vertical radius, decimetres.
 root(c,'denSite',mul(Q,sub(Q,fx(669438,fx(sl,sl)))));
 set('prime',div(mul(63781370,Q),'denSite'));
 set('equator',fx(add('prime',mul('siteHeight',10)),cl));
 set('polar',fx(add(fx('prime',99330562),mul('siteHeight',10)),sl));
 const along=(x,y)=>div(add(mul(h,x),mul(s,y)),Q);
 const east=(x,y)=>div(sub(mul(h,y),mul(s,x)),Q);
 set('radial',sub(along(mul('posx',10),mul('posy',10)),'equator'));
 set('Esite',east(mul('posx',10),mul('posy',10)));
 set('Zsite',sub(mul('posz',10),'polar'));
 set('Nsite',sub(fx('Zsite',cl),fx('radial',sl)));
 set('Usite',add(fx('radial',cl),fx('Zsite',sl)));
 const square=x=>mul(x,x);
 root(c,'horizontal',add(square('Esite'),square('Nsite')));
 root(c,'rho',add(square('radial'),square('Esite'),square('Zsite')));
 set('valid',mul('valid',gt('rho',0)));
 // Scale both CORDIC coordinates equally to protect int-sized rolls.
 set('shrink',sel(gt('rho',120000000),10,1));
 const coord=x=>div(x,'shrink');
 atan2(c,'az',coord('Esite'),coord('Nsite'));
 atan2(c,'el',coord('Usite'),coord('horizontal'));
 set('azimuth',sel(gt('horizontal',10),div(mul(mod(add('az',TAU),TAU),180000),PI),-1));
 set('elevation',div(mul('el',180000),PI));
 // The rotating site's inertial velocity points east. Project the
 // relative velocity on the line of sight, positive for increasing range.
 set('spin',div(mul(7292115,'equator'),1000000000));
 set('rangeRate',div(add(mul('radial',along('velx','vely')),
  mul('Esite',sub(east('velx','vely'),'spin')),mul('Zsite','velz')),add('rho',not('rho'))));
 set('shift',neg(div(mul('rangeRate','siteCarrier'),299792458)));
 if(c.sample)return c.sample(c,mode);
 const values=[mode,'seconds','posx','posy','posz','velx','vely','velz',
  'azimuth','elevation',div(add('rho',5),10),'rangeRate','shift',not(gt(0,'Usite'))];
 c.output(not('valid'));values.forEach((v,j)=>c.output(mul('valid',v),j===values.length-1));
}
export const station={ticks:1000,fields:[...fields.map(x=>x[0]),'obsGST'],read,convert,output};
