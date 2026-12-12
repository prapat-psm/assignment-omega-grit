#!/usr/bin/env node
/* global process, console */
// One version for the whole monorepo (fixed mode). See docs/conventions/versioning.md.
//   node scripts/version.mjs check          -> every package.json has the root version
//   node scripts/version.mjs set 0.2.0      -> write that version to every package.json
//   node scripts/version.mjs newer v0.1.0   -> root version must be greater than the tag
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function packageFiles() {
  const files = ['package.json'];
  for (const dir of ['apps', 'packages']) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const file = join(dir, name, 'package.json');
      if (existsSync(file)) files.push(file);
    }
  }
  return files;
}

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const parse = (v) => {
  const m = SEMVER.exec(v.replace(/^v/, ''));
  if (!m) throw new Error(`not a x.y.z version: ${v}`);
  return m.slice(1).map(Number);
};
const compare = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
const fail = (msg) => {
  console.error(`::error::${msg}`);
  process.exit(1);
};

const [cmd, arg] = process.argv.slice(2);
const rootVersion = read('package.json').version;

if (cmd === 'check') {
  if (!rootVersion) fail('root package.json has no "version"');
  const wrong = packageFiles().filter((f) => read(f).version !== rootVersion);
  if (wrong.length) fail(`version must be ${rootVersion} everywhere, fix: ${wrong.join(', ')}`);
  console.log(`OK: all packages are ${rootVersion}`);
} else if (cmd === 'set') {
  parse(arg ?? '');
  for (const file of packageFiles()) {
    const pkg = read(file);
    pkg.version = arg;
    writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  console.log(`set version ${arg} in ${packageFiles().length} package.json files`);
} else if (cmd === 'newer') {
  if (!arg) {
    console.log(`OK: no previous tag, first release ${rootVersion}`);
  } else if (compare(rootVersion, arg) <= 0) {
    fail(`bump the version: ${rootVersion} is not newer than ${arg} (pnpm version:set x.y.z)`);
  } else {
    console.log(`OK: ${arg} -> ${rootVersion}`);
  }
} else {
  fail('usage: version.mjs check | set <x.y.z> | newer [<last tag>]');
}
