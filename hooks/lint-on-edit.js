#!/usr/bin/env node
// PostToolUse hook for quality-kit: after Claude edits or writes a .js file,
// run ESLint --fix on it using the nearest project that has ESLint installed.
// If problems remain, exit 2 so the output goes back to Claude to fix.
// If no ESLint is found, do nothing, so the hook never blocks unrelated work.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  const file = input?.tool_input?.file_path;
  if (!file || !/\.(c|m)?js$/.test(file)) process.exit(0);

  const abs = path.resolve(input.cwd || process.cwd(), file);
  if (abs.split(path.sep).includes('node_modules') || !fs.existsSync(abs)) process.exit(0);

  // Walk up from the edited file to the nearest folder that has ESLint installed.
  let dir = path.dirname(abs);
  let eslint = null;
  while (true) {
    const candidate = path.join(dir, 'node_modules', 'eslint', 'bin', 'eslint.js');
    if (fs.existsSync(candidate)) {
      eslint = candidate;
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (!eslint) process.exit(0);

  const rel = path.relative(dir, abs);
  const result = spawnSync(process.execPath, [eslint, '--fix', '--no-warn-ignored', rel], {
    cwd: dir,
    encoding: 'utf8',
  });

  if (result.error) process.exit(0);
  if (result.status !== 0) {
    console.error(`ESLint found problems in ${rel} after --fix:\n${result.stdout}${result.stderr}`);
    process.exit(2);
  }
  console.log(`quality-kit: ESLint --fix clean on ${rel}`);
  process.exit(0);
});
