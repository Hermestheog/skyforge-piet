// Compact standard-Piet renderer. The input guards are actual pointer branches
// to error-printing/halting paths; the main program snakes through dense rows.
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
export const deltas={push:[0,1],pop:[0,2],add:[1,0],subtract:[1,1],multiply:[1,2],divide:[2,0],mod:[2,1],not:[2,2],greater:[3,0],pointer:[3,1],duplicate:[4,0],roll:[4,1],in_number:[4,2],in_char:[5,0],skip_cr:[3,1],out_number:[5,1],out_char:[5,2],guard_input:[3,1]};
const colors=[['ffc0c0','ff0000','c00000'],['ffffc0','ffff00','c0c000'],['c0ffc0','00ff00','00c000'],['c0ffff','00ffff','00c0c0'],['c0c0ff','0000ff','0000c0'],['ffc0ff','ff00ff','c000c0']];
const size=o=>o.op==='push'?o.value:1;
export function render(ops,errorOps,fork=null){
  const split=ops.findLastIndex(o=>o.op==='guard_input')+1;
  const prefix=ops.slice(0,split),body=ops.slice(split);
  const prefixSize=prefix.reduce((n,o)=>n+(o.op==='guard_input'?14:o.op==='skip_cr'?32:size(o)),0);
  const loop=!!fork?.near.finish;
  const width=prefixSize+40,capacity=width-(loop?160:fork?80:50);
  function pack(code){
    const rows=[];let row=[],used=0;
    for(const op of code){if(used+size(op)>capacity){rows.push(row);row=[];used=0;}row.push(op);used+=size(op);}
    if(row.length)rows.push(row);
    return rows;
  }
  const bodyY=errorOps.length+50,rows=pack(body);
  // End the selector moving left. Its next row holds a single pointer.
  if(fork&&rows.length%2===0){
    const first=rows.shift();rows.unshift(first.slice(0,1),first.slice(1));
  }
  const near=fork?pack(fork.near):[],deep=fork?pack(fork.deep):[];
  const nearExit=loop?pack(fork.near.finish):[],deepExit=loop?pack(fork.deep.finish):[];
  if(loop)for(const group of [near,deep]){
    if(group.length%2===0){const first=group.shift();group.unshift(first.slice(0,1),first.slice(1));}
  }
  const pointerY=bodyY+rows.length*8,nearY=pointerY+16;
  const extra=exit=>loop?24+exit.length*8:0;
  const deepY=nearY+near.length*8+40+extra(nearExit);
  const height=fork?deepY+deep.length*8+40+extra(deepExit):pointerY+40;
  const pixels=Buffer.alloc(width*height*3),occupied=new Set();
  function put(x,y,color,gate=false){assert.ok(x>=0&&x<width&&y>=0&&y<height,`${x},${y} out`);
    const key=y*width+x;if(occupied.has(key)){const old=pixels.subarray(key*3,key*3+3).toString('hex');assert.ok(old===color||gate&&old==='ffffff',`Overlap ${x},${y}`);}
    Buffer.from(color,'hex').copy(pixels,key*3);occupied.add(key);
  }
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]],dir=(a,b)=>a[0]<b[0]?0:a[1]<b[1]?1:a[0]>b[0]?2:3;
  function route(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=dirs[dir(a,b)];assert.ok(a[0]===b[0]||a[1]===b[1]);
    for(let x=a[0]+d[0],y=a[1]+d[1];x!==b[0]||y!==b[1];x+=d[0],y+=d[1])put(x,y,'ffffff');if(i<points.length-1)put(...b,'ffffff');}
    for(let i=1;i<points.length-1;i++){const p=points[i],from=dir(points[i-1],p),to=dir(p,points[i+1]),t=(to-from+4)%4,d=dirs[from];assert.ok(t===1||t===3);
      assert.ok(Math.abs(p[0]-points[i-1][0])+Math.abs(p[1]-points[i-1][1])>=t+3);
      for(let k=2;k<=t+1;k++)put(p[0]-k*d[0],p[1]-k*d[1],'0000c0',true);
      put(p[0]-d[0],p[1]-d[1],'c0c0ff',true);put(...p,'ffff00',true);
    }
  }
  function trap(x,y){for(let j=0;j<3;j++)for(let k=-1;k<=1;k++)put(x+k,y+j,'c0ffff');}
  function error(x){for(let y=1;y<20;y++)put(x,y,'ffffff');let h=0,l=0,y=20;
    for(const o of errorOps){for(let k=0;k<size(o);k++)put(x-k,y,colors[h][l]);const [dh,dl]=deltas[o.op];h=(h+dh)%6;l=(l+dl)%3;y++;}
    put(x,y,colors[h][l]);put(x,y+1,'ffffff');trap(x,y+2);
  }
  let x=0,h=0,l=0;const map=[];
  for(let i=0;i<prefix.length;i++){const o=prefix[i];map.push({index:i,x,y:0,op:o.op,label:o.label});
    for(let k=0;k<size(o);k++)put(x+k,0,colors[h][l]);const [dh,dl]=deltas[o.op];h=(h+dh)%6;l=(l+dl)%3;
    if(o.op==='skip_cr'){
      // LF travels straight. CR takes a detour to replace itself with
      // another character. Both enter the same EOF guard on the top row.
      put(x+1,0,colors[h][l]);
      for(let k=2;k<22;k++)put(x+k,0,'ffffff');
      route([[x+1,0],[x+1,12],[x+10,12]]);
      put(x+10,12,colors[0][0]);put(x+11,12,colors[0][2]); // pop
      put(x+12,12,colors[5][2]); // in(char)
      route([[x+12,12],[x+22,12],[x+22,0],[x+32,0]]);
      x+=32;h=0;l=0;
    }else if(o.op==='guard_input'){put(x+1,0,colors[h][l]);error(x+1);for(let k=2;k<14;k++)put(x+k,0,'ffffff');x+=14;h=0;l=0;}else x+=size(o);
  }
  put(x,0,colors[h][l]);
  let index=split;
  function raster(group,top,halt=true){
    const bands=[],inset=loop?80:fork?40:25,right=loop?width-60:fork?width-18:width-8;
    group.forEach((r,ri)=>{const left=ri%2===0,d=left?-1:1,y=top+ri*8;let px=left?width-inset:inset,h=0,l=0;const start=[px,y];
      for(const o of r){map.push({index:index++,x:px,y,op:o.op,label:o.label});for(let k=0;k<size(o);k++)put(px+k*d,y,colors[h][l]);px+=size(o)*d;const [dh,dl]=deltas[o.op];h=(h+dh)%6;l=(l+dl)%3;}
      put(px,y,colors[h][l]);bands.push({start,end:[px,y],left});
    });
    for(let i=1;i<bands.length;i++){const a=bands[i-1],b=bands[i],rx=a.left?8:right;route([a.end,[rx,a.end[1]],[rx,b.start[1]],b.start]);}
    if(!halt)return bands;
    const last=bands.at(-1),rx=last.left?8:right,ty=last.end[1]+20;
    route([last.end,[rx,last.end[1]],[rx,ty]]);trap(rx,ty);
    return bands;
  }
  const bands=raster(rows,bodyY,!fork);
  route([[x,0],[width-8,0],[width-8,bodyY],bands[0].start]);
  if(fork){
    const last=bands.at(-1),px=width-28,pivot=[px+1,pointerY];
    assert.ok(last.left);
    route([last.end,[8,last.end[1]],[8,pointerY],[px,pointerY]]);
    map.push({index:index++,x:px,y:pointerY,op:'pointer',label:'near if 1, deep if 0'});
    put(px,pointerY,colors[0][0]);put(...pivot,colors[3][1]);
    // A clockwise turn enters near-Earth. Straight ahead follows the
    // outermost column past the near-Earth rows to the deep-space entry.
    function branch(group,top,exit,record){
      if(!loop)return raster(group,top);
      const bands=raster(group,top,false),last=bands.at(-1);
      const y=top+group.length*8,turn=width-42,finish=y+24;
      // A three-quarter turn revisits the branch with a clean stack frame.
      // Straight ahead leads to the single output and halt path.
      if(record){
        // Detour down to emit one record. Both paths join before the
        // repeat pointer, preserving the pending turn beneath the print flag.
        route([last.end,[8,last.end[1]],[8,y],[31,y]]);
        map.push({index:index++,x:31,y,op:'pointer',label:'print if 1'});
        put(31,y,colors[0][0]);put(32,y,colors[3][1]);
        let u=56,h=0,l=0;
        route([[32,y],[32,y+12],[u,y+12]]);
        for(const o of record){
          map.push({index:index++,x:u,y:y+12,op:o.op,label:o.label});
          for(let k=0;k<size(o);k++)put(u+k,y+12,colors[h][l]);
          u+=size(o);
          const [dh,dl]=deltas[o.op];h=(h+dh)%6;l=(l+dl)%3;
        }
        put(u,y+12,colors[h][l]);assert.ok(u+24<turn-1);
        route([[u,y+12],[u+12,y+12],[u+12,y],[turn-1,y]]);
        for(let k=33;k<u+12;k++)put(k,y,'ffffff');
      }else route([last.end,[8,last.end[1]],[8,y],[turn-1,y]]);
      map.push({index:index++,x:turn-1,y,op:'pointer',label:'repeat if 3'});
      put(turn-1,y,colors[0][0]);put(turn,y,colors[3][1]);
      const tail=raster(exit,finish);
      route([[turn,y],[width-24,y],[width-24,finish],tail[0].start]);
      return bands;
    }
    const n=branch(near,nearY,nearExit,fork.near.record),d=branch(deep,deepY,deepExit,fork.deep.record);
    route([pivot,[px+1,nearY],n[0].start]);
    route([pivot,[width-8,pointerY],[width-8,deepY],d[0].start]);
    if(loop)for(const [group,top] of [[near,nearY],[deep,deepY]]){
      // The yellow corner doubles as a straight white-separated crossing
      // on first entry. Re-entry approaches it from below with a pushed 3.
      const x=width-42;
      for(let y=top+1;y<top+group.length*8;y++)put(x,y,'ffffff');
      for(let k=2;k<=4;k++)put(x,top+k,'0000c0',true);
      put(x,top+1,'c0c0ff',true);put(x,top,'ffff00',true);
    }
  }
  return {width,height,pixels,map,branches:prefix.filter(o=>o.op==='guard_input').length,rows:rows.length+near.length+deep.length+nearExit.length+deepExit.length+(fork?1:0)};
}
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(t,d){const body=Buffer.concat([Buffer.from(t),d]),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(d.length);c.writeUInt32BE(crc32(body));return Buffer.concat([n,body,c]);}
export function png({width:w,height:h,pixels}){const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;
  const data=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++)pixels.copy(data,y*(w*3+1)+1,y*w*3,(y+1)*w*3);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ih),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]);}
