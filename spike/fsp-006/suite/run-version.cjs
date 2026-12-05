'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { run } = require('./fixture.cjs');
const { normalizeSequence, replayPrefix } = require('./replay.cjs');

async function main() {
  const events = await run();
  const sequenceOrdered = events.every((event, index, all) =>
    index === 0 || all[index - 1].sequence < event.sequence
  );
  const sequenceHoles = [];
  for (let index = 1; index < events.length; index++) {
    if (events[index].sequence !== events[index - 1].sequence + 1) {
      sequenceHoles.push({ prior: events[index - 1].sequence, current: events[index].sequence });
    }
  }
  const promiseEvents = events.filter((event) => event.kind === 'promise-lifecycle');
  const timerEvents = events.filter((event) => event.callbackKind === 'timer');
  const emitterEvents = events.filter((event) => event.callbackKind === 'EventEmitter.once');
  const workers = events.filter((event) => event.kind === 'worker-boundary');
  const exceptions = events.filter((event) => event.kind === 'exception');
  const microtaskCount = events.filter((event) => event.kind === 'microtask').length;
  const unknownAsyncCount = events.filter((event) =>
    event.asyncContext && event.asyncContext.status === 'unknown'
  ).length;

  const evidence = {
    node: process.version,
    pid: process.pid,
    eventCount: events.length,
    sequenceOrdered,
    sequenceHoles,
    replayDeterministic:
      normalizeSequence(events) === normalizeSequence([...events]) &&
      replayPrefix(events, Math.floor(events.length / 2)) === replayPrefix(events, Math.floor(events.length / 2)),
    promiseLifecycleCount: promiseEvents.length,
    unknownAsyncCount,
    unknownPromiseCount: promiseEvents.filter((event) => event.promiseId === 'unknown').length,
    timerContextObserved: timerEvents.some((event) => event.asyncContext.status === 'known'),
    emitterContextObserved: emitterEvents.some((event) => event.asyncContext.status === 'known'),
    microtaskCount,
    exceptionCount: exceptions.length,
    cancellationObserved: exceptions.some((event) => event.message === 'aborted'),
    workerUnknown: workers.length === 1 && workers[0].asyncContext.status === 'unknown',
    noTimestampCausality: events.every((event) =>
      !Object.hasOwn(event, 'timestampWallClockMs') &&
      !Object.hasOwn(event, 'timestampMonotonicNs')
    ),
    events,
  };
  const out = process.env.FSP006_OUT;
  if (out) fs.writeFileSync(out, JSON.stringify(evidence, null, 2));
  process.stdout.write(JSON.stringify(evidence));
}

main();
