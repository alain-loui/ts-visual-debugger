'use strict';

const crypto = require('node:crypto');

const PROTOCOL_VERSION = 1;
const SCHEMA_VERSION = 1;
const MAX_FRAME_BYTES = 64 * 1024;
const MAX_QUEUE_FRAMES = 64;
const MAX_BATCH_EVENTS = 32;
const REORDER_WINDOW_MS = 25;

function frame(payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  if (body.length > MAX_FRAME_BYTES) throw new Error('frame too large');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  return Buffer.concat([header, body]);
}

function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function validateEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object') return { ok: false, reason: 'payload-not-object' };
  if (envelope.protocolVersion !== PROTOCOL_VERSION) return { ok: false, reason: 'protocol-version-mismatch' };
  if (typeof envelope.schemaVersion !== 'number') return { ok: false, reason: 'schema-version-missing' };
  if (typeof envelope.sessionId !== 'string' || !envelope.sessionId) return { ok: false, reason: 'session-id-missing' };
  if (typeof envelope.processId !== 'string' || !envelope.processId) return { ok: false, reason: 'process-id-missing' };
  if (typeof envelope.eventId !== 'string' || !envelope.eventId) return { ok: false, reason: 'event-id-missing' };
  if (!Number.isSafeInteger(envelope.sequence) || envelope.sequence < 1) return { ok: false, reason: 'sequence-invalid' };
  if (envelope.origin !== 'instrumentation') return { ok: false, reason: 'origin-invalid' };
  if (!envelope.payload || typeof envelope.payload !== 'object') return { ok: false, reason: 'payload-missing' };
  if (!['function-enter', 'function-exit', 'argument-bind', 'return-value', 'object-mutation', 'exception', 'trace-gap'].includes(envelope.payload.kind)) {
    return { ok: false, reason: 'unknown-event-kind' };
  }
  return { ok: true };
}

function createEnvelope(overrides = {}) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    schemaVersion: SCHEMA_VERSION,
    sessionId: 'fsp007-session',
    processId: 'fsp007-process',
    eventId: `event-${overrides.sequence || 1}`,
    sequence: overrides.sequence || 1,
    origin: 'instrumentation',
    payload: overrides.payload || { kind: 'function-enter', invocationId: 'invocation-1' },
  };
}

module.exports = {
  PROTOCOL_VERSION,
  SCHEMA_VERSION,
  MAX_FRAME_BYTES,
  MAX_QUEUE_FRAMES,
  MAX_BATCH_EVENTS,
  REORDER_WINDOW_MS,
  frame,
  randomToken,
  validateEnvelope,
  createEnvelope,
};
