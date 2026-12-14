import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Compiler} from '../tracking/compiler.mjs';
import {render,png} from '../tracking/render.mjs';
import {program} from './unified.mjs';
import {parseTle} from './tle.mjs';
import {moonlight} from './moonlight.mjs';
const {selector,near,deep}=program(parseTle,moonlight),error=new Compiler();
for(let i=0;i<7;i++)error.output(i===1?1:0,i===6);
const loop=branch=>branch.concat({op:'pointer',label:'print if 1'},branch.record,{op:'pointer',label:'repeat if 3'},branch.finish);
const ops=selector.concat({op:'pointer',label:'near if 1, deep if 0'},loop(near),loop(deep));
const picture=render(selector,error.ops,{near,deep}),bytes=png(picture);
if(picture.map.length!==ops.length||picture.map.some((p,i)=>p.index!==i||p.op!==ops[i].op||p.label!==ops[i].label))
 throw Error('Instruction map differs from moonlight program');
writeFileSync('sgp4/moonlight.png',bytes);
writeFileSync('sgp4/moonlight-program.pietasm',ops.map((o,i)=>`${i}\t${o.op}${o.op==='push'?' '+o.value:''}\t# ${o.label}`).join('\n')+'\n');
writeFileSync('sgp4/moonlight-instruction-map.json',JSON.stringify({columns:['x','y','op','label'],instructions:picture.map.map(({x,y,op,label})=>[x,y,op,label])})+'\n');
writeFileSync('sgp4/moonlight-registers.json',JSON.stringify({near:near.registers,deep:deep.registers})+'\n');
const metadata={width:picture.width,height:picture.height,core_instructions:ops.length,input_error_branches:picture.branches,
  pointer_index:selector.length,near_start:selector.length+1,deep_start:selector.length+1+loop(near).length,
  rows:picture.rows+4,near_exit:near.finish.length,deep_exit:deep.finish.length,png_sha256:createHash('sha256').update(bytes).digest('hex'),pixel_sha256:createHash('sha256').update(picture.pixels).digest('hex')};
writeFileSync('sgp4/moonlight-build.json',JSON.stringify(metadata,null,2)+'\n');console.log(metadata);
