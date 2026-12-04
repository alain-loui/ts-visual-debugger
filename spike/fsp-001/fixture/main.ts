/**
 * FSP-001 fixture: a small Node.js TypeScript application compiled to
 * JavaScript with a source map. It exercises nested calls, recursion-free
 * loops, an async wait (gives the debugger a pause window) and writes
 * deterministic side-effect markers to the file named by FSP001_OUT so the
 * baseline (tracker off) and observed (tracker on) runs can be compared
 * byte-for-byte.
 */
import * as fs from 'fs';

const OUT = process.env.FSP001_OUT || 'fallback-markers.txt';

function marker(s: string): void {
  fs.appendFileSync(OUT, s + '\n');
}

function add(a: number, b: number): number {
  return a + b;
}

function sideEffect(v: number): void {
  marker(`side-effect:${v}`);
}

function pausePoint(i: number): void {
  const label = 'pause ' + i; // FSP-001 breakpoint target (in compiled JS)
  marker(label);
}

function work(): void {
  marker(`start:${add(1, 2)}`);
  sideEffect(add(2, 3));
  for (let i = 0; i < 2; i++) {
    pausePoint(i);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  work();
  await sleep(2200); // window in which the suite exercises the DAP pause request
  marker('done');
  // second short window so a late pause is still observable
  await sleep(400);
}

main();
