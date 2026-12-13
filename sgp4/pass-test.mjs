// Independent dense UTC scan using the pinned Vallado port and station reference.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {TLE,epoch,observe,day,sha,wrap} from './station-reference.mjs';

const file='sgp4/pass.png',hash=sha(readFileSync(file));
const limits={edge_ms:1000,near_peak_ms:2000,deep_peak_ms:15000,peak_deg:0.02,
 az_deg:0.05,range_m:105,shift_hz:20};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const near=load('examples/pass-near.txt'),deep=load('examples/pass-deep.txt');
function packet(type,dt,span,step,mask=0){
 const lines=load('examples/station-'+type+'.txt').trim().split('\n');
 lines[2]=new Date(Date.parse(lines[2])+dt*1000).toISOString();
 return [...lines,span,step,mask,''].join('\n');
}
const orbit=(name,site)=>{
 const c=JSON.parse(load('sgp4/station-test-results.json')).cases.find(x=>x.name===name&&x.elapsed===0);
 return [...c.input.split(/\r?\n/).slice(0,3),...site,2,1,0,''].join('\n');
};
const cases=[
 ['near complete',near],['deep complete',deep.replaceAll('\n','\r\n')],
 ['already up',packet('near',700,500,60)],['still up',packet('near',-800,300,60)],
 ['both clipped',packet('deep',0,5,60)],['masked',packet('near',0,301,100,89000)],
 ['deep below',packet('deep',-3600,300,100)],['nonzero mask',packet('near',-510,900,75,40000)],
 ['multiple passes',packet('near',-900,12000,180)],
 ['last partial step',packet('near',-750,100,60)],
 ['cross midnight',packet('deep',-28800,300,100,89000)],
 ['single visible sample',packet('near',-900,1500,400,40000)],
 ['exact near end',packet('near',21599,1,1,89000)],
 ['exact deep end',packet('deep',172799,1,1,89000)],
 ['synchronous',orbit('deep 24208',[0,75000000,0,437000])],
 ['nonresonant',orbit('deep 4632',[-33868800,151209300,48,145800])]
];
const invalid=[
 ['empty',''],['checksum',near.replace('4753\n','4754\n')],['missing mask',near.trim().split('\n').slice(0,-1).join('\n')+'\n'],
 ['near end',packet('near',21599,2,1)],['deep end',packet('deep',172800,1,1)],
 ...[[0,1,0],[86401,60,0],[30,0,0],[30,601,0],[30,1,-1],[30,1,89001],[1441,1,0],[30,'bad',0]]
 .map(a=>['bounds '+a.join('/'),packet('near',0,...a)])];
function reference(input){
 const [a,b,date,...numbers]=input.trim().split(/\r?\n/);
 const site=numbers.slice(0,4).map(Number),end=+numbers[4]*1000,mask=+numbers[6]/1000;
 const tle=new TLE(a,b),t0=Date.parse(date),start=epoch(tle);
 function look(t){
  const now=t0+t,[p,v]=tle.getRV((now-start)/60000);
  assert.equal(tle.sgp4Error,0);
  return observe([...p.map(x=>x*1000),...v.map(x=>x*1e6)],now/day+2440587.5,site);
 }
 const visible=t=>look(t)[1]>=mask;
 // One-second sampling independent of the requested Piet stride. Resolve
 // crossings to 1 ms and exhaustively scan the peak neighborhood at 10 ms.
 let rise=null,set=null,peak=null,high=-Infinity,clips=0;
 for(let t=0;t<=end;t+=1000){
  const el=look(t)[1];
  if(el>=mask){
   if(rise===null){
    rise=t;if(!t)clips|=1;
    while(rise>0&&visible(rise-1))rise--;
   }
   if(el>high){peak=t;high=el;}
   if(t===end){set=end;clips|=2;}
  }else if(rise!==null){
   set=t-1;while(!visible(set))set--;break;
  }
 }
 const method=tle.rec.method==='n'?1:2;
 if(rise===null)return {method,found:false};
 const center=peak;
 for(let t=Math.max(rise,center-1000);t<=Math.min(set,center+1000);t+=10){
  const el=look(t)[1];if(el>high){peak=t;high=el;}
 }
 for(const t of [rise,set]){const el=look(t)[1];if(el>high){peak=t;high=el;}}
 return {method,found:true,clips,rise,peak,set,high,look};
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:360000});
 assert.ifError(p.error);assert.equal(p.status,0);assert.equal(p.stderr,'');
 const tokens=p.stdout.trim().split(/\s+/);
 assert.equal(tokens.length,13,p.stdout);assert.ok(tokens.every(x=>/^-?\d+$/.test(x)&&Number.isSafeInteger(+x)));
 return tokens.map(Number);
}
function verify(c){
 const [status,method,clips,rise,peak,set,el,a,b,d,range,dop,n]=c.actual;
 if(c.invalid)return assert.deepEqual(c.actual,[1,...Array(12).fill(0)]);
 const ref=reference(c.input);c.reference=ref;
 assert.equal(method,ref.method);assert.ok(n>=2&&n<1600);
 assert.equal(status,ref.found?0:2);
 if(!ref.found)return assert.ok(c.actual.slice(2,-1).every(x=>x===0));
 assert.equal(clips,ref.clips);assert.ok(0<=rise&&rise<=peak&&peak<=set);
 const views=[rise,peak,set].map(ref.look);c.viewsAtReturnedTimes=views;
 const err=c.errors={edge_ms:Math.max(Math.abs(rise-ref.rise),Math.abs(set-ref.set)),
  [method===1?'near_peak_ms':'deep_peak_ms']:Math.abs(peak-ref.peak),
  peak_deg:Math.abs(el/1000-ref.high),
  az_deg:Math.max(...[a,b,d].map((x,i)=>Math.abs(wrap(x/1000-views[i][0]+180)-180))),
  range_m:Math.abs(range-views[1][2]),shift_hz:Math.abs(dop-views[1][4])};
 for(const [k,v] of Object.entries(err))assert.ok(v<=limits[k],k+' '+v);
}
const results=[];
for(const [name,input] of [...cases,...invalid]){
 const c={name,input,invalid:results.length>=cases.length};
 try{
  c.actual=run(input);verify(c);
  if(name.endsWith(' complete')){
   const path='examples/pass-'+name.split(' ')[0]+'.expected.txt';
   assert.equal(c.actual.join(' '),load(path).trim());
  }
  results.push(c);
  console.log(name,c.actual.join(' '));
 }catch(e){
  mkdirSync('.work',{recursive:true});
  writeFileSync('.work/pass-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...results.map(c=>c.errors?.[k]??0))]));
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length};
writeFileSync('sgp4/pass-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS satellite passes',summary);
