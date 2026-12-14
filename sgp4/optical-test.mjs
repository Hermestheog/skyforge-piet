// Independent reference grid. No assembler or production arithmetic imports.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {TLE,epoch,observe,day,sha,wrap} from './station-reference.mjs';
import {position,shadow} from './eclipse-reference.mjs';

const file='sgp4/optical.png',hash=sha(readFileSync(file));
const limits={edge_ms:1000,near_peak_ms:2000,deep_peak_ms:15000,peak_deg:0.02,
 az_deg:0.05,range_m:105,shift_hz:20,sun_deg:0.002};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const prior=JSON.parse(load('sgp4/station-test-results.json')).cases;
const packet=(name,offset,span,step,mask,floor,twilight,site=[35530000,-82840000,640,437000])=>{
 const a=prior.find(c=>c.name===name&&c.elapsed===0).input.split(/\r?\n/).slice(0,3);
 a[2]=new Date(Date.parse(a[2])+offset*1000).toISOString();
 return [...a,...site,span,step,mask,floor,twilight,''].join('\n');
};
const example=name=>load('examples/optical-'+name+'.txt');
const near=example('near'),deep=example('deep'),split=example('split');
const cases=[
 ['near',near],['deep',deep.replaceAll('\n','\r\n')],['split',split],
 ['dusk to mask',packet('deep 8195',-24100,8500,600,1000,30,-6000)],
 ['whole day',packet('deep 8195',-10000,86400,600,0,60,-6000)],
 ['multiple',packet('deep 8195',-25000,32800,600,0,60,-6000)],
 ['clipped',packet('deep 8195',120,15,60,0,5,-12000)],
 ['daylight only',packet('near 5',64800,60,60,0,10,-6000)],
 ['shadow only',packet('deep 8195',0,60,60,0,1,-6000)],
 ['penumbra only',packet('deep 8195',45,15,15,0,1,-6000)],
 ['too low',packet('near 6251',-65000,60,30,45000,10,-6000)],
 ['twilight exclusion',packet('deep 8195',6200,360,60,0,5,-18000)],
 ['twilight inclusion',packet('deep 8195',6200,360,60,0,5,0)],
 ['altitude only',packet('near 29238',6900,400,120,0,5,-6000)],
 ['nonresonant',packet('deep 4632',41000,2200,300,0,30,-6000,[-33868800,151209300,48,145800])]
];
const late=JSON.parse(load('sgp4/eclipse-test-results.json')).results.find(c=>c.name==='beyond solar validity').input;
const invalid=[
 ['empty',''],['checksum',near.replace('3985\n','3986\n')],
 ['missing twilight',near.trim().split('\n').slice(0,-1).join('\n')+'\n'],
 ['solar validity',late.trim()+'\n0\n1\n-6000\n'],
 ['orbit validity',packet('near 6251',86399,2,1,0,1,-6000)],
 ['backward decay',packet('near 29141',-86000,1,1,0,1,-6000)],
 ['decayed',packet('near 28872',3105,1,1,0,1,-6000)],
 ...[[600,60,0,5,-18001],[600,60,0,5,1],[60,60,0,5,'bad'],[2,1,0,2,0],
 [600,60,-1,5,-6000],[8641,600,0,1,-6000],[1,0,0,1,0]]
 .map(args=>['bounds '+args.join('/'),packet('near 6251',0,...args)])
];
function reference(input){
 const [a,b,date,...numbers]=input.trim().split(/\r?\n/);
 const site=numbers.slice(0,4).map(Number),end=+numbers[4]*1000;
 const mask=+numbers[6]/1000,twilight=+numbers[8]/1000;
 const tle=new TLE(a,b),start=Date.parse(date),base=epoch(tle);
 const blockers=new Set(),shadows=new Set();
 function look(t){
  const now=start+t,jd=now/day+2440587.5;
  const [p,v]=tle.getRV((now-base)/60000);assert.equal(tle.sgp4Error,0);
  const sun=position(jd),state=shadow(p,sun);
  const solar=observe([...sun.map(x=>x*1000),0,0,0],jd,site)[1];
  const [az,el,range,,dop]=observe([...p.map(x=>x*1000),...v.map(x=>x*1e6)],jd,site);
  const blocked=(el<mask?1:0)|(solar>twilight?2:0)|(state?4:0);
  return {az,el,range,dop,solar,state,blocked};
 }
 // Enumerate the intersection at 1 s, resolve changes to 1 ms and
 // search the neighborhood of the highest visible second at 10 ms.
 const passes=[];let event=null;
 for(let t=0;t<=end;t+=1000){
  const view=look(t);blockers.add(view.blocked);shadows.add(view.state);
  if(!view.blocked){
   if(!event)event={rise:t,peak:t,high:view.el};
   if(view.el>event.high){event.high=view.el;event.peak=t;}
  }
  if(event&&(view.blocked||t===end)){
   event.set=view.blocked?t-1000:t;
   passes.push(event);event=null;
  }
 }
 for(const e of passes){
  while(e.rise>0&&!look(e.rise-1).blocked)e.rise--;
  while(e.set<end&&!look(e.set+1).blocked)e.set++;
  e.startReason=e.rise?look(e.rise-1).blocked:0;
  e.endReason=e.set===end?0:look(e.set+1).blocked;
  e.clips=Number(e.rise===0)+2*Number(e.set===end);
  const check=t=>{const v=look(t);if(!v.blocked&&v.el>e.high){e.high=v.el;e.peak=t;}};
  const center=e.peak;
  for(let t=Math.max(e.rise,center-1000);t<=Math.min(e.set,center+1000);t+=10)check(t);
  check(e.rise);check(e.set);
 }
 return {passes,method:tle.rec.method==='n'?1:2,end,look,blockers:[...blockers],shadows:[...shadows]};
}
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
  if(c.name==='backward decay'||c.name==='decayed'){
   const [a,b,t]=c.input.split(/\r?\n/),tle=new TLE(a,b);
   tle.getRV((Date.parse(t)-epoch(tle))/60000);assert.equal(tle.sgp4Error,6);
  }
  return assert.deepEqual(c.actual,[[0,1,0,0,0,0,0]]);
 }
 const [zero,status,method,n,scans,short,total]=footer;
 const ref=reference(c.input);c.reference=ref;
 assert.equal(zero,0);assert.equal(status,ref.passes.length?0:2);
 assert.equal(method,ref.method);assert.equal(n,ref.passes.length);assert.equal(n,rows.length);
 assert.ok(scans>=2&&short>=0&&short<scans&&scans<=total);
 if(c.name==='split'){
  assert.deepEqual(ref.passes.map(e=>[e.startReason,e.endReason]),[[0,4],[4,0]]);
  assert.ok(ref.blockers.every(v=>v===0||v===4));
 }
 if(c.name==='multiple'||c.name==='whole day')assert.equal(n,2);
 if(c.name==='near')assert.deepEqual(rows[0].slice(-2),[1,4]);
 if(c.name==='deep')assert.deepEqual(rows[0].slice(-2),[4,2]);
 if(c.name==='dusk to mask')assert.deepEqual(rows[0].slice(-2),[2,1]);
 if(c.name==='altitude only')assert.deepEqual(rows[0].slice(-2),[1,1]);
 if(c.name==='penumbra only')assert.deepEqual(ref.shadows,[1]);
 if(c.name==='twilight inclusion'||c.name==='clipped')assert.equal(rows[0][1],3);
 const exclusion={'daylight only':2,'shadow only':4,'penumbra only':4,'too low':1,'twilight exclusion':2}[c.name];
 if(exclusion){assert.equal(n,0);assert.deepEqual(ref.blockers,[exclusion]);}
 if(['near','deep','split'].includes(c.name)){
  const expected=load('examples/optical-'+c.name+'.expected.txt');
  assert.equal(c.actual.map(row=>row.join(' ')).join('\n')+'\n',expected);
 }
 c.errors=[];
 for(const [i,row] of rows.entries()){
  assert.equal(row.length,16);
  const [index,clips,rise,peak,set,el,a,b,d,range,dop]=row,e=ref.passes[i];
  assert.equal(index,i+1);assert.equal(clips,e.clips);
  assert.ok(rise>=0&&rise<=peak&&peak<=set&&set<=ref.end&&(!i||rise>rows[i-1][4]));
  assert.deepEqual(row.slice(-2),[e.startReason,e.endReason]);
  const views=[rise,peak,set].map(ref.look);e.viewsAtReturnedTimes=views;
  assert.ok(views.every(v=>v.blocked===0),'excluded sample returned as eligible');
  const err={sun_deg:Math.max(...views.map((v,j)=>Math.abs(row[11+j]/1000-v.solar))),edge_ms:Math.max(Math.abs(rise-e.rise),Math.abs(set-e.set)),
   [method===1?'near_peak_ms':'deep_peak_ms']:Math.abs(peak-e.peak),peak_deg:Math.abs(el/1000-e.high),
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
  writeFileSync('.work/optical-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const errors=results.flatMap(c=>c.errors??[]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...errors.map(e=>e[k]??0))]));
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length,passes:errors.length};
writeFileSync('sgp4/optical-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS optical windows',summary);
