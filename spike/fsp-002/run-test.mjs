/**
 * FSP-002 orchestrator.
 *
 * 1. Snapshots exact versions, fixture file hashes/bytes, relevant environment
 *    state (without storing raw credentials/values), and temp-dir state.
 * 2. Runs VS Code test host in baseline mode (unmodified .vscode/launch.json).
 * 3. Runs VS Code test host in experiment mode (in-memory cloned config with
 *    --require bootstrap in runtimeArgs + all failure/cleanup scenarios).
 * 4. Re-snapshots fixture files, env state, and temp dirs to verify strict
 *    non-persistence and cleanup, tests an unrelated Node process for zero
 *    leakage, compares baseline vs injected behavior, and writes
 *    results/comparison.json.
 */
import { runTests } from '@vscode/test-electron';
import { execSync, spawnSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const FIXTURE_DIR = path.join(ROOT, 'fixture');
const RESULTS = path.join(ROOT, 'results');
const VSCODE_PATH = 'C:\\Program Files\\Microsoft VS Code\\Code.exe';
const VSCODE_CLI_PATH = 'C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd';

function getVersions() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  let vscodeVersion = 'unknown';
  try {
    vscodeVersion = execSync(`"${VSCODE_CLI_PATH}" --version`, { encoding: 'utf8', timeout: 10000 })
      .trim()
      .split(/\r?\n/)
      .join(' / ');
  } catch {}
  let tsVersion = 'unknown';
  try {
    tsVersion = execSync('npx tsc --version', { cwd: ROOT, encoding: 'utf8', timeout: 10000 }).trim();
  } catch {}
  return {
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    node: process.version,
    vscode: vscodeVersion,
    typescript: tsVersion,
    testElectronPackage: pkg.devDependencies['@vscode/test-electron'],
  };
}

function hashFile(p) {
  const buf = fs.readFileSync(p);
  return {
    bytes: buf.length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  };
}

function snapshotTree(dir, base = dir) {
  const out = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      Object.assign(out, snapshotTree(full, base));
    } else if (entry.isFile()) {
      out[rel] = hashFile(full);
    }
  }
  return out;
}

function snapshotSafeEnv() {
  const keys = ['NODE_OPTIONS', 'NODE_PATH', 'NODE_EXTRA_CA_CERTS', 'FSP002_OUT', 'FSP002_TEMP_CONFIG'];
  const snap = {};
  for (const k of keys) {
    const val = process.env[k];
    snap[k] = val === undefined
      ? { present: false }
      : { present: true, sha256: crypto.createHash('sha256').update(val).digest('hex') };
  }
  return snap;
}

function listFsp002TempDirs() {
  return fs.readdirSync(os.tmpdir(), { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('fsp002 temp '))
    .map((d) => d.name);
}

async function runSuiteMode(suiteMode) {
  console.log(`\n=== FSP-002 run: mode=${suiteMode} ===`);
  const prev = process.env.FSP002_SUITE_MODE;
  process.env.FSP002_SUITE_MODE = suiteMode;
  try {
    const exitCode = await runTests({
      vscodeExecutablePath: VSCODE_PATH,
      extensionDevelopmentPath: path.join(ROOT, 'ext'),
      extensionTestsPath: path.join(ROOT, 'suite', 'index.js'),
      launchArgs: [FIXTURE_DIR, '--disable-extensions', '--disable-workspace-trust', '--disable-gpu', '--skip-welcome'],
    });
    console.log(`mode=${suiteMode}: VS Code test exit code ${exitCode}`);
    return exitCode === 0;
  } catch (e) {
    console.error(`mode=${suiteMode}: runTests failed:`, e && e.message ? e.message : e);
    return false;
  } finally {
    if (prev === undefined) delete process.env.FSP002_SUITE_MODE;
    else process.env.FSP002_SUITE_MODE = prev;
  }
}

function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

async function main() {
  fs.mkdirSync(RESULTS, { recursive: true });
  fs.rmSync(path.join(RESULTS, 'baseline.json'), { force: true });
  fs.rmSync(path.join(RESULTS, 'experiment.json'), { force: true });
  fs.rmSync(path.join(RESULTS, 'comparison.json'), { force: true });

  // Clean any stale temp dirs before measurement so leftovers reflect this run only.
  for (const name of listFsp002TempDirs()) {
    fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
  }

  const versions = getVersions();
  const fixtureBefore = snapshotTree(FIXTURE_DIR);
  const envBefore = snapshotSafeEnv();
  const tempDirsBefore = listFsp002TempDirs();

  const baselineExitOk = await runSuiteMode('baseline');
  const experimentExitOk = await runSuiteMode('experiment');

  const fixtureAfter = snapshotTree(FIXTURE_DIR);
  const envAfter = snapshotSafeEnv();
  const tempDirsAfter = listFsp002TempDirs();

  // Unrelated external Node process isolation check after runs complete.
  const unrelatedNodeProbe = spawnSync(
    process.execPath,
    [
      '-e',
      'process.stdout.write(JSON.stringify({ bootstrapLoaded: Boolean(globalThis.__FSP002_BOOTSTRAP__), hasBootstrapRequire: process.execArgv.some((a, i, arr) => (arr[i - 1] === "--require" || arr[i - 1] === "-r") && a.includes("bootstrap.cjs")) }))',
    ],
    { encoding: 'utf8' },
  );
  let unrelatedProbeParsed = null;
  try { unrelatedProbeParsed = JSON.parse(unrelatedNodeProbe.stdout || 'null'); } catch {}

  const baseline = loadJson(path.join(RESULTS, 'baseline.json'));
  const experiment = loadJson(path.join(RESULTS, 'experiment.json'));
  const injected = experiment ? experiment.injected : null;
  const fm = experiment ? experiment.failuresMatrix : {};

  const fixtureUnchanged = JSON.stringify(fixtureBefore) === JSON.stringify(fixtureAfter);
  const launchJsonBefore = fixtureBefore['.vscode/launch.json'] || null;
  const launchJsonAfter = fixtureAfter['.vscode/launch.json'] || null;
  const launchJsonByteIdentical =
    Boolean(launchJsonBefore && launchJsonAfter)
    && launchJsonBefore.bytes === launchJsonAfter.bytes
    && launchJsonBefore.sha256 === launchJsonAfter.sha256;
  const envUnchanged = JSON.stringify(envBefore) === JSON.stringify(envAfter);

  const baseApp = baseline && baseline.appReport;
  const injApp = injected && injected.appReport;
  const baseTrk = baseline && baseline.tracker;
  const injTrk = injected && injected.tracker;

  const appBehaviorMatch = Boolean(
    baseApp && injApp
    && JSON.stringify(baseApp.args) === JSON.stringify(injApp.args)
    && baseApp.userCustomVar === injApp.userCustomVar
    && baseApp.hasUserMaxOldSpace && injApp.hasUserMaxOldSpace
    && baseApp.hasJsDebugBootloader && injApp.hasJsDebugBootloader
    && baseApp.execArgvHasTraceWarnings && injApp.execArgvHasTraceWarnings
    && baseApp.sum === injApp.sum
    && JSON.stringify(baseApp.labels) === JSON.stringify(injApp.labels)
    && baseApp.done && injApp.done
    && baseTrk && injTrk
    && JSON.stringify(baseTrk.stdout) === JSON.stringify(injTrk.stdout)
    && JSON.stringify(baseTrk.stderr) === JSON.stringify(injTrk.stderr)
    && JSON.stringify(baseTrk.exitCodes) === JSON.stringify(injTrk.exitCodes)
  );

  const debuggerPreserved = Boolean(
    baseline && injected
    && baseline.failures.length === 0
    && injected.failures.length === 0
    && baseline.steps.breakpointHit && baseline.steps.breakpointHit.mappedToOriginalTs
    && injected.steps.breakpointHit && injected.steps.breakpointHit.mappedToOriginalTs
    && baseline.steps.stepOver && injected.steps.stepOver
    && baseline.steps.stepIn && injected.steps.stepIn
    && baseline.steps.secondBreakpointStop && injected.steps.secondBreakpointStop
    && baseline.steps.pauseWhileRunning && injected.steps.pauseWhileRunning
    && baseline.steps.sessionTerminated && injected.steps.sessionTerminated
    && injTrk && injTrk.mutationCount === 0
  );

  const criteria = {
    bootstrapLoadedBeforeEntry: Boolean(
      injApp && injApp.bootstrapVisibleAtEntry && injApp.bootstrapLoadedBeforeApp
      && injected.bootstrapLog && injected.bootstrapLog.loaded && injected.bootstrapLog.initialized
    ) ? 'PASS' : 'FAIL',
    debuggerPreserved: (baselineExitOk && experimentExitOk && debuggerPreserved) ? 'PASS' : 'FAIL',
    launchJsonByteIdentical: launchJsonByteIdentical ? 'PASS' : 'FAIL',
    projectFilesUnmodified: fixtureUnchanged ? 'PASS' : 'FAIL',
    nodeOptionsPreserved: Boolean(
      injApp && injApp.hasUserMaxOldSpace && injApp.hasJsDebugBootloader
      && injected && injected.builtSummary && injected.builtSummary.preservedUserNodeOptions === '--max-old-space-size=512'
    ) ? 'PASS' : 'FAIL',
    appBehaviorIdentical: appBehaviorMatch ? 'PASS' : 'FAIL',
    unrelatedProcessesIsolated: Boolean(
      injApp && injApp.childProbeResult
      && injApp.childProbeResult.bootstrapLoaded === false
      && injApp.childProbeResult.hasBootstrapRequire === false
      && unrelatedProbeParsed
      && unrelatedProbeParsed.bootstrapLoaded === false
      && unrelatedProbeParsed.hasBootstrapRequire === false
    ) ? 'PASS' : 'FAIL',
    cleanupAndNonPersistence: Boolean(
      envUnchanged
      && tempDirsBefore.length === 0
      && tempDirsAfter.length === 0
      && injected && injected.builtSummary
      && injected.builtSummary.tempDirExistedBeforeRun
      && !injected.builtSummary.tempDirExistsAfterTermination
      && fm.interruptedSessionCleanup && fm.interruptedSessionCleanup.tempDirCleanedAfterTermination
    ) ? 'PASS' : 'FAIL',
    failureHandlingSafe: Boolean(
      fm.missingBootstrapPreLaunchGuard && fm.missingBootstrapPreLaunchGuard.guardRejectedInjection && fm.missingBootstrapPreLaunchGuard.failOpenFallbackSucceeded
      && fm.bootstrapInitThrow && fm.bootstrapInitThrow.debuggerPreserved && fm.bootstrapInitThrow.appCompleted
      && fm.unexpectedMalformedConfig && fm.unexpectedMalformedConfig.debuggerPreserved && fm.unexpectedMalformedConfig.appCompleted
      && fm.targetEarlyExit && fm.targetEarlyExit.terminated && fm.targetEarlyExit.tempDirCleanedAfterTermination
      && fm.unsupportedLaunchConfig && fm.unsupportedLaunchConfig.rejected && !fm.unsupportedLaunchConfig.tempDirCreated
    ) ? 'PASS' : 'FAIL',
  };

  const comparison = {
    runDate: new Date().toISOString(),
    versions,
    baselineExitOk,
    experimentExitOk,
    nonPersistence: {
      fixtureFilesCountBefore: Object.keys(fixtureBefore).length,
      fixtureFilesCountAfter: Object.keys(fixtureAfter).length,
      fixtureUnchanged,
      launchJsonBefore,
      launchJsonAfter,
      launchJsonByteIdentical,
      envBefore,
      envAfter,
      envUnchanged,
      tempDirsBefore,
      tempDirsAfter,
    },
    unrelatedProcessProbe: {
      exitCode: unrelatedNodeProbe.status,
      parsed: unrelatedProbeParsed,
      childProbeInsideInjectedSession: injApp ? injApp.childProbeResult : null,
    },
    appBehaviorComparison: {
      match: appBehaviorMatch,
      baseline: baseApp,
      injected: injApp,
      baselineStdout: baseTrk ? baseTrk.stdout : null,
      injectedStdout: injTrk ? injTrk.stdout : null,
      baselineStderr: baseTrk ? baseTrk.stderr : null,
      injectedStderr: injTrk ? injTrk.stderr : null,
      baselineExitCodes: baseTrk ? baseTrk.exitCodes : null,
      injectedExitCodes: injTrk ? injTrk.exitCodes : null,
    },
    debuggerComparison: {
      preserved: debuggerPreserved,
      baselineSteps: baseline ? baseline.steps : null,
      injectedSteps: injected ? injected.steps : null,
      baselineDapCategories: baseTrk ? baseTrk.categories : null,
      injectedDapCategories: injTrk ? injTrk.categories : null,
      injectedTrackerMutationCount: injTrk ? injTrk.mutationCount : null,
    },
    failureScenarios: fm,
    acceptanceCriteria: criteria,
  };

  fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(comparison, null, 2));

  const allPass = Object.values(criteria).every((v) => v === 'PASS');
  console.log('\n=== FSP-002 acceptance ===');
  for (const [k, v] of Object.entries(criteria)) console.log(`${v.padEnd(14)} ${k}`);
  console.log(`\nFSP-002 overall: ${allPass ? 'PASS' : 'FAIL'}`);
  process.exit(allPass ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
