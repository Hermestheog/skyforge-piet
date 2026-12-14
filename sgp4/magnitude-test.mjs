// Independent photometry and dense window comparison for the executable PNG.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {sha,wrap} from './station-reference.mjs';
import {reference} from './magnitude-reference.mjs';

const file='sgp4/magnitude.png',hash=sha(readFileSync(file));
const limits={edge_ms:1000,near_peak_ms:2000,deep_peak_ms:15000,peak_deg:0.02,
 az_deg:0.05,range_m:105,shift_hz:20,sun_deg:0.002,mag:0.003,phase_deg:0.01,loss_mag:0.002,brightest_mag:0.003};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const example=name=>load('examples/magnitude-'+name+'.txt');
const previous=JSON.parse(load('sgp4/optical-test-results.json')).results;
const packet=(name,m=3000,k=200,limit=6000)=>{
 const input=previous.find(x=>x.name===name).input.replaceAll('\r','');
 return input+[m,k,limit,''].join('\n');
};
const cases=[
 ['near',example('near')],['deep',example('deep').replaceAll('\n','\r\n')],['split',example('split')],
 ['calibration shift',packet('near',3500,200,4500)],
 ['too faint',packet('near',3000,200,3500)],['vacuum',packet('near',3000,0,4000)],
 ['negative magnitude',packet('near',-4000,200,-2500)],['extinction limited',packet('near',3000,1000,6000)],
 ['shadow cutoff',packet('near')],['narrow',packet('near',3000,200,3600)],
 ['bright limit',packet('clipped',-10000,0,-10000)],['both clipped',packet('clipped',20000,1000,30000)],
 ['twilight cutoff',packet('deep',3000,200,12000)],['nonresonant',packet('nonresonant',0,100,20000)],
 ['horizon',packet('altitude only',3000,200,30000)],
 ...['daylight only','shadow only','penumbra only','too low'].map(name=>[name,packet(name,-10000,0,30000)])
];
const invalid=[
 ['empty',''],['checksum',example('near').replace('3985\n','3986\n')],
 ...[0,1,2].map(i=>['EOF '+i,example('near').split('\n').slice(0,12+i).join('\n')+'\n']),
 ...[[-10001,0,0],[20001,0,0],[0,-1,0],[0,1001,0],[0,0,-10001],[0,0,30001],
  ['bad',0,0],[0,'bad',0],[0,0,'bad']].map(args=>['bounds '+args.join('/'),packet('near',...args)])
];
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:1500000});
 assert.ifError(p.error);assert.equal(p.status,0);assert.equal(p.stderr,'');
 return p.stdout.trimEnd().split(/\r?\n/).map(line=>{
  const tokens=line.trim().split(/\s+/);
  assert.ok(tokens.every(x=>/^-?\d+$/.test(x)&&Number.isSafeInteger(+x)));
  return tokens.map(Number);
 });
}
function verify(c){
 const footer=c.actual.at(-1),rows=c.actual.slice(0,-1);
 assert.equal(footer.length,7);
 if(c.invalid){
  return assert.deepEqual(c.actual,[[0,1,0,0,0,0,0]]);
 }
 const [zero,status,method,n,scans,short,total]=footer;
 const ref=reference(c.input);c.reference=ref;
 assert.equal(zero,0);assert.equal(status,ref.passes.length?0:2);
 assert.equal(method,ref.method);assert.equal(n,ref.passes.length);assert.equal(n,rows.length);
 assert.ok(scans>=2&&short>=0&&short<scans&&scans<=total);
 if(c.name==='near'){
  assert.deepEqual(rows[0].slice(14,16),[8,8]);
  assert.ok(rows[0][3]>previous.find(x=>x.name==='near').actual[0][3]+30000);
 }
 if(['near','deep','split'].includes(c.name)){
  assert.equal(c.actual.map(row=>row.join(' ')).join('\n')+'\n',load('examples/magnitude-'+c.name+'.expected.txt'));
 }
 if(c.name==='calibration shift'){
  const shifted=results.find(r=>r.name==='near').actual.map(r=>r.map((x,j)=>j>=16&&j<=18?x+500:x));
  assert.deepEqual(c.actual,shifted);
 }
 if(c.name==='too faint'||c.name==='bright limit'||c.name.endsWith(' only')||c.name==='too low')assert.equal(n,0);
 if(c.name==='split')assert.equal(n,2);
 if(c.name==='vacuum')assert.equal(rows[0][20],0);
 if(c.name==='negative magnitude')assert.ok(rows[0][17]<0);
 if(c.name==='shadow cutoff')assert.equal(rows[0][15],4);
 if(c.name==='twilight cutoff')assert.equal(rows[0][15],2);
 if(c.name==='narrow')assert.ok(n===1&&rows[0][4]-rows[0][2]<30000);
 c.errors=[];
 for(const [i,row] of rows.entries()){
  assert.equal(row.length,21);
  assert.ok(row[17]<=Math.min(row[16],row[18]));
  assert.ok(row[19]>=0&&row[19]<=180000&&row[20]>=0);
  const [index,clips,rise,peak,set,el,a,b,d,range,dop]=row,e=ref.passes[i];
  assert.equal(index,i+1);assert.equal(clips,e.clips);
  assert.ok(rise>=0&&rise<=peak&&peak<=set&&set<=ref.end&&(!i||rise>rows[i-1][4]));
  assert.deepEqual(row.slice(14,16),[e.startReason,e.endReason]);
  const views=[rise,peak,set].map(ref.look);e.viewsAtReturnedTimes=views;
  assert.ok(views.every(v=>v.blocked===0),'excluded sample returned as eligible');
  const err={mag:Math.max(...views.map((v,j)=>Math.abs(row[16+j]/1000-v.mag))),
   phase_deg:Math.abs(row[19]/1000-views[1].phase),loss_mag:Math.abs(row[20]/1000-views[1].loss),
   brightest_mag:Math.abs(row[17]/1000-e.brightest),sun_deg:Math.max(...views.map((v,j)=>Math.abs(row[11+j]/1000-v.solar))),edge_ms:Math.max(Math.abs(rise-e.rise),Math.abs(set-e.set)),
   [method===1?'near_peak_ms':'deep_peak_ms']:Math.abs(peak-e.peak),peak_deg:Math.abs(el/1000-views[1].el),
   az_deg:Math.max(...[a,b,d].map((x,j)=>Math.abs(wrap(x/1000-views[j].az+180)-180))),
   range_m:Math.abs(range-views[1].range),shift_hz:Math.abs(dop-views[1].dop)};
  c.errors.push(err);
  for(const [k,v] of Object.entries(err))assert.ok(v<=limits[k],k+' '+v);
 }
}
const results=[];
for(const [name,input] of [...cases,...invalid]){
 const c={name,input,invalid:results.length>=cases.length};
 try{
  c.actual=run(input);verify(c);results.push(c);
  console.log(name,c.actual.at(-1).join(' '));
 }catch(e){
  mkdirSync('.work',{recursive:true});
  writeFileSync('.work/magnitude-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const errors=results.flatMap(c=>c.errors??[]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...errors.map(e=>e[k]??0))]));
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length,passes:errors.length};
writeFileSync('sgp4/magnitude-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS magnitude windows',summary);
