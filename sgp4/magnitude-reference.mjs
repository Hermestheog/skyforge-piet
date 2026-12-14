// Test only. Solve the observer-Sun-satellite triangle in floating point.
import assert from 'node:assert/strict';
import {TLE,epoch,day,observe} from './station-reference.mjs';
import {position,shadow} from './eclipse-reference.mjs';
const {sin,cos,acos,log10,PI}=Math,rad=PI/180,au=149597870700;
const air=x=>(1.002432*x*x+0.148386*x+0.0096467)/(x**3+0.149864*x*x+0.0102963*x+0.000303978);
function apparent(standard,range,sunDistance,phase,loss){
 const phi=(sin(phase)+(PI-phase)*cos(phase))/PI;
 return standard+5*log10(range/1e6*sunDistance/au)-2.5*log10(Math.max(1e-30,phi))+loss;
}
assert.equal(apparent(3,1e6,au,0,0),3);
assert.ok(Math.abs(apparent(0,1e6,au,PI/2,0)-2.5*log10(PI))<1e-12);
assert.ok(Math.abs(apparent(0,2e6,au,0,0)-1.505149978319906)<1e-12);
export function reference(input,sky){
 const [a,b,date,...fields]=input.trim().split(/\r?\n/);
 const nums=fields.map(Number),site=nums.slice(0,4),end=nums[4]*1000;
 const [mask,,twilight,standard,k,limit]=nums.slice(6).map(v=>v/1000);
 const tle=new TLE(a,b),start=Date.parse(date),base=epoch(tle);
 function look(t){
  const now=start+t,jd=now/day+2440587.5;
  const [p,v]=tle.getRV((now-base)/60000);assert.equal(tle.sgp4Error,0);
  const sun=position(jd),state=shadow(p,sun);
  const [sunAz,solar,D]=observe([...sun.map(x=>x*1000),0,0,0],jd,site);
  const [az,el,range,,dop]=observe([...p.map(x=>x*1000),...v.map(x=>x*1e6)],jd,site);
  const separation=sin(el*rad)*sin(solar*rad)+cos(el*rad)*cos(solar*rad)*cos((az-sunAz)*rad);
  const sunDistance=Math.sqrt(D*D+range*range-2*range*D*separation);
  const phase=acos(Math.min(1,Math.max(-1,(range-D*separation)/sunDistance)));
  const loss=k*air(Math.max(0,sin(el*rad)));
  const mag=apparent(standard,range,sunDistance,phase,loss);
  const geometry=(el<mask?1:0)|(solar>twilight?2:0)|(state?4:0);
  const view={az,el,range,dop,solar,state,loss,mag,phase:phase/rad,blocked:geometry||(mag>limit?8:0)};
  if(sky)sky(view,jd,site,sun);
  return view;
 }
 const passes=[];let event=null;
 for(let t=0;t<=end;t+=1000){
  const view=look(t);
  if(!view.blocked){
   if(!event)event={rise:t,peak:t,brightest:view.mag};
   if(view.mag<event.brightest){event.brightest=view.mag;event.peak=t;}
  }
  if(event&&(view.blocked||t===end)){
   event.set=view.blocked?t-1000:t;passes.push(event);event=null;
  }
 }
 for(const e of passes){
  while(e.rise>0&&!look(e.rise-1).blocked)e.rise--;
  while(e.set<end&&!look(e.set+1).blocked)e.set++;
  e.startReason=e.rise?look(e.rise-1).blocked:0;
  e.endReason=e.set===end?0:look(e.set+1).blocked;
  e.clips=Number(e.rise===0)+2*Number(e.set===end);
  const check=t=>{const v=look(t);if(!v.blocked&&v.mag<e.brightest){e.brightest=v.mag;e.peak=t;}};
  const center=e.peak;
  for(let t=Math.max(e.rise,center-1000);t<=Math.min(e.set,center+1000);t+=10)check(t);
  check(e.rise);check(e.set);
 }
 return {passes,method:tle.rec.method==='n'?1:2,end,look};
}
