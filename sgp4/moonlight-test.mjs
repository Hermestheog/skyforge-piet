// Independent photometry and dense window comparison for the executable PNG.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {sha,wrap} from './station-reference.mjs';
import {reference} from './moonlight-reference.mjs';

import {gunzipSync} from 'node:zlib';
import {ofDate,angleBetween} from './moon-reference.mjs';
const url='https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%27301%27&CENTER=%27500%40399%27&MAKE_EPHEM=YES&OBJ_DATA=NO&EPHEM_TYPE=VECTORS&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&VEC_TABLE=1&OUT_UNITS=KM-S&CSV_FORMAT=YES&TIME_TYPE=UT&TLIST=%272453036.901502014%27%20%272453036.901541273%27%20%272453814.752777778%27%20%272453814.798472326%27%20%272453814.801545775%27%20%272453911.578822662%27%20%272453911.833716944%27';
const raw=gunzipSync(readFileSync('sgp4/horizons-peaks.txt.gz')),sourceHash=sha(raw);
assert.equal(sourceHash,'82b406cb3b800082d2d3e58dc07c93b693546495890faa833223a491150040da');
const vectors=raw.toString().split('$SOE')[1].split('$EOE')[0].trim().split(/\r?\n/).map(line=>{
 const [jd,,x,y,z]=line.split(',').map(Number);
 return {jd,xyz:ofDate([x,y,z],jd)};
});
const epochs=new Set();
const file='sgp4/moonlight.png',hash=sha(readFileSync(file));
const limits={edge_ms:1000,near_peak_ms:2000,deep_peak_ms:15000,peak_deg:0.02,
 az_deg:0.05,range_m:105,shift_hz:20,sun_deg:0.002,mag:0.003,phase_deg:0.01,loss_mag:0.002,brightest_mag:0.003,moon_km:2,moon_az_deg:.005,moon_el_deg:.003,lit_permille:.51,sep_deg:.006,jpl_deg:.6,jpl_vector_km:5000};
const load=p=>readFileSync(p,'utf8').replaceAll('\r','');
const example=name=>load('examples/moonlight-'+name+'.txt');
const previous=JSON.parse(load('sgp4/magnitude-test-results.json')).results;
const packet=(name,lit,sep)=>previous.find(x=>x.name===name).input+lit+'\n'+sep+'\n';
const cases=[
 ['near',example('near')],['nonresonant',example('nonresonant').replaceAll('\n','\r\n')],['split',example('split')],
 ['disabled',packet('split',0,0)],['dim',packet('nonresonant',800,180000)],
 ['blocked',packet('nonresonant',500,60000)],['illumination edge',packet('split',747,180000)],
 ['deep',packet('both clipped',1000,180000)],['daylight only',packet('daylight only',0,0)],
 ['too faint',packet('too faint',0,0)]
];
const invalid=[
 ['empty',''],['checksum',example('near').replace('3985\n','3986\n')],
 ...[15,16].map(i=>['EOF '+i,example('near').split('\n').slice(0,i).join('\n')+'\n']),
 ...[[-1,0],[1001,0],[0,-1],[0,180001],['bad',0],[0,'bad']].map(args=>['bounds '+args.join('/'),packet('near',...args)])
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
 assert.equal(footer.length,7);
 if(c.invalid){
  return assert.deepEqual(c.actual,[[0,1,0,0,0,0,0]]);
 }
 const [zero,status,method,n,scans,short,total]=footer;
 const ref=reference(c.input);c.reference=ref;
 assert.equal(zero,0);assert.equal(status,ref.passes.length?0:2);
 assert.equal(method,ref.method);assert.equal(n,ref.passes.length);assert.equal(n,rows.length);
 assert.ok(scans>=2&&short>=0&&short<scans&&scans<=total);
 if(['near','nonresonant','split'].includes(c.name)){
  assert.equal(c.actual.map(row=>row.join(' ')).join('\n')+'\n',load('examples/moonlight-'+c.name+'.expected.txt'));
 }
 const unchanged={near:'near',disabled:'split',dim:'nonresonant',deep:'both clipped'}[c.name];
 if(unchanged)assert.deepEqual(c.actual.map(row=>row.slice(0,21)),previous.find(x=>x.name===unchanged).actual);
 if(c.name==='nonresonant'||c.name==='illumination edge')assert.equal(rows[0][14],16);
 if(c.name==='split'){assert.equal(n,2);assert.equal(rows[1][15],16);}
 if(c.name==='blocked')assert.equal(n,0);
 c.errors=[];
 for(const [i,row] of rows.entries()){
  assert.equal(row.length,30);
  assert.ok(row[17]<=Math.min(row[16],row[18]));
  assert.ok(row[19]>=0&&row[19]<=180000&&row[20]>=0);
  const [index,clips,rise,peak,set,el,a,b,d,range,dop]=row,e=ref.passes[i];
  assert.equal(index,i+1);assert.equal(clips,e.clips);
  assert.ok(rise>=0&&rise<=peak&&peak<=set&&set<=ref.end&&(!i||rise>rows[i-1][4]));
  assert.deepEqual(row.slice(14,16),[e.startReason,e.endReason]);
  const views=[rise,peak,set].map(ref.look);e.viewsAtReturnedTimes=views;
  assert.ok(views.every(v=>v.blocked===0),'excluded sample returned as eligible');
  const m=views[1];
  const jd=(Date.parse(c.input.split(/\r?\n/)[2])+peak)/86400000+2440587.5;
  const target=vectors.find(v=>Math.abs(v.jd-jd)<1e-8);
  assert.ok(target,'missing Horizons epoch '+jd);epochs.add(target.jd);
  const piet=row.slice(21,24).map(x=>x/1000);
  const err={jpl_deg:angleBetween(piet,target.xyz),jpl_vector_km:Math.hypot(...piet.map((x,j)=>x-target.xyz[j])),
   moon_km:Math.hypot(...m.moon.map((x,j)=>x-row[21+j]/1000)),
   moon_az_deg:Math.abs(wrap(row[24]/1000-m.moonAz+180)-180),moon_el_deg:Math.abs(row[25]/1000-m.moonEl),
   lit_permille:Math.abs(row[26]-m.lit),sep_deg:Math.max(...views.map((v,j)=>Math.abs(row[27+j]/1000-v.sep))),
   mag:Math.max(...views.map((v,j)=>Math.abs(row[16+j]/1000-v.mag))),
   phase_deg:Math.abs(row[19]/1000-views[1].phase),loss_mag:Math.abs(row[20]/1000-views[1].loss),
   brightest_mag:Math.abs(row[17]/1000-e.brightest),sun_deg:Math.max(...views.map((v,j)=>Math.abs(row[11+j]/1000-v.solar))),edge_ms:Math.max(Math.abs(rise-e.rise),Math.abs(set-e.set)),
   [method===1?'near_peak_ms':'deep_peak_ms']:Math.abs(peak-e.peak),peak_deg:Math.abs(el/1000-views[1].el),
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
  writeFileSync('.work/moonlight-failure.json',JSON.stringify({hash,limits,...c,error:e.message},null,2));
  throw e;
 }
}
assert.equal(sha(readFileSync(file)),hash);
const errors=results.flatMap(c=>c.errors??[]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...errors.map(e=>e[k]??0))]));
assert.equal(epochs.size,7);
const summary={url,sourceHash,hash,limits,maxima,valid:cases.length,invalid:invalid.length,passes:errors.length};
writeFileSync('sgp4/moonlight-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS moonlight windows',summary);
