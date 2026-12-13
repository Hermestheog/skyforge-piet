// Reference only. No production imports or host runtime corrections.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync('vendor/sgp4-reference/'+p),sha=x=>createHash('sha256').update(x).digest('hex');
for(const [p,m] of Object.entries(JSON.parse(read('provenance.json')).files))assert.equal(sha(read(p)),m.sha256);
const {TLE}=runInNewContext(read('sgp4.js')+'\n({TLE})');
// The input stream is raw text. Only the independent oracle parses it here.
const file='sgp4/tle.png',cases=[],invalid=[],records=new Map(),repairs=[];
const lines=read('SGP4-VER.TLE').toString().split(/\r?\n/);
const fix=line=>line.slice(0,68)+([...line.slice(0,68)].reduce((s,c)=>s+(c==='-'?1:Number(c)||0),0)%10);
const edit=(s,k,t)=>fix(s.slice(0,k)+t+s.slice(k+t.length));
const packet=(a,b,t,sep='\n')=>[a,b,t,''].join(sep);
function reject(name,input){invalid.push({name,input});}
for(let j=0;j<lines.length;j++)if(lines[j].startsWith('1 ')){
 const raw=[lines[j],lines[++j].slice(0,69)],pair=raw.map(fix),id=Number(pair[0].slice(2,7));
 if(pair.join()!==raw.join()){
  repairs.push({id,raw,pair});reject('original checksum '+id,packet(...raw,0));
 }
 records.set(id,pair);
}
assert.deepEqual(repairs.map(x=>x.id),[33333,33334,33335]);
function add(name,a,b,t,sep='\n',prior=null){
 assert.equal(a,fix(a));assert.equal(b,fix(b));assert.equal(a.length,69);assert.equal(b.length,69);
 // This Vallado port parses an empty exponent as NaN. Spell blank zero
 // fields explicitly for the oracle only. npiet sees the original bytes.
 const oracleLine=a.replace(/^(.{44}) {8}/,'$1 00000-0').replace(/^(.{53}) {8}/,'$1 00000-0');
 const tle=new TLE(oracleLine,b),[p,v]=tle.getRV(t/60);
 assert.equal(tle.sgp4Error,0,name);
 const expected=[...p.map(x=>x*1000),...v.map(x=>x*1e6)];
 assert.ok(expected.length===6&&expected.every(Number.isFinite),name);
 const code=tle.rec.method==='n'?1:2;
 if(prior)assert.equal(code,prior.code);
 cases.push({name,input:packet(a,b,t,sep),expected,code,published:prior?.published,previous:prior?.actual});
}
const unified=JSON.parse(readFileSync('sgp4/unified-test-results.json'));
for(const c of unified.cases)if(c.published){
 const id=Number(c.name.split(' ')[1]);
 add(c.name+(id===33335?' checksum repaired':''),...records.get(id),c.input[8],cases.length%2?'\r\n':'\n',c);
}
assert.equal(cases.length,421);
const [a,b]=records.get(6251),[d,e]=records.get(8195);
for(const epoch of ['57001.00000000','56366.99999999','00000.00000000','00366.50000000','99365.00000001','24060.12345678'])
 add('epoch '+epoch,edit(d,18,epoch),e,-43201);
for(const field of ['-12808-3','+12808-3',' 00001+1',' 00001+4',' 00000+9',' 12345-5',' 99999-9','        '])
 add('B* '+field,edit(a,53,field),b,3600);
add('blank derivative',edit(a,44,'        '),b,0);
add('Alpha-5',edit(a,2,'A1234'),edit(b,2,'A1234'),7200);
add('mixed newline',a,b,-1);cases.at(-1).input=a+'\r\n'+b+'\n-1\n';
add('space padded ID',edit(a,2,' 6251'),edit(b,2,' 6251'),0);
for(const [line,s] of [a,b].entries()){
 for(const i of [0,1,3,8,17,26,33,44,53,61,67,68]){
  const changed=s.slice(0,i)+(Number.isInteger(+s[i])&&s[i]!==' '?String((+s[i]+1)%10):'1')+s.slice(i+1);
  reject('corrupt '+line+' '+i,packet(line?a:changed,line?changed:b,0));
 }
 for(const length of [0,1,32,68])reject('EOF '+line+' '+length,(line?a+'\n':'')+s.slice(0,length));
 for(const extra of [' ', '0','x'])reject('extra byte',packet(line?a:a+extra,line?b+extra:b,0));
}
for(const [i,t] of [[0,'2'],[1,'+'],[7,'?'],[9,'?'],[18,'0x'],[20,'367'],[18,'01366'],[23,' '],
 [33,'*'],[34,'+'],[44,'/'],[50,'0'],[53,'x'],[54,'a'],[59,' '],[60,'x'],[53,' 10001+1'],[62,'4'],[64,'x']])
 reject('rechecked line 1 '+i+' '+t,packet(edit(a,i,t),b,0));
for(const [i,t] of [[0,'1'],[2,'06252'],[7,'.'],[8,'1 1'],[11,' '],[12,'a'],[20,' '],[26,'.'],[33,'1'],
 [37,'+'],[46,'-'],[52,'99'],[54,' '],[63,'x'],[8,'181'],[17,'361']])
 reject('rechecked line 2 '+i+' '+t,packet(a,edit(b,i,t),0));
for(const id of ['I1234','O1234','A12A4','     '])reject('ID '+id,packet(edit(a,2,id),edit(b,2,id),0));
for(const t of ['', 'bad',86401,-86401])reject('elapsed '+t,packet(a,b,t));
reject('bare CR',packet(a,b,0,'\r'));reject('no newline',a+'\n'+b+'0\n');
assert.equal(cases.length,439);
assert.equal(cases.filter(x=>x.name.includes('checksum repaired')).length,73);
assert.equal(invalid.length,86);
const hash=sha(readFileSync(file)),maxima={near:[0,0],deep:[0,0]};
function fail(data){
 mkdirSync('.work',{recursive:true});writeFileSync('.work/tle-failure.json',JSON.stringify({hash,...data},null,2));
 throw Error(JSON.stringify(data).slice(0,1300));
}
function run(input){
 const p=spawnSync(process.env.NPIET||'npiet',['-q','-w','-uu','-cs','1',file],{input,encoding:'utf8',timeout:60000});
 const tokens=p.stdout?.trim().split(/\s+/)??[];
 if(p.error||p.status!==0||p.stderr||tokens.length!==8||tokens.some(t=>!/^-?\d+$/.test(t)||!Number.isSafeInteger(+t)))fail({input,...p});
 return tokens.map(Number);
}
for(const c of [...cases.slice(421),...cases.slice(0,421)]){
 const [status,method,...actual]=run(c.input);
 if(status||method!==c.code||c.previous?.some((x,j)=>x!==actual[j]))fail({...c,status,method,actual});
 for(const ref of [c.expected,c.published])if(ref){
  const errors=[0,3].map(k=>Math.hypot(...actual.slice(k,k+3).map((x,j)=>x-ref[k+j])));
  if(!errors.every(x=>x<=100))fail({...c,actual,errors,ref});
  const max=maxima[method===1?'near':'deep'];errors.forEach((x,j)=>max[j]=Math.max(max[j],x));
  c[ref===c.expected?'errors':'publishedErrors']=errors;
 }
 c.actual=actual;
}
for(const c of invalid){const out=run(c.input);if(out[0]!==1||out.slice(1).some(Boolean))fail({...c,out});}
assert.equal(sha(readFileSync(file)),hash);
const summary={hash,valid:cases.length,invalid:invalid.length,published:421,maxima};
writeFileSync('sgp4/tle-test-results.json',JSON.stringify({...summary,repairs,cases,invalid_inputs:invalid},null,2)+'\n');
console.log('PASS TLE',summary);
