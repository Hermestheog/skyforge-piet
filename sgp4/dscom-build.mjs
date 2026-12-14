import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Compiler,mul,gt,not,sel} from '../tracking/compiler.mjs';
import {render,png} from '../tracking/render.mjs';
import {commonCoefficients} from './dscom.mjs';
const c=new Compiler();c.set('valid',1);
for(const [name,lo,hi] of [['days',-36525,36525],['millis',0,86399999],['ecc',0,99000000],['arg',0,628318530],['inc',0,314159265],['node',0,628318530],['motion',1000000,280000000]]){
  c.input(name);c.set('ok',mul(not(gt(lo,name)),not(gt(name,hi))));
  c.set('valid',mul('valid','ok'));c.set(name,sel('ok',name,name==='motion'?1000000:0));
}
const names=commonCoefficients(c);
c.output(not('valid'));names.forEach((name,i)=>c.output(mul('valid',name),i===names.length-1));
const error=new Compiler();[1,...Array(64).fill(0)].forEach((v,i)=>error.output(v,i===64));
const picture=render(c.ops,error.ops),bytes=png(picture);
writeFileSync('sgp4/dscom.png',bytes);
writeFileSync('sgp4/dscom.pietasm',c.ops.map((o,i)=>`${i}\t${o.op}${o.op==='push'?' '+o.value:''}\t# ${o.label}`).join('\n')+'\n');
writeFileSync('sgp4/dscom-instruction-map.json',JSON.stringify(picture.map)+'\n');
const metadata={width:picture.width,height:picture.height,core_instructions:c.ops.length,input_error_branches:picture.branches,
  png_sha256:createHash('sha256').update(bytes).digest('hex'),pixel_sha256:createHash('sha256').update(picture.pixels).digest('hex')};
writeFileSync('sgp4/dscom-build.json',JSON.stringify(metadata,null,2)+'\n');console.log(metadata);
