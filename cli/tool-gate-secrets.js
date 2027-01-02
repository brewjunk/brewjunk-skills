'use strict';

const cp = require('node:child_process');
const path = require('node:path');

const DIFF_MAX_BUFFER = 64 * 1024 * 1024;
const SCAN_TIMEOUT_MS = 3000;

const SECRET_PATTERNS = [
  ['PEM private key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/, false],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/, false],
  [
    'AWS secret access key',
    /\baws_secret_access_key["']?\s*[:=]\s*["']?[A-Za-z0-9/+=]{32,}["']?/i,
    false,
  ],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{20,}\b/, false],
  [
    'GitLab token',
    /\bgl(?:pat|ptt|rt|oft|cbt|imt)-[A-Za-z0-9_-]{16,}\b/,
    false,
  ],
  [
    'GitHub token',
    /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
    false,
  ],
  ['Stripe live key', /\bsk_live_[A-Za-z0-9]{16,}\b/, false],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, false],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/, false],
  [
    'Hardcoded credential',
    /\b[A-Za-z0-9_-]*(?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i,
    true,
  ],
];

const TEST_OR_FIXTURE_PATH_RE =
  /(?:^|\/)(?:test|tests|__tests__|spec|specs|fixture|fixtures|__fixtures__|mock|mocks|__mocks__|testdata)(?:\/|$)|(?:\.(?:test|spec)\.[^/]+$|_test\.[^/]+$|(?:^|\/)test_[^/]+$)/i;

function isTestOrFixturePath(filePath) {
  return TEST_OR_FIXTURE_PATH_RE.test(filePath.replace(/\\/g, '/'));
}

function isDeniedSecretFilename(filePath) {
  const base = path.posix.basename(filePath.replace(/\\/g, '/')).toLowerCase();
  if (!base) return false;
  if (base.startsWith('.env')) {
    if (
      base.endsWith('.example') ||
      base.endsWith('.sample') ||
      base.endsWith('.template')
    ) {
      return false;
    }
    return true;
  }
  if (/\.(?:jks|keystore|p12|pfx)$/i.test(base)) return true;
  if (/^(?:id_rsa|id_ed25519|id_ecdsa)(?:\..+)?$/i.test(base)) {
    return !base.endsWith('.pub');
  }
  return false;
}

function scanDiffForSecrets(diffText) {
  const cleanText = String(diffText || '').replace(/\0/g, '');
  const lines = cleanText.split(/\r?\n/);
  let currentFile = '';
  let isTestPath = false;
  let lineNum = 0;
  for (const line of lines) {
    if (line.startsWith('+++ ')) {
      let p = line.slice(4).trim();
      if (p.startsWith('"') && p.endsWith('"') && p.length >= 2) {
        p = p.slice(1, -1);
      }
      currentFile = p.startsWith('b/')
        ? p.slice(2)
        : p === '/dev/null'
          ? ''
          : p;
      isTestPath = currentFile ? isTestOrFixturePath(currentFile) : false;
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
    for (const [label, re, isGeneric] of SECRET_PATTERNS) {
      if (isGeneric && isTestPath) continue;
      if (re.test(added)) {
        return `${label} detected at ${currentFile}:${lineNum} (value redacted)`;
      }
    }
    lineNum += 1;
  }
  return null;
}

function formatSpawnFailure(res, label) {
  if (res.error) {
    if (res.error.code === 'ETIMEDOUT') return `${label} timed out`;
    if (res.error.code === 'ENOBUFS') return `${label} exceeded buffer limit`;
    return `${label} failed (${res.error.message})`;
  }
  return `${label} exited with status ${res.status}`;
}

function scanStagedSecrets(workDir) {
  const namesRes = cp.spawnSync(
    'git',
    ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'],
    {
      cwd: workDir,
      encoding: 'utf8',
      maxBuffer: DIFF_MAX_BUFFER,
      timeout: SCAN_TIMEOUT_MS,
    },
  );
  if (namesRes.error || namesRes.status !== 0) {
    return `Secret scanner blocked git commit: ${formatSpawnFailure(namesRes, 'staged file check')}.`;
  }
  const stagedFiles = (namesRes.stdout || '').split('\0').filter(Boolean);
  for (const filePath of stagedFiles) {
    if (isDeniedSecretFilename(filePath)) {
      return `Secret scanner blocked git commit: sensitive filename staged (${filePath}).`;
    }
  }

  const diffRes = cp.spawnSync(
    'git',
    [
      'diff',
      '--cached',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--text',
      '-U0',
    ],
    {
      cwd: workDir,
      encoding: 'utf8',
      maxBuffer: DIFF_MAX_BUFFER,
      timeout: SCAN_TIMEOUT_MS,
    },
  );
  if (diffRes.error || diffRes.status !== 0) {
    return `Secret scanner blocked git commit: ${formatSpawnFailure(diffRes, 'staged diff scan')}.`;
  }
  if (diffRes.stdout) {
    const hit = scanDiffForSecrets(diffRes.stdout);
    if (hit) {
      return `Secret scanner blocked git commit: ${hit}.`;
    }
  }

  const glRes = cp.spawnSync(
    'gitleaks',
    ['protect', '--staged', '--no-banner'],
    { cwd: workDir, encoding: 'utf8', timeout: SCAN_TIMEOUT_MS },
  );
  if (!glRes.error && glRes.status !== 0) {
    return 'Secret scanner blocked git commit: gitleaks reported staged secret(s) (output redacted).';
  }
  return null;
}

module.exports = {
  SECRET_PATTERNS,
  isTestOrFixturePath,
  isDeniedSecretFilename,
  scanDiffForSecrets,
  scanStagedSecrets,
};
