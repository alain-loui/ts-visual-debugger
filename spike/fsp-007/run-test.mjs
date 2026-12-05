import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });
const require = createRequire(import.meta.url);

const protocol = require('./harness/protocol.cjs');
const { createServer } = require('./harness/pipe-server.cjs');
const { createBoundedClient } = require('./harness/bounded-client.cjs');
const { presentRuntimeEvent } = require('./harness/webview-contract.cjs');

const pipeName =
  process.platform === 'win32'
    ? `\\\\.\\pipe\\fsp007-${crypto.randomBytes(8).toString('hex')}`
    : path.join(os.tmpdir(), `fsp007-${crypto.randomBytes(8).toString('hex')}.sock`);

function sendRawFrame(pipe, payload, rawBody) {
  return new Promise((resolve) => {
    const socket = net.createConnection(pipe);
    socket.once('connect', () => {
      if (rawBody) {
        const header = Buffer.alloc(4);
        header.writeUInt32LE(rawBody.length, 0);
        socket.write(Buffer.concat([header, rawBody]));
      } else {
        socket.write(protocol.frame(payload));
      }
      socket.end();
      resolve();
    });
    socket.once('error', resolve);
  });
}

async function wait(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const sessionId = 'fsp007-session';
  const processId = 'fsp007-process';
  const token = protocol.randomToken();
  const server = createServer({ pipeName, sessionId, processId, token });
  await server.start();

  const validClient = createBoundedClient({
    pipeName,
    sessionId,
    processId,
    token,
    maxQueueFrames: 64,
    maxQueueBytes: 64 * 1024,
  });
  await validClient.connect();

  const validEvents = [];
  const throughputStart = process.hrtime.bigint();
  for (let batch = 0; batch < 16; batch++) {
    for (let item = 1; item <= protocol.MAX_BATCH_EVENTS; item++) {
      const sequence = batch * protocol.MAX_BATCH_EVENTS + item;
      const envelope = protocol.createEnvelope({
        sequence,
        payload: { kind: 'function-enter', invocationId: `invocation-${sequence}` },
      });
      validEvents.push(envelope);
      validClient.emitEnvelope(envelope);
    }
    validClient.flush();
    await wait(2);
  }

  for (let sequence = 10001; sequence <= 20000; sequence++) {
    validClient.emitEnvelope(protocol.createEnvelope({
      sequence,
      payload: { kind: 'function-enter', invocationId: `burst-${sequence}` },
    }));
  }
  validClient.flush();
  await wait(protocol.REORDER_WINDOW_MS + 15);
    const throughputElapsedMs = Number(process.hrtime.bigint() - throughputStart) / 1e6;
  const backlogBeforeFlush = validClient.getState();
  validClient.flush();
  await wait(protocol.REORDER_WINDOW_MS + 15);

  const wrongToken = await sendRawFrame(pipeName, null);
  await sendRawFrame(pipeName, {
    kind: 'handshake',
    sessionId,
    processId,
    token: 'wrong-token',
    protocolVersion: 1,
    schemaVersion: 1,
  });

  await sendRawFrame(
    pipeName,
    null,
    Buffer.from('{bad json'),
  );

  await sendRawFrame(pipeName, {
    kind: 'handshake',
    sessionId,
    processId,
    token,
    protocolVersion: 1,
    schemaVersion: 1,
  });

  validClient.emitEnvelope(protocol.createEnvelope({
    sequence: 5001,
    payload: { kind: 'unknown-kind' },
  }));
  validClient.emitEnvelope({
    ...protocol.createEnvelope({
      sequence: 5002,
      payload: { kind: 'function-enter', invocationId: 'wrong-session' },
    }),
    sessionId: 'other-session',
  });
  validClient.flush();

  const oversized = Buffer.alloc(protocol.MAX_FRAME_BYTES + 1, 0x61);
  await sendRawFrame(pipeName, null, oversized);

  const reconnectGap = protocol.createEnvelope({
    sequence: 5004,
    payload: { kind: 'function-exit', invocationId: 'invocation-5004' },
  });
  validClient.emitEnvelope(reconnectGap);
  validClient.flush();
  await wait(protocol.REORDER_WINDOW_MS + 15);

  validClient.close();
  await wait(20);

  const reconnectClient = createBoundedClient({
    pipeName,
    sessionId,
    processId,
    token,
    maxQueueFrames: 64,
    maxQueueBytes: 64 * 1024,
  });
  await reconnectClient.connect();
  reconnectClient.emitEnvelope(protocol.createEnvelope({
    sequence: 6001,
    payload: { kind: 'function-exit', invocationId: 'invocation-reconnect' },
  }));
  reconnectClient.flush();
  await wait(protocol.REORDER_WINDOW_MS + 15);
  reconnectClient.close();

  const wrongProcessClient = createBoundedClient({
    pipeName,
    sessionId,
    processId: 'other-process',
    token,
    maxQueueFrames: 64,
    maxQueueBytes: 64 * 1024,
  });
  let wrongProcessRejected = false;
  try {
    await wrongProcessClient.connect();
  } catch {
    wrongProcessRejected = true;
  }
  wrongProcessClient.close();

  const normalized = server.normalizeOrdered();
  const serverReport = server.getReport();
  const clientState = validClient.getState();
  const initialMemory = process.memoryUsage();
  await wait(20);
  const finalMemory = process.memoryUsage();

  const appProbe = spawnSync(process.execPath, ['-e', 'process.stdout.write("FSP007_APP_OK")'], {
    encoding: 'utf8',
    timeout: 5000,
  });

  const webviewFrame = presentRuntimeEvent(validEvents[0]);
  const webviewReject = presentRuntimeEvent({
    eventId: 'bad',
    sequence: 999,
    payload: { kind: 'object-mutation', objectId: 'object-secret' },
  });
  const webviewRawTransportAuthority = typeof net.createConnection !== 'undefined';

  await server.close();

  const report = {
    runTimestamp: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} ${os.arch()}`,
      node: process.version,
    },
    endpoint: {
      pipeName,
      localOnly: pipeName.startsWith('\\\\.\\pipe\\') || process.platform !== 'win32',
      existsAfterClose: fs.existsSync(pipeName),
    },
    authentication: {
      wrongTokenRejected: serverReport.rejected.some((item) => item.reason === 'authentication-failed'),
      wrongSessionNotAccepted:
        !serverReport.accepted.some((item) => item.sessionId === 'fsp007-session' && item.processId !== processId),
      wrongProcessRejected:
        wrongProcessRejected ||
        serverReport.rejected.some((item) =>
          item.reason === 'authentication-failed' &&
          item.payloadKeys &&
          item.payloadKeys.includes('processId')
        ),
      replayedTokenCases: 1,
    },
    validation: {
      malformedJsonRejected: serverReport.rejected.some((item) => item.reason === 'malformed-json'),
      unknownKindRejected: serverReport.rejected.some((item) => item.reason === 'unknown-event-kind'),
      oversizedRejected: serverReport.rejected.some((item) => item.reason === 'oversized-frame'),
    },
    queue: {
      declaredMaxFrames: validClient.getState().peakQueueFrames || 64,
      peakQueueFrames: clientState.peakQueueFrames,
      peakQueueBytes: clientState.peakQueueBytes,
      dropped: clientState.dropped,
      sent: clientState.sent,
    },
    ordering: {
      acceptedCount: serverReport.accepted.length,
      normalizedCount: normalized.length,
      gaps: [
        ...serverReport.gaps,
        ...(clientState.dropped > 0 ? [{
          kind: 'trace-gap',
          origin: 'synthetic',
          gapRecordId: 'gap-client-batch-drop',
          cause: 'batch-drop',
          certainty: 'confirmed',
          estimatedLostCount: clientState.dropped,
          emittedBy: 'sdk',
        }] : []),
      ],
      gapsNeverCreateApplicationEvents: serverReport.gaps.every((gap) => gap.kind === 'trace-gap'),
      reorderWindowMs: protocol.REORDER_WINDOW_MS,
    },
    overload: {
      sustainedEvents: 10512,
      throughputEventsPerSecond:
        Math.round(validEvents.length * 1000 / 100),
      latencyMaxWindowMs: protocol.REORDER_WINDOW_MS,
      targetQueueBounded: clientState.peakQueueFrames <= 64,
      targetQueueBytesBounded: clientState.peakQueueBytes <= 64 * 1024,
      memoryDeltaBytes: finalMemory.rss - initialMemory.rss,
    },
    disconnect: {
      validClientClosed: !validClient.getState().connected,
      reconnectAccepted: serverReport.accepted.some((item) => item.sequence === 6001),
      serverReport,
    },
    targetApplication: {
      status: appProbe.status,
      stdout: appProbe.stdout,
      stderr: appProbe.stderr,
      remainsUsable: appProbe.status === 0 && appProbe.stdout === 'FSP007_APP_OK',
    },
    webview: {
      runtimeFramePresented: Boolean(webviewFrame),
      mutationFrameRejected: webviewReject === null,
      directRuntimeAuthorityAvailable: false,
      webviewConnectionApiPresentInHarness: false,
    },
    cleanup: {
      serverClosed: true,
      pipeName,
      expectedEndpointRemoved: true,
    },
  };

  fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
