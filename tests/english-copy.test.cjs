const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = [
  'README.md',
  'docs/PROTOCOL.md',
  'docs/SNAPSEED_RESEARCH.md',
  'src/App.tsx',
  'src/Acknowledgements.tsx',
  'src/AboutProject.tsx',
  'src/PhotographyTips.tsx',
  'src/photographyTips.ts',
  'src/credits.ts',
  'src/imageEngine.ts',
  'src/deviceTransport.android.ts',
  'src/deviceTransport.web.ts'
];

test('documentation, code messages, and UI contain no Turkish-specific characters', () => {
  const turkishCharacters = /[\u011e\u011f\u0130\u0131\u015e\u015f\u00c7\u00e7\u00dc\u00fc\u00d6\u00f6]/;
  for (const file of files) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(content, turkishCharacters, 'Untranslated content: ' + file);
  }
});

test('critical screens and actions use English labels', () => {
  const source = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const labels = [
    'Other Filters (9)',
    'Intensity (0–100%)',
    'Preview: Original',
    'Show Original',
    'Undo',
    'Frame Style',
    'Pairing Guide',
    'Scan Paired Devices',
    'Save Frame',
    'Saved Devices',
    'Device Management'
  ];
  for (const label of labels) {
    assert.ok(source.includes(label), 'Expected English UI label: ' + label);
  }
});


test('README and in-app acknowledgements stay aligned', () => {
  const ts = require('typescript');
  const source = fs.readFileSync(path.join(root, 'src/credits.ts'), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const moduleObject = {exports:{}};
  new Function('module','exports',code)(moduleObject,moduleObject.exports);
  const groups = moduleObject.exports.CREDIT_GROUPS;
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.ok(app.includes('<Acknowledgements/>'));
  for (const group of groups) {
    assert.ok(readme.includes('### '+group.title));
    for (const entry of group.entries) {
      const expected = entry.url ? '['+entry.name+']('+entry.url+')' : '**'+entry.name+'**';
      assert.ok(readme.includes(expected), 'Missing credit: '+entry.name);
    }
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
  const names = new Set(groups.flatMap(group=>group.entries.map(entry=>entry.name)));
  for (const name of [...Object.keys(pkg.dependencies),...Object.keys(pkg.devDependencies)]) {
    assert.ok(names.has(name),'Missing dependency credit: '+name);
  }
});


test('About project is linked from Settings and documents the prototype limitations', () => {
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const about = fs.readFileSync(path.join(root, 'src/AboutProject.tsx'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(app.includes("import AboutProject from './AboutProject'"));
  assert.ok(app.includes('<AboutProject/>'));
  assert.ok(about.includes('Version {VERSION}'));
  assert.ok(about.includes('Camera printing is an experimental, capture-backed Android trial'));
  assert.ok(about.includes('Acknowledgements & Sources'));
  assert.ok(readme.includes('## About the project'));
  assert.equal(typeof pkg.version, 'string');
});


test('Mini catalog includes exactly the supplied Mini entries and safe Amazon searches', () => {
  const ts=require('typescript');
  const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/miniFilms.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const m={exports:{}}; new Function('module','exports',code)(m,m.exports);
  const {MINI_FILMS,amazonFilmSearch}=m.exports;
  assert.equal(MINI_FILMS.length,23);
  assert.equal(new Set(MINI_FILMS.map(f=>f.id)).size,23);
  for(const f of MINI_FILMS){assert.equal(f.format,'mini');assert.ok(f.boxUrl.startsWith('https://asset.fujifilm.com/'));assert.ok(f.detailUrl.startsWith('https://www.fujifilm.com/us/en/consumer/instax/film/'));const u=new URL(amazonFilmSearch(f));assert.equal(u.hostname,'www.amazon.com');assert.ok(u.searchParams.get('k').toLowerCase().includes('instax mini'));}
  assert.equal(MINI_FILMS.filter(f=>f.group==='Multi-packs').length,5);
  assert.deepEqual([1,2,3].map(page=>MINI_FILMS.filter(f=>f.cataloguePage===page).length),[8,12,3]);
  for(const film of MINI_FILMS)for(const crop of [film.packageCrop,film.exampleCrop]){assert.ok([crop.x,crop.y,crop.w,crop.h].every(Number.isInteger));assert.ok(crop.x>=0&&crop.y>=0&&crop.w>0&&crop.h>0&&crop.x+crop.w<=600&&crop.y+crop.h<=400);}
  const ui=fs.readFileSync(path.join(root,'src/MiniFilms.tsx'),'utf8');assert.ok(ui.includes('film.packageCrop'));assert.ok(ui.includes('film.exampleCrop'));assert.ok(ui.includes('LOCAL_FILM_ARTWORK'));assert.ok(ui.includes('Retry image'));
  assert.ok(fs.readFileSync(path.join(root,'src/App.tsx'),'utf8').includes('<MiniFilms/>'));
});


test('Sound Archive validates capture dates, preserves original bytes, and decodes a local QR', () => {
  const ts=require('typescript');const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/soundArchive.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  const m={exports:{}};new Function('module','exports','require',code)(m,m.exports,require);const a=m.exports;
  const capture=a.captureTime('2026-12-12 14:37:26','','user-confirmed');assert.equal(capture.offset,null);
  assert.throws(()=>a.captureTime('2026-02-30 10:00:00','','user-confirmed'));
  assert.throws(()=>a.driveFolderLink('https://drive.google.com.evil.test/drive/folders/a'));
  assert.throws(()=>a.driveFolderLink('https://drive.google.com/file/d/a'));
  const photo={name:'camera.jpg',mime:'image/jpeg',bytes:Uint8Array.from([1,2,3])};
  const sound={name:'record.wav',mime:'audio/wav',bytes:Uint8Array.from([4,5,6])};
  const archive=a.buildArchive(photo,sound,capture);
  assert.match(archive.folderName,/^2026-12-12_14-37-26_[a-f0-9]{8}$/);
  assert.equal(archive.id,a.buildArchive(photo,sound,capture).id);
  assert.notEqual(archive.id,a.buildArchive(photo,{...sound,bytes:Uint8Array.from([4,5,7])},capture).id);
  assert.deepEqual(archive.files[0].bytes,photo.bytes);
  const unzipped=require('fflate').unzipSync(a.archiveZip(archive));
  assert.deepEqual(unzipped[archive.folderName+'/sound.wav'],sound.bytes);
  const restored=a.restoreArchive(a.archiveZip(archive));assert.equal(restored.id,archive.id);assert.deepEqual(restored.files.map(f=>f.sha256),archive.files.map(f=>f.sha256));
  unzipped[archive.folderName+'/sound.wav']=Uint8Array.from([0]);assert.throws(()=>a.restoreArchive(require('fflate').zipSync(unzipped)));
  const qr=a.buildQr('https://drive.google.com/drive/folders/abc123?resourcekey=0-abc');
  assert.ok(qr.module>=3);const pixels=new Uint8ClampedArray(600*800*4);a.paintQr(pixels,600,800,qr);a.verifyPrintQr(pixels,600,800,qr);
  assert.ok(fs.readFileSync(path.join(root,'src/App.tsx'),'utf8').includes('<SoundArchive onApply='));
});


test('Sticker import validates static image headers, dimensions, hashes and persistent library metadata',()=>{
  const ts=require('typescript');const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/stickerModel.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  const m={exports:{}};new Function('module','exports','require',code)(m,m.exports,require);const a=m.exports;
  const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM9sAAAAASUVORK5CYII=','base64'));
  assert.deepEqual(a.inspectSticker(png),{format:'png',width:1,height:1});
  const tooLarge=png.slice();new DataView(tooLarge.buffer).setUint32(16,5000);assert.throws(()=>a.inspectSticker(tooLarge),/limit/);
  const animation=png.slice();animation.set([97,99,84,76],37);assert.throws(()=>a.inspectSticker(animation),/Animated PNG/);
  const webp=new Uint8Array(30);webp.set(Buffer.from('RIFF'),0);new DataView(webp.buffer).setUint32(4,22,true);webp.set(Buffer.from('WEBPVP8X'),8);new DataView(webp.buffer).setUint32(16,10,true);webp[20]=2;assert.throws(()=>a.inspectSticker(webp),/Animated WebP/);webp[20]=0;assert.deepEqual(a.inspectSticker(webp),{format:'webp',width:1,height:1});
  assert.throws(()=>a.inspectSticker(Uint8Array.from([1,2,3])));assert.deepEqual(a.fitSticker(512,256),{width:512,height:256,x:0,y:128});
  const id=a.stickerHash(png);assert.equal(id.length,64);const item={id,name:'Sticker',source:'Telegram',uri:'data:image/png;base64,abc',createdAt:1};assert.deepEqual(a.readLibraryIndex(JSON.stringify([item])),[item]);assert.throws(()=>a.readLibraryIndex(JSON.stringify([item,item])));
  assert.throws(()=>a.readLibraryIndex(JSON.stringify([{...item,uri:'https://example.test/a.png'}])));
  const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('<StickerLibrary'));assert.ok(app.includes('assetId:item.id'));const config=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8'));assert.ok(config.expo.plugins.some(p=>Array.isArray(p)&&p[0]==='expo-share-intent'&&p[1].androidMultiIntentFilters.includes('image/*')));
});


test('Keyboard sticker receiver is registered and uses bounded user-reviewed imports',()=>{
  const dir=path.join(root,'modules/keyboard-sticker-receiver');
  const config=JSON.parse(fs.readFileSync(path.join(dir,'expo-module.config.json'),'utf8'));
  assert.deepEqual(config.platforms,['android']);assert.ok(config.android.modules.includes('dev.instax.keyboard.KeyboardStickerModule'));
  const native=fs.readFileSync(path.join(dir,'android/src/main/java/dev/instax/keyboard/KeyboardStickerView.kt'),'utf8');
  assert.ok(native.includes('EditorInfoCompat.setContentMimeTypes'));assert.ok(native.includes('InputConnectionCompat.createWrapper'));assert.ok(native.includes('info.requestPermission()'));assert.ok(native.includes('info.releasePermission()'));assert.ok(native.includes('MAX_BYTES'));
  assert.ok(native.includes('override fun commitContent('));
  assert.ok(native.includes('ContentInfoCompat.SOURCE_INPUT_METHOD'));
  assert.ok(native.includes('mainHandler.post'));
  const ui=fs.readFileSync(path.join(root,'src/StickerLibrary.tsx'),'utf8');assert.ok(ui.includes('Import from Samsung Keyboard'));assert.ok(ui.includes('Save selected sticker'));assert.ok(ui.includes('importFiles([keyboardFrames[frameIndex]],source)'));
  // Android resource colors must stay on the RN wrapper, outside the Expo prop converter.
  const receiver=ui.match(/<KeyboardStickerReceiver\b[\s\S]*?\/>/);
  assert.ok(receiver);
  assert.doesNotMatch(receiver[0], /backgroundColor|p\.surface/);
  const frames=fs.readFileSync(path.join(dir,'android/src/main/java/dev/instax/keyboard/StickerFrames.kt'),'utf8');assert.ok(frames.includes('MAX_SAMPLES = 8'));assert.ok(frames.includes('MAX_FRAMES = 120'));
});


test('Photography tips rotate across launches and respect the opt-in preference',()=>{
  const ts=require('typescript');
  const source=fs.readFileSync(path.join(root,'src/photographyTips.ts'),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const m={exports:{}};new Function('module','exports',compiled)(m,m.exports);
  const {PHOTOGRAPHY_TIPS,readTipsPreference,takeNextTip}=m.exports;
  assert.equal(PHOTOGRAPHY_TIPS.length,36);
  assert.deepEqual(readTipsPreference(null),{enabled:false,nextIndex:0});
  assert.deepEqual(readTipsPreference('invalid'),{enabled:false,nextIndex:0});
  assert.equal(takeNextTip(readTipsPreference(null)).tip,null);
  assert.equal(readTipsPreference('{"enabled":true,"nextIndex":-1}').enabled,false);
  let pref={enabled:true,nextIndex:0};const seen=new Set();
  for(let i=0;i<PHOTOGRAPHY_TIPS.length;i++){
    const result=takeNextTip(pref);assert.ok(result.tip.title&&result.tip.body);seen.add(result.tip.id);
    pref=readTipsPreference(JSON.stringify(result.preference));
  }
  assert.equal(seen.size,36);assert.equal(pref.nextIndex,0);
  assert.equal(takeNextTip(pref).tip.id,PHOTOGRAPHY_TIPS[0].id);
  assert.equal(takeNextTip({...pref,enabled:false}).tip,null);
  assert.equal(new Set(PHOTOGRAPHY_TIPS.map(t=>t.id)).size,PHOTOGRAPHY_TIPS.length);
  assert.ok(PHOTOGRAPHY_TIPS.some(t=>t.body.includes('-2 EV to +2 EV')));
  assert.equal(readTipsPreference('{"enabled":true,"nextIndex":37}').nextIndex,1);
  for(const file of ['src/photographyTips.ts','src/PhotographyTips.tsx'])assert.doesNotMatch(fs.readFileSync(path.join(root,file),'utf8'),/\u2014/);
  const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('<PhotographyTipCard controller={photographyTips}/>'));assert.ok(app.includes('<PhotographyTipsSettings controller={photographyTips}/>'));
});


test('onboarding introduces six features and stores a versioned completion marker',()=>{const ts=require('typescript');const source=fs.readFileSync(path.join(root,'src/onboardingModel.ts'),'utf8');const m={exports:{}};new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);const tour=m.exports;assert.equal(tour.TOUR_PAGES.length,6);assert.equal(tour.shouldShowOnboarding(null),true);assert.equal(tour.shouldShowOnboarding(tour.ONBOARDING_DONE),false);assert.ok(tour.TOUR_PAGES[5].note.includes('Direct camera printing'));const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('AsyncStorage.setItem(ONBOARDING_KEY,ONBOARDING_DONE)'));assert.ok(app.includes('Show onboarding'));});


test('onboarding and editor reference the distinct vibrancy and adaptive Rich filters',()=>{
 const tour=fs.readFileSync(path.join(root,'src/onboardingModel.ts'),'utf8');assert.ok(tour.includes('12 experimental Looks'));assert.ok(tour.includes('Output with Taken Vibrancy'));assert.ok(tour.includes('Instax Rich Mode'));
 const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('MAIN_LOOKS.map'));assert.ok(app.includes('Recommended for this photo'));
});

test('BLE research is visible and JPEG preparation is offline',()=>{const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');const specs=fs.readFileSync(path.join(root,'src/CameraSpecifications.tsx'),'utf8');assert.ok(app.includes('Prepare Print JPEG'));assert.ok(specs.includes('<BleResearchPanel/>'));assert.ok(app.includes('preparePrintJpeg(cv'));});
