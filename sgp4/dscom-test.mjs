// Independent pinned Vallado reference comparison only; production math is in PNG.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
const Q=1e8,DAY=86400000,TAU=2*Math.PI;
const coeffs='se2 se3 si2 si3 sl2 sl3 sl4 sgh2 sgh3 sgh4 sh2 sh3 ee2 e3 xi2 xi3 xl2 xl3 xl4 xgh2 xgh3 xgh4 xh2 xh3'.split(' ');
const zs='1 2 3 11 12 13 21 22 23 31 32 33'.split(' ');
const fields=coeffs.map(name=>({name,scale:1e10,tolerance:2e-6}));
for(const prefix of ['s','']){
 for(let i=1;i<=7;i++)fields.push({name:prefix+'s'+i,scale:i<=4?1e10:Q,tolerance:i<=4?5e-8:5e-7});
 for(const z of zs)fields.push({name:prefix+'z'+z,scale:Q,tolerance:1e-5});
}
for(const name of ['zmos','zmol'])fields.push({name,scale:Q,tolerance:5e-8,circular:true});
assert.equal(fields.length,64);
const provenance=JSON.parse(readFileSync('vendor/sgp4-reference/provenance.json'));
for(const [file,m] of Object.entries(provenance.files))assert.equal(createHash('sha256').update(readFileSync('vendor/sgp4-reference/'+file)).digest('hex'),m.sha256);
const {SGP4,ElsetRec,TLE}=runInNewContext(readFileSync('vendor/sgp4-reference/sgp4.js','utf8')+'\n({SGP4,ElsetRec,TLE})');
const engine=new SGP4(),wrap=x=>((x%TAU)+TAU)%TAU;
function oracle([days,ms,e,arg,inc,node,n]){const r=new ElsetRec();engine.dscom(18263+days+ms/DAY,e/Q,arg/Q,0,inc/Q,node/Q,n/1e10,r);return fields.map(f=>f.circular?wrap(r[f.name]):r[f.name]);}
const domain=[[-36525,36525],[0,86399999],[0,99000000],[0,628318530],[0,314159265],[0,628318530],[1000000,280000000]];
const base=[0,43200000,10000000,20000000,30000000,40000000,43750000],cases=[];
const add=(name,input)=>{assert.ok(input.every((v,i)=>Number.isInteger(v)&&v>=domain[i][0]&&v<=domain[i][1]));cases.push({name,input,expected:oracle(input)});};
let k=0;
for(const e of [0,1,50000000,90000000,99000000])for(const inc of [0,1,157079632,314159264,314159265])for(const n of [1000000,43750000,280000000]){
 const angles=[0,1,157079632,314159265,628318529,628318530];add('ecc/inc/rate boundary '+k,[k%2?-36525:36525,k%2?0:86399999,e,angles[k%6],inc,angles[(k+3)%6],n]);k++;
}
for(const day of [-36525,-1,0,1,36525])for(const ms of [0,1,43199999,43200000,43200001,86399998,86399999])add('epoch boundary',[day,ms,...base.slice(2)]);
let seed=816332;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};
for(let i=0;i<128;i++)add('seeded '+i,domain.map(([lo,hi])=>lo+Math.floor(rand()*(hi-lo+1))));
// Independent review identified sensitive eccentricity-square truncation at low n.
for(const e of [98990644,98999999,99000000,97000001])for(let i=0;i<8;i++)
 add('low-motion eccentricity precision '+e+'/'+i,[i%2?-36525:36525,Math.floor(rand()*DAY),e,Math.floor(rand()*628318531),Math.floor(rand()*314159266),Math.floor(rand()*628318531),1000000]);
const lines=readFileSync('vendor/sgp4-reference/SGP4-VER.TLE','utf8').split(/\r?\n/),excluded=[];let tleEpochs=0;
for(let i=0;i<lines.length;i++)if(lines[i].startsWith('1 ')){
 const tle=new TLE(lines[i],lines[++i].slice(0,69)),r=tle.rec;
 const total=Math.round((r.jdsatepoch-2451544.5)*DAY+r.jdsatepochF*DAY),day=Math.floor(total/DAY);
 const input=[day,total-day*DAY,Math.round(r.ecco*Q),Math.round(wrap(r.argpo)*Q),Math.round(r.inclo*Q),Math.round(wrap(r.nodeo)*Q),Math.round(r.no_unkozai*1e10)];
 if(input.every((v,j)=>v>=domain[j][0]&&v<=domain[j][1])){add('TLE '+tle.objectID,input);tleEpochs++;}else excluded.push({id:tle.objectID,input,reason:'outside declared coefficient-kernel input domain'});
}
assert.ok(tleEpochs>=10,'reference deep-space coverage');
const invalid=[];
for(let i=0;i<7;i++){for(const v of [domain[i][0]-1,domain[i][1]+1]){const x=[...base];x[i]=v;invalid.push(x);}invalid.push(base.slice(0,i));invalid.push([...base.slice(0,i),'bad']);}
assert.ok(existsSync('sgp4/dscom.png'),'Executable dscom PNG required');
const hash=()=>createHash('sha256').update(readFileSync('sgp4/dscom.png')).digest('hex'),sha=hash();
function save(name,data){mkdirSync('.work',{recursive:true});writeFileSync('.work/dscom-'+name+'.json',JSON.stringify({...data,png_sha256:sha},null,2)+'\n');}
function run(input){const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1','sgp4/dscom.png'],{input:input.join('\n')+'\n',encoding:'utf8',timeout:60000,maxBuffer:1e6});
 const tokens=p.stdout.trim().split(/\s+/);if(p.error||p.status!==0||p.stderr||tokens.length!==65||!tokens.every(t=>/^-?\d+$/.test(t)))save('protocol-failure',{input,...p});
 assert.ifError(p.error);assert.equal(p.status,0);assert.equal(p.stderr,'');assert.equal(tokens.length,65);assert.ok(tokens.every(t=>/^-?\d+$/.test(t)));return tokens.map(Number);}
const results=[],maxima=Array(64).fill(0);
for(const c of cases){const actual=run(c.input),errors=fields.map((f,i)=>{const d=actual[i+1]/f.scale-c.expected[i];return Math.abs(f.circular?Math.atan2(Math.sin(d),Math.cos(d)):d);});
 if(actual[0]!==0||errors.some((e,i)=>e>fields[i].tolerance))save('failure',{...c,actual,errors,fields});
 assert.equal(actual[0],0,c.name);errors.forEach((e,i)=>{assert.ok(e<=fields[i].tolerance,c.name+' input '+c.input+' '+fields[i].name+' error '+e);maxima[i]=Math.max(maxima[i],e);});results.push({...c,actual,errors});}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(v=>v!==0))save('invalid-failure',{input,actual});assert.deepEqual(actual,[1,...Array(64).fill(0)]);}
assert.equal(hash(),sha);
writeFileSync('sgp4/dscom-test-results.json',JSON.stringify({result:'PASS',valid:cases.length,invalid:invalid.length,total:cases.length+invalid.length,tle_epochs:tleEpochs,excluded_tles:excluded,fields,max_errors:maxima,png_sha256:sha,results,invalid_inputs:invalid},null,2)+'\n');
console.log('PASS dscom:',cases.length,'valid,',invalid.length,'invalid;',tleEpochs,'reference TLE epochs; max coefficient error',Math.max(...maxima.slice(0,24)));
