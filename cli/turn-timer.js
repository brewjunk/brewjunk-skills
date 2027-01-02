#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function timerFilePath(tabId) {
  return path.join(os.tmpdir(), `brewjunk-timer-${tabId}.json`);
}

function isSubagentEvent(ev) {
  return Boolean(
    ev &&
      ev.rootConversationId &&
      ev.conversationId &&
      ev.rootConversationId !== ev.conversationId,
  );
}

function readTimer(tabId) {
  if (!tabId) return null;
  try {
    const filePath = timerFilePath(tabId);
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

function writeTimerAtomic(tabId, data) {
  if (!tabId) return false;
  const tmpDir = os.tmpdir();
  const targetPath = timerFilePath(tabId);
  const tmpPath = path.join(
    tmpDir,
    `brewjunk-timer-${tabId}.tmp.${process.pid}`,
  );
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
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
      return false;
    }
    return true;
  } catch (_) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {
      // Never block CLI turns on temp-file cleanup failures
    }
    return false;
  }
}

function startTurnTimer(tabId, nowMs = Date.now()) {
  if (!tabId) return null;
  const prev = readTimer(tabId);
  const lastMs =
    prev && typeof prev.lastMs === 'number' && Number.isFinite(prev.lastMs)
      ? prev.lastMs
      : null;
  const next = { startedAt: nowMs, lastMs, running: true };
  writeTimerAtomic(tabId, next);
  return next;
}

function stopTurnTimer(tabId, nowMs = Date.now()) {
  if (!tabId) return null;
  const prev = readTimer(tabId);
  if (
    !prev ||
    prev.running !== true ||
    typeof prev.startedAt !== 'number' ||
    !Number.isFinite(prev.startedAt)
  ) {
    return null;
  }
  const next = {
    startedAt: null,
    lastMs: Math.max(0, nowMs - prev.startedAt),
    running: false,
  };
  writeTimerAtomic(tabId, next);
  return next;
}

function formatDuration(ms) {
  const safeMs =
    typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, ms) : 0;
  if (safeMs < 1000) return '<1s';
  const totalSecs = Math.floor(safeMs / 1000);
  if (totalSecs < 60) return `${totalSecs}s`;
  if (totalSecs < 3600) {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

module.exports = {
  timerFilePath,
  isSubagentEvent,
  readTimer,
  writeTimerAtomic,
  startTurnTimer,
  stopTurnTimer,
  formatDuration,
};

if (require.main === module) {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch (_) {
    raw = '';
  }

  const envRole = (process.env.BREWJUNK_ROLE || '').trim().toUpperCase();
  const tabId = (process.env.BREWJUNK_TAB_ID || '').trim();
  if ((envRole === 'ARCHITECT' || envRole === 'BUILDER') && tabId && raw) {
    let ev = null;
    try {
      ev = JSON.parse(raw);
    } catch (_) {
      ev = null;
    }
    if (ev && typeof ev === 'object' && !isSubagentEvent(ev)) {
      stopTurnTimer(tabId);
    }
  }

  process.stdout.write('{"decision":"stop"}\n');
  process.exit(0);
}
