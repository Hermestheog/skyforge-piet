// Reference only. No production imports or host runtime corrections.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync('vendor/sgp4-reference/'+p),sha=x=>createHash('sha256').update(x).digest('hex');
for(const [p,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(p)),m.sha256);
const {SGP4,ElsetRec}=runInNewContext(read('sgp4.js')+'\n({SGP4,TLE,ElsetRec})');
const engine=new SGP4();
// Diagnostic only. Replay the straight-line selector to its pointer.
// Acceptance tests separately execute the actual PNG in npiet.
const meta=JSON.parse(readFileSync('sgp4/unified-build.json'));
assert.equal(sha(readFileSync('sgp4/unified.png')),meta.png_sha256);
const source=readFileSync('sgp4/unified-program.pietasm','utf8');
const ops=source.split('\n',meta.pointer_index+1).map(line=>{
 const [op,arg]=line.split('\t')[1].split(' ');
 return {op,value:arg?BigInt(arg):0n};
});
assert.equal(ops.pop().op,'pointer');
function checked(x,bits){
 if(BigInt.asIntN(bits,x)!==x)throw Error('Overflow at '+bits+' bits: '+x);
 return x;
}
function replay(input){
 const stack=[],pop=()=>stack.pop();
 let cursor=0;
 for(const {op,value} of ops){
  switch(op){
   case 'push':stack.push(value);break;
   case 'in_number':stack.push(BigInt(input[cursor++]));break;
   case 'duplicate':stack.push(stack.at(-1));break;
   case 'guard_input':assert.equal(pop(),0n);break;
   case 'pop':pop();break;
   case 'roll':{
    const k=pop(),n=Number(pop());
    assert.ok(n>0&&n<=stack.length);
    if(k===1n)stack.splice(stack.length-n,0,checked(pop(),32));
    else {assert.equal(k,-1n);stack.push(checked(stack.splice(stack.length-n,1)[0],32));}
    break;
   }
   case 'not':stack.push(BigInt(!pop()));break;
   default:{
    const b=pop(),a=pop();
    let result;
    switch(op){
     case 'add':result=a+b;break;
     case 'subtract':result=a-b;break;
     case 'multiply':result=a*b;break;
     case 'divide':result=a/b;break;
     case 'mod':result=a%b;break;
     case 'greater':result=BigInt(a>b);break;
     default:throw Error('Unexpected selector instruction '+op);
    }
    stack.push(checked(result,64));
   }
  }
 }
 assert.equal(cursor,input.length);
 const flag=pop();assert.ok(flag===0n||flag===1n);
 return flag===1n?'n':'d';
}
function method(n,e,i){
 const r=new ElsetRec();
 Object.assign(r,{jdsatepoch:2451544.5,jdsatepochF:0.5,no_kozai:n/1e8*2*Math.PI/1440,
  ecco:e/1e7,inclo:i*Math.PI/1800000,nodeo:210000*Math.PI/1800000,
  argpo:790000*Math.PI/1800000,mo:2400000*Math.PI/1800000,bstar:0.0001});
 engine.sgp4init('a',r);return r.method;
}
const mismatches=[];
let trials=0;
for(let j=0;j<2000;j++)for(const e of [0,1234567,2500000]){
 const i=(j*15731+798)%1700000;
 let lo=630000000,hi=650000000;
 while(hi-lo>1){
  const mid=Math.floor((lo+hi)/2);
  if(method(mid,e,i)==='d')lo=mid;else hi=mid;
 }
 for(const n of [lo,hi]){
  const input=[0,43200000,n,e,i,210000,790000,2400000,86400,100000];
  const expected=method(n,e,i),actual=replay(input);trials++;
  assert.equal(expected,n===lo?'d':'n');
  if(actual!==expected)mismatches.push({input,expected,actual});
 }
}
const report={png_sha256:meta.png_sha256,assembly_sha256:sha(source),trials,mismatches};
writeFileSync('sgp4/selector-audit-results.json',JSON.stringify(report,null,2)+'\n');
assert.equal(mismatches.length,0);console.log('PASS selector replay',report);
