import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
const CJS = path.join(ROOT, 'fixtures', 'cjs-app');
const ESM = path.join(ROOT, 'fixtures', 'esm-app');
fs.mkdirSync(RESULTS, { recursive: true });

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function run(nodeExe, args, options = {}) {
  const result = spawnSync(nodeExe, args, {
    cwd: options.cwd || ROOT,
    env: options.env ? { ...process.env, ...options.env } : process.env,
    encoding: 'utf8',
    timeout: 15000,
  });
  return {
    status: result.status,
    signal: result.signal,
    error: result.error?.message || null,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function loadJsonOutput(outFile) {
  try { return JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { return null; }
}

function discoverVersions() {
  const candidates = [
    { line: '26', exe: process.execPath },
    { line: '24', exe: 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm\\v24.13.1\\node.exe' },
    { line: '22', exe: 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm\\v22.21.1\\node.exe' },
  ];
  return candidates.map((candidate) => {
    try {
      return {
        line: candidate.line,
        executable: candidate.exe,
        version: execFileSync(candidate.exe, ['--version'], { encoding: 'utf8' }).trim(),
        available: true,
      };
    } catch (error) {
      return {
        line: candidate.line,
        executable: candidate.exe,
        available: false,
        error: error.message,
      };
    }
  });
}

function getVscodeVersion() {
  try {
    return execSync('"C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd" --version', {
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
    }).trim().split(/\r?\n/);
  } catch {
    return ['unknown'];
  }
}

function testPreloadMechanisms(nodeExe, version) {
  const outCjs = path.join(RESULTS, `cjs-${version.replace(/\W/g, '-')}.json`);
  const outEsm = path.join(RESULTS, `esm-${version.replace(/\W/g, '-')}.json`);
  fs.rmSync(outCjs, { force: true });
  fs.rmSync(outEsm, { force: true });

  const claimFile = path.join(os.tmpdir(), `fsp003-${crypto.randomUUID()}.claim`);
  const common = {
    FSP003_WORKSPACE_ROOT: ROOT,
    FSP003_EXCLUDED_DIRS: 'generated-excluded',
    FSP003_CLAIM_FILE: claimFile,
    FSP003_TARGET_TOKEN: crypto.randomUUID(),
  };

  const baselineCjs = run(nodeExe, [path.join(CJS, 'compiled', 'main.js')], {
    cwd: CJS,
    env: { FSP003_APP_OUT: outCjs },
  });
  const hookedCjs = run(nodeExe, ['--require', path.join(ROOT, 'preload', 'preload-cjs.cjs'), path.join(CJS, 'compiled', 'main.js')], {
    cwd: CJS,
    env: { ...common, FSP003_APP_OUT: outCjs, FSP003_HOOK_LOG: path.join(RESULTS, `hook-cjs-${version.replace(/\W/g, '-')}.json`) },
  });

  const baselineEsm = run(nodeExe, [path.join(ESM, 'compiled', 'main.js')], {
    cwd: ESM,
    env: { FSP003_APP_OUT: outEsm },
  });
  fs.rmSync(claimFile, { force: true });
  const esmClaimFile = path.join(os.tmpdir(), `fsp003-${crypto.randomUUID()}.claim`);
  const esmPreloadUrl = pathToFileURL(path.join(ROOT, 'preload', 'preload-esm.mjs')).href;
  const hookedEsm = run(nodeExe, ['--import', esmPreloadUrl, path.join(ESM, 'compiled', 'main.js')], {
    cwd: ESM,
    env: {
      ...common,
      FSP003_CLAIM_FILE: esmClaimFile,
      FSP003_APP_OUT: outEsm,
      FSP003_HOOK_LOG: path.join(RESULTS, `hook-esm-${version.replace(/\W/g, '-')}.json`),
    },
  });

  const probeModes = {};
  for (const mode of ['worker', 'spawn', 'fork', 'cluster']) {
    const probeClaim = path.join(os.tmpdir(), `fsp003-${crypto.randomUUID()}.claim`);
    probeModes[mode] = run(nodeExe, [
      '--require',
      path.join(ROOT, 'preload', 'preload-cjs.cjs'),
      path.join(ROOT, 'suite', 'process-probes.cjs'),
      mode,
    ], {
      cwd: ROOT,
      env: {
        FSP003_WORKSPACE_ROOT: ROOT,
        FSP003_CLAIM_FILE: probeClaim,
        FSP003_TARGET_TOKEN: crypto.randomUUID(),
      },
    });
  }

  const cjsMain = path.join(CJS, 'compiled', 'main.js');
  const esmMainUrl = pathToFileURL(path.join(ESM, 'compiled', 'main.js')).href;
  const cjsPreload = path.join(ROOT, 'preload', 'preload-cjs.cjs');
  const esmPreload = pathToFileURL(path.join(ROOT, 'preload', 'preload-esm.mjs')).href;
  const secondaryCjs = path.join(ROOT, 'preload', 'secondary-loader.cjs');
  const secondaryEsm = pathToFileURL(path.join(ROOT, 'preload', 'secondary-loader-esm.mjs')).href;

  const failureScenarios = {
    missingCjsPreload: run(nodeExe, ['--require', path.join(ROOT, 'preload', 'missing.cjs'), cjsMain], { cwd: CJS }),
    registerFail: run(nodeExe, ['--require', cjsPreload, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_FAIL_MODE: 'register-fail', FSP003_APP_OUT: path.join(RESULTS, 'register-fail-output.json') },
    }),
    throwTransform: run(nodeExe, ['--require', cjsPreload, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_FAIL_MODE: 'throw-transform', FSP003_APP_OUT: path.join(RESULTS, 'throw-transform-output.json') },
    }),
    invalidTransform: run(nodeExe, ['--require', cjsPreload, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_FAIL_MODE: 'invalid-transform', FSP003_APP_OUT: path.join(RESULTS, 'invalid-transform-output.json') },
    }),
    conflictAbort: run(nodeExe, ['--require', cjsPreload, '--require', secondaryCjs, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_FAIL_MODE: 'conflict-abort', FSP003_APP_OUT: path.join(RESULTS, 'conflict-output.json') },
    }),
    chainCjs: run(nodeExe, ['--require', cjsPreload, '--require', secondaryCjs, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_APP_OUT: path.join(RESULTS, 'chain-cjs-output.json') },
    }),
    chainEsm: run(nodeExe, ['--import', esmPreload, '--import', secondaryEsm, './compiled/main.js'], {
      cwd: ESM,
      env: { ...common, FSP003_CLAIM_FILE: path.join(os.tmpdir(), `fsp003-${crypto.randomUUID()}.claim`) },
    }),
    lineShiftUnmapped: run(nodeExe, ['--require', cjsPreload, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_TRANSFORM_MODE: 'line-shift-unmapped', FSP003_APP_OUT: path.join(RESULTS, 'unmapped-output.json') },
    }),
    lineShiftRemapped: run(nodeExe, ['--require', cjsPreload, cjsMain], {
      cwd: CJS,
      env: { ...common, FSP003_TRANSFORM_MODE: 'line-shift-remapped', FSP003_APP_OUT: path.join(RESULTS, 'remapped-output.json') },
    }),
    deregisterCjs: run(nodeExe, [
      '--require',
      cjsPreload,
      '-e',
      'globalThis.__FSP003_HOOKS__.deregister(); require(process.argv[1]); process.stdout.write(JSON.stringify({deregistered: globalThis.__FSP003_HOOKS__.deregistered, transformedList: globalThis.__FSP003_XFORM_LOG__ || []}))',
      path.join(CJS, 'compiled', 'helper.js'),
    ], { cwd: CJS, env: common }),
  };

  fs.rmSync(claimFile, { force: true });
  fs.rmSync(esmClaimFile, { force: true });

  return {
    baselineCjs,
    hookedCjs,
    baselineEsm,
    hookedEsm,
    probeModes,
    failureScenarios,
    cjsReport: loadJsonOutput(outCjs),
    esmReport: loadJsonOutput(outEsm),
  };
}

const versions = discoverVersions();
const tscVersion = execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), '--version'], {
  encoding: 'utf8',
}).trim();

const perVersion = {};
for (const item of versions) {
  perVersion[item.line] = item.available
    ? testPreloadMechanisms(item.executable, item.version)
    : { available: false, error: item.error };
}

const evidence = {
  runTimestamp: new Date().toISOString(),
  environment: {
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    vscode: getVscodeVersion(),
    typescript: tscVersion,
  },
  versions,
  perVersion,
  commands: [
    'npm install',
    'npm run build',
    'node --require preload/preload-cjs.cjs fixtures/cjs-app/compiled/main.js',
    'node --import preload/preload-esm.mjs fixtures/esm-app/compiled/main.js',
  ],
};

fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
