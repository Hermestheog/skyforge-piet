import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {sha} from './station-reference.mjs';
import {angleBetween,lunarVector,ofDate} from './moon-reference.mjs';
const url='https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%27301%27&CENTER=%27500%40399%27&MAKE_EPHEM=YES&OBJ_DATA=NO&EPHEM_TYPE=VECTORS&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&VEC_TABLE=1&OUT_UNITS=KM-S&CSV_FORMAT=YES&TIME_TYPE=UT&START_TIME=1957-01-01&STOP_TIME=2050-12-31&STEP_SIZE=%2737%20d%27';
const raw=gunzipSync(readFileSync('sgp4/horizons-moon.txt.gz')),sourceHash=sha(raw);
assert.equal(sourceHash,'c68c20e5d3b201e562fa5ed89b9136630899bda82706c93e5e9a895c515bbbc4');
const lines=raw.toString().split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/);
assert.equal(lines.length,928);
const file='sgp4/moon.png',hash=sha(readFileSync(file));
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:30000});
 assert.ifError(p.error);assert.equal(p.status,0);assert.equal(p.stderr,'');
 const row=p.stdout.trim().split(/\s+/).map(Number);
 assert.ok(row.length===4&&row.every(Number.isSafeInteger));return row;
}
const limits={vallado_km:2,jpl_deg:.6,jpl_range_km:3000,jpl_vector_km:5000};
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const results=[];
function check(days,ms,icrf){
 const jd=2451544.5+days+ms/86400000;
 const actual=run(days+'\n'+ms+'\n'),xyz=actual.slice(1).map(x=>x/1000);
 assert.equal(actual[0],0);
 const vallado=lunarVector(jd),errors={vallado_km:dist(xyz,vallado)};
 if(icrf){
  const jpl=ofDate(icrf,jd);
  Object.assign(errors,{jpl_deg:angleBetween(xyz,jpl),jpl_range_km:Math.abs(Math.hypot(...xyz)-Math.hypot(...jpl)),jpl_vector_km:dist(xyz,jpl)});
 }
 const row={days,ms,actual,vallado,icrf,errors};
 for(const [k,e] of Object.entries(errors))assert.ok(e<=limits[k],JSON.stringify(row));
 results.push(row);
}
for(const [i,line] of lines.entries()){
 const [jd,,x,y,z]=line.split(',').map(Number);
 assert.equal(jd,2435839.5+37*i);check(jd-2451544.5,0,[x,y,z]);
}
for(const pair of [[-36525,0],[-1,86399999],[0,43200000],[2367,6810278],[36525,86399999]])check(...pair);
const invalid=['','1','bad\n0','0\nbad','-36526\n0','36526\n0','0\n-1','0\n86400000'];
for(const input of invalid)assert.deepEqual(run(input+'\n'),[1,0,0,0]);
const maxima=Object.fromEntries(Object.keys(limits).map(k=>[k,Math.max(...results.map(r=>r.errors[k]??0))]));
const summary={url,sourceHash,hash,limits,maxima,jpl:lines.length,valid:results.length,invalid};
writeFileSync('sgp4/moon-test-results.json',JSON.stringify({...summary,results},null,2)+'\n');
console.log('PASS Moon vectors',summary);
