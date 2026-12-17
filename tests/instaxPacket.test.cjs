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

const {remoteRequest,remoteResponse,parseLiveChunk,parsePostStart,parsePostChunk,LiveFrameAssembler}=load('remoteShootingCodec');
const {RemoteSession}=load('remoteSession');
const R=(op,...payload)=>createInstaxPacket(op,bytes(0,...payload),'response');
test('APK-derived remote commands and flash/timer values',()=>{
 assert.deepEqual(remoteRequest.start(),bytes(0x41,0x62,0,8,0x82,0,0,0xd2));
 assert.deepEqual(remoteRequest.shutter(),bytes(0x41,0x62,0,8,0x82,0x10,0,0xc2));
 assert.deepEqual(remoteRequest.stop(),bytes(0x41,0x62,0,8,0x82,2,0,0xd0));
 assert.deepEqual(decodeInstaxPacket(remoteRequest.settings('off',10)).payload,bytes(2,2,0,0));
 assert.deepEqual(decodeInstaxPacket(remoteRequest.settings('on',2)).payload,bytes(1,1,0,0));
 assert.deepEqual(decodeInstaxPacket(remoteRequest.settings('auto',0)).payload,bytes(0,0,0,0));
 assert.deepEqual(decodeInstaxPacket(remoteRequest.postChunk(257)).payload,bytes(0,0,1,1));
 assert.throws(()=>remoteRequest.postChunk(-1));assert.throws(()=>remoteRequest.settings('bad',0));
});
test('live-view fragments are bounded and checked; post-view metadata and sequence are checked',()=>{
 const first=R(OPCODES.LIVE_VIEW_RECEIVE,0,0,0,2,255,216),last=R(OPCODES.LIVE_VIEW_RECEIVE,1,0,0,2,255,217);
 const a=new LiveFrameAssembler();assert.equal(a.push(first),null);assert.deepEqual(a.push(last),bytes(255,216,255,217));
 assert.throws(()=>parseLiveChunk(R(OPCODES.LIVE_VIEW_RECEIVE,0,0,0,3,1)));
 assert.throws(()=>parseLiveChunk(R(OPCODES.LIVE_VIEW_RECEIVE,9,0,0,0)));
 assert.deepEqual(parsePostStart(R(OPCODES.POST_VIEW_UPLOAD_START,2,0,0,0,4,0,0,0,2)),{pictureType:2,size:4,chunkSize:2,mime:'image/jpeg'});
 assert.deepEqual(parsePostChunk(R(OPCODES.POST_VIEW_UPLOAD,0,0,0,1,255,217),1,2),bytes(255,217));
 assert.throws(()=>parsePostChunk(R(OPCODES.POST_VIEW_UPLOAD,0,0,0,1,1),0,1));
 assert.throws(()=>remoteResponse(R(OPCODES.LIVE_VIEW_STOP),OPCODES.LIVE_VIEW_START));
});
test('isolated fixture session exercises start, settings, frame, shutter, post-view and stop',async()=>{
 const requests=[];let frame=0,closed=0,preflight=0;
 const fixture={kind:'fixture',preflight:async()=>{preflight++;},close:async()=>{closed++;},exchange:async raw=>{
  const p=decodeInstaxPacket(raw);requests.push(p.opcode);
  switch(p.opcode){
   case OPCODES.LIVE_VIEW_RECEIVE:return frame++===0?R(p.opcode,0,0,0,2,255,216):R(p.opcode,1,0,0,2,255,217);
   case OPCODES.POST_VIEW_UPLOAD_START:return R(p.opcode,2,0,0,0,4,0,0,0,2);
   case OPCODES.POST_VIEW_UPLOAD:return p.payload[3]===0?R(p.opcode,0,0,0,0,255,216):R(p.opcode,0,0,0,1,255,217);
   default:return R(p.opcode);
  }
 }};
 const s=new RemoteSession(fixture);await s.start();await s.settings('off',2);assert.deepEqual(await s.nextFrame(),bytes(255,216,255,217));
 assert.deepEqual(await s.capture(2),{bytes:bytes(255,216,255,217),mime:'image/jpeg'});await s.stop();assert.equal(s.state,'closed');assert.equal(preflight,1);assert.equal(closed,1);
 assert.equal(requests.filter(x=>x===OPCODES.LIVE_VIEW_TAKE_PICTURE).length,1);assert.ok(!requests.includes(OPCODES.POST_VIEW_PRINT));
 assert.throws(()=>new RemoteSession({...fixture,kind:'hardware'}),/not verified/);
});
test('uncertain shutter response fails closed without automatic retry',async()=>{
 let count=0,closed=0;const s=new RemoteSession({kind:'fixture',preflight:async()=>{},close:async()=>{closed++;},exchange:async raw=>{const p=decodeInstaxPacket(raw);if(p.opcode===OPCODES.LIVE_VIEW_TAKE_PICTURE){count++;throw Error('timeout');}return R(p.opcode);}});
 await s.start();await assert.rejects(s.capture(0),/timeout/);assert.equal(s.state,'fault');assert.equal(count,1);assert.equal(closed,1);
});

const {baselineDimensions,downloadStart,downloadChunk,negotiatedChunk,checkChunkAck,fragmentFrame,testPrintTransfer}=load('printTransfer');
const jpegHeader=bytes(255,216,255,192,0,11,8,3,32,2,88,1,1,17,0,255,218,0,8,1,1,0,0,63,0,0,255,217);
test('community image size limit is optional and only interpreted on success',()=>{
 assert.equal(parseReferenceStatus(response(0,0,2,88,3,32,0,0,0,5,40,0)).maxJpegBytes,337920);
 assert.equal(parseReferenceStatus(response(0,0,2,88,3,32,0,0,255,255,255,255)).maxJpegBytes,undefined);
 assert.equal(parseReferenceStatus(response(1,0,2,88,3,32,0,0,0,5,40,0)).maxJpegBytes,undefined);
});
test('candidate LiPlay frames have indexed padded chunks and bounded ATT fragments',()=>{
 assert.deepEqual(baselineDimensions(jpegHeader),{width:600,height:800});
 const progressive=jpegHeader.slice();progressive[3]=194;assert.throws(()=>baselineDimensions(progressive));
 assert.deepEqual(decodeInstaxPacket(downloadStart(65536)).payload,bytes(2,0,0,0,0,1,0,0));
 const frame=downloadChunk(jpegHeader,0,1808);assert.equal(frame.length,1819);
 const parts=fragmentFrame(frame,182);assert.equal(parts.length,10);assert.equal(parts[9].length,181);assert.deepEqual(bytes(...parts.flatMap(x=>Array.from(x))),frame);
 assert.equal(negotiatedChunk(R(OPCODES.PRINT_IMAGE_DOWNLOAD_START,0,0,7,16)),1808);
 assert.throws(()=>negotiatedChunk(R(OPCODES.PRINT_IMAGE_DOWNLOAD_START)));
 assert.throws(()=>checkChunkAck(R(OPCODES.PRINT_IMAGE_DOWNLOAD_DATA,0,0,0,1),0));
});
test('fixture transfer ends in acknowledged cancellation, never print commit',async()=>{
 const sent=[];let closed=0;
 const wire={kind:'fixture',close:async()=>{closed++;},exchange:async frame=>{const p=decodeInstaxPacket(frame);sent.push(p.opcode);return p.opcode===OPCODES.PRINT_IMAGE_DOWNLOAD_START?R(p.opcode,0,0,0,16):p.opcode===OPCODES.PRINT_IMAGE_DOWNLOAD_DATA?R(p.opcode,...p.payload.slice(0,4)):R(p.opcode);}};
 const r=await testPrintTransfer(jpegHeader,wire);assert.equal(r.chunks,2);assert.equal(r.cancelled,true);assert.equal(closed,1);assert.equal(sent.at(-1),OPCODES.PRINT_IMAGE_DOWNLOAD_CANCEL);assert.ok(!sent.includes(OPCODES.PRINT_IMAGE));
 await assert.rejects(testPrintTransfer(jpegHeader,{...wire,kind:'hardware'}),/disabled/);
 await assert.rejects(testPrintTransfer(jpegHeader,{...wire,exchange:async()=>R(OPCODES.PRINT_IMAGE_DOWNLOAD_START)}),/chunk size/);assert.equal(closed,2);
});

test('BLE research probe requests only known service and always disconnects',async()=>{
 const m={exports:{}};const source=fs.readFileSync(path.join(root,'../bleResearch.ts'),'utf8');
 new Function('module','exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports,n=>{assert.equal(n,'./protocol/instaxOpcodes');return load('instaxOpcodes');});
 const uuids=load('instaxOpcodes').UPSTREAM_GATT,seen=[];let disconnects=0;
 const gatt={connected:false,async connect(){this.connected=true;return {async getPrimaryService(uuid){seen.push(uuid);return {async getCharacteristic(id){seen.push(id);return {properties:{write:true,notify:true}};}};}};},disconnect(){this.connected=false;disconnects++;}};
 const api={async requestDevice(options){assert.deepEqual(options.filters,[{services:[uuids.service]}]);return {gatt};}};
 const r=await m.exports.probeBleService(api);assert.deepEqual(seen,[uuids.service,uuids.write,uuids.notify]);assert.equal(r.write,true);assert.equal(r.notify,true);assert.equal(disconnects,1);
 gatt.connect=async function(){this.connected=true;return {getPrimaryService:async()=>{throw Error('missing service');}};};
 await assert.rejects(m.exports.probeBleService(api),/missing service/);assert.equal(disconnects,2);
});

const {dcfPairHint,inspectWave,legacySoundUrl}=load('cameraMedia');
test('DCF stems are only hints, and legacy QR validation is exact host HTTPS',()=>{
 assert.equal(dcfPairHint('DSCF0001.JPG','dscf0001.wav'),'matching-stem');
 assert.equal(dcfPairHint('DSCF0001.JPG','DSCF0002.WAV'),'different-stem');
 assert.equal(dcfPairHint('photo.jpg','sound.wav'),'unknown');
 for(const u of ['https://sound.instax.com/test-A','https://sound.instax.cn/test-B?q=1'])assert.equal(legacySoundUrl(' '+u+' '),u);
 for(const u of ['http://sound.instax.com/test','https://sound.instax.com.evil.test/a','https://sound.instax.com@evil.test/a','https://sound.instax.com:443/a','https://sound.instax.com/','https://sound.instax.com/a%xx','https://sound.instax.com/a\\b','https://sound.instax.com/a\nb'])assert.throws(()=>legacySoundUrl(u));
});
function wave(){const v=new Uint8Array(48),d=new DataView(v.buffer),tag=(at,s)=>v.set(Uint8Array.from(s,c=>c.charCodeAt(0)),at);tag(0,'RIFF');d.setUint32(4,40,true);tag(8,'WAVE');tag(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);tag(36,'data');d.setUint32(40,4,true);return v;}
test('synthetic WAV metadata is bounded and does not mutate originals',()=>{
 const v=wave(),copy=v.slice();assert.deepEqual(inspectWave(v),{formatTag:1,channels:1,sampleRate:8000,byteRate:8000,blockAlign:1,bitsPerSample:8,dataBytes:4,pcmDurationSeconds:.0005});assert.deepEqual(v,copy);
 assert.throws(()=>inspectWave(v.slice(0,-1)));const bad=v.slice();bad[28]=0;bad[29]=0;assert.throws(()=>inspectWave(bad));
 const other=v.slice();other[20]=7;assert.equal(inspectWave(other).pcmDurationSeconds,null);
 const overflow=v.slice();new DataView(overflow.buffer).setUint32(40,0xffffffff,true);assert.throws(()=>inspectWave(overflow));
});

const {readLiPlayStatus,decodeBinaryChunk,packetHex}=load('liplayStatusSession');
const hm1=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-status.json'),'utf8')).pairs;
function captureLink(change=(response)=>response){
 let receive,fail,requests=[],released=false;
 return {requests,get released(){return released;},
  subscribe(r,f){receive=r;fail=f;return ()=>{released=true;};},
  async write(packet){
   const i=requests.length;requests.push(packetHex(packet));
   const expected=hm1[i];assert.equal(packetHex(packet),expected.request);
   const chunk=change(Uint8Array.from(Buffer.from(expected.response,'hex')),i,fail);
   if(chunk)for(let j=0;j<chunk.length;j+=3)receive(chunk.slice(j,j+3));
   return true;
  }};
}
test('captured HM1 status sequence uses only explicit nonserial queries and supports fragmented binary replies',async()=>{
 const link=captureLink();
 const s=await readLiPlayStatus(link);
 assert.deepEqual(s,{manufacturer:'FUJIFILM',model:'HM1',firmware:'3.09',imageWidth:600,imageHeight:800,reportedImageLimit:153600,batteryStateCode:2,batteryLevelCode:8,printerFlags:0x25,filmRemainingCandidate:5});
 assert.equal(link.requests.length,11);assert.ok(link.released);
 for(const p of hm1){assert.ok(validatePacket(Uint8Array.from(Buffer.from(p.request,'hex'))));assert.ok(validatePacket(Uint8Array.from(Buffer.from(p.response,'hex'))));}
});
test('native binary data preserves byte boundaries, including Android wrapped base64',()=>{
 const original=Buffer.from(hm1[6].response,'hex'),base64=original.toString('base64');
 assert.deepEqual(Buffer.from(decodeBinaryChunk(base64.slice(0,8)+'\r\n'+base64.slice(8)+'\n')),original);
 for(const text of ['','abcd?','===A','abc','a==='])assert.throws(()=>decodeBinaryChunk(text));
});
test('status diagnostic fails on bad checksum, unexpected selector, incompatible device, disconnect and timeout with no retry',async()=>{
 const cases=[
  [captureLink((b,i)=>{if(i===0)b[b.length-1]^=1;return b;}),/checksum/,1],
  [captureLink((b,i)=>i===1?createInstaxPacket(1,b.slice(6,-1).map((v,j)=>j===1?1:v),'response'):b),/selector/,2],
  [captureLink((b,i)=>i===2?createInstaxPacket(1,bytes(0,1,3,65,66,67),'response'):b),/model/,3],
  [captureLink((b,i,fail)=>{fail(Error('Camera disconnected.'));return null;}),/disconnected/,1],
  [captureLink(()=>null),/timed out/,1]
 ];
 for(const [link,error,count] of cases){await assert.rejects(readLiPlayStatus(link,25),error);assert.equal(link.requests.length,count);assert.ok(link.released);}
});
test('status deadline bounds a native write stalled after its response',async()=>{
 let receive;const link={subscribe(r){receive=r;return ()=>{};},write(){receive(Uint8Array.from(Buffer.from(hm1[0].response,'hex')));return new Promise(()=>{});}};
 await assert.rejects(readLiPlayStatus(link,25),/timed out/);
});
