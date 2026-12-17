const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const m={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync('src/themeModel.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {readTheme,DEFAULT_THEME,COLOR_CHOICES,seasonalTheme,tonalPalette,contrast}=m.exports;
test('persistent preferences validate each property and preserve defaults for corrupted storage',()=>{
  assert.deepEqual(readTheme(null),DEFAULT_THEME);assert.deepEqual(readTheme('{'),DEFAULT_THEME);
  assert.deepEqual(readTheme('{"mode":"custom","appearance":"dark","color":"blue","style":"pastel"}'),{mode:'custom',appearance:'dark',color:'blue',style:'pastel'});
  assert.deepEqual(readTheme('{"mode":"unknown","appearance":false,"color":"unknown","style":42}'),DEFAULT_THEME);
});
test('calendar changes to Halloween and holiday colors, with deterministic nonholiday seasons',()=>{
  assert.equal(seasonalTheme(new Date(2026,9,31)).label,'Halloween');
  assert.equal(seasonalTheme(new Date(2026,11,25)).label,'Holiday');
  assert.equal(seasonalTheme(new Date(2027,0,1)).label,'Signature lime');
  assert.notEqual(seasonalTheme(new Date(2026,9,1)).seed,seasonalTheme(new Date(2026,11,1)).seed);
});
test('every generated palette has readable text, controls and accent',()=>{
 const colors=[...COLOR_CHOICES.map(c=>c.seed),'#70845B',...Array.from({length:12},(_,i)=>seasonalTheme(new Date(2026,i,1)).seed)];
 for(const seed of colors)for(const dark of [true,false])for(const style of ['vivid','pastel']){
  const p=tonalPalette(seed,dark,style);
  for(const [fg,bg] of [[p.text,p.background],[p.text,p.surface],[p.text,p.surfaceHigh],[p.muted,p.background],[p.muted,p.surface],[p.onContainer,p.container],[p.onPrimary,p.primary],[p.primary,p.background],[p.primary,p.surface]]){
   assert.ok(contrast(fg,bg)>=4.5,`${seed} ${dark} ${style}: ${fg} / ${bg} = ${contrast(fg,bg)}`);
  }
 }
});
test('pastel changes palette without altering appearance',()=>{
 const vivid=tonalPalette('#C92D43',false,'vivid'),pastel=tonalPalette('#C92D43',false,'pastel');
 assert.notEqual(vivid.container,pastel.container);assert.equal(vivid.dark,pastel.dark);
});
