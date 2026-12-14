// Fixed-column TLE reader. All characters, checksums and scaled fields
// are consumed or computed on the Piet stack in the executable image.
import {add,sub,mul,div,mod,gt,not,sel} from '../tracking/compiler.mjs';
const eq=(a,b)=>not(sub(a,b));
const range=(a,l,h)=>mul(gt(a,l-1),gt(h+1,a));
const digit=x=>range(x,48,57),blank=x=>eq(x,32),minus=x=>eq(x,45);
const letter=x=>range(x,65,90);
const all=(...xs)=>xs.reduce(mul);
const sign=x=>add(eq(x,43),minus(x));
const value=x=>mul(digit(x),sub(x,48));

function character(c,name,end){
 c.label=name;
 // npiet leaves the stack unchanged on EOF. Zero cannot be a TLE byte.
 c.constant(0);c.emit('in_char');
 if(end){
  c.emit('duplicate');c.constant(13);c.emit('subtract');c.emit('not');
  c.emit('skip_cr');
 }
 c.emit('duplicate');c.emit('not');c.emit('guard_input');
 c.roll(2,1);c.emit('pop');c.regs.push(name);
 return name;
}

export function parseTle(c,fields,observation){
 const set=(n,e)=>c.set(n,e),check=x=>set('valid',mul('valid',x));
 for(const key of [...fields,...(observation?.fields??[])])set(key,0);
 const keep=c.regs.length;
 const [a,b]=[1,2].map(line=>Array.from({length:70},(_,i)=>character(c,'line'+line+'_'+(i+1),i===69)));
 if(observation)observation.read(c,character);
 else {c.input('elapsed');set('seconds','elapsed');}
 for(const [j,row] of [a,b].entries()){
  check(eq(row[0],49+j));check(eq(row[69],10));
  set('sum',0);
  for(const x of row.slice(0,68))set('sum',add('sum',value(x),minus(x)));
  check(eq(row[68],add(48,mod('sum',10))));
 }
 // Zero-based column indices. Spaces count as leading zeros only where
 // padding is allowed. A space between two digits is always invalid.
 function number(xs,padded=0){
  let n=0;
  xs.forEach((x,i)=>{
   const pad=i<padded?mul(blank(x),i?blank(xs[i-1]):1):0;
   check(add(digit(x),pad));
   n=add(mul(n,10),value(x));
  });
  return n;
 }
 const spaces=xs=>all(...xs.map(blank));
 for(const i of [1,8,17,32,43,52,61,63])check(blank(a[i]));
 for(const i of [1,7,16,25,33,42,51])check(blank(b[i]));
 for(let i=2;i<=6;i++)check(eq(a[i],b[i]));
 const alpha=all(letter(a[2]),not(eq(a[2],73)),not(eq(a[2],79)));
 check(add(alpha,digit(a[2]),blank(a[2])));
 for(let i=3;i<=6;i++)check(add(digit(a[i]),i===6?0:mul(blank(a[i]),blank(a[i-1]))));
 check(add(eq(a[7],85),eq(a[7],67),eq(a[7],83)));
 // International designator may be wholly absent.
 const piece=a.slice(14,17);
 check(add(spaces(a.slice(9,17)),all(...a.slice(9,14).map(digit),
  ...piece.map(x=>add(letter(x),blank(x),digit(x))),not(spaces(piece)))));
 check(eq(a[23],46));check(add(blank(a[33]),sign(a[33])));check(eq(a[34],46));
 number(a.slice(35,43));
 for(const start of [44,53]){
  const xs=a.slice(start,start+8);
  check(add(spaces(xs),all(add(blank(xs[0]),sign(xs[0])),...xs.slice(1,6).map(digit),sign(xs[6]),digit(xs[7]))));
 }
 check(add(blank(a[62]),eq(a[62],48)));
 number(a.slice(64,68),3);number(b.slice(63,68),4);

 set('yy',number(a.slice(18,20)));
 set('year',add('yy',sel(gt('yy',56),1900,2000)));
 set('doy',number(a.slice(20,23),2));
 // The only century in 1957..2056 is 2000, a leap year.
 check(not(gt('doy',add(365,eq(mod('year',4),0)))));
 set('days',add(mul(sub('year',2000),365),div(sub('year',1),4),'doy',-500));
 set('millis',div(add(mul(number(a.slice(24,32)),864),500),1000));

 // B* = signed implied-decimal mantissa times 10^exponent. Fold in
 // the unified 1e9 scale and round once for negative exponents.
 let mantissa=0;
 for(const x of a.slice(54,59))mantissa=add(mul(mantissa,10),value(x));
 set('mag',mul(mantissa,10000));set('power',1);
 for(let k=0;k<9;k++)set('power',mul('power',sel(gt(value(a[60]),k),10,1)));
 const scaled=sel(minus(a[59]),div(add('mag',div('power',2)),'power'),mul('mag','power'));
 // Test the wide result before any roll can truncate it to an int.
 check(not(gt(scaled,1000000000)));
 set('bstar',mul('valid',mul(scaled,sub(1,mul(2,minus(a[53]))))));

 for(const [key,start] of [['incl',8],['node',17],['argp',34],['mean',43],['motion',52]]){
  const whole=key==='motion'?2:3,point=start+whole,places=whole===2?8:4;
  check(eq(b[point],46));
  const integer=number(b.slice(start,point),whole-1);
  const fixed=add(mul(integer,10**places),number(b.slice(point+1,point+1+places)));
  if(key==='motion')check(not(gt(integer,17)));
  set(key,mul('valid',fixed));
 }
 set('ecc',number(b.slice(26,33)));
 if(observation)observation.convert(c);
 while(c.regs.length>keep){c.regs.pop();c.emit('pop');}
}
