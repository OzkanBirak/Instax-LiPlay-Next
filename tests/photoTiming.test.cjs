const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
function load(name,dependencies={}){const m={exports:{}};new Function('module','exports','require',ts.transpileModule(fs.readFileSync(path.join(root,'src',name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText)(m,m.exports,n=>dependencies[n]||require(n));return m.exports;}
const annotations=load('printAnnotations'),a=load('photoTiming',{'./printAnnotations':annotations});
const timing=(origin,extra={})=>({origin,eventTime:'2026-12-13T11:22:33',...extra});
const original={local:'2023-06-01T09:10:11',offset:'+03:00'};
test('original LiPlay capture takes precedence over file date',()=>{const r=a.automaticStamp(timing('instax',{fileModified:Date.now()}),original);assert.equal(r.value,original.local);assert.equal(r.offset,'+03:00');assert.equal(r.isCaptureTime,true);assert.equal(a.automaticStamp(timing('instax')).value,'');});
test('device gallery reads picker and original EXIF including nested iOS tags',()=>{const exif={'{Exif}':{DateTimeOriginal:'2022:05:04 03:02:01',OffsetTimeOriginal:'+02:00'}};assert.equal(a.automaticStamp(timing('gallery',{pickerExif:exif})).value,'2022-05-04T03:02:01');assert.equal(a.automaticStamp(timing('gallery',{pickerExif:exif}),original).value,original.local);});
test('downloaded files have explicitly labeled modification or import time',()=>{const date=new Date(2020,2,4,5,6,7);const r=a.automaticStamp(timing('file',{fileModified:date.getTime()}));assert.equal(r.value,'2020-03-04T05:06:07');assert.equal(r.isCaptureTime,false);assert.match(r.label,/modification/);assert.equal(a.automaticStamp(timing('gallery')).value,'2026-12-13T11:22:33');assert.match(a.automaticStamp(timing('gallery')).label,/import/);});
test('device camera and remote shutter use appropriate device clock',()=>{assert.equal(a.automaticStamp(timing('device-camera')).value,'2026-12-13T11:22:33');assert.equal(a.automaticStamp(timing('device-camera'),original).value,original.local);assert.equal(a.automaticStamp(timing('remote-demo'),original).value,'2026-12-13T11:22:33');assert.match(a.automaticStamp(timing('remote-demo')).label,/demo shutter/);});
test('archive confirmed capture wins even if image EXIF disagrees',()=>{const r=a.automaticStamp(timing('archive',{confirmedCapture:'2021-01-02 03:04:05',confirmedOffset:'+03:00'}),original);assert.equal(r.value,'2021-01-02T03:04:05');assert.equal(r.offset,'+03:00');});
test('save name is safe and timestamped',()=>{assert.equal(a.editedPhotoName(new Date(2026,11,13,9,7,0),'abc'),'instax-2026-12-13_09-07-00-abc.png');});
test('photo sources, manual protection and save action wired',()=>{const s=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(s.includes('if(!stampTouched.current)setStampTime(result.value)'));assert.ok(s.includes("origin:'remote-demo',eventTime:shutterTime"));assert.ok(s.includes('confirmedCapture:capture.local'));assert.ok(s.includes('importGalleryPhoto({uri:finished,name'));assert.ok(s.includes('Save Photo'));});

test('library date is preferred to modification date but not labeled original EXIF',()=>{const date=new Date(2021,5,7,8,9,10).getTime();const r=a.automaticStamp(timing('gallery',{libraryDate:date,fileModified:Date.now()}));assert.equal(r.value,'2021-06-07T08:09:10');assert.equal(r.isCaptureTime,false);assert.match(r.label,/library date/);assert.equal(a.automaticStamp(timing('gallery',{libraryDate:date}),original).value,original.local);});

test('original JPEG EXIF parser preserves actual capture fields from a synthetic fixture',()=>{const archive=load('soundArchive');const jpeg=require('./captureExifFixture.cjs')(Buffer.from([255,216,255,217]));const capture=archive.readExifCapture(jpeg);assert.deepEqual(capture,{local:'2024-03-04T05:06:07',offset:'+03:00',source:'exif'});assert.equal(a.automaticStamp(timing('instax'),capture).value,'2024-03-04T05:06:07');});
test('custom sound QR accepts HTTPS hosted recordings without weakening legacy Drive validation',()=>{
 const a=load('soundArchive');const q=a.buildSoundLinkQr('https://sounds.example.org/p/abc');
 assert.equal(q.url,'https://sounds.example.org/p/abc');assert.ok(q.module>=3);
 for(const link of ['http://sounds.example.org/abc','javascript:alert(1)','https://someone:secret@sounds.example.org/abc','https://localhost/abc'])assert.throws(()=>a.buildSoundLinkQr(link));
 assert.throws(()=>a.buildQr('https://sounds.example.org/p/abc'));
});
test('camera preferences default off, survive reload, isolate battery calibration by firmware and raw pair',()=>{
 const a=load('cameraPreferences');assert.equal(a.parseCameraPreferences(null).autoGeotag,false);
 const p=a.parseCameraPreferences({autoConnect:true,autoGeotag:true,lastAddress:'AA',names:{AA:'  Pocket camera  '},battery:{ok:'low',bad:'100%'}});
 assert.equal(p.names.AA,'Pocket camera');assert.equal(p.battery.ok,'low');assert.equal(p.battery.bad,undefined);
 assert.notEqual(a.batteryKey('AA',{model:'HM1',firmware:'3.09',batteryStateCode:2,batteryLevelCode:8}),a.batteryKey('AA',{model:'HM1',firmware:'3.09',batteryStateCode:3,batteryLevelCode:8}));
 assert.deepEqual([0,1,2,3].map(a.reconnectDelay),[1000,4000,12000,30000]);
});
