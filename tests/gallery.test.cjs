const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const crypto=require('node:crypto');
const root=path.join(__dirname,'../src/gallery');
const files=new Map(), kv=new Map();
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const asyncStorage={getItem:async k=>kv.get(k)||null,setItem:async(k,v)=>{kv.set(k,v);}};
const cache=new Map();
let writeFail=false;
const testPostview={width:800,height:600,shutterTimeMs:123456};
const postviewBytes=Uint8Array.from([255,216,255,42,255,217]);
function load(name){
 const file=path.resolve(root,name+'.ts');
 if(cache.has(file))return cache.get(file).exports;
 const module={exports:{}};cache.set(file,module);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const req=n=>{
   if(n==='fflate')return require('fflate');
   if(n==='@react-native-async-storage/async-storage')return asyncStorage;
   if(n==='../soundArchive')return {hash,readExifCapture:()=>null};
   if(n==='../protocol/hm1Preview')return {copyCompletedHm1Postview:photo=>{if(photo!==testPostview)throw Error('Not a completed HM1 shutter post-view.');return postviewBytes.slice();}};
   if(n==='../protocol/capabilities')return {requireVerified:()=>{throw Error('Hardware operation blocked: not verified');}};
   if(n==='./files')return {
     originalBytes:async input=>Uint8Array.from(input.bytes),
     persistFile:async(file,bytes)=>{if(writeFail)throw Error('Disk full');files.set(file.hash,Buffer.from(bytes));},
     fileUri:async file=>{if(!files.has(file.hash))throw Error('Missing media');return 'file://'+file.hash;}
   };
   return load(n);
 };
 new Function('module','exports','require',js)(module,module.exports,req);return module.exports;
}
const {mediaFormat,assertMediaSize,MAX_MEDIA_BYTES,mergeRecord,visibleKinds,isGalleryRecord}=load('model');
const {importGalleryPhoto,attachGalleryAudio,listGallery,importGalleryArchive,receiveCompletedCameraMedia,saveHm1Postview}=load('store');
const input=(name,bytes,mime)=>({name,bytes,uri:'file://fixture',mime});
const jpeg=input('DSCF0001.JPG',[255,216,255,217],'image/jpeg'),audio=input('DSCF0001.WAV',[82,73,70,70,1],'audio/wav');
test('canonical formats, type checks and nonempty bounded media',()=>{
 assert.deepEqual(mediaFormat('IMG.JPEG','image/jpeg','photo'),{extension:'jpg',mime:'image/jpeg'});
 assert.deepEqual(mediaFormat('audio','audio/wav','audio'),{extension:'wav',mime:'audio/wav'});
 assert.throws(()=>mediaFormat('image.exe','application/x-msdownload','photo'),/Unsupported/);
 assert.throws(()=>mediaFormat('x.png','audio/wav','photo'),/does not match/);
 for(const n of [0,-1,NaN,MAX_MEDIA_BYTES+1])assert.throws(()=>assertMediaSize(n));
});
test('identical bytes merge statuses and preserve source capture metadata',async()=>{
 const options={source:'camera-export',kinds:['printed','transferred'],sourceDate:123};
 const [first,second]=await Promise.all([importGalleryPhoto(jpeg,options),importGalleryPhoto(jpeg,{source:'device-import',kinds:['edited']})]);
 assert.equal(first.id,second.id);
 assert.equal((await listGallery()).items.length,1);
 assert.deepEqual(second.kinds,['printed','transferred','edited']);
 assert.deepEqual(second.sources,['camera-export','device-import']);
 assert.equal(second.sourceDate,123);
 assert.deepEqual(files.get(first.id),Buffer.from(jpeg.bytes));
 assert.ok(isGalleryRecord(second));
});
test('confirmed audio attaches as independent status without changing photo bytes',async()=>{
 const photo=(await listGallery()).items[0];
 const paired=await attachGalleryAudio(photo.id,audio);
 assert.deepEqual(visibleKinds(paired),['printed','sound','transferred','edited']);
 assert.ok(paired.audioUri);
 assert.deepEqual(files.get(paired.audio.hash),Buffer.from(audio.bytes));
 await assert.rejects(attachGalleryAudio(photo.id,input('other.wav',[1,2,3],'audio/wav')),/different recording/);
 assert.equal((await listGallery()).items[0].audio.hash,paired.audio.hash);
});
test('verified sound ZIP pair preserves exact bytes, capture and duplicate identity',async()=>{
 const p=Uint8Array.from([255,216,255,2,255,217]),a=Uint8Array.from([1,2,3]);
 const capture={local:'2024-03-04T05:06:07',offset:'+03:00',source:'user-confirmed'};
 const manifest=Buffer.from(JSON.stringify({photo:{sha256:hash(p),originalName:'original.jpg'},audio:{sha256:hash(a),originalName:'recording.wav'}}));
 const archive={capture,files:[{role:'photo',name:'photo.jpg',mime:'image/jpeg',bytes:p,sha256:hash(p)},{role:'sound',name:'sound.wav',mime:'audio/wav',bytes:a,sha256:hash(a)},{role:'manifest',name:'manifest.json',mime:'application/json',bytes:manifest,sha256:hash(manifest)}]};
 const r=await importGalleryArchive(archive);
 assert.deepEqual(r.capture,capture);assert.equal(r.photo.name,'original.jpg');assert.equal(r.audio.name,'recording.wav');assert.equal(r.archiveManifest,manifest.toString());assert.deepEqual(r.kinds,['sound']);assert.deepEqual(files.get(r.id),Buffer.from(p));
 assert.equal((await importGalleryArchive(archive)).id,r.id);
 await assert.rejects(importGalleryArchive({...archive,files:[archive.files[0],{...archive.files[1],sha256:'bad'}]}),/integrity/);
});
test('failed writes do not publish a partial record; missing media is reported',async()=>{
 const initial=(await listGallery()).items.length;
 writeFail=true;
 await assert.rejects(importGalleryPhoto(input('new.jpg',[255,216,255,6,7,8],'image/jpeg'),{source:'device-import',kinds:['edited']}),/Disk full/);
 writeFail=false;
 assert.equal((await listGallery()).items.length,initial);
 files.delete(hash(Uint8Array.from(jpeg.bytes)));
 const current=await listGallery();
 assert.equal(current.unavailable,1);assert.equal(current.items.length,initial-1);
});
test('direct camera receiver never weakens verified hardware gate',async()=>{
 await assert.rejects(receiveCompletedCameraMedia({name:'camera.jpg',bytes:Uint8Array.from(jpeg.bytes)},{printed:true}),/not verified/);
});

test('completed post-view saves exact received bytes under separate transferred provenance, not printed',async()=>{
 await assert.rejects(saveHm1Postview({...testPostview}),/Not a completed/);
 const r=await saveHm1Postview(testPostview);
 assert.deepEqual(r.sources,['remote-postview']);assert.deepEqual(r.kinds,['transferred']);
 assert.deepEqual([r.width,r.height],[800,600]);assert.equal(r.sourceDate,123456);
 assert.deepEqual(files.get(r.id),Buffer.from(postviewBytes));assert.ok(isGalleryRecord(r));
 assert.equal((await saveHm1Postview(testPostview)).id,r.id);
});
