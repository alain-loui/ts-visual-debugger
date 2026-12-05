'use strict';

function normalizeSequence(events) {
  return [...events]
    .sort((a, b) => a.sequence - b.sequence)
    .map((event) => JSON.stringify(event))
    .join('\n');
}

function replayPrefix(events, prefixLength) {
  return normalizeSequence(events.slice(0, prefixLength));
}

module.exports = { normalizeSequence, replayPrefix };
