#!/usr/bin/env node
'use strict';

const cp = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_BUFFER = 64 * 1024 * 1024;
const EXCLUDED_DOCS = new Set([
  'SPEC.md',
  'JOB-SHEET.md',
  'COMPLETED-JOBS.md',
  'TASKS.md',
]);
const EXCLUDE_PATHSPECS = [
  ':(exclude).agent',
  ':(exclude)SPEC.md',
  ':(exclude)JOB-SHEET.md',
  ':(exclude)COMPLETED-JOBS.md',
  ':(exclude)TASKS.md',
];

function git(cwd, args) {
  return cp.spawnSync('git', args, { cwd, maxBuffer: MAX_BUFFER });
}

function gitOrExit(cwd, args, label) {
  const res = git(cwd, args);
  if (res.error || res.status !== 0) {
    const msg =
      (res.stderr ? res.stderr.toString('utf8') : '') ||
      res.error?.message ||
      `Error: ${label} failed.`;
    process.stderr.write(msg.endsWith('\n') ? msg : `${msg}\n`);
    process.exit(1);
  }
  return res;
}

function isExcludedPath(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  return (
    norm === '.agent' || norm.startsWith('.agent/') || EXCLUDED_DOCS.has(norm)
  );
}

function main() {
  const topRes = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  if (topRes.error || topRes.status !== 0) {
    process.stderr.write('Error: not inside a Git repository.\n');
    process.exit(1);
  }
  const repoRoot = topRes.stdout.toString('utf8').trim();

  const hash = crypto.createHash('sha256');
  const headRes = git(repoRoot, ['rev-parse', '--verify', 'HEAD']);
  if (headRes.status === 0) {
    const headSha = headRes.stdout.toString('utf8').trim();
    hash.update(`HEAD\0${headSha}\0`);
    const diffRes = gitOrExit(
      repoRoot,
      [
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        'HEAD',
        '--',
        '.',
        ...EXCLUDE_PATHSPECS,
      ],
      'git diff HEAD',
    );
    hash.update(diffRes.stdout);
  } else {
    hash.update('NO_HEAD\0');
    const cachedRes = gitOrExit(
      repoRoot,
      [
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--cached',
        '--',
        '.',
        ...EXCLUDE_PATHSPECS,
      ],
      'git diff --cached',
    );
    hash.update(cachedRes.stdout);
    hash.update('\0');
    const wtRes = gitOrExit(
      repoRoot,
      [
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--',
        '.',
        ...EXCLUDE_PATHSPECS,
      ],
      'git diff',
    );
    hash.update(wtRes.stdout);
  }

  const lsRes = gitOrExit(
    repoRoot,
    ['ls-files', '--others', '--exclude-standard', '-z'],
    'git ls-files',
  );

  const untracked = lsRes.stdout
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .map((p) => p.replace(/\\/g, '/'))
    .filter((p) => !isExcludedPath(p))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  hash.update('\0');
  for (const rel of untracked) {
    const full = path.join(repoRoot, rel);
    let stat;
    try {
      stat = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    hash.update(`${rel}\0`);
    hash.update(fs.readFileSync(full));
    hash.update('\0');
  }

  process.stdout.write(`${hash.digest('hex').slice(0, 16)}\n`);
}

if (require.main === module) {
  main();
}

module.exports = { EXCLUDED_DOCS, EXCLUDE_PATHSPECS, isExcludedPath };
