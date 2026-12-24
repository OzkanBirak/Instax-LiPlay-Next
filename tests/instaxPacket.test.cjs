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

const {runHm1Preview,parseHm1Preview,previewDataUri}=load('hm1Preview');
const previewFixture=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-preview.json'),'utf8'));
const fromHex=s=>Uint8Array.from(Buffer.from(s,'hex'));
const sampleJpeg=Uint8Array.from(Buffer.from(previewFixture.imageBase64,'base64'));
function previewPacket(jpeg=sampleJpeg){
 const data=new Uint8Array(jpeg.length+5);
 data.set([0,1,0,jpeg.length>>8,jpeg.length&255]);data.set(jpeg,5);
 return createInstaxPacket(OPCODES.LIVE_VIEW_RECEIVE,data,'response');
}
function previewLink(change=(reply)=>reply,flashPairs=[]){
 let receive,fail,subscriptions=0,releases=0,reads=0;
 const requests=[];
 return {requests,get subscriptions(){return subscriptions;},get releases(){return releases;},
  subscribe(r,f){assert.equal(subscriptions,releases);subscriptions++;receive=r;fail=f;return ()=>{releases++;};},
  async write(packet){
   const i=requests.length;requests.push(packetHex(packet));let reply;
   if(i<hm1.length){assert.equal(packetHex(packet),hm1[i].request);reply=fromHex(hm1[i].response);}
   else if(packetHex(packet)===previewFixture.start.request)reply=fromHex(previewFixture.start.response);
   else if(packetHex(packet)===previewFixture.stop.request)reply=fromHex(previewFixture.stop.response);
   else if(packetHex(packet)===previewFixture.busy.request)reply=reads++===0?fromHex(previewFixture.busy.response):previewPacket();
   else if(flashPairs.some(x=>x.request===packetHex(packet)))reply=fromHex(flashPairs.find(x=>x.request===packetHex(packet)).response);
   else assert.fail('Unexpected command '+packetHex(packet));
   reply=change(reply,i,fail);
   if(reply)for(let at=0;at<reply.length;at+=127)receive(reply.slice(at,at+127));
   return true;
  }};
}
test('captured preview control packets and synthetic JPEG have expected checksums, dimensions and busy response',()=>{
 for(const k of ['start','busy','stop']){
  assert.ok(validatePacket(fromHex(previewFixture[k].request)),k);
  assert.ok(validatePacket(fromHex(previewFixture[k].response)),k);
 }
 assert.equal(parseHm1Preview(decodeInstaxPacket(fromHex(previewFixture.busy.response))),null);
 assert.deepEqual(parseHm1Preview(decodeInstaxPacket(previewPacket())),sampleJpeg);
 assert.equal(previewDataUri(sampleJpeg),'data:image/jpeg;base64,'+previewFixture.imageBase64);
 assert.throws(()=>parseHm1Preview(decodeInstaxPacket(R(OPCODES.LIVE_VIEW_STOP))),/Unexpected/);
 for(const index of [1,2,4]){
  const p=decodeInstaxPacket(previewPacket());p.payload[index]^=1;
  assert.throws(()=>parseHm1Preview(p));
 }
 const bad=sampleJpeg.slice();bad[0]=0;assert.throws(()=>parseHm1Preview(decodeInstaxPacket(previewPacket(bad))),/JPEG/);
});
test('HM1 preview preflight, observed busy result, live JPEG, explicit stop; no setting or shutter opcodes',async()=>{
 const controller=new AbortController(),link=previewLink();let started=0;
 const result=await runHm1Preview(link,{signal:controller.signal,onStarted:()=>started++,onFrame:jpeg=>{assert.deepEqual(jpeg,sampleJpeg);controller.abort();}},100);
 assert.deepEqual(result,{frames:1,reason:'stopped'});assert.equal(started,1);
 assert.deepEqual(link.requests.slice(11),[previewFixture.start.request,previewFixture.busy.request,previewFixture.busy.request,previewFixture.stop.request]);
 assert.equal(link.subscriptions,2);assert.equal(link.releases,2);
});
test('HM1 preview cancellation during start acknowledges stop without a receive',async()=>{
 const controller=new AbortController(),link=previewLink((reply,i)=>{if(i===11)controller.abort();return reply;});
 const result=await runHm1Preview(link,{signal:controller.signal,onFrame:()=>assert.fail('No frame expected')},100);
 assert.deepEqual(result,{frames:0,reason:'stopped'});
 assert.deepEqual(link.requests.slice(11),[previewFixture.start.request,previewFixture.stop.request]);
 assert.equal(link.subscriptions,link.releases);
});
test('HM1 preview rejects different firmware, malformed response, duplicate, disconnect, timeout and refuses unacknowledged stop',async()=>{
 const cases=[
  [previewLink((reply,i)=>i===5?createInstaxPacket(1,bytes(0,5,4,51,46,49,48),'response'):reply),/restricted/,11],
  [previewLink((reply,i)=>{if(i===11)reply[reply.length-1]^=1;return reply;}),/checksum/,12],
  [previewLink((reply,i)=>i===11?bytes(...reply,...reply):reply),/duplicate/,12],
  [previewLink((reply,i,fail)=>{if(i===11){fail(Error('Disconnected'));return null;}return reply;}),/Disconnected/,12],
  [previewLink((reply,i)=>i===11?null:reply),/timed out/,12],
  [previewLink((reply,i)=>i===13?previewPacket(bytes(255,216,255,217)):reply),/Unsupported|JPEG/,14]
 ];
 for(const [link,error,n] of cases){
  await assert.rejects(runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>assert.fail('No frame expected')},20),error);
  assert.equal(link.requests.length,n);assert.equal(link.subscriptions,link.releases);
 }
 const controller=new AbortController(),link=previewLink((reply,i)=>i===14?createInstaxPacket(OPCODES.LIVE_VIEW_STOP,bytes(2),'response'):reply);
 await assert.rejects(runHm1Preview(link,{signal:controller.signal,onFrame:()=>controller.abort()},50),/refused preview stop/);
 assert.equal(link.requests.filter(x=>x===previewFixture.stop.request).length,1);assert.equal(link.subscriptions,link.releases);
});
test('HM1 preview bounds busy polling and rejects an acknowledged but stalled native write',async()=>{
 const busyLink=previewLink((reply,i)=>i>=12?fromHex(previewFixture.busy.response):reply);
 await assert.rejects(runHm1Preview(busyLink,{signal:new AbortController().signal,onFrame:()=>assert.fail('No image')},100),/remained busy/);
 assert.equal(busyLink.requests.length,21);assert.equal(busyLink.subscriptions,busyLink.releases);
 const stalled=previewLink(),write=stalled.write.bind(stalled);
 stalled.write=async packet=>{await write(packet);if(stalled.requests.length===12)return new Promise(()=>{});return true;};
 await assert.rejects(runHm1Preview(stalled,{signal:new AbortController().signal,onFrame:()=>assert.fail('No image')},25),/timed out/);
 assert.equal(stalled.requests.length,12);assert.equal(stalled.subscriptions,stalled.releases);
});
test('cancelled preflight sends no remote opcode, time-limited preview stops, and cancellation during receive waits for one response',async()=>{
 const early=new AbortController(),link=previewLink((reply,i)=>{if(i===0)early.abort();return reply;});
 const r=await runHm1Preview(link,{signal:early.signal,onFrame:()=>assert.fail('No frame')},100);
 assert.deepEqual(r,{frames:0,reason:'stopped'});assert.equal(link.requests.length,1);assert.equal(link.subscriptions,link.releases);
 const durationLink=previewLink();
 const elapsed=await runHm1Preview(durationLink,{signal:new AbortController().signal,onFrame:()=>assert.fail('Only busy reply')},100,1);
 assert.equal(elapsed.reason,'time-limit');assert.equal(durationLink.requests.at(-1),previewFixture.stop.request);
 const during=new AbortController(),duringLink=previewLink((reply,i)=>{if(i===13)during.abort();return reply;});
 const stopped=await runHm1Preview(duringLink,{signal:during.signal,onFrame:()=>assert.fail('Stopped before frame delivery')},100);
 assert.equal(stopped.reason,'stopped');assert.equal(duringLink.requests.at(-1),previewFixture.stop.request);
});

const {copyCompletedHm1Postview}=load('hm1Preview');
const shutterFixture=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-shutter.json'),'utf8'));
const postview=fromHex(Buffer.from(shutterFixture.imageBase64,'base64').toString('hex'));
function shutterLink(change=(reply)=>reply,{busy=true,flash,timed=false}={}){
 let receive,fail,subscriptions=0,releases=0,nextExchange=0;
 const requests=[],pairs=shutterFixture.pairs;
 const exchanges=[...hm1,{...previewFixture.start},{request:previewFixture.busy.request,reply:previewPacket()},...(flash?[flash,{request:previewFixture.busy.request,reply:previewPacket()}]:[]),...pairs.filter((_,i)=>busy||i<3||i>5),previewFixture.stop];
 return {requests,get releases(){return releases;},get subscriptions(){return subscriptions;},
  subscribe(r,f){assert.equal(subscriptions,releases);subscriptions++;receive=r;fail=f;return ()=>{releases++;};},
  async write(packet){
   const p=decodeInstaxPacket(packet),x=exchanges[nextExchange];
   requests.push(packetHex(packet));assert.ok(x,'Unexpected extra command');
   if(timed&&x.request===shutterFixture.pairs[0].request&&p.opcode===OPCODES.LIVE_VIEW_RECEIVE){
    await new Promise(resolve=>setTimeout(resolve,30));
    receive(previewPacket());return true;
   }
   assert.equal(packetHex(packet),x.request);nextExchange++;
   let reply=x.reply|| (x.response&&fromHex(x.response));
   if(p.opcode===OPCODES.POST_VIEW_UPLOAD_START&&reply.length===17){
    const payload=decodeInstaxPacket(reply).payload;new DataView(payload.buffer).setUint32(2,postview.length);
    reply=createInstaxPacket(p.opcode,payload,'response');
   }
   if(p.opcode===OPCODES.POST_VIEW_UPLOAD){
    const seq=new DataView(p.payload.buffer).getUint32(0),data=postview.subarray(seq*9880,(seq+1)*9880);
    const payload=new Uint8Array(5+data.length);new DataView(payload.buffer).setUint32(1,seq);payload.set(data,5);
    reply=createInstaxPacket(p.opcode,payload,'response');
   }
   reply=change(reply,p,fail);
   if(reply)for(let j=0;j<reply.length;j+=257)receive(reply.slice(j,j+257));
   return true;
  }};
}
test('HM1 shutter capture controls have valid checksums; three bounded chunks form the exact synthetic post-view',async()=>{
 for(const x of shutterFixture.pairs){
  assert.ok(validatePacket(fromHex(x.request)));
  if(x.response)assert.ok(validatePacket(fromHex(x.response)));
 }
 assert.deepEqual(shutterFixture.pairs.filter(p=>p.responseLength).map(p=>p.responseLength),[9892,9892,9106]);
 let photo,requests=0,started=0;const link=shutterLink();
 const result=await runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>{},takeCapture:()=>{requests++;return 0;},onCaptureStarted:()=>started++,onCaptured:p=>{assert.equal(link.requests.at(-1),shutterFixture.pairs.at(-1).request);photo=p;}},100);
 assert.deepEqual(result,{frames:1,reason:'captured'});
 assert.equal(requests,1);assert.equal(started,1);assert.equal(link.requests.at(-1),previewFixture.stop.request);
 assert.equal(link.subscriptions,link.releases);
 assert.deepEqual([photo.width,photo.height],[800,600]);assert.deepEqual(copyCompletedHm1Postview(photo),postview);
 const copy=copyCompletedHm1Postview(photo);copy[0]=0;assert.deepEqual(copyCompletedHm1Postview(photo),postview);
 assert.throws(()=>copyCompletedHm1Postview({...photo}),/Not a completed/);
 assert.equal(link.requests.filter(x=>x===shutterFixture.pairs[0].request).length,1);
});
test('shutter timeout, malformed metadata, wrong chunk sequence and refused completion never retry or publish partial media',async()=>{
 for(const [op,patch,msg] of [
  [0x8210,()=>null,/timed out/],
  [0x8220,()=>createInstaxPacket(0x8220,bytes(0,2,255,255,255,255,0,0,38,152),'response'),/size/],
  [0x8221,r=>{const p=decodeInstaxPacket(r);p.payload[4]^=1;return createInstaxPacket(p.opcode,p.payload,'response');},/sequence/],
  [0x8221,r=>{const p=decodeInstaxPacket(r);return createInstaxPacket(p.opcode,p.payload.slice(0,-1),'response');},/size/],
  [0x8222,()=>createInstaxPacket(0x8222,bytes(2),'response'),/refused/]
 ]){
  const link=shutterLink((r,p)=>p.opcode===op?patch(r):r,{busy:false});
  await assert.rejects(runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>{},takeCapture:()=>0,onCaptured:()=>assert.fail('No complete photo')},30),msg);
  assert.equal(link.requests.filter(x=>x===shutterFixture.pairs[0].request).length,1);
  assert.equal(link.subscriptions,link.releases);
 }
});
test('shutter cancellation after acknowledgement does not send another command or publish media',async()=>{
 const controller=new AbortController(),link=shutterLink((r,p)=>{if(p.opcode===0x8210)controller.abort();return r;},{busy:false});
 await assert.rejects(runHm1Preview(link,{signal:controller.signal,onFrame:()=>{},takeCapture:()=>0,onCaptured:()=>assert.fail('No complete photo')},100),/may already have taken/);
 assert.equal(link.requests.at(-1),shutterFixture.pairs[0].request);
 assert.equal(link.subscriptions,link.releases);
});


const flashPairs=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-flash.json'),'utf8')).pairs;
test('captured HM1 flash packets match static mode mapping and all have exactly zero timer/reserved bytes',()=>{
 for(const row of flashPairs){
  assert.ok(validatePacket(fromHex(row.request)));assert.ok(validatePacket(fromHex(row.response)));
  assert.equal(packetHex(remoteRequest.settings(row.flash,0)),row.request);
  assert.deepEqual(decodeInstaxPacket(fromHex(row.request)).payload.slice(1),bytes(0,0,0));
  assert.deepEqual(decodeInstaxPacket(fromHex(row.response)).payload,bytes(0));
 }
});
test('explicit flash selections only after real preview, exact ACKs and resumed preview between settings',async()=>{
 const link=previewLink(undefined,flashPairs),controller=new AbortController(),applied=[];
 let frames=0,queued=null;
 const choices=['off','on','auto'];
 const result=await runHm1Preview(link,{signal:controller.signal,onFrame:()=>{frames++;queued=choices.shift()??null;if(frames===4)controller.abort();},
  takeFlash:()=>{const v=queued;queued=null;return v;},onFlashApplied:v=>applied.push(v)},100);
 assert.deepEqual(result,{frames:4,reason:'stopped'});
 assert.deepEqual(applied,['off','on','auto']);
 const got=link.requests.slice(11);
 assert.deepEqual(got,[previewFixture.start.request,previewFixture.busy.request,previewFixture.busy.request,
  flashPairs[2].request,previewFixture.busy.request,flashPairs[1].request,previewFixture.busy.request,flashPairs[0].request,previewFixture.busy.request,previewFixture.stop.request]);
 assert.equal(link.subscriptions,link.releases);
});
test('invalid flash, negative ACK, extra response data, timeout and disconnect fail closed with no shutter or retry',async()=>{
 const f=flashPairs[1];
 for(const [patch,msg] of [
  [()=>createInstaxPacket(0x8000,bytes(2),'response'),/refused flash/],
  [()=>createInstaxPacket(0x8000,bytes(0,0),'response'),/refused flash/],
  [()=>createInstaxPacket(0x8001,bytes(0),'response'),/opcode/],
  [()=>null,/timed out/],
  [(_r,fail)=>{fail(Error('Disconnected'));return null;},/Disconnected/]
 ]){
  const link=previewLink((r,i,fail)=>i===14?patch(r,fail):r,flashPairs);
  let frames=0;
  await assert.rejects(runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>frames++,
   takeFlash:()=>frames?'on':null,onFlashApplied:()=>assert.fail('No ACK'),takeCapture:()=>0,onCaptured:()=>assert.fail('No shutter')},30),msg);
  assert.equal(link.requests.filter(x=>x===f.request).length,1);assert.equal(link.requests.at(-1),f.request);
  assert.equal(link.subscriptions,link.releases);
 }
 const invalid=previewLink(undefined,flashPairs);
 await assert.rejects(runHm1Preview(invalid,{signal:new AbortController().signal,onFrame:()=>{},takeFlash:()=>({flash:'on',timer:10}),onFlashApplied:()=>assert.fail('No setting')},50),/Unsupported HM1 flash setting/);
 assert.equal(invalid.requests.length,14);assert.equal(invalid.subscriptions,invalid.releases);
});
test('shutter after acknowledged flash and another preview image; no timer or generic command',async()=>{
 const f=flashPairs[1],link=shutterLink(undefined,{busy:false,flash:f}),applied=[];
 let queued='on',frames=0,photo;
 const result=await runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>frames++,takeFlash:()=>{const v=queued;queued=null;return v;},onFlashApplied:v=>applied.push(v),takeCapture:()=>0,onCaptured:p=>photo=p},100);
 assert.deepEqual(result,{frames:2,reason:'captured'});assert.deepEqual(applied,['on']);assert.ok(photo);
 const i=link.requests.indexOf(f.request);assert.equal(link.requests[i+1],previewFixture.busy.request);assert.equal(link.requests[i+2],shutterFixture.pairs[0].request);
 assert.equal(link.subscriptions,link.releases);
});
test('abort while flash ACK is in flight stops without reporting flash applied or firing shutter',async()=>{
 const controller=new AbortController(),f=flashPairs[2],link=previewLink((r,i)=>{if(i===14)controller.abort();return r;},flashPairs);
 const result=await runHm1Preview(link,{signal:controller.signal,onFrame:()=>{},takeFlash:()=>f.flash,onFlashApplied:()=>assert.fail('Cancelled'),takeCapture:()=>0,onCaptured:()=>assert.fail('No shutter')},100);
 assert.equal(result.reason,'stopped');assert.equal(link.requests.at(-2),f.request);assert.equal(link.requests.at(-1),previewFixture.stop.request);
});


test('2-second and 10-second phone timers keep live frames flowing and send one identical shutter only after deadline',async()=>{
 await Promise.all([2,10].map(async timer=>{
  let queued=timer,startedAt,shutterAt,photo,frames=0,started=0;
  const countdown=[];
  const link=shutterLink((r,p)=>{if(p.opcode===0x8210)shutterAt=performance.now();return r;},{busy:false,timed:true});
  const result=await runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>frames++,
   takeCapture:()=>{const v=queued;queued=null;if(v!==null)startedAt=performance.now();return v;},
   onCountdown:s=>countdown.push(s),onCaptureStarted:()=>started++,onCaptured:p=>photo=p},100);
  assert.ok(shutterAt-startedAt>=timer*1000,'Shutter must not fire early');
  assert.equal(result.reason,'captured');assert.ok(frames>2);assert.equal(started,1);assert.ok(photo);
  assert.equal(countdown[0],timer);assert.equal(countdown.at(-1),1);
  assert.ok(countdown.every((x,i)=>i===0||x<countdown[i-1]));
  assert.equal(link.requests.filter(x=>x===shutterFixture.pairs[0].request).length,1);
  assert.ok(!link.requests.some(x=>[0x8000,0x8001,0x8230,0x1080].includes(decodeInstaxPacket(fromHex(x)).opcode)));
  assert.equal(link.subscriptions,link.releases);
 }));
});
test('cancel a queued phone countdown, then explicitly request a new immediate shutter without a stale request',async()=>{
 let queued=10,cancelled=false,cancelCount=0,photo,started=0;const link=shutterLink(undefined,{busy:false,timed:true});
 const result=await runHm1Preview(link,{signal:new AbortController().signal,onFrame:()=>{},
  takeCapture:()=>{const v=queued;queued=null;return v;},onCountdown:()=>{cancelled=true;},
  isCountdownCancelled:()=>cancelled,onCountdownCancelled:()=>{cancelCount++;cancelled=false;queued=0;},
  onCaptureStarted:()=>started++,onCaptured:p=>photo=p},100);
 assert.equal(result.reason,'captured');assert.equal(cancelCount,1);assert.equal(started,1);assert.ok(photo);
 assert.equal(link.requests.filter(x=>x===shutterFixture.pairs[0].request).length,1);
 assert.equal(link.subscriptions,link.releases);
});
test('cancel before countdown consumption, background abort, timeout, and disconnect cannot fire a scheduled shutter',async()=>{
 const immediate=new AbortController(),before=previewLink();
 let called=0;
 await runHm1Preview(before,{signal:immediate.signal,onFrame:()=>{},takeCapture:()=>2,isCountdownCancelled:()=>true,
  onCountdownCancelled:()=>{called++;immediate.abort();},onCountdown:()=>assert.fail('Cancelled before countdown'),onCaptured:()=>assert.fail('No shot')},100);
 assert.equal(called,1);assert.equal(before.requests.at(-1),previewFixture.stop.request);
 const background=new AbortController(),aborted=previewLink();
 const stopped=await runHm1Preview(aborted,{signal:background.signal,onFrame:()=>{},takeCapture:()=>10,onCountdown:()=>background.abort(),onCaptured:()=>assert.fail('No shot')},100);
 assert.equal(stopped.reason,'stopped');assert.equal(aborted.requests.at(-1),previewFixture.stop.request);
 const expired=previewLink();
 const limit=await runHm1Preview(expired,{signal:new AbortController().signal,onFrame:()=>{},takeCapture:()=>10,onCaptured:()=>assert.fail('No shot')},100,250);
 assert.equal(limit.reason,'time-limit');assert.equal(expired.requests.at(-1),previewFixture.stop.request);
 const lost=previewLink((r,i,fail)=>{if(i===14){fail(Error('Disconnected'));return null;}return r;});
 await assert.rejects(runHm1Preview(lost,{signal:new AbortController().signal,onFrame:()=>{},takeCapture:()=>10,onCaptured:()=>assert.fail('No shot')},100),/Disconnected/);
 for(const l of [before,aborted,expired,lost]){
  assert.ok(!l.requests.includes(shutterFixture.pairs[0].request));assert.equal(l.subscriptions,l.releases);
 }
 const bad=previewLink();
 await assert.rejects(runHm1Preview(bad,{signal:new AbortController().signal,onFrame:()=>{},takeCapture:()=>3,onCaptured:()=>assert.fail('No shot')},100),/Unsupported phone self-timer/);
 assert.ok(!bad.requests.includes(shutterFixture.pairs[0].request));
});

const {runHm1Print,hm1PrintChunk,copyCompletedHm1Print,HM1_PRINT_CHUNK,HM1_PRINT_LIMIT}=load('hm1Print');
const printFixture=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-print.json'),'utf8'));
// Structural JPEG test bytes, not a valid decoded image or private capture.
// Android separately decodes its prepared JPEG before submitting it.
const printJpeg=new Uint8Array(printFixture.image.bytes);
printJpeg.set(jpegHeader.slice(0,-2));printJpeg.set([255,217],printJpeg.length-2);
function printLink(change=(reply)=>reply,{film=5,flags=0x30,busy=2,firmware='3.09'}={}){
 let receive,fail,subscribed=0,released=0,polls=0,commit=false;
 const requests=[];
 return {requests,get released(){return released;},subscribe(r,f){assert.equal(subscribed,released);subscribed++;receive=r;fail=f;return ()=>{released++;};},
 async write(frame){
  const i=requests.length;requests.push(frame.slice());const packet=decodeInstaxPacket(frame);let reply;
  const status=film=>createInstaxPacket(2,bytes(0,2,flags|film,0,0,12,0,0,0,6),'response');
  if(i<hm1.length){
   assert.equal(packetHex(frame),hm1[i].request);reply=fromHex(hm1[i].response);
   if(packet.opcode===2&&packet.payload[0]===2)reply=status(film);
   if(packet.opcode===1&&packet.payload[0]===5&&firmware!=='3.09')reply=R(1,5,4,...Buffer.from(firmware));
  }else if(packet.opcode===0x1000){assert.equal(packetHex(frame),printFixture.start.request);reply=fromHex(printFixture.start.response);}
  else if(packet.opcode===0x1001){const index=new DataView(packet.payload.buffer,packet.payload.byteOffset).getUint32(0);assert.equal(packet.payload.length,9884);reply=fromHex(printFixture.chunkAcks[index]);}
  else if(packet.opcode===0x1002){assert.equal(packetHex(frame),printFixture.end.request);reply=fromHex(printFixture.end.response);}
  else if(packet.opcode===0x1080){assert.equal(packetHex(frame),printFixture.commit.request);assert.equal(commit,false);commit=true;reply=fromHex(printFixture.commit.response);}
  else if(packet.opcode===2&&packet.payload[0]===2)reply=commit?(polls++<busy?fromHex(printFixture.busy.response):status(film-1)):status(film);
  else assert.fail('Unexpected print opcode '+packet.opcode);
  reply=change(reply,packet,i,fail);
  if(reply)for(let j=0;j<reply.length;j+=3)receive(reply.slice(j,j+3));
  return true;
 }};
}
const opList=link=>link.requests.map(r=>decodeInstaxPacket(r).opcode);
test('HM1 print fixture control checksums, six indexed 9880-byte chunks and final zero padding',()=>{
 for(const p of [printFixture.start,printFixture.end,printFixture.before,printFixture.commit,printFixture.busy,printFixture.after])for(const hex of Object.values(p))assert.ok(validatePacket(fromHex(hex)));
 for(const a of printFixture.chunkAcks)assert.ok(validatePacket(fromHex(a)));
 const chunks=Array.from({length:6},(_,i)=>hm1PrintChunk(printJpeg,i));
 const data=Buffer.concat(chunks.map(c=>Buffer.from(decodeInstaxPacket(c).payload.slice(4))));
 assert.deepEqual(data.subarray(0,printJpeg.length),Buffer.from(printJpeg));assert.ok(data.subarray(printJpeg.length).every(x=>x===0));
 assert.equal(data.length-printJpeg.length,2143);assert.ok(chunks.every(c=>c.length===9891));assert.throws(()=>hm1PrintChunk(printJpeg,6));
});
test('one confirmed HM1 print, exact upload order, observed busy polling, immutable completed image',async()=>{
 const link=printLink(),progress=[];
 const result=await runHm1Print(link,printJpeg,{signal:new AbortController().signal,onProgress:p=>progress.push(p)},200,1,1000);
 assert.deepEqual(result,{filmBefore:5,filmAfter:4});
 assert.equal(opList(link).filter(x=>x===0x1080).length,1);assert.equal(opList(link).filter(x=>x===0x1001).length,6);
 assert.deepEqual(opList(link).slice(hm1.length),[0x1000,...Array(6).fill(0x1001),0x1002,2,0x1080,2,2,2]);
 assert.equal(link.released,2);assert.deepEqual(copyCompletedHm1Print(result),printJpeg);
 const copy=copyCompletedHm1Print(result);copy[0]=0;assert.equal(copyCompletedHm1Print(result)[0],255);
 assert.throws(()=>copyCompletedHm1Print({...result}));assert.equal(progress.at(-1).stage,'printing');
});
test('print refuses wrong firmware, zero film, unknown flags or excess JPEG without upload',async()=>{
 for(const args of [{firmware:'3.08'},{film:0},{flags:0x20}]){
  const link=printLink(undefined,args);
  await assert.rejects(runHm1Print(link,printJpeg,{signal:new AbortController().signal},40,1,100));
  assert.ok(opList(link).every(x=>x<3));
 }
 const link=printLink();const large=new Uint8Array(HM1_PRINT_LIMIT+1);large.set(jpegHeader.slice(0,-2));large.set([255,217],large.length-2);
 await assert.rejects(runHm1Print(link,large,{signal:new AbortController().signal}));assert.equal(link.requests.length,0);
});
test('refused chunk size, wrong index, corrupt ACK, pre-commit count change and cancellation never initiate print',async()=>{
 const cases=[
  (r,p)=>p.opcode===0x1000?R(0x1000,0,0,7,16):r,
  (r,p)=>p.opcode===0x1001?R(0x1001,0,0,0,9):r,
  (r,p)=>p.opcode===0x1002?bytes(...r.slice(0,-1),0):r,
  (r,p,i)=>i>=hm1.length&&p.opcode===2?fromHex(printFixture.after.response):r
 ];
 for(const change of cases){const link=printLink(change);await assert.rejects(runHm1Print(link,printJpeg,{signal:new AbortController().signal},40,1,100));assert.ok(!opList(link).includes(0x1080));}
 const abort=new AbortController(),link=printLink();
 await assert.rejects(runHm1Print(link,printJpeg,{signal:abort.signal,onProgress:p=>{if(p.stage==='uploading'&&p.sent===1)abort.abort();}},40,1,100),/No print command sent/);
 assert.equal(opList(link).filter(x=>x===0x1001).length,1);assert.ok(!opList(link).includes(0x1080));
});
test('ambiguous print acknowledgement, disconnect or busy deadline never resends commit',async()=>{
 for(const change of [
  (r,p)=>p.opcode===0x1080?null:r,
  (r,p,i,fail)=>{if(p.opcode===0x1080){fail(Error('disconnect'));return null;}return r;},
  (r,p)=>p.opcode===0x1080?R(0x1080,0xff):r
 ]){
  const link=printLink(change);
  await assert.rejects(runHm1Print(link,printJpeg,{signal:new AbortController().signal},25,1,100),/Print may have occurred/);
  assert.equal(opList(link).filter(x=>x===0x1080).length,1);
 }
 const link=printLink(undefined,{busy:999});await assert.rejects(runHm1Print(link,printJpeg,{signal:new AbortController().signal},25,2,20),/Print may have occurred/);
 assert.equal(opList(link).filter(x=>x===0x1080).length,1);
});

const {runHm1PrintedPhoto,copyReceivedHm1Photo,HM1_RECEIVE_CHUNK,HM1_RECEIVE_LIMIT}=load('hm1PrintedPhoto');
const receiveFixture=JSON.parse(fs.readFileSync(path.join(root,'fixtures/hm1-printed-photo.json'),'utf8'));
// Entirely synthetic byte pattern for the observed packet lengths; not the captured photograph.
const receiveJpeg=new Uint8Array(receiveFixture.imageBytes);
receiveJpeg.set(jpegHeader.slice(0,-2));receiveJpeg.set([255,217],receiveJpeg.length-2);
function receiveLink(change=(reply)=>reply){
 const requests=[];let receive,fail,subscribed=0,released=0;
 return {requests,get released(){return released;},subscribe(r,f){assert.equal(subscribed,released);subscribed++;receive=r;fail=f;return ()=>{released++;};},
 async write(frame){
  const i=requests.length;requests.push(frame.slice());const packet=decodeInstaxPacket(frame);
  let reply;if(i<hm1.length){assert.equal(packetHex(frame),hm1[i].request);reply=fromHex(hm1[i].response);}
  else if(packet.opcode===0x8100){assert.equal(packetHex(frame),receiveFixture.list.request);reply=fromHex(receiveFixture.list.response);}
  else if(packet.opcode===0x8101){assert.equal(packetHex(frame),receiveFixture.start.request);reply=fromHex(receiveFixture.start.response);}
  else if(packet.opcode===0x8102){
   const idx=new DataView(packet.payload.buffer,packet.payload.byteOffset).getUint32(0);
   assert.equal(packetHex(frame),receiveFixture.chunkRequests[idx]);
   reply=createInstaxPacket(0x8102,bytes(0,...packet.payload,...receiveJpeg.subarray(idx*HM1_RECEIVE_CHUNK,(idx+1)*HM1_RECEIVE_CHUNK)),'response');
  }else if(packet.opcode===0x8103){assert.equal(packetHex(frame),receiveFixture.end.request);reply=fromHex(receiveFixture.end.response);}
  else if(packet.opcode===0x8108){assert.equal(packetHex(frame),receiveFixture.uninterpretedFinal.request);reply=fromHex(receiveFixture.uninterpretedFinal.response);}
  else assert.fail('Unexpected receive opcode '+packet.opcode);
  reply=change(reply,packet,i,fail,receive);
  if(reply)for(let j=0;j<reply.length;j+=157)receive(reply.slice(j,j+157));
  return true;
 }};
}
const receiveOpts=()=>({signal:new AbortController().signal,persistOriginal:async()=>{}});
test('printed-photo captured control frames and indexed short last chunk',()=>{
 for(const pair of [receiveFixture.list,receiveFixture.start,receiveFixture.end,receiveFixture.uninterpretedFinal]){
  assert.ok(validatePacket(fromHex(pair.request)));assert.ok(validatePacket(fromHex(pair.response)));
 }
 for(const c of receiveFixture.chunkRequests)assert.ok(validatePacket(fromHex(c)));
 assert.equal(6*HM1_RECEIVE_CHUNK+13,receiveFixture.imageBytes);
 assert.deepEqual(receiveFixture.chunkPayloadLengths,[9885,9885,9885,9885,9885,9885,18]);
});
test('HM1 printed-photo retrieval protects original before exact printed-image completion; no shutter or print',async()=>{
 const link=receiveLink(),progress=[];let persisted=false;
 const result=await runHm1PrintedPhoto(link,{...receiveOpts(),onProgress:p=>progress.push(p),persistOriginal:async photo=>{assert.deepEqual(copyReceivedHm1Photo(photo),receiveJpeg);assert.ok(!opList(link).includes(0x8108));persisted=true;}},150);assert.equal(persisted,true);
 assert.deepEqual(result,{width:600,height:800,bytes:59293,slot:0});
 assert.deepEqual(copyReceivedHm1Photo(result),receiveJpeg);const copy=copyReceivedHm1Photo(result);copy[0]=0;assert.equal(copyReceivedHm1Photo(result)[0],255);
 assert.throws(()=>copyReceivedHm1Photo({...result}),/Not a completed/);
 assert.deepEqual(opList(link).slice(hm1.length),[0x8100,0x8101,...Array(7).fill(0x8102),0x8103,0x8108]);
 assert.equal(progress.filter(x=>x.stage==='receiving').at(-1).received,7);assert.equal(link.released,2);
});
test('printed transfer rejects unsupported list marker or firmware, bad size, chunk size, index, truncated data and checksum',async()=>{
 for(const bad of [
  (r,p)=>p.opcode===1&&p.payload[0]===5?R(1,5,4,...Buffer.from('3.08')):r,
  (r,p)=>p.opcode===0x8100?R(0x8100,4,...new Uint8Array(24)):r,
  (r,p)=>p.opcode===0x8100?R(0x8100,8,8,...new Uint8Array(23)):r,
  (r,p)=>p.opcode===0x8101?R(0x8101,2,0,3,0,0,0,0,0x26,0x98):r,
  (r,p)=>p.opcode===0x8101?R(0x8101,2,0,0,0xe7,0x9d,0,0,0,1):r,
  (r,p)=>p.opcode===0x8102?R(0x8102,0,0,0,1,...new Uint8Array(9880)):r,
  (r,p)=>p.opcode===0x8102?R(0x8102,0,0,0,0,255,216):r,
  (r,p)=>p.opcode===0x8102?Uint8Array.from(r,(v,i)=>i===r.length-1?v^1:v):r,
  (r,p)=>p.opcode===0x8103?R(0x8103,1):r
 ]){
  const link=receiveLink(bad);await assert.rejects(runHm1PrintedPhoto(link,receiveOpts(),50));assert.ok(opList(link).every(op=>[0,1,2,0x8100,0x8101,0x8102,0x8103].includes(op)));assert.equal(link.released,opList(link).includes(0x8100)?2:1);
 }
});
test('printed-photo retrieval cancels and bounds missing/duplicate replies or disconnects with no retry',async()=>{
 const a=new AbortController(),link=receiveLink();
 await assert.rejects(runHm1PrintedPhoto(link,{...receiveOpts(),signal:a.signal,onProgress:p=>{if(p.stage==='receiving'&&p.received===1)a.abort();}},50),/cancelled/);
 assert.equal(opList(link).filter(op=>op===0x8102).length,1);assert.ok(!opList(link).includes(0x8103));assert.equal(link.released,2);
 for(const change of [
  (r,p)=>p.opcode===0x8101?null:r,
  (r,p,i,fail)=>{if(p.opcode===0x8102){fail(Error('disconnected'));return null;}return r;},
  (r,p)=>p.opcode===0x8100?bytes(...r,...r):r
 ]){const link=receiveLink(change);await assert.rejects(runHm1PrintedPhoto(link,receiveOpts(),40));assert.equal(opList(link).filter(op=>op===0x8100).length,1);assert.ok(!opList(link).includes(0x8103));}
 const stalled=receiveLink(),original=stalled.write;stalled.write=async f=>{await original(f);if(decodeInstaxPacket(f).opcode===0x8101)await new Promise(()=>{});return true;};
 await assert.rejects(runHm1PrintedPhoto(stalled,receiveOpts(),40),/timed out/);
 assert.ok(!opList(stalled).includes(0x8102));assert.equal(stalled.released,2);
});


// Never repeatedly open an empty camera sending queue.
test('empty printed queue closes after one list query without completion',async()=>{
 const link=receiveLink((r,p)=>p.opcode===0x8100?R(0x8100,...new Uint8Array(25)):r);
 await assert.rejects(runHm1PrintedPhoto(link,receiveOpts(),100),/No supported single printed photo/);
 assert.deepEqual(opList(link).slice(hm1.length),[0x8100]);assert.equal(link.released,2);
});
test('failed original persistence never acknowledges or retries',async()=>{
 const link=receiveLink();
 await assert.rejects(runHm1PrintedPhoto(link,{...receiveOpts(),persistOriginal:async()=>{throw Error('Disk full');}},100),/Disk full/);
 assert.ok(!opList(link).includes(0x8108));assert.equal(link.released,2);
});
test('completion rejection or timeout does not retry; protected original remains available',async()=>{
 for(const refused of [true,false]){
  let protectedPhoto;
  const link=receiveLink((r,p)=>p.opcode===0x8108?(refused?R(0x8108,1):null):r);
  await assert.rejects(runHm1PrintedPhoto(link,{...receiveOpts(),persistOriginal:async photo=>{protectedPhoto=photo;}},100));
  assert.deepEqual(copyReceivedHm1Photo(protectedPhoto),receiveJpeg);
  assert.equal(opList(link).filter(op=>op===0x8108).length,1);assert.equal(link.released,2);
 }
});


test('Android transport keeps one acknowledged socket across operations and fails closed on idle data or errors',async()=>{
 const state={connected:false,connects:0,disconnects:0,receiver:null,disconnected:null,disabled:null,fail:false};
 const removable={remove(){}};
 const device={address:'mock-hm1',name:'INSTAX mock',isConnected:async()=>state.connected,
  connect:async()=>{state.connects++;state.connected=true;return true;},
  disconnect:async()=>{state.disconnects++;state.connected=false;state.disconnected?.({device});return true;},
  onDataReceived:listener=>{state.receiver=listener;return {remove:()=>{state.receiver=null;}};},
  write:async()=>true};
 const native={getBondedDevices:async()=>[device],getConnectedDevices:async()=>state.connected?[device]:[],isBluetoothEnabled:async()=>true,onDeviceDisconnected:fn=>{state.disconnected=fn;return removable;},onBluetoothDisabled:fn=>{state.disabled=fn;return removable;}};
 const clean=async link=>{
  const release=link.subscribe(()=>{},()=>{});
  try{assert.equal(await link.write(bytes(1)),true);if(state.fail)throw Error('mock uncertain outcome');return {filmBefore:5,filmAfter:4};}finally{release();}
 };
 const file=path.join(root,'../deviceTransport.android.ts'),m={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('module','exports','require',js)(m,m.exports,n=>{
  if(n==='react-native')return {Platform:{Version:35},PermissionsAndroid:{PERMISSIONS:{BLUETOOTH_CONNECT:'c',BLUETOOTH_SCAN:'s'},RESULTS:{GRANTED:'granted'},requestMultiple:async()=>({c:'granted',s:'granted'})}};
  if(n==='./liplaySocket.android')return native;
  if(n.endsWith('liplayStatusSession'))return {...load('liplayStatusSession'),readLiPlayStatus:clean};
  if(n.endsWith('hm1Preview'))return {runHm1Preview:clean};
  if(n.endsWith('hm1Print'))return {runHm1Print:clean};
  if(n.endsWith('hm1PrintedPhoto'))return {runHm1PrintedPhoto:clean};
  if(n.endsWith('capabilities'))return load('capabilities');
  throw Error(n);
 });
 const t=m.exports,profile={id:device.address,address:device.address,name:device.name,connected:false};
 const closed=[];const unsubscribe=t.subscribeDisconnected(a=>closed.push(a));
 await t.connectDevice(profile);await t.readCameraStatus(profile);await t.runCameraPreview(profile,{});await t.runCameraPrint(profile,bytes(1),{});await t.receiveCameraPrintedPhoto(profile,{});
 assert.equal(state.connects,1);assert.equal(state.disconnects,0);assert.equal((await t.discoverPaired())[0].connected,true);
 state.receiver({data:'QQ=='});await new Promise(r=>setImmediate(r));assert.equal(state.disconnects,1);assert.equal((await t.discoverPaired())[0].connected,false);assert.ok(closed.includes(profile.address));
 await t.connectDevice(profile);state.fail=true;
 await assert.rejects(()=>t.runCameraPrint(profile,bytes(1),{}),/mock uncertain/);assert.equal(state.disconnects,2);
 unsubscribe();
});

test('Expo RFCOMM adapter preserves hex bytes and ignores stale disconnects and chunks',async()=>{
 const listeners={},writes=[],tokens=[];
 const socket={paired:async()=>[{name:'INSTAX',address:'camera'}],
  enabled:async()=>true,connected:async()=>'camera',
  connect:async(_,token)=>{tokens.push(token);return true;},disconnect:async()=>true,
  addListener:(name,fn)=>{listeners[name]=fn;return {remove(){delete listeners[name];}};},
  write:async(address,hex)=>{writes.push([address,hex]);return true;}};
 const file=path.join(root,'../liplaySocket.android.ts'),m={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('module','exports','require',js)(m,m.exports,n=>{
   assert.equal(n,'expo');return {requireNativeModule:name=>{assert.equal(name,'LiPlaySocket');return socket;}};
 });
 const api=m.exports.default, [device]=await api.getBondedDevices(),events=[];
 api.onDeviceDisconnected(e=>events.push(e.device.address));
 const first=device.connect();
 await assert.rejects(device.connect(),/already connecting/);
 assert.equal(await first,true);
 await device.disconnect();
 assert.equal(await device.connect(),true);
 await assert.rejects(device.connect(),/already connecting/);
 assert.equal(tokens.length,2);
 device.onDataReceived(e=>events.push(e.data));
 listeners.closed({generation:tokens[0],address:'camera'});
 listeners.data({generation:tokens[0],data:'old'});
 listeners.data({generation:tokens[1],data:'AP8='});
 await device.write('00ff');
 assert.deepEqual(writes,[['camera','00ff']]);
 listeners.closed({generation:tokens[1],address:'other'});
 listeners.data({generation:tokens[1],data:'still active'});
 listeners.closed({generation:tokens[1],address:'camera'});
 listeners.data({generation:tokens[1],data:'late'});
 assert.deepEqual(events,['AP8=','still active','camera']);
 socket.connect=async()=>false;
 assert.equal(await device.connect(),false);
 socket.connect=async()=>{throw Error('radio off');};
 await assert.rejects(device.connect(),/radio off/);
 socket.connect=async()=>true;
 assert.equal(await device.connect(),true);
});
