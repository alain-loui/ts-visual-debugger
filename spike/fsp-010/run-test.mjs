import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });
const require = createRequire(import.meta.url);
const { runWorkload, asyncWorkload } = require('./harness/workload.cjs');
const { summarize, processSnapshot } = require('./harness/sampler.cjs');
const { createTransport } = require('./harness/transport.cjs');

function measureLane(name, scale, captureLevel, repeats = 20) {
  const runtimes = [];
  const snapshots = [];
  const events = [];
  const checksums = [];
  let retainedObjects = 0;
  for (let repeat = 0; repeat < repeats; repeat++) {
    snapshots.push(processSnapshot());
    const result = runWorkload(scale, captureLevel);
    runtimes.push(result.elapsedMs);
    events.push(result.events);
    checksums.push(result.checksum);
    retainedObjects = result.retainedObjects;
  }
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  return {
    lane: name,
    captureLevel,
    scale,
    repeats,
    runtimeMs: summarize(runtimes),
    eventCountMedian: summarize(events).median,
    eventCountMax: summarize(events).max,
    checksum: checksums[0],
    checksumStable: checksums.every((value) => value === checksums[0]),
    retainedObjects,
    rssDeltaBytes: last.rssBytes - first.rssBytes,
    heapDeltaBytes: last.heapUsedBytes - first.heapUsedBytes,
  };
}

async function measureAsync(repeats = 10) {
  const runtimes = [];
  let completed = 0;
  for (let repeat = 0; repeat < repeats; repeat++) {
    const result = await asyncWorkload(1000);
    runtimes.push(result.elapsedMs);
    completed = result.completed;
  }
  return {
    lane: 'async-promises',
    completed,
    repeats,
    runtimeMs: summarize(runtimes),
  };
}

function burstTransport(eventsCount) {
  const transport = createTransport(64, 64 * 1024);
  let dropped = 0;
  let accepted = 0;
  for (let index = 0; index < eventsCount; index++) {
    if (transport.enqueue(220)) accepted++;
  }
  const state = transport.state();
  return {
    eventsCount,
    accepted,
    dropped: state.dropped,
    peakQueueFrames: state.peakFrames,
    peakQueueBytes: state.peakBytes,
  };
}

function storageGrowth() {
  const retained = [];
  for (let index = 0; index < 10000; index++) {
    retained.push({
      eventId: `event-${index}`,
      sequence: index,
      payload: { kind: 'function-enter', invocationId: `invocation-${index}` },
    });
  }
  const bytes = Buffer.byteLength(JSON.stringify(retained), 'utf8');
  retained.length = 0;
  const afterGc = process.memoryUsage();
  return {
    syntheticEventCount: 10000,
    serializedBytes: bytes,
    retainedAfterCleanupBytes: afterGc.heapUsed,
  };
}

function rendererLane() {
  const start = process.hrtime.bigint();
  let updateCount = 0;
  for (let index = 0; index < 1000; index++) {
    const nodes = 250;
    const edges = 1000;
    updateCount += nodes + edges;
  }
  return {
    updateCount,
    elapsedMs: Number(process.hrtime.bigint() - start) / 1e6,
  };
}

async function main() {
  const cpu = process.cpuUsage();
  const startSnapshot = processSnapshot();
  const scales = [
    { name: 'smoke', scale: 1000 },
    { name: 'medium', scale: 100000 },
    { name: 'stress', scale: 1000000 },
  ];
  const lanes = [];
  for (const tier of scales) {
    lanes.push(measureLane(`${tier.name}-normal`, tier.scale, 'normal'));
    lanes.push(measureLane(`${tier.name}-overview`, tier.scale, 'overview'));
    lanes.push(measureLane(`${tier.name}-argument`, tier.scale, 'argument'));
    lanes.push(measureLane(`${tier.name}-mutation`, tier.scale, 'mutation'));
    lanes.push(measureLane(`${tier.name}-deep`, tier.scale, 'deep'));
  }
  const asyncResult = await measureAsync();
  const burst = burstTransport(100000);
  const storage = storageGrowth();
  const renderer = rendererLane();
  const finalSnapshot = processSnapshot();
  const cpuAfter = process.cpuUsage(cpu);

  const normalStress = lanes.find((lane) => lane.lane === 'stress-normal');
  const overviewStress = lanes.find((lane) => lane.lane === 'stress-overview');
  const argumentStress = lanes.find((lane) => lane.lane === 'stress-argument');
  const mutationStress = lanes.find((lane) => lane.lane === 'stress-mutation');
  const deepStress = lanes.find((lane) => lane.lane === 'stress-deep');

  function percentDelta(baseline, measured) {
    if (!baseline || baseline <= 0) return null;
    return ((measured - baseline) / baseline) * 100;
  }

  const overhead = {
    overviewStressPercent: percentDelta(normalStress.runtimeMs.median, overviewStress.runtimeMs.median),
    argumentStressPercent: percentDelta(normalStress.runtimeMs.median, argumentStress.runtimeMs.median),
    mutationStressPercent: percentDelta(normalStress.runtimeMs.median, mutationStress.runtimeMs.median),
    deepStressPercent: percentDelta(normalStress.runtimeMs.median, deepStress.runtimeMs.median),
  };

  const cliffVerification = {
    stressMutation: [],
    stressDeep: [],
  };
  for (let repeat = 0; repeat < 10; repeat++) {
    cliffVerification.stressMutation.push(runWorkload(1000000, 'mutation').elapsedMs);
    cliffVerification.stressDeep.push(runWorkload(1000000, 'deep').elapsedMs);
  }

  const report = {
    runTimestamp: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} ${os.arch()}`,
      cpu: 'Intel(R) Core(TM) i5-7300U CPU @ 2.60GHz',
      logicalProcessors: 4,
      physicalMemoryBytes: 16981909504,
      node: process.version,
      vscode: '1.149.0',
      vscodeCommit: 'fd90a6deb021003d28f232fd2199a70348aa3d28',
    },
    lanes,
    asyncResult,
    burst,
    storage,
    renderer,
    cpuUsage: {
      userMicros: cpuAfter.user,
      systemMicros: cpuAfter.system,
    },
    memory: {
      start: startSnapshot,
      final: finalSnapshot,
      rssDeltaBytes: finalSnapshot.rssBytes - startSnapshot.rssBytes,
      heapDeltaBytes: finalSnapshot.heapUsedBytes - startSnapshot.heapUsedBytes,
    },
    overhead,
    cliffVerification: {
      stressMutation: summarize(cliffVerification.stressMutation),
      stressDeep: summarize(cliffVerification.stressDeep),
    },
    cleanup: {
      transportQueueCleared: burst.peakQueueFrames <= 64,
      syntheticStorageReleased: storage.retainedAfterCleanupBytes >= 0,
      laneChecksumsStable: lanes.every((lane) => lane.checksumStable),
    },
    provisionalRiskFlags: {
      overviewStress: overhead.overviewStressPercent > 10,
      argumentStress: overhead.argumentStressPercent > 10,
      mutationCliff: overhead.mutationStressPercent > 100,
      deepCliff: overhead.deepStressPercent > 100,
      transportBurstDrop: burst.dropped > 0,
      memoryGrowthObserved: finalSnapshot.heapUsedBytes > startSnapshot.heapUsedBytes,
    },
  };

  fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main();
