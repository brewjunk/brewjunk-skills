#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

function allow() {
  process.stdout.write('{}\n');
  process.exit(0);
}

function block(requiredRole, requiredMode, currentRole, currentMode) {
  const payload = {
    injectSteps: [
      {
        errorMessage: {
          userMessage: `Blocked: You must be in ${requiredRole} [${requiredMode}] mode to execute this command (currently ${currentRole} [${currentMode}]). Press Shift+Tab or switch tabs and retry.`
        }
      }
    ],
    terminationBehavior: 'terminate'
  };
  process.stdout.write(JSON.stringify(payload) + '\n');
  process.exit(0);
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

if (!ev || ev.invocationNum !== 0) {
  allow();
}

const input = typeof ev.lastUserInput === 'string' ? ev.lastUserInput.trim() : '';
if (!input.startsWith('/')) {
  allow();
}

const tokens = input.split(/\s+/);
const cmd = tokens[0].toLowerCase();
const sub = (tokens[1] || '').toLowerCase();

if (cmd === '/debug') {
  allow();
}

const ARCH_WRITE = {
  role: 'ARCHITECT',
  modes: ['default', 'accept-edits', 'auto'],
  reqRole: 'Architect',
  reqMode: 'write'
};
const ARCH_THINK = {
  role: 'ARCHITECT',
  modes: ['plan'],
  reqRole: 'Architect',
  reqMode: 'think'
};
const ARCH_ANY = {
  role: 'ARCHITECT',
  modes: ['plan', 'default', 'accept-edits', 'auto'],
  reqRole: 'Architect',
  reqMode: 'think or write'
};
const BUILD_WORKING = {
  role: 'BUILDER',
  modes: ['accept-edits', 'auto'],
  reqRole: 'Builder',
  reqMode: 'working'
};

let rule = null;
switch (cmd) {
  case '/create-jobs':
  case '/send-job':
  case '/spike':
  case '/init-project':
  case '/audit':
  case '/security':
    rule = ARCH_WRITE;
    break;
  case '/inspect':
    rule = ARCH_THINK;
    break;
  case '/state':
    if (sub === 'save') {
      rule = ARCH_WRITE;
    } else {
      rule = ARCH_ANY;
    }
    break;
  case '/spec':
    if (sub === 'write') {
      rule = ARCH_WRITE;
    } else if (sub === 'brainstorm' || sub === 'update') {
      rule = ARCH_THINK;
    }
    break;
  case '/build':
  case '/tdd':
  case '/finish-job':
    rule = BUILD_WORKING;
    break;
  default:
    allow();
}

if (!rule) {
  allow();
}

const tabId = (process.env.BREWJUNK_TAB_ID || '').trim();
const initMode = (process.env.BREWJUNK_INIT_MODE || '').trim();

let mode = '';
if (tabId) {
  try {
    const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);
    if (fs.existsSync(modeFile)) {
      mode = fs.readFileSync(modeFile, 'utf8').split(/\r?\n/)[0].trim();
    }
  } catch (_) {
    mode = '';
  }
}

if (!mode && initMode) {
  mode = initMode;
}

if (!mode) {
  mode = 'default';
}

const currentRole = envRole;
const currentMode = mode.toLowerCase();

if (currentRole === rule.role && rule.modes.includes(currentMode)) {
  allow();
}

const displayRole = currentRole === 'ARCHITECT' ? 'Architect' : 'Builder';
let displayMode;
if (currentRole === 'BUILDER') {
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
