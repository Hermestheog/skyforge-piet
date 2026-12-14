// Vallado moon.m series. Days since 2000-01-01 midnight and ms from noon.
// Emit fixed-point mean-of-date geocentric Cartesian coordinates in metres.
import {add,sub,mul,div,mod} from '../tracking/compiler.mjs';
import {PI,Q,fx,sine,sincos} from '../tracking/math.mjs';
export function moon(c,date,clock){
 const set=(key,value)=>c.set(key,value);
 const rad=x=>div(mul(mod(x,360000000),PI),180000000);
 // Microdegrees. Split the product to keep the largest rate inside int64.
 const angle=(base,rate)=>add(base,div(mul(rate,date),36525),
  div(mul(rate,div(clock,10)),315576000000n));
 const args=[[134900000,477198850000],[259200000,-413335380000],
  [235700000,890534230000],[269900000,954397700000]];
 const pairs=args.map(([b,v],i)=>sincos(c,'moonArg'+i,rad(angle(b,v))));
 const wave=(key,b,v)=>sine(c,'moonWave'+key,rad(angle(b,v)));
 const series=(coeff,index)=>coeff.map((a,i)=>fx(a,pairs[i][index]));
 const lon=rad(add(angle(218320000,481267881300),...series([6290000,-1270000,660000,210000],0),
  fx(-190000,wave(4,357500000,35999050000)),fx(-110000,wave(5,186600000,966404050000))));
 const lat=rad(add(fx(5130000,wave(6,93300000,483202030000)),
  fx(280000,wave(7,228200000,960400870000)),fx(-280000,wave(8,318300000,6003180000)),
  fx(-170000,wave(9,217600000,-407332200000))));
 // Nanodegrees for horizontal parallax, whose reciprocal sets the range.
 const par=add(950800000,...series([51800000,9500000,7800000,2800000],1));
 sine(c,'moonPar',div(mul(par,PI),180000000000n));
 set('moonRadius',div(mul(6378137,Q),'moonPar'));
 const [sl,cl]=sincos(c,'moonLongitude',lon),[sb,cb]=sincos(c,'moonLatitude',lat);
 const [se,ce]=sincos(c,'moonTilt',rad(angle(23439291,-13004)));
 set('moonX',fx('moonRadius',fx(cb,cl)));
 set('moonY',fx('moonRadius',sub(fx(ce,fx(cb,sl)),fx(se,sb))));
 set('moonZ',fx('moonRadius',add(fx(se,fx(cb,sl)),fx(ce,sb))));
 return ['moonX','moonY','moonZ'];
}
