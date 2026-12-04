/**
 * FSP-001 orchestrator.
 *
 * Runs the integration suite twice in the installed VS Code:
 *   mode=off : baseline — extension loaded, no tracker registered.
 *   mode=on  : observed — DebugAdapterTracker registered for '*'.
 *
 * Captures exact software versions, compares fixture side-effect markers
 * byte-for-byte, audits tracker logs against RFS-001/RFS-002 allowlist and
 * non-mutation requirements, and writes results/comparison.json.
 */
import { runTests } from '@vscode/test-electron';
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const MODE_FILE = path.join(ROOT, '.mode');
const RESULTS = path.join(ROOT, 'results');
const VSCODE_PATH = 'C:\\Program Files\\Microsoft VS Code\\Code.exe';
const VSCODE_CLI_PATH = 'C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd';

function setMode(mode) { fs.writeFileSync(MODE_FILE, mode); }

function getVersions() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  let vscodeVersion = 'unknown';
  try {
    vscodeVersion = execSync(`"${VSCODE_CLI_PATH}" --version`, { encoding: 'utf8', timeout: 10000 })
      .trim()
      .split(/\r?\n/)
      .join(' / ');
  } catch { /* fallback */ }
  let tsVersion = 'unknown';
  try {
    tsVersion = execSync('npx tsc --version', { cwd: ROOT, encoding: 'utf8', timeout: 10000 }).trim();
  } catch { /* fallback */ }
  return {
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    node: process.version,
    vscode: vscodeVersion,
    typescript: tsVersion,
    testElectronPackage: pkg.devDependencies['@vscode/test-electron'],
  };
}

async function runOnce(mode) {
  setMode(mode);
  fs.rmSync(path.join(RESULTS, `suite-${mode}.json`), { force: true });
  fs.rmSync(path.join(RESULTS, `markers-${mode}.txt`), { force: true });
  console.log(`\n=== FSP-001 run: mode=${mode} ===`);
  try {
    const exitCode = await runTests({
      vscodeExecutablePath: VSCODE_PATH,
      extensionDevelopmentPath: path.join(ROOT, 'ext'),
      extensionTestsPath: path.join(ROOT, 'suite', 'index.js'),
      launchArgs: [ROOT, '--disable-extensions', '--disable-workspace-trust', '--disable-gpu', '--skip-welcome'],
    });
    console.log(`mode=${mode}: VS Code test exit code ${exitCode}`);
    return exitCode === 0;
  } catch (e) {
    console.error(`mode=${mode}: runTests failed:`, e && e.message ? e.message : e);
    return false;
  }
}

function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function auditTrackerNoPayloads(tracker) {
  if (!tracker) return { ok: false, reason: 'tracker log missing' };
  const serialized = JSON.stringify(tracker);
  const forbiddenKeys = ['"arguments"', '"body"', '"variables"', '"stackFrames"'];
  const forbiddenValues = ['pause 0', 'pause 1', 'side-effect:5', 'start:3'];
  const hitKeys = forbiddenKeys.filter((k) => serialized.includes(k));
  const hitValues = forbiddenValues.filter((v) => serialized.includes(v));
  const violations = Array.isArray(tracker.violations) ? tracker.violations : [];
  const ok = hitKeys.length === 0 && hitValues.length === 0 && violations.length === 0;
  return { ok, hitKeys, hitValues, violationsCount: violations.length };
}

async function main() {
  fs.mkdirSync(RESULTS, { recursive: true });
  fs.rmSync(path.join(RESULTS, 'tracker-on.json'), { force: true });
  fs.rmSync(path.join(RESULTS, 'comparison.json'), { force: true });

  const versions = getVersions();
  const modes = (process.env.FSP001_MODES || 'off,on').split(',');

  // Baseline first (no tracker), then the observed run.
  const baselineOk = modes.includes('off') ? await runOnce('off') : null;
  const observedOk = modes.includes('on') ? await runOnce('on') : null;

  const baseline = loadJson(path.join(RESULTS, 'suite-off.json'));
  const observed = loadJson(path.join(RESULTS, 'suite-on.json'));
  const tracker = loadJson(path.join(RESULTS, 'tracker-on.json'));

  const markersOff = baseline ? (baseline.markers || '') : null;
  const markersOn = observed ? (observed.markers || '') : null;
  const markersIdentical =
    markersOff !== null && markersOn !== null && markersOff === markersOn;

  const payloadAudit = auditTrackerNoPayloads(tracker);

  const comparison = {
    runDate: new Date().toISOString(),
    versions,
    baselineExitOk: baselineOk,
    observedExitOk: observedOk,
    baselineSuite: baseline,
    observedSuite: observed,
    markerComparison: {
      identical: markersIdentical,
      baselineLines: markersOff ? markersOff.trim().split(/\r?\n/).length : 0,
      observedLines: markersOn ? markersOn.trim().split(/\r?\n/).length : 0,
      content: markersOn,
    },
    trackerRun: tracker,
    payloadAudit,
    acceptance: {},
  };

  // Acceptance criteria (FSP-001 pass criteria + RFS-001/RFS-002).
  const A = comparison.acceptance;
  const cats = (tracker && tracker.categories) || {};
  A.sessionIdentified = !!(
    observed && observed.steps.sessionStarted
    && tracker && Array.isArray(tracker.sessions) && tracker.sessions.length > 0
    && Array.isArray(tracker.vscodeSessions)
    && tracker.vscodeSessions.some((e) => e.event === 'onDidStartDebugSession')
    && tracker.vscodeSessions.some((e) => e.event === 'onDidTerminateDebugSession')
  );
  A.relevantDapTrafficObserved = !!(
    tracker
    && (cats['da->editor event stopped'] > 0)
    && (cats['editor->da request stackTrace'] > 0)
    && (cats['editor->da request scopes'] > 0)
    && (cats['editor->da request variables'] > 0)
    && (cats['editor->da request next'] > 0)
    && (cats['editor->da request stepIn'] > 0)
    && (cats['editor->da request continue'] > 0)
    && (cats['editor->da request pause'] > 0)
    && (cats['editor->da request setBreakpoints'] > 0)
  );
  A.debuggerControlsBehaveSameAsBaseline = Boolean(
    markersIdentical
    && baselineOk && observedOk
    && baseline && observed
    && baseline.failures.length === 0 && observed.failures.length === 0
    && baseline.markersComplete && observed.markersComplete
    && observed.steps.breakpointHit && observed.steps.breakpointHit.mappedToOriginalTs
    && baseline.steps.breakpointHit && baseline.steps.breakpointHit.mappedToOriginalTs
    && observed.steps.stepOver && baseline.steps.stepOver
    && observed.steps.stepIn && baseline.steps.stepIn
    && observed.steps.secondBreakpointStop && baseline.steps.secondBreakpointStop
    && observed.steps.pauseWhileRunning && baseline.steps.pauseWhileRunning
    && observed.steps.sessionTerminated && baseline.steps.sessionTerminated
    && observed.steps.variablesObserved && baseline.steps.variablesObserved
  );
  A.noFullMessagesRetained = payloadAudit.ok;
  A.trackerDoesNotMutateMessages = Boolean(
    tracker
    && tracker.mutationCount === 0
    && tracker.sessions.some((s) => s.messageCount > 0)
    && observedOk
    && markersIdentical
  );

  fs.writeFileSync(
    path.join(RESULTS, 'comparison.json'),
    JSON.stringify(comparison, null, 2));

  const allPass = Object.values(A).every(Boolean);
  console.log('\n=== FSP-001 acceptance ===');
  for (const [k, v] of Object.entries(A)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
  console.log(`\nFSP-001 overall: ${allPass ? 'PASS' : 'FAIL'}`);
  process.exit(allPass ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
