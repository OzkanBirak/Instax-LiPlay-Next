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
