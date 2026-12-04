'use strict';

const cluster = require('node:cluster');
const { fork, spawn } = require('node:child_process');
const path = require('node:path');
const { Worker } = require('node:worker_threads');

const mode = process.argv[2];
const root = path.resolve(__dirname, '..');

function print(payload) {
  process.stdout.write(JSON.stringify(payload));
}

if (mode === 'worker') {
  const worker = new Worker(
    'const { parentPort } = require("node:worker_threads"); parentPort.postMessage({ workerThread: true, nodeVersion: process.version, preloadVisible: Boolean(globalThis.__FSP003_HOOKS__) });',
    { eval: true },
  );
  worker.once('message', (message) => print({ kind: 'worker', ...message }));
  worker.once('error', (error) => print({ kind: 'worker', error: error.message }));
}

if (mode === 'spawn') {
  const child = spawn(process.execPath, ['-e', 'process.stdout.write(JSON.stringify({ nodeVersion: process.version, preloadVisible: Boolean(globalThis.__FSP003_HOOKS__), execArgv: process.execArgv }))'], {
    env: process.env,
  });
  let stdout = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.once('exit', (code) => print({ kind: 'spawn', code, child: JSON.parse(stdout || '{}') }));
}

if (mode === 'fork') {
  const child = fork(path.join(root, 'suite', 'fork-child.cjs'), [], {
    env: process.env,
    execArgv: process.execArgv,
  });
  child.once('message', (message) => print({ kind: 'fork', message }));
  child.once('exit', (code) => process.stdout.write(code === 0 ? '' : JSON.stringify({ kind: 'fork', code })));
}

if (mode === 'cluster') {
  if (cluster.isPrimary) {
    const worker = cluster.fork();
    worker.once('message', (message) => print({ kind: 'cluster', message }));
  } else {
    process.send({
      nodeVersion: process.version,
      preloadVisible: Boolean(globalThis.__FSP003_HOOKS__),
      isWorker: !process.env.FSP003_CLAIMED_BY_PID,
      execArgv: process.execArgv,
    });
    cluster.worker.disconnect();
  }
}
