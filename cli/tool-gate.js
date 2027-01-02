#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { scanStagedSecrets } = require('./tool-gate-secrets');
const {
  normCase,
  BUILDER_DENIED_SET,
  resolveTarget,
  relInside,
  checkArchitectCommand,
  checkBuilderCommand,
} = require('./tool-gate-policy');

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
const ARCHITECT_ROOT_SET = new Set(ARCHITECT_ROOT_FILES.map(normCase));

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

function checkBuilderWrite(workDir, rawPath) {
  const target = resolveTarget(workDir, rawPath);
  const rel = relInside(workDir, target);
  if (rel !== null && BUILDER_DENIED_SET.has(normCase(rel))) {
    deny(`Builder write denied for protected file: ${rel}`);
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
const taskAction = (
  typeof args.Action === 'string'
    ? args.Action
    : typeof args.action === 'string'
      ? args.action
      : ''
)
  .trim()
  .toLowerCase();

if (toolName === 'manage_task' && taskAction === 'send_input') {
  const roleLabel = envRole === 'ARCHITECT' ? 'Architect' : 'Builder';
  deny(`${roleLabel} manage_task denied: send_input is forbidden.`);
}

if (envRole === 'ARCHITECT') {
  const mode = readLiveMode((process.env.BREWJUNK_TAB_ID || '').trim());
  if ((toolName === 'write_file' || toolName === 'edit_file') && rawPath) {
    checkArchitectWrite(workDir, rawPath, mode);
  }
  if (toolName === 'run_command' && cmdLine) {
    const reason = checkArchitectCommand(workDir, cmdLine);
    if (reason) deny(reason);
    allow();
  }
}

if (envRole === 'BUILDER') {
  if ((toolName === 'write_file' || toolName === 'edit_file') && rawPath) {
    checkBuilderWrite(workDir, rawPath);
  }
  if (toolName === 'run_command' && cmdLine) {
    const reason = checkBuilderCommand(workDir, cmdLine, scanStagedSecrets);
    if (reason) deny(reason);
    allow();
  }
}

allow();
