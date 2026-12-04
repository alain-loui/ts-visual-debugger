"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const appStartNs = process.hrtime.bigint();
const bootstrapState = globalThis.__FSP002_BOOTSTRAP__;
const OUT = process.env.FSP002_OUT || path.join(os.tmpdir(), 'fsp002-fixture-app.json');
const APP_MODE = process.env.FSP002_APP_MODE || 'normal';
function add(a, b) {
    return a + b;
}
function pausePoint(i) {
    const label = `pause-${i}`; // FSP-002 breakpoint target (TS line 20)
    const nextVal = add(i, 1);
    return `${label}:${nextVal}`;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function main() {
    if (APP_MODE === 'early-exit') {
        console.log('FSP002_STDOUT:early-exit');
        console.error('FSP002_STDERR:early-exit');
        fs.writeFileSync(OUT, JSON.stringify({
            appMode: APP_MODE,
            bootstrapVisibleAtEntry: Boolean(bootstrapState),
            bootstrapState: bootstrapState || null,
            exitCode: 42,
        }, null, 2));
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
    const hasJsDebugBootloader = nodeOptions.includes('bootloader') || Boolean(process.env.VSCODE_INSPECTOR_OPTIONS);
    // Spawn an unrelated Node child process (inheriting env) to test whether the
    // injection mechanism leaks into child processes.
    const childProbe = (0, child_process_1.spawnSync)(process.execPath, [
        '-e',
        'process.stdout.write(JSON.stringify({ bootstrapLoaded: Boolean(globalThis.__FSP002_BOOTSTRAP__), hasBootstrapRequire: process.execArgv.some((a, i, arr) => (arr[i - 1] === "--require" || arr[i - 1] === "-r") && a.includes("bootstrap.cjs")) }))',
    ], { encoding: 'utf8' });
    let childProbeResult = null;
    try {
        childProbeResult = JSON.parse(childProbe.stdout || 'null');
    }
    catch {
        childProbeResult = { parseError: true, rawStdout: childProbe.stdout };
    }
    const sum = add(1, 2);
    const labels = [];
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
        bootstrapLoadedBeforeApp: Boolean(bootstrapState && typeof bootstrapState.loadTimeNs === 'string') &&
            BigInt(String(bootstrapState.loadTimeNs)) <= appStartNs,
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
//# sourceMappingURL=main.js.map