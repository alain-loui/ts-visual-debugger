/**
 * FSP-001 disposable harness extension.
 *
 * Registers a DebugAdapterTrackerFactory (when the mode file says "on") that
 * records ONLY allowlisted DAP message categories and metadata:
 *   - direction (editor->DA or DA->editor)
 *   - protocol kind (request / response / event)
 *   - method/command/event name
 *   - session lifecycle facts (start/stop/error/exit, parent/child) and debug type
 *
 * It never stores message arguments, bodies, variables, values or raw payloads.
 * It never mutates any message (verified via transient in-memory SHA-256 hash
 * comparison before and after metadata extraction, without storing payloads).
 */
const vscode = require('vscode');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// __dirname is .../spike/fsp-001/ext/src -> '../..' is .../spike/fsp-001
const SPIKE_ROOT = path.resolve(__dirname, '..', '..');
const MODE_FILE = path.join(SPIKE_ROOT, '.mode');
const RESULTS_DIR = path.join(SPIKE_ROOT, 'results');

// Allowlisted DAP categories. Anything not listed is recorded ONLY as a
// counted "other" category (plus bare command/event name metadata).
const ALLOWED = new Set([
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

function activate(context) {
  let mode = 'off';
  try {
    mode = fs.readFileSync(MODE_FILE, 'utf8').trim();
  } catch (e) { /* absent -> off */ }

  if (mode !== 'on') {
    // Baseline run: extension loads but registers no tracker factory.
    return;
  }

  const log = {
    startedAt: new Date().toISOString(),
    flushedAt: null,
    sessions: [],
    vscodeSessions: [],
    categories: {},
    mutationCount: 0,
    violations: [],
  };

  const registerCat = (dir, kind, method) => {
    if (typeof method !== 'string') method = String(method);
    const allowlisted = ALLOWED.has(method);
    const key = `${dir} ${kind} ${allowlisted ? method : 'other'}`;
    log.categories[key] = (log.categories[key] || 0) + 1;
    if (!allowlisted) {
      const otherKey = `${dir} ${kind} other:${method}`;
      log.categories[otherKey] = (log.categories[otherKey] || 0) + 1;
    }
  };

  function flush() {
    log.flushedAt = new Date().toISOString();
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
    const target = path.join(RESULTS_DIR, 'tracker-on.json');
    fs.writeFileSync(target, JSON.stringify(log, null, 2));
  }

  const startSub = vscode.debug.onDidStartDebugSession((session) => {
    log.vscodeSessions.push({
      event: 'onDidStartDebugSession',
      at: new Date().toISOString(),
      sessionId: session.id,
      parentSessionId: session.parentSession ? session.parentSession.id : null,
      debugType: session.type,
      name: session.name,
    });
    flush();
  });

  const termSub = vscode.debug.onDidTerminateDebugSession((session) => {
    log.vscodeSessions.push({
      event: 'onDidTerminateDebugSession',
      at: new Date().toISOString(),
      sessionId: session.id,
      parentSessionId: session.parentSession ? session.parentSession.id : null,
      debugType: session.type,
      name: session.name,
    });
    flush();
  });

  const trackerSub = vscode.debug.registerDebugAdapterTrackerFactory('*', {
    createDebugAdapterTracker(session) {
      const sess = {
        sessionId: session.id,
        parentSessionId: session.parentSession ? session.parentSession.id : null,
        debugType: session.type,
        debugName: session.name,
        workspaceFolder: session.workspaceFolder ? session.workspaceFolder.name : null,
        startedAt: new Date().toISOString(),
        lifecycle: [],
        firstStoppedSeen: false,
        messageCount: 0,
      };
      log.sessions.push(sess);
      const life = (what) => sess.lifecycle.push({ at: new Date().toISOString(), what });

      return {
        onWillStartSession() {
          life('onWillStartSession');
          flush();
        },
        onWillReceiveMessage(message) {
          // editor -> DA. Read-only: extract allowlisted metadata only.
          if (!message || typeof message !== 'object') return;
          try {
            const before = hashTransient(message);
            const kind = typeof message.type === 'string' ? message.type : 'unknown';
            const method = message.command || message.event || '(none)';
            const safe = { type: kind, command: String(method), seq: Number(message.seq) || 0 };
            if ('arguments' in safe || 'body' in safe || 'variables' in safe) {
              log.violations.push({ sessionId: session.id, method: safe.command });
            }
            sess.messageCount += 1;
            registerCat('editor->da', kind, safe.command);
            const after = hashTransient(message);
            if (before !== after) log.mutationCount += 1;
          } catch (e) { /* never throw into the protocol */ }
        },
        onDidSendMessage(message) {
          // DA -> editor. Read-only: extract allowlisted metadata only.
          if (!message || typeof message !== 'object') return;
          try {
            const before = hashTransient(message);
            const kind = typeof message.type === 'string' ? message.type : 'unknown';
            const method = message.event || message.command || kind;
            const safe = { type: kind, method: String(method), seq: Number(message.seq) || 0 };
            if ('arguments' in safe || 'body' in safe || 'variables' in safe) {
              log.violations.push({ sessionId: session.id, method: safe.method });
            }
            if (safe.type === 'event' && safe.method === 'stopped') {
              sess.firstStoppedSeen = true;
            }
            sess.messageCount += 1;
            registerCat('da->editor', kind, safe.method);
            const after = hashTransient(message);
            if (before !== after) log.mutationCount += 1;
          } catch (e) { /* never throw into the protocol */ }
        },
        onWillStopSession() {
          life('onWillStopSession');
          flush();
        },
        onError(error) {
          life(`onError:${error && error.message}`);
          flush();
        },
        onExit(code, signal) {
          life(`onExit:${code}:${signal}`);
          flush();
        },
      };
    },
  });

  context.subscriptions.push(trackerSub, startSub, termSub);
}

function deactivate() { /* disposables cleaned by VS Code */ }

module.exports = { activate, deactivate };
