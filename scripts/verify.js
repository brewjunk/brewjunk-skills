#!/usr/bin/env node
'use strict';

const assert = require('assert');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BUILTINS = new Set(['assert', 'child_process', 'fs', 'os', 'path']);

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
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    data[key] = val;
  }
  return data;
}

function hasCommand(cmd, args = ['--version']) {
  const r = cp.spawnSync(cmd, args, { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

function runNode(scriptPath, input, envOverrides) {
  const env = { ...process.env };
  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  return cp.spawnSync(process.execPath, [scriptPath], {
    input,
    encoding: 'utf8',
    env,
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

  runCheck('Exactly 13 skills present', () => {
    assert.strictEqual(skillNames.length, 13, `Expected 13 skills, got ${skillNames.length}`);
  });

  for (const name of skillNames) {
    runCheck(`Skill /${name} frontmatter, Step 0 & 50-char banner`, () => {
      const text = fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8');
      const fm = parseFrontmatter(text);
      assert.ok(fm, 'Missing YAML frontmatter');
      assert.strictEqual(fm.name, name, `Frontmatter name "${fm.name}" !== "${name}"`);
      assert.ok(fm.description && fm.description.length > 0, 'Empty description');
      if (name !== 'tdd') {
        assert.strictEqual(fm['disable-model-invocation'], 'true', 'Missing disable-model-invocation: true');
      }
      if (name !== 'inspect') {
        assert.ok(fm['argument-hint'], 'Missing argument-hint');
      }
      assert.ok(text.includes('## Step 0: Strict Argument Gate'), 'Missing Step 0 heading');
      assert.ok(text.includes('[ERROR]'), 'Missing [ERROR] gate output');
      assert.ok(text.includes('Usage:'), 'Missing Usage: line');
      const eq50 = '='.repeat(50);
      const bannerRe = new RegExp(`${eq50}\\r?\\n  >> BREWJUNK SKILLS  \\|  /${name}\\r?\\n(  -- .+\\S-+)\\r?\\n${eq50}`);
      const bm = text.match(bannerRe);
      assert.ok(bm, 'Missing or malformed 50-char ASCII banner');
      assert.strictEqual(bm[1].length, 50, `Subtitle line is ${bm[1].length} chars, expected 50`);
    });
  }

  const agentsDir = path.join(ROOT, 'agents');
  const agentNames = fs
    .readdirSync(agentsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  runCheck('Both agents (architect, builder) frontmatter valid', () => {
    assert.deepStrictEqual(agentNames, ['architect', 'builder']);
    for (const name of agentNames) {
      const text = fs.readFileSync(path.join(agentsDir, name, 'agent.md'), 'utf8');
      const fm = parseFrontmatter(text);
      assert.ok(fm, `Missing frontmatter in agents/${name}/agent.md`);
      assert.strictEqual(fm.name, name);
      assert.ok(fm.description && fm.description.length > 0);
    }
  });

  runCheck('Skill /finish-job closeout & receipt contract', () => {
    const text = fs.readFileSync(path.join(skillsDir, 'finish-job', 'SKILL.md'), 'utf8');
    for (const token of [
      '- [x] ~~',
      'JOB-SHEET.md',
      'TASKS.md',
      'delete `.agent/NEXT_TASK.md`',
      'JOB-SHEET.md updated',
      '.agent/NEXT_TASK.md deleted',
    ]) {
      assert.ok(text.includes(token), `Missing required contract token in finish-job: ${token}`);
    }
  });

  runCheck('Skill /build missing-brief & thinking-level contract', () => {
    const text = fs.readFileSync(path.join(skillsDir, 'build', 'SKILL.md'), 'utf8');
    const exactErr = '[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.';
    assert.ok(text.includes(exactErr), 'Missing exact missing-brief error message in build');
    for (const badge of ['🟢', '🟡', '⚪']) {
      assert.ok(text.includes(badge), `Missing thinking-level badge in build: ${badge}`);
    }
  });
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
    runCheck(`node --check & zero external requires: ${rel}`, () => {
      const res = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      assert.strictEqual(res.status, 0, res.stderr || 'Syntax check failed');
      const src = fs.readFileSync(file, 'utf8');
      for (const m of src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        assert.ok(BUILTINS.has(m[1]), `Disallowed external dependency: ${m[1]}`);
      }
    });
  }

  const shFiles = ['install.sh', 'cli/statusline.sh', 'cli/profile-helpers.sh'];
  const bashOk = hasCommand('bash');
  for (const rel of shFiles) {
    runCheck(`LF endings (CR=0, trailing LF): ${rel}`, () => {
      const buf = fs.readFileSync(path.join(ROOT, rel));
      assert.ok(!buf.includes(13), 'Found CR byte (CRLF)');
      assert.ok(buf.length > 0 && buf[buf.length - 1] === 10, 'Missing trailing LF');
    });
    runCheck(`bash -n (stdin): ${rel}`, () => {
      if (!bashOk) return 'SKIP';
      const content = fs.readFileSync(path.join(ROOT, rel));
      const res = cp.spawnSync('bash', ['-n'], { input: content, encoding: 'utf8' });
      assert.strictEqual(res.status, 0, res.stderr || 'bash -n failed');
    });
  }

  const psExe = getPowerShellExe();
  const psFiles = ['install.ps1', 'cli/profile-helpers.ps1', 'cli/statusline.ps1'];
  for (const rel of psFiles) {
    runCheck(`PowerShell AST ParseFile: ${rel}`, () => {
      if (!psExe) return 'SKIP';
      const full = path.join(ROOT, rel).replace(/'/g, "''");
      const cmd = `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${full}',[ref]$null,[ref]$e); if($e){$e|ForEach-Object{$_.ToString()}; exit 1}`;
      const res = cp.spawnSync(psExe, ['-NoProfile', '-Command', cmd], { encoding: 'utf8' });
      assert.strictEqual(res.status, 0, res.stderr || res.stdout || 'PowerShell parse failed');
    });
  }

  runCheck('CRLF endings preserved: cli/statusline.ps1', () => {
    const buf = fs.readFileSync(path.join(ROOT, 'cli', 'statusline.ps1'));
    assert.ok(buf.includes(13), 'Expected CR byte (CRLF) in cli/statusline.ps1');
  });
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
  const statusPs = path.join(ROOT, 'cli', 'statusline.ps1');
  const gateJs = path.join(ROOT, 'cli', 'mode-gate.js');
  const tabId = `verify-${process.pid}-${Date.now()}`;
  const modeFile = path.join(os.tmpdir(), `brewjunk-mode-${tabId}.txt`);

  try {
    runCheck('statusline.js: vanilla exits silent and writes no temp file', () => {
      if (fs.existsSync(modeFile)) fs.unlinkSync(modeFile);
      const r = runNode(statusJs, JSON.stringify({ cycle_mode: 'default', cwd: ROOT, model: 'gemini-pro' }), {
        BREWJUNK_ROLE: undefined,
        BREWJUNK_TAB_ID: tabId,
        BREWJUNK_MODEL: 'fallback-model',
      });
      assert.strictEqual(r.status, 0);
      assert.strictEqual(r.stdout, '');
      assert.ok(!fs.existsSync(modeFile), 'Vanilla agy must not write mode temp file');
    });

    const slCases = [
      ['ARCHITECT', 'plan', '< ARCHITECT >', '[think]'],
      ['ARCHITECT', 'default', '< ARCHITECT >', '[write]'],
      ['BUILDER', 'accept-edits', '< BUILDER >', '[working]'],
      ['BUILDER', 'plan', '< BUILDER >', '[! switch to working]'],
    ];
    for (const [role, mode, badge, label] of slCases) {
      runCheck(`statusline.js: ${role} (${mode}) -> ${label}`, () => {
        const r = runNode(statusJs, JSON.stringify({ cycle_mode: mode, cwd: ROOT }), {
          BREWJUNK_ROLE: role,
          BREWJUNK_TAB_ID: tabId,
          BREWJUNK_MODEL: undefined,
        });
        assert.strictEqual(r.status, 0);
        assert.ok(r.stdout.includes(badge), `Missing ${badge}`);
        assert.ok(r.stdout.includes(label), `Missing ${label}`);
        assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), `${mode}\n`);
      });
    }

    const modelCases = [
      ['nested model.display_name', { cycle_mode: 'plan', cwd: ROOT, model: { display_name: 'Gemini Pro', id: 'g-pro' } }, 'env-model', 'plan\nGemini Pro'],
      ['nested model.id', { cycle_mode: 'default', cwd: ROOT, model: { id: 'gemini-flash' } }, 'env-model', 'default\ngemini-flash'],
      ['flat model string', { cycle_mode: 'accept-edits', cwd: ROOT, model: 'claude-sonnet' }, 'env-model', 'accept-edits\nclaude-sonnet'],
      ['model_name fallback', { cycle_mode: 'plan', cwd: ROOT, model_name: 'name-tier' }, 'env-model', 'plan\nname-tier'],
      ['model_id fallback', { cycle_mode: 'plan', cwd: ROOT, model_id: 'id-tier' }, 'env-model', 'plan\nid-tier'],
      ['thinking_level fallback', { cycle_mode: 'plan', cwd: ROOT, thinking_level: 'high' }, 'env-model', 'plan\nhigh'],
      ['BREWJUNK_MODEL env fallback', { cycle_mode: 'plan', cwd: ROOT }, 'env-model', 'plan\nenv-model'],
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
      });
    }

    const psExe = getPowerShellExe();
    runCheck('statusline.ps1: persists 2-line mode+model & env fallback', () => {
      if (!psExe) return 'SKIP';
      const env = { ...process.env, BREWJUNK_ROLE: 'ARCHITECT', BREWJUNK_TAB_ID: tabId, BREWJUNK_MODEL: 'ps-env-model' };
      const r1 = cp.spawnSync(psExe, ['-NoProfile', '-File', statusPs], {
        input: JSON.stringify({ cycle_mode: 'plan', cwd: ROOT, model: { display_name: 'PS Display' } }),
        encoding: 'utf8',
        env,
      });
      assert.strictEqual(r1.status, 0, r1.stderr);
      assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), 'plan\nPS Display');
      const r2 = cp.spawnSync(psExe, ['-NoProfile', '-File', statusPs], {
        input: JSON.stringify({ cycle_mode: 'default', cwd: ROOT }),
        encoding: 'utf8',
        env,
      });
      assert.strictEqual(r2.status, 0, r2.stderr);
      assert.strictEqual(fs.readFileSync(modeFile, 'utf8'), 'default\nps-env-model');
    });

    const bashOk = hasCommand('bash');
    runCheck('statusline.sh: persists 2-line mode+model & env fallback', () => {
      if (!bashOk) return 'SKIP';
      const cmd = `BREWJUNK_ROLE=ARCHITECT BREWJUNK_TAB_ID=${tabId} BREWJUNK_MODEL=sh-env-model bash cli/statusline.sh >/dev/null && cat "\${TMPDIR:-/tmp}/brewjunk-mode-${tabId}.txt" && rm -f "\${TMPDIR:-/tmp}/brewjunk-mode-${tabId}.txt"`;
      const r1 = cp.spawnSync('bash', ['-c', cmd], {
        cwd: ROOT,
        input: JSON.stringify({ cycle_mode: 'plan', cwd: ROOT, model: { display_name: 'SH Display' } }),
        encoding: 'utf8',
      });
      assert.strictEqual(r1.status, 0, r1.stderr);
      assert.strictEqual(r1.stdout, 'plan\nSH Display');
      const r2 = cp.spawnSync('bash', ['-c', cmd], {
        cwd: ROOT,
        input: JSON.stringify({ cycle_mode: 'default', cwd: ROOT }),
        encoding: 'utf8',
      });
      assert.strictEqual(r2.status, 0, r2.stderr);
      assert.strictEqual(r2.stdout, 'default\nsh-env-model');
    });

    const gateCases = [
      ['vanilla allow (1-line)', undefined, 'default', '/build', false],
      ['vanilla allow (2-line)', undefined, 'default\nGemini Pro', '/build', false],
      ['/debug always allow', 'BUILDER', 'plan\nGemini Flash', '/debug last', false],
      ['ARCHITECT plan /inspect allow (1-line)', 'ARCHITECT', 'plan', '/inspect', false],
      ['ARCHITECT plan /inspect allow (2-line LF)', 'ARCHITECT', 'plan\nGemini Pro', '/inspect', false],
      ['ARCHITECT plan /inspect allow (2-line CRLF)', 'ARCHITECT', 'plan\r\nGemini Pro', '/inspect', false],
      ['ARCHITECT plan /send-job block (2-line)', 'ARCHITECT', 'plan\nGemini Pro', '/send-job 1', true],
      ['ARCHITECT default /send-job allow (2-line)', 'ARCHITECT', 'default\nGemini Pro', '/send-job 1', false],
      ['BUILDER accept-edits /build allow (1-line)', 'BUILDER', 'accept-edits', '/build', false],
      ['BUILDER accept-edits /build allow (2-line)', 'BUILDER', 'accept-edits\nGemini Flash', '/build', false],
      ['BUILDER plan /build block (2-line)', 'BUILDER', 'plan\nGemini Flash', '/build', true],
      ['BUILDER accept-edits /send-job block (2-line)', 'BUILDER', 'accept-edits\nGemini Flash', '/send-job 1', true],
    ];
    for (const [label, role, mode, input, shouldBlock] of gateCases) {
      runCheck(`mode-gate.js: ${label}`, () => {
        fs.writeFileSync(modeFile, mode, 'utf8');
        const payload = JSON.stringify({ invocationNum: 0, lastUserInput: input });
        const r = runNode(gateJs, payload, {
          BREWJUNK_ROLE: role,
          BREWJUNK_TAB_ID: tabId,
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
  } finally {
    if (fs.existsSync(modeFile)) fs.unlinkSync(modeFile);
  }
}

function checkInstallers() {
  console.log('\nGroup 4: Isolated Installer Smoke Checks');
  const psExe = process.platform === 'win32' ? getPowerShellExe() : null;

  runCheck('install.ps1 -Mode Copy (fresh, merge+.bak, MY_STYLE, -SkipStatusLine)', () => {
    if (!psExe) return 'SKIP';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bj-ps-'));
    try {
      const env = {
        ...process.env,
        HOME: tmp,
        USERPROFILE: tmp,
        GIT_CONFIG_GLOBAL: path.join(tmp, '.gitconfig'),
      };
      const script = path.join(ROOT, 'install.ps1');
      let r = cp.spawnSync(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Mode', 'Copy'], {
        env,
        encoding: 'utf8',
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
      const gem = path.join(tmp, '.gemini');
      const settingsPath = path.join(gem, 'antigravity-cli', 'settings.json');
      const hooksPath = path.join(gem, 'config', 'hooks.json');
      const stylePath = path.join(gem, 'MY_STYLE.md');
      assert.ok(fs.existsSync(settingsPath));
      assert.ok(fs.existsSync(hooksPath));
      assert.ok(fs.existsSync(stylePath));

      fs.writeFileSync(settingsPath, JSON.stringify({ keepMe: 123 }), 'utf8');
      fs.writeFileSync(hooksPath, JSON.stringify({ keepHook: true }), 'utf8');
      fs.writeFileSync(stylePath, 'CUSTOM STYLE\n', 'utf8');
      r = cp.spawnSync(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Mode', 'Copy'], {
        env,
        encoding: 'utf8',
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
      assert.ok(fs.existsSync(`${settingsPath}.bak`));
      assert.ok(fs.existsSync(`${hooksPath}.bak`));
      assert.strictEqual(JSON.parse(fs.readFileSync(settingsPath, 'utf8')).keepMe, 123);
      assert.strictEqual(JSON.parse(fs.readFileSync(hooksPath, 'utf8')).keepHook, true);
      assert.strictEqual(fs.readFileSync(stylePath, 'utf8'), 'CUSTOM STYLE\n');

      const tmpSkip = path.join(tmp, 'skip');
      fs.mkdirSync(tmpSkip);
      const envSkip = { ...env, HOME: tmpSkip, USERPROFILE: tmpSkip, GIT_CONFIG_GLOBAL: path.join(tmpSkip, '.gitconfig') };
      r = cp.spawnSync(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Mode', 'Copy', '-SkipStatusLine'], {
        env: envSkip,
        encoding: 'utf8',
      });
      assert.strictEqual(r.status, 0, r.stderr || r.stdout);
      assert.ok(!fs.existsSync(path.join(tmpSkip, '.gemini', 'antigravity-cli', 'settings.json')));
      assert.ok(!fs.existsSync(path.join(tmpSkip, '.gemini', 'config', 'hooks.json')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  runCheck('install.sh copy (fresh, merge+.bak, MY_STYLE, --skip-status-line)', () => {
    if (!hasCommand('bash')) return 'SKIP';
    const bashScript = [
      'set -euo pipefail',
      'REPO="$(pwd)"',
      'TMP="$(mktemp -d /tmp/bj-sh-XXXXXX)"',
      'trap "rm -rf \\"$TMP\\"" EXIT',
      'HOME="$TMP" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy >/dev/null',
      'test -f "$TMP/.gemini/antigravity-cli/settings.json"',
      'test -f "$TMP/.gemini/config/hooks.json"',
      'test -f "$TMP/.gemini/MY_STYLE.md"',
      'printf \'{"keepMe":123}\\n\' > "$TMP/.gemini/antigravity-cli/settings.json"',
      'printf \'{"keepHook":true}\\n\' > "$TMP/.gemini/config/hooks.json"',
      'printf "CUSTOM STYLE\\n" > "$TMP/.gemini/MY_STYLE.md"',
      'HOME="$TMP" GIT_CONFIG_GLOBAL="$TMP/.gitconfig" bash "$REPO/install.sh" copy >/dev/null',
      'test -f "$TMP/.gemini/antigravity-cli/settings.json.bak"',
      'test -f "$TMP/.gemini/config/hooks.json.bak"',
      'grep -q \'"keepMe": 123\' "$TMP/.gemini/antigravity-cli/settings.json"',
      'grep -q \'"keepHook": true\' "$TMP/.gemini/config/hooks.json"',
      'grep -q \'CUSTOM STYLE\' "$TMP/.gemini/MY_STYLE.md"',
      'mkdir -p "$TMP/skip"',
      'HOME="$TMP/skip" GIT_CONFIG_GLOBAL="$TMP/skip/.gitconfig" bash "$REPO/install.sh" copy --skip-status-line >/dev/null',
      'test ! -f "$TMP/skip/.gemini/antigravity-cli/settings.json"',
      'test ! -f "$TMP/skip/.gemini/config/hooks.json"',
    ].join('\n');
    const r = cp.spawnSync('bash', ['-s'], { cwd: ROOT, input: bashScript, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr || r.stdout);
  });
}

console.log('brewjunk-skills verification suite');
checkSkillsAndAgents();
checkSyntaxAndLf();
checkRuntimeContracts();
checkInstallers();

console.log(`\nSummary: ${passed} passed, ${skipped} skipped, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
