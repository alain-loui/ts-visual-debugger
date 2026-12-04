/**
 * FSP-002 disposable harness extension.
 *
 * Provides:
 *  1. Launch Configuration Builder: reads a launch configuration from
 *     .vscode/launch.json, validates direct Node launch eligibility, clones it
 *     in memory (never writing launch.json), creates a temporary session-scoped
 *     config file in os.tmpdir(), and appends `--require <bootstrap>` to
 *     `runtimeArgs` without overwriting `NODE_OPTIONS`.
 *  2. DAP Observer (from FSP-001): passively logs allowlisted DAP categories,
 *     session lifecycle, fixture output lines, and process exit codes without
 *     mutating messages.
 *  3. Session cleanup: removes temporary bootstrap config files on
 *     onDidTerminateDebugSession and deactivate().
 */
const vscode = require('vscode');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SPIKE_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BOOTSTRAP_PATH = path.join(SPIKE_ROOT, 'bootstrap with spaces', 'bootstrap.cjs');

const ALLOWED_DAP = new Set([
  'initialize', 'initialized', 'launch', 'attach', 'configurationDone',
  'setBreakpoints', 'setExceptionBreakpoints', 'setFunctionBreakpoints',
  'threads', 'stackTrace', 'scopes', 'variables', 'continue', 'next',
  'stepIn', 'stepOut', 'pause', 'disconnect', 'terminate', 'terminateThreads',
  'stopped', 'continued', 'thread', 'breakpoint', 'terminated', 'exited',
  'output', 'capabilities', 'evaluate', 'loadedSources', 'loadedSource',
  'source', 'modules', 'module', 'process', 'restart', 'exceptionInfo',
]);

function hashTransient(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

function validateSupportedNodeLaunch(config) {
  if (!config || typeof config !== 'object') {
    return { supported: false, reason: 'launch configuration missing or invalid' };
  }
  if (config.type !== 'node' && config.type !== 'pwa-node') {
    return { supported: false, reason: `unsupported debug type '${config.type}' (direct node launch only)` };
  }
  if (config.request !== 'launch') {
    return { supported: false, reason: `unsupported request '${config.request}' (launch only; attach deferred)` };
  }
  const rt = config.runtimeExecutable;
  if (rt && rt !== 'node') {
    return {
      supported: false,
      reason: `unsupported runtimeExecutable '${rt}' (direct node runtime only; npm/pnpm/yarn deferred)`,
    };
  }
  return { supported: true, reason: null };
}

function readWorkspaceLaunchConfig(wsFolder, configName) {
  const launchJsonPath = path.join(wsFolder.uri.fsPath, '.vscode', 'launch.json');
  const raw = JSON.parse(fs.readFileSync(launchJsonPath, 'utf8'));
  const configs = Array.isArray(raw.configurations) ? raw.configurations : [];
  const found = configs.find((c) => c.name === configName);
  if (!found) {
    throw new Error(`Configuration '${configName}' not found in ${launchJsonPath}`);
  }
  return { launchJsonPath, config: found };
}

/**
 * Clones a launch configuration in memory and prepares temporary bootstrap
 * artifacts. Never mutates launch.json on disk.
 */
function buildInjectedLaunchConfig(rawConfig, options = {}) {
  const check = validateSupportedNodeLaunch(rawConfig);
  if (!check.supported) {
    return { ok: false, reason: check.reason, config: null, tempDir: null };
  }

  const bootstrapPath = options.bootstrapPath || DEFAULT_BOOTSTRAP_PATH;
  const bootstrapExists = fs.existsSync(bootstrapPath);

  // Pre-launch existence guard unless explicitly bypassed to test Node's raw
  // --require behavior when the bootstrap file is absent.
  if (!bootstrapExists && !options.allowMissingBootstrapInjection) {
    return {
      ok: false,
      failOpenFallbackAvailable: true,
      reason: `bootstrap file not found at ${bootstrapPath}`,
      config: JSON.parse(JSON.stringify(rawConfig)),
      tempDir: null,
    };
  }

  const cloned = JSON.parse(JSON.stringify(rawConfig));
  const sessionIdHint = crypto.randomBytes(6).toString('hex');
  // Intentionally include spaces in the temp directory name on Windows.
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsp002 temp '));
  const tempConfigPath = path.join(tempDir, `session-${sessionIdHint}.json`);

  if (options.corruptTempConfig) {
    fs.writeFileSync(tempConfigPath, '{ invalid-json ::: ');
  } else {
    fs.writeFileSync(
      tempConfigPath,
      JSON.stringify({
        sessionToken: sessionIdHint,
        createdAt: new Date().toISOString(),
        bootstrapMode: options.bootstrapMode || 'ok',
      }),
    );
  }

  const existingRuntimeArgs = Array.isArray(cloned.runtimeArgs) ? cloned.runtimeArgs.slice() : [];
  cloned.runtimeArgs = [...existingRuntimeArgs, '--require', bootstrapPath];

  const existingEnv = cloned.env && typeof cloned.env === 'object' ? { ...cloned.env } : {};
  // Crucially: preserve user/debugger NODE_OPTIONS untouched!
  cloned.env = {
    ...existingEnv,
    FSP002_BOOTSTRAP_MODE: options.bootstrapMode || 'ok',
    FSP002_TEMP_CONFIG: tempConfigPath,
    ...(options.bootstrapLogPath ? { FSP002_BOOTSTRAP_LOG: options.bootstrapLogPath } : {}),
    ...(options.appOutPath ? { FSP002_OUT: options.appOutPath } : {}),
    ...(options.appMode ? { FSP002_APP_MODE: options.appMode } : {}),
  };

  if (options.labelSuffix) {
    cloned.name = `${cloned.name} (${options.labelSuffix})`;
  }

  return {
    ok: true,
    reason: null,
    config: cloned,
    tempDir,
    tempConfigPath,
    bootstrapPath,
    bootstrapExists,
  };
}

function activate(context) {
  const activeTempDirs = new Set();
  const sessionTempDirMap = new Map();
  let currentRun = null;

  function beginRunRecord(runName) {
    currentRun = {
      runName,
      startedAt: new Date().toISOString(),
      sessions: [],
      vscodeSessions: [],
      categories: {},
      stdout: [],
      stderr: [],
      diagnosticOutput: [],
      exitCodes: [],
      mutationCount: 0,
      cleanupEvents: [],
    };
    return currentRun;
  }

  function cleanupTempDir(dirPath, reason) {
    if (!dirPath) return { dirPath, removed: false, reason };
    let existed = fs.existsSync(dirPath);
    try {
      fs.rmSync(dirPath, { recursive: true, force: true });
    } catch (e) {
      const evt = { dirPath, existed, removed: false, reason, error: e.message };
      if (currentRun) currentRun.cleanupEvents.push(evt);
      return evt;
    }
    activeTempDirs.delete(dirPath);
    const removed = !fs.existsSync(dirPath);
    const evt = { dirPath, existed, removed, reason };
    if (currentRun) currentRun.cleanupEvents.push(evt);
    return evt;
  }

  function registerTempDirForCleanup(dirPath, parentSessionName) {
    if (!dirPath) return;
    activeTempDirs.add(dirPath);
    sessionTempDirMap.set(parentSessionName, dirPath);
  }

  const startSub = vscode.debug.onDidStartDebugSession((session) => {
    if (!currentRun) return;
    currentRun.vscodeSessions.push({
      event: 'onDidStartDebugSession',
      at: new Date().toISOString(),
      sessionId: session.id,
      parentSessionId: session.parentSession ? session.parentSession.id : null,
      debugType: session.type,
      name: session.name,
    });
  });

  const termSub = vscode.debug.onDidTerminateDebugSession((session) => {
    if (currentRun) {
      currentRun.vscodeSessions.push({
        event: 'onDidTerminateDebugSession',
        at: new Date().toISOString(),
        sessionId: session.id,
        parentSessionId: session.parentSession ? session.parentSession.id : null,
        debugType: session.type,
        name: session.name,
      });
    }
    // Clean up temporary launch artifacts when the parent session terminates.
    if (!session.parentSession && sessionTempDirMap.has(session.name)) {
      const dir = sessionTempDirMap.get(session.name);
      sessionTempDirMap.delete(session.name);
      cleanupTempDir(dir, 'onDidTerminateDebugSession');
    }
  });

  const trackerSub = vscode.debug.registerDebugAdapterTrackerFactory('*', {
    createDebugAdapterTracker(session) {
      const sess = {
        sessionId: session.id,
        parentSessionId: session.parentSession ? session.parentSession.id : null,
        debugType: session.type,
        debugName: session.name,
        lifecycle: [],
        messageCount: 0,
      };
      if (currentRun) currentRun.sessions.push(sess);

      const life = (what) => sess.lifecycle.push({ at: new Date().toISOString(), what });
      const countCat = (dir, kind, method) => {
        if (!currentRun) return;
        const name = typeof method === 'string' ? method : String(method);
        const key = `${dir} ${kind} ${ALLOWED_DAP.has(name) ? name : `other:${name}`}`;
        currentRun.categories[key] = (currentRun.categories[key] || 0) + 1;
      };

      return {
        onWillStartSession() { life('onWillStartSession'); },
        onWillReceiveMessage(message) {
          if (!message || typeof message !== 'object') return;
          try {
            const before = hashTransient(message);
            sess.messageCount += 1;
            countCat('editor->da', String(message.type || 'unknown'), message.command || message.event || '(none)');
            const after = hashTransient(message);
            if (before !== after && currentRun) currentRun.mutationCount += 1;
          } catch (_) {}
        },
        onDidSendMessage(message) {
          if (!message || typeof message !== 'object') return;
          try {
            const before = hashTransient(message);
            sess.messageCount += 1;
            const kind = String(message.type || 'unknown');
            const method = message.event || message.command || kind;
            countCat('da->editor', kind, method);
            if (currentRun && kind === 'event') {
              if (method === 'output' && message.body && typeof message.body.output === 'string') {
                const line = message.body.output.trim();
                if (line.startsWith('FSP002_')) {
                  if (message.body.category === 'stderr') currentRun.stderr.push(line);
                  else currentRun.stdout.push(line);
                } else if (
                  (currentRun.runName === 'raw-missing-require' || currentRun.runName === 'early-exit')
                  && line.length > 0
                  && currentRun.diagnosticOutput.length < 20
                ) {
                  currentRun.diagnosticOutput.push(`[${message.body.category || 'console'}] ${line.slice(0, 300)}`);
                }
              }
              if (method === 'exited' && message.body && typeof message.body.exitCode === 'number') {
                currentRun.exitCodes.push(message.body.exitCode);
              }
            }
            const after = hashTransient(message);
            if (before !== after && currentRun) currentRun.mutationCount += 1;
          } catch (_) {}
        },
        onWillStopSession() { life('onWillStopSession'); },
        onError(err) { life(`onError:${err && err.message}`); },
        onExit(code, signal) { life(`onExit:${code}:${signal}`); },
      };
    },
  });

  context.subscriptions.push(
    startSub,
    termSub,
    trackerSub,
    {
      dispose() {
        for (const dir of [...activeTempDirs]) {
          cleanupTempDir(dir, 'extension-dispose');
        }
      },
    },
  );

  // Export disposable spike API for the extension-host integration suite.
  return {
    readWorkspaceLaunchConfig,
    validateSupportedNodeLaunch,
    buildInjectedLaunchConfig,
    beginRunRecord,
    getRunRecord: () => currentRun,
    registerTempDirForCleanup,
    cleanupTempDir,
    listActiveTempDirs: () => [...activeTempDirs],
  };
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  validateSupportedNodeLaunch,
  buildInjectedLaunchConfig,
};
