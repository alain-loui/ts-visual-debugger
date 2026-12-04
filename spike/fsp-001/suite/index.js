/**
 * FSP-001 integration suite. Runs inside the VS Code extension host via
 * @vscode/test-electron with the harness extension loaded for development.
 *
 * Performs the identical debug workflow in both harness modes (tracker off/on):
 *  - set a breakpoint in the ORIGINAL TypeScript fixture (source-mapped to
 *    the compiled JS by js-debug via outFiles, matching the first lane);
 *  - start a normal 'node' launch debug session (in-memory configuration);
 *  - discover parent and child js-debug ('pwa-node') sessions;
 *  - verify first stop at the TS breakpoint, stackTrace, scopes and variables;
 *  - verify step-over, step-into, second breakpoint continue, pause while
 *    running and final continue to normal termination;
 *  - verify all sessions terminate cleanly.
 * The fixture writes deterministic side-effect markers; the orchestrator
 * compares the marker files of both runs byte-for-byte afterwards.
 */
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');

const SPIKE_ROOT = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(SPIKE_ROOT, 'fixture');
const SOURCE_TS = path.join(FIXTURE_DIR, 'main.ts');
const PROGRAM = path.join(FIXTURE_DIR, 'compiled', 'main.js');
const RESULTS_DIR = path.join(SPIKE_ROOT, 'results');
const MODE_FILE = path.join(SPIKE_ROOT, '.mode');

const EXT_ID = 'ts-flow-debugger.fsp001-dap-observer';

function delay(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function poll(check, timeoutMs, everyMs = 150) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const val = await check();
      if (val) return val;
    } catch (e) { /* retry */ }
    await delay(everyMs);
  }
  return null;
}

async function getThread(session) {
  try {
    const r = await session.customRequest('threads');
    if (r && Array.isArray(r.threads) && r.threads.length > 0) return r.threads[0].id;
  } catch (e) { /* not stopped or parent supervisor session */ }
  return null;
}

async function framesOf(session, threadId) {
  try {
    const st = await session.customRequest('stackTrace', { threadId, startFrame: 0, levels: 15 });
    return (st && Array.isArray(st.stackFrames)) ? st.stackFrames : [];
  } catch (e) { return []; }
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

function readMode() {
  try { return fs.readFileSync(MODE_FILE, 'utf8').trim(); } catch (e) { return 'off'; }
}

async function run() {
  const mode = readMode();
  const state = { mode, failures: [], steps: {}, notes: [] };
  const markerFile = path.join(RESULTS_DIR, `markers-${mode}.txt`);
  fs.rmSync(markerFile, { force: true });
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  // Clear any leftover breakpoints before starting.
  if (vscode.debug.breakpoints.length > 0) {
    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
  }

  // 0. Ensure the harness extension is active.
  const ext = vscode.extensions.getExtension(EXT_ID);
  if (!ext) {
    state.failures.push('harness extension not found');
    return finish(state, markerFile);
  }
  await ext.activate();
  state.steps.extensionActive = true;

  // 1. Breakpoint in the ORIGINAL TypeScript source (js-debug maps it to
  //    compiled/main.js via main.js.map and outFiles).
  const srcLines = fs.readFileSync(SOURCE_TS, 'utf8').split(/\r?\n/);
  const srcLineIndex = srcLines.findIndex((l) => l.includes("const label = 'pause '"));
  if (srcLineIndex < 0) {
    state.failures.push('breakpoint target line not found in fixture source');
    return finish(state, markerFile);
  }
  state.steps.breakpointSourceLine = srcLineIndex + 1;

  const bpUri = vscode.Uri.file(SOURCE_TS);
  const bp = new vscode.SourceBreakpoint(
    new vscode.Location(bpUri, new vscode.Position(srcLineIndex, 0)), true);
  vscode.debug.addBreakpoints([bp]);
  state.steps.breakpointRegistered = vscode.debug.breakpoints.length === 1;

  // 2. Track all started/terminated sessions so parent & child js-debug sessions
  //    are both captured cleanly.
  const startedSessions = [];
  const terminatedSessionIds = new Set();
  const startSub = vscode.debug.onDidStartDebugSession((s) => startedSessions.push(s));
  const termSub = vscode.debug.onDidTerminateDebugSession((s) => terminatedSessionIds.add(s.id));

  const launchConfig = {
    name: 'fsp001-fixture',
    type: 'node',
    request: 'launch',
    program: PROGRAM,
    cwd: FIXTURE_DIR,
    console: 'internalConsole',
    internalConsoleOptions: 'neverOpen',
    env: { FSP001_OUT: markerFile },
    outFiles: [path.join(FIXTURE_DIR, 'compiled', '*.js')],
  };

  let parentSession = null;
  let targetSession = null;

  try {
    const ok = await vscode.debug.startDebugging(undefined, launchConfig);
    if (!ok) {
      state.failures.push('startDebugging returned false');
      return finish(state, markerFile, [startSub, termSub], bp);
    }

    parentSession = await poll(
      () => startedSessions.find((s) => !s.parentSession && s.name === 'fsp001-fixture'),
      15000);
    if (!parentSession) {
      state.failures.push('parent debug session did not start within 15s');
      return finish(state, markerFile, [startSub, termSub], bp);
    }

    // js-debug ('pwa-node') spawns a child debug session for the target Node process.
    targetSession = await poll(
      () => startedSessions.find((s) => s.parentSession && s.parentSession.id === parentSession.id),
      15000);
    if (!targetSession) {
      state.notes.push('no child session appeared; falling back to parent session');
      targetSession = parentSession;
    }

    state.steps.sessionStarted = {
      parent: { id: parentSession.id, type: parentSession.type, name: parentSession.name },
      target: {
        id: targetSession.id,
        type: targetSession.type,
        name: targetSession.name,
        parentId: targetSession.parentSession ? targetSession.parentSession.id : null,
      },
    };
    state.notes.push(`configured type='node'; runtime session type='${targetSession.type}' (parent/child=${targetSession.id !== parentSession.id})`);

    // 3. First stop (breakpoint hit at pausePoint in main.ts line 26).
    const first = await stoppedStack(
      targetSession,
      20000,
      (frames) => frames[0] && frames[0].name === 'pausePoint');
    if (!first) {
      state.failures.push('first stop at pausePoint breakpoint not observed within 20s');
      throw new Error('no first stop');
    }
    const firstFrame = first.frames[0];
    const firstSourcePath = firstFrame.source && firstFrame.source.path
      ? path.normalize(firstFrame.source.path).toLowerCase()
      : null;
    const expectedTsPath = path.normalize(SOURCE_TS).toLowerCase();
    state.steps.breakpointHit = {
      topFrameName: firstFrame.name,
      line: firstFrame.line,
      expectedLine: state.steps.breakpointSourceLine,
      sourceName: firstFrame.source && firstFrame.source.name,
      mappedToOriginalTs: firstSourcePath === expectedTsPath && firstFrame.line === state.steps.breakpointSourceLine,
    };
    if (!state.steps.breakpointHit.mappedToOriginalTs) {
      state.failures.push(`breakpoint stop did not map to main.ts:${state.steps.breakpointSourceLine} (got ${firstFrame.source && firstFrame.source.name}:${firstFrame.line})`);
    }

    const threadId = first.threadId;

    // 4. Stack trace, scopes and variables inspection.
    state.steps.stackTrace = {
      totalFrames: first.frames.length,
      frameNames: first.frames.slice(0, 4).map((f) => f.name),
    };

    const scopes = await targetSession.customRequest('scopes', { frameId: firstFrame.id });
    state.steps.scopeNames = scopes.scopes.map((s) => s.name);

    const variableNames = [];
    for (const sc of scopes.scopes.slice(0, 2)) {
      const vars = await targetSession.customRequest('variables', { variablesReference: sc.variablesReference });
      for (const v of vars.variables) variableNames.push(v.name);
    }
    state.steps.variableNames = variableNames;
    state.steps.variablesObserved = variableNames.includes('i');
    if (!state.steps.variablesObserved) {
      state.failures.push(`expected local variable 'i' not observed in scopes (got: ${variableNames.join(', ')})`);
    }

    // 5. Step over -> next statement in pausePoint (marker(label);).
    const lineBefore = firstFrame.line;
    const idBefore = firstFrame.id;
    await targetSession.customRequest('next', { threadId });
    const afterNext = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && (frames[0].line !== lineBefore || frames[0].id !== idBefore));
    if (afterNext && afterNext.frames[0].line > lineBefore) {
      state.steps.stepOver = {
        fromLine: lineBefore,
        toLine: afterNext.frames[0].line,
        topFrame: afterNext.frames[0].name,
      };
    } else {
      state.failures.push('step-over did not advance to the next line');
      throw new Error('step-over failed');
    }

    // 6. Step into -> enters marker().
    const idBeforeIn = afterNext.frames[0].id;
    await targetSession.customRequest('stepIn', { threadId });
    const afterIn = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && frames[0].name === 'marker' && frames[0].id !== idBeforeIn);
    if (afterIn && afterIn.frames[0].name === 'marker') {
      state.steps.stepIn = {
        topFrame: afterIn.frames[0].name,
        line: afterIn.frames[0].line,
        depth: afterIn.frames.length,
      };
    } else {
      state.failures.push('step-in did not enter marker()');
      throw new Error('step-in failed');
    }

    // 7. Continue -> second breakpoint hit (loop iteration i=1).
    const idBeforeSecond = afterIn.frames[0].id;
    await targetSession.customRequest('continue', { threadId });
    const second = await stoppedStack(
      targetSession,
      10000,
      (frames) => frames[0] && frames[0].name === 'pausePoint' && frames[0].id !== idBeforeSecond);
    if (second) {
      state.steps.secondBreakpointStop = {
        topFrame: second.frames[0].name,
        line: second.frames[0].line,
      };
    } else {
      state.failures.push('second breakpoint stop at pausePoint (i=1) not observed');
      throw new Error('second stop failed');
    }

    // 8. Continue into the async sleep(2200) window, confirm running, then pause.
    await targetSession.customRequest('continue', { threadId });
    const confirmedRunning = await poll(async () => {
      const f = await framesOf(targetSession, threadId);
      return f.length === 0;
    }, 3000, 50);
    await delay(350); // inside sleep(2200)
    await targetSession.customRequest('pause', { threadId });
    const paused = await stoppedStack(targetSession, 8000);
    if (paused) {
      state.steps.pauseWhileRunning = {
        confirmedRunningBeforePause: Boolean(confirmedRunning),
        topFrame: paused.frames[0].name,
        line: paused.frames[0].line,
      };
    } else {
      state.failures.push('pause request while running did not produce a stop');
      throw new Error('pause failed');
    }

    // 9. Final continue -> program completes and both child + parent sessions terminate.
    await targetSession.customRequest('continue', { threadId });
    const allTerminated = await poll(
      () => terminatedSessionIds.has(targetSession.id) && terminatedSessionIds.has(parentSession.id),
      20000,
      150);
    if (allTerminated) {
      state.steps.sessionTerminated = true;
    } else {
      state.failures.push(`sessions did not both terminate within 20s (terminated=${[...terminatedSessionIds].join(',')})`);
    }
  } catch (e) {
    state.failures.push(`debug flow aborted: ${e && e.message}`);
    try { if (targetSession) await vscode.debug.stopDebugging(targetSession); } catch (e2) { /* ignore */ }
    try { if (parentSession) await vscode.debug.stopDebugging(parentSession); } catch (e2) { /* ignore */ }
  }

  return finish(state, markerFile, [startSub, termSub], bp);
}

async function finish(state, markerFile, subs = [], bp = null) {
  if (bp) vscode.debug.removeBreakpoints([bp]);
  for (const s of subs) { try { s.dispose(); } catch (e) { /* ignore */ } }

  // Allow any final tracker flush / OS file flush to settle.
  await delay(1000);

  let markers = null;
  try { markers = fs.readFileSync(markerFile, 'utf8'); } catch (e) { /* missing */ }
  state.markerFile = path.basename(markerFile);
  state.markerCount = markers ? markers.trim().split(/\r?\n/).length : 0;
  state.markers = markers;
  const expected = ['start:3', 'side-effect:5', 'pause 0', 'pause 1', 'done'];
  state.expectedMarkers = expected;
  state.markersComplete = expected.every((l) => (markers || '').includes(l));
  if (!state.markersComplete) {
    state.failures.push('fixture markers incomplete or missing');
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(RESULTS_DIR, `suite-${state.mode}.json`),
    JSON.stringify(state, null, 2));

  console.log(`[fsp-001] mode=${state.mode} failures=${state.failures.length}`);
  for (const f of state.failures) console.log(`[fsp-001][FAIL] ${f}`);
  return state.failures.length === 0;
}

module.exports.run = function runTests() {
  return run().then((ok) => {
    if (!ok) throw new Error('FSP-001 suite reported failures; see results/suite-<mode>.json');
  }, (e) => {
    console.error('[fsp-001] suite crashed:', e);
    throw e;
  });
};
