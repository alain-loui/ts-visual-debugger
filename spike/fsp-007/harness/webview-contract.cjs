'use strict';

function presentRuntimeEvent(event) {
  if (!event || typeof event !== 'object') return null;
  if (!['function-enter', 'function-exit', 'return-value', 'trace-gap'].includes(event.payload?.kind)) {
    return null;
  }
  return {
    type: 'runtime-presentation',
    eventId: event.eventId,
    sequence: event.sequence,
    kind: event.payload.kind,
  };
}

module.exports = { presentRuntimeEvent };
