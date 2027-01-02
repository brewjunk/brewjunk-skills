#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { scanStagedSecrets } = require('./tool-gate-secrets');
const {
  splitSegments,
  stripQuotedStrings,
  parseCommandTokens,
  parseGitInvocation,
  resolveGitCwd,
  hasShortFlag,
  stripHarmlessRedirects,
} = require('./tool-gate-shell');

const ARCHITECT_ROOT_FILES = [
  'SPEC.md',
  'JOB-SHEET.md',
  'COMPLETED-JOBS.md',
  'TASKS.md',
  'AGENTS.md',
  'GEMINI.md',
  'CODEBASE_MAP.md',
  '.jscpd.json',
];
const IS_WIN = process.platform === 'win32';
const normCase = (s) => (IS_WIN ? s.toLowerCase() : s);
const ARCHITECT_ROOT_SET = new Set(ARCHITECT_ROOT_FILES.map(normCase));
const BUILDER_DENIED_SET = new Set(
  ['SPEC.md', '.agent/STATE.md'].map(normCase),
);
const ARCHITECT_GIT_MUTATORS = new Set([
  'add',
  'commit',
  'push',
  'reset',
  'checkout',
  'switch',
  'rebase',
  'merge',
  'tag',
  'stash',
  'cherry-pick',
  'revert',
  'rm',
  'mv',
  'clean',
]);
const PS_MUTATOR_RE =
  /\b(?:Set-Content|Out-File|Add-Content|Clear-Content|New-Item|Remove-Item|Move-Item|Copy-Item|Rename-Item)\b/i;
const SHELL_MUTATOR_CMDS = new Set(['rm', 'mv', 'cp', 'tee']);
const PYTHON_CMDS = new Set(['python', 'python2', 'python3']);

function allow() {
  process.stdout.write('{"decision":"allow"}\n');
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(`${JSON.stringify({ decision: 'deny', reason })}\n`);
  process.exit(0);
}

function readLiveMode(tabId) {
  if (!tabId) return '';
  try {
    const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);
    if (fs.existsSync(modeFile)) {
      return fs
        .readFileSync(modeFile, 'utf8')
        .split(/\r?\n/)[0]
        .trim()
        .toLowerCase();
    }
  } catch (_) {
    return '';
  }
  return '';
}

function resolveTarget(workDir, rawPath) {
  return path.resolve(workDir, rawPath.replace(/\\/g, path.sep));
}

function relInside(baseDir, targetPath) {
  const base = path.resolve(baseDir);
  const target = path.resolve(targetPath);
  const rel = path.relative(base, target);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    return null;
  }
  return rel.replace(/\\/g, '/');
}

function checkArchitectGit(args) {
  const gitInv = parseGitInvocation(args);
  if (!gitInv) return;
  if (ARCHITECT_GIT_MUTATORS.has(gitInv.subcmd)) {
    deny(`Architect run_command denied: git ${gitInv.subcmd} is forbidden.`);
  }
  if (
    gitInv.subcmd === 'branch' &&
    (hasShortFlag(gitInv.rest, 'd') ||
      hasShortFlag(gitInv.rest, 'D') ||
      hasShortFlag(gitInv.rest, 'm') ||
      hasShortFlag(gitInv.rest, 'M') ||
      gitInv.rest.some((a) => a === '--delete' || a === '--move'))
  ) {
    deny(
      'Architect run_command denied: mutating git branch flag is forbidden.',
    );
  }
}

function checkArchitectCommand(cmdLine) {
  const unquoted = stripQuotedStrings(cmdLine);
  if (/>>?/.test(stripHarmlessRedirects(unquoted))) {
    deny('Architect run_command denied: file redirection is forbidden.');
  }
  if (PS_MUTATOR_RE.test(unquoted)) {
    deny('Architect run_command denied: PowerShell file mutator is forbidden.');
  }
  for (const seg of splitSegments(cmdLine)) {
    const parsed = parseCommandTokens(seg);
    if (!parsed) continue;
    const { cmd, args } = parsed;
    if (cmd === 'git') {
      checkArchitectGit(args);
      continue;
    }
    if (SHELL_MUTATOR_CMDS.has(cmd)) {
      deny(`Architect run_command denied: ${cmd} is forbidden.`);
    }
    if (
      cmd === 'sed' &&
      (hasShortFlag(args, 'i', 'ef') ||
        args.some((a) => a === '--in-place' || a.startsWith('--in-place=')))
    ) {
      deny('Architect run_command denied: sed -i is forbidden.');
    }
    if (
      cmd === 'node' &&
      args.some((a) => a === '-e' || a === '--eval' || a.startsWith('--eval='))
    ) {
      deny('Architect run_command denied: node -e/--eval is forbidden.');
    }
    if (PYTHON_CMDS.has(cmd) && args.some((a) => a === '-c')) {
      deny(`Architect run_command denied: ${cmd} -c is forbidden.`);
    }
  }
  allow();
}

function checkBuilderWrite(workDir, rawPath) {
  const target = resolveTarget(workDir, rawPath);
  const rel = relInside(workDir, target);
  if (rel !== null && BUILDER_DENIED_SET.has(normCase(rel))) {
    deny(`Builder write denied for protected file: ${rel}`);
  }
  allow();
}

function checkBuilderCommand(workDir, cmdLine) {
  let sawGitAdd = false;
  const commitDirs = new Set();
  for (const seg of splitSegments(cmdLine)) {
    const parsed = parseCommandTokens(seg);
    if (parsed?.cmd !== 'git') continue;
    const gitInv = parseGitInvocation(parsed.args);
    if (!gitInv) continue;
    if (gitInv.subcmd === 'push') {
      if (
        hasShortFlag(gitInv.rest, 'f') ||
        gitInv.rest.some(
          (a) =>
            a === '--force' ||
            a === '--force-with-lease' ||
            a.startsWith('--force-with-lease='),
        )
      ) {
        deny('Builder run_command denied: force git push is forbidden.');
      }
      continue;
    }
    if (gitInv.subcmd === 'add') {
      sawGitAdd = true;
      continue;
    }
    if (gitInv.subcmd === 'commit') {
      if (sawGitAdd) {
        deny(
          'Builder run_command denied: chained git add + git commit is forbidden (stage and commit separately).',
        );
      }
      if (
        hasShortFlag(gitInv.rest, 'a', 'mCcFtuS') ||
        gitInv.rest.some((a) => a === '--all')
      ) {
        deny(
          'Builder run_command denied: git commit -a/--all is forbidden (stage explicit files).',
        );
      }
      commitDirs.add(resolveGitCwd(workDir, gitInv.gitDirs));
    }
  }
  for (const commitDir of commitDirs) {
    const secretHit = scanStagedSecrets(commitDir);
    if (secretHit) deny(secretHit);
  }
  allow();
}

function checkArchitectWrite(workDir, rawPath, mode) {
  const target = resolveTarget(workDir, rawPath);
  const brainDir = path.join(
    os.homedir(),
    '.gemini',
    'antigravity-cli',
    'brain',
  );
  if (relInside(brainDir, target) !== null) {
    allow();
  }
  if (mode === 'plan') {
    deny(
      'Architect [think] mode forbids workspace writes (only brain/ artifacts are allowed).',
    );
  }
  const rel = relInside(workDir, target);
  if (rel === null) {
    deny(`Architect write denied outside workspace: ${rawPath}`);
  }
  const cmpRel = normCase(rel);
  if (
    ARCHITECT_ROOT_SET.has(cmpRel) ||
    cmpRel === '.agent' ||
    cmpRel.startsWith('.agent/')
  ) {
    allow();
  }
  deny(`Architect write denied (only meta docs and .agent/ allowed): ${rel}`);
}

let raw = '';
try {
  raw = fs.readFileSync(0, 'utf8');
} catch (_) {
  allow();
}

const envRole = (process.env.BREWJUNK_ROLE || '').trim().toUpperCase();
if (envRole !== 'ARCHITECT' && envRole !== 'BUILDER') {
  allow();
}

let ev;
try {
  ev = JSON.parse(raw);
} catch (_) {
  allow();
}

if (!ev || typeof ev !== 'object' || Array.isArray(ev)) {
  allow();
}

const workDir =
  (typeof ev.cwd === 'string' && ev.cwd) ||
  (Array.isArray(ev.workspacePaths) &&
    typeof ev.workspacePaths[0] === 'string' &&
    ev.workspacePaths[0]) ||
  process.cwd();
const toolName = ev.toolCall?.name;
const args = ev.toolCall?.args || {};
const rawPath =
  typeof args.Path === 'string'
    ? args.Path
    : typeof args.path === 'string'
      ? args.path
      : '';
const cmdLine =
  typeof args.CommandLine === 'string'
    ? args.CommandLine
    : typeof args.command === 'string'
      ? args.command
      : '';

if (envRole === 'ARCHITECT') {
  const mode = readLiveMode((process.env.BREWJUNK_TAB_ID || '').trim());
  if ((toolName === 'write_file' || toolName === 'edit_file') && rawPath) {
    checkArchitectWrite(workDir, rawPath, mode);
  }
  if (toolName === 'run_command' && cmdLine) {
    checkArchitectCommand(cmdLine);
  }
}

if (envRole === 'BUILDER') {
  if ((toolName === 'write_file' || toolName === 'edit_file') && rawPath) {
    checkBuilderWrite(workDir, rawPath);
  }
  if (toolName === 'run_command' && cmdLine) {
    checkBuilderCommand(workDir, cmdLine);
  }
}

allow();
