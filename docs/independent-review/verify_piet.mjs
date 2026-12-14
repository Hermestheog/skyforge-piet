// Fresh probes of this repository's sgp4/tle.png. Needs npiet 1.3h on PATH.
//   docker run --rm --network none -v "$PWD:/work:ro" --entrypoint node skyforge-piet docs/independent-review/verify_piet.mjs
// Each rejected input differs from an accepted one only in the property named.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const png=readFileSync('sgp4/tle.png');
console.log('sgp4/tle.png SHA-256',createHash('sha256').update(png).digest('hex'));
const rows=readFileSync('docs/independent-review/official_probe.input.txt','utf8').trim().split('\n').map(r=>r.split('|'));
const pair=n=>rows.find(r=>r[0]===n).slice(1,3);
const seal=s=>{let n=0;for(const c of s.slice(0,68))n+=c==='-'?1:c>='0'&&c<='9'?+c:0;return s.slice(0,68)+n%10;};
const [p1,p2]=pair('33335 as published'),[f1,f2]=pair('33335 digits corrected');
const [a,b]=pair('6251 control'),[c,d]=pair('8195 control');
const tests=[
 ['33335 both digits stale',p1,p2,false],['33335 only line 1 corrected',f1,p2,false],
 ['33335 only line 2 corrected',p1,f2,false],['33335 both corrected',f1,f2,true],
 ['6251 control',a,b,true],['8195 control',c,d,true],['6251 L1 + 8195 L2',a,d,false],['8195 L1 + 6251 L2',c,b,false]];
for(let k=2;k<7;k++)tests.push([`6251, line 2 ID column ${k+1} changed, checksum valid`,a,seal(b.slice(0,k)+(+b[k]+1)%10+b.slice(k+1)),false]);
tests.push(['6251, space-padded ID on both lines',a.slice(0,2)+' '+a.slice(3),b.slice(0,2)+' '+b.slice(3),true],
 ['6251, "06251" on line 1 and " 6251" on line 2',a,b.slice(0,2)+' '+b.slice(3),false]);
let wrong=0;
for(const [name,l1,l2,accept] of tests){
 const r=spawnSync('npiet',['-q','-w','-uu','-cs','1','sgp4/tle.png'],{input:`${l1}\n${l2}\n0\n`,encoding:'utf8',timeout:120000});
 assert.ifError(r.error);assert.equal(r.stderr,'');
 const ok=r.stdout.startsWith('0 ')===accept;wrong+=!ok;
 console.log(ok?'as expected':'UNEXPECTED ',accept?'accept':'reject',name.padEnd(56),r.stdout.trim());
}
process.exitCode=wrong?1:0;
