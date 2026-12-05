'use strict';

const fs = require('node:fs');
const { isMainThread, threadId } = require('node:worker_threads');

function safeSnapshot(value, depth = 0) {
  if (depth > 3) return { kind: 'opaque', truncated: true, redacted: false };
  if (value === null) return { kind: 'primitive', typeName: 'null', primitive: null, redacted: false };
  if (typeof value === 'object') {
    if (value instanceof Error) {
      return { kind: 'error', typeName: 'Error', displaySummary: '[Error]', redacted: false };
    }
    const objectId = getObjectId(value);
    const keys = Object.keys(value).slice(0, 20);
    const properties = {};
    for (const key of keys) {
      if (/password|secret|token|authorization/i.test(key)) {
        properties[key] = { kind: 'primitive', typeName: 'string', redacted: true, primitive: '[REDACTED]' };
      } else {
        properties[key] = typeof value[key] === 'object'
          ? { kind: 'object', objectId: getObjectId(value[key]), redacted: false }
          : safeSnapshot(value[key], depth + 1);
      }
    }
    return {
      kind: 'object',
      typeName: value.constructor?.name || 'Object',
      objectId,
      properties,
      truncated: keys.length >= 20,
      redacted: false,
      depthUsed: depth,
      propertiesUsed: keys.length,
      bytesUsed: JSON.stringify(properties).length,
    };
  }
  if (typeof value === 'string') {
    return { kind: 'primitive', typeName: 'string', primitive: value, redacted: false };
  }
  return { kind: 'primitive', typeName: typeof value, primitive: value, redacted: false };
}

const objectIds = new WeakMap();
let nextObjectId = 1;
function getObjectId(value) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return null;
  let id = objectIds.get(value);
  if (!id) {
    id = `object-${nextObjectId++}`;
    objectIds.set(value, id);
  }
  return id;
}

function createSdk() {
  const sessionId = process.env.FSP004_SESSION_ID || 'fsp004-session';
  const processId = process.env.FSP004_PROCESS_ID || `fsp004-process-${process.pid}`;
  let nextSequence = 1;
  let nextInvocation = 1;
  let nextCall = 1;
  const activeInvocations = [];
  const eventList = [];

  function emit(payload) {
    const event = {
      protocolVersion: 1,
      schemaVersion: 1,
      sessionId,
      processId,
      threadId: `thread-${threadId}`,
      eventId: `event-${process.pid}-${nextSequence}`,
      sequence: nextSequence++,
      origin: 'instrumentation',
      payload,
    };
    eventList.push(event);
  }

  function enter(sourceEntity, functionName, argumentsArray) {
    const invocationId = `invocation-${nextInvocation++}`;
    const parent = activeInvocations.length
      ? { status: 'known', id: activeInvocations[activeInvocations.length - 1] }
      : { status: 'unknown' };
    activeInvocations.push(invocationId);
    emit({
      kind: 'function-enter',
      invocationId,
      parentInvocation: parent,
      source: { sourceModelVersion: 'fsp004-model-v1', localId: `${sourceEntity}:${functionName}`, correlation: 'generated-only' },
      arguments: argumentsArray.map((value) => safeSnapshot(value)),
    });
    return invocationId;
  }

  function call(invocationId, callSite, calleeName, args, callee) {
    const callOccurrenceId = `call-${nextCall++}`;
    const transfers = args.map((value, index) => ({
      kind: 'argument-bind',
      callOccurrenceId,
      argumentIndex: index,
      valueSnapshot: safeSnapshot(value),
    }));
    for (const transfer of transfers) emit(transfer);
    return callee();
  }

  function returnValue(invocationId, value) {
    emit({
      kind: 'return-value',
      invocationId,
      valueSnapshot: safeSnapshot(value),
      callOccurrenceId: null,
    });
    return value;
  }

  function exit(invocationId, completionKind) {
    emit({ kind: 'function-exit', invocationId, completionKind });
    const index = activeInvocations.lastIndexOf(invocationId);
    if (index >= 0) activeInvocations.splice(index, 1);
  }

  function exception(invocationId, error) {
    emit({
      kind: 'exception',
      invocationId,
      typeName: error?.constructor?.name || 'Error',
      message: typeof error?.message === 'string' ? error.message.slice(0, 200) : '[unavailable]',
      redacted: false,
    });
  }

  function assign(objectValue, propertyPath, value) {
    const key = Array.isArray(propertyPath) ? propertyPath[propertyPath.length - 1] : String(propertyPath);
    const snapshot = /password|secret|token|authorization/i.test(key)
      ? { kind: 'primitive', typeName: typeof value, redacted: true, primitive: '[REDACTED]' }
      : safeSnapshot(value);
    emit({
      kind: 'object-mutation',
      objectId: getObjectId(objectValue),
      propertyPath: Array.isArray(propertyPath) ? propertyPath : [propertyPath],
      snapshot,
      mutationSite: 'instrumented-assignment',
    });
    return value;
  }

  function addGap(cause, estimatedLostCount) {
    const gap = {
      kind: 'trace-gap',
      origin: 'synthetic',
      emittedBy: 'sdk',
      gapRecordId: `gap-${process.pid}-${eventList.filter((e) => e.payload.kind === 'trace-gap').length + 1}`,
      cause,
      certainty: 'confirmed',
      range: { fromSequence: nextSequence, toSequence: nextSequence },
      estimatedLostCount,
    };
    eventList.push(gap);
  }

  function correctGap(gapIndex) {
    const gap = eventList[gapIndex];
    if (!gap || gap.kind !== 'trace-gap') return;
    eventList.push({
      kind: 'gap-corrected',
      origin: 'synthetic',
      gapRecordId: gap.gapRecordId,
      correctedRange: gap.range,
    });
  }

  function report(extra = {}) {
    return {
      sessionId,
      processId,
      isMainThread,
      threadId,
      sequenceMax: nextSequence - 1,
      eventCount: eventList.length,
      events: eventList,
      ...extra,
    };
  }

  return { enter, call, returnValue, exit, exception, assign, addGap, correctGap, report };
}

const sdk = createSdk();
globalThis.__FSP004_SDK__ = sdk;

if (process.env.FSP004_GAP_TEST === '1') {
  sdk.addGap('batch-drop', 2);
  sdk.correctGap(0);
}

process.once('exit', () => {
  if (process.env.FSP004_REPORT) {
    try {
      fs.mkdirSync(require('node:path').dirname(process.env.FSP004_REPORT), { recursive: true });
      fs.writeFileSync(process.env.FSP004_REPORT, JSON.stringify(sdk.report({
        hookReport: globalThis.__FSP004_HOOK_REPORT__ || null,
      }), null, 2));
    } catch (_) {}
  }
});

