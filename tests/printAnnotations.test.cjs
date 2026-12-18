const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),m={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/printAnnotations.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const a=m.exports;
test('screen and print coordinates are independent of resolution',()=>{for(const [w,h] of [[150,200],[300,400],[600,800],[450,600]])assert.deepEqual(a.pointFromSurface(w/2,h/2,w,h,0.75),{x:300,y:400,pressure:0.75});});
test('pressure changes pen width, clamps inputs and bounds strokes',()=>{const p=a.inkPoint(-1,900,2);assert.deepEqual(p,{x:0,y:800,pressure:1});let s={color:'#171717',width:6,points:[]};s=a.appendPoints(s,[a.inkPoint(10,10,0.1),a.inkPoint(20,10,0.1),a.inkPoint(30,10,1),a.inkPoint(40,10,1)],4);const seg=a.inkSegments(s);assert.ok(seg[2].width>seg[0].width);assert.equal(a.appendPoints(s,[p],4).points.length,4);});
test('date validation preserves local capture fields and date format',()=>{assert.equal(a.normalizeStampTime('2026:12:13 09:07:00'),'2026-12-13T09:07:00');assert.equal(a.normalizeStampTime('2026-02-30 09:07'),null);assert.equal(a.stampText('2026-12-13 09:07','DD/MM/YYYY','date-time'),'13/12/2026 09:07');assert.equal(a.stampText('2026-12-13 09:07','MM/DD/YYYY','date'),'12/13/2026');assert.equal(a.stampText('2026-12-13 09:07','YYYY-MM-DD','time'),'09:07');});
test('date stamps have bounded print geometry and default 50 percent opacity',()=>{assert.equal(a.DEFAULT_STAMP.opacity,50);for(const style of ['retro','white','dark','transparent'])for(const corner of ['top-left','top-right','bottom-left','bottom-right']){const r=a.dateStampLayout({...a.DEFAULT_STAMP,enabled:true,style,corner,size:28},'2026-12-13T09:07:00',null,9);assert.ok(r);assert.ok(r.bounds.x>=14&&r.bounds.x+r.bounds.width<=586);assert.ok(r.bounds.y>=14&&r.bounds.y+r.bounds.height<=738);if(style==='transparent')assert.ok(r.shapes.every(s=>s.opacity===0.5));}});
test('QR overlap moves timestamp to a different corner',()=>{const r=a.dateStampLayout({...a.DEFAULT_STAMP,enabled:true},'2026-12-13 09:07',{x:390,y:540,width:180,height:180});assert.equal(r.corner,'top-right');});
test('export composites pen ink and fractional opacity at exact output pixels',()=>{const pixels=new Uint8ClampedArray(600*800*4);for(let i=3;i<pixels.length;i+=4)pixels[i]=255;const r=a.dateStampLayout({...a.DEFAULT_STAMP,enabled:true},'2026-12-13 09:07');const stroke={color:'#FFFFFF',width:8,points:[a.inkPoint(50,50,0.5),a.inkPoint(90,50,0.5)]};a.paintAnnotations(pixels,[stroke],r);assert.equal(pixels[(50*600+70)*4],255);const shape=r.shapes[0];assert.equal(pixels[(shape.y*600+shape.x)*4],128);assert.throws(()=>a.paintAnnotations(new Uint8Array(4),[],null));});
test('preview, native pressure and final PNG integration wired',()=>{const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');assert.ok(app.includes('<InkSurface'));assert.ok(app.includes('<AnnotationControls'));assert.ok(app.includes('paintAnnotations(pixels.data,ink,stampLayout)'));assert.ok(app.includes('finalizeNativeAnnotations(uri,ink,stampLayout,archiveQr)'));const config=JSON.parse(fs.readFileSync(path.join(root,'modules/keyboard-sticker-receiver/expo-module.config.json'),'utf8'));assert.ok(config.android.modules.includes('dev.instax.keyboard.InkInputModule'));});

test('stroke eraser removes only intersecting ink',()=>{const s={color:'#171717',width:6,points:[a.inkPoint(10,20),a.inkPoint(100,20)]},t={...s,points:[a.inkPoint(10,200),a.inkPoint(100,200)]};assert.deepEqual(a.eraseInkAt([s,t],a.inkPoint(55,20)),[t]);assert.deepEqual(a.eraseInkAt([s,t],a.inkPoint(500,500)),[s,t]);});

test('tilt shading increases stroke width and lowers opacity',()=>{const upright={color:'#171717',width:8,points:[a.inkPoint(20,20,0.5,0),a.inkPoint(60,20,0.5,0)]},tilted={...upright,points:[a.inkPoint(20,20,0.5,1),a.inkPoint(60,20,0.5,1)]};const u=a.inkSegments(upright)[0],t=a.inkSegments(tilted)[0];assert.ok(t.width>u.width);assert.ok(t.opacity<u.opacity);const pixels=new Uint8ClampedArray(600*800*4).fill(255);a.paintAnnotations(pixels,[tilted],null);assert.ok(pixels[(20*600+40)*4]>0&&pixels[(20*600+40)*4]<255);});

const geomModule={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'src/printComposition.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(geomModule,geomModule.exports);
const {printGeometry,coverRect,DEFAULT_PRINT_LAYOUT,DEFAULT_PRINT_BORDER}=geomModule.exports;
test('default print fills every pixel with no simulated frame or caption footer',()=>{
 assert.equal(DEFAULT_PRINT_LAYOUT,'full-bleed');assert.equal(DEFAULT_PRINT_BORDER,'none');
 const g=printGeometry(DEFAULT_PRINT_LAYOUT,DEFAULT_PRINT_BORDER,'');
 assert.deepEqual(g.frame,{x:0,y:0,width:600,height:800});assert.deepEqual(g.image,g.frame);assert.equal(g.captionBox,null);assert.equal(g.borderWidth,0);
 for(const [w,h] of [[600,800],[800,600],[120,180],[120,120]]){
  const r=coverRect(w,h,g.image);
  assert.ok(r.x<=0&&r.y<=0&&r.x+r.width>=600&&r.y+r.height>=800);
  assert.ok(Math.abs(r.width/r.height-w/h)<1e-8);
 }
});
test('digital frame is deliberate, and explicit borders preserve only their intended inset',()=>{
 const digital=printGeometry('digital-frame','none','');
 assert.deepEqual(digital.image,{x:14,y:14,width:572,height:724});assert.deepEqual(digital.captionBox,{x:14,y:738,width:572,height:48});
 const neon=printGeometry('full-bleed','neon','');
 assert.deepEqual(neon.image,{x:9,y:9,width:582,height:782});
 const caption=printGeometry('full-bleed','none','A caption');
 assert.deepEqual(caption.image,{x:0,y:0,width:600,height:800});
 assert.ok(caption.captionBox.y>722&&caption.captionBox.y+caption.captionBox.height<800);
 assert.ok(printGeometry('full-bleed','none','   ').captionBox===null);
});
test('timestamp respects actual print bounds, selected caption and protected QR',()=>{
 for(const border of ['none','classic','double','neon'])for(const text of ['','Caption']){
  const g=printGeometry('full-bleed',border,text);
  const qr={x:390,y:540,width:180,height:180};
  const stamp=a.dateStampLayout({...a.DEFAULT_STAMP,enabled:true,corner:'bottom-right'},'2026-12-17 18:16',qr,0,g.stampArea);
  assert.ok(stamp);
  const r=stamp.bounds;
  assert.ok(r.x>=24&&r.y>=24&&r.x+r.width<=576&&r.y+r.height<=776);
  if(g.captionBox)assert.ok(r.y+r.height<g.captionBox.y);
  assert.ok(r.x+r.width<=qr.x||r.x>=qr.x+qr.width||r.y+r.height<=qr.y||r.y>=qr.y+qr.height);
 }
});
test('native preview and web export use the selected shared geometry and JPEG review keeps its layout label',()=>{
 const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');
 assert.match(app,/printGeometry\(layout,border,caption\)/);
 assert.match(app,/geometry=printGeometry\(printLayout,border,caption\)/);
 assert.match(app,/coverRect\(im.width,im.height,g.image\)/);
 assert.match(app,/layout=\{printLayout\} border=\{border\}/);
 assert.match(app,/useState<BorderName>\(DEFAULT_PRINT_BORDER\)/);
 assert.match(app,/layout:printLayout(?:,sourceMetadata)?\}/);
 assert.ok(!app.includes('padding:14*s'));
 const review=fs.readFileSync(path.join(root,'src/PrintReview.tsx'),'utf8');
 assert.match(review,/Full bleed.*Digital frame/);
});
