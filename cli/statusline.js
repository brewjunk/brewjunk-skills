#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { formatDuration, readTimer } = require('./turn-timer');

let raw = '';
try {
  raw = fs.readFileSync(0, 'utf8');
} catch (_) {
  raw = '';
}

const upperRole = (process.env.BREWJUNK_ROLE || '').trim().toUpperCase();
if (upperRole !== 'ARCHITECT' && upperRole !== 'BUILDER') {
  process.exit(0);
}

let state = null;
if (raw?.trim()) {
  try {
    state = JSON.parse(raw);
  } catch (_) {
    state = null;
  }
}

const mode =
  state && typeof state.cycle_mode === 'string' && state.cycle_mode.trim()
    ? state.cycle_mode.trim()
    : (process.env.BREWJUNK_INIT_MODE || '').trim() || 'default';

const folder =
  state && typeof state.cwd === 'string' && state.cwd.trim()
    ? path.basename(state.cwd.trim())
    : '';

let model = '';
let thinkingLevel = '';
if (state && typeof state === 'object') {
  if (state.model && typeof state.model === 'object') {
    if (
      typeof state.model.display_name === 'string' &&
      state.model.display_name.trim()
    ) {
      model = state.model.display_name.trim();
    } else if (typeof state.model.id === 'string' && state.model.id.trim()) {
      model = state.model.id.trim();
    }
    if (
      typeof state.model.thinking_level === 'string' &&
      state.model.thinking_level.trim()
    ) {
      thinkingLevel = state.model.thinking_level.trim();
    }
  } else if (typeof state.model === 'string' && state.model.trim()) {
    model = state.model.trim();
  }
  if (
    !model &&
    typeof state.model_name === 'string' &&
    state.model_name.trim()
  ) {
    model = state.model_name.trim();
  }
  if (!model && typeof state.model_id === 'string' && state.model_id.trim()) {
    model = state.model_id.trim();
  }
  if (typeof state.thinking_level === 'string' && state.thinking_level.trim()) {
    thinkingLevel = state.thinking_level.trim();
  }
}
if (
  !model &&
  typeof process.env.BREWJUNK_MODEL === 'string' &&
  process.env.BREWJUNK_MODEL.trim()
) {
  model = process.env.BREWJUNK_MODEL.trim();
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

const tabId = (process.env.BREWJUNK_TAB_ID || '').trim();
if (tabId) {
  const tmpDir = os.tmpdir();
  const targetPath = path.join(tmpDir, `brewjunk-mode-${tabId}.txt`);
  const tmpPath = path.join(
    tmpDir,
    `brewjunk-mode-${tabId}.tmp.${process.pid}`,
  );
  const payload = `${mode}\n${model}\n${thinkingLevel}`;
  try {
    fs.writeFileSync(tmpPath, payload, 'utf8');
    let renamed = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.renameSync(tmpPath, targetPath);
        renamed = true;
        break;
      } catch (err) {
        if (err && (err.code === 'EPERM' || err.code === 'EACCES')) {
          if (attempt < 2) sleepSync(15);
          continue;
        }
        throw err;
      }
    }
    if (!renamed) {
      fs.unlinkSync(tmpPath);
    }
  } catch (_) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {
      // Never block statusline output on temp-file cleanup failures
    }
  }
}

const reset = '\x1b[0m';
const dim = '\x1b[90m';
const yellow = '\x1b[1;33m';

const badge =
  upperRole === 'ARCHITECT'
    ? `\x1b[1;36m< ARCHITECT >${reset}`
    : `\x1b[1;32m< BUILDER >${reset}`;

const lowerMode = mode.toLowerCase();
let modeBadge;
if (upperRole === 'ARCHITECT') {
  if (lowerMode === 'plan') {
    modeBadge = `${dim}[think]${reset}`;
  } else {
    modeBadge = `${dim}[write]${reset}`;
  }
} else {
  if (lowerMode === 'accept-edits' || lowerMode === 'auto') {
    modeBadge = `${dim}[working]${reset}`;
  } else {
    modeBadge = `${yellow}[! switch to working]${reset}`;
  }
}

let timerSuffix = '';
if (tabId) {
  const timer = readTimer(tabId);
  if (timer) {
    if (
      timer.running === true &&
      typeof timer.startedAt === 'number' &&
      Number.isFinite(timer.startedAt)
    ) {
      timerSuffix = ` | ${formatDuration(Math.max(0, Date.now() - timer.startedAt))}...`;
    } else if (
      typeof timer.lastMs === 'number' &&
      Number.isFinite(timer.lastMs)
    ) {
      timerSuffix = ` | last: ${formatDuration(Math.max(0, timer.lastMs))}`;
    }
  }
}

process.stdout.write(
  `${badge}  ${modeBadge}  ${dim}${folder}${timerSuffix}${reset}\n`,
);
