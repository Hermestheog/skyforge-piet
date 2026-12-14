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
const fields='irez em inclm argpm nodem mm nm dndt atime xli xni'.split(' ');
const scales=[1,Q,Q,Q,Q,Q,1e14,1e14,1,Q,1e14];
const limits=[0,1e-7,1e-7,2e-7,2e-7,5e-7,2e-11,2e-11,0,3e-7,2e-11];
const domain=[[-36525,36525],[0,day-1],[0,90000000],[0,628318530],[0,314159265],[0,628318530],[10000000,280000000],[0,628318530],...Array(3).fill([-2000000000,2000000000]),[-172800,172800]];
function oracle([d,ms,e,a,i,o,n,m,dm,da,dn,seconds]){
 const r=new ElsetRec();
 for(const f of 'del1 del2 del3 d2201 d2211 d3210 d3222 d4410 d4422 d5220 d5232 d5421 d5433 xlamo xfact xli xni atime'.split(' '))r[f]=0;
 engine.dscom(18263+d+ms/day,e/Q,a/Q,0,i/Q,o/Q,n/1e10,r);
 Object.assign(r,{t:0,mo:m/Q,argpo:a/Q,nodeo:o/Q,inclm:i/Q,mm:m/Q,argpm:a/Q,nodem:o/Q,
 ecco:e/Q,eccsq:(e/Q)**2,no_unkozai:n/1e10,mdot:n/1e10+dm/1e13,argpdot:da/1e13,nodedot:dn/1e13,
 xke:60/Math.sqrt(6378.135**3/398600.8),gsto:engine.gstime(2451544.5+d+ms/day)});
 engine.dsinit(0,r.argpdot+r.nodedot,r);
 r.t=seconds/60;
 r.argpm+=r.argpdot*r.t;r.nodem+=r.nodedot*r.t;r.mm+=r.mdot*r.t;
 engine.dspace(r.t,r);
 return fields.map(f=>r[f]);
}
const base=[0,43200000,1000000,20000000,30000000,40000000,43750000,50000000,123456,-654321,456789,0];
const cases=[],invalid=[],excluded=[];
function add(name,x){
 assert.equal(x.length,12);assert.ok(x.every((v,j)=>Number.isInteger(v)&&v>=domain[j][0]&&v<=domain[j][1]));
 const expected=oracle(x);assert.ok(expected.every(Number.isFinite));cases.push({name,input:x,expected});
}
for(const [e,n] of [[1000000,43750000],[72000000,87490000],[15000000,130000000]]){
 for(const t of [-172800,-172799,-129601,-129600,-129599,-86401,-86400,-86399,-43201,-43200,-43199,-1,0,1,43199,43200,43201,86399,86400,86401,129599,129600,129601,172799,172800]){
  const x=[...base];x[2]=e;x[6]=n;x[11]=t;add('step boundary',x);
 }
}
for(const end of [0,1])add('all endpoints',domain.map(d=>d[end]));
for(const n of [34906585,52359877,82600000,92400000])for(const delta of [-1,0,1]){
 const x=[...base];x[6]=n+delta;x[2]=50000000;x[11]=delta<0?-172800:172800;add('resonance threshold',x);
}
for(const delta of [-1,0,1,2,3])for(const t of [0,86401]){
 const x=[0,43200000,1000000,20000000,30000000,40000000,43750000,429496120,0,0,0,0];x[7]+=delta;x[11]=t;add('phase seam',x);
 const y=[...x];y[2]=72000000;y[6]=87490000;y[7]=270673712+delta;add('half-day phase seam',y);
}
let tleRecords=0;
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const tle=new TLE(lines[j],lines[++j].slice(0,69)),r=tle.rec;
 const t=Math.round((r.jdsatepoch-2451544.5)*day+r.jdsatepochF*day),d=Math.floor(t/day);
 const x=[d,t-d*day,...[r.ecco,r.argpo,r.inclo,r.nodeo].map(v=>Math.round(v*Q)),Math.round(r.no_unkozai*1e10),Math.round(r.mo*Q),...[r.mdot-r.no_unkozai,r.argpdot,r.nodedot].map(v=>Math.round(v*1e13)),0];
 if(x.every((v,k)=>v>=domain[k][0]&&v<=domain[k][1])){
  tleRecords++;
  for(const seconds of [-150001,43200,172800])add('TLE '+tle.objectID,[...x.slice(0,11),seconds]);
 }else excluded.push({id:tle.objectID,input:x});
}
assert.ok(tleRecords>=20);
let seed=271828;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
for(let k=0;k<30;k++){
 const x=domain.map(([l,h])=>l+Math.floor(rand()*(h-l+1)));
 if(k%3===1)x[6]=34906586+Math.floor(rand()*17453291);
 if(k%3===2){x[6]=82600000+Math.floor(rand()*9800001);x[2]=50000000+Math.floor(rand()*40000001);}
 add('seed '+k,x);
}
for(let i=0;i<12;i++){
 for(const v of [domain[i][0]-1,domain[i][1]+1]){const x=[...base];x[i]=v;invalid.push(x);}
 invalid.push(base.slice(0,i),[...base.slice(0,i),'bad']);
}
const file='sgp4/dspace.png',hash=sha(readFileSync(file)),counts=[0,0,0],maxima=fields.map(()=>0);
function fail(data){mkdirSync('.work',{recursive:true});writeFileSync('.work/dspace-failure.json',JSON.stringify({...data,hash,fields,limits,scales},null,2));throw Error(JSON.stringify(data).slice(0,1500));}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input:input.join('\n')+'\n',encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==12||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of cases){
 const actual=run(c.input),errors=c.expected.map((v,j)=>{
  const d=actual[j+1]/scales[j]-v;
  return Math.abs(d);
 });
 const bad=errors.findIndex((v,j)=>!(v<=limits[j]));
 if(actual[0]||bad>=0||(!c.expected[0]&&[8,9,10,11].some(j=>actual[j]!==0)))fail({field:fields[bad],...c,actual,errors});
 counts[actual[1]]++;errors.forEach((v,j)=>maxima[j]=Math.max(maxima[j],v));Object.assign(c,{actual,errors});
}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({input,actual});}
assert.ok(counts.every(Boolean));assert.equal(sha(readFileSync(file)),hash);
const summary={hash,tleRecords,counts,maxima,valid:cases.length,invalid:invalid.length,tleCases:cases.filter(c=>c.name.startsWith('TLE')).length};
writeFileSync('sgp4/dspace-test-results.json',JSON.stringify({...summary,fields,limits,scales,cases,invalid_inputs:invalid,excluded},null,2)+'\n');
console.log('PASS dspace',summary);
