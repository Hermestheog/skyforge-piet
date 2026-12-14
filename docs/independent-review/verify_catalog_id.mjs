// Independent check of the JavaScript catalog-ID finding. Node 22+, no packages.
//   python -I docs/independent-review/fetch_sources.py
//   node docs/independent-review/verify_catalog_id.mjs
// Runs upstream files as downloaded. Shares no code with docs/investigations.
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';

const at=p=>new URL('../../'+p,import.meta.url);
const up=p=>readFileSync(at('.work/independent-review/'+p));
// One old revision logs every epoch, so upstream gets a silent console.
const load=(src,globals={})=>{
 const box=createContext({console:{log(){}},...globals});
 return {TLE:runInContext(src+'\n;TLE',box),box};
};
const revisions=['initial-2018-12-01','2019-01-19','2019-01-20','2021-02-27','head-2025-10-03'];
const head=up('aholinch/sgp4.js.head-2025-10-03').toString();
assert.ok(up('aholinch/sgp4.js.head-2025-10-03').equals(readFileSync(at('vendor/sgp4-reference/sgp4.js'))));
console.log('vendor/sgp4-reference/sgp4.js is byte-identical to upstream HEAD');

const lines=up('aholinch/SGP4-VER.TLE').toString('latin1').split(/\r?\n/).filter(s=>/^[12] /.test(s)).map(s=>s.slice(0,69));
const records=[];
for(let i=0;i<lines.length;i+=2)records.push([lines[i],lines[i+1]]);
const id=s=>s.slice(2,7);
// What the parser does with one pair: no error, a reported error, or an exception.
function outcome(TLE,a,b){
 try{
  const t=new TLE(a,b),e=t.getParseErrors();
  return {kind:e===null?'no error':'reported: '+e,tle:t};
 }catch(e){return {kind:'throws '+e.name+': '+e.message};}
}
function tally(TLE){
 const same={},mixed={};
 for(const [a] of records)for(const [,b] of records){
  const bucket=id(a)===id(b)?same:mixed,k=outcome(TLE,a,b).kind;
  bucket[k]=(bucket[k]??0)+1;
 }
 return {same,mixed};
}

console.log('\n1. Every line 1 x line 2 combination of the 33 records, every upstream revision');
for(const r of revisions)console.log('  ',r,JSON.stringify(tally(load(up('aholinch/sgp4.js.'+r).toString()).TLE)));

console.log('\n2. The compared expressions at HEAD');
head.split('\n').forEach((s,i)=>{if(/objectID = line1|var o2|!= o2/.test(s))console.log('  ',i+1,s.trim());});

console.log('\n3. Consequence: 06251 line 1 with 08195 line 2, epoch position in km');
const {TLE}=load(head);
const find=n=>records.find(r=>id(r[0])===n);
const [a,b]=find('06251'),[c,d]=find('08195');
for(const [name,l1,l2] of [['6251 alone',a,b],['8195 alone',c,d],['6251 L1 + 8195 L2',a,d],['8195 L1 + 6251 L2',c,b]]){
 const t=new TLE(l1,l2),p=t.getRV(0)[0];
 console.log('  ',name.padEnd(18),'reports ID',t.getObjectID(),p.map(x=>x.toFixed(3)).join(' '),'parseErrors',t.getParseErrors(),'sgp4Error',t.getSgp4Error());
}

console.log('\n4. The error reporter itself, UNMODIFIED upstream code, no ID mismatch involved');
console.log('   line 1 truncated to 60 characters:',outcome(TLE,a.slice(0,60),b).kind);
console.log('   line 2 truncated to 60 characters:',outcome(TLE,a,b.slice(0,60)).kind);
const g=load(head,{parseErrors:null});
console.log('   same, with a page global named parseErrors:',outcome(g.TLE,a.slice(0,60),b).kind,'| global is now',JSON.stringify(g.box.parseErrors));
head.split('\n').forEach((s,i)=>{if(/addParseError\(err\)/.test(s))console.log('   addParseError is at line',i+1);});

console.log('\n5. In-memory patches (nothing is written)');
const swap=(s,from,to)=>{assert.equal(s.split(from).length,2,from);return s.replace(from,()=>to);};
const one=swap(head,'var o2 = line1.substring(2,7)','var o2 = line2.substring(2,7)');
const i=one.indexOf('    addParseError(err)'),j=one.indexOf('    /**',i);
const both=one.slice(0,i)+`    addParseError(err)
    {
        this.parseErrors = this.parseErrors ? this.parseErrors+"; "+err : err;
    }

`+one.slice(j);
console.log('   comparison only:         ',JSON.stringify(tally(load(one).TLE)));
const fixed=load(both).TLE;
console.log('   comparison and reporter: ',JSON.stringify(tally(fixed)));
console.log('   truncated line 1 with both:',outcome(fixed,a.slice(0,60),b).kind);
const pad=b.slice(0,2)+' 6251'+b.slice(7);
console.log('   same object, "06251" against " 6251":',outcome(fixed,a,pad).kind,'(raw text comparison, as in the Java port)');
