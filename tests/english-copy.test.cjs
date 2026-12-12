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
  assert.ok(about.includes('Camera printing, hardware shortcut uploads'));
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
  assert.ok(fs.readFileSync(path.join(root,'src/App.tsx'),'utf8').includes('<MiniFilms/>'));
});
