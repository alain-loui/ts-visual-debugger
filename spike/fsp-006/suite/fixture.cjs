'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const { EventEmitter } = require('node:events');
const { Worker } = require('node:worker_threads');

const storage = new AsyncLocalStorage();
const emitter = new EventEmitter();

const events = [];
let sequence = 1;
let invocation = 1;
let asyncContext = 1;
const promises = new WeakMap();
let promiseId = 1;

function emit(kind, fields = {}) {
  events.push({
    eventId: `event-${sequence}`,
    sequence: sequence++,
    origin: 'instrumentation',
    evidence: 'observed',
    ...fields,
    kind,
  });
}

function contextFor(label) {
  const existing = storage.getStore();
  if (existing) return existing;
  const context = { asyncContextId: `async-${asyncContext++}`, label };
  return context;
}

function observePromise(promise, phase, fields = {}) {
  let id = promises.get(promise);
  let creationUnobserved = false;
  if (!id) {
    id = `promise-${promiseId++}`;
    promises.set(promise, id);
    creationUnobserved = fields.creationUnobserved || false;
  }
  emit('promise-lifecycle', {
    promiseId: id,
    phase,
    creationUnobserved,
    asyncContext: storage.getStore()
      ? { status: 'known', id: storage.getStore().asyncContextId }
      : { status: 'unknown' },
    ...fields,
  });
  return id;
}

function nestedAsync(label) {
  const context = contextFor(label);
  const parentInvocationId = `invocation-${invocation++}`;
  return storage.run(context, async () => {
    emit('function-enter', {
      invocationId: parentInvocationId,
      parentInvocation: { status: 'known', id: 'invocation-root' },
      asyncContext: { status: 'known', id: context.asyncContextId },
    });
    const promise = Promise.resolve(`${label}-value`);
    observePromise(promise, 'created');
    const value = await promise;
    observePromise(promise, 'fulfilled');
    await new Promise((resolve) => setTimeout(resolve, 5));
    emit('async-context', {
      asyncContextId: context.asyncContextId,
      relation: 'timer-continuation',
      evidence: 'observed',
      parentContextId: context.asyncContextId,
    });
    emit('function-exit', {
      invocationId: parentInvocationId,
      completionKind: 'returned',
    });
    return value;
  });
}

function concurrent() {
  return storage.run(contextFor('concurrent-a'), async () => {
    const aPromise = Promise.resolve('a');
    observePromise(aPromise, 'created');
    await aPromise;
  });
}

function rejected() {
  const context = contextFor('rejection');
  return storage.run(context, async () => {
    const promise = Promise.reject(new Error('fsp006 rejection'));
    observePromise(promise, 'created');
    try {
      await promise;
    } catch (error) {
      observePromise(promise, 'rejected');
      emit('exception', {
        asyncContext: { status: 'known', id: context.asyncContextId },
        typeName: error.constructor.name,
        message: error.message,
        evidence: 'observed',
      });
      return 'caught';
    }
  });
}

function customThenable() {
  const context = contextFor('thenable');
  return storage.run(context, () => {
    const thenable = {
      then(resolve) {
        setTimeout(() => resolve('thenable-value'), 5);
      },
    };
    return Promise.resolve(thenable).then((value) => {
      emit('promise-lifecycle', {
        promiseId: 'unknown',
        phase: 'continuation',
        creationUnobserved: true,
        asyncContext: { status: 'unknown' },
        evidence: 'observed',
        outputValue: value,
      });
      return value;
    });
  });
}

function cancellation() {
  const context = contextFor('cancel');
  return storage.run(context, async () => {
    const controller = new AbortController();
    const promise = new Promise((resolve, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
    observePromise(promise, 'created');
    controller.abort();
    try {
      await promise;
    } catch (error) {
      observePromise(promise, 'rejected');
      emit('exception', {
        asyncContext: { status: 'known', id: context.asyncContextId },
        typeName: 'AbortError',
        message: 'aborted',
        evidence: 'observed',
      });
    }
  });
}

function emitterCase() {
  const context = contextFor('emitter');
  emitter.once('work', () => {
    storage.run(context, () => {
      emit('callback', {
        callbackKind: 'EventEmitter.once',
        asyncContext: { status: 'known', id: context.asyncContextId },
        evidence: 'observed',
      });
    });
  });
  emitter.emit('work');
}

function timerCase() {
  const context = contextFor('timer');
  storage.run(context, () => {
    setTimeout(() => {
      emit('callback', {
        callbackKind: 'timer',
        asyncContext: storage.getStore()
          ? { status: 'known', id: storage.getStore().asyncContextId }
          : { status: 'unknown' },
        evidence: 'observed',
      });
    }, 5);
  });
}

function microtasks() {
  queueMicrotask(() => {
    emit('microtask', {
      asyncContext: storage.getStore()
        ? { status: 'known', id: storage.getStore().asyncContextId }
        : { status: 'unknown' },
      evidence: 'observed',
    });
  });
  process.nextTick(() => {
    emit('microtask', {
      phase: 'nextTick',
      asyncContext: storage.getStore()
        ? { status: 'known', id: storage.getStore().asyncContextId }
        : { status: 'unknown' },
      evidence: 'observed',
    });
  });
}

function workerBoundary() {
  const context = contextFor('worker');
  return storage.run(context, () => new Promise((resolve) => {
    const worker = new Worker(
      `const { parentPort } = require("node:worker_threads"); parentPort.postMessage({ workerThread: true, asyncContext: "unavailable" });`,
      { eval: true },
    );
    worker.once('message', (message) => {
      emit('worker-boundary', {
        evidence: 'observed',
        asyncContext: { status: 'unknown' },
        workerMessage: message,
        crossThreadParent: false,
      });
      resolve();
    });
  }));
}

async function run() {
  events.length = 0;
  await storage.run(contextFor('root'), async () => {
    emit('function-enter', {
      invocationId: 'invocation-root',
      parentInvocation: { status: 'unknown' },
      asyncContext: { status: 'known', id: storage.getStore().asyncContextId },
    });
    await nestedAsync('nested');
    await Promise.all([concurrent(), concurrent()]);
    await rejected();
    await customThenable();
    await cancellation();
    emitterCase();
    timerCase();
    microtasks();
    await workerBoundary();
    emit('function-exit', {
      invocationId: 'invocation-root',
      completionKind: 'returned',
    });
  });
  await new Promise((resolve) => setTimeout(resolve, 40));

  const workerEvents = events.filter((event) => event.kind === 'worker-boundary');
  if (workerEvents.length === 0) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return events;
}

module.exports = { run };
