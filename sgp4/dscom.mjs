// ASSEMBLY ONLY. The generated PNG performs all input-dependent dscom math.
import {add,sub,mul,div,mod,neg} from '../tracking/compiler.mjs';
import {Q,fx,sincos,sqrt} from '../tracking/math.mjs';
import {lunarOrientation} from './lunar.mjs';
import {wideRegisters} from './wide-registers.mjs';
const Z=['1','2','3','11','12','13','21','22','23','31','32','33'];
const SOLAR='se2 se3 si2 si3 sl2 sl3 sl4 sgh2 sgh3 sgh4 sh2 sh3'.split(' ');
const LUNAR='ee2 e3 xi2 xi3 xl2 xl3 xl4 xgh2 xgh3 xgh4 xh2 xh3'.split(' ');
// Q8 geometry times Q10 coefficient, without forming their full wide product.
const mixed=(geometry,coefficient)=>add(mul(div(geometry,Q),coefficient),div(mul(mod(geometry,Q),coefficient),Q));
export function commonCoefficients(c){
 lunarOrientation(c,'days','millis');
 const [sn,cn]=sincos(c,'common_node_','node');
 const [so,co]=sincos(c,'common_arg_','arg');
 const [si,ci]=sincos(c,'common_inc_','inc');
 c.set('emsq',fx('ecc','ecc'));c.set('betasq',sub(Q,'emsq'));
 sqrt(c,'rtemsq',mul('betasq',Q));
 const common=[];
 for(const p of ['s','']){for(let i=1;i<=7;i++)common.push(p+'s'+i);for(const z of Z)common.push(p+'z'+z);}
 wideRegisters(c,[...SOLAR,...LUNAR,...common],'dscom_wide');
 for(const solar of [true,false]){
  const p=solar?'s':'',s=i=>p+'s'+i,z=i=>p+'z'+i;
  c.set('cg',solar?19459050:'zcosgl');c.set('sg',solar?-98088458:'zsingl');
  c.set('ci',solar?91744867:'zcosil');c.set('si',solar?39785416:'zsinil');
  c.set('ch',solar?cn:add(fx('zcoshl',cn),fx('zsinhl',sn)));
  c.set('sh',solar?sn:sub(fx(sn,'zcoshl'),fx(cn,'zsinhl')));
  c.set('a1',add(fx('cg','ch'),fx(fx('sg','ci'),'sh')));
  c.set('a3',add(neg(fx('sg','ch')),fx(fx('cg','ci'),'sh')));
  c.set('a7',add(neg(fx('cg','sh')),fx(fx('sg','ci'),'ch')));
  c.set('a8',fx('sg','si'));
  c.set('a9',add(fx('sg','sh'),fx(fx('cg','ci'),'ch')));
  c.set('a10',fx('cg','si'));
  c.set('a2',add(fx(ci,'a7'),fx(si,'a8')));
  c.set('a4',add(fx(ci,'a9'),fx(si,'a10')));
  c.set('a5',add(neg(fx(si,'a7')),fx(ci,'a8')));
  c.set('a6',add(neg(fx(si,'a9')),fx(ci,'a10')));
  c.set('x1',add(fx('a1',co),fx('a2',so)));c.set('x2',add(fx('a3',co),fx('a4',so)));
  c.set('x3',add(neg(fx('a1',so)),fx('a2',co)));c.set('x4',add(neg(fx('a3',so)),fx('a4',co)));
  c.set('x5',fx('a5',so));c.set('x6',fx('a6',so));c.set('x7',fx('a5',co));c.set('x8',fx('a6',co));
  c.set(z(31),sub(mul(12,fx('x1','x1')),mul(3,fx('x3','x3'))));
  c.set(z(32),sub(mul(24,fx('x1','x2')),mul(6,fx('x3','x4'))));
  c.set(z(33),sub(mul(12,fx('x2','x2')),mul(3,fx('x4','x4'))));
  c.set(z(1),add(mul(3,add(fx('a1','a1'),fx('a2','a2'))),fx(z(31),'emsq')));
  c.set(z(2),add(mul(6,add(fx('a1','a3'),fx('a2','a4'))),fx(z(32),'emsq')));
  c.set(z(3),add(mul(3,add(fx('a3','a3'),fx('a4','a4'))),fx(z(33),'emsq')));
  c.set(z(11),add(mul(-6,fx('a1','a5')),fx('emsq',add(mul(-24,fx('x1','x7')),mul(-6,fx('x3','x5'))))));
  c.set(z(12),add(mul(-6,add(fx('a1','a6'),fx('a3','a5'))),fx('emsq',add(mul(-24,add(fx('x2','x7'),fx('x1','x8'))),mul(-6,add(fx('x3','x6'),fx('x4','x5')))))));
  c.set(z(13),add(mul(-6,fx('a3','a6')),fx('emsq',add(mul(-24,fx('x2','x8')),mul(-6,fx('x4','x6'))))));
  c.set(z(21),add(mul(6,fx('a2','a5')),fx('emsq',sub(mul(24,fx('x1','x5')),mul(6,fx('x3','x7'))))));
  c.set(z(22),add(mul(6,add(fx('a4','a5'),fx('a2','a6'))),fx('emsq',sub(mul(24,add(fx('x2','x5'),fx('x1','x6'))),mul(6,add(fx('x4','x7'),fx('x3','x8')))))));
  c.set(z(23),add(mul(6,fx('a4','a6')),fx('emsq',sub(mul(24,fx('x2','x6')),mul(6,fx('x4','x8'))))));
  for(const [i,j] of [[1,31],[2,32],[3,33]])c.set(z(i),add(mul(2,z(i)),fx('betasq',z(j))));
  c.set(s(3),div(solar?298647970000000n:47968065000000n,'motion'));
  c.set(s(2),neg(div(mul(s(3),Q),mul(2,'rtemsq'))));
  c.set(s(4),fx(s(3),'rtemsq'));c.set(s(1),mul(-15,fx('ecc',s(4))));
  c.set(s(5),add(fx('x1','x3'),fx('x2','x4')));
  c.set(s(6),add(fx('x2','x3'),fx('x1','x4')));
  c.set(s(7),sub(fx('x2','x4'),fx('x1','x3')));
  const names=solar?SOLAR:LUNAR,ze=solar?1675000:5490000;
  const expressions=[mul(2,mixed(s(6),s(1))),mul(2,mixed(s(7),s(1))),
   mul(2,mixed(z(12),s(2))),mul(2,mixed(sub(z(13),z(11)),s(2))),
   mul(-2,mixed(z(2),s(3))),mul(-2,mixed(sub(z(3),z(1)),s(3))),
   mul(-2,mixed(ze,mixed(sub(-21*Q,mul(9,'emsq')),s(3)))),
   mul(2,mixed(z(32),s(4))),mul(2,mixed(sub(z(33),z(31)),s(4))),
   mul(-18,mixed(ze,s(4))),mul(-2,mixed(z(22),s(2))),mul(-2,mixed(sub(z(23),z(21)),s(2)))];
  names.forEach((name,i)=>c.set(name,expressions[i]));
 }
 return [...SOLAR,...LUNAR,...common,'zmos','zmol'];
}
