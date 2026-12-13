// Reference only. No production imports or host runtime corrections.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync('vendor/sgp4-reference/'+p),sha=x=>createHash('sha256').update(x).digest('hex');
for(const [p,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(p)),m.sha256);
const {SGP4,TLE,ElsetRec}=runInNewContext(read('sgp4.js')+'\n({SGP4,TLE,ElsetRec})');
const engine=new SGP4(),Q=1e8,day=86400000;
const limits={position_m:100,velocity_mm_s:100};
const domain=[[-36525,36525],[0,day-1],[0,80000000],[0,628318530],[0,300000000],
 [0,628318530],[30000000,278000000],[0,628318530],[-20000000,20000000],[-172800,172800]];
const cases=[],invalid=[],excluded=[],counts=[0,0,0];
function add(name,input){
 assert.ok(input.length===10&&input.every((v,j)=>Number.isInteger(v)&&v>=domain[j][0]&&v<=domain[j][1]));
 const [d,ms,e,a,i,o,n,m,b,t]=input,r=new ElsetRec(),p=[],v=[];
 Object.assign(r,{jdsatepoch:2451544.5+d,jdsatepochF:ms/day,ecco:e/Q,argpo:a/Q,
  inclo:i/Q,nodeo:o/Q,no_kozai:n/1e10,mo:m/Q,bstar:b/1e9});
 engine.sgp4init('a',r);engine.sgp4(r,t/60,p,v);
 assert.equal(r.method,'d');assert.equal(r.error,0,name);assert.ok(r.altp*r.radiusearthkm>=200);
 const expected=[...p.map(x=>x*1000),...v.map(x=>x*1e6)];
 assert.ok(expected.length===6&&expected.every(Number.isFinite));
 cases.push({name,input,irez:r.irez,expected});counts[r.irez]++;
}
const published=new Map();
let id;
for(const row of read('tcppver.out').toString().split(/\r?\n/)){
 if(/^\d+ xx/.test(row)){id=Number(row.split(' ')[0]);published.set(id,[]);continue;}
 if(!row.trim())continue;
 published.get(id).push(row.trim().split(/\s+/).slice(0,7).map(Number));
}
const distance=(x,y)=>[0,3].map(k=>Math.hypot(...x.slice(k,k+3).map((v,j)=>v-y[k+j])));
let publishedCount=0;
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
let records=0;
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const tle=new TLE(lines[j],lines[++j].slice(0,69)),r=tle.rec;
 if(r.method!=='d')continue;
 const time=Math.round((r.jdsatepoch-2451544.5+r.jdsatepochF)*day),d=Math.floor(time/day);
 const input=[d,time-d*day,...[r.ecco,r.argpo,r.inclo,r.nodeo].map(x=>Math.round(x*Q)),
  Math.round(r.no_kozai*1e10),Math.round(r.mo*Q),Math.round(r.bstar*1e9)];
 if(!input.every((x,k)=>x>=domain[k][0]&&x<=domain[k][1])||r.altp*r.radiusearthkm<200){
  excluded.push({id:tle.objectID,input,perigee_km:r.altp*r.radiusearthkm});continue;
 }
 records++;
 for(const t of [0,172800,-172800,43201,-86399])add('TLE '+tle.objectID,[...input,t]);
 // Check original TLE precision against the published vectors, then require
 // the PNG to pass against both the original and encoded reference states.
 for(const [minutes,...state] of published.get(Number(tle.objectID))){
  const t=minutes*60;
  if(Math.abs(t)>172800||!Number.isInteger(t))continue;
  const [pos,vel]=tle.getRV(minutes);
  assert.equal(tle.sgp4Error,0);
  const original=[...pos.map(x=>x*1000),...vel.map(x=>x*1e6)];
  const values=state.map((x,j)=>x*(j<3?1000:1e6));
  const oracleErrors=distance(original,values);
  assert.ok(oracleErrors.every(x=>x<0.02));
  const tokens=[...input,t];
  let test=cases.find(c=>!c.published&&c.input.every((v,j)=>v===tokens[j]));
  if(!test){add('published '+tle.objectID,tokens);test=cases.at(-1);}
  test.published={minutes,values,oracleErrors,quantization:distance(test.expected,values)};
  publishedCount++;
 }
}
const base=[0,43200000,1000000,20000000,30000000,40000000,43750000,50000000,0,0];
for(const [e,n] of [[1000000,43750000],[72000000,87490000],[15000000,130000000]]){
 for(const t of [-129601,-129600,-129599,-43200,-1,1,43199,43200,86400,172799]){
  const x=[...base];x[2]=e;x[6]=n;x[9]=t;add('step boundary',x);
 }
}
for(const b of [-20000000,0,20000000])for(const t of [-172800,172800])
 add('signed drag',[0,0,75000000,500000000,110000000,600000000,88000000,0,b,t]);
for(const i of [0,19999999,20000000,300000000])for(const t of [-172800,0,172800])
 add('inclination',[36525,86399999,0,628318530,i,0,30000000,628318530,0,t]);
for(const b of [-20000000,0,20000000])for(const t of [-172800,172800])
 add('low perigee drag product',[0,0,46400000,0,0,0,278000000,0,b,t]);
add('largest axis',[-36525,0,80000000,0,300000000,0,30000000,0,20000000,172800]);
for(let j=0;j<10;j++){
 for(const v of [domain[j][0]-1,domain[j][1]+1]){const x=[...base];x[j]=v;invalid.push(x);}
 invalid.push(base.slice(0,j),[...base.slice(0,j),'bad']);
}
invalid.push([...base.slice(0,2),80000000,...base.slice(3,6),278000000,0,0,0]);
assert.equal(records,15);assert.ok(counts.every(Boolean));
assert.equal(publishedCount,317);
const publishedMaxima=[0,0];
const file='sgp4/deep.png',hash=sha(readFileSync(file)),maxima=[0,0];
function fail(data){
 mkdirSync('.work',{recursive:true});writeFileSync('.work/deep-failure.json',JSON.stringify({hash,limits,...data},null,2));
 throw Error(JSON.stringify(data).slice(0,1200));
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],
  {input:input.join('\n')+'\n',encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==7||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of cases){
 const [status,...actual]=run(c.input);
 const errors=distance(actual,c.expected);
 if(c.published){
  const d=distance(actual,c.published.values);
  if(!(d[0]<=limits.position_m&&d[1]<=limits.velocity_mm_s))fail({...c,status,actual,errors,publishedErrors:d});
  d.forEach((x,k)=>publishedMaxima[k]=Math.max(publishedMaxima[k],x));
  c.published.errors=d;
 }
 if(status||errors[0]>limits.position_m||errors[1]>limits.velocity_mm_s)fail({...c,status,actual,errors});
 errors.forEach((x,k)=>maxima[k]=Math.max(maxima[k],x));Object.assign(c,{actual,errors});
}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({input,actual});}
assert.equal(sha(readFileSync(file)),hash);
const summary={hash,limits,publishedCount,publishedMaxima,records,counts,valid:cases.length,invalid:invalid.length,maxima};
writeFileSync('sgp4/deep-test-results.json',JSON.stringify({...summary,cases,invalid_inputs:invalid,excluded},null,2)+'\n');
console.log('PASS deep',summary);
