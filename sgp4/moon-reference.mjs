// Independent floating-point evaluation of Vallado's moon.m, km.
const {sin,cos,hypot,acos,PI}=Math,rad=PI/180;
export function lunarVector(jd){
 const t=(jd-2451545)/36525;
 const a=rad*(134.9+477198.85*t),b=rad*(259.2-413335.38*t);
 const c=rad*(235.7+890534.23*t),d=rad*(269.9+954397.70*t);
 const lon=rad*(218.32+481267.8813*t+6.29*sin(a)-1.27*sin(b)+.66*sin(c)+.21*sin(d)
  -.19*sin(rad*(357.5+35999.05*t))-.11*sin(rad*(186.6+966404.05*t)));
 const lat=rad*(5.13*sin(rad*(93.3+483202.03*t))+.28*sin(rad*(228.2+960400.87*t))
  -.28*sin(rad*(318.3+6003.18*t))-.17*sin(rad*(217.6-407332.20*t)));
 const p=rad*(.9508+.0518*cos(a)+.0095*cos(b)+.0078*cos(c)+.0028*cos(d));
 const e=rad*(23.439291-.0130042*t),r=6378.137/sin(p);
 return [r*cos(lat)*cos(lon),r*(cos(e)*cos(lat)*sin(lon)-sin(e)*sin(lat)),
  r*(sin(e)*cos(lat)*sin(lon)+cos(e)*sin(lat))];
}
// IAU 1976 precession from J2000 to mean equator/equinox of date.
export function ofDate([x,y,z],jd){
 const t=(jd-2451545)/36525;
 const angle=(a,b,c)=>rad*t*(a+t*(b+t*c))/3600;
 const u=angle(2306.2181,.30188,.017998),v=angle(2306.2181,1.09468,.018203);
 const w=angle(2004.3109,-.42665,-.041833);
 const p=x*cos(u)-y*sin(u),q=x*sin(u)+y*cos(u),h=p*cos(w)-z*sin(w);
 return [h*cos(v)-q*sin(v),h*sin(v)+q*cos(v),p*sin(w)+z*cos(w)];
}
export const angleBetween=(a,b)=>acos(Math.max(-1,Math.min(1,
 a.reduce((s,x,i)=>s+x*b[i],0)/hypot(...a)/hypot(...b))))/rad;
