const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const root=path.join(__dirname,'../src/protocol');
const cache=new Map();
function load(name){
 const file=path.resolve(root,name+'.ts');
 if(cache.has(file))return cache.get(file).exports;
 const m={exports:{}};cache.set(file,m);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('module','exports','require',js)(m,m.exports,load);
 return m.exports;
}
const {createInstaxPacket,decodeInstaxPacket,validatePacket,InstaxStreamParser}=load('instaxPacket');
const {parseReferenceStatus}=load('instaxStatus');
const {OPCODES}=load('instaxOpcodes');
const {LIPLAY_CAPABILITIES,requireVerified,rejectUnverifiedWrite}=load('capabilities');
const bytes=(...v)=>Uint8Array.from(v);
const response=(...v)=>createInstaxPacket(2,bytes(...v),'response');
test('known arithmetic example: synthetic status query',()=>{
 assert.deepEqual(createInstaxPacket(2,bytes(1)),bytes(0x41,0x62,0,8,0,2,1,0x51));
 assert.equal(validatePacket(bytes(0x41,0x62,0,8,0,2,1,0x51)),true);
});
test('directions, length, checksum, range and maximum payload',()=>{
 const p=response(0,1,2,90);
 assert.deepEqual(decodeInstaxPacket(p),{direction:'response',opcode:2,payload:bytes(0,1,2,90)});
 for(const i of [0,3,p.length-1]){const bad=p.slice();bad[i]^=1;assert.equal(validatePacket(bad),false);}
 assert.equal(validatePacket(p.slice(0,-1)),false);
 assert.throws(()=>createInstaxPacket(-1));assert.throws(()=>createInstaxPacket(65536));
 assert.throws(()=>createInstaxPacket(2,new Uint8Array(65529)));
 assert.equal(createInstaxPacket(2,new Uint8Array(65528)).length,65535);
});
test('stream fragmentation at every byte boundary and concatenation',()=>{
 const p=createInstaxPacket(2,bytes(1)),q=response(0,1,2,90);
 const joined=bytes(...p,...q);
 for(let i=0;i<=joined.length;i++){
   const parser=new InstaxStreamParser();
   const result=[...parser.push(joined.slice(0,i)),...parser.push(joined.slice(i))];
   assert.deepEqual(result,[decodeInstaxPacket(p),decodeInstaxPacket(q)]);
 }
 const parser=new InstaxStreamParser();
 assert.throws(()=>parser.push(bytes(0,0)));
 assert.deepEqual(parser.push(p),[decodeInstaxPacket(p)]);
});
test('synthetic status fixtures are not hardware captures',()=>{
 assert.deepEqual(parseReferenceStatus(response(0,0,2,88,3,32)),{responsePrefix:0,evidence:'upstream-reference-only',kind:'image',width:600,height:800});
 assert.deepEqual(parseReferenceStatus(response(0,1,2,90)),{responsePrefix:0,evidence:'upstream-reference-only',kind:'battery',state:2,percentage:90});
 assert.deepEqual(parseReferenceStatus(response(0,2,0x85)),{responsePrefix:0,evidence:'upstream-reference-only',kind:'printer',filmRemaining:5,charging:true});
 assert.equal(parseReferenceStatus(response(0,2,5)).charging,false);
 assert.throws(()=>parseReferenceStatus(response(0,1,0,101)));
 assert.throws(()=>parseReferenceStatus(response(0,2,15)));
 assert.throws(()=>parseReferenceStatus(response(0,0,2)));
 assert.equal(parseReferenceStatus(createInstaxPacket(2,bytes(1))),null);
 assert.equal(parseReferenceStatus(response(0,99)),null);
});
test('every capability and command is blocked until verified',()=>{
 assert.equal(Object.isFrozen(LIPLAY_CAPABILITIES),true);
 for(const key of Object.keys(LIPLAY_CAPABILITIES))assert.throws(()=>requireVerified(key),/not verified/);
 for(const opcode of [...Object.values(OPCODES),0xffff])assert.throws(()=>rejectUnverifiedWrite(createInstaxPacket(opcode)),/blocked/);
 assert.throws(()=>rejectUnverifiedWrite(response(0,1,2,90)),/Only request/);
});
