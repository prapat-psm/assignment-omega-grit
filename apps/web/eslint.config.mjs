import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const HEX = '#[0-9A-Fa-f]{3,8}\\b';
const TW_DEFAULT =
  '\\b(bg|text|border|ring|fill|stroke|from|to|via|outline|decoration)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3}\\b';
const hexMsg =
  'Use a design token (bg-primary, text-text-muted, ...) instead of a hex color. See DESIGN.md §3.';
const twMsg = 'Use a design token instead of a Tailwind default color. See DESIGN.md §3.';

/** Exported so test/lint-tokens.test.ts can prove the rule still fires. */
export const noRawColors = [
  { selector: `Literal[value=/${HEX}/]`, message: hexMsg },
  { selector: `TemplateElement[value.raw=/${HEX}/]`, message: hexMsg },
  { selector: `Literal[value=/${TW_DEFAULT}/]`, message: twMsg },
  { selector: `TemplateElement[value.raw=/${TW_DEFAULT}/]`, message: twMsg },
];

// ESLint uses the config nearest to each file, so this one (not the root config)
// lints apps/web. Keep the root rules here too.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Lint runs from the repo root; tell the Next plugin where the app lives.
    settings: { next: { rootDir: import.meta.dirname }, react: { version: '19' } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // DESIGN.md §3: colors come from tokens in globals.css only.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...noRawColors],
    },
  },
  prettier,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
]);
