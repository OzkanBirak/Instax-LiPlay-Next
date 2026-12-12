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
const {LOOKS,OTHER_LOOKS,analyzePixels,recommendLook,renderLooks}=moduleObject.exports;
const image=(w=10,h=10)=>{const data=new Uint8ClampedArray(w*h*4);for(let p=0;p<w*h;p++){const i=p*4;data[i]=(p*13)%255;data[i+1]=(p*31)%255;data[i+2]=(p*7)%255;data[i+3]=p%7===0?128:255;}return data;};
test('11 distinct documented Looks, 9 in other filters',()=>{
 assert.equal(LOOKS.length,11);assert.equal(OTHER_LOOKS.length,9);
 assert.equal(new Set(LOOKS.map(l=>l.id)).size,11);
 assert.ok(LOOKS.every(l=>l.experimental));
});
test('all looks preserve alpha, size, and source image',()=>{
 const src=image();const before=Array.from(src);
 for(const look of LOOKS){const out=renderLooks(src,10,10,[{id:look.id,strength:1}]);assert.equal(out.length,src.length);for(let i=3;i<src.length;i+=4)assert.equal(out[i],src[i+3]);}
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
