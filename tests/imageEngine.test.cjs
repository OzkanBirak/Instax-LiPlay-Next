/**
 * Deterministic unit checks for the independent look engine.
 * TypeScript source is transpiled in-memory; no generated file is committed.
 */
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const source=fs.readFileSync(path.join(__dirname,'../src/imageEngine.ts'),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleObject={exports:{}};
new Function('module','exports','require',js)(moduleObject,moduleObject.exports,require);
const {LOOKS,MAIN_LOOKS,OTHER_LOOKS,analyzePixels,recommendLook,renderLooks,adaptiveRichSettings}=moduleObject.exports;
const image=(w=10,h=10)=>{const data=new Uint8ClampedArray(w*h*4);for(let p=0;p<w*h;p++){const i=p*4;data[i]=(p*13)%255;data[i+1]=(p*31)%255;data[i+2]=(p*7)%255;data[i+3]=p%7===0?128:255;}return data;};
test('12 distinct documented Looks, 3 main and 9 other filters',()=>{
 assert.equal(LOOKS.length,12);assert.equal(OTHER_LOOKS.length,9);
 assert.deepEqual(MAIN_LOOKS.map(l=>l.label),['Portrait','Output with Taken Vibrancy','Instax Rich Mode']);
 assert.equal(new Set(LOOKS.map(l=>l.id)).size,12);
 assert.ok(LOOKS.every(l=>l.experimental));
});
test('all looks preserve alpha, size, and source image',()=>{
 const src=image();const before=Array.from(src);
 for(const look of LOOKS){const out=renderLooks(src,10,10,[{id:look.id,strength:1}]);assert.equal(out.length,src.length);for(let i=3;i<src.length;i+=4)assert.equal(out[i],src[i]);}
 assert.deepEqual(Array.from(src),before);
});
test('zero-strength is exactly original; full-strength changes color',()=>{
 const src=image();const zero=renderLooks(src,10,10,[{id:'rich',strength:0}]);
 const full=renderLooks(src,10,10,[{id:'rich',strength:1}]);
 assert.deepEqual(Array.from(zero),Array.from(src));
 assert.notDeepEqual(Array.from(full),Array.from(src));
});
test('each strength between 0 and 1 and no invalid channels',()=>{
 const src=image();
 for(const amount of [0,.25,.5,.75,1]){
  const out=renderLooks(src,10,10,[{id:'portrait',strength:amount},{id:'rich',strength:amount}]);
  for(const v of out)assert.ok(Number.isInteger(v)&&v>=0&&v<=255);
 }
});
test('deterministic pipeline, undo by editing state',()=>{
 const src=image();
 const recipe=[{id:'portrait',strength:.7},{id:'rich',strength:.35}];
 const a=renderLooks(src,10,10,recipe),b=renderLooks(src,10,10,recipe);
 assert.deepEqual(Array.from(a),Array.from(b));
 const undo=renderLooks(src,10,10,recipe.slice(0,-1));
 const expected=renderLooks(src,10,10,[recipe[0]]);
 assert.deepEqual(Array.from(undo),Array.from(expected));
});
test('luminance analysis and recommendations guard against empty pixels',()=>{
 const white=new Uint8ClampedArray(4*4*4);for(let i=0;i<white.length;i+=4){white[i]=255;white[i+1]=255;white[i+2]=255;white[i+3]=255;}
 const m=analyzePixels(white,4,4);assert.equal(m.mean,255);assert.equal(recommendLook(m),'portrait');
 assert.equal(recommendLook({mean:120,bright:.02,clipped:0,dark:.01,contrast:45,range:130,upperBright:.08,p95:.8,saturation:.4,skinLike:.1}),'rich');
 const transparent=new Uint8ClampedArray(4*4*4);
 assert.equal(recommendLook(analyzePixels(transparent,4,4)),null);
});
test('black-and-white looks have approximately neutral RGB',()=>{
 const src=image();
 for(const id of ['fineArt','push','structure','silhouette']){
  const output=renderLooks(src,10,10,[{id,strength:1}]);
  for(let i=0;i<output.length;i+=4){assert.equal(output[i],output[i+1]);assert.equal(output[i+1],output[i+2]);}
 }
});

test('adaptive rich settings respond to exposure, contrast and existing saturation',()=>{
 const base={mean:125,bright:.02,clipped:0,dark:.02,contrast:46,range:130,upperBright:.05,p95:.78,saturation:.33,skinLike:.08};
 const dim=adaptiveRichSettings({...base,mean:55,p95:.43,dark:.12});
 const bright=adaptiveRichSettings({...base,mean:205,p95:.98,bright:.40,clipped:.06});
 const flat=adaptiveRichSettings({...base,contrast:12,range:40,saturation:.10});
 const saturated=adaptiveRichSettings({...base,contrast:85,range:220,saturation:.85});
 const skin=adaptiveRichSettings({...base,skinLike:.85});
 assert.ok(dim.brightness>bright.brightness);assert.ok(dim.shadowLift>bright.shadowLift);
 assert.ok(bright.highlightProtection>dim.highlightProtection);
 assert.ok(flat.contrast>saturated.contrast);
 assert.ok(flat.vibrance>saturated.vibrance);assert.ok(flat.vividness>saturated.vividness);
 assert.ok(skin.vibrance<adaptiveRichSettings(base).vibrance);
 for(const settings of [dim,bright,flat,saturated,skin])for(const v of Object.values(settings))assert.ok(Number.isFinite(v));
 assert.equal(recommendLook({...base,mean:60,p95:.45}),'adaptiveRich');
 assert.equal(recommendLook({...base,contrast:12,range:45}),'adaptiveRich');
 assert.equal(recommendLook({...base,mean:210,bright:.45}),'portrait');
 assert.equal(recommendLook(base),'rich');
});
test('adaptive Rich changes identical pixel differently depending on surrounding scene',()=>{
 const scene=(lo,hi)=>{const a=new Uint8ClampedArray(10*10*4);for(let p=0;p<100;p++){const v=p%2===0?lo:hi;a.set([v,v,v,255],p*4);}a.set([112,100,90,255],0);return a;};
 const dark=scene(35,65),light=scene(160,220);
 const render=src=>renderLooks(src,10,10,[{id:'adaptiveRich',strength:1}]);
 const d=render(dark),l=render(light);
 assert.ok(d[0]>l[0]);assert.notDeepEqual(Array.from(d.slice(0,4)),Array.from(l.slice(0,4)));
 const src=image();
 assert.notDeepEqual(render(src),renderLooks(src,10,10,[{id:'rich',strength:1}]));
 assert.deepEqual(render(src),render(src));
 assert.deepEqual(renderLooks(src,10,10,[{id:'adaptiveRich',strength:0}]),src);
 const original=Array.from(src);
 const stacked=renderLooks(src,10,10,[{id:'portrait',strength:.5},{id:'adaptiveRich',strength:.75}]);
 assert.equal(stacked.length,src.length);assert.deepEqual(Array.from(src),original);
});
test('adaptive Rich preserves neutral grayscale, black and white endpoints, and transparent pixels',()=>{
 const src=Uint8ClampedArray.from([0,0,0,255,255,255,255,255,128,128,128,128,33,87,144,0]);
 const result=renderLooks(src,2,2,[{id:'adaptiveRich',strength:1}]);
 assert.deepEqual(result.slice(0,8),src.slice(0,8));assert.equal(result[8],result[9]);assert.equal(result[9],result[10]);assert.equal(result[11],128);assert.deepEqual(result.slice(12),src.slice(12));
});
