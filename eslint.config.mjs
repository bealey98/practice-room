import globals from 'globals'; import fs from 'node:fs';
// The app is plain scripts loaded in order (see index.html), so a name declared at the top of one file is available in
// the others: collect those names, so a typo or a missing function still shows up as an error.
const shared = {};
for (const f of fs.readdirSync('js')) if (!/abcjs/.test(f)) for (const m of fs.readFileSync('js/' + f, 'utf8').matchAll(/^(?:async )?(function|const|let) ([\w$]+)(?:[^;\n]*?, ([\w$]+) = )?/gm)) [m[2], m[3]].filter(Boolean).forEach(n => { shared[n] = 'writable'; });
const rules = { 'no-undef': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-self-assign': 'error', 'no-unsafe-finally': 'error', 'use-isnan': 'error', 'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }] };
export default [
  { ignores: ['js/abcjs-basic-min.js', 'tools/sw.template.js'] },
  { files: ['js/*.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...shared, ABCJS: 'readonly', FW: 'readonly', SH: 'readonly', Presets: 'readonly', Audio2: 'readonly', module: 'readonly', globalThis: 'readonly' } }, rules },
  { files: ['tools/*.mjs', 'tests/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser, __app: 'readonly', Audio2: 'readonly', FW: 'readonly', axe: 'readonly' } }, rules }
];
