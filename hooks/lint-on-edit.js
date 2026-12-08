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
  // Only use options that every ESLint version understands (no --no-warn-ignored,
  // which older versions reject). An ignored file only produces a warning, and a
  // warning does not change the exit code.
  const result = spawnSync(process.execPath, [eslint, '--fix', rel], {
    cwd: dir,
    encoding: 'utf8',
  });

  if (result.error) process.exit(0);

  // ESLint exit codes: 0 = clean, 1 = lint errors remain, 2 = ESLint itself failed
  // (bad option, missing or broken config, crash). Only block the edit for real lint
  // errors. A tooling failure is not a problem with the code Claude just wrote, so
  // report it without blocking.
  if (result.status === 1) {
    console.error(`ESLint found problems in ${rel} after --fix:\n${result.stdout}${result.stderr}`);
    process.exit(2); // exit 2 = feed the errors back to Claude
  }
  if (result.status !== 0) {
    console.log(`quality-kit: skipped lint on ${rel}, ESLint could not run (exit ${result.status}): ${String(result.stderr).trim().split('\n')[0]}`);
    process.exit(0);
  }
  console.log(`quality-kit: ESLint --fix clean on ${rel}`);
  process.exit(0);
});
