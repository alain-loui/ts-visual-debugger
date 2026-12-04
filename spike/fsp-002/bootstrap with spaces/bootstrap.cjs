/**
 * FSP-002 disposable preload bootstrap.
 * Lives intentionally inside a path containing spaces ("bootstrap with spaces")
 * to verify Windows runtimeArgs quoting under js-debug.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const loadTimeNs = process.hrtime.bigint().toString();
const mode = process.env.FSP002_BOOTSTRAP_MODE || 'ok';
const logPath = process.env.FSP002_BOOTSTRAP_LOG || null;
const tempConfigPath = process.env.FSP002_TEMP_CONFIG || null;

const record = {
  loaded: true,
  pid: process.pid,
  loadTimeNs,
  mode,
  initialized: false,
  failedSafe: false,
  error: null,
  configRead: null,
  hasUserMaxOldSpaceInNodeOptions: (process.env.NODE_OPTIONS || '').includes('--max-old-space-size=512'),
  hasJsDebugInNodeOptions:
    (process.env.NODE_OPTIONS || '').includes('bootloader') ||
    Boolean(process.env.VSCODE_INSPECTOR_OPTIONS),
  execArgvCount: process.execArgv.length,
  execArgvHasTraceWarnings: process.execArgv.includes('--trace-warnings'),
};

try {
  if (mode === 'init-throw') {
    throw new Error('simulated bootstrap initialization failure');
  }

  if (tempConfigPath) {
    const raw = fs.readFileSync(tempConfigPath, 'utf8');
    record.configRead = JSON.parse(raw);
  }

  record.initialized = true;
} catch (err) {
  // Fail-open contract: never crash the debugged application if the
  // observation bootstrap fails to initialize or parse configuration.
  record.initialized = false;
  record.failedSafe = true;
  record.error = err && err.message ? err.message : String(err);
}

globalThis.__FSP002_BOOTSTRAP__ = record;

if (logPath) {
  try {
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.writeFileSync(logPath, JSON.stringify(record, null, 2));
  } catch (_) {
    // Fail-open even if log write fails
  }
}
