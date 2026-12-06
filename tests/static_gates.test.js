const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const VERIFIED_ACTION_SHAS = Object.freeze({
  'actions/checkout': '11d5960a326750d5838078e36cf38b85af677262',
  'actions/setup-node': '49933ea5288caeca8642d1e84afbd3f7d6820020',
  'actions/setup-python': 'a26af69be951a213d495a4c3e4e4022e16d87065',
  'actions/cache': '0057852bfaa89a56745cba8c7296529d2fc39830',
  'actions/upload-artifact': 'ea165f8d65b6e75b540449e92b4886f43607fa02',
});

test('Slice 1: GitHub workflows pin every action to verified commit SHAs and ci.yml removes duplicate test_build_release step', () => {
  const workflowDir = path.join(ROOT, '.github', 'workflows');
  const workflowFiles = fs.readdirSync(workflowDir).filter(f => f.endsWith('.yml') || f.endsWith('.yaml')).sort();
  assert.deepEqual(workflowFiles, ['ci.yml', 'e2e-browser.yml']);

  for (const wf of workflowFiles) {
    const content = readText(path.posix.join('.github/workflows', wf));
    const usesMatches = [...content.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)];
    assert.ok(usesMatches.length > 0, `${wf} must declare uses: actions`);
    for (const match of usesMatches) {
      const ref = match[1];
      const atIdx = ref.lastIndexOf('@');
      assert.ok(atIdx > 0, `${wf} invalid uses ref: ${ref}`);
      const action = ref.slice(0, atIdx);
      const rev = ref.slice(atIdx + 1);
      assert.match(rev, /^[0-9a-f]{40}$/, `${wf} action ${action} must pin to 40-char commit SHA, got ${rev}`);
      assert.equal(rev, VERIFIED_ACTION_SHAS[action], `${wf} action ${action} SHA mismatch`);
    }
  }

  const ciContent = readText('.github/workflows/ci.yml');
  assert.equal(ciContent.includes('python tools/test_build_release.py'), false,
    'ci.yml must not duplicate test_build_release.py already covered by unittest discover');
  assert.equal(ciContent.includes("python -m unittest discover -s tools -p 'test_*.py' -v"), true);
});

function walkDirFiles(relDir) {
  const results = [];
  const walk = curRel => {
    const abs = path.join(ROOT, curRel);
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const nextRel = `${curRel}/${entry.name}`;
      if (entry.isDirectory()) walk(nextRel);
      else if (entry.isFile()) results.push(nextRel);
    }
  };
  walk(relDir);
  return results.sort();
}

test('Slice 5a: .gitattributes enforces LF and tracked text assets have zero CRLF', () => {
  const gitattributesPath = path.join(ROOT, '.gitattributes');
  assert.equal(fs.existsSync(gitattributesPath), true, '.gitattributes must exist at repository root');
  const gitattributes = readText('.gitattributes');
  assert.match(gitattributes, /\*\s+text=auto\s+eol=lf/);
  for (const ext of ['*.js', '*.mjs', '*.json', '*.twee', '*.css', '*.txt', '*.py', '*.md', '*.yml']) {
    assert.equal(gitattributes.includes(`${ext} text eol=lf`), true, `.gitattributes must enforce LF for ${ext}`);
  }

  const dirs = ['scripts', 'scriptEarly', 'game', 'css', 'addon-replace', 'tools', 'tests', '.github'];
  const rootFiles = ['boot.json', 'GLOSSARY.md', 'AGENTS.md', 'CHANGELOG.md', 'readme.md', '.gitattributes', 'requirements-dev.txt'];
  const files = [...rootFiles, ...dirs.flatMap(walkDirFiles)];

  const crlfFiles = [];
  for (const rel of files) {
    const raw = fs.readFileSync(path.join(ROOT, rel));
    if (raw.includes(0)) continue; // skip binary if any
    if (raw.includes('\r\n')) crlfFiles.push(rel);
  }
  assert.deepEqual(crlfFiles, [], `CRLF line endings found in: ${crlfFiles.join(', ')}`);
});

test('Slice 5b: Twee widget headers have space before [tag], normalized CE_tattoo_widget, and no <ur> typos', () => {
  const tweeFiles = walkDirFiles('game').filter(f => f.endsWith('.twee'));
  const badHeaders = [];
  const badTags = [];
  for (const rel of tweeFiles) {
    assert.equal(rel, rel.replace('Ce_tattoo_widget.twee', 'CE_tattoo_widget.twee'), `legacy mixed-case filename: ${rel}`);
    const content = readText(rel);
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (/^::\S|^::\s+\S.*?\S\[[^\]]+\]\s*$/.test(line)) {
        badHeaders.push(`${rel}:${idx + 1}: ${line}`);
      }
      if (/<\/?ur>/i.test(line)) {
        badTags.push(`${rel}:${idx + 1}: ${line.trim()}`);
      }
    });
  }
  assert.deepEqual(badHeaders, [], `Twee headers missing space before [tag]: ${badHeaders.join(' | ')}`);
  assert.deepEqual(badTags, [], `Invalid <ur> HTML tag typo found: ${badTags.join(' | ')}`);

  const tattooContent = readText('game/CE_tattoo_widget.twee');
  assert.equal(tattooContent.startsWith(':: CE_tattoo_widget [widget]'), true,
    'CE_tattoo_widget.twee header must use :: CE_tattoo_widget [widget]');
});

test('Slice 5c: retired root orphans are archived and 0.5.10.12 retired boundary is documented without breaking CI contracts', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'clean_worklist.py')), false, 'clean_worklist.py must be moved out of repo root');
  assert.equal(fs.existsSync(path.join(ROOT, 'WAVE_0.1_CHANGES.md')), false, 'WAVE_0.1_CHANGES.md must be moved out of repo root');
  assert.equal(fs.existsSync(path.join(ROOT, 'docs/archive/clean_worklist.py')), true, 'clean_worklist.py must be archived under docs/archive/');
  assert.equal(fs.existsSync(path.join(ROOT, 'docs/archive/WAVE_0.1_CHANGES.md')), true, 'WAVE_0.1_CHANGES.md must be archived under docs/archive/');

  const boundaryDocPath = path.join(ROOT, 'data/story/0.5.10.12/README.md');
  assert.equal(fs.existsSync(boundaryDocPath), true, 'data/story/0.5.10.12/README.md must document retired 0.5.10.12 CI boundary');
  const boundaryDoc = readText('data/story/0.5.10.12/README.md');
  assert.match(boundaryDoc, /0\.5\.10\.12/);
  assert.match(boundaryDoc, /0\.5\.13\.8/);
  assert.match(boundaryDoc, /audit_story_review_pipeline\.py/);
  assert.match(boundaryDoc, /validate_story_ledger\.py/);
  assert.match(boundaryDoc, /story_state_fixtures\.py/);
});

test('Slice 6: deterministic static gates enforce UI/macro/CSS/Wikifier/manifest invariants and reject synthetic violations', () => {
  const preE2e = require('../tools/pre-e2e-checks.js');
  for (const fnName of [
    'auditTweeStaticGates',
    'auditCssStaticGates',
    'auditScriptMacroInterpolation',
    'auditManifestDiskConsistency',
  ]) {
    assert.equal(typeof preE2e[fnName], 'function', `pre-e2e-checks.js must export ${fnName}`);
  }

  // Live repository must pass every gate with 0 issues
  assert.deepEqual(preE2e.auditTweeStaticGates(ROOT), []);
  assert.deepEqual(preE2e.auditCssStaticGates(ROOT), []);
  assert.deepEqual(preE2e.auditScriptMacroInterpolation(ROOT), []);
  assert.deepEqual(preE2e.auditManifestDiskConsistency(ROOT), []);

  // Synthetic negative tests prove each gate fails closed on real regressions
  const badTweeIssues = preE2e.auditTweeSource('game/bad.twee', [
    '<<checkbox "$cfg.enabled" false true>>',
    '<<listbox "$cfg.lang">><<option "zh">><</listbox>>',
    '<<if _proto && _proto.integrity is not null>>ok<</if>>',
    '<<for _k, _v range setup.plants>><<= $plants[_k]>><</for>>',
    '<<link "this is not a bug">>ok<</link>>', // prose inside quotes must NOT trigger is-not
    '<<if $plants_known.includes("daisy")>>ok<</if>>', // $plants_known must NOT trigger $plants
  ].join('\n'));
  assert.equal(badTweeIssues.some(i => i.code === 'missing-autocheck'), true);
  assert.equal(badTweeIssues.some(i => i.code === 'missing-autoselect'), true);
  assert.equal(badTweeIssues.some(i => i.code === 'illegal-is-not'), true);
  assert.equal(badTweeIssues.some(i => i.code === 'deprecated-plants'), true);
  assert.equal(badTweeIssues.length, 4, `unexpected issues: ${JSON.stringify(badTweeIssues)}`);

  const badCssIssues = preE2e.auditCssSource('css/bad.css', [
    '.dol-settings select { color: #fff; }',
    'select, input[type="text"], textarea { min-width: 160px; }',
    '@media (max-width: 640px) { input[type="text"] { min-width: 120px; } }',
  ].join('\n'));
  assert.equal(badCssIssues.length >= 2, true, `expected unscoped CSS issues, got ${JSON.stringify(badCssIssues)}`);

  const badJsIssues = preE2e.auditScriptSource('scripts/bad.js', [
    '$.wiki("<<displayFeat `" + featName + "`>>");',
    '$("#CE_settingsDiv").empty().wiki(`<<panel ${userInput}>>`);',
    'env.wikify(`<<facewear "${candidate}">>`);',
    'Wikifier.wikifyEval(`<<replace #x>>${userInput}<</replace>>`);',
    'new Wikifier(el, `<div>${rawHtml}</div>`);',
    'Wikifier.wikifyEval(`<<generalSend "wardrobe" ${JSON.stringify(type)} ${Number(index)}>>`);',
  ].join('\n'));
  assert.equal(badJsIssues.length, 5, `expected exactly 5 unsafe macro/wikifier calls, got ${JSON.stringify(badJsIssues)}`);

  const os = require('node:os');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-manifest-disk-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'scripts', 'CE_Dead.js'), '// dead\n', 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'boot.json'), JSON.stringify({
      scriptFileList: ['scripts/ce_dead.js'],
    }), 'utf8');
    const diskIssues = preE2e.auditManifestDiskConsistency(tmpRoot);
    assert.equal(diskIssues.some(i => i.code === 'manifest-missing-or-case'), true);
    assert.equal(diskIssues.some(i => i.code === 'unlisted-disk-file'), true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
