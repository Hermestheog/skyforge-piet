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
// No assembly imports. Compare the selected method and all six TEME components.
const file='sgp4/unified.png',cases=[],invalid=[],counts={n:0,d:0};
const bounds=[[-36525,36525],[0,day-1],[68754936,1700000000],[0,8000000],
 [0,1718873],[0,3600000],[0,3600000],[0,3600000],[-172800,172800],[-1e9,1e9]];
const rad=Math.PI/1800000,limit=100;
function init([d,ms,n,e,i,o,a,m,t,b]){
 const r=new ElsetRec();
 Object.assign(r,{jdsatepoch:2451544.5+d,jdsatepochF:ms/day,no_kozai:n/Q*2*Math.PI/1440,
  ecco:e/1e7,inclo:i*rad,nodeo:o*rad,argpo:a*rad,mo:m*rad,bstar:b/1e9});
 engine.sgp4init('a',r);return r;
}
function add(name,input,published=null,previous=null){
 assert.ok(input.length===10&&input.every((v,j)=>Number.isInteger(v)&&v>=bounds[j][0]&&v<=bounds[j][1]),name);
 const r=init(input),p=[],v=[];engine.sgp4(r,input[8]/60,p,v);
 const expected=[...p.map(x=>1000*x),...v.map(x=>1e6*x)];
 assert.equal(r.error,0,name);assert.ok(expected.length===6&&expected.every(Number.isFinite));
 counts[r.method]++;
 cases.push({name,input,method:r.method,period:2*Math.PI/r.no_unkozai,expected,published,previous});
}
// Find adjacent encoded rates straddling the actual Vallado method change.
for(const i of [0,450000,547356,630000,900000,1700000])for(const e of [0,2500000]){
 const input=n=>[0,43200000,n,e,i,210000,790000,2400000,86400,100000];
 let lo=630000000,hi=650000000;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(init(input(mid)).method==='d')lo=mid;else hi=mid;}
 for(const n of [lo-1,lo,hi,hi+1,640000000])add('225 minutes',input(n));
}
assert.ok(cases.some(c=>c.method==='n'&&c.input[2]<640000000));
assert.ok(cases.some(c=>c.method==='d'&&c.input[2]>640000000));
// Q8 selector failures from the 12,000 adjacent-rate probe.
for(const [n,e,i] of [
 [640277097,0,60566],
 [640112654,2500000,406648],
 [639911566,1234567,689806],
 [639858266,1234567,941502],
 [640217621,0,1570742],
 [639979651,2500000,574429],
 [640009774,0,1266593],
 [640230864,0,1596944],
 [640255881,1234567,1640981],
 [640286733,1234567,35367],
 [639939506,2500000,1167999],
 [639973531,2500000,582796],
 [640073071,0,1353615],
 [640205836,2500000,282855],
 [640206549,2500000,281803],
 [639981590,0,1225663]
])add('selector precision',[0,43200000,n,e,i,210000,790000,2400000,86400,100000]);
const origin=[0,43200000],near=[...origin,1556387291,30035,580579,540425,1391568,2211854,7200,128080];
for(const [n,e,i,t,b] of [[68754936,8000000,1718873,-172800,-20000000],[68754936,8000000,0,172800,20000000],
 [100000000,1000,0,172800,20000000],[201681144,7500000,630000,172800,-20000000],
 [640000000,10000,900000,-86400,-1e9],[650000000,2500000,1700000,86400,1e9]]){
 add('limits',[-36525,86399999,n,e,i,3600000,3600000,3600000,t,b]);
}
for(let j=0;j<10;j++){
 for(const val of [bounds[j][0]-1,bounds[j][1]+1]){const x=[...near];x[j]=val;invalid.push(x);}
 invalid.push(near.slice(0,j),[...near.slice(0,j),'bad']);
}
for(const [j,val] of [[3,2500001],[4,1700001],[8,86401],[8,-86401]]){
 const x=[...near];x[j]=val;invalid.push(x);
}
for(const b of [-20000001,20000001])invalid.push([...origin,100000000,0,0,0,0,0,0,b]);
invalid.push([...origin,600000000,8000000,0,0,0,0,0,0]);
// Reuse standalone input fixtures, but independently initialize Vallado for every vector.
const report=name=>JSON.parse(readFileSync('sgp4/'+name+'-test-results.json'));
const full=report('full'),deep=report('deep');
assert.equal(full.results.length,546);assert.equal(deep.publishedCount,317);
for(const c of full.results)if(c.source==='published original B*')
 add('near '+c.satellite,[...origin,...c.input],c.expected,c.actual.slice(1));
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
const elements=new Map();
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const t=new TLE(lines[j],lines[++j].slice(0,69)),r=t.rec;
 if(r.method!=='d')continue;
 const epoch=Math.round((r.jdsatepoch-2451544.5+r.jdsatepochF)*day),d=Math.floor(epoch/day);
 elements.set(String(t.objectID),[d,epoch-d*day,Math.round(r.no_kozai*1440/(2*Math.PI)*Q),
  Math.round(r.ecco*1e7),...[r.inclo,r.nodeo,r.argpo,r.mo].map(v=>Math.round(v/rad))]);
}
for(const c of deep.cases)if(c.published){
 const id=c.name.split(' ').at(-1);
 add('deep '+id,[...elements.get(id),c.input[9],c.input[8]],c.published.values,c.actual);
}
assert.equal(cases.filter(c=>c.published).length,421);
assert.equal(cases.length,503);assert.equal(invalid.length,47);
const hash=sha(readFileSync(file)),maxima={n:[0,0],d:[0,0]},publishedMax={n:[0,0],d:[0,0]};
function fail(data){
 mkdirSync('.work',{recursive:true});writeFileSync('.work/unified-failure.json',JSON.stringify({hash,limit,...data},null,2));
 throw Error(JSON.stringify(data).slice(0,1200));
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],
  {input:input.join('\n')+'\n',encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==8||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of cases){
 const [status,code,...actual]=run(c.input);
 if(status||code!==(c.method==='n'?1:2))fail({...c,status,code,actual});
 function compare(ref,max){
  const errors=actual.map((v,j)=>v-ref[j]);
  const norms=[0,3].map(k=>c.method==='d'?Math.hypot(...errors.slice(k,k+3)):Math.max(...errors.slice(k,k+3).map(Math.abs)));
  if(!norms.every(x=>x<=limit))fail({...c,actual,ref,norms});
  norms.forEach((x,j)=>max[c.method][j]=Math.max(max[c.method][j],x));return norms;
 }
 c.errors=compare(c.expected,maxima);if(c.published)c.publishedErrors=compare(c.published,publishedMax);
 if(c.previous&&actual.some((v,j)=>v!==c.previous[j]))fail({...c,actual});
 Object.assign(c,{code,actual});
}
for(const input of invalid){const actual=run(input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({input,actual});}
assert.equal(sha(readFileSync(file)),hash);
const summary={hash,limit,counts,valid:cases.length,invalid:invalid.length,maxima,publishedMax};
writeFileSync('sgp4/unified-test-results.json',JSON.stringify({...summary,cases,invalid_inputs:invalid},null,2)+'\n');
console.log('PASS unified',summary);
