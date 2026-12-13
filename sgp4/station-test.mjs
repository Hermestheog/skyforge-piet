// Reference only. No production imports or host runtime corrections.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync('vendor/sgp4-reference/'+p),sha=x=>createHash('sha256').update(x).digest('hex');
for(const [p,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(p)),m.sha256);
const {TLE,SGP4}=runInNewContext(read('sgp4.js')+'\n({TLE,SGP4})');
// Vallado teme2ecef, site and rv2razel, independently evaluated in double
// precision. See STATION.md for pinned sources, fixture and omitted EOP terms.
const engine=new SGP4(),rad=Math.PI/180,day=86400000,file='sgp4/station.png';
const norm=Math.hypot,wrap=x=>(x+360)%360;
const limits={teme_m:100,teme_mm_s:100,az_deg:0.05,el_deg:0.02,range_m:105,rate_mm_s:500,doppler_hz:20};
function look(p,v,lat,lon,h,a=6378.137){
 const sl=Math.sin(lat),cl=Math.cos(lat),so=Math.sin(lon),co=Math.cos(lon);
 const f=1/298.257223563,e2=f*(2-f),N=a/Math.sqrt(1-e2*sl*sl);
 const site=[(N+h)*cl*co,(N+h)*cl*so,((1-e2)*N+h)*sl];
 const sez=([x,y,z])=>[sl*(co*x+so*y)-cl*z,co*y-so*x,cl*(co*x+so*y)+sl*z];
 const rho=sez(p.map((x,i)=>x-site[i])),vel=sez(v),range=norm(...rho);
 return [Math.atan2(rho[1],-rho[0]),Math.asin(rho[2]/range),range,rho.reduce((s,x,i)=>s+x*vel[i],0)/range];
}
// CelesTrak/fundamentals-of-astrodynamics 8605af60, TestAzEl fixture.
// Use its own 6378.1363 km radius only for this reference consistency check.
const fixture=look([-5225.545532658024,-3070.9865969614993,3501.8159870845006],
 [-5.373672578283977,-3.3021038634286506,4.020523711114683],39.007*rad,-104.883*rad,2.102,6378.1363);
const fixtureErrors=fixture.map((x,j)=>Math.abs(x-[-1.5639427896150881,-0.18973540227923288,4339.444884044615,3.1216042513457634][j]));
assert.ok(fixtureErrors.every(x=>x<1e-8),JSON.stringify(fixtureErrors));
function observe(state,jd,[lat,lon,h,kHz]){
 const angle=engine.gstime(jd),c=Math.cos(angle),s=Math.sin(angle);
 const rot=([x,y,z])=>[x*c+y*s,y*c-x*s,z];
 const p=rot(state.slice(0,3).map(x=>x/1000)),v=rot(state.slice(3).map(x=>x/1e6));
 v[0]+=7.292115e-5*p[1];v[1]-=7.292115e-5*p[0];
 const [az,el,r,dr]=look(p,v,lat*rad/1e6,lon*rad/1e6,h/1000);
 return [wrap(az/rad),el/rad,r*1000,dr*1e6,-dr*1e6*kHz/299792458,Number(el>=0)];
}
const sites=[[39007000,-104883000,2102,437000],[-33868800,151209300,48,145800],
 [0,0,0,0],[90000000,-180000000,-500,10000000],[-90000000,180000000,10000,2200000],
 [35530000,-82840000,640,1575420],[18540000,-72340000,50,2400000]];
const cases=[],invalid=[],maxima=Object.keys(limits).map(()=>0);
const input=(lines,stamp,site,sep='\n')=>[...lines,stamp,...site,''].join(sep);
const iso=t=>new Date(t).toISOString();
function epoch(tle){
 const {jdsatepoch,jdsatepochF}=tle.rec;
 return (jdsatepoch-2440587.5)*day+jdsatepochF*day;
}
function add(name,lines,delta,site,prior=null,whole=false){
 const tle=new TLE(...lines),start=epoch(tle);
 let utc=Math.round(start)+delta;if(whole)utc=Math.round(utc/1000)*1000;
 const stamp=whole?iso(utc).replace('.000Z','Z'):iso(utc);
 const [p,v]=tle.getRV((utc-start)/60000);assert.equal(tle.sgp4Error,0,name);
 const state=[...p.map(x=>x*1000),...v.map(x=>x*1e6)];
 const jd=utc/day+2440587.5,look=observe(state,jd,site);
 assert.ok([...state,...look].every(Number.isFinite));
 cases.push({name,input:input(lines,stamp,site,cases.length%2?'\r\n':'\n'),site,jd,
  elapsed:utc-Math.round(start),method:tle.rec.method==='n'?1:2,state,look,previous:prior?.actual,published:prior?.published});
}
const prior=JSON.parse(readFileSync('sgp4/tle-test-results.json')).cases;
const pair=c=>c.input.split(/\r?\n/).slice(0,2);
const near=pair(prior.find(x=>x.name==='near 6251')),deep=pair(prior.find(x=>x.name==='deep 8195'));
const geo=pair(prior.find(x=>x.name==='deep 24208'));
const stamps=[-86400000,-43200001,-1001,-501,-1,0,1,499,999,1234567,43200001,86399999,86400000];
for(const lines of [near,deep,geo]){
 for(const dt of stamps)add('fractional and boundaries',lines,dt,sites[cases.length%sites.length]);
 for(const dt of [-3600000,0,7200000])add('whole seconds',lines,dt,sites[0],null,true);
 if(lines!==near)for(const dt of [-172800000,-129599999,172800000])add('deep limits',lines,dt,sites[2]);
}
const dated=(lines,epochField)=>{
 const first=lines[0].slice(0,18)+epochField+lines[0].slice(32,68);
 return [first+[...first].reduce((s,c)=>s+(c==='-'?1:+c||0),0)%10,lines[1]];
};
for(const date of ['57001.00000000','56366.99999999','99365.99999999','00060.00000000','24060.50000000','23001.00000000'])
 for(const dt of [-1,0,1])add('calendar '+date,dated(deep,date),dt,sites[1]);
for(const c of prior.filter(x=>x.published)){
 const t=Number(c.input.trim().split(/\r?\n/)[2]);
 add(c.name,pair(c),t*1000,sites[cases.length%sites.length],c);
}
assert.equal(cases.filter(c=>c.previous).length,421);
const reject=(name,packet)=>invalid.push({name,input:packet});
const datePair=dated(near,'00060.00000000'),stamp='2000-02-29T00:00:00.000Z';
for(const bad of ['2001-02-29','2000-02-30','2000-04-31','2000-00-10','2000-13-01','2000-01-00','1955-01-01','2058-01-01'])
 reject(bad,input(datePair,bad+stamp.slice(10),sites[0]));
// Keep the invalid day close to the epoch so the window cannot mask a calendar error.
for(const [bad,field] of [['2001-02-29','01060.00000000'],['2000-02-30','00061.00000000'],
 ['2000-04-31','00122.00000000'],['2000-01-00','00001.00000000']])
 reject('calendar only '+bad,input(dated(near,field),bad+stamp.slice(10),sites[0]));
for(const t of ['24:00:00Z','12:60:00Z','12:59:60Z','00:00:00.00Z','00:00:00.0000Z','00:00:00+00:00','00:00:00z','00:00:00','0a:00:00Z','00:00:00.0X0Z'])
 reject(t,input(datePair,stamp.slice(0,11)+t,sites[0]));
for(const k of [4,7,10,13,16,19,23])reject('separator '+k,input(datePair,stamp.slice(0,k)+' '+stamp.slice(k+1),sites[0]));
for(const [i,values] of [[0,[-90000001,90000001]],[1,[-180000001,180000001]],[2,[-501,10001]],[3,[-1,10000001]]]){
 for(const v of [...values,'bad']){const s=[...sites[0]];s[i]=v;reject('field '+i,input(datePair,stamp,s));}
 reject('EOF '+i,input(datePair,stamp,sites[0].slice(0,i)));
}
for(const lines of [near,deep])for(const sign of [-1,1])
 reject('out of window',input(lines,iso(Math.round(epoch(new TLE(...lines)))+sign*((lines===near?1:2)*day+1)),sites[0]));
reject('checksum',input([near[0].slice(0,68)+'6',near[1]],iso(Math.round(epoch(new TLE(...near)))),sites[0]));
reject('missing timestamp',near.join('\n')+'\n');
const hash=sha(readFileSync(file));
function fail(data){
 mkdirSync('.work',{recursive:true});writeFileSync('.work/station-failure.json',JSON.stringify({hash,limits,...data},null,2));
 throw Error(JSON.stringify(data).slice(0,1600));
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==15||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of cases){
 const actual=run(c.input),[status,method,elapsed]=actual,state=actual.slice(3,9);
 if(status||method!==c.method||elapsed!==c.elapsed||c.previous?.some((x,j)=>x!==state[j]))fail({...c,actual});
 const errors=[0,3].map(k=>norm(...state.slice(k,k+3).map((v,j)=>v-c.state[k+j])));
 if(c.published){
  c.publishedErrors=[0,3].map(k=>norm(...state.slice(k,k+3).map((v,j)=>v-c.published[k+j])));
  if(c.publishedErrors[0]>limits.teme_m||c.publishedErrors[1]>limits.teme_mm_s)fail({...c,actual});
 }
 const [az,el,r,dr,dop,visible]=actual.slice(9);
 errors.push(Math.abs(wrap(az/1000-c.look[0]+180)-180),Math.abs(el/1000-c.look[1]),Math.abs(r-c.look[2]),Math.abs(dr-c.look[3]),Math.abs(dop-c.look[4]));
 if(visible!==c.look[5]||az<0||az>=360000||!errors.every((x,j)=>x<=Object.values(limits)[j]))fail({...c,actual,errors});
 errors.forEach((x,j)=>maxima[j]=Math.max(maxima[j],x));Object.assign(c,{actual,errors});
}
for(const c of invalid){const actual=run(c.input);if(actual[0]!==1||actual.slice(1).some(Boolean))fail({...c,actual});}
for(const type of ['near','deep']){
 const path='examples/station-'+type;
 const packet=readFileSync(path+'.txt','utf8').replaceAll('\r','');
 const c=cases.find(x=>x.input.replaceAll('\r','')===packet);
 assert.equal(c.actual.join(' '),readFileSync(path+'.expected.txt','utf8').trim());
}
assert.equal(sha(readFileSync(file)),hash);
const summary={hash,limits,maxima,valid:cases.length,invalid:invalid.length,visible:cases.filter(x=>x.look[5]).length,fixtureErrors};
assert.ok(summary.visible&&summary.visible<cases.length);
writeFileSync('sgp4/station-test-results.json',JSON.stringify({...summary,cases,invalid_inputs:invalid},null,2)+'\n');
console.log('PASS station',summary);
