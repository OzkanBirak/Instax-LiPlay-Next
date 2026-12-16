const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const root=path.resolve(__dirname,'..','src');
const modules=new Map(),records=new Map(),files=new Map();
const storage={getAllKeys:async()=>[...records.keys()],getItem:async k=>records.get(k)||null,setItem:async(k,v)=>{records.set(k,v);},multiGet:async keys=>keys.map(k=>[k,records.get(k)||null])};
const galleryFiles={putGalleryFile:async(k,bytes)=>{files.set(k,Uint8Array.from(bytes));},galleryFileUri:async k=>'file://'+k,readGalleryBytes:async()=>{throw Error('Not used');}};
function load(name){
  if(modules.has(name))return modules.get(name).exports;
  const m={exports:{}};modules.set(name,m);
  const source=fs.readFileSync(path.join(root,name+'.ts'),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  new Function('module','exports','require',js)(m,m.exports,id=>{
    if(id==='@react-native-async-storage/async-storage')return storage;
    if(id==='./galleryFiles')return galleryFiles;
    if(id.startsWith('./'))return load(id.slice(2));
    return require(id);
  });
  return m.exports;
}
const model=load('galleryModel'),gallery=load('galleryStorage'),archive=load('soundArchive');
const photoBytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0,1,2,3]);
const photo={name:'original.png',mime:'image/png',bytes:photoBytes,width:120,height:160,modifiedAt:123};
test('gallery status ordering and swipe threshold do not confuse scrolling with navigation',()=>{
  assert.deepEqual(model.mergeStatuses(['edited','printed'],['transferred','printed','sound']),['printed','sound','transferred','edited']);
  assert.equal(model.swipeDirection(-120,5,-.2,390),1);
  assert.equal(model.swipeDirection(55,4,.8,390),-1);
  assert.equal(model.swipeDirection(18,0,.8,390),0);
  assert.equal(model.swipeDirection(-130,180,-1,390),0);
  for(const width of [120,280,320,390,600,840,1200])assert.ok(model.galleryColumns(width)>=1&&model.galleryColumns(width)<=7);
});
test('unsupported files, mismatched image headers and unsafe storage keys are rejected',()=>{
  assert.throws(()=>model.mediaType('photo.exe','image/png','photo'));
  assert.throws(()=>model.mediaType('photo.png','audio/wav','photo'));
  assert.throws(()=>model.validatePhoto(Uint8Array.of(1,2,3),'png'));
  assert.equal(model.isFileKey('../photo.png'),false);
  assert.equal(model.mediaType('shared image','image/jpeg','photo').mime,'image/jpeg');
});
test('concurrent imports merge provenance and preserve the exact original',async()=>{
  records.clear();files.clear();
  const [a,b]=await Promise.all([gallery.addGalleryImage(photo,['edited']),gallery.addGalleryImage(photo,['printed','transferred'])]);
  assert.equal(a.id,b.id);
  const list=await gallery.listGallery();assert.equal(list.length,1);
  assert.deepEqual(list[0].statuses,['printed','transferred','edited']);
  assert.equal(list[0].modifiedAt,123);
  assert.deepEqual(files.get(list[0].photo.key),photoBytes);
  assert.deepEqual(photo.bytes,photoBytes);
});
test('restoring a verified Sound Archive keeps its manifest, audio and confirmed capture metadata',async()=>{
  const sound={name:'DSCF0001.wav',mime:'audio/wav',bytes:Uint8Array.of(1,2,3,4)};
  const built=archive.buildArchive(photo,sound,archive.captureTime('2024-01-02 03:04:05','+03:00','user-confirmed'));
  const restored=archive.restoreArchive(archive.archiveZip(built));
  const item=await gallery.addGalleryArchive(restored);
  assert.equal(item.audio.length,1);assert.equal(item.manifests.length,1);
  assert.equal(item.audio[0].name,'DSCF0001.wav');
  assert.deepEqual(files.get(item.audio[0].key),sound.bytes);
  assert.deepEqual(files.get(item.manifests[0].key),restored.files[2].bytes);
  assert.equal(item.capture.local,'2024-01-02T03:04:05');assert.ok(item.statuses.includes('sound'));
  await gallery.addGalleryArchive(restored);assert.equal((await gallery.listGallery())[0].audio.length,1);
  const second={name:'other.mp3',mime:'audio/mpeg',bytes:Uint8Array.of(4,5,6)};
  const updated=await gallery.attachGalleryAudio(item.id,second);assert.equal(updated.audio.length,2);assert.deepEqual(files.get(updated.audio[1].key),second.bytes);
  await assert.rejects(gallery.attachGalleryAudio('missing',second),/no longer exists/);
});
test('Gallery does not publish metadata after a failed import',async()=>{
  const before=(await gallery.listGallery()).length;
  await assert.rejects(gallery.addGalleryImage({...photo,name:'bad.png',bytes:Uint8Array.of(1,2,3)},['edited']),/header/);
  assert.equal((await gallery.listGallery()).length,before);
});
