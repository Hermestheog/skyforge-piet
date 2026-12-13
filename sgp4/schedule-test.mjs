// Independent dense UTC scan using the pinned Vallado port and station reference.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {TLE,epoch,observe,day,sha,wrap} from './station-reference.mjs';

const file='sgp4/schedule.png',hash=sha(readFileSync(file));
const limits={edge_ms:1000,near_peak_ms:2000,deep_peak_ms:15000,peak_deg:0.02,
 az_deg:0.05,range_m:105,shift_hz:20};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const packet=(type,dt,span,max,mask,min)=>{
 const a=load('examples/station-'+type+'.txt').trim().split('\n');
 a[2]=new Date(Date.parse(a[2])+dt*1000).toISOString();
 return [...a,span,max,mask,min,''].join('\n');
};
const near=load('examples/schedule-near.txt'),deep=load('examples/schedule-deep.txt');
const cases=[
 ['near schedule',near],['deep schedule',deep.replaceAll('\n','\r\n')],
 ['grazing',packet('near',-900,1800,600,44000,10)],
 ['both edges clipped',packet('near',0,8500,600,0,45)],
 ['empty sky',packet('near',-900,1800,600,89000,10)],
 ['equal steps',packet('near',-900,2100,120,0,120)],
 ['partial last step',packet('near',-750,100,60,0,30)],
 ['one deep pass',packet('deep',27000,60000,600,60000,60)],
 ['deep window clipped',packet('deep',0,5,60,0,5)],
 ['whole day',packet('near',-108000,86400,600,0,60)]
];
const invalid=[
 ['empty input',''],['checksum',near.replace('4753\n','4754\n')],
 ['missing minimum',near.trim().split('\n').slice(0,-1).join('\n')+'\n'],
 ['time bounds',packet('near',21599,2,1,0,1)],
 ...[[50,10,0,0],[100,10,0,11],[50,10,0,-1],[50,10,0,'bad'],[8641,600,0,1],[600,601,0,1],
 [1441,1,0,1],[301,60,89001,10]].map(args=>['bounds '+args.join('/'),packet('near',0,...args)])
];
function reference(input){
 const [a,b,date,...numbers]=input.trim().split(/\r?\n/);
 const site=numbers.slice(0,4).map(Number),end=+numbers[4]*1000,mask=+numbers[6]/1000;
 const tle=new TLE(a,b),t0=Date.parse(date),start=epoch(tle);
 function look(t){
  const now=t0+t,[p,v]=tle.getRV((now-start)/60000);
  assert.equal(tle.sgp4Error,0);
  return observe([...p.map(x=>x*1000),...v.map(x=>x*1e6)],now/day+2440587.5,site);
 }
 const passes=[],visible=t=>look(t)[1]>=mask;
 // Independently enumerate every visible run at 1 s spacing. Refine
 // edges at 1 ms and search the best second's neighborhood every 10 ms.
 let event=null,fixedHits=0;
 for(let t=0;t<=end;t+=1000){
  const el=look(t)[1];
  if(el>=mask){
   if(t%(+numbers[5]*1000)===0||t===end)fixedHits++;
   if(!event)event={rise:t,peak:t,high:el,clips:t===0?1:0};
   if(el>event.high){event.high=el;event.peak=t;}
  }
  if(event&&(el<mask||t===end)){
   event.set=el>=mask?t:t-1000;
   if(el>=mask)event.clips+=2;
   passes.push(event);event=null;
  }
 }
 for(const e of passes){
  while(e.rise>0&&visible(e.rise-1))e.rise--;
  while(e.set<end&&visible(e.set+1))e.set++;
  function check(t){const el=look(t)[1];if(el>e.high){e.high=el;e.peak=t;}}
  const center=e.peak;
  for(let t=Math.max(e.rise,center-1000);t<=Math.min(e.set,center+1000);t+=10)check(t);
  check(e.rise);check(e.set);
 }
 return {method:tle.rec.method==='n'?1:2,passes,fixedHits,look,end};
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:1200000});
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
 if(c.invalid)return assert.deepEqual(c.actual,[[0,1,0,0,0,0,0]]);
 const [zero,status,method,n,scans,short,total]=footer;
 const ref=reference(c.input);c.reference=ref;
 assert.equal(zero,0);assert.equal(status,ref.passes.length?0:2);
 assert.equal(method,ref.method);assert.equal(n,ref.passes.length);assert.equal(n,rows.length);
 assert.ok(scans>=2&&short>=0&&short<scans&&scans<=total);
 if(c.name==='grazing'){
  assert.equal(ref.fixedHits,0);assert.equal(n,1);assert.ok(short>0);
  const fixed=c.input.replace(/10\n$/,'600\n');
  c.control={input:fixed,actual:run(fixed)};
  assert.deepEqual(c.control.actual,[[0,2,1,0,4,0,4]]);
 }
 if(c.name==='one deep pass')assert.equal(n,1);
 if(c.name==='whole day')assert.equal(n,6);
 if(c.name==='both edges clipped')assert.deepEqual(rows.map(row=>row[1]),[1,2]);
 if(c.name.endsWith(' schedule')){
  assert.ok(n>=2);assert.ok(short>0);
  assert.equal(c.actual.map(row=>row.join(' ')).join('\n')+'\n',
   load('examples/schedule-'+c.name.split(' ')[0]+'.expected.txt'));
 }
 if(c.name==='equal steps'){
  assert.equal(short,0);
  const old=JSON.parse(load('sgp4/pass-test-results.json')).results[0];
  assert.equal(c.input,old.input+'120\n');
  assert.deepEqual([status,method,...rows[0].slice(1)],old.actual.slice(0,-1));
  // The older PNG stops at the first below-mask sample after the pass.
  // The schedule also scans 2040 and the shortened final step to 2100 s.
  assert.equal(scans,19);assert.equal(total,old.actual.at(-1)+2);
 }
 c.errors=[];
 for(const [i,row] of rows.entries()){
  assert.equal(row.length,11);
  const [index,clips,rise,peak,set,el,a,b,d,range,dop]=row,e=ref.passes[i];
  assert.equal(index,i+1);assert.equal(clips,e.clips);
  assert.ok(rise>=0&&rise<=peak&&peak<=set&&set<=ref.end&&(!i||rise>rows[i-1][4]));
  const views=[rise,peak,set].map(ref.look);e.viewsAtReturnedTimes=views;
  const err={edge_ms:Math.max(Math.abs(rise-e.rise),Math.abs(set-e.set)),
   [method===1?'near_peak_ms':'deep_peak_ms']:Math.abs(peak-e.peak),peak_deg:Math.abs(el/1000-e.high),
   az_deg:Math.max(...[a,b,d].map((x,j)=>Math.abs(wrap(x/1000-views[j][0]+180)-180))),
   range_m:Math.abs(range-views[1][2]),shift_hz:Math.abs(dop-views[1][4])};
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
  writeFileSync('.work/schedule-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const errors=results.flatMap(c=>c.errors??[]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...errors.map(e=>e[k]??0))]));
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length,passes:errors.length};
writeFileSync('sgp4/schedule-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS adaptive schedules',summary);
