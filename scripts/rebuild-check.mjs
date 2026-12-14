import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
function pixels(file){const p=readFileSync(file),data=[];for(let i=8;i<p.length;){const n=p.readUInt32BE(i);if(p.toString('ascii',i+4,i+8)==='IDAT')data.push(p.subarray(i+8,i+8+n));i+=n+12;}return Buffer.concat([p.subarray(16,24),inflateSync(Buffer.concat(data))]);}
const files=['skyforge-orbit.png','skyforge-orbit-zoom.png','tracking/tracking.png','sgp4/epoch.png','sgp4/secular.png','sgp4/atmosphere.png','sgp4/drag.png','sgp4/drag-ecc.png','sgp4/full.png','sgp4/deep-time.png','sgp4/lunar.png','sgp4/dscom.png','sgp4/dpper.png','sgp4/dsinit.png','sgp4/dspace.png','sgp4/deep.png','sgp4/unified.png','sgp4/tle.png','sgp4/station.png','sgp4/pass.png','sgp4/schedule.png','sgp4/eclipse.png','sgp4/optical.png','sgp4/magnitude.png','sgp4/moon.png','sgp4/moonlight.png'];
const before=files.map(pixels);
for(const script of ['assemble.mjs','tracking/build.mjs','sgp4/build.mjs','sgp4/secular-build.mjs','sgp4/atmosphere-build.mjs','sgp4/drag-build.mjs','sgp4/drag-ecc-build.mjs','sgp4/full-build.mjs','sgp4/deep-time-build.mjs','sgp4/lunar-build.mjs','sgp4/dscom-build.mjs','sgp4/dpper-build.mjs','sgp4/dsinit-build.mjs','sgp4/dspace-build.mjs','sgp4/deep-build.mjs','sgp4/unified-build.mjs','sgp4/tle-build.mjs','sgp4/station-build.mjs','sgp4/pass-build.mjs','sgp4/schedule-build.mjs','sgp4/eclipse-build.mjs','sgp4/optical-build.mjs','sgp4/magnitude-build.mjs','sgp4/moon-build.mjs','sgp4/moonlight-build.mjs']){const p=spawnSync(process.execPath,[script],{stdio:'inherit'});assert.equal(p.status,0);}
files.forEach((f,i)=>assert.ok(pixels(f).equals(before[i]),`Pixel drift in ${f}`));
console.log('PASS: all executable source pixels rebuild identically.');
