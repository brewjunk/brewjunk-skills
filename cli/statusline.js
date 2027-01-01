#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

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
    : 'default';

const folder =
  state && typeof state.cwd === 'string' && state.cwd.trim()
    ? path.basename(state.cwd.trim())
    : '';

let model = '';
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
  if (
    !model &&
    typeof state.thinking_level === 'string' &&
    state.thinking_level.trim()
  ) {
    model = state.thinking_level.trim();
  }
}
if (
  !model &&
  typeof process.env.BREWJUNK_MODEL === 'string' &&
  process.env.BREWJUNK_MODEL.trim()
) {
  model = process.env.BREWJUNK_MODEL.trim();
}

const tabId = (process.env.BREWJUNK_TAB_ID || '').trim();
if (tabId) {
  try {
    fs.writeFileSync(
      path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`),
      `${mode}\n${model}`,
      'utf8',
    );
  } catch (_) {
    // Never block statusline output on temp-file write failures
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

process.stdout.write(`${badge}  ${modeBadge}  ${dim}${folder}${reset}\n`);
