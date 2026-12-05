'use strict';

const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { validateEnvelope, MAX_FRAME_BYTES } = require('./protocol.cjs');

function parseHandshake(body) {
  return body && body.kind === 'handshake';
}

function createServer(options) {
  const accepted = [];
  const rejected = [];
  const gaps = [];
  const ordered = new Map();
  let lastSequence = 0;
  let gapCounter = 1;
  let unauthenticatedConnections = 0;

  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    let authenticated = false;
    let boundSession = null;
    let boundProcess = null;

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 4) {
        const length = buffer.readUInt32LE(0);
        if (length > MAX_FRAME_BYTES) {
          rejected.push({ reason: 'oversized-frame', length });
          buffer = Buffer.alloc(0);
          socket.destroy();
          return;
        }
        if (buffer.length < 4 + length) break;
        const body = buffer.subarray(4, 4 + length);
        buffer = buffer.subarray(4 + length);
        let payload;
        try {
          payload = JSON.parse(body.toString('utf8'));
        } catch (error) {
          rejected.push({ reason: 'malformed-json' });
          continue;
        }

        if (!authenticated) {
          if (!parseHandshake(payload)) {
            unauthenticatedConnections++;
            rejected.push({ reason: 'handshake-required' });
            socket.destroy();
            return;
          }
          if (
            payload.token !== options.token ||
            payload.sessionId !== options.sessionId ||
            payload.processId !== options.processId ||
            payload.protocolVersion !== 1 ||
            payload.schemaVersion !== 1
          ) {
            unauthenticatedConnections++;
            rejected.push({ reason: 'authentication-failed', payloadKeys: Object.keys(payload) });
            socket.destroy();
            return;
          }
          authenticated = true;
          boundSession = payload.sessionId;
          boundProcess = payload.processId;
          continue;
        }

        if (payload.sessionId !== boundSession || payload.processId !== boundProcess) {
          rejected.push({ reason: 'session-process-mismatch' });
          continue;
        }
        const validation = validateEnvelope(payload);
        if (!validation.ok) {
          rejected.push({ reason: validation.reason });
          continue;
        }
        accepted.push(payload);
        ordered.set(payload.sequence, payload);
      }
    });

    socket.on('end', () => {});
  });

  function normalizeOrdered() {
    const sorted = [...ordered.values()].sort((a, b) => a.sequence - b.sequence);
    for (const event of sorted) {
      if (event.sequence > lastSequence + 1) {
        gaps.push({
          kind: 'trace-gap',
          origin: 'synthetic',
          gapRecordId: `gap-${gapCounter++}`,
          cause: 'unknown',
          certainty: 'uncertain',
          range: { fromSequence: lastSequence + 1, toSequence: event.sequence - 1 },
          emittedBy: 'ingress',
        });
      }
      lastSequence = event.sequence;
    }
    return sorted;
  }

  function start() {
    return new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(options.pipeName, resolve);
    });
  }

  function close() {
    return new Promise((resolve) => server.close(resolve));
  }

  return {
    start,
    close,
    normalizeOrdered,
    getReport: () => ({
      accepted,
      rejected,
      gaps,
      unauthenticatedConnections,
      orderedCount: ordered.size,
      lastSequence,
    }),
  };
}

module.exports = { createServer };
