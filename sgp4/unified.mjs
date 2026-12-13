// One input stack. The emitted pointer chooses one of two independent
// continuations. The caller supplies neither a method nor a recovered rate.
import {Compiler,add,mul,div,gt,not,sel} from '../tracking/compiler.mjs';
import {selectNear} from './selector.mjs';
import {nearState} from './program.mjs';
import {deepState} from './deep.mjs';

const radians=x=>div(add(mul(x,314159265359n),900000000),1800000000);
const inside=(v,lo,hi)=>mul(not(gt(lo,v)),not(gt(v,hi)));
const fields=[['days',-36525,36525],['millis',0,86399999],['motion',68754936,1700000000],
 ['ecc',0,8000000],['incl',0,1718873],['node',0,3600000],['argp',0,3600000],
 ['mean',0,3600000],['seconds',-172800,172800],['bstar',-1000000000,1000000000]];

export function program(parse=null,observation=null){
 const c=new Compiler();
 c.set('valid',1);
 const ticks=observation?.ticks??1;
 if(parse)parse(c,fields.map(([name])=>name),observation);
 for(const [key,lo,hi] of fields){
  if(!parse)c.input(key);
  const unit=key==='seconds'?ticks:1;
  c.set('ok',inside(key,lo*unit,hi*unit));
  c.set('valid',mul('valid','ok'));c.set(key,sel('ok',key,lo));
 }
 const shared=c.regs.slice();
 selectNear(c);
 // Discard the scratch registers under the pointer flag.
 const scratch=c.regs.length-shared.length;
 c.roll(scratch+1,1);
 for(let k=0;k<scratch;k++)c.emit('pop');
 function branch(){
  const b=new Compiler();b.regs=shared.slice();b.depth=shared.length;
  b.ticks=ticks;b.observe=observation?.output;
  return b;
 }
 const n=branch(),d=branch();
 observation?.begin?.(n,1);observation?.begin?.(d,2);
 for(const [key,lo,hi] of [['ecc',0,2500000],['incl',0,1700000],['seconds',-86400*ticks,86400*ticks]])
  n.set('valid',mul('valid',inside(key,lo,hi)));
 for(const [key] of fields)n.set(key,sel('valid',key,key==='motion'?1000000000:0));
 d.set('valid',mul('valid',inside('bstar',-20000000,20000000)));
 d.set('bstar',mul('valid','bstar'));
 d.set('kozai',div(add(mul('motion',4363323130),5000000000n),10000000000n));
 d.set('ecc',mul('ecc',10));d.set('inc',radians('incl'));
 d.set('arg',radians('argp'));d.set('node',radians('node'));d.set('mean',radians('mean'));
 return {selector:c.ops,near:nearState(n,true,true,1),deep:deepState(d,2)};
}
