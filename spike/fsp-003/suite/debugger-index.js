const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

const spikeRoot = path.resolve(__dirname, '..');
const fixtureRoot = path.join(spikeRoot, 'fixtures', 'cjs-app');
const source = path.join(fixtureRoot, 'src', 'main.ts');
const resultPath = path.join(spikeRoot, 'results', 'debugger-comparison.json');

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function poll(check, timeout = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  return null;
}

async function getStoppedSession(hooked) {
  const ws = vscode.workspace.workspaceFolders[0];
  const runtimeArgs = hooked
    ? ['--require', path.join(spikeRoot, 'preload', 'preload-cjs.cjs')]
    : [];
  const config = {
    name: hooked ? 'FSP-003 CJS Hooked' : 'FSP-003 CJS Baseline',
    type: 'node',
    request: 'launch',
    program: path.join(fixtureRoot, 'compiled', 'main.js'),
    cwd: fixtureRoot,
    runtimeArgs,
    env: hooked
      ? {
          FSP003_WORKSPACE_ROOT: spikeRoot,
          FSP003_CLAIM_FILE: path.join(require('node:os').tmpdir(), `fsp003-debug-${Date.now()}.claim`),
          FSP003_APP_OUT: path.join(fixtureRoot, 'fsp003-cjs-debug-result.json'),
        }
      : { FSP003_APP_OUT: path.join(fixtureRoot, 'fsp003-cjs-debug-result.json') },
    outFiles: [path.join(fixtureRoot, 'compiled', '*.js')],
    console: 'internalConsole',
  };
  fs.rmSync(path.join(fixtureRoot, 'fsp003-cjs-debug-result.json'), { force: true });

  const lines = fs.readFileSync(source, 'utf8').split(/\r?\n/);
  const lineIndex = lines.findIndex((line) => line.includes('const label = `cjs-'));
  if (lineIndex < 0) throw new Error('CJS pausePoint executable line not found');
  const breakpoint = new vscode.SourceBreakpoint(
    new vscode.Location(vscode.Uri.file(source), new vscode.Position(lineIndex, 0)),
    true,
  );
  vscode.debug.addBreakpoints([breakpoint]);

  const started = [];
  const startSub = vscode.debug.onDidStartDebugSession((session) => started.push(session));
  const terminateSub = vscode.debug.onDidTerminateDebugSession(() => {});

  const ok = await vscode.debug.startDebugging(ws, config);
  if (!ok) throw new Error('startDebugging returned false');
  const session = await poll(() => started.find((item) => !item.parentSession), 15000);
  if (!session) throw new Error('debug session did not start');
  const target = await poll(() => {
    const candidates = started.filter((item) =>
      item.parentSession && item.parentSession.id === session.id
    );
    return candidates[0] || null;
  }, 15000) || session;

  const stopped = await poll(async () => {
    const candidates = [
      target,
      ...started.filter((item) => item !== target),
    ];
    for (const candidate of candidates) {
      try {
        const threads = await candidate.customRequest('threads');
        if (!threads.threads.length) continue;
        const threadId = threads.threads[0].id;
        const stack = await candidate.customRequest('stackTrace', { threadId, startFrame: 0, levels: 20 });
        if (stack.stackFrames.length && stack.stackFrames[0].name === 'pausePoint') {
          return { threadId, stack, target: candidate };
        }
      } catch (_) {}
    }
    return null;
  }, 20000);

  if (!stopped) throw new Error('pausePoint breakpoint was not reached');

  const stoppedTarget = stopped.target;
  const frame = stopped.stack.stackFrames[0];
  const scopes = await stoppedTarget.customRequest('scopes', { frameId: frame.id });
  const variableNames = [];
  for (const scope of scopes.scopes) {
    if (!scope.variablesReference) continue;
    const vars = await stoppedTarget.customRequest('variables', { variablesReference: scope.variablesReference });
    variableNames.push(...vars.variables.map((item) => item.name));
  }

  await stoppedTarget.customRequest('next', { threadId: stopped.threadId });
  await delay(300);
  await stoppedTarget.customRequest('stepIn', { threadId: stopped.threadId });
  await delay(300);
  await stoppedTarget.customRequest('continue', { threadId: stopped.threadId });
  await delay(300);
  await stoppedTarget.customRequest('pause', { threadId: stopped.threadId });
  await stoppedTarget.customRequest('continue', { threadId: stopped.threadId });
  await poll(() => !started.some((item) => item === stoppedTarget), 10000);

  vscode.debug.removeBreakpoints([breakpoint]);
  startSub.dispose();
  terminateSub.dispose();

  return {
    hooked,
    sessionType: stoppedTarget.type,
    topFrame: frame.name,
    line: frame.line,
    sourcePath: frame.source && frame.source.path,
    expectedSource: source,
    stackDepth: stopped.stack.stackFrames.length,
    scopes: scopes.scopes.map((scope) => scope.name),
    variablesObserved: variableNames,
  };
}

async function run() {
  const baseline = await getStoppedSession(false);
  const hooked = await getStoppedSession(true);
  fs.writeFileSync(resultPath, JSON.stringify({ baseline, hooked, passed:
    baseline.topFrame === 'pausePoint' &&
    hooked.topFrame === 'pausePoint' &&
    baseline.sourcePath.toLowerCase() === source.toLowerCase() &&
    hooked.sourcePath.toLowerCase() === source.toLowerCase()
  }, null, 2));
  return 0;
}

module.exports = { run };
