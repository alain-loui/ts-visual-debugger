'use strict';

const net = require('node:net');
const { frame } = require('./protocol.cjs');

function createBoundedClient(options) {
  const queue = [];
  let connected = false;
  let socket = null;
  let sequence = 0;
  let dropped = 0;
  let sent = 0;
  let peakQueueFrames = 0;
  let peakQueueBytes = 0;

  function queueBytes() {
    return queue.reduce((sum, item) => sum + item.byteLength, 0);
  }

  function enqueue(payload) {
    const encoded = frame(payload);
    if (queue.length >= options.maxQueueFrames || queueBytes() + encoded.length > options.maxQueueBytes) {
      dropped++;
      return false;
    }
    queue.push(encoded);
    peakQueueFrames = Math.max(peakQueueFrames, queue.length);
    peakQueueBytes = Math.max(peakQueueBytes, queueBytes());
    return true;
  }

  function connect() {
    return new Promise((resolve, reject) => {
      socket = net.createConnection(options.pipeName);
      socket.once('connect', () => {
        connected = true;
        socket.write(frame({
          kind: 'handshake',
          sessionId: options.sessionId,
          processId: options.processId,
          token: options.token,
          protocolVersion: 1,
          schemaVersion: 1,
        }));
        resolve();
      });
      socket.once('error', reject);
    });
  }

  function flush() {
    if (!connected || socket.destroyed) return;
    while (queue.length) {
      const item = queue.shift();
      socket.write(item);
      sent++;
    }

    function drainAfterFlush() {
      flush();
    }
  }

  function close() {
    if (socket && !socket.destroyed) socket.end();
    connected = false;
  }

  function emitEnvelope(envelope) {
    sequence++;
    if (queue.length >= options.maxQueueFrames || queueBytes() + JSON.stringify(envelope).length > options.maxQueueBytes) {
      dropped++;
      return false;
    }
    const encoded = frame(envelope);
    queue.push(encoded);
    peakQueueFrames = Math.max(peakQueueFrames, queue.length);
    peakQueueBytes = Math.max(peakQueueBytes, queueBytes());
    return true;
  }

  return {
    enqueue,
    emitEnvelope,
    flush,
    connect,
    close,
    getState: () => ({
      connected,
      queueFrames: queue.length,
      queueBytes: queueBytes(),
      peakQueueFrames,
      peakQueueBytes,
      dropped,
      sent,
      sequence,
    }),
  };
}

module.exports = { createBoundedClient };
