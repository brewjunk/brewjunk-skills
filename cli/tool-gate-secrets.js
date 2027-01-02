'use strict';

const cp = require('node:child_process');

const SECRET_PATTERNS = [
  ['PEM private key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  [
    'GitHub token',
    /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  ],
  ['Stripe live key', /\bsk_live_[A-Za-z0-9]{16,}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  [
    'Hardcoded credential',
    /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)\s*[:=]\s*["'][^"'\s]{8,}["']/i,
  ],
];

function scanDiffForSecrets(diffText) {
  const lines = diffText.split(/\r?\n/);
  let currentFile = '';
  let lineNum = 0;
  for (const line of lines) {
    if (line.startsWith('+++ ')) {
      const p = line.slice(4).trim();
      currentFile = p.startsWith('b/')
        ? p.slice(2)
        : p === '/dev/null'
          ? ''
          : p;
      continue;
    }
    if (line.startsWith('@@ ')) {
      const m = /\+(\d+)(?:,\d+)?\s+@@/.exec(line);
      lineNum = m ? Number(m[1]) : 0;
      continue;
    }
    if (!currentFile || !line.startsWith('+') || line.startsWith('+++ ')) {
      if (line.startsWith(' ')) lineNum += 1;
      continue;
    }
    const added = line.slice(1);
    for (const [label, re] of SECRET_PATTERNS) {
      if (re.test(added)) {
        return `${label} detected at ${currentFile}:${lineNum} (value redacted)`;
      }
    }
    lineNum += 1;
  }
  return null;
}

function scanStagedSecrets(workDir) {
  const diffRes = cp.spawnSync(
    'git',
    ['diff', '--cached', '--no-color', '-U0'],
    { cwd: workDir, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
  );
  if (!diffRes.error && diffRes.status === 0 && diffRes.stdout) {
    const hit = scanDiffForSecrets(diffRes.stdout);
    if (hit) {
      return `Secret scanner blocked git commit: ${hit}.`;
    }
  }
  const glRes = cp.spawnSync(
    'gitleaks',
    ['protect', '--staged', '--no-banner'],
    { cwd: workDir, encoding: 'utf8', timeout: 3000 },
  );
  if (!glRes.error && glRes.status !== 0) {
    return 'Secret scanner blocked git commit: gitleaks reported staged secret(s) (output redacted).';
  }
  return null;
}

module.exports = {
  SECRET_PATTERNS,
  scanDiffForSecrets,
  scanStagedSecrets,
};
