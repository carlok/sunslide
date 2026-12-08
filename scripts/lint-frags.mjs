// Lints the game frags as the build sees them: one module, one shared scope (see scripts/game-source.mjs).
// Linting each frag on its own would flag every cross-frag name as undefined; this catches the real ones.
// Messages point back at the frag file and line. Exit code 1 on errors.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import js from '@eslint/js';
import { ESLint } from 'eslint';
import globals from 'globals';
import { buildGameSource, fragFiles, GAME_HEAD, ROOT } from './game-source.mjs';

const files = fragFiles();
const texts = files.map((f) => readFileSync(f, 'utf8'));
const code = buildGameSource(texts);

// Line ranges of each frag inside the combined module (frags are joined with a blank line).
const nl = (s) => s.split('\n').length - 1;
const ranges = [];
let line = nl(GAME_HEAD) + 1;
files.forEach((file, i) => {
  ranges.push({ file, start: line, end: line + nl(texts[i]) });
  line += nl(texts[i]) + 2;
});
const locate = (ln) => {
  const r = ranges.find((x) => ln >= x.start && ln <= x.end);
  if (r) return `${path.relative(ROOT, r.file)}:${ln - r.start + 1}`;
  return ln < ranges[0].start
    ? `scripts/game-source.mjs (GAME_HEAD line ${ln})`
    : `scripts/game-source.mjs (GAME_TAIL line ${ln - ranges.at(-1).end - 2})`;
};

const eslint = new ESLint({
  cwd: ROOT,
  overrideConfigFile: true,
  overrideConfig: [
    js.configs.recommended,
    {
      languageOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        globals: { ...globals.browser },
      },
      rules: {
        // Frags define helpers used by later frags and by the debug hook; unused ones are worth seeing,
        // not failing the build over.
        'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
        'no-empty': ['error', { allowEmptyCatch: true }],
      },
    },
  ],
});

const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, 'src/game/virtual-sunslide-game.js') });
const msgs = [...result.messages].sort((a, b) => a.line - b.line || a.column - b.column);
let errors = 0;
let warnings = 0;
for (const m of msgs) {
  const sev = m.severity === 2 ? 'error' : 'warn ';
  if (m.severity === 2) errors++;
  else warnings++;
  if (m.severity === 2 || process.argv.includes('--warnings')) {
    console.log(`${locate(m.line)}:${m.column}  ${sev}  ${m.message}  (${m.ruleId ?? 'parse'})`);
  }
}
console.log(`lint-frags: ${errors} error(s), ${warnings} warning(s) in ${files.length} frags${warnings && !process.argv.includes('--warnings') ? ' (--warnings to list)' : ''}`);
process.exit(errors ? 1 : 0);
