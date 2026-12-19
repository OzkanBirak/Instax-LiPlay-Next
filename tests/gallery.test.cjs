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
let writeFail=false,renderFail=false,copyFail=false;
const copies=[];
const viewCalls=[],renderedFiles=new Map();
const testPostview={width:800,height:600,shutterTimeMs:123456};
const testReceived={width:800,height:600,bytes:6,slot:0};
const testReceivedPortrait={width:600,height:800,bytes:6,slot:0};
const portraitBytes=Uint8Array.from([255,216,255,72,255,217]);
const receivedBytes=Uint8Array.from([255,216,255,71,255,217]);
const testPrint={filmBefore:5,filmAfter:4};
const printBytes=Uint8Array.from([255,216,255,24,255,217]);
const postviewBytes=Uint8Array.from([255,216,255,42,255,217]);
function load(name){
 const file=path.resolve(root,name+'.ts');
 if(cache.has(file))return cache.get(file).exports;
 const module={exports:{}};cache.set(file,module);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const req=n=>{
   if(n==='fflate'||n==='exifreader')return require(n);
   if(n==='@react-native-async-storage/async-storage')return asyncStorage;
   if(n==='../soundArchive')return {hash,readExifCapture:()=>null};
   if(n==='expo-image-manipulator')return {SaveFormat:{PNG:'png'},ImageManipulator:{manipulate:uri=>{
     let rotation=0;
     return {rotate:r=>{rotation=r;},release(){},async renderAsync(){
       if(renderFail)throw Error('Image decode failed');
       assert.ok(files.has(uri.slice('file://'.length)),'must render persisted original');
       viewCalls.push({uri,rotation});
       const original=files.get(uri.slice('file://'.length));
       const portrait=original[3]===72;
       const width=rotation%180?(portrait?800:600):(portrait?600:800),height=rotation%180?(portrait?600:800):(portrait?800:600);
       return {width,height,release(){},async saveAsync({format}){
         assert.equal(format,'png');
         const pixels=new Uint8Array(width*height*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=rotation%256;pixels[i+3]=255;}
         const bytes=new Uint8Array(require('upng-js').encode([pixels.buffer],width,height,0));
         const viewUri='file://rendered-'+viewCalls.length;renderedFiles.set(viewUri,bytes);return {uri:viewUri,width,height};
       }};
     }};
   }}};
   if(n==='../protocol/hm1PrintedPhoto')return {copyReceivedHm1Photo:photo=>{if(photo===testReceivedPortrait)return portraitBytes.slice();if(photo!==testReceived)throw Error('Not a completed HM1 printed-photo transfer.');return receivedBytes.slice();}};
   if(n==='../protocol/hm1Print')return {copyCompletedHm1Print:result=>{if(result!==testPrint)throw Error('Not a completed HM1 print.');return printBytes.slice();}};
   if(n==='../protocol/hm1Preview')return {copyCompletedHm1Postview:photo=>{if(photo!==testPostview)throw Error('Not a completed HM1 shutter post-view.');return postviewBytes.slice();}};
   if(n==='../protocol/capabilities')return {requireVerified:()=>{throw Error('Hardware operation blocked: not verified');}};
   if(n==='./deviceCopy')return {copyToDevice:async(record,bytes)=>{copies.push({id:record.id,bytes});if(copyFail)throw Error('Permission denied');return 'saved';}};
   if(n==='./files')return {
     originalBytes:async input=>Uint8Array.from(input.bytes||renderedFiles.get(input.uri)||files.get(input.uri.replace('file://',''))),
     persistFile:async(file,bytes)=>{if(writeFail)throw Error('Disk full');files.set(file.hash,Buffer.from(bytes));},
     fileUri:async file=>{if(!files.has(file.hash))throw Error('Missing media');return 'file://'+file.hash;}
   };
   return load(n);
 };
 new Function('module','exports','require',js)(module,module.exports,req);return module.exports;
}
const {mediaFormat,assertMediaSize,MAX_MEDIA_BYTES,mergeRecord,visibleKinds,isGalleryRecord,localPhoto,postviewDimensions}=load('model');
const {importGalleryPhoto,attachGalleryAudio,listGallery,importGalleryArchive,receiveCompletedCameraMedia,saveHm1Postview,saveHm1PrintedCopy,saveHm1PrintedTransfer,stageHm1PrintedTransfer,rotateGalleryPostview}=load('store');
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

test('completed post-view saves exact received bytes and a separate lossless oriented view',async()=>{
 await assert.rejects(saveHm1Postview({...testPostview}),/Not a completed/);
 await assert.rejects(saveHm1Postview(testPostview,45),/Invalid post-view rotation/);
 const r=await saveHm1Postview(testPostview,90);
 assert.deepEqual(r.sources,['remote-postview']);assert.deepEqual(r.kinds,['transferred']);
 assert.deepEqual([r.width,r.height],[800,600]);assert.equal(r.sourceDate,123456);
 assert.deepEqual(files.get(r.id),Buffer.from(postviewBytes));assert.ok(isGalleryRecord(r));
 assert.equal(r.postviewRotation,90);assert.equal(r.displayPhoto.extension,'png');
 assert.notEqual(r.displayUri,r.uri);assert.equal(localPhoto(r).uri,r.displayUri);
 const png=files.get(r.displayPhoto.hash);assert.equal(png.readUInt32BE(16),600);assert.equal(png.readUInt32BE(20),800);
 assert.deepEqual(viewCalls.at(-1),{uri:r.uri,rotation:90});
 const n=viewCalls.length;assert.equal((await saveHm1Postview(testPostview,90)).id,r.id);assert.equal(viewCalls.length,n);
 assert.equal((await listGallery()).items.find(x=>x.id===r.id).displayUri,r.displayUri);
 assert.equal(viewCalls.length,n);
 for(const angle of [180,270,0,90]){
  const x=await rotateGalleryPostview(r.id);assert.equal(x.postviewRotation,angle);
  if(angle===0){assert.equal(x.displayUri,undefined);assert.equal(localPhoto(x).uri,r.uri);}
  else{const p=files.get(x.displayPhoto.hash),dims=postviewDimensions(angle);assert.equal(p.readUInt32BE(16),dims.width);assert.equal(p.readUInt32BE(20),dims.height);assert.deepEqual(viewCalls.at(-1),{uri:r.uri,rotation:angle});}
  assert.deepEqual(files.get(r.id),Buffer.from(postviewBytes));assert.equal(x.id,r.id);
 }
 await assert.rejects(rotateGalleryPostview('not-found'),/not found/);
});
test('legacy landscape post-view migrates to confirmed 90-degree default; failures leave original accessible and retryable',async()=>{
 const key='instax-gallery-index-v1',rows=JSON.parse(kv.get(key)),old=rows.find(r=>r.sources.includes('remote-postview'));
 const others=rows.filter(r=>r.id!==old.id);
 delete old.postviewRotation;delete old.displayPhoto;
 kv.set(key,JSON.stringify([old,...others]));assert.ok(isGalleryRecord(old));
 renderFail=true;
 const failed=await listGallery();const f=failed.items.find(r=>r.id===old.id);
 assert.equal(f.orientationUnavailable,true);assert.equal(localPhoto(f).uri,f.uri);
 assert.equal(failed.orientationUnavailable,1);
 assert.deepEqual(files.get(old.id),Buffer.from(postviewBytes));
 renderFail=false;
 const migrated=await listGallery(),r=migrated.items.find(x=>x.id===old.id);
 assert.equal(r.postviewRotation,90);assert.equal(r.orientationUnavailable,false);
 assert.equal(migrated.orientationUnavailable,0);
 assert.deepEqual(JSON.parse(kv.get(key)).filter(x=>x.id!==old.id),others);
 assert.deepEqual(files.get(old.id),Buffer.from(postviewBytes));
 assert.equal(isGalleryRecord({...old,postviewRotation:45}),false);
 assert.equal(isGalleryRecord({...old,postviewRotation:90}),false);
 assert.equal(isGalleryRecord({...old,postviewRotation:0,displayPhoto:r.displayPhoto}),false);
});

test('printed copy requires a completed print result and preserves uploaded bytes without claiming a camera download',async()=>{
 await assert.rejects(saveHm1PrintedCopy({...testPrint}),/Not a completed/);
 const record=await saveHm1PrintedCopy(testPrint);
 assert.deepEqual(record.kinds,['printed','edited']);assert.deepEqual(record.sources,['hm1-print']);
 assert.deepEqual(files.get(record.id),Buffer.from(printBytes));assert.ok(isGalleryRecord(record));
 assert.equal((await saveHm1PrintedCopy(testPrint)).id,record.id);
});

test('printed-photo transfer saves exact camera bytes with both Gallery categories and separate provenance',async()=>{
 await assert.rejects(saveHm1PrintedTransfer({...testReceived}),/Not a completed/);
 const beforeCopies=copies.length;
 const staged=await stageHm1PrintedTransfer(testReceived);
 assert.deepEqual(files.get(staged.id),Buffer.from(receivedBytes));
 assert.equal(copies.length,beforeCopies,'must not request device save before acknowledgement');
 assert.ok(JSON.parse(kv.get('instax-gallery-index-v1')).some(r=>r.id===staged.id));
 const item=await saveHm1PrintedTransfer(testReceived);
 assert.equal(item.id,staged.id);
 assert.deepEqual(item.kinds,['printed','transferred']);assert.deepEqual(item.sources,['hm1-printed-transfer']);
 assert.deepEqual(files.get(item.id),Buffer.from(receivedBytes));assert.ok(isGalleryRecord(item));
 assert.equal((await saveHm1PrintedTransfer(testReceived)).id,item.id);
 assert.equal(item.postviewRotation,90);assert.equal(localPhoto(item).uri,item.displayUri);
 const png=files.get(item.displayPhoto.hash);assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[600,800]);
 assert.deepEqual(viewCalls.at(-1),{uri:item.uri,rotation:90});
 await assert.rejects(saveHm1PrintedTransfer(testReceived,45),/Invalid printed-photo rotation/);
 const manual=await saveHm1PrintedTransfer(testReceived,270);assert.equal(manual.postviewRotation,270);
 assert.equal((await saveHm1PrintedTransfer(testReceived)).postviewRotation,270,'default save preserves existing selected rotation');
 assert.equal((await rotateGalleryPostview(item.id)).postviewRotation,0);
 assert.equal((await rotateGalleryPostview(item.id)).postviewRotation,90);
 assert.deepEqual(files.get(item.id),Buffer.from(receivedBytes));
});

test('previously received landscape JPEG migrates without another transfer, portrait JPEG is not rotated automatically',async()=>{
 const key='instax-gallery-index-v1',rows=JSON.parse(kv.get(key));
 const old=rows.find(r=>r.sources.includes('hm1-printed-transfer')),others=rows.filter(r=>r.id!==old.id);
 delete old.postviewRotation;delete old.displayPhoto;kv.set(key,JSON.stringify([old,...others]));assert.ok(isGalleryRecord(old));
 renderFail=true;
 const fallback=(await listGallery()).items.find(r=>r.id===old.id);
 assert.equal(fallback.orientationUnavailable,true);assert.equal(localPhoto(fallback).uri,fallback.uri);
 assert.deepEqual(files.get(old.id),Buffer.from(receivedBytes));
 renderFail=false;
 const migrated=(await listGallery()).items.find(r=>r.id===old.id);
 assert.equal(migrated.postviewRotation,90);assert.equal(migrated.orientationUnavailable,false);
 assert.deepEqual(files.get(old.id),Buffer.from(receivedBytes));
 assert.deepEqual(JSON.parse(kv.get(key)).filter(x=>x.id!==old.id),others);
 const before=viewCalls.length;
 const portrait=await saveHm1PrintedTransfer(testReceivedPortrait);
 assert.equal(portrait.postviewRotation,0);assert.equal(portrait.displayUri,undefined);assert.equal(viewCalls.length,before);
 assert.deepEqual(files.get(portrait.id),Buffer.from(portraitBytes));
 const rotated=await rotateGalleryPostview(portrait.id);
 assert.equal(rotated.postviewRotation,90);const png=files.get(rotated.displayPhoto.hash);
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[800,600]);
});

test('device copy happens once per original, failure leaves Gallery and allows explicit retry',async()=>{
 const {retryDeviceCopy,tagGalleryLocation}=load('store');
 const input={name:'mirror.jpg',uri:'file://mirror',bytes:Uint8Array.of(255,216,255,200,255,217)};
 copyFail=true;
 const first=await importGalleryPhoto(input,{source:'camera-export',kinds:['transferred']});assert.equal(first.deviceCopy,'failed');assert.ok(files.has(first.id));
 copyFail=false;
 const retry=await retryDeviceCopy(first.id);assert.equal(retry.deviceCopy,'saved');
 const count=copies.length;
 const again=await importGalleryPhoto(input,{source:'camera-export',kinds:['printed']});assert.equal(again.deviceCopy,'saved');assert.equal(copies.length,count);
 const tagged=await tagGalleryLocation(first.id,{latitude:41,longitude:29});assert.equal(tagged.location.latitude,41);assert.deepEqual(files.get(first.id),Buffer.from(input.bytes));
 await assert.rejects(()=>tagGalleryLocation(first.id,{latitude:91,longitude:29}),/Invalid/);
 assert.equal((await tagGalleryLocation(first.id,null)).location,undefined);
});
test('JPEG orientation copy changes EXIF without altering original scan data',()=>{
 const {jpegWithOrientation,readPhotoMetadata}=load('metadata');
 const original=Uint8Array.from([255,216,255,224,0,4,0,0,255,218,0,2,42,255,217]);
 const rotated=jpegWithOrientation(original,90);
 assert.deepEqual(rotated.slice(-original.length+2),original.slice(2));
 assert.equal(require('exifreader').load(rotated).Orientation.value,6);
 assert.equal(require('exifreader').load(jpegWithOrientation(rotated,270)).Orientation.value,8);
 assert.equal(readPhotoMetadata(rotated).exifPresent,true);
 assert.equal(original[2],255);assert.equal(original.length,15);
});
test('transfer GPS preserves original EXIF, scan bytes and existing GPS',()=>{
 const {jpegWithTransferGps,jpegWithOrientation,readPhotoMetadata,nativePhotoMetadata,combineMetadata}=load('metadata');
 const plain=Buffer.from([255,216,255,224,0,4,0,0,255,218,0,2,42,255,217]);
 const original=require('./captureExifFixture.cjs')(plain);
 const rotated=jpegWithOrientation(original,90);
 const tagged=jpegWithTransferGps(rotated,{latitude:-41.123456,longitude:29.987654});
 const m=readPhotoMetadata(tagged);
 assert.match(m.captureTime,/2024:03:04 05:06:07/);
 assert.ok(Math.abs(m.gps.latitude+41.123456)<1e-6);assert.ok(Math.abs(m.gps.longitude-29.987654)<1e-6);
 assert.equal(require('exifreader').load(tagged).Orientation.value,6);
 assert.deepEqual(tagged.slice(-7),rotated.slice(-7));
 assert.deepEqual(jpegWithTransferGps(tagged,{latitude:0,longitude:0}),tagged);
 const native=nativePhotoMetadata({'{Exif}':{ISOSpeedRatings:[400],ExposureTime:0.01,FNumber:2.8},'{TIFF}':{Make:'FUJIFILM',Model:'instax mini LiPlay'}},{latitude:41,longitude:29});
 assert.equal(native.iso,'400');assert.equal(native.model,'instax mini LiPlay');assert.equal(native.aperture,'2.8');
 assert.equal(combineMetadata(m,native).iso,'400');
 assert.equal(combineMetadata(m,native).gps.latitude,m.gps.latitude);
});

test('photo takes first touch inside native Modal, pages both ways and ignores pinch, zoom and cancellation',()=>{
 // Exercise the viewer callbacks with native-shaped events, including a fast
 // swipe without intermediate move events. Modal claims unhandled starts.
 const js=ts.transpileModule(fs.readFileSync(path.join(root,'GalleryViewer.tsx'),'utf8')+'\nexport {ZoomPhoto};',{
   compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}
 }).outputText;
 const react={createElement:()=>null,useMemo:f=>f(),useRef:current=>({current}),useState:v=>[v,()=>{}],useEffect:()=>{}};
 let handlers;
 const rn={Platform:{OS:'android'},StyleSheet:{create:s=>s},PanResponder:{create:h=>{handlers=h;return {panHandlers:{}};}},
   Animated:{Value:class{setValue(){} stopAnimation(){}},spring:()=>({}),parallel:()=>({start(){}})}};
 const m={exports:{}};
 new Function('module','exports','require',js)(m,m.exports,n=>n==='react'?react:n==='react-native'?rn:n==='../AppTheme'?{useAppTheme:()=>({palette:{}})}:{});
 const moves=[];
 const mount=(props={})=>m.exports.ZoomPhoto({photo:{id:'1',uri:'file:///1.jpg',name:'1.jpg'},canNext:true,canPrevious:true,busy:false,onNext:()=>moves.push(1),onPrevious:()=>moves.push(-1),...props});
 const point=(pageX,pageY=100)=>({pageX,pageY});
 const event=(...touches)=>({nativeEvent:{touches,changedTouches:touches}});
 const g={dx:0,dy:0,x0:140,y0:100};
 function start(){
   const e=event(point(140));
   assert.equal(handlers.onStartShouldSetPanResponderCapture(e,g),true);
   handlers.onPanResponderGrant(e,g);
 }
 function end(x,y=100){
   handlers.onPanResponderRelease({nativeEvent:{touches:[],changedTouches:[point(x,y)]}},g);
 }
 mount();start();end(30);start();end(255);
 assert.deepEqual(moves,[1,-1]);
 start();end(144);start();end(200,300);
 start();handlers.onPanResponderTerminate();
 start();handlers.onPanResponderStart(event(point(140),point(180)),g);end(300);
 start();handlers.onPanResponderMove(event(point(140),point(190)),g);
 handlers.onPanResponderMove(event(point(140),point(240)),g);end(300);
 start();end(25);
 mount({busy:true});start();end(30);
 mount({canPrevious:false});start();end(280);
 assert.deepEqual(moves,[1,-1]);
});
