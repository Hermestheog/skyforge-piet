// Independent reference. No production imports.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const read=p=>readFileSync('vendor/sgp4-reference/'+p);
const sha=p=>createHash('sha256').update(p).digest('hex');
for(const [file,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(file)),m.sha256);
const {SGP4,TLE,ElsetRec}=runInNewContext(read('sgp4.js')+'\n({SGP4,TLE,ElsetRec})');
const engine=new SGP4(),Q=1e8,day=86400000;
const domain=[[-36525,36525],[0,day-1],[0,90000000],[0,628318530],[0,314159265],[0,628318530],[10000000,280000000],[-2592000,2592000],[0,99000000],[0,300000000],[0,628318530],[0,628318530],[0,628318530]];
const base=[0,43200000,10000000,20000000,30000000,40000000,43750000,0,11000000,31000000,41000000,22000000,50000000];
function reference([d,ms,e,a,i,o,n,t,ep,inc,node,arg,m]){
 const r=new ElsetRec();
 engine.dscom(18263+d+ms/day,e/Q,a/Q,0,i/Q,o/Q,n/1e10,r);
 Object.assign(r,{ep:ep/Q,inclp:inc/Q,nodep:node/Q,argpp:arg/Q,mp:m/Q});
 engine.dpper(r.e3,r.ee2,r.peo,r.pgho,r.pho,r.pinco,r.plo,r.se2,r.se3,r.sgh2,r.sgh3,r.sgh4,r.sh2,r.sh3,r.si2,r.si3,r.sl2,r.sl3,r.sl4,t/60,r.xgh2,r.xgh3,r.xgh4,r.xh2,r.xh3,r.xi2,r.xi3,r.xl2,r.xl3,r.xl4,r.zmol,r.zmos,'n',r,'i');
 return [Number(r.inclp<.2),r.ep,r.inclp,r.nodep,r.argpp,r.mp];
}
const cases=[],invalid=[],excluded=[];
function add(name,input){
 assert.equal(input.length,13);
 assert.ok(input.every((x,j)=>Number.isInteger(x)&&x>=domain[j][0]&&x<=domain[j][1]));
 const expected=reference(input);assert.ok(expected.every(Number.isFinite));cases.push({name,input,expected});
}
add('J2000',base);
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const tle=new TLE(lines[j],lines[++j].slice(0,69)),r=tle.rec;
 const total=Math.round((r.jdsatepoch-2451544.5)*day+r.jdsatepochF*day),d=Math.floor(total/day);
 const [e,a,i,o,m]=[r.ecco,r.argpo,r.inclo,r.nodeo,r.mo].map(x=>Math.round(x*Q));
 const n=Math.round(r.no_unkozai*1e10);
 if(n<1e7||n>28e7||e>9e7||i>3e8){excluded.push({id:tle.objectID,n,e,i});continue;}
 for(const t of [-2592000,-86400,0,86400,2592000])add('TLE '+tle.objectID,[d,total-d*day,e,a,i,o,n,t,e,i,o,a,m]);
}
assert.ok(cases.length>=100);
let seed=712819;
const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
for(let k=0;k<64;k++){
 const x=domain.map(([l,h])=>l+Math.floor(rand()*(h-l+1)));
 if(k%2===0)x[9]=Math.floor(rand()*2e7);
 if(k%3===0){x[2]=9e7;x[6]=1e7;}
 add('seed '+k,x);
}
for(const t of [-2592000,0,2592000]){
 const x=[...base];x[7]=t;
 const boundary=Math.round((.2-(reference(x)[2]-x[9]/Q))*Q);
 for(const i of [0,1,1000,boundary-100,boundary+100,300000000])for(const node of [0,628318530]){
  const y=[...x];y[9]=i;y[10]=node;add('seam',y);
 }
}
for(let i=0;i<13;i++){
 for(const v of [domain[i][0]-1,domain[i][1]+1]){const x=[...base];x[i]=v;invalid.push(x);}
 invalid.push(base.slice(0,i),[...base.slice(0,i),'bad']);
}
// Near cancellation of sin(i+pinc)+pinc*cos(i+pinc) with tiny ph.
invalid.push([0,43200000,10000000,20000000,30000000,329302350,43750000,-513991,11000000,136024,41000000,22000000,50000000]);
invalid.push([0,43200000,10000000,20000000,30000000,323500000,43750000,0,11000000,130510,0,22000000,50000000]);
for(const input of [[0,43200000,10000000,20000000,30000000,40000000,43750000,0,11000000,0,0,0,628310357],[0,43200000,10000000,20000000,30000000,40000000,43750000,0,11000000,0,0,0,628310358],[0,43200000,10000000,20000000,30000000,40000000,43750000,0,11000000,0,0,0,628310359]])add('longitude wrap',input);
const file='sgp4/dpper.png',hash=sha(readFileSync(file));
const limits={direct:[2e-7,2e-7,3e-6,3e-6,2e-7],lyddane:[2e-7,2e-7,2e-4,2e-4,2e-7]};
function fail(data){mkdirSync('.work',{recursive:true});writeFileSync('.work/dpper-failure.json',JSON.stringify({...data,hash,limits},null,2));throw Error(JSON.stringify(data).slice(0,900));}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input:input.join('\n')+'\n',encoding:'utf8',timeout:60000});
 if(p.error||p.status!==0||p.stderr||!/^\d+(?:\s+-?\d+){6}$/.test(p.stdout.trim()))fail({input,...p});
 return p.stdout.trim().split(/\s+/).map(Number);
}
const counts={direct:0,lyddane:0},maxima={direct:Array(5).fill(0),lyddane:Array(5).fill(0)};
for(const c of cases){
 const [,e,i,o,a,m]=c.expected,branch=c.expected[0]?'lyddane':'direct';
 const actual=run(c.input),errors=[e,i,o,a,m].map((v,j)=>Math.abs(actual[j+2]/Q-v));
 if(actual[0]||actual[1]!==c.expected[0]||errors.some((v,j)=>!(v<=limits[branch][j])))fail({...c,actual,errors});
 Object.assign(c,{actual,errors});counts[branch]++;
 errors.forEach((v,j)=>maxima[branch][j]=Math.max(maxima[branch][j],v));
}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({input,actual});}
assert.ok(counts.direct&&counts.lyddane);assert.equal(sha(readFileSync(file)),hash);
const summary={hash,counts,maxima,limits,valid:cases.length,invalid:invalid.length,tleCases:cases.filter(c=>c.name.startsWith('TLE')).length};
writeFileSync('sgp4/dpper-test-results.json',JSON.stringify({...summary,cases,invalid_inputs:invalid,excluded},null,2)+'\n');
console.log('PASS dpper',summary);
