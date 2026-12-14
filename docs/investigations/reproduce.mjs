// Read-only by default. Node 22+ and the pinned files in this repository suffice.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {spawnSync} from 'node:child_process';

const dir=new URL('./',import.meta.url),root=new URL('../../',dir);
const read=path=>readFileSync(new URL(path,root));
const vend=name=>read('vendor/sgp4-reference/'+name);
const meta=JSON.parse(vend('provenance.json'));
const hash=data=>createHash('sha256').update(data).digest('hex');
assert.equal(meta.commit,'552cb1489a52c3023ae70cb6c7e239e84c5950fe');
for(const [file,info] of Object.entries(meta.files))assert.equal(hash(vend(file)),info.sha256,file);
const source=vend('SGP4-VER.TLE').toString('latin1').split('\r\n');
const line=n=>source[n-1].slice(0,69);
const pair=n=>[line(n),line(n+1)];
const args=process.argv.slice(2);
const mode=args[0]??'all';
assert.ok(['all','checksums','catalog-id'].includes(mode));
function checkFile(path,bytes){
 const file=new URL(path,dir);
 if(args.includes('--record')&&!existsSync(file))writeFileSync(file,bytes,{flag:'wx'});
 const saved=readFileSync(file);
 if(path.endsWith('/report.json')){
  // V8/libm versions may differ in the last bits of propagated states.
  const stable=buf=>JSON.parse(buf.toString(),(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Number(v.toFixed(7)):v);
  assert.deepEqual(stable(saved),stable(bytes),path);
 }else assert.deepEqual(saved,bytes,path);
}
function record(path,obj){
 checkFile(path,Buffer.from(JSON.stringify(obj,null,2)+'\n'));
}
function originals(path,indices){
 const bytes=Buffer.from(indices.map(n=>source[n-1]+'\r\n').join(''),'latin1');
 checkFile(path,bytes);
 return hash(bytes);
}
function measure(s){
 assert.match(s,/^[ -~]{68}[0-9]$/);
 const digits=[...s.slice(0,68)].map(ch=>ch==='-'?1:/[0-9]/.test(ch)?Number(ch):0);
 const minus=s.slice(0,68).split('-').length-1;
 const total=digits.reduce((a,b)=>a+b,0);
 return {id:s.slice(2,7),line:Number(s[0]),digitSum:total-minus,minus,total,
  expected:total%10,actual:Number(s[68]),valid:total%10===Number(s[68]),contributions:digits};
}
const correct=s=>s.slice(0,68)+measure(s).expected;
const png=read('sgp4/tle.png');
assert.equal(hash(png),'3f6c45ae480b0a79a9fa39c8302483f96962d12b263ba6bfbd67c86bd5416ac1');
function piet(path,tests){
 if(!args.includes('--npiet'))return;
 const outputs=tests.map(([name,lines,seconds,success])=>{
  const input=[...lines,seconds,''].join('\n');
  const p=spawnSync('npiet',['-q','-w','-uu','-cs','1','sgp4/tle.png'],{cwd:root,input,encoding:'utf8',timeout:60000});
  assert.ifError(p.error);assert.equal(p.status,0);assert.equal(p.stderr,'');
  if(success)assert.match(p.stdout,/^0 [12]( -?\d+){6}\n$/);
  else assert.equal(p.stdout,'1 0 0 0 0 0 0 0\n');
  return {name,input,stdout:p.stdout};
 });
 record(path+'/npiet.json',{pngSHA256:hash(png),outputs});
}
if(mode!=='catalog-id'){
 const rawSHA256=originals('checksums/original.tle',[100,101,103,104,106,107]);
 const scan=[];
 source.forEach((s,i)=>{if(/^[12] /.test(s))scan.push({row:i+1,...measure(line(i+1))});});
 const failures=scan.filter(x=>!x.valid).map(x=>x.row);
 assert.deepEqual(failures,[100,101,103,106,107]);
 const examples=[100,103,106].map(n=>{
  const original=pair(n),corrected=original.map(correct);
  const matches=scan.filter(x=>x.row<n&&x.line===1&&line(x.row).slice(7,68)===original[0].slice(7,68));
  assert.equal(matches.length,1);
  const similar=pair(matches[0].row);
  return {original,corrected,comparisonRow:matches[0].row,similar,retainedLastDigit:original.map((s,i)=>s[68]===similar[i][68])};
 });
 const prior=JSON.parse(read('sgp4/tle-test-results.json'));
 const repaired=prior.cases.filter(c=>c.name.includes('checksum repaired'));
 assert.equal(repaired.length,73);
 for(const c of repaired){
  assert.deepEqual(c.input.split(/\r?\n/).slice(0,2),examples[2].corrected);
  assert.deepEqual(c.actual,c.previous);
 }
 const maxima=[0,3].map(k=>Math.max(...repaired.map(c=>Math.hypot(...c.actual.slice(k,k+3).map((v,j)=>v-c.published[k+j])))));
 record('checksums/report.json',{rawSHA256,lines:scan.length,failures,examples,priorRepairedStates:repaired.length,
  maximumPublishedNormsMetresAndMillimetresPerSecond:maxima,scan});
 console.log('Checksum rows',scan.length,'mismatches',failures,'prior maxima',maxima);
 console.table(scan.filter(x=>x.row>=100&&x.row<=107).map(({contributions,...row})=>row));
 piet('checksums',[...examples.map(x=>[x.original[0].slice(2,7),x.original,0,false]),
  ['33335 checksum-only control',examples[2].corrected,0,true]]);
}
if(mode!=='checksums'){
 const rawSHA256=originals('catalog-id/original.tle',[10,11,13,14]);
 const [a,b]=pair(10),[c,d]=pair(13);
 const changed=correct(b.slice(0,2)+'06252'+b.slice(7));
 const js=vend('sgp4.js').toString();
 const load=src=>runInNewContext(src+'\nTLE');
 const TLE=load(js);
 const tests=[['6251 control',[a,b],7200,true],['8195 control',[c,d],86400,true],
  ['mixed original lines',[a,d],0,false],['reversed mix',[c,b],0,false],
  ['ID and checksum only',[a,changed],0,false]];
 const results=tests.map(([name,lines,seconds,match])=>{
  const sums=lines.map(measure);assert.ok(sums.every(x=>x.valid));
  assert.equal(sums[0].id===sums[1].id,match);
  const tle=new TLE(...lines),errors=tle.getParseErrors();
  assert.equal(errors,null);
  const rv=tle.getRV(seconds/60);
  return {name,lines,seconds,match,checks:sums.map(({contributions,...x})=>x),
   errors,reportedID:tle.getObjectID(),sgp4Error:tle.getSgp4Error(),kmAndKmPerSecond:rv};
 });
 // Isolate a possible second failure. This variant never touches disk.
 const variant=js.replace('var o2 = line1.substring','var o2 = line2.substring');
 assert.notEqual(variant,js);
 let diagnostic;
 try{new (load(variant))(a,changed);}catch(e){diagnostic={name:e.name,message:e.message};}
 assert.equal(diagnostic?.name,'ReferenceError');
 record('catalog-id/report.json',{rawSHA256,results,oneLineVariantOnly:diagnostic});
 console.table(results.map(({name,match,errors,reportedID,sgp4Error})=>({name,match,errors,reportedID,sgp4Error})));
 console.log('In-memory one-line variant only',diagnostic);
 piet('catalog-id',tests);
}
