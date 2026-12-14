// Test only. Independent double precision Vallado algorithms 29 and 34.
// Pinned source, constants and test vectors are identified in ECLIPSE.md.
import assert from 'node:assert/strict';
import {TLE,epoch,day,observe} from './station-reference.mjs';
const rad=Math.PI/180,au=149597870.7,re=6378.1363,rs=696000;
const {sin,cos,acos,asin,atan,tan,hypot,sqrt,PI}=Math;
export function position(jd){
 const t=(jd-2451545)/36525;
 const m=rad*(357.528+35999.050957*t);
 const longitude=rad*(280.46+36000.771285*t+1.915*sin(m)+0.02*sin(2*m));
 const eps=rad*(23.439291-0.0130042*t);
 const r=au*(1.000140612-0.016708617*cos(m)-0.000139589*cos(2*m));
 return [r*cos(longitude),r*cos(eps)*sin(longitude),r*sin(eps)*sin(longitude)];
}
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const angle=x=>acos(Math.max(-1,Math.min(1,x)));
export function shadow(p,sun){
 if(dot(p,sun)>=0)return 0;
 const r=hypot(...p),a=angle(-dot(p,sun)/(r*hypot(...sun)));
 const axial=r*cos(a),vertical=r*sin(a);
 const pen=atan((rs+re)/au),umb=atan((rs-re)/au);
 if(vertical>tan(pen)*(re/sin(pen)+axial))return 0;
 return vertical<=tan(umb)*(re/sin(umb)-axial)?2:1;
}
// Independent projected-disc overlap at the cone model's fixed 1 AU.
// No straight-limb interpolation here.
function fraction(p,sun){
 const toSun=sun.map((x,i)=>x*au/hypot(...sun)-p[i]);
 const a=asin(rs/hypot(...toSun)),b=asin(re/hypot(...p));
 const d=angle(-dot(p,toSun)/(hypot(...p)*hypot(...toSun)));
 if(d>=a+b)return 1;
 if(d<=b-a)return 0;
 const x=(d*d+a*a-b*b)/(2*d);
 // Use a shared half-chord to avoid acos roundoff at tangency.
 const h=sqrt(Math.max(0,a*a-x*x));
 const overlap=a*a*Math.atan2(h,x)+b*b*Math.atan2(h,d-x)-d*h;
 return Math.max(0,Math.min(1,1-overlap/(PI*a*a)));
}
const example=position(2453827.5);
const errors=example.map((x,i)=>x-[146185999.5694296,28789948.690292876,12481485.206411356][i]);
assert.ok(hypot(...errors)<1e-5,JSON.stringify(errors));
const fixture=shadow([-41260.1818237031,8684.15782134066,0],[148470363.19330865,-9449738.11151353,-4096753.810182002]);
assert.equal(fixture,2);
export const fixtures={example,errors,fixture};
export function reference(packet){
 const [a,b,stamp,...nums]=packet.trim().split(/\r?\n/);
 const site=nums.slice(0,4).map(Number),start=Date.parse(stamp),tle=new TLE(a,b),base=epoch(tle);
 const end=+nums[4]*1000;
 function at(t,detail=true){
  const now=start+t,jd=now/day+2440587.5;
  const [p,v]=tle.getRV((now-base)/60000);
  assert.equal(tle.sgp4Error,0);
  const sun=position(jd),state=shadow(p,sun);
  if(!detail)return state;
  const sunEl=observe([...sun.map(x=>x*1000),0,0,0],jd,site)[1];
  const satEl=observe([...p.map(x=>x*1000),...v.map(x=>x*1e6)],jd,site)[1];
  return {state,sun,sunEl,satEl,lit:fraction(p,sun),candidate:Number(state===0&&sunEl<=-6&&satEl>=0)};
 }
 function events(){
  const times=[0];let prior=at(0,false);
  // Enumerate at 1 s and bisect each bracket to integer milliseconds.
  for(let t=1000;t<=end;t+=1000){
   const current=at(t,false);if(current===prior)continue;
   let lo=t-1000,hi=t;
   while(hi-lo>1){
    const mid=Math.floor((hi+lo)/2);
    if(at(mid,false)===prior)lo=mid;else hi=mid;
   }
   times.push(hi);prior=current;
  }
  return times.map(t=>({t,...at(t)}));
 }
 return {at,events,end,method:tle.rec.method==='n'?1:2};
}
