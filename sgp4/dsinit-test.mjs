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
const fields='irez dedt didt dmdt dnodt domdt del1 del2 del3 d2201 d2211 d3210 d3222 d4410 d4422 d5220 d5232 d5421 d5433 xlamo xfact xli xni atime dndt nm'.split(' ');
const scales=fields.map((_,j)=>j===0?1:j<=5?1e14:j<=18?1e18:[19,21].includes(j)?Q:j===20?1e14:1e10);
const limits=fields.map((_,j)=>j===0?0:j<=5?3e-11:j<=18?5e-15:[19,21].includes(j)?1e-7:j===20?8e-11:1e-15);
const domain=[[-36525,36525],[0,day-1],[0,99000000],[0,628318530],[0,314159265],[0,628318530],[1000000,280000000],[0,628318530],...Array(3).fill([-2000000000,2000000000])];
function oracle([d,ms,e,a,i,o,n,m,dm,da,dn]){
 const r=new ElsetRec();
 for(const f of fields)r[f]=0;
 engine.dscom(18263+d+ms/day,e/Q,a/Q,0,i/Q,o/Q,n/1e10,r);
 Object.assign(r,{t:0,mo:m/Q,argpo:a/Q,nodeo:o/Q,inclm:i/Q,mm:m/Q,argpm:a/Q,nodem:o/Q,
 ecco:e/Q,eccsq:(e/Q)**2,no_unkozai:n/1e10,mdot:n/1e10+dm/1e13,argpdot:da/1e13,nodedot:dn/1e13,
 xke:60/Math.sqrt(6378.135**3/398600.8),gsto:engine.gstime(2451544.5+d+ms/day)});
 engine.dsinit(0,r.argpdot+r.nodedot,r);
 return fields.map(f=>r[f]);
}
const base=[0,43200000,1000000,20000000,30000000,40000000,43750000,50000000,123456,-654321,456789];
const cases=[],invalid=[],excluded=[];
function add(name,x){
 assert.equal(x.length,11);assert.ok(x.every((v,j)=>Number.isInteger(v)&&v>=domain[j][0]&&v<=domain[j][1]));
 const expected=oracle(x);assert.ok(expected.every(Number.isFinite));cases.push({name,input:x,expected});
}
add('J2000',base);
for(const x of [[0,43200000,99000000,479400730,5235988,352131572,1000000,50000000,123456,-654321,456789],[0,43200000,99000000,452311400,308923277,590490489,1000000,50000000,123456,-654321,456789]])add('review cutoff',x);
for(const delta of [-1,0,1]){
 const x=[...base];x[3]=x[5]=0;x[7]=Math.round(engine.gstime(2451545)*Q)+delta;add('phase seam',x);
}
for(const n of [34906585,52359877,82600000,92400000])for(const delta of [-1,0,1]){
 const x=[...base];x[6]=n+delta;x[2]=50000000;add('motion threshold',x);
}
for(const e of [50000000,65000000,70000000,71500000])for(const delta of [-1,0,1]){
 const x=[...base];x[6]=88000000;x[2]=e+delta;x[4]=110000000;add('polynomial threshold',x);
}
for(const n of [1000000,43750000,88000000,280000000])for(const inc of [0,5235987,5235988,157079633,308923277,308923278,314159265]){
 const x=[...base];x[6]=n;x[2]=99000000;x[4]=inc;add('inclination cutoff',x);
}
for(const end of [0,1])add('all endpoints',domain.map(d=>d[end]));
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const tle=new TLE(lines[j],lines[++j].slice(0,69)),r=tle.rec;
 const t=Math.round((r.jdsatepoch-2451544.5)*day+r.jdsatepochF*day),d=Math.floor(t/day);
 const x=[d,t-d*day,...[r.ecco,r.argpo,r.inclo,r.nodeo].map(v=>Math.round(v*Q)),Math.round(r.no_unkozai*1e10),Math.round(r.mo*Q),...[r.mdot-r.no_unkozai,r.argpdot,r.nodedot].map(v=>Math.round(v*1e13))];
 if(x.every((v,k)=>v>=domain[k][0]&&v<=domain[k][1]))add('TLE '+tle.objectID,x);else excluded.push({id:tle.objectID,input:x});
}
assert.ok(cases.filter(c=>c.name.startsWith('TLE')).length>=20);
let seed=271828;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
for(let k=0;k<90;k++){
 const x=domain.map(([l,h])=>l+Math.floor(rand()*(h-l+1)));
 if(k%3===1)x[6]=34906586+Math.floor(rand()*17453291);
 if(k%3===2){x[6]=82600000+Math.floor(rand()*9800001);x[2]=50000000+Math.floor(rand()*49000001);}
 add('seed '+k,x);
}
for(let i=0;i<11;i++){
 for(const v of [domain[i][0]-1,domain[i][1]+1]){const x=[...base];x[i]=v;invalid.push(x);}
 invalid.push(base.slice(0,i),[...base.slice(0,i),'bad']);
}
for(let k=0;k<32;k++){
 const x=domain.map(([l,h])=>l+Math.floor(rand()*(h-l+1)));
 x[2]=99000000-k;x[4]=k%2?5235988:308923277;x[6]=1000000;
 add('low motion cutoff '+k,x);
}
const file='sgp4/dsinit.png',hash=sha(readFileSync(file)),counts=[0,0,0],maxima=fields.map(()=>0);
function fail(data){mkdirSync('.work',{recursive:true});writeFileSync('.work/dsinit-failure.json',JSON.stringify({...data,hash,fields,limits,scales},null,2));throw Error(JSON.stringify(data).slice(0,1500));}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input:input.join('\n')+'\n',encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==27||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of cases){
 const actual=run(c.input),errors=c.expected.map((v,j)=>{
  const d=actual[j+1]/scales[j]-v;
  return Math.abs([19,21].includes(j)?Math.atan2(Math.sin(d),Math.cos(d)):d);
 });
 const bad=errors.findIndex((v,j)=>v>limits[j]||(!c.expected[j]&&actual[j+1]!==0&&j>=6));
 const cutoff=c.input[4]<=5235987||c.input[4]>=308923278;
 if((cutoff&&actual[5]!==0)||actual[0]||bad>=0||[20,22].some(j=>actual[j]<0||actual[j]>=2*Math.PI*Q))fail({field:fields[bad],...c,actual,errors});
 counts[actual[1]]++;errors.forEach((v,j)=>maxima[j]=Math.max(maxima[j],v));Object.assign(c,{actual,errors});
}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({input,actual});}
assert.ok(counts.every(Boolean));assert.equal(sha(readFileSync(file)),hash);
const summary={hash,counts,maxima,valid:cases.length,invalid:invalid.length,tleCases:cases.filter(c=>c.name.startsWith('TLE')).length};
writeFileSync('sgp4/dsinit-test-results.json',JSON.stringify({...summary,fields,limits,scales,cases,invalid_inputs:invalid,excluded},null,2)+'\n');
console.log('PASS dsinit',summary);
