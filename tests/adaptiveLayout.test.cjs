const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
const m={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/adaptiveLayout.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {getEditorLayout,validFold,singleArea,fitPrintPreview,navigationRailWidth}=m.exports;
function fold(axis,start,end,width,height,halfOpened=true,separating=true){return {axis,start,end,width,height,halfOpened,separating};}
test('compact phone and narrow desktop windows remain scrollable',()=>{for(const [w,h] of [[320,480],[390,820],[599,900],[500,340]])assert.equal(getEditorLayout(w,h,null).mode,'stacked');});
test('tablet and desktop use available width and swap panes',()=>{for(const [w,h] of [[600,900],[800,1050],[900,600],[1200,800],[1440,900]]){const a=getEditorLayout(w,h,null),b=getEditorLayout(w,h,null,true);assert.equal(a.mode,'side-by-side');assert.ok(a.preview.x<a.tools.x);assert.deepEqual(a.preview,b.tools);assert.deepEqual(a.tools,b.preview);assert.ok(a.swap.x>=a.preview.x+a.preview.width);assert.ok(a.swap.x+a.swap.width<=a.tools.x);}});
test('horizontal half-open hinge overrides size class and keeps tools below',()=>{for(const [w,h] of [[390,820],[840,1000]]){const a=getEditorLayout(w,h,fold('horizontal',350,362,w,h),true);assert.equal(a.mode,'tabletop');assert.equal(a.preview.y+a.preview.height,350);assert.equal(a.tools.y,362);assert.equal(a.swap,null);}});
test('vertical book hinge places swap beside occlusion',()=>{const f=fold('vertical',380,400,780,820),a=getEditorLayout(780,820,f),b=getEditorLayout(780,820,f,true);assert.equal(a.mode,'side-by-side');assert.equal(a.tools.x,400);assert.ok(a.swap.x+a.swap.width<=380);assert.deepEqual(a.preview,b.tools);assert.deepEqual(a.tools,b.preview);});
test('flat inner crease can guide unfolded layout',()=>{assert.equal(getEditorLayout(780,820,fold('vertical',390,390,780,820,false,false)).mode,'side-by-side');});
test('stale hinge data is rejected; ordinary screen avoids separating hinge',()=>{assert.equal(validFold(fold('vertical',400,402,800,900),390,820),null);assert.equal(validFold(fold('horizontal',850,860,390,820),390,820),null);assert.equal(validFold(fold('vertical',200,190,390,820),390,820),null);assert.deepEqual(singleArea(780,820,fold('vertical',370,390,780,820)),{x:390,y:0,width:390,height:820});});
test('preview fits pane with 3:4 canvas ratio',()=>{for(const [w,h] of [[390,350],[280,800],[600,600],[1440,850]]){const size=fitPrintPreview(w,h);assert.ok(size<=w-24);assert.ok(size*800/600<=h-24);assert.ok(size<=600);}});
test('navigation rail never reduces folded or short window',()=>{assert.equal(navigationRailWidth(1440,850,null,true),236);assert.equal(navigationRailWidth(800,1000,null,false),80);assert.equal(navigationRailWidth(800,1000,null,false,true),0);assert.equal(navigationRailWidth(1440,350,null,true),0);assert.equal(navigationRailWidth(1440,850,fold('vertical',720,720,1440,850),true),0);});
test('native registration, UI and output invariants',()=>{const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('<AdaptiveEditor'));assert.ok(app.includes('onSwap={()=>setSwapped'));assert.ok(app.includes('{FrameTools}'));assert.ok(app.includes('width:WIDTH,height:HEIGHT'));assert.ok(!app.includes('maxWidth:420,height'));assert.equal(JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).expo.orientation,'default');const config=JSON.parse(fs.readFileSync(path.join(root,'modules/keyboard-sticker-receiver/expo-module.config.json'),'utf8'));assert.ok(config.android.modules.includes('dev.instax.keyboard.FoldLayoutModule'));});

test('width classes and measured catalogue grids',()=>{const {windowClass,gridColumns}=m.exports;assert.deepEqual([320,600,840,1200,1600].map(windowClass),['compact','medium','expanded','large','extra-large']);for(const w of [180,280,320,600,840,1080]){const n=gridColumns(w,145,8,5);assert.ok(n>=1&&n<=5);assert.ok(n===1||n*145+(n-1)*8<=w);}});
test('swap target is 48 units and outside hinge',()=>{for(const a of [getEditorLayout(800,900,null),getEditorLayout(780,820,fold('vertical',380,400,780,820))]){assert.equal(a.swap.width,48);assert.equal(a.swap.height,48);assert.ok(a.swap.x>=a.preview.x+a.preview.width);assert.ok(a.swap.x+a.swap.width<=a.tools.x);}});

// React DOM alone accepts raw JSX strings inside views, whereas React Native
// throws even when the string is only inline whitespace. Render the actual
// screen with native-like host shims to enforce that invariant in both layouts.
const orientationModule={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/previewOrientation.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(orientationModule,orientationModule.exports);
const orientation=orientationModule.exports;
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
function rejectRawNativeText(children){
 React.Children.forEach(children,child=>{
  if(typeof child==='string'||typeof child==='number')throw Error('Text strings must be rendered within a <Text> component.');
  if(React.isValidElement(child)&&child.type===React.Fragment)rejectRawNativeText(child.props.children);
 });
}
function MockView({children}){rejectRawNativeText(children);return React.createElement('div',null,children);}
function MockText({children}){return React.createElement('span',null,children);}
function MockPressable({children,disabled,accessibilityLabel}){rejectRawNativeText(children);return React.createElement('button',{disabled,'aria-label':accessibilityLabel},children);}
function MockImage(){return React.createElement('img',{alt:''});}
function loadRemoteShooting(){
 const imports={
  react:React,
  'react-native':{View:MockView,Text:MockText,Pressable:MockPressable,Image:MockImage,Platform:{OS:'android'},AppState:{},StyleSheet:{create:s=>s,absoluteFillObject:{}}},
  'expo-image':{Image:MockImage},
  '@expo/vector-icons':{Ionicons:()=>null},
  'expo-document-picker':{},
  './gallery/model':{deviceCopyMessage:()=>''},'./theme':{C:{}},'./AppTheme':{useAppTheme:()=>({palette:{}})},'./ui':{Text:MockText,Pressable:MockPressable,TouchableOpacity:MockPressable,TextInput:MockText},
  './printAnnotations':{localStampNow:()=>''},
  './RememberedScroll':MockView,
  './protocol/remoteShootingCodec':{remoteRequest:Object.fromEntries(['start','settings','shutter','stop'].map(k=>[k,()=>new Uint8Array(0)]))},
  './protocol/hm1Preview':{previewDataUri:()=>''},
  './previewOrientation':orientation
 };
 const mod={exports:{}};
 const source=fs.readFileSync(path.join(root,'src/RemoteShooting.tsx'),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 new Function('module','exports','require',js)(mod,mod.exports,name=>{assert.ok(Object.hasOwn(imports,name),'Unexpected import '+name);return imports[name];});
 return mod.exports.default;
}
for(const [width,height,mode] of [[390,820,'stacked'],[820,1000,'side-by-side']]){
 test('Remote Shooting '+mode+' renders without bare text under native views',()=>{
  const layout=getEditorLayout(width,height,null);assert.equal(layout.mode,mode);
  const Screen=loadRemoteShooting();
  const html=renderToStaticMarkup(React.createElement(Screen,{
   layout,scrollMemory:{},device:{name:'HM1',connected:true},deviceBusy:false,
   onPreview:()=>{throw Error('Rendering must not start Bluetooth');},onBack:()=>{},onDevices:()=>{},onEdit:()=>{},onGallery:()=>{},onSavePostview:()=>{throw Error('No capture expected')}
  }));
  assert.match(html,/Start live preview/);
  assert.match(html,/<button disabled="" aria-label="Take photo"/);
  assert.match(html,/Rotate preview/);
  assert.match(html,/<button disabled="" aria-label="Flash auto"/);
  assert.match(html,/Self-timer \(phone countdown\)/);
  assert.match(html,/aria-label="Self-timer 10 seconds"/);
  assert.match(html,/90°/);
 });
}

test('portrait camera finder default and rotation cycle preserve all four orientations',()=>{
 const {DEFAULT_PREVIEW_ROTATION,rotatePreview,previewAspectRatio}=orientation;
 assert.equal(DEFAULT_PREVIEW_ROTATION,90);assert.equal(previewAspectRatio(90),3/4);
 assert.deepEqual([0,90,180,270].map(rotatePreview),[90,180,270,0]);
 assert.deepEqual([0,90,180,270].map(previewAspectRatio),[4/3,3/4,4/3,3/4]);
});
test('rotated HM1 preview fits centered in narrow, wide and folded viewfinders without distorting JPEG aspect',()=>{
 for(const [w,h] of [[300,400],[300,225],[780,480],[330,350],[480,180]]){
  for(const angle of [0,90,180,270]){
   const g=orientation.previewImageGeometry(w,h,angle);assert.ok(g);
   const rotated=angle%180!==0,screenW=rotated?g.height:g.width,screenH=rotated?g.width:g.height;
   assert.ok(screenW<=w+1e-6&&screenH<=h+1e-6);
   assert.ok(Math.abs(g.width/g.height-4/3)<1e-6);
   assert.ok(Math.abs(g.left+g.width/2-w/2)<1e-6);
   assert.ok(Math.abs(g.top+g.height/2-h/2)<1e-6);
   assert.equal(g.rotate,angle+'deg');
  }
 }
 assert.equal(orientation.previewImageGeometry(0,400,90),null);
 assert.equal(orientation.previewImageGeometry(400,NaN,90),null);
});

test('Print review renders on phone and tablet without bare native text or an implicit print',()=>{
 for(const [width,height] of [[320,480],[390,820],[820,1000]]){
  const imports={react:React,'react-native':{View:MockView,Text:MockText,Pressable:MockPressable,Image:MockImage,Modal:MockView,ScrollView:MockView,AppState:{currentState:'active'},StyleSheet:{create:s=>s},useWindowDimensions:()=>({width,height})},'@expo/vector-icons':{Ionicons:()=>null},'./gallery/model':{deviceCopyMessage:()=>''},'./theme':{C:{}},'./AppTheme':{useAppTheme:()=>({palette:{}})},'./ui':{Text:MockText,Pressable:MockPressable,TouchableOpacity:MockPressable,TextInput:MockText},'./protocol/hm1Preview':{previewDataUri:()=>''}};
  const mod={exports:{}};
  const js=ts.transpileModule(fs.readFileSync(path.join(root,'src/PrintReview.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
  new Function('module','exports','require',js)(mod,mod.exports,name=>{assert.ok(Object.hasOwn(imports,name),'Unexpected import '+name);return imports[name];});
  const props={jpeg:new Uint8Array(10),device:{name:'HM1'},connected:true,onPrint:()=>{throw Error('Rendering must not print');},onSave:()=>{},onClose:()=>{}};
  const html=renderToStaticMarkup(React.createElement(mod.exports.default,props));
  assert.match(html,/Confirm and print 1 sheet/);assert.match(html,/consumes one film sheet/);
  assert.match(renderToStaticMarkup(React.createElement(mod.exports.default,{...props,connected:false})),/<button disabled="">.*Reconnect camera first/);
 }
});

test('printed JPEG default orientation follows its native geometry rather than always rotating',()=>{
 const {defaultPrintedTransferRotation,orientedImageDimensions}=orientation;
 assert.equal(defaultPrintedTransferRotation(800,600),90);
 assert.equal(defaultPrintedTransferRotation(600,800),0);
 assert.equal(defaultPrintedTransferRotation(480,480),0);
 assert.deepEqual(orientedImageDimensions(800,600,90),{width:600,height:800});
 assert.deepEqual(orientedImageDimensions(600,800,270),{width:800,height:600});
 assert.deepEqual(orientedImageDimensions(600,800,180),{width:600,height:800});
});

test('printed transfer rotation fits compact and tablet review boxes without clipping or stretching',()=>{
 for(const [w,h] of [[244,200],[314,350],[340,420]]){
  for(const [iw,ih] of [[800,600],[600,800],[320,240]]){
   for(const rotation of [0,90,180,270]){
    const g=orientation.printedReviewGeometry(iw,ih,rotation,w,h);
    const quarter=rotation%180!==0;
    assert.ok(g.displayWidth<=w+1e-6&&g.displayHeight<=h+1e-6);
    assert.ok(Math.abs(g.imageWidth/g.imageHeight-iw/ih)<1e-6);
    assert.equal(quarter?g.imageHeight:g.imageWidth,g.displayWidth);
    assert.equal(quarter?g.imageWidth:g.imageHeight,g.displayHeight);
    assert.ok(Math.abs(g.left+g.imageWidth/2-g.displayWidth/2)<1e-6);
    assert.ok(Math.abs(g.top+g.imageHeight/2-g.displayHeight/2)<1e-6);
   }
  }
 }
});
