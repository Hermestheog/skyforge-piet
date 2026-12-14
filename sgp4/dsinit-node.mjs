// Extra precision for the secular node term near the inclination cutoffs.
// All expressions emit Piet operations. Trig arguments enter at scale 1e8.
import {add,sub,mul,div,mod,neg,sel,gt} from '../tracking/compiler.mjs';
const B=1000000000;
const f=(x,y)=>div(mul(x,y),B);
const split=(x,y,q)=>add(mul(div(x,q),y),div(mul(mod(x,q),y),q));

function trig(c,name,angle){
 const set=(v,x)=>c.set(v,x),pi=314159265359n,tau=628318530718n;
 for(const cosine of [false,true]){
  const arg=add(mul(angle,1000),cosine?157079632679n:0);
  const x=sub(mod(add(arg,pi),tau),pi);
  // Fold to ±pi/2 before storing in an int-sized register.
  const folded=sel(gt(x,157079632679n),sub(pi,x),sel(gt(-157079632679n,x),sub(-314159265359n,x),x));
  set('nx',div(folded,100));set('nt','nx');set('ns','nx');
  for(let k=1;k<=9;k++){
   set('nt',neg(div(f('nt',f('nx','nx')),2*k*(2*k+1))));
   set('ns',add('ns','nt'));
  }
  set(name+(cosine?'C':'S'),'ns');
 }
 return [name+'S',name+'C'];
}
function root(c,name,n){
 c.set(name,0);
 for(let b=2**29;b>=1;b/=2){
  c.set('ntest',add(name,b));
  c.set(name,sel(gt(mul('ntest','ntest'),n),name,'ntest'));
 }
 return name;
}

export function preciseNode(c){
 const set=(n,e)=>c.set(n,e);
 const [si,ci]=trig(c,'highInc','inc'),[sa,ca]=trig(c,'highArg','arg');
 const [sn,cn]=trig(c,'highNode','node'),[stem,ctem]=trig(c,'highPhase','xnodce');
 set('highE2',div(mul('ecc','ecc'),10000000));
 root(c,'highBeta',mul(100,sub(10000000000000000n,mul('ecc','ecc'))));
 set('bodyC',sub(913751640,f(35680960,ctem)));
 root(c,'bodyS',sub(1000000000000000000n,mul('bodyC','bodyC')));
 set('bodyH',div(mul(89683511,stem),'bodyS'));
 root(c,'bodyK',sub(1000000000000000000n,mul('bodyH','bodyH')));
 for(const solar of [true,false]){
  const bc=solar?917448670:'bodyC',bs=solar?397854160:'bodyS';
  const ch=set('highCH',solar?cn:add(f('bodyK',cn),f('bodyH',sn)));
  const sh=set('highSH',solar?sn:sub(f(sn,'bodyK'),f(cn,'bodyH')));
  // X=a1*a5+a3*a6, Y=a2*a5+a4*a6. Contracting the dot products
  // eliminates the lunar perigee rotation from z21+z23.
  const norm=solar?add(f(194590500,194590500),f(-980884580,-980884580)):B;
  const v=set('highV',add(f(ci,f(bc,ch)),f(si,bs)));
  const w=set('highW',sub(f(ci,bs),f(si,f(bc,ch))));
  const X=set('highX',f(norm,f(sh,add(f(f(si,ch),sub(B,f(bc,bc))),f(ci,f(bc,bs))))));
  const Y=set('highY',f(norm,sub(f(v,w),f(f(si,ci),f(sh,sh)))));
  const sum=add(Y,f('highE2',sub(add(mul(5,f(f(sa,sa),Y)),mul(5,f(f(sa,ca),X))),Y)));
  // s2 = -s3/(2 beta), Q10. Keep the wide dot product off stored registers.
  const s2=neg(div(mul(solar?'ss3':'s3',B),mul(2,'highBeta')));
  const product=split(mul(6,sum),s2,B);
  set(solar?'solarH':'lunarH',div(mul(product,solar?1194590:15835218),10000000));
 }
 set('sh',neg(add('solarH','lunarH')));
 const denom=sel('useNode',si,B);
 set('dnodt',mul('useNode',split('sh',B,denom)));
 set('domdt',sub('sgh',split('dnodt',ci,B)));
}
