#!/usr/bin/env node
'use strict';

const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  EXCLUDED_DOCS,
  EXCLUDE_PATHSPECS,
  isExcludedPath,
} = require('./worktree-hash.js');
const {
  isDeniedSecretFilename,
  scanDiffForSecrets,
} = require('./tool-gate-secrets.js');

const MAX_BUFFER = 64 * 1024 * 1024;
const MAX_DIFF_BYTES = 100 * 1024;
const MAX_ATTEMPTS = 2;
const LOCK_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MODEL = 'claude-opus-5-5-medium';
const DEFAULT_FALLBACK_MODEL = 'gemini-4-neon-high';
const DEFAULT_TIMEOUT_S = 240;
const MIN_FALLBACK_TIMEOUT_S = 300;
const DEFAULT_KILL_GRACE_S = 30;
const MAX_STDERR_BYTES = 4096;
const QUOTA_ERROR_RE =
  /RESOURCE_EXHAUSTED|quota|\b429\b|rate[\s_-]?limit|usage[\s_-]?limit|\bcapacity\b/i;
const QUOTA_ELIGIBLE_KINDS = new Set(['provider', 'exit', 'stream']);

function resolveFallbackConfig(primaryModel, env = process.env) {
  const raw = env ? env.BREWJUNK_INSPECT_FALLBACK_MODEL : undefined;
  let model = DEFAULT_FALLBACK_MODEL;
  if (raw !== undefined) {
    const trimmed = String(raw).trim();
    if (!trimmed || trimmed.toLowerCase() === 'none') return null;
    model = trimmed;
  }
  const primary = String(primaryModel || '').trim();
  if (!model || model === primary) return null;
  return { model, minTimeoutS: MIN_FALLBACK_TIMEOUT_S };
}

function isQuotaError(text) {
  if (typeof text !== 'string' || !text) return false;
  return QUOTA_ERROR_RE.test(text);
}

function resolveInspectModel(env = process.env) {
  return (env.BREWJUNK_INSPECT_MODEL || DEFAULT_MODEL).trim();
}

function resolveInspectTimeoutS(env = process.env) {
  const timeoutRaw = Number(env.BREWJUNK_INSPECT_TIMEOUT_S);
  return Number.isFinite(timeoutRaw) && timeoutRaw > 0
    ? Math.floor(timeoutRaw)
    : DEFAULT_TIMEOUT_S;
}
const SEVERITY_RULE = [
  'Strict severity rule:',
  '- FIX: quotable rule breach, missing/wrong brief item, scope creep, or concrete bug.',
  '- PASS: smells, style/naming preferences, or untouched docs.',
].join('\n');

const EXCLUDED_DOCS_LOWER = new Set(
  [...EXCLUDED_DOCS].map((d) => d.toLowerCase()),
);

const BASE_DENY_RULES = [
  'command(*)',
  'write_file(*)',
  'edit_file(*)',
  'manage_task(*)',
  'mcp(*)',
  'read_url(*)',
  'execute_url(*)',
  'read_file(**/.agent/*)',
  'read_file(**/SPEC.md)',
  'read_file(**/JOB-SHEET.md)',
  'read_file(**/COMPLETED-JOBS.md)',
  'read_file(**/TASKS.md)',
  'read_file(*\\.agent\\*)',
  'read_file(*SPEC.md)',
  'read_file(*JOB-SHEET.md)',
  'read_file(*COMPLETED-JOBS.md)',
  'read_file(*TASKS.md)',
];

function buildDenyRules(repoRoot) {
  const posixRoot = repoRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  const winRoot = repoRoot.replace(/\//g, '\\').replace(/\\+$/, '');
  const rules = [...BASE_DENY_RULES];
  rules.push(
    `read_file(${posixRoot}/.agent)`,
    `read_file(${posixRoot}/.agent/*)`,
    `read_file(${winRoot}\\.agent)`,
    `read_file(${winRoot}\\.agent\\*)`,
  );
  for (const doc of EXCLUDED_DOCS) {
    rules.push(
      `read_file(${posixRoot}/${doc})`,
      `read_file(${winRoot}\\${doc})`,
    );
  }
  return rules;
}

function git(cwd, args, input) {
  return cp.spawnSync('git', args, {
    cwd,
    input,
    maxBuffer: MAX_BUFFER,
  });
}

function getRepoRoot(cwd) {
  const res = git(cwd, ['rev-parse', '--show-toplevel']);
  if (res.error || res.status !== 0) return null;
  return res.stdout.toString('utf8').trim() || null;
}

function getBaseCommit(repoRoot) {
  const verify = git(repoRoot, ['rev-parse', '--verify', 'HEAD']);
  if (verify.status !== 0) return { isUnborn: true, baseCommit: 'NO_HEAD' };
  const shortRes = git(repoRoot, ['rev-parse', '--short', 'HEAD']);
  const sha =
    shortRes.status === 0
      ? shortRes.stdout.toString('utf8').trim()
      : verify.stdout.toString('utf8').trim().slice(0, 7);
  return { isUnborn: false, baseCommit: sha || 'HEAD' };
}

function computeWorktreeHash(repoRoot) {
  const hashScript = path.join(__dirname, 'worktree-hash.js');
  const res = cp.spawnSync(process.execPath, [hashScript], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
  });
  if (res.error || res.status !== 0) {
    return null;
  }
  const h = (res.stdout || '').trim();
  return /^[0-9a-f]{16}$/.test(h) ? h : null;
}

function readJobTitle(nextTaskText) {
  const m = String(nextTaskText || '').match(
    /^##\s+Job\s*$(?:[ \t]*\r?\n)+[ \t]*([^\r\n]+)/m,
  );
  return m ? m[1].trim() : 'unknown';
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function isLockStale(lockPath) {
  let stat;
  try {
    stat = fs.statSync(lockPath);
  } catch {
    return true;
  }
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  } catch {
    parsed = null;
  }
  const now = Date.now();
  if (parsed && typeof parsed === 'object') {
    const pid = Number(parsed.pid);
    if (Number.isInteger(pid) && pid > 0 && !isPidAlive(pid)) {
      return true;
    }
    const createdAt = Number(parsed.createdAt);
    if (Number.isFinite(createdAt) && now - createdAt > LOCK_TTL_MS) {
      return true;
    }
    return false;
  }
  return now - stat.mtimeMs > LOCK_TTL_MS;
}

function writeLockFile(lockPath) {
  const fd = fs.openSync(lockPath, 'wx');
  try {
    const payload = JSON.stringify({ pid: process.pid, createdAt: Date.now() });
    fs.writeFileSync(fd, payload, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

function acquireLock(lockPath) {
  try {
    writeLockFile(lockPath);
    return true;
  } catch (err) {
    if (err?.code !== 'EEXIST') return false;
  }
  if (!isLockStale(lockPath)) return false;
  try {
    fs.unlinkSync(lockPath);
  } catch {
    return false;
  }
  try {
    writeLockFile(lockPath);
    return true;
  } catch {
    return false;
  }
}

function releaseLock(lockPath) {
  try {
    const raw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (Number(raw?.pid) !== process.pid) return;
    fs.unlinkSync(lockPath);
  } catch {
    // Ignore cleanup errors
  }
}

function readInspectState(statePath, job, baseCommit) {
  const fresh = { job, baseCommit, attempts: 0, lastHash: '' };
  try {
    if (!fs.existsSync(statePath)) return fresh;
    const raw = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    if (!raw || typeof raw !== 'object') return fresh;
    if (raw.job !== job || raw.baseCommit !== baseCommit) return fresh;
    const attempts =
      Number.isInteger(raw.attempts) && raw.attempts >= 0 ? raw.attempts : 0;
    const lastHash = typeof raw.lastHash === 'string' ? raw.lastHash : '';
    return { job, baseCommit, attempts, lastHash };
  } catch {
    return fresh;
  }
}

function writeInspectState(statePath, state) {
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

function formatTokens(usage) {
  if (!usage || typeof usage !== 'object') return 'unavailable';
  const hasAny =
    Number.isFinite(usage.input_tokens) ||
    Number.isFinite(usage.output_tokens) ||
    Number.isFinite(usage.total_tokens);
  if (!hasAny) return 'unavailable';
  const inTok = Number.isFinite(usage.input_tokens) ? usage.input_tokens : 0;
  const outTok = Number.isFinite(usage.output_tokens) ? usage.output_tokens : 0;
  const total = Number.isFinite(usage.total_tokens)
    ? usage.total_tokens
    : inTok + outTok;
  return `in=${inTok} out=${outTok} total=${total}`;
}

function formatFindingLine(finding, idx) {
  if (typeof finding === 'string') {
    return `${idx + 1}. ${finding.trim()}`;
  }
  const axis = finding.axis ? `[${finding.axis}]` : '[finding]';
  const loc = finding.location ? ` ${finding.location}` : '';
  const rule = finding.rule ? ` (${finding.rule})` : '';
  const msg = String(finding.message || '').trim();
  return `${idx + 1}. ${axis}${loc}${rule} — ${msg}`;
}

function writeReport(reportPath, info) {
  const lines = [
    `Status: ${info.status}`,
    `Job: ${info.job}`,
    `Base Commit: ${info.baseCommit}`,
    `Worktree Hash: ${info.hash || 'unknown'}`,
    `Attempt: ${info.attempts}/${MAX_ATTEMPTS}`,
    `Tokens: ${formatTokens(info.usage)}`,
  ];
  if (info.model) {
    lines.push(`Model: ${info.model}`);
  }
  lines.push('', '## Findings');
  if (Array.isArray(info.findings) && info.findings.length > 0) {
    info.findings.forEach((f, i) => {
      lines.push(formatFindingLine(f, i));
    });
  } else {
    lines.push('None.');
  }
  if (info.summary) {
    lines.push('', `Summary: ${info.summary}`);
  }
  fs.writeFileSync(reportPath, `${lines.join('\n')}\n`, 'utf8');
}

function buildSyntheticDiff(relPath, text) {
  const normalized = text.replace(/\r\n/g, '\n');
  const rawLines = normalized.split('\n');
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
    rawLines.pop();
  }
  const lineCount = rawLines.length;
  const body = rawLines.map((l) => `+${l}`).join('\n');
  return [
    `diff --git a/${relPath} b/${relPath}`,
    'new file mode 100644',
    '--- /dev/null',
    `+++ b/${relPath}`,
    `@@ -0,0 +1,${lineCount} @@`,
    body,
    '',
  ].join('\n');
}

function collectDiffAndScan(repoRoot, isUnborn) {
  let diffBase = 'HEAD';
  if (isUnborn) {
    const emptyTree = git(repoRoot, ['mktree'], '');
    if (emptyTree.error || emptyTree.status !== 0) {
      return { error: 'Failed to compute empty tree for unborn repo.' };
    }
    diffBase = emptyTree.stdout.toString('utf8').trim();
  }

  const namesRes = git(repoRoot, [
    'diff',
    '--name-only',
    '--diff-filter=ACMR',
    '-z',
    diffBase,
    '--',
    '.',
    ...EXCLUDE_PATHSPECS,
  ]);
  if (namesRes.error || namesRes.status !== 0) {
    return { error: 'Failed to list modified files.' };
  }
  const changedNames = namesRes.stdout
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
  for (const rel of changedNames) {
    if (isDeniedSecretFilename(rel)) {
      return {
        error: `Secret scanner blocked inspect: sensitive filename (${rel}, value redacted).`,
      };
    }
  }

  const diffRes = git(repoRoot, [
    'diff',
    '--no-ext-diff',
    '--no-textconv',
    '--no-color',
    diffBase,
    '--',
    '.',
    ...EXCLUDE_PATHSPECS,
  ]);
  if (diffRes.error || diffRes.status !== 0) {
    return { error: 'Failed to compute git diff.' };
  }
  const trackedDiff = diffRes.stdout.toString('utf8');
  if (trackedDiff) {
    const hit = scanDiffForSecrets(trackedDiff);
    if (hit) {
      return { error: `Secret scanner blocked inspect: ${hit}.` };
    }
  }

  const lsRes = git(repoRoot, [
    'ls-files',
    '--others',
    '--exclude-standard',
    '-z',
  ]);
  if (lsRes.error || lsRes.status !== 0) {
    return { error: 'Failed to list untracked files.' };
  }
  const untracked = lsRes.stdout
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .map((p) => p.replace(/\\/g, '/'))
    .filter((p) => !isExcludedPath(p))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const untrackedSections = [];
  for (const rel of untracked) {
    const full = path.join(repoRoot, rel);
    let stat;
    try {
      stat = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    if (isDeniedSecretFilename(rel)) {
      return {
        error: `Secret scanner blocked inspect: sensitive untracked filename (${rel}, value redacted).`,
      };
    }
    const buf = fs.readFileSync(full);
    let text = null;
    if (!buf.includes(0)) {
      try {
        text = decoder.decode(buf);
      } catch {
        text = null;
      }
    }
    if (text === null) {
      untrackedSections.push(
        `=== UNTRACKED BINARY FILE: ${rel} (${buf.length} bytes, content omitted) ===\n`,
      );
      continue;
    }
    const snippet = buildSyntheticDiff(rel, text);
    const hit = scanDiffForSecrets(snippet);
    if (hit) {
      return { error: `Secret scanner blocked inspect: ${hit}.` };
    }
    untrackedSections.push(snippet);
  }

  if (trackedDiff.trim() === '' && untrackedSections.length === 0) {
    return { error: 'Empty diff — nothing to inspect.' };
  }

  const combined = [trackedDiff, ...untrackedSections]
    .filter((s) => s.length > 0)
    .join('\n');
  if (Buffer.byteLength(combined, 'utf8') > MAX_DIFF_BYTES) {
    return {
      error: 'Diff exceeds 100 KB cap — split the job or review manually.',
    };
  }

  return { diffText: combined };
}

function isPlanningFilePath(targetPath, repoRoot) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) return false;
  let norm = targetPath.trim().replace(/\\/g, '/');
  const rootNorm = repoRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  const lowerNorm = norm.toLowerCase();
  const lowerRoot = `${rootNorm.toLowerCase()}/`;
  if (lowerNorm.startsWith(lowerRoot)) {
    norm = norm.slice(rootNorm.length + 1);
  }
  norm = norm.replace(/^\.\//, '');
  if (isExcludedPath(norm)) return true;
  if (/(?:^|\/)\.agent(?:\/|$)/i.test(norm)) return true;
  return EXCLUDED_DOCS_LOWER.has(path.posix.basename(norm).toLowerCase());
}

function inspectStepUpdate(ev, repoRoot) {
  const step = ev?.step_update || ev;
  if (step?.step_type && step.step_type !== 'tool') return null;
  const toolName =
    step?.tool_name ||
    step?.toolName ||
    step?.tool ||
    step?.name ||
    step?.toolCall?.name ||
    '';
  if (!toolName || typeof toolName !== 'string') return null;
  if (toolName.trim().toLowerCase() !== 'read_file') {
    return `Forbidden tool call in inspector: ${toolName.trim()}`;
  }
  const args =
    step?.args ||
    step?.tool_info?.args ||
    step?.input ||
    step?.toolCall?.args ||
    step?.arguments ||
    {};
  const target = args?.Path || args?.path || step?.path || '';
  if (isPlanningFilePath(target, repoRoot)) {
    return `Forbidden planning-file read in inspector: ${target}`;
  }
  return null;
}

function extractAssistantText(ev) {
  if (!ev || typeof ev !== 'object') return '';
  if (ev.event === 'message') {
    const content = ev.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content
        .map((c) => {
          if (typeof c === 'string') return c;
          if (c && c.type === 'text' && typeof c.text === 'string') {
            return c.text;
          }
          return '';
        })
        .join('');
    }
    return '';
  }
  if (ev.step_update && typeof ev.step_update === 'object') {
    const su = ev.step_update;
    if (su.step_type === 'tool') return '';
    if (typeof su.text === 'string') return su.text;
    if (typeof su.content === 'string') return su.content;
    if (typeof su.response === 'string') return su.response;
    return '';
  }
  if (ev.event === 'result') {
    const r = ev.result && typeof ev.result === 'object' ? ev.result : ev;
    if (typeof r.response === 'string') return r.response;
    if (typeof r.text === 'string') return r.text;
    if (typeof r.output === 'string') return r.output;
  }
  return '';
}

function addUsage(acc, usage) {
  if (!usage || typeof usage !== 'object') return;
  for (const key of ['input_tokens', 'output_tokens', 'total_tokens']) {
    const val = Number(usage[key]);
    if (Number.isFinite(val) && val >= 0) {
      acc[key] = (acc[key] || 0) + val;
    }
  }
}

function parseVerdictJson(text) {
  const src = String(text || '');
  const fenced = [...src.matchAll(/```json\s*([\s\S]*?)```/gi)];
  const candidates = [];
  if (fenced.length > 0) {
    candidates.push(fenced[fenced.length - 1][1].trim());
  } else {
    const lastClose = src.lastIndexOf('}');
    const lastOpen = src.lastIndexOf('{"verdict"');
    const fallbackOpen = lastOpen !== -1 ? lastOpen : src.lastIndexOf('{');
    if (fallbackOpen !== -1 && lastClose > fallbackOpen) {
      candidates.push(src.slice(fallbackOpen, lastClose + 1).trim());
    }
  }

  for (const raw of candidates) {
    let obj;
    try {
      obj = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;
    if (obj.verdict !== 'PASS' && obj.verdict !== 'FIX') continue;
    if (!Array.isArray(obj.findings)) continue;
    if (obj.verdict === 'FIX' && obj.findings.length === 0) continue;
    const validFindings = obj.findings.every((f) => {
      if (typeof f === 'string') return f.trim().length > 0;
      return (
        f &&
        typeof f === 'object' &&
        !Array.isArray(f) &&
        typeof f.message === 'string' &&
        f.message.trim().length > 0
      );
    });
    if (!validFindings) continue;
    return { verdict: obj.verdict, findings: obj.findings };
  }
  return null;
}

function makeScrubbedEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('BREWJUNK_')) delete env[key];
  }
  return env;
}

function buildTurn1Prompt(diffText) {
  return [
    'Turn 1 — Blind ## Standards Inspection (DO NOT read .agent/NEXT_TASK.md, SPEC.md, JOB-SHEET.md, COMPLETED-JOBS.md, or TASKS.md).',
    'Inspect the diff below against AGENTS.md (if present) and concrete correctness/safety rules only.',
    SEVERITY_RULE,
    'Output ## Standards findings clearly and concisely.',
    '',
    '```diff',
    diffText,
    '```',
  ].join('\n');
}

function buildTurn2Prompt(nextTaskText) {
  return [
    'Turn 2 — ## Spec Inspection.',
    'Compare the diff from Turn 1 against the job brief below for (a) Missing/Partial, (b) Scope Creep, and (c) Wrong Behavior.',
    SEVERITY_RULE,
    'End your reply with a single fenced ```json block matching this exact schema (no extra keys required):',
    '{"verdict":"PASS"|"FIX","findings":[{"axis":"standards"|"spec","severity":"FIX"|"PASS","location":"file:line","rule":"...","message":"..."}]}',
    'Set verdict to "FIX" only when at least one FIX-severity finding exists; otherwise "PASS" with findings: [].',
    '',
    nextTaskText,
  ].join('\n');
}

function runStreamInspect(repoRoot, diffText, nextTaskText, opts = {}) {
  return new Promise((resolve) => {
    const agyBin = (process.env.BREWJUNK_AGY_BIN || 'agy').trim();
    const model =
      typeof opts.model === 'string' && opts.model.trim()
        ? opts.model.trim()
        : resolveInspectModel(process.env);
    const timeoutS =
      Number.isFinite(opts.timeoutS) && opts.timeoutS > 0
        ? Math.floor(opts.timeoutS)
        : resolveInspectTimeoutS(process.env);
    const graceRaw = Number(process.env.BREWJUNK_INSPECT_KILL_GRACE_S);
    const graceS =
      Number.isFinite(graceRaw) && graceRaw >= 0
        ? Math.floor(graceRaw)
        : DEFAULT_KILL_GRACE_S;

    const settingsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-insp-'));
    const settingsPath = path.join(settingsDir, 'deny.json');
    fs.writeFileSync(
      settingsPath,
      JSON.stringify({ permissions: { deny: buildDenyRules(repoRoot) } }),
      'utf8',
    );
    const cleanupSettings = () => {
      try {
        fs.rmSync(settingsDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
    };

    const agyArgs = [
      '--agent=inspector',
      `--model=${model}`,
      '--input-format=stream-json',
      '--output-format=stream-json',
      `--print-timeout=${timeoutS}s`,
      '--no-server',
      '--disable-slash-commands',
      `--settings=${settingsPath}`,
    ];
    const isJsBin = /\.(?:js|cjs|mjs)$/i.test(agyBin);
    const exe = isJsBin ? process.execPath : agyBin;
    const spawnArgs = isJsBin ? [agyBin, ...agyArgs] : agyArgs;

    let child;
    try {
      child = cp.spawn(exe, spawnArgs, {
        cwd: repoRoot,
        env: makeScrubbedEnv(),
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      cleanupSettings();
      resolve({
        error: `Failed to spawn inspector: ${err.message}`,
        errorKind: 'spawn',
        errorDetail: '',
        usage: null,
      });
      return;
    }

    let settled = false;
    let errorReason = '';
    let errorKind = '';
    let turn = 1;
    let turn1Done = false;
    let turn2Done = false;
    let turn2Sent = false;
    let turn2Text = '';
    let stdoutBuf = '';
    let stderrBuf = '';
    let providerErrorText = '';
    const usage = {};

    const appendBounded = (cur, text, sep = '') => {
      if (!text || cur.length >= MAX_STDERR_BYTES) return cur;
      const room = MAX_STDERR_BYTES - cur.length;
      const joiner = cur ? sep : '';
      return cur + joiner + text.slice(0, Math.max(0, room - joiner.length));
    };

    const killChild = () => {
      try {
        child.kill('SIGKILL');
      } catch {
        try {
          child.kill();
        } catch {
          // Ignore kill errors
        }
      }
    };

    const timer = setTimeout(
      () => {
        if (!errorReason) {
          errorKind = 'timeout';
          errorReason = 'Inspector timeout (kill backup).';
        }
        killChild();
      },
      (timeoutS + graceS) * 1000,
    );

    const writeUserTurn = (text) => {
      const line = `${JSON.stringify({
        event: 'user',
        message: { content: text },
      })}\n`;
      child.stdin.write(line);
    };

    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed || errorReason) return;
      let ev;
      try {
        ev = JSON.parse(trimmed);
      } catch {
        if (/AGY_ERROR/i.test(trimmed)) {
          providerErrorText = appendBounded(providerErrorText, trimmed, '\n');
        }
        return;
      }

      if (ev.event === 'error') {
        const msg =
          ev.error?.message ||
          ev.error ||
          ev.message?.content ||
          ev.message ||
          'unknown error';
        const detail = typeof msg === 'string' ? msg : JSON.stringify(msg);
        providerErrorText = appendBounded(providerErrorText, detail, '\n');
        errorKind = 'provider';
        errorReason = `Inspector returned error (${detail}).`;
        killChild();
        return;
      }

      if (ev.event === 'step_update' || ev.step_update) {
        const violation = inspectStepUpdate(ev, repoRoot);
        if (violation) {
          errorKind = 'forbidden';
          errorReason = violation;
          killChild();
          return;
        }
      }

      const txt = extractAssistantText(ev);
      if (txt && turn === 2) {
        turn2Text += txt;
      }

      if (ev.event === 'result') {
        const r = ev.result && typeof ev.result === 'object' ? ev.result : ev;
        addUsage(usage, r.usage);
        const finReason = String(
          r.finished_reason || r.finish_reason || '',
        ).toLowerCase();
        if (finReason === 'print_timeout') {
          errorKind = 'timeout';
          errorReason = 'Inspector hit print_timeout.';
          killChild();
          return;
        }
        const statusStr = String(r.status || '').toUpperCase();
        if (
          r.error ||
          r.is_error === true ||
          (statusStr && statusStr !== 'SUCCESS')
        ) {
          const msg = r.error?.message || r.error || statusStr || 'unknown';
          const detail = typeof msg === 'string' ? msg : JSON.stringify(msg);
          providerErrorText = appendBounded(providerErrorText, detail, '\n');
          errorKind = 'provider';
          errorReason = `Inspector returned error (${detail}).`;
          killChild();
          return;
        }
        if (turn === 1) {
          turn1Done = true;
          if (!turn2Sent) {
            turn2Sent = true;
            turn = 2;
            writeUserTurn(buildTurn2Prompt(nextTaskText));
          }
        } else {
          turn2Done = true;
          child.stdin.end();
        }
      }
    };

    child.stdin.on('error', () => {
      // Ignore EPIPE when child exits early
    });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk;
      const lines = stdoutBuf.split('\n');
      stdoutBuf = lines.pop() || '';
      for (const line of lines) {
        handleLine(line);
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderrBuf = appendBounded(stderrBuf, chunk);
    });

    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (stdoutBuf.trim()) handleLine(stdoutBuf);
      cleanupSettings();

      const usageOut = Object.keys(usage).length > 0 ? usage : null;
      const detail = [providerErrorText, stderrBuf].filter(Boolean).join('\n');
      if (errorReason) {
        resolve({
          error: errorReason,
          errorKind: errorKind || 'provider',
          errorDetail: detail,
          usage: usageOut,
        });
        return;
      }
      if (code !== 0 || signal) {
        resolve({
          error: 'Inspector exited abnormally (exit code suppressed).',
          errorKind: 'exit',
          errorDetail: detail,
          usage: usageOut,
        });
        return;
      }
      if (!turn1Done || !turn2Done) {
        resolve({
          error: 'Inspector stream ended before completing 2 turns.',
          errorKind: 'stream',
          errorDetail: detail,
          usage: usageOut,
        });
        return;
      }
      resolve({ turn2Text, usage: usageOut });
    };

    child.on('error', (err) => {
      if (!errorReason) {
        errorKind = 'spawn';
        errorReason = `Failed to run inspector: ${err.message}`;
      }
      finish(1, null);
    });
    child.on('close', (code, signal) => finish(code, signal));

    writeUserTurn(buildTurn1Prompt(diffText));
  });
}

async function main() {
  const repoRoot = getRepoRoot(process.cwd());
  if (!repoRoot) {
    process.stderr.write('Inspect: ERROR (not inside a Git repository)\n');
    process.exit(2);
  }
  const agentDir = path.join(repoRoot, '.agent');
  fs.mkdirSync(agentDir, { recursive: true });
  const lockPath = path.join(agentDir, 'INSPECT.lock');
  const statePath = path.join(agentDir, 'INSPECT_STATE.json');
  const reportPath = path.join(agentDir, 'LAST_INSPECT.md');
  const nextTaskPath = path.join(agentDir, 'NEXT_TASK.md');

  if (!acquireLock(lockPath)) {
    process.stderr.write('Inspect: ERROR (active inspection lock present)\n');
    process.exit(2);
  }

  let exitCode = 2;
  try {
    const nextTaskText = fs.existsSync(nextTaskPath)
      ? fs.readFileSync(nextTaskPath, 'utf8')
      : '';
    const job = readJobTitle(nextTaskText);
    const { isUnborn, baseCommit } = getBaseCommit(repoRoot);
    const preHash = computeWorktreeHash(repoRoot);
    if (!preHash) {
      writeReport(reportPath, {
        status: 'ERROR',
        job,
        baseCommit,
        hash: 'unknown',
        attempts: 0,
        usage: null,
        findings: [],
        summary: 'Failed to compute pre-inspect worktree hash.',
      });
      process.stdout.write('Inspect: ERROR (worktree hash failed)\n');
      return 2;
    }

    const state = readInspectState(statePath, job, baseCommit);
    if (state.attempts >= MAX_ATTEMPTS) {
      writeReport(reportPath, {
        status: 'CAP',
        job,
        baseCommit,
        hash: preHash,
        attempts: state.attempts,
        usage: null,
        findings: [],
        summary: 'Hard cap of 2 inspection attempts reached (0 LLM calls).',
      });
      process.stdout.write(
        `Inspect: CAP (${state.attempts}/${MAX_ATTEMPTS})\n`,
      );
      return 3;
    }
    if (state.attempts === 1 && state.lastHash && state.lastHash === preHash) {
      writeReport(reportPath, {
        status: 'STALL',
        job,
        baseCommit,
        hash: preHash,
        attempts: state.attempts,
        usage: null,
        findings: [],
        summary: 'Worktree hash unchanged since Pass 1 FIX (0 LLM calls).',
      });
      process.stdout.write(
        `Inspect: STALL (${state.attempts}/${MAX_ATTEMPTS})\n`,
      );
      return 3;
    }

    const diffRes = collectDiffAndScan(repoRoot, isUnborn);
    if (diffRes.error) {
      const nextAttempts = state.attempts + 1;
      writeInspectState(statePath, {
        job,
        baseCommit,
        attempts: nextAttempts,
        lastHash: '',
      });
      writeReport(reportPath, {
        status: 'ERROR',
        job,
        baseCommit,
        hash: preHash,
        attempts: nextAttempts,
        usage: null,
        findings: [],
        summary: diffRes.error,
      });
      process.stdout.write(`Inspect: ERROR (${diffRes.error})\n`);
      return 2;
    }

    const attemptNum = state.attempts + 1;
    writeInspectState(statePath, {
      job,
      baseCommit,
      attempts: attemptNum,
      lastHash: '',
    });

    const primaryModel = resolveInspectModel(process.env);
    const baseTimeoutS = resolveInspectTimeoutS(process.env);
    const fallbackCfg = resolveFallbackConfig(primaryModel, process.env);

    const primaryRes = await runStreamInspect(
      repoRoot,
      diffRes.diffText,
      nextTaskText,
      { model: primaryModel, timeoutS: baseTimeoutS },
    );
    const combinedUsage = {};
    addUsage(combinedUsage, primaryRes.usage);
    let modelLabel = primaryModel;
    let res = primaryRes;

    const primaryIsQuota =
      Boolean(primaryRes.error) &&
      QUOTA_ELIGIBLE_KINDS.has(primaryRes.errorKind) &&
      isQuotaError(
        [primaryRes.error, primaryRes.errorDetail].filter(Boolean).join('\n'),
      );

    if (primaryIsQuota && fallbackCfg) {
      const fbTimeoutS = Math.max(baseTimeoutS, fallbackCfg.minTimeoutS);
      modelLabel = `${fallbackCfg.model} (fallback from ${primaryModel}: quota)`;
      const fbRes = await runStreamInspect(
        repoRoot,
        diffRes.diffText,
        nextTaskText,
        { model: fallbackCfg.model, timeoutS: fbTimeoutS },
      );
      addUsage(combinedUsage, fbRes.usage);
      res = fbRes;
      if (res.error) {
        const usageOut =
          Object.keys(combinedUsage).length > 0 ? combinedUsage : null;
        const primaryDetail = primaryRes.errorDetail
          ? `${primaryRes.error} [${primaryRes.errorDetail.replace(/\s+/g, ' ').trim().slice(0, 160)}]`
          : primaryRes.error;
        const combinedError = `Primary (${primaryModel}): ${primaryDetail} | Fallback (${fallbackCfg.model}): ${res.error}`;
        writeReport(reportPath, {
          status: 'ERROR',
          job,
          baseCommit,
          hash: preHash,
          attempts: attemptNum,
          model: modelLabel,
          usage: usageOut,
          findings: [],
          summary: combinedError,
        });
        process.stdout.write(
          `Inspect: ERROR (${combinedError}) Model: ${modelLabel}\n`,
        );
        return 2;
      }
    }

    const totalUsage =
      Object.keys(combinedUsage).length > 0 ? combinedUsage : null;

    if (res.error) {
      writeReport(reportPath, {
        status: 'ERROR',
        job,
        baseCommit,
        hash: preHash,
        attempts: attemptNum,
        model: modelLabel,
        usage: totalUsage,
        findings: [],
        summary: res.error,
      });
      process.stdout.write(
        `Inspect: ERROR (${res.error}) Model: ${modelLabel}\n`,
      );
      return 2;
    }

    const postHash = computeWorktreeHash(repoRoot);
    if (!postHash || postHash !== preHash) {
      writeReport(reportPath, {
        status: 'ERROR',
        job,
        baseCommit,
        hash: postHash || 'unknown',
        attempts: attemptNum,
        model: modelLabel,
        usage: totalUsage,
        findings: [],
        summary: 'Worktree hash changed during inspection (mid-run mutation).',
      });
      process.stdout.write(
        `Inspect: ERROR (mid-run hash change) Model: ${modelLabel}\n`,
      );
      return 2;
    }

    const parsed = parseVerdictJson(res.turn2Text);
    if (!parsed) {
      writeReport(reportPath, {
        status: 'ERROR',
        job,
        baseCommit,
        hash: preHash,
        attempts: attemptNum,
        model: modelLabel,
        usage: totalUsage,
        findings: [],
        summary: 'Missing or invalid JSON verdict block from Turn 2.',
      });
      process.stdout.write(
        `Inspect: ERROR (malformed JSON verdict) Model: ${modelLabel}\n`,
      );
      return 2;
    }

    writeInspectState(statePath, {
      job,
      baseCommit,
      attempts: attemptNum,
      lastHash: preHash,
    });

    if (parsed.verdict === 'PASS') {
      writeReport(reportPath, {
        status: 'PASS',
        job,
        baseCommit,
        hash: preHash,
        attempts: attemptNum,
        model: modelLabel,
        usage: totalUsage,
        findings: parsed.findings,
        summary: 'Auto-inspection passed.',
      });
      process.stdout.write(
        `Inspect: PASS (${attemptNum}/${MAX_ATTEMPTS}) Model: ${modelLabel}\n`,
      );
      exitCode = 0;
      return exitCode;
    }

    if (attemptNum >= MAX_ATTEMPTS) {
      writeReport(reportPath, {
        status: 'CAP',
        job,
        baseCommit,
        hash: preHash,
        attempts: attemptNum,
        model: modelLabel,
        usage: totalUsage,
        findings: parsed.findings,
        summary:
          'Open FIX findings remain after Pass 2 cap — stop for human review.',
      });
      process.stdout.write(
        `Inspect: CAP (${attemptNum}/${MAX_ATTEMPTS}) Model: ${modelLabel}\n`,
      );
      exitCode = 3;
      return exitCode;
    }

    writeReport(reportPath, {
      status: 'FIX',
      job,
      baseCommit,
      hash: preHash,
      attempts: attemptNum,
      model: modelLabel,
      usage: totalUsage,
      findings: parsed.findings,
      summary: 'Fix ONLY the reported findings, re-verify, and re-run once.',
    });
    process.stdout.write(
      `Inspect: FIX (${attemptNum}/${MAX_ATTEMPTS}) Model: ${modelLabel}\n`,
    );
    exitCode = 1;
    return exitCode;
  } finally {
    releaseLock(lockPath);
  }
}

if (require.main === module) {
  main()
    .then((code) => {
      process.exit(Number.isInteger(code) ? code : 2);
    })
    .catch((err) => {
      process.stderr.write(`Inspect: ERROR (${err.message})\n`);
      process.exit(2);
    });
}

module.exports = {
  SEVERITY_RULE,
  parseVerdictJson,
  inspectStepUpdate,
  resolveFallbackConfig,
  isQuotaError,
};
