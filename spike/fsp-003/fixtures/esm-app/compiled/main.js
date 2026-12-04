import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { depLabel } from 'fsp003-dep-esm';
import { compute } from './helper.js';
import { ignoredMarker } from './generated-excluded/ignored.js';
function pausePoint(i) {
    const label = `esm-${i}`; // FSP-003 ESM breakpoint target (TS line 9)
    const val = compute(i, 2);
    return `${label}:${val}`;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function main() {
    const out = process.env.FSP003_APP_OUT;
    const values = [];
    for (let i = 0; i < 2; i++) {
        values.push(pausePoint(i));
    }
    const dep = depLabel('esm');
    const exc = ignoredMarker();
    const base = path.basename(fileURLToPath(import.meta.url));
    console.log(`FSP003_ESM_STDOUT:${values.join(',')};${dep};${exc}`);
    await sleep(1400);
    const g = globalThis;
    const hooks = g.__FSP003_HOOKS__;
    const report = {
        format: 'esm',
        nodeVersion: process.version,
        base,
        values,
        dep,
        exc,
        transformedList: Array.isArray(g.__FSP003_XFORM_LOG__) ? g.__FSP003_XFORM_LOG__ : [],
        secondaryLog: Array.isArray(g.__FSP003_SECONDARY_LOG__) ? g.__FSP003_SECONDARY_LOG__ : [],
        hookReport: hooks && typeof hooks.getReport === 'function' ? hooks.getReport() : null,
        done: true,
    };
    if (out) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(report, null, 2));
    }
    console.log('FSP003_ESM_STDOUT:done');
}
main();
//# sourceMappingURL=main.js.map