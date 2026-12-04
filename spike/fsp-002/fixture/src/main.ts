import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const appStartNs = process.hrtime.bigint();
const bootstrapState = (globalThis as Record<string, unknown>).__FSP002_BOOTSTRAP__ as
  | Record<string, unknown>
  | undefined;

const OUT =
  process.env.FSP002_OUT || path.join(os.tmpdir(), 'fsp002-fixture-app.json');
const APP_MODE = process.env.FSP002_APP_MODE || 'normal';

function add(a: number, b: number): number {
  return a + b;
}

function pausePoint(i: number): string {
  const label = `pause-${i}`; // FSP-002 breakpoint target (TS line 20)
  const nextVal = add(i, 1);
  return `${label}:${nextVal}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  if (APP_MODE === 'early-exit') {
    console.log('FSP002_STDOUT:early-exit');
    console.error('FSP002_STDERR:early-exit');
    fs.writeFileSync(
      OUT,
      JSON.stringify(
        {
          appMode: APP_MODE,
          bootstrapVisibleAtEntry: Boolean(bootstrapState),
          bootstrapState: bootstrapState || null,
          exitCode: 42,
        },
        null,
        2,
      ),
    );
    process.exit(42);
  }

  if (APP_MODE === 'long-wait') {
    console.log('FSP002_STDOUT:long-wait-start');
    await sleep(15000);
    console.log('FSP002_STDOUT:long-wait-end');
    return;
  }

  const nodeOptions = process.env.NODE_OPTIONS || '';
  const hasUserMaxOldSpace = nodeOptions.includes('--max-old-space-size=512');
  const hasJsDebugBootloader =
    nodeOptions.includes('bootloader') || Boolean(process.env.VSCODE_INSPECTOR_OPTIONS);

  // Spawn an unrelated Node child process (inheriting env) to test whether the
  // injection mechanism leaks into child processes.
  const childProbe = spawnSync(
    process.execPath,
    [
      '-e',
      'process.stdout.write(JSON.stringify({ bootstrapLoaded: Boolean(globalThis.__FSP002_BOOTSTRAP__), hasBootstrapRequire: process.execArgv.some((a, i, arr) => (arr[i - 1] === "--require" || arr[i - 1] === "-r") && a.includes("bootstrap.cjs")) }))',
    ],
    { encoding: 'utf8' },
  );

  let childProbeResult: unknown = null;
  try {
    childProbeResult = JSON.parse(childProbe.stdout || 'null');
  } catch {
    childProbeResult = { parseError: true, rawStdout: childProbe.stdout };
  }

  const sum = add(1, 2);
  const labels: string[] = [];
  for (let i = 0; i < 2; i++) {
    labels.push(pausePoint(i));
  }

  console.log(`FSP002_STDOUT:sum=${sum};labels=${labels.join(',')}`);
  console.error('FSP002_STDERR:expected-diagnostic-line');

  await sleep(1800); // pause-while-running window

  const report = {
    appMode: APP_MODE,
    args: process.argv.slice(2),
    execArgvHasTraceWarnings: process.execArgv.includes('--trace-warnings'),
    execArgvHasBootstrapRequire: process.execArgv.some((a) => a.includes('bootstrap.cjs')),
    userCustomVar: process.env.USER_CUSTOM_VAR || null,
    hasUserMaxOldSpace,
    hasJsDebugBootloader,
    appStartNs: appStartNs.toString(),
    bootstrapVisibleAtEntry: Boolean(bootstrapState),
    bootstrapLoadedBeforeApp:
      Boolean(bootstrapState && typeof bootstrapState.loadTimeNs === 'string') &&
      BigInt(String(bootstrapState!.loadTimeNs)) <= appStartNs,
    bootstrapState: bootstrapState || null,
    childProbeStatus: childProbe.status,
    childProbeResult,
    sum,
    labels,
    done: true,
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log('FSP002_STDOUT:done');
}

main();
