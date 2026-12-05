'use strict';

function createTransport(maxFrames = 64, maxBytes = 64 * 1024) {
  let queueFrames = 0;
  let queueBytes = 0;
  let dropped = 0;
  let sent = 0;
  let peakFrames = 0;
  let peakBytes = 0;
  return {
    enqueue(frameBytes) {
      if (queueFrames >= maxFrames || queueBytes + frameBytes > maxBytes) {
        dropped++;
        return false;
      }
      queueFrames++;
      queueBytes += frameBytes;
      peakFrames = Math.max(peakFrames, queueFrames);
      peakBytes = Math.max(peakBytes, queueBytes);
      return true;
    },
    flush(count) {
      sent += count;
      queueFrames = 0;
      queueBytes = 0;
    },
    state() {
      return { queueFrames, queueBytes, peakFrames, peakBytes, dropped, sent };
    },
  };
}

module.exports = { createTransport };
