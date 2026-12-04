/**
 * FSP-002 integration suite running inside VS Code Extension Host.
 *
 * Exercises:
 *  1. Baseline (unmodified .vscode/launch.json 'Launch Fixture', no injection)
 *  2. Injected happy path (in-memory clone + --require in runtimeArgs, spaces in path)
 *  3. Failure: Missing bootstrap (pre-launch guard fail-open + raw missing --require)
 *  4. Failure: Guarded bootstrap initialization failure (init-throw)
 *  5. Failure: Unexpected/malformed bootstrap config environment (bad-config)
 *  6. Failure: Target exits immediately after startup (early-exit, code 42)
 *  7. Failure: Interrupted session via stopDebugging (cleanup verification)
 *  8. Unsupported configuration rejection ('Unsupported NPM Script' -> runtimeExecutable: 'npm')
 */
const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SPIKE_ROOT = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(SPIKE_ROOT, 'fixture');
const SOURCE_TS = path.join(FIXTURE_DIR, 'src', 'main.ts');
const RESULTS_DIR = path.join(SPIKE_ROOT, 'results');
const EXT_ID = 'ts-flow-debugger.fsp002-launch-bootstrap';

function delay(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function poll(check, timeoutMs, everyMs = 150) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await check();
      if (v) return v;
    } catch (_) {}
    await delay(everyMs);
  }
  return null;
}

async function getThread(session) {
  try {
    const r = await session.customRequest('threads');
    if (r && Array.isArray(r.threads) && r.threads.length > 0) return r.threads[0].id;
  } catch (_) {}
  return null;
}

async function framesOf(session, threadId) {
  try {
    const st = await session.customRequest('stackTrace', { threadId, startFrame: 0, levels: 15 });
    return (st && Array.isArray(st.stackFrames)) ? st.stackFrames : [];
  } catch (_) { return []; }
}

async function stoppedStack(session, timeoutMs, predicate = null) {
  return poll(async () => {
    const threadId = await getThread(session);
    if (threadId === null) return null;
    const frames = await framesOf(session, threadId);
    if (frames.length === 0) return null;
    if (predicate && !predicate(frames, threadId)) return null;
    return { threadId, frames };
  }, timeoutMs, 150);
}

function addBreakpointAtPausePoint() {
  if (vscode.debug.breakpoints.length > 0) {
    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
  }
  const lines = fs.readFileSync(SOURCE_TS, 'utf8').split(/\r?\n/);
  const lineIndex = lines.findIndex((l) => l.includes('const label = `pause-${i}`'));
  if (lineIndex < 0) throw new Error('pausePoint target line not found in fixture/src/main.ts');
  const bp = new vscode.SourceBreakpoint(
    new vscode.Location(vscode.Uri.file(SOURCE_TS), new vscode.Position(lineIndex, 0)),
    true,
  );
  vscode.debug.addBreakpoints([bp]);
  return { bp, lineNumber: lineIndex + 1 };
}

async function runFullDebugScenario(api, wsFolder, configOrName, runLabel, bpLineNumber, appOutPath) {
  fs.rmSync(appOutPath, { force: true });
  api.beginRunRecord(runLabel);

  const startedSessions = [];
  const terminatedIds = new Set();
  const startSub = vscode.debug.onDidStartDebugSession((s) => startedSessions.push(s));
  const termSub = vscode.debug.onDidTerminateDebugSession((s) => terminatedIds.add(s.id));

  const res = {
    runLabel,
    failures: [],
    steps: {},
    appReport: null,
    tracker: null,
  };

  let parentSession = null;
  let targetSession = null;
  const expectedName = typeof configOrName === 'string' ? configOrName : configOrName.name;

  try {
    const ok = await vscode.debug.startDebugging(wsFolder, configOrName);
    if (!ok) {
      res.failures.push('startDebugging returned false');
      return res;
    }

    parentSession = await poll(
      () => startedSessions.find((s) => !s.parentSession && s.name === expectedName),
      15000,
    );
    if (!parentSession) {
      res.failures.push('parent debug session did not start');
      return res;
    }

    targetSession = await poll(
      () => startedSessions.find((s) => s.parentSession && s.parentSession.id === parentSession.id),
      15000,
    );
    if (!targetSession) targetSession = parentSession;

    res.steps.sessions = {
      parent: { id: parentSession.id, type: parentSession.type, name: parentSession.name },
      target: {
        id: targetSession.id,
        type: targetSession.type,
        name: targetSession.name,
        parentId: targetSession.parentSession ? targetSession.parentSession.id : null,
      },
    };

    const first = await stoppedStack(
      targetSession,
      20000,
      (frames) => frames[0] && frames[0].name === 'pausePoint',
    );
    if (!first) {
      res.failures.push('first breakpoint stop at pausePoint not observed');
      throw new Error('no first stop');
    }

    const firstFrame = first.frames[0];
    const expectedTsPath = path.normalize(SOURCE_TS).toLowerCase();
    const gotPath = firstFrame.source && firstFrame.source.path
      ? path.normalize(firstFrame.source.path).toLowerCase()
      : null;

    res.steps.breakpointHit = {
      topFrameName: firstFrame.name,
      line: firstFrame.line,
      expectedLine: bpLineNumber,
      mappedToOriginalTs: gotPath === expectedTsPath && firstFrame.line === bpLineNumber,
    };
    if (!res.steps.breakpointHit.mappedToOriginalTs) {
      res.failures.push(`breakpoint did not map to main.ts:${bpLineNumber}`);
    }

    const threadId = first.threadId;
    res.steps.stackTrace = {
      totalFrames: first.frames.length,
      topFrames: first.frames.slice(0, 4).map((f) => f.name),
    };

    const scopes = await targetSession.customRequest('scopes', { frameId: firstFrame.id });
    res.steps.scopeNames = scopes.scopes.map((s) => s.name);

    const varNames = [];
    for (const sc of scopes.scopes.slice(0, 2)) {
      const vars = await targetSession.customRequest('variables', { variablesReference: sc.variablesReference });
      for (const v of vars.variables) varNames.push(v.name);
    }
    res.steps.variableNames = varNames;
    res.steps.variablesObserved = varNames.includes('i');
    if (!res.steps.variablesObserved) res.failures.push('local variable i not observed');

    // Step over -> const nextVal = add(i, 1);
    const idBeforeNext = firstFrame.id;
    const lineBeforeNext = firstFrame.line;
    await targetSession.customRequest('next', { threadId });
    const afterNext = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && (frames[0].line !== lineBeforeNext || frames[0].id !== idBeforeNext),
    );
    if (afterNext && afterNext.frames[0].line > lineBeforeNext) {
      res.steps.stepOver = { fromLine: lineBeforeNext, toLine: afterNext.frames[0].line };
    } else {
      res.failures.push('step-over failed');
      throw new Error('step-over failed');
    }

    // Step into -> add(a, b)
    const idBeforeIn = afterNext.frames[0].id;
    await targetSession.customRequest('stepIn', { threadId });
    const afterIn = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && frames[0].name === 'add' && frames[0].id !== idBeforeIn,
    );
    if (afterIn && afterIn.frames[0].name === 'add') {
      res.steps.stepIn = { topFrame: afterIn.frames[0].name, line: afterIn.frames[0].line, depth: afterIn.frames.length };
    } else {
      res.failures.push('step-in did not enter add()');
      throw new Error('step-in failed');
    }

    // Continue -> second breakpoint stop (i = 1)
    const idBeforeSecond = afterIn.frames[0].id;
    await targetSession.customRequest('continue', { threadId });
    const second = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && frames[0].name === 'pausePoint' && frames[0].id !== idBeforeSecond,
    );
    if (second) {
      res.steps.secondBreakpointStop = { topFrame: second.frames[0].name, line: second.frames[0].line };
    } else {
      res.failures.push('second breakpoint stop not observed');
      throw new Error('second stop failed');
    }

    // Continue into sleep(1800), verify running, then pause.
    await targetSession.customRequest('continue', { threadId });
    const confirmedRunning = await poll(async () => (await framesOf(targetSession, threadId)).length === 0, 3000, 50);
    await delay(300);
    await targetSession.customRequest('pause', { threadId });
    const paused = await stoppedStack(targetSession, 8000);
    if (paused) {
      res.steps.pauseWhileRunning = {
        confirmedRunningBeforePause: Boolean(confirmedRunning),
        topFrame: paused.frames[0].name,
      };
    } else {
      res.failures.push('pause while running failed');
      throw new Error('pause failed');
    }

    // Final continue to termination
    await targetSession.customRequest('continue', { threadId });
    const allTerminated = await poll(
      () => terminatedIds.has(targetSession.id) && terminatedIds.has(parentSession.id),
      20000,
      150,
    );
    res.steps.sessionTerminated = Boolean(allTerminated);
    if (!allTerminated) res.failures.push('sessions did not terminate cleanly');
  } catch (e) {
    res.failures.push(`scenario error: ${e && e.message}`);
    try { if (targetSession) await vscode.debug.stopDebugging(targetSession); } catch (_) {}
    try { if (parentSession) await vscode.debug.stopDebugging(parentSession); } catch (_) {}
  } finally {
    startSub.dispose();
    termSub.dispose();
    await delay(500);
    try { res.appReport = JSON.parse(fs.readFileSync(appOutPath, 'utf8')); } catch (_) {}
    res.tracker = api.getRunRecord();
  }

  return res;
}

async function runSimpleSession(api, wsFolder, configOrName, runLabel, timeoutMs = 15000) {
  api.beginRunRecord(runLabel);
  const startedSessions = [];
  const terminatedIds = new Set();
  const startSub = vscode.debug.onDidStartDebugSession((s) => startedSessions.push(s));
  const termSub = vscode.debug.onDidTerminateDebugSession((s) => terminatedIds.add(s.id));
  const expectedName = typeof configOrName === 'string' ? configOrName : configOrName.name;

  let startOk = false;
  let startError = null;
  let parent = null;
  let terminated = false;
  try {
    startOk = await vscode.debug.startDebugging(wsFolder, configOrName);
    if (startOk) {
      parent = await poll(
        () => startedSessions.find((s) => !s.parentSession && s.name === expectedName),
        8000,
      );
      if (parent) {
        terminated = Boolean(await poll(() => terminatedIds.has(parent.id), timeoutMs, 150));
      }
    }
  } catch (e) {
    startError = e && e.message ? e.message : String(e);
  } finally {
    startSub.dispose();
    termSub.dispose();
    await delay(500);
  }

  return {
    runLabel,
    startOk,
    startError,
    parentSessionId: parent ? parent.id : null,
    terminated,
    tracker: api.getRunRecord(),
  };
}

async function run() {
  const mode = process.env.FSP002_SUITE_MODE || 'all';
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  const ext = vscode.extensions.getExtension(EXT_ID);
  if (!ext) throw new Error(`Harness extension ${EXT_ID} not found`);
  const api = await ext.activate();

  const wsFolders = vscode.workspace.workspaceFolders || [];
  const wsFolder = wsFolders[0];
  if (!wsFolder) throw new Error('Expected fixture workspace folder to be open');

  const { config: rawConfig } = api.readWorkspaceLaunchConfig(wsFolder, 'Launch Fixture');

  if (mode === 'baseline') {
    const { bp, lineNumber } = addBreakpointAtPausePoint();
    const fallbackOut = path.join(os.tmpdir(), 'fsp002-fixture-app.json');
    const baseline = await runFullDebugScenario(api, wsFolder, 'Launch Fixture', 'baseline', lineNumber, fallbackOut);
    fs.rmSync(fallbackOut, { force: true });
    vscode.debug.removeBreakpoints([bp]);
    fs.writeFileSync(path.join(RESULTS_DIR, 'baseline.json'), JSON.stringify(baseline, null, 2));
    if (baseline.failures.length > 0) {
      throw new Error(`FSP-002 baseline failed: ${baseline.failures.join('; ')}`);
    }
    return;
  }

  // Experiment + failure modes suite
  const output = {
    runAt: new Date().toISOString(),
    injected: null,
    failuresMatrix: {},
  };

  const { bp, lineNumber } = addBreakpointAtPausePoint();
  const tempArtifacts = path.join(os.tmpdir(), 'fsp002-suite-artifacts');
  fs.mkdirSync(tempArtifacts, { recursive: true });

  try {
    // Case 2: Injected happy path
    const injectedAppOut = path.join(tempArtifacts, 'injected-app.json');
    const injectedBootLog = path.join(tempArtifacts, 'injected-boot.json');
    const built = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapMode: 'ok',
      bootstrapLogPath: injectedBootLog,
      appOutPath: injectedAppOut,
      labelSuffix: 'Injected',
    });
    if (!built.ok) throw new Error(`buildInjectedLaunchConfig failed: ${built.reason}`);
    api.registerTempDirForCleanup(built.tempDir, built.config.name);
    const tempDirExistedBeforeRun = fs.existsSync(built.tempDir);

    const injectedRun = await runFullDebugScenario(
      api,
      wsFolder,
      built.config,
      'injected',
      lineNumber,
      injectedAppOut,
    );
    let injectedBoot = null;
    try { injectedBoot = JSON.parse(fs.readFileSync(injectedBootLog, 'utf8')); } catch (_) {}
    output.injected = {
      ...injectedRun,
      builtSummary: {
        runtimeArgs: built.config.runtimeArgs,
        preservedUserCustomVar: built.config.env.USER_CUSTOM_VAR,
        preservedUserNodeOptions: built.config.env.NODE_OPTIONS,
        tempDirWithSpaces: path.basename(built.tempDir).includes(' '),
        tempDirExistedBeforeRun,
        tempDirExistsAfterTermination: fs.existsSync(built.tempDir),
      },
      bootstrapLog: injectedBoot,
    };

    // Case 3a: Missing bootstrap caught by pre-launch guard -> fail-open uninjected debug
    const missingGuardOut = path.join(tempArtifacts, 'missing-guard-app.json');
    const missingGuard = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapPath: path.join(SPIKE_ROOT, 'nonexistent dir', 'missing-bootstrap.cjs'),
    });
    let guardFallbackOk = false;
    if (!missingGuard.ok && missingGuard.failOpenFallbackAvailable) {
      missingGuard.config.env = { ...missingGuard.config.env, FSP002_OUT: missingGuardOut };
      missingGuard.config.name = 'Launch Fixture (Missing Guard Fallback)';
      const fallbackRun = await runFullDebugScenario(
        api,
        wsFolder,
        missingGuard.config,
        'missing-guard-fallback',
        lineNumber,
        missingGuardOut,
      );
      guardFallbackOk = fallbackRun.failures.length === 0 && Boolean(fallbackRun.appReport && fallbackRun.appReport.done);
    }
    output.failuresMatrix.missingBootstrapPreLaunchGuard = {
      guardRejectedInjection: !missingGuard.ok,
      reason: missingGuard.reason,
      failOpenFallbackSucceeded: guardFallbackOk,
    };

    // Case 3b: Bypass guard and inject raw missing --require to observe Node + js-debug failure
    const missingRawOut = path.join(tempArtifacts, 'missing-raw-app.json');
    const missingRawBuilt = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapPath: path.join(SPIKE_ROOT, 'nonexistent dir', 'missing-bootstrap.cjs'),
      allowMissingBootstrapInjection: true,
      appOutPath: missingRawOut,
      labelSuffix: 'Raw Missing Require',
    });
    api.registerTempDirForCleanup(missingRawBuilt.tempDir, missingRawBuilt.config.name);
    // Remove breakpoints momentarily so if Node starts it won't pause forever (though --require fails pre-entry)
    vscode.debug.removeBreakpoints([bp]);
    const rawMissingRun = await runSimpleSession(api, wsFolder, missingRawBuilt.config, 'raw-missing-require', 10000);
    output.failuresMatrix.missingBootstrapRawRequire = {
      startOk: rawMissingRun.startOk,
      startError: rawMissingRun.startError,
      terminated: rawMissingRun.terminated,
      exitCodes: rawMissingRun.tracker.exitCodes,
      diagnosticOutput: rawMissingRun.tracker.diagnosticOutput,
      appRan: fs.existsSync(missingRawOut),
      tempDirCleanedAfterTermination: !fs.existsSync(missingRawBuilt.tempDir),
    };

    // Re-add breakpoint for guarded init-throw and bad-config failure tests
    const bp2 = addBreakpointAtPausePoint();

    // Case 4: Guarded bootstrap initialization failure (init-throw) -> app + debugger preserved
    const initThrowOut = path.join(tempArtifacts, 'init-throw-app.json');
    const initThrowBootLog = path.join(tempArtifacts, 'init-throw-boot.json');
    const initThrowBuilt = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapMode: 'init-throw',
      bootstrapLogPath: initThrowBootLog,
      appOutPath: initThrowOut,
      labelSuffix: 'Init Throw',
    });
    api.registerTempDirForCleanup(initThrowBuilt.tempDir, initThrowBuilt.config.name);
    const initThrowRun = await runFullDebugScenario(
      api,
      wsFolder,
      initThrowBuilt.config,
      'init-throw',
      bp2.lineNumber,
      initThrowOut,
    );
    let initThrowBoot = null;
    try { initThrowBoot = JSON.parse(fs.readFileSync(initThrowBootLog, 'utf8')); } catch (_) {}
    output.failuresMatrix.bootstrapInitThrow = {
      debuggerPreserved: initThrowRun.failures.length === 0,
      appCompleted: Boolean(initThrowRun.appReport && initThrowRun.appReport.done),
      exitCodes: initThrowRun.tracker.exitCodes,
      bootstrapLog: initThrowBoot,
      tempDirCleanedAfterTermination: !fs.existsSync(initThrowBuilt.tempDir),
    };

    // Case 5: Unexpected launch environment / malformed temp config (bad-config)
    const badCfgOut = path.join(tempArtifacts, 'bad-cfg-app.json');
    const badCfgBootLog = path.join(tempArtifacts, 'bad-cfg-boot.json');
    const badCfgBuilt = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapMode: 'bad-config',
      corruptTempConfig: true,
      bootstrapLogPath: badCfgBootLog,
      appOutPath: badCfgOut,
      labelSuffix: 'Bad Config',
    });
    api.registerTempDirForCleanup(badCfgBuilt.tempDir, badCfgBuilt.config.name);
    const badCfgRun = await runFullDebugScenario(
      api,
      wsFolder,
      badCfgBuilt.config,
      'bad-config',
      bp2.lineNumber,
      badCfgOut,
    );
    let badCfgBoot = null;
    try { badCfgBoot = JSON.parse(fs.readFileSync(badCfgBootLog, 'utf8')); } catch (_) {}
    output.failuresMatrix.unexpectedMalformedConfig = {
      debuggerPreserved: badCfgRun.failures.length === 0,
      appCompleted: Boolean(badCfgRun.appReport && badCfgRun.appReport.done),
      exitCodes: badCfgRun.tracker.exitCodes,
      bootstrapLog: badCfgBoot,
      tempDirCleanedAfterTermination: !fs.existsSync(badCfgBuilt.tempDir),
    };

    vscode.debug.removeBreakpoints([bp2.bp]);

    // Case 6: Target process exits during/right after init (early-exit, code 42)
    const earlyExitOut = path.join(tempArtifacts, 'early-exit-app.json');
    const earlyExitBootLog = path.join(tempArtifacts, 'early-exit-boot.json');
    const earlyExitBuilt = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapMode: 'ok',
      bootstrapLogPath: earlyExitBootLog,
      appOutPath: earlyExitOut,
      appMode: 'early-exit',
      labelSuffix: 'Early Exit',
    });
    api.registerTempDirForCleanup(earlyExitBuilt.tempDir, earlyExitBuilt.config.name);
    const earlyExitRun = await runSimpleSession(api, wsFolder, earlyExitBuilt.config, 'early-exit', 12000);
    let earlyExitBoot = null;
    try { earlyExitBoot = JSON.parse(fs.readFileSync(earlyExitBootLog, 'utf8')); } catch (_) {}
    let earlyExitApp = null;
    try { earlyExitApp = JSON.parse(fs.readFileSync(earlyExitOut, 'utf8')); } catch (_) {}
    output.failuresMatrix.targetEarlyExit = {
      startOk: earlyExitRun.startOk,
      terminated: earlyExitRun.terminated,
      exitCodes: earlyExitRun.tracker.exitCodes,
      diagnosticOutput: earlyExitRun.tracker.diagnosticOutput,
      appReport: earlyExitApp,
      bootstrapLoaded: Boolean(earlyExitBoot && earlyExitBoot.loaded && earlyExitBoot.initialized),
      tempDirCleanedAfterTermination: !fs.existsSync(earlyExitBuilt.tempDir),
    };

    // Case 7: Interrupted session cleanup via stopDebugging mid-run
    const interruptBuilt = api.buildInjectedLaunchConfig(rawConfig, {
      bootstrapMode: 'ok',
      appMode: 'long-wait',
      labelSuffix: 'Interrupted',
    });
    api.registerTempDirForCleanup(interruptBuilt.tempDir, interruptBuilt.config.name);
    api.beginRunRecord('interrupted-cleanup');
    const intStarted = [];
    const intTerminated = new Set();
    const sSub = vscode.debug.onDidStartDebugSession((s) => intStarted.push(s));
    const tSub = vscode.debug.onDidTerminateDebugSession((s) => intTerminated.add(s.id));
    await vscode.debug.startDebugging(wsFolder, interruptBuilt.config);
    const intParent = await poll(
      () => intStarted.find((s) => !s.parentSession && s.name === interruptBuilt.config.name),
      8000,
    );
    const existedDuringRun = fs.existsSync(interruptBuilt.tempDir);
    await delay(1000);
    if (intParent) await vscode.debug.stopDebugging(intParent);
    const intDone = intParent ? Boolean(await poll(() => intTerminated.has(intParent.id), 10000)) : false;
    await delay(400);
    sSub.dispose();
    tSub.dispose();
    output.failuresMatrix.interruptedSessionCleanup = {
      existedDuringRun,
      terminatedAfterStopDebugging: intDone,
      tempDirCleanedAfterTermination: !fs.existsSync(interruptBuilt.tempDir),
      activeTempDirsRemaining: api.listActiveTempDirs().length,
    };

    // Case 8: Unsupported launch mechanism ('Unsupported NPM Script')
    const { config: npmConfig } = api.readWorkspaceLaunchConfig(wsFolder, 'Unsupported NPM Script');
    const npmBuilt = api.buildInjectedLaunchConfig(npmConfig);
    output.failuresMatrix.unsupportedLaunchConfig = {
      rejected: !npmBuilt.ok,
      reason: npmBuilt.reason,
      tempDirCreated: npmBuilt.tempDir !== null,
    };
  } finally {
    fs.rmSync(tempArtifacts, { recursive: true, force: true });
  }

  fs.writeFileSync(path.join(RESULTS_DIR, 'experiment.json'), JSON.stringify(output, null, 2));

  if (output.injected && output.injected.failures.length > 0) {
    throw new Error(`FSP-002 injected scenario failed: ${output.injected.failures.join('; ')}`);
  }
}

module.exports.run = function runTests() {
  return run().catch((e) => {
    console.error('[fsp-002] suite error:', e);
    throw e;
  });
};
