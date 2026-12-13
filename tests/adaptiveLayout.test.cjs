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
test('navigation rail never reduces folded or short window',()=>{assert.equal(navigationRailWidth(1440,850,null,true),236);assert.equal(navigationRailWidth(800,1000,null,false),0);assert.equal(navigationRailWidth(1440,350,null,true),0);assert.equal(navigationRailWidth(1440,850,fold('vertical',720,720,1440,850),true),0);});
test('native registration, UI and output invariants',()=>{const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('<AdaptiveEditor'));assert.ok(app.includes('onSwap={()=>setSwapped'));assert.ok(app.includes('{FrameTools}'));assert.ok(app.includes('width:WIDTH,height:HEIGHT'));assert.ok(!app.includes('maxWidth:420,height'));assert.equal(JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).expo.orientation,'default');const config=JSON.parse(fs.readFileSync(path.join(root,'modules/keyboard-sticker-receiver/expo-module.config.json'),'utf8'));assert.ok(config.android.modules.includes('dev.instax.keyboard.FoldLayoutModule'));});
