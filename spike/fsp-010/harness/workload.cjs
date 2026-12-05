'use strict';

function runWorkload(scale, captureLevel) {
  const start = process.hrtime.bigint();
  let sum = 0;
  let events = 0;
  const objects = [];
  for (let index = 0; index < scale; index++) {
    sum += (index * 7) % 101;
    if (captureLevel !== 'normal') {
      events++;
      if (captureLevel === 'deep' || captureLevel === 'mutation') {
        objects.push({ index, payload: `payload-${index}`, count: index });
      }
      if (captureLevel === 'deep' && index % 10 === 0) {
        events++;
      }
    }
  }
  let checksum = sum;
  if (captureLevel === 'mutation') {
    for (let index = 0; index < objects.length; index++) {
      objects[index].count++;
      checksum += objects[index].count;
      events++;
    }
  }
  if (captureLevel === 'deep') {
    for (let index = 0; index < Math.min(objects.length, 100000); index++) {
      checksum += objects[index].payload.length;
    }
  }
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
  return { elapsedMs, events, checksum, retainedObjects: objects.length };
}

function asyncWorkload(scale) {
  const start = process.hrtime.bigint();
  let completed = 0;
  return new Promise((resolve) => {
    const chain = Promise.resolve();
    let current = chain;
    for (let index = 0; index < scale; index++) {
      current = current.then(() => {
        completed++;
        return completed;
      });
    }
    current.then(() => {
      resolve({
        elapsedMs: Number(process.hrtime.bigint() - start) / 1e6,
        completed,
      });
    });
  });
}

module.exports = { runWorkload, asyncWorkload };
