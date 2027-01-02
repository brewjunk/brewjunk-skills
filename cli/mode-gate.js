#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { isSubagentEvent, startTurnTimer } = require('./turn-timer');

function allow() {
  process.stdout.write('{}\n');
  process.exit(0);
}

function blockMessage(userMessage) {
  const payload = {
    injectSteps: [{ errorMessage: { userMessage } }],
    terminationBehavior: 'terminate',
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
  process.exit(0);
}

function block(requiredRole, requiredMode, currentRole, currentMode) {
  blockMessage(
    `Blocked: You must be in ${requiredRole} [${requiredMode}] mode to execute this command (currently ${currentRole} [${currentMode}]). Press Shift+Tab or switch tabs and retry.`,
  );
}

const ARCH_WRITE = {
  role: 'ARCHITECT',
  modes: ['default', 'accept-edits', 'auto'],
  reqRole: 'Architect',
  reqMode: 'write',
};
const ARCH_THINK = {
  role: 'ARCHITECT',
  modes: ['plan'],
  reqRole: 'Architect',
  reqMode: 'think',
};
const ARCH_ANY = {
  role: 'ARCHITECT',
  modes: ['plan', 'default', 'accept-edits', 'auto'],
  reqRole: 'Architect',
  reqMode: 'think or write',
};
const BUILD_WORKING = {
  role: 'BUILDER',
  modes: ['accept-edits', 'auto'],
  reqRole: 'Builder',
  reqMode: 'working',
};

function resolveCommandRule(cmd, sub) {
  switch (cmd) {
    case '/create-jobs':
    case '/send-job':
    case '/spike':
    case '/init-project':
    case '/audit':
      return ARCH_WRITE;
    case '/inspect':
      return ARCH_ANY;
    case '/state':
      return sub === 'save' ? ARCH_WRITE : ARCH_ANY;
    case '/spec':
      if (sub === 'write') return ARCH_WRITE;
      if (sub === 'brainstorm' || sub === 'update') return ARCH_THINK;
      return ARCH_ANY;
    case '/build':
    case '/finish-job':
      return BUILD_WORKING;
    default:
      return null;
  }
}

function readLiveState(tabId) {
  const empty = { mode: '', model: '', thinkingLevel: '' };
  if (!tabId) return empty;
  try {
    const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);
    if (!fs.existsSync(modeFile)) return empty;
    const lines = fs.readFileSync(modeFile, 'utf8').split(/\r?\n/);
    return {
      mode: (lines[0] || '').trim(),
      model: (lines[1] || '').trim(),
      thinkingLevel: (lines[2] || '').trim(),
    };
  } catch (_) {
    return empty;
  }
}

function validateArgs(cmd, args) {
  const first = (args[0] || '').toLowerCase();
  switch (cmd) {
    case '/audit':
      if (
        args.length === 0 ||
        (args.length === 1 &&
          ['dupes', 'lint', 'style', 'security'].includes(first))
      ) {
        return null;
      }
      return '[ERROR] Invalid argument for /audit.\nUsage: /audit [dupes|lint|style|security]';
    case '/build': {
      const seen = new Set();
      for (const raw of args) {
        const tok = raw.toLowerCase();
        if (
          (tok !== 'go' && tok !== '--force' && tok !== '--no-inspect') ||
          seen.has(tok)
        ) {
          return '[ERROR] Invalid argument for /build.\nUsage: /build [go] [--force] [--no-inspect]';
        }
        seen.add(tok);
      }
      return null;
    }
    case '/create-jobs':
      if (args.length === 0 || !args[0].startsWith('-')) return null;
      return '[ERROR] Invalid flag for /create-jobs.\nUsage: /create-jobs [topic]';
    case '/debug':
      if (args.length >= 1) return null;
      return '[ERROR] /debug requires an argument.\nUsage: /debug <last|error|description>';
    case '/finish-job':
      if (
        args.length === 0 ||
        (args.length === 1 && (first === 'check' || first === 'release'))
      ) {
        return null;
      }
      return '[ERROR] Invalid argument for /finish-job.\nUsage: /finish-job [check|release]';
    case '/init-project':
      if (args.length === 0 || (args.length === 1 && first === 'refresh')) {
        return null;
      }
      return '[ERROR] Invalid argument for /init-project.\nUsage: /init-project [refresh]';
    case '/inspect':
      if (args.length === 0) return null;
      return '[ERROR] /inspect takes no arguments.\nUsage: /inspect';
    case '/send-job':
      if (args.length === 0 || (args.length === 1 && /^\d+$/.test(args[0]))) {
        return null;
      }
      return '[ERROR] Invalid argument for /send-job.\nUsage: /send-job [job-number]';
    case '/spec':
      if (
        ((first === 'brainstorm' || first === 'update') && args.length >= 2) ||
        (first === 'write' && args.length === 1)
      ) {
        return null;
      }
      return '[ERROR] Invalid argument for /spec.\nUsage: /spec <brainstorm|update> <topic> | /spec write';
    case '/spike':
      if (args.length >= 1) return null;
      return '[ERROR] /spike requires a topic.\nUsage: /spike <topic>';
    case '/state':
      if (args.length === 1 && (first === 'save' || first === 'resume')) {
        return null;
      }
      return '[ERROR] Invalid argument for /state.\nUsage: /state <save|resume>';
    default:
      return null;
  }
}

const TIER_NAMES = { 1: 'Low', 2: 'Medium', 3: 'High' };

function parseTier(value) {
  if (typeof value !== 'string') return 0;
  const s = value.trim().toLowerCase();
  if (!s) return 0;
  const m = s.match(/(?:^|[^a-z])(xhigh|high|medium|low|lite)(?:$|[^a-z])/);
  if (!m) return 0;
  if (m[1] === 'xhigh' || m[1] === 'high') return 3;
  if (m[1] === 'medium') return 2;
  return 1;
}

function readSuggestedModelTier(ev) {
  const workdir =
    ev.cwd ||
    (Array.isArray(ev.workspacePaths) && ev.workspacePaths[0]) ||
    process.cwd();
  try {
    const taskPath = path.join(workdir, '.agent', 'NEXT_TASK.md');
    if (!fs.existsSync(taskPath)) return 0;
    const text = fs.readFileSync(taskPath, 'utf8');
    const m = text.match(
      /^##\s+Suggested Model\s*$(?:[ \t]*\r?\n)+[ \t]*([^\r\n#]+)/m,
    );
    return m ? parseTier(m[1]) : 0;
  } catch (_) {
    return 0;
  }
}

function resolveActiveTier(ev, live) {
  const candidates = [
    ev.thinking_level,
    ev.modelName,
    live.thinkingLevel,
    live.model,
    process.env.BREWJUNK_MODEL,
  ];
  for (const c of candidates) {
    const tier = parseTier(c);
    if (tier > 0) return tier;
  }
  return 0;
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

if (ev?.invocationNum !== 0) {
  allow();
}

const tabId = (process.env.BREWJUNK_TAB_ID || '').trim();

function allowTurn() {
  if (!isSubagentEvent(ev) && tabId) {
    startTurnTimer(tabId);
  }
  allow();
}

const input =
  typeof ev.lastUserInput === 'string' ? ev.lastUserInput.trim() : '';
if (!input.startsWith('/')) {
  allowTurn();
}

const tokens = input.split(/\s+/);
const cmd = tokens[0].toLowerCase();
const args = tokens.slice(1);
const sub = (args[0] || '').toLowerCase();

const live = readLiveState(tabId);

if (cmd !== '/debug') {
  const rule = resolveCommandRule(cmd, sub);
  if (!rule) {
    allowTurn();
  }

  const currentRole = envRole;
  const currentMode = live.mode.toLowerCase();

  const roleOk = currentRole === rule.role;
  const modeOk = !currentMode || rule.modes.includes(currentMode);

  if (!(roleOk && modeOk)) {
    const displayRole = currentRole === 'ARCHITECT' ? 'Architect' : 'Builder';
    let displayMode;
    if (!currentMode) {
      displayMode = 'unknown';
    } else if (currentRole === 'BUILDER') {
      if (currentMode === 'accept-edits' || currentMode === 'auto') {
        displayMode = 'working';
      } else if (currentMode === 'plan') {
        displayMode = 'think';
      } else {
        displayMode = 'write';
      }
    } else {
      displayMode = currentMode === 'plan' ? 'think' : 'write';
    }

    block(rule.reqRole, rule.reqMode, displayRole, displayMode);
  }
}

const argErr = validateArgs(cmd, args);
if (argErr) {
  blockMessage(argErr);
}

if (cmd === '/build' && !args.some((t) => t.toLowerCase() === '--force')) {
  const suggested = readSuggestedModelTier(ev);
  const active = resolveActiveTier(ev, live);
  if (suggested > 0 && active > 0 && active < suggested) {
    blockMessage(
      `[ERROR] Model tier mismatch: active is ${TIER_NAMES[active]}, brief recommends ${TIER_NAMES[suggested]}. Switch with /model or pass --force.\nUsage: /build [go] [--force] [--no-inspect]`,
    );
  }
}

allowTurn();
