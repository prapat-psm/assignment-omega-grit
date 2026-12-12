// @vitest-environment node
import path from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const cwd = path.join(import.meta.dirname, '..');
const eslint = new ESLint({ cwd });

async function rawColorErrors(code: string, file = 'src/components/Sample.tsx') {
  const [result] = await eslint.lintText(code, { filePath: path.join(cwd, file) });
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-syntax');
}

describe('DESIGN.md §3 lint rule: tokens only', () => {
  it.each([
    ['hex in className', 'export const A = () => <div className="bg-[#151520]" />;'],
    ['hex in style', "export const A = () => <div style={{ color: '#fff' }} />;"],
    ['hex in template', 'export const A = () => <div className={`p-2 text-[#E11D63]`} />;'],
    ['tailwind default color', 'export const A = () => <div className="bg-pink-500" />;'],
    ['tailwind default text color', 'export const A = () => <p className="text-gray-400" />;'],
  ])('flags %s', async (_name, code) => {
    expect(await rawColorErrors(code)).toHaveLength(1);
  });

  it('flags a hex constant in lib .ts files too', async () => {
    expect(
      await rawColorErrors("export const PINK = '#e11d63';", 'src/lib/colors.ts'),
    ).toHaveLength(1);
  });

  it('allows token classes', async () => {
    const code =
      'export const A = () => <div className="bg-primary text-primary-fg border-border text-text-muted rounded-card" />;';
    expect(await rawColorErrors(code)).toHaveLength(0);
  });
});
