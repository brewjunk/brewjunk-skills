'use strict';

const path = require('node:path');
const {
  splitSegments,
  stripQuotedStrings,
  parseCommandTokens,
  parseGitInvocation,
  resolveGitCwd,
  hasShortFlag,
  stripHarmlessRedirects,
} = require('./tool-gate-shell');

const IS_WIN = process.platform === 'win32';
const normCase = (s) => (IS_WIN ? s.toLowerCase() : s);
const BUILDER_DENIED_SET = new Set(
  ['SPEC.md', '.agent/STATE.md'].map(normCase),
);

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

const ARCHITECT_GIT_ALWAYS = new Set([
  'status',
  'diff',
  'log',
  'show',
  'ls-files',
  'ls-tree',
  'ls-remote',
  'rev-parse',
  'rev-list',
  'merge-base',
  'blame',
  'grep',
  'shortlog',
  'describe',
  'cat-file',
  'check-ignore',
  'for-each-ref',
  'show-ref',
  'name-rev',
  'diff-tree',
  'diff-index',
  'version',
  'help',
]);

const ARCHITECT_GIT_BRANCH_FLAGS = new Set([
  '-a',
  '--all',
  '-r',
  '--remotes',
  '-v',
  '-vv',
  '--verbose',
  '-l',
  '--list',
  '-i',
  '--ignore-case',
  '--show-current',
  '--no-abbrev',
  '--abbrev',
  '--color',
  '--no-color',
  '--column',
  '--no-column',
  '--merged',
  '--no-merged',
  '--contains',
  '--no-contains',
  '--points-at',
  '--sort',
  '--format',
]);

const ARCHITECT_GIT_BRANCH_VALUE_FLAGS = new Set([
  '--abbrev',
  '--color',
  '--column',
  '--merged',
  '--no-merged',
  '--contains',
  '--no-contains',
  '--points-at',
  '--sort',
  '--format',
]);

const ARCHITECT_GIT_TAG_FLAGS = new Set([
  '-l',
  '--list',
  '-v',
  '--verify',
  '-n',
  '-i',
  '--ignore-case',
  '--omit-empty',
  '--color',
  '--no-color',
  '--column',
  '--no-column',
  '--merged',
  '--no-merged',
  '--contains',
  '--no-contains',
  '--points-at',
  '--sort',
  '--format',
]);

const ARCHITECT_GIT_TAG_VALUE_FLAGS = new Set([
  '--color',
  '--column',
  '--merged',
  '--no-merged',
  '--contains',
  '--no-contains',
  '--points-at',
  '--sort',
  '--format',
]);

const ARCHITECT_GIT_CONFIG_READ_ACTIONS = new Set([
  '--get',
  '--get-all',
  '--get-regexp',
  '--get-urlmatch',
  '--list',
  '-l',
]);

const ARCHITECT_GIT_CONFIG_SAFE_FLAGS = new Set([
  '--local',
  '--global',
  '--system',
  '--worktree',
  '--includes',
  '--no-includes',
  '--show-origin',
  '--show-scope',
  '--null',
  '-z',
  '--name-only',
  '--bool',
  '--int',
  '--bool-or-int',
  '--path',
  '--expiry-date',
  '--no-type',
  '--fixed-value',
]);

const ARCHITECT_GIT_CONFIG_VALUE_FLAGS = new Set([
  '--default',
  '--type',
  '-f',
  '--file',
  '--blob',
]);

const SHELL_WRAPPERS = new Set([
  'sh',
  'bash',
  'zsh',
  'dash',
  'fish',
  'ksh',
  'csh',
  'tcsh',
  'ash',
  'cmd',
  'powershell',
  'pwsh',
  'wsl',
  'mshta',
  'cscript',
  'wscript',
  'rundll32',
  'xargs',
  'start-process',
  'saps',
  'start',
  'start-job',
  'sajb',
  'invoke-expression',
  'iex',
  'invoke-command',
  'icm',
  'nohup',
  'time',
  'timeout',
  'eval',
  'exec',
  'su',
  'doas',
  'runas',
  'setsid',
  'script',
  'expect',
  'parallel',
  'watch',
]);

const ARCHITECT_FILE_MUTATORS = new Set([
  'rm',
  'rmdir',
  'unlink',
  'shred',
  'mv',
  'cp',
  'install',
  'ln',
  'touch',
  'truncate',
  'tee',
  'dd',
  'chmod',
  'chown',
  'chgrp',
  'chattr',
  'mktemp',
  'mkdir',
  'patch',
  'tar',
  'unzip',
  'zip',
  'gzip',
  'gunzip',
  'bzip2',
  'xz',
  '7z',
  'rsync',
  'scp',
  'sftp',
  'wget',
  'del',
  'erase',
  'rd',
  'ren',
  'rename',
  'move',
  'copy',
  'xcopy',
  'robocopy',
  'md',
  'ri',
  'mi',
  'cpi',
  'ni',
  'rni',
  'sc',
  'ac',
  'clc',
  'si',
  'sp',
  'rp',
  'cli',
  'clp',
  'set-content',
  'out-file',
  'add-content',
  'clear-content',
  'new-item',
  'remove-item',
  'move-item',
  'copy-item',
  'rename-item',
  'set-item',
  'clear-item',
  'set-itemproperty',
  'remove-itemproperty',
  'clear-itemproperty',
  'new-itemproperty',
  'set-acl',
  'export-csv',
  'export-clixml',
  'export-json',
  'expand-archive',
  'compress-archive',
  'unblock-file',
]);

const ARCHITECT_AGENT_CREATE_CMDS = new Set(['mkdir', 'new-item']);
const ARCHITECT_AGENT_DELETE_CMDS = new Set(['rm', 'remove-item']);

const ARCHITECT_NPX_ALLOWED = new Set([
  'jscpd',
  'biome',
  'knip',
  'eslint',
  'oxlint',
]);

const ARCHITECT_DENIED_INTERPRETERS = new Set([
  'python',
  'python2',
  'python3',
  'py',
  'perl',
  'ruby',
  'php',
  'lua',
  'deno',
  'bun',
  'tsx',
  'ts-node',
  'jscript',
]);

const ARCHITECT_GH_READONLY_ACTIONS = new Set([
  'view',
  'list',
  'ls',
  'status',
  'diff',
  'checks',
  'watch',
  'log',
]);

const DOTNET_IO_WRITE_RE =
  /\[(?:System\.)?IO\.\w+\]::(?:Write|Append|Create|Delete|Move|Copy|Replace|OpenWrite|Set)|\bNew-Object\s+["']?(?:System\.)?IO\.(?:StreamWriter|FileStream)\b/i;

const PS_ENV_OVERRIDE_RE = /\$env:(?:GIT_[A-Z0-9_]*|PAGER|EDITOR)\s*=/i;
const GIT_ENV_OVERRIDE_RE = /^(?:GIT_[A-Z0-9_]*|PAGER|EDITOR)=/i;

const SEARCH_CMDS = new Set(['select-string', 'sls', 'grep', 'rg', 'findstr']);

function isAllowedDashCFlag(flag) {
  return flag === '-C' || (flag.startsWith('-C') && !flag.startsWith('--'));
}

function isArchitectGitBranchReadOnly(rest) {
  let hasList = false;
  for (let i = 0; i < rest.length; i += 1) {
    const t = rest[i];
    if (t === '--') return hasList;
    if (t.startsWith('--')) {
      const eq = t.indexOf('=');
      const name = eq === -1 ? t : t.slice(0, eq);
      if (!ARCHITECT_GIT_BRANCH_FLAGS.has(name)) return false;
      if (name === '--list') hasList = true;
      if (
        eq === -1 &&
        ARCHITECT_GIT_BRANCH_VALUE_FLAGS.has(name) &&
        i + 1 < rest.length &&
        !rest[i + 1].startsWith('-')
      ) {
        i += 1;
      }
      continue;
    }
    if (t.startsWith('-') && t.length > 1) {
      for (let j = 1; j < t.length; j += 1) {
        const ch = t[j];
        if (!'arvli'.includes(ch)) return false;
        if (ch === 'l') hasList = true;
      }
      continue;
    }
    if (!hasList) return false;
  }
  return true;
}

function isArchitectGitTagReadOnly(rest) {
  let hasListOrVerify = false;
  for (let i = 0; i < rest.length; i += 1) {
    const t = rest[i];
    if (t === '--') return hasListOrVerify;
    if (t.startsWith('--')) {
      const eq = t.indexOf('=');
      const name = eq === -1 ? t : t.slice(0, eq);
      if (!ARCHITECT_GIT_TAG_FLAGS.has(name)) return false;
      if (name === '--list' || name === '--verify') hasListOrVerify = true;
      if (
        eq === -1 &&
        ARCHITECT_GIT_TAG_VALUE_FLAGS.has(name) &&
        i + 1 < rest.length &&
        !rest[i + 1].startsWith('-')
      ) {
        i += 1;
      }
      continue;
    }
    if (t.startsWith('-') && t.length > 1) {
      if (/^-n\d*$/.test(t)) {
        if (t === '-n' && i + 1 < rest.length && /^\d+$/.test(rest[i + 1])) {
          i += 1;
        }
        continue;
      }
      for (let j = 1; j < t.length; j += 1) {
        const ch = t[j];
        if (!'lvi'.includes(ch)) return false;
        if (ch === 'l' || ch === 'v') hasListOrVerify = true;
      }
      continue;
    }
    if (!hasListOrVerify) return false;
  }
  return true;
}

function isArchitectGitConfigReadOnly(rest) {
  if (rest.length === 0) return false;
  let action = '';
  const positionals = [];
  for (let i = 0; i < rest.length; i += 1) {
    const t = rest[i];
    if (i === 0 && (t === 'list' || t === 'get')) {
      action = t;
      continue;
    }
    if (t === '--') {
      for (let j = i + 1; j < rest.length; j += 1) positionals.push(rest[j]);
      break;
    }
    if (t.startsWith('-')) {
      const eq = t.indexOf('=');
      const name = eq === -1 ? t : t.slice(0, eq);
      if (ARCHITECT_GIT_CONFIG_READ_ACTIONS.has(name)) {
        action = name === '-l' || name === '--list' ? 'list' : 'get';
        continue;
      }
      if (ARCHITECT_GIT_CONFIG_SAFE_FLAGS.has(name)) {
        continue;
      }
      if (ARCHITECT_GIT_CONFIG_VALUE_FLAGS.has(name)) {
        if (eq === -1) i += 1;
        continue;
      }
      return false;
    }
    positionals.push(t);
  }
  if (action === 'list') return positionals.length === 0;
  if (action === 'get') {
    return positionals.length >= 1 && positionals.length <= 2;
  }
  return positionals.length === 1;
}

function checkArchitectGit(args, envVars = []) {
  if (envVars.some((e) => GIT_ENV_OVERRIDE_RE.test(e))) {
    return 'Architect run_command denied: Git/pager/editor environment override is forbidden.';
  }
  const gitInv = parseGitInvocation(args);
  if (!gitInv) return null;

  if (gitInv.subcmd === '') {
    const ok = gitInv.globalFlags.every(
      (f) => f === '--version' || f === '-v' || f === '--help' || f === '-h',
    );
    return ok
      ? null
      : 'Architect run_command denied: disallowed git global flag.';
  }

  for (const f of gitInv.globalFlags) {
    if (
      !isAllowedDashCFlag(f) &&
      f !== '--no-pager' &&
      f !== '--no-optional-locks'
    ) {
      return `Architect run_command denied: git global flag ${f} is forbidden.`;
    }
  }

  for (const a of gitInv.rest) {
    if (a === '--') break;
    if (
      a === '--output' ||
      a.startsWith('--output=') ||
      a === '--ext-diff' ||
      a === '--open-files-in-pager' ||
      a.startsWith('--open-files-in-pager=')
    ) {
      return `Architect run_command denied: git flag ${a} is forbidden.`;
    }
  }
  if (hasShortFlag(gitInv.rest, 'O', 'efm')) {
    return 'Architect run_command denied: git flag -O is forbidden.';
  }

  const { subcmd, rest } = gitInv;
  if (ARCHITECT_GIT_ALWAYS.has(subcmd)) return null;
  if (subcmd === 'branch') {
    return isArchitectGitBranchReadOnly(rest)
      ? null
      : 'Architect run_command denied: only read-only git branch listing is allowed.';
  }
  if (subcmd === 'tag') {
    return isArchitectGitTagReadOnly(rest)
      ? null
      : 'Architect run_command denied: only read-only git tag listing is allowed.';
  }
  if (subcmd === 'stash') {
    return rest[0] === 'list' || rest[0] === 'show'
      ? null
      : 'Architect run_command denied: only git stash list/show is allowed.';
  }
  if (subcmd === 'worktree') {
    return rest[0] === 'list'
      ? null
      : 'Architect run_command denied: only git worktree list is allowed.';
  }
  if (subcmd === 'reflog') {
    return rest.length === 0 || rest[0] === 'show'
      ? null
      : 'Architect run_command denied: only git reflog show is allowed.';
  }
  if (subcmd === 'remote') {
    const ok =
      rest.length === 0 ||
      rest.every((a) => a === '-v' || a === '--verbose') ||
      rest[0] === 'show' ||
      rest[0] === 'get-url';
    return ok
      ? null
      : 'Architect run_command denied: only read-only git remote queries are allowed.';
  }
  if (subcmd === 'config') {
    return isArchitectGitConfigReadOnly(rest)
      ? null
      : 'Architect run_command denied: only read-only git config queries are allowed.';
  }
  return `Architect run_command denied: git ${subcmd} is not on the read-only allow-list.`;
}

function isStrictAgentTarget(workDir, cmd, args) {
  const isCreate = ARCHITECT_AGENT_CREATE_CMDS.has(cmd);
  const pathFlags = new Set(['-path', '-literalpath']);
  const nonPathValueFlags = new Set([
    '-itemtype',
    '-type',
    '-value',
    '-erroraction',
    '-ea',
    '-warningaction',
    '-include',
    '-exclude',
    '-filter',
    '-credential',
  ]);
  const targets = [];
  let pendingName = '';
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    const low = t.toLowerCase();
    if (pathFlags.has(low)) {
      if (i + 1 >= args.length) return false;
      targets.push(args[i + 1]);
      i += 1;
      continue;
    }
    if (low === '-name') {
      if (i + 1 >= args.length) return false;
      pendingName = args[i + 1];
      if (/[/\\]/.test(pendingName) || pendingName.includes('..')) return false;
      i += 1;
      continue;
    }
    if (nonPathValueFlags.has(low)) {
      i += 1;
      continue;
    }
    if (t.startsWith('-')) continue;
    targets.push(t);
  }
  const effectiveTargets = pendingName
    ? targets.length > 0
      ? targets.map((t) => path.join(t, pendingName))
      : [pendingName]
    : targets;
  if (effectiveTargets.length === 0) return false;
  for (const rawTarget of effectiveTargets) {
    if (/[*?]/.test(rawTarget) && rawTarget.includes('..')) return false;
    const resolved = resolveTarget(workDir, rawTarget);
    const rel = relInside(workDir, resolved);
    if (rel === null) return false;
    const cmp = normCase(rel);
    const ok = isCreate
      ? cmp === '.agent' || cmp.startsWith('.agent/')
      : cmp.startsWith('.agent/');
    if (!ok) return false;
  }
  return true;
}

function hasArchitectWriteFlag(cmd, args) {
  const isSearch = SEARCH_CMDS.has(cmd);
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    if (t === '--') break;
    const low = t.toLowerCase();
    if (
      isSearch &&
      (low === '-pattern' || low === '-e' || low === '--regexp')
    ) {
      i += 1;
      continue;
    }
    if (
      low === '--write' ||
      low.startsWith('--write=') ||
      low === '--fix' ||
      low.startsWith('--fix=') ||
      low === '--apply' ||
      low === '--apply-unsafe' ||
      low.startsWith('--apply=') ||
      low === '--unsafe' ||
      low === '--unsafe-fixes' ||
      low === '-outfile' ||
      low.startsWith('-outfile:') ||
      low === '--outfile' ||
      low === '--out-file' ||
      low === '-delete' ||
      low === '-exec' ||
      low === '-execdir' ||
      low === '-ok' ||
      low === '-okdir' ||
      low === '--in-place' ||
      low.startsWith('--in-place=')
    ) {
      return t;
    }
  }
  return null;
}

function checkArchitectNode(args) {
  if (args.length === 0) {
    return 'Architect run_command denied: interactive node is forbidden.';
  }
  for (const a of args) {
    if (
      a === '-e' ||
      a === '--eval' ||
      a.startsWith('--eval=') ||
      a === '-p' ||
      a === '--print' ||
      a.startsWith('--print=') ||
      a === '-r' ||
      a === '--require' ||
      a.startsWith('--require=') ||
      a === '--import' ||
      a.startsWith('--import=') ||
      a === '--loader' ||
      a.startsWith('--loader=')
    ) {
      return `Architect run_command denied: node ${a} is forbidden.`;
    }
  }
  if (args.length === 1 && (args[0] === '--version' || args[0] === '-v')) {
    return null;
  }
  if (args[0] === '--check' || args[0] === '-c') {
    return args.length >= 2
      ? null
      : 'Architect run_command denied: node --check requires a target file.';
  }
  const firstScript = args.find((a) => !a.startsWith('-'));
  if (firstScript) {
    const base = path.posix
      .basename(firstScript.replace(/\\/g, '/'))
      .toLowerCase();
    if (base === 'worktree-hash.js') return null;
  }
  return 'Architect run_command denied: node is only allowed for worktree-hash.js, --check, or --version.';
}

function normalizeNpxPkg(rawPkg) {
  let pkg = rawPkg.trim().toLowerCase();
  if (pkg.startsWith('@')) {
    const slash = pkg.indexOf('/');
    if (slash !== -1) pkg = pkg.slice(slash + 1);
  }
  const at = pkg.indexOf('@');
  if (at !== -1) pkg = pkg.slice(0, at);
  return pkg;
}

function checkArchitectNpx(args) {
  const safeNpxFlags = new Set([
    '-y',
    '--yes',
    '--no',
    '--no-install',
    '-q',
    '--quiet',
  ]);
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    if (!safeNpxFlags.has(args[i])) {
      return `Architect run_command denied: npx flag ${args[i]} is forbidden.`;
    }
    i += 1;
  }
  if (i >= args.length) {
    return 'Architect run_command denied: npx target is required.';
  }
  const pkg = normalizeNpxPkg(args[i]);
  if (!ARCHITECT_NPX_ALLOWED.has(pkg)) {
    return `Architect run_command denied: npx ${args[i]} is not on the analyzer allow-list.`;
  }
  return null;
}

function checkArchitectNpm(args) {
  if (args.length === 0) {
    return 'Architect run_command denied: npm subcommand required.';
  }
  const sub = args[0].toLowerCase();
  if (args.length === 1 && (sub === '--version' || sub === '-v')) return null;
  if (sub === 'audit') {
    const hasMutator = args
      .slice(1)
      .some(
        (a) => a === 'fix' || a === '--fix' || a === '-f' || a === '--force',
      );
    return hasMutator
      ? 'Architect run_command denied: npm audit fix is forbidden.'
      : null;
  }
  if (sub === 'install' || sub === 'i') {
    const isGlobal = args.slice(1).some((a) => a === '-g' || a === '--global');
    return isGlobal
      ? null
      : 'Architect run_command denied: npm install is only allowed with -g/--global.';
  }
  return `Architect run_command denied: npm ${sub} is forbidden.`;
}

function checkArchitectGh(args) {
  if (args.length === 0) return null;
  const first = args[0].toLowerCase();
  if (
    first === '--version' ||
    first === '-v' ||
    first === 'version' ||
    first === 'help' ||
    first === 'status' ||
    first === 'search'
  ) {
    return null;
  }
  const second = (args[1] || '').toLowerCase();
  if (ARCHITECT_GH_READONLY_ACTIONS.has(second)) return null;
  return `Architect run_command denied: gh ${args.slice(0, 2).join(' ')} is forbidden.`;
}

function checkArchitectCurl(args) {
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    if (
      t === '-o' ||
      t === '-O' ||
      t === '--output' ||
      t.startsWith('--output=') ||
      t === '--remote-name' ||
      t === '--remote-name-all' ||
      t === '-T' ||
      t === '--upload-file' ||
      t === '-d' ||
      t === '--data' ||
      t.startsWith('--data-') ||
      t === '-F' ||
      t === '--form'
    ) {
      return `Architect run_command denied: curl flag ${t} is forbidden.`;
    }
    if (t === '-X' || t === '--request') {
      const method = (args[i + 1] || '').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        return `Architect run_command denied: curl -X ${method} is forbidden.`;
      }
      i += 1;
    }
  }
  if (hasShortFlag(args, 'o') || hasShortFlag(args, 'O')) {
    return 'Architect run_command denied: curl file output flag is forbidden.';
  }
  return null;
}

function checkArchitectCommand(workDir, cmdLine) {
  const unquoted = stripQuotedStrings(cmdLine);
  if (/>>?/.test(stripHarmlessRedirects(unquoted))) {
    return 'Architect run_command denied: file redirection is forbidden.';
  }
  if (DOTNET_IO_WRITE_RE.test(unquoted)) {
    return 'Architect run_command denied: .NET IO write is forbidden.';
  }
  if (PS_ENV_OVERRIDE_RE.test(unquoted)) {
    return 'Architect run_command denied: Git/pager/editor environment override is forbidden.';
  }

  for (const seg of splitSegments(cmdLine)) {
    const parsed = parseCommandTokens(seg);
    if (!parsed) continue;
    const { cmd, args, envVars } = parsed;

    if (cmd === 'git') {
      const gitErr = checkArchitectGit(args, envVars);
      if (gitErr) return gitErr;
      continue;
    }
    if (
      (cmd === 'export' || cmd === 'set') &&
      args.some((a) => GIT_ENV_OVERRIDE_RE.test(a))
    ) {
      return 'Architect run_command denied: Git/pager/editor environment override is forbidden.';
    }
    if (SHELL_WRAPPERS.has(cmd)) {
      return `Architect run_command denied: shell wrapper ${cmd} is forbidden.`;
    }
    if (
      ARCHITECT_AGENT_CREATE_CMDS.has(cmd) ||
      ARCHITECT_AGENT_DELETE_CMDS.has(cmd)
    ) {
      if (!isStrictAgentTarget(workDir, cmd, args)) {
        return `Architect run_command denied: ${cmd} is only allowed inside .agent/.`;
      }
      continue;
    }
    if (ARCHITECT_FILE_MUTATORS.has(cmd)) {
      return `Architect run_command denied: file mutator ${cmd} is forbidden.`;
    }

    const badWriteFlag = hasArchitectWriteFlag(cmd, args);
    if (badWriteFlag) {
      return `Architect run_command denied: write flag ${badWriteFlag} is forbidden.`;
    }

    if (cmd === 'sed' && hasShortFlag(args, 'i', 'ef')) {
      return 'Architect run_command denied: sed -i is forbidden.';
    }
    if (cmd === 'curl') {
      const curlErr = checkArchitectCurl(args);
      if (curlErr) return curlErr;
      continue;
    }
    if (cmd === 'gh') {
      const ghErr = checkArchitectGh(args);
      if (ghErr) return ghErr;
      continue;
    }
    if (cmd === 'node') {
      const nodeErr = checkArchitectNode(args);
      if (nodeErr) return nodeErr;
      continue;
    }
    if (cmd === 'npx') {
      const npxErr = checkArchitectNpx(args);
      if (npxErr) return npxErr;
      continue;
    }
    if (cmd === 'npm') {
      const npmErr = checkArchitectNpm(args);
      if (npmErr) return npmErr;
      continue;
    }
    if (ARCHITECT_DENIED_INTERPRETERS.has(cmd)) {
      const isVersionOnly =
        args.length === 1 &&
        (args[0] === '--version' || args[0] === '-V' || args[0] === '-v');
      if (!isVersionOnly) {
        return `Architect run_command denied: interpreter ${cmd} is forbidden.`;
      }
    }
  }
  return null;
}

const BUILDER_COMMIT_BOOL_LONG = new Set([
  '--amend',
  '--no-edit',
  '--allow-empty',
  '--quiet',
  '--verbose',
  '--signoff',
  '--gpg-sign',
]);

const BUILDER_COMMIT_VALUE_LONG = new Set([
  '--author',
  '--date',
  '--trailer',
  '--message',
  '--file',
]);

const BUILDER_PUSH_VALUE_FLAGS = new Set([
  '-o',
  '--push-option',
  '--repo',
  '--receive-pack',
  '--exec',
]);

const BUILDER_DEST_ONLY_CMDS = new Set(['cp', 'copy', 'copy-item', 'cpi']);

const BUILDER_WRITE_CMDS = new Set([
  'set-content',
  'sc',
  'out-file',
  'add-content',
  'ac',
  'clear-content',
  'clc',
  'remove-item',
  'ri',
  'rm',
  'del',
  'erase',
  'mv',
  'move',
  'move-item',
  'mi',
  'rename-item',
  'rni',
  'ren',
  'rename',
  'tee',
  'truncate',
  'touch',
]);

function isBuilderProtectedTarget(workDir, rawToken) {
  if (!rawToken) return false;
  let cleaned = rawToken.trim();
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1);
  }
  if (!cleaned || cleaned.startsWith('-')) return false;
  const rel = relInside(workDir, resolveTarget(workDir, cleaned));
  return rel !== null && BUILDER_DENIED_SET.has(normCase(rel));
}

function extractRedirectTargets(cmdLine) {
  const targets = [];
  for (let i = 0; i < cmdLine.length; i += 1) {
    const ch = cmdLine[i];
    if (ch === '"' || ch === "'") {
      const q = ch;
      i += 1;
      while (i < cmdLine.length) {
        if (q === '"' && cmdLine[i] === '\\' && i + 1 < cmdLine.length) {
          i += 2;
          continue;
        }
        if (cmdLine[i] === q) break;
        i += 1;
      }
      continue;
    }
    if (ch !== '>') continue;
    const prev = i > 0 ? cmdLine[i - 1] : '';
    if (prev === '-' || prev === '=') continue;
    let j = i + 1;
    if (cmdLine[j] === '>') j += 1;
    if (cmdLine[j] === '&' && /[0-9]/.test(cmdLine[j + 1] || '')) {
      i = j + 1;
      continue;
    }
    while (j < cmdLine.length && /\s/.test(cmdLine[j])) j += 1;
    if (j >= cmdLine.length) break;
    let tok = '';
    if (cmdLine[j] === '"' || cmdLine[j] === "'") {
      const q = cmdLine[j];
      j += 1;
      while (j < cmdLine.length && cmdLine[j] !== q) {
        if (q === '"' && cmdLine[j] === '\\' && j + 1 < cmdLine.length) {
          tok += cmdLine[j + 1];
          j += 2;
          continue;
        }
        tok += cmdLine[j];
        j += 1;
      }
      i = j;
    } else {
      while (j < cmdLine.length && !/[\s;|&(){}<>\r\n]/.test(cmdLine[j])) {
        tok += cmdLine[j];
        j += 1;
      }
      i = j - 1;
    }
    if (tok) targets.push(tok);
  }
  return targets;
}

function checkBuilderProtectedShellWrite(workDir, cmd, args) {
  if (BUILDER_DEST_ONLY_CMDS.has(cmd)) {
    let dest = '';
    const positionals = [];
    for (let i = 0; i < args.length; i += 1) {
      const low = args[i].toLowerCase();
      if (low === '-destination' && i + 1 < args.length) {
        dest = args[i + 1];
        i += 1;
        continue;
      }
      if (args[i].startsWith('-')) continue;
      positionals.push(args[i]);
    }
    const target = dest || positionals[positionals.length - 1] || '';
    if (isBuilderProtectedTarget(workDir, target)) {
      return `Builder run_command denied: ${cmd} targeting protected file (${target}) is forbidden.`;
    }
    return null;
  }

  if (BUILDER_WRITE_CMDS.has(cmd)) {
    const pathFlags = new Set([
      '-path',
      '-literalpath',
      '-filepath',
      '-destination',
      '-newname',
    ]);
    const skipValueFlags = new Set([
      '-value',
      '-encoding',
      '-erroraction',
      '-ea',
      '-warningaction',
      '-width',
      '-filter',
    ]);
    for (let i = 0; i < args.length; i += 1) {
      const t = args[i];
      const low = t.toLowerCase();
      if (pathFlags.has(low)) {
        const val = args[i + 1] || '';
        if (isBuilderProtectedTarget(workDir, val)) {
          return `Builder run_command denied: ${cmd} targeting protected file (${val}) is forbidden.`;
        }
        i += 1;
        continue;
      }
      if (skipValueFlags.has(low)) {
        i += 1;
        continue;
      }
      if (t.startsWith('-')) continue;
      if (isBuilderProtectedTarget(workDir, t)) {
        return `Builder run_command denied: ${cmd} targeting protected file (${t}) is forbidden.`;
      }
    }
    return null;
  }

  if (
    cmd === 'sed' &&
    (hasShortFlag(args, 'i', 'ef') ||
      args.some((a) => a === '--in-place' || a.startsWith('--in-place=')))
  ) {
    for (const a of args) {
      if (!a.startsWith('-') && isBuilderProtectedTarget(workDir, a)) {
        return `Builder run_command denied: sed -i targeting protected file (${a}) is forbidden.`;
      }
    }
  }
  return null;
}

function stripHarmlessRedirectTokens(args) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    if (/^[0-9*]?>&[0-9]+$/.test(t)) continue;
    if (/^[0-9*]?>>?(?:\$null|\/dev\/null|NUL)$/i.test(t)) continue;
    if (
      /^[0-9*]?>>?$/.test(t) &&
      i + 1 < args.length &&
      /^(?:\$null|\/dev\/null|NUL)$/i.test(args[i + 1])
    ) {
      i += 1;
      continue;
    }
    out.push(t);
  }
  return out;
}

function validateBuilderGitCommitArgs(rest) {
  const clean = stripHarmlessRedirectTokens(rest);
  for (let i = 0; i < clean.length; i += 1) {
    const t = clean[i];
    if (t === '--') {
      return 'Builder run_command denied: git commit pathspecs (--) are forbidden.';
    }
    if (t.startsWith('--')) {
      const eq = t.indexOf('=');
      const name = eq === -1 ? t : t.slice(0, eq);
      if (BUILDER_COMMIT_VALUE_LONG.has(name)) {
        if (eq === -1) {
          if (i + 1 >= clean.length) {
            return `Builder run_command denied: git commit ${name} requires a value.`;
          }
          i += 1;
        }
        continue;
      }
      if (
        BUILDER_COMMIT_BOOL_LONG.has(name) &&
        (eq === -1 || name === '--gpg-sign')
      ) {
        continue;
      }
      return `Builder run_command denied: git commit flag ${t} is not on the allow-list.`;
    }
    if (t.startsWith('-') && t.length > 1) {
      for (let j = 1; j < t.length; j += 1) {
        const ch = t[j];
        if (ch === 'm' || ch === 'F') {
          if (j === t.length - 1) {
            if (i + 1 >= clean.length) {
              return `Builder run_command denied: git commit -${ch} requires a value.`;
            }
            i += 1;
          }
          break;
        }
        if (ch === 'q' || ch === 'v' || ch === 's' || ch === 'S') {
          continue;
        }
        return `Builder run_command denied: git commit flag -${ch} is not on the allow-list.`;
      }
      continue;
    }
    return `Builder run_command denied: positional path argument (${t}) in git commit is forbidden.`;
  }
  return null;
}

function validateBuilderGitPushArgs(rest) {
  const clean = stripHarmlessRedirectTokens(rest);
  if (hasShortFlag(clean, 'f', 'o')) {
    return 'Builder run_command denied: force git push (-f) is forbidden.';
  }
  if (hasShortFlag(clean, 'd', 'o')) {
    return 'Builder run_command denied: deleting git push (-d) is forbidden.';
  }
  for (let i = 0; i < clean.length; i += 1) {
    const t = clean[i];
    if (
      t === '--force' ||
      t === '--force-with-lease' ||
      t.startsWith('--force-with-lease=') ||
      t === '--force-if-includes' ||
      t === '--mirror' ||
      t === '--delete' ||
      t === '--prune'
    ) {
      return `Builder run_command denied: git push flag ${t} is forbidden.`;
    }
    if (t === '--') {
      for (let j = i + 1; j < clean.length; j += 1) {
        if (clean[j].startsWith('+') || clean[j].startsWith(':')) {
          return `Builder run_command denied: git push refspec ${clean[j]} is forbidden.`;
        }
      }
      break;
    }
    if (t.startsWith('-')) {
      const eq = t.indexOf('=');
      const name = eq === -1 ? t : t.slice(0, eq);
      if (eq === -1 && BUILDER_PUSH_VALUE_FLAGS.has(name)) {
        i += 1;
      }
      continue;
    }
    if (t.startsWith('+') || t.startsWith(':')) {
      return `Builder run_command denied: git push refspec ${t} is forbidden.`;
    }
  }
  return null;
}

function checkBuilderCommand(workDir, cmdLine, scanStagedSecrets) {
  for (const target of extractRedirectTargets(cmdLine)) {
    if (isBuilderProtectedTarget(workDir, target)) {
      return `Builder run_command denied: shell redirection targeting protected file (${target}) is forbidden.`;
    }
  }

  let sawNonReadOnlyGit = false;
  const commitDirs = new Set();
  for (const seg of splitSegments(cmdLine)) {
    const parsed = parseCommandTokens(seg);
    if (!parsed) {
      sawNonReadOnlyGit = true;
      continue;
    }
    const { cmd, args, envVars } = parsed;

    if (
      SHELL_WRAPPERS.has(cmd) &&
      /\bgit\b[\s\S]*?\b(?:commit|push)\b/i.test(args.join(' '))
    ) {
      return `Builder run_command denied: git commit/push inside shell wrapper ${cmd} is forbidden.`;
    }

    const writeErr = checkBuilderProtectedShellWrite(workDir, cmd, args);
    if (writeErr) return writeErr;

    if (cmd !== 'git') {
      sawNonReadOnlyGit = true;
      continue;
    }

    const gitInv = parseGitInvocation(args);
    if (!gitInv) {
      sawNonReadOnlyGit = true;
      continue;
    }

    if (gitInv.subcmd === 'push') {
      if (envVars.some((e) => /^GIT_/i.test(e))) {
        return 'Builder run_command denied: GIT_* environment override on git push is forbidden.';
      }
      if (!gitInv.globalFlags.every(isAllowedDashCFlag)) {
        return 'Builder run_command denied: git global flags other than -C are forbidden on git push.';
      }
      const pushErr = validateBuilderGitPushArgs(gitInv.rest);
      if (pushErr) return pushErr;
      sawNonReadOnlyGit = true;
      continue;
    }

    if (gitInv.subcmd === 'commit') {
      if (sawNonReadOnlyGit) {
        return 'Builder run_command denied: only read-only Git commands may precede git commit in one command.';
      }
      if (envVars.some((e) => /^GIT_/i.test(e))) {
        return 'Builder run_command denied: GIT_* environment override on git commit is forbidden.';
      }
      if (!gitInv.globalFlags.every(isAllowedDashCFlag)) {
        return 'Builder run_command denied: git global flags other than -C are forbidden on git commit.';
      }
      const commitErr = validateBuilderGitCommitArgs(gitInv.rest);
      if (commitErr) return commitErr;
      commitDirs.add(resolveGitCwd(workDir, gitInv.gitDirs));
      sawNonReadOnlyGit = true;
      continue;
    }

    if (checkArchitectGit(args, envVars) !== null) {
      sawNonReadOnlyGit = true;
    }
  }

  for (const commitDir of commitDirs) {
    const secretHit = scanStagedSecrets(commitDir);
    if (secretHit) return secretHit;
  }
  return null;
}

module.exports = {
  normCase,
  BUILDER_DENIED_SET,
  resolveTarget,
  relInside,
  checkArchitectGit,
  checkArchitectCommand,
  checkBuilderCommand,
};
