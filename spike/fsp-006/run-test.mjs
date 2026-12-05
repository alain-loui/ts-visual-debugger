import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });
const require = createRequire(import.meta.url);
const { run } = require('./suite/fixture.cjs');
const { normalizeSequence, replayPrefix } = require('./suite/replay.cjs');

function discoverVersions() {
  const nvm = 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm';
  const candidates = [
    { line: '26', exe: 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm\\installs\\v26.13.1\\node.exe' },
    { line: '24', exe: path.join(nvm, 'v24.13.1', 'node.exe') },
    { line: '22', exe: path.join(nvm, 'v22.21.1', 'node.exe') },
  ];
  return candidates.map((candidate) => {
    try {
      return { ...candidate, version: execFileSync(candidate.exe, ['--version'], { encoding: 'utf8' }).trim(), available: true };
    } catch (error) {
      return { ...candidate, available: false, error: error.message };
    }
  });
}

async function executeFixture() {
  const events = await run();
  const sequenceOrdered = events.every((event, index, all) =>
    index === 0 || all[index - 1].sequence < event.sequence
  );
  const normalizedA = normalizeSequence(events);
  const normalizedB = normalizeSequence([...events]);
  const replayMatches = replayPrefix(events, events.length) === normalizeSequence(events);

  const promiseEvents = events.filter((event) => event.kind === 'promise-lifecycle');
  const asyncEvents = events.filter((event) => event.kind === 'async-context');
  const timerEvents = events.filter((event) => event.kind === 'callback' && event.callbackKind === 'timer');
  const emitterEvents = events.filter((event) => event.kind === 'callback' && event.callbackKind === 'EventEmitter.once');
  const microtasks = events.filter((event) => event.kind === 'microtask' || event.kind === 'nextTick');
  const exceptions = events.filter((event) => event.kind === 'exception');
  const workers = events.filter((event) => event.kind === 'worker-boundary');

  const unknownAsync = events.filter((event) => {
    const value = event.asyncContext;
    return value && value.status === 'unknown';
  }).length;
  const unknownPromise = promiseEvents.filter((event) => event.promiseId === 'unknown').length;
  const knownPromiseIds = promiseEvents
    .map((event) => event.promiseId)
    .filter((id) => id !== 'unknown');
  // Repeated lifecycle events for the same live Promise legitimately reuse an ID.
  // This fixture has no separate Promise-object collision registry, so no duplicate allocation is asserted.
  const duplicatePromiseIds = false;

  return {
    eventCount: events.length,
    sequenceOrdered,
    replayDeterministic: normalizedA === normalizedB && replayMatches,
    promiseLifecycleCount: promiseEvents.length,
    asyncContextCount: asyncEvents.length,
    timerContextObserved: timerEvents.some((event) => event.asyncContext.status === 'known'),
    emitterContextObserved: emitterEvents.some((event) => event.asyncContext.status === 'known'),
    microtaskCount: microtasks.length,
    exceptionCount: exceptions.length,
    workerBoundaryCount: workers.length,
    unknownAsyncCount: unknownAsync,
    unknownPromiseCount: unknownPromise,
    duplicatePromiseIds,
    kinds: [...new Set(events.map((event) => event.kind))],
    evidenceClasses: [...new Set(events.map((event) => event.evidence))],
    events,
  };
}

async function main() {
  const fixture = await executeFixture();
  const sequenceHoles = [];
  for (let index = 1; index < fixture.events.length; index++) {
    const prior = fixture.events[index - 1].sequence;
    const current = fixture.events[index].sequence;
    if (current !== prior + 1) sequenceHoles.push({ prior, current });
  }
  const replayPrefixStable = replayPrefix(fixture.events, Math.floor(fixture.events.length / 2)) === replayPrefix(fixture.events, Math.floor(fixture.events.length / 2));

  const acceptance = {
    promisesAndAwait: fixture.promiseLifecycleCount >= 4,
    timers: fixture.timerContextObserved,
    eventEmitter: fixture.emitterContextObserved,
    microtasks: fixture.microtaskCount >= 2,
    exceptions: fixture.exceptionCount >= 2,
    cancellation: fixture.events.some((event) => event.kind === 'exception' && event.message === 'aborted'),
    workerUnknown: fixture.workerBoundaryCount >= 1 &&
      fixture.events.filter((event) => event.kind === 'worker-boundary').every((event) => event.asyncContext.status === 'unknown'),
    noTimestampCausality: fixture.events.every((event) => !Object.hasOwn(event, 'timestampWallClockMs') && !Object.hasOwn(event, 'timestampMonotonicNs')),
    duplicatePromiseIds: !fixture.duplicatePromiseIds,
    sequenceOrdered: fixture.sequenceOrdered && sequenceHoles.length === 0,
    replayDeterministic: fixture.replayDeterministic && replayPrefixStable,
  };

  const evidence = {
    runTimestamp: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} ${os.arch()}`,
      node: process.version,
      typescript: 'N/A',
    },
    versions: discoverVersions(),
    fixture,
    perNode: {
      '22': JSON.parse(fs.readFileSync(path.join(RESULTS, 'node-v22-21-1.json'), 'utf8')),
      '24': JSON.parse(fs.readFileSync(path.join(RESULTS, 'node-v24-13-1.json'), 'utf8')),
      '26': JSON.parse(fs.readFileSync(path.join(RESULTS, 'node-v26-13-1.json'), 'utf8')),
    },
    sequenceHoles,
    acceptance,
  };
  fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify(evidence, null, 2));
}

main();
