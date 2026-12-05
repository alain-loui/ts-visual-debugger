const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

const spike = path.resolve(__dirname, '..');
const fixture = path.join(spike, 'fixtures', 'cjs-app');
const source = path.join(fixture, 'src', 'main.ts');
const resultPath = path.join(spike, 'results', 'debugger-comparison.json');

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function poll(check, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  return null;
}

async function runSession(hooked, mode) {
  const ws = vscode.workspace.workspaceFolders[0];
  const lines = fs.readFileSync(source, 'utf8').split(/\r?\n/);
  const lineIndex = lines.findIndex((line) => line.includes('const result ='));
  if (lineIndex < 0) throw new Error('nested breakpoint line missing');
  const breakpoint = new vscode.SourceBreakpoint(
    new vscode.Location(vscode.Uri.file(source), new vscode.Position(lineIndex, 0)),
    true,
  );
  vscode.debug.addBreakpoints([breakpoint]);

  const started = [];
  const terminated = [];
  const startSub = vscode.debug.onDidStartDebugSession((session) => started.push(session));
  const termSub = vscode.debug.onDidTerminateDebugSession((session) => terminated.push(session));
  const config = {
    name: hooked ? `FSP-005 Hooked ${mode}` : 'FSP-005 Baseline',
    type: 'node',
    request: 'launch',
    program: path.join(fixture, 'compiled', 'main.js'),
    cwd: fixture,
    runtimeArgs: hooked ? ['--require', path.join(spike, 'preload', 'hook-cjs.cjs')] : [],
    env: hooked ? {
      FSP005_WORKSPACE: spike,
      FSP005_TRANSFORM_MODE: mode,
    } : {},
    outFiles: [path.join(fixture, 'compiled', '*.js')],
    console: 'internalConsole',
  };

  if (!await vscode.debug.startDebugging(ws, config)) throw new Error('startDebugging returned false');
  const parent = await poll(() => started.find((session) => !session.parentSession), 15000);
  if (!parent) throw new Error('parent debug session did not start');

  const stopped = await poll(async () => {
    const candidates = [parent, ...started.filter((session) => session.parentSession && session.parentSession.id === parent.id)];
    for (const session of candidates) {
      try {
        const threads = await session.customRequest('threads');
        for (const thread of threads.threads || []) {
          const stack = await session.customRequest('stackTrace', { threadId: thread.id, startFrame: 0, levels: 20 });
          const frame = stack.stackFrames && stack.stackFrames[0];
          if (frame && frame.name === 'nested') {
            return { session, threadId: thread.id, frame, stack };
          }
        }
      } catch (_) {}
    }
    return null;
  }, 20000);
  if (!stopped) throw new Error('nested breakpoint was not reached');

  const scopes = await stopped.session.customRequest('scopes', { frameId: stopped.frame.id });
  let nextReached = false;
  await stopped.session.customRequest('next', { threadId: stopped.threadId });
  await delay(300);
  const afterNext = await stopped.session.customRequest('stackTrace', { threadId: stopped.threadId, startFrame: 0, levels: 10 });
  nextReached = afterNext.stackFrames.length > 0;
  await stopped.session.customRequest('stepIn', { threadId: stopped.threadId });
  await delay(300);
  await stopped.session.customRequest('continue', { threadId: stopped.threadId });
  await stopped.session.customRequest('pause', { threadId: stopped.threadId });
  await stopped.session.customRequest('continue', { threadId: stopped.threadId });
  await poll(() => terminated.length > 0, 15000);

  vscode.debug.removeBreakpoints([breakpoint]);
  startSub.dispose();
  termSub.dispose();
  return {
    hooked,
    mode,
    sessionType: stopped.session.type,
    topFrame: stopped.frame.name,
    line: stopped.frame.line,
    sourcePath: stopped.frame.source?.path,
    expectedSource: source,
    stackDepth: stopped.stack.stackFrames.length,
    scopes: scopes.scopes.map((scope) => scope.name),
    nextReached,
  };
}

async function run() {
  const baseline = await runSession(false, 'external');
  const external = await runSession(true, 'external');
  const inline = await runSession(true, 'inline');
  const passed =
    [baseline, external, inline].every((item) =>
      item.topFrame === 'nested' &&
      item.sourcePath?.toLowerCase() === source.toLowerCase() &&
      item.nextReached &&
      item.stackDepth > 0
    );
  fs.writeFileSync(resultPath, JSON.stringify({ baseline, external, inline, passed }, null, 2));
  if (!passed) throw new Error('FSP-005 debugger comparison failed');
  return 0;
}
module.exports = { run };
