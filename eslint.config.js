const js = require('@eslint/js');
const ts = require('typescript-eslint');
const hooks = require('eslint-plugin-react-hooks');
module.exports = [
  { ignores: ['dist/**','android/**','ios/**','modules/**/build/**'] },
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { parser: ts.parser, parserOptions: {ecmaFeatures:{jsx:true}} },
    plugins: { 'react-hooks': hooks },
    rules: { ...js.configs.recommended.rules, 'no-undef':'off', 'no-unused-vars':'off',
      'no-empty':['error',{allowEmptyCatch:true}], 'react-hooks/rules-of-hooks':'error' } },
];
