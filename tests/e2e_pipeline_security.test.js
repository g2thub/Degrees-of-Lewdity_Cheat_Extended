const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const E2E_SMOKE_PATH = path.join(ROOT, "tools", "e2e_browser_smoke.mjs");
const E2E_SMOKE_URL = pathToFileURL(E2E_SMOKE_PATH).href;
const E2E_WORKFLOW_PATH = path.join(ROOT, ".github", "workflows", "e2e-browser.yml");

const VERIFIED_DOL_COMMIT = "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad";
const VERIFIED_DONOR_SHA256 = "c7c1039c3a380e2608fa3366e431791174e45f064004b9dcb6ec0fdcc6091f72";
const VERIFIED_MAPLEBIRCH_SHA256 = "082b6d0dba8cc4fd8434c737e2eafa7e869d8c194a7e842070b6182c666739fa";
const VERIFIED_PLAYWRIGHT_VERSION = "1.65.2";

function extractWorkflowEnv(yamlText) {
  const match = yamlText.match(/^env:\r?\n((?:  [A-Z0-9_]+:.*\r?\n)+)/m);
  assert.ok(match, "workflow must define top-level env block");
  const env = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = line.match(/^\s{2}([A-Z0-9_]+):\s*(.+?)\s*$/);
    if (entry) env[entry[1]] = entry[2].replace(/^['"]|['"]$/g, "");
  }
  return env;
}

function extractStepRunBlock(yamlText, stepName) {
  const lines = yamlText.split(/\r?\n/);
  const nameIdx = lines.findIndex(line => line.trim() === `- name: ${stepName}`);
  assert.notEqual(nameIdx, -1, `step not found: ${stepName}`);
  let runIdx = -1;
  for (let i = nameIdx + 1; i < lines.length; i += 1) {
    if (/^\s*-\s+name:/.test(lines[i])) break;
    if (/^\s+run:\s*\|\s*$/.test(lines[i])) {
      runIdx = i;
      break;
    }
  }
  assert.notEqual(runIdx, -1, `multiline run block not found for step: ${stepName}`);
  const runIndent = lines[runIdx].match(/^(\s+)/)[1].length;
  const body = [];
  let blockIndent = null;
  for (let i = runIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "") {
      body.push("");
      continue;
    }
    const indent = line.match(/^(\s*)/)[1].length;
    if (indent <= runIndent) break;
    if (blockIndent === null) blockIndent = indent;
    body.push(line.slice(blockIndent));
  }
  return body.join("\n") + "\n";
}

test("isAllowedNetworkUrl permits loopback/local schemes and rejects outbound or spoofed URLs", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.isAllowedNetworkUrl, "function");

  const allowed = [
    "http://127.0.0.1:45678/",
    "https://127.0.0.1:45678/mods/cheat-extended.mod.zip",
    "http://localhost:3000/index.html",
    "http://LOCALHOST/img/test.png",
    "http://[::1]:8080/api",
    "http://[0:0:0:0:0:0:0:1]:8080/api",
    "ws://127.0.0.1:8080/ws",
    "wss://localhost:8443/ws",
    "ws://[::1]:8080/ws",
    "file:///tmp/host.html",
    "data:image/png;base64,iVBORw0KGgo=",
    "blob:http://127.0.0.1:45678/11111111-1111-1111-1111-111111111111",
    "blob:null/11111111-1111-1111-1111-111111111111",
    "about:blank",
  ];
  for (const url of allowed) {
    assert.equal(smoke.isAllowedNetworkUrl(url), true, `expected allowed: ${url}`);
  }

  const blocked = [
    "https://example.com/",
    "http://example.com/img/tracker.png",
    "https://api.github.com/repos/foo/bar",
    "https://127.0.0.1.evil.com/x",
    "http://localhost.evil.com/x",
    "http://user@127.0.0.1@evil.com/x",
    "http://169.254.169.254/latest/meta-data/",
    "http://0.0.0.0:8080/",
    "ws://evil.example/socket",
    "wss://evil.example/socket",
    "blob:https://evil.example/11111111-1111-1111-1111-111111111111",
    "ftp://127.0.0.1/file",
    "javascript:alert(1)",
    "not-a-valid-url",
    "",
    null,
  ];
  for (const url of blocked) {
    assert.equal(smoke.isAllowedNetworkUrl(url), false, `expected blocked: ${String(url)}`);
  }
});

test("installNetworkIsolation intercepts all context traffic, serves local /img/, and aborts non-loopback HTTP/WS", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.installNetworkIsolation, "function");

  const routeHandlers = [];
  const wsHandlers = [];
  const mockContext = {
    async route(pattern, handler) {
      routeHandlers.push({ pattern, handler });
    },
    async routeWebSocket(pattern, handler) {
      wsHandlers.push({ pattern, handler });
    },
  };

  const blockedRequests = [];
  await smoke.installNetworkIsolation(mockContext, {
    originUrl: "http://127.0.0.1:45678",
    blockedRequests,
  });

  assert.equal(routeHandlers.length, 1);
  assert.equal(routeHandlers[0].pattern, "**/*");
  assert.equal(wsHandlers.length, 1);
  assert.equal(wsHandlers[0].pattern, "**/*");

  const dispatchRoute = async (url, { method = "GET", resourceType = "fetch" } = {}) => {
    const calls = [];
    await routeHandlers[0].handler({
      request: () => ({ url: () => url, method: () => method, resourceType: () => resourceType }),
      continue: async () => calls.push({ action: "continue" }),
      abort: async code => calls.push({ action: "abort", code }),
      fulfill: async payload => calls.push({ action: "fulfill", payload }),
    });
    assert.equal(calls.length, 1, `expected single route action for ${url}`);
    return calls[0];
  };

  const pngRes = await dispatchRoute("http://127.0.0.1:45678/img/bg.png", { resourceType: "image" });
  assert.equal(pngRes.action, "fulfill");
  assert.equal(pngRes.payload.status, 200);
  assert.equal(pngRes.payload.contentType, "image/png");

  const svgRes = await dispatchRoute("http://127.0.0.1:45678/img/hair.svg?v=2", { resourceType: "image" });
  assert.equal(svgRes.action, "fulfill");
  assert.equal(svgRes.payload.status, 200);
  assert.equal(svgRes.payload.contentType, "image/svg+xml");

  for (const allowedUrl of [
    "http://127.0.0.1:45678/mods/cheat-extended.mod.zip",
    "http://localhost:8000/status",
    "http://[::1]:8000/status",
    "data:text/plain,hello",
    "blob:http://127.0.0.1:45678/uuid-1",
    "file:///tmp/host.html",
    "about:blank",
  ]) {
    const res = await dispatchRoute(allowedUrl);
    assert.equal(res.action, "continue", `expected continue for ${allowedUrl}`);
  }

  for (const evilUrl of [
    "https://evil.example/img/tracker.png",
    "https://api.github.com/repos/g2thub/Degrees-of-Lewdity_Cheat_Extended",
    "http://169.254.169.254/latest/meta-data/",
  ]) {
    const res = await dispatchRoute(evilUrl, { method: "POST", resourceType: "xhr" });
    assert.equal(res.action, "abort", `expected abort for ${evilUrl}`);
    assert.equal(res.code, "blockedbyclient");
  }

  const dispatchWs = async url => {
    const calls = [];
    await wsHandlers[0].handler({
      url: () => url,
      connectToServer: () => calls.push({ action: "connectToServer" }),
      close: () => calls.push({ action: "close" }),
    });
    assert.equal(calls.length, 1, `expected single ws action for ${url}`);
    return calls[0];
  };

  assert.equal((await dispatchWs("ws://127.0.0.1:45678/ws")).action, "connectToServer");
  assert.equal((await dispatchWs("wss://evil.example/exfil")).action, "close");

  assert.deepEqual(
    blockedRequests.map(item => item.url),
    [
      "https://evil.example/img/tracker.png",
      "https://api.github.com/repos/g2thub/Degrees-of-Lewdity_Cheat_Extended",
      "http://169.254.169.254/latest/meta-data/",
      "wss://evil.example/exfil",
    ],
  );
});

test("tools/e2e_browser_smoke.mjs passes node --check and installs catch-all isolation in run()", () => {
  childProcess.execFileSync(process.execPath, ["--check", E2E_SMOKE_PATH], { stdio: "pipe" });
  const source = fs.readFileSync(E2E_SMOKE_PATH, "utf8");
  assert.equal(source.includes('context.route("**/img/**"'), false);
  assert.equal(source.includes("installNetworkIsolation(context"), true);
});

test("e2e-browser.yml pins DoL commit, ZIP SHA-256 checksums, HTTPS curl, and Playwright 1.65.2", () => {
  const yamlText = fs.readFileSync(E2E_WORKFLOW_PATH, "utf8");
  const env = extractWorkflowEnv(yamlText);

  assert.equal(env.DOL_TAG, undefined, "mutable DOL_TAG must be removed");
  assert.equal(env.DOL_COMMIT, VERIFIED_DOL_COMMIT);
  assert.equal(env.DONOR_MODLOADER_ZIP_SHA256, VERIFIED_DONOR_SHA256);
  assert.equal(env.DEFAULT_MAPLEBIRCH_ZIP_SHA256, VERIFIED_MAPLEBIRCH_SHA256);
  assert.equal(env.PLAYWRIGHT_VERSION, VERIFIED_PLAYWRIGHT_VERSION);

  const prepScript = extractStepRunBlock(yamlText, "Prepare DoL 0.5.13.8 ModLoader host & MapleBirch ZIP");
  const pwScript = extractStepRunBlock(yamlText, "Install Playwright & Chromium in isolated scratch directory");
  for (const script of [prepScript, pwScript]) {
    childProcess.execFileSync("bash", ["-n", "-c", script], { stdio: "pipe" });
  }

  assert.equal(/\bgit\s+clone\b/.test(prepScript), false, "must not clone mutable tag");
  assert.equal(pwScript.includes("playwright@1\""), false, "must not float playwright@1");
  assert.match(pwScript, /playwright@\$PLAYWRIGHT_VERSION/);

  const curlLines = prepScript.split(/\r?\n/).filter(line => /\bcurl\b/.test(line));
  assert.ok(curlLines.length >= 3);
  for (const line of curlLines) {
    assert.match(line, /--proto\s+'=https'/);
    assert.match(line, /--proto-redir\s+'=https'/);
    assert.match(line, /--tlsv1\.2/);
  }
});

test("e2e-browser.yml host prep script enforces SHA-256 and commit SHA fail-closed behavior", () => {
  const yamlText = fs.readFileSync(E2E_WORKFLOW_PATH, "utf8");
  const workflowEnv = extractWorkflowEnv(yamlText);
  const prepScript = extractStepRunBlock(yamlText, "Prepare DoL 0.5.13.8 ModLoader host & MapleBirch ZIP");

  const validMbBytes = Buffer.from("valid-maplebirch-zip");
  const validDonorBytes = Buffer.from("valid-donor-zip");
  const sha256Hex = buf => crypto.createHash("sha256").update(buf).digest("hex");

  function runPrepScenario({ mbBytes, donorBytes, gitHeadCommit, customHostUrl = "" }) {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ce-e2e-prep-test-"));
    try {
      const binDir = path.join(tmpRoot, "bin");
      const cacheDir = path.join(tmpRoot, "cache");
      const mbSrc = path.join(tmpRoot, "mb.zip");
      const donorSrc = path.join(tmpRoot, "donor.zip");
      const hostSrc = path.join(tmpRoot, "custom-host.html");
      const curlLog = path.join(tmpRoot, "curl.log");
      const gitLog = path.join(tmpRoot, "git.log");
      const pyLog = path.join(tmpRoot, "py.log");

      fs.mkdirSync(binDir);
      fs.writeFileSync(mbSrc, mbBytes);
      fs.writeFileSync(donorSrc, donorBytes);
      fs.writeFileSync(hostSrc, "<html>custom-host</html>");

      fs.writeFileSync(
        path.join(binDir, "curl"),
        `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "${curlLog}"
out=""
url=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    --proto|--proto-redir|--retry) shift 2 ;;
    -*) shift ;;
    *) url="$1"; shift ;;
  esac
done
case "$url" in
  *maplebirch*) cp "${mbSrc}" "$out" ;;
  *DoL-ModLoader*) cp "${donorSrc}" "$out" ;;
  *custom-host*) cp "${hostSrc}" "$out" ;;
  *) echo "unexpected curl url: $url" >&2; exit 2 ;;
esac
`,
        { mode: 0o755 },
      );

      fs.writeFileSync(
        path.join(binDir, "git"),
        `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "${gitLog}"
if [ "$1" = "init" ]; then
  mkdir -p "$2/.git" "$2/devTools/tweego"
  cat > "$2/compile.sh" <<'EOF'
#!/usr/bin/env bash
printf '<html>vanilla-%s</html>' "\${FORCE_VERSION:-unknown}" > "Degrees of Lewdity \${FORCE_VERSION}.html"
EOF
  touch "$2/devTools/tweego/tweego_linux64"
  exit 0
fi
if [ "$1" = "-C" ]; then
  repo="$2"; shift 2
  case "$1" in
    remote|fetch|checkout) exit 0 ;;
    rev-parse) printf '%s\\n' "${gitHeadCommit}"; exit 0 ;;
  esac
fi
echo "unexpected git invocation" >&2
exit 2
`,
        { mode: 0o755 },
      );

      fs.writeFileSync(
        path.join(binDir, "python3"),
        `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "${pyLog}"
out=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --output) out="$2"; shift 2 ;;
    *) shift ;;
  esac
done
printf '<html>prepared-host</html>' > "$out"
`,
        { mode: 0o755 },
      );

      const res = childProcess.spawnSync("bash", ["-c", prepScript], {
        cwd: tmpRoot,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${binDir}:${process.env.PATH}`,
          HOST_CACHE_DIR: cacheDir,
          DOL_SOURCE_REPO: workflowEnv.DOL_SOURCE_REPO,
          DOL_VERSION: workflowEnv.DOL_VERSION,
          DOL_COMMIT: workflowEnv.DOL_COMMIT,
          DONOR_MODLOADER_ZIP_URL: workflowEnv.DONOR_MODLOADER_ZIP_URL,
          DONOR_MODLOADER_ZIP_SHA256: sha256Hex(validDonorBytes),
          DEFAULT_MAPLEBIRCH_ZIP_URL: workflowEnv.DEFAULT_MAPLEBIRCH_ZIP_URL,
          DEFAULT_MAPLEBIRCH_ZIP_SHA256: sha256Hex(validMbBytes),
          INPUT_HOST_URL: customHostUrl,
          SECRET_HOST_URL: "",
          INPUT_MB_URL: "",
          SECRET_MB_URL: "",
          INPUT_EXCLUDES: "",
        },
      });

      return {
        status: res.status,
        stderr: res.stderr,
        hasMbCache: fs.existsSync(path.join(cacheDir, "maplebirch-0.5.13.8-v5.6.7.mod.zip")),
        hasHostCache: fs.existsSync(path.join(cacheDir, "DoL-0.5.13.8-ModLoader.html")),
        curlLog: fs.existsSync(curlLog) ? fs.readFileSync(curlLog, "utf8") : "",
        gitLog: fs.existsSync(gitLog) ? fs.readFileSync(gitLog, "utf8") : "",
        pyRan: fs.existsSync(pyLog),
      };
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  const ok = runPrepScenario({
    mbBytes: validMbBytes,
    donorBytes: validDonorBytes,
    gitHeadCommit: VERIFIED_DOL_COMMIT,
  });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.hasMbCache, true);
  assert.equal(ok.hasHostCache, true);
  assert.equal(ok.pyRan, true);
  assert.match(ok.gitLog, new RegExp(`fetch --depth 1 origin ${VERIFIED_DOL_COMMIT}`));
  assert.match(ok.gitLog, new RegExp(`checkout --detach ${VERIFIED_DOL_COMMIT}`));
  const okCurls = ok.curlLog.trim().split(/\r?\n/);
  assert.equal(okCurls.length, 2);
  for (const call of okCurls) {
    assert.match(call, /--proto =https/);
    assert.match(call, /--proto-redir =https/);
    assert.match(call, /--tlsv1\.2/);
  }

  const customOk = runPrepScenario({
    mbBytes: validMbBytes,
    donorBytes: validDonorBytes,
    gitHeadCommit: VERIFIED_DOL_COMMIT,
    customHostUrl: "https://example.invalid/custom-host.html",
  });
  assert.equal(customOk.status, 0, customOk.stderr);
  assert.equal(customOk.hasHostCache, true);
  assert.equal(customOk.pyRan, false);
  for (const call of customOk.curlLog.trim().split(/\r?\n/)) {
    assert.match(call, /--proto =https/);
    assert.match(call, /--proto-redir =https/);
    assert.match(call, /--tlsv1\.2/);
  }

  const badMb = runPrepScenario({
    mbBytes: Buffer.from("tampered-maplebirch"),
    donorBytes: validDonorBytes,
    gitHeadCommit: VERIFIED_DOL_COMMIT,
  });
  assert.notEqual(badMb.status, 0);
  assert.equal(badMb.hasMbCache, false);
  assert.equal(badMb.pyRan, false);

  const badDonor = runPrepScenario({
    mbBytes: validMbBytes,
    donorBytes: Buffer.from("tampered-donor"),
    gitHeadCommit: VERIFIED_DOL_COMMIT,
  });
  assert.notEqual(badDonor.status, 0);
  assert.equal(badDonor.hasHostCache, false);
  assert.equal(badDonor.pyRan, false);

  const badCommit = runPrepScenario({
    mbBytes: validMbBytes,
    donorBytes: validDonorBytes,
    gitHeadCommit: "0000000000000000000000000000000000000000",
  });
  assert.notEqual(badCommit.status, 0);
  assert.equal(badCommit.hasHostCache, false);
  assert.equal(badCommit.pyRan, false);
});
