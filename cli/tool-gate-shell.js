'use strict';

const path = require('node:path');

const GIT_GLOBAL_VALUE_FLAGS = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--exec-path',
  '--super-prefix',
  '--config-env',
  '--list-cmds',
]);

function scanQuoted(str, start, onChar, onClose) {
  const quote = str[start];
  for (let i = start + 1; i < str.length; i += 1) {
    const ch = str[i];
    const next = str[i + 1] || '';
    if (quote === '"' && ch === '\\' && (next === '"' || next === '\\')) {
      onChar(next, true);
      i += 1;
      continue;
    }
    if (ch === quote) {
      if (onClose) onClose(quote);
      return i;
    }
    onChar(ch, false);
  }
  return str.length - 1;
}

function splitSegments(cmdLine) {
  const segments = [];
  let cur = '';
  for (let i = 0; i < cmdLine.length; i += 1) {
    const ch = cmdLine[i];
    const next = cmdLine[i + 1] || '';
    if (ch === '"' || ch === "'") {
      cur += ch;
      i = scanQuoted(
        cmdLine,
        i,
        (c, esc) => {
          cur += esc ? `\\${c}` : c;
        },
        (q) => {
          cur += q;
        },
      );
      continue;
    }
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
      if (cur.trim()) segments.push(cur.trim());
      cur = '';
      i += 1;
      continue;
    }
    const prev = i > 0 ? cmdLine[i - 1] : '';
    if (ch === '&' && prev !== '>' && prev !== '<' && next !== '>') {
      if (cur.trim()) segments.push(cur.trim());
      cur = '';
      continue;
    }
    if (
      ch === ';' ||
      ch === '|' ||
      ch === '(' ||
      ch === ')' ||
      ch === '{' ||
      ch === '}' ||
      ch === '\n' ||
      ch === '\r'
    ) {
      if (cur.trim()) segments.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) segments.push(cur.trim());
  return segments;
}

function tokenizeSegment(seg) {
  const tokens = [];
  let cur = '';
  let inTok = false;
  for (let i = 0; i < seg.length; i += 1) {
    const ch = seg[i];
    if (ch === '"' || ch === "'") {
      inTok = true;
      i = scanQuoted(seg, i, (c) => {
        cur += c;
      });
      continue;
    }
    if (/\s/.test(ch)) {
      if (inTok) {
        tokens.push(cur);
        cur = '';
        inTok = false;
      }
      continue;
    }
    cur += ch;
    inTok = true;
  }
  if (inTok) tokens.push(cur);
  return tokens;
}

function stripQuotedStrings(cmdLine) {
  let out = '';
  for (let i = 0; i < cmdLine.length; i += 1) {
    const ch = cmdLine[i];
    if (ch === '"' || ch === "'") {
      out += `${ch} `;
      i = scanQuoted(
        cmdLine,
        i,
        () => {},
        (q) => {
          out += q;
        },
      );
      continue;
    }
    out += ch;
  }
  return out;
}

function cmdBaseName(rawCmd) {
  const base = rawCmd.replace(/\\/g, '/').split('/').pop() || '';
  return base.toLowerCase().replace(/\.exe$/, '');
}

function parseCommandTokens(seg) {
  const tokens = tokenizeSegment(seg);
  const envVars = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === '&' || t === 'sudo' || t === 'command' || t === 'env') {
      i += 1;
      continue;
    }
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
      envVars.push(t);
      i += 1;
      continue;
    }
    break;
  }
  if (i >= tokens.length) return null;
  return { cmd: cmdBaseName(tokens[i]), args: tokens.slice(i + 1), envVars };
}

function parseGitInvocation(args) {
  if (args.length === 0) return null;
  const gitDirs = [];
  const globalFlags = [];
  let i = 0;
  while (i < args.length) {
    const t = args[i];
    if (t === '--') {
      globalFlags.push(t);
      i += 1;
      break;
    }
    if (!t.startsWith('-') || t === '-') break;
    if (t === '-C') {
      globalFlags.push('-C');
      if (args[i + 1] !== undefined) gitDirs.push(args[i + 1]);
      i += 2;
      continue;
    }
    if (t.startsWith('-C=')) {
      globalFlags.push(t);
      gitDirs.push(t.slice(3));
      i += 1;
      continue;
    }
    if (t.startsWith('-C') && t.length > 2) {
      globalFlags.push(t);
      gitDirs.push(t.slice(2));
      i += 1;
      continue;
    }
    if (t.includes('=')) {
      globalFlags.push(t);
      i += 1;
      continue;
    }
    if (GIT_GLOBAL_VALUE_FLAGS.has(t)) {
      globalFlags.push(t);
      i += 2;
      continue;
    }
    globalFlags.push(t);
    i += 1;
  }
  if (i >= args.length) {
    return { subcmd: '', rest: [], gitDirs, globalFlags };
  }
  return {
    subcmd: args[i].toLowerCase(),
    rest: args.slice(i + 1),
    gitDirs,
    globalFlags,
  };
}

function resolveGitCwd(workDir, gitDirs) {
  let dir = workDir;
  for (const d of gitDirs) {
    dir = path.resolve(dir, d.replace(/\\/g, path.sep));
  }
  return dir;
}

function hasShortFlag(args, flagChar, valueFlags = '') {
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    if (t === '--') break;
    if (!t.startsWith('-') || t.startsWith('--') || t.length < 2) continue;
    for (let j = 1; j < t.length; j += 1) {
      const ch = t[j];
      if (ch === flagChar) return true;
      if (valueFlags.includes(ch)) {
        if (j === t.length - 1) i += 1;
        break;
      }
    }
  }
  return false;
}

function stripHarmlessRedirects(cmdLine) {
  return cmdLine
    .replace(/[0-9*]?>>?\s*(?:\$null|\/dev\/null|NUL)\b/gi, ' ')
    .replace(/[0-9*]?>&[0-9]+/g, ' ')
    .replace(/->|=>/g, ' ');
}

module.exports = {
  GIT_GLOBAL_VALUE_FLAGS,
  splitSegments,
  tokenizeSegment,
  stripQuotedStrings,
  parseCommandTokens,
  parseGitInvocation,
  resolveGitCwd,
  hasShortFlag,
  stripHarmlessRedirects,
};
