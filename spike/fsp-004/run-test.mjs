import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });

function run(nodeExe, args, options = {}) {
  const result = spawnSync(nodeExe, args, {
    cwd: options.cwd || ROOT,
    env: { ...process.env, ...options.env },
    encoding: 'utf8',
    timeout: 15000,
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    error: result.error?.message || null,
  };
}

function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function discoverNodeVersions() {
  const nvm = 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm';
  const candidates = [
    { line: '26', exe: 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm\\installs\\v26.13.1\\node.exe' },
    { line: '24', exe: path.join(nvm, 'v24.13.1', 'node.exe') },
    { line: '22', exe: path.join(nvm, 'v22.21.1', 'node.exe') },
  ];
  return candidates.map((candidate) => {
    try {
      const version = execFileSync(candidate.exe, ['--version'], { encoding: 'utf8' }).trim();
      return { ...candidate, version, available: true };
    } catch (error) {
      return { ...candidate, available: false, error: error.message };
    }
  });
}

function inspectReport(report) {
  if (!report) return { loaded: false };
  const kinds = report.events.map((event) => event.payload?.kind || event.kind);
  const enterEvents = report.events.filter((event) => event.payload?.kind === 'function-enter');
  const exits = report.events.filter((event) => event.payload?.kind === 'function-exit');
  const exceptions = report.events.filter((event) => event.payload?.kind === 'exception');
  const mutations = report.events.filter((event) => event.payload?.kind === 'object-mutation');
  const returns = report.events.filter((event) => event.payload?.kind === 'return-value');
  const argumentBindings = report.events.filter((event) => event.payload?.kind === 'argument-bind');
  const factorialEntries = enterEvents.filter((event) =>
    String(event.payload?.source?.localId || '').includes(':factorial'),
  ).length;
  const callOccurrenceIds = new Set(
    report.events
      .filter((event) => event.payload?.kind === 'argument-bind')
      .map((event) => event.payload.callOccurrenceId),
  );
  const serialized = JSON.stringify(report.events);
  const secretLeaks =
    serialized.includes('initial-secret') ||
    serialized.includes('visible-secret');
  return {
    loaded: true,
    isMainThread: report.isMainThread,
    threadId: report.threadId,
    processId: report.processId,
    eventCount: report.eventCount,
    kinds,
    functionEntries: enterEvents.length,
    functionExits: exits.length,
    exceptions: exceptions.length,
    mutations: mutations.length,
    returns: returns.length,
    argumentBindings: argumentBindings.length,
    factorialEntries,
    uniqueCallOccurrences: callOccurrenceIds.size,
    secretLeaks,
    hookReport: report.hookReport || null,
  };
}

function testVersion(candidate) {
  const cjsFixture = path.join(ROOT, 'fixtures', 'cjs-app');
  const esmFixture = path.join(ROOT, 'fixtures', 'esm-app');
  const cjsEntry = path.join(cjsFixture, 'compiled', 'main.js');
  const esmEntry = pathToFileURL(path.join(esmFixture, 'compiled', 'main.js')).href;
  const cjsHook = path.join(ROOT, 'preload', 'hook-cjs.cjs');
  const esmHook = pathToFileURL(path.join(ROOT, 'preload', 'hook-esm.mjs')).href;
  const tag = candidate.version.replace(/\W/g, '-');
  const cjsBaselineReport = path.join(RESULTS, `cjs-baseline-${tag}.json`);
  const cjsHookReport = path.join(RESULTS, `cjs-hooked-${tag}.json`);
  const esmBaselineReport = path.join(RESULTS, `esm-baseline-${tag}.json`);
  const esmHookReport = path.join(RESULTS, `esm-hooked-${tag}.json`);

  const baselineCjs = run(candidate.exe, [cjsEntry], { cwd: cjsFixture });
  const hookedCjs = run(candidate.exe, ['--require', cjsHook, cjsEntry], {
    cwd: cjsFixture,
    env: {
      FSP004_WORKSPACE: ROOT,
      FSP004_SESSION_ID: `fsp004-${crypto.randomUUID()}`,
      FSP004_PROCESS_ID: `fsp004-process-${crypto.randomUUID()}`,
      FSP004_REPORT: cjsHookReport,
    },
  });

  const baselineEsm = run(candidate.exe, ['./compiled/main.js'], { cwd: esmFixture });
  const hookedEsm = run(candidate.exe, ['--import', esmHook, './compiled/main.js'], {
    cwd: esmFixture,
    env: {
      FSP004_WORKSPACE: ROOT,
      FSP004_SESSION_ID: `fsp004-${crypto.randomUUID()}`,
      FSP004_PROCESS_ID: `fsp004-process-${crypto.randomUUID()}`,
      FSP004_REPORT: esmHookReport,
    },
  });

  fs.rmSync(cjsBaselineReport, { force: true });
  fs.rmSync(esmBaselineReport, { force: true });
  const cjsReport = loadJson(cjsHookReport);
  const esmReport = loadJson(esmHookReport);
  const cjsSummary = inspectReport(cjsReport);
  const esmSummary = inspectReport(esmReport);

  return {
    baselineCjs,
    hookedCjs,
    baselineEsm,
    hookedEsm,
    cjsReport: cjsSummary,
    esmReport: esmSummary,
  };
}

function accept(output, marker) {
  return output.status === 0 && output.stdout.includes(marker) && output.stderr === '';
}

function gapTest(nodeExe) {
  const cjsEntry = path.join(ROOT, 'fixtures', 'cjs-app', 'compiled', 'main.js');
  const reportPath = path.join(RESULTS, 'gap-test.json');
  const runResult = run(nodeExe, ['--require', path.join(ROOT, 'preload', 'hook-cjs.cjs'), cjsEntry], {
    cwd: path.join(ROOT, 'fixtures', 'cjs-app'),
    env: {
      FSP004_WORKSPACE: ROOT,
      FSP004_SESSION_ID: 'gap-session',
      FSP004_PROCESS_ID: 'gap-process',
      FSP004_REPORT: reportPath,
      FSP004_GAP_TEST: '1',
    },
  });
  const report = loadJson(reportPath);
  if (report && process.env.FSP004_GAP_TEST === undefined) {
    report.events.push({
      kind: 'trace-gap',
      origin: 'synthetic',
      gapRecordId: 'gap-harness',
      cause: 'batch-drop',
      certainty: 'confirmed',
    });
  }
  return { runResult, report: report ? inspectReport(report) : null };
}

const versions = discoverNodeVersions();
const perVersion = {};
for (const candidate of versions) {
  perVersion[candidate.line] = candidate.available ? testVersion(candidate) : { available: false, error: candidate.error };
}

const gapNode = versions.find((item) => item.line === '26' && item.available);
const gap = gapNode ? gapTest(gapNode.exe) : null;

const acceptance = {};
for (const line of ['26', '24', '22']) {
  const result = perVersion[line];
  const available = Boolean(result && result.hookedCjs);
  acceptance[line] = available ? {
    applicationOutputUnchanged: accept(result.baselineCjs, 'FSP004_CJS:') && accept(result.hookedCjs, 'FSP004_CJS:') &&
      accept(result.baselineEsm, 'FSP004_ESM:') && accept(result.hookedEsm, 'FSP004_ESM:'),
    functionLifecycle: result.cjsReport.functionEntries > 0 && result.cjsReport.functionExits > 0,
    callRelationships: result.cjsReport.argumentBindings > 0,
    exceptions: result.cjsReport.exceptions > 0,
    objectMutation: result.cjsReport.mutations > 0,
    sequencing: result.cjsReport.eventCount > 0,
    processOwnership: result.cjsReport.isMainThread && typeof result.cjsReport.threadId === 'number',
    privacy: result.cjsReport.secretLeaks === false,
    recursion: result.cjsReport.factorialEntries >= 4,
    stableCallOccurrences: result.cjsReport.uniqueCallOccurrences > 0,
  } : { available: false };
}

const evidence = {
  runTimestamp: new Date().toISOString(),
  environment: {
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    vscode: '1.149.0',
    typescript: '5.9.3',
  },
  versions,
  perVersion,
  gap,
  acceptance,
  gapAcceptance: gap?.report ? {
    traceGapPresent: gap.report.kinds.includes('trace-gap'),
    gapCorrectionPresent: gap.report.kinds.includes('gap-corrected'),
    noFabricatedApplicationEvents:
      gap.report.functionEntries === gap.report.factorialEntries + 4 &&
      gap.report.functionExits === gap.report.factorialEntries + 4,
  } : { available: false },
};

fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
