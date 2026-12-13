// Re-run the original investigations and the separately written review probes.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8'});
process.stdout.write(run('docs/investigations/reproduce.mjs','all','--npiet'));
const output=run('docs/independent-review/verify_piet.mjs');
process.stdout.write(output);
const clean=x=>x.replaceAll('\r','').trimEnd();
assert.equal(clean(output),clean(readFileSync('docs/independent-review/results/piet.txt','utf8')));
