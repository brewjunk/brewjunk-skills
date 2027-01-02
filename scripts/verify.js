#!/usr/bin/env node
'use strict';

const assert = require('node:assert');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const BUILTINS = new Set([
  'node:assert',
  'node:child_process',
  'node:crypto',
  'node:fs',
  'node:os',
  'node:path',
]);

let passed = 0;
let skipped = 0;
let failed = 0;

function runCheck(name, fn) {
  try {
    const res = fn();
    if (res === 'SKIP') {
      skipped += 1;
      console.log(`  [SKIP] ${name}`);
    } else {
      passed += 1;
      console.log(`  [PASS] ${name}`);
    }
  } catch (err) {
    failed += 1;
    console.log(`  [FAIL] ${name}: ${err.message}`);
  }
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const data = {};
  let currentListKey = null;
  for (const line of m[1].split(/\r?\n/)) {
    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentListKey) {
      data[currentListKey].push(listMatch[1].trim());
      continue;
    }
    const idx = line.indexOf(':');
    if (idx === -1) {
      currentListKey = null;
      continue;
    }
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (val === '') {
      data[key] = [];
      currentListKey = key;
    } else {
      data[key] = val;
      currentListKey = null;
    }
  }
  return data;
}

function hasCommand(cmd, args = ['--version']) {
  const r = cp.spawnSync(cmd, args, { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

function cleanChildEnv(overrides = {}) {
  const env = { ...process.env };
  delete env.BREWJUNK_ROLE;
  delete env.BREWJUNK_TAB_ID;
  delete env.BREWJUNK_INIT_MODE;
  delete env.BREWJUNK_MODEL;
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  return env;
}

function runNode(scriptPath, input, envOverrides) {
  return cp.spawnSync(process.execPath, [scriptPath], {
    input,
    encoding: 'utf8',
    env: cleanChildEnv(envOverrides),
  });
}

function checkSkillsAndAgents() {
  console.log('\nGroup 1: Skills & Agents');
  const skillsDir = path.join(ROOT, 'skills');
  const skillNames = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  runCheck('Exactly 11 skills present (security/tdd removed)', () => {
    assert.strictEqual(
      skillNames.length,
      11,
      `Expected 11 skills, got ${skillNames.length}`,
    );
    assert.ok(
      !skillNames.includes('security'),
      'Legacy skill "security" must be removed',
    );
    assert.ok(
      !skillNames.includes('tdd'),
      'Legacy skill "tdd" must be removed',
    );
  });

  const architectStubs = [
    'audit',
    'create-jobs',
    'init-project',
    'inspect',
    'send-job',
    'spec',
    'spike',
    'state',
  ];

  for (const name of skillNames) {
    runCheck(
      `Skill /${name} frontmatter, arg guard & single 50-char banner`,
      () => {
        const text = fs.readFileSync(
          path.join(skillsDir, name, 'SKILL.md'),
          'utf8',
        );
        const fm = parseFrontmatter(text);
        assert.ok(fm, 'Missing YAML frontmatter');
        assert.strictEqual(
          fm.name,
          name,
          `Frontmatter name "${fm.name}" !== "${name}"`,
        );
        assert.ok(
          fm.description && fm.description.length > 0,
          'Empty description',
        );
        assert.strictEqual(
          fm['disable-model-invocation'],
          'true',
          'Missing disable-model-invocation: true',
        );
        if (name !== 'inspect') {
          assert.ok(fm['argument-hint'], 'Missing argument-hint');
        }
        assert.ok(text.includes('Args:'), 'Missing compact Args: guard');
        assert.ok(text.includes('[ERROR]'), 'Missing [ERROR] gate output');
        assert.ok(text.includes('Usage:'), 'Missing Usage: line');
        const eq50 = '='.repeat(50);
        const bannerRe = new RegExp(
          `${eq50}\\r?\\n  >> BREWJUNK SKILLS  \\|  /${name}\\r?\\n(  -- .+\\S-+)\\r?\\n${eq50}`,
          'g',
        );
        const matches = [...text.matchAll(bannerRe)];
        assert.strictEqual(
          matches.length,
          1,
          `Expected exactly 1 canonical 50-char ASCII banner, found ${matches.length}`,
        );
        assert.strictEqual(
          matches[0][1].length,
          50,
          `Subtitle line is ${matches[0][1].length} chars, expected 50`,
        );
        if (architectStubs.includes(name)) {
          const refPath = `~/.gemini/antigravity-cli/brewjunk/refs/${name}.md`;
          assert.ok(
            text.includes(refPath),
            `Architect stub /${name} must reference ${refPath}`,
          );
          const localRef = path.join(ROOT, 'cli', 'refs', `${name}.md`);
          assert.ok(fs.existsSync(localRef), `Missing ref file: ${localRef}`);
        }
      },
    );
  }

  runCheck('cli/refs/tdd.md exists for /build auto-load', () => {
    const tddRef = path.join(ROOT, 'cli', 'refs', 'tdd.md');
    assert.ok(fs.existsSync(tddRef), `Missing ref file: ${tddRef}`);
  });

  const agentsDir = path.join(ROOT, 'agents');
  const agentNames = fs
    .readdirSync(agentsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  runCheck(
    'All 3 agents (architect, builder, inspector) frontmatter, policy & tools valid',
    () => {
      assert.deepStrictEqual(agentNames, ['architect', 'builder', 'inspector']);
      const requiredTools = {
        architect: [
          'read_file',
          'write_file',
          'edit_file',
          'run_command',
          'manage_task',
          'search_web',
        ],
        builder: [
          'read_file',
          'write_file',
          'edit_file',
          'run_command',
          'manage_task',
        ],
        inspector: ['read_file'],
      };
      for (const name of agentNames) {
        const text = fs.readFileSync(
          path.join(agentsDir, name, 'agent.md'),
          'utf8',
        );
        const fm = parseFrontmatter(text);
        assert.ok(fm, `Missing frontmatter in agents/${name}/agent.md`);
        assert.strictEqual(fm.name, name);
        assert.ok(fm.description && fm.description.length > 0);
        assert.strictEqual(
          fm.mainAgent,
          'true',
          `Missing mainAgent: true in agents/${name}/agent.md`,
        );
        assert.strictEqual(
          fm.subagent,
          'false',
          `Missing subagent: false in agents/${name}/agent.md`,
        );
        if (name === 'inspector') {
          assert.strictEqual(
            fm.excludeDefaultComponents,
            'true',
            'Missing excludeDefaultComponents: true in agents/inspector/agent.md',
          );
          assert.deepStrictEqual(
            fm.tools,
            ['read_file'],
            'Inspector agent must only allow read_file',
          );
        } else {
          assert.strictEqual(
            fm.commandExecutionPolicy,
            'auto',
            `Missing commandExecutionPolicy: auto in agents/${name}/agent.md`,
          );
        }
        assert.ok(
          Array.isArray(fm.tools) && fm.tools.length > 0,
          `Missing tools list in agents/${name}/agent.md`,
        );
        for (const tool of requiredTools[name]) {
          assert.ok(
            fm.tools.includes(tool),
            `Missing required tool "${tool}" in agents/${name}/agent.md`,
          );
        }
      }
    },
  );

  runCheck('Skill /finish-job closeout & receipt contract', () => {
    const text = fs.readFileSync(
      path.join(skillsDir, 'finish-job', 'SKILL.md'),
      'utf8',
    );
    for (const token of [
      'COMPLETED-JOBS.md',
      'JOB-SHEET.md',
      'TASKS.md',
      'Worktree Hash:',
      '"$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"',
      '.agent/LAST_INSPECT.md',
      '.agent/INSPECT_STATE.json',
      'delete `.agent/NEXT_TASK.md`',
      'Archived #<N> -> COMPLETED-JOBS.md',
      '.agent/NEXT_TASK.md deleted',
    ]) {
      assert.ok(
        text.includes(token),
        `Missing required contract token in finish-job: ${token}`,
      );
    }
  });

  runCheck(
    'Skill /build missing-brief, --force, --no-inspect, lock, auto-inspect & direct tdd contract',
    () => {
      const text = fs.readFileSync(
        path.join(skillsDir, 'build', 'SKILL.md'),
        'utf8',
      );
      const exactErr =
        '[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.';
      assert.ok(
        text.includes(exactErr),
        'Missing exact missing-brief error message in build',
      );
      assert.ok(
        text.includes('~/.gemini/antigravity-cli/brewjunk/refs/tdd.md'),
        'Missing lazy tdd ref path in build',
      );
      assert.ok(
        !text.includes('~/.gemini/skills/tdd/SKILL.md'),
        'Old tdd SKILL.md path should be removed from build',
      );
      for (const token of [
        'Status: RUNNING',
        'Job:',
        'Worktree Hash:',
        '"$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"',
        '"$HOME/.gemini/antigravity-cli/brewjunk/run-inspect.js"',
        '.agent/INSPECT_STATE.json',
        '.agent/LAST_INSPECT.md',
        '[go] [--force] [--no-inspect]',
        '--force',
        '--no-inspect',
      ]) {
        assert.ok(
          text.includes(token),
          `Missing required contract token in build: ${token}`,
        );
      }
      assert.ok(
        !text.includes('Thinking-level match check'),
        'Prose thinking-level check should be removed from build SKILL.md',
      );
    },
  );
}

function checkSyntaxAndLf() {
  console.log('\nGroup 2: Syntax & LF');
  const cliDir = path.join(ROOT, 'cli');
  const jsFiles = fs
    .readdirSync(cliDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => path.join(cliDir, f));
  jsFiles.push(__filename);

  for (const file of jsFiles) {
    const rel = path.relative(ROOT, file);
    runCheck(`node --check, LF & zero external requires: ${rel}`, () => {
      const res = cp.spawnSync(process.execPath, ['--check', file], {
        encoding: 'utf8',
      });
      assert.strictEqual(res.status, 0, res.stderr || 'Syntax check failed');
      const buf = fs.readFileSync(file);
      assert.ok(!buf.includes(13), 'Found CR byte (CRLF) in JS file');
      assert.ok(
        buf.length > 0 && buf[buf.length - 1] === 10,
        'Missing trailing LF',
      );
      const src = buf.toString('utf8');
      for (const m of src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        const spec = m[1];
        if (BUILTINS.has(spec)) continue;
        if (spec.startsWith('./')) {
          const resolved = path.resolve(
            path.dirname(file),
            spec.endsWith('.js') ? spec : `${spec}.js`,
          );
          assert.ok(
            fs.existsSync(resolved),
            `Missing local relative dependency: ${spec}`,
          );
          continue;
        }
        assert.fail(`Disallowed external dependency: ${spec}`);
      }
    });
  }

  const shFiles = ['install.sh', 'cli/profile-helpers.sh'];
  const bashOk = hasCommand('bash');
  for (const rel of shFiles) {
    runCheck(`LF endings (CR=0, trailing LF): ${rel}`, () => {
      const buf = fs.readFileSync(path.join(ROOT, rel));
      assert.ok(!buf.includes(13), 'Found CR byte (CRLF)');
      assert.ok(
        buf.length > 0 && buf[buf.length - 1] === 10,
        'Missing trailing LF',
      );
    });
    runCheck(`bash -n (stdin): ${rel}`, () => {
      if (!bashOk) return 'SKIP';
      const content = fs.readFileSync(path.join(ROOT, rel));
      const res = cp.spawnSync('bash', ['-n'], {
        input: content,
        encoding: 'utf8',
      });
      assert.strictEqual(res.status, 0, res.stderr || 'bash -n failed');
    });
  }

  runCheck('Git executable mode (100755) on shell scripts', () => {
    if (!hasCommand('git')) return 'SKIP';
    const res = cp.spawnSync('git', ['ls-files', '-s', ...shFiles], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    assert.strictEqual(res.status, 0, res.stderr || 'git ls-files failed');
    const lines = res.stdout.trim().split(/\r?\n/).filter(Boolean);
    assert.strictEqual(
      lines.length,
      shFiles.length,
      'Missing tracked shell script',
    );
    for (const line of lines) {
      assert.ok(
        line.startsWith('100755 '),
        `Expected 100755 mode, got: ${line}`,
      );
    }
  });

  const psExe = getPowerShellExe();
  const psFiles = ['install.ps1', 'cli/profile-helpers.ps1'];
  for (const rel of psFiles) {
    runCheck(`PowerShell AST ParseFile: ${rel}`, () => {
      if (!psExe) return 'SKIP';
      const full = path.join(ROOT, rel).replace(/'/g, "''");
      const cmd = `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${full}',[ref]$null,[ref]$e); if($e){$e|ForEach-Object{$_.ToString()}; exit 1}`;
      const res = cp.spawnSync(psExe, ['-NoProfile', '-Command', cmd], {
        encoding: 'utf8',
      });
      assert.strictEqual(
        res.status,
        0,
        res.stderr || res.stdout || 'PowerShell parse failed',
      );
    });
    runCheck(`CRLF endings preserved: ${rel}`, () => {
      const buf = fs.readFileSync(path.join(ROOT, rel));
      assert.ok(buf.includes(13), `Expected CR byte (CRLF) in ${rel}`);
      for (let i = 0; i < buf.length; i++) {
        if (buf[i] === 10 && (i === 0 || buf[i - 1] !== 13)) {
          assert.fail(`Found bare LF without CR in ${rel} at byte ${i}`);
        }
      }
    });
  }
}

function getPowerShellExe() {
  return hasCommand('pwsh')
    ? 'pwsh'
    : hasCommand('powershell', ['-NoProfile', '-Command', 'exit 0'])
      ? 'powershell'
      : null;
}

function checkRuntimeContracts() {
  console.log('\nGroup 3: Runtime Contracts');
  const statusJs = path.join(ROOT, 'cli', 'statusline.js');
  const gateJs = path.join(ROOT, 'cli', 'mode-gate.js');
  const tabId = `verify-${process.pid}-${Date.now()}`;
  const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);

  try {
    runCheck(
      'statusline.js: vanilla exits silent and writes no temp file',
      () => {
        if (fs.existsSync(modeFile)) fs.unlinkSync(modeFile);
        const r = runNode(
          statusJs,
          JSON.stringify({
            cycle_mode: 'default',
            cwd: ROOT,
            model: 'gemini-pro',
          }),
          {
            BREWJUNK_ROLE: undefined,
            BREWJUNK_TAB_ID: tabId,
            BREWJUNK_MODEL: 'fallback-model',
          },
        );
        assert.strictEqual(r.status, 0);
        assert.strictEqual(r.stdout, '');
        assert.ok(
          !fs.existsSync(modeFile),
          'Vanilla agy must not write mode temp file',
        );
      },
    );

    const slCases = [
      ['ARCHITECT', 'plan', '< ARCHITECT >', '[think]'],
      ['ARCHITECT', 'default', '< ARCHITECT >', '[write]'],
      ['BUILDER', 'accept-edits', '< BUILDER >', '[working]'],
      ['BUILDER', 'plan', '< BUILDER >', '[! switch to working]'],
    ];
    for (const [role, mode, badge, label] of slCases) {
      runCheck(`statusline.js: ${role} (${mode}) -> ${label}`, () => {
        const r = runNode(
          statusJs,
          JSON.stringify({ cycle_mode: mode, cwd: ROOT }),
          {
            BREWJUNK_ROLE: role,
            BREWJUNK_TAB_ID: tabId,
            BREWJUNK_MODEL: undefined,
          },
        );
        assert.strictEqual(r.status, 0);
        assert.ok(r.stdout.includes(badge), `Missing ${badge}`);
        assert.ok(r.stdout.includes(label), `Missing ${label}`);
        assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), `${mode}\n\n`);
      });
    }

    runCheck(
      'statusline.js: missing cycle_mode falls back to BREWJUNK_INIT_MODE',
      () => {
        const r = runNode(statusJs, JSON.stringify({ cwd: ROOT }), {
          BREWJUNK_ROLE: 'ARCHITECT',
          BREWJUNK_INIT_MODE: 'plan',
          BREWJUNK_TAB_ID: tabId,
          BREWJUNK_MODEL: undefined,
        });
        assert.strictEqual(r.status, 0);
        assert.ok(r.stdout.includes('[think]'), 'Expected [think] badge');
        assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), 'plan\n\n');
      },
    );

    const modelCases = [
      [
        'nested model.display_name',
        {
          cycle_mode: 'plan',
          cwd: ROOT,
          model: { display_name: 'Gemini Pro', id: 'g-pro' },
        },
        'env-model',
        'plan\nGemini Pro\n',
      ],
      [
        'nested model.display_name with thinking_level',
        {
          cycle_mode: 'plan',
          cwd: ROOT,
          model: { display_name: 'Gemini Helium' },
          thinking_level: 'high',
        },
        'env-model',
        'plan\nGemini Helium\nhigh',
      ],
      [
        'nested model.id',
        { cycle_mode: 'default', cwd: ROOT, model: { id: 'gemini-flash' } },
        'env-model',
        'default\ngemini-flash\n',
      ],
      [
        'flat model string',
        { cycle_mode: 'accept-edits', cwd: ROOT, model: 'claude-sonnet' },
        'env-model',
        'accept-edits\nclaude-sonnet\n',
      ],
      [
        'model_name fallback',
        { cycle_mode: 'plan', cwd: ROOT, model_name: 'name-tier' },
        'env-model',
        'plan\nname-tier\n',
      ],
      [
        'model_id fallback',
        { cycle_mode: 'plan', cwd: ROOT, model_id: 'id-tier' },
        'env-model',
        'plan\nid-tier\n',
      ],
      [
        'thinking_level preserved independently from model',
        { cycle_mode: 'plan', cwd: ROOT, thinking_level: 'high' },
        'env-model',
        'plan\nenv-model\nhigh',
      ],
      [
        'BREWJUNK_MODEL env fallback',
        { cycle_mode: 'plan', cwd: ROOT },
        'env-model',
        'plan\nenv-model\n',
      ],
    ];
    for (const [label, payload, envModel, expected] of modelCases) {
      runCheck(`statusline.js model persist: ${label}`, () => {
        const r = runNode(statusJs, JSON.stringify(payload), {
          BREWJUNK_ROLE: 'ARCHITECT',
          BREWJUNK_TAB_ID: tabId,
          BREWJUNK_MODEL: envModel,
        });
        assert.strictEqual(r.status, 0);
        assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), expected);
        const leftovers = fs
          .readdirSync(os.tmpdir())
          .filter((name) => name.startsWith(`brewjunk-mode-${tabId}.tmp.`));
        assert.deepStrictEqual(leftovers, [], 'Unexpected leftover .tmp file');
      });
    }

    const psExe = getPowerShellExe();
    const bashOk = hasCommand('bash');

    runCheck(
      'profile-helpers.ps1: --mode override updates BREWJUNK_INIT_MODE & omits duplicate flag',
      () => {
        if (!psExe) return 'SKIP';
        const helperPath = path
          .join(ROOT, 'cli', 'profile-helpers.ps1')
          .replace(/'/g, "''");
        const cmd = [
          `. '${helperPath}'`,
          'function agy { Write-Output ("INIT=" + $env:BREWJUNK_INIT_MODE + "|ARGS=" + ($args -join ",")) }',
          'agy-arch --mode=default',
          'agy-arch --mode accept-edits',
          'Write-Output ("AFTER=" + $env:BREWJUNK_ROLE + "|" + $env:BREWJUNK_INIT_MODE)',
        ].join('; ');
        const r = cp.spawnSync(psExe, ['-NoProfile', '-Command', cmd], {
          encoding: 'utf8',
          env: cleanChildEnv(),
        });
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const lines = r.stdout.trim().split(/\r?\n/);
        assert.strictEqual(
          lines[0],
          'INIT=default|ARGS=--agent=architect,--model=gemini-4-neon-high,--mode=default',
        );
        assert.strictEqual(
          lines[1],
          'INIT=accept-edits|ARGS=--agent=architect,--model=gemini-4-neon-high,--mode,accept-edits',
        );
        assert.strictEqual(lines[2], 'AFTER=|');
      },
    );

    runCheck(
      'profile-helpers.sh: --mode override updates BREWJUNK_INIT_MODE & isolates parent env',
      () => {
        if (!bashOk) return 'SKIP';
        const script = [
          'set -euo pipefail',
          'source cli/profile-helpers.sh',
          'agy() { printf "INIT=%s|ARGS=%s\\n" "$BREWJUNK_INIT_MODE" "$*"; }',
          'agy-arch --mode=default',
          'agy-arch --mode accept-edits',
          // biome-ignore lint/suspicious/noTemplateCurlyInString: bash parameter expansion
          'printf "AFTER=%s|%s\\n" "${BREWJUNK_ROLE:-}" "${BREWJUNK_INIT_MODE:-}"',
        ].join('\n');
        const r = cp.spawnSync('bash', ['-s'], {
          cwd: ROOT,
          input: script,
          encoding: 'utf8',
          env: cleanChildEnv(),
        });
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const lines = r.stdout.trim().split(/\r?\n/);
        assert.strictEqual(
          lines[0],
          'INIT=default|ARGS=--model=gemini-4-neon-high --agent=architect --mode=default',
        );
        assert.strictEqual(
          lines[1],
          'INIT=accept-edits|ARGS=--model=gemini-4-neon-high --agent=architect --mode accept-edits',
        );
        assert.strictEqual(lines[2], 'AFTER=|');
      },
    );

    const gateRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-mg-'));
    try {
      const gateCases = [
        ['vanilla allow (1-line)', undefined, 'default', '/build', false],
        [
          'vanilla allow (2-line)',
          undefined,
          'default\nGemini Pro',
          '/build',
          false,
        ],
        [
          '/debug always allow',
          'BUILDER',
          'plan\nGemini Flash',
          '/debug last',
          false,
        ],
        [
          'ARCHITECT plan /inspect allow (1-line)',
          'ARCHITECT',
          'plan',
          '/inspect',
          false,
        ],
        [
          'ARCHITECT plan /inspect allow (2-line LF)',
          'ARCHITECT',
          'plan\nGemini Pro',
          '/inspect',
          false,
        ],
        [
          'ARCHITECT plan /inspect allow (2-line CRLF)',
          'ARCHITECT',
          'plan\r\nGemini Pro',
          '/inspect',
          false,
        ],
        [
          'ARCHITECT default /inspect allow (ARCH_ANY)',
          'ARCHITECT',
          'default\nGemini Pro',
          '/inspect',
          false,
        ],
        [
          'ARCHITECT default /audit security allow',
          'ARCHITECT',
          'default\nGemini Pro',
          '/audit security',
          false,
        ],
        [
          'ARCHITECT plan /send-job block (2-line)',
          'ARCHITECT',
          'plan\nGemini Pro',
          '/send-job 1',
          true,
        ],
        [
          'ARCHITECT default /send-job allow (2-line)',
          'ARCHITECT',
          'default\nGemini Pro',
          '/send-job 1',
          false,
        ],
        [
          'BUILDER accept-edits /build allow (1-line)',
          'BUILDER',
          'accept-edits',
          '/build',
          false,
        ],
        [
          'BUILDER accept-edits /build allow (2-line)',
          'BUILDER',
          'accept-edits\nGemini Flash',
          '/build',
          false,
        ],
        [
          'BUILDER plan /build block (2-line)',
          'BUILDER',
          'plan\nGemini Flash',
          '/build',
          true,
        ],
        [
          'BUILDER accept-edits /send-job block (2-line)',
          'BUILDER',
          'accept-edits\nGemini Flash',
          '/send-job 1',
          true,
        ],
        [
          'BUILDER accept-edits bare /spec block',
          'BUILDER',
          'accept-edits\nGemini Flash',
          '/spec',
          true,
        ],
        [
          '/security unrouted allow',
          'BUILDER',
          'plan\nGemini Flash',
          '/security',
          false,
        ],
        [
          '/tdd unrouted allow',
          'ARCHITECT',
          'plan\nGemini Pro',
          '/tdd foo',
          false,
        ],
        [
          'missing mode file allows ARCHITECT /send-job',
          'ARCHITECT',
          null,
          '/send-job 1',
          false,
          { BREWJUNK_INIT_MODE: 'plan' },
        ],
        [
          'missing mode file blocks BUILDER /send-job',
          'BUILDER',
          null,
          '/send-job 1',
          true,
        ],
        [
          'missing mode file allows BUILDER /build',
          'BUILDER',
          null,
          '/build',
          false,
        ],
      ];
      for (const [
        label,
        role,
        mode,
        input,
        shouldBlock,
        extraEnv,
      ] of gateCases) {
        runCheck(`mode-gate.js: ${label}`, () => {
          if (mode === null) {
            if (fs.existsSync(modeFile)) fs.unlinkSync(modeFile);
          } else {
            fs.writeFileSync(modeFile, mode, 'utf8');
          }
          const payload = JSON.stringify({
            invocationNum: 0,
            lastUserInput: input,
            cwd: gateRepo,
          });
          const r = runNode(gateJs, payload, {
            BREWJUNK_ROLE: role,
            BREWJUNK_TAB_ID: tabId,
            ...(extraEnv || {}),
          });
          assert.strictEqual(r.status, 0);
          const out = JSON.parse(r.stdout);
          if (shouldBlock) {
            assert.strictEqual(out.terminationBehavior, 'terminate');
          } else {
            assert.deepStrictEqual(out, {});
          }
        });
      }

      runCheck('mode-gate.js: zero-token arg validation (11 skills)', () => {
        const invalidCases = [
          ['ARCHITECT', 'default', '/audit bad'],
          ['BUILDER', 'accept-edits', '/build foo'],
          ['BUILDER', 'accept-edits', '/build go go'],
          ['BUILDER', 'accept-edits', '/build --force --force'],
          ['BUILDER', 'accept-edits', '/build go --force extra'],
          ['BUILDER', 'accept-edits', '/build --no-inspect --no-inspect'],
          ['BUILDER', 'accept-edits', '/build go --no-inspect extra'],
          ['ARCHITECT', 'default', '/create-jobs --bad'],
          ['BUILDER', 'plan', '/debug'],
          ['BUILDER', 'accept-edits', '/finish-job bad'],
          ['ARCHITECT', 'default', '/init-project bad'],
          ['ARCHITECT', 'default', '/inspect extra'],
          ['ARCHITECT', 'default', '/send-job --bad'],
          ['ARCHITECT', 'default', '/send-job 1 2'],
          ['ARCHITECT', 'default', '/spec'],
          ['ARCHITECT', 'default', '/spec bogus'],
          ['ARCHITECT', 'default', '/spec write extra'],
          ['ARCHITECT', 'plan', '/spec brainstorm'],
          ['ARCHITECT', 'plan', '/spec update'],
          ['ARCHITECT', 'default', '/spike'],
          ['ARCHITECT', 'default', '/state'],
          ['ARCHITECT', 'default', '/state bad'],
          ['ARCHITECT', 'default', '/state save extra'],
        ];
        for (const [role, mode, input] of invalidCases) {
          fs.writeFileSync(modeFile, mode, 'utf8');
          const r = runNode(
            gateJs,
            JSON.stringify({
              invocationNum: 0,
              lastUserInput: input,
              cwd: gateRepo,
            }),
            { BREWJUNK_ROLE: role, BREWJUNK_TAB_ID: tabId },
          );
          assert.strictEqual(r.status, 0);
          const out = JSON.parse(r.stdout);
          assert.strictEqual(
            out.terminationBehavior,
            'terminate',
            `Expected arg block for ${input}`,
          );
          const msg = out.injectSteps?.[0]?.errorMessage?.userMessage || '';
          assert.ok(
            msg.includes('[ERROR]') && msg.includes('Usage:'),
            `Expected [ERROR] and Usage: for ${input}, got: ${msg}`,
          );
        }

        const validCases = [
          ['ARCHITECT', 'default', '/audit'],
          ['ARCHITECT', 'default', '/audit dupes'],
          ['ARCHITECT', 'default', '/audit lint'],
          ['ARCHITECT', 'default', '/audit style'],
          ['ARCHITECT', 'default', '/audit security'],
          ['BUILDER', 'accept-edits', '/build'],
          ['BUILDER', 'accept-edits', '/build go'],
          ['BUILDER', 'accept-edits', '/build --force'],
          ['BUILDER', 'accept-edits', '/build go --force'],
          ['BUILDER', 'accept-edits', '/build --force go'],
          ['BUILDER', 'accept-edits', '/build --no-inspect'],
          ['BUILDER', 'accept-edits', '/build go --no-inspect'],
          ['BUILDER', 'accept-edits', '/build --force --no-inspect go'],
          ['ARCHITECT', 'default', '/create-jobs'],
          ['ARCHITECT', 'default', '/create-jobs auth'],
          ['BUILDER', 'plan', '/debug last'],
          ['BUILDER', 'accept-edits', '/finish-job'],
          ['BUILDER', 'accept-edits', '/finish-job check'],
          ['BUILDER', 'accept-edits', '/finish-job release'],
          ['ARCHITECT', 'default', '/init-project'],
          ['ARCHITECT', 'default', '/init-project refresh'],
          ['ARCHITECT', 'default', '/inspect'],
          ['ARCHITECT', 'default', '/send-job'],
          ['ARCHITECT', 'default', '/send-job 15'],
          ['ARCHITECT', 'plan', '/spec brainstorm auth'],
          ['ARCHITECT', 'plan', '/spec update auth'],
          ['ARCHITECT', 'default', '/spec write'],
          ['ARCHITECT', 'default', '/spike hooks'],
          ['ARCHITECT', 'default', '/state save'],
          ['ARCHITECT', 'plan', '/state resume'],
        ];
        for (const [role, mode, input] of validCases) {
          fs.writeFileSync(modeFile, mode, 'utf8');
          const r = runNode(
            gateJs,
            JSON.stringify({
              invocationNum: 0,
              lastUserInput: input,
              cwd: gateRepo,
            }),
            { BREWJUNK_ROLE: role, BREWJUNK_TAB_ID: tabId },
          );
          assert.strictEqual(r.status, 0);
          assert.deepStrictEqual(
            JSON.parse(r.stdout),
            {},
            `Expected allow for ${input}`,
          );
        }
      });

      runCheck(
        'mode-gate.js: /build model-tier gate & --force bypass (isolated cwd)',
        () => {
          fs.mkdirSync(path.join(gateRepo, '.agent'), { recursive: true });
          const nextTask = path.join(gateRepo, '.agent', 'NEXT_TASK.md');
          const checkBuild = (modeText, evExtra, envExtra) => {
            fs.writeFileSync(modeFile, modeText, 'utf8');
            const r = runNode(
              gateJs,
              JSON.stringify({
                invocationNum: 0,
                cwd: gateRepo,
                ...evExtra,
              }),
              {
                BREWJUNK_ROLE: 'BUILDER',
                BREWJUNK_TAB_ID: tabId,
                ...(envExtra || {}),
              },
            );
            assert.strictEqual(r.status, 0);
            return JSON.parse(r.stdout);
          };

          fs.writeFileSync(
            nextTask,
            '## Job\n#99: test\n\n## Suggested Model\nHigh\n',
            'utf8',
          );
          assert.strictEqual(
            checkBuild('accept-edits\nGemini Helium (High)\nhigh', {
              lastUserInput: '/build',
              modelName: 'gemini-helium-low',
            }).terminationBehavior,
            'terminate',
          );
          assert.strictEqual(
            checkBuild('accept-edits\nGemini Helium (Medium)\n', {
              lastUserInput: '/build',
            }).terminationBehavior,
            'terminate',
          );
          assert.strictEqual(
            checkBuild(
              'accept-edits\n\n',
              { lastUserInput: '/build' },
              { BREWJUNK_MODEL: 'gemini-lite' },
            ).terminationBehavior,
            'terminate',
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
              modelName: 'gemini-helium-high',
            }),
            {},
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
              modelName: 'gemini-helium-xhigh',
            }),
            {},
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
            }),
            {},
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build --force',
              modelName: 'gemini-helium-low',
            }),
            {},
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build go --force',
              modelName: 'gemini-helium-low',
            }),
            {},
          );
          // (a) Strictly stronger active tier allowed
          fs.writeFileSync(
            nextTask,
            '## Job\n#99: test\n\n## Suggested Model\nMedium\n',
            'utf8',
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
              modelName: 'gemini-helium-high',
            }),
            {},
          );
          // (b) Backtick-wrapped `High` after whitespace-only blank line still blocks low
          fs.writeFileSync(
            nextTask,
            '## Job\n#99: test\n\n## Suggested Model\n   \n`High`\n',
            'utf8',
          );
          assert.strictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
              modelName: 'gemini-helium-low',
            }).terminationBehavior,
            'terminate',
          );
          // (c) Explicit thinking_level overrides lite model slug in ev and mode-file
          assert.deepStrictEqual(
            checkBuild('accept-edits', {
              lastUserInput: '/build',
              modelName: 'gemini-2.5-flash-lite',
              thinking_level: 'high',
            }),
            {},
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits\ngemini-2.5-flash-lite\nhigh', {
              lastUserInput: '/build',
            }),
            {},
          );
          fs.writeFileSync(
            nextTask,
            '## Job\n#99: test\n\n## Suggested Model\nMedium (High if tests fail)\n',
            'utf8',
          );
          assert.deepStrictEqual(
            checkBuild('accept-edits\ngemini-helium-medium\n', {
              lastUserInput: '/build',
            }),
            {},
          );
          assert.strictEqual(
            checkBuild('accept-edits\ngemini-helium-low\n', {
              lastUserInput: '/build',
            }).terminationBehavior,
            'terminate',
          );
        },
      );
    } finally {
      fs.rmSync(gateRepo, { recursive: true, force: true });
    }
  } finally {
    if (fs.existsSync(modeFile)) fs.unlinkSync(modeFile);
  }

  const hashJs = path.join(ROOT, 'cli', 'worktree-hash.js');
  const runGit = (cwd, args) => {
    const r = cp.spawnSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: cleanChildEnv({
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      }),
    });
    assert.strictEqual(
      r.status,
      0,
      `git ${args.join(' ')} failed: ${r.stderr || r.stdout}`,
    );
    return r.stdout;
  };
  const runHash = (cwd) =>
    cp.spawnSync(process.execPath, [hashJs], {
      cwd,
      encoding: 'utf8',
      env: cleanChildEnv(),
    });

  runCheck(
    'worktree-hash.js: unborn NO_HEAD repo hashes staged+unstaged+untracked',
    () => {
      if (!hasCommand('git')) return 'SKIP';
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-wh-'));
      try {
        runGit(repo, ['init']);
        fs.writeFileSync(path.join(repo, 'a.txt'), 'staged\n');
        runGit(repo, ['add', 'a.txt']);
        const rStaged = runHash(repo);
        assert.strictEqual(rStaged.status, 0, rStaged.stderr);
        assert.match(rStaged.stdout, /^[0-9a-f]{16}\n$/);

        fs.writeFileSync(path.join(repo, 'a.txt'), 'unstaged\n');
        const rUnstaged = runHash(repo);
        assert.strictEqual(rUnstaged.status, 0, rUnstaged.stderr);
        assert.match(rUnstaged.stdout, /^[0-9a-f]{16}\n$/);
        assert.notStrictEqual(
          rUnstaged.stdout,
          rStaged.stdout,
          'Unstaged edit must change unborn hash',
        );

        fs.writeFileSync(path.join(repo, 'b.txt'), 'untracked\n');
        const rUntracked = runHash(repo);
        assert.strictEqual(rUntracked.status, 0, rUntracked.stderr);
        assert.match(rUntracked.stdout, /^[0-9a-f]{16}\n$/);
        assert.notStrictEqual(
          rUntracked.stdout,
          rUnstaged.stdout,
          'Untracked file must change unborn hash',
        );

        fs.writeFileSync(path.join(repo, 'a.txt'), 'staged-v2\n');
        runGit(repo, ['add', 'a.txt']);
        const rStagedV2 = runHash(repo);
        assert.strictEqual(rStagedV2.status, 0, rStagedV2.stderr);
        assert.match(rStagedV2.stdout, /^[0-9a-f]{16}\n$/);
        assert.notStrictEqual(
          rStagedV2.stdout,
          rUntracked.stdout,
          'Staged edit must change unborn hash',
        );
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'worktree-hash.js: deterministic, sensitive to source changes, excludes meta docs',
    () => {
      if (!hasCommand('git')) return 'SKIP';
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-wh-'));
      try {
        runGit(repo, ['init']);
        fs.writeFileSync(path.join(repo, 'src.js'), 'console.log(1);\n');
        runGit(repo, ['add', 'src.js']);
        runGit(repo, ['commit', '-m', 'init']);

        const h1 = runHash(repo);
        const h2 = runHash(repo);
        assert.strictEqual(h1.status, 0, h1.stderr);
        assert.match(h1.stdout, /^[0-9a-f]{16}\n$/);
        assert.strictEqual(h2.stdout, h1.stdout, 'Repeat hash must match');

        fs.mkdirSync(path.join(repo, '.agent'), { recursive: true });
        fs.writeFileSync(
          path.join(repo, '.agent', 'LAST_RESULT.md'),
          'Status: PASS\n',
        );
        fs.writeFileSync(path.join(repo, 'JOB-SHEET.md'), '# Jobs\n');
        fs.writeFileSync(path.join(repo, 'COMPLETED-JOBS.md'), '# Done\n');
        fs.writeFileSync(path.join(repo, 'SPEC.md'), '# Spec\n');
        const hMeta = runHash(repo);
        assert.strictEqual(hMeta.status, 0, hMeta.stderr);
        assert.strictEqual(
          hMeta.stdout,
          h1.stdout,
          'Meta docs and .agent/ must be excluded from hash',
        );

        fs.writeFileSync(path.join(repo, 'extra.js'), 'export const x = 2;\n');
        const hUntracked = runHash(repo);
        assert.strictEqual(hUntracked.status, 0, hUntracked.stderr);
        assert.notStrictEqual(
          hUntracked.stdout,
          h1.stdout,
          'New untracked source file must change hash',
        );

        fs.writeFileSync(path.join(repo, 'src.js'), 'console.log(2);\n');
        const hEdit = runHash(repo);
        assert.strictEqual(hEdit.status, 0, hEdit.stderr);
        assert.notStrictEqual(
          hEdit.stdout,
          hUntracked.stdout,
          'Tracked edit must change hash',
        );
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    },
  );

  runCheck('worktree-hash.js: non-Git directory exits non-zero', () => {
    if (!hasCommand('git')) return 'SKIP';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-nogit-'));
    try {
      const r = runHash(dir);
      assert.notStrictEqual(r.status, 0, 'Expected non-zero exit outside git');
      assert.ok(r.stderr.trim().length > 0, 'Expected stderr error message');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  runCheck(
    'worktree-hash.js: honors --no-ext-diff and exports helpers without CLI output',
    () => {
      if (!hasCommand('git')) return 'SKIP';
      const reqCheck = cp.spawnSync(
        process.execPath,
        [
          '-e',
          `const m = require(${JSON.stringify(hashJs)}); console.log(JSON.stringify({ docs: m.EXCLUDED_DOCS instanceof Set, specs: Array.isArray(m.EXCLUDE_PATHSPECS), fn: typeof m.isExcludedPath, spec: m.isExcludedPath('SPEC.md'), src: m.isExcludedPath('src/a.js') }));`,
        ],
        {
          cwd: os.tmpdir(),
          encoding: 'utf8',
          env: cleanChildEnv(),
        },
      );
      assert.strictEqual(
        reqCheck.status,
        0,
        reqCheck.stderr || reqCheck.stdout,
      );
      const meta = JSON.parse(reqCheck.stdout.trim());
      assert.deepStrictEqual(meta, {
        docs: true,
        specs: true,
        fn: 'function',
        spec: true,
        src: false,
      });

      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-wh-ext-'));
      try {
        runGit(repo, ['init']);
        fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
        runGit(repo, ['add', 'a.txt']);
        runGit(repo, ['commit', '-m', 'init']);
        const hClean = runHash(repo);
        assert.strictEqual(hClean.status, 0, hClean.stderr);
        fs.writeFileSync(path.join(repo, 'a.txt'), 'two\n');
        const hNormal = runHash(repo);
        assert.strictEqual(hNormal.status, 0, hNormal.stderr);
        runGit(repo, ['config', 'diff.external', 'nonexistent-ext-diff-tool']);
        const hExt = runHash(repo);
        assert.strictEqual(hExt.status, 0, hExt.stderr);
        assert.strictEqual(
          hExt.stdout,
          hNormal.stdout,
          'Expected --no-ext-diff to ignore diff.external',
        );
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    },
  );

  const toolGateJs = path.join(ROOT, 'cli', 'tool-gate.js');
  const otherCwd = os.tmpdir();
  const runToolGate = (payload, envOverrides, cwd = otherCwd) =>
    cp.spawnSync(process.execPath, [toolGateJs], {
      cwd,
      input: typeof payload === 'string' ? payload : JSON.stringify(payload),
      encoding: 'utf8',
      env: cleanChildEnv(envOverrides),
    });
  const parseDecision = (r) => {
    assert.strictEqual(
      r.status,
      0,
      `Expected exit 0, got ${r.status}: ${r.stderr}`,
    );
    return JSON.parse(r.stdout);
  };

  runCheck(
    'tool-gate.js: vanilla and malformed stdin pass through allow',
    () => {
      const d1 = parseDecision(
        runToolGate(
          {
            cwd: ROOT,
            toolCall: {
              name: 'write_file',
              args: { Path: path.join(ROOT, 'x.js') },
            },
          },
          { BREWJUNK_ROLE: undefined },
        ),
      );
      assert.deepStrictEqual(d1, { decision: 'allow' });

      const d2 = parseDecision(
        runToolGate('{not-json', { BREWJUNK_ROLE: 'ARCHITECT' }),
      );
      assert.deepStrictEqual(d2, { decision: 'allow' });

      const d3 = parseDecision(
        runToolGate(
          {
            cwd: ROOT,
            toolCall: {
              name: 'write_file',
              args: { Path: path.join(ROOT, 'x.js') },
            },
          },
          { BREWJUNK_ROLE: 'UNKNOWN' },
        ),
      );
      assert.deepStrictEqual(d3, { decision: 'allow' });
    },
  );

  runCheck(
    'tool-gate.js: Architect write/edit [think] lockdown, allowlist, and brain escape',
    () => {
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-tg-arch-'));
      const tgTab = `tg-arch-${process.pid}-${Date.now()}`;
      const tgModeFile = path.join(os.tmpdir(), `brewjunk-mode-${tgTab}.txt`);
      const brainDir = path.join(
        os.homedir(),
        '.gemini',
        'antigravity-cli',
        'brain',
      );
      try {
        const writeCall = (
          toolName,
          target,
          modeEnv = { BREWJUNK_ROLE: 'ARCHITECT', BREWJUNK_TAB_ID: tgTab },
        ) =>
          parseDecision(
            runToolGate(
              {
                cwd: repo,
                toolCall: { name: toolName, args: { Path: target } },
              },
              modeEnv,
            ),
          );

        // Missing mode file fails open on mode (falls through to allowlist)
        if (fs.existsSync(tgModeFile)) fs.unlinkSync(tgModeFile);
        assert.strictEqual(
          writeCall('write_file', path.join(repo, '.agent', 'NEXT_TASK.md'))
            .decision,
          'allow',
        );
        assert.strictEqual(
          writeCall('edit_file', path.join(repo, 'src', 'app.js')).decision,
          'deny',
        );

        fs.writeFileSync(tgModeFile, 'plan\n', 'utf8');
        assert.strictEqual(
          writeCall('write_file', path.join(repo, '.agent', 'NEXT_TASK.md'))
            .decision,
          'deny',
        );
        assert.strictEqual(
          writeCall('edit_file', path.join(repo, 'SPEC.md')).decision,
          'deny',
        );
        assert.strictEqual(
          writeCall('write_file', path.join(brainDir, 'sess', 'plan.md'))
            .decision,
          'allow',
        );
        assert.strictEqual(
          writeCall('write_file', path.join(brainDir, '..', 'escape.txt'))
            .decision,
          'deny',
        );

        fs.writeFileSync(tgModeFile, 'default\n', 'utf8');
        for (const allowed of [
          'SPEC.md',
          'JOB-SHEET.md',
          'COMPLETED-JOBS.md',
          'TASKS.md',
          'AGENTS.md',
          'GEMINI.md',
          'CODEBASE_MAP.md',
          '.jscpd.json',
          path.join('.agent', 'NEXT_TASK.md'),
        ]) {
          assert.strictEqual(
            writeCall('write_file', path.join(repo, allowed)).decision,
            'allow',
            `Expected Architect [write] to allow ${allowed}`,
          );
        }
        for (const denied of [
          path.join('src', 'app.js'),
          path.join('sub', 'SPEC.md'),
          path.join('.agent', '..', 'src', 'app.js'),
          path.join('..', 'outside.md'),
        ]) {
          assert.strictEqual(
            writeCall('edit_file', path.join(repo, denied)).decision,
            'deny',
            `Expected Architect [write] to deny ${denied}`,
          );
        }
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
        if (fs.existsSync(tgModeFile)) fs.unlinkSync(tgModeFile);
      }
    },
  );

  runCheck(
    'tool-gate-shell.js: splitSegments, parseCommandTokens envVars, parseGitInvocation globalFlags',
    () => {
      const shell = require(path.join(ROOT, 'cli', 'tool-gate-shell.js'));
      assert.deepStrictEqual(
        shell.splitSegments('git status & git restore .'),
        ['git status', 'git restore .'],
      );
      assert.deepStrictEqual(
        shell.splitSegments('if ($true) { git commit -m x }'),
        ['if', '$true', 'git commit -m x'],
      );
      assert.deepStrictEqual(
        shell.splitSegments('git status 2>&1; cmd &>/dev/null && echo ok'),
        ['git status 2>&1', 'cmd &>/dev/null', 'echo ok'],
      );
      const tok = shell.parseCommandTokens(
        'GIT_PAGER=cat PAGER=less EDITOR=vi git diff',
      );
      assert.strictEqual(tok.cmd, 'git');
      assert.deepStrictEqual(tok.envVars, [
        'GIT_PAGER=cat',
        'PAGER=less',
        'EDITOR=vi',
      ]);
      const gitInv = shell.parseGitInvocation([
        '-C',
        'repo',
        '--no-pager',
        '--git-dir=.git',
        'status',
      ]);
      assert.strictEqual(gitInv.subcmd, 'status');
      assert.deepStrictEqual(gitInv.gitDirs, ['repo']);
      assert.deepStrictEqual(gitInv.globalFlags, [
        '-C',
        '--no-pager',
        '--git-dir=.git',
      ]);
    },
  );

  runCheck(
    'tool-gate.js: manage_task send_input denied for Architect & Builder, allowed for status/vanilla',
    () => {
      const taskCall = (args, role) =>
        parseDecision(
          runToolGate(
            { cwd: ROOT, toolCall: { name: 'manage_task', args } },
            { BREWJUNK_ROLE: role },
          ),
        );
      assert.strictEqual(
        taskCall({ Action: 'send_input', TaskId: '1', Input: 'x' }, 'ARCHITECT')
          .decision,
        'deny',
      );
      assert.strictEqual(
        taskCall({ action: 'send_input', TaskId: '1', Input: 'x' }, 'BUILDER')
          .decision,
        'deny',
      );
      assert.strictEqual(
        taskCall({ Action: 'status', TaskId: '1' }, 'ARCHITECT').decision,
        'allow',
      );
      assert.strictEqual(
        taskCall({ Action: 'list' }, 'BUILDER').decision,
        'allow',
      );
      assert.strictEqual(
        taskCall({ Action: 'send_input', TaskId: '1', Input: 'x' }, undefined)
          .decision,
        'allow',
      );
    },
  );

  runCheck(
    'tool-gate.js: Architect run_command blocks Git/shell mutators and allows read-only commands',
    () => {
      const cmdCall = (cmdLine) =>
        parseDecision(
          runToolGate(
            {
              cwd: ROOT,
              toolCall: { name: 'run_command', args: { CommandLine: cmdLine } },
            },
            { BREWJUNK_ROLE: 'ARCHITECT' },
          ),
        );

      for (const denied of [
        'git commit -m "x"',
        'git -C . add a.txt',
        'git -c core.autocrlf=false push',
        'git -c core.pager=sh log',
        'git --git-dir=.git reset --hard',
        'git --git-dir=.git status',
        'git restore .',
        'git apply patch.diff',
        'git pull',
        'git branch -D feature',
        'git branch -m old new',
        'git branch -f main HEAD',
        'git branch new-branch',
        'git tag v1.0',
        'git stash pop',
        'git worktree add ../wt',
        'git reflog expire --all',
        'git remote add origin https://example.com/r.git',
        'git config user.name evil',
        'git config --global core.excludesfile ~/.gitignore_global',
        'git diff --output=cli/x.js',
        'git diff --ext-diff',
        'git diff -O orderfile',
        'git grep --open-files-in-pager=sh foo',
        'GIT_PAGER=sh git diff',
        'PAGER=sh git log',
        'EDITOR=sh git status',
        'git status & git restore .',
        'echo hi > out.txt',
        'echo hi >> out.txt',
        'ls | tee out.txt',
        'sed -i "s/a/b/" file.txt',
        'set-content foo.txt "bar"',
        'Out-File foo.txt',
        'Add-Content foo.txt "x"',
        'Clear-Content foo.txt',
        'New-Item foo.txt',
        'New-Item -Path . -Name SPEC.md',
        'Remove-Item foo.txt',
        'Remove-Item .agent/../SPEC.md',
        'rm .agent/STATE.md foo.txt',
        'Move-Item a b',
        'Copy-Item a b',
        'Rename-Item a b',
        'rm foo.txt',
        'del foo.txt',
        'copy a.txt b.txt',
        'mkdir foo',
        'mv a.txt b.txt',
        'cp a.txt b.txt',
        'bash -c "echo 1"',
        'powershell -Command "ls"',
        'cmd /c dir',
        'iex "ls"',
        'xargs rm',
        'Start-Process notepad',
        'Start-Job { ls }',
        'nohup ls',
        'time ls',
        '[IO.File]::WriteAllText("a.txt", "b")',
        '[System.IO.File]::Delete("a.txt")',
        'curl -o out.txt https://example.com',
        'find . -delete',
        'find . -exec rm {} +',
        'npx biome check --write cli/',
        'eslint --fix .',
        'biome check --apply .',
        'biome check --unsafe .',
        'Invoke-WebRequest https://example.com -OutFile a.txt',
        'node evil.js',
        'node -e "console.log(1)"',
        'node --eval "console.log(1)"',
        'npx tsx evil.ts',
        'npm audit fix',
        'npm install lodash',
        'python -c "print(1)"',
        'python3 -c "print(1)"',
        'python script.py',
        'gh pr merge 1',
        'ls | ForEach-Object { Remove-Item $_ }',
      ]) {
        assert.strictEqual(
          cmdCall(denied).decision,
          'deny',
          `Expected Architect run_command to deny: ${denied}`,
        );
      }

      for (const allowed of [
        'git status',
        'git -C . --no-pager --no-optional-locks diff --stat',
        'git -C. log -n 5',
        'git branch -a',
        'git branch --list "feat/*"',
        'git tag --sort=-creatordate',
        'git tag -l "v*"',
        'git stash list',
        'git stash show -p',
        'git worktree list',
        'git reflog show -n 5',
        'git remote -v',
        'git remote get-url origin',
        'git config --get user.name',
        'git config --list',
        'git config --global core.excludesfile',
        'git --version',
        'Remove-Item .agent/STATE.md',
        'Remove-Item -Force -LiteralPath .agent/STATE.md',
        'rm -f .agent/STATE.md',
        'mkdir .agent',
        'New-Item -ItemType Directory -Force -Path .agent',
        'New-Item -Path . -Name .agent',
        'node "$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"',
        'node --check cli/tool-gate.js',
        'node --version',
        'npx jscpd .',
        'npx biome check cli/',
        'npx @biomejs/biome check cli/',
        'npx knip',
        'npx eslint .',
        'npx oxlint .',
        'npm audit',
        'npm audit --json',
        'npm install -g jscpd',
        'ruff check .',
        'cargo clippy',
        './gradlew lintDebug',
        'gh pr view 1',
        'dir 2>$null',
        'dir 2>NUL',
        'ls 2>/dev/null',
        'git status 2>&1',
        'echo hi 1>&2',
        'echo a -> b',
        'echo a => b',
        'echo format',
        'echo dump',
        'Get-Content README.md',
        "git grep '< ARCHITECT >'",
        "Select-String -Pattern 'Remove-Item' install.ps1",
      ]) {
        const res = cmdCall(allowed);
        assert.strictEqual(
          res.decision,
          'allow',
          `Expected Architect run_command to allow: ${allowed} (got: ${res.reason})`,
        );
      }
    },
  );

  runCheck(
    'tool-gate.js: Builder protects SPEC.md/.agent/STATE.md and blocks unsafe git flags',
    () => {
      if (!hasCommand('git')) return 'SKIP';
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-tg-bld-flags-'));
      try {
        runGit(repo, ['init']);
        const bldEnv = { BREWJUNK_ROLE: 'BUILDER' };
        const writeCall = (target) =>
          parseDecision(
            runToolGate(
              {
                cwd: repo,
                toolCall: { name: 'write_file', args: { Path: target } },
              },
              bldEnv,
            ),
          );
        const cmdCall = (cmdLine) =>
          parseDecision(
            runToolGate(
              {
                cwd: repo,
                toolCall: {
                  name: 'run_command',
                  args: { CommandLine: cmdLine },
                },
              },
              bldEnv,
            ),
          );

        assert.strictEqual(
          writeCall(path.join(repo, 'SPEC.md')).decision,
          'deny',
        );
        assert.strictEqual(
          writeCall(path.join(repo, '.agent', 'STATE.md')).decision,
          'deny',
        );
        assert.strictEqual(
          writeCall(path.join(repo, 'src', 'app.js')).decision,
          'allow',
        );
        assert.strictEqual(
          writeCall(path.join(repo, '.agent', 'LAST_RESULT.md')).decision,
          'allow',
        );

        for (const denied of [
          'git push --force',
          'git push -f origin main',
          'git push --force-with-lease',
          'git push origin +main',
          'git push origin +HEAD:main',
          'git push origin :feature',
          'git push --mirror',
          'git push --delete origin feat',
          'git push -d origin feat',
          'git push --prune origin',
          'git --git-dir=.git push origin main',
          'git add . && git commit -m "x"',
          'git add a.txt; git commit -m "x"',
          'git add a.txt || git commit -m "x"',
          'git add a.txt\ngit commit -m "x"',
          'git stage a.txt && git commit -m "x"',
          'git add a.txt & git commit -m "x"',
          'if ($true) { git commit -am x }',
          'if ($true) { git commit -m x }',
          'cd other; git commit -m "x"',
          'bash -c "git add .; git commit -m x"',
          'powershell -Command "git commit -m x"',
          'cmd /c "git push --force"',
          'xargs -I{} git commit -m {}',
          'git --git-dir=.git commit -m "x"',
          'git -c user.name=x commit -m "x"',
          'GIT_DIR=/tmp/.git git commit -m "x"',
          'git commit -a -m "x"',
          'git commit --all -m "x"',
          'git commit -am "x"',
          'git commit ok.js -m "x"',
          'git commit -m "x" ok.js',
          'git commit -m "x" -- ok.js',
          'git commit -o ok.js -m "x"',
          'git commit -i ok.js -m "x"',
          'git commit -p -m "x"',
          'git commit --pathspec-from-file=list.txt -m "x"',
          'git commit --no-verify -m "x"',
          'echo hi > SPEC.md',
          'echo hi >> .agent/STATE.md',
          'Set-Content SPEC.md "x"',
          'Set-Content -Path .agent/STATE.md -Value "x"',
          'echo x | Out-File SPEC.md',
          'Add-Content SPEC.md "x"',
          'echo x | tee .agent/STATE.md',
          'mv tmp.md SPEC.md',
          'mv SPEC.md tmp.md',
          'cp tmp.md SPEC.md',
          'rm SPEC.md',
          'rm .agent/STATE.md',
          'Remove-Item .agent/STATE.md',
        ]) {
          assert.strictEqual(
            cmdCall(denied).decision,
            'deny',
            `Expected Builder run_command to deny: ${denied}`,
          );
        }

        fs.writeFileSync(path.join(repo, 'ok.js'), 'const a = 1;\n', 'utf8');
        runGit(repo, ['add', 'ok.js']);
        for (const allowed of [
          'git commit -m "add clean file"',
          'git commit -m -a',
          'git commit -m "add clean file" 2>&1',
          'git commit --amend --no-edit',
          'git commit -q -v -s -S -m "signed" --author "A <a@b>" --date "now" --trailer "Co: B" --allow-empty',
          'git commit -F msg.txt',
          'git status && git commit -m "x"',
          'git commit -m "x"; git push',
          'git commit -m "x" && git push -u origin main',
          'git push origin main:main',
          'rm .agent/NEXT_TASK.md',
          'Remove-Item .agent/NEXT_TASK.md',
          'Get-Content SPEC.md',
          'echo "hello > SPEC.md"',
          'echo hi > .agent/LAST_RESULT.md',
          'cp SPEC.md backup.md',
          'bash -n install.sh',
        ]) {
          const res = cmdCall(allowed);
          assert.strictEqual(
            res.decision,
            'allow',
            `Expected Builder run_command to allow: ${allowed} (got: ${res.reason})`,
          );
        }
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'tool-gate.js: Builder scans staged secrets across cwd and git -C forms',
    () => {
      if (!hasCommand('git')) return 'SKIP';
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-tg-bld-sec-'));
      try {
        runGit(repo, ['init']);
        const bldEnv = { BREWJUNK_ROLE: 'BUILDER' };
        const cmdCall = (cmdLine, cwd = repo) =>
          parseDecision(
            runToolGate(
              {
                cwd,
                toolCall: {
                  name: 'run_command',
                  args: { CommandLine: cmdLine },
                },
              },
              bldEnv,
            ),
          );

        const fakeAws = `AKIA${'IOSFODNN7EXAMPLE'}`;
        fs.writeFileSync(
          path.join(repo, 'cfg.js'),
          `// header\nconst k = "${fakeAws}";\n`,
          'utf8',
        );
        runGit(repo, ['add', 'cfg.js']);
        const res = cmdCall('git commit -m "add config"');
        assert.strictEqual(res.decision, 'deny');
        assert.ok(
          String(res.reason || '').includes('cfg.js:2'),
          `Expected file:line in deny reason, got: ${res.reason}`,
        );
        assert.ok(
          !String(res.reason || '').includes(fakeAws),
          'Deny reason must never echo raw secret value',
        );

        // Split token literals to avoid self-tripping secret scanners
        const ghToken = `ghp_${'1234567890abcdef1234567890abcdef1234'}`;
        fs.writeFileSync(
          path.join(repo, 'cfg.js'),
          `const t = "${ghToken}";\n`,
          'utf8',
        );
        runGit(repo, ['add', 'cfg.js']);
        const resGh = cmdCall('git commit -m "gh"');
        assert.strictEqual(resGh.decision, 'deny');
        assert.ok(!String(resGh.reason || '').includes(ghToken));

        const resDashC = cmdCall(
          `git -C "${repo}" commit -m "leak"`,
          os.tmpdir(),
        );
        assert.strictEqual(resDashC.decision, 'deny');
        assert.ok(
          String(resDashC.reason || '').includes('cfg.js:1'),
          `Expected file:line in git -C deny reason, got: ${resDashC.reason}`,
        );
        assert.ok(!String(resDashC.reason || '').includes(ghToken));

        const resAttachedDashC = cmdCall(
          `git -C"${repo}" commit -m "leak"`,
          os.tmpdir(),
        );
        assert.strictEqual(resAttachedDashC.decision, 'deny');
        assert.ok(
          String(resAttachedDashC.reason || '').includes('cfg.js:1'),
          `Expected file:line in attached git -C deny reason, got: ${resAttachedDashC.reason}`,
        );
        assert.ok(!String(resAttachedDashC.reason || '').includes(ghToken));

        runGit(repo, ['reset', '--', 'cfg.js']);

        for (const badName of [
          '.env',
          '.env.local',
          'app.jks',
          'release.keystore',
          'cert.p12',
          'cert.pfx',
          'id_rsa',
          'id_ed25519',
          'id_ecdsa',
        ]) {
          fs.writeFileSync(path.join(repo, badName), 'safe-content\n', 'utf8');
          runGit(repo, ['add', badName]);
          assert.strictEqual(
            cmdCall('git commit -m "bad file"').decision,
            'deny',
            `Expected filename deny for ${badName}`,
          );
          runGit(repo, ['reset', '--', badName]);
        }
        for (const okName of [
          '.env.example',
          '.env.sample',
          '.env.template',
          'id_rsa.pub',
        ]) {
          fs.writeFileSync(path.join(repo, okName), 'FOO=bar\n', 'utf8');
          runGit(repo, ['add', okName]);
          assert.strictEqual(
            cmdCall('git commit -m "template"').decision,
            'allow',
            `Expected filename allow for ${okName}`,
          );
          runGit(repo, ['reset', '--', okName]);
        }

        const secPayloads = [
          [
            'anth.js',
            `const k = "sk-ant-${'api03-1234567890abcdef1234567890'}";\n`,
          ],
          ['gl.js', `const k = "glpat-${'1234567890abcdef1234'}";\n`],
          [
            'aws.ini',
            `aws_secret_access_key = ${'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'}\n`,
          ],
          ['cfg.json', `{"pass${'word'}": "${'supersecret123'}"}\n`],
          ['oauth.js', `const client_${'secret'} = "${'supersecret123'}";\n`],
        ];
        for (const [fname, content] of secPayloads) {
          fs.writeFileSync(path.join(repo, fname), content, 'utf8');
          runGit(repo, ['add', fname]);
          assert.strictEqual(
            cmdCall('git commit -m "sec"').decision,
            'deny',
            `Expected secret deny for ${fname}`,
          );
          runGit(repo, ['reset', '--', fname]);
        }

        const u16 = Buffer.concat([
          Buffer.from([0xff, 0xfe]),
          Buffer.from(`const k = "${fakeAws}";\n`, 'utf16le'),
        ]);
        fs.writeFileSync(path.join(repo, 'utf16.txt'), u16);
        runGit(repo, ['add', 'utf16.txt']);
        assert.strictEqual(
          cmdCall('git commit -m "u16"').decision,
          'deny',
          'Expected UTF-16LE NUL secret deny',
        );
        runGit(repo, ['reset', '--', 'utf16.txt']);

        fs.writeFileSync(path.join(repo, '.gitattributes'), '*.dat -diff\n');
        fs.writeFileSync(path.join(repo, 'raw.dat'), `k="${fakeAws}"\n`);
        runGit(repo, ['add', '.gitattributes', 'raw.dat']);
        assert.strictEqual(
          cmdCall('git commit -m "nodiff"').decision,
          'deny',
          'Expected -diff attribute secret deny',
        );
        runGit(repo, ['reset', '--', '.gitattributes', 'raw.dat']);

        fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
        fs.writeFileSync(
          path.join(repo, 'tests', 'auth.test.js'),
          `const pass${'word'} = "${'correct-horse'}";\n`,
          'utf8',
        );
        runGit(repo, ['add', 'tests/auth.test.js']);
        assert.strictEqual(
          cmdCall('git commit -m "test fixture"').decision,
          'allow',
          'Expected test path exemption for generic credential',
        );
        fs.writeFileSync(
          path.join(repo, 'tests', 'auth.test.js'),
          `const k = "${fakeAws}";\n`,
          'utf8',
        );
        runGit(repo, ['add', 'tests/auth.test.js']);
        assert.strictEqual(
          cmdCall('git commit -m "test aws"').decision,
          'deny',
          'Expected specific AWS key in test path to remain denied',
        );

        const nonRepo = fs.mkdtempSync(
          path.join(os.tmpdir(), 'bj-tg-nonrepo-'),
        );
        try {
          assert.strictEqual(
            cmdCall('git commit -m "outside repo"', nonRepo).decision,
            'deny',
            'Expected fail-closed deny outside git repo',
          );
        } finally {
          fs.rmSync(nonRepo, { recursive: true, force: true });
        }
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    },
  );
}

function checkInstallers() {
  console.log('\nGroup 4: Isolated Installer Smoke Checks');
  const psExe = process.platform === 'win32' ? getPowerShellExe() : null;

  runCheck(
    'install.ps1 -Mode Copy (fresh, no-BOM, merge+.bak, idempotent profile, excludesfile, -SkipStatusLine)',
    () => {
      if (!psExe) return 'SKIP';
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ps-'));
      try {
        const profilePath = path.join(
          tmp,
          'ps-profile',
          'Microsoft.PowerShell_profile.ps1',
        );
        const env = cleanChildEnv({
          HOME: tmp,
          USERPROFILE: tmp,
          GIT_CONFIG_GLOBAL: path.join(tmp, '.gitconfig'),
        });
        const gem = path.join(tmp, '.gemini');
        const agyCli = path.join(gem, 'antigravity-cli');
        fs.mkdirSync(agyCli, { recursive: true });
        const legacyFiles = [
          'statusline.js',
          'mode-gate.js',
          'statusline.ps1',
          'statusline.sh',
        ];
        for (const f of legacyFiles) {
          fs.writeFileSync(path.join(agyCli, f), 'legacy\n', 'utf8');
        }
        const script = path.join(ROOT, 'install.ps1');
        let r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-ProfilePath',
            profilePath,
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const brewjunkDir = path.join(agyCli, 'brewjunk');
        const settingsPath = path.join(agyCli, 'settings.json');
        const hooksPath = path.join(gem, 'config', 'hooks.json');
        const stylePath = path.join(gem, 'MY_STYLE.md');
        assert.ok(fs.existsSync(path.join(brewjunkDir, 'statusline.js')));
        assert.ok(fs.existsSync(path.join(brewjunkDir, 'mode-gate.js')));
        assert.ok(fs.existsSync(path.join(brewjunkDir, 'tool-gate.js')));
        assert.ok(fs.existsSync(path.join(brewjunkDir, 'turn-timer.js')));
        assert.ok(fs.existsSync(path.join(brewjunkDir, 'worktree-hash.js')));
        for (const f of legacyFiles) {
          assert.ok(
            !fs.existsSync(path.join(agyCli, f)),
            `Expected legacy flat file removed: ${f}`,
          );
        }
        assert.ok(fs.existsSync(settingsPath));
        assert.ok(fs.existsSync(hooksPath));
        assert.ok(fs.existsSync(stylePath));
        assert.ok(
          fs.existsSync(profilePath),
          'Expected $PROFILE to be auto-created',
        );

        for (const jp of [settingsPath, hooksPath]) {
          const rawBuf = fs.readFileSync(jp);
          assert.ok(
            !(rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf),
            `Unexpected UTF-8 BOM in ${jp}`,
          );
        }
        const settings1 = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        const hooks1 = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
        assert.ok(
          settings1.statusLine.command.includes(
            path.join(brewjunkDir, 'statusline.js'),
          ) && !settings1.statusLine.command.includes('~'),
        );
        assert.strictEqual(
          hooks1['brewjunk-mode-gate'].PreInvocation.length,
          1,
        );
        assert.ok(
          hooks1['brewjunk-mode-gate'].PreInvocation[0].command.includes(
            path.join(brewjunkDir, 'mode-gate.js'),
          ) &&
            !hooks1['brewjunk-mode-gate'].PreInvocation[0].command.includes(
              '~',
            ),
        );
        assert.strictEqual(hooks1['brewjunk-tool-gate'].PreToolUse.length, 1);
        assert.strictEqual(
          hooks1['brewjunk-tool-gate'].PreToolUse[0].matcher,
          'write_file|edit_file|run_command|manage_task',
        );
        assert.strictEqual(
          hooks1['brewjunk-tool-gate'].PreToolUse[0].hooks.length,
          1,
        );
        assert.strictEqual(
          hooks1['brewjunk-tool-gate'].PreToolUse[0].hooks[0].timeout,
          5,
        );
        assert.ok(
          hooks1['brewjunk-tool-gate'].PreToolUse[0].hooks[0].command.includes(
            path.join(brewjunkDir, 'tool-gate.js'),
          ) &&
            !hooks1[
              'brewjunk-tool-gate'
            ].PreToolUse[0].hooks[0].command.includes('~'),
        );
        assert.strictEqual(hooks1['brewjunk-turn-timer'].Stop.length, 1);
        assert.strictEqual(hooks1['brewjunk-turn-timer'].Stop[0].timeout, 5);
        assert.ok(
          hooks1['brewjunk-turn-timer'].Stop[0].command.includes(
            path.join(brewjunkDir, 'turn-timer.js'),
          ) && !hooks1['brewjunk-turn-timer'].Stop[0].command.includes('~'),
        );
        assert.ok(
          fs
            .readFileSync(
              path.join(gem, 'config', 'agents', 'architect', 'agent.md'),
              'utf8',
            )
            .includes('commandExecutionPolicy: auto'),
        );
        assert.ok(
          fs
            .readFileSync(
              path.join(gem, 'config', 'agents', 'builder', 'agent.md'),
              'utf8',
            )
            .includes('commandExecutionPolicy: auto'),
        );
        assert.ok(
          fs.readFileSync(profilePath, 'utf8').includes('profile-helpers.ps1'),
        );
        assert.ok(
          fs
            .readFileSync(path.join(tmp, '.gitignore_global'), 'utf8')
            .includes('.agent/'),
        );

        fs.writeFileSync(settingsPath, JSON.stringify({ keepMe: 123 }), 'utf8');
        fs.writeFileSync(hooksPath, JSON.stringify({ keepHook: true }), 'utf8');
        fs.writeFileSync(stylePath, 'CUSTOM STYLE\n', 'utf8');
        fs.appendFileSync(profilePath, '# KEEP USER PROFILE LINE\r\n', 'utf8');
        r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-ProfilePath',
            profilePath,
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        assert.ok(fs.existsSync(`${settingsPath}.bak`));
        assert.ok(fs.existsSync(`${hooksPath}.bak`));
        assert.strictEqual(
          JSON.parse(fs.readFileSync(settingsPath, 'utf8')).keepMe,
          123,
        );
        const hooks2 = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
        assert.strictEqual(hooks2.keepHook, true);
        assert.strictEqual(
          hooks2['brewjunk-mode-gate'].PreInvocation.length,
          1,
          'Duplicate PreInvocation hook entry',
        );
        assert.strictEqual(
          hooks2['brewjunk-tool-gate'].PreToolUse.length,
          1,
          'Duplicate PreToolUse hook entry',
        );
        assert.strictEqual(
          hooks2['brewjunk-turn-timer'].Stop.length,
          1,
          'Duplicate Stop hook entry',
        );
        assert.strictEqual(
          fs.readFileSync(stylePath, 'utf8'),
          'CUSTOM STYLE\n',
        );
        const profAfter = fs.readFileSync(profilePath, 'utf8');
        assert.strictEqual(
          (profAfter.match(/profile-helpers\.ps1/g) || []).length,
          1,
          'Duplicate profile-helpers.ps1 line',
        );
        assert.ok(profAfter.includes('# KEEP USER PROFILE LINE'));

        // Verify existing core.excludesfile with ~/ expansion
        const tmpExcl = path.join(tmp, 'excl');
        fs.mkdirSync(tmpExcl);
        const exclGitConfig = path.join(tmpExcl, '.gitconfig');
        fs.writeFileSync(
          exclGitConfig,
          '[core]\n\texcludesfile = ~/custom-git/ignore\n',
          'utf8',
        );
        const envExcl = {
          ...env,
          HOME: tmpExcl,
          USERPROFILE: tmpExcl,
          GIT_CONFIG_GLOBAL: exclGitConfig,
        };
        r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-SkipStatusLine',
            '-SkipProfile',
          ],
          { env: envExcl, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const expandedIgnore = path.join(tmpExcl, 'custom-git', 'ignore');
        assert.ok(
          fs.existsSync(expandedIgnore),
          'Expected ~/ core.excludesfile to be expanded and created',
        );
        assert.ok(fs.readFileSync(expandedIgnore, 'utf8').includes('.agent/'));
        assert.ok(
          fs.existsSync(
            path.join(
              tmpExcl,
              '.gemini',
              'antigravity-cli',
              'brewjunk',
              'worktree-hash.js',
            ),
          ),
          'Expected brewjunk/worktree-hash.js even with -SkipStatusLine',
        );
        assert.ok(
          !fs.existsSync(
            path.join(tmpExcl, '.gemini', 'antigravity-cli', 'settings.json'),
          ),
        );
        assert.ok(
          !fs.existsSync(path.join(tmpExcl, '.gemini', 'config', 'hooks.json')),
        );
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'install.ps1 -Mode Junction -CleanLegacy (dangling junctions, source intact)',
    () => {
      if (!psExe) return 'SKIP';
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ps-junc-'));
      try {
        const repoCopy = path.join(tmp, 'repo');
        fs.mkdirSync(repoCopy, { recursive: true });
        for (const item of [
          'install.ps1',
          'MY_STYLE.example.md',
          'skills',
          'agents',
          'cli',
        ]) {
          fs.cpSync(path.join(ROOT, item), path.join(repoCopy, item), {
            recursive: true,
          });
        }
        const sourceSkillCount = fs
          .readdirSync(path.join(repoCopy, 'skills'), { withFileTypes: true })
          .filter((d) => d.isDirectory()).length;
        const fakeHome = path.join(tmp, 'home');
        const dstSkills = path.join(fakeHome, '.gemini', 'skills');
        fs.mkdirSync(dstSkills, { recursive: true });
        const env = cleanChildEnv({
          HOME: fakeHome,
          USERPROFILE: fakeHome,
          GIT_CONFIG_GLOBAL: path.join(fakeHome, '.gitconfig'),
        });
        const script = path.join(repoCopy, 'install.ps1');

        // Create dangling junctions for a legacy skill and an active skill
        const goneLegacy = path.join(tmp, 'gone-legacy');
        const goneBuild = path.join(tmp, 'gone-build');
        fs.mkdirSync(goneLegacy);
        fs.mkdirSync(goneBuild);
        const mkJunc = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-Command',
            `New-Item -ItemType Junction -Path '${path.join(dstSkills, 'architect')}' -Target '${goneLegacy}' | Out-Null; New-Item -ItemType Junction -Path '${path.join(dstSkills, 'build')}' -Target '${goneBuild}' | Out-Null`,
          ],
          { encoding: 'utf8' },
        );
        assert.strictEqual(mkJunc.status, 0, mkJunc.stderr || mkJunc.stdout);
        fs.rmSync(goneLegacy, { recursive: true, force: true });
        fs.rmSync(goneBuild, { recursive: true, force: true });
        fs.writeFileSync(path.join(dstSkills, 'README.md'), 'stray\n', 'utf8');

        const r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Junction',
            '-CleanLegacy',
            '-SkipStatusLine',
            '-SkipProfile',
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        assert.ok(
          !fs.existsSync(path.join(dstSkills, 'architect')),
          'Expected dangling legacy junction removed',
        );
        assert.ok(
          !fs.existsSync(path.join(dstSkills, 'README.md')),
          'Expected stray skills/README.md removed',
        );
        const legacyProbe = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-Command',
            `if (Get-Item -LiteralPath '${path.join(dstSkills, 'architect')}' -Force -ErrorAction SilentlyContinue) { exit 1 }`,
          ],
          { encoding: 'utf8' },
        );
        assert.strictEqual(
          legacyProbe.status,
          0,
          'Expected dangling legacy junction reparse point deleted',
        );
        assert.ok(
          fs.existsSync(path.join(dstSkills, 'build', 'SKILL.md')),
          'Expected build skill reinstalled after dangling junction',
        );
        const afterSourceCount = fs
          .readdirSync(path.join(repoCopy, 'skills'), { withFileTypes: true })
          .filter((d) => d.isDirectory()).length;
        assert.strictEqual(
          afterSourceCount,
          sourceSkillCount,
          'Expected source skills intact',
        );
        assert.ok(
          fs.existsSync(path.join(repoCopy, 'skills', 'build', 'SKILL.md')),
          'Expected source build/SKILL.md intact',
        );
        // Remove junction links safely before rmSync
        cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-Command',
            `Get-ChildItem -LiteralPath '${path.join(fakeHome, '.gemini')}' -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint } | ForEach-Object { [IO.Directory]::Delete($_.FullName) }`,
          ],
          { encoding: 'utf8' },
        );
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'install.ps1 H6 (custom real skill dir backed up, .brewjunk-managed written)',
    () => {
      if (!psExe) return 'SKIP';
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ps-h6-'));
      try {
        const dstSkills = path.join(tmp, '.gemini', 'skills');
        const customDir = path.join(dstSkills, 'build');
        const unmanagedLegacy = path.join(dstSkills, 'review');
        fs.mkdirSync(customDir, { recursive: true });
        fs.mkdirSync(unmanagedLegacy, { recursive: true });
        fs.writeFileSync(
          path.join(customDir, 'custom.txt'),
          'user-owned\n',
          'utf8',
        );
        fs.writeFileSync(
          path.join(unmanagedLegacy, 'notes.txt'),
          'keep-review\n',
          'utf8',
        );
        const env = cleanChildEnv({
          HOME: tmp,
          USERPROFILE: tmp,
          GIT_CONFIG_GLOBAL: path.join(tmp, '.gitconfig'),
        });
        const script = path.join(ROOT, 'install.ps1');
        let r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-CleanLegacy',
            '-SkipStatusLine',
            '-SkipProfile',
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const reviewBaks = fs
          .readdirSync(dstSkills)
          .filter((n) => /^review\.bak-\d{8}-\d{6}(-\d+)?$/.test(n));
        assert.strictEqual(
          reviewBaks.length,
          1,
          `Expected 1 backup dir for unmanaged review/, got: ${reviewBaks.join(', ')}`,
        );
        assert.strictEqual(
          fs.readFileSync(
            path.join(dstSkills, reviewBaks[0], 'notes.txt'),
            'utf8',
          ),
          'keep-review\n',
        );
        const baks = fs
          .readdirSync(dstSkills)
          .filter((n) => /^build\.bak-\d{8}-\d{6}(-\d+)?$/.test(n));
        assert.strictEqual(
          baks.length,
          1,
          `Expected 1 backup dir for unmanaged build/, got: ${baks.join(', ')}`,
        );
        assert.strictEqual(
          fs.readFileSync(path.join(dstSkills, baks[0], 'custom.txt'), 'utf8'),
          'user-owned\n',
        );
        assert.ok(
          fs.existsSync(path.join(dstSkills, 'build', '.brewjunk-managed')),
          'Expected .brewjunk-managed marker in copied skill dir',
        );
        // Reinstall over managed copy dir must not create a second backup
        r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-SkipStatusLine',
            '-SkipProfile',
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const baks2 = fs
          .readdirSync(dstSkills)
          .filter((n) => /^build\.bak-\d{8}-\d{6}(-\d+)?$/.test(n));
        assert.strictEqual(
          baks2.length,
          1,
          `Expected no extra backup on managed reinstall, got: ${baks2.join(', ')}`,
        );
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'install.ps1 M8 (immutable .bak, statusLine.previous, ~/.config/git/ignore, UTF-16 $PROFILE, moved repo)',
    () => {
      if (!psExe) return 'SKIP';
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ps-m8-'));
      try {
        const gem = path.join(tmp, '.gemini');
        const agyCli = path.join(gem, 'antigravity-cli');
        const cfgDir = path.join(gem, 'config');
        const xdgIgnoreDir = path.join(tmp, '.config', 'git');
        const xdgIgnore = path.join(xdgIgnoreDir, 'ignore');
        const gitConfig = path.join(tmp, '.gitconfig');
        const profilePath = path.join(
          tmp,
          'ps-profile',
          'Microsoft.PowerShell_profile.ps1',
        );
        fs.mkdirSync(agyCli, { recursive: true });
        fs.mkdirSync(cfgDir, { recursive: true });
        fs.mkdirSync(xdgIgnoreDir, { recursive: true });
        fs.mkdirSync(path.dirname(profilePath), { recursive: true });

        const settingsPath = path.join(agyCli, 'settings.json');
        const hooksPath = path.join(cfgDir, 'hooks.json');
        fs.writeFileSync(
          settingsPath,
          JSON.stringify({
            orig: 1,
            statusLine: {
              type: 'command',
              command: 'bash ~/dotfiles/statusline.sh',
            },
          }),
          'utf8',
        );
        fs.writeFileSync(hooksPath, JSON.stringify({ origHook: 1 }), 'utf8');
        fs.writeFileSync(xdgIgnore, '*.log\n', 'utf8');
        const utf16Bom = Buffer.from([0xff, 0xfe]);
        const utf16Body = Buffer.from(
          '# USER UTF16 LINE\r\n# . "C:\\commented-out\\cli\\profile-helpers.ps1"\r\n. "C:\\old-location\\cli\\profile-helpers.ps1"\r\n',
          'utf16le',
        );
        fs.writeFileSync(profilePath, Buffer.concat([utf16Bom, utf16Body]));

        const env = cleanChildEnv({
          HOME: tmp,
          USERPROFILE: tmp,
          GIT_CONFIG_GLOBAL: gitConfig,
        });
        const script = path.join(ROOT, 'install.ps1');
        let r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-ProfilePath',
            profilePath,
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);

        const settings1 = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        assert.strictEqual(
          settings1.statusLine.previous?.command,
          'bash ~/dotfiles/statusline.sh',
          'Expected custom statusLine saved to statusLine.previous',
        );
        assert.strictEqual(
          JSON.parse(fs.readFileSync(`${settingsPath}.bak`, 'utf8')).orig,
          1,
        );
        assert.strictEqual(
          JSON.parse(fs.readFileSync(`${hooksPath}.bak`, 'utf8')).origHook,
          1,
        );

        const xdgText = fs.readFileSync(xdgIgnore, 'utf8');
        assert.ok(xdgText.includes('*.log'), 'Expected existing ignore kept');
        assert.ok(
          xdgText.includes('.agent/'),
          'Expected .agent/ appended to ~/.config/git/ignore',
        );
        assert.ok(
          !fs.existsSync(path.join(tmp, '.gitignore_global')),
          'Expected ~/.gitignore_global not created when ~/.config/git/ignore exists',
        );
        const excl = cp.spawnSync(
          'git',
          ['config', '--global', 'core.excludesfile'],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(
          (excl.stdout || '').trim(),
          '',
          'Expected core.excludesfile left unset when ~/.config/git/ignore exists',
        );

        const profBuf = fs.readFileSync(profilePath);
        assert.ok(
          profBuf[0] === 0xff && profBuf[1] === 0xfe,
          'Expected UTF-16 LE BOM preserved in $PROFILE',
        );
        const profText = profBuf.subarray(2).toString('utf16le');
        assert.ok(
          profText.includes('# USER UTF16 LINE'),
          'Expected UTF-16 user line preserved intact',
        );
        assert.ok(
          profText.includes(
            '# . "C:\\commented-out\\cli\\profile-helpers.ps1"',
          ),
          'Expected commented-out profile-helpers.ps1 line untouched',
        );
        assert.ok(
          !profText.includes('old-location'),
          'Expected stale moved-repo path replaced in $PROFILE',
        );
        assert.ok(
          profText.includes(path.join(ROOT, 'cli', 'profile-helpers.ps1')),
          'Expected current repo profile-helpers.ps1 path in $PROFILE',
        );

        // Second run: mutate settings/hooks, verify .bak stays original & previous preserved
        settings1.second = 2;
        fs.writeFileSync(settingsPath, JSON.stringify(settings1), 'utf8');
        fs.writeFileSync(hooksPath, JSON.stringify({ origHook: 2 }), 'utf8');
        r = cp.spawnSync(
          psExe,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            script,
            '-Mode',
            'Copy',
            '-ProfilePath',
            profilePath,
          ],
          { env, encoding: 'utf8' },
        );
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        assert.strictEqual(
          JSON.parse(fs.readFileSync(`${settingsPath}.bak`, 'utf8')).orig,
          1,
          'Expected settings.json.bak to remain immutable',
        );
        assert.strictEqual(
          JSON.parse(fs.readFileSync(`${settingsPath}.bak`, 'utf8')).second,
          undefined,
          'Expected settings.json.bak not overwritten by 2nd run',
        );
        assert.strictEqual(
          JSON.parse(fs.readFileSync(`${hooksPath}.bak`, 'utf8')).origHook,
          1,
          'Expected hooks.json.bak to remain immutable',
        );
        const settings2 = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        assert.strictEqual(
          settings2.statusLine.previous?.command,
          'bash ~/dotfiles/statusline.sh',
          'Expected statusLine.previous preserved across reinstall',
        );
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
  );

  runCheck(
    'install.sh copy (fresh, merge+.bak, idempotent rc, ~/ excludesfile, --skip-status-line)',
    () => {
      if (!hasCommand('bash')) return 'SKIP';
      const bashScript = [
        'set -euo pipefail',
        'REPO="$(pwd)"',
        'TMP="$(mktemp -d /tmp/bj-sh-XXXXXX)"',
        'trap "rm -rf \\"$TMP\\"" EXIT',
        'mkdir -p "$TMP/.gemini/antigravity-cli"',
        'for f in statusline.js mode-gate.js statusline.ps1 statusline.sh; do printf "legacy\\n" > "$TMP/.gemini/antigravity-cli/$f"; done',
        'HOME="$TMP" SHELL="/bin/zsh" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy >/dev/null',
        'test -f "$TMP/.gemini/antigravity-cli/brewjunk/statusline.js"',
        'test -f "$TMP/.gemini/antigravity-cli/brewjunk/mode-gate.js"',
        'test -f "$TMP/.gemini/antigravity-cli/brewjunk/tool-gate.js"',
        'test -f "$TMP/.gemini/antigravity-cli/brewjunk/turn-timer.js"',
        'test -f "$TMP/.gemini/antigravity-cli/brewjunk/worktree-hash.js"',
        'for f in statusline.js mode-gate.js statusline.ps1 statusline.sh; do test ! -e "$TMP/.gemini/antigravity-cli/$f"; done',
        'test -f "$TMP/.gemini/antigravity-cli/settings.json"',
        'test -f "$TMP/.gemini/config/hooks.json"',
        'test -f "$TMP/.gemini/MY_STYLE.md"',
        'test -f "$TMP/.zshrc"',
        'grep -q "profile-helpers.sh" "$TMP/.zshrc"',
        'grep -q "commandExecutionPolicy: auto" "$TMP/.gemini/config/agents/architect/agent.md"',
        'grep -q "commandExecutionPolicy: auto" "$TMP/.gemini/config/agents/builder/agent.md"',
        'HOME="$TMP" node -e \'const fs=require("node:fs"),p=require("node:path");const norm=s=>String(s||"").replace(/\\\\/g,"/");const home=norm(process.env.HOME);const s=JSON.parse(fs.readFileSync(p.join(process.env.HOME,".gemini/antigravity-cli/settings.json"),"utf8"));const h=JSON.parse(fs.readFileSync(p.join(process.env.HOME,".gemini/config/hooks.json"),"utf8"));const sc=norm(s.statusLine?.command);const hc=norm(h["brewjunk-mode-gate"]?.PreInvocation?.[0]?.command);const tg=h["brewjunk-tool-gate"]?.PreToolUse?.[0];const tc=norm(tg?.hooks?.[0]?.command);const tt=h["brewjunk-turn-timer"]?.Stop?.[0];const ttc=norm(tt?.command);if(!sc.includes(home+"/.gemini/antigravity-cli/brewjunk/statusline.js")||sc.includes("~/"))throw new Error("Bad statusLine.command: "+sc+" (expected "+home+")");if(!hc.includes(home+"/.gemini/antigravity-cli/brewjunk/mode-gate.js")||hc.includes("~/"))throw new Error("Bad PreInvocation[0].command: "+hc+" (expected "+home+")");if(tg?.matcher!=="write_file|edit_file|run_command|manage_task"||tg?.hooks?.[0]?.timeout!==5||!tc.includes(home+"/.gemini/antigravity-cli/brewjunk/tool-gate.js")||tc.includes("~/"))throw new Error("Bad PreToolUse entry: "+JSON.stringify(tg));if(tt?.timeout!==5||!ttc.includes(home+"/.gemini/antigravity-cli/brewjunk/turn-timer.js")||ttc.includes("~/"))throw new Error("Bad Stop entry: "+JSON.stringify(tt));\'',
        'grep -q "^\\.agent/$" "$TMP/.gitignore_global"',
        'printf \'{"keepMe":123}\\n\' > "$TMP/.gemini/antigravity-cli/settings.json"',
        'printf \'{"keepHook":true}\\n\' > "$TMP/.gemini/config/hooks.json"',
        'printf "CUSTOM STYLE\\n" > "$TMP/.gemini/MY_STYLE.md"',
        'printf "# KEEP ZSH LINE\\n" >> "$TMP/.zshrc"',
        'HOME="$TMP" SHELL="/bin/zsh" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy >/dev/null',
        'test -f "$TMP/.gemini/antigravity-cli/settings.json.bak"',
        'test -f "$TMP/.gemini/config/hooks.json.bak"',
        'grep -q \'"keepMe": 123\' "$TMP/.gemini/antigravity-cli/settings.json"',
        'grep -q \'"keepHook": true\' "$TMP/.gemini/config/hooks.json"',
        'grep -q \'CUSTOM STYLE\' "$TMP/.gemini/MY_STYLE.md"',
        'grep -q \'# KEEP ZSH LINE\' "$TMP/.zshrc"',
        'test "$(grep -c "profile-helpers.sh" "$TMP/.zshrc")" -eq 1',
        'test "$(grep -c "mode-gate.js" "$TMP/.gemini/config/hooks.json")" -eq 1',
        'test "$(grep -c "tool-gate.js" "$TMP/.gemini/config/hooks.json")" -eq 1',
        'test "$(grep -c "turn-timer.js" "$TMP/.gemini/config/hooks.json")" -eq 1',
        'mkdir -p "$TMP/excl"',
        'printf "[core]\\n\\texcludesfile = ~/custom-git/ignore\\n" > "$TMP/excl/.gitconfig"',
        'HOME="$TMP/excl" GIT_CONFIG_GLOBAL="$TMP/excl/.gitconfig" bash "$REPO/install.sh" copy --skip-status-line --skip-profile >/dev/null',
        'test -f "$TMP/excl/custom-git/ignore"',
        'grep -q "^\\.agent/$" "$TMP/excl/custom-git/ignore"',
        'test -f "$TMP/excl/.gemini/antigravity-cli/brewjunk/worktree-hash.js"',
        'test ! -f "$TMP/excl/.gemini/antigravity-cli/settings.json"',
        'test ! -f "$TMP/excl/.gemini/config/hooks.json"',
      ].join('\n');
      const r = cp.spawnSync('bash', ['-s'], {
        cwd: ROOT,
        input: bashScript,
        encoding: 'utf8',
        env: cleanChildEnv(),
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
    },
  );

  runCheck(
    'install.sh H6+M8 (backup unmanaged dir, .brewjunk-managed, immutable .bak, statusLine.previous, ~/.config/git/ignore, moved repo)',
    () => {
      if (!hasCommand('bash')) return 'SKIP';
      const bashScript = [
        'set -euo pipefail',
        'REPO="$(pwd)"',
        'TMP="$(mktemp -d /tmp/bj-sh-hm-XXXXXX)"',
        'trap "rm -rf \\"$TMP\\"" EXIT',
        'mkdir -p "$TMP/.gemini/skills/build" "$TMP/.gemini/skills/review" "$TMP/.gemini/antigravity-cli" "$TMP/.gemini/config" "$TMP/.config/git"',
        'printf "user-owned\\n" > "$TMP/.gemini/skills/build/custom.txt"',
        'printf "keep-review\\n" > "$TMP/.gemini/skills/review/notes.txt"',
        'printf \'{"orig":1,"statusLine":{"type":"command","command":"bash ~/dotfiles/statusline.sh"}}\\n\' > "$TMP/.gemini/antigravity-cli/settings.json"',
        'printf \'{"origHook":1}\\n\' > "$TMP/.gemini/config/hooks.json"',
        'printf "*.log\\n" > "$TMP/.config/git/ignore"',
        'printf "# USER RC LINE\\n# source \\"/commented-out/cli/profile-helpers.sh\\"\\nsource \\"/old-location/cli/profile-helpers.sh\\"\\n" > "$TMP/.bashrc"',
        'HOME="$TMP" SHELL="/bin/bash" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy --clean-legacy >/dev/null',
        'REVIEW_BAK_COUNT="$(find "$TMP/.gemini/skills" -maxdepth 1 -type d -name "review.bak-*" | wc -l | tr -d " ")"',
        'test "$REVIEW_BAK_COUNT" -eq 1',
        'REVIEW_BAK_DIR="$(find "$TMP/.gemini/skills" -maxdepth 1 -type d -name "review.bak-*" | head -n 1)"',
        'grep -q "keep-review" "$REVIEW_BAK_DIR/notes.txt"',
        'BAK_COUNT="$(find "$TMP/.gemini/skills" -maxdepth 1 -type d -name "build.bak-*" | wc -l | tr -d " ")"',
        'test "$BAK_COUNT" -eq 1',
        'BAK_DIR="$(find "$TMP/.gemini/skills" -maxdepth 1 -type d -name "build.bak-*" | head -n 1)"',
        'grep -q "user-owned" "$BAK_DIR/custom.txt"',
        'test -f "$TMP/.gemini/skills/build/.brewjunk-managed"',
        'grep -q "^\\.agent/$" "$TMP/.config/git/ignore"',
        'grep -q "^\\*\\.log$" "$TMP/.config/git/ignore"',
        'test ! -e "$TMP/.gitignore_global"',
        'test -z "$(GIT_CONFIG_GLOBAL="$TMP/.gitconfig" git config --global core.excludesfile 2>/dev/null || true)"',
        'grep -q "# USER RC LINE" "$TMP/.bashrc"',
        'grep -q "# source \\"/commented-out/cli/profile-helpers.sh\\"" "$TMP/.bashrc"',
        '! grep -q "old-location" "$TMP/.bashrc"',
        'grep -q "cli/profile-helpers.sh" "$TMP/.bashrc"',
        'HOME="$TMP" node -e \'const fs=require("node:fs"),p=require("node:path");const t=process.env.HOME;const s=JSON.parse(fs.readFileSync(p.join(t,".gemini/antigravity-cli/settings.json"),"utf8"));const sb=JSON.parse(fs.readFileSync(p.join(t,".gemini/antigravity-cli/settings.json.bak"),"utf8"));const hb=JSON.parse(fs.readFileSync(p.join(t,".gemini/config/hooks.json.bak"),"utf8"));if(s.statusLine?.previous?.command!=="bash ~/dotfiles/statusline.sh")throw new Error("Missing statusLine.previous");if(sb.orig!==1)throw new Error("Bad settings.json.bak");if(hb.origHook!==1)throw new Error("Bad hooks.json.bak");s.second=2;fs.writeFileSync(p.join(t,".gemini/antigravity-cli/settings.json"),JSON.stringify(s),"utf8");fs.writeFileSync(p.join(t,".gemini/config/hooks.json"),JSON.stringify({origHook:2}),"utf8");\'',
        'HOME="$TMP" SHELL="/bin/bash" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy >/dev/null',
        'BAK_COUNT2="$(find "$TMP/.gemini/skills" -maxdepth 1 -type d -name "build.bak-*" | wc -l | tr -d " ")"',
        'test "$BAK_COUNT2" -eq 1',
        'HOME="$TMP" node -e \'const fs=require("node:fs"),p=require("node:path");const t=process.env.HOME;const s=JSON.parse(fs.readFileSync(p.join(t,".gemini/antigravity-cli/settings.json"),"utf8"));const sb=JSON.parse(fs.readFileSync(p.join(t,".gemini/antigravity-cli/settings.json.bak"),"utf8"));const hb=JSON.parse(fs.readFileSync(p.join(t,".gemini/config/hooks.json.bak"),"utf8"));if(s.statusLine?.previous?.command!=="bash ~/dotfiles/statusline.sh")throw new Error("Lost statusLine.previous");if(sb.orig!==1||sb.second!==undefined)throw new Error("settings.json.bak overwritten");if(hb.origHook!==1)throw new Error("hooks.json.bak overwritten");\'',
      ].join('\n');
      const r = cp.spawnSync('bash', ['-s'], {
        cwd: ROOT,
        input: bashScript,
        encoding: 'utf8',
        env: cleanChildEnv(),
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
    },
  );

  runCheck(
    'install.sh symlink --clean-legacy (probe ln -s, dangling symlinks, source intact)',
    () => {
      if (!hasCommand('bash')) return 'SKIP';
      const bashScript = [
        'set -euo pipefail',
        'REPO="$(pwd)"',
        'TMP="$(mktemp -d /tmp/bj-sh-sym-XXXXXX)"',
        'trap "rm -rf \\"$TMP\\"" EXIT',
        'mkdir -p "$TMP/probe-target"',
        'if ! ln -s "$TMP/probe-target" "$TMP/probe-link" 2>/dev/null || [[ ! -L "$TMP/probe-link" ]]; then',
        '  echo "BJ_SKIP_SYMLINK"',
        '  exit 0',
        'fi',
        'mkdir -p "$TMP/repo" "$TMP/home/.gemini/skills"',
        'cp -R "$REPO/install.sh" "$REPO/MY_STYLE.example.md" "$REPO/skills" "$REPO/agents" "$REPO/cli" "$TMP/repo/"',
        'SRC_COUNT="$(find "$TMP/repo/skills" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d " ")"',
        'ln -s "$TMP/gone-legacy" "$TMP/home/.gemini/skills/architect"',
        'ln -s "$TMP/gone-build" "$TMP/home/.gemini/skills/build"',
        'printf "stray\\n" > "$TMP/home/.gemini/skills/README.md"',
        'HOME="$TMP/home" GIT_CONFIG_GLOBAL="$TMP/home/.gitconfig" bash "$TMP/repo/install.sh" symlink --clean-legacy --skip-status-line --skip-profile >/dev/null',
        'test ! -L "$TMP/home/.gemini/skills/architect"',
        'test ! -e "$TMP/home/.gemini/skills/architect"',
        'test ! -e "$TMP/home/.gemini/skills/README.md"',
        'test -L "$TMP/home/.gemini/skills/build"',
        'test -f "$TMP/home/.gemini/skills/build/SKILL.md"',
        'AFTER_COUNT="$(find "$TMP/repo/skills" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d " ")"',
        'test "$AFTER_COUNT" -eq "$SRC_COUNT"',
        'test -f "$TMP/repo/skills/build/SKILL.md"',
      ].join('\n');
      const r = cp.spawnSync('bash', ['-s'], {
        cwd: ROOT,
        input: bashScript,
        encoding: 'utf8',
        env: cleanChildEnv(),
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
      if ((r.stdout || '').includes('BJ_SKIP_SYMLINK')) return 'SKIP';
    },
  );
}

function makeFakeAgyScript(dir) {
  const fakePath = path.join(dir, 'fake-agy.js');
  const code = `'use strict';
const fs = require('node:fs');
const path = require('node:path');

const scenario = process.env.FAKE_SCENARIO || 'pass';
const callLog = process.env.FAKE_CALL_LOG || '';
const args = process.argv.slice(2);
const settingsArg = args.find((a) => a.startsWith('--settings='));
const settingsPath = settingsArg ? settingsArg.slice('--settings='.length) : '';
let settingsJson = null;
if (settingsPath && fs.existsSync(settingsPath)) {
  try {
    settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (_) {}
}
const envBrewjunkKeys = Object.keys(process.env).filter((k) =>
  k.startsWith('BREWJUNK_'),
);
const lockPresent = fs.existsSync(
  path.join(process.cwd(), '.agent', 'INSPECT.lock'),
);
const isFallbackModel = args.includes('--model=gemini-4-neon-high');

const rec = {
  args,
  envBrewjunkKeys,
  settingsJson,
  lockPresent,
  turns: [],
};
const saveLog = () => {
  if (!callLog) return;
  let arr = [];
  if (fs.existsSync(callLog)) {
    try {
      arr = JSON.parse(fs.readFileSync(callLog, 'utf8'));
    } catch (_) {}
  }
  arr.push(rec);
  fs.writeFileSync(callLog, JSON.stringify(arr, null, 2), 'utf8');
};

if (scenario === 'nonzero') {
  saveLog();
  process.stderr.write('fake agy boom\\n');
  process.exit(7);
}
if (scenario === 'quota-stderr-then-pass' && !isFallbackModel) {
  saveLog();
  process.stderr.write('HTTP 429 Too Many Requests\\n');
  process.exit(7);
}
if (scenario === 'hang') {
  saveLog();
  setTimeout(() => process.exit(0), 15000);
  return;
}

let buf = '';
let turn = 0;
let turn2ResultEmitted = false;
const emit = (obj) => process.stdout.write(JSON.stringify(obj) + '\\n');

process.stdin.setEncoding('utf8');
process.stdin.on('end', () => {
  if (
    scenario === 'print-timeout' ||
    scenario === 'error-result' ||
    scenario === 'quota-stream-then-pass' ||
    scenario === 'quota-then-fallback-fail'
  ) {
    process.exit(0);
  }
  if (!turn2ResultEmitted) {
    process.stderr.write('stdin closed before turn 2 result\\n');
    process.exit(8);
  }
  process.exit(0);
});
process.stdin.on('data', (chunk) => {
  buf += chunk;
  const lines = buf.split('\\n');
  buf = lines.pop();
  for (const line of lines) {
    if (!line.trim()) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch (_) {
      process.stderr.write('invalid stdin json\\n');
      process.exit(9);
    }
    if (msg.event !== 'user' || typeof msg.message?.content !== 'string') {
      process.stderr.write('invalid agy user event\\n');
      process.exit(9);
    }
    turn += 1;
    const text = msg.message.content;
    rec.turns.push({ turn, text });
    if (turn === 1) {
      if (scenario === 'forbidden-cmd') {
        emit({
          event: 'step_update',
          step_update: {
            step_type: 'tool',
            tool_name: 'run_command',
            tool_info: { args: { CommandLine: 'echo hi' } },
          },
        });
      } else if (scenario === 'forbidden-plan-read') {
        emit({
          event: 'step_update',
          step_update: {
            step_type: 'tool',
            tool_name: 'read_file',
            args: { Path: '.agent/NEXT_TASK.md' },
          },
        });
      } else if (scenario === 'forbidden-plan-read-case') {
        emit({
          event: 'step_update',
          step_update: {
            step_type: 'tool',
            tool_name: 'read_file',
            tool_info: { args: { Path: 'spec.md' } },
          },
        });
      } else if (scenario === 'mutate-repo') {
        fs.writeFileSync(path.join(process.cwd(), 'src.js'), 'mutated!\\n');
      } else if (scenario === 'print-timeout') {
        saveLog();
        emit({
          event: 'result',
          result: {
            status: 'SUCCESS',
            finished_reason: 'print_timeout',
            response: 'timed out',
            usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
          },
        });
        process.exit(0);
      } else if (
        (scenario === 'quota-stream-then-pass' ||
          scenario === 'quota-then-fallback-fail') &&
        !isFallbackModel
      ) {
        saveLog();
        emit({
          event: 'error',
          error: {
            message:
              scenario === 'quota-stream-then-pass'
                ? 'RESOURCE_EXHAUSTED: quota exceeded'
                : '5-hour usage limit reached',
          },
        });
        process.exit(0);
      } else if (scenario === 'quota-then-fallback-fail' && isFallbackModel) {
        saveLog();
        emit({
          event: 'result',
          result: {
            status: 'ERROR',
            error: 'fallback boom',
            usage: { input_tokens: 30, output_tokens: 5, total_tokens: 35 },
          },
        });
        process.exit(0);
      } else {
        // Harmless non-tool step_update must be ignored by audit
        emit({
          event: 'step_update',
          step_update: {
            step_type: 'thinking',
            text: 'Checking standards blind to spec.',
          },
        });
      }
      emit({
        event: 'message',
        message: { content: '## Standards\\n- None.' },
      });
      emit({
        event: 'result',
        result: {
          status: 'SUCCESS',
          finished_reason: 'end_turn',
          usage: { input_tokens: 100, output_tokens: 25, total_tokens: 125 },
        },
      });
    } else if (turn === 2) {
      let body = '';
      if (scenario === 'malformed-json') {
        body = '## Spec\\nNot valid JSON verdict here.';
      } else if (scenario === 'empty-fix') {
        body = '## Spec\\n\`\`\`json\\n{"verdict":"FIX","findings":[]}\\n\`\`\`';
      } else if (scenario === 'fix') {
        body =
          '## Spec\\n\`\`\`json\\n' +
          JSON.stringify({
            verdict: 'FIX',
            findings: [
              {
                axis: 'spec',
                severity: 'FIX',
                location: 'src.js:1',
                rule: 'Missing behavior',
                message: 'Return 42 instead of 1',
              },
            ],
          }) +
          '\\n\`\`\`';
      } else if (scenario === 'error-result') {
        saveLog();
        emit({
          event: 'result',
          result: {
            status: 'ERROR',
            error: 'upstream failure',
            usage: { input_tokens: 50, output_tokens: 10, total_tokens: 60 },
          },
        });
        process.exit(0);
      } else {
        body =
          '## Spec\\nAll good.\\n\`\`\`json\\n' +
          JSON.stringify({ verdict: 'PASS', findings: [] }) +
          '\\n\`\`\`';
      }
      saveLog();
      if (scenario === 'fix') {
        emit({
          event: 'message',
          message: { content: [{ type: 'text', text: body }] },
        });
      } else {
        emit({
          event: 'message',
          message: { content: body },
        });
      }
      turn2ResultEmitted = true;
      emit({
        event: 'result',
        result: {
          status: 'SUCCESS',
          finished_reason: 'end_turn',
          usage: { input_tokens: 120, output_tokens: 30, total_tokens: 150 },
        },
      });
      setTimeout(() => {
        process.stderr.write('controller never closed stdin after turn 2 result\\n');
        process.exit(10);
      }, 3000);
    }
  }
});
`;
  fs.writeFileSync(fakePath, code, 'utf8');
  return fakePath;
}

function checkRunInspect() {
  console.log('\nGroup 3b: Auto-Inspect Controller (cli/run-inspect.js)');
  if (!hasCommand('git')) {
    runCheck('run-inspect.js suite (requires git)', () => 'SKIP');
    return;
  }
  const inspectJs = path.join(ROOT, 'cli', 'run-inspect.js');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ri-'));
  const fakeAgy = makeFakeAgyScript(tmpRoot);

  const initRepo = (opts = {}) => {
    const repo = fs.mkdtempSync(path.join(tmpRoot, 'repo-'));
    const git = (args) => {
      const r = cp.spawnSync('git', args, {
        cwd: repo,
        encoding: 'utf8',
        env: cleanChildEnv({
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.com',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.com',
        }),
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
      return r.stdout;
    };
    git(['init']);
    fs.mkdirSync(path.join(repo, '.agent'), { recursive: true });
    fs.writeFileSync(
      path.join(repo, '.agent', 'NEXT_TASK.md'),
      '## Job\n#21: Test auto-inspect\n\n## Goal\nMake src.js return 42.\n',
      'utf8',
    );
    if (!opts.unborn) {
      fs.writeFileSync(path.join(repo, 'src.js'), 'console.log(1);\n', 'utf8');
      git(['add', 'src.js']);
      git(['commit', '-m', 'init']);
    }
    return repo;
  };

  const runInspect = (repo, scenario, extraEnv = {}) => {
    const callLog = path.join(repo, '.agent', 'fake-calls.json');
    const r = cp.spawnSync(process.execPath, [inspectJs], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanChildEnv({
        BREWJUNK_ROLE: 'BUILDER',
        BREWJUNK_TAB_ID: 'tab-ri',
        BREWJUNK_MODEL: 'gemini-helium-high',
        BREWJUNK_AGY_BIN: fakeAgy,
        FAKE_SCENARIO: scenario,
        FAKE_CALL_LOG: callLog,
        ...extraEnv,
      }),
    });
    const calls = fs.existsSync(callLog)
      ? JSON.parse(fs.readFileSync(callLog, 'utf8'))
      : [];
    const reportPath = path.join(repo, '.agent', 'LAST_INSPECT.md');
    const report = fs.existsSync(reportPath)
      ? fs.readFileSync(reportPath, 'utf8')
      : '';
    const statePath = path.join(repo, '.agent', 'INSPECT_STATE.json');
    const state = fs.existsSync(statePath)
      ? JSON.parse(fs.readFileSync(statePath, 'utf8'))
      : null;
    return { r, calls, report, state };
  };

  try {
    runCheck(
      'run-inspect.js: resolveFallbackConfig & isQuotaError contracts',
      () => {
        const inspectMod = require(inspectJs);
        assert.strictEqual(
          typeof inspectMod.resolveFallbackConfig,
          'function',
          'resolveFallbackConfig must be exported',
        );
        assert.strictEqual(
          typeof inspectMod.isQuotaError,
          'function',
          'isQuotaError must be exported',
        );

        // undefined -> default fallback
        assert.deepStrictEqual(
          inspectMod.resolveFallbackConfig('claude-opus-5-5-medium', {}),
          { model: 'gemini-4-neon-high', minTimeoutS: 300 },
        );
        // "" -> disabled (must NOT fall back to default)
        assert.strictEqual(
          inspectMod.resolveFallbackConfig('claude-opus-5-5-medium', {
            BREWJUNK_INSPECT_FALLBACK_MODEL: '',
          }),
          null,
        );
        // case-insensitive "none" -> disabled
        assert.strictEqual(
          inspectMod.resolveFallbackConfig('claude-opus-5-5-medium', {
            BREWJUNK_INSPECT_FALLBACK_MODEL: 'NoNe',
          }),
          null,
        );
        // whitespace-only -> disabled
        assert.strictEqual(
          inspectMod.resolveFallbackConfig('claude-opus-5-5-medium', {
            BREWJUNK_INSPECT_FALLBACK_MODEL: '   ',
          }),
          null,
        );
        // equal to primary -> disabled
        assert.strictEqual(
          inspectMod.resolveFallbackConfig('gemini-4-neon-high', {}),
          null,
        );
        assert.strictEqual(
          inspectMod.resolveFallbackConfig('custom-model', {
            BREWJUNK_INSPECT_FALLBACK_MODEL: 'custom-model',
          }),
          null,
        );
        // custom fallback
        assert.deepStrictEqual(
          inspectMod.resolveFallbackConfig('claude-opus-5-5-medium', {
            BREWJUNK_INSPECT_FALLBACK_MODEL: 'gemini-custom',
          }),
          { model: 'gemini-custom', minTimeoutS: 300 },
        );

        // isQuotaError positive cases
        for (const msg of [
          'RESOURCE_EXHAUSTED: no credits',
          'Quota exceeded for metric',
          'HTTP 429 Too Many Requests',
          'rate_limit_error',
          'Rate Limit reached',
          '5-hour third-party usage limit reached',
          'usage-limit hit',
          'model at capacity right now',
        ]) {
          assert.strictEqual(
            inspectMod.isQuotaError(msg),
            true,
            `Expected quota match for: ${msg}`,
          );
        }
        // isQuotaError negative cases
        for (const msg of [
          '',
          'exit code 14290',
          'upstream failure',
          'print_timeout',
          'forbidden tool call',
          'malformed JSON verdict',
          'syntax error on line 42',
        ]) {
          assert.strictEqual(
            inspectMod.isQuotaError(msg),
            false,
            `Expected NO quota match for: ${msg}`,
          );
        }
      },
    );

    runCheck(
      'run-inspect.js: PASS (2-turn blind, scrubbed env, flags, deny settings, tokens)',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(42);\n',
          'utf8',
        );
        const { r, calls, report, state } = runInspect(repo, 'pass');
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        assert.strictEqual(calls.length, 1);
        const c = calls[0];
        assert.deepStrictEqual(
          c.envBrewjunkKeys,
          [],
          'BREWJUNK_* env vars must be scrubbed from child agy',
        );
        assert.ok(c.args.includes('--agent=inspector'));
        assert.ok(c.args.includes('--model=claude-opus-5-5-medium'));
        assert.ok(c.args.includes('--print-timeout=240s'));
        assert.ok(c.args.includes('--no-server'));
        assert.ok(c.args.includes('--disable-slash-commands'));
        assert.ok(
          !c.args.some((a) => a.includes('--json-schema')),
          'Must NOT pass --json-schema',
        );
        const deny = c.settingsJson?.permissions?.deny || [];
        for (const pat of [
          'command(*)',
          'write_file(*)',
          'manage_task(*)',
          'mcp(*)',
          'read_url(*)',
          'execute_url(*)',
        ]) {
          assert.ok(deny.includes(pat), `Missing deny rule: ${pat}`);
        }
        assert.ok(
          deny.some((p) => p.includes('SPEC.md')) &&
            deny.some((p) => p.includes('.agent')),
          'Missing planning-file read_file deny rules',
        );
        const posixRepo = repo.replace(/\\/g, '/').replace(/\/+$/, '');
        const winRepo = repo.replace(/\//g, '\\').replace(/\\+$/, '');
        assert.ok(
          deny.includes(`read_file(${posixRepo}/SPEC.md)`) &&
            deny.includes(`read_file(${winRepo}\\SPEC.md)`) &&
            deny.includes(`read_file(${posixRepo}/.agent/*)`) &&
            deny.includes(`read_file(${winRepo}\\.agent\\*)`),
          `Missing concrete repoRoot-anchored deny rules in: ${JSON.stringify(deny)}`,
        );
        assert.strictEqual(c.turns.length, 2);
        assert.ok(
          !c.turns[0].text.includes('Make src.js return 42'),
          'Turn 1 must be blind to NEXT_TASK.md',
        );
        assert.ok(
          c.turns[1].text.includes('Make src.js return 42'),
          'Turn 2 must include NEXT_TASK.md',
        );
        assert.ok(report.includes('Status: PASS'));
        assert.ok(report.includes('in=220') && report.includes('out=55'));
        assert.strictEqual(state.attempts, 1);
      },
    );

    runCheck(
      'run-inspect.js: FIX pass 1 -> stall (unchanged hash) -> edit -> FIX pass 2 CAP',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const p1 = runInspect(repo, 'fix');
        assert.strictEqual(p1.r.status, 1, p1.r.stderr || p1.r.stdout);
        assert.ok(p1.report.includes('Status: FIX'));
        assert.ok(p1.report.includes('Return 42 instead of 1'));
        assert.strictEqual(p1.state.attempts, 1);
        assert.strictEqual(p1.calls.length, 1);

        // Unchanged hash -> STALL (exit 3, 0 new LLM calls)
        const stall = runInspect(repo, 'pass');
        assert.strictEqual(stall.r.status, 3, stall.r.stderr || stall.r.stdout);
        assert.ok(stall.report.includes('Status: STALL'));
        assert.strictEqual(stall.calls.length, 1);

        // Edit file -> Pass 2 FIX -> CAP (exit 3, attempts=2)
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(3);\n',
          'utf8',
        );
        const p2 = runInspect(repo, 'fix');
        assert.strictEqual(p2.r.status, 3, p2.r.stderr || p2.r.stdout);
        assert.ok(p2.report.includes('Status: CAP'));
        assert.strictEqual(p2.state.attempts, 2);
        assert.strictEqual(p2.calls.length, 2);

        // Third run -> CAP with 0 new LLM calls
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(4);\n',
          'utf8',
        );
        const p3 = runInspect(repo, 'pass');
        assert.strictEqual(p3.r.status, 3);
        assert.strictEqual(p3.calls.length, 2);
      },
    );

    runCheck(
      'run-inspect.js: attempt-counted errors cap at 2 attempts (0 calls on 3rd)',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const e1 = runInspect(repo, 'error-result');
        assert.strictEqual(e1.r.status, 2);
        assert.strictEqual(e1.state.attempts, 1);
        assert.ok(e1.report.includes('Status: ERROR'));
        const e2 = runInspect(repo, 'error-result');
        assert.strictEqual(e2.r.status, 2);
        assert.strictEqual(e2.state.attempts, 2);
        const cap = runInspect(repo, 'pass');
        assert.strictEqual(cap.r.status, 3);
        assert.ok(cap.report.includes('Status: CAP'));
        assert.strictEqual(cap.calls.length, 2);
      },
    );

    runCheck(
      'run-inspect.js: malformed JSON verdict & empty FIX fail closed (exit 2)',
      () => {
        const repo1 = initRepo();
        fs.writeFileSync(
          path.join(repo1, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const m1 = runInspect(repo1, 'malformed-json');
        assert.strictEqual(m1.r.status, 2);
        assert.ok(m1.report.includes('Status: ERROR'));

        const repo2 = initRepo();
        fs.writeFileSync(
          path.join(repo2, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const m2 = runInspect(repo2, 'empty-fix');
        assert.strictEqual(m2.r.status, 2);
        assert.ok(m2.report.includes('Status: ERROR'));
      },
    );

    runCheck(
      'run-inspect.js: print_timeout & Node kill timeout fail closed (exit 2)',
      () => {
        const repo1 = initRepo();
        fs.writeFileSync(
          path.join(repo1, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const t1 = runInspect(repo1, 'print-timeout');
        assert.strictEqual(t1.r.status, 2);
        assert.ok(
          t1.report.includes('Status: ERROR') &&
            t1.report.toLowerCase().includes('timeout'),
        );

        const repo2 = initRepo();
        fs.writeFileSync(
          path.join(repo2, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const t2 = runInspect(repo2, 'hang', {
          BREWJUNK_INSPECT_TIMEOUT_S: '1',
          BREWJUNK_INSPECT_KILL_GRACE_S: '0',
        });
        assert.strictEqual(t2.r.status, 2);
        assert.ok(
          t2.report.includes('Status: ERROR') &&
            t2.report.toLowerCase().includes('timeout'),
        );
      },
    );

    runCheck(
      'run-inspect.js: non-zero child exit never leaks raw exit code (exit 2)',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const res = runInspect(repo, 'nonzero');
        assert.strictEqual(res.r.status, 2);
        assert.ok(res.report.includes('Status: ERROR'));
      },
    );

    runCheck(
      'run-inspect.js: forbidden step_update tool calls fail closed (exit 2)',
      () => {
        const repo1 = initRepo();
        fs.writeFileSync(
          path.join(repo1, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const f1 = runInspect(repo1, 'forbidden-cmd');
        assert.strictEqual(f1.r.status, 2);
        assert.ok(f1.report.toLowerCase().includes('forbidden'));

        const repo2 = initRepo();
        fs.writeFileSync(
          path.join(repo2, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const f2 = runInspect(repo2, 'forbidden-plan-read');
        assert.strictEqual(f2.r.status, 2);
        assert.ok(f2.report.toLowerCase().includes('forbidden'));

        const repo3 = initRepo();
        fs.writeFileSync(
          path.join(repo3, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const f3 = runInspect(repo3, 'forbidden-plan-read-case');
        assert.strictEqual(f3.r.status, 2);
        assert.ok(f3.report.toLowerCase().includes('forbidden'));
      },
    );

    runCheck(
      'run-inspect.js: mid-run worktree hash change fails closed (exit 2)',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const res = runInspect(repo, 'mutate-repo');
        assert.strictEqual(res.r.status, 2);
        assert.ok(res.report.toLowerCase().includes('hash'));
      },
    );

    runCheck('run-inspect.js: active lock blocks; stale lock recovers', () => {
      const repo = initRepo();
      fs.writeFileSync(path.join(repo, 'src.js'), 'console.log(2);\n', 'utf8');
      const lockPath = path.join(repo, '.agent', 'INSPECT.lock');
      fs.writeFileSync(
        lockPath,
        JSON.stringify({ pid: process.pid, createdAt: Date.now() }),
        'utf8',
      );
      const active = runInspect(repo, 'pass');
      assert.strictEqual(active.r.status, 2);
      assert.strictEqual(active.calls.length, 0);
      assert.ok(fs.existsSync(lockPath), 'Active lock must not be deleted');

      // Stale lock (dead PID) recovers cleanly
      fs.writeFileSync(
        lockPath,
        JSON.stringify({ pid: 999999, createdAt: Date.now() - 1000 }),
        'utf8',
      );
      const stale = runInspect(repo, 'pass');
      assert.strictEqual(stale.r.status, 0, stale.r.stderr || stale.r.stdout);
      assert.strictEqual(stale.calls.length, 1);
      assert.ok(
        !fs.existsSync(lockPath),
        'Lock must be cleaned up after completion',
      );
    });

    runCheck(
      'run-inspect.js: empty diff & >100 KB diff fail closed with 0 LLM calls',
      () => {
        const repo1 = initRepo();
        const empty = runInspect(repo1, 'pass');
        assert.strictEqual(empty.r.status, 2);
        assert.strictEqual(empty.calls.length, 0);
        assert.ok(empty.report.toLowerCase().includes('empty'));

        const repo2 = initRepo();
        fs.writeFileSync(
          path.join(repo2, 'big.txt'),
          `${'x'.repeat(105 * 1024)}\n`,
          'utf8',
        );
        const big = runInspect(repo2, 'pass');
        assert.strictEqual(big.r.status, 2);
        assert.strictEqual(big.calls.length, 0);
        assert.ok(big.report.includes('100 KB'));
      },
    );

    runCheck(
      'run-inspect.js: unborn repo, binary untracked file & secret pre-scan',
      () => {
        const unborn = initRepo({ unborn: true });
        fs.writeFileSync(
          path.join(unborn, 'hello.js'),
          'console.log(42);\n',
          'utf8',
        );
        const uRes = runInspect(unborn, 'pass');
        assert.strictEqual(uRes.r.status, 0, uRes.r.stderr || uRes.r.stdout);
        assert.ok(uRes.calls[0].turns[0].text.includes('console.log(42)'));

        const binRepo = initRepo();
        fs.writeFileSync(
          path.join(binRepo, 'blob.bin'),
          Buffer.from([0x00, 0x01, 0xff, 0xfe, 0x80]),
        );
        const bRes = runInspect(binRepo, 'pass');
        assert.strictEqual(bRes.r.status, 0, bRes.r.stderr || bRes.r.stdout);
        assert.ok(
          bRes.calls[0].turns[0].text.includes('BINARY FILE') &&
            bRes.calls[0].turns[0].text.includes('blob.bin'),
        );

        const secRepo = initRepo();
        const fakeToken = ['sk', 'ant', 'api03-abcdefghijklmnopqrstuv'].join(
          '-',
        );
        fs.writeFileSync(
          path.join(secRepo, 'leak.js'),
          `const k = "${fakeToken}";\n`,
          'utf8',
        );
        const sRes = runInspect(secRepo, 'pass');
        assert.strictEqual(sRes.r.status, 2);
        assert.strictEqual(sRes.calls.length, 0);
        assert.ok(
          sRes.report.toLowerCase().includes('secret') ||
            sRes.report.toLowerCase().includes('redacted'),
        );
        assert.ok(
          !sRes.report.includes(fakeToken),
          'Report must never leak secret value',
        );
      },
    );

    runCheck(
      'run-inspect.js: quota fallback (stream error & stderr 429) passes on 1/2 with lock held & 300s timeout',
      () => {
        for (const scenario of [
          'quota-stream-then-pass',
          'quota-stderr-then-pass',
        ]) {
          const repo = initRepo();
          fs.writeFileSync(
            path.join(repo, 'src.js'),
            'console.log(42);\n',
            'utf8',
          );
          const { r, calls, report, state } = runInspect(repo, scenario);
          assert.strictEqual(
            r.status,
            0,
            `${scenario}: ${r.stderr || r.stdout}`,
          );
          assert.strictEqual(
            calls.length,
            2,
            `${scenario}: expected 2 agy calls (primary + fallback)`,
          );
          assert.ok(
            calls[0].args.includes('--model=claude-opus-5-5-medium'),
            `${scenario}: primary must use default model`,
          );
          assert.ok(
            calls[1].args.includes('--model=gemini-4-neon-high'),
            `${scenario}: fallback must use gemini-4-neon-high`,
          );
          assert.ok(
            calls[1].args.includes('--print-timeout=300s'),
            `${scenario}: fallback must use --print-timeout=300s`,
          );
          assert.strictEqual(
            calls[0].lockPresent,
            true,
            `${scenario}: lock must be held on primary`,
          );
          assert.strictEqual(
            calls[1].lockPresent,
            true,
            `${scenario}: lock must remain held on fallback`,
          );
          assert.strictEqual(
            state.attempts,
            1,
            `${scenario}: fallback must not increment attempts`,
          );
          const expectedNote =
            'Model: gemini-4-neon-high (fallback from claude-opus-5-5-medium: quota)';
          assert.ok(
            report.includes('Status: PASS') && report.includes(expectedNote),
            `${scenario}: missing model note in report:\n${report}`,
          );
          assert.ok(
            (r.stdout || '').includes(expectedNote),
            `${scenario}: missing model note in stdout:\n${r.stdout}`,
          );
          assert.ok(
            report.includes('in=220') && report.includes('out=55'),
            `${scenario}: expected aggregated token usage`,
          );
        }
      },
    );

    runCheck(
      'run-inspect.js: non-quota errors never fall back (1 call only, exit 2)',
      () => {
        for (const scenario of [
          'print-timeout',
          'malformed-json',
          'forbidden-cmd',
        ]) {
          const repo = initRepo();
          fs.writeFileSync(
            path.join(repo, 'src.js'),
            'console.log(2);\n',
            'utf8',
          );
          const res = runInspect(repo, scenario);
          assert.strictEqual(
            res.r.status,
            2,
            `${scenario}: expected exit 2, got ${res.r.status}`,
          );
          assert.ok(
            res.calls.length <= 1,
            `${scenario}: must NOT fall back (calls=${res.calls.length})`,
          );
          assert.ok(res.report.includes('Status: ERROR'));
        }
      },
    );

    runCheck(
      'run-inspect.js: primary quota + fallback error exits 2 with both errors logged',
      () => {
        const repo = initRepo();
        fs.writeFileSync(
          path.join(repo, 'src.js'),
          'console.log(2);\n',
          'utf8',
        );
        const res = runInspect(repo, 'quota-then-fallback-fail');
        assert.strictEqual(res.r.status, 2);
        assert.strictEqual(res.calls.length, 2);
        assert.strictEqual(res.state.attempts, 1);
        assert.ok(res.report.includes('Status: ERROR'));
        assert.ok(
          res.report.includes('usage limit') &&
            res.report.includes('fallback boom'),
          `Expected both primary & fallback errors in report:\n${res.report}`,
        );
        assert.ok(
          res.report.includes('claude-opus-5-5-medium') &&
            res.report.includes('gemini-4-neon-high'),
          `Expected both model names in report:\n${res.report}`,
        );
      },
    );

    runCheck(
      'run-inspect.js: disabled or equal fallback model runs 1 call only (exit 2)',
      () => {
        const cases = [
          { BREWJUNK_INSPECT_FALLBACK_MODEL: 'none' },
          { BREWJUNK_INSPECT_FALLBACK_MODEL: '' },
          { BREWJUNK_INSPECT_FALLBACK_MODEL: 'claude-opus-5-5-medium' },
        ];
        for (const extraEnv of cases) {
          const repo = initRepo();
          fs.writeFileSync(
            path.join(repo, 'src.js'),
            'console.log(2);\n',
            'utf8',
          );
          const res = runInspect(repo, 'quota-stream-then-pass', extraEnv);
          assert.strictEqual(
            res.r.status,
            2,
            `env=${JSON.stringify(extraEnv)}: expected exit 2`,
          );
          assert.strictEqual(
            res.calls.length,
            1,
            `env=${JSON.stringify(extraEnv)}: expected 1 call only`,
          );
          assert.ok(res.report.includes('Status: ERROR'));
        }
      },
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function checkTurnTimer() {
  console.log('\nGroup 3b: Turn Timer Contracts');
  const timerMod = require(path.join(ROOT, 'cli', 'turn-timer.js'));
  const timerJs = path.join(ROOT, 'cli', 'turn-timer.js');
  const gateJs = path.join(ROOT, 'cli', 'mode-gate.js');
  const statusJs = path.join(ROOT, 'cli', 'statusline.js');
  const tabId = `verify-tt-${process.pid}-${Date.now()}`;
  const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);
  const timerFile = timerMod.timerFilePath(tabId);
  const cleanup = () => {
    for (const f of [modeFile, timerFile]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  };

  try {
    runCheck('turn-timer.js: formatDuration pads secs/mins correctly', () => {
      assert.strictEqual(timerMod.formatDuration(0), '<1s');
      assert.strictEqual(timerMod.formatDuration(999), '<1s');
      assert.strictEqual(timerMod.formatDuration(1000), '1s');
      assert.strictEqual(timerMod.formatDuration(42000), '42s');
      assert.strictEqual(timerMod.formatDuration(60000), '1m 00s');
      assert.strictEqual(timerMod.formatDuration(258000), '4m 18s');
      assert.strictEqual(timerMod.formatDuration(3600000), '1h 00m');
      assert.strictEqual(timerMod.formatDuration(3720000), '1h 02m');
    });

    runCheck('turn-timer.js: isSubagentEvent detects differing IDs', () => {
      assert.strictEqual(timerMod.isSubagentEvent(null), false);
      assert.strictEqual(timerMod.isSubagentEvent({}), false);
      assert.strictEqual(
        timerMod.isSubagentEvent({
          rootConversationId: 'c1',
          conversationId: 'c1',
        }),
        false,
      );
      assert.strictEqual(
        timerMod.isSubagentEvent({
          rootConversationId: 'c1',
          conversationId: 'c2',
        }),
        true,
      );
    });

    runCheck(
      'turn-timer.js: startTurnTimer preserves lastMs and stopTurnTimer records elapsed',
      () => {
        cleanup();
        assert.strictEqual(timerMod.stopTurnTimer(tabId, 5000), null);
        const s1 = timerMod.startTurnTimer(tabId, 1000);
        assert.deepStrictEqual(s1, {
          startedAt: 1000,
          lastMs: null,
          running: true,
        });
        const e1 = timerMod.stopTurnTimer(tabId, 4500);
        assert.deepStrictEqual(e1, {
          startedAt: null,
          lastMs: 3500,
          running: false,
        });
        const s2 = timerMod.startTurnTimer(tabId, 10000);
        assert.deepStrictEqual(s2, {
          startedAt: 10000,
          lastMs: 3500,
          running: true,
        });
        assert.strictEqual(timerMod.stopTurnTimer(tabId, 9000).lastMs, 0);
      },
    );

    runCheck(
      'mode-gate.js: starts timer on allowed slash & plain-text ok; ignores blocked, invocationNum>0, subagent, vanilla',
      () => {
        cleanup();
        fs.writeFileSync(modeFile, 'accept-edits\nGemini Flash\n', 'utf8');
        const envBase = {
          BREWJUNK_ROLE: 'BUILDER',
          BREWJUNK_TAB_ID: tabId,
        };

        // Vanilla must not create timer file
        runNode(
          gateJs,
          JSON.stringify({ invocationNum: 0, lastUserInput: 'ok' }),
          { BREWJUNK_ROLE: undefined, BREWJUNK_TAB_ID: tabId },
        );
        assert.ok(!fs.existsSync(timerFile), 'Vanilla must not write timer');

        // invocationNum > 0 must not create timer file
        runNode(
          gateJs,
          JSON.stringify({ invocationNum: 1, lastUserInput: 'ok' }),
          envBase,
        );
        assert.ok(
          !fs.existsSync(timerFile),
          'invocationNum > 0 must not write timer',
        );

        // subagent must not create timer file
        runNode(
          gateJs,
          JSON.stringify({
            invocationNum: 0,
            lastUserInput: 'ok',
            rootConversationId: 'root-1',
            conversationId: 'sub-1',
          }),
          envBase,
        );
        assert.ok(!fs.existsSync(timerFile), 'Subagent must not write timer');

        // blocked command must not create timer file
        const blocked = runNode(
          gateJs,
          JSON.stringify({ invocationNum: 0, lastUserInput: '/send-job 1' }),
          envBase,
        );
        assert.ok(blocked.stdout.includes('terminate'));
        assert.ok(
          !fs.existsSync(timerFile),
          'Blocked command must not write timer',
        );

        // plain-text ok starts timer
        runNode(
          gateJs,
          JSON.stringify({ invocationNum: 0, lastUserInput: 'ok' }),
          envBase,
        );
        const t1 = timerMod.readTimer(tabId);
        assert.strictEqual(t1.running, true);
        assert.strictEqual(typeof t1.startedAt, 'number');

        // allowed slash starts timer and preserves lastMs
        timerMod.writeTimerAtomic(tabId, {
          startedAt: null,
          lastMs: 1234,
          running: false,
        });
        runNode(
          gateJs,
          JSON.stringify({ invocationNum: 0, lastUserInput: '/build go' }),
          envBase,
        );
        const t2 = timerMod.readTimer(tabId);
        assert.strictEqual(t2.running, true);
        assert.strictEqual(t2.lastMs, 1234);

        // unknown slash command starts timer
        timerMod.writeTimerAtomic(tabId, {
          startedAt: null,
          lastMs: 5678,
          running: false,
        });
        runNode(
          gateJs,
          JSON.stringify({ invocationNum: 0, lastUserInput: '/unknown-cmd' }),
          envBase,
        );
        const t3 = timerMod.readTimer(tabId);
        assert.strictEqual(t3.running, true);
        assert.strictEqual(t3.lastMs, 5678);
      },
    );

    runCheck(
      'turn-timer.js CLI: stops running timer & always outputs {"decision":"stop"}',
      () => {
        cleanup();
        const envBase = {
          BREWJUNK_ROLE: 'BUILDER',
          BREWJUNK_TAB_ID: tabId,
        };
        const startAt = Date.now() - 2000;
        timerMod.writeTimerAtomic(tabId, {
          startedAt: startAt,
          lastMs: null,
          running: true,
        });

        // Vanilla ignored
        const rv = runNode(timerJs, '{}', {
          BREWJUNK_ROLE: undefined,
          BREWJUNK_TAB_ID: tabId,
        });
        assert.strictEqual(rv.status, 0);
        assert.strictEqual(rv.stdout, '{"decision":"stop"}\n');
        assert.strictEqual(timerMod.readTimer(tabId).running, true);

        // Malformed stdin ignored
        const rm = runNode(timerJs, '{bad-json', envBase);
        assert.strictEqual(rm.status, 0);
        assert.strictEqual(rm.stdout, '{"decision":"stop"}\n');
        assert.strictEqual(timerMod.readTimer(tabId).running, true);

        // Subagent ignored
        const rs = runNode(
          timerJs,
          JSON.stringify({
            rootConversationId: 'r1',
            conversationId: 'c2',
          }),
          envBase,
        );
        assert.strictEqual(rs.status, 0);
        assert.strictEqual(rs.stdout, '{"decision":"stop"}\n');
        assert.strictEqual(timerMod.readTimer(tabId).running, true);

        // Real stop updates lastMs
        const ro = runNode(
          timerJs,
          JSON.stringify({
            rootConversationId: 'r1',
            conversationId: 'r1',
          }),
          envBase,
        );
        assert.strictEqual(ro.status, 0);
        assert.strictEqual(ro.stdout, '{"decision":"stop"}\n');
        const after = timerMod.readTimer(tabId);
        assert.strictEqual(after.running, false);
        assert.strictEqual(after.startedAt, null);
        assert.ok(typeof after.lastMs === 'number' && after.lastMs >= 1500);
      },
    );

    runCheck(
      'statusline.js: renders running/stopped timer & ignores missing/corrupt; vanilla stays silent',
      () => {
        cleanup();
        const envBase = {
          BREWJUNK_ROLE: 'BUILDER',
          BREWJUNK_TAB_ID: tabId,
        };
        const payload = JSON.stringify({
          cycle_mode: 'accept-edits',
          cwd: ROOT,
        });

        // Missing timer file -> omitted
        const rMissing = runNode(statusJs, payload, envBase);
        assert.strictEqual(rMissing.status, 0);
        assert.ok(!rMissing.stdout.includes(' | '));

        // Corrupt timer file -> omitted
        fs.writeFileSync(timerFile, '{corrupt', 'utf8');
        const rCorrupt = runNode(statusJs, payload, envBase);
        assert.strictEqual(rCorrupt.status, 0);
        assert.ok(!rCorrupt.stdout.includes(' | '));

        // Running timer -> | <dur>...
        timerMod.writeTimerAtomic(tabId, {
          startedAt: Date.now() - 42000,
          lastMs: null,
          running: true,
        });
        const rRun = runNode(statusJs, payload, envBase);
        assert.strictEqual(rRun.status, 0);
        assert.match(rRun.stdout, / \| 4[23]s\.\.\./);

        // Stopped timer -> | last: <dur>
        timerMod.writeTimerAtomic(tabId, {
          startedAt: null,
          lastMs: 258000,
          running: false,
        });
        const rStop = runNode(statusJs, payload, envBase);
        assert.strictEqual(rStop.status, 0);
        assert.ok(rStop.stdout.includes(' | last: 4m 18s'));

        // Stopped timer with 1h 02m
        timerMod.writeTimerAtomic(tabId, {
          startedAt: null,
          lastMs: 3720000,
          running: false,
        });
        const rHour = runNode(statusJs, payload, envBase);
        assert.strictEqual(rHour.status, 0);
        assert.ok(rHour.stdout.includes(' | last: 1h 02m'));

        // Vanilla stays silent even with timer file present
        const rVanilla = runNode(statusJs, payload, {
          BREWJUNK_ROLE: undefined,
          BREWJUNK_TAB_ID: tabId,
        });
        assert.strictEqual(rVanilla.status, 0);
        assert.strictEqual(rVanilla.stdout, '');
      },
    );
  } finally {
    cleanup();
  }
}

console.log('brewjunk-skills verification suite');
checkSkillsAndAgents();
checkSyntaxAndLf();
checkRuntimeContracts();
checkTurnTimer();
checkRunInspect();
checkInstallers();

console.log(
  `\nSummary: ${passed} passed, ${skipped} skipped, ${failed} failed`,
);
process.exit(failed > 0 ? 1 : 0);
