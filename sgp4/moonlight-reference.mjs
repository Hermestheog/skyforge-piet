// Reference only. Solve the Sun-Moon-site triangle from observed distances.
import {reference as brightness} from './magnitude-reference.mjs';
import {lunarVector} from './moon-reference.mjs';
import {observe} from './station-reference.mjs';
const rad=Math.PI/180,{hypot,sin,cos,acos}=Math;
export function reference(input){
 const [threshold,clearance]=input.trim().split(/\r?\n/).slice(-2).map(Number);
 return brightness(input,(view,jd,site,sun)=>{
  const moon=lunarVector(jd);
  const sky=p=>observe([...p.map(x=>x*1000),0,0,0],jd,site);
  const [moonAz,moonEl,r]=sky(moon),D=sky(sun)[2],d=1000*hypot(...sun.map((x,i)=>x-moon[i]));
  const lit=500*(1+(d*d+r*r-D*D)/(2*d*r));
  const dot=sin(view.el*rad)*sin(moonEl*rad)+cos(view.el*rad)*cos(moonEl*rad)*cos((moonAz-view.az)*rad);
  const sep=acos(Math.max(-1,Math.min(1,dot)))/rad;
  if(!view.blocked&&moonEl>=0&&lit>=threshold&&sep*1000<clearance)view.blocked=16;
  Object.assign(view,{moon,moonAz,moonEl,lit,sep});
 });
}
