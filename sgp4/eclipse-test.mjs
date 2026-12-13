import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {sha} from './station-reference.mjs';
import {fixtures,reference} from './eclipse-reference.mjs';

const file='sgp4/eclipse.png',hash=sha(readFileSync(file));
const limits={contact_ms:250,sun_vector_km:50,sun_deg:0.002,satellite_deg:0.02,illuminated_fraction:0.02};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const prior=JSON.parse(load('sgp4/station-test-results.json')).cases;
const near=load('examples/eclipse-near.txt'),deep=load('examples/eclipse-deep.txt');
const packet=(name,offset,span=0,step=60,site=[35530000,-82840000,640,0],date=null)=>{
 const lines=prior.find(x=>x.name===name&&x.elapsed===0).input.split(/\r?\n/).slice(0,3);
 if(date){
  const year=+date.slice(0,4),start=Date.parse(date+'T00:00:00Z');
  const ordinal=(start-Date.UTC(year,0,1))/86400000+1;
  const first=lines[0].slice(0,18)+date.slice(2,4)+String(ordinal).padStart(3,'0')+'.00000000'+lines[0].slice(32,68);
  lines[0]=first+[...first].reduce((s,c)=>s+(c==='-'?1:+c||0),0)%10;
  lines[2]=new Date(start).toISOString();
 }
 lines[2]=new Date(Date.parse(lines[2])+offset).toISOString();
 return [...lines,...site,span,step,''].join('\n');
};
const events=reference(near).events();
const middle=(a,b)=>Math.floor((events[a].t+events[b].t)/2);
const cases=[
 ['grazing penumbra',packet('near 29238',3000000,600,600,undefined,'2006-01-08')],
 ['grazing full eclipse',packet('near 88888',3360000,600,600,undefined,'2006-04-07')],
 ['equinoctial synchronous',packet('deep 24208',21600000,4500,600,undefined,'2006-03-20')],
 ['near example',near],['deep example',deep.replaceAll('\n','\r\n')],
 ['mid ingress',packet('near 6251',2100000+middle(1,2))],
 ['mid egress',packet('near 6251',2100000+middle(3,4))],
 ['umbra instant',packet('near 6251',3000000)],
 ['night candidate',packet('deep 8195',90000)],
 ['before J2000',packet('near 88888',0,1500,180)],
 ['two eclipses',packet('near 6251',2050000,8250,300)],
 ['deep entry',packet('deep 8195',41000000,200,200)],
 ['nonresonant',packet('deep 4632',0,60,60)],
 ['synchronous',packet('deep 24208',0,600,300)],
 ['north pole',packet('near 5',0,0,1,[90000000,180000000,10000,0])],
 ['south pole',packet('near 5',0,0,1,[-90000000,-180000000,-500,0])],
 ['Vallado Example 5-1',packet('near 6251',0,0,1,undefined,'2006-04-02')],
 ['J2000 noon',packet('near 6251',43200000,0,1,undefined,'2000-01-01')],
 ['year rollover',packet('near 6251',-30000,60,60,undefined,'2000-01-01')],
 ['last supported second',packet('near 6251',86399000,0,1,undefined,'2050-12-31')],
 ['early TLE',packet('near 6251',0,0,1,undefined,'1957-01-01')]
];
const invalid=[
 ['empty',''],['missing step',near.trim().split('\n').slice(0,-1).join('\n')+'\n'],
 ['checksum',near.replace('3985\n','3986\n')],
 ['beyond solar validity',packet('near 6251',86399000,1,1,undefined,'2050-12-31')],
 ['outside orbit domain',packet('near 6251',86399000,2,1)],
 ...[[-1,1],[86401,60],[8641,1],[60,0],[1,601],[1,'bad']].map(x=>['bounds '+x.join('/'),packet('near 6251',0,...x)]),
 ['decay',packet('near 28872',3000000,120,120)]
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
 if(c.invalid){
  if(c.name==='decay'){
   const ref=reference(c.input);
   assert.throws(()=>ref.at(120000),e=>e.actual===6);
   assert.equal(rows.length,1);
  }else assert.equal(rows.length,0);
  return assert.deepEqual(footer,[0,1,0,0,0,0,0]);
 }
 const ref=reference(c.input),expected=ref.events();c.reference=expected;
 assert.equal(rows.length,expected.length);
 assert.deepEqual(footer,[0,0,ref.method,rows.length,ref.at(ref.end).state,footer[5],ref.end]);
 assert.ok(footer[5]>=rows.length);c.errors=[];
 if(c.name==='near example')assert.deepEqual(expected.map(e=>e.state),[0,1,2,1,0]);
 if(c.name==='deep example')assert.deepEqual(expected.map(e=>e.state),[2,1,0]);
 if(c.name==='grazing penumbra')assert.deepEqual(expected.map(e=>e.state),[0,1,0]);
 if(c.name==='grazing full eclipse'||c.name==='equinoctial synchronous')
  assert.deepEqual(expected.map(e=>e.state),[0,1,2,1,0]);
 const example={'near example':'near','deep example':'deep','grazing penumbra':'grazing','mid ingress':'instant'}[c.name];
 if(example){
  const path='examples/eclipse-'+example;
  assert.equal(c.input.replaceAll('\r',''),load(path+'.txt'));
  assert.equal(c.actual.map(row=>row.join(' ')).join('\n')+'\n',load(path+'.expected.txt'));
 }
 if(c.name==='two eclipses')assert.equal(rows.length,9);
 if(c.name==='night candidate')assert.equal(rows[0][6],1);
 if(c.name.startsWith('mid '))assert.ok(Math.abs(rows[0][3]-500)<50);
 if(c.name==='Vallado Example 5-1')assert.deepEqual(expected[0].sun,fixtures.example);
 for(const [i,row] of rows.entries()){
  assert.equal(row.length,10);const [index,t,state,light,solar,sat,optical,...xyz]=row,e=expected[i];
  assert.equal(index,i+1);assert.equal(state,e.state);assert.ok(i?t>rows[i-1][1]&&t<=ref.end:t===0);
  const actualTime=ref.at(t);e.atOutput=actualTime;
  assert.equal(optical,actualTime.candidate);
  assert.ok(light>=0&&light<=1000);
  if(state!==1)assert.equal(light,state===0?1000:0);
  const err={contact_ms:Math.abs(t-e.t),sun_vector_km:Math.hypot(...xyz.map((x,j)=>x-actualTime.sun[j])),
   sun_deg:Math.abs(solar/1000-actualTime.sunEl),satellite_deg:Math.abs(sat/1000-actualTime.satEl),
   illuminated_fraction:Math.abs(light/1000-actualTime.lit)};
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
  writeFileSync('.work/eclipse-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const errors=results.flatMap(c=>c.errors??[]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...errors.map(e=>e[k]))]));
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length,contacts:errors.length-cases.length,fixtures};
writeFileSync('sgp4/eclipse-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS solar and eclipse',summary);
