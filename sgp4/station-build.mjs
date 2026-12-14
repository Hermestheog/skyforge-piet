import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Compiler} from '../tracking/compiler.mjs';
import {render,png} from '../tracking/render.mjs';
import {program} from './unified.mjs';
import {parseTle} from './tle.mjs';
import {station} from './station.mjs';
const {selector,near,deep}=program(parseTle,station),error=new Compiler();
for(let i=0;i<15;i++)error.output(i===0?1:0,i===14);
const ops=selector.concat({op:'pointer',label:'near if 1, deep if 0'},near,deep);
const picture=render(selector,error.ops,{near,deep}),bytes=png(picture);
writeFileSync('sgp4/station.png',bytes);
writeFileSync('sgp4/station-program.pietasm',ops.map((o,i)=>`${i}\t${o.op}${o.op==='push'?' '+o.value:''}\t# ${o.label}`).join('\n')+'\n');
writeFileSync('sgp4/station-instruction-map.json',JSON.stringify({columns:['x','y','op','label'],instructions:picture.map.map(({x,y,op,label})=>[x,y,op,label])})+'\n');
writeFileSync('sgp4/station-registers.json',JSON.stringify({near:near.registers,deep:deep.registers})+'\n');
const metadata={width:picture.width,height:picture.height,core_instructions:ops.length,input_error_branches:picture.branches,
  pointer_index:selector.length,near_start:selector.length+1,deep_start:selector.length+1+near.length,
  rows:picture.rows,png_sha256:createHash('sha256').update(bytes).digest('hex'),pixel_sha256:createHash('sha256').update(picture.pixels).digest('hex')};
writeFileSync('sgp4/station-build.json',JSON.stringify(metadata,null,2)+'\n');console.log(metadata);
