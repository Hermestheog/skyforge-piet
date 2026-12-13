// Reference only. No production imports or host runtime corrections.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync('vendor/sgp4-reference/'+p),sha=x=>createHash('sha256').update(x).digest('hex');
for(const [p,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(p)),m.sha256);
const {TLE,SGP4}=runInNewContext(read('sgp4.js')+'\n({TLE,SGP4})');
// Vallado teme2ecef, site and rv2razel, independently evaluated in double
// precision. See STATION.md for pinned sources, fixture and omitted EOP terms.
const engine=new SGP4(),rad=Math.PI/180,day=86400000;
const norm=Math.hypot,wrap=x=>(x+360)%360;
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
function epoch(tle){
 const {jdsatepoch,jdsatepochF}=tle.rec;
 return (jdsatepoch-2440587.5)*day+jdsatepochF*day;
}
export {TLE,day,epoch,fixtureErrors,norm,observe,sha,wrap};
